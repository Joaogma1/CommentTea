/**
 * AllCommentsView - Seryon Extension
 *
 * View para exibir todos os comentarios extraidos.
 * Suporta busca e filtragem de comentarios.
 *
 * @module overlay/views/AllCommentsView
 */

import { IView } from './IView.js';
import { CommentCard } from '../components/CommentCard.js';
import { getAudioNotificationService } from '../services/AudioNotificationService.js';
import { showLoginPrompt } from '../components/LoginPromptModal.js';

/**
 * @class AllCommentsView
 * @extends IView
 * @description View que exibe lista de todos os comentarios extraidos.
 */
export class AllCommentsView extends IView {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   */
  constructor(controller) {
    super(controller);

    /**
     * @private
     * @type {CommentCard[]}
     * @description Array de cards de comentarios renderizados
     */
    this.commentCards = [];

    /**
     * @private
     * @type {HTMLElement|null}
     * @description Container da lista de comentarios
     */
    this.listContainer = null;

    /**
     * @private
     * @type {number}
     * @description Numero de comentarios a mostrar por vez
     */
    this.pageSize = 50;

    /**
     * @private
     * @type {number}
     * @description Indice do comentario atual para paginacao
     */
    this.currentIndex = 0;

    /**
     * @private
     * @type {IntersectionObserver|null}
     * @description Observer para infinite scroll
     */
    this.scrollObserver = null;
  }

  /**
   * Renderiza a view
   * @param {HTMLElement} container - Container para renderizar
   * @param {Object} state - Estado atual
   */
  render(container, state) {
    this.container = container;
    this.isVisible = true;
    this.currentIndex = 0;
    this.commentCards = [];

    // Limpa container
    container.innerHTML = '';

    // Validate extraction matches current video
    const currentVideoId = this.controller.extractVideoId?.();
    const extractionVideoId = state.extractionResult?.metadata?.videoId;

    if (extractionVideoId && currentVideoId && extractionVideoId !== currentVideoId) {
      console.log('[AllCommentsView] Extraction is for different video, clearing...');
      this.controller.stateManager.clearExtraction?.();
      this.renderEmptyState();
      return;
    }

    // Verifica se tem extracao
    if (!state.extractionResult || !state.extractionResult.comments) {
      this.renderEmptyState();
      return;
    }

    // Renderiza stats
    this.renderStats(state);

    // Render extraction limit banner for anonymous users
    this.renderExtractionLimitBanner(state);

    // Cria container para lista
    this.listContainer = this.createElement('div', 'seryon-comments-list');
    container.appendChild(this.listContainer);

    // Renderiza primeiros comentarios
    const comments = this.getFilteredComments(state);
    this.renderComments(comments.slice(0, this.pageSize));
    this.currentIndex = Math.min(this.pageSize, comments.length);

    // Configura infinite scroll se houver mais comentarios
    if (comments.length > this.pageSize) {
      this.setupInfiniteScroll(comments);
    }
  }

  /**
   * Renderiza estatisticas rapidas
   * @private
   * @param {Object} state
   */
  renderStats(state) {
    const t = this.t;
    const stats = state.extractionResult?.statistics || {};
    const filteredCount = this.getFilteredComments(state).length;
    const totalCount = state.extractionResult?.comments?.length || 0;
    const hiddenCount = totalCount - filteredCount;

    const statsRow = this.createElement('div', 'seryon-stats-row');

    // Show active filters info (condensed)
    if (state.peaceMode || state.categoryFilter) {
      const activeFiltersRow = this.createElement('div', 'seryon-active-filters');

      if (state.peaceMode) {
        const peaceBadge = this.createElement('span', 'seryon-filter-tag seryon-peace-tag');
        peaceBadge.innerHTML = `<span class="material-icons">spa</span> ${t('settings.peace_mode')}`;
        activeFiltersRow.appendChild(peaceBadge);
      }

      if (state.categoryFilter) {
        const catBadge = this.createElement('span', 'seryon-filter-tag');
        catBadge.innerHTML = `
          <span class="material-icons">label</span> ${state.categoryFilter}
          <button class="seryon-tag-clear" data-action="clear-category" title="${t('overlay.clear_filters')}">×</button>
        `;
        catBadge.querySelector('[data-action="clear-category"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.controller.stateManager.setCategoryFilter(null);
        });
        activeFiltersRow.appendChild(catBadge);
      }

      if (hiddenCount > 0) {
        const hiddenInfo = this.createElement('span', 'seryon-hidden-info');
        hiddenInfo.innerHTML = `<span class="material-icons">visibility_off</span> ${hiddenCount}`;
        hiddenInfo.title = t('overlay.hidden_count', { count: hiddenCount });
        activeFiltersRow.appendChild(hiddenInfo);
      }

      this.container.appendChild(activeFiltersRow);
    }

    // Total comments - show filtered count when peace mode or any filter is active
    const hasActiveFilters = state.peaceMode || state.searchQuery || state.categoryFilter ||
                             state.minLikes > 0 || state.minReplies > 0 || state.timeFilter !== 'all';

    if (hasActiveFilters && filteredCount !== totalCount) {
      // Show filtered count as main total with "of X" subtitle
      statsRow.appendChild(this.createStatCard(
        filteredCount.toLocaleString(),
        `${t('overlay.stats.total')} (${t('overlay.stats.of') || 'of'} ${totalCount.toLocaleString()})`
      ));
    } else {
      // No filters - show regular total
      statsRow.appendChild(this.createStatCard(
        totalCount.toLocaleString(),
        t('overlay.stats.total')
      ));
    }

    // Top level vs replies
    if (stats.topLevelComments !== undefined) {
      statsRow.appendChild(this.createStatCard(
        stats.topLevelComments.toLocaleString(),
        'Top-level'
      ));
    }

    // Total likes
    if (stats.totalLikes !== undefined) {
      statsRow.appendChild(this.createStatCard(
        this.formatNumber(stats.totalLikes),
        'Total likes'
      ));
    }

    this.container.appendChild(statsRow);

    // Action buttons row (Re-sync and AI Analyze)
    this.renderActionButtons(state);

    // Filters section (only after AI analysis)
    this.renderFiltersSection(state);
  }

  /**
   * Renderiza barra de filtros sempre visivel
   * @private
   * @param {Object} state
   */
  renderFiltersSection(state) {
    const t = this.t;
    const hasAIAnalysis = state.aiInsights?.status === 'success';
    // Check if user has premium access (authenticated with Google, not anonymous)
    const canAccessPremium = state.isAuthenticated && !state.isAnonymous;

    const filtersSection = this.createElement('div', 'seryon-filters-section');

    // Row 1: Peace Mode and Sort By
    const filterRow1 = this.createElement('div', 'seryon-filter-row');

    // Peace Mode toggle - only show if AI analysis available
    if (hasAIAnalysis) {
      const peaceWrapper = this.createElement('div', 'seryon-filter-item');

      if (!canAccessPremium) {
        // Show locked version
        peaceWrapper.classList.add('seryon-filter-locked');
        peaceWrapper.innerHTML = `
          <label class="seryon-filter-toggle seryon-peace-toggle">
            <input type="checkbox" disabled>
            <span class="seryon-toggle-slider"></span>
            <span class="seryon-toggle-label">
              <span class="material-icons">spa</span>
              ${t('settings.peace_mode')}
            </span>
          </label>
          <div class="seryon-locked-mini">
            <span class="material-icons">lock</span>
          </div>
        `;
        peaceWrapper.addEventListener('click', () => this.showLoginPromptForFeature('peace_mode'));
      } else {
        const peaceToggle = this.createElement('label', 'seryon-filter-toggle seryon-peace-toggle');
        const isChecked = state.peaceMode ? 'checked' : '';
        peaceToggle.innerHTML = `
          <input type="checkbox" id="seryonPeaceModeToggle" ${isChecked}>
          <span class="seryon-toggle-slider"></span>
          <span class="seryon-toggle-label">
            <span class="material-icons">spa</span>
            ${t('settings.peace_mode')}
          </span>
        `;
        peaceToggle.querySelector('input')?.addEventListener('change', (e) => {
          this.controller.stateManager.setPeaceMode(e.target.checked);
        });
        peaceWrapper.appendChild(peaceToggle);
      }
      filterRow1.appendChild(peaceWrapper);
    }

    // Sort By dropdown (free feature)
    const sortSelect = this.createElement('div', 'seryon-filter-select-wrapper');
    sortSelect.innerHTML = `
      <span class="material-icons">sort</span>
      <select id="seryonSortBy" class="seryon-filter-select">
        <option value="newest" ${state.sortBy === 'newest' ? 'selected' : ''}>${t('overlay.sort.newest') || 'Newest'}</option>
        <option value="oldest" ${state.sortBy === 'oldest' ? 'selected' : ''}>${t('overlay.sort.oldest') || 'Oldest'}</option>
        <option value="likes" ${state.sortBy === 'likes' ? 'selected' : ''}>${t('overlay.sort.likes') || 'Most Likes'}</option>
        <option value="replies" ${state.sortBy === 'replies' ? 'selected' : ''}>${t('overlay.sort.replies') || 'Most Replies'}</option>
      </select>
    `;
    sortSelect.querySelector('select')?.addEventListener('change', (e) => {
      this.controller.stateManager.setSortBy(e.target.value);
    });
    filterRow1.appendChild(sortSelect);

    // Time Filter dropdown (premium feature)
    const timeWrapper = this.createElement('div', 'seryon-filter-item');
    if (!canAccessPremium) {
      timeWrapper.classList.add('seryon-filter-locked');
      timeWrapper.innerHTML = `
        <div class="seryon-filter-select-wrapper">
          <span class="material-icons">schedule</span>
          <select class="seryon-filter-select" disabled>
            <option>${t('overlay.time.all') || 'All Time'}</option>
          </select>
        </div>
        <div class="seryon-locked-mini">
          <span class="material-icons">lock</span>
        </div>
      `;
      timeWrapper.addEventListener('click', () => this.showLoginPromptForFeature('filter_time'));
    } else {
      const timeSelect = this.createElement('div', 'seryon-filter-select-wrapper');
      timeSelect.innerHTML = `
        <span class="material-icons">schedule</span>
        <select id="seryonTimeFilter" class="seryon-filter-select">
          <option value="all" ${state.timeFilter === 'all' ? 'selected' : ''}>${t('overlay.time.all') || 'All Time'}</option>
          <option value="today" ${state.timeFilter === 'today' ? 'selected' : ''}>${t('overlay.time.today') || 'Today'}</option>
          <option value="week" ${state.timeFilter === 'week' ? 'selected' : ''}>${t('overlay.time.week') || 'This Week'}</option>
          <option value="month" ${state.timeFilter === 'month' ? 'selected' : ''}>${t('overlay.time.month') || 'This Month'}</option>
          <option value="year" ${state.timeFilter === 'year' ? 'selected' : ''}>${t('overlay.time.year') || 'This Year'}</option>
        </select>
      `;
      timeSelect.querySelector('select')?.addEventListener('change', (e) => {
        this.controller.stateManager.setTimeFilter(e.target.value);
      });
      timeWrapper.appendChild(timeSelect);
    }
    filterRow1.appendChild(timeWrapper);

    filtersSection.appendChild(filterRow1);

    // Row 2: Min likes, min replies, category
    const filterRow2 = this.createElement('div', 'seryon-filter-row');

    // Min Likes input (premium feature)
    const likesWrapper = this.createElement('div', 'seryon-filter-item');
    if (!canAccessPremium) {
      likesWrapper.classList.add('seryon-filter-locked');
      likesWrapper.innerHTML = `
        <div class="seryon-filter-input-wrapper">
          <span class="material-icons">thumb_up</span>
          <input type="number" class="seryon-filter-input" disabled
                 placeholder="${t('overlay.filter.min_likes') || 'Min likes'}">
        </div>
        <div class="seryon-locked-mini">
          <span class="material-icons">lock</span>
        </div>
      `;
      likesWrapper.addEventListener('click', () => this.showLoginPromptForFeature('filter_min_likes'));
    } else {
      const likesInput = this.createElement('div', 'seryon-filter-input-wrapper');
      likesInput.innerHTML = `
        <span class="material-icons">thumb_up</span>
        <input type="number" id="seryonMinLikes" class="seryon-filter-input"
               min="0" value="${state.minLikes || 0}"
               placeholder="${t('overlay.filter.min_likes') || 'Min likes'}">
      `;
      likesInput.querySelector('input')?.addEventListener('change', (e) => {
        this.controller.stateManager.setMinLikes(e.target.value);
      });
      likesWrapper.appendChild(likesInput);
    }
    filterRow2.appendChild(likesWrapper);

    // Min Replies input (premium feature)
    const repliesWrapper = this.createElement('div', 'seryon-filter-item');
    if (!canAccessPremium) {
      repliesWrapper.classList.add('seryon-filter-locked');
      repliesWrapper.innerHTML = `
        <div class="seryon-filter-input-wrapper">
          <span class="material-icons">reply</span>
          <input type="number" class="seryon-filter-input" disabled
                 placeholder="${t('overlay.filter.min_replies') || 'Min replies'}">
        </div>
        <div class="seryon-locked-mini">
          <span class="material-icons">lock</span>
        </div>
      `;
      repliesWrapper.addEventListener('click', () => this.showLoginPromptForFeature('filter_min_replies'));
    } else {
      const repliesInput = this.createElement('div', 'seryon-filter-input-wrapper');
      repliesInput.innerHTML = `
        <span class="material-icons">reply</span>
        <input type="number" id="seryonMinReplies" class="seryon-filter-input"
               min="0" value="${state.minReplies || 0}"
               placeholder="${t('overlay.filter.min_replies') || 'Min replies'}">
      `;
      repliesInput.querySelector('input')?.addEventListener('change', (e) => {
        this.controller.stateManager.setMinReplies(e.target.value);
      });
      repliesWrapper.appendChild(repliesInput);
    }
    filterRow2.appendChild(repliesWrapper);

    // Category dropdown (only if AI analysis available, premium feature)
    const categories = this.getAvailableCategories(state);
    if (hasAIAnalysis && categories.length > 0) {
      const categoryWrapper = this.createElement('div', 'seryon-filter-item');
      if (!canAccessPremium) {
        categoryWrapper.classList.add('seryon-filter-locked');
        categoryWrapper.innerHTML = `
          <div class="seryon-filter-select-wrapper">
            <span class="material-icons">label</span>
            <select class="seryon-filter-select" disabled>
              <option>${t('overlay.filter_by_category') || 'All Categories'}</option>
            </select>
          </div>
          <div class="seryon-locked-mini">
            <span class="material-icons">lock</span>
          </div>
        `;
        categoryWrapper.addEventListener('click', () => this.showLoginPromptForFeature('filter_category'));
      } else {
        const categorySelect = this.createElement('div', 'seryon-filter-select-wrapper');
        categorySelect.innerHTML = `
          <span class="material-icons">label</span>
          <select id="seryonCategoryFilter" class="seryon-filter-select">
            <option value="">${t('overlay.filter_by_category') || 'All Categories'}</option>
            ${categories.map(cat => `
              <option value="${cat}" ${state.categoryFilter === cat ? 'selected' : ''}>${cat}</option>
            `).join('')}
          </select>
        `;
        categorySelect.querySelector('select')?.addEventListener('change', (e) => {
          const value = e.target.value;
          this.controller.stateManager.setCategoryFilter(value || null);
        });
        categoryWrapper.appendChild(categorySelect);
      }
      filterRow2.appendChild(categoryWrapper);
    }

    // Clear filters button (only show if any filter is active and user is premium)
    const hasActiveFilters = state.minLikes > 0 || state.minReplies > 0 ||
                             state.timeFilter !== 'all' || state.categoryFilter ||
                             state.peaceMode || state.sortBy !== 'newest';
    if (hasActiveFilters && canAccessPremium) {
      const clearBtn = this.createElement('button', 'seryon-clear-filters-btn');
      clearBtn.innerHTML = `<span class="material-icons">clear_all</span>`;
      clearBtn.title = t('overlay.clear_filters') || 'Clear Filters';
      clearBtn.addEventListener('click', () => {
        this.controller.stateManager.clearFilters();
        this.controller.stateManager.clearAdvancedFilters();
      });
      filterRow2.appendChild(clearBtn);
    }

    filtersSection.appendChild(filterRow2);
    this.container.appendChild(filtersSection);
  }

  /**
   * Exibe modal de login para feature especifica
   * @private
   * @param {string} featureName - Nome da feature
   */
  showLoginPromptForFeature(featureName) {
    showLoginPrompt(this.controller, featureName);
  }

  /**
   * Renderiza banner de limite de extracao para usuarios anonimos
   * @private
   * @param {Object} state
   */
  renderExtractionLimitBanner(state) {
    const t = this.t;
    const canAccessPremium = state.isAuthenticated && !state.isAnonymous;

    // Only show banner for anonymous users with limited extractions
    if (canAccessPremium) return;

    const totalComments = state.extractionResult?.comments?.length || 0;
    const limit = 100; // ANONYMOUS_EXTRACTION_LIMIT

    // Only show if we hit the limit
    if (totalComments < limit) return;

    const banner = this.createElement('div', 'seryon-limit-banner');
    banner.innerHTML = `
      <span class="material-icons">info</span>
      <span>${t('auth.extraction_limited', { limit }) || `Showing first ${limit} comments`}</span>
      <button class="seryon-link-btn" data-action="upgrade">
        ${t('auth.sign_in_for_more') || 'Sign in for unlimited access'}
      </button>
    `;

    banner.querySelector('[data-action="upgrade"]')?.addEventListener('click', () => {
      this.showLoginPromptForFeature('unlimited_extraction');
    });

    this.container.appendChild(banner);
  }

  /**
   * Obtem categorias disponiveis dos comentarios
   * @private
   * @param {Object} state
   * @returns {string[]}
   */
  getAvailableCategories(state) {
    const comments = state.extractionResult?.comments || [];
    const categoriesSet = new Set();

    for (const comment of comments) {
      if (Array.isArray(comment.categories)) {
        for (const cat of comment.categories) {
          if (cat) categoriesSet.add(cat);
        }
      }
    }

    return Array.from(categoriesSet).sort();
  }

  /**
   * Renderiza botoes de acao
   * @private
   * @param {Object} state
   */
  renderActionButtons(state) {
    const t = this.t;
    const isExtracting = state.isExtracting;
    const isAnalyzing = state.isAnalyzing;
    const isBusy = isExtracting || isAnalyzing;

    const actionsRow = this.createElement('div', 'seryon-actions-row');

    // Re-sync button - disable when extracting OR analyzing
    const resyncBtn = this.createElement('button', 'seryon-small-btn');
    resyncBtn.id = 'seryonResyncBtn';
    resyncBtn.disabled = isBusy;
    resyncBtn.innerHTML = isExtracting
      ? `<span class="seryon-spinner-small"></span> ${t('buttons.extracting')}`
      : `<span class="material-icons">sync</span> ${t('buttons.resync_now')}`;

    resyncBtn.addEventListener('click', () => {
      if (!isBusy) {
        this.controller.startExtraction();
      }
    });
    actionsRow.appendChild(resyncBtn);

    // AI Analyze button - show loading state when analyzing
    const analyzeBtn = this.createElement('button', 'seryon-primary-chip');
    analyzeBtn.id = 'seryonAnalyzeBtn';
    analyzeBtn.disabled = isBusy;
    analyzeBtn.innerHTML = isAnalyzing
      ? `<span class="seryon-spinner-small"></span> ${t('ai.analyzing')}`
      : `<span class="material-icons">psychology</span> ${t('ai.analyze_button')}`;

    analyzeBtn.addEventListener('click', () => {
      if (!isBusy) {
        this.startAIAnalysis();
      }
    });
    actionsRow.appendChild(analyzeBtn);

    this.container.appendChild(actionsRow);
  }

  /**
   * Inicia analise com AI
   * @private
   */
  async startAIAnalysis() {
    const state = this.controller.stateManager.getState();
    if (!state.extractionResult) {
      console.warn('[AllCommentsView] No extraction result to analyze');
      return;
    }

    // Show feedback to user
    const analyzeBtn = this.container.querySelector('#seryonAnalyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.disabled = true;
      analyzeBtn.innerHTML = `<span class="seryon-spinner-small"></span> ${this.t('ai.analyzing')}`;
    }

    // Set analyzing state
    this.controller.stateManager.setAnalyzing(true);

    try {
      console.log('[AllCommentsView] Starting AI analysis...');

      // Cria callback para atualizar progresso no UI
      const progressCallback = (event, data) => {
        this.updateAnalysisProgress(event, data);
      };

      const insights = await this.controller.geminiService.analyze(state.extractionResult, progressCallback);
      this.controller.stateManager.setAIInsights(insights);

      // Enrich comments with AI metadata (categories, isHarmful, suggestedResponse)
      if (insights.status === 'success' && insights.commentsMeta) {
        this.controller.enrichCommentsWithAIMetadata(insights);
      }

      // Navigate to Tone view to show results
      if (insights.status === 'success') {
        this.controller.stateManager.setActiveView('tone');

        // Play success notification sound if enabled
        await this.playNotificationSound('success');
      } else {
        // Show error in button
        if (analyzeBtn) {
          analyzeBtn.disabled = false;
          analyzeBtn.innerHTML = `<span class="material-icons">error</span> ${this.t('ai.analysis_failed')}`;
          setTimeout(() => {
            analyzeBtn.innerHTML = `<span class="material-icons">psychology</span> ${this.t('ai.analyze_button')}`;
          }, 3000);
        }

        // Play error notification sound if enabled
        await this.playNotificationSound('error');
      }
    } catch (error) {
      console.error('[AllCommentsView] AI analysis failed:', error);
      this.controller.stateManager.setAnalyzing(false);

      if (analyzeBtn) {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `<span class="material-icons">psychology</span> ${this.t('ai.analyze_button')}`;
      }

      // Play error notification sound if enabled
      await this.playNotificationSound('error');
    }
  }

  /**
   * Atualiza o progresso da analise AI no botao
   * @private
   * @param {string} event - Tipo de evento ('rate_limited', 'processing_batch')
   * @param {Object} data - Dados do evento
   */
  updateAnalysisProgress(event, data) {
    const analyzeBtn = this.container?.querySelector('#seryonAnalyzeBtn');
    if (!analyzeBtn) return;

    const t = this.t;

    switch (event) {
      case 'rate_limited':
        analyzeBtn.innerHTML = `
          <span class="material-icons">hourglass_empty</span>
          ${t('ai.rate_limited_waiting', { seconds: data.waitSeconds })}
        `;
        break;

      case 'processing_batch':
        analyzeBtn.innerHTML = `
          <span class="seryon-spinner-small"></span>
          ${t('ai.analyzing_batch', { current: data.current, total: data.total })}
        `;
        break;

      default:
        analyzeBtn.innerHTML = `
          <span class="seryon-spinner-small"></span>
          ${t('ai.analyzing')}
        `;
    }
  }

  /**
   * Toca som de notificacao se habilitado nas configuracoes
   * @private
   * @param {string} type - 'success' ou 'error'
   */
  async playNotificationSound(type) {
    try {
      // Check if notification sound is enabled in settings
      const result = await chrome.storage.sync.get(['gemini_settings']);
      const settings = result?.gemini_settings || {};

      // Default to true if not explicitly set to false
      const soundEnabled = settings.notificationSoundEnabled !== false;

      if (!soundEnabled) {
        console.log('[AllCommentsView] Notification sound disabled in settings');
        return;
      }

      const audioService = getAudioNotificationService();
      if (type === 'success') {
        await audioService.playSuccess();
      } else {
        await audioService.playError();
      }
    } catch (error) {
      // Silently ignore audio errors (browser policy may block)
      console.warn('[AllCommentsView] Could not play notification sound:', error.message);
    }
  }

  /**
   * Cria card de estatistica
   * @private
   * @param {string} value
   * @param {string} label
   * @returns {HTMLElement}
   */
  createStatCard(value, label) {
    const card = this.createElement('div', 'seryon-stat');
    card.innerHTML = `
      <strong>${value}</strong>
      <span>${label}</span>
    `;
    return card;
  }

  /**
   * Formata numero grande (1.2K, 1.5M, etc)
   * @private
   * @param {number} num
   * @returns {string}
   */
  formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  }

  /**
   * Renderiza lista de comentarios
   * @private
   * @param {Array} comments - Comentarios a renderizar
   */
  renderComments(comments) {
    const state = this.controller.stateManager.getState();
    const searchQuery = state.searchQuery || '';
    const isYouTubeAuthenticated = state.isYouTubeAuthenticated || false;

    for (const comment of comments) {
      const card = new CommentCard(this.controller, comment, {
        searchQuery,
        isYouTubeAuthenticated
      });
      this.listContainer.appendChild(card.element);
      this.commentCards.push(card);
    }
  }

  /**
   * Configura infinite scroll
   * @private
   * @param {Array} allComments - Todos os comentarios filtrados
   */
  setupInfiniteScroll(allComments) {
    // Cria sentinela para detectar scroll
    const sentinel = this.createElement('div', 'seryon-scroll-sentinel');
    sentinel.style.height = '20px';
    this.listContainer.appendChild(sentinel);

    this.scrollObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && this.currentIndex < allComments.length) {
        // Carrega mais comentarios
        const nextBatch = allComments.slice(
          this.currentIndex,
          this.currentIndex + this.pageSize
        );

        // Remove sentinela temporariamente
        sentinel.remove();

        // Renderiza mais comentarios
        this.renderComments(nextBatch);
        this.currentIndex += nextBatch.length;

        // Readiciona sentinela se houver mais
        if (this.currentIndex < allComments.length) {
          this.listContainer.appendChild(sentinel);
        }
      }
    }, {
      root: this.container,
      threshold: 0.1
    });

    this.scrollObserver.observe(sentinel);
  }

  /**
   * Atualiza a view
   * @param {Object} state - Novo estado
   */
  update(state) {
    if (!this.isVisible || !this.container) return;

    // Re-renderiza se a query de busca mudou
    const currentQuery = this.lastSearchQuery;
    if (state.searchQuery !== currentQuery) {
      this.lastSearchQuery = state.searchQuery;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se categoryFilter mudou
    if (state.categoryFilter !== this._lastCategoryFilter) {
      this._lastCategoryFilter = state.categoryFilter;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se peaceMode mudou
    if (state.peaceMode !== this._lastPeaceMode) {
      this._lastPeaceMode = state.peaceMode;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se sortBy mudou
    if (state.sortBy !== this._lastSortBy) {
      this._lastSortBy = state.sortBy;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se minLikes mudou
    if (state.minLikes !== this._lastMinLikes) {
      this._lastMinLikes = state.minLikes;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se minReplies mudou
    if (state.minReplies !== this._lastMinReplies) {
      this._lastMinReplies = state.minReplies;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se timeFilter mudou
    if (state.timeFilter !== this._lastTimeFilter) {
      this._lastTimeFilter = state.timeFilter;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se aiInsights mudou (para Peace Mode filtering e comment enrichment)
    if (state.aiInsights !== this._lastAiInsights) {
      this._lastAiInsights = state.aiInsights;
      // Always re-render when AI insights change to show updated categories/harmful flags
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se extractionResult mudou (ex: nova extracao)
    const hasExtractionNow = state.extractionResult && state.extractionResult.comments;
    const hadExtractionBefore = this.commentCards.length > 0 || this.container.querySelector('.seryon-stats-row');

    if (hasExtractionNow && !hadExtractionBefore) {
      console.log('[AllCommentsView] Extraction result received, re-rendering...');
      this.render(this.container, state);
      return;
    }

    // Re-renderiza botoes se isExtracting ou isAnalyzing mudou
    const t = this.t;
    const isBusy = state.isExtracting || state.isAnalyzing;

    const resyncBtn = this.container.querySelector('#seryonResyncBtn');
    if (resyncBtn) {
      resyncBtn.disabled = isBusy;
      resyncBtn.innerHTML = state.isExtracting
        ? `<span class="seryon-spinner-small"></span> ${t('buttons.extracting')}`
        : `<span class="material-icons">sync</span> ${t('buttons.resync_now')}`;
    }

    const analyzeBtn = this.container.querySelector('#seryonAnalyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.disabled = isBusy;
      analyzeBtn.innerHTML = state.isAnalyzing
        ? `<span class="seryon-spinner-small"></span> ${t('ai.analyzing')}`
        : `<span class="material-icons">psychology</span> ${t('ai.analyze_button')}`;
    }
  }

  /**
   * Obtem comentarios filtrados pela busca, Peace Mode, categoria, likes, replies, tempo e ordenacao
   * @private
   * @param {Object} state
   * @returns {Array}
   */
  getFilteredComments(state) {
    let comments = state.extractionResult?.comments || [];
    const query = (state.searchQuery || '').toLowerCase().trim();
    const categoryFilter = state.categoryFilter;
    const minLikes = state.minLikes || 0;
    const minReplies = state.minReplies || 0;
    const timeFilter = state.timeFilter || 'all';
    const sortBy = state.sortBy || 'newest';

    // Apply Peace Mode filter - filter out negative sentiment comments
    if (state.peaceMode) {
      // Check if comments have been enriched with sentiment metadata
      const hasAIMetadata = comments.some(c => c.sentiment !== undefined);

      if (hasAIMetadata) {
        // Filter using sentiment field - hide negative sentiment comments
        comments = comments.filter(c => {
          // If has sentiment metadata, filter by it
          if (c.sentiment) {
            return c.sentiment !== 'negative';
          }
          // Fallback: also filter isHarmful
          return !c.isHarmful;
        });
      } else if (state.aiInsights?.status === 'success') {
        // Fallback: Use topic-based filtering if comments don't have sentiment field
        const analyzedComments = state.aiInsights.analyzedComments || [];
        const topics = state.aiInsights.topics || [];

        // Collect comment IDs from negative sentiment topics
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

        // Filter out negative comments
        if (negativeCommentIds.size > 0) {
          comments = comments.filter(c => !negativeCommentIds.has(c.id));
        }
      }
    }

    // Apply category filter
    if (categoryFilter) {
      comments = comments.filter(comment => {
        const categories = comment.categories || [];
        return categories.some(cat =>
          cat.toLowerCase() === categoryFilter.toLowerCase()
        );
      });
    }

    // Apply min likes filter
    if (minLikes > 0) {
      comments = comments.filter(comment => (comment.likes || 0) >= minLikes);
    }

    // Apply min replies filter
    if (minReplies > 0) {
      comments = comments.filter(comment => (comment.replyCount || 0) >= minReplies);
    }

    // Apply time filter
    if (timeFilter !== 'all') {
      const now = new Date();
      const cutoffDate = this.getTimeFilterCutoff(timeFilter, now);
      if (cutoffDate) {
        comments = comments.filter(comment => {
          const commentDate = this.parseCommentDate(comment);
          return commentDate && commentDate >= cutoffDate;
        });
      }
    }

    // Apply search query filter
    if (query) {
      comments = comments.filter(comment => {
        const text = (comment.text || '').toLowerCase();
        const author = (comment.author || '').toLowerCase();
        return text.includes(query) || author.includes(query);
      });
    }

    // Apply sorting
    comments = this.sortComments(comments, sortBy);

    return comments;
  }

  /**
   * Obtem data de corte para filtro de tempo
   * @private
   * @param {string} timeFilter
   * @param {Date} now
   * @returns {Date|null}
   */
  getTimeFilterCutoff(timeFilter, now) {
    const cutoff = new Date(now);
    switch (timeFilter) {
      case 'today':
        cutoff.setHours(0, 0, 0, 0);
        return cutoff;
      case 'week':
        cutoff.setDate(cutoff.getDate() - 7);
        return cutoff;
      case 'month':
        cutoff.setMonth(cutoff.getMonth() - 1);
        return cutoff;
      case 'year':
        cutoff.setFullYear(cutoff.getFullYear() - 1);
        return cutoff;
      default:
        return null;
    }
  }

  /**
   * Parseia data do comentario a partir de timestamp ou texto relativo
   * @private
   * @param {Object} comment
   * @returns {Date|null}
   */
  parseCommentDate(comment) {
    // Try timestamp first
    if (comment.timestamp) {
      const date = new Date(comment.timestamp);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }

    // Try to parse relative time string (e.g., "2 days ago", "1 month ago")
    const timeText = comment.publishedTimeText || comment.time || '';
    if (!timeText) return null;

    const now = new Date();
    const match = timeText.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/i);
    if (match) {
      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();
      const result = new Date(now);

      switch (unit) {
        case 'second':
          result.setSeconds(result.getSeconds() - amount);
          break;
        case 'minute':
          result.setMinutes(result.getMinutes() - amount);
          break;
        case 'hour':
          result.setHours(result.getHours() - amount);
          break;
        case 'day':
          result.setDate(result.getDate() - amount);
          break;
        case 'week':
          result.setDate(result.getDate() - amount * 7);
          break;
        case 'month':
          result.setMonth(result.getMonth() - amount);
          break;
        case 'year':
          result.setFullYear(result.getFullYear() - amount);
          break;
      }
      return result;
    }

    return null;
  }

  /**
   * Ordena comentarios pelo criterio especificado
   * @private
   * @param {Array} comments
   * @param {string} sortBy
   * @returns {Array}
   */
  sortComments(comments, sortBy) {
    const sorted = [...comments];

    switch (sortBy) {
      case 'newest':
        sorted.sort((a, b) => {
          const dateA = this.parseCommentDate(a);
          const dateB = this.parseCommentDate(b);
          if (!dateA && !dateB) return 0;
          if (!dateA) return 1;
          if (!dateB) return -1;
          return dateB.getTime() - dateA.getTime();
        });
        break;
      case 'oldest':
        sorted.sort((a, b) => {
          const dateA = this.parseCommentDate(a);
          const dateB = this.parseCommentDate(b);
          if (!dateA && !dateB) return 0;
          if (!dateA) return 1;
          if (!dateB) return -1;
          return dateA.getTime() - dateB.getTime();
        });
        break;
      case 'likes':
        sorted.sort((a, b) => (b.likes || 0) - (a.likes || 0));
        break;
      case 'replies':
        sorted.sort((a, b) => (b.replyCount || 0) - (a.replyCount || 0));
        break;
    }

    return sorted;
  }

  /**
   * Renderiza estado vazio
   * @private
   */
  renderEmptyState() {
    const t = this.t;

    this.container.innerHTML = `
      <div class="seryon-empty-state">
        <span class="material-icons">chat_bubble_outline</span>
        <p>${t('overlay.no_comments')}</p>
        <button class="seryon-primary-chip" id="extractFromView">
          <span class="material-icons">download</span>
          ${t('overlay.extract.button')}
        </button>
      </div>
    `;

    // Handler para botao de extrair
    const extractBtn = this.container.querySelector('#extractFromView');
    extractBtn?.addEventListener('click', () => {
      this.controller.startExtraction();
    });
  }

  /**
   * Esconde a view
   */
  hide() {
    super.hide();
    this.cleanup();
  }

  /**
   * Limpa recursos
   * @private
   */
  cleanup() {
    // Destroi observer
    if (this.scrollObserver) {
      this.scrollObserver.disconnect();
      this.scrollObserver = null;
    }

    // Destroi cards
    for (const card of this.commentCards) {
      card.destroy?.();
    }
    this.commentCards = [];
  }

  /**
   * Destroi a view
   */
  destroy() {
    this.cleanup();
    super.destroy();
  }
}
