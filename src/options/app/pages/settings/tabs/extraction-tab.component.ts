/**
 * Extraction Tab Component - Seryon Options Page
 * Tab de configurações de extração de comentários
 */

import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslateModule } from '@ngx-translate/core';
import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES, SupportedLanguage } from '../../../../../shared/i18n/i18n.config';
import { LanguageService } from '../../../../../shared/i18n/language.service';
import { ExtractionMethod, SeryonSettings, SettingsService } from '../../../services/settings.service';

// Chrome types
declare const chrome: any;

@Component({
  selector: 'app-extraction-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslateModule
  ],
  templateUrl: './extraction-tab.component.html',
  styleUrls: ['./extraction-tab.component.scss']
})
export class ExtractionTabComponent implements OnInit {
  // Referências aos serviços via inject()
  private readonly settingsServiceInject = inject(SettingsService);
  private readonly languageServiceInject = inject(LanguageService);

  readonly settingsService = this.settingsServiceInject;
  readonly languageService = this.languageServiceInject;

  // Listas para os selects - usando spread para criar array mutável para o mat-select
  readonly languages: SupportedLanguage[] = [...SUPPORTED_LANGUAGES];

  // Form group para os inputs
  readonly formGroup = new FormGroup({
    language: new FormControl<SupportedLanguage>('en', { nonNullable: true }),
    youtubeApiKey: new FormControl<string>('', { nonNullable: true })
  });

  // YouTube API states
  readonly showYoutubeApiKey = signal<boolean>(false);
  readonly isTestingYoutubeApi = signal<boolean>(false);
  readonly youtubeApiStatus = signal<string>('');
  readonly youtubeApiStatusType = signal<'success' | 'error' | 'info'>('info');

  // Computed: verifica se ja tem uma chave YouTube API configurada
  readonly hasYoutubeApiKey = computed(() => {
    return this.settingsService.settings().youtubeApi.encryptedApiKey !== null;
  });

  // Signal reativo para os valores do form
  private readonly formValues = toSignal(this.formGroup.valueChanges, { initialValue: this.formGroup.value });

  // Status de salvamento
  readonly isSaving = signal<boolean>(false);
  readonly statusMessage = signal<string>('settings.status_saved');

  // Computed: há mudanças não salvas?
  readonly hasUnsavedChanges = computed(() => {
    const formValue = this.formValues();
    const savedSettings = this.settingsService.settings();

    // Check for language changes
    const hasLanguageChanges = formValue.language !== savedSettings.language;

    // Check for new YouTube API key entered
    const hasNewYoutubeApiKey = (formValue.youtubeApiKey?.length ?? 0) > 0;

    return hasLanguageChanges || hasNewYoutubeApiKey;
  });

  constructor() {
    // Effect para sincronizar o form quando as configurações são carregadas/alteradas externamente
    effect(() => {
      const settings = this.settingsService.settings();
      const currentValues = this.formGroup.getRawValue();

      // Only update if values are different to avoid loops
      if (currentValues.language !== settings.language) {
        this.formGroup.patchValue({
          language: settings.language,
          youtubeApiKey: '' // Never pre-fill API key for security
        }, { emitEvent: false }); // Avoid triggering valueChanges loop
      }
    });

    // Effect para atualizar status quando há mudanças
    effect(() => {
      if (this.hasUnsavedChanges()) {
        this.statusMessage.set('settings.status_unsaved');
      } else {
        this.statusMessage.set('settings.status_saved');
      }
    });
  }

  ngOnInit(): void {
    // Inicialização movida para o effect no constructor para lidar com carregamento assíncrono
  }

  /**
   * Obtém o nome de exibição de um idioma
   */
  getLanguageName(lang: SupportedLanguage): string {
    return LANGUAGE_NAMES[lang];
  }

  /**
   * Salva as configurações
   */
  async onSave(): Promise<void> {
    if (!this.hasUnsavedChanges() || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    try {
      const formValue = this.formGroup.value;

      // Build settings to save
      const settingsToSave: Partial<SeryonSettings> = {
        language: formValue.language as SupportedLanguage
      };

      // If there's a new YouTube API key, encrypt and save it
      if (formValue.youtubeApiKey && formValue.youtubeApiKey.length > 0) {
        const encryptedApiKey = await this.encryptApiKey(formValue.youtubeApiKey);
        settingsToSave.youtubeApi = {
          encryptedApiKey,
          lastValidated: new Date().toISOString()
        };
      }

      // Salva configurações
      await this.settingsService.saveSettings(settingsToSave);

      // Se o idioma mudou, aplica a mudança
      if (formValue.language !== this.languageService.getCurrentLanguage()) {
        await this.languageService.changeLanguage(formValue.language as SupportedLanguage);
      }

      // Clear the API key field after save
      this.formGroup.patchValue({ youtubeApiKey: '' }, { emitEvent: false });

      this.statusMessage.set('settings.status_saved');
      console.log('[ExtractionTab] Settings saved successfully');
    } catch (error) {
      console.error('[ExtractionTab] Failed to save settings:', error);
      this.statusMessage.set('settings.save_error');
      setTimeout(() => {
        if (this.hasUnsavedChanges()) {
          this.statusMessage.set('settings.status_unsaved');
        } else {
          this.statusMessage.set('settings.status_saved');
        }
      }, 3000);
    } finally {
      this.isSaving.set(false);
    }
  }

  /**
   * Toggle visibilidade da chave YouTube API
   */
  toggleYoutubeApiKeyVisibility(): void {
    this.showYoutubeApiKey.update(v => !v);
  }

  /**
   * Testa a conexão com a YouTube Data API
   */
  async testYoutubeApiConnection(): Promise<void> {
    const apiKey = this.formGroup.value.youtubeApiKey;
    if (!apiKey || apiKey.length < 10) {
      this.showYoutubeApiStatus('settings.youtube_api_key_required', 'error');
      return;
    }

    this.isTestingYoutubeApi.set(true);
    this.showYoutubeApiStatus('settings.testing', 'info');

    try {
      // Test the key with a simple API call
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${apiKey}`
      );

      if (response.ok) {
        this.showYoutubeApiStatus('settings.youtube_api_test_success', 'success');
      } else {
        const error = await response.json();
        console.error('[ExtractionTab] YouTube API test failed:', error);
        this.showYoutubeApiStatus('settings.youtube_api_test_failed', 'error');
      }
    } catch (error) {
      console.error('[ExtractionTab] YouTube API connection test failed:', error);
      this.showYoutubeApiStatus('settings.youtube_api_test_failed', 'error');
    } finally {
      this.isTestingYoutubeApi.set(false);
    }
  }

  /**
   * Remove a chave YouTube API
   */
  async removeYoutubeApiKey(): Promise<void> {
    try {
      await this.settingsService.removeYoutubeApiKey();
      this.formGroup.patchValue({
        youtubeApiKey: ''
      }, { emitEvent: false });
      this.showYoutubeApiStatus('settings.youtube_api_key_removed', 'success');
      console.log('[ExtractionTab] YouTube API key removed');
    } catch (error) {
      console.error('[ExtractionTab] Failed to remove YouTube API key:', error);
      this.showYoutubeApiStatus('settings.save_error', 'error');
    }
  }

  /**
   * Criptografa a chave API usando Web Crypto API
   * @param plainKey - Chave em texto plano
   * @returns Chave criptografada em base64
   */
  private async encryptApiKey(plainKey: string): Promise<string> {
    try {
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();

      // Deriva chave usando PBKDF2
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );

      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode('seryon-youtube-api-salt-v1'),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt']
      );

      // Gera IV aleatorio
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // Criptografa
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        derivedKey,
        encoder.encode(plainKey)
      );

      // Combina IV + ciphertext
      const combined = new Uint8Array(iv.length + ciphertext.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(ciphertext), iv.length);

      // Converte para base64
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('[ExtractionTab] Encryption failed:', error);
      throw new Error('Failed to encrypt API key');
    }
  }

  /**
   * Exibe mensagem de status para YouTube API
   */
  private showYoutubeApiStatus(message: string, type: 'success' | 'error' | 'info'): void {
    this.youtubeApiStatus.set(message);
    this.youtubeApiStatusType.set(type);

    // Limpa após 5 segundos para success/info
    if (type !== 'error') {
      setTimeout(() => {
        if (this.youtubeApiStatus() === message) {
          this.youtubeApiStatus.set('');
        }
      }, 5000);
    }
  }
}
