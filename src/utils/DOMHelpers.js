/**
 * @class DOMHelpers
 * @description Utility class for DOM manipulation and extraction
 * 
 * Design Decision: Centralized DOM helpers reduce code duplication and provide
 * consistent error handling across extractors. Static methods allow easy usage
 * without instantiation.
 */
export class DOMHelpers {
  /**
   * @static
   * @description Safely extracts text content from an element
   * @param {Element|null} element - DOM element
   * @param {string} [defaultValue=''] - Default value if extraction fails
   * @returns {string} Extracted text or default value
   */
  static getText(element, defaultValue = '') {
    try {
      return element?.textContent?.trim() || defaultValue;
    } catch (error) {
      console.debug('getText failed:', error);
      return defaultValue;
    }
  }

  /**
   * @static
   * @description Safely extracts text from a child element using selector
   * @param {Element} parentElement - Parent DOM element
   * @param {string} selector - CSS selector
   * @param {string} [defaultValue=''] - Default value if extraction fails
   * @returns {string} Extracted text or default value
   */
  static getTextFrom(parentElement, selector, defaultValue = '') {
    try {
      const element = parentElement?.querySelector(selector);
      return this.getText(element, defaultValue);
    } catch (error) {
      console.debug(`getTextFrom failed for ${selector}:`, error);
      return defaultValue;
    }
  }

  /**
   * @static
   * @description Safely extracts attribute from an element
   * @param {Element|null} element - DOM element
   * @param {string} attribute - Attribute name
   * @param {string} [defaultValue=''] - Default value if extraction fails
   * @returns {string} Extracted attribute or default value
   */
  static getAttribute(element, attribute, defaultValue = '') {
    try {
      return element?.getAttribute(attribute) || defaultValue;
    } catch (error) {
      console.debug(`getAttribute failed for ${attribute}:`, error);
      return defaultValue;
    }
  }

  /**
   * @static
   * @description Safely extracts attribute from a child element using selector
   * @param {Element} parentElement - Parent DOM element
   * @param {string} selector - CSS selector
   * @param {string} attribute - Attribute name
   * @param {string} [defaultValue=''] - Default value if extraction fails
   * @returns {string} Extracted attribute or default value
   */
  static getAttributeFrom(parentElement, selector, attribute, defaultValue = '') {
    try {
      const element = parentElement?.querySelector(selector);
      return this.getAttribute(element, attribute, defaultValue);
    } catch (error) {
      console.debug(`getAttributeFrom failed for ${selector}.${attribute}:`, error);
      return defaultValue;
    }
  }

  /**
   * @static
   * @description Checks if element exists and is visible
   * @param {Element|string} elementOrSelector - Element or CSS selector
   * @returns {boolean} True if element exists and is visible
   */
  static isVisible(elementOrSelector) {
    try {
      const element = typeof elementOrSelector === 'string'
        ? document.querySelector(elementOrSelector)
        : elementOrSelector;
      
      if (!element) return false;
      
      const style = window.getComputedStyle(element);
      return style.display !== 'none' 
        && style.visibility !== 'hidden' 
        && style.opacity !== '0';
    } catch (error) {
      return false;
    }
  }

  /**
   * @static
   * @description Waits for an element to appear in the DOM
   * @param {string} selector - CSS selector
   * @param {number} [timeout=10000] - Maximum time to wait in milliseconds
   * @returns {Promise<Element>} The found element
   * @throws {Error} If element not found within timeout
   */
  static async waitForElement(selector, timeout = 10000) {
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
   * @static
   * @description Waits for elements to appear in the DOM
   * @param {string} selector - CSS selector
   * @param {number} minCount - Minimum number of elements to wait for
   * @param {number} [timeout=10000] - Maximum time to wait in milliseconds
   * @returns {Promise<NodeList>} The found elements
   * @throws {Error} If minimum elements not found within timeout
   */
  static async waitForElements(selector, minCount = 1, timeout = 10000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const elements = document.querySelectorAll(selector);
      if (elements.length >= minCount) {
        return elements;
      }
      await this.delay(100);
    }
    
    throw new Error(`Elements not found: ${selector} (min: ${minCount}, timeout after ${timeout}ms)`);
  }

  /**
   * @static
   * @description Creates a delay
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise<void>}
   */
  static delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * @static
   * @description Clicks an element safely
   * @param {Element|string} elementOrSelector - Element or CSS selector
   * @returns {boolean} True if click succeeded
   */
  static click(elementOrSelector) {
    try {
      const element = typeof elementOrSelector === 'string'
        ? document.querySelector(elementOrSelector)
        : elementOrSelector;
      
      if (element) {
        element.click();
        return true;
      }
      return false;
    } catch (error) {
      console.debug('Click failed:', error);
      return false;
    }
  }

  /**
   * @static
   * @description Extracts video ID from YouTube URL
   * @param {string} url - YouTube URL
   * @returns {string|null} Video ID or null if not found
   */
  static extractYouTubeVideoId(url) {
    try {
      const urlObj = new URL(url);
      
      // Format: youtube.com/watch?v=VIDEO_ID
      if (urlObj.hostname.includes('youtube.com') && urlObj.pathname === '/watch') {
        return urlObj.searchParams.get('v');
      }
      
      // Format: youtu.be/VIDEO_ID
      if (urlObj.hostname === 'youtu.be') {
        return urlObj.pathname.substring(1);
      }
      
      return null;
    } catch (error) {
      console.debug('Failed to extract video ID:', error);
      return null;
    }
  }

  /**
   * @static
   * @description Removes all children from an element
   * @param {Element|string} elementOrSelector - Element or CSS selector
   */
  static clearChildren(elementOrSelector) {
    try {
      const element = typeof elementOrSelector === 'string'
        ? document.querySelector(elementOrSelector)
        : elementOrSelector;
      
      if (element) {
        while (element.firstChild) {
          element.removeChild(element.firstChild);
        }
      }
    } catch (error) {
      console.debug('clearChildren failed:', error);
    }
  }

  /**
   * @static
   * @description Checks if element has a specific class
   * @param {Element} element - DOM element
   * @param {string} className - Class name to check
   * @returns {boolean} True if element has the class
   */
  static hasClass(element, className) {
    try {
      return element?.classList?.contains(className) || false;
    } catch (error) {
      return false;
    }
  }

  /**
   * @static
   * @description Finds all elements matching multiple selectors
   * @param {Element} parentElement - Parent element to search within
   * @param {string[]} selectors - Array of CSS selectors to try
   * @returns {Element|null} First matching element or null
   */
  static queryMultiple(parentElement, selectors) {
    for (const selector of selectors) {
      const element = parentElement.querySelector(selector);
      if (element) {
        return element;
      }
    }
    return null;
  }

  /**
   * @static
   * @description Observes DOM changes until a condition is met
   * @param {Element} targetElement - Element to observe
   * @param {Function} conditionFn - Function that returns true when condition is met
   * @param {number} [timeout=10000] - Maximum time to wait
   * @returns {Promise<boolean>} True if condition was met
   */
  static async observeUntil(targetElement, conditionFn, timeout = 10000) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      // Checa se já está satisfeito
      if (conditionFn()) {
        resolve(true);
        return;
      }
      
      const observer = new MutationObserver(() => {
        if (conditionFn()) {
          observer.disconnect();
          resolve(true);
        } else if (Date.now() - startTime > timeout) {
          observer.disconnect();
          resolve(false);
        }
      });
      
      observer.observe(targetElement, {
        childList: true,
        subtree: true
      });
      
      // Timeout de segurança
      setTimeout(() => {
        observer.disconnect();
        resolve(false);
      }, timeout);
    });
  }
}

