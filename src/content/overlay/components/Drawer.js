/**
 * Drawer Component - Seryon Extension
 *
 * Drawer expansivel com views de conteudo.
 * Suporta posicoes bottom, right e left.
 *
 * @module overlay/components/Drawer
 */

import { DrawerMenu } from './DrawerMenu.js';

/**
 * @class Drawer
 * @description Drawer expansivel que contem o menu e as views de conteudo.
 */
export class Drawer {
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
     * @type {DrawerMenu|null}
     * @description Componente de menu lateral
     */
    this.menu = null;

    /**
     * @private
     * @type {HTMLElement|null}
     * @description Container para o conteudo das views
     */
    this.contentContainer = null;

    /**
     * @private
     * @type {Object}
     * @description Views registradas
     */
    this.views = {};

    /**
     * @private
     * @type {Object|null}
     * @description View atualmente ativa
     */
    this.activeView = null;

    /**
     * @private
     * @type {Function|null}
     * @description Unsubscribe do state manager
     */
    this.stateUnsubscribe = null;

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

    this.element = document.createElement('section');
    this.element.className = `seryon-drawer position-${state.drawerPosition} ${state.isOpen ? '' : 'hidden'} animate`;
    this.element.setAttribute('aria-label', 'Seryon drawer');

    this.element.innerHTML = `
      <div class="seryon-drawer-header">
        <div class="seryon-drawer-title">
          <span class="material-icons">forum</span>
          <span class="title-text">${this.getTitleForView(state.activeView)}</span>
        </div>

        <div class="seryon-drawer-tools">
          <div class="seryon-search" role="search">
            <span class="material-icons">search</span>
            <input id="seryonSearchInput" type="text" placeholder="${t('overlay.search.placeholder')}" value="${state.searchQuery}"
              autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-form-type="other" />
          </div>
          <button class="seryon-icon-btn" id="seryonCloseDrawer" type="button" title="${t('overlay.drawer.close')}">
            <span class="material-icons">close</span>
          </button>
        </div>
      </div>

      <div class="seryon-extraction-progress hidden" id="seryonExtractionProgress">
        <div class="seryon-progress-content">
          <span class="material-icons seryon-progress-icon spinning">sync</span>
          <span class="seryon-progress-text" id="seryonProgressText">${t('overlay.status.extracting')}</span>
          <span class="seryon-progress-percent" id="seryonProgressPercent">0%</span>
        </div>
        <div class="seryon-progress-bar">
          <div class="seryon-progress-fill" id="seryonProgressFill" style="width: 0%"></div>
        </div>
      </div>

      <div class="seryon-drawer-body">
        <nav class="seryon-drawer-menu" id="seryonDrawerMenu" aria-label="Drawer menu">
          <!-- Menu sera injetado aqui -->
        </nav>

        <div class="seryon-drawer-content" id="seryonDrawerContent">
          <!-- Conteudo da view ativa sera injetado aqui -->
        </div>
      </div>
    `;

    // Adiciona ao container
    this.controller.container.appendChild(this.element);

    // Inicializa menu
    const menuContainer = this.element.querySelector('#seryonDrawerMenu');
    this.menu = new DrawerMenu(this.controller, menuContainer);

    // Referencia ao container de conteudo
    this.contentContainer = this.element.querySelector('#seryonDrawerContent');
  }

  /**
   * Configura event listeners
   * @private
   */
  setupListeners() {
    // Close button
    const closeBtn = this.element.querySelector('#seryonCloseDrawer');
    closeBtn?.addEventListener('click', () => {
      this.controller.stateManager.close();
    });

    // Search input
    const searchInput = this.element.querySelector('#seryonSearchInput');
    searchInput?.addEventListener('input', (e) => {
      this.controller.stateManager.setSearchQuery(e.target.value);
    });

    // Debounce search
    let searchTimeout;
    searchInput?.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        this.controller.stateManager.setSearchQuery(e.target.value);
      }, 300);
    });

    // Subscribe to state changes
    this.stateUnsubscribe = this.controller.stateManager.subscribe((state, prevState) => {
      this.updateFromState(state, prevState);
    });

    // Subscribe to language changes
    this.i18nUnsubscribe = this.controller.i18nService.subscribe(() => {
      this.updateLabels();
    });
  }

  /**
   * Registra uma view
   * @param {string} id - Identificador da view
   * @param {Object} view - Instancia da view
   */
  registerView(id, view) {
    this.views[id] = view;
  }

  /**
   * Ativa uma view especifica
   * @param {string} viewId - ID da view a ativar
   */
  activateView(viewId) {
    // Desativa view atual
    if (this.activeView) {
      this.activeView.hide?.();
    }

    // Ativa nova view
    const view = this.views[viewId];
    if (view) {
      this.activeView = view;

      // Limpa container
      this.contentContainer.innerHTML = '';

      // Renderiza view
      view.render?.(this.contentContainer, this.controller.stateManager.getState());

      // Atualiza titulo
      this.updateTitle(viewId);
    } else {
      console.warn(`[Seryon Overlay] View not found: ${viewId}`);
      this.showEmptyState();
    }
  }

  /**
   * Atualiza componente com novo estado
   * @private
   * @param {Object} state - Novo estado
   * @param {Object} prevState - Estado anterior
   */
  updateFromState(state, prevState) {
    // Atualiza visibilidade
    this.element.classList.toggle('hidden', !state.isOpen);

    // Atualiza posicao
    if (state.drawerPosition !== prevState?.drawerPosition) {
      this.element.classList.remove('position-bottom', 'position-right', 'position-left');
      this.element.classList.add(`position-${state.drawerPosition}`);

      // Atualiza menu para modo compacto se posicao esquerda
      this.menu?.setCompactMode(state.drawerPosition === 'left');
    }

    // Atualiza view ativa
    if (state.activeView !== prevState?.activeView) {
      this.activateView(state.activeView);
      this.menu?.setActiveItem(state.activeView);
    }

    // Refresh menu when AI insights change (to show/hide AI tabs)
    if (state.aiInsights !== prevState?.aiInsights) {
      this.menu?.updateVisibility(state);
    }

    // Atualiza search input se mudou externamente
    const searchInput = this.element.querySelector('#seryonSearchInput');
    if (searchInput && searchInput.value !== state.searchQuery) {
      searchInput.value = state.searchQuery;
    }

    // Atualiza barra de progresso de extracao
    this.updateExtractionProgress(state);

    // Notifica view ativa sobre mudancas
    if (this.activeView?.update) {
      this.activeView.update(state);
    }
  }

  /**
   * Atualiza barra de progresso de extracao
   * @private
   * @param {Object} state - Estado atual
   */
  updateExtractionProgress(state) {
    const progressEl = this.element.querySelector('#seryonExtractionProgress');
    if (!progressEl) return;

    if (state.isExtracting) {
      progressEl.classList.remove('hidden');

      // Atualiza porcentagem
      const percentEl = this.element.querySelector('#seryonProgressPercent');
      if (percentEl) {
        percentEl.textContent = `${state.extractionProgress || 0}%`;
      }

      // Atualiza barra de progresso
      const fillEl = this.element.querySelector('#seryonProgressFill');
      if (fillEl) {
        fillEl.style.width = `${state.extractionProgress || 0}%`;
      }

      // Atualiza texto de progresso
      const textEl = this.element.querySelector('#seryonProgressText');
      if (textEl && state.extractionMessage) {
        // Tenta traduzir a mensagem se for uma chave i18n
        const t = this.controller.i18nService.t;
        const translatedMessage = t(state.extractionMessage) || state.extractionMessage;
        textEl.textContent = translatedMessage;
      }
    } else {
      progressEl.classList.add('hidden');
    }
  }

  /**
   * Atualiza titulo do drawer
   * @private
   * @param {string} viewId
   */
  updateTitle(viewId) {
    const titleEl = this.element.querySelector('.seryon-drawer-title .title-text');
    if (titleEl) {
      titleEl.textContent = this.getTitleForView(viewId);
    }

    // Atualiza icone
    const iconEl = this.element.querySelector('.seryon-drawer-title .material-icons');
    if (iconEl) {
      iconEl.textContent = this.getIconForView(viewId);
    }
  }

  /**
   * Obtem titulo para uma view
   * @private
   * @param {string} viewId
   * @returns {string}
   */
  getTitleForView(viewId) {
    const t = this.controller.i18nService.t;
    const titles = {
      'all': t('overlay.tabs.all'),
      'categories': t('overlay.tabs.categories'),
      'tone': t('overlay.tabs.tone'),
      'audience': t('overlay.tabs.audience'),
      'settings': t('overlay.tabs.settings')
    };
    return titles[viewId] || titles['all'];
  }

  /**
   * Obtem icone para uma view
   * @private
   * @param {string} viewId
   * @returns {string}
   */
  getIconForView(viewId) {
    const icons = {
      'all': 'chat',
      'categories': 'category',
      'tone': 'sentiment_satisfied',
      'audience': 'group',
      'settings': 'settings'
    };
    return icons[viewId] || icons['all'];
  }

  /**
   * Atualiza labels apos mudanca de idioma
   * @private
   */
  updateLabels() {
    const t = this.controller.i18nService.t;
    const state = this.controller.stateManager.getState();

    // Atualiza placeholder de busca
    const searchInput = this.element.querySelector('#seryonSearchInput');
    if (searchInput) {
      searchInput.placeholder = t('overlay.search.placeholder');
    }

    // Atualiza titulo
    this.updateTitle(state.activeView);

    // Atualiza menu
    this.menu?.updateLabels();
  }

  /**
   * Mostra estado vazio
   * @private
   */
  showEmptyState() {
    const t = this.controller.i18nService.t;

    this.contentContainer.innerHTML = `
      <div class="seryon-empty-state">
        <span class="material-icons">info</span>
        <p>${t('overlay.no_comments')}</p>
      </div>
    `;
  }

  /**
   * Abre o drawer
   */
  open() {
    this.controller.stateManager.open();
  }

  /**
   * Fecha o drawer
   */
  close() {
    this.controller.stateManager.close();
  }

  /**
   * Alterna posicao do drawer
   * @param {'bottom'|'right'|'left'} position
   */
  setPosition(position) {
    this.element.classList.remove('position-bottom', 'position-right', 'position-left');
    this.element.classList.add(`position-${position}`);
  }

  /**
   * Remove componente e limpa recursos
   */
  destroy() {
    if (this.stateUnsubscribe) {
      this.stateUnsubscribe();
    }
    if (this.i18nUnsubscribe) {
      this.i18nUnsubscribe();
    }

    // Destroi views
    Object.values(this.views).forEach(view => {
      view.destroy?.();
    });

    // Destroi menu
    this.menu?.destroy();

    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }
}
