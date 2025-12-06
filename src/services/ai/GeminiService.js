/**
 * GeminiService - Seryon Extension
 *
 * Servico para integracao com Gemini AI.
 * Analisa comentarios e gera insights usando a API Gemini.
 *
 * @module services/ai/GeminiService
 */

import { AIInsights } from '../../models/AIInsights.js';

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
     * @type {number}
     * @description Maximo de comentarios por batch (chunking)
     */
    this.CHUNK_SIZE = 30;

    /**
     * @private
     * @type {number}
     * @description Maximo de comentarios total para analisar
     */
    this.MAX_COMMENTS = 150;

    /**
     * @private
     * @type {string}
     * @description Salt para derivacao de chave
     */
    this.CRYPTO_SALT = 'seryon-crypto-salt-v1';
  }

  /**
   * Analisa comentarios de uma extracao
   * @param {Object} extractionResult - Resultado da extracao
   * @returns {Promise<AIInsights>}
   */
  async analyze(extractionResult) {
    console.log('[GeminiService] Starting analysis...');

    try {
      // 1. Obtem e descriptografa chave API
      const apiKey = await this.getDecryptedApiKey();
      if (!apiKey) {
        throw this.createError('no_api_key', 'API key not configured');
      }

      // 2. Sample and prepare comments
      const allComments = extractionResult.comments || [];
      const sampledComments = this.sampleComments(allComments, this.MAX_COMMENTS);
      const videoMetadata = extractionResult.metadata || extractionResult.videoMetadata || {};

      // 3. Obtem modelo selecionado
      const model = await this.getSelectedModel();

      // 4. Use chunking for large comment sets
      let insights;
      if (sampledComments.length <= this.CHUNK_SIZE) {
        // Single batch - direct analysis
        console.log('[GeminiService] Single batch analysis:', sampledComments.length, 'comments');
        insights = await this.analyzeBatch(apiKey, model, videoMetadata, sampledComments);
      } else {
        // Multiple batches - chunk and merge
        console.log('[GeminiService] Chunked analysis:', sampledComments.length, 'comments in', Math.ceil(sampledComments.length / this.CHUNK_SIZE), 'batches');
        insights = await this.analyzeWithChunking(apiKey, model, videoMetadata, sampledComments);
      }

      // 5. Cria e armazena AIInsights
      const aiInsights = new AIInsights({
        videoId: extractionResult.videoId || videoMetadata.videoId,
        extractionKey: extractionResult.storageKey,
        model: model,
        commentsAnalyzed: sampledComments.length,
        ...insights
      });

      // 6. Salva no storage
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
   * Analisa um batch de comentarios
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {Array} comments - Comentarios a analisar
   * @returns {Promise<Object>}
   */
  async analyzeBatch(apiKey, model, videoMetadata, comments) {
    const compactComments = this.prepareCompactComments(comments);
    const prompt = this.buildPrompt(videoMetadata, compactComments);
    const response = await this.callAPI(apiKey, model, prompt);
    return this.parseResponse(response);
  }

  /**
   * Analisa comentarios com chunking
   * @private
   * @param {string} apiKey - Chave API
   * @param {string} model - Modelo Gemini
   * @param {Object} videoMetadata - Metadados do video
   * @param {Array} comments - Todos os comentarios
   * @returns {Promise<Object>}
   */
  async analyzeWithChunking(apiKey, model, videoMetadata, comments) {
    // Split into chunks
    const chunks = [];
    for (let i = 0; i < comments.length; i += this.CHUNK_SIZE) {
      chunks.push(comments.slice(i, i + this.CHUNK_SIZE));
    }

    console.log('[GeminiService] Processing', chunks.length, 'chunks...');

    // Analyze each chunk
    const batchResults = [];
    for (let i = 0; i < chunks.length; i++) {
      console.log('[GeminiService] Analyzing chunk', i + 1, '/', chunks.length);
      try {
        const result = await this.analyzeBatch(apiKey, model, videoMetadata, chunks[i]);
        batchResults.push(result);
      } catch (error) {
        console.error('[GeminiService] Chunk', i + 1, 'failed:', error.message);
        // Continue with other chunks
      }
    }

    if (batchResults.length === 0) {
      throw this.createError('all_chunks_failed', 'All analysis chunks failed');
    }

    // Merge results
    return this.mergeResults(batchResults);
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

      // Merge recommendations
      if (r.recommendations?.content_opportunities) {
        for (const opp of r.recommendations.content_opportunities) {
          allOpportunities.add(opp);
        }
      }
      if (r.recommendations?.audience_concerns) {
        for (const concern of r.recommendations.audience_concerns) {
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
      return result.gemini_settings?.model || 'gemini-2.5-flash';
    } catch (error) {
      return 'gemini-2.5-flash';
    }
  }

  /**
   * Prepara comentarios em formato compacto (70% menos tokens que TOML)
   * Format: text|author|likes|reply|pinned (one per line)
   * @private
   * @param {Array} comments - Array de comentarios
   * @returns {string}
   */
  prepareCompactComments(comments) {
    const lines = [];

    for (const comment of comments) {
      // Escape pipe characters and newlines in text
      const text = (comment.text || '')
        .replace(/\|/g, '\\|')
        .replace(/\n/g, ' ')
        .substring(0, 300); // Limit text length
      const author = (comment.author || '').replace(/\|/g, '');
      const likes = parseInt(comment.likes) || 0;
      const isReply = comment.isReply ? 1 : 0;
      const isPinned = comment.isPinned ? 1 : 0;

      lines.push(`${text}|${author}|${likes}|${isReply}|${isPinned}`);
    }

    return lines.join('\n');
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
   * Constroi prompt para analise (formato compacto)
   * @private
   * @param {Object} videoMetadata - Metadados do video
   * @param {string} compactComments - Comentarios em formato compacto
   * @returns {string}
   */
  buildPrompt(videoMetadata, compactComments) {
    return `Analyze YouTube comments. Respond ONLY in TOML format.

Video: ${videoMetadata.title || 'Unknown'} by ${videoMetadata.channelName || 'Unknown'}

Comments (format: text|author|likes|reply|pinned):
${compactComments}

Response (TOML only):

[summary]
overall_sentiment = "<positive|negative|neutral|mixed>"
sentiment_score = <-1.0 to 1.0>
key_insight = "<one sentence summary>"

[sentiment]
positive_percentage = <0-100>
negative_percentage = <0-100>
neutral_percentage = <0-100>

[[topics]]
name = "<topic>"
count = <mentions>
sentiment = "<sentiment>"

[[audience_segments]]
segment = "<name>"
percentage = <0-100>
characteristics = "<brief desc>"

[recommendations]
content_opportunities = ["<opp1>", "<opp2>"]
audience_concerns = ["<concern1>", "<concern2>"]

Output ONLY valid TOML.`;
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

    // Add timeout with AbortController
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), 60000); // 60s timeout

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: abortController.signal,
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 8192
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
          ]
        })
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[GeminiService] API error:', response.status, errorText);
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
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        throw this.createError('timeout', 'API request timed out after 60 seconds');
      }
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
   * Parseia resposta TOML para objeto
   * @private
   * @param {string} tomlResponse - Resposta em TOML
   * @returns {Object}
   */
  parseResponse(tomlResponse) {
    console.log('[GeminiService] Parsing TOML response...');

    try {
      // Remove possivel markdown code block
      let toml = tomlResponse.trim();
      if (toml.startsWith('```')) {
        toml = toml.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
      }

      // Parser TOML simples (suficiente para nossa estrutura)
      const result = this.parseSimpleTOML(toml);

      return {
        summary: result.summary || {
          overall_sentiment: 'neutral',
          sentiment_score: 0,
          key_insight: ''
        },
        sentiment: result.sentiment || {
          positive_percentage: 0,
          negative_percentage: 0,
          neutral_percentage: 100
        },
        topics: result.topics || [],
        audienceSegments: result.audience_segments || [],
        recommendations: result.recommendations || {
          content_opportunities: [],
          audience_concerns: []
        },
        status: 'success'
      };
    } catch (error) {
      console.error('[GeminiService] TOML parsing failed:', error);
      return {
        summary: { overall_sentiment: 'neutral', sentiment_score: 0, key_insight: 'Analysis parsing failed' },
        sentiment: { positive_percentage: 0, negative_percentage: 0, neutral_percentage: 100 },
        topics: [],
        audienceSegments: [],
        recommendations: { content_opportunities: [], audience_concerns: [] },
        status: 'partial'
      };
    }
  }

  /**
   * Parser TOML simplificado
   * @private
   * @param {string} toml - String TOML
   * @returns {Object}
   */
  parseSimpleTOML(toml) {
    const result = {};
    let currentSection = null;
    let currentArray = null;
    let currentItem = null;

    const lines = toml.split('\n');

    for (let line of lines) {
      line = line.trim();

      // Skip empty lines and comments
      if (!line || line.startsWith('#')) continue;

      // Array of tables [[section]]
      const arrayMatch = line.match(/^\[\[(\w+)\]\]$/);
      if (arrayMatch) {
        const name = arrayMatch[1];
        if (!result[name]) result[name] = [];
        currentItem = {};
        result[name].push(currentItem);
        currentArray = name;
        currentSection = null;
        continue;
      }

      // Table [section]
      const tableMatch = line.match(/^\[(\w+)\]$/);
      if (tableMatch) {
        currentSection = tableMatch[1];
        result[currentSection] = {};
        currentArray = null;
        currentItem = null;
        continue;
      }

      // Key-value pair
      const kvMatch = line.match(/^(\w+)\s*=\s*(.+)$/);
      if (kvMatch) {
        const key = kvMatch[1];
        let value = kvMatch[2].trim();

        // Parse value
        value = this.parseTOMLValue(value);

        // Assign to current context
        if (currentItem) {
          currentItem[key] = value;
        } else if (currentSection && result[currentSection]) {
          result[currentSection][key] = value;
        }
      }
    }

    return result;
  }

  /**
   * Parseia valor TOML
   * @private
   * @param {string} value - Valor a parsear
   * @returns {*}
   */
  parseTOMLValue(value) {
    // Boolean
    if (value === 'true') return true;
    if (value === 'false') return false;

    // Number
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return parseFloat(value);
    }

    // Array
    if (value.startsWith('[') && value.endsWith(']')) {
      try {
        // Simple array parsing
        const inner = value.slice(1, -1);
        return inner.split(',').map(item => {
          item = item.trim();
          if (item.startsWith('"') && item.endsWith('"')) {
            return item.slice(1, -1);
          }
          return this.parseTOMLValue(item);
        }).filter(item => item !== '');
      } catch {
        return [];
      }
    }

    // String (quoted)
    if (value.startsWith('"""') && value.endsWith('"""')) {
      return value.slice(3, -3);
    }
    if (value.startsWith('"') && value.endsWith('"')) {
      return value.slice(1, -1).replace(/\\n/g, '\n').replace(/\\r/g, '\r');
    }

    // String without quotes
    return value;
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
}
