# Debugging Guide

## Console Filtering

### See Only Extension Logs

```
Filter in DevTools Console:
Seryon
```

Shows only logs from the extension, hiding YouTube's noise.

### Extension Log Prefixes

- `[Seryon]` - General extension logs
- `[YouTubeExtractor]` - Extraction operations
- `[ScrollController]` - Scrolling logic
- `[ExtractionService]` - Service layer
- `[Storage]` - Storage operations
- `[Popup]` - Popup UI logs

### Console Shortcuts

```javascript
// Clear console
clear()

// Copy object to clipboard
copy(object)

// Monitor function calls
monitor(functionName)
unmonitor(functionName)
```

## Inspecting Extension Components

### Content Script Context

**Access**: YouTube page console (F12)

**What you can inspect**:
- DOM elements
- Content script variables (if exposed)
- Extraction progress
- Platform detection

**Useful commands**:
```javascript
// Check if content script loaded
typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id

// Test YouTube selectors
document.querySelectorAll('ytd-comment-thread-renderer').length

// Check video player
document.querySelector('video')
```

### Popup Context

**Access**: Right-click popup → "Inspect"

**What you can inspect**:
- Popup HTML/CSS
- Popup JavaScript state
- Message passing with content script
- Storage operations

**Useful commands**:
```javascript
// Get current tab
chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
  console.log(tabs[0]);
});

// Send test message
chrome.tabs.sendMessage(tabId, {action: 'test'}, (response) => {
  console.log(response);
});

// Check storage
chrome.storage.local.get(null, (data) => {
  console.log('All storage:', data);
});
```

### Service Worker (Background)

**Access**: chrome://extensions/ → "Inspect views: service worker"

**What you can inspect**:
- Extension lifecycle
- Background message handling
- Global state

## Common Debugging Scenarios

### Debug Extraction Stuck

```javascript
// In YouTube page console:

// Check comment count
const comments = document.querySelectorAll('ytd-comment-thread-renderer');
console.log('Comments visible:', comments.length);

// Check if scrolling works
window.scrollTo(0, document.body.scrollHeight);
setTimeout(() => {
  const newComments = document.querySelectorAll('ytd-comment-thread-renderer');
  console.log('Comments after scroll:', newComments.length);
}, 2000);
```

### Debug Selector Changes

```javascript
// Test YouTube selectors:

const selectors = {
  commentElement: 'ytd-comment-thread-renderer',
  author: '#author-text',
  text: '#content-text',
  likes: '#vote-count-middle',
  sortDropdown: '#sort-menu-button'
};

Object.entries(selectors).forEach(([name, selector]) => {
  const found = document.querySelectorAll(selector).length;
  console.log(`${name}: ${found} elements`);
});
```

### Debug Storage

```javascript
// In popup console:

// List all extractions
chrome.storage.local.get(null, (data) => {
  const keys = Object.keys(data);
  const extractionKeys = keys.filter(k => k.startsWith('seryon_extraction_'));
  console.log(`Found ${extractionKeys.length} extractions`);
  extractionKeys.forEach(key => {
    chrome.storage.local.get(key, (result) => {
      console.log(key, result[key]);
    });
  });
});

// Check storage usage
chrome.storage.local.getBytesInUse(null, (bytes) => {
  console.log(`Storage used: ${(bytes / 1024 / 1024).toFixed(2)} MB`);
});
```

### Debug Message Passing

```javascript
// Add logging to message handlers:

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Debug] Message received:', message);
  console.log('[Debug] From:', sender);

  // Handle message...

  console.log('[Debug] Sending response:', response);
  sendResponse(response);
  return true;
});
```

## Testing YouTube Selector Changes

YouTube frequently updates their DOM. Test selectors:

```javascript
// Test comment structure
const comment = document.querySelector('ytd-comment-thread-renderer');

if (comment) {
  console.log('Comment element:', comment);
  console.log('Author:', comment.querySelector('#author-text')?.textContent);
  console.log('Text:', comment.querySelector('#content-text')?.textContent);
  console.log('Likes:', comment.querySelector('#vote-count-middle')?.textContent);
  console.log('Time:', comment.querySelector('#published-time-text')?.textContent);
} else {
  console.error('Comment element not found - selector may have changed!');
}
```

## Performance Profiling

### Memory Usage

```javascript
// In extension console:
console.memory
// Shows: jsHeapSizeLimit, totalJSHeapSize, usedJSHeapSize
```

### Execution Time

```javascript
// Wrap extraction with timing:
console.time('extraction');
await extractionService.extractComments('bulk');
console.timeEnd('extraction');
```

### Storage Size

```javascript
// Check individual extraction size:
chrome.storage.local.get('seryon_extraction_...', (result) => {
  const json = JSON.stringify(result);
  const bytes = new Blob([json]).size;
  console.log(`Extraction size: ${(bytes / 1024).toFixed(2)} KB`);
});
```

## Error Tracking

### Add Try-Catch Blocks

```javascript
try {
  // Risky operation
  const result = await someOperation();
} catch (error) {
  console.error('[Debug] Operation failed:', error);
  console.error('[Debug] Stack trace:', error.stack);
  console.error('[Debug] Error details:', {
    name: error.name,
    message: error.message
  });
}
```

### Track Promise Rejections

```javascript
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Debug] Unhandled promise rejection:', event.reason);
});
```

## Network Debugging

### Monitor XHR Requests

While extension doesn't make network requests, YouTube does:

1. Open DevTools → Network tab
2. Filter by "XHR"
3. Look for YouTube API calls
4. Check response data

### Check CORS Issues

```javascript
// In console:
fetch('https://youtube.com/api/...', {
  mode: 'no-cors' // Test if CORS is the issue
}).then(r => console.log('Success')).catch(e => console.error('Failed', e));
```

## Build Debugging

### Verify Build Output

```bash
# Check file sizes
ls -lh dist/src/content/index.js
ls -lh dist/assets/src/popup/*.js

# Check for dev imports
grep -r "localhost:5173" dist/
# Should return nothing

# Verify manifest
cat dist/manifest.json | jq .
# Should be valid JSON
```

### Test Production Build Locally

```bash
# Build
pnpm build

# Serve locally to test
cd dist
python3 -m http.server 8000

# Open browser to http://localhost:8000
# Test popup HTML directly
```

## Related Documentation

- [Common Issues](common-issues.md)
- [Platform Detection](platform-detection.md)
- [Architecture Overview](../architecture/overview.md)

## Quick Debug Checklist

When something breaks:

```
□ Check console for [Seryon] logs
□ Verify extension loaded in chrome://extensions/
□ Confirm on correct page type (YouTube video)
□ Test selectors manually in console
□ Check storage for saved data
□ Verify build is clean (no localhost refs)
□ Test with new tab, not reloaded page
□ Check service worker is active
□ Verify all permissions granted
□ Try complete clean rebuild
```

Most issues can be diagnosed by checking console logs and verifying the build is correct!
