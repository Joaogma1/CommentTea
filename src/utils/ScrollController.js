/**
 * @class ScrollController
 * @description Handles auto-scrolling to load dynamic content
 *
 * Design Decision: Separate class for scroll logic allows reuse across different platforms
 * (YouTube, Twitter, Reddit, etc.). This follows the Single Responsibility Principle -
 * ScrollController is only responsible for scrolling and detecting when content finishes loading.
 */
export class ScrollController {
  constructor() {
    this.progressCallback = null;
  }

  /**
   * @description Registers a callback for progress updates
   * @param {Function} callback - Callback function (current: number, total: number) => void
   */
  onProgress(callback) {
    this.progressCallback = callback;
  }

  /**
   * @description Scrolls to bottom of page to load all dynamic content
   * @param {Object} options - Scroll configuration
   * @param {string} [options.containerSelector] - CSS selector for scroll container (default: window)
   * @param {string} options.itemSelector - CSS selector for items to count
   * @param {number} [options.maxScrolls=50] - Maximum number of scroll attempts
   * @param {number} [options.delayMs=2000] - Delay between scrolls in milliseconds
   * @param {number} [options.stableThreshold=3] - Number of stable checks before stopping
   * @returns {Promise<number>} Total items loaded
   */
  async scrollToLoadAll(options) {
    const {
      containerSelector = null,
      itemSelector,
      maxScrolls = 50,
      delayMs = 2000,
      stableThreshold = 3
    } = options;

    console.log(`[ScrollController] Starting auto-scroll for ${itemSelector}`);

    let scrollCount = 0;
    let lastItemCount = 0;
    let stableCount = 0;

    while (scrollCount < maxScrolls) {
      // Faz o scroll até o final
      this._scrollToBottom(containerSelector);

      // Aguarda o carregamento
      await this.delay(delayMs);

      // Conta quantos itens temos agora
      const currentCount = document.querySelectorAll(itemSelector).length;

      console.log(`[ScrollController] Scroll ${scrollCount + 1}: ${currentCount} items loaded`);

      // Se não carregou novos itens
      if (currentCount === lastItemCount) {
        stableCount++;
        console.log(`[ScrollController] No new items (stable count: ${stableCount}/${stableThreshold})`);

        // Se ficou estável por N vezes, para
        if (stableCount >= stableThreshold) {
          console.log(`[ScrollController] Content appears fully loaded (${currentCount} items)`);
          break;
        }
      } else {
        // Reseta contador de estabilidade se novos itens foram carregados
        stableCount = 0;
      }

      lastItemCount = currentCount;
      scrollCount++;

      // Notifica progresso
      this._notifyProgress({
        current: currentCount,
        scrolls: scrollCount,
        maxScrolls: maxScrolls
      });

      // Se atingiu o limite de scrolls
      if (scrollCount >= maxScrolls) {
        console.log(`[ScrollController] Reached maximum scrolls (${maxScrolls})`);
        break;
      }
    }

    console.log(`[ScrollController] Finished. Total items: ${lastItemCount}, Scrolls: ${scrollCount}`);

    // Scroll de volta para o topo dos comentários (opcional)
    this._scrollToTop(containerSelector);

    return lastItemCount;
  }

  /**
   * @private
   * @description Scroll to the bottom of page or container
   * @param {string|null} containerSelector - CSS selector for container or null for window
   */
  _scrollToBottom(containerSelector) {
    if (containerSelector) {
      const container = document.querySelector(containerSelector);
      if (container) {
        // Scroll smoothly within the container only
        container.scrollTo({
          top: container.scrollHeight,
          behavior: 'smooth'
        });
        return; // Only scroll container, not window
      }
    }

    // Fallback: scroll window only if no container specified
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth'
    });
  }

  /**
   * @private
   * @description Scroll to the top of page or container
   * @param {string|null} containerSelector - CSS selector for container or null for window
   */
  _scrollToTop(containerSelector) {
    if (containerSelector) {
      const container = document.querySelector(containerSelector);
      if (container) {
        container.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
        return; // Only scroll container, not window
      }
    }

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  /**
   * @private
   * @description Notifies progress to registered callback
   * @param {Object} progress - Progress information
   */
  _notifyProgress(progress) {
    if (this.progressCallback) {
      this.progressCallback(progress);
    }

    // Também envia mensagem para o popup
    try {
      chrome.runtime.sendMessage({
        type: 'scroll_progress',
        data: progress
      });
    } catch (error) {
      // Silently fail if popup is not open
      console.debug('Could not send scroll progress:', error.message);
    }
  }

  /**
   * @description Utility method to create a delay
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise<void>}
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * @description Scrolls element into view smoothly
   * @param {Element|string} elementOrSelector - Element or CSS selector
   * @param {Object} [options] - Scroll options
   * @param {string} [options.behavior='smooth'] - Scroll behavior
   * @param {string} [options.block='center'] - Vertical alignment
   */
  scrollIntoView(elementOrSelector, options = {}) {
    const element = typeof elementOrSelector === 'string'
      ? document.querySelector(elementOrSelector)
      : elementOrSelector;

    if (element) {
      element.scrollIntoView({
        behavior: options.behavior || 'smooth',
        block: options.block || 'center'
      });
    }
  }

  /**
   * @description Waits for a specific number of items to be loaded
   * @param {string} itemSelector - CSS selector for items
   * @param {number} targetCount - Target number of items
   * @param {number} timeout - Maximum time to wait in milliseconds
   * @returns {Promise<boolean>} True if target count reached
   */
  async waitForItems(itemSelector, targetCount, timeout = 30000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const currentCount = document.querySelectorAll(itemSelector).length;

      if (currentCount >= targetCount) {
        return true;
      }

      await this.delay(500);
    }

    return false;
  }
}
