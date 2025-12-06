/**
 * OverlayThemeService - Seryon Extension
 *
 * Servico responsavel por injetar CSS do overlay no YouTube
 * e sincronizar com o tema escolhido pelo usuario.
 *
 * @module overlay/services/OverlayThemeService
 */

/**
 * @class OverlayThemeService
 * @description Sincroniza tema do overlay com preferencias do usuario.
 * Injeta CSS e aplica atributo data-theme no container do overlay.
 */
export class OverlayThemeService {
  /**
   * @constructor
   */
  constructor() {
    /**
     * @private
     * @type {HTMLElement|null}
     * @description Container do overlay onde o tema sera aplicado
     */
    this.containerElement = null;

    /**
     * @private
     * @type {'lemonade-dark'|'lemonade-light'}
     * @description Tema atual aplicado
     */
    this.currentTheme = 'lemonade-dark';

    /**
     * @private
     * @type {'system'|'light'|'dark'}
     * @description Preferencia do usuario
     */
    this.themePreference = 'system';

    /**
     * @private
     * @type {HTMLLinkElement|null}
     * @description Elemento link do CSS injetado
     */
    this.styleElement = null;

    /**
     * @private
     * @type {MediaQueryList|null}
     * @description Media query para detectar preferencia do sistema
     */
    this.systemMediaQuery = null;

    /**
     * @private
     * @type {Set<Function>}
     * @description Listeners para mudancas de tema
     */
    this.listeners = new Set();
  }

  /**
   * Inicializa o servico de tema
   * @param {HTMLElement} container - Container do overlay
   * @returns {Promise<void>}
   */
  async initialize(container) {
    this.containerElement = container;

    // Carrega e aplica tema
    await this.loadAndApplyTheme();

    // Configura listeners
    this.setupThemeListener();
    this.setupSystemThemeListener();

    console.log('[Seryon Overlay] ThemeService initialized with theme:', this.currentTheme);
  }

  /**
   * Injeta CSS do overlay na pagina do YouTube
   * @returns {Promise<void>}
   */
  async injectStyles() {
    // Evita duplicacao
    if (document.getElementById('seryon-overlay-styles')) {
      console.log('[Seryon Overlay] Styles already injected');
      return;
    }

    try {
      // Primeiro, injeta a fonte Material Icons
      await this.injectMaterialIconsFont();

      const cssUrl = chrome.runtime.getURL('content/overlay/styles/overlay.css');

      // Cria elemento link
      const link = document.createElement('link');
      link.id = 'seryon-overlay-styles';
      link.rel = 'stylesheet';
      link.type = 'text/css';
      link.href = cssUrl;

      // Adiciona ao head
      document.head.appendChild(link);
      this.styleElement = link;

      // Aguarda carregamento
      await new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = () => reject(new Error('Failed to load overlay CSS'));

        // Timeout de seguranca
        setTimeout(resolve, 2000);
      });

      console.log('[Seryon Overlay] Styles injected successfully');
    } catch (error) {
      console.error('[Seryon Overlay] Failed to inject styles:', error);
      throw error;
    }
  }

  /**
   * Injeta a fonte Material Icons dinamicamente
   * Necessario porque content scripts nao podem usar URLs estaticas chrome-extension:// em CSS
   * @private
   * @returns {Promise<void>}
   */
  async injectMaterialIconsFont() {
    // Evita duplicacao
    if (document.getElementById('seryon-material-icons-font')) {
      return;
    }

    try {
      const fontUrl = chrome.runtime.getURL('fonts/MaterialIcons-Regular.woff2');

      // Cria estilo com @font-face
      const style = document.createElement('style');
      style.id = 'seryon-material-icons-font';
      style.textContent = `
        @font-face {
          font-family: 'Material Icons';
          font-style: normal;
          font-weight: 400;
          font-display: block;
          src: url('${fontUrl}') format('woff2');
        }
      `;

      // Adiciona ao head antes de outros estilos
      document.head.insertBefore(style, document.head.firstChild);

      console.log('[Seryon Overlay] Material Icons font injected');
    } catch (error) {
      console.error('[Seryon Overlay] Failed to inject Material Icons font:', error);
      // Nao lanca erro para permitir fallback
    }
  }

  /**
   * Carrega preferencia de tema e aplica
   * @returns {Promise<void>}
   */
  async loadAndApplyTheme() {
    try {
      const result = await chrome.storage.sync.get(['seryon-theme']);
      this.themePreference = result['seryon-theme'] || 'system';
      this.applyThemePreference(this.themePreference);
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to load theme preference:', error);
      this.applyThemePreference('system');
    }
  }

  /**
   * Aplica preferencia de tema, resolvendo 'system' para tema real
   * @param {'system'|'light'|'dark'} preference
   */
  applyThemePreference(preference) {
    this.themePreference = preference;

    let resolvedTheme;

    if (preference === 'system') {
      // Detecta preferencia do sistema
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      resolvedTheme = prefersDark ? 'lemonade-dark' : 'lemonade-light';
    } else if (preference === 'light') {
      resolvedTheme = 'lemonade-light';
    } else {
      resolvedTheme = 'lemonade-dark';
    }

    this.applyTheme(resolvedTheme);
  }

  /**
   * Aplica tema especifico ao container
   * @param {'lemonade-dark'|'lemonade-light'} theme
   */
  applyTheme(theme) {
    if (this.currentTheme === theme && this.containerElement?.dataset.theme === theme) {
      return; // Ja aplicado
    }

    this.currentTheme = theme;

    if (this.containerElement) {
      this.containerElement.setAttribute('data-theme', theme);
    }

    // Notifica listeners
    this.notifyListeners(theme);

    console.log('[Seryon Overlay] Theme applied:', theme);
  }

  /**
   * Alterna entre temas (cycle: system -> light -> dark -> system)
   */
  cycleTheme() {
    const cycle = {
      'system': 'light',
      'light': 'dark',
      'dark': 'system'
    };

    const nextPreference = cycle[this.themePreference] || 'system';
    this.setTheme(nextPreference);
  }

  /**
   * Toggle simples entre dark e light
   */
  toggleTheme() {
    const isDark = this.currentTheme === 'lemonade-dark';
    this.setTheme(isDark ? 'light' : 'dark');
  }

  /**
   * Define e salva preferencia de tema
   * @param {'system'|'light'|'dark'} preference
   * @returns {Promise<void>}
   */
  async setTheme(preference) {
    this.applyThemePreference(preference);

    try {
      await chrome.storage.sync.set({ 'seryon-theme': preference });
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to save theme preference:', error);
    }
  }

  /**
   * Retorna o tema atual
   * @returns {'lemonade-dark'|'lemonade-light'}
   */
  getCurrentTheme() {
    return this.currentTheme;
  }

  /**
   * Verifica se o tema atual e dark
   * @returns {boolean}
   */
  isDarkTheme() {
    return this.currentTheme === 'lemonade-dark';
  }

  /**
   * Retorna icone apropriado para o tema atual
   * @returns {string} Nome do Material Icon
   */
  getCurrentThemeIcon() {
    if (this.themePreference === 'system') {
      return 'brightness_auto';
    }
    return this.isDarkTheme() ? 'dark_mode' : 'light_mode';
  }

  /**
   * Registra listener para mudancas de tema
   * @param {Function} callback - Funcao chamada quando tema muda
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
  setupThemeListener() {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'sync' && changes['seryon-theme']) {
        const newPreference = changes['seryon-theme'].newValue;
        this.applyThemePreference(newPreference);
      }
    });
  }

  /**
   * Configura listener para mudancas na preferencia do sistema
   * @private
   */
  setupSystemThemeListener() {
    this.systemMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = () => {
      if (this.themePreference === 'system') {
        const prefersDark = this.systemMediaQuery.matches;
        this.applyTheme(prefersDark ? 'lemonade-dark' : 'lemonade-light');
      }
    };

    // Usa addEventListener para compatibilidade
    if (this.systemMediaQuery.addEventListener) {
      this.systemMediaQuery.addEventListener('change', handleChange);
    } else {
      // Fallback para navegadores mais antigos
      this.systemMediaQuery.addListener(handleChange);
    }
  }

  /**
   * Notifica todos os listeners sobre mudanca de tema
   * @private
   * @param {string} theme - Novo tema
   */
  notifyListeners(theme) {
    for (const listener of this.listeners) {
      try {
        listener(theme, this.themePreference);
      } catch (error) {
        console.error('[Seryon Overlay] Theme listener error:', error);
      }
    }
  }

  /**
   * Remove estilos injetados e limpa listeners
   */
  destroy() {
    if (this.styleElement) {
      this.styleElement.remove();
      this.styleElement = null;
    }

    this.listeners.clear();
    this.containerElement = null;
  }
}
