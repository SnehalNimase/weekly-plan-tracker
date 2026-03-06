import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';

/**
 * Functional HTTP interceptor that prepends the API base URL
 * to all relative requests (those not starting with http/https).
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  // Only prefix relative URLs
  if (req.url.startsWith('http://') || req.url.startsWith('https://')) {
    return next(req);
  }

  const apiReq = req.clone({
    url: `${environment.apiUrl}${req.url}`,
    setHeaders: {
      'Content-Type': 'application/json',
    },
  });

  return next(apiReq);
};
