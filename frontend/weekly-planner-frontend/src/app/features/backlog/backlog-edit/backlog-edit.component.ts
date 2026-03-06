import { Component, OnInit, inject, signal, input } from '@angular/core';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BacklogService } from '../../../core/services/backlog.service';
import { BacklogItem } from '../../../shared/models/backlog.model';

// Must match backend BacklogItemCategory enum values exactly
export const CATEGORIES = [
  { value: 'Feature',  label: 'Client Focused' },
  { value: 'TechDebt', label: 'Tech Debt'      },
  { value: 'Research', label: 'R&D'             },
];

function nonNegativeValidator(control: AbstractControl) {
  const v = Number(control.value);
  return !control.value || v >= 0.5 ? null : { tooSmall: true };
}

@Component({
  selector: 'app-backlog-edit',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './backlog-edit.component.html',
  styleUrl: './backlog-edit.component.scss',
})
export class BacklogEditComponent implements OnInit {
  private backlogService = inject(BacklogService);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  /** Route param injected via withComponentInputBinding() */
  readonly id = input<string>();

  isLoading = signal(false);
  isFetching = signal(false);
  existingItem = signal<BacklogItem | null>(null);

  readonly categories = CATEGORIES;
  readonly isEdit = () => !!this.id();

  form = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    description: ['', Validators.maxLength(2000)],
    category: ['', Validators.required],
    estimatedHours: [null as number | null, [Validators.min(0.5), Validators.max(500), nonNegativeValidator]],
  });

  ngOnInit(): void {
    const itemId = this.id();
    if (itemId) {
      this.isFetching.set(true);
      this.backlogService.getItem(itemId).subscribe({
        next: (item) => {
          this.existingItem.set(item);
          this.form.patchValue({
            title: item.title,
            description: item.description ?? '',
            category: item.category,
            estimatedHours: item.estimatedHours ?? null,
          });
          this.isFetching.set(false);
        },
        error: () => {
          this.isFetching.set(false);
          this.snackBar.open('Item not found.', 'Close', { duration: 3000 });
          this.router.navigate(['/backlog']);
        },
      });
    }
  }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    const dto = {
      title: this.form.value.title!.trim(),
      description: this.form.value.description?.trim() || undefined,
      category: this.form.value.category!,
      estimatedHours: this.form.value.estimatedHours != null ? Number(this.form.value.estimatedHours) : undefined,
    };

    this.isLoading.set(true);
    const req = this.isEdit()
      ? this.backlogService.updateItem(this.id()!, dto)
      : this.backlogService.createItem(dto as any);

    req.subscribe({
      next: () => {
        this.isLoading.set(false);
        this.snackBar.open(this.isEdit() ? 'Changes saved!' : 'Backlog item saved!', 'OK', { duration: 3000 });
        this.router.navigate(['/backlog']);
      },
      error: (e) => {
        this.isLoading.set(false);
        this.snackBar.open(e?.error?.message ?? 'Failed. Please try again.', 'Close', { duration: 4000 });
      },
    });
  }

  cancel(): void { this.router.navigate(['/backlog']); }

  getCategoryLabel(val: string): string {
    return CATEGORIES.find((c) => c.value === val)?.label ?? val;
  }
}
