#!/usr/bin/env python3
"""
Icon Generation Script - Seryon
Gera ícones em múltiplos tamanhos a partir do new-icon.png usando Pillow
"""

import os
import sys
from pathlib import Path
from PIL import Image

# Tamanhos de ícones necessários para Chrome Extension
ICON_SIZES = [16, 32, 48, 128]

# Configuração de caminhos
SCRIPT_DIR = Path(__file__).parent
PROJECT_ROOT = SCRIPT_DIR.parent
INPUT_ICON = PROJECT_ROOT / 'public' / 'icons' / 'new-icon.png'
OUTPUT_DIR = PROJECT_ROOT / 'public' / 'icons'


def generate_icons():
    """Gera ícones em diferentes tamanhos a partir do new-icon.png"""
    print('🎨 Generating icons from new-icon.png...\n')

    # Verifica se o arquivo de entrada existe
    if not INPUT_ICON.exists():
        print(f'❌ Error: new-icon.png not found at {INPUT_ICON}')
        sys.exit(1)

    # Verifica se o diretório de saída existe
    if not OUTPUT_DIR.exists():
        print(f'❌ Error: Output directory not found at {OUTPUT_DIR}')
        sys.exit(1)

    # Carrega a imagem base
    try:
        base_image = Image.open(INPUT_ICON)
        print(f'📂 Loaded base image: {base_image.size[0]}x{base_image.size[1]} pixels')
        print(f'   Format: {base_image.format}, Mode: {base_image.mode}\n')
    except Exception as e:
        print(f'❌ Error loading image: {e}')
        sys.exit(1)

    success_count = 0
    failure_count = 0

    # Gera cada tamanho
    for size in ICON_SIZES:
        output_path = OUTPUT_DIR / f'icon-{size}.png'

        try:
            # Redimensiona mantendo aspecto e qualidade
            # LANCZOS é o melhor filtro para reduzir tamanho
            resized_image = base_image.resize(
                (size, size),
                Image.Resampling.LANCZOS
            )

            # Salva com máxima qualidade
            resized_image.save(
                output_path,
                'PNG',
                optimize=True,
                quality=100
            )

            print(f'✅ Generated icon-{size}.png ({size}x{size})')
            success_count += 1

        except Exception as e:
            print(f'❌ Failed to generate icon-{size}.png: {e}')
            failure_count += 1

    # Resumo
    print('\n' + '=' * 50)
    print('✨ Icon generation complete!')
    print(f'   Success: {success_count}/{len(ICON_SIZES)}')
    if failure_count > 0:
        print(f'   Failed: {failure_count}/{len(ICON_SIZES)}')
    print('=' * 50)

    return failure_count == 0


if __name__ == '__main__':
    success = generate_icons()
    sys.exit(0 if success else 1)





