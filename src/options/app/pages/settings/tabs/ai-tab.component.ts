/**
 * AI Tab Component - Seryon Options Page
 * Tab de configuracoes do Gemini AI com criptografia de chave API
 */

import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslateModule } from '@ngx-translate/core';
import { GeminiModel, SettingsService } from '../../../services/settings.service';
import { FirebaseAuthService } from '../../../services/firebase-auth.service';

// Importa o servico de criptografia (sera carregado dinamicamente)
declare const chrome: any;

@Component({
  selector: 'app-ai-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslateModule
  ],
  templateUrl: './ai-tab.component.html',
  styleUrls: ['./ai-tab.component.scss']
})
export class AiTabComponent {
  private readonly settingsService = inject(SettingsService);
  readonly firebaseAuth = inject(FirebaseAuthService);

  // Modelos disponiveis
  readonly models: { value: GeminiModel; label: string }[] = [
    { value: 'gemini-3-pro', label: 'settings.model_gemini3_pro' },
    { value: 'gemini-2.5-flash', label: 'settings.model_flash' },
    { value: 'gemini-2.0-flash', label: 'settings.model_pro' }
  ];

  // Form group
  readonly formGroup = new FormGroup({
    apiKey: new FormControl<string>('', { nonNullable: true }),
    model: new FormControl<GeminiModel>('gemini-3-pro', { nonNullable: true }),
    privacyConsent: new FormControl<boolean>(false, { nonNullable: true }),
    enabled: new FormControl<boolean>(false, { nonNullable: true }),
    peaceMode: new FormControl<boolean>(false, { nonNullable: true }),
    notificationSoundEnabled: new FormControl<boolean>(true, { nonNullable: true })
  });

  // Signal reativo para os valores do form
  private readonly formValues = toSignal(this.formGroup.valueChanges, { initialValue: this.formGroup.value });

  // Estados da UI
  readonly showApiKey = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly isTesting = signal<boolean>(false);
  readonly isRemoving = signal<boolean>(false);
  readonly statusMessage = signal<string>('');
  readonly statusType = signal<'success' | 'error' | 'info'>('info');

  // Firebase Auth states (exposed from service)
  readonly isAuthLoading = this.firebaseAuth.isLoading;
  readonly authError = this.firebaseAuth.error;
  readonly isFullyAuthenticated = this.firebaseAuth.isFullyAuthenticated;
  readonly currentUser = this.firebaseAuth.currentUser;

  // UI states for auth actions
  readonly isSigningIn = signal<boolean>(false);
  readonly isSigningOut = signal<boolean>(false);
  readonly authStatusMessage = signal<string>('');
  readonly authStatusType = signal<'success' | 'error' | 'info'>('info');

  // Computed: verifica se ja tem uma chave configurada
  readonly hasExistingKey = computed(() => {
    return this.settingsService.settings().gemini.encryptedApiKey !== null;
  });

  // Computed: ha mudancas nao salvas?
  readonly hasUnsavedChanges = computed(() => {
    const formValue = this.formValues();
    const savedSettings = this.settingsService.settings().gemini;

    // Se tem chave existente, so considera mudanca no modelo, consent, peaceMode e notificationSound
    if (this.hasExistingKey()) {
      return formValue.model !== savedSettings.model ||
             formValue.privacyConsent !== savedSettings.privacyConsent ||
             formValue.enabled !== savedSettings.enabled ||
             formValue.peaceMode !== savedSettings.peaceMode ||
             formValue.notificationSoundEnabled !== savedSettings.notificationSoundEnabled;
    }

    // Se nao tem chave, considera mudanca se digitou uma nova
    return (formValue.apiKey?.length ?? 0) > 0 ||
           formValue.model !== savedSettings.model ||
           formValue.privacyConsent !== savedSettings.privacyConsent;
  });

  // Computed: pode salvar?
  readonly canSave = computed(() => {
    const formValue = this.formValues();

    // Se ja tem chave existente, pode salvar configuracoes
    if (this.hasExistingKey()) {
      return this.hasUnsavedChanges() && formValue.privacyConsent;
    }

    // Se nao tem chave, precisa de uma nova e consentimento
    return (formValue.apiKey?.length ?? 0) > 10 && formValue.privacyConsent;
  });

  constructor() {
    // Sincroniza form com configuracoes carregadas
    effect(() => {
      const settings = this.settingsService.settings().gemini;

      this.formGroup.patchValue({
        model: settings.model,
        privacyConsent: settings.privacyConsent,
        enabled: settings.enabled,
        peaceMode: settings.peaceMode ?? false,
        notificationSoundEnabled: settings.notificationSoundEnabled ?? true,
        apiKey: '' // Nunca preenche a chave por seguranca
      }, { emitEvent: false });
    });
  }

  /**
   * Inicia login com Google via Firebase
   */
  async signInWithGoogle(): Promise<void> {
    if (this.isSigningIn()) return;

    this.isSigningIn.set(true);
    this.authStatusMessage.set('');

    try {
      const result = await this.firebaseAuth.signInWithGoogle();

      if (result.success) {
        this.showAuthStatus('auth.sign_in_success', 'success');
      } else if (result.error && result.error !== 'Sign-in cancelled') {
        this.showAuthStatus('auth.error.sign_in_failed', 'error');
      }
    } catch (error: any) {
      console.error('[AiTab] Google sign-in failed:', error);
      this.showAuthStatus('auth.error.sign_in_failed', 'error');
    } finally {
      this.isSigningIn.set(false);
    }
  }

  /**
   * Faz logout do Firebase
   */
  async signOut(): Promise<void> {
    if (this.isSigningOut()) return;

    this.isSigningOut.set(true);

    try {
      const result = await this.firebaseAuth.signOut();

      if (result.success) {
        this.showAuthStatus('auth.sign_out_success', 'success');
      } else {
        this.showAuthStatus('auth.error.sign_out_failed', 'error');
      }
    } catch (error) {
      console.error('[AiTab] Sign-out failed:', error);
      this.showAuthStatus('auth.error.sign_out_failed', 'error');
    } finally {
      this.isSigningOut.set(false);
    }
  }

  /**
   * Exibe mensagem de status de autenticacao
   */
  private showAuthStatus(message: string, type: 'success' | 'error' | 'info'): void {
    this.authStatusMessage.set(message);
    this.authStatusType.set(type);

    if (type !== 'error') {
      setTimeout(() => {
        if (this.authStatusMessage() === message) {
          this.authStatusMessage.set('');
        }
      }, 5000);
    }
  }

  /**
   * Toggle visibilidade da chave API
   */
  toggleApiKeyVisibility(): void {
    this.showApiKey.update(v => !v);
  }

  /**
   * Testa a conexao com a API do Gemini
   */
  async testConnection(): Promise<void> {
    const apiKey = this.formGroup.value.apiKey;
    if (!apiKey || apiKey.length < 10) {
      this.showStatus('settings.api_key_required', 'error');
      return;
    }

    this.isTesting.set(true);
    this.showStatus('settings.testing', 'info');

    try {
      // Testa a chave fazendo uma chamada simples a API
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
        { method: 'GET' }
      );

      if (response.ok) {
        this.showStatus('settings.test_success', 'success');
      } else {
        const error = await response.json();
        console.error('[AiTab] API test failed:', error);
        this.showStatus('settings.test_failed', 'error');
      }
    } catch (error) {
      console.error('[AiTab] Connection test failed:', error);
      this.showStatus('settings.test_failed', 'error');
    } finally {
      this.isTesting.set(false);
    }
  }

  /**
   * Salva as configuracoes com criptografia da chave API
   */
  async onSave(): Promise<void> {
    if (!this.canSave() || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    try {
      const formValue = this.formGroup.value;
      let encryptedApiKey = this.settingsService.settings().gemini.encryptedApiKey;

      // Se tem nova chave, criptografa
      if (formValue.apiKey && formValue.apiKey.length > 0) {
        encryptedApiKey = await this.encryptApiKey(formValue.apiKey);
      }

      await this.settingsService.saveSettings({
        gemini: {
          encryptedApiKey,
          model: formValue.model ?? 'gemini-3-pro',
          privacyConsent: formValue.privacyConsent ?? false,
          enabled: formValue.enabled ?? false,
          peaceMode: formValue.peaceMode ?? false,
          notificationSoundEnabled: formValue.notificationSoundEnabled ?? true,
          lastValidated: encryptedApiKey ? new Date().toISOString() : null
        }
      });

      // Limpa o campo de chave apos salvar
      this.formGroup.patchValue({ apiKey: '' }, { emitEvent: false });
      this.showStatus('settings.key_saved', 'success');

      console.log('[AiTab] Settings saved successfully');
    } catch (error) {
      console.error('[AiTab] Failed to save settings:', error);
      this.showStatus('settings.save_error', 'error');
    } finally {
      this.isSaving.set(false);
    }
  }

  /**
   * Remove a chave API
   */
  async onRemoveKey(): Promise<void> {
    if (this.isRemoving()) {
      return;
    }

    this.isRemoving.set(true);

    try {
      await this.settingsService.removeApiKey();
      this.formGroup.patchValue({ apiKey: '', enabled: false }, { emitEvent: false });
      this.showStatus('settings.key_removed', 'success');

      console.log('[AiTab] API key removed');
    } catch (error) {
      console.error('[AiTab] Failed to remove API key:', error);
      this.showStatus('settings.save_error', 'error');
    } finally {
      this.isRemoving.set(false);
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
          salt: encoder.encode('seryon-crypto-salt-v1'),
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
      console.error('[AiTab] Encryption failed:', error);
      throw new Error('Failed to encrypt API key');
    }
  }

  /**
   * Exibe mensagem de status temporaria
   */
  private showStatus(message: string, type: 'success' | 'error' | 'info'): void {
    this.statusMessage.set(message);
    this.statusType.set(type);

    // Limpa apos 5 segundos para success/info
    if (type !== 'error') {
      setTimeout(() => {
        if (this.statusMessage() === message) {
          this.statusMessage.set('');
        }
      }, 5000);
    }
  }
}
