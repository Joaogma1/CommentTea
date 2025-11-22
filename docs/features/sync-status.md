# Sync Status Feature

## Overview

The Sync Status feature automatically detects previously extracted videos, compares current state with saved data, and intelligently recommends re-synchronization when needed. It eliminates duplicate work and provides instant access to saved extractions.

## Key Benefits

### For Users
- **Avoid Duplicate Work** - Don't re-extract the same video unnecessarily
- **Instant Access** - View saved data immediately without waiting
- **Smart Updates** - Only re-sync when meaningful changes detected
- **Time Savings** - Skip extractions for already-synced content

### For System
- **Reduced Load** - Fewer unnecessary extraction operations
- **Storage Efficiency** - Reuse existing data intelligently
- **Better UX** - Faster response times

## Features

### Automatic Detection

When opening the popup on a YouTube video:
1. Checks if video was previously extracted
2. Retrieves most recent extraction data
3. Calculates time since extraction
4. Compares current vs extracted comment count

### Smart Re-Sync Criteria

The system recommends re-synchronization based on three criteria:

#### 1. Time-Based (>24 hours)
```
If: hoursSinceExtraction > 24
Then: Recommend re-sync
Reason: "Última extração há X horas"
```

#### 2. Comment Count Increase (>10% AND >10 new)
```
If: newComments > 10 AND percentageIncrease > 10%
Then: Recommend re-sync
Reason: "X novos comentários detectados"
```

#### 3. Previous Failure
```
If: previousStatus !== 'success'
Then: Recommend re-sync
Reason: "Extração anterior incompleta"
```

### Visual Status Indicators

#### Synced & Up-to-Date ✅

```
┌──────────────────────────────────┐
│ 💾  Vídeo Sincronizado           │
│                                   │
│ Sincronizado há 5h                │
│                                   │
│ Última extração: Há 5 horas       │
│ Comentários: 445 (1,230 com      │
│ respostas)                        │
│                                   │
│ [👁️ Ver Dados Salvos]            │
└──────────────────────────────────┘
```

#### Needs Re-Sync ⚠️

```
┌──────────────────────────────────┐
│ ⚠️  Re-sincronização Recomendada  │
│                                   │
│ 50 novos comentários detectados   │
│                                   │
│ Última extração: Há 2 dias        │
│ Comentários extraídos: 395        │
│ (atual: 445)                      │
│                                   │
│ [👁️ Ver Dados]  [🔄 Re-sincr.]   │
└──────────────────────────────────┘
```

### Quick Actions

**"Ver Dados Salvos" Button**:
- Displays saved extraction instantly
- No re-extraction needed
- Shows all statistics and comments
- Perfect for quick reference

**"Re-sincronizar" Button** (when needed):
- Triggers new extraction
- Updates saved data
- Only appears when re-sync recommended

## User Flows

### Flow 1: Never Synced (First Visit)

```
User opens popup on new video
└─► Platform detected: ✅ YOUTUBE
    └─► No sync status shown
        └─► "Extrair Comentários" button available
            └─► User clicks button
                └─► Extraction starts
                    └─► Results displayed and saved
```

### Flow 2: Already Synced (Recent & Up-to-Date)

```
User opens popup on previously extracted video
└─► Platform detected: ✅ YOUTUBE
    └─► Sync check runs automatically
        └─► Status: ✅ "Vídeo Sincronizado"
            ├─► Option 1: Click "Ver Dados Salvos"
            │   └─► Instant display of saved results
            │
            └─► Option 2: Click "Extrair Comentários" anyway
                └─► New extraction (updates data)
```

### Flow 3: Needs Re-Sync (Old or Changed)

```
User opens popup on video needing update
└─► Platform detected: ✅ YOUTUBE
    └─► Sync check detects changes
        └─► Status: ⚠️ "Re-sincronização Recomendada"
            ├─► Option 1: Click "Ver Dados Salvos"
            │   └─► Shows old (but still useful) data
            │
            └─► Option 2: Click "Re-sincronizar"
                └─► New extraction starts
                    └─► Updates saved data
```

## Technical Implementation

### Architecture Flow

```
┌─────────────┐
│   Popup     │ (User clicks icon)
│  (UI Layer) │
└──────┬──────┘
       │ chrome.tabs.sendMessage('checkSyncStatus')
       ↓
┌──────────────┐
│   Content    │
│   Script     │
└──────┬───────┘
       │ handleCheckSyncStatus()
       ↓
┌──────────────────┐
│  Extraction      │
│  Service         │
│  .checkSyncStatus()│
└──────┬───────────┘
       │
       ├──► Get current video metadata
       │    (from extractor)
       │
       ├──► Get current comment count
       │    (from YouTube UI)
       │
       └──► Get past extractions
            (from storage)
            │
            └──► Compare and analyze
                 │
                 └──► Return sync status
```

### Service Method

```javascript
async checkSyncStatus() {
  // 1. Detect platform
  const extractor = this.extractors.find(e => e.canExtract());
  if (!extractor) {
    return { isSynced: false, reason: 'not_supported' };
  }

  // 2. Get current video metadata
  const currentMetadata = await extractor.extractVideoMetadata();

  // 3. Get current comment count (if available)
  const currentCommentCount = extractor.getExpectedCommentCount();

  // 4. Get past extractions for this video
  const pastExtractions = await this.getHistoryForCurrentVideo();

  if (pastExtractions.length === 0) {
    return { isSynced: false, reason: 'never_synced' };
  }

  // 5. Analyze most recent extraction
  const latestExtraction = pastExtractions[0];
  const extractedAt = new Date(latestExtraction.extractedAt);
  const now = new Date();
  const hoursSinceExtraction = (now - extractedAt) / (1000 * 60 * 60);

  // 6. Determine re-sync need
  let needsResync = false;
  let resyncReasons = [];

  // Check 1: Time-based (>24h)
  if (hoursSinceExtraction > 24) {
    needsResync = true;
    resyncReasons.push(`Última extração há ${Math.floor(hoursSinceExtraction)} horas`);
  }

  // Check 2: Comment count increased
  if (currentCommentCount && currentCommentCount > 0) {
    const extractedCount = latestExtraction.statistics.topLevelComments;
    const difference = currentCommentCount - extractedCount;
    const percentageIncrease = (difference / extractedCount) * 100;

    if (difference > 10 && percentageIncrease > 10) {
      needsResync = true;
      resyncReasons.push(`${difference} novos comentários detectados`);
    }
  }

  // Check 3: Previous failure
  if (latestExtraction.status !== 'success') {
    needsResync = true;
    resyncReasons.push('Extração anterior incompleta');
  }

  // 7. Return status
  return {
    isSynced: true,
    needsResync,
    latestExtraction,
    extractedAt: latestExtraction.extractedAt,
    extractedCount: latestExtraction.statistics.topLevelComments,
    totalComments: latestExtraction.statistics.totalComments,
    currentCommentCount,
    hoursSinceExtraction: Math.floor(hoursSinceExtraction),
    resyncReasons,
    message: needsResync
      ? `Re-sincronização recomendada: ${resyncReasons.join(', ')}`
      : `Sincronizado há ${Math.floor(hoursSinceExtraction)}h`
  };
}
```

### UI Display Logic

```javascript
function displaySyncStatus(status) {
  // Hide if not synced
  if (!status.isSynced) {
    elements.syncStatus.classList.add('hidden');
    return;
  }

  // Show sync card
  elements.syncStatus.classList.remove('hidden');

  // Configure based on re-sync need
  if (status.needsResync) {
    // Warning state
    elements.syncIcon.textContent = '⚠️';
    elements.syncTitle.textContent = 'Re-sincronização Recomendada';
    elements.syncCard.classList.add('needs-resync');
    elements.resyncBtn.classList.remove('hidden');
  } else {
    // Success state
    elements.syncIcon.textContent = '✅';
    elements.syncTitle.textContent = 'Vídeo Sincronizado';
    elements.syncCard.classList.remove('needs-resync');
    elements.resyncBtn.classList.add('hidden');
  }

  // Update details
  elements.syncTime.textContent = formatTimeAgo(status.hoursSinceExtraction);
  elements.syncCount.textContent = `${status.extractedCount} (${status.totalComments} com respostas)`;
  elements.syncMessage.textContent = status.message;

  // Store status for button handlers
  state.syncStatus = status;
}
```

### Button Handlers

```javascript
// View Saved Data
async function viewSavedData() {
  if (!state.syncStatus || !state.syncStatus.latestExtraction) return;

  // Set current extraction
  state.currentExtraction = state.syncStatus.latestExtraction;

  // Hide sync section
  elements.syncStatus.classList.add('hidden');
  elements.extractionControls.classList.add('hidden');

  // Display results immediately
  displayResults(state.currentExtraction);
}

// Re-Sync
async function handleResync() {
  // Hide sync section
  elements.syncStatus.classList.add('hidden');

  // Trigger new extraction
  await handleExtraction();

  // New extraction will save and update sync status
}
```

## Decision Logic

### Threshold Parameters

```javascript
const SYNC_THRESHOLDS = {
  // Time-based threshold
  MAX_AGE_HOURS: 24,

  // Comment count thresholds
  MIN_NEW_COMMENTS: 10,
  MIN_PERCENTAGE_INCREASE: 10,

  // Status requirements
  REQUIRE_SUCCESS_STATUS: true
};
```

### Decision Tree

```
Is video in history?
├─ No  → Show normal extraction UI
└─ Yes → Calculate sync status
    │
    ├─ Check 1: Is extraction >24h old?
    │  └─ Yes → needsResync = true
    │
    ├─ Check 2: Did comments increase >10% AND >10?
    │  └─ Yes → needsResync = true
    │
    ├─ Check 3: Did previous extraction fail?
    │  └─ Yes → needsResync = true
    │
    └─ Result:
       ├─ needsResync = true  → Show ⚠️ with re-sync button
       └─ needsResync = false → Show ✅ without re-sync button
```

### Example Scenarios

| Age | Old Count | New Count | Status | Decision | Reason |
|-----|-----------|-----------|--------|----------|--------|
| 2h | 100 | 102 | success | ✅ Synced | Recent, minimal change |
| 48h | 100 | 100 | success | ⚠️ Re-sync | >24h old |
| 12h | 100 | 150 | success | ⚠️ Re-sync | 50 new (50% increase) |
| 1h | 0 | 100 | error | ⚠️ Re-sync | Previous failure |
| 6h | 50 | 200 | success | ⚠️ Re-sync | 150 new (300% increase) |
| 5h | 100 | 105 | success | ✅ Synced | Recent, only 5 new (<10) |

## Edge Cases

### Content Script Not Ready
- Sync check fails gracefully
- Section remains hidden
- No error shown to user
- User can still extract normally

### No Comment Count Available
- Falls back to time and status checks only
- Doesn't block sync status display
- Still provides value with time-based logic

### Multiple Past Extractions
- Always uses most recent one
- Older extractions available in history
- Compare only latest vs current

### YouTube SPA Navigation
- Sync status rechecks on navigation
- Updates automatically for new video
- Clears previous status

## Performance

### Timing
- **Sync Check**: 50-150ms
- **UI Update**: <10ms
- **Total**: Negligible impact on popup load

### Memory
- **Sync Data**: ~2-5 KB per status
- **No External Requests**: All local
- **Storage Queries**: 1 read operation

### Build Size
- **Content Script**: +1.58 KB
- **Popup**: +2.55 KB
- **Total Impact**: +4.13 KB

## Testing

### Test Case 1: Never Synced

**Steps**:
1. Navigate to new YouTube video
2. Open extension popup

**Expected**:
- No sync status section shown
- Only "Extrair Comentários" button visible

### Test Case 2: Recently Synced

**Setup**: Extract comments from video, then reopen popup

**Expected**:
- ✅ "Vídeo Sincronizado" shown
- Time "Há X horas" displayed
- Comment count shown
- "Ver Dados Salvos" button visible
- "Re-sincronizar" button hidden

### Test Case 3: Old Extraction

**Setup**: Set extraction date to >24h ago

**Expected**:
- ⚠️ "Re-sincronização Recomendada" shown
- Reason "Última extração há X horas" displayed
- Both buttons visible

### Test Case 4: View Saved Data

**Steps**:
1. On synced video, click "Ver Dados Salvos"

**Expected**:
- Sync section hides
- Results section appears instantly
- Shows saved extraction data
- No new extraction triggered

### Test Case 5: Re-Sync

**Steps**:
1. On video needing re-sync, click "Re-sincronizar"

**Expected**:
- Sync section hides
- Progress bar appears
- New extraction starts
- Data updates in storage

## Best Practices

### When to View Saved Data

✅ Use when:
- Need quick reference to previous extraction
- Comments haven't changed much
- No need for latest data
- Want instant results

### When to Re-Sync

✅ Re-sync when:
- Warning recommends it
- Need latest comments
- Previous extraction incomplete
- Video has significant new activity

### Configuring Thresholds

Adjust thresholds based on use case:

**Aggressive (frequent updates)**:
```javascript
MAX_AGE_HOURS: 12,          // Re-sync after 12h
MIN_NEW_COMMENTS: 5,        // Re-sync with 5+ new
MIN_PERCENTAGE_INCREASE: 5  // Re-sync at 5%+ increase
```

**Conservative (fewer updates)**:
```javascript
MAX_AGE_HOURS: 72,          // Re-sync after 3 days
MIN_NEW_COMMENTS: 50,       // Re-sync with 50+ new
MIN_PERCENTAGE_INCREASE: 20 // Re-sync at 20%+ increase
```

## Future Enhancements

### Auto Re-Sync

```javascript
// Automatic re-sync option
if (userSettings.autoResync && status.needsResync) {
  await handleExtraction();
}
```

### Background Sync

```javascript
// Periodic background checks
chrome.alarms.create('sync-check', {
  periodInMinutes: 60
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'sync-check') {
    await checkAllSyncedVideos();
  }
});
```

### Notifications

```javascript
// Notify when re-sync recommended
if (status.needsResync) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon-48.png',
    title: 'Seryon - Re-sincronização Disponível',
    message: `O vídeo "${metadata.title}" tem atualizações`
  });
}
```

### Cross-Device Sync

```javascript
// Sync status across devices
await chrome.storage.sync.set({
  [`sync_${videoId}`]: {
    lastExtracted: Date.now(),
    commentCount: extractedCount
  }
});
```

## Related Documentation

- [Architecture: Services](../architecture/services.md) - Service implementation
- [Architecture: Storage](../architecture/storage.md) - Storage patterns
- [Troubleshooting](../troubleshooting/common-issues.md) - Common issues

## Summary

Sync Status feature provides:
- ✅ Automatic detection of synced videos
- ✅ Smart re-sync recommendations
- ✅ Instant access to saved data
- ✅ Clear visual indicators
- ✅ User-friendly actions
- ✅ Graceful edge case handling

**Result**: Better UX, reduced redundant work, smarter data management.
