"""The building itself: floors, walls, piers, arches, stairs. See docs/ART.md for the contract."""
import math

import numpy as np
from layout import COURSES, SLABS
from mesh import (A, PI, Part, Piece, arch_x, face_normals, lathe, panel_stone, pointed, rng_of, stone, sweep, tube, xf)

WALL_UV = lambda p: np.stack([(p[:, 0] + 1) / 2, 1 - p[:, 1] / 2], 1)      # joints in the mesh lie on joints in the texture
FLOOR_UV = lambda p: np.stack([(p[:, 0] + 1) / 2, (p[:, 1] + 1) / 2], 1)


def orient(p, d):
    n, a = face_normals(p.v, p.f)
    if ((n @ A(d, float)) * a).sum() < 0:
        p.f = p.f[:, ::-1]
        if p.uv is not None:
            p.uv = p.uv[:, ::-1]
    return p


def quad(a, b, c, d, layer, **kw):
    return Part([a, b, c, d], [(0, 1, 2), (0, 2, 3)], layer, **kw)


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def course(c, extra=0.0):
    """Stones of course c (0 at the floor) as x0, y0, x1, y1, skipped edges, tile rectangle."""
    y0, y1, j = COURSES[c % 4]
    up = 2.0 * (c // 4)
    out = []
    for i, a in enumerate(j):
        b = j[i + 1] if i + 1 < len(j) else j[0] + 2
        t = (a, y0, b, y1)
        if b > 2 + 1e-6:
            out.append((a - 1, y0 + up, 1.0, y1 + up, (1,), t))
            out.append((-1.0, y0 + up, b - 3, y1 + up, (3,), (a - 2, y0, b - 2, y1)))
        else:
            out.append((a - 1, y0 + up, b - 1, y1 + up, (), t))
    return out


INNER = [t for c in range(4) for *_, s, t in course(c) if not s]


def remap(src, rng):
    """Texture coordinates for a stone that borrows another stone's face."""
    x0, y0, x1, y1 = src
    t = INNER[rng.integers(len(INNER))]

    def f(p):
        u = (t[0] + (p[:, 0] - x0) / (x1 - x0) * (t[2] - t[0])) / 2
        v = 1 - (t[1] + (p[:, 1] - y0) / (y1 - y0) * (t[3] - t[1])) / 2
        return np.stack([u, v], 1)
    return f


def courses(rng, cs, chip=0.18, nick=0.35, skip=lambda x0, y0, x1, y1: False, clip=None, depth=0.018, soot=None, proud=0.0):
    out = []
    for c in cs:
        for x0, y0, x1, y1, sk, t in course(c):
            if skip(x0, y0, x1, y1):
                continue
            uv = WALL_UV if sk else remap((x0, y0, x1, y1), rng)
            ol = rect(x0, y0, x1, y1)
            if clip is not None:
                for piece in clip(ol, sk):
                    o2, s2 = piece
                    out.append(panel_stone(o2, proud + (0 if s2 else rng.uniform(-0.4, 1) * depth), -0.03, rng, skip=s2, tilt=0.008, chip=0.05,
                                           nick=0.1, uvmap=uv, soot=soot or 0))
                continue
            out.append(panel_stone(ol, proud + (0 if sk else rng.uniform(-0.6, 1) * depth), -0.03, rng, skip=sk, tilt=0.010, chip=chip, nick=nick,
                                   uvmap=uv, soot=soot or 0))
    return out


def strip(rng, prof, layer='trim', x0=-1.0, x1=1.0, n=5, rough=0.012, facing=(0, 0.5, 1), **kw):
    """A moulding along x. prof: (z, y) from the bottom up. Its ends never move, so pieces meet."""
    xs = np.linspace(x0, x1, n)
    pr = A(prof, float)
    m = len(pr)
    v = []
    for i, x in enumerate(xs):
        w = np.zeros((m, 2))
        if 0 < i < n - 1:
            x += rng.uniform(-0.08, 0.08)
            w[1:-1] = -rng.uniform(0, 1, (m - 2, 1)) * A([rough, rough * 0.6])
            if rng.random() < 0.4:                         # a bite out of the edge
                w[1:-1, 0] -= rng.uniform(0.01, 0.03)
        v += [(x, y + b, z + a) for (z, y), (a, b) in zip(pr, w)]
    f = []
    for i in range(n - 1):
        for j in range(m - 1):
            a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
            f += [(a, b, c), (a, c, d)]
    kw.setdefault('angle', 28)
    kw.setdefault('tint', 0.5)
    return orient(Part(v, f, layer, **kw), facing)


PLINTH = [(0.095, 0.0), (0.095, 0.0), (0.085, 0.43), (0.0, 0.55)]
STRING = [(0.0, 2.92), (0.10, 3.03), (0.105, 3.085), (0.0, 3.17)]
SOOT_HIGH = lambda v: 0.75 * np.clip((v[:, 1] - 2.7) / 1.3, 0, 1) ** 1.3


def plinth(rng):
    out = []
    for x0, y0, x1, y1, sk, t in course(0):
        out.append(panel_stone(rect(x0, 0, x1, 0.43), 0.09 + (0 if sk else rng.uniform(-0.01, 0.008)), 0.065, rng, bevel=0.03, chip=0.15, skip=(*sk, 0),
                               nick=0.3, uvmap=WALL_UV, tilt=0.004))
    out.append(strip(rng, [(0.065, 0.425), (0.088, 0.445), (0.0, 0.56)], n=5))
    return out


def wall_back(top=3.9):
    s = SOOT_HIGH
    return [quad((1, 0, -0.5), (-1, 0, -0.5), (-1, top, -0.5), (1, top, -0.5), 'rough', soot=s, tint=0.5),
            quad((-1, 0, -0.5), (-1, 0, -0.03), (-1, top, -0.03), (-1, top, -0.5), 'rough', soot=s, tint=0.5),
            quad((1, 0, -0.03), (1, 0, -0.5), (1, top, -0.5), (1, top, -0.03), 'rough', soot=s, tint=0.5)]


def wall_top(rng, lost=()):
    """The last course, whole blocks: the skyline is broken, but both ends stand at the same height."""
    out = []
    st = course(7)
    for i, (x0, y0, x1, y1, sk, t) in enumerate(st):
        if i in lost:
            v = [(x0, y0 + 0.02, 0.0), (x1, y0 + 0.02, 0.0), (x1, y0 + 0.05, -0.5), (x0, y0 + 0.04, -0.5), ((x0 + x1) / 2, y0 + 0.16, -0.27)]
            out.append(Part(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'rough', soot=0.7, tint=0.4, angle=20))
            for k in range(2):
                b = stone((rng.uniform(0.16, 0.26), 0.14, rng.uniform(0.15, 0.24)), rng, bevel=0, chips=3, jitter=0.2, drop=('-y',), layer='rough', soot=0.6)
                out.append(b.moved(xf((x0 + (x1 - x0) * (0.3 + 0.45 * k), y0 + 0.13, -0.28 + 0.12 * k), ry=rng.uniform(0, 90), rx=8)))
            continue
        h = (y1 - y0) + (rng.uniform(-0.09, 0.03) if lost or i == 1 else rng.uniform(-0.03, 0.015))
        b = stone((x1 - x0, h, 0.5), rng, bevel=0.035, chips=2, chipsize=0.16, drop=('-y', '-z'), layer='brick', soot=lambda v: 0.55 + 0 * v[:, 0],
                  uvoff=(rng.random(), rng.random()), angle=50)
        b.v[:, 1] += y0 + h / 2
        b.v[:, 0] = np.clip(b.v[:, 0] * 0.998, -(x1 - x0) / 2 + 0.002, (x1 - x0) / 2 - 0.002) + (x0 + x1) / 2
        b.v[:, 2] += -0.25 + rng.uniform(-0.008, 0.012)
        out.append(b)
    return out


def wall_a():
    r = rng_of(11)
    p = Piece('wall_a', tile='wall')
    p.add(plinth(r), courses(r, range(1, 7), soot=SOOT_HIGH), strip(r, STRING, soot=0.45), wall_top(r), wall_back())
    return p


def hole(x0, y0, x1, y1, d, rng):
    """Where a stone is gone: the rubble core behind it."""
    m = 0.02
    xs, ys = np.linspace(x0, x1, 4), np.linspace(y0, y1, 3)
    v, f = [], []
    for y in ys:
        for x in xs:
            e = x in (xs[0], xs[-1]) or y in (ys[0], ys[-1])
            v.append((x, y, -d * (0.75 if e else 1) + rng.uniform(-0.03, 0.035)))
    for j in range(2):
        for i in range(3):
            a = j * 4 + i
            f += [(a, a + 1, a + 5), (a, a + 5, a + 4)]
    o = [Part(v, f, 'rough', angle=25, tint=0.3)]
    b = A([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    for i in range(4):
        q0, q1 = b[i], b[(i + 1) % 4]
        o.append(quad((*q0, -d - m), (*q1, -d - m), (*q1, -0.03), (*q0, -0.03), 'rough', tint=0.4))
        c = A([(x0 + x1) / 2 - (q0[0] + q1[0]) / 2, (y0 + y1) / 2 - (q0[1] + q1[1]) / 2, 0])
        orient(o[-1], c)
    return o


def wall_b():
    r = rng_of(29)
    p = Piece('wall_b', tile='wall')
    gone = {(2, 1), (3, 1), (3, 2)}
    want = []
    for c in range(1, 7):
        for i, (x0, y0, x1, y1, sk, t) in enumerate(course(c)):
            if (c, i) in gone:
                p.add(hole(x0, y0, x1, y1, 0.17 if c == 3 else 0.12, r))
                want.append((x0, y0))
    p.add(plinth(r), courses(r, range(1, 7), chip=0.24, nick=0.3, depth=0.026, soot=SOOT_HIGH, skip=lambda x0, y0, x1, y1: (x0, y0) in want))
    # one of them has slid half out and hangs there
    x0, y0, x1, y1, *_ = course(3)[2]
    p.add(stone((0.40, 0.40, 0.2), r, bevel=0.03, chips=3, chipsize=0.14, drop=('-z',), layer='brick', uvoff=(0.35, 0.2)), m=xf((0.60, y0 + 0.215, 0.0), rz=-5, ry=-9))
    p.add(stone((0.26, 0.13, 0.18), r, bevel=0, chips=3, jitter=0.2, drop=('-y',), layer='rough'), m=xf((-0.05, y0 + 0.07, -0.07), ry=24))
    p.add(strip(r, STRING, soot=0.45, n=5, rough=0.02), wall_top(r, lost=(1,)), wall_back(3.4))
    return p


def wall_c():
    """A buttress strip, stepping back twice."""
    r = rng_of(37)
    p = Piece('wall_c', tile='wall')
    hw = 0.30
    p.add(plinth(r))
    p.add(courses(r, range(1, 7), chip=0.08, nick=0.2, soot=SOOT_HIGH, skip=lambda x0, y0, x1, y1: x0 > -hw - 0.02 and x1 < hw + 0.02))
    p.add(strip(r, STRING, soot=0.45, x1=-0.2, n=3), strip(r, STRING, soot=0.45, x0=0.2, n=3), wall_top(r), wall_back())
    y = 0.0
    for i, (h, d) in enumerate([(0.52, 0.30), (0.50, 0.25), (0.46, 0.25), (0.44, 0.25), (0.42, 0.19), (0.42, 0.19), (0.40, 0.19)]):
        w = (hw + 0.05 if i == 0 else hw - (0.03 if i > 3 else 0)) * 2 + r.uniform(-0.02, 0.02)
        if i in (1, 4):                                      # reaches down behind the shoulder below
            y, h = y - 0.13, h + 0.13
        b = stone((w, h, d + 0.1), r, bevel=0.03, chips=1 if i in (3,) else 0, chipsize=0.12, drop=('-y', '-z') if i in (0, 3, 6) else ('-y', '-z', '+y'),
                  layer='brick', uvoff=(r.random(), r.random()), soot=0.12 * i if i > 3 else 0)
        top = b.v[:, 1] > h / 2 - 0.045
        if i in (0, 3, 6):                                   # weathered shoulder
            m = top & (b.v[:, 2] > 0)
            b.v[m, 1] -= 0.10 if i != 6 else 0.17
        p.add(b, m=xf((r.uniform(-0.006, 0.006), y + h / 2, d / 2 - 0.05)))
        y += h
    return p


def rubble_stones(rng, spots, layer='rough', soot=0.0):
    out = []
    for x, y, z, s in spots:
        b = stone((s * rng.uniform(0.8, 1.3), s * rng.uniform(0.5, 0.8), s * rng.uniform(0.7, 1.1)), rng, bevel=0, chips=3, chipsize=0.6, jitter=0.22,
                  drop=('-y',), layer=layer, soot=soot, uvoff=(rng.random(), rng.random()), angle=20)
        out.append(b.moved(xf((x, y, z), ry=rng.uniform(0, 360), rx=rng.uniform(-14, 14), rz=rng.uniform(-14, 14))))
    return out


def wall_low():
    """Seen from behind and from above as often as from the front, so it is whole blocks through and through."""
    r = rng_of(53)
    p = Piece('wall_low', tile='wall')
    for x0, x1 in ((-1, -0.34), (-0.34, 0.38), (0.38, 1)):
        b = stone((x1 - x0, 0.46, 0.60), r, bevel=0.035, chips=0, drop=('-y',), layer='brick', uvoff=(r.random(), 0))
        b.v[:, 0] = np.clip(b.v[:, 0], -(x1 - x0) / 2 + 0.001, (x1 - x0) / 2 - 0.001)
        p.add(b, m=xf(((x0 + x1) / 2, 0.23, -0.22)))
    for x0, x1, h, c, dz in ((-1, -0.62, 0.40, 2, 0), (-0.62, 0.02, 0.44, 2, 0.01), (0.02, 0.30, 0.20, 3, -0.02), (0.30, 1, 0.38, 2, 0)):
        b = stone((x1 - x0, h, 0.5), r, bevel=0.032, chips=c, chipsize=0.24, jitter=0.02, drop=('-y',), layer='brick', uvoff=(r.random(), r.random()))
        b.v[:, 0] = np.clip(b.v[:, 0], -(x1 - x0) / 2, (x1 - x0) / 2)
        p.add(b, m=xf(((x0 + x1) / 2, 0.46 + h / 2, -0.25 + dz)))
    p.add(rubble_stones(r, [(0.17, 0.70, -0.2, 0.17), (0.60, 0.87, -0.32, 0.15)]))
    return p


def arch_clip(w, spring, radius, y_sill, x0=0.0):
    """Cuts course stones round an arched opening: straight jambs, slanted cuts above the springing."""
    def f(ol, sk):
        (a, y0), (b, _), (_, y1), _ = ol
        if y1 <= y_sill + 1e-6:
            return [(ol, sk)]
        y0 = max(y0, y_sill)
        lo, hi = arch_x(w, spring, radius, y0), arch_x(w, spring, radius, y1)
        if y1 - y0 < 0.06:
            return []
        if b <= x0 - lo + 1e-6 or a >= x0 + lo - 1e-6:
            return [(rect(a, y0, b, y1), sk)]
        out = []
        if a < x0 - lo - 0.05:
            out.append(([(a, y0), (x0 - lo, y0), (min(b, x0 - hi), y1), (a, y1)], tuple(s for s in sk if s == 3)))
        if b > x0 + lo + 0.05:
            out.append(([(x0 + lo, y0), (b, y0), (b, y1), (max(a, x0 + hi), y1)], tuple(s for s in sk if s == 1)))
        if hi <= 0 and not out:
            return []
        return out
    return f


def wall_arch():
    r = rng_of(61)
    p = Piece('wall_arch', tile='wall')
    w, spring, rad, sill = 0.50, 1.75, 1.05, 0.62
    # the order of mouldings: hood, hollow, roll, then the deep reveal
    path2 = [(-w, sill)] + pointed(w, spring, rad, 5) + [(w, sill)]
    p.add(plinth(r))
    p.add(courses(r, range(1, 7), soot=SOOT_HIGH, chip=0, nick=0, clip=arch_clip(w + 0.21, spring, rad + 0.21, sill - 0.02)))
    sec = [(0.24, -0.03), (0.24, 0.07), (0.17, 0.09), (0.13, 0.03), (0.08, 0.05), (0.02, -0.05), (0.0, -0.10), (0.0, -0.42)]
    p.add(arch_mould(path2, sec, soot=SOOT_HIGH))
    # back of the niche, plain and dark, its stones a size smaller
    ys = [sill, 1.05, 1.45, 1.85, 2.20, 2.62]
    for i in range(5):
        lo, hi = arch_x(w, spring, rad, ys[i]), arch_x(w, spring, rad, ys[i + 1])
        cut = r.uniform(-0.15, 0.15)
        ols = [[(-lo, ys[i]), (cut, ys[i]), (cut, ys[i + 1]), (-hi, ys[i + 1])], [(cut, ys[i]), (lo, ys[i]), (hi, ys[i + 1]), (cut, ys[i + 1])]]
        if hi < 0.2:
            ols = [[(-lo, ys[i]), (lo, ys[i]), (0.03, ys[i + 1]), (-0.03, ys[i + 1])]]
        for ol in ols:
            p.add(panel_stone(ol, -0.40, -0.425, r, bevel=0.02, uvmap=remap((min(q[0] for q in ol), ys[i], max(q[0] for q in ol), ys[i + 1]), r), nick=0))
    # sill slab, worn in the middle
    s = stone((1.36, 0.13, 0.58), r, bevel=0.03, chips=2, chipsize=0.10, drop=('-z',), layer='trim')
    p.add(s, m=xf((0, sill - 0.055, -0.13)))
    # cusped tracery head: two leaves and a point, standing in the reveal
    for sx in (-1, 1):
        pts = []
        for t in np.linspace(0, 1, 5):
            a = -0.4 + t * 2.6
            pts.append((sx * (0.27 + 0.20 * math.cos(a)), 1.83 + 0.20 * math.sin(a), -0.14))
        p.add(tube(pts, [0.02, 0.036, 0.036, 0.036, 0.02], 4, 'trim', caps=False))
    p.add(tube([(-0.09, 2.02, -0.14), (-0.13, 2.20, -0.14), (0, 2.42, -0.14), (0.13, 2.20, -0.14), (0.09, 2.02, -0.14)], [0.03, 0.036, 0.034, 0.036, 0.03], 4, 'trim', caps=False))
    # the name tablet, scraped
    p.add(stone((0.74, 0.0001 + 0.09, 0.05), r, bevel=0.012, chips=1, chipsize=0.05, drop=('-z',), layer='rough'), m=xf((0, 0.50, 0.06), rx=0))
    p.add(strip(r, STRING, soot=0.45), wall_top(r), wall_back())
    return p


def arch_mould(path2, sec, soot=0.0, layer='trim', z=0.0, **kw):
    """Sweeps a section along an arch. sec: (out from the opening, z), from the wall face inwards."""
    n = len(path2)
    P = A([(x, y) for x, y in path2])
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    apex = int(np.argmax(P[:, 1]))
    nor = np.stack([-t[:, 1], t[:, 0]], 1)            # left of the path = outside, going up the left side
    nor[apex] = (0, 1)
    k = np.ones(n)
    k[apex] = 1 / max(0.45, abs(float((lambda d: d[0] / np.linalg.norm(d))(P[apex] - P[apex - 1]))))
    v, uv = [], []
    ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    sw = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A(sec, float), axis=0), axis=1))])
    for i in range(n):
        for j, (a, b) in enumerate(sec):
            q = P[i] + nor[i] * a * k[i]
            v.append((q[0], q[1], z + b))
            uv.append((sw[j] / 2, -ln[i] / 2))          # the grain follows the arch
    m = len(sec)
    f = []
    for i in range(n - 1):
        for j in range(m - 1):
            a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
            f += [(a, b, c), (a, c, d)]
    f = A(f)
    kw.setdefault('angle', 38)
    p = Part(v, f, layer, soot=soot, tint=0.55, uv=A(uv)[f], **kw)
    # outside is towards the opening for the reveal and towards +z for the face
    fn, fa = face_normals(p.v, p.f)
    c = p.v[p.f].mean(1)
    mid = A([0, P[0][1] + 0.6, z + sec[0][1] + 0.6])
    if (((mid - c) * fn).sum(1) * fa).sum() < 0:
        p.f = p.f[:, ::-1]
        p.uv = p.uv[:, ::-1]
    return p


def corner_pier(name, tall):
    r = rng_of(71 if tall else 73)
    p = Piece(name)
    p.add(stone((0.86, 0.46, 0.86), r, bevel=0.05, chips=1, drop=('-y',), layer='trim'), m=xf((0, 0.23, 0)))
    if tall:
        y = 0.46
        hs = [0.60, 0.56, 0.62, 0.55, 0.62, 0.54]
        for i, h in enumerate(hs):
            b = stone((0.70 + r.uniform(-0.012, 0.012), h, 0.70 + r.uniform(-0.012, 0.012)), r, bevel=0.045, chips=(1, 2, 0, 1, 2, 0)[i], chipsize=0.13,
                      drop=('-y', '+y'), layer='trim', uvoff=(r.random(), r.random()), soot=SOOT_HIGH if i < 4 else 0.1 * i)
            p.add(b, m=xf((r.uniform(-0.01, 0.01), y + h / 2, r.uniform(-0.01, 0.01)), ry=r.uniform(-0.8, 0.8)))
            y += h
        p.add(stone((0.90, 0.17, 0.90), r, bevel=0.05, chips=1, drop=(), layer='trim', soot=0.5), m=xf((0, y + 0.085, 0)))
        cap = lathe([(0.56, y + 0.17), (0.40, y + 0.30), (0.10, y + 0.60), (0.0, y + 0.62)], 4, 'trim', start=45, angle=20, soot=0.6)
        p.add(cap)
    else:
        p.add(stone((0.70, 0.40, 0.70), r, bevel=0.045, chips=4, chipsize=0.26, drop=('-y',), layer='trim', uvoff=(0.3, 0.6)), m=xf((0, 0.46 + 0.2, 0), ry=2))
        p.add(rubble_stones(r, [(0.10, 0.86, 0.12, 0.17)]))
    return p


# clustered pillar -----------------------------------------------------------------------------------

def cluster(k=3):
    """Plan of a clustered pillar: four big shafts on the axes and four small ones between. Points and normals."""
    pts, nor = [], []
    for i in range(8):
        a = i * PI / 4
        big = i % 2 == 0
        c, rr = (0.255, 0.175) if big else (0.315, 0.092)
        sp = 1.18 if big else 1.0
        for t in np.linspace(-sp, sp, k):
            b = a + t
            pts.append((math.sin(a) * c + math.sin(b) * rr, math.cos(a) * c + math.cos(b) * rr))
            nor.append((math.sin(b), math.cos(b)))
    return A(pts), A(nor)


def rings(plan, nor, prof, layer='trim', **kw):
    """Stacks a plan at (scale, y); normals stay round whatever the count of points."""
    n = len(plan)
    pr = A(prof, float)
    v, nn = [], []
    for i, (s, y) in enumerate(pr):
        v.append(np.stack([plan[:, 0] * s, np.full(n, y), plan[:, 1] * s], 1))
        a, b = pr[max(0, i - 1)], pr[min(len(pr) - 1, i + 1)]
        sl = -(b[0] - a[0]) * 0.42 / max(b[1] - a[1], 1e-4)
        q = np.stack([nor[:, 0], np.full(n, sl), nor[:, 1]], 1)
        nn.append(q / np.linalg.norm(q, axis=1, keepdims=True))
    f = []
    for i in range(len(pr) - 1):
        for j in range(n):
            k = (j + 1) % n
            f += [(i * n + j, i * n + k, (i + 1) * n + k), (i * n + j, (i + 1) * n + k, (i + 1) * n + j)]
    p = Part(np.concatenate(v), f, layer, n=np.concatenate(nn), **kw)
    fn, _ = face_normals(p.v, p.f)
    if (fn * p.n[p.f[:, 0]]).sum() < 0:
        p.f = p.f[:, ::-1]
    return p


def octagon(r, y0, y1, bevel=0.04, layer='trim', top=True, **kw):
    pr = [(r, y0), (r, y1 - bevel), (r - bevel, y1)] + ([(0, y1)] if top else [])
    return lathe(pr, 8, layer, start=22.5, angle=25, **kw)


def drums(r, plan, nor, ys, soot=None):
    out = []
    for i in range(len(ys) - 1):
        a, b = ys[i], ys[i + 1]
        d = rings(plan, nor, [(0.965, a), (1.0, a + 0.025), (1.0, b - 0.025), (0.965, b)], uvoff=(r.random(), r.random()), soot=soot or 0)
        out.append(d.moved(xf((r.uniform(-0.007, 0.007), 0, r.uniform(-0.007, 0.007)))))
    return out


def pillar_base(r):
    plan, nor = cluster()
    return [octagon(0.62, 0, 0.20, 0.03, tint=0.3), octagon(0.55, 0.20, 0.42, 0.05, tint=0.6),
            rings(plan, nor, [(1.24, 0.42), (1.24, 0.48), (1.0, 0.66)], tint=0.5)]


def pillar():
    r = rng_of(83)
    p = Piece('pillar')
    plan, nor = cluster()
    p.add(pillar_base(r))
    p.add(drums(r, plan, nor, [0.64, 1.52, 2.36, 3.16, 3.95], SOOT_HIGH))
    p.add(rings(plan, nor, [(1.0, 3.95), (1.10, 4.02), (1.03, 4.07), (1.12, 4.20), (1.38, 4.38)], soot=0.5, tint=0.6))
    p.add(octagon(0.68, 4.38, 4.58, 0.045, soot=0.55, tint=0.4))
    # what is left of the vault: the springing block and four ribs leaning out, broken off at different heights
    p.add(stone((0.52, 0.30, 0.52), r, bevel=0.03, chips=2, chipsize=0.22, drop=('-y',), layer='rough', soot=0.6), m=xf((0, 4.71, 0), ry=45))
    for i, h in enumerate((0.44, 0.26, 0.38, 0.30)):
        b = stone((0.17, h, 0.22), r, bevel=0.025, chips=1 if i else 0, chipsize=0.16, drop=('-y',), layer='trim', soot=0.6)
        b.v[:, 2] += (b.v[:, 1] + h / 2) ** 2 * 0.55
        p.add(b, m=xf((0, 4.56 + h / 2, 0), ry=90 * i) @ xf((0, 0, 0.36)))
    return p


def pillar_broken():
    r = rng_of(89)
    p = Piece('pillar_broken')
    plan, nor = cluster()
    p.add(pillar_base(r))
    p.add(drums(r, plan, nor, [0.64, 1.45], None))
    d = rings(plan, nor, [(0.965, 1.45), (1.0, 1.475), (1.0, 2.0), (0.9, 2.15)], uvoff=(0.4, 0.1))
    top = d.v[:, 1] > 1.9                                       # sheared off along a slant
    cut = 2.02 + 0.55 * d.v[:, 0] - 0.35 * d.v[:, 2] + r.uniform(-0.07, 0.07, len(d.v))
    d.v[top, 1] = cut[top] + (d.v[top, 1] - 2.0) * 0.5
    p.add(d)
    n = len(plan)
    ring = d.v[3 * n:4 * n]
    v = np.concatenate([ring, ring * (0.55, 1, 0.55) + (0, 0.10, 0) + r.uniform(-0.04, 0.04, (n, 3)), [ring.mean(0) + (0.02, 0.02, 0)]])
    keep = list(range(0, n, 2))
    f = []
    for j in range(n):
        k = (j + 1) % n
        f += [(j, k, n + k), (j, n + k, n + j), (n + j, n + k, 2 * n)]
    p.add(orient(Part(v, f, 'rough', angle=22, tint=0.7), (0, 1, 0)))
    # the piece that came down
    fall = rings(plan, nor, [(0.72, -0.62), (0.98, -0.55), (1.0, 0.34), (0.8, 0.46)], uvoff=(0.7, 0.5))
    fall.v[:, 1] += np.where(fall.v[:, 1] > 0.2, r.uniform(-0.08, 0.05, len(fall.v)), 0)
    capd = [orient(Part(np.concatenate([fall.v[s:s + n], [[0, y, 0]]]), [(j, (j + 1) % n, n) for j in range(n)], 'rough', angle=25), (0, sg, 0))
            for s, y, sg in ((0, -0.64, -1), (3 * n, 0.43, 1))]
    p.add(fall, capd, m=xf((0.95, 0.37, 0.30), ry=-24) @ xf(rx=84))
    p.add(rubble_stones(r, [(0.55, 0.06, 0.85, 0.26), (0.98, 0.05, -0.18, 0.22), (0.30, 0.04, 1.02, 0.16)]))
    return p


# doorway ------------------------------------------------------------------------------------------------

AW, ASPR, ARAD = 1.62, 1.75, 2.20         # half-width, springing, radius: the point stands at 3.87 m


def arch():
    r = rng_of(97)
    p = Piece('arch')
    path = [(-AW, 0.0), (-AW, 0.95)] + pointed(AW, ASPR, ARAD, 6) + [(AW, 0.95), (AW, 0.0)]
    half = [(0.44, 0.50), (0.44, 0.60), (0.35, 0.62), (0.30, 0.53), (0.22, 0.54), (0.14, 0.38), (0.07, 0.40), (0.0, 0.33), (0.0, 0.0)]
    dark = lambda v: 0.6 * np.clip((v[:, 1] - 2.6) / 1.6, 0, 1)
    p.add(arch_mould(path, half, soot=dark))
    p.add(arch_mould(path, half, soot=dark).moved(np.diag([1.0, 1, -1, 1])))
    # spandrels up to a level course
    TOP = 4.34
    hood = [(-2.05, ASPR)] + pointed(AW + 0.42, ASPR, ARAD + 0.42, 6) + [(2.05, ASPR)]
    for sg in (1, -1):
        v, uv = [], []
        for x, y in hood:
            for yy in (y, TOP + 0.01):
                v.append((x, yy, 0.50 * sg))
                uv.append(((x * sg + 1) / 2, 1 - yy / 2))
        f = []
        for i in range(len(hood) - 1):
            a = i * 2
            f += [(a, a + 2, a + 3), (a, a + 3, a + 1)]
        q = Part(v, f, 'brick', uv=A(uv)[A(f)], soot=dark, tint=0.45)
        p.add(orient(q, (0, 0, sg)))
    # the broken course on top, and over the point a stone carved as a snuffer
    x = -2.02
    for i, (w, h) in enumerate(((0.62, 0.30), (0.80, 0.42), (0.36, 0.20), (0.50, 0.58), (0.72, 0.36), (0.40, 0.44), (0.64, 0.28))):
        s = stone((w, h, 1.10), r, bevel=0.04, chips=2 if i != 3 else 0, chipsize=0.22, drop=('-y',), layer='brick', soot=0.5, uvoff=(r.random(), r.random()))
        p.add(s, m=xf((x + w / 2, TOP + h / 2, r.uniform(-0.02, 0.02))))
        x += w
    p.add(lathe([(0.21, TOP + 0.57), (0.24, TOP + 0.64), (0.06, TOP + 0.98), (0.09, TOP + 1.03), (0.0, TOP + 1.16)], 6, 'trim', soot=0.45, angle=30), m=xf((0.01, 0, 0)))
    # piers either side, over the ends of the walls
    for sx in (-1, 1):
        y = 0
        for i, h in enumerate((0.50, 1.20, 1.30, 1.42)):
            w = 0.62 if i == 0 else 0.50
            s = stone((w, h, 1.36 if i == 0 else 1.22), r, bevel=0.045, chips=1 if i else 0, chipsize=0.14, drop=('-y', '+y') if i < 3 else ('-y',), layer='trim',
                      uvoff=(r.random(), r.random()), soot=dark)
            p.add(s, m=xf((sx * 2.27, y + h / 2, 0)))
            y += h
        p.add(lathe([(0.40, y - 0.02), (0.30, y + 0.10), (0.05, y + 0.62), (0, y + 0.66)], 4, 'trim', start=45, angle=20, soot=0.55, squash=(0.85, 1.5)))
    return p


def gate():
    r = rng_of(101)
    p = Piece('gate', ao_reach=0.4)
    c = ARAD - AW

    def crown(x):
        return ASPR + math.sqrt(max(0, ARAD ** 2 - (abs(x) + c) ** 2))
    for i in range(13):
        x = -1.5 + i * 0.25
        big = i % 3 == 0
        t = crown(x) - 0.02
        rr = 0.040 if big else 0.030
        p.add(tube([(x, 0.05, 0), (x, t, 0)], rr, 4, 'iron', caps=False, soot=0.15, uvoff=(r.random(), 0)))
        if not big:                                  # a spike below the lowest band
            p.add(lathe([(0.055, 0.20), (0.0, 0.0)], 4, 'iron').moved(xf((x, 0, 0))))
    for y, h in ((0.30, 0.10), (1.22, 0.09), (ASPR + 0.05, 0.11), (2.75, 0.08)):
        w = arch_x(AW, ASPR, ARAD, y) - 0.01
        p.add(stone((2 * w, h, 0.10), r, bevel=0.014, chips=0, drop=('-x', '+x'), layer='iron', tint=0.5), m=xf((0, y, 0)))
    rim = pointed(AW - 0.03, ASPR, ARAD - 0.03, 5)
    p.add(tube([(x, y, 0) for x, y in rim], 0.055, 4, 'iron', caps=False))
    # the abbey's sign: a snuffer over a flame, in a ring
    a = np.arange(12) * PI / 6
    p.add(tube([(0.42 * math.cos(t), 2.02 + 0.42 * math.sin(t), 0.02) for t in a], 0.045, 4, 'iron', closed=True, up=(0, 0, 1)))
    p.add(lathe([(0.20, 1.92), (0.21, 1.98), (0.03, 2.30), (0.0, 2.32)], 8, 'iron', squash=(1, 0.45)).moved(xf((0, 0, 0.03))))
    return p


def stairs():
    """Climbs towards -z: the first riser stands at z = 2, the top tread meets z = -2 at 1.36 m."""
    r = rng_of(103)
    p = Piece('stairs')
    n, rise, tread = 8, 0.17, 0.5
    for i in range(n):
        z1 = 2 - i * tread
        cuts = [-2, r.uniform(-0.75, -0.45), r.uniform(0.45, 0.8), 2] if i % 3 == 0 else [-2, r.uniform(-0.3, 0.4), 2]
        for a, b in zip(cuts, cuts[1:]):
            s = stone((b - a, rise + 0.03, tread + 0.05), r, bevel=0.03, chips=0, drop=('-y', '-z'), layer='trim', uvoff=(r.random(), r.random()))
            q = s.moved(xf(((a + b) / 2, i * rise + (rise - 0.03) / 2, z1 - tread / 2)))
            m = q.v[:, 1] > i * rise + 0.09                 # hollowed by feet
            q.v[m, 1] -= 0.028 * np.exp(-(q.v[m, 0] / 0.9) ** 2) + r.uniform(0, 0.006)
            p.add(q)
    return p


# floors ---------------------------------------------------------------------------------------------------

def floor_slabs(r, rects, chip=0.2, layer='slab', depth=0.010, **kw):
    out = []
    for x0, z0, x1, z1 in rects:
        out.append(panel_stone(rect(x0 - 1, z0 - 1, x1 - 1, z1 - 1), r.uniform(-1, 0.4) * depth, -0.035, r, bevel=0.024, chip=chip, nick=0.04, tilt=0.005, bulge=-0.004,
                               uvmap=FLOOR_UV, plane='xz', layer=layer, **kw))
    return out


def floor_a():
    p = Piece('floor_a', ground=False, tile='floor', ao_reach=0.35, ao_power=0.6)
    return p.add(floor_slabs(rng_of(201), SLABS, chip=0.0))


def floor_b():
    p = Piece('floor_b', ground=False, tile='floor', ao_reach=0.35, ao_power=0.6)
    return p.add(floor_slabs(rng_of(207), SLABS, chip=0.06, depth=0.016), m=xf(ry=90))


def floor_c():
    """A ledger stone over a grave, its name scraped off, with common slabs round it."""
    r = rng_of(211)
    p = Piece('floor_c', ground=False, tile='floor', ao_reach=0.35, ao_power=0.6)
    side = [(0.0, 0.0, 0.48, 0.65), (0.0, 0.65, 0.48, 1.30), (0.0, 1.30, 0.48, 2.0), (1.52, 0.0, 2.0, 0.55), (1.52, 0.55, 2.0, 1.15), (1.52, 1.15, 2.0, 2.0)]
    p.add(floor_slabs(r, side, chip=0.0))
    p.add(panel_stone(rect(-0.52, -1, 0.52, 1), 0.012, -0.035, r, bevel=0.03, chip=0.3, nick=0.0, uvmap=FLOOR_UV, plane='xz', layer='trim', bulge=-0.006, uvoff=(0.13, 0.37), tint=0.35))
    # sunk border, and the patch where the name was
    o, i = 0.40, 0.36
    zo, zi = 0.86, 0.82
    v = [(-o, 0.0125, -zo), (o, 0.0125, -zo), (o, 0.0125, zo), (-o, 0.0125, zo), (-i, 0.0125, -zi), (i, 0.0125, -zi), (i, 0.0125, zi), (-i, 0.0125, zi)]
    f = []
    for a in range(4):
        b = (a + 1) % 4
        f += [(a, 4 + b, b), (a, 4 + a, 4 + b)]
    p.add(orient(Part(v, f, 'rough', soot=0.8, tint=0.2), (0, 1, 0)))
    pts = [(-0.27, -0.42), (0.02, -0.50), (0.28, -0.40), (0.30, -0.02), (0.05, 0.05), (-0.29, -0.03)]
    v = [(x, 0.0135, z) for x, z in pts] + [(0, 0.0135, -0.22)]
    p.add(orient(Part(v, [(k, (k + 1) % 6, 6) for k in range(6)], 'trim', tint=1.0, uvoff=(0.66, 0.61), soot=lambda v: 0.55 * (np.hypot(v[:, 0], v[:, 2] + 0.22) > 0.1)), (0, 1, 0)))
    return p


def floor_grate():
    r = rng_of(223)
    p = Piece('floor_grate', ground=False, tile='floor', ao_reach=0.8)
    h = 0.68
    ring = [(0, 0, 1.32, 1 - h), (1.32, 0, 2, 1 - h), (1 + h, 1 - h, 2, 1.25), (1 + h, 1.25, 2, 2), (0.70, 1 + h, 1 + h, 2), (0, 1 + h, 0.70, 2), (0, 1 - h, 1 - h, 0.95), (0, 0.95, 1 - h, 1 + h)]
    p.add(floor_slabs(r, ring, chip=0.0))
    d = -1.3
    s = lambda v: np.clip(-v[:, 1] * 1.1, 0, 1)
    k = 0.62
    for a in range(4):
        q = quad((-h, -0.03, -h), (h, -0.03, -h), (k, d, -k), (-k, d, -k), 'brick', soot=s, tint=0.4)
        p.add(orient(q, (0, 0, 1)), m=xf(ry=90 * a))
    p.add(orient(quad((-k, d, -k), (k, d, -k), (k, d, k), (-k, d, k), 'rough', soot=1.0, tint=0), (0, 1, 0)))
    for a in range(4):                                     # iron frame
        q = quad((-h, 0.006, -h), (h, 0.006, -h), (h - 0.07, 0.006, -h + 0.07), (-h + 0.07, 0.006, -h + 0.07), 'iron', tint=0.5)
        w = quad((-h + 0.07, 0.006, -h + 0.07), (h - 0.07, 0.006, -h + 0.07), (h - 0.07, -0.05, -h + 0.07), (-h + 0.07, -0.05, -h + 0.07), 'iron', tint=0.5)
        p.add(orient(q, (0, 1, 0)), orient(w, (0, 0, 1)), m=xf(ry=90 * a))

    def bar(l, w, y):
        v = [(-l, y - 0.045, -w), (-l, y, -w * 0.7), (-l, y, w * 0.7), (-l, y - 0.045, w)]
        v += [(-x, b, c) for x, b, c in v]
        return orient(Part(v, [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6)], 'iron', angle=20), (0, 1, 0))
    for i in range(6):
        p.add(bar(h - 0.05, 0.032, 0.0), m=xf((0, 0, -0.44 + i * 0.176)))
    for i in range(2):
        p.add(bar(h - 0.05, 0.045, 0.012), m=xf((-0.22 + i * 0.44, 0, 0), ry=90))
    return p


STONE = [floor_a, floor_b, floor_c, floor_grate, wall_a, wall_b, wall_c, wall_low, wall_arch,
         lambda: corner_pier('corner', True), lambda: corner_pier('corner_low', False), pillar, pillar_broken, arch, gate, stairs]
