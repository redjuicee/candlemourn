"""The Weir: river walls, tarred boards, decking, a street of cottages, nets, eels, and the great wheel.

Built and packed by kit.py --weir into kit_weir.glb. Wall pieces keep the abbey's grid (2 m long, 0.5 m deep, face towards +z,
origin at the foot of the face). Low pieces also have an outside, down to the river 0.75 m below, because the camera sees it."""
import math

import numpy as np
from kit_house import CHARCOAL, GREEN, LINEN, MUSTARD, boot, cloth, plaster, sheet
from kit_props import wood
from kit_stone import courses, orient, quad, rect, remap, strip
from layout import SLABS
from mesh import A, PI, Part, Piece, lathe, panel_stone, rng_of, slab_cut, stone, tube, xf

DEEP = -1.05


def mossy(parts):
    """The abbey's masonry with the river at it."""
    for p in parts if isinstance(parts, list) else [parts]:
        p.layer = 'moss'
    return parts


def wet(l, h, w, r, **kw):
    kw.setdefault('layer', 'wet')
    return wood(l, h, w, r, **kw)


def upright(h, w, d, r, drop=(), **kw):
    """An upright timber, foot at the origin, grain along it. `drop` is in the timber's own lying axes: +x is its top."""
    return wet(h, w, d, r, drop=drop, **kw).moved(xf((0, h / 2, 0), rz=90))


def pile(h, r0, r1, foot=0.0, sides=7, layer='wet', start=0.0, top=True, **kw):
    pr = [(r0, foot), (r0 * 0.98, foot + (h - foot) * 0.5), (r1, h - 0.05), (r1 * 0.82, h)] + ([(0.0, h + 0.012)] if top else [])
    return lathe(pr, sides, layer, start=start, uvrot=90, angle=50, **kw)


def rope(path, rad=0.018, sides=4, **kw):
    kw.setdefault('soot', 0.35)
    return tube(path, rad, sides, 'cloth_bone', caps=False, dye=MUSTARD, wear=0, tint=0.3, **kw)


def coil(x, y, z, rad, r, turns=3):
    return [rope([(x + math.sin(a) * rad, y + 0.032 * k + 0.004 * a, z + math.cos(a) * rad) for a in np.linspace(0, 2 * PI, 9)], 0.02, 3) for k in range(turns)]


# floors ----------------------------------------------------------------------------------------------------------

def boards(r, zs, cut, y=0.0, gone=(), layer='wet', wear=0.014):
    """Planks along x between the lines zs, each in two lengths that meet at cut[i]."""
    out = []
    for i, (z0, z1) in enumerate(zip(zs, zs[1:])):
        for k, (x0, x1) in enumerate(((-1, cut[i]), (cut[i], 1))):
            if (i, k) in gone:
                continue
            h, t = y - wear * r.random(), r.uniform(-0.004, 0.004)
            g, o = 0.012, r.random(2)
            a, b = x0 + (0.006 if k else 0), x1 - (0 if k else 0.006)
            v = [(a, h - 0.05, z0 + g * 0.4), (a, h + t, z0 + g), (a, h - t, z1 - g), (a, h - 0.05, z1 - g * 0.4), (b, h - 0.05, z0 + g * 0.4), (b, h + t, z0 + g), (b, h - t, z1 - g), (b, h - 0.05, z1 - g * 0.4)]
            out.append(orient(Part(v, [(0, 5, 4), (0, 1, 5), (1, 6, 5), (1, 2, 6), (2, 7, 6), (2, 3, 7)], layer, tint=r.random(), uvoff=(o[0], o[1]), angle=30), (0, 1, 0)))
    return out


def under(y=-0.07, soot=1.0):
    return quad((-1, y, 1), (1, y, 1), (1, y, -1), (-1, y, -1), 'mud', soot=soot, tint=0.0)


LINES = [-1.0, -0.71, -0.44, -0.14, 0.13, 0.42, 0.70, 1.0]


def deck_a():
    r = rng_of(1001)
    p = Piece('deck_a', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    return p.add(boards(r, LINES, (-0.35, 0.55, -0.7, 0.2, 0.75, -0.15, 0.4)), under())


def deck_b():
    """One plank has gone, and another was laid across the place."""
    r = rng_of(1003)
    p = Piece('deck_b', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    p.add(boards(r, LINES, (0.25, -0.5, 0.1, 0.6, -0.3, 0.45, -0.6), gone=((3, 0),), wear=0.022), under())
    p.add(wet(0.98, 0.035, 0.2, r, bevel=0.008, drop=('-y',), tint=0.95), m=xf((-0.28, 0.014, -0.02), ry=74))
    return p


def cobbles(name, seed, depth, mud=()):
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    for i, (x0, z0, x1, z1) in enumerate(SLABS):
        q = rect(x0 - 1, z0 - 1, x1 - 1, z1 - 1)
        if i in mud:
            continue
        p.add(panel_stone(q, r.uniform(-1, 0.35) * depth, -0.05, r, bevel=0.036, chip=0.0, nick=0.0, tilt=0.012, bulge=0.010, uvmap=remap((x0 - 1, z0 - 1, x1 - 1, z1 - 1), r), plane='xz', layer='moss'))
    return p, r


def cobble_a():
    return cobbles('cobble_a', 1009, 0.016)[0]


def bumpy(r, n, amp, y, layer='mud', **kw):
    """A tile of ground whose edges lie level, so that it meets any other."""
    v = []
    for j in range(n + 1):
        for i in range(n + 1):
            inner = 0 < i < n and 0 < j < n
            v.append((i * 2 / n - 1, y + (r.uniform(-1, 1) * amp if inner else 0), j * 2 / n - 1))
    f = []
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            f += [(a, a + n + 1, a + n + 2), (a, a + n + 2, a + 1)] if (i + j) % 2 else [(a, a + n + 1, a + 1), (a + 1, a + n + 1, a + n + 2)]
    return orient(Part(v, f, layer, angle=80, wear=0, **kw), (0, 1, 0))


def pebble(r, x, z, s, y=0.0, layer='moss'):
    k = stone((s, s * 0.55, s * r.uniform(0.6, 0.9)), r, bevel=s * 0.18, chips=0, jitter=0.2, drop=('-y',), layer=layer, uvoff=(r.random(), r.random()), angle=70)
    return k.moved(xf((x, y + s * 0.12, z), ry=r.uniform(0, 180)))


def cobble_b():
    """Three stones have sunk and the river has filled the place."""
    p, r = cobbles('cobble_b', 1013, 0.022, mud=(3, 7))
    return p.add(bumpy(r, 4, 0.012, -0.012, tint=0.5), pebble(r, 0.45, -0.1, 0.12), pebble(r, -0.62, 0.55, 0.15))


def shingle_a():
    r = rng_of(1019)
    p = Piece('shingle_a', ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    return p.add(bumpy(r, 6, 0.022, 0.0, tint=0.6), pebble(r, 0.5, 0.4, 0.13))


def shingle_b():
    r = rng_of(1021)
    p = Piece('shingle_b', ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    p.add(bumpy(r, 5, 0.026, 0.0, tint=0.4))
    for x, z, s in ((-0.6, -0.5, 0.24), (-0.36, -0.62, 0.14), (0.55, 0.6, 0.2), (0.1, 0.1, 0.12)):
        p.add(pebble(r, x, z, s))
    return p


def bed():
    """The river's floor over the paving: mud, and what sank in it."""
    r = rng_of(1031)
    p = Piece('bed', ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    p.add(bumpy(r, 5, 0.03, 0.005, tint=0.2, soot=0.25), pebble(r, 0.3, -0.45, 0.22), pebble(r, -0.55, 0.35, 0.16))
    return p.add(wet(0.9, 0.05, 0.09, r, bevel=0.0, drop=('-y',), soot=0.3), m=xf((-0.1, 0.02, 0.1), ry=33, rz=2))


def kerb_stone():
    r = rng_of(1033)
    p = Piece('kerb_stone', ground=False, tile='wall', ao_reach=0.4)
    for x0, x1 in ((-1, -0.42), (-0.42, 0.2), (0.2, 1)):
        b = stone((x1 - x0, 0.36, 0.32), r, bevel=0.035, chips=1, chipsize=0.08, drop=('-y', '-z'), layer='moss', uvoff=(r.random(), r.random()))
        b.v[:, 0] = np.clip(b.v[:, 0], -(x1 - x0) / 2 + 0.002, (x1 - x0) / 2 - 0.002)
        p.add(b, m=xf(((x0 + x1) / 2, -0.155 + r.uniform(-0.008, 0.01), -0.04)))
    return p


def kerb_timber():
    r = rng_of(1039)
    p = Piece('kerb_timber', ground=False, tile='wall', ao_reach=0.4)
    p.add(wet(2.0, 0.15, 0.2, r, bevel=0.02, chips=1, drop=('+x', '-x', '-y', '-z')), m=xf((0, -0.035, -0.02)))
    p.add(wet(2.0, 0.2, 0.05, r, bevel=0.0, drop=('+x', '-x', '-y', '-z'), soot=0.4), m=xf((0, -0.2, 0.03)))
    for x in (-0.55, 0.62):
        p.add(pile(0.13 + r.uniform(-0.03, 0.05), 0.095, 0.085, -0.3, 6), m=xf((x, 0, 0.11)))
    return p


# far walls -------------------------------------------------------------------------------------------------------

TIDE = lambda v: np.clip(0.55 - v[:, 1] * 0.55, 0, 0.55)


def tufts(r, spots):
    """Moss and grass hanging over an edge."""
    out = []
    for x, y, z, w, l in spots:
        for k in range(3):
            a = x + (k - 1) * w * 0.55
            v = [(a - w * 0.4, y, z - 0.03), (a + w * 0.4, y, z - 0.03), (a + w * 0.45, y + 0.01, z + 0.02), (a - w * 0.45, y + 0.01, z + 0.02), (a + r.uniform(-0.4, 0.4) * w, y - l * r.uniform(0.6, 1), z + 0.035)]
            out.append(orient(Part(v, [(0, 1, 2), (0, 2, 3), (3, 2, 4)], 'moss', tint=0.9, angle=70, wear=0), (0, 0.4, 1)))
    return out


def river_back(top):
    return [mossy(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, top, -0.5), (1, top, -0.5), 'rough', soot=0.5, tint=0.3))]


def coping(p, r, y=2.44):
    for x0, x1 in ((-1, -0.28), (-0.28, 0.4), (0.4, 1)):
        b = stone((x1 - x0, 0.2, 0.64), r, bevel=0.04, chips=1, chipsize=0.14, drop=('-y',), layer='moss', uvoff=(r.random(), r.random()))
        b.v[:, 0] = np.clip(b.v[:, 0], -(x1 - x0) / 2 + 0.002, (x1 - x0) / 2 - 0.002)
        p.add(b, m=xf(((x0 + x1) / 2, y + 0.1 + r.uniform(-0.012, 0.012), -0.2)))


def river_wall_a():
    r = rng_of(1049)
    p = Piece('river_wall_a', wall=False, tile='wall')
    p.add(mossy(courses(r, range(5), depth=0.03, chip=0.25, soot=TIDE)), river_back(2.44))
    coping(p, r)
    return p.add(tufts(r, [(-0.6, 2.46, 0.12, 0.22, 0.4), (0.35, 2.45, 0.12, 0.17, 0.26), (0.8, 1.46, 0.0, 0.14, 0.24)]))


def river_wall_b():
    """With a ring to tie up to, a fender, and the mouth of a drain that has not run for years."""
    r = rng_of(1051)
    p = Piece('river_wall_b', wall=False, tile='wall')
    hole = lambda x0, y0, x1, y1: y0 < 0.9 and x0 < 0.62 and x1 > -0.18 and y0 > 0.4
    p.add(mossy(courses(r, range(5), depth=0.03, chip=0.25, soot=TIDE, skip=hole)), river_back(2.44))
    coping(p, r)
    p.add(quad((-1, 0.4, -0.3), (1, 0.4, -0.3), (1, 1.05, -0.3), (-1, 1.05, -0.3), 'iron', soot=1.0, tint=0.0, wear=0))
    for x in (-0.05, 0.12, 0.29, 0.46):
        p.add(tube([(x, 0.44, -0.08), (x, 1.02, -0.08)], 0.02, 4, 'iron', caps=False))
    p.add(upright(2.3, 0.17, 0.15, r, drop=('-x', '-z'), bevel=0.02), m=xf((-0.72, 0, 0.07)))
    p.add(tube([(0.62 + 0.11 * math.sin(a), 1.5 + 0.11 * math.cos(a), 0.06) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.018, 4, 'iron', closed=True, up=A([0, 0, 1.0])))
    return p.add(tufts(r, [(0.2, 0.5, 0.0, 0.3, 0.42), (0.7, 2.46, 0.12, 0.2, 0.34)]))


def palings(p, r, gone=(), askew=()):
    n = 10
    w = 2.0 / n
    for i in range(n):
        if i in gone:
            continue
        h = 2.42 + r.uniform(-0.14, 0.14)
        x = -1 + (i + 0.5) * w
        b = w * 0.48
        pts = [(-b, 0.0), (b, 0.0), (b, h - 0.1), (r.uniform(-0.3, 0.3) * b, h), (-b, h - 0.12)]
        q = slab_cut(pts, -0.035, 0.0, 'tar', bevel=0.007, back=False, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=lambda v: np.clip(0.5 - v[:, 1], 0, 0.5) * 0.7)
        p.add(q, m=xf((x, 0, 0.02 + r.uniform(-0.012, 0.012)), rz=(r.uniform(-0.7, 0.7) if i not in askew else -9)))
    for y in (0.55, 1.95):
        p.add(wet(2.0, 0.13, 0.07, r, bevel=0.012, drop=('+x', '-x', '-z')), m=xf((0, y, 0.045)))
    p.add(quad((1, 0, -0.06), (-1, 0, -0.06), (-1, 2.25, -0.06), (1, 2.25, -0.06), 'tar', soot=0.6), quad((-1, 0, -0.05), (1, 0, -0.05), (1, 2.2, -0.05), (-1, 2.2, -0.05), 'tar', soot=1.0, tint=0, wear=0))


def paling_a():
    r = rng_of(1061)
    p = Piece('paling_a', tile='wall')
    palings(p, r)
    for y in (0.55, 1.95):                                      # clenched nails
        for x in (-0.7, 0.1, 0.9):
            p.add(stone((0.04, 0.04, 0.03), r, bevel=0, chips=0, drop=('-z',), layer='iron').moved(xf((x, y, 0.085))))
    return p


def paling_b():
    """A board out, one hanging by a nail, and a line of cork floats somebody hung up to dry."""
    r = rng_of(1063)
    p = Piece('paling_b', tile='wall')
    palings(p, r, gone=(3,), askew=(6,))
    pts = [(-0.95 + 1.9 * t, 1.86 - 0.42 * math.sin(PI * t), 0.11) for t in np.linspace(0, 1, 8)]
    p.add(rope(pts))
    for x, y, z in pts[1:-1]:
        p.add(lathe([(0.0, -0.05), (0.07, -0.035), (0.07, 0.035), (0.0, 0.05)], 7, 'wood', tint=0.95).moved(xf((x, y - 0.05, z + 0.02), rx=80, ry=r.uniform(-25, 25))))
    return p


def log_wall():
    """Logs for the winter, end on, between two stakes."""
    r = rng_of(1069)
    p = Piece('log_wall', tile='wall')
    p.add(quad((-1, 0, -0.16), (1, 0, -0.16), (1, 2.1, -0.16), (-1, 2.1, -0.16), 'tar', soot=1.0, tint=0, wear=0))
    y, row = 0.17, 0
    while y < 2.25:
        x = -0.86 + (row % 2) * 0.17
        while x < 0.9:
            q = 0.165 + r.uniform(-0.025, 0.012)
            s = 7
            z = 0.04 + r.uniform(-0.08, 0.08)
            a = np.arange(s) / s * 2 * PI + r.uniform(0, 1)
            rim = [(x + math.cos(b) * q * r.uniform(0.92, 1.04), y + math.sin(b) * q) for b in a]
            v = [(u, w, z) for u, w in rim] + [(u, w, z - 0.24) for u, w in rim] + [(x, y, z + 0.01)]
            p.add(Part(v, [(k, (k + 1) % s, 2 * s) for k in range(s)], 'wood', tint=r.uniform(0.6, 1), angle=30, uvoff=(r.random(), r.random()), wear=0.5))
            if row > 5:
                p.add(orient(Part(v, [t for k in range(s) if 0.05 < (a[k] + PI / s) % (2 * PI) < PI for t in ((k, k + s, (k + 1) % s + s), (k, (k + 1) % s + s, (k + 1) % s))], 'wet', tint=0.4), (0, 1, 0)))
            x += 0.345
        y += 0.30
        row += 1
    for x in (-0.97, 0.97):
        p.add(upright(2.45, 0.1, 0.1, r, drop=('-x',), bevel=0.012), m=xf((x, 0, 0.09)))
    return p.add(quad((1, 0, -0.45), (-1, 0, -0.45), (-1, 2.1, -0.45), (1, 2.1, -0.45), 'wet', soot=0.6))


def weatherboard(p, r, y0, y1, x0=-1.0, x1=1.0, n=None, slip=0.12):
    n = n or int(round((y1 - y0) / 0.24))
    h = (y1 - y0) / n
    for i in range(n):
        y = y0 + i * h
        a, b = r.uniform(-0.01, 0.01, 2) if r.random() < slip * 3 else (0, 0)
        o = r.random(2)
        v = [(x0, y + a, 0.0), (x1, y + b, 0.0), (x1, y + b, 0.045), (x0, y + a, 0.045), (x1, y + h + 0.01, 0.008), (x0, y + h + 0.01, 0.008)]
        p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3), (3, 2, 4), (3, 4, 5)], 'tar', tint=r.random(), uvoff=(o[0], o[1]), angle=20), (0, -0.2, 1)))


def mill_base(p, r):
    p.add(mossy(courses(r, range(2), depth=0.03, chip=0.2, soot=TIDE, proud=0.06)))
    p.add(mossy(strip(r, [(0.09, 0.97), (0.11, 1.0), (0.0, 1.1)], n=4)))


def mill_top(p, r):
    p.add(wet(2.0, 0.16, 0.12, r, bevel=0.015, drop=('+x', '-x', '-z')), m=xf((0, 4.02, 0.05)))
    v = [(-1, 4.02, 0.34), (1, 4.02, 0.34), (1, 4.1, 0.34), (-1, 4.1, 0.34), (1, 4.62, -0.5), (-1, 4.62, -0.5)]
    p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3), (3, 2, 4), (3, 4, 5)], 'wet', uvrot=90, tint=0.4, angle=20), (0, 0.7, 0.7)))
    shakes(p, r, 4.09, 0.35, 4.62, -0.48, 3)
    p.add(quad((-1, 4.02, 0.0), (1, 4.02, 0.0), (1, 4.02, 0.34), (-1, 4.02, 0.34), 'tar', soot=0.8))
    p.add(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, 4.6, -0.5), (1, 4.6, -0.5), 'tar', soot=0.6))


def shakes(p, r, y0, z0, y1, z1, rows, layer='wet'):
    """Split oak shingles in rows from the eaves up."""
    dy, dz = (y1 - y0) / rows, (z1 - z0) / rows
    for j in range(rows):
        xs = [-1.0, *np.sort(r.uniform(-0.75, 0.75, 3) + np.linspace(-0.2, 0.2, 3)), 1.0]
        for a, b in zip(xs, xs[1:]):
            if b - a < 0.05:
                continue
            ya, za = y0 + dy * j, z0 + dz * j
            lift, slip = 0.05 + r.uniform(0, 0.03), r.uniform(-0.03, 0.03)
            v = [(a + 0.006, ya + lift - slip * 0.5, za + slip), (b - 0.006, ya + lift - slip * 0.5, za + slip), (b - 0.006, ya + dy * 1.15 + 0.012, za + dz * 1.15), (a + 0.006, ya + dy * 1.15 + 0.012, za + dz * 1.15), (a + 0.006, ya, za + slip), (b - 0.006, ya, za + slip)]
            p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3), (4, 5, 1), (4, 1, 0)], layer, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), angle=20), (0, 0.8, 0.6)))


def mill_wall_a():
    r = rng_of(1087)
    p = Piece('mill_wall_a', tile='wall')
    mill_base(p, r)
    weatherboard(p, r, 1.06, 3.96)
    mill_top(p, r)
    return p.add(upright(2.9, 0.11, 0.06, r, drop=('+x', '-x', '-z'), bevel=0.01), m=xf((0.35, 1.06, 0.045)))


def mill_wall_b():
    """A window with nobody behind it."""
    r = rng_of(1091)
    p = Piece('mill_wall_b', tile='wall')
    mill_base(p, r)
    weatherboard(p, r, 1.06, 1.82)
    weatherboard(p, r, 2.86, 3.96)
    weatherboard(p, r, 1.82, 2.86, -1, -0.42)
    weatherboard(p, r, 1.82, 2.86, 0.42, 1)
    mill_top(p, r)
    p.add(quad((-0.42, 1.82, -0.1), (0.42, 1.82, -0.1), (0.42, 2.86, -0.1), (-0.42, 2.86, -0.1), 'iron', soot=0.55, tint=0.5, wear=0))
    for x in (-0.46, 0.46):
        p.add(upright(1.16, 0.1, 0.09, r, drop=('-z',), bevel=0.01), m=xf((x, 1.76, 0.05)))
    p.add(wet(1.12, 0.09, 0.16, r, bevel=0.012, drop=('-z',)), m=xf((0, 1.79, 0.08)))
    p.add(wet(1.12, 0.10, 0.10, r, bevel=0.012, drop=('-z',)), m=xf((0, 2.90, 0.06)))
    p.add(tube([(0, 1.82, -0.07), (0, 2.86, -0.07)], 0.022, 4, 'wet', caps=False), tube([(-0.42, 2.34, -0.07), (0.42, 2.34, -0.07)], 0.02, 4, 'wet', caps=False))
    return p.add(slab_cut(rect(-0.24, 0, 0.24, 1.06), -0.02, 0.02, 'tar', bevel=0.008, uvrot=90).moved(xf((-0.80, 1.80, 0.12), ry=14)))


# the lane --------------------------------------------------------------------------------------------------------

FLOOD = 1.18
EAVES = 2.72


def drowned(q):
    """Limewash that has been under water to the height of the sills."""
    q.soot = lambda v: np.clip(0.62 * (v[:, 1] < FLOOD) * (1 - 0.25 * v[:, 1]) + 0.32 * np.exp(-((v[:, 1] - FLOOD) / 0.10) ** 2) + 0.12 + 0.25 * np.clip((v[:, 1] - 2.3) / 0.5, 0, 1), 0, 0.85)
    return q


def cottage(p, r, posts=((-0.93, 0.13),)):
    for x, w in posts:
        p.add(upright(EAVES, w, 0.1, r, drop=('+x', '-x', '-z'), bevel=0.012, layer='wood'), m=xf((x, 0, -0.01)))
    p.add(wood(2.0, 0.17, 0.12, r, bevel=0.014, drop=('+x', '-x', '-z'), soot=0.2), m=xf((0, EAVES - 0.08, 0.0)))
    p.add(wet(2.0, 0.2, 0.13, r, bevel=0.02, drop=('+x', '-x', '-z'), soot=0.3), m=xf((0, 0.1, 0.02)))
    shakes(p, r, EAVES - 0.06, 0.42, EAVES + 0.98, -0.62, 6)
    p.add(quad((-1, EAVES - 0.05, 0.0), (1, EAVES - 0.05, 0.0), (1, EAVES - 0.05, 0.42), (-1, EAVES - 0.05, 0.42), 'wet', soot=0.85))
    p.add(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, EAVES + 0.9, -0.5), (1, EAVES + 0.9, -0.5), 'tar', soot=0.6))


def wash(r, x0, y0, x1, y1):
    q = plaster(r, x0, y0, x1, y1, n=2)
    # cut a row of corners at the tide mark, or it would have no edge
    k = np.argmin(np.abs(np.unique(np.round(q.v[:, 1], 3))[1:-1] - FLOOD)) + 1 if y0 < FLOOD < y1 else None
    if k is not None:
        lv = np.unique(np.round(q.v[:, 1], 3))
        q.v[np.abs(q.v[:, 1] - lv[k]) < 0.03, 1] = FLOOD
    return drowned(q)


def cottage_a():
    r = rng_of(1093)
    p = Piece('cottage_a', tile='wall')
    p.add(wash(r, -0.87, 0.2, 1.0, EAVES - 0.16))
    cottage(p, r)
    a = math.degrees(math.atan2(1.3, 0.9))
    p.add(wood(1.55, 0.11, 0.07, r, bevel=0.01, drop=('-z', '+x', '-x')), m=xf((0.52, 1.88, -0.018), rz=a))
    p.add(tube([(-0.35 + 0.1 * math.sin(a), 1.62 + 0.1 * math.cos(a), 0.03) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.02, 4, 'iron', closed=True, up=A([0, 0, 1.0])))
    return p.add(tufts(r, [(0.1, 0.24, 0.09, 0.16, 0.2), (-0.6, 0.24, 0.09, 0.12, 0.18)]))


def cottage_b():
    """A window with its sill, and the shutters back."""
    r = rng_of(1097)
    p = Piece('cottage_b', tile='wall')
    w, y0, y1 = 0.40, 1.24, 2.16
    for q in ((-0.87, 0.2, -w - 0.05, EAVES - 0.16), (w + 0.05, 0.2, 1.0, EAVES - 0.16), (-w - 0.05, 0.2, w + 0.05, y0 - 0.05), (-w - 0.05, y1 + 0.05, w + 0.05, EAVES - 0.16)):
        p.add(wash(r, *q))
    cottage(p, r)
    p.add(quad((-w, y0, -0.2), (w, y0, -0.2), (w, y1, -0.2), (-w, y1, -0.2), 'iron', soot=0.5, tint=0.6, wear=0))
    for s in (-1, 1):
        p.add(upright(y1 - y0 + 0.14, 0.09, 0.1, r, drop=('-z',), bevel=0.01, layer='wood'), m=xf((s * (w + 0.03), y0 - 0.07, -0.01)))
        p.add(slab_cut(rect(-0.2, 0, 0.2, 0.94), -0.018, 0.018, 'tar', bevel=0.007, uvrot=90, dye=0).moved(xf((s * (w + 0.29), y0 - 0.01, 0.05), ry=s * -7, rz=(0 if s < 0 else 1.6))))
    p.add(wet(2 * w + 0.34, 0.07, 0.30, r, bevel=0.014, drop=('-z',), tint=0.9), m=xf((0, y0 - 0.03, 0.06)))
    p.add(wood(2 * w + 0.2, 0.10, 0.1, r, bevel=0.01, drop=('-z',)), m=xf((0, y1 + 0.05, 0.0)))
    p.add(tube([(0, y0, -0.17), (0, y1, -0.17)], 0.022, 4, 'wood', caps=False), tube([(-w, 1.7, -0.17), (w, 1.7, -0.17)], 0.018, 4, 'wood', caps=False))
    p.add(lathe([(0.055, 0), (0.07, 0.1), (0.045, 0.17), (0.055, 0.2), (0.0, 0.19)], 7, 'cloth_bone', half=1, tint=1.0, wear=0).moved(xf((0.2, y0 + 0.005, 0.1))))
    return p


def cottage_c():
    """A door, off the latch, on a stone step, and flour sacks against the river that did not help."""
    r = rng_of(1103)
    p = Piece('cottage_c', tile='wall')
    w, h = 0.46, 2.02
    for q in ((-0.87, 0.2, -w - 0.06, EAVES - 0.16), (w + 0.06, 0.2, 1.0, EAVES - 0.16), (-w - 0.06, h + 0.08, w + 0.06, EAVES - 0.16)):
        p.add(wash(r, *q))
    cottage(p, r)
    p.add(quad((-w, 0, -0.25), (w, 0, -0.25), (w, h, -0.25), (-w, h, -0.25), 'tar', soot=1.0, tint=0, wear=0))
    for s in (-1, 1):
        p.add(upright(h + 0.05, 0.11, 0.14, r, drop=('-x', '-z'), bevel=0.012, layer='wood'), m=xf((s * (w + 0.05), 0, 0.01)))
    p.add(wood(2 * w + 0.3, 0.13, 0.15, r, bevel=0.012, drop=('-z',)), m=xf((0, h + 0.08, 0.015)))
    m = xf((-w, 0.06, -0.03), ry=17)
    for i in range(4):
        p.add(slab_cut(rect(0.01 + i * 0.22, 0.02, 0.22 + i * 0.22, h - 0.06), -0.02, 0.02, 'wet', bevel=0.007, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=lambda v: 0.45 * (v[:, 1] < FLOOD)), m=m)
    for y in (0.4, 1.55):
        p.add(tube([(0.0, y, 0.028), (0.62, y, 0.028)], 0.024, 4, 'iron', turn=PI / 4), m=m)
    p.add(tube([(0.78, 1.0, 0.03), (0.78, 1.08, 0.06), (0.78, 1.16, 0.03)], 0.015, 4, 'iron'), m=m)
    p.add(stone((1.24, 0.16, 0.42), r, bevel=0.035, chips=2, chipsize=0.1, drop=('-y', '-z'), layer='moss'), m=xf((0, 0.07, 0.24)))
    for x, y, a in ((0.72, 0.09, 4), (0.78, 0.24, -6), (-0.74, 0.09, -5)):
        p.add(cloth((0.52, 0.17, 0.27), r, bevel=0.06, pale=False, soot=0.45, tint=0.6), m=xf((x, y, 0.2), ry=a))
    return p


# low sides -------------------------------------------------------------------------------------------------------

def quay_face(r, top=-0.02):
    """The river's side of a quay: boards behind, down into the water."""
    return quad((1, DEEP, -0.42), (-1, DEEP, -0.42), (-1, top, -0.42), (1, top, -0.42), 'moss', soot=lambda v: np.clip(0.75 * (v[:, 1] < -0.4) + 0.1, 0, 1), tint=0.4)


def quay_stone():
    r = rng_of(1109)
    p = Piece('quay_stone', ground=False, tile='wall')
    for x0, x1, h in ((-1, -0.35, 0.50), (-0.35, 0.36, 0.46), (0.36, 1, 0.52)):
        b = stone((x1 - x0, h, 0.52), r, bevel=0.05, chips=2, chipsize=0.16, drop=('-y',), layer='moss', uvoff=(r.random(), r.random()))
        b.v[:, 0] = np.clip(b.v[:, 0], -(x1 - x0) / 2 + 0.002, (x1 - x0) / 2 - 0.002)
        p.add(b, m=xf(((x0 + x1) / 2, h / 2 - 0.01, -0.22)))
    back = [q.moved(xf((0, -1.0, -0.46), ry=180)) for q in mossy(courses(r, range(2), depth=0.03, soot=lambda v: np.clip(0.7 - v[:, 1], 0, 0.7)))]
    return p.add(back, tufts(r, [(0.5, 0.05, 0.03, 0.16, 0.16)]), [q.moved(xf((0.3, 0, -0.46), ry=180)) for q in tufts(r, [(0, 0.45, 0.03, 0.24, 0.5), (0.8, 0.45, 0.03, 0.14, 0.3)])])


def quay_rope():
    r = rng_of(1117)
    p = Piece('quay_rope', ground=False, tile='wall')
    p.add(wet(2.0, 0.17, 0.26, r, bevel=0.02, chips=1, drop=('+x', '-x', '-y')), m=xf((0, 0.05, -0.14)))
    for x in np.linspace(-0.84, 0.84, 6):
        p.add(slab_cut(rect(-0.155, DEEP, 0.155, 0.04 + r.uniform(-0.05, 0.03)), 0, 0.045, 'wet', bevel=0.008, back=False, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=lambda v: 0.6 * (v[:, 1] < -0.45)), m=xf((x, 0, -0.27), ry=180))
    p.add(pile(0.98, 0.105, 0.092, DEEP, 7), m=xf((0, 0, -0.17), rz=1.5))
    p.add(rope([(-1, 0.56, -0.17), (-0.66, 0.55, -0.17), (-0.3, 0.66, -0.17), (-0.08, 0.80, -0.12), (0.08, 0.80, -0.12), (0.3, 0.66, -0.17), (0.66, 0.55, -0.17), (1, 0.56, -0.17)], 0.024, 5))
    p.add(rope([(0.12 * math.sin(a), 0.80, -0.17 + 0.12 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8)], 0.026, 4))
    return p


def post_tall():
    r = rng_of(1123)
    p = Piece('post_tall', ground=False)
    p.add(pile(3.05, 0.25, 0.215, DEEP, 9, 'tar', wobble=lambda a, y: 1 + 0.03 * np.sin(3 * a + y), soot=lambda v: np.clip(0.4 - v[:, 1] * 0.5, 0, 0.6)))
    for y in (0.62, 2.55):
        p.add(lathe([(0.245, y - 0.05), (0.262, y - 0.045), (0.258, y + 0.045), (0.236, y + 0.05)], 9, 'iron', angle=30))
    p.add(rope([(0.25 * math.sin(a), 1.62 + 0.022 * a, 0.25 * math.cos(a)) for a in np.linspace(0, 6 * PI, 25)], 0.026, 4), tufts(r, [(0, 3.04, 0.18, 0.16, 0.2)]))
    return p


def post_low():
    r = rng_of(1129)
    p = Piece('post_low', ground=False)
    p.add(pile(0.92, 0.185, 0.165, DEEP, 8, soot=lambda v: np.clip(0.35 - v[:, 1] * 0.8, 0, 0.6)))
    return p.add(rope([(0.19 * math.sin(a), 0.60 + 0.02 * a, 0.19 * math.cos(a)) for a in np.linspace(0, 4 * PI, 17)], 0.026, 4), lathe([(0.17, 0.80), (0.182, 0.805), (0.178, 0.86), (0.165, 0.865)], 8, 'iron', angle=30))


def lantern(p, x, y, z, s=1.0, hang=0.16):
    """A ferry lantern, its wick at (x, y, z)."""
    m = xf((x, y - 0.12 * s, z), s=s)
    p.add(lathe([(0.0, 0.0), (0.115, 0.0), (0.12, 0.03), (0.09, 0.045)], 6, 'iron', angle=30), lathe([(0.12, 0.31), (0.135, 0.32), (0.05, 0.42), (0.035, 0.46), (0.0, 0.47)], 6, 'iron', angle=30), m=m)
    for k in range(6):
        a = k * PI / 3
        p.add(tube([(math.sin(a) * 0.10, 0.03, math.cos(a) * 0.10), (math.sin(a) * 0.112, 0.32, math.cos(a) * 0.112)], 0.0085, 3, 'iron', caps=False), m=m)
    p.add(lathe([(0.032, 0.03), (0.03, 0.10), (0.0, 0.105)], 6, 'wax', tint=0.8, emit=0.35), m=m)
    p.add(tube([(0, 0.46, 0), (0.035, 0.50, 0), (0, 0.46 + hang, 0), (-0.035, 0.50, 0)], 0.008, 3, 'iron', caps=False), m=m)
    p.flame(x, y + 0.02 * s, z)


def gateway():
    """Two piles and a beam over a gap of 4 m, with a lantern for whoever comes after dark."""
    r = rng_of(1151)
    p = Piece('gateway', ground=False)
    for s in (-1, 1):
        p.add(pile(3.35, 0.235, 0.21, DEEP, 9, 'wet', soot=lambda v: np.clip(0.4 - v[:, 1] * 0.5, 0, 0.6)), m=xf((s * 2.2, 0, -0.18), rz=-s * 1.0))
        p.add(lathe([(0.23, 0.6), (0.25, 0.605), (0.246, 0.69), (0.222, 0.695)], 9, 'iron', angle=30), m=xf((s * 2.2, 0, -0.18)))
        p.add(wet(1.15, 0.13, 0.13, r, bevel=0.015), m=xf((s * 1.72, 2.66, -0.18), rz=-s * 47))
        p.add(rope([(s * 2.2 + 0.24 * math.sin(a), 1.9 + 0.022 * a, -0.18 + 0.24 * math.cos(a)) for a in np.linspace(0, 4 * PI, 17)], 0.026, 4))
    p.add(wet(5.1, 0.28, 0.26, r, bevel=0.028, chips=3, chipsize=0.14), m=xf((0, 3.12, -0.18), rz=0.7))
    p.add(rope([(-1.6, 2.98, -0.02), (-1.1, 2.62, 0.0), (-0.5, 2.58, 0.0), (-0.2, 2.97, -0.02)], 0.02, 4))
    lantern(p, 0.35, 2.42, -0.18, 1.25, hang=0.40)
    return p


def sluice_gate():
    """Her first sluice: planks on edge, strapped, 4 m across. It goes down into the river when it opens."""
    r = rng_of(1153)
    p = Piece('sluice_gate', ground=False)
    y = -0.2
    for i in range(8):
        h = 0.30 + r.uniform(-0.03, 0.03)
        p.add(wet(3.92, h - 0.012, 0.13, r, bevel=0.018, chips=1, chipsize=0.05, soot=0.45 if y < 1.0 else 0.1, tint=r.random()), m=xf((0, y + h / 2, -0.3 + r.uniform(-0.012, 0.012))))
        y += h
    for x in (-1.35, 1.35):
        p.add(upright(2.55, 0.16, 0.08, r, bevel=0.012, drop=('-z',)), m=xf((x, -0.2, -0.19)))
    for y in (0.35, 1.7):
        p.add(tube([(-1.95, y, -0.16), (1.95, y, -0.16)], 0.045, 4, 'iron', turn=PI / 4))
    p.add(tube([(0, 1.0, -0.2), (0, 2.75, -0.2)], 0.05, 6, 'iron'), tube([(0.16 * math.sin(a), 2.72, -0.2 + 0.16 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.022, 4, 'iron', closed=True, up=A([0, 1.0, 0])))
    return p.add(tufts(r, [(-0.7, 1.05, -0.2, 0.3, 0.4), (0.8, 0.7, -0.2, 0.2, 0.4)]))


# what grows ------------------------------------------------------------------------------------------------------

def leafstrip(pts, w0, w1, r, dye=GREEN, soot=0.3, two=True, tint=None, half=0, wear=0.0):
    """A ribbon along a path, turned any way; wide in the middle, pointed at the end."""
    pts = A(pts, float)
    n = len(pts)
    a = r.uniform(0, PI)
    side = A([math.cos(a), 0, math.sin(a)])
    v = []
    for i, q in enumerate(pts):
        t = i / (n - 1)
        w = (w0 + (w1 - w0) * math.sin(PI * min(1, t * 1.05 + 0.1))) * (1 if i < n - 1 else 0.1)
        v += [q - side * w / 2, q + side * w / 2]
    f = [t for i in range(n - 1) for t in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]
    uv = A([(0.1 + 0.05 * (k % 2) + r.random() * 0.01, 0.05 + 0.5 * half + 0.4 * (k // 2) / n) for k in range(2 * n)])
    kw = dict(uv=uv[A(f)], dye=dye, soot=soot, tint=r.random() if tint is None else tint, wear=wear, angle=80)
    # Lit as if it stood for a tuft and not a strip: its normals look up and out.
    up = pts[-1] - pts[0]
    out = A([up[0], 0.0, up[2]])
    nn = np.tile((out * 0.8 + A([0.25, 0.9, 0.25])) / np.linalg.norm(out * 0.8 + A([0.25, 0.9, 0.25])), (2 * n, 1))
    q = Part(v, f, 'cloth_bone', n=nn, **kw)
    if not two:
        return [q]
    kw['uv'] = kw['uv'][:, ::-1]
    return [q, Part(v, A(f)[:, ::-1], 'cloth_bone', n=nn, **kw)]


def willow():
    """A pollard: a fist of a trunk with its feet in the water, and eleven years of withies nobody has cut."""
    r = rng_of(1163)
    p = Piece('willow', ground=False, ao_reach=1.6)
    lean = lambda y: A([0.10 * math.sin(y * 1.1), 0, 0.07 * math.sin(y * 1.7 + 1)])
    ys = [-0.35, 0.05, 0.5, 1.1, 1.7, 2.15, 2.5, 2.75]
    rs = [0.62, 0.50, 0.40, 0.36, 0.38, 0.50, 0.48, 0.22]
    seg = 10
    v, f = [], []
    for y, q in zip(ys, rs):
        c = lean(y)
        for k in range(seg):
            a = 2 * PI * k / seg
            w = q * (1 + 0.16 * math.sin(3 * a + y * 1.3) + 0.09 * math.sin(5 * a - y * 2) + r.uniform(-0.05, 0.05))
            v.append((c[0] + math.sin(a) * w, y, c[2] + math.cos(a) * w))
    for i in range(len(ys) - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            f += [(a, b, b + seg), (a, b + seg, a + seg)]
    f += [((len(ys) - 1) * seg, (len(ys) - 1) * seg + k, (len(ys) - 1) * seg + k + 1) for k in range(1, seg - 1)]
    p.add(Part(v, f, 'wet', uvrot=90, angle=75, tint=0.5, soot=lambda q: np.clip(0.35 - q[:, 1] * 0.3, 0, 0.5)))
    for k in range(6):                                          # roots
        a = k * PI / 3 + r.uniform(-0.3, 0.3)
        d = A([math.sin(a), 0, math.cos(a)])
        L = r.uniform(0.9, 1.3)
        p.add(tube([d * 0.34 + (0, 0.42, 0), d * 0.62 + (0, 0.16, 0), d * L * 0.8 + (0, 0.02, 0), d * L + (0, -0.22, 0)], [0.15, 0.13, 0.09, 0.05], 5, 'wet', caps=False, uvrot=0, soot=0.3))
    head = lean(2.4) + (0, 2.45, 0)
    tips = []
    for k in range(9):                                          # the arms that were never cut back
        a = k * 2 * PI / 9 + r.uniform(-0.25, 0.25)
        d = A([math.sin(a), 0, math.cos(a)])
        R, H = r.uniform(0.75, 1.15), r.uniform(1.0, 1.7)
        path = [head + d * 0.25, head + d * R * 0.5 + (0, H * 0.6, 0), head + d * R + (0, H, 0)]
        p.add(tube(path, [0.075, 0.045, 0.02], 4, 'wet', caps=False, soot=0.2))
        tips += [(path[1], d), (path[2], d), ((path[1] + path[2]) / 2, d)]
    for i in range(330):                                        # withies: out over the top, then straight down to the floor, in curtains with gaps between
        q, d = tips[i % len(tips)]
        tuft = i % 11
        a = math.atan2(d[0], d[2]) + (tuft - 5) * 0.105 + 0.16 * math.sin(i * 0.7) + r.uniform(-0.05, 0.05)
        e = A([math.sin(a), 0, math.cos(a)])
        R, L = r.uniform(0.5, 1.75), r.uniform(1.9, 3.9)
        s = q + r.uniform(-0.10, 0.10, 3)
        top = s + e * R * 0.62 + (0, r.uniform(0.10, 0.40) - 0.10 * R, 0)
        end = max(r.uniform(0.10, 0.95), s[1] - L)
        drop = top[1] - end
        sway = r.uniform(-0.07, 0.07, 3) * A([1, 0, 1])
        path = [s, top, A([top[0], end + drop * 0.66, top[2]]) + e * R * 0.34 + sway, A([top[0], end + drop * 0.32, top[2]]) + e * R * 0.40 + sway * 1.8, A([top[0], end, top[2]]) + e * R * 0.37 + sway * 1.2]
        p.add(leafstrip(path, 0.012, r.uniform(0.022, 0.046), r, dye=MUSTARD if i % 6 == 0 else GREEN, soot=(lambda k: lambda v: np.clip(k + 0.36 - 0.13 * v[:, 1], 0, 0.6))(r.uniform(-0.06, 0.16)), wear=0.7 if i % 6 else 0.15))
    return p


def reeds(name, seed, n, heads):
    r = rng_of(seed)
    p = Piece(name, ground=False, ao_reach=0.5)
    for i in range(n):
        a, q = r.uniform(0, 2 * PI), 0.34 * math.sqrt(r.random())
        x, z = math.sin(a) * q, math.cos(a) * q
        h, b = r.uniform(0.9, 1.75), r.uniform(0.1, 0.5)
        c = r.uniform(0, 2 * PI)
        d = A([math.sin(c), 0, math.cos(c)])
        p.add(leafstrip([A([x, -0.25, z]), A([x, h * 0.55, z]) + d * b * 0.25, A([x, h, z]) + d * b], 0.035, 0.065, r, dye=(GREEN if i % 3 else MUSTARD), soot=lambda v: np.clip(0.75 - v[:, 1] * 0.55, 0.1, 0.8), wear=0.5))
    for i in range(heads):
        a = i * 2.4 + 0.4
        x, z, h = math.sin(a) * 0.2, math.cos(a) * 0.2, r.uniform(1.45, 1.9)
        p.add(tube([(x, -0.2, z), (x * 1.3, h, z * 1.3)], 0.011, 3, 'cloth_bone', caps=False, dye=MUSTARD, soot=0.4, wear=0))
        p.add(lathe([(0.0, h - 0.26), (0.034, h - 0.22), (0.036, h - 0.04), (0.008, h), (0.0, h + 0.10)], 6, 'wood', tint=0.8, soot=0.2).moved(xf((x * 1.27, 0, z * 1.27))))
    return p


def reeds_a():
    return reeds('reeds_a', 1171, 30, 0)


def reeds_b():
    return reeds('reeds_b', 1181, 22, 4)


# boats -----------------------------------------------------------------------------------------------------------

def shellhull(stations, layer, thick=0.035, two=True, **kw):
    """Hull from cross-sections. Each station: x, then (z, y) from the keel up one side. Mirrored in z."""
    v, f = [], []
    m = len(stations[0][1])
    for x, sec in stations:
        v += [(x, y, z) for z, y in sec] + [(x, y, -z) for z, y in sec]
    for i in range(len(stations) - 1):
        for s in (0, 1):
            for j in range(m - 1):
                a = i * 2 * m + s * m + j
                b, c, d = a + 1, a + 2 * m + 1, a + 2 * m
                f += [(a, b, c), (a, c, d)] if s else [(a, c, b), (a, d, c)]
    q = Part(v, f, layer, **kw)
    if not two:
        return [q]
    w = A(v, float)
    w[:, 2] -= np.sign(w[:, 2]) * thick
    w[:, 1] += thick * 0.8 * (np.tile(np.arange(m), len(w) // m) == 0)
    rim = []
    for i in range(len(stations) - 1):
        for s in (0, 1):
            a, b = i * 2 * m + s * m + m - 1, (i + 1) * 2 * m + s * m + m - 1
            rim.append(orient(Part([v[a], v[b], tuple(w[b]), tuple(w[a])], [(0, 1, 2), (0, 2, 3)], 'wet', tint=0.9), (0, 1, 0)))
    return [q, Part(w, A(f)[:, ::-1], 'wet', **{**kw, 'soot': 0.35})] + rim


def punt():
    """Flat-bottomed, square at both ends, a pole laid in it. The waterline is at 0."""
    r = rng_of(1187)
    p = Piece('punt', ground=False)
    st = []
    for x, b, lift in ((-2.1, 0.36, 0.30), (-1.7, 0.47, 0.06), (-0.8, 0.54, -0.10), (0.6, 0.54, -0.10), (1.6, 0.47, 0.06), (2.1, 0.36, 0.30)):
        st.append((x, [(0.0, lift), (b * 0.88, lift), (b, 0.38 + abs(x) * 0.02)]))
    p.add(shellhull(st, 'tar', angle=30, tint=0.5))
    for x in (-1, 1):
        p.add(orient(quad((x * 2.1, 0.30, 0.34), (x * 2.1, 0.30, -0.34), (x * 2.1, 0.42, -0.36), (x * 2.1, 0.42, 0.36), 'tar', tint=0.4), (x, 0, 0)))
        p.add(wet(0.42, 0.045, 0.74, r, bevel=0.01), m=xf((x * 1.88, 0.41, 0)))
    for x, w in ((-0.7, 0.26), (0.75, 0.22)):
        p.add(wet(w, 0.04, 1.02, r, bevel=0.01), m=xf((x, 0.29, 0)))
    p.add(tube([(-1.8, 0.47, 0.2), (2.6, 0.50, -0.12)], 0.028, 5, 'wood'))
    p.add(coil(1.35, 0.02, 0.1, 0.15, r, 3))
    return p.add(cloth((0.5, 0.14, 0.4), r, bevel=0.05, soot=0.4, dye=CHARCOAL), m=xf((-1.25, 0.1, 0.05), ry=20))


def hull():
    """A boat turned over on two trestles for the winter, clinker built and tarred."""
    r = rng_of(1193)
    p = Piece('hull')
    planks = 5
    st = []
    for x, k in ((-2.02, 0.03), (-1.7, 0.42), (-1.1, 0.80), (-0.3, 1.0), (0.6, 0.98), (1.35, 0.78), (1.85, 0.55)):
        sec = []
        for j in range(planks + 1):
            t = j / planks
            z, y = 0.72 * k * math.sin(t * PI / 2) ** 0.85, 0.86 - 0.62 * (1 - math.cos(t * PI / 2)) - (1 - k) * 0.10
            sec.append((z, y))
            if 0 < j < planks:
                sec.append((z + 0.018 * k, y - 0.012))
        st.append((x, sec))
    q = shellhull(st, 'tar', two=False, angle=22, tint=0.5)[0]
    p.add(outward_up(q))
    # stern, keel, stem
    x, sec = st[-1]
    pts = [(z, y) for z, y in sec]
    v = [(x, y, z) for z, y in pts] + [(x, y, -z) for z, y in pts[1:]] + [(x, 0.3, 0)]
    m = len(pts)
    f = [(i, i + 1, len(v) - 1) for i in range(m - 1)] + [(0 if i == 0 else m + i - 1, m + i, len(v) - 1) for i in range(m - 1)]
    for t in f:
        p.add(orient(Part([v[i] for i in t], [(0, 1, 2)], 'wet', tint=0.6), (1, 0, 0)))
    p.add(tube([(-2.06, 0.32, 0), (-1.98, 0.66, 0), (-1.6, 0.86, 0), (0, 0.90, 0), (1.9, 0.87, 0)], 0.045, 4, 'wet', turn=PI / 4))
    for x in (-1.05, 1.1):
        p.add(wet(1.3, 0.09, 0.09, r, bevel=0.01), m=xf((x, 0.24, 0), ry=90))
        for s in (-1, 1):
            p.add(upright(0.34, 0.08, 0.08, r, bevel=0.0, drop=('-x',)), m=xf((x + 0.1 * s, 0, s * 0.5), rx=s * 12))
    return p.add(tufts(r, [(0.3, 0.88, 0.1, 0.2, 0.12)]))


def outward_up(q):
    n = np.cross(q.v[q.f[:, 1]] - q.v[q.f[:, 0]], q.v[q.f[:, 2]] - q.v[q.f[:, 0]])
    c = q.v[q.f].mean(1)
    bad = n[:, 1] * 1.0 + n[:, 2] * np.sign(c[:, 2]) < 0
    q.f[bad] = q.f[bad][:, ::-1]
    return q


# nets ------------------------------------------------------------------------------------------------------------

def netting(at, nu, nv, w, r, soot=0.25, dye=0, ragged=0.0):
    """Knotted cord as crossing ribbons over the surface at(s, t). One mesh is a square on its corner."""
    out = []
    for way in (1, -1):
        for k in range(-nv, nu + 1) if way > 0 else range(0, nu + nv + 1):
            pts = []
            for j in range(nv + 1):
                i = k + way * j
                if 0 <= i <= nu:
                    pts.append((i / nu, j / nv))
            if len(pts) < 2:
                continue
            if ragged and r.random() < ragged:
                pts = pts[:max(2, int(len(pts) * r.uniform(0.3, 0.8)))]
            c = A([at(s, t) for s, t in pts])
            d = np.gradient(c, axis=0)
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            side = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1)
            side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
            m = len(c)
            v = np.concatenate([c - side * w / 2, c + side * w / 2])
            f = [t for i in range(m - 1) for t in ((i, i + 1, m + i + 1), (i, m + i + 1, m + i))]
            uv = A([(0.2, 0.05 + 0.4 * i / m) for i in range(m)] + [(0.215, 0.05 + 0.4 * i / m) for i in range(m)])[A(f)]
            q = orient(Part(v, f, 'cloth_bone', uv=uv, soot=soot, tint=0.5 + 0.2 * way, wear=0, dye=dye, angle=80), (0, 0, 1))
            out += [q, Part(q.v, q.f[:, ::-1], 'cloth_bone', uv=q.uv[:, ::-1], soot=soot, tint=0.5, wear=0, dye=dye, angle=80)]
    return out


def ball(r, x, y, z, s, dye=GREEN, soot=0.0, layer='iron'):
    k = [(0.0, -1), (0.62, -0.78), (0.98, -0.2), (0.88, 0.48), (0.45, 0.89), (0.0, 1)]
    return lathe([(a * s, b * s) for a, b in k], 8, layer, angle=80, dye=dye, soot=soot, wear=0, tint=r.random()).moved(xf((x, y, z)))


def cork(r, x, y, z, **m):
    return lathe([(0.0, -0.045), (0.075, -0.035), (0.075, 0.035), (0.0, 0.045)], 7, 'wood', tint=0.95).moved(xf((x, y, z), **m))


def net_curtain():
    """Two metres of a net hung from a spar to dry. Whatever is behind it is only a movement."""
    r = rng_of(1201)
    p = Piece('net_curtain', ground=False, tile='wall', ao_reach=0.4)
    at = lambda s, t: (-1 + 2 * s, 2.62 - 2.34 * t + 0.10 * math.sin(PI * s) * t, 0.11 * math.sin(2 * PI * 2 * s + 1.2 * t) * (0.35 + 0.65 * t) + 0.03 * math.sin(9 * t))
    p.add(netting(at, 11, 12, 0.028, r, soot=0.12, dye=LINEN))
    # folds hang double and look like cloth
    for s0, w, l in ((0.06, 0.10, 0.96), (0.33, 0.08, 0.7), (0.56, 0.12, 0.9), (0.84, 0.09, 0.8)):
        fn = lambda s, t, s0=s0, w=w, l=l: A(at(s0 + w * (s - 0.5) * (1 - 0.35 * t), t * l)) + (0, 0, 0.02 * math.sin(PI * s))
        p.add(sheet(fn, 2, 5, (0, 0, 1), two=True, soot=0.45, tint=0.4, dye=CHARCOAL if w < 0.1 else GREEN))
    p.add(tube([(-1.0, 2.66, 0), (1.0, 2.66, 0)], 0.042, 5, 'wet', caps=False))
    p.add(pile(2.82, 0.07, 0.055, 0, 6), m=xf((-1, 0, 0)))
    for k in range(6):
        s = (k + 0.5) / 6
        x, y, z = at(s, 1)
        p.add(ball(r, x, y - 0.02, z, 0.085) if k in (1, 4) else cork(r, x, y, z, rx=90, ry=r.uniform(-30, 30)))
    return p


def net_rack():
    """A net over a rail, half mended."""
    r = rng_of(1213)
    p = Piece('net_rack', ao_reach=0.6)
    for x in (-0.95, 0.95):
        for s in (-1, 1):
            p.add(upright(1.42, 0.065, 0.065, r, bevel=0.0, drop=('-x',)), m=xf((x, 0, s * 0.3), rx=-s * 12))
        p.add(wet(0.5, 0.05, 0.05, r, bevel=0.0), m=xf((x, 0.5, 0), ry=90))
    p.add(tube([(-1.1, 1.36, 0), (1.1, 1.36, 0)], 0.035, 5, 'wet'))
    for s in (1, -1):
        at = lambda a, t, s=s: (-0.86 + 1.72 * a, 1.40 - (1.12 + 0.12 * math.sin(5 * a)) * t, s * (0.05 + 0.24 * t + 0.03 * math.sin(11 * a)))
        fn = lambda a, t, at=at: A(at(a, t)) - (0, 0, s * 0.015)
        p.add(sheet(fn, 8, 2, (0, 0, s), soot=0.62, tint=0.3, dye=GREEN), [q for q in netting(at, 10, 7, 0.024, r, soot=0.1, dye=LINEN)][:: 2] if s > 0 else [])
    p.add(ball(r, 0.6, 0.10, 0.36, 0.1), cork(r, -0.4, 0.05, 0.4), cork(r, -0.2, 0.05, 0.46), wood(0.24, 0.015, 0.045, r, bevel=0).moved(xf((0.1, 1.42, 0.02), ry=20)))
    return p


def net_floats():
    """Green glass, blown by somebody who had the breath for it, in a heap of net."""
    r = rng_of(1217)
    p = Piece('net_floats', ao_reach=0.4)
    for x, y, z, s in ((-0.24, 0.16, 0.05, 0.17), (0.12, 0.15, 0.18, 0.15), (0.3, 0.13, -0.14, 0.14), (-0.02, 0.17, -0.2, 0.18), (0.05, 0.38, -0.02, 0.15), (-0.42, 0.10, -0.2, 0.10)):
        p.add(ball(r, x, y, z, s))
    at = lambda s, t: (-0.62 + 1.24 * s, 0.07 + 0.07 * math.sin(6 * s + 5 * t) ** 2 + 0.16 * math.exp(-((s - 0.5) ** 2 + (t - 0.5) ** 2) * 9), -0.52 + 1.04 * t)
    p.add(sheet(at, 6, 5, (0, 1, 0), soot=0.55, tint=0.4, dye=GREEN))
    return p.add(cork(r, 0.42, 0.18, 0.26, rx=20), cork(r, -0.4, 0.2, 0.28, rx=70), rope([(-0.3, 0.32, 0.12), (0.0, 0.28, 0.32), (0.3, 0.2, 0.36), (0.55, 0.05, 0.25)], 0.018))


# eels ------------------------------------------------------------------------------------------------------------

def eel_tank():
    r = rng_of(1223)
    p = Piece('eel_tank', ao_reach=0.6)
    W, D, H = 2.4, 1.3, 0.78
    for a, w, d in ((0, W, D), (90, D, W), (180, W, D), (270, D, W)):
        for i in range(3):
            h = H / 3
            p.add(wet(w, h - 0.01, 0.07, r, bevel=0.012, drop=('+x', '-x', '-z') if i < 2 else ('+x', '-x'), soot=0.35 - 0.1 * i, tint=r.random()), m=xf(ry=a) @ xf((0, h * (i + 0.5), d / 2 - 0.035)))
        for k in ((-0.8, 0.0, 0.8) if w > 2 else (0.0,)):
            p.add(tube([(k, 0.0, d / 2 + 0.012), (k, H + 0.01, d / 2 + 0.012)], 0.026, 4, 'iron', caps=False, turn=PI / 4), m=xf(ry=a))
    y = H - 0.13
    p.add(quad((-W / 2, y, D / 2 - 0.05), (W / 2, y, D / 2 - 0.05), (W / 2, y, -D / 2 + 0.05), (-W / 2, y, -D / 2 + 0.05), 'iron', dye=GREEN, soot=0.35, tint=0.1, wear=0))
    for x, z, a, s in ((-0.75, 0.15, 20, 1), (-0.2, -0.2, 110, 0.85), (-0.45, 0.32, 200, 0.7)):
        pts = [(0.30 * (t - 0.5) * 2, y - 0.05 + 0.085 * math.sin(PI * t) ** 0.6, 0.13 * math.sin(2 * PI * t)) for t in np.linspace(0, 1, 8)]
        p.add(tube(pts, [0.012, 0.034, 0.042, 0.044, 0.042, 0.036, 0.026, 0.012], 5, 'tar', angle=80, tint=0.9), m=xf((x, 0, z), ry=a) @ xf(s=1) @ xf((0, y * (1 - s), 0), s=s))
    # half a lid, and a brick on it
    for i in range(4):
        p.add(wet(0.255, 0.035, D + 0.08, r, bevel=0.008, drop=('-y',), tint=r.random()), m=xf((0.24 + 0.265 * i, H + 0.02, 0), ry=r.uniform(-1, 1)))
    return p.add(wet(1.02, 0.03, 0.08, r, bevel=0.0, drop=('-y',)), m=xf((0.64, H + 0.05, 0.4))).add(stone((0.24, 0.12, 0.13), r, chips=1, layer='moss', drop=('-y',)), m=xf((0.7, H + 0.09, -0.15), ry=25))


def eel_traps():
    """Wicker bottles, wide end first. An eel goes in backwards out of politeness and cannot turn round."""
    r = rng_of(1229)
    p = Piece('eel_traps', ao_reach=0.5)
    body = [(0.05, -0.55), (0.10, -0.40), (0.17, -0.12), (0.175, 0.12), (0.14, 0.36), (0.18, 0.50), (0.13, 0.46), (0.03, 0.2)]
    for x, y, z, a, t in ((-0.4, 0.17, 0.12, 78, 0.4), (0.02, 0.17, 0.05, 95, 0.7), (0.42, 0.17, 0.1, 86, 0.2), (-0.2, 0.46, 0.05, 90, 0.9), (0.24, 0.46, 0.02, 82, 0.5)):
        m = xf((x, y, z), ry=a - 90, rx=90)
        p.add(lathe(body, 7, 'cloth_bone', dye=MUSTARD, tint=t, soot=lambda v: 0.42 + 0.25 * np.sin(v[:, 1] * 60), angle=45, wear=0), m=m)
        for h, q in ((-0.38, 0.115), (0.02, 0.186)):
            p.add(tube([(math.sin(b) * q, h, math.cos(b) * q) for b in np.linspace(0, 2 * PI, 8)[:-1]], 0.014, 3, 'wood', closed=True, up=A([0, 1.0, 0]), soot=0.3), m=m)
    return p


def windlass():
    r = rng_of(1231)
    p = Piece('windlass', ao_reach=0.7)
    for x in (-0.72, 0.72):
        for s in (-1, 1):
            p.add(upright(1.18, 0.11, 0.11, r, bevel=0.012, drop=('-x',)), m=xf((x, 0, s * 0.38), rx=-s * 17))
        p.add(wet(0.9, 0.12, 0.13, r, bevel=0.012, drop=('-y',)), m=xf((x, 0.06, 0), ry=90))
        p.add(wet(0.3, 0.12, 0.2, r, bevel=0.012), m=xf((x, 1.12, 0), ry=90))
    p.add(tube([(-0.95, 0.98, 0), (0.95, 0.98, 0)], 0.055, 6, 'iron'), tube([(-0.6, 0.98, 0), (0.6, 0.98, 0)], 0.15, 8, 'wet', angle=60))
    p.add([rope([(-0.32 + 0.045 * k, 0.98 + 0.172 * math.sin(a), 0.172 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8)], 0.026, 3) for k in range(8)])
    p.add(rope([(-0.1, 0.98, -0.17), (-0.05, 0.6, -0.5), (0.0, 0.1, -0.95)], 0.024, 4))
    for x, a0 in ((-0.98, 20), (0.98, 48)):
        for k in range(4):
            a = math.radians(a0 + 90 * k)
            p.add(tube([(x, 0.98, 0), (x, 0.98 + 0.56 * math.sin(a), 0.56 * math.cos(a))], [0.032, 0.026], 5, 'wood', tint=0.8))
    return p


def hatch():
    """A trapdoor in the floor, with a ring worn bright."""
    r = rng_of(1237)
    p = Piece('hatch', ao_reach=0.3)
    for i in range(6):
        p.add(wet(1.5, 0.05, 0.245, r, bevel=0.01, drop=('-y',), tint=r.random(), soot=0.1), m=xf((0, 0.025 + r.uniform(0, 0.008), -0.625 + i * 0.25)))
    for x in (-0.5, 0.5):
        p.add(stone((0.1, 0.03, 1.45), r, bevel=0.0, chips=0, drop=('-y',), layer='iron'), m=xf((x, 0.068, 0)))
    for s in (-1, 1):
        p.add(wet(1.8, 0.075, 0.12, r, bevel=0.015, drop=('-y',)), m=xf((0, 0.035, s * 0.82)))
        p.add(wet(1.56, 0.075, 0.12, r, bevel=0.015, drop=('-y',)), m=xf((s * 0.82, 0.035, 0), ry=90))
    return p.add(tube([(0.12 * math.sin(a), 0.085, 0.35 + 0.12 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.02, 4, 'iron', closed=True, up=A([0, 1.0, 0])))


# light -----------------------------------------------------------------------------------------------------------

def ferry_lantern():
    r = rng_of(1249)
    p = Piece('ferry_lantern', ao_reach=0.5)
    p.add(pile(2.5, 0.085, 0.06, 0, 7), m=xf((0, 0, 0), rz=-1.5))
    p.add(wet(0.62, 0.07, 0.07, r, bevel=0.01), m=xf((0.26, 2.36, 0)))
    p.add(tube([(0.05, 2.02, 0), (0.36, 2.32, 0)], 0.022, 4, 'wet'))
    for a in (0, 120, 240):
        p.add(tube([(0, 0.5, 0), (0.0, 0.02, 0.34)], 0.035, 4, 'wet', caps=False), m=xf(ry=a))
    lantern(p, 0.46, 1.98, 0, 1.0, hang=0.36)
    return p


def wall_lantern():
    r = rng_of(1259)
    p = Piece('wall_lantern', ground=False, ao_reach=0.4)
    p.add(wet(0.5, 0.12, 0.05, r, bevel=0.01, drop=('-z',)).moved(xf((0, 2.3, 0.025), rz=90)), tube([(0, 2.46, 0.03), (0, 2.5, 0.25), (0, 2.46, 0.46), (0, 2.40, 0.48)], 0.02, 4, 'iron'), tube([(0, 2.12, 0.04), (0, 2.28, 0.18), (0, 2.48, 0.26)], 0.015, 4, 'iron', caps=False))
    lantern(p, 0, 1.98, 0.47, 1.0, hang=0.34)
    return p


# the mill --------------------------------------------------------------------------------------------------------

def great_wheel():
    """Undershot, 9 m across. The axle runs along z through the origin, so that the game can turn it."""
    r = rng_of(1277)
    p = Piece('great_wheel', ground=False, ao_reach=1.4)
    N, R, W = 20, 4.35, 0.72
    for s in (-1, 1):
        for q, w, h, k in ((R, 0.13, 0.36, N), (R - 1.15, 0.10, 0.20, N)):
            for i in range(k):                                  # felloes, one to a paddle, joints showing
                a, b = 2 * PI * i / k, 2 * PI * (i + 1) / k
                L = 2 * q * math.sin(PI / k)
                mid = (a + b) / 2
                rr = q * math.cos(PI / k)
                p.add(wet(L - 0.015, h, w, r, bevel=0.012, drop=('+x', '-x'), tint=r.random(), soot=0.15), m=xf((math.cos(mid) * rr, math.sin(mid) * rr, s * W), rz=math.degrees(mid) + 90))
        for i in range(8):
            a = 2 * PI * (i + 0.5) / 8
            p.add(wet(R - 0.3, 0.19, 0.13, r, bevel=0.012, drop=('+x', '-x'), tint=r.random()), m=xf((math.cos(a) * R * 0.5, math.sin(a) * R * 0.5, s * (W - 0.02)), rz=math.degrees(a)))
    for i in range(N):
        a = 2 * PI * i / N
        if i == 13:
            continue
        p.add(wet(1.02, 0.06, 2 * W + 0.36, r, bevel=0.012, chips=1, chipsize=0.12, tint=r.random(), soot=0.1), m=xf((math.cos(a) * (R - 0.22), math.sin(a) * (R - 0.22), 0), rz=math.degrees(a)))
    p.add(tube([(0, 0, -1.5), (0, 0, 1.5)], 0.32, 9, 'wet', angle=50))
    for z in (-0.95, -0.45, 0.45, 0.95):
        p.add(tube([(0, 0, z - 0.05), (0, 0, z + 0.05)], 0.36, 9, 'iron', angle=40))
    for i in (2, 7, 11, 16):                                    # weed on the paddles
        a = 2 * PI * i / N
        q = tufts(r, [(0, 0, W * 0.6, 0.5, 0.7)])
        p.add(q, m=xf((math.cos(a) * (R + 0.1), math.sin(a) * (R + 0.1), 0)))
    return p


def cog(r, n, rad, w, teeth, layer='wet'):
    out = [lathe([(rad * 0.72, -w), (rad, -w), (rad, w), (rad * 0.72, w), (rad * 0.72, -w)], 14, layer, angle=30, tint=0.5)]
    for i in range(n):
        a = 2 * PI * i / n
        out.append(wood(0.13, w * 1.1, 0.075, r, bevel=0.0, drop=('-x',), tint=0.9).moved(xf((math.sin(a) * (rad + teeth), 0, math.cos(a) * (rad + teeth)), ry=math.degrees(a) - 90)))
    for a in (0, 90):
        out.append(wood(rad * 1.6, w * 1.3, 0.13, r, bevel=0.0, layer=layer).moved(xf(ry=a + 20)))
    return out


def mill_gear():
    """The spur wheel and the pinion, off their shaft and leaning where they were left."""
    r = rng_of(1279)
    p = Piece('mill_gear', ao_reach=0.7)
    p.add(cog(r, 18, 0.74, 0.07, 0.05), m=xf((-0.1, 0.80, -0.22), rx=72))
    p.add(cog(r, 9, 0.30, 0.09, 0.04), m=xf((0.45, 0.12, 0.42), rx=4))
    p.add(tube([(0.45, 0.0, 0.42), (0.45, 0.42, 0.43)], 0.075, 6, 'iron'))
    return p.add(wet(1.7, 0.16, 0.18, r, bevel=0.02, drop=('-y',)), m=xf((-0.05, 0.08, 0.0)))


def millstone():
    r = rng_of(1283)
    p = Piece('millstone', ao_reach=0.4)
    p.add(lathe([(0.60, 0.0), (0.63, 0.04), (0.63, 0.24), (0.59, 0.30), (0.15, 0.315), (0.13, 0.30), (0.13, 0.12)], 14, 'trim', angle=35, tint=0.6, soot=0.1))
    p.add(lathe([(0.63, 0.10), (0.648, 0.105), (0.648, 0.17), (0.63, 0.175)], 14, 'iron', angle=30), lathe([(0.13, 0.13), (0.0, 0.13)], 8, 'iron', soot=0.9))
    for i in range(9):                                          # the dressing: furrows from the eye to the rim
        a = i * 40
        p.add(quad((-0.012, 0.3135, -0.17), (-0.012, 0.3045, -0.57), (0.012, 0.3045, -0.57), (0.012, 0.3135, -0.17), 'rough', soot=0.9, tint=0, wear=0).moved(xf((0, 0.0015, 0), ry=a) @ xf((0.06, 0, 0))))
    q = p.parts[-9:]
    for part in q:
        orient(part, (0, 1, 0))
    return p


def sacks():
    r = rng_of(1289)
    p = Piece('sacks', ao_reach=0.5)
    for x, y, z, a, b, w in ((-0.34, 0.17, 0.05, 6, 0, 0.62), (0.36, 0.17, -0.02, -9, 0, 0.60), (0.02, 0.45, 0.0, 14, 4, 0.60)):
        m = xf((x, y, z), ry=a, rz=b)
        p.add(cloth((w, 0.33, 0.44), r, bevel=0.10, soot=0.25, tint=r.random(), dye=0, jitter=0.05, segments=2), m=m)
        for s in (-1, 1):
            p.add(cloth((0.09, 0.07, 0.11), r, bevel=0.02, soot=0.35, drop=('-x' if s > 0 else '+x',)), m=m @ xf((s * w / 2, 0.11, 0.13)))
    return p


# what people left ------------------------------------------------------------------------------------------------

def boot_rack():
    r = rng_of(1291)
    p = Piece('boot_rack', ao_reach=0.4)
    for y in (0.14, 0.52):
        p.add(wet(1.6, 0.04, 0.3, r, bevel=0.01), m=xf((0, y, 0)))
    for x in (-0.78, 0.78):
        p.add(upright(0.95, 0.06, 0.3, r, bevel=0.0, drop=('-x',)), m=xf((x, 0, -0.01)))
    p.add(wet(1.7, 0.05, 0.06, r, bevel=0.008), m=xf((0, 0.95, -0.12)))
    for x, y in ((-0.55, 0.54), (-0.05, 0.54), (0.48, 0.54), (-0.35, 0.16), (0.3, 0.16)):
        for s in (-1, 1):
            boot(p, r, xf((x + s * 0.075, y, 0.0), ry=r.uniform(-12, 12), s=0.95 if y > 0.3 else 0.72), soot=0.5)
    return p


def oars():
    r = rng_of(1297)
    p = Piece('oars', ao_reach=0.5)
    for x, a, l in ((-0.3, 4, 2.75), (0.02, -3, 2.6), (0.34, 6, 2.7)):
        m = xf((x, 0, 0.42), rx=-9, rz=a)
        p.add(tube([(0, 0.62, 0), (0, l, 0)], [0.03, 0.026], 5, 'wood', uvrot=90, tint=0.7), slab_cut([(-0.03, 0.75), (-0.075, 0.55), (-0.08, 0.02), (0.08, 0.02), (0.075, 0.55), (0.03, 0.75)], -0.012, 0.012, 'wood', bevel=0.004, uvrot=90, tint=0.95), m=m)
    return p


def ferry_bell():
    r = rng_of(1301)
    p = Piece('ferry_bell', ao_reach=0.5)
    p.add(pile(2.05, 0.09, 0.075, 0, 7), wet(0.75, 0.09, 0.09, r, bevel=0.01).moved(xf((0.24, 1.86, 0))), tube([(0.05, 1.5, 0), (0.42, 1.82, 0)], 0.028, 4, 'wet'))
    for s in (-1, 1):
        p.add(wet(0.95, 0.03, 0.30, r, bevel=0.006), m=xf((0.22, 2.08, s * 0.12), rx=s * 34))
    bell = [(0.165, 1.36), (0.175, 1.38), (0.135, 1.46), (0.105, 1.62), (0.07, 1.72), (0.0, 1.75)]
    p.add(lathe(bell, 9, 'iron', angle=50, dye=GREEN, tint=1.0, soot=0.05, wear=0.8).moved(xf((0.44, 0.03, 0))), lathe([(0.15, 1.38), (0.0, 1.55)], 9, 'iron', flip=True, soot=0.9).moved(xf((0.44, 0.03, 0))))
    p.add(rope([(0.44, 1.5, 0), (0.45, 1.25, 0.02), (0.43, 0.9, 0.03)], 0.016), stone((0.07, 0.08, 0.07), r, bevel=0.015, chips=0, layer='wood').moved(xf((0.43, 0.87, 0.03))))
    p.add(slab_cut(rect(-0.24, 0, 0.24, 0.34), -0.012, 0.012, 'wood', bevel=0.006, tint=1.0).moved(xf((0.0, 0.98, 0.10), rz=-3)))
    return p


def boy_cap():
    """The only one he would wear."""
    p = Piece('boy_cap', ao_reach=0.15)
    p.add(lathe([(0.118, 0.0), (0.122, 0.03), (0.155, 0.055), (0.15, 0.085), (0.09, 0.115), (0.0, 0.122)], 12, 'cloth_bone', dye=3, tint=0.7, wear=0, angle=70, squash=(0.95, 1.08)))
    p.add(ballbutton())
    v = [(math.sin(a) * q, 0.022 - (0.02 if q > 0.15 else 0), math.cos(a) * q * 1.05) for q in (0.115, 0.205) for a in np.linspace(-0.85, 0.85, 7)]
    f = [t for i in range(6) for t in ((i, i + 7, i + 8), (i, i + 8, i + 1))]
    p.add(orient(Part(v, f, 'cloth_bone', dye=3, soot=0.2, tint=0.4, wear=0, angle=70), (0, 1, 0)))
    return p


def ballbutton():
    return lathe([(0.018, 0.118), (0.014, 0.133), (0.0, 0.136)], 6, 'cloth_bone', dye=3, tint=0.9, wear=0)


def sluice():
    """A small sluice: a board in a frame, and a screw to raise it by. Opened when the lamp beside it burns."""
    r = rng_of(1303)
    p = Piece('sluice', ao_reach=0.6)
    for s in (-1, 1):
        p.add(upright(1.75, 0.17, 0.18, r, bevel=0.016, drop=('-x',)), m=xf((s * 0.82, 0, 0)))
    p.add(wet(1.95, 0.16, 0.2, r, bevel=0.018, chips=1), m=xf((0, 1.72, 0)))
    for i in range(3):
        p.add(wet(1.5, 0.24, 0.07, r, bevel=0.012, tint=r.random(), soot=0.35), m=xf((0, 0.13 + i * 0.25, 0.0)))
    p.add(tube([(0, 0.6, 0.045), (0, 2.1, 0.045)], 0.036, 6, 'iron'))
    p.add(tube([(0.25 * math.sin(a), 1.98, 0.045 + 0.25 * math.cos(a)) for a in np.linspace(0, 2 * PI, 13)[:-1]], 0.024, 4, 'iron', closed=True, up=A([0, 1.0, 0]), dye=GREEN, tint=1.0))
    for a in (0, 60, 120):
        p.add(tube([(-0.24, 1.98, 0), (0.24, 1.98, 0)], 0.015, 4, 'iron', caps=False), m=xf((0, 0, 0.045), ry=a))
    for x in (-0.45, 0.45):
        p.add(stone((0.07, 0.72, 0.02), r, bevel=0, chips=0, drop=('-z',), layer='iron').moved(xf((x, 0.4, 0.045))))
    return p.add(tufts(r, [(-0.3, 0.5, 0.04, 0.2, 0.3), (0.55, 0.28, 0.04, 0.12, 0.2)]))


def washing():
    r = rng_of(1307)
    p = Piece('washing', ground=True, ao_reach=0.5)
    for x in (-2.1, 2.1):
        p.add(pile(2.2, 0.055, 0.045, 0, 5), m=xf((x, 0, 0), rz=np.sign(x) * -3))
    line = lambda x: 2.08 - 0.24 * (1 - (x / 2.1) ** 2)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-2.1, 2.1, 9)], 0.012, 3))
    for x, w, l, dye, soot, pale in ((-1.45, 0.62, 1.25, LINEN, 0.15, False), (-0.55, 0.55, 0.8, 0, 0.2, True), (0.35, 0.8, 1.45, LINEN, 0.05, False), (1.35, 0.5, 0.7, 1, 0.45, False)):
        fn = lambda s, t, x=x, w=w, l=l: (x + (s - 0.5) * w * (1 - 0.12 * t), line(x + (s - 0.5) * w) - 0.01 - l * t, 0.07 * t * math.sin(5 * s + 3 * x) + 0.10 * t * t)
        p.add(sheet(fn, 5, 4, (0, 0, 1), two=True, soot=soot, dye=dye, half=1 if pale else 0, tint=0.7))
    return p


WEIR = [deck_a, deck_b, cobble_a, cobble_b, shingle_a, shingle_b, bed, kerb_stone, kerb_timber, river_wall_a, river_wall_b, paling_a, paling_b, log_wall, mill_wall_a, mill_wall_b, cottage_a, cottage_b, cottage_c,
        quay_stone, quay_rope, post_tall, post_low, gateway, sluice_gate, willow, reeds_a, reeds_b, punt, hull, net_curtain, net_rack, net_floats, eel_tank, eel_traps, windlass, hatch, ferry_lantern, wall_lantern,
        great_wheel, mill_gear, millstone, sacks, boot_rack, oars, ferry_bell, boy_cap, sluice, washing]
WEIR_LIMIT = dict(deck_a=120, deck_b=130, cobble_a=140, cobble_b=180, shingle_a=120, shingle_b=180, bed=140, kerb_stone=160, kerb_timber=120, river_wall_a=700, river_wall_b=700, paling_a=500, paling_b=700, log_wall=700,
                  mill_wall_a=500, mill_wall_b=700, cottage_a=600, cottage_b=900, cottage_c=1200, quay_stone=500, quay_rope=500, post_tall=400, post_low=300, gateway=900, sluice_gate=640, willow=7000, reeds_a=300, reeds_b=360,
                  punt=700, hull=900, net_curtain=1500, net_rack=900, net_floats=900, eel_tank=900, eel_traps=900, windlass=900, hatch=400, ferry_lantern=400, wall_lantern=300, great_wheel=3000, mill_gear=900, millstone=300,
                  sacks=700, boot_rack=900, oars=250, ferry_bell=500, boy_cap=200, sluice=600, washing=440)

from kit_yard import YARD_LIMIT, yard as stands  # noqa: E402
WEIR += stands('weir')
WEIR_LIMIT.update(YARD_LIMIT)
from kit_things import renewed  # noqa: E402
WEIR = renewed('weir', WEIR, WEIR_LIMIT)
