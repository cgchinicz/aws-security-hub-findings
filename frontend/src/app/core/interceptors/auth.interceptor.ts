import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  
  console.log('Auth Interceptor: Processing request to', req.url);
  
  // Skip adding Bearer token for Cognito token endpoint (it uses Basic auth)
  const isCognitoTokenRequest = req.url.includes('/oauth2/token');
  const isCognitoConfigRequest = req.url.includes('/cognito-config');
  
  if (isCognitoTokenRequest || isCognitoConfigRequest) {
    console.log('Auth Interceptor: Skipping Cognito endpoint, preserving existing auth header');
    // Don't add Bearer token for Cognito requests
  } else {
    // Add authorization header if user is authenticated (use ID token like working Python script)
    const idToken = authService.getIdToken();
    if (idToken) {
      console.log('Auth Interceptor: Adding Authorization header with ID token');
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${idToken}`
        }
      });
    } else {
      console.log('Auth Interceptor: No ID token, skipping Authorization header');
    }
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Handle 401 errors by attempting token refresh
      if (error.status === 401 && authService.isAuthenticated()) {
        return authService.refreshToken().pipe(
          switchMap(() => {
            // Retry the original request with new ID token
            const newIdToken = authService.getIdToken();
            const retryReq = req.clone({
              setHeaders: {
                Authorization: `Bearer ${newIdToken}`
              }
            });
            return next(retryReq);
          }),
          catchError((refreshError) => {
            // Refresh failed, logout user
            authService.logout();
            return throwError(() => refreshError);
          })
        );
      }
      
      return throwError(() => error);
    })
  );
};