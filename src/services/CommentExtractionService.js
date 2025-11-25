import { ExtractionResult } from '../models/ExtractionResult.js';
import { CommentDiffAnalyzer } from '../utils/CommentDiffAnalyzer.js';
import { YouTubeExtractor } from './extractors/YouTubeExtractor.js';

/**
 * @class CommentExtractionService
 * @description Orchestrates comment extraction across platforms and storage
 *
 * Design Decision: This service acts as a Facade, providing a simple API for
 * the UI layer while coordinating complex interactions between extractors,
 * storage, and progress notifications. This follows the Facade pattern and
 * simplifies the client code significantly.
 *
 * The service is platform-agnostic - it automatically detects the platform
 * and uses the appropriate extractor. Adding support for new platforms
 * (Twitter, Reddit, etc.) only requires adding new extractor classes.
 */
export class CommentExtractionService {
  /**
   * @constructor
   * @param {IStorage} storage - Storage adapter for persisting extractions
   */
  constructor(storage) {
    /**
     * @private
     * @description Storage adapter instance
     */
    this.storage = storage;

    /**
     * @private
     * @description Array of available extractors
     * Design Decision: Extensible array allows adding new platform extractors
     * without modifying existing code (Open/Closed Principle)
     */
    this.extractors = [
      new YouTubeExtractor(),
      // Future extractors can be added here:
      // new TwitterExtractor(),
      // new RedditExtractor(),
      // new InstagramExtractor(),
    ];

    /**
     * @private
     * @description Progress callback for UI updates
     */
    this.progressCallback = null;

    /**
     * @private
     * @description Current extraction state
     */
    this.isExtracting = false;
  }

  /**
   * @description Registers a callback for progress updates
   * @param {Function} callback - Callback function (message: string, progress: number) => void
   */
  onProgress(callback) {
    this.progressCallback = callback;
  }

  /**
   * @description Detects platform and executes appropriate extractor
   * @param {string} mode - Extraction mode: 'incremental' (default) or 'bulk'
   * @param {boolean} autoRetry - Automatically retry if missing comments detected (default: true for bulk mode)
   * @returns {Promise<ExtractionResult>} Extraction results
   * @throws {Error} If no compatible extractor found or already extracting
   */
  async extractComments(mode = 'incremental', autoRetry = null) {
    if (this.isExtracting) {
      throw new Error('Extraction already in progress. Please wait for it to complete.');
    }

    // Auto-retry habilitado por padrão apenas em modo bulk
    const shouldAutoRetry = autoRetry !== null ? autoRetry : (mode === 'bulk');

    try {
      this.isExtracting = true;
      this._notifyProgress('Detectando plataforma...', 0.01);

      // Encontra extractor compatível com a página atual
      const extractor = this.extractors.find(e => e.canExtract());

      if (!extractor) {
        throw new Error(
          'No compatible extractor for current page. ' +
          'Please navigate to a supported platform (YouTube, etc.)'
        );
      }

      const platformName = extractor.getPlatformName();
      console.log(`[ExtractionService] Using ${platformName} extractor (mode: ${mode})`);
      this._notifyProgress(`Plataforma detectada: ${platformName}`, 0.03);

      // Registra callback de progresso no extractor
      extractor.onProgress((message, progress) => {
        this._notifyProgress(message, progress);
      });

      // Executa extração no modo apropriado
      let result;
      if (mode === 'bulk' && typeof extractor.extractBulk === 'function') {
        console.log('[ExtractionService] Using BULK extraction mode');
        result = await extractor.extractBulk();
      } else {
        console.log('[ExtractionService] Using INCREMENTAL extraction mode');
        result = await extractor.extract();
      }

      // Verifica se precisa fazer retry automático
      if (shouldAutoRetry && result.needsRetry && result.needsRetry()) {
        console.log('[ExtractionService] Missing comments detected, triggering automatic retry...');
        result = await this.retryMissingComments(result);
      }

      // Salva no storage
      if (result.isSuccessful()) {
        this._notifyProgress('Salvando resultados...', 0.95);
        const storageKey = await this.storage.saveExtraction(result);
        result.storageKey = storageKey;

        console.log(`[ExtractionService] Saved extraction with key: ${storageKey}`);
      }

      this._notifyProgress('Concluído!', 1.0);

      return result;
    } catch (error) {
      console.error('[ExtractionService] Extraction failed:', error);
      this._notifyProgress(`Erro: ${error.message}`, 1.0);
      throw error;
    } finally {
      this.isExtracting = false;
    }
  }

  /**
   * @description Gets extraction history from storage
   * @returns {Promise<ExtractionResult[]>} Array of past extraction results
   */
  async getHistory() {
    try {
      console.log('[ExtractionService] Loading extraction history...');
      const extractions = await this.storage.getAllExtractions();

      // Converte objetos plain para instâncias de ExtractionResult
      const results = extractions.map(data => ExtractionResult.fromJSON(data));

      console.log(`[ExtractionService] Loaded ${results.length} extractions from history`);
      return results;
    } catch (error) {
      console.error('[ExtractionService] Failed to load history:', error);
      throw new Error(`Failed to load extraction history: ${error.message}`);
    }
  }

  /**
   * @description Gets extraction history for current video
   * @returns {Promise<ExtractionResult[]>} Array of extractions for current video
   */
  async getHistoryForCurrentVideo() {
    try {
      // Detecta plataforma atual
      const extractor = this.extractors.find(e => e.canExtract());

      if (!extractor) {
        return [];
      }

      // Extrai apenas metadados do vídeo
      const metadata = await extractor.extractVideoMetadata();

      // Busca extrações para este vídeo
      const extractions = await this.storage.getExtractionsByVideo(metadata.videoId);

      const results = extractions.map(data => ExtractionResult.fromJSON(data));

      console.log(`[ExtractionService] Found ${results.length} past extractions for this video`);
      return results;
    } catch (error) {
      console.error('[ExtractionService] Failed to load video history:', error);
      return [];
    }
  }

  /**
   * @description Gets a specific extraction by storage key
   * @param {string} storageKey - Storage key of the extraction
   * @returns {Promise<ExtractionResult|null>} Extraction result or null if not found
   */
  async getExtraction(storageKey) {
    try {
      const data = await this.storage.getExtraction(storageKey);

      if (!data) {
        console.warn(`[ExtractionService] Extraction not found: ${storageKey}`);
        return null;
      }

      return ExtractionResult.fromJSON(data);
    } catch (error) {
      console.error('[ExtractionService] Failed to load extraction:', error);
      return null;
    }
  }

  /**
   * @description Deletes an extraction from storage
   * @param {string} storageKey - Storage key of the extraction to delete
   * @returns {Promise<void>}
   */
  async deleteExtraction(storageKey) {
    try {
      await this.storage.deleteExtraction(storageKey);
      console.log(`[ExtractionService] Deleted extraction: ${storageKey}`);
    } catch (error) {
      console.error('[ExtractionService] Failed to delete extraction:', error);
      throw new Error(`Failed to delete extraction: ${error.message}`);
    }
  }

  /**
   * @description Clears all extraction history
   * @returns {Promise<void>}
   */
  async clearHistory() {
    try {
      await this.storage.clear();
      console.log('[ExtractionService] Cleared all extraction history');
    } catch (error) {
      console.error('[ExtractionService] Failed to clear history:', error);
      throw new Error(`Failed to clear history: ${error.message}`);
    }
  }

  /**
   * @description Gets storage information (quota, usage, etc.)
   * @returns {Promise<Object>} Storage info object
   */
  async getStorageInfo() {
    try {
      return await this.storage.getStorageInfo();
    } catch (error) {
      console.error('[ExtractionService] Failed to get storage info:', error);
      return {
        error: error.message
      };
    }
  }

  /**
   * @description Cleans old extractions keeping only the most recent ones
   * @param {number} keepCount - Number of most recent extractions to keep
   * @returns {Promise<number>} Number of extractions deleted
   */
  async cleanOldExtractions(keepCount = 10) {
    try {
      const deletedCount = await this.storage.cleanOldExtractions(keepCount);
      console.log(`[ExtractionService] Cleaned ${deletedCount} old extractions`);
      return deletedCount;
    } catch (error) {
      console.error('[ExtractionService] Failed to clean old extractions:', error);
      return 0;
    }
  }

  /**
   * @description Checks if a platform is supported on the current page
   * @returns {boolean} True if current page is supported
   */
  isSupportedPage() {
    return this.extractors.some(e => e.canExtract());
  }

  /**
   * @description Gets the name of the detected platform
   * @returns {string|null} Platform name or null if not detected
   */
  getDetectedPlatform() {
    const extractor = this.extractors.find(e => e.canExtract());
    return extractor ? extractor.getPlatformName() : null;
  }

  /**
   * @description Checks if extraction is currently in progress
   * @returns {boolean} True if extracting
   */
  isExtractionInProgress() {
    return this.isExtracting;
  }

  /**
   * @description Tenta novamente a extração para encontrar comentários faltantes
   * @param {ExtractionResult} previousResult - Resultado da tentativa anterior
   * @param {number} maxRetries - Número máximo de tentativas (padrão: 2)
   * @returns {Promise<ExtractionResult>} Resultado mesclado com todas as tentativas
   */
  async retryMissingComments(previousResult, maxRetries = 2) {
    const currentAttempt = (previousResult.retryAttempt || 0) + 1;

    if (currentAttempt > maxRetries) {
      console.log(`[ExtractionService] Max retries (${maxRetries}) reached, stopping`);
      return previousResult;
    }

    console.log(`[ExtractionService] Retry attempt ${currentAttempt}/${maxRetries} for missing comments...`);

    const stats = previousResult.getMissingCommentStats();
    this._notifyProgress(
      `Tentativa ${currentAttempt}: Buscando ${stats.missingCount} comentários faltantes...`,
      0.05
    );

    try {
      // Encontra o extractor apropriado
      const extractor = this.extractors.find(e => e.canExtract());

      if (!extractor) {
        console.warn('[ExtractionService] No compatible extractor found for retry');
        return previousResult;
      }

      // Registra callback de progresso
      extractor.onProgress((message, progress) => {
        // Ajusta progresso para mostrar que é uma tentativa de retry
        this._notifyProgress(`[Tentativa ${currentAttempt}] ${message}`, progress);
      });

      // Executa nova extração
      let newResult;
      if (previousResult.extractionMethod === 'bulk' && typeof extractor.extractBulk === 'function') {
        newResult = await extractor.extractBulk();
      } else {
        newResult = await extractor.extract();
      }

      // Atualiza número da tentativa
      newResult.retryAttempt = currentAttempt;

      // Compara resultados
      const diff = CommentDiffAnalyzer.compareExtractions(previousResult, newResult);

      console.log(`[ExtractionService] Retry ${currentAttempt} results:`, {
        previousCount: previousResult.comments.length,
        newCount: newResult.comments.length,
        addedComments: diff.addedCount,
        removedComments: diff.removedCount
      });

      // Mescla resultados para não perder comentários
      const mergedData = CommentDiffAnalyzer.mergeExtractions(previousResult, newResult);
      const mergedResult = new ExtractionResult(mergedData);

      // Analisa qualidade do resultado mesclado
      const quality = CommentDiffAnalyzer.analyzeQuality(mergedResult);
      console.log(`[ExtractionService] Merged result quality: ${quality.quality} - ${quality.message}`);

      // Se encontrou novos comentários e ainda falta algum, tenta novamente
      if (diff.hasNewComments && mergedResult.needsRetry && mergedResult.needsRetry() && currentAttempt < maxRetries) {
        this._notifyProgress(
          `Encontrados ${diff.addedCount} novos comentários, tentando novamente...`,
          0.5
        );

        // Aguarda um pouco antes da próxima tentativa
        await this._delay(2000);

        // Recursivamente tenta novamente
        return await this.retryMissingComments(mergedResult, maxRetries);
      }

      // Retorna resultado mesclado
      const finalStats = mergedResult.getMissingCommentStats();
      if (finalStats.hasMissingComments) {
        this._notifyProgress(
          `Extração completa: ${finalStats.actualCount}/${finalStats.expectedCount} comentários (${finalStats.matchPercentage}%)`,
          0.95
        );
      } else {
        this._notifyProgress(
          `✓ Todos os ${finalStats.actualCount} comentários extraídos com sucesso!`,
          0.95
        );
      }

      return mergedResult;

    } catch (error) {
      console.error(`[ExtractionService] Retry attempt ${currentAttempt} failed:`, error);
      // Retorna resultado anterior em caso de erro
      return previousResult;
    }
  }

  /**
   * @private
   * @description Delay helper
   * @param {number} ms - Milliseconds to wait
   * @returns {Promise<void>}
   */
  async _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * @description Verifica status de sincronização para o vídeo atual
   * @returns {Promise<Object>} Status de sincronização com detalhes
   */
  async checkSyncStatus() {
    try {
      // Detecta plataforma atual
      const extractor = this.extractors.find(e => e.canExtract());

      if (!extractor) {
        return {
          isSynced: false,
          needsResync: false,
          reason: 'not_supported',
          message: 'Página não suportada'
        };
      }

      // Extrai metadados básicos do vídeo atual
      const currentMetadata = await extractor.extractVideoMetadata();

      // Tenta extrair contagem atual de comentários (se disponível)
      let currentCommentCount = null;
      if (typeof extractor.getExpectedCommentCount === 'function') {
        currentCommentCount = extractor.getExpectedCommentCount();
      }

      // Busca extrações anteriores deste vídeo
      const pastExtractions = await this.getHistoryForCurrentVideo();

      if (pastExtractions.length === 0) {
        return {
          isSynced: false,
          needsResync: false,
          reason: 'never_synced',
          message: 'Este vídeo nunca foi extraído',
          currentMetadata
        };
      }

      // Pega a extração mais recente
      const latestExtraction = pastExtractions[0];
      const extractedAt = new Date(latestExtraction.extractedAt);
      const now = new Date();
      const hoursSinceExtraction = (now - extractedAt) / (1000 * 60 * 60);

      // Determina se precisa re-sincronizar
      let needsResync = false;
      let resyncReasons = [];

      // Razão 1: Extração muito antiga (> 24 horas)
      if (hoursSinceExtraction > 24) {
        needsResync = true;
        resyncReasons.push(`Última extração há ${Math.floor(hoursSinceExtraction)} horas`);
      }

      // Razão 2: Número de comentários aumentou significativamente
      if (currentCommentCount && currentCommentCount > 0) {
        const extractedTopLevelCount = latestExtraction.statistics.topLevelComments;
        const difference = currentCommentCount - extractedTopLevelCount;
        const percentageIncrease = (difference / extractedTopLevelCount) * 100;

      // Se aumentou mais de 10% ou mais de 10 comentários
      if (difference > 10 && percentageIncrease > 10) {
        needsResync = true;
        resyncReasons.push({ key: 'sync_card.new_comments_detected', params: { count: difference } });
      }
    }

    // Razão 3: Extração anterior falhou ou foi parcial
    if (latestExtraction.status !== 'success') {
      needsResync = true;
      resyncReasons.push({ key: 'sync_card.previous_incomplete', params: {} });
    }

    return {
      isSynced: true,
      needsResync,
      latestExtraction,
      extractedAt: latestExtraction.extractedAt,
      extractedCount: latestExtraction.statistics.topLevelComments,
      totalComments: latestExtraction.statistics.totalComments,
      currentCommentCount,
      hoursSinceExtraction: Math.floor(hoursSinceExtraction),
      resyncReasons,
      message: needsResync
        ? { key: 'sync_card.resync_recommended_message', params: { reasons: '' }, hasReasons: true, reasonsList: resyncReasons }
        : { key: 'sync_card.synced_hours_ago', params: { hours: Math.floor(hoursSinceExtraction) } },
      currentMetadata
    };

    } catch (error) {
      console.error('[ExtractionService] Failed to check sync status:', error);
      return {
        isSynced: false,
        needsResync: false,
        reason: 'error',
        message: `Erro ao verificar: ${error.message}`
      };
    }
  }

  /**
   * @private
   * @description Notifies progress to registered callback
   * @param {string} message - Progress message
   * @param {number} progress - Progress value between 0 and 1
   */
  _notifyProgress(message, progress) {
    console.log(`[ExtractionService] Progress: ${message} (${Math.round(progress * 100)}%)`);

    if (this.progressCallback) {
      this.progressCallback(message, progress);
    }

    // Também envia mensagem para o popup via chrome.runtime
    try {
      chrome.runtime.sendMessage({
        type: 'service_progress',
        message,
        progress
      });
    } catch (error) {
      // Silently fail if popup is not open
      console.debug('Could not send progress to popup:', error.message);
    }
  }
}
