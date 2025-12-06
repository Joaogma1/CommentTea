/**
 * BottomBar Component - Seryon Extension
 *
 * Barra inferior fixa mostrando resumo da extracao.
 * Responsavel por exibir stats e permitir abrir drawer.
 *
 * @module overlay/components/BottomBar
 */

/**
 * @class BottomBar
 * @description Barra inferior fixa do overlay Seryon.
 * Exibe status de extracao, estatisticas rapidas e controles.
 */
export class BottomBar {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   */
  constructor(controller) {
    /**
     * @private
     * @type {Object}
     * @description Referencia ao controller principal
     */
    this.controller = controller;

    /**
     * @private
     * @type {HTMLElement|null}
     * @description Elemento DOM do componente
     */
    this.element = null;

    /**
     * @private
     * @type {Function|null}
     * @description Unsubscribe do state manager
     */
    this.stateUnsubscribe = null;

    /**
     * @private
     * @type {Function|null}
     * @description Unsubscribe do theme service
     */
    this.themeUnsubscribe = null;

    /**
     * @private
     * @type {Function|null}
     * @description Unsubscribe do i18n service
     */
    this.i18nUnsubscribe = null;

    // Inicializa componente
    this.render();
    this.setupListeners();
  }

  /**
   * Renderiza HTML do componente
   * @private
   */
  render() {
    const t = this.controller.i18nService.t;
    const state = this.controller.stateManager.getState();

    this.element = document.createElement('div');
    this.element.className = 'seryon-bottom-bar';

    this.element.innerHTML = `
      <div class="seryon-bar-inner">
        <div class="seryon-bar-left">
          <div class="seryon-brand-badge">S</div>
        </div>

        <div class="seryon-bar-center">
          <div class="seryon-pill" id="seryonStatusPill">
            <span class="dot ${this.getStatusDotClass(state)}"></span>
            <span class="status-text">${this.getStatusLabel(state)}</span>
          </div>
          <button class="seryon-toggle-arrow ${state.isOpen ? 'open' : ''}" id="seryonDrawerToggle" type="button" aria-label="${t('overlay.drawer.close')}">
            <span class="material-icons">keyboard_arrow_up</span>
          </button>
        </div>

        <div class="seryon-bar-right">
          <button class="seryon-icon-btn" id="seryonPositionSwitch" type="button" title="${t('overlay.drawer.switch_position')}">
            <span class="material-icons">swap_horiz</span>
          </button>
          <button class="seryon-icon-btn" id="seryonThemeToggle" type="button" title="Toggle theme">
            <span class="material-icons" id="seryonThemeIcon">${this.controller.themeService.getCurrentThemeIcon()}</span>
          </button>
          <button class="seryon-icon-btn seryon-extract-btn" id="seryonExtractBtn" type="button" title="${state.hasExtraction ? t('overlay.extract.view') : t('overlay.extract.button')}">
            <span class="material-icons">${state.hasExtraction ? 'visibility' : 'download'}</span>
          </button>
        </div>
      </div>
    `;

    // Adiciona ao container
    this.controller.container.appendChild(this.element);
  }

  /**
   * Configura event listeners
   * @private
   */
  setupListeners() {
    // Toggle drawer
    const toggleBtn = this.element.querySelector('#seryonDrawerToggle');
    toggleBtn?.addEventListener('click', () => {
      this.controller.stateManager.toggleOpen();
    });

    // Position switch
    const positionBtn = this.element.querySelector('#seryonPositionSwitch');
    positionBtn?.addEventListener('click', () => {
      this.controller.stateManager.togglePosition();
    });

    // Theme toggle
    const themeBtn = this.element.querySelector('#seryonThemeToggle');
    themeBtn?.addEventListener('click', () => {
      this.controller.themeService.toggleTheme();
    });

    // Extract/View button
    const extractBtn = this.element.querySelector('#seryonExtractBtn');
    extractBtn?.addEventListener('click', () => {
      this.handleExtractClick();
    });

    // Subscribe to state changes
    this.stateUnsubscribe = this.controller.stateManager.subscribe((state, prevState) => {
      this.updateFromState(state);

      // Sync position with drawer
      if (state.drawerPosition !== prevState?.drawerPosition) {
        this.updatePosition(state.drawerPosition);
      }
    });

    // Apply initial position
    const initialState = this.controller.stateManager.getState();
    this.updatePosition(initialState.drawerPosition);

    // Subscribe to theme changes
    this.themeUnsubscribe = this.controller.themeService.subscribe((theme) => {
      this.updateThemeIcon();
    });

    // Subscribe to language changes
    this.i18nUnsubscribe = this.controller.i18nService.subscribe(() => {
      this.rerender();
    });
  }

  /**
   * Atualiza componente com novo estado
   * @private
   * @param {Object} state - Novo estado
   */
  updateFromState(state) {
    const t = this.controller.i18nService.t;
    const isBusy = state.isExtracting || state.isAnalyzing;

    // Update toggle button
    const toggleBtn = this.element.querySelector('#seryonDrawerToggle');
    if (toggleBtn) {
      toggleBtn.classList.toggle('open', state.isOpen);
    }

    // Update status pill
    const pill = this.element.querySelector('#seryonStatusPill');
    if (pill) {
      const dot = pill.querySelector('.dot');
      const text = pill.querySelector('.status-text');

      if (dot) {
        dot.className = `dot ${this.getStatusDotClass(state)}`;
      }
      if (text) {
        text.textContent = this.getStatusLabel(state);
      }
    }

    // Update extract button - now icon-only
    const extractBtn = this.element.querySelector('#seryonExtractBtn');
    if (extractBtn) {
      const icon = extractBtn.querySelector('.material-icons');

      if (icon) {
        icon.textContent = state.hasExtraction ? 'visibility' : 'download';
      }

      // Update title for tooltip
      extractBtn.title = state.hasExtraction ? t('overlay.extract.view') : t('overlay.extract.button');

      // Disable during extraction or analysis
      extractBtn.disabled = isBusy;
      extractBtn.style.opacity = isBusy ? '0.6' : '1';
      extractBtn.style.cursor = isBusy ? 'not-allowed' : 'pointer';
    }
  }

  /**
   * Atualiza posicao do bottom bar para acompanhar o drawer
   * @private
   * @param {string} position - Posicao do drawer (bottom, right, left)
   */
  updatePosition(position) {
    this.element.classList.remove('position-bottom', 'position-right', 'position-left');
    this.element.classList.add(`position-${position}`);
  }

  /**
   * Atualiza icone do tema
   * @private
   */
  updateThemeIcon() {
    const icon = this.element.querySelector('#seryonThemeIcon');
    if (icon) {
      icon.textContent = this.controller.themeService.getCurrentThemeIcon();
    }
  }

  /**
   * Rerenderiza completamente o componente (para mudancas de idioma)
   * @private
   */
  rerender() {
    const parent = this.element.parentNode;
    const state = this.controller.stateManager.getState();

    // Remove elemento antigo
    this.element.remove();

    // Recria elemento
    this.render();

    // Atualiza com estado atual
    this.updateFromState(state);
  }

  /**
   * Obtem texto de status baseado no estado
   * @private
   * @param {Object} state
   * @returns {string}
   */
  getStatusText(state) {
    const t = this.controller.i18nService.t;

    if (state.isExtracting) {
      return t('overlay.status.extracting');
    }

    if (state.hasExtraction && state.extractionResult) {
      const count = state.extractionResult.statistics?.totalComments || 0;
      return t('overlay.status.extracted') + ` (${count})`;
    }

    return t('overlay.status.not_extracted');
  }

  /**
   * Obtem label curto para o status
   * @private
   * @param {Object} state
   * @returns {string}
   */
  getStatusLabel(state) {
    const t = this.controller.i18nService.t;

    if (state.isExtracting) {
      return t('overlay.status.extracting');
    }

    if (state.hasExtraction) {
      return t('overlay.status.extracted');
    }

    return t('overlay.status.not_extracted');
  }

  /**
   * Obtem classe CSS para o dot de status
   * @private
   * @param {Object} state
   * @returns {string}
   */
  getStatusDotClass(state) {
    if (state.isExtracting) {
      return 'extracting';
    }

    if (state.hasExtraction) {
      return ''; // Green dot (default)
    }

    return 'error'; // Not extracted - show as needing action
  }

  /**
   * Lida com click no botao de extração
   * @private
   */
  async handleExtractClick() {
    const state = this.controller.stateManager.getState();

    if (state.hasExtraction) {
      // Abre drawer para ver comentarios
      this.controller.stateManager.open();
    } else {
      // Inicia extracao
      await this.controller.startExtraction();
    }
  }

  /**
   * Mostra estado de extraido
   */
  showExtractedState() {
    // Atualizado automaticamente via state
  }

  /**
   * Mostra prompt para extrair
   */
  showExtractPrompt() {
    // Atualizado automaticamente via state
  }

  /**
   * Remove componente e limpa listeners
   */
  destroy() {
    if (this.stateUnsubscribe) {
      this.stateUnsubscribe();
    }
    if (this.themeUnsubscribe) {
      this.themeUnsubscribe();
    }
    if (this.i18nUnsubscribe) {
      this.i18nUnsubscribe();
    }

    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }
}
