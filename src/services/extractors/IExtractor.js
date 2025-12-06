/**
 * Interface Segregation Principle (ISP) Implementation
 *
 * Design Decision: Split the monolithic IExtractor interface into smaller,
 * focused interfaces. This allows clients to depend only on the interfaces
 * they actually need, reducing coupling and improving testability.
 *
 * Interfaces:
 * - IExtractable: Core extraction capability
 * - IMetadataProvider: Video/post metadata extraction
 * - IPlatformIdentifier: Platform detection and identification
 * - IProgressReporter: Progress notification support
 *
 * The main IExtractor interface composes all these for backwards compatibility.
 */

/**
 * @interface IExtractable
 * @description Core extraction capability interface
 */
export class IExtractable {
  /**
   * @description Checks if the current page is supported for extraction
   * @returns {boolean} True if current page can be extracted
   */
  canExtract() {
    throw new Error('IExtractable.canExtract() must be implemented');
  }

  /**
   * @description Performs the extraction of comments
   * @returns {Promise<ExtractionResult>} Extraction results with comments
   */
  async extract() {
    throw new Error('IExtractable.extract() must be implemented');
  }
}

/**
 * @interface IMetadataProvider
 * @description Interface for extracting content metadata
 */
export class IMetadataProvider {
  /**
   * @description Extracts metadata about the current content (video, post, etc.)
   * @returns {Promise<Object>} Content metadata
   */
  async extractMetadata() {
    throw new Error('IMetadataProvider.extractMetadata() must be implemented');
  }

  /**
   * @description Gets the content identifier (video ID, post ID, etc.)
   * @returns {string} Content identifier
   */
  getContentId() {
    throw new Error('IMetadataProvider.getContentId() must be implemented');
  }
}

/**
 * @interface IPlatformIdentifier
 * @description Interface for platform detection and identification
 */
export class IPlatformIdentifier {
  /**
   * @description Gets the platform identifier for this extractor
   * @returns {string} Platform name (e.g., 'youtube', 'twitter', 'reddit')
   */
  getPlatformName() {
    throw new Error('IPlatformIdentifier.getPlatformName() must be implemented');
  }

  /**
   * @description Checks if the current URL matches this platform
   * @param {string} [url] - URL to check (defaults to current page)
   * @returns {boolean} True if URL matches platform
   */
  matchesUrl(url) {
    throw new Error('IPlatformIdentifier.matchesUrl() must be implemented');
  }
}

/**
 * @interface IProgressReporter
 * @description Interface for progress reporting during operations
 */
export class IProgressReporter {
  /**
   * @description Registers a callback for progress updates
   * @param {Function} callback - Callback function (messageKey, progress, params) => void
   * @returns {Function} Unsubscribe function
   */
  onProgress(callback) {
    throw new Error('IProgressReporter.onProgress() must be implemented');
  }

  /**
   * @description Removes a progress callback
   * @param {Function} callback - The callback to remove
   */
  offProgress(callback) {
    throw new Error('IProgressReporter.offProgress() must be implemented');
  }

  /**
   * @description Notifies progress to all registered callbacks
   * @param {string} messageKey - i18n message key
   * @param {number} progress - Progress value (0-1 or 0-100)
   * @param {Object} [params] - Parameters for message interpolation
   */
  notifyProgress(messageKey, progress, params) {
    throw new Error('IProgressReporter.notifyProgress() must be implemented');
  }
}

/**
 * @interface IExtractor
 * @description Full extractor interface composing all segregated interfaces
 *
 * This interface maintains backwards compatibility while following ISP.
 * Extractors that need only specific capabilities can implement just
 * the required interfaces.
 *
 * @extends IExtractable
 * @extends IMetadataProvider
 * @extends IPlatformIdentifier
 * @extends IProgressReporter
 */
export class IExtractor {
  // IExtractable methods
  canExtract() {
    throw new Error('IExtractor.canExtract() must be implemented by subclass');
  }

  async extract() {
    throw new Error('IExtractor.extract() must be implemented by subclass');
  }

  // IMetadataProvider methods
  async extractMetadata() {
    throw new Error('IExtractor.extractMetadata() must be implemented by subclass');
  }

  getContentId() {
    throw new Error('IExtractor.getContentId() must be implemented by subclass');
  }

  // IPlatformIdentifier methods
  getPlatformName() {
    throw new Error('IExtractor.getPlatformName() must be implemented by subclass');
  }

  matchesUrl(url = window.location.href) {
    throw new Error('IExtractor.matchesUrl() must be implemented by subclass');
  }

  // IProgressReporter methods
  onProgress(callback) {
    throw new Error('IExtractor.onProgress() must be implemented by subclass');
  }

  offProgress(callback) {
    throw new Error('IExtractor.offProgress() must be implemented by subclass');
  }

  notifyProgress(messageKey, progress, params) {
    throw new Error('IExtractor.notifyProgress() must be implemented by subclass');
  }
}

/**
 * @description Helper to check if an object implements IExtractable
 * @param {Object} obj - Object to check
 * @returns {boolean} True if object implements IExtractable
 */
export function isExtractable(obj) {
  return obj &&
    typeof obj.canExtract === 'function' &&
    typeof obj.extract === 'function';
}

/**
 * @description Helper to check if an object implements IMetadataProvider
 * @param {Object} obj - Object to check
 * @returns {boolean} True if object implements IMetadataProvider
 */
export function isMetadataProvider(obj) {
  return obj &&
    typeof obj.extractMetadata === 'function' &&
    typeof obj.getContentId === 'function';
}

/**
 * @description Helper to check if an object implements IPlatformIdentifier
 * @param {Object} obj - Object to check
 * @returns {boolean} True if object implements IPlatformIdentifier
 */
export function isPlatformIdentifier(obj) {
  return obj &&
    typeof obj.getPlatformName === 'function' &&
    typeof obj.matchesUrl === 'function';
}

/**
 * @description Helper to check if an object implements IProgressReporter
 * @param {Object} obj - Object to check
 * @returns {boolean} True if object implements IProgressReporter
 */
export function isProgressReporter(obj) {
  return obj &&
    typeof obj.onProgress === 'function' &&
    typeof obj.notifyProgress === 'function';
}

/**
 * @description Helper to check if an object fully implements IExtractor
 * @param {Object} obj - Object to check
 * @returns {boolean} True if object implements full IExtractor
 */
export function isFullExtractor(obj) {
  return isExtractable(obj) &&
    isMetadataProvider(obj) &&
    isPlatformIdentifier(obj) &&
    isProgressReporter(obj);
}
