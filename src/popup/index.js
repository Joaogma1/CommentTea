// Popup principal da extensão Seryon
console.log("Seryon popup loaded!");

// Adiciona interatividade simples
document.addEventListener("DOMContentLoaded", () => {
  const app = document.getElementById("app");
  
  // Cria um botão de exemplo
  const button = document.createElement("button");
  button.textContent = "Click me!";
  button.style.marginTop = "10px";
  button.style.padding = "8px 16px";
  button.style.cursor = "pointer";
  
  button.addEventListener("click", () => {
    alert("Hello from Seryon! 🚀");
  });
  
  app.appendChild(button);
});

