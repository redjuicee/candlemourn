"""What can be made better at the Late House (docs/HOME.md, "Mended"): one piece for each thing that is bought, and the two it is without.

Same kitchen, same hands as kit_house.py: things on a wall have their origin at the foot of the wall's face and stand out towards +z, the
rest in the middle of their foot. Named house_*, so that the game takes them for things that throw no shadow in the moon (engine/dungeon.ts)."""
import math

import numpy as np
from kit_house import CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM, cloth, coins, cup, jar, kettle_at, post, sheet
from kit_props import wood
from kit_stone import orient, quad
from mesh import A, PI, Field, Part, Piece, lathe, rng_of, stone, tube, xf


def dyed(profile, sides, dye, pale=False, **kw):
    """Something round in a plain colour."""
    kw.setdefault('angle', 50)
    kw.setdefault('tint', 0.7)
    return lathe(profile, sides, 'cloth_bone', half=1 if pale else 0, dye=dye, wear=0, **kw)


def flat(points, z, dye=0, pale=True, soot=0.0, emit=0.0, tint=0.7):
    """A flat shape on a wall, seen from +z: for pictures."""
    k = len(points)
    return orient(Part([(x, y, z) for x, y in points], [(0, i, i + 1) for i in range(1, k - 1)], 'cloth_bone', half=1 if pale else 0, dye=dye, soot=soot, emit=emit, tint=tint, wear=0), (0, 0, 1))


def disc(x, y, r, n=9, turn=0.0):
    return [(x + r * math.cos(turn + i * 2 * PI / n), y + r * math.sin(turn + i * 2 * PI / n)) for i in range(n)]


# by the hearth ------------------------------------------------------------------------------------------------------

def house_kettle():
    """Copper, on a trivet, with a lid that fits."""
    p = Piece('house_kettle', ao_reach=0.2)
    for i in range(3):
        a = i * 2 * PI / 3 + 0.5
        p.add(tube([(0.15 * math.sin(a), 0, 0.15 * math.cos(a)), (0.13 * math.sin(a), 0.10, 0.13 * math.cos(a))], 0.012, 4, 'iron', tint=0.4))
    p.add(lathe([(0.12, 0.095), (0.16, 0.10), (0.16, 0.115), (0.12, 0.115)], 9, 'iron', tint=0.4, angle=30))
    kw = dict(angle=60, tint=0.9, wear=0, emit=0.07, dye=MUSTARD)
    y = 0.115
    p.add(lathe([(0.13, y), (0.185, y + 0.06), (0.185, y + 0.12), (0.13, y + 0.21), (0.085, y + 0.235), (0.08, y + 0.25), (0.02, y + 0.265), (0.0, y + 0.265)], 12, 'cloth_bone', half=0, **kw))
    p.add(lathe([(0.018, y + 0.262), (0.028, y + 0.285), (0.0, y + 0.305)], 6, 'iron', tint=0.3, angle=40))
    p.add(tube([(0.15, y + 0.07, 0), (0.24, y + 0.12, 0), (0.28, y + 0.22, 0)], [0.036, 0.026, 0.017], 6, 'cloth_bone', half=0, **kw))
    p.add(tube([(-0.10, y + 0.21, 0), (-0.115, y + 0.34, 0), (0, y + 0.40, 0), (0.115, y + 0.34, 0), (0.10, y + 0.21, 0)], 0.013, 5, 'iron', caps=False, tint=0.3))
    return p


def house_bucket():
    """Under the place where it comes through, for as long as it comes through."""
    p = Piece('house_bucket', ao_reach=0.3)
    p.add(lathe([(0.125, 0.0), (0.165, 0.27), (0.15, 0.27), (0.145, 0.19), (0.0, 0.19)], 11, 'wood', uvrot=90, tint=0.6, angle=30, soot=0.15))
    for y, w in ((0.06, 0.137), (0.20, 0.158)):
        p.add(lathe([(w, y), (w + 0.006, y + 0.012), (w + 0.002, y + 0.028)], 11, 'iron', tint=0.9, angle=30))
    p.add(tube([(-0.16, 0.255, 0), (-0.13, 0.18, 0.13), (0, 0.15, 0.185), (0.13, 0.18, 0.13), (0.16, 0.255, 0)], 0.007, 4, 'iron', caps=False, tint=0.8))
    p.add(orient(Part([(x, 0.205, z) for x, z in disc(0, 0, 0.146, 10)], [(0, i, i + 1) for i in range(1, 9)], 'iron', tint=1.0, soot=0.0, wear=0.6), (0, 1, 0)))
    # what missed it
    for x, z, s, q in ((0.06, 0.13, 0.30, 0.3), (-0.20, 0.17, 0.12, 1.1), (0.26, -0.05, 0.09, 2.0)):
        p.add(orient(Part([(x + a * (1 + 0.15 * math.sin(i * 2.3 + q)), 0.004, z + b * 0.8) for i, (a, b) in enumerate(disc(0, 0, s, 10))], [(0, i, i + 1) for i in range(1, 9)], 'iron', tint=0.9, soot=0.55, wear=0.4), (0, 1, 0)))
    return p


def house_table():
    """Two more boards. 2.5 m, laid for six, and nobody has cleared the two cups."""
    r = rng_of(1103)
    p = Piece('house_table', ao_reach=0.6)
    y, z, L = 0.75, -0.46, 2.5
    for i, w in enumerate((0.23, 0.22, 0.25, 0.22)):
        p.add(wood(L - r.uniform(0, 0.03), 0.05, w - 0.006, r, bevel=0.012, drop=('-y',), tint=(0.6, 0.85, 0.5, 0.75)[i]), m=xf((0, y - 0.025, z + w / 2)))
        z += w
    for sx in (-1, 0, 1):
        for sz in (-1, 1):
            p.add(lathe([(0.032, 0), (0.040, 0.10), (0.028, 0.16), (0.046, 0.40), (0.032, 0.50), (0.048, 0.56), (0.048, 0.70)], 6, 'wood', uvrot=90, tint=0.4, angle=40).moved(xf((sx * 1.10, 0, sz * 0.34))))
    for sz in (-1, 1):
        p.add(wood(2.2, 0.09, 0.03, r, bevel=0.0, drop=('+x', '-x')), m=xf((0, 0.655, sz * 0.34)))

    def runner(s, t):
        x = -1.42 + 2.84 * t
        w = 0.17 * (2 * s - 1)
        if abs(x) < 1.24:
            return (x, y + 0.008, w)
        o = abs(x) - 1.24
        return (math.copysign(1.24 + min(0.02, o), x), y + 0.006 - o, w + 0.012 * math.sin(s * 9))
    p.add(sheet(runner, 2, 11, (0, 1, 0), soot=lambda v: 0.05 + 0.5 * (np.abs(np.abs(v[:, 2]) - 0.17) < 0.02), dye=MADDER, tint=0.7, angle=50))
    for i, (x, zz) in enumerate(((-0.80, 0.29), (0.0, 0.30), (0.80, 0.29), (-0.80, -0.29), (0.0, -0.30), (0.80, -0.29))):
        p.add(lathe([(0.06, 0), (0.115, 0.018), (0.10, 0.018), (0.0, 0.010)], 8, 'cloth_bone', half=1, tint=0.8, wear=0, angle=40).moved(xf((x, y, zz))))
        if i % 2 == 0:
            cup(p, x + 0.18, y, zz * 0.86, 1.2)
    for x, w in ((0.42, 1.0), (-0.40, 0.8)):                      # two loaves
        q = lathe([(0.0, -0.13), (0.06, -0.10), (0.085, -0.02), (0.08, 0.06), (0.05, 0.11), (0.0, 0.125)], 7, 'wood', tint=1.0, wear=1.0, emit=0.02, angle=70, squash=(1.0, 0.85))
        p.add(q, m=xf((x, y + 0.055, 0.02), ry=20 * w) @ xf(rz=90, s=w))
    p.add(dyed([(0.05, 0), (0.09, 0.05), (0.085, 0.12), (0.05, 0.17), (0.055, 0.21), (0.0, 0.19)], 8, GREEN).moved(xf((0.02, y, 0.0))))
    # a candle in the middle of it, for the look of the thing
    p.add(lathe([(0.05, 0), (0.055, 0.012), (0.018, 0.02), (0.016, 0.15), (0.0, 0.155)], 7, 'cloth_bone', half=1, tint=1.0, emit=0.12, wear=0, angle=40).moved(xf((-0.12, y, 0.0))))
    return p


def house_chair():
    """With a back. Somebody asked for backs."""
    r = rng_of(1109)
    p = Piece('house_chair', ao_reach=0.4)
    for s in (-1, 1):
        p.add(tube([(s * 0.18, 0, 0.18), (s * 0.175, 0.44, 0.17)], 0.020, 5, 'wood', uvrot=90, tint=0.4))
        p.add(tube([(s * 0.18, 0, -0.20), (s * 0.18, 0.46, -0.18), (s * 0.185, 1.02, -0.25)], [0.021, 0.021, 0.016], 5, 'wood', uvrot=90, tint=0.4))
        p.add(tube([(s * 0.18, 0.2, 0.18), (s * 0.18, 0.2, -0.19)], 0.012, 4, 'wood', caps=False, tint=0.6))
    p.add(tube([(-0.18, 0.24, 0.18), (0.18, 0.24, 0.18)], 0.012, 4, 'wood', caps=False, tint=0.6))
    for y, z in ((0.62, -0.205), (0.77, -0.223), (0.92, -0.243)):
        p.add(wood(0.36, 0.07, 0.018, r, bevel=0.004, drop=('+x', '-x'), tint=0.7), m=xf((0, y, z), rx=-7))
    p.add(wood(0.42, 0.03, 0.40, r, bevel=0.008, tint=0.8), m=xf((0, 0.455, -0.005)))
    p.add(cloth((0.36, 0.06, 0.34), r, bevel=0.025, dye=GREEN, drop=('-y',), jitter=0.1), m=xf((0, 0.50, 0.0)))
    return p


def cat_wool(q):
    """Ginger, with stripes."""
    q.v[:, 1] = np.maximum(q.v[:, 1], 0)
    return q


def house_cat():
    """Round, and not to be moved."""
    p = Piece('house_cat', ao_reach=0.2)
    F = Field((-0.27, -0.03, -0.25), (0.27, 0.27, 0.25), 0.011)
    F.ellipsoid((0.0, 0.075, 0), (0.17, 0.085, 0.145), 0.02)
    F.ellipsoid((-0.05, 0.10, -0.03), (0.11, 0.075, 0.10), 0.04)
    F.ellipsoid((0.125, 0.095, 0.085), (0.062, 0.055, 0.056), 0.02)
    F.ellipsoid((0.165, 0.08, 0.115), (0.03, 0.026, 0.028), 0.015)
    for a, b in (((0.085, 0.125, 0.095), (0.075, 0.175, 0.105)), ((0.135, 0.13, 0.050), (0.142, 0.18, 0.042))):
        F.capsule(a, b, 0.024, 0.006, 0.012)
    F.capsule((-0.12, 0.05, 0.08), (0.0, 0.045, 0.155), 0.034, 0.030, 0.02)
    F.capsule((0.0, 0.045, 0.155), (0.10, 0.04, 0.155), 0.030, 0.018, 0.02)
    p.add(cat_wool(F.mesh(420, 'cloth_bone', half=0, tint=0.9, wear=0, dye=MUSTARD, emit=0.03, cut=lambda v: v[:, 1] < 0.004,
                          soot=lambda v: np.clip(0.05 + 0.65 * (np.sin(np.arctan2(v[:, 2], v[:, 0]) * 9 + v[:, 1] * 12) > 0.45), 0, 0.7))))
    return p


def house_cat_up():
    """Sitting, looking at nothing in particular."""
    p = Piece('house_cat_up', ao_reach=0.2)
    F = Field((-0.16, -0.03, -0.24), (0.16, 0.42, 0.18), 0.0105)
    F.ellipsoid((0, 0.09, -0.04), (0.095, 0.095, 0.115), 0.02)
    F.ellipsoid((0, 0.17, 0.0), (0.066, 0.115, 0.068), 0.05)
    F.ellipsoid((0, 0.292, 0.035), (0.060, 0.052, 0.056), 0.02)
    F.ellipsoid((0, 0.278, 0.080), (0.028, 0.022, 0.024), 0.014)
    for s in (-1, 1):
        F.capsule((s * 0.036, 0.325, 0.03), (s * 0.048, 0.378, 0.022), 0.022, 0.006, 0.012)
        F.capsule((s * 0.032, 0.16, 0.055), (s * 0.034, 0.012, 0.085), 0.024, 0.020, 0.018)
    F.capsule((0.02, 0.03, -0.14), (0.12, 0.022, -0.06), 0.022, 0.020, 0.02)
    F.capsule((0.12, 0.022, -0.06), (0.12, 0.020, 0.07), 0.020, 0.012, 0.02)
    p.add(cat_wool(F.mesh(420, 'cloth_bone', half=0, tint=0.9, wear=0, dye=MUSTARD, emit=0.03, cut=lambda v: v[:, 1] < 0.004,
                          soot=lambda v: np.clip(0.05 + 0.65 * (np.sin(v[:, 1] * 62 + np.abs(v[:, 0]) * 18) > 0.5) * (v[:, 2] < 0.05), 0, 0.7))))
    return p


def house_dresser():
    """Plates stand in three rows; the game puts as many there as there are."""
    r = rng_of(1117)
    p = Piece('house_dresser', ao_reach=0.6)
    W, D = 1.36, 0.42
    p.add(wood(W, 0.10, D, r, bevel=0.012, drop=('-y',), soot=0.3, tint=0.3), m=xf((0, 0.05, 0)))
    for s in (-1, 1):
        p.add(post(0.76, 0.05, D, r, drop=('-x',), tint=0.5), m=xf((s * (W / 2 - 0.025), 0.10, 0)))
        p.add(post(1.18, 0.035, 0.20, r, drop=('-x',), tint=0.5), m=xf((s * (W / 2 - 0.03), 0.90, -0.10)))
        for y in (0.36, 0.70):                                    # two doors, two drawers
            h = 0.44 if y < 0.5 else 0.15
            p.add(wood(W / 2 - 0.06, h, 0.03, r, bevel=0.018, drop=('-z',), tint=0.7 if s > 0 else 0.55), m=xf((s * (W / 4 - 0.012), y, D / 2 - 0.012)))
            p.add(lathe([(0.012, 0), (0.022, 0.02), (0.0, 0.032)], 6, 'iron', tint=1.0, wear=1.0).moved(xf((s * (0.09 if y < 0.5 else W / 4), y + (0.05 if y < 0.5 else 0), D / 2 + 0.002)) @ xf(rx=90)))
    p.add(orient(quad((-W / 2, 0.1, D / 2 - 0.03), (W / 2, 0.1, D / 2 - 0.03), (W / 2, 0.86, D / 2 - 0.03), (-W / 2, 0.86, D / 2 - 0.03), 'wood', soot=0.6), (0, 0, 1)))
    p.add(wood(W + 0.08, 0.045, D + 0.06, r, bevel=0.013, chips=1, tint=0.85), m=xf((0, 0.88, 0.01)))
    p.add(orient(quad((-W / 2, 0.9, -D / 2 + 0.02), (W / 2, 0.9, -D / 2 + 0.02), (W / 2, 2.08, -D / 2 + 0.02), (-W / 2, 2.08, -D / 2 + 0.02), 'wood', uvrot=90, soot=0.45, tint=0.4), (0, 0, 1)))
    for y in SHELVES[1:]:
        p.add(wood(W - 0.06, 0.03, 0.19, r, bevel=0.006, drop=('+x', '-x'), tint=0.7), m=xf((0, y - 0.015, -0.10)))
        p.add(wood(W - 0.06, 0.022, 0.018, r, bevel=0.0, drop=('+x', '-x'), tint=0.9), m=xf((0, y + 0.035, -0.012)))
    p.add(wood(W + 0.10, 0.06, 0.28, r, bevel=0.015, tint=0.8), m=xf((0, 2.10, -0.08)))
    # on the board of it: a jug, a folded cloth
    p.add(dyed([(0.055, 0), (0.085, 0.07), (0.05, 0.16), (0.06, 0.20), (0.0, 0.18)], 8, INDIGO).moved(xf((0.52, 0.905, 0.10))))
    p.add(cloth((0.24, 0.05, 0.18), r, bevel=0.018, pale=True, drop=('-y',)), m=xf((-0.50, 0.93, 0.10), ry=8))
    return p


SHELVES = (0.905, 1.27, 1.66)                                       # what plates stand on: the same numbers as DRESSER in src/world/furnish.ts


def house_plate():
    """Standing on edge, leaning back. Its foot is the origin."""
    p = Piece('house_plate', ground=False, ao_reach=0.08)
    m = xf((0, 0.0, 0.0), rx=-12) @ xf((0, 0.098, 0)) @ xf(rx=90)
    p.add(lathe([(0.0, 0.016), (0.055, 0.016), (0.066, 0.010)], 10, 'cloth_bone', half=1, tint=1.0, wear=0, angle=30), m=m)
    p.add(lathe([(0.066, 0.010), (0.098, 0.018)], 10, 'cloth_bone', half=1, dye=INDIGO, tint=0.9, wear=0, angle=30), m=m)
    p.add(lathe([(0.098, 0.018), (0.090, 0.006), (0.0, 0.0)], 10, 'cloth_bone', half=1, tint=0.6, wear=0, angle=30), m=m)
    return p


def house_sign():
    """Over the door: a candle and a moon. It hangs on the inside as well, so that whoever is going out has seen it."""
    r = rng_of(1123)
    p = Piece('house_sign', wall=True, ground=False, ao_reach=0.3)
    y, w, h = 2.80, 1.10, 0.46
    p.add(wood(w, h, 0.045, r, bevel=0.014, drop=('-z',), soot=0.55, tint=0.2), m=xf((0, y, 0.10)))
    for s in (-1, 1):
        p.add(wood(w + 0.05, 0.045, 0.06, r, bevel=0.010, tint=0.9), m=xf((0, y + s * h / 2, 0.105)))
        p.add(wood(h, 0.045, 0.06, r, bevel=0.010, drop=('+x', '-x'), tint=0.9), m=xf((s * w / 2, y, 0.105), rz=90))
        p.add(tube([(s * 0.40, y + h / 2, 0.10), (s * 0.40, 3.40, 0.03)], 0.010, 4, 'iron', caps=False, tint=0.8))
    z = 0.128
    p.add(flat([(-0.5, y - 0.20), (0.5, y - 0.20), (0.5, y + 0.20), (-0.5, y + 0.20)], z, INDIGO, False, tint=0.3))
    # the moon, with a piece out of it
    a, b = np.radians(np.linspace(60, 300, 9)), np.radians(np.linspace(285, 75, 8))
    for i in range(8):
        k = i / 7
        o = [(0.27 + 0.135 * math.cos(t), y + 0.135 * math.sin(t)) for t in (a[i], a[i + 1])]
        q = [(0.33 + 0.125 * math.cos(t), y + 0.118 * math.sin(t)) for t in np.radians((75 + 210 * (i + 1) / 8, 75 + 210 * i / 8))]
        p.add(flat(o + q, z + 0.004, MUSTARD, True, emit=0.10))
    # the candle
    p.add(flat([(-0.31, y - 0.15), (-0.21, y - 0.15), (-0.21, y + 0.03), (-0.25, y + 0.045), (-0.31, y + 0.025)], z + 0.004, LINEN, True, emit=0.05))
    p.add(flat([(-0.35, y - 0.17), (-0.17, y - 0.17), (-0.17, y - 0.145), (-0.35, y - 0.145)], z + 0.006, MUSTARD, False))
    p.add(flat([(-0.262, y + 0.055), (-0.225, y + 0.09), (-0.232, y + 0.125), (-0.262, y + 0.185), (-0.29, y + 0.125), (-0.297, y + 0.09)], z + 0.006, MUSTARD, True, emit=0.75))
    for x, dy in ((-0.05, 0.10), (0.04, -0.08), (-0.42, 0.13), (0.45, 0.14)):
        p.add(flat(disc(x, y + dy, 0.014, 4), z + 0.004, LINEN, True, emit=0.2))
    return p


# Bess's -------------------------------------------------------------------------------------------------------------

def house_boards():
    """Nailed over the back window until somebody has the money for glass."""
    r = rng_of(1129)
    p = Piece('house_boards', wall=True, ground=False, ao_reach=0.3)
    for i, (y, a, w) in enumerate(((1.37, 1.5, 1.34), (1.62, -2.0, 1.40), (1.90, 2.5, 1.32), (2.16, -1.0, 1.42), (2.44, 3.0, 1.36))):
        p.add(wood(w, 0.20, 0.03, r, bevel=0.007, chips=1, chipsize=0.05, drop=('-z',), tint=(0.3, 0.7, 0.5, 0.9, 0.4)[i], soot=0.2), m=xf((0.02 * (-1) ** i, y, 0.045), rz=a))
        for s in (-1, 1):
            p.add(stone((0.022, 0.022, 0.012), r, bevel=0.0, chips=0, drop=('-z',), layer='iron', tint=1.0), m=xf((s * (w / 2 - 0.07), y + s * math.sin(math.radians(a)) * w / 2, 0.066)))
    p.add(wood(1.52, 0.13, 0.03, r, bevel=0.007, drop=('-z',), tint=0.6), m=xf((0.0, 1.90, 0.078), rz=52))
    # a rag where the wind finds a way
    p.add(cloth((0.20, 0.07, 0.06), r, bevel=0.02, dye=INDIGO, jitter=0.2), m=xf((0.30, 1.76, 0.06), rz=12))
    return p


def leaf_bush(p, r, x, y, z, s, n, dye=GREEN):
    """A handful of leaves, each folded once."""
    for i in range(n):
        a, up = i * 2.4 + r.uniform(-0.3, 0.3), 0.2 + 0.8 * ((i * 0.37) % 1)
        d = s * (1.05 - 0.55 * up)
        cx, cy, cz = x + d * math.sin(a), y + s * 1.35 * up, z + d * math.cos(a)
        t = (math.cos(a) * s * 0.42, 0, -math.sin(a) * s * 0.42)
        o = (math.sin(a) * s * 0.55, s * 0.30, math.cos(a) * s * 0.55)
        v = [(cx - o[0] * 0.6, cy - o[1], cz - o[2] * 0.6), (cx + t[0], cy, cz + t[2]), (cx + o[0], cy + o[1] * 0.5, cz + o[2]), (cx - t[0], cy, cz - t[2])]
        q = orient(Part(v, [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, dye=dye, tint=r.random(), soot=0.12 * r.random(), wear=0, angle=20), (math.sin(a) * 0.5, 1, math.cos(a) * 0.5))
        p.add(q)


def blossom(p, x, y, z, s, dye, emit=0.05):
    p.add(dyed([(0.0, -s * 0.5), (s, 0.0), (s * 0.7, s * 0.55), (0.0, s * 0.8)], 6, dye, emit=emit, tint=1.0).moved(xf((x, y, z))))


def house_sill():
    """Three pots of geraniums on the sill, and curtains that Bess had the ends of."""
    r = rng_of(1151)
    p = Piece('house_sill', wall=True, ground=False, ao_reach=0.2)
    y = 1.268
    for i, x in enumerate((-0.34, 0.02, 0.36)):
        p.add(dyed([(0.052, 0.0), (0.075, 0.10), (0.085, 0.10), (0.085, 0.125), (0.068, 0.125), (0.0, 0.11)], 8, MADDER, soot=0.25, angle=30).moved(xf((x, y, 0.03))))
        leaf_bush(p, r, x, y + 0.12, 0.04, 0.105, 13)
        for k in range(4):
            a = k * 2.1 + i
            blossom(p, x + 0.085 * math.sin(a), y + 0.27 + 0.05 * (k % 2) + 0.02 * i, 0.05 + 0.06 * math.cos(a), 0.034, LINEN if i == 1 else MADDER)
    for s in (-1, 1):
        def fn(a, t, s=s):
            w = 0.34 * (1 - 0.45 * math.sin(PI * min(1, t * 1.1)))
            return (s * (0.72 - w * (1 - a)), 2.66 - 1.30 * t, 0.055 + 0.022 * math.sin(a * 15) + 0.01)
        p.add(sheet(fn, 7, 5, (0, 0, 1), dye=MUSTARD, half=1, tint=0.8, soot=0.05))
        p.add(tube([(s * 0.45, 2.10, 0.085), (s * 0.58, 2.06, 0.10), (s * 0.72, 2.12, 0.06)], 0.014, 4, 'cloth_bone', half=0, dye=MADDER, wear=0))
    p.add(tube([(-0.80, 2.675, 0.06), (0.80, 2.675, 0.06)], 0.013, 5, 'iron', tint=0.7))
    return p


def house_ragrug():
    """Round and round, out of everybody. 2.3 x 1.7 m."""
    r = rng_of(1153)
    p = Piece('house_ragrug', ao_reach=0.1, ground=False)
    rings = [(MADDER, 0), (CHARCOAL, 0), (LINEN, 1), (INDIGO, 0), (MUSTARD, 1), (CHARCOAL, 0), (GREEN, 0), (LINEN, 1), (MADDER, 0), (PLUM, 0)]
    n, N = 26, len(rings)
    for k, (dy, pale) in enumerate(rings):
        a0, a1 = 1 - k / N, 1 - (k + 1) / N
        v, f = [], []
        for i in range(n):
            t = i * 2 * PI / n
            w = 1 + 0.012 * math.sin(3 * t + 1)
            for q, y in ((a0, 0.008 if k else 0.004), (a1, 0.014)):
                v.append(((0.30 + 0.85 * q) * math.cos(t) * w if q > 0.001 else 0.30 * math.cos(t) * (abs(math.cos(t)) > 0.3), y, 0.85 * q * math.sin(t) * w))
        for i in range(n):
            a, b = 2 * i, 2 * ((i + 1) % n)
            f += [(a, b, b + 1), (a, b + 1, a + 1)]
        p.add(orient(Part(v, f, 'cloth_bone', half=pale, dye=dy, soot=0.10, tint=r.random(), wear=0, angle=40), (0, 1, 0)))
    return p


def house_bed():
    """By the low wall. 1.95 m along x, the head at -x; a grey blanket until there is a quilt."""
    r = rng_of(1163)
    p = Piece('house_bed', ao_reach=0.5)
    L, D = 1.95, 0.92
    for sx, h in ((-1, 0.98), (1, 0.62)):
        for sz in (-1, 1):
            p.add(lathe([(0.035, 0), (0.042, 0.10), (0.030, 0.18), (0.040, h - 0.12), (0.028, h - 0.07), (0.045, h - 0.03), (0.0, h + 0.02)], 6, 'wood', uvrot=90, tint=0.4, angle=40).moved(xf((sx * L / 2, 0, sz * D / 2))))
        for y in (0.42, 0.42 + (h - 0.50) / 2, h - 0.12):
            p.add(wood(D - 0.04, 0.10, 0.03, r, bevel=0.006, drop=('+x', '-x'), tint=0.7), m=xf((sx * L / 2, y, 0), ry=90))
    for sz in (-1, 1):
        p.add(wood(L - 0.04, 0.13, 0.035, r, bevel=0.006, drop=('+x', '-x'), tint=0.6), m=xf((0, 0.32, sz * (D / 2 - 0.01))))
    p.add(cloth((L - 0.08, 0.17, D - 0.06), r, bevel=0.05, pale=True, soot=0.1, drop=('-y',), segments=2), m=xf((0, 0.43, 0)))
    p.add(cloth((0.36, 0.13, 0.62), r, bevel=0.05, pale=True, dye=LINEN, jitter=0.12, segments=2), m=xf((-0.72, 0.56, 0.0), rz=9))

    def blanket(s, t):
        z = (2 * t - 1) * 0.62
        x = -0.40 + 1.33 * s
        e = max(0, abs(z) - 0.45)
        return (x, 0.535 - e * 1.2 + 0.010 * math.sin(s * 11 + t * 7), math.copysign(min(abs(z), 0.45 + 0.03 * (e > 0)), z))
    p.add(sheet(blanket, 6, 10, (0, 1, 0), dye=CHARCOAL, half=1, tint=0.6, angle=60))
    return p


def house_quilt():
    """Six colours in squares, thrown over the bed. Same origin as house_bed."""
    p = Piece('house_quilt', ground=False, ao_reach=0.12)
    dyes = [(MADDER, 0), (LINEN, 1), (GREEN, 0), (MUSTARD, 1), (INDIGO, 0), (PLUM, 0)]

    def at(s, t):
        z = (2 * t - 1) * 0.70
        x = -0.36 + 1.30 * s
        e = max(0, abs(z) - 0.46)
        return (x, 0.553 - e * 1.15 + 0.012 * math.sin(s * 9 + t * 5), math.copysign(min(abs(z), 0.46 + 0.035 * (e > 0) + 0.02 * e), z))
    nx, nz = 8, 10
    for k, (dy, pale) in enumerate(dyes):
        v, f = [], []
        for i in range(nx):
            for j in range(nz):
                if (i + 2 * j + (i // 3)) % 6 != k:
                    continue
                b = len(v)
                g = 0.0
                v += [at((i + g) / nx, (j + g) / nz), at((i + 1 - g) / nx, (j + g) / nz), at((i + 1 - g) / nx, (j + 1 - g) / nz), at((i + g) / nx, (j + 1 - g) / nz)]
                f += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
        q = Part(v, f, 'cloth_bone', half=pale, dye=dy, tint=0.7, soot=0.04, wear=0, angle=60)
        p.add(orient(q, (0, 1, 0)))
    # the fold at the top of it
    p.add(cloth((0.13, 0.035, 0.95), rng_of(5), bevel=0.014, pale=True, dye=LINEN, drop=('-y',)), m=xf((-0.42, 0.565, 0)))
    return p


# Tobit's ------------------------------------------------------------------------------------------------------------

def glints(p, r, x0, x1, y, z0, z1, n):
    """Small things worth having, on dark cloth."""
    for i in range(n):
        x, z = x0 + (x1 - x0) * (i + 0.5) / n, z0 + (z1 - z0) * (0.3 + 0.4 * (i % 2))
        k = i % 4
        if k == 0:                                                 # a ring, standing up in a fold
            p.add(tube([(x + 0.024 * math.cos(t), y + 0.026 + 0.024 * math.sin(t), z) for t in np.arange(7) * 2 * PI / 7], 0.006, 4, 'iron', closed=True, up=(0, 0, 1), tint=1.0, wear=1.0, emit=0.12))
        elif k == 1:                                               # a stone in a setting
            p.add(dyed([(0.030, 0), (0.026, 0.014), (0.0, 0.03)], 6, (MADDER, GREEN, INDIGO)[i % 3], emit=0.10, tint=1.0).moved(xf((x, y, z))))
        elif k == 2:                                               # a small bell
            p.add(lathe([(0.034, 0), (0.030, 0.03), (0.014, 0.05), (0.0, 0.055)], 7, 'iron', tint=1.0, wear=1.0, emit=0.08, angle=50).moved(xf((x, y, z))))
        else:
            coins(p, r, x, y, z, 3, 0.03, 0.018, 6)


def frame_of(p, w, d, y0, y1, rad=0.010):
    """Brass edges where the glass is let in. The glass itself cannot be seen, which is what Tobit paid for."""
    kw = dict(layer='iron', tint=1.0, wear=1.0, emit=0.05)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(tube([(sx * w / 2, y0, sz * d / 2), (sx * w / 2, y1, sz * d / 2)], rad, 4, caps=False, turn=PI / 4, **kw))
    for y in (y0, y1):
        for s in (-1, 1):
            p.add(tube([(-w / 2, y, s * d / 2), (w / 2, y, s * d / 2)], rad, 4, turn=PI / 4, **kw))
            p.add(tube([(s * w / 2, y, -d / 2), (s * w / 2, y, d / 2)], rad, 4, turn=PI / 4, **kw))


def streaks(p, w, d, y0, y1):
    """Light caught in the panes: a few slanting lines, all there is of the glass."""
    for x, l in ((-0.30, 0.8), (-0.22, 0.5), (0.18, 0.7)):
        a, b = y0 + (y1 - y0) * (0.5 - l / 2), y0 + (y1 - y0) * (0.5 + l / 2)
        p.add(orient(Part([(x * w, a, d / 2 + 0.004), (x * w + 0.004, a, d / 2 + 0.004), (x * w + 0.004 + (b - a) * 0.35, b, d / 2 + 0.004), (x * w + (b - a) * 0.35, b, d / 2 + 0.004)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, dye=LINEN, emit=0.05, wear=0), (0, 0, 1)))


def house_case():
    """Stands on a counter. 0.72 m wide."""
    r = rng_of(1171)
    p = Piece('house_case', ao_reach=0.2)
    w, d = 0.72, 0.34
    p.add(wood(w + 0.05, 0.05, d + 0.05, r, bevel=0.012, drop=('-y',), tint=0.3), m=xf((0, 0.025, 0)))
    p.add(cloth((w - 0.02, 0.03, d - 0.02), r, bevel=0.010, dye=PLUM, drop=('-y',), jitter=0.0, soot=0.15), m=xf((0, 0.06, 0)))
    glints(p, r, -w / 2 + 0.05, w / 2 - 0.05, 0.075, -d / 2, d / 2, 7)
    frame_of(p, w, d, 0.055, 0.28)
    streaks(p, w, d, 0.07, 0.27)
    return p


def house_case_tall():
    """On its own feet, with a lock. 0.84 x 0.44 m, 1.75 m tall."""
    r = rng_of(1181)
    p = Piece('house_case_tall', ao_reach=0.4)
    w, d = 0.80, 0.40
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(stone((0.06, 0.12, 0.06), r, bevel=0.012, chips=0, drop=('-y', '+y'), layer='wood', tint=0.3), m=xf((sx * (w / 2 - 0.03), 0.06, sz * (d / 2 - 0.03))))
    p.add(wood(w + 0.04, 0.42, d + 0.03, r, bevel=0.018, drop=('-y',), tint=0.4), m=xf((0, 0.33, 0)))
    for s in (-1, 1):
        p.add(wood(w / 2 - 0.06, 0.30, 0.02, r, bevel=0.012, drop=('-z',), tint=0.8), m=xf((s * w / 4, 0.33, d / 2 + 0.018)))
    p.add(stone((0.05, 0.07, 0.015), r, bevel=0.004, chips=0, drop=('-z',), layer='iron', tint=1.0, wear=1.0), m=xf((0, 0.36, d / 2 + 0.028)))
    p.add(orient(quad((-w / 2, 0.54, -d / 2 + 0.01), (w / 2, 0.54, -d / 2 + 0.01), (w / 2, 1.60, -d / 2 + 0.01), (-w / 2, 1.60, -d / 2 + 0.01), 'cloth_bone', half=0, dye=PLUM, soot=0.25, wear=0), (0, 0, 1)))
    for i, y in enumerate((0.545, 0.90, 1.25)):
        p.add(cloth((w - 0.03, 0.025, d - 0.03), r, bevel=0.0, dye=PLUM, jitter=0.0, soot=0.1), m=xf((0, y + 0.012, 0)))
        glints(p, r, -w / 2 + 0.06, w / 2 - 0.06, y + 0.026, -d / 2, d / 2, 5 + (i % 2))
    frame_of(p, w, d, 0.55, 1.60, 0.013)
    streaks(p, w, d, 0.62, 1.52)
    p.add(wood(w + 0.10, 0.06, d + 0.09, r, bevel=0.018, tint=0.6), m=xf((0, 1.64, 0)))
    p.add(wood(w - 0.10, 0.07, d - 0.10, r, bevel=0.020, tint=0.8), m=xf((0, 1.70, 0)))
    return p


CLOCK = 2.08                                                         # the middle of the face: CLOCK in src/world/furnish.ts


def house_clock():
    """On the wall. The hands and the pendulum are pieces of their own, because it goes."""
    r = rng_of(1187)
    p = Piece('house_clock', wall=True, ground=False, ao_reach=0.3)
    y = CLOCK
    p.add(wood(0.44, 0.46, 0.16, r, bevel=0.018, drop=('-z',), tint=0.4), m=xf((0, y, 0.09)))
    p.add(wood(0.52, 0.05, 0.22, r, bevel=0.014, drop=('-z',), tint=0.8), m=xf((0, y + 0.25, 0.10)))
    for s in (-1, 1):                                              # a gable, and a case for the pendulum
        p.add(wood(0.32, 0.05, 0.18, r, bevel=0.012, drop=('-z',), tint=0.7), m=xf((s * 0.125, y + 0.335, 0.10), rz=-s * 33))
        p.add(post(0.62, 0.035, 0.13, r, drop=('-x', '-z'), tint=0.6), m=xf((s * 0.15, y - 0.84, 0.07)))
    p.add(orient(Part([(-0.24, y + 0.27, 0.15), (0.24, y + 0.27, 0.15), (0, y + 0.42, 0.15)], [(0, 1, 2)], 'wood', soot=0.3, tint=0.4), (0, 0, 1)))
    p.add(orient(quad((-0.15, y - 0.84, 0.02), (0.15, y - 0.84, 0.02), (0.15, y - 0.22, 0.02), (-0.15, y - 0.22, 0.02), 'wood', soot=0.75), (0, 0, 1)))
    p.add(wood(0.36, 0.05, 0.16, r, bevel=0.012, drop=('-z',), tint=0.8), m=xf((0, y - 0.85, 0.085)))
    p.add(lathe([(0.185, 0), (0.195, 0.015), (0.175, 0.025)], 16, 'iron', tint=1.0, wear=1.0, emit=0.05, angle=30).moved(xf((0, y, 0.165)) @ xf(rx=90)))
    p.add(flat(disc(0, y, 0.178, 16), 0.176, LINEN, True, emit=0.10, tint=0.9))
    for i in range(12):
        a, k = i * PI / 6, 0.030 if i % 3 == 0 else 0.018
        s, c = math.sin(a), math.cos(a)
        w = 0.010 if i % 3 == 0 else 0.006
        p.add(flat([(s * 0.165 + c * w, y + c * 0.165 - s * w), (s * 0.165 - c * w, y + c * 0.165 + s * w), (s * (0.165 - k) - c * w, y + c * (0.165 - k) + s * w), (s * (0.165 - k) + c * w, y + c * (0.165 - k) - s * w)], 0.180, CHARCOAL, False, soot=0.8))
    return p


def house_hand():
    """The long hand; the short one is the same at a smaller size. The axle is the origin, and it points up."""
    p = Piece('house_hand', ground=False, ao_reach=0.05)
    p.add(flat([(-0.007, -0.03), (0.007, -0.03), (0.010, 0.09), (0, 0.145), (-0.010, 0.09)], 0.0, CHARCOAL, False, soot=0.9))
    p.add(flat(disc(0, 0, 0.014, 6), 0.002, CHARCOAL, False, soot=0.7))
    return p


def house_pendulum():
    """Hangs from its origin."""
    p = Piece('house_pendulum', ground=False, ao_reach=0.05)
    p.add(tube([(0, 0, 0), (0, -0.44, 0)], 0.006, 4, 'iron', tint=1.0))
    p.add(lathe([(0.0, -0.012), (0.055, -0.006), (0.055, 0.006), (0.0, 0.014)], 12, 'iron', tint=1.0, wear=1.0, emit=0.16, angle=40).moved(xf((0, -0.47, 0)) @ xf(rx=90)))
    return p


def picture(name, seed, w, h, paint):
    """A frame on a nail. The middle of the picture is the origin; `paint` puts flat shapes on it."""
    r = rng_of(seed)
    p = Piece(name, wall=True, ground=False, ao_reach=0.15)
    for s in (-1, 1):
        p.add(wood(w + 0.07, 0.05, 0.045, r, bevel=0.010, drop=('-z',), tint=0.85, wear=0.6), m=xf((0, s * h / 2, 0.03)))
        p.add(wood(h, 0.05, 0.045, r, bevel=0.010, drop=('-z', '+x', '-x'), tint=0.7, wear=0.6), m=xf((s * w / 2, 0, 0.03), rz=90))
    p.add(paint(w / 2, h / 2, 0.022))
    return p


def ground(w, h, z, sky, land, at=-0.4, **kw):
    return [flat([(-w, -h), (w, -h), (w, h), (-w, h)], z, *sky), flat([(-w, -h), (w, -h), (w, h * at), (0.2 * w, h * (at + 0.16)), (-w, h * (at - 0.05))], z + 0.002, *land)]


def house_picture_abbey():
    """What was in Osmer's hands: the long snuffer, and somebody's candle."""
    def paint(w, h, z):
        q = ground(w, h, z, (PLUM, False), (CHARCOAL, False))
        q += [flat([(-0.035, -0.12), (0.035, -0.12), (0.035, 0.03), (-0.035, 0.04)], z + 0.004, LINEN, True, emit=0.05), flat([(0, 0.045), (0.022, 0.085), (0, 0.14), (-0.022, 0.085)], z + 0.006, MUSTARD, True, emit=0.7)]
        q += [flat([(0.05, -0.16), (0.066, -0.16), (0.136, 0.13), (0.12, 0.13)], z + 0.006, LINEN, True, soot=0.3), flat([(0.09, 0.10), (0.17, 0.08), (0.14, 0.17)], z + 0.008, MUSTARD, False, emit=0.05)]
        return q
    return picture('house_picture_abbey', 1201, 0.40, 0.46, paint)


def house_picture_weir():
    """What was in Hester's: a boy's cap. Behind it the river, going by."""
    def paint(w, h, z):
        q = ground(w, h, z, (LINEN, True, 0.25), (INDIGO, False), 0.05)
        for i, y in enumerate((-0.02, -0.08, -0.14)):
            q.append(flat([(-w, y - 0.008), (0, y + 0.012), (w, y - 0.004), (w, y + 0.010), (0, y + 0.026), (-w, y + 0.006)], z + 0.004, LINEN, True, soot=0.2 + 0.1 * i))
        q += [flat([(-0.10, -0.03), (0.09, -0.03), (0.085, 0.045), (0.03, 0.085), (-0.05, 0.08), (-0.095, 0.03)], z + 0.008, MADDER, False), flat([(0.06, -0.035), (0.155, -0.045), (0.14, -0.015), (0.06, 0.0)], z + 0.010, MADDER, False, soot=0.5)]
        return q
    return picture('house_picture_weir', 1213, 0.46, 0.40, paint)


def house_picture_field():
    """What was in Harvey's: the scythe. And all that corn."""
    def paint(w, h, z):
        q = ground(w, h, z, (MADDER, False), (MUSTARD, True), -0.05)
        q += [flat(disc(-0.10, 0.10, 0.055, 9), z + 0.003, MUSTARD, True, emit=0.35)]
        q += [flat([(0.10, -0.17), (0.118, -0.17), (0.055, 0.14), (0.038, 0.14)], z + 0.006, CHARCOAL, False), flat([(0.045, 0.12), (-0.05, 0.135), (-0.14, 0.07), (-0.05, 0.095), (0.045, 0.085)], z + 0.008, LINEN, True, emit=0.04)]
        return q
    return picture('house_picture_field', 1217, 0.40, 0.46, paint)


def house_picture_school():
    """What was in Miss Allbright's: the landing lamp, with nine small windows over the water."""
    def paint(w, h, z):
        q = ground(w, h, z, (INDIGO, False), (CHARCOAL, False), -0.25)
        for i in range(9):
            x = -0.19 + 0.0475 * i
            q.append(flat([(x - 0.009, -0.035), (x + 0.009, -0.035), (x + 0.009, -0.012), (x - 0.009, -0.012)], z + 0.004, MUSTARD, True, emit=0.5))
        q += [flat([(-0.012, -0.15), (0.012, -0.15), (0.010, 0.03), (-0.010, 0.03)], z + 0.006, LINEN, True, soot=0.3), flat([(-0.045, 0.03), (0.045, 0.03), (0.035, 0.115), (-0.035, 0.115)], z + 0.008, MUSTARD, True, emit=0.65), flat([(-0.055, 0.115), (0.055, 0.115), (0, 0.155)], z + 0.008, CHARCOAL, False)]
        return q
    return picture('house_picture_school', 1223, 0.46, 0.40, paint)


def house_picture_all():
    """Everybody. Six coats in a row, four behind them, and somebody in a chair."""
    def paint(w, h, z):
        q = ground(w, h, z, (LINEN, True, 0.3), (GREEN, False), -0.55)
        coat = lambda x, y, s, dye, pale, k: [flat([(x - 0.036 * s, y), (x + 0.036 * s, y), (x + 0.022 * s, y + 0.12 * s), (x - 0.022 * s, y + 0.12 * s)], z + k, dye, pale, soot=0.05), flat(disc(x, y + 0.145 * s, 0.022 * s, 7), z + k + 0.001, LINEN, True, emit=0.03)]
        for i, d in enumerate((CHARCOAL, INDIGO, MADDER, MUSTARD)):
            q += coat(-0.24 + 0.16 * i, -0.02, 0.9, d, False, 0.004)
        for i, (d, pale) in enumerate(((MADDER, 0), (INDIGO, 0), (GREEN, 0), (MUSTARD, 1), (PLUM, 0), (CHARCOAL, 0))):
            q += coat(-0.32 + 0.105 * i, -0.13, 1.05, d, bool(pale), 0.008)
        q += [flat([(0.27, -0.14), (0.38, -0.14), (0.38, 0.07), (0.36, 0.09), (0.29, 0.02)], z + 0.008, GREEN, False, soot=0.3)] + coat(0.315, -0.12, 0.85, LINEN, True, 0.012)
        return q
    return picture('house_picture_all', 1229, 0.86, 0.46, paint)


def house_bell():
    """On a curl of iron over the door, where the top of it catches."""
    p = Piece('house_bell', wall=True, ground=False, ao_reach=0.15)
    a = np.linspace(0, 1, 9)
    y = 2.40
    p.add(tube([(-0.02 + 0.11 * math.sin(t * 4.2) * (1 - 0.3 * t), y + 0.10 * math.cos(t * 4.2), 0.09 + 0.10 * t) for t in a], [0.010] * 8 + [0.006], 4, 'iron', tint=0.7))
    p.add(tube([(-0.02, y + 0.10, 0.0), (-0.02, y + 0.10, 0.09)], 0.012, 4, 'iron', tint=0.7))
    b = (-0.02 + 0.11 * math.sin(4.2) * 0.7, y + 0.10 * math.cos(4.2), 0.19)
    p.add(lathe([(0.082, 0), (0.070, 0.02), (0.052, 0.07), (0.040, 0.10), (0.012, 0.115), (0.010, 0.135)], 10, 'iron', tint=1.0, wear=1.0, emit=0.12, angle=50).moved(xf((b[0], b[1] - 0.14, b[2]))))
    p.add(lathe([(0.0, -0.02), (0.018, 0.0), (0.0, 0.02)], 6, 'iron', tint=0.5).moved(xf((b[0], b[1] - 0.145, b[2]))))
    return p


# Maud's -------------------------------------------------------------------------------------------------------------

def house_dips():
    """Three dozen on a rack, drying straight. 1.6 m along x, seen from both sides."""
    r = rng_of(1231)
    p = Piece('house_dips', ao_reach=0.3)
    for s in (-1, 1):
        p.add(post(1.42, 0.05, 0.05, r, drop=('-x',), tint=0.5), m=xf((s * 0.80, 0, 0)))
        p.add(wood(0.42, 0.05, 0.06, r, bevel=0.008, drop=('-y',), tint=0.4), m=xf((s * 0.80, 0.025, 0), ry=90))
    for y in (1.40, 0.92):
        for z in (-0.055, 0.055):
            p.add(wood(1.60, 0.028, 0.018, r, bevel=0.0, drop=('+x', '-x'), tint=0.8), m=xf((0, y, z)))
    shades = [(LINEN, 1), (MUSTARD, 1), (MADDER, 0), (LINEN, 1), (INDIGO, 0), (LINEN, 1)]
    for k, y in enumerate((1.40, 0.92)):
        for i in range(18):
            x = -0.72 + 1.44 * i / 17
            z = 0.055 if i % 2 else -0.055
            dy, pale = shades[(i // 3 + k * 2) % 6]
            l = 0.30 + 0.02 * ((i * 7 + k) % 3)
            p.add(tube([(x, y + 0.01, z), (x, y - 0.045, z)], 0.003, 3, 'cloth_bone', caps=False, half=1, wear=0))
            p.add(lathe([(0.0, -l), (0.017, -l + 0.02), (0.012, -0.05), (0.0, -0.035)], 5, 'cloth_bone', half=pale, dye=dy, tint=0.9, emit=0.04, wear=0, angle=70).moved(xf((x, y, z))))
    return p


def house_plot():
    """The garden before anything: a bed of dug earth in boards, a path of flat stones, a low fence of sticks on the far side. 3.4 m along x, 1.9 m deep."""
    r = rng_of(1237)
    p = Piece('house_plot', ground=False, ao_reach=0.3)
    for i in range(26):                                            # tufts, thinning out
        a, d = i * 2.4, 0.80 + 0.30 * ((i * 0.618) % 1)
        leaf_bush(p, r, 1.85 * d * math.cos(a), -0.02, 1.12 * d * math.sin(a), 0.07 + 0.03 * (i % 3), 3)
    for x in (-0.80, 0.80):
        for a, b, l in ((0, 0.62, 1.42), (0, -0.62, 1.42), (90, 0.71, 1.24), (90, -0.71, 1.24)):
            p.add(wood(l, 0.14, 0.04, r, bevel=0.008, drop=('-y',), tint=0.6), m=xf((x, 0.05, 0), ry=a) @ xf((0, 0, b)))
        for i in range(4):                                         # furrows
            z = -0.45 + 0.30 * i
            q = stone((1.32, 0.12, 0.27), r, bevel=0.05, chips=0, jitter=0.12, drop=('-y', '+x', '-x'), layer='wood', soot=0.80, tint=0.2, wear=0, segments=2)
            p.add(q, m=xf((x, 0.05, z)))
    for i in range(12):                                            # sticks, and a rail woven through
        x = -1.62 + 3.24 * i / 11
        h = 0.52 + 0.08 * r.random()
        p.add(tube([(x, 0, -0.86), (x + r.uniform(-0.03, 0.03), h, -0.86)], [0.018, 0.012], 4, 'wood', uvrot=90, tint=r.random()))
    for y in (0.20, 0.36):
        p.add(tube([(-1.66 + 3.32 * i / 11 - 0.0, y + 0.02 * math.sin(i * 2.1), -0.86 + 0.025 * (-1) ** i) for i in range(12)], 0.012, 4, 'wood', tint=0.7))
    return p


def rows_of():
    """Where things stand in the two beds."""
    return [(sx * 0.80 + dx, z) for sx in (-1, 1) for z in (-0.45, -0.15, 0.15, 0.45) for dx in (-0.50, -0.17, 0.17, 0.50)]


def house_sprouts():
    """The first fortnight."""
    r = rng_of(1249)
    p = Piece('house_sprouts', ground=False, ao_reach=0.1)
    for x, z in rows_of():
        leaf_bush(p, r, x + r.uniform(-0.03, 0.03), 0.10, z, 0.055, 4)
    return p


def house_beans():
    """Canes, tied at the top, with beans going up them; greens in the other bed."""
    r = rng_of(1259)
    p = Piece('house_beans', ground=False, ao_reach=0.2)
    for x in (-1.25, -0.80, -0.35):
        for s in (-1, 1):
            for z0 in (-0.42, 0.18):
                p.add(tube([(x, 0.05, z0 + 0.12 + s * 0.24), (x + 0.02, 1.35, z0 + 0.12 - s * 0.03)], [0.017, 0.013], 4, 'wood', uvrot=90, tint=0.9, wear=0.8))
                for k in range(4):
                    t = 0.12 + 0.24 * k
                    leaf_bush(p, r, x + 0.02 * k, 0.05 + 1.3 * t, z0 + 0.12 + s * (0.24 - 0.27 * t), 0.075, 3)
    p.add(tube([(-1.38, 1.33, -0.30), (-0.22, 1.33, -0.30)], 0.010, 4, 'wood', tint=0.8), tube([(-1.38, 1.33, 0.30), (-0.22, 1.33, 0.30)], 0.010, 4, 'wood', tint=0.8))
    for x, z in rows_of():
        if x > 0:
            leaf_bush(p, r, x, 0.10, z, 0.115, 7)
    return p


def house_bloom():
    """What came up besides."""
    r = rng_of(1277)
    p = Piece('house_bloom', ground=False, ao_reach=0.1)
    for i, x in enumerate((-1.25, -0.80, -0.35)):
        for k in range(7):
            s, z0, t = (-1) ** k, (-0.42, 0.18)[(k // 2) % 2], 0.25 + 0.10 * k
            blossom(p, x + 0.05 * math.sin(k * 2), 0.08 + 1.3 * t, z0 + 0.12 + s * (0.28 - 0.27 * t), 0.030, MADDER, 0.10)
    for i, (x, z) in enumerate(rows_of()):
        if x > 0 and z in (-0.45, 0.45):
            h = 0.38 + 0.06 * (i % 3)
            p.add(tube([(x, 0.1, z), (x + 0.02, h, z)], 0.007, 3, 'cloth_bone', half=0, dye=GREEN, wear=0, caps=False))
            blossom(p, x + 0.02, h, z, 0.055, (MUSTARD, LINEN, PLUM, MUSTARD)[i % 4], 0.10)
    for x, z, s in ((1.62, 0.55, 0.13), (1.70, 0.20, 0.10), (-1.66, 0.62, 0.12)):       # it always gets out
        leaf_bush(p, r, x, 0.02, z, s, 6)
        blossom(p, x, s * 1.7, z, 0.045, MADDER, 0.08)
    return p


def house_skeps():
    """Two of straw on a bench, with their doors to the beans."""
    r = rng_of(1279)
    p = Piece('house_skeps', ao_reach=0.3)
    p.add(wood(1.10, 0.05, 0.42, r, bevel=0.010, tint=0.7), m=xf((0, 0.40, 0)))
    for s in (-1, 1):
        p.add(wood(0.38, 0.38, 0.05, r, bevel=0.006, drop=('-y', '+y'), tint=0.5), m=xf((s * 0.42, 0.19, 0), ry=90))
    for x, k in ((-0.27, 1.0), (0.27, 0.92)):
        prof = []
        for i in range(7):                                         # coils of rope
            a = i / 7
            w = 0.20 * math.cos(a * PI / 2) ** 0.55
            prof += [(w * k, (0.045 * i) * k), (w * 1.05 * k, (0.045 * i + 0.022) * k)]
        prof += [(0.05 * k, 0.33 * k), (0.0, 0.345 * k)]
        p.add(lathe(prof, 11, 'cloth_bone', half=1, dye=MUSTARD, soot=0.18, wear=0, angle=20, tint=0.8).moved(xf((x, 0.425, 0))))
        p.add(flat([(-0.035, 0), (0.035, 0), (0.028, 0.045), (-0.028, 0.045)], 0.0, CHARCOAL, False, soot=1.0).moved(xf((x, 0.43, 0.206 * k))))
    return p


# What is there until the roof and the window are seen to: these two are in the kit that everybody loads, the rest only when something has been bought.
BROKEN = [house_bucket, house_boards]
BROKEN_LIMIT = dict(house_bucket=350, house_boards=420)
MENDED = [house_kettle, house_table, house_chair, house_cat, house_cat_up, house_dresser, house_plate, house_sign, house_sill, house_ragrug, house_bed, house_quilt,
          house_case, house_case_tall, house_clock, house_hand, house_pendulum, house_picture_abbey, house_picture_weir, house_picture_field, house_picture_school, house_picture_all, house_bell,
          house_dips, house_plot, house_sprouts, house_beans, house_bloom, house_skeps]
MENDED_LIMIT = dict(house_kettle=450, house_table=1350, house_chair=420, house_cat=460, house_cat_up=460, house_dresser=700, house_plate=100, house_sign=400, house_sill=850, house_ragrug=560,
                    house_bed=900, house_quilt=260, house_case=700, house_case_tall=1200, house_clock=560, house_hand=20, house_pendulum=100, house_picture_abbey=140, house_picture_weir=140, house_picture_field=140,
                    house_picture_school=170, house_picture_all=260, house_bell=260, house_dips=1100, house_plot=1100, house_sprouts=300, house_beans=900, house_bloom=950, house_skeps=800)
