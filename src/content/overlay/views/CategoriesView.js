/**
 * CategoriesView - Seryon Extension
 *
 * View para exibir topicos/categorias identificados nos comentarios.
 *
 * @module overlay/views/CategoriesView
 */

import { IView } from './IView.js';

/**
 * @class CategoriesView
 * @extends IView
 * @description View que exibe topicos e categorias dos comentarios.
 */
export class CategoriesView extends IView {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   */
  constructor(controller) {
    super(controller);

    /**
     * @private
     * @type {Set}
     * @description Set of expanded topic names
     */
    this.expandedTopics = new Set();
  }

  /**
   * Renderiza a view
   * @param {HTMLElement} container - Container para renderizar
   * @param {Object} state - Estado atual
   */
  render(container, state) {
    this.container = container;
    this.isVisible = true;

    const insights = state.aiInsights;

    if (!insights || insights.status === 'error') {
      this.renderNoAnalysis();
      return;
    }

    this.renderTopics(insights);
  }

  /**
   * Renderiza quando nao ha analise
   * @private
   */
  renderNoAnalysis() {
    const t = this.t;

    this.container.innerHTML = `
      <div class="seryon-empty-state">
        <span class="material-icons">category</span>
        <p>${t('ai.no_analysis')}</p>
        <button class="seryon-primary-chip" id="startAnalysisFromCategories">
          <span class="material-icons">auto_awesome</span>
          ${t('ai.analyze_button')}
        </button>
      </div>
    `;

    const btn = this.container.querySelector('#startAnalysisFromCategories');
    btn?.addEventListener('click', () => this.startAnalysis());
  }

  /**
   * Renderiza topicos
   * @private
   * @param {Object} insights - AIInsights
   */
  renderTopics(insights) {
    const t = this.t;
    const topics = insights.topics || [];
    const analyzedComments = insights.analyzedComments || [];

    if (topics.length === 0) {
      this.container.innerHTML = `
        <div class="seryon-empty-state">
          <span class="material-icons">category</span>
          <p>${t('ai.topics.no_topics')}</p>
        </div>
      `;
      return;
    }

    // Ordena por count
    const sortedTopics = [...topics].sort((a, b) => (b.count || 0) - (a.count || 0));
    const maxCount = sortedTopics[0]?.count || 1;

    this.container.innerHTML = `
      <div class="seryon-categories-view">
        <h3 class="seryon-view-title">
          <span class="material-icons">category</span>
          ${t('ai.topics.title')}
        </h3>

        <p class="seryon-view-hint">
          <span class="material-icons">touch_app</span>
          ${t('ai.topics.click_to_expand')}
        </p>

        <div class="seryon-topics-list">
          ${sortedTopics.map(topic => this.renderTopicCard(topic, maxCount, analyzedComments)).join('')}
        </div>

        <!-- Metadata -->
        <div class="seryon-analysis-meta">
          <span class="material-icons">schedule</span>
          ${t('ai.analyzed_at', { time: this.formatTimeAgo(insights.analyzedAt) })}
        </div>
      </div>
    `;

    // Setup click handlers for topic expansion
    this.setupTopicHandlers(analyzedComments);
  }

  /**
   * Renderiza card de topico
   * @private
   * @param {Object} topic
   * @param {number} maxCount
   * @param {Array} analyzedComments
   * @returns {string}
   */
  renderTopicCard(topic, maxCount, analyzedComments) {
    const t = this.t;
    const percentage = Math.round((topic.count / maxCount) * 100);
    const sentimentColor = this.getSentimentColor(topic.sentiment);
    const sentimentIcon = this.getSentimentIcon(topic.sentiment);
    const isExpanded = this.expandedTopics.has(topic.name);
    const commentIds = Array.isArray(topic.comment_ids) ? topic.comment_ids : [];
    const hasComments = commentIds.length > 0 && analyzedComments.length > 0;

    // Get related comments for this topic
    const relatedComments = hasComments
      ? commentIds.map(idx => analyzedComments[idx]).filter(Boolean)
      : [];

    return `
      <div class="seryon-topic-card ${isExpanded ? 'expanded' : ''}" data-topic-name="${this.escapeHtml(topic.name)}">
        <div class="seryon-topic-header" style="cursor: ${hasComments ? 'pointer' : 'default'}">
          <span class="topic-name">${this.escapeHtml(topic.name)}</span>
          <div class="topic-header-right">
            <span class="topic-sentiment" style="color: ${sentimentColor}">
              <span class="material-icons">${sentimentIcon}</span>
            </span>
            ${hasComments ? `<span class="material-icons topic-expand-icon">${isExpanded ? 'expand_less' : 'expand_more'}</span>` : ''}
          </div>
        </div>
        <div class="seryon-topic-bar">
          <div class="bar-fill" style="width: ${percentage}%; background: ${sentimentColor}"></div>
        </div>
        <div class="seryon-topic-count">
          ${t('ai.topics.mentions', { count: topic.count })}
          ${hasComments ? `<span class="topic-comments-hint">(${relatedComments.length})</span>` : ''}
        </div>

        <div class="seryon-topic-actions">
          <button class="seryon-small-btn seryon-topic-view-btn" data-action="view-category" title="${t('ai.topics.view_comments')}">
            <span class="material-icons">visibility</span>
            ${t('ai.topics.view_comments')}
          </button>
        </div>

        ${isExpanded && hasComments ? this.renderTopicComments(relatedComments) : ''}
      </div>
    `;
  }

  /**
   * Renderiza comentarios relacionados a um topico
   * @private
   * @param {Array} comments
   * @returns {string}
   */
  renderTopicComments(comments) {
    const t = this.t;

    if (comments.length === 0) return '';

    // Limit to first 5 comments, show "more" link if needed
    const displayComments = comments.slice(0, 5);
    const remaining = comments.length - 5;

    return `
      <div class="seryon-topic-comments">
        <h5 class="topic-comments-title">
          <span class="material-icons">comment</span>
          ${t('ai.topics.related_comments')}
        </h5>
        <div class="topic-comments-list">
          ${displayComments.map(comment => this.renderTopicComment(comment)).join('')}
        </div>
        ${remaining > 0 ? `
          <div class="topic-comments-more">
            ${t('ai.topics.show_more', { count: remaining })}
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Renderiza um comentario compacto dentro de um topico
   * @private
   * @param {Object} comment
   * @returns {string}
   */
  renderTopicComment(comment) {
    const text = (comment.text || '').substring(0, 150);
    const author = comment.author || 'Unknown';
    const likes = comment.likes || 0;

    return `
      <div class="seryon-topic-comment" data-comment-id="${comment.id || ''}">
        <div class="topic-comment-header">
          <span class="topic-comment-author">${this.escapeHtml(author)}</span>
          <span class="topic-comment-likes">
            <span class="material-icons">thumb_up</span>
            ${likes}
          </span>
        </div>
        <p class="topic-comment-text">${this.escapeHtml(text)}${text.length >= 150 ? '...' : ''}</p>
      </div>
    `;
  }

  /**
   * Setup click handlers for topic expansion
   * @private
   * @param {Array} analyzedComments
   */
  setupTopicHandlers(analyzedComments) {
    const topicCards = this.container.querySelectorAll('.seryon-topic-card');

    topicCards.forEach(card => {
      const header = card.querySelector('.seryon-topic-header');
      const topicName = card.dataset.topicName;
      const hasExpandIcon = card.querySelector('.topic-expand-icon');

      if (header && hasExpandIcon) {
        header.addEventListener('click', () => {
          this.toggleTopic(topicName);
        });
      }

      // Setup "View Comments" button handler
      const viewBtn = card.querySelector('[data-action="view-category"]');
      if (viewBtn) {
        viewBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.navigateToCategory(topicName);
        });
      }
    });

    // Setup click handlers for "go to comment" on topic comments
    const topicComments = this.container.querySelectorAll('.seryon-topic-comment[data-comment-id]');
    topicComments.forEach(commentEl => {
      const commentId = commentEl.dataset.commentId;
      if (commentId) {
        commentEl.style.cursor = 'pointer';
        commentEl.addEventListener('click', async () => {
          // Find the comment data
          const comment = analyzedComments.find(c => c.id === commentId);
          await this.controller.navigateToComment(commentId, comment);
        });
      }
    });
  }

  /**
   * Navega para AllCommentsView com filtro de categoria
   * @private
   * @param {string} categoryName - Nome da categoria para filtrar
   */
  navigateToCategory(categoryName) {
    this.controller.stateManager.setCategoryFilter(categoryName);
    this.controller.stateManager.setActiveView('all');
  }

  /**
   * Toggle topic expansion
   * @private
   * @param {string} topicName
   */
  toggleTopic(topicName) {
    if (this.expandedTopics.has(topicName)) {
      this.expandedTopics.delete(topicName);
    } else {
      this.expandedTopics.add(topicName);
    }

    // Re-render the view with current state
    const state = this.getState();
    if (state.aiInsights) {
      this.renderTopics(state.aiInsights);
    }
  }

  /**
   * Retorna cor para sentimento
   * @private
   * @param {string} sentiment
   * @returns {string}
   */
  getSentimentColor(sentiment) {
    const colors = {
      positive: 'var(--color-success)',
      negative: 'var(--color-error)',
      neutral: 'var(--app-muted)'
    };
    return colors[sentiment] || colors.neutral;
  }

  /**
   * Retorna icone para sentimento
   * @private
   * @param {string} sentiment
   * @returns {string}
   */
  getSentimentIcon(sentiment) {
    const icons = {
      positive: 'sentiment_satisfied',
      negative: 'sentiment_dissatisfied',
      neutral: 'sentiment_neutral'
    };
    return icons[sentiment] || icons.neutral;
  }

  /**
   * Inicia analise AI
   * @private
   */
  async startAnalysis() {
    const state = this.getState();
    if (!state.extractionResult) return;

    if (this.controller.geminiService) {
      try {
        const insights = await this.controller.geminiService.analyze(state.extractionResult);
        this.controller.stateManager.setAIInsights(insights);
      } catch (error) {
        console.error('[CategoriesView] Analysis failed:', error);
      }
    }
  }

  /**
   * Atualiza a view
   * @param {Object} state - Novo estado
   */
  update(state) {
    if (!this.isVisible || !this.container) return;

    if (state.aiInsights !== this._lastInsights) {
      this._lastInsights = state.aiInsights;
      this.render(this.container, state);
    }
  }

  /**
   * Destroi a view
   */
  destroy() {
    super.destroy();
  }
}
