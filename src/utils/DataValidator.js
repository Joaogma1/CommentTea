/**
 * @class DataValidator
 * @description Validates data structures for Comment, VideoMetadata, and ExtractionResult
 *
 * Design Decision: Centralized validation logic to ensure data integrity
 * across the application. Uses static methods for easy access without
 * instantiation.
 */
export class DataValidator {
  /**
   * @description Validates a Comment object
   * @param {Object} data - Comment data to validate
   * @returns {{ valid: boolean, errors: string[] }} Validation result
   */
  static validateComment(data) {
    const errors = [];

    if (!data || typeof data !== 'object') {
      return { valid: false, errors: ['Comment data must be an object'] };
    }

    // Required fields
    if (!data.id || typeof data.id !== 'string') {
      errors.push('Comment must have a valid string id');
    }

    if (!data.author || typeof data.author !== 'string') {
      errors.push('Comment must have a valid string author');
    }

    if (data.text !== undefined && typeof data.text !== 'string') {
      errors.push('Comment text must be a string');
    }

    // Optional fields with type checking
    if (data.likes !== undefined && typeof data.likes !== 'number' && typeof data.likes !== 'string') {
      errors.push('Comment likes must be a number or string');
    }

    if (data.isPinned !== undefined && typeof data.isPinned !== 'boolean') {
      errors.push('Comment isPinned must be a boolean');
    }

    if (data.isChannelOwner !== undefined && typeof data.isChannelOwner !== 'boolean') {
      errors.push('Comment isChannelOwner must be a boolean');
    }

    if (data.isMember !== undefined && typeof data.isMember !== 'boolean') {
      errors.push('Comment isMember must be a boolean');
    }

    if (data.isReply !== undefined && typeof data.isReply !== 'boolean') {
      errors.push('Comment isReply must be a boolean');
    }

    if (data.badges !== undefined && !Array.isArray(data.badges)) {
      errors.push('Comment badges must be an array');
    }

    if (data.replies !== undefined && !Array.isArray(data.replies)) {
      errors.push('Comment replies must be an array');
    }

    // Validate nested replies recursively
    if (data.replies && Array.isArray(data.replies)) {
      data.replies.forEach((reply, index) => {
        const replyValidation = DataValidator.validateComment(reply);
        if (!replyValidation.valid) {
          errors.push(`Reply at index ${index}: ${replyValidation.errors.join(', ')}`);
        }
      });
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * @description Validates a VideoMetadata object
   * @param {Object} data - VideoMetadata data to validate
   * @returns {{ valid: boolean, errors: string[] }} Validation result
   */
  static validateVideoMetadata(data) {
    const errors = [];

    if (!data || typeof data !== 'object') {
      return { valid: false, errors: ['VideoMetadata must be an object'] };
    }

    // Required fields
    if (!data.videoId || typeof data.videoId !== 'string') {
      errors.push('VideoMetadata must have a valid string videoId');
    }

    if (!data.title || typeof data.title !== 'string') {
      errors.push('VideoMetadata must have a valid string title');
    }

    if (!data.url || typeof data.url !== 'string') {
      errors.push('VideoMetadata must have a valid string url');
    }

    if (!data.platform || typeof data.platform !== 'string') {
      errors.push('VideoMetadata must have a valid string platform');
    }

    // Optional fields with type checking
    if (data.channelName !== undefined && typeof data.channelName !== 'string') {
      errors.push('VideoMetadata channelName must be a string');
    }

    if (data.channelUrl !== undefined && typeof data.channelUrl !== 'string') {
      errors.push('VideoMetadata channelUrl must be a string');
    }

    if (data.viewCount !== undefined && typeof data.viewCount !== 'string') {
      errors.push('VideoMetadata viewCount must be a string');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * @description Validates an ExtractionResult object
   * @param {Object} data - ExtractionResult data to validate
   * @returns {{ valid: boolean, errors: string[] }} Validation result
   */
  static validateExtractionResult(data) {
    const errors = [];

    if (!data || typeof data !== 'object') {
      return { valid: false, errors: ['ExtractionResult must be an object'] };
    }

    // Required fields
    if (!data.platform || typeof data.platform !== 'string') {
      errors.push('ExtractionResult must have a valid string platform');
    }

    if (!data.metadata) {
      errors.push('ExtractionResult must have metadata');
    } else {
      const metadataValidation = DataValidator.validateVideoMetadata(data.metadata);
      if (!metadataValidation.valid) {
        errors.push(`Metadata validation failed: ${metadataValidation.errors.join(', ')}`);
      }
    }

    if (!data.extractedAt || typeof data.extractedAt !== 'string') {
      errors.push('ExtractionResult must have a valid string extractedAt');
    }

    // Comments array validation
    if (!Array.isArray(data.comments)) {
      errors.push('ExtractionResult comments must be an array');
    } else {
      // Validate first few comments to catch obvious issues without being too slow
      const samplesToCheck = Math.min(data.comments.length, 10);
      for (let i = 0; i < samplesToCheck; i++) {
        const comment = data.comments[i];
        if (comment !== null) {
          const commentValidation = DataValidator.validateComment(comment);
          if (!commentValidation.valid) {
            errors.push(`Comment at index ${i}: ${commentValidation.errors.join(', ')}`);
          }
        }
      }
    }

    // Optional fields with type checking
    if (data.status !== undefined && typeof data.status !== 'string') {
      errors.push('ExtractionResult status must be a string');
    }

    if (data.expectedCount !== undefined && typeof data.expectedCount !== 'number') {
      errors.push('ExtractionResult expectedCount must be a number');
    }

    if (data.extractedCount !== undefined && typeof data.extractedCount !== 'number') {
      errors.push('ExtractionResult extractedCount must be a number');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * @description Sanitizes storage data by removing invalid entries
   * @param {Object} data - Data retrieved from storage
   * @returns {Object|null} Sanitized data or null if completely invalid
   */
  static sanitizeStorageData(data) {
    if (!data || typeof data !== 'object') {
      return null;
    }

    // Clone to avoid mutating original
    const sanitized = { ...data };

    // Sanitize metadata
    if (sanitized.metadata) {
      sanitized.metadata = {
        videoId: String(sanitized.metadata.videoId || 'unknown'),
        title: String(sanitized.metadata.title || 'Unknown Title'),
        url: String(sanitized.metadata.url || ''),
        platform: String(sanitized.metadata.platform || 'unknown'),
        channelName: String(sanitized.metadata.channelName || ''),
        channelUrl: String(sanitized.metadata.channelUrl || ''),
        viewCount: String(sanitized.metadata.viewCount || ''),
        uploadDate: String(sanitized.metadata.uploadDate || ''),
        thumbnail: String(sanitized.metadata.thumbnail || '')
      };
    }

    // Sanitize comments - filter out null and invalid entries
    if (Array.isArray(sanitized.comments)) {
      sanitized.comments = sanitized.comments.filter(comment => {
        if (!comment || typeof comment !== 'object') {
          return false;
        }
        // Must have at least id and author
        return comment.id && comment.author;
      });
    } else {
      sanitized.comments = [];
    }

    // Ensure required fields have defaults
    sanitized.platform = sanitized.platform || 'unknown';
    sanitized.extractedAt = sanitized.extractedAt || new Date().toISOString();
    sanitized.status = sanitized.status || 'unknown';

    return sanitized;
  }

  /**
   * @description Checks if a comment ID is valid
   * @param {string} id - Comment ID to validate
   * @returns {boolean} True if valid
   */
  static isValidCommentId(id) {
    if (!id || typeof id !== 'string') {
      return false;
    }

    // Valid YouTube comment IDs are alphanumeric with underscores
    // or our fallback format: comment_timestamp_random
    const youtubeIdPattern = /^[a-zA-Z0-9_-]+$/;
    const fallbackPattern = /^comment_\d+_[\d.]+$/;

    return youtubeIdPattern.test(id) || fallbackPattern.test(id);
  }

  /**
   * @description Validates and cleans a storage key
   * @param {string} key - Storage key to validate
   * @returns {{ valid: boolean, cleanKey: string|null }} Validation result
   */
  static validateStorageKey(key) {
    if (!key || typeof key !== 'string') {
      return { valid: false, cleanKey: null };
    }

    // Expected format: extraction_videoId_timestamp
    const pattern = /^extraction_[a-zA-Z0-9_-]+_\d+$/;

    if (!pattern.test(key)) {
      return { valid: false, cleanKey: null };
    }

    return { valid: true, cleanKey: key };
  }
}
