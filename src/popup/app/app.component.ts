/**
 * App Component - Seryon Chrome Extension Popup
 * Componente raiz da aplicação popup com Material Design
 */

import { CommonModule } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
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

import { ChromeMessageService } from './services/chrome-message.service';
import {
    ExtractionResult,
    PlatformInfo,
    StorageInfo,
    SyncStatus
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
  readonly errorMessage = signal<string>('');
  readonly progressMessage = signal<string>('');
  readonly progressValue = signal<number>(0);
  readonly selectedMode = signal<'incremental' | 'bulk'>('incremental');
  readonly showResults = signal<boolean>(false);
  readonly showHistory = signal<boolean>(false);
  readonly hasExtractedBefore = signal<boolean>(false);
  readonly isLoadingState = signal<boolean>(true);

  // Computed signals
  readonly isSupported = computed(() => this.platformInfo()?.isSupported ?? false);
  readonly canExtract = computed(() => this.isSupported() && !this.isExtracting());
  readonly platformStatusIcon = computed(() => this.isSupported() ? 'check_circle' : 'warning');
  readonly platformStatusColor = computed(() => this.isSupported() ? 'primary' : 'warn');
  readonly platformStatusText = computed(() => {
    const info = this.platformInfo();
    if (!info) return 'Detectando plataforma...';
    if (info.isSupported) return `${info.platform?.toUpperCase()} detectado`;
    if (!info.isVideo) return 'Navegue até um vídeo do YouTube';
    return 'Plataforma não suportada';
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

  constructor(private chromeMessageService: ChromeMessageService) {}

  ngOnInit(): void {
    // Pequeno delay para garantir que o popup está completamente carregado
    setTimeout(() => {
      this.loadInitialState();
      this.setupProgressListener();
      this.loadExtractionMode();
      this.setupStorageListener();
      this.checkExtractionHistory();
      this.autoScrollToComments();
    }, 100);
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
                this.showError('Erro ao conectar com a página. Recarregue a página do YouTube.');
                this.isLoadingState.set(false);
              }
            });
          }, 500);
        }
      });
    } catch (error) {
      console.error('[AppComponent] Initialization failed:', error);
      this.showError('Erro ao inicializar aplicação');
    }
  }

  /**
   * Configura listener para atualizações de progresso
   */
  private setupProgressListener(): void {
    this.chromeMessageService.progress$.subscribe({
      next: (update) => {
        this.progressMessage.set(update.message);
        this.progressValue.set(update.progress * 100);
      }
    });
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
      }
    });
  }

  /**
   * Callback quando modo de extração muda
   */
  onModeChange(mode: 'incremental' | 'bulk'): void {
    this.selectedMode.set(mode);

    // Salva no storage
    this.chromeMessageService.setExtractionMode(mode).subscribe({
      next: () => {
        console.log('[AppComponent] Saved extraction mode:', mode);
      },
      error: (error) => {
        console.error('[AppComponent] Failed to save extraction mode:', error);
      }
    });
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
    this.progressMessage.set('Iniciando extração...');
    this.progressValue.set(5);

    // Marca que o usuário realizou pelo menos uma extração
    this.hasExtractedBefore.set(true);

    const mode = this.selectedMode();

    this.chromeMessageService.extractComments(mode).subscribe({
      next: (result) => {
        this.currentExtraction.set(result);
        this.progressMessage.set('Extração concluída!');
        this.progressValue.set(100);

        setTimeout(() => {
          this.isExtracting.set(false);
          this.showResults.set(true);
        }, 500);
      },
      error: (error) => {
        console.error('[AppComponent] Extraction failed:', error);
        this.showError(`Erro na extração: ${error.message}`);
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
        this.showError('Erro ao carregar histórico');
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
    if (!confirm('Tem certeza que deseja limpar todo o histórico? Esta ação não pode ser desfeita.')) {
      return;
    }

    this.chromeMessageService.clearHistory().subscribe({
      next: () => {
        this.extractionHistory.set([]);
        this.loadStorageInfo();
      },
      error: (error) => {
        console.error('[AppComponent] Failed to clear history:', error);
        this.showError('Erro ao limpar histórico');
      }
    });
  }

  /**
   * Mostra mensagem de erro
   */
  private showError(message: string): void {
    this.errorMessage.set(message);
    setTimeout(() => this.errorMessage.set(''), 5000);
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
}
