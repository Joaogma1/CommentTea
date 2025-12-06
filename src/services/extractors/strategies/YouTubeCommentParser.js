import { ICommentParsingStrategy } from './ICommentParsingStrategy.js';
import { Comment } from '../../../models/Comment.js';
import { DOMHelpers } from '../../../utils/DOMHelpers.js';

/**
 * @class YouTubeCommentParser
 * @extends ICommentParsingStrategy
 * @description Strategy for parsing YouTube comment DOM elements
 *
 * Design Decision: Implements the Strategy Pattern for YouTube-specific
 * comment parsing. This separates parsing logic from the extractor,
 * making it easier to test and modify independently.
 *
 * @example
 * const parser = new YouTubeCommentParser(selectorRegistry);
 * const commentData = parser.parseComment(commentElement);
 */
export class YouTubeCommentParser extends ICommentParsingStrategy {
  /**
   * @constructor
   * @param {Object} selectors - Selector object or proxy for DOM queries
   */
  constructor(selectors) {
    super();
    this.selectors = selectors;
  }

  /**
   * @description Gets the platform identifier
   * @returns {string} Platform name
   */
  getPlatform() {
    return 'youtube';
  }

  /**
   * @description Validates that a comment element is valid for parsing
   * @param {HTMLElement} element - The DOM element to validate
   * @returns {boolean} True if element is valid
   */
  isValidCommentElement(element) {
    if (!element || !(element instanceof HTMLElement)) {
      return false;
    }

    // Must have content text to be valid
    const contentText = element.querySelector(this.selectors.contentText);
    return contentText && contentText.textContent.trim().length > 0;
  }

  /**
   * @description Parses a single comment element
   * @param {HTMLElement} element - The DOM element representing a comment
   * @param {Object} [context={}] - Additional context
   * @returns {Object|null} Parsed comment data or null if parsing fails
   */
  parseComment(element, context = {}) {
    const { isReply = false, parentId = null } = context;

    try {
      // Find the renderer (may be nested)
      const renderer = element.querySelector(this.selectors.commentRenderer) || element;

      // Extract basic data
      const author = this.extractAuthor(renderer);
      const text = this.extractText(renderer);

      if (!text) {
        return null; // Empty or deleted comment
      }

      const engagement = this.extractEngagement(renderer);
      const metadata = this.extractMetadata(renderer);

      // Create Comment object
      return new Comment({
        id: metadata.id || `comment_${Date.now()}_${Math.random()}`,
        author: author.name,
        authorUrl: author.url,
        authorThumbnail: author.thumbnail,
        text,
        likes: engagement.likes,
        publishedTime: metadata.publishedTime,
        permalink: metadata.permalink,
        isPinned: metadata.isPinned,
        isChannelOwner: author.isChannelOwner,
        isMember: author.isMember,
        badges: author.badges,
        hasReplies: false,
        replyCount: 0,
        replies: [],
        isReply,
        parentId
      });
    } catch (error) {
      console.debug('Failed to parse comment:', error);
      return null;
    }
  }

  /**
   * @description Parses multiple comment elements
   * @param {NodeList|HTMLElement[]} elements - Collection of comment elements
   * @param {Object} [context={}] - Additional context
   * @returns {Object[]} Array of parsed comment data
   */
  parseComments(elements, context = {}) {
    const comments = [];
    const { previousCommentsMap = null, progressCallback = null } = context;

    let processed = 0;
    const total = elements.length;

    for (const element of elements) {
      try {
        // Check if we can reuse from cache
        const metadata = this.extractMetadata(element.querySelector(this.selectors.commentRenderer) || element);

        if (metadata.id && previousCommentsMap && previousCommentsMap.has(metadata.id)) {
          comments.push(previousCommentsMap.get(metadata.id));
        } else {
          const comment = this.parseComment(element, context);
          if (comment) {
            comments.push(comment);
          }
        }

        processed++;
        if (progressCallback && processed % 50 === 0) {
          progressCallback(processed, total);
        }
      } catch (error) {
        console.debug('Failed to parse comment element:', error);
      }
    }

    return comments;
  }

  /**
   * @description Parses replies for a comment thread
   * @param {HTMLElement} threadElement - The thread element containing replies
   * @param {Object} [context={}] - Additional context
   * @returns {Object[]} Array of parsed reply data
   */
  parseReplies(threadElement, context = {}) {
    const { parentId, previousCommentsMap = null } = context;
    const replies = [];

    try {
      const repliesSection = threadElement.querySelector(this.selectors.repliesSection);
      if (!repliesSection) {
        return replies;
      }

      const replyRenderers = repliesSection.querySelectorAll(this.selectors.commentRenderer);

      for (const replyRenderer of replyRenderers) {
        // Try to get ID for cache lookup
        const metadata = this.extractMetadata(replyRenderer);

        if (metadata.id && previousCommentsMap && previousCommentsMap.has(metadata.id)) {
          replies.push(previousCommentsMap.get(metadata.id));
        } else {
          const reply = this.parseComment(replyRenderer, { isReply: true, parentId });
          if (reply) {
            replies.push(reply);
          }
        }
      }
    } catch (error) {
      console.debug('Failed to parse replies:', error);
    }

    return replies;
  }

  /**
   * @description Extracts author information
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Author info
   */
  extractAuthor(element) {
    const authorName = DOMHelpers.getTextFrom(element, this.selectors.authorText, 'Unknown');

    // Extract author URL
    const authorLink = element.querySelector(this.selectors.authorLink);
    const authorUrlPath = DOMHelpers.getAttribute(authorLink, 'href', '');
    const authorUrl = authorUrlPath ? `https://www.youtube.com${authorUrlPath}` : '';

    // Extract thumbnail
    const authorThumbnail = DOMHelpers.getAttributeFrom(
      element,
      this.selectors.authorThumbnail,
      'src',
      ''
    );

    // Check badges
    const isChannelOwner = !!element.querySelector(this.selectors.ownerBadge);
    const isMember = !!element.querySelector(this.selectors.memberBadge);

    const badges = [];
    if (isChannelOwner) badges.push('OWNER');
    if (isMember) badges.push('MEMBER');

    return {
      name: authorName,
      url: authorUrl,
      thumbnail: authorThumbnail,
      isChannelOwner,
      isMember,
      badges
    };
  }

  /**
   * @description Extracts comment text content
   * @param {HTMLElement} element - The comment element
   * @returns {string} Comment text
   */
  extractText(element) {
    return DOMHelpers.getTextFrom(element, this.selectors.contentText);
  }

  /**
   * @description Extracts engagement metrics
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Engagement data
   */
  extractEngagement(element) {
    const likesText = DOMHelpers.getTextFrom(element, this.selectors.voteCount, '0');

    return {
      likes: likesText
    };
  }

  /**
   * @description Extracts metadata
   * @param {HTMLElement} element - The comment element
   * @returns {Object} Metadata
   */
  extractMetadata(element) {
    const timeElement = element.querySelector(this.selectors.publishedTime);
    const publishedTime = DOMHelpers.getText(timeElement, '');
    const permalinkPath = DOMHelpers.getAttribute(timeElement, 'href', '');
    const permalink = permalinkPath ? `https://www.youtube.com${permalinkPath}` : '';

    const id = this._extractCommentId(permalinkPath);
    const isPinned = !!element.querySelector(this.selectors.pinnedBadge);

    return {
      id,
      publishedTime,
      permalink,
      isPinned
    };
  }

  /**
   * @private
   * @description Extracts comment ID from permalink
   * @param {string} permalink - Comment permalink URL
   * @returns {string} Comment ID
   */
  _extractCommentId(permalink) {
    try {
      const match = permalink.match(/[?&]lc=([^&]+)/);
      return match ? match[1] : '';
    } catch (error) {
      return '';
    }
  }
}
