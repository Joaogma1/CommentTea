/**
 * FirebaseAuthService - Seryon Extension
 *
 * Servico de autenticacao Firebase para gerenciamento de usuarios.
 * Suporta login anonimo e Google OAuth com escopos do YouTube.
 *
 * @module services/auth/FirebaseAuthService
 */

import { firebaseConfig, AUTH_STORAGE_KEYS, YOUTUBE_SCOPES } from './FirebaseConfig.js';

/**
 * @typedef {Object} AuthState
 * @property {boolean} isAuthenticated - Usuario esta autenticado
 * @property {boolean} isAnonymous - Usuario esta em modo anonimo
 * @property {Object|null} user - Dados do usuario
 * @property {string|null} youtubeToken - Token de acesso do YouTube
 */

/**
 * @typedef {Object} SerializedUser
 * @property {string} uid - ID unico do usuario
 * @property {string|null} email - Email do usuario
 * @property {string|null} displayName - Nome de exibicao
 * @property {string|null} photoURL - URL da foto de perfil
 * @property {boolean} isAnonymous - Se eh usuario anonimo
 */

/**
 * @class FirebaseAuthService
 * @description Gerencia autenticacao Firebase com suporte a Google OAuth e YouTube.
 */
export class FirebaseAuthService {
  constructor() {
    /**
     * @private
     * @type {Object|null}
     * @description Instancia do Firebase App
     */
    this.app = null;

    /**
     * @private
     * @type {Object|null}
     * @description Instancia do Firebase Auth
     */
    this.auth = null;

    /**
     * @private
     * @type {Object|null}
     * @description Usuario atual do Firebase
     */
    this.currentUser = null;

    /**
     * @private
     * @type {string|null}
     * @description Token de acesso do YouTube
     */
    this.youtubeToken = null;

    /**
     * @private
     * @type {boolean}
     * @description Flag de inicializacao
     */
    this.initialized = false;

    /**
     * @private
     * @type {Set<Function>}
     * @description Callbacks de mudanca de estado
     */
    this.authStateListeners = new Set();
  }

  /**
   * Inicializa o Firebase App e Auth
   * @returns {Promise<void>}
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    try {
      console.log('[FirebaseAuthService] Initializing Firebase...');

      // Dynamic import Firebase modules
      const { initializeApp } = await import('firebase/app');
      const { getAuth, onAuthStateChanged } = await import('firebase/auth');

      this.app = initializeApp(firebaseConfig);
      this.auth = getAuth(this.app);

      // Listen for auth state changes
      onAuthStateChanged(this.auth, async (user) => {
        console.log('[FirebaseAuthService] Auth state changed:', user ? user.uid : 'null');
        this.currentUser = user;
        await this.persistAuthState();
        this.notifyListeners();
      });

      // Load cached auth state
      await this.loadCachedAuthState();

      this.initialized = true;
      console.log('[FirebaseAuthService] Firebase initialized successfully');
    } catch (error) {
      console.error('[FirebaseAuthService] Failed to initialize:', error);
      throw error;
    }
  }

  /**
   * Faz login anonimo
   * @returns {Promise<Object>} Resultado do login
   */
  async signInAnonymously() {
    await this.ensureInitialized();

    try {
      console.log('[FirebaseAuthService] Signing in anonymously...');
      const { signInAnonymously } = await import('firebase/auth');
      const result = await signInAnonymously(this.auth);

      this.currentUser = result.user;
      await this.persistAuthState();

      console.log('[FirebaseAuthService] Anonymous sign-in successful:', result.user.uid);
      return {
        success: true,
        user: this.serializeUser(result.user)
      };
    } catch (error) {
      console.error('[FirebaseAuthService] Anonymous sign-in failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Faz login com Google incluindo escopos do YouTube
   * @returns {Promise<Object>} Resultado do login com token do YouTube
   */
  async signInWithGoogle() {
    await this.ensureInitialized();

    try {
      console.log('[FirebaseAuthService] Signing in with Google...');
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');

      const provider = new GoogleAuthProvider();

      // Add YouTube scope for API access
      YOUTUBE_SCOPES.forEach(scope => {
        provider.addScope(scope);
      });

      // Add basic profile scopes
      provider.addScope('https://www.googleapis.com/auth/userinfo.email');
      provider.addScope('https://www.googleapis.com/auth/userinfo.profile');

      const result = await signInWithPopup(this.auth, provider);

      // Get the Google OAuth access token (includes YouTube scope)
      const credential = GoogleAuthProvider.credentialFromResult(result);
      this.youtubeToken = credential?.accessToken || null;

      this.currentUser = result.user;
      await this.persistAuthState();

      console.log('[FirebaseAuthService] Google sign-in successful:', result.user.displayName);
      return {
        success: true,
        user: this.serializeUser(result.user),
        youtubeToken: this.youtubeToken
      };
    } catch (error) {
      console.error('[FirebaseAuthService] Google sign-in failed:', error);

      // Handle specific error codes
      if (error.code === 'auth/popup-closed-by-user') {
        return {
          success: false,
          error: 'Sign-in cancelled',
          code: error.code
        };
      }

      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  /**
   * Faz logout do usuario atual
   * @returns {Promise<Object>} Resultado do logout
   */
  async signOut() {
    await this.ensureInitialized();

    try {
      console.log('[FirebaseAuthService] Signing out...');
      const { signOut } = await import('firebase/auth');

      await signOut(this.auth);

      this.currentUser = null;
      this.youtubeToken = null;

      // Clear stored auth state
      await chrome.storage.local.remove([
        AUTH_STORAGE_KEYS.FIREBASE_USER,
        AUTH_STORAGE_KEYS.YOUTUBE_TOKEN,
        AUTH_STORAGE_KEYS.AUTH_STATE
      ]);

      console.log('[FirebaseAuthService] Sign-out successful');
      return { success: true };
    } catch (error) {
      console.error('[FirebaseAuthService] Sign-out failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Obtem o estado atual de autenticacao
   * @returns {Promise<AuthState>}
   */
  async getAuthState() {
    // Try to get from memory first
    if (this.currentUser) {
      return {
        isAuthenticated: true,
        isAnonymous: this.currentUser.isAnonymous,
        user: this.serializeUser(this.currentUser),
        youtubeToken: this.youtubeToken
      };
    }

    // Try to load from storage
    try {
      const result = await chrome.storage.local.get([
        AUTH_STORAGE_KEYS.FIREBASE_USER,
        AUTH_STORAGE_KEYS.YOUTUBE_TOKEN,
        AUTH_STORAGE_KEYS.AUTH_STATE
      ]);

      const authState = result[AUTH_STORAGE_KEYS.AUTH_STATE];
      if (authState) {
        return authState;
      }
    } catch (error) {
      console.warn('[FirebaseAuthService] Error loading auth state:', error);
    }

    return {
      isAuthenticated: false,
      isAnonymous: false,
      user: null,
      youtubeToken: null
    };
  }

  /**
   * Obtem o token do YouTube para API calls
   * @returns {Promise<string|null>}
   */
  async getYouTubeToken() {
    // Check memory first
    if (this.youtubeToken) {
      // Validate token is still valid
      const isValid = await this.validateToken(this.youtubeToken);
      if (isValid) {
        return this.youtubeToken;
      }
    }

    // Try to load from storage
    try {
      const result = await chrome.storage.local.get([AUTH_STORAGE_KEYS.YOUTUBE_TOKEN]);
      const storedToken = result[AUTH_STORAGE_KEYS.YOUTUBE_TOKEN];

      if (storedToken) {
        const isValid = await this.validateToken(storedToken);
        if (isValid) {
          this.youtubeToken = storedToken;
          return storedToken;
        }
      }
    } catch (error) {
      console.warn('[FirebaseAuthService] Error loading YouTube token:', error);
    }

    // Need to re-authenticate with Google to get new token
    return null;
  }

  /**
   * Valida se o token ainda eh valido
   * @private
   * @param {string} token - Token a validar
   * @returns {Promise<boolean>}
   */
  async validateToken(token) {
    try {
      const response = await fetch(
        `https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${token}`
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Verifica se usuario esta autenticado (nao anonimo)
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
   * Registra callback para mudancas de estado
   * @param {Function} callback - Funcao a ser chamada em mudancas
   * @returns {Function} Funcao para remover o listener
   */
  onAuthStateChanged(callback) {
    this.authStateListeners.add(callback);
    return () => {
      this.authStateListeners.delete(callback);
    };
  }

  /**
   * Serializa usuario do Firebase para storage
   * @private
   * @param {Object} user - Usuario do Firebase
   * @returns {SerializedUser}
   */
  serializeUser(user) {
    if (!user) return null;

    return {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
      photoURL: user.photoURL || null,
      isAnonymous: user.isAnonymous || false
    };
  }

  /**
   * Persiste estado de autenticacao no storage
   * @private
   * @returns {Promise<void>}
   */
  async persistAuthState() {
    try {
      const authState = {
        isAuthenticated: !!this.currentUser,
        isAnonymous: this.currentUser?.isAnonymous || false,
        user: this.serializeUser(this.currentUser),
        youtubeToken: this.youtubeToken
      };

      await chrome.storage.local.set({
        [AUTH_STORAGE_KEYS.AUTH_STATE]: authState,
        [AUTH_STORAGE_KEYS.FIREBASE_USER]: authState.user,
        [AUTH_STORAGE_KEYS.YOUTUBE_TOKEN]: this.youtubeToken
      });

      console.log('[FirebaseAuthService] Auth state persisted');
    } catch (error) {
      console.error('[FirebaseAuthService] Error persisting auth state:', error);
    }
  }

  /**
   * Carrega estado de autenticacao do cache
   * @private
   * @returns {Promise<void>}
   */
  async loadCachedAuthState() {
    try {
      const result = await chrome.storage.local.get([
        AUTH_STORAGE_KEYS.YOUTUBE_TOKEN
      ]);

      this.youtubeToken = result[AUTH_STORAGE_KEYS.YOUTUBE_TOKEN] || null;
    } catch (error) {
      console.warn('[FirebaseAuthService] Error loading cached state:', error);
    }
  }

  /**
   * Garante que Firebase esta inicializado
   * @private
   * @returns {Promise<void>}
   */
  async ensureInitialized() {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * Notifica todos os listeners de mudanca de estado
   * @private
   */
  notifyListeners() {
    const state = {
      isAuthenticated: !!this.currentUser,
      isAnonymous: this.currentUser?.isAnonymous || false,
      user: this.serializeUser(this.currentUser),
      youtubeToken: this.youtubeToken
    };

    this.authStateListeners.forEach(callback => {
      try {
        callback(state);
      } catch (error) {
        console.error('[FirebaseAuthService] Error in auth listener:', error);
      }
    });

    // Broadcast to other contexts via chrome.runtime
    chrome.runtime.sendMessage({
      type: 'auth:stateChanged',
      state
    }).catch(() => {
      // Ignore errors when no listeners
    });
  }
}

// Singleton instance for consistent state across imports
let instance = null;

/**
 * Obtem instancia singleton do FirebaseAuthService
 * @returns {FirebaseAuthService}
 */
export function getFirebaseAuthService() {
  if (!instance) {
    instance = new FirebaseAuthService();
  }
  return instance;
}
