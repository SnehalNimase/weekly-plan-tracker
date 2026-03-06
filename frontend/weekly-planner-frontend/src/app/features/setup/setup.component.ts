import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TeamService } from '../../core/services/team.service';
import { concatMap, from } from 'rxjs';

/** Local draft member before any API calls */
interface DraftMember {
  name: string;
  isLead: boolean;
}

@Component({
  selector: 'app-setup',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './setup.component.html',
  styleUrl: './setup.component.scss',
})
export class SetupComponent {
  private teamService = inject(TeamService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);

  newName = '';
  members = signal<DraftMember[]>([]);
  isLoading = signal(false);

  readonly hasLead = computed(() => this.members().some((m) => m.isLead));
  readonly canFinish = computed(() => this.members().length > 0 && this.hasLead());

  /** Add person to local list */
  addPerson(): void {
    const name = this.newName.trim();
    if (!name) return;

    // Ignore duplicates (case-insensitive)
    const already = this.members().some(
      (m) => m.name.toLowerCase() === name.toLowerCase()
    );
    if (already) {
      this.snackBar.open(`"${name}" is already in the list.`, 'OK', { duration: 2000 });
      return;
    }

    // First person auto-becomes Lead
    const isFirstPerson = this.members().length === 0;
    this.members.update((list) => [...list, { name, isLead: isFirstPerson }]);
    this.newName = '';
  }

  /** Reassign lead to this member */
  makeLead(index: number): void {
    this.members.update((list) =>
      list.map((m, i) => ({ ...m, isLead: i === index }))
    );
  }

  /** Remove a member; if they were lead, auto-assign to first remaining */
  remove(index: number): void {
    this.members.update((list) => {
      const updated = list.filter((_, i) => i !== index);
      const anyLead = updated.some((m) => m.isLead);
      if (!anyLead && updated.length > 0) updated[0] = { ...updated[0], isLead: true };
      return updated;
    });
  }

  /** POST all members in order, then navigate */
  finish(): void {
    if (!this.canFinish()) return;
    this.isLoading.set(true);

    // Send members one by one; first member auto-becomes lead on backend
    const names = this.members().map((m) => m.name);
    // Lead is always the member with isLead=true in our list — send lead first
    const sorted = [...this.members()].sort((a, b) =>
      a.isLead === b.isLead ? 0 : a.isLead ? -1 : 1
    );

    from(sorted)
      .pipe(concatMap((m) => this.teamService.createMember({ name: m.name })))
      .subscribe({
        error: (err) => {
          this.isLoading.set(false);
          this.snackBar.open(
            err?.error?.message ?? 'Failed to save team. Please try again.',
            'Close',
            { duration: 4000 }
          );
        },
        complete: () => {
          this.isLoading.set(false);
          this.router.navigate(['/identity']);
        },
      });
  }

  /** Allow pressing Enter on the input to add */
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') this.addPerson();
  }
}
