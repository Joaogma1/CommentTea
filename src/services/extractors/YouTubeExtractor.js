import { Comment } from '../../models/Comment.js';
import { ExtractionResult } from '../../models/ExtractionResult.js';
import { VideoMetadata } from '../../models/VideoMetadata.js';
import { DOMHelpers } from '../../utils/DOMHelpers.js';
import { ScrollController } from '../../utils/ScrollController.js';
import { YouTubeLoadingDetector } from '../../utils/YouTubeLoadingDetector.js';
import { BaseExtractor } from './BaseExtractor.js';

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

      // Contagem e ordenação de comentários
      commentCount: 'ytd-comments-header-renderer h2#count yt-formatted-string span',
      sortDropdown: 'ytd-comments-header-renderer yt-sort-filter-sub-menu-renderer tp-yt-paper-button#label',
      sortMenu: 'tp-yt-paper-listbox#menu',
      sortMenuItem: 'tp-yt-paper-item',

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
      this.notifyProgress('Seção de comentários carregada', 0.1);

      // 2. Ordena comentários por "Mais recentes primeiro" para consistência
      this.notifyProgress('Ordenando por mais recentes...', 0.12);
      const sortSuccess = await this.sortByNewest();
      if (sortSuccess) {
        console.log('[YouTubeExtractor] Successfully sorted by newest');
      } else {
        console.warn('[YouTubeExtractor] Failed to sort, continuing with current order');
      }

      // 3. Auto-scroll para carregar todos os comentários
      await this.loadAllComments();
      this.notifyProgress('Todos os comentários carregados', 0.4);

      // 4. Expande todos os threads de respostas
      await this.expandAllReplies();
      this.notifyProgress('Respostas expandidas', 0.6);

      // 5. Extrai todos os dados dos comentários
      const comments = await this.extractCommentData();
      this.notifyProgress('Comentários extraídos', 0.8);

      // 6. Extrai metadados do vídeo
      const metadata = await this.extractVideoMetadata();
      this.notifyProgress('Metadados extraídos', 0.9);

      // 7. Cria resultado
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
   * @description Performs bulk extraction workflow - loads all comments first, then extracts
   * @returns {Promise<ExtractionResult>} Extraction results with count verification
   */
  async extractBulk() {
    console.log('[YouTubeExtractor] Starting BULK extraction...');
    this.notifyProgress('Iniciando extração em lote...', 0.02);

    try {
      // 1. Aguarda seção de comentários carregar
      await this.waitForCommentsSection();
      this.notifyProgress('Seção de comentários carregada', 0.05);

      // 2. Ordena comentários por "Mais recentes primeiro"
      this.notifyProgress('Ordenando por mais recentes...', 0.08);
      const sortSuccess = await this.sortByNewest();
      if (sortSuccess) {
        console.log('[YouTubeExtractor] Successfully sorted by newest');
      } else {
        console.warn('[YouTubeExtractor] Failed to sort, continuing with current order');
      }

      // 3. Extrai contagem esperada de comentários
      const expectedCount = this.getExpectedCommentCount();
      console.log(`[YouTubeExtractor] Expected comment count: ${expectedCount}`);

      let scrollResult;
      let loadedCount;

      // 4. Scroll até carregar todos os comentários
      // IMPORTANTE: YouTube carrega comentários baseado no scroll da JANELA
      // Não passamos containerSelector para forçar scroll da window

      if (expectedCount > 0) {
        // Usa scrollUntilCount com contagem alvo
        this.notifyProgress(`Carregando ${expectedCount} comentários...`, 0.12);

        const scrollController = new ScrollController();

        // SMART LOADING: Configura detector de loading do YouTube
        const loadingDetector = new YouTubeLoadingDetector();
        loadingDetector.startObserving();

        // Callbacks para logging
        loadingDetector.onLoadingStart(() => {
          console.log('[YouTubeExtractor] YouTube loading started...');
        });

        loadingDetector.onCommentsAdded((count, total) => {
          console.log(`[YouTubeExtractor] YouTube added ${count} comments (total: ${total})`);
        });

        loadingDetector.onLoadingComplete((count) => {
          console.log(`[YouTubeExtractor] YouTube loading complete (batch: ${count})`);
        });

        scrollController.setLoadingDetector(loadingDetector);

        // Registra callback de progresso
        scrollController.onProgress((progress) => {
          const percentage = 0.12 + (progress.progress || 0) * 0.40; // 12% a 52%
          this.notifyProgress(
            `Carregando comentários... (${progress.current}/${progress.target})`,
            percentage
          );
        });

        scrollResult = await scrollController.scrollUntilCount({
          containerSelector: null, // null = scroll da window, necessário para YouTube
          itemSelector: this.selectors.commentThread,
          targetCount: expectedCount,
          maxScrolls: 150,
          delayMs: 1000, // Reduzido! Detector cuida do timing
          stableThreshold: 5,
          timeout: 600000
        });

        // Para o detector
        loadingDetector.stopObserving();

        console.log('[YouTubeExtractor] Scroll result:', scrollResult);
        loadedCount = scrollResult.finalCount;
      } else {
        // Fallback: não conseguimos determinar a contagem, usa scroll padrão
        console.warn('[YouTubeExtractor] Could not determine comment count, using standard scroll');
        this.notifyProgress('Carregando comentários (contagem desconhecida)...', 0.12);

        const scrollController = new ScrollController();

        // SMART LOADING: Configura detector de loading do YouTube
        const loadingDetector = new YouTubeLoadingDetector();
        loadingDetector.startObserving();

        loadingDetector.onLoadingStart(() => {
          console.log('[YouTubeExtractor] YouTube loading started...');
        });

        loadingDetector.onCommentsAdded((count, total) => {
          console.log(`[YouTubeExtractor] YouTube added ${count} comments (total: ${total})`);
        });

        scrollController.setLoadingDetector(loadingDetector);

        // Registra callback de progresso
        scrollController.onProgress((progress) => {
          const percentage = 0.12 + (progress.scrolls / progress.maxScrolls) * 0.40;
          this.notifyProgress(
            `Carregando comentários... (${progress.current} encontrados)`,
            percentage
          );
        });

        loadedCount = await scrollController.scrollToLoadAll({
          containerSelector: null, // null = scroll da window, necessário para YouTube
          itemSelector: this.selectors.commentThread,
          maxScrolls: 150,
          delayMs: 1000, // Reduzido! Detector cuida do timing
          stableThreshold: 5
        });

        // Para o detector
        loadingDetector.stopObserving();

        scrollResult = {
          success: true,
          finalCount: loadedCount,
          targetCount: expectedCount,
          scrolls: 0,
          reason: 'standard_scroll'
        };
      }

      console.log(`[YouTubeExtractor] Loaded ${loadedCount} comment threads`);

      if (scrollResult.success) {
        this.notifyProgress(`Todos os ${loadedCount} comentários carregados!`, 0.52);
      } else {
        this.notifyProgress(`Carregados ${loadedCount} de ${expectedCount} comentários`, 0.52);
        console.warn(`[YouTubeExtractor] Could not load all comments. Expected: ${expectedCount}, Loaded: ${loadedCount}, Reason: ${scrollResult.reason}`);

        // Guard rail: Se a contagem não bate e não atingimos o fim do scroll, avisa
        if (scrollResult.reason !== 'reached_end' && loadedCount < expectedCount) {
          console.warn(`[YouTubeExtractor] WARNING: Extraction may be incomplete. Consider increasing maxScrolls or checking network connection.`);
        }
      }

      // 5. Expande todos os threads de respostas
      this.notifyProgress('Expandindo respostas...', 0.55);
      await this.expandAllReplies();
      this.notifyProgress('Respostas expandidas', 0.70);

      // 6. Extrai todos os dados dos comentários (em lote)
      this.notifyProgress('Extraindo dados dos comentários...', 0.72);
      const comments = await this.extractCommentData();

      // Contagem detalhada: YouTube mostra o total (top-level + replies)
      const extractedCount = comments.length; // Total: top-level + replies
      const topLevelCount = comments.filter(c => !c.isReply).length;
      const replyCount = comments.filter(c => c.isReply).length;

      // Extrai IDs de todos os comentários para rastreamento
      const extractedCommentIds = comments.map(c => c.id);

      console.log(`[YouTubeExtractor] Extracted ${extractedCount} total comments (${topLevelCount} top-level + ${replyCount} replies)`);
      this.notifyProgress('Comentários extraídos', 0.85);

      // 7. Extrai metadados do vídeo
      const metadata = await this.extractVideoMetadata();
      this.notifyProgress('Metadados extraídos', 0.92);

      // 8. Verifica se a contagem bate (compara com total de comentários)
      const countMismatch = expectedCount > 0 && extractedCount !== expectedCount;
      const missingCount = expectedCount > 0 ? Math.max(0, expectedCount - extractedCount) : 0;

      if (countMismatch) {
        console.warn(`[YouTubeExtractor] Count mismatch! Expected: ${expectedCount}, Extracted: ${extractedCount}, Missing: ${missingCount}`);
      } else if (expectedCount > 0) {
        console.log(`[YouTubeExtractor] ✓ Count match! All ${extractedCount} comments extracted successfully`);
      }

      // 9. Cria resultado com metadados detalhados de contagem
      const result = new ExtractionResult({
        platform: this.getPlatformName(),
        metadata,
        comments,
        extractedAt: new Date().toISOString(),
        status: 'success',
        // Adiciona metadados específicos do bulk extraction
        extractionMethod: 'bulk',
        expectedCount: expectedCount,
        extractedCount: extractedCount,
        extractedTopLevelCount: topLevelCount,
        extractedReplyCount: replyCount,
        missingCount: missingCount,
        countMismatch: countMismatch,
        extractedCommentIds: extractedCommentIds
      });

      this.notifyProgress('Extração em lote concluída!', 1.0);
      console.log(`[YouTubeExtractor] Bulk extraction complete: ${extractedCount}/${expectedCount} comments (${topLevelCount} top-level + ${replyCount} replies)`);

      return result;
    } catch (error) {
      console.error('[YouTubeExtractor] Bulk extraction failed:', error);
      this.notifyProgress(`Erro: ${error.message}`, 1.0);

      // Retorna resultado parcial com erro
      return new ExtractionResult({
        platform: this.getPlatformName(),
        metadata: await this.extractVideoMetadata(),
        comments: [],
        extractedAt: new Date().toISOString(),
        status: 'error',
        error: error.message,
        extractionMethod: 'bulk'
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

    // SMART LOADING: Configura detector de loading do YouTube
    const loadingDetector = new YouTubeLoadingDetector();
    loadingDetector.startObserving();

    loadingDetector.onCommentsAdded((count, total) => {
      console.log(`[YouTubeExtractor] YouTube added ${count} comments (total: ${total})`);
    });

    scrollController.setLoadingDetector(loadingDetector);

    // Registra callback de progresso
    scrollController.onProgress((progress) => {
      const percentage = 0.15 + (progress.scrolls / progress.maxScrolls) * 0.25;
      this.notifyProgress(
        `Carregando comentários... (${progress.current} encontrados)`,
        percentage
      );
    });

    const totalLoaded = await scrollController.scrollToLoadAll({
      containerSelector: null, // null = scroll da window, necessário para YouTube
      itemSelector: this.selectors.commentThread,
      maxScrolls: 100,
      delayMs: 1000, // Reduzido! Detector cuida do timing
      stableThreshold: 5
    });

    // Para o detector
    loadingDetector.stopObserving();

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

  /**
   * @description Extrai a contagem esperada de comentários da UI do YouTube
   * @returns {number} Número esperado de comentários
   */
  getExpectedCommentCount() {
    try {
      console.log('[YouTubeExtractor] Extracting expected comment count...');

      const countElements = document.querySelectorAll(this.selectors.commentCount);

      if (countElements.length === 0) {
        console.warn('[YouTubeExtractor] Comment count element not found');
        return 0;
      }

      // O primeiro span geralmente contém o número
      const countText = DOMHelpers.getText(countElements[0], '0');
      console.log('[YouTubeExtractor] Raw count text:', countText);

      // Remove caracteres não numéricos e converte
      const cleanText = countText.replace(/[^\d,\.]/g, '').replace(',', '').replace('.', '');
      const count = parseInt(cleanText, 10);

      // Verifica se o texto contém indicadores de milhares/milhões
      if (countText.toUpperCase().includes('K')) {
        const num = parseFloat(countText.replace(/[^\d\.]/g, ''));
        return Math.round(num * 1000);
      }
      if (countText.toUpperCase().includes('M')) {
        const num = parseFloat(countText.replace(/[^\d\.]/g, ''));
        return Math.round(num * 1000000);
      }

      const finalCount = isNaN(count) ? 0 : count;
      console.log(`[YouTubeExtractor] Expected comment count: ${finalCount}`);

      return finalCount;
    } catch (error) {
      console.error('[YouTubeExtractor] Failed to extract comment count:', error);
      return 0;
    }
  }

  /**
   * @private
   * @description Ordena os comentários por "Mais recentes primeiro"
   * @returns {Promise<boolean>} True se ordenação foi bem-sucedida
   */
  async sortByNewest() {
    try {
      console.log('[YouTubeExtractor] Sorting comments by newest first...');

      // Aguarda o dropdown estar disponível
      await DOMHelpers.waitForElement(this.selectors.sortDropdown, 10000);

      const sortButton = document.querySelector(this.selectors.sortDropdown);
      if (!sortButton) {
        console.warn('[YouTubeExtractor] Sort dropdown not found');
        return false;
      }

      // Verifica se já está ordenado por "Newest first"
      const currentSort = DOMHelpers.getText(sortButton).toLowerCase();
      console.log('[YouTubeExtractor] Current sort:', currentSort);

      if (currentSort.includes('newest') || currentSort.includes('recentes') || currentSort.includes('mais recentes')) {
        console.log('[YouTubeExtractor] Already sorted by newest');
        return true;
      }

      // Clica no dropdown para abrir o menu
      console.log('[YouTubeExtractor] Clicking sort dropdown...');
      sortButton.click();
      await this.delay(800); // Aumentado de 500 para 800ms

      // Aguarda o menu aparecer com seletor correto
      await DOMHelpers.waitForElement(this.selectors.sortMenu, 5000);
      await this.delay(500); // Aumentado de 300 para 500ms

      // Busca a opção "Newest" / "Mais recentes"
      const menu = document.querySelector(this.selectors.sortMenu);
      if (!menu) {
        console.warn('[YouTubeExtractor] Sort menu not found');
        return false;
      }

      const menuItems = menu.querySelectorAll(this.selectors.sortMenuItem);
      console.log(`[YouTubeExtractor] Found ${menuItems.length} sort options in menu`);

      let newestOption = null;
      for (const item of menuItems) {
        const itemText = DOMHelpers.getText(item).toLowerCase().trim();
        console.log('[YouTubeExtractor] Sort option text:', itemText);

        // YouTube usa apenas "Newest" ou "Top" como primeiro texto
        if (itemText.startsWith('newest') ||
            itemText.startsWith('mais recentes') ||
            itemText.includes('newest first')) {
          newestOption = item;
          console.log('[YouTubeExtractor] Found "Newest" option!');
          break;
        }
      }

      if (!newestOption) {
        console.warn('[YouTubeExtractor] "Newest" option not found in menu');
        // Tenta fechar o menu clicando fora
        document.body.click();
        await this.delay(300);
        return false;
      }

      // Clica na opção "Newest"
      console.log('[YouTubeExtractor] Clicking "Newest" option...');
      newestOption.click();

      // Aguarda os comentários recarregarem (tempo aumentado)
      await this.delay(3000); // Aumentado de 2000 para 3000ms

      // Aguarda pelo menos 1 comentário carregar novamente
      await DOMHelpers.waitForElements(this.selectors.commentThread, 1, 10000);

      console.log('[YouTubeExtractor] Successfully sorted by newest first');
      return true;
    } catch (error) {
      console.error('[YouTubeExtractor] Failed to sort comments:', error);
      return false;
    }
  }
}
