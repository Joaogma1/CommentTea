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
   * @param {string} [data.extractionMethod] - Extraction method used ('incremental' or 'bulk')
   * @param {number} [data.expectedCount] - Expected comment count from UI (bulk only)
   * @param {number} [data.extractedCount] - Actual extracted comment count (bulk only)
   * @param {number} [data.extractedTopLevelCount] - Count of top-level comments extracted
   * @param {number} [data.extractedReplyCount] - Count of reply comments extracted
   * @param {number} [data.missingCount] - Number of missing comments (expected - extracted)
   * @param {boolean} [data.countMismatch] - Whether extracted count matches expected (bulk only)
   * @param {string[]} [data.extractedCommentIds] - Array of extracted comment IDs for tracking
   * @param {number} [data.retryAttempt] - Retry attempt number (0 = first attempt)
   */
  constructor({
    platform,
    metadata,
    comments = [],
    extractedAt = new Date().toISOString(),
    statistics = null,
    storageKey = null,
    status = 'success',
    error = null,
    extractionMethod = 'incremental',
    expectedCount = null,
    extractedCount = null,
    extractedTopLevelCount = null,
    extractedReplyCount = null,
    missingCount = null,
    countMismatch = false,
    extractedCommentIds = [],
    retryAttempt = 0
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
    this.storageKey = storageKey;
    this.status = status;
    this.error = error;

    // Bulk extraction metadata - MUST be set before _calculateStatistics()
    this.extractionMethod = extractionMethod;
    this.expectedCount = expectedCount;
    this.extractedCount = extractedCount;
    this.extractedTopLevelCount = extractedTopLevelCount;
    this.extractedReplyCount = extractedReplyCount;
    this.missingCount = missingCount;
    this.countMismatch = countMismatch;
    this.extractedCommentIds = Array.isArray(extractedCommentIds) ? extractedCommentIds : [];
    this.retryAttempt = retryAttempt;

    // Calculate statistics AFTER all properties are set
    this.statistics = statistics || this._calculateStatistics();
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

    // Estatísticas de contagem e correspondência
    const expectedCount = this.expectedCount || 0;
    const actualCount = this.comments.length;
    const missingCount = expectedCount > 0 ? Math.max(0, expectedCount - actualCount) : 0;
    const matchPercentage = expectedCount > 0 ? Math.round((actualCount / expectedCount) * 100) : 100;
    const hasAllComments = expectedCount > 0 ? actualCount >= expectedCount : true;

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
      } : null,
      // Estatísticas de extração e correspondência
      extractedTopLevelCount: this.extractedTopLevelCount || topLevelComments.length,
      extractedReplyCount: this.extractedReplyCount || allReplies.length,
      expectedCount: expectedCount,
      missingCount: this.missingCount !== null ? this.missingCount : missingCount,
      matchPercentage: matchPercentage,
      hasAllComments: hasAllComments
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
      error: this.error,
      extractionMethod: this.extractionMethod,
      expectedCount: this.expectedCount,
      extractedCount: this.extractedCount,
      extractedTopLevelCount: this.extractedTopLevelCount,
      extractedReplyCount: this.extractedReplyCount,
      missingCount: this.missingCount,
      countMismatch: this.countMismatch,
      extractedCommentIds: this.extractedCommentIds,
      retryAttempt: this.retryAttempt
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

  /**
   * @description Obtém estatísticas sobre comentários faltantes
   * @returns {Object} Estatísticas de comentários faltantes
   */
  getMissingCommentStats() {
    const expectedCount = this.expectedCount || 0;
    const actualCount = this.comments.length;
    const missingCount = this.missingCount !== null ? this.missingCount : Math.max(0, expectedCount - actualCount);
    const matchPercentage = expectedCount > 0 ? Math.round((actualCount / expectedCount) * 100) : 100;

    return {
      expectedCount,
      actualCount,
      missingCount,
      matchPercentage,
      hasMissingComments: missingCount > 0,
      needsRetry: this.countMismatch && this.retryAttempt < 2
    };
  }

  /**
   * @description Obtém IDs dos comentários extraídos
   * @returns {string[]} Array de IDs dos comentários
   */
  getExtractedCommentIds() {
    // Usa a lista armazenada se disponível, senão extrai dos comentários
    if (this.extractedCommentIds && this.extractedCommentIds.length > 0) {
      return this.extractedCommentIds;
    }
    return this.comments.map(c => c.id);
  }

  /**
   * @description Verifica se há lacunas nos comentários extraídos
   * @returns {boolean} True se há comentários faltantes
   */
  hasCommentGaps() {
    if (!this.expectedCount || this.expectedCount === 0) {
      return false;
    }
    return this.comments.length < this.expectedCount;
  }

  /**
   * @description Verifica se a extração precisa de retry
   * @returns {boolean} True se precisa tentar novamente
   */
  needsRetry() {
    return this.countMismatch && this.retryAttempt < 2 && this.hasCommentGaps();
  }
}
