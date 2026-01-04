import { IStorage } from './IStorage.js';

/**
 * @class LocalStorageAdapter
 * @implements {IStorage}
 * @description Wraps chrome.storage.local with IStorage interface
 *
 * Design Decision: Uses chrome.storage.local instead of localStorage because:
 * 1. Higher quota (10MB vs 5MB for localStorage)
 * 2. Async API (non-blocking)
 * 3. Accessible from all extension contexts (popup, content, background)
 * 4. Survives browser restarts
 *
 * This adapter implements the IStorage interface, allowing easy swap to other
 * storage backends (IndexedDB, Firebase, API) without changing business logic.
 */
export class LocalStorageAdapter extends IStorage {
  constructor() {
    super();
    /**
     * @private
     * @description Prefix for all storage keys to avoid collisions
     */
    this.prefix = 'seryon_';
  }

  /**
   * @description Saves a value to chrome.storage.local
   * @param {string} key - Storage key
   * @param {any} value - Value to store (will be JSON serialized automatically)
   * @returns {Promise<void>}
   */
  async save(key, value) {
    try {
      const storageKey = this.prefix + key;
      await chrome.storage.local.set({ [storageKey]: value });
      console.log(`[Storage] Saved: ${storageKey}`);
    } catch (error) {
      console.error('[Storage] Save failed:', error);
      throw new Error(`Failed to save ${key}: ${error.message}`);
    }
  }

  /**
   * @description Retrieves a value from chrome.storage.local
   * @param {string} key - Storage key
   * @returns {Promise<any>} Retrieved value or undefined if not found
   */
  async get(key) {
    try {
      const storageKey = this.prefix + key;
      const result = await chrome.storage.local.get(storageKey);
      const value = result[storageKey];

      if (value === undefined) {
        console.log(`[Storage] Not found: ${storageKey}`);
      } else {
        console.log(`[Storage] Retrieved: ${storageKey}`);
      }

      return value;
    } catch (error) {
      console.error('[Storage] Get failed:', error);
      throw new Error(`Failed to get ${key}: ${error.message}`);
    }
  }

  /**
   * @description Removes a value from chrome.storage.local
   * @param {string} key - Storage key
   * @returns {Promise<void>}
   */
  async remove(key) {
    try {
      const storageKey = this.prefix + key;
      await chrome.storage.local.remove(storageKey);
      console.log(`[Storage] Removed: ${storageKey}`);
    } catch (error) {
      console.error('[Storage] Remove failed:', error);
      throw new Error(`Failed to remove ${key}: ${error.message}`);
    }
  }

  /**
   * @description Retrieves all storage keys with seryon prefix
   * @returns {Promise<string[]>} Array of all storage keys (without prefix)
   */
  async getAllKeys() {
    try {
      const allData = await chrome.storage.local.get(null);
      const keys = Object.keys(allData)
        .filter(key => key.startsWith(this.prefix))
        .map(key => key.replace(this.prefix, ''));

      console.log(`[Storage] Found ${keys.length} keys`);
      return keys;
    } catch (error) {
      console.error('[Storage] getAllKeys failed:', error);
      throw new Error(`Failed to get all keys: ${error.message}`);
    }
  }

  /**
   * @description Clears all seryon data from storage
   * @returns {Promise<void>}
   */
  async clear() {
    try {
      const keys = await this.getAllKeys();
      const storageKeys = keys.map(key => this.prefix + key);

      if (storageKeys.length > 0) {
        await chrome.storage.local.remove(storageKeys);
        console.log(`[Storage] Cleared ${storageKeys.length} items`);
      } else {
        console.log('[Storage] Nothing to clear');
      }
    } catch (error) {
      console.error('[Storage] Clear failed:', error);
      throw new Error(`Failed to clear storage: ${error.message}`);
    }
  }

  /**
   * @description Saves an extraction result with simple video-based key.
   * Only one extraction per video is kept - overwrites any existing extraction.
   * @param {ExtractionResult} result - Extraction result to save
   * @returns {Promise<string>} Storage key where result was saved
   */
  async saveExtraction(result) {
    try {
      const videoId = result.metadata.videoId;
      const key = `extraction_${videoId}`;

      // Simply overwrite - no need to delete old extraction with same key
      await this.save(key, result.toJSON());

      console.log(`[Storage] Saved extraction: ${key} (${result.comments.length} comments)`);
      return key;
    } catch (error) {
      console.error('[Storage] saveExtraction failed:', error);
      throw new Error(`Failed to save extraction: ${error.message}`);
    }
  }

  /**
   * @description Retrieves a specific extraction by key
   * @param {string} key - Extraction key
   * @returns {Promise<Object|null>} Extraction data or null if not found
   */
  async getExtraction(key) {
    try {
      const data = await this.get(key);
      return data || null;
    } catch (error) {
      console.error('[Storage] getExtraction failed:', error);
      return null;
    }
  }

  /**
   * @description Retrieves all saved extractions sorted by date (newest first)
   * @returns {Promise<Object[]>} Array of extraction results
   */
  async getAllExtractions() {
    try {
      const keys = await this.getAllKeys();
      const extractionKeys = keys.filter(key => key.startsWith('extraction_'));

      console.log(`[Storage] Found ${extractionKeys.length} extractions`);

      if (extractionKeys.length === 0) {
        return [];
      }

      // Carrega todas as extrações
      const extractions = await Promise.all(
        extractionKeys.map(async (key) => {
          const data = await this.get(key);
          return data ? { ...data, storageKey: key } : null;
        })
      );

      // Filtra nulos e ordena por data (mais recente primeiro)
      const validExtractions = extractions.filter(e => e !== null);
      validExtractions.sort((a, b) =>
        new Date(b.extractedAt) - new Date(a.extractedAt)
      );

      console.log(`[Storage] Loaded ${validExtractions.length} valid extractions`);
      return validExtractions;
    } catch (error) {
      console.error('[Storage] getAllExtractions failed:', error);
      throw new Error(`Failed to get all extractions: ${error.message}`);
    }
  }

  /**
   * @description Retrieves extraction for a specific video
   * @param {string} videoId - Video ID to get extraction for
   * @returns {Promise<Object|null>} Extraction result for the video or null
   */
  async getExtractionForVideo(videoId) {
    try {
      const key = `extraction_${videoId}`;
      const data = await this.get(key);

      if (data) {
        console.log(`[Storage] Found extraction for video ${videoId}`);
        return { ...data, storageKey: key };
      }

      console.log(`[Storage] No extraction found for video ${videoId}`);
      return null;
    } catch (error) {
      console.error('[Storage] getExtractionForVideo failed:', error);
      return null;
    }
  }

  /**
   * @description Retrieves extractions for a specific video (legacy compatibility)
   * @param {string} videoId - Video ID to filter by
   * @returns {Promise<Object[]>} Array with single extraction or empty
   * @deprecated Use getExtractionForVideo instead
   */
  async getExtractionsByVideo(videoId) {
    try {
      const extraction = await this.getExtractionForVideo(videoId);
      return extraction ? [extraction] : [];
    } catch (error) {
      console.error('[Storage] getExtractionsByVideo failed:', error);
      return [];
    }
  }

  /**
   * @description Deletes an extraction by key
   * @param {string} key - Extraction key to delete
   * @returns {Promise<void>}
   */
  async deleteExtraction(key) {
    try {
      await this.remove(key);
      console.log(`[Storage] Deleted extraction: ${key}`);
    } catch (error) {
      console.error('[Storage] deleteExtraction failed:', error);
      throw new Error(`Failed to delete extraction: ${error.message}`);
    }
  }

  /**
   * @description Gets storage usage information
   * @returns {Promise<Object>} Storage usage stats
   */
  async getStorageInfo() {
    try {
      const bytesInUse = await chrome.storage.local.getBytesInUse(null);
      const allKeys = await this.getAllKeys();
      const extractionKeys = allKeys.filter(k => k.startsWith('extraction_'));

      const info = {
        bytesInUse: bytesInUse,
        bytesInUseMB: (bytesInUse / (1024 * 1024)).toFixed(2),
        totalKeys: allKeys.length,
        extractionCount: extractionKeys.length,
        quota: 10485760, // 10MB em bytes
        quotaMB: 10,
        percentUsed: ((bytesInUse / 10485760) * 100).toFixed(2)
      };

      console.log('[Storage] Storage info:', info);
      return info;
    } catch (error) {
      console.error('[Storage] getStorageInfo failed:', error);
      return {
        error: error.message
      };
    }
  }

  /**
   * @description Clears old extractions keeping only the most recent N
   * @param {number} keepCount - Number of most recent extractions to keep
   * @returns {Promise<number>} Number of extractions deleted
   */
  async cleanOldExtractions(keepCount = 10) {
    try {
      const allExtractions = await this.getAllExtractions();

      if (allExtractions.length <= keepCount) {
        console.log(`[Storage] No cleanup needed (${allExtractions.length} <= ${keepCount})`);
        return 0;
      }

      // Mantém os N mais recentes, deleta o resto
      const toDelete = allExtractions.slice(keepCount);

      await Promise.all(
        toDelete.map(e => this.deleteExtraction(e.storageKey))
      );

      console.log(`[Storage] Cleaned ${toDelete.length} old extractions`);
      return toDelete.length;
    } catch (error) {
      console.error('[Storage] cleanOldExtractions failed:', error);
      return 0;
    }
  }
}
