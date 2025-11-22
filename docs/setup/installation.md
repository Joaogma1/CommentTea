# Installation Guide

## Prerequisites

- **Node.js** 18 or higher
- **pnpm** package manager
- **Google Chrome** or Chromium-based browser
- **Developer mode** enabled in Chrome

## Quick Start

### 1. Install Dependencies

```bash
cd /Users/joaomauricio/159_7418/chrome_extension/seryon
pnpm install
```

### 2. Build the Extension

```bash
pnpm build
```

The built extension will be in the `dist/` folder.

**Expected output:**
```
dist/serviceWorker.js                    0.05 kB
dist/manifest.json                       0.80 kB
dist/src/popup/index.html                6.77 kB
dist/src/content/index.js               39.63 kB
dist/assets/index-*.css                 11.54 kB
dist/assets/src/popup/index-*.js        15.04 kB
```

### 3. Load Extension in Chrome

**Step-by-step:**

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **"Developer mode"** (toggle in the top right)
3. Click **"Load unpacked"** button
4. Navigate to and select the `dist/` folder:
   ```
   /Users/joaomauricio/159_7418/chrome_extension/seryon/dist
   ```
5. Click **"Select"** or **"Open"**

**Verification:**
- Extension should appear in the list as "Seryon"
- No errors should be displayed
- Extension icon should appear in toolbar

### 4. Test on YouTube

1. Open a **new tab** (Cmd+T / Ctrl+T)
2. Navigate to any YouTube video (e.g., `https://www.youtube.com/watch?v=dQw4w9WgXcQ`)
3. Wait for the page to fully load
4. Open DevTools Console (F12 or Cmd+Option+I)
5. Filter by "Seryon" to see extension logs

**Expected console output:**
```
[Seryon] Content script loaded on YouTube!
[Seryon] YouTube page detected: https://youtube.com/watch?v=...
[Seryon] Initializing on YouTube...
[Seryon] YouTube video player found
[Seryon] Initialization complete!
[Seryon] Content script ready!
```

6. Click the **Seryon extension icon** in the toolbar
7. Popup should open and show: **"✅ YOUTUBE detectado"**
8. **"Extrair Comentários"** button should be enabled (not grayed out)

## Important Notes

### ⚠️ Common Mistakes to Avoid

**DO NOT use `pnpm dev` for testing the extension:**
- `pnpm dev` starts a development server on `localhost:5173`
- This causes CORS errors when content scripts try to load
- Only use `pnpm dev` for popup UI development in isolation

**Always use `pnpm build` for testing:**
- Creates standalone, self-contained bundles
- No external dependencies or dev server required
- Works correctly on YouTube and other sites

### 🔄 Reload After Changes

**Workflow:**
1. Make code changes
2. Run `pnpm build`
3. Go to `chrome://extensions/`
4. Click the reload icon ↻ on Seryon extension
5. Hard refresh YouTube page (Ctrl+Shift+R / Cmd+Shift+R)
6. Test changes

### 🗑️ Removing Old Extension

If you need a clean install:
1. Go to `chrome://extensions/`
2. Find "Seryon" extension
3. Click **Remove** button (trash icon)
4. **Close ALL Chrome windows**
5. **Reopen Chrome**
6. Follow installation steps again

This clears all caches and ensures a fresh start.

## Build Verification

Use the included build verification script:

```bash
./check-build.sh
```

**Expected checks:**
- ✅ Content script size (~39KB)
- ✅ No dev imports (no localhost:5173 references)
- ✅ Manifest clean with proper permissions
- ✅ All required files present

## Troubleshooting

### Extension Not Showing Up

**Check:**
- Developer mode is enabled in `chrome://extensions/`
- You selected the `dist/` folder, not `src/` or root folder
- No error messages displayed in extensions page

**Solution:**
- Remove and reinstall the extension
- Check that `pnpm build` completed successfully
- Verify `dist/manifest.json` exists

### Console Errors About localhost:5173

**Problem:** Extension trying to load from dev server

**Solution:**
1. Stop any running `pnpm dev` process (Ctrl+C)
2. Delete `dist/` folder: `rm -rf dist`
3. Rebuild: `pnpm build`
4. Reload extension in Chrome
5. Hard refresh YouTube page

### Button Stays Disabled

**Problem:** Platform detection failing

**Check console for:**
```javascript
[Popup] Platform detected successfully!
```

**If missing:**
1. Reload extension from `chrome://extensions/`
2. Open a **new YouTube tab** (not just refresh)
3. Wait 3-5 seconds for initialization
4. Open popup again

**If still failing:**
- Check [Platform Detection troubleshooting](../troubleshooting/platform-detection.md)

### Content Script Not Loading

**Symptoms:**
- No `[Seryon]` logs in console
- Button disabled in popup
- No platform detected

**Solution:**
1. Verify extension is loaded from correct folder (`dist/`)
2. Check extension permissions in `chrome://extensions/`
3. Reload extension
4. Open YouTube in **new tab** (don't reuse existing tabs)
5. Check console immediately after page load

## Development Setup

### For Active Development

1. Make changes to source files in `src/`
2. Run `pnpm build` after each change
3. Reload extension from `chrome://extensions/`
4. Test on YouTube

### For Popup UI Development Only

You can use the dev server for popup development:

```bash
pnpm dev
```

Then open `http://localhost:5173/src/popup/index.html` in browser.

**Warning:** This does NOT test the full extension functionality. Always use `pnpm build` + load in Chrome for complete testing.

## Verification Checklist

After installation:

- [ ] Extension appears in `chrome://extensions/`
- [ ] No errors shown on extensions page
- [ ] Extension icon visible in toolbar
- [ ] Console shows `[Seryon]` initialization logs on YouTube
- [ ] Popup opens when clicking icon
- [ ] Platform shows as "✅ YOUTUBE detectado"
- [ ] Extract button is enabled (not grayed out)
- [ ] Clicking button starts extraction
- [ ] Progress bar animates
- [ ] Results display after extraction

If all boxes are checked, installation is successful! ✅

## Next Steps

- See [User Guide](../guides/user-guide.md) for how to use the extension
- See [Testing Guide](../guides/testing-guide.md) for comprehensive testing
- See [Architecture Overview](../architecture/overview.md) to understand the codebase
