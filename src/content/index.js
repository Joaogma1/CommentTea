/**
 * Content Script - Seryon Extension
 * 
 * Este script é injetado em páginas do YouTube e gerencia:
 * - Detecção de navegação (SPA)
 * - Extração de comentários via CommentExtractionService
 * - Comunicação com popup e background script
 */

import { CommentExtractionService } from '../services/CommentExtractionService.js';
import { LocalStorageAdapter } from '../services/storage/LocalStorageAdapter.js';

console.log("[Seryon] Content script loaded on YouTube!");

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
 * Inicializa o Seryon na página
 */
function initSeryon() {
  console.log("[Seryon] Initializing on YouTube...");

  // Exemplo: detectar vídeo player
  const videoPlayer = document.querySelector("video");
  if (videoPlayer) {
    console.log("[Seryon] YouTube video player found");
  }

  // Observer para mudanças de navegação do YouTube (SPA)
  observeYouTubeNavigation();
  
  // Notifica que está pronto
  notifyReady();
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
  if (location.pathname.includes("/watch")) {
    console.log("[Seryon] Video page detected");
    notifyReady();
  }
}

/**
 * Notifica o popup que o content script está pronto
 */
function notifyReady() {
  try {
    chrome.runtime.sendMessage({
      type: 'content_ready',
      platform: extractionService.getDetectedPlatform(),
      isSupported: extractionService.isSupportedPage()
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

  // Informações básicas da página
  if (message.action === "getPageInfo") {
    sendResponse({
      url: window.location.href,
      title: document.title,
      isVideo: location.pathname.includes("/watch"),
      platform: extractionService.getDetectedPlatform(),
      isSupported: extractionService.isSupportedPage()
    });
    return true;
  }

  // Extração de comentários
  if (message.action === "extractComments") {
    handleExtraction(sendResponse);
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

  return true;
});

/**
 * Gerencia a extração de comentários
 * @param {Function} sendResponse - Callback para resposta
 */
async function handleExtraction(sendResponse) {
  try {
    console.log("[Seryon] Starting comment extraction...");
    
    // Verifica se já está extraindo
    if (extractionService.isExtractionInProgress()) {
      sendResponse({
        success: false,
        error: "Extraction already in progress"
      });
      return;
    }
    
    // Verifica se página é suportada
    if (!extractionService.isSupportedPage()) {
      sendResponse({
        success: false,
        error: "Current page is not supported. Please navigate to a YouTube video."
      });
      return;
    }
    
    // Executa extração
    const result = await extractionService.extractComments();
    
    sendResponse({
      success: true,
      result: result.toJSON()
    });
    
  } catch (error) {
    console.error("[Seryon] Extraction failed:", error);
    sendResponse({
      success: false,
      error: error.message
    });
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

console.log("[Seryon] Content script initialization complete!");
