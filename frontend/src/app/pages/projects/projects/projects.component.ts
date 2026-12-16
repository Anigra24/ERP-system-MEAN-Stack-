import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormBuilder,
    FormsModule,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

import { ProjectService } from '../../../core/services/project.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
    selector: 'app-projects',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule],
    templateUrl: './projects.component.html',
    styleUrl: './projects.component.css'
})
export class ProjectsComponent implements OnInit {
    private fb = inject(FormBuilder);

    projects: any[] = [];
    departments: any[] = [];
    employees: any[] = [];
    filteredEmployees: any[] = [];
    initialProjectEmployees: Set<string> = new Set();

    loading = false;
    loadingOptions = false;
    saving = false;
    updatingProgressId: string | null = null;

    search = '';
    selectedStatus = '';
    selectedDepartment = '';
    sortBy = 'createdAt';
    sortOrder: 'asc' | 'desc' = 'desc';

    currentPage = 1;
    totalPages = 1;
    pageSize = 25;

    showForm = false;
    editingProjectId: string | null = null;
    private pendingEditProjectId: string | null = null;

    errorMessage = '';
    successMessage = '';

    readonly statuses = [
        'Planning',
        'Active',
        'On Hold',
        'Completed',
        'Cancelled'
    ];

    projectForm = this.fb.nonNullable.group({
        title: ['', [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(150)
        ]],
        description: ['', Validators.maxLength(2000)],
        department: ['', Validators.required],
        deadline: ['', Validators.required],
        assignedEmployees: [[] as string[]],
        status: ['Planning', Validators.required],
        progress: [0, [
            Validators.required,
            Validators.min(0),
            Validators.max(100)
        ]]
    });

    constructor(
        private projectService: ProjectService,
        private authService: AuthService,
        private notificationService: NotificationService,
        private route: ActivatedRoute
    ) {}

    get isAdmin(): boolean {
        return this.authService.currentUser?.role === 'Admin';
    }

    get canManageProjects(): boolean {
        return this.authService.hasRole(['Admin', 'Manager']);
    }

    get selectedEmployeeIds(): string[] {
        return this.projectForm.controls.assignedEmployees.value || [];
    }

    ngOnInit(): void {
        this.pendingEditProjectId = this.route.snapshot.queryParamMap.get('edit');

        if (this.canManageProjects) {
            this.loadProjectOptions();
        }
        this.loadProjects();
    }

    loadProjectOptions(): void {
        this.loadingOptions = true;

        this.projectService.getProjectOptions().subscribe({
            next: (response: any) => {
                const data = response.data || {};
                this.departments = Array.isArray(data.departments) ? data.departments : [];
                this.employees = Array.isArray(data.employees) ? data.employees : [];
                this.filterEmployees();
                this.loadingOptions = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loadingOptions = false;
                this.errorMessage =
                    error.error?.message ||
                    'Unable to load departments and employees.';
            }
        });
    }

    loadProjects(): void {
        this.loading = true;
        this.errorMessage = '';

        this.projectService.getProjects({
            search: this.search,
            status: this.selectedStatus,
            department: this.selectedDepartment,
            page: this.currentPage,
            limit: this.pageSize,
            sortBy: this.sortBy,
            order: this.sortOrder
        }).subscribe({
            next: (response: any) => {
                this.projects = Array.isArray(response.projects) ? response.projects : [];
                const pagination = response.pagination || {};
                this.totalPages = Math.max(1, Number(pagination.totalPages ?? 1));
                this.loading = false;

                if (this.pendingEditProjectId && this.canManageProjects) {
                    const target = this.projects.find(p => p._id === this.pendingEditProjectId);
                    this.pendingEditProjectId = null;
                    if (target) {
                        this.openEditForm(target);
                    }
                }
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load projects.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    filterEmployees(): void {
        const departmentId = this.projectForm.controls.department.value;

        if (!this.employees.length) {
            this.filteredEmployees = [];
            return;
        }

        this.filteredEmployees = this.employees.filter(employee => {
            const employeeDepartment =
                employee.department?._id || employee.department;

            return !!departmentId && employeeDepartment === departmentId;
        });

        const allowedIds = new Set(
            this.filteredEmployees.map(employee => employee._id)
        );

        const selectedIds = this.projectForm.controls.assignedEmployees.value || [];

        this.projectForm.controls.assignedEmployees.setValue(
            selectedIds.filter(id => allowedIds.has(id))
        );
    }

    isEmployeeSelected(employeeId: string): boolean {
        return this.selectedEmployeeIds.includes(employeeId);
    }

    isEmployeeAtMaxWorkload(employee: any): boolean {
        const max = Number(employee.maxWorkload ?? 3);
        const current = Number(employee.activeProjectCount ?? 0);
        const wasAlreadyOnThisProject = this.initialProjectEmployees.has(employee._id);
        return !wasAlreadyOnThisProject && current >= max;
    }

    toggleEmployee(employee: any): void {
        const current = [...this.selectedEmployeeIds];
        const index = current.indexOf(employee._id);

        if (index >= 0) {
            current.splice(index, 1);
            this.projectForm.controls.assignedEmployees.setValue(current);
            return;
        }

        if (this.isEmployeeAtMaxWorkload(employee)) {
            this.notificationService.warning(
                `${employee.fullName} is already at maximum active project capacity (${employee.activeProjectCount}/${employee.maxWorkload ?? 3}).`
            );
            return;
        }

        current.push(employee._id);
        this.projectForm.controls.assignedEmployees.setValue(current);
    }

    relieveEmployee(employeeId: string): void {
        const next = this.selectedEmployeeIds.filter(id => id !== employeeId);
        this.projectForm.controls.assignedEmployees.setValue(next);
    }

    relieveAllEmployees(): void {
        this.projectForm.controls.assignedEmployees.setValue([]);
    }

    getEmployeeLabelById(employeeId: string): string {
        const emp = this.employees.find(e => e._id === employeeId);
        if (emp) {
            return `${emp.fullName} (${emp.username})`;
        }
        return employeeId;
    }

    applyFilters(): void {
        this.currentPage = 1;
        this.loadProjects();
    }

    clearFilters(): void {
        this.search = '';
        this.selectedStatus = '';
        this.selectedDepartment = '';
        this.sortBy = 'createdAt';
        this.sortOrder = 'desc';
        this.currentPage = 1;
        this.loadProjects();
    }

    changePage(page: number): void {
        if (page < 1 || page > this.totalPages) {
            return;
        }
        this.currentPage = page;
        this.loadProjects();
    }

    openCreateForm(): void {
        if (!this.canManageProjects) {
            return;
        }

        this.editingProjectId = null;
        this.initialProjectEmployees = new Set();

        const defaultDepartment = this.isAdmin
            ? ''
            : (this.departments[0]?._id || this.authService.currentUser?.department?._id || this.authService.currentUser?.department || '');

        this.projectForm.reset({
            title: '',
            description: '',
            department: defaultDepartment,
            deadline: '',
            assignedEmployees: [],
            status: 'Planning',
            progress: 0
        });

        if (!this.isAdmin) {
            this.projectForm.controls.department.disable();
        } else {
            this.projectForm.controls.department.enable();
        }

        this.filterEmployees();
        this.showForm = true;
        this.clearMessages();
    }

    openEditForm(project: any): void {
        if (!this.canManageProjects) {
            return;
        }

        this.editingProjectId = project._id;

        const departmentId =
            project.department?._id ||
            project.department ||
            '';

        const assignedEmployees = Array.isArray(project.assignedEmployees)
            ? project.assignedEmployees
                .map((employee: any) =>
                    typeof employee === 'string' ? employee : employee._id
                )
                .filter(Boolean)
            : [];

        this.initialProjectEmployees = new Set(assignedEmployees);

        this.projectForm.reset({
            title: project.title || '',
            description: project.description || '',
            department: departmentId,
            deadline: this.formatDateForInput(project.deadline),
            assignedEmployees,
            status: project.status || 'Planning',
            progress: Number(project.progress || 0)
        });

        if (!this.isAdmin) {
            this.projectForm.controls.department.disable();
        } else {
            this.projectForm.controls.department.enable();
        }

        this.filterEmployees();
        this.showForm = true;
        this.clearMessages();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    closeForm(): void {
        this.showForm = false;
        this.editingProjectId = null;
        this.initialProjectEmployees = new Set();
        this.projectForm.controls.department.enable();
    }

    saveProject(): void {
        if (this.projectForm.invalid) {
            this.projectForm.markAllAsTouched();
            return;
        }

        const formValue = this.projectForm.getRawValue();

        const payload = {
            title: formValue.title.trim(),
            description: formValue.description.trim(),
            department: formValue.department,
            deadline: formValue.deadline,
            assignedEmployees: formValue.assignedEmployees,
            status: formValue.status,
            progress: Number(formValue.progress)
        };

        this.saving = true;
        this.clearMessages();

        const request = this.editingProjectId
            ? this.projectService.updateProject(this.editingProjectId, payload)
            : this.projectService.createProject(payload);

        request.subscribe({
            next: (response: any) => {
                this.saving = false;
                this.successMessage = response.message || 'Project saved successfully.';
                this.notificationService.success(this.successMessage);
                this.closeForm();
                this.loadProjects();
                if (this.canManageProjects) {
                    this.loadProjectOptions();
                }
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to save project.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    updateProgress(project: any, value: string): void {
        const progress = Number(value);

        if (
            !Number.isFinite(progress) ||
            progress < 0 ||
            progress > 100
        ) {
            this.errorMessage = 'Progress must be between 0 and 100.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        this.updatingProgressId = project._id;
        this.clearMessages();

        this.projectService.updateProjectProgress(project._id, progress).subscribe({
            next: (response: any) => {
                this.updatingProgressId = null;
                this.successMessage = response.message || 'Project progress updated.';
                this.notificationService.success(this.successMessage);
                this.loadProjects();
            },
            error: (error: HttpErrorResponse) => {
                this.updatingProgressId = null;
                this.errorMessage =
                    error.error?.message || 'Unable to update project progress.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    async deleteProject(project: any): Promise<void> {
        const confirmed = await this.notificationService.confirm({
            title: 'Delete Project',
            message: `Are you sure you want to delete "${project.title}"?`,
            confirmText: 'Delete',
            danger: true
        });

        if (!confirmed) {
            return;
        }

        this.clearMessages();

        this.projectService.deleteProject(project._id).subscribe({
            next: (response: any) => {
                this.successMessage = response.message || 'Project deleted successfully.';
                this.notificationService.success(this.successMessage);
                this.loadProjects();
                if (this.canManageProjects) {
                    this.loadProjectOptions();
                }
            },
            error: (error: HttpErrorResponse) => {
                this.errorMessage = error.error?.message || 'Unable to delete project.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    formatDateForInput(value: string | Date | undefined): string {
        if (!value) {
            return '';
        }

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            return '';
        }

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    getDepartmentName(project: any): string {
        if (typeof project.department === 'object') {
            return project.department?.name || '—';
        }
        return project.department || '—';
    }

    getEmployeeNames(project: any): string {
        if (!Array.isArray(project.assignedEmployees)) {
            return 'None';
        }

        return project.assignedEmployees
            .map((employee: any) => {
                if (typeof employee === 'string') {
                    return employee;
                }
                return employee?.fullName || employee?.username || '';
            })
            .filter(Boolean)
            .join(', ') || 'None';
    }

    clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }
}
