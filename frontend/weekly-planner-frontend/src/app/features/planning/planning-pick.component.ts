import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { CycleService } from '../../core/services/cycle.service';
import { AssignmentService } from '../../core/services/assignment.service';
import { AuthService } from '../../core/services/auth.service';
import { BacklogService } from '../../core/services/backlog.service';
import { BacklogItem } from '../../shared/models/backlog.model';
import { Assignment } from '../../shared/models/assignment.model';
import { Cycle, CategoryBudget } from '../../shared/models/cycle.model';
import { HourCommitModalComponent, HourCommitResult } from '../../shared/components/hour-commit-modal/hour-commit-modal.component';
import { forkJoin } from 'rxjs';
import { CATEGORY_META } from '../backlog/backlog-list/backlog-list.component';

interface CatBudgetLeft {
  key: string;
  label: string;
  cssClass: string;
  barColor: string;
  leftHours: number;
}

const BAR_COLORS: Record<string, string> = {
  Feature: '#3b82f6', TechDebt: '#f97316', Research: '#22c55e',
};

@Component({
  selector: 'app-planning-pick',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatDividerModule,
    MatInputModule,
    MatFormFieldModule,
  ],
  templateUrl: './planning-pick.component.html',
  styleUrl: './planning-pick.component.scss',
})
export class PlanningPickComponent implements OnInit {
  private cycleService   = inject(CycleService);
  private assignmentSvc  = inject(AssignmentService);
  private backlogService = inject(BacklogService);
  private authService    = inject(AuthService);
  private dialog         = inject(MatDialog);
  private router         = inject(Router);
  private snackBar       = inject(MatSnackBar);

  isLoading     = signal(true);
  toastMessage  = signal<string | null>(null);

  cycle         = signal<Cycle | null>(null);
  availableItems = signal<BacklogItem[]>([]);
  myAssignments  = signal<Assignment[]>([]);
  allAssignments = signal<Assignment[]>([]);

  searchQuery    = signal('');
  readonly currentUser = this.authService.currentUser;

  readonly myHoursLeft = computed(() => {
    const mine = this.myAssignments().reduce((s, a) => s + a.plannedHours, 0);
    return Math.max(0, 30 - mine);
  });

  readonly myBacklogIds = computed(() =>
    new Set(this.myAssignments().map((a) => a.backlogItemId))
  );

  /** IDs picked by ANY member (for "Someone picked this" indicator) */
  readonly allPickedIds = computed(() =>
    new Set(this.allAssignments().map((a) => a.backlogItemId))
  );

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.availableItems().filter((item) => {
      if (this.myBacklogIds().has(item.id)) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly catBudgetLeft = computed<CatBudgetLeft[]>(() => {
    const cycle = this.cycle();
    if (!cycle?.categoryBudgets) return [];
    const all = this.allAssignments();
    return cycle.categoryBudgets.map((b: CategoryBudget) => {
      const claimed = all
        .filter((a) => a.category === b.categoryName)
        .reduce((s, a) => s + a.plannedHours, 0);
      const meta = CATEGORY_META[b.categoryName];
      return {
        key: b.categoryName,
        label: meta?.label ?? b.categoryName,
        cssClass: meta?.cssClass ?? 'badge-other',
        barColor: BAR_COLORS[b.categoryName] ?? '#6b7280',
        leftHours: Math.max(0, b.budgetHours - claimed),
      };
    });
  });

  ngOnInit(): void { this.loadData(); }

  loadData(): void {
    this.isLoading.set(true);
    const userId = this.currentUser()?.id;
    if (!userId) { this.isLoading.set(false); return; }

    this.cycleService.loadActiveCycle().subscribe({
      next: (cycle) => {
        this.cycle.set(cycle);
        forkJoin({
          backlog: this.backlogService.getItems(),
          mine:    this.assignmentSvc.getMemberAssignments(cycle.id, userId),
          all:     this.assignmentSvc.getAllCycleAssignments(cycle.id),
        }).subscribe({
          next: ({ backlog, mine, all }) => {
            this.availableItems.set(backlog.filter((i) => !i.isArchived));
            this.myAssignments.set(mine);
            this.allAssignments.set(all);
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.snackBar.open('Could not load backlog.', 'Close', { duration: 3000 });
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.router.navigate(['/planning']);
      },
    });
  }

  pickItem(item: BacklogItem): void {
    const catLeft = this.catBudgetLeft().find((c) => c.key === item.category);
    const ref = this.dialog.open(HourCommitModalComponent, {
      data: {
        item,
        myHoursLeft: this.myHoursLeft(),
        categoryBudgetLeft: catLeft?.leftHours ?? 999,
      },
      maxWidth: '480px', width: '100%',
    });
    ref.afterClosed().subscribe((result: HourCommitResult | undefined) => {
      if (!result) return;
      const cycle = this.cycle()!;
      const userId = this.currentUser()!.id;
      this.assignmentSvc.createAssignment({
        cycleId: cycle.id, memberId: userId,
        backlogItemId: item.id, plannedHours: result.hours,
      }).subscribe({
        next: () => {
          // Navigate back to Plan My Work — it will reload data
          this.snackBar.open(`✓ "${item.title}" added to your plan!`, 'OK', { duration: 2500 });
          this.router.navigate(['/planning']);
        },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed to add item.', 'Close', { duration: 4000 }),
      });
    });
  }

  someonePicked(item: BacklogItem): boolean {
    return this.allPickedIds().has(item.id);
  }

  catLabel(cat: string): string { return CATEGORY_META[cat]?.label ?? cat; }
  catClass(cat: string): string { return CATEGORY_META[cat]?.cssClass ?? 'badge-other'; }

  goBack(): void { this.router.navigate(['/planning']); }

  showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
