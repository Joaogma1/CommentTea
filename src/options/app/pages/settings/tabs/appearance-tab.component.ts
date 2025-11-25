/**
 * Appearance Tab Component - Seryon Options Page
 * Tab de configurações de aparência (placeholder)
 */

import {Component} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {TranslateModule} from '@ngx-translate/core';

@Component({
  selector: 'app-appearance-tab',
  standalone: true,
  imports: [
    MatIconModule,
    TranslateModule
  ],
  template: `
    <div class="placeholder-page">
      <mat-icon class="placeholder-icon">palette</mat-icon>
      <h2 class="placeholder-title">{{ 'placeholder.title' | translate }}</h2>
      <p class="placeholder-text">{{ 'placeholder.coming_soon' | translate }}</p>
    </div>
  `,
  styles: [`
    .placeholder-page {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 80px 20px;
      text-align: center;
      gap: 16px;
    }

    .placeholder-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: var(--text-muted);
      opacity: 0.5;
    }

    .placeholder-title {
      font-size: 24px;
      font-weight: 600;
      color: var(--text-main);
      margin: 0;
    }

    .placeholder-text {
      font-size: 14px;
      color: var(--text-muted);
      margin: 0;
    }
  `]
})
export class AppearanceTabComponent {}

