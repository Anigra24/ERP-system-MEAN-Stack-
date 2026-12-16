import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

@Injectable({
    providedIn: 'root'
})
export class FinanceService {
    private readonly apiUrl = `${API_CONFIG.baseUrl}/finance`;

    constructor(private http: HttpClient) {}

    getTransactions(filters: {
        search?: string;
        type?: string;
        category?: string;
        startDate?: string;
        endDate?: string;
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

    createTransaction(transaction: any): Observable<any> {
        return this.http.post<any>(this.apiUrl, transaction);
    }

    updateTransaction(id: string, transaction: any): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/${id}`, transaction);
    }

    deleteTransaction(id: string): Observable<any> {
        return this.http.delete<any>(`${this.apiUrl}/${id}`);
    }

    getFinancialReport(startDate?: string, endDate?: string): Observable<any> {
        let params = new HttpParams();
        if (startDate) {
            params = params.set('startDate', startDate);
        }
        if (endDate) {
            params = params.set('endDate', endDate);
        }

        return this.http.get<any>(`${this.apiUrl}/report`, { params });
    }
}
