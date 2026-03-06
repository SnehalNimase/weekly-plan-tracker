import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BacklogService } from '../../../core/services/backlog.service';
import { BacklogItem } from '../../../shared/models/backlog.model';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

// Map backend category strings → display label + CSS class
export const CATEGORY_META: Record<string, { label: string; cssClass: string; group: string }> = {
  Feature:  { label: 'Client Focused', cssClass: 'badge-client', group: 'client' },
  Bug:      { label: 'Client Focused', cssClass: 'badge-client', group: 'client' },
  TechDebt: { label: 'Tech Debt',      cssClass: 'badge-tech',   group: 'tech'   },
  Research: { label: 'R&D',            cssClass: 'badge-rd',     group: 'rd'     },
  Other:    { label: 'Other',          cssClass: 'badge-other',  group: 'other'  },
};

type StatusFilter = 'available' | 'all' | 'archived';

@Component({
  selector: 'app-backlog-list',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatDialogModule,
    MatTooltipModule,
  ],
  templateUrl: './backlog-list.component.html',
  styleUrl: './backlog-list.component.scss',
})
export class BacklogListComponent implements OnInit {
  private backlogService = inject(BacklogService);
  private dialog         = inject(MatDialog);
  private snackBar       = inject(MatSnackBar);
  readonly router        = inject(Router);

  items = signal<BacklogItem[]>([]);
  isLoading = signal(true);
  savedToast = signal(false);

  // Filters
  searchQuery = signal('');
  statusFilter = signal<StatusFilter>('available');
  activeGroups = signal<Set<string>>(new Set()); // empty = show all groups

  readonly CATEGORY_META = CATEGORY_META;

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    const groups = this.activeGroups();

    return this.items().filter((item) => {
      // Status filter
      if (status === 'available' && item.isArchived) return false;
      if (status === 'archived' && !item.isArchived) return false;

      // Category group filter (empty set = show all)
      if (groups.size > 0) {
        const group = CATEGORY_META[item.category]?.group ?? 'other';
        if (!groups.has(group)) return false;
      }

      // Search
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly archivedCount = computed(() => this.items().filter((i) => i.isArchived).length);

  ngOnInit(): void {
    this.loadItems();
  }

  loadItems(): void {
    this.isLoading.set(true);
    this.backlogService.getItems().subscribe({
      next: (list) => { this.items.set(list); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); this.snackBar.open('Failed to load backlog.', 'Close', { duration: 3000 }); },
    });
  }

  toggleGroup(group: string): void {
    this.activeGroups.update((s) => {
      const next = new Set(s);
      next.has(group) ? next.delete(group) : next.add(group);
      return next;
    });
  }

  isGroupActive(group: string): boolean {
    return this.activeGroups().size === 0 ? false : this.activeGroups().has(group);
  }

  setStatus(s: StatusFilter): void { this.statusFilter.set(s); }

  addNew(): void { this.router.navigate(['/backlog/edit']); }
  editItem(id: string): void { this.router.navigate(['/backlog/edit', id]); }

  archiveItem(item: BacklogItem): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: `Archive "${item.title}"?`,
        message: 'It will be moved to the archived list.',
        confirmLabel: 'Yes, Archive It',
      },
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;
      this.backlogService.archiveItem(item.id).subscribe({
        next: () => {
          this.showSavedToast();
          this.loadItems();
        },
        error: (e) => this.snackBar.open(e?.error?.message ?? 'Failed to archive.', 'Close', { duration: 4000 }),
      });
    });
  }

  getCategoryLabel(cat: string): string { return CATEGORY_META[cat]?.label ?? cat; }
  getCategoryClass(cat: string): string { return CATEGORY_META[cat]?.cssClass ?? 'badge-other'; }

  private showSavedToast(): void {
    this.savedToast.set(true);
    setTimeout(() => this.savedToast.set(false), 2500);
  }
}
