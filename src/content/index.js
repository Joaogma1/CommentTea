// Content script para páginas do YouTube
console.log("Seryon content script loaded on YouTube!");

// Detecta quando estamos em uma página do YouTube
if (window.location.hostname.includes("youtube.com")) {
  console.log("YouTube page detected:", window.location.href);
  
  // Aguarda o carregamento completo da página
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSeryon);
  } else {
    initSeryon();
  }
}

function initSeryon() {
  console.log("Initializing Seryon on YouTube...");
  
  // Exemplo: detectar vídeo player
  const videoPlayer = document.querySelector("video");
  if (videoPlayer) {
    console.log("YouTube video player found:", videoPlayer);
  }
  
  // Observer para mudanças de navegação do YouTube (SPA)
  observeYouTubeNavigation();
}

// YouTube é uma SPA, então precisamos observar mudanças de URL
function observeYouTubeNavigation() {
  let lastUrl = location.href;
  
  new MutationObserver(() => {
    const currentUrl = location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      console.log("YouTube navigation detected:", currentUrl);
      handlePageChange();
    }
  }).observe(document.body, { 
    childList: true, 
    subtree: true 
  });
}

function handlePageChange() {
  // Lógica para executar quando a página do YouTube muda
  console.log("YouTube page changed, reinitializing...");
  
  // Verifica se é uma página de vídeo
  if (location.pathname.includes("/watch")) {
    console.log("Video page detected");
    // Aqui você pode adicionar lógica específica para páginas de vídeo
  }
}

// Listener para mensagens do background ou popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Content script received message:", message);
  
  if (message.action === "getPageInfo") {
    sendResponse({
      url: window.location.href,
      title: document.title,
      isVideo: location.pathname.includes("/watch"),
    });
  }
  
  return true;
});

