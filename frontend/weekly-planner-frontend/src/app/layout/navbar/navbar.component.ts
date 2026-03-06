import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent implements OnInit {
  private router = inject(Router);
  private authService = inject(AuthService);

  currentUser = this.authService.currentUser;
  isLead = this.authService.isLead;
  isDarkMode = signal(false);

  /** Hide navbar entirely on public pages (/setup, /identity) */
  readonly hideNavbar = signal(false);

  /** Hide Home link when already on /home or /identity */
  readonly isOnHomeOrIdentity = signal(false);

  private readonly publicRoutes = ['/setup', '/identity'];
  private readonly homeRoutes = ['/home', '/identity'];

  ngOnInit(): void {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e: NavigationEnd) => {
        this.hideNavbar.set(this.publicRoutes.some((r) => e.urlAfterRedirects.startsWith(r)));
        this.isOnHomeOrIdentity.set(this.homeRoutes.some((r) => e.urlAfterRedirects.startsWith(r)));
      });

    // Evaluate on first render
    const url = this.router.url;
    this.hideNavbar.set(this.publicRoutes.some((r) => url.startsWith(r)));
    this.isOnHomeOrIdentity.set(this.homeRoutes.some((r) => url.startsWith(r)));

    // Restore dark mode
    const saved = localStorage.getItem('wpt_dark_mode');
    if (saved === 'true') {
      this.isDarkMode.set(true);
      document.documentElement.classList.add('dark-mode');
    }
  }

  toggleDarkMode(): void {
    const next = !this.isDarkMode();
    this.isDarkMode.set(next);
    localStorage.setItem('wpt_dark_mode', String(next));
    document.documentElement.classList.toggle('dark-mode', next);
  }

  getInitials(name: string): string {
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  }
}
