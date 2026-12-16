import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormBuilder,
    FormsModule,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { UserService } from '../../../core/services/user.service';
import { DepartmentService } from '../../../core/services/department.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
    selector: 'app-users',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule],
    templateUrl: './users.component.html',
    styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
    private fb = inject(FormBuilder);

    users: any[] = [];
    departments: any[] = [];

    loading = false;
    saving = false;
    errorMessage = '';
    successMessage = '';

    search = '';
    selectedRole = '';
    selectedDepartment = '';
    selectedStatus = '';
    sortBy = 'createdAt';
    sortOrder: 'asc' | 'desc' = 'desc';

    currentPage = 1;
    totalPages = 1;
    pageSize = 10;

    showForm = false;
    editingUserId: string | null = null;

    userForm = this.fb.nonNullable.group({
        username: ['', [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(30)
        ]],
        email: ['', [
            Validators.required,
            Validators.email
        ]],
        fullName: ['', [
            Validators.required,
            Validators.maxLength(100)
        ]],
        password: ['', [
            Validators.minLength(8)
        ]],
        role: ['User', Validators.required],
        department: [''],
        isActive: [true]
    });

    constructor(
        private userService: UserService,
        private departmentService: DepartmentService,
        private authService: AuthService,
        private notificationService: NotificationService
    ) {}

    ngOnInit(): void {
        this.loadDepartments();
        this.loadUsers();
    }

    get currentUserId(): string {
        return this.authService.currentUser?._id || this.authService.currentUser?.id || '';
    }

    loadDepartments(): void {
        this.departmentService.getDepartments({
            isActive: 'true',
            page: 1,
            limit: 100
        }).subscribe({
            next: (response: any) => {
                this.departments = Array.isArray(response.departments) ? response.departments : [];
            },
            error: (error: HttpErrorResponse) => {
                this.errorMessage = error.error?.message || 'Unable to load departments.';
            }
        });
    }

    loadUsers(): void {
        this.loading = true;
        this.errorMessage = '';

        this.userService.getUsers({
            search: this.search,
            role: this.selectedRole,
            department: this.selectedDepartment,
            isActive: this.selectedStatus,
            page: this.currentPage,
            limit: this.pageSize,
            sortBy: this.sortBy,
            order: this.sortOrder
        }).subscribe({
            next: (response: any) => {
                this.users = Array.isArray(response.users) ? response.users : [];
                const pagination = response.pagination || {};
                this.totalPages = Math.max(1, Number(pagination.totalPages ?? 1));
                this.loading = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load users.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    applyFilters(): void {
        this.currentPage = 1;
        this.loadUsers();
    }

    clearFilters(): void {
        this.search = '';
        this.selectedRole = '';
        this.selectedDepartment = '';
        this.selectedStatus = '';
        this.sortBy = 'createdAt';
        this.sortOrder = 'desc';
        this.currentPage = 1;
        this.loadUsers();
    }

    changePage(page: number): void {
        if (page < 1 || page > this.totalPages) {
            return;
        }
        this.currentPage = page;
        this.loadUsers();
    }

    openCreateForm(): void {
        this.editingUserId = null;

        this.userForm.reset({
            username: '',
            email: '',
            fullName: '',
            password: '',
            role: 'User',
            department: '',
            isActive: true
        });

        this.userForm.controls.username.enable();
        this.userForm.controls.password.setValidators([
            Validators.required,
            Validators.minLength(8)
        ]);
        this.userForm.controls.password.updateValueAndValidity();

        this.showForm = true;
        this.clearMessages();
    }

    openEditForm(user: any): void {
        this.editingUserId = user._id;

        this.userForm.reset({
            username: user.username || '',
            email: user.email || '',
            fullName: user.fullName || '',
            password: '',
            role: user.role || 'User',
            department: user.department?._id || user.department || '',
            isActive: user.isActive
        });

        this.userForm.controls.username.disable();
        this.userForm.controls.password.setValidators([
            Validators.minLength(8)
        ]);
        this.userForm.controls.password.updateValueAndValidity();

        this.showForm = true;
        this.clearMessages();
    }

    closeForm(): void {
        this.showForm = false;
        this.editingUserId = null;
        this.userForm.controls.username.enable();
    }

    saveUser(): void {
        if (this.userForm.invalid) {
            this.userForm.markAllAsTouched();
            return;
        }

        const formValue = this.userForm.getRawValue();

        if (
            (formValue.role === 'Manager' || formValue.role === 'User') &&
            !formValue.department
        ) {
            this.errorMessage = 'Select a department for Managers and Users.';
            return;
        }

        const payload: any = {
            fullName: formValue.fullName.trim(),
            email: formValue.email.trim(),
            role: formValue.role,
            department: formValue.role === 'Admin' ? null : (formValue.department || null),
            isActive: formValue.isActive
        };

        if (!this.editingUserId) {
            payload.username = formValue.username.trim();
            payload.password = formValue.password;
        } else if (formValue.password) {
            payload.password = formValue.password;
        }

        this.saving = true;
        this.clearMessages();

        const request = this.editingUserId
            ? this.userService.updateUser(this.editingUserId, payload)
            : this.userService.createUser(payload);

        request.subscribe({
            next: (response: any) => {
                this.saving = false;
                this.successMessage = response.message || 'User saved successfully.';
                this.notificationService.success(this.successMessage);
                this.closeForm();
                this.loadUsers();
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to save user.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    async deleteUser(user: any): Promise<void> {
        const confirmed = await this.notificationService.confirm({
            title: 'Deactivate User',
            message: `Are you sure you want to deactivate ${user.fullName} (${user.username})?`,
            confirmText: 'Deactivate',
            danger: true
        });

        if (!confirmed) {
            return;
        }

        this.clearMessages();

        this.userService.deleteUser(user._id).subscribe({
            next: (response: any) => {
                this.successMessage = response.message || 'User deactivated successfully.';
                this.notificationService.success(this.successMessage);
                this.loadUsers();
            },
            error: (error: HttpErrorResponse) => {
                this.errorMessage = error.error?.message || 'Unable to deactivate user.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }
}
