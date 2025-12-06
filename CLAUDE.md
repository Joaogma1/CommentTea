# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Seryon is a Chrome Extension (Manifest V3) for extracting and analyzing YouTube comments. Built with Angular 21, Material Design, and vanilla JavaScript services following SOLID principles.

## Build Commands

```bash
# Install dependencies
pnpm install

# Build full extension (use this for testing)
pnpm build:extension

# Build individual projects
pnpm build:popup       # Angular popup UI
pnpm build:options     # Angular options page

# Generate icons from source
pnpm generate:icons
```

**Important**: Always use `pnpm build:extension` for testing. Never use `pnpm start` for extension testing as it causes CORS errors.

## Architecture

### Multi-Project Structure

The extension consists of two Angular applications plus vanilla JS services:

- **seryon-popup**: Angular app for the extension popup (`src/popup/`)
- **seryon-options**: Angular app for the options page (`src/options/`)
- **Content Script**: Vanilla JS injected into YouTube pages (`src/content/`)
- **Background Worker**: Service worker for Chrome APIs (`src/background/`)
- **Services**: Shared extraction logic (`src/services/`)

### Design Patterns

- **Facade Pattern**: `CommentExtractionService` orchestrates extraction
- **Template Method**: `BaseExtractor` → `YouTubeExtractor` for platform-specific extraction
- **Adapter Pattern**: `IStorage` → `LocalStorageAdapter` for storage abstraction
- **Entity Pattern**: Models with validation (`Comment`, `VideoMetadata`, `ExtractionResult`)

### Adding New Platform Extractors

Extend `BaseExtractor` and implement `IExtractor`:

```javascript
export class TwitterExtractor extends BaseExtractor {
  canExtract() { return window.location.hostname.includes('twitter.com'); }
  async extract() { /* platform-specific logic */ }
  getPlatformName() { return 'twitter'; }
}
// Register in CommentExtractionService.extractors array
```

## Code Conventions

- **Code**: English (variables, functions, classes)
- **JSDoc Comments**: Portuguese (PT-BR)
- **Documentation**: English

### i18n Requirement

All user-facing text MUST use the i18n system via `@ngx-translate/core`:

```html
<!-- Correct -->
<h1>{{ 'welcome.title' | translate }}</h1>

<!-- Wrong - no hardcoded strings -->
<h1>Extract Comments</h1>
```

Translation files: `public/assets/i18n/*.json` (9 languages supported)

## Chrome Extension Context

- **Popup-to-Content communication**: Uses `chrome.runtime.sendMessage` and `chrome.tabs.sendMessage`
- **Storage**: Uses `chrome.storage.local` (10MB quota) via `LocalStorageAdapter`
- **Content script message handlers**: Must return `true` for async responses

## Key Files

| File | Purpose |
|------|---------|
| `src/services/CommentExtractionService.js` | Main orchestration facade |
| `src/services/extractors/YouTubeExtractor.js` | YouTube-specific DOM extraction |
| `src/content/index.js` | Content script entry point |
| `public/manifest.json` | Extension manifest |
| `build-extension.sh` | Full build script |

## Loading the Extension

1. Run `pnpm build:extension`
2. Open `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `dist/` folder
