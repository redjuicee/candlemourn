"""Contact sheet of the painted layers, lit by one grazing light. python3 tools/art/look_tex.py out.png [px] [layers]"""
import os
import sys

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
dst, size = sys.argv[1], int(sys.argv[2])
ls = [int(a) for a in sys.argv[3:]] or range(8)
tiles = []
for i in ls:
    def ld(k):
        a = Image.open(f'{OUT}/{k}_{i}.png').convert('RGB')
        a = Image.fromarray(np.tile(np.asarray(a), (2, 2, 1))) if size <= 512 else a
        return np.asarray(a.resize((size, size), Image.BOX), np.float32) / 255
    alb, n, orm = ld('albedo') ** 2.2, ld('normal') * 2 - 1, ld('orm')
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    y, x = np.mgrid[0:size, 0:size] / size
    lp = np.stack([-0.1 - x, y + 0.1, np.full_like(x, 0.45)], -1)
    d = np.linalg.norm(lp, axis=-1, keepdims=True)
    l = lp / d
    v = np.array([0, -0.5, 0.86])
    hv = l + v
    hv /= np.linalg.norm(hv, axis=-1, keepdims=True)
    nl, nh = np.clip((n * l).sum(-1), 0, 1), np.clip((n * hv).sum(-1), 0, 1)
    r2 = np.maximum(orm[..., 1], 0.1) ** 4
    spec = r2 / (np.pi * (nh * nh * (r2 - 1) + 1) ** 2) * 0.25
    f0 = 0.04 + (alb - 0.04) * orm[..., 2:3]
    lit = (alb * (1 - orm[..., 2:3]) / np.pi + f0 * spec[..., None]) * nl[..., None] / d ** 1.3 * np.array([1, .72, .42]) * 13
    lit += alb * orm[..., :1] * np.array([.35, .45, .65]) * 0.55
    tiles.append(np.clip(1 - np.exp(-lit * 1.6), 0, 1) ** (1 / 2.2))
cols = min(4, len(tiles))
rows = [np.concatenate(tiles[i:i + cols] + [np.zeros_like(tiles[0])] * (cols - len(tiles[i:i + cols])), 1) for i in range(0, len(tiles), cols)]
Image.fromarray((np.concatenate(rows, 0) * 255).astype(np.uint8)).save(dst)
