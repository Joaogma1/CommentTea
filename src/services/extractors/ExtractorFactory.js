/**
 * @class ExtractorFactory
 * @description Factory for creating platform-specific extractors
 *
 * Design Decision: Implements the Factory Pattern combined with Open/Closed Principle.
 * New extractors can be registered without modifying existing code.
 * The factory maintains a registry of extractors and can auto-detect the appropriate
 * one based on the current page URL.
 *
 * @example
 * // Register a new extractor
 * ExtractorFactory.register('twitter', TwitterExtractor);
 *
 * // Create extractor for specific platform
 * const extractor = ExtractorFactory.create('youtube', { selectorRegistry });
 *
 * // Auto-detect and create extractor for current page
 * const extractor = ExtractorFactory.detectAndCreate();
 */
export class ExtractorFactory {
  /**
   * @private
   * @static
   * @type {Map<string, { extractorClass: Function, detector: Function, priority: number }>}
   * @description Registry of extractors with their detection functions and priorities
   */
  static registry = new Map();

  /**
   * @description Registers an extractor class for a platform
   * @param {string} platform - Platform identifier (e.g., 'youtube', 'twitter')
   * @param {Function} extractorClass - The extractor class constructor
   * @param {Object} [options={}] - Registration options
   * @param {Function} [options.detector] - Custom URL detection function
   * @param {number} [options.priority=0] - Priority for detection (higher = checked first)
   * @throws {Error} If platform is already registered
   */
  static register(platform, extractorClass, options = {}) {
    if (!platform || typeof platform !== 'string') {
      throw new Error('Platform must be a non-empty string');
    }
    if (typeof extractorClass !== 'function') {
      throw new Error('ExtractorClass must be a constructor function');
    }

    const normalizedPlatform = platform.toLowerCase();

    // Create default detector based on platform name
    const defaultDetector = () => {
      const hostname = window.location.hostname.toLowerCase();
      return hostname.includes(normalizedPlatform);
    };

    this.registry.set(normalizedPlatform, {
      extractorClass,
      detector: options.detector || defaultDetector,
      priority: options.priority || 0
    });
  }

  /**
   * @description Unregisters an extractor for a platform
   * @param {string} platform - Platform identifier
   * @returns {boolean} True if platform was removed, false if it wasn't registered
   */
  static unregister(platform) {
    return this.registry.delete(platform.toLowerCase());
  }

  /**
   * @description Creates an extractor instance for a specific platform
   * @param {string} platform - Platform identifier
   * @param {Object} [options={}] - Options to pass to the extractor constructor
   * @returns {Object} Extractor instance
   * @throws {Error} If platform is not registered
   */
  static create(platform, options = {}) {
    const normalizedPlatform = platform.toLowerCase();
    const registration = this.registry.get(normalizedPlatform);

    if (!registration) {
      throw new Error(
        `No extractor registered for platform: ${platform}. ` +
        `Available platforms: ${this.getRegisteredPlatforms().join(', ')}`
      );
    }

    return new registration.extractorClass(options);
  }

  /**
   * @description Detects the current platform and creates the appropriate extractor
   * @param {Object} [options={}] - Options to pass to the extractor constructor
   * @returns {Object|null} Extractor instance or null if no matching platform
   */
  static detectAndCreate(options = {}) {
    const platform = this.detectPlatform();

    if (!platform) {
      return null;
    }

    return this.create(platform, options);
  }

  /**
   * @description Detects the current platform based on registered detectors
   * @returns {string|null} Platform identifier or null if none match
   */
  static detectPlatform() {
    // Sort by priority (highest first)
    const sortedEntries = Array.from(this.registry.entries())
      .sort((a, b) => b[1].priority - a[1].priority);

    for (const [platform, registration] of sortedEntries) {
      try {
        if (registration.detector()) {
          return platform;
        }
      } catch (error) {
        console.warn(`Error in detector for platform ${platform}:`, error);
      }
    }

    return null;
  }

  /**
   * @description Gets list of all registered platform identifiers
   * @returns {string[]} Array of platform identifiers
   */
  static getRegisteredPlatforms() {
    return Array.from(this.registry.keys());
  }

  /**
   * @description Checks if a platform is registered
   * @param {string} platform - Platform identifier
   * @returns {boolean} True if platform is registered
   */
  static isRegistered(platform) {
    return this.registry.has(platform.toLowerCase());
  }

  /**
   * @description Checks if current page can be extracted by any registered extractor
   * @returns {boolean} True if any extractor can handle current page
   */
  static canExtractCurrentPage() {
    return this.detectPlatform() !== null;
  }

  /**
   * @description Clears all registered extractors (useful for testing)
   */
  static clearRegistry() {
    this.registry.clear();
  }

  /**
   * @description Gets extractor info for a platform (without creating instance)
   * @param {string} platform - Platform identifier
   * @returns {Object|null} Registration info or null if not found
   */
  static getExtractorInfo(platform) {
    const registration = this.registry.get(platform.toLowerCase());
    if (!registration) {
      return null;
    }

    return {
      platform: platform.toLowerCase(),
      priority: registration.priority,
      hasCustomDetector: registration.detector !== undefined
    };
  }
}

// YouTube detector function
const youtubeDetector = () => {
  const hostname = window.location.hostname.toLowerCase();
  const pathname = window.location.pathname;

  // Must be on YouTube
  if (!hostname.includes('youtube.com')) {
    return false;
  }

  // Must be on a video page (has /watch path and video ID)
  const urlParams = new URLSearchParams(window.location.search);
  return pathname === '/watch' && urlParams.has('v');
};

// Auto-register YouTubeExtractor with lazy loading
// This prevents circular dependency issues
let youtubeExtractorRegistered = false;

/**
 * @description Ensures YouTube extractor is registered (call this during initialization)
 * @param {Function} YouTubeExtractor - The YouTubeExtractor class
 */
export function registerYouTubeExtractor(YouTubeExtractor) {
  if (!youtubeExtractorRegistered) {
    ExtractorFactory.register('youtube', YouTubeExtractor, {
      detector: youtubeDetector,
      priority: 100 // High priority for primary supported platform
    });
    youtubeExtractorRegistered = true;
  }
}

/**
 * @description Initialize factory with default extractors
 * Call this once during application bootstrap
 */
export async function initializeExtractorFactory() {
  // Dynamic import to avoid circular dependencies
  const { YouTubeExtractor } = await import('./YouTubeExtractor.js');
  registerYouTubeExtractor(YouTubeExtractor);
}
