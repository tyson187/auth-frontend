import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';


export interface TaskItem {
    id: number | string;
    title: string;
    description?: string;
    assigneeName: string;
    assigneeEmail: string;
    assigneeId?: number | string;
    priority: 'Low' | 'Medium' | 'High';
    status: 'Pending' | 'Done';
    disabled?: boolean;
    dueDate?: string;
}

export interface AssigneeOption {
    id: number | string;
    label: string;
}

export interface AiSummary {
    metaLine: string;
    overview: string;
    priorityFocus: string;
    nextStep: string;
}

@Component({
    selector: 'app-tasks',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './tasks.component.html',
    styleUrl: './tasks.component.css'
})
export class TasksComponent implements OnInit {
    private authService = inject(AuthService);
    private tasksService = inject(TasksService);

    currentUser = this.authService.currentUser;

    tasks = signal<TaskItem[]>([]);
    assignees = signal<AssigneeOption[]>([]);

    // Filters (as signals so clicking All / Pending / Done updates immediately)
    searchQuery = signal('');
    statusFilter = signal<'All' | 'Pending' | 'Done'>('All');
    priorityFilter = signal('All');
    userFilter = signal('All');
    stateFilter = signal('All');

    // Form & UI state
    formOpen = signal(false);
    editingTaskId = signal<number | string | null>(null);
    draftTitle = '';
    draftPriority: 'Low' | 'Medium' | 'High' = 'Low';
    draftDueDate = '';
    draftAssigneeId: number | string = '';
    draftDescription = '';

    feedbackBanner = signal<string | null>(null);
    aiSummary = signal<AiSummary | null>(null);
    summarizing = signal(false);
    refreshing = signal(false);

    ngOnInit(): void {
        this.loadData();
    }

    loadData(showBanner = false): void {
        this.refreshing.set(true);

        this.tasksService.getTasks().subscribe({
            next: (items) => {
                this.tasks.set(items);
                this.refreshing.set(false);
                if (showBanner) {
                    this.feedbackBanner.set('Tasks list refreshed.');
                }
            },
            error: (err) => {
                console.error('Failed to load tasks:', err);
                this.refreshing.set(false);
            }
        });

        this.tasksService.getAssignees().subscribe({
            next: (options) => {
                this.assignees.set(options);
                if (!this.draftAssigneeId && options.length > 0) {
                    this.draftAssigneeId = options[0].id;
                }
            },
            error: (err) => {
                console.error('Failed to load assignees:', err);
            }
        });
    }

    filteredTasks = computed<TaskItem[]>(() => {
        const q = this.searchQuery().trim().toLowerCase();
        const status = this.statusFilter();
        const priority = this.priorityFilter();
        const user = this.userFilter();
        const state = this.isAdmin() ? this.stateFilter() : 'All';

        const admin = this.isAdmin();

        return this.tasks().filter((t) => {
            if (!admin && t.disabled) return false;
            if (status !== 'All' && t.status !== status) return false;
            if (priority !== 'All' && t.priority !== priority) return false;
            if (user !== 'All' && String(t.assigneeId ?? '') !== String(user)) return false;
            if (state === 'Active' && t.disabled) return false;
            if (state === 'Disabled' && !t.disabled) return false;

            if (q) {
                const hay = `${t.title} ${t.description ?? ''} ${t.assigneeName} ${t.assigneeEmail}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }

            return true;
        });
    });

    get totalCount(): number {
        return this.tasks().length;
    }

    get pendingCount(): number {
        return this.tasks().filter((t) => t.status === 'Pending' && !t.disabled).length;
    }

    get doneCount(): number {
        return this.tasks().filter((t) => t.status === 'Done' && !t.disabled).length;
    }

    get disabledCount(): number {
        return this.tasks().filter((t) => !!t.disabled).length;
    }

    openCreateForm(): void {
        this.editingTaskId.set(null);
        this.draftTitle = '';
        this.draftPriority = 'Low';
        this.draftDueDate = '';
        this.draftAssigneeId = this.assignees()[0]?.id ?? '';
        this.draftDescription = '';
        this.formOpen.set(true);
    }

    openEditForm(task: TaskItem): void {
        this.editingTaskId.set(task.id);
        this.draftTitle = task.title;
        this.draftPriority = task.priority;
        this.draftDueDate = task.dueDate ?? '';
        this.draftAssigneeId = task.assigneeId ?? '';
        this.draftDescription = task.description ?? '';
        this.formOpen.set(true);
    }

    closeForm(): void {
        this.formOpen.set(false);
        this.editingTaskId.set(null);
    }

    saveTask(): void {
        const title = this.draftTitle.trim();
        if (!title) {
            this.feedbackBanner.set('Enter a task title before saving.');
            return;
        }

        const resolvedAssigneeId = this.isAdmin()
            ? (this.draftAssigneeId || undefined)
            : (this.currentUser()?.id || undefined);

        const payload = {
            title,
            description: this.draftDescription.trim() || undefined,
            priority: this.draftPriority,
            dueDate: this.draftDueDate || undefined,
            assigneeId: resolvedAssigneeId
        };

        const editId = this.editingTaskId();
        if (editId !== null) {
            this.tasksService.updateTask(editId, payload).subscribe({
                next: (updated) => {
                    this.tasks.update((list) =>
                        list.map((t) => (t.id === editId ? { ...t, ...updated } : t))
                    );
                    this.feedbackBanner.set(`Task #${editId} updated.`);
                    this.closeForm();
                },
                error: (err) => {
                    console.error('Failed to update task:', err);
                    this.feedbackBanner.set(err.error?.error?.message || 'Failed to update task.');
                }
            });
        } else {
            this.tasksService.createTask(payload).subscribe({
                next: (created) => {
                    this.tasks.update((list) => [created, ...list]);
                    this.feedbackBanner.set(`Task #${created.id} created.`);
                    this.closeForm();
                },
                error: (err) => {
                    console.error('Failed to create task:', err);
                    this.feedbackBanner.set(err.error?.error?.message || 'Failed to create task.');
                }
            });
        }
    }

    toggleDone(task: TaskItem): void {
        const nextStatus = task.status === 'Done' ? 'Pending' : 'Done';
        this.tasksService.updateTask(task.id, { status: nextStatus }).subscribe({
            next: (updated) => {
                this.tasks.update((list) =>
                    list.map((t) => (t.id === task.id ? { ...t, ...updated, status: updated.status ?? nextStatus } : t))
                );
                this.feedbackBanner.set(`Task #${task.id} marked as ${nextStatus}.`);
            },
            error: (err) => {
                console.error('Failed to toggle task status:', err);
            }
        });
    }

    toggleDisabled(task: TaskItem): void {
        if (!this.isAdmin()) {
            return;
        }

        const nextDisabled = !task.disabled;
        this.tasksService.updateTask(task.id, { disabled: nextDisabled }).subscribe({
            next: (updated) => {
                this.tasks.update((list) =>
                    list.map((t) => (t.id === task.id ? { ...t, ...updated, disabled: updated.disabled ?? nextDisabled } : t))
                );
                this.feedbackBanner.set(`Task #${task.id} ${nextDisabled ? 'disabled' : 'enabled'}.`);
            },
            error: (err) => {
                console.error('Failed to toggle task state:', err);
            }
        });
    }

    summarizeWithAi(): void {
        this.summarizing.set(true);
        this.tasksService.summarizeTasks().subscribe({
            next: (summary) => {
                this.aiSummary.set(summary);
                this.summarizing.set(false);
            },
            error: (err) => {
                console.error('AI summary failed:', err);
                this.summarizing.set(false);
            }
        });
    }

    dismissSummary(): void {
        this.aiSummary.set(null);
    }

    refresh(): void {
        this.loadData(true);
    }

    logout(): void {
        this.authService.logout();
    }

    isAdmin(): boolean {
        return this.currentUser()?.role?.toLowerCase() === 'admin';
    }
}