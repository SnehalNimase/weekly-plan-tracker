import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { ProgressService, MemberProgress, CycleProgress } from '../../core/services/progress.service';
import { AssignmentService } from '../../core/services/assignment.service';
import { CycleService } from '../../core/services/cycle.service';
import { AuthService } from '../../core/services/auth.service';
import { Cycle } from '../../shared/models/cycle.model';
import {
  ProgressUpdateModalComponent,
  ProgressUpdateData,
  ProgressUpdateResult,
} from '../../shared/components/progress-update-modal/progress-update-modal.component';
import { CATEGORY_META } from '../backlog/backlog-list/backlog-list.component';
import { forkJoin } from 'rxjs';

// The progress endpoint returns assignments as MemberAssignmentProgress
// but we need both the member list AND the per-task list
interface MyTask {
  assignmentId: string;
  backlogItemId: string;
  title: string;
  category: string;
  plannedHours: number;
  hoursCompleted: number;
  status: string;
  notes?: string;
}

interface TeamMemberRow {
  memberName: string;
  cycleMemberId: string;
  tasks: MyTask[];
  isExpanded: boolean;
}

@Component({
  selector: 'app-progress',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatDividerModule,
  ],
  templateUrl: './progress.component.html',
  styleUrl: './progress.component.scss',
})
export class ProgressComponent implements OnInit {
  private progressService = inject(ProgressService);
  private assignmentSvc   = inject(AssignmentService);
  private cycleService    = inject(CycleService);
  private authService     = inject(AuthService);
  private dialog          = inject(MatDialog);
  private snackBar        = inject(MatSnackBar);
  private router          = inject(Router);

  isLoading    = signal(true);
  hasError     = signal(false);
  toastMessage = signal<string | null>(null);
  teamOverviewOpen = signal(false);

  cycle        = signal<Cycle | null>(null);
  myTasks      = signal<MyTask[]>([]);
  teamRows     = signal<TeamMemberRow[]>([]);

  readonly isLead       = this.authService.isLead;
  readonly currentUser  = this.authService.currentUser;

  readonly totalPlanned   = computed(() => this.myTasks().reduce((s, t) => s + t.plannedHours, 0));
  readonly totalCompleted = computed(() => this.myTasks().reduce((s, t) => s + t.hoursCompleted, 0));
  readonly progressPct    = computed(() =>
    this.totalPlanned() ? Math.min(Math.round((this.totalCompleted() / this.totalPlanned()) * 100), 100) : 0
  );
  readonly progressColor  = computed(() => this.progressPct() === 100 ? '#3b82f6' : '#22c55e');

  ngOnInit(): void { this.loadData(); }

  loadData(): void {
    this.isLoading.set(true);
    const userId = this.currentUser()?.id;
    if (!userId) { this.isLoading.set(false); return; }

    this.cycleService.loadActiveCycle().subscribe({
      next: (cycle) => {
        this.cycle.set(cycle);
        forkJoin({
          myProgress:  this.progressService.getMemberProgress(cycle.id, userId),
          cycleProgress: this.progressService.getCycleProgress(cycle.id),
        }).subscribe({
          next: ({ myProgress, cycleProgress }) => {
            // Build my tasks from getMemberProgress
            this.myTasks.set(myProgress.map((t) => ({
              assignmentId: t.assignmentId,
              backlogItemId: t.backlogItemId,
              title: t.title,
              category: t.category,
              plannedHours: t.plannedHours,
              hoursCompleted: Math.round((t.plannedHours * t.completionPercent) / 100 * 2) / 2,
              status: t.completionPercent === 100 ? 'Completed'
                     : t.completionPercent === 0 ? 'NotStarted' : 'InProgress',
              notes: undefined,
            })));

            // Build team rows for lead
            if (this.isLead()) {
              this.buildTeamRows(cycle.id, cycleProgress);
            }
            this.isLoading.set(false);
          },
          error: () => {
            this.isLoading.set(false);
            this.hasError.set(true);
            this.snackBar.open('Could not load progress.', 'Close', { duration: 3000 });
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('No active cycle.', 'Close', { duration: 3000 });
        this.router.navigate(['/home']);
      },
    });
  }

  private buildTeamRows(cycleId: string, cycleProgress: CycleProgress): void {
    const rows: TeamMemberRow[] = cycleProgress.members.map((m: MemberProgress) => ({
      memberName: m.memberName,
      cycleMemberId: m.cycleMemberId.toString(),
      tasks: [], // lazy-loaded on expand
      isExpanded: false,
    }));
    this.teamRows.set(rows);
  }

  toggleTeamOverview(): void { this.teamOverviewOpen.update((v) => !v); }

  toggleMemberRow(index: number): void {
    const rows = [...this.teamRows()];
    rows[index] = { ...rows[index], isExpanded: !rows[index].isExpanded };
    this.teamRows.set(rows);
  }

  memberStatus(row: TeamMemberRow): string {
    if (row.tasks.some((t) => t.status === 'Blocked')) return '🔴 Has blockers';
    if (row.tasks.length > 0 && row.tasks.every((t) => t.status === 'Completed')) return '✅ All done';
    const done = row.tasks.filter((t) => t.status === 'Completed').length;
    return `${done}/${row.tasks.length} tasks done`;
  }

  openUpdateModal(task: MyTask): void {
    const ref = this.dialog.open(ProgressUpdateModalComponent, {
      data: {
        assignmentId: task.assignmentId,
        itemTitle: task.title,
        category: task.category,
        plannedHours: task.plannedHours,
        currentStatus: task.status,
        currentHoursCompleted: task.hoursCompleted,
        currentNotes: task.notes,
      } as ProgressUpdateData,
      maxWidth: '480px', width: '100%',
    });

    ref.afterClosed().subscribe((result: ProgressUpdateResult | undefined) => {
      if (!result) return;
      // Map to the API payload — update via assignment service
      this.assignmentSvc.updateAssignment(task.assignmentId, {
        actualHours: result.hoursCompleted,
        isCompleted: result.status === 'Completed',
      }).subscribe({
        next: () => {
          // Update local state
          this.myTasks.update((tasks) =>
            tasks.map((t) => t.assignmentId === task.assignmentId
              ? { ...t, status: result.status, hoursCompleted: result.hoursCompleted, notes: result.notes }
              : t
            )
          );
          this.showToast(`Progress updated: ${task.title} → ${this.statusLabel(result.status)}`);
        },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed to save.', 'Close', { duration: 3000 }),
      });
    });
  }

  statusLabel(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'Not Started', InProgress: 'In Progress',
      Completed: 'Completed', Blocked: 'Blocked',
    };
    return m[s] ?? s;
  }

  statusClass(s: string): string {
    const m: Record<string, string> = {
      NotStarted: 'badge-not-started', InProgress: 'badge-in-progress',
      Completed: 'badge-completed', Blocked: 'badge-blocked',
    };
    return m[s] ?? '';
  }

  catLabel(cat: string): string { return CATEGORY_META[cat]?.label ?? cat; }
  catClass(cat: string): string { return CATEGORY_META[cat]?.cssClass ?? 'badge-other'; }

  showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
