/**
 * FirebaseConfig - Seryon Extension
 *
 * Configuracao do Firebase para autenticacao.
 *
 * @module services/auth/FirebaseConfig
 */

/**
 * @constant {Object} firebaseConfig
 * @description Configuracao do projeto Firebase
 */
export const firebaseConfig = {
  apiKey: "AIzaSyAvKK8n9FW-3b5KwhxbpLRH9HU4jGQA9wE",
  authDomain: "comment-tea.firebaseapp.com",
  projectId: "comment-tea",
  storageBucket: "comment-tea.firebasestorage.app",
  messagingSenderId: "700539042774",
  appId: "1:700539042774:web:9f14c458f3fa8d8c9c0277",
  measurementId: "G-ZXNRE3MV39"
};

/**
 * @constant {string[]} YOUTUBE_SCOPES
 * @description Escopos OAuth necessarios para YouTube API
 */
export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.force-ssl'
];

/**
 * @constant {Object} AUTH_STORAGE_KEYS
 * @description Chaves de storage para autenticacao
 */
export const AUTH_STORAGE_KEYS = {
  FIREBASE_USER: 'seryon_firebase_user',
  YOUTUBE_TOKEN: 'seryon_youtube_token',
  AUTH_STATE: 'seryon_auth_state'
};
