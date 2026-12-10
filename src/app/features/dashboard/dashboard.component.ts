import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, RouterLink],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
    private authService = inject(AuthService);

    currentUser = this.authService.currentUser;
    isLoggedIn = this.authService.isLoggedIn;
    sessionVerified = signal(false);
    verifyingSession = signal(false);
    feedbackMessage = signal<string | null>(null);

    verifySession(): void {
        this.verifyingSession.set(true);
        this.sessionVerified.set(false);

        this.authService.getCurrentUser().subscribe({
            next: () => {
                this.verifyingSession.set(false);
                this.sessionVerified.set(true);
                this.feedbackMessage.set(null);
            },
            error: (err) => {
                console.error('Session verification failed:', err);
                this.verifyingSession.set(false);
                this.sessionVerified.set(false);
                this.feedbackMessage.set(
                    err.error?.error?.message || 'Session could not be verified.'
                );
            }
        });
    }

    logout(): void {
        this.authService.logout();
    }

    isAdmin(): boolean {
        return this.currentUser()?.role?.toLowerCase() === 'admin';
    }
}
