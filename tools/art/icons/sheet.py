"""Contact sheet for looking at the pictures: large, and at the sizes the game uses.  sheet.py out.png [names]"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageDraw

import build
from lib import *


def cell(name, size=128, margin=None):
    a = np.load(os.path.join(build.OUT, name + '.npy')).astype(np.float32)
    return fit(develop(bloom(a, 0.8, 1.0), 1.0), a[..., 3], size, size * 0.047 if margin is None else margin)


def slot(px, glow=0.0):
    """Stand-in for the slot in the interface."""
    y, x = np.mgrid[0:px, 0:px] / px - 0.5
    g = np.clip(1 - 1.7 * np.hypot(x, y), 0, 1)[..., None]
    c = np.array([14, 12, 11]) + g * np.array([22, 18, 15])
    return Image.fromarray(np.concatenate([c, np.full((px, px, 1), 255)], -1).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    out, names = sys.argv[1], sys.argv[2:] or list(build.names_ready())
    big, cols = 220, 5
    rows = -(-len(names) // cols)
    im = Image.new('RGBA', (cols * (big + 80), rows * (big + 26)), (24, 21, 19, 255))
    d = ImageDraw.Draw(im)
    for i, n in enumerate(names):
        x, y = i % cols * (big + 80), i // cols * (big + 26)
        L = slot(big)
        L.alpha_composite(to_image(cell(n, big)))
        im.paste(L, (x + 4, y + 4))
        c128 = to_image(cell(n, 128))
        for j, s in enumerate((64, 48)):
            q = slot(s)
            q.alpha_composite(c128.resize((s, s), Image.BOX if s == 64 else Image.BILINEAR))
            im.paste(q, (x + big + 10, y + 10 + j * 76))
        d.text((x + 6, y + big + 8), n, fill=(200, 190, 170))
    im.convert('RGB').save(out)
