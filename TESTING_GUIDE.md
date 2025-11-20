# Seryon Extension - Testing Guide

## Overview

This guide provides comprehensive testing procedures for the Seryon comment extraction system.

## Prerequisites

1. **Build the extension:**
   ```bash
   cd /Users/joaomauricio/159_7418/chrome_extension/seryon
   pnpm build
   ```

2. **Load in Chrome:**
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist/` folder

## Test Scenarios

### 1. Basic Extraction Test

**Objective:** Verify basic comment extraction functionality

**Steps:**
1. Open a YouTube video with comments: https://www.youtube.com/watch?v=dQw4w9WgXcQ
2. Click the Seryon extension icon
3. Verify platform is detected (green checkmark, "YOUTUBE detectado")
4. Click "Extrair Comentários" button
5. Observe progress bar and messages
6. Wait for extraction to complete

**Expected Results:**
- Progress bar animates from 0% to 100%
- Progress messages appear (e.g., "Carregando comentários...", "Extraindo...")
- Results section appears with:
  - Video information (title, channel, views)
  - Statistics (total comments, likes, etc.)
  - Comment preview (first 10 comments)
- No errors displayed

**Success Criteria:**
- ✅ At least 10 comments extracted
- ✅ Video metadata displayed correctly
- ✅ Statistics calculated accurately
- ✅ Comments shown with author, text, likes

---

### 2. Large Comment Set Test

**Objective:** Test auto-scroll and bulk extraction

**Steps:**
1. Open a popular video with 1000+ comments
2. Extract comments
3. Observe scrolling behavior
4. Check final comment count

**Expected Results:**
- Extension auto-scrolls to load all comments
- Progress updates show increasing comment counts
- Extraction completes within 5 minutes
- All comments extracted (verify count matches YouTube's count)

**Success Criteria:**
- ✅ Auto-scroll works without getting stuck
- ✅ Handles at least 500+ comments
- ✅ No crashes or timeouts

---

### 3. Reply Thread Extraction Test

**Objective:** Verify reply extraction and nesting

**Steps:**
1. Find a video with comment replies
2. Extract comments
3. Verify replies are captured

**Expected Results:**
- Main comments show reply count
- Nested replies extracted correctly
- Reply metadata includes parentId

**Success Criteria:**
- ✅ Replies linked to parent comments
- ✅ Reply count matches actual replies
- ✅ All reply data extracted (author, text, likes)

---

### 4. Special Comment Types Test

**Objective:** Test handling of special comments

**Test Cases:**

#### a) Pinned Comments
- Video with pinned comment
- Verify `isPinned: true` in extracted data

#### b) Channel Owner Comments
- Video where creator commented
- Verify `isChannelOwner: true` and "OWNER" badge

#### c) Long Comments
- Comments with "Read more" expansion
- Verify full text extracted

#### d) Comments with Links/Emojis
- Comments containing URLs and emojis
- Verify special characters preserved

**Success Criteria:**
- ✅ All special comment types identified correctly
- ✅ Badges displayed in UI
- ✅ Full text extracted regardless of length

---

### 5. Storage and Persistence Test

**Objective:** Verify data storage functionality

**Steps:**
1. Extract comments from a video
2. Check "Informações de Armazenamento" in popup
3. Refresh the page
4. Click extension icon again
5. Click "Ver Histórico"

**Expected Results:**
- Storage info shows usage and extraction count
- History lists previous extraction
- Clicking history item loads results
- All data persists after refresh

**Success Criteria:**
- ✅ Extractions saved to chrome.storage.local
- ✅ History accessible and loadable
- ✅ Data persists across browser sessions
- ✅ Storage quota not exceeded

---

### 6. Export Functionality Test

**Objective:** Test JSON export feature

**Steps:**
1. Complete an extraction
2. Click "Exportar JSON" button
3. Open downloaded file

**Expected Results:**
- JSON file downloads
- Filename format: `seryon-comments-{videoId}-{timestamp}.json`
- File contains valid JSON
- All comment data included

**Success Criteria:**
- ✅ File downloads successfully
- ✅ JSON is valid and parseable
- ✅ Contains all extracted data

---

### 7. Error Handling Tests

**Objective:** Verify error handling and edge cases

#### Test 7a: Disabled Comments
1. Open video with comments disabled
2. Try to extract

**Expected:** Error message "Comments are disabled for this video"

#### Test 7b: No Comments Yet
1. Open very new video with 0 comments
2. Try to extract

**Expected:** Completes with "0 comentários" message

#### Test 7c: Non-YouTube Page
1. Open non-YouTube page
2. Check extension popup

**Expected:** Warning "Abra uma página de vídeo do YouTube"

#### Test 7d: Network Issues
1. Start extraction
2. Disconnect internet mid-extraction

**Expected:** Graceful error handling with retry options

**Success Criteria:**
- ✅ All edge cases handled gracefully
- ✅ Clear error messages displayed
- ✅ No crashes or infinite loops

---

### 8. Performance Test

**Objective:** Measure performance metrics

**Metrics to Track:**
- Time to extract 100 comments
- Time to extract 500 comments
- Time to extract 1000+ comments
- Memory usage during extraction
- Storage space used per extraction

**Expected Performance:**
- 100 comments: < 30 seconds
- 500 comments: < 2 minutes
- 1000 comments: < 5 minutes
- Memory: < 100MB
- Storage per extraction: < 1MB

**Success Criteria:**
- ✅ Meets performance targets
- ✅ No memory leaks
- ✅ Browser remains responsive

---

### 9. UI/UX Test

**Objective:** Verify user interface quality

**Checklist:**
- [ ] Popup opens instantly
- [ ] All buttons are clickable and responsive
- [ ] Progress bar animates smoothly
- [ ] Text is readable and properly sized
- [ ] Colors and contrast are good
- [ ] No layout issues or overflow
- [ ] Scrolling works in comment lists
- [ ] History section navigates correctly
- [ ] All icons display properly

**Success Criteria:**
- ✅ UI is intuitive and polished
- ✅ No visual bugs or glitches
- ✅ Responsive to user actions

---

### 10. Multi-Video Test

**Objective:** Test extraction from multiple videos

**Steps:**
1. Extract from Video A
2. Navigate to Video B
3. Extract from Video B
4. Check history shows both extractions
5. Verify each extraction is separate

**Success Criteria:**
- ✅ Can extract from multiple videos
- ✅ Each extraction stored separately
- ✅ History correctly shows all extractions
- ✅ No data mixing between videos

---

## Development Testing

### Console Logs Check

Open Chrome DevTools (F12) and check console for:

1. **Content Script Logs:**
   - `[Seryon] Content script loaded`
   - `[YouTubeExtractor] Starting extraction...`
   - `[Seryon] Extraction complete`

2. **Popup Logs:**
   - `[Popup] Initializing...`
   - `[Popup] Platform detected`

3. **Error Logs:**
   - Should show no unexpected errors
   - Expected warnings are OK

### Storage Inspection

1. Open `chrome://extensions/`
2. Click "Inspect views: service worker" on Seryon
3. Go to Application tab → Storage → Local Storage
4. Verify `seryon_extraction_*` keys exist
5. Check data structure is correct

### Network Inspection

1. Open DevTools → Network tab
2. Start extraction
3. Verify:
   - No unexpected network calls
   - No failed requests
   - Chrome storage API used (not visible in Network)

---

## Automated Test Scenarios

For future implementation with Playwright MCP:

```javascript
// Example test structure
test('Extract comments from YouTube video', async () => {
  // Navigate to video
  await page.goto('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  
  // Open extension popup
  const popup = await openExtensionPopup();
  
  // Click extract button
  await popup.click('#extractBtn');
  
  // Wait for completion
  await popup.waitForSelector('.results-section:not(.hidden)');
  
  // Verify results
  const commentCount = await popup.textContent('.stat-value');
  expect(parseInt(commentCount)).toBeGreaterThan(0);
});
```

---

## Known Issues / Limitations

Document any known issues found during testing:

1. **YouTube DOM Changes:** If YouTube updates their DOM structure, selectors may need updating
2. **Very Large Videos:** Videos with 5000+ comments may take >10 minutes
3. **Rate Limiting:** Rapid successive extractions might trigger YouTube rate limits
4. **Mobile YouTube:** Not tested on mobile version of YouTube

---

## Reporting Issues

When reporting bugs, include:

1. Chrome version
2. Extension version
3. Video URL where issue occurred
4. Steps to reproduce
5. Console logs (F12 → Console)
6. Screenshot of error (if applicable)

---

## Test Summary Template

```
Date: [Date]
Tester: [Name]
Version: 1.0.0

Test Results:
- Basic Extraction: ✅ / ❌
- Large Comment Set: ✅ / ❌
- Reply Threads: ✅ / ❌
- Special Comments: ✅ / ❌
- Storage: ✅ / ❌
- Export: ✅ / ❌
- Error Handling: ✅ / ❌
- Performance: ✅ / ❌
- UI/UX: ✅ / ❌
- Multi-Video: ✅ / ❌

Issues Found: [Number]
Blockers: [Number]
Notes: [Additional comments]
```

---

## Next Steps

After completing all tests:

1. ✅ Mark any failing tests
2. ✅ Create issues for bugs found
3. ✅ Update documentation based on findings
4. ✅ Plan fixes for critical issues
5. ✅ Re-test after fixes

## Manual Test Execution

Execute tests manually and document results. The extension is now ready for comprehensive testing across various YouTube videos and scenarios.

