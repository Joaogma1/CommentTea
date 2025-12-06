/**
 * App Root Component - Seryon Options Page
 * Componente raiz que serve como container para o router
 */

import {Component, OnInit} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {LanguageService} from '../../shared/i18n/language.service';
import {RtlDirective} from '../../shared/i18n/rtl.directive';
import {ThemeService} from '../../shared/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RtlDirective
  ],
  template: `<div appRtlSupport><router-outlet /></div>`,
  styles: [`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
  `]
})
export class AppComponent implements OnInit {
  constructor(
    private languageService: LanguageService,
    private translate: TranslateService,
    private themeService: ThemeService  // Inject to ensure early initialization
  ) {
    // Define idioma padrão imediatamente
    this.translate.setDefaultLang('en');
    this.translate.use('en');
  }

  ngOnInit(): void {
    // Inicializa idioma
    this.languageService.initializeLanguage().then(() => {
      console.log('[Options] Language initialized:', this.languageService.getCurrentLanguage());
    }).catch(error => {
      console.error('[Options] Error initializing language:', error);
    });
  }
}
