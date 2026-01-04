/**
 * YouTubeAuthService - Seryon Extension
 *
 * Servico de autenticacao OAuth 2.0 para YouTube API.
 * Agora usa Firebase Auth para obter tokens do YouTube.
 *
 * @module services/auth/YouTubeAuthService
 */

import { AUTH_STORAGE_KEYS } from './FirebaseConfig.js';

/**
 * @class YouTubeAuthService
 * @description Gerencia autenticacao OAuth 2.0 para operacoes de escrita no YouTube.
 *              Utiliza tokens obtidos via Firebase Google Auth.
 */
export class YouTubeAuthService {
  constructor() {
    /**
     * @private
     * @type {string}
     * @description Chave de storage para info do usuario (legacy compatibility)
     */
    this.USER_INFO_KEY = 'youtube_user_info';

    /**
     * @private
     * @type {string|null}
     * @description Token de acesso em memoria
     */
    this.accessToken = null;

    /**
     * @private
     * @type {number|null}
     * @description Timestamp de expiracao do token
     */
    this.tokenExpiry = null;
  }

  /**
   * Inicia fluxo OAuth 2.0 usando Firebase Auth
   * @returns {Promise<string>} Token de acesso
   */
  async authenticate() {
    console.log('[YouTubeAuthService] Starting OAuth flow via Firebase...');

    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'auth:signInGoogle' }, async (response) => {
        if (chrome.runtime.lastError) {
          console.error('[YouTubeAuthService] Auth failed:', chrome.runtime.lastError.message);
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        if (!response || !response.success) {
          const errorMsg = response?.error || 'Authentication failed';
          console.error('[YouTubeAuthService] Auth failed:', errorMsg);
          reject(new Error(errorMsg));
          return;
        }

        const token = response.youtubeToken;
        if (!token) {
          reject(new Error('No YouTube token returned from OAuth flow'));
          return;
        }

        this.accessToken = token;
        this.tokenExpiry = Date.now() + (3600 * 1000); // 1 hour

        // Fetch and save user info for compatibility
        await this.fetchAndSaveUserInfo(token);

        console.log('[YouTubeAuthService] Authentication successful');
        resolve(token);
      });
    });
  }

  /**
   * Obtem token valido do cache ou autentica
   * @returns {Promise<string>}
   */
  async getToken() {
    // Verifica se temos token valido em memoria
    if (this.accessToken && this.tokenExpiry > Date.now()) {
      return this.accessToken;
    }

    // Tenta carregar do storage (Firebase)
    const stored = await this.loadToken();
    if (stored) {
      this.accessToken = stored;
      // Verifica se token ainda eh valido fazendo uma requisicao simples
      const isValid = await this.validateToken(stored);
      if (isValid) {
        this.tokenExpiry = Date.now() + (3600 * 1000); // Assume 1 hour validity
        return stored;
      }
    }

    // Precisa nova autenticacao
    return this.authenticate();
  }

  /**
   * Valida token fazendo requisicao de teste
   * @private
   * @param {string} token - Token a validar
   * @returns {Promise<boolean>}
   */
  async validateToken(token) {
    try {
      const response = await fetch(
        'https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=' + token
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Busca e salva informacoes do usuario autenticado
   * @private
   * @param {string} token - Token de acesso
   * @returns {Promise<Object|null>}
   */
  async fetchAndSaveUserInfo(token) {
    try {
      const response = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        console.warn('[YouTubeAuthService] Failed to fetch user info');
        return null;
      }

      const data = await response.json();
      const channel = data.items?.[0];

      if (channel) {
        const userInfo = {
          channelId: channel.id,
          title: channel.snippet?.title || '',
          thumbnailUrl: channel.snippet?.thumbnails?.default?.url || ''
        };

        await chrome.storage.local.set({ [this.USER_INFO_KEY]: userInfo });
        console.log('[YouTubeAuthService] User info saved:', userInfo.title);
        return userInfo;
      }

      return null;
    } catch (error) {
      console.error('[YouTubeAuthService] Error fetching user info:', error);
      return null;
    }
  }

  /**
   * Obtem informacoes do usuario autenticado
   * @returns {Promise<Object|null>}
   */
  async getUserInfo() {
    try {
      const result = await chrome.storage.local.get([this.USER_INFO_KEY]);
      return result[this.USER_INFO_KEY] || null;
    } catch {
      return null;
    }
  }

  /**
   * Revoga token atual e faz logout
   * @returns {Promise<void>}
   */
  async logout() {
    console.log('[YouTubeAuthService] Logging out...');

    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'auth:signOut' }, async (response) => {
        if (chrome.runtime.lastError) {
          console.error('[YouTubeAuthService] Logout error:', chrome.runtime.lastError);
        }

        this.accessToken = null;
        this.tokenExpiry = null;

        // Clear legacy storage
        await chrome.storage.local.remove([this.USER_INFO_KEY]);
        console.log('[YouTubeAuthService] Logout complete');
        resolve();
      });
    });
  }

  /**
   * Verifica se usuario esta autenticado com Google (nao anonimo)
   * @returns {Promise<boolean>}
   */
  async isAuthenticated() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'auth:isFullyAuthenticated' }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('[YouTubeAuthService] Error checking auth:', chrome.runtime.lastError);
          resolve(false);
          return;
        }
        resolve(response?.isFullyAuthenticated || false);
      });
    });
  }

  /**
   * Carrega token do storage (Firebase)
   * @private
   * @returns {Promise<string|null>}
   */
  async loadToken() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'auth:getYouTubeToken' }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('[YouTubeAuthService] Error loading token:', chrome.runtime.lastError);
          resolve(null);
          return;
        }
        resolve(response?.token || null);
      });
    });
  }
}
