/**
 * I18n Configuration - Seryon Chrome Extension
 * Configuração de internacionalização para a extensão
 */

import { HttpClient } from '@angular/common/http';
import { TranslateLoader } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';

/**
 * Array de códigos de idiomas suportados
 */
export const SUPPORTED_LANGUAGES = [
  'en', // English
  'zh', // Mandarin Chinese (simplified)
  'hi', // Hindi
  'es', // Spanish
  'fr', // French
  'ar', // Arabic
  'bn', // Bengali
  'pt', // Portuguese
  'ru', // Russian
] as const;

/**
 * Tipo para os idiomas suportados
 */
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];

/**
 * Idioma padrão da aplicação
 */
export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/**
 * Mapa de nomes de exibição dos idiomas
 * Cada idioma é mostrado em seu próprio script/alfabeto
 */
export const LANGUAGE_NAMES: Record<SupportedLanguage, string> = {
  en: 'English',
  zh: '中文',
  hi: 'हिन्दी',
  es: 'Español',
  fr: 'Français',
  ar: 'العربية',
  bn: 'বাংলা',
  pt: 'Português',
  ru: 'Русский',
};

/**
 * Idiomas que utilizam direção RTL (Right-to-Left)
 */
export const RTL_LANGUAGES: SupportedLanguage[] = ['ar'];

/**
 * Factory para criar o TranslateHttpLoader
 * Carrega os arquivos de tradução de ./assets/i18n/
 * Usa caminho relativo para funcionar em Chrome extensions
 *
 * @param http - HttpClient do Angular
 * @returns TranslateLoader configurado
 */
export function HttpLoaderFactory(http: HttpClient): TranslateLoader {
  return new TranslateHttpLoader(http, './assets/i18n/', '.json') as unknown as TranslateLoader;
}

/**
 * Verifica se um idioma é suportado
 *
 * @param lang - Código do idioma
 * @returns true se o idioma é suportado
 */
export function isSupportedLanguage(lang: string): lang is SupportedLanguage {
  return SUPPORTED_LANGUAGES.includes(lang as SupportedLanguage);
}

/**
 * Verifica se um idioma usa direção RTL
 *
 * @param lang - Código do idioma
 * @returns true se o idioma é RTL
 */
export function isRTLLanguage(lang: SupportedLanguage): boolean {
  return RTL_LANGUAGES.includes(lang);
}
