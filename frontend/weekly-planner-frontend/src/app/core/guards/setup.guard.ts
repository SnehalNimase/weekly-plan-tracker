import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TeamService } from '../services/team.service';
import { map, catchError, of } from 'rxjs';

/**
 * SetupGuard – redirects to /setup when no team members exist.
 * Used to protect /identity and all authenticated routes.
 */
export const setupGuard: CanActivateFn = () => {
  const teamService = inject(TeamService);
  const router = inject(Router);

  return teamService.getMembers().pipe(
    map((members) => {
      if (members.length === 0) {
        return router.createUrlTree(['/setup']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/setup'])))
  );
};
