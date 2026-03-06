import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { TeamService } from '../../core/services/team.service';
import { AuthService } from '../../core/services/auth.service';
import { TeamMember } from '../../shared/models/team-member.model';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-team',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatDialogModule,
  ],
  templateUrl: './team.component.html',
  styleUrl: './team.component.scss',
})
export class TeamComponent implements OnInit {
  private teamService = inject(TeamService);
  private authService = inject(AuthService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  members = signal<TeamMember[]>([]);
  isLoading = signal(true);
  isAdding = signal(false);
  currentUser = this.authService.currentUser;

  /** New member name input (two-way bound) */
  newMemberName = '';

  /** The one-and-only lead */
  readonly lead = computed(() =>
    this.members().find((m) => m.isLead) ?? null
  );

  /** Active non-lead members */
  readonly activeMembers = computed(() =>
    this.members().filter((m) => !m.isLead && m.isActive)
  );

  /** Inactive members */
  readonly inactiveMembers = computed(() =>
    this.members().filter((m) => !m.isActive)
  );

  ngOnInit(): void {
    this.loadMembers();
  }

  // ─── Load ──────────────────────────────────────────────────────────────
  loadMembers(): void {
    this.isLoading.set(true);
    this.teamService.getMembers().subscribe({
      next: (list) => {
        this.members.set(list);
        this.authService.refreshCurrentUser(list);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Failed to load team.', 'Close', { duration: 3000 });
      },
    });
  }

  // ─── Add Member ────────────────────────────────────────────────────────
  addMember(): void {
    const name = this.newMemberName.trim();
    if (!name) return;
    this.isAdding.set(true);
    this.teamService.createMember({ name }).subscribe({
      next: () => {
        this.newMemberName = '';
        this.isAdding.set(false);
        this.snackBar.open(`${name} added to the team!`, 'OK', { duration: 2500 });
        this.loadMembers();
      },
      error: (e) => {
        this.isAdding.set(false);
        this.snackBar.open(e?.error?.message ?? 'Failed to add member.', 'Close', { duration: 4000 });
      },
    });
  }

  // ─── Make Lead ─────────────────────────────────────────────────────────
  makeLead(member: TeamMember): void {
    const currentLead = this.lead();
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Change Team Lead',
        message: `Promote ${member.name} to Team Lead?${currentLead ? ` ${currentLead.name} will become a Member.` : ''}`,
        confirmLabel: 'Make Lead',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.teamService.makeLead(member.id).subscribe({
        next: () => {
          this.snackBar.open(`${member.name} is now Team Lead.`, 'OK', { duration: 3000 });
          this.loadMembers();
        },
        error: (e) =>
          this.snackBar.open(e?.error?.message ?? 'Failed to update lead.', 'Close', { duration: 4000 }),
      });
    });
  }

  // ─── Remove Member ─────────────────────────────────────────────────────
  removeMember(member: TeamMember): void {
    if (member.isLead) {
      this.snackBar.open(
        'Cannot remove the Team Lead. Assign another lead first.',
        'OK',
        { duration: 4000 }
      );
      return;
    }
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Remove Member',
        message: `Remove ${member.name} from the team? This cannot be undone.`,
        destructive: true,
        confirmLabel: 'Remove',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.teamService.deleteMember(member.id).subscribe({
        next: () => {
          this.snackBar.open(`${member.name} removed.`, 'OK', { duration: 2500 });
          this.loadMembers();
        },
        error: (e) =>
          this.snackBar.open(e?.error?.message ?? 'Failed to remove.', 'Close', { duration: 4000 }),
      });
    });
  }

  // ─── Helpers ───────────────────────────────────────────────────────────
  getInitials(name: string): string {
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  avatarColor(id: string): string {
    const palette = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6'];
    const hash = id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    return palette[hash % palette.length];
  }

  isCurrentUser(member: TeamMember): boolean {
    return this.currentUser()?.id === member.id;
  }
}
