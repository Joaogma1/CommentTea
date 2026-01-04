/**
 * LoginPromptModal - Seryon Extension
 *
 * Modal que incentiva usuario a fazer login para acessar features premium.
 * Exibe beneficios de login e botao de autenticacao Google.
 *
 * @module overlay/components/LoginPromptModal
 */

/**
 * Google logo SVG
 * @constant {string}
 */
const GOOGLE_LOGO_SVG = `
<svg viewBox="0 0 24 24" width="18" height="18">
  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
</svg>
`;

/**
 * Feature descriptions for different gated features
 * @constant {Object}
 */
const FEATURE_DESCRIPTIONS = {
  peace_mode: 'auth.feature_descriptions.peace_mode',
  filter_category: 'auth.feature_descriptions.filter_category',
  filter_min_likes: 'auth.feature_descriptions.filter_min_likes',
  filter_min_replies: 'auth.feature_descriptions.filter_min_replies',
  filter_time: 'auth.feature_descriptions.filter_time',
  unlimited_extraction: 'auth.feature_descriptions.unlimited_extraction',
  youtube_reply: 'auth.feature_descriptions.youtube_reply',
  youtube_like: 'auth.feature_descriptions.youtube_like',
  default: 'auth.sign_in_to_unlock'
};

/**
 * @class LoginPromptModal
 * @description Modal que incentiva usuario a fazer login para acessar features premium.
 */
export class LoginPromptModal {
  /**
   * @param {Object} controller - Referencia ao OverlayController
   * @param {string} featureName - Nome da feature que requer login
   */
  constructor(controller, featureName = 'default') {
    this.controller = controller;
    this.featureName = featureName;
    this.element = null;
    this.isSigningIn = false;
  }

  /**
   * Obtem funcao de traducao
   * @private
   * @returns {Function}
   */
  get t() {
    return this.controller.i18nService?.t?.bind(this.controller.i18nService) ||
           ((key) => key);
  }

  /**
   * Exibe o modal
   */
  show() {
    // Remove qualquer modal existente
    this.hide();

    const t = this.t;

    this.element = document.createElement('div');
    this.element.className = 'seryon-login-modal-backdrop';

    const featureDescKey = FEATURE_DESCRIPTIONS[this.featureName] || FEATURE_DESCRIPTIONS.default;

    this.element.innerHTML = `
      <div class="seryon-login-modal">
        <button class="seryon-modal-close" data-action="close" aria-label="${t('common.close')}">
          <span class="material-icons">close</span>
        </button>

        <div class="seryon-modal-icon">
          <span class="material-icons">account_circle</span>
        </div>

        <h3 class="seryon-modal-title">${t('auth.unlock_feature')}</h3>

        <p class="seryon-modal-description">
          ${t(featureDescKey)}
        </p>

        <div class="seryon-modal-benefits">
          <div class="seryon-benefit">
            <span class="material-icons">spa</span>
            <span>${t('auth.benefits.peace_mode')}</span>
          </div>
          <div class="seryon-benefit">
            <span class="material-icons">filter_list</span>
            <span>${t('auth.benefits.advanced_filters')}</span>
          </div>
          <div class="seryon-benefit">
            <span class="material-icons">all_inclusive</span>
            <span>${t('auth.benefits.unlimited_extraction')}</span>
          </div>
        </div>

        <button class="seryon-google-signin-btn" data-action="signin">
          ${GOOGLE_LOGO_SVG}
          <span class="seryon-signin-text">${t('auth.sign_in_google')}</span>
        </button>

        <p class="seryon-modal-privacy">
          ${t('auth.privacy_note')}
        </p>
      </div>
    `;

    // Event handlers
    this.element.querySelector('[data-action="close"]')
      .addEventListener('click', () => this.hide());

    this.element.querySelector('[data-action="signin"]')
      .addEventListener('click', () => this.handleSignIn());

    // Close on backdrop click
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.hide();
      }
    });

    // Close on Escape key
    this.escapeHandler = (e) => {
      if (e.key === 'Escape') {
        this.hide();
      }
    };
    document.addEventListener('keydown', this.escapeHandler);

    document.body.appendChild(this.element);

    // Animate in
    requestAnimationFrame(() => {
      this.element.classList.add('seryon-modal-visible');
    });
  }

  /**
   * Trata clique no botao de login
   * @private
   */
  async handleSignIn() {
    if (this.isSigningIn) return;

    const btn = this.element.querySelector('[data-action="signin"]');
    const textSpan = btn.querySelector('.seryon-signin-text');
    const t = this.t;

    this.isSigningIn = true;
    btn.disabled = true;
    textSpan.textContent = t('auth.signing_in');
    btn.classList.add('seryon-btn-loading');

    try {
      // Send message to background to start Google sign-in
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'auth:signInGoogle' }, resolve);
      });

      if (response?.success) {
        console.log('[LoginPromptModal] Sign in successful');
        this.hide();
      } else {
        console.error('[LoginPromptModal] Sign in failed:', response?.error);
        textSpan.textContent = t('auth.sign_in_google');
        btn.disabled = false;
        btn.classList.remove('seryon-btn-loading');

        // Show error briefly
        if (response?.error && response.error !== 'Sign-in cancelled') {
          this.showError(t('auth.error.sign_in_failed'));
        }
      }
    } catch (error) {
      console.error('[LoginPromptModal] Sign in error:', error);
      textSpan.textContent = t('auth.sign_in_google');
      btn.disabled = false;
      btn.classList.remove('seryon-btn-loading');
    } finally {
      this.isSigningIn = false;
    }
  }

  /**
   * Exibe mensagem de erro
   * @private
   * @param {string} message
   */
  showError(message) {
    const errorEl = document.createElement('p');
    errorEl.className = 'seryon-modal-error';
    errorEl.textContent = message;

    const btn = this.element.querySelector('[data-action="signin"]');
    btn.parentNode.insertBefore(errorEl, btn.nextSibling);

    // Remove after 3 seconds
    setTimeout(() => {
      errorEl.remove();
    }, 3000);
  }

  /**
   * Esconde o modal
   */
  hide() {
    if (this.escapeHandler) {
      document.removeEventListener('keydown', this.escapeHandler);
      this.escapeHandler = null;
    }

    if (this.element) {
      this.element.classList.remove('seryon-modal-visible');

      // Wait for animation then remove
      setTimeout(() => {
        this.element?.remove();
        this.element = null;
      }, 200);
    }
  }

  /**
   * Verifica se modal esta visivel
   * @returns {boolean}
   */
  isVisible() {
    return this.element !== null;
  }
}

/**
 * Cria e exibe um modal de login
 * @param {Object} controller - Referencia ao OverlayController
 * @param {string} featureName - Nome da feature que requer login
 * @returns {LoginPromptModal}
 */
export function showLoginPrompt(controller, featureName = 'default') {
  const modal = new LoginPromptModal(controller, featureName);
  modal.show();
  return modal;
}
