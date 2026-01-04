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
const SCROLL_DELAY_STORAGE_KEY = 'scroll_delay';
const EXTRACTION_METHOD_KEY = 'extraction_method';
const YOUTUBE_API_SETTINGS_KEY = 'youtube_api_settings';

/**
 * Modelos disponíveis do Gemini
 */
export type GeminiModel = 'gemini-3-pro' | 'gemini-2.5-flash' | 'gemini-2.0-flash';

/**
 * Métodos de extração disponíveis
 * Note: DOM scraping has been removed; only API extraction is supported
 */
export type ExtractionMethod = 'api';

/**
 * Interface para configurações da YouTube Data API
 */
export interface YouTubeAPISettings {
  /** Chave API criptografada (nunca armazena em texto plano) */
  encryptedApiKey: string | null;
  /** Timestamp da última validação bem-sucedida da chave */
  lastValidated: string | null;
}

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
  /** Peace Mode - mostrar apenas comentários positivos */
  peaceMode: boolean;
  /** Tocar som quando analise AI terminar */
  notificationSoundEnabled: boolean;
}

/**
 * Interface para as configurações da extensão Seryon
 */
export interface SeryonSettings {
  language: SupportedLanguage;
  gemini: GeminiSettings;
  scrollDelay: number; // in milliseconds
  extractionMethod: ExtractionMethod;
  youtubeApi: YouTubeAPISettings;
}

/**
 * Configurações padrão do Gemini
 */
const DEFAULT_GEMINI_SETTINGS: GeminiSettings = {
  encryptedApiKey: null,
  enabled: false,
  model: 'gemini-3-pro',
  privacyConsent: false,
  lastValidated: null,
  peaceMode: false,
  notificationSoundEnabled: true
};

/**
 * Configurações padrão da YouTube Data API
 */
const DEFAULT_YOUTUBE_API_SETTINGS: YouTubeAPISettings = {
  encryptedApiKey: null,
  lastValidated: null
};

/**
 * Configurações padrão
 */
const DEFAULT_SETTINGS: SeryonSettings = {
  language: 'en',
  gemini: DEFAULT_GEMINI_SETTINGS,
  scrollDelay: 500, // Kept for backwards compatibility
  extractionMethod: 'api',
  youtubeApi: DEFAULT_YOUTUBE_API_SETTINGS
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
      const result = await chrome.storage.sync.get([
        LANGUAGE_STORAGE_KEY,
        GEMINI_SETTINGS_KEY,
        SCROLL_DELAY_STORAGE_KEY,
        EXTRACTION_METHOD_KEY,
        YOUTUBE_API_SETTINGS_KEY
      ]);

      const geminiSettings: GeminiSettings = result[GEMINI_SETTINGS_KEY]
        ? { ...DEFAULT_GEMINI_SETTINGS, ...result[GEMINI_SETTINGS_KEY] }
        : DEFAULT_GEMINI_SETTINGS;

      const youtubeApiSettings: YouTubeAPISettings = result[YOUTUBE_API_SETTINGS_KEY]
        ? { ...DEFAULT_YOUTUBE_API_SETTINGS, ...result[YOUTUBE_API_SETTINGS_KEY] }
        : DEFAULT_YOUTUBE_API_SETTINGS;

      const loadedSettings: SeryonSettings = {
        language: result[LANGUAGE_STORAGE_KEY] || DEFAULT_SETTINGS.language,
        gemini: geminiSettings,
        scrollDelay: result[SCROLL_DELAY_STORAGE_KEY] ?? DEFAULT_SETTINGS.scrollDelay,
        extractionMethod: result[EXTRACTION_METHOD_KEY] || DEFAULT_SETTINGS.extractionMethod,
        youtubeApi: youtubeApiSettings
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
          : current.gemini,
        youtubeApi: settings.youtubeApi
          ? { ...current.youtubeApi, ...settings.youtubeApi }
          : current.youtubeApi,
        scrollDelay: settings.scrollDelay ?? current.scrollDelay,
        extractionMethod: settings.extractionMethod ?? current.extractionMethod
      };

      await chrome.storage.sync.set({
        [LANGUAGE_STORAGE_KEY]: updatedSettings.language,
        [GEMINI_SETTINGS_KEY]: updatedSettings.gemini,
        [SCROLL_DELAY_STORAGE_KEY]: updatedSettings.scrollDelay,
        [EXTRACTION_METHOD_KEY]: updatedSettings.extractionMethod,
        [YOUTUBE_API_SETTINGS_KEY]: updatedSettings.youtubeApi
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
      current.gemini.encryptedApiKey !== saved.gemini.encryptedApiKey ||
      current.gemini.peaceMode !== saved.gemini.peaceMode ||
      current.gemini.notificationSoundEnabled !== saved.gemini.notificationSoundEnabled;
    const hasScrollDelayChanges = current.scrollDelay !== saved.scrollDelay;
    const hasExtractionMethodChanges = current.extractionMethod !== saved.extractionMethod;
    const hasYoutubeApiChanges =
      current.youtubeApi.encryptedApiKey !== saved.youtubeApi.encryptedApiKey;

    this.hasUnsavedChanges.set(
      hasLanguageChanges ||
      hasGeminiChanges ||
      hasScrollDelayChanges ||
      hasExtractionMethodChanges ||
      hasYoutubeApiChanges
    );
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
   * Remove a chave API do Gemini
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
   * Verifica se há uma chave API do YouTube configurada
   */
  hasYoutubeApiKey(): boolean {
    return this.settings().youtubeApi.encryptedApiKey !== null;
  }

  /**
   * Remove a chave API do YouTube
   */
  async removeYoutubeApiKey(): Promise<void> {
    await this.saveSettings({
      youtubeApi: {
        ...this.settings().youtubeApi,
        encryptedApiKey: null,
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
