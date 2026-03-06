import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [MatIconModule, MatButtonModule, RouterLink],
  template: `
    <div class="not-found">
      <mat-icon>error_outline</mat-icon>
      <h1>404</h1>
      <p>Page not found.</p>
      <a mat-flat-button color="primary" routerLink="/home">Go Home</a>
    </div>
  `,
  styles: [`.not-found{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;gap:16px;} mat-icon{font-size:64px;width:64px;height:64px;opacity:.3;} h1{margin:0;font-size:4rem;font-weight:800;color:var(--text-primary,#111827);} p{margin:0;color:var(--text-secondary,#6b7280);}`]
})
export class NotFoundComponent {}
