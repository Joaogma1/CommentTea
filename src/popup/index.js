/**
 * Popup Controller - Seryon Extension
 * 
 * Gerencia toda a interface do popup, incluindo:
 * - Detecção de plataforma
 * - Trigger de extração
 * - Display de resultados
 * - Histórico de extrações
 * - Progress tracking
 */

// Estado do popup
const state = {
  currentTab: null,
  currentExtraction: null,
  historyData: [],
  isExtracting: false
};

// Elementos do DOM
const elements = {
  // Status
  platformInfo: null,
  platformText: null,
  
  // Controls
  extractBtn: null,
  progressSection: null,
  progressBar: null,
  progressText: null,
  
  // Results
  resultsSection: null,
  videoDetails: null,
  statistics: null,
  commentsList: null,
  
  // Actions
  viewHistoryBtn: null,
  exportBtn: null,
  
  // History
  historySection: null,
  historyList: null,
  backToResultsBtn: null,
  clearHistoryBtn: null,
  
  // Storage
  storageDetails: null,
  
  // Error
  errorSection: null,
  errorText: null
};

/**
 * Inicialização do popup
 */
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[Popup] Initializing...');
  
  // Inicializa elementos do DOM
  initElements();
  
  // Registra event listeners
  registerEventListeners();
  
  // Carrega estado inicial
  await loadInitialState();
  
  // Carrega informações de storage
  await loadStorageInfo();
  
  console.log('[Popup] Initialization complete');
});

/**
 * Inicializa referências aos elementos do DOM
 */
function initElements() {
  elements.platformInfo = document.getElementById('platformInfo');
  elements.platformText = document.getElementById('platformText');
  elements.extractBtn = document.getElementById('extractBtn');
  elements.progressSection = document.getElementById('progressSection');
  elements.progressBar = document.getElementById('progressBar');
  elements.progressText = document.getElementById('progressText');
  elements.resultsSection = document.getElementById('resultsSection');
  elements.videoDetails = document.getElementById('videoDetails');
  elements.statistics = document.getElementById('statistics');
  elements.commentsList = document.getElementById('commentsList');
  elements.viewHistoryBtn = document.getElementById('viewHistoryBtn');
  elements.exportBtn = document.getElementById('exportBtn');
  elements.historySection = document.getElementById('historySection');
  elements.historyList = document.getElementById('historyList');
  elements.backToResultsBtn = document.getElementById('backToResultsBtn');
  elements.clearHistoryBtn = document.getElementById('clearHistoryBtn');
  elements.storageDetails = document.getElementById('storageDetails');
  elements.errorSection = document.getElementById('errorSection');
  elements.errorText = document.getElementById('errorText');
}

/**
 * Registra todos os event listeners
 */
function registerEventListeners() {
  // Botão de extração
  elements.extractBtn.addEventListener('click', handleExtraction);
  
  // Botões de ações
  elements.viewHistoryBtn.addEventListener('click', showHistory);
  elements.exportBtn.addEventListener('click', exportCurrentExtraction);
  
  // Botões de histórico
  elements.backToResultsBtn.addEventListener('click', showResults);
  elements.clearHistoryBtn.addEventListener('click', handleClearHistory);
  
  // Listen for progress messages
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'extraction_progress' || message.type === 'service_progress') {
      updateProgress(message.message, message.progress);
    }
  });
}

/**
 * Carrega estado inicial do popup
 */
async function loadInitialState() {
  try {
    // Obtém tab ativa
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    state.currentTab = tab;
    
    if (!tab || !tab.url) {
      showError('Não foi possível detectar a página atual');
      return;
    }
    
    // Verifica se é uma página suportada
    if (!tab.url.includes('youtube.com/watch')) {
      updatePlatformStatus(false, 'Abra uma página de vídeo do YouTube');
      return;
    }
    
    // Envia mensagem para content script para obter informações
    try {
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'getPageInfo'
      });
      
      if (response && response.isSupported) {
        updatePlatformStatus(true, `${response.platform.toUpperCase()} detectado`);
        elements.extractBtn.disabled = false;
      } else {
        updatePlatformStatus(false, 'Plataforma não suportada');
      }
    } catch (error) {
      // Content script pode não estar carregado ainda
      console.debug('[Popup] Content script not ready:', error);
      updatePlatformStatus(false, 'Aguardando página carregar...');
      
      // Tenta novamente após 2 segundos
      setTimeout(loadInitialState, 2000);
    }
  } catch (error) {
    console.error('[Popup] Failed to load initial state:', error);
    showError('Erro ao carregar estado inicial');
  }
}

/**
 * Atualiza status da plataforma
 */
function updatePlatformStatus(isSupported, text) {
  elements.platformText.textContent = text;
  
  if (isSupported) {
    elements.platformInfo.classList.add('supported');
    elements.platformInfo.classList.remove('unsupported');
    elements.platformInfo.querySelector('.status-icon').textContent = '✅';
  } else {
    elements.platformInfo.classList.add('unsupported');
    elements.platformInfo.classList.remove('supported');
    elements.platformInfo.querySelector('.status-icon').textContent = '⚠️';
  }
}

/**
 * Gerencia o processo de extração
 */
async function handleExtraction() {
  if (state.isExtracting) {
    return;
  }
  
  try {
    state.isExtracting = true;
    elements.extractBtn.disabled = true;
    
    // Esconde erros e resultados anteriores
    hideError();
    elements.resultsSection.classList.add('hidden');
    
    // Mostra progress
    elements.progressSection.classList.remove('hidden');
    updateProgress('Iniciando extração...', 0.05);
    
    // Envia mensagem para content script
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'extractComments'
    });
    
    if (response.success) {
      state.currentExtraction = response.result;
      updateProgress('Extração concluída!', 1.0);
      
      // Aguarda um pouco para mostrar 100%
      await delay(500);
      
      // Esconde progress e mostra resultados
      elements.progressSection.classList.add('hidden');
      displayResults(response.result);
    } else {
      throw new Error(response.error || 'Extraction failed');
    }
  } catch (error) {
    console.error('[Popup] Extraction failed:', error);
    showError(`Erro na extração: ${error.message}`);
    elements.progressSection.classList.add('hidden');
  } finally {
    state.isExtracting = false;
    elements.extractBtn.disabled = false;
  }
}

/**
 * Atualiza barra de progresso
 */
function updateProgress(message, progress) {
  if (elements.progressBar && elements.progressText) {
    const percentage = Math.round(progress * 100);
    elements.progressBar.style.width = `${percentage}%`;
    elements.progressText.textContent = message;
  }
}

/**
 * Exibe resultados da extração
 */
function displayResults(result) {
  // Mostra seção de resultados
  elements.resultsSection.classList.remove('hidden');
  
  // Exibe informações do vídeo
  displayVideoInfo(result.metadata);
  
  // Exibe estatísticas
  displayStatistics(result.statistics);
  
  // Exibe preview dos comentários
  displayCommentsPreview(result.comments);
}

/**
 * Exibe informações do vídeo
 */
function displayVideoInfo(metadata) {
  const html = `
    <p><strong>Título:</strong> ${escapeHtml(metadata.title)}</p>
    <p><strong>Canal:</strong> ${escapeHtml(metadata.channelName)}</p>
    <p><strong>Views:</strong> ${metadata.viewCount}</p>
    <p><strong>Publicado:</strong> ${metadata.uploadDate}</p>
  `;
  
  elements.videoDetails.innerHTML = html;
}

/**
 * Exibe estatísticas dos comentários
 */
function displayStatistics(stats) {
  const statsItems = [
    { label: 'Total', value: stats.totalComments },
    { label: 'Principais', value: stats.topLevelComments },
    { label: 'Respostas', value: stats.totalReplies },
    { label: 'Likes Total', value: stats.totalLikes },
    { label: 'Média Likes', value: stats.averageLikes },
    { label: 'Fixados', value: stats.pinnedCount }
  ];
  
  const html = statsItems.map(stat => `
    <div class="stat-card">
      <span class="stat-value">${stat.value}</span>
      <span class="stat-label">${stat.label}</span>
    </div>
  `).join('');
  
  elements.statistics.innerHTML = html;
}

/**
 * Exibe preview dos comentários (primeiros 10)
 */
function displayCommentsPreview(comments) {
  // Filtra apenas comentários principais (não respostas)
  const mainComments = comments.filter(c => !c.isReply);
  const preview = mainComments.slice(0, 10);
  
  if (preview.length === 0) {
    elements.commentsList.innerHTML = '<p class="text-muted text-center">Nenhum comentário encontrado</p>';
    return;
  }
  
  const html = preview.map(comment => `
    <div class="comment-item">
      <div class="comment-author">
        ${escapeHtml(comment.author)}
        ${comment.isChannelOwner ? '<span class="comment-badge">OWNER</span>' : ''}
        ${comment.isPinned ? '<span class="comment-badge">PINNED</span>' : ''}
      </div>
      <div class="comment-text">${escapeHtml(comment.text)}</div>
      <div class="comment-meta">
        <span>👍 ${comment.likes}</span>
        ${comment.replyCount > 0 ? `<span>💬 ${comment.replyCount}</span>` : ''}
        <span>${comment.publishedTime}</span>
      </div>
    </div>
  `).join('');
  
  elements.commentsList.innerHTML = html;
  
  if (mainComments.length > 10) {
    elements.commentsList.innerHTML += `
      <p class="text-muted text-center text-small" style="padding: 8px;">
        + ${mainComments.length - 10} comentários não mostrados
      </p>
    `;
  }
}

/**
 * Mostra histórico de extrações
 */
async function showHistory() {
  try {
    // Esconde resultados e mostra histórico
    elements.resultsSection.classList.add('hidden');
    elements.historySection.classList.remove('hidden');
    
    // Carrega histórico
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'getExtractionHistory'
    });
    
    if (response.success) {
      state.historyData = response.history;
      displayHistory(response.history);
    } else {
      throw new Error(response.error);
    }
  } catch (error) {
    console.error('[Popup] Failed to load history:', error);
    showError('Erro ao carregar histórico');
  }
}

/**
 * Exibe lista de histórico
 */
function displayHistory(history) {
  if (!history || history.length === 0) {
    elements.historyList.innerHTML = '<p class="text-muted text-center">Nenhuma extração salva</p>';
    return;
  }
  
  const html = history.map(item => {
    const date = new Date(item.extractedAt);
    const dateStr = date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    
    return `
      <div class="history-item" data-key="${item.storageKey}">
        <div class="history-item-title">${escapeHtml(item.metadata.title)}</div>
        <div class="history-item-meta">
          <span>${item.statistics.totalComments} comentários</span>
          <span>${dateStr}</span>
        </div>
      </div>
    `;
  }).join('');
  
  elements.historyList.innerHTML = html;
  
  // Adiciona listeners para cada item
  elements.historyList.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const key = item.dataset.key;
      const extraction = history.find(h => h.storageKey === key);
      if (extraction) {
        loadHistoryExtraction(extraction);
      }
    });
  });
}

/**
 * Carrega uma extração do histórico
 */
function loadHistoryExtraction(extraction) {
  state.currentExtraction = extraction;
  showResults();
  displayResults(extraction);
}

/**
 * Mostra resultados (volta do histórico)
 */
function showResults() {
  elements.historySection.classList.add('hidden');
  
  if (state.currentExtraction) {
    elements.resultsSection.classList.remove('hidden');
  }
}

/**
 * Exporta extração atual como JSON
 */
function exportCurrentExtraction() {
  if (!state.currentExtraction) {
    return;
  }
  
  const dataStr = JSON.stringify(state.currentExtraction, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  
  const url = URL.createObjectURL(dataBlob);
  const link = document.createElement('a');
  link.href = url;
  
  const videoId = state.currentExtraction.metadata.videoId;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  link.download = `seryon-comments-${videoId}-${timestamp}.json`;
  
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Limpa todo o histórico
 */
async function handleClearHistory() {
  if (!confirm('Tem certeza que deseja limpar todo o histórico? Esta ação não pode ser desfeita.')) {
    return;
  }
  
  try {
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'clearHistory'
    });
    
    if (response.success) {
      state.historyData = [];
      displayHistory([]);
      await loadStorageInfo();
    } else {
      throw new Error(response.error);
    }
  } catch (error) {
    console.error('[Popup] Failed to clear history:', error);
    showError('Erro ao limpar histórico');
  }
}

/**
 * Carrega informações de storage
 */
async function loadStorageInfo() {
  try {
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'getStorageInfo'
    });
    
    if (response.success) {
      displayStorageInfo(response.info);
    }
  } catch (error) {
    console.debug('[Popup] Could not load storage info:', error);
  }
}

/**
 * Exibe informações de storage
 */
function displayStorageInfo(info) {
  if (!info || info.error) {
    elements.storageDetails.innerHTML = '<p>Não foi possível carregar informações</p>';
    return;
  }
  
  const html = `
    <p><strong>Uso:</strong> <span>${info.bytesInUseMB} MB / ${info.quotaMB} MB</span></p>
    <p><strong>Percentual:</strong> <span>${info.percentUsed}%</span></p>
    <p><strong>Extrações:</strong> <span>${info.extractionCount}</span></p>
    <p><strong>Total de chaves:</strong> <span>${info.totalKeys}</span></p>
  `;
  
  elements.storageDetails.innerHTML = html;
}

/**
 * Mostra mensagem de erro
 */
function showError(message) {
  elements.errorText.textContent = message;
  elements.errorSection.classList.remove('hidden');
}

/**
 * Esconde mensagem de erro
 */
function hideError() {
  elements.errorSection.classList.add('hidden');
}

/**
 * Escapa HTML para prevenir XSS
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Delay utility
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

console.log('[Popup] Script loaded');
