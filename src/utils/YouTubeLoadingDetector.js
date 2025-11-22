/**
 * @class YouTubeLoadingDetector
 * @description Detecta quando o YouTube está carregando comentários usando MutationObserver
 *
 * Descoberta via Browser Inspection:
 * - YouTube remove ytd-continuation-item-renderer quando começa a carregar
 * - Adiciona batch de ~20 ytd-comment-thread-renderer
 * - Adiciona novo ytd-continuation-item-renderer quando termina
 *
 * Este approach é MUITO mais eficiente que polling com delays fixos!
 */
export class YouTubeLoadingDetector {
  constructor() {
    this.observer = null;
    this.isLoading = false;
    this.onLoadingStartCallback = null;
    this.onLoadingCompleteCallback = null;
    this.onCommentsAddedCallback = null;
  }

  /**
   * @description Registra callback quando loading inicia
   * @param {Function} callback - Callback function () => void
   */
  onLoadingStart(callback) {
    this.onLoadingStartCallback = callback;
  }

  /**
   * @description Registra callback quando loading completa
   * @param {Function} callback - Callback function (addedCount: number) => void
   */
  onLoadingComplete(callback) {
    this.onLoadingCompleteCallback = callback;
  }

  /**
   * @description Registra callback quando comentários são adicionados
   * @param {Function} callback - Callback function (count: number, totalCount: number) => void
   */
  onCommentsAdded(callback) {
    this.onCommentsAddedCallback = callback;
  }

  /**
   * @description Inicia observação da seção de comentários
   * @param {string} [sectionSelector='ytd-comments#comments ytd-item-section-renderer#sections'] - Seletor da seção
   */
  startObserving(sectionSelector = 'ytd-comments#comments ytd-item-section-renderer#sections') {
    const itemSection = document.querySelector(sectionSelector);

    if (!itemSection) {
      console.warn('[YouTubeLoadingDetector] Item section not found');
      return false;
    }

    console.log('[YouTubeLoadingDetector] Starting observation...');

    // Variável para rastrear comentários adicionados no batch atual
    let currentBatchCount = 0;

    this.observer = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        if (mutation.type === 'childList') {
          // Detecta remoção de continuation = loading iniciou
          const removedContinuation = Array.from(mutation.removedNodes).find(
            n => n.nodeName === 'YTD-CONTINUATION-ITEM-RENDERER'
          );

          if (removedContinuation) {
            this.isLoading = true;
            currentBatchCount = 0; // Reseta contador do batch
            console.log('[YouTubeLoadingDetector] Loading started (continuation removed)');

            if (this.onLoadingStartCallback) {
              this.onLoadingStartCallback();
            }
          }

          // Detecta adição de comentários
          const addedComments = Array.from(mutation.addedNodes).filter(
            n => n.nodeName === 'YTD-COMMENT-THREAD-RENDERER'
          );

          if (addedComments.length > 0) {
            currentBatchCount += addedComments.length; // Acumula no batch atual
            const totalComments = document.querySelectorAll('ytd-comment-thread-renderer').length;
            console.log(`[YouTubeLoadingDetector] ${addedComments.length} comments added (batch total: ${currentBatchCount}, overall: ${totalComments})`);

            if (this.onCommentsAddedCallback) {
              this.onCommentsAddedCallback(addedComments.length, totalComments);
            }
          }

          // Detecta adição de continuation = loading completo
          const addedContinuation = Array.from(mutation.addedNodes).find(
            n => n.nodeName === 'YTD-CONTINUATION-ITEM-RENDERER'
          );

          if (addedContinuation && this.isLoading) {
            this.isLoading = false;
            console.log(`[YouTubeLoadingDetector] Loading complete (batch size: ${currentBatchCount})`);

            if (this.onLoadingCompleteCallback) {
              this.onLoadingCompleteCallback(currentBatchCount); // Usa o count acumulado correto
            }

            currentBatchCount = 0; // Reseta para próximo batch
          }
        }
      });
    });

    this.observer.observe(itemSection, {
      childList: true,
      subtree: false // Apenas direct children
    });

    console.log('[YouTubeLoadingDetector] Observer started');
    return true;
  }

  /**
   * @description Para a observação
   */
  stopObserving() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
      console.log('[YouTubeLoadingDetector] Observer stopped');
    }
  }

  /**
   * @description Verifica se YouTube está carregando comentários
   * @returns {boolean} True se loading
   */
  isCurrentlyLoading() {
    return this.isLoading;
  }

  /**
   * @description Aguarda até que o loading termine
   * @param {number} [timeout=30000] - Timeout em ms
   * @returns {Promise<boolean>} True se loading terminou, false se timeout
   */
  async waitForLoadingComplete(timeout = 30000) {
    if (!this.isLoading) {
      return true; // Já não está carregando
    }

    return new Promise((resolve) => {
      const startTime = Date.now();

      const checkInterval = setInterval(() => {
        if (!this.isLoading) {
          clearInterval(checkInterval);
          console.log('[YouTubeLoadingDetector] Loading completed');
          resolve(true);
        } else if (Date.now() - startTime > timeout) {
          clearInterval(checkInterval);
          console.warn('[YouTubeLoadingDetector] Timeout waiting for loading to complete');
          resolve(false);
        }
      }, 100);
    });
  }

  /**
   * @description Verifica se existe continuation spinner visível
   * @returns {boolean} True se spinner está visível (mais comentários disponíveis)
   */
  hasMoreComments() {
    const continuation = document.querySelector('ytd-comments ytd-item-section-renderer > ytd-continuation-item-renderer');

    if (!continuation) {
      return false;
    }

    // Verifica se está visível
    const isVisible = continuation.offsetParent !== null;

    // Também verifica o spinner interno
    const spinner = continuation.querySelector('tp-yt-paper-spinner#spinner');
    const spinnerVisible = spinner ? (window.getComputedStyle(spinner).display !== 'none') : false;

    return isVisible || spinnerVisible;
  }
}
