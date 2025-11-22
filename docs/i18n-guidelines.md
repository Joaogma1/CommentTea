# I18n Guidelines - Seryon Chrome Extension

## Overview

Seryon uses **ngx-translate** for runtime internationalization (i18n), supporting 9 languages with automatic browser language detection and user-controlled language selection.

## Supported Languages

| Code | Language | Native Name | Direction |
|------|----------|-------------|-----------|
| `en` | English | English | LTR |
| `zh` | Mandarin Chinese | 中文 | LTR |
| `hi` | Hindi | हिन्दी | LTR |
| `es` | Spanish | Español | LTR |
| `fr` | French | Français | LTR |
| `ar` | Arabic | العربية | **RTL** |
| `bn` | Bengali | বাংলা | LTR |
| `pt` | Portuguese | Português | LTR |
| `ru` | Russian | Русский | LTR |

**Default Language:** English (`en`)

## Project Rule: Always Use i18n

**CRITICAL**: Every user-facing string in the Seryon extension **MUST** use the i18n system. No hardcoded text is allowed in templates or components that is displayed to users.

### ✅ Allowed

- Translation keys in JSON files
- Translation pipe usage in templates: `{{ 'key.name' | translate }}`
- TranslateService usage in TypeScript for dynamic strings
- Technical/internal console.log messages (not shown to users)

### ❌ Not Allowed

- Hardcoded strings in templates: `<h1>Welcome</h1>`
- Hardcoded strings in TypeScript bound to views: `title = "Welcome";`
- Concatenated user-facing strings without i18n

## Architecture

### File Structure

```
src/
├── shared/
│   └── i18n/
│       ├── i18n.config.ts          # Configuration, language constants
│       ├── language.service.ts     # Language management service
│       └── rtl.directive.ts        # RTL layout directive
public/
└── assets/
    └── i18n/
        ├── en.json                 # English translations
        ├── zh.json                 # Chinese translations
        ├── hi.json                 # Hindi translations
        ├── es.json                 # Spanish translations
        ├── fr.json                 # French translations
        ├── ar.json                 # Arabic translations (RTL)
        ├── bn.json                 # Bengali translations
        ├── pt.json                 # Portuguese translations
        └── ru.json                 # Russian translations
```

### Translation Files

All translation files follow the same JSON structure with dot-notation keys:

```json
{
  "header": {
    "logo_alt": "Seryon",
    "history_button": "View extraction history"
  },
  "buttons": {
    "extract": "Extract",
    "save": "Save"
  }
}
```

## Adding Translations

### 1. Define Translation Keys

**Before:**
```html
<h1>Extract Comments</h1>
<button>Save Data</button>
```

**After:**
```html
<h1>{{ 'welcome.title' | translate }}</h1>
<button>{{ 'buttons.save' | translate }}</button>
```

### 2. Add to All Language Files

Add the key to **all 9 language JSON files**. Start with English, then translate to other languages:

**en.json:**
```json
{
  "welcome": {
    "title": "Extract Comments"
  },
  "buttons": {
    "save": "Save Data"
  }
}
```

**pt.json:**
```json
{
  "welcome": {
    "title": "Extrair Comentários"
  },
  "buttons": {
    "save": "Salvar Dados"
  }
}
```

**es.json:**
```json
{
  "welcome": {
    "title": "Extraer Comentarios"
  },
  "buttons": {
    "save": "Guardar Datos"
  }
}
```

### 3. Use Parameterized Translations

For dynamic values, use parameterized translations:

**Template:**
```html
<span>{{ 'sync_card.comments_count' | translate: {count: totalComments} }}</span>
```

**JSON:**
```json
{
  "sync_card": {
    "comments_count": "{{count}} comments"
  }
}
```

**Portuguese:**
```json
{
  "sync_card": {
    "comments_count": "{{count}} comentários"
  }
}
```

## Usage in Templates

### Basic Translation

```html
<!-- Simple text -->
<h2>{{ 'results.statistics' | translate }}</h2>

<!-- With parameters -->
<p>{{ 'results.more_comments' | translate: {count: 5} }}</p>

<!-- Attributes -->
<button [title]="'buttons.save' | translate">...</button>
<button [attr.aria-label]="'buttons.save' | translate">...</button>
```

### Conditional Translations

```html
<div class="card-title">
  {{ (needsResync ? 'sync_card.resync_needed' : 'sync_card.video_extracted') | translate }}
</div>
```

## Usage in TypeScript

### Inject LanguageService

```typescript
import { LanguageService } from '../../shared/i18n/language.service';

constructor(private languageService: LanguageService) {}
```

### Initialize Language

```typescript
ngOnInit(): void {
  this.languageService.initializeLanguage().then(() => {
    console.log('Language initialized');
  });
}
```

### Change Language

```typescript
async onLanguageChange(lang: SupportedLanguage): Promise<void> {
  await this.languageService.changeLanguage(lang);
}
```

### Get Current Language

```typescript
const currentLang = this.languageService.getCurrentLanguage();
const langName = this.languageService.getLanguageName(currentLang);
```

## RTL Support (Arabic)

### Automatic Layout Direction

The `RtlDirective` automatically sets `dir="rtl"` when Arabic is active:

```html
<div class="options-container" appRtlSupport>
  <!-- Content automatically adjusts for RTL -->
</div>
```

### RTL-Specific Styles

RTL overrides are defined in SCSS:

```scss
[dir="rtl"], .rtl-layout {
  direction: rtl;

  .header-left {
    order: 2;
  }

  .header-right {
    order: 1;
    flex-direction: row-reverse;
  }
}
```

### Testing RTL Layout

1. Open options page
2. Select "العربية" (Arabic) from language selector
3. Verify:
   - Layout flows right-to-left
   - Text alignment is correct
   - Icons and buttons are properly positioned
   - No overlapping or broken layouts

## Language Detection & Persistence

### Detection Flow

1. **Check chrome.storage.sync** for saved preference
2. **Detect browser language** from `navigator.language`
3. **Map to supported language** (e.g., `pt-BR` → `pt`)
4. **Fallback to English** if language is not supported

### Persistence

Language preference is stored in `chrome.storage.sync` with key `user_language_preference`, syncing across devices.

## Common Patterns

### Buttons with Icons

```html
<button [title]="'buttons.save' | translate" [attr.aria-label]="'buttons.save' | translate">
  <mat-icon>save</mat-icon>
  <span>{{ 'buttons.save' | translate }}</span>
</button>
```

### Form Labels

```html
<label class="setting-label">
  <strong>{{ 'settings.scroll_delay' | translate }}</strong>
  <span class="setting-hint">{{ 'settings.scroll_delay_hint' | translate }}</span>
</label>
```

### Error Messages

```html
@if (errorMessage()) {
  <div class="error-card">
    <mat-icon>error</mat-icon>
    <span>{{ errorMessage() | translate }}</span>
  </div>
}
```

## Best Practices

### 1. Organize Keys by Feature

Group related translations:

```json
{
  "header": { ... },
  "buttons": { ... },
  "results": { ... },
  "settings": { ... }
}
```

### 2. Use Descriptive Keys

**Good:**
- `buttons.save`
- `sync_card.resync_needed`
- `results.total_comments`

**Bad:**
- `btn1`
- `text_1`
- `label`

### 3. Keep Keys Consistent

Use the same key structure across all language files:

```json
// ✅ All files have the same keys
en.json: { "buttons": { "save": "Save" } }
pt.json: { "buttons": { "save": "Salvar" } }
es.json: { "buttons": { "save": "Guardar" } }
```

### 4. Handle Pluralization

Use separate keys for singular/plural:

```json
{
  "comment_count_single": "{{count}} comment",
  "comment_count_plural": "{{count}} comments"
}
```

### 5. Consider String Length

Different languages have different string lengths. Test with:
- **Short**: English, Chinese
- **Medium**: Spanish, Portuguese
- **Long**: German (if added), Russian

Ensure UI doesn't break with longer translations.

## Testing Checklist

- [ ] All UI text uses translation keys
- [ ] No hardcoded strings in templates
- [ ] All 9 language files have the same keys
- [ ] Language selector works in options page
- [ ] Language persists across sessions
- [ ] Arabic triggers RTL layout correctly
- [ ] No layout breaks with longer translations
- [ ] Buttons, tooltips, and labels are translated
- [ ] Error messages use translation keys

## Common Mistakes to Avoid

### ❌ Hardcoded Text

```html
<!-- DON'T -->
<h1>Extract Comments</h1>

<!-- DO -->
<h1>{{ 'welcome.title' | translate }}</h1>
```

### ❌ Missing Keys in Some Languages

```json
// DON'T - en.json has key but pt.json doesn't
en.json: { "new_feature": "New Feature" }
pt.json: { } // Missing!

// DO - All files have the key
en.json: { "new_feature": "New Feature" }
pt.json: { "new_feature": "Novo Recurso" }
```

### ❌ String Concatenation

```typescript
// DON'T
message = count + ' comments';

// DO
// In template:
{{ 'sync_card.comments_count' | translate: {count: count} }}

// In JSON:
{ "sync_card": { "comments_count": "{{count}} comments" } }
```

### ❌ Forgetting RTL Testing

Always test Arabic to ensure RTL layout works correctly.

## Adding a New Feature

When adding a new feature with UI text:

1. **Design** the feature UI
2. **Identify** all user-facing strings
3. **Create** translation keys in `en.json`
4. **Copy** the same structure to all 8 other language files
5. **Translate** to other languages (or use English as placeholder)
6. **Use** translation keys in templates with `| translate` pipe
7. **Test** in at least English, Portuguese, and Arabic

## Resources

- **ngx-translate documentation**: https://github.com/ngx-translate/core
- **Angular i18n**: https://angular.io/guide/i18n
- **RTL Best Practices**: https://rtlstyling.com/
- **Unicode CLDR**: https://cldr.unicode.org/

## Questions?

If you're unsure whether text should be translated:

- **YES** - If users see it in the UI
- **NO** - If it's only in console.log, comments, or internal code

When in doubt, **use i18n**. It's better to over-translate than to leave hardcoded text.
