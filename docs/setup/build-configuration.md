# Build Configuration

## Overview

Seryon uses **Angular CLI** with **esbuild** to build a Manifest V3 Chrome extension.

## Configuration Files

### package.json

```json
{
  "name": "seryon",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "packageManager": "pnpm@10.17.0",
  "devDependencies": {
    "@angular/cli": "^21.0.0",
    "vite": "^7.2.4"
  }
}
```

### vite.config.js

The Vite configuration is mode-aware and optimized for Chrome extensions:

```javascript
// Angular CLI handles the build process
// Configuration in angular.json
import { defineConfig } from "vite";
import pkg from "./package.json";

export default defineConfig(({ mode }) => ({
  build: {
    // Production builds are minified, dev builds are not
    minify: mode === 'production' ? 'esbuild' : false,
    sourcemap: mode === 'development',
    rollupOptions: {
      input: {
        // Entry points defined by webExtension plugin
      },
    },
  },
  plugins: [
    webExtension({
      manifest: {
        name: pkg.name,
        description: pkg.description,
        version: pkg.version,
        manifest_version: 3,

        // Popup configuration
        action: {
          default_popup: "src/popup/index.html",
        },

        // Extension icons
        icons: {
          "16": "icons/icon-16.png",
          "48": "icons/icon-48.png",
          "128": "icons/icon-128.png",
        },

        // Service worker (background script)
        background: {
          service_worker: "src/background/index.js",
          type: "module",
        },

        // Permissions
        permissions: [
          "storage",      // chrome.storage.local API
          "activeTab",    // Access current tab
          "scripting",    // Dynamic script injection
          "tabs",         // Tab information and messaging
        ],

        // Host permissions for YouTube
        host_permissions: [
          "https://www.youtube.com/*",
          "https://youtube.com/*",
        ],

        // Content scripts
        content_scripts: [
          {
            matches: [
              "https://www.youtube.com/*",
              "https://youtube.com/*",
            ],
            js: ["src/content/index.js"],
            run_at: "document_idle",  // Run after DOM is ready
            all_frames: false,         // Only main frame, not iframes
          },
        ],
      },

      // Plugin configuration
      disableAutoLaunch: mode === 'production',  // No HMR in production
      skipManifestValidation: false,             // Validate manifest
    }),
  ],
}));
```

## Build Modes

### Production Build (Default)

```bash
pnpm build
```

**Characteristics:**
- Minified with esbuild
- No source maps
- No dev server dependencies
- Self-contained bundles
- Optimized for size and performance

**Output structure:**
```
dist/
├── manifest.json          # Generated from config
├── serviceWorker.js       # Background service worker
├── src/
│   ├── content/
│   │   └── index.js       # Content script bundle (~39KB)
│   └── popup/
│       └── index.html     # Popup HTML
├── assets/
│   ├── index-*.css        # Bundled styles
│   └── src/popup/
│       └── index-*.js     # Popup script bundle
└── icons/                 # Extension icons
```

### Development Mode

```bash
pnpm dev
```

**Characteristics:**
- Starts dev server on `localhost:5173`
- Hot Module Replacement (HMR)
- No minification
- Source maps enabled
- Fast rebuild on changes

**⚠️ Important Limitation:**
- **DO NOT use for testing the extension on actual websites**
- Content scripts will fail with CORS errors
- Only useful for popup UI development in isolation
- Opens popup in browser for rapid iteration

**Use case:** Developing popup interface without loading as extension

### Preview Mode

```bash
pnpm preview
```

Serves the production build locally for inspection.

## Build Process Explained

### 1. Entry Points

Vite automatically detects:
- `src/background/index.js` → Background service worker
- `src/content/index.js` → Content script
- `src/popup/index.html` → Popup interface

### 2. Bundling Strategy

**Content Script:**
- Bundles all dependencies into single file
- Includes models, services, extractors, utils
- Self-contained (no external imports)
- Minified to ~39KB

**Popup:**
- HTML file with inlined or referenced assets
- JavaScript bundled separately
- CSS extracted and bundled
- ~15KB minified

**Background:**
- Minimal service worker
- Handles extension lifecycle
- Message routing
- ~0.05KB

### 3. Asset Handling

**Icons:**
- Copied from `public/icons/` to `dist/icons/`
- Referenced in manifest

**Styles:**
- Popup styles extracted to `dist/assets/*.css`
- Imported in popup HTML automatically

### 4. Code Splitting

The plugin handles code splitting automatically:
- Each entry point is a separate bundle
- Shared code is not duplicated (tree-shaken)
- Optimal chunk sizes for browser caching

## Critical Build Rules

### Rule 1: Always Build Before Testing

```bash
# ❌ WRONG
pnpm dev
# Then load extension → CORS errors

# ✅ CORRECT
pnpm build
# Then load extension → Works perfectly
```

### Rule 2: Clean Builds for Major Changes

```bash
rm -rf dist node_modules
pnpm install
pnpm build
```

When to do this:
- After dependency updates
- After major refactoring
- When build seems corrupted
- Before releasing

### Rule 3: Verify Build Output

Use the verification script:

```bash
./check-build.sh
```

Checks:
- All required files exist
- Content script has reasonable size
- No dev server references
- Manifest is valid

### Rule 4: Don't Commit dist/

The `dist/` folder is gitignored. It should be:
- Generated locally for testing
- Generated by CI/CD for releases
- Never committed to version control

## Build Optimization

### Size Optimization

Current sizes (optimized):
- Content script: 39.63 KB (includes all extraction logic)
- Popup script: 15.04 KB (includes UI logic)
- Styles: 11.54 KB
- Total: ~66 KB (excellent for feature set)

**How it's achieved:**
- esbuild minification
- Tree shaking (removes unused code)
- No external dependencies at runtime
- Efficient selectors and DOM operations

### Performance Optimization

Build time: ~100-120ms

**How it's achieved:**
- Vite's fast bundler
- Parallel processing
- Incremental builds
- Efficient caching

## Troubleshooting

### Build Fails

**Check:**
```bash
# Clear caches
rm -rf dist node_modules .vite

# Reinstall
pnpm install

# Try build again
pnpm build
```

### Build Succeeds But Extension Fails

**Verify build output:**
```bash
# Check content script size
ls -lh dist/src/content/index.js
# Should be ~39-40KB

# Check for dev imports
grep -r "localhost:5173" dist/
# Should return nothing

# Check manifest exists
cat dist/manifest.json
# Should show valid JSON
```

### HMR Errors in Console

**Problem:** Using `pnpm dev` for extension testing

**Solution:** Use `pnpm build` instead

### CORS Errors from localhost:5173

**Problem:** Dev server running while extension loaded

**Solution:**
1. Stop dev server (Ctrl+C)
2. Run `pnpm build`
3. Reload extension

## Advanced Configuration

### Custom Build Options

You can modify `vite.config.js` for custom needs:

**Change output directory:**
```javascript
build: {
  outDir: 'build', // Instead of 'dist'
}
```

**Enable source maps in production:**
```javascript
build: {
  sourcemap: true, // Always generate source maps
}
```

**Adjust chunk size warnings:**
```javascript
build: {
  chunkSizeWarningLimit: 500, // KB
}
```

### Environment Variables

Create `.env` file for build-time constants:

```bash
VITE_APP_VERSION=1.0.0
VITE_API_URL=https://api.example.com
```

Access in code:
```javascript
console.log(import.meta.env.VITE_APP_VERSION);
```

## Best Practices

1. **Always build before testing** - Never rely on dev mode for extension testing
2. **Verify build output** - Use `check-build.sh` before deploying
3. **Keep builds clean** - Regular `rm -rf dist && pnpm build`
4. **Monitor bundle size** - Watch for unexpected growth
5. **Test production builds** - Deploy what you build, build what you test

## Related Documentation

- [Installation Guide](installation.md) - How to build and load the extension
- [Architecture Overview](../architecture/overview.md) - Understanding the codebase
- [Troubleshooting](../troubleshooting/common-issues.md) - Solving build problems
