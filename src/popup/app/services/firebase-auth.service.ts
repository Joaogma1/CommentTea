/**
 * Firebase Auth Service - Seryon Popup
 * Serviço para gerenciamento de autenticação Firebase no popup
 */

import { Injectable, signal, computed } from '@angular/core';

/**
 * Chave de armazenamento para estado de autenticação
 */
const AUTH_STATE_STORAGE_KEY = 'seryon_auth_state';

/**
 * Interface para dados do usuário Firebase
 */
export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
}

/**
 * Interface para estado de autenticação
 */
export interface AuthState {
  isAuthenticated: boolean;
  isAnonymous: boolean;
  user: FirebaseUser | null;
  hasYouTubeToken: boolean;
}

/**
 * Estado padrão de autenticação
 */
const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  isAnonymous: true,
  user: null,
  hasYouTubeToken: false
};

@Injectable({
  providedIn: 'root'
})
export class FirebaseAuthService {
  /**
   * Signal com o estado de autenticação atual
   */
  readonly authState = signal<AuthState>(DEFAULT_AUTH_STATE);

  /**
   * Signal para indicar carregamento de autenticação
   */
  readonly isLoading = signal<boolean>(true);

  /**
   * Computed: usuário está autenticado com Google
   */
  readonly isFullyAuthenticated = computed(() => {
    const state = this.authState();
    return state.isAuthenticated && !state.isAnonymous;
  });

  /**
   * Computed: usuário atual
   */
  readonly currentUser = computed(() => this.authState().user);

  constructor() {
    this.loadAuthState();
    this.setupStorageListener();
  }

  /**
   * Carrega estado de autenticação do storage
   */
  private async loadAuthState(): Promise<void> {
    this.isLoading.set(true);

    try {
      // Get auth state from background service
      const response = await this.sendMessage({ type: 'auth:getState' });

      if (response?.success && response.authState) {
        this.authState.set({
          isAuthenticated: response.authState.isAuthenticated,
          isAnonymous: response.authState.isAnonymous,
          user: response.authState.user,
          hasYouTubeToken: response.authState.hasYouTubeToken || false
        });
      } else {
        // Fallback to storage
        const result = await chrome.storage.local.get([AUTH_STATE_STORAGE_KEY]);
        const storedState = result[AUTH_STATE_STORAGE_KEY];

        if (storedState) {
          this.authState.set({
            isAuthenticated: storedState.isAuthenticated || false,
            isAnonymous: storedState.isAnonymous !== false,
            user: storedState.user || null,
            hasYouTubeToken: storedState.hasYouTubeToken || false
          });
        }
      }

      console.log('[FirebaseAuthService:Popup] Auth state loaded:', this.authState());
    } catch (error) {
      console.error('[FirebaseAuthService:Popup] Failed to load auth state:', error);
      this.authState.set(DEFAULT_AUTH_STATE);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Configura listener para mudanças no storage
   */
  private setupStorageListener(): void {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[AUTH_STATE_STORAGE_KEY]) {
        const newState = changes[AUTH_STATE_STORAGE_KEY].newValue;
        if (newState) {
          this.authState.set({
            isAuthenticated: newState.isAuthenticated || false,
            isAnonymous: newState.isAnonymous !== false,
            user: newState.user || null,
            hasYouTubeToken: newState.hasYouTubeToken || false
          });
          console.log('[FirebaseAuthService:Popup] Auth state updated:', this.authState());
        }
      }
    });
  }

  /**
   * Inicia login com Google via background
   */
  async signInWithGoogle(): Promise<{ success: boolean; error?: string }> {
    this.isLoading.set(true);

    try {
      const response = await this.sendMessage({ type: 'auth:signInGoogle' });

      if (response?.success) {
        await this.loadAuthState();
        return { success: true };
      } else {
        return { success: false, error: response?.error || 'Sign-in failed' };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[FirebaseAuthService:Popup] Sign-in error:', error);
      return { success: false, error: errorMsg };
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Faz logout
   */
  async signOut(): Promise<{ success: boolean; error?: string }> {
    this.isLoading.set(true);

    try {
      const response = await this.sendMessage({ type: 'auth:signOut' });

      if (response?.success) {
        this.authState.set(DEFAULT_AUTH_STATE);
        return { success: true };
      } else {
        return { success: false, error: response?.error || 'Sign-out failed' };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      return { success: false, error: errorMsg };
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Envia mensagem para o background service worker
   */
  private sendMessage(message: { type: string; [key: string]: unknown }): Promise<{
    success: boolean;
    error?: string;
    authState?: AuthState;
    [key: string]: unknown;
  }> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          console.error('[FirebaseAuthService:Popup] Message error:', chrome.runtime.lastError);
          resolve({ success: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(response || { success: false, error: 'No response' });
        }
      });
    });
  }
}
