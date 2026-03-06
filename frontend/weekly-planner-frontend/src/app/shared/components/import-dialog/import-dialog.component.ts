import { Component, inject } from '@angular/core';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';

@Component({
  selector: 'app-import-dialog',
  standalone: true,
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  template: `
    <h2 mat-dialog-title>
      <mat-icon class="title-icon">upload_file</mat-icon>
      Load Data from File
    </h2>
    <mat-dialog-content>
      <p class="desc">Select a <strong>WeeklyPlanTracker JSON backup</strong> file. This will <strong>replace all existing data</strong>.</p>
      <div class="file-zone" (click)="fileInput.click()" [class.has-file]="selectedFile">
        <mat-icon class="zone-icon">{{ selectedFile ? 'check_circle' : 'folder_open' }}</mat-icon>
        <span>{{ selectedFile ? selectedFile.name : 'Click to choose a JSON file' }}</span>
      </div>
      <input #fileInput type="file" accept=".json" style="display:none"
             (change)="onFileSelected($event)" />
      @if (error) {
        <p class="error-msg"><mat-icon>error</mat-icon> {{ error }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()" [disabled]="isLoading">Cancel</button>
      <button mat-flat-button color="primary" class="confirm-btn"
              (click)="confirm()"
              [disabled]="!selectedFile || isLoading">
        @if (isLoading) {
          <mat-progress-spinner diameter="18" mode="indeterminate" />
        } @else {
          <ng-container>
            <mat-icon>restore</mat-icon> Restore Data
          </ng-container>
        }
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    h2 { display: flex; align-items: center; gap: 10px; font-family: 'Inter', sans-serif; font-weight: 800; }
    .title-icon { color: var(--mat-sys-primary); }
    .desc { margin: 0 0 18px; font-size: 0.9rem; color: var(--text-secondary, #6b7280); line-height: 1.5; }
    .file-zone {
      border: 2px dashed rgba(99,102,241,.4); border-radius: 12px;
      padding: 28px 16px; text-align: center; cursor: pointer;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      transition: border-color .15s, background .15s;
      &:hover { border-color: var(--mat-sys-primary); background: rgba(99,102,241,.04); }
      &.has-file { border-color: #10b981; background: rgba(16,185,129,.04); }
    }
    .zone-icon { font-size: 36px; width: 36px; height: 36px; opacity: .6; }
    .error-msg { color: #ef4444; display: flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 0.85rem; }
    .confirm-btn { display: flex; align-items: center; gap: 6px; }
    mat-dialog-content { min-width: 360px; }
  `],
})
export class ImportDialogComponent {
  private dialogRef = inject(MatDialogRef<ImportDialogComponent>);
  private dataService = inject(DataService);
  private snackBar = inject(MatSnackBar);

  selectedFile: File | null = null;
  isLoading = false;
  error = '';

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      this.error = 'Please select a .json file.';
      return;
    }
    this.error = '';
    this.selectedFile = file;
  }

  confirm(): void {
    if (!this.selectedFile) return;
    this.isLoading = true;
    const reader = new FileReader();
    reader.onload = (e) => {
      const jsonText = e.target?.result as string;
      // Quick client-side validation
      try {
        const parsed = JSON.parse(jsonText);
        if (parsed.appName !== 'WeeklyPlanTracker') {
          this.error = 'Invalid file: not a WeeklyPlanTracker backup.';
          this.isLoading = false;
          return;
        }
      } catch {
        this.error = 'Invalid JSON file.';
        this.isLoading = false;
        return;
      }

      this.dataService.importBackup(jsonText).subscribe({
        next: (res) => {
          this.isLoading = false;
          this.snackBar.open(res.message, 'OK', { duration: 3000 });
          this.dialogRef.close(true); // signal parent to refresh
        },
        error: (e) => {
          this.isLoading = false;
          this.error = e?.error?.message ?? 'Import failed — check the file and try again.';
        },
      });
    };
    reader.readAsText(this.selectedFile);
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}
