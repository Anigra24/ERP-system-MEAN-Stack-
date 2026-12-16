import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const notificationService = inject(NotificationService);

    const token = authService.token;
    const isAuthLoginOrLogout =
        req.url.includes('/auth/login') || req.url.includes('/auth/logout');

    const authReq = token
        ? req.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        })
        : req;

    return next(authReq).pipe(
        catchError((error: HttpErrorResponse) => {
            if (error.status === 401 && !isAuthLoginOrLogout) {
                authService.clearSession();
                notificationService.error('Your session has expired. Please sign in again.');
                router.navigate(['/login']);
            } else if (error.status === 403) {
                notificationService.error(
                    error.error?.message || 'Access denied for this action.'
                );
            }

            return throwError(() => error);
        })
    );
};
