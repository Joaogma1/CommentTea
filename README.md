# Seryon - YouTube Comment Extractor

> **✨ NEW: Angular 21 + Material Design Migration Complete!**
> **Status:** ✅ Production Ready | **Theme:** YouTube Red (#FF0000) | **Logo:** New Red Pixel-Art

A modern Chrome extension for extracting and analyzing YouTube comments with intelligent features and robust architecture.

## Features

- 🚀 **High-Performance Extraction** - Bulk and incremental modes
- 🎯 **Smart Sync Detection** - Avoid duplicate work
- 📊 **Comprehensive Analytics** - Statistics and insights
- 💾 **Persistent Storage** - chrome.storage.local with 10MB quota
- 🔄 **Real-Time Progress** - Live extraction updates
- 📦 **JSON Export** - Download and analyze externally
- ✅ **Count Verification** - Ensure complete extractions

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm package manager
- Google Chrome or Chromium-based browser

### Installation

```bash
# Install dependencies
pnpm install

# Build extension
pnpm build

# Load in Chrome
# 1. Open chrome://extensions/
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the dist/ folder
```

See [Installation Guide](docs/setup/installation.md) for detailed instructions.

### Basic Usage

1. Navigate to a YouTube video
2. Click the Seryon extension icon
3. Select extraction mode (Bulk recommended)
4. Click "Extrair Comentários"
5. Wait for completion
6. View results and export if needed

See [User Guide](docs/guides/user-guide.md) for complete usage instructions.

## Architecture

Seryon is built with **SOLID principles** and clean architecture:

- **Models**: Entity pattern with validation (Comment, VideoMetadata, ExtractionResult)
- **Services**: Facade pattern (CommentExtractionService)
- **Extractors**: Template Method pattern (YouTubeExtractor extends BaseExtractor)
- **Storage**: Adapter pattern (LocalStorageAdapter implements IStorage)
- **Utils**: Pure functions (ScrollController, DOMHelpers)

### Project Structure

```
seryon/
├── src/
│   ├── models/          # Data entities
│   ├── services/        # Business logic
│   │   ├── extractors/  # Platform-specific extractors
│   │   └── storage/     # Storage adapters
│   ├── utils/           # Helper functions
│   ├── content/         # Content script
│   ├── popup/           # Extension popup UI
│   └── background/      # Service worker
├── docs/                # Documentation
│   ├── setup/          # Installation and build
│   ├── guides/         # User and testing guides
│   ├── architecture/   # System design
│   ├── features/       # Feature documentation
│   └── troubleshooting/ # Common issues
└── dist/               # Built extension (generated)
```

See [Architecture Overview](docs/architecture/overview.md) for details.

## Key Features

### Bulk Extraction

High-performance mode that loads all comments before extracting:

- Automatic sorting by "Newest first"
- Count verification
- ~30% faster than incremental mode
- Real-time progress tracking

See [Bulk Extraction](docs/features/bulk-extraction.md) for details.

### Sync Status

Intelligent detection of previously extracted videos:

- Automatically checks if video already extracted
- Recommends re-sync when needed (>24h old, new comments, etc.)
- Instant access to saved data
- Reduces redundant work

See [Sync Status](docs/features/sync-status.md) for details.

## Internationalization (i18n)

Seryon supports **9 languages** with runtime language switching, automatic browser language detection, and full RTL support for Arabic.

### Supported Languages

- 🇬🇧 **English** (en) - Default
- 🇨🇳 **Mandarin Chinese** (zh) - 中文
- 🇮🇳 **Hindi** (hi) - हिन्दी
- 🇪🇸 **Spanish** (es) - Español
- 🇫🇷 **French** (fr) - Français
- 🇸🇦 **Arabic** (ar) - العربية (RTL)
- 🇧🇩 **Bengali** (bn) - বাংলা
- 🇵🇹 **Portuguese** (pt) - Português
- 🇷🇺 **Russian** (ru) - Русский

### Features

- **Automatic Language Detection**: Detects browser language on first use
- **User-Controlled Selection**: Change language via settings page
- **Persistent Preference**: Syncs across devices via chrome.storage.sync
- **RTL Support**: Full right-to-left layout for Arabic
- **Runtime Switching**: No rebuild required to change languages

### How It Works

1. **First Launch**: Automatically detects browser language (e.g., `pt-BR` → `pt`)
2. **Fallback**: Uses English if detected language is not supported
3. **User Choice**: User can change language in options page
4. **Persistence**: Language preference is saved and syncs across devices

### Changing Language

1. Click the extension icon
2. Navigate to the settings/options page
3. Select your preferred language from the dropdown
4. Interface immediately updates to the selected language

### Project Rule: Always Use i18n

**CRITICAL**: All user-facing text in Seryon **MUST** use the i18n system. No hardcoded strings are allowed in templates or components.

#### ✅ Correct

```html
<h1>{{ 'welcome.title' | translate }}</h1>
<button>{{ 'buttons.save' | translate }}</button>
```

#### ❌ Incorrect

```html
<h1>Extract Comments</h1>
<button>Save Data</button>
```

### For Developers

- **Translation Files**: Located in `public/assets/i18n/*.json`
- **Adding Translations**: Update all 9 language files with new keys
- **Guidelines**: See [I18n Guidelines](docs/i18n-guidelines.md) for complete documentation
- **Architecture**: Uses `@ngx-translate/core` for runtime translation management

**Before adding any UI text**, read the [I18n Guidelines](docs/i18n-guidelines.md).

## Documentation

### Setup & Installation
- [Installation Guide](docs/setup/installation.md) - Complete setup instructions
- [Build Configuration](docs/setup/build-configuration.md) - Vite build system

### User Guides
- [User Guide](docs/guides/user-guide.md) - How to use the extension
- [Testing Guide](docs/guides/testing-guide.md) - Testing procedures

### Architecture
- [Overview](docs/architecture/overview.md) - System architecture
- [Models](docs/architecture/models.md) - Data models
- [Services](docs/architecture/services.md) - Service layer
- [Extractors](docs/architecture/extractors.md) - Extractor pattern
- [Storage](docs/architecture/storage.md) - Storage adapters

### Features
- [Bulk Extraction](docs/features/bulk-extraction.md) - High-performance extraction
- [Sync Status](docs/features/sync-status.md) - Smart sync detection

### Troubleshooting
- [Common Issues](docs/troubleshooting/common-issues.md) - Frequent problems and solutions
- [Platform Detection](docs/troubleshooting/platform-detection.md) - Detection issues
- [Debugging Guide](docs/troubleshooting/debugging.md) - Advanced debugging

**📖 [View All Documentation](docs/README.md)**

## Development

### Build Commands

```bash
# Development mode (popup UI only)
pnpm dev

# Production build (for testing extension)
pnpm build

# Preview build
pnpm preview
```

**Important**: Always use `pnpm build` when testing the extension on YouTube. Never use `pnpm dev` for extension testing as it causes CORS errors.

### Adding New Features

1. Review [Architecture Documentation](docs/architecture/overview.md)
2. Follow existing patterns
3. Use Context7 MCP for library documentation
4. Add comprehensive error handling
5. Write JSDoc comments (PT-BR)
6. Test thoroughly
7. Update documentation if needed

See [.cursorrules](.cursorrules) for complete development guidelines.

### Code Standards

- **Code**: English (variables, functions, classes)
- **Comments**: Portuguese (PT-BR) for JSDoc
- **Documentation**: English

### Architecture Patterns

- **Adding Platforms**: Extend `BaseExtractor`, implement `IExtractor`
- **Storage Backends**: Implement `IStorage` interface
- **New Features**: Use service layer, maintain separation of concerns

## Tech Stack

- **Runtime**: Chrome Extension Manifest V3
- **Language**: JavaScript (ES6+)
- **Build Tool**: Angular CLI + esbuild
- **Storage**: chrome.storage.local
- **Package Manager**: pnpm

## Performance

- **Extension Size**: ~66 KB (optimized)
- **Build Time**: ~100-120ms
- **Memory Usage**: ~5-10 MB per tab
- **Storage per Extraction**: ~500 KB
- **Extraction Speed**: 50-500 comments in 15-120 seconds

## Browser Support

- ✅ Google Chrome (Manifest V3)
- ✅ Microsoft Edge (Chromium)
- ✅ Brave Browser
- ✅ Other Chromium-based browsers

## Security

- ✅ No external API calls
- ✅ No data collection or analytics
- ✅ Minimal permissions (storage, activeTab, scripting)
- ✅ CSP compliant (no eval, no inline scripts)
- ✅ Local storage only

## Contributing

### Development Workflow

1. Fork the repository
2. Create a feature branch
3. Follow `.cursorrules` guidelines
4. Test thoroughly on YouTube
5. Update documentation
6. Submit pull request

### Code Quality

- Follow SOLID principles
- Write comprehensive JSDoc
- Add error handling for all async operations
- Test edge cases
- Keep functions small and focused

## Troubleshooting

### Common Issues

**Button Disabled**:
- Wait 3-5 seconds for initialization
- Ensure you're on a YouTube video page (/watch?v=...)
- Reload extension if needed

**Console Errors**:
- Filter console by "Seryon" to see only extension logs
- Most "errors" are from YouTube, not the extension

**Build Fails**:
- Run `rm -rf node_modules dist && pnpm install && pnpm build`
- Verify Node.js version is 18+

See [Common Issues](docs/troubleshooting/common-issues.md) for more.

## License

ISC

## Links

- 📚 [Documentation](docs/README.md)
- 🏗️ [Architecture](docs/architecture/overview.md)
- 🔧 [Troubleshooting](docs/troubleshooting/common-issues.md)
- ✅ [Testing Guide](docs/guides/testing-guide.md)

---

Built with ❤️ using SOLID principles and modern web technologies.
