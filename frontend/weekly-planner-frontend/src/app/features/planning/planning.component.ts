import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { CycleService } from '../../core/services/cycle.service';
import { AssignmentService, MemberPlanStatus } from '../../core/services/assignment.service';
import { AuthService } from '../../core/services/auth.service';
import { BacklogService } from '../../core/services/backlog.service';
import { Assignment } from '../../shared/models/assignment.model';
import { Cycle, CategoryBudget } from '../../shared/models/cycle.model';
import { BacklogItem } from '../../shared/models/backlog.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { HourCommitModalComponent, HourCommitResult } from '../../shared/components/hour-commit-modal/hour-commit-modal.component';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface CategoryCard {
  key: string;          // backend enum key e.g. "Feature"
  label: string;
  cssClass: string;
  tintLight: string;
  tintDark: string;
  barColor: string;
  budgetHours: number;
  claimedHours: number; // all members
  leftHours: number;
}

const CAT_CONFIG: Record<string, { label: string; cssClass: string; tintLight: string; tintDark: string; barColor: string }> = {
  Feature:  { label: 'Client Focused', cssClass: 'badge-client', tintLight: '#DBEAFE', tintDark: '#1E3A5F', barColor: '#3b82f6' },
  TechDebt: { label: 'Tech Debt',      cssClass: 'badge-tech',   tintLight: '#FFF7ED', tintDark: '#431407', barColor: '#f97316' },
  Research: { label: 'R&D',            cssClass: 'badge-rd',     tintLight: '#F0FDF4', tintDark: '#064E3B', barColor: '#22c55e' },
};

@Component({
  selector: 'app-planning',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatDialogModule,
    MatDividerModule,
  ],
  templateUrl: './planning.component.html',
  styleUrl: './planning.component.scss',
})
export class PlanningComponent implements OnInit {
  private cycleService    = inject(CycleService);
  private assignmentSvc   = inject(AssignmentService);
  private authService     = inject(AuthService);
  private backlogService  = inject(BacklogService);
  private dialog          = inject(MatDialog);
  private router          = inject(Router);
  private snackBar        = inject(MatSnackBar);

  isLoading   = signal(true);
  hasError    = signal(false);
  isMarkingReady = signal(false);

  cycle          = signal<Cycle | null>(null);
  myAssignments  = signal<Assignment[]>([]);
  allAssignments = signal<Assignment[]>([]);
  allBacklog     = signal<BacklogItem[]>([]);
  planStatus     = signal<MemberPlanStatus | null>(null);
  toastMessage   = signal<string | null>(null);

  readonly currentUser = this.authService.currentUser;

  // ── Derived ─────────────────────────────────────────────────────────────
  readonly myPlannedHours = computed(() =>
    this.myAssignments().reduce((s, a) => s + a.plannedHours, 0)
  );
  readonly myHoursLeft = computed(() => Math.max(0, 30 - this.myPlannedHours()));

  readonly categoryCards = computed<CategoryCard[]>(() => {
    const cycle = this.cycle();
    if (!cycle?.categoryBudgets) return [];
    const all = this.allAssignments();

    return cycle.categoryBudgets.map((b: CategoryBudget) => {
      const cfg = CAT_CONFIG[b.categoryName] ?? {
        label: b.categoryName, cssClass: 'badge-other',
        tintLight: '#f3f4f6', tintDark: '#1f2937', barColor: '#6b7280'
      };
      const claimed = all
        .filter((a) => a.category === b.categoryName)
        .reduce((s, a) => s + a.plannedHours, 0);
      return {
        key: b.categoryName, ...cfg,
        budgetHours: b.budgetHours,
        claimedHours: claimed,
        leftHours: Math.max(0, b.budgetHours - claimed),
      };
    });
  });

  readonly isReady = computed(() => this.planStatus()?.isReady ?? false);
  readonly canMarkReady = computed(() => this.myPlannedHours() > 0 && !this.isReady());

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.isLoading.set(true);
    const userId = this.currentUser()?.id;
    if (!userId) { this.isLoading.set(false); return; }

    this.cycleService.loadActiveCycle().subscribe({
      next: (cycle) => {
        this.cycle.set(cycle);
        forkJoin({
          mine:    this.assignmentSvc.getMemberAssignments(cycle.id, userId),
          all:     this.assignmentSvc.getAllCycleAssignments(cycle.id),
          backlog: this.backlogService.getItems(),
          plan:    this.assignmentSvc.getMemberPlanStatus(cycle.id, userId)
                       .pipe(catchError(() => of(null))),
        }).subscribe({
          next: ({ mine, all, backlog, plan }) => {
            this.myAssignments.set(mine);
            this.allAssignments.set(all);
            this.allBacklog.set(backlog);
            this.planStatus.set(plan as MemberPlanStatus | null);
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.hasError.set(true);
            this.snackBar.open('Could not load your plan.', 'Close', { duration: 3000 });
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('No active cycle found.', 'Close', { duration: 3000 });
        this.router.navigate(['/home']);
      },
    });
  }

  // ── Navigation ───────────────────────────────────────────────────────────
  addWork(): void { this.router.navigate(['/planning/pick']); }

  // ── Change Hours ─────────────────────────────────────────────────────────
  changeHours(assignment: Assignment): void {
    const item = this.allBacklog().find((i) => i.id === assignment.backlogItemId);
    if (!item) return;
    const catCard = this.categoryCards().find((c) => c.key === assignment.category);
    // budget left = catCard.leftHours + what this member has already committed to this category item
    const catLeft = (catCard?.leftHours ?? 0) + assignment.plannedHours;
    const myLeft  = this.myHoursLeft() + assignment.plannedHours;

    const ref = this.dialog.open(HourCommitModalComponent, {
      data: { item, myHoursLeft: myLeft, categoryBudgetLeft: catLeft,
              existingAssignmentId: assignment.id, existingHours: assignment.plannedHours },
      maxWidth: '480px', width: '100%',
    });
    ref.afterClosed().subscribe((result: HourCommitResult | undefined) => {
      if (!result) return;
      this.assignmentSvc.updateAssignment(assignment.id, { plannedHours: result.hours }).subscribe({
        next: () => { this.showToast(`Updated: ${item.title} → ✓`); this.reload(); },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed.', 'Close', { duration: 3000 }),
      });
    });
  }

  // ── Remove ───────────────────────────────────────────────────────────────
  removeItem(assignment: Assignment): void {
    const item = this.allBacklog().find((i) => i.id === assignment.backlogItemId);
    const title = item?.title ?? assignment.backlogItemTitle ?? 'this item';
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove this item?',
        message: `This will remove "${title}" from your plan. The hours will be returned to the category budget.`,
        destructive: true, confirmLabel: 'Yes, Remove',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.assignmentSvc.deleteAssignment(assignment.id).subscribe({
        next: () => { this.snackBar.open('Item removed.', 'OK', { duration: 2500 }); this.reload(); },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed.', 'Close', { duration: 3000 }),
      });
    });
  }

  // ── Mark Ready ───────────────────────────────────────────────────────────
  markReady(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Mark Your Plan as Ready?',
        message: "Once marked ready, your plan will be visible to the Team Lead for review. You can still make changes until the plan is frozen.",
        confirmLabel: "Yes, I'm Done",
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      // Use cycle.id + user.id directly — avoids Guid.Empty from planStatus
      const cycleId  = this.cycle()?.id;
      const memberId = this.currentUser()?.id;

      if (!cycleId || !memberId) {
        this.snackBar.open('Session error. Please reload the page.', 'Close', { duration: 4000 });
        return;
      }

      this.isMarkingReady.set(true);
      this.assignmentSvc.markMemberPlanReady(cycleId, memberId).subscribe({
        next: (s) => {
          this.planStatus.set(s);
          this.isMarkingReady.set(false);
          this.snackBar.open('Your plan is marked as ready! ✓', 'OK', { duration: 3000 });
        },
        error: (e) => {
          this.isMarkingReady.set(false);
          this.snackBar.open(e?.error?.message ?? 'Failed to mark plan as ready.', 'Close', { duration: 4000 });
        },
      });
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  catLabel(cat: string): string { return CAT_CONFIG[cat]?.label ?? cat; }
  catClass(cat: string): string { return CAT_CONFIG[cat]?.cssClass ?? 'badge-other'; }
  barPct(c: CategoryCard): number { return Math.min((c.claimedHours / c.budgetHours) * 100, 100); }

  showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
