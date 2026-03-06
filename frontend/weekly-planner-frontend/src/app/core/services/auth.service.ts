import { Injectable, signal, computed } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { TeamMember } from '../../shared/models/team-member.model';

const STORAGE_KEY = 'wpt_current_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _currentUser = new BehaviorSubject<TeamMember | null>(
    this.loadFromStorage()
  );

  /** Observable stream of the selected user */
  readonly currentUser$ = this._currentUser.asObservable();

  /** Signal-based snapshot of the current user */
  readonly currentUser = signal<TeamMember | null>(this.loadFromStorage());

  /** True when a user is selected */
  readonly isLoggedIn = computed(() => this.currentUser() !== null);

  /** True when the selected user is a Lead */
  readonly isLead = computed(
    () => this.currentUser()?.isLead === true
  );

  /**
   * Select a team member as the active user.
   * Persists to localStorage so the session survives page reloads.
   */
  selectUser(member: TeamMember): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(member));
    this._currentUser.next(member);
    this.currentUser.set(member);
  }

  /** Clear the current user selection */
  clearUser(): void {
    localStorage.removeItem(STORAGE_KEY);
    this._currentUser.next(null);
    this.currentUser.set(null);
  }

  /** Snapshot getter (useful in guards) */
  getCurrentUser(): TeamMember | null {
    return this._currentUser.getValue();
  }

  /**
   * Re-sync the stored identity after a team mutation.
   * Pass the freshly-fetched member list; if the current user is in it,
   * their role/status will be updated to the server's latest value.
   */
  refreshCurrentUser(members: TeamMember[]): void {
    const stored = this._currentUser.getValue();
    if (!stored) return;
    const fresh = members.find((m) => m.id === stored.id);
    if (fresh) {
      this.selectUser(fresh); // updates both signal and BehaviorSubject + storage
    }
  }

  private loadFromStorage(): TeamMember | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TeamMember) : null;
    } catch {
      return null;
    }
  }
}
