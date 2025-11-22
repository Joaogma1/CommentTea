# Seryon Documentation

Complete documentation for the Seryon YouTube Comment Extractor Chrome extension.

## Getting Started

### New Users

1. **[Installation Guide](setup/installation.md)** - Install and load the extension
2. **[User Guide](guides/user-guide.md)** - Learn how to use Seryon
3. **[Testing Guide](guides/testing-guide.md)** - Verify everything works

### Developers

1. **[Architecture Overview](architecture/overview.md)** - Understand the system
2. **[Build Configuration](setup/build-configuration.md)** - Configure your build
3. **[.cursorrules](../.cursorrules)** - Development guidelines

## Documentation Structure

### 📦 Setup & Installation

Essential guides for getting Seryon running:

- **[Installation Guide](setup/installation.md)** - Step-by-step installation
  - Prerequisites
  - Build process
  - Loading in Chrome
  - Verification steps
  - Troubleshooting installation

- **[Build Configuration](setup/build-configuration.md)** - Understanding the build system
  - Vite configuration
  - Build modes (dev vs production)
  - Output structure
  - Optimization strategies

### 📖 User Guides

How to use the extension:

- **[User Guide](guides/user-guide.md)** - Complete usage guide
  - Basic usage
  - Features overview
  - Tips and best practices
  - FAQ

- **[Testing Guide](guides/testing-guide.md)** - Testing procedures
  - Manual testing scenarios
  - Automated testing setup
  - Performance benchmarks
  - Edge cases

### 🏗️ Architecture

Technical architecture and design patterns:

- **[Overview](architecture/overview.md)** - System architecture
  - Design philosophy
  - Layer breakdown
  - SOLID principles in action
  - Data flow
  - Extension points

- **[Models](architecture/models.md)** - Data models
  - Comment entity
  - VideoMetadata
  - ExtractionResult
  - Validation and serialization

- **[Services](architecture/services.md)** - Service layer
  - CommentExtractionService (Facade)
  - Progress tracking
  - History management
  - Sync status checking

- **[Extractors](architecture/extractors.md)** - Extractor pattern
  - IExtractor interface
  - BaseExtractor (Template Method)
  - YouTubeExtractor implementation
  - Adding new platforms

- **[Storage](architecture/storage.md)** - Storage adapters
  - IStorage interface
  - LocalStorageAdapter
  - Alternative adapters (IndexedDB, Firebase)
  - Best practices

### ✨ Features

Detailed feature documentation:

- **[Bulk Extraction](features/bulk-extraction.md)** - High-performance extraction
  - How it works
  - vs Incremental mode
  - Count verification
  - Performance benchmarks
  - Best practices

- **[Sync Status](features/sync-status.md)** - Smart sync detection
  - Automatic detection
  - Re-sync recommendations
  - Visual indicators
  - Quick actions
  - Decision logic

### 🔧 Troubleshooting

Problem solving and debugging:

- **[Common Issues](troubleshooting/common-issues.md)** - Frequent problems
  - Console errors (YouTube vs Extension)
  - Button disabled issues
  - Build problems
  - Extraction issues
  - Storage problems
  - Quick fixes

- **[Platform Detection](troubleshooting/platform-detection.md)** - Detection issues
  - How platform detection works
  - Race conditions
  - Retry logic
  - Debugging steps
  - Complete reset procedure

- **[Debugging Guide](troubleshooting/debugging.md)** - Advanced debugging
  - Console filtering
  - Inspecting components
  - Common debug scenarios
  - Performance profiling
  - Network debugging

## Quick Reference

### Common Tasks

**Install Extension**:
```bash
pnpm install
pnpm build
# Load dist/ folder in chrome://extensions/
```

**Extract Comments**:
1. Navigate to YouTube video
2. Click Seryon icon
3. Select mode (Bulk recommended)
4. Click "Extrair Comentários"

**Add New Platform**:
1. Create extractor extending BaseExtractor
2. Implement canExtract(), extract(), getPlatformName()
3. Register in CommentExtractionService
4. See [Extractors Guide](architecture/extractors.md)

**Debug Issues**:
1. Filter console by "Seryon"
2. Check [Common Issues](troubleshooting/common-issues.md)
3. Follow [Debugging Guide](troubleshooting/debugging.md)

### File Locations

**Source Code**:
- Models: `src/models/`
- Services: `src/services/`
- Extractors: `src/services/extractors/`
- Storage: `src/services/storage/`
- Utils: `src/utils/`
- Content Script: `src/content/`
- Popup: `src/popup/`

**Configuration**:
- Build: `vite.config.js`
- Package: `package.json`
- Rules: `.cursorrules`

**Documentation**:
- Setup: `docs/setup/`
- Guides: `docs/guides/`
- Architecture: `docs/architecture/`
- Features: `docs/features/`
- Troubleshooting: `docs/troubleshooting/`

## Navigation by Role

### I'm a User

Start here:
1. [Installation Guide](setup/installation.md)
2. [User Guide](guides/user-guide.md)
3. [Common Issues](troubleshooting/common-issues.md) (if problems)

### I'm a Developer

Start here:
1. [Architecture Overview](architecture/overview.md)
2. [Build Configuration](setup/build-configuration.md)
3. [.cursorrules](../.cursorrules)

### I'm Adding a Feature

Read:
1. [Architecture Overview](architecture/overview.md)
2. Relevant architecture doc (Models, Services, Extractors, Storage)
3. [.cursorrules](../.cursorrules) for guidelines

### I'm Fixing a Bug

Check:
1. [Common Issues](troubleshooting/common-issues.md)
2. [Platform Detection](troubleshooting/platform-detection.md)
3. [Debugging Guide](troubleshooting/debugging.md)

### I'm Testing

Follow:
1. [Testing Guide](guides/testing-guide.md)
2. [User Guide](guides/user-guide.md)
3. Feature-specific docs

## Documentation Standards

### Format

- Markdown (.md)
- Clear headings and structure
- Code examples with syntax highlighting
- Links to related documentation

### Language

- **English** for all documentation
- Clear, concise writing
- Technical but accessible
- Examples for complex concepts

### Updates

Documentation should be updated when:
- Architecture changes
- New features added
- APIs modified
- Common issues discovered
- User feedback received

**Do not** create documentation for:
- Implementation details (use code comments)
- Temporary fixes (use code comments)
- Personal notes (use code comments)

See `.cursorrules` for documentation management rules.

## Contributing to Docs

### Adding New Documentation

1. Choose appropriate folder
2. Create descriptive filename
3. Follow existing format
4. Link from relevant docs
5. Update this index

### Updating Existing Docs

1. Keep structure consistent
2. Update "Related Documentation" links
3. Maintain language standards
4. Test all code examples

## Getting Help

### Can't Find What You Need?

1. Check [Table of Contents](#documentation-structure) above
2. Use browser find (Ctrl+F) in this file
3. Browse relevant folder
4. Check [Common Issues](troubleshooting/common-issues.md)

### Still Stuck?

1. Check console logs (filter by "Seryon")
2. Review [Debugging Guide](troubleshooting/debugging.md)
3. Verify build is correct: `./check-build.sh`
4. Try [complete reset](troubleshooting/platform-detection.md#complete-reset-procedure)

## Additional Resources

### External Links

- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
- [Vite Documentation](https://vitejs.dev/)
- [MDN Web Docs](https://developer.mozilla.org/)

### Project Files

- [README.md](../README.md) - Project overview
- [.cursorrules](../.cursorrules) - Development rules
- [package.json](../package.json) - Dependencies
- [vite.config.js](../vite.config.js) - Build configuration

---

**Last Updated**: This documentation reflects the current architecture and features of Seryon.

**Version**: 1.0.0

**Need Help?** Start with [Common Issues](troubleshooting/common-issues.md) or consult the relevant architecture guide.
