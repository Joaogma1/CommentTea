/**
 * @interface ILoadingDetector
 * @description Interface for platform-specific loading detection
 *
 * Design Decision: Following the Dependency Inversion Principle (DIP),
 * this interface allows the scroll controller to work with any platform's
 * loading detection mechanism without knowing the implementation details.
 *
 * Implementations:
 * - YouTubeLoadingDetector: Uses MutationObserver to detect YouTube's loading patterns
 * - Future: TwitterLoadingDetector, RedditLoadingDetector, etc.
 */
export class ILoadingDetector {
  /**
   * @description Starts observing the page for loading indicators
   * @param {string} [sectionSelector] - Optional selector for the section to observe
   * @returns {boolean} True if observation started successfully
   */
  startObserving(sectionSelector) {
    throw new Error('ILoadingDetector.startObserving() must be implemented');
  }

  /**
   * @description Stops observing the page
   */
  stopObserving() {
    throw new Error('ILoadingDetector.stopObserving() must be implemented');
  }

  /**
   * @description Registers a callback for when loading starts
   * @param {Function} callback - Callback function () => void
   */
  onLoadingStart(callback) {
    throw new Error('ILoadingDetector.onLoadingStart() must be implemented');
  }

  /**
   * @description Registers a callback for when loading completes
   * @param {Function} callback - Callback function (addedCount: number) => void
   */
  onLoadingComplete(callback) {
    throw new Error('ILoadingDetector.onLoadingComplete() must be implemented');
  }

  /**
   * @description Registers a callback for when items are added
   * @param {Function} callback - Callback function (count: number, totalCount: number) => void
   */
  onItemsAdded(callback) {
    throw new Error('ILoadingDetector.onItemsAdded() must be implemented');
  }

  /**
   * @description Waits until loading is complete
   * @param {number} [timeout=30000] - Timeout in milliseconds
   * @returns {Promise<boolean>} True if loading completed, false if timeout
   */
  async waitForLoadingComplete(timeout = 30000) {
    throw new Error('ILoadingDetector.waitForLoadingComplete() must be implemented');
  }

  /**
   * @description Checks if the platform is currently loading content
   * @returns {boolean} True if loading
   */
  isCurrentlyLoading() {
    throw new Error('ILoadingDetector.isCurrentlyLoading() must be implemented');
  }

  /**
   * @description Checks if there is more content available to load
   * @returns {boolean} True if more content is available
   */
  hasMoreContent() {
    throw new Error('ILoadingDetector.hasMoreContent() must be implemented');
  }

  /**
   * @description Disposes of the detector, cleaning up all resources
   * IMPORTANT: Call this method when done to prevent memory leaks
   */
  dispose() {
    throw new Error('ILoadingDetector.dispose() must be implemented');
  }
}
