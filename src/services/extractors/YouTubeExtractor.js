import { BaseExtractor } from './BaseExtractor.js';
import { Comment } from '../../models/Comment.js';
import { VideoMetadata } from '../../models/VideoMetadata.js';
import { ExtractionResult } from '../../models/ExtractionResult.js';
import { ScrollController } from '../../utils/ScrollController.js';
import { DOMHelpers } from '../../utils/DOMHelpers.js';

/**
 * @class YouTubeExtractor
 * @extends BaseExtractor
 * @description Extracts comments from YouTube video pages with full metadata
 * 
 * Design Decision: YouTube-specific DOM selectors and extraction logic are isolated
 * in this class. This follows the Single Responsibility Principle and makes it easy
 * to update when YouTube changes their DOM structure. The extractor handles the full
 * extraction workflow including scrolling, expanding replies, and extracting metadata.
 */
export class YouTubeExtractor extends BaseExtractor {
  constructor() {
    super();
    
    /**
     * @private
     * @description YouTube-specific DOM selectors
     * Design Decision: Centralized selectors make it easy to update when YouTube changes
     */
    this.selectors = {
      // Seção de comentários
      commentsSection: 'ytd-comments#comments',
      commentThread: 'ytd-comment-thread-renderer',
      
      // Comentário individual
      commentRenderer: 'ytd-comment-view-model',
      authorText: '#author-text span',
      authorLink: '#author-text a',
      authorThumbnail: '#author-thumbnail img',
      contentText: '#content-text',
      publishedTime: '#published-time-text a',
      voteCount: '#vote-count-middle',
      
      // Badges e status
      pinnedBadge: 'ytd-pinned-comment-badge-renderer',
      authorBadge: 'ytd-author-comment-badge-renderer',
      ownerBadge: 'ytd-author-comment-badge-renderer[icon-type="OWNER"]',
      memberBadge: 'ytd-author-comment-badge-renderer[icon-type="MEMBERSHIP"]',
      
      // Respostas
      repliesSection: '#replies',
      repliesRenderer: 'ytd-comment-replies-renderer',
      moreRepliesButton: '#more-replies button, ytd-button-renderer#more-replies button',
      replyCount: '#reply-button-end button',
      
      // Metadados do vídeo
      videoTitle: 'h1.ytd-watch-metadata yt-formatted-string',
      channelName: 'ytd-channel-name#channel-name yt-formatted-string a',
      channelHandle: 'ytd-channel-name#channel-name yt-formatted-string',
      viewCount: 'ytd-video-view-count-renderer span.view-count',
      uploadDate: 'ytd-video-primary-info-renderer #info-strings yt-formatted-string',
      likeButton: 'ytd-toggle-button-renderer#top-level-buttons-computed button',
      descriptionText: 'ytd-text-inline-expander#description yt-formatted-string',
      videoThumbnail: 'meta[property="og:image"]'
    };
  }

  /**
   * @description Checks if current page is a YouTube video page
   * @returns {boolean} True if on a YouTube video page
   */
  canExtract() {
    return window.location.hostname.includes('youtube.com') 
      && window.location.pathname.includes('/watch')
      && !!DOMHelpers.extractYouTubeVideoId(window.location.href);
  }

  /**
   * @description Gets the platform name
   * @returns {string} Platform identifier
   */
  getPlatformName() {
    return 'youtube';
  }

  /**
   * @description Performs the complete extraction workflow
   * @returns {Promise<ExtractionResult>} Extraction results
   */
  async extract() {
    console.log('[YouTubeExtractor] Starting extraction...');
    this.notifyProgress('Iniciando extração...', 0.05);

    try {
      // 1. Aguarda seção de comentários carregar
      await this.waitForCommentsSection();
      this.notifyProgress('Seção de comentários carregada', 0.15);

      // 2. Auto-scroll para carregar todos os comentários
      await this.loadAllComments();
      this.notifyProgress('Todos os comentários carregados', 0.4);

      // 3. Expande todos os threads de respostas
      await this.expandAllReplies();
      this.notifyProgress('Respostas expandidas', 0.6);

      // 4. Extrai todos os dados dos comentários
      const comments = await this.extractCommentData();
      this.notifyProgress('Comentários extraídos', 0.8);

      // 5. Extrai metadados do vídeo
      const metadata = await this.extractVideoMetadata();
      this.notifyProgress('Metadados extraídos', 0.9);

      // 6. Cria resultado
      const result = new ExtractionResult({
        platform: this.getPlatformName(),
        metadata,
        comments,
        extractedAt: new Date().toISOString(),
        status: 'success'
      });

      this.notifyProgress('Extração concluída!', 1.0);
      console.log(`[YouTubeExtractor] Extraction complete: ${comments.length} comments`);
      
      return result;
    } catch (error) {
      console.error('[YouTubeExtractor] Extraction failed:', error);
      this.notifyProgress(`Erro: ${error.message}`, 1.0);
      
      // Retorna resultado parcial com erro
      return new ExtractionResult({
        platform: this.getPlatformName(),
        metadata: await this.extractVideoMetadata(),
        comments: [],
        extractedAt: new Date().toISOString(),
        status: 'error',
        error: error.message
      });
    }
  }

  /**
   * @private
   * @description Waits for comments section to load
   * @returns {Promise<void>}
   */
  async waitForCommentsSection() {
    console.log('[YouTubeExtractor] Waiting for comments section...');
    
    try {
      // Scroll para a seção de comentários para triggerar o carregamento
      window.scrollTo(0, 800);
      await this.delay(1000);
      
      // Aguarda a seção de comentários aparecer
      await DOMHelpers.waitForElement(this.selectors.commentsSection, 15000);
      
      // Aguarda pelo menos 1 comentário carregar
      await DOMHelpers.waitForElements(this.selectors.commentThread, 1, 10000);
      
      console.log('[YouTubeExtractor] Comments section loaded');
    } catch (error) {
      // Verifica se comentários estão desabilitados
      const disabledMessage = document.querySelector('ytd-message-renderer');
      if (disabledMessage) {
        const messageText = DOMHelpers.getText(disabledMessage);
        if (messageText.includes('turned off') || messageText.includes('disabled')) {
          throw new Error('Comments are disabled for this video');
        }
      }
      
      throw new Error('Failed to load comments section: ' + error.message);
    }
  }

  /**
   * @private
   * @description Auto-scrolls to load all comments
   * @returns {Promise<number>} Total comments loaded
   */
  async loadAllComments() {
    console.log('[YouTubeExtractor] Loading all comments via auto-scroll...');
    
    const scrollController = new ScrollController();
    
    // Registra callback de progresso
    scrollController.onProgress((progress) => {
      const percentage = 0.15 + (progress.scrolls / progress.maxScrolls) * 0.25;
      this.notifyProgress(
        `Carregando comentários... (${progress.current} encontrados)`,
        percentage
      );
    });
    
    const totalLoaded = await scrollController.scrollToLoadAll({
      containerSelector: null,
      itemSelector: this.selectors.commentThread,
      maxScrolls: 50,
      delayMs: 2000,
      stableThreshold: 3
    });
    
    console.log(`[YouTubeExtractor] Loaded ${totalLoaded} comment threads`);
    return totalLoaded;
  }

  /**
   * @private
   * @description Expands all reply threads
   * @returns {Promise<number>} Number of reply threads expanded
   */
  async expandAllReplies() {
    console.log('[YouTubeExtractor] Expanding reply threads...');
    
    const replyButtons = document.querySelectorAll(this.selectors.moreRepliesButton);
    let expandedCount = 0;
    
    for (const button of replyButtons) {
      try {
        // Verifica se botão está visível
        if (DOMHelpers.isVisible(button)) {
          // Scroll até o botão
          button.scrollIntoView({ behavior: 'smooth', block: 'center' });
          await this.delay(300);
          
          // Clica para expandir
          button.click();
          expandedCount++;
          
          // Pequeno delay para carregar
          await this.delay(500);
          
          // Atualiza progresso
          if (expandedCount % 10 === 0) {
            this.notifyProgress(
              `Expandindo respostas... (${expandedCount}/${replyButtons.length})`,
              0.4 + (expandedCount / replyButtons.length) * 0.2
            );
          }
        }
      } catch (error) {
        console.debug(`Failed to expand reply thread: ${error.message}`);
      }
    }
    
    // Aguarda um pouco para todas as respostas carregarem
    await this.delay(2000);
    
    console.log(`[YouTubeExtractor] Expanded ${expandedCount} reply threads`);
    return expandedCount;
  }

  /**
   * @private
   * @description Extracts all comment data
   * @returns {Promise<Comment[]>} Array of extracted comments
   */
  async extractCommentData() {
    console.log('[YouTubeExtractor] Extracting comment data...');
    
    const commentThreads = document.querySelectorAll(this.selectors.commentThread);
    const comments = [];
    
    for (let i = 0; i < commentThreads.length; i++) {
      const thread = commentThreads[i];
      
      try {
        // Extrai comentário principal
        const mainComment = this.extractSingleComment(thread, false);
        if (mainComment) {
          comments.push(mainComment);
          
          // Extrai respostas
          const replies = this.extractReplies(thread, mainComment.id);
          if (replies.length > 0) {
            mainComment.replies = replies;
            mainComment.hasReplies = true;
            mainComment.replyCount = replies.length;
            comments.push(...replies);
          }
        }
      } catch (error) {
        console.debug(`Failed to extract comment ${i}:`, error);
      }
      
      // Atualiza progresso a cada 50 comentários
      if (i % 50 === 0) {
        this.notifyProgress(
          `Extraindo comentários... (${i + 1}/${commentThreads.length})`,
          0.6 + ((i + 1) / commentThreads.length) * 0.2
        );
      }
    }
    
    console.log(`[YouTubeExtractor] Extracted ${comments.length} total comments`);
    return comments;
  }

  /**
   * @private
   * @description Extracts a single comment's data
   * @param {Element} commentElement - Comment DOM element
   * @param {boolean} isReply - Whether this is a reply
   * @param {string|null} parentId - Parent comment ID if reply
   * @returns {Comment|null} Extracted comment or null if failed
   */
  extractSingleComment(commentElement, isReply = false, parentId = null) {
    try {
      // Busca o renderer do comentário (pode estar aninhado)
      const renderer = commentElement.querySelector(this.selectors.commentRenderer) || commentElement;
      
      // Extrai dados básicos
      const author = DOMHelpers.getTextFrom(renderer, this.selectors.authorText, 'Unknown');
      const text = DOMHelpers.getTextFrom(renderer, this.selectors.contentText);
      
      if (!text) {
        return null; // Comentário sem texto (deletado ou erro)
      }
      
      // Extrai URL e ID do autor
      const authorLink = renderer.querySelector(this.selectors.authorLink);
      const authorUrl = DOMHelpers.getAttribute(authorLink, 'href', '');
      
      // Extrai thumbnail do autor
      const authorThumbnail = DOMHelpers.getAttributeFrom(
        renderer, 
        this.selectors.authorThumbnail, 
        'src', 
        ''
      );
      
      // Extrai likes
      const likesText = DOMHelpers.getTextFrom(renderer, this.selectors.voteCount, '0');
      
      // Extrai tempo e permalink
      const timeElement = renderer.querySelector(this.selectors.publishedTime);
      const publishedTime = DOMHelpers.getText(timeElement, '');
      const permalink = DOMHelpers.getAttribute(timeElement, 'href', '');
      
      // Extrai ID do comentário do permalink
      const commentId = this.extractCommentId(permalink);
      
      // Verifica badges
      const isPinned = !!renderer.querySelector(this.selectors.pinnedBadge);
      const isChannelOwner = !!renderer.querySelector(this.selectors.ownerBadge);
      const isMember = !!renderer.querySelector(this.selectors.memberBadge);
      
      const badges = [];
      if (isChannelOwner) badges.push('OWNER');
      if (isMember) badges.push('MEMBER');
      
      // Cria objeto Comment
      return new Comment({
        id: commentId || `comment_${Date.now()}_${Math.random()}`,
        author,
        authorUrl: authorUrl ? `https://www.youtube.com${authorUrl}` : '',
        authorThumbnail,
        text,
        likes: likesText,
        publishedTime,
        permalink: permalink ? `https://www.youtube.com${permalink}` : '',
        isPinned,
        isChannelOwner,
        badges,
        hasReplies: false,
        replyCount: 0,
        replies: [],
        isReply,
        parentId
      });
    } catch (error) {
      console.debug('Failed to extract single comment:', error);
      return null;
    }
  }

  /**
   * @private
   * @description Extracts replies from a comment thread
   * @param {Element} threadElement - Thread DOM element
   * @param {string} parentId - Parent comment ID
   * @returns {Comment[]} Array of reply comments
   */
  extractReplies(threadElement, parentId) {
    const replies = [];
    
    try {
      const repliesSection = threadElement.querySelector(this.selectors.repliesSection);
      if (!repliesSection) {
        return replies;
      }
      
      const replyRenderers = repliesSection.querySelectorAll(this.selectors.commentRenderer);
      
      for (const replyRenderer of replyRenderers) {
        const reply = this.extractSingleComment(replyRenderer, true, parentId);
        if (reply) {
          replies.push(reply);
        }
      }
    } catch (error) {
      console.debug('Failed to extract replies:', error);
    }
    
    return replies;
  }

  /**
   * @private
   * @description Extracts comment ID from permalink
   * @param {string} permalink - Comment permalink URL
   * @returns {string} Comment ID
   */
  extractCommentId(permalink) {
    try {
      const match = permalink.match(/[?&]lc=([^&]+)/);
      return match ? match[1] : '';
    } catch (error) {
      return '';
    }
  }

  /**
   * @private
   * @description Extracts video metadata
   * @returns {Promise<VideoMetadata>} Video metadata
   */
  async extractVideoMetadata() {
    console.log('[YouTubeExtractor] Extracting video metadata...');
    
    try {
      const videoId = DOMHelpers.extractYouTubeVideoId(window.location.href);
      const title = DOMHelpers.getText(
        document.querySelector(this.selectors.videoTitle),
        'Unknown Title'
      );
      
      const channelElement = document.querySelector(this.selectors.channelName);
      const channelName = DOMHelpers.getText(channelElement, 'Unknown Channel');
      const channelUrl = DOMHelpers.getAttribute(channelElement, 'href', '');
      
      const viewCount = DOMHelpers.getTextFrom(
        document,
        this.selectors.viewCount,
        'Unknown'
      );
      
      const uploadDate = DOMHelpers.getTextFrom(
        document,
        this.selectors.uploadDate,
        ''
      );
      
      const thumbnail = DOMHelpers.getAttributeFrom(
        document,
        this.selectors.videoThumbnail,
        'content',
        ''
      );
      
      return new VideoMetadata({
        videoId: videoId || 'unknown',
        title,
        url: window.location.href,
        channelName,
        channelUrl: channelUrl ? `https://www.youtube.com${channelUrl}` : '',
        viewCount,
        uploadDate,
        thumbnail,
        platform: 'youtube'
      });
    } catch (error) {
      console.error('[YouTubeExtractor] Failed to extract video metadata:', error);
      
      // Retorna metadados mínimos em caso de erro
      return new VideoMetadata({
        videoId: DOMHelpers.extractYouTubeVideoId(window.location.href) || 'unknown',
        title: document.title || 'Unknown',
        url: window.location.href,
        platform: 'youtube'
      });
    }
  }
}

