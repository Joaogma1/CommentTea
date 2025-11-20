# Seryon Chrome Extension

A modern Chrome extension built with Vite for YouTube integration.

## Features

- 🚀 Fast development with Vite + HMR
- 📦 Manifest V3 compliant
- 🎯 YouTube integration ready
- 📺 Content script for YouTube pages
- 💾 Storage and scripting permissions configured

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm

### Installation

```bash
pnpm install
```

### Development

```bash
pnpm dev
```

### Build

```bash
pnpm build
```

The built extension will be in the `dist/` folder.

### Loading in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in the top right)
3. Click "Load unpacked"
4. Select the `dist/` folder

### Testing on YouTube

1. After loading the extension, open any YouTube page
2. Open Chrome DevTools Console (F12) - you should see Seryon logs
3. Click the Seryon extension icon to open the popup
4. The popup will detect if you're on YouTube and show page info

## Project Structure

```
seryon/
├── src/
│   ├── background/     # Service worker
│   │   └── index.js
│   └── popup/          # Extension popup
│       ├── index.html
│       └── index.js
├── public/
│   └── icons/          # Extension icons
├── vite.config.js      # Vite configuration
└── package.json
```

## License

ISC
