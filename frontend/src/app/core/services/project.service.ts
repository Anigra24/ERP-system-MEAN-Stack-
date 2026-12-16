import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

@Injectable({
    providedIn: 'root'
})
export class ProjectService {
    private readonly apiUrl = `${API_CONFIG.baseUrl}/projects`;

    constructor(private http: HttpClient) {}

    getProjectOptions(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/options`);
    }

    getProjects(filters: {
        search?: string;
        status?: string;
        department?: string;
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

    getProjectById(id: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/${id}`);
    }

    createProject(project: any): Observable<any> {
        return this.http.post<any>(this.apiUrl, project);
    }

    updateProject(id: string, project: any): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/${id}`, project);
    }

    updateProjectProgress(
        id: string,
        progress: number,
        status?: string
    ): Observable<any> {
        const payload: any = { progress };
        if (status) {
            payload.status = status;
        }
        return this.http.patch<any>(`${this.apiUrl}/${id}/progress`, payload);
    }

    deleteProject(id: string): Observable<any> {
        return this.http.delete<any>(`${this.apiUrl}/${id}`);
    }
}
