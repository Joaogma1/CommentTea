/**
 * GeminiService - Seryon Extension
 *
 * Servico para integracao com Gemini AI.
 * Analisa comentarios e gera insights usando a API Gemini.
 * Otimizado com formato TOON para reducao de tokens.
 *
 * @module services/ai/GeminiService
 */

import { AIInsights } from '../../models/AIInsights.js';
import { encode, decode } from '@toon-format/toon';

/**
 * @class GeminiService
 * @description Facade para integracao com Gemini AI.
 */
export class GeminiService {
  constructor() {
    /**
     * @private
     * @type {string}
     * @description URL base da API Gemini
     */
    this.API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

    /**
     * @private
     * @type {Object}
     * @description Tamanho de chunk por modelo - modelos menores precisam de batches menores
     */
    this.CHUNK_SIZE_BY_MODEL = {
      'gemini-3-pro': 500,      // Modelo maior, suporta mais contexto
      'gemini-2.5-flash': 120,  // Modelo menor, batches reduzidos
      'gemini-2.0-flash': 120   // Modelo menor, batches reduzidos
    };

    /**
     * @private
     * @type {number}
     * @description Tamanho de chunk padrao caso modelo nao esteja mapeado
     */
    this.DEFAULT_CHUNK_SIZE = 120;

    /**
     * @private
     * @type {number}
     * @description Maximo de comentarios total para analisar
     * Aumentado de 500 para 2000
     */
    this.MAX_COMMENTS = 2000;

    /**
     * @private
     * @type {number}
     * @description Tokens medios por comentario em formato TOON
     */
    this.AVG_TOKENS_PER_COMMENT = 18;

    /**
     * @private
     * @type {number}
     * @description Limite seguro de tokens de entrada para Gemini
     */
    this.MAX_INPUT_TOKENS = 30000;

    /**
     * @private
     * @type {number}
     * @description TTL do cache em milissegundos (1 hora)
     */
    this.CACHE_TTL_MS = 60 * 60 * 1000;

    /**
     * @private
     * @type {number}
     * @description Percentual minimo de mudanca para re-analisar (20%)
     */
    this.CHANGE_THRESHOLD = 20;

    /**
     * @private
     * @type {string}
     * @description Salt para derivacao de chave
     */
    this.CRYPTO_SALT = 'seryon-crypto-salt-v1';

    /**
     * @private
     * @type {number}
     * @description Maximo de requisicoes paralelas para evitar rate limiting
     */
    this.MAX_CONCURRENT_REQUESTS = 3;

    /**
     * @private
     * @type {number}
     * @description Tamanho minimo de chunk antes de desistir de re-chunking
     */
    this.MIN_CHUNK_SIZE = 50;

    /**
     * @private
     * @type {number}
     * @description Profundidade maxima de recursao para re-chunking
     */
    this.MAX_RECHUNK_DEPTH = 3;

    /**
     * @private
     * @type {number}
     * @description Delay entre batches para evitar rate limiting (ms)
     */
    this.BATCH_DELAY_MS = 500;

    /**
     * @private
     * @type {number}
     * @description Maximo de retries por chunk em caso de rate limiting (429)
     */
    this.MAX_RATE_LIMIT_RETRIES = 3;

    /**
     * @private
     * @type {number}
     * @description Delay padrao para retry caso API nao especifique (ms)
     */
    this.DEFAULT_RETRY_DELAY_MS = 5000;

    /**
     * @private
     * @type {Function|null}
     * @description Callback para notificar progresso ao UI
     */
    this.progressCallback = null;
  }

  /**
   * Retorna o tamanho de chunk apropriado para o modelo
   * @param {string} model - Nome do modelo Gemini
   * @returns {number} - Tamanho do chunk em numero de comentarios
   */
  getChunkSizeForModel(model) {
    return this.CHUNK_SIZE_BY_MODEL[model] || this.DEFAULT_CHUNK_SIZE;
  }

  /**
   * Extrai o delay de retry sugerido pela API em caso de rate limiting
   * @param {Object} errorData - Dados do erro retornado pela API
   * @returns {number} - Delay em segundos
   */
  extractRetryDelay(errorData) {
    // Tenta extrair do campo "Please retry in X.XXXs" na mensagem
    const message = errorData?.error?.message || '';
    const messageMatch = message.match(/retry in (\d+(?:\.\d+)?)/i);
    if (messageMatch) {
      return Math.ceil(parseFloat(messageMatch[1]));
    }

    // Tenta extrair do campo retryDelay nos details
    const details = errorData?.error?.details || [];
    const retryInfo = details.find(d => d['@type']?.includes('RetryInfo'));
    if (retryInfo?.retryDelay) {
      const seconds = parseInt(retryInfo.retryDelay);
      if (!isNaN(seconds)) {
        return seconds;
      }
    }

    // Retorna delay padrao
    return Math.ceil(this.DEFAULT_RETRY_DELAY_MS / 1000);
  }

  /**
   * Notifica o callback de progresso se disponivel
   * @param {string} event - Tipo de evento (rate_limited, processing_batch, etc)
   * @param {Object} data - Dados do evento
   */
  notifyProgress(event, data = {}) {
    if (typeof this.progressCallback === 'function') {
      try {
        this.progressCallback(event, data);
      } catch (error) {
        console.warn('[GeminiService] Progress callback error:', error);
      }
    }
  }

  /**
   * Analisa comentarios de uma extracao
   * Implementa cache-first com deteccao de mudancas para reduzir chamadas API
   * @param {Object} extractionResult - Resultado da extracao
   * @param {Function|null} progressCallback - Callback para notificar progresso ao UI
   * @returns {Promise<AIInsights>}
   */
  async analyze(extractionResult, progressCallback = null) {
    console.log('[GeminiService] Starting analysis...');

    // Armazena callback para notificar progresso
    this.progressCallback = progressCallback;

    try {
      const allComments = extractionResult.comments || [];
      const videoMetadata = extractionResult.metadata || extractionResult.videoMetadata || {};
      const videoId = extractionResult.videoId || videoMetadata.videoId;

      // 1. Verifica cache primeiro
      const cachedInsights = await this.loadInsights(videoId);
      if (cachedInsights && this.isCacheValid(cachedInsights)) {
        const changePercentage = this.calculateChangePercentage(
          cachedInsights.analyzedComments || [],
          allComments
        );

        // Se menos de CHANGE_THRESHOLD% de mudanca, retorna cache
        if (changePercentage < this.CHANGE_THRESHOLD) {
          console.log(`[GeminiService] Using cached insights (${changePercentage}% change, threshold: ${this.CHANGE_THRESHOLD}%)`);
          return cachedInsights;
        }

        console.log(`[GeminiService] ${changePercentage}% change detected (>= ${this.CHANGE_THRESHOLD}%), re-analyzing...`);
      }

      // 2. Obtem e descriptografa chave API
      const apiKey = await this.getDecryptedApiKey();
      if (!apiKey) {
        throw this.createError('no_api_key', 'API key not configured');
      }

      // 3. Sample and prepare comments
      const sampledComments = this.sampleComments(allComments, this.MAX_COMMENTS);

      // 4. Obtem modelo selecionado e idioma do usuario
      const model = await this.getSelectedModel();
      const userLanguage = await this.getUserLanguage();

      // 4.5. Busca contexto do video (descricao + legendas)
      const videoContext = await this.fetchVideoContext(videoId, videoMetadata);

      // 5. Determina tamanho de chunk baseado no modelo
      const chunkSize = this.getChunkSizeForModel(model);
      console.log(`[GeminiService] Using chunk size ${chunkSize} for model ${model}`);

      // 6. Use chunking for large comment sets
      let insights;
      if (sampledComments.length <= chunkSize) {
        // Single batch - direct analysis (maioria dos videos)
        console.log('[GeminiService] Single batch analysis:', sampledComments.length, 'comments');
        insights = await this.analyzeBatch(apiKey, model, videoMetadata, sampledComments, userLanguage, videoContext);
      } else {
        // Multiple batches - chunk and merge
        console.log('[GeminiService] Chunked analysis:', sampledComments.length, 'comments in', Math.ceil(sampledComments.length / chunkSize), 'batches');
        insights = await this.analyzeWithChunking(apiKey, model, videoMetadata, sampledComments, userLanguage, videoContext, chunkSize);
      }

      // 6. Gera hash do conteudo para cache futuro
      const contentHash = await this.generateContentHash(sampledComments);

      // 7. Cria AIInsights com comentarios minimizados para economia de storage
      const aiInsights = new AIInsights({
        videoId: videoId,
        extractionKey: extractionResult.storageKey,
        model: model,
        commentsAnalyzed: sampledComments.length,
        analyzedComments: this.minimizeCommentsForStorage(sampledComments),
        contentHash: contentHash,
        ...insights
      });

      // 8. Salva no storage
      await this.storeInsights(aiInsights);

      console.log('[GeminiService] Analysis complete');
      return aiInsights;

    } catch (error) {
      console.error('[GeminiService] Analysis failed:', error);

      // Retorna insights com erro
      return new AIInsights({
        videoId: extractionResult.videoId,
        status: 'error',
        error: error.message
      });
    }
  }

  /**
   * Busca contexto do video (descricao + legendas) para enriquecer analise AI
   * @private
   * @param {string} videoId - ID do video
   * @param {Object} videoMetadata - Metadados do video
   * @returns {Promise<Object|null>}
   */
  async fetchVideoContext(videoId, videoMetadata) {
    const context = {};

    try {
      // Adiciona descricao se disponivel
      if (videoMetadata.description) {
        context.description = videoMetadata.description;
        console.log('[GeminiService] Added video description to context');
      }

      // Tenta buscar legendas (requer OAuth)
      try {
        const { YouTubeCaptionsService } = await import('../youtube/YouTubeCaptionsService.js');
        const captionsService = new YouTubeCaptionsService();
        const captions = await captionsService.getCaptions(videoId);

        if (captions && captions.text) {
          context.captions = captions.text;
          console.log(`[GeminiService] Added captions to context (${captions.language})`);
        }
      } catch (captionError) {
        console.log('[GeminiService] Could not fetch captions:', captionError.message);
        // Continua sem legendas - nao e erro critico
      }

      return Object.keys(context).length > 0 ? context : null;
    } catch (error) {
      console.warn('[GeminiService] Failed to fetch video context:', error);
      return null;
    }
  }

  /**
   * Analisa um batch de comentarios
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {Array} comments - Comentarios a analisar
   * @param {string} language - Idioma para resposta
   * @param {Object|null} videoContext - Contexto do video (descricao, legendas)
   * @returns {Promise<Object>}
   */
  async analyzeBatch(apiKey, model, videoMetadata, comments, language, videoContext = null) {
    const toonComments = this.prepareToonComments(comments);
    const prompt = this.buildPrompt(videoMetadata, toonComments, language, videoContext);
    const response = await this.callAPI(apiKey, model, prompt);
    return this.parseResponse(response);
  }

  /**
   * Analisa comentarios com chunking paralelo
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {Array} comments - Todos os comentarios
   * @param {string} language - Idioma para resposta
   * @param {Object|null} videoContext - Contexto do video (descricao, legendas)
   * @param {number} chunkSize - Tamanho do chunk baseado no modelo
   * @returns {Promise<Object>}
   */
  async analyzeWithChunking(apiKey, model, videoMetadata, comments, language, videoContext = null, chunkSize = 120) {
    // Split into chunks using model-specific chunk size
    const chunks = [];
    for (let i = 0; i < comments.length; i += chunkSize) {
      chunks.push(comments.slice(i, i + chunkSize));
    }

    console.log(`[GeminiService] Processing ${chunks.length} chunks in parallel (max ${this.MAX_CONCURRENT_REQUESTS} concurrent)...`);

    // Processa chunks em paralelo com re-chunking automatico
    const batchResults = await this.processChunksInParallel(
      chunks, apiKey, model, videoMetadata, language, videoContext
    );

    if (batchResults.length === 0) {
      throw this.createError('all_chunks_failed', 'All analysis chunks failed');
    }

    // Achata resultados (pode ter arrays aninhados de re-chunking)
    const flatResults = this.flattenResults(batchResults);
    console.log(`[GeminiService] Merging ${flatResults.length} results...`);

    // Merge results
    return this.mergeResults(flatResults);
  }

  /**
   * Merge resultados de multiplos batches
   * @private
   * @param {Array} results - Resultados de cada batch
   * @returns {Object}
   */
  mergeResults(results) {
    console.log('[GeminiService] Merging', results.length, 'batch results...');

    // Average sentiment scores
    let totalScore = 0;
    let posTotal = 0, negTotal = 0, neuTotal = 0;
    const allTopics = new Map();
    const allSegments = new Map();
    const allOpportunities = new Set();
    const allConcerns = new Set();

    for (const r of results) {
      if (r.summary?.sentiment_score != null) {
        totalScore += r.summary.sentiment_score;
      }
      if (r.sentiment) {
        posTotal += r.sentiment.positive_percentage || 0;
        negTotal += r.sentiment.negative_percentage || 0;
        neuTotal += r.sentiment.neutral_percentage || 0;
      }

      // Merge topics
      if (r.topics) {
        for (const topic of r.topics) {
          const existing = allTopics.get(topic.name);
          if (existing) {
            existing.count += topic.count || 1;
          } else {
            allTopics.set(topic.name, { ...topic });
          }
        }
      }

      // Merge segments
      if (r.audienceSegments) {
        for (const seg of r.audienceSegments) {
          const existing = allSegments.get(seg.segment);
          if (existing) {
            existing.percentage = Math.round((existing.percentage + (seg.percentage || 0)) / 2);
          } else {
            allSegments.set(seg.segment, { ...seg });
          }
        }
      }

      // Merge recommendations (ensure arrays before iterating)
      const opportunities = Array.isArray(r.recommendations?.content_opportunities)
        ? r.recommendations.content_opportunities
        : [];
      for (const opp of opportunities) {
        if (typeof opp === 'string' && opp.trim()) {
          allOpportunities.add(opp);
        }
      }
      const concerns = Array.isArray(r.recommendations?.audience_concerns)
        ? r.recommendations.audience_concerns
        : [];
      for (const concern of concerns) {
        if (typeof concern === 'string' && concern.trim()) {
          allConcerns.add(concern);
        }
      }
    }

    const count = results.length;
    const avgScore = totalScore / count;

    // Determine overall sentiment
    const avgPos = Math.round(posTotal / count);
    const avgNeg = Math.round(negTotal / count);
    let overall = 'neutral';
    if (avgPos > 50) overall = 'positive';
    else if (avgNeg > 50) overall = 'negative';
    else if (avgPos > 30 && avgNeg > 30) overall = 'mixed';

    // Sort topics by count
    const sortedTopics = Array.from(allTopics.values())
      .sort((a, b) => (b.count || 0) - (a.count || 0))
      .slice(0, 5);

    return {
      summary: {
        overall_sentiment: overall,
        sentiment_score: Math.round(avgScore * 100) / 100,
        key_insight: results[0]?.summary?.key_insight || ''
      },
      sentiment: {
        positive_percentage: avgPos,
        negative_percentage: avgNeg,
        neutral_percentage: Math.round(neuTotal / count)
      },
      topics: sortedTopics,
      audienceSegments: Array.from(allSegments.values()).slice(0, 4),
      recommendations: {
        content_opportunities: Array.from(allOpportunities).slice(0, 4),
        audience_concerns: Array.from(allConcerns).slice(0, 4)
      },
      status: 'success'
    };
  }

  /**
   * Obtem e descriptografa chave API do storage
   * @private
   * @returns {Promise<string|null>}
   */
  async getDecryptedApiKey() {
    try {
      const result = await chrome.storage.sync.get(['gemini_settings']);
      const settings = result.gemini_settings;

      if (!settings?.encryptedApiKey) {
        console.log('[GeminiService] No API key configured');
        return null;
      }

      if (!settings.privacyConsent) {
        throw this.createError('no_consent', 'Privacy consent not granted');
      }

      return await this.decryptApiKey(settings.encryptedApiKey);
    } catch (error) {
      console.error('[GeminiService] Failed to get API key:', error);
      return null;
    }
  }

  /**
   * Descriptografa chave API usando Web Crypto API
   * @private
   * @param {string} encryptedKey - Chave criptografada em base64
   * @returns {Promise<string>}
   */
  async decryptApiKey(encryptedKey) {
    try {
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();

      // Deriva chave usando PBKDF2
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );

      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode(this.CRYPTO_SALT),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      );

      // Decodifica base64
      const combined = Uint8Array.from(atob(encryptedKey), c => c.charCodeAt(0));

      // Separa IV e ciphertext
      const iv = combined.slice(0, 12);
      const ciphertext = combined.slice(12);

      // Descriptografa
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        derivedKey,
        ciphertext
      );

      return new TextDecoder().decode(decrypted);
    } catch (error) {
      console.error('[GeminiService] Decryption failed:', error);
      throw this.createError('decryption_failed', 'Failed to decrypt API key');
    }
  }

  /**
   * Obtem modelo selecionado do storage
   * @private
   * @returns {Promise<string>}
   */
  async getSelectedModel() {
    try {
      const result = await chrome.storage.sync.get(['gemini_settings']);
      return result.gemini_settings?.model || 'gemini-3-pro';
    } catch (error) {
      return 'gemini-3-pro';
    }
  }

  /**
   * Obtem idioma preferido do usuario
   * @private
   * @returns {Promise<string>}
   */
  async getUserLanguage() {
    try {
      const result = await chrome.storage.sync.get(['user_language_preference']);
      return result.user_language_preference || 'en';
    } catch (error) {
      return 'en';
    }
  }

  /**
   * Mapeia codigo de idioma para nome legivel
   * @private
   * @param {string} langCode - Codigo do idioma (ex: 'pt', 'en')
   * @returns {string}
   */
  getLanguageName(langCode) {
    const languageNames = {
      'en': 'English',
      'zh': 'Chinese',
      'hi': 'Hindi',
      'es': 'Spanish',
      'fr': 'French',
      'ar': 'Arabic',
      'bn': 'Bengali',
      'pt': 'Portuguese',
      'ru': 'Russian'
    };
    return languageNames[langCode] || 'English';
  }

  /**
   * Prepara comentarios em formato TOON (50-60% menos tokens que formato anterior)
   * Usa formato tabular TOON para maxima eficiencia de tokens
   * @private
   * @param {Array} comments - Array de comentarios
   * @returns {string}
   */
  prepareToonComments(comments) {
    // Prepara dados no formato otimizado para TOON tabular
    const data = {
      c: comments.map(comment => ({
        t: (comment.text || '')
          .replace(/\n/g, ' ')
          .substring(0, 200), // Reduzido de 300 para 200 chars
        a: (comment.author || '').substring(0, 30),
        l: parseInt(comment.likes) || 0,
        r: comment.isReply ? 1 : 0,
        p: comment.isPinned ? 1 : 0
      }))
    };

    try {
      // Usa encode do TOON para formato tabular eficiente
      return encode(data, { delimiter: ',' });
    } catch (error) {
      console.error('[GeminiService] TOON encoding failed, using fallback:', error);
      // Fallback para formato simples se TOON falhar
      return this.prepareFallbackComments(comments);
    }
  }

  /**
   * Formato fallback caso TOON encoding falhe
   * @private
   * @param {Array} comments - Array de comentarios
   * @returns {string}
   */
  prepareFallbackComments(comments) {
    const lines = comments.map((c, i) => {
      const text = (c.text || '').replace(/\n/g, ' ').substring(0, 200);
      const author = (c.author || '').substring(0, 30);
      const likes = parseInt(c.likes) || 0;
      const isReply = c.isReply ? 1 : 0;
      const isPinned = c.isPinned ? 1 : 0;
      return `${text}|${author}|${likes}|${isReply}|${isPinned}`;
    });
    return `c[${comments.length}]{t,a,l,r,p}:\n${lines.join('\n')}`;
  }

  /**
   * Amostra comentarios para analise
   * @private
   * @param {Array} comments - Todos os comentarios
   * @param {number} maxCount - Maximo de comentarios
   * @returns {Array}
   */
  sampleComments(comments, maxCount) {
    if (comments.length <= maxCount) {
      return comments;
    }

    // Estrategia: pega top-level com mais likes + amostra aleatoria
    const topLevel = comments.filter(c => !c.isReply);
    const replies = comments.filter(c => c.isReply);

    // Ordena por likes
    topLevel.sort((a, b) => (parseInt(b.likes) || 0) - (parseInt(a.likes) || 0));

    // Pega top 50% dos mais curtidos
    const topHalf = topLevel.slice(0, Math.floor(maxCount * 0.5));

    // Pega amostra aleatoria do resto
    const remaining = [...topLevel.slice(Math.floor(maxCount * 0.5)), ...replies];
    const shuffled = remaining.sort(() => Math.random() - 0.5);
    const sample = shuffled.slice(0, maxCount - topHalf.length);

    return [...topHalf, ...sample];
  }

  /**
   * Escapa caracteres especiais para TOML
   * @private
   * @param {string} str - String a escapar
   * @returns {string}
   */
  escapeToml(str) {
    if (!str) return '';
    return str
      .replace(/\\/g, '\\\\')
      .replace(/"""/g, '\\"\\"\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r');
  }

  /**
   * Constroi prompt para analise (formato TOON otimizado)
   * @private
   * @param {Object} videoMetadata - Metadados do video
   * @param {string} toonComments - Comentarios em formato TOON
   * @param {string} language - Codigo do idioma para resposta
   * @returns {string}
   */
  buildPrompt(videoMetadata, toonComments, language, videoContext = null) {
    const languageName = this.getLanguageName(language);

    // Constroi secao de contexto do video se disponivel
    let contextSection = '';
    if (videoContext) {
      const contextParts = [];

      if (videoContext.description) {
        // Trunca descricao para economizar tokens
        const desc = videoContext.description.substring(0, 500);
        contextParts.push(`Description: ${desc}`);
      }

      if (videoContext.captions) {
        // Inclui trecho do transcript para contexto
        const transcript = videoContext.captions.substring(0, 2000);
        contextParts.push(`Transcript excerpt: ${transcript}`);
      }

      if (contextParts.length > 0) {
        contextSection = `
Video Context:
${contextParts.join('\n')}
`;
      }
    }

    return `Analyze YouTube comments. Respond ONLY in TOON format.
IMPORTANT: All text content MUST be written in ${languageName}.

Video: ${videoMetadata.title || 'Unknown'} by ${videoMetadata.channelName || 'Unknown'}
${contextSection}
Comments (TOON format - c=comments, t=text, a=author, l=likes, r=reply, p=pinned):
${toonComments}

Response (TOON format only, text in ${languageName}):

summary:
  sentiment: <positive|negative|neutral|mixed>
  score: <-1.0 to 1.0>
  insight: "<one sentence in ${languageName}>"

sentiment:
  pos: <0-100>
  neg: <0-100>
  neu: <0-100>

topics:
  - name: "<specific topic in ${languageName}>"
    count: <number of mentions, minimum 2>
    sent: <positive|negative|neutral>
    ids: <comma-separated row indices>

INSTRUCTIONS FOR topics (REQUIRED - identify 3-8 topics):
Look for these TOPIC CATEGORIES in comments:
- Content Quality: production value, editing, audio/video quality, pacing, length
- Content Elements: specific subjects discussed, guests, memorable moments, highlights
- Viewer Reactions: emotional responses (funny, touching, inspiring), value gained
- Requests: future content requests, improvement suggestions, series requests
- Comparisons: to previous videos, other creators, expectations
- Technical: video/audio issues, platform comments, accessibility
- Community: subscriber references, inside jokes, viewer discussions
Create specific topic names based on what you find (e.g., "Audio quality praise" not just "Content Quality").
Each topic must have at least 2 comment mentions. Include ALL matching comment indices in ids.

segments:
  - name: "<audience type in ${languageName}>"
    pct: <0-100>
    desc: "<brief behavior description in ${languageName}>"

recommendations:
  opps:
    - "<opportunity in ${languageName}>"
  concerns:
    - "<concern in ${languageName}>"

comments_meta:
  - idx: <row index from input>
    cats: "<category1,category2>"
    sent: <positive|negative|neutral>
    harm: <0|1>
    resp: "<suggested response if harm=1, empty if harm=0>"

INSTRUCTIONS FOR segments (REQUIRED - always generate 3-5 segments):
Identify distinct AUDIENCE TYPES based on comment behavior. Examples:
- Loyal Fans: Regular viewers who praise content
- Critics: Viewers with constructive or negative feedback
- New Viewers: First-time commenters discovering the channel
- Question Askers: Viewers seeking information or help
- Engagers: Viewers discussing with other commenters
- Casual Viewers: One-time or infrequent commenters
Analyze comment patterns to identify which types are present and their percentage.

INSTRUCTIONS FOR comments_meta (REQUIRED - process ALL comments):
Categories to assign (1-3 per comment from this list):
- Praise: Positive feedback, compliments, appreciation
- Feedback: Suggestions, constructive criticism
- Question: Asking for information or clarification
- Discussion: Engaging with content topics or other viewers
- Humor: Jokes, memes, playful comments
- Complaint: Negative feedback, frustration
- Request: Asking for specific content or features
- Personal: Sharing personal stories or experiences
- Technical: About video/audio quality, platform issues
- Off-topic: Unrelated to video content

Sentiment per comment (sent field - REQUIRED):
- positive: Praise, appreciation, enthusiasm, support, excitement
- negative: Criticism, complaints, frustration, disappointment, anger
- neutral: Questions, observations, factual statements, off-topic

Harm detection (harm=1 for):
- Hostile, toxic, or aggressive language
- Personal attacks or insults
- Hate speech or discrimination
- Spam or misleading content
For harm=1 comments, provide a constructive, empathetic response in ${languageName}.
For harm=0 comments, leave resp empty.

Output ONLY valid TOON. Use row indices from input comments for topic ids and comments_meta idx.`;
  }

  /**
   * Chama API Gemini
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Nome do modelo
   * @param {string} prompt - Prompt a enviar
   * @returns {Promise<string>}
   */
  async callAPI(apiKey, model, prompt) {
    const url = `${this.API_BASE}/models/${model}:generateContent?key=${apiKey}`;

    // No timeout - let API call complete regardless of duration
    // Large comment sets with TOON format may take several minutes

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 65536
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
          ]
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GeminiService] API error:', response.status, errorText);

        // Detecta rate limiting (429) e extrai delay de retry
        if (response.status === 429) {
          let errorData = {};
          try {
            errorData = JSON.parse(errorText);
          } catch (e) {
            // Ignora erro de parse
          }
          const retryDelaySeconds = this.extractRetryDelay(errorData);
          const error = this.createError('rate_limited', `Rate limited. Retry in ${retryDelaySeconds}s`);
          error.isRateLimited = true;
          error.retryDelayMs = retryDelaySeconds * 1000;
          throw error;
        }

        throw this.createError('api_error', `API returned ${response.status}: ${this.parseAPIError(errorText)}`);
      }

      const data = await response.json();

      // Handle blocked/filtered responses
      if (data.promptFeedback?.blockReason) {
        console.error('[GeminiService] Content blocked:', data.promptFeedback.blockReason);
        throw this.createError('content_blocked', `Content blocked: ${data.promptFeedback.blockReason}`);
      }

      // Check for valid candidates
      if (!data.candidates || data.candidates.length === 0) {
        console.error('[GeminiService] No candidates returned:', JSON.stringify(data, null, 2));
        throw this.createError('no_candidates', 'No response candidates returned');
      }

      const candidate = data.candidates[0];

      // Check finish reason
      if (candidate.finishReason && candidate.finishReason !== 'STOP') {
        console.error('[GeminiService] Incomplete response:', candidate.finishReason);
        throw this.createError('incomplete_response', `Response incomplete: ${candidate.finishReason}`);
      }

      // Extract text with fallback
      const text = candidate.content?.parts?.[0]?.text;
      if (!text) {
        console.error('[GeminiService] Response structure:', JSON.stringify(data, null, 2));
        throw this.createError('invalid_response', 'No text in API response. Check safety settings or try again.');
      }

      return text;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Parseia mensagem de erro da API
   * @private
   * @param {string} errorText - Texto do erro
   * @returns {string}
   */
  parseAPIError(errorText) {
    try {
      const data = JSON.parse(errorText);
      return data.error?.message || 'Unknown error';
    } catch {
      return errorText.substring(0, 100);
    }
  }

  /**
   * Parseia resposta TOON para objeto
   * @private
   * @param {string} toonResponse - Resposta em TOON
   * @returns {Object}
   */
  parseResponse(toonResponse) {
    console.log('[GeminiService] Parsing TOON response...');

    try {
      // Remove possivel markdown code block
      let toon = toonResponse.trim();
      if (toon.startsWith('```')) {
        toon = toon.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
      }

      // Tenta usar decoder TOON primeiro
      let result;
      try {
        result = decode(toon, { strict: false, expandPaths: 'safe' });
      } catch (toonError) {
        console.warn('[GeminiService] TOON decode failed, trying fallback parser:', toonError.message);
        result = this.parseFallbackResponse(toon);
      }

      // Normaliza para estrutura esperada
      return {
        summary: {
          overall_sentiment: result.summary?.sentiment || 'neutral',
          sentiment_score: parseFloat(result.summary?.score) || 0,
          key_insight: result.summary?.insight || ''
        },
        sentiment: {
          positive_percentage: parseInt(result.sentiment?.pos) || 0,
          negative_percentage: parseInt(result.sentiment?.neg) || 0,
          neutral_percentage: parseInt(result.sentiment?.neu) || 100
        },
        topics: this.normalizeTopics(result.topics || []),
        audienceSegments: this.normalizeSegments(result.segments || []),
        recommendations: {
          content_opportunities: this.ensureArray(result.recommendations?.opps),
          audience_concerns: this.ensureArray(result.recommendations?.concerns)
        },
        commentsMeta: this.normalizeCommentsMeta(result.comments_meta || []),
        status: 'success'
      };
    } catch (error) {
      console.error('[GeminiService] Response parsing failed:', error);
      return {
        summary: { overall_sentiment: 'neutral', sentiment_score: 0, key_insight: 'Analysis parsing failed' },
        sentiment: { positive_percentage: 0, negative_percentage: 0, neutral_percentage: 100 },
        topics: [],
        audienceSegments: [],
        recommendations: { content_opportunities: [], audience_concerns: [] },
        commentsMeta: [],
        status: 'partial'
      };
    }
  }

  /**
   * Parser fallback para quando TOON decode falhar
   * @private
   * @param {string} text - Texto da resposta
   * @returns {Object}
   */
  parseFallbackResponse(text) {
    const result = {
      summary: {},
      sentiment: {},
      topics: [],
      segments: [],
      recommendations: { opps: [], concerns: [] },
      comments_meta: []
    };

    const lines = text.split('\n');
    let currentSection = null;
    let currentItem = null;

    for (let line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      // Detecta secoes principais
      if (trimmed === 'summary:') { currentSection = 'summary'; continue; }
      if (trimmed === 'sentiment:') { currentSection = 'sentiment'; continue; }
      if (trimmed === 'topics:') { currentSection = 'topics'; continue; }
      if (trimmed === 'segments:') { currentSection = 'segments'; continue; }
      if (trimmed === 'recommendations:') { currentSection = 'recommendations'; continue; }
      if (trimmed === 'opps:') { currentSection = 'opps'; continue; }
      if (trimmed === 'concerns:') { currentSection = 'concerns'; continue; }
      if (trimmed === 'comments_meta:') { currentSection = 'comments_meta'; continue; }

      // Processa item de lista
      if (trimmed.startsWith('- ')) {
        const itemContent = trimmed.slice(2).trim();
        if (currentSection === 'topics') {
          currentItem = {};
          result.topics.push(currentItem);
        } else if (currentSection === 'segments') {
          currentItem = {};
          result.segments.push(currentItem);
        } else if (currentSection === 'comments_meta') {
          currentItem = {};
          result.comments_meta.push(currentItem);
        } else if (currentSection === 'opps') {
          result.recommendations.opps.push(itemContent.replace(/^["']|["']$/g, ''));
        } else if (currentSection === 'concerns') {
          result.recommendations.concerns.push(itemContent.replace(/^["']|["']$/g, ''));
        }
        continue;
      }

      // Processa key: value
      const kvMatch = trimmed.match(/^(\w+):\s*(.+)$/);
      if (kvMatch) {
        const [, key, value] = kvMatch;
        const cleanValue = value.replace(/^["']|["']$/g, '').trim();

        if (currentSection === 'summary') {
          result.summary[key] = cleanValue;
        } else if (currentSection === 'sentiment') {
          result.sentiment[key] = cleanValue;
        } else if (currentItem && (currentSection === 'topics' || currentSection === 'segments' || currentSection === 'comments_meta')) {
          currentItem[key] = cleanValue;
        }
      }
    }

    return result;
  }

  /**
   * Normaliza topicos do formato TOON
   * @private
   * @param {Array} topics - Array de topicos
   * @returns {Array}
   */
  normalizeTopics(topics) {
    if (!Array.isArray(topics)) return [];

    return topics.map(t => ({
      name: t.name || '',
      count: parseInt(t.count) || 1,
      sentiment: t.sent || t.sentiment || 'neutral',
      comment_ids: this.parseIds(t.ids)
    })).filter(t => t.name);
  }

  /**
   * Parseia IDs de comentarios de string ou array
   * @private
   * @param {string|Array} ids - IDs em formato string ou array
   * @returns {Array<number>}
   */
  parseIds(ids) {
    if (!ids) return [];
    if (Array.isArray(ids)) return ids.map(id => parseInt(id)).filter(n => !isNaN(n));
    if (typeof ids === 'string') {
      return ids.split(',').map(id => parseInt(id.trim())).filter(n => !isNaN(n));
    }
    return [];
  }

  /**
   * Normaliza segmentos do formato TOON
   * @private
   * @param {Array} segments - Array de segmentos
   * @returns {Array}
   */
  normalizeSegments(segments) {
    if (!Array.isArray(segments)) return [];

    return segments.map(s => ({
      segment: s.name || '',
      percentage: parseInt(s.pct) || 0,
      characteristics: s.desc || ''
    })).filter(s => s.segment);
  }

  /**
   * Normaliza metadata de comentarios do formato TOON
   * @private
   * @param {Array} commentsMeta - Array de metadata de comentarios
   * @returns {Array}
   */
  normalizeCommentsMeta(commentsMeta) {
    if (!Array.isArray(commentsMeta)) return [];

    return commentsMeta.map(meta => ({
      idx: parseInt(meta.idx) || 0,
      categories: this.parseCategories(meta.cats),
      sentiment: this.normalizeSentiment(meta.sent),
      isHarmful: parseInt(meta.harm) === 1,
      suggestedResponse: meta.resp || null
    }));
  }

  /**
   * Normaliza valor de sentimento
   * @private
   * @param {string} sent - Valor de sentimento do AI
   * @returns {string} - 'positive', 'negative', ou 'neutral'
   */
  normalizeSentiment(sent) {
    const value = (sent || '').toLowerCase().trim();
    if (value === 'positive' || value === 'pos') return 'positive';
    if (value === 'negative' || value === 'neg') return 'negative';
    return 'neutral';
  }

  /**
   * Parseia categorias de string ou array
   * @private
   * @param {string|Array} cats - Categorias em formato string ou array
   * @returns {string[]}
   */
  parseCategories(cats) {
    if (!cats) return [];
    if (Array.isArray(cats)) return cats.filter(c => typeof c === 'string' && c.trim());
    if (typeof cats === 'string') {
      return cats.split(',').map(c => c.trim()).filter(c => c);
    }
    return [];
  }

  /**
   * Garante que um valor seja um array de strings validas
   * @private
   * @param {*} value - Valor a converter
   * @returns {string[]}
   */
  ensureArray(value) {
    const isValidItem = (item) =>
      typeof item === 'string' &&
      item.trim().length > 2 &&
      !/^[\[\]{}]$/.test(item.trim());

    if (Array.isArray(value)) {
      return value.filter(isValidItem);
    }
    if (typeof value === 'string' && isValidItem(value)) {
      return [value];
    }
    return [];
  }

  /**
   * Gera hash SHA-256 do conteudo dos comentarios para deteccao de mudancas
   * @private
   * @param {Array} comments - Array de comentarios
   * @returns {Promise<string>}
   */
  async generateContentHash(comments) {
    try {
      // Cria string deterministica do conteudo dos comentarios
      const content = comments
        .map(c => `${c.text}|${c.author}|${c.likes}`)
        .sort()
        .join('\n');

      const encoder = new TextEncoder();
      const data = encoder.encode(content);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
      console.error('[GeminiService] Hash generation failed:', error);
      return Date.now().toString(); // Fallback para timestamp
    }
  }

  /**
   * Calcula percentual de mudanca entre comentarios antigos e novos
   * @private
   * @param {Array} oldComments - Comentarios da analise anterior
   * @param {Array} newComments - Comentarios atuais
   * @returns {number} Percentual de comentarios novos (0-100)
   */
  calculateChangePercentage(oldComments, newComments) {
    if (!oldComments || !oldComments.length) return 100;
    if (!newComments || !newComments.length) return 0;

    const oldIds = new Set(oldComments.map(c => c.id));
    const newIds = new Set(newComments.map(c => c.id));

    const addedCount = [...newIds].filter(id => !oldIds.has(id)).length;
    const totalNew = newIds.size;

    return totalNew > 0 ? Math.round((addedCount / totalNew) * 100) : 0;
  }

  /**
   * Verifica se cache ainda eh valido (TTL)
   * @private
   * @param {AIInsights} insights - Insights do cache
   * @returns {boolean}
   */
  isCacheValid(insights) {
    if (!insights || !insights.analyzedAt) return false;
    if (insights.status !== 'success') return false;

    const analyzedTime = new Date(insights.analyzedAt).getTime();
    const now = Date.now();

    return (now - analyzedTime) < this.CACHE_TTL_MS;
  }

  /**
   * Minimiza comentarios para armazenamento eficiente
   * Guarda apenas campos necessarios para expansao de topicos
   * @private
   * @param {Array} comments - Comentarios completos
   * @returns {Array}
   */
  minimizeCommentsForStorage(comments) {
    return comments.map(c => ({
      id: c.id,
      text: (c.text || '').substring(0, 200),
      author: c.author || '',
      likes: parseInt(c.likes) || 0
    }));
  }

  /**
   * Armazena insights no storage
   * @private
   * @param {AIInsights} insights - Insights a armazenar
   * @returns {Promise<void>}
   */
  async storeInsights(insights) {
    try {
      await chrome.storage.local.set({
        [insights.storageKey]: insights.toJSON()
      });
      console.log('[GeminiService] Insights stored:', insights.storageKey);
    } catch (error) {
      console.error('[GeminiService] Failed to store insights:', error);
    }
  }

  /**
   * Carrega insights do storage
   * @param {string} videoId - ID do video
   * @returns {Promise<AIInsights|null>}
   */
  async loadInsights(videoId) {
    try {
      const key = `seryon_ai_insights_${videoId}`;
      const result = await chrome.storage.local.get([key]);

      if (result[key]) {
        return AIInsights.fromJSON(result[key]);
      }

      return null;
    } catch (error) {
      console.error('[GeminiService] Failed to load insights:', error);
      return null;
    }
  }

  /**
   * Cria erro padronizado
   * @private
   * @param {string} code - Codigo do erro
   * @param {string} message - Mensagem do erro
   * @returns {Error}
   */
  createError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }

  /**
   * Utilitario para delay
   * @private
   * @param {number} ms - Milissegundos para aguardar
   * @returns {Promise<void>}
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Achata array de resultados (pode conter arrays aninhados de re-chunking)
   * @private
   * @param {Array} results - Array de resultados (pode ter arrays aninhados)
   * @returns {Array} Array achatado de resultados
   */
  flattenResults(results) {
    const flat = [];

    const flatten = (items) => {
      for (const item of items) {
        if (Array.isArray(item)) {
          flatten(item);
        } else if (item && typeof item === 'object') {
          flat.push(item);
        }
      }
    };

    flatten(results);
    return flat;
  }

  /**
   * Processa chunks em paralelo com limite de concorrencia
   * @private
   * @param {Array<Array>} chunks - Array de chunks de comentarios
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {string} language - Idioma para resposta
   * @param {Object|null} videoContext - Contexto do video
   * @returns {Promise<Array>} Array de resultados (pode conter arrays aninhados de re-chunking)
   */
  async processChunksInParallel(chunks, apiKey, model, videoMetadata, language, videoContext) {
    const results = [];
    const totalBatches = Math.ceil(chunks.length / this.MAX_CONCURRENT_REQUESTS);

    // Processa em batches de MAX_CONCURRENT_REQUESTS
    for (let i = 0; i < chunks.length; i += this.MAX_CONCURRENT_REQUESTS) {
      const batch = chunks.slice(i, i + this.MAX_CONCURRENT_REQUESTS);
      const batchNum = Math.floor(i / this.MAX_CONCURRENT_REQUESTS) + 1;

      console.log(`[GeminiService] Processing batch ${batchNum}/${totalBatches} (${batch.length} chunks in parallel)`);

      // Notifica UI sobre progresso do batch
      this.notifyProgress('processing_batch', {
        current: batchNum,
        total: totalBatches
      });

      // Usa Promise.allSettled para tolerar falhas parciais
      const batchPromises = batch.map((chunk, batchIndex) => {
        const chunkIndex = i + batchIndex;
        return this.analyzeChunkWithRetry(
          apiKey, model, videoMetadata, chunk, language, videoContext, chunkIndex, 0
        );
      });

      const settledResults = await Promise.allSettled(batchPromises);

      // Coleta resultados bem sucedidos
      for (const result of settledResults) {
        if (result.status === 'fulfilled' && result.value) {
          results.push(result.value);
        } else if (result.status === 'rejected') {
          console.warn('[GeminiService] Chunk failed:', result.reason?.message);
        }
      }

      // Adiciona delay entre batches para evitar rate limiting
      if (i + this.MAX_CONCURRENT_REQUESTS < chunks.length) {
        console.log(`[GeminiService] Waiting ${this.BATCH_DELAY_MS}ms before next batch...`);
        await this.delay(this.BATCH_DELAY_MS);
      }
    }

    return results;
  }

  /**
   * Analisa um chunk com re-chunking automatico em caso de MAX_TOKENS
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {Array} chunk - Chunk de comentarios
   * @param {string} language - Idioma para resposta
   * @param {Object|null} videoContext - Contexto do video
   * @param {number} chunkIndex - Indice do chunk (para logging)
   * @param {number} depth - Profundidade de recursao atual
   * @param {number} rateLimitRetries - Numero de retries por rate limiting
   * @returns {Promise<Object|Array>} Resultado ou array de resultados (se re-chunked)
   */
  async analyzeChunkWithRetry(apiKey, model, videoMetadata, chunk, language, videoContext, chunkIndex, depth, rateLimitRetries = 0) {
    console.log(`[GeminiService] Analyzing chunk ${chunkIndex + 1} (${chunk.length} comments, depth=${depth})`);

    try {
      const result = await this.analyzeBatch(apiKey, model, videoMetadata, chunk, language, videoContext);
      return result;
    } catch (error) {
      // Verifica se eh erro de rate limiting (429)
      if (error.isRateLimited && rateLimitRetries < this.MAX_RATE_LIMIT_RETRIES) {
        const waitMs = error.retryDelayMs || this.DEFAULT_RETRY_DELAY_MS;
        const waitSeconds = Math.ceil(waitMs / 1000);

        console.log(`[GeminiService] Rate limited on chunk ${chunkIndex + 1}, waiting ${waitSeconds}s before retry ${rateLimitRetries + 1}/${this.MAX_RATE_LIMIT_RETRIES}...`);

        // Notifica UI sobre rate limit
        this.notifyProgress('rate_limited', {
          waitSeconds,
          retry: rateLimitRetries + 1,
          maxRetries: this.MAX_RATE_LIMIT_RETRIES
        });

        await this.delay(waitMs);

        // Retry com contador incrementado
        return this.analyzeChunkWithRetry(
          apiKey, model, videoMetadata, chunk, language, videoContext,
          chunkIndex, depth, rateLimitRetries + 1
        );
      }

      // Verifica se eh erro de MAX_TOKENS (finishReason: MAX_TOKENS)
      const isMaxTokensError =
        error.code === 'incomplete_response' &&
        error.message.includes('MAX_TOKENS');

      if (isMaxTokensError && depth < this.MAX_RECHUNK_DEPTH && chunk.length > this.MIN_CHUNK_SIZE) {
        console.log(`[GeminiService] MAX_TOKENS error on chunk ${chunkIndex + 1}, splitting into smaller chunks (depth=${depth + 1})...`);

        // Divide chunk ao meio
        const midpoint = Math.ceil(chunk.length / 2);
        const subChunk1 = chunk.slice(0, midpoint);
        const subChunk2 = chunk.slice(midpoint);

        // Processa sub-chunks recursivamente em paralelo
        const subResults = await Promise.allSettled([
          this.analyzeChunkWithRetry(apiKey, model, videoMetadata, subChunk1, language, videoContext, chunkIndex, depth + 1, 0),
          this.analyzeChunkWithRetry(apiKey, model, videoMetadata, subChunk2, language, videoContext, chunkIndex, depth + 1, 0)
        ]);

        // Coleta sub-resultados bem sucedidos
        const successfulSubResults = subResults
          .filter(r => r.status === 'fulfilled' && r.value)
          .map(r => r.value);

        if (successfulSubResults.length === 0) {
          throw this.createError('rechunk_failed', `All sub-chunks failed for chunk ${chunkIndex + 1}`);
        }

        console.log(`[GeminiService] Re-chunking successful: ${successfulSubResults.length}/2 sub-chunks completed`);

        // Retorna array de sub-resultados (sera achatado posteriormente)
        return successfulSubResults;
      }

      // Re-lanca erro se nao for tratavel
      throw error;
    }
  }
}
