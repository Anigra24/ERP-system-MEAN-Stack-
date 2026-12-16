import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivityService } from '../../core/services/activity.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
    selector: 'app-activity',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './activity.component.html',
    styleUrl: './activity.component.css'
})
export class ActivityComponent implements OnInit {
    logs: any[] = [];
    loading = false;
    errorMessage = '';

    search = '';
    selectedAction = '';
    selectedModule = '';
    startDate = '';
    endDate = '';

    currentPage = 1;
    totalPages = 1;
    total = 0;
    pageSize = 20;

    readonly actions = [
        'LOGIN',
        'LOGOUT',
        'PASSWORD_CHANGE',
        'CREATE',
        'UPDATE',
        'DELETE',
        'ERROR'
    ];

    readonly modules = [
        'auth',
        'users',
        'departments',
        'projects',
        'finance',
        'system'
    ];

    constructor(
        private activityService: ActivityService,
        private notificationService: NotificationService
    ) {}

    ngOnInit(): void {
        this.loadLogs();
    }

    loadLogs(): void {
        if (this.startDate && this.endDate && this.startDate > this.endDate) {
            this.errorMessage = 'Start date cannot be after end date.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        this.activityService.getActivityLogs({
            search: this.search,
            action: this.selectedAction,
            module: this.selectedModule,
            startDate: this.startDate,
            endDate: this.endDate,
            page: this.currentPage,
            limit: this.pageSize
        }).subscribe({
            next: (response: any) => {
                this.logs = Array.isArray(response.logs) ? response.logs : [];
                const pagination = response.pagination || {};
                this.total = Number(pagination.total ?? this.logs.length);
                this.totalPages = Math.max(1, Number(pagination.totalPages ?? 1));
                this.loading = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load activity logs.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    applyFilters(): void {
        this.currentPage = 1;
        this.loadLogs();
    }

    clearFilters(): void {
        this.search = '';
        this.selectedAction = '';
        this.selectedModule = '';
        this.startDate = '';
        this.endDate = '';
        this.currentPage = 1;
        this.loadLogs();
    }

    changePage(page: number): void {
        if (page < 1 || page > this.totalPages) {
            return;
        }
        this.currentPage = page;
        this.loadLogs();
    }
}
