/**
 * Icon Generation Script - Seryon
 * Gera ícones em múltiplos tamanhos a partir do new-icon.png
 */

import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sizes = [16, 32, 48, 128];
const inputIcon = path.join(__dirname, '../public/icons/new-icon.png');
const outputDir = path.join(__dirname, '../public/icons');

async function generateIcons() {
  console.log('🎨 Generating icons from new-icon.png...\n');

  // Verifica se o arquivo de entrada existe
  if (!fs.existsSync(inputIcon)) {
    console.error('❌ Error: new-icon.png not found at', inputIcon);
    process.exit(1);
  }

  // Verifica se o diretório de saída existe
  if (!fs.existsSync(outputDir)) {
    console.error('❌ Error: Output directory not found at', outputDir);
    process.exit(1);
  }

  let successCount = 0;
  let failureCount = 0;

  for (const size of sizes) {
    const outputPath = path.join(outputDir, `icon-${size}.png`);

    try {
      await sharp(inputIcon)
        .resize(size, size, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({
          compressionLevel: 9,
          quality: 100
        })
        .toFile(outputPath);

      console.log(`✅ Generated icon-${size}.png (${size}x${size})`);
      successCount++;
    } catch (error) {
      console.error(`❌ Failed to generate icon-${size}.png:`, error.message);
      failureCount++;
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log(`✨ Icon generation complete!`);
  console.log(`   Success: ${successCount}/${sizes.length}`);
  if (failureCount > 0) {
    console.log(`   Failed: ${failureCount}/${sizes.length}`);
  }
  console.log('='.repeat(50));

  if (failureCount > 0) {
    process.exit(1);
  }
}

generateIcons().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
