import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
    selector: 'app-profile',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './profile.component.html',
    styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
    private fb = inject(FormBuilder);

    loading = false;
    saving = false;
    errorMessage = '';
    successMessage = '';
    profile: any = null;

    profileForm = this.fb.nonNullable.group({
        fullName: ['', [Validators.required, Validators.maxLength(100)]],
        email: ['', [Validators.required, Validators.email]]
    });

    constructor(
        private authService: AuthService,
        private userService: UserService,
        private notificationService: NotificationService
    ) {}

    ngOnInit(): void {
        this.loadProfile();
    }

    loadProfile(): void {
        this.loading = true;
        this.errorMessage = '';

        this.authService.loadCurrentUser().subscribe({
            next: (response: any) => {
                this.profile = response.user;
                this.profileForm.reset({
                    fullName: this.profile?.fullName || '',
                    email: this.profile?.email || ''
                });
                this.loading = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load profile.';
            }
        });
    }

    saveProfile(): void {
        if (this.profileForm.invalid) {
            this.profileForm.markAllAsTouched();
            return;
        }

        const userId = this.profile?._id || this.profile?.id || this.authService.currentUser?._id || this.authService.currentUser?.id;
        if (!userId) {
            this.errorMessage = 'User identifier not found.';
            return;
        }

        this.saving = true;
        this.errorMessage = '';
        this.successMessage = '';

        const payload = this.profileForm.getRawValue();

        this.userService.updateUser(userId, {
            fullName: payload.fullName.trim(),
            email: payload.email.trim()
        }).subscribe({
            next: (response: any) => {
                this.saving = false;
                this.profile = response.user;
                if (response.user) {
                    this.authService.updateStoredUser(response.user);
                }
                this.successMessage = response.message || 'Profile updated successfully.';
                this.notificationService.success(this.successMessage);
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to update profile.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }
}
