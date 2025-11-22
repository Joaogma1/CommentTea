/**
 * @class ScrollController
 * @description Handles auto-scrolling to load dynamic content
 *
 * Design Decision: Separate class for scroll logic allows reuse across different platforms
 * (YouTube, Twitter, Reddit, etc.). This follows the Single Responsibility Principle -
 * ScrollController is only responsible for scrolling and detecting when content finishes loading.
 *
 * UPDATED: Agora usa detecção inteligente de loading via MutationObserver
 * ao invés de delays fixos cegos!
 */
export class ScrollController {
  constructor() {
    this.progressCallback = null;
    this.loadingDetector = null; // Será injetado para YouTube
  }

  /**
   * @description Define um detector de loading customizado (ex: YouTubeLoadingDetector)
   * @param {Object} detector - Detector com métodos startObserving(), waitForLoadingComplete(), etc.
   */
  setLoadingDetector(detector) {
    this.loadingDetector = detector;
    console.log('[ScrollController] Loading detector set:', detector.constructor.name);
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
   * @param {number} [options.delayMs=2000] - Base delay between scrolls in milliseconds (adaptive)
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

    // Adaptive delay settings
    let currentDelay = delayMs;
    const MIN_DELAY = delayMs;
    const MAX_DELAY = 5000;
    const DELAY_INCREMENT = 500;

    while (scrollCount < maxScrolls) {
      // Faz o scroll até o final
      const scrolledToBottom = this._scrollToBottom(containerSelector);

      // SMART LOADING: Se temos um detector, aguarda ele sinalizar que terminou
      if (this.loadingDetector) {
        console.log('[ScrollController] Waiting for loading detector...');
        const loadingComplete = await this.loadingDetector.waitForLoadingComplete(10000);

        if (!loadingComplete) {
          console.warn('[ScrollController] Loading detector timeout, falling back to delay');
          await this.delay(currentDelay);
        } else {
          console.log('[ScrollController] Loading detector confirmed completion');
          // Pequeno delay extra para estabilidade
          await this.delay(500);
        }
      } else {
        // Fallback: Aguarda o carregamento com delay adaptivo
        await this.delay(currentDelay);
      }

      // Conta quantos itens temos agora
      const currentCount = document.querySelectorAll(itemSelector).length;

      console.log(`[ScrollController] Scroll ${scrollCount + 1}: ${currentCount} items loaded (delay: ${currentDelay}ms)`);

      // Se não carregou novos itens
      if (currentCount === lastItemCount) {
        stableCount++;
        // Aumenta delay se não há novos itens (apenas se não usar detector)
        if (!this.loadingDetector) {
          currentDelay = Math.min(currentDelay + DELAY_INCREMENT, MAX_DELAY);
        }
        console.log(`[ScrollController] No new items (stable count: ${stableCount}/${stableThreshold}, delay: ${currentDelay}ms)`);

        // Se ficou estável por N vezes, para
        if (stableCount >= stableThreshold) {
          console.log(`[ScrollController] Content appears fully loaded (${currentCount} items)`);
          break;
        }
      } else {
        // Reseta contador de estabilidade e delay se novos itens foram carregados
        stableCount = 0;
        currentDelay = MIN_DELAY;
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

    // Scroll de volta para o topo da página
    this._scrollToTop(containerSelector);

    return lastItemCount;
  }

  /**
   * @private
   * @description Scroll to the bottom of page or container
   * @param {string|null} containerSelector - CSS selector for container or null for window
   * @returns {boolean} True if scrolled to bottom
   */
  _scrollToBottom(containerSelector) {
    // IMPORTANTE: YouTube carrega comentários baseado no scroll da JANELA, não do container
    // Precisamos scrollar a janela para triggerar o lazy loading do YouTube

    const beforeWindowScroll = window.scrollY;
    const maxScroll = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    );

    // Scroll da janela até o final da página
    window.scrollTo({
      top: maxScroll,
      behavior: 'instant' // instant para não criar atrasos
    });

    const afterWindowScroll = window.scrollY;
    const windowAtBottom = (afterWindowScroll + window.innerHeight >= maxScroll - 50);

    console.log(`[ScrollController] Window scroll: ${beforeWindowScroll} -> ${afterWindowScroll}, maxHeight: ${maxScroll}, atBottom: ${windowAtBottom}`);

    return windowAtBottom;
  }

  /**
   * @private
   * @description Scroll to the top of page or container
   * @param {string|null} containerSelector - CSS selector for container or null for window
   */
  _scrollToTop(containerSelector) {
    console.log('[ScrollController] Scrolling back to top...');

    // Primeiro, scroll do container de comentários se especificado
    if (containerSelector) {
      const container = document.querySelector(containerSelector);
      if (container) {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    // Depois, scroll da janela para o topo da página
    window.scrollTo({ top: 0, behavior: 'smooth' });

    console.log('[ScrollController] Scrolled back to top');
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

  /**
   * @description Scrolls até carregar um número específico de itens
   * @param {Object} options - Opções de scroll
   * @param {string|null} [options.containerSelector] - Seletor CSS do container (null = window)
   * @param {string} options.itemSelector - Seletor CSS dos itens a contar
   * @param {number} options.targetCount - Número alvo de itens a carregar
   * @param {number} [options.maxScrolls=100] - Número máximo de tentativas de scroll
   * @param {number} [options.delayMs=2000] - Delay base entre scrolls em milissegundos (adaptivo)
   * @param {number} [options.stableThreshold=3] - Número de verificações estáveis antes de parar
   * @param {number} [options.timeout=300000] - Timeout total em milissegundos (5 minutos padrão)
   * @returns {Promise<Object>} Objeto com { success: boolean, finalCount: number, targetCount: number }
   */
  async scrollUntilCount(options) {
    const {
      containerSelector = null,
      itemSelector,
      targetCount,
      maxScrolls = 100,
      delayMs = 2000,
      stableThreshold = 3,
      timeout = 300000
    } = options;

    console.log(`[ScrollController] Starting scroll until count: target=${targetCount}, selector=${itemSelector}`);

    const startTime = Date.now();
    let scrollCount = 0;
    let lastItemCount = 0;
    let stableCount = 0;

    // Adaptive delay settings - aumentado para dar mais tempo ao YouTube carregar
    let currentDelay = delayMs;
    const MIN_DELAY = delayMs;
    const MAX_DELAY = 8000; // Aumentado de 5000 para 8000ms
    const DELAY_INCREMENT = 1000; // Aumentado de 500 para 1000ms

    while (scrollCount < maxScrolls) {
      // Verifica se atingiu o timeout total
      if (Date.now() - startTime > timeout) {
        console.log(`[ScrollController] Timeout reached after ${scrollCount} scrolls`);
        this._scrollToTop(containerSelector);
        return {
          success: false,
          finalCount: lastItemCount,
          targetCount: targetCount,
          scrolls: scrollCount,
          reason: 'timeout'
        };
      }

      // Faz o scroll até o final
      const scrolledToBottom = this._scrollToBottom(containerSelector);

      // SMART LOADING: Se temos um detector, aguarda ele sinalizar que terminou
      if (this.loadingDetector) {
        console.log('[ScrollController] Waiting for loading detector...');
        const loadingComplete = await this.loadingDetector.waitForLoadingComplete(10000);

        if (!loadingComplete) {
          console.warn('[ScrollController] Loading detector timeout, falling back to delay');
          await this.delay(currentDelay);
        } else {
          console.log('[ScrollController] Loading detector confirmed completion');
          // Pequeno delay extra para estabilidade
          await this.delay(500);
        }
      } else {
        // Fallback: Aguarda o carregamento com delay adaptivo
        await this.delay(currentDelay);
      }

      // Conta quantos itens temos agora
      const currentCount = document.querySelectorAll(itemSelector).length;

      console.log(`[ScrollController] Scroll ${scrollCount + 1}: ${currentCount}/${targetCount} items loaded (delay: ${currentDelay}ms)`);

      // Notifica progresso
      this._notifyProgress({
        current: currentCount,
        target: targetCount,
        scrolls: scrollCount + 1,
        maxScrolls: maxScrolls,
        progress: Math.min(currentCount / targetCount, 1.0)
      });

      // Verifica se atingiu ou excedeu o alvo
      if (currentCount >= targetCount) {
        console.log(`[ScrollController] Target count reached! (${currentCount}/${targetCount})`);
        // Scroll de volta para o topo da página
        this._scrollToTop(containerSelector);

        return {
          success: true,
          finalCount: currentCount,
          targetCount: targetCount,
          scrolls: scrollCount + 1,
          reason: 'target_reached'
        };
      }

      // Se não carregou novos itens
      if (currentCount === lastItemCount) {
        stableCount++;
        // Aumenta delay se não há novos itens (apenas se não usar detector)
        if (!this.loadingDetector) {
          currentDelay = Math.min(currentDelay + DELAY_INCREMENT, MAX_DELAY);
        }
        console.log(`[ScrollController] No new items (stable: ${stableCount}/${stableThreshold}, delay: ${currentDelay}ms)`);

        // Se ficou estável por N vezes, para (provavelmente chegou no fim)
        if (stableCount >= stableThreshold) {
          console.log(`[ScrollController] Content appears fully loaded at ${currentCount} items (target was ${targetCount})`);
          // Scroll de volta para o topo da página
          this._scrollToTop(containerSelector);

          return {
            success: false,
            finalCount: currentCount,
            targetCount: targetCount,
            scrolls: scrollCount + 1,
            reason: 'reached_end'
          };
        }
      } else {
        // Reseta contador de estabilidade e delay se novos itens foram carregados
        stableCount = 0;
        if (!this.loadingDetector) {
          currentDelay = MIN_DELAY;
        }
      }

      lastItemCount = currentCount;
      scrollCount++;

      // Se atingiu o limite de scrolls
      if (scrollCount >= maxScrolls) {
        console.log(`[ScrollController] Reached maximum scrolls (${maxScrolls})`);
        // Scroll de volta para o topo da página
        this._scrollToTop(containerSelector);

        return {
          success: false,
          finalCount: currentCount,
          targetCount: targetCount,
          scrolls: scrollCount,
          reason: 'max_scrolls'
        };
      }
    }

    // Este ponto nunca deve ser alcançado devido às condições acima,
    // mas mantemos por segurança
    this._scrollToTop(containerSelector);

    return {
      success: false,
      finalCount: lastItemCount,
      targetCount: targetCount,
      scrolls: scrollCount,
      reason: 'loop_exit'
    };
  }
}
