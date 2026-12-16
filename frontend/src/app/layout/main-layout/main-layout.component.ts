import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
    selector: 'app-main-layout',
    standalone: true,
    imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
    templateUrl: './main-layout.component.html',
    styleUrl: './main-layout.component.css'
})
export class MainLayoutComponent implements OnInit, OnDestroy {
    private readonly inactivityLimitMs = 30 * 60 * 1000;
    private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
    private readonly activityEvents = ['mousemove', 'keydown', 'click', 'scroll'];
    private readonly resetTimerBound = () => this.resetInactivityTimer();

    constructor(
        public authService: AuthService,
        private router: Router,
        private notificationService: NotificationService
    ) {}

    get user() {
        return this.authService.currentUser;
    }

    get isAdmin(): boolean {
        return this.authService.hasRole(['Admin']);
    }

    get isManager(): boolean {
        return this.authService.hasRole(['Manager']);
    }

    get isUser(): boolean {
        return this.authService.hasRole(['User']);
    }

    ngOnInit(): void {
        if (this.authService.isAuthenticated) {
            this.authService.loadCurrentUser().subscribe({
                error: () => {}
            });
        }

        this.activityEvents.forEach(event =>
            window.addEventListener(event, this.resetTimerBound, { passive: true })
        );
        this.resetInactivityTimer();
    }

    ngOnDestroy(): void {
        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
        }
        this.activityEvents.forEach(event =>
            window.removeEventListener(event, this.resetTimerBound)
        );
    }

    logout(): void {
        this.authService.logout();
        this.notificationService.info('You have been logged out.');
        this.router.navigate(['/login']);
    }

    private resetInactivityTimer(): void {
        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
        }

        this.inactivityTimer = setTimeout(() => {
            if (this.authService.isAuthenticated) {
                this.authService.logout();
                this.notificationService.warning('Logged out due to inactivity.');
                this.router.navigate(['/login']);
            }
        }, this.inactivityLimitMs);
    }
}
