import { Component, inject } from '@angular/core';
import { ReactiveFormsModule, FormControl, Validators, AbstractControl } from '@angular/forms';
import { MatDialogRef, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BacklogItem } from '../../models/backlog.model';
import { CATEGORY_META } from '../../../features/backlog/backlog-list/backlog-list.component';

export interface HourCommitData {
  item: BacklogItem;
  myHoursLeft: number;
  categoryBudgetLeft: number;
  existingAssignmentId?: string; // if present: update mode
  existingHours?: number;        // pre-fill for update mode
}

export interface HourCommitResult {
  hours: number;
}

function halfStepValidator(ctrl: AbstractControl) {
  const v = Number(ctrl.value);
  if (!ctrl.value && ctrl.value !== 0) return null;
  return v > 0 && v % 0.5 === 0 ? null : { halfStep: true };
}

@Component({
  selector: 'app-hour-commit-modal',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <h2 mat-dialog-title>How many hours will you work on this?</h2>
    <mat-dialog-content>
      <!-- Item context -->
      <div class="item-context">
        <span class="item-title">{{ data.item.title }}</span>
        <span class="item-badge {{ catClass() }}">{{ catLabel() }}</span>
      </div>
      <div class="context-stats">
        <span>Your hours left: <strong>{{ data.myHoursLeft }}h</strong></span>
        <span>{{ catLabel() }} budget left: <strong>{{ data.categoryBudgetLeft }}h</strong></span>
        @if (data.item.estimatedHours) {
          <span>Estimate: <strong>{{ data.item.estimatedHours }}h</strong></span>
        }
      </div>

      <!-- Hours input -->
      <mat-form-field appearance="outline" class="hours-field">
        <mat-label>Hours to commit</mat-label>
        <input matInput type="number" [formControl]="hoursCtrl"
               min="0.5" step="0.5" placeholder="e.g. 4" />
        @if (hoursCtrl.hasError('required') && hoursCtrl.touched) {
          <mat-error>Hours required.</mat-error>
        }
        @if (hoursCtrl.hasError('min') && hoursCtrl.touched) {
          <mat-error>Minimum 0.5h.</mat-error>
        }
        @if (hoursCtrl.hasError('halfStep') && hoursCtrl.touched) {
          <mat-error>Must be in 0.5h increments (e.g. 1.5, 2, 2.5).</mat-error>
        }
      </mat-form-field>

      <!-- Warnings -->
      @if (exceedsMyHours()) {
        <div class="warn-block error">
          <mat-icon>error</mat-icon>
          You only have {{ data.myHoursLeft }}h left to plan.
        </div>
      } @else if (exceedsCategoryBudget()) {
        <div class="warn-block warn">
          <mat-icon>warning</mat-icon>
          ⚠ This exceeds the category budget by {{ overBudgetBy() }}h.
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary"
              (click)="confirm()"
              [disabled]="hoursCtrl.invalid || exceedsMyHours()">
        {{ data.existingAssignmentId ? 'Update Hours' : 'Add to My Plan' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    h2 { font-family: 'Inter', sans-serif; font-weight: 800; font-size: 1.1rem; }
    mat-dialog-content { min-width: 360px; padding-top: 8px !important; }
    .item-context { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
    .item-title { font-weight: 700; font-size: 0.95rem; }
    .item-badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; font-size: 0.7rem; font-weight: 700; }
    .context-stats { display: flex; flex-wrap: wrap; gap: 12px; font-size: 0.82rem; color: #6b7280; margin-bottom: 16px; }
    .hours-field { width: 100%; }
    .warn-block { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 8px; font-size: 0.82rem; font-weight: 600; margin-top: 8px;
      mat-icon { font-size: 18px; }
      &.error { background: rgba(239,68,68,.08); color: #ef4444; }
      &.warn  { background: rgba(245,158,11,.08); color: #92400e; }
    }
  `],
})
export class HourCommitModalComponent {
  readonly dialogRef = inject(MatDialogRef<HourCommitModalComponent>);
  readonly data = inject<HourCommitData>(MAT_DIALOG_DATA);

  hoursCtrl = new FormControl<number | null>(
    this.data.existingHours ??
    (Math.min((this.data.item.estimatedHours ?? 0), this.data.myHoursLeft) || null),
    [Validators.required, Validators.min(0.5), halfStepValidator]
  );


  catLabel(): string { return CATEGORY_META[this.data.item.category]?.label ?? this.data.item.category; }
  catClass(): string { return CATEGORY_META[this.data.item.category]?.cssClass ?? 'badge-other'; }

  exceedsMyHours(): boolean {
    const v = Number(this.hoursCtrl.value);
    return !!this.hoursCtrl.value && v > this.data.myHoursLeft;
  }

  exceedsCategoryBudget(): boolean {
    const v = Number(this.hoursCtrl.value);
    return !!this.hoursCtrl.value && v > this.data.categoryBudgetLeft;
  }

  overBudgetBy(): number {
    return Math.max(0, Number(this.hoursCtrl.value) - this.data.categoryBudgetLeft);
  }

  confirm(): void {
    if (this.hoursCtrl.invalid || this.exceedsMyHours()) return;
    this.dialogRef.close({ hours: Number(this.hoursCtrl.value) } as HourCommitResult);
  }

  cancel(): void { this.dialogRef.close(undefined); }
}
