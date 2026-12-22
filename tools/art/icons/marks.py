"""Eight flat marks for the empty slots. One bone colour, so they also work as CSS masks."""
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


def hood(c):
    c.poly(bez((50, 6), (24, 6), (16, 26), (18, 48)) + bez((18, 48), (19, 60), (26, 66), (28, 68)) + bez((28, 68), (16, 74), (8, 82), (5, 95)) + [(95, 95)]
           + bez((95, 95), (92, 82), (84, 74), (72, 68)) + bez((72, 68), (74, 66), (81, 60), (82, 48)) + bez((82, 48), (84, 26), (76, 6), (50, 6)))
    c.poly(bez((50, 19), (34, 19), (30, 32), (31, 46)) + bez((31, 46), (32, 60), (42, 66), (50, 71)) + bez((50, 71), (58, 66), (68, 60), (69, 46)) + bez((69, 46), (70, 32), (66, 19), (50, 19)), 0)
    c.line([(50, 71), (50, 95)], 4, 0)


def gloves(c):
    for x, top, w in ((36, 18, 12), (50, 10, 12.5), (64, 14, 12), (77, 27, 10.5)):
        c.line([(x, top + w / 2), (x + (55 - x) * 0.12, 54)], w)
    c.poly(bez((29, 44), (28, 60), (32, 66), (36, 72)) + [(74, 72)] + bez((74, 72), (80, 64), (83, 56), (82, 42)))
    c.line([(16, 45), (24, 58), (40, 68)], 13)
    c.poly([(33, 77), (77, 77), (80, 95), (30, 95)])


def boots(c):
    c.poly([(34, 8), (70, 8), (68, 46), (70, 66), (74, 78), (6, 78)] + bez((6, 78), (6, 64), (18, 62), (28, 56)) + bez((28, 56), (36, 50), (36, 34), (34, 8)))
    c.poly([(5, 83), (75, 83), (75, 94), (52, 94), (49, 89), (5, 89)])
    c.poly([(30, 16), (74, 16), (74, 21), (30, 21)], 0)


def brooch(c):
    c.line([(6, 82), (94, 26)], 6)
    c.oval(50, 53, 34, 34, 0)
    c.oval(50, 53, 30, 30)
    c.oval(50, 53, 21, 21, 0)
    c.poly(bez((50, 36), (54, 45), (62, 51), (59, 60)) + bez((59, 60), (56, 69), (44, 69), (41, 60)) + bez((41, 60), (39, 52), (48, 47), (50, 36)))
    c.oval(94, 26, 5, 5)


# The first four keep their places in the sheet. The order is the order of Slot (game/ids.ts).
MARKS = {'snuffer': snuffer, 'shroud': shroud, 'lantern': lantern, 'ring': ring, 'hood': hood, 'gloves': gloves, 'boots': boots, 'brooch': brooch}


def cell(name, size):
    c = Pen(size)
    MARKS[name](c)
    a = np.asarray(c.im.resize((size, size), Image.BOX), np.float32) / 255
    pad = round(size * 0.06)
    a = np.asarray(Image.fromarray(a).resize((size - 2 * pad,) * 2, Image.LANCZOS))
    a = np.pad(np.clip(a, 0, 1), pad)
    return np.concatenate([np.broadcast_to(np.array(BONE, np.float32) / 255, (size, size, 3)), a[..., None]], -1)
