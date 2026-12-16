import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

@Injectable({
    providedIn: 'root'
})
export class DepartmentService {
    private readonly apiUrl = `${API_CONFIG.baseUrl}/departments`;

    constructor(private http: HttpClient) {}

    getDepartments(filters: {
        search?: string;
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

        return this.http.get<any>(this.apiUrl, { params });
    }

    createDepartment(department: {
        name: string;
        description: string;
        isActive?: boolean;
    }): Observable<any> {
        return this.http.post<any>(this.apiUrl, department);
    }

    updateDepartment(
        id: string,
        department: { name: string; description: string; isActive?: boolean }
    ): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/${id}`, department);
    }

    deleteDepartment(id: string): Observable<any> {
        return this.http.delete<any>(`${this.apiUrl}/${id}`);
    }
}
