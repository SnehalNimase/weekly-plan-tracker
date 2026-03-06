import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { HttpClient } from '@angular/common/http';
import { CATEGORY_META } from '../../backlog/backlog-list/backlog-list.component';

interface MemberTask {
  title: string;
  category: string;
  plannedHours: number;
  hoursCompleted: number;
  status: string;
}

interface MemberDetail {
  memberName: string;
  isLead: boolean;
  plannedHours: number;
  completedHours: number;
  tasks: MemberTask[];
}

@Component({
  selector: 'app-member-drill',
  standalone: true,
  imports: [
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

    @if (isLoading()) {
      <div class="loading-state"><mat-progress-spinner mode="indeterminate" diameter="36" /></div>
    } @else if (member()) {
      <h1 class="page-title">
        {{ member()!.memberName }}'s Week
        @if (member()!.isLead) { <span class="role-badge">Team Lead</span> }
      </h1>
      <p class="subtitle">
        Planned: {{ member()!.plannedHours }}h ·
        Completed: {{ member()!.completedHours }}h ·
        <span class="badge-status {{ statusClass() }}">{{ statusLabel() }}</span>
      </p>
      <div class="bar-track full">
        <div class="bar-fill" [style.width.%]="memberPct()" style="background:#3b82f6"></div>
      </div>

      <div class="table-card">
        @for (t of member()!.tasks; track t.title; let last = $last) {
          <div class="drill-row">
            <span class="task-title">{{ t.title }}</span>
            <span class="item-badge {{ catClass(t.category) }}">{{ catLabel(t.category) }}</span>
            <span class="mono">{{ t.plannedHours }}h planned · {{ t.hoursCompleted }}h done</span>
            <span class="badge-status {{ taskStatusClass(t.status) }}">{{ taskStatusLabel(t.status) }}</span>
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
    .page-title { margin: 0 0 4px; font-size: 1.4rem; font-weight: 900; font-family: 'Inter', sans-serif; display: flex; align-items: center; gap: 12px; }
    .role-badge { font-size: 0.72rem; font-weight: 700; padding: 2px 10px; border-radius: 999px; background: #fef3c7; color: #92400e; }
    .subtitle { margin: 0 0 14px; font-size: 0.85rem; color: #6b7280; }
    .bar-track { background: rgba(0,0,0,.08); border-radius: 4px; height: 6px; margin-bottom: 20px; overflow: hidden; &.full { width: 100%; } }
    .bar-fill { height: 100%; border-radius: 4px; transition: width .3s; }
    .loading-state { display: flex; justify-content: center; padding: 40px; }
    .table-card { background: #fff; border: 1px solid rgba(0,0,0,.07); border-radius: 14px; overflow: hidden; }
    .drill-row { display: flex; align-items: center; gap: 12px; padding: 14px 20px; flex-wrap: wrap; }
    .task-title { font-weight: 700; font-size: 0.9rem; flex: 1; min-width: 0; }
    .mono { font-size: 0.82rem; font-weight: 600; white-space: nowrap; color: #6b7280; }
    .item-badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; font-size: 0.7rem; font-weight: 700; white-space: nowrap; }
  `],
})
export class MemberDrillComponent implements OnInit {
  private route    = inject(ActivatedRoute);
  private router   = inject(Router);
  private http     = inject(HttpClient);
  private snackBar = inject(MatSnackBar);

  isLoading = signal(true);
  member    = signal<MemberDetail | null>(null);

  readonly cycleId  = this.route.snapshot.paramMap.get('cycleId') ?? '';
  readonly memberId = this.route.snapshot.paramMap.get('memberId') ?? '';

  ngOnInit(): void {
    this.http.get<any>(`/api/cycles/${this.cycleId}/progress`).subscribe({
      next: (progress) => {
        const m = (progress.members ?? []).find(
          (x: any) => x.cycleMemberId?.toString() === this.memberId || x.memberId?.toString() === this.memberId
        );
        if (m) {
          const tasks: MemberTask[] = (m.assignments ?? []).map((a: any) => ({
            title: a.backlogItemTitle ?? a.title,
            category: a.category,
            plannedHours: a.plannedHours,
            hoursCompleted: a.actualHours ?? a.hoursCompleted ?? 0,
            status: a.isCompleted ? 'Completed' : (a.status ?? 'NotStarted'),
          }));
          this.member.set({
            memberName: m.memberName,
            isLead: m.isLead ?? false,
            plannedHours: m.plannedHours,
            completedHours: m.completedHours,
            tasks,
          });
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Could not load member data.', 'Close', { duration: 3000 });
      },
    });
  }

  memberPct(): number {
    const m = this.member();
    return m?.plannedHours ? Math.min(Math.round((m.completedHours / m.plannedHours) * 100), 100) : 0;
  }

  statusLabel(): string {
    const m = this.member();
    if (!m) return '';
    if (m.tasks.some((t) => t.status === 'Blocked')) return 'Blocked';
    if (m.completedHours >= m.plannedHours) return 'Complete';
    if (m.completedHours > 0) return 'In Progress';
    return 'Not Started';
  }

  statusClass(): string {
    const m: Record<string,string> = {
      'Blocked': 'badge-blocked', 'Complete': 'badge-completed',
      'In Progress': 'badge-in-progress', 'Not Started': 'badge-not-started',
    };
    return m[this.statusLabel()] ?? '';
  }

  taskStatusLabel(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'Not Started', InProgress: 'In Progress', Completed: 'Completed', Blocked: 'Blocked',
    };
    return m[s] ?? (s || 'N/A');
  }

  taskStatusClass(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'badge-not-started', InProgress: 'badge-in-progress', Completed: 'badge-completed', Blocked: 'badge-blocked',
    };
    return m[s] ?? '';
  }

  catLabel(cat: string): string { return CATEGORY_META[cat]?.label ?? cat; }
  catClass(cat: string): string { return CATEGORY_META[cat]?.cssClass ?? 'badge-other'; }

  goBack(): void { this.router.navigate(['/dashboard', this.cycleId]); }
}
