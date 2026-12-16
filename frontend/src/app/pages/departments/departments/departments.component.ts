import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormBuilder,
    FormsModule,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { DepartmentService } from '../../../core/services/department.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
    selector: 'app-departments',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule],
    templateUrl: './departments.component.html',
    styleUrl: './departments.component.css'
})
export class DepartmentsComponent implements OnInit {
    private fb = inject(FormBuilder);

    departments: any[] = [];

    loading = false;
    saving = false;

    search = '';
    selectedStatus = 'all';
    sortBy = 'createdAt';
    sortOrder: 'asc' | 'desc' = 'desc';
    currentPage = 1;
    totalPages = 1;
    pageSize = 10;

    showForm = false;
    editingDepartmentId: string | null = null;

    errorMessage = '';
    successMessage = '';

    departmentForm = this.fb.nonNullable.group({
        name: ['', [
            Validators.required,
            Validators.maxLength(100)
        ]],
        description: ['', Validators.maxLength(500)],
        isActive: [true]
    });

    constructor(
        private departmentService: DepartmentService,
        private notificationService: NotificationService
    ) {}

    ngOnInit(): void {
        this.loadDepartments();
    }

    loadDepartments(): void {
        this.loading = true;
        this.errorMessage = '';

        this.departmentService.getDepartments({
            search: this.search,
            isActive: this.selectedStatus,
            sortBy: this.sortBy,
            order: this.sortOrder,
            page: this.currentPage,
            limit: this.pageSize
        }).subscribe({
            next: (response: any) => {
                this.departments = Array.isArray(response.departments)
                    ? response.departments
                    : [];

                const pagination = response.pagination || {};
                this.totalPages = Math.max(1, Number(pagination.totalPages ?? 1));
                this.loading = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load departments.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    applySearch(): void {
        this.currentPage = 1;
        this.loadDepartments();
    }

    clearSearch(): void {
        this.search = '';
        this.selectedStatus = 'all';
        this.sortBy = 'createdAt';
        this.sortOrder = 'desc';
        this.currentPage = 1;
        this.loadDepartments();
    }

    changePage(page: number): void {
        if (page < 1 || page > this.totalPages) {
            return;
        }
        this.currentPage = page;
        this.loadDepartments();
    }

    openCreateForm(): void {
        this.editingDepartmentId = null;

        this.departmentForm.reset({
            name: '',
            description: '',
            isActive: true
        });

        this.showForm = true;
        this.clearMessages();
    }

    openEditForm(department: any): void {
        this.editingDepartmentId = department._id;

        this.departmentForm.reset({
            name: department.name,
            description: department.description || '',
            isActive: department.isActive
        });

        this.showForm = true;
        this.clearMessages();
    }

    closeForm(): void {
        this.showForm = false;
        this.editingDepartmentId = null;
    }

    saveDepartment(): void {
        if (this.departmentForm.invalid) {
            this.departmentForm.markAllAsTouched();
            return;
        }

        this.saving = true;
        this.clearMessages();

        const formValue = this.departmentForm.getRawValue();
        const payload = {
            name: formValue.name.trim(),
            description: formValue.description.trim(),
            isActive: formValue.isActive
        };

        const request = this.editingDepartmentId
            ? this.departmentService.updateDepartment(this.editingDepartmentId, payload)
            : this.departmentService.createDepartment(payload);

        request.subscribe({
            next: (response: any) => {
                this.saving = false;
                this.successMessage = response.message || 'Department saved successfully.';
                this.notificationService.success(this.successMessage);
                this.closeForm();
                this.loadDepartments();
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to save department.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    async deleteDepartment(department: any): Promise<void> {
        const confirmed = await this.notificationService.confirm({
            title: 'Deactivate Department',
            message: `Are you sure you want to deactivate department "${department.name}"?`,
            confirmText: 'Deactivate',
            danger: true
        });

        if (!confirmed) {
            return;
        }

        this.clearMessages();

        this.departmentService.deleteDepartment(department._id).subscribe({
            next: (response: any) => {
                this.successMessage = response.message || 'Department deactivated successfully.';
                this.notificationService.success(this.successMessage);
                this.loadDepartments();
            },
            error: (error: HttpErrorResponse) => {
                this.errorMessage = error.error?.message || 'Unable to deactivate department.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }
}
