"""The sheet of the second ways (docs/CLASSES.md): the thirty pictures of the skills there are, in the other colour of their class, each with a small sign.

    python3 tools/art/icons/build_ways.py                     makes public/assets/icons/ways.webp out of atlas.webp
    python3 tools/art/icons/build_ways.py --sheet out.png     a sheet to look at, large and at 48 pixels

Five across: right button, Q, W, E, R; six down, by ClassId. Needs numpy and pillow only.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'public', 'assets', 'icons')
CELL, BIG = 128, 4
CLASSES = ['mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater']
NAMES = [['lance', 'censer', 'snuff', 'vigil', 'dawnfall']] + [[f'{c}_{n}' for n in range(1, 6)] for c in CLASSES[1:]]
#: What glows gets this hue (0..1) and at least this much of it; the colour of the sign's rim. The coats of `SWAPS` (engine/dresses.ts), brighter.
OTHER = [(0.605, 0.72, (120, 170, 255)), (0.875, 0.36, (232, 160, 218)), (0.555, 0.6, (128, 205, 235)),
         (0.265, 0.42, (178, 214, 120)), (0.115, 0.5, (255, 214, 140)), (0.47, 0.5, (130, 232, 205))]


def other(a, hue, sat, most=0.92):
    """Turns whatever has a colour or shines to `hue`; wood, iron and stone keep theirs, only a little nearer to it."""
    rgb, al = a[..., :3], a[..., 3:]
    hi, lo = rgb.max(-1), rgb.min(-1)
    s, l = (hi - lo) / np.maximum(hi, 1e-4), hi
    k = np.clip((s - 0.18) / 0.4, 0, 1) * np.clip((l - 0.12) / 0.3, 0, 1)
    # What shines with no colour of its own (the cold light of the Bidder) is turned as well.
    k = np.maximum(k, np.clip((l - 0.62) / 0.25, 0, 1) * 0.9)
    k = np.maximum(k, 0.22)[..., None]
    h = hue * 6 + np.array([5, 3, 1])
    pure = 1 - np.clip(np.minimum(h % 6, 4 - h % 6), 0, 1)
    want = np.clip(np.maximum(s * 0.95, sat * np.clip(1.25 - l * 0.7, 0, 1)), 0, most)[..., None]
    turned = l[..., None] * (1 - want * (1 - pure))
    return np.concatenate([rgb * (1 - k) + turned * k, al], -1)


class Sign:
    """A small mark on a square of 48, thick strokes, no detail."""

    def __init__(self):
        self.k = 8
        self.im = Image.new('L', (48 * self.k, 48 * self.k))
        self.d = ImageDraw.Draw(self.im)

    def line(self, *p, w=4.6):
        q = [(x * self.k, y * self.k) for x, y in p]
        self.d.line(q, fill=255, width=round(w * self.k), joint='curve')
        for x, y in (q[0], q[-1]):
            r = w * self.k / 2
            self.d.ellipse((x - r, y - r, x + r, y + r), fill=255)

    def dot(self, x, y, r):
        self.d.ellipse([v * self.k for v in (x - r, y - r, x + r, y + r)], fill=255)

    def hole(self, x, y, r):
        self.d.ellipse([v * self.k for v in (x - r, y - r, x + r, y + r)], fill=0)

    def fill(self, *p):
        self.d.polygon([(x * self.k, y * self.k) for x, y in p], fill=255)

    def arc(self, x, y, r, a, b, w=4.6, n=30):
        self.line(*[(x + r * math.cos(math.radians(a + (b - a) * i / n)), y + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)], w=w)

    def head(self, x, y, a, s=8):
        """The point of an arrow that looks towards `a` degrees (0 to the right, 90 down)."""
        c, t = math.cos(math.radians(a)), math.sin(math.radians(a))
        self.fill((x + c * s, y + t * s), (x - c * s * 0.5 - t * s, y - t * s * 0.5 + c * s), (x - c * s * 0.5 + t * s, y - t * s * 0.5 - c * s))

    def arrow(self, x0, y0, x1, y1, w=4.6, s=8):
        a = math.degrees(math.atan2(y1 - y0, x1 - x0))
        self.line((x0, y0), (x1 - math.cos(math.radians(a)) * s * 0.5, y1 - math.sin(math.radians(a)) * s * 0.5), w=w)
        self.head(x1 - math.cos(math.radians(a)) * s, y1 - math.sin(math.radians(a)) * s, a, s)

    def body(self, x, y, k=1.0):
        """Somebody, from the shoulders up; y is where the floor would be."""
        self.dot(x, y - 17 * k, 5 * k)
        self.d.pieslice([v * self.k for v in (x - 8.5 * k, y - 11.5 * k, x + 8.5 * k, y + 11.5 * k)], 180, 360, fill=255)


def back(s):  # the wick comes back to her hand
    s.arc(24, 24, 13, -60, 180); s.head(11, 20, 268, 9)
def orbit(s):  # round and round her
    s.arc(24, 24, 15, 20, 310, w=4); s.dot(24, 24, 6); s.dot(37.5, 19, 5.4)
def blind(s):
    s.arc(24, 33, 18, 212, 328, w=4); s.arc(24, 15, 18, 32, 148, w=4); s.dot(24, 24, 5); s.line((10, 39), (38, 9))
def change(s):
    s.arrow(10, 17, 40, 17); s.arrow(38, 32, 8, 32)
def suns(s):
    for x, y in ((13, 32), (35, 32), (24, 14)):
        s.dot(x, y, 4.2)
        for i in range(8):
            a = i * math.pi / 4; s.line((x + math.cos(a) * 6.8, y + math.sin(a) * 6.8), (x + math.cos(a) * 8.6, y + math.sin(a) * 8.6), w=2.6)
def bounce(s):
    s.line((8, 12), (20, 37), (31, 13)); s.arrow(31, 13, 41, 36)
def steps(s):
    for x, y in ((11, 35), (23, 26), (35, 17)): s.d.ellipse([v * s.k for v in (x - 4, y - 6.4, x + 4, y + 6.4)], fill=255)
def hush(s):  # over the ground, and nothing gets out
    s.line((7, 36), (41, 36)); s.arc(24, 36, 14, 180, 360, w=4); s.line((18, 24), (30, 34), w=4); s.line((30, 24), (18, 34), w=4)
def leap(s):
    s.arc(23, 34, 15, 180, 335); s.head(37.6, 29, 75, 9); s.line((8, 40), (40, 40), w=3.4)
def shield(s):
    s.fill((24, 6), (39, 12), (38, 26), (32, 36), (24, 42), (16, 36), (10, 26), (9, 12)); s.d.line([(14 * s.k, 19 * s.k), (24 * s.k, 24 * s.k), (34 * s.k, 19 * s.k)], fill=0, width=4 * s.k); s.d.line([(16 * s.k, 28 * s.k), (24 * s.k, 32 * s.k), (32 * s.k, 28 * s.k)], fill=0, width=4 * s.k)
def waist(s):
    s.body(24, 31, 1.15); s.line((6, 35), (42, 35)); s.line((13, 41), (35, 41), w=3)
def trench(s):
    s.line((9, 34), (39, 14), w=11); s.d.line([(12 * s.k, 32 * s.k), (36 * s.k, 16 * s.k)], fill=0, width=4 * s.k)
def slab(s):
    s.fill((22, 12), (42, 12), (38, 36), (18, 36)); s.line((6, 17), (15, 17), w=3.4); s.line((5, 24), (13, 24), w=3.4); s.line((4, 31), (11, 31), w=3.4)
def road(s):
    for x in (9, 20, 31): s.line((x, 12), (x + 9, 24), (x, 36))
def below(s):
    s.line((7, 40), (41, 40))
    for x in (12, 24, 36): s.arrow(x, 34, x, 10 if x == 24 else 17, w=4, s=7)
def closed(s):
    s.arc(24, 12, 17, 30, 150)
    for a in (40, 66, 90, 114, 140): c, t = math.cos(math.radians(a)), math.sin(math.radians(a)); s.line((24 + c * 17, 12 + t * 17), (24 + c * 25, 12 + t * 25), w=3.4)
def pack(s):
    s.body(20, 38, 1.35); s.d.ellipse([v * s.k for v in (27, 15, 43, 37)], fill=0); s.d.ellipse([v * s.k for v in (29.5, 17, 42, 36)], fill=255)
def drip(s):
    s.dot(24, 30, 11); s.fill((24, 5), (33.6, 25), (14.4, 25)); s.d.arc([v * s.k for v in (18, 24, 30, 36)], 20, 110, fill=0, width=3 * s.k)
def tied(s):
    s.dot(11, 28, 6.4); s.dot(37, 28, 6.4); s.arc(24, 6, 25, 58, 122, w=3.6); s.fill((24, 22), (15, 12), (17, 24)); s.fill((24, 22), (33, 12), (31, 24))
def pick(s):
    s.arc(24, 24, 12, 0, 360, w=3.8); s.dot(24, 24, 4)
    for x, y in ((0, -1), (0, 1), (1, 0), (-1, 0)): s.line((24 + x * 13, 24 + y * 13), (24 + x * 18, 24 + y * 18), w=3.8)
def great(s):
    s.body(22, 41, 1.7); s.body(39, 41, 0.75)
def carried(s):
    s.body(24, 24, 1.0); s.line((9, 27), (39, 27), w=3.6); s.body(13, 43, 0.72); s.body(35, 43, 0.72)
def row(s):
    for x in (9, 19, 29, 39): s.body(x, 25, 0.66)
    s.arrow(24, 29, 24, 43, s=7)
def rider(s):
    s.dot(24, 9, 5); s.line((24, 15), (24, 25), w=7); s.arc(24, 40, 14, 200, 340, w=5); s.line((12, 34), (10, 42)); s.line((36, 34), (38, 42)); s.line((24, 19), (36, 23), w=3.6)
def tally(s):
    for x in (10, 18, 26, 34): s.line((x, 11), (x, 37), w=4)
    s.line((5, 32), (41, 16), w=4)
def crumbs(s):
    for x, y, r in ((13, 31, 5), (26, 35, 4), (36, 28, 5.6), (23, 22, 6), (35, 14, 3.6), (12, 15, 4.2)): s.dot(x, y, r)
def pour(s):
    s.dot(24, 24, 5)
    for a in range(0, 360, 60): c, t = math.cos(math.radians(a + 30)), math.sin(math.radians(a + 30)); s.arrow(24 + c * 8, 24 + t * 8, 24 + c * 20, 24 + t * 20, w=3.4, s=6)
def burst(s):
    s.fill(*[(24 + math.cos(i * math.pi / 9) * (19 if i % 2 else 10), 24 + math.sin(i * math.pi / 9) * (19 if i % 2 else 10)) for i in range(18)]); s.hole(24, 24, 4.4)
def lit(s):
    s.fill((18, 17), (30, 17), (33, 33), (15, 33)); s.arc(24, 16, 6, 180, 360, w=3); s.hole(24, 25, 4)
    for a in (150, 180, 210, -30, 0, 30): c, t = math.cos(math.radians(a)), math.sin(math.radians(a)); s.line((24 + c * 14, 25 + t * 14), (24 + c * 19, 25 + t * 19), w=3)
def small(s):
    s.dot(24, 24, 11); s.hole(24, 24, 5)
    for a in (45, 135, 225, 315): s.dot(24 + 17.5 * math.cos(math.radians(a)), 24 + 17.5 * math.sin(math.radians(a)), 4)


SIGNS = [[back, orbit, blind, change, suns], [bounce, steps, hush, leap, shield], [waist, trench, slab, road, below],
         [closed, pack, drip, tied, pick], [great, carried, row, rider, tally], [crumbs, pour, burst, lit, small]]


def badge(im, sign, rim):
    """The sign, bone on black, in the lower left corner: what the skill costs stands in the right one."""
    k, r = BIG, 21
    big = Image.new('RGBA', (CELL * k, CELL * k))
    d, x, y = ImageDraw.Draw(big), (r + 3) * k, (CELL - r - 3) * k
    d.ellipse((x - (r + 2) * k, y - (r + 2) * k, x + (r + 2) * k, y + (r + 2) * k), fill=(8, 6, 6, 235))
    d.ellipse((x - r * k, y - r * k, x + r * k, y + r * k), fill=(*rim, 255))
    d.ellipse((x - (r - 2.2) * k, y - (r - 2.2) * k, x + (r - 2.2) * k, y + (r - 2.2) * k), fill=(20, 16, 15, 255))
    s = Sign(); sign(s)
    side = round(29 * k)
    m = s.im.resize((side, side), Image.LANCZOS)
    big.paste((242, 232, 212, 255), (x - side // 2, y - side // 2), m)
    big = big.resize((CELL, CELL), Image.LANCZOS)
    shade = Image.new('L', (CELL, CELL)); ImageDraw.Draw(shade).ellipse((-3, CELL - 2 * r - 9, 2 * r + 9, CELL + 3), fill=150)
    dark = np.asarray(shade.filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    a = np.asarray(im, np.float32); a = np.concatenate([a[..., :3] * (1 - 0.8 * dark[..., None]), a[..., 3:]], -1)
    im = Image.fromarray(a.astype(np.uint8), 'RGBA'); im.alpha_composite(big)
    return im


def build():
    cells = json.load(open(os.path.join(PUBLIC, 'atlas.json')))['skills']
    atlas = np.asarray(Image.open(os.path.join(PUBLIC, 'atlas.webp')).convert('RGBA'), np.float32) / 255
    sheet = Image.new('RGBA', (5 * CELL, 6 * CELL))
    for c, names in enumerate(NAMES):
        hue, sat, rim = OTHER[c]
        for i, n in enumerate(names):
            x, y = cells[n]
            a = other(atlas[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL], hue, sat, 0.62 if c == 3 else 0.92)
            sheet.paste(badge(Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA'), SIGNS[c][i], rim), (i * CELL, c * CELL))
    return sheet


if __name__ == '__main__':
    s = build()
    if '--sheet' in sys.argv:
        o = Image.new('RGBA', (6 * 190, 5 * 134), (24, 18, 16, 255))
        for c in range(6):
            for i in range(5):
                p = s.crop((i * CELL, c * CELL, (i + 1) * CELL, (c + 1) * CELL)); o.alpha_composite(p, (c * 190 + 3, i * 134 + 3)); o.alpha_composite(p.resize((48, 48), Image.LANCZOS), (c * 190 + 136, i * 134 + 40))
        o.convert('RGB').save(sys.argv[sys.argv.index('--sheet') + 1])
    else:
        p = os.path.join(PUBLIC, 'ways.webp'); s.save(p, quality=80, method=6, alpha_quality=85); print(os.path.getsize(p) // 1024, 'KB')
