/**
 * @class ExtractionError
 * @extends Error
 * @description Custom error class for extraction failures with context preservation
 *
 * Design Decision: Provides structured error information including context,
 * recovery options, and timestamps for debugging and user feedback.
 */
export class ExtractionError extends Error {
  /**
   * @constructor
   * @param {string} message - Error message (can be i18n key)
   * @param {Object} context - Additional context for the error
   * @param {boolean} [context.recoverable=false] - Whether the error is recoverable
   * @param {string} [context.phase] - Extraction phase where error occurred
   * @param {number} [context.progress] - Progress value at time of error
   * @param {Object} [context.params] - Parameters for i18n interpolation
   * @param {Error} [context.cause] - Original error that caused this error
   */
  constructor(message, context = {}) {
    super(message);
    this.name = 'ExtractionError';

    /**
     * @type {Object}
     * @description Additional context about the error
     */
    this.context = {
      recoverable: context.recoverable ?? false,
      phase: context.phase ?? 'unknown',
      progress: context.progress ?? 0,
      params: context.params ?? {},
      ...context
    };

    /**
     * @type {string}
     * @description ISO timestamp when error occurred
     */
    this.timestamp = new Date().toISOString();

    /**
     * @type {boolean}
     * @description Whether this error can be recovered from
     */
    this.recoverable = this.context.recoverable;

    /**
     * @type {Error|null}
     * @description Original error that caused this error
     */
    this.cause = context.cause ?? null;

    // Capture stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ExtractionError);
    }
  }

  /**
   * @description Converts error to JSON for serialization
   * @returns {Object} Serializable error object
   */
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      context: this.context,
      timestamp: this.timestamp,
      recoverable: this.recoverable,
      stack: this.stack
    };
  }

  /**
   * @description Creates ExtractionError from plain object
   * @param {Object} data - Plain object with error data
   * @returns {ExtractionError} Reconstructed error
   */
  static fromJSON(data) {
    const error = new ExtractionError(data.message, data.context);
    error.timestamp = data.timestamp || error.timestamp;
    return error;
  }

  /**
   * @description Creates a timeout error
   * @param {number} timeoutMs - Timeout value in milliseconds
   * @param {string} phase - Phase where timeout occurred
   * @returns {ExtractionError} Timeout error
   */
  static timeout(timeoutMs, phase = 'extraction') {
    return new ExtractionError('errors.extraction_timeout', {
      recoverable: true,
      phase,
      params: { timeout: Math.round(timeoutMs / 1000) }
    });
  }

  /**
   * @description Creates a selector not found error
   * @param {string} selectorName - Name of the selector that wasn't found
   * @param {string[]} attempted - List of selectors attempted
   * @returns {ExtractionError} Selector error
   */
  static selectorNotFound(selectorName, attempted = []) {
    return new ExtractionError('errors.selector_not_found', {
      recoverable: false,
      phase: 'dom_query',
      params: { selector: selectorName },
      attempted
    });
  }

  /**
   * @description Creates an already extracting error
   * @returns {ExtractionError} Already extracting error
   */
  static alreadyExtracting() {
    return new ExtractionError('errors.already_extracting', {
      recoverable: false,
      phase: 'initialization'
    });
  }

  /**
   * @description Creates a comments disabled error
   * @returns {ExtractionError} Comments disabled error
   */
  static commentsDisabled() {
    return new ExtractionError('errors.comments_disabled', {
      recoverable: false,
      phase: 'initialization'
    });
  }

  /**
   * @description Creates a no compatible extractor error
   * @returns {ExtractionError} No extractor error
   */
  static noCompatibleExtractor() {
    return new ExtractionError('errors.no_compatible_extractor', {
      recoverable: false,
      phase: 'detection'
    });
  }
}
