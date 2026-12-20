#!/usr/bin/env python3
"""Kenney 'Smoke Particles' (CC0) sprite'laridan effekt atlasini yasash -> js/assetsfx.js
Ishlatish: sh tools/fetch-kenney.sh && python3 tools/build-fx.py   (Pillow kerak: pip install pillow)"""
import base64, io, json, os, sys
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.kenney/2d/Smoke Particles'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'js/assetsfx.js'
GROUPS = [
    ('fire', [f'Explosion/explosion{i:02d}.png' for i in range(9)]),
    ('smoke', [f'Black smoke/blackSmoke{i:02d}.png' for i in range(0, 24, 3)]),
    ('puff', [f'White puff/whitePuff{i:02d}.png' for i in range(0, 24, 3)]),
    ('flash', [f'Flash/flash{i:02d}.png' for i in range(0, 9, 2)]),
]
C, COLS = 128, 8
cells, meta = [], {}
for name, files in GROUPS:
    meta[name] = [len(cells), len(files)]
    for f in files:
        im = Image.open(os.path.join(ROOT, f)).convert('RGBA')
        im.thumbnail((C, C), Image.LANCZOS)
        cells.append(im)
rows = (len(cells) + COLS - 1) // COLS
atlas = Image.new('RGBA', (COLS * C, rows * C), (0, 0, 0, 0))
for k, im in enumerate(cells):
    atlas.paste(im, ((k % COLS) * C + (C - im.width) // 2, (k // COLS) * C + (C - im.height) // 2), im)
buf = io.BytesIO()
atlas.save(buf, 'PNG', optimize=True)
js = ("'use strict';\n// Avtomatik yaratilgan: Kenney 'Smoke Particles' (kenney.nl, CC0) sprite atlasi\n"
      f"TB.FX_ATLAS = {{ cell: {C}, cols: {COLS}, groups: {json.dumps(meta)}, src: 'data:image/png;base64,"
      f"{base64.b64encode(buf.getvalue()).decode()}' }};\n")
open(OUT, 'w').write(js)
print(OUT, len(js), 'bayt')
