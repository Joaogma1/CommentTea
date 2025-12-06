/**
 * IView Interface - Seryon Extension
 *
 * Interface base para todas as views do drawer.
 * Define contrato que views devem implementar.
 *
 * @module overlay/views/IView
 */

/**
 * @interface IView
 * @description Interface que todas as views do drawer devem implementar.
 */
export class IView {
  /**
   * @constructor
   * @param {Object} controller - Referencia ao OverlayController
   */
  constructor(controller) {
    if (this.constructor === IView) {
      throw new Error('IView is an abstract class and cannot be instantiated directly');
    }

    /**
     * @protected
     * @type {Object}
     * @description Referencia ao controller principal
     */
    this.controller = controller;

    /**
     * @protected
     * @type {HTMLElement|null}
     * @description Container onde a view e renderizada
     */
    this.container = null;

    /**
     * @protected
     * @type {boolean}
     * @description Se a view esta visivel
     */
    this.isVisible = false;
  }

  /**
   * Renderiza a view no container
   * @abstract
   * @param {HTMLElement} container - Container para renderizar
   * @param {Object} state - Estado atual do overlay
   */
  render(container, state) {
    throw new Error('IView.render() must be implemented');
  }

  /**
   * Atualiza a view com novo estado
   * @abstract
   * @param {Object} state - Novo estado
   */
  update(state) {
    throw new Error('IView.update() must be implemented');
  }

  /**
   * Esconde a view
   */
  hide() {
    this.isVisible = false;
  }

  /**
   * Mostra a view
   */
  show() {
    this.isVisible = true;
  }

  /**
   * Limpa recursos da view
   */
  destroy() {
    this.container = null;
    this.isVisible = false;
  }

  /**
   * Helper para obter funcao de traducao
   * @protected
   * @returns {Function}
   */
  get t() {
    return this.controller.i18nService.t;
  }

  /**
   * Helper para obter estado atual
   * @protected
   * @returns {Object}
   */
  getState() {
    return this.controller.stateManager.getState();
  }

  /**
   * Helper para criar elemento HTML
   * @protected
   * @param {string} tag - Tag HTML
   * @param {string} className - Classes CSS
   * @param {string} innerHTML - Conteudo HTML
   * @returns {HTMLElement}
   */
  createElement(tag, className = '', innerHTML = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (innerHTML) element.innerHTML = innerHTML;
    return element;
  }
}
