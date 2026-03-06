import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * LeadGuard – redirects to /home if the current user is not a Lead.
 * Used to protect admin-only routes like /team and /cycle/setup.
 */
export const leadGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLead()) {
    return router.createUrlTree(['/home']);
  }
  return true;
};
