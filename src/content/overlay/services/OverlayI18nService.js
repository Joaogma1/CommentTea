/**
 * OverlayI18nService - Seryon Extension
 *
 * Servico de internacionalizacao para componentes vanilla JS.
 * Carrega traducoes dos arquivos JSON e sincroniza com preferencia do usuario.
 *
 * @module overlay/services/OverlayI18nService
 */

/**
 * @constant {string[]} SUPPORTED_LANGUAGES
 * @description Lista de idiomas suportados
 */
const SUPPORTED_LANGUAGES = ['en', 'zh', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru'];

/**
 * @constant {string} DEFAULT_LANGUAGE
 * @description Idioma padrao (fallback)
 */
const DEFAULT_LANGUAGE = 'en';

/**
 * @class OverlayI18nService
 * @description Carrega e gerencia traducoes para componentes vanilla JS.
 * Sincroniza com preferencia de idioma do chrome.storage.
 */
export class OverlayI18nService {
  /**
   * @constructor
   */
  constructor() {
    /**
     * @private
     * @type {Object}
     * @description Objeto de traducoes carregadas
     */
    this.translations = {};

    /**
     * @private
     * @type {Object}
     * @description Traducoes de fallback (ingles)
     */
    this.fallbackTranslations = {};

    /**
     * @private
     * @type {string}
     * @description Idioma atual
     */
    this.currentLang = DEFAULT_LANGUAGE;

    /**
     * @private
     * @type {boolean}
     * @description Se o servico foi inicializado
     */
    this.isInitialized = false;

    /**
     * @private
     * @type {Set<Function>}
     * @description Listeners para mudancas de idioma
     */
    this.listeners = new Set();

    // Bind do metodo translate para uso como funcao
    this.t = this.translate.bind(this);
  }

  /**
   * Inicializa o servico carregando idioma preferido
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      // Carrega idioma preferido
      const result = await chrome.storage.sync.get(['user_language_preference']);
      this.currentLang = result.user_language_preference || this.detectBrowserLanguage();

      // Carrega traducoes do idioma atual
      await this.loadTranslations(this.currentLang);

      // Carrega fallback se nao for ingles
      if (this.currentLang !== DEFAULT_LANGUAGE) {
        await this.loadFallbackTranslations();
      }

      // Configura listener para mudancas de idioma
      this.setupLanguageListener();

      this.isInitialized = true;
      console.log('[Seryon Overlay] I18nService initialized with language:', this.currentLang);
    } catch (error) {
      console.error('[Seryon Overlay] Failed to initialize I18nService:', error);
      // Usa ingles como fallback
      this.currentLang = DEFAULT_LANGUAGE;
      await this.loadTranslations(DEFAULT_LANGUAGE);
      this.isInitialized = true;
    }
  }

  /**
   * Detecta idioma do navegador
   * @private
   * @returns {string} Codigo do idioma
   */
  detectBrowserLanguage() {
    const browserLang = navigator.language?.split('-')[0].toLowerCase();

    if (SUPPORTED_LANGUAGES.includes(browserLang)) {
      return browserLang;
    }

    return DEFAULT_LANGUAGE;
  }

  /**
   * Carrega arquivo JSON de traducao
   * @param {string} lang - Codigo do idioma
   * @returns {Promise<void>}
   */
  async loadTranslations(lang) {
    try {
      const url = chrome.runtime.getURL(`assets/i18n/${lang}.json`);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      this.translations = await response.json();
      console.log(`[Seryon Overlay] Loaded translations for: ${lang}`);
    } catch (error) {
      console.warn(`[Seryon Overlay] Failed to load translations for ${lang}:`, error);

      // Tenta carregar ingles como fallback
      if (lang !== DEFAULT_LANGUAGE) {
        await this.loadTranslations(DEFAULT_LANGUAGE);
        this.currentLang = DEFAULT_LANGUAGE;
      } else {
        this.translations = {};
      }
    }
  }

  /**
   * Carrega traducoes de fallback (ingles)
   * @private
   * @returns {Promise<void>}
   */
  async loadFallbackTranslations() {
    try {
      const url = chrome.runtime.getURL(`assets/i18n/${DEFAULT_LANGUAGE}.json`);
      const response = await fetch(url);

      if (response.ok) {
        this.fallbackTranslations = await response.json();
      }
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to load fallback translations:', error);
      this.fallbackTranslations = {};
    }
  }

  /**
   * Traduz uma chave com interpolacao de parametros
   * @param {string} key - Chave de traducao (ex: 'overlay.title')
   * @param {Object} params - Parametros para interpolacao
   * @returns {string} Texto traduzido ou a chave se nao encontrado
   */
  translate(key, params = {}) {
    if (!key) return '';

    // Busca valor na traducao atual
    let value = this.getNestedValue(this.translations, key);

    // Se nao encontrou, busca no fallback
    if (value === undefined && this.fallbackTranslations) {
      value = this.getNestedValue(this.fallbackTranslations, key);
    }

    // Se ainda nao encontrou, retorna a chave
    if (value === undefined) {
      console.warn(`[Seryon Overlay] Missing translation: ${key}`);
      return key;
    }

    // Interpola parametros {{param}}
    return this.interpolate(value, params);
  }

  /**
   * Obtem valor aninhado de um objeto usando notacao de ponto
   * @private
   * @param {Object} obj - Objeto fonte
   * @param {string} path - Caminho (ex: 'overlay.tabs.all')
   * @returns {*} Valor encontrado ou undefined
   */
  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;

    const keys = path.split('.');
    let current = obj;

    for (const key of keys) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[key];
    }

    return current;
  }

  /**
   * Interpola parametros na string
   * @private
   * @param {string} text - Texto com placeholders
   * @param {Object} params - Parametros para substituir
   * @returns {string} Texto interpolado
   */
  interpolate(text, params) {
    if (!params || Object.keys(params).length === 0) {
      return text;
    }

    return text.replace(/\{\{(\w+)\}\}/g, (match, paramName) => {
      const value = params[paramName];
      return value !== undefined ? String(value) : match;
    });
  }

  /**
   * Muda o idioma atual
   * @param {string} lang - Codigo do idioma
   * @returns {Promise<void>}
   */
  async changeLanguage(lang) {
    if (!SUPPORTED_LANGUAGES.includes(lang)) {
      console.warn(`[Seryon Overlay] Unsupported language: ${lang}`);
      return;
    }

    if (lang === this.currentLang) {
      return;
    }

    const previousLang = this.currentLang;
    this.currentLang = lang;

    await this.loadTranslations(lang);

    // Carrega fallback se necessario
    if (lang !== DEFAULT_LANGUAGE && Object.keys(this.fallbackTranslations).length === 0) {
      await this.loadFallbackTranslations();
    }

    // Salva preferencia
    try {
      await chrome.storage.sync.set({ user_language_preference: lang });
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to save language preference:', error);
    }

    // Notifica listeners
    this.notifyListeners(lang, previousLang);
  }

  /**
   * Retorna o idioma atual
   * @returns {string}
   */
  getCurrentLanguage() {
    return this.currentLang;
  }

  /**
   * Retorna lista de idiomas suportados
   * @returns {string[]}
   */
  getSupportedLanguages() {
    return [...SUPPORTED_LANGUAGES];
  }

  /**
   * Verifica se o idioma atual e RTL (right-to-left)
   * @returns {boolean}
   */
  isRTL() {
    return this.currentLang === 'ar';
  }

  /**
   * Registra listener para mudancas de idioma
   * @param {Function} callback - Funcao chamada quando idioma muda
   * @returns {Function} Funcao para remover listener
   */
  subscribe(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback must be a function');
    }

    this.listeners.add(callback);

    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Configura listener para mudancas no storage
   * @private
   */
  setupLanguageListener() {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'sync' && changes.user_language_preference) {
        const newLang = changes.user_language_preference.newValue;
        if (newLang && newLang !== this.currentLang) {
          this.changeLanguage(newLang);
        }
      }
    });
  }

  /**
   * Notifica listeners sobre mudanca de idioma
   * @private
   * @param {string} newLang - Novo idioma
   * @param {string} previousLang - Idioma anterior
   */
  notifyListeners(newLang, previousLang) {
    for (const listener of this.listeners) {
      try {
        listener(newLang, previousLang);
      } catch (error) {
        console.error('[Seryon Overlay] Language listener error:', error);
      }
    }
  }

  /**
   * Limpa listeners
   */
  destroy() {
    this.listeners.clear();
  }
}
