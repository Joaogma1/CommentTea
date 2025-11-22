# Services

## Overview

The Service layer orchestrates business logic and coordinates between extractors, storage, and the UI. It implements the **Facade pattern** to provide a simple, unified API.

## CommentExtractionService

**Purpose**: Main service coordinating all extraction operations

**Location**: `src/services/CommentExtractionService.js`

**Pattern**: Facade Pattern

### Why Facade Pattern?

The Facade pattern simplifies complex subsystem interactions:

```
Without Facade:
UI → Detects Platform
UI → Selects Extractor
UI → Runs Extraction
UI → Processes Results
UI → Saves to Storage
UI → Handles Errors

With Facade:
UI → service.extractComments(mode)
     └── Service handles everything
```

**Benefits**:
- UI code stays simple
- Complex orchestration hidden
- Easy to change internal implementation
- Single point of control

### Architecture

```javascript
CommentExtractionService
├── Constructor(storage)
│   ├── Initializes storage adapter
│   ├── Registers available extractors
│   └── Sets up progress callback
│
├── Public API
│   ├── extractComments(mode)      // Main extraction method
│   ├── getHistory()                // Retrieve all extractions
│   ├── getHistoryForCurrentVideo() // Video-specific history
│   ├── getExtraction(key)          // Get specific extraction
│   ├── deleteExtraction(key)       // Delete extraction
│   ├── clearHistory()              // Clear all
│   ├── getStorageInfo()            // Storage stats
│   ├── cleanOldExtractions(keep)   // Cleanup old data
│   ├── isSupportedPage()           // Check platform support
│   ├── getDetectedPlatform()       // Get platform name
│   ├── checkSyncStatus()           // Check sync status
│   └── onProgress(callback)        // Register progress callback
│
└── Private Methods
    └── _notifyProgress(msg, pct)   // Send progress updates
```

### Constructor

```javascript
constructor(storage) {
  this.storage = storage;  // IStorage interface

  // Extensible array of extractors
  this.extractors = [
    new YouTubeExtractor(),
    // Future: new TwitterExtractor(),
    // Future: new RedditExtractor(),
  ];

  this.progressCallback = null;
  this.isExtracting = false;
}
```

**Design Decision**: Accepts storage interface (Dependency Inversion Principle)
- Can inject any IStorage implementation
- Easy to test with mock storage
- No tight coupling to chrome.storage

### Main Method: extractComments()

```javascript
async extractComments(mode = 'incremental') {
  // 1. Prevent concurrent extractions
  if (this.isExtracting) {
    throw new Error('Extraction already in progress');
  }

  try {
    this.isExtracting = true;

    // 2. Detect platform
    const extractor = this.extractors.find(e => e.canExtract());
    if (!extractor) {
      throw new Error('No compatible extractor for current page');
    }

    // 3. Register progress callback
    extractor.onProgress((message, progress) => {
      this._notifyProgress(message, progress);
    });

    // 4. Execute extraction (mode-aware)
    let result;
    if (mode === 'bulk' && typeof extractor.extractBulk === 'function') {
      result = await extractor.extractBulk();
    } else {
      result = await extractor.extract();
    }

    // 5. Save to storage
    if (result.isSuccessful()) {
      const storageKey = await this.storage.saveExtraction(result);
      result.storageKey = storageKey;
    }

    return result;

  } finally {
    this.isExtracting = false;
  }
}
```

**Flow**:
1. Validate not already extracting
2. Detect compatible platform
3. Set up progress notifications
4. Execute extraction (incremental or bulk)
5. Save results to storage
6. Return result with storage key

### History Management

#### getHistory()

Retrieves all past extractions:

```javascript
async getHistory() {
  const extractions = await this.storage.getAllExtractions();

  // Convert plain objects to model instances
  const results = extractions.map(data => ExtractionResult.fromJSON(data));

  return results;
}
```

#### getHistoryForCurrentVideo()

Retrieves extractions for the current video:

```javascript
async getHistoryForCurrentVideo() {
  // 1. Detect platform
  const extractor = this.extractors.find(e => e.canExtract());
  if (!extractor) return [];

  // 2. Extract video metadata only
  const metadata = await extractor.extractVideoMetadata();

  // 3. Query storage by video ID
  const extractions = await this.storage.getExtractionsByVideo(metadata.videoId);

  // 4. Convert to models
  return extractions.map(data => ExtractionResult.fromJSON(data));
}
```

**Use case**: Check if video was already extracted

### Sync Status Checking

#### checkSyncStatus()

Intelligent sync status detection:

```javascript
async checkSyncStatus() {
  // 1. Detect platform and extract current metadata
  const currentMetadata = await extractor.extractVideoMetadata();
  const currentCommentCount = extractor.getExpectedCommentCount();

  // 2. Get past extractions for this video
  const pastExtractions = await this.getHistoryForCurrentVideo();

  if (pastExtractions.length === 0) {
    return { isSynced: false, reason: 'never_synced' };
  }

  // 3. Analyze most recent extraction
  const latestExtraction = pastExtractions[0];
  const hoursSinceExtraction = calculateHours(latestExtraction.extractedAt);

  // 4. Determine if re-sync needed
  let needsResync = false;
  let resyncReasons = [];

  // Reason 1: Old extraction (>24 hours)
  if (hoursSinceExtraction > 24) {
    needsResync = true;
    resyncReasons.push(`Última extração há ${hoursSinceExtraction} horas`);
  }

  // Reason 2: Comment count increased significantly
  if (currentCommentCount > latestExtraction.statistics.topLevelComments) {
    const difference = currentCommentCount - latestExtraction.statistics.topLevelComments;
    const percentageIncrease = (difference / latestExtraction.statistics.topLevelComments) * 100;

    if (difference > 10 && percentageIncrease > 10) {
      needsResync = true;
      resyncReasons.push(`${difference} novos comentários detectados`);
    }
  }

  // Reason 3: Previous extraction failed
  if (latestExtraction.status !== 'success') {
    needsResync = true;
    resyncReasons.push('Extração anterior incompleta');
  }

  return {
    isSynced: true,
    needsResync,
    latestExtraction,
    resyncReasons,
    message: needsResync ? `Re-sincronização recomendada` : `Sincronizado`
  };
}
```

**Smart re-sync logic**:
- Time-based (>24 hours)
- Content-based (>10% more comments)
- Status-based (previous failure)

### Progress Notification

```javascript
_notifyProgress(message, progress) {
  console.log(`[ExtractionService] Progress: ${message} (${Math.round(progress * 100)}%)`);

  // Notify registered callback
  if (this.progressCallback) {
    this.progressCallback(message, progress);
  }

  // Also send to popup via chrome.runtime
  try {
    chrome.runtime.sendMessage({
      type: 'service_progress',
      message,
      progress
    });
  } catch (error) {
    // Silently fail if popup not open
  }
}
```

**Dual notification**:
1. Callback-based (for tests)
2. Message-based (for UI updates)

### Storage Operations

All storage operations delegated to storage adapter:

```javascript
// Save
await this.storage.saveExtraction(result);

// Retrieve
await this.storage.getExtraction(storageKey);

// List
await this.storage.getAllExtractions();

// Delete
await this.storage.deleteExtraction(storageKey);

// Clear
await this.storage.clear();

// Info
await this.storage.getStorageInfo();

// Cleanup
await this.storage.cleanOldExtractions(keepCount);
```

**Benefits**:
- Service doesn't know HOW data is stored
- Easy to swap storage implementation
- Consistent error handling

## Service Design Patterns

### Facade Pattern

**Definition**: Provides a simplified interface to a complex subsystem

**Implementation**:
```javascript
// Complex subsystem:
// - Multiple extractors
// - Storage adapter
// - Progress tracking
// - Error handling

// Simple facade:
const result = await service.extractComments('bulk');
```

### Dependency Injection

**Definition**: Dependencies passed to constructor, not created internally

**Implementation**:
```javascript
// ✅ GOOD: Inject dependency
const storage = new LocalStorageAdapter();
const service = new CommentExtractionService(storage);

// ❌ BAD: Create internally
class CommentExtractionService {
  constructor() {
    this.storage = new LocalStorageAdapter(); // Tight coupling
  }
}
```

**Benefits**:
- Easy to test (inject mocks)
- Easy to swap implementations
- Follows Dependency Inversion Principle

### Strategy Pattern

**Definition**: Select algorithm at runtime from a family of algorithms

**Implementation**:
```javascript
// Service holds multiple extractor strategies
this.extractors = [
  new YouTubeExtractor(),
  new TwitterExtractor(),
];

// Selects appropriate strategy at runtime
const extractor = this.extractors.find(e => e.canExtract());
```

## Usage Examples

### Basic Extraction

```javascript
// Initialize
const storage = new LocalStorageAdapter();
const service = new CommentExtractionService(storage);

// Extract comments
const result = await service.extractComments('bulk');

if (result.isSuccessful()) {
  console.log(`Extracted ${result.statistics.totalComments} comments`);
}
```

### With Progress Tracking

```javascript
// Register progress callback
service.onProgress((message, progress) => {
  console.log(`${message}: ${Math.round(progress * 100)}%`);
  updateProgressBar(progress);
});

// Extract
const result = await service.extractComments('incremental');
```

### Check Before Extracting

```javascript
// Check if already synced
const syncStatus = await service.checkSyncStatus();

if (syncStatus.isSynced && !syncStatus.needsResync) {
  console.log('Video already extracted recently');
  const existing = syncStatus.latestExtraction;
  displayResults(existing);
} else {
  // Extract fresh data
  const result = await service.extractComments('bulk');
  displayResults(result);
}
```

### History Management

```javascript
// Get all history
const history = await service.getHistory();
console.log(`${history.length} extractions in history`);

// Get history for current video
const videoHistory = await service.getHistoryForCurrentVideo();
if (videoHistory.length > 0) {
  console.log('This video was extracted before');
}

// Clean old extractions (keep last 10)
const deletedCount = await service.cleanOldExtractions(10);
console.log(`Deleted ${deletedCount} old extractions`);
```

## Error Handling

### Service-Level Errors

```javascript
try {
  const result = await service.extractComments('bulk');
} catch (error) {
  if (error.message.includes('already in progress')) {
    // Extraction already running
  } else if (error.message.includes('No compatible extractor')) {
    // Unsupported platform
  } else {
    // Other error
  }
}
```

### Graceful Degradation

```javascript
// Storage errors don't crash extraction
async getStorageInfo() {
  try {
    return await this.storage.getStorageInfo();
  } catch (error) {
    console.error('Failed to get storage info:', error);
    return { error: error.message }; // Return error object instead
  }
}
```

## Testing Services

### Unit Test with Mocks

```javascript
// Mock storage
class MockStorage {
  constructor() {
    this.data = {};
  }

  async saveExtraction(result) {
    const key = `extraction_${Date.now()}`;
    this.data[key] = result.toJSON();
    return key;
  }

  async getAllExtractions() {
    return Object.values(this.data);
  }
}

// Test
describe('CommentExtractionService', () => {
  test('saves extraction to storage', async () => {
    const mockStorage = new MockStorage();
    const service = new CommentExtractionService(mockStorage);

    // Mock YouTube page
    Object.defineProperty(window.location, 'hostname', {
      value: 'youtube.com'
    });

    const result = await service.extractComments();

    expect(result.storageKey).toBeDefined();
    expect(Object.keys(mockStorage.data).length).toBe(1);
  });
});
```

## Best Practices

### 1. Always Use Service, Not Direct Extractor

```javascript
// ❌ BAD: Call extractor directly
const extractor = new YouTubeExtractor();
const result = await extractor.extract();

// ✅ GOOD: Use service
const result = await service.extractComments();
```

**Why?** Service handles storage, progress, error handling automatically.

### 2. Check Platform Before Extraction

```javascript
if (!service.isSupportedPage()) {
  console.error('Current page not supported');
  return;
}

const platform = service.getDetectedPlatform();
console.log(`Extracting from ${platform}`);
```

### 3. Check Sync Status First

```javascript
const syncStatus = await service.checkSyncStatus();

if (syncStatus.needsResync) {
  console.log('Re-sync recommended:', syncStatus.resyncReasons);
}
```

### 4. Handle Progress Updates

```javascript
service.onProgress((message, progress) => {
  // Update UI with progress
  document.getElementById('progress').style.width = `${progress * 100}%`;
  document.getElementById('status').textContent = message;
});
```

### 5. Clean Up Old Data

```javascript
// Periodically clean old extractions
setInterval(async () => {
  await service.cleanOldExtractions(20); // Keep last 20
}, 24 * 60 * 60 * 1000); // Daily
```

## Related Documentation

- [Architecture Overview](overview.md) - Full system architecture
- [Models](models.md) - Data models used by services
- [Extractors](extractors.md) - Extractor implementations
- [Storage](storage.md) - Storage adapters

## Summary

CommentExtractionService:
- ✅ Implements Facade pattern
- ✅ Coordinates extractors and storage
- ✅ Provides simple, unified API
- ✅ Handles progress notifications
- ✅ Manages extraction history
- ✅ Checks sync status intelligently
- ✅ Easy to test with dependency injection
- ✅ Follows SOLID principles

The service layer abstracts away complexity and provides a clean API for the UI layer.
