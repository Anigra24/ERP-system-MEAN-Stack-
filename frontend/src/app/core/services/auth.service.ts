import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

export interface AuthUser {
    _id?: string;
    id?: string;
    username: string;
    email: string;
    fullName: string;
    role: 'Admin' | 'Manager' | 'User';
    department?: any;
    isActive: boolean;
    createdAt?: string;
}

interface AuthResponse {
    success: boolean;
    message: string;
    token: string;
    user: AuthUser;
}

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private readonly apiUrl = `${API_CONFIG.baseUrl}/auth`;
    private readonly tokenKey = 'erp_token';
    private readonly userKey = 'erp_user';

    private currentUserSubject = new BehaviorSubject<AuthUser | null>(this.getStoredUser());
    currentUser$ = this.currentUserSubject.asObservable();

    constructor(private http: HttpClient) {}

    get currentUser(): AuthUser | null {
        return this.currentUserSubject.value;
    }

    get token(): string | null {
        return localStorage.getItem(this.tokenKey);
    }

    get isAuthenticated(): boolean {
        const token = this.token;
        if (!token) {
            return false;
        }

        if (this.isTokenExpired(token)) {
            this.clearSession();
            return false;
        }

        return true;
    }

    login(credentials: {
        username: string;
        password: string;
    }): Observable<AuthResponse> {
        return this.http.post<AuthResponse>(
            `${this.apiUrl}/login`,
            credentials
        ).pipe(
            tap(response => {
                localStorage.setItem(this.tokenKey, response.token);
                localStorage.setItem(this.userKey, JSON.stringify(response.user));
                this.currentUserSubject.next(response.user);
            })
        );
    }

    loadCurrentUser(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/me`).pipe(
            tap(response => {
                if (response?.user) {
                    this.updateStoredUser(response.user);
                }
            })
        );
    }

    changePassword(payload: {
        currentPassword: string;
        newPassword: string;
    }): Observable<any> {
        return this.http.patch<any>(`${this.apiUrl}/change-password`, payload);
    }

    updateStoredUser(user: AuthUser): void {
        localStorage.setItem(this.userKey, JSON.stringify(user));
        this.currentUserSubject.next(user);
    }

    logout(): void {
        const token = this.token;
        if (!token) {
            this.clearSession();
            return;
        }

        this.http.post(`${this.apiUrl}/logout`, {}).subscribe({
            next: () => this.clearSession(),
            error: () => this.clearSession()
        });

        this.clearSession();
    }

    clearSession(): void {
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.userKey);
        this.currentUserSubject.next(null);
    }

    hasRole(roles: string[]): boolean {
        const user = this.currentUser;
        return !!user && roles.includes(user.role);
    }

    private isTokenExpired(token: string): boolean {
        try {
            const parts = token.split('.');
            if (parts.length !== 3) {
                return true;
            }
            const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const payload = JSON.parse(atob(base64));
            if (!payload.exp) {
                return false;
            }
            return Date.now() >= payload.exp * 1000;
        } catch {
            return true;
        }
    }

    private getStoredUser(): AuthUser | null {
        const storedUser = localStorage.getItem(this.userKey);
        if (!storedUser) {
            return null;
        }

        try {
            return JSON.parse(storedUser);
        } catch {
            localStorage.removeItem(this.userKey);
            return null;
        }
    }
}
