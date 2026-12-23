"""The pictures of the other ways (src/game/ways.ts): each is its skill's own picture out of the atlas, turned round, in its class's second colour.

    python3 -I tools/art/icons/build_ways.py        writes public/assets/icons/ways.webp: five columns (right button, Q, W, E, R), six rows by ClassId

Needs only Pillow and numpy. The sign that says "the other way" on the bar is drawn by the style sheet, so that it stays sharp.
"""
import json
import os

import numpy as np
from PIL import Image

ICONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'public', 'assets', 'icons')
CELL = 128
ROWS = [['lance', 'censer', 'snuff', 'vigil', 'dawnfall']] + [[f'{c}_{n}' for n in range(1, 6)] for c in ('ringer', 'sexton', 'teller', 'bidder', 'eater')]
# Dark, middle and light of each class's second colour: rose dawn, verdigris, moss, blue ribbon, cold blue, sour plum.
RAMP = [((40, 8, 22), (206, 52, 92), (255, 214, 214)), ((6, 34, 32), (46, 158, 132), (214, 255, 236)), ((20, 30, 8), (120, 156, 52), (240, 250, 190)),
        ((18, 14, 44), (112, 92, 208), (232, 222, 255)), ((10, 22, 44), (84, 142, 210), (232, 246, 255)), ((36, 8, 36), (176, 62, 150), (255, 216, 246))]

atlas = json.load(open(os.path.join(ICONS, 'atlas.json')))
sheet = np.asarray(Image.open(os.path.join(ICONS, 'atlas.webp')).convert('RGBA')).astype(np.float32) / 255
cw, ch = sheet.shape[1] // atlas['cols'], sheet.shape[0] // atlas['rows']
out = np.zeros((len(ROWS) * CELL, 5 * CELL, 4), np.float32)
for r, names in enumerate(ROWS):
    dark, mid, light = (np.array(c, np.float32) / 255 for c in RAMP[r])
    for c, name in enumerate(names):
        x, y = atlas['skills'][name]
        a = sheet[y * ch:(y + 1) * ch, x * cw:(x + 1) * cw][:, ::-1]
        rgb, alpha = a[..., :3], a[..., 3:]
        lum = (rgb @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
        seen = lum[alpha > 0.5]
        k = np.clip(lum / max(0.2, float(np.percentile(seen, 97))), 0, 1)
        tint = np.where(k < 0.45, dark + (mid - dark) * (k / 0.45), mid + (light - mid) * ((k - 0.45) / 0.55))
        done = np.concatenate([np.clip(tint * 0.82 + rgb * 0.18, 0, 1), alpha], -1)
        out[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = done if (cw, ch) == (CELL, CELL) else np.asarray(Image.fromarray((done * 255).astype(np.uint8)).resize((CELL, CELL), Image.LANCZOS)).astype(np.float32) / 255
path = os.path.join(ICONS, 'ways.webp')
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(path, quality=86, method=6)
print(path, os.path.getsize(path) // 1024, 'KB')
