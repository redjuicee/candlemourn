"""The abbey's walls, piers and pillars, and what its people made of timber, on the pictures of masonry.py.

What used to be modelled stone by stone is painted now, from one relief: the picture has every joint and chip, and the model has the same relief
in as few triangles as show it (`relief`), so that what is gone from a wall is really a hole. A box of timber has no bevel: the worn edge is in its
picture (`board`). That is how these pieces look finer than the old ones with half the triangles, or fewer."""
import math

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import Delaunay

import masonry
from kit_props import candle, glow, wick
from kit_stone import AW, ARAD, ASPR, arch_x, cluster, orient, pointed, quad
from masonry import CARVED, HEAD, TIMBER, courses
from mesh import A, PI, Field, Part, Piece, face_normals, lathe, panel_stone, rng_of, stone, tube, xf

ground = lambda v: v[:, 1] < 0.004
N = masonry.N
_h = {}


def field(name):
    if name not in _h:
        _h[name] = gaussian_filter(masonry.heights(name), 3, mode='wrap')
    return _h[name]


def sample(name, u, v):
    """Relief in metres at texture coordinates."""
    return map_coordinates(field(name), [np.asarray(v) * N - 0.5, np.asarray(u) * N - 0.5], order=1, mode='grid-wrap')


# ---- a face of wall ---------------------------------------------------------------------------------------------------

def terra(x0, x1, y0, y1, height, want, fixed, inside=lambda x, y: np.ones(len(x), bool), step=0.025):
    """Few triangles for a relief over a rectangle: corners go where they are missed most. fixed: corners that must be there."""
    gx, gy = np.arange(x0, x1 + 1e-6, step), np.arange(y0, y1 + 1e-6, step)
    X, Y = np.meshgrid(gx, gy)
    G = np.stack([X.ravel(), Y.ravel()], 1)
    G = G[inside(G[:, 0], G[:, 1])]
    H = height(G[:, 0], G[:, 1])
    P = np.unique(np.round(A(fixed, float), 5), axis=0)
    while len(P) < want:
        t = Delaunay(P)
        s = t.find_simplex(G)
        ok = s >= 0
        T = t.transform[s[ok]]
        b = np.einsum('ijk,ik->ij', T[:, :2], G[ok] - T[:, 2])
        w = np.concatenate([b, 1 - b.sum(1, keepdims=True)], 1)
        z = (height(P[:, 0], P[:, 1])[t.simplices[s[ok]]] * w).sum(1)
        e = np.abs(z - H[ok])
        g = G[ok]
        add = []
        for i in np.argsort(-e)[:400]:
            if all(np.hypot(*(g[i] - q)) > 0.10 for q in add) and np.hypot(*(P - g[i]).T).min() > 0.030:
                add.append(g[i])
            if len(add) >= max(4, (want - len(P)) // 3):
                break
        if not add or e.max() < 0.004:
            break
        P = np.concatenate([P, A(add)])
    t = Delaunay(P)
    f = t.simplices
    c = P[f].mean(1)
    d1, d2 = P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]
    a = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
    f = f[inside(c[:, 0], c[:, 1]) & (a > 1e-6)]
    return P, f


def proud(y):
    """How far the foot of a wall stands out: the lowest course is a plinth with a slope on it. As face_of in kit_props."""
    return 0.070 * np.clip((0.55 - np.asarray(y, float)) / 0.12, 0, 1)


def face(foot='wall_foot', head='wall_head', top=lambda x: np.full(len(x), 4.0), edge=(), hole=None, rim=(), want=(105, 95), soot=None, tint=0.5, z=0.0, plinth=True, x0=-1.0, x1=1.0, deep=1.0):
    """The front of a length of wall, y up from 0. top(x): where it is broken off; edge: corners along that line; hole(x, y): true where it is open."""
    out = []
    ends = np.array([0.0, 0.10, 0.41, 0.42, 0.55, 0.9, 1.3, 1.7, 2.0])
    for k, (name, a, b) in enumerate(((foot, 0.0, 2.0), (head, 2.0, 4.0))):
        t = top(np.linspace(x0, x1, 81))
        if t.max() <= a + 0.02:
            continue
        lay = lambda x, y, name=name, a=a: deep * sample(name, (x + 1) / 2, 1 - (y - a) / 2)
        off = lambda y, k=k: proud(y) if plinth and k == 0 else np.zeros(len(y))
        zz = lambda x, y, lay=lay, off=off: lay(x, y) + off(y)
        hi = min(b, float(t.max()))
        ins = lambda x, y: (y <= top(x) + 1e-6) & (True if hole is None else ~hole(x, y))
        fx = [(x, y) for x in (x0, x1) for y in (ends if k == 0 else a + ends[[0, 3, 5, 6, 7, 8]]) if y <= top(A([x]))[0]]
        fx += [(x, a) for x in np.linspace(x0, x1, 6) if a <= top(A([x]))[0]] + [(x, y) for x, y in edge if a <= y <= b] + [(x, y) for x, y in rim if a <= y <= b]
        fx += [(x, b) for x in np.linspace(x0, x1, 6) if b <= top(A([x]))[0]]
        if k == 0 and plinth:
            fx += [(x, y) for x in np.linspace(x0, x1, 6) for y in (0.0, 0.43, 0.55)]
        P, f = terra(x0, x1, a, hi, zz, want[k], fx, ins)
        v = np.stack([P[:, 0], P[:, 1], z + zz(P[:, 0], P[:, 1])], 1)
        n = np.zeros((len(P), 3))
        n[:, 2] = 1
        if plinth and k == 0:
            m = (P[:, 1] > 0.42) & (P[:, 1] < 0.552)
            n[m] = (0, 0.42, 0.90)
        uv = np.stack([(P[:, 0] + 1) / 2, 1 - (P[:, 1] - a) / 2], 1)
        p = Part(v, f, name, uv=uv[f], n=n, wear=0, tint=tint, soot=soot or 0)
        out.append(orient(p, (0, 0, 1)))
    return out


def standing(seed, gone, heads=HEAD, common=700, var=710, base=2.0):
    """Which stones of the upper half still stand. Returns the line of its top as a function of x, and the corners along it. gone(x, y): how likely a stone is missing."""
    r = rng_of(seed)
    rects = sorted(courses(heads, common, var), key=lambda q: -q[0][3])          # from the bottom up
    xs = np.linspace(-1, 1, 401)
    top = np.full(401, base)
    for (a, y0, b, y1), s in rects:
        lo, hi = base + 2 - y1, base + 2 - y0
        for o in (-1, 1) if a < 0 else (-1,):                                    # the one over the edge is on both ends
            m = (xs > a + o + 1e-6) & (xs < b + o - 1e-6)
            if not m.any():
                continue
            if top[m].min() < lo - 1e-6:
                continue
            seam = a < 0
            if (hi <= 3.60) if seam else r.random() >= gone((a + b) / 2 + o, (lo + hi) / 2):
                top[m] = hi
    top = np.maximum(top, base)
    # joints are thin gaps in that line
    g = gaussian_filter(top, 1.2)
    top = np.where(np.abs(np.gradient(top)) > 0, np.minimum(top, g), top)
    r2 = rng_of(seed + 1)
    wob = gaussian_filter(r2.standard_normal(401), 9) * 0.10
    wob *= np.clip((1 - np.abs(xs)) / 0.15, 0, 1)
    line = np.maximum(top - 0.012 + np.minimum(wob, 0.015), base - 0.05)
    return line_of(xs, line)


def line_of(xs, line):
    f = lambda x: np.interp(np.asarray(x, float), xs, line)
    pts, last = [(xs[0], line[0])], 0
    for i in range(1, len(xs) - 1):                                              # few corners: where the line turns
        a, b = xs[last], xs[i + 1]
        d = np.abs(line[last:i + 2] - np.interp(xs[last:i + 2], [a, b], [line[last], line[i + 1]]))
        if d.max() > 0.020:
            pts.append((xs[i], line[i]))
            last = i
    return f, pts + [(xs[-1], line[-1])]


def crown(top, seed, z0=-0.02, z1=-0.50, want=60, back=None, soot=0.3, swell=0.05, sink=0.055, layer='core'):
    """What a broken wall shows from above: rubble in lime, highest in the middle, that slopes into the gaps of its faces."""
    r = rng_of(seed)
    xs = np.linspace(-1, 1, 201)
    front = gaussian_filter(np.pad(top(xs), 30, mode='edge'), 9)[30:-30]
    behind = front if back is None else gaussian_filter(np.pad(back(xs), 30, mode='edge'), 9)[30:-30]
    ph = r.uniform(0, 6, 4)

    def h(x, z):
        t = (z - z0) / (z1 - z0)
        fr, bk = np.interp(x, xs, front), np.interp(x, xs, behind)
        fade = np.clip((1 - np.abs(x)) / 0.12, 0, 1)
        base = fr * (1 - t) + bk * t - sink
        lump = 0.045 * np.sin(x * 4.1 + ph[0] + z * 5) + 0.03 * np.sin(x * 9.7 + ph[1] - z * 11)
        hard = np.minimum(top(x), base + 1) if back is None else base
        edge = np.clip(np.minimum(t, 1 - t) / 0.18, 0, 1)
        lo = np.where(t < 0.15, np.minimum(base, top(x) - 0.02), base) if back is None else np.where(t < 0.15, np.minimum(base, top(x) - 0.02), np.where(t > 0.85, np.minimum(base, back(x) - 0.02), base))
        return lo + (swell * np.sin(PI * np.clip(t, 0, 1)) + lump * fade) * edge + 0.8 * sample(layer, x / 2, z / 2) * edge * (0.3 + 0.7 * fade)
    fx = [(x, z) for x in np.linspace(-1, 1, 15) for z in (z0, z1)] + [(s, z) for s in (-1, 1) for z in np.linspace(z0, z1, 4)]
    P, f = terra(-1, 1, z1, z0, h, want, fx)
    v = np.stack([P[:, 0], h(P[:, 0], P[:, 1]), P[:, 1]], 1)
    uv = np.stack([P[:, 0] / 2, P[:, 1] / 2], 1)
    p = orient(Part(v, f, layer, uv=uv[f], angle=70, wear=0, tint=0.6, soot=soot), (0, 1, 0))
    p.pale = 0.5
    return p, h


def loose(r, spots, soot=0.1, layer='flag'):
    """Stones that lie where they fell, few triangles each."""
    out = []
    for x, y, z, s in spots:
        b = stone((s * r.uniform(1.0, 1.7), s * r.uniform(0.5, 0.8), s * r.uniform(0.8, 1.1)), r, bevel=0, chips=2, chipsize=0.4, jitter=0.18, drop=('-y',), layer=layer, soot=soot, uvoff=(r.random(), r.random()), angle=18, tint=r.uniform(0.3, 1))
        b.pale = 0.22
        out.append(b.moved(xf((x, y, z), ry=r.uniform(0, 360), rx=r.uniform(-16, 16), rz=r.uniform(-16, 16))))
    return out


def dirt(seed, reach=0.30, tall=0.10, n=13, z=0.055, layer='grit', x0=-1.0, x1=1.0):
    """What gathers at the foot of a wall. Ends alike, so that it runs on along the next length."""
    r = rng_of(seed)
    v, f = [], []
    for i, x in enumerate(np.linspace(x0, x1, n)):
        e = i in (0, n - 1)
        h = tall if e else tall * r.uniform(0.35, 2.0)
        o = reach if e else reach * r.uniform(0.55, 1.5)
        v += [(x, h, z), (x + (0 if e else r.uniform(-0.03, 0.03)), h * 0.42, z + o * 0.38), (x, -0.012, z + o)]
    for i in range(n - 1):
        for j in range(2):
            a = i * 3 + j
            f += [(a, a + 1, a + 4), (a, a + 4, a + 3)]
    return orient(Part(v, f, layer, angle=80, tint=0.4, wear=0, soot=0.12), (0, 0.7, 0.7))


def strip_uv(name, sheet, s, t, off=0.0):
    a, b = sheet[name]
    return np.stack([np.asarray(s) / 2 + off, (a + (b - a) * np.asarray(t)) / 2], -1)


def moulding(name, prof, path, r=None, closed=False, normal=None, sheet=CARVED, layer='carved', off=0.0, soot=0, rough=0.010, ends=True, tint=0.5, angle=50, turn=None):
    """A band of carved stone along a path. prof: (out, up) from its top down, mapped onto the strip `name`. normal(i): which way is out."""
    P = A(path, float)
    m, n = len(prof), len(P)
    pr = A(prof, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
    t = t / t[-1]
    v, uv = [], []
    for i in range(n):
        o = A(normal(i), float)
        w = np.zeros(m) if r is None or i in (0, n - 1) else -np.abs(r.normal(0, rough, m))
        for j in range(m):
            q = P[i] + o * (pr[j][0] + (w[j] if 0 < j < m - 1 else 0))
            u = A((0, 1, 0), float) if turn is None else A(turn(i), float)
            v.append(q + u * pr[j][1])
            uv.append(strip_uv(name, sheet, s[i], t[j], off))
    f = []
    for i in range(n - 1):
        for j in range(m - 1):
            a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
            f += [(a, b, c), (a, c, d)]
    f = A(f)
    p = Part(v, f, layer, uv=A(uv)[f], angle=angle, soot=soot, tint=tint, wear=0.5)
    fn, fa = face_normals(p.v, p.f)
    ox = A([normal(min(i // (2 * (m - 1)), n - 1)) for i in range(len(f))], float)
    if ((fn * ox).sum(1) * fa).sum() < 0:
        p.f, p.uv = p.f[:, ::-1], p.uv[:, ::-1]
    return p


def along(name, prof, y, r, x0=-1.0, x1=1.0, n=5, z=0.0, **kw):
    """The same, straight along a wall."""
    return moulding(name, prof, [(x, y, z) for x in np.linspace(x0, x1, n)], r, normal=lambda i: (0, 0, 1), off=(x0 + 1) / 2, **kw)


SMOKE = lambda v: 0.55 * np.clip((v[:, 1] - 2.6) / 1.4, 0, 1)
STRING = [(-0.01, 0.10), (0.095, 0.045), (0.105, -0.03), (0.0, -0.13)]


def behind(top=3.0, z=-0.5):
    return [quad((1, 0, z), (-1, 0, z), (-1, top, z), (1, top, z), 'core', soot=0.6, tint=0.5, wear=0)]


def built(name, seed, foot, gone, bands=((-1.0, 1.0),), frieze=False, head='wall_head', more=None, hole=None, rim=(), want=(105, 95), lump=0.05):
    r = rng_of(seed)
    p = Piece(name, tile='wall', ao_reach=0.7)
    top, edge = standing(seed, gone)
    p.add(face(foot, head, top, edge, hole=hole, rim=rim, want=want, soot=SMOKE))
    cap, h = crown(top, seed + 5, want=64, swell=lump, soot=0.12)
    p.add(cap)
    p.add(loose(r, [(x, float(h(A([x]), A([z]))[0]) + 0.01, z, s) for x, z, s in ((r.uniform(-0.8, 0.8), r.uniform(-0.40, -0.12), r.uniform(0.13, 0.24)) for _ in range(4))], soot=0.1))
    for a, b in bands:
        p.add(along('string', STRING, 3.045, r, a, b, n=max(2, int(round((b - a) * 2.5)) + 1), soot=0.35))
    if frieze:
        p.add(along('frieze', [(0.0, 0.155), (0.034, 0.15), (0.034, -0.15), (0.0, -0.155)], 2.74, r, n=4, soot=0.2, rough=0.002))
    p.add(dirt(seed + 9), behind(min(3.0, float(edge_min(edge)))))
    if more:
        more(p, r, h)
    return p


def edge_min(edge):
    return min(y for _, y in edge)


def wall_a():
    """Whole, or nearly: a carved band under the string course."""
    return built('wall_a', 1101, 'wall_foot', lambda x, y: 0.03 if y < 3.45 else 0.45 if y < 3.7 else 0.75, frieze=True)


def wall_b():
    """Broken down in the middle, its plaster still on in sheets."""
    def more(p, r, h):
        p.add(loose(r, [(-0.35, 0.03, 0.36, 0.26), (0.18, 0.02, 0.30, 0.20), (0.45, 0.02, 0.44, 0.15), (-0.62, 0.02, 0.28, 0.15)]))
    return built('wall_b', 1111, 'wall_foot2', lambda x, y: 0.0 if y < 2.5 else float(np.clip(1.25 - abs(x + 0.10) * 1.75, 0.05, 1)) if y < 3.3 else float(np.clip(1.6 - abs(x) * 1.2, 0.4, 1)), bands=((-1.0, -0.62), (0.55, 1.0)), lump=0.09, more=more)


def pier(p, r, w, steps, layer='flag', drop=('-y', '-z')):
    """Dressed blocks one on the other: (height, depth, half width)."""
    y = 0.0
    for i, (h, d, k) in enumerate(steps):
        b = stone((2 * k + r.uniform(-0.02, 0.02), h - 0.006, d + 0.10), r, bevel=0.022, chips=1, chipsize=0.11, drop=drop if i < len(steps) - 1 else ('-y', '-z'), layer=layer, uvoff=(r.random(), r.random()), tint=r.uniform(0.2, 0.9), soot=0.08 * max(0, i - 3))
        p.add(b, m=xf((r.uniform(-0.008, 0.008), y + h / 2, d / 2 - 0.05), ry=r.uniform(-1, 1)))
        y += h
    return y


def wall_c():
    """A buttress against it, stepping back twice, held with iron."""
    def more(p, r, h):
        pier(p, r, 0.3, [(0.46, 0.36, 0.36), (0.40, 0.27, 0.30), (0.46, 0.26, 0.30), (0.12, 0.31, 0.33), (0.44, 0.20, 0.28), (0.48, 0.20, 0.28), (0.40, 0.19, 0.28), (0.12, 0.25, 0.31)])
        for y, z in ((1.12, 0.268), (2.10, 0.208)):
            p.add(board((-0.34, y, z), (0.34, y, z), 0.055, 0.018, r, 'band0', side=None))
            p.add(board((-0.10, y - 0.16, z), (-0.10, y + 0.16, z), 0.050, 0.030, r, 'band1', side=None, up=(0, 0, 1)))
    return built('wall_c', 1121, 'wall_foot', lambda x, y: 0.0 if y < 3.2 else 0.0 if abs(x) < 0.3 and y < 3.5 else 0.6, bands=((-1.0, -0.26), (0.26, 1.0)), want=(80, 70), more=more)


# ---- timber -------------------------------------------------------------------------------------------------------------

def board(a, b, w, t, r, strip='plank0', side='beam2', up=None, ends=True, seg=1, sag=0.0, drop=False, tint=None, soot=0.0, taper=1.0):
    """A sawn piece from a to b, w wide and t thick; its broad faces look along `up`. The worn edges are painted: no bevels. side None: iron, sides from its own strip."""
    a, b = A(a, float), A(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    u = A(up if up is not None else ((0, 0, 1) if abs(d[2]) < 0.9 and side is None else (0, 1, 0) if abs(d[1]) < 0.9 else (0, 0, 1)), float)
    u = u - d * (u @ d)
    u /= np.linalg.norm(u)
    s = np.cross(d, u)
    o, o2 = r.random(), r.random()
    V, F, UV = [], [], []

    def panel(p0, p1, p2, p3, st, s0, s1, flip=False):
        y0, y1 = TIMBER[st]
        k = len(V)
        V.extend([p0, p1, p2, p3])
        uv = [(s0, y0 / 2), (s1, y0 / 2), (s1, y1 / 2), (s0, y1 / 2)]
        for q in ((0, 1, 2), (0, 2, 3)):
            F.append([k + i for i in q])
            UV.append([uv[i] for i in q])
    pts = [a + d * L * i / seg + u * (-sag * math.sin(PI * i / seg)) for i in range(seg + 1)]
    ww = [w * (1 + (taper - 1) * i / seg) for i in range(seg + 1)]
    for i in range(seg):
        p, q = pts[i], pts[i + 1]
        s0, s1 = o + L * i / seg / 2, o + L * (i + 1) / seg / 2
        for sg in (1, -1):
            if sg < 0 and drop:
                continue
            e = u * sg * t / 2
            panel(p + s * ww[i] / 2 * sg + e, q + s * ww[i + 1] / 2 * sg + e, q - s * ww[i + 1] / 2 * sg + e, p - s * ww[i] / 2 * sg + e, strip, s0 + (0.31 if sg < 0 else 0), s1 + (0.31 if sg < 0 else 0))
        for sg in (1, -1):
            e = s * sg
            panel(p + e * ww[i] / 2 - u * sg * t / 2, q + e * ww[i + 1] / 2 - u * sg * t / 2, q + e * ww[i + 1] / 2 + u * sg * t / 2, p + e * ww[i] / 2 + u * sg * t / 2, side or strip, s0 + o2, s1 + o2)
    if ends and side is not None:
        for p, sg, k in ((pts[0], -1, ww[0]), (pts[-1], 1, ww[-1])):
            j = r.integers(10)
            y0, y1 = TIMBER['end']
            n = len(V)
            V.extend([p + s * k / 2 + u * t / 2, p - s * k / 2 + u * t / 2, p - s * k / 2 - u * t / 2, p + s * k / 2 - u * t / 2])
            uv = [(j * 0.1 + 0.005, y0 / 2), (j * 0.1 + 0.095, y0 / 2), (j * 0.1 + 0.095, y1 / 2), (j * 0.1 + 0.005, y1 / 2)]
            for q in ((0, 1, 2), (0, 2, 3)):
                F.append([n + i for i in q])
                UV.append([uv[i] for i in q])
    p = Part(V, F, 'timber', uv=A(UV), angle=30, wear=0, tint=r.uniform(0.15, 0.95) if tint is None else tint, soot=soot)
    # every face looks away from the middle line
    fn, _ = face_normals(p.v, p.f)
    c = p.v[p.f].mean(1)
    k = np.clip(((c - a) @ d) / L, 0.02, 0.98)
    mid = a + np.outer(k * L, d) - np.outer(sag * np.sin(PI * k), u)
    bad = ((c - mid) * fn).sum(1) < 0
    p.f[bad] = p.f[bad][:, ::-1]
    p.uv[bad] = p.uv[bad][:, ::-1]
    return p


def boards_panel(corners, strips, r, tint=None, soot=0.0, along='u'):
    """One flat face that shows several planks side by side: its picture is a stretch of the sheet, from the first strip to the last."""
    y0, y1 = TIMBER[strips[0]][0], TIMBER[strips[1]][1]
    P = A(corners, float)
    L = np.linalg.norm(P[1] - P[0])
    o = r.random()
    uv = A([(o, y0 / 2), (o + L / 2, y0 / 2), (o + L / 2, y1 / 2), (o, y1 / 2)])
    f = A([(0, 1, 2), (0, 2, 3)])
    return Part(P, f, 'timber', uv=uv[f], angle=20, wear=0, tint=r.random() if tint is None else tint, soot=soot)


def drip_on(r, box, blobs, tris, seed=0, layer='pour', cut=None, vox=0.018, runs=()):
    F = Field(*box, vox)
    for c, q in blobs:
        F.ellipsoid(c, q, 0.03)
    for pts, k in runs:
        F.run(pts, k * 0.8, k, 1.4, 0.02)
    return F.mesh(tris, layer=layer, tint=0.6, cut=cut)


def table_of(name, seed, long=1.80, broken=False):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.7)
    z = -0.45
    for i, (w, st) in enumerate(zip((0.245, 0.21, 0.25, 0.195), ('plank0', 'plank3', 'plank2', 'plank1'))):
        a, b = -long / 2 + r.uniform(0, 0.05), long / 2 - r.uniform(0, 0.05)
        if broken and i == 3:
            b = 0.22                                         # somebody needed that one
        p.add(board((a, 0.77 - r.uniform(0, 0.004), z + w / 2), (b, 0.77 - r.uniform(0, 0.004), z + w / 2), w - 0.006, 0.060, r, st, 'rail0', seg=2, sag=0.006, drop=True))
        z += w
    for sx in (-1, 1):                                       # trestles: two splayed legs, a cross piece above and one below
        x = sx * 0.62
        for sz in (-1, 1):
            p.add(board((x, 0.0, sz * 0.33), (x - sx * 0.03, 0.72, sz * 0.13), 0.105, 0.075, r, 'beam0', 'beam2', up=(1, 0, 0), ends=False))
        p.add(board((x, 0.70, -0.40), (x, 0.70, 0.40), 0.080, 0.075, r, 'beam1', 'beam2', up=(1, 0, 0)))
        p.add(board((x - sx * 0.01, 0.20, -0.27), (x - sx * 0.01, 0.20, 0.27), 0.060, 0.045, r, 'rail1', 'rail0', up=(1, 0, 0), ends=False))
    p.add(board((-0.76, 0.23, 0), (0.76, 0.23, 0), 0.095, 0.045, r, 'beam0', 'rail1', up=(0, 0, 1)))
    for sx in (-1, 1):
        p.add(board((sx * 0.70, 0.23, -0.05), (sx * 0.70, 0.23, 0.05), 0.030, 0.12, r, 'rail0', 'rail1', up=(0, 1, 0), ends=False))
    top = 0.80
    x = -0.30 if broken else 0.42
    if not broken:                                           # what ran off its edge; the drops on it are in the picture
        p.add(drip_on(r, ((x - 0.55, 0.45, 0.20), (x + 0.45, 0.90, 0.56)), [((x, top - 0.004, 0.42), (0.13, 0.012, 0.06)), ((x + 0.14, top - 0.004, 0.41), (0.09, 0.012, 0.05)), ((x - 0.2, top - 0.004, 0.43), (0.07, 0.010, 0.04))], 170, vox=0.013,
                      runs=[([(x + d, top - 0.004, 0.40), (x + d, top, 0.447), (x + d + 0.005, 0.74, 0.462), (x + d + 0.01, 0.80 - L, 0.460)], k) for d, L, k in ((0.0, 0.16, 0.017), (0.13, 0.26, 0.021), (0.24, 0.12, 0.014), (-0.22, 0.20, 0.018))]))
    return p


def table():
    return table_of('table', 1201)


def table_b():
    return table_of('table_b', 1207, 1.72, True)


def bench():
    r = rng_of(1211)
    p = Piece('bench', ao_reach=0.5)
    p.add(board((-0.80, 0.4175, -0.10), (0.80, 0.4175, -0.10), 0.195, 0.062, r, 'plank1', 'rail0', seg=3, sag=0.016, drop=True), board((-0.77, 0.4175, 0.10), (0.79, 0.4175, 0.10), 0.195, 0.062, r, 'plank3', 'rail0', seg=3, sag=0.013, drop=True))
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(board((sx * 0.62, 0, sz * 0.17), (sx * 0.56, 0.39, sz * 0.10), 0.075, 0.060, r, 'beam2', 'rail1', up=(1, 0, 0), ends=False))
        p.add(board((sx * 0.585, 0.355, -0.17), (sx * 0.585, 0.355, 0.17), 0.07, 0.06, r, 'beam2', 'rail1', up=(1, 0, 0)))
    p.add(board((-0.66, 0.17, 0), (0.66, 0.17, 0), 0.075, 0.035, r, 'beam1', 'rail0', up=(0, 0, 1)))
    return p


def crate_of(name, seed, kind):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    W, H, D = 0.86, 0.66, 0.64
    sets = [('plank0', 'plank2'), ('plank1', 'plank3'), ('plank0', 'plank2'), ('plank1', 'plank3')]
    r.shuffle(sets)
    for a, w, d, st in ((0, W, D, sets[0]), (90, D, W, sets[1]), (180, W, D, sets[2]), (270, D, W, sets[3])):
        q = boards_panel([(-w / 2, H, d / 2 - 0.022), (w / 2, H, d / 2 - 0.022), (w / 2, 0.03, d / 2 - 0.022), (-w / 2, 0.03, d / 2 - 0.022)], st, r)
        p.add(orient(q, (0, 0, 1)), m=xf(ry=a))
        for sx in (-1, 1):                                   # battens, nailed on the outside
            p.add(board((sx * (w / 2 - 0.055), 0.0, d / 2 - 0.010), (sx * (w / 2 - 0.055), H + 0.006, d / 2 - 0.010), 0.085, 0.026, r, 'beam2' if sx < 0 else 'beam1', 'rail0', up=(0, 0, 1), drop=True, ends=False), m=xf(ry=a))
        if kind == 1:
            p.add(board((-w / 2 + 0.09, 0.08, d / 2 - 0.012), (w / 2 - 0.09, H - 0.08, d / 2 - 0.012), 0.080, 0.022, r, 'beam0', 'rail1', up=(0, 0, 1), drop=True, ends=False), m=xf(ry=a))
        if kind == 2:
            for y in (0.13, 0.53):
                p.add(board((-w / 2 - 0.004, y, d / 2 + 0.005), (w / 2 + 0.004, y, d / 2 + 0.005), 0.050, 0.010, r, 'band0', side=None, up=(0, 0, 1), drop=True), m=xf(ry=a))
    if kind != 1:
        z = -D / 2 - 0.012
        for i, st in enumerate(('plank0', 'plank3', 'plank1')):
            w = (D + 0.024) / 3
            a = r.uniform(-4, 4) if kind == 0 and i == 1 else 0
            p.add(board((-W / 2 - r.uniform(0, 0.015), 0, 0), (W / 2 + r.uniform(0, 0.015), 0, 0), w - 0.008, 0.044, r, st, 'rail0', drop=True), m=xf((0, 0.678 + (0.004 if a else 0), z + w / 2), ry=a))
            z += w
    else:                                                    # open, full of loaves of tallow
        p.add(orient(boards_panel([(-W / 2, 0.40, D / 2), (W / 2, 0.40, D / 2), (W / 2, 0.40, -D / 2), (-W / 2, 0.40, -D / 2)], ('plank0', 'plank2'), r, soot=0.7), (0, 1, 0)))
        for i in range(7):
            p.add(stone((0.33, 0.115, 0.15), r, bevel=0, chips=1, chipsize=0.05, drop=('-y',), layer='pour', uvoff=(r.random(), r.random()), tint=r.random(), angle=30), m=xf((-0.21 + 0.40 * (i % 2) + r.uniform(-0.03, 0.03), 0.50 + 0.11 * (i // 4), (-0.18 + 0.165 * (i % 4 if i < 4 else i - 3.6)) * 0.95), ry=r.uniform(-9, 9), rz=r.uniform(-7, 7)))
        for sg, w, d, a in ((1, W, D, 0), (-1, W, D, 0), (1, D, W, 90), (-1, D, W, 90)):
            p.add(board((-w / 2, H - 0.02, sg * (d / 2 - 0.03)), (w / 2, H - 0.02, sg * (d / 2 - 0.03)), 0.07, 0.034, r, 'beam1', 'rail0', up=(0, 0, 1), ends=False), m=xf(ry=a))
    return p


def crate():
    return crate_of('crate', 1301, 0)


def crate_b():
    return crate_of('crate_b', 1303, 1)


def crate_c():
    return crate_of('crate_c', 1307, 2)


def barrel_of(name, seed, kind):
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    n = 12
    prof = [(0.285, 0.0), (0.338, 0.26), (0.350, 0.475), (0.338, 0.69), (0.285, 0.95)]
    rows = ['plank0', 'plank1', 'plank2', 'plank3', 'beam0', 'beam1']
    V, F, UV, NN = [], [], [], []
    for i in range(n):
        a0, a1 = 2 * PI * i / n, 2 * PI * (i + 1) / n
        y0, y1 = TIMBER[rows[r.integers(6)]]
        o, out = r.random(), r.uniform(-0.004, 0.004)
        lost = kind == 2 and i in (2, 3)
        for j in range(len(prof) - 1):
            if lost and j >= 2:
                continue
            k = len(V)
            for (rr, y), a, s in ((prof[j], a0, 0), (prof[j], a1, 1), (prof[j + 1], a1, 1), (prof[j + 1], a0, 0)):
                rr += out - (0.05 * max(0, y - 0.2) if lost else 0)
                V.append((math.sin(a) * rr, y, math.cos(a) * rr))
                b = a * 0.65 + (a0 + a1) / 2 * 0.35
                NN.append((math.sin(b), (y - 0.475) * 0.35, math.cos(b)))
            uv = [(o + prof[j][1] / 2, y0 / 2), (o + prof[j][1] / 2, y1 / 2), (o + prof[j + 1][1] / 2, y1 / 2), (o + prof[j + 1][1] / 2, y0 / 2)]
            for q in ((0, 1, 2), (0, 2, 3)):
                F.append([k + t for t in q])
                UV.append([uv[t] for t in q])
    nn = A(NN)
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    p.add(Part(V, F, 'timber', uv=A(UV), n=nn, wear=0, tint=0.5))
    # inside of the rim and what is in it
    p.add(lathe([(0.262, 0.95), (0.268, 0.78 if kind else 0.90)], n, 'timber', flip=True, soot=0.45, tint=0.4, uvscale=0.3))
    p.add(lathe([(0.262, 0.95), (0.285, 0.95)][::-1], n, 'timber', soot=0.05, tint=0.8, uvscale=0.3, angle=20))
    if kind == 0:
        q = 0.27
        lid = boards_panel([(-q, 0.90, q), (q, 0.90, q), (q, 0.90, -q), (-q, 0.90, -q)], ('plank0', 'plank2'), r, soot=0.1)
        p.add(orient(lid, (0, 1, 0)))
    else:
        F_ = Field((-0.32, 0.55, -0.32), (0.32, 1.05, 0.32), 0.024)
        F_.cylinder((0, 0), 0.262, 0.262, 0.60, 0.835, 0.02, 0.02)
        for _ in range(5):
            F_.ellipsoid((r.uniform(-0.13, 0.13), 0.84, r.uniform(-0.13, 0.13)), (r.uniform(0.07, 0.13), r.uniform(0.03, 0.09), r.uniform(0.07, 0.13)), 0.06)
        if kind == 2:
            F_.run([(0.10, 0.83, 0.22), (0.17, 0.82, 0.29), (0.20, 0.60, 0.33), (0.21, 0.30, 0.335)], 0.05, 0.045, 1.4, 0.05)
        p.add(F_.mesh(120, layer='pour', tint=0.75, cut=lambda v: v[:, 1] < (0.28 if kind == 2 else 0.80)))
    for y, d in ((0.10, 0.309), (0.34, 0.350), (0.62, 0.350), (0.86, 0.309)):
        if kind == 2 and y > 0.6:
            continue
        y0, y1 = TIMBER['band0' if y in (0.10, 0.62) else 'band1']
        sl = 0.014 if y < 0.47 else -0.014
        V, F, UV = [], [], []
        for i in range(n + 1):
            a = 2 * PI * i / n
            V += [(math.sin(a) * (d + 0.006 + sl / 2), y + 0.030, math.cos(a) * (d + 0.006 + sl / 2)), (math.sin(a) * (d + 0.006 - sl / 2), y - 0.030, math.cos(a) * (d + 0.006 - sl / 2))]
        f = A([t for i in range(n) for t in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))])
        uv = A([(i // 2 * 0.088, (y0 if i % 2 == 0 else y1) / 2) for i in range(2 * n + 2)])
        nn = A(V) * (1, 0, 1)
        nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        b = Part(V, f, 'timber', uv=uv[f], n=nn, wear=0, tint=0.6)
        fn, _ = face_normals(b.v, b.f)
        if (fn * nn[f[:, 0]]).sum() < 0:
            b.f, b.uv = b.f[:, ::-1], b.uv[:, ::-1]
        p.add(b)
    return p


def barrel():
    return barrel_of('barrel', 1311, 0)


def barrel_b():
    return barrel_of('barrel_b', 1313, 1)


def barrel_c():
    return barrel_of('barrel_c', 1319, 2)


def rack_of(name, seed, kind):
    """Where candles are cast: tubes of pewter through a board, what was pulled from them hung up behind, wax over everything."""
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    W, D, H = 1.50, 0.56, 1.46
    for sx in (-1, 1):
        for sz in (-1, 1):
            h = H if sz < 0 else 1.02
            p.add(board((sx * W / 2, 0, sz * D / 2), (sx * (W / 2 + r.uniform(-0.01, 0.01)), h, sz * D / 2), 0.085, 0.075, r, 'beam1' if sx < 0 else 'beam2', 'beam2', up=(0, 0, 1)))
        p.add(board((sx * W / 2, 0.20, -D / 2 - 0.07), (sx * W / 2, 0.20, D / 2 + 0.07), 0.06, 0.05, r, 'rail0', 'rail1', up=(1, 0, 0)))
        p.add(board((sx * W / 2, 0.94, -D / 2 - 0.09), (sx * W / 2, 0.94, D / 2 + 0.10), 0.07, 0.05, r, 'rail1', 'rail0', up=(1, 0, 0)))
    for z, w, st in ((-0.125, 0.235, 'plank1'), (0.125, 0.235, 'plank0')):
        p.add(board((-W / 2 - 0.05, 0.76, z), (W / 2 + 0.05, 0.76, z), w, 0.045, r, st, 'rail0', seg=2, sag=0.010))
    p.add(board((-W / 2 - 0.02, 0.24, 0.0), (W / 2 + 0.02, 0.24, 0.0), 0.44, 0.040, r, 'plank2', 'rail1', drop=True))
    p.add(board((-W / 2 - 0.09, H - 0.05, -D / 2), (W / 2 + 0.09, H - 0.05, -D / 2), 0.055, 0.055, r, 'rail0', 'rail1', up=(0, 0, 1)))
    if kind:
        p.add(board((-W / 2, 0.30, -D / 2 - 0.045), (W / 2, 1.25, -D / 2 - 0.045), 0.06, 0.03, r, 'rail1', 'rail0', up=(0, 0, 1)))
    for j, z in enumerate((-0.125, 0.125)):
        for i in range(6):
            if (i * 7 + j * 3 + kind * 2) % 11 == 4:
                continue
            x = -0.60 + i * 0.24 + r.uniform(-0.010, 0.010)
            lift, lean = r.choice([0, 0, 0, 0.05, 0.10]), r.uniform(-3, 3)
            p.add(lathe([(0.044, 0.76), (0.052, 0.90), (0.068, 0.93), (0.046, 0.925)], 6, 'iron', angle=40, tint=0.9), m=xf((x, lift, z)) @ xf(rz=lean))
            p.add(lathe([(0.030, 0.42), (0.036, 0.74)], 4, 'iron', angle=60, tint=0.8), m=xf((x, lift, z)) @ xf(rz=lean))
            if (i + j + kind) % 3 != 2:
                p.add(lathe([(0.048, 0.918), (0.0, 0.94)], 6, 'pour', tint=0.8), m=xf((x, lift, z)) @ xf(rz=lean))
    for i in range(9):
        if i in ((3, 4), (6,))[kind]:
            continue
        x, L = -0.64 + i * 0.16 + r.uniform(-0.01, 0.01), r.uniform(0.28, 0.40)
        p.add(lathe([(0.0, H - 0.12 - L), (0.034, H - 0.10 - L), (0.028, H - 0.13), (0.0, H - 0.05)], 5, 'wax', tint=r.uniform(0.4, 1), angle=60), m=xf((x, 0, -D / 2 + 0.05), rz=r.uniform(-2, 2)))
    F = Field((-0.95, -0.04, -0.45), (0.95, 0.90, 0.60), 0.024)
    for x in (-0.42, 0.10, 0.48):
        F.ellipsoid((x, 0.785, 0.18), (0.20, 0.024, 0.14), 0.04)
        for d in (-0.06, 0.05):
            L = r.uniform(0.12, 0.44)
            F.run([(x + d, 0.79, 0.20), (x + d, 0.79, 0.256), (x + d, 0.74, 0.270), (x + d + 0.01, 0.76 - L, 0.268)], 0.020, 0.024, 1.5, 0.03)
        F.ellipsoid((x + r.uniform(-0.1, 0.1), 0, 0.30), (r.uniform(0.12, 0.26), 0.035, r.uniform(0.10, 0.18)), 0.05)
    p.add(F.mesh(240, layer='pour', tint=0.65, cut=ground))
    return settle(p)


def settle(p):
    p.parts[-1].v[:, 1] = np.maximum(p.parts[-1].v[:, 1], 0)
    return p


def mould_rack():
    return rack_of('mould_rack', 1331, 0)


def mould_rack_b():
    return rack_of('mould_rack_b', 1337, 1)


def ladder():
    """Leans on the wall it was left against. Its foot stands 0.75 m out."""
    r = rng_of(1361)
    p = Piece('ladder', ao_reach=0.5)
    for sx in (-1, 1):
        p.add(board((sx * 0.25, 0, 0.75), (sx * 0.19, 3.05, 0.10), 0.075, 0.045, r, 'beam2', 'rail0', up=(sx, 0, 0), seg=2, sag=0.012))
    for i in range(8):
        t = (i + 0.8) / 8.6
        if i == 5:
            continue
        w = 0.25 - 0.06 * t
        q = r.uniform(-0.012, 0.012)
        p.add(board((-w - 0.035, 3.05 * t + q, 0.75 - 0.65 * t), (w + 0.035, 3.05 * t - q, 0.75 - 0.65 * t), 0.042, 0.036, r, 'rail0', 'rail1', up=(0, 0.3, 1)))
    return p


def hoist():
    """A pulley on a bracket, a rope over it, and a hook with a bucket's worth of tallow in a net of sacking."""
    r = rng_of(1367)
    p = Piece('hoist', ground=False, ao_reach=0.5)
    p.add(board((0, 2.75, 0.0), (0, 2.75, 0.95), 0.12, 0.10, r, 'beam0', 'beam2', up=(1, 0, 0)), board((0, 2.10, 0.05), (0, 2.70, 0.62), 0.09, 0.07, r, 'beam1', 'beam2', up=(1, 0, 0), ends=False), board((0, 1.95, 0.06), (0, 3.0, 0.06), 0.14, 0.09, r, 'beam0', 'beam2', up=(0, 0, 1)))
    p.add(lathe([(0.05, -0.035), (0.13, -0.035), (0.10, 0.0), (0.13, 0.035), (0.05, 0.035)], 12, 'timber', uvscale=0.4, angle=30, tint=0.6), m=xf((0, 2.60, 0.80)) @ xf(rz=90))
    def line(pts, k=0.018):
        P = A(pts, float)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        q = tube(P, k, 4, 'timber', caps=False, angle=80, up=(1, 0, 0))
        y0, y1 = TIMBER['rope']
        m = (len(P) - 1) * 4 * 2
        uv = np.zeros((len(q.f), 3, 2))
        for i, t in enumerate(q.f):
            for j, c in enumerate(t):
                uv[i, j] = (s[c // 4] / 2, (y0 + (y1 - y0) * (((c % 4) % 2) * 0.8 + 0.1)) / 2)
        q.uv = uv
        q.wear = 0
        return q
    p.add(line([(0, 1.36, 0.93), (0, 2.60, 0.93), (0, 2.71, 0.88), (0, 2.735, 0.80), (0, 2.71, 0.72), (0, 2.60, 0.67), (0.02, 1.4, 0.30), (0.04, 0.95, 0.10)]))
    F = Field((-0.45, 0.65, 0.50), (0.45, 1.50, 1.36), 0.024)
    F.ellipsoid((0, 0.98, 0.93), (0.25, 0.23, 0.24), 0.05)
    F.ellipsoid((0.03, 1.16, 0.93), (0.13, 0.14, 0.12), 0.08)
    F.capsule((0, 1.24, 0.93), (0.01, 1.40, 0.93), 0.05, 0.09, 0.03)
    for i in range(5):
        a = i * 1.256
        F.capsule((math.sin(a) * 0.05, 1.28, 0.93 + math.cos(a) * 0.05), (math.sin(a) * 0.24, 0.98, 0.93 + math.cos(a) * 0.23), 0.018, 0.018, 0.02)
    q = F.mesh(300, layer='timber', tint=0.4)
    q.uv = sack_uv(q)
    p.add(q)
    return p


def sack_uv(q):
    """Sacking on a round thing: across by angle, down by height, inside its strip."""
    y0, y1 = TIMBER['sack']
    c = q.v.mean(0)
    P = q.v[q.f]
    a = np.arctan2(P[..., 0] - c[0], P[..., 2] - c[2])
    a = np.where(a - a[:, :1] > PI, a - 2 * PI, np.where(a - a[:, :1] < -PI, a + 2 * PI, a))
    y = P[..., 1]
    t = (y - y.min()) / 0.19
    k = np.floor(t.min(1))[:, None]
    t = np.clip(t - k, 0, 1)
    return np.stack([a * 0.16, (y0 + 0.01 + (y1 - y0 - 0.02) * t) / 2], -1)


# ---- what one looks over ----------------------------------------------------------------------------------------------------

def low(name, seed, seedb, gone):
    """What is left of a wall towards the camera: two faces of stone, broken off course by course, rubble between them, and what has rolled off. Ends stand 0.69 m, all alike."""
    r = rng_of(seed)
    p = Piece(name, tile='wall', ao_reach=0.6)
    lines = []
    for q in (0, 1):
        rr = rng_of(seedb + q)
        rects = sorted(courses(masonry.FOOT, 600, (610, 640)[q]), key=lambda s: -s[0][3])
        xs = np.linspace(-1, 1, 401)
        top = np.zeros(401)
        for (a, y0, b, y1), s in rects:
            lo, hi = 2 - y1, 2 - y0
            if hi > 0.98:
                continue
            for o in (-1, 1) if a < 0 else (-1,):
                m = (xs > a + o) & (xs < b + o)
                if m.any() and top[m].min() > lo - 0.02 and (rr.random() >= gone((a + b) / 2 + o, lo, q) if a >= 0 else hi < 0.75):
                    top[m] = hi
        top = np.maximum(gaussian_filter(top, 1.5), 0.10) - 0.015
        w = gaussian_filter(rr.standard_normal(401), 8) * 0.09 * np.clip((1 - np.abs(xs)) / 0.12, 0, 1)
        lines.append(line_of(xs, top + np.minimum(w, 0.02)))
    (ft, fe), (bt, be) = lines
    p.add(face('wall_foot', 'wall_head', ft, fe, want=(62, 0), plinth=False, z=0.02))
    q = face('wall_foot2', 'wall_head', lambda x: bt(-np.asarray(x)), [(-x, y) for x, y in be], want=(58, 0), plinth=False, z=0.0)
    p.add(q, m=xf((0, 0, -0.52), ry=180))
    cap, h = crown(ft, seed + 5, z0=0.03, z1=-0.53, want=78, back=bt, soot=0.05, swell=0.10, sink=0.03)
    p.add(cap)
    spots = []
    for _ in range(6):
        x, z = r.uniform(-0.85, 0.85), r.uniform(-0.44, -0.04)
        spots.append((x, float(h(A([x]), A([z]))[0]) + 0.02, z, r.uniform(0.13, 0.27)))
    p.add(loose(r, spots, soot=0.0))
    p.add(dirt(seed + 9, 0.24, 0.07, n=9, z=0.05))
    p.add(loose(r, [(r.uniform(-0.8, 0.8), 0.02, 0.16 + r.uniform(0, 0.14), r.uniform(0.10, 0.20)) for _ in range(3)]))
    return p


def wall_low():
    return low('wall_low', 1401, 1403, lambda x, lo, q: (0, 0.10, 0.45)[min(2, int(lo > 0.3) + int(lo > 0.55))])


def wall_low_b():
    return low('wall_low_b', 1411, 1417, lambda x, lo, q: (0, 0.75, 1.0)[min(2, int(lo > 0.3) + int(lo > 0.55))] if -0.62 < x < 0.55 else (0, 0.2, 0.6)[min(2, int(lo > 0.3) + int(lo > 0.55))])


def wall_low_c():
    return low('wall_low_c', 1423, 1427, lambda x, lo, q: (0.15 if q == 0 else 0, 0.65, 0.95)[min(2, int(lo > 0.3) + int(lo > 0.55))] if x < 0.15 else (0, 0, 0.25)[min(2, int(lo > 0.3) + int(lo > 0.55))])


def corner_low():
    """Where two of them meet: a pier that lost its upper half, its middle open."""
    r = rng_of(1431)
    p = Piece('corner_low')
    y = 0.0
    for i, h in enumerate((0.34, 0.27, 0.25)):
        k = (0.76, 0.70, 0.69)[i]
        cut = r.uniform(-0.1, 0.1)
        for x0, x1 in ((-k / 2, cut), (cut, k / 2)):
            for z0, z1 in ((-k / 2, -cut), (-cut, k / 2)):
                if i == 2 and x0 < 0 and z0 > -0.2:
                    continue
                p.add(stone((x1 - x0 - 0.008, h - 0.006, z1 - z0 - 0.008), r, bevel=0.018 if i else 0, chips=1, chipsize=0.12, drop=('-y',), layer='flag', uvoff=(r.random(), r.random()), tint=r.random(), angle=35), m=xf(((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2), ry=r.uniform(-1.5, 1.5)))
        y += h
    p.add(loose(r, [(-0.17, 0.66, 0.15, 0.22), (0.10, 0.88, -0.10, 0.17), (0.46, 0.02, 0.30, 0.2), (-0.30, 0.02, 0.50, 0.16)]))
    return p


def corner():
    """A pier of dressed blocks, each its own stone, the uppermost gone on one side."""
    r = rng_of(1433)
    p = Piece('corner')
    p.add(moulding('plinth', [(0.0, 0.0), (0.075, -0.09), (0.085, -0.20), (0.080, -0.56)], [(-0.35, 0.56, 0.35), (0.35, 0.56, 0.35), (0.35, 0.56, -0.35), (-0.35, 0.56, -0.35), (-0.35, 0.56, 0.35)], None, normal=lambda i: [(-1, 0, 1), (1, 0, 1), (1, 0, -1), (-1, 0, -1), (-1, 0, 1)][i], angle=30))
    y = 0.50
    for i, h in enumerate((0.44, 0.38, 0.47, 0.36, 0.45, 0.40, 0.42, 0.30)):
        k = 0.70 + r.uniform(-0.016, 0.012)
        s = stone((k, h - 0.008, k), r, bevel=0.020, chips=(1, 0, 1, 2, 0, 1, 1, 3)[i], chipsize=0.15 if i < 7 else 0.36, drop=('-y', '+y') if i < 7 else ('-y',), layer='flag', uvoff=(r.random(), r.random()), tint=r.uniform(0.2, 0.9), soot=0.05 * i, angle=35)
        p.add(s, m=xf((r.uniform(-0.010, 0.010), y + h / 2, r.uniform(-0.010, 0.010)), ry=r.uniform(-1.4, 1.4)))
        y += h
    p.add(loose(r, [(-0.12, y - 0.02, 0.10, 0.24), (0.16, y, -0.14, 0.18)], soot=0.4))
    p.add(loose(r, [(0.52, 0.02, 0.44, 0.20), (0.30, 0.02, 0.56, 0.14)]))
    return p


# ---- pillars ----------------------------------------------------------------------------------------------------------------------

def shaft(r, y0, y1, vox=0.032, joints=(), slant=None, scars=9):
    """A clustered shaft as a field: the drums, what has been knocked off them, a joint that has opened."""
    F = Field((-0.62, y0 - 0.1, -0.62), (0.62, y1 + 0.1, 0.62), vox)
    d = np.full(F.X.shape, 9.0, np.float32)
    for i in range(8):
        a = i * PI / 4
        c, rr = (0.265, 0.168) if i % 2 == 0 else (0.330, 0.085)
        q = np.hypot(F.X - math.sin(a) * c, F.Z - math.cos(a) * c) - rr
        d = np.minimum(d, q)
    d = np.minimum(d, np.hypot(F.X, F.Z) - 0.30)
    for y in joints:                                         # each drum is turned a hair, and its arris is worn
        d = d + 0.018 * np.exp(-((F.Y - y) / 0.022) ** 2)
    topf = F.Y - y1 if slant is None else (F.Y - slant(F.X, F.Z)) * 0.8
    F.d = np.maximum(np.maximum(d, y0 - F.Y), topf).astype(np.float32)
    for _ in range(scars):
        a, y = r.uniform(0, 2 * PI), r.uniform(y0, y1)
        if len(joints) and r.random() < 0.6:
            y = joints[r.integers(len(joints))] + r.uniform(-0.05, 0.05)
        k = r.uniform(0.07, 0.17)
        F.sub_ellipsoid((math.sin(a) * 0.46, y, math.cos(a) * 0.46), (k, k * r.uniform(0.7, 1.6), k), 0.01)
    return F


def base_of(r, p):
    """Two steps with eight sides and a cushion."""
    octo = lambda R: [(math.sin(math.radians(22.5 + 45 * i)) * R, math.cos(math.radians(22.5 + 45 * i)) * R) for i in range(9)]
    out = lambda i: (math.sin(math.radians(22.5 + 45 * i)), 0, math.cos(math.radians(22.5 + 45 * i)))
    p.add(moulding('plinth', [(-0.12, 0.004), (-0.012, 0.0), (0.0, -0.02), (0.0, -0.235)], [(x, 0.235, z) for x, z in octo(0.66)], None, normal=out, angle=30, tint=0.35))
    p.add(moulding('string', [(-0.18, 0.055), (-0.035, 0.03), (0.0, -0.05), (-0.03, -0.12)], [(x, 0.41, z) for x, z in octo(0.565)], None, normal=out, angle=60, tint=0.6))
    p.add(loose(r, [(0.55, 0.02, 0.50, 0.22), (-0.62, 0.02, 0.36, 0.15), (0.40, 0.02, -0.64, 0.17)]))


# Where the game cuts a pillar off that stands between the camera and her (engine/dungeon.ts, STUMP): what one then looks into is rubble, and always there.
STUMP = 1.45


def heart(seed):
    """The rubble in the middle of a shaft at the height of STUMP. Inside the drums nobody sees it."""
    r = rng_of(seed)
    out = lambda a: max(max((0.265 if i % 2 == 0 else 0.330) * math.cos(a - i * PI / 4) + math.sqrt(max(0, (0.168 if i % 2 == 0 else 0.085) ** 2 - ((0.265 if i % 2 == 0 else 0.330) * math.sin(a - i * PI / 4)) ** 2)) * (math.cos(a - i * PI / 4) > 0) for i in range(8)), 0.30)
    v, f, n = [], [], 24
    for k in (0.96, 0.64, 0.30):
        for i in range(n):
            a = 2 * PI * i / n
            v.append((math.sin(a) * out(a) * k, STUMP + (0.05 + 0.02 * r.random() if k > 0.9 else 0.11 + r.uniform(-0.03, 0.08)), math.cos(a) * out(a) * k))
    v.append((0, STUMP + 0.19, 0))
    for j in range(2):
        for i in range(n):
            a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i
            f += [(a, b, c), (a, c, d)]
    f += [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)]
    v = A(v)
    q = orient(Part(v, f, 'core', uv=(v[A(f)][:, :, [0, 2]] / 2), angle=35, tint=0.9, wear=0.8), (0, 1, 0))
    q.pale = 0.9
    return q


def pillar():
    r = rng_of(1501)
    p = Piece('pillar', ao_reach=0.9)
    p.add(heart(1503))
    base_of(r, p)
    F = shaft(r, 0.40, 4.02, joints=(1.18, 1.95, 2.66, 3.40))
    soot = lambda v: 0.45 * np.clip((v[:, 1] - 2.6) / 1.4, 0, 1)
    q = F.mesh(900, layer='flag', tint=0.55, cut=lambda v: (v[:, 1] < 0.42) | (v[:, 1] > 4.0), soot=soot, wear=0.8)
    p.add(q)
    n, ring = 8, lambda R: [(math.sin(2 * PI * i / 8 + PI / 8) * R, math.cos(2 * PI * i / 8 + PI / 8) * R) for i in range(9)]
    out = lambda i: (math.sin(2 * PI * i / 8 + PI / 8), 0, math.cos(2 * PI * i / 8 + PI / 8))
    p.add(moulding('frieze', [(0.20, 0.34), (0.16, 0.20), (0.05, 0.06), (0.0, 0.0)], [(x, 4.02, z) for x, z in ring(0.47)], None, normal=out, angle=70, soot=0.35, tint=0.6))
    p.add(moulding('string', [(-0.30, 0.15), (0.0, 0.14), (0.02, 0.04), (-0.02, -0.02)], [(x, 4.37, z) for x, z in ring(0.70)], None, normal=out, angle=40, soot=0.05, tint=0.8))
    top = orient(Part([(x, 4.51, z) for x, z in ring(0.66)[:8]] + [(0, 4.60, 0)], [(i, (i + 1) % 8, 8) for i in range(8)], 'core', angle=20, tint=1.0, wear=0.8), (0, 1, 0))
    top.pale = 0.9
    p.add(top)
    p.add(loose(r, [(0.10, 4.55, 0.05, 0.26), (-0.22, 4.54, 0.10, 0.18), (0.02, 4.54, -0.24, 0.16)]))
    for i, h in enumerate((0.50, 0.26, 0.42, 0.18)):                               # what is left of the ribs
        b = stone((0.20, h, 0.24), r, bevel=0, chips=2, chipsize=0.18, drop=('-y',), layer='flag', soot=0.12, uvoff=(r.random(), 0))
        b.v[:, 2] += (b.v[:, 1] + h / 2) ** 2 * 0.6
        b.pale = 0.45
        p.add(b, m=xf((0, 4.50 + h / 2, 0), ry=90 * i + 8) @ xf((0, 0, 0.38)))
    return p


def broken_off(q, where):
    """The faces where a drum came apart show what is inside it."""
    fn, _ = face_normals(q.v, q.f)
    m = where(q.v[q.f].mean(1)) & (fn[:, 1] > 0.35)
    return [Part(q.v, q.f[~m], q.layer, n=q.n, tint=q.tint, wear=q.wear, soot=q.soot), Part(q.v, q.f[m], 'core', n=q.n, tint=0.8, wear=0.6)]


def pillar_broken():
    r = rng_of(1511)
    p = Piece('pillar_broken', ao_reach=0.8)
    p.add(heart(1517))
    base_of(r, p)
    ph = r.uniform(0, 6, 3)
    slant = lambda x, z: 1.98 + 0.62 * x - 0.42 * z + 0.10 * np.sin(x * 11 + ph[0]) + 0.08 * np.sin(z * 13 + ph[1])
    F = shaft(r, 0.40, 2.6, vox=0.028, joints=(1.18,), slant=slant, scars=7)
    p.add(broken_off(F.mesh(760, layer='flag', tint=0.55, cut=lambda v: v[:, 1] < 0.42, wear=1.0), lambda v: v[:, 1] - slant(v[:, 0], v[:, 2]) > -0.09))
    F2 = shaft(rng_of(1513), 0.0, 0.92, vox=0.034, slant=lambda x, z: 0.80 + 0.5 * x + 0.1 * np.sin(z * 14), scars=4)
    p.add(F2.mesh(300, layer='flag', tint=0.4, wear=1.0), m=xf((1.02, 0.40, 0.34), ry=-24) @ xf(rx=86) @ xf((0, -0.45, 0)))
    p.add(loose(r, [(0.55, 0.05, 0.92, 0.30), (1.02, 0.04, -0.22, 0.25), (0.28, 0.03, 1.08, 0.18), (1.40, 0.03, 0.80, 0.22), (0.80, 0.02, -0.52, 0.14)]))
    return p


# ---- built into the wall --------------------------------------------------------------------------------------------------------------

def slab_face(j, w, h, r, z=0.0, soot=0.1, tint=0.6):
    """One of the three memorial slabs, as a relief: j 0 the sitter, 1 the linnet, 2 the hands."""
    y0 = CARVED['slabs'][0]
    u0 = j * 2 / 3
    H = lambda x, y: sample('carved', (u0 + (x / w + 0.5) * 2 / 3) / 2, (y0 + (1 - y / h) * 0.9) / 2)
    fx = [(x, y) for x in (-w / 2, 0, w / 2) for y in (0, h)] + [(s * w / 2, h / 2) for s in (-1, 1)]
    P, f = terra(-w / 2, w / 2, 0, h, H, 78, fx, step=0.016)
    v = np.stack([P[:, 0], P[:, 1], z + 1.5 * H(P[:, 0], P[:, 1])], 1)
    uv = np.stack([(u0 + (P[:, 0] / w + 0.5) * 2 / 3) / 2, (y0 + (1 - P[:, 1] / h) * 0.9) / 2], 1)
    n = np.tile((0.0, 0.0, 1.0), (len(P), 1))
    out = [orient(Part(v, f, 'carved', uv=uv[f], n=n, wear=0, soot=soot, tint=tint), (0, 0, 1))]
    e = 0.012
    for a, b in (((-w / 2, 0), (-w / 2, h)), ((-w / 2, h), (w / 2, h)), ((w / 2, h), (w / 2, 0))):
        q = quad((*a, z + e), (*b, z + e), (*b, z - 0.12), (*a, z - 0.12), 'flag', soot=soot)
        out.append(orient(q, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, 0)))
    return out


def memorial_of(name, seed, j):
    """A stone for one of them, leaning against the wall, and the candle ends of whoever still came."""
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    m = xf((0, 0.0, 0.20), rx=-7, rz=(2.5, -3, 1.5)[j])
    p.add(slab_face(j, 0.92, 1.36, r), m=m)
    F = Field((-0.75, -0.05, -0.05), (0.75, 0.42, 0.80), 0.021)
    spots = [(-0.40, 0.38, 0.20, 0.045), (-0.26, 0.50, 0.11, 0.050), (0.30, 0.42, 0.26, 0.042), (0.44, 0.34, 0.12, 0.048), (0.12, 0.52, 0.08, 0.045)]
    F.ellipsoid((-0.32, 0, 0.42), (0.30, 0.055, 0.22), 0.06)
    F.ellipsoid((0.32, 0, 0.42), (0.32, 0.05, 0.22), 0.06)
    tips = [candle(F, r, x, z, h, k, y0=0.02, drips=3, k=0.02) for x, z, h, k in spots]
    p.add(F.mesh(420, layer='wax', tint=0.5, cut=ground, emit=glow([tips[0], tips[2]], 0.55, 0.10)))
    settle(p)
    for i, t in enumerate(tips):
        p.add(wick(*t))
        if i in (0, 2):
            p.flame(t[0], t[1] + 0.04, t[2])
    p.add(loose(r, [(0.56, 0.02, 0.22, 0.17), (-0.58, 0.02, 0.26, 0.14)]))
    return p


def memorial_a():
    return memorial_of('memorial_a', 1601, 0)


def memorial_b():
    return memorial_of('memorial_b', 1607, 2)


def arched(name, seed, foot, inner):
    """A wall with a pointed recess in it; inner(p, r) says what is in there."""
    w, spring, rad, sill = 0.50, 1.75, 1.05, 0.62
    band = 0.15
    half = lambda y, o=0.0: np.array([arch_x(w + o, spring, rad + o, t) for t in np.atleast_1d(y)])
    hole = lambda x, y: (np.asarray(y) > sill - 0.03) & (np.abs(x) < half(y, band - 0.02))
    path = [(-w, sill)] + pointed(w, spring, rad, 5) + [(w, sill)]
    wide = [(-w - band, sill)] + pointed(w + band, spring, rad + band, 6) + [(w + band, sill)]
    rim = [(x, y) for x, y in wide] + [(-w - band, 1.2), (w + band, 1.2), (0, sill - 0.03), (-0.3, sill - 0.03), (0.3, sill - 0.03)]

    def more(p, r, h):
        n = len(path)
        P = A(path)
        t = np.gradient(P, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        nn = np.stack([-t[:, 1], t[:, 0]], 1)
        nn[int(np.argmax(P[:, 1]))] = (0, 1.28)
        # over the edge of the wall, a roll, a hollow, and into the depth
        prof = [(band, -0.02), (band * 0.93, 0.055), (0.05, 0.050), (0.0, 0.0), (0.0, -0.40)]
        ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        V, UV, F = [], [], []
        ts = [0.0, 0.35, 0.80, 1.0]
        for i in range(n):
            for j, (o, z) in enumerate(prof):
                q = P[i] + nn[i] * o
                V.append((q[0], q[1], z + (0 if j in (0, 4) else -abs(r.normal(0, 0.006)))))
                y0, y1 = CARVED['string']
                UV.append((ln[i] / 2, (y0 + (y1 - y0) * ts[min(j, 3)]) / 2))
        m = len(prof)
        for i in range(n - 1):
            for j in range(m - 2):
                a = i * m + j
                F += [(a, a + 1, a + m + 1), (a, a + m + 1, a + m)]
        F = A(F)
        q = Part(V, F, 'carved', uv=A(UV)[F], angle=50, tint=0.6, soot=SMOKE, wear=0.4)
        fn, fa = face_normals(q.v, q.f)
        if (fn[:, 2] * fa).sum() < 0:
            q.f, q.uv = q.f[:, ::-1], q.uv[:, ::-1]
        p.add(q)
        F = A([t for i in range(n - 1) for t in ((i * m + 3, i * m + 4, (i + 1) * m + 4), (i * m + 3, (i + 1) * m + 4, (i + 1) * m + 3))])
        q = Part(V, F, 'flag', angle=40, soot=0.25, tint=0.4)
        c = A([0, 1.4, 0])
        fn, fa = face_normals(q.v, q.f)
        if (((c - q.v[q.f].mean(1)) * fn)[:, :2].sum(1) * fa).sum() < 0:
            q.f = q.f[:, ::-1]
        p.add(q)
        B = [(x, y) for x, y in path]                         # its back
        v = [(x, y, -0.40) for x, y in B] + [(0, 1.4, -0.40)]
        f = A([(i, (i + 1) % len(B), len(B)) for i in range(len(B))])
        uv = A([((x + 1) / 2, 1 - y / 2) for x, y, _ in v])
        p.add(orient(Part(v, f, 'wall_foot2', uv=uv[f], n=np.tile((0, 0, 1.0), (len(v), 1)), wear=0, soot=0.45, tint=0.3), (0, 0, 1)))
        p.add(stone((1.42, 0.12, 0.62), r, bevel=0.02, chips=2, chipsize=0.10, drop=('-z', '-y'), layer='flag', uvoff=(0.2, 0.7), tint=0.7), m=xf((0, sill - 0.045, -0.13)))
        inner(p, r, sill)
    return built(name, seed, foot, lambda x, y: 0.0 if y < 3.4 else 0.5, hole=hole, rim=rim, want=(90, 95), more=more)


def ends_in(p, r, y, spots, tris, lit, z0=-0.40):
    """Ends of candles on a sill, and what ran from them over its edge."""
    F = Field((-0.55, y - 0.55, -0.42), (0.55, y + 0.50, 0.42), 0.020)
    for x, z, h, k in spots:
        F.ellipsoid((x, y, z), (0.13, 0.03, 0.11), 0.05)
    tips = [candle(F, r, x, z, h, k, y0=y, drips=3, k=0.02) for x, z, h, k in spots]
    for x, L, k in ((-0.30, 0.34, 0.026), (-0.19, 0.18, 0.020), (0.10, 0.42, 0.030), (0.24, 0.22, 0.022)):
        F.run([(x, y, 0.06), (x, y + 0.006, 0.165), (x, y - 0.05, 0.195), (x + 0.01, y - L, 0.150)], k * 0.8, k, 1.45, 0.04)
    p.add(F.mesh(tris, layer='wax', tint=0.5, cut=lambda v: v[:, 1] < y - 0.52, emit=glow([tips[i] for i in lit], 0.55, 0.10) if lit else 0))
    for i, t in enumerate(tips):
        p.add(wick(*t))
        if i in lit:
            p.flame(t[0], t[1] + 0.04, t[2])


def wall_arch():
    def inner(p, r, y):
        p.add(slab_face(1, 0.66, 1.24, r, soot=0.18), m=xf((0, y + 0.03, -0.30), rx=-4))
        ends_in(p, r, y + 0.015, [(-0.32, -0.06, 0.17, 0.040), (-0.20, 0.03, 0.09, 0.044), (0.24, 0.0, 0.22, 0.038), (0.34, -0.08, 0.10, 0.044)], 420, ())
    return arched('wall_arch', 1701, 'wall_foot', inner)


# ---- underfoot, wherever the floor is not laid stone by stone (world/paving.ts) ---------------------------------------------------------

def flags(r, x0, z0, x1, z1, rows=3, sunk=0.16):
    """Worn flags in uneven courses over a rectangle. The outer edges are straight, for the next piece; inside no joint is."""
    out = []
    cut = np.sort(np.concatenate([[0, 1], (np.arange(1, rows) + r.uniform(-0.16, 0.16, rows - 1)) / rows]))
    zs = z0 + (z1 - z0) * cut
    wave = {}
    at = lambda x, k: zs[k] if k in (0, rows) else zs[k] + 0.030 * math.sin(x * 2.6 + 9 * k + wave.setdefault(k, r.uniform(0, 6)))
    for k in range(rows):
        xs = [x0]
        while x1 - xs[-1] > 0.95:
            xs.append(xs[-1] + r.uniform(0.42, 0.98))
        if x1 - xs[-1] < 0.30:
            xs.pop()
        xs.append(x1)
        lean = [0 if i in (0, len(xs) - 1) else r.uniform(-0.05, 0.05) for i in range(len(xs))]
        for i in range(len(xs) - 1):
            a, b = xs[i], xs[i + 1]
            g = 0.007
            P = [(a - lean[i] + g, at(a, k) + g), (b - lean[i + 1] - g, at(b, k) + g), (b + lean[i + 1] - g, at(b, k + 1) - g), (a + lean[i] + g, at(a, k + 1) - g)]
            top = -0.004 - r.uniform(0, 0.010) - (r.uniform(0.012, 0.024) if r.random() < sunk else 0)
            ang, o = r.uniform(0, 6.28), r.random(2)
            uv = lambda q, c=math.cos(ang) / 2, s=math.sin(ang) / 2, o=o: np.stack([q[:, 0] * c - q[:, 1] * s + o[0], q[:, 0] * s + q[:, 1] * c + o[1]], 1)
            parts = [P]
            if (b - a) > 0.62 and r.random() < 0.25:         # split, and each half has gone its own way
                t, u = r.uniform(0.35, 0.65), r.uniform(0.35, 0.65)
                p = lambda i, j, t: tuple(A(P[i]) + (A(P[j]) - A(P[i])) * t)
                parts = [[P[0], p(0, 1, t - 0.008), p(3, 2, u - 0.008), P[3]], [p(0, 1, t + 0.008), P[1], P[2], p(3, 2, u + 0.008)]]
            shade = r.uniform(0, 0.55)
            for q in parts:
                s = panel_stone(q, top - r.uniform(0, 0.006), -0.050, r, bevel=0.020, chip=0.22, nick=0.10, tilt=0.005, bulge=-0.004, uvmap=uv, plane='xz', layer='flag', soot=shade, tint=r.random())
                s.wear = 0.5
                out.append(s)
    return out


def earth_under():
    return quad((-1, -0.046, -1), (-1, -0.046, 1), (1, -0.046, 1), (1, -0.046, -1), 'grit', wear=0, soot=0.2, tint=0.4)


def floor_of(name, seed, rows=3):
    p = Piece(name, ground=False, tile='floor', ao_reach=0.30, ao_power=0.7)
    return p.add(flags(rng_of(seed), -1, -1, 1, 1, rows), orient(earth_under(), (0, 1, 0)))


def floor_a():
    return floor_of('floor_a', 1801)


def floor_b():
    return floor_of('floor_b', 1811, 2)


def ledger(name, seed, stones):
    """Slabs over graves among the flags: (slab, x, z, half width, half length). Whose they were has been scraped off."""
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.30, ao_power=0.7)
    p.add(orient(earth_under(), (0, 1, 0)))
    x = -1.0
    for j, cx, cz, a, b in stones:
        if cx - a - x > 0.08:
            p.add(flags(r, x, -1, cx - a, 1, 3))
        u0, y0 = j * 2 / 3, CARVED['slabs'][0]
        P = [(cx - a + 0.008, cz - b + 0.008), (cx + a - 0.008, cz - b + 0.008), (cx + a - 0.008, cz + b - 0.008), (cx - a + 0.008, cz + b - 0.008)]
        uv = lambda q, u0=u0, y0=y0, cx=cx, cz=cz, a=a, b=b: np.stack([(u0 + 0.012 + ((q[:, 0] - cx) / a * 0.5 + 0.5) * 0.643) / 2, (y0 + 0.012 + ((q[:, 1] - cz) / b * 0.5 + 0.5) * 0.876) / 2], 1)
        s = panel_stone(P, -0.004, -0.050, r, bevel=0.018, chip=0.3, nick=0, tilt=0.004, bulge=-0.006, uvmap=uv, plane='xz', layer='carved', tint=r.uniform(0.3, 0.8), soot=r.uniform(0.05, 0.3))
        s.wear = 0.4
        p.add(s)
        for z0, z1 in ((-1, cz - b), (cz + b, 1)):
            if z1 - z0 > 0.08:
                p.add(flags(r, cx - a, z0, cx + a, z1, 1))
        x = cx + a
    if 1 - x > 0.08:
        p.add(flags(r, x, -1, 1, 1, 3))
    return p


def floor_c():
    return ledger('floor_c', 1821, [(2, 0.06, -0.06, 0.50, 0.72)])


def floor_name():
    return ledger('floor_name', 1823, [(0, -0.50, -0.10, 0.46, 0.66), (1, 0.50, 0.10, 0.46, 0.66)])


def floor_board():
    """A ringers' floor: boards on joists, one gone, one broken, and what birds leave under where they sit."""
    r = rng_of(1831)
    p = Piece('floor_board', ground=False, tile='floor', ao_reach=0.30, ao_power=0.8)
    p.add(orient(earth_under(), (0, 1, 0)))
    x = -1.0
    ws = [0.22, 0.20, 0.24, 0.185, 0.22, 0.20, 0.24, 0.185, 0.31]
    for i, (w, st) in enumerate(zip(ws, ('plank0', 'plank1', 'plank2', 'plank3', 'plank0', 'plank1', 'plank2', 'plank3', 'plank2'))):
        c = x + w / 2
        x += w
        runs = [(-1, 1)] if i not in (3, 6) else [(-1, r.uniform(-0.2, 0.1))] if i == 3 else [(-1, -0.32), (0.05, 1)]
        for a, b in runs:
            p.add(board((c, -0.020 - r.uniform(0, 0.007), a), (c, -0.020 - r.uniform(0, 0.007), b), w - 0.008, 0.028, r, st, 'rail0', up=(0, 1, 0), drop=True, ends=False, soot=r.uniform(0, 0.4)))
    for z in (-0.55, 0.55):
        p.add(board((-1, -0.042, z), (1, -0.042, z), 0.12, 0.02, r, 'beam0', 'rail0', up=(0, 1, 0), drop=True, ends=False, soot=0.6))
    for k in range(9):
        cx, cz, q = r.uniform(-0.85, 0.85), r.uniform(-0.85, 0.85), r.uniform(0.015, 0.055)
        a = np.arange(6) * PI / 3 + r.uniform(0, 1)
        d = q * r.uniform(0.6, 1.3, 6)
        v = [(cx + math.sin(t) * e, -0.0045, cz + math.cos(t) * e) for t, e in zip(a, d)] + [(cx, -0.003, cz)]
        s = orient(Part(v, [(i, (i + 1) % 6, 6) for i in range(6)], 'cloth_bone', half=0, wear=0, tint=1.0, angle=80), (0, 1, 0))
        s.pale = 0.8
        p.add(s)
    return p


MASONRY = [floor_a, floor_b, floor_c, wall_a, wall_b, wall_c, wall_arch, wall_low, wall_low_b, wall_low_c, corner, corner_low, pillar, pillar_broken, table, table_b, bench, crate, crate_b, crate_c, barrel, barrel_b, barrel_c, mould_rack, mould_rack_b,
           ladder, hoist, memorial_a, memorial_b]
MASONRY_LIMIT = dict(floor_a=230, floor_b=200, floor_c=230, wall_a=700, wall_b=700, wall_c=800, wall_arch=1500, wall_low=640, wall_low_b=640, wall_low_c=640, corner=420, corner_low=380, pillar=1500, pillar_broken=1550, table=340, table_b=300, bench=140, crate=200, crate_b=330, crate_c=220,
                     barrel=280, barrel_b=400, barrel_c=400, mould_rack=1150, mould_rack_b=1150, ladder=140, hoist=520, memorial_a=720, memorial_b=720)
