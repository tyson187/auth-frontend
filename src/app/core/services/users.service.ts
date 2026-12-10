import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from './auth.service';
import { ManagedUser, UserRole, UserStatus } from '../../features/users/users.component';

export interface CreateUserPayload {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    age?: number;
}

type BackendUser = Partial<ManagedUser> & {
    id: number | string;
    name?: string;
    fullName?: string;
    email: string;
    role?: string;
    isActive?: boolean;
    status?: UserStatus;
    createdAt?: string;
    joinedLabel?: string;
};

@Injectable({
    providedIn: 'root'
})
export class UsersService {
    private http = inject(HttpClient);
    private apiUrl = environment.apiUrl;

    private mapUser(raw: BackendUser): ManagedUser {
        const normalizedRole: UserRole =
            raw.role?.toLowerCase() === 'admin' ? 'admin' : 'user';

        const status: UserStatus =
            raw.status ?? (raw.isActive === false ? 'Disabled' : 'Active');

        const joinedLabel =
            raw.joinedLabel ??
            (raw.createdAt ? new Date(raw.createdAt).toLocaleDateString() : '');

        return {
            id: raw.id,
            fullName: raw.fullName ?? raw.name ?? raw.email,
            email: raw.email,
            verifiedLabel: raw.verifiedLabel ?? 'Verified',
            status,
            role: normalizedRole,
            joinedLabel,
            protected: raw.protected
        };
    }

    getUsers(): Observable<ManagedUser[]> {
        return this.http.get<ApiResponse<BackendUser[]>>(`${this.apiUrl}/users`).pipe(
            map((res) => (res.data ?? []).map((u) => this.mapUser(u)))
        );
    }

    createUser(payload: CreateUserPayload): Observable<ManagedUser> {
        return this.http.post<ApiResponse<BackendUser>>(`${this.apiUrl}/users`, payload).pipe(
            map((res) => this.mapUser(res.data!))
        );
    }

    updateUserRole(id: number | string, role: UserRole): Observable<ManagedUser> {
        return this.http.put<ApiResponse<BackendUser>>(`${this.apiUrl}/users/${id}`, { role }).pipe(
            map((res) => this.mapUser(res.data!))
        );
    }

    updateUserStatus(id: number | string, status: UserStatus): Observable<ManagedUser> {
        const isActive = status === 'Active';
        return this.http.put<ApiResponse<BackendUser>>(`${this.apiUrl}/users/${id}`, { isActive }).pipe(
            map((res) => this.mapUser(res.data!))
        );
    }
}