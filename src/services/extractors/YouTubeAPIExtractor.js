import { BaseExtractor } from './BaseExtractor.js';
import { Comment } from '../../models/Comment.js';
import { VideoMetadata } from '../../models/VideoMetadata.js';
import { ExtractionResult } from '../../models/ExtractionResult.js';
import { DOMHelpers } from '../../utils/DOMHelpers.js';

/**
 * @class YouTubeAPIExtractor
 * @extends BaseExtractor
 * @description Extrai comentários do YouTube usando a YouTube Data API v3
 *
 * Design Decision: Esta classe implementa a mesma interface que YouTubeExtractor,
 * mas usa HTTP requests para a YouTube Data API em vez de DOM scraping.
 * Isso resulta em extração muito mais rápida e confiável, mas requer uma API key.
 */
export class YouTubeAPIExtractor extends BaseExtractor {
  /**
   * @constructor
   * @param {string} apiKey - YouTube Data API v3 key
   */
  constructor(apiKey) {
    super();

    if (!apiKey) {
      throw new Error('YouTube API key is required');
    }

    this.apiKey = apiKey;
    this.baseUrl = 'https://www.googleapis.com/youtube/v3';

    /**
     * @private
     * @description Accumulated comments during extraction
     */
    this.extractedComments = [];

    /**
     * @private
     * @description Video channel ID for owner detection
     */
    this.videoChannelId = null;
  }

  /**
   * @description Checks if current page is a YouTube video page
   * @returns {boolean} True if on a YouTube video page
   */
  canExtract() {
    return window.location.hostname.includes('youtube.com')
      && window.location.pathname.includes('/watch')
      && !!this.getVideoId();
  }

  /**
   * @description Gets the platform name
   * @returns {string} Platform identifier
   */
  getPlatformName() {
    return 'youtube';
  }

  /**
   * @description Extracts video ID from current URL
   * @returns {string|null} Video ID or null
   */
  getVideoId() {
    return DOMHelpers.extractYouTubeVideoId(window.location.href);
  }

  /**
   * @description Performs the complete extraction workflow using YouTube API
   * @param {Object} options - Extraction options
   * @param {number} [options.maxComments] - Maximum number of comments to extract (default: Infinity)
   * @returns {Promise<ExtractionResult>} Extraction results
   */
  async extract(options = {}) {
    console.log('[YouTubeAPIExtractor] Starting API-based extraction...');
    this.notifyProgress('Starting extraction...', 0.05);

    // Reset state for new extraction
    this.extractedComments = [];
    this.videoChannelId = null;

    // Get max comments limit (default to Infinity for unlimited)
    const maxComments = options.maxComments || Infinity;
    console.log(`[YouTubeAPIExtractor] Max comments limit: ${maxComments === Infinity ? 'unlimited' : maxComments}`);

    const videoId = this.getVideoId();
    if (!videoId) {
      throw new Error('Could not extract video ID from URL');
    }

    try {
      // 1. Fetch video details to get channel ID for owner detection
      this.notifyProgress('Loading video details...', 0.1);
      const videoDetails = await this.fetchVideoDetails(videoId);
      this.videoChannelId = videoDetails?.channelId || null;

      // 2. Fetch all comment threads via API pagination (with limit)
      this.notifyProgress('Fetching comments...', 0.15);
      const commentThreads = await this.fetchAllCommentThreads(videoId, maxComments);
      this.notifyProgress(`Loaded ${this.extractedComments.length} comments`, 0.7);

      // 3. Fetch additional replies for threads with more replies
      await this.fetchAllReplies(commentThreads);
      this.notifyProgress(`Processed ${this.extractedComments.length} total comments`, 0.85);

      // 4. Extract video metadata (use DOM since we're on the page)
      const metadata = await this.extractVideoMetadata(videoId, videoDetails);
      this.notifyProgress('Finalizing...', 0.9);

      // 5. Create result
      const result = new ExtractionResult({
        platform: this.getPlatformName(),
        metadata,
        comments: this.extractedComments,
        extractedAt: new Date().toISOString(),
        status: 'success',
        extractionMethod: 'api'
      });

      this.notifyProgress(`Complete! ${this.extractedComments.length} comments extracted`, 1.0);
      console.log(`[YouTubeAPIExtractor] Extraction complete: ${this.extractedComments.length} comments`);

      return result;
    } catch (error) {
      console.error('[YouTubeAPIExtractor] Extraction failed:', error);
      this.notifyProgress(`Error: ${error.message}`, 1.0, { error: error.message });

      // Return partial result with error
      return new ExtractionResult({
        platform: this.getPlatformName(),
        metadata: await this.extractVideoMetadata(videoId),
        comments: this.extractedComments,
        extractedAt: new Date().toISOString(),
        status: 'error',
        error: error.message,
        extractionMethod: 'api'
      });
    }
  }

  /**
   * @private
   * @description Fetches video details from YouTube API
   * @param {string} videoId - Video ID
   * @returns {Promise<Object|null>} Video details or null
   */
  async fetchVideoDetails(videoId) {
    try {
      const url = `${this.baseUrl}/videos?part=snippet,statistics&id=${videoId}&key=${this.apiKey}`;
      const response = await fetch(url);

      if (!response.ok) {
        console.warn('[YouTubeAPIExtractor] Failed to fetch video details:', response.status);
        return null;
      }

      const data = await response.json();
      if (data.items && data.items.length > 0) {
        const item = data.items[0];
        return {
          channelId: item.snippet?.channelId,
          channelTitle: item.snippet?.channelTitle,
          title: item.snippet?.title,
          description: item.snippet?.description,
          publishedAt: item.snippet?.publishedAt,
          viewCount: item.statistics?.viewCount,
          likeCount: item.statistics?.likeCount,
          commentCount: item.statistics?.commentCount,
          thumbnail: item.snippet?.thumbnails?.maxres?.url ||
                     item.snippet?.thumbnails?.high?.url ||
                     item.snippet?.thumbnails?.default?.url
        };
      }
      return null;
    } catch (error) {
      console.warn('[YouTubeAPIExtractor] Error fetching video details:', error);
      return null;
    }
  }

  /**
   * @private
   * @description Fetches all comment threads via pagination
   * @param {string} videoId - Video ID
   * @param {number} [maxComments=Infinity] - Maximum number of comments to extract
   * @returns {Promise<Object[]>} Array of comment thread objects
   */
  async fetchAllCommentThreads(videoId, maxComments = Infinity) {
    console.log('[YouTubeAPIExtractor] Fetching comment threads...');

    const threads = [];
    let nextPageToken = null;
    let pageCount = 0;
    const maxPages = 100; // Safety limit

    do {
      const url = this.buildCommentThreadsUrl(videoId, nextPageToken);
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error?.message || `HTTP ${response.status}`;

        // Check for specific API errors
        if (response.status === 403) {
          if (errorMessage.includes('commentsDisabled')) {
            throw new Error('Comments are disabled for this video');
          }
          throw new Error(`API access denied: ${errorMessage}`);
        }
        if (response.status === 400) {
          throw new Error(`Invalid request: ${errorMessage}`);
        }
        throw new Error(`API request failed: ${errorMessage}`);
      }

      const data = await response.json();

      // Process comment threads
      if (data.items) {
        for (const thread of data.items) {
          // Check if we've reached the limit
          if (this.extractedComments.length >= maxComments) {
            console.log(`[YouTubeAPIExtractor] Reached max comments limit (${maxComments})`);
            break;
          }

          threads.push(thread);

          // Extract and store main comment
          const mainComment = this.mapAPICommentToModel(
            thread.snippet.topLevelComment,
            false,
            null
          );
          this.extractedComments.push(mainComment);

          // Check limit again after adding main comment
          if (this.extractedComments.length >= maxComments) {
            break;
          }

          // Extract inline replies (limited to 5 by API)
          if (thread.replies?.comments) {
            for (const reply of thread.replies.comments) {
              // Check limit before adding reply
              if (this.extractedComments.length >= maxComments) {
                break;
              }
              const replyComment = this.mapAPICommentToModel(reply, true, mainComment.id);
              this.extractedComments.push(replyComment);
              mainComment.replies.push(replyComment);
            }
            mainComment.hasReplies = true;
            mainComment.replyCount = thread.snippet.totalReplyCount || thread.replies.comments.length;
          }
        }
      }

      // Stop if we've reached the limit
      if (this.extractedComments.length >= maxComments) {
        console.log(`[YouTubeAPIExtractor] Stopping pagination at ${this.extractedComments.length} comments (limit: ${maxComments})`);
        break;
      }

      nextPageToken = data.nextPageToken;
      pageCount++;

      // Update progress with detailed message
      const progress = 0.15 + Math.min(0.55, (pageCount / 20) * 0.55);
      const progressMessage = `Fetching comments... ${this.extractedComments.length} loaded (page ${pageCount})`;
      this.notifyProgress(
        progressMessage,
        progress,
        { current: this.extractedComments.length, page: pageCount }
      );

      console.log(`[YouTubeAPIExtractor] Page ${pageCount}: ${this.extractedComments.length} comments total`);

    } while (nextPageToken && pageCount < maxPages);

    console.log(`[YouTubeAPIExtractor] Fetched ${threads.length} comment threads in ${pageCount} pages`);
    return threads;
  }

  /**
   * @private
   * @description Builds URL for commentThreads API endpoint
   * @param {string} videoId - Video ID
   * @param {string|null} pageToken - Page token for pagination
   * @returns {string} API URL
   */
  buildCommentThreadsUrl(videoId, pageToken = null) {
    let url = `${this.baseUrl}/commentThreads?part=snippet,replies&videoId=${videoId}&maxResults=100&key=${this.apiKey}`;
    if (pageToken) {
      url += `&pageToken=${pageToken}`;
    }
    return url;
  }

  /**
   * @private
   * @description Fetches all replies for threads that have more than 5 replies
   * @param {Object[]} threads - Array of comment thread objects
   * @returns {Promise<void>}
   */
  async fetchAllReplies(threads) {
    // Find threads with more replies than were returned inline
    const threadsNeedingReplies = threads.filter(thread => {
      const totalReplies = thread.snippet.totalReplyCount || 0;
      const inlineReplies = thread.replies?.comments?.length || 0;
      return totalReplies > inlineReplies;
    });

    if (threadsNeedingReplies.length === 0) {
      console.log('[YouTubeAPIExtractor] No additional replies to fetch');
      return;
    }

    console.log(`[YouTubeAPIExtractor] Fetching additional replies for ${threadsNeedingReplies.length} threads...`);

    let processed = 0;
    for (const thread of threadsNeedingReplies) {
      const parentId = thread.snippet.topLevelComment.id;
      const parentComment = this.extractedComments.find(c => c.id === parentId);

      if (parentComment) {
        // Clear inline replies (we'll fetch all from API)
        const inlineReplyIds = new Set(parentComment.replies.map(r => r.id));

        // Fetch all replies for this parent
        const allReplies = await this.fetchRepliesForComment(parentId);

        // Add only new replies (not already in inline)
        for (const reply of allReplies) {
          if (!inlineReplyIds.has(reply.id)) {
            this.extractedComments.push(reply);
            parentComment.replies.push(reply);
          }
        }

        parentComment.replyCount = parentComment.replies.length;
      }

      processed++;

      // Update progress more frequently
      if (processed % 5 === 0 || processed === threadsNeedingReplies.length) {
        const progress = 0.7 + (processed / threadsNeedingReplies.length) * 0.15;
        const progressMessage = `Expanding replies... ${processed}/${threadsNeedingReplies.length} threads (${this.extractedComments.length} total)`;
        this.notifyProgress(
          progressMessage,
          progress,
          { current: processed, total: threadsNeedingReplies.length, comments: this.extractedComments.length }
        );
      }
    }

    console.log(`[YouTubeAPIExtractor] Finished fetching replies, total comments: ${this.extractedComments.length}`);
  }

  /**
   * @private
   * @description Fetches all replies for a specific parent comment
   * @param {string} parentId - Parent comment ID
   * @returns {Promise<Comment[]>} Array of reply comments
   */
  async fetchRepliesForComment(parentId) {
    const replies = [];
    let nextPageToken = null;
    let pageCount = 0;
    const maxPages = 20; // Safety limit per comment

    do {
      let url = `${this.baseUrl}/comments?part=snippet&parentId=${parentId}&maxResults=100&key=${this.apiKey}`;
      if (nextPageToken) {
        url += `&pageToken=${nextPageToken}`;
      }

      const response = await fetch(url);

      if (!response.ok) {
        console.warn(`[YouTubeAPIExtractor] Failed to fetch replies for ${parentId}:`, response.status);
        break;
      }

      const data = await response.json();

      if (data.items) {
        for (const item of data.items) {
          const reply = this.mapAPICommentToModel(item, true, parentId);
          replies.push(reply);
        }
      }

      nextPageToken = data.nextPageToken;
      pageCount++;

    } while (nextPageToken && pageCount < maxPages);

    return replies;
  }

  /**
   * @private
   * @description Maps YouTube API comment response to Comment model
   * @param {Object} apiComment - API comment object
   * @param {boolean} isReply - Whether this is a reply
   * @param {string|null} parentId - Parent comment ID if reply
   * @returns {Comment} Comment model instance
   */
  mapAPICommentToModel(apiComment, isReply = false, parentId = null) {
    const snippet = apiComment.snippet;
    const videoId = snippet.videoId;

    // Determine if author is channel owner
    const isChannelOwner = this.videoChannelId &&
      snippet.authorChannelId?.value === this.videoChannelId;

    // Format relative time from ISO date
    const publishedTime = this.formatRelativeTime(snippet.publishedAt);

    // Build badges array
    const badges = [];
    if (isChannelOwner) {
      badges.push('OWNER');
    }

    return new Comment({
      id: apiComment.id,
      author: snippet.authorDisplayName,
      authorUrl: snippet.authorChannelUrl || '',
      authorThumbnail: snippet.authorProfileImageUrl || '',
      text: snippet.textDisplay || snippet.textOriginal,
      likes: snippet.likeCount || 0,
      publishedTime,
      permalink: `https://www.youtube.com/watch?v=${videoId}&lc=${apiComment.id}`,
      isPinned: false, // Not available in API
      isChannelOwner,
      badges,
      hasReplies: false, // Will be set by parent
      replyCount: 0, // Will be set by parent
      replies: [],
      isReply,
      parentId
    });
  }

  /**
   * @private
   * @description Formats ISO date to relative time string
   * @param {string} isoDate - ISO date string
   * @returns {string} Relative time string (e.g., "2 days ago")
   */
  formatRelativeTime(isoDate) {
    if (!isoDate) return '';

    try {
      const date = new Date(isoDate);
      const now = new Date();
      const diffMs = now - date;
      const diffSeconds = Math.floor(diffMs / 1000);
      const diffMinutes = Math.floor(diffSeconds / 60);
      const diffHours = Math.floor(diffMinutes / 60);
      const diffDays = Math.floor(diffHours / 24);
      const diffWeeks = Math.floor(diffDays / 7);
      const diffMonths = Math.floor(diffDays / 30);
      const diffYears = Math.floor(diffDays / 365);

      if (diffYears > 0) {
        return diffYears === 1 ? '1 year ago' : `${diffYears} years ago`;
      }
      if (diffMonths > 0) {
        return diffMonths === 1 ? '1 month ago' : `${diffMonths} months ago`;
      }
      if (diffWeeks > 0) {
        return diffWeeks === 1 ? '1 week ago' : `${diffWeeks} weeks ago`;
      }
      if (diffDays > 0) {
        return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
      }
      if (diffHours > 0) {
        return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
      }
      if (diffMinutes > 0) {
        return diffMinutes === 1 ? '1 minute ago' : `${diffMinutes} minutes ago`;
      }
      return 'Just now';
    } catch (error) {
      return isoDate;
    }
  }

  /**
   * @private
   * @description Extracts video metadata
   * @param {string} videoId - Video ID
   * @param {Object|null} videoDetails - Video details from API
   * @returns {Promise<VideoMetadata>} Video metadata
   */
  async extractVideoMetadata(videoId, videoDetails = null) {
    console.log('[YouTubeAPIExtractor] Extracting video metadata...');

    try {
      // Try to get title from DOM first (more accurate for current page)
      const title = document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent?.trim()
        || videoDetails?.title
        || document.title
        || 'Unknown Title';

      const channelElement = document.querySelector('ytd-channel-name#channel-name yt-formatted-string a');
      const channelName = channelElement?.textContent?.trim()
        || videoDetails?.channelTitle
        || 'Unknown Channel';
      const channelUrl = channelElement?.getAttribute('href') || '';

      const viewCountElement = document.querySelector('ytd-video-view-count-renderer span.view-count');
      const viewCount = viewCountElement?.textContent?.trim()
        || (videoDetails?.viewCount ? `${Number(videoDetails.viewCount).toLocaleString()} views` : 'Unknown');

      const uploadDateElement = document.querySelector('ytd-video-primary-info-renderer #info-strings yt-formatted-string');
      const uploadDate = uploadDateElement?.textContent?.trim()
        || (videoDetails?.publishedAt ? new Date(videoDetails.publishedAt).toLocaleDateString() : '');

      const thumbnail = document.querySelector('meta[property="og:image"]')?.getAttribute('content')
        || videoDetails?.thumbnail
        || '';

      return new VideoMetadata({
        videoId,
        title,
        url: window.location.href,
        channelName,
        channelUrl: channelUrl ? `https://www.youtube.com${channelUrl}` : '',
        viewCount,
        uploadDate,
        likeCount: videoDetails?.likeCount || '',
        thumbnail,
        platform: 'youtube'
      });
    } catch (error) {
      console.error('[YouTubeAPIExtractor] Failed to extract video metadata:', error);

      // Return minimal metadata on error
      return new VideoMetadata({
        videoId,
        title: document.title || 'Unknown',
        url: window.location.href,
        platform: 'youtube'
      });
    }
  }

  /**
   * @static
   * @description Tests if an API key is valid
   * @param {string} apiKey - YouTube Data API key to test
   * @returns {Promise<{valid: boolean, error?: string}>} Validation result
   */
  static async testApiKey(apiKey) {
    if (!apiKey) {
      return { valid: false, error: 'API key is required' };
    }

    try {
      // Use a simple API call to test the key
      const url = `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${apiKey}`;
      const response = await fetch(url);

      if (response.ok) {
        return { valid: true };
      }

      const data = await response.json().catch(() => ({}));
      const errorMessage = data.error?.message || `HTTP ${response.status}`;

      if (response.status === 400) {
        return { valid: false, error: 'Invalid API key format' };
      }
      if (response.status === 403) {
        return { valid: false, error: 'API key is invalid or YouTube Data API is not enabled' };
      }

      return { valid: false, error: errorMessage };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }
}
