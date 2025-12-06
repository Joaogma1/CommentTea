/**
 * Settings Service - Seryon Options Page
 * Serviço centralizado para gerenciamento de configurações da extensão
 */

import {Injectable, signal} from '@angular/core';
import {SupportedLanguage} from '../../../shared/i18n/i18n.config';

/**
 * Chaves de armazenamento
 * Devem ser consistentes com outros serviços
 */
const LANGUAGE_STORAGE_KEY = 'user_language_preference';
const GEMINI_SETTINGS_KEY = 'gemini_settings';

/**
 * Modelos disponíveis do Gemini
 */
export type GeminiModel = 'gemini-2.5-flash' | 'gemini-2.0-flash';

/**
 * Interface para configurações do Gemini AI
 */
export interface GeminiSettings {
  /** Chave API criptografada (nunca armazena em texto plano) */
  encryptedApiKey: string | null;
  /** Se o Gemini AI está habilitado */
  enabled: boolean;
  /** Modelo selecionado */
  model: GeminiModel;
  /** Se o usuário consentiu com o envio de dados para a API */
  privacyConsent: boolean;
  /** Timestamp da última validação bem-sucedida da chave */
  lastValidated: string | null;
}

/**
 * Interface para as configurações da extensão Seryon
 */
export interface SeryonSettings {
  language: SupportedLanguage;
  gemini: GeminiSettings;
}

/**
 * Configurações padrão do Gemini
 */
const DEFAULT_GEMINI_SETTINGS: GeminiSettings = {
  encryptedApiKey: null,
  enabled: false,
  model: 'gemini-2.5-flash',
  privacyConsent: false,
  lastValidated: null
};

/**
 * Configurações padrão
 */
const DEFAULT_SETTINGS: SeryonSettings = {
  language: 'en',
  gemini: DEFAULT_GEMINI_SETTINGS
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
      const result = await chrome.storage.sync.get([LANGUAGE_STORAGE_KEY, GEMINI_SETTINGS_KEY]);

      const geminiSettings: GeminiSettings = result[GEMINI_SETTINGS_KEY]
        ? { ...DEFAULT_GEMINI_SETTINGS, ...result[GEMINI_SETTINGS_KEY] }
        : DEFAULT_GEMINI_SETTINGS;

      const loadedSettings: SeryonSettings = {
        language: result[LANGUAGE_STORAGE_KEY] || DEFAULT_SETTINGS.language,
        gemini: geminiSettings
      };

      this.settings.set(loadedSettings);
      this.savedSettings = this.deepClone(loadedSettings);
      this.hasUnsavedChanges.set(false);

      console.log('[SettingsService] Settings loaded:', loadedSettings);
    } catch (error) {
      console.error('[SettingsService] Failed to load settings:', error);
      this.settings.set(DEFAULT_SETTINGS);
      this.savedSettings = this.deepClone(DEFAULT_SETTINGS);
    }
  }

  /**
   * Salva configurações no chrome.storage.sync
   * @param settings - Configurações parciais ou completas para salvar
   */
  async saveSettings(settings: Partial<SeryonSettings>): Promise<void> {
    try {
      const current = this.settings();
      const updatedSettings: SeryonSettings = {
        ...current,
        ...settings,
        gemini: settings.gemini
          ? { ...current.gemini, ...settings.gemini }
          : current.gemini
      };

      await chrome.storage.sync.set({
        [LANGUAGE_STORAGE_KEY]: updatedSettings.language,
        [GEMINI_SETTINGS_KEY]: updatedSettings.gemini
      });

      this.settings.set(updatedSettings);
      this.savedSettings = this.deepClone(updatedSettings);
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

    const hasLanguageChanges = current.language !== saved.language;
    const hasGeminiChanges =
      current.gemini.enabled !== saved.gemini.enabled ||
      current.gemini.model !== saved.gemini.model ||
      current.gemini.privacyConsent !== saved.gemini.privacyConsent ||
      current.gemini.encryptedApiKey !== saved.gemini.encryptedApiKey;

    this.hasUnsavedChanges.set(hasLanguageChanges || hasGeminiChanges);
  }

  /**
   * Reverte para as configurações salvas
   */
  revertToSaved(): void {
    this.settings.set(this.deepClone(this.savedSettings));
    this.hasUnsavedChanges.set(false);
  }

  /**
   * Reseta para configurações padrão
   */
  async resetToDefaults(): Promise<void> {
    await this.saveSettings(DEFAULT_SETTINGS);
  }

  /**
   * Verifica se há uma chave API configurada
   */
  hasApiKey(): boolean {
    return this.settings().gemini.encryptedApiKey !== null;
  }

  /**
   * Remove a chave API
   */
  async removeApiKey(): Promise<void> {
    await this.saveSettings({
      gemini: {
        ...this.settings().gemini,
        encryptedApiKey: null,
        enabled: false,
        lastValidated: null
      }
    });
  }

  /**
   * Clona profundamente um objeto
   * @param obj - Objeto a ser clonado
   */
  private deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }
}
