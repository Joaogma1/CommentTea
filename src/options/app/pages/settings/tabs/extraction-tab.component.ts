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
import { MatSelectModule } from '@angular/material/select';
import { TranslateModule } from '@ngx-translate/core';
import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES, SupportedLanguage } from '../../../../../shared/i18n/i18n.config';
import { LanguageService } from '../../../../../shared/i18n/language.service';
import { SeryonSettings, SettingsService } from '../../../services/settings.service';

@Component({
  selector: 'app-extraction-tab',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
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

  // Listas para os selects
  readonly languages = SUPPORTED_LANGUAGES;
  readonly scrollDelayOptions = this.settingsServiceInject.getScrollDelayOptions();

  // Form group para os inputs
  readonly formGroup = new FormGroup({
    language: new FormControl<SupportedLanguage>('en', { nonNullable: true }),
    extractionMode: new FormControl<'incremental' | 'batch'>('incremental', { nonNullable: true }),
    scrollDelay: new FormControl<number>(1500, { nonNullable: true })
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

    return (
      formValue.language !== savedSettings.language ||
      formValue.extractionMode !== savedSettings.extractionMode ||
      formValue.scrollDelay !== savedSettings.scrollDelay
    );
  });

  constructor() {
    // Effect para sincronizar o form quando as configurações são carregadas/alteradas externamente
    effect(() => {
      const settings = this.settingsService.settings();
      this.formGroup.patchValue({
        language: settings.language,
        extractionMode: settings.extractionMode,
        scrollDelay: settings.scrollDelay
      }, { emitEvent: true }); // Garante que formValues seja atualizado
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
      const formValue = this.formGroup.value as SeryonSettings;

      // Salva configurações
      await this.settingsService.saveSettings(formValue);

      // Se o idioma mudou, aplica a mudança
      if (formValue.language !== this.languageService.getCurrentLanguage()) {
        await this.languageService.changeLanguage(formValue.language);
      }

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
}
