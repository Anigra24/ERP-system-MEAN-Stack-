import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    AbstractControl,
    FormBuilder,
    ReactiveFormsModule,
    ValidationErrors,
    Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
    const newPassword = control.get('newPassword')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;

    if (newPassword && confirmPassword && newPassword !== confirmPassword) {
        return { passwordsMismatch: true };
    }

    return null;
}

@Component({
    selector: 'app-change-password',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './change-password.component.html',
    styleUrl: './change-password.component.css'
})
export class ChangePasswordComponent {
    private fb = inject(FormBuilder);

    saving = false;
    errorMessage = '';
    successMessage = '';

    passwordForm = this.fb.nonNullable.group(
        {
            currentPassword: ['', Validators.required],
            newPassword: ['', [Validators.required, Validators.minLength(8)]],
            confirmPassword: ['', Validators.required]
        },
        { validators: passwordsMatchValidator }
    );

    constructor(
        private authService: AuthService,
        private notificationService: NotificationService
    ) {}

    submit(): void {
        if (this.passwordForm.invalid) {
            this.passwordForm.markAllAsTouched();
            return;
        }

        const { currentPassword, newPassword } = this.passwordForm.getRawValue();

        this.saving = true;
        this.errorMessage = '';
        this.successMessage = '';

        this.authService.changePassword({ currentPassword, newPassword }).subscribe({
            next: (response: any) => {
                this.saving = false;
                this.successMessage = response.message || 'Password changed successfully.';
                this.notificationService.success(this.successMessage);
                this.passwordForm.reset({
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: ''
                });
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to change password.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }
}
