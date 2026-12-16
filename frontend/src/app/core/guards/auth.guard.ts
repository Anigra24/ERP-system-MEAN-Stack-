import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

export const authGuard: CanActivateFn = (): boolean | UrlTree => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isAuthenticated) {
        return true;
    }

    return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = (): boolean | UrlTree => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isAuthenticated) {
        return router.createUrlTree(['/dashboard']);
    }

    return true;
};

export const roleGuard: CanActivateFn = (route): boolean | UrlTree => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const notificationService = inject(NotificationService);

    const allowedRoles = route.data['roles'] as string[];

    if (authService.hasRole(allowedRoles)) {
        return true;
    }

    notificationService.error('Access denied: you do not have permission to view that page.');
    return router.createUrlTree(['/dashboard']);
};
