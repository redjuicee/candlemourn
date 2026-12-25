"""The Late House's furniture as it is now: newer pieces in the place of some of kit_house.py's and kit_mended.py's, same names, same origins, same room to walk in.

    python3 tools/art/kit_home.py [piece ...]      builds them into tools/art/out/kit_home.glb
    node tools/home_kit.mjs                        puts each into the file that has the old one (kit.glb, kit_mended.glb)

Run both again after either of those files was made afresh. Same kitchen, same hands: the layers every place has, and no picture of its own."""
import math
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mesh  # noqa: E402
from kit_house import (CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM, boot, cloth, coins, jar, leather, rack, sheet)  # noqa: E402
from kit_stone import orient, quad  # noqa: E402
from mesh import A, PI, Field, Part, Piece, rng_of, stone, xf  # noqa: E402

from kit_joiner import BRASS, GOOD_IRON, JOINER, lathe, near_by, spare, tube, wood  # noqa: E402

import kit_house  # noqa: E402

kit_house.wood, kit_house.lathe, kit_house.tube = wood, lathe, tube      # its racks and coats out of the same hands
COPPER = dict(layer='iron', dye=MUSTARD, tint=0.55, wear=0.8, **GOOD_IRON)


def ring(R, y, n, turn=0.0):
    return [(R * math.sin(turn + i * 2 * PI / n), y, R * math.cos(turn + i * 2 * PI / n)) for i in range(n)]


def hanging_lamp():
    """Hangs from a beam at 3.4 m: a lantern of brass and horn, six panes that glow, a small roof with a chimney. The flame stands at 2.19 m, over the head of anybody in the house."""
    p = Piece('hanging_lamp', ground=False, ao_reach=0.12)
    p.add(lathe([(0.0, 3.35), (0.045, 3.37), (0.055, 3.42)], 8, 'iron', tint=0.5, angle=40, flip=False))
    for i in range(5):                                            # a chain, each link across the last
        y = 3.34 - i * 0.124
        s, w = (0.0, 0.017) if i % 2 else (0.017, 0.0)
        p.add(tube([(s, y - 0.02, w), (s, y - 0.085, w), (0, y - 0.105, 0), (-s, y - 0.085, -w), (-s, y - 0.02, -w), (0, y + 0.018, 0)], 0.0055, 3, 'iron', closed=True, up=(0, 0, 1) if not i % 2 else (1, 0, 0), tint=0.5))
    p.add(tube([(0.0, 2.735, 0.0), (0.030, 2.71, 0), (0.030, 2.67, 0), (0.0, 2.645, 0), (-0.030, 2.67, 0), (-0.030, 2.71, 0)], 0.007, 4, closed=True, up=(0, 0, 1), **BRASS))
    n, t = 6, PI / 6
    # the roof: two steps, holes under the upper one for the smoke, and light in them
    p.add(lathe([(0.146, 2.418), (0.150, 2.428), (0.140, 2.442), (0.072, 2.505), (0.066, 2.512)], n, angle=20, start=30, **BRASS))
    p.add(lathe([(0.052, 2.508), (0.052, 2.552)], n, 'wax', angle=20, start=30, tint=1.0, wear=0, emit=0.55))
    p.add(lathe([(0.075, 2.552), (0.078, 2.560), (0.060, 2.590), (0.028, 2.628), (0.014, 2.652), (0.0, 2.655)], n, angle=20, start=30, **BRASS))
    p.add(lathe([(0.146, 2.418), (0.02, 2.44)], n, angle=20, start=30, flip=True, layer='iron', tint=1.0, emit=0.5, wear=0))
    # six panes of horn, brightest where the flame is behind them
    glow = lambda v: np.clip(1.05 - np.abs(v[:, 1] - 2.21) * 3.4, 0.28, 1.0) * 0.72
    rows = [(0.098, 2.118), (0.106, 2.20), (0.114, 2.29), (0.122, 2.418)]
    for (r0, y0), (r1, y1) in zip(rows, rows[1:]):
        p.add(lathe([(r0, y0), (r1, y1)], n, 'cloth_bone', half=1, dye=MUSTARD, angle=20, start=30, tint=1.0, wear=0, emit=glow))
    for i in range(n):
        a = t + i * 2 * PI / n
        c, s = math.cos(a), math.sin(a)
        p.add(tube([(0.100 * s, 2.112, 0.100 * c), (0.124 * s, 2.422, 0.124 * c)], 0.0075, 4, caps=False, **BRASS))
    p.add(tube([(0.111 * x / 0.111, y, z) for x, y, z in ring(0.111, 2.262, n, t)], 0.0050, 3, closed=True, up=(0, 1, 0), **BRASS))
    # the foot of it, with a drop
    p.add(lathe([(0.0, 2.030), (0.014, 2.040), (0.010, 2.058), (0.050, 2.074), (0.110, 2.092), (0.128, 2.100), (0.128, 2.114), (0.096, 2.120), (0.0, 2.120)], 8, angle=30, **BRASS))
    p.flame(0, 2.19, 0)
    return p


def house_quilt():
    """Eighty squares out of everybody's old clothes, each of two halves, stuffed and stitched down. Same origin as house_bed."""
    p = Piece('house_quilt', ground=False, ao_reach=0.14)
    dyes = [(MADDER, 0), (LINEN, 1), (GREEN, 0), (MUSTARD, 1), (INDIGO, 0), (PLUM, 0)]
    nx, nz, Z = 9, 10, 0.70

    def at(s, t, up=0.0):
        z = (2 * t - 1) * Z
        x = -0.36 + 1.32 * s
        e = max(0.0, abs(z) - 0.44)
        k = min(1.0, e / 0.05)
        fold = 0.028 * math.sin(x * 14 + 1.1 * math.copysign(1, z)) * min(1, e / 0.16)
        end = max(0.0, x - 0.86)
        y = 0.560 - max(0.0, e - 0.02) * 1.10 - end * 0.8 + 0.012 * math.sin(s * 9 + t * 5) * (1 - k)
        n = A([0.0 + 0.8 * min(1, end * 9), 1.0 - 0.85 * k, math.copysign(k, z)])
        n /= np.linalg.norm(n)
        q = A([min(x, 0.92 + end * 0.2), y, math.copysign(min(abs(z), 0.44 + 0.035 * k) + fold, z)])
        return tuple(q + n * up)
    tri = {k: ([], []) for k in range(6)}
    for i in range(nx):
        for j in range(nz):
            a, b = [(0, 1), (4, 3), (1, 2), (5, 1), (3, 0), (2, 3)][(i + 2 * j + i // 3) % 6]
            if (i * 3 + j) % 7 == 2:
                a, b = b, a
            c = [at((i + u) / nx, (j + w) / nz) for u, w in ((0, 0), (1, 0), (1, 1), (0, 1))]
            mids = [at((i + u) / nx, (j + w) / nz, 0.004) for u, w in ((0.5, 0), (1, 0.5), (0.5, 1), (0, 0.5))]
            m = at((i + 0.5) / nx, (j + 0.5) / nz, 0.024)
            flip = (i + j) % 2
            for k in range(4):
                v, f = tri[a if (k in (0, 1)) != bool(flip and k in (1, 3)) else b]
                o = len(v)
                v += [c[k], mids[k], m, c[(k + 1) % 4]]
                f += [(o, o + 1, o + 2), (o + 1, o + 3, o + 2)]
    for k, (v, f) in tri.items():
        dy, pale = dyes[k]
        V = A(v)
        # dark in the stitching
        edge = lambda q: np.clip(0.42 - 9.0 * np.min(np.abs(np.stack([((q[:, 0] + 0.36) / 1.32 * nx) % 1, 1 - ((q[:, 0] + 0.36) / 1.32 * nx) % 1], 1)), axis=1) * 0.10, 0.03, 0.42)
        p.add(orient(Part(V, f, 'cloth_bone', half=pale, dye=dy, tint=0.75, soot=edge, wear=0, angle=75), (0, 1, 0)))
    # bound all round in madder, and the sheet turned down over the top of it
    for z in (-1, 1):
        p.add(tube([at(s / 9, 0.0 if z < 0 else 1.0) for s in range(10)], 0.013, 4, 'cloth_bone', dye=MADDER, tint=0.6, soot=0.1, wear=0, caps=False, angle=80))
    p.add(tube([at(1.0, t / 10) for t in range(11)], 0.013, 4, 'cloth_bone', dye=MADDER, tint=0.6, soot=0.1, wear=0, caps=False, angle=80))

    def turned(s, t):
        q = A(at(0.03 + 0.0 * s, t, 0.030))
        w = 0.17 * (s - 0.85)
        return (q[0] + w + 0.008 * math.sin(t * 17), q[1] + 0.020 * math.sin(s * PI), q[2] * 1.015)
    p.add(sheet(turned, 4, 14, (0, 1, 0), dye=LINEN, half=1, tint=1.0, soot=lambda v: 0.10 * (np.sin(v[:, 2] * 40) > 0.3)))
    return p


def fur(q):
    q.v[:, 1] = np.maximum(q.v[:, 1], 0)
    return q


def tabby(axis):
    """Bands across it, broken, and dark at the back of the neck."""
    return lambda v: np.clip(0.04 + 0.62 * np.clip((np.sin(axis(v)) + 0.45 * np.sin(v[:, 0] * 61 + v[:, 2] * 47 + v[:, 1] * 30) - 0.35) * 1.5, 0, 1), 0, 0.62)


def face_of(p, m, shut):
    """Eyes, a nose, whiskers that catch the light."""
    for s in (-1, 1):
        if shut:
            p.add(tube([(s * 0.014, 0.004, 0.050), (s * 0.024, -0.001, 0.047), (s * 0.034, 0.005, 0.040)], 0.0028, 3, 'iron', soot=1.0, tint=0, caps=False), m=m)
        else:
            p.add(lathe([(0.010, 0), (0.007, 0.005), (0, 0.006)], 6, 'cloth_bone', half=1, dye=GREEN, tint=1.0, emit=0.12, wear=0).moved(m @ xf((s * 0.024, 0.006, 0.047), ry=s * 24) @ xf(rx=90)))
        p.add(orient(Part([(s * 0.022, 0.034, 0.012), (s * 0.046, 0.030, 0.010), (s * 0.038, 0.066, 0.004)], [(0, 1, 2)], 'cloth_bone', half=1, dye=MADDER, soot=0.2, tint=0.6, wear=0), (0, 0.2, 1)), m=m)
    p.add(lathe([(0.006, 0), (0, 0.005)], 4, 'cloth_bone', dye=MADDER, tint=0.6, wear=0).moved(m @ xf((0, -0.012, 0.071)) @ xf(rx=90)))


def house_cat():
    """Round, and not to be moved."""
    p = Piece('house_cat', ao_reach=0.12)
    F = Field((-0.29, -0.03, -0.26), (0.29, 0.27, 0.27), 0.0095)
    F.ellipsoid((-0.01, 0.072, -0.02), (0.165, 0.080, 0.135), 0.02)
    F.ellipsoid((-0.085, 0.092, -0.01), (0.088, 0.082, 0.098), 0.035)      # the haunch
    F.ellipsoid((0.055, 0.095, -0.055), (0.085, 0.068, 0.080), 0.035)      # and the shoulder
    F.capsule((0.075, 0.105, -0.03), (0.110, 0.105, 0.045), 0.052, 0.046, 0.03)
    F.ellipsoid((0.112, 0.098, 0.085), (0.056, 0.050, 0.050), 0.018)       # the head on its paws
    F.ellipsoid((0.122, 0.082, 0.126), (0.030, 0.022, 0.024), 0.014)
    for a, b in (((0.086, 0.130, 0.078), (0.074, 0.178, 0.080)), ((0.142, 0.128, 0.066), (0.158, 0.174, 0.062))):
        F.capsule(a, b, 0.021, 0.004, 0.010)
    F.capsule((0.02, 0.028, 0.10), (0.095, 0.024, 0.145), 0.026, 0.020, 0.012)
    path = [(-0.155, 0.045, 0.02), (-0.150, 0.036, 0.095), (-0.085, 0.032, 0.150), (0.0, 0.030, 0.165), (0.050, 0.026, 0.178)]
    for i in range(4):
        F.capsule(path[i], path[i + 1], 0.030 - 0.003 * i, 0.027 - 0.004 * i, 0.010)
    p.add(fur(F.mesh(900, 'cloth_bone', half=0, tint=0.9, wear=0, dye=MUSTARD, emit=0.02, cut=lambda v: v[:, 1] < 0.004, soot=tabby(lambda v: np.arctan2(v[:, 2] + 0.02, v[:, 0]) * 8 + v[:, 1] * 10))))
    face_of(p, xf((0.114, 0.098, 0.076), ry=10, rx=14), True)
    return p


def house_cat_up():
    """Sitting, looking at nothing in particular."""
    p = Piece('house_cat_up', ao_reach=0.12)
    F = Field((-0.17, -0.03, -0.24), (0.17, 0.42, 0.19), 0.0092)
    F.ellipsoid((0, 0.085, -0.055), (0.088, 0.088, 0.100), 0.02)
    for s in (-1, 1):
        F.ellipsoid((s * 0.058, 0.068, -0.030), (0.042, 0.066, 0.078), 0.022)
        F.capsule((s * 0.030, 0.185, 0.045), (s * 0.032, 0.020, 0.075), 0.026, 0.017, 0.012)
        F.ellipsoid((s * 0.034, 0.014, 0.092), (0.018, 0.014, 0.026), 0.008)
        F.capsule((s * 0.034, 0.330, 0.030), (s * 0.048, 0.380, 0.020), 0.021, 0.004, 0.010)
    F.ellipsoid((0, 0.170, 0.0), (0.058, 0.105, 0.062), 0.045)
    F.ellipsoid((0, 0.235, 0.018), (0.040, 0.045, 0.042), 0.03)
    F.ellipsoid((0, 0.295, 0.036), (0.056, 0.049, 0.050), 0.016)
    F.ellipsoid((0, 0.280, 0.082), (0.027, 0.020, 0.020), 0.012)
    path = [(0.03, 0.03, -0.15), (0.115, 0.024, -0.12), (0.140, 0.022, -0.03), (0.120, 0.022, 0.06), (0.060, 0.020, 0.115)]
    for i in range(4):
        F.capsule(path[i], path[i + 1], 0.024 - 0.002 * i, 0.022 - 0.003 * i, 0.010)
    p.add(fur(F.mesh(900, 'cloth_bone', half=0, tint=0.9, wear=0, dye=MUSTARD, emit=0.02, cut=lambda v: v[:, 1] < 0.004,
                     soot=lambda v: tabby(lambda q: q[:, 1] * 74 + np.abs(q[:, 0]) * 22)(v) * (v[:, 2] < 0.055) + 0.02)))
    p.add(orient(Part([(-0.030, 0.255, 0.066), (0.030, 0.255, 0.066), (0.026, 0.150, 0.078), (-0.026, 0.150, 0.078)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, dye=LINEN, tint=0.9, wear=0, soot=0.05), (0, 0.2, 1)))
    face_of(p, xf((0, 0.298, 0.034)), False)
    return p


def folded(p, r, x, y, z, w, h, d, ry=0.0, **kw):
    """Something woollen, folded in three: one sees the folds from the front."""
    m = xf((x, y, z), ry=ry)
    n = 2
    for i in range(n):
        k = h / n
        p.add(tube([(-w / 2, k * (i + 0.5), d / 2 - 0.012 - 0.006 * (i % 2)), (w / 2, k * (i + 0.5), d / 2 - 0.012 - 0.004 * ((i + 1) % 2))], k * 0.52, 4, 'cloth_bone', wear=0, angle=80, caps=False, **wool(kw)), m=m)
    p.add(cloth((w, h, d - 0.03), r, bevel=min(0.022, h * 0.42), jitter=0.03, drop=('-y', '+z', '-z'), **kw), m=m @ xf((0, h / 2, -0.012)))
    return y + h


KINDS = [dict(pale=True, dye=LINEN), dict(soot=0.05, dye=MADDER), dict(soot=0.05, dye=INDIGO), dict(pale=True, soot=0.05, dye=MUSTARD), dict(soot=0.05, dye=GREEN), dict(soot=0.05, dye=PLUM)]


def wool(kw):
    q = dict(kw)
    return dict(half=1 if q.pop('pale', False) else 0, **q)


def shelf_clothes():
    """Bess's: what is folded, what is on the bolt, boots, a basket of wool."""
    r = rng_of(773)
    p = Piece('shelf_clothes', ao_reach=0.35)
    W, D, Ht = 1.60, 0.44, 1.90
    ys = (0.12, 0.62, 1.06, 1.48)
    rack(p, r, W, D, Ht, ys)
    k = 0
    for y, stacks in ((0.62, ((-0.54, 3), (-0.12, 2), (0.30, 2))), (1.06, ((-0.52, 2), (0.52, 3))), (1.48, ((-0.50, 3), (0.42, 1)))):
        for x, n in stacks:
            yy = y + 0.018
            for i in range(n):
                kd = KINDS[k % 6]
                yy = folded(p, r, x + r.uniform(-0.012, 0.012), yy, 0.03, r.uniform(0.32, 0.37), r.uniform(0.055, 0.082), 0.33, r.uniform(-4, 4), tint=r.uniform(0.5, 1.0), **kd)
                k += 1
    # two pairs of gloves over the edge, in the middle of the third shelf
    for x, kd in ((-0.08, dict(soot=0.1, dye=INDIGO)), (0.14, dict(soot=0.1, dye=MADDER))):
        for s in (-1, 1):
            p.add(cloth((0.075, 0.028, 0.20), r, bevel=0.012, drop=('-y',), **kd), m=xf((x + s * 0.045, 1.095, 0.08), ry=s * 8))
            p.add(cloth((0.070, 0.11, 0.022), r, bevel=0.010, **kd), m=xf((x + s * 0.055, 1.045, 0.215), rx=6))
    for i, x in enumerate((-0.56, -0.26)):
        for s in (-1, 1):
            boot(p, r, xf((x + s * 0.072, 0.137, 0.02), ry=s * 5), 0.30 + 0.25 * i)
    # a basket with balls of wool in it
    p.add(lathe([(0.12, 0), (0.165, 0.10), (0.175, 0.17), (0.160, 0.175), (0.14, 0.08)], 9, 'wood', dye=MUSTARD, tint=0.9, soot=lambda v: 0.12 + 0.3 * (np.sin(np.arctan2(v[:, 0], v[:, 2]) * 12 + (v[:, 1] > 0.09) * PI) > 0), angle=60, wear=0.3), m=xf((0.42, 0.138, 0.02)))
    for x, z, q, kd in ((0.36, 0.05, 0.062, KINDS[1]), (0.48, 0.06, 0.058, KINDS[3]), (0.42, -0.04, 0.066, KINDS[4])):
        p.add(lathe([(0.0, -q), (q * 0.72, -q * 0.7), (q, 0), (q * 0.72, q * 0.7), (0, q)], 6, 'cloth_bone', wear=0, angle=90, tint=0.9, **wool(kd)), m=xf((x, 0.315, z), rx=r.uniform(-40, 40), rz=r.uniform(-40, 40)))
    # bolts of linen lying on top, their ends towards the room, and one on the shelf under it
    for x, y, q, kd in ((-0.52, Ht + 0.115, 0.066, KINDS[0]), (-0.37, Ht + 0.110, 0.060, KINDS[2]), (-0.445, Ht + 0.225, 0.062, KINDS[5]), (0.02, 1.565, 0.060, KINDS[0])):
        m = xf((x, y, 0.0)) @ xf(rx=90)
        p.add(lathe([(q, -0.21), (q, 0.20)], 7, 'cloth_bone', wear=0, angle=80, tint=0.85, **wool(kd)), lathe([(q, 0.20), (q * 0.82, 0.206), (q * 0.55, 0.200), (q * 0.50, 0.194), (0.018, 0.200)], 7, 'cloth_bone', wear=0, angle=20, tint=0.6, **wool({**kd, 'soot': 0.14})), lathe([(0.016, 0.20), (0, 0.225)], 5, 'wood', tint=0.9), m=m)
    folded(p, r, 0.34, Ht + 0.046, 0.0, 0.42, 0.10, 0.32, 7, soot=0.12, dye=INDIGO, tint=0.6)
    return p


def lantern(p, x, y, z, s=1.0, lit=0.0, turn=0.0):
    m = xf((x, y, z), s=s, ry=turn)
    p.add(lathe([(0.064, 0), (0.062, 0.026), (0.050, 0.030)], 6, angle=30, **BRASS), lathe([(0.048, 0.030), (0.052, 0.165)], 6, 'cloth_bone', half=1, dye=MUSTARD if lit else LINEN, soot=0.0 if lit else 0.35, tint=0.8, emit=lambda v: lit * np.clip(1.2 - np.abs(v[:, 1] - 0.08) * 7, 0.2, 1), wear=0, angle=20),
          lathe([(0.066, 0.163), (0.066, 0.172), (0.024, 0.228), (0.0, 0.250)], 6, angle=30, **BRASS), tube([(-0.030, 0.232, 0), (-0.024, 0.285, 0), (0.024, 0.285, 0), (0.030, 0.232, 0)], 0.005, 3, 'iron', caps=False), m=m)
    for i in (0, 1, 2, 5):
        a = i * PI / 3
        p.add(tube([(0.050 * math.sin(a), 0.026, 0.050 * math.cos(a)), (0.054 * math.sin(a), 0.168, 0.054 * math.cos(a))], 0.0042, 3, caps=False, **BRASS), m=m)


def book(p, r, x, y, z, w, h, d, dye, ry=0.0, rz=0.0):
    """Standing, its back to the room."""
    m = xf((x, y, z), ry=ry, rz=rz)
    p.add(cloth((w, h, d), r, bevel=0.007, jitter=0.0, soot=0.12, dye=dye, tint=0.6, drop=('-y', '-x', '-z')), m=m @ xf((0, h / 2, 0)))
    for q in (0.78,):
        p.add(stone((w + 0.003, 0.008, 0.012), r, bevel=0.0, chips=0, drop=('-z',), **{k: v for k, v in BRASS.items()}), m=m @ xf((0, h * q, d / 2)))


def shelf_things():
    """Tobit's: whatever anybody ever left with him, dusted, and with a paper on it that says whose."""
    r = rng_of(787)
    p = Piece('shelf_things', ao_reach=0.30)
    W, D, Ht = 1.60, 0.36, 1.90
    ys = (0.12, 0.62, 1.02, 1.42)
    rack(p, r, W, D, Ht, ys)
    zb = -D / 2 + 0.02
    # rings and watches on a green cloth under the top board
    p.add(orient(quad((-W / 2 + 0.05, 1.47, zb + 0.006), (W / 2 - 0.05, 1.47, zb + 0.006), (W / 2 - 0.05, 1.86, zb + 0.006), (-W / 2 + 0.05, 1.86, zb + 0.006), 'cloth_bone', half=0, dye=GREEN, soot=0.22, tint=0.3, wear=0), (0, 0, 1)))
    for i in range(9):
        x, y = -0.66 + i * 0.165, 1.80 - 0.10 * (i % 2)
        if i % 3 == 1:                                             # a watch, on its chain
            p.add(tube([(x - 0.02, y + 0.03, zb + 0.02), (x, y - 0.05, zb + 0.03), (x + 0.02, y + 0.03, zb + 0.02)], 0.004, 3, caps=False, **BRASS))
            p.add(lathe([(0.034, 0), (0.036, 0.008), (0.028, 0.012)], 9, angle=30, **BRASS).moved(xf((x, y - 0.085, zb + 0.022)) @ xf(rx=90)), lathe([(0.028, 0.011), (0, 0.011)], 9, 'cloth_bone', half=1, tint=1.0, wear=0, emit=0.03).moved(xf((x, y - 0.085, zb + 0.022)) @ xf(rx=90)))
        else:
            R = 0.030
            p.add(tube([(x + R * math.cos(t), y - R + R * math.sin(t), zb + 0.03) for t in np.arange(5) * PI / 2.5], 0.0085, 3, 'iron', closed=True, up=(0, 0, 1), tint=1.0, wear=1.0, emit=0.05, dye=MUSTARD if i % 2 else 0))
    # what stands: from the left
    y = ys[3] + 0.018                                              # top shelf, low things before the cloth
    for i, (x, h, q, l, kw) in enumerate(((-0.62, 0.13, 0.050, 'cloth_bone', dict(half=1, dye=INDIGO, wear=0)), (-0.48, 0.10, 0.042, 'iron', dict(dye=MUSTARD, wear=1.0)), (0.60, 0.14, 0.050, 'cloth_bone', dict(half=1, dye=GREEN, wear=0)))):
        jar(p, r, x, y, 0.03, h, q, l, 7, tint=0.9, **kw)
    for x in (-0.24, -0.10):                                       # a pair of candlesticks
        p.add(lathe([(0.045, 0), (0.042, 0.012), (0.012, 0.022), (0.011, 0.075), (0.020, 0.085), (0.024, 0.125), (0, 0.132)], 6, angle=45, **BRASS), lathe([(0.014, 0.13), (0.013, 0.17 + 0.03 * (x > -0.2)), (0, 0.18 + 0.03 * (x > -0.2))], 6, 'wax', tint=1.0, wear=0), m=xf((x, y, 0.05)))
    p.add(lathe([(0.0, -0.075), (0.045, -0.060), (0.075, 0), (0.045, 0.060), (0, 0.075)], 9, 'cloth_bone', half=1, dye=INDIGO, tint=1.0, wear=0, angle=80, soot=lambda v: 0.05 + 0.40 * (np.sin(v[:, 0] * 55 + 2 * np.sin(v[:, 1] * 40)) * np.sin(v[:, 2] * 47 + 1) > 0.1)), m=xf((0.22, y + 0.135, 0.02), rz=23))        # a globe
    p.add(tube([(0.22 + 0.088 * math.sin(a), y + 0.135 + 0.088 * math.cos(a), 0.02) for a in np.linspace(0.4, PI + 0.4, 6)], 0.006, 3, up=(0, 0, 1), **BRASS), lathe([(0.050, 0), (0.044, 0.014), (0.010, 0.05)], 7, angle=40, **BRASS).moved(xf((0.22, y, 0.02))))
    y = ys[2] + 0.018
    lantern(p, -0.62, y, 0.03, 1.12, 0.55, 12)
    lantern(p, -0.44, y, 0.0, 0.92, 0.0, 40)
    for i, (w, h, dy) in enumerate(((0.042, 0.23, MADDER), (0.034, 0.21, GREEN), (0.050, 0.25, PLUM), (0.036, 0.20, INDIGO), (0.044, 0.235, MADDER), (0.032, 0.215, CHARCOAL))):
        book(p, r, -0.24 + i * 0.049, y, -0.01, w, h, 0.17, dy, rz=-9 if i == 5 else 0)
    p.add(wood(0.26, 0.13, 0.18, r, bevel=0.008, tint=0.15, drop=('-y',)), m=xf((0.30, y + 0.065, 0.03), ry=-5))      # a box with a brass lock, and a smaller one on it
    p.add(stone((0.035, 0.045, 0.010), r, bevel=0.0, chips=0, drop=('-z',), **BRASS), m=xf((0.292, y + 0.075, 0.122), ry=-5))
    p.add(wood(0.16, 0.075, 0.12, r, bevel=0.006, tint=0.8, drop=('-y',)), m=xf((0.29, y + 0.168, 0.02), ry=9))
    lantern(p, 0.60, y, 0.02, 1.0, 0.0, 5)
    y = ys[1] + 0.018                                              # trays one can look into
    for x, w, dy in ((-0.42, 0.56, PLUM), (0.26, 0.44, MADDER)):
        m = xf((x, y + 0.045, 0.045), rx=20)
        p.add(wood(w + 0.03, 0.022, 0.25, r, bevel=0.005, tint=0.4), m=m)
        p.add(cloth((w, 0.02, 0.22), r, bevel=0.006, soot=0.15, dye=dy, drop=('-y',), jitter=0), m=m @ xf((0, 0.016, 0)))
        for i in range(10 if w > 0.5 else 5):
            u, v = -w / 2 + 0.05 + (w - 0.10) * ((i % 5) / 4), -0.045 + 0.10 * (i // 5)
            if i % 3 == 0:
                p.add(lathe([(0.021, 0), (0, 0.013)], 6, tint=1.0, wear=1.0, layer='iron', dye=MUSTARD, emit=0.06), m=m @ xf((u, 0.027, v)))
            elif i % 3 == 1:
                p.add(lathe([(0.013, 0), (0, 0.014)], 5, 'cloth_bone', half=1, dye=(MADDER, GREEN, INDIGO)[i % 3], tint=1.0, emit=0.10, wear=0), m=m @ xf((u, 0.027, v)))
            else:
                p.add(tube([(0.015 * math.cos(t), 0, 0.015 * math.sin(t)) for t in np.arange(5) * PI / 2.5], 0.0045, 3, 'iron', closed=True, up=(0, 1, 0), tint=1.0, wear=1.0, emit=0.04), m=m @ xf((u, 0.031, v)))
    for i, x in enumerate((0.60, 0.70)):
        jar(p, r, x, y, 0.02 + 0.05 * i, 0.20 - 0.05 * i, 0.050, 'cloth_bone', 7, tint=0.9, half=1, wear=0, dye=(LINEN, MUSTARD)[i])
    y = ys[0] + 0.018                                              # on the floor of it: a chest, a stack of plates, a clock that has stopped
    p.add(wood(0.42, 0.20, 0.27, r, bevel=0.010, tint=0.25, drop=('-y',)), m=xf((-0.52, y + 0.10, 0.01), ry=5))
    p.add(lathe([(0.135, -0.205), (0.135, 0.205)], 12, 'wood', start=90, arc=180, uvrot=90, angle=60, tint=0.4), m=xf((-0.52, y + 0.198, 0.01), ry=5) @ xf(rz=90) @ xf(ry=0) @ xf(rz=0))
    for x in (-0.66, -0.38):
        p.add(tube([(x, y, 0.150), (x, y + 0.20, 0.148), (x, y + 0.29, 0.10), (x, y + 0.332, 0.01)], 0.011, 4, 'iron', caps=False, tint=0.7))
    p.add(wood(0.24, 0.045, 0.16, r, bevel=0.010, tint=0.6, drop=('-y',)), m=xf((0.05, y + 0.022, 0.02), ry=-6))
    p.add(wood(0.19, 0.26, 0.12, r, bevel=0.018, tint=0.5, drop=('-y',)), m=xf((0.05, y + 0.175, 0.01), ry=-6))
    p.add(lathe([(0.076, 0), (0.078, 0.010), (0.066, 0.014)], 10, angle=30, **BRASS).moved(xf((0.043, y + 0.195, 0.071), ry=-6) @ xf(rx=90)), lathe([(0.066, 0.012), (0, 0.012)], 10, 'cloth_bone', half=1, wear=0, tint=1.0).moved(xf((0.043, y + 0.195, 0.071), ry=-6) @ xf(rx=90)))
    for i in range(4):
        p.add(lathe([(0.070, 0), (0.115, 0.014), (0.06, 0.012)] if i < 3 else [(0.070, 0), (0.115, 0.014), (0.06, 0.008), (0, 0.008)], 10, 'wax', dye=INDIGO if i % 3 == 1 else 0, tint=0.9, wear=0, angle=40), m=xf((0.42 + 0.004 * (i % 2), y + 0.017 * i, 0.01)))
    # and over it all what nobody has asked for yet
    p.add(wood(0.40, 0.16, 0.24, r, bevel=0.012, tint=0.35, drop=('-y',)), m=xf((0.42, Ht + 0.125, 0.0), ry=4))
    p.add(lathe([(0.09, 0), (0.135, 0.045), (0.145, 0.10), (0.137, 0.102), (0.120, 0.045), (0, 0.02)], 10, angle=50, **COPPER), m=xf((-0.35, Ht + 0.045, 0.02)))
    p.add(tube([(-0.02, Ht + 0.06, -0.05), (0.10, Ht + 0.075, 0.06), (0.17, Ht + 0.09, 0.12)], [0.012, 0.016, 0.030], 7, angle=60, **BRASS))
    return p


def counter():
    """Two metres of oak that things have been laid on. The buyer stands at +z."""
    from kit_house import counter as old
    r = rng_of(769)
    q = old()
    p = Piece('counter', ao_reach=0.5)
    p.parts = [k for k in q.parts if k.v[:, 1].min() < 0.94]         # the oak of it stays
    y = 0.955
    # a strip of worn green baize with a brass rule let into the edge
    p.add(sheet(lambda s, t: (-0.44 + 0.98 * t + 0.006 * math.sin(s * 5), y + 0.004 + 0.002 * math.sin(t * 21 + s * 6), -0.24 + 0.46 * s), 3, 8, (0, 1, 0), dye=GREEN, tint=0.5, soot=lambda v: 0.06 + 0.35 * np.exp(-((v[:, 0] - 0.05) / 0.22) ** 2 - ((v[:, 2] - 0.08) / 0.13) ** 2)))
    p.add(stone((1.96, 0.012, 0.014), r, bevel=0.0, chips=0, drop=('-y', '-z', '+x', '-x'), **BRASS), m=xf((0, y - 0.006, 0.352)))
    # scales of brass on a turned foot
    s = xf((-0.40, y, -0.02), ry=74)  # clear of the candles, which stand at one end here and at the other end there
    p.add(lathe([(0.085, 0), (0.088, 0.012), (0.060, 0.026), (0.018, 0.040), (0.013, 0.16), (0.022, 0.175), (0.012, 0.19), (0.011, 0.32), (0.020, 0.335), (0.0, 0.362)], 7, angle=45, **BRASS), tube([(-0.18, 0.292, 0), (-0.09, 0.318, 0), (0, 0.322, 0), (0.09, 0.306, 0), (0.18, 0.274, 0)], 0.008, 4, **BRASS), m=s)
    for k, yy, top in ((-1, 0.095, 0.290), (1, 0.078, 0.272)):
        m = s @ xf((k * 0.18, 0, 0))
        p.add(lathe([(0.0, yy - 0.026), (0.045, yy - 0.020), (0.074, yy), (0.0, yy - 0.018)], 9, angle=50, **BRASS), m=m)
        for q_ in range(3):
            t = q_ * 2.1
            p.add(tube([(0.070 * math.sin(t), yy, 0.070 * math.cos(t)), (0, top, 0)], 0.0028, 3, 'iron', caps=False, tint=1.0), m=m)
    for i in range(3):
        p.add(lathe([(0.018 - 0.004 * i, 0), (0.018 - 0.004 * i, 0.026 - 0.005 * i), (0.008, 0.030 - 0.005 * i), (0.009, 0.038 - 0.005 * i), (0, 0.040 - 0.005 * i)], 8, angle=40, **BRASS), m=xf((-0.30 + 0.05 * i, y, 0.29)))
    # the book of who owes what, open, with the pen in it
    b = xf((0.02, y + 0.004, 0.02), ry=-9)
    p.add(leather((0.44, 0.020, 0.30), r, bevel=0.006, soot=0.45, drop=('-y',)), m=b @ xf((0, 0.010, 0)))
    for k in (-1, 1):
        p.add(sheet(lambda u, t, k=k: (k * (0.004 + 0.200 * u), 0.026 + 0.016 * math.sin(PI * min(1, u * 1.15)) ** 0.8, -0.135 + 0.27 * t), 5, 1, (0, 1, 0), half=1, dye=LINEN, tint=0.9, soot=0.04), m=b)
        for i in range(6):
            x0, x1, z = k * 0.030, k * (0.13 + 0.05 * ((i * 0.618) % 1)), -0.105 + 0.032 * i
            p.add(orient(Part([(x0, 0.0435, z), (x1, 0.0435, z), (x1, 0.0435, z + 0.007), (x0, 0.0435, z + 0.007)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', soot=0.7, dye=CHARCOAL, tint=0.2, wear=0), (0, 1, 0)), m=b)
    p.add(lathe([(0.034, 0), (0.038, 0.03), (0.020, 0.042), (0, 0.046)], 7, 'cloth_bone', half=1, dye=INDIGO, tint=0.5, soot=0.2, wear=0), m=xf((0.33, y, -0.14)))
    p.add(tube([(0.33, y + 0.045, -0.14), (0.345, y + 0.13, -0.17), (0.38, y + 0.23, -0.19)], [0.003, 0.004, 0.016], 4, 'cloth_bone', half=1, dye=LINEN, tint=1.0, wear=0))
    # a dish for pennies, some beside it, a bell to ring
    p.add(lathe([(0.055, 0), (0.095, 0.030), (0.090, 0.034), (0.050, 0.012), (0.0, 0.012)], 9, angle=50, **COPPER), m=xf((0.60, y, 0.14)))
    coins(p, r, 0.60, y + 0.012, 0.14, 5, 0.045, 0.019, 6)
    coins(p, r, 0.47, y, 0.23, 2, 0.040, 0.019, 6)
    p.add(lathe([(0.046, 0), (0.044, 0.010), (0.030, 0.034), (0.020, 0.046), (0.007, 0.052), (0.011, 0.068), (0, 0.078)], 8, angle=50, **BRASS), m=xf((0.55, y, -0.18)))
    return p


def hung(p, r, x, w, l, soot, dye, seed, pale=False, tint=0.5, top=1.76, fine=False):
    """A coat on a peg by its collar, still heavy with rain: deep folds that begin at the shoulders, a front that lies over, a collar, sleeves with a cuff."""
    ph, h = seed * 1.7, 1 if pale else 0

    def fn(s, t):
        a = (s - 0.5) * PI * 1.08
        rx = (0.07 + (w - 0.07) * min(1, t * 3.2) ** 0.6) * (1 + 0.14 * t)
        rz = 0.05 + 0.12 * min(1, t * 2.5) + 0.03 * t
        k = 1 + 0.24 * min(1, t * 1.4) * math.sin(s * 27 + ph) - 0.10 * t * math.exp(-((s - 0.54) / 0.05) ** 2)
        return (x + math.sin(a) * rx * k, top - 0.03 * abs(s - 0.5) - l * t + 0.022 * math.sin(s * 13 + ph) * t, 0.045 + math.cos(a) * rz * k)
    # what lies in a fold is darker, and so is the wet hem
    so = lambda v: np.clip(soot + 0.32 * np.clip((top - v[:, 1]) / l - 0.55, 0, 1) + 0.30 * np.clip(-np.sin((np.arctan2((v[:, 0] - x) / w, (v[:, 2] - 0.045) / 0.17) / (PI * 1.08) + 0.5) * 27 + ph), 0, 1) * np.clip((top - v[:, 1]) / 0.3, 0, 1), 0, 1)
    p.add(sheet(fn, 15, 5, (0, 0.2, 1), half=h, soot=so, dye=dye, tint=tint))
    p.add(sheet(lambda s, t: (x + math.sin((s - 0.5) * PI * 1.1) * (0.072 + 0.040 * t), top + 0.012 - 0.080 * t - 0.03 * abs(s - 0.5), 0.045 + math.cos((s - 0.5) * PI * 1.1) * (0.055 + 0.045 * t)), 7, 1, (0, 0.2, 1), half=h, soot=soot + 0.10, dye=dye, tint=min(1, tint + 0.2)))
    for i in range(4):
        y = top - 0.15 - 0.12 * i
        p.add(lathe([(0.013, 0), (0, 0.009)], 5, **BRASS).moved(xf((x + 0.020, y, fn(0.53, (top - y) / l)[2] + 0.004), rx=90)))
    for s in (-1, 1):
        p.add(tube([(x + s * w * 0.72, top - 0.13, 0.085), (x + s * (w + 0.045), top - 0.36, 0.125), (x + s * (w + 0.022), top - 0.62, 0.145)], [0.056, 0.062, 0.050], 6, 'cloth_bone', half=h, soot=soot + 0.08, dye=dye, wear=0, tint=tint, angle=80, caps=False))
        p.add(tube([(x + s * (w + 0.028), top - 0.55, 0.140), (x + s * (w + 0.020), top - 0.635, 0.146)], 0.058, 6, 'cloth_bone', half=h, soot=soot + 0.2, dye=dye, wear=0, tint=min(1, tint + 0.2), angle=60))


def coat_pegs():
    """As kit_house.py has them, but all six hang in folds, and their hats have bands."""
    import kit_house
    was = kit_house.coat
    try:
        kit_house.coat = hung
        p = kit_house.coat_pegs()
    finally:
        kit_house.coat = was
    X = [-0.88, -0.44, 0.0, 0.44, 0.88]
    for x, R, y0, dye, rx, at in ((X[1], 0.103, 0.036, CHARCOAL, 50, (1.86, 0.10)), (X[3], 0.108, 0.034, MADDER, 50, (1.86, 0.10)), (X[4], 0.096, 0.020, PLUM, 38, (1.87, 0.08))):
        p.add(lathe([(R + 0.003, y0), (R - 0.001, y0 + 0.030)], 11, 'cloth_bone', dye=dye, soot=0.15, tint=0.6, wear=0, angle=70), m=xf((x, at[0], at[1]), rx=rx))
    p.ao_reach = 0.3
    return p


def dress_form():
    """As kit_house.py has it, the work on it as before; the silent customer herself is old linen, stitched down the middle, with a turned knob for a head."""
    from kit_house import dress_form as old
    q = old()
    p = Piece('dress_form', ao_reach=0.35)
    p.parts = [k for k in q.parts if not (k.layer == 'cloth_bone' and k.half == 1) and not (k.layer == 'wood' and k.v[:, 1].min() > 1.5)]
    body = [(0.13, 0.80), (0.165, 0.86), (0.158, 0.93), (0.122, 1.04), (0.118, 1.09), (0.140, 1.18), (0.160, 1.27), (0.163, 1.33), (0.140, 1.395), (0.085, 1.430), (0.050, 1.455), (0.046, 1.50)]
    p.add(lathe(body, 14, 'cloth_bone', squash=(1.12, 0.78), half=1, dye=0, tint=0.0, soot=lambda v: np.clip(0.52 + 0.35 * np.exp(-(v[:, 0] / 0.012) ** 2) * (v[:, 2] > 0) + 0.2 * (np.abs(v[:, 1] - 1.09) < 0.02), 0, 0.9), wear=0, angle=70))
    p.add(lathe([(0.052, 1.495), (0.054, 1.505), (0.030, 1.515), (0.018, 1.535), (0.030, 1.560), (0.034, 1.585), (0.022, 1.612), (0.0, 1.622)], 10, 'wood', tint=0.8, angle=60))
    for i in range(7):                                             # pins, and a tape over the shoulder
        a = -1.0 + 0.33 * i
        p.add(lathe([(0.006, 0), (0, 0.008)], 4, **BRASS).moved(xf((0.137 * 1.12 * math.sin(a), 1.125, 0.132 * 0.80 * math.cos(a)))))
    p.add(sheet(lambda s, t: ((-0.075 + 0.02 * s) * (1 + 0.3 * t), 1.455 - 0.42 * t - 0.05 * t * t, 0.05 + 0.105 * math.sin(min(1, t * 2.4) * PI / 2) - 0.02 * t), 1, 8, (0, 0.2, 1), half=1, dye=MUSTARD, tint=0.4, soot=lambda v: 0.2 + 0.5 * (np.sin(v[:, 1] * 190) > 0.5)))
    return p


def rug():
    """The same stripes as in kit_house.py, but whoever wove it let every broad one bite into the next, and there are stars down the middle. Flat: 3 x 2 m, 15 mm."""
    from kit_house import rug as old
    q = old()
    p = Piece('rug', ao_reach=0.1, ground=False)
    p.parts = [k for k in q.parts if not (len(k.f) == 2 and k.v[:, 1].min() > 0.019)]   # not the old squares
    W = (0.10, 0.05, 0.16, 0.05, 0.08, 0.05, 0.18, 0.04, 0.14, 0.04, 0.18, 0.06)
    D = (INDIGO, LINEN, MADDER, CHARCOAL, MUSTARD, CHARCOAL, GREEN, LINEN, INDIGO, MUSTARD, MADDER, CHARCOAL)
    k = 3.0 / (2 * sum(W) + 0.74)
    x, teeth = -1.5, {}
    lie = lambda a, z: 0.0165 + 0.004 * math.sin(a * 5 + z * 3)
    for w, dy in zip(W, D):
        w *= k
        if dy in (MADDER, GREEN) or (dy == INDIGO and x > -1.4):
            for a, out in ((x, -1), (x + w, 1)):
                v, f = teeth.setdefault(dy, ([], []))
                for i in range(16):
                    z = -1.0 + 0.125 * i
                    for sx in (-1, 1):                             # both halves of the rug
                        o, aa, dd = len(v), a * -sx, out * -sx
                        v += [(aa, lie(aa, z), z + 0.004), (aa, lie(aa, z), z + 0.121), (aa + dd * 0.034, lie(aa, z), z + 0.0625)]
                        f += [(o, o + 1, o + 2)]
        x += w
    for dy, (v, f) in teeth.items():
        V = A(v)
        p.add(orient(Part(V, f, 'cloth_bone', uv=np.stack([(V[:, 2] + 1) / 2, 0.03 + 0.2 * (V[:, 0] + 1.6) % 0.4], 1)[A(f)], dye=dy, soot=0.10, tint=0.5, wear=0, angle=80), (0, 1, 0)))
    for z in (-0.66, 0.0, 0.66):                                   # stars of eight points, one in another
        for s, y, dy, pale, turn in ((0.285, 0.021, CHARCOAL, 0, 0), (0.262, 0.0235, MADDER, 0, 0), (0.185, 0.026, LINEN, 1, PI / 8), (0.120, 0.0285, INDIGO, 0, 0), (0.055, 0.031, MUSTARD, 1, PI / 8)):
            v = [(0, y, z)] + [((s if i % 2 == 0 else s * 0.66) * math.cos(turn + i * PI / 8), y, z + (s if i % 2 == 0 else s * 0.66) * math.sin(turn + i * PI / 8)) for i in range(16)]
            p.add(orient(Part(v, [(0, 1 + i, 1 + (i + 1) % 16) for i in range(16)], 'cloth_bone', half=pale, soot=0.08, dye=dy, wear=0, tint=0.6), (0, 1, 0)))
    for z in (-0.33, 0.33):
        for s, y, dy, pale in ((0.12, 0.021, MUSTARD, 1), (0.075, 0.0235, GREEN, 0)):
            p.add(orient(Part([(-s, y, z), (0, y, z + s), (s, y, z), (0, y, z - s)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=pale, soot=0.08, dye=dy, wear=0, tint=0.6), (0, 1, 0)))
    return p


HOME = [hanging_lamp, rug, house_quilt, house_cat, house_cat_up, shelf_clothes, shelf_things, counter, coat_pegs, dress_form, *JOINER]

if __name__ == '__main__':
    want = sys.argv[1:]
    out = os.path.join(HERE, 'out')
    os.makedirs(out, exist_ok=True)
    done = []
    for make in HOME:
        if want and make.__name__ not in want:
            continue
        m = spare(make()).finish()
        lo, hi = m['pos'].min(0), m['pos'].max(0)
        print(f"{m['name']:16s} {len(m['idx']):5d} tris {len(m['pos']):5d} verts  x {lo[0]:.2f}..{hi[0]:.2f}  y {lo[1]:.2f}..{hi[1]:.2f}  z {lo[2]:.2f}..{hi[2]:.2f}", flush=True)
        # In this one room nobody comes nearer than three metres: its picture in steps of 8 mm and its shades in ten are plenty, and pack to two thirds.
        near_by(m)
        m['uv'], m['col'] = np.round(m['uv'] * 256) / 256, (np.round(m['col'] * 10) / 10).astype(np.float32)
        done.append(m)
    mesh.write_glb(f'{out}/kit_home_raw.glb', done)
    subprocess.run(['node', os.path.join(HERE, '..', 'pack.mjs'), f'{out}/kit_home_raw.glb', f'{out}/kit_home.glb', '--kit', '--room'], check=True)
