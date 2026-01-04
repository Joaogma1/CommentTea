/**
 * AIInsights Model - Seryon Extension
 *
 * Modelo para armazenar resultados da analise de comentarios com Gemini AI.
 *
 * @module models/AIInsights
 */

/**
 * @class AIInsights
 * @description Representa os insights gerados pela analise AI de comentarios.
 */
export class AIInsights {
  /**
   * @constructor
   * @param {Object} data - Dados da analise AI
   */
  constructor(data = {}) {
    /**
     * @public
     * @type {string}
     * @description ID do video analisado
     */
    this.videoId = data.videoId || '';

    /**
     * @public
     * @type {string}
     * @description Chave da extracao associada
     */
    this.extractionKey = data.extractionKey || '';

    /**
     * @public
     * @type {string}
     * @description Data/hora da analise (ISO 8601)
     */
    this.analyzedAt = data.analyzedAt || new Date().toISOString();

    /**
     * @public
     * @type {string}
     * @description Modelo usado na analise
     */
    this.model = data.model || 'gemini-2.5-flash';

    /**
     * @public
     * @type {Object}
     * @description Resumo geral da analise
     */
    this.summary = data.summary || {
      overall_sentiment: 'neutral',
      sentiment_score: 0,
      key_insight: ''
    };

    /**
     * @public
     * @type {Object}
     * @description Breakdown de sentimentos
     */
    this.sentiment = data.sentiment || {
      positive_percentage: 0,
      negative_percentage: 0,
      neutral_percentage: 100
    };

    /**
     * @public
     * @type {Array}
     * @description Topicos identificados
     */
    this.topics = data.topics || [];

    /**
     * @public
     * @type {Array}
     * @description Segmentos de audiencia identificados
     */
    this.audienceSegments = data.audienceSegments || [];

    /**
     * @public
     * @type {Object}
     * @description Recomendacoes para o criador
     */
    this.recommendations = data.recommendations || {
      content_opportunities: [],
      audience_concerns: []
    };

    /**
     * @public
     * @type {string}
     * @description Status da analise: success, error, partial
     */
    this.status = data.status || 'success';

    /**
     * @public
     * @type {string|null}
     * @description Mensagem de erro se houver
     */
    this.error = data.error || null;

    /**
     * @public
     * @type {number}
     * @description Numero de comentarios analisados
     */
    this.commentsAnalyzed = data.commentsAnalyzed || 0;

    /**
     * @public
     * @type {Array}
     * @description Comentarios analisados (para expansao de topicos)
     * Formato minimizado: [{id, text, author, likes}] para economia de storage
     */
    this.analyzedComments = data.analyzedComments || [];

    /**
     * @public
     * @type {string}
     * @description Hash SHA-256 do conteudo dos comentarios para deteccao de mudancas
     */
    this.contentHash = data.contentHash || '';

    /**
     * @public
     * @type {Array}
     * @description Metadata por comentario (idx, categories, isHarmful, suggestedResponse)
     */
    this.commentsMeta = data.commentsMeta || [];
  }

  /**
   * Gera chave de storage para este insight
   * @returns {string}
   */
  get storageKey() {
    return `seryon_ai_insights_${this.videoId}`;
  }

  /**
   * Verifica se a analise foi bem sucedida
   * @returns {boolean}
   */
  get isSuccess() {
    return this.status === 'success';
  }

  /**
   * Retorna cor baseada no sentimento geral
   * @returns {string}
   */
  get sentimentColor() {
    const sentiment = this.summary.overall_sentiment;
    const colors = {
      positive: '#4caf50',
      negative: '#f44336',
      neutral: '#9e9e9e',
      mixed: '#ff9800'
    };
    return colors[sentiment] || colors.neutral;
  }

  /**
   * Converte para objeto JSON
   * @returns {Object}
   */
  toJSON() {
    return {
      videoId: this.videoId,
      extractionKey: this.extractionKey,
      analyzedAt: this.analyzedAt,
      model: this.model,
      summary: this.summary,
      sentiment: this.sentiment,
      topics: this.topics,
      audienceSegments: this.audienceSegments,
      recommendations: this.recommendations,
      status: this.status,
      error: this.error,
      commentsAnalyzed: this.commentsAnalyzed,
      analyzedComments: this.analyzedComments,
      contentHash: this.contentHash,
      commentsMeta: this.commentsMeta
    };
  }

  /**
   * Cria instancia a partir de objeto JSON
   * @param {Object} json - Objeto JSON
   * @returns {AIInsights}
   */
  static fromJSON(json) {
    return new AIInsights(json);
  }
}
