# Architecture Overview

## Introduction

Seryon is a Chrome extension built with **SOLID principles** and **Object-Oriented Design patterns**. The architecture is modular, extensible, and maintainable, designed to support multiple platforms while keeping platform-specific logic isolated.

## Design Philosophy

### Core Principles

1. **SOLID Principles** - Applied throughout the codebase
2. **Separation of Concerns** - Each component has a single, well-defined purpose
3. **Interface-Based Design** - Depend on abstractions, not implementations
4. **Extensibility** - Easy to add new platforms and features
5. **Testability** - Components can be tested in isolation

### Key Patterns

- **Facade Pattern** - `CommentExtractionService` provides simple API
- **Template Method** - `BaseExtractor` defines extraction skeleton
- **Adapter Pattern** - Storage adapters implement common interface
- **Data Transfer Object** - Models encapsulate and validate data
- **Strategy Pattern** - Multiple extractors for different platforms

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Chrome Extension                         │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌────────────┐         ┌──────────────┐                    │
│  │   Popup    │◄───────►│   Content    │                    │
│  │     UI     │         │    Script    │                    │
│  └────────────┘         └──────┬───────┘                    │
│                                 │                             │
│                       ┌─────────▼─────────┐                 │
│                       │   Service Layer   │                 │
│                       │ ┌───────────────┐ │                 │
│                       │ │ Extraction    │ │                 │
│                       │ │  Service      │ │                 │
│                       │ └───┬───────┬───┘ │                 │
│                       └─────┼───────┼─────┘                 │
│                             │       │                        │
│              ┌──────────────┘       └─────────────┐         │
│              │                                     │         │
│     ┌────────▼─────────┐              ┌──────────▼──────┐  │
│     │   Extractors     │              │    Storage      │  │
│     │ ┌──────────────┐ │              │ ┌─────────────┐ │  │
│     │ │   YouTube    │ │              │ │   Local     │ │  │
│     │ │  Extractor   │ │              │ │  Storage    │ │  │
│     │ └──────────────┘ │              │ │  Adapter    │ │  │
│     │ (Future: Twitter,│              │ └─────────────┘ │  │
│     │  Reddit, etc.)   │              └─────────────────┘  │
│     └──────────────────┘                                    │
│              │                                               │
│     ┌────────▼─────────┐                                    │
│     │   Utils          │                                    │
│     │ ┌──────────────┐ │                                    │
│     │ │   Scroll     │ │                                    │
│     │ │ Controller   │ │                                    │
│     │ └──────────────┘ │                                    │
│     │ ┌──────────────┐ │                                    │
│     │ │   DOM        │ │                                    │
│     │ │   Helpers    │ │                                    │
│     │ └──────────────┘ │                                    │
│     └──────────────────┘                                    │
│                                                               │
│              ┌──────────────┐                                │
│              │   Models     │                                │
│              │ ┌──────────┐ │                                │
│              │ │ Comment  │ │                                │
│              │ ├──────────┤ │                                │
│              │ │ Video    │ │                                │
│              │ │Metadata  │ │                                │
│              │ ├──────────┤ │                                │
│              │ │Extraction│ │                                │
│              │ │ Result   │ │                                │
│              │ └──────────┘ │                                │
│              └──────────────┘                                │
└───────────────────────────────────────────────────────────────┘
```

## Layer Breakdown

### 1. UI Layer

**Purpose**: User interface and interaction

**Components**:
- **Popup** (`src/popup/`) - Extension popup interface
  - HTML structure with sections for status, controls, results
  - JavaScript controller managing UI state and interactions
  - CSS with modern design system

**Responsibilities**:
- Display platform detection status
- Show extraction progress and results
- Handle user interactions (button clicks, mode selection)
- Communicate with content script via message passing

### 2. Content Script Layer

**Purpose**: Bridge between web page and extension

**Components**:
- **Content Script** (`src/content/index.js`)

**Responsibilities**:
- Inject into YouTube pages
- Initialize extraction service
- Handle messages from popup
- Access page DOM for extraction
- Send progress updates to popup

### 3. Service Layer

**Purpose**: Business logic orchestration

**Components**:
- **CommentExtractionService** (`src/services/CommentExtractionService.js`)

**Responsibilities**:
- Facade for extraction operations
- Platform detection
- Coordinate extractors and storage
- Progress notification
- Sync status checking

**Why Facade Pattern?**
- Simplifies client code (popup/content script)
- Hides complexity of extractor selection and coordination
- Provides single entry point for all extraction operations

### 4. Extractor Layer

**Purpose**: Platform-specific extraction logic

**Components**:
- **IExtractor** (`src/services/extractors/IExtractor.js`) - Interface
- **BaseExtractor** (`src/services/extractors/BaseExtractor.js`) - Abstract base class
- **YouTubeExtractor** (`src/services/extractors/YouTubeExtractor.js`) - YouTube implementation

**Responsibilities**:
- Platform detection (`canExtract()`)
- Comment extraction (`extract()` / `extractBulk()`)
- Video metadata extraction
- Progress reporting
- DOM parsing and data transformation

**Why Template Method Pattern?**
- Common functionality in BaseExtractor (progress, delays, safe extraction)
- Platform-specific logic in concrete extractors
- Reduces code duplication
- Easy to add new platforms

### 5. Storage Layer

**Purpose**: Data persistence

**Components**:
- **IStorage** (`src/services/storage/IStorage.js`) - Interface
- **LocalStorageAdapter** (`src/services/storage/LocalStorageAdapter.js`) - Chrome storage implementation

**Responsibilities**:
- Save extraction results
- Retrieve extraction history
- Manage storage quota
- Clean old extractions

**Why Adapter Pattern?**
- Abstracts storage mechanism
- Easy to switch from chrome.storage.local to IndexedDB or cloud storage
- Storage logic isolated from business logic

### 6. Model Layer

**Purpose**: Data representation and validation

**Components**:
- **Comment** (`src/models/Comment.js`)
- **VideoMetadata** (`src/models/VideoMetadata.js`)
- **ExtractionResult** (`src/models/ExtractionResult.js`)

**Responsibilities**:
- Data structure definition
- Validation of required fields
- Data transformation (e.g., normalizing likes)
- Serialization/deserialization (toJSON/fromJSON)
- Utility methods (search, filter, statistics)

**Why Entity Pattern?**
- Encapsulates data and behavior together
- Validation happens in one place
- Easy to test and maintain
- Type safety through JSDoc

### 7. Utility Layer

**Purpose**: Reusable helper functions

**Components**:
- **ScrollController** (`src/utils/ScrollController.js`)
- **DOMHelpers** (`src/utils/DOMHelpers.js`)

**Responsibilities**:
- Auto-scrolling for lazy-loaded content
- Safe DOM manipulation
- Text extraction and parsing

**Why Separate Utilities?**
- Platform-agnostic (can be reused for Twitter, Reddit, etc.)
- Pure functions with no side effects
- Easy to test in isolation
- Reduces duplication

## Data Flow

### Extraction Flow

```
1. User clicks "Extrair Comentários" button in popup
   └─► Popup sends message to content script

2. Content script receives message
   └─► Calls CommentExtractionService.extractComments(mode)

3. CommentExtractionService
   ├─► Detects platform (finds YouTubeExtractor)
   ├─► Calls extractor.extract() or extractor.extractBulk()
   └─► Receives ExtractionResult

4. YouTubeExtractor (if bulk mode)
   ├─► Sorts comments by "Newest first"
   ├─► Scrolls until target count reached (ScrollController)
   ├─► Extracts all comment HTML
   ├─► Parses each comment (DOMHelpers)
   ├─► Creates Comment models
   ├─► Extracts VideoMetadata
   └─► Returns ExtractionResult

5. CommentExtractionService
   ├─► Saves result to storage (LocalStorageAdapter)
   ├─► Attaches storage key to result
   └─► Returns result to content script

6. Content script
   └─► Sends result back to popup

7. Popup
   ├─► Receives result
   ├─► Displays statistics
   ├─► Shows comment preview
   └─► Enables export button
```

### Message Passing Flow

```
Popup ◄──────────────────────► Content Script
  │                                    │
  │ 'getPageInfo'                      │
  ├────────────────────────────────────►
  │                                    │
  │ {platform, isSupported, ...}       │
  ◄────────────────────────────────────┤
  │                                    │
  │ 'extractComments' + mode           │
  ├────────────────────────────────────►
  │                                    │
  │ 'extraction_progress' events       │
  ◄────────────────────────────────────┤
  │ (real-time progress updates)       │
  │                                    │
  │ ExtractionResult (complete)        │
  ◄────────────────────────────────────┤
```

## SOLID Principles in Action

### Single Responsibility Principle (SRP)

Each class has one reason to change:

- **Comment** - Only changes if comment data structure changes
- **YouTubeExtractor** - Only changes if YouTube's DOM changes
- **ScrollController** - Only changes if scrolling logic changes
- **LocalStorageAdapter** - Only changes if storage mechanism changes

### Open/Closed Principle (OCP)

Open for extension, closed for modification:

**Adding a new platform (e.g., Twitter):**
```javascript
// 1. Create new extractor
export class TwitterExtractor extends BaseExtractor {
  canExtract() {
    return window.location.hostname.includes('twitter.com');
  }

  async extract() {
    // Twitter-specific extraction logic
  }

  getPlatformName() {
    return 'twitter';
  }
}

// 2. Register in service (ONLY change needed to existing code)
this.extractors = [
  new YouTubeExtractor(),
  new TwitterExtractor(), // Just add this line
];
```

**No other code needs to change!** The service, models, and UI all work automatically.

### Liskov Substitution Principle (LSP)

Subtypes can replace base types without breaking functionality:

- Any `IExtractor` implementation can replace `YouTubeExtractor`
- Any `IStorage` implementation can replace `LocalStorageAdapter`
- All `Comment` instances behave consistently regardless of platform

### Interface Segregation Principle (ISP)

Interfaces are minimal and focused:

- **IExtractor** - Only has methods needed for extraction
- **IStorage** - Only has methods needed for persistence
- No client is forced to depend on methods it doesn't use

### Dependency Inversion Principle (DIP)

High-level modules depend on abstractions:

```javascript
// ✅ GOOD: Depends on interface
class CommentExtractionService {
  constructor(storage) { // storage is IStorage
    this.storage = storage;
  }
}

// ❌ BAD: Would depend on concrete class
class CommentExtractionService {
  constructor() {
    this.storage = new LocalStorageAdapter(); // Tight coupling
  }
}
```

## Extension Points

### Adding New Platforms

1. Create new extractor extending `BaseExtractor`
2. Implement `canExtract()`, `extract()`, `getPlatformName()`
3. Add to `CommentExtractionService.extractors` array
4. Optional: Add platform-specific selectors/logic

See [Extractors documentation](extractors.md) for details.

### Changing Storage Backend

1. Create new adapter implementing `IStorage`
2. Implement all required methods
3. Replace in content script initialization
4. No other code changes needed

See [Storage documentation](storage.md) for details.

### Adding New Comment Fields

1. Update `Comment` model with new field
2. Update extractor's parsing logic
3. Update UI display if needed
4. Models handle serialization automatically

See [Models documentation](models.md) for details.

## Performance Considerations

### Extraction Performance

- **Incremental mode**: Extracts while scrolling (~1-5 minutes for 500+ comments)
- **Bulk mode**: Scrolls first, then extracts (~30 seconds faster)
- **Memory usage**: ~5-10 MB per tab during extraction
- **Storage usage**: ~500 KB per extraction

### Optimization Strategies

1. **Batch DOM operations** - Build HTML strings, insert once
2. **Efficient selectors** - Use specific CSS selectors, cache results
3. **Debounced scrolling** - 2-second delays prevent overload
4. **Lazy rendering** - Show only first 10 comments in preview
5. **Minified builds** - esbuild minification reduces bundle size

## Error Handling

### Defensive Programming

Every layer has error handling:

```javascript
// Models: Validation
if (!id) throw new Error('Comment ID is required');

// Extractors: Try-catch
try {
  const result = await this.extract();
} catch (error) {
  return new ExtractionResult({ status: 'error', error: error.message });
}

// Service: Graceful degradation
try {
  await this.storage.save(key, value);
} catch (error) {
  console.error('Save failed:', error);
  // Continue without crashing
}

// UI: User-friendly messages
if (result.status === 'error') {
  showError(`Extraction failed: ${result.error}`);
}
```

## Testing Strategy

### Unit Tests

- Models: Validation, transformation, serialization
- Utils: Pure functions with known inputs/outputs
- Extractors: Mock DOM, test parsing logic

### Integration Tests

- Service coordination: Extract → Store → Retrieve
- Message passing: Popup ↔ Content Script
- Storage operations: Save, list, delete

### E2E Tests

- Full extraction flow on real YouTube pages
- Multiple extraction modes
- Error scenarios (disabled comments, no network)

See [Testing Guide](../guides/testing-guide.md) for details.

## Build and Deployment

- **Build tool**: Vite with web extension plugin
- **Output**: Standalone bundles in `dist/`
- **Bundle size**: ~66 KB total (optimized)
- **Manifest**: V3 compliant
- **Browsers**: Chrome, Edge, Brave (Chromium-based)

See [Build Configuration](../setup/build-configuration.md) for details.

## Security Considerations

- **No eval()** - All code is static
- **CSP compliant** - No inline scripts or external resources
- **Minimal permissions** - Only requests necessary permissions
- **Input validation** - All user inputs validated
- **Storage isolation** - Uses chrome.storage.local (sandboxed)

## Future Architecture Improvements

### Planned Enhancements

1. **Multi-platform support** - Twitter, Reddit, Instagram extractors
2. **Cloud sync** - Optional Firebase/backend storage adapter
3. **Background extraction** - Service worker-based extraction
4. **Advanced analytics** - Sentiment analysis, keyword extraction
5. **Export formats** - CSV, Excel, Google Sheets adapters

### Scalability

The architecture is designed to scale:

- **Horizontal**: Easy to add new platforms
- **Vertical**: Can handle large extractions (1000+ comments)
- **Feature additions**: Modular design allows independent feature development
- **Performance**: Optimized for memory and speed

## Related Documentation

- [Models](models.md) - Data models and validation
- [Services](services.md) - Service layer details
- [Extractors](extractors.md) - Extractor pattern and implementation
- [Storage](storage.md) - Storage adapters and persistence
- [Testing Guide](../guides/testing-guide.md) - Testing strategies

## Conclusion

Seryon's architecture demonstrates:

✅ **Solid engineering** - SOLID principles throughout
✅ **Extensibility** - Easy to add platforms and features
✅ **Maintainability** - Clear separation of concerns
✅ **Testability** - Components can be tested in isolation
✅ **Performance** - Optimized for speed and memory
✅ **Professionalism** - Production-ready code quality

The architecture is designed for long-term maintainability and growth, making it easy for developers to understand, extend, and improve the system.
