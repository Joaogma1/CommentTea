# Storage

## Overview

The Storage layer handles data persistence using the **Adapter pattern**. It provides a consistent interface for saving and retrieving extraction results, abstracting the underlying storage mechanism.

## Storage Pattern

### Interface: IStorage

**Purpose**: Contract that all storage adapters must implement

**Location**: `src/services/storage/IStorage.js`

```javascript
class IStorage {
  // Save a value to storage
  async save(key: string, value: any): Promise<void>

  // Retrieve a value from storage
  async get(key: string): Promise<any>

  // Remove a value from storage
  async remove(key: string): Promise<void>

  // Get all storage keys
  async getAllKeys(): Promise<string[]>

  // Clear all data from storage
  async clear(): Promise<void>
}
```

**Why Interface?**
- Allows switching storage backends without code changes
- Service layer depends on interface, not implementation
- Easy to test with mock storage
- Follows Dependency Inversion Principle

### Concrete Adapter: LocalStorageAdapter

**Purpose**: Chrome storage.local implementation

**Location**: `src/services/storage/LocalStorageAdapter.js`

## LocalStorageAdapter Architecture

```javascript
LocalStorageAdapter implements IStorage
├── Extraction Management
│   ├── saveExtraction(result)        // Save extraction with auto-generated key
│   ├── getExtraction(key)            // Retrieve specific extraction
│   ├── getAllExtractions()           // Retrieve all extractions
│   ├── getExtractionsByVideo(videoId) // Query by video ID
│   ├── deleteExtraction(key)         // Delete specific extraction
│   └── cleanOldExtractions(keep)     // Cleanup old data
│
├── Generic Storage Operations
│   ├── save(key, value)              // Save any key-value pair
│   ├── get(key)                      // Retrieve by key
│   ├── remove(key)                   // Remove by key
│   ├── getAllKeys()                  // List all keys
│   └── clear()                       // Clear all data
│
└── Storage Information
    └── getStorageInfo()               // Get quota and usage stats
```

## Storage Implementation

### Why chrome.storage.local?

**Chosen over localStorage because**:

| Feature | chrome.storage.local | localStorage |
|---------|---------------------|--------------|
| Quota | 10 MB (QUOTA_BYTES) | 5 MB |
| API | Async (non-blocking) | Sync (blocking) |
| Context | All extension contexts | Origin-specific |
| Performance | Better for large data | Slower for large data |
| Data Type | Any (JSON-serialized) | Strings only |

**Result**: chrome.storage.local is better suited for Chrome extensions.

### Key Format

All extraction keys follow a consistent pattern:

```javascript
`seryon_extraction_${videoId}_${timestamp}`
```

**Example**:
```
seryon_extraction_dQw4w9WgXcQ_1699564800000
```

**Benefits**:
- Easy to query by video ID (prefix search)
- Chronological ordering by timestamp
- Human-readable for debugging
- Unique per extraction

### Saving Extractions

```javascript
async saveExtraction(extractionResult) {
  // 1. Generate unique key
  const videoId = extractionResult.metadata.videoId;
  const timestamp = Date.now();
  const key = `seryon_extraction_${videoId}_${timestamp}`;

  // 2. Convert to JSON (models have toJSON())
  const data = extractionResult.toJSON();

  // 3. Save to storage
  await this.save(key, data);

  // 4. Return key for reference
  return key;
}
```

**Storage format**:
```javascript
{
  "seryon_extraction_dQw4w9WgXcQ_1699564800000": {
    platform: "youtube",
    metadata: { ... },
    comments: [ ... ],
    statistics: { ... },
    extractedAt: "2023-11-09T12:00:00.000Z",
    status: "success"
  }
}
```

### Retrieving Extractions

#### Get Single Extraction

```javascript
async getExtraction(storageKey) {
  const data = await this.get(storageKey);
  return data || null;
}
```

#### Get All Extractions

```javascript
async getAllExtractions() {
  // 1. Get all keys
  const allKeys = await this.getAllKeys();

  // 2. Filter extraction keys
  const extractionKeys = allKeys.filter(key =>
    key.startsWith('seryon_extraction_')
  );

  // 3. Retrieve all extractions
  const extractions = [];
  for (const key of extractionKeys) {
    const data = await this.get(key);
    if (data) {
      extractions.push(data);
    }
  }

  // 4. Sort by timestamp (newest first)
  return extractions.sort((a, b) =>
    new Date(b.extractedAt) - new Date(a.extractedAt)
  );
}
```

#### Get Extractions by Video

```javascript
async getExtractionsByVideo(videoId) {
  // 1. Get all keys
  const allKeys = await this.getAllKeys();

  // 2. Filter by video ID prefix
  const prefix = `seryon_extraction_${videoId}_`;
  const videoKeys = allKeys.filter(key => key.startsWith(prefix));

  // 3. Retrieve all matching extractions
  const extractions = [];
  for (const key of videoKeys) {
    const data = await this.get(key);
    if (data) {
      extractions.push(data);
    }
  }

  // 4. Sort by timestamp (newest first)
  return extractions.sort((a, b) =>
    new Date(b.extractedAt) - new Date(a.extractedAt)
  );
}
```

**Use case**: Check if video was extracted before

### Deleting Extractions

#### Delete Single Extraction

```javascript
async deleteExtraction(storageKey) {
  await this.remove(storageKey);
}
```

#### Clean Old Extractions

```javascript
async cleanOldExtractions(keepCount = 10) {
  // 1. Get all extractions sorted by date
  const extractions = await this.getAllExtractions();

  if (extractions.length <= keepCount) {
    return 0; // Nothing to clean
  }

  // 2. Get keys to delete (oldest first)
  const allKeys = await this.getAllKeys();
  const extractionKeys = allKeys.filter(key =>
    key.startsWith('seryon_extraction_')
  );

  // 3. Sort by timestamp (oldest first)
  const sortedKeys = extractionKeys.sort();

  // 4. Delete oldest
  const toDelete = sortedKeys.slice(0, sortedKeys.length - keepCount);

  for (const key of toDelete) {
    await this.remove(key);
  }

  return toDelete.length;
}
```

**Use case**: Prevent storage quota exhaustion

### Storage Information

```javascript
async getStorageInfo() {
  return new Promise((resolve) => {
    chrome.storage.local.getBytesInUse(null, (bytesInUse) => {
      const quotaBytes = chrome.storage.local.QUOTA_BYTES;
      const percentUsed = (bytesInUse / quotaBytes) * 100;

      resolve({
        bytesInUse,
        quotaBytes,
        percentUsed: percentUsed.toFixed(2),
        availableBytes: quotaBytes - bytesInUse,
        extractionCount: null // Will be set by caller
      });
    });
  });
}
```

**Returns**:
```javascript
{
  bytesInUse: 2458624,        // ~2.4 MB
  quotaBytes: 10485760,       // 10 MB
  percentUsed: "23.45",
  availableBytes: 8027136,    // ~7.6 MB
  extractionCount: 15
}
```

## Storage Best Practices

### 1. Always Use Models with toJSON()

```javascript
// ❌ BAD: Save instance directly
await storage.save('key', extractionResult);

// ✅ GOOD: Convert to JSON first
await storage.save('key', extractionResult.toJSON());
```

### 2. Handle Quota Exhaustion

```javascript
try {
  await storage.saveExtraction(result);
} catch (error) {
  if (error.message.includes('QUOTA_EXCEEDED')) {
    // Clean old extractions and retry
    await storage.cleanOldExtractions(5);
    await storage.saveExtraction(result);
  }
}
```

### 3. Monitor Storage Usage

```javascript
const info = await storage.getStorageInfo();

if (info.percentUsed > 80) {
  console.warn('Storage nearly full:', info.percentUsed + '%');
  // Prompt user to clean old data
}
```

### 4. Batch Reads When Possible

```javascript
// ❌ BAD: Multiple individual reads
for (const key of keys) {
  const data = await storage.get(key); // Slow
}

// ✅ GOOD: Single batch read
const data = await chrome.storage.local.get(keys);
```

### 5. Use Consistent Key Formats

```javascript
// ✅ GOOD: Predictable key format
const key = `seryon_extraction_${videoId}_${timestamp}`;

// ❌ BAD: Random or inconsistent keys
const key = Math.random().toString();
```

## Alternative Storage Adapters

### IndexedDB Adapter

**When to use**: Need >10 MB storage

```javascript
export class IndexedDBAdapter extends IStorage {
  constructor() {
    super();
    this.dbName = 'seryon';
    this.storeName = 'extractions';
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        db.createObjectStore(this.storeName, { keyPath: 'key' });
      };
    });
  }

  async save(key, value) {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const store = tx.objectStore(this.storeName);
    store.put({ key, value });
    return tx.complete;
  }

  async get(key) {
    const tx = this.db.transaction(this.storeName, 'readonly');
    const store = tx.objectStore(this.storeName);
    const result = await store.get(key);
    return result ? result.value : null;
  }

  // Implement other IStorage methods...
}
```

**Benefits**:
- Unlimited storage (user permission)
- Better performance for large datasets
- Supports indexes and queries

**Drawbacks**:
- More complex API
- Requires async initialization
- Browser-specific quirks

### Cloud Storage Adapter

**When to use**: Need cross-device sync

```javascript
export class FirebaseAdapter extends IStorage {
  constructor(firebaseApp) {
    super();
    this.db = getFirestore(firebaseApp);
    this.collection = 'extractions';
  }

  async save(key, value) {
    const docRef = doc(this.db, this.collection, key);
    await setDoc(docRef, value);
  }

  async get(key) {
    const docRef = doc(this.db, this.collection, key);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? docSnap.data() : null;
  }

  // Implement other IStorage methods...
}
```

**Benefits**:
- Cross-device synchronization
- Unlimited storage
- Real-time updates
- Built-in authentication

**Drawbacks**:
- Requires internet connection
- Costs for large usage
- Privacy concerns
- More complex setup

## Switching Storage Backends

**Step 1**: Create new adapter implementing IStorage

```javascript
export class MyStorageAdapter extends IStorage {
  async save(key, value) { /* implementation */ }
  async get(key) { /* implementation */ }
  async remove(key) { /* implementation */ }
  async getAllKeys() { /* implementation */ }
  async clear() { /* implementation */ }
}
```

**Step 2**: Update content script initialization

```javascript
// src/content/index.js

// ❌ OLD: Local storage
const storage = new LocalStorageAdapter();

// ✅ NEW: IndexedDB
const storage = new IndexedDBAdapter();
await storage.init();

// ✅ NEW: Firebase
const firebaseApp = initializeApp(firebaseConfig);
const storage = new FirebaseAdapter(firebaseApp);

// Service works with any IStorage implementation
const extractionService = new CommentExtractionService(storage);
```

**Step 3**: Test

All existing code continues working unchanged!

## Testing Storage

### Mock Storage for Tests

```javascript
export class MockStorage extends IStorage {
  constructor() {
    super();
    this.data = {};
  }

  async save(key, value) {
    this.data[key] = JSON.parse(JSON.stringify(value)); // Deep clone
  }

  async get(key) {
    return this.data[key] || null;
  }

  async remove(key) {
    delete this.data[key];
  }

  async getAllKeys() {
    return Object.keys(this.data);
  }

  async clear() {
    this.data = {};
  }
}
```

### Unit Test Example

```javascript
describe('LocalStorageAdapter', () => {
  let storage;

  beforeEach(() => {
    storage = new LocalStorageAdapter();
  });

  test('saves and retrieves extraction', async () => {
    const result = new ExtractionResult({
      platform: 'youtube',
      metadata: videoMetadata,
      comments: []
    });

    const key = await storage.saveExtraction(result);
    const retrieved = await storage.getExtraction(key);

    expect(retrieved).toBeDefined();
    expect(retrieved.platform).toBe('youtube');
  });

  test('filters extractions by video ID', async () => {
    // Save extractions for two videos
    await storage.saveExtraction(result1); // video1
    await storage.saveExtraction(result2); // video1
    await storage.saveExtraction(result3); // video2

    // Get extractions for video1
    const video1Extractions = await storage.getExtractionsByVideo('video1');

    expect(video1Extractions.length).toBe(2);
  });
});
```

## Performance Optimization

### 1. Cache Frequently Accessed Data

```javascript
class CachedStorageAdapter extends LocalStorageAdapter {
  constructor() {
    super();
    this.cache = new Map();
  }

  async get(key) {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }

    const value = await super.get(key);
    this.cache.set(key, value);
    return value;
  }

  async save(key, value) {
    await super.save(key, value);
    this.cache.set(key, value);
  }
}
```

### 2. Compress Large Data

```javascript
import pako from 'pako';

async save(key, value) {
  const json = JSON.stringify(value);
  const compressed = pako.deflate(json);
  await super.save(key, compressed);
}

async get(key) {
  const compressed = await super.get(key);
  if (!compressed) return null;

  const json = pako.inflate(compressed, { to: 'string' });
  return JSON.parse(json);
}
```

### 3. Lazy Load Extractions

```javascript
// Don't load all extractions at once
// Load just metadata first, full data on demand

async getAllExtractionMetadata() {
  const keys = await this.getAllKeys();
  const extractionKeys = keys.filter(k => k.startsWith('seryon_extraction_'));

  return extractionKeys.map(key => {
    const parts = key.split('_');
    return {
      key,
      videoId: parts[2],
      timestamp: parseInt(parts[3])
    };
  });
}
```

## Related Documentation

- [Architecture Overview](overview.md) - System architecture
- [Services](services.md) - How services use storage
- [Models](models.md) - Data models stored

## Summary

Storage layer:
- ✅ Implements Adapter pattern
- ✅ Provides consistent interface
- ✅ Uses chrome.storage.local for reliability
- ✅ Supports efficient querying
- ✅ Handles quota management
- ✅ Easy to swap implementations
- ✅ Testable with mock storage
- ✅ Follows Dependency Inversion Principle

The storage abstraction enables flexibility while keeping the service layer simple and storage-agnostic.
