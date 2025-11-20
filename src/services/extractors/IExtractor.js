/**
 * @interface IExtractor
 * @description Contract for platform-specific comment extractors
 * 
 * Design Decision: Interface ensures all extractors have consistent API,
 * allowing the system to support multiple platforms (YouTube, Twitter, Reddit, etc.)
 * without modifying the core extraction service (Open/Closed Principle)
 */
export class IExtractor {
  /**
   * @abstract
   * @description Checks if the current page is supported by this extractor
   * @returns {boolean} True if current page is supported by this extractor
   * @throws {Error} If not implemented by subclass
   */
  canExtract() {
    throw new Error('IExtractor.canExtract() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Performs the extraction of comments from the current page
   * @returns {Promise<ExtractionResult>} Extraction results with comments and metadata
   * @throws {Error} If not implemented by subclass
   */
  async extract() {
    throw new Error('IExtractor.extract() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Gets the platform identifier for this extractor
   * @returns {string} Platform name (e.g., 'youtube', 'twitter', 'reddit')
   * @throws {Error} If not implemented by subclass
   */
  getPlatformName() {
    throw new Error('IExtractor.getPlatformName() must be implemented by subclass');
  }

  /**
   * @abstract
   * @description Registers a callback for progress updates during extraction
   * @param {Function} callback - Callback function (message: string, progress: number) => void
   * @throws {Error} If not implemented by subclass
   */
  onProgress(callback) {
    throw new Error('IExtractor.onProgress() must be implemented by subclass');
  }
}

