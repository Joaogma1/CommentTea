/**
 * @class Comment
 * @description Represents a single comment with full metadata
 *
 * Design Decision: Separate model class encapsulates comment data and provides
 * validation, transformation, and serialization logic. This follows the
 * Single Responsibility Principle - the model is responsible only for comment data.
 */
export class Comment {
  /**
   * @constructor
   * @param {Object} data - Comment data
   * @param {string} data.id - Unique comment identifier
   * @param {string} data.author - Comment author name
   * @param {string} [data.authorUrl] - URL to author's channel/profile
   * @param {string} [data.authorThumbnail] - URL to author's profile picture
   * @param {string} data.text - Comment text content
   * @param {string|number} [data.likes] - Number of likes (can be string like "1.2K")
   * @param {string} [data.publishedTime] - Relative published time (e.g., "2 days ago")
   * @param {string} [data.permalink] - Direct link to this comment
   * @param {boolean} [data.isPinned] - Whether comment is pinned
   * @param {boolean} [data.isChannelOwner] - Whether author is channel owner
   * @param {string[]} [data.badges] - Author badges (e.g., ["OWNER", "MEMBER"])
   * @param {boolean} [data.hasReplies] - Whether comment has replies
   * @param {number} [data.replyCount] - Number of replies
   * @param {Comment[]} [data.replies] - Array of reply Comment objects
   * @param {boolean} [data.isReply] - Whether this is a reply to another comment
   * @param {string} [data.parentId] - Parent comment ID if this is a reply
   * @param {string[]} [data.categories] - AI-assigned categories for this comment
   * @param {boolean} [data.isHarmful] - Whether comment is flagged as harmful by AI
   * @param {string} [data.suggestedResponse] - AI-suggested constructive response
   */
  constructor({
    id,
    author,
    authorUrl = '',
    authorThumbnail = '',
    text,
    likes = '0',
    publishedTime = '',
    permalink = '',
    isPinned = false,
    isChannelOwner = false,
    badges = [],
    hasReplies = false,
    replyCount = 0,
    replies = [],
    isReply = false,
    parentId = null,
    categories = [],
    isHarmful = false,
    suggestedResponse = null
  }) {
    // Validação básica dos campos obrigatórios
    if (!id) {
      throw new Error('Comment ID is required');
    }
    if (!author) {
      throw new Error('Comment author is required');
    }
    if (!text) {
      throw new Error('Comment text is required');
    }

    this.id = id;
    this.author = author;
    this.authorUrl = authorUrl;
    this.authorThumbnail = authorThumbnail;
    this.text = text;
    this.likes = this._normalizeLikes(likes);
    this.publishedTime = publishedTime;
    this.permalink = permalink;
    this.isPinned = isPinned;
    this.isChannelOwner = isChannelOwner;
    this.badges = Array.isArray(badges) ? badges : [];
    this.hasReplies = hasReplies;
    this.replyCount = replyCount;
    this.replies = Array.isArray(replies) ? replies : [];
    this.isReply = isReply;
    this.parentId = parentId;

    // AI-derived fields
    this.categories = Array.isArray(categories) ? categories : [];
    this.isHarmful = Boolean(isHarmful);
    this.suggestedResponse = suggestedResponse || null;
  }

  /**
   * @private
   * @description Normaliza o formato de likes (converte "1.2K" para número)
   * Handles multiple regional formats:
   * - US: 1,234 (comma as thousand separator)
   * - PT-BR/EU: 1.234 (dot as thousand separator)
   * - Mixed: 1.234,56 or 1,234.56
   * @param {string|number} likes - Likes em formato string ou número
   * @returns {number} Número normalizado de likes
   */
  _normalizeLikes(likes) {
    if (typeof likes === 'number') {
      return likes;
    }

    const likesStr = String(likes).trim().toUpperCase();

    // Retorna 0 se vazio ou texto indicando sem likes
    if (!likesStr || likesStr === '0' || likesStr === 'NO LIKES' || likesStr === 'SEM CURTIDAS') {
      return 0;
    }

    // Remove any non-numeric characters except K, M, B, comma, and dot
    let cleanStr = likesStr.replace(/[^\dKMB.,]/g, '');

    // Handle abbreviated formats (1K, 1.2K, 1M, 1.5B, etc)
    if (cleanStr.includes('K')) {
      // Extract the numeric part before K
      const numStr = cleanStr.replace('K', '').replace(',', '.');
      const num = parseFloat(numStr);
      return isNaN(num) ? 0 : Math.round(num * 1000);
    }
    if (cleanStr.includes('M')) {
      const numStr = cleanStr.replace('M', '').replace(',', '.');
      const num = parseFloat(numStr);
      return isNaN(num) ? 0 : Math.round(num * 1000000);
    }
    if (cleanStr.includes('B')) {
      const numStr = cleanStr.replace('B', '').replace(',', '.');
      const num = parseFloat(numStr);
      return isNaN(num) ? 0 : Math.round(num * 1000000000);
    }

    // Handle regional number formats
    // If the string contains both . and , we need to determine which is the decimal separator
    if (cleanStr.includes('.') && cleanStr.includes(',')) {
      // Find positions of last occurrence
      const lastDot = cleanStr.lastIndexOf('.');
      const lastComma = cleanStr.lastIndexOf(',');

      if (lastComma > lastDot) {
        // European format: 1.234,56 -> 1234.56
        cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
      } else {
        // US format: 1,234.56 -> 1234.56
        cleanStr = cleanStr.replace(/,/g, '');
      }
    } else if (cleanStr.includes('.')) {
      // Only dots - could be decimal or thousand separator
      const parts = cleanStr.split('.');

      // If last part has exactly 3 digits and there's more than one part,
      // it's likely a thousand separator (e.g., "1.234" = 1234 in PT-BR)
      if (parts.length >= 2 && parts[parts.length - 1].length === 3) {
        // All parts except possibly the first should be 3 digits for thousand separators
        const isThousandSep = parts.slice(1).every(p => p.length === 3);
        if (isThousandSep) {
          cleanStr = cleanStr.replace(/\./g, '');
        }
        // Otherwise keep as-is (e.g., "12.5" = 12.5)
      }
    } else if (cleanStr.includes(',')) {
      // Only commas - treat as thousand separator (most common in likes display)
      cleanStr = cleanStr.replace(/,/g, '');
    }

    // Parse the cleaned string
    const num = parseFloat(cleanStr);
    return isNaN(num) ? 0 : Math.round(num);
  }

  /**
   * @description Converts comment to plain object for serialization
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      author: this.author,
      authorUrl: this.authorUrl,
      authorThumbnail: this.authorThumbnail,
      text: this.text,
      likes: this.likes,
      publishedTime: this.publishedTime,
      permalink: this.permalink,
      isPinned: this.isPinned,
      isChannelOwner: this.isChannelOwner,
      badges: this.badges,
      hasReplies: this.hasReplies,
      replyCount: this.replyCount,
      replies: this.replies.map(reply => reply.toJSON ? reply.toJSON() : reply),
      isReply: this.isReply,
      parentId: this.parentId,
      categories: this.categories,
      isHarmful: this.isHarmful,
      suggestedResponse: this.suggestedResponse
    };
  }

  /**
   * @static
   * @description Creates a Comment instance from a plain object
   * @param {Object} data - Plain object data
   * @returns {Comment} Comment instance
   */
  static fromJSON(data) {
    const replies = (data.replies || []).map(reply => Comment.fromJSON(reply));
    return new Comment({ ...data, replies });
  }

  /**
   * @description Gets total engagement score (likes + replies)
   * @returns {number} Engagement score
   */
  getEngagementScore() {
    return this.likes + (this.replyCount * 2); // Respostas valem 2x
  }

  /**
   * @description Checks if comment has high engagement
   * @param {number} threshold - Minimum likes to be considered high engagement
   * @returns {boolean} True if likes exceed threshold
   */
  isHighEngagement(threshold = 100) {
    return this.likes >= threshold;
  }
}
