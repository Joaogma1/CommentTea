/**
 * Appearance Tab Component - Seryon Options Page
 * Tab de configurações de aparência com theme toggle
 */

import {Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {MatCardModule} from '@angular/material/card';
import {TranslateModule} from '@ngx-translate/core';
import {ThemeService, THEMES, ThemePreference} from '../../../../../shared/services/theme.service';

@Component({
  selector: 'app-appearance-tab',
  standalone: true,
  imports: [
    MatIconModule,
    MatCardModule,
    TranslateModule
  ],
  template: `
    <div class="appearance-settings">
      <section class="settings-section">
        <h2>{{ 'settings.appearance_title' | translate }}</h2>

        <mat-card class="setting-card">
          <mat-card-content>
            <div class="theme-selector">
              <div class="theme-header">
                <mat-icon class="theme-icon">{{ getCurrentThemeIcon() }}</mat-icon>
                <div class="theme-info">
                  <strong>{{ 'settings.theme' | translate }}</strong>
                  <span class="theme-current">{{ getCurrentThemeLabel() | translate }}</span>
                </div>
              </div>

              <div class="theme-options">
                @for (theme of themeOptions; track theme.preference) {
                  <button
                    class="theme-option"
                    [class.active]="currentPreference() === theme.preference"
                    (click)="setTheme(theme.preference)"
                    type="button">
                    <mat-icon>{{ theme.icon }}</mat-icon>
                    <span>{{ theme.labelKey | translate }}</span>
                  </button>
                }
              </div>
            </div>
          </mat-card-content>
        </mat-card>
      </section>

      <section class="settings-section">
        <h2>{{ 'settings.preview_title' | translate }}</h2>

        <div class="preview-cards">
          <mat-card class="preview-card">
            <mat-card-content>
              <div class="preview-header">
                <mat-icon class="preview-icon success">check_circle</mat-icon>
                <span class="preview-title">{{ 'settings.preview_success' | translate }}</span>
              </div>
              <p class="preview-text">{{ 'settings.preview_success_desc' | translate }}</p>
            </mat-card-content>
          </mat-card>

          <mat-card class="preview-card warning">
            <mat-card-content>
              <div class="preview-header">
                <mat-icon class="preview-icon warning">warning</mat-icon>
                <span class="preview-title">{{ 'settings.preview_warning' | translate }}</span>
              </div>
              <p class="preview-text">{{ 'settings.preview_warning_desc' | translate }}</p>
            </mat-card-content>
          </mat-card>

          <mat-card class="preview-card primary">
            <mat-card-content>
              <div class="preview-header">
                <mat-icon class="preview-icon primary">info</mat-icon>
                <span class="preview-title">{{ 'settings.preview_info' | translate }}</span>
              </div>
              <p class="preview-text">{{ 'settings.preview_info_desc' | translate }}</p>
            </mat-card-content>
          </mat-card>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .appearance-settings {
      padding: var(--s-4);
    }

    .settings-section {
      margin-bottom: var(--s-5);

      h2 {
        font-size: 16px;
        font-weight: 600;
        color: var(--app-text);
        margin: 0 0 var(--s-3) 0;
      }
    }

    .setting-card {
      background: var(--app-glass-bg);
      border-radius: var(--app-radius-lg);
      border: var(--app-border-width) solid var(--app-border);
      box-shadow: var(--app-shadow-1);
      padding: var(--s-4);
    }

    .theme-selector {
      display: flex;
      flex-direction: column;
      gap: var(--s-4);
    }

    .theme-header {
      display: flex;
      align-items: center;
      gap: var(--s-3);
    }

    .theme-icon {
      font-size: 24px;
      width: 24px;
      height: 24px;
      color: var(--color-primary);
    }

    .theme-info {
      display: flex;
      flex-direction: column;
      gap: var(--s-1);

      strong {
        color: var(--app-text);
        font-size: 14px;
      }

      .theme-current {
        color: var(--app-text-muted);
        font-size: 12px;
      }
    }

    .theme-options {
      display: flex;
      gap: var(--s-3);
    }

    .theme-option {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--s-2);
      padding: var(--s-4);
      background: var(--color-base-100);
      border: var(--app-border-width) solid var(--app-border);
      border-radius: var(--app-radius-lg);
      cursor: pointer;
      transition: all 150ms ease;
      color: var(--app-text-muted);

      mat-icon {
        font-size: 28px;
        width: 28px;
        height: 28px;
      }

      span {
        font-size: 12px;
        font-weight: 500;
      }

      &:hover {
        background: var(--color-base-200);
        border-color: var(--app-border-highlight);
        color: var(--app-text);
      }

      &.active {
        background: color-mix(in oklch, var(--color-primary) 15%, var(--color-base-100));
        border-color: var(--color-primary);
        color: var(--color-primary);

        mat-icon {
          color: var(--color-primary);
        }
      }
    }

    .preview-cards {
      display: flex;
      flex-direction: column;
      gap: var(--s-3);
    }

    .preview-card {
      background: var(--app-glass-bg);
      border-radius: var(--app-radius-lg);
      border: var(--app-border-width) solid var(--app-border);
      padding: var(--s-3);

      &.warning {
        border-color: var(--color-warning);
        background: var(--app-warning-bg);
      }

      &.primary {
        border-color: var(--color-primary);
        background: color-mix(in oklch, var(--color-primary) 10%, var(--color-base-100));
      }
    }

    .preview-header {
      display: flex;
      align-items: center;
      gap: var(--s-2);
      margin-bottom: var(--s-2);
    }

    .preview-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;

      &.success {
        color: var(--color-success);
      }

      &.warning {
        color: var(--color-warning);
      }

      &.primary {
        color: var(--color-primary);
      }
    }

    .preview-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--app-text);
    }

    .preview-text {
      font-size: 12px;
      color: var(--app-text-muted);
      margin: 0;
      line-height: 1.5;
    }
  `]
})
export class AppearanceTabComponent {
  private themeService = inject(ThemeService);

  readonly currentPreference = this.themeService.themePreference;

  /**
   * Theme options with i18n label keys
   */
  readonly themeOptions: Array<{preference: ThemePreference; icon: string; labelKey: string}> = [
    { preference: 'system', icon: 'brightness_auto', labelKey: 'settings.theme_system' },
    { preference: 'light', icon: 'light_mode', labelKey: 'settings.theme_light' },
    { preference: 'dark', icon: 'dark_mode', labelKey: 'settings.theme_dark' }
  ];

  getCurrentThemeIcon(): string {
    return this.themeService.getCurrentThemeIcon();
  }

  getCurrentThemeLabel(): string {
    const preference = this.currentPreference();
    const option = this.themeOptions.find(o => o.preference === preference);
    return option?.labelKey ?? 'settings.theme_system';
  }

  async setTheme(preference: ThemePreference): Promise<void> {
    await this.themeService.setTheme(preference);
  }
}
