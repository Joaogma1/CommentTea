import { IExtractor } from './IExtractor.js';

/**
 * @class BaseExtractor
 * @extends IExtractor
 * @description Abstract base class providing common functionality for all extractors
 *
 * Design Decision: Provides shared utilities like progress notification and delay,
 * reducing code duplication across platform-specific extractors (DRY principle)
 */
export class BaseExtractor extends IExtractor {
  constructor() {
    super();
    this.progressCallback = null;
  }

  /**
   * @description Registers a callback for progress updates
   * @param {Function} callback - Callback function (message: string, progress: number) => void
   */
  onProgress(callback) {
    this.progressCallback = callback;
  }

  /**
   * @protected
   * @description Notifies progress to registered callback and sends message to extension
   * @param {string} message - Progress message (i18n key)
   * @param {number} progress - Progress value between 0 and 1
   * @param {Object|null} params - Optional parameters for i18n interpolation
   */
  notifyProgress(message, progress, params = null) {
    console.log(`[Extractor Progress] ${message} (${Math.round(progress * 100)}%)`, params || '');

    if (this.progressCallback) {
      this.progressCallback(message, progress, params);
    }

    // Também envia mensagem para o popup via chrome.runtime
    try {
      chrome.runtime.sendMessage({
        type: 'extraction_progress',
        message,
        progress,
        params
      });
    } catch (error) {
      // Silently fail if popup is not open
      console.debug('Could not send progress to popup:', error.message);
    }
  }

  /**
   * @protected
   * @description Utility method to create a delay (for async operations)
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise<void>}
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * @protected
   * @description Waits for an element to appear in the DOM
   * @param {string} selector - CSS selector for the element
   * @param {number} timeout - Maximum time to wait in milliseconds (default: 10000)
   * @returns {Promise<Element>} The found element
   * @throws {Error} If element not found within timeout
   */
  async waitForElement(selector, timeout = 10000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const element = document.querySelector(selector);
      if (element) {
        return element;
      }
      await this.delay(100);
    }

    throw new Error(`Element not found: ${selector} (timeout after ${timeout}ms)`);
  }

  /**
   * @protected
   * @description Safely extracts text content from an element
   * @param {Element} element - DOM element
   * @param {string} selector - CSS selector relative to element
   * @param {string} defaultValue - Default value if not found
   * @returns {string} Extracted text or default value
   */
  safeTextExtract(element, selector, defaultValue = '') {
    try {
      const targetElement = element.querySelector(selector);
      return targetElement?.textContent?.trim() || defaultValue;
    } catch (error) {
      console.debug(`Safe extract failed for ${selector}:`, error);
      return defaultValue;
    }
  }

  /**
   * @protected
   * @description Safely extracts attribute from an element
   * @param {Element} element - DOM element
   * @param {string} selector - CSS selector relative to element
   * @param {string} attribute - Attribute name to extract
   * @param {string} defaultValue - Default value if not found
   * @returns {string} Extracted attribute or default value
   */
  safeAttributeExtract(element, selector, attribute, defaultValue = '') {
    try {
      const targetElement = element.querySelector(selector);
      return targetElement?.getAttribute(attribute) || defaultValue;
    } catch (error) {
      console.debug(`Safe attribute extract failed for ${selector}.${attribute}:`, error);
      return defaultValue;
    }
  }
}
