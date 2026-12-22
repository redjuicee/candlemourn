"""Everything that stands in the rooms: wax, iron, wood and what was left behind."""
import math

import numpy as np
from kit_stone import (SOOT_HIGH, WALL_UV, course, courses, octagon, orient, plinth, quad, rect, remap, rubble_stones, strip, STRING, wall_back, wall_top)
from mesh import A, PI, Field, Part, Piece, lathe, panel_stone, pointed, rng_of, slab_cut, stone, sweep, tube, xf


def glow(points, strength, reach):
    P = A(points, float)

    def f(v):
        d = np.min(np.linalg.norm(v[:, None] - P[None], axis=2), axis=1)
        return strength * np.exp(-(d / reach) ** 1.4)
    return f


def wood(l, h, w, r, bevel=0.014, chips=0, chipsize=0.05, layer='wood', drop=(), **kw):
    """A board along x, grain along it."""
    return stone((l, h, w), r, bevel=bevel, chips=chips, chipsize=chipsize, drop=drop, layer=layer, uvoff=(r.random(), r.random()), **kw).fixed()


def wick(x, y, z, h=0.045):
    return lathe([(0.010, y - 0.012), (0.0, y + h)], 3, 'iron', soot=1.0, tint=0.1).moved(xf((x, 0, z)))


def candle(F, r, x, z, h, rad, y0=0.0, drips=5, pool=True, k=0.02, lean=0.0):
    """One burnt candle in a field: slumped body, hollow top, runs with weight in them, a foot of its own wax.
    Returns where the wick stands."""
    ph = r.uniform(0, 6, 3)
    F.cylinder((x, z), rad * 1.12, rad * 0.94, y0, y0 + h, k * 0.6, rad * 0.25,
               wob=lambda a, y: 1 + 0.07 * np.sin(2 * a + ph[0] + 9 * y) + 0.05 * np.sin(3 * a + ph[1] - 14 * y))
    for i in range(drips):
        a = 2 * PI * (i + r.uniform(-0.3, 0.3)) / drips + ph[2]
        L = h * r.uniform(0.25, 1.0) if h > 0.08 else h
        d = rad * 0.93
        rr = rad * r.uniform(0.17, 0.32)
        pts = []
        for t in np.linspace(0, 1, 4):
            b = a + 0.25 * math.sin(3 * t + ph[1]) * t
            pts.append((x + math.sin(b) * (d + 0.15 * rad * t), y0 + h - rr - (L - rr) * t, z + math.cos(b) * (d + 0.15 * rad * t)))
        F.run(pts, rr * 0.8, rr, 1.45, k * 0.55)
    if pool:
        F.ellipsoid((x + r.uniform(-0.3, 0.3) * rad, y0 + 0.004, z + r.uniform(-0.3, 0.3) * rad), (rad * r.uniform(1.8, 2.5), 0.022 + 0.18 * rad, rad * r.uniform(1.8, 2.5)), k * 1.3)
    F.sub_ellipsoid((x, y0 + h + rad * 0.12, z), (rad * 0.74, rad * 0.42, rad * 0.74), 0.008)
    return (x, y0 + h - rad * 0.26, z)


def cluster_of(name, seed, spec, tris, pools=(), vox=0.011, size=(0.62, 0.62, 0.62), reach=0.12):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.45)
    F = Field((-size[0], -0.05, -size[2]), (size[0], size[1], size[2]), vox)
    for x, z, a, b, h in pools:
        F.ellipsoid((x, 0.0, z), (a, h, b), 0.05)
    tips = [candle(F, r, x, z, h, rad, drips=d) for x, z, h, rad, d in spec]
    p.add(F.mesh(tris - 3 * len(tips), cut=lambda v: v[:, 1] < 0.004, emit=glow(tips, 0.55, reach), tint=0.6))
    p.parts[-1].v[:, 1] = np.maximum(p.parts[-1].v[:, 1], 0)
    for x, y, z in tips:
        p.add(wick(x, y, z))
        p.flame(x, y + 0.045, z)
    return p


def candles_a():
    return cluster_of('candles_a', 301, [(-0.03, -0.05, 0.46, 0.062, 5), (0.15, 0.04, 0.27, 0.070, 4), (-0.15, 0.10, 0.14, 0.066, 4)], 296,
                      [(0.0, 0.03, 0.30, 0.22, 0.022)], size=(0.42, 0.55, 0.36), vox=0.010)


def candles_b():
    return cluster_of('candles_b', 307, [(-0.02, -0.10, 0.52, 0.066, 4), (0.19, -0.04, 0.36, 0.060, 3), (-0.23, 0.02, 0.29, 0.072, 4), (0.05, 0.13, 0.18, 0.074, 3),
                                         (0.30, 0.13, 0.11, 0.058, 2)], 300, [(0.03, 0.03, 0.44, 0.30, 0.026)], size=(0.58, 0.62, 0.46))


def candles_c():
    """Burnt right down: stubs drowning in one cake of wax."""
    return cluster_of('candles_c', 311, [(-0.20, -0.04, 0.17, 0.085, 3), (0.05, -0.12, 0.23, 0.080, 4), (0.24, 0.06, 0.11, 0.088, 2)], 300,
                      [(0.0, 0.0, 0.46, 0.33, 0.055), (-0.28, 0.16, 0.20, 0.15, 0.035), (0.30, -0.12, 0.22, 0.16, 0.04), (0.10, 0.26, 0.15, 0.16, 0.03)], size=(0.62, 0.40, 0.52), reach=0.15)


def face_of(y):
    """How far the wall stands out at a height: plinth, string course."""
    a = 0.092 * np.clip((0.57 - y) / 0.13, 0, 1)
    b = 0.11 * np.clip(1 - np.abs(y - 3.05) / 0.14, 0, 1) ** 0.7
    return np.maximum(a, b)


def wall_runs(F, r, n, x0, x1, top, spread, z0=0.0, rad=(0.028, 0.065), low=0.15, k=0.035, lean=0.10):
    """Curtains of wax down a wall. The longest runs reach the floor."""
    for i in range(n):
        x = x0 + (x1 - x0) * ((i + r.random()) / n)
        t = top - spread * r.random() ** 1.5
        c = 1 - abs((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 1.5
        e = max(low * r.random(), t - (t - low) * (0.35 + 0.9 * c) * r.uniform(0.6, 1.2))
        rr = r.uniform(*rad)
        w = r.uniform(-1, 1) * 0.05
        pts = [(x + w * math.sin(3.1 * s + i), t + (e - t) * s, z0 + rr * 0.25 + float(face_of(t + (e - t) * s))) for s in np.linspace(0, 1, 14)]
        F.run(pts, rr * 0.7, rr, 1.4, k)


def drip(name, seed, w, top, n, tris, pool):
    r = rng_of(seed)
    p = Piece(name, wall=True)
    F = Field((-w - 0.35, -0.06, -0.10), (w + 0.35, top + 0.15, 0.95), 0.027)
    wall_runs(F, r, n, -w, w, top, 0.8, low=0.05)
    ph = r.uniform(0, 6, 3)                                 # the sheet they run over, wide in the middle, ragged above
    hw = w * (0.92 - 0.30 * np.abs(F.Y / top - 0.35)) * (1 + 0.10 * np.sin(5 * F.Y + ph[0]) + 0.05 * np.sin(11 * F.Y + ph[1]))
    head = top * (0.62 + 0.10 * np.sin(F.X * 9 + ph[2]))
    th = face_of(F.Y) + 0.035 * np.clip((hw - np.abs(F.X)) / 0.10, 0, 1) ** 0.5 * np.clip((head - F.Y) / 0.4, 0, 1) ** 0.5
    sheet = np.maximum(np.maximum(F.Z - th, np.abs(F.X) - hw), F.Y - head) * 0.8
    F.join((slice(None),) * 3, sheet.astype(np.float32), 0.03)
    for x, z, a, b, h in pool:
        F.ellipsoid((x, 0, z), (a, h, b), 0.12)
    p.add(F.mesh(tris, cut=lambda v: (v[:, 2] < 0.012) | (v[:, 1] < 0.004), tint=0.45, soot=lambda v: 0.5 * np.clip((v[:, 1] - 1.6) / 1.4, 0, 1)))
    q = p.parts[-1].v
    q[:, 1], q[:, 2] = np.maximum(q[:, 1], 0), np.maximum(q[:, 2], 0)
    return p


def drip_a():
    return drip('drip_a', 331, 0.42, 2.7, 9, 300, [(0.0, 0.10, 0.52, 0.34, 0.10), (0.18, 0.34, 0.22, 0.20, 0.05), (-0.25, 0.28, 0.24, 0.22, 0.05)])


def drip_b():
    return drip('drip_b', 337, 0.75, 3.3, 14, 300, [(0.0, 0.10, 0.90, 0.42, 0.13), (0.45, 0.44, 0.28, 0.26, 0.06), (-0.40, 0.42, 0.30, 0.30, 0.06), (0.0, 0.5, 0.22, 0.24, 0.05)])


# the great candle ---------------------------------------------------------------------------------------------

def great_candle():
    """One candle, fed with everybody's. Three tiers of runs, ledges where they set, and a blanket somebody keeps darning."""
    r = rng_of(401)
    p = Piece('great_candle', ao_reach=1.6)
    F = Field((-2.1, -0.10, -2.1), (2.1, 7.2, 2.1), 0.042)
    ph = r.uniform(0, 6, 6)
    wob = lambda a, y: 1 + 0.06 * np.sin(3 * a + ph[0] + 0.7 * y) + 0.05 * np.sin(5 * a + ph[1] - 0.9 * y) + 0.03 * np.sin(9 * a + ph[2] + 0.5 * y)
    F.cylinder((0, 0), 1.12, 0.92, 0, 2.6, 0.2, 0.12, wob)
    F.cylinder((0.03, -0.02), 0.96, 0.78, 2.4, 4.7, 0.25, 0.12, wob)
    F.cylinder((-0.02, 0.02), 0.80, 0.68, 4.5, 6.72, 0.25, 0.16, wob)
    # collars: wax that set where it stopped and was run over again
    for y, rad, th in ((1.62, 1.13, 0.13), (3.10, 1.02, 0.12), (4.72, 0.87, 0.11), (6.38, 0.735, 0.13)):
        q = r.uniform(0, 6, 4)
        col = lambda a, _, q=q: 1 + 0.07 * np.sin(2 * a + q[0]) + 0.05 * np.sin(5 * a + q[1]) + 0.035 * np.sin(11 * a + q[2])
        F.cylinder((0, 0), rad, rad * 0.93, y - th, y + th * 0.6, 0.16, 0.08, col)
    # the runs
    def run(a, y0, y1, d0, d1, rr, w):
        pts = [(math.sin(a + w * math.sin(2.6 * s)) * (d0 + (d1 - d0) * s), y0 + (y1 - y0) * s, math.cos(a + w * math.sin(2.6 * s)) * (d0 + (d1 - d0) * s)) for s in np.linspace(0, 1, 7)]
        F.run(pts, rr * 0.75, rr, 1.5, 0.06)
    body = lambda y: 1.12 - 0.44 * y / 6.7
    for n, hi, lo, lens, rad in ((16, 6.75, 6.2, (0.8, 2.6), (0.05, 0.10)), (20, 5.4, 3.6, (0.8, 2.3), (0.06, 0.12)), (22, 3.7, 2.0, (0.7, 2.2), (0.07, 0.14)), (22, 2.3, 1.0, (0.6, 2.2), (0.07, 0.15))):
        for i in range(n):
            a = 2 * PI * (i + r.uniform(-0.45, 0.45)) / n
            y0 = r.uniform(lo, hi)
            if math.cos(a) < -0.6 and i % 3:                 # its back is to the wall for good
                continue
            y1 = max(0.03, y0 - r.uniform(*lens))
            run(a, y0, y1, body(y0) - 0.03, body(y1) + r.uniform(0.0, 0.10), r.uniform(*rad), r.uniform(-0.12, 0.12))
    # other people's candles, burnt into its foot
    tips = []
    for a, d, h, rad in ((0.35, 1.30, 0.95, 0.13), (0.95, 1.36, 0.55, 0.12), (1.75, 1.28, 1.25, 0.14), (2.7, 1.32, 0.7, 0.13), (3.6, 1.30, 1.0, 0.13), (4.4, 1.34, 0.5, 0.12), (5.15, 1.26, 1.4, 0.13), (5.85, 1.36, 0.75, 0.12)):
        candle(F, r, math.sin(a) * d, math.cos(a) * d, h, rad, drips=4, k=0.05)
    # the foot spreads in lobes
    for i in range(15):
        a = 2 * PI * (i + r.uniform(-0.4, 0.4)) / 15
        d, b = r.uniform(1.10, 1.42), r.uniform(0.26, 0.46)
        F.ellipsoid((math.sin(a) * d, 0, math.cos(a) * d), (b, r.uniform(0.08, 0.20), b), 0.16)
    F.ellipsoid((0, 0, 0), (1.55, 0.34, 1.55), 0.35)
    before = F.d.copy()
    # the crater, one side melted low so the light spills to the front
    F.sub_ellipsoid((0, 6.82, 0), (0.56, 0.42, 0.56), 0.05)
    F.sub_ellipsoid((0.30, 6.80, 0.34), (0.30, 0.34, 0.30), 0.06)
    F.sub_ellipsoid((0, 6.55, 0), (0.40, 0.22, 0.40), 0.05)
    tip = (0.0, 6.42, 0.0)
    em = lambda v: np.clip(0.95 * np.exp(-np.maximum(0, 6.6 - v[:, 1]) / 0.75) + 0.10 * np.exp(-np.maximum(0, 6.6 - v[:, 1]) / 2.6), 0, 1)
    p.add(F.mesh(4380, cut=lambda v: v[:, 1] < 0.006, emit=em, tint=0.5))
    p.parts[-1].v[:, 1] = np.maximum(p.parts[-1].v[:, 1], 0)
    # molten pool round the wick
    p.add(lathe([(0.44, 6.40), (0.20, 6.41), (0.0, 6.41)], 10, 'wax', emit=1.0, tint=1.0))
    p.add(tube([(0, 6.36, 0), (0.02, 6.55, 0.01), (-0.02, 6.70, 0.02)], [0.05, 0.045, 0.03], 5, 'iron', caps=True, soot=1.0, tint=0))
    p.flame(-0.02, 6.72, 0.02)
    # the blanket: hugs what was there when it was wound on, sags, and has been mended again and again
    from scipy.ndimage import map_coordinates
    grid = np.arange(0.9, 1.75, 0.02)

    def skin(a, y):
        """How far out the wax stands at an angle and a height."""
        P = np.stack([math.sin(a) * grid, np.full(len(grid), y), math.cos(a) * grid])
        d = map_coordinates(before, (P - F.lo[:, None]) / F.h, order=1, mode='nearest')
        k = np.nonzero(d < 0)[0]
        return grid[k[-1]] if len(k) else 0.9
    seg, ys = 28, (2.10, 1.86, 1.60, 1.34)
    ang = [-2.0 + 4.3 * i / seg for i in range(seg + 1)]
    raw = A([[max(skin(a + e, y + g) for e in (-0.07, 0, 0.07) for g in (-0.08, 0.05)) for y in ys] for a in ang])
    raw = np.maximum(raw, np.maximum(np.roll(raw, 1, 0), np.roll(raw, -1, 0)) - 0.05)
    v, uv = [], []
    for i, a in enumerate(ang):
        t = i / seg
        sag = 0.10 * math.sin(a * 1.7 + 0.4) - 0.14 * (abs(t - 0.5) * 2) ** 3
        for j, y in enumerate(ys):
            yy = y + sag * (0.6 + 0.25 * j) + (r.uniform(-0.09, 0.07) if j == 3 else r.uniform(-0.03, 0.03))
            d = raw[i, j] + 0.018 + 0.028 * (0.5 + 0.5 * math.sin(a * 13 + 0.7)) * (0.4 + 0.3 * j)
            v.append((math.sin(a) * d, yy, math.cos(a) * d))
            uv.append((t * 2.6, 0.03 + 0.42 * j / 3))
    f = []
    for i in range(seg):
        for j in range(3):
            a = i * 4 + j
            f += [(a, a + 1, a + 5), (a, a + 5, a + 4)] if (i + j) % 2 else [(a, a + 1, a + 4), (a + 1, a + 5, a + 4)]
    f, uv, v = A(f), A(uv), A(v)
    c = Part(v, f, 'cloth_bone', uv=uv[f], angle=75, tint=0.45, soot=0.18, wear=0)
    fn = np.cross(c.v[f[0, 1]] - c.v[f[0, 0]], c.v[f[0, 2]] - c.v[f[0, 0]])
    if fn @ (c.v[f[0]].mean(0) * (1, 0, 1)) < 0:
        c.f, c.uv = c.f[:, ::-1], c.uv[:, ::-1]
    p.add(c)
    for i0, i1, j, e, tn in ((9, 11, 1, 0.012, 1.0), (11, 12, 0, 0.012, 0.0), (15, 16, 1, 0.014, 0.9), (16, 19, 0, 0.010, 0.05), (21, 22, 1, 0.012, 1.0), (4, 6, 1, 0.012, 0.1)):   # darns
        q, g = [], []
        for i in range(i0, i1 + 1):
            w0, w1 = v[i * 4 + j], v[i * 4 + j + 1]
            for w in (w0 * 0.86 + w1 * 0.14, w0 * 0.10 + w1 * 0.90):
                q.append(w * (1 + e / np.hypot(w[0], w[2]), 1, 1 + e / np.hypot(w[0], w[2])))
        k = len(q) // 2
        for i in range(k - 1):
            g += [(2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2)]
        p.add(orient(Part(q, g, 'cloth_bone', half=0, tint=tn, soot=0.35 * (1 - tn), uvoff=(0.13 * i0, 0), uvrot=90 if tn > 0.5 else 0, wear=0), A(q).mean(0) * (1, 0, 1)))
    # and wax has run over it since
    G = Field((-1.7, 0.9, -1.0), (1.7, 2.9, 1.8), 0.032)
    for a, y0, y1, rr in ((0.05, 2.55, 1.30, 0.060), (0.22, 2.45, 1.75, 0.045), (1.18, 2.60, 1.45, 0.065), (-0.75, 2.5, 1.25, 0.055), (1.32, 2.5, 1.95, 0.045)):
        i = int(round((a + 2.0) / 4.3 * seg))
        pts = []
        for y in np.linspace(y0, y1, 6):
            jj = int(np.argmin(np.abs(A(ys) - y)))
            d = (raw[i, jj] + 0.035) if y < 2.2 else skin(a, y)
            pts.append((math.sin(a) * d, y, math.cos(a) * d))
        G.run(pts, rr * 0.8, rr, 1.4, 0.05)
    p.add(G.mesh(260, emit=0.05, tint=0.7))
    return p


# iron and light ---------------------------------------------------------------------------------------------------

def brazier():
    r = rng_of(421)
    p = Piece('brazier', ao_reach=0.6)
    seg = 12
    p.add(lathe([(0.05, 0.72), (0.24, 0.76), (0.37, 0.88), (0.40, 0.98), (0.45, 1.00), (0.45, 1.05), (0.38, 1.05), (0.34, 0.96)], seg, 'iron', angle=30, tint=0.5))
    p.add(lathe([(0.355, 0.985), (0.18, 1.05), (0.0, 1.07)], seg, 'rough', angle=30, emit=lambda v: 0.30 - 0.6 * np.hypot(v[:, 0], v[:, 2]), soot=0.85, tint=0))
    for i in range(6):                                        # coals
        a, d = i * 1.05 + 0.3, 0.10 + 0.13 * (i % 2)
        s = stone((0.13, 0.10, 0.12), r, bevel=0, chips=1, jitter=0.25, drop=('-y',), layer='rough', emit=lambda v: np.clip(0.75 - (v[:, 1] - 1.02) * 5, 0.05, 0.9), soot=0.8, angle=15)
        p.add(s, m=xf((math.sin(a) * d, 1.08, math.cos(a) * d), ry=r.uniform(0, 90), rx=12))
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 3
        pts = [(0.41, 0.98), (0.44, 0.78), (0.26, 0.52), (0.24, 0.30), (0.42, 0.05), (0.50, 0.03)]
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in pts], [0.030, 0.036, 0.036, 0.034, 0.036, 0.04], 4, 'iron', turn=0.4))
    p.add(lathe([(0.27, 0.40), (0.31, 0.43), (0.27, 0.46)], seg, 'iron', angle=20))
    p.add(lathe([(0.0, 0.50), (0.07, 0.58), (0.05, 0.72)], 6, 'iron'))
    p.flame(0, 1.10, 0)
    return p


def vigil_lamp():
    r = rng_of(431)
    p = Piece('vigil_lamp', ao_reach=0.8)
    p.add(octagon(0.45, 0.0, 0.11, 0.025, tint=0.3), octagon(0.33, 0.11, 0.24, 0.03, tint=0.7))
    p.add(lathe([(0.17, 0.24), (0.19, 0.29), (0.10, 0.36), (0.065, 0.50), (0.065, 0.70), (0.12, 0.76), (0.12, 0.80), (0.062, 0.86), (0.055, 1.06), (0.09, 1.12), (0.22, 1.20), (0.29, 1.235), (0.29, 1.275), (0.0, 1.275)],
                12, 'iron', angle=32, tint=0.4))
    hexa = [(i * PI / 3 + PI / 6) for i in range(6)]
    R = 0.262
    for i, a in enumerate(hexa):                              # cage: posts, and a pointed arch on each side
        x, z = math.sin(a) * R, math.cos(a) * R
        p.add(tube([(x, 1.27, z), (x, 1.93, z)], 0.024, 4, 'iron', caps=False, turn=a))
        p.add(lathe([(0.035, 1.90), (0.030, 2.00), (0.0, 2.14)], 4, 'iron').moved(xf((x * 1.12, 0, z * 1.12))))
        b = a + PI / 6
        d = R * math.cos(PI / 6)
        w = R * math.sin(PI / 6) - 0.015
        m = xf((math.sin(b) * d, 0, math.cos(b) * d), ry=math.degrees(b))
        p.add(tube([(x, y, 0) for x, y in pointed(w, 1.66, w * 2.0, 2)], 0.017, 3, 'iron', caps=False), m=m)
        # gablet over it
        g = [(-w - 0.025, 1.87), (w + 0.025, 1.87), (0, 2.10)]
        p.add(Part([(*g[0], 0.03), (*g[1], 0.03), (*g[2], 0.0), (0, 1.99, -0.12)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], 'iron', angle=20), m=m)
        p.add(tube([(-w, 1.42, 0), (w, 1.42, 0)], 0.012, 3, 'iron', caps=False), m=m)
    p.add(lathe([(0.27, 1.86), (0.33, 1.875), (0.32, 1.90), (0.17, 2.02), (0.075, 2.22), (0.05, 2.25), (0.075, 2.27), (0.05, 2.295)], 6, 'iron', start=30, angle=25, tint=0.35))
    p.add(lathe([(0.062, 2.285), (0.066, 2.305), (0.016, 2.40), (0.0, 2.41)], 6, 'iron', tint=0.8))   # a snuffer for a finial
    # three stays from the foot
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 6
        pts = [(0.235, 0.24), (0.20, 0.42), (0.10, 0.62), (0.075, 0.74)]
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in pts], [0.030, 0.024, 0.022, 0.018], 4, 'iron', caps=False))
        pts = [(0.075, 0.92), (0.17, 1.00), (0.235, 1.10), (0.235, 1.21)]
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in pts], [0.016, 0.022, 0.020, 0.018], 4, 'iron', caps=False))
    F = Field((-0.5, 0.05, -0.5), (0.5, 1.80, 0.5), 0.0135)
    tip = candle(F, r, 0, 0, 0.27, 0.085, y0=1.275, drips=6, k=0.02)
    for i in range(7):                                         # wax over the lip of the dish, down stem and step
        a = 0.6 + i * 0.93
        L = r.uniform(0.07, 0.30)
        F.run([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.20, 1.285), (0.285, 1.28), (0.30, 1.24), (0.295, 1.24 - L * 0.5), (0.295, 1.24 - L))], 0.020, 0.017, 1.4, 0.02)
    F.ellipsoid((0.02, 1.28, 0.0), (0.21, 0.018, 0.21), 0.02)
    F.ellipsoid((0.10, 0.245, 0.10), (0.16, 0.03, 0.15), 0.04)
    F.run([(0.17, 0.25, 0.17), (0.25, 0.245, 0.23), (0.262, 0.18, 0.243), (0.27, 0.12, 0.25)], 0.03, 0.035, 1.3, 0.04)
    p.add(F.mesh(430, emit=glow([tip], 0.6, 0.16), tint=0.7, cut=lambda v: v[:, 1] < 0.112))
    p.add(wick(*tip))
    p.flame(tip[0], tip[1] + 0.045, tip[2])
    return p


def candelabrum():
    r = rng_of(439)
    p = Piece('candelabrum', ao_reach=0.5)
    p.add(lathe([(0.075, 0.16), (0.045, 0.24), (0.030, 0.50), (0.055, 0.56), (0.028, 0.62), (0.026, 1.08), (0.06, 1.13), (0.026, 1.20), (0.022, 1.42)], 6, 'iron', angle=50))
    for i in range(3):
        a = i * 2 * PI / 3
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.03, 0.30), (0.16, 0.20), (0.24, 0.05), (0.30, 0.03))], [0.028, 0.028, 0.026, 0.034], 4, 'iron'))
    F = Field((-0.5, 0.95, -0.35), (0.5, 1.80, 0.35), 0.0125)
    tips = []
    seats = [(0, 0, 1.42)] + [(math.sin(a) * 0.30, math.cos(a) * 0.30, 1.25 + 0.05 * (i % 2)) for i, a in enumerate((PI / 2, PI / 2 + 1.25, -PI / 2, -PI / 2 + 1.25))]
    for i, (x, z, y) in enumerate(seats):
        if i:
            d = math.hypot(x, z)
            ux, uz = x / d, z / d
            p.add(tube([(ux * q, w, uz * q) for q, w in ((0.02, 1.12), (0.15, y - 0.24), (0.27, y - 0.16), (0.30, y - 0.01))], [0.020, 0.020, 0.018, 0.016], 4, 'iron', caps=False))
        p.add(lathe([(0.015, y - 0.03), (0.075, y), (0.072, y + 0.015), (0.0, y + 0.012)], 6, 'iron', angle=30).moved(xf((x, 0, z))))
        tips.append(candle(F, r, x, z, (0.20, 0.17, 0.11, 0.14, 0.19)[i], 0.036, y0=y + 0.01, drips=3, pool=False, k=0.014))
        F.run([(x + 0.05, y + 0.015, z + 0.04), (x + 0.066, y - 0.01, z + 0.05), (x + 0.066, y - 0.09 - 0.04 * i % 0.1, z + 0.05)], 0.013, 0.012, 1.4, 0.012)
    p.add(F.mesh(158, emit=glow(tips, 0.6, 0.08), tint=0.6))
    for x, y, z in tips:
        p.add(wick(x, y, z, 0.035))
        p.flame(x, y + 0.035, z)
    return p


def wall_torch():
    r = rng_of(443)
    p = Piece('wall_torch', wall=True, ao_reach=0.5)
    p.add(slab_cut([(-0.075, 1.50), (0.0, 1.42), (0.075, 1.50), (0.075, 1.98), (0.0, 2.08), (-0.075, 1.98)], 0.0, 0.035, 'iron', bevel=0.012, back=False, angle=25))
    p.add(tube([(0, 1.56, 0.02), (0, 1.52, 0.14), (0, 1.60, 0.26), (0, 1.78, 0.30)], [0.024, 0.028, 0.028, 0.024], 4, 'iron', caps=False, turn=0.785))
    p.add(tube([(0, 1.88, 0.02), (0, 1.86, 0.20)], 0.016, 4, 'iron', caps=False))
    p.add(lathe([(0.03, 1.74), (0.085, 1.80), (0.11, 1.92), (0.135, 1.94), (0.125, 1.97), (0.085, 1.955)], 8, 'iron', angle=30).moved(xf((0, 0, 0.30))))
    for i in range(4):
        a = i * PI / 2 + PI / 4
        p.add(lathe([(0.018, 1.95), (0.0, 2.10)], 3, 'iron').moved(xf((math.sin(a) * 0.125, 0, 0.30 + math.cos(a) * 0.125))))
    F = Field((-0.25, 1.55, 0.05), (0.25, 2.2, 0.55), 0.0125)
    F.cylinder((0, 0.30), 0.085, 0.060, 1.90, 2.05, 0.02, 0.02)
    F.sub_ellipsoid((0, 2.06, 0.30), (0.046, 0.03, 0.046), 0.01)
    for a, L in ((0.4, 0.22), (1.9, 0.13), (3.4, 0.17), (5.0, 0.28)):
        F.run([(math.sin(a) * d, y, 0.30 + math.cos(a) * d) for d, y in ((0.06, 2.0), (0.125, 1.975), (0.142, 1.94), (0.135, 1.95 - L))], 0.018, 0.015, 1.4, 0.02)
    p.add(F.mesh(118, emit=glow([(0, 2.03, 0.30)], 0.6, 0.10), tint=0.6))
    p.add(wick(0, 2.045, 0.30))
    p.flame(0, 2.10, 0.30)
    return p


def chain():
    """Hangs from 4 m to the floor. Long heavy links, turned a quarter each, the last one a pull ring."""
    r = rng_of(449)
    p = Piece('chain', ao_reach=0.25)
    y, i = 0.29, 0
    while y < 4.0:
        l, w = 0.40, 0.085
        a = 90 * (i % 2) + r.uniform(-9, 9)
        k = [(0, y - 0.02, 0), (w, y + l * 0.5, 0), (0, y + l, 0), (-w, y + l * 0.5, 0)]
        p.add(tube(k, 0.024, 3, 'iron', closed=True, up=(0, 0, 1), angle=70, uvoff=(r.random(), 0), soot=lambda v: 0.6 * np.clip((v[:, 1] - 2) / 2, 0, 1)), m=xf(ry=a))
        y += l * 0.93
        i += 1
    a = np.arange(6) * PI / 3
    p.add(tube([(0.15 * math.cos(t), 0.155 + 0.14 * math.sin(t), 0) for t in a], 0.027, 3, 'iron', closed=True, up=(0, 0, 1), angle=70))
    return p


# stone furniture ----------------------------------------------------------------------------------------------------

def tomb_chest(p, r, hollow=False):
    p.add(stone((1.10, 0.13, 2.20), r, bevel=0.03, chips=1, chipsize=0.10, drop=('-y',), layer='trim', tint=0.4), m=xf((0, 0.065, 0)))
    b = stone((0.88, 0.60, 1.98), r, bevel=0.0, chips=0, drop=('-y', '+y'), layer='trim', tint=0.6)
    p.add(b, m=xf((0, 0.42, 0)))

    def arcade(L, n, m):
        s = L / n
        for i in range(n + 1):
            x = -L / 2 + i * s
            p.add(orient(Part([(x - 0.045, 0.13, 0), (x, 0.13, 0.055), (x + 0.045, 0.13, 0), (x - 0.045, 0.72, 0), (x, 0.72, 0.055), (x + 0.045, 0.72, 0)],
                              [(0, 1, 4), (0, 4, 3), (1, 2, 5), (1, 5, 4)], 'trim', angle=20, tint=0.8), (0, 0, 1)), m=m)
        for i in range(n):
            x = -L / 2 + (i + 0.5) * s
            w = s / 2 - 0.02
            P = pointed(w, 0.44, w * 1.7, 2, x)
            v = []
            for q in P:
                v.append((*q, 0.045))
            v += [(x - s / 2, 0.72, 0.045), (x + s / 2, 0.72, 0.045)]
            k = len(P)
            f = [(0, 1, k), (1, 2, k), (2, k + 1, k), (2, 3, k + 1), (3, 4, k + 1)]
            v2 = v + [(*q, 0.0) for q in P]
            f += [(j, k + 2 + j, k + 3 + j) for j in range(k - 1)] + [(j, k + 3 + j, j + 1) for j in range(k - 1)]
            q = orient(Part(v2, f, 'trim', angle=20, tint=0.8), (0, 0, 1))
            p.add(q, m=m)
    for sx in (-1, 1):
        arcade(1.98, 4, xf((sx * 0.44, 0, 0), ry=90 * sx))
    arcade(0.88, 2, xf((0, 0, 0.99)))
    arcade(0.88, 2, xf((0, 0, -0.99), ry=180))


def snuffer_relief(z0, z1, y):
    """The trade's mark, carved the length of the lid."""
    v = [(-0.035, y, z0), (0, y + 0.022, z0), (0.035, y, z0), (-0.035, y, z1), (0, y + 0.022, z1), (0.035, y, z1)]
    a = orient(Part(v, [(0, 1, 4), (0, 4, 3), (1, 2, 5), (1, 5, 4)], 'trim', angle=20, tint=0.9), (0, 1, 0))
    v = [(-0.17, y, z0), (0.17, y, z0), (0.05, y, z0 - 0.36), (-0.05, y, z0 - 0.36), (0, y + 0.035, z0), (0, y + 0.03, z0 - 0.36)]
    b = orient(Part(v, [(0, 4, 5), (0, 5, 3), (4, 1, 2), (4, 2, 5), (0, 1, 4), (3, 5, 2)], 'trim', angle=20, tint=0.9), (0, 1, 0))
    return [a, b]


def sarcophagus():
    r = rng_of(461)
    p = Piece('sarcophagus', ao_reach=0.7)
    tomb_chest(p, r)
    p.add(stone((1.06, 0.18, 2.16), r, bevel=0.055, chips=2, chipsize=0.16, drop=('-y',), layer='trim', tint=0.5, uvoff=(0.2, 0.4)), m=xf((0, 0.81, 0)))
    p.add(snuffer_relief(-0.42, 0.86, 0.899))
    F = Field((-0.8, -0.04, 0.1), (0.8, 1.05, 1.5), 0.024)
    for x, z, a, b in ((0.30, 0.90, 0.26, 0.24), (0.44, 0.66, 0.18, 0.22), (0.12, 1.00, 0.20, 0.14)):
        F.ellipsoid((x, 0.90, z), (a, 0.035, b), 0.05)
    for x, z, L in ((0.50, 0.95, 0.72), (0.57, 0.72, 0.42), (0.57, 0.52, 0.22), (0.35, 1.12, 0.85), (0.14, 1.12, 0.35), (0.52, 1.08, 0.88)):
        F.run([(x * 0.85, 0.90, z * 0.93), (x, 0.88, z), (x, 0.80, z), (x, 0.90 - L * 0.7, z), (x, 0.92 - L, z)], 0.03, 0.032, 1.4, 0.04)
    F.ellipsoid((0.48, 0.0, 1.14), (0.28, 0.04, 0.24), 0.06)
    p.add(F.mesh(200, tint=0.5, cut=lambda v: v[:, 1] < 0.004))
    return p


def sarcophagus_open():
    r = rng_of(463)
    p = Piece('sarcophagus_open', ao_reach=0.9)
    tomb_chest(p, r)
    # rim and hollow
    o, i, y0, y1 = (0.44, 0.99), (0.33, 0.88), 0.72, 0.30
    v = [(sx * o[0], y0, sz * o[1]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(sx * i[0], y0, sz * i[1]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = []
    for a in range(4):
        b = (a + 1) % 4
        f += [(a, 4 + b, b), (a, 4 + a, 4 + b)]
    p.add(orient(Part(v, f, 'trim', tint=0.7), (0, 1, 0)))
    dark = lambda v: np.clip((0.75 - v[:, 1]) * 2.0, 0, 0.9)
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        w = i[1] if sx else i[0]
        q = quad((-w, y0, 0), (w, y0, 0), (w, y1, 0), (-w, y1, 0), 'rough', soot=dark, tint=0.2)
        m = xf((-sx * i[0], 0, 0), ry=90 * sx) if sx else xf((0, 0, -sz * i[1]), ry=0 if sz > 0 else 180)
        p.add(orient(q, (0, 0, 1)), m=m)
    # the shape somebody left in the wax
    F = Field((-0.45, 0.15, -1.0), (0.45, 0.80, 1.0), 0.022)
    F.ellipsoid((0, 0.30, 0), (0.42, 0.13, 1.1), 0.05)
    F.sub_ellipsoid((0, 0.46, -0.62), (0.13, 0.12, 0.15), 0.04)
    F.sub_ellipsoid((0, 0.47, -0.15), (0.22, 0.13, 0.36), 0.05)
    F.sub_ellipsoid((0.02, 0.46, 0.45), (0.15, 0.10, 0.42), 0.05)
    p.add(F.mesh(110, tint=0.4, soot=0.1, cut=lambda v: v[:, 1] < 0.31))
    # the lid, broken over the edge: half still on, half on the floor
    a = stone((1.08, 0.17, 1.02), r, bevel=0.04, chips=2, chipsize=0.24, drop=(), layer='trim', tint=0.5, uvoff=(0.2, 0.4))
    p.add([a], m=xf((0.05, 0.80, -0.66), ry=5))
    b = stone((1.08, 0.17, 1.06), r, bevel=0.04, chips=2, chipsize=0.24, drop=(), layer='trim', tint=0.5, uvoff=(0.6, 0.1))
    p.add([b], m=xf((-0.04, 0.42, 1.30), ry=-4) @ xf(rx=64))
    p.add(rubble_stones(r, [(0.42, 0.04, 1.58, 0.14), (-0.62, 0.03, 1.25, 0.11)], layer='trim'))
    return p


def wall_niches():
    r = rng_of(467)
    p = Piece('wall_niches', tile='wall')
    p.add(plinth(r))
    half = 0.76
    for c in (2, 4, 6):
        p.add(courses(r, [c], soot=SOOT_HIGH, chip=0.1, nick=0.2))
    for c in (1, 3, 5):
        y0, y1 = course(c)[0][1], course(c)[0][3]
        for sx in (-1, 1):
            ol = rect(-1, y0, -half, y1) if sx < 0 else rect(half, y0, 1, y1)
            p.add(panel_stone(ol, 0, -0.03, r, bevel=0.03, nick=0.4, tilt=0, uvmap=WALL_UV, soot=SOOT_HIGH))
        # a thin moulded shelf and head
        p.add(stone((1.66, 0.07, 0.10), r, bevel=0.018, chips=1, chipsize=0.05, drop=('-z', '-x', '+x', '-y'), layer='trim', soot=SOOT_HIGH, tint=0.6), m=xf((0, y0 + 0.02, 0.01)))
        dk = 0.45 if c != 3 else 0.0
        if c == 3:                                            # this one is still shut, its name scraped off
            p.add(panel_stone([(-half, y0), (0.22, y0), (0.10, y1), (-half, y1)], -0.05, -0.12, r, bevel=0.03, chip=0, nick=0, layer='trim', uvmap=WALL_UV, uvoff=(0.3, 0.3), tint=0.7))
            p.add(panel_stone([(0.24, y0), (half, y0), (half, y1 - 0.02), (0.36, y1 - 0.2), (0.22, y0 + 0.3)], -0.045, -0.12, r, bevel=0.03, chip=0, nick=0, layer='trim', uvmap=WALL_UV, uvoff=(0.1, 0.6), tint=0.55))
            p.add(orient(Part([(-0.62, y0 + 0.14, -0.048), (-0.05, y0 + 0.12, -0.048), (-0.09, y0 + 0.36, -0.048), (-0.36, y0 + 0.42, -0.048), (-0.60, y0 + 0.37, -0.048)], [(0, 1, 2), (0, 2, 3), (0, 3, 4)], 'rough', tint=1.0, uvscale=0.7), (0, 0, 1)))
        D = -0.46
        S = lambda v: np.clip(-v[:, 2] * 1.7, 0, 0.8)
        for q, d in ((quad((-half, y0, D), (half, y0, D), (half, y1, D), (-half, y1, D), 'rough', soot=0.85, tint=0.1), (0, 0, 1)),
                     (quad((-half, y0 + 0.01, 0), (half, y0 + 0.01, 0), (half, y0 + 0.01, D), (-half, y0 + 0.01, D), 'trim', soot=S, tint=0.3), (0, 1, 0)),
                     (quad((-half, y0, 0), (-half, y0, D), (-half, y1, D), (-half, y1, 0), 'rough', soot=S, tint=0.3), (1, 0, 0)),
                     (quad((half, y0, 0), (half, y0, D), (half, y1, D), (half, y1, 0), 'rough', soot=S, tint=0.3), (-1, 0, 0)),
                     (quad((-half, y1, 0), (half, y1, 0), (half, y1, D), (-half, y1, D), 'rough', soot=S, tint=0.3), (0, -1, 0))):
            if c != 3 or d == (0, 1, 0):
                p.add(orient(q, d))
    # who is in them: shrouded in wax that found its way out
    for c, sg, tr in ((1, 1, 250), (5, -1, 215)):
        y = course(c)[0][1] + 0.01
        F = Field((-0.80, y - 0.55, -0.50), (0.80, y + 0.52, 0.22), 0.020)
        z = -0.15
        F.ellipsoid((sg * -0.52, y + 0.15, z), (0.115, 0.125, 0.105), 0.04)            # head
        F.capsule((sg * -0.40, y + 0.12, z), (sg * -0.05, y + 0.13, z), 0.115, 0.135, 0.07)  # chest, hands folded on it
        F.capsule((sg * -0.22, y + 0.24, z + 0.05), (sg * -0.02, y + 0.22, z + 0.05), 0.045, 0.045, 0.05)
        F.capsule((sg * -0.05, y + 0.11, z), (sg * 0.35, y + 0.10, z), 0.12, 0.09, 0.07)
        F.capsule((sg * 0.35, y + 0.10, z), (sg * 0.58, y + 0.08, z), 0.09, 0.06, 0.06)
        F.ellipsoid((sg * 0.62, y + 0.12, z), (0.055, 0.115, 0.075), 0.04)              # feet
        F.ellipsoid((0, y, z - 0.02), (0.74, 0.045, 0.20), 0.05)
        for x, L, rr in (((-0.38, 0.46, 0.038), (-0.29, 0.20, 0.030), (0.12, 0.30, 0.034), (0.20, 0.52, 0.042), (0.47, 0.14, 0.028)) if c == 1 else ((-0.10, 0.50, 0.040), (-0.01, 0.24, 0.032), (0.46, 0.38, 0.036), (-0.55, 0.12, 0.028))):
            F.run([(x, y + 0.03, -0.10), (x, y + 0.03, 0.03), (x, y - 0.02, 0.075), (x + 0.01, y - 0.05 - L * 0.5, 0.055 if L < 0.3 else 0.03), (x + 0.015, y - 0.05 - L, 0.045)], rr, rr, 1.4, 0.03)
        p.add(F.mesh(tr, tint=0.45, soot=0.25 if c == 5 else 0.05, cut=lambda v: (v[:, 2] < -0.36) | (v[:, 1] < y + 0.008) & (v[:, 2] < 0.0)))
    p.add(strip(r, STRING, soot=0.45), wall_top(r), wall_back())
    return p


def bell_fallen():
    r = rng_of(479)
    p = Piece('bell_fallen', ao_reach=0.9)
    # crown down in the broken floor, mouth to the dark, tipped towards the front
    H = 1.32
    prof = [(0.30, 0.0), (0.40, 0.10), (0.44, 0.30), (0.475, 0.34), (0.455, 0.42), (0.50, 0.66), (0.60, 0.97), (0.645, 1.00), (0.655, 1.05), (0.72, 1.17), (0.80, H - 0.04), (0.80, H), (0.74, H), (0.62, 1.15), (0.56, 0.98)]
    m = xf((0.02, -0.10, -0.02), ry=20) @ xf(rx=11)
    p.add(lathe(prof, 15, 'iron', angle=32, tint=0.55, soot=0.1), m=m)
    p.add(lathe([(0.66, 1.17), (0.40, 1.185), (0.0, 1.18)], 12, 'wax', angle=60, emit=lambda v: np.clip(0.62 - 0.55 * np.hypot(v[:, 0], v[:, 2]), 0.12, 0.6), tint=0.9,
                wobble=lambda a, y: 1 + 0.02 * np.sin(5 * a)), m=xf((0.02, -0.10, -0.02), ry=20) @ xf(rx=11) @ xf(rx=-8, t=(0, 0.0, 0.0)))
    F = Field((-1.0, -0.04, -0.6), (1.0, 1.35, 1.35), 0.027)
    fr = A([0.36, 0, 0.93]) / np.linalg.norm([0.36, 0, 0.93])
    for a, L in ((-0.45, 0.45), (-0.20, 1.0), (0.0, 1.3), (0.17, 1.3), (0.42, 0.6)):
        t = 0.35 + a
        pts = []
        for d, y in ((0.66, 1.05), (0.80, 1.08), (0.835, 1.0), (0.74, 0.86), (0.66, 0.66), (0.60, 0.42), (0.60, 0.05)):
            if 1.10 - y <= L:
                pts.append((math.sin(t) * d * 1.03, y, math.cos(t) * d * 1.03))
        F.run(pts, 0.058, 0.062, 1.35, 0.08)
    F.ellipsoid((0.28, 0, 0.78), (0.42, 0.07, 0.34), 0.08)
    F.ellipsoid((0.02, 0, 0.92), (0.24, 0.05, 0.26), 0.08)
    p.add(F.mesh(200, tint=0.55, cut=lambda v: v[:, 1] < 0.004))
    # flagstones it drove up
    for i, a in enumerate((0.9, 2.0, 3.1, 4.2, 5.3)):
        s = stone((0.42, 0.10, 0.36), r, bevel=0.02, chips=1, chipsize=0.14, jitter=0.08, drop=('-y',), layer='slab', uvoff=(r.random(), r.random()))
        p.add(s, m=xf((math.sin(a) * 0.62, 0.05, math.cos(a) * 0.62), ry=math.degrees(a)) @ xf(rx=-20 - 6 * (i % 2)))
    return p


def vat():
    r = rng_of(487)
    p = Piece('vat', ao_reach=0.8)
    n = 7
    for i in range(n):                                          # hearth stones with embers between
        a = 360 / n * i
        s = stone((0.64, 0.24 + 0.03 * (i % 3), 0.24), r, bevel=0.03, chips=1 if i == 3 else 0, chipsize=0.10, drop=('-y', '-z'), layer='rough' if i % 4 == 1 else 'brick', uvoff=(r.random(), r.random()), soot=0.4)
        p.add(s, m=xf(ry=a) @ xf((0, 0.13, 0.71)))
    p.add(lathe([(0.66, 0.06), (0.45, 0.12)], 12, 'rough', emit=0.35, soot=0.8, tint=0))
    p.add(lathe([(0.44, 0.14), (0.62, 0.30), (0.74, 0.55), (0.77, 0.80), (0.84, 0.86), (0.85, 0.94), (0.74, 0.94), (0.70, 0.84)], 16, 'iron', angle=34, tint=0.4, soot=lambda v: np.clip(0.7 - v[:, 1], 0, 0.7)))
    ph = r.uniform(0, 6, 4)
    p.add(lathe([(0.725, 0.865), (0.40, 0.875), (0.0, 0.87)], 16, 'wax', angle=60, tint=1.0, emit=lambda v: np.clip(0.80 + 0.2 * np.sin(v[:, 0] * 9 + ph[0]) * np.sin(v[:, 2] * 8 + ph[1]) - 0.3 * (np.hypot(v[:, 0], v[:, 2]) > 0.7), 0, 1)))
    for sx in (-1, 1):
        a = np.arange(6) * PI / 3
        p.add(tube([(sx * 0.86, 0.72 + 0.12 * math.sin(t), 0.12 * math.cos(t)) for t in a], 0.024, 3, 'iron', closed=True, up=(1, 0, 0), angle=70))
    F = Field((-1.05, -0.04, -1.05), (1.05, 1.02, 1.05), 0.032)
    for a, L in ((0.15, 0.55), (0.50, 0.95), (0.80, 0.70), (1.45, 0.40), (3.3, 0.6), (5.4, 0.85)):
        pts = [(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.72, 0.90), (0.82, 0.965), (0.88, 0.90), (0.83, 0.72), (0.80, 0.50), (0.84, 0.28), (0.90, 0.10)) if 0.98 - y <= L]
        F.run(pts, 0.046, 0.050, 1.3, 0.05)
    F.ellipsoid((0.70, 0, 0.62), (0.30, 0.05, 0.28), 0.06)
    p.add(F.mesh(178, tint=0.6, cut=lambda v: v[:, 1] < 0.004, emit=lambda v: 0.35 * np.clip((v[:, 1] - 0.75) / 0.2, 0, 1)))
    return p


# wood -----------------------------------------------------------------------------------------------------------------

def bench():
    r = rng_of(503)
    p = Piece('bench', ao_reach=0.5)
    t = wood(1.60, 0.065, 0.40, r, bevel=0.016, chips=2, chipsize=0.06, drop=('-y',))
    m = t.v[:, 1] > 0.02
    t.v[m, 1] -= 0.014 * np.exp(-(t.v[m, 0] / 0.42) ** 2)          # sat on
    p.add(t, m=xf((0, 0.4175, 0)))
    leg = [(-0.17, 0), (-0.07, 0), (-0.045, 0.07), (0, 0.13), (0.045, 0.07), (0.07, 0), (0.17, 0), (0.12, 0.22), (0.15, 0.385), (-0.15, 0.385), (-0.12, 0.22)]
    for sx in (-1, 1):
        b = slab_cut(leg, -0.03, 0.03, 'wood', bevel=0.0, uvrot=90, uvoff=(0.3 * sx, 0.2)).fixed()
        p.add(b, m=xf((sx * 0.60, 0, 0), ry=90, rx=0))
    p.add(wood(1.36, 0.085, 0.045, r, bevel=0.01), m=xf((0, 0.225, 0)))
    for sz in (-1, 1):
        p.add(wood(1.40, 0.07, 0.03, r, bevel=0.008, drop=('+y',)), m=xf((0, 0.355, sz * 0.15)))
    return p


def table():
    r = rng_of(509)
    p = Piece('table', ao_reach=0.7)
    ws = [0.24, 0.21, 0.25, 0.20]
    z = -0.45
    for i, w in enumerate(ws):
        l = 1.80 - r.uniform(0, 0.05)
        p.add(wood(l, 0.06, w - 0.008, r, bevel=0.014, chips=1 if i in (0, 3) else 0, chipsize=0.07, drop=('-y',), tint=(0.3, 0.7, 0.45, 0.85)[i]), m=xf((r.uniform(-0.015, 0.015), 0.77 - r.uniform(0, 0.004), z + w / 2)))
        z += w
    leg = [(-0.34, 0), (-0.20, 0), (-0.13, 0.22), (-0.10, 0.56), (0.10, 0.56), (0.13, 0.22), (0.20, 0), (0.34, 0), (0.22, 0.28), (0.24, 0.66), (0.36, 0.74), (-0.36, 0.74), (-0.24, 0.66), (-0.22, 0.28)]
    for sx in (-1, 1):
        p.add(slab_cut(leg, -0.04, 0.04, 'wood', bevel=0.0, uvrot=90, uvoff=(0.4 * sx, 0.1)).fixed(), m=xf((sx * 0.62, 0, 0), ry=90))
    p.add(wood(1.62, 0.10, 0.05, r, bevel=0.012), m=xf((0, 0.24, 0)))
    return p


def lectern():
    r = rng_of(521)
    p = Piece('lectern', ao_reach=0.5)
    for a in (0, 90):
        p.add(wood(0.52, 0.08, 0.09, r, bevel=0.016, drop=('-y',)), m=xf((0, 0.04, 0), ry=a))
    p.add(tube([(0, 0.05, 0), (0, 0.16, 0), (0, 0.24, 0), (0, 0.92, 0), (0, 1.0, 0)], [0.10, 0.10, 0.055, 0.050, 0.10], 6, 'wood', caps=False, uvrot=90, angle=50))
    m = xf((0, 1.04, 0.0), rx=28)
    p.add(wood(0.62, 0.04, 0.46, r, bevel=0.012, chips=1), m=m)
    p.add(wood(0.62, 0.05, 0.03, r, bevel=0.0, drop=('-y',)), m=m @ xf((0, 0.04, 0.225)))
    # an open book, its pages swollen with wax
    v, f = [], []
    xs = [-0.23, -0.15, -0.05, 0, 0.05, 0.15, 0.23]
    hs = [0.035, 0.062, 0.055, 0.028, 0.050, 0.058, 0.032]
    for z in (-0.17, 0.16):
        v += [(x, h, z + 0.008 * math.sin(9 * x)) for x, h in zip(xs, hs)]
    for i in range(6):
        f += [(i, i + 7, i + 8), (i, i + 8, i + 1)]
    b = [(-0.23, 0.02, 0.16)] + [(x, h, 0.16) for x, h in zip(xs, hs)] + [(0.23, 0.02, 0.16)]
    p.add(orient(Part(v, f, 'cloth_bone', half=1, angle=50, tint=1.0), (0, 1, 0)), orient(Part(b, [(0, i, i + 1) for i in range(1, 8)], 'cloth_bone', half=1, tint=0.3), (0, 0, 1)), m=m)
    p.add(wood(0.50, 0.018, 0.36, r, bevel=0.0, layer='wood', drop=('-y',), tint=0.0, soot=0.4), m=m @ xf((0, 0.028, 0)))
    F = Field((-0.4, 0.85, -0.35), (0.45, 1.45, 0.35), 0.013)
    tip = candle(F, r, 0.265, -0.20, 0.10, 0.034, y0=1.135, drips=3, k=0.016)
    F.run([(0.29, 1.14, -0.17), (0.325, 1.12, -0.12), (0.33, 1.06, -0.12), (0.33, 0.98, -0.12)], 0.016, 0.016, 1.4, 0.02)
    p.add(F.mesh(64, tint=0.6))
    p.add(wick(*tip))
    return p


def crate():
    r = rng_of(523)
    p = Piece('crate', ao_reach=0.5)
    W, H, D = 0.86, 0.66, 0.64
    for a, w, d in ((0, W, D), (90, D, W), (180, W, D), (270, D, W)):
        y = 0.02
        for i in range(3):
            h = (0.20, 0.23, 0.19)[i]
            q = panel_stone(rect(-w / 2, y, w / 2, y + h), 0.0 + r.uniform(-0.008, 0.004), -0.02, r, bevel=0.012, chip=0.10, nick=0.0, tilt=0.004, layer='wood', bulge=0.002,
                            uvmap=lambda c, o=r.random(2): np.stack([c[:, 0] / 2 + o[0], -c[:, 1] / 2 + o[1]], 1))
            p.add(q, m=xf(ry=a) @ xf((0, 0, d / 2)))
            y += h + 0.004
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(wood(0.64, 0.075, 0.075, r, bevel=0.0, drop=('+x', '-x'), tint=0.2), m=xf((sx * (W / 2 - 0.012), 0.33, sz * (D / 2 - 0.012)), rz=90))
    z = -D / 2 - 0.012
    for i in range(3):
        w = (D + 0.024) / 3
        p.add(wood(W + 0.02, 0.045, w - 0.008, r, bevel=0.011, chips=0, chipsize=0.06, drop=('-y',)), m=xf((r.uniform(-0.01, 0.01), 0.678, z + w / 2)))
        z += w
    return p


def barrel():
    r = rng_of(541)
    p = Piece('barrel', ao_reach=0.5)
    seg = 11
    p.add(lathe([(0.285, 0.0), (0.345, 0.33), (0.345, 0.62), (0.285, 0.95), (0.25, 0.95), (0.25, 0.905)], seg, 'wood', uvrot=90, angle=32, tint=0.5))
    p.add(lathe([(0.252, 0.905), (0.0, 0.905)], seg, 'wood', angle=20, soot=0.25, tint=0.35))
    for y, d in ((0.12, 0.317), (0.40, 0.357), (0.83, 0.317)):
        s = 0.018 * (1 if y < 0.47 else -1)
        p.add(lathe([(d - 0.012 - s * 0.6, y - 0.033), (d - s * 0.3, y - 0.028), (d + s * 0.3, y + 0.028), (d - 0.012 + s * 0.6, y + 0.033)][1:4], seg, 'iron', angle=30))
    return p


def mould_rack():
    r = rng_of(547)
    p = Piece('mould_rack', ao_reach=0.5)
    W, D, H = 1.50, 0.56, 1.46
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(wood(H if sz < 0 else 1.02, 0.07, 0.07, r, bevel=0.0, drop=('-x',)), m=xf((sx * W / 2, (H if sz < 0 else 1.02) / 2, sz * D / 2), rz=90))
        p.add(wood(D, 0.06, 0.05, r, bevel=0.0, drop=('-x', '+x')), m=xf((sx * W / 2, 0.20, 0), ry=90))
        p.add(wood(D + 0.1, 0.06, 0.05, r, bevel=0.0, drop=()), m=xf((sx * W / 2, 0.98, 0), ry=90))
    p.add(wood(W + 0.10, 0.045, 0.50, r, bevel=0.012, chips=1), m=xf((0, 0.76, 0)))          # board the moulds stand through
    p.add(wood(W + 0.02, 0.04, 0.46, r, bevel=0.010), m=xf((0, 0.24, 0)))
    p.add(tube([(-W / 2 - 0.06, H - 0.05, -D / 2), (W / 2 + 0.06, H - 0.05, -D / 2)], 0.028, 4, 'wood', caps=True))
    # pewter tubes, tapering down, their wide lips up
    for j, z in enumerate((-0.12, 0.12)):
        for i in range(6):
            x = -0.60 + i * 0.24 + r.uniform(-0.008, 0.008)
            lift = 0.10 if (i, j) in ((3, 1),) else 0
            p.add(lathe([(0.028, 0.44), (0.046, 0.90), (0.064, 0.93), (0.040, 0.925)], 6, 'iron', angle=40, tint=0.9), m=xf((x, lift, z)))
            if (i + j) % 3 != 2:
                p.add(lathe([(0.044, 0.915), (0.0, 0.93)], 6, 'wax', tint=0.8), m=xf((x, lift, z)))
    # pulled and hung up to set, in pairs over the rail; one place is empty
    for i in range(7):
        if i == 4:
            continue
        x = -0.60 + i * 0.20
        L = r.uniform(0.30, 0.37)
        p.add(lathe([(0.0, H - 0.12 - L), (0.034, H - 0.10 - L), (0.028, H - 0.13), (0.0, H - 0.05)], 5, 'wax', tint=0.8, angle=60), m=xf((x, 0, -D / 2 + 0.045)))
    F = Field((-0.85, 0.15, -0.40), (0.85, 0.90, 0.45), 0.022)
    for x in (-0.35, 0.15, 0.5):
        F.ellipsoid((x, 0.785, 0.20), (0.15, 0.022, 0.10), 0.03)
        F.run([(x, 0.79, 0.22), (x + 0.03, 0.785, 0.262), (x + 0.03, 0.70, 0.27), (x + 0.03, 0.62 - 0.2 * abs(x), 0.27)], 0.02, 0.022, 1.4, 0.03)
    p.add(F.mesh(110, tint=0.6))
    return p


def chest_box(p, r):
    W, D, H = 0.90, 0.52, 0.36
    for a, w, d in ((0, W, D), (90, D, W), (180, W, D), (270, D, W)):
        for i in range(2):
            y = 0.04 + i * 0.165
            q = panel_stone(rect(-w / 2, y, w / 2, y + 0.163), 0, -0.015, r, bevel=0.010, chip=0.0, nick=0, layer='wood', bulge=0.002,
                            uvmap=lambda c, o=r.random(2): np.stack([c[:, 0] / 2 + o[0], -c[:, 1] / 2 + o[1]], 1))
            p.add(q, m=xf(ry=a) @ xf((0, 0, d / 2)))
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(stone((0.085, H + 0.03, 0.085), r, bevel=0.010, chips=0, drop=('-y',), layer='iron'), m=xf((sx * (W / 2 - 0.025), (H + 0.03) / 2, sz * (D / 2 - 0.025))))
    for x in (-0.20, 0.20):
        p.add(stone((0.06, 0.34, 0.02), r, bevel=0.006, chips=0, drop=('-z', '-y', '+y'), layer='iron'), m=xf((x, 0.20, D / 2 + 0.008)))
    return W, D, H


def chest_lid(r):
    """Hinge along x at the origin, lid towards +z, y = 0 on the box."""
    W, D = 0.92, 0.54
    out = []
    a = np.radians(np.linspace(-90, 90, 6))
    P = [(D / 2 + math.sin(t) * D / 2, 0.04 + math.cos(t) * 0.19) for t in a]
    v = [(sx * W / 2, y, z) for sx in (-1, 1) for z, y in P]
    f = []
    for i in range(5):
        f += [(i, i + 1, i + 7), (i, i + 7, i + 6)]
    out.append(orient(Part(v, f, 'wood', angle=20, tint=0.55), (0, 1, 0)))
    for sx in (-1, 1):
        q = [(sx * W / 2, y, z) for z, y in P]
        out.append(orient(Part(q, [(0, i, i + 1) for i in range(1, 5)], 'wood', tint=0.4), (sx, 0, 0)))
    for x, w in ((-W / 2 + 0.03, 0.08), (-0.20, 0.06), (0.20, 0.06), (W / 2 - 0.03, 0.08)):
        Q = [(D / 2 + math.sin(t) * (D / 2 + 0.014), 0.04 + math.cos(t) * 0.205) for t in a]
        v = [(x + s * w / 2, y, z) for s in (-1, 1) for z, y in Q]
        out.append(orient(Part(v, f, 'iron', angle=40, tint=0.5), (0, 1, 0)))
    for z in (0.0, D):
        out.append(orient(quad((-W / 2, 0.0, z), (W / 2, 0.0, z), (W / 2, 0.05, z), (-W / 2, 0.05, z), 'iron', tint=0.4), (0, 0, 1 if z else -1)))
    out.append(stone((0.13, 0.15, 0.035), r, bevel=0.012, chips=0, drop=('-z',), layer='iron', tint=1.0).moved(xf((0, 0.03, D + 0.012))))
    v = [(sx * (W / 2 - 0.03), y * 0.85, 0.03 + z * 0.89) for sx in (-1, 1) for z, y in P]       # lining
    out.append(orient(Part(v, f, 'wood', angle=40, soot=0.7, tint=0.1), (0, -1, 0)))
    return out


def chest():
    r = rng_of(557)
    p = Piece('chest', ao_reach=0.4)
    W, D, H = chest_box(p, r)
    p.add(chest_lid(r)[:-1], m=xf((0, H + 0.01, -D / 2 - 0.01)))
    return p


def chest_open():
    r = rng_of(557)
    p = Piece('chest_open', ao_reach=0.5)
    W, D, H = chest_box(p, r)
    p.add(chest_lid(r), m=xf((0, H + 0.02, -D / 2 - 0.01), rx=-102))
    i, k = W / 2 - 0.05, D / 2 - 0.05
    v = [(-W / 2, H, -D / 2), (W / 2, H, -D / 2), (W / 2, H, D / 2), (-W / 2, H, D / 2), (-i, H, -k), (i, H, -k), (i, H, k), (-i, H, k), (-i, 0.10, -k), (i, 0.10, -k), (i, 0.10, k), (-i, 0.10, k)]
    f = []
    for a in range(4):
        b = (a + 1) % 4
        f += [(a, 4 + b, b), (a, 4 + a, 4 + b)]
    p.add(orient(Part(v, f, 'wood', tint=0.4), (0, 1, 0)))
    f = []
    for a in range(4):
        b = (a + 1) % 4
        f += [(4 + a, 8 + b, 4 + b), (4 + a, 8 + a, 8 + b)]
    q = Part(v, f, 'wood', soot=lambda v: np.clip((H - v[:, 1]) * 3, 0, 0.9), tint=0.1)
    c = q.v[q.f[0]].mean(0)
    n = np.cross(q.v[q.f[0, 1]] - q.v[q.f[0, 0]], q.v[q.f[0, 2]] - q.v[q.f[0, 0]])
    if n @ -c < 0:
        q.f = q.f[:, ::-1]
    p.add(q)
    # what people kept: folded cloth, and a little sealed tin
    c = stone((0.52, 0.12, 0.30), r, bevel=0.035, chips=0, jitter=0.12, drop=('-y',), layer='cloth_bone', half=0, tint=0.8, angle=60, wear=0)
    p.add(c, m=xf((-0.10, 0.20, 0.0), ry=6))
    p.add(lathe([(0.07, 0.14), (0.07, 0.27), (0.055, 0.285), (0, 0.285)], 6, 'iron', tint=1.0, angle=40), m=xf((0.28, 0, 0.05)))
    return p


# small things ------------------------------------------------------------------------------------------------------------

def rubble(name, seed, spots, extra=()):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    n = 11
    v = [(math.sin(a) * 0.72 * k, 0.0, math.cos(a) * 0.45 * k) for a, k in ((2 * PI * i / n, r.uniform(0.8, 1.15)) for i in range(n))]
    w = [(x * 0.5, r.uniform(0.07, 0.15), z * 0.5) for x, _, z in v]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j), (i, n + j, n + i), (n + i, n + j, 2 * n)]
    p.add(orient(Part(v + w + [(0, 0.17, 0)], f, 'rough', angle=70, tint=0.3, uvscale=1.4), (0, 1, 0)))
    p.add(rubble_stones(r, spots, layer='rough'))
    for s, m in extra:
        p.add(stone(s, r, bevel=0.022, chips=2, chipsize=0.16, drop=('-y',), layer='brick', uvoff=(r.random(), r.random())), m=m)
    return p


def rubble_a():
    return rubble('rubble_a', 601, [(0.30, 0.15, 0.05, 0.26), (-0.02, 0.22, -0.10, 0.22), (0.52, 0.06, -0.14, 0.18), (-0.58, 0.05, 0.18, 0.17), (0.12, 0.10, 0.30, 0.17), (-0.36, 0.06, -0.34, 0.14), (0.70, 0.04, 0.24, 0.12)],
                  [((0.50, 0.26, 0.30), xf((-0.32, 0.16, 0.02), ry=24) @ xf(rz=14, rx=-9))])


def rubble_b():
    return rubble('rubble_b', 607, [(-0.34, 0.14, -0.02, 0.24), (0.0, 0.12, 0.26, 0.18), (0.56, 0.05, 0.22, 0.16), (-0.62, 0.05, -0.16, 0.15), (-0.18, 0.10, -0.30, 0.17), (0.66, 0.04, -0.22, 0.12)],
                  [((0.56, 0.22, 0.32), xf((0.24, 0.17, -0.04), ry=-38) @ xf(rz=-20, rx=6)), ((0.30, 0.20, 0.24), xf((-0.02, 0.30, -0.02), ry=60) @ xf(rx=16))])


def bones():
    r = rng_of(613)
    p = Piece('bones', ao_reach=0.35)
    kw = dict(layer='cloth_bone', half=1)
    F = Field((-0.2, -0.04, -0.2), (0.2, 0.30, 0.2), 0.0085)
    F.ellipsoid((0, 0.125, -0.02), (0.082, 0.085, 0.105), 0.01)
    F.ellipsoid((0, 0.065, 0.055), (0.055, 0.052, 0.045), 0.03)
    for sx in (-1, 1):
        F.sub_ellipsoid((sx * 0.034, 0.098, 0.088), (0.025, 0.024, 0.035), 0.008)
    F.sub_ellipsoid((0, 0.062, 0.10), (0.011, 0.016, 0.03), 0.006)
    p.add(F.mesh(110, cut=lambda v: v[:, 1] < 0.02, tint=0.8, soot=lambda v: 0.6 * (v[:, 2] > 0.04) * (v[:, 1] > 0.05) * (np.abs(v[:, 0]) < 0.06) * (v[:, 2] < 0.075), **kw),
          m=xf((-0.36, 0.0, 0.10), ry=24, rz=9, s=1.15))

    def long(x, z, ry, l, s=1.0, y=0.03):
        P = [(-l / 2, 0, 0), (-l / 2 + 0.05, 0.006, 0), (l / 2 - 0.05, 0.006, 0), (l / 2, 0, 0)]
        p.add(tube(P, A([0.031, 0.016, 0.016, 0.033]) * s, 4, angle=80, tint=r.random(), **kw), m=xf((x, y, z), ry=ry))
    long(0.10, 0.24, 12, 0.46, 1.15)
    long(0.22, 0.12, -34, 0.44, 1.1, 0.05)
    long(-0.10, -0.24, 64, 0.32, 0.9)
    for i in range(4):                                           # ribs still standing off the spine
        x = 0.06 + i * 0.085
        P = [(x, 0.035, -0.12), (x + 0.01, 0.13 - 0.01 * i, -0.06), (x + 0.02, 0.15 - 0.018 * i, 0.03), (x + 0.03, 0.05, 0.10)]
        p.add(tube(P, [0.013, 0.012, 0.011, 0.008], 3, caps=False, angle=80, tint=0.6, **kw), m=xf((0.02, 0, -0.06)))
    p.add(tube([(0.02, 0.03, -0.12), (0.22, 0.036, -0.13), (0.40, 0.03, -0.11)], [0.026, 0.028, 0.018], 4, angle=30, tint=0.5, **kw), m=xf((0.02, 0, -0.06)))
    return p


def shoes():
    """A child's, done up neatly, toes to the front. The only pair in the game."""
    p = Piece('shoes', ao_reach=0.25)
    for sx in (-1, 1):
        F = Field((-0.07, -0.02, -0.14), (0.07, 0.16, 0.14), 0.0062)
        F.ellipsoid((0.004 * sx, 0.030, 0.055), (0.040, 0.032, 0.062), 0.012)           # toe
        F.ellipsoid((0, 0.036, -0.045), (0.034, 0.040, 0.050), 0.03)                    # heel
        F.cylinder((0, -0.048), 0.036, 0.033, 0.03, 0.115, 0.02, 0.008)                 # ankle
        F.capsule((0, 0.052, 0.045), (0, 0.095, -0.025), 0.020, 0.018, 0.02)            # tongue
        F.sub_ellipsoid((0, 0.122, -0.048), (0.026, 0.050, 0.026), 0.006)
        F.keep(0.008 - F.Y)
        m = xf((sx * 0.062, 0, 0.0), ry=3 * sx, s=1.18)
        p.add(F.mesh(80, 'wood', tint=0.25, soot=lambda v: np.clip(0.30 + (v[:, 1] - 0.09) * 6, 0.1, 0.8), uvscale=1.0), m=m)
        sole = [(-0.030, -0.092), (0.030, -0.092), (0.036, -0.02), (0.043, 0.055), (0.022, 0.116), (-0.022, 0.116), (-0.043, 0.055), (-0.034, -0.02)]
        v = [(x, 0, z) for x, z in sole] + [(x * 0.97, 0.013, z * 0.98) for x, z in sole]
        f = []
        for i in range(8):
            j = (i + 1) % 8
            f += [(i, i + 8, j + 8), (i, j + 8, j)]
        q = Part(v, f, 'wood', tint=0.0, soot=0.5, angle=60)
        n = np.cross(q.v[1 + 8] - q.v[0], q.v[1] - q.v[0])
        c = Part(q.v, q.f, 'wood', tint=0.0, soot=0.5, angle=60)
        fn = np.cross(c.v[c.f[0, 1]] - c.v[c.f[0, 0]], c.v[c.f[0, 2]] - c.v[c.f[0, 0]])
        if fn @ c.v[c.f[0]].mean(0) < 0:
            c.f = c.f[:, ::-1]
        p.add(c, m=m)
    return p


def banner():
    """A processional banner on its own foot, so it can stand anywhere, or hang with the washing."""
    r = rng_of(619)
    p = Piece('banner', ao_reach=0.5)
    p.add(tube([(0, 0.03, -0.05), (0, 2.66, -0.05)], 0.026, 4, 'wood', caps=False, uvrot=90))
    p.add(lathe([(0.03, 2.64), (0.05, 2.68), (0.0, 2.86)], 4, 'iron').moved(xf((0, 0, -0.05))))
    p.add(tube([(-0.62, 2.50, -0.01), (0.62, 2.50, -0.01)], 0.022, 4, 'wood', caps=True))
    for a in (45, 135):
        p.add(wood(0.66, 0.06, 0.07, r, bevel=0.0, drop=('-y',)), m=xf((0, 0.03, -0.05), ry=a))
    nx, ny = 7, 6
    v, uv = [], []
    for j in range(ny):
        t = j / (ny - 1)
        for i in range(nx):
            s = i / (nx - 1)
            x = (s - 0.5) * 1.12 * (1 - 0.05 * t)
            hem = 0.0
            if j == ny - 1:
                hem = (0.05, 0.32, 0.10, 0.50, 0.06, 0.22, 0.42)[i]
            if j == ny - 2:
                hem = (0, 0.05, 0, 0.10, 0, 0, 0.12)[i]
            y = 2.50 - 1.92 * t + hem + 0.03 * math.sin(s * PI) * -(1 - t)
            z = 0.03 + (0.05 + 0.07 * t) * math.sin(s * 11 + 0.8 + t * 0.9) * (0.35 + 0.65 * t) + 0.03 * t
            if j and i == nx - 1:
                x -= 0.05 * (j % 2)
            v.append((x, y, z))
            uv.append((0.1 + (2.5 - y) / 2, 0.02 + 0.46 * s))
    f = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            f += [(a, a + nx, a + nx + 1), (a, a + nx + 1, a + 1)] if (i + j) % 2 else [(a, a + nx, a + 1), (a + 1, a + nx, a + nx + 1)]
    f = [t for k, t in enumerate(f) if k not in (2 * 6 * 3 + 6,)]                      # a hole
    f, uv = A(f), A(uv)
    so = lambda q: np.clip(0.75 * (1.35 - q[:, 1]) + 0.22, 0.22, 0.75)
    a = orient(Part(v, f, 'cloth_bone', uv=uv[f], angle=80, tint=0.3, soot=so, wear=0), (0, 0, 1))
    b = Part(A(v) - (0, 0, 0.006), a.f[:, ::-1], 'cloth_bone', uv=a.uv[:, ::-1], angle=80, tint=0.1, soot=lambda q: so(q) + 0.15, wear=0)
    p.add(a, b)
    # the abbey's sign sewn on: a snuffer, seen from the side
    def on(x, y):
        k = np.argmin((A(v)[:, 0] - x) ** 2 + (A(v)[:, 1] - y) ** 2)
        return (x, y, A(v)[k, 2] + 0.035)
    S = [on(-0.19, 1.62), on(0.0, 1.60), on(0.19, 1.62), on(0.05, 2.02), on(-0.05, 2.02), on(0.035, 2.34), on(-0.035, 2.34)]
    p.add(orient(Part(S, [(0, 1, 4), (1, 3, 4), (1, 2, 3), (4, 3, 5), (4, 5, 6)], 'cloth_bone', half=0, soot=0.85, tint=0, wear=0, uvrot=90), (0, 0, 1)))
    return p


PROPS = [wall_niches, brazier, vigil_lamp, candles_a, candles_b, candles_c, candelabrum, wall_torch, sarcophagus, sarcophagus_open, mould_rack, vat, bell_fallen,
         bench, lectern, table, rubble_a, rubble_b, chain, drip_a, drip_b, chest, chest_open, shoes, great_candle, banner, bones, crate, barrel]
