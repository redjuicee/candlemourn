"""What stands in all halls of the abbey, on the pictures of masonry.py: the arches between the halls, the tombs, the wall with places for the dead.
The game takes these in place of the older pieces of the same name on the abbey's own nights (kit_abbey.glb is laid over kit.glb)."""
import math

import numpy as np
from scipy.ndimage import gaussian_filter

from kit_masonry import CARVED, SMOKE, STRING, TIMBER, along, behind, board, crown, dirt, face, line_of, loose, moulding, standing
from kit_props import candle, glow, great_candle as _great_candle, wick
from kit_stone import AW, ARAD, ASPR, arch_x, course, orient, pointed, quad
from mesh import A, PI, Field, Part, Piece, lathe, panel_stone, rng_of, stone, tube, xf


def ragged(seed, high, low, x0, x1, n=9, wob=0.05):
    """The line where a wall was broken off: steps as long as stones. high at the ends, low somewhere between."""
    r = rng_of(seed)
    xs = np.linspace(x0, x1, 401)
    cut = np.sort(np.concatenate([[x0, x1], np.linspace(x0, x1, n)[1:-1] + r.uniform(-0.1, 0.1, n - 2)]))
    y = np.zeros(401)
    for i in range(len(cut) - 1):
        y[(xs >= cut[i]) & (xs <= cut[i + 1])] = r.uniform(low, high)
    y = gaussian_filter(y, 1.6) + gaussian_filter(r.standard_normal(401), 8) * wob
    return line_of(xs, y)


def quoins(p, r, x, w, steps, depth, soot=None, lean=0.010, layer='flag'):
    """Dressed blocks one on the other, no two alike, the edges they have lost in their outline."""
    y = 0.0
    for i, h in enumerate(steps):
        k, d = w + r.uniform(-0.035, 0.035), depth + r.uniform(-0.05, 0.05)
        last = i == len(steps) - 1
        b = stone((k, h - 0.010, d), r, bevel=0.022, chips=int(r.integers(0, 3)) + (2 if last else 0), chipsize=0.30 if last else 0.15, drop=('-y',) if last else ('-y', '+y'), layer=layer, uvoff=(r.random(), r.random()), tint=r.uniform(0.15, 0.9), angle=32, soot=soot or 0)
        p.add(b, m=xf((x + r.uniform(-lean, lean), y + h / 2, r.uniform(-lean, lean)), ry=r.uniform(-1.2, 1.2)))
        y += h
    return y


def arch():
    """The way from one hall to the next: a pointed ring of wedge stones that have moved, some of them out, under what is left of the wall over it."""
    r = rng_of(2101)
    p = Piece('arch', ao_reach=0.8)
    top, edge = ragged(2103, 4.86, 4.40, -2.04, 2.04, 9)
    DEEP = 0.46
    ring = 0.40
    half = lambda y, o: np.array([arch_x(AW + o, ASPR, ARAD + o, t) for t in np.atleast_1d(y)])
    hole = lambda x, y: np.abs(x) < half(y, ring - 0.05)
    rim = [(x, y) for x, y in pointed(AW + ring, ASPR, ARAD + ring, 7)]
    for turn, seed in ((0, 0), (180, 1)):                    # the wall over it, both faces from the same relief
        t = top if turn == 0 else (lambda x: top(-np.asarray(x)))
        e = edge if turn == 0 else [(-x, y) for x, y in edge]
        q = face('wall_foot', 'wall_foot2', t, e, hole=hole, rim=rim, want=(16, 74), plinth=False, soot=SMOKE, x0=-2.04, x1=2.04)
        p.add(q, m=xf((0, 0, DEEP * (1 if turn == 0 else -1)), ry=turn))
    # over 4 m the relief ends: a course of loose blocks, and rubble between the faces
    x = -2.0
    while x < 1.95:
        w = r.uniform(0.34, 0.62)
        w = min(w, 2.0 - x)
        for z in (-0.28, 0.27):
            lost = r.random() < 0.20
            if (lost and abs(x + w / 2) < 1.2) or w < 0.08:
                continue
            h = r.uniform(0.24, 0.52) * (0.72 if abs(x + w / 2) < 0.7 else 1)
            s = stone((w - 0.012, h, 0.46), r, bevel=0.024, chips=2, chipsize=0.24, drop=('-y',), layer='flag', soot=0.35, uvoff=(r.random(), r.random()), tint=r.random(), angle=32)
            p.add(s, m=xf((x + w / 2, 4.0 + h / 2 - 0.02, z + r.uniform(-0.03, 0.03)), ry=r.uniform(-4, 4), rz=r.uniform(-2, 2)))
        x += w
    core = [(-2.0, 4.10, -0.42), (2.0, 4.10, -0.42), (2.0, 4.10, 0.42), (-2.0, 4.10, 0.42)]
    p.add(orient(quad(*core, 'core', soot=0.3, tint=0.6, wear=0), (0, 1, 0)))
    p.add(loose(r, [(r.uniform(-1.8, 1.8), 4.14 + r.uniform(0, 0.1), r.uniform(-0.2, 0.2), r.uniform(0.18, 0.30)) for _ in range(7)], soot=0.3))
    # the ring: wedge after wedge, each its own depth
    P = A(pointed(AW, ASPR, ARAD, 7))
    Q = A(pointed(AW + ring, ASPR, ARAD + ring, 7))
    n = len(P)
    for i in range(n - 1):
        k = 2
        for j in range(k):
            a, b = j / k, (j + 1) / k
            pt = lambda S, t, i=i: S[i] + (S[i + 1] - S[i]) * t
            quad4 = A([pt(P, a), pt(P, b), pt(Q, b), pt(Q, a)])
            c = quad4.mean(0)
            quad4 = c + (quad4 - c) * (1 - 0.010 / np.maximum(np.linalg.norm(quad4 - c, axis=1, keepdims=True), 0.05))
            slip = r.uniform(0.0, 0.018) + (0.06 if r.random() < 0.10 else 0)
            out = (quad4[2] + quad4[3] - quad4[0] - quad4[1]) / 2
            out = out / np.linalg.norm(out)
            quad4 = quad4 - out * slip
            d = DEEP + 0.075 + r.uniform(-0.022, 0.030)
            soot = lambda v: 0.55 * np.clip((v[:, 1] - 2.4) / 1.4, 0, 1)
            w0, w1 = 0.050 + 0.03 * r.random(), 0.050 + 0.03 * r.random()
            V, F = [], []
            tan = quad4[1] - quad4[0]
            prof = [(0.0, d - w0 * 1.3), (w0, d), (ring - 0.03, d - r.uniform(0, 0.02)), (ring, d - 0.06)]
            prof = prof + [(o, -z) for o, z in prof[::-1]]
            for s, (p0, p1) in enumerate(((quad4[0], quad4[3]), (quad4[1], quad4[2]))):
                for o, z in prof:
                    q = p0 + (p1 - p0) * (o / ring) + (tan / np.linalg.norm(tan)) * (0.012 if s == 0 else -0.012) * (1 if o in (0.0, ring) else 0)
                    V.append((q[0], q[1], z + r.normal(0, 0.006) - math.copysign((0.05 * r.random() if r.random() < 0.10 else 0), z)))
            m = len(prof)
            F = [(a0, (a0 + 1) % m, m + (a0 + 1) % m) for a0 in range(m)] + [(a0, m + (a0 + 1) % m, m + a0) for a0 in range(m)]
            F = [f for f in F if not ({f[0] % m, f[1] % m, f[2] % m} <= {3, 4})]      # where it lies against the next course nobody looks
            b = Part(A(V), F, 'flag', angle=30, uvoff=(r.random(), r.random()), tint=r.uniform(0.15, 0.95), wear=0.8, soot=soot)
            fn = np.cross(b.v[b.f[:, 1]] - b.v[b.f[:, 0]], b.v[b.f[:, 2]] - b.v[b.f[:, 0]])
            cc = b.v.mean(0)
            bad = ((b.v[b.f].mean(1) - cc) * fn).sum(1) < 0
            b.f[bad] = b.f[bad][:, ::-1]
            p.add(b)
    # behind the wedges, so that no light falls through between them
    B0, B1 = A(pointed(AW + 0.09, ASPR, ARAD + 0.09, 5)), A(pointed(AW + ring + 0.03, ASPR, ARAD + ring + 0.03, 5))
    for i in range(len(B0) - 1):
        for z in (DEEP - 0.06, -DEEP + 0.06):
            p.add(orient(quad((*B0[i], z), (*B0[i + 1], z), (*B1[i + 1], z), (*B1[i], z), 'core', soot=0.5, tint=0.3, wear=0), (0, 0, np.sign(z))))
        m = (B0[i] + B0[i + 1]) / 2
        p.add(orient(quad((*B0[i], DEEP - 0.06), (*B0[i + 1], DEEP - 0.06), (*B0[i + 1], -DEEP + 0.06), (*B0[i], -DEEP + 0.06), 'core', soot=0.5, tint=0.3, wear=0), (-m[0], 1.75 - m[1], 0)))
    # the jambs it stands on, and the piers over the ends of the walls
    for sx in (-1, 1):
        steps = [0.46, 0.40, 0.47, ASPR - 1.33]
        quoins(p, r, sx * (AW + ring / 2 - 0.01), ring, steps, 2 * DEEP + 0.16)
        s = stone((ring + 0.10, 0.10, 2 * DEEP + 0.26), r, bevel=0.03, chips=2, chipsize=0.08, drop=(), layer='flag', tint=0.8, uvoff=(0.3, 0.1))      # what the ring springs from
        p.add(s, m=xf((sx * (AW + ring / 2 - 0.02), ASPR - 0.01, 0)))
        high = [0.52, 0.46, 0.50, 0.44, 0.52, 0.48, 0.42, 0.50, 0.44, 0.36] if sx < 0 else [0.48, 0.52, 0.44, 0.50, 0.46, 0.50, 0.44, 0.40]
        y = quoins(p, r, sx * 2.29, 0.52, high, 1.20, soot=lambda v: 0.4 * np.clip((v[:, 1] - 2.6) / 1.6, 0, 1))
        p.add(loose(r, [(sx * 2.24, y - 0.03, 0.16, 0.26), (sx * 2.34, y - 0.02, -0.26, 0.20)], soot=0.4))
        p.add(stone((0.70, 0.20, 1.40), r, bevel=0.035, chips=2, chipsize=0.12, drop=('-y',), layer='flag', tint=0.3, uvoff=(0.6, 0.4)), m=xf((sx * 2.27, 0.10, 0)))
        p.add(loose(r, [(sx * 1.52, 0.02, 0.66 * r.choice([-1, 1]), 0.20), (sx * 1.75, 0.02, 0.74, 0.15), (sx * 2.2, 0.02, 0.86, 0.22), (sx * 1.86, 0.02, -0.72, 0.17)]))
    return p



# ---- tombs --------------------------------------------------------------------------------------------------------------------------

SLABS = CARVED['slabs'][0]


def relief(j, w, h, out=0.0, y0=0.02, y1=0.62, tint=0.6, soot=0.1, nx=1, ny=1, hollow=0.0):
    """A piece of one of the three memorial slabs as a face of w by h, its foot at y = 0, looking along +z: 0 the sitter, 1 the linnet, 2 the hands."""
    V, UV, F = [], [], []
    for i in range(ny + 1):
        for k in range(nx + 1):
            s, t = k / nx, i / ny
            V.append(((s - 0.5) * w, h * (1 - t), out - hollow * math.sin(PI * s)))
            UV.append(((j * 2 / 3 + 0.012 + s * 0.643) / 2, (SLABS + y0 + t * (y1 - y0)) / 2))
    for i in range(ny):
        for k in range(nx):
            a = i * (nx + 1) + k
            F += [(a, a + nx + 1, a + nx + 2), (a, a + nx + 2, a + 1)]
    F = A(F)
    return orient(Part(A(V), F, 'carved', uv=A(UV)[F], angle=30, wear=0.2, tint=tint, soot=soot), (0, 0, 1))


def candles_on(p, r, F, spots, y, k=0.02):
    """Stubs in a field of wax, for what stands on a tomb."""
    for x, z, h, w in spots:
        F.ellipsoid((x, y, z), (w * 3.2, 0.022, w * 2.8), 0.04)
        F.capsule((x, y, z), (x + r.uniform(-0.01, 0.01), y + h, z), w, w * 0.92, k)


def chest_of(p, r, open_=False):
    """The chest of it: a plinth, a figure under an arch four times on each long side and once at head and foot, buttresses between, a line of letters under the lid."""
    ring = lambda a, b: [(-a, b), (a, b), (a, -b), (-a, -b), (-a, b)]
    way = [(0, 0, 1), (1, 0, 0), (0, 0, -1), (-1, 0, 0), (0, 0, 1)]
    corner = lambda i: {0: (-1, 0, 1), 1: (1, 0, 1), 2: (1, 0, -1), 3: (-1, 0, -1), 4: (-1, 0, 1)}[i]
    p.add(moulding('plinth', [(-0.12, 0.004), (0.0, 0.0), (0.022, -0.05), (0.022, -0.16)], [(x, 0.16, z) for x, z in ring(0.55, 1.09)], None, normal=corner, angle=30, tint=0.35, soot=0.25))
    p.add(moulding('string', [(-0.02, 0.03), (0.05, 0.02), (0.04, -0.03), (0.0, -0.05)], [(x, 0.21, z) for x, z in ring(0.45, 0.99)], None, normal=corner, angle=50, tint=0.5, soot=0.15))
    for sx in (-1, 1):
        for i in range(4):
            z = -0.99 + 0.495 * (i + 0.5)
            p.add(relief(int(r.integers(3)), 0.44, 0.50, soot=lambda v: np.clip((0.40 - v[:, 1]) * 0.6, 0, 1) + 0.08), m=xf((sx * 0.44, 0.21, z), ry=90 * sx))
        for i in range(5):
            z = -0.99 + 0.495 * i
            p.add(stone((0.055, 0.54, 0.05), r, bevel=0.010, chips=1 if r.random() < 0.3 else 0, chipsize=0.03, drop=('-y', '+y'), layer='flag', tint=0.75, uvoff=(r.random(), r.random())), m=xf((sx * 0.452, 0.46, np.clip(z, -0.965, 0.965)), ry=90))
    for sz in (-1, 1):
        for x in (-0.22, 0.22):
            p.add(relief(int(r.integers(3)), 0.42, 0.50), m=xf((x, 0.21, sz * 0.985), ry=0 if sz > 0 else 180))
        p.add(stone((0.05, 0.54, 0.05), r, bevel=0.010, chips=0, drop=('-y', '+y'), layer='flag', tint=0.75, uvoff=(r.random(), r.random())), m=xf((0, 0.46, sz * 0.99)))
    p.add(moulding('letters', [(0.0, 0.0), (0.012, 0.0), (0.012, -0.075), (0.0, -0.075)], [(x, 0.785, z) for x, z in ring(0.475, 1.02)], None, normal=corner, angle=30, tint=0.8, soot=0.05))


def lid_of(r, z0, z1, j, y0, y1, chips=2, seed=0):
    """A lid, or the piece of one between z0 and z1, with whoever lies under it on top."""
    w, h = 1.10, 0.15
    q = stone((w, h, z1 - z0), r, bevel=0.045, chips=chips, chipsize=0.20, drop=('-y',) if chips < 3 else (), layer='flag', tint=0.55, uvoff=(r.random(), r.random()))
    t = relief(j, w - 0.13, z1 - z0 - 0.13, y0=y0, y1=y1, tint=0.75, soot=0.02, nx=3, ny=5, hollow=-0.014)
    return [q.moved(xf((0, h / 2, (z0 + z1) / 2))), t.moved(xf((0, h + 0.004, (z0 + z1) / 2 + (z1 - z0 - 0.13) / 2), rx=-90))]


def sarcophagus():
    """Whole, its lid on, and somebody has kept a candle on it for a long time."""
    r = rng_of(2201)
    p = Piece('sarcophagus', ao_reach=0.7)
    chest_of(p, r)
    for q in lid_of(r, -1.09, 1.09, 0, 0.01, 0.89):
        p.add(q, m=xf((0, 0.785, 0), ry=0.6))
    F = Field((-0.75, -0.04, 0.05), (0.80, 1.20, 1.45), 0.022)
    y = 0.945
    candles_on(p, r, F, [(0.28, 0.78, 0.10, 0.036), (0.38, 0.93, 0.05, 0.042), (0.16, 0.92, 0.15, 0.032)], y)
    for x, z, a, b in ((0.30, 0.86, 0.22, 0.17), (0.43, 0.70, 0.13, 0.12), (0.12, 0.98, 0.14, 0.09)):
        F.ellipsoid((x, y - 0.004, z), (a, 0.020, b), 0.04)
    for x, z, L, k in ((0.555, 0.92, 0.46, 0.024), (0.560, 0.80, 0.84, 0.030), (0.555, 0.68, 0.20, 0.018), (0.560, 0.735, 0.34, 0.020), (0.560, 0.98, 0.15, 0.016)):
        F.run([(x * 0.86, y, z), (x, y - 0.005, z), (x + 0.012, y - 0.10, z), (x - 0.045, y - 0.17, z), (x - 0.055, y - 0.17 - (L - 0.17) * 0.5, z), (x - 0.055, y - L, z)] if L > 0.25 else [(x * 0.86, y, z), (x, y - 0.005, z), (x + 0.014, y - 0.08, z), (x + 0.012, y - L, z)], k * 0.8, k, 1.45, 0.025)
    for x, L, k in ((0.10, 0.30, 0.022), (0.22, 0.16, 0.017), (-0.02, 0.13, 0.015)):
        F.run([(x, y, 1.0), (x, y - 0.004, 1.09), (x, y - 0.08, 1.105), (x, y - L, 1.10 if L < 0.17 else 1.05)], k * 0.8, k, 1.45, 0.025)
    F.ellipsoid((0.58, 0.0, 0.82), (0.17, 0.035, 0.20), 0.05)
    p.add(F.mesh(560, layer='pour', tint=0.6, cut=lambda v: v[:, 1] < 0.004))
    p.add(loose(r, [(-0.68, 0.02, 0.75, 0.13), (0.70, 0.02, -0.55, 0.16)]))
    return p


def sarcophagus_open():
    """Somebody got up. The lid slid off at its foot and broke, and the shape of her is still in the wax."""
    r = rng_of(2211)
    p = Piece('sarcophagus_open', ao_reach=0.9)
    chest_of(p, r)
    o, i, y0, y1 = (0.475, 1.02), (0.35, 0.89), 0.785, 0.30
    v = [(sx * o[0], y0, sz * o[1]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(sx * i[0], y0 - 0.012, sz * i[1]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [t for a in range(4) for t in ((a, 4 + (a + 1) % 4, (a + 1) % 4), (a, 4 + a, 4 + (a + 1) % 4))]
    p.add(orient(Part(A(v), f, 'flag', tint=0.7, wear=0.8), (0, 1, 0)))
    dark = lambda v: np.clip((0.80 - v[:, 1]) * 1.9, 0, 0.9)
    for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        w = i[1] if sx else i[0]
        q = quad((-w, y0, 0), (w, y0, 0), (w, y1, 0), (-w, y1, 0), 'flag', soot=dark, tint=0.2)
        p.add(orient(q, (0, 0, 1)), m=xf((-sx * i[0], 0, 0), ry=90 * sx) if sx else xf((0, 0, -sz * i[1]), ry=0 if sz > 0 else 180))
    F = Field((-0.45, 0.15, -1.0), (0.45, 0.80, 1.0), 0.020)
    F.ellipsoid((0, 0.32, 0), (0.44, 0.15, 1.1), 0.05)
    F.sub_ellipsoid((0, 0.49, -0.62), (0.115, 0.12, 0.14), 0.03)
    F.sub_ellipsoid((0, 0.50, -0.20), (0.20, 0.13, 0.32), 0.04)
    F.sub_ellipsoid((0.10, 0.48, 0.42), (0.075, 0.10, 0.42), 0.03)
    F.sub_ellipsoid((-0.08, 0.48, 0.42), (0.075, 0.10, 0.42), 0.03)
    p.add(F.mesh(260, layer='pour', tint=0.4, soot=0.1, cut=lambda v: v[:, 1] < 0.33))
    for q in lid_of(r, -0.56, 0.56, 1, 0.01, 0.46, chips=3):
        p.add(q, m=xf((0.07, 0.79, -0.62), ry=6))
    for q in lid_of(r, -0.52, 0.52, 1, 0.46, 0.89, chips=3):
        p.add(q, m=xf((-0.06, 0.36, 1.32), ry=-7) @ xf(rx=61))
    p.add(loose(r, [(0.42, 0.03, 1.72, 0.20), (-0.66, 0.02, 1.35, 0.17), (0.10, 0.02, 1.95, 0.13), (0.72, 0.02, 1.10, 0.14), (-0.30, 0.02, 1.86, 0.10)]))
    return p


# ---- the wall with places for the dead ------------------------------------------------------------------------------------------------

def wall_niches():
    """Three shelves cut into the wall, one over the other: two lie open, in the wax that found its way out, the middle one is still shut."""
    r = rng_of(2301)
    p = Piece('wall_niches', tile='wall', ao_reach=0.7)
    half = 0.76
    shelf = [(course(c)[0][1], course(c)[0][3]) for c in (1, 3, 5)]
    hole = lambda x, y: (np.abs(x) < half - 0.004) & np.any([(np.asarray(y) > a + 0.004) & (np.asarray(y) < b - 0.004) for a, b in shelf], axis=0)
    rim = [(sx * half, y) for sx in (-1, 1) for a, b in shelf for y in (a, b)] + [(x, y) for x in (-0.38, 0.0, 0.38) for a, b in shelf for y in (a, b)]
    top, edge = standing(2303, lambda x, y: 0.0 if y < 3.5 else 0.45)
    p.add(face('wall_foot2', 'wall_head', top, edge, hole=hole, rim=rim, want=(96, 86), soot=SMOKE))
    cap, h = crown(top, 2309, want=60, soot=0.12)
    p.add(cap, along('string', STRING, 3.045, r, n=6, soot=0.35))
    p.add(loose(r, [(x, float(h(A([x]), A([z]))[0]) + 0.01, z, s) for x, z, s in ((r.uniform(-0.8, 0.8), r.uniform(-0.40, -0.12), r.uniform(0.13, 0.24)) for _ in range(4))], soot=0.1))
    D = -0.46
    S = lambda v: np.clip(-v[:, 2] * 1.7, 0, 0.8)
    for n, (a, b) in enumerate(shelf):
        # a moulded sill, worn where hands have lain on it, and a head
        front = float(0.070 * np.clip((0.55 - a) / 0.12, 0, 1))
        p.add(stone((1.68, 0.075, 0.16), r, bevel=0.016, chips=2, chipsize=0.06, drop=('-z', '-y'), layer='flag', tint=0.85, uvoff=(r.random(), r.random())), m=xf((0, a + 0.012, 0.015 + front)))
        if n == 1:                                              # still shut, and the name scraped off
            p.add(panel_stone([(-half, a), (0.20, a), (0.08, b), (-half, b)], -0.045, -0.14, r, bevel=0.022, chip=0.2, nick=0, layer='flag', tint=0.7, uvoff=(0.3, 0.3)))
            p.add(panel_stone([(0.215, a), (half, a), (half, b - 0.02), (0.36, b - 0.2), (0.20, a + 0.3)], -0.040, -0.14, r, bevel=0.022, chip=0.2, nick=0, layer='flag', tint=0.45, uvoff=(0.1, 0.6)))
            L = b - a
            p.add(along('letters', [(0.0, 0.085), (0.010, 0.080), (0.010, -0.080), (0.0, -0.085)], a + L * 0.5, r, -0.68, 0.04, n=2, z=-0.046, soot=0.0, rough=0.0, tint=0.9))
        for q, d in ((quad((-half, a, D), (half, a, D), (half, b, D), (-half, b, D), 'core', soot=0.85, tint=0.1), (0, 0, 1)), (quad((-half, a + 0.03, 0.06), (half, a + 0.03, 0.06), (half, a + 0.03, D), (-half, a + 0.03, D), 'flag', soot=S, tint=0.4), (0, 1, 0)),
                     (quad((-half, a, 0), (-half, a, D), (-half, b, D), (-half, b, 0), 'flag', soot=S, tint=0.3), (1, 0, 0)), (quad((half, a, 0), (half, a, D), (half, b, D), (half, b, 0), 'flag', soot=S, tint=0.3), (-1, 0, 0)), (quad((-half, b, 0), (half, b, 0), (half, b, D), (-half, b, D), 'flag', soot=S, tint=0.3), (0, -1, 0))):
            if n != 1 or d == (0, 1, 0):
                p.add(orient(q, d))
        if n == 1:
            continue
        # who is in it, wrapped and waxed; what ran over the sill hangs as a few heavy runs
        sg, y = (1, a + 0.03) if n == 0 else (-1, a + 0.03)
        F = Field((-0.80, y - 0.62, -0.50), (0.80, y + 0.52, 0.26), 0.019)
        z = -0.13
        F.ellipsoid((sg * -0.52, y + 0.15, z), (0.100, 0.115, 0.095), 0.03)
        F.ellipsoid((sg * -0.545, y + 0.215, z + 0.02), (0.03, 0.045, 0.03), 0.03)                   # a nose, a chin
        F.capsule((sg * -0.40, y + 0.12, z), (sg * -0.08, y + 0.13, z), 0.105, 0.13, 0.06)
        F.capsule((sg * -0.28, y + 0.22, z + 0.07), (sg * -0.06, y + 0.245, z + 0.02), 0.040, 0.042, 0.03)
        F.capsule((sg * -0.05, y + 0.11, z), (sg * 0.35, y + 0.10, z), 0.115, 0.085, 0.06)
        F.capsule((sg * 0.35, y + 0.10, z), (sg * 0.58, y + 0.08, z), 0.085, 0.055, 0.05)
        F.ellipsoid((sg * 0.62, y + 0.12, z), (0.05, 0.11, 0.07), 0.03)
        for t in np.linspace(-0.36, 0.5, 6):                    # bands round the shroud
            F.capsule((sg * t, y + 0.05, z + 0.115), (sg * (t + 0.03), y + 0.225 - 0.10 * max(0, t), z + 0.04), 0.014, 0.014, 0.012)
        F.ellipsoid((0, y, z - 0.02), (0.74, 0.038, 0.20), 0.05)
        w = front + 0.095
        for x, L, k in (((-0.40, 0.42, 0.030), (-0.31, 0.16, 0.020), (0.10, 0.26, 0.024), (0.19, 0.46, 0.034), (0.27, 0.12, 0.018), (0.50, 0.20, 0.020)) if n == 0 else ((-0.14, 0.46, 0.032), (-0.05, 0.18, 0.020), (0.03, 0.30, 0.024), (0.44, 0.36, 0.030), (0.53, 0.12, 0.018), (-0.55, 0.14, 0.020))):
            F.run([(x, y + 0.01, -0.08), (x, y + 0.012, w - 0.02), (x, y - 0.03, w + 0.014), (x + 0.005, y - 0.075, w - 0.02)] + ([(x + 0.01, y - 0.05 - L * 0.5, 0.030 + front), (x + 0.012, y - 0.05 - L, 0.028 + front)] if L > 0.17 else [(x + 0.005, y - L, w - 0.01)]), k * 0.8, k, 1.45, 0.025)
        p.add(F.mesh(430 if n == 0 else 360, layer='pour', tint=0.45, soot=0.25 if n == 2 else 0.05, cut=lambda v: (v[:, 2] < -0.36) | (v[:, 1] < y + 0.006) & (v[:, 2] < 0.0)))
    p.add(dirt(2311), behind(3.0))
    return p


# ---- steps ----------------------------------------------------------------------------------------------------------------------------

def tread_of(name, seed):
    """One stone of a stair, 2 m square and laid at half that: hollowed where they walked."""
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    b = stone((1.97, 0.30, 1.97), r, bevel=0.055, chips=3, chipsize=0.22, drop=('-y',), layer='flag', tint=r.uniform(0.3, 0.8), uvoff=(r.random(), r.random()), angle=30)
    p.add(b, m=xf((0, -0.158, 0)))
    return p


def tread_a():
    return tread_of('tread_a', 2401)


def tread_b():
    return tread_of('tread_b', 2407)


# ---- iron and wood ---------------------------------------------------------------------------------------------------------------------

def link(l, w, t):
    """One link of a chain: two straight sides and two bows, square in section and rounded by its normals."""
    path = [(w, 0.28 * l), (w, 0.72 * l), (w * 0.55, l * 0.95), (-w * 0.55, l * 0.95), (-w, 0.72 * l), (-w, 0.28 * l), (-w * 0.55, l * 0.05), (w * 0.55, l * 0.05)]
    return tube([(x, y, 0) for x, y in path], t, 3, 'iron', closed=True, up=(0, 0, 1), angle=80, tint=0.5)


def chain():
    """Hangs from 4 m to the floor: forged links, a quarter turned each, and a pull ring worn bright."""
    r = rng_of(2501)
    p = Piece('chain', ao_reach=0.25)
    y, i = 0.30, 0
    while y < 4.0:
        q = link(0.235, 0.062, 0.0205)
        q.soot = 0
        p.add(q, m=xf((r.normal(0, 0.004), y, r.normal(0, 0.004)), ry=90 * (i % 2) + r.uniform(-11, 11), rz=r.uniform(-3, 3)))
        y += 0.235 - 0.048
        i += 1
    a = np.arange(10) * PI / 5
    p.add(tube([(0.135 * math.cos(t), 0.165 + 0.135 * math.sin(t), 0) for t in a], 0.024, 5, 'iron', closed=True, up=(0, 0, 1), angle=80, tint=1.0, wear=1.0))
    return p


def coffer(p, r):
    """Its box: three boards to a side, let into posts, iron over the edges with a nail to every hand's breadth."""
    W, D, H = 0.90, 0.52, 0.38
    for k, (a, w, d) in enumerate(((0, W, D), (180, W, D), (90, D, W), (270, D, W))):
        rows = [(0.03, 0.150, 'plank0'), (0.150, 0.265, 'plank3'), (0.265, 0.38, 'plank1')]
        for y0, y1, st in rows:
            p.add(board((-w / 2, (y0 + y1) / 2, 0), (w / 2, (y0 + y1) / 2, 0), y1 - y0 - 0.004, 0.030, r, st, 'rail0', up=(0, 0, 1), ends=False, drop=True, tint=r.uniform(0.3, 0.8)), m=xf(ry=a) @ xf((0, 0, d / 2 - 0.015)))
        for x in ((-w / 2 + 0.035, w / 2 - 0.035) if k > 1 else (-w / 2 + 0.035, -0.20, 0.20, w / 2 - 0.035)):
            p.add(board((x, 0.0, 0), (x, H + 0.006, 0), 0.062, 0.014, r, 'band0', side=None, up=(0, 0, 1)), m=xf(ry=a) @ xf((0, 0, d / 2 + 0.006)))
        p.add(board((-w / 2 - 0.01, 0.034, 0), (w / 2 + 0.01, 0.034, 0), 0.058, 0.014, r, 'band1', side=None, up=(0, 0, 1)), m=xf(ry=a) @ xf((0, 0, d / 2 + 0.004)))
    return W, D, H


def coffer_lid(r, lock=True):
    """Hinge along x at the origin, the lid towards +z, y = 0 on the box: five boards in a round, held by four straps."""
    W, D = 0.93, 0.55
    out = []
    a = np.radians(np.linspace(-90, 90, 6))
    P = [(D / 2 + math.sin(t) * D / 2, 0.035 + math.cos(t) * 0.20) for t in a]
    for i, st in zip(range(5), ('plank1', 'plank0', 'plank2', 'plank3', 'plank1')):
        (z0, y0), (z1, y1) = P[i], P[i + 1]
        n = A([0, z1 - z0, y0 - y1])
        L = float(np.hypot(z1 - z0, y1 - y0))
        out.append(board((-W / 2, (y0 + y1) / 2, (z0 + z1) / 2), (W / 2, (y0 + y1) / 2, (z0 + z1) / 2), L, 0.024, r, st, 'rail0', up=n, ends=False, tint=r.uniform(0.3, 0.85)))
        for x, st2 in ((-W / 2 + 0.034, 'band0'), (-0.20, 'band1'), (0.20, 'band0'), (W / 2 - 0.034, 'band1')):
            o = n / np.linalg.norm(n) * 0.015
            out.append(board((x, y0 + o[1], z0 + o[2]), (x, y1 + o[1], z1 + o[2]), 0.062, 0.012, r, st2, side=None, up=n))
    for sx in (-1, 1):
        q = [(sx * (W / 2 - 0.008), y, z) for z, y in P]
        y0, y1 = TIMBER['plank2']
        uv = A([((z + 0.2) / 2, (y0 + 0.012 + y * 0.8) / 2) for _, y, z in q])
        f = A([(0, i, i + 1) for i in range(1, 5)])
        out.append(orient(Part(A(q), f, 'timber', uv=uv[f], tint=0.4), (sx, 0, 0)))
    for z in (0.0, D):
        out.append(board((-W / 2, 0.022, z), (W / 2, 0.022, z), 0.05, 0.016, r, 'band1', side=None, up=(0, 0, 1)))
    if lock:                                                    # a plate with a keyhole, and the hasp over it
        out.append(stone((0.15, 0.17, 0.030), r, bevel=0.010, chips=0, drop=('-z',), layer='iron', tint=1.0, wear=1.0).moved(xf((0, -0.03, D + 0.012))))
        out.append(lathe([(0.026, 0), (0.030, 0.012), (0.016, 0.020), (0, 0.016)], 8, 'iron', tint=0.9, angle=40).moved(xf((0, -0.045, D + 0.026), rx=90)))
        out.append(board((0, 0.09, D + 0.020), (0, -0.05, D + 0.034), 0.045, 0.014, r, 'band0', side=None, up=(0, 0, 1)))
    return out


def chest():
    r = rng_of(2511)
    p = Piece('chest', ao_reach=0.4)
    W, D, H = coffer(p, r)
    p.add(coffer_lid(r), m=xf((0, H + 0.01, -D / 2 - 0.015)))
    return p


def chest_open():
    r = rng_of(2511)
    p = Piece('chest_open', ao_reach=0.5)
    W, D, H = coffer(p, r)
    p.add(coffer_lid(r, lock=False), m=xf((0, H + 0.02, -D / 2 - 0.015), rx=-102))
    i, k = W / 2 - 0.035, D / 2 - 0.035
    dark = lambda v: np.clip((H - v[:, 1]) * 2.6, 0, 0.85)
    for a, w, d in ((0, W, D), (180, W, D), (90, D, W), (270, D, W)):  # the boards from inside, and their upper edge
        p.add(board((-w / 2, H - 0.13, 0), (w / 2, H - 0.13, 0), 0.26, 0.004, r, 'plank0', 'rail0', up=(0, 0, 1), ends=False, soot=0.45, tint=0.2), m=xf(ry=a) @ xf((0, 0, -d / 2 + 0.034)))
        p.add(board((-w / 2, H - 0.002, 0), (w / 2, H - 0.002, 0), 0.036, 0.006, r, 'rail0', 'rail1', up=(0, 1, 0), ends=False, tint=0.8), m=xf(ry=a) @ xf((0, 0, -d / 2 + 0.017)))
    p.add(quad((-i, 0.12, k), (i, 0.12, k), (i, 0.12, -k), (-i, 0.12, -k), 'timber', soot=0.8, tint=0.1))
    c = stone((0.54, 0.13, 0.32), r, bevel=0.035, chips=0, jitter=0.12, drop=('-y',), layer='cloth_bone', half=0, tint=0.8, angle=60, wear=0)      # what people kept: folded cloth, and a little sealed tin
    p.add(c, m=xf((-0.10, 0.21, 0.0), ry=6))
    p.add(lathe([(0.07, 0.14), (0.07, 0.29), (0.076, 0.292), (0.076, 0.31), (0.05, 0.325), (0, 0.325)], 9, 'iron', tint=1.0, angle=40, wear=1.0), m=xf((0.28, 0, 0.05)))
    return p


def gate():
    """Forged bars let into bands, nailed where they cross, points below; in the middle a snuffer over a flame, in a ring."""
    r = rng_of(2521)
    p = Piece('gate', ao_reach=0.4)
    c = ARAD - AW
    crownline = lambda x: ASPR + math.sqrt(max(0, ARAD ** 2 - (abs(x) + c) ** 2))
    for i in range(13):
        x = -1.5 + i * 0.25
        big = i % 3 == 0
        t = crownline(x) - 0.02
        k = 0.072 if big else 0.050
        p.add(board((x, 0.16, 0), (x + r.normal(0, 0.008), t, 0), k, k * 0.9, r, 'band0' if big else 'band1', side=None, up=(0, 0, 1), seg=1, tint=r.uniform(0.2, 0.8)))
        p.add(lathe([(k * 0.62, 0.17), (k * 0.80, 0.13), (0.0, 0.0)], 4, 'iron', start=45, tint=0.9, wear=1.0).moved(xf((x, 0, 0))))
    for y, h, st in ((0.30, 0.105, 'band0'), (1.22, 0.092, 'band1'), (ASPR + 0.05, 0.110, 'band0'), (2.75, 0.085, 'band1')):
        w = arch_x(AW, ASPR, ARAD, y) - 0.01
        for z in (-0.045, 0.045):
            p.add(board((-w, y, z), (w, y, z), h, 0.022, r, st, side=None, up=(0, 0, 1), tint=0.6))
    rim = pointed(AW - 0.03, ASPR, ARAD - 0.03, 6)
    for a, b in zip(rim, rim[1:]):
        d = A([b[0] - a[0], b[1] - a[1], 0])
        e = d / np.linalg.norm(d) * 0.02
        p.add(board((a[0] - e[0], a[1] - e[1], 0), (b[0] + e[0], b[1] + e[1], 0), 0.105, 0.090, r, 'band0', side=None, up=(0, 0, 1), tint=0.5))
    a = np.arange(16) * PI / 8
    p.add(tube([(0.42 * math.cos(t), 2.02 + 0.42 * math.sin(t), 0.02) for t in a], 0.048, 5, 'iron', closed=True, up=(0, 0, 1), angle=60, wear=0.8))
    p.add(lathe([(0.215, 1.90), (0.235, 1.92), (0.225, 1.97), (0.19, 2.02), (0.05, 2.30), (0.062, 2.32), (0.0, 2.38)], 10, 'iron', squash=(1, 0.45), angle=35, wear=0.8, tint=0.8).moved(xf((0, 0, 0.03))))
    return p


def bell_fallen():
    """One of the bells he had stopped: it went through the floor crown first, cracked, and somebody has used it for a crucible since."""
    r = rng_of(2531)
    p = Piece('bell_fallen', ao_reach=0.9)
    H = 1.32
    prof = [(0.30, 0.0), (0.40, 0.09), (0.445, 0.22), (0.450, 0.30), (0.482, 0.325), (0.486, 0.36), (0.458, 0.385), (0.462, 0.46), (0.482, 0.475), (0.480, 0.505), (0.468, 0.52), (0.515, 0.74), (0.60, 0.96), (0.636, 0.975), (0.640, 1.01), (0.652, 1.03), (0.66, 1.07), (0.74, 1.19), (0.815, H - 0.05), (0.820, H - 0.01),
            (0.795, H + 0.005), (0.745, H - 0.01), (0.62, 1.15), (0.56, 0.98)]
    lean = xf((0.02, -0.10, -0.02), ry=20) @ xf(rx=11)
    ph = r.uniform(0, 6, 3)
    p.add(lathe(prof, 22, 'iron', angle=30, tint=0.75, soot=lambda v: np.clip(0.42 - v[:, 1] * 0.36, 0, 0.4), wear=0.6, wobble=lambda a, y: 1 + 0.006 * np.sin(3 * a + ph[0]) + 0.004 * np.sin(7 * a + ph[1])), m=lean)
    # what is in it has a skin with a hollow where they ladled, and has run over where the lip is lowest; all of it leans with the bell
    F = Field((-1.02, 0.02, -1.02), (1.02, 1.50, 1.02), 0.026)
    F.ellipsoid((0, 1.14, 0), (0.70, 0.050, 0.70), 0.03)
    for k in range(7):
        a = k * 0.9 + ph[2]
        F.ellipsoid((math.sin(a) * 0.46, 1.165, math.cos(a) * 0.46), (0.22, 0.040, 0.17), 0.05)
    F.sub_ellipsoid((0.12, 1.225, -0.02), (0.27, 0.075, 0.23), 0.05)
    for a, L, k in ((-0.42, 0.42, 0.036), (-0.20, 0.95, 0.054), (0.02, 0.60, 0.040), (0.20, 1.10, 0.058), (0.44, 0.34, 0.034), (0.62, 0.74, 0.044)):
        t = a - 0.05
        pts = [(math.sin(t) * d, y, math.cos(t) * d) for d, y in ((0.52, 1.17), (0.70, 1.24), (0.79, 1.335), (0.845, 1.30), (0.79, 1.17), (0.69, 1.02), (0.62, 0.90), (0.54, 0.70), (0.49, 0.45), (0.47, 0.22)) if 1.34 - y <= L]
        F.run(pts, k * 0.85, k, 1.35, 0.045)
    p.add(F.mesh(520, layer='pour', tint=0.6, soot=0.05, cut=lambda v: (v[:, 1] < 1.10) & (np.hypot(v[:, 0], v[:, 2]) < 0.46)), m=lean)
    G = Field((-0.3, -0.05, 0.2), (1.0, 0.30, 1.3), 0.024)
    for x, z, q, h in ((0.34, 0.74, 0.30, 0.045), (0.12, 0.84, 0.22, 0.038), (0.56, 0.66, 0.16, 0.030)):
        G.ellipsoid((x, 0, z), (q, h, q * 0.8), 0.06)
    p.add(G.mesh(150, layer='pour', tint=0.55, cut=lambda v: v[:, 1] < 0.004))
    # the crack, and the stones it drove up
    t0 = -1.05
    for y0, y1, b in ((0.50, 0.70, 0.03), (0.70, 0.94, -0.03), (0.94, 1.20, 0.035)):
        rad = lambda y: float(np.interp(y, [q[1] for q in prof[:19]], [q[0] for q in prof[:19]])) + 0.004
        t1 = t0 + b
        P4 = [(math.sin(t0 - 0.012) * rad(y0), y0, math.cos(t0 - 0.012) * rad(y0)), (math.sin(t0 + 0.012) * rad(y0), y0, math.cos(t0 + 0.012) * rad(y0)), (math.sin(t1 + 0.020) * rad(y1), y1, math.cos(t1 + 0.020) * rad(y1)), (math.sin(t1 - 0.020) * rad(y1), y1, math.cos(t1 - 0.020) * rad(y1))]
        p.add(orient(quad(*P4, 'core', soot=0.95, tint=0.0, wear=0), (math.sin(t0), 0, math.cos(t0))), m=lean)
        t0 = t1
    for i, a in enumerate((0.9, 1.7, 2.5, 3.3, 4.2, 5.2, 5.9)):
        q = stone((r.uniform(0.34, 0.50), 0.10, r.uniform(0.26, 0.38)), r, bevel=0.018, chips=2, chipsize=0.16, jitter=0.08, drop=('-y',), layer='flag', uvoff=(r.random(), r.random()), tint=r.random())
        p.add(q, m=xf((math.sin(a) * 0.62, 0.05, math.cos(a) * 0.62), ry=math.degrees(a)) @ xf(rx=-20 - 9 * (i % 2)))
    p.add(loose(r, [(0.92, 0.02, 0.10, 0.14), (-0.88, 0.02, 0.35, 0.17), (-0.40, 0.02, -0.92, 0.15), (0.60, 0.02, -0.78, 0.12)]))
    return p


def vigil_lamp():
    """One of the three: a lantern like a chapel on an iron stem, on two steps of stone, and round its foot what people have burnt there since nobody lit it."""
    r = rng_of(2541)
    p = Piece('vigil_lamp', ao_reach=0.7)
    octo = lambda R: [(math.sin(math.radians(22.5 + 45 * i)) * R, math.cos(math.radians(22.5 + 45 * i)) * R) for i in range(9)]
    out = lambda i: (math.sin(math.radians(22.5 + 45 * i)), 0, math.cos(math.radians(22.5 + 45 * i)))
    p.add(moulding('plinth', [(-0.20, 0.004), (-0.012, 0.0), (0.0, -0.018), (0.0, -0.13)], [(x, 0.125, z) for x, z in octo(0.47)], None, normal=out, angle=30, tint=0.35))
    p.add(moulding('string', [(-0.34, 0.012), (-0.03, 0.008), (0.0, -0.045), (-0.025, -0.13)], [(x, 0.245, z) for x, z in octo(0.35)], None, normal=out, angle=50, tint=0.7))
    p.add(lathe([(0.185, 0.24), (0.205, 0.265), (0.205, 0.29), (0.13, 0.33), (0.085, 0.40), (0.060, 0.52), (0.056, 0.68), (0.085, 0.72), (0.128, 0.755), (0.132, 0.79), (0.090, 0.83), (0.056, 0.87), (0.052, 1.04), (0.080, 1.10), (0.16, 1.165), (0.27, 1.215), (0.30, 1.225), (0.305, 1.275), (0.27, 1.275), (0.25, 1.262), (0.0, 1.262)],
                14, 'iron', angle=36, tint=0.6, wear=0.8))
    for k in range(4):                                        # a rib wound round the stem
        t = np.linspace(0, 1, 8)
        p.add(tube([(math.sin(k * PI / 2 + u * 2.4) * 0.058, 0.42 + 0.29 * u, math.cos(k * PI / 2 + u * 2.4) * 0.058) for u in t], 0.013, 3, 'iron', caps=False, angle=80, wear=1.0))
    R = 0.262
    for i in range(6):
        a = i * PI / 3 + PI / 6
        x, z = math.sin(a) * R, math.cos(a) * R
        p.add(board((x, 1.265, z), (x, 1.93, z), 0.044, 0.044, r, 'band0', side=None, up=(math.sin(a), 0, math.cos(a)), tint=0.7))
        p.add(lathe([(0.040, 1.90), (0.044, 1.93), (0.026, 1.96), (0.030, 1.99), (0.0, 2.16)], 5, 'iron', tint=0.9, wear=1.0).moved(xf((x * 1.12, 0, z * 1.12))))
        b = a + PI / 6
        d = R * math.cos(PI / 6)
        w = R * math.sin(PI / 6) - 0.015
        m = xf((math.sin(b) * d, 0, math.cos(b) * d), ry=math.degrees(b))
        p.add(tube([(u, y, 0) for u, y in pointed(w, 1.66, w * 2.0, 3)], 0.016, 4, 'iron', caps=False, wear=0.8), m=m)
        for sx in (-1, 1):                                    # tracery: two cusps, and a bar half way up
            p.add(tube([(sx * w, 1.62, 0), (sx * w * 0.45, 1.66, 0.004), (sx * w * 0.62, 1.75, 0)], 0.010, 3, 'iron', caps=False), m=m)
        p.add(tube([(-w, 1.42, 0), (w, 1.42, 0)], 0.012, 4, 'iron', caps=False), m=m)
        g = [(-w - 0.03, 1.87), (w + 0.03, 1.87), (0, 2.11)]
        p.add(Part(A([(*g[0], 0.03), (*g[1], 0.03), (*g[2], 0.0), (0, 1.99, -0.12)]), [(0, 1, 2), (1, 3, 2), (3, 0, 2)], 'iron', angle=20, tint=0.8), m=m)
        p.add(tube([(g[0][0], g[0][1], 0.032), (0, g[2][1] + 0.004, 0.004), (g[1][0], g[1][1], 0.032)], 0.013, 3, 'iron', caps=False, wear=1.0), m=m)
    p.add(lathe([(0.27, 1.86), (0.335, 1.872), (0.335, 1.90), (0.24, 1.955), (0.175, 2.03), (0.115, 2.14), (0.078, 2.22), (0.052, 2.25), (0.078, 2.27), (0.05, 2.295)], 6, 'iron', start=30, angle=25, tint=0.55, wear=0.7))
    p.add(lathe([(0.066, 2.285), (0.070, 2.305), (0.018, 2.42), (0.0, 2.43)], 8, 'iron', tint=1.0, wear=1.0))      # a snuffer for a finial
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 6
        for pts, k in (([(0.245, 0.24), (0.215, 0.40), (0.115, 0.60), (0.078, 0.74)], (0.030, 0.024, 0.022, 0.018)), ([(0.075, 0.92), (0.17, 1.00), (0.240, 1.10), (0.240, 1.21)], (0.016, 0.022, 0.020, 0.018))):
            p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in pts], list(k), 5, 'iron', caps=False, angle=70, wear=0.8))
    F = Field((-0.62, -0.03, -0.62), (0.62, 1.80, 0.62), 0.0145)
    tip = candle(F, r, 0, 0, 0.27, 0.085, y0=1.275, drips=6, k=0.02)
    for i in range(8):                                         # over the lip of the dish, down stem and steps, in a few heavy runs
        a, L = 0.6 + i * 0.80, (0.10, 0.34, 0.16, 0.07, 0.42, 0.12, 0.26, 0.09)[i]
        F.run([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.20, 1.285), (0.295, 1.285), (0.318, 1.24), (0.314, 1.24 - L * 0.5), (0.312, 1.24 - L))], 0.018, 0.015 + 0.012 * (L > 0.2), 1.45, 0.02)
    F.ellipsoid((0.02, 1.28, 0.0), (0.23, 0.018, 0.23), 0.02)
    F.ellipsoid((0.12, 0.250, 0.12), (0.17, 0.026, 0.15), 0.04)
    F.run([(0.18, 0.255, 0.18), (0.255, 0.25, 0.255), (0.280, 0.19, 0.280), (0.30, 0.135, 0.30), (0.355, 0.12, 0.355)], 0.03, 0.034, 1.3, 0.04)
    tips = []
    for x, z, y, h, k in ((0.24, -0.03, 0.245, 0.10, 0.026), (0.30, 0.42, 0.0, 0.16, 0.034), (0.44, 0.33, 0.0, 0.09, 0.038), (-0.10, 0.27, 0.245, 0.07, 0.028), (0.16, 0.53, 0.0, 0.11, 0.030), (0.52, 0.10, 0.0, 0.13, 0.030), (-0.27, 0.46, 0.0, 0.08, 0.032)):
        F.ellipsoid((x, y + 0.004, z), (k * 2.6, 0.020, k * 2.4), 0.03)
        F.capsule((x, y, z), (x + r.uniform(-0.008, 0.008), y + h, z + r.uniform(-0.008, 0.008)), k, k * 0.9, 0.018)
        tips.append((x, y + h, z))
    p.add(F.mesh(700, layer='pour', emit=glow([tip], 0.6, 0.16), tint=0.7, cut=lambda v: v[:, 1] < 0.004))
    p.add(wick(*tip), [wick(*t, h=0.03) for t in tips])
    p.flame(tip[0], tip[1] + 0.045, tip[2])
    return p


def door_frame():
    """An ordinary kitchen door frame, painted every spring, and it has no business here. The same opening as ever: door_light stands in it."""
    r = rng_of(2551)
    p = Piece('door_frame', ao_reach=0.7)
    w, h = 0.65, 2.40

    def bit(a, b, wide, thick, st='plank2', up=(0, 0, 1), pale=0.30, **kw):
        q = board(a, b, wide, thick, r, st, 'rail0', up=up, tint=r.uniform(0.55, 1.0), **kw)
        q.pale = pale
        p.add(q)
    p.add(stone((1.50, 0.12, 0.66), r, bevel=0.03, chips=3, chipsize=0.10, drop=('-y',), layer='flag', tint=0.75), m=xf((0, 0.06, 0.03)))
    for s in (-1, 1):
        bit((s * (w - 0.065), 0.12, 0), (s * (w - 0.065), h - 0.15, 0), 0.13, 0.20, 'beam0', ends=False)
        bit((s * (w - 0.145), 0.12, -0.045), (s * (w - 0.145), h - 0.15, -0.045), 0.035, 0.05, 'rail0', ends=False)
        for sz in (-1, 1):
            bit((s * (w - 0.030), 0.12, sz * 0.112), (s * (w - 0.030), h - 0.13, sz * 0.112), 0.125, 0.026, 'plank3', pale=0.45, ends=False)
            bit((s * (w - 0.030), 0.12, sz * 0.130), (s * (w - 0.030), 0.36, sz * 0.130), 0.160, 0.030, 'plank1', pale=0.25)
            bit((s * (w - 0.030), h - 0.20, sz * 0.130), (s * (w - 0.030), h, sz * 0.130), 0.155, 0.030, 'plank1', pale=0.40)
        for y in (0.62, 1.86) if s < 0 else ():
            p.add(board((s * (w - 0.15), y - 0.09, 0.085), (s * (w - 0.15), y + 0.09, 0.085), 0.05, 0.03, r, 'band0', side=None, up=(1, 0, 0)))
    p.add(board((w - 0.137, 1.08, 0.02), (w - 0.137, 1.24, 0.02), 0.07, 0.016, r, 'band1', side=None, up=(1, 0, 0)))
    bit((-w, h - 0.075, 0), (w, h - 0.075, 0), 0.15, 0.20, 'beam1', pale=0.3)
    for sz in (-1, 1):
        bit((-w - 0.05, h - 0.065, sz * 0.114), (w + 0.05, h - 0.065, sz * 0.114), 0.125, 0.028, 'plank0', pale=0.45)
    bit((-w - 0.13, h + 0.020, 0), (w + 0.13, h + 0.020, 0), 0.32, 0.045, 'plank2', up=(0, 1, 0), pale=0.55, seg=2, sag=0.012)
    a = np.radians(np.linspace(-215, 35, 10))                # a horseshoe over it, and candle ends on the ledge: somebody waits up
    p.add(tube([(0.060 * math.cos(t), h - 0.065 + 0.066 * math.sin(t), 0.140) for t in a], 0.014, 4, 'iron', tint=1.0, wear=1.0))
    F = Field((-0.8, 2.25, -0.2), (0.0, 2.70, 0.25), 0.014)
    for x, z, k, q in ((-0.52, 0.03, 0.032, 0.13), (-0.42, -0.05, 0.036, 0.07), (-0.33, 0.05, 0.028, 0.10)):
        F.ellipsoid((x, h + 0.040, z), (0.075, 0.014, 0.065), 0.02)
        F.capsule((x, h + 0.04, z), (x, h + 0.04 + q, z), k, k * 0.92, 0.015)
    for x, L in ((-0.50, 0.13), (-0.36, 0.08)):
        F.run([(x, h + 0.045, 0.08), (x, h + 0.043, 0.160), (x, h + 0.01, 0.172), (x, h + 0.02 - L, 0.166)], 0.014, 0.014, 1.4, 0.015)
    p.add(F.mesh(200, layer='pour', tint=0.6))
    return p


def lectern():
    """A desk on a turned post, the book open on it, its pages swollen with wax."""
    r = rng_of(2561)
    p = Piece('lectern', ao_reach=0.5)
    for k, a in enumerate((0, 90)):
        p.add(board((-0.27, 0.045 + 0.002 * k, 0), (0.27, 0.045 + 0.002 * k, 0), 0.095, 0.085, r, 'beam0', 'beam2', up=(0, 1, 0)), m=xf(ry=a))
        for sx in (-1, 1):                                    # a brace to every foot
            p.add(board((sx * 0.21, 0.09, 0), (sx * 0.045, 0.34, 0), 0.055, 0.05, r, 'rail1', 'rail0', up=(0, 0, 1), ends=False), m=xf(ry=a))
    y0, y1 = TIMBER['beam1']
    prof = [(0.062, 0.08), (0.058, 0.30), (0.082, 0.34), (0.084, 0.38), (0.050, 0.42), (0.044, 0.70), (0.066, 0.76), (0.066, 0.80), (0.046, 0.84), (0.060, 0.94), (0.115, 1.02)]
    q = lathe(prof, 9, 'timber', angle=40, tint=0.5)
    th = np.arctan2(q.v[:, 0], q.v[:, 2])
    uv = np.stack([q.v[:, 1] / 2 + 0.2, (y0 + 0.01 + (0.5 + 0.5 * np.sin(th)) * (y1 - y0 - 0.02)) / 2], 1)
    q.uv = uv[q.f]
    p.add(q)
    m = xf((0, 1.04, 0.0), rx=28)
    for k, (z, w, st) in enumerate(((-0.155, 0.150, 'plank1'), (0.0, 0.155, 'plank3'), (0.155, 0.150, 'plank0'))):
        p.add(board((-0.32, 0.0, z), (0.32, 0.0, z), w, 0.036, r, st, 'rail0', up=(0, 1, 0)), m=m)
    p.add(board((-0.32, 0.036, 0.232), (0.32, 0.036, 0.232), 0.05, 0.028, r, 'rail1', 'rail0', up=(0, 0, 1)), m=m)
    p.add(board((-0.245, 0.024, 0), (0.245, 0.024, 0), 0.37, 0.012, r, 'plank2', 'rail0', up=(0, 1, 0), soot=0.55, tint=0.0), m=m)      # its boards, under leather gone black
    n = 13
    xs = np.linspace(-0.232, 0.232, n)
    hs = 0.030 + 0.036 * np.sin(np.abs(xs) / 0.232 * PI * 0.80) ** 0.8
    v, f = [], []
    for z in (-0.172, -0.05, 0.07, 0.165):
        v += [(x, h0 + 0.004 * math.sin(23 * x + 40 * z), z + 0.007 * math.sin(9 * x)) for x, h0 in zip(xs, hs)]
    for j in range(3):
        for i in range(n - 1):
            a = j * n + i
            f += [(a, a + n, a + n + 1), (a, a + n + 1, a + 1)]
    b = [(-0.232, 0.026, 0.165)] + [(x, h0, 0.165) for x, h0 in zip(xs, hs)] + [(0.232, 0.026, 0.165)]
    pages = orient(Part(A(v), f, 'cloth_bone', half=1, angle=50, tint=1.0), (0, 1, 0))
    pages.pale = 0.2
    p.add(pages, orient(Part(A(b), [(0, i, i + 1) for i in range(1, n + 1)], 'cloth_bone', half=1, tint=0.3), (0, 0, 1)), m=m)
    F = Field((-0.4, 0.85, -0.35), (0.45, 1.50, 0.40), 0.012)
    tip = candle(F, r, 0.265, -0.20, 0.10, 0.034, y0=1.135, drips=3, k=0.016)
    F.run([(0.29, 1.14, -0.17), (0.325, 1.12, -0.12), (0.345, 1.06, -0.12), (0.340, 0.94, -0.12)], 0.016, 0.017, 1.4, 0.02)
    F.ellipsoid((0.15, 1.095, -0.03), (0.075, 0.016, 0.055), 0.02)                      # and on the page
    p.add(F.mesh(260, layer='pour', tint=0.6))
    p.add(wick(*tip))
    return p


def brazier():
    """A fire basket on three legs with feet like paws: hammered bowl, riveted rim, coals."""
    r = rng_of(2571)
    p = Piece('brazier', ao_reach=0.6)
    seg = 18
    p.add(lathe([(0.0, 0.70), (0.05, 0.705), (0.20, 0.735), (0.32, 0.81), (0.385, 0.91), (0.405, 0.985), (0.440, 0.995), (0.462, 1.01), (0.462, 1.05), (0.435, 1.065), (0.385, 1.055), (0.35, 0.96)], seg, 'iron', angle=36, tint=0.7, wear=0.8, soot=lambda v: np.clip((0.95 - v[:, 1]) * 0.8, 0, 0.35),
                wobble=lambda a, y: 1 + 0.008 * np.sin(5 * a + 9 * y)))
    for i in range(9):                                         # rivets on the rim
        a = i * 2 * PI / 9
        p.add(lathe([(0.020, 0.0), (0.016, 0.012), (0.0, 0.017)], 5, 'iron', tint=1.0, wear=1.0, angle=60), m=xf((math.sin(a) * 0.460, 1.03, math.cos(a) * 0.460), ry=math.degrees(a)) @ xf(rx=90))
    p.add(lathe([(0.36, 0.985), (0.18, 1.045), (0.0, 1.06)], 12, 'rough', angle=30, emit=lambda v: 0.30 - 0.6 * np.hypot(v[:, 0], v[:, 2]), soot=0.85, tint=0))
    for i in range(13):                                        # coals and the end of a log
        a, d = i * 2.4 + 0.3, 0.30 * math.sqrt((i + 0.4) / 13)
        k = r.uniform(0.08, 0.14)
        q = stone((k * 1.2, k * 0.8, k), r, bevel=0, chips=1, jitter=0.28, drop=('-y',), layer='rough', emit=lambda v: np.clip(0.75 - (v[:, 1] - 1.02) * 5, 0.05, 0.9), soot=0.8, angle=15)
        p.add(q, m=xf((math.sin(a) * d, 1.085 - d * 0.10, math.cos(a) * d), ry=r.uniform(0, 90), rx=r.uniform(-18, 18)))
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 3
        pts = [(0.43, 1.00), (0.455, 0.88), (0.42, 0.74), (0.29, 0.56), (0.235, 0.40), (0.27, 0.24), (0.40, 0.08), (0.47, 0.035), (0.54, 0.03)]
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in pts], [0.026, 0.034, 0.036, 0.034, 0.030, 0.032, 0.036, 0.044, 0.020], 5, 'iron', turn=0.4, angle=70, wear=0.8))
    p.add(lathe([(0.265, 0.385), (0.300, 0.40), (0.300, 0.435), (0.265, 0.45), (0.245, 0.418)], seg, 'iron', angle=30, wear=0.8), lathe([(0.0, 0.52), (0.035, 0.55), (0.062, 0.60), (0.040, 0.66), (0.05, 0.71)], 8, 'iron', angle=40))
    p.flame(0, 1.10, 0)
    return p


def great_candle():
    """The one of kit_props, with the poured wax of the floors on it: it is the same wax, and both are in one picture. Its glow stays under what the game takes for molten (engine/dungeon.ts)."""
    p = _great_candle()
    for q in p.parts:
        if q.layer != 'wax':
            continue
        q.layer, q.uv = 'pour', None
        e = q.emit
        if callable(e):
            q.emit = lambda v, e=e: np.minimum(e(v), 0.34)
        else:
            q.emit = np.minimum(e, 0.34) if np.ndim(e) else min(float(e), 0.34)
    return p


HALLS = [arch, sarcophagus, sarcophagus_open, wall_niches, tread_a, tread_b, chain, chest, chest_open, gate, bell_fallen, vigil_lamp, door_frame, lectern, brazier, great_candle]
HALLS_LIMIT = dict(arch=2850, sarcophagus=1500, sarcophagus_open=1300, wall_niches=2000, tread_a=60, tread_b=60, chain=1100, chest=1100, chest_open=1200, gate=1100, bell_fallen=2100, vigil_lamp=2850, door_frame=700, lectern=800, brazier=1200, great_candle=5000)
