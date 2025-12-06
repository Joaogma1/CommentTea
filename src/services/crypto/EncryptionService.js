/**
 * EncryptionService - Seryon Extension
 *
 * Servico de criptografia para armazenamento seguro de dados sensiveis.
 * Utiliza Web Crypto API com PBKDF2 para derivacao de chave e AES-GCM para criptografia.
 *
 * A chave de criptografia e derivada do ID unico da extensao (chrome.runtime.id),
 * garantindo que os dados so possam ser decriptografados pela mesma instalacao.
 *
 * @module services/crypto/EncryptionService
 */

/**
 * @class EncryptionService
 * @description Fornece criptografia segura para dados sensiveis como chaves de API.
 * Usa PBKDF2 + AES-GCM para seguranca robusta.
 */
export class EncryptionService {
  /**
   * @constructor
   */
  constructor() {
    /**
     * @private
     * @type {string}
     * @description Salt usado para derivacao de chave PBKDF2
     */
    this.salt = 'seryon-crypto-salt-v1';

    /**
     * @private
     * @type {number}
     * @description Numero de iteracoes PBKDF2 (100k para seguranca)
     */
    this.iterations = 100000;
  }

  /**
   * Deriva uma chave de criptografia AES-GCM a partir do ID da extensao.
   * O ID da extensao e unico por instalacao, garantindo que os dados
   * criptografados so possam ser decriptografados pela mesma instalacao.
   *
   * @private
   * @returns {Promise<CryptoKey>} Chave AES-GCM derivada
   * @throws {Error} Se a derivacao falhar
   */
  async deriveKey() {
    try {
      // Usa o ID da extensao como material base da chave
      // Este ID e unico por instalacao do Chrome
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();

      // Importa o ID como material de chave bruto
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );

      // Deriva uma chave AES-GCM usando PBKDF2
      const derivedKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode(this.salt),
          iterations: this.iterations,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );

      return derivedKey;
    } catch (error) {
      console.error('[EncryptionService] Key derivation failed:', error);
      throw new Error('Failed to derive encryption key');
    }
  }

  /**
   * Criptografa um texto usando AES-GCM.
   * Retorna uma string base64 contendo IV + dados criptografados.
   *
   * @param {string} plainText - Texto a ser criptografado
   * @returns {Promise<string>} Dados criptografados em formato base64
   * @throws {Error} Se a criptografia falhar ou o texto for invalido
   *
   * @example
   * const encrypted = await encryptionService.encrypt('my-api-key');
   * // encrypted = "base64-encoded-iv+ciphertext"
   */
  async encrypt(plainText) {
    if (!plainText || typeof plainText !== 'string') {
      throw new Error('Invalid input: plainText must be a non-empty string');
    }

    try {
      const key = await this.deriveKey();
      const encoder = new TextEncoder();

      // Gera um IV aleatorio de 12 bytes (recomendado para AES-GCM)
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // Criptografa os dados
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encoder.encode(plainText)
      );

      // Combina IV + ciphertext em um unico buffer
      const combined = new Uint8Array(iv.length + ciphertext.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(ciphertext), iv.length);

      // Converte para base64 para armazenamento
      return this.arrayBufferToBase64(combined.buffer);
    } catch (error) {
      console.error('[EncryptionService] Encryption failed:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decriptografa dados previamente criptografados com encrypt().
   *
   * @param {string} encryptedData - Dados criptografados em formato base64
   * @returns {Promise<string>} Texto original decriptografado
   * @throws {Error} Se a decriptografia falhar ou os dados forem invalidos
   *
   * @example
   * const decrypted = await encryptionService.decrypt(encrypted);
   * // decrypted = "my-api-key"
   */
  async decrypt(encryptedData) {
    if (!encryptedData || typeof encryptedData !== 'string') {
      throw new Error('Invalid input: encryptedData must be a non-empty string');
    }

    try {
      const key = await this.deriveKey();

      // Converte base64 de volta para ArrayBuffer
      const combined = this.base64ToArrayBuffer(encryptedData);
      const combinedArray = new Uint8Array(combined);

      // Extrai IV (primeiros 12 bytes) e ciphertext (resto)
      const iv = combinedArray.slice(0, 12);
      const ciphertext = combinedArray.slice(12);

      // Decriptografa
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        ciphertext
      );

      // Converte de volta para string
      const decoder = new TextDecoder();
      return decoder.decode(decrypted);
    } catch (error) {
      console.error('[EncryptionService] Decryption failed:', error);
      throw new Error('Failed to decrypt data. The data may be corrupted or from a different installation.');
    }
  }

  /**
   * Verifica se um dado e valido para decriptografia.
   * Util para verificar se uma chave API armazenada pode ser recuperada.
   *
   * @param {string} encryptedData - Dados potencialmente criptografados
   * @returns {Promise<boolean>} True se os dados podem ser decriptografados
   */
  async isValid(encryptedData) {
    if (!encryptedData || typeof encryptedData !== 'string') {
      return false;
    }

    try {
      await this.decrypt(encryptedData);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Converte ArrayBuffer para string base64.
   *
   * @private
   * @param {ArrayBuffer} buffer - Buffer a ser convertido
   * @returns {string} String em formato base64
   */
  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Converte string base64 para ArrayBuffer.
   *
   * @private
   * @param {string} base64 - String em formato base64
   * @returns {ArrayBuffer} Buffer convertido
   */
  base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

// Exporta instancia singleton para uso global
export const encryptionService = new EncryptionService();
