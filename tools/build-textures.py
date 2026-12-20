#!/usr/bin/env python3
# Poly Haven (polyhaven.com, CC0) yer teksturalari va osmon panoramasini yuklab olib,
# kichraytirib, js/assetstex.js ga base64 ko'rinishida yozadi.
# Ishlatish: python3 tools/build-textures.py   (Pillow kerak)
import base64, io, json, os, urllib.request
from PIL import Image, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.polyhaven')
API = 'https://api.polyhaven.com/files/'
# o'yindagi nom -> Poly Haven asset
TEX = {'grass': 'aerial_grass_rock', 'sand': 'coast_sand_01', 'rock': 'aerial_rocks_02'}
SKY = 'kloofendal_48d_partly_cloudy_puresky'

def fetch(url, name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print('yuklanmoqda', url)
        req = urllib.request.Request(url, headers={'User-Agent': 'temir-boron-build'})
        with urllib.request.urlopen(req) as r, open(path, 'wb') as f:
            f.write(r.read())
    return path

def files(asset):
    req = urllib.request.Request(API + asset, headers={'User-Agent': 'temir-boron-build'})
    with urllib.request.urlopen(req) as r:
        return json.load(r)

def b64jpg(im, q):
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()

out = {}
for key, asset in TEX.items():
    url = files(asset)['Diffuse']['1k']['jpg']['url']
    im = Image.open(fetch(url, asset + '.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS)
    # Har bir kanal o'rtachasini 128 ga keltiramiz: rang o'yin palitrasidan (vertex rangi) keladi,
    # teksturadan faqat yorqinlik va mayda rang tafovutlari olinadi
    mean = ImageStat.Stat(im).mean
    bands = [b.point(lambda v, m=m: max(0, min(255, round(v * 128 / m)))) for b, m in zip(im.split(), mean)]
    out[key] = b64jpg(Image.merge('RGB', bands), 82)
    print(key, asset, round(len(out[key]) / 1024), 'KB')

url = files(SKY)['tonemapped']['url']
sky = Image.open(fetch(url, SKY + '.jpg')).convert('RGB').resize((1024, 512), Image.LANCZOS)
out['sky'] = b64jpg(sky, 80)
print('sky', round(len(out['sky']) / 1024), 'KB')

with open(os.path.join(ROOT, 'js', 'assetstex.js'), 'w') as f:
    f.write("'use strict';\n// Poly Haven (polyhaven.com) CC0 teksturalari, tools/build-textures.py yaratadi. Qo'lda tahrirlamang.\n")
    f.write('TB.TEXTURES = ' + json.dumps(out) + ';\n')
print('js/assetstex.js', round(os.path.getsize(os.path.join(ROOT, 'js', 'assetstex.js')) / 1024), 'KB')
