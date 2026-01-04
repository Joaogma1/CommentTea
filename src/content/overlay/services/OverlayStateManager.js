/**
 * OverlayStateManager - Seryon Extension
 *
 * Gerenciador de estado do overlay usando Observer pattern.
 * Responsavel por manter o estado da UI e notificar componentes sobre mudancas.
 *
 * @module overlay/services/OverlayStateManager
 */

/**
 * @typedef {Object} OverlayState
 * @property {boolean} isOpen - Se o drawer esta aberto
 * @property {'bottom'|'right'|'left'} drawerPosition - Posicao do drawer
 * @property {'all'|'categories'|'tone'|'audience'|'settings'} activeView - View ativa
 * @property {string} searchQuery - Query de busca atual
 * @property {string|null} categoryFilter - Filtro de categoria ativo
 * @property {Object|null} extractionResult - Resultado da extracao atual
 * @property {boolean} hasExtraction - Se existe extracao para o video atual
 * @property {boolean} isExtracting - Se esta extraindo comentarios
 * @property {number} extractionProgress - Progresso da extracao (0-100)
 * @property {string} extractionMessage - Mensagem de progresso da extracao
 * @property {Object|null} aiInsights - Resultado da analise AI
 * @property {boolean} isAnalyzing - Se esta analisando com AI
 * @property {boolean} peaceMode - Mostrar apenas comentarios positivos
 * @property {'newest'|'oldest'|'likes'|'replies'} sortBy - Ordenacao de comentarios
 * @property {number} minLikes - Filtro minimo de likes
 * @property {number} minReplies - Filtro minimo de replies
 * @property {'all'|'today'|'week'|'month'|'year'} timeFilter - Filtro de tempo
 * @property {boolean} isAuthenticated - Usuario esta autenticado (Google ou anonimo)
 * @property {boolean} isAnonymous - Usuario esta em modo anonimo
 * @property {Object|null} authUser - Dados do usuario autenticado
 * @property {boolean} authLoading - Carregando estado de autenticacao
 */

/**
 * @class OverlayStateManager
 * @description Gerencia estado do overlay usando Observer pattern.
 * Armazena estado no chrome.storage.local para persistencia.
 */
export class OverlayStateManager {
  /**
   * @constructor
   */
  constructor() {
    /**
     * @private
     * @type {OverlayState}
     * @description Estado atual do overlay
     */
    this.state = {
      isOpen: false,
      drawerPosition: 'bottom',
      activeView: 'all',
      searchQuery: '',
      categoryFilter: null,
      extractionResult: null,
      hasExtraction: false,
      isExtracting: false,
      extractionProgress: 0,
      extractionMessage: '',
      aiInsights: null,
      isAnalyzing: false,
      peaceMode: false,
      isYouTubeAuthenticated: false,
      sortBy: 'newest',
      minLikes: 0,
      minReplies: 0,
      timeFilter: 'all',
      // Firebase Auth state
      isAuthenticated: false,
      isAnonymous: true,
      authUser: null,
      authLoading: true
    };

    /**
     * @private
     * @type {Set<Function>}
     * @description Conjunto de listeners registrados
     */
    this.listeners = new Set();

    /**
     * @private
     * @type {string}
     * @description Chave para persistencia no storage
     */
    this.STORAGE_KEY = 'seryon_overlay_state';
  }

  /**
   * Inicializa o state manager carregando estado persistido
   * @returns {Promise<void>}
   */
  async initialize() {
    await this.loadState();
    this.setupStorageListener();
    console.log('[Seryon Overlay] StateManager initialized with state:', this.state);
  }

  /**
   * Registra listener para mudancas de estado
   * @param {Function} callback - Funcao chamada quando estado muda
   * @returns {Function} Funcao para remover listener
   */
  subscribe(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback must be a function');
    }

    this.listeners.add(callback);

    // Retorna funcao de unsubscribe
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Obtem o estado atual
   * @returns {OverlayState}
   */
  getState() {
    return { ...this.state };
  }

  /**
   * Atualiza estado e notifica listeners
   * @param {Partial<OverlayState>} updates - Mudancas de estado
   */
  setState(updates) {
    const previousState = { ...this.state };
    this.state = { ...this.state, ...updates };

    // Persiste apenas propriedades de UI (nao dados de extracao)
    this.persistState();

    // Notifica listeners
    this.notifyListeners(previousState);
  }

  /**
   * Toggle estado de abertura do drawer
   */
  toggleOpen() {
    this.setState({ isOpen: !this.state.isOpen });
  }

  /**
   * Abre o drawer
   */
  open() {
    this.setState({ isOpen: true });
  }

  /**
   * Fecha o drawer
   */
  close() {
    this.setState({ isOpen: false });
  }

  /**
   * Alterna posicao do drawer entre bottom, right e left
   * Sequencia: bottom -> right -> left -> bottom
   */
  togglePosition() {
    const positions = ['bottom', 'right', 'left'];
    const currentIndex = positions.indexOf(this.state.drawerPosition);
    const newIndex = (currentIndex + 1) % positions.length;
    this.setState({ drawerPosition: positions[newIndex] });
  }

  /**
   * Define a view ativa
   * @param {'all'|'categories'|'tone'|'audience'} view
   */
  setActiveView(view) {
    const validViews = ['all', 'categories', 'tone', 'audience'];
    if (!validViews.includes(view)) {
      console.warn(`[Seryon Overlay] Invalid view: ${view}`);
      return;
    }
    this.setState({ activeView: view });
  }

  /**
   * Define query de busca
   * @param {string} query
   */
  setSearchQuery(query) {
    this.setState({ searchQuery: query });
  }

  /**
   * Define filtro de categoria
   * @param {string|null} category - Nome da categoria ou null para limpar
   */
  setCategoryFilter(category) {
    this.setState({ categoryFilter: category || null });
  }

  /**
   * Limpa todos os filtros (categoria e busca)
   */
  clearFilters() {
    this.setState({
      categoryFilter: null,
      searchQuery: ''
    });
  }

  /**
   * Define resultado da extracao
   * @param {Object|null} result
   */
  setExtractionResult(result) {
    this.setState({
      extractionResult: result,
      hasExtraction: result !== null,
      isExtracting: false
    });
  }

  /**
   * Define estado de extracao em progresso
   * @param {boolean} isExtracting
   */
  setExtracting(isExtracting) {
    this.setState({
      isExtracting,
      extractionProgress: isExtracting ? 0 : 0,
      extractionMessage: isExtracting ? '' : ''
    });
  }

  /**
   * Define progresso da extracao
   * @param {number} progress - Progresso entre 0 e 100
   * @param {string} message - Mensagem de progresso (chave i18n)
   */
  setExtractionProgress(progress, message = '') {
    this.setState({
      extractionProgress: progress,
      extractionMessage: message
    });
  }

  /**
   * Limpa o resultado de extracao
   */
  clearExtraction() {
    this.setState({
      extractionResult: null,
      hasExtraction: false,
      aiInsights: null
    });
  }

  /**
   * Define resultado da analise AI
   * @param {Object|null} insights - AIInsights object
   */
  setAIInsights(insights) {
    this.setState({
      aiInsights: insights,
      isAnalyzing: false
    });
  }

  /**
   * Define estado de analise em progresso
   * @param {boolean} isAnalyzing
   */
  setAnalyzing(isAnalyzing) {
    this.setState({ isAnalyzing });

    // Broadcast to popup so it can disable buttons during analysis
    this.broadcastAnalysisState(isAnalyzing);
  }

  /**
   * Envia estado de analise para popup via chrome.runtime
   * @private
   * @param {boolean} isAnalyzing
   */
  broadcastAnalysisState(isAnalyzing) {
    try {
      chrome.runtime.sendMessage({
        type: 'analysis_state_changed',
        isAnalyzing
      }).catch(() => {
        // Popup may not be open, ignore error
      });
    } catch (error) {
      // Content script context may not have popup listener
      console.debug('[Seryon Overlay] Could not broadcast analysis state:', error.message);
    }
  }

  /**
   * Limpa insights de AI
   */
  clearAIInsights() {
    this.setState({
      aiInsights: null,
      isAnalyzing: false
    });
  }

  /**
   * Define modo paz (oculta comentarios negativos)
   * @param {boolean} enabled
   */
  async setPeaceMode(enabled) {
    // Update local state
    this.setState({ peaceMode: enabled });

    // Persist to sync storage (gemini_settings)
    try {
      const syncResult = await chrome.storage.sync.get(['gemini_settings']);
      const geminiSettings = syncResult.gemini_settings || {};
      geminiSettings.peaceMode = enabled;
      await chrome.storage.sync.set({ gemini_settings: geminiSettings });
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to persist peace mode:', error);
    }
  }

  /**
   * Alterna modo paz
   */
  togglePeaceMode() {
    this.setPeaceMode(!this.state.peaceMode);
  }

  /**
   * Define ordenacao de comentarios
   * @param {'newest'|'oldest'|'likes'|'replies'} sortBy
   */
  setSortBy(sortBy) {
    const validSorts = ['newest', 'oldest', 'likes', 'replies'];
    if (!validSorts.includes(sortBy)) {
      console.warn(`[Seryon Overlay] Invalid sortBy: ${sortBy}`);
      return;
    }
    this.setState({ sortBy });
  }

  /**
   * Define filtro minimo de likes
   * @param {number} minLikes
   */
  setMinLikes(minLikes) {
    this.setState({ minLikes: Math.max(0, parseInt(minLikes) || 0) });
  }

  /**
   * Define filtro minimo de replies
   * @param {number} minReplies
   */
  setMinReplies(minReplies) {
    this.setState({ minReplies: Math.max(0, parseInt(minReplies) || 0) });
  }

  /**
   * Define filtro de tempo
   * @param {'all'|'today'|'week'|'month'|'year'} timeFilter
   */
  setTimeFilter(timeFilter) {
    const validTimeFilters = ['all', 'today', 'week', 'month', 'year'];
    if (!validTimeFilters.includes(timeFilter)) {
      console.warn(`[Seryon Overlay] Invalid timeFilter: ${timeFilter}`);
      return;
    }
    this.setState({ timeFilter });
  }

  /**
   * Limpa todos os filtros avancados
   */
  clearAdvancedFilters() {
    this.setState({
      sortBy: 'newest',
      minLikes: 0,
      minReplies: 0,
      timeFilter: 'all'
    });
  }

  /**
   * Define estado de autenticacao Firebase
   * @param {boolean} isAuthenticated - Se usuario esta autenticado
   * @param {boolean} isAnonymous - Se usuario eh anonimo
   * @param {Object|null} user - Dados do usuario
   */
  setAuthState(isAuthenticated, isAnonymous = false, user = null) {
    this.setState({
      isAuthenticated,
      isAnonymous,
      authUser: user,
      authLoading: false,
      // Update YouTube auth based on full Google auth
      isYouTubeAuthenticated: isAuthenticated && !isAnonymous
    });
  }

  /**
   * Define estado de carregamento de autenticacao
   * @param {boolean} loading
   */
  setAuthLoading(loading) {
    this.setState({ authLoading: loading });
  }

  /**
   * Verifica se usuario pode acessar features premium
   * @returns {boolean}
   */
  canAccessPremiumFeatures() {
    return this.state.isAuthenticated && !this.state.isAnonymous;
  }

  /**
   * Obtem limite de extracao baseado no estado de autenticacao
   * @returns {number}
   */
  getExtractionLimit() {
    return this.canAccessPremiumFeatures() ? Infinity : 100;
  }

  /**
   * Persiste estado no chrome.storage.local
   * @private
   */
  async persistState() {
    try {
      // Persiste apenas propriedades de UI, nao dados de extracao
      const stateToPersist = {
        isOpen: this.state.isOpen,
        drawerPosition: this.state.drawerPosition,
        activeView: this.state.activeView
      };

      await chrome.storage.local.set({
        [this.STORAGE_KEY]: stateToPersist
      });
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to persist state:', error);
    }
  }

  /**
   * Carrega estado persistido do chrome.storage.local
   * @private
   */
  async loadState() {
    try {
      // Load UI state from local storage
      const result = await chrome.storage.local.get([this.STORAGE_KEY, 'seryon_auth_state']);
      const persistedState = result[this.STORAGE_KEY];

      if (persistedState) {
        // Merge com estado default, mantendo apenas propriedades validas
        this.state = {
          ...this.state,
          isOpen: persistedState.isOpen ?? this.state.isOpen,
          drawerPosition: persistedState.drawerPosition ?? this.state.drawerPosition,
          activeView: persistedState.activeView ?? this.state.activeView
        };
      }

      // Load Firebase auth state
      const authState = result['seryon_auth_state'];
      if (authState) {
        this.state.isAuthenticated = authState.isAuthenticated ?? false;
        this.state.isAnonymous = authState.isAnonymous ?? true;
        this.state.authUser = authState.user ?? null;
        this.state.isYouTubeAuthenticated = authState.isAuthenticated && !authState.isAnonymous;
        this.state.authLoading = false;
      } else {
        this.state.authLoading = false;
      }

      // Load Peace Mode setting from sync storage
      const syncResult = await chrome.storage.sync.get(['gemini_settings']);
      const geminiSettings = syncResult.gemini_settings;
      if (geminiSettings && typeof geminiSettings.peaceMode === 'boolean') {
        this.state.peaceMode = geminiSettings.peaceMode;
      }
    } catch (error) {
      console.warn('[Seryon Overlay] Failed to load persisted state:', error);
      this.state.authLoading = false;
    }
  }

  /**
   * Configura listener para mudancas no storage
   * @private
   */
  setupStorageListener() {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      // Listen for local storage changes (UI state)
      if (namespace === 'local' && changes[this.STORAGE_KEY]) {
        // Atualiza estado se foi modificado externamente
        const newState = changes[this.STORAGE_KEY].newValue;
        if (newState) {
          const previousState = { ...this.state };
          this.state = { ...this.state, ...newState };
          this.notifyListeners(previousState);
        }
      }

      // Listen for Firebase auth state changes
      if (namespace === 'local' && changes['seryon_auth_state']) {
        const newAuthState = changes['seryon_auth_state'].newValue;
        const previousState = { ...this.state };

        if (newAuthState) {
          this.state.isAuthenticated = newAuthState.isAuthenticated ?? false;
          this.state.isAnonymous = newAuthState.isAnonymous ?? true;
          this.state.authUser = newAuthState.user ?? null;
          this.state.isYouTubeAuthenticated = newAuthState.isAuthenticated && !newAuthState.isAnonymous;
          this.state.authLoading = false;
        } else {
          this.state.isAuthenticated = false;
          this.state.isAnonymous = true;
          this.state.authUser = null;
          this.state.isYouTubeAuthenticated = false;
          this.state.authLoading = false;
        }

        this.notifyListeners(previousState);
      }

      // Listen for sync storage changes (gemini_settings including peaceMode)
      if (namespace === 'sync' && changes.gemini_settings) {
        const newGeminiSettings = changes.gemini_settings.newValue;
        if (newGeminiSettings && typeof newGeminiSettings.peaceMode === 'boolean') {
          const previousState = { ...this.state };
          this.state.peaceMode = newGeminiSettings.peaceMode;
          this.notifyListeners(previousState);
        }
      }
    });

    // Also listen for runtime messages for auth state changes
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'auth:stateChanged' && message.state) {
        const previousState = { ...this.state };
        this.state.isAuthenticated = message.state.isAuthenticated ?? false;
        this.state.isAnonymous = message.state.isAnonymous ?? true;
        this.state.authUser = message.state.user ?? null;
        this.state.isYouTubeAuthenticated = message.state.isAuthenticated && !message.state.isAnonymous;
        this.state.authLoading = false;
        this.notifyListeners(previousState);
      }
    });
  }

  /**
   * Notifica todos os listeners sobre mudanca de estado
   * @private
   * @param {OverlayState} previousState - Estado anterior
   */
  notifyListeners(previousState) {
    const currentState = this.getState();

    for (const listener of this.listeners) {
      try {
        listener(currentState, previousState);
      } catch (error) {
        console.error('[Seryon Overlay] Listener error:', error);
      }
    }
  }

  /**
   * Remove todos os listeners
   */
  destroy() {
    this.listeners.clear();
  }
}
