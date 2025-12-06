/**
 * @interface ICommentParsingStrategy
 * @description Interface for platform-specific comment parsing strategies
 *
 * Design Decision: Implements the Strategy Pattern to allow different
 * parsing implementations for different platforms. This supports the
 * Open/Closed Principle - new parsing strategies can be added without
 * modifying existing code.
 *
 * Implementations:
 * - YouTubeCommentParser: Parses YouTube comment DOM structure
 * - Future: TwitterCommentParser, RedditCommentParser, etc.
 *
 * @example
 * class YouTubeCommentParser extends ICommentParsingStrategy {
 *   parseComment(element) {
 *     // YouTube-specific parsing logic
 *   }
 * }
 */
export class ICommentParsingStrategy {
  /**
   * @description Parses a single comment element into a structured object
   * @param {HTMLElement} element - The DOM element representing a comment
   * @param {Object} [context={}] - Additional context (e.g., parent comment, selectors)
   * @returns {Object|null} Parsed comment data or null if parsing fails
   */
  parseComment(element, context = {}) {
    throw new Error('ICommentParsingStrategy.parseComment() must be implemented');
  }

  /**
   * @description Parses multiple comment elements
   * @param {NodeList|HTMLElement[]} elements - Collection of comment elements
   * @param {Object} [context={}] - Additional context
   * @returns {Object[]} Array of parsed comment data
   */
  parseComments(elements, context = {}) {
    throw new Error('ICommentParsingStrategy.parseComments() must be implemented');
  }

  /**
   * @description Parses replies for a comment
   * @param {HTMLElement} commentElement - The parent comment element
   * @param {Object} [context={}] - Additional context
   * @returns {Object[]} Array of parsed reply data
   */
  parseReplies(commentElement, context = {}) {
    throw new Error('ICommentParsingStrategy.parseReplies() must be implemented');
  }

  /**
   * @description Validates that a comment element is valid for parsing
   * @param {HTMLElement} element - The DOM element to validate
   * @returns {boolean} True if element is valid for parsing
   */
  isValidCommentElement(element) {
    throw new Error('ICommentParsingStrategy.isValidCommentElement() must be implemented');
  }

  /**
   * @description Gets the platform identifier for this parser
   * @returns {string} Platform name (e.g., 'youtube', 'twitter')
   */
  getPlatform() {
    throw new Error('ICommentParsingStrategy.getPlatform() must be implemented');
  }

  /**
   * @description Extracts the author information from a comment element
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Author info { name, url, thumbnail, isChannelOwner, badges }
   */
  extractAuthor(element) {
    throw new Error('ICommentParsingStrategy.extractAuthor() must be implemented');
  }

  /**
   * @description Extracts the comment text content
   * @param {HTMLElement} element - The comment element
   * @returns {string} Comment text
   */
  extractText(element) {
    throw new Error('ICommentParsingStrategy.extractText() must be implemented');
  }

  /**
   * @description Extracts engagement metrics (likes, etc.)
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Engagement data { likes, replyCount, etc. }
   */
  extractEngagement(element) {
    throw new Error('ICommentParsingStrategy.extractEngagement() must be implemented');
  }

  /**
   * @description Extracts metadata (timestamp, ID, permalink, etc.)
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Metadata { id, publishedTime, permalink, isPinned }
   */
  extractMetadata(element) {
    throw new Error('ICommentParsingStrategy.extractMetadata() must be implemented');
  }
}
