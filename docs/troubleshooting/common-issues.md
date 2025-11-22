# Common Issues and Solutions

## Table of Contents

1. [Console Errors](#console-errors)
2. [Button Disabled](#button-disabled)
3. [Build Issues](#build-issues)
4. [Extraction Problems](#extraction-problems)
5. [Storage Issues](#storage-issues)

## Console Errors

### YouTube Errors (NOT Our Extension)

**Symptoms**: Seeing errors in console like:
- `LegacyDataMixin will be applied...`
- `Permissions policy violation: unload is not allowed...`
- `403 (Forbidden)` or `404 (Not Found)` from `googlevideo.com`
- `Failed to load resource: videoplayback`

**Diagnosis**: ✅ **THESE ARE YOUTUBE'S ERRORS, NOT OURS**

All these errors come from YouTube's own code and do NOT affect the extension.

**Solution**: **IGNORE THEM**

To see only Seryon logs:
1. Open DevTools Console (F12)
2. In the filter box, type: `Seryon`
3. Press Enter

**What you SHOULD see**:
```
[Seryon] Content script loaded on YouTube!
[Seryon] Initialization complete!
[Seryon] Content script ready!
```

If you see these, **the extension is working perfectly!**

### localhost:5173 Errors (Dev Server Running)

**Symptoms**:
```
Failed to fetch dynamically imported module: http://localhost:5173/@vite/client
```

**Diagnosis**: Dev server (`pnpm dev`) is running while testing extension

**Solution**:
1. Stop any running `pnpm dev` process (Ctrl+C)
2. Delete dist folder: `rm -rf dist`
3. Rebuild: `pnpm build`
4. Reload extension in `chrome://extensions/`
5. Hard refresh YouTube page (Ctrl+Shift+R)

**Prevention**: Never run `pnpm dev` while testing the extension on real websites. Only use `pnpm build` + load from `dist/`

### Extension Errors (Actual Problems)

**Symptoms**: Errors starting with `[Seryon]`, `[Popup]`, or `[YouTubeExtractor]`

**Diagnosis**: Actual extension errors

**Solutions**:
1. Check the specific error message
2. See sections below for common errors
3. Check [Debugging Guide](debugging.md)

---

## Button Disabled

### Problem: "Extrair Comentários" Button is Grayed Out

**Symptoms**:
- Button not clickable
- Platform shows "Aguardando..." or "Erro"
- No response when clicking icon

**Common Causes**:

#### 1. Content Script Not Loaded

**Check**: Look for `[Seryon] Content script loaded` in console

**If missing**:
1. Reload extension from `chrome://extensions/`
2. Open a **NEW** YouTube tab (don't reuse existing)
3. Wait 3-5 seconds
4. Open popup again

#### 2. Not on YouTube Video Page

**Check**: URL must be `youtube.com/watch?v=...`

**If wrong page**:
- Navigate to an actual video page
- Not playlists (`/playlist`)
- Not homepage (`/`)
- Not channel pages (`/@username`)

#### 3. Platform Detection Failing

**Check**: Console shows initialization logs?

**If not initializing**:
1. Check extension is loaded: `chrome://extensions/`
2. Verify permissions are granted
3. See [Platform Detection](platform-detection.md)

---

## Build Issues

### Build Command Fails

**Symptoms**: `pnpm build` returns errors

**Common Causes**:

#### Missing Dependencies

**Error**: `Cannot find module 'vite'`

**Solution**:
```bash
rm -rf node_modules
pnpm install
pnpm build
```

#### Old Node Version

**Error**: `Unexpected token...`

**Solution**:
```bash
node --version  # Should be 18+
# Upgrade Node if needed
pnpm build
```

#### Corrupted Cache

**Error**: Various build errors

**Solution**:
```bash
rm -rf dist node_modules .vite
pnpm install
pnpm build
```

### Build Succeeds But Extension Fails

**Symptoms**: Build completes but extension doesn't work

**Verification**:
```bash
./check-build.sh
```

**Check**:
- Content script size (~39KB)
- No `localhost:5173` references
- Manifest.json exists and is valid

**If verification fails**:
1. Clean build: `rm -rf dist`
2. Rebuild: `pnpm build`
3. Verify again

---

## Extraction Problems

### No Comments Extracted

**Symptoms**: Extraction completes with 0 comments

**Possible Causes**:

#### 1. Comments Disabled

**Check**: YouTube shows "Comments are turned off"

**Solution**: This is expected. Choose a different video.

#### 2. Comments Not Loaded

**Check**: Can you see comments on the page?

**Solution**:
- Scroll down manually to load comments
- Wait for page to fully load
- Refresh page and try again

#### 3. YouTube DOM Changed

**Check**: Other extractions working?

**Solution**: YouTube may have updated their HTML structure. See [Debugging Guide](debugging.md) for selector updates.

### Incomplete Extraction

**Symptoms**: Extracted fewer comments than expected

**Possible Causes**:

#### 1. Timeout Reached

**Check**: Console shows "timeout" message

**Solution**:
- Use bulk mode (more efficient)
- Try again with better internet connection
- Accept partial results or retry

#### 2. Scrolling Stopped Too Early

**Check**: Count mismatch warning shown

**Solution**:
- Retry extraction
- Use incremental mode for difficult videos
- Check [Bulk Extraction](../features/bulk-extraction.md)

### Extraction Hangs/Freezes

**Symptoms**: Progress bar stuck, no updates

**Solutions**:
1. Wait 30 seconds (might be scrolling large section)
2. If truly stuck, reload page and retry
3. Check console for specific errors
4. Try incremental mode instead of bulk

---

## Storage Issues

### Storage Info Loading Forever

**Symptoms**: "Informações de Armazenamento" shows loading spinner forever

**Solution**:
```javascript
// This was fixed in recent updates
// If still occurring:
1. Reload extension
2. Reopen popup
3. Check console for errors
```

### Quota Exceeded

**Symptoms**: Error "QUOTA_EXCEEDED"

**Solution**:
```javascript
// Clean old extractions
1. Open popup
2. Go to History
3. Delete old extractions
4. Or use storage cleanup feature
```

**Prevention**: Periodically clean old extractions (keep last 20)

### History Not Showing

**Symptoms**: No extractions in history

**Check**:
1. Have you extracted any videos?
2. Check storage: Open DevTools → Application → Storage → Local Storage

**Solution**:
- If storage is empty, extractions weren't saved
- Check console for save errors
- Verify extension permissions include "storage"

---

## Quick Fixes

### Universal "Try This First" Steps

For most issues:

```bash
1. Reload Extension
   chrome://extensions/ → Click reload icon

2. Hard Refresh Page
   Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)

3. Open NEW Tab
   Don't reuse existing tabs

4. Check Console
   F12 → Filter by "Seryon"

5. Verify Build
   cd seryon && ./check-build.sh
```

### Complete Reset

If nothing works:

```bash
1. Remove Extension
   chrome://extensions/ → Remove button

2. Close ALL Chrome Windows
   Completely quit Chrome

3. Clean Build
   cd seryon
   rm -rf dist
   pnpm build

4. Reopen Chrome
   Fresh start

5. Load Extension
   chrome://extensions/ → Load unpacked → Select dist/

6. Test on New YouTube Tab
   Open fresh video page
```

---

## Getting Help

### Information to Provide

When reporting issues:

1. **Chrome Version**: `chrome://version/`
2. **Extension Version**: Check `manifest.json`
3. **Video URL**: Which video failed
4. **Console Logs**: Copy `[Seryon]` logs
5. **Steps to Reproduce**: What you did
6. **Screenshot**: If UI issue

### Where to Look

1. **This Documentation**: Check all troubleshooting guides
2. **Console Logs**: Filter by "Seryon" for extension logs
3. **Build Verification**: Run `./check-build.sh`
4. **Extension Page**: Check `chrome://extensions/` for errors

---

## Related Documentation

- [Platform Detection Issues](platform-detection.md)
- [Debugging Guide](debugging.md)
- [Installation Guide](../setup/installation.md)
- [Build Configuration](../setup/build-configuration.md)

---

## Summary

Most "errors" are actually YouTube's errors, not ours! Use the console filter to see only Seryon logs.

**Common fixes**:
- ✅ Reload extension + hard refresh page
- ✅ Use `pnpm build` (not `pnpm dev`)
- ✅ Load from `dist/` folder
- ✅ Open new tabs instead of reloading
- ✅ Wait for initialization before clicking button

**Still stuck?** Check the specific guides above or the debugging guide for advanced troubleshooting.
