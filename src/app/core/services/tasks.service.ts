import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from './auth.service';
import { TaskItem, AssigneeOption, AiSummary } from '../../features/tasks/tasks.component';

export interface CreateTaskPayload {
    title: string;
    description?: string;
    priority: 'Low' | 'Medium' | 'High';
    dueDate?: string;
    assigneeId?: number | string;
}

export interface UpdateTaskPayload extends Partial<CreateTaskPayload> {
    status?: 'Pending' | 'Done';
    disabled?: boolean;
}

interface BackendAssignee {
    id: number;
    name: string;
    email: string;
    role?: string;
}

interface BackendTask {
    id: number;
    title: string;
    description?: string | null;
    priority: 'Low' | 'Medium' | 'High';
    status: string;
    disabled?: boolean;
    dueDate?: string | null;
    assigneeId?: number | null;
    assignee?: {
        id: number;
        name: string;
        email: string;
    } | null;
}

@Injectable({
    providedIn: 'root'
})
export class TasksService {
    private http = inject(HttpClient);
    private apiUrl = environment.apiUrl;

    private mapTask(raw: BackendTask): TaskItem {
        const normalizedStatus =
            raw.status?.toLowerCase() === 'done' ? 'Done' : 'Pending';

        return {
            id: raw.id,
            title: raw.title,
            description: raw.description ?? undefined,
            assigneeId: raw.assigneeId ?? raw.assignee?.id,
            assigneeName: raw.assignee?.name ?? 'Unassigned',
            assigneeEmail: raw.assignee?.email ?? '',
            priority: raw.priority ?? 'Low',
            status: normalizedStatus,
            disabled: !!raw.disabled,
            dueDate: raw.dueDate ?? undefined,
        };
    }

    getTasks(): Observable<TaskItem[]> {
        return this.http.get<ApiResponse<BackendTask[]>>(`${this.apiUrl}/tasks`).pipe(
            map((res) => (res.data ?? []).map((t) => this.mapTask(t)))
        );
    }

    getAssignees(): Observable<AssigneeOption[]> {
        return this.http.get<ApiResponse<BackendAssignee[]>>(`${this.apiUrl}/tasks/assignees`).pipe(
            map((res) =>
                (res.data ?? []).map((u) => {
                    const roleLabel = u.role?.toLowerCase() === 'admin' ? 'Admin' : 'User';
                    return {
                        id: u.id,
                        label: `${u.name} (${roleLabel})`,
                    };
                })
            )
        );
    }

    createTask(payload: CreateTaskPayload): Observable<TaskItem> {
        return this.http.post<ApiResponse<BackendTask>>(`${this.apiUrl}/tasks`, payload).pipe(
            map((res) => this.mapTask(res.data!))
        );
    }

    updateTask(id: number | string, payload: UpdateTaskPayload): Observable<TaskItem> {
        return this.http.patch<ApiResponse<BackendTask>>(`${this.apiUrl}/tasks/${id}`, payload).pipe(
            map((res) => this.mapTask(res.data!))
        );
    }

    summarizeTasks(): Observable<AiSummary> {
        return this.http.post<ApiResponse<AiSummary>>(`${this.apiUrl}/tasks/summarize`, {}).pipe(
            map((res) => res.data!)
        );
    }
}