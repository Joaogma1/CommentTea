/**
 * OverlayController - Seryon Extension
 *
 * Controlador principal do overlay (Facade pattern).
 * Orquestra componentes, servicos e comunicacao.
 *
 * @module overlay/OverlayController
 */

import { OverlayStateManager } from './services/OverlayStateManager.js';
import { OverlayThemeService } from './services/OverlayThemeService.js';
import { OverlayI18nService } from './services/OverlayI18nService.js';
import { BottomBar } from './components/BottomBar.js';
import { Drawer } from './components/Drawer.js';
import { AllCommentsView } from './views/AllCommentsView.js';
import { SettingsView } from './views/SettingsView.js';
import { CategoriesView } from './views/CategoriesView.js';
import { ToneView } from './views/ToneView.js';
import { AudienceView } from './views/AudienceView.js';
import { GeminiService } from '../../services/ai/GeminiService.js';

/**
 * @class OverlayController
 * @description Controlador principal do overlay. Segue o padrao Facade
 * para orquestrar todos os componentes e servicos do overlay.
 */
export class OverlayController {
  /**
   * @constructor
   * @param {Object} extractionService - Referencia ao CommentExtractionService
   * @param {Object} storage - Referencia ao LocalStorageAdapter
   */
  constructor(extractionService, storage) {
    /**
     * @public
     * @type {Object}
     * @description Servico de extracao de comentarios
     */
    this.extractionService = extractionService;

    /**
     * @public
     * @type {Object}
     * @description Adaptador de storage
     */
    this.storage = storage;

    /**
     * @public
     * @type {OverlayStateManager}
     * @description Gerenciador de estado do overlay
     */
    this.stateManager = new OverlayStateManager();

    /**
     * @public
     * @type {OverlayThemeService}
     * @description Servico de tema
     */
    this.themeService = new OverlayThemeService();

    /**
     * @public
     * @type {OverlayI18nService}
     * @description Servico de internacionalizacao
     */
    this.i18nService = new OverlayI18nService();

    /**
     * @public
     * @type {GeminiService}
     * @description Servico de AI para analise de comentarios
     */
    this.geminiService = new GeminiService();

    /**
     * @public
     * @type {HTMLElement|null}
     * @description Container principal do overlay
     */
    this.container = null;

    /**
     * @private
     * @type {BottomBar|null}
     * @description Componente da barra inferior
     */
    this.bottomBar = null;

    /**
     * @private
     * @type {Drawer|null}
     * @description Componente do drawer
     */
    this.drawer = null;

    /**
     * @private
     * @type {boolean}
     * @description Se o overlay foi inicializado
     */
    this.isInitialized = false;

    /**
     * @private
     * @type {MutationObserver|null}
     * @description Observer para navegacao SPA
     */
    this.navigationObserver = null;

    /**
     * @private
     * @type {string}
     * @description URL atual para detectar navegacao
     */
    this.currentUrl = window.location.href;
  }

  /**
   * Inicializa o overlay completo
   * @returns {Promise<void>}
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('[Seryon Overlay] Already initialized');
      return;
    }

    console.log('[Seryon Overlay] Initializing...');

    try {
      // 1. Inicializa servicos
      await this.stateManager.initialize();
      await this.i18nService.initialize();

      // 2. Cria container principal
      this.createContainer();

      // 3. Injeta estilos e aplica tema
      await this.themeService.injectStyles();
      await this.themeService.initialize(this.container);

      // 4. Inicializa componentes
      this.bottomBar = new BottomBar(this);
      this.drawer = new Drawer(this);

      // 5. Registra views
      this.registerViews();

      // 6. Verifica extracao existente para o video atual
      await this.checkExistingExtraction();

      // 7. Configura listener para navegacao SPA
      this.setupNavigationObserver();

      // 8. Configura listener para mensagens de extracao
      this.setupExtractionListener();

      this.isInitialized = true;
      console.log('[Seryon Overlay] Initialization complete!');

    } catch (error) {
      console.error('[Seryon Overlay] Initialization failed:', error);
      this.cleanup();
      throw error;
    }
  }

  /**
   * Cria container principal do overlay
   * @private
   */
  createContainer() {
    // Remove container existente se houver
    const existing = document.getElementById('seryon-overlay-container');
    if (existing) {
      existing.remove();
    }

    // Cria novo container
    this.container = document.createElement('div');
    this.container.id = 'seryon-overlay-container';
    this.container.className = 'seryon-overlay';
    this.container.setAttribute('data-theme', 'lemonade-dark'); // Default

    // Suporte a RTL
    if (this.i18nService.isRTL()) {
      this.container.setAttribute('dir', 'rtl');
    }

    // Adiciona ao body
    document.body.appendChild(this.container);
  }

  /**
   * Registra todas as views no drawer
   * @private
   */
  registerViews() {
    // View principal de comentarios
    const allCommentsView = new AllCommentsView(this);
    this.drawer.registerView('all', allCommentsView);

    // Views de analytics com AI
    const categoriesView = new CategoriesView(this);
    this.drawer.registerView('categories', categoriesView);

    const toneView = new ToneView(this);
    this.drawer.registerView('tone', toneView);

    const audienceView = new AudienceView(this);
    this.drawer.registerView('audience', audienceView);

    // View de configuracoes
    const settingsView = new SettingsView(this);
    this.drawer.registerView('settings', settingsView);

    // Ativa view inicial
    const state = this.stateManager.getState();
    this.drawer.activateView(state.activeView || 'all');
  }

  /**
   * Verifica se existe extracao para o video atual
   * @private
   */
  async checkExistingExtraction() {
    const videoId = this.extractVideoId();
    if (!videoId) {
      console.log('[Seryon Overlay] Not on a video page');
      return;
    }

    try {
      const history = await this.storage.getExtractionsByVideo(videoId);

      if (history && history.length > 0) {
        // Usa a extracao mais recente
        const latestExtraction = history[0];
        console.log('[Seryon Overlay] Found existing extraction:', latestExtraction.storageKey);

        this.stateManager.setExtractionResult(latestExtraction.toJSON ? latestExtraction.toJSON() : latestExtraction);
      } else {
        console.log('[Seryon Overlay] No existing extraction for this video');
        this.stateManager.clearExtraction();
      }
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to check extraction history:', error);
    }
  }

  /**
   * Extrai o ID do video do YouTube da URL atual
   * @returns {string|null}
   */
  extractVideoId() {
    const url = new URL(window.location.href);

    if (url.pathname === '/watch') {
      return url.searchParams.get('v');
    }

    // Formato shorts
    const shortsMatch = url.pathname.match(/\/shorts\/([^/?]+)/);
    if (shortsMatch) {
      return shortsMatch[1];
    }

    return null;
  }

  /**
   * Configura observer para navegacao SPA do YouTube
   * @private
   */
  setupNavigationObserver() {
    let lastUrl = window.location.href;

    this.navigationObserver = new MutationObserver(() => {
      const currentUrl = window.location.href;

      if (currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        console.log('[Seryon Overlay] Navigation detected:', currentUrl);
        this.handleNavigation();
      }
    });

    this.navigationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /**
   * Lida com navegacao para nova pagina
   * @private
   */
  async handleNavigation() {
    const videoId = this.extractVideoId();

    if (videoId) {
      // Estamos em uma pagina de video
      console.log('[Seryon Overlay] Video page detected:', videoId);

      // Fecha drawer ao navegar
      this.stateManager.close();

      // Clear old extraction and AI insights immediately to prevent wrong video comments showing
      this.stateManager.clearExtraction();
      this.stateManager.clearAIInsights();

      // Verifica extracao existente para o novo video
      await this.checkExistingExtraction();

      // Mostra overlay
      this.show();
    } else {
      // Nao estamos em uma pagina de video
      console.log('[Seryon Overlay] Not a video page, hiding overlay');
      this.hide();
    }
  }

  /**
   * Configura listener para conclusao de extracao
   * @private
   */
  setupExtractionListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'extraction_complete' || message.type === 'service_progress') {
        if (message.type === 'extraction_complete' && message.result) {
          this.stateManager.setExtractionResult(message.result);
        }

        if (message.type === 'service_progress') {
          // Atualiza status de extracao
          if (message.progress < 100) {
            this.stateManager.setExtracting(true);
          } else {
            // Recarrega extracao quando completa
            this.checkExistingExtraction();
          }
        }
      }
    });
  }

  /**
   * Inicia uma nova extracao
   * @returns {Promise<void>}
   */
  async startExtraction() {
    if (this.stateManager.getState().isExtracting) {
      console.log('[Seryon Overlay] Extraction already in progress');
      return;
    }

    console.log('[Seryon Overlay] Starting extraction...');
    this.stateManager.setExtracting(true);

    try {
      // Usa o servico de extracao diretamente (estamos no mesmo contexto)
      const result = await this.extractionService.extractComments('incremental');

      console.log('[Seryon Overlay] Extraction complete:', result);
      this.stateManager.setExtractionResult(result.toJSON ? result.toJSON() : result);

      // Abre drawer para mostrar resultados
      this.stateManager.open();
      this.stateManager.setActiveView('all');

    } catch (error) {
      console.error('[Seryon Overlay] Extraction failed:', error);
      this.stateManager.setExtracting(false);
    }
  }

  /**
   * Mostra o overlay
   */
  show() {
    if (this.container) {
      this.container.style.display = '';
    }
  }

  /**
   * Esconde o overlay
   */
  hide() {
    if (this.container) {
      this.container.style.display = 'none';
    }
    this.stateManager.close();
  }

  /**
   * Toggle visibilidade do drawer
   */
  toggle() {
    this.stateManager.toggleOpen();
  }

  /**
   * Limpa recursos e remove overlay
   */
  cleanup() {
    // Desconecta observer
    if (this.navigationObserver) {
      this.navigationObserver.disconnect();
      this.navigationObserver = null;
    }

    // Destroi componentes
    this.bottomBar?.destroy();
    this.drawer?.destroy();

    // Destroi servicos
    this.stateManager?.destroy();
    this.themeService?.destroy();
    this.i18nService?.destroy();

    // Remove container
    if (this.container) {
      this.container.remove();
      this.container = null;
    }

    this.isInitialized = false;
  }

  /**
   * Destroi completamente o overlay
   */
  destroy() {
    console.log('[Seryon Overlay] Destroying...');
    this.cleanup();
  }
}
