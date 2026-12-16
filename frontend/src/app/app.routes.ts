import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

export const routes: Routes = [
    {
        path: 'login',
        component: LoginComponent,
        canActivate: [guestGuard]
    },
    {
        path: '',
        component: MainLayoutComponent,
        canActivate: [authGuard],
        children: [
            {
                path: 'dashboard',
                component: DashboardComponent
            },
            {
                path: 'users',
                canActivate: [roleGuard],
                data: { roles: ['Admin'] },
                loadComponent: () =>
                    import('./pages/users/users/users.component').then(m => m.UsersComponent)
            },
            {
                path: 'departments',
                canActivate: [roleGuard],
                data: { roles: ['Admin'] },
                loadComponent: () =>
                    import('./pages/departments/departments/departments.component').then(m => m.DepartmentsComponent)
            },
            {
                path: 'projects',
                canActivate: [roleGuard],
                data: { roles: ['Admin', 'Manager', 'User'] },
                loadComponent: () =>
                    import('./pages/projects/projects/projects.component').then(m => m.ProjectsComponent)
            },
            {
                path: 'finance',
                canActivate: [roleGuard],
                data: { roles: ['Admin'] },
                loadComponent: () =>
                    import('./pages/finance/finance/finance.component').then(m => m.FinanceComponent)
            },
            {
                path: 'activity',
                canActivate: [roleGuard],
                data: { roles: ['Admin'] },
                loadComponent: () =>
                    import('./pages/activity/activity.component').then(m => m.ActivityComponent)
            },
            {
                path: 'profile',
                loadComponent: () =>
                    import('./pages/profile/profile.component').then(m => m.ProfileComponent)
            },
            {
                path: 'change-password',
                loadComponent: () =>
                    import('./pages/change-password/change-password.component').then(m => m.ChangePasswordComponent)
            },
            {
                path: '',
                redirectTo: 'dashboard',
                pathMatch: 'full'
            }
        ]
    },
    {
        path: '**',
        redirectTo: 'dashboard'
    }
];
