import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormBuilder,
    FormsModule,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { FinanceService } from '../../../core/services/finance.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
    selector: 'app-finance',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule],
    templateUrl: './finance.component.html',
    styleUrl: './finance.component.css'
})
export class FinanceComponent implements OnInit {
    private fb = inject(FormBuilder);

    transactions: any[] = [];

    loading = false;
    loadingReport = false;
    saving = false;

    search = '';
    selectedType = '';
    selectedCategory = '';
    filterStartDate = '';
    filterEndDate = '';
    sortBy = 'date';
    sortOrder: 'asc' | 'desc' = 'desc';

    reportStartDate = '';
    reportEndDate = '';
    reportGeneratedAt: Date | null = null;

    currentPage = 1;
    totalPages = 1;
    pageSize = 10;

    showForm = false;
    editingTransactionId: string | null = null;

    errorMessage = '';
    successMessage = '';

    report = {
        income: 0,
        expenses: 0,
        balance: 0,
        incomeTransactions: 0,
        expenseTransactions: 0,
        totalTransactions: 0,
        categoryBreakdown: [] as { category: string; type: string; total: number; count: number }[]
    };

    readonly transactionTypes = ['Income', 'Expense'];

    readonly categories = [
        'Salary',
        'Sales',
        'Investment',
        'Office',
        'Travel',
        'Equipment',
        'Utilities',
        'Marketing',
        'Maintenance',
        'Other'
    ];

    transactionForm = this.fb.nonNullable.group({
        title: ['', [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(150)
        ]],
        amount: [0, [
            Validators.required,
            Validators.min(0.01)
        ]],
        date: ['', Validators.required],
        category: ['Other', Validators.required],
        type: ['Expense', Validators.required],
        description: ['', Validators.maxLength(1000)]
    });

    constructor(
        private financeService: FinanceService,
        private notificationService: NotificationService
    ) {}

    ngOnInit(): void {
        const today = new Date();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(today.getDate() - 30);

        this.reportStartDate = this.formatDateForInput(thirtyDaysAgo);
        this.reportEndDate = this.formatDateForInput(today);

        this.loadTransactions();
        this.loadReport(false);
    }

    loadTransactions(): void {
        if (this.filterStartDate && this.filterEndDate && this.filterStartDate > this.filterEndDate) {
            this.errorMessage = 'Transaction filter start date cannot be after end date.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        this.loading = true;
        this.errorMessage = '';

        this.financeService.getTransactions({
            search: this.search,
            type: this.selectedType,
            category: this.selectedCategory,
            startDate: this.filterStartDate,
            endDate: this.filterEndDate,
            page: this.currentPage,
            limit: this.pageSize,
            sortBy: this.sortBy,
            order: this.sortOrder
        }).subscribe({
            next: (response: any) => {
                this.transactions = Array.isArray(response.transactions) ? response.transactions : [];
                const pagination = response.pagination || {};
                this.totalPages = Math.max(1, Number(pagination.totalPages ?? 1));
                this.loading = false;
            },
            error: (error: HttpErrorResponse) => {
                this.loading = false;
                this.errorMessage = error.error?.message || 'Unable to load transactions.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    loadReport(notify = false): void {
        if (
            this.reportStartDate &&
            this.reportEndDate &&
            this.reportStartDate > this.reportEndDate
        ) {
            this.errorMessage = 'Start date cannot be after end date.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        this.loadingReport = true;
        this.errorMessage = '';

        this.financeService.getFinancialReport(
            this.reportStartDate || undefined,
            this.reportEndDate || undefined
        ).subscribe({
            next: (response: any) => {
                const data = response.report || {};

                this.report = {
                    income: Number(data.totalIncome ?? 0),
                    expenses: Number(data.totalExpenses ?? 0),
                    balance: Number(data.netBalance ?? 0),
                    incomeTransactions: Number(data.incomeTransactions ?? 0),
                    expenseTransactions: Number(data.expenseTransactions ?? 0),
                    totalTransactions: Number(data.totalTransactions ?? 0),
                    categoryBreakdown: Array.isArray(data.categoryBreakdown) ? data.categoryBreakdown : []
                };

                this.reportGeneratedAt = new Date();
                this.loadingReport = false;

                if (notify) {
                    const rangeText = this.reportStartDate || this.reportEndDate
                        ? `${this.reportStartDate || 'Beginning'} to ${this.reportEndDate || 'Today'}`
                        : 'All Time';
                    this.notificationService.success(
                        `Report generated (${rangeText}): ${this.report.totalTransactions} transactions.`
                    );
                }
            },
            error: (error: HttpErrorResponse) => {
                this.loadingReport = false;
                this.errorMessage = error.error?.message || 'Unable to load financial report.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    setReportPreset(preset: 'month' | '30d' | '90d' | 'all'): void {
        const today = new Date();
        if (preset === 'all') {
            this.reportStartDate = '';
            this.reportEndDate = '';
        } else if (preset === 'month') {
            const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
            this.reportStartDate = this.formatDateForInput(firstDay);
            this.reportEndDate = this.formatDateForInput(today);
        } else {
            const days = preset === '30d' ? 30 : 90;
            const from = new Date();
            from.setDate(today.getDate() - days);
            this.reportStartDate = this.formatDateForInput(from);
            this.reportEndDate = this.formatDateForInput(today);
        }

        this.loadReport(true);
    }

    exportReportCsv(): void {
        const lines: string[] = [
            'Financial Report',
            `From,${this.reportStartDate || 'All'}`,
            `To,${this.reportEndDate || 'All'}`,
            `Total Income,${this.report.income}`,
            `Total Expenses,${this.report.expenses}`,
            `Net Balance,${this.report.balance}`,
            `Total Transactions,${this.report.totalTransactions}`,
            '',
            'Category,Type,Transactions,Total'
        ];

        for (const row of this.report.categoryBreakdown) {
            lines.push(`${row.category},${row.type},${row.count},${row.total}`);
        }

        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `financial-report-${this.reportStartDate || 'all'}-to-${this.reportEndDate || 'all'}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        this.notificationService.success('Financial report CSV downloaded.');
    }

    applyFilters(): void {
        this.currentPage = 1;
        this.loadTransactions();
    }

    clearFilters(): void {
        this.search = '';
        this.selectedType = '';
        this.selectedCategory = '';
        this.filterStartDate = '';
        this.filterEndDate = '';
        this.sortBy = 'date';
        this.sortOrder = 'desc';
        this.currentPage = 1;
        this.loadTransactions();
    }

    changePage(page: number): void {
        if (page < 1 || page > this.totalPages) {
            return;
        }
        this.currentPage = page;
        this.loadTransactions();
    }

    openCreateForm(): void {
        this.editingTransactionId = null;

        this.transactionForm.reset({
            title: '',
            amount: 0,
            date: this.formatDateForInput(new Date()),
            category: 'Other',
            type: 'Expense',
            description: ''
        });

        this.showForm = true;
        this.clearMessages();
    }

    openEditForm(transaction: any): void {
        if (!this.canModify(transaction)) {
            this.errorMessage = 'Transactions older than 30 days cannot be modified.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        this.editingTransactionId = transaction._id;

        this.transactionForm.reset({
            title: transaction.title || '',
            amount: Number(transaction.amount || 0),
            date: this.formatDateForInput(transaction.date),
            category: transaction.category || 'Other',
            type: transaction.type || 'Expense',
            description: transaction.description || ''
        });

        this.showForm = true;
        this.clearMessages();
    }

    closeForm(): void {
        this.showForm = false;
        this.editingTransactionId = null;
    }

    saveTransaction(): void {
        if (this.transactionForm.invalid) {
            this.transactionForm.markAllAsTouched();
            return;
        }

        const payload = this.transactionForm.getRawValue();

        if (Number(payload.amount) <= 0) {
            this.errorMessage = 'Amount must be greater than zero.';
            return;
        }

        this.saving = true;
        this.clearMessages();

        const request = this.editingTransactionId
            ? this.financeService.updateTransaction(this.editingTransactionId, payload)
            : this.financeService.createTransaction(payload);

        request.subscribe({
            next: (response: any) => {
                this.saving = false;
                this.successMessage = response.message || 'Transaction saved successfully.';
                this.notificationService.success(this.successMessage);
                this.closeForm();
                this.loadTransactions();
                this.loadReport(false);
            },
            error: (error: HttpErrorResponse) => {
                this.saving = false;
                this.errorMessage = error.error?.message || 'Unable to save transaction.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    async deleteTransaction(transaction: any): Promise<void> {
        if (!this.canModify(transaction)) {
            this.errorMessage = 'Transactions older than 30 days cannot be deleted.';
            this.notificationService.error(this.errorMessage);
            return;
        }

        const confirmed = await this.notificationService.confirm({
            title: 'Delete Transaction',
            message: `Are you sure you want to delete "${transaction.title}"?`,
            confirmText: 'Delete',
            danger: true
        });

        if (!confirmed) {
            return;
        }

        this.clearMessages();

        this.financeService.deleteTransaction(transaction._id).subscribe({
            next: (response: any) => {
                this.successMessage = response.message || 'Transaction deleted successfully.';
                this.notificationService.success(this.successMessage);
                this.loadTransactions();
                this.loadReport(false);
            },
            error: (error: HttpErrorResponse) => {
                this.errorMessage = error.error?.message || 'Unable to delete transaction.';
                this.notificationService.error(this.errorMessage);
            }
        });
    }

    canModify(transaction: any): boolean {
        if (!transaction.date) {
            return false;
        }

        const transactionDate = new Date(transaction.date);
        if (Number.isNaN(transactionDate.getTime())) {
            return false;
        }

        const ageMs = Date.now() - transactionDate.getTime();
        return ageMs <= 30 * 24 * 60 * 60 * 1000;
    }

    formatDateForInput(value: string | Date): string {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return '';
        }

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    changeReportRange(): void {
        this.loadReport(true);
    }

    clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }
}
