import { Component, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { MatDialogRef, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { CATEGORY_META } from '../../../features/backlog/backlog-list/backlog-list.component';

export type ProgressStatus = 'NotStarted' | 'InProgress' | 'Completed' | 'Blocked';

export interface ProgressUpdateData {
  assignmentId: string;
  itemTitle: string;
  category: string;
  plannedHours: number;
  currentStatus?: ProgressStatus;
  currentHoursCompleted?: number;
  currentNotes?: string;
}

export interface ProgressUpdateResult {
  status: ProgressStatus;
  hoursCompleted: number;
  notes: string;
}

function halfStep(ctrl: AbstractControl) {
  const v = Number(ctrl.value);
  return v >= 0 && v % 0.5 === 0 ? null : { halfStep: true };
}

@Component({
  selector: 'app-progress-update-modal',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title>Update Progress</h2>
    <mat-dialog-content>
      <div class="item-context">
        <span class="item-title">{{ data.itemTitle }}</span>
        <span class="item-badge {{ catClass() }}">{{ catLabel() }}</span>
        <span class="planned-text">Planned: {{ data.plannedHours }}h</span>
      </div>

      <form [formGroup]="form" class="update-form">
        <!-- Status -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Status</mat-label>
          <mat-select formControlName="status" (selectionChange)="onStatusChange()">
            <mat-option value="NotStarted">Not Started</mat-option>
            <mat-option value="InProgress">In Progress</mat-option>
            <mat-option value="Completed">Completed</mat-option>
            <mat-option value="Blocked">Blocked</mat-option>
          </mat-select>
        </mat-form-field>

        <!-- Hours Completed -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Hours completed so far</mat-label>
          <input matInput type="number" formControlName="hoursCompleted"
                 min="0" [max]="data.plannedHours" step="0.5" />
          @if (form.get('hoursCompleted')?.hasError('min')) {
            <mat-error>Cannot be negative.</mat-error>
          }
          @if (form.get('hoursCompleted')?.hasError('max')) {
            <mat-error>Cannot exceed planned hours ({{ data.plannedHours }}h).</mat-error>
          }
        </mat-form-field>

        <!-- Notes -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Notes (optional)</mat-label>
          <textarea matInput formControlName="notes" rows="3"
                    placeholder="Any blockers or notes? (optional)"></textarea>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" (click)="save()"
              [disabled]="form.invalid">Save Update</button>
    </mat-dialog-actions>
  `,
  styles: [`
    h2 { font-family: 'Inter', sans-serif; font-weight: 800; font-size: 1.1rem; }
    mat-dialog-content { min-width: 360px; padding-top: 8px !important; }
    .item-context { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
    .item-title { font-weight: 700; font-size: 0.92rem; }
    .item-badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; font-size: 0.7rem; font-weight: 700; }
    .planned-text { font-size: 0.78rem; color: #6b7280; }
    .update-form { display: flex; flex-direction: column; gap: 4px; }
    .full-width { width: 100%; }
  `],
})
export class ProgressUpdateModalComponent {
  readonly dialogRef = inject(MatDialogRef<ProgressUpdateModalComponent>);
  readonly data = inject<ProgressUpdateData>(MAT_DIALOG_DATA);
  private fb = inject(FormBuilder);

  form = this.fb.group({
    status: [this.data.currentStatus ?? 'NotStarted' as ProgressStatus, Validators.required],
    hoursCompleted: [
      this.data.currentHoursCompleted ?? 0,
      [Validators.required, Validators.min(0), Validators.max(this.data.plannedHours), halfStep],
    ],
    notes: [this.data.currentNotes ?? ''],
  });

  catLabel(): string { return CATEGORY_META[this.data.category]?.label ?? this.data.category; }
  catClass(): string { return CATEGORY_META[this.data.category]?.cssClass ?? 'badge-other'; }

  onStatusChange(): void {
    const s = this.form.value.status as ProgressStatus;
    const ctrl = this.form.get('hoursCompleted')!;
    if (s === 'Completed') {
      ctrl.setValue(this.data.plannedHours);
      ctrl.disable();
    } else if (s === 'NotStarted') {
      ctrl.setValue(0);
      ctrl.disable();
    } else {
      ctrl.enable();
    }
  }

  save(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.dialogRef.close({
      status: v.status as ProgressStatus,
      hoursCompleted: Number(v.hoursCompleted),
      notes: v.notes ?? '',
    } as ProgressUpdateResult);
  }

  cancel(): void { this.dialogRef.close(undefined); }
}
