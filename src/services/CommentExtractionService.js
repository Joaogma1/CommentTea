import { YouTubeExtractor } from './extractors/YouTubeExtractor.js';
import { ExtractionResult } from '../models/ExtractionResult.js';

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
   * @returns {Promise<ExtractionResult>} Extraction results
   * @throws {Error} If no compatible extractor found or already extracting
   */
  async extractComments() {
    if (this.isExtracting) {
      throw new Error('Extraction already in progress. Please wait for it to complete.');
    }
    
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
      console.log(`[ExtractionService] Using ${platformName} extractor`);
      this._notifyProgress(`Plataforma detectada: ${platformName}`, 0.03);
      
      // Registra callback de progresso no extractor
      extractor.onProgress((message, progress) => {
        this._notifyProgress(message, progress);
      });
      
      // Executa extração
      const result = await extractor.extract();
      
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

