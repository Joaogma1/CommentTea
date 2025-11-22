/**
 * Options Page Component - Seryon Chrome Extension
 * Componente da página de configurações com seleção de modo de extração
 */

import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatRadioModule } from '@angular/material/radio';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';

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
    MatFormFieldModule
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  readonly settings = signal<ExtensionSettings>(DEFAULT_SETTINGS);
  readonly isSaving = signal<boolean>(false);
  readonly saveMessage = signal<string>('');

  ngOnInit(): void {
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

      this.saveMessage.set('✓ Configurações salvas com sucesso!');
      console.log('[Options] Saved settings:', currentSettings);

      // Limpa mensagem após 3 segundos
      setTimeout(() => this.saveMessage.set(''), 3000);
    } catch (error) {
      console.error('[Options] Failed to save settings:', error);
      this.saveMessage.set('✗ Erro ao salvar configurações');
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
    this.saveMessage.set('Configurações resetadas. Clique em "Salvar" para confirmar.');
  }
}
