/**
 * AudioNotificationService - Seryon Extension
 *
 * Servico para notificacoes sonoras usando Web Audio API.
 * Gera tons sintetizados sem necessidade de arquivos externos.
 *
 * @module overlay/services/AudioNotificationService
 */

/**
 * @class AudioNotificationService
 * @description Gera notificacoes sonoras usando Web Audio API
 */
export class AudioNotificationService {
  constructor() {
    /**
     * @private
     * @type {AudioContext|null}
     */
    this.audioContext = null;
  }

  /**
   * Inicializa o AudioContext (deve ser chamado apos interacao do usuario)
   * @private
   */
  initContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browser policy)
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  /**
   * Toca um som de sucesso (dois tons ascendentes)
   * @returns {Promise<void>}
   */
  async playSuccess() {
    try {
      this.initContext();
      const ctx = this.audioContext;
      const now = ctx.currentTime;

      // Create two short ascending tones
      await this.playTone(440, 0.1, now);          // A4
      await this.playTone(554.37, 0.15, now + 0.12); // C#5
    } catch (error) {
      console.debug('[AudioNotification] Could not play sound:', error.message);
    }
  }

  /**
   * Toca um tom individual
   * @private
   * @param {number} frequency - Frequencia em Hz
   * @param {number} duration - Duracao em segundos
   * @param {number} startTime - Tempo de inicio no contexto
   * @returns {Promise<void>}
   */
  playTone(frequency, duration, startTime) {
    return new Promise((resolve) => {
      const ctx = this.audioContext;

      // Create oscillator
      const oscillator = ctx.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, startTime);

      // Create gain node for envelope
      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.01); // Attack
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration); // Decay

      // Connect nodes
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      // Start and stop
      oscillator.start(startTime);
      oscillator.stop(startTime + duration);

      oscillator.onended = () => resolve();

      // Fallback resolve in case onended doesn't fire
      setTimeout(resolve, (duration + 0.1) * 1000);
    });
  }

  /**
   * Toca um som de erro (tom descendente)
   * @returns {Promise<void>}
   */
  async playError() {
    try {
      this.initContext();
      const ctx = this.audioContext;
      const now = ctx.currentTime;

      // Single descending tone
      await this.playTone(349.23, 0.2, now); // F4
    } catch (error) {
      console.debug('[AudioNotification] Could not play sound:', error.message);
    }
  }

  /**
   * Limpa recursos
   */
  destroy() {
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

// Singleton instance
let instance = null;

/**
 * Obtem instancia singleton do AudioNotificationService
 * @returns {AudioNotificationService}
 */
export function getAudioNotificationService() {
  if (!instance) {
    instance = new AudioNotificationService();
  }
  return instance;
}
