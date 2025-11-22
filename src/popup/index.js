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
  isExtracting: false,
  syncStatus: null
};

// Elementos do DOM
const elements = {
  // Status
  platformInfo: null,
  platformText: null,

  // Sync Status
  syncStatus: null,
  syncIcon: null,
  syncTitle: null,
  syncMessage: null,
  syncDetails: null,
  syncTime: null,
  syncCount: null,
  viewSavedDataBtn: null,
  resyncBtn: null,

  // Controls
  extractionModeInputs: null,
  extractBtn: null,
  progressSection: null,
  progressBar: null,
  progressText: null,

  // Results
  resultsSection: null,
  videoDetails: null,
  statistics: null,
  commentsList: null,
  countVerification: null,
  expectedCount: null,
  extractedCount: null,
  countMismatchWarning: null,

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

// Estilo para logs do Seryon Popup
const logStyle = 'background: #2196F3; color: white; padding: 2px 5px; border-radius: 3px; font-weight: bold;';

/**
 * Inicialização do popup
 */
document.addEventListener('DOMContentLoaded', async () => {
  console.log('%c[Seryon Popup]%c Initializing...', logStyle, '');

  // Inicializa elementos do DOM
  initElements();

  // Registra event listeners
  registerEventListeners();

  // Carrega estado inicial
  await loadInitialState();

  // Carrega informações de storage
  await loadStorageInfo();

  console.log('%c[Seryon Popup]%c ✓ Initialization complete!', logStyle, 'color: green; font-weight: bold;');
});

/**
 * Inicializa referências aos elementos do DOM
 */
function initElements() {
  elements.platformInfo = document.getElementById('platformInfo');
  elements.platformText = document.getElementById('platformText');

  // Sync Status
  elements.syncStatus = document.getElementById('syncStatus');
  elements.syncIcon = document.getElementById('syncIcon');
  elements.syncTitle = document.getElementById('syncTitle');
  elements.syncMessage = document.getElementById('syncMessage');
  elements.syncDetails = document.getElementById('syncDetails');
  elements.syncTime = document.getElementById('syncTime');
  elements.syncCount = document.getElementById('syncCount');
  elements.viewSavedDataBtn = document.getElementById('viewSavedDataBtn');
  elements.resyncBtn = document.getElementById('resyncBtn');

  elements.extractionModeInputs = document.querySelectorAll('input[name="extractionMode"]');
  elements.extractBtn = document.getElementById('extractBtn');
  elements.progressSection = document.getElementById('progressSection');
  elements.progressBar = document.getElementById('progressBar');
  elements.progressText = document.getElementById('progressText');
  elements.resultsSection = document.getElementById('resultsSection');
  elements.videoDetails = document.getElementById('videoDetails');
  elements.statistics = document.getElementById('statistics');
  elements.commentsList = document.getElementById('commentsList');
  elements.countVerification = document.getElementById('countVerification');
  elements.expectedCount = document.getElementById('expectedCount');
  elements.extractedCount = document.getElementById('extractedCount');
  elements.countMismatchWarning = document.getElementById('countMismatchWarning');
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

  // Botões de sincronização
  elements.viewSavedDataBtn.addEventListener('click', viewSavedData);
  elements.resyncBtn.addEventListener('click', handleResync);

  // Botões de ações
  elements.viewHistoryBtn.addEventListener('click', showHistory);
  elements.exportBtn.addEventListener('click', exportCurrentExtraction);

  // Botões de histórico
  elements.backToResultsBtn.addEventListener('click', showResults);
  elements.clearHistoryBtn.addEventListener('click', handleClearHistory);

  // Listen for progress messages and content script ready
  chrome.runtime.onMessage.addListener((message, sender) => {
    // Real-time extraction progress updates
    if (message.type === 'extraction_progress' || message.type === 'service_progress') {
      updateProgress(message.message, message.progress);
      console.log('[Popup] Extraction progress:', message.message, `${Math.round(message.progress * 100)}%`);
    }

    // Real-time scroll progress updates
    if (message.type === 'scroll_progress' && message.data) {
      const data = message.data;
      console.log('[Popup] Scroll progress:', data);

      // Update progress bar with scroll information if extracting
      if (state.isExtracting && data.current !== undefined) {
        const progressText = data.target
          ? `Carregando... (${data.current}/${data.target})`
          : `Carregando... (${data.current} itens)`;

        // Calculate progress percentage
        const progressValue = data.progress || (data.target ? data.current / data.target : 0.5);
        updateProgress(progressText, Math.min(progressValue, 0.95));
      }
    }

    // Listen for content_ready message from content script
    if (message.type === 'content_ready' && sender.tab) {
      console.log('[Popup] Content script is ready:', message);

      // Update platform status if this is the active tab
      if (state.currentTab && sender.tab.id === state.currentTab.id) {
        if (message.isSupported && message.platform) {
          updatePlatformStatus(true, `${message.platform.toUpperCase()} detectado`);
          elements.extractBtn.disabled = false;

          // Tenta carregar storage info agora que sabemos que está pronto
          loadStorageInfo();
        } else {
          updatePlatformStatus(false, 'Plataforma não suportada');
        }
      }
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

    console.log('[Popup] Current tab URL:', tab.url);

    // Verifica se é uma página suportada
    if (!tab.url.includes('youtube.com')) {
      updatePlatformStatus(false, 'Abra uma página de vídeo do YouTube');
      return;
    }

    if (!tab.url.includes('/watch')) {
      updatePlatformStatus(false, 'Navegue até um vídeo do YouTube');
      return;
    }

    // Tenta comunicar com o content script
    await tryConnectToContentScript(0);

    // Verifica status de sincronização (não bloqueia funcionalidade principal)
    try {
      await checkSyncStatus();
    } catch (syncError) {
      console.debug('[Popup] Sync status check failed (non-critical):', syncError);
      // Continue normalmente - sync status é opcional
    }
  } catch (error) {
    console.error('[Popup] Failed to load initial state:', error);
    showError('Erro ao carregar estado inicial');
  }
}

/**
 * Tenta conectar ao content script com retries
 */
async function tryConnectToContentScript(attempt) {
  const maxAttempts = 5;

  try {
    console.log(`[Popup] Attempting to connect to content script (attempt ${attempt + 1}/${maxAttempts})`);

    // Envia mensagem para content script para obter informações
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'getPageInfo'
    });

    console.log('[Popup] Received response from content script:', response);

    if (response && response.isSupported) {
      updatePlatformStatus(true, `${response.platform.toUpperCase()} detectado`);
      elements.extractBtn.disabled = false;
      console.log('[Popup] Platform detected successfully!');
    } else {
      updatePlatformStatus(false, 'Plataforma não suportada');
      console.log('[Popup] Platform not supported');
    }
  } catch (error) {
    console.log('[Popup] Content script not ready yet:', error.message);

    if (attempt < maxAttempts - 1) {
      // Mostra status de aguardando
      updatePlatformStatus(false, `Aguardando página carregar... (${attempt + 1}/${maxAttempts})`);

      // Aguarda mais tempo a cada tentativa (backoff exponencial)
      const delay = Math.min(1000 * Math.pow(1.5, attempt), 5000);
      console.log(`[Popup] Retrying in ${delay}ms...`);

      setTimeout(() => tryConnectToContentScript(attempt + 1), delay);
    } else {
      // Última tentativa falhou
      console.error('[Popup] Failed to connect to content script after all attempts');
      updatePlatformStatus(false, 'Erro ao conectar. Recarregue a página.');
      showError('Content script não está respondendo. Tente recarregar a página do YouTube.');
    }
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
 * Verifica status de sincronização do vídeo atual
 */
async function checkSyncStatus() {
  try {
    if (!state.currentTab || !state.currentTab.id) {
      console.debug('[Popup] No tab available for sync check');
      return;
    }

    if (!state.currentTab.url || !state.currentTab.url.includes('youtube.com/watch')) {
      console.debug('[Popup] Not a YouTube video page, skipping sync check');
      return;
    }

    console.log('[Popup] Checking sync status...');

    // Add timeout to prevent hanging
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Sync status check timeout')), 3000);
    });

    const messagePromise = chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'checkSyncStatus'
    });

    const response = await Promise.race([messagePromise, timeoutPromise]);

    if (response && response.success) {
      state.syncStatus = response.status;
      console.log('[Popup] Sync status received:', response.status);
      displaySyncStatus(response.status);
    } else {
      console.debug('[Popup] Sync status not available');
    }
  } catch (error) {
    console.debug('[Popup] Could not check sync status:', error.message);
    // Silently fail - sync status is not critical for functionality
  }
}

/**
 * Exibe status de sincronização
 */
function displaySyncStatus(status) {
  try {
    // Validação de elementos
    if (!elements.syncStatus || !elements.syncIcon || !elements.syncTitle) {
      console.warn('[Popup] Sync status elements not initialized');
      return;
    }

    if (!status || !status.isSynced) {
      elements.syncStatus.classList.add('hidden');
      return;
    }

    // Mostra seção de status
    elements.syncStatus.classList.remove('hidden');

    // Define ícone e título baseado no status
    if (status.needsResync) {
      elements.syncIcon.textContent = '⚠️';
      elements.syncTitle.textContent = 'Re-sincronização Recomendada';
      elements.syncStatus.classList.add('needs-resync');
      if (elements.resyncBtn) {
        elements.resyncBtn.classList.remove('hidden');
      }
    } else {
      elements.syncIcon.textContent = '✅';
      elements.syncTitle.textContent = 'Vídeo Sincronizado';
      elements.syncStatus.classList.remove('needs-resync');
      if (elements.resyncBtn) {
        elements.resyncBtn.classList.add('hidden');
      }
    }

    // Mensagem de status
    if (elements.syncMessage) {
      elements.syncMessage.textContent = status.message || '';
    }

    // Detalhes
    if (elements.syncTime && status.hoursSinceExtraction !== undefined) {
      if (status.hoursSinceExtraction < 1) {
        elements.syncTime.textContent = 'Há menos de 1 hora';
      } else if (status.hoursSinceExtraction < 24) {
        elements.syncTime.textContent = `Há ${status.hoursSinceExtraction} horas`;
      } else {
        const days = Math.floor(status.hoursSinceExtraction / 24);
        elements.syncTime.textContent = `Há ${days} dia${days > 1 ? 's' : ''}`;
      }
    }

    if (elements.syncCount && status.extractedCount !== undefined) {
      const totalText = status.totalComments
        ? ` (${status.totalComments} total com respostas)`
        : '';
      elements.syncCount.textContent = `${status.extractedCount}${totalText}`;
    }

    console.log('[Popup] Sync status displayed:', status);
  } catch (error) {
    console.error('[Popup] Error displaying sync status:', error);
    // Silently fail - sync status is not critical
  }
}

/**
 * Visualiza dados salvos da extração
 */
async function viewSavedData() {
  if (!state.syncStatus || !state.syncStatus.latestExtraction) {
    showError('Nenhum dado salvo disponível');
    return;
  }

  console.log('[Popup] Viewing saved data...');

  // Define como extração atual
  state.currentExtraction = state.syncStatus.latestExtraction;

  // Esconde seção de sync e controles
  elements.syncStatus.classList.add('hidden');
  document.getElementById('controlsSection').classList.add('hidden');

  // Mostra resultados
  displayResults(state.currentExtraction);
}

/**
 * Executa re-sincronização
 */
async function handleResync() {
  console.log('[Popup] Starting re-sync...');

  // Esconde status de sync
  elements.syncStatus.classList.add('hidden');

  // Executa extração normal
  await handleExtraction();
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

    // Obtém modo de extração selecionado
    const selectedMode = Array.from(elements.extractionModeInputs).find(input => input.checked)?.value || 'incremental';
    console.log('[Popup] Extraction mode:', selectedMode);

    // Esconde erros e resultados anteriores
    hideError();
    elements.resultsSection.classList.add('hidden');

    // Mostra progress
    elements.progressSection.classList.remove('hidden');
    updateProgress('Iniciando extração...', 0.05);

    // Envia mensagem para content script com o modo selecionado
    const response = await chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'extractComments',
      mode: selectedMode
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
 * Atualiza barra de progresso com animação suave
 */
function updateProgress(message, progress) {
  if (elements.progressBar && elements.progressText) {
    const percentage = Math.round(progress * 100);

    // Atualiza barra com transição suave
    elements.progressBar.style.transition = 'width 0.3s ease';
    elements.progressBar.style.width = `${percentage}%`;

    // Atualiza texto
    elements.progressText.textContent = message;

    // Adiciona classe de completo quando chega a 100%
    if (percentage >= 100) {
      elements.progressBar.classList.add('complete');
    } else {
      elements.progressBar.classList.remove('complete');
    }

    console.log(`[Popup] Progress updated: ${message} (${percentage}%)`);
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

  // Exibe verificação de contagem (para bulk extraction)
  displayCountVerification(result);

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
 * Exibe verificação de contagem (bulk extraction)
 */
function displayCountVerification(result) {
  // Só mostra se for bulk extraction e tiver dados de contagem
  if (result.extractionMethod === 'bulk' && result.expectedCount !== null) {
    elements.countVerification.classList.remove('hidden');

    // Atualiza valores
    elements.expectedCount.textContent = result.expectedCount || '-';
    elements.extractedCount.textContent = result.extractedCount || '-';

    // Mostra aviso se houver discrepância
    if (result.countMismatch) {
      elements.countMismatchWarning.classList.remove('hidden');
    } else {
      elements.countMismatchWarning.classList.add('hidden');
    }
  } else {
    // Esconde seção de verificação para extração incremental
    elements.countVerification.classList.add('hidden');
  }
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
    // Verifica se há uma tab válida
    if (!state.currentTab || !state.currentTab.id) {
      console.debug('[Popup] No current tab available for storage info');
      return;
    }

    // Verifica se é uma página do YouTube (onde o content script está)
    if (!state.currentTab.url || !state.currentTab.url.includes('youtube.com')) {
      console.debug('[Popup] Not a YouTube page, skipping storage info');
      return;
    }

    // Timeout para evitar travamento
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Storage info request timeout')), 3000);
    });

    const messagePromise = chrome.tabs.sendMessage(state.currentTab.id, {
      action: 'getStorageInfo'
    });

    const response = await Promise.race([messagePromise, timeoutPromise]);

    if (response && response.success) {
      displayStorageInfo(response.info);
    } else {
      console.debug('[Popup] Storage info not available');
    }
  } catch (error) {
    console.debug('[Popup] Could not load storage info:', error.message);
    // Silently fail - storage info is not critical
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
