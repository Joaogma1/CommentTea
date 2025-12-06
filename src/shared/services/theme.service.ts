/**
 * Theme Service - Seryon
 * Manages theme switching and persistence using Chrome storage
 * Supports system theme detection with user preference override
 */

import { Injectable, signal, effect } from '@angular/core';

/**
 * Theme preference options (what user selects)
 */
export type ThemePreference = 'system' | 'light' | 'dark';

/**
 * Actual applied theme variant
 */
export type ThemeVariant = 'lemonade-dark' | 'lemonade-light';

/**
 * Theme configuration interface
 */
export interface ThemeConfig {
  preference: ThemePreference;
  label: string;
  icon: string;
}

/**
 * Available theme options for UI
 */
export const THEMES: Record<ThemePreference, ThemeConfig> = {
  'system': {
    preference: 'system',
    label: 'System',
    icon: 'brightness_auto'
  },
  'light': {
    preference: 'light',
    label: 'Light',
    icon: 'light_mode'
  },
  'dark': {
    preference: 'dark',
    label: 'Dark',
    icon: 'dark_mode'
  }
};

/**
 * Storage key for theme preference
 */
const THEME_STORAGE_KEY = 'seryon-theme';

/**
 * Default theme preference (system)
 */
const DEFAULT_PREFERENCE: ThemePreference = 'system';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  /**
   * User's theme preference signal
   */
  readonly themePreference = signal<ThemePreference>(DEFAULT_PREFERENCE);

  /**
   * Currently applied theme variant (resolved from preference)
   */
  readonly currentTheme = signal<ThemeVariant>('lemonade-dark');

  /**
   * Whether theme is currently being loaded
   */
  readonly isLoading = signal<boolean>(true);

  /**
   * Media query for system dark mode preference
   */
  private mediaQuery: MediaQueryList | null = null;

  constructor() {
    // Setup system theme listener
    this.setupSystemThemeListener();

    // Apply theme whenever preference changes
    effect(() => {
      const preference = this.themePreference();
      const variant = this.resolveThemeVariant(preference);
      this.currentTheme.set(variant);
      this.applyTheme(variant);
    });

    // Load theme on initialization
    this.loadTheme();
  }

  /**
   * Setup listener for system theme changes
   */
  private setupSystemThemeListener(): void {
    if (typeof window === 'undefined') return;

    this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    // Listen for system theme changes
    const handleChange = () => {
      // Only react if preference is 'system'
      if (this.themePreference() === 'system') {
        const variant = this.resolveThemeVariant('system');
        this.currentTheme.set(variant);
        this.applyTheme(variant);
      }
    };

    // Modern API
    if (this.mediaQuery.addEventListener) {
      this.mediaQuery.addEventListener('change', handleChange);
    } else {
      // Fallback for older browsers
      this.mediaQuery.addListener(handleChange);
    }
  }

  /**
   * Resolve theme preference to actual theme variant
   */
  private resolveThemeVariant(preference: ThemePreference): ThemeVariant {
    if (preference === 'system') {
      return this.getSystemPreference();
    }
    return preference === 'dark' ? 'lemonade-dark' : 'lemonade-light';
  }

  /**
   * Load theme from storage
   */
  async loadTheme(): Promise<void> {
    try {
      this.isLoading.set(true);

      // Try to load from Chrome storage first
      if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
        const result = await chrome.storage.sync.get([THEME_STORAGE_KEY]);
        const savedPreference = result[THEME_STORAGE_KEY] as ThemePreference | undefined;

        if (savedPreference && this.isValidPreference(savedPreference)) {
          this.themePreference.set(savedPreference);
        } else {
          // No saved preference, use system as default
          this.themePreference.set(DEFAULT_PREFERENCE);
        }
      } else {
        // Fallback to localStorage for non-extension context
        const savedPreference = localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null;

        if (savedPreference && this.isValidPreference(savedPreference)) {
          this.themePreference.set(savedPreference);
        } else {
          this.themePreference.set(DEFAULT_PREFERENCE);
        }
      }
    } catch (error) {
      console.warn('[ThemeService] Failed to load theme, using system default:', error);
      this.themePreference.set(DEFAULT_PREFERENCE);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Set and persist theme preference
   */
  async setTheme(preference: ThemePreference): Promise<void> {
    if (!this.isValidPreference(preference)) {
      console.warn('[ThemeService] Invalid theme preference:', preference);
      return;
    }

    this.themePreference.set(preference);
    await this.saveTheme(preference);
  }

  /**
   * Cycle through themes: system -> light -> dark -> system
   */
  async cycleTheme(): Promise<void> {
    const current = this.themePreference();
    let next: ThemePreference;

    switch (current) {
      case 'system':
        next = 'light';
        break;
      case 'light':
        next = 'dark';
        break;
      case 'dark':
        next = 'system';
        break;
      default:
        next = 'system';
    }

    await this.setTheme(next);
  }

  /**
   * Toggle between light and dark (skipping system)
   */
  async toggleTheme(): Promise<void> {
    const currentVariant = this.currentTheme();
    const next: ThemePreference = currentVariant === 'lemonade-dark' ? 'light' : 'dark';
    await this.setTheme(next);
  }

  /**
   * Get the current theme config based on preference
   */
  getCurrentThemeConfig(): ThemeConfig {
    return THEMES[this.themePreference()];
  }

  /**
   * Get icon for current applied theme (useful for toggle button)
   */
  getCurrentThemeIcon(): string {
    const preference = this.themePreference();
    if (preference === 'system') {
      return 'brightness_auto';
    }
    return this.isDarkTheme() ? 'dark_mode' : 'light_mode';
  }

  /**
   * Check if current applied theme is dark
   */
  isDarkTheme(): boolean {
    return this.currentTheme() === 'lemonade-dark';
  }

  /**
   * Apply theme to document
   */
  private applyTheme(variant: ThemeVariant): void {
    if (typeof document === 'undefined') return;

    // Set theme on both html and body for maximum compatibility
    document.documentElement.setAttribute('data-theme', variant);
    document.body?.setAttribute('data-theme', variant);

    // Update meta theme-color for browser chrome
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    const themeColor = variant === 'lemonade-dark' ? '#1a1a2e' : '#f5f5dc';

    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', themeColor);
    } else {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = themeColor;
      document.head.appendChild(meta);
    }

    console.log('[ThemeService] Applied theme:', variant, '(preference:', this.themePreference(), ')');
  }

  /**
   * Save theme preference to storage
   */
  private async saveTheme(preference: ThemePreference): Promise<void> {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.sync) {
        await chrome.storage.sync.set({ [THEME_STORAGE_KEY]: preference });
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, preference);
      }
      console.log('[ThemeService] Saved theme preference:', preference);
    } catch (error) {
      console.warn('[ThemeService] Failed to save theme:', error);
    }
  }

  /**
   * Check if theme preference is valid
   */
  private isValidPreference(preference: string): preference is ThemePreference {
    return preference === 'system' || preference === 'light' || preference === 'dark';
  }

  /**
   * Get system color scheme preference
   */
  private getSystemPreference(): ThemeVariant {
    if (typeof window === 'undefined') return 'lemonade-dark';

    const prefersDark = this.mediaQuery?.matches ??
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'lemonade-dark' : 'lemonade-light';
  }
}
