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

    const statsRow = this.createElement('div', 'seryon-stats-row');

    // Peace Mode indicator
    if (state.peaceMode && state.aiInsights?.status === 'success') {
      const peaceBadge = this.createElement('div', 'seryon-peace-mode-badge');
      peaceBadge.innerHTML = `<span class="material-icons">spa</span> ${t('settings.peace_mode')}`;
      this.container.appendChild(peaceBadge);
    }

    // Total comments
    statsRow.appendChild(this.createStatCard(
      totalCount.toLocaleString(),
      t('overlay.stats.total')
    ));

    // Showing (if filtered by search or Peace Mode)
    if ((state.searchQuery || state.peaceMode) && filteredCount !== totalCount) {
      statsRow.appendChild(this.createStatCard(
        filteredCount.toLocaleString(),
        t('overlay.stats.showing') || 'Showing'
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

      const insights = await this.controller.geminiService.analyze(state.extractionResult);
      this.controller.stateManager.setAIInsights(insights);

      // Navigate to Tone view to show results
      if (insights.status === 'success') {
        this.controller.stateManager.setActiveView('tone');
      } else {
        // Show error in button
        if (analyzeBtn) {
          analyzeBtn.disabled = false;
          analyzeBtn.innerHTML = `<span class="material-icons">error</span> ${this.t('ai.analysis_failed')}`;
          setTimeout(() => {
            analyzeBtn.innerHTML = `<span class="material-icons">psychology</span> ${this.t('ai.analyze_button')}`;
          }, 3000);
        }
      }
    } catch (error) {
      console.error('[AllCommentsView] AI analysis failed:', error);
      this.controller.stateManager.setAnalyzing(false);

      if (analyzeBtn) {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = `<span class="material-icons">psychology</span> ${this.t('ai.analyze_button')}`;
      }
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
    for (const comment of comments) {
      const card = new CommentCard(this.controller, comment);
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

    // Re-renderiza se peaceMode mudou
    if (state.peaceMode !== this._lastPeaceMode) {
      this._lastPeaceMode = state.peaceMode;
      this.render(this.container, state);
      return;
    }

    // Re-renderiza se aiInsights mudou (para Peace Mode filtering)
    if (state.aiInsights !== this._lastAiInsights) {
      this._lastAiInsights = state.aiInsights;
      if (state.peaceMode) {
        this.render(this.container, state);
        return;
      }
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
   * Obtem comentarios filtrados pela busca e Peace Mode
   * @private
   * @param {Object} state
   * @returns {Array}
   */
  getFilteredComments(state) {
    let comments = state.extractionResult?.comments || [];
    const query = (state.searchQuery || '').toLowerCase().trim();

    // Apply Peace Mode filter if enabled and AI insights are available
    if (state.peaceMode && state.aiInsights?.status === 'success') {
      const analyzedComments = state.aiInsights.analyzedComments || [];
      const topics = state.aiInsights.topics || [];

      // Collect all comment indices from positive sentiment topics
      const positiveCommentIndices = new Set();
      for (const topic of topics) {
        if (topic.sentiment === 'positive' && Array.isArray(topic.comment_ids)) {
          for (const idx of topic.comment_ids) {
            positiveCommentIndices.add(idx);
          }
        }
      }

      // Also include comments with neutral sentiment if no positive found
      if (positiveCommentIndices.size === 0) {
        for (const topic of topics) {
          if (topic.sentiment === 'neutral' && Array.isArray(topic.comment_ids)) {
            for (const idx of topic.comment_ids) {
              positiveCommentIndices.add(idx);
            }
          }
        }
      }

      // Map analyzed comment indices to actual comment IDs
      const positiveCommentIds = new Set();
      for (const idx of positiveCommentIndices) {
        const analyzedComment = analyzedComments[idx];
        if (analyzedComment?.id) {
          positiveCommentIds.add(analyzedComment.id);
        }
      }

      // Filter to only positive comments
      if (positiveCommentIds.size > 0) {
        comments = comments.filter(c => positiveCommentIds.has(c.id));
      }
    }

    // Apply search query filter
    if (!query) {
      return comments;
    }

    return comments.filter(comment => {
      const text = (comment.text || '').toLowerCase();
      const author = (comment.author || '').toLowerCase();
      return text.includes(query) || author.includes(query);
    });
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
