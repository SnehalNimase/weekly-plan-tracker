import { Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NavbarComponent } from './layout/navbar/navbar.component';
import { DataService } from './core/services/data.service';
import { ImportDialogComponent } from './shared/components/import-dialog/import-dialog.component';
import { ConfirmDialogComponent } from './shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    NavbarComponent,
    MatButtonModule,
    MatIconModule,
    MatToolbarModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private dataService = inject(DataService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  isDownloading = signal(false);
  isSeeding = signal(false);
  isResetting = signal(false);

  // ── 1. Download Backup ────────────────────────────────────────────────────
  downloadBackup(): void {
    this.isDownloading.set(true);
    this.dataService.downloadBackup().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `WeeklyPlanTracker_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.isDownloading.set(false);
        this.snackBar.open('Backup downloaded!', 'OK', { duration: 2500 });
      },
      error: () => {
        this.isDownloading.set(false);
        this.snackBar.open('Export failed. Is the API running?', 'Close', { duration: 4000 });
      },
    });
  }

  // ── 2. Load from File ─────────────────────────────────────────────────────
  openImportDialog(): void {
    const ref = this.dialog.open(ImportDialogComponent, { maxWidth: '480px', width: '100%' });
    ref.afterClosed().subscribe((imported) => {
      if (imported) {
        // Hard-refresh the current route to pick up new data
        this.router.navigateByUrl('/', { skipLocationChange: true }).then(() =>
          this.router.navigate(['/home'])
        );
      }
    });
  }

  // ── 3. Seed Sample Data ───────────────────────────────────────────────────
  seedData(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Seed Sample Data',
        message:
          'This will erase all existing data and populate the app with demo team members and backlog items. Continue?',
        confirmLabel: 'Seed Data',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.isSeeding.set(true);
      this.dataService.seedData().subscribe({
        next: (res) => {
          this.isSeeding.set(false);
          this.snackBar.open(
            `Seeded: ${res.teamMembers} members, ${res.backlogItems} backlog items.`,
            'OK',
            { duration: 4000 }
          );
          this.router.navigate(['/identity']);
        },
        error: () => {
          this.isSeeding.set(false);
          this.snackBar.open('Seeding failed.', 'Close', { duration: 3000 });
        },
      });
    });
  }

  // ── 4. Reset App ──────────────────────────────────────────────────────────
  resetApp(): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Reset Everything?',
        message: 'This will permanently erase ALL your data — team members, backlog, cycles, plans, and progress. This cannot be undone.',
        destructive: true,
        confirmLabel: 'Reset App',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.isResetting.set(true);
      this.dataService.resetApp().subscribe({
        next: () => {
          this.isResetting.set(false);
          this.snackBar.open('App reset. Starting fresh.', 'OK', { duration: 3000 });
          // Clear local auth and redirect to setup
          localStorage.removeItem('wpt_current_user');
          this.router.navigate(['/setup']);
        },
        error: () => {
          this.isResetting.set(false);
          this.snackBar.open('Reset failed.', 'Close', { duration: 3000 });
        },
      });
    });
  }
}
