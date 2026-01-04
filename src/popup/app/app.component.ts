/**
 * App Component - Seryon Chrome Extension Popup
 * Componente raiz da aplicação popup com Material Design
 */

import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatToolbarModule } from '@angular/material/toolbar';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { LanguageService } from '../../shared/i18n/language.service';
import { RtlDirective } from '../../shared/i18n/rtl.directive';
import { ThemeService } from '../../shared/services/theme.service';
import { ChromeMessageService } from './services/chrome-message.service';
import { FirebaseAuthService } from './services/firebase-auth.service';
import {
    ExtractionResult,
    ExtractionState,
    PlatformInfo,
    StorageInfo,
    SyncStatus,
    TranslationMessage
} from './types';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatToolbarModule,
    MatRadioModule,
    MatListModule,
    MatChipsModule,
    MatExpansionModule,
    TranslateModule,
    RtlDirective,
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  // Signals para estado reativo
  readonly platformInfo = signal<PlatformInfo | null>(null);
  readonly syncStatus = signal<SyncStatus | null>(null);
  readonly currentExtraction = signal<ExtractionResult | null>(null);
  readonly extractionHistory = signal<ExtractionResult[]>([]);
  readonly storageInfo = signal<StorageInfo | null>(null);
  readonly isExtracting = signal<boolean>(false);
  readonly isAnalyzing = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly progressMessage = signal<string>('');
  readonly progressValue = signal<number>(0);
  readonly selectedMode = signal<'incremental' | 'bulk'>('incremental');
  readonly showResults = signal<boolean>(false);
  readonly showHistory = signal<boolean>(false);
  readonly hasExtractedBefore = signal<boolean>(false);
  readonly isLoadingState = signal<boolean>(true);
  readonly hasYoutubeApiKey = signal<boolean>(false);

  // Computed signals
  readonly isSupported = computed(() => this.platformInfo()?.isSupported ?? false);
  readonly canExtract = computed(() => this.isSupported() && !this.isExtracting() && !this.isAnalyzing() && this.hasYoutubeApiKey());
  readonly platformStatusIcon = computed(() => this.isSupported() ? 'check_circle' : 'warning');
  readonly platformStatusColor = computed(() => this.isSupported() ? 'primary' : 'warn');
  readonly platformStatusText = computed(() => {
    const info = this.platformInfo();
    if (!info) return this.languageService.getCurrentLanguage() ? '' : 'Detecting...';
    // Texto será traduzido no template via chaves i18n
    if (!info.isVideo) return '';
    if (!info.isSupported) return '';
    return info.platform?.toUpperCase() || '';
  });

  // Computed: Deve mostrar mensagem de boas-vindas?
  readonly shouldShowWelcome = computed(() => {
    return !this.isLoadingState()
      && !this.isExtracting()
      && !this.showResults()
      && !this.showHistory()
      && !this.syncStatus()
      && this.isSupported();
  });

  // Computed: filtered comments (only main comments, not replies)
  readonly previewComments = computed(() => {
    const extraction = this.currentExtraction();
    if (!extraction) return [];
    return extraction.comments
      .filter(c => !c.isReply)
      .slice(0, 10);
  });

  // Theme service for toggle
  readonly themeService = inject(ThemeService);

  // Firebase Auth service
  readonly firebaseAuth = inject(FirebaseAuthService);

  // Auth state signals
  readonly isFullyAuthenticated = this.firebaseAuth.isFullyAuthenticated;
  readonly currentUser = this.firebaseAuth.currentUser;
  readonly isAuthLoading = this.firebaseAuth.isLoading;
  readonly isSigningIn = signal<boolean>(false);

  constructor(
    private chromeMessageService: ChromeMessageService,
    private languageService: LanguageService,
    private translate: TranslateService
  ) {
    // Define idioma padrão imediatamente para evitar chaves de tradução cruas
    this.translate.setDefaultLang('en');
    this.translate.use('en');
  }

  /**
   * Cycle through theme options (system -> light -> dark -> system)
   */
  onCycleTheme(): void {
    this.themeService.cycleTheme();
  }

  ngOnInit(): void {
    // Inicializa o idioma antes de carregar o estado
    this.languageService.initializeLanguage().then(() => {
      console.log('[AppComponent] Language initialized');
    }).catch(error => {
      console.error('[AppComponent] Error initializing language:', error);
    });

    // Pequeno delay para garantir que o popup está completamente carregado
    setTimeout(() => {
      this.loadInitialState();
      this.setupProgressListener();
      this.loadExtractionMode();
      this.setupStorageListener();
      this.checkExtractionHistory();
      this.autoScrollToComments();
      this.setupAnalyzingListener();
      this.checkYoutubeApiKey();
    }, 100);
  }

  /**
   * Verifica se a API key do YouTube está configurada
   */
  private checkYoutubeApiKey(): void {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(['youtube_api_settings'], (result) => {
        const settings = result['youtube_api_settings'] as { encryptedApiKey?: string } | undefined;
        const hasKey = !!(settings && settings.encryptedApiKey);
        this.hasYoutubeApiKey.set(hasKey);
        console.log('[AppComponent] YouTube API key configured:', hasKey);
      });
    } else {
      // Fallback para desenvolvimento local
      this.hasYoutubeApiKey.set(false);
    }
  }

  /**
   * Configura listener para estado de analise AI
   */
  private setupAnalyzingListener(): void {
    this.chromeMessageService.isAnalyzing$.subscribe({
      next: (isAnalyzing) => {
        this.isAnalyzing.set(isAnalyzing);
        console.log('[AppComponent] AI Analysis state:', isAnalyzing);
      }
    });
  }

  /**
   * Verifica se o usuário já realizou alguma extração antes
   */
  private checkExtractionHistory(): void {
    this.chromeMessageService.getExtractionHistory().subscribe({
      next: (history) => {
        this.hasExtractedBefore.set(history.length > 0);
      },
      error: () => {
        this.hasExtractedBefore.set(false);
      }
    });
  }

  /**
   * Auto-scroll para a seção de comentários ao abrir popup
   * Isso garante que os comentários sejam carregados para análise
   */
  private autoScrollToComments(): void {
    // Aguarda um pouco para garantir que a página está pronta
    setTimeout(() => {
      this.chromeMessageService.scrollToComments().subscribe({
        next: (scrolled) => {
          if (scrolled) {
            console.log('[AppComponent] Auto-scrolled to comments section');
          }
        },
        error: (error) => {
          console.debug('[AppComponent] Could not auto-scroll:', error);
        }
      });
    }, 500);
  }

  /**
   * Carrega estado inicial
   */
  private async loadInitialState(): Promise<void> {
    try {
      // Obtém tab atual
      await this.chromeMessageService.getCurrentTab();

      // Aguarda um pouco para garantir que a página está pronta
      await new Promise(resolve => setTimeout(resolve, 200));

      // Carrega informações da página
      this.chromeMessageService.getPageInfo().subscribe({
        next: (info) => {
          this.platformInfo.set(info);
          if (info.isSupported) {
            this.checkSyncStatus();
            this.loadStorageInfo();
            this.checkActiveExtraction();
          } else {
            // Se não é suportado, marca loading como completo
            this.isLoadingState.set(false);
          }
        },
        error: (error) => {
          console.error('[AppComponent] Failed to load page info:', error);
          // Tenta novamente após 500ms
            setTimeout(() => {
              this.chromeMessageService.getPageInfo().subscribe({
                next: (info) => {
                  this.platformInfo.set(info);
                  if (info.isSupported) {
                    this.checkSyncStatus();
                    this.loadStorageInfo();
                  } else {
                    this.isLoadingState.set(false);
                  }
                },
                error: (retryError) => {
                  console.error('[AppComponent] Retry failed:', retryError);
                  // Set dummy platform info to trigger fallback UI for unsupported pages
                  this.platformInfo.set({
                    url: '',
                    title: '',
                    isVideo: false,
                    platform: null,
                    isSupported: false
                  });
                  this.isLoadingState.set(false);
                }
              });
            }, 500);
        }
      });
    } catch (error) {
      console.error('[AppComponent] Initialization failed:', error);
      // Set dummy platform info to trigger fallback UI
      this.platformInfo.set({
        url: '',
        title: '',
        isVideo: false,
        platform: null,
        isSupported: false
      });
      this.isLoadingState.set(false);
    }
  }

  /**
   * Configura listener para atualizações de progresso
   */
  private setupProgressListener(): void {
    this.chromeMessageService.progress$.subscribe({
      next: (update) => {
        // Traduz a mensagem de progresso se for uma chave de tradução
        const translatedMessage = this.translateProgressMessage(update.message, update.params);
        this.progressMessage.set(translatedMessage);
        this.progressValue.set(update.progress * 100);
      }
    });
  }

  /**
   * Traduz mensagens de progresso (suporta chaves de tradução diretas)
   */
  private translateProgressMessage(message: string, params?: any): string {
    // Se a mensagem é uma chave de tradução (começa com progress., errors., etc.)
    if (message.includes('.')) {
      return this.translate.instant(message, params);
    }

    // Detecta padrões dinâmicos comuns (para retrocompatibilidade)
    if (message.includes('Carregando') && message.includes('comentários')) {
      const match = message.match(/(\d+)/g);
      if (match && match.length >= 2) {
        return this.translate.instant('progress.loading_comments_count', { current: match[0], total: match[1] });
      } else if (match && match.length === 1) {
        return this.translate.instant('progress.loading_comments_single', { count: match[0] });
      }
      return this.translate.instant('progress.loading_comments');
    }

    if (message.includes('Expandindo respostas') && message.includes('/')) {
      const match = message.match(/(\d+)\/(\d+)/);
      if (match) {
        return this.translate.instant('progress.expanding_replies_count', { current: match[1], total: match[2] });
      }
    }

    if (message.includes('Extraindo comentários') && message.includes('/')) {
      const match = message.match(/(\d+)\/(\d+)/);
      if (match) {
        return this.translate.instant('progress.extracting_comments_count', { current: match[1], total: match[2] });
      }
    }

    if (message.startsWith('Erro:')) {
      return this.translate.instant('errors.extraction', { message: message.replace('Erro: ', '') });
    }

    if (message.includes('Plataforma detectada:')) {
      const platform = message.replace('Plataforma detectada: ', '');
      return this.translate.instant('progress.platform_detected', { platform });
    }

    // Se não encontrou mapeamento, retorna a mensagem original
    return message;
  }

  /**
   * Carrega modo de extração salvo
   */
  private loadExtractionMode(): void {
    this.chromeMessageService.getExtractionMode().subscribe({
      next: (mode) => {
        this.selectedMode.set(mode);
        console.log('[AppComponent] Loaded extraction mode:', mode);
      },
      error: (error) => {
        console.error('[AppComponent] Failed to load extraction mode:', error);
      }
    });
  }

  /**
   * Configura listener para mudanças no storage
   */
  private setupStorageListener(): void {
    this.chromeMessageService.watchStorageChanges().subscribe({
      next: (changes) => {
        if (changes.extractionMode) {
          const newMode = changes.extractionMode.newValue;
          this.selectedMode.set(newMode);
          console.log('[AppComponent] Extraction mode changed to:', newMode);
        }

        // Listen for persistence state changes (e.g. from background/content)
        if (changes['seryon_current_extraction_state']) {
          const newState = changes['seryon_current_extraction_state'].newValue as ExtractionState;
          if (newState && newState.isExtracting) {
            this.restoreExtractionState(newState);
          } else if (this.isExtracting() && newState && !newState.isExtracting) {
            // If we are showing extracting UI but state says it finished/stopped,
            // we rely on the message listener for success/error handling,
            // but as a fallback we can stop the spinner if no message comes.
            // However, usually 'extraction_progress' messages are faster/more detailed.
          }
        }
      }
    });
  }

  /**
   * Verifica se há uma extração em andamento salva no storage
   */
  private checkActiveExtraction(): void {
    this.chromeMessageService.getExtractionState().subscribe({
      next: (state) => {
        if (state && state.isExtracting) {
          // Check for stale state (> 30 min)
          const now = Date.now();
          if (now - state.timestamp < 30 * 60 * 1000) {
            console.log('[AppComponent] Restoring active extraction state');
            this.restoreExtractionState(state);
          } else {
            console.log('[AppComponent] Found stale extraction state, ignoring');
          }
        }
      },
      error: (err) => console.error('[AppComponent] Failed to check active extraction:', err)
    });
  }

  /**
   * Restaura o estado da UI para refletir uma extração em andamento
   */
  private restoreExtractionState(state: ExtractionState): void {
    this.isExtracting.set(true);
    this.showResults.set(false);
    this.errorMessage.set('');

    // Restore progress
    const translatedMessage = this.translateProgressMessage(state.message);
    this.progressMessage.set(translatedMessage);
    this.progressValue.set(state.progress * 100);
  }

  /**
   * Abre a página de configurações (options page)
   */
  openOptionsPage(): void {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      console.error('[AppComponent] chrome.runtime.openOptionsPage not available');
    }
  }

  /**
   * Inicia login com Google
   */
  async onSignInWithGoogle(): Promise<void> {
    if (this.isSigningIn()) return;

    this.isSigningIn.set(true);
    try {
      const result = await this.firebaseAuth.signInWithGoogle();
      if (!result.success && result.error && result.error !== 'Sign-in cancelled') {
        this.showError(this.translate.instant('auth.error.sign_in_failed'));
      }
    } catch (error) {
      console.error('[AppComponent] Sign-in failed:', error);
      this.showError(this.translate.instant('auth.error.sign_in_failed'));
    } finally {
      this.isSigningIn.set(false);
    }
  }

  /**
   * Verifica status de sincronização
   */
  private checkSyncStatus(): void {
    this.chromeMessageService.checkSyncStatus().subscribe({
      next: (status) => {
        // Só define syncStatus se houver uma extração anterior (isSynced = true)
        if (status && status.isSynced) {
          this.syncStatus.set(status);
        }
        // Marca que o loading terminou
        this.isLoadingState.set(false);
      },
      error: (error) => {
        console.debug('[AppComponent] Sync status check failed:', error);
        // Mesmo com erro, marca loading como completo
        this.isLoadingState.set(false);
      }
    });
  }

  /**
   * Carrega informações de armazenamento
   */
  private loadStorageInfo(): void {
    this.chromeMessageService.getStorageInfo().subscribe({
      next: (info) => {
        this.storageInfo.set(info);
      },
      error: (error) => {
        console.debug('[AppComponent] Storage info load failed:', error);
      }
    });
  }

  /**
   * Inicia extração de comentários
   */
  onExtractComments(): void {
    if (!this.canExtract()) return;

    this.isExtracting.set(true);
    this.errorMessage.set('');
    this.showResults.set(false);
    this.progressMessage.set(this.translate.instant('progress.starting'));
    this.progressValue.set(5);

    // Marca que o usuário realizou pelo menos uma extração
    this.hasExtractedBefore.set(true);

    const mode = this.selectedMode();

    this.chromeMessageService.extractComments(mode).subscribe({
      next: (result) => {
        this.currentExtraction.set(result);
        this.progressMessage.set(this.translate.instant('progress.completed'));
        this.progressValue.set(100);

        setTimeout(() => {
          this.isExtracting.set(false);
          this.showResults.set(true);
        }, 500);
      },
      error: (error) => {
        console.error('[AppComponent] Extraction failed:', error);
        this.showError(this.translate.instant('errors.extraction', { message: error.message }));
        this.isExtracting.set(false);
      }
    });
  }

  /**
   * Visualiza dados salvos
   */
  onViewSavedData(): void {
    const status = this.syncStatus();
    if (status && status.latestExtraction) {
      this.currentExtraction.set(status.latestExtraction);
      this.showResults.set(true);
      this.syncStatus.set(null); // Esconde status card
    }
  }

  /**
   * Re-sincroniza vídeo atual
   */
  onResync(): void {
    this.syncStatus.set(null);
    this.onExtractComments();
  }

  /**
   * Abre histórico
   */
  onViewHistory(): void {
    this.chromeMessageService.getExtractionHistory().subscribe({
      next: (history) => {
        this.extractionHistory.set(history);
        this.showResults.set(false);
        this.showHistory.set(true);
      },
      error: (error) => {
        console.error('[AppComponent] Failed to load history:', error);
        this.showError(this.translate.instant('errors.history_load'));
      }
    });
  }

  /**
   * Volta para resultados
   */
  onBackToResults(): void {
    this.showHistory.set(false);
    if (this.currentExtraction()) {
      this.showResults.set(true);
    }
  }

  /**
   * Seleciona extração do histórico
   */
  onSelectHistoryItem(extraction: ExtractionResult): void {
    this.currentExtraction.set(extraction);
    this.showHistory.set(false);
    this.showResults.set(true);
  }

  /**
   * Exporta extração atual como JSON
   */
  onExportJson(): void {
    const extraction = this.currentExtraction();
    if (!extraction) return;

    this.exportExtractionToJson(extraction);
  }

  /**
   * Exporta uma extração específica como JSON
   */
  onExportExtraction(extraction: ExtractionResult): void {
    this.exportExtractionToJson(extraction);
  }

  /**
   * Abre vídeo do YouTube em nova aba
   */
  onOpenVideo(videoId: string): void {
    if (!videoId) {
      window.open('https://www.youtube.com', '_blank');
      return;
    }
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    window.open(url, '_blank');
  }

  /**
   * Helper privado para exportar extração como JSON
   */
  private exportExtractionToJson(extraction: ExtractionResult): void {
    const dataStr = JSON.stringify(extraction, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    link.download = `seryon-comments-${extraction.metadata.videoId}-${timestamp}.json`;

    link.click();
    URL.revokeObjectURL(url);
  }

  /**
   * Limpa histórico
   */
  onClearHistory(): void {
    const confirmMessage = this.translate.instant('history.confirm_clear');
    if (!confirm(confirmMessage)) {
      return;
    }

    this.chromeMessageService.clearHistory().subscribe({
      next: () => {
        this.extractionHistory.set([]);
        this.loadStorageInfo();
      },
      error: (error) => {
        console.error('[AppComponent] Failed to clear history:', error);
        this.showError(this.translate.instant('errors.history_clear'));
      }
    });
  }

  /**
   * Mostra mensagem de erro
   * Traduz a mensagem se for uma chave de tradução
   */
  private showError(message: string): void {
    // Se a mensagem parece ser uma chave de tradução, traduz
    const translatedMessage = message.startsWith('errors.') || message.startsWith('progress.')
      ? this.translate.instant(message)
      : message;
    this.errorMessage.set(translatedMessage);
    setTimeout(() => this.errorMessage.set(''), 5000);
  }

  /**
   * Obtém texto de status da plataforma traduzido
   */
  getPlatformStatusText(): string {
    const info = this.platformInfo();
    if (!info) return 'fallback.detecting';
    if (!info.isVideo) return 'fallback.not_video'; // Valid YouTube but not watching a video
    if (!info.isSupported) return 'fallback.not_supported'; // Not YouTube or supported platform
    return 'platform.detected';
  }

  /**
   * Formata número com separador de milhares
   */
  formatNumber(num: number): string {
    return num.toLocaleString('pt-BR');
  }

  /**
   * Escapa HTML para prevenir XSS
   */
  escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Traduz mensagem de sync status (suporta string ou objeto de tradução)
   */
  translateSyncMessage(message: string | TranslationMessage): string {
    if (!message) return '';

    // Se é uma string simples, retorna direto
    if (typeof message === 'string') {
      return message;
    }

    // Se é um objeto de tradução
    if (message.key) {
      // Se tem lista de razões, traduz cada uma e junta
      if (message.hasReasons && message.reasonsList && message.reasonsList.length > 0) {
        const translatedReasons = message.reasonsList.map(reason =>
          this.translate.instant(reason.key, reason.params)
        ).join(', ');
        return this.translate.instant(message.key, { ...message.params, reasons: translatedReasons });
      }

      // Traduz normalmente
      return this.translate.instant(message.key, message.params);
    }

    return '';
  }
}
