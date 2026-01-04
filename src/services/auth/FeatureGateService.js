/**
 * FeatureGateService - Seryon Extension
 *
 * Verifica permissoes de features baseado no estado de autenticacao.
 * Usuarios anonimos tem acesso limitado; usuarios Google tem acesso completo.
 *
 * @module services/auth/FeatureGateService
 */

import { AUTH_STORAGE_KEYS } from './FirebaseConfig.js';

/**
 * @constant {string[]} GATED_FEATURES
 * @description Features que requerem autenticacao Google (nao anonima)
 */
export const GATED_FEATURES = [
  'peace_mode',
  'filter_category',
  'filter_min_likes',
  'filter_min_replies',
  'filter_time',
  'unlimited_extraction',
  'youtube_reply',
  'youtube_like'
];

/**
 * @constant {number} ANONYMOUS_EXTRACTION_LIMIT
 * @description Limite de comentarios para usuarios anonimos
 */
export const ANONYMOUS_EXTRACTION_LIMIT = 100;

/**
 * @class FeatureGateService
 * @description Gerencia acesso a features baseado em autenticacao.
 */
export class FeatureGateService {
  constructor() {
    /**
     * @private
     * @type {Object|null}
     * @description Estado de autenticacao em cache
     */
    this.cachedAuthState = null;

    /**
     * @private
     * @type {number}
     * @description Timestamp do ultimo refresh do cache
     */
    this.lastCacheUpdate = 0;

    /**
     * @private
     * @type {number}
     * @description Tempo de vida do cache em ms (5 segundos)
     */
    this.cacheTTL = 5000;
  }

  /**
   * Obtem estado de autenticacao (com cache)
   * @private
   * @returns {Promise<Object>}
   */
  async getAuthState() {
    const now = Date.now();

    // Return cached if still valid
    if (this.cachedAuthState && (now - this.lastCacheUpdate) < this.cacheTTL) {
      return this.cachedAuthState;
    }

    // Fetch fresh state
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'auth:getState' }, (response) => {
        if (chrome.runtime.lastError) {
          console.warn('[FeatureGateService] Error getting auth state:', chrome.runtime.lastError);
          resolve(this.cachedAuthState || {
            isAuthenticated: false,
            isAnonymous: false,
            user: null
          });
          return;
        }

        this.cachedAuthState = response || {
          isAuthenticated: false,
          isAnonymous: false,
          user: null
        };
        this.lastCacheUpdate = now;
        resolve(this.cachedAuthState);
      });
    });
  }

  /**
   * Verifica se usuario esta totalmente autenticado (Google, nao anonimo)
   * @returns {Promise<boolean>}
   */
  async isFullyAuthenticated() {
    const state = await this.getAuthState();
    return state.isAuthenticated && !state.isAnonymous;
  }

  /**
   * Verifica se usuario eh anonimo
   * @returns {Promise<boolean>}
   */
  async isAnonymous() {
    const state = await this.getAuthState();
    return state.isAuthenticated && state.isAnonymous;
  }

  /**
   * Verifica se usuario pode acessar uma feature
   * @param {string} featureName - Nome da feature
   * @returns {Promise<boolean>}
   */
  async canAccess(featureName) {
    // If not a gated feature, always allow
    if (!GATED_FEATURES.includes(featureName)) {
      return true;
    }

    // Gated features require full Google authentication
    return this.isFullyAuthenticated();
  }

  /**
   * Verifica multiplas features de uma vez
   * @param {string[]} featureNames - Lista de features
   * @returns {Promise<Object<string, boolean>>}
   */
  async canAccessMultiple(featureNames) {
    const isFullyAuth = await this.isFullyAuthenticated();

    const result = {};
    for (const feature of featureNames) {
      if (!GATED_FEATURES.includes(feature)) {
        result[feature] = true;
      } else {
        result[feature] = isFullyAuth;
      }
    }

    return result;
  }

  /**
   * Obtem limite de extracao baseado no estado de autenticacao
   * @returns {Promise<number>}
   */
  async getExtractionLimit() {
    const isFullyAuth = await this.isFullyAuthenticated();
    return isFullyAuth ? Infinity : ANONYMOUS_EXTRACTION_LIMIT;
  }

  /**
   * Verifica se extracao esta limitada (usuario anonimo)
   * @returns {Promise<boolean>}
   */
  async isExtractionLimited() {
    const isFullyAuth = await this.isFullyAuthenticated();
    return !isFullyAuth;
  }

  /**
   * Obtem info do usuario autenticado
   * @returns {Promise<Object|null>}
   */
  async getUser() {
    const state = await this.getAuthState();
    return state.user || null;
  }

  /**
   * Obtem lista de features bloqueadas para usuario atual
   * @returns {Promise<string[]>}
   */
  async getBlockedFeatures() {
    const isFullyAuth = await this.isFullyAuthenticated();

    if (isFullyAuth) {
      return []; // No features blocked
    }

    return [...GATED_FEATURES];
  }

  /**
   * Invalida cache (chamar apos mudanca de autenticacao)
   */
  invalidateCache() {
    this.cachedAuthState = null;
    this.lastCacheUpdate = 0;
  }

  /**
   * Registra listener para mudancas de autenticacao
   * @param {Function} callback - Funcao a ser chamada em mudancas
   */
  onAuthStateChanged(callback) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'auth:stateChanged') {
        this.cachedAuthState = message.state;
        this.lastCacheUpdate = Date.now();
        callback(message.state);
      }
    });
  }
}

// Singleton instance
let instance = null;

/**
 * Obtem instancia singleton do FeatureGateService
 * @returns {FeatureGateService}
 */
export function getFeatureGateService() {
  if (!instance) {
    instance = new FeatureGateService();
  }
  return instance;
}
