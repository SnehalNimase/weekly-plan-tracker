import { Component, Inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="confirm-dialog">
      <div class="dialog-icon" [class.danger]="data.destructive">
        <mat-icon>{{ data.destructive ? 'warning' : 'help_outline' }}</mat-icon>
      </div>
      <h2 mat-dialog-title>{{ data.title }}</h2>
      <mat-dialog-content>
        <p>{{ data.message }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button (click)="dialogRef.close(false)">
          {{ data.cancelLabel ?? 'Cancel' }}
        </button>
        <button mat-flat-button
                [color]="data.destructive ? 'warn' : 'primary'"
                (click)="dialogRef.close(true)">
          {{ data.confirmLabel ?? 'Confirm' }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .confirm-dialog { padding: 8px; max-width: 380px; }
    .dialog-icon {
      width: 52px; height: 52px; border-radius: 50%;
      background: rgba(99,102,241,.12); display: flex;
      align-items: center; justify-content: center; margin-bottom: 16px;
      mat-icon { color: var(--mat-sys-primary); font-size: 24px; }
      &.danger { background: rgba(239,68,68,.12); mat-icon { color: #ef4444; } }
    }
    h2[mat-dialog-title] { margin: 0 0 4px; font-size: 1.1rem; font-weight: 700; }
    mat-dialog-content p { margin: 0; color: var(--text-secondary,#6b7280); }
    mat-dialog-actions { padding-top: 20px; gap: 8px; }
  `],
})
export class ConfirmDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData
  ) {}
}
