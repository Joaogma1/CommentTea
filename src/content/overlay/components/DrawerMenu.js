/**
 * DrawerMenu Component - Seryon Extension
 *
 * Menu lateral do drawer com navegacao entre views.
 *
 * @module overlay/components/DrawerMenu
 */

/**
 * @typedef {Object} MenuItem
 * @property {string} id - Identificador da view
 * @property {string} icon - Nome do Material Icon
 * @property {string} labelKey - Chave i18n para o label
 * @property {boolean} [requiresAI] - Se requer analise AI para exibir
 */

/**
 * @constant {MenuItem[]} MENU_ITEMS
 * @description Itens do menu (settings removido - abre options page)
 */
const MENU_ITEMS = [
  { id: 'all', icon: 'chat', labelKey: 'overlay.tabs.all', requiresAI: false },
  { id: 'categories', icon: 'category', labelKey: 'overlay.tabs.categories', requiresAI: true },
  { id: 'tone', icon: 'sentiment_satisfied', labelKey: 'overlay.tabs.tone', requiresAI: true },
  { id: 'audience', icon: 'group', labelKey: 'overlay.tabs.audience', requiresAI: true }
];

/**
 * @class DrawerMenu
 * @description Menu lateral para navegacao entre views do drawer.
 */
export class DrawerMenu {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   * @param {HTMLElement} container - Container onde o menu sera renderizado
   */
  constructor(controller, container) {
    /**
     * @private
     * @type {Object}
     * @description Referencia ao controller principal
     */
    this.controller = controller;

    /**
     * @private
     * @type {HTMLElement}
     * @description Container do menu
     */
    this.container = container;

    /**
     * @private
     * @type {string}
     * @description ID do item ativo
     */
    this.activeItemId = 'all';

    /**
     * @private
     * @type {Map<string, HTMLElement>}
     * @description Map de elementos do menu por ID
     */
    this.itemElements = new Map();

    /**
     * @private
     * @type {boolean}
     * @description Se o menu esta em modo compacto (apenas icones)
     */
    this.isCompact = false;

    // Inicializa componente
    this.render();
  }

  /**
   * Renderiza o menu
   * @private
   */
  render() {
    const t = this.controller.i18nService.t;
    const state = this.controller.stateManager.getState();
    this.activeItemId = state.activeView || 'all';

    // Limpa container
    this.container.innerHTML = '';
    this.itemElements.clear();

    // Verifica se tem AI insights com sucesso
    const hasAIInsights = state.aiInsights && state.aiInsights.status === 'success';

    // Cria itens do menu (filtra por requiresAI)
    for (const item of MENU_ITEMS) {
      // Skip AI tabs if no insights exist
      if (item.requiresAI && !hasAIInsights) {
        continue;
      }

      const element = this.createMenuItem(item);
      this.container.appendChild(element);
      this.itemElements.set(item.id, element);
    }

    // Add settings button at bottom (opens options page)
    const settingsBtn = document.createElement('div');
    settingsBtn.className = 'seryon-menu-item seryon-settings-link';
    settingsBtn.setAttribute('role', 'button');
    settingsBtn.setAttribute('tabindex', '0');
    settingsBtn.innerHTML = `
      <span class="material-icons">settings</span>
      <span class="label">${t('overlay.tabs.settings')}</span>
    `;
    settingsBtn.addEventListener('click', () => {
      // Use message passing - openOptionsPage is not available in content script
      chrome.runtime.sendMessage({ type: 'openOptionsPage' });
    });
    settingsBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        chrome.runtime.sendMessage({ type: 'openOptionsPage' });
      }
    });
    this.container.appendChild(settingsBtn);
  }

  /**
   * Atualiza visibilidade dos tabs baseado no estado
   * @param {Object} state - Estado atual
   */
  updateVisibility(state) {
    this.render(); // Re-render to show/hide AI tabs
  }

  /**
   * Cria um item do menu
   * @private
   * @param {MenuItem} item - Configuracao do item
   * @returns {HTMLElement}
   */
  createMenuItem(item) {
    const t = this.controller.i18nService.t;
    const isActive = item.id === this.activeItemId;

    const element = document.createElement('div');
    element.className = `seryon-menu-item ${isActive ? 'active' : ''}`;
    element.dataset.view = item.id;
    element.setAttribute('role', 'button');
    element.setAttribute('tabindex', '0');
    element.setAttribute('aria-current', isActive ? 'page' : 'false');

    element.innerHTML = `
      <span class="material-icons">${item.icon}</span>
      <span class="label">${t(item.labelKey)}</span>
    `;

    // Click handler
    element.addEventListener('click', () => {
      this.handleItemClick(item.id);
    });

    // Keyboard handler (Enter/Space)
    element.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.handleItemClick(item.id);
      }
    });

    return element;
  }

  /**
   * Lida com click em um item do menu
   * @private
   * @param {string} itemId - ID do item clicado
   */
  handleItemClick(itemId) {
    if (itemId === this.activeItemId) {
      return; // Ja ativo
    }

    // Atualiza estado
    this.controller.stateManager.setActiveView(itemId);
  }

  /**
   * Define o item ativo
   * @param {string} itemId - ID do item a ativar
   */
  setActiveItem(itemId) {
    // Remove classe ativa do item anterior
    const previousElement = this.itemElements.get(this.activeItemId);
    if (previousElement) {
      previousElement.classList.remove('active');
      previousElement.setAttribute('aria-current', 'false');
    }

    // Adiciona classe ativa ao novo item
    const newElement = this.itemElements.get(itemId);
    if (newElement) {
      newElement.classList.add('active');
      newElement.setAttribute('aria-current', 'page');
    }

    this.activeItemId = itemId;
  }

  /**
   * Atualiza labels apos mudanca de idioma
   */
  updateLabels() {
    const t = this.controller.i18nService.t;

    for (const item of MENU_ITEMS) {
      const element = this.itemElements.get(item.id);
      if (element) {
        const labelSpan = element.querySelector('.label');
        if (labelSpan) {
          labelSpan.textContent = t(item.labelKey);
        }
      }
    }
  }

  /**
   * Obtem o ID do item ativo
   * @returns {string}
   */
  getActiveItemId() {
    return this.activeItemId;
  }

  /**
   * Define modo compacto (apenas icones)
   * @param {boolean} compact - Se deve exibir apenas icones
   */
  setCompactMode(compact) {
    this.isCompact = compact;
    this.container.classList.toggle('compact', compact);

    // Atualiza visibilidade dos labels
    for (const [id, element] of this.itemElements) {
      const labelSpan = element.querySelector('.label');
      if (labelSpan) {
        labelSpan.style.display = compact ? 'none' : '';
      }
    }
  }

  /**
   * Remove componente e limpa recursos
   */
  destroy() {
    this.container.innerHTML = '';
    this.itemElements.clear();
  }
}
