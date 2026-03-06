import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CycleService } from '../../core/services/cycle.service';
import { AuthService } from '../../core/services/auth.service';
import { Cycle } from '../../shared/models/cycle.model';
import { CycleStatus } from '../../shared/enums/cycle-status.enum';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

export interface ActionCard {
  icon: string;
  emoji: string;
  title: string;
  subtitle: string;
  route?: string;
  action?: () => void;
  danger?: boolean;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  private cycleService = inject(CycleService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  currentUser = this.authService.currentUser;
  isLead = this.authService.isLead;
  isLoading = signal(true);
  activeCycle = signal<Cycle | null>(null);

  readonly CycleStatus = CycleStatus;

  /** Computed action cards based on role + cycle state */
  readonly cards = computed<ActionCard[]>(() => {
    const cycle = this.activeCycle();
    const lead = this.isLead();
    const status = cycle?.status ?? null;

    if (lead) {
      if (!cycle || status === CycleStatus.Completed) {
        return [
          { icon: 'rocket_launch', emoji: '🚀', title: 'Start a New Week', subtitle: 'Set up a new planning cycle.', route: '/cycle/setup' },
          { icon: 'list_alt', emoji: '📋', title: 'Manage Backlog', subtitle: 'Add, edit, or browse work items.', route: '/backlog' },
          { icon: 'group', emoji: '👥', title: 'Manage Team Members', subtitle: 'Add or remove team members.', route: '/team' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
        ];
      }
      if (status === CycleStatus.Open || status === CycleStatus.Setup) {
        return [
          { icon: 'lock', emoji: '👁️', title: 'Review and Freeze the Plan', subtitle: "Check everyone's hours and lock the plan.", route: '/freeze-review' },
          { icon: 'edit_calendar', emoji: '📝', title: 'Plan My Work', subtitle: 'Pick backlog items and commit hours.', route: '/planning' },
          { icon: 'list_alt', emoji: '📋', title: 'Manage Backlog', subtitle: 'Add, edit, or browse work items.', route: '/backlog' },
          { icon: 'group', emoji: '👥', title: 'Manage Team Members', subtitle: 'Add or remove team members.', route: '/team' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
          { icon: 'cancel', emoji: '❌', title: "Cancel This Week's Planning", subtitle: 'Erase all plans and start over.', danger: true, action: () => this.cancelPlanning() },
        ];
      }
      if (status === CycleStatus.Frozen) {
        return [
          { icon: 'lock', emoji: '🔒', title: 'Review Frozen Plan', subtitle: 'View the locked plan for this week.', route: '/freeze-review' },
          { icon: 'list_alt', emoji: '📋', title: 'Manage Backlog', subtitle: 'Add, edit, or browse work items.', route: '/backlog' },
          { icon: 'group', emoji: '👥', title: 'Manage Team Members', subtitle: 'Add or remove team members.', route: '/team' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
        ];
      }
    } else {
      // Team Member
      if (!cycle || status === CycleStatus.Completed) {
        return [
          { icon: 'list_alt', emoji: '📋', title: 'Manage Backlog', subtitle: 'Browse the team backlog.', route: '/backlog' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
        ];
      }
      if (status === CycleStatus.Open || status === CycleStatus.Setup) {
        return [
          { icon: 'edit_calendar', emoji: '📝', title: 'Plan My Work', subtitle: 'Pick backlog items and commit your 30 hours.', route: '/planning' },
          { icon: 'list_alt', emoji: '📋', title: 'Manage Backlog', subtitle: 'Browse the team backlog.', route: '/backlog' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
        ];
      }
      if (status === CycleStatus.Frozen) {
        return [
          { icon: 'trending_up', emoji: '📈', title: 'Update My Progress', subtitle: 'Log how your tasks are going this week.', route: '/progress' },
          { icon: 'history', emoji: '📅', title: 'View Past Weeks', subtitle: 'Look at completed planning cycles.', route: '/past-cycles' },
        ];
      }
    }
    return [];
  });

  /** Info banner text */
  readonly infoBanner = computed<{ text: string; type: 'info' | 'success' | 'warn' } | null>(() => {
    const cycle = this.activeCycle();
    const status = cycle?.status ?? null;
    const lead = this.isLead();

    if (!cycle || status === CycleStatus.Completed) {
      return lead
        ? { text: "No planning weeks yet. Click 'Start a New Week' to begin!", type: 'info' }
        : { text: "There's no active plan for you right now. Check back on Tuesday or ask your Team Lead.", type: 'info' };
    }
    if ((status === CycleStatus.Open || status === CycleStatus.Setup) && lead) {
      return { text: 'Planning is open! Team members can now plan their work.', type: 'success' };
    }
    return null;
  });

  ngOnInit(): void {
    this.cycleService.loadActiveCycle().subscribe({
      next: (cycle) => { this.activeCycle.set(cycle); this.isLoading.set(false); },
      error: () => { this.activeCycle.set(null); this.isLoading.set(false); },
    });
  }

  navigate(card: ActionCard): void {
    if (card.action) { card.action(); return; }
    if (card.route) this.router.navigate([card.route]);
  }

  getGreeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 17) return 'afternoon';
    return 'evening';
  }

  private cancelPlanning(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: "Cancel This Week's Planning",
        message: 'This will erase all member plans for the current cycle. The cycle will be reset. Are you sure?',
        destructive: true,
        confirmLabel: 'Yes, Cancel Planning',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      const cycle = this.activeCycle();
      if (!cycle) return;
      this.cycleService.deleteCycle(cycle.id).subscribe({
        next: () => {
          this.activeCycle.set(null);
          this.snackBar.open("This week's planning has been cancelled.", 'OK', { duration: 3000 });
        },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed to cancel.', 'Close', { duration: 4000 }),
      });
    });
  }
}
