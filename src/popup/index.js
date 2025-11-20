// Popup principal da extensão Seryon
console.log("Seryon popup loaded!");

// Adiciona interatividade simples
document.addEventListener("DOMContentLoaded", async () => {
  const app = document.getElementById("app");
  
  // Verifica se estamos em uma página do YouTube
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab && tab.url && tab.url.includes("youtube.com")) {
      // Cria mensagem indicando que estamos no YouTube
      const youtubeInfo = document.createElement("p");
      youtubeInfo.textContent = "✅ YouTube detected!";
      youtubeInfo.style.color = "#0f0";
      youtubeInfo.style.fontWeight = "bold";
      app.appendChild(youtubeInfo);
      
      // Botão para obter info da página
      const getInfoButton = document.createElement("button");
      getInfoButton.textContent = "Get Page Info";
      getInfoButton.style.marginTop = "10px";
      getInfoButton.style.padding = "8px 16px";
      getInfoButton.style.cursor = "pointer";
      
      getInfoButton.addEventListener("click", async () => {
        const response = await chrome.tabs.sendMessage(tab.id, { 
          action: "getPageInfo" 
        });
        alert(`Page: ${response.title}\nURL: ${response.url}\nIs Video: ${response.isVideo}`);
      });
      
      app.appendChild(getInfoButton);
    } else {
      // Não estamos no YouTube
      const info = document.createElement("p");
      info.textContent = "⚠️ Please open a YouTube page";
      info.style.color = "#ff9800";
      app.appendChild(info);
    }
  } catch (error) {
    console.error("Error checking tab:", error);
  }
  
  // Cria um botão de exemplo
  const button = document.createElement("button");
  button.textContent = "Test Alert";
  button.style.marginTop = "10px";
  button.style.padding = "8px 16px";
  button.style.cursor = "pointer";
  
  button.addEventListener("click", () => {
    alert("Hello from Seryon! 🚀");
  });
  
  app.appendChild(button);
});
