import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormControl,
  AbstractControl,
  Validators,
} from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { CycleService } from '../../../core/services/cycle.service';
import { TeamService } from '../../../core/services/team.service';
import { TeamMember } from '../../../shared/models/team-member.model';
import { switchMap } from 'rxjs';

/** Validate selected date is a Tuesday (getDay() === 2) */
function tuesdayValidator(ctrl: AbstractControl) {
  if (!ctrl.value) return null;
  const d = new Date(ctrl.value + 'T00:00:00'); // parse as local date
  return d.getDay() === 2 ? null : { notTuesday: true };
}

/** Get next Tuesday from today (or today if already Tuesday) — local time */
function nextTuesday(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun, 1=Mon, 2=Tue ...
  const diff = day === 2 ? 0 : (2 - day + 7) % 7;
  d.setDate(d.getDate() + diff);
  // Use local year/month/day — NOT toISOString which converts to UTC
  const yyyy = d.getFullYear();
  const mm   = String(d.getMonth() + 1).padStart(2, '0');
  const dd   = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Format Date to YYYY-MM-DD */
function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

@Component({
  selector: 'app-cycle-setup',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDividerModule,
  ],
  templateUrl: './cycle-setup.component.html',
  styleUrl: './cycle-setup.component.scss',
})
export class CycleSetupComponent implements OnInit {
  readonly cycleService = inject(CycleService);
  readonly teamService  = inject(TeamService);
  readonly router       = inject(Router);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  isLoadingMembers = signal(true);
  isSaving = signal(false);

  members = signal<TeamMember[]>([]);
  /** Set of selected member IDs */
  selectedIds = signal<Set<string>>(new Set());

  // ── Reactive form ─────────────────────────────────────────────────────────
  dateCtrl = new FormControl(nextTuesday(), [Validators.required, tuesdayValidator]);

  pctClient = new FormControl(50, [Validators.required, Validators.min(0), Validators.max(100)]);
  pctTech   = new FormControl(30, [Validators.required, Validators.min(0), Validators.max(100)]);
  pctRd     = new FormControl(20, [Validators.required, Validators.min(0), Validators.max(100)]);

  // ── Reactive signal wrappers for FormControl values ─────────────────────────
  // toSignal makes them reactive so computed() re-evaluates on input change
  private pctClientSig = toSignal(this.pctClient.valueChanges, { initialValue: 50 });
  private pctTechSig   = toSignal(this.pctTech.valueChanges,   { initialValue: 30 });
  private pctRdSig     = toSignal(this.pctRd.valueChanges,     { initialValue: 20 });

  // ── Derived values ────────────────────────────────────────────────────────
  readonly pctTotal = computed(() =>
    (this.pctClientSig() ?? 0) + (this.pctTechSig() ?? 0) + (this.pctRdSig() ?? 0)
  );

  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly totalHours = computed(() => this.selectedCount() * 30);

  readonly budgetClient = computed(() =>
    Math.round((this.pctClientSig() ?? 0) / 100 * this.totalHours())
  );
  readonly budgetTech = computed(() =>
    Math.round((this.pctTechSig() ?? 0) / 100 * this.totalHours())
  );
  readonly budgetRd = computed(() =>
    Math.round((this.pctRdSig() ?? 0) / 100 * this.totalHours())
  );

  readonly workPeriod = computed<string>(() => {
    const v = this.dateCtrl.value;
    if (!v) return '';
    const start = new Date(v + 'T00:00:00');
    if (start.getDay() !== 2) return '';
    const wed = new Date(start); wed.setDate(wed.getDate() + 1);
    const mon = new Date(start); mon.setDate(mon.getDate() + 6);
    return `Work period: ${toDateStr(wed)} to ${toDateStr(mon)}`;
  });

  readonly canSubmit = computed(() =>
    this.dateCtrl.valid &&
    this.selectedCount() >= 1 &&
    this.pctTotal() === 100 &&
    !this.isSaving()
  );

  ngOnInit(): void {
    this.teamService.getMembers().subscribe({
      next: (list) => {
        const active = list.filter((m) => m.isActive);
        this.members.set(active);
        // Select all by default
        this.selectedIds.set(new Set(active.map((m) => m.id)));
        this.isLoadingMembers.set(false);
      },
      error: () => {
        this.isLoadingMembers.set(false);
        this.snackBar.open('Failed to load team members.', 'Close', { duration: 3000 });
      },
    });

    // toSignal subscriptions above are sufficient — no manual valueChanges needed
    this.dateCtrl.valueChanges.subscribe(() => {});
  }

  toggleMember(id: string): void {
    this.selectedIds.update((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  openPlanning(): void {
    if (!this.canSubmit()) return;

    const weekStartDate = this.dateCtrl.value!;
    const memberIds = [...this.selectedIds()];

    const pctClient = this.pctClientSig() ?? 0;
    const pctTech   = this.pctTechSig()   ?? 0;
    const pctRd     = this.pctRdSig()     ?? 0;

    const setupDto = {
      members: memberIds.map((id) => ({
        teamMemberId:    id,
        featurePercent:  pctClient,
        bugPercent:      0,
        techDebtPercent: pctTech,
        researchPercent: pctRd,
        otherPercent:    0,
      })),
    };

    this.isSaving.set(true);

    // Try to load an existing active cycle first.
    // If one exists in Setup state, skip startCycle and reuse it.
    // If none exists, start a new one.
    this.cycleService.loadActiveCycle().pipe(
      switchMap((existing) => {
        // Reuse existing cycle — go straight to setup
        return this.cycleService.setupCycle(existing.id, setupDto as any).pipe(
          switchMap((c) => this.cycleService.openCycle(c.id))
        );
      })
    ).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.snackBar.open('Planning is open! Team members can now plan their work.', 'OK', { duration: 4000 });
        this.router.navigate(['/home']);
      },
      error: () => {
        // No active cycle exists — start fresh
        this.cycleService.startCycle({ weekStartDate }).pipe(
          switchMap((cycle) => this.cycleService.setupCycle(cycle.id, setupDto as any)),
          switchMap((cycle) => this.cycleService.openCycle(cycle.id))
        ).subscribe({
          next: () => {
            this.isSaving.set(false);
            this.snackBar.open('Planning is open! Team members can now plan their work.', 'OK', { duration: 4000 });
            this.router.navigate(['/home']);
          },
          error: (e) => {
            this.isSaving.set(false);
            const msg = e?.error?.message ?? e?.error?.title ?? e?.message ?? 'Failed to open planning.';
            this.snackBar.open(msg, 'Close', { duration: 6000 });
          },
        });
      },
    });
  }
}

