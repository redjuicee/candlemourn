"""The Long Field: stubble and trodden earth, hawthorn hedges, a brick barn, ricks, hurdles, and what the harvest left standing.

Built and packed by kit.py --field into kit_field.glb. Wall pieces keep the abbey's grid (2 m long, 0.5 m deep, face towards +z,
origin at the foot of the face). Whatever is thin and pale is lit as if it stood for the tuft it is part of: its normals look up."""
import math

import numpy as np
from kit_house import CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, cloth, sheet
from kit_props import wood
from kit_stone import orient, quad, rect
from kit_weir import boards, bumpy, lantern, pebble, rope
from mesh import A, PI, Part, Piece, lathe, rng_of, slab_cut, stone, tube, xf

LINES = [-1.0, -0.72, -0.43, -0.15, 0.12, 0.41, 0.70, 1.0]


def oak(l, h, w, r, **kw):
    kw.setdefault('layer', 'board')
    return wood(l, h, w, r, **kw)


def upright(h, w, d, r, drop=(), **kw):
    """An upright timber, foot at the origin, grain along it."""
    return oak(h, w, d, r, drop=drop, **kw).moved(xf((0, h / 2, 0), rz=90))


def pole(h, r0, r1, foot=0.0, sides=6, layer='board', **kw):
    return lathe([(r0, foot), (r0 * 0.97, foot + (h - foot) * 0.5), (r1, h - 0.03), (0.0, h)], sides, layer, uvrot=90, angle=50, **kw)


UP = A([0.12, 0.98, 0.16])


def up_from(d, k=0.5):
    n = A(d, float) * k + A([0.1, 0.9, 0.1])
    return n / np.linalg.norm(n)


def blade(pts, w0, w1, side, n, layer='straw', two=False, **kw):
    """A ribbon with a normal of its own. Straw runs along it."""
    pts, side = A(pts, float), A(side, float) / np.linalg.norm(side)
    m = len(pts)
    v = []
    for i, q in enumerate(pts):
        w = w0 + (w1 - w0) * i / (m - 1)
        v += [q - side * w / 2, q + side * w / 2]
    f = A([t for i in range(m - 1) for t in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    o = kw.pop('at', (0.0, 0.0))
    uv = A([(o[0] + L[k // 2] / 2, o[1] + (0.010 if k % 2 else 0.0)) for k in range(2 * m)])
    kw.setdefault('wear', 0)
    nn = np.tile(n, (2 * m, 1))
    q = orient(Part(v, f, layer, uv=uv[f], n=nn, **kw), n)
    if not two:
        return [q]
    return [q, Part(q.v, q.f[:, ::-1], layer, uv=q.uv[:, ::-1], n=nn, **kw)]


def straws(r, n, x0, x1, z0, z1, y=0.012, l=(0.15, 0.4)):
    """Loose ones, lying."""
    out = []
    for _ in range(n):
        x, z, a, L = r.uniform(x0, x1), r.uniform(z0, z1), r.uniform(0, 2 * PI), r.uniform(*l)
        d = A([math.sin(a), 0, math.cos(a)])
        out += blade([A([x, y, z]) - d * L / 2, A([x, y + r.uniform(0, 0.02), z]) + d * L / 2], 0.016, 0.012, (d[2], 0, -d[0]), UP, tint=r.random(), at=(r.random(), r.random()))
    return out


# floors ----------------------------------------------------------------------------------------------------------
# They are never turned (Masonry.rows), so the rows of a field run on, and a stalk only needs the side the camera sees.

CAM = A([1, 0, -1.0]) / math.sqrt(2)


def stubble(name, seed, gone=0.08, green=0.0):
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.12, ao_power=0.6)
    p.add(bumpy(r, 4, 0.014, 0.0, 'earth', tint=0.9))
    for j in range(7):
        z = -1 + (j + 0.5) * 2 / 7
        # What was trodden down along the row, as an uneven band of straw. It ends as it began, so that rows run on.
        xs = np.linspace(-1, 1, 6)
        w = r.uniform(0.045, 0.085, 6) * (1 - gone * 0.9)
        w[-1] = w[0] = 0.06 * (1 - gone * 0.9)
        dz = r.uniform(-0.018, 0.018, 6)
        dz[0] = dz[-1] = 0
        v = [(x, 0.017, z + d + s * k) for x, k, d in zip(xs, w, dz) for s in (1, -1)]
        f = [t for i in range(5) if r.random() > 0.22 + gone for t in ((2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1))]
        if f:
            p.add(orient(Part(v, f, 'straw', tint=r.uniform(0.2, 0.9), soot=r.uniform(0.08, 0.34), wear=0, angle=80, uvoff=(r.random(), r.random())), (0, 1, 0)))
        for i in range(15):
            x = -0.94 + 0.134 * i + r.uniform(-0.035, 0.035)
            if r.random() < gone:
                continue
            h, w1 = r.uniform(0.12, 0.23), r.uniform(0.05, 0.085)
            q = A([x, 0.0, z + r.uniform(-0.03, 0.03)])
            top = q + A([r.uniform(-0.04, 0.04), h, r.uniform(-0.04, 0.04)])
            g = r.random() < green
            p.add(blade([q, top], w1 * 0.5, w1, CAM, up_from((r.uniform(-1, 1), 0, r.uniform(-1, 1)), 0.35), tint=r.uniform(0.5, 1), at=(r.random(), r.random()),
                        layer='cloth_bone' if g else 'straw', dye=GREEN if g else 0, soot=lambda v, y0=h: np.clip(0.50 - v[:, 1] / y0 * 0.75, 0, 0.5)))
    return p.add(straws(r, 20, -0.9, 0.9, -0.9, 0.9, 0.026))


def stubble_a():
    return stubble('stubble_a', 2003)


def stubble_b():
    return stubble('stubble_b', 2011, 0.2, 0.12)


def stubble_c():
    """Where somebody has walked."""
    r = rng_of(2017)
    p = stubble('stubble_c', 2017, 0.5, 0.05)
    return p.add(pebble(r, 0.42, -0.3, 0.12, layer='rough'), straws(r, 8, -0.8, 0.8, -0.8, 0.8, 0.02))


def track_a():
    r = rng_of(2027)
    p = Piece('track_a', ground=False, tile='floor', ao_reach=0.2, ao_power=0.7)
    return p.add(bumpy(r, 6, 0.020, 0.0, 'earth', tint=0.75), straws(r, 9, -0.8, 0.8, -0.8, 0.8, 0.022))


def track_b():
    r = rng_of(2029)
    p = Piece('track_b', ground=False, tile='floor', ao_reach=0.2, ao_power=0.7)
    p.add(bumpy(r, 6, 0.026, 0.0, 'earth', tint=0.4))
    for x, z, s in ((-0.55, -0.4, 0.2), (-0.36, -0.55, 0.12), (0.6, 0.5, 0.15)):
        p.add(pebble(r, x, z, s, layer='rough'))
    for k in range(3):
        p.add(grass(r, r.uniform(-0.7, 0.7), r.uniform(-0.7, 0.7), 5, 0.14, 0.07))
    return p


def grass(r, x, z, n, h, spread, dye=GREEN, lean=0.4, soot=0.18):
    out = []
    for _ in range(n):
        a, q = r.uniform(0, 2 * PI), spread * math.sqrt(r.random())
        d = A([math.sin(a), 0, math.cos(a)])
        b = A([x, -0.01, z]) + d * q
        L = h * r.uniform(0.6, 1.25)
        tip = b + d * L * lean * r.uniform(0.4, 1.4) + (0, L, 0)
        out += blade([b, (b + tip) / 2 + (0, L * 0.12, 0), tip], 0.022, 0.006, CAM, up_from(d, 0.3), 'cloth_bone', dye=dye if r.random() < 0.7 else MUSTARD, tint=r.uniform(0.3, 1), soot=(lambda s: lambda v: np.clip(s + 0.35 - v[:, 1] / h * 0.4, 0, 0.6))(soot))
    return out


def thresh_a():
    r = rng_of(2039)
    p = Piece('thresh_a', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    p.add(boards(r, LINES, (-0.35, 0.55, -0.7, 0.2, 0.75, -0.15, 0.4), layer='board', wear=0.010), quad((-1, -0.07, 1), (1, -0.07, 1), (1, -0.07, -1), (-1, -0.07, -1), 'earth', soot=1.0, tint=0.0))
    return p.add(straws(r, 12, -0.9, 0.9, -0.9, 0.9, 0.008))


def thresh_b():
    r = rng_of(2053)
    p = Piece('thresh_b', ground=False, tile='floor', ao_reach=0.25, ao_power=0.7)
    p.add(boards(r, LINES, (0.25, -0.5, 0.1, 0.6, -0.3, 0.45, -0.6), layer='board', wear=0.014), quad((-1, -0.07, 1), (1, -0.07, 1), (1, -0.07, -1), (-1, -0.07, -1), 'earth', soot=1.0, tint=0.0))
    return p.add(straws(r, 30, -0.9, 0.9, -0.9, 0.9, 0.010))


# far walls -------------------------------------------------------------------------------------------------------

def leaves(r, n, at, s=(0.10, 0.20), dye=GREEN, soot=lambda y: 0.15, bright=1.0):
    """Leaves in twos, one triangle each, scattered over a surface. at(r) -> point, outward direction. Seen from in front and above only."""
    v, f, uv, nn, so, ti, dy = [], [], [], [], [], [], []
    for i in range(n):
        c, o = at(r)
        o = A(o, float)
        o /= max(np.linalg.norm(o), 1e-6)
        k, dark = (MUSTARD if r.random() < 0.05 else dye), r.uniform(-0.14, 0.14)
        for _ in range(2):
            d = o * 0.5 + r.normal(0, 0.7, 3)
            d /= np.linalg.norm(d)
            n1 = o * 0.8 + (0.15, 0.7, 0.2) + r.normal(0, 0.28, 3)
            n1 /= np.linalg.norm(n1)
            side = np.cross(d, n1)
            side /= max(np.linalg.norm(side), 1e-6)
            L = r.uniform(*s) * 0.95
            w, q = L * r.uniform(0.30, 0.44), c + r.uniform(-0.07, 0.07, 3)
            t = [q - d * L * 0.4 - side * w, q - d * L * 0.4 + side * w, q + d * L * 0.6]
            if np.cross(t[1] - t[0], t[2] - t[0]) @ A([0.5, 0.75, 0.5]) < 0:
                t = [t[1], t[0], t[2]]
            f.append((len(v), len(v) + 1, len(v) + 2))
            v += t
            u = r.random(2) * (0.8, 0.3) + (0.02, 0.54)          # the paler half of the sheet
            uv += [u, u + (0.05, 0), u + (0.025, 0.09)]
            nn += [n1] * 3
            z = float(np.clip(soot(q[1]) + dark, 0, 0.8))
            so += [min(0.85, z + 0.22)] * 2 + [z]
            ti += [r.uniform(0.2, 1) * bright] * 3
            dy.append(k)
    v, f, uv, nn, so, ti, dy = A(v), A(f), A(uv), A(nn), A(so), A(ti), A(dy)
    out = []
    for k in np.unique(dy):
        g = f[dy == k]
        u, x = np.unique(g, return_inverse=True)
        x = x.reshape(-1, 3)
        out.append(Part(v[u], x, 'cloth_bone', uv=uv[u][x], n=nn[u], dye=int(k), soot=(lambda s: lambda _v: s)(so[u]), tint=(lambda s: lambda _v: s)(ti[u]) if False else float(ti[u].mean()), wear=0, angle=80))
    return out


def hedge_core(r, H, depth=0.30, n=6):
    """The dark inside of it, with a wavy outside. Its ends stay where they are, so that lengths meet."""
    prof = [(0.10, 0.0), (0.24, 0.30), (depth, 0.8), (depth * 0.95, H * 0.65), (depth * 0.55, H * 0.92), (-0.15, H), (-0.40, H * 0.9), (-0.5, H * 0.6), (-0.5, 0.0)]
    v, m = [], len(prof)
    xs = np.linspace(-1, 1, n)
    for i, x in enumerate(xs):
        for z, y in prof:
            k = r.uniform(-0.07, 0.07) if 0 < i < n - 1 and y > 0 else 0
            v.append((x, y + (k if y > 0.5 else 0), z + k * 0.7))
    f = [t for i in range(n - 1) for j in range(m - 1) for t in ((i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1), (i * m + j, (i + 1) * m + j + 1, i * m + j + 1))]
    return orient(Part(v, f, 'cloth_bone', dye=GREEN, soot=0.62, tint=0.2, wear=0, angle=80), (0, 0.5, 1))


def hedge_at(H, depth=0.32, gap=None):
    def at(r):
        while True:
            x, t = r.uniform(-1.02, 1.02), r.random()
            if t < 0.72:
                y = 0.22 + (H - 0.25) * r.random()
                k = math.sin(min(1, y / H) * PI * 0.62 + 0.55)
                c, o = A([x, y, depth * k + r.uniform(-0.05, 0.10)]), (r.uniform(-0.3, 0.3), 0.25, 1)
            else:
                c, o = A([x, H + r.uniform(-0.12, 0.16), r.uniform(-0.45, 0.22)]), (r.uniform(-0.3, 0.3), 1, 0.2)
            if gap and gap[0] < c[0] < gap[1] and c[1] < gap[2]:
                continue
            return c, o
    return at


def bank(r, h=0.24, out=0.34, n=6):
    v = []
    xs = np.linspace(-1, 1, n)
    prof = [(out, -0.02), (out * 0.72, h * 0.6), (0.06, h), (-0.3, h)]
    for i, x in enumerate(xs):
        k = r.uniform(-0.05, 0.05) if 0 < i < n - 1 else 0
        v += [(x, y + (k * 0.5 if y > 0 else 0), z + k) for z, y in prof]
    m = len(prof)
    f = [t for i in range(n - 1) for j in range(m - 1) for t in ((i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1), (i * m + j, (i + 1) * m + j + 1, i * m + j + 1))]
    return orient(Part(v, f, 'earth', tint=0.4, soot=0.15, angle=70, wear=0), (0, 0.7, 0.7))


def haws(r, n, at):
    out = []
    for _ in range(n):
        c, o = at(r)
        c = c + A(o, float) / np.linalg.norm(o) * 0.05
        for k in range(3):
            q = c + r.uniform(-0.05, 0.05, 3)
            out.append(lathe([(0.0, -0.022), (0.024, 0.0), (0.0, 0.024)], 4, 'cloth_bone', dye=MADDER, tint=0.8, wear=0, angle=80).moved(xf(q)))
    return out


def hedge(name, seed, H, gap=None, n=330, berries=5):
    r = rng_of(seed)
    p = Piece(name, ground=False, ao_reach=0.5, ao_power=0.8)
    p.add(bank(r), hedge_core(r, H - 0.1))
    at = hedge_at(H, gap=gap)
    p.add(leaves(r, n, at, (0.12, 0.23), soot=lambda y: 0.40 - 0.32 * y / H))
    p.add(haws(r, berries, at))
    for x in (-0.75, -0.1, 0.5):
        p.add(grass(r, x + r.uniform(-0.15, 0.15), 0.30, 7, 0.32, 0.12))
    return p, r


def hedge_a():
    p, r = hedge('hedge_a', 2063, 2.15)
    for x in (-0.6, 0.3):                                       # shoots nobody has cut
        a = r.uniform(-0.2, 0.2)
        p.add(tube([(x, 1.9, 0), (x + a, 2.55, 0.08)], [0.014, 0.006], 3, 'wood', caps=False), leaves(r, 10, lambda r, x=x, a=a: (A([x + a * (t := r.random()), 1.95 + 0.62 * t, 0.08 * t]) + r.normal(0, 0.05, 3), r.normal(0, 1, 3)), (0.10, 0.16)))
    return p


def hedge_b():
    """A place where sheep, or a boy, got through, and the hurdle that stopped it."""
    p, r = hedge('hedge_b', 2069, 2.0, gap=(-0.45, 0.42, 1.0), n=300, berries=7)
    for i in range(5):
        x = -0.4 + 0.2 * i
        p.add(pole(1.05 + r.uniform(-0.08, 0.08), 0.026, 0.02, 0, 5, 'wood', tint=r.random()).moved(xf((x, 0.1, 0.36), rx=-4, rz=r.uniform(-3, 3))))
    p.add(weave(r, -0.46, 0.46, 0.26, 1.02, 7, 5).copy_moved(xf((0, 0, 0.36), rx=-4)))
    return p


class Many(list):
    def copy_moved(self, m):
        return Many(q.moved(m) for q in self)


def weave(r, x0, x1, y0, y1, rows, stakes, both=False, layer='wood'):
    """Split hazel in and out of the stakes, as ribbons."""
    out = Many()
    n = stakes * 2
    xs = np.linspace(x0, x1, n + 1)
    h = (y1 - y0) / rows
    for j in range(rows):
        y = y0 + h * (j + 0.5)
        v = []
        for i, x in enumerate(xs):
            z = 0.042 * math.cos(PI * i / 2 + PI * (j % 2)) if i % 2 == 0 else 0.0
            dy = r.uniform(-0.008, 0.008)
            v += [(x, y - h * 0.46 + dy, z), (x, y + h * 0.10 + dy, z + 0.018), (x, y + h * 0.46 + dy, z)]
        f = [t for i in range(n) for k in (0, 1) for t in ((3 * i + k, 3 * i + 3 + k, 3 * i + 4 + k), (3 * i + k, 3 * i + 4 + k, 3 * i + 1 + k))]
        q = orient(Part(v, f, layer, tint=r.random(), angle=70, wear=0.4, uvoff=(r.random(), r.random())), (0, 0, 1))
        out.append(q)
        if both:
            w = q.v.copy()
            w[:, 2] = w[:, 2] - 0.022 * (np.arange(len(w)) % 3 == 1) * 2
            out.append(Part(w, q.f[:, ::-1], layer, tint=q.tint, angle=70, wear=0.4, uvoff=q.uvoff))
    return out


DAMP = lambda v: np.clip(0.42 - v[:, 1] * 0.5, 0, 0.42) + 0.22 * np.clip((v[:, 1] - 2.4) / 0.6, 0, 1)


def brickface(r, x0, y0, x1, y1, z=0.0, n=3, soot=DAMP):
    """A stretch of brickwork, bellied a little between its ends."""
    xs, ys = np.linspace(x0, x1, n + 1), np.linspace(y0, y1, max(2, int((y1 - y0) / 0.6)) + 1)
    v = [(x, y, z + (r.uniform(-0.012, 0.018) if 0 < i < n and 0 < j < len(ys) - 1 else 0)) for j, y in enumerate(ys) for i, x in enumerate(xs)]
    m = n + 1
    f = [t for j in range(len(ys) - 1) for i in range(n) for t in ((j * m + i, j * m + i + 1, j * m + i + m + 1), (j * m + i, j * m + i + m + 1, j * m + i + m))]
    return Part(v, f, 'redbrick', soot=soot, tint=r.random(), angle=70, wear=0)


def brick(r, x, y, z, a=0, **kw):
    return stone((0.222, 0.077, 0.11), r, bevel=0.008, chips=1, chipsize=0.04, layer='redbrick', uvoff=(r.random(), r.random()), **kw).moved(xf((x, y, z), ry=a))


EAVES = 2.72


def barn_roof(p, r, sag=0.0):
    """Thatch that has gone in the middle, coming down over the wall."""
    p.add(oak(2.0, 0.18, 0.14, r, bevel=0.014, drop=('+x', '-x', '-z'), soot=0.25), m=xf((0, EAVES - 0.02, 0.04)))
    prof = [(0.05, EAVES + 0.02), (0.47, EAVES - 0.12), (0.52, EAVES + 0.02), (0.40, EAVES + 0.20), (0.05, EAVES + 0.52), (-0.5, EAVES + 0.98)]
    xs = np.linspace(-1, 1, 7)
    v, m = [], len(prof)
    for i, x in enumerate(xs):
        k = 0 if i in (0, 6) else 1
        for j, (z, y) in enumerate(prof):
            v.append((x, y + k * r.uniform(-0.03, 0.03) - sag * math.cos(x * PI / 2) * (j > 1), z + k * r.uniform(-0.025, 0.025)))
    f = [t for i in range(6) for j in range(m - 1) for t in ((i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1), (i * m + j, (i + 1) * m + j + 1, i * m + j + 1))]
    p.add(orient(Part(v, f, 'straw', uvrot=90, angle=65, wear=0, tint=0.45, soot=lambda q: np.clip(0.5 - (q[:, 1] - EAVES + 0.12) * 2.2, 0.08, 0.6)), (0, 0.6, 0.7)))
    for i in range(26):                                         # the fringe
        x, L = r.uniform(-0.98, 0.98), r.uniform(0.10, 0.26)
        q = A([x, EAVES - 0.02, 0.50])
        p.add(blade([q + (0, 0.10, -0.02), q + (r.uniform(-0.03, 0.03), -L, r.uniform(-0.01, 0.05))], 0.05, 0.015, (1, 0, 0), up_from((0, 0, 1), 1.0), tint=r.random(), at=(r.random(), r.random()), soot=0.25))
    for y, z in ((EAVES + 0.30, 0.305), (EAVES + 0.62, -0.06)):    # hazel rods that hold it
        p.add(tube([(-1, y, z), (0, y + 0.012, z), (1, y, z)], 0.017, 3, 'wood', caps=False))
    p.add(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, EAVES + 0.95, -0.5), (1, EAVES + 0.95, -0.5), 'redbrick', soot=0.4))


def plinth(p, r):
    p.add(stone((2.0, 0.34, 0.16), r, bevel=0.03, chips=2, chipsize=0.1, drop=('-y', '-z', '+x', '-x'), layer='redbrick').moved(xf((0, 0.17, 0.03))))


def barn_wall_a():
    r = rng_of(2081)
    p = Piece('barn_wall_a', tile='wall')
    p.add(brickface(r, -1, 0.3, 1, EAVES))
    plinth(p, r)
    barn_roof(p, r)
    for x, y in ((-0.55, 1.35), (0.33, 0.9), (0.62, 1.9), (-0.2, 2.2)):
        p.add(brick(r, x, y, 0.0, 0, drop=('-z',)))
    p.add(tube([(0.72, 1.72, 0.0), (0.72, 1.72, 0.10), (0.72, 1.80, 0.12)], 0.016, 4, 'iron'))
    return p.add(grass(r, -0.5, 0.18, 7, 0.3, 0.1), grass(r, 0.6, 0.18, 6, 0.24, 0.1), straws(r, 8, -0.9, 0.9, 0.12, 0.3, 0.02))


def barn_wall_b():
    """Three slits for the corn to breathe through, and an owl's hole."""
    r = rng_of(2083)
    p = Piece('barn_wall_b', tile='wall')
    w, y0, y1 = 0.055, 1.0, 1.95
    xs = [-1, -0.55 - w, -0.55 + w, -w, w, 0.55 - w, 0.55 + w, 1]
    for a, b in zip(xs[0::2], xs[1::2]):
        p.add(brickface(r, a, y0, b, y1, n=1))
    p.add(brickface(r, -1, 0.3, 1, y0), brickface(r, -1, y1, 1, EAVES))
    for x in (-0.55, 0, 0.55):
        p.add(quad((x - w, y0, -0.16), (x + w, y0, -0.16), (x + w, y1, -0.16), (x - w, y1, -0.16), 'iron', soot=1.0, tint=0, wear=0))
        for s in (-1, 1):
            p.add(orient(quad((x + s * w, y0, 0), (x + s * w, y0, -0.16), (x + s * w, y1, -0.16), (x + s * w, y1, 0), 'redbrick', soot=0.45, uvrot=0), (-s, 0, 0)))
        p.add(orient(quad((x - w, y0, 0), (x + w, y0, 0), (x + w, y0, -0.16), (x - w, y0, -0.16), 'redbrick', soot=0.1), (0, 1, 0)))
    plinth(p, r)
    barn_roof(p, r)
    return p.add(straws(r, 10, -0.9, 0.9, 0.12, 0.3, 0.02), grass(r, 0.1, 0.18, 6, 0.26, 0.1))


def barn_wall_c():
    """Boarded between two posts, where the brick was given up."""
    r = rng_of(2087)
    p = Piece('barn_wall_c', tile='wall')
    p.add(brickface(r, -1, 0.3, 1, 0.9))
    plinth(p, r)
    p.add(quad((-1, 0.85, -0.05), (1, 0.85, -0.05), (1, EAVES, -0.05), (-1, EAVES, -0.05), 'iron', soot=1.0, tint=0, wear=0))
    p.add(oak(2.0, 0.12, 0.14, r, bevel=0.012, drop=('+x', '-x', '-z')), m=xf((0, 0.94, 0.03)))
    n = 9
    for i in range(n):
        if i == 5:
            continue
        x, b = -1 + (i + 0.5) * 2 / n, 0.105
        p.add(slab_cut(rect(-b, 0, b, EAVES - 1.0), -0.02, 0.012, 'board', bevel=0.006, back=False, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=0.05), m=xf((x, 1.0, r.uniform(-0.008, 0.01)), rz=r.uniform(-0.8, 0.8) if i != 7 else -4))
    for x in (-0.94, 0.94):
        p.add(upright(EAVES, 0.13, 0.13, r, drop=('+x', '-x', '-z'), bevel=0.012), m=xf((x, 0, 0.03)))
    barn_roof(p, r)
    return p.add(straws(r, 8, -0.9, 0.9, 0.12, 0.3, 0.02))


def barn_wall_d():
    """Where the roof came in. The wall has been going since, a brick at a time."""
    r = rng_of(2088)
    p = Piece('barn_wall_d', tile='wall')
    plinth(p, r)
    top, x = [], -1.0
    y = 1.95
    while x < 1 - 1e-6:
        x1 = min(1.0, x + r.uniform(0.18, 0.42))
        if 1 - x1 < 0.12:
            x1 = 1.0
        top.append((x, x1, y if x > -0.99 and x1 < 0.99 else 1.95))
        x, y = x1, float(np.clip(y + r.choice([-2, -1, 1, 2]) * 0.077, 1.45, 2.3))
    for x0, x1, y in top:
        p.add(orient(quad((x0, 0.3, 0), (x1, 0.3, 0), (x1, y, 0), (x0, y, 0), 'redbrick', soot=DAMP, tint=0.5, wear=0), (0, 0, 1)), orient(quad((x0, y, 0), (x1, y, 0), (x1, y, -0.4), (x0, y, -0.4), 'redbrick', tint=0.8, wear=0), (0, 1, 0)))
        p.add(orient(quad((x0, 0.0, -0.4), (x1, 0.0, -0.4), (x1, y, -0.4), (x0, y, -0.4), 'redbrick', soot=0.4, wear=0), (0, 0, -1)))
    for (_, xa, ya), (xb, _, yb) in zip(top, top[1:]):
        p.add(orient(quad((xa, min(ya, yb), 0), (xa, min(ya, yb), -0.4), (xa, max(ya, yb), -0.4), (xa, max(ya, yb), 0), 'redbrick', tint=0.6, wear=0), (1 if ya > yb else -1, 0, 0)))
    for x0, x1, y in top[1:-1:2]:
        p.add(brick(r, (x0 + x1) / 2, y + 0.038, -0.1, r.uniform(-20, 20)))
    for x, z, a in ((-0.5, 0.24, 30), (-0.2, 0.36, 100), (0.5, 0.3, 10), (0.62, 0.2, 65)):
        p.add(brick(r, x, 0.04, z, a))
    p.add(oak(1.5, 0.12, 0.12, r, bevel=0.012), m=xf((0.2, 0.62, 0.30), rz=52, ry=14))
    return p.add(grass(r, -0.75, 0.2, 9, 0.36, 0.12), grass(r, 0.8, 0.2, 8, 0.3, 0.1), grass(r, 0.1, 0.16, 6, 0.3, 0.1))


def rickface(r, H=1.75, n=7, belly=0.16, top=2.75, cut=False):
    prof = [(-0.02, 0.0), (0.05, 0.25), (belly * 0.8, H * 0.55), (belly, H * 0.85), (belly * 0.7, H), (belly + 0.22, H - 0.10), (belly + 0.26, H + 0.04), (belly * 0.4, H + 0.42), (-0.5, top)]
    xs, m = np.linspace(-1, 1, n), len(prof)
    v = []
    for i, x in enumerate(xs):
        k = 0 if i in (0, n - 1) else 1
        for z, y in prof:
            v.append((x, max(0, y + k * r.uniform(-0.04, 0.04) * (y > 0)), z + k * r.uniform(-0.045, 0.045)))
    wall, roof = [], []
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            (roof if j >= 5 else wall).extend([(a, a + m, a + m + 1), (a, a + m + 1, a + 1)])
    kw = dict(angle=70, wear=0)
    # Laid in courses, ends out: it runs across on the wall and down on the thatch.
    return [orient(Part(v, wall, 'straw', tint=0.7, soot=lambda q: np.clip(0.38 - q[:, 1] * 0.45, 0.04, 0.38) + 0.4 * (np.abs(q[:, 1] - H) < 0.06), **kw), (0, 0.1, 1)),
            orient(Part(v, roof, 'straw', uvrot=90, tint=0.25, soot=0.14, **kw), (0, 0.7, 0.6))]


def fringe(r, n, at, l=(0.10, 0.28), w=0.055, soot=0.12):
    """Ends that stick out of the side of a rick."""
    out = []
    for _ in range(n):
        q, o = at(r)
        o = A(o, float) / np.linalg.norm(o)
        L = r.uniform(*l)
        d = o * 0.6 + (r.uniform(-0.4, 0.4), -0.75, r.uniform(-0.2, 0.2))
        out += blade([q, q + d * L], w * r.uniform(0.6, 1.2), 0.012, np.cross(o, (0, 1, 0)), up_from(o, 0.9), tint=r.random(), soot=soot, at=(r.random(), r.random()))
    return out


def rick_wall_a():
    r = rng_of(2089)
    p = Piece('rick_wall_a', tile='wall', ao_reach=0.6)
    p.add(rickface(r), quad((1, 0, -0.5), (-1, 0, -0.5), (-1, 2.75, -0.5), (1, 2.75, -0.5), 'straw', soot=0.3))
    p.add(fringe(r, 40, lambda r: (A([r.uniform(-0.98, 0.98), 1.70, 0.41]), (0, 0, 1)), (0.10, 0.24)))
    p.add(fringe(r, 40, lambda r: (A([r.uniform(-0.98, 0.98), y := r.uniform(0.25, 1.5), 0.05 + 0.10 * min(1, y / 1.2)]), (0, 0.4, 1)), (0.08, 0.2)))
    for x in (-0.66, 0.05, 0.7):
        p.add(rope([(x, 2.72, -0.46), (x, 2.2, 0.08), (x, 1.80, 0.44), (x, 1.35, 0.42)], 0.013, 3), stone((0.12, 0.09, 0.09), r, bevel=0.02, chips=1, layer='redbrick').moved(xf((x, 1.30, 0.42))))
    return p.add(straws(r, 16, -0.95, 0.95, 0.1, 0.45, 0.02))


def rick_wall_b():
    """Where they were cutting it: a clean face down to a shelf, and the knife still in."""
    r = rng_of(2099)
    p = Piece('rick_wall_b', tile='wall', ao_reach=0.6)
    p.add(rickface(r), quad((1, 0, -0.5), (-1, 0, -0.5), (-1, 2.75, -0.5), (1, 2.75, -0.5), 'straw', soot=0.3))
    p.add(cloth((1.0, 0.62, 0.36), r, bevel=0.03, jitter=0.03, drop=('-y', '-z')).moved(xf((0.15, 0.31, 0.24))))
    p.parts[-1].layer, p.parts[-1].half = 'straw', None
    p.add(fringe(r, 40, lambda r: (A([r.uniform(-0.98, 0.98), 1.70, 0.41]), (0, 0, 1)), (0.10, 0.24)))
    p.add(slab_cut([(-0.05, 0), (0.05, 0), (0.17, 0.62), (-0.12, 0.66)], -0.008, 0.008, 'iron', bevel=0.004).moved(xf((0.35, 0.50, 0.30), rx=-10, rz=8)), tube([(0.33, 1.12, 0.21), (0.31, 1.32, 0.18), (0.52, 1.36, 0.17)], 0.018, 4, 'wood'))
    return p.add(straws(r, 26, -0.95, 0.95, 0.1, 0.6, 0.02), fringe(r, 14, lambda r: (A([r.uniform(-0.3, 0.6), 0.60, 0.42]), (0, 0.4, 1)), (0.08, 0.2)))


# low sides -------------------------------------------------------------------------------------------------------

def hurdle(name, seed, gone=False):
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='wall', ao_reach=0.4)
    n = 6
    for i in range(n):
        x = -0.84 + 1.68 * i / (n - 1)
        p.add(pole(1.0 + r.uniform(-0.05, 0.10), 0.030, 0.020, -0.03, 5, 'wood', tint=r.random()).moved(xf((x, 0, -0.18), rz=r.uniform(-2, 2))))
    p.add(weave(r, -1.0, 1.0, 0.10, 0.92 if not gone else 0.62, 7 if not gone else 5, 6, both=True).copy_moved(xf((0, 0, -0.18))))
    if gone:
        p.add(tube([(-0.9, 0.70, -0.16), (0.1, 0.80, -0.20), (0.96, 0.52, -0.12)], 0.017, 3, 'wood', caps=False))
    for x in (-0.7, 0.1, 0.75):
        p.add(grass(r, x, -0.02, 6, 0.30, 0.12), grass(r, x + 0.2, -0.42, 7, 0.42, 0.14))
    return p


def hurdle_a():
    return hurdle('hurdle_a', 2111)


def hurdle_b():
    return hurdle('hurdle_b', 2113, True)


def bank_low():
    """The foot of a hedge that was laid, and has not grown back."""
    r = rng_of(2129)
    p = Piece('bank_low', ground=False, tile='wall', ao_reach=0.4)
    v = []
    xs = np.linspace(-1, 1, 7)
    prof = [(0.14, -0.02), (0.02, 0.26), (-0.18, 0.40), (-0.42, 0.30), (-0.62, -0.05)]
    for i, x in enumerate(xs):
        k = 0 if i in (0, 6) else 1
        v += [(x, y + k * r.uniform(-0.04, 0.05) * (y > 0), z + k * r.uniform(-0.04, 0.04)) for z, y in prof]
    m = len(prof)
    f = [t for i in range(6) for j in range(m - 1) for t in ((i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1), (i * m + j, (i + 1) * m + j + 1, i * m + j + 1))]
    p.add(orient(Part(v, f, 'earth', tint=0.35, soot=0.12, angle=75, wear=0), (0, 1, 0)))
    at = lambda r: (A([r.uniform(-1, 1), r.uniform(0.30, 0.72), r.uniform(-0.45, 0.05)]), (r.uniform(-0.5, 0.5), 1, r.uniform(-1, 1)))
    p.add(leaves(r, 110, at, (0.11, 0.2), soot=lambda y: 0.40 - 0.4 * y))
    p.add(tube([(-1, 0.44, -0.2), (-0.3, 0.60, -0.16), (0.4, 0.54, -0.22), (1, 0.44, -0.2)], [0.03, 0.034, 0.03, 0.03], 4, 'wood', caps=False))
    for i in range(7):
        x = -0.85 + 0.28 * i + r.uniform(-0.08, 0.08)
        p.add(grass(r, x, r.uniform(-0.62, -0.5), 6, 0.36, 0.12), grass(r, x, 0.08, 4, 0.26, 0.1))
    return p.add(haws(r, 2, at))


def brick_low():
    r = rng_of(2131)
    p = Piece('brick_low', ground=False, tile='wall', ao_reach=0.4)
    top = [(-1, 0.66), (-0.62, 0.66), (-0.62, 0.74), (-0.1, 0.74), (-0.1, 0.62), (0.28, 0.62), (0.28, 0.54), (0.62, 0.54), (0.62, 0.66), (1, 0.66)]
    for (x0, y0), (x1, y1) in zip(top, top[1:]):
        if abs(x1 - x0) < 1e-6:
            a, b = min(y0, y1), max(y0, y1)
            p.add(orient(quad((x0, a, 0), (x0, a, -0.34), (x0, b, -0.34), (x0, b, 0), 'redbrick', soot=0.05), (1 if y1 < y0 else -1, 0, 0)))
            continue
        for z, s in ((0, 1), (-0.34, -1)):
            p.add(orient(quad((x0, -0.05, z), (x1, -0.05, z), (x1, y0, z), (x0, y0, z), 'redbrick', soot=lambda v: np.clip(0.4 - v[:, 1], 0, 0.4)), (0, 0, s)))
        p.add(orient(quad((x0, y0, 0), (x1, y0, 0), (x1, y0, -0.34), (x0, y0, -0.34), 'redbrick', soot=0.05), (0, 1, 0)))
    for x, y, z, a in ((-0.4, 0.78, -0.12, 8), (-0.75, 0.70, -0.2, -6), (0.45, 0.58, -0.16, 40), (0.36, 0.04, 0.2, 25), (0.6, 0.04, 0.12, 80), (0.15, 0.04, -0.6, 50), (0.8, 0.70, -0.14, 3), (0.42, 0.04, -0.7, 110)):
        p.add(brick(r, x, y, z, a))
    return p.add(grass(r, -0.5, -0.5, 9, 0.4, 0.2), grass(r, 0.7, -0.52, 8, 0.36, 0.2), grass(r, -0.8, 0.08, 5, 0.22, 0.08))


def dolly(r, s=1.0, ribbon=True):
    """Plaited out of the last of the corn, ears down, with something red round its neck. Its foot is at 0."""
    out = Many()
    prof = [(0.0, 0.0), (0.028, 0.02), (0.034, 0.10), (0.062, 0.18), (0.070, 0.25), (0.050, 0.33), (0.022, 0.40), (0.014, 0.44)]
    q = lathe(prof, 7, 'straw', wobble=lambda a, y: 1 + 0.16 * np.sin(4 * a + y * 34), uvrot=60, tint=0.95, wear=0, angle=40)
    out.append(q)
    for i in range(9):                                          # the ears, hanging out of it all round
        a = 2 * PI * i / 9 + r.uniform(-0.2, 0.2)
        d = A([math.sin(a), 0, math.cos(a)])
        out += blade([A([0, 0.17, 0]) + d * 0.04, d * 0.15 + (0, 0.10, 0), d * 0.19 + (0, -0.03, 0)], 0.022, 0.034, (d[2], 0, -d[0]), up_from(d, 0.8), tint=r.uniform(0.6, 1), two=False, at=(r.random(), r.random()))
    out.append(tube([(0.05 * math.sin(a), 0.47 + 0.05 * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 8)[:-1]], 0.012, 3, 'straw', closed=True, up=A([0, 0, 1.0]), wear=0))
    if ribbon:
        out.append(lathe([(0.030, 0.33), (0.056, 0.34), (0.046, 0.37), (0.028, 0.375)], 7, 'cloth_bone', dye=MADDER, tint=1.0, wear=0))
        for a in (0.5, 1.1):
            d = A([math.sin(a), 0, math.cos(a)])
            out += blade([d * 0.05 + (0, 0.35, 0), d * 0.10 + (0, 0.22, 0), d * 0.09 + (0, 0.12, 0)], 0.03, 0.04, (d[2], 0, -d[0]), up_from(d, 1), 'cloth_bone', dye=MADDER, tint=1.0)
    return out.copy_moved(xf(s=s))


def post_corn():
    r = rng_of(2137)
    p = Piece('post_corn', ground=False, ao_reach=0.5)
    p.add(upright(2.05, 0.24, 0.22, r, bevel=0.03, chips=3, chipsize=0.08, soot=lambda v: np.clip(0.3 - v[:, 1] * 0.6, 0, 0.3)), m=xf(rz=1.2))
    p.add(oak(0.34, 0.06, 0.34, r, bevel=0.014).moved(xf((-0.04, 2.07, 0))))
    p.add(dolly(r, 1.25).copy_moved(xf((-0.04, 2.10, 0))))
    return p.add(grass(r, 0.12, 0.14, 8, 0.34, 0.14), grass(r, -0.12, 0.16, 6, 0.28, 0.1))


def post_stub():
    r = rng_of(2141)
    p = Piece('post_stub', ground=False, ao_reach=0.5)
    p.add(upright(1.12, 0.17, 0.16, r, bevel=0.022, chips=2, chipsize=0.06, soot=lambda v: np.clip(0.3 - v[:, 1] * 0.8, 0, 0.3)), m=xf(rz=-1.5))
    p.add(dolly(r, 0.72).copy_moved(xf((0.03, 1.11, 0))))
    return p.add(grass(r, 0.1, 0.1, 7, 0.3, 0.12))


def gateposts():
    """Where a gate hung: two posts, a dolly on each, and a lamp on one for whoever was still out."""
    r = rng_of(2143)
    p = Piece('gateposts', ground=False, ao_reach=0.6)
    for s in (-1, 1):
        p.add(upright(2.25, 0.30, 0.28, r, bevel=0.035, chips=3, chipsize=0.1, soot=lambda v: np.clip(0.3 - v[:, 1] * 0.6, 0, 0.3)), m=xf((s * 2.2, 0, -0.18), rz=-s * 1.4))
        p.add(oak(0.42, 0.07, 0.40, r, bevel=0.016).moved(xf((s * 2.24, 2.27, -0.18))))
        p.add(dolly(r, 1.5).copy_moved(xf((s * 2.24, 2.30, -0.18))))
        for y in (0.45, 1.1):
            p.add(tube([(s * 2.05, y, -0.16), (s * 1.96, y, -0.16)], 0.026, 4, 'iron'), tube([(s * 1.95, y - 0.05, -0.16), (s * 1.95, y + 0.07, -0.16)], 0.016, 4, 'iron'))
        p.add(grass(r, s * 2.05, 0.06, 12, 0.42, 0.18), grass(r, s * 2.4, 0.02, 10, 0.36, 0.18), grass(r, s * 2.3, -0.45, 8, 0.36, 0.16))
    p.add(tube([(2.12, 1.98, -0.08), (1.98, 2.06, 0.10), (1.90, 2.02, 0.20)], 0.016, 4, 'iron'))
    lantern(p, 1.90, 1.60, 0.20, 1.15, hang=0.28)
    return p


def field_gate():
    """Five bars and a brace, 4 m across. It hangs on its left and swings (engine/dungeon.ts)."""
    r = rng_of(2153)
    p = Piece('field_gate', ground=False, ao_reach=0.4)
    for i, y in enumerate((0.24, 0.47, 0.72, 0.99, 1.30)):
        p.add(oak(3.82, 0.10 if i < 4 else 0.13, 0.045, r, bevel=0.010, chips=1, chipsize=0.03, tint=r.random()), m=xf((0, y, -0.2 + r.uniform(-0.006, 0.006)), rz=r.uniform(-0.3, 0.3)))
    p.add(upright(1.55, 0.13, 0.11, r, bevel=0.014), m=xf((-1.86, 0.10, -0.2)))
    p.add(upright(1.30, 0.10, 0.09, r, bevel=0.014), m=xf((1.86, 0.14, -0.2)))
    for x0, y0, x1, y1 in ((-1.8, 0.22, 0.2, 1.28), (1.8, 0.22, 0.2, 1.28)):
        L = math.hypot(x1 - x0, y1 - y0)
        p.add(oak(L, 0.09, 0.035, r, bevel=0.008, drop=('+x', '-x')), m=xf(((x0 + x1) / 2, (y0 + y1) / 2, -0.158), rz=math.degrees(math.atan2(y1 - y0, x1 - x0))))
    p.add(upright(1.1, 0.09, 0.035, r, bevel=0.008), m=xf((0.2, 0.2, -0.155)))
    p.add(rope([(1.92, 1.02, -0.14), (1.98, 0.95, -0.10), (1.88, 0.90, -0.13), (1.80, 1.0, -0.14)], 0.018))
    for y in (0.35, 1.2):
        p.add(oak(0.55, 0.05, 0.02, r, bevel=0.0, layer='iron').moved(xf((-1.62, y, -0.14))))
    return p


# what grows ------------------------------------------------------------------------------------------------------

def hawthorn():
    """One old thorn, leaning the way the wind goes."""
    r = rng_of(2161)
    p = Piece('hawthorn', ground=False, ao_reach=1.5)
    path = [A([0, -0.1, 0]), A([0.06, 0.5, 0.03]), A([0.20, 1.0, -0.02]), A([0.24, 1.55, 0.08]), A([0.42, 2.05, 0.06])]
    for k in range(3):                                          # three stems grown into one
        a = k * 2.1
        o = A([math.sin(a), 0, math.cos(a)]) * 0.10
        p.add(tube([q + o * (1.4 - 0.25 * i) + (0, 0, 0) for i, q in enumerate(path)], [0.19, 0.145, 0.125, 0.115, 0.08], 6, 'wood', caps=False, uvrot=0, soot=0.25, tint=0.4))
    for k in range(5):
        a = k * 1.3 + 0.3
        d = A([math.sin(a), 0, math.cos(a)])
        p.add(tube([d * 0.14 + (0, 0.22, 0), d * 0.34 + (0, 0.05, 0), d * 0.6 + (0, -0.05, 0)], [0.09, 0.07, 0.03], 4, 'wood', caps=False, soot=0.3))
    blobs = []
    head = path[-1]
    for k in range(9):
        a = k * 2 * PI / 9 + r.uniform(-0.25, 0.25)
        d = A([math.sin(a) + 0.2, 0, math.cos(a) * 0.95])
        R, H = r.uniform(0.9, 1.5), r.uniform(0.35, 1.05)
        tip = head + d * R + (0, H, 0)
        p.add(tube([path[2 + k % 2], head + d * R * 0.45 + (0, H * 0.25, 0), tip], [0.07, 0.045, 0.015], 4, 'wood', caps=False, soot=0.3))
        blobs += [(tip, r.uniform(0.5, 0.75)), (head + d * R * 0.55 + (0, H * 0.7 + 0.25, 0), r.uniform(0.55, 0.8))]
    blobs.append((head + (0.35, 1.05, 0), 0.8))
    for c, q in blobs:                                          # dark hearts, so that one does not see through it
        p.add(lathe([(0.0, -0.36 * q), (0.42 * q, -0.2 * q), (0.50 * q, 0.02 * q), (0.28 * q, 0.26 * q), (0.0, 0.32 * q)], 6, 'cloth_bone', dye=GREEN, soot=0.68, tint=0.1, wear=0, angle=80).moved(xf(c, ry=r.uniform(0, 90))))

    def at(r):
        c, q = blobs[r.integers(len(blobs))]
        d = r.normal(0, 1, 3)
        d[1] = abs(d[1]) * 0.9 - 0.25
        d /= np.linalg.norm(d)
        return c + d * A([1, 0.72, 1]) * q * r.uniform(0.75, 1.05), d
    p.add(leaves(r, 1450, at, (0.15, 0.29), soot=lambda y: np.clip(0.62 - 0.17 * (y - 0.8), 0.12, 0.6)))
    return p.add(haws(r, 16, at), grass(r, 0.3, 0.3, 14, 0.4, 0.3), grass(r, -0.3, 0.2, 12, 0.36, 0.3))


def thorn_bush():
    r = rng_of(2179)
    p = Piece('thorn_bush', ground=False, ao_reach=0.8)
    blobs = [(A([-0.35, 0.55, 0.05]), 0.62), (A([0.32, 0.62, -0.10]), 0.68), (A([0.05, 0.95, 0.0]), 0.6), (A([0.1, 0.42, 0.42]), 0.5)]
    for c, q in blobs:
        p.add(lathe([(0.0, -0.5 * q), (0.54 * q, -0.32 * q), (0.60 * q, 0.02 * q), (0.30 * q, 0.34 * q), (0.0, 0.40 * q)], 6, 'cloth_bone', dye=GREEN, soot=0.66, tint=0.1, wear=0, angle=80).moved(xf(c, ry=r.uniform(0, 90))))

    def at(r):
        c, q = blobs[r.integers(len(blobs))]
        d = r.normal(0, 1, 3)
        d[1] = abs(d[1]) - 0.2
        d /= np.linalg.norm(d)
        return c + d * A([1, 0.8, 1]) * q * r.uniform(0.78, 1.05), d
    p.add(leaves(r, 440, at, (0.13, 0.25), soot=lambda y: np.clip(0.5 - 0.3 * y, 0.05, 0.5)))
    return p.add(haws(r, 6, at), grass(r, 0.3, 0.5, 9, 0.34, 0.3))


def poppies():
    r = rng_of(2203)
    p = Piece('poppies', ground=False, ao_reach=0.3)
    p.add(grass(r, 0, 0, 22, 0.32, 0.36))
    for i in range(9):
        a, q, h = i * 2.4, 0.34 * math.sqrt((i + 0.5) / 9), r.uniform(0.26, 0.46)
        x, z = math.sin(a) * q, math.cos(a) * q
        p.add(tube([(x, 0, z), (x + r.uniform(-0.04, 0.04), h, z)], 0.006, 3, 'cloth_bone', caps=False, dye=GREEN, wear=0))
        q = lathe([(0.012, 0.0), (0.052, 0.018), (0.066, 0.05)], 6, 'cloth_bone', dye=MADDER, tint=1.0, wear=0, angle=80, n=None)
        q.n = np.tile(A([0.1, 0.98, 0.1]), (len(q.v), 1))
        p.add(orient(q, (0, 1, 0)).moved(xf((x, h, z), rx=r.uniform(-25, 25), rz=r.uniform(-25, 25))), lathe([(0.014, 0.012), (0.0, 0.03)], 4, 'iron', soot=0.9).moved(xf((x, h, z))))
    return p


def grass_tuft():
    r = rng_of(2207)
    p = Piece('grass_tuft', ground=False, ao_reach=0.3)
    return p.add(grass(r, 0, 0, 40, 0.42, 0.30, lean=0.6))


# the harvest -----------------------------------------------------------------------------------------------------

def rick_body(r, R, H, top, seg=14, squash=(1, 1)):
    w = lambda k: lambda a, y: 1 + 0.035 * np.sin(3 * a + k) + 0.025 * np.sin(5 * a - y * 3 + k)
    k = r.uniform(0, 6)
    wall = lathe([(R * 0.88, 0.0), (R * 0.93, 0.35), (R, H * 0.8), (R * 0.95, H)], seg, 'straw', wobble=w(k), squash=squash, angle=75, wear=0, tint=0.7, soot=lambda v: np.clip(0.36 - v[:, 1] * 0.45, 0.04, 0.36) + 0.35 * (v[:, 1] > H - 0.03))
    roof = lathe([(R * 0.92, H - 0.03), (R * 1.16, H - 0.14), (R * 1.18, H + 0.02), (R * 0.80, H + (top - H) * 0.42), (R * 0.36, H + (top - H) * 0.80), (R * 0.10, top - 0.03), (0.0, top)], seg, 'straw', wobble=w(k), squash=squash, uvrot=90, angle=75, wear=0, tint=0.25, soot=lambda v: np.where(v[:, 1] < H, 0.4, 0.10))
    return [wall, roof]


def round_at(R, y, squash=(1, 1)):
    def at(r):
        a = r.uniform(0, 2 * PI)
        d = A([math.sin(a), 0, math.cos(a)])
        return A([d[0] * R * squash[0], y(r) if callable(y) else y, d[2] * R * squash[1]]), d
    return at


def rick():
    r = rng_of(2213)
    p = Piece('rick', ao_reach=0.7)
    R, H, top = 1.32, 1.45, 2.65
    p.add(rick_body(r, R, H, top))
    p.add(fringe(r, 60, round_at(R * 1.15, H - 0.05), (0.10, 0.24)), fringe(r, 46, round_at(R * 0.98, lambda r: r.uniform(0.25, H - 0.2)), (0.08, 0.2)))
    for k in range(5):
        a = k * 2 * PI / 5 + 0.3
        d = A([math.sin(a), 0, math.cos(a)])
        p.add(rope([(0, top, 0), d * R * 0.62 + (0, H + (top - H) * 0.62, 0), d * R * 1.20 + (0, H + 0.03, 0), d * R * 1.22 + (0, H - 0.35, 0)], 0.013, 3), brick(r, *(d * R * 1.22 + (0, H - 0.4, 0)), a=r.uniform(0, 180)))
    p.add(dolly(r, 0.9).copy_moved(xf((0, top - 0.06, 0))))
    return p.add(straws(r, 34, -1.6, 1.6, -1.6, 1.6, 0.02))


def rick_half():
    """Begun, and rained on, and not gone on with."""
    r = rng_of(2221)
    p = Piece('rick_half', ao_reach=0.7)
    R, H = 1.25, 0.95
    w = lambda a, y: 1 + 0.05 * np.sin(3 * a) + 0.03 * np.sin(5 * a - y * 3)
    p.add(lathe([(R * 0.9, 0.0), (R * 0.96, 0.4), (R, H * 0.85), (R * 0.86, H), (R * 0.4, H + 0.14), (0.0, H + 0.08)], 14, 'straw', wobble=w, angle=70, wear=0, tint=0.8, soot=lambda v: np.clip(0.36 - v[:, 1] * 0.45, 0.0, 0.36)))
    p.add(fringe(r, 60, round_at(R * 0.99, lambda r: r.uniform(0.25, H)), (0.10, 0.26)))
    for a, x, z in ((20, -0.35, 0.2), (75, 0.4, -0.2), (130, 0.1, 0.5)):
        p.add(sheaf_body(r).copy_moved(xf((x, H + 0.20, z), ry=a, rx=92)))
    p.add(pole(1.7, 0.02, 0.016, 0, 5, 'wood').moved(xf((0.7, 0.75, -0.3), rz=-14, rx=6)), tube([(0.98, 2.38, -0.20), (1.02, 2.55, -0.10), (1.08, 2.74, -0.10)], 0.010, 3, 'iron'), tube([(0.98, 2.38, -0.20), (1.02, 2.55, -0.30), (1.08, 2.74, -0.30)], 0.010, 3, 'iron'))
    return p.add(straws(r, 40, -1.6, 1.6, -1.6, 1.6, 0.02))


def rick_long():
    """4 m by 2, end to end along x."""
    r = rng_of(2237)
    p = Piece('rick_long', ao_reach=0.7)
    prof = [(0.88, 0.0), (0.95, 0.4), (1.0, 1.15), (0.95, 1.4), (1.14, 1.28), (1.17, 1.42), (0.72, 1.92), (0.0, 2.45)]
    xs = np.linspace(-2, 2, 9)
    m, v = len(prof), []
    for i, x in enumerate(xs):
        e = 1 if 0 < i < 8 else 0
        for s in (1, -1):
            for z, y in prof:
                k = r.uniform(-0.045, 0.045) if y > 0 else 0
                v.append((x + (0.16 * math.copysign(1, x) * (y > 1.25 and y < 2) if not e else 0), y + e * k * 0.8 - (0.10 * (y > 2) if e else 0) * math.cos(x * 0.8), s * (z + k)))
    wall, roof = [], []
    for i in range(8):
        for s in (0, 1):
            for j in range(m - 1):
                a, b = i * 2 * m + s * m + j, (i + 1) * 2 * m + s * m + j
                t = [(a, b, b + 1), (a, b + 1, a + 1)]
                (roof if j >= 4 else wall).extend(t if s == 0 else [q[::-1] for q in t])
    so = lambda q: np.clip(0.36 - q[:, 1] * 0.45, 0.04, 0.36) + 0.35 * (np.abs(q[:, 1] - 1.38) < 0.05)
    p.add(Part(v, wall, 'straw', angle=70, wear=0, tint=0.7, soot=so), Part(v, roof, 'straw', uvrot=90, angle=70, wear=0, tint=0.25, soot=0.10))
    for s in (0, 8):                                            # the ends, cut square
        q = [v[s * 2 * m + j] for j in range(m)] + [v[s * 2 * m + m + j] for j in range(m - 2, -1, -1)]
        c = len(q)
        q.append((xs[s] + 0.05 * np.sign(xs[s]), 1.0, 0))
        p.add(orient(Part(q, [(j, (j + 1) % c, c) for j in range(c)], 'straw', angle=60, wear=0, tint=0.9, soot=so), (np.sign(xs[s]), 0, 0)))
    for s in (1, -1):
        p.add(fringe(r, 46, lambda r, s=s: (A([r.uniform(-2, 2), 1.38, s * 1.14]), (0, 0, s)), (0.10, 0.24)), fringe(r, 26, lambda r, s=s: (A([r.uniform(-1.9, 1.9), r.uniform(0.3, 1.2), s * 0.98]), (0, 0, s)), (0.08, 0.2)))
    p.add(fringe(r, 14, lambda r: (A([2.02, r.uniform(0.3, 1.5), r.uniform(-0.8, 0.8)]), (1, 0, 0)), (0.08, 0.2)))
    for x in (-1.3, 0.1, 1.35):
        p.add(rope([(x, 1.0, 1.21), (x, 1.44, 1.19), (x, 1.93, 0.74), (x, 2.40, 0.0), (x, 1.93, -0.74), (x, 1.44, -1.19), (x, 1.0, -1.21)], 0.013, 3), brick(r, x, 0.96, 1.22), brick(r, x, 0.96, -1.22))
    return p.add(straws(r, 40, -2.3, 2.3, -1.5, 1.5, 0.02))


def sheaf_body(r, s=1.0):
    """Standing on its butt, foot at 0, 0.95 m: a waist with a band round it, and ears."""
    out = Many()
    out.append(lathe([(0.15, 0.0), (0.135, 0.12), (0.085, 0.40), (0.11, 0.62), (0.13, 0.74), (0.0, 0.80)], 7, 'straw', uvrot=90, angle=70, wear=0, tint=r.uniform(0.5, 0.9), soot=lambda v: np.clip(0.28 - v[:, 1] * 0.6, 0, 0.28), wobble=lambda a, y: 1 + 0.10 * np.sin(3 * a + y * 5)))
    out.append(lathe([(0.090, 0.37), (0.105, 0.385), (0.105, 0.42), (0.090, 0.435)], 7, 'straw', wear=0, tint=0.1, soot=0.3))
    for i in range(11):
        a = 2.4 * i + r.uniform(-0.2, 0.2)
        d = A([math.sin(a), 0, math.cos(a)])
        q = 0.05 + 0.08 * r.random()
        b = d * q + (0, 0.68, 0)
        tip = d * (q + r.uniform(0.06, 0.18)) + (0, r.uniform(0.84, 1.02), 0)
        out += blade([b, (b + tip) / 2 + (0, 0.02, 0), tip], 0.026, 0.052, (d[2], 0, -d[0]), up_from(d, 0.4), tint=r.uniform(0.7, 1), two=True, at=(r.random(), r.random()))
    return out.copy_moved(xf(s=s))


def stook():
    r = rng_of(2239)
    p = Piece('stook', ground=False, ao_reach=0.5)
    for i in range(3):
        for s in (-1, 1):
            p.add(sheaf_body(r, 1.12).copy_moved(xf((-0.34 + 0.34 * i + r.uniform(-0.03, 0.03), 0, s * 0.30), rx=-s * (19 + r.uniform(-3, 3)), ry=r.uniform(-6, 6))))
    return p.add(straws(r, 16, -0.7, 0.7, -0.6, 0.6, 0.02))


def sheaf():
    r = rng_of(2243)
    p = Piece('sheaf', ground=False, ao_reach=0.4)
    p.add(sheaf_body(r, 1.1).copy_moved(xf((-0.45, 0.14, 0), rz=-88)), sheaf_body(r, 1.05).copy_moved(xf((-0.38, 0.13, 0.30), rz=-89, ry=12)))
    return p.add(straws(r, 14, -0.7, 0.7, -0.4, 0.6, 0.02))


def straw_heap():
    r = rng_of(2251)
    p = Piece('straw_heap', ground=False, ao_reach=0.4)
    p.add(lathe([(0.86, -0.02), (0.70, 0.13), (0.42, 0.34), (0.16, 0.45), (0.0, 0.46)], 11, 'straw', angle=80, wear=0, tint=0.8, wobble=lambda a, y: 1 + 0.16 * np.sin(2 * a + 1) + 0.08 * np.sin(5 * a + y * 4), soot=lambda v: np.clip(0.25 - v[:, 1], 0, 0.25)))
    p.add(fringe(r, 50, lambda r: ((lambda t, a: (A([math.sin(a) * 0.8 * t, 0.46 - 0.42 * t * t, math.cos(a) * 0.8 * t]), (math.sin(a), 0.8, math.cos(a))))(r.random() ** 0.6, r.uniform(0, 2 * PI))), (0.14, 0.34), 0.05, 0.05))
    return p.add(straws(r, 26, -1.1, 1.1, -1.1, 1.1, 0.02))


def wheel(r, R=0.62):
    """A cartwheel in the plane of x and y."""
    out = Many()
    n = 14
    out.append(tube([(R * math.sin(a), R * math.cos(a), 0) for a in np.linspace(0, 2 * PI, n + 1)[:-1]], 0.052, 4, 'board', closed=True, up=A([0, 0, 1.0]), turn=PI / 4, tint=0.6))
    out.append(tube([((R + 0.045) * math.sin(a), (R + 0.045) * math.cos(a), 0) for a in np.linspace(0, 2 * PI, n + 1)[:-1]], 0.03, 4, 'iron', closed=True, up=A([0, 0, 1.0]), turn=PI / 4, dye=0, soot=0.1))
    for i in range(10):
        a = 2 * PI * i / 10
        out.append(oak(R - 0.12, 0.05, 0.045, r, bevel=0.0, drop=('+x', '-x')).moved(xf((math.cos(a) * (R / 2 + 0.03), math.sin(a) * (R / 2 + 0.03), 0), rz=math.degrees(a))))
    out.append(lathe([(0.0, -0.13), (0.075, -0.13), (0.105, 0.0), (0.075, 0.15), (0.0, 0.15)], 8, 'board', angle=40).moved(xf(rx=90)))
    return out


def cart():
    """The harvest cart, down on the side where the wheel came off. Four sheaves were as far as they got."""
    r = rng_of(2267)
    p = Piece('cart', ao_reach=0.8)
    m = xf((0, 0.50, 0), rx=13, rz=-3)
    for i in range(6):
        p.add(oak(2.5, 0.045, 0.205, r, bevel=0.008, tint=r.random()), m=m @ xf((0, 0.10, -0.55 + 0.22 * i)))
    for x in (-1.15, 0, 1.15):
        p.add(oak(1.4, 0.08, 0.09, r, bevel=0.01), m=m @ xf((x, 0.04, 0), ry=90))
    for s in (-1, 1):
        for y, l in ((0.42, 2.7), (0.68, 2.9)):
            p.add(oak(l, 0.07, 0.045, r, bevel=0.008), m=m @ xf((0, y, s * (0.70 + (y - 0.1) * 0.25)), rx=s * 14))
        for x in (-1.1, -0.55, 0, 0.55, 1.1):
            p.add(upright(0.72, 0.045, 0.045, r, bevel=0.0, drop=('-x',)), m=m @ xf((x, 0.04, s * 0.66), rx=s * 14))
        p.add(tube([m[:3, :3] @ A([1.2, 0.02, s * 0.42]) + m[:3, 3], m[:3, :3] @ A([2.2, -0.12, s * 0.40]) + m[:3, 3], m[:3, :3] @ A([3.05, -0.33, s * 0.36]) + m[:3, 3]], [0.05, 0.045, 0.03], 5, 'board'))
    p.add(tube([m[:3, :3] @ A([0, -0.05, -0.95]) + m[:3, 3], m[:3, :3] @ A([0, -0.05, 0.95]) + m[:3, 3]], 0.05, 6, 'iron'))
    p.add(wheel(r, 0.66).copy_moved(xf((0, 0.68, -0.90), rx=6)))
    for x, a in ((-0.75, 5), (-0.25, -8), (0.35, 12), (0.8, 170)):
        p.add(sheaf_body(r, 1.05).copy_moved(m @ xf((x, 0.24, -0.45 if a < 100 else 0.5), rx=88 if a < 100 else -88, rz=a if a < 100 else 8)))
    return p.add(straws(r, 26, -1.5, 1.5, -1.1, 1.3, 0.02))


def cart_wheel():
    r = rng_of(2269)
    p = Piece('cart_wheel', ground=False, ao_reach=0.4)
    p.add(wheel(r, 0.62).copy_moved(xf((0, 0.09, 0), rx=-84, ry=20)))
    return p.add(grass(r, 0.1, 0.1, 14, 0.34, 0.4))


def scythe_body(r):
    """Foot of the snaith at 0, standing up along y, blade at the top, out to -x."""
    out = Many()
    out.append(tube([(0, 0.0, 0), (0.03, 0.55, 0.02), (-0.03, 1.1, 0), (0.0, 1.66, 0)], [0.017, 0.020, 0.021, 0.022], 5, 'wood', uvrot=0, tint=0.8))
    for y, s in ((0.55, 1), (1.02, -1)):
        out.append(tube([(0.02, y, 0.01), (0.02 + 0.13 * s, y + 0.03, 0.05)], 0.014, 4, 'wood'))
    n = 7
    v = []
    for i in range(n):
        t = i / (n - 1)
        x, y = -0.86 * t, 1.66 - 0.05 - 0.22 * t * t
        w = 0.085 * (1 - t) ** 0.55 + 0.004
        v += [(x, y, 0.02), (x, y + w, -0.012)]
    f = [t for i in range(n - 1) for t in ((2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1))]
    q = Part(v, f, 'iron', tint=1.0, wear=1.0, angle=30)
    q.wear = 1.0
    out += [q, Part(v, A(f)[:, ::-1], 'iron', tint=1.0, angle=30)]
    return out


def tools_rack():
    """A rail with pegs: two scythes, a rake, a fork, and one place empty."""
    r = rng_of(2273)
    p = Piece('tools_rack', ground=False, ao_reach=0.5)
    for x in (-1.15, 1.15):
        p.add(upright(1.75, 0.11, 0.10, r, bevel=0.014), m=xf((x, 0, -0.02)))
        p.add(oak(0.7, 0.08, 0.08, r, bevel=0.01), m=xf((x, 0.05, 0), ry=90))
    p.add(oak(2.6, 0.12, 0.06, r, bevel=0.012), m=xf((0, 1.42, 0.03)), )
    p.add(oak(2.4, 0.09, 0.05, r, bevel=0.012), m=xf((0, 0.55, 0.0)))
    p.add(scythe_body(r).copy_moved(xf((-0.55, 0.05, 0.16), rx=-7)), scythe_body(r).copy_moved(xf((0.05, 0.05, 0.17), rx=-7)))
    p.add(pole(1.75, 0.018, 0.016, 0, 5, 'wood').moved(xf((0.42, 0.02, 0.2), rx=-9)), oak(0.62, 0.05, 0.05, r, bevel=0.006).moved(xf((0.42, 1.74, -0.07))))
    for i in range(7):
        p.add(tube([(0.15 + 0.09 * i, 1.74, -0.05), (0.15 + 0.09 * i, 1.71, 0.05)], 0.008, 3, 'wood', caps=False))
    for x in (-0.85, 0.75, 1.0):
        p.add(tube([(x, 1.42, 0.05), (x, 1.46, 0.16)], 0.014, 4, 'wood'))
    return p.add(grass(r, -1.0, 0.1, 9, 0.3, 0.2), grass(r, 1.0, 0.1, 9, 0.3, 0.2), hat(r).copy_moved(xf((1.0, 1.36, 0.16), rx=78)))


def scythe():
    """Stood in the ground by its foot."""
    r = rng_of(2281)
    p = Piece('scythe', ground=False, ao_reach=0.4)
    return p.add(scythe_body(r).copy_moved(xf((0, -0.06, 0), rx=5, rz=-7)))


def grindstone():
    r = rng_of(2287)
    p = Piece('grindstone', ao_reach=0.5)
    p.add(lathe([(0.05, -0.055), (0.36, -0.055), (0.38, -0.04), (0.38, 0.04), (0.36, 0.055), (0.05, 0.055)], 16, 'rough', angle=40, tint=0.9).moved(xf((0, 0.72, 0), rx=90)))
    p.add(tube([(0, 0.72, -0.34), (0, 0.72, 0.30), (0.18, 0.62, 0.32), (0.18, 0.62, 0.46)], 0.018, 4, 'iron'))
    for s in (-1, 1):
        p.add(oak(1.1, 0.08, 0.07, r, bevel=0.01), m=xf((0.05, 0.66, s * 0.20)))
        for x in (-0.42, 0.5):
            p.add(upright(0.68, 0.07, 0.07, r, bevel=0.0, drop=('-x',)), m=xf((x, 0, s * 0.24), rx=-s * 7))
    p.add(oak(0.5, 0.035, 0.28, r, bevel=0.008), m=xf((0.62, 0.72, 0)))
    return p.add(lathe([(0.0, 0.0), (0.07, 0.0), (0.09, 0.14), (0.08, 0.14), (0.06, 0.02), (0.0, 0.02)], 8, 'iron', angle=40).moved(xf((-0.62, 0, 0.3))))


def winnower():
    """A fan in a box, for blowing the chaff off what is worth keeping."""
    r = rng_of(2293)
    p = Piece('winnower', ao_reach=0.7)
    R = 0.52
    drum = [(math.sin(a) * R, math.cos(a) * R) for a in np.linspace(0, 2 * PI, 13)[:-1]]
    for z, s in ((0.36, 1), (-0.36, -1)):
        p.add(slab_cut(drum[::-1], -0.02, 0.02, 'board', bevel=0.008, tint=0.6, uvrot=90).moved(xf((-0.45, 0.92, z))))
        p.add(quad(*[(-0.45 + x, 0.92 + y, z + s * 0.024) for x, y in ((-0.17, -0.17), (0.17, -0.17), (0.17, 0.17), (-0.17, 0.17))][:: s], 'iron', soot=1.0, tint=0, wear=0))
    p.add(orient(lathe([(R, -0.35), (R, 0.35)], 12, 'board', angle=20, tint=0.4), (0, 0, 0)).moved(xf((-0.45, 0.92, 0), rx=90)))
    for x0, y0, x1, y1 in ((-0.4, 1.43, 1.0, 1.18), (-0.4, 0.42, 1.0, 0.62)):
        L = math.hypot(x1 - x0, y1 - y0)
        p.add(oak(L, 0.04, 0.74, r, bevel=0.008), m=xf(((x0 + x1) / 2, (y0 + y1) / 2, 0), rz=math.degrees(math.atan2(y1 - y0, x1 - x0))))
    for s in (-1, 1):
        q = slab_cut([(-0.1, 0.46), (0.98, 0.62), (0.98, 1.17), (-0.1, 1.38)], -0.015, 0.015, 'board', bevel=0.006, tint=0.8, uvoff=(r.random(), r.random())).moved(xf((0, 0, s * 0.35)))
        p.add(q)
        for x in (-0.75, 0.85):
            p.add(upright(0.95 if x < 0 else 1.2, 0.075, 0.075, r, bevel=0.0, drop=('-x',)), m=xf((x, 0, s * 0.40)))
    hop = [(0.34, 1.62), (0.22, 1.36)]
    p.add(lathe([(0.16, 1.28), (0.36, 1.66), (0.34, 1.66), (0.14, 1.28)], 4, 'board', start=45, angle=20).moved(xf((0.35, 0, 0))))
    p.add(tube([(-0.45, 0.92, 0.36), (-0.45, 0.92, 0.52), (-0.28, 0.80, 0.54), (-0.28, 0.80, 0.68)], 0.018, 4, 'iron'))
    p.add(lathe([(0.55, -0.02), (0.34, 0.12), (0.12, 0.22), (0.0, 0.23)], 9, 'straw', angle=80, wear=0, tint=1.0, wobble=lambda a, y: 1 + 0.12 * np.sin(3 * a)).moved(xf((1.15, 0, 0.05))))
    return p.add(straws(r, 16, 0.6, 1.8, -0.6, 0.6, 0.03))


def corn_sacks():
    r = rng_of(2297)
    p = Piece('corn_sacks', ao_reach=0.5)
    for x, z, a, t in ((-0.36, 0.02, 4, 0), (0.02, -0.10, -12, 1), (0.40, 0.05, 18, 0)):
        q = lathe([(0.0, 0.0), (0.19, 0.01), (0.235, 0.12), (0.225, 0.42), (0.19, 0.60), (0.10, 0.68), (0.075, 0.71), (0.13, 0.80), (0.0, 0.77)], 9, 'cloth_bone', angle=80, wear=0, tint=r.random(), soot=0.18, dye=LINEN if t else 0, wobble=lambda a, y: 1 + 0.07 * np.sin(3 * a + y * 7), squash=(1.05, 0.82))
        p.add(q.moved(xf((x, 0, z), ry=a, rz=r.uniform(-4, 4))), lathe([(0.076, 0.69), (0.092, 0.70), (0.092, 0.725), (0.076, 0.735)], 7, 'straw', wear=0, soot=0.3).moved(xf((x, 0, z))))
    p.add(cloth((0.62, 0.26, 0.38), r, bevel=0.10, soot=0.18, tint=0.5, segments=2).moved(xf((-0.05, 0.13, 0.42), ry=8)))
    return p.add(lathe([(0.20, -0.01), (0.10, 0.05), (0.0, 0.07)], 8, 'straw', tint=1.0, angle=80, wear=0).moved(xf((0.45, 0, 0.42))))


def grain_heap():
    r = rng_of(2309)
    p = Piece('grain_heap', ground=False, ao_reach=0.4)
    p.add(lathe([(0.98, -0.01), (0.80, 0.07), (0.46, 0.27), (0.16, 0.42), (0.0, 0.45)], 13, 'earth', dye=MUSTARD, tint=1.0, angle=80, wear=0, wobble=lambda a, y: 1 + 0.10 * np.sin(2 * a + 1) + 0.05 * np.sin(5 * a)))
    p.add(tube([(0.25, 0.30, 0.25), (0.75, 0.95, 0.72)], 0.020, 5, 'wood'), oak(0.34, 0.03, 0.26, r, bevel=0.01).moved(xf((0.14, 0.22, 0.14), ry=-45, rz=52)))
    return p.add(straws(r, 20, -1.1, 1.1, -1.1, 1.1, 0.02))


def ladder():
    """Leant back against what is behind it, 3.2 m."""
    r = rng_of(2311)
    p = Piece('ladder', ground=False, ao_reach=0.4)
    m = xf((0, 0, 0.55), rx=-14)
    for x in (-0.22, 0.22):
        p.add(tube([(x, -0.02, 0), (x * 0.9, 1.6, 0), (x * 0.8, 3.2, 0)], [0.033, 0.03, 0.025], 5, 'board', uvrot=0), m=m)
    for i in range(10):
        if i != 6:
            p.add(tube([(-0.22, 0.28 + 0.3 * i, 0), (0.22, 0.28 + 0.3 * i, 0)], 0.016, 4, 'wood', caps=False), m=m)
    return p


def trough():
    r = rng_of(2333)
    p = Piece('trough', ao_reach=0.5)
    for s in (-1, 1):
        p.add(oak(1.7, 0.42, 0.06, r, bevel=0.012, chips=1), m=xf((0, 0.32, s * 0.25), rx=s * 12))
        p.add(slab_cut([(-0.22, 0.10), (0.22, 0.10), (0.32, 0.52), (-0.32, 0.52)], -0.03, 0.03, 'board', bevel=0.008, uvrot=90).moved(xf((s * 0.78, 0, 0), ry=90)))
        p.add(oak(0.62, 0.14, 0.12, r, bevel=0.012), m=xf((s * 0.55, 0.07, 0), ry=90))
    p.add(quad((-0.76, 0.40, 0.24), (0.76, 0.40, 0.24), (0.76, 0.40, -0.24), (-0.76, 0.40, -0.24), 'iron', dye=INDIGO, soot=0.2, tint=0.1, wear=0))
    return p.add(straws(r, 4, -0.6, 0.6, -0.15, 0.15, 0.408), grass(r, 0.6, 0.45, 10, 0.32, 0.2), grass(r, -0.5, 0.42, 8, 0.3, 0.2))


# what she put out ------------------------------------------------------------------------------------------------

def plates():
    """His dinner, between two plates, on a cloth. 0.4 m across."""
    r = rng_of(2339)
    p = Piece('plates', ground=False, ao_reach=0.15)
    p.add(cloth((0.42, 0.014, 0.34), r, bevel=0.004, pale=False, dye=INDIGO, tint=0.8, jitter=0.04, drop=('-y',)).moved(xf((0, 0.008, 0), ry=14)))
    plate = [(0.0, 0.012), (0.075, 0.012), (0.10, 0.026), (0.148, 0.034), (0.150, 0.040), (0.10, 0.034), (0.0, 0.022)]
    p.add(lathe(plate, 14, 'cloth_bone', half=1, tint=1.0, wear=0, angle=35))
    p.add(lathe([(a, 0.082 - b) for a, b in plate][::-1], 14, 'cloth_bone', half=1, tint=1.0, wear=0, angle=35, dye=LINEN))
    p.add(lathe([(0.055, 0.069), (0.050, 0.078), (0.0, 0.074)], 10, 'cloth_bone', half=1, tint=0.8, wear=0))
    for s, x in ((-1, -0.19), (1, 0.19)):
        p.add(tube([(x, 0.02, 0.09), (x, 0.02, -0.09)], [0.009, 0.006], 4, 'iron', tint=1.0))
    return p


def cider():
    r = rng_of(2341)
    p = Piece('cider', ao_reach=0.3)
    jar = [(0.0, 0.0), (0.13, 0.0), (0.155, 0.04), (0.16, 0.20), (0.12, 0.30), (0.045, 0.34), (0.045, 0.39), (0.055, 0.40), (0.0, 0.40)]
    p.add(lathe(jar, 11, 'cloth_bone', half=1, angle=50, wear=0, tint=0.9, soot=lambda v: 0.55 * (v[:, 1] > 0.19)).moved(xf((-0.12, 0, 0))), tube([(-0.12 + 0.05, 0.37, 0), (-0.12 + 0.13, 0.35, 0), (-0.12 + 0.12, 0.27, 0)], 0.014, 4, 'cloth_bone', soot=0.5, wear=0))
    for x, z in ((0.16, 0.10), (0.24, -0.08), (0.05, 0.24)):
        p.add(lathe([(0.0, 0.0), (0.035, 0.0), (0.045, 0.10), (0.038, 0.10), (0.03, 0.02), (0.0, 0.02)], 7, 'wood', tint=0.9, angle=40).moved(xf((x, 0, z))))
    return p


def nan_chair():
    """Hers, with her shawl over the back."""
    r = rng_of(2347)
    p = Piece('nan_chair', ao_reach=0.4)
    for s in (-1, 1):
        p.add(tube([(s * 0.21, 0, 0.19), (s * 0.21, 0.50, 0.19)], 0.020, 5, 'wood'), tube([(s * 0.19, 0, -0.18), (s * 0.19, 0.5, -0.19), (s * 0.18, 1.12, -0.26)], 0.020, 5, 'wood'))
        p.add(tube([(s * 0.20, 0.20, -0.18), (s * 0.21, 0.20, 0.19)], 0.012, 4, 'wood', caps=False))
    for y in (0.16, 0.30):
        p.add(tube([(-0.21, y, 0.19), (0.21, y, 0.19)], 0.012, 4, 'wood', caps=False))
    p.add(cloth((0.46, 0.05, 0.42), r, bevel=0.015, jitter=0.01).moved(xf((0, 0.47, 0))))
    p.parts[-1].layer, p.parts[-1].half = 'straw', None
    for y, z in ((0.68, -0.21), (0.84, -0.23), (1.0, -0.25)):
        p.add(wood(0.36, 0.07, 0.014, r, bevel=0.004).moved(xf((0, y, z))))
    for s, l in ((1, 0.62), (-1, 0.45)):
        fn = lambda a, t, s=s, l=l: (-0.24 + 0.48 * a + 0.03 * math.sin(4 * a + 3 * t), 1.13 - l * t - 0.10 * abs(a - 0.5) * t, -0.262 + s * (0.045 + 0.05 * t + 0.02 * math.sin(9 * a)))
        p.add(sheet(fn, 6, 4, (0, 0.1, s), dye=MADDER, tint=0.9, soot=lambda v: 0.10 + 0.22 * (np.abs((v[:, 1] * 9) % 1 - 0.5) < 0.12)))
    p.add(sheet(lambda a, t: (-0.24 + 0.48 * a, 1.13 + 0.012 * math.sin(PI * t), -0.262 - 0.045 + 0.09 * t), 6, 1, (0, 1, 0), dye=MADDER, tint=0.9, soot=0.05))
    return p


def hat(r):
    out = Many()
    out.append(lathe([(0.20, 0.0), (0.215, 0.012), (0.105, 0.03), (0.100, 0.10), (0.075, 0.135), (0.0, 0.14)], 12, 'straw', angle=55, wear=0, tint=1.0, wobble=lambda a, y: 1 + 0.05 * np.sin(2 * a)))
    out.append(lathe([(0.104, 0.032), (0.112, 0.036), (0.108, 0.060), (0.100, 0.062)], 12, 'cloth_bone', dye=CHARCOAL, wear=0, angle=40))
    return out


def straw_hat():
    r = rng_of(2351)
    p = Piece('straw_hat', ground=False, ao_reach=0.12)
    return p.add(hat(r).copy_moved(xf(s=1.15)))


def crow_post():
    """Two sticks and a sack coat. Somebody has been wearing the rest of it."""
    r = rng_of(2357)
    p = Piece('crow_post', ground=False, ao_reach=0.5)
    p.add(pole(1.95, 0.045, 0.035, -0.05, 6, 'board').moved(xf(rz=3)), tube([(-0.78, 1.50, 0), (0.70, 1.42, 0.02)], [0.028, 0.024], 5, 'board'))
    for s in (1, -1):
        fn = lambda a, t, s=s: (-0.66 + 1.28 * a, 1.50 - 0.08 * a - (0.10 + 0.62 * math.sin(PI * a) ** 0.5 * (0.75 + 0.25 * math.sin(11 * a))) * t, s * (0.035 + 0.08 * t * math.sin(PI * a)))
        p.add(sheet(fn, 9, 3, (0, 0.1, s), dye=0, tint=0.4, soot=0.3))
    p.add(rope([(-0.09, 1.10, 0.10), (0.0, 1.08, 0.13), (0.10, 1.10, 0.10)], 0.014, 3))
    for s in (-1, 1):
        p.add(fringe(r, 7, lambda r, s=s: (A([s * 0.70, 1.46, 0.0]), (s, 0, 0.4)), (0.12, 0.24), 0.03))
    return p.add(grass(r, 0, 0.05, 14, 0.42, 0.2), straws(r, 10, -0.5, 0.5, -0.4, 0.5, 0.02))


# light -----------------------------------------------------------------------------------------------------------

def stake_lantern():
    """A crook in the ground with a lamp on it."""
    r = rng_of(2371)
    p = Piece('stake_lantern', ground=False, ao_reach=0.5)
    p.add(pole(1.85, 0.034, 0.028, -0.05, 6, 'wood').moved(xf(rz=-2)))
    p.add(tube([(0.06, 1.80, 0), (0.09, 2.02, 0), (0.22, 2.12, 0), (0.36, 2.06, 0), (0.38, 1.98, 0)], [0.028, 0.026, 0.024, 0.02, 0.016], 5, 'wood'))
    lantern(p, 0.38, 1.52, 0, 1.1, hang=0.34)
    return p.add(grass(r, 0, 0.04, 14, 0.36, 0.18))


def wall_lamp():
    r = rng_of(2377)
    p = Piece('wall_lamp', ground=False, ao_reach=0.4)
    p.add(tube([(0, 2.35, -0.05), (0, 2.42, 0.20), (0, 2.40, 0.44), (0, 2.32, 0.48)], [0.024, 0.022, 0.018, 0.012], 4, 'board'))
    lantern(p, 0, 1.90, 0.48, 1.1, hang=0.30)
    return p


FIELD = [stubble_a, stubble_b, stubble_c, track_a, track_b, thresh_a, thresh_b, hedge_a, hedge_b, barn_wall_a, barn_wall_b, barn_wall_c, barn_wall_d, rick_wall_a, rick_wall_b,
         hurdle_a, hurdle_b, bank_low, brick_low, post_corn, post_stub, gateposts, field_gate, hawthorn, thorn_bush, poppies, grass_tuft, rick, rick_half, rick_long, stook, sheaf, straw_heap,
         cart, cart_wheel, tools_rack, scythe, grindstone, winnower, corn_sacks, grain_heap, ladder, trough, plates, cider, nan_chair, straw_hat, crow_post, stake_lantern, wall_lamp]
FIELD_LIMIT = dict(stubble_a=330, stubble_b=330, stubble_c=280, track_a=160, track_b=240, thresh_a=150, thresh_b=190, hedge_a=1100, hedge_b=1400, barn_wall_a=500, barn_wall_b=500, barn_wall_c=600, barn_wall_d=560, rick_wall_a=600, rick_wall_b=600,
                   hurdle_a=1000, hurdle_b=800, bank_low=700, brick_low=600, post_corn=420, post_stub=340, gateposts=1250, field_gate=500, hawthorn=4600, thorn_bush=1250, poppies=420, grass_tuft=200, rick=1150, rick_half=1000, rick_long=1150,
                   stook=1250, sheaf=440, straw_heap=300, cart=2000, cart_wheel=420, tools_rack=880, scythe=150, grindstone=440, winnower=600, corn_sacks=680, grain_heap=200, ladder=260, trough=360, plates=380, cider=360, nan_chair=500,
                   straw_hat=200, crow_post=400, stake_lantern=400, wall_lamp=250)
