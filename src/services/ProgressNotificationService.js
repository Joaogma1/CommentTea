/**
 * @class ProgressNotificationService
 * @description Service responsible for managing and broadcasting extraction progress
 *
 * Design Decision: Implements Single Responsibility Principle (SRP) by extracting
 * progress notification logic from CommentExtractionService. This service handles:
 * - Managing progress callback subscriptions
 * - Persisting progress state to storage
 * - Broadcasting progress updates to all subscribers
 *
 * @example
 * const progressService = new ProgressNotificationService();
 * progressService.setStorage(storageAdapter);
 *
 * // Subscribe to progress updates
 * const unsubscribe = progressService.subscribe((message, progress, params) => {
 *   console.log(`${message}: ${progress}%`);
 * });
 *
 * // Notify progress
 * await progressService.notify('progress.loading_comments', 50, { current: 50, total: 100 });
 *
 * // Cleanup
 * unsubscribe();
 */
export class ProgressNotificationService {
  /**
   * @constructor
   * @param {Object} [storage=null] - Optional storage adapter for persisting progress
   */
  constructor(storage = null) {
    /** @type {Set<Function>} */
    this.subscribers = new Set();

    /** @type {Object|null} */
    this.storage = storage;

    /** @type {Object} */
    this.lastProgress = {
      messageKey: '',
      progress: 0,
      params: {},
      timestamp: null
    };

    /** @type {boolean} */
    this.isPersistenceEnabled = true;
  }

  /**
   * @description Sets the storage adapter for persisting progress state
   * @param {Object} storage - Storage adapter implementing save/load methods
   */
  setStorage(storage) {
    this.storage = storage;
  }

  /**
   * @description Enables or disables progress persistence to storage
   * @param {boolean} enabled - Whether to persist progress to storage
   */
  setPersistenceEnabled(enabled) {
    this.isPersistenceEnabled = enabled;
  }

  /**
   * @description Subscribes a callback to receive progress updates
   * @param {Function} callback - Callback function (messageKey, progress, params) => void
   * @returns {Function} Unsubscribe function
   */
  subscribe(callback) {
    if (typeof callback !== 'function') {
      throw new Error('Callback must be a function');
    }

    this.subscribers.add(callback);

    // Return unsubscribe function
    return () => {
      this.subscribers.delete(callback);
    };
  }

  /**
   * @description Unsubscribes a specific callback
   * @param {Function} callback - The callback to remove
   * @returns {boolean} True if callback was removed, false if it wasn't subscribed
   */
  unsubscribe(callback) {
    return this.subscribers.delete(callback);
  }

  /**
   * @description Unsubscribes all callbacks
   */
  unsubscribeAll() {
    this.subscribers.clear();
  }

  /**
   * @description Gets the number of active subscribers
   * @returns {number} Number of subscribers
   */
  getSubscriberCount() {
    return this.subscribers.size;
  }

  /**
   * @description Notifies all subscribers of progress update
   * @param {string} messageKey - i18n message key (e.g., 'progress.loading_comments')
   * @param {number} progress - Progress percentage (0-100)
   * @param {Object} [params={}] - Parameters for message interpolation
   * @returns {Promise<void>}
   */
  async notify(messageKey, progress, params = {}) {
    // Validate progress value
    const normalizedProgress = Math.max(0, Math.min(100, progress));

    // Update internal state
    this.lastProgress = {
      messageKey,
      progress: normalizedProgress,
      params,
      timestamp: Date.now()
    };

    // Persist to storage FIRST (fixes race condition)
    if (this.isPersistenceEnabled && this.storage) {
      try {
        await this._persistProgress(messageKey, normalizedProgress, params);
      } catch (error) {
        console.warn('Failed to persist progress:', error);
      }
    }

    // Then notify all subscribers
    await this._broadcastToSubscribers(messageKey, normalizedProgress, params);
  }

  /**
   * @description Notifies with a simple message (no progress percentage)
   * @param {string} messageKey - i18n message key
   * @param {Object} [params={}] - Parameters for message interpolation
   * @returns {Promise<void>}
   */
  async notifyMessage(messageKey, params = {}) {
    await this.notify(messageKey, -1, params); // -1 indicates no progress bar
  }

  /**
   * @description Notifies completion
   * @param {string} [messageKey='progress.completed'] - Completion message key
   * @param {Object} [params={}] - Parameters for message interpolation
   * @returns {Promise<void>}
   */
  async notifyComplete(messageKey = 'progress.completed', params = {}) {
    await this.notify(messageKey, 100, params);
  }

  /**
   * @description Notifies error
   * @param {string} errorKey - Error message key
   * @param {Object} [params={}] - Parameters for message interpolation
   * @returns {Promise<void>}
   */
  async notifyError(errorKey, params = {}) {
    await this.notify(errorKey, -1, { ...params, isError: true });
  }

  /**
   * @description Gets the last progress update
   * @returns {Object} Last progress state
   */
  getLastProgress() {
    return { ...this.lastProgress };
  }

  /**
   * @description Resets progress state
   */
  reset() {
    this.lastProgress = {
      messageKey: '',
      progress: 0,
      params: {},
      timestamp: null
    };
  }

  /**
   * @private
   * @description Persists progress to storage
   * @param {string} messageKey - Message key
   * @param {number} progress - Progress value
   * @param {Object} params - Message params
   * @returns {Promise<void>}
   */
  async _persistProgress(messageKey, progress, params) {
    if (!this.storage) return;

    const progressState = {
      messageKey,
      progress,
      params,
      timestamp: Date.now()
    };

    // Use the storage adapter's method if available
    if (typeof this.storage.saveExtractionProgress === 'function') {
      await this.storage.saveExtractionProgress(progressState);
    } else if (typeof this.storage.save === 'function') {
      await this.storage.save('extraction_progress', progressState);
    }
  }

  /**
   * @private
   * @description Broadcasts progress to all subscribers
   * @param {string} messageKey - Message key
   * @param {number} progress - Progress value
   * @param {Object} params - Message params
   * @returns {Promise<void>}
   */
  async _broadcastToSubscribers(messageKey, progress, params) {
    const promises = [];

    for (const callback of this.subscribers) {
      try {
        const result = callback(messageKey, progress, params);
        // Handle both sync and async callbacks
        if (result instanceof Promise) {
          promises.push(result.catch(err => {
            console.warn('Error in progress subscriber:', err);
          }));
        }
      } catch (error) {
        console.warn('Error in progress subscriber:', error);
      }
    }

    // Wait for all async callbacks to complete
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  }

  /**
   * @description Creates a progress tracker for a specific phase
   * @param {string} phase - Phase name (e.g., 'loading', 'extracting')
   * @param {number} total - Total items to process
   * @returns {Object} Progress tracker with update() and complete() methods
   */
  createTracker(phase, total) {
    let current = 0;

    return {
      /**
       * @description Updates progress for the current phase
       * @param {number} [increment=1] - Number of items processed
       */
      update: async (increment = 1) => {
        current += increment;
        const progress = total > 0 ? Math.round((current / total) * 100) : 0;
        await this.notify(`progress.${phase}`, progress, {
          current,
          total
        });
      },

      /**
       * @description Marks the phase as complete
       */
      complete: async () => {
        current = total;
        await this.notify(`progress.${phase}`, 100, {
          current: total,
          total
        });
      },

      /**
       * @description Gets current progress
       * @returns {Object} Current progress state
       */
      getCurrent: () => ({ current, total, progress: total > 0 ? Math.round((current / total) * 100) : 0 })
    };
  }
}

// Singleton instance for global access (optional usage)
let defaultInstance = null;

/**
 * @description Gets or creates the default ProgressNotificationService instance
 * @returns {ProgressNotificationService}
 */
export function getProgressService() {
  if (!defaultInstance) {
    defaultInstance = new ProgressNotificationService();
  }
  return defaultInstance;
}

/**
 * @description Resets the default instance (useful for testing)
 */
export function resetProgressService() {
  if (defaultInstance) {
    defaultInstance.unsubscribeAll();
    defaultInstance.reset();
  }
  defaultInstance = null;
}
