/**
 * Language Service - Seryon Chrome Extension
 * Serviço de gerenciamento de idiomas com detecção automática e persistência
 */

import { Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
    DEFAULT_LANGUAGE,
    LANGUAGE_NAMES,
    SUPPORTED_LANGUAGES,
    SupportedLanguage,
    isRTLLanguage,
    isSupportedLanguage
} from './i18n.config';

/**
 * Chave de armazenamento para a preferência de idioma
 */
const LANGUAGE_STORAGE_KEY = 'user_language_preference';

@Injectable({
  providedIn: 'root'
})
export class LanguageService {
  /**
   * Subject para rastrear mudanças de idioma
   */
  private currentLanguageSubject = new BehaviorSubject<SupportedLanguage>(DEFAULT_LANGUAGE);

  /**
   * Observable do idioma atual para componentes se inscreverem
   */
  public readonly currentLanguage$: Observable<SupportedLanguage> =
    this.currentLanguageSubject.asObservable();

  constructor(private translateService: TranslateService) {
    // Configura idiomas disponíveis no TranslateService
    this.translateService.addLangs([...SUPPORTED_LANGUAGES]);

    // Define idioma padrão (fallback)
    this.translateService.setDefaultLang(DEFAULT_LANGUAGE);
  }

  /**
   * Inicializa o idioma da aplicação
   * Ordem de prioridade:
   * 1. Preferência salva no chrome.storage
   * 2. Detecção do idioma do navegador
   * 3. Fallback para inglês (en)
   *
   * @returns Promise que resolve quando o idioma está carregado
   */
  async initializeLanguage(): Promise<void> {
    try {
      // Tenta carregar preferência salva
      const savedLanguage = await this.getLanguagePreference();

      if (savedLanguage) {
        console.log('[LanguageService] Loaded saved language:', savedLanguage);
        await this.loadLanguage(savedLanguage);
        return;
      }

      // Se não há preferência salva, detecta do navegador
      const detectedLanguage = this.detectBrowserLanguage();
      console.log('[LanguageService] Detected browser language:', detectedLanguage);

      // Carrega e salva o idioma detectado
      await this.loadLanguage(detectedLanguage);
      await this.saveLanguagePreference(detectedLanguage);

    } catch (error) {
      console.error('[LanguageService] Error initializing language:', error);
      // Em caso de erro, usa o idioma padrão
      await this.loadLanguage(DEFAULT_LANGUAGE);
    }
  }

  /**
   * Detecta o idioma do navegador e mapeia para um idioma suportado
   *
   * @returns Código do idioma suportado
   */
  detectBrowserLanguage(): SupportedLanguage {
    // Obtém idioma do navegador
    const browserLang = navigator.language || (navigator as any).userLanguage;

    if (!browserLang) {
      return DEFAULT_LANGUAGE;
    }

    // Extrai apenas o código do idioma (ex: 'en-US' -> 'en')
    const langCode = browserLang.split('-')[0].toLowerCase();

    // Verifica se é um idioma suportado
    if (isSupportedLanguage(langCode)) {
      return langCode;
    }

    // Mapeamento especial para variantes
    const languageMapping: Record<string, SupportedLanguage> = {
      'pt': 'pt', // Portuguese
      'en': 'en', // English
      'zh': 'zh', // Chinese
      'es': 'es', // Spanish
      'fr': 'fr', // French
      'ar': 'ar', // Arabic
      'hi': 'hi', // Hindi
      'bn': 'bn', // Bengali
      'ru': 'ru', // Russian
    };

    return languageMapping[langCode] || DEFAULT_LANGUAGE;
  }

  /**
   * Carrega e ativa um idioma específico
   *
   * @param lang - Código do idioma a ser carregado
   * @returns Promise que resolve quando o idioma está ativo
   */
  async loadLanguage(lang: SupportedLanguage): Promise<void> {
    return new Promise((resolve, reject) => {
      this.translateService.use(lang).subscribe({
        next: () => {
          this.currentLanguageSubject.next(lang);
          console.log('[LanguageService] Language loaded:', lang);
          resolve();
        },
        error: (error) => {
          console.error('[LanguageService] Error loading language:', error);
          reject(error);
        }
      });
    });
  }

  /**
   * Salva a preferência de idioma no chrome.storage.sync
   *
   * @param lang - Código do idioma a ser salvo
   * @returns Promise que resolve quando salvo
   */
  async saveLanguagePreference(lang: SupportedLanguage): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set({ [LANGUAGE_STORAGE_KEY]: lang }, () => {
          if (chrome.runtime.lastError) {
            console.error('[LanguageService] Error saving preference:', chrome.runtime.lastError);
            reject(chrome.runtime.lastError);
          } else {
            console.log('[LanguageService] Language preference saved:', lang);
            resolve();
          }
        });
      } else {
        // Fallback para localStorage se chrome.storage não estiver disponível
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
          console.log('[LanguageService] Language preference saved to localStorage:', lang);
          resolve();
        } catch (error) {
          console.error('[LanguageService] Error saving to localStorage:', error);
          reject(error);
        }
      }
    });
  }

  /**
   * Recupera a preferência de idioma do chrome.storage.sync
   *
   * @returns Promise com o código do idioma ou null se não houver preferência salva
   */
  async getLanguagePreference(): Promise<SupportedLanguage | null> {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.get([LANGUAGE_STORAGE_KEY], (result) => {
          if (chrome.runtime.lastError) {
            console.error('[LanguageService] Error getting preference:', chrome.runtime.lastError);
            resolve(null);
          } else {
            const lang = result[LANGUAGE_STORAGE_KEY];
            resolve(isSupportedLanguage(lang) ? lang : null);
          }
        });
      } else {
        // Fallback para localStorage se chrome.storage não estiver disponível
        try {
          const lang = localStorage.getItem(LANGUAGE_STORAGE_KEY);
          resolve(lang && isSupportedLanguage(lang) ? lang : null);
        } catch (error) {
          console.error('[LanguageService] Error reading from localStorage:', error);
          resolve(null);
        }
      }
    });
  }

  /**
   * Muda o idioma ativo e persiste a escolha
   *
   * @param lang - Código do idioma a ser ativado
   * @returns Promise que resolve quando o idioma está ativo e salvo
   */
  async changeLanguage(lang: SupportedLanguage): Promise<void> {
    await this.loadLanguage(lang);
    await this.saveLanguagePreference(lang);
  }

  /**
   * Obtém o idioma atualmente ativo
   *
   * @returns Código do idioma atual
   */
  getCurrentLanguage(): SupportedLanguage {
    return this.currentLanguageSubject.value;
  }

  /**
   * Obtém o nome de exibição de um idioma
   *
   * @param lang - Código do idioma
   * @returns Nome de exibição do idioma
   */
  getLanguageName(lang: SupportedLanguage): string {
    return LANGUAGE_NAMES[lang];
  }

  /**
   * Obtém a lista de todos os idiomas suportados
   *
   * @returns Array de códigos de idiomas suportados
   */
  getSupportedLanguages(): readonly SupportedLanguage[] {
    return SUPPORTED_LANGUAGES;
  }

  /**
   * Verifica se o idioma atual é RTL
   *
   * @returns true se o idioma atual é RTL
   */
  isCurrentLanguageRTL(): boolean {
    return isRTLLanguage(this.getCurrentLanguage());
  }

  /**
   * Observable que emite true quando o idioma atual é RTL
   */
  get isRTL$(): Observable<boolean> {
    return this.currentLanguage$.pipe(
      map(lang => isRTLLanguage(lang))
    );
  }
}
