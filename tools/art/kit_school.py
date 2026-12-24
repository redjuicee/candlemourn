"""The Ferry School: limewashed boards and tall windows, tarred floors worn pale, wet setts, benches, coats, and the river under the planks.

Built and packed by kit.py --school into kit_school.glb. Wall pieces keep the abbey's grid (2 m long, 0.5 m deep, face towards +z,
origin at the foot of the face). One red runs through it: the bell post, a margin line, a mitten. Windows glow by themselves."""
import math

import numpy as np
from kit_house import CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM, boot, cloth, coat, sheet
from kit_props import wood
from kit_stone import orient, quad, rect, remap
from kit_weir import DEEP, boards, coil, lantern, leafstrip, rope, shellhull
from layout import SLABS
from mesh import A, PI, Part, Piece, lathe, panel_stone, rng_of, slab_cut, stone, tube, xf

H = 3.42
WET = lambda v: np.clip(0.62 - (v[:, 1] + 0.6) * 0.8, 0, 0.62)


def brown(l, h, w, r, **kw):
    """Wet brown timber, grain along x."""
    kw.setdefault('soot', 0.22)
    return wood(l, h, w, r, **kw)


def upright(h, w, d, r, drop=(), **kw):
    return brown(h, w, d, r, drop=drop, **kw).moved(xf((0, h / 2, 0), rz=90))


def pile(h, r0, r1, foot=0.0, sides=7, layer='wood', **kw):
    kw.setdefault('soot', WET if foot < 0 else 0.25)
    return lathe([(r0, foot), (r0 * 0.98, foot + (h - foot) * 0.5), (r1, h - 0.05), (r1 * 0.8, h), (0.0, h + 0.012)], sides, layer, uvrot=90, angle=50, **kw)


def lap(p, r, y0, y1, x0=-1.0, x1=1.0, layer='lime', slip=0.10, soot=0.0, pitch=0.22):
    """Boards that lap over each other, laid along the wall."""
    n = max(1, int(round((y1 - y0) / pitch)))
    h = (y1 - y0) / n
    for i in range(n):
        y = y0 + i * h
        a, b = r.uniform(-0.008, 0.008, 2) if r.random() < slip * 3 else (0, 0)
        o = r.random(2)
        v = [(x0, y + a, 0.0), (x1, y + b, 0.0), (x1, y + b, 0.032), (x0, y + a, 0.032), (x1, y + h + 0.01, 0.006), (x0, y + h + 0.01, 0.006)]
        p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3), (3, 2, 4), (3, 4, 5)], layer, tint=r.random(), uvoff=(o[0], o[1]), angle=20, soot=soot), (0, -0.2, 1)))


def strip(a, b, w, face=(0, 0, 1), **kw):
    """One stroke of chalk from a to b."""
    a, b, n = A(a, float), A(b, float), A(face, float)
    s = np.cross(n, b - a)
    s *= w / 2 / max(np.linalg.norm(s), 1e-6)
    kw.setdefault('dye', LINEN)
    return orient(Part([a - s, b - s, b + s, a + s], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, wear=0, tint=1.0, angle=5, **kw), n)


def strokes(path, w, at, **kw):
    pts = [at(*q) for q in path]
    return [strip(a, b, w, **kw) for a, b in zip(pts, pts[1:])]


# How the numbers go, in a box one wide and one and a half high.
DIGITS = {1: [[(0.3, 1.2), (0.55, 1.5), (0.55, 0)]], 2: [[(0.1, 1.2), (0.4, 1.5), (0.8, 1.2), (0.1, 0), (0.9, 0)]], 3: [[(0.1, 1.4), (0.8, 1.4), (0.4, 0.85), (0.85, 0.45), (0.45, 0), (0.1, 0.2)]],
          4: [[(0.6, 0), (0.6, 1.5), (0.1, 0.5), (0.9, 0.5)]], 5: [[(0.8, 1.5), (0.2, 1.5), (0.15, 0.85), (0.7, 0.85), (0.85, 0.4), (0.5, 0), (0.1, 0.1)]], 6: [[(0.7, 1.5), (0.2, 0.7), (0.3, 0), (0.8, 0.1), (0.75, 0.7), (0.2, 0.6)]],
          7: [[(0.1, 1.5), (0.9, 1.5), (0.35, 0)]], 8: [[(0.5, 0.8), (0.15, 1.2), (0.5, 1.5), (0.85, 1.2), (0.15, 0.35), (0.5, 0), (0.85, 0.35), (0.5, 0.8)]], 9: [[(0.8, 0.9), (0.3, 0.8), (0.2, 1.3), (0.7, 1.5), (0.8, 0.9), (0.5, 0)]], 0: [[(0.5, 0), (0.15, 0.5), (0.2, 1.2), (0.5, 1.5), (0.85, 1.0), (0.8, 0.3), (0.5, 0)]]}


# floors ----------------------------------------------------------------------------------------------------------
LINES = [-1.0, -0.76, -0.50, -0.27, 0.0, 0.24, 0.49, 0.75, 1.0]


def dark(y=-0.07):
    return quad((-1, y, 1), (1, y, 1), (1, y, -1), (-1, y, -1), 'slate', soot=1.0, tint=0.0)


def board_a():
    r = rng_of(3001)
    p = Piece('board_a', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    return p.add(boards(r, LINES, (-0.35, 0.55, -0.7, 0.2, 0.75, -0.15, 0.4, -0.5), layer='tarred', wear=0.008), dark())


def board_b():
    """A knot has gone, and somebody has mended it with the lid of a tin."""
    r = rng_of(3003)
    p = Piece('board_b', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    p.add(boards(r, LINES, (0.25, -0.5, 0.1, 0.6, -0.3, 0.45, -0.6, 0.3), layer='tarred', wear=0.012), dark())
    return p.add(quad((0.20, 0.006, 0.20), (0.36, 0.006, 0.20), (0.36, 0.006, 0.05), (0.20, 0.006, 0.05), 'iron', soot=0.55, tint=0.2))


def setts(name, seed, depth, sunk=()):
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    for i, (x0, z0, x1, z1) in enumerate(SLABS):
        q = rect(x0 - 1, z0 - 1, x1 - 1, z1 - 1)
        p.add(panel_stone(q, (-0.022 if i in sunk else r.uniform(-1, 0.35) * depth), -0.05, r, bevel=0.034, chip=0.0, nick=0.0, tilt=0.010, bulge=0.012, uvmap=remap((x0 - 1, z0 - 1, x1 - 1, z1 - 1), r), plane='xz', layer='sett', soot=0.25 if i in sunk else 0))
    return p


def sett_a():
    return setts('sett_a', 3011, 0.012)


def sett_b():
    return setts('sett_b', 3013, 0.018, (3, 7))


def stage(name, seed, cut, new=-1):
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    q = boards(r, [-1.0, -0.68, -0.34, 0.0, 0.33, 0.67, 1.0], cut, layer='wood', wear=0.012)
    for i, b in enumerate(q):
        b.soot, b.tint = (0.0, 1.0) if i // 2 == new else (0.08 * r.random(), 0.55 + 0.45 * r.random())
    return p.add(q, dark())


def stage_a():
    return stage('stage_a', 3017, (-0.35, 0.55, -0.7, 0.2, 0.75, -0.15))


def stage_b():
    return stage('stage_b', 3019, (0.25, -0.5, 0.1, 0.6, -0.3, 0.45))


def stage_new():
    """One plank is new. Sim Tallis did that."""
    p = stage('stage_new', 3023, (0.999, 0.999, 0.999, 0.999, 0.999, 0.999), new=2)
    for x in (-0.92, 0.92):
        for z in (0.05, 0.27):
            p.add(lathe([(0.018, 0.0), (0.0, 0.008)], 5, 'iron').moved(xf((x, 0.0, z))))
    return p


def kerb_board():
    r = rng_of(3027)
    p = Piece('kerb_board', ground=False, tile='wall', ao_reach=0.4)
    p.add(brown(2.0, 0.13, 0.18, r, bevel=0.018, chips=1, drop=('+x', '-x', '-y', '-z')), m=xf((0, -0.035, -0.02)))
    p.add(brown(2.0, 0.2, 0.05, r, bevel=0.0, drop=('+x', '-x', '-y', '-z'), soot=0.5), m=xf((0, -0.2, 0.03)))
    return p


def hopscotch():
    """One to nine and home, in chalk, 5.2 m long, and a tenth square beside the last."""
    r = rng_of(3029)
    p = Piece('hopscotch', ground=False, ao_reach=0.05)
    y, s = 0.022, 0.62
    at = lambda x, z: (x, y, z)
    up = dict(face=(0, 1, 0))

    def square(cx, cz, n, a=1.0):
        k = s / 2
        j = lambda: r.uniform(-0.018, 0.018)
        c = [(cx - k + j(), cz + k + j()), (cx + k + j(), cz + k + j()), (cx + k + j(), cz - k + j()), (cx - k + j(), cz - k + j())]
        p.add(strokes(c + c[:1], 0.030 * a, at, **up))
        for d, ch in enumerate(str(n)):
            w = 0.20
            ox = cx - w * len(str(n)) / 2 + d * w * 1.05
            for path in DIGITS[int(ch)]:
                p.add(strokes([(ox + u * w, cz + 0.15 - v * w) for u, v in path], 0.024 * a, at, **up))
    z = 2.3
    n = 1
    for row in (1, 1, 2, 1, 2, 1, 1):
        for k in range(row):
            square((k - (row - 1) / 2) * s, z, n)
            n += 1
        z -= s
    square(1.02, z + s + 0.1, 10, 1.15)
    p.add(strokes([(math.sin(a) * 0.62, z + 0.32 - math.cos(a) * 0.55) for a in np.linspace(-PI / 2, PI / 2, 9)], 0.030, at, **up))
    p.add(stone((0.11, 0.035, 0.09), r, bevel=0.012, chips=0, layer='slate').moved(xf((0.1, 0.03, 2.75), ry=20)))
    return p


# walls -----------------------------------------------------------------------------------------------------------

def dado(p, r, top=1.02, x0=-1.0, x1=1.0):
    """Upright boards, tarred, to the height of a coat hem, with a rail over them."""
    n = max(1, int(round((x1 - x0) / 0.2)))
    w = (x1 - x0) / n
    for i in range(n):
        o = r.random(2)
        p.add(panel_stone(rect(x0 + i * w, 0.13, x0 + (i + 1) * w, top), 0.014 + r.uniform(-0.004, 0.004), -0.02, r, bevel=0.012, chip=0, nick=0, skip=(0, 2), tilt=0, bulge=0, layer='tarred', soot=lambda v: np.clip(0.35 - v[:, 1] * 0.4, 0, 0.35),
                          uvmap=lambda c, o=o: np.stack([c[:, 1] / 2 + o[0], c[:, 0] / 2 + o[1]], 1)))
    p.add(brown(x1 - x0, 0.14, 0.05, r, bevel=0.012, drop=('-y', '-z', '+x', '-x'), soot=0.4), m=xf(((x0 + x1) / 2, 0.07, 0.02)))
    p.add(brown(x1 - x0, 0.06, 0.09, r, bevel=0.012, drop=('-z', '+x', '-x'), soot=0.12, tint=0.8), m=xf(((x0 + x1) / 2, top + 0.03, 0.03)))


def slates(p, r, y0, z0, y1, z1, rows=3):
    dy, dz = (y1 - y0) / rows, (z1 - z0) / rows
    for j in range(rows):
        off = 0.17 * (j % 2)
        for a in np.arange(-1.0 - off, 1.0, 0.34):
            x0, x1 = max(-1.0, a), min(1.0, a + 0.33)
            if x1 - x0 < 0.04:
                continue
            ya, za = y0 + dy * j, z0 + dz * j
            k = r.uniform(-0.006, 0.010)
            v = [(x0 + 0.004, ya + 0.026 + k, za), (x1 - 0.004, ya + 0.026 + k, za), (x1 - 0.004, ya + dy * 1.2 + 0.006, za + dz * 1.2), (x0 + 0.004, ya + dy * 1.2 + 0.006, za + dz * 1.2), (x0 + 0.004, ya, za), (x1 - 0.004, ya, za)]
            p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3), (4, 5, 1), (4, 1, 0)], 'slate', uvoff=(r.random(), r.random()), tint=r.random(), angle=20), (0, 0.8, 0.6)))


def wall_head(p, r):
    """A plate, and the first three rows of slates going away over it."""
    p.add(brown(2.0, 0.16, 0.12, r, bevel=0.014, drop=('+x', '-x', '-z'), soot=0.3), m=xf((0, H - 0.02, 0.03)))
    slates(p, r, H + 0.04, 0.22, H + 0.44, -0.50, 3)
    p.add(quad((-1, H + 0.03, 0.0), (1, H + 0.03, 0.0), (1, H + 0.03, 0.22), (-1, H + 0.03, 0.22), 'slate', soot=0.9))
    p.add(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, H + 0.44, -0.5), (1, H + 0.44, -0.5), 'tarred', soot=0.6))
    for s in (-1, 1):
        p.add(orient(quad((s * 0.95, 0, -0.5), (s * 0.95, 0, -0.02), (s * 0.95, H, -0.02), (s * 0.95, H + 0.42, -0.5), 'tarred', soot=0.6), (s, 0, 0)))


DAMP = lambda v: np.clip(0.30 - (v[:, 1] - 1.0) * 0.45, 0, 0.30) + np.clip((v[:, 1] - 2.9) * 0.4, 0, 0.2)


def lime_wall_a():
    r = rng_of(3037)
    p = Piece('lime_wall_a', tile='wall')
    dado(p, r)
    lap(p, r, 1.09, H - 0.10, soot=DAMP)
    wall_head(p, r)
    return p.add(upright(H - 1.18, 0.10, 0.05, r, drop=('+x', '-x', '-z'), bevel=0.01, soot=0.1, layer='lime'), m=xf((-0.62, 1.08, 0.04)))


def lime_wall_b():
    """With the letters on a card, as far as they went."""
    r = rng_of(3041)
    p = Piece('lime_wall_b', tile='wall')
    dado(p, r)
    lap(p, r, 1.09, H - 0.10, soot=DAMP, slip=0.2)
    wall_head(p, r)
    x0, y0, x1, y1 = -0.72, 1.62, 0.55, 2.38
    p.add(slab_cut(rect(x0, y0, x1, y1), 0.03, 0.055, 'slate', bevel=0.0, back=False, tint=0.2))
    for a, b in (((x0 - 0.02, y0), (x1 + 0.02, y0)), ((x0 - 0.02, y1), (x1 + 0.02, y1))):
        p.add(brown(b[0] - a[0], 0.05, 0.05, r, bevel=0.008, drop=('-z',)), m=xf(((a[0] + b[0]) / 2, a[1], 0.05)))
    for x in (x0, x1):
        p.add(upright(y1 - y0, 0.05, 0.05, r, bevel=0.008, drop=('-z', '+x', '-x')), m=xf((x, y0, 0.05)))
    z = 0.070
    for k in range(3):
        for i in range(4):
            x, y = x0 + 0.14 + i * 0.27, y1 - 0.22 - k * 0.22
            n = 1 + (k * 4 + i) % 9
            for path in DIGITS[n]:
                p.add(strokes([(x + u * 0.10, y + v * 0.09) for u, v in path], 0.013, lambda u, v: (u, v, z)))
    p.add(strip((x0 + 0.08, y0 + 0.04, z), (x0 + 0.08, y1 - 0.04, z), 0.012, dye=MADDER, soot=0))
    return p


def window_wall():
    """Tall, and lit from the other side."""
    r = rng_of(3043)
    p = Piece('window_wall', tile='wall')
    dado(p, r)
    w, y0, y1 = 0.56, 1.20, 3.02
    lap(p, r, 1.09, H - 0.10, -1.0, -w - 0.05, soot=DAMP)
    lap(p, r, 1.09, H - 0.10, w + 0.05, 1.0, soot=DAMP)
    lap(p, r, y1 + 0.04, H - 0.10, -w - 0.06, w + 0.06, soot=0.1)
    wall_head(p, r)
    nx, ny = 3, 5
    pw, ph = 2 * w / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            x, y = -w + pw * i, y0 + ph * j
            a, b, c = r.uniform(-0.010, 0.010, 3)
            e = 0.50 + 0.28 * r.random() - 0.05 * j
            p.add(orient(Part([(x, y, -0.13 + a), (x + pw, y, -0.13 + b), (x + pw, y + ph, -0.13 + c), (x, y + ph, -0.13 + a + c - b)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, dye=MUSTARD, angle=5, emit=e, soot=0.1, tint=r.random(), wear=0), (0, 0, 1)))
    for s in (-1, 1):
        p.add(orient(quad((s * w, y0, 0.03), (s * w, y0, -0.15), (s * w, y1, -0.15), (s * w, y1, 0.03), 'lime', emit=0.14, tint=0.6), (-s, 0, 0)))
        p.add(upright(y1 - y0 + 0.14, 0.09, 0.05, r, bevel=0.010, drop=('+x', '-x', '-z'), layer='lime', soot=0.05), m=xf((s * (w + 0.035), y0 - 0.06, 0.035)))
    p.add(brown(2 * w + 0.24, 0.10, 0.06, r, bevel=0.012, drop=('-z',), layer='lime', soot=0.05), m=xf((0, y1 + 0.05, 0.04)))
    p.add(brown(2 * w + 0.28, 0.05, 0.24, r, bevel=0.012, drop=('-z',), layer='lime', soot=0.0, tint=0.9), m=xf((0, y0 - 0.02, 0.0)))
    for i in range(1, nx):
        p.add(tube([(-w + pw * i, y0, -0.11), (-w + pw * i, y1, -0.11)], 0.022, 4, 'tarred', caps=False, turn=PI / 4, uvrot=90))
    for j in range(1, ny):
        p.add(tube([(-w, y0 + ph * j, -0.105), (w, y0 + ph * j, -0.105)], 0.018 if j != 3 else 0.034, 4, 'tarred', caps=False, turn=PI / 4))
    # a jar of something picked on the way
    p.add(lathe([(0.045, 0), (0.05, 0.10), (0.04, 0.13)], 7, 'cloth_bone', half=1, tint=0.6, wear=0).moved(xf((0.34, y0 + 0.005, 0.02))))
    for a in range(4):
        q = a * 1.6
        p.add(tube([(0.34, y0 + 0.12, 0.02), (0.34 + 0.09 * math.sin(q), y0 + 0.32 - 0.03 * (a % 2), 0.02 + 0.05 * math.cos(q))], [0.004, 0.014], 3, 'wood', soot=0.3, wear=0))
    return p


def shed_wall():
    """The ferry's own shed: tarred, and nobody ever thought of painting it."""
    r = rng_of(3049)
    p = Piece('shed_wall', tile='wall')
    p.add(stone((2.0, 0.42, 0.34), r, bevel=0.03, chips=2, chipsize=0.12, drop=('+x', '-x', '-y', '-z'), layer='sett', soot=0.25), m=xf((0, 0.2, -0.1)))
    lap(p, r, 0.40, H - 0.10, layer='tarred', slip=0.2, soot=lambda v: np.clip(0.4 - v[:, 1] * 0.4, 0, 0.4))
    wall_head(p, r)
    p.add(upright(H - 0.5, 0.11, 0.06, r, drop=('+x', '-x', '-z'), bevel=0.01), m=xf((0.42, 0.40, 0.045)))
    # where the river has been, and when
    for y, l in ((0.92, 0.42), (1.21, 0.30), (1.74, 0.52)):
        p.add(strip((-0.72, y, 0.042), (-0.72 + l, y + 0.006, 0.042), 0.022))
    return p


def low_wall():
    r = rng_of(3061)
    p = Piece('low_wall', tile='wall')
    lap(p, r, 0.05, 0.80, soot=lambda v: np.clip(0.42 - v[:, 1] * 0.6, 0, 0.42), pitch=0.19)
    p.add(brown(2.0, 0.07, 0.40, r, bevel=0.016, chips=1, chipsize=0.05, drop=('-y', '+x', '-x'), tint=0.7), m=xf((0, 0.83, -0.12)))
    q = Piece('back')
    lap(q, r, 0.0, 0.80, layer='tarred', soot=0.3, pitch=0.27)
    p.add(q.parts, m=xf((0, 0, -0.25), ry=180))
    for x in (-0.7, 0.7):
        p.add(upright(0.8, 0.12, 0.06, r, bevel=0.01, drop=('-x',)), m=xf((x, 0, 0.03)))
    return p


def quay_rail():
    """Towards the river: two rails on posts, boards down to the water."""
    r = rng_of(3067)
    p = Piece('quay_rail', ground=False, tile='wall')
    p.add(brown(2.0, 0.15, 0.22, r, bevel=0.018, chips=1, drop=('+x', '-x', '-y')), m=xf((0, 0.045, -0.14)))
    for x in np.linspace(-0.84, 0.84, 6):
        p.add(slab_cut(rect(-0.155, DEEP, 0.155, 0.03 + r.uniform(-0.04, 0.02)), 0, 0.04, 'tarred', bevel=0.0, back=False, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=WET), m=xf((x, 0, -0.27), ry=180))
    p.add(pile(1.02, 0.075, 0.066, DEEP, 6), m=xf((0, 0, -0.16)))
    p.add(brown(2.0, 0.08, 0.07, r, bevel=0.012, drop=('+x', '-x'), tint=0.8, layer='lime', soot=0.12), m=xf((0, 0.93, -0.16)))
    p.add(brown(2.0, 0.06, 0.045, r, bevel=0.0, drop=('+x', '-x'), layer='lime', soot=0.2), m=xf((0, 0.52, -0.16)))
    return p


def corner_post():
    r = rng_of(3079)
    p = Piece('corner_post', ground=False)
    p.add(stone((0.58, 0.30, 0.58), r, bevel=0.03, chips=1, drop=('-y',), layer='sett', soot=0.2), m=xf((0, 0.14, 0)))
    p.add(upright(H + 0.02, 0.50, 0.50, r, bevel=0.035, drop=('-x',), soot=lambda v: np.clip(0.4 - v[:, 1] * 0.25, 0.12, 0.4)), m=xf((0, 0.2, 0)))
    return p.add(stone((0.60, 0.09, 0.60), r, bevel=0.02, chips=0, layer='slate').moved(xf((0, H + 0.26, 0))))


def stub_post():
    r = rng_of(3083)
    p = Piece('stub_post', ground=False)
    p.add(pile(1.06, 0.135, 0.12, DEEP, 8))
    return p.add(lathe([(0.125, 0.86), (0.142, 0.865), (0.138, 0.95), (0.12, 0.955)], 8, 'cloth_bone', dye=LINEN, half=1, tint=0.8, wear=0, angle=30, soot=0.15))


def doorway():
    """Two posts and a head over a gap of 4 m, a board that says which is which, and a lamp so nobody walks into it."""
    r = rng_of(3089)
    p = Piece('doorway', ground=False)
    for s in (-1, 1):
        p.add(upright(3.35, 0.26, 0.26, r, bevel=0.025, soot=lambda v: np.clip(0.4 - v[:, 1] * 0.3, 0.12, 0.4)), m=xf((s * 2.18, 0, -0.18)))
        p.add(brown(0.95, 0.10, 0.10, r, bevel=0.012), m=xf((s * 1.80, 2.92, -0.18), rz=-s * 45))
    p.add(brown(4.9, 0.24, 0.24, r, bevel=0.02, chips=2, chipsize=0.08), m=xf((0, 3.32, -0.18)))
    v = [(-2.6, 3.50, 0.18), (2.6, 3.50, 0.18), (2.6, 3.84, -0.18), (-2.6, 3.84, -0.18), (2.6, 3.50, -0.54), (-2.6, 3.50, -0.54)]
    p.add(orient(Part(v[:4], [(0, 1, 2), (0, 2, 3)], 'slate', uvrot=90, tint=0.5, angle=10), (0, 0.7, 0.7)), orient(Part([v[3], v[2], v[4], v[5]], [(0, 1, 2), (0, 2, 3)], 'slate', uvrot=90, tint=0.3, angle=10), (0, 0.7, -0.7)))
    for s in (-1, 1):
        p.add(orient(Part([(s * 2.6, 3.50, 0.18), (s * 2.6, 3.50, -0.54), (s * 2.6, 3.84, -0.18)], [(0, 1, 2)], 'lime', tint=0.5), (s, 0, 0)))
    p.add(brown(1.35, 0.30, 0.035, r, bevel=0.008, layer='lime', soot=0.0, tint=1.0), m=xf((-0.55, 3.0, -0.10), rz=0.8))
    for x in (-1.0, -0.1):
        p.add(tube([(x, 3.12, -0.10), (x, 3.24, -0.12)], 0.008, 3, 'iron', caps=False))
    x = -1.10
    for l in (0.16, 0.09, 0.2, 0.12, 0.22):                      # it has been written on
        p.add(strip((x, 3.0 + 0.006 * r.uniform(-1, 1), -0.066), (x + l, 3.0, -0.066), 0.055, dye=CHARCOAL, soot=0.3))
        x += l + 0.05
    lantern(p, 0.75, 2.62, -0.18, 1.25, hang=0.40)
    return p


def school_gate():
    """White pickets, 4 m of them. It hangs on its left and swings (engine/dungeon.ts)."""
    r = rng_of(3109)
    p = Piece('school_gate', ground=False, ao_reach=0.4)
    for y in (0.30, 1.0):
        p.add(brown(3.82, 0.11, 0.045, r, bevel=0.010, soot=0.1), m=xf((0, y, -0.225)))
    L = math.hypot(3.6, 0.7)
    p.add(brown(L, 0.09, 0.035, r, bevel=0.0, drop=('+x', '-x'), soot=0.15), m=xf((0, 0.65, -0.222), rz=math.degrees(math.atan2(0.7, 3.6))))
    for i, x in enumerate(np.linspace(-1.80, 1.80, 17)):
        h = 1.22 + 0.20 * math.cos(x * PI / 4) + r.uniform(-0.012, 0.012)
        if i == 11:
            h = 0.86
        p.add(slab_cut([(-0.045, 0.10), (0.045, 0.10), (0.045, h - 0.07), (0, h), (-0.045, h - 0.07)] if i != 11 else [(-0.045, 0.10), (0.045, 0.10), (0.045, h), (-0.045, h + 0.06)], 0, 0.022, 'lime', bevel=0.0, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=lambda v: np.clip(0.4 - v[:, 1] * 0.7, 0, 0.4)), m=xf((x, 0, -0.20), rz=r.uniform(-0.8, 0.8)))
    p.add(upright(1.55, 0.13, 0.12, r, bevel=0.014), m=xf((-1.90, 0.06, -0.21)), )
    return p


# the desks' own wood (schoolroom.py, layer `desk`): its strips in metres down the picture -----------------------------
DESK = dict(top0=0.0, top1=0.62, seat=1.24, edge=1.60, leg=1.70, end=1.80)


def carved(l, h, w, r, strip='top0', at=0.0, near=-1, press=1.0, **kw):
    """A board out of a school desk, centred, along x: names and ink on its top (whoever sits at z * near reads them), wear along its edges, sawn ends."""
    kw.setdefault('soot', 0.0)
    kw.setdefault('tint', 0.7)
    q = stone((l, h, w), r, layer='desk', **{'bevel': 0.012, 'chips': 1, 'chipsize': 0.035, **kw})
    p = q.v[q.f]
    n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    ax = np.argmax(np.abs(n) * (1, 1.6, 1), axis=1)[:, None]
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    mx = np.where(ax == 0, z + 0.4, at + near * x)
    my = np.where(ax == 1, DESK[strip] + 0.006 + (w / 2 + near * z) * press, np.where(ax == 0, DESK['end'] + 0.03 + h / 2 - y, DESK['edge'] + 0.05 - y * min(1, 0.09 / h)))
    q.uv = np.stack([mx / 2, my / 2], -1)
    return q


def leaf(w, h, cell, **kw):
    """A page out of the copybooks (layer `sheets`), flat, its head towards -z... turned with m."""
    x0, y0 = cell[0] * 0.5 + 0.25, cell[1] * 0.5 + 0.25
    v = A([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)])
    f = A([(0, 2, 1), (0, 3, 2)])
    u = A([(x0 - 0.17, y0 - 0.22), (x0 + 0.17, y0 - 0.22), (x0 + 0.17, y0 + 0.22), (x0 - 0.17, y0 + 0.22)]) / 2
    return orient(Part(v, f, 'sheets', uv=u[f], tint=0.8, angle=20, **kw), (0, 1, 0))


# what is learned on ----------------------------------------------------------------------------------------------

def form_desk():
    """A bench and a sloping desk in one, for two: front towards +z. Two inkwells, and what was scratched beside them."""
    r = rng_of(3119)
    p = Piece('form_desk', ao_reach=0.5)
    p.add(carved(1.58, 0.045, 0.27, r, 'seat', at=1.0, press=1.25), m=xf((0, 0.43, -0.24)))
    m = xf((0, 0.74, 0.17), rx=-13)
    p.add(carved(1.58, 0.045, 0.37, r, 'top0', at=1.0, press=1.25, chips=2), m=m)
    p.add(carved(1.58, 0.022, 0.022, r, 'edge', at=0.7, bevel=0.0, chips=0, drop=('-y',)), m=m @ xf((0, 0.030, -0.172)))          # so that nothing rolls into one's lap
    p.add(carved(1.58, 0.035, 0.11, r, 'seat', at=0.2, bevel=0.006, chips=0, tint=0.6), m=xf((0, 0.785, 0.365)))
    p.add(carved(1.46, 0.14, 0.022, r, 'seat', at=0.6, bevel=0.0, chips=0, drop=('+x', '-x', '+y'), tint=0.4, soot=0.2), m=xf((0, 0.655, 0.335)))
    p.add(carved(1.40, 0.020, 0.24, r, 'seat', at=0.3, bevel=0.0, chips=0, drop=('+x', '-x'), tint=0.35, soot=0.35), m=xf((0, 0.575, 0.20)))          # a shelf for books
    side = [(-0.36, 0), (0.38, 0), (0.38, 0.05), (0.31, 0.09), (0.27, 0.40), (0.37, 0.76), (0.02, 0.68), (0.10, 0.40), (0.06, 0.12), (-0.16, 0.10), (-0.13, 0.40), (-0.36, 0.40), (-0.30, 0.34), (-0.27, 0.09), (-0.36, 0.05)]
    for sx in (-1, 1):
        p.add(slab_cut([(-a, b) for a, b in side][::-1], -0.020, 0.020, 'iron', bevel=0.0).fixed(), m=xf((sx * 0.68, 0, 0), ry=90))
    for x in (-0.38, 0.42):
        p.add(lathe([(0.027, 0.0), (0.031, 0.020), (0.021, 0.022), (0.0, 0.012)], 8, 'cloth_bone', half=1, tint=0.9, wear=0, angle=30).moved(xf((x, 0.801, 0.368))))
    # a slate with its sum in its pale frame, a copybook open at the page, a pen across it, and what is in the shelf
    q = m @ xf((-0.36, 0.024, -0.02), ry=8)
    for dx, dz, l, w in ((0, -0.105, 0.31, 0.028), (0, 0.105, 0.31, 0.028), (-0.141, 0, 0.028, 0.184), (0.141, 0, 0.028, 0.184)):
        p.add(carved(l, 0.016, w, r, 'end', at=1.2, bevel=0.0, chips=0, drop=('-y',), tint=1.0), m=q @ xf((dx, 0.008, dz)))
    p.add(orient(quad((-0.13, 0.011, 0.094), (0.13, 0.011, 0.094), (0.13, 0.011, -0.094), (-0.13, 0.011, -0.094), 'slate', tint=0.3), (0, 1, 0)), m=q)
    for k in range(3):
        p.add(strip((0.09, 0.013, 0.055 - k * 0.045), (-0.02 - 0.03 * k, 0.013, 0.055 - k * 0.045), 0.010, face=(0, 1, 0)), m=q)
    q = m @ xf((0.36, 0.025, -0.01), ry=169)
    p.add(cloth((0.37, 0.016, 0.235), r, bevel=0.0, jitter=0.02, pale=True, tint=0.5, soot=0.2, drop=('-y',)), m=q)
    for sx, c in ((-1, (0, 0)), (1, (1, 0))):
        p.add(leaf(0.178, 0.228, c), m=q @ xf((sx * 0.091, 0.013, 0), rz=-sx * 3))
    p.add(tube([(0.02, 0.022, 0.09), (0.19, 0.024, -0.05)], [0.0035, 0.0055], 4, 'wood', tint=1.0), m=q)
    for i, (x, l, h, t) in enumerate(((-0.22, 0.20, 0.036, 0.2), (-0.20, 0.17, 0.026, 0.9), (0.25, 0.19, 0.045, 0.4))):
        p.add(cloth((l, h, 0.15), r, bevel=0.0, jitter=0.02, pale=i == 1, tint=t, soot=0.3), m=xf((x, 0.587 + h / 2 + (0.036 if i == 1 else 0), 0.12), ry=(5, -9, 12)[i]))
    return p


def low_bench():
    r = rng_of(3121)
    p = Piece('low_bench', ao_reach=0.4)
    p.add(carved(1.25, 0.045, 0.28, r, 'seat', at=0.9, press=1.2, bevel=0.014, chips=2), m=xf((0, 0.275, 0)))
    for sx in (-1, 1):
        p.add(slab_cut([(-0.13, 0), (-0.05, 0), (0, 0.07), (0.05, 0), (0.13, 0), (0.10, 0.25), (-0.10, 0.25)], -0.02, 0.02, 'wood', bevel=0.0, uvrot=90).fixed(), m=xf((sx * 0.48, 0, 0), ry=90))
        for z in (-0.05, 0.05):          # the tenons come through
            p.add(carved(0.034, 0.006, 0.05, r, 'end', at=0.3, bevel=0.0, chips=0, drop=('-y',), tint=0.9), m=xf((sx * 0.48, 0.300, z)))
    return p.add(brown(0.96, 0.06, 0.025, r, bevel=0.0), m=xf((0, 0.20, 0)))


def high_desk():
    """Hers. One stands at it, or climbs up. It faces +z, and so does she."""
    r = rng_of(3137)
    p = Piece('high_desk', ao_reach=0.6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(upright(1.10, 0.075, 0.075, r, bevel=0.010), m=xf((sx * 0.46, 0, sz * 0.27)))
    p.add(brown(1.02, 0.30, 0.64, r, bevel=0.012, tint=0.4, soot=0.18), m=xf((0, 1.13, 0)))
    p.add(carved(1.12, 0.04, 0.74, r, 'top1', at=0.95, near=1, press=0.80, chips=2), m=xf((0, 1.36, 0.0), rx=10))
    p.add(brown(1.12, 0.05, 0.12, r, bevel=0.0), m=xf((0, 1.44, 0.34)))
    p.add(brown(0.9, 0.05, 0.05, r, bevel=0.0), m=xf((0, 0.32, 0.27)), )
    m = xf((0, 1.385, -0.05), rx=10)
    for s in (-1, 1):                                             # a register, open
        p.add(cloth((0.21, 0.035, 0.30), r, bevel=0.008, jitter=0.01, pale=True, tint=1.0, drop=('-y',)), m=m @ xf((s * 0.11 - 0.08, 0.02, 0), rz=s * 3))
    for k in range(7):
        p.add(strip((-0.16, 0.054, -0.10 + k * 0.032), (-0.04 - 0.01 * (k % 3), 0.054, -0.10 + k * 0.032), 0.007, face=(0, 1, 0), dye=CHARCOAL, soot=0.3), m=m @ xf((-0.08, 0, 0)))
    p.add(strip((-0.055, 0.054, -0.13), (-0.055, 0.054, 0.13), 0.006, face=(0, 1, 0), dye=MADDER), m=m @ xf((0.17, 0, 0)))
    # a hand bell
    p.add(lathe([(0.055, 0.0), (0.058, 0.012), (0.04, 0.05), (0.025, 0.075), (0.0, 0.08)], 9, 'iron', dye=MUSTARD, tint=1.0), tube([(0, 0.075, 0), (0, 0.17, 0)], [0.012, 0.017], 6, 'wood', soot=0.4), m=xf((0.42, 1.465, 0.33)))
    p.add(lathe([(0.035, 0.0), (0.042, 0.05), (0.024, 0.052), (0.0, 0.03)], 8, 'iron', soot=0.3), m=xf((-0.40, 1.465, 0.33)))
    return p


def blackboard():
    """On its easel, ruled like a copybook. The ferry goes to and fro."""
    r = rng_of(3163)
    p = Piece('blackboard', ao_reach=0.5)
    for s in (-1, 1):
        p.add(tube([(s * 0.86, 0, 0.12), (s * 0.60, 2.15, -0.16)], 0.032, 4, 'wood', turn=PI / 4, uvrot=90))
    p.add(tube([(0, 0, -0.55), (0, 2.05, -0.18)], 0.028, 4, 'wood', turn=PI / 4, uvrot=90), brown(1.35, 0.06, 0.05, r, bevel=0.0).moved(xf((0, 2.05, -0.15))))
    m = xf((0, 1.32, 0.0), rx=-7)
    w, h = 0.90, 0.56
    p.add(slab_cut(rect(-w, -h, w, h), -0.02, 0.012, 'slate', bevel=0.0, tint=0.1), m=m)
    for y in (-h, h):
        p.add(brown(2 * w + 0.12, 0.06, 0.05, r, bevel=0.008, tint=0.9, soot=0.05), m=m @ xf((0, y, 0)))
    for x in (-w, w):
        p.add(upright(2 * h, 0.06, 0.05, r, bevel=0.008, tint=0.9, soot=0.05, drop=('+x', '-x')), m=m @ xf((x, -h, 0)))
    z = 0.030
    for k in range(5):
        y = h - 0.18 - k * 0.20
        p.add(strip((-w + 0.05, y, z), (w - 0.05, y, z), 0.007, soot=0.45), m=m)
        if k < 4:                                                 # a hand that goes up and down: row upon row of the same joined letter, tiring towards the end
            n, dx = (9 if k < 3 else 4), 0.158
            for word in range(n):
                if (word + k) % 5 == 4:
                    continue
                x0, tall, lean = -w + 0.24 + word * dx, 0.072 * r.uniform(0.85, 1.15), 0.30 + 0.05 * k
                pts = []
                for i in range(11):
                    u = i / 10
                    a = u * 2 * PI * 2
                    hy = 0.5 - 0.5 * math.cos(a)
                    hy *= 1.65 if u > 0.5 and (word * 5 + k) % 3 == 0 else 1
                    pts.append((x0 + 0.128 * u + tall * hy * lean - 0.012 * math.sin(a), y - 0.186 + tall * hy + 0.004 * math.sin(word * 3 + k), z))
                for i in range(10):
                    p.add(strip(pts[i], pts[i + 1], 0.0095 + 0.004 * (i % 5 in (2, 3)), soot=0.10 + 0.10 * r.random()), m=m)
    for _ in range(7):                                            # and what a sleeve has left of yesterday's
        x, y = r.uniform(-0.6, 0.6), r.uniform(-0.4, 0.4)
        p.add(strip((x, y, z - 0.004), (x + r.uniform(0.2, 0.5), y + r.uniform(-0.05, 0.05), z - 0.004), r.uniform(0.05, 0.12), soot=0.86), m=m)
    p.add(strip((-w + 0.16, -h + 0.05, z + 0.001), (-w + 0.16, h - 0.05, z + 0.001), 0.012, dye=MADDER, emit=0.03), m=m)
    p.add(brown(1.2, 0.03, 0.08, r, bevel=0.0), m=m @ xf((0, -h - 0.04, 0.045)))
    p.add(cloth((0.12, 0.05, 0.06), r, bevel=0.01, tint=0.5, dye=CHARCOAL), m=m @ xf((0.35, -h, 0.05)))
    return p


def globe():
    """The sea has been rubbed off it by thumbs."""
    r = rng_of(3167)
    p = Piece('globe', ao_reach=0.4)
    for a in (0, 120, 240):
        p.add(tube([(0, 0.42, 0), (0, 0.14, 0.18), (0, 0.02, 0.30)], [0.022, 0.026, 0.020], 5, 'wood'), m=xf(ry=a + 20))
    p.add(tube([(0, 0.36, 0), (0, 0.62, 0)], [0.035, 0.022], 6, 'wood', uvrot=90))
    n, R = 26, 0.29
    prof = [(math.sin(a) * R, -math.cos(a) * R) for a in np.linspace(0, PI, 15)]
    prof[0], prof[-1] = (0, -R), (0, R)
    tilt = xf((0, 0.98, 0), rz=-22)
    rub = lambda v: np.clip(0.42 + 0.22 * np.sin(v[:, 0] * 13 + 1) * np.sin(v[:, 1] * 11) + 0.30 * np.clip(-v[:, 1] / R, 0, 1) - 0.25 * np.clip(v[:, 1] / R - 0.5, 0, 1), 0.1, 0.9)
    sea = lathe(prof, n, 'cloth_bone', half=1, dye=INDIGO, tint=0.25, soot=rub, wear=0, angle=80)
    p.add(sea, m=tilt)
    at = lambda la, lo, k: (math.cos(la) * math.sin(lo) * R * k, math.sin(la) * R * k, math.cos(la) * math.cos(lo) * R * k)
    for lat, lon, s, dye in ((0.62, 0.35, 1.25, LINEN), (0.05, 0.62, 0.95, MUSTARD), (-0.45, 0.42, 0.55, MUSTARD), (0.72, 1.55, 1.55, LINEN), (0.12, 1.75, 0.50, MUSTARD), (-0.35, 2.45, 0.70, LINEN), (0.55, -0.85, 1.15, MUSTARD), (-0.30, -0.70, 0.85, LINEN), (0.30, 3.3, 0.35, LINEN), (0.95, -2.6, 0.9, LINEN)):
        q, big, ph = [], 16, r.uniform(0, 6, 3)              # a coast with bays in it, drawn by somebody who had been told about it
        for ring in (0.55, 1.0):
            for k in range(big):
                a = k * 2 * PI / big
                d = 0.27 * s * ring * (1 + 0.24 * math.sin(2 * a + ph[0]) + 0.16 * math.sin(3 * a + ph[1]) + 0.11 * math.sin(5 * a + ph[2]))
                la = max(-1.4, min(1.4, lat + d * math.sin(a)))
                q.append(at(la, lon + d * math.cos(a) / max(0.4, math.cos(la)), 1.012 if ring < 1 else 1.004))
        f = [(0, 1 + k, 1 + (k + 1) % big) for k in range(big)] + [t for k in range(big) for t in ((1 + k, 1 + big + k, 1 + big + (k + 1) % big), (1 + k, 1 + big + (k + 1) % big, 1 + (k + 1) % big))]
        c = at(lat, lon, 1.016)
        p.add(orient(Part([c] + q, f, 'cloth_bone', half=1, dye=dye, tint=0.35, soot=lambda v: np.clip(0.30 + 0.25 * np.sin(v[:, 0] * 23) * np.sin(v[:, 2] * 19 + 2), 0, 0.6), wear=0, angle=80), c), m=tilt)
    for la in (-0.55, 0.0, 0.55):                             # and where the lines were
        p.add(tube([(math.cos(la) * R * 1.004 * math.sin(a), math.sin(la) * R * 1.004, math.cos(la) * R * 1.004 * math.cos(a)) for a in np.linspace(0, 2 * PI, 27)[:-1]], 0.0028, 3, 'iron', closed=True, caps=False, tint=0.3, soot=0.4), m=tilt)
    p.add(tube([(0.33 * math.sin(a), 0.33 * math.cos(a), 0) for a in np.linspace(-0.12, PI + 0.12, 21)], 0.014, 5, 'iron', dye=MUSTARD, tint=0.6, wear=0.8, up=A([0, 0, 1.0])), m=tilt)
    return p


def stove():
    """Pot-bellied, on three feet, with its pipe going up to where a roof would be. The door is open a little."""
    r = rng_of(3181)
    p = Piece('stove', ao_reach=0.6)
    p.add(lathe([(0.55, 0.0), (0.56, 0.03), (0.0, 0.035)], 10, 'slate', angle=20, tint=0.2, soot=lambda v: np.clip(0.75 - np.hypot(v[:, 0], v[:, 2]), 0.1, 0.7)))
    for a in (30, 150, 270):
        p.add(tube([(0, 0.26, 0.20), (0, 0.13, 0.30), (0, 0.03, 0.34)], [0.035, 0.030, 0.036], 5, 'iron'), m=xf(ry=a))
    p.add(lathe([(0.0, 0.18), (0.20, 0.19), (0.24, 0.26), (0.262, 0.27), (0.262, 0.33), (0.235, 0.35), (0.29, 0.43), (0.335, 0.54), (0.352, 0.62), (0.366, 0.63), (0.366, 0.66), (0.350, 0.67), (0.315, 0.79), (0.250, 0.90), (0.30, 0.925), (0.315, 0.945), (0.31, 0.975), (0.20, 0.985), (0.195, 0.975), (0.185, 0.985), (0.0, 0.99)], 22, 'iron', angle=48, tint=0.10,
                wear=1.0, soot=lambda v: np.clip(0.42 - 0.5 * np.clip(v[:, 1] - 0.9, 0, 0.1) * 6, 0.1, 0.5), emit=lambda v: np.clip(0.20 - np.abs(v[:, 1] - 0.60) * 2.0, 0, 0.12)))
    for a in np.arange(12) * 30 + 15:                          # ribs of its belly
        p.add(tube([(0, 0.40, 0.268), (0, 0.52, 0.328), (0, 0.61, 0.352)], [0.006, 0.011, 0.006], 4, 'iron', caps=False, tint=0.2, wear=1.0, soot=0.2), m=xf(ry=a))
    p.add(tube([(0, 0.97, -0.10), (0, 3.45, -0.10)], 0.075, 12, 'iron', tint=0.12, soot=0.4, angle=60))
    for y in (1.9, 2.75):
        p.add(lathe([(0.076, 0), (0.092, 0.01), (0.092, 0.05), (0.076, 0.06)], 8, 'iron', angle=30).moved(xf((0, y, -0.10))))
    q = xf((0, 0.62, 0.325))
    p.add(orient(quad((-0.12, -0.09, 0.02), (0.12, -0.09, 0.02), (0.12, 0.10, 0.02), (-0.12, 0.10, 0.02), 'rough', emit=0.95, soot=0.7), (0, 0, 1)), m=q)
    p.add(stone((0.26, 0.22, 0.025), r, bevel=0.006, chips=0, layer='iron', tint=0.7).moved(xf((0.24, 0.62, 0.42), ry=-62)))
    p.add(lathe([(0.10, 0.0), (0.135, 0.05), (0.125, 0.12), (0.07, 0.165), (0.066, 0.172), (0.02, 0.185), (0.018, 0.20), (0.0, 0.21)], 14, 'iron', angle=50, tint=0.45, wear=0.8).moved(xf((0.08, 0.99, 0.10))),
          tube([(0.19, 1.05, 0.10), (0.26, 1.10, 0.10), (0.29, 1.16, 0.10)], [0.024, 0.017, 0.012], 5, 'iron', tint=0.8), tube([(0.0, 1.13, 0.10), (0.08, 1.27, 0.10), (0.16, 1.13, 0.10)], 0.010, 4, 'iron', caps=False))
    p.flame(0, 0.60, 0.40)
    return p


# coats and small things ------------------------------------------------------------------------------------------

def coat_row(name, seed, list_):
    """A rail across the room, 3.9 m, coats on both sides of it: nobody sees through."""
    r = rng_of(seed)
    p = Piece(name, ground=True, ao_reach=0.6)
    for x in (-1.92, 1.92):
        p.add(upright(1.98, 0.09, 0.09, r, bevel=0.010), m=xf((x, 0, 0)))
        p.add(brown(0.62, 0.08, 0.09, r, bevel=0.010, drop=('-y',)), m=xf((x, 0.04, 0), ry=90))
    p.add(brown(3.9, 0.12, 0.05, r, bevel=0.010, tint=0.7), m=xf((0, 1.84, 0)), )
    p.add(brown(3.9, 0.035, 0.34, r, bevel=0.0, tint=0.8), m=xf((0, 2.0, 0)))
    for i, (x, w, l, dye, soot, tint) in enumerate(list_):
        back = i % 2 == 1
        q = Piece('coat')
        coat(q, r, 0, w, l, soot, dye, seed + i, tint=tint, top=1.82, fine=True)
        p.add(q.parts, m=xf((x, 0, -0.01 if back else 0.01), ry=180 if back else 0))
        if i % 3 == 0:                                            # a cap over it, on the shelf
            p.add(cap_parts(dye if dye != LINEN else CHARCOAL), m=xf((x, 2.02, 0), ry=40 * i))
    return p


def cap_parts(dye, tint=0.7):
    v = [(math.sin(a) * q, 0.022 - (0.02 if q > 0.15 else 0), math.cos(a) * q * 1.05) for q in (0.115, 0.205) for a in np.linspace(-0.85, 0.85, 5)]
    f = [t for i in range(4) for t in ((i, i + 5, i + 6), (i, i + 6, i + 1))]
    return [lathe([(0.118, 0.0), (0.122, 0.03), (0.155, 0.055), (0.15, 0.085), (0.09, 0.115), (0.0, 0.122)], 9, 'cloth_bone', dye=dye, tint=tint, wear=0, angle=70), orient(Part(v, f, 'cloth_bone', dye=dye, soot=0.2, tint=tint * 0.6, wear=0, angle=70), (0, 1, 0))]


def coat_row_a():
    return coat_row('coat_row_a', 3203, ((-1.62, 0.21, 1.28, CHARCOAL, 0.10, 0.7), (-1.20, 0.22, 1.42, INDIGO, 0.30, 0.4), (-0.80, 0.20, 1.16, GREEN, 0.25, 0.5), (-0.36, 0.23, 1.46, CHARCOAL, 0.0, 0.9), (0.06, 0.21, 1.30, INDIGO, 0.22, 0.7), (0.48, 0.22, 1.24, 0, 0.45, 0.4), (0.90, 0.22, 1.44, CHARCOAL, 0.12, 0.5), (1.30, 0.20, 1.18, INDIGO, 0.36, 0.5), (1.66, 0.20, 1.36, PLUM, 0.38, 0.4)))


def coat_row_b():
    """The small ones' side, and one that is red inside."""
    return coat_row('coat_row_b', 3209, ((-1.64, 0.19, 1.10, INDIGO, 0.25, 0.6), (-1.24, 0.21, 1.36, CHARCOAL, 0.08, 0.7), (-0.84, 0.19, 1.05, MUSTARD, 0.52, 0.3), (-0.44, 0.21, 1.40, INDIGO, 0.30, 0.4), (-0.02, 0.23, 1.44, CHARCOAL, 0.05, 0.8), (0.42, 0.19, 1.12, MADDER, 0.42, 0.5), (0.84, 0.22, 1.38, GREEN, 0.32, 0.4), (1.26, 0.20, 1.20, CHARCOAL, 0.15, 0.6), (1.66, 0.20, 1.34, INDIGO, 0.2, 0.6)))


def pegs():
    """On a wall: ten pegs under ten cards, 3.6 m. Nine are worn smooth, and a thing or two was left. The tenth has a coat."""
    r = rng_of(3217)
    p = Piece('pegs', wall=True, ao_reach=0.4)
    p.add(brown(3.6, 0.16, 0.03, r, bevel=0.010, drop=('-z',), tint=0.6), m=xf((0, 1.52, 0.055)))
    X = np.linspace(-1.62, 1.62, 10)
    for i, x in enumerate(X):
        last = i == 9
        p.add(tube([(x, 1.50, 0.06), (x, 1.51, 0.14), (x, 1.555, 0.17)], [0.016, 0.013, 0.020], 5, 'wood', tint=0.2 if last else 1.0, soot=0.5 if last else 0.0))
        p.add(slab_cut(rect(-0.10, -0.045, 0.10, 0.045), 0, 0.006, 'cloth_bone', bevel=0.0, back=False, half=1, dye=LINEN, tint=0.8).moved(xf((x, 1.70, 0.045), rz=r.uniform(-4, 4))))
        p.add(strip((x - 0.06, 1.70, 0.064), (x + 0.05 - 0.02 * (i % 3), 1.70, 0.064), 0.020, dye=CHARCOAL, soot=0.2))
    coat(p, r, X[9], 0.17, 0.92, 0.08, INDIGO, 5, tint=0.9, top=1.50)
    p.add(cloth((0.24, 0.28, 0.09), r, bevel=0.03, dye=0, soot=0.4, tint=0.3), m=xf((X[2], 1.26, 0.12)))
    p.add(tube([(X[2] - 0.08, 1.38, 0.11), (X[2], 1.52, 0.13), (X[2] + 0.08, 1.38, 0.11)], 0.012, 4, 'wood', caps=False, soot=0.4))
    p.add(tube([(X[5] - 0.03, 1.10, 0.10), (X[5], 1.52, 0.14), (X[5] + 0.04, 1.02, 0.11)], 0.035, 5, 'cloth_bone', dye=MUSTARD, tint=0.6, wear=0, soot=0.15))
    return p


def mitten(dye, s=1.0):
    out = [cloth((0.095, 0.15, 0.035), rng_of(9), bevel=0.016, jitter=0.0, dye=dye, tint=0.8).moved(xf((0, -0.13, 0))), cloth((0.075, 0.05, 0.03), rng_of(8), bevel=0.0, jitter=0.0, dye=LINEN, tint=0.6, soot=0.1).moved(xf((0, -0.035, 0))),
           cloth((0.035, 0.075, 0.03), rng_of(7), bevel=0.01, jitter=0.0, dye=dye, tint=0.7).moved(xf((0.058, -0.105, 0), rz=-24))]
    return [q.moved(xf(s=s)) for q in out]


def mitten_line():
    """A line between two posts, 3.4 m: pairs, and at the end a red one by itself."""
    r = rng_of(3221)
    p = Piece('mitten_line', ao_reach=0.4)
    for x in (-1.7, 1.7):
        p.add(pile(1.62, 0.04, 0.034, 0, 5), m=xf((x, 0, 0), rz=np.sign(x) * -2.5))
        p.add(brown(0.42, 0.06, 0.07, r, bevel=0.0), m=xf((x, 0.03, 0), ry=90))
    line = lambda x: 1.56 - 0.16 * (1 - (x / 1.7) ** 2)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-1.7, 1.7, 9)], 0.010, 3))
    for i, d in enumerate((INDIGO, 0, GREEN, CHARCOAL, MUSTARD, INDIGO, PLUM)):
        for s in (-1, 1):
            x = -1.40 + i * 0.38 + s * 0.065
            p.add(mitten(d, 1.15), m=xf((x, line(x), 0.01 * s), ry=r.uniform(-25, 25) + (180 if s < 0 else 0), rz=r.uniform(-7, 7)))
    x = 1.36
    p.add(mitten(MADDER, 1.3), m=xf((x, line(x), 0), rz=5))
    return p


def towel_line():
    r = rng_of(3229)
    p = Piece('towel_line', ground=True, ao_reach=0.5)
    for x in (-2.1, 2.1):
        p.add(pile(2.0, 0.055, 0.045, 0, 5), m=xf((x, 0, 0), rz=np.sign(x) * -3))
    line = lambda x: 1.90 - 0.2 * (1 - (x / 2.1) ** 2)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-2.1, 2.1, 9)], 0.012, 3))
    for x, w, l in ((-1.5, 0.52, 0.95), (-0.8, 0.55, 1.10), (-0.05, 0.55, 0.92), (0.7, 0.5, 1.12), (1.45, 0.55, 1.0)):
        fn = lambda s, t, x=x, w=w, l=l: (x + (s - 0.5) * w * (1 - 0.06 * t), line(x + (s - 0.5) * w) - 0.01 - l * t, 0.05 * t * math.sin(5 * s + 3 * x) + 0.08 * t * t)
        p.add(sheet(fn, 4, 4, (0, 0, 1), two=True, dye=LINEN, tint=0.7, soot=lambda v: 0.10 + 0.35 * (np.abs(v[:, 1] - 1.0) < 0.06)))
    return p


def school_cap():
    p = Piece('school_cap', ao_reach=0.15)
    return p.add(cap_parts(INDIGO, 0.9), lathe([(0.018, 0.118), (0.014, 0.133), (0.0, 0.136)], 6, 'cloth_bone', dye=MADDER, tint=0.9, wear=0))


def slate_pile():
    r = rng_of(3251)
    p = Piece('slate_pile', ao_reach=0.2)
    for k in range(6):
        m = xf((r.uniform(-0.015, 0.015), 0.012 + k * 0.024, r.uniform(-0.015, 0.015)), ry=r.uniform(-9, 9))
        p.add(brown(0.34, 0.020, 0.25, r, bevel=0.0, tint=r.random(), soot=0.1), m=m)
    p.add(orient(quad((-0.14, 0.022, 0.095), (0.14, 0.022, 0.095), (0.14, 0.022, -0.095), (-0.14, 0.022, -0.095), 'slate', tint=0.4), (0, 1, 0)), m=m)
    for i, d in enumerate((2, 7)):
        for path in DIGITS[d]:
            p.add(strokes([(-0.08 + i * 0.09 + u * 0.07, 0.05 - v * 0.07) for u, v in path], 0.010, lambda a, b: (a, 0.036, b), face=(0, 1, 0)), m=m)
    return p


def dinner():
    """Bread in a cloth, and an apple: a dinner that was forgotten at home and brought after."""
    r = rng_of(3253)
    p = Piece('dinner', ao_reach=0.2)
    p.add(cloth((0.24, 0.13, 0.20), r, bevel=0.045, jitter=0.12, dye=INDIGO, tint=0.8, drop=('-y',)), m=xf((0, 0.06, 0)))
    for a in (30, 140, 260):
        p.add(cloth((0.035, 0.11, 0.05), r, bevel=0.0, jitter=0.2, dye=INDIGO, tint=1.0), m=xf((0, 0.12, 0), ry=a, rx=38))
    return p.add(lathe([(0.0, 0.0), (0.03, 0.008), (0.042, 0.035), (0.032, 0.065), (0.0, 0.06)], 7, 'cloth_bone', dye=MADDER, tint=0.9, wear=0, angle=80).moved(xf((0.19, 0, 0.05))))


def dog_dish():
    p = Piece('dog_dish', ao_reach=0.2)
    p.add(lathe([(0.17, 0.0), (0.21, 0.09), (0.19, 0.095), (0.15, 0.03)], 10, 'cloth_bone', half=1, dye=LINEN, tint=0.7, angle=35, wear=0), lathe([(0.175, 0.065), (0.0, 0.066)], 10, 'iron', soot=0.3, wear=0, tint=0.9))
    return p


def rest_mat():
    """A straw tick and a folded blanket, 1.3 m."""
    r = rng_of(3257)
    p = Piece('rest_mat', ao_reach=0.3)
    fn = lambda s, t: ((s - 0.5) * 1.35, 0.02 + 0.11 * (math.sin(PI * s) * math.sin(PI * t)) ** 0.35 if 0.001 < s < 0.999 and 0.001 < t < 0.999 else 0.0, (t - 0.5) * 0.62)
    p.add(sheet(fn, 8, 5, (0, 1, 0), dye=0, tint=0.7, soot=0.12))
    p.add(cloth((0.42, 0.09, 0.58), r, bevel=0.03, dye=PLUM, tint=0.7, soot=0.12), m=xf((0.40, 0.15, 0), ry=4))
    return p.add(cloth((0.24, 0.09, 0.42), r, bevel=0.035, pale=True, dye=LINEN, tint=0.8), m=xf((-0.50, 0.15, 0), ry=-5))


def teacher_chair():
    r = rng_of(3259)
    p = Piece('teacher_chair', ao_reach=0.4)
    for s in (-1, 1):
        p.add(tube([(s * 0.21, 0, 0.19), (s * 0.20, 0.46, 0.18)], 0.021, 5, 'wood'), tube([(s * 0.20, 0, -0.20), (s * 0.19, 0.46, -0.18), (s * 0.20, 1.02, -0.27)], 0.021, 5, 'wood'))
        p.add(tube([(s * 0.205, 0.2, -0.19), (s * 0.205, 0.2, 0.18)], 0.012, 4, 'wood', caps=False))
    p.add(brown(0.48, 0.045, 0.44, r, bevel=0.014, tint=0.8), m=xf((0, 0.47, 0)))
    for y, z in ((0.72, -0.215), (0.96, -0.26)):
        p.add(brown(0.42, 0.10, 0.022, r, bevel=0.0), m=xf((0, y, z)))
    # her cardigan
    for s, l in ((1, 0.34), (-1, 0.50)):
        fn = lambda a, t, s=s, l=l: (-0.23 + 0.46 * a + 0.02 * math.sin(4 * a + 3 * t), 1.05 - l * t - 0.08 * abs(a - 0.5) * t, -0.275 + s * (0.035 + 0.05 * t + 0.015 * math.sin(9 * a)))
        p.add(sheet(fn, 6, 3, (0, 0.1, s), dye=CHARCOAL, tint=1.0, soot=0.0, half=1))
    return p.add(sheet(lambda a, t: (-0.23 + 0.46 * a, 1.05 + 0.012 * math.sin(PI * t), -0.31 + 0.07 * t), 6, 1, (0, 1, 0), dye=CHARCOAL, tint=1.0, half=1))


def boot_shelf():
    r = rng_of(3271)
    p = Piece('boot_shelf', ao_reach=0.4)
    for y in (0.14, 0.50):
        p.add(brown(1.6, 0.04, 0.3, r, bevel=0.01), m=xf((0, y, 0)))
    for x in (-0.78, 0.78):
        p.add(upright(0.82, 0.05, 0.3, r, bevel=0.0, drop=('-x',)), m=xf((x, 0, -0.01)))
    for x, y in ((-0.55, 0.52), (-0.08, 0.52), (0.44, 0.52), (-0.38, 0.16), (0.16, 0.16)):
        for s in (-1, 1):
            boot(p, r, xf((x + s * 0.07, y, 0.0), ry=r.uniform(-12, 12), s=0.68), soot=0.5)
    return p


# out of doors ----------------------------------------------------------------------------------------------------

def pump():
    """An iron pump, a handle worn bright, and a stone trough with ice-coloured water in it. Front to +z."""
    r = rng_of(3299)
    p = Piece('pump', ao_reach=0.6)
    p.add(lathe([(0.20, 0.0), (0.21, 0.05), (0.125, 0.10), (0.11, 0.60), (0.125, 0.62), (0.105, 0.66), (0.105, 1.22), (0.145, 1.26), (0.145, 1.32), (0.09, 1.38), (0.04, 1.46), (0.055, 1.50), (0.0, 1.55)], 10, 'iron', dye=GREEN, tint=0.7, angle=35), m=xf((0, 0, -0.32)))
    p.add(tube([(0, 1.02, -0.24), (0, 1.04, -0.02), (0, 0.98, 0.06), (0, 0.90, 0.07)], [0.05, 0.045, 0.045, 0.05], 7, 'iron', dye=GREEN, tint=0.7))
    p.add(tube([(0.10, 1.20, -0.32), (0.26, 1.34, -0.32), (0.38, 1.18, -0.30), (0.46, 0.72, -0.28), (0.52, 0.62, -0.27)], [0.024, 0.022, 0.018, 0.018, 0.026], 5, 'iron', tint=1.0, wear=1))
    m = xf((0, 0, 0.18))
    for z in (-0.26, 0.26):
        p.add(stone((1.24, 0.44, 0.11), r, bevel=0.025, chips=1, drop=('-y',), layer='sett', tint=0.8), m=m @ xf((0, 0.22, z)))
    for x in (-0.57, 0.57):
        p.add(stone((0.11, 0.43, 0.42), r, bevel=0.02, chips=0, drop=('-y', '-z', '+z'), layer='sett', tint=0.7), m=m @ xf((x, 0.215, 0)))
    p.add(orient(quad((-0.52, 0.36, 0.21), (0.52, 0.36, 0.21), (0.52, 0.36, -0.21), (-0.52, 0.36, -0.21), 'slate', soot=0.1, tint=0.9, wear=0), (0, 1, 0)), m=m)
    p.add(tube([(0.38, 1.02, -0.33 + 0.10), (0.36, 1.0, -0.2)], 0.01, 3, 'iron'), lathe([(0.04, 0), (0.05, 0.08), (0.04, 0.08), (0.0, 0.02)], 7, 'iron', tint=1.0).moved(xf((0.35, 0.45, 0.42))))
    return p


def bell_post():
    """The red post with the bell on it. The rope comes down to where the smallest could reach."""
    r = rng_of(3301)
    p = Piece('bell_post', ao_reach=0.5)
    red = dict(dye=MADDER, tint=0.9, wear=0.35)
    p.add(lathe([(0.17, 0.0), (0.17, 0.10), (0.115, 0.16), (0.10, 1.3), (0.092, 2.42), (0.12, 2.45), (0.12, 2.50), (0.0, 2.60)], 8, 'cloth_bone', angle=40, soot=lambda v: np.clip(0.35 - v[:, 1] * 0.6, 0, 0.35), **red))
    p.add(stone((0.72, 0.10, 0.10), r, bevel=0.014, chips=0, layer='cloth_bone', **red).moved(xf((0.30, 2.28, 0))), tube([(0.06, 1.90, 0), (0.46, 2.24, 0)], 0.026, 4, 'iron'))
    bell = [(0.20, 0.0), (0.21, 0.025), (0.155, 0.12), (0.125, 0.28), (0.08, 0.37), (0.0, 0.40)]
    p.add(lathe(bell, 11, 'iron', angle=50, dye=MUSTARD, tint=1.0, wear=1).moved(xf((0.50, 1.80, 0))), lathe([(0.185, 0.01), (0.0, 0.2)], 11, 'iron', flip=True, soot=0.9).moved(xf((0.50, 1.80, 0))))
    p.add(rope([(0.50, 1.95, 0), (0.51, 1.55, 0.03), (0.49, 1.15, 0.05), (0.50, 0.92, 0.05)], 0.017, 5), lathe([(0.018, 0.0), (0.045, 0.03), (0.04, 0.10), (0.018, 0.13)], 7, 'cloth_bone', dye=MADDER, tint=1.0, wear=0).moved(xf((0.50, 0.80, 0.05))))
    p.add(slab_cut(rect(-0.21, -0.15, 0.21, 0.15), 0, 0.02, 'lime', bevel=0.004, tint=1.0).moved(xf((0, 1.32, 0.105), rz=-2)))
    for y, l in ((0.07, 0.30), (0.0, 0.24), (-0.07, 0.28)):
        p.add(strip((-l / 2, 1.32 + y, 0.140), (l / 2, 1.32 + y, 0.140), 0.026, dye=CHARCOAL, soot=0.3))
    return p


def landing_stage():
    """Boards on piles, 3 m by 5, out over the river; its near edge at z = 0, going away to -z."""
    r = rng_of(3307)
    p = Piece('landing_stage', ground=False, ao_reach=0.5)
    for i in range(14):
        z = -0.18 - i * 0.355
        p.add(brown(3.0 + r.uniform(-0.08, 0.10), 0.06, 0.33, r, bevel=0.010, tint=0.3 + 0.6 * r.random(), soot=0.1 + 0.15 * r.random(), drop=('-y',)), m=xf((r.uniform(-0.03, 0.03), -0.03, z), ry=r.uniform(-0.5, 0.5)))
    for x in (-1.45, 1.45):
        p.add(brown(5.0, 0.16, 0.12, r, bevel=0.0, soot=0.4), m=xf((x, -0.15, -2.5), ry=90))
        for z in (-0.4, -2.5, -4.7):
            p.add(pile(0.10 if z > -1 else 0.75, 0.12, 0.105, -1.4, 7), m=xf((x * 1.06, 0, z)))
    return p.add(coil(1.0, 0.0, -3.9, 0.22, r, 3), tube([(-1.54, 0.55, -4.7), (-1.0, 0.18, -5.3), (-0.6, -0.4, -5.9)], 0.018, 4, 'cloth_bone', dye=MUSTARD, caps=False, wear=0, soot=0.35))


def ferry_boat():
    """Sim Tallis's boat, 5 m, room for ten on the thwarts, the oars shipped. The waterline is at 0."""
    r = rng_of(3313)
    p = Piece('ferry_boat', ground=False, ao_reach=0.5)
    st = []
    for x, b, k, top in ((-2.35, 0.50, -0.02, 0.46), (-1.7, 0.72, -0.12, 0.40), (-0.6, 0.86, -0.16, 0.36), (0.6, 0.86, -0.16, 0.37), (1.6, 0.66, -0.12, 0.44), (2.25, 0.34, 0.0, 0.54), (2.6, 0.04, 0.18, 0.64)):
        st.append((x, [(0.0, k), (b * 0.62, k + 0.04), (b * 0.90, k + (top - k) * 0.50), (b, top)]))
    p.add(shellhull(st, 'lime', angle=35, tint=0.5))
    for q in p.parts:
        if q.layer == 'wet':
            q.layer = 'wood'
    p.add(tube([(x, sec[3][1] + 0.012, sec[3][0]) for x, sec in st], 0.028, 4, 'cloth_bone', dye=MADDER, wear=0, caps=False), tube([(x, sec[3][1] + 0.012, -sec[3][0]) for x, sec in st], 0.028, 4, 'cloth_bone', dye=MADDER, wear=0, caps=False))
    p.add(orient(quad((-2.35, -0.02, 0.45), (-2.35, -0.02, -0.45), (-2.35, 0.47, -0.52), (-2.35, 0.47, 0.52), 'lime', tint=0.3), (-1, 0, 0)))
    for x, b in ((-1.95, 0.62), (-1.0, 0.80), (-0.05, 0.84), (0.95, 0.78), (1.75, 0.58)):
        p.add(brown(0.24, 0.04, b * 2, r, bevel=0.008, tint=0.9, soot=0.05), m=xf((x, 0.24, 0)))
    for s in (-1, 1):
        p.add(tube([(-1.9, 0.44, s * 0.45), (1.6, 0.40, s * 0.30)], 0.024, 5, 'wood', tint=0.8), slab_cut([(-0.03, 0), (0.03, 0), (0.075, 0.2), (0.07, 0.62), (-0.07, 0.62), (-0.075, 0.2)], -0.01, 0.01, 'wood', bevel=0.0, tint=1.0).moved(xf((-1.85, 0.44, s * 0.45), rz=90, rx=0)))
    p.add(cloth((0.42, 0.12, 0.36), r, bevel=0.05, dye=CHARCOAL, soot=0.1, tint=0.6), m=xf((0.95, 0.31, 0.1), ry=20))
    return p.add(coil(2.0, 0.22, 0, 0.13, r, 3))


def lamp_post():
    """The landing lamp: 3.4 m of white post, a cage as big as a head, and a crank to turn it by."""
    r = rng_of(3319)
    p = Piece('lamp_post', ao_reach=0.6)
    p.add(lathe([(0.62, 0.0), (0.64, 0.06), (0.60, 0.13), (0.42, 0.14), (0.43, 0.24), (0.38, 0.27), (0.0, 0.28)], 12, 'sett', angle=30, tint=0.8))
    p.add(lathe([(0.15, 0.27), (0.125, 0.5), (0.10, 2.55), (0.17, 2.62), (0.17, 2.70), (0.0, 2.71)], 8, 'lime', uvrot=90, angle=40, tint=0.9, soot=lambda v: np.clip(0.4 - v[:, 1] * 0.45, 0, 0.35)))
    for y in (0.95, 1.12):
        p.add(lathe([(0.121, y), (0.128, y + 0.005), (0.126, y + 0.10), (0.118, y + 0.105)], 8, 'cloth_bone', dye=MADDER, tint=0.9, wear=0, angle=30))
    for a in range(4):
        p.add(tube([(0, 2.32, 0.09), (0, 2.60, 0.30)], 0.018, 4, 'iron', caps=False), m=xf(ry=a * 90 + 45))
    p.add(lathe([(0.0, 2.68), (0.34, 2.69), (0.35, 2.75), (0.27, 2.77)], 8, 'iron', angle=30))
    for k in range(8):
        a = k * PI / 4
        p.add(tube([(math.sin(a) * 0.29, 2.74, math.cos(a) * 0.29), (math.sin(a) * 0.32, 3.30, math.cos(a) * 0.32)], 0.014, 4, 'iron', caps=False))
    p.add(lathe([(0.36, 3.28), (0.38, 3.31), (0.20, 3.50), (0.10, 3.54), (0.10, 3.62), (0.13, 3.64), (0.0, 3.74)], 8, 'iron', angle=30))
    p.add(lathe([(0.10, 2.76), (0.095, 2.90), (0.0, 2.905)], 9, 'wax', tint=0.8, emit=0.5), lathe([(0.16, 2.90), (0.24, 2.95), (0.27, 3.12), (0.22, 3.26)], 7, 'iron', dye=MUSTARD, tint=1.0, arc=150, start=105, angle=60, emit=0.25))
    p.add(tube([(0.10, 1.65, 0), (0.24, 1.65, 0), (0.24, 1.46, 0), (0.36, 1.46, 0)], [0.018, 0.018, 0.018, 0.026], 5, 'iron', tint=0.9))
    p.flame(0, 2.98, 0)
    return p


def rushes():
    r = rng_of(3323)
    p = Piece('rushes', ground=False, ao_reach=0.4, ao_power=0.6)
    for i in range(17):
        a, d = r.uniform(0, 2 * PI), 0.34 * math.sqrt(r.random())
        x, z, h, l = math.sin(a) * d, math.cos(a) * d, r.uniform(0.8, 1.75), r.uniform(0.05, 0.35)
        b = r.uniform(0, 2 * PI)
        q = A([(x, -0.35, z), (x + math.sin(b) * l * 0.3, h * 0.55, z + math.cos(b) * l * 0.3), (x + math.sin(b) * l, h, z + math.cos(b) * l)])
        p.add(leafstrip(q, 0.038, 0.012, r, dye=MUSTARD if r.random() < 0.6 else GREEN, soot=0.25, two=False, tint=r.random(), half=1))
        if i % 5 == 0:
            p.add(tube([q[2] - (0, 0.05, 0), q[2] + (0.01, 0.16, 0)], 0.022, 5, 'wood', soot=0.45, wear=0))
    return p


def house(p, x, z, w, h, r, ry=0, chimney=True):
    m = xf((x, 0.25, z), ry=ry)
    d = 2.6
    p.add(stone((w, h, d), r, bevel=0.0, chips=0, drop=('-y', '+y'), layer='tarred', soot=0.35), m=m @ xf((0, h / 2, 0)))
    e, t = 0.18, h + 1.15
    for s in (-1, 1):
        p.add(orient(quad((-w / 2 - e, h - 0.08, s * (d / 2 + e)), (w / 2 + e, h - 0.08, s * (d / 2 + e)), (w / 2 + e, t, 0), (-w / 2 - e, t, 0), 'slate', tint=0.4), (0, 0.8, s)), m=m)
        p.add(orient(Part([(s * w / 2, h, d / 2), (s * w / 2, h, -d / 2), (s * w / 2, t - 0.05, 0)], [(0, 1, 2)], 'tarred', soot=0.35), (s, 0, 0)), m=m)
    if chimney:
        p.add(stone((0.42, 1.1, 0.42), r, bevel=0.0, chips=0, drop=('-y',), layer='sett', soot=0.4), m=m @ xf((w * 0.28, t + 0.15, 0)))


HOUSES = ((-9.4, -1.8, 3.0, 1.9, 8), (-5.6, -2.6, 3.6, 2.2, -4), (-1.6, -1.7, 2.8, 1.8, 6), (2.2, -2.9, 4.2, 2.3, 0), (6.6, -2.0, 3.0, 1.9, -7), (10.4, -1.2, 2.2, 1.6, 10))


def bank(name, seed, half, houses, trees, stair=None):
    r = rng_of(seed)
    p = Piece(name, ground=False, ao_reach=0.8)
    n, m = int(round(half * 1.08)), 7 if half > 9 else 5
    # It widens as it goes back, and goes on past the edge of the picture.
    zs, ys, wide = (1.6, 0.9, -1.2, -4.6, -9.0, -15.0, -24.0), (-0.25, 0.22, 0.32, 1.1, 1.5, 2.6, 3.4), (1.06, 1.08, 1.18, 1.35, 1.6, 1.9, 2.2)
    v = []
    for j in range(m):
        for i in range(n + 1):
            x = -half + 2 * half * i / n
            edge = min(1, (half - abs(x)) / 3.0)
            v.append((x * wide[j] + r.uniform(-0.7, 0.7), -0.25 + (ys[j] + 0.25) * edge + (r.uniform(-0.10, 0.16) if 0 < j else 0) * edge, zs[j] + r.uniform(-0.3, 0.3) * edge))
    f = [t for j in range(m - 1) for i in range(n) for a in [j * (n + 1) + i] for t in ((a, a + 1, a + n + 2), (a, a + n + 2, a + n + 1))]
    p.add(orient(Part(v, f, 'sett', soot=lambda v: np.clip(0.62 - v[:, 2] * 0.02, 0.6, 1.0), tint=0.1, wear=0, angle=80, uvscale=0.6), (0, 1, 0)))
    for x, z, w, h, ry in houses:
        house(p, x, z, w, h, r, ry)
    for x, z, s in trees:
        p.add(lathe([(0.10, 0.0), (0.08, 1.0), (0.75, 1.3), (0.95, 2.0), (0.6, 2.9), (0.0, 3.3)], 7, 'cloth_bone', dye=CHARCOAL, soot=0.72, tint=0.1, wear=0, angle=60, wobble=lambda a, y: 1 + 0.14 * np.sin(3 * a + 4 * y)), m=xf((x, 0.3, z), s=s))
    for k in range(4 if stair else 0):
        p.add(stone((1.3, 0.16, 0.32), r, bevel=0.0, chips=0, drop=('-y', '-z'), layer='sett'), m=xf((stair, -0.12 + k * 0.13, 1.7 - k * 0.3)))
    return p


def far_bank():
    """The other side, 26 m of it: a dark slope, six roofs, the mill stair, and nobody has lit anything yet. Seen from +z. The waterline is at 0."""
    return bank('far_bank', 3331, 13, HOUSES, ((-11.6, -0.6, 1.0), (-7.6, -4.6, 1.3), (-3.6, -4.8, 1.1), (4.9, -4.9, 1.4), (8.6, -4.2, 1.2), (12.0, -3.0, 1.0)), 8.5)


def far_bank_b():
    """Sixteen metres of it and not so deep, for where there is less room."""
    return bank('far_bank_b', 3333, 8.0, ((-3.9, -1.9, 3.0, 1.9, 7), (0.4, -2.7, 3.2, 2.1, -5), (4.3, -2.0, 2.4, 1.7, 9)), ((-6.4, -2.8, 0.9), (-1.6, -5.4, 1.3), (6.5, -2.4, 1.0), (2.6, -5.6, 1.1)))


def far_window():
    """One window on the other side, somebody home. Put before a wall of the far bank's; the game lights them (engine/dungeon.ts)."""
    p = Piece('far_window', ground=False, ao_reach=0.05)
    p.add(orient(quad((-0.26, -0.34, 0), (0.26, -0.34, 0), (0.26, 0.34, 0), (-0.26, 0.34, 0), 'cloth_bone', half=1, dye=MUSTARD, emit=2.6, wear=0), (0, 0, 1)))
    for a, b, w in (((0, -0.34, 0.01), (0, 0.34, 0.01), 0.045), ((-0.26, 0.05, 0.01), (0.26, 0.05, 0.01), 0.04)):
        p.add(strip(a, b, w, dye=CHARCOAL, soot=0.8))
    return p


# light -----------------------------------------------------------------------------------------------------------

def deck_lantern():
    """A lantern on an iron stand, as high as a teacher."""
    r = rng_of(3343)
    p = Piece('deck_lantern', ground=False, ao_reach=0.5)
    for a in (0, 120, 240):
        p.add(tube([(0, 0.34, 0), (0, 0.10, 0.16), (0, 0.015, 0.25)], [0.018, 0.018, 0.022], 4, 'iron'), m=xf(ry=a))
    p.add(tube([(0, 0.28, 0), (0, 1.95, 0), (0.06, 2.10, 0), (0.22, 2.14, 0), (0.34, 2.05, 0), (0.34, 1.98, 0)], [0.022, 0.019, 0.018, 0.017, 0.015, 0.012], 5, 'iron'))
    lantern(p, 0.34, 1.53, 0, 1.15, hang=0.32)
    return p


def hook_lamp():
    r = rng_of(3347)
    p = Piece('hook_lamp', ground=False, ao_reach=0.4)
    p.add(upright(0.42, 0.13, 0.04, r, bevel=0.008, drop=('-z',)), m=xf((0, 2.1, 0.055)))
    p.add(tube([(0, 2.42, 0.07), (0, 2.48, 0.24), (0, 2.44, 0.42), (0, 2.34, 0.47)], [0.020, 0.018, 0.016, 0.012], 4, 'iron'), tube([(0, 2.16, 0.07), (0, 2.28, 0.20), (0, 2.45, 0.32)], 0.012, 4, 'iron', caps=False))
    lantern(p, 0, 1.92, 0.47, 1.15, hang=0.30)
    return p


SCHOOL = [board_a, board_b, sett_a, sett_b, stage_a, stage_b, stage_new, kerb_board, hopscotch, lime_wall_a, lime_wall_b, window_wall, shed_wall, low_wall, quay_rail, corner_post, stub_post, doorway, school_gate,
          form_desk, low_bench, high_desk, blackboard, globe, stove, coat_row_a, coat_row_b, pegs, mitten_line, towel_line, school_cap, slate_pile, dinner, dog_dish, rest_mat, teacher_chair, boot_shelf,
          pump, bell_post, landing_stage, ferry_boat, lamp_post, rushes, far_bank, far_bank_b, far_window, deck_lantern, hook_lamp]
SCHOOL_LIMIT = dict(board_a=170, board_b=180, sett_a=160, sett_b=160, stage_a=120, stage_b=120, stage_new=140, kerb_board=60, hopscotch=260, lime_wall_a=360, lime_wall_b=560, window_wall=560, shed_wall=260, low_wall=260, quay_rail=300,
                    corner_post=200, stub_post=120, doorway=500, school_gate=700, form_desk=760, low_bench=240, high_desk=600, blackboard=1000, globe=2000, stove=1600, coat_row_a=3700, coat_row_b=3700, pegs=800, mitten_line=1700, towel_line=460,
                    school_cap=140, slate_pile=260, dinner=300, dog_dish=100, rest_mat=260, teacher_chair=460, boot_shelf=760, pump=520, bell_post=420, landing_stage=1000, ferry_boat=760, lamp_post=700, rushes=200, far_bank=760, far_bank_b=440, far_window=20, deck_lantern=360, hook_lamp=300)

from kit_yard import YARD_LIMIT, yard as stands  # noqa: E402
SCHOOL += stands('school')
SCHOOL_LIMIT.update(YARD_LIMIT)
