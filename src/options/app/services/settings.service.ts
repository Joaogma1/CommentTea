/**
 * Settings Service - Seryon Options Page
 * Serviço centralizado para gerenciamento de configurações da extensão
 */

import {Injectable, signal} from '@angular/core';
import {SupportedLanguage} from '../../../shared/i18n/i18n.config';

/**
 * Interface para as configurações da extensão Seryon
 */
export interface SeryonSettings {
  language: SupportedLanguage;
  extractionMode: 'incremental' | 'batch';
  scrollDelay: number; // 1000-5000ms, step 500
}

/**
 * Configurações padrão
 */
const DEFAULT_SETTINGS: SeryonSettings = {
  language: 'en',
  extractionMode: 'incremental',
  scrollDelay: 1500
};

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  /**
   * Signal com as configurações atuais
   */
  readonly settings = signal<SeryonSettings>(DEFAULT_SETTINGS);

  /**
   * Signal para indicar se há alterações não salvas
   */
  readonly hasUnsavedChanges = signal<boolean>(false);

  /**
   * Configurações salvas (para comparação)
   */
  private savedSettings: SeryonSettings = DEFAULT_SETTINGS;

  constructor() {
    this.loadSettings();
  }

  /**
   * Carrega configurações do chrome.storage.sync
   */
  async loadSettings(): Promise<void> {
    try {
      const result = await chrome.storage.sync.get(['language', 'extractionMode', 'scrollDelay']);

      const loadedSettings: SeryonSettings = {
        language: result['language'] || DEFAULT_SETTINGS.language,
        extractionMode: result['extractionMode'] || DEFAULT_SETTINGS.extractionMode,
        scrollDelay: result['scrollDelay'] || DEFAULT_SETTINGS.scrollDelay
      };

      this.settings.set(loadedSettings);
      this.savedSettings = { ...loadedSettings };
      this.hasUnsavedChanges.set(false);

      console.log('[SettingsService] Settings loaded:', loadedSettings);
    } catch (error) {
      console.error('[SettingsService] Failed to load settings:', error);
      this.settings.set(DEFAULT_SETTINGS);
      this.savedSettings = { ...DEFAULT_SETTINGS };
    }
  }

  /**
   * Salva configurações no chrome.storage.sync
   * @param settings - Configurações parciais ou completas para salvar
   */
  async saveSettings(settings: Partial<SeryonSettings>): Promise<void> {
    try {
      const updatedSettings: SeryonSettings = {
        ...this.settings(),
        ...settings
      };

      await chrome.storage.sync.set({
        language: updatedSettings.language,
        extractionMode: updatedSettings.extractionMode,
        scrollDelay: updatedSettings.scrollDelay
      });

      this.settings.set(updatedSettings);
      this.savedSettings = { ...updatedSettings };
      this.hasUnsavedChanges.set(false);

      console.log('[SettingsService] Settings saved:', updatedSettings);
    } catch (error) {
      console.error('[SettingsService] Failed to save settings:', error);
      throw error;
    }
  }

  /**
   * Atualiza configurações localmente (sem salvar)
   * @param settings - Configurações parciais para atualizar
   */
  updateSettings(settings: Partial<SeryonSettings>): void {
    const updatedSettings: SeryonSettings = {
      ...this.settings(),
      ...settings
    };

    this.settings.set(updatedSettings);
    this.checkForChanges();
  }

  /**
   * Verifica se há alterações não salvas
   */
  private checkForChanges(): void {
    const current = this.settings();
    const saved = this.savedSettings;

    const hasChanges = (
      current.language !== saved.language ||
      current.extractionMode !== saved.extractionMode ||
      current.scrollDelay !== saved.scrollDelay
    );

    this.hasUnsavedChanges.set(hasChanges);
  }

  /**
   * Reverte para as configurações salvas
   */
  revertToSaved(): void {
    this.settings.set({ ...this.savedSettings });
    this.hasUnsavedChanges.set(false);
  }

  /**
   * Reseta para configurações padrão
   */
  async resetToDefaults(): Promise<void> {
    await this.saveSettings(DEFAULT_SETTINGS);
  }

  /**
   * Obtém opções de scroll delay (1000-5000ms, step 500)
   */
  getScrollDelayOptions(): number[] {
    const options: number[] = [];
    for (let value = 1000; value <= 5000; value += 500) {
      options.push(value);
    }
    return options;
  }
}

