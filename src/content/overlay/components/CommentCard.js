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
   */
  constructor(controller, comment) {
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
    this.element.dataset.commentId = comment.id || '';

    // Formata timestamp
    const timeAgo = this.formatTimeAgo(comment.publishedTime);

    // Formata likes
    const likesFormatted = this.formatNumber(comment.likes || 0);

    // Badges (owner, member, pinned)
    const badges = this.renderBadges(comment.badges || []);

    this.element.innerHTML = `
      <div class="seryon-avatar">
        ${comment.avatarUrl ? `<img src="${this.escapeHtml(comment.avatarUrl)}" alt="" loading="lazy" />` : ''}
      </div>

      <div class="seryon-comment-body">
        <div class="seryon-comment-top">
          <div class="seryon-comment-name" title="${this.escapeHtml(comment.author || 'Unknown')}">
            ${this.escapeHtml(comment.author || 'Unknown')}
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

        <div class="seryon-comment-text">${this.formatCommentText(comment.text || '')}</div>

        <div class="seryon-comment-actions">
          <button class="seryon-small-btn" data-action="goto" type="button" title="${t('overlay.actions.goto')}">
            <span class="material-icons">open_in_new</span>
            ${t('overlay.actions.goto')}
          </button>
          <button class="seryon-small-btn" data-action="copy" type="button">
            <span class="material-icons">content_copy</span>
            ${t('overlay.actions.copy')}
          </button>
          <button class="seryon-small-btn" data-action="tag" type="button">
            <span class="material-icons">label</span>
            ${t('overlay.actions.tag')}
          </button>
          <button class="seryon-small-btn" data-action="flag" type="button">
            <span class="material-icons">flag</span>
            ${t('overlay.actions.flag')}
          </button>
        </div>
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
      case 'goto':
        // Navigate to comment on YouTube page
        await this.navigateToComment(btn);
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

      case 'tag':
        // TODO: Implementar sistema de tags
        console.log('[Seryon] Tag action for comment:', this.comment.id);
        break;

      case 'flag':
        // TODO: Implementar sistema de flags
        console.log('[Seryon] Flag action for comment:', this.comment.id);
        break;
    }
  }

  /**
   * Navigates to this comment on the YouTube page
   * @private
   * @param {HTMLElement} btn - The button element for visual feedback
   */
  async navigateToComment(btn) {
    const t = this.controller.i18nService.t;
    const originalHTML = btn.innerHTML;

    // Show loading state
    btn.innerHTML = `<span class="material-icons spin">sync</span>`;
    btn.disabled = true;

    try {
      const result = await this.controller.navigateToComment(this.comment.id, this.comment);

      if (result.success) {
        btn.innerHTML = `<span class="material-icons">check</span>`;
      } else {
        btn.innerHTML = `<span class="material-icons">error_outline</span>`;
      }
    } catch (error) {
      console.error('[Seryon] Navigation failed:', error);
      btn.innerHTML = `<span class="material-icons">error_outline</span>`;
    }

    // Restore original after delay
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
   * @private
   * @param {string} text
   * @returns {string}
   */
  formatCommentText(text) {
    let formatted = this.escapeHtml(text);

    // Converte URLs em links clicaveis
    formatted = formatted.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" style="color: var(--app-primary);">$1</a>'
    );

    // Preserva quebras de linha
    formatted = formatted.replace(/\n/g, '<br>');

    return formatted;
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
