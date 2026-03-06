import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { HttpClient } from '@angular/common/http';
import { CATEGORY_META } from '../../backlog/backlog-list/backlog-list.component';
import { forkJoin } from 'rxjs';

interface CatAssignment {
  id: string;
  backlogItemTitle: string;
  memberName: string;
  plannedHours: number;
  hoursCompleted: number;
  status: string;
  isCompleted: boolean;
}

@Component({
  selector: 'app-category-drill',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDividerModule,
  ],
  template: `
  <div class="drill-page">
    <button mat-button class="back-btn" (click)="goBack()">
      <mat-icon>arrow_back</mat-icon> Dashboard
    </button>
    <h1 class="page-title">{{ catLabel() }} — Week of {{ weekDate() | date:'MMM d, y' }}</h1>
    @if (summary()) {
      <p class="subtitle">Budget: {{ summary()!.budgetHours }}h · Planned: {{ summary()!.spentHours }}h</p>
      <div class="bar-track full">
        <div class="bar-fill" [style.width.%]="pct()" [style.background]="barColor()"></div>
      </div>
    }

    @if (isLoading()) {
      <div class="loading-state"><mat-progress-spinner mode="indeterminate" diameter="36" /></div>
    } @else {
      <div class="table-card">
        @for (a of assignments(); track a.id; let last = $last) {
          <div class="drill-row">
            <span class="task-title">{{ a.backlogItemTitle }}</span>
            <span class="member-name">{{ a.memberName }}</span>
            <span class="mono">{{ a.plannedHours }}h / {{ a.hoursCompleted }}h</span>
            <span class="badge-status {{ statusClass(a.status) }}">{{ statusLabel(a.status) }}</span>
          </div>
          @if (!last) { <mat-divider /> }
        }
      </div>
    }
  </div>
  `,
  styles: [`
    .drill-page { max-width: 800px; margin: 0 auto; padding: 24px 24px 48px; }
    .back-btn { color: #6b7280 !important; margin-bottom: 12px; }
    .page-title { margin: 0 0 4px; font-size: 1.4rem; font-weight: 900; font-family: 'Inter', sans-serif; }
    .subtitle { margin: 0 0 14px; font-size: 0.85rem; color: #6b7280; }
    .bar-track { background: rgba(0,0,0,.08); border-radius: 4px; height: 6px; margin-bottom: 20px; overflow: hidden; &.full { width: 100%; } }
    .bar-fill { height: 100%; border-radius: 4px; transition: width .3s; }
    .loading-state { display: flex; justify-content: center; padding: 40px; }
    .table-card { background: #fff; border: 1px solid rgba(0,0,0,.07); border-radius: 14px; overflow: hidden; }
    .drill-row { display: flex; align-items: center; gap: 12px; padding: 14px 20px; flex-wrap: wrap; }
    .task-title { font-weight: 700; font-size: 0.9rem; flex: 1; min-width: 0; }
    .member-name { font-size: 0.82rem; color: #6b7280; }
    .mono { font-size: 0.82rem; font-weight: 600; white-space: nowrap; }
  `],
})
export class CategoryDrillComponent implements OnInit {
  private route   = inject(ActivatedRoute);
  private router  = inject(Router);
  private http    = inject(HttpClient);
  private snackBar = inject(MatSnackBar);

  isLoading   = signal(true);
  assignments = signal<CatAssignment[]>([]);
  summary     = signal<{ budgetHours: number; spentHours: number } | null>(null);
  weekDate    = signal<string>('');

  readonly cycleId = this.route.snapshot.paramMap.get('cycleId') ?? '';
  readonly cat     = this.route.snapshot.paramMap.get('cat') ?? '';

  catLabel(): string { return CATEGORY_META[this.cat]?.label ?? this.cat; }
  catClass(): string { return CATEGORY_META[this.cat]?.cssClass ?? 'badge-other'; }

  pct(): number {
    const s = this.summary();
    return s?.budgetHours ? Math.min(Math.round((s.spentHours / s.budgetHours) * 100), 100) : 0;
  }

  barColor(): string {
    const p = this.pct();
    return p >= 100 ? '#22c55e' : p >= 50 ? '#3b82f6' : '#f97316';
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'Not Started', InProgress: 'In Progress', Completed: 'Completed', Blocked: 'Blocked',
    };
    return m[s] ?? (s ? s : 'N/A');
  }
  statusClass(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'badge-not-started', InProgress: 'badge-in-progress', Completed: 'badge-completed', Blocked: 'badge-blocked',
    };
    return m[s] ?? '';
  }

  ngOnInit(): void {
    forkJoin({
      cycle: this.http.get<any>(`/api/cycles/${this.cycleId}`),
      progress: this.http.get<any>(`/api/cycles/${this.cycleId}/progress`),
    }).subscribe({
      next: ({ cycle, progress }) => {
        this.weekDate.set(cycle.weekStartDate);
        // find category budget
        const budget = cycle.categoryBudgets?.find((b: any) => b.categoryName === this.cat);
        this.summary.set(budget ? { budgetHours: budget.budgetHours, spentHours: 0 } : null);
        // filter assignments by category
        const all: CatAssignment[] = (progress.members ?? []).flatMap((m: any) =>
          (m.assignments ?? [])
            .filter((a: any) => a.category === this.cat)
            .map((a: any) => ({ ...a, memberName: m.memberName }))
        );
        this.assignments.set(all);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Could not load category data.', 'Close', { duration: 3000 });
      },
    });
  }

  goBack(): void { this.router.navigate(['/dashboard', this.cycleId]); }
}
