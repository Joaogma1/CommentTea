/**
 * Service Worker para a extensao Seryon
 *
 * Gerencia eventos de instalacao, mensagens e autenticacao Firebase.
 *
 * @module background/index
 */

import { AUTH_STORAGE_KEYS } from '../services/auth/FirebaseConfig.js';

console.log("Seryon background service worker initialized!");

/**
 * @constant {string}
 * @description Path para o documento offscreen de autenticacao
 */
const OFFSCREEN_DOCUMENT_PATH = 'background/offscreen.html';

/**
 * @type {boolean}
 * @description Flag indicando se documento offscreen esta sendo criado
 */
let creatingOffscreenDocument = false;

/**
 * Verifica se documento offscreen existe
 * @returns {Promise<boolean>}
 */
async function hasOffscreenDocument() {
  // Check all windows controlled by the service worker to see if one is the offscreen document
  const matchedClients = await clients.matchAll();
  return matchedClients.some(
    client => client.url.endsWith(OFFSCREEN_DOCUMENT_PATH)
  );
}

/**
 * Cria documento offscreen para autenticacao Firebase
 * @returns {Promise<void>}
 */
async function setupOffscreenDocument() {
  // Check if offscreen document already exists
  if (await hasOffscreenDocument()) {
    console.log('[Seryon Background] Offscreen document already exists');
    return;
  }

  // Prevent multiple creation attempts
  if (creatingOffscreenDocument) {
    console.log('[Seryon Background] Offscreen document creation in progress...');
    // Wait for creation to complete
    while (creatingOffscreenDocument) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return;
  }

  creatingOffscreenDocument = true;

  try {
    console.log('[Seryon Background] Creating offscreen document...');
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_DOCUMENT_PATH,
      reasons: ['DOM_SCRAPING'],
      justification: 'Firebase authentication requires DOM access for popup sign-in'
    });
    console.log('[Seryon Background] Offscreen document created');
  } catch (error) {
    console.error('[Seryon Background] Error creating offscreen document:', error);
  } finally {
    creatingOffscreenDocument = false;
  }
}

/**
 * Fecha documento offscreen
 * @returns {Promise<void>}
 */
async function closeOffscreenDocument() {
  if (await hasOffscreenDocument()) {
    try {
      await chrome.offscreen.closeDocument();
      console.log('[Seryon Background] Offscreen document closed');
    } catch (error) {
      console.error('[Seryon Background] Error closing offscreen document:', error);
    }
  }
}

/**
 * Obtem estado de autenticacao do storage
 * @returns {Promise<Object>}
 */
async function getAuthState() {
  try {
    const result = await chrome.storage.local.get([AUTH_STORAGE_KEYS.AUTH_STATE]);
    return result[AUTH_STORAGE_KEYS.AUTH_STATE] || {
      isAuthenticated: false,
      isAnonymous: false,
      user: null,
      youtubeToken: null
    };
  } catch (error) {
    console.error('[Seryon Background] Error getting auth state:', error);
    return {
      isAuthenticated: false,
      isAnonymous: false,
      user: null,
      youtubeToken: null
    };
  }
}

/**
 * Obtem token do YouTube do storage
 * @returns {Promise<string|null>}
 */
async function getYouTubeToken() {
  try {
    const result = await chrome.storage.local.get([AUTH_STORAGE_KEYS.YOUTUBE_TOKEN]);
    return result[AUTH_STORAGE_KEYS.YOUTUBE_TOKEN] || null;
  } catch (error) {
    console.error('[Seryon Background] Error getting YouTube token:', error);
    return null;
  }
}

// Listener para instalacao da extensao
chrome.runtime.onInstalled.addListener((details) => {
  console.log("Seryon extension installed:", details.reason);

  if (details.reason === "install") {
    console.log("First time installation!");
    // Auto sign-in anonymously on first install
    handleAnonymousSignIn().catch(console.error);
  } else if (details.reason === "update") {
    console.log("Extension updated!");
  }
});

/**
 * Handler para login anonimo
 * @returns {Promise<Object>}
 */
async function handleAnonymousSignIn() {
  await setupOffscreenDocument();

  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { type: 'offscreen:signInAnonymous' },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('[Seryon Background] Anonymous sign-in error:', chrome.runtime.lastError);
          resolve({ success: false, error: chrome.runtime.lastError.message });
          return;
        }

        // Broadcast state change to all contexts
        broadcastAuthStateChange(response);
        resolve(response);
      }
    );
  });
}

/**
 * Handler para login com Google
 * @returns {Promise<Object>}
 */
async function handleGoogleSignIn() {
  await setupOffscreenDocument();

  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { type: 'offscreen:signInGoogle' },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('[Seryon Background] Google sign-in error:', chrome.runtime.lastError);
          resolve({ success: false, error: chrome.runtime.lastError.message });
          return;
        }

        // Broadcast state change to all contexts
        broadcastAuthStateChange(response);
        resolve(response);
      }
    );
  });
}

/**
 * Handler para logout
 * @returns {Promise<Object>}
 */
async function handleSignOut() {
  await setupOffscreenDocument();

  return new Promise((resolve) => {
    chrome.runtime.sendMessage(
      { type: 'offscreen:signOut' },
      async (response) => {
        if (chrome.runtime.lastError) {
          console.error('[Seryon Background] Sign-out error:', chrome.runtime.lastError);
          resolve({ success: false, error: chrome.runtime.lastError.message });
          return;
        }

        // Broadcast state change to all contexts
        broadcastAuthStateChange({
          isAuthenticated: false,
          isAnonymous: false,
          user: null,
          youtubeToken: null
        });

        // Close offscreen document after sign out
        await closeOffscreenDocument();
        resolve(response);
      }
    );
  });
}

/**
 * Broadcast mudanca de estado de autenticacao para todos os contextos
 * @param {Object} state - Novo estado de autenticacao
 */
function broadcastAuthStateChange(state) {
  // Send to all tabs with content scripts
  chrome.tabs.query({ url: ['https://www.youtube.com/*', 'https://youtube.com/*'] }, (tabs) => {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, {
        type: 'auth:stateChanged',
        state
      }).catch(() => {
        // Tab might not have content script loaded
      });
    });
  });
}

// Listener para mensagens
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[Seryon Background] Message received:", message.type);

  // Handle openOptionsPage request from content script
  if (message.type === 'openOptionsPage') {
    chrome.runtime.openOptionsPage();
    sendResponse({ success: true });
    return true;
  }

  // Auth: Get current state
  if (message.type === 'auth:getState') {
    getAuthState().then(sendResponse);
    return true;
  }

  // Auth: Get YouTube token
  if (message.type === 'auth:getYouTubeToken') {
    getYouTubeToken().then(token => {
      sendResponse({ token });
    });
    return true;
  }

  // Auth: Sign in anonymously
  if (message.type === 'auth:signInAnonymous') {
    handleAnonymousSignIn().then(sendResponse);
    return true;
  }

  // Auth: Sign in with Google
  if (message.type === 'auth:signInGoogle') {
    handleGoogleSignIn().then(sendResponse);
    return true;
  }

  // Auth: Sign out
  if (message.type === 'auth:signOut') {
    handleSignOut().then(sendResponse);
    return true;
  }

  // Auth: Check if fully authenticated (not anonymous)
  if (message.type === 'auth:isFullyAuthenticated') {
    getAuthState().then(state => {
      sendResponse({
        isFullyAuthenticated: state.isAuthenticated && !state.isAnonymous
      });
    });
    return true;
  }

  sendResponse({ success: true });
  return true;
});

// Listen for storage changes to broadcast auth state updates
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes[AUTH_STORAGE_KEYS.AUTH_STATE]) {
    const newState = changes[AUTH_STORAGE_KEYS.AUTH_STATE].newValue;
    if (newState) {
      broadcastAuthStateChange(newState);
    }
  }
});

console.log('[Seryon Background] Service worker ready');
