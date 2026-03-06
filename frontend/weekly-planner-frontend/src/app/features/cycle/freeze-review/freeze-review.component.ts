import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { CycleService } from '../../../core/services/cycle.service';
import { ProgressService, CycleProgress, MemberProgress, CategoryProgress } from '../../../core/services/progress.service';
import { Cycle } from '../../../shared/models/cycle.model';
import { CycleStatus } from '../../../shared/enums/cycle-status.enum';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { forkJoin } from 'rxjs';

// Category display config
const CAT_MAP: Record<string, { label: string; cssClass: string }> = {
  Feature:  { label: 'Client Focused', cssClass: 'badge-client' },
  TechDebt: { label: 'Tech Debt',      cssClass: 'badge-tech'   },
  Research: { label: 'R&D',            cssClass: 'badge-rd'     },
};

export interface CategoryRow {
  category: string;
  label: string;
  cssClass: string;
  budgetHours: number;
  plannedHours: number;
  diff: number; // planned - budget
}

export interface MemberRow {
  name: string;
  plannedHours: number;
  isReady: boolean; // plannedHours === 30
}

export interface ValidationIssue {
  text: string;
}

@Component({
  selector: 'app-freeze-review',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatDividerModule,
  ],
  templateUrl: './freeze-review.component.html',
  styleUrl: './freeze-review.component.scss',
})
export class FreezeReviewComponent implements OnInit {
  private cycleService    = inject(CycleService);
  private progressService = inject(ProgressService);
  private dialog          = inject(MatDialog);
  readonly router         = inject(Router);
  private snackBar        = inject(MatSnackBar);

  isLoading = signal(true);
  hasError = signal(false);
  isFreezing = signal(false);
  isCancelling = signal(false);

  cycle = signal<Cycle | null>(null);
  categoryRows = signal<CategoryRow[]>([]);
  memberRows = signal<MemberRow[]>([]);

  readonly CycleStatus = CycleStatus;

  readonly validationIssues = computed<ValidationIssue[]>(() => {
    const issues: ValidationIssue[] = [];
    // Member issues: anyone without 30h
    for (const m of this.memberRows()) {
      if (!m.isReady) {
        const need = 30 - m.plannedHours;
        issues.push({ text: `${m.name} has ${m.plannedHours}h (needs ${need > 0 ? need : 0} more)` });
      }
    }
    // Category issues: any category not fully planned
    for (const c of this.categoryRows()) {
      if (c.plannedHours < c.budgetHours) {
        issues.push({
          text: `${c.label} has ${c.plannedHours}h planned but budget is ${c.budgetHours}h.`,
        });
      } else if (c.plannedHours > c.budgetHours) {
        issues.push({
          text: `${c.label} is over budget by ${c.plannedHours - c.budgetHours}h.`,
        });
      }
    }
    return issues;
  });

  readonly hasIssues = computed(() => this.validationIssues().length > 0);

  readonly subtitle = computed(() => {
    const c = this.cycle();
    if (!c) return '';
    const d = new Date(c.weekStartDate + 'T00:00:00').toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });
    return `Week of ${d}. ${this.memberRows().length} team members. ${this.memberRows().length * 30}h total.`;
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.cycleService.loadActiveCycle().subscribe({
      next: (cycle) => {
        this.cycle.set(cycle);

        // Single call: /api/cycles/{id}/progress contains members + their assignments
        this.progressService.getCycleProgress(cycle.id).subscribe({
          next: (progress: any) => {
            this.buildMemberRows(progress);
            this.buildCategoryRowsFromProgress(cycle, progress);
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.hasError.set(true);
            this.snackBar.open('Could not load progress data.', 'Close', { duration: 3000 });
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.hasError.set(true);
        this.snackBar.open('No active cycle found.', 'Close', { duration: 3000 });
        this.router.navigate(['/home']);
      },
    });
  }

  private buildMemberRows(progress: any): void {
    const members = progress.members ?? [];
    this.memberRows.set(
      members.map((m: any) => ({
        name: m.memberName,
        plannedHours: m.plannedHours ?? 0,
        isReady: m.isReady ?? (m.plannedHours >= 30),
      }))
    );
  }

  /** Build category rows from per-member assignment data in the /progress response */
  private buildCategoryRowsFromProgress(cycle: any, progress: any): void {
    const budgets = cycle.categoryBudgets ?? [];
    const members = progress.members ?? [];

    // Flatten all assignments across all members
    const allAssignments: any[] = members.flatMap((m: any) => m.assignments ?? []);

    // Sum planned hours per category
    const categoryPlanned: Record<string, number> = {};
    for (const a of allAssignments) {
      const cat = a.category ?? '';
      categoryPlanned[cat] = (categoryPlanned[cat] ?? 0) + (a.plannedHours ?? 0);
    }

    const rows: CategoryRow[] = budgets.map((b: any) => {
      const meta = CAT_MAP[b.categoryName] ?? { label: b.categoryName, cssClass: 'badge-other' };
      const planned = categoryPlanned[b.categoryName] ?? 0;
      return {
        category: b.categoryName,
        label: meta.label,
        cssClass: meta.cssClass,
        budgetHours: b.budgetHours,
        plannedHours: planned,
        diff: planned - b.budgetHours,
      };
    });
    this.categoryRows.set(rows);
  }

  freezeCycle(): void {
    const cycle = this.cycle();
    if (!cycle || this.hasIssues()) return;

    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Freeze the Plan?',
        message: 'Once frozen, no new items can be added. Team members can only update progress.',
        confirmLabel: 'Yes, Freeze It',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.isFreezing.set(true);
      this.cycleService.freezeCycle(cycle.id).subscribe({
        next: () => {
          this.isFreezing.set(false);
          this.snackBar.open('Plan is frozen! Team can now update their progress.', 'OK', { duration: 3000 });
          this.router.navigate(['/home']);
        },
        error: (e) => {
          this.isFreezing.set(false);
          this.snackBar.open(e?.error?.message ?? 'Failed to freeze.', 'Close', { duration: 4000 });
        },
      });
    });
  }

  cancelPlanning(): void {
    const cycle = this.cycle();
    if (!cycle) return;

    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: "Cancel This Week's Planning?",
        message: 'This will erase all plans and assignments for this week. Backlog items will return to available. This cannot be undone.',
        destructive: true,
        confirmLabel: 'Yes, Cancel Planning',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.isCancelling.set(true);
      this.cycleService.deleteCycle(cycle.id).subscribe({
        next: () => {
          this.isCancelling.set(false);
          this.snackBar.open('Planning cancelled.', 'OK', { duration: 3000 });
          this.router.navigate(['/home']);
        },
        error: (e) => {
          this.isCancelling.set(false);
          this.snackBar.open(e?.error?.message ?? 'Failed to cancel.', 'Close', { duration: 4000 });
        },
      });
    });
  }
}
