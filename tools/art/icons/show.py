"""The packed atlas and title on one sheet with their names in the game, for people.  show.py out.png [ids: only these, without the title]"""
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
PUB = os.path.join(ROOT, 'public', 'assets', 'icons')
a = json.load(open(os.path.join(PUB, 'atlas.json')))
words = ''.join(open(os.path.join(ROOT, 'src', 'game', *f), encoding='utf8').read() for f in (['text.ts'], *(['words', w] for w in sorted(os.listdir(os.path.join(ROOT, 'src', 'game', 'words'))))))
names = {i: n for i, _, n in re.findall(r"id: '(\w+)', slot: '\w+',(?: of: '\w+',)? name: (['\"])(.*?)\2,", words)}
names |= {m[0]: m[1] for m in re.findall(r"  (\w+): \{ name: '([^']+)', line:", words)}
atlas = Image.open(os.path.join(PUB, 'atlas.webp')).convert('RGBA')
title = Image.open(os.path.join(PUB, 'title.webp')).convert('RGBA')
try:
    font = ImageFont.truetype('DejaVuSerif.ttf', 13)
except OSError:
    font = ImageFont.load_default()
C, W, H, PAD = a['cell'], 176, 226, 24
cells = [(names.get(k, k.capitalize() + ' slot' if g == 'slots' else k), v) for g in ('keepsakes', 'skills', 'slots', 'things') for k, v in a[g].items() if len(sys.argv) < 3 or k in sys.argv[2:]]
TOP = 420 if len(sys.argv) < 3 else PAD
rows = -(-len(cells) // 8)
im = Image.new('RGBA', (8 * W + 2 * PAD, TOP + rows * H + PAD), (8, 7, 7, 255))
t = title.resize((1300, 1300 * title.height // title.width), Image.LANCZOS)
if TOP > PAD:
    im.alpha_composite(t, ((im.width - 1300) // 2, 24))
d = ImageDraw.Draw(im)
for i, (n, (x, y)) in enumerate(cells):
    X, Y = PAD + i % 8 * W, TOP + i // 8 * H
    d.rectangle((X + 14, Y, X + 14 + 147, Y + 147), fill=(20, 17, 15, 255), outline=(62, 52, 42, 255))
    im.alpha_composite(atlas.crop((x * C, y * C, x * C + C, y * C + C)), (X + 24, Y + 10))
    lines, cur = [], ''
    for w in n.split():
        if d.textlength((cur + ' ' + w).strip(), font=font) > W - 14:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + ' ' + w).strip()
    for k, ln in enumerate(lines + [cur]):
        d.text((X + W / 2, Y + 156 + k * 17), ln, font=font, fill=(200, 188, 165, 255), anchor='ma')
im.convert('RGB').save(sys.argv[1])
