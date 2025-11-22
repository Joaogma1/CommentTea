# Platform Detection Troubleshooting

## Overview

Platform detection is the process where the extension identifies if the current page is a supported platform (YouTube) and enables extraction functionality.

## How It Works

```
1. User opens popup
   └─► Popup requests page info from content script

2. Content script checks
   ├─► Is URL youtube.com/watch?
   ├─► Is content script initialized?
   └─► Returns platform status

3. Popup receives response
   ├─► If supported → Enable button
   └─► If not supported → Show warning

4. Real-time updates
   └─► Content script sends 'content_ready' message when initialized
```

## Common Issues

### Issue 1: Button Disabled on YouTube Video

**Symptoms**:
- On valid YouTube video page
- Button stays grayed out
- Shows "Aguardando..." or nothing

**Root Cause**: Race condition - popup opens before content script initializes

**Solution**: Extension now has automatic retry logic with exponential backoff

**Manual Fix If Needed**:
1. Wait 3-5 seconds
2. Close and reopen popup
3. If still failing, reload page (Ctrl+R)
4. Open popup again

**Verification**:
```javascript
// In console, check:
console.log(window.location.href); // Should include /watch?v=
// You should also see [Seryon] logs
```

### Issue 2: Detection Works Sometimes, Not Always

**Symptoms**: Inconsistent behavior - works on some pages, not others

**Possible Causes**:

#### A. Opening Popup Too Quickly

**Problem**: Popup opened before page/content script ready

**Solution**: Wait for page to fully load before opening popup

**Verification**: See `[Seryon] Content script loaded` in console

#### B. Content Script Not Injecting

**Problem**: Extension not configured correctly

**Check**:
1. Go to `chrome://extensions/`
2. Find Seryon extension
3. Check "Errors" section

**Solution**:
- If errors shown, reload extension
- Verify manifest permissions include YouTube
- Rebuild extension: `pnpm build`

#### C. YouTube SPA Navigation

**Problem**: YouTube is a Single Page Application - navigating doesn't reload page

**Solution**: Extension listens for URL changes automatically

**Manual workaround**: Refresh page after navigating to new video

### Issue 3: Shows "Unsupported" on YouTube

**Symptoms**: On YouTube but shows as not supported

**Diagnosis**: Check URL format

**Supported URLs**:
- ✅ `https://www.youtube.com/watch?v=VIDEO_ID`
- ✅ `https://youtube.com/watch?v=VIDEO_ID`
- ✅ `https://youtu.be/VIDEO_ID`

**NOT Supported**:
- ❌ Homepage: `https://youtube.com/`
- ❌ Playlists: `https://youtube.com/playlist?list=...`
- ❌ Channels: `https://youtube.com/@username`
- ❌ Shorts: `https://youtube.com/shorts/...`

**Solution**: Navigate to an actual video watch page

### Issue 4: Content Script Not Loading

**Symptoms**: No `[Seryon]` logs in console

**Diagnosis**: Content script failed to inject

**Possible Causes**:

#### A. Extension Not Loaded Properly

**Check**: `chrome://extensions/` shows Seryon enabled

**Solution**:
1. Reload extension (click reload icon)
2. Verify "Service worker" is active
3. Check no errors displayed

#### B. Wrong Folder Loaded

**Check**: Extension loaded from `dist/` folder?

**Solution**:
1. Remove extension
2. Rebuild: `pnpm build`
3. Load from correct path: `.../seryon/dist`

#### C. Permissions Missing

**Check**: Manifest includes YouTube in `host_permissions`

**Solution**:
1. Verify `manifest.json` in `dist/` includes:
   ```json
   "host_permissions": [
     "https://www.youtube.com/*",
     "https://youtube.com/*"
   ]
   ```
2. If missing, rebuild extension

#### D. Dev Server Running

**Check**: Console shows `localhost:5173` errors

**Solution**:
1. Stop `pnpm dev` (Ctrl+C)
2. Run `pnpm build`
3. Reload extension
4. Refresh page

## Retry Logic Explained

### Automatic Retry System

Extension attempts connection 5 times with exponential backoff:

```
Attempt 1: 1000ms delay
Attempt 2: 1500ms delay
Attempt 3: 2250ms delay
Attempt 4: 3375ms delay
Attempt 5: 5000ms delay
```

**Total wait time**: ~13 seconds maximum

**UI Updates**: Shows "Aguardando página carregar... (X/5)"

### When Retry Fails

After 5 attempts, shows error: "Erro ao conectar. Recarregue a página."

**Actions**:
1. Reload page (Ctrl+R)
2. Check console for errors
3. Verify content script loaded
4. Try complete reset (see below)

## Debugging Platform Detection

### Step 1: Verify Content Script

```javascript
// In YouTube page console:

// Check if content script loaded
console.log('[Debug] Testing content script...');

// Should show initialization logs
// If nothing appears, content script didn't load
```

### Step 2: Manual Platform Check

```javascript
// In YouTube page console:

const isYouTube = window.location.hostname.includes('youtube.com');
const isVideo = window.location.pathname.includes('/watch');

console.log('Is YouTube?', isYouTube);
console.log('Is Video?', isVideo);
console.log('Should work?', isYouTube && isVideo);
```

**Expected**: All should be `true`

### Step 3: Check Message Passing

```javascript
// In popup console (right-click popup → Inspect):

chrome.tabs.query({active: true, currentWindow: true}, async (tabs) => {
  console.log('Current tab:', tabs[0].url);

  try {
    const response = await chrome.tabs.sendMessage(tabs[0].id, {
      action: 'getPageInfo'
    });
    console.log('Response:', response);
  } catch (error) {
    console.error('Error:', error);
    console.log('Last error:', chrome.runtime.lastError);
  }
});
```

**Expected Response**:
```javascript
{
  url: "https://youtube.com/watch?v=...",
  title: "...",
  isVideo: true,
  platform: "youtube",
  isSupported: true,
  initialized: true
}
```

### Step 4: Check Extension ID

```javascript
// In YouTube page console:
console.log('Extension ID:', chrome.runtime.id);

// Should show extension ID, not undefined
// If undefined, content script isn't running
```

## Complete Reset Procedure

If platform detection consistently fails:

```bash
# Step 1: Remove Extension
1. Go to chrome://extensions/
2. Click "Remove" on Seryon
3. Close ALL Chrome windows
4. Reopen Chrome

# Step 2: Clean Build
cd /path/to/seryon
rm -rf dist node_modules
pnpm install
pnpm build

# Step 3: Verify Build
./check-build.sh
# Should show all ✅ checks

# Step 4: Load Fresh
1. Go to chrome://extensions/
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select /path/to/seryon/dist
5. Verify no errors

# Step 5: Test
1. Open NEW YouTube tab
2. Navigate to video
3. Wait 3 seconds
4. Open extension popup
5. Should show "YOUTUBE detectado"
```

## Advanced Debugging

### Enable Verbose Logging

```javascript
// In content script, add:
const DEBUG = true;

if (DEBUG) {
  console.log('[Debug] Every step...');
}
```

### Monitor Initialization

```javascript
// In content script:
console.log('[Debug] Starting initialization...');
console.log('[Debug] YouTube detected:', canExtract());
console.log('[Debug] Video player:', document.querySelector('video'));
console.log('[Debug] Comments section:', document.querySelector('ytd-comments'));
```

### Test Content Script Manually

```javascript
// In YouTube page console:

// Simulate content script
const isYouTube = window.location.hostname.includes('youtube.com');
const isVideoPage = window.location.pathname.includes('/watch');
const hasPlayer = !!document.querySelector('video');
const hasComments = !!document.querySelector('ytd-comments');

console.log({
  isYouTube,
  isVideoPage,
  hasPlayer,
  hasComments,
  shouldWork: isYouTube && isVideoPage && hasPlayer
});
```

## Prevention Best Practices

### For Users

1. **Wait for Load**: Let page fully load before opening popup
2. **New Tabs**: Open new tabs instead of navigating in existing ones
3. **Refresh**: Refresh page if detection seems stuck
4. **Patience**: Wait 3-5 seconds for initialization

### For Developers

1. **Always Build**: Use `pnpm build`, never `pnpm dev` for testing
2. **Clean Builds**: Regularly clean and rebuild
3. **Test Scenarios**: Test on slow connections, fast opens, navigation
4. **Monitor Logs**: Keep console open during development

## Related Documentation

- [Common Issues](common-issues.md) - Other troubleshooting
- [Debugging Guide](debugging.md) - Advanced debugging
- [Installation](../setup/installation.md) - Proper installation steps

## Summary

Platform detection issues are usually caused by:
- ✅ **Race conditions** - Fixed with retry logic
- ✅ **Wrong URL** - Must be /watch?v= page
- ✅ **Content script not loaded** - Check build and reload
- ✅ **Dev server running** - Use production build

**Most issues resolve by**:
1. Waiting 3-5 seconds before opening popup
2. Using fresh page loads
3. Reloading extension if needed

The extension now has robust retry logic that handles most edge cases automatically!
