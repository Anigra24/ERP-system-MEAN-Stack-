import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

@Injectable({
    providedIn: 'root'
})
export class UserService {
    private readonly usersUrl = `${API_CONFIG.baseUrl}/users`;
    private readonly authUrl = `${API_CONFIG.baseUrl}/auth`;

    constructor(private http: HttpClient) {}

    getUsers(filters: {
        search?: string;
        role?: string;
        department?: string;
        isActive?: string;
        page?: number;
        limit?: number;
        sortBy?: string;
        order?: string;
    } = {}): Observable<any> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this.http.get<any>(this.usersUrl, { params });
    }

    getUserById(id: string): Observable<any> {
        return this.http.get<any>(`${this.usersUrl}/${id}`);
    }

    createUser(user: any): Observable<any> {
        return this.http.post<any>(`${this.authUrl}/users`, user);
    }

    updateUser(id: string, user: any): Observable<any> {
        return this.http.put<any>(`${this.usersUrl}/${id}`, user);
    }

    deleteUser(id: string): Observable<any> {
        return this.http.delete<any>(`${this.usersUrl}/${id}`);
    }
}
