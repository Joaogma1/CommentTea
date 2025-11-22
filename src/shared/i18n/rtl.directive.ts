/**
 * RTL Support Directive - Seryon Chrome Extension
 * Diretiva que gerencia automaticamente a direção do layout (LTR/RTL)
 */

import { Directive, ElementRef, OnDestroy, OnInit, Renderer2 } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { LanguageService } from './language.service';

/**
 * Diretiva standalone que aplica automaticamente dir="rtl" ou dir="ltr"
 * ao elemento host baseado no idioma atual
 *
 * Uso:
 * <div appRtlSupport>...</div>
 */
@Directive({
  selector: '[appRtlSupport]',
  standalone: true
})
export class RtlDirective implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  constructor(
    private elementRef: ElementRef,
    private renderer: Renderer2,
    private languageService: LanguageService
  ) {}

  ngOnInit(): void {
    // Aplica direção inicial
    this.updateDirection(this.languageService.isCurrentLanguageRTL());

    // Inscreve-se para mudanças de idioma
    this.languageService.isRTL$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(isRTL => {
      this.updateDirection(isRTL);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Atualiza a direção do layout do elemento
   *
   * @param isRTL - true para RTL, false para LTR
   */
  private updateDirection(isRTL: boolean): void {
    const direction = isRTL ? 'rtl' : 'ltr';
    this.renderer.setAttribute(this.elementRef.nativeElement, 'dir', direction);

    // Adiciona classe CSS auxiliar para estilização condicional
    if (isRTL) {
      this.renderer.addClass(this.elementRef.nativeElement, 'rtl-layout');
      this.renderer.removeClass(this.elementRef.nativeElement, 'ltr-layout');
    } else {
      this.renderer.addClass(this.elementRef.nativeElement, 'ltr-layout');
      this.renderer.removeClass(this.elementRef.nativeElement, 'rtl-layout');
    }

    console.log('[RtlDirective] Layout direction updated:', direction);
  }
}
