import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { DashboardService, DashboardData, MemberSummary, CategorySummary } from '../../core/services/dashboard.service';
import { Cycle } from '../../shared/models/cycle.model';
import { CycleStatus } from '../../shared/enums/cycle-status.enum';
import { HttpClient } from '@angular/common/http';
import { CATEGORY_META } from '../backlog/backlog-list/backlog-list.component';

interface StatCard {
  label: string;
  value: string | number;
  sub?: string;
  borderColor: string;
  pct?: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDividerModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private route   = inject(ActivatedRoute);
  private router  = inject(Router);
  private dashSvc = inject(DashboardService);
  private http    = inject(HttpClient);
  private snackBar = inject(MatSnackBar);

  isLoading  = signal(true);
  hasError   = signal(false);
  allTasksOpen = signal(false);
  fromPastCycles = signal(false);

  cycle    = signal<Cycle | null>(null);
  dashData = signal<DashboardData | null>(null);

  readonly cycleId = signal<string>('');
  readonly CycleStatus = CycleStatus;

  readonly statCards = computed<StatCard[]>(() => {
    const d = this.dashData();
    if (!d) return [];
    const totalPlanned  = d.members.reduce((s, m) => s + m.plannedHours, 0);
    const totalCompleted = d.totalCompleted;
    const totalPct = totalPlanned ? Math.round((totalCompleted / totalPlanned) * 100) : 0;
    const allAssignments = (d as any).assignments as any[] ?? [];
    const completedTasks = allAssignments.filter((a: any) => a.isCompleted).length;
    const blockedTasks   = allAssignments.filter((a: any) => a.status === 'Blocked').length;

    return [
      { label: 'Total Hours Planned', value: `${d.totalPlanned}h`, sub: `of ${totalPlanned}h capacity`, borderColor: '#3b82f6', pct: totalPct },
      { label: 'Hours Completed',     value: `${totalCompleted}h`,  sub: `${totalPct}%`,                borderColor: '#22c55e' },
      { label: 'Tasks Completed',     value: `${completedTasks} of ${allAssignments.length}`,           borderColor: '#22c55e' },
      { label: 'Blocked Tasks',       value: blockedTasks,                                              borderColor: '#ef4444' },
    ];
  });

  readonly overallPct = computed(() => {
    const d = this.dashData();
    if (!d || d.totalPlanned === 0) return 0;
    return Math.min(Math.round((d.totalCompleted / d.totalPlanned) * 100), 100);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('cycleId') ?? '';
    this.cycleId.set(id);
    // Detect if coming from past-cycles page
    const nav = this.router.getCurrentNavigation();
    this.fromPastCycles.set(!!history.state?.fromPastCycles);

    this.isLoading.set(true);
    this.http.get<Cycle>(`/api/cycles/${id}`).subscribe({
      next: (cycle) => {
        this.cycle.set(cycle);
        this.dashSvc.getDashboard(id).subscribe({
          next: (data) => {
            this.dashData.set(data);
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.hasError.set(true);
            this.snackBar.open('Could not load dashboard.', 'Close', { duration: 3000 });
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.hasError.set(true);
        this.snackBar.open('Could not load cycle.', 'Close', { duration: 3000 });
      },
    });
  }

  toggleAllTasks(): void { this.allTasksOpen.update((v) => !v); }

  goBack(): void {
    if (this.fromPastCycles()) this.router.navigate(['/past-cycles']);
    else this.router.navigate(['/home']);
  }

  goToCategory(cat: string): void {
    this.router.navigate(['/dashboard', this.cycleId(), 'category', cat]);
  }

  goToMember(m: MemberSummary): void {
    this.router.navigate(['/dashboard', this.cycleId(), 'member', m.memberId]);
  }

  memberStatusLabel(m: MemberSummary): string {
    if ((m as any).hasBlockers)             return 'Blocked';
    if (m.completedHours >= m.plannedHours) return 'Complete';
    if (m.completedHours > 0)               return 'In Progress';
    return 'Not Started';
  }

  memberStatusClass(m: MemberSummary): string {
    const s = this.memberStatusLabel(m);
    const map: Record<string,string> = {
      'Blocked': 'badge-blocked', 'Complete': 'badge-completed',
      'In Progress': 'badge-in-progress', 'Not Started': 'badge-not-started',
    };
    return map[s] ?? '';
  }

  memberPct(m: MemberSummary): number {
    return m.plannedHours ? Math.min(Math.round((m.completedHours / m.plannedHours) * 100), 100) : 0;
  }

  catPct(c: CategorySummary): number {
    return c.budgetHours ? Math.min(Math.round((c.spentHours / c.budgetHours) * 100), 100) : 0;
  }

  catBarColor(c: CategorySummary): string {
    const p = this.catPct(c);
    if (p >= 100) return '#22c55e';
    if (p >= 50)  return '#3b82f6';
    return '#f97316';
  }

  catLabel(cat: string): string { return CATEGORY_META[cat]?.label ?? cat; }
  catClass(cat: string): string { return CATEGORY_META[cat]?.cssClass ?? 'badge-other'; }

  statusBadgeClass(status: CycleStatus): string {
    const m: Record<string, string> = {
      [CycleStatus.Open]: 'badge-cycle-open',
      [CycleStatus.Frozen]: 'badge-cycle-frozen',
      [CycleStatus.Completed]: 'badge-cycle-completed',
    };
    return m[status] ?? '';
  }
}
