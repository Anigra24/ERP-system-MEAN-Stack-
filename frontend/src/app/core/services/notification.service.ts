import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ToastMessage {
    id: number;
    type: 'success' | 'error' | 'info' | 'warning';
    text: string;
}

export interface ConfirmState {
    title: string;
    message: string;
    confirmText: string;
    cancelText: string;
    danger: boolean;
    resolve: (confirmed: boolean) => void;
}

@Injectable({
    providedIn: 'root'
})
export class NotificationService {
    private nextId = 1;
    private toastsSubject = new BehaviorSubject<ToastMessage[]>([]);
    toasts$ = this.toastsSubject.asObservable();

    private confirmSubject = new BehaviorSubject<ConfirmState | null>(null);
    confirm$ = this.confirmSubject.asObservable();

    success(text: string): void {
        this.addToast('success', text);
    }

    error(text: string): void {
        this.addToast('error', text);
    }

    info(text: string): void {
        this.addToast('info', text);
    }

    warning(text: string): void {
        this.addToast('warning', text);
    }

    dismiss(id: number): void {
        this.toastsSubject.next(
            this.toastsSubject.value.filter(toast => toast.id !== id)
        );
    }

    confirm(options: {
        title?: string;
        message: string;
        confirmText?: string;
        cancelText?: string;
        danger?: boolean;
    }): Promise<boolean> {
        return new Promise<boolean>((resolve) => {
            this.confirmSubject.next({
                title: options.title || 'Confirm Action',
                message: options.message,
                confirmText: options.confirmText || 'Confirm',
                cancelText: options.cancelText || 'Cancel',
                danger: options.danger ?? true,
                resolve
            });
        });
    }

    resolveConfirm(confirmed: boolean): void {
        const current = this.confirmSubject.value;
        if (current) {
            this.confirmSubject.next(null);
            current.resolve(confirmed);
        }
    }

    private addToast(type: ToastMessage['type'], text: string): void {
        if (!text) {
            return;
        }
        const id = this.nextId++;
        const next = [...this.toastsSubject.value, { id, type, text }];
        this.toastsSubject.next(next);

        setTimeout(() => {
            this.dismiss(id);
        }, type === 'error' ? 5500 : 3800);
    }
}
