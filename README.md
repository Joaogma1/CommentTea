# Seryon Chrome Extension

A modern Chrome extension built with Vite.

## Features

- 🚀 Fast development with Vite
- 📦 Manifest V3 compliant
- 🎯 Simple and clean architecture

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

