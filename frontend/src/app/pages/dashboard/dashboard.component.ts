import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
    data: any = null;
    loading = true;
    errorMessage = '';

    constructor(
        private dashboardService: DashboardService,
        public authService: AuthService
    ) {}

    get role(): string {
        return this.authService.currentUser?.role || '';
    }

    ngOnInit(): void {
        this.loadDashboard();
    }

    loadDashboard(): void {
        this.loading = true;
        this.errorMessage = '';

        this.dashboardService.getDashboard().subscribe({
            next: (response) => {
                this.data = response.dashboard || null;
                this.loading = false;
            },
            error: (error) => {
                this.errorMessage = error.error?.message || 'Unable to load dashboard.';
                this.loading = false;
            }
        });
    }
}
