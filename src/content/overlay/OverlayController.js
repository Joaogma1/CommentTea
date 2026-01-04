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
import { YouTubeAPIExtractor } from '../../services/extractors/YouTubeAPIExtractor.js';
import { YouTubeInteractionService } from '../../services/youtube/YouTubeInteractionService.js';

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
     * @type {YouTubeInteractionService}
     * @description Servico para interacoes com YouTube (reply, like)
     */
    this.interactionService = new YouTubeInteractionService();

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

        // Tambem carrega AI insights cacheados para este video
        await this.loadCachedAIInsights(videoId);
      } else {
        console.log('[Seryon Overlay] No existing extraction for this video');
        this.stateManager.clearExtraction();
      }
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to check extraction history:', error);
    }
  }

  /**
   * Carrega AI insights cacheados para um video
   * @private
   * @param {string} videoId - ID do video
   */
  async loadCachedAIInsights(videoId) {
    try {
      const cachedInsights = await this.geminiService.loadInsights(videoId);

      if (cachedInsights && cachedInsights.status === 'success') {
        console.log('[Seryon Overlay] Found cached AI insights for video:', videoId);

        // Define insights no estado
        this.stateManager.setAIInsights(cachedInsights);

        // Enriquece comentarios com metadados AI (categories, isHarmful, suggestedResponse)
        if (cachedInsights.commentsMeta && cachedInsights.commentsMeta.length > 0) {
          this.enrichCommentsWithAIMetadata(cachedInsights);
        }
      } else {
        console.log('[Seryon Overlay] No cached AI insights for video:', videoId);
      }
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to load cached AI insights:', error);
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
      // Handle extraction progress updates
      if (message.type === 'extraction_progress') {
        // Progress is 0-1, convert to 0-100
        const progressPercent = Math.round((message.progress || 0) * 100);
        this.stateManager.setExtracting(true);
        this.stateManager.setExtractionProgress(progressPercent, message.message || '');
      }

      // Handle extraction complete
      if (message.type === 'extraction_complete') {
        if (message.result) {
          this.stateManager.setExtractionResult(message.result);
        } else {
          this.stateManager.setExtracting(false);
        }
      }

      // Handle service progress (legacy)
      if (message.type === 'service_progress') {
        if (message.progress < 100) {
          this.stateManager.setExtracting(true);
        } else {
          this.checkExistingExtraction();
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
      // Load YouTube API settings
      let youtubeApiSettings = null;

      try {
        const result = await chrome.storage.sync.get(['youtube_api_settings']);
        youtubeApiSettings = result.youtube_api_settings;
      } catch (error) {
        console.warn('[Seryon Overlay] Failed to load YouTube API settings from storage:', error);
      }

      // Check if API key is configured (required for extraction)
      if (!youtubeApiSettings?.encryptedApiKey) {
        console.error('[Seryon Overlay] No YouTube API key configured');
        this.stateManager.setExtracting(false);
        // Could show an error message here
        return;
      }

      // Decrypt the API key
      const apiKey = await this.decryptApiKey(youtubeApiSettings.encryptedApiKey);
      if (!apiKey) {
        console.error('[Seryon Overlay] Failed to decrypt API key');
        this.stateManager.setExtracting(false);
        return;
      }

      // Create API extractor and run extraction
      const apiExtractor = new YouTubeAPIExtractor(apiKey);
      const result = await apiExtractor.extract({});

      // Save result to storage
      await this.extractionService.saveExtractionResult(result);

      // Broadcast extraction_complete
      try {
        chrome.runtime.sendMessage({
          type: 'extraction_complete',
          result: result.toJSON()
        });
      } catch (broadcastError) {
        console.debug('[Seryon Overlay] Could not broadcast extraction complete:', broadcastError.message);
      }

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
   * Decrypts an encrypted API key using Web Crypto API
   * @private
   * @param {string} encryptedKey - Base64 encoded encrypted key (IV + ciphertext)
   * @returns {Promise<string|null>} Decrypted API key or null if failed
   */
  async decryptApiKey(encryptedKey) {
    if (!encryptedKey) {
      return null;
    }

    try {
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      // Decode from base64
      const combined = Uint8Array.from(atob(encryptedKey), c => c.charCodeAt(0));

      // Extract IV (first 12 bytes) and ciphertext (rest)
      const iv = combined.slice(0, 12);
      const ciphertext = combined.slice(12);

      // Derive key from extension ID using PBKDF2
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        'PBKDF2',
        false,
        ['deriveKey']
      );

      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode('seryon-youtube-api-salt-v1'),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      );

      // Decrypt
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        derivedKey,
        ciphertext
      );

      return decoder.decode(decrypted);
    } catch (error) {
      console.error('[Seryon Overlay] Failed to decrypt API key:', error);
      return null;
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
   * Enriches comments in extraction result with AI metadata (categories, isHarmful, suggestedResponse)
   * Call this after AI analysis completes to apply per-comment metadata.
   * @param {Object} aiInsights - The AI insights containing commentsMeta
   */
  enrichCommentsWithAIMetadata(aiInsights) {
    if (!aiInsights || !aiInsights.commentsMeta) {
      console.log('[Seryon Overlay] No commentsMeta to enrich comments with');
      return;
    }

    const state = this.stateManager.getState();
    if (!state.extractionResult || !state.extractionResult.comments) {
      console.log('[Seryon Overlay] No extraction result to enrich');
      return;
    }

    const commentsMeta = aiInsights.commentsMeta;
    const analyzedComments = aiInsights.analyzedComments || [];
    const topics = aiInsights.topics || [];
    const comments = state.extractionResult.comments;

    console.log(`[Seryon Overlay] Enriching ${comments.length} comments with AI metadata`);

    // Build a map of comment id -> metadata from commentsMeta
    const metadataMap = new Map();

    for (const meta of commentsMeta) {
      // Get the analyzed comment at this index
      const analyzedComment = analyzedComments[meta.idx];
      if (analyzedComment && analyzedComment.id) {
        metadataMap.set(analyzedComment.id, {
          categories: meta.categories || [],
          sentiment: meta.sentiment || 'neutral',
          isHarmful: meta.isHarmful || false,
          suggestedResponse: meta.suggestedResponse || null
        });
      }
    }

    // Fallback: Mark comments in negative topics as harmful if not already set
    const negativeCommentIds = new Set();
    for (const topic of topics) {
      if (topic.sentiment === 'negative' && Array.isArray(topic.comment_ids)) {
        for (const idx of topic.comment_ids) {
          const analyzedComment = analyzedComments[idx];
          if (analyzedComment?.id) {
            negativeCommentIds.add(analyzedComment.id);
          }
        }
      }
    }

    // Apply metadata to each comment
    let enrichedCount = 0;
    for (const comment of comments) {
      const metadata = metadataMap.get(comment.id);

      if (metadata) {
        comment.categories = metadata.categories;
        comment.sentiment = metadata.sentiment;
        comment.isHarmful = metadata.isHarmful;
        comment.suggestedResponse = metadata.suggestedResponse;
        enrichedCount++;
      } else if (negativeCommentIds.has(comment.id)) {
        // Fallback: mark as negative sentiment based on topic
        comment.sentiment = 'negative';
        comment.isHarmful = true;
      }
    }

    console.log(`[Seryon Overlay] Enriched ${enrichedCount} comments with AI metadata`);

    // Update the state with enriched extraction result
    this.stateManager.setState({
      extractionResult: { ...state.extractionResult }
    });
  }

  /**
   * Navigates to a specific comment on the YouTube page
   * @param {string} commentId - The comment ID to navigate to
   * @param {Object} [commentData] - Optional comment data containing parentId
   * @returns {Promise<{success: boolean, message: string}>}
   */
  async navigateToComment(commentId, commentData = null) {
    if (!commentId) {
      return { success: false, message: 'No comment ID provided' };
    }

    console.log('[Seryon Overlay] Navigating to comment:', commentId);

    try {
      // Get the YouTube extractor
      const extractor = this.extractionService.extractors?.find(e => e.canExtract && e.canExtract());

      if (!extractor || typeof extractor.scrollToComment !== 'function') {
        return { success: false, message: 'No compatible extractor available' };
      }

      // Get parent ID if this is a reply
      const parentId = commentData?.parentId || null;

      // Scroll to find the comment
      const result = await extractor.scrollToComment(commentId, {
        parentCommentId: parentId,
        maxScrolls: 100,
        scrollDelayMs: 800
      });

      if (result.found && result.element) {
        // Scroll the element into view
        result.element.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Visual highlight
        const originalOutline = result.element.style.outline;
        const originalTransition = result.element.style.transition;
        result.element.style.transition = 'outline 0.3s ease';
        result.element.style.outline = '3px solid var(--app-primary, #06b6d4)';

        // Remove highlight after 3 seconds
        setTimeout(() => {
          result.element.style.outline = originalOutline;
          result.element.style.transition = originalTransition;
        }, 3000);

        console.log('[Seryon Overlay] Successfully navigated to comment');
        return { success: true, message: 'Comment found' };
      } else {
        console.log('[Seryon Overlay] Comment not found on page');
        return { success: false, message: 'Comment not found on page' };
      }
    } catch (error) {
      console.error('[Seryon Overlay] Navigation failed:', error);
      return { success: false, message: error.message };
    }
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
