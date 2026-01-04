/**
 * CommentCard Component - Seryon Extension
 *
 * Componente para exibir um comentario individual.
 * Inclui avatar, metadados e acoes.
 *
 * @module overlay/components/CommentCard
 */

/**
 * @class CommentCard
 * @description Card que exibe um comentario com autor, texto, likes e acoes.
 */
export class CommentCard {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   * @param {Object} comment - Dados do comentario
   * @param {Object} options - Opcoes adicionais
   * @param {string} options.searchQuery - Query de busca para highlighting
   * @param {boolean} options.isYouTubeAuthenticated - Se usuario esta autenticado com YouTube
   */
  constructor(controller, comment, options = {}) {
    /**
     * @private
     * @type {Object}
     * @description Referencia ao controller principal
     */
    this.controller = controller;

    /**
     * @private
     * @type {Object}
     * @description Dados do comentario
     */
    this.comment = comment;

    /**
     * @private
     * @type {string}
     * @description Query de busca para highlighting
     */
    this.searchQuery = options.searchQuery || '';

    /**
     * @private
     * @type {boolean}
     * @description Se usuario esta autenticado com YouTube para acoes de Reply/Like
     */
    this.isYouTubeAuthenticated = options.isYouTubeAuthenticated || false;

    /**
     * @public
     * @type {HTMLElement|null}
     * @description Elemento DOM do componente
     */
    this.element = null;

    // Renderiza o componente
    this.render();
  }

  /**
   * Renderiza o card
   * @private
   */
  render() {
    const t = this.controller.i18nService.t;
    const comment = this.comment;

    this.element = document.createElement('div');
    this.element.className = 'seryon-comment';
    if (comment.isHarmful) {
      this.element.classList.add('seryon-comment-harmful');
    }
    this.element.dataset.commentId = comment.id || '';

    // Formata timestamp
    const timeAgo = this.formatTimeAgo(comment.publishedTime);

    // Formata likes
    const likesFormatted = this.formatNumber(comment.likes || 0);

    // Badges (owner, member, pinned)
    const badges = this.renderBadges(comment.badges || []);

    // Harmful indicator
    const harmfulIndicator = comment.isHarmful
      ? `<span class="seryon-harmful-badge" title="${t('overlay.harmful_comment')}">
           <span class="material-icons">warning</span>
         </span>`
      : '';

    // Category badges
    const categoryBadges = this.renderCategoryBadges(comment.categories || []);

    this.element.innerHTML = `
      <div class="seryon-avatar">
        ${comment.authorThumbnail || comment.avatarUrl ? `<img src="${this.escapeHtml(comment.authorThumbnail || comment.avatarUrl)}" alt="" loading="lazy" />` : ''}
      </div>

      <div class="seryon-comment-body">
        <div class="seryon-comment-top">
          <div class="seryon-comment-name" title="${this.escapeHtml(comment.author || 'Unknown')}">
            ${this.escapeHtml(comment.author || 'Unknown')}
            ${harmfulIndicator}
            ${badges}
          </div>
          <div class="seryon-comment-meta">
            <span class="seryon-comment-pill">
              <span class="material-icons">schedule</span>
              ${timeAgo}
            </span>
            <span class="seryon-comment-pill">
              <span class="material-icons">thumb_up</span>
              ${likesFormatted}
            </span>
          </div>
        </div>

        ${categoryBadges ? `<div class="seryon-category-badges">${categoryBadges}</div>` : ''}

        <div class="seryon-comment-text">${this.formatCommentText(comment.text || '')}</div>

        ${this.isYouTubeAuthenticated ? `
        <div class="seryon-reply-container hidden">
          <textarea class="seryon-reply-input" placeholder="${t('overlay.reply_placeholder')}"></textarea>
          <div class="seryon-reply-actions">
            <button class="seryon-small-btn" data-action="cancel-reply" type="button">
              <span class="material-icons">close</span>
              ${t('overlay.actions.cancel')}
            </button>
            <button class="seryon-primary-chip" data-action="send-reply" type="button">
              <span class="material-icons">send</span>
              ${t('overlay.actions.send')}
            </button>
          </div>
        </div>
        ` : ''}

        <div class="seryon-comment-actions">
          ${this.isYouTubeAuthenticated ? `
          <button class="seryon-small-btn" data-action="reply" type="button" title="${t('overlay.actions.reply')}">
            <span class="material-icons">reply</span>
            ${t('overlay.actions.reply')}
          </button>
          <button class="seryon-small-btn" data-action="like" type="button" title="${t('overlay.actions.like')}">
            <span class="material-icons">thumb_up</span>
            ${t('overlay.actions.like')}
          </button>
          ` : ''}
          <button class="seryon-small-btn" data-action="copy" type="button">
            <span class="material-icons">content_copy</span>
            ${t('overlay.actions.copy')}
          </button>
        </div>

        ${this.renderRepliesSection(comment)}
      </div>
    `;

    // Configura handlers de acoes
    this.setupActionHandlers();
  }

  /**
   * Renderiza badges do comentario
   * @private
   * @param {Array} badges - Array de badges
   * @returns {string} HTML das badges
   */
  renderBadges(badges) {
    if (!badges || badges.length === 0) return '';

    const badgeIcons = {
      'OWNER': { icon: 'verified', title: 'Channel Owner' },
      'MEMBER': { icon: 'workspace_premium', title: 'Member' },
      'PINNED': { icon: 'push_pin', title: 'Pinned' }
    };

    return badges.map(badge => {
      const config = badgeIcons[badge] || { icon: 'star', title: badge };
      return `<span class="material-icons seryon-badge" title="${config.title}" style="font-size: 14px; margin-left: 4px; color: var(--app-primary);">${config.icon}</span>`;
    }).join('');
  }

  /**
   * Renderiza badges de categoria do comentario
   * @private
   * @param {Array} categories - Array de categorias
   * @returns {string} HTML das badges de categoria
   */
  renderCategoryBadges(categories) {
    if (!categories || categories.length === 0) return '';

    return categories.map(cat =>
      `<span class="seryon-category-badge" data-category="${this.escapeHtml(cat)}">
        ${this.escapeHtml(cat)}
      </span>`
    ).join('');
  }

  /**
   * Renderiza secao de respostas colapsavel
   * @private
   * @param {Object} comment - Dados do comentario
   * @returns {string} HTML da secao de respostas
   */
  renderRepliesSection(comment) {
    // Nao renderiza para replies (evita aninhamento infinito)
    if (comment.isReply) return '';

    // Verifica se tem respostas
    const hasReplies = comment.hasReplies || (comment.replies && comment.replies.length > 0);
    const replyCount = comment.replyCount || comment.replies?.length || 0;

    if (!hasReplies || replyCount === 0) return '';

    const t = this.controller.i18nService.t;
    const repliesText = replyCount === 1 ? '1 reply' : `${replyCount} replies`;

    return `
      <div class="seryon-replies-section" data-collapsed="true">
        <button class="seryon-replies-toggle" data-action="toggle-replies" type="button">
          <span class="material-icons">expand_more</span>
          <span class="toggle-text">${t('overlay.view_replies') || 'View'} ${repliesText}</span>
        </button>
        <div class="seryon-replies-container hidden">
          ${this.renderReplies(comment.replies || [])}
        </div>
      </div>
    `;
  }

  /**
   * Renderiza lista de respostas
   * @private
   * @param {Array} replies - Array de respostas
   * @returns {string} HTML das respostas
   */
  renderReplies(replies) {
    if (!replies || replies.length === 0) return '';

    return replies.map(reply => {
      const timeAgo = this.formatTimeAgo(reply.publishedTime);
      const likesFormatted = this.formatNumber(reply.likes || 0);
      const badges = this.renderBadges(reply.badges || []);

      return `
        <div class="seryon-reply-item" data-comment-id="${reply.id || ''}">
          <div class="seryon-reply-avatar">
            ${reply.authorThumbnail || reply.avatarUrl
              ? `<img src="${this.escapeHtml(reply.authorThumbnail || reply.avatarUrl)}" alt="" loading="lazy" />`
              : ''
            }
          </div>
          <div class="seryon-reply-body">
            <div class="seryon-reply-header">
              <span class="seryon-reply-author">${this.escapeHtml(reply.author || 'Unknown')} ${badges}</span>
              <span class="seryon-reply-meta">
                <span class="material-icons">schedule</span> ${timeAgo}
                <span class="material-icons">thumb_up</span> ${likesFormatted}
              </span>
            </div>
            <div class="seryon-reply-text">${this.formatCommentText(reply.text || '')}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Configura handlers para acoes
   * @private
   */
  setupActionHandlers() {
    const actions = this.element.querySelectorAll('[data-action]');

    actions.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const action = btn.dataset.action;
        this.handleAction(action, btn);
      });
    });

    // Setup timestamp link handlers
    this.setupTimestampHandlers();

    // Setup category badge click handlers
    this.setupCategoryBadgeHandlers();
  }

  /**
   * Configura handlers para links de timestamp
   * @private
   */
  setupTimestampHandlers() {
    const timestampLinks = this.element.querySelectorAll('.seryon-timestamp-link');

    timestampLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const href = link.getAttribute('href') || '';

        // Try to extract seconds from URL or timestamp format
        let seconds = 0;

        // Check for ?t= or &t= parameter
        const tMatch = href.match(/[?&]t=(\d+)/);
        if (tMatch) {
          seconds = parseInt(tMatch[1], 10);
        } else {
          // Check for timestamp format like 1:23 or 1:23:45
          const timeMatch = href.match(/^(?:(\d+):)?(\d+):(\d+)$/);
          if (timeMatch) {
            const hours = timeMatch[1] ? parseInt(timeMatch[1], 10) : 0;
            const mins = parseInt(timeMatch[2], 10);
            const secs = parseInt(timeMatch[3], 10);
            seconds = hours * 3600 + mins * 60 + secs;
          }
        }

        // Navigate YouTube video to timestamp
        this.navigateToTimestamp(seconds);
      });
    });
  }

  /**
   * Navega o video do YouTube para um timestamp especifico
   * @private
   * @param {number} seconds - Segundos para navegar
   */
  navigateToTimestamp(seconds) {
    try {
      // Try to find the YouTube video element
      const video = document.querySelector('video.html5-main-video') ||
                    document.querySelector('video');

      if (video) {
        video.currentTime = seconds;
        video.play().catch(() => {
          // Autoplay might be blocked, that's okay
        });

        // Provide visual feedback
        this.showTimestampFeedback(seconds);
      } else {
        // Fallback: update URL with timestamp
        const url = new URL(window.location.href);
        url.searchParams.set('t', seconds.toString());
        window.history.replaceState({}, '', url.toString());
        window.location.reload();
      }
    } catch (error) {
      console.error('[Seryon] Failed to navigate to timestamp:', error);
    }
  }

  /**
   * Mostra feedback visual ao navegar para timestamp
   * @private
   * @param {number} seconds - Segundos navegados
   */
  showTimestampFeedback(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

    // Create a temporary toast
    const toast = document.createElement('div');
    toast.className = 'seryon-timestamp-toast';
    toast.innerHTML = `<span class="material-icons">play_circle</span> ${timeStr}`;
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      background: var(--app-primary, #22c55e);
      color: white;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 6px;
      z-index: 999999;
      animation: seryon-toast-in 0.3s ease;
    `;

    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.animation = 'seryon-toast-out 0.3s ease forwards';
      setTimeout(() => toast.remove(), 300);
    }, 1500);
  }

  /**
   * Configura handlers para badges de categoria
   * @private
   */
  setupCategoryBadgeHandlers() {
    const categoryBadges = this.element.querySelectorAll('.seryon-category-badge');

    categoryBadges.forEach(badge => {
      badge.addEventListener('click', () => {
        const category = badge.dataset.category;
        if (category && this.controller.stateManager) {
          this.controller.stateManager.setCategoryFilter(category);
        }
      });
    });
  }

  /**
   * Lida com acao do botao
   * @private
   * @param {string} action - Tipo de acao
   * @param {HTMLElement} btn - Botao clicado
   */
  async handleAction(action, btn) {
    const t = this.controller.i18nService.t;

    switch (action) {
      case 'reply':
        this.showReplyInput();
        break;

      case 'cancel-reply':
        this.hideReplyInput();
        break;

      case 'send-reply':
        await this.sendReply(btn);
        break;

      case 'like':
        await this.likeComment(btn);
        break;

      case 'copy':
        await this.copyToClipboard();
        // Feedback visual
        const originalText = btn.innerHTML;
        btn.innerHTML = `<span class="material-icons">check</span>${t('overlay.actions.copied')}`;
        setTimeout(() => {
          btn.innerHTML = originalText;
        }, 2000);
        break;

      case 'toggle-replies':
        this.toggleReplies(btn);
        break;
    }
  }

  /**
   * Alterna visibilidade das respostas
   * @private
   * @param {HTMLElement} btn - Botao de toggle
   */
  toggleReplies(btn) {
    const section = this.element.querySelector('.seryon-replies-section');
    const container = this.element.querySelector('.seryon-replies-container');
    const icon = btn.querySelector('.material-icons');
    const textEl = btn.querySelector('.toggle-text');

    if (!section || !container) return;

    const isCollapsed = section.dataset.collapsed === 'true';
    const t = this.controller.i18nService.t;
    const replyCount = this.comment.replyCount || this.comment.replies?.length || 0;
    const repliesText = replyCount === 1 ? '1 reply' : `${replyCount} replies`;

    if (isCollapsed) {
      // Expand
      section.dataset.collapsed = 'false';
      container.classList.remove('hidden');
      if (icon) icon.textContent = 'expand_less';
      if (textEl) textEl.textContent = `${t('overlay.hide_replies') || 'Hide'} ${repliesText}`;
    } else {
      // Collapse
      section.dataset.collapsed = 'true';
      container.classList.add('hidden');
      if (icon) icon.textContent = 'expand_more';
      if (textEl) textEl.textContent = `${t('overlay.view_replies') || 'View'} ${repliesText}`;
    }
  }

  /**
   * Mostra input de resposta
   * @private
   */
  showReplyInput() {
    const container = this.element.querySelector('.seryon-reply-container');
    if (!container) return; // Not authenticated

    const textarea = container.querySelector('.seryon-reply-input');

    container.classList.remove('hidden');

    // Pre-fill with suggested response if available
    if (this.comment.suggestedResponse) {
      textarea.value = this.comment.suggestedResponse;
    }

    textarea.focus();
  }

  /**
   * Esconde input de resposta
   * @private
   */
  hideReplyInput() {
    const container = this.element.querySelector('.seryon-reply-container');
    if (container) {
      container.classList.add('hidden');
    }
  }

  /**
   * Envia resposta ao comentario
   * @private
   * @param {HTMLElement} btn - Botao de envio
   */
  async sendReply(btn) {
    const t = this.controller.i18nService.t;
    const container = this.element.querySelector('.seryon-reply-container');
    if (!container) return; // Not authenticated

    const textarea = container.querySelector('.seryon-reply-input');
    const text = textarea.value.trim();

    if (!text) return;

    const originalHTML = btn.innerHTML;
    btn.innerHTML = `<span class="material-icons spin">sync</span>`;
    btn.disabled = true;

    try {
      // Verifica se interactionService esta disponivel
      if (!this.controller.interactionService) {
        throw new Error('Interaction service not available');
      }

      await this.controller.interactionService.replyToComment(this.comment.id, text);

      // Sucesso
      btn.innerHTML = `<span class="material-icons">check</span>`;
      setTimeout(() => {
        this.hideReplyInput();
        textarea.value = '';
        btn.innerHTML = originalHTML;
        btn.disabled = false;
      }, 1500);
    } catch (error) {
      console.error('[Seryon] Reply failed:', error);
      btn.innerHTML = `<span class="material-icons">error_outline</span>`;
      setTimeout(() => {
        btn.innerHTML = originalHTML;
        btn.disabled = false;
      }, 2000);
    }
  }

  /**
   * Curte o comentario
   * @private
   * @param {HTMLElement} btn - Botao de curtir
   */
  async likeComment(btn) {
    const t = this.controller.i18nService.t;
    const originalHTML = btn.innerHTML;

    btn.innerHTML = `<span class="material-icons spin">sync</span>`;
    btn.disabled = true;

    try {
      // Verifica se interactionService esta disponivel
      if (!this.controller.interactionService) {
        throw new Error('Interaction service not available');
      }

      // Navega ate o comentario e curte
      const result = await this.controller.interactionService.navigateToComment(
        this.comment.id,
        this.comment
      );

      if (result.success && result.element) {
        const liked = await this.controller.interactionService.likeComment(
          this.comment.id,
          result.element
        );

        if (liked) {
          btn.innerHTML = `<span class="material-icons">check</span>`;
        } else {
          btn.innerHTML = `<span class="material-icons">error_outline</span>`;
        }
      } else {
        btn.innerHTML = `<span class="material-icons">error_outline</span>`;
      }
    } catch (error) {
      console.error('[Seryon] Like failed:', error);
      btn.innerHTML = `<span class="material-icons">error_outline</span>`;
    }

    setTimeout(() => {
      btn.innerHTML = originalHTML;
      btn.disabled = false;
    }, 2000);
  }

  /**
   * Copia comentario para clipboard
   * @private
   */
  async copyToClipboard() {
    const text = `${this.comment.author}: ${this.comment.text}`;

    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      // Fallback para browsers antigos
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  }

  /**
   * Formata texto do comentario (links, emojis, etc)
   * Preserva tags HTML seguras e sanitiza links
   * @private
   * @param {string} text
   * @returns {string}
   */
  formatCommentText(text) {
    if (!text) return '';

    // Sanitize and process HTML content
    let formatted = this.sanitizeHtml(text);

    // Apply search highlighting if query exists
    if (this.searchQuery) {
      formatted = this.applySearchHighlight(formatted, this.searchQuery);
    }

    return formatted;
  }

  /**
   * Sanitiza HTML preservando tags seguras
   * @private
   * @param {string} html - HTML original
   * @returns {string} HTML sanitizado
   */
  sanitizeHtml(html) {
    if (!html) return '';

    // Create a temporary container to parse HTML
    const temp = document.createElement('div');
    temp.innerHTML = html;

    // Process the DOM tree and sanitize
    this.sanitizeNode(temp);

    // Get the sanitized HTML
    let result = temp.innerHTML;

    // Convert plain text URLs (not already in links) to clickable links
    result = this.linkifyUrls(result);

    // Ensure newlines become <br> if not already
    result = result.replace(/\n/g, '<br>');

    return result;
  }

  /**
   * Recursivamente sanitiza um node DOM
   * @private
   * @param {Node} node - Node a sanitizar
   */
  sanitizeNode(node) {
    // List of allowed tags
    const allowedTags = ['A', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'SPAN', 'P', 'DIV', '#text'];

    // List of allowed attributes per tag
    const allowedAttributes = {
      'A': ['href', 'title'],
      'SPAN': ['class', 'style'],
      'DIV': ['class'],
      'P': ['class']
    };

    const childNodes = Array.from(node.childNodes);

    for (const child of childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tagName = child.tagName;

        if (!allowedTags.includes(tagName)) {
          // Replace disallowed elements with their text content
          const textNode = document.createTextNode(child.textContent || '');
          node.replaceChild(textNode, child);
        } else {
          // Process allowed elements
          this.sanitizeElement(child, allowedAttributes[tagName] || []);
          // Recursively process children
          this.sanitizeNode(child);
        }
      }
    }
  }

  /**
   * Sanitiza um elemento individual
   * @private
   * @param {Element} element - Elemento a sanitizar
   * @param {string[]} allowedAttrs - Atributos permitidos
   */
  sanitizeElement(element, allowedAttrs) {
    // Remove all non-allowed attributes
    const attrs = Array.from(element.attributes);
    for (const attr of attrs) {
      if (!allowedAttrs.includes(attr.name)) {
        element.removeAttribute(attr.name);
      }
    }

    // Special handling for links
    if (element.tagName === 'A') {
      const href = element.getAttribute('href') || '';

      // Check if it's a YouTube timestamp link
      if (this.isYouTubeTimestamp(href)) {
        element.classList.add('seryon-timestamp-link');
        element.setAttribute('data-timestamp', this.extractTimestamp(href));
        element.setAttribute('title', 'Jump to timestamp');
      }

      // Validate href - only allow http, https, or relative URLs
      if (href && !href.match(/^(https?:\/\/|\/)/i) && !href.startsWith('#')) {
        // Remove potentially dangerous links
        element.removeAttribute('href');
        element.replaceWith(document.createTextNode(element.textContent || ''));
        return;
      }

      // Add security attributes to external links
      if (href.startsWith('http')) {
        element.setAttribute('target', '_blank');
        element.setAttribute('rel', 'noopener noreferrer');
        element.classList.add('seryon-external-link');
      }
    }
  }

  /**
   * Verifica se um href e um timestamp do YouTube
   * @private
   * @param {string} href - URL a verificar
   * @returns {boolean}
   */
  isYouTubeTimestamp(href) {
    if (!href) return false;
    // YouTube timestamp formats: /watch?v=xxx&t=123 or ?t=123 or just a time format
    return href.includes('&t=') || href.includes('?t=') || /^(\d+:)?\d+:\d+$/.test(href);
  }

  /**
   * Extrai timestamp de um href
   * @private
   * @param {string} href - URL com timestamp
   * @returns {string}
   */
  extractTimestamp(href) {
    // Extract t parameter or return the href if it's already a time format
    const match = href.match(/[?&]t=(\d+)/);
    if (match) {
      const seconds = parseInt(match[1], 10);
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
    return href;
  }

  /**
   * Converte URLs em texto para links clicaveis
   * Evita URLs ja dentro de tags <a>
   * @private
   * @param {string} html - HTML a processar
   * @returns {string}
   */
  linkifyUrls(html) {
    // Split by existing anchor tags to avoid double-linking
    const parts = html.split(/(<a[^>]*>.*?<\/a>)/gi);

    return parts.map(part => {
      // If this part is an anchor tag, leave it alone
      if (part.match(/^<a[^>]*>/i)) {
        return part;
      }

      // Otherwise, linkify plain URLs
      return part.replace(
        /(https?:\/\/[^\s<>"']+)/g,
        '<a href="$1" target="_blank" rel="noopener noreferrer" class="seryon-external-link">$1</a>'
      );
    }).join('');
  }

  /**
   * Aplica highlight de busca preservando tags HTML
   * @private
   * @param {string} html - HTML a processar
   * @param {string} query - Termo de busca
   * @returns {string}
   */
  applySearchHighlight(html, query) {
    if (!query) return html;

    const lowerQuery = query.toLowerCase();
    const escapedQuery = this.escapeRegex(lowerQuery);

    // Use a temporary element to process text nodes only
    const temp = document.createElement('div');
    temp.innerHTML = html;

    this.highlightTextNodes(temp, new RegExp(`(${escapedQuery})`, 'gi'));

    return temp.innerHTML;
  }

  /**
   * Aplica highlight em text nodes recursivamente
   * @private
   * @param {Node} node - Node a processar
   * @param {RegExp} regex - Regex de busca
   */
  highlightTextNodes(node, regex) {
    const childNodes = Array.from(node.childNodes);

    for (const child of childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent || '';
        if (regex.test(text)) {
          const span = document.createElement('span');
          span.innerHTML = text.replace(regex, '<span class="seryon-search-highlight">$1</span>');
          node.replaceChild(span, child);
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        // Don't highlight inside links or already highlighted spans
        if (child.tagName !== 'A' && !child.classList?.contains('seryon-search-highlight')) {
          this.highlightTextNodes(child, regex);
        }
      }
    }
  }

  /**
   * Escapa caracteres especiais para regex
   * @private
   * @param {string} string
   * @returns {string}
   */
  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Formata tempo relativo
   * @private
   * @param {string|Date} timestamp
   * @returns {string}
   */
  formatTimeAgo(timestamp) {
    if (!timestamp) return '?';

    // Se ja e uma string formatada (ex: "2 hours ago"), retorna
    if (typeof timestamp === 'string' && !timestamp.match(/^\d{4}-/)) {
      // Simplifica strings longas
      return timestamp
        .replace(' hours ago', 'h')
        .replace(' hour ago', 'h')
        .replace(' minutes ago', 'm')
        .replace(' minute ago', 'm')
        .replace(' days ago', 'd')
        .replace(' day ago', 'd')
        .replace(' weeks ago', 'w')
        .replace(' week ago', 'w')
        .replace(' months ago', 'mo')
        .replace(' month ago', 'mo')
        .replace(' years ago', 'y')
        .replace(' year ago', 'y');
    }

    // Tenta parsear como data
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'now';
      if (diffMins < 60) return `${diffMins}m`;
      if (diffHours < 24) return `${diffHours}h`;
      if (diffDays < 7) return `${diffDays}d`;
      if (diffDays < 30) return `${Math.floor(diffDays / 7)}w`;
      if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo`;
      return `${Math.floor(diffDays / 365)}y`;
    } catch {
      return '?';
    }
  }

  /**
   * Formata numero (1.2K, 1.5M, etc)
   * @private
   * @param {number} num
   * @returns {string}
   */
  formatNumber(num) {
    if (typeof num !== 'number') {
      num = parseInt(num) || 0;
    }

    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  }

  /**
   * Escapa HTML para prevenir XSS
   * @private
   * @param {string} text
   * @returns {string}
   */
  escapeHtml(text) {
    if (!text) return '';

    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Atualiza dados do comentario
   * @param {Object} newData - Novos dados do comentario
   */
  update(newData) {
    this.comment = { ...this.comment, ...newData };
    // Re-render
    const parent = this.element.parentNode;
    const nextSibling = this.element.nextSibling;
    this.element.remove();
    this.render();
    if (nextSibling) {
      parent.insertBefore(this.element, nextSibling);
    } else {
      parent.appendChild(this.element);
    }
  }

  /**
   * Remove o componente
   */
  destroy() {
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }
}
