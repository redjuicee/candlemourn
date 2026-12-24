"""What only the abbey's own nights have: the wax makers' hall, thick with eleven years of work (kit_abbey.glb).

    python3 tools/art/kit.py --abbey

Pieces with the name of one in kit.glb (vat, drip_a, drip_b) take its place there. The rest is what the picture alone knows: src/world/clutter.ts
sets it along walls and round pillars, where nobody walks, and the plan and its rules have never heard of it. Layers 8 to 11 are the abbey's own
textures (layout.ABBEY_LAYERS)."""
import math

import numpy as np
from kit_props import candle, face_of, glow, wick, wood
from kit_stone import cluster, orient, quad, rings, rubble_stones
from mesh import A, PI, Field, Part, Piece, lathe, rng_of, stone, sweep, tube, xf

ABBEY_LIMIT = dict(vat=5000, drip_a=2200, drip_b=3000, heap_a=2200, heap_b=2400, skirt=3000, dip_frame=3300, cakes=1400, bucket_full=700, bucket_spilt=800, sacks_tallow=900,
                   masonry_a=1500, masonry_b=800, hoop=2100, litter_a=700, litter_b=700, stubs=900, moulds=900, rope=500, cap_wax=2000, wall_low=1900, wall_low_b=1700, wall_low_c=1700, rafter=400)

ground = lambda v: v[:, 1] < 0.004


def settle(p):
    p.parts[-1].v[:, 1] = np.maximum(p.parts[-1].v[:, 1], 0)


def molten(v):
    return np.clip(1.0 - 0.25 * np.hypot(v[:, 0], v[:, 2]), 0, 1)


def vat():
    """An iron kettle walled into a ring of brick, the fire under it seen through three holes, and wax over all of it."""
    r = rng_of(701)
    p = Piece('vat', ao_reach=0.7)
    # the brick ring, a course at a time, its holes left open
    holes = [0.35, 0.35 + 2 * PI / 3, 0.35 + 4 * PI / 3]
    n = 30
    ys = [0.0, 0.12, 0.24, 0.36, 0.50, 0.58]
    rad = [0.96, 0.955, 0.945, 0.935, 0.92, 0.90]
    v, f, uv = [], [], []
    for j, y in enumerate(ys):
        for i in range(n + 1):
            a = 2 * PI * i / n
            q = rad[j] * (1 + 0.010 * math.sin(7 * a + j * 2.1) + r.uniform(-0.004, 0.004) * (0 < i < n))
            v.append((math.sin(a) * q, y, math.cos(a) * q))
            uv.append((a * 0.955 / 2, -y / 2))
    open_ = lambda i, j: any(abs(((2 * PI * (i + 0.5) / n - h + PI) % (2 * PI)) - PI) < 0.19 for h in holes) and j < 3
    for j in range(len(ys) - 1):
        for i in range(n):
            a, b = j * (n + 1) + i, (j + 1) * (n + 1) + i
            if not open_(i, j):
                f += [(a, a + 1, b + 1), (a, b + 1, b)]
    f = A(f)
    p.add(Part(v, f, 'furnace', uv=A(uv)[f], angle=30, tint=0.5, soot=lambda v: np.clip(0.55 - v[:, 1] * 0.8 + 0.25 * np.sin(v[:, 0] * 7) * np.sin(v[:, 2] * 6), 0, 0.7)))
    for h in holes:
        m = xf(ry=math.degrees(h))
        w, y1, d = 0.20, 0.36, 0.955
        s = lambda v: np.clip(0.75 - v[:, 1] * 1.2, 0, 1)
        for q, o in ((quad((-w, 0, d - 0.02), (-w, 0, 0.62), (-w, y1, 0.62), (-w, y1, d - 0.02), 'furnace', soot=0.6, emit=0.12), (1, 0, 0)), (quad((w, 0, 0.62), (w, 0, d - 0.02), (w, y1, d - 0.02), (w, y1, 0.62), 'furnace', soot=0.6, emit=0.12), (-1, 0, 0)),
                     (quad((-w, y1, 0.62), (w, y1, 0.62), (w, y1, d - 0.02), (-w, y1, d - 0.02), 'furnace', soot=0.8, emit=0.2), (0, -1, 0)), (quad((-w, 0, 0.62), (w, 0, 0.62), (w, y1, 0.62), (-w, y1, 0.62), 'rough', emit=0.75, soot=0.5, tint=0), (0, 0, 1)),
                     (quad((-w, 0.03, d), (w, 0.03, d), (w, 0.05, 0.62), (-w, 0.05, 0.62), 'rough', emit=0.55, soot=0.5, tint=0), (0, 1, 0))):
            p.add(orient(q, o), m=m)
        for i in range(6):                                  # coals raked to the mouth
            c = stone((0.10, 0.08, 0.10), r, bevel=0, chips=1, jitter=0.3, drop=('-y',), layer='rough', emit=lambda v: np.clip(0.9 - (v[:, 1] + 0.04) * 9, 0.05, 1), soot=0.9, angle=15)
            p.add(c, m=m @ xf((-0.14 + 0.055 * i, 0.07 + 0.02 * (i % 2), 0.80 + r.uniform(-0.05, 0.12)), ry=r.uniform(0, 90)))
        ar = []                                             # a lintel of bricks on end
        for i in range(7):
            t = (i - 3) / 3
            ar.append(stone((0.062, 0.15, 0.10), r, bevel=0.010, chips=0, layer='furnace', tint=r.random(), uvoff=(r.random(), r.random())).moved(m @ xf((t * 0.215, 0.425 - 0.05 * t * t, d - 0.015), rz=-t * 16)))
        p.add(ar)
    # a coping of stones, and the kettle standing out of it
    for i in range(11):
        a = 360 / 11 * i + r.uniform(-2, 2)
        p.add(stone((0.50, 0.13, 0.26), r, bevel=0.022, chips=1 if i % 3 == 0 else 0, chipsize=0.09, drop=('-y',), layer='flag', uvoff=(r.random(), r.random()), soot=0.35), m=xf((0, r.uniform(-0.01, 0.01), 0), ry=a) @ xf((0, 0.635, 0.80)))
    p.add(lathe([(0.70, 0.60), (0.76, 0.76), (0.80, 0.84), (0.87, 0.90), (0.885, 0.945), (0.86, 0.985), (0.80, 0.985), (0.775, 0.95), (0.74, 0.84)], 28, 'iron', angle=40, tint=0.35, soot=lambda v: np.clip(0.9 - v[:, 1], 0, 0.6)))
    for i in range(14):
        a = 2 * PI * i / 14
        p.add(lathe([(0.030, 0.0), (0.024, 0.014), (0, 0.020)], 5, 'iron', tint=0.9).moved(xf((math.sin(a) * 0.795, 0.80, math.cos(a) * 0.795), ry=math.degrees(a)) @ xf(rx=80)))
    seg, rr = 28, (0.0, 0.20, 0.42, 0.62, 0.765)
    v, f = [(0, 0.905, 0)], []
    for q in rr[1:]:
        v += [(math.sin(2 * PI * i / seg) * q, 0.905 + 0.004 * math.sin(i * 2.2 + q * 9) - (0.0 if q < 0.7 else -0.012), math.cos(2 * PI * i / seg) * q) for i in range(seg)]
    for i in range(seg):
        f.append((0, 1 + i, 1 + (i + 1) % seg))
        for j in range(3):
            a, b = 1 + j * seg, 1 + (j + 1) * seg
            f += [(a + i, b + i, b + (i + 1) % seg), (a + i, b + (i + 1) % seg, a + (i + 1) % seg)]
    p.add(orient(Part(v, f, 'pour', angle=70, tint=1.0, emit=molten, wear=0, uvscale=1.15), (0, 1, 0)))
    for sx in (-1, 1):
        a = np.arange(8) * PI / 4
        p.add(tube([(sx * 0.93, 0.80 + 0.13 * math.sin(t), 0.13 * math.cos(t)) for t in a], 0.026, 5, 'iron', closed=True, up=(1, 0, 0), angle=70))
    # what boiled over: fat tongues over the rim, set on the coping, on the bricks, and in a skirt round the foot
    F = Field((-1.45, -0.05, -1.45), (1.45, 1.10, 1.45), 0.026)
    for i in range(17):
        a = 0.15 + i * 2 * PI / 17 + r.uniform(-0.12, 0.12)
        L = r.uniform(0.25, 1.05) if i % 5 else 1.1
        if any(abs(((a - h + PI) % (2 * PI)) - PI) < 0.30 for h in holes):
            L = min(L, 0.42)
        k = r.uniform(0.034, 0.066)
        path = [(0.76, 0.945), (0.84, 1.0), (0.91, 0.965), (0.90, 0.86), (0.915, 0.745), (1.00, 0.715), (1.035, 0.64), (0.985, 0.50), (0.985, 0.30), (1.03, 0.12), (1.16, 0.03)]
        pts = [(math.sin(a + 0.03 * math.sin(4 * y)) * d, y, math.cos(a + 0.03 * math.sin(4 * y)) * d) for d, y in path if 1.0 - y <= L]
        F.run(pts, k * 0.8, k, 1.25, 0.05)
        F.ellipsoid((math.sin(a) * 0.90, 0.93, math.cos(a) * 0.90), (k * 2.0, 0.035, k * 2.0), 0.06)
    for i in range(12):
        a = i * 2 * PI / 12 + r.uniform(-0.2, 0.2)
        if any(abs(((a - h + PI) % (2 * PI)) - PI) < 0.32 for h in holes):
            continue
        b = r.uniform(0.18, 0.32)
        F.ellipsoid((math.sin(a) * 1.08, 0, math.cos(a) * 1.08), (b, r.uniform(0.05, 0.13), b), 0.12)
    p.add(F.mesh(1900, layer='pour', tint=0.55, cut=ground, emit=lambda v: 0.55 * np.clip((v[:, 1] - 0.88) / 0.10, 0, 1) * np.clip((0.95 - np.hypot(v[:, 0], v[:, 2])) / 0.12, 0, 1), soot=lambda v: 0.25 * np.clip(0.3 - v[:, 1], 0, 0.3) / 0.3))
    settle(p)
    return p


def curtain(name, seed, w, n, tris, reach):
    """Wax over a ledge and down a wall: it came over the string course along its whole length, hangs from it in folds that end each at its own
    height, and here and there one has got to the floor and stands there on a foot of its own."""
    r = rng_of(seed)
    top = 3.12
    p = Piece(name, wall=True, ao_reach=0.6)
    F = Field((-w - 0.35, -0.06, -0.06), (w + 0.35, top + 0.15, reach + 0.30), 0.026)
    ph = r.uniform(0, 6, 6)
    face = lambda y: float(face_of(A([y]))[0])
    # how far down the sheet has come, along the wall
    hang = lambda x: 1.85 + 0.20 * np.sin(x * 3.1 + ph[0]) + 0.26 * np.sin(x * 8.3 + ph[1]) + 0.45 * (np.abs(x) / w) ** 2.2
    wx = F.X + 0.05 * np.sin(F.Y * 1.9 + ph[2])
    fold = 0.062 + 0.034 * np.sin(wx * 9 + ph[3]) + 0.018 * np.sin(wx * 21 + ph[4])
    low = (F.Y - hang(F.X))
    thick = fold * np.clip(low / 0.5, 0, 1) ** 0.5 + 0.03 * np.clip((F.Y - 2.7) / 0.35, 0, 1)
    d = np.maximum(np.maximum(np.maximum(F.Z - face_of(F.Y) - thick, np.abs(F.X) - w * (0.90 + 0.09 * np.sin(F.Y * 4 + ph[5]) + 0.05 * np.sin(F.Y * 9 + F.X * 2))), -low), F.Y - top + 0.05 + 0.10 * np.sin(F.X * 6 + ph[1])) * 0.7
    F.join((slice(None),) * 3, d.astype(np.float32), 0.03)
    down = set(r.choice(n, max(2, n // 3), replace=False).tolist())
    for i in range(n):
        x = -w * 0.92 + 1.84 * w * (i + r.uniform(0.2, 0.8)) / n
        long = i in down
        e = 0.03 if long else max(0.5, float(hang(x)) - 0.12 - 1.5 * r.random() ** 2.0)
        k = r.uniform(0.058, 0.095) if long else r.uniform(0.026, 0.068)
        s, q0 = r.uniform(-1, 1) * 0.05, r.uniform(0, 6)
        pts = [(x + s * math.sin(2.5 * q + q0), 3.02 + (e - 3.02) * q, face(3.02 + (e - 3.02) * q) + 0.030 + (0.16 * math.exp(-(3.02 + (e - 3.02) * q) / 0.22) if long else 0)) for q in np.linspace(0, 1, 15)]
        F.run(pts, k * 1.25, k * (0.85 if long else 0.58), 1.7, 0.07)
        F.ellipsoid((x, 3.10, 0.06), (k * 2.2, 0.07, 0.09), 0.06)
        if long:
            for _ in range(4):
                b = r.uniform(0.14, 0.27)
                F.ellipsoid((x + r.normal() * 0.16, 0, r.uniform(0.12, reach)), (b * 1.15, r.uniform(0.04, 0.12), b), 0.13)
            F.capsule((x, 0.0, 0.17), (x, 0.42, face(0.42) + 0.05), 0.17, k * 1.1, 0.12)
    p.add(F.mesh(tris, layer='pour', cut=lambda v: (v[:, 2] < 0.010) | (v[:, 1] < 0.004), tint=0.5, soot=lambda v: 0.34 * np.clip((v[:, 1] - 2.0) / 1.1, 0, 1) + 0.12 * np.clip(np.sin(v[:, 0] * 5 + v[:, 1] * 1.3), 0, 1)))
    q = p.parts[-1].v
    q[:, 1], q[:, 2] = np.maximum(q[:, 1], 0), np.maximum(q[:, 2], 0)
    return p


def drip_a():
    return curtain('drip_a', 709, 0.58, 8, 1900, 0.36)


def drip_b():
    return curtain('drip_b', 719, 0.97, 13, 2800, 0.46)


def bank(name, seed, spots, mound, tris, lit, size, vox=0.0145, cut=ground):
    """A crowd of candles burnt into one another. spots: x, z, height, radius, how high it stands already."""
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.4)
    F = Field((-size[0], -0.05, -size[2]), size, vox)
    for x, z, a, b, h in mound:
        F.ellipsoid((x, 0, z), (a, h, b), 0.10)
    tips = [candle(F, r, x, z, h, k, y0=y, drips=4, k=0.022) for x, z, h, k, y in spots]
    hot = [tips[i] for i in lit]
    p.add(F.mesh(tris, cut=cut, emit=glow(hot, 0.60, 0.13), tint=0.55, soot=lambda v: 0.35 * np.clip(0.14 - v[:, 1], 0, 0.14) / 0.14))
    settle(p)
    for i, (x, y, z) in enumerate(tips):
        p.add(wick(x, y, z))
        if i in lit:
            p.flame(x, y + 0.045, z)
    return p


def crowd_of(r, n, a, b, h0, h1, back=0.0):
    out = []
    for _ in range(4000):
        if len(out) == n:
            break
        x, z = r.uniform(-a, a), r.uniform(-b, b)
        q = (x / a) ** 2 + (z / b) ** 2
        k = r.uniform(0.038, 0.066)
        if q > 1 or any(math.hypot(x - o[0], z - o[1]) < 0.85 * (k + o[3]) + 0.018 for o in out):
            continue
        out.append((x, z, (h0 + (h1 - h0) * r.random() ** 1.6) * (1 - 0.35 * q) * (1.15 - back * z / b), k, 0.10 * (1 - q)))
    return out


def heap_a():
    r = rng_of(727)
    s = crowd_of(r, 15, 0.52, 0.26, 0.08, 0.52, 0.35)
    return bank('heap_a', 728, s, [(0, 0, 0.72, 0.40, 0.13), (-0.42, 0.18, 0.30, 0.24, 0.07), (0.45, 0.16, 0.32, 0.26, 0.06), (0.1, 0.34, 0.26, 0.18, 0.04)], 1900, (1, 4, 7, 11), (0.95, 0.85, 0.66))


def heap_b():
    r = rng_of(733)
    s = crowd_of(r, 20, 0.40, 0.38, 0.10, 0.70, 0.45)
    return bank('heap_b', 734, s, [(0, 0, 0.56, 0.52, 0.20), (0.34, 0.30, 0.30, 0.30, 0.07), (-0.34, 0.28, 0.32, 0.26, 0.08)], 2100, (0, 3, 6, 9, 14), (0.82, 1.05, 0.82))


def skirt():
    """Round the foot of a pillar: everybody set theirs down there."""
    r = rng_of(739)
    spots, mound = [], []
    for i in range(27):
        a = i * 2.39996 + r.uniform(-0.1, 0.1)
        d = 0.70 + 0.24 * r.random()
        spots.append((math.sin(a) * d, math.cos(a) * d, r.uniform(0.06, 0.44) * (1.5 - d), r.uniform(0.036, 0.060), 0.05))
    for i in range(13):
        a = 2 * PI * i / 13 + r.uniform(-0.15, 0.15)
        d = r.uniform(0.62, 0.82)
        b = r.uniform(0.18, 0.32)
        mound.append((math.sin(a) * d, math.cos(a) * d, b, b, r.uniform(0.06, 0.24)))
    return bank('skirt', 740, spots, mound, 2600, (0, 5, 9, 16, 22), (1.15, 0.75, 1.15), vox=0.019, cut=lambda v: (v[:, 1] < 0.004) | (np.hypot(v[:, 0], v[:, 2]) < 0.44))


def cap_wax():
    """Candles burnt down on the top of a low wall, and what ran from them over both its faces. For the walls one looks over."""
    r = rng_of(743)
    p = Piece('cap_wax', ground=False, ao_reach=0.35)
    F = Field((-1.05, 0.10, -0.78), (1.05, 1.52, 0.36), 0.0225)
    spots = []
    for i, (x, z) in enumerate(((-0.62, -0.30), (-0.47, -0.16), (-0.36, -0.36), (-0.24, -0.22), (0.02, -0.30), (0.14, -0.15), (0.38, -0.32), (0.50, -0.20), (0.62, -0.34))):
        spots.append((x, z, (0.34, 0.15, 0.24, 0.44, 0.10, 0.28, 0.13, 0.30, 0.08)[i], r.uniform(0.042, 0.062)))
        a = r.uniform(0.11, 0.19)
        F.ellipsoid((x, 0.86, z), (a, r.uniform(0.05, 0.09), a * 0.9), 0.05)
    for x, s, L, k in ((-0.66, 1, 0.40, 0.034), (-0.55, 1, 0.66, 0.045), (-0.44, 1, 0.22, 0.026), (-0.28, 1, 0.52, 0.036), (-0.60, -1, 0.55, 0.040), (-0.40, -1, 0.30, 0.030), (-0.26, -1, 0.70, 0.046), (0.05, -1, 0.26, 0.026), (0.10, 1, 0.34, 0.032), (0.20, 1, 0.60, 0.040),
                       (0.42, -1, 0.62, 0.044), (0.54, -1, 0.34, 0.030), (0.50, 1, 0.28, 0.028), (0.64, 1, 0.50, 0.038)):
        z0 = 0.055 if s > 0 else -0.555
        F.run([(x, 0.88, -0.25 + s * 0.12), (x, 0.90, z0 - s * 0.09), (x + 0.005, 0.85, z0), (x + 0.012, 0.80 - L * 0.4, z0 - s * 0.012), (x + 0.02, 0.82 - L, z0 - s * 0.012)], k * 0.75, k, 1.4, 0.05)
    tips = [candle(F, r, x, z, h, k, y0=0.90, drips=4, k=0.02) for x, z, h, k in spots]
    p.add(F.mesh(1700, layer='wax', tint=0.45, emit=glow([tips[0], tips[3], tips[7]], 0.6, 0.12), soot=lambda v: 0.42 + 0.25 * np.clip(0.8 - v[:, 1], 0, 0.6)))
    for i, (x, y, z) in enumerate(tips):
        p.add(wick(x, y, z))
        if i in (0, 3, 7):
            p.flame(x, y + 0.045, z)
    return p


def ruin(name, seed, gone):
    """A length of wall that came down: two faces of dressed stone and rubble between them, broken off in steps. The ends stand alike, so that lengths meet.
    gone(course, x): how likely a stone of the upper courses is missing there."""
    r = rng_of(seed)
    p = Piece(name, tile='wall', ao_reach=0.6)
    hs = [0.27, 0.23, 0.22, 0.20]
    tops = np.full(41, 0.0)
    xs = np.linspace(-1, 1, 41)
    for sz, z0, th in ((1, 0.02, 0.24), (-1, -0.52, 0.22)):
        y = 0.0
        stand = np.full(41, True)
        for c, h in enumerate(hs):
            x = -1.0
            cuts = [-1.0]
            while x < 1:
                x += r.uniform(0.30, 0.62)
                cuts.append(x)
            if 1 - cuts[-2] < 0.2:
                cuts.pop(-2)
            cuts[-1] = 1.0
            for a, b in zip(cuts, cuts[1:]):
                m = (xs >= a) & (xs <= b)
                if not stand[m].all() and c or c and r.random() < gone(c, (a + b) / 2) and a > -0.98 and b < 0.98:
                    stand[m] = False
                    continue
                w = b - a
                q = stone((w - 0.012, h - 0.004, th), r, bevel=0.022, chips=2 if c > 1 else 1, chipsize=0.13, jitter=0.008, drop=('-y',), layer='flag', uvoff=(r.random(), r.random()), uvscale=0.9, soot=0.05, tint=r.random())
                q.v[:, 0] = np.clip(q.v[:, 0], -w / 2, w / 2)
                loose = c >= 2 and r.random() < 0.3
                p.add(q, m=xf(((a + b) / 2, y + h / 2, z0 - sz * th / 2 + r.uniform(-0.012, 0.012)), ry=r.uniform(-7, 7) if loose else r.uniform(-1.2, 1.2), rz=r.uniform(-3, 3) if loose else 0))
                tops[m] = np.maximum(tops[m], y + h)
            y += h
    # the core, and what lies loose on it
    v, f = [], []
    n = 15
    for i in range(n):
        x = -1 + 2 * i / (n - 1)
        t = float(np.interp(x, xs, np.convolve(np.pad(tops, 3, mode='edge'), np.ones(7) / 7, 'valid'))) - 0.05
        for z in (-0.02, -0.17, -0.33, -0.48):
            v.append((x, t + (r.uniform(-0.05, 0.05) if 0 < i < n - 1 else 0) - (0.06 if z in (-0.02, -0.48) else 0), z))
    for i in range(n - 1):
        for j in range(3):
            a = i * 4 + j
            f += [(a, a + 1, a + 5), (a, a + 5, a + 4)]
    p.add(orient(Part(v, f, 'grit', angle=30, tint=0.4), (0, 1, 0)))
    spots = []
    for i in range(9):
        x = r.uniform(-0.85, 0.85)
        spots.append((x, float(np.interp(x, xs, tops)) - 0.04, r.uniform(-0.38, -0.10), r.uniform(0.09, 0.19)))
    p.add(rubble_stones(r, spots, layer='flag'))
    p.add(rubble_stones(r, [(r.uniform(-0.8, 0.8), 0.02, 0.10 + r.uniform(0, 0.12), r.uniform(0.08, 0.17)) for _ in range(4)], layer='flag'))
    return p


def wall_low():
    return ruin('wall_low', 853, lambda c, x: (0, 0, 0.12, 0.55)[c])


def wall_low_b():
    return ruin('wall_low_b', 857, lambda c, x: (0, 0.35, 0.75, 1.0)[c] if -0.35 < x < 0.6 else (0, 0, 0.1, 0.4)[c])


def wall_low_c():
    return ruin('wall_low_c', 859, lambda c, x: (0, 0.1, 0.3, 0.8)[c] if x < 0.1 else (0, 0, 0.05, 0.25)[c])


def dip_frame():
    """A frame as tall as a man, hung with dips by their wicks, two and two over the rods."""
    r = rng_of(751)
    p = Piece('dip_frame', ao_reach=0.5)
    W, D, H = 1.9, 0.44, 1.95
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(wood(H, 0.075, 0.075, r, bevel=0.010, drop=('-x',)), m=xf((sx * W / 2, H / 2, sz * D / 2), rz=90))
        for y in (0.22, 1.10, 1.90):
            p.add(wood(D + 0.12, 0.07, 0.05, r, bevel=0.008), m=xf((sx * W / 2, y, 0), ry=90))
    p.add(wood(W + 0.1, 0.06, 0.05, r, bevel=0.008), m=xf((0, 0.22, -D / 2)))
    p.add(wood(W * 1.1, 0.055, 0.04, r, bevel=0.006), m=xf((0, 1.06, -D / 2 - 0.045), rz=41))
    for y, z in ((1.93, -0.14), (1.93, 0.13), (1.13, 0.0)):
        p.add(tube([(-W / 2 - 0.06, y + 0.04, z), (W / 2 + 0.06, y + 0.04, z)], 0.017, 5, 'wood', caps=False, soot=0.2))
        for i in range(13):
            if r.random() < 0.12:
                continue
            x = -0.83 + i * 0.138 + r.uniform(-0.012, 0.012)
            L, k = r.uniform(0.42, 0.60), r.uniform(0.022, 0.034)
            for s in (-1, 1):
                p.add(lathe([(0.0, y - 0.06 - L), (k, y - 0.03 - L), (k * 0.9, y - 0.24), (0.006, y - 0.05), (0.004, y + 0.03)], 5, 'wax', tint=r.uniform(0.3, 1), angle=60), m=xf((x + s * 0.002, 0, z + s * 0.034)))
    F = Field((-1.0, -0.04, -0.45), (1.0, 0.30, 0.45), 0.022)
    for i in range(12):
        F.ellipsoid((r.uniform(-0.8, 0.8), 0, r.uniform(-0.2, 0.2)), (r.uniform(0.08, 0.24), r.uniform(0.015, 0.05), r.uniform(0.08, 0.16)), 0.05)
    p.add(F.mesh(260, layer='pour', tint=0.6, cut=ground))
    settle(p)
    return p


def cakes():
    """Wax as it is sold: round cakes out of the pan, and loaves."""
    r = rng_of(757)
    p = Piece('cakes', ao_reach=0.4)
    def cake(x, y, z, k, h, tilt=0):
        p.add(lathe([(k * 0.90, 0.0), (k, h * 0.35), (k * 0.985, h * 0.85), (k * 0.92, h), (k * 0.80, h * 0.93), (0, h * 0.95)], 13, 'pour', angle=38, tint=r.random(), uvoff=(r.random(), r.random()), wobble=lambda a, y: 1 + 0.015 * np.sin(3 * a + x * 9)), m=xf((x, y, z), ry=r.uniform(0, 360), rx=tilt))
    y = 0
    for i in range(5):
        h = r.uniform(0.085, 0.11)
        cake(-0.28 + r.uniform(-0.03, 0.03), y, r.uniform(-0.03, 0.03), 0.23 - 0.005 * i, h)
        y += h * 0.96
    y = 0
    for i in range(3):
        cake(0.20 + r.uniform(-0.03, 0.03), y, -0.06 + r.uniform(-0.03, 0.03), 0.22, 0.095)
        y += 0.09
    cake(0.34, 0.0, 0.31, 0.20, 0.09)
    cake(0.10, 0.02, 0.38, 0.18, 0.085, 58)
    for x, z, a, q in ((0.62, -0.10, 8, 0), (0.63, 0.06, -4, 0), (0.62, -0.02, 88, 0.115), (0.78, 0.24, 40, 0)):
        p.add(stone((0.36, 0.115, 0.15), r, bevel=0.022, chips=1, chipsize=0.05, drop=('-y',), layer='pour', uvoff=(r.random(), r.random()), tint=r.random()), m=xf((x, q + 0.057, z), ry=a))
    return p


def pail(p, r, m, full):
    seg = 13
    p.add(lathe([(0.135, 0.0), (0.150, 0.10), (0.178, 0.30), (0.160, 0.30), (0.150, 0.24)], seg, 'wood', uvrot=90, angle=32, tint=0.45, soot=0.15), m=m)
    for y, d in ((0.055, 0.146), (0.235, 0.172)):
        p.add(lathe([(d, y - 0.018), (d + 0.006, y - 0.012), (d + 0.008, y + 0.014), (d + 0.002, y + 0.02)], seg, 'iron', angle=30, tint=0.7), m=m)
    p.add(tube([(math.cos(t) * 0.178, 0.29 + math.sin(t) * 0.20, 0.03) for t in np.linspace(0, PI, 9)], 0.008, 4, 'iron', caps=False), m=m)
    if full:
        p.add(lathe([(0.163, 0.255), (0.08, 0.262), (0, 0.258)], seg, 'pour', angle=60, tint=0.9), m=m)
    else:
        p.add(lathe([(0.150, 0.24), (0.128, 0.02), (0, 0.02)], seg, 'wood', angle=40, soot=0.85, tint=0, flip=True), m=m)


def bucket_full():
    r = rng_of(761)
    p = Piece('bucket_full', ao_reach=0.3)
    pail(p, r, xf(), True)
    F = Field((-0.30, -0.03, -0.30), (0.34, 0.40, 0.34), 0.013)
    for a, L in ((0.4, 0.28), (1.0, 0.14), (2.6, 0.30), (4.4, 0.20)):
        F.run([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.150, 0.275), (0.182, 0.305), (0.196, 0.27), (0.180, 0.18), (0.160, 0.03)) if 0.31 - y <= L], 0.013, 0.016, 1.4, 0.02)
    F.ellipsoid((0.06, 0, 0.08), (0.24, 0.022, 0.21), 0.03)
    p.add(F.mesh(280, layer='pour', tint=0.6, cut=ground))
    settle(p)
    return p


def bucket_spilt():
    r = rng_of(769)
    p = Piece('bucket_spilt', ao_reach=0.3)
    pail(p, r, xf((-0.16, 0.175, 0), ry=8) @ xf(rz=-86), False)
    F = Field((-0.35, -0.03, -0.55), (1.05, 0.22, 0.60), 0.017)
    for x, z, a, b, h in ((0.18, 0, 0.16, 0.13, 0.07), (0.40, 0.02, 0.28, 0.22, 0.045), (0.66, 0.12, 0.24, 0.18, 0.035), (0.52, -0.20, 0.22, 0.16, 0.032), (0.86, 0.02, 0.12, 0.09, 0.03), (0.70, 0.34, 0.10, 0.14, 0.028)):
        F.ellipsoid((x, 0, z), (a, h, b), 0.05)
    p.add(F.mesh(330, layer='pour', tint=0.75, cut=ground))
    settle(p)
    return p


def sacks_tallow():
    r = rng_of(773)
    p = Piece('sacks_tallow', ao_reach=0.5)
    F = Field((-0.85, -0.05, -0.45), (0.85, 1.05, 0.55), 0.024)
    for x, z, a, h, l in ((-0.42, -0.02, 0.27, 0.62, 0.06), (0.14, -0.06, 0.29, 0.70, -0.05), (0.52, 0.10, 0.24, 0.40, 0.12)):
        F.ellipsoid((x, h * 0.36, z), (a, h * 0.42, a * 0.80), 0.05)
        F.ellipsoid((x + l * 0.5, h * 0.70, z), (a * 0.62, h * 0.26, a * 0.55), 0.10)
        F.capsule((x + l, h * 0.92, z), (x + l * 1.3, h * 1.08, z + 0.01), 0.045, 0.085, 0.05)
    F.ellipsoid((-0.12, 0.10, 0.30), (0.34, 0.15, 0.17), 0.05)
    p.add(F.mesh(800, layer='cloth_bone', half=0, tint=0.35, cut=ground, soot=lambda v: 0.45 * np.clip(0.25 - v[:, 1], 0, 0.25) / 0.25 + 0.15))
    settle(p)
    return p


def fragment(r, kind):
    """Something off the vault: a length of rib, or a drum of a shaft."""
    if kind == 'rib':
        sec = [(-0.11, 0.0), (-0.11, 0.10), (-0.05, 0.16), (-0.03, 0.24), (0.03, 0.24), (0.05, 0.16), (0.11, 0.10), (0.11, 0.0)]
        L = r.uniform(0.40, 0.62)
        q = sweep([(x, 0.10 * (1 - (2 * x / L) ** 2), 0) for x in np.linspace(-L / 2, L / 2, 5)], [(-a, b) for a, b in sec], 'trim', up=(0, 1, 0), caps=True, angle=30, uvoff=(r.random(), r.random()))
        return q
    plan, nor = cluster(2)
    h = r.uniform(0.34, 0.5)
    d = rings(plan * 0.62, nor, [(0.95, 0), (1, 0.02), (1, h - 0.03), (0.9, h)], uvoff=(r.random(), 0.3))
    n = len(plan)
    top = orient(Part(np.concatenate([d.v[3 * n:4 * n], [[0, h + 0.02, 0]]]), [(j, (j + 1) % n, n) for j in range(n)], 'rough', angle=25), (0, 1, 0))
    return [d, top]


def fall(name, seed, spread, n, big):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.7)
    F = Field((-spread[0] - 0.3, -0.05, -spread[1] - 0.3), (spread[0] + 0.3, 0.6, spread[1] + 0.3), 0.045)
    F.ellipsoid((0, 0, -spread[1] * 0.35), (spread[0] * 0.85, 0.24 if big else 0.13, spread[1] * 0.8), 0.1)
    for _ in range(6):
        F.ellipsoid((r.uniform(-1, 1) * spread[0] * 0.8, 0, r.uniform(-1, 0.8) * spread[1] * 0.7), (0.25, 0.08, 0.2), 0.1)
    p.add(F.mesh(170, layer='grit', cut=ground, tint=0.4))
    settle(p)
    hill = lambda x, z: max(0, (0.22 if big else 0.10) * (1 - (x / spread[0]) ** 2 - ((z + spread[1] * 0.35) / spread[1]) ** 2))
    for i in range(n):
        a, d = r.uniform(0, 6.28), math.sqrt(r.random())
        x, z = math.cos(a) * d * spread[0], math.sin(a) * d * spread[1]
        s = r.uniform(0.10, 0.34) * (1.25 - 0.6 * d) * (1.15 if big else 0.8)
        b = stone((s * r.uniform(0.9, 1.5), s * r.uniform(0.55, 0.85), s * r.uniform(0.8, 1.2)), r, bevel=0.012 if s > 0.2 else 0, chips=3, chipsize=0.5, jitter=0.16, layer='flag' if i % 3 else 'rough', soot=0.05, uvoff=(r.random(), r.random()), angle=22)
        p.add(b, m=xf((x, hill(x, z) + s * 0.22, z), ry=r.uniform(0, 360), rx=r.uniform(-24, 24), rz=r.uniform(-24, 24)))
    if big:
        p.add(fragment(r, 'rib'), m=xf((-0.35, 0.16, 0.28), ry=28, rx=-14))
        p.add(fragment(r, 'rib'), m=xf((0.48, 0.30, -0.10), ry=-52, rx=40, rz=10))
        p.add(fragment(r, 'drum'), m=xf((0.10, 0.30, 0.10), ry=70) @ xf(rx=82))
    else:
        p.add(fragment(r, 'rib'), m=xf((0.10, 0.05, 0.12), ry=-35, rx=-20))
    return p


def masonry_a():
    return fall('masonry_a', 787, (0.95, 0.50), 19, True)


def masonry_b():
    return fall('masonry_b', 797, (0.52, 0.34), 11, False)


def hoop():
    """An iron hoop hung from the vault on three chains, thick with other nights' candles. Its rim is 3.1 m up."""
    r = rng_of(809)
    p = Piece('hoop', ground=False, ao_reach=0.4)
    R, Y = 0.66, 3.10
    a = np.arange(18) * 2 * PI / 18
    p.add(sweep([(math.sin(t) * R, Y, math.cos(t) * R) for t in a], [(-0.011, -0.05), (0.011, -0.05), (0.011, 0.05), (-0.011, 0.05)], 'iron', closed=True, up=(0, 1, 0), angle=30))
    for t in (0, PI / 2):
        p.add(tube([(math.sin(t) * R, Y - 0.02, math.cos(t) * R), (-math.sin(t) * R, Y - 0.02, -math.cos(t) * R)], 0.014, 4, 'iron', caps=False))
    for i in range(3):
        t = i * 2 * PI / 3 + 0.3
        q0, q1 = A([math.sin(t) * R, Y + 0.05, math.cos(t) * R]), A([0, Y + 1.25, 0])
        n = 9
        for k in range(n):
            c0, c1 = q0 + (q1 - q0) * (k / n), q0 + (q1 - q0) * ((k + 1.12) / n)
            s = np.cross(c1 - c0, (0, 1, 0) if k % 2 else (math.cos(t), 0, -math.sin(t)))
            s = s / np.linalg.norm(s) * 0.026
            p.add(tube([c0, (c0 + c1) / 2 + s, c1, (c0 + c1) / 2 - s], 0.009, 3, 'iron', closed=True, up=(0.3, 0.5, 0.8), angle=70))
    F = Field((-0.85, Y - 0.60, -0.85), (0.85, Y + 0.45, 0.85), 0.0185)
    tips = []
    for i in range(9):
        t = i * 2 * PI / 9 + 0.1
        x, z = math.sin(t) * R, math.cos(t) * R
        tips.append(candle(F, r, x, z, r.uniform(0.07, 0.24), 0.040, y0=Y + 0.05, drips=3, pool=False, k=0.018))
        for _ in range(3):
            u = t + r.uniform(-0.2, 0.2)
            x, z, L = math.sin(u) * R, math.cos(u) * R, r.uniform(0.10, 0.46)
            F.run([(x, Y + 0.06, z), (x, Y - 0.05, z), (x, Y - 0.05 - L * 0.5, z), (x, Y - 0.05 - L, z)], 0.030, 0.012, 1.2, 0.03)
    p.add(F.mesh(1150, tint=0.6, soot=0.12, emit=glow([tips[i] for i in (1, 4, 7)], 0.6, 0.1)))
    for i, (x, y, z) in enumerate(tips):
        p.add(wick(x, y, z, 0.035))
        if i in (1, 4, 7):
            p.flame(x, y + 0.035, z)
    return p


def straw(r, x, z, n, spread, lie=0.02):
    v, f = [], []
    for _ in range(n):
        a, L, w = r.uniform(0, PI), r.uniform(0.10, 0.30), 0.0055
        cx, cz, y = x + r.normal() * spread, z + r.normal() * spread * 0.7, 0.008 + r.random() * lie
        c, s, up = math.cos(a), math.sin(a), r.uniform(-0.02, 0.05)
        k = len(v)
        v += [(cx - c * L / 2 - s * w, y, cz - s * L / 2 + c * w), (cx - c * L / 2 + s * w, y, cz - s * L / 2 - c * w), (cx + c * L / 2, y + max(up, 0), cz + s * L / 2)]
        f.append((k, k + 1, k + 2))
    return orient(Part(v, f, 'cloth_bone', half=0, tint=1.0, angle=5, wear=0, soot=0.0, uvscale=0.3, dye=4), (0, 1, 0))


def orient_all(p):
    fn = np.cross(p.v[p.f[:, 1]] - p.v[p.f[:, 0]], p.v[p.f[:, 2]] - p.v[p.f[:, 0]])
    m = fn[:, 1] < 0
    p.f[m] = p.f[m][:, ::-1]
    return p


def litter(name, seed, shards):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.12)
    p.add(orient_all(straw(r, 0, 0, 70, 0.26)))
    for i in range(shards):                                 # crocks, and what stubs are left
        a, d = r.uniform(0, 6.28), 0.55 * math.sqrt(r.random())
        x, z = math.cos(a) * d, math.sin(a) * d
        if i % 3 == 0:
            p.add(lathe([(0.020, 0.0), (0.021, 0.05), (0.016, 0.075), (0.0, 0.068)], 6, 'wax', angle=50, tint=r.random(), soot=0.2), m=xf((x, 0.012, z), ry=r.uniform(0, 360)) @ xf(rx=r.choice([0, 84])))
        else:
            s = r.uniform(0.03, 0.075)
            q = stone((s * 1.4, 0.014, s), r, bevel=0, chips=2, chipsize=0.5, jitter=0.25, layer='furnace' if i % 2 else 'flag', uvscale=0.4, uvoff=(r.random(), r.random()), angle=15)
            p.add(q, m=xf((x, 0.013, z), ry=r.uniform(0, 360), rx=r.uniform(-14, 14)))
    return p


def litter_a():
    return litter('litter_a', 811, 15)


def litter_b():
    return litter('litter_b', 821, 22)


def stubs():
    """Ends of candles, thrown in a corner to be melted again."""
    r = rng_of(823)
    p = Piece('stubs', ao_reach=0.25)
    for i in range(24):
        a, d = r.uniform(0, 6.28), 0.42 * math.sqrt(r.random())
        x, z = math.cos(a) * d, math.sin(a) * d * 0.7
        k, L = r.uniform(0.022, 0.044), r.uniform(0.06, 0.17)
        lie = r.random() < 0.72
        y = (k if lie else 0) + max(0, 0.10 - d * 0.25) * r.random()
        p.add(lathe([(k, 0), (k * 1.02, L * 0.5), (k * 0.85, L), (0, L * 0.94)], 7, 'wax', angle=50, tint=r.random(), soot=0.25 * r.random()), m=xf((x, y, z), ry=r.uniform(0, 360)) @ xf(rx=86 if lie else r.uniform(-9, 9)))
    return p


def moulds():
    """Pewter moulds and a ladle, put down in a hurry."""
    r = rng_of(827)
    p = Piece('moulds', ao_reach=0.3)
    for i in range(11):
        L, k = r.uniform(0.36, 0.48), r.uniform(0.026, 0.034)
        x, z, y = r.uniform(-0.38, 0.38), r.uniform(-0.18, 0.2), 0.032 + 0.05 * (i % 3 == 2)
        p.add(lathe([(0.0, 0.0), (k * 0.6, 0.012), (k, L - 0.04), (k * 1.6, L), (k * 1.05, L - 0.01), (0, L - 0.12)], 8, 'iron', angle=40, tint=0.95), m=xf((x, y, z), ry=r.normal() * 22 + (90 if i % 4 == 0 else 0)) @ xf(rx=87))
    p.add(lathe([(0.0, 0.0), (0.06, 0.012), (0.09, 0.06), (0.095, 0.075), (0.082, 0.07), (0.0, 0.03)], 10, 'iron', angle=40, tint=0.6), m=xf((0.52, 0.01, 0.16), rx=8))
    p.add(tube([(0.44, 0.075, 0.14), (0.18, 0.13, 0.10), (-0.12, 0.10, 0.05)], [0.011, 0.010, 0.013], 5, 'iron'))
    return p


def rope():
    r = rng_of(829)
    p = Piece('rope', ao_reach=0.2)
    pts, n = [], 60
    for i in range(n):
        t = i / (n - 1)
        a = t * 2 * PI * 4.3
        d = 0.21 + 0.035 * math.sin(3 * a) * 0.5 - 0.02 * t
        pts.append((math.sin(a) * d + 0.01 * r.normal() * 0.5, 0.022 + 0.115 * t, math.cos(a) * d))
    pts += [(pts[-1][0] - 0.10, 0.07, pts[-1][2] + 0.16), (pts[-1][0] - 0.12, 0.022, pts[-1][2] + 0.34), (pts[-1][0] + 0.10, 0.02, pts[-1][2] + 0.5)]
    p.add(tube(pts, 0.021, 4, 'cloth_bone', half=0, tint=0.8, soot=0.12, angle=80))
    return p


def rafter():
    """A beam out of the roof, one end charred, where it came to lie."""
    r = rng_of(839)
    p = Piece('rafter', ao_reach=0.6)
    b = wood(2.5, 0.17, 0.15, r, bevel=0.018, chips=3, chipsize=0.10, soot=lambda v: np.clip((v[:, 0] - 0.2) / 1.0, 0, 0.95))
    p.add(b, m=xf((0, 0.42, 0.02), rz=15, ry=4))
    p.add(wood(1.3, 0.10, 0.09, r, bevel=0.012, chips=2, chipsize=0.08, soot=0.5), m=xf((-0.35, 0.09, 0.26), ry=-12, rz=1))
    p.add(rubble_stones(r, [(0.9, 0.05, 0.12, 0.2), (0.55, 0.03, 0.24, 0.13), (-1.0, 0.03, -0.05, 0.12)], layer='flag'))
    return p


ABBEY = [vat, drip_a, drip_b, heap_a, heap_b, skirt, dip_frame, cakes, bucket_full, bucket_spilt, sacks_tallow, masonry_a, masonry_b, hoop, litter_a, litter_b, stubs, moulds, rope, cap_wax, rafter, wall_low, wall_low_b, wall_low_c]
