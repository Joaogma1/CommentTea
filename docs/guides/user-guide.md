# User Guide

## Getting Started

### Installation

1. Install dependencies: `pnpm install`
2. Build extension: `pnpm build`
3. Load in Chrome: `chrome://extensions/` → Load unpacked → Select `dist/` folder

See [Installation Guide](../setup/installation.md) for detailed steps.

## Basic Usage

### Extracting Comments

1. Navigate to a YouTube video
2. Click the Seryon extension icon
3. Wait for platform detection (✅ YOUTUBE detectado)
4. Select extraction mode:
   - **Incremental**: Extracts while scrolling
   - **Bulk (Recommended)**: Loads all, then extracts
5. Click "Extrair Comentários"
6. Wait for completion
7. View results

### Viewing Results

**Statistics Shown**:
- Total comments (including replies)
- Top-level comments
- Total likes
- Average likes
- Pinned comments
- Channel owner comments

**Comment Preview**:
- First 10 comments displayed
- Author, text, likes, time
- Badges (OWNER, PINNED, MEMBER)

### Exporting Data

Click "Exportar JSON" to download extraction as JSON file.

**Filename format**: `seryon-comments-{videoId}-{timestamp}.json`

## Features

### Bulk Extraction

Faster and more reliable for large videos.

**How it works**:
1. Sorts by "Newest first"
2. Scrolls to load all comments
3. Extracts in one pass
4. Verifies count

See [Bulk Extraction](../features/bulk-extraction.md) for details.

### Sync Status

Automatically detects if video was previously extracted.

**Shows**:
- ✅ "Vídeo Sincronizado" if up-to-date
- ⚠️ "Re-sincronização Recomendada" if outdated

**Actions**:
- **Ver Dados Salvos**: View previous extraction instantly
- **Re-sincronizar**: Extract fresh data

See [Sync Status](../features/sync-status.md) for details.

### History

Access past extractions:
1. Open popup
2. Click "Ver Histórico"
3. Browse past extractions
4. Click to view

## Tips & Best Practices

### For Best Results

- ✅ Use **Bulk mode** for videos with 100+ comments
- ✅ Wait for page to fully load before extracting
- ✅ Check sync status before re-extracting
- ✅ Use good internet connection for large videos
- ✅ Close unnecessary tabs to free memory

### Common Mistakes to Avoid

- ❌ Don't open popup immediately after loading page
- ❌ Don't extract same video repeatedly (check sync status)
- ❌ Don't use on non-video pages (playlists, homepage)
- ❌ Don't interrupt extraction mid-process

## Troubleshooting

### Button Disabled

- Wait 3-5 seconds for initialization
- Check you're on a video page (/watch?v=...)
- Reload page if needed

### Extraction Incomplete

- Use Bulk mode
- Check internet connection
- Retry extraction

### See Also

- [Common Issues](../troubleshooting/common-issues.md)
- [Platform Detection](../troubleshooting/platform-detection.md)

## Keyboard Shortcuts

- `F12` - Open DevTools (to see logs)
- `Ctrl+Shift+R` - Hard refresh page
- `Ctrl+W` - Close tab
- `Ctrl+T` - New tab

## Understanding Results

### Comment Structure

```javascript
{
  id: "...",           // Unique identifier
  author: "...",       // Author name
  text: "...",         // Comment content
  likes: 123,          // Like count
  publishedTime: "2 days ago",
  isPinned: false,
  isChannelOwner: false,
  badges: ["MEMBER"],
  replies: [...]       // Reply comments
}
```

### Statistics

- **Total Comments**: All comments including replies
- **Top-Level**: Main comments only (not replies)
- **Total Likes**: Sum of all likes
- **Average Likes**: Total likes / comment count

## Advanced Usage

### Exporting for Analysis

Export JSON and analyze with tools:
- Python (pandas)
- Excel/Google Sheets
- Data visualization tools

### Filtering Comments

In exported JSON, you can filter by:
- Author
- Likes (>threshold)
- Time range
- Keywords in text

### Batch Processing

Extract from multiple videos, then analyze collectively.

## FAQ

**Q: Can I extract from playlists?**
A: Not directly. Extract from each video individually.

**Q: Is there a comment limit?**
A: No hard limit. Tested with 2000+ comments successfully.

**Q: Does it work on live streams?**
A: Yes, but only captures comments visible at extraction time.

**Q: Can I schedule extractions?**
A: Not currently. Manual extraction only.

**Q: Is extraction anonymous?**
A: Yes. Extension only reads public data, makes no API calls.

## Related Documentation

- [Bulk Extraction Feature](../features/bulk-extraction.md)
- [Sync Status Feature](../features/sync-status.md)
- [Testing Guide](testing-guide.md)
- [Troubleshooting](../troubleshooting/common-issues.md)
