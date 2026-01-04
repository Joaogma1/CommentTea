/**
 * YouTubeCaptionsService - Seryon Extension
 *
 * Servico para obter legendas/transcricoes de videos do YouTube.
 * Usa a YouTube Data API v3 para listar e baixar tracks de legenda.
 *
 * @module services/youtube/YouTubeCaptionsService
 */

import { YouTubeAuthService } from '../auth/YouTubeAuthService.js';

/**
 * @class YouTubeCaptionsService
 * @description Gerencia obtencao de legendas de videos do YouTube via API.
 */
export class YouTubeCaptionsService {
  constructor() {
    /**
     * @private
     * @type {YouTubeAuthService}
     * @description Servico de autenticacao OAuth
     */
    this.authService = new YouTubeAuthService();

    /**
     * @private
     * @type {string}
     * @description Base URL da YouTube Data API
     */
    this.API_BASE = 'https://www.googleapis.com/youtube/v3';

    /**
     * @private
     * @type {number}
     * @description Tempo maximo de cache para legendas (1 hora)
     */
    this.CACHE_TTL_MS = 60 * 60 * 1000;
  }

  /**
   * Busca legendas/transcricao para um video
   * @param {string} videoId - ID do video YouTube
   * @param {string} preferredLanguage - Codigo do idioma preferido (ex: 'en', 'pt')
   * @returns {Promise<{text: string, language: string}|null>}
   */
  async getCaptions(videoId, preferredLanguage = 'en') {
    try {
      // Verifica se usuario esta autenticado
      const isAuth = await this.authService.isAuthenticated();
      if (!isAuth) {
        console.log('[YouTubeCaptionsService] User not authenticated, skipping captions');
        return null;
      }

      // Obtem token OAuth
      const token = await this.authService.loadToken();
      if (!token) {
        console.warn('[YouTubeCaptionsService] No OAuth token available');
        return null;
      }

      // 1. Lista tracks de legenda disponiveis
      const captionTracks = await this.listCaptionTracks(videoId, token);
      if (!captionTracks || captionTracks.length === 0) {
        console.log('[YouTubeCaptionsService] No captions available for video:', videoId);
        return null;
      }

      // 2. Seleciona melhor track de legenda
      const selectedTrack = this.selectBestTrack(captionTracks, preferredLanguage);
      if (!selectedTrack) {
        console.log('[YouTubeCaptionsService] No suitable caption track found');
        return null;
      }

      console.log('[YouTubeCaptionsService] Selected caption track:', {
        language: selectedTrack.snippet?.language,
        trackKind: selectedTrack.snippet?.trackKind,
        name: selectedTrack.snippet?.name
      });

      // 3. Baixa conteudo da legenda
      const captionText = await this.downloadCaption(selectedTrack.id, token);

      return {
        text: captionText,
        language: selectedTrack.snippet?.language || 'unknown',
        trackKind: selectedTrack.snippet?.trackKind || 'unknown'
      };
    } catch (error) {
      console.error('[YouTubeCaptionsService] Failed to get captions:', error);
      return null;
    }
  }

  /**
   * Lista tracks de legenda disponiveis para um video
   * @private
   * @param {string} videoId - ID do video
   * @param {string} token - Token OAuth
   * @returns {Promise<Array>}
   */
  async listCaptionTracks(videoId, token) {
    const url = `${this.API_BASE}/captions?part=snippet&videoId=${videoId}`;

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.warn('[YouTubeCaptionsService] Failed to list captions:', response.status, errorText);
      return [];
    }

    const data = await response.json();
    return data.items || [];
  }

  /**
   * Seleciona o melhor track de legenda baseado em preferencias
   * @private
   * @param {Array} tracks - Lista de tracks disponiveis
   * @param {string} preferredLanguage - Idioma preferido
   * @returns {Object|null}
   */
  selectBestTrack(tracks, preferredLanguage) {
    // Prioridade:
    // 1) Track manual no idioma preferido
    // 2) Track auto-gerada no idioma preferido
    // 3) Track manual em ingles
    // 4) Track auto-gerada em ingles
    // 5) Qualquer track manual
    // 6) Qualquer track auto-gerada

    const manualPreferred = tracks.find(t =>
      t.snippet?.language === preferredLanguage && t.snippet?.trackKind !== 'ASR'
    );
    if (manualPreferred) return manualPreferred;

    const autoPreferred = tracks.find(t =>
      t.snippet?.language === preferredLanguage && t.snippet?.trackKind === 'ASR'
    );
    if (autoPreferred) return autoPreferred;

    const manualEnglish = tracks.find(t =>
      t.snippet?.language === 'en' && t.snippet?.trackKind !== 'ASR'
    );
    if (manualEnglish) return manualEnglish;

    const autoEnglish = tracks.find(t =>
      t.snippet?.language === 'en' && t.snippet?.trackKind === 'ASR'
    );
    if (autoEnglish) return autoEnglish;

    // Fallback: qualquer track manual
    const anyManual = tracks.find(t => t.snippet?.trackKind !== 'ASR');
    if (anyManual) return anyManual;

    // Ultima opcao: qualquer track
    return tracks[0] || null;
  }

  /**
   * Baixa conteudo de uma legenda
   * @private
   * @param {string} captionId - ID do track de legenda
   * @param {string} token - Token OAuth
   * @returns {Promise<string>}
   */
  async downloadCaption(captionId, token) {
    // Usa formato SRT para facilitar parsing
    const url = `${this.API_BASE}/captions/${captionId}?tfmt=srt`;

    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      // Se nao conseguir baixar como SRT, tenta sem formato especifico
      const fallbackUrl = `${this.API_BASE}/captions/${captionId}`;
      const fallbackResponse = await fetch(fallbackUrl, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!fallbackResponse.ok) {
        throw new Error(`Failed to download caption: ${response.status}`);
      }

      const fallbackText = await fallbackResponse.text();
      return this.cleanCaptionText(fallbackText);
    }

    const srtContent = await response.text();

    // Converte SRT para texto plano
    return this.parseSrtToPlainText(srtContent);
  }

  /**
   * Converte formato SRT para texto plano
   * @private
   * @param {string} srt - Conteudo em formato SRT
   * @returns {string}
   */
  parseSrtToPlainText(srt) {
    if (!srt) return '';

    return srt
      // Remove numeros de sequencia (linhas com apenas digitos)
      .replace(/^\d+\s*$/gm, '')
      // Remove timestamps (formato: 00:00:00,000 --> 00:00:00,000)
      .replace(/\d{2}:\d{2}:\d{2}[,\.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,\.]\d{3}/g, '')
      // Remove tags HTML/XML
      .replace(/<[^>]+>/g, '')
      // Remove multiplas quebras de linha consecutivas
      .replace(/\n{2,}/g, '\n')
      // Remove espacos extras
      .replace(/[ \t]+/g, ' ')
      // Trim final
      .trim();
  }

  /**
   * Limpa texto de legenda removendo formatacao indesejada
   * @private
   * @param {string} text - Texto a limpar
   * @returns {string}
   */
  cleanCaptionText(text) {
    if (!text) return '';

    return text
      // Remove tags HTML/XML
      .replace(/<[^>]+>/g, '')
      // Remove caracteres de controle
      .replace(/[\x00-\x1F\x7F]/g, '')
      // Remove multiplas quebras de linha
      .replace(/\n{2,}/g, '\n')
      // Trim
      .trim();
  }
}
