/**
 * Chrome Message Service
 * Serviço para comunicação com content scripts via Chrome Extension API
 */

import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, from, Observable, Subject } from 'rxjs';
import {
    ChromeMessageRequest,
    ExtractionResult,
    ExtractionState,
    PlatformInfo,
    ProgressUpdate,
    StorageInfo,
    SyncStatus
} from '../types';

@Injectable({
  providedIn: 'root'
})
export class ChromeMessageService {
  // Signals para estado reativo
  readonly currentTab = signal<chrome.tabs.Tab | null>(null);
  readonly isConnected = signal<boolean>(false);
  readonly isAnalyzing = signal<boolean>(false);

  // Subject para atualizações de progresso em tempo real
  private progressSubject = new Subject<ProgressUpdate>();
  public progress$ = this.progressSubject.asObservable();

  // Subject para mudanças de configurações
  private storageChangesSubject = new Subject<any>();
  public storageChanges$ = this.storageChangesSubject.asObservable();

  // BehaviorSubject para estado de analise AI
  private isAnalyzingSubject = new BehaviorSubject<boolean>(false);
  public isAnalyzing$ = this.isAnalyzingSubject.asObservable();

  constructor() {
    this.setupMessageListener();
    this.setupStorageListener();
  }

  /**
   * Configura listener para mensagens do content script
   */
  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener((message, sender) => {
      // Escuta atualizações de progresso
      if (message.type === 'extraction_progress' || message.type === 'service_progress') {
        this.progressSubject.next({
          message: message.message,
          progress: message.progress,
          params: message.params
        });
      }

      // Escuta progresso de scroll
      if (message.type === 'scroll_progress' && message.data) {
        const data = message.data;
        // Usa chave de tradução que será traduzida no componente
        const progressKey = data.target
          ? 'progress.loading_comments_count'
          : 'progress.loading_items';

        const progressValue = data.progress || (data.target ? data.current / data.target : 0.5);
        this.progressSubject.next({
          message: progressKey,
          progress: Math.min(progressValue, 0.95),
          params: { current: data.current, total: data.target }
        });
      }

      // Content script pronto
      if (message.type === 'content_ready' && sender.tab) {
        if (this.currentTab()?.id === sender.tab.id) {
          this.isConnected.set(true);
        }
      }

      // Listen for AI analysis state changes from overlay
      if (message.type === 'analysis_state_changed') {
        this.isAnalyzing.set(message.isAnalyzing);
        this.isAnalyzingSubject.next(message.isAnalyzing);
      }
    });
  }

  /**
   * Obtém a tab ativa atual
   */
  async getCurrentTab(): Promise<chrome.tabs.Tab | null> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab.set(tab || null);
      return tab || null;
    } catch (error) {
      console.error('[ChromeMessageService] Failed to get current tab:', error);
      return null;
    }
  }

  /**
   * Envia mensagem para content script com retry
   */
  private async sendMessageWithRetry<T = any>(
    tabId: number,
    message: ChromeMessageRequest,
    maxAttempts: number = 3
  ): Promise<T> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const response = await chrome.tabs.sendMessage(tabId, message);
        return response;
      } catch (error) {
        if (attempt === maxAttempts - 1) {
          throw new Error('errors.content_script_failed');
        }
        await this.delay(1000 * Math.pow(1.5, attempt));
      }
    }
    throw new Error('errors.max_retries');
  }

  /**
   * Obtém informações da página atual
   */
  getPageInfo(): Observable<PlatformInfo> {
    return from(this.executePageInfo());
  }

  private async executePageInfo(): Promise<PlatformInfo> {
    const tab = await this.getCurrentTab();
    if (!tab || !tab.id) {
      throw new Error('errors.no_active_tab');
    }

    // Fail fast for non-YouTube pages
    if (tab.url && !tab.url.includes('youtube.com')) {
      this.isConnected.set(true); // Consider connected to avoid retries
      return {
        url: tab.url,
        title: tab.title || '',
        isVideo: false,
        platform: null,
        isSupported: false,
        error: 'Not a YouTube page'
      };
    }

    // Content script returns PlatformInfo directly, not wrapped
    const response: any = await this.sendMessageWithRetry<any>(tab.id, {
      action: 'getPageInfo'
    });

    // Response is the actual PlatformInfo object from content script
    if (response && response.isSupported !== undefined) {
      this.isConnected.set(true);
      return response as PlatformInfo;
    }

    throw new Error('errors.invalid_response');
  }

  /**
   * Inicia extração de comentários
   */
  extractComments(mode: 'incremental' | 'bulk' = 'incremental'): Observable<ExtractionResult> {
    return from(this.executeExtraction(mode));
  }

  private async executeExtraction(mode: 'incremental' | 'bulk'): Promise<ExtractionResult> {
    const tab = this.currentTab();
    if (!tab || !tab.id) {
      throw new Error('errors.no_active_tab');
    }

    const response: any = await this.sendMessageWithRetry<any>(tab.id, {
      action: 'extractComments',
      mode
    });

    if (response.success && response.result) {
      return response.result as ExtractionResult;
    }

    throw new Error(response.error || 'Extraction failed');
  }

  /**
   * Verifica status de sincronização
   */
  checkSyncStatus(): Observable<SyncStatus | null> {
    return from(this.executeSyncCheck());
  }

  private async executeSyncCheck(): Promise<SyncStatus | null> {
    const tab = this.currentTab();
    if (!tab || !tab.id) {
      return null;
    }

    try {
      const response: any = await Promise.race([
        this.sendMessageWithRetry<any>(tab.id, { action: 'checkSyncStatus' }, 1),
        this.delay(3000).then(() => null)
      ]);

      if (response && response.success && response.status) {
        return response.status as SyncStatus;
      }
      return null;
    } catch (error) {
      console.debug('[ChromeMessageService] Sync status check failed:', error);
      return null;
    }
  }

  /**
   * Auto-scroll para a seção de comentários
   */
  scrollToComments(): Observable<boolean> {
    return from(
      (async () => {
        const tab = this.currentTab();
        if (!tab?.id) {
          return false;
        }

        try {
          const response = await chrome.tabs.sendMessage(tab.id, { action: 'scrollToComments' });
          return response?.success || false;
        } catch (error) {
          console.debug('[ChromeMessageService] Could not scroll to comments:', error);
          return false;
        }
      })()
    );
  }

  /**
   * Obtém histórico de extrações
   */
  getExtractionHistory(): Observable<ExtractionResult[]> {
    return from(this.executeGetHistory());
  }

  private async executeGetHistory(): Promise<ExtractionResult[]> {
    const tab = this.currentTab();
    if (!tab || !tab.id) {
      throw new Error('No active tab found');
    }

    const response = await this.sendMessageWithRetry<ExtractionResult[]>(tab.id, {
      action: 'getExtractionHistory'
    });

    if ((response as any).success && (response as any).history) {
      return (response as any).history as ExtractionResult[];
    }

    throw new Error((response as any).error || 'errors.history_load');
  }

  /**
   * Obtém informações de armazenamento
   */
  getStorageInfo(): Observable<StorageInfo> {
    return from(this.executeGetStorageInfo());
  }

  private async executeGetStorageInfo(): Promise<StorageInfo> {
    const tab = this.currentTab();
    if (!tab || !tab.id) {
      throw new Error('No active tab found');
    }

    try {
      const response: any = await Promise.race([
        this.sendMessageWithRetry<any>(tab.id, { action: 'getStorageInfo' }, 1),
        this.delay(3000).then(() => null)
      ]);

      if (response && response.success && response.info) {
        return response.info as StorageInfo;
      }

      return {
        bytesInUseMB: '0',
        quotaMB: '0',
        percentUsed: '0',
        extractionCount: 0,
        totalKeys: 0,
        error: 'Could not load storage info'
      };
    } catch (error) {
      return {
        bytesInUseMB: '0',
        quotaMB: '0',
        percentUsed: '0',
        extractionCount: 0,
        totalKeys: 0,
        error: 'Storage info unavailable'
      };
    }
  }

  /**
   * Limpa todo o histórico
   */
  clearHistory(): Observable<boolean> {
    return from(this.executeClearHistory());
  }

  private async executeClearHistory(): Promise<boolean> {
    const tab = this.currentTab();
    if (!tab || !tab.id) {
      throw new Error('No active tab found');
    }

    const response: any = await this.sendMessageWithRetry<any>(tab.id, {
      action: 'clearHistory'
    });

    return response.success;
  }

  /**
   * Configura listener para mudanças no chrome.storage
   */
  private setupStorageListener(): void {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'sync' && changes['extractionMode']) {
        this.storageChangesSubject.next(changes);
      }

      if (namespace === 'local' && changes['seryon_current_extraction_state']) {
        this.storageChangesSubject.next(changes);
      }
    });
  }

  /**
   * Obtém o modo de extração salvo
   */
  getExtractionMode(): Observable<'incremental' | 'bulk'> {
    return from(this.executeGetExtractionMode());
  }

  private async executeGetExtractionMode(): Promise<'incremental' | 'bulk'> {
    try {
      const result = await chrome.storage.sync.get(['extractionMode']);
      return result['extractionMode'] || 'incremental';
    } catch (error) {
      console.error('[ChromeMessageService] Failed to get extraction mode:', error);
      return 'incremental';
    }
  }

  /**
   * Salva o modo de extração
   */
  setExtractionMode(mode: 'incremental' | 'bulk'): Observable<void> {
    return from(this.executeSetExtractionMode(mode));
  }

  private async executeSetExtractionMode(mode: 'incremental' | 'bulk'): Promise<void> {
    try {
      await chrome.storage.sync.set({ extractionMode: mode });
      console.log('[ChromeMessageService] Saved extraction mode:', mode);
    } catch (error) {
      console.error('[ChromeMessageService] Failed to save extraction mode:', error);
      throw error;
    }
  }

  /**
   * Observa mudanças nas configurações de storage
   */
  watchStorageChanges(): Observable<any> {
    return this.storageChanges$;
  }

  /**
   * Obtém o estado atual da extração (persistência)
   */
  getExtractionState(): Observable<ExtractionState | null> {
    return from(this.executeGetExtractionState());
  }

  private async executeGetExtractionState(): Promise<ExtractionState | null> {
    try {
      const key = 'seryon_current_extraction_state';
      const result = await chrome.storage.local.get([key]);
      return result[key] || null;
    } catch (error) {
      console.error('[ChromeMessageService] Failed to get extraction state:', error);
      return null;
    }
  }

  /**
   * Utility: delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
