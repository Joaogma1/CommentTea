# Extractors

## Overview

Extractors are platform-specific components that handle comment extraction from different social media platforms. They implement the **Template Method pattern** with a common interface.

## Extractor Pattern

### Interface: IExtractor

**Purpose**: Contract that all extractors must implement

**Location**: `src/services/extractors/IExtractor.js`

```javascript
class IExtractor {
  // Check if current page is supported
  canExtract(): boolean

  // Extract comments from page
  async extract(): Promise<ExtractionResult>

  // Get platform identifier
  getPlatformName(): string

  // Register progress callback
  onProgress(callback: Function): void
}
```

### Base Class: BaseExtractor

**Purpose**: Provides common functionality for all extractors

**Location**: `src/services/extractors/BaseExtractor.js`

**Pattern**: Template Method Pattern

```javascript
class BaseExtractor extends IExtractor {
  // Shared functionality
  - Progress notification
  - Delay utilities
  - Element waiting
  - Safe text extraction
  - Safe attribute extraction
}
```

**Provided Methods**:
- `onProgress(callback)` - Register progress callback
- `notifyProgress(message, progress)` - Send progress update
- `delay(ms)` - Create async delay
- `waitForElement(selector, timeout)` - Wait for DOM element
- `safeTextExtract(element, selector, default)` - Extract text safely
- `safeAttributeExtract(element, selector, attr, default)` - Extract attribute safely

### Concrete Extractor: YouTubeExtractor

**Purpose**: YouTube-specific extraction implementation

**Location**: `src/services/extractors/YouTubeExtractor.js`

## YouTubeExtractor Architecture

```javascript
YouTubeExtractor extends BaseExtractor
├── canExtract()               // Checks if current page is YouTube video
├── extract()                  // Incremental extraction (scroll & extract)
├── extractBulk()              // Bulk extraction (scroll all, then extract)
├── extractVideoMetadata()     // Extract video information
├── getPlatformName()          // Returns 'youtube'
│
├── Private: YouTube-specific methods
│   ├── sortByNewest()         // Sort comments by newest first
│   ├── getExpectedCommentCount() // Get comment count from UI
│   ├── _expandAllReplies()    // Expand all "View replies" buttons
│   ├── _extractComment()      // Parse single comment element
│   ├── _extractCommentId()    // Extract comment ID from permalink
│   └── _extractLikes()        // Extract and normalize like count
│
└── Selectors Configuration
    - commentCount            // Comment count selector
    - sortDropdown            // Sort dropdown selector
    - newestOption            // "Newest first" option
    - commentElement          // Individual comment selector
    - ...and more
```

### Platform Detection

```javascript
canExtract() {
  const hostname = window.location.hostname;
  const pathname = window.location.pathname;

  // Must be YouTube and a video page
  return (hostname.includes('youtube.com') || hostname.includes('youtu.be'))
      && pathname.includes('/watch');
}
```

### Extraction Modes

#### Incremental Mode (extract())

**How it works**:
1. Scroll to load comments
2. Extract visible comments
3. Repeat until all loaded

**Advantages**:
- Progressive results
- Lower memory usage

**Disadvantages**:
- Slower
- May miss comments if scrolling too fast

```javascript
async extract() {
  this.notifyProgress('Carregando comentários...', 0.1);

  // Scroll to load all comments
  const scrollResult = await this.scrollController.scrollUntilNoMore({
    itemSelector: this.selectors.commentElement,
    scrollDelay: 2000
  });

  this.notifyProgress('Expandindo respostas...', 0.5);

  // Expand all reply threads
  await this._expandAllReplies();

  this.notifyProgress('Extraindo comentários...', 0.7);

  // Extract all comments
  const comments = await this._extractAllComments();

  // Extract video metadata
  const metadata = await this.extractVideoMetadata();

  // Return result
  return new ExtractionResult({
    platform: 'youtube',
    metadata,
    comments,
    extractionMethod: 'incremental'
  });
}
```

#### Bulk Mode (extractBulk())

**How it works**:
1. Sort by "Newest first"
2. Get expected comment count
3. Scroll until count reached
4. Extract all at once

**Advantages**:
- Faster (~30s faster for 500+ comments)
- More accurate count verification
- Ordered by recency

**Disadvantages**:
- Higher memory usage during scroll
- All-or-nothing approach

```javascript
async extractBulk() {
  this.notifyProgress('Ordenando por mais recentes...', 0.05);

  // 1. Sort by newest first
  await this.sortByNewest();

  // 2. Get expected comment count
  const expectedCount = this.getExpectedCommentCount();
  this.notifyProgress(`Meta: ${expectedCount} comentários`, 0.1);

  // 3. Scroll until target reached
  const scrollResult = await this.scrollController.scrollUntilCount({
    itemSelector: this.selectors.commentElement,
    targetCount: expectedCount,
    onProgress: (current, target) => {
      chrome.runtime.sendMessage({
        type: 'scroll_progress',
        current,
        target
      });
    }
  });

  this.notifyProgress('Expandindo respostas...', 0.6);

  // 4. Expand all replies
  await this._expandAllReplies();

  this.notifyProgress('Extraindo em lote...', 0.8);

  // 5. Extract all comments
  const comments = await this._extractAllComments();

  // 6. Count verification
  const topLevelCount = comments.filter(c => !c.isReply).length;
  const countMismatch = expectedCount > 0 && topLevelCount !== expectedCount;

  const metadata = await this.extractVideoMetadata();

  return new ExtractionResult({
    platform: 'youtube',
    metadata,
    comments,
    extractionMethod: 'bulk',
    expectedCount,
    extractedCount: topLevelCount,
    countMismatch
  });
}
```

### Comment Parsing

```javascript
_extractComment(commentElement, parentId = null) {
  try {
    // Extract all comment fields using selectors
    const id = this._extractCommentId(commentElement);
    const author = this.safeTextExtract(commentElement, this.selectors.author);
    const text = this.safeTextExtract(commentElement, this.selectors.text);
    const likes = this._extractLikes(commentElement);
    const publishedTime = this.safeTextExtract(commentElement, this.selectors.time);
    const permalink = this.safeAttributeExtract(commentElement, this.selectors.permalink, 'href');

    // Detect special comment types
    const isPinned = commentElement.querySelector(this.selectors.pinnedBadge) !== null;
    const isChannelOwner = commentElement.querySelector(this.selectors.ownerBadge) !== null;

    // Extract badges
    const badges = [];
    if (isChannelOwner) badges.push('OWNER');
    if (isPinned) badges.push('PINNED');

    // Check for replies
    const replyCount = this._extractReplyCount(commentElement);
    const hasReplies = replyCount > 0;

    // Extract reply comments
    let replies = [];
    if (hasReplies) {
      const replyElements = commentElement.querySelectorAll(this.selectors.replyElement);
      replies = Array.from(replyElements).map(el => this._extractComment(el, id));
    }

    // Create Comment model
    return new Comment({
      id,
      author,
      text,
      likes,
      publishedTime,
      permalink,
      isPinned,
      isChannelOwner,
      badges,
      hasReplies,
      replyCount,
      replies,
      isReply: parentId !== null,
      parentId
    });

  } catch (error) {
    console.error('Failed to extract comment:', error);
    return null;
  }
}
```

### YouTube Selectors

**Critical**: These selectors depend on YouTube's DOM structure

```javascript
this.selectors = {
  // Comment structure
  commentElement: 'ytd-comment-thread-renderer',
  replyElement: 'ytd-comment-renderer#comment',

  // Comment content
  author: '#author-text',
  text: '#content-text',
  likes: '#vote-count-middle',
  time: '#published-time-text a',
  permalink: '#published-time-text a',

  // Special indicators
  pinnedBadge: 'ytd-pinned-comment-badge-renderer',
  ownerBadge: '.badge-style-type-creator-heart',
  memberBadge: '.yt-channel-member-badge-renderer',

  // UI controls
  sortDropdown: '#sort-menu-button',
  newestOption: 'tp-yt-paper-item:first-child',
  commentCount: 'ytd-comments-header-renderer #count',

  // Reply controls
  showRepliesButton: '#more-replies button',
};
```

**Maintenance**: When YouTube updates their DOM, these selectors need updating.

## Adding New Platform Extractors

### Step-by-Step Guide

#### 1. Create New Extractor Class

```javascript
// src/services/extractors/TwitterExtractor.js
import { BaseExtractor } from './BaseExtractor.js';
import { Comment } from '../../models/Comment.js';
import { VideoMetadata } from '../../models/VideoMetadata.js';
import { ExtractionResult } from '../../models/ExtractionResult.js';

export class TwitterExtractor extends BaseExtractor {
  constructor() {
    super();

    // Define Twitter-specific selectors
    this.selectors = {
      tweetElement: '[data-testid="tweet"]',
      author: '[data-testid="User-Name"]',
      text: '[data-testid="tweetText"]',
      likes: '[data-testid="like"]',
      // ... more selectors
    };
  }

  canExtract() {
    // Check if current page is Twitter
    return window.location.hostname.includes('twitter.com') ||
           window.location.hostname.includes('x.com');
  }

  async extract() {
    this.notifyProgress('Starting Twitter extraction...', 0.1);

    // 1. Scroll to load all tweets
    // 2. Extract tweets
    // 3. Create models
    // 4. Return ExtractionResult

    return new ExtractionResult({
      platform: 'twitter',
      metadata: twitterMetadata,
      comments: tweets
    });
  }

  getPlatformName() {
    return 'twitter';
  }
}
```

#### 2. Register in Service

```javascript
// src/services/CommentExtractionService.js
import { TwitterExtractor } from './extractors/TwitterExtractor.js';

constructor(storage) {
  this.extractors = [
    new YouTubeExtractor(),
    new TwitterExtractor(), // Add here
  ];
}
```

#### 3. Update Manifest Permissions

```javascript
// vite.config.js
host_permissions: [
  "https://www.youtube.com/*",
  "https://youtube.com/*",
  "https://twitter.com/*",   // Add Twitter
  "https://x.com/*",         // Add X.com
]

content_scripts: [{
  matches: [
    "https://www.youtube.com/*",
    "https://youtube.com/*",
    "https://twitter.com/*",   // Add Twitter
    "https://x.com/*",         // Add X.com
  ]
}]
```

#### 4. Test

```javascript
// Navigate to Twitter
// Service automatically detects and uses TwitterExtractor
const result = await service.extractComments();
console.log(result.platform); // 'twitter'
```

## Extractor Best Practices

### 1. Use Safe Extraction Methods

```javascript
// ❌ BAD: Direct access (can throw)
const author = element.querySelector('#author').textContent;

// ✅ GOOD: Safe extraction with default
const author = this.safeTextExtract(element, '#author', 'Unknown');
```

### 2. Handle Missing Elements

```javascript
_extractComment(element) {
  try {
    // Extract logic
  } catch (error) {
    console.error('Failed to extract comment:', error);
    return null; // Return null for invalid comments
  }
}

// Filter out nulls
const comments = commentElements
  .map(el => this._extractComment(el))
  .filter(c => c !== null);
```

### 3. Use Progress Notifications

```javascript
this.notifyProgress('Loading comments...', 0.1);
// ... do work
this.notifyProgress('Extracting...', 0.5);
// ... do work
this.notifyProgress('Complete!', 1.0);
```

### 4. Test Selectors Regularly

```javascript
// In console, test selectors:
document.querySelectorAll('ytd-comment-thread-renderer').length
// Should return comment count
```

### 5. Handle Platform Changes

```javascript
// Add fallback selectors
const author = this.safeTextExtract(element, this.selectors.author) ||
               this.safeTextExtract(element, this.selectors.authorFallback);
```

## Debugging Extractors

### Console Testing

```javascript
// Test selector
document.querySelectorAll('ytd-comment-thread-renderer');

// Test extraction
const el = document.querySelector('ytd-comment-thread-renderer');
const author = el.querySelector('#author-text').textContent.trim();
console.log(author);
```

### Add Debug Logging

```javascript
_extractComment(element) {
  console.log('[Debug] Extracting comment from element:', element);

  const id = this._extractCommentId(element);
  console.log('[Debug] Extracted ID:', id);

  const author = this.safeTextExtract(element, this.selectors.author);
  console.log('[Debug] Extracted author:', author);

  // ... rest of extraction
}
```

### Test on Multiple Videos

Different videos may have:
- Disabled comments
- No comments
- Pinned comments
- Channel owner comments
- Different layouts

## Performance Tips

### 1. Batch DOM Queries

```javascript
// ❌ BAD: Query multiple times
elements.forEach(el => {
  const author = el.querySelector('.author');
  const text = el.querySelector('.text');
});

// ✅ GOOD: Query once
const elements = document.querySelectorAll('.comment');
```

### 2. Minimize Reflows

```javascript
// ❌ BAD: Causes reflow on each iteration
elements.forEach(el => {
  const height = el.offsetHeight; // Reflow!
});

// ✅ GOOD: Batch reflows
const heights = elements.map(el => el.offsetHeight);
```

### 3. Use DocumentFragment

```javascript
// When injecting multiple elements
const fragment = document.createDocumentFragment();
comments.forEach(c => {
  fragment.appendChild(createCommentElement(c));
});
document.body.appendChild(fragment); // Single reflow
```

## Related Documentation

- [Architecture Overview](overview.md) - System architecture
- [Services](services.md) - How services use extractors
- [Models](models.md) - Data models created by extractors
- [ScrollController](../guides/testing-guide.md) - Scrolling utility

## Summary

Extractors:
- ✅ Implement Template Method pattern
- ✅ Extend BaseExtractor for common functionality
- ✅ Implement IExtractor interface
- ✅ Are platform-specific and isolated
- ✅ Use safe extraction methods
- ✅ Provide progress notifications
- ✅ Handle errors gracefully
- ✅ Easy to add new platforms

They enable multi-platform support while keeping platform-specific logic isolated and maintainable.
