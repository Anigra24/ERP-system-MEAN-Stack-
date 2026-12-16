import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

@Injectable({
    providedIn: 'root'
})
export class ActivityService {
    private readonly apiUrl = `${API_CONFIG.baseUrl}/activity`;

    constructor(private http: HttpClient) {}

    getActivityLogs(filters: {
        search?: string;
        action?: string;
        module?: string;
        user?: string;
        startDate?: string;
        endDate?: string;
        page?: number;
        limit?: number;
    } = {}): Observable<any> {
        let params = new HttpParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
                params = params.set(key, String(value));
            }
        });

        return this.http.get<any>(this.apiUrl, { params });
    }
}
