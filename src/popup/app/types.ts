/**
 * Type definitions for Seryon Chrome Extension
 * Definições de tipos TypeScript para a extensão
 */

export interface Comment {
  id: string;
  author: string;
  text: string;
  likes: number;
  publishedTime: string;
  isChannelOwner: boolean;
  isPinned: boolean;
  isReply: boolean;
  replyCount: number;
  parentId?: string;
}

export interface VideoMetadata {
  videoId: string;
  title: string;
  channelName: string;
  viewCount: string;
  uploadDate: string;
}

export interface CommentStatistics {
  totalComments: number;
  topLevelComments: number;
  totalReplies: number;
  totalLikes: number;
  averageLikes: number;
  pinnedCount: number;
}

export interface ExtractionResult {
  metadata: VideoMetadata;
  comments: Comment[];
  statistics: CommentStatistics;
  extractedAt: string;
  extractionMethod: 'incremental' | 'bulk';
  expectedCount: number | null;
  extractedCount: number;
  countMismatch: boolean;
  storageKey: string;
}

export interface TranslationMessage {
  key: string;
  params?: Record<string, any>;
  hasReasons?: boolean;
  reasonsList?: Array<{ key: string; params: Record<string, any> }>;
}

export interface SyncStatus {
  isSynced: boolean;
  needsResync: boolean;
  message: string | TranslationMessage;
  hoursSinceExtraction?: number;
  extractedCount?: number;
  totalComments?: number;
  currentCommentCount?: number;
  latestExtraction?: ExtractionResult;
}

export interface StorageInfo {
  bytesInUseMB: string;
  quotaMB: string;
  percentUsed: string;
  extractionCount: number;
  totalKeys: number;
  error?: string;
}

export interface PlatformInfo {
  url: string;
  title: string;
  isVideo: boolean;
  platform: string | null;
  isSupported: boolean;
  initialized?: boolean;
  error?: string;
}

export interface ChromeMessageRequest {
  action: string;
  mode?: 'incremental' | 'bulk';
  storageKey?: string;
}

export interface ChromeMessageResponse<T = any> {
  success: boolean;
  result?: T;
  error?: string;
  info?: T;
  history?: T[];
  status?: T;
}

export interface ProgressUpdate {
  message: string;
  progress: number;
  params?: Record<string, any>;
}

export interface ExtractionState {
  isExtracting: boolean;
  progress: number;
  message: string;
  videoId?: string;
  timestamp: number;
}
