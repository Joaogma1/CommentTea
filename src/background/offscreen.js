/**
 * Offscreen Document for Firebase Authentication
 *
 * Este documento eh necessario para autenticacao Firebase em MV3
 * porque service workers nao tem acesso ao DOM.
 *
 * @module background/offscreen
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signInAnonymously } from 'firebase/auth';
import { firebaseConfig, YOUTUBE_SCOPES, AUTH_STORAGE_KEYS } from '../services/auth/FirebaseConfig.js';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

console.log('[Seryon Offscreen] Firebase initialized');

/**
 * Serializa usuario para envio via mensagem
 * @param {Object} user - Usuario do Firebase
 * @returns {Object|null}
 */
function serializeUser(user) {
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
 * Realiza login com Google incluindo escopos do YouTube
 * @returns {Promise<Object>}
 */
async function performGoogleSignIn() {
  console.log('[Seryon Offscreen] Starting Google sign-in...');

  const provider = new GoogleAuthProvider();

  // Add YouTube scope for API access
  YOUTUBE_SCOPES.forEach(scope => {
    provider.addScope(scope);
  });

  // Add basic profile scopes
  provider.addScope('https://www.googleapis.com/auth/userinfo.email');
  provider.addScope('https://www.googleapis.com/auth/userinfo.profile');

  try {
    const result = await signInWithPopup(auth, provider);

    // Get the Google OAuth access token (includes YouTube scope)
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;

    const serializedUser = serializeUser(result.user);

    // Store in chrome.storage
    await chrome.storage.local.set({
      [AUTH_STORAGE_KEYS.FIREBASE_USER]: serializedUser,
      [AUTH_STORAGE_KEYS.YOUTUBE_TOKEN]: accessToken,
      [AUTH_STORAGE_KEYS.AUTH_STATE]: {
        isAuthenticated: true,
        isAnonymous: false,
        user: serializedUser,
        youtubeToken: accessToken
      }
    });

    console.log('[Seryon Offscreen] Google sign-in successful:', result.user.displayName);

    return {
      success: true,
      user: serializedUser,
      youtubeToken: accessToken
    };
  } catch (error) {
    console.error('[Seryon Offscreen] Google sign-in failed:', error);

    return {
      success: false,
      error: error.message,
      code: error.code
    };
  }
}

/**
 * Realiza login anonimo
 * @returns {Promise<Object>}
 */
async function performAnonymousSignIn() {
  console.log('[Seryon Offscreen] Starting anonymous sign-in...');

  try {
    const result = await signInAnonymously(auth);
    const serializedUser = serializeUser(result.user);

    // Store in chrome.storage
    await chrome.storage.local.set({
      [AUTH_STORAGE_KEYS.FIREBASE_USER]: serializedUser,
      [AUTH_STORAGE_KEYS.YOUTUBE_TOKEN]: null,
      [AUTH_STORAGE_KEYS.AUTH_STATE]: {
        isAuthenticated: true,
        isAnonymous: true,
        user: serializedUser,
        youtubeToken: null
      }
    });

    console.log('[Seryon Offscreen] Anonymous sign-in successful:', result.user.uid);

    return {
      success: true,
      user: serializedUser
    };
  } catch (error) {
    console.error('[Seryon Offscreen] Anonymous sign-in failed:', error);

    return {
      success: false,
      error: error.message,
      code: error.code
    };
  }
}

/**
 * Realiza logout
 * @returns {Promise<Object>}
 */
async function performSignOut() {
  console.log('[Seryon Offscreen] Signing out...');

  try {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);

    // Clear storage
    await chrome.storage.local.remove([
      AUTH_STORAGE_KEYS.FIREBASE_USER,
      AUTH_STORAGE_KEYS.YOUTUBE_TOKEN,
      AUTH_STORAGE_KEYS.AUTH_STATE
    ]);

    console.log('[Seryon Offscreen] Sign-out successful');

    return { success: true };
  } catch (error) {
    console.error('[Seryon Offscreen] Sign-out failed:', error);

    return {
      success: false,
      error: error.message
    };
  }
}

// Listen for messages from background service worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Seryon Offscreen] Message received:', message.type);

  if (message.type === 'offscreen:signInGoogle') {
    performGoogleSignIn().then(sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.type === 'offscreen:signInAnonymous') {
    performAnonymousSignIn().then(sendResponse);
    return true;
  }

  if (message.type === 'offscreen:signOut') {
    performSignOut().then(sendResponse);
    return true;
  }

  if (message.type === 'offscreen:getAuthState') {
    chrome.storage.local.get([AUTH_STORAGE_KEYS.AUTH_STATE]).then((result) => {
      sendResponse(result[AUTH_STORAGE_KEYS.AUTH_STATE] || {
        isAuthenticated: false,
        isAnonymous: false,
        user: null,
        youtubeToken: null
      });
    });
    return true;
  }
});

console.log('[Seryon Offscreen] Ready for auth operations');
