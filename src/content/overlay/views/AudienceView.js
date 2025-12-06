/**
 * AudienceView - Seryon Extension
 *
 * View para exibir segmentos de audiencia identificados.
 *
 * @module overlay/views/AudienceView
 */

import { IView } from './IView.js';

/**
 * @class AudienceView
 * @extends IView
 * @description View que exibe segmentos de audiencia dos comentarios.
 */
export class AudienceView extends IView {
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

    this.renderAudience(insights);
  }

  /**
   * Renderiza quando nao ha analise
   * @private
   */
  renderNoAnalysis() {
    const t = this.t;

    this.container.innerHTML = `
      <div class="seryon-empty-state">
        <span class="material-icons">group</span>
        <p>${t('ai.no_analysis')}</p>
        <button class="seryon-primary-chip" id="startAnalysisFromAudience">
          <span class="material-icons">auto_awesome</span>
          ${t('ai.analyze_button')}
        </button>
      </div>
    `;

    const btn = this.container.querySelector('#startAnalysisFromAudience');
    btn?.addEventListener('click', () => this.startAnalysis());
  }

  /**
   * Renderiza segmentos de audiencia
   * @private
   * @param {Object} insights - AIInsights
   */
  renderAudience(insights) {
    const t = this.t;
    const segments = insights.audienceSegments || [];

    if (segments.length === 0) {
      this.container.innerHTML = `
        <div class="seryon-empty-state">
          <span class="material-icons">group</span>
          <p>No audience segments identified</p>
        </div>
      `;
      return;
    }

    // Cores para segmentos
    const colors = [
      'var(--color-primary)',
      'var(--color-secondary)',
      'var(--color-accent)',
      'var(--color-info)',
      'var(--color-success)'
    ];

    this.container.innerHTML = `
      <div class="seryon-audience-view">
        <h3 class="seryon-view-title">
          <span class="material-icons">group</span>
          ${t('ai.audience.title')}
        </h3>

        <!-- Pie Chart Visualization -->
        <div class="seryon-audience-chart">
          ${this.renderPieChart(segments, colors)}
        </div>

        <!-- Segments List -->
        <div class="seryon-segments-list">
          ${segments.map((segment, index) => this.renderSegmentCard(segment, colors[index % colors.length])).join('')}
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
   * Renderiza grafico de pizza simples
   * @private
   * @param {Array} segments
   * @param {Array} colors
   * @returns {string}
   */
  renderPieChart(segments, colors) {
    // Cria grafico de pizza usando CSS conic-gradient
    let gradient = 'conic-gradient(';
    let currentAngle = 0;

    segments.forEach((segment, index) => {
      const percentage = segment.percentage || 0;
      const nextAngle = currentAngle + (percentage / 100) * 360;
      const color = colors[index % colors.length];

      if (index > 0) gradient += ', ';
      gradient += `${color} ${currentAngle}deg ${nextAngle}deg`;
      currentAngle = nextAngle;
    });

    // Completa se nao chegar a 100%
    if (currentAngle < 360) {
      gradient += `, var(--app-surface-2) ${currentAngle}deg 360deg`;
    }

    gradient += ')';

    return `
      <div class="seryon-pie-chart" style="background: ${gradient}">
        <div class="pie-center">
          <span class="material-icons">groups</span>
        </div>
      </div>
    `;
  }

  /**
   * Renderiza card de segmento
   * @private
   * @param {Object} segment
   * @param {string} color
   * @returns {string}
   */
  renderSegmentCard(segment, color) {
    return `
      <div class="seryon-segment-card">
        <div class="segment-header">
          <span class="segment-color" style="background: ${color}"></span>
          <span class="segment-name">${this.escapeHtml(segment.segment)}</span>
          <span class="segment-percentage">${segment.percentage}%</span>
        </div>
        <p class="segment-description">${this.escapeHtml(segment.characteristics || '')}</p>
      </div>
    `;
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
        console.error('[AudienceView] Analysis failed:', error);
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
