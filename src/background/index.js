// Service Worker para a extensão Seryon
console.log("Seryon background service worker initialized!");

// Listener para instalação da extensão
chrome.runtime.onInstalled.addListener((details) => {
  console.log("Seryon extension installed:", details.reason);
  
  if (details.reason === "install") {
    console.log("First time installation!");
  } else if (details.reason === "update") {
    console.log("Extension updated!");
  }
});

// Listener para mensagens
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Message received:", message);
  sendResponse({ success: true });
  return true;
});

