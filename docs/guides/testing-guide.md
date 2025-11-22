# Testing Guide

## Overview

Comprehensive testing guide for the Seryon Chrome Extension. This guide covers manual testing scenarios, automated testing setup, and best practices.

## Prerequisites

Before testing:

```bash
# Build the extension
cd /Users/joaomauricio/159_7418/chrome_extension/seryon
pnpm build

# Load in Chrome
1. chrome://extensions/
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select dist/ folder
```

## Manual Testing Scenarios

### Basic Extraction Test

**Objective**: Verify basic comment extraction functionality

**Steps**:
1. Open YouTube video: `https://www.youtube.com/watch?v=dQw4w9WgXcQ`
2. Click Seryon extension icon
3. Verify platform detected (✅ "YOUTUBE detectado")
4. Click "Extrair Comentários"
5. Observe progress bar and messages
6. Wait for completion

**Expected Results**:
- Progress bar animates 0% → 100%
- Progress messages appear
- Results section shows:
  - Video information
  - Statistics
  - Comment preview (first 10 comments)
- No errors displayed

**Success Criteria**:
- ✅ At least 10 comments extracted
- ✅ Video metadata displayed correctly
- ✅ Statistics calculated accurately
- ✅ Comments show author, text, likes

### Large Comment Set Test

**Objective**: Test auto-scroll and bulk extraction

**Steps**:
1. Open popular video with 1000+ comments
2. Select "Bulk" mode
3. Extract comments
4. Observe scrolling behavior
5. Check final comment count

**Expected Results**:
- Auto-scrolls to load all comments
- Progress updates show current/target counts
- Extraction completes within 5 minutes
- Count matches YouTube's displayed count

**Success Criteria**:
- ✅ Auto-scroll works smoothly
- ✅ Handles 500+ comments
- ✅ No crashes or timeouts

### Reply Thread Extraction

**Objective**: Verify reply extraction and nesting

**Steps**:
1. Find video with comment replies
2. Extract comments (bulk mode)
3. Verify replies captured

**Expected Results**:
- Main comments show reply count
- Nested replies extracted correctly
- Reply metadata includes parentId

**Success Criteria**:
- ✅ Replies linked to parent comments
- ✅ Reply count matches actual replies
- ✅ All reply data extracted

### Special Comment Types

**Test Cases**:

#### Pinned Comments
- Video with pinned comment
- Verify `isPinned: true` flag

#### Channel Owner Comments
- Video where creator commented
- Verify `isChannelOwner: true` and "OWNER" badge

#### Long Comments
- Comments with "Read more" expansion
- Verify full text extracted

#### Comments with Links/Emojis
- Comments containing URLs and emojis
- Verify special characters preserved

**Success Criteria**:
- ✅ All special types identified correctly
- ✅ Badges displayed in UI
- ✅ Full text extracted

### Storage and Persistence

**Objective**: Verify data storage functionality

**Steps**:
1. Extract comments from a video
2. Check "Informações de Armazenamento"
3. Refresh page
4. Click extension icon again
5. Check sync status

**Expected Results**:
- Storage info shows usage and count
- History lists previous extraction
- Sync status shows "Vídeo Sincronizado"
- Data persists after refresh

**Success Criteria**:
- ✅ Extractions saved to storage
- ✅ History accessible
- ✅ Data persists across sessions
- ✅ Storage quota not exceeded

### Export Functionality

**Objective**: Test JSON export

**Steps**:
1. Complete an extraction
2. Click "Exportar JSON"
3. Open downloaded file

**Expected Results**:
- JSON file downloads
- Filename: `seryon-comments-{videoId}-{timestamp}.json`
- File contains valid JSON
- All comment data included

**Success Criteria**:
- ✅ File downloads successfully
- ✅ JSON is valid and parseable
- ✅ Contains all extracted data

## Error Handling Tests

### Disabled Comments

**Steps**:
1. Open video with comments disabled
2. Try to extract

**Expected**: Clear error message

### No Comments Yet

**Steps**:
1. Open very new video with 0 comments
2. Try to extract

**Expected**: Completes with "0 comentários"

### Non-YouTube Page

**Steps**:
1. Open non-YouTube page
2. Check extension popup

**Expected**: Warning message

### Network Issues

**Steps**:
1. Start extraction
2. Disconnect internet mid-extraction

**Expected**: Graceful error with retry option

## Performance Testing

### Metrics to Track

- Time to extract 100 comments
- Time to extract 500 comments
- Time to extract 1000+ comments
- Memory usage during extraction
- Storage space per extraction

### Expected Performance

- 100 comments: < 30 seconds
- 500 comments: < 2 minutes
- 1000 comments: < 5 minutes
- Memory: < 100MB
- Storage: < 1MB per extraction

### Success Criteria

- ✅ Meets performance targets
- ✅ No memory leaks
- ✅ Browser remains responsive

## UI/UX Testing

### Checklist

- [ ] Popup opens instantly
- [ ] All buttons clickable and responsive
- [ ] Progress bar animates smoothly
- [ ] Text readable and properly sized
- [ ] Good colors and contrast
- [ ] No layout issues or overflow
- [ ] Scrolling works in lists
- [ ] History navigation correct
- [ ] All icons display properly

### Success Criteria

- ✅ UI intuitive and polished
- ✅ No visual bugs
- ✅ Responsive to user actions

## Multi-Video Testing

**Objective**: Test extraction from multiple videos

**Steps**:
1. Extract from Video A
2. Navigate to Video B
3. Extract from Video B
4. Check history shows both
5. Verify each extraction separate

**Success Criteria**:
- ✅ Can extract from multiple videos
- ✅ Each stored separately
- ✅ History shows all extractions
- ✅ No data mixing

## Console Verification

### Content Script Logs

Look for:
```
[Seryon] Content script loaded
[YouTubeExtractor] Starting extraction...
[Seryon] Extraction complete
```

### Popup Logs

Look for:
```
[Popup] Initializing...
[Popup] Platform detected
```

### No Unexpected Errors

Filter by "Seryon" - should show no errors

## Storage Inspection

1. Open `chrome://extensions/`
2. Click "service worker" on Seryon
3. Go to Application → Storage → Local Storage
4. Verify `seryon_extraction_*` keys exist
5. Check data structure correct

## Automated Testing (Future)

### Test Structure Example

```javascript
test('Extract comments from YouTube video', async () => {
  await page.goto('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

  const popup = await openExtensionPopup();
  await popup.click('#extractBtn');
  await popup.waitForSelector('.results-section:not(.hidden)');

  const commentCount = await popup.textContent('.stat-value');
  expect(parseInt(commentCount)).toBeGreaterThan(0);
});
```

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

## Known Limitations

1. YouTube DOM changes may break selectors
2. Videos with 5000+ comments may take >10 minutes
3. Rapid extractions might trigger YouTube rate limits
4. Mobile YouTube not tested

## Reporting Issues

Include:
1. Chrome version
2. Extension version
3. Video URL
4. Steps to reproduce
5. Console logs (filtered by "Seryon")
6. Screenshot if UI issue

## Related Documentation

- [User Guide](user-guide.md)
- [Common Issues](../troubleshooting/common-issues.md)
- [Platform Detection](../troubleshooting/platform-detection.md)
- [Debugging Guide](../troubleshooting/debugging.md)
