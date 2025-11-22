/**
 * Options Page Component - Seryon Chrome Extension
 * Componente da página de configurações com seleção de modo de extração
 */

import {CommonModule} from '@angular/common';
import {Component, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MatButtonModule} from '@angular/material/button';
import {MatCardModule} from '@angular/material/card';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatRadioModule} from '@angular/material/radio';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {LANGUAGE_NAMES, SUPPORTED_LANGUAGES, SupportedLanguage} from '../../shared/i18n/i18n.config';
import {LanguageService} from '../../shared/i18n/language.service';
import {RtlDirective} from '../../shared/i18n/rtl.directive';

interface ExtensionSettings {
  extractionMode: 'incremental' | 'bulk';
  scrollDelay: number;
}

const DEFAULT_SETTINGS: ExtensionSettings = {
  extractionMode: 'incremental',
  scrollDelay: 2000
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatRadioModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    TranslateModule,
    RtlDirective
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  readonly settings = signal<ExtensionSettings>(DEFAULT_SETTINGS);
  readonly isSaving = signal<boolean>(false);
  readonly saveMessage = signal<string>('');
  readonly currentLanguage = signal<SupportedLanguage>('en');

  // Lista de idiomas suportados
  readonly languages: readonly SupportedLanguage[] = SUPPORTED_LANGUAGES;

  constructor(
    private languageService: LanguageService,
    private translate: TranslateService
  ) {
    // Define idioma padrão imediatamente
    this.translate.setDefaultLang('en');
    this.translate.use('en');
  }

  ngOnInit(): void {
    // Inicializa idioma
    this.languageService.initializeLanguage().then(() => {
      this.currentLanguage.set(this.languageService.getCurrentLanguage());
      console.log('[Options] Language initialized:', this.currentLanguage());
    }).catch(error => {
      console.error('[Options] Error initializing language:', error);
    });

    // Observa mudanças de idioma
    this.languageService.currentLanguage$.subscribe(lang => {
      this.currentLanguage.set(lang);
    });

    this.loadSettings();
  }

  /**
   * Carrega configurações do chrome.storage
   */
  private async loadSettings(): Promise<void> {
    try {
      const result = await chrome.storage.sync.get(['extractionMode', 'scrollDelay']);

      this.settings.set({
        extractionMode: result['extractionMode'] || DEFAULT_SETTINGS.extractionMode,
        scrollDelay: result['scrollDelay'] || DEFAULT_SETTINGS.scrollDelay
      });

      console.log('[Options] Loaded settings:', result);
    } catch (error) {
      console.error('[Options] Failed to load settings:', error);
    }
  }

  /**
   * Salva configurações no chrome.storage
   */
  async saveSettings(): Promise<void> {
    this.isSaving.set(true);
    this.saveMessage.set('');

    try {
      const currentSettings = this.settings();

      await chrome.storage.sync.set({
        extractionMode: currentSettings.extractionMode,
        scrollDelay: currentSettings.scrollDelay
      });

      // Define a chave de tradução para ser traduzida no template
      this.saveMessage.set('settings.save_success');
      console.log('[Options] Saved settings:', currentSettings);

      // Limpa mensagem após 3 segundos
      setTimeout(() => this.saveMessage.set(''), 3000);
    } catch (error) {
      console.error('[Options] Failed to save settings:', error);
      this.saveMessage.set('settings.save_error');
    } finally {
      this.isSaving.set(false);
    }
  }

  /**
   * Atualiza modo de extração
   */
  onModeChange(mode: 'incremental' | 'bulk'): void {
    this.settings.update(s => ({ ...s, extractionMode: mode }));
  }

  /**
   * Atualiza delay de scroll
   */
  onDelayChange(delay: number): void {
    this.settings.update(s => ({ ...s, scrollDelay: delay }));
  }

  /**
   * Reseta para configurações padrão
   */
  resetToDefaults(): void {
    this.settings.set(DEFAULT_SETTINGS);
    this.saveMessage.set('settings.restore_message');
  }

  /**
   * Obtém o nome de exibição de um idioma
   */
  getLanguageName(lang: SupportedLanguage): string {
    return LANGUAGE_NAMES[lang];
  }

  /**
   * Callback quando idioma muda
   */
  async onLanguageChange(lang: string): Promise<void> {
    const supportedLang = lang as SupportedLanguage;
    try {
      await this.languageService.changeLanguage(supportedLang);
      console.log('[Options] Language changed to:', supportedLang);
    } catch (error) {
      console.error('[Options] Error changing language:', error);
    }
  }
}
