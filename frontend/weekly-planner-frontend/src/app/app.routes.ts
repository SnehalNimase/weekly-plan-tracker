import { Routes } from '@angular/router';
import { setupGuard } from './core/guards/setup.guard';
import { authGuard } from './core/guards/auth.guard';
import { leadGuard } from './core/guards/lead.guard';
import { reverseSetupGuard } from './core/guards/reverse-setup.guard';

export const routes: Routes = [
  // Default: let guards decide — setupGuard redirects to /setup if no team,
  // authGuard redirects to /identity if no user selected.
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  // ── Public (no guards) ──────────────────────────────────────────────
  {
    path: 'setup',
    canActivate: [reverseSetupGuard],
    loadComponent: () =>
      import('./features/setup/setup.component').then((m) => m.SetupComponent),
  },

  // ── Requires team to exist ──────────────────────────────────────────
  {
    path: 'identity',
    canActivate: [setupGuard],
    loadComponent: () =>
      import('./features/identity/identity.component').then(
        (m) => m.IdentityComponent
      ),
  },

  // ── Authenticated routes (team + user required) ─────────────────────
  {
    path: 'home',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'planning',
    canActivate: [setupGuard, authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/planning/planning.component').then(
            (m) => m.PlanningComponent
          ),
      },
      {
        path: 'pick',
        loadComponent: () =>
          import('./features/planning/planning-pick.component').then(
            (m) => m.PlanningPickComponent
          ),
      },
    ],
  },

  {
    path: 'progress',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/progress/progress.component').then(
        (m) => m.ProgressComponent
      ),
  },
  {
    path: 'backlog',
    canActivate: [setupGuard, authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import(
            './features/backlog/backlog-list/backlog-list.component'
          ).then((m) => m.BacklogListComponent),
      },
      {
        path: 'edit',
        loadComponent: () =>
          import(
            './features/backlog/backlog-edit/backlog-edit.component'
          ).then((m) => m.BacklogEditComponent),
      },
      {
        path: 'edit/:id',
        loadComponent: () =>
          import(
            './features/backlog/backlog-edit/backlog-edit.component'
          ).then((m) => m.BacklogEditComponent),
      },
    ],
  },

  // ── Lead-only routes ────────────────────────────────────────────────
  {
    path: 'team',
    canActivate: [setupGuard, authGuard, leadGuard],
    loadComponent: () =>
      import('./features/team/team.component').then((m) => m.TeamComponent),
  },
  {
    path: 'cycle/setup',
    canActivate: [setupGuard, authGuard, leadGuard],
    loadComponent: () =>
      import('./features/cycle/cycle-setup/cycle-setup.component').then(
        (m) => m.CycleSetupComponent
      ),
  },
  {
    path: 'freeze-review',
    canActivate: [setupGuard, authGuard, leadGuard],
    loadComponent: () =>
      import('./features/cycle/freeze-review/freeze-review.component').then(
        (m) => m.FreezeReviewComponent
      ),
  },

  // ── Dashboard & History ─────────────────────────────────────────────
  {
    path: 'dashboard/:cycleId',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
  },
  {
    path: 'dashboard/:cycleId/category/:cat',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/dashboard/category-drill/category-drill.component').then(
        (m) => m.CategoryDrillComponent
      ),
  },
  {
    path: 'dashboard/:cycleId/member/:memberId',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/dashboard/member-drill/member-drill.component').then(
        (m) => m.MemberDrillComponent
      ),
  },

  {
    path: 'past-cycles',
    canActivate: [setupGuard, authGuard],
    loadComponent: () =>
      import('./features/past-cycles/past-cycles.component').then(
        (m) => m.PastCyclesComponent
      ),
  },

  // ── Wildcard ────────────────────────────────────────────────────────
  {
    path: '**',
    loadComponent: () =>
      import('./features/not-found/not-found.component').then(
        (m) => m.NotFoundComponent
      ),
  },
];
