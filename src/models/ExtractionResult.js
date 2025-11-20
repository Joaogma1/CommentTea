import { Comment } from './Comment.js';
import { VideoMetadata } from './VideoMetadata.js';

/**
 * @class ExtractionResult
 * @description Represents the complete result of a comment extraction operation
 * 
 * Design Decision: Wraps extraction results with metadata and statistics.
 * Provides a consistent structure for all extraction results regardless of platform.
 * This acts as a Data Transfer Object (DTO) pattern.
 */
export class ExtractionResult {
  /**
   * @constructor
   * @param {Object} data - Extraction result data
   * @param {string} data.platform - Platform name (e.g., 'youtube', 'twitter')
   * @param {VideoMetadata} data.metadata - Video/content metadata
   * @param {Comment[]} data.comments - Array of extracted comments
   * @param {string} [data.extractedAt] - ISO timestamp of extraction
   * @param {Object} [data.statistics] - Extraction statistics
   * @param {string} [data.storageKey] - Storage key where this result was saved
   * @param {string} [data.status] - Extraction status (success, partial, error)
   * @param {string} [data.error] - Error message if extraction failed
   */
  constructor({
    platform,
    metadata,
    comments = [],
    extractedAt = new Date().toISOString(),
    statistics = null,
    storageKey = null,
    status = 'success',
    error = null
  }) {
    // Validação dos campos obrigatórios
    if (!platform) {
      throw new Error('Platform is required');
    }
    if (!metadata) {
      throw new Error('Metadata is required');
    }

    this.platform = platform;
    this.metadata = metadata instanceof VideoMetadata ? metadata : new VideoMetadata(metadata);
    this.comments = comments.map(c => c instanceof Comment ? c : new Comment(c));
    this.extractedAt = extractedAt;
    this.statistics = statistics || this._calculateStatistics();
    this.storageKey = storageKey;
    this.status = status;
    this.error = error;
  }

  /**
   * @private
   * @description Calcula estatísticas sobre os comentários extraídos
   * @returns {Object} Estatísticas dos comentários
   */
  _calculateStatistics() {
    const topLevelComments = this.comments.filter(c => !c.isReply);
    const allReplies = this.comments.filter(c => c.isReply);
    
    const totalLikes = this.comments.reduce((sum, c) => sum + (c.likes || 0), 0);
    const pinnedComments = this.comments.filter(c => c.isPinned);
    const channelOwnerComments = this.comments.filter(c => c.isChannelOwner);
    
    const commentsWithReplies = topLevelComments.filter(c => c.hasReplies && c.replyCount > 0);
    
    // Comentário com mais likes
    const mostLikedComment = this.comments.reduce((max, c) => 
      (c.likes || 0) > (max.likes || 0) ? c : max
    , this.comments[0] || null);

    return {
      totalComments: this.comments.length,
      topLevelComments: topLevelComments.length,
      totalReplies: allReplies.length,
      totalLikes: totalLikes,
      averageLikes: this.comments.length > 0 ? Math.round(totalLikes / this.comments.length) : 0,
      pinnedCount: pinnedComments.length,
      channelOwnerCount: channelOwnerComments.length,
      commentsWithRepliesCount: commentsWithReplies.length,
      mostLikedComment: mostLikedComment ? {
        id: mostLikedComment.id,
        author: mostLikedComment.author,
        text: mostLikedComment.text.substring(0, 100),
        likes: mostLikedComment.likes
      } : null
    };
  }

  /**
   * @description Converts extraction result to plain object for serialization
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      platform: this.platform,
      metadata: this.metadata.toJSON ? this.metadata.toJSON() : this.metadata,
      comments: this.comments.map(c => c.toJSON ? c.toJSON() : c),
      extractedAt: this.extractedAt,
      statistics: this.statistics,
      storageKey: this.storageKey,
      status: this.status,
      error: this.error
    };
  }

  /**
   * @static
   * @description Creates an ExtractionResult instance from a plain object
   * @param {Object} data - Plain object data
   * @returns {ExtractionResult} ExtractionResult instance
   */
  static fromJSON(data) {
    const metadata = data.metadata ? VideoMetadata.fromJSON(data.metadata) : null;
    const comments = (data.comments || []).map(c => Comment.fromJSON(c));
    
    return new ExtractionResult({
      ...data,
      metadata,
      comments
    });
  }

  /**
   * @description Gets top comments sorted by likes
   * @param {number} limit - Maximum number of comments to return
   * @returns {Comment[]} Top comments
   */
  getTopComments(limit = 10) {
    return [...this.comments]
      .filter(c => !c.isReply) // Apenas comentários principais
      .sort((a, b) => (b.likes || 0) - (a.likes || 0))
      .slice(0, limit);
  }

  /**
   * @description Gets comments by a specific author
   * @param {string} authorName - Author name to filter
   * @returns {Comment[]} Comments by author
   */
  getCommentsByAuthor(authorName) {
    return this.comments.filter(c => 
      c.author.toLowerCase().includes(authorName.toLowerCase())
    );
  }

  /**
   * @description Searches comments by text content
   * @param {string} searchTerm - Term to search for
   * @returns {Comment[]} Matching comments
   */
  searchComments(searchTerm) {
    const term = searchTerm.toLowerCase();
    return this.comments.filter(c => 
      c.text.toLowerCase().includes(term) ||
      c.author.toLowerCase().includes(term)
    );
  }

  /**
   * @description Checks if extraction was successful
   * @returns {boolean} True if extraction succeeded
   */
  isSuccessful() {
    return this.status === 'success' && this.comments.length > 0;
  }
}

