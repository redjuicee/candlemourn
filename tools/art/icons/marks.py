"""Four flat marks for the empty slots. One bone colour, so they also work as CSS masks."""
import math

import numpy as np
from PIL import Image, ImageDraw

BONE = (217, 207, 184)
Q = 8


class Pen:
    def __init__(self, cell):
        self.s = cell * Q
        self.im = Image.new('L', (self.s, self.s), 0)
        self.d = ImageDraw.Draw(self.im)

    def p(self, x, y):
        return ((x / 100) * self.s, (y / 100) * self.s)

    def poly(self, pts, v=255):
        self.d.polygon([self.p(*q) for q in pts], fill=v)

    def line(self, pts, w, v=255):
        w = w / 100 * self.s
        pts = [self.p(*q) for q in pts]
        self.d.line(pts, fill=v, width=round(w), joint='curve')
        for x, y in (pts[0], pts[-1]):
            self.d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=v)

    def oval(self, x, y, rx, ry, v=255):
        a, b = self.p(x - rx, y - ry), self.p(x + rx, y + ry)
        self.d.ellipse((*a, *b), fill=v)


def curve(f, a, b, n=60):
    return [f(a + (b - a) * i / n) for i in range(n + 1)]


def bez(*p, n=30):
    p = [np.array(q, float) for q in p]
    return [tuple((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3]) for t in np.linspace(0, 1, n)]


def snuffer(c):
    c.line([(20, 90), (46, 34)], 9)
    c.line([(46, 34)] + bez((46, 34), (52, 8), (74, 8), (72, 34)), 7)
    c.poly(bez((69, 32), (66, 48), (58, 60), (50, 68)) + bez((94, 68), (86, 60), (78, 48), (75, 32)))
    c.poly([(47, 69), (97, 69), (97, 77), (47, 77)])


def shroud(c):
    c.poly(bez((50, 7), (32, 7), (29, 24), (31, 40)) + bez((31, 40), (14, 46), (14, 70), (12, 93)) + [(88, 93)] + bez((88, 93), (86, 70), (86, 46), (69, 40)) + bez((69, 40), (71, 24), (68, 7), (50, 7)))
    c.poly(bez((50, 16), (39, 16), (37, 30), (43, 44)) + bez((57, 44), (63, 30), (61, 16), (50, 16)), 0)
    c.line([(50, 52), (47, 93)], 4, 0)
    c.line([(33, 60), (29, 93)], 3, 0)
    c.line([(67, 60), (71, 93)], 3, 0)


def lantern(c):
    c.line(bez((36, 28), (34, 4), (66, 4), (64, 28)), 6)
    c.poly([(40, 22), (60, 22), (80, 40), (20, 40)])
    c.poly([(25, 44), (75, 44), (75, 82), (25, 82)])
    c.poly([(19, 85), (81, 85), (81, 94), (19, 94)])
    c.poly([(32, 44), (68, 44), (68, 82), (32, 82)], 0)
    c.poly(bez((50, 47), (54, 56), (62, 62), (59, 71)) + bez((59, 71), (56, 80), (44, 80), (41, 71)) + bez((41, 71), (39, 63), (48, 58), (50, 47)))


def ring(c):
    c.oval(50, 64, 33, 32)
    c.oval(50, 64, 22, 21, 0)
    # no jewel: a small flame
    c.poly([(32, 20), (68, 20), (68, 40), (32, 40)], 0)
    c.line([(39, 39), (61, 39)], 7)
    c.poly(bez((51, 1), (55, 11), (65, 17), (62, 26)) + bez((62, 26), (59, 35), (41, 35), (38, 26)) + bez((38, 26), (36, 17), (47, 13), (51, 1)))


MARKS = {'snuffer': snuffer, 'shroud': shroud, 'lantern': lantern, 'ring': ring}


def cell(name, size):
    c = Pen(size)
    MARKS[name](c)
    a = np.asarray(c.im.resize((size, size), Image.BOX), np.float32) / 255
    pad = round(size * 0.06)
    a = np.asarray(Image.fromarray(a).resize((size - 2 * pad,) * 2, Image.LANCZOS))
    a = np.pad(np.clip(a, 0, 1), pad)
    return np.concatenate([np.broadcast_to(np.array(BONE, np.float32) / 255, (size, size, 3)), a[..., None]], -1)
