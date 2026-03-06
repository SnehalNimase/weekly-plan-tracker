import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { CycleService } from '../../core/services/cycle.service';
import { Cycle } from '../../shared/models/cycle.model';
import { CycleStatus } from '../../shared/enums/cycle-status.enum';

@Component({
  selector: 'app-past-cycles',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDividerModule,
  ],
  templateUrl: './past-cycles.component.html',
  styleUrl: './past-cycles.component.scss',
})
export class PastCyclesComponent implements OnInit {
  private cycleService = inject(CycleService);
  private router       = inject(Router);
  private snackBar     = inject(MatSnackBar);

  isLoading = signal(true);
  cycles    = signal<Cycle[]>([]);
  readonly CycleStatus = CycleStatus;

  ngOnInit(): void {
    this.cycleService.getCycleHistory().subscribe({
      next: (list) => {
        // Sort newest first
        const sorted = [...list].sort((a, b) =>
          new Date(b.weekStartDate).getTime() - new Date(a.weekStartDate).getTime()
        );
        this.cycles.set(sorted);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Could not load past cycles.', 'Close', { duration: 3000 });
      },
    });
  }

  viewDashboard(cycle: Cycle): void {
    this.router.navigate(['/dashboard', cycle.id], { state: { fromPastCycles: true } });
  }

  cycleStatusClass(status: CycleStatus): string {
    const m: Record<string, string> = {
      [CycleStatus.Completed]: 'badge-cycle-completed',
      [CycleStatus.Frozen]:    'badge-cycle-frozen',
      [CycleStatus.Open]:      'badge-cycle-open',
    };
    return m[status] ?? '';
  }

  cycleStatusLabel(status: CycleStatus): string {
    const m: Record<string, string> = {
      [CycleStatus.Completed]: 'Completed',
      [CycleStatus.Frozen]:    'Frozen',
      [CycleStatus.Open]:      'Open',
    };
    return m[status] ?? status;
  }
}
