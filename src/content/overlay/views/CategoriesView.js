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

    if (topics.length === 0) {
      this.container.innerHTML = `
        <div class="seryon-empty-state">
          <span class="material-icons">category</span>
          <p>No topics identified in the analysis</p>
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

        <div class="seryon-topics-list">
          ${sortedTopics.map(topic => this.renderTopicCard(topic, maxCount)).join('')}
        </div>

        <!-- Metadata -->
        <div class="seryon-analysis-meta">
          <span class="material-icons">schedule</span>
          Analyzed ${this.formatTimeAgo(insights.analyzedAt)}
        </div>
      </div>
    `;
  }

  /**
   * Renderiza card de topico
   * @private
   * @param {Object} topic
   * @param {number} maxCount
   * @returns {string}
   */
  renderTopicCard(topic, maxCount) {
    const percentage = Math.round((topic.count / maxCount) * 100);
    const sentimentColor = this.getSentimentColor(topic.sentiment);
    const sentimentIcon = this.getSentimentIcon(topic.sentiment);

    return `
      <div class="seryon-topic-card">
        <div class="seryon-topic-header">
          <span class="topic-name">${this.escapeHtml(topic.name)}</span>
          <span class="topic-sentiment" style="color: ${sentimentColor}">
            <span class="material-icons">${sentimentIcon}</span>
          </span>
        </div>
        <div class="seryon-topic-bar">
          <div class="bar-fill" style="width: ${percentage}%; background: ${sentimentColor}"></div>
        </div>
        <div class="seryon-topic-count">
          ${topic.count} mentions
        </div>
      </div>
    `;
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
   * Formata data relativa
   * @private
   * @param {string} isoDate
   * @returns {string}
   */
  formatTimeAgo(isoDate) {
    if (!isoDate) return 'unknown';

    const date = new Date(isoDate);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return `${Math.floor(diffMins / 1440)}d ago`;
  }

  /**
   * Escapa HTML
   * @private
   * @param {string} text
   * @returns {string}
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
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
