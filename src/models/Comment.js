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
    parentId = null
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
  }

  /**
   * @private
   * @description Normaliza o formato de likes (converte "1.2K" para número)
   * @param {string|number} likes - Likes em formato string ou número
   * @returns {number} Número normalizado de likes
   */
  _normalizeLikes(likes) {
    if (typeof likes === 'number') {
      return likes;
    }

    const likesStr = String(likes).trim().toUpperCase();
    
    // Retorna 0 se vazio
    if (!likesStr || likesStr === '0') {
      return 0;
    }

    // Converte formato abreviado (1K, 1.2K, 1M, etc)
    if (likesStr.includes('K')) {
      return Math.round(parseFloat(likesStr.replace('K', '')) * 1000);
    }
    if (likesStr.includes('M')) {
      return Math.round(parseFloat(likesStr.replace('M', '')) * 1000000);
    }

    // Tenta converter diretamente para número
    const num = parseInt(likesStr.replace(/[^0-9]/g, ''), 10);
    return isNaN(num) ? 0 : num;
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
      parentId: this.parentId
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

