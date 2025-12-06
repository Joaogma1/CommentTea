/**
 * SettingsView - Seryon Extension
 *
 * View de configuracoes no overlay com todas as opcoes do dashboard.
 * Inclui idioma, tema e configuracoes do Gemini AI.
 *
 * @module overlay/views/SettingsView
 */

import { IView } from './IView.js';

/**
 * @constant {Object} LANGUAGES
 * @description Idiomas suportados com seus nomes de exibicao
 */
const LANGUAGES = {
  en: 'English',
  zh: '中文',
  hi: 'हिन्दी',
  es: 'Español',
  fr: 'Français',
  ar: 'العربية',
  bn: 'বাংলা',
  pt: 'Português',
  ru: 'Русский'
};

/**
 * @constant {Object[]} THEMES
 * @description Opcoes de tema disponiveis
 */
const THEMES = [
  { value: 'system', icon: 'brightness_auto', labelKey: 'settings.theme_system' },
  { value: 'light', icon: 'light_mode', labelKey: 'settings.theme_light' },
  { value: 'dark', icon: 'dark_mode', labelKey: 'settings.theme_dark' }
];

/**
 * @constant {Object[]} GEMINI_MODELS
 * @description Modelos Gemini disponiveis
 */
const GEMINI_MODELS = [
  { value: 'gemini-2.5-flash', labelKey: 'settings.model_flash' },
  { value: 'gemini-2.0-flash', labelKey: 'settings.model_pro' }
];

/**
 * @class SettingsView
 * @extends IView
 * @description View que exibe todas as configuracoes do dashboard no overlay.
 */
export class SettingsView extends IView {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   */
  constructor(controller) {
    super(controller);

    /**
     * @private
     * @type {boolean}
     * @description Se a chave API esta visivel
     */
    this.showApiKey = false;

    /**
     * @private
     * @type {boolean}
     * @description Se esta testando conexao
     */
    this.isTesting = false;

    /**
     * @private
     * @type {boolean}
     * @description Se esta salvando
     */
    this.isSaving = false;

    /**
     * @private
     * @type {Object}
     * @description Configuracoes locais (cache)
     */
    this.localSettings = {
      language: 'en',
      theme: 'system',
      gemini: {
        encryptedApiKey: null,
        model: 'gemini-2.5-flash',
        privacyConsent: false,
        enabled: false
      }
    };
  }

  /**
   * Renderiza a view
   * @param {HTMLElement} container - Container para renderizar
   * @param {Object} state - Estado atual
   */
  async render(container, state) {
    this.container = container;
    this.isVisible = true;

    // Carrega configuracoes atuais
    await this.loadSettings();

    // Renderiza UI
    this.renderContent();

    // Configura event handlers
    this.setupEventHandlers();
  }

  /**
   * Carrega configuracoes do storage
   * @private
   */
  async loadSettings() {
    try {
      // Carrega configuracoes do Gemini (mesmo key que o dashboard)
      const result = await chrome.storage.sync.get(['gemini_settings']);
      if (result.gemini_settings) {
        this.localSettings.gemini = {
          ...this.localSettings.gemini,
          ...result.gemini_settings
        };
      }

      // Carrega tema separadamente
      const themeResult = await chrome.storage.sync.get(['seryon_theme_preference']);
      if (themeResult.seryon_theme_preference) {
        this.localSettings.theme = themeResult.seryon_theme_preference;
      }

      // Carrega idioma do i18n service
      this.localSettings.language = this.controller.i18nService.currentLanguage || 'en';
    } catch (error) {
      console.warn('[SettingsView] Failed to load settings:', error);
    }
  }

  /**
   * Renderiza conteudo da view
   * @private
   */
  renderContent() {
    const t = this.t;

    this.container.innerHTML = `
      <div class="seryon-settings-view">
        <!-- Secao de Idioma -->
        <section class="seryon-settings-section">
          <h3 class="seryon-settings-title">
            <span class="material-icons">language</span>
            ${t('settings.language')}
          </h3>
          <div class="seryon-settings-card">
            <select id="seryonLanguageSelect" class="seryon-select">
              ${Object.entries(LANGUAGES).map(([code, name]) => `
                <option value="${code}" ${this.localSettings.language === code ? 'selected' : ''}>
                  ${name}
                </option>
              `).join('')}
            </select>
          </div>
        </section>

        <!-- Secao de Tema -->
        <section class="seryon-settings-section">
          <h3 class="seryon-settings-title">
            <span class="material-icons">palette</span>
            ${t('settings.theme')}
          </h3>
          <div class="seryon-settings-card">
            <div class="seryon-theme-options">
              ${THEMES.map(theme => `
                <button
                  class="seryon-theme-option ${this.localSettings.theme === theme.value ? 'active' : ''}"
                  data-theme="${theme.value}"
                  type="button">
                  <span class="material-icons">${theme.icon}</span>
                  <span class="label">${t(theme.labelKey)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- Secao de AI -->
        <section class="seryon-settings-section">
          <h3 class="seryon-settings-title">
            <span class="material-icons">smart_toy</span>
            ${t('settings.ai_title')}
          </h3>
          <div class="seryon-settings-card">
            <p class="seryon-settings-note">${t('settings.ai_note')}</p>

            <!-- API Key -->
            <div class="seryon-form-group">
              <label>${t('settings.api_key')}</label>
              <div class="seryon-input-group">
                <input
                  type="${this.showApiKey ? 'text' : 'password'}"
                  id="seryonApiKeyInput"
                  class="seryon-input"
                  placeholder="${this.localSettings.gemini.encryptedApiKey ? t('settings.api_key_placeholder_existing') : t('settings.api_key_placeholder')}"
                />
                <button class="seryon-icon-btn" id="seryonToggleApiKey" type="button">
                  <span class="material-icons">${this.showApiKey ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
              ${this.localSettings.gemini.encryptedApiKey ? `
                <span class="seryon-key-status success">
                  <span class="material-icons">check_circle</span>
                  ${t('settings.key_encrypted')}
                </span>
              ` : `
                <span class="seryon-key-status">
                  <span class="material-icons">info</span>
                  ${t('settings.key_not_configured')}
                </span>
              `}
            </div>

            <!-- Model -->
            <div class="seryon-form-group">
              <label>${t('settings.model')}</label>
              <select id="seryonModelSelect" class="seryon-select">
                ${GEMINI_MODELS.map(model => `
                  <option value="${model.value}" ${this.localSettings.gemini.model === model.value ? 'selected' : ''}>
                    ${t(model.labelKey)}
                  </option>
                `).join('')}
              </select>
            </div>

            <!-- Privacy Consent -->
            <div class="seryon-form-group">
              <label class="seryon-checkbox">
                <input
                  type="checkbox"
                  id="seryonPrivacyConsent"
                  ${this.localSettings.gemini.privacyConsent ? 'checked' : ''}
                />
                <span>${t('settings.privacy_consent')}</span>
              </label>
              <a href="https://ai.google.dev/terms" target="_blank" class="seryon-link">
                ${t('settings.privacy_link')}
                <span class="material-icons">open_in_new</span>
              </a>
            </div>

            <!-- Botoes -->
            <div class="seryon-button-group">
              <button
                class="seryon-small-btn"
                id="seryonTestConnection"
                type="button"
                ${this.isTesting ? 'disabled' : ''}>
                ${this.isTesting ? `
                  <span class="seryon-spinner-small"></span>
                  ${t('settings.testing')}
                ` : `
                  <span class="material-icons">wifi</span>
                  ${t('settings.test_connection')}
                `}
              </button>
              ${this.localSettings.gemini.encryptedApiKey ? `
                <button
                  class="seryon-small-btn danger"
                  id="seryonRemoveKey"
                  type="button">
                  <span class="material-icons">delete</span>
                  ${t('settings.remove_key')}
                </button>
              ` : ''}
            </div>

            <!-- Status message -->
            <div id="seryonStatusMessage" class="seryon-status-message"></div>
          </div>
        </section>

        <!-- Botao Salvar -->
        <div class="seryon-save-container">
          <button
            class="seryon-primary-chip full-width"
            id="seryonSaveSettings"
            type="button"
            ${this.isSaving ? 'disabled' : ''}>
            ${this.isSaving ? `
              <span class="seryon-spinner-small"></span>
              ${t('settings.saving')}
            ` : `
              <span class="material-icons">save</span>
              ${t('settings.save')}
            `}
          </button>
        </div>

        <!-- Link para configuracoes completas -->
        <div class="seryon-settings-footer">
          <button class="seryon-small-btn" id="seryonOpenFullSettings" type="button">
            <span class="material-icons">open_in_new</span>
            ${t('buttons.open_settings')}
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Configura event handlers
   * @private
   */
  setupEventHandlers() {
    // Toggle API key visibility
    const toggleBtn = this.container.querySelector('#seryonToggleApiKey');
    toggleBtn?.addEventListener('click', () => {
      this.showApiKey = !this.showApiKey;
      this.renderContent();
      this.setupEventHandlers();
    });

    // Theme options
    const themeOptions = this.container.querySelectorAll('.seryon-theme-option');
    themeOptions.forEach(option => {
      option.addEventListener('click', async (e) => {
        const theme = e.currentTarget.dataset.theme;
        await this.setTheme(theme);
      });
    });

    // Test connection
    const testBtn = this.container.querySelector('#seryonTestConnection');
    testBtn?.addEventListener('click', () => this.testConnection());

    // Remove key
    const removeBtn = this.container.querySelector('#seryonRemoveKey');
    removeBtn?.addEventListener('click', () => this.removeApiKey());

    // Save settings
    const saveBtn = this.container.querySelector('#seryonSaveSettings');
    saveBtn?.addEventListener('click', () => this.saveSettings());

    // Open full settings - use message passing (openOptionsPage not available in content script)
    const fullSettingsBtn = this.container.querySelector('#seryonOpenFullSettings');
    fullSettingsBtn?.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'openOptionsPage' });
    });
  }

  /**
   * Define o tema
   * @private
   * @param {string} theme - Preferencia de tema
   */
  async setTheme(theme) {
    this.localSettings.theme = theme;

    // Atualiza UI
    const options = this.container.querySelectorAll('.seryon-theme-option');
    options.forEach(opt => {
      opt.classList.toggle('active', opt.dataset.theme === theme);
    });

    // Aplica tema imediatamente
    await this.controller.themeService.setTheme(theme);

    // Salva no storage
    await chrome.storage.sync.set({ seryon_theme_preference: theme });
  }

  /**
   * Testa conexao com Gemini API
   * @private
   */
  async testConnection() {
    const apiKeyInput = this.container.querySelector('#seryonApiKeyInput');
    const apiKey = apiKeyInput?.value;

    if (!apiKey || apiKey.length < 10) {
      this.showStatus(this.t('settings.api_key_required'), 'error');
      return;
    }

    this.isTesting = true;
    this.renderContent();
    this.setupEventHandlers();
    this.showStatus(this.t('settings.testing'), 'info');

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
        { method: 'GET' }
      );

      if (response.ok) {
        this.showStatus(this.t('settings.test_success'), 'success');
      } else {
        this.showStatus(this.t('settings.test_failed'), 'error');
      }
    } catch (error) {
      console.error('[SettingsView] Connection test failed:', error);
      this.showStatus(this.t('settings.test_failed'), 'error');
    } finally {
      this.isTesting = false;
      this.renderContent();
      this.setupEventHandlers();
    }
  }

  /**
   * Remove chave API
   * @private
   */
  async removeApiKey() {
    try {
      this.localSettings.gemini.encryptedApiKey = null;
      this.localSettings.gemini.enabled = false;

      // Save to same key as dashboard uses
      await chrome.storage.sync.set({
        gemini_settings: this.localSettings.gemini
      });

      this.showStatus(this.t('settings.key_removed'), 'success');
      this.renderContent();
      this.setupEventHandlers();
    } catch (error) {
      console.error('[SettingsView] Failed to remove API key:', error);
      this.showStatus(this.t('settings.save_error'), 'error');
    }
  }

  /**
   * Salva todas as configuracoes
   * @private
   */
  async saveSettings() {
    this.isSaving = true;
    this.renderContent();
    this.setupEventHandlers();

    try {
      // Coleta valores do form
      const languageSelect = this.container.querySelector('#seryonLanguageSelect');
      const modelSelect = this.container.querySelector('#seryonModelSelect');
      const privacyConsent = this.container.querySelector('#seryonPrivacyConsent');
      const apiKeyInput = this.container.querySelector('#seryonApiKeyInput');

      this.localSettings.language = languageSelect?.value || 'en';
      this.localSettings.gemini.model = modelSelect?.value || 'gemini-2.5-flash';
      this.localSettings.gemini.privacyConsent = privacyConsent?.checked || false;

      // Criptografa nova chave se fornecida
      if (apiKeyInput?.value && apiKeyInput.value.length > 10) {
        this.localSettings.gemini.encryptedApiKey = await this.encryptApiKey(apiKeyInput.value);
        this.localSettings.gemini.enabled = true;
      }

      // Save gemini settings to same key as dashboard uses
      await chrome.storage.sync.set({
        gemini_settings: this.localSettings.gemini
      });

      // Atualiza idioma se mudou
      if (languageSelect?.value !== this.controller.i18nService.currentLanguage) {
        await this.controller.i18nService.changeLanguage(languageSelect.value);
      }

      this.showStatus(this.t('settings.save_success'), 'success');

      // Limpa input de chave
      if (apiKeyInput) apiKeyInput.value = '';

      this.renderContent();
      this.setupEventHandlers();

    } catch (error) {
      console.error('[SettingsView] Failed to save settings:', error);
      this.showStatus(this.t('settings.save_error'), 'error');
    } finally {
      this.isSaving = false;
      this.renderContent();
      this.setupEventHandlers();
    }
  }

  /**
   * Criptografa chave API usando Web Crypto API
   * @private
   * @param {string} plainKey - Chave em texto plano
   * @returns {Promise<string>} Chave criptografada em base64
   */
  async encryptApiKey(plainKey) {
    try {
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();

      // Deriva chave usando PBKDF2
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );

      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode('seryon-crypto-salt-v1'),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
      );

      // Gera IV aleatorio
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // Criptografa
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        derivedKey,
        encoder.encode(plainKey)
      );

      // Combina IV + ciphertext
      const combined = new Uint8Array(iv.length + ciphertext.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(ciphertext), iv.length);

      // Converte para base64
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('[SettingsView] Encryption failed:', error);
      throw new Error('Failed to encrypt API key');
    }
  }

  /**
   * Exibe mensagem de status
   * @private
   * @param {string} message - Mensagem a exibir
   * @param {string} type - Tipo: success, error, info
   */
  showStatus(message, type) {
    const statusEl = this.container.querySelector('#seryonStatusMessage');
    if (statusEl) {
      statusEl.className = `seryon-status-message ${type}`;
      statusEl.innerHTML = `
        <span class="material-icons">${type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info'}</span>
        ${message}
      `;

      // Limpa apos 5 segundos
      if (type !== 'error') {
        setTimeout(() => {
          if (statusEl.textContent.includes(message)) {
            statusEl.innerHTML = '';
            statusEl.className = 'seryon-status-message';
          }
        }, 5000);
      }
    }
  }

  /**
   * Atualiza a view
   * @param {Object} state - Novo estado
   */
  update(state) {
    // Settings view nao precisa reagir a mudancas de estado de extracao
  }

  /**
   * Destroi a view
   */
  destroy() {
    super.destroy();
  }
}
