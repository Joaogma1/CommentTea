# Models

## Overview

Models are data entities that encapsulate and validate domain objects. They follow the **Entity pattern** with built-in validation, transformation, and serialization logic.

## Core Models

### Comment

**Purpose**: Represents a single comment with all metadata

**Location**: `src/models/Comment.js`

**Structure**:
```javascript
{
  id: string,              // Unique identifier
  author: string,          // Author name
  authorUrl: string,       // Author profile URL
  authorThumbnail: string, // Author avatar URL
  text: string,            // Comment content
  likes: number,           // Normalized like count
  publishedTime: string,   // Relative time (e.g., "2 days ago")
  permalink: string,       // Direct link to comment
  isPinned: boolean,       // Is comment pinned
  isChannelOwner: boolean, // Is author the channel owner
  badges: string[],        // Author badges (e.g., ["OWNER", "MEMBER"])
  hasReplies: boolean,     // Has reply thread
  replyCount: number,      // Number of replies
  replies: Comment[],      // Array of reply comments
  isReply: boolean,        // Is this a reply to another comment
  parentId: string         // Parent comment ID (if reply)
}
```

**Key Features**:

1. **Validation**:
```javascript
if (!id) throw new Error('Comment ID is required');
if (!author) throw new Error('Comment author is required');
if (!text) throw new Error('Comment text is required');
```

2. **Like Normalization**:
```javascript
"1.2K" → 1200
"1M" → 1000000
"42" → 42
```

3. **Serialization**:
```javascript
const comment = new Comment({ id: '123', author: 'John', text: 'Hello' });
const json = comment.toJSON(); // Plain object
const restored = Comment.fromJSON(json); // Comment instance
```

4. **Utility Methods**:
```javascript
comment.getEngagementScore()        // Likes + (replies * 2)
comment.isHighEngagement(threshold) // Likes >= threshold
```

**Usage Example**:
```javascript
const comment = new Comment({
  id: 'abc123',
  author: 'John Doe',
  text: 'Great video!',
  likes: '1.2K', // Will be normalized to 1200
  isPinned: true,
  isChannelOwner: false,
  replies: [
    new Comment({
      id: 'def456',
      author: 'Jane Smith',
      text: 'I agree!',
      isReply: true,
      parentId: 'abc123'
    })
  ]
});

console.log(comment.likes); // 1200
console.log(comment.getEngagementScore()); // 1202 (1200 + 1*2)
```

---

### VideoMetadata

**Purpose**: Represents metadata about a video

**Location**: `src/models/VideoMetadata.js`

**Structure**:
```javascript
{
  videoId: string,      // Unique video identifier
  title: string,        // Video title
  url: string,          // Video URL
  channelName: string,  // Channel name
  channelHandle: string, // Channel handle (@username)
  channelUrl: string,   // Channel URL
  viewCount: string,    // View count (formatted)
  uploadDate: string,   // Upload date/relative time
  likeCount: string,    // Like count (formatted)
  description: string,  // Video description
  duration: number,     // Duration in seconds
  thumbnail: string,    // Thumbnail URL
  platform: string      // Platform name (e.g., 'youtube')
}
```

**Key Features**:

1. **Validation**:
```javascript
if (!videoId) throw new Error('Video ID is required');
if (!title) throw new Error('Video title is required');
if (!url) throw new Error('Video URL is required');
if (!platform) throw new Error('Platform is required');
```

2. **Utility Methods**:
```javascript
metadata.getShortTitle(maxLength) // Truncated title with ...
```

**Usage Example**:
```javascript
const metadata = new VideoMetadata({
  videoId: 'dQw4w9WgXcQ',
  title: 'Rick Astley - Never Gonna Give You Up',
  url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  channelName: 'Rick Astley',
  channelHandle: '@rickastley',
  viewCount: '1.4B',
  platform: 'youtube'
});

console.log(metadata.getShortTitle(30)); // "Rick Astley - Never Gonna..."
```

---

### ExtractionResult

**Purpose**: Wraps complete extraction results with metadata and statistics

**Location**: `src/models/ExtractionResult.js`

**Structure**:
```javascript
{
  platform: string,           // Platform name
  metadata: VideoMetadata,    // Video metadata
  comments: Comment[],        // Array of comments
  extractedAt: string,        // ISO timestamp
  statistics: Object,         // Calculated statistics
  storageKey: string,         // Storage key (if saved)
  status: string,             // 'success' | 'partial' | 'error'
  error: string,              // Error message (if failed)
  extractionMethod: string,   // 'incremental' | 'bulk'
  expectedCount: number,      // Expected comment count (bulk)
  extractedCount: number,     // Actual extracted count (bulk)
  countMismatch: boolean      // Count verification flag (bulk)
}
```

**Statistics Object**:
```javascript
{
  totalComments: number,          // All comments (top-level + replies)
  topLevelComments: number,       // Main comments only
  totalReplies: number,           // All replies
  totalLikes: number,             // Sum of all likes
  averageLikes: number,           // Average likes per comment
  pinnedCount: number,            // Number of pinned comments
  channelOwnerCount: number,      // Comments by channel owner
  commentsWithRepliesCount: number, // Comments that have replies
  mostLikedComment: Object        // Top comment by likes
}
```

**Key Features**:

1. **Automatic Statistics Calculation**:
```javascript
const result = new ExtractionResult({
  platform: 'youtube',
  metadata: videoMetadata,
  comments: [comment1, comment2, ...]
});

// Statistics calculated automatically
console.log(result.statistics.totalLikes);
console.log(result.statistics.averageLikes);
```

2. **Query Methods**:
```javascript
result.getTopComments(10)              // Top 10 by likes
result.getCommentsByAuthor('John')     // Filter by author
result.searchComments('great video')   // Search text
result.isSuccessful()                  // Status check
```

3. **Serialization with Nested Objects**:
```javascript
const json = result.toJSON();
// All nested objects (metadata, comments) serialized recursively

const restored = ExtractionResult.fromJSON(json);
// All nested objects restored as class instances
```

**Usage Example**:
```javascript
const result = new ExtractionResult({
  platform: 'youtube',
  metadata: videoMetadata,
  comments: [comment1, comment2, comment3],
  extractionMethod: 'bulk',
  expectedCount: 445,
  extractedCount: 445,
  countMismatch: false
});

// Automatic statistics
console.log(result.statistics.totalComments);  // 3
console.log(result.statistics.totalLikes);     // Sum of all likes
console.log(result.statistics.mostLikedComment); // Top comment

// Query methods
const topComments = result.getTopComments(5);
const searchResults = result.searchComments('awesome');
const authorComments = result.getCommentsByAuthor('John');

// Status check
if (result.isSuccessful()) {
  console.log('Extraction succeeded!');
}

// Serialization for storage
const json = result.toJSON();
await storage.save('extraction_123', json);
```

## Design Patterns

### Entity Pattern

**Why use it?**
- Encapsulates data and behavior together
- Validation in constructor ensures data integrity
- Methods provide domain-specific operations
- Easy to test and maintain

**Example**:
```javascript
// ❌ BAD: Plain object with no validation
const comment = {
  id: null, // Invalid, but no error thrown
  text: 'Hello'
};

// ✅ GOOD: Entity with validation
const comment = new Comment({
  id: null, // ← Throws error immediately
  text: 'Hello'
});
```

### Data Transfer Object (DTO)

**Why use it?**
- Consistent data structure across layers
- Self-documenting with JSDoc
- Type safety through validation
- Easy serialization/deserialization

**Example**:
```javascript
// Extraction result is DTO between extractor and UI
const result = await extractor.extract();
// Always has consistent structure, regardless of platform
```

## Validation Strategy

### Constructor Validation

All models validate required fields in constructor:

```javascript
constructor({ id, author, text, ... }) {
  if (!id) throw new Error('Comment ID is required');
  if (!author) throw new Error('Comment author is required');
  if (!text) throw new Error('Comment text is required');

  this.id = id;
  this.author = author;
  this.text = text;
}
```

**Benefits**:
- Fail fast - invalid data never created
- Clear error messages
- No need to validate elsewhere

### Data Transformation

Models handle data transformation:

```javascript
// Likes normalization in Comment
this.likes = this._normalizeLikes(likes);

_normalizeLikes(likes) {
  if (likesStr.includes('K')) {
    return Math.round(parseFloat(likesStr.replace('K', '')) * 1000);
  }
  // ... more transformation logic
}
```

**Benefits**:
- Consistent data format
- Transformation logic in one place
- Easy to test

## Serialization

### toJSON() Method

Converts instance to plain object:

```javascript
toJSON() {
  return {
    id: this.id,
    author: this.author,
    text: this.text,
    replies: this.replies.map(r => r.toJSON ? r.toJSON() : r),
    // ... all fields
  };
}
```

### fromJSON() Static Method

Restores instance from plain object:

```javascript
static fromJSON(data) {
  const replies = (data.replies || []).map(r => Comment.fromJSON(r));
  return new Comment({ ...data, replies });
}
```

**Usage**:
```javascript
// Save to storage
const json = comment.toJSON();
await chrome.storage.local.set({ key: json });

// Load from storage
const data = await chrome.storage.local.get('key');
const comment = Comment.fromJSON(data.key);
```

## Best Practices

### 1. Always Use Constructors

```javascript
// ❌ BAD: Plain object
const comment = { id: '123', author: 'John', text: 'Hello' };

// ✅ GOOD: Model instance
const comment = new Comment({ id: '123', author: 'John', text: 'Hello' });
```

### 2. Validate at Creation

```javascript
// Validation happens in constructor
try {
  const comment = new Comment({ id: null }); // Throws immediately
} catch (error) {
  console.error('Invalid comment:', error.message);
}
```

### 3. Use Utility Methods

```javascript
// ❌ BAD: Manual calculation
const score = comment.likes + (comment.replyCount * 2);

// ✅ GOOD: Use utility method
const score = comment.getEngagementScore();
```

### 4. Serialize for Storage

```javascript
// ❌ BAD: Store instance directly
await storage.save('key', comment); // May not serialize properly

// ✅ GOOD: Convert to JSON first
await storage.save('key', comment.toJSON());
```

### 5. Restore from JSON

```javascript
// ❌ BAD: Use plain object
const comment = data.comment; // No methods available

// ✅ GOOD: Restore as instance
const comment = Comment.fromJSON(data.comment); // Has all methods
```

## Testing Models

### Unit Test Example

```javascript
describe('Comment', () => {
  test('validates required fields', () => {
    expect(() => {
      new Comment({ author: 'John', text: 'Hello' }); // Missing id
    }).toThrow('Comment ID is required');
  });

  test('normalizes likes correctly', () => {
    const comment = new Comment({
      id: '123',
      author: 'John',
      text: 'Hello',
      likes: '1.2K'
    });

    expect(comment.likes).toBe(1200);
  });

  test('serialization round-trip', () => {
    const original = new Comment({ id: '123', author: 'John', text: 'Hello' });
    const json = original.toJSON();
    const restored = Comment.fromJSON(json);

    expect(restored.id).toBe(original.id);
    expect(restored.author).toBe(original.author);
    expect(restored.text).toBe(original.text);
  });
});
```

## Extending Models

### Adding New Fields

1. Update constructor parameters
2. Add validation if required
3. Update toJSON()
4. Update fromJSON() if needed
5. Add utility methods if applicable

**Example**:
```javascript
// Add sentiment field to Comment
constructor({
  id, author, text,
  sentiment = 'neutral', // New field with default
  ...
}) {
  // Validate if needed
  const validSentiments = ['positive', 'negative', 'neutral'];
  if (!validSentiments.includes(sentiment)) {
    throw new Error('Invalid sentiment value');
  }

  this.sentiment = sentiment;
}

// Update toJSON()
toJSON() {
  return {
    // ... existing fields
    sentiment: this.sentiment
  };
}

// Add utility method
isPositive() {
  return this.sentiment === 'positive';
}
```

## Related Documentation

- [Architecture Overview](overview.md) - Full system architecture
- [Services](services.md) - How services use models
- [Extractors](extractors.md) - How extractors create models
- [Storage](storage.md) - How models are persisted

## Summary

Models in Seryon:
- ✅ Validate data at creation
- ✅ Transform data consistently
- ✅ Provide utility methods
- ✅ Support serialization
- ✅ Follow Entity pattern
- ✅ Are fully tested
- ✅ Are easy to extend

They form the foundation of type safety and data integrity in the application.
