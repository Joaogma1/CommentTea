/**
 * Content Script - Seryon Extension
 *
 * Este script é injetado em páginas do YouTube e gerencia:
 * - Detecção de navegação (SPA)
 * - Extração de comentários via CommentExtractionService
 * - Comunicação com popup e background script
 * - Overlay de visualização de comentários
 */

import { CommentExtractionService } from '../services/CommentExtractionService.js';
import { LocalStorageAdapter } from '../services/storage/LocalStorageAdapter.js';
import { OverlayController } from './overlay/OverlayController.js';
import { YouTubeAPIExtractor } from '../services/extractors/YouTubeAPIExtractor.js';

// Controlador do overlay
let overlayController = null;

// Estilo para logs do Seryon
const logStyle = 'background: #4CAF50; color: white; padding: 2px 5px; border-radius: 3px; font-weight: bold;';
const errorStyle = 'background: #f44336; color: white; padding: 2px 5px; border-radius: 3px; font-weight: bold;';
const warnStyle = 'background: #ff9800; color: white; padding: 2px 5px; border-radius: 3px; font-weight: bold;';

// Banner de inicialização
console.log('%c╔══════════════════════════════════════╗', 'color: #4CAF50; font-weight: bold;');
console.log('%c║   🚀 SERYON EXTENSION LOADED 🚀    ║', 'color: #4CAF50; font-weight: bold;');
console.log('%c╚══════════════════════════════════════╝', 'color: #4CAF50; font-weight: bold;');
console.log('%c💡 Tip: Filter console by "Seryon" to see only extension logs', 'color: #2196F3; font-style: italic;');
console.log('%c━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━', 'color: #4CAF50;');

console.log('%c[Seryon]%c Content script loaded on YouTube!', logStyle, '');

// Estado do content script
let isInitialized = false;
let initializationPromise = null;

// Inicializa serviços
const storage = new LocalStorageAdapter();
const extractionService = new CommentExtractionService(storage);

// Detecta quando estamos em uma página do YouTube
if (window.location.hostname.includes("youtube.com")) {
  console.log("[Seryon] YouTube page detected:", window.location.href);

  // Aguarda o carregamento completo da página
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSeryon);
  } else {
    initSeryon();
  }
}

/**
 * Aguarda até que o content script esteja inicializado
 */
async function waitForInitialization() {
  if (isInitialized) {
    return true;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  // Aguarda até 5 segundos pela inicialização
  initializationPromise = new Promise((resolve) => {
    const maxWait = 5000;
    const startTime = Date.now();

    const checkInterval = setInterval(() => {
      if (isInitialized) {
        clearInterval(checkInterval);
        resolve(true);
      } else if (Date.now() - startTime > maxWait) {
        clearInterval(checkInterval);
        console.warn("[Seryon] Initialization timeout");
        resolve(false);
      }
    }, 100);
  });

  return initializationPromise;
}

/**
 * Inicializa o Seryon na página
 */
function initSeryon() {
  console.log('%c[Seryon]%c Initializing on YouTube...', logStyle, '');

  try {
  // Exemplo: detectar vídeo player
  const videoPlayer = document.querySelector("video");
  if (videoPlayer) {
      console.log('%c[Seryon]%c YouTube video player found', logStyle, '');
  }

  // Observer para mudanças de navegação do YouTube (SPA)
  observeYouTubeNavigation();

    // Marca como inicializado
    isInitialized = true;
    console.log('%c[Seryon]%c ✓ Initialization complete!', logStyle, 'color: green; font-weight: bold;');

  // Notifica que está pronto
  notifyReady();

    // Inicializa overlay para páginas de vídeo
    if (location.pathname.includes('/watch') || location.pathname.includes('/shorts')) {
      initializeOverlay();
    }
  } catch (error) {
    console.error('%c[Seryon]%c Initialization failed:', errorStyle, '', error);
    isInitialized = false;
  }
}

/**
 * Inicializa o overlay para visualização de comentários
 */
async function initializeOverlay() {
  try {
    if (overlayController) {
      console.log('%c[Seryon]%c Overlay already initialized', logStyle, '');
      return;
    }

    console.log('%c[Seryon]%c Initializing overlay...', logStyle, '');
    overlayController = new OverlayController(extractionService, storage);
    await overlayController.initialize();
    console.log('%c[Seryon]%c ✓ Overlay initialized!', logStyle, 'color: green; font-weight: bold;');
  } catch (error) {
    console.error('%c[Seryon]%c Overlay initialization failed:', errorStyle, '', error);
    overlayController = null;
  }
}

/**
 * YouTube é uma SPA, então precisamos observar mudanças de URL
 */
function observeYouTubeNavigation() {
  let lastUrl = location.href;

  new MutationObserver(() => {
    const currentUrl = location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      console.log("[Seryon] YouTube navigation detected:", currentUrl);
      handlePageChange();
    }
  }).observe(document.body, {
    childList: true,
    subtree: true
  });
}

/**
 * Lógica para executar quando a página do YouTube muda
 */
function handlePageChange() {
  console.log("[Seryon] YouTube page changed");

  // Verifica se é uma página de vídeo
  if (location.pathname.includes("/watch") || location.pathname.includes("/shorts")) {
    console.log("[Seryon] Video page detected");
    notifyReady();

    // Inicializa overlay se ainda não existir
    if (!overlayController) {
      initializeOverlay();
    } else {
      // Overlay já existe, apenas mostra
      overlayController.show();
    }
  } else {
    // Não é página de vídeo, esconde overlay
    if (overlayController) {
      overlayController.hide();
    }
  }
}

/**
 * Notifica o popup que o content script está pronto
 */
function notifyReady() {
  try {
    const platform = extractionService.getDetectedPlatform();
    const isSupported = extractionService.isSupportedPage();

    console.log("[Seryon] Notifying ready - Platform:", platform, "Supported:", isSupported);

    chrome.runtime.sendMessage({
      type: 'content_ready',
      platform: platform,
      isSupported: isSupported,
      url: window.location.href
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.debug("[Seryon] Popup not open:", chrome.runtime.lastError.message);
      } else {
        console.log("[Seryon] Popup acknowledged ready message");
      }
    });
  } catch (error) {
    console.debug("[Seryon] Could not notify popup:", error);
  }
}

/**
 * Listener para mensagens do popup ou background
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[Seryon] Content script received message:", message);

  // Auto-scroll para seção de comentários
  if (message.action === "scrollToComments") {
    try {
      const commentsSection = document.querySelector('ytd-comments#comments');
      if (commentsSection) {
        commentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        console.log("[Seryon] Scrolled to comments section");
        sendResponse({ success: true });
      } else {
        console.log("[Seryon] Comments section not found");
        sendResponse({ success: false });
      }
    } catch (error) {
      console.error("[Seryon] Error scrolling to comments:", error);
      sendResponse({ success: false, error: error.message });
    }
    return true;
  }

  // Informações básicas da página
  if (message.action === "getPageInfo") {
    // Aguarda a inicialização antes de responder
    waitForInitialization().then((initialized) => {
      if (!initialized) {
        console.warn("[Seryon] Responding to getPageInfo before full initialization");
      }

      const pageInfo = {
      url: window.location.href,
      title: document.title,
      isVideo: location.pathname.includes("/watch"),
      platform: extractionService.getDetectedPlatform(),
        isSupported: extractionService.isSupportedPage(),
        initialized: initialized
      };

      console.log("[Seryon] Sending page info:", pageInfo);
      sendResponse(pageInfo);
    }).catch((error) => {
      console.error("[Seryon] Error getting page info:", error);
      sendResponse({
        url: window.location.href,
        title: document.title,
        isVideo: false,
        platform: null,
        isSupported: false,
        error: error.message
      });
    });

    return true; // Indica resposta assíncrona
  }

  // Extração de comentários
  if (message.action === "extractComments") {
    handleExtraction(message.mode || 'incremental', sendResponse);
    return true; // Indica resposta assíncrona
  }

  // Histórico de extrações
  if (message.action === "getExtractionHistory") {
    handleGetHistory(sendResponse);
    return true;
  }

  // Histórico para vídeo atual
  if (message.action === "getHistoryForCurrentVideo") {
    handleGetVideoHistory(sendResponse);
    return true;
  }

  // Informações de storage
  if (message.action === "getStorageInfo") {
    handleGetStorageInfo(sendResponse);
    return true;
  }

  // Deletar extração
  if (message.action === "deleteExtraction") {
    handleDeleteExtraction(message.storageKey, sendResponse);
    return true;
  }

  // Limpar histórico
  if (message.action === "clearHistory") {
    handleClearHistory(sendResponse);
    return true;
  }

  // Verificar status de sincronização
  if (message.action === "checkSyncStatus") {
    handleCheckSyncStatus(sendResponse);
    return true;
  }

  // Toggle overlay visibility
  if (message.action === "toggleOverlay") {
    if (overlayController) {
      overlayController.toggle();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: "Overlay not initialized" });
    }
    return true;
  }

  // Show overlay
  if (message.action === "showOverlay") {
    if (overlayController) {
      overlayController.show();
      sendResponse({ success: true });
    } else {
      // Tenta inicializar e mostrar
      initializeOverlay().then(() => {
        if (overlayController) {
          overlayController.show();
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: "Failed to initialize overlay" });
        }
      });
    }
    return true;
  }

  // Hide overlay
  if (message.action === "hideOverlay") {
    if (overlayController) {
      overlayController.hide();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: "Overlay not initialized" });
    }
    return true;
  }

  // Get overlay status
  if (message.action === "getOverlayStatus") {
    sendResponse({
      success: true,
      status: {
        initialized: !!overlayController,
        isOpen: overlayController?.stateManager?.getState()?.isOpen || false,
        hasExtraction: overlayController?.stateManager?.getState()?.hasExtraction || false
      }
    });
    return true;
  }

  return true;
});

/**
 * Gerencia a extração de comentários via YouTube API
 * @param {string} mode - Modo de extração (reservado para uso futuro)
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleExtraction(mode, sendResponse) {
  try {
    // Load YouTube API settings
    let youtubeApiSettings = null;

    try {
      const result = await chrome.storage.sync.get(['youtube_api_settings']);
      youtubeApiSettings = result.youtube_api_settings;
    } catch (error) {
      console.warn('[Seryon] Failed to load YouTube API settings from storage:', error);
    }

    // Verifica se já está extraindo
    if (extractionService.isExtractionInProgress()) {
      sendResponse({
        success: false,
        error: "Extraction already in progress"
      });
      return;
    }

    // Verifica se está em uma página de vídeo do YouTube
    if (!window.location.hostname.includes('youtube.com') ||
        !window.location.pathname.includes('/watch')) {
      sendResponse({
        success: false,
        error: "Please navigate to a YouTube video page to extract comments."
      });
      return;
    }

    // Check if API key is configured (required for extraction)
    if (!youtubeApiSettings?.encryptedApiKey) {
      console.error('[Seryon] No YouTube API key configured');
      sendResponse({
        success: false,
        error: 'YouTube API key required. Please configure your API key in the extension settings.',
        errorCode: 'API_KEY_REQUIRED'
      });
      return;
    }

    console.log(`[Seryon] Starting YouTube API extraction...`);

    try {
      // Decrypt the API key
      const apiKey = await decryptApiKey(youtubeApiSettings.encryptedApiKey);
      if (!apiKey) {
        throw new Error('Failed to decrypt API key. Please re-enter your API key in settings.');
      }

      // Create API extractor and run extraction
      const apiExtractor = new YouTubeAPIExtractor(apiKey);
      const result = await apiExtractor.extract({});

      // Save result to storage
      await extractionService.saveExtractionResult(result);

      // Broadcast extraction_complete to overlay
      try {
        chrome.runtime.sendMessage({
          type: 'extraction_complete',
          result: result.toJSON()
        });
      } catch (broadcastError) {
        console.debug('[Seryon] Could not broadcast extraction complete:', broadcastError.message);
      }

      sendResponse({
        success: true,
        result: result.toJSON()
      });
    } catch (apiError) {
      console.error('[Seryon] API extraction failed:', apiError);
      sendResponse({
        success: false,
        error: `YouTube API extraction failed: ${apiError.message}`
      });
    }

  } catch (error) {
    console.error("[Seryon] Extraction failed:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Decrypts an encrypted API key using Web Crypto API
 * @param {string} encryptedKey - Base64 encoded encrypted key (IV + ciphertext)
 * @returns {Promise<string|null>} Decrypted API key or null if failed
 */
async function decryptApiKey(encryptedKey) {
  if (!encryptedKey) {
    return null;
  }

  try {
    const extensionId = chrome.runtime.id;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    // Decode from base64
    const combined = Uint8Array.from(atob(encryptedKey), c => c.charCodeAt(0));

    // Extract IV (first 12 bytes) and ciphertext
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);

    // Derive key using PBKDF2 (same parameters as encryption)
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
        salt: encoder.encode('seryon-youtube-api-salt-v1'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    // Decrypt
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      derivedKey,
      ciphertext
    );

    return decoder.decode(decrypted);
  } catch (error) {
    console.error('[Seryon] Failed to decrypt API key:', error);
    return null;
  }
}

/**
 * Obtém histórico de extrações
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleGetHistory(sendResponse) {
  try {
    const history = await extractionService.getHistory();
    sendResponse({
      success: true,
      history: history.map(r => r.toJSON())
    });
  } catch (error) {
    console.error("[Seryon] Failed to get history:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Obtém histórico para o vídeo atual
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleGetVideoHistory(sendResponse) {
  try {
    const history = await extractionService.getHistoryForCurrentVideo();
    sendResponse({
      success: true,
      history: history.map(r => r.toJSON())
    });
  } catch (error) {
    console.error("[Seryon] Failed to get video history:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Obtém informações de storage
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleGetStorageInfo(sendResponse) {
  try {
    const info = await extractionService.getStorageInfo();
    sendResponse({
      success: true,
      info
    });
  } catch (error) {
    console.error("[Seryon] Failed to get storage info:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Deleta uma extração
 * @param {string} storageKey - Chave da extração
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleDeleteExtraction(storageKey, sendResponse) {
  try {
    await extractionService.deleteExtraction(storageKey);
    sendResponse({
      success: true
    });
  } catch (error) {
    console.error("[Seryon] Failed to delete extraction:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Limpa todo o histórico
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleClearHistory(sendResponse) {
  try {
    await extractionService.clearHistory();
    sendResponse({
      success: true
    });
  } catch (error) {
    console.error("[Seryon] Failed to clear history:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

/**
 * Verifica status de sincronização
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleCheckSyncStatus(sendResponse) {
  try {
    const status = await extractionService.checkSyncStatus();
    sendResponse({
      success: true,
      status
    });
  } catch (error) {
    console.error("[Seryon] Failed to check sync status:", error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

console.log('%c[Seryon]%c ━━━ Content script ready! ━━━', logStyle, 'color: green; font-weight: bold;');
