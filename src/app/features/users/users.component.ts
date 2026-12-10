import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UsersService } from '../../core/services/users.service';

export type UserRole = 'User' | 'Admin' | 'user' | 'admin';
export type UserStatus = 'Active' | 'Disabled';
export type UserFilterTab = 'All' | 'Admins' | 'Users' | 'Disabled';

export interface ManagedUser {
    id: number | string;
    fullName: string;
    email: string;
    verifiedLabel?: string;
    status: UserStatus;
    role: UserRole;
    joinedLabel: string;
    protected?: boolean;
}

@Component({
    selector: 'app-users',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink],
    templateUrl: './users.component.html',
    styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
    private authService = inject(AuthService);
    private usersService = inject(UsersService);

    currentUser = this.authService.currentUser;

    users = signal<ManagedUser[]>([]);

    searchQuery = '';
    roleFilter: UserFilterTab = 'All';

    createFormOpen = signal(false);
    newName = '';
    newEmail = '';
    newPassword = '';
    newRole: UserRole = 'User';
    newAge: number | null = null;

    feedbackBanner = signal<string | null>(null);
    refreshing = signal(false);

    ngOnInit(): void {
        this.loadUsers();
    }

    loadUsers(showBanner = false): void {
        this.refreshing.set(true);

        this.usersService.getUsers().subscribe({
            next: (list) => {
                this.users.set(list);
                this.refreshing.set(false);
                if (showBanner) {
                    this.feedbackBanner.set('User directory refreshed.');
                }
            },
            error: (err) => {
                console.error('Failed to load users:', err);
                this.refreshing.set(false);
            }
        });
    }

    get filteredUsers(): ManagedUser[] {
        const q = this.searchQuery.trim().toLowerCase();

        return this.users().filter((u) => {
            if (this.roleFilter === 'Admins' && u.role.toLowerCase() !== 'admin') return false;
            if (this.roleFilter === 'Users' && u.role.toLowerCase() !== 'user') return false;
            if (this.roleFilter === 'Disabled' && u.status !== 'Disabled') return false;

            if (q) {
                const hay = `${u.fullName} ${u.email}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }

            return true;
        });
    }

    get totalUsers(): number {
        return this.users().length;
    }

    get adminCount(): number {
        return this.users().filter((u) => u.role.toLowerCase() === 'admin').length;
    }

    get activeCount(): number {
        return this.users().filter((u) => u.status === 'Active').length;
    }

    toggleCreateForm(): void {
        this.createFormOpen.update((open) => !open);
    }

    createUser(): void {
        const name = this.newName.trim();
        const email = this.newEmail.trim();
        const password = this.newPassword.trim();

        if (!name || !email || !password) {
            this.feedbackBanner.set('Name, email, and password are required.');
            return;
        }

        if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
            this.feedbackBanner.set('Password must contain at least 8 characters, one letter, and one number.');
            return;
        }

        const payload: {
            name: string;
            email: string;
            password: string;
            role: UserRole;
            age?: number;
        } = {
            name,
            email,
            password,
            role: this.newRole,
        };

        if (this.newAge !== null && this.newAge !== undefined && String(this.newAge) !== '') {
            payload.age = Number(this.newAge);
        }

        this.usersService.createUser(payload).subscribe({
            next: (created) => {
                this.users.update((list) => [created, ...list]);
                this.feedbackBanner.set(`User ${email} created and verified.`);

                this.newName = '';
                this.newEmail = '';
                this.newPassword = '';
                this.newRole = 'User';
                this.newAge = null;
                this.createFormOpen.set(false);
            },
            error: (err) => {
                console.error('Failed to create user:', err);
                this.feedbackBanner.set(err.error?.error?.message || 'Failed to create user.');
            }
        });
    }

    onRoleChange(user: ManagedUser, nextRole: UserRole): void {
        if (user.protected) return;

        this.usersService.updateUserRole(user.id, nextRole).subscribe({
            next: (updated) => {
                this.users.update((list) =>
                    list.map((u) => (u.id === user.id ? { ...u, ...updated, role: updated.role ?? nextRole } : u))
                );
                this.feedbackBanner.set(`Updated ${user.email} role to ${nextRole}.`);
            },
            error: (err) => {
                console.error('Failed to update role:', err);
            }
        });
    }

    toggleUserStatus(user: ManagedUser): void {
        if (user.protected) return;

        const nextStatus: UserStatus = user.status === 'Disabled' ? 'Active' : 'Disabled';
        this.usersService.updateUserStatus(user.id, nextStatus).subscribe({
            next: (updated) => {
                this.users.update((list) =>
                    list.map((u) => (u.id === user.id ? { ...u, ...updated, status: updated.status ?? nextStatus } : u))
                );
                this.feedbackBanner.set(
                    `User ${user.email} ${nextStatus === 'Disabled' ? 'disabled' : 'enabled'}.`
                );
            },
            error: (err) => {
                console.error('Failed to update user status:', err);
            }
        });
    }

    refreshList(): void {
        this.loadUsers(true);
    }

    logout(): void {
        this.authService.logout();
    }

    isAdmin(): boolean {
        return this.currentUser()?.role?.toLowerCase() === 'admin';
    }
}