import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TeamService } from '../services/team.service';
import { map, catchError, of } from 'rxjs';

/**
 * ReverseSetupGuard – if a team already exists, redirect away from /setup → /identity.
 * Prevents re-running setup on a database that already has members.
 */
export const reverseSetupGuard: CanActivateFn = () => {
  const teamService = inject(TeamService);
  const router = inject(Router);

  return teamService.getMembers().pipe(
    map((members) => {
      if (members.length > 0) {
        return router.createUrlTree(['/identity']);
      }
      return true;
    }),
    catchError(() => of(true)) // on error, allow setup to show
  );
};
