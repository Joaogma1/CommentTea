/**
 * ToneView - Seryon Extension
 *
 * View para exibir analise de sentimento dos comentarios.
 *
 * @module overlay/views/ToneView
 */

import { IView } from './IView.js';

/**
 * @class ToneView
 * @extends IView
 * @description View que exibe analise de sentimento (tom) dos comentarios.
 */
export class ToneView extends IView {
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

    this.renderInsights(insights);
  }

  /**
   * Renderiza quando nao ha analise
   * @private
   */
  renderNoAnalysis() {
    const t = this.t;

    this.container.innerHTML = `
      <div class="seryon-empty-state">
        <span class="material-icons">psychology</span>
        <p>${t('ai.no_analysis')}</p>
        <button class="seryon-primary-chip" id="startAnalysisFromTone">
          <span class="material-icons">auto_awesome</span>
          ${t('ai.analyze_button')}
        </button>
      </div>
    `;

    const btn = this.container.querySelector('#startAnalysisFromTone');
    btn?.addEventListener('click', () => this.startAnalysis());
  }

  /**
   * Renderiza insights de sentimento
   * @private
   * @param {Object} insights - AIInsights
   */
  renderInsights(insights) {
    const t = this.t;
    const summary = insights.summary || {};
    const sentiment = insights.sentiment || {};

    // Calcula cor baseada no sentimento
    const sentimentColor = this.getSentimentColor(summary.overall_sentiment);
    const scorePercent = ((summary.sentiment_score + 1) / 2 * 100).toFixed(0);

    this.container.innerHTML = `
      <div class="seryon-tone-view">
        <!-- Resumo Principal -->
        <div class="seryon-tone-summary" style="--sentiment-color: ${sentimentColor}">
          <div class="seryon-tone-score">
            <div class="score-circle">
              <span class="score-value">${scorePercent}%</span>
              <span class="score-label">${t('ai.sentiment.' + summary.overall_sentiment) || summary.overall_sentiment}</span>
            </div>
          </div>
          <div class="seryon-tone-insight">
            <span class="material-icons">lightbulb</span>
            <p>${summary.key_insight || t('ai.no_analysis')}</p>
          </div>
        </div>

        <!-- Breakdown de Sentimento -->
        <div class="seryon-sentiment-breakdown">
          <h4>${t('overlay.stats.total')} Breakdown</h4>
          <div class="seryon-sentiment-bars">
            <div class="seryon-sentiment-bar positive">
              <div class="bar-fill" style="width: ${sentiment.positive_percentage || 0}%"></div>
              <span class="bar-label">
                <span class="material-icons">sentiment_satisfied</span>
                ${t('ai.sentiment.positive')} ${sentiment.positive_percentage || 0}%
              </span>
            </div>
            <div class="seryon-sentiment-bar neutral">
              <div class="bar-fill" style="width: ${sentiment.neutral_percentage || 0}%"></div>
              <span class="bar-label">
                <span class="material-icons">sentiment_neutral</span>
                ${t('ai.sentiment.neutral')} ${sentiment.neutral_percentage || 0}%
              </span>
            </div>
            <div class="seryon-sentiment-bar negative">
              <div class="bar-fill" style="width: ${sentiment.negative_percentage || 0}%"></div>
              <span class="bar-label">
                <span class="material-icons">sentiment_dissatisfied</span>
                ${t('ai.sentiment.negative')} ${sentiment.negative_percentage || 0}%
              </span>
            </div>
          </div>
        </div>

        <!-- Recomendacoes -->
        ${this.renderRecommendations(insights.recommendations)}

        <!-- Metadata -->
        <div class="seryon-analysis-meta">
          <span class="material-icons">schedule</span>
          Analyzed ${this.formatTimeAgo(insights.analyzedAt)}
          (${insights.commentsAnalyzed} comments)
        </div>
      </div>
    `;
  }

  /**
   * Renderiza recomendacoes
   * @private
   * @param {Object} recommendations
   * @returns {string}
   */
  renderRecommendations(recommendations) {
    const t = this.t;

    if (!recommendations) return '';

    const opportunities = recommendations.content_opportunities || [];
    const concerns = recommendations.audience_concerns || [];

    if (opportunities.length === 0 && concerns.length === 0) return '';

    let html = '<div class="seryon-recommendations">';

    if (opportunities.length > 0) {
      html += `
        <div class="seryon-rec-section opportunities">
          <h4><span class="material-icons">tips_and_updates</span> ${t('ai.recommendations.opportunities')}</h4>
          <ul>
            ${opportunities.map(item => `<li>${this.escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    if (concerns.length > 0) {
      html += `
        <div class="seryon-rec-section concerns">
          <h4><span class="material-icons">warning</span> ${t('ai.recommendations.concerns')}</h4>
          <ul>
            ${concerns.map(item => `<li>${this.escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    html += '</div>';
    return html;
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
      neutral: 'var(--app-muted)',
      mixed: 'var(--color-warning)'
    };
    return colors[sentiment] || colors.neutral;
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

    // Trigger analysis from controller
    if (this.controller.geminiService) {
      try {
        const insights = await this.controller.geminiService.analyze(state.extractionResult);
        this.controller.stateManager.setAIInsights(insights);
      } catch (error) {
        console.error('[ToneView] Analysis failed:', error);
      }
    }
  }

  /**
   * Atualiza a view
   * @param {Object} state - Novo estado
   */
  update(state) {
    if (!this.isVisible || !this.container) return;

    // Re-render if insights changed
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
