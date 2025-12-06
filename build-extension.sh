#!/bin/bash
# Build script for Seryon Chrome Extension
# Angular-only build (no Vite)

set -e

echo "🚀 Building Seryon Chrome Extension..."

# Build Angular popup
echo "📦 Building Angular popup..."
pnpm run build:popup

# Build Angular options page
echo "📦 Building Angular options page..."
pnpm run build:options

# Bundle content script with esbuild (includes overlay)
echo "🔧 Bundling content script with esbuild..."
mkdir -p dist/content
npx esbuild src/content/index.js --bundle --outfile=dist/content/index.js --format=iife --platform=browser --minify

# Copy overlay styles (web accessible)
echo "🎨 Copying overlay styles..."
mkdir -p dist/content/overlay/styles
cp src/content/overlay/styles/*.css dist/content/overlay/styles/ 2>/dev/null || echo "No overlay styles found"

# Copy i18n files (web accessible)
echo "🌐 Copying i18n files..."
mkdir -p dist/assets/i18n
cp public/assets/i18n/*.json dist/assets/i18n/ 2>/dev/null || echo "No i18n files found"

# Copy background worker
echo "📂 Copying background worker..."
mkdir -p dist/background
cp src/background/index.js dist/background/index.js

# Copy manifest.json
echo "📋 Copying manifest.json..."
cp public/manifest.json dist/manifest.json

# Copy theme initialization scripts
echo "🎨 Copying theme initialization scripts..."
cp public/options-theme-init.js dist/options/browser/options-theme-init.js
cp public/popup-theme-init.js dist/popup/browser/popup-theme-init.js

# Copy public icons
echo "📁 Copying public icons..."
mkdir -p dist/icons
cp public/icons/*.png dist/icons/ 2>/dev/null || true

# Copy fonts (Material Icons for overlay)
echo "🔤 Copying fonts..."
mkdir -p dist/fonts
cp public/fonts/*.woff2 dist/fonts/ 2>/dev/null || echo "No font files found"

# Generate properly sized icons from new logo for popup
echo "🎨 Generating icons for popup..."
cd dist/popup/browser/icons
sips -z 16 16 new-icon.png --out icon-16.png > /dev/null 2>&1
sips -z 48 48 new-icon.png --out icon-48.png > /dev/null 2>&1
sips -z 128 128 new-icon.png --out icon-128.png > /dev/null 2>&1
cd ../../../..

# Generate properly sized icons from new logo for options
echo "🎨 Generating icons for options..."
mkdir -p dist/options/browser/icons
cp public/icons/new-icon.png dist/options/browser/icons/new-icon.png
cd dist/options/browser/icons
sips -z 16 16 new-icon.png --out icon-16.png > /dev/null 2>&1
sips -z 48 48 new-icon.png --out icon-48.png > /dev/null 2>&1
sips -z 128 128 new-icon.png --out icon-128.png > /dev/null 2>&1
cd ../../../..

# Clean up temp folders
rm -rf dist/content-output dist/content-build

echo "✅ Build complete!"
echo "📁 Extension is ready in: dist/"
echo ""
echo "To load in Chrome:"
echo "1. Open chrome://extensions/"
echo "2. Enable 'Developer mode'"
echo "3. Click 'Load unpacked'"
echo "4. Select the 'dist' folder"
