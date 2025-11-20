/**
 * @class VideoMetadata
 * @description Represents metadata about a video
 * 
 * Design Decision: Separate metadata model allows easy extension with additional
 * video properties without affecting comment extraction logic.
 */
export class VideoMetadata {
  /**
   * @constructor
   * @param {Object} data - Video metadata
   * @param {string} data.videoId - Unique video identifier
   * @param {string} data.title - Video title
   * @param {string} data.url - Video URL
   * @param {string} [data.channelName] - Channel name
   * @param {string} [data.channelHandle] - Channel handle (e.g., @username)
   * @param {string} [data.channelUrl] - URL to channel
   * @param {string} [data.viewCount] - Number of views (can be formatted string)
   * @param {string} [data.uploadDate] - Upload date/relative time
   * @param {string} [data.likeCount] - Number of likes
   * @param {string} [data.description] - Video description
   * @param {number} [data.duration] - Video duration in seconds
   * @param {string} [data.thumbnail] - Video thumbnail URL
   * @param {string} data.platform - Platform name (e.g., 'youtube')
   */
  constructor({
    videoId,
    title,
    url,
    channelName = '',
    channelHandle = '',
    channelUrl = '',
    viewCount = '',
    uploadDate = '',
    likeCount = '',
    description = '',
    duration = 0,
    thumbnail = '',
    platform
  }) {
    // Validação dos campos obrigatórios
    if (!videoId) {
      throw new Error('Video ID is required');
    }
    if (!title) {
      throw new Error('Video title is required');
    }
    if (!url) {
      throw new Error('Video URL is required');
    }
    if (!platform) {
      throw new Error('Platform is required');
    }

    this.videoId = videoId;
    this.title = title;
    this.url = url;
    this.channelName = channelName;
    this.channelHandle = channelHandle;
    this.channelUrl = channelUrl;
    this.viewCount = viewCount;
    this.uploadDate = uploadDate;
    this.likeCount = likeCount;
    this.description = description;
    this.duration = duration;
    this.thumbnail = thumbnail;
    this.platform = platform;
  }

  /**
   * @description Converts metadata to plain object for serialization
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      videoId: this.videoId,
      title: this.title,
      url: this.url,
      channelName: this.channelName,
      channelHandle: this.channelHandle,
      channelUrl: this.channelUrl,
      viewCount: this.viewCount,
      uploadDate: this.uploadDate,
      likeCount: this.likeCount,
      description: this.description,
      duration: this.duration,
      thumbnail: this.thumbnail,
      platform: this.platform
    };
  }

  /**
   * @static
   * @description Creates a VideoMetadata instance from a plain object
   * @param {Object} data - Plain object data
   * @returns {VideoMetadata} VideoMetadata instance
   */
  static fromJSON(data) {
    return new VideoMetadata(data);
  }

  /**
   * @description Gets a shortened version of the title
   * @param {number} maxLength - Maximum length of shortened title
   * @returns {string} Shortened title
   */
  getShortTitle(maxLength = 50) {
    if (this.title.length <= maxLength) {
      return this.title;
    }
    return this.title.substring(0, maxLength - 3) + '...';
  }
}

