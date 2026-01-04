/**
 * YouTubeInteractionService - Seryon Extension
 *
 * Servico para interacoes com YouTube (responder/curtir comentarios).
 * Usa YouTube Data API v3 para reply e DOM manipulation para like.
 *
 * @module services/youtube/YouTubeInteractionService
 */

import { YouTubeAuthService } from '../auth/YouTubeAuthService.js';

/**
 * @class YouTubeInteractionService
 * @description Gerencia interacoes com comentarios do YouTube.
 */
export class YouTubeInteractionService {
  constructor() {
    /**
     * @private
     * @type {YouTubeAuthService}
     * @description Servico de autenticacao
     */
    this.authService = new YouTubeAuthService();

    /**
     * @private
     * @type {string}
     * @description URL base da API YouTube
     */
    this.API_BASE = 'https://www.googleapis.com/youtube/v3';
  }

  /**
   * Posta resposta a um comentario
   * @param {string} parentId - ID do comentario pai
   * @param {string} text - Texto da resposta
   * @returns {Promise<Object>} Comentario criado
   */
  async replyToComment(parentId, text) {
    console.log('[YouTubeInteractionService] Replying to comment:', parentId);

    const token = await this.authService.getToken();

    const response = await fetch(`${this.API_BASE}/comments?part=snippet`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        snippet: {
          parentId: parentId,
          textOriginal: text
        }
      })
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('[YouTubeInteractionService] Reply failed:', error);
      throw new Error(error.error?.message || 'Failed to post reply');
    }

    const result = await response.json();
    console.log('[YouTubeInteractionService] Reply posted successfully');
    return result;
  }

  /**
   * Curte um comentario via manipulacao DOM
   * YouTube API v3 nao suporta curtir comentarios diretamente,
   * entao usamos interacao com a pagina.
   * @param {string} commentId - ID do comentario
   * @param {HTMLElement} commentElement - Elemento do comentario no DOM
   * @returns {Promise<boolean>} Sucesso da operacao
   */
  async likeComment(commentId, commentElement) {
    console.log('[YouTubeInteractionService] Liking comment:', commentId);

    try {
      if (!commentElement) {
        console.warn('[YouTubeInteractionService] No comment element provided');
        return false;
      }

      // Procura botao de like no elemento do comentario
      const likeButton = this.findLikeButton(commentElement);

      if (likeButton) {
        likeButton.click();
        console.log('[YouTubeInteractionService] Like button clicked');
        return true;
      }

      console.warn('[YouTubeInteractionService] Like button not found');
      return false;
    } catch (error) {
      console.error('[YouTubeInteractionService] Like failed:', error);
      return false;
    }
  }

  /**
   * Procura botao de like no elemento do comentario
   * @private
   * @param {HTMLElement} element - Elemento do comentario
   * @returns {HTMLElement|null}
   */
  findLikeButton(element) {
    // Seletores para diferentes versoes do YouTube
    const selectors = [
      '#like-button button',
      '#like-button ytd-toggle-button-renderer button',
      'ytd-toggle-button-renderer#like-button button',
      '[aria-label*="like" i] button',
      '[aria-label*="Like" i]',
      'yt-button-shape button[aria-label*="like" i]'
    ];

    for (const selector of selectors) {
      const button = element.querySelector(selector);
      if (button) return button;
    }

    return null;
  }

  /**
   * Navega ate um comentario na pagina do YouTube
   * @param {string} commentId - ID do comentario
   * @param {Object} commentData - Dados do comentario para busca alternativa
   * @returns {Promise<{success: boolean, element: HTMLElement|null}>}
   */
  async navigateToComment(commentId, commentData = {}) {
    console.log('[YouTubeInteractionService] Navigating to comment:', commentId);

    try {
      // Expande secao de comentarios se necessario
      await this.expandCommentsSection();

      // Aguarda comentarios carregarem
      await this.waitForComments();

      // Busca o comentario pelo ID
      let commentElement = this.findCommentById(commentId);

      // Se nao encontrou, tenta buscar pelo texto/autor
      if (!commentElement && commentData.text) {
        commentElement = this.findCommentByContent(commentData);
      }

      if (commentElement) {
        // Scroll suave ate o comentario
        commentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Highlight temporario
        this.highlightElement(commentElement);

        return { success: true, element: commentElement };
      }

      console.warn('[YouTubeInteractionService] Comment not found in DOM');
      return { success: false, element: null };
    } catch (error) {
      console.error('[YouTubeInteractionService] Navigation failed:', error);
      return { success: false, element: null };
    }
  }

  /**
   * Expande secao de comentarios se estiver colapsada
   * @private
   * @returns {Promise<void>}
   */
  async expandCommentsSection() {
    // Procura botao de expandir comentarios
    const expandBtn = document.querySelector(
      'ytd-comments-header-renderer #title, ' +
      '#comments-button, ' +
      'tp-yt-paper-button#more-button'
    );

    if (expandBtn) {
      expandBtn.click();
      await this.wait(500);
    }
  }

  /**
   * Aguarda comentarios carregarem
   * @private
   * @returns {Promise<void>}
   */
  async waitForComments() {
    const maxAttempts = 20;
    let attempts = 0;

    while (attempts < maxAttempts) {
      const comments = document.querySelectorAll('ytd-comment-thread-renderer');
      if (comments.length > 0) return;

      await this.wait(250);
      attempts++;
    }
  }

  /**
   * Busca comentario pelo ID no DOM
   * @private
   * @param {string} commentId - ID do comentario
   * @returns {HTMLElement|null}
   */
  findCommentById(commentId) {
    // Procura por data-comment-id ou outros atributos
    const selectors = [
      `[data-comment-id="${commentId}"]`,
      `ytd-comment-thread-renderer[data-cid="${commentId}"]`,
      `#comment-${commentId}`
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }

    // Busca em todos os comentarios pelo ID no atributo
    const allComments = document.querySelectorAll('ytd-comment-thread-renderer');
    for (const comment of allComments) {
      const cid = comment.getAttribute('data-cid') ||
                  comment.querySelector('[data-cid]')?.getAttribute('data-cid');
      if (cid === commentId) return comment;
    }

    return null;
  }

  /**
   * Busca comentario pelo conteudo (texto/autor)
   * @private
   * @param {Object} commentData - Dados do comentario
   * @returns {HTMLElement|null}
   */
  findCommentByContent(commentData) {
    const allComments = document.querySelectorAll('ytd-comment-thread-renderer');

    for (const comment of allComments) {
      const textElement = comment.querySelector('#content-text');
      const authorElement = comment.querySelector('#author-text');

      const text = textElement?.textContent?.trim() || '';
      const author = authorElement?.textContent?.trim() || '';

      // Match parcial do texto e autor
      const textMatch = commentData.text &&
        text.toLowerCase().includes(commentData.text.substring(0, 50).toLowerCase());
      const authorMatch = commentData.author &&
        author.toLowerCase().includes(commentData.author.toLowerCase().replace('@', ''));

      if (textMatch || (authorMatch && text.length > 0)) {
        return comment;
      }
    }

    return null;
  }

  /**
   * Destaca elemento temporariamente
   * @private
   * @param {HTMLElement} element - Elemento a destacar
   */
  highlightElement(element) {
    const originalBg = element.style.backgroundColor;
    const originalTransition = element.style.transition;

    element.style.transition = 'background-color 0.3s ease';
    element.style.backgroundColor = 'rgba(66, 133, 244, 0.2)';

    setTimeout(() => {
      element.style.backgroundColor = originalBg;
      setTimeout(() => {
        element.style.transition = originalTransition;
      }, 300);
    }, 2000);
  }

  /**
   * Aguarda um tempo
   * @private
   * @param {number} ms - Milissegundos
   * @returns {Promise<void>}
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Verifica se OAuth esta configurado e usuario autenticado
   * @returns {Promise<boolean>}
   */
  async isReady() {
    return this.authService.isAuthenticated();
  }

  /**
   * Obtem servico de autenticacao
   * @returns {YouTubeAuthService}
   */
  getAuthService() {
    return this.authService;
  }
}
