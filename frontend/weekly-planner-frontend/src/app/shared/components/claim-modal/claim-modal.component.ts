import { Component, Inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
} from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BacklogItem } from '../../models/backlog.model';

export interface ClaimModalData {
  item: BacklogItem;
  remainingHours: number;
  categoryBudgetHours: number;
  categorySpentHours: number;
}

export interface ClaimModalResult {
  plannedHours: number;
}

function halfHourValidator(control: AbstractControl) {
  const v = Number(control.value);
  if (!v || isNaN(v)) return { required: true };
  return v > 0 && v % 0.5 === 0 ? null : { halfHour: true };
}

@Component({
  selector: 'app-claim-modal',
  standalone: true,
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div class="claim-dialog">
      <div class="claim-header">
        <span class="category-badge" [style.background]="catBg()" [style.color]="catColor()">
          {{ data.item.category }}
        </span>
        <h2 mat-dialog-title>{{ data.item.title }}</h2>
        @if (data.item.description) {
          <p class="item-desc">{{ data.item.description }}</p>
        }
      </div>

      <mat-dialog-content>
        <!-- Budget info -->
        <div class="budget-grid">
          <div class="budget-cell">
            <span class="bLabel">Estimated</span>
            <span class="bValue">{{ data.item.estimatedHours }}h</span>
          </div>
          <div class="budget-cell">
            <span class="bLabel">Your Remaining</span>
            <span class="bValue" [class.low]="data.remainingHours <= 5">
              {{ data.remainingHours }}h
            </span>
          </div>
          <div class="budget-cell">
            <span class="bLabel">Category Left</span>
            <span class="bValue">
              {{ data.categoryBudgetHours - data.categorySpentHours | number:'1.0-1' }}h
            </span>
          </div>
        </div>

        <!-- Hours input -->
        <form [formGroup]="form" (ngSubmit)="confirm()">
          <mat-form-field appearance="outline" class="hours-field">
            <mat-label>Hours to Plan</mat-label>
            <mat-icon matPrefix>schedule</mat-icon>
            <input matInput type="number" step="0.5" min="0.5"
                   [max]="maxHours()"
                   formControlName="plannedHours"
                   placeholder="e.g. 2.5" />
            <mat-hint>0.5h increments · max {{ maxHours() }}h</mat-hint>
            @if (form.get('plannedHours')?.hasError('halfHour') && form.get('plannedHours')?.touched) {
              <mat-error>Must be in 0.5h increments</mat-error>
            }
            @if (form.get('plannedHours')?.hasError('max')) {
              <mat-error>Exceeds available {{ maxHours() }}h</mat-error>
            }
          </mat-form-field>

          <!-- Quick-pick chips -->
          <div class="quick-picks">
            <span class="qp-label">Quick pick:</span>
            @for (h of quickHours; track h) {
              @if (h <= maxHours()) {
                <button mat-stroked-button type="button"
                        class="qp-chip"
                        [class.selected]="form.value.plannedHours == h"
                        (click)="form.patchValue({ plannedHours: h })">
                  {{ h }}h
                </button>
              }
            }
          </div>
        </form>

        <!-- Warnings -->
        @if (willExceedBudget()) {
          <div class="warn-row">
            <mat-icon>warning</mat-icon>
            This would exceed the category budget.
          </div>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button (click)="dialogRef.close()">Cancel</button>
        <button mat-flat-button color="primary" (click)="confirm()"
                [disabled]="form.invalid || willExceedBudget()">
          <mat-icon>add_task</mat-icon> Claim Task
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .claim-dialog { padding: 8px; width: 400px; max-width: 100%; }
    .claim-header { margin-bottom: 4px; }
    h2[mat-dialog-title] { margin: 6px 0 4px; font-size: 1.05rem; font-weight: 700; line-height: 1.3; }
    .item-desc { margin: 0 0 8px; font-size: 0.83rem; color: var(--text-secondary,#6b7280); }
    .category-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 8px; }
    .budget-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; background: var(--page-bg,#f8fafc); border-radius: 12px; padding: 14px; margin: 8px 0 16px; }
    .budget-cell { display: flex; flex-direction: column; gap: 2px; .bLabel { font-size: 0.7rem; text-transform: uppercase; letter-spacing: .05em; color: var(--text-secondary,#6b7280); font-weight: 600; } .bValue { font-size: 1rem; font-weight: 700; color: var(--text-primary,#111827); font-family: 'Inter',sans-serif; &.low { color: #ef4444; } } }
    .hours-field { width: 100%; margin-top: 4px; }
    .quick-picks { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 10px; .qp-label { font-size: 0.78rem; color: var(--text-secondary,#6b7280); font-weight: 600; } .qp-chip { height: 30px; border-radius: 20px !important; min-width: 0; padding: 0 12px; font-size: 0.8rem; &.selected { background: rgba(99,102,241,.12); border-color: var(--mat-sys-primary); color: var(--mat-sys-primary); font-weight: 700; } } }
    .warn-row { display: flex; align-items: center; gap: 8px; color: #f59e0b; font-size: 0.83rem; margin-top: 10px; font-weight: 600; mat-icon { font-size: 16px; width: 16px; } }
    mat-dialog-actions { padding-top: 8px; gap: 8px; }
  `],
})
export class ClaimModalComponent {
  readonly quickHours = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8];
  form!: FormGroup;

  constructor(
    public dialogRef: MatDialogRef<ClaimModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ClaimModalData,
    private fb: FormBuilder
  ) {
    this.form = this.fb.group({
      plannedHours: [
        data.item.estimatedHours,
        [Validators.required, halfHourValidator, Validators.min(0.5), Validators.max(this.maxHours())],
      ],
    });
  }

  maxHours(): number {
    const catLeft = this.data.categoryBudgetHours - this.data.categorySpentHours;
    return Math.min(this.data.remainingHours, catLeft, 30);
  }

  willExceedBudget(): boolean {
    const v = Number(this.form.value.plannedHours);
    const catLeft = this.data.categoryBudgetHours - this.data.categorySpentHours;
    return v > catLeft;
  }

  confirm(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const result: ClaimModalResult = {
      plannedHours: Number(this.form.value.plannedHours),
    };
    this.dialogRef.close(result);
  }

  catBg(): string {
    const map: Record<string, string> = {
      Feature: 'rgba(99,102,241,.12)', Bug: 'rgba(239,68,68,.12)',
      'Tech Debt': 'rgba(245,158,11,.12)', Research: 'rgba(139,92,246,.12)',
      Support: 'rgba(16,185,129,.12)', Ops: 'rgba(59,130,246,.12)',
    };
    return map[this.data.item.category] ?? 'rgba(107,114,128,.1)';
  }

  catColor(): string {
    const map: Record<string, string> = {
      Feature: '#6366f1', Bug: '#ef4444', 'Tech Debt': '#f59e0b',
      Research: '#8b5cf6', Support: '#10b981', Ops: '#3b82f6',
    };
    return map[this.data.item.category] ?? '#6b7280';
  }
}
