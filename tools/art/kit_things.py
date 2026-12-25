"""The last old things of the Weir, the Long Field and the Round, built again (docs/LOOK.md, "The last old things"): cottage walls, nets, washing, boats, wheels, hurdles, sheaves, garden walls.

    python3 tools/art/kit.py --weir (--field, --snow)      the whole of a place's file, half a minute

Each takes the place of the piece of the same name in kit_weir.py, kit_field.py or kit_snow.py (`renewed`). Origin, footprint and flames stay as they were: the rules measure them.
Timber is the abbey carpenters' `board`, whose worn edges are painted, out of the place's own sheet (kit_yard.made). What is knitted, plaited or bristles is a card that the shader cuts
(layer 16: src/engine/spray.ts in the Field, src/engine/knit.ts at the Weir)."""
import math

import numpy as np
from scipy.spatial import Delaunay

from kit_house import CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM
from kit_masonry import board, boards_panel
from kit_stone import orient, quad
from kit_yard import made
from mesh import A, PI, Part, Piece, lathe, rng_of, stone, tube, xf

THINGS = {}


def thing(place):
    def keep(f):
        THINGS.setdefault(place, []).append(made(place, f))
        return f
    return keep


def renewed(place, makes):
    """The place's own list with what is built here in it."""
    mine = {m.__name__: m for m in THINGS.get(place, [])}
    return [mine.pop(m.__name__, m) for m in makes] + list(mine.values())


# ---- what they share ----------------------------------------------------------------------------------------------------

class Swell:
    """Slow unevenness, metres: a few waves of chance."""

    def __init__(self, r, amp, long, n=7):
        k = r.normal(size=(n, 2))
        k = k / np.linalg.norm(k, axis=1, keepdims=True) * (2 * PI / (long * r.uniform(0.6, 1.7, n)))[:, None]
        self.k, self.f, self.a = k, r.uniform(0, 2 * PI, n), amp * r.uniform(0.5, 1, n) / math.sqrt(n / 2)

    def __call__(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        return sum(a * np.sin(x * k[0] + y * k[1] + f) for a, k, f in zip(self.a, self.k, self.f))


def ragged(r, cx, cy, rx, ry, n=15, rough=0.28):
    """The outline of a place where something has come away."""
    a = np.linspace(0, 2 * PI, n + 1)[:-1] + r.uniform(-0.12, 0.12, n)
    k = 1 + rough * np.sin(2 * a + r.uniform(0, 6)) * 0.7 + r.uniform(-rough, rough, n) * 0.8
    return np.stack([cx + np.cos(a) * rx * k, cy + np.sin(a) * ry * k], 1)


def within(poly, x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    out = np.zeros(x.shape, bool)
    q = np.roll(poly, 1, 0)
    for (ax, ay), (bx, by) in zip(poly, q):
        c = (ay > y) != (by > y)
        out ^= c & (x < (bx - ax) * (y - ay) / (by - ay + 1e-12) + ax)
    return out


def skin(x0, y0, x1, y1, z, layer, r, holes=(), lines=(), step=0.24, keep=None, face=(0, 0, 1), **kw):
    """A flat face with a swell in it (z(x, y)), holes with the outlines given, and corners along lines."""
    nx, ny = max(2, int(round((x1 - x0) / step))), max(2, int(round((y1 - y0) / step)))
    P = [(x, y) for x in np.linspace(x0, x1, nx + 1) for y in (y0, y1)] + [(x, y) for y in np.linspace(y0, y1, ny + 1)[1:-1] for x in (x0, x1)]
    P += [(x + r.uniform(-0.3, 0.3) * step, y + r.uniform(-0.3, 0.3) * step) for x in np.linspace(x0, x1, nx + 1)[1:-1] for y in np.linspace(y0, y1, ny + 1)[1:-1]]
    P = A(P)
    edge = [A(q) for q in (*holes, *lines)]
    edge = [q[(q[:, 0] >= x0) & (q[:, 0] <= x1) & (q[:, 1] >= y0) & (q[:, 1] <= y1)] for q in edge]
    for q in edge:
        if len(q):
            far = np.min(np.hypot(P[:, None, 0] - q[None, :, 0], P[:, None, 1] - q[None, :, 1]), 1) > 0.055
            far |= (np.abs(P[:, 0] - x0) < 1e-6) | (np.abs(P[:, 0] - x1) < 1e-6) | (np.abs(P[:, 1] - y0) < 1e-6) | (np.abs(P[:, 1] - y1) < 1e-6)
            P = np.concatenate([P[far], q])
    P = np.unique(np.round(P, 4), axis=0)
    f = Delaunay(P).simplices
    c = P[f].mean(1)
    d1, d2 = P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]
    ok = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) > 2e-5
    for h in holes:
        ok &= ~within(h, c[:, 0], c[:, 1])
    if keep is not None:
        ok &= keep(c[:, 0], c[:, 1])
    v = np.stack([P[:, 0], P[:, 1], z(P[:, 0], P[:, 1])], 1)
    kw = {'wear': 0, 'angle': 75, **kw}
    return orient(Part(v, f[ok], layer, **kw), face)


def lip(poly, z, deep, layer, inside=lambda x, y: True, **kw):
    """The broken edge round a hole, going back."""
    out, n = [], len(poly)
    c = poly.mean(0)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        m = (a + b) / 2
        if not inside(*m):
            continue
        za, zb = float(z(a[0], a[1])), float(z(b[0], b[1]))
        q = Part([(*a, za), (*b, zb), (b[0] + (c[0] - b[0]) * 0.03, b[1] + (c[1] - b[1]) * 0.03, zb - deep), (a[0] + (c[0] - a[0]) * 0.03, a[1] + (c[1] - a[1]) * 0.03, za - deep)], [(0, 1, 2), (0, 2, 3)], layer, wear=0, angle=20, **kw)
        out.append(orient(q, (c[0] - m[0], c[1] - m[1], 0.2)))
    return out


def tiles(r, at, x0, x1, rows, wide, out=(0, 0.75, 0.65), layer='timber', gone=0.03, moss=0.3, thick=0.030, tint=None):
    """Split shingles from the eaves up, each cut from a board of its own. at(t): (y, z) of the roof, t from 0 at the eaves to 1."""
    p = []
    from masonry import TIMBER
    strips = ('plank0', 'plank1', 'plank2', 'plank3')
    for j in range(rows):
        n = max(3, int(round((x1 - x0) / wide)))
        cuts = np.linspace(x0, x1, n + 1) + (0.5 * (j % 2)) * (x1 - x0) / n
        cuts = np.clip(cuts + np.concatenate([[0], r.uniform(-0.22, 0.22, n - 1) * wide, [0]]), x0, x1)
        if j % 2:
            cuts = np.concatenate([[x0], cuts])
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 0.03 or (r.random() < gone and j):
                continue
            t0, t1 = j / rows, min(1.0, (j + 1.35) / rows)
            (ya, za), (yb, zb) = at(t0), at(t1)
            s = r.uniform(-0.035, 0.03)
            ya, za = ya - s * 0.6, za + s
            lift, turn = thick + r.uniform(0, 0.022), r.uniform(-0.012, 0.012)
            V = [(a + 0.004, ya + lift + turn, za), (b - 0.004, ya + lift - turn, za), (b - 0.004, yb + 0.004, zb), (a + 0.004, yb + 0.004, zb), (a + 0.004, ya + turn, za - 0.004), (b - 0.004, ya - turn, za - 0.004)]
            y0, y1 = TIMBER[strips[r.integers(4)]]
            o, k = r.random(), min(1.0, (b - a) / (y1 - y0))
            y1 = y0 + (y1 - y0) * k if r.random() < 0.5 else y1
            L = math.hypot(yb - ya, zb - za) / 2
            u = {0: (o + L, y1 / 2), 1: (o + L, y0 / 2), 2: (o, y0 / 2), 3: (o, y1 / 2), 4: (o + L + 0.012, y1 / 2), 5: (o + L + 0.012, y0 / 2)}
            F = [(0, 1, 2), (0, 2, 3), (4, 5, 1), (4, 1, 0)]
            q = Part(V, F, layer, uv=A([[u[i] for i in f] for f in F]), angle=20, wear=0, tint=r.uniform(0, 1) if tint is None else tint, soot=0.35 * r.random() ** 2)
            p.append(orient(q, out))
    return p


def cloth_uv(nu, nv, w, h, r, half=1):
    """The clean half of the linen sheet, at its own size."""
    ou = r.random()
    k = min(1.0, 0.46 / max(h / 2, 1e-6))
    return A([(ou + w / 2 * i / nu, 0.015 + 0.5 * half + h / 2 * k * j / nv) for j in range(nv + 1) for i in range(nu + 1)])


def linen(r, at, nu, nv, w, h, dye=LINEN, tint=0.6, soot=0.05, half=1, thick=0.006, layer='cloth_bone', keep=None):
    """A piece of cloth, both sides: at(s, t) -> point."""
    V = A([at(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    f = A([t for j in range(nv) for i in range(nu) for a in [j * (nu + 1) + i] for t in (((a, a + nu + 1, a + nu + 2), (a, a + nu + 2, a + 1)) if (i + j) % 2 else ((a, a + nu + 1, a + 1), (a + 1, a + nu + 1, a + nu + 2)))])
    uv = cloth_uv(nu, nv, w, h, r, half)
    m = dict(dye=dye, tint=tint, soot=soot, wear=0, angle=85)
    a = orient(Part(V, f, layer, uv=uv[f], **m), (0, 0, 1))
    b = Part(a.v - (0, 0, thick), a.f[:, ::-1], layer, uv=a.uv[:, ::-1], **{**m, 'tint': tint * 0.7})
    return [a, b]


def folds(r, w, deep=0.05, pegs=(0.04, 0.5, 0.96), wind=0.10):
    """How cloth hangs from its pegs: it gathers between them and the folds run down and out; wind leans on the lower half. Gives (drop at the top, z) for s, t."""
    ph, n = r.uniform(0, 2 * PI, 5), max(2.0, w * r.uniform(3.4, 4.6))
    pk = A(pegs)

    def f(s, t):
        d = np.min(np.abs(pk - s)) / (np.max(np.diff(pk)) / 2) if len(pk) > 1 else abs(s - 0.5) * 2
        sag = 0.035 * min(1.0, d) ** 1.5 * (1 - t) ** 2
        g = 0.25 + 0.75 * t ** 0.7
        z = deep * g * (math.sin(2 * PI * n * s / 1.0 + ph[0] + 0.8 * t) * 0.62 + math.sin(2 * PI * n * 1.9 * s + ph[1] - 1.3 * t) * 0.26) + wind * t * t * (0.7 + 0.5 * math.sin(PI * s + ph[2] * 0.3)) + 0.02 * math.sin(5 * t + ph[3]) * t
        return sag, z
    return f


def rope(path, rad=0.013, sides=4, layer='cloth_bone', **kw):
    kw = {'soot': 0.35, 'tint': 0.5, 'wear': 0, 'angle': 95, **kw}
    return tube(path, rad, sides, layer, caps=False, **kw)


def turned_cloth(q, half=0):
    return q


# ---- the Weir -------------------------------------------------------------------------------------------------------------

FLOOD, EAVES = 1.18, 2.72
NET = 'spray'


def tide(r):
    s = Swell(r, 0.016, 0.45)
    return lambda x: FLOOD + s(x, np.zeros_like(np.asarray(x, float))) * np.clip((1 - np.abs(np.asarray(x, float))) / 0.2, 0, 1)


def daub(p, r, x0, y0, x1, y1, holes=(), opening=None):
    """Limewash over clay over split laths. The river stood in it as high as a sill: below that it is grey and has begun to come away. holes: (x, y, rx, ry)."""
    sw, line = Swell(r, 0.014, 0.7), tide(r)
    z = lambda x, y: -0.045 + (sw(x, y) + 0.010 * np.sin(np.asarray(y) * 2.1)) * np.clip((1 - np.abs(x)) / 0.18, 0, 1)
    P = [ragged(r, *h) for h in holes]
    xs = np.linspace(x0, x1, max(3, int((x1 - x0) / 0.13)))
    mark = np.stack([xs, line(xs)], 1)
    marks = [mark] if y0 < FLOOD - 0.1 and y1 > FLOOD + 0.1 else []
    streak = Swell(r, 1.0, 0.16)
    up = lambda v: np.clip(0.04 + 0.30 * np.clip((v[:, 1] - 2.15) / 0.45, 0, 1) + 0.16 * np.clip(streak(v[:, 0], v[:, 1] * 0.12), 0, 1), 0, 0.6)
    down = lambda v: np.clip(0.34 + 0.42 * np.clip((0.75 - v[:, 1]) / 0.6, 0, 1) + 0.25 * np.exp(-((v[:, 1] - FLOOD) / 0.05) ** 2) + 0.12 * np.clip(streak(v[:, 0], v[:, 1] * 0.12), -0.5, 1), 0, 0.92)
    o = tuple(r.random(2))
    for low in ((False, True) if marks else (y1 <= FLOOD + 0.1,)):
        q = skin(x0, y0, x1, y1, z, 'riverstone', r, P, marks, keep=(None if not marks else (lambda x, y: y < line(x)) if low else (lambda x, y: y >= line(x))), dye=LINEN, soot=down if low else up, tint=0.55 if low else 0.9, uvoff=o, uvscale=0.8)
        q.pale = 0.35 if low else 1.0
        p.add(q)
    box = lambda x, y: x0 - 0.01 < x < x1 + 0.01 and y0 - 0.01 < y < y1 + 0.01
    for h, q in zip(holes, P):
        p.add(lip(q, z, 0.045, 'riverstone', box, dye=LINEN, soot=0.18, tint=0.7))
        a, b, c, d = max(x0, q[:, 0].min()), min(x1, q[:, 0].max()), max(y0, q[:, 1].min()), min(y1, q[:, 1].max())
        if c < 0.45:                                         # stones, where it stands on them
            s = Swell(r, 0.02, 0.3)
            p.add(skin(a, c, b, d, lambda x, y: -0.085 + s(x, y), 'moss', r, step=0.3, soot=0.2, tint=0.6))
        else:
            p.add(quad((a, c, -0.100), (b, c, -0.100), (b, d, -0.100), (a, d, -0.100), 'mud', soot=0.55, tint=0.3, wear=0))
            for y in np.arange(c + 0.03, d, 0.085):          # laths, some sprung
                k = r.uniform(-0.012, 0.012)
                e = 0.0 if r.random() < 0.75 else r.uniform(-0.10, 0.08)
                p.add(board((a + max(0, e), y, -0.080), (b + min(0, e), y + k, -0.072), 0.034, 0.016, r, 'rail0', 'rail1', up=(0, 0, 1), ends=False, drop=True, soot=0.15))


def lighter(p, k, since=0):
    """Timber that has stood in the weather: paler all over."""
    for q in p.parts[since:]:
        if q.layer == 'timber' and not hasattr(q, 'pale'):
            q.pale = k
    return p


def house_front(p, r, posts=(-0.93,), plate=True):
    for x in posts:
        p.add(board((x, 0, 0.012), (x + r.uniform(-0.01, 0.01), EAVES - 0.16, 0.012), 0.145, 0.10, r, 'beam1', 'beam2', up=(0, 0, 1), drop=True, ends=False, soot=lambda v: np.clip(0.42 - v[:, 1] * 0.30, 0.0, 0.4), tint=0.8))
    p.add(board((-1, EAVES - 0.09, 0.02), (1, EAVES - 0.09, 0.02), 0.17, 0.13, r, 'beam0', 'beam1', up=(0, 0, 1), drop=True, ends=False, soot=0.25))
    p.add(board((-1, 0.10, 0.035), (1, 0.10, 0.035), 0.20, 0.13, r, 'beam2', 'beam0', up=(0, 0, 1), drop=True, ends=False, soot=0.30, tint=0.6))
    for x in (-0.75, -0.25, 0.25, 0.75):                      # rafters' feet
        p.add(board((x, EAVES + 0.02, -0.02), (x, EAVES - 0.055, 0.37), 0.075, 0.075, r, 'beam1', 'rail1', up=(1, 0, 0), soot=0.45))
    sag = r.uniform(0, 0.02)
    at = lambda t: (EAVES - 0.06 + 1.04 * t - sag * math.sin(PI * t), 0.44 - 1.06 * t)
    p.add(quad((-1, EAVES - 0.05, 0.0), (1, EAVES - 0.05, 0.0), (1, EAVES - 0.07, 0.43), (-1, EAVES - 0.07, 0.43), 'tar', soot=0.9, wear=0))
    p.add(tiles(r, at, -1.0, 1.0, 7, 0.27))
    for _ in range(3):                                        # moss, in cushions, where the wet stays
        x, t = r.uniform(-0.85, 0.85), r.uniform(0.02, 0.5)
        y, z = at(t)
        k = r.uniform(0, 6)
        p.add(lathe([(1.0, -0.4), (0.8, 0.45), (0.35, 0.9), (0.0, 1.0)], 7, 'wrack', wear=0, angle=80, soot=0.15, tint=r.random(), uvscale=0.7, wobble=lambda a, yy, k=k: 1 + 0.25 * np.sin(2 * a + k) + 0.15 * np.sin(3 * a - k)).moved(xf((x, y + 0.045, z), rx=42) @ np.diag([r.uniform(0.09, 0.17), 0.05, r.uniform(0.07, 0.12), 1])))
    p.add(quad((1, 0, -0.5), (-1, 0, -0.5), (-1, EAVES + 0.9, -0.5), (1, EAVES + 0.9, -0.5), 'tar', soot=0.6, wear=0))


def weeds(r, spots):
    from kit_weir import tufts
    return tufts(r, spots)


def eel(r, x, y, z, l, s=1.0):
    ph = r.uniform(0, 6)
    return tube([(x + 0.018 * math.sin(3.2 * k + ph) * k, y - l * k, z + 0.012 * math.cos(4 * k + ph)) for k in np.linspace(0, 1, 6)], [0.012 * s, 0.024 * s, 0.026 * s, 0.022 * s, 0.015 * s, 0.004], 5, 'tar', caps=False, wear=0, soot=0.0, tint=0.9, angle=80)


@thing('weir')
def cottage_a():
    """A blind wall. Eels are smoked by hanging them where the smoke comes out."""
    r = rng_of(6011)
    p = Piece('cottage_a', tile='wall')
    daub(p, r, -0.86, 0.2, 1.0, EAVES - 0.17, [(0.50, 0.36, 0.40, 0.26, 17)])
    house_front(p, r)
    p.add(board((0.05, 2.02, 0.09), (0.90, 2.05, 0.09), 0.055, 0.045, r, 'rail1', 'rail0', up=(0, 0, 1)))
    for x in (0.12, 0.83):
        p.add(board((x, 2.03, -0.05), (x, 2.03, 0.12), 0.05, 0.05, r, 'rail0', 'rail1', up=(0, 1, 0)))
    for x in (0.24, 0.37, 0.47, 0.66):
        p.add(eel(r, x, 2.01, 0.125, r.uniform(0.42, 0.62)))
    lighter(p, 0.8)
    p.add(rope([(0.72, 2.06, 0.115), (0.74, 1.72, 0.13), (0.78, 1.60, 0.12), (0.81, 1.75, 0.13), (0.80, 2.05, 0.11)], 0.014))
    return p.add(weeds(r, [(0.2, 0.24, 0.10, 0.16, 0.2), (-0.6, 0.24, 0.10, 0.12, 0.18)]))


@thing('weir')
def cottage_b():
    """A window with its sill and its shutters back, somebody's curtain, and a jug that the water did not reach."""
    r = rng_of(6029)
    p = Piece('cottage_b', tile='wall')
    w, y0, y1 = 0.40, 1.26, 2.16
    daub(p, r, -0.86, 0.2, 1.0, y0 - 0.06, [(-0.55, 0.40, 0.27, 0.24, 14)])
    daub(p, r, -0.86, y0 - 0.06, -w - 0.05, EAVES - 0.17)
    daub(p, r, w + 0.05, y0 - 0.06, 1.0, EAVES - 0.17)
    daub(p, r, -w - 0.05, y1 + 0.05, w + 0.05, EAVES - 0.17)
    house_front(p, r)
    d = -0.22
    p.add(quad((-w, y0, d), (w, y0, d), (w, y1, d), (-w, y1, d), 'tar', soot=0.75, tint=0.0, wear=0))
    for a, b, n in ((((-w, y0), (-w, y1)), (1, 0, 0), 'riverstone'), (((w, y0), (w, y1)), (-1, 0, 0), 'riverstone'), (((-w, y1), (w, y1)), (0, -1, 0), 'wet')):
        (ax, ay), (bx, by) = a
        p.add(orient(quad((ax, ay, 0.0), (bx, by, 0.0), (bx, by, d), (ax, ay, d), n, dye=LINEN if n != 'wet' else 0, soot=0.4, wear=0), b))
    # four panes in their lead: one gone, one stopped with a rag
    for i in range(2):
        for j in range(3):
            if (i, j) == (1, 2):
                continue
            a, b = -w + 0.03 + i * w, y0 + 0.02 + j * (y1 - y0) / 3
            k = r.uniform(-0.012, 0.012)
            p.add(orient(quad((a, b, -0.10 + k), (a + w - 0.05, b, -0.10 - k), (a + w - 0.05, b + (y1 - y0) / 3 - 0.03, -0.10 + k), (a, b + (y1 - y0) / 3 - 0.03, -0.10 - k), 'iron', soot=0.30, tint=r.random(), wear=0), (0, 0, 1)))
    for j in (1, 2):
        p.add(board((-w, y0 + j * (y1 - y0) / 3, -0.09), (w, y0 + j * (y1 - y0) / 3, -0.09), 0.032, 0.032, r, 'rail0', 'rail1', up=(0, 0, 1), ends=False))
    p.add(board((0, y0, -0.085), (0, y1, -0.085), 0.045, 0.04, r, 'rail1', 'rail0', up=(0, 0, 1), ends=False))
    for s in (-1, 1):
        p.add(board((s * (w + 0.035), y0 - 0.08, 0.015), (s * (w + 0.035), y1 + 0.10, 0.015), 0.095, 0.09, r, 'beam2', 'rail1', up=(0, 0, 1), drop=True, ends=False))
        m = xf((s * (w + 0.085), y0 + 0.0, 0.055), ry=s * -9, rz=0 if s < 0 else 2.2)
        for i, st in enumerate(('plank0', 'plank2')):          # a shutter: two boards, two ledges, a brace
            x = s * (0.105 + 0.20 * i)
            p.add(board((x, 0, 0), (x, 0.92 - 0.02 * i, 0), 0.196, 0.028, r, st, 'rail0', up=(0, 0, 1), tint=0.3 + 0.4 * r.random(), soot=0.10), m=m)
        for y in (0.16, 0.74):
            p.add(board((s * 0.02, y, 0.024), (s * 0.40, y + 0.01, 0.024), 0.075, 0.022, r, 'rail1', 'rail0', up=(0, 0, 1), drop=True, soot=0.1), m=m)
            p.add(board((s * -0.05, y, 0.040), (s * 0.24, y, 0.040), 0.035, 0.010, r, 'band0', side=None, up=(0, 0, 1), drop=True), m=m)
    p.add(board((-w - 0.17, y0 - 0.035, 0.075), (w + 0.17, y0 - 0.045, 0.075), 0.30, 0.055, r, 'plank3', 'rail0', up=(0, 1, 0), drop=True, seg=2, sag=0.008, soot=0.1))
    p.add(board((-w - 0.14, y1 + 0.055, 0.02), (w + 0.14, y1 + 0.055, 0.02), 0.12, 0.11, r, 'beam1', 'beam2', up=(0, 0, 1), drop=True, soot=0.2))
    lighter(p, 0.9)
    p.add(orient(quad((-w, y0, 0.0), (w, y0, 0.0), (w, y0, d), (-w, y0, d), 'plank', soot=0.45, wear=0), (0, 1, 0)))
    fn = folds(r, 0.5, 0.030, (0, 0.33, 0.66, 1), 0.0)
    p.add(linen(r, lambda s, t: (-w + 0.02 + (0.36 - 0.10 * math.sin(PI * t * 0.8)) * s, y1 - 0.02 - fn(s, t)[0] - (0.62 + 0.03 * math.sin(7 * s)) * t, -0.155 + fn(s, t)[1]), 6, 4, 0.5, 0.6, dye=MADDER, tint=0.4, soot=0.35)[:1])
    p.add(lathe([(0.055, 0), (0.085, 0.07), (0.080, 0.12), (0.045, 0.18), (0.060, 0.225), (0.040, 0.215), (0.0, 0.14)], 9, 'cloth_bone', half=1, tint=1.0, wear=0, angle=60, soot=0.05).moved(xf((0.20, y0 - 0.012, 0.12))))
    p.add(tube([(0.278, y0 + 0.17, 0.12), (0.325, y0 + 0.15, 0.12), (0.318, y0 + 0.08, 0.12), (0.275, y0 + 0.055, 0.12)], 0.011, 4, 'cloth_bone', half=1, wear=0, tint=0.9))
    return p


@thing('weir')
def cottage_c():
    """A door off the latch on a stone step, and flour sacks against the river that did not help."""
    r = rng_of(6047)
    p = Piece('cottage_c', tile='wall')
    w, h = 0.46, 2.02
    daub(p, r, -0.86, 0.2, -w - 0.08, EAVES - 0.17)
    daub(p, r, w + 0.08, 0.2, 1.0, EAVES - 0.17, [(0.80, 1.62, 0.13, 0.20, 12)])
    daub(p, r, -w - 0.08, h + 0.08, w + 0.08, EAVES - 0.17)
    house_front(p, r)
    p.add(quad((-w, 0, -0.26), (w, 0, -0.26), (w, h, -0.26), (-w, h, -0.26), 'tar', soot=1.0, tint=0, wear=0))
    for s in (-1, 1):
        p.add(board((s * (w + 0.055), 0, 0.02), (s * (w + 0.05), h + 0.06, 0.02), 0.125, 0.15, r, 'beam2' if s < 0 else 'beam0', 'beam1', up=(0, 0, 1), drop=True, ends=False, soot=lambda v: np.clip(0.5 - v[:, 1] * 0.3, 0.0, 0.5)))
        p.add(orient(quad((s * w, 0, 0.0), (s * w, 0, -0.26), (s * w, h, -0.26), (s * w, h, 0.0), 'tar', soot=0.5, wear=0), (-s, 0, 0)))
    p.add(board((-w - 0.17, h + 0.08, 0.03), (w + 0.17, h + 0.07, 0.03), 0.15, 0.16, r, 'beam0', 'beam1', up=(0, 0, 1)))
    m = xf((-w + 0.005, 0.07, -0.02), ry=19)
    for i, st in enumerate(('plank1', 'plank3', 'plank0', 'plank2')):
        x = 0.012 + i * 0.222 + 0.105
        p.add(board((x, 0.01 + r.uniform(0, 0.03), 0), (x, h - 0.05, 0), 0.214, 0.036, r, st, 'rail0', up=(0, 0, 1), soot=lambda v: np.where(v[:, 1] < FLOOD, 0.34, 0.0), tint=r.uniform(0.4, 0.9)), m=m)
    for y in (0.38, 1.58):
        p.add(board((-0.02, y, 0.026), (0.70, y, 0.026), 0.055, 0.012, r, 'band0', side=None, up=(0, 0, 1), drop=True), m=m)
    lighter(p, 0.95)
    p.add(tube([(0.80 + 0.055 * math.sin(a), 1.02 + 0.055 * math.cos(a), 0.040) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.011, 4, 'iron', closed=True, up=A([0, 0, 1.0])), m=m)
    p.add(stone((1.26, 0.17, 0.46), r, bevel=0.045, chips=2, chipsize=0.12, drop=('-y', '-z'), layer='moss', soot=0.1), m=xf((0, 0.07, 0.25)))
    for x, y, a, z in ((0.71, 0.10, 6, 0.24), (0.80, 0.27, -8, 0.21), (0.67, 0.42, 14, 0.19), (-0.72, 0.10, -7, 0.24)):
        p.add(sack(r, 0.50, 0.19, 0.30), m=xf((x, y, z), ry=a, rz=r.uniform(-3, 3)))
    return p.add(weeds(r, [(-0.62, 0.24, 0.12, 0.14, 0.22)]))


def sack(r, l, h, d, dye=LINEN, soot=0.35):
    """Lying, and tired: flat below, a tied neck at one end."""
    ph = r.uniform(0, 6, 3)
    n, k = 9, 5
    V, prof = [], [(-0.60, 0.16, 0.30), (-0.50, 0.30, 0.35), (-0.36, 0.86, 0.90), (0.05, 1.0, 1.0), (0.38, 0.90, 0.95), (0.50, 0.55, 0.55)]
    for x, a, b in prof:
        for i in range(n):
            t = 2 * PI * i / n
            c, s = math.cos(t), math.sin(t)
            q = 1 + 0.07 * math.sin(3 * t + ph[0] + x * 4) + 0.04 * math.sin(5 * t + ph[1])
            y = s * h / 2 * a * q
            V.append((x * l, max(y, -h * 0.42), c * d / 2 * b * q * (1.08 if s < 0 else 1)))
    F = [t for j in range(len(prof) - 1) for i in range(n) for t in ((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n), (j * n + i, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))]
    V.append((0.52 * l, 0, 0))
    V.append((-0.60 * l, 0, 0))
    e = (len(prof) - 1) * n
    F += [(e + i, e + (i + 1) % n, len(V) - 2) for i in range(n)] + [((i + 1) % n, i, len(V) - 1) for i in range(n)]
    from mesh import outward
    uv = A([((v[0] + 1) / 2, 0.55 + 0.4 * ((i % n) / n)) for i, v in enumerate(V)])
    F = A(F)
    q = Part(V, F, 'cloth_bone', uv=uv[F], dye=dye, soot=lambda v: np.clip(soot - v[:, 1] * 1.2 + 0.10 * np.sin(v[:, 0] * 17 + ph[2]), 0.05, 0.8), tint=r.uniform(0.3, 0.8), wear=0, angle=85)
    return [outward(q)] if True else q


# nets: the cord is cut by the shader, 1 unit of texture is 2 m as everywhere

def knitted(at, nu, nv, w, h, r, dye=0, soot=0.1, tint=0.5, back=True, o=None):
    """A net as a surface: at(s, t). What is drawn of it is cord."""
    V = A([at(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    f = A([t for j in range(nv) for i in range(nu) for a in [j * (nu + 1) + i] for t in ((a, a + nu + 1, a + nu + 2), (a, a + nu + 2, a + 1))])
    o = (r.random() * 0.4, r.random() * 0.4) if o is None else o
    uv = A([(o[0] + w / 2 * i / nu, o[1] + h / 2 * j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    m = dict(dye=dye, soot=soot, wear=0, angle=89)
    a = orient(Part(V, f, NET, uv=uv[f], tint=tint, **m), (0, 0, 1))
    return [a, Part(a.v, a.f[:, ::-1], NET, uv=a.uv[:, ::-1], tint=tint * 0.6, **m)] if back else [a]


def corkfloat(r, x, y, z, **k):
    return lathe([(0.0, -0.05), (0.060, -0.045), (0.072, 0.0), (0.060, 0.045), (0.0, 0.05)], 7, 'wet', wear=0, tint=0.95, uvrot=90, uvoff=(r.random(), r.random()), angle=50).moved(xf((x, y, z), **k))


@thing('weir')
def net_curtain():
    """Two metres of a net hung from a spar to dry, double, in folds. Whatever is behind it is only a movement."""
    r = rng_of(6067)
    p = Piece('net_curtain', ground=False, tile='wall', ao_reach=0.4)
    top = 2.62

    def at(s, t, k=0.0, l=2.30):
        x = -1 + 2 * s
        g = math.sin(PI * 3 * s)                              # three swags between the ties, the same at both ends
        y = top - 0.13 * abs(g) * (1 - t) ** 2 - l * t + 0.09 * math.sin(2 * PI * s + 1.0) * t
        z = k + (0.075 * math.sin(2 * PI * 4 * s + 1.4 * t + k * 30) + 0.035 * math.sin(2 * PI * 9 * s - 2.0 * t)) * (0.35 + 0.65 * t) + 0.05 * math.sin(4 * t)
        return (x, y, z)
    p.add(knitted(lambda s, t: at(s, t), 18, 6, 2.6, 2.4, r, dye=LINEN, soot=0.05, tint=0.8))
    p.add(knitted(lambda s, t: at(s, t, -0.07, 1.95), 14, 4, 2.9, 2.1, r, dye=0, soot=0.40, tint=0.4))
    for s0, w, l in ((0.09, 0.16, 0.97), (0.42, 0.13, 0.80), (0.66, 0.19, 1.0), (0.90, 0.12, 0.72)):   # where it hangs in a rope of itself
        def fn(s, t, s0=s0, w=w, l=l):
            q = A(at(s0, t * l)) + (0, 0, 0.045)
            wd = w * (0.42 + 0.58 * abs(math.sin(PI * (0.12 + t * 0.95))))
            return (q[0] + wd * (s - 0.5), q[1], q[2] + 0.05 * math.sin(PI * s) + 0.012 * math.sin(6 * PI * s))
        p.add(knitted(fn, 5, 6, 0.95, 2.3 * l * 1.5, r, dye=GREEN if w > 0.15 else 0, soot=0.25, tint=0.3, back=False))
    p.add(tube([(-1.0, 2.66, 0), (0, 2.645, 0), (1.0, 2.66, 0)], 0.045, 6, 'wet', caps=False, uvrot=0, soot=0.1))
    for x in (-0.66, 0.0, 0.66, 1.0):
        p.add(rope([(x, top + 0.09, 0.0), (x + 0.02, top + 0.02, 0.052), (x, top - 0.03, 0.02)], 0.012, 3))
    p.add(lathe([(0.075, 0), (0.070, 1.4), (0.058, 2.78), (0.03, 2.84), (0.0, 2.85)], 7, 'plank', uvrot=90, wear=0, soot=lambda v: np.clip(0.5 - v[:, 1] * 0.5, 0.05, 0.5), angle=50), m=xf((-1, 0, 0), rz=0.8))
    line = [at(s, 1.0) for s in np.linspace(0, 1, 13)]
    p.add(rope(line, 0.013, 3, soot=0.25))
    for k in range(6):
        x, y, z = at((k + 0.5) / 6, 1)
        p.add(glass(r, x, y - 0.05, z, 0.085) if k in (1, 4) else corkfloat(r, x, y - 0.01, z, rx=90, ry=r.uniform(-30, 30)))
    return p


def glass(r, x, y, z, s):
    from kit_weir import ball
    return ball(r, x, y, z, s)


@thing('weir')
def net_rack():
    """A net over a rail, half mended, the needle still in it."""
    r = rng_of(6073)
    p = Piece('net_rack', ao_reach=0.6)
    for x in (-0.95, 0.95):
        for s in (-1, 1):
            p.add(board((x, 0, s * 0.33), (x, 1.46, -s * 0.03), 0.075, 0.055, r, 'beam1' if s > 0 else 'beam2', 'rail0', up=(1, 0, 0), soot=lambda v: np.clip(0.4 - v[:, 1] * 0.6, 0.03, 0.4)))
        p.add(board((x + 0.04, 0.46, -0.24), (x + 0.04, 0.48, 0.24), 0.055, 0.03, r, 'rail1', 'rail0', up=(1, 0, 0)))
        p.add(rope([(x - 0.05, 1.33, 0.05), (x + 0.02, 1.40, 0.07), (x + 0.06, 1.33, 0.0), (x, 1.29, -0.05), (x - 0.05, 1.33, 0.05)], 0.014, 3))
    p.add(tube([(-1.12, 1.385, 0), (0, 1.365, 0), (1.12, 1.385, 0)], [0.036, 0.040, 0.034], 6, 'wet', soot=0.1))
    ph = r.uniform(0, 6, 4)
    for s, l, x0, x1 in ((1, 1.20, -0.88, 0.80), (-1, 0.95, -0.82, 0.88)):
        def at(a, t, s=s, l=l, x0=x0, x1=x1, lift=0.0):
            e = l * (0.86 + 0.14 * math.sin(5.5 * a + ph[0]) + 0.05 * math.sin(13 * a + ph[1]))
            y = 1.425 - e * t
            lie = max(0.0, 0.05 - y)                          # what is too long lies on the boards
            return (x0 + (x1 - x0) * a + 0.03 * math.sin(6 * t + ph[2]), max(0.035, y) + lift, s * (0.035 + 0.24 * t ** 0.8 + 0.030 * math.sin(15 * a + ph[3] + 2 * t) * (0.4 + t) + lie * 1.2 + lift))
        p.add(knitted(at, 11, 5, 1.95, 1.5 * l, r, dye=LINEN if s > 0 else 0, soot=0.06 if s > 0 else 0.4, tint=0.75))
        if s > 0:
            p.add(knitted(lambda a, t: A(at(a * 0.55 + 0.02, t * 0.92)) + (0.03, 0.012, 0.045 + 0.02 * math.sin(20 * a)), 9, 5, 1.6, 1.6, r, dye=GREEN, soot=0.3, tint=0.3, back=False))
            p.add(rope([A(at(a, 1.0)) + (0, 0.0, 0.01) for a in np.linspace(0, 1, 9)], 0.014, 3))
            for a in (0.12, 0.38, 0.52, 0.86):
                q = at(a, 1.0)
                p.add(corkfloat(r, q[0], q[1] + 0.02, q[2] + 0.03, rx=90, ry=r.uniform(-40, 40)))
    p.add(glass(r, 0.62, 0.11, 0.42, 0.11), board((0.05, 1.43, 0.05), (0.27, 1.415, 0.09), 0.030, 0.012, r, 'rail1', 'rail0'))
    p.add(rope([(0.27, 1.42, 0.09), (0.33, 1.2, 0.20), (0.30, 1.0, 0.27)], 0.006, 3, soot=0.0, tint=1.0))
    return p


@thing('weir')
def washing():
    """Four things on a line. They have been out since before the water."""
    r = rng_of(6079)
    p = Piece('washing', ground=True, ao_reach=0.5)
    for x in (-2.1, 2.1):
        p.add(lathe([(0.062, 0), (0.055, 1.2), (0.045, 2.18), (0.02, 2.23), (0.0, 2.24)], 7, 'plank', uvrot=90, wear=0, angle=50, soot=lambda v: np.clip(0.5 - v[:, 1] * 0.5, 0.05, 0.5)), m=xf((x, 0, 0), rz=np.sign(x) * -3))
        p.add(board((x - 0.16, 2.02, 0), (x + 0.16, 2.03, 0), 0.05, 0.05, r, 'rail1', 'rail0', up=(0, 0, 1)))
    line = lambda x: 2.08 - 0.24 * (1 - (x / 2.1) ** 2)
    hang(p, r, line, ((-1.45, 0.86, 1.32, LINEN, 'sheet', 0.10), (-0.52, 0.52, 0.86, 0, 'shirt', 0.10), (0.42, 0.62, 0.92, INDIGO, 'apron', 0.05), (1.32, 0.40, 1.05, LINEN, 'long', 0.18)), 0.055, 0.12)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-2.1, 2.1, 9)], 0.012, 3))
    return p


def hang(p, r, line, things, deep, wind):
    """Washing. (x, width, length, dye, kind, dirt)."""
    for x, w, l, dye, kind, dirt in things:
        ph = r.uniform(0, 6, 4)
        n = 0.60 if dye else 0.45

        def lay(left, right, y0, y1, nu, nv, pegs, d=deep, wn=wind, t0=0.0, tn=n, hem=True, t1=1.0):
            """left(t), right(t): the two edges; t0: how far down the whole thing it begins."""
            ww = right(0.5) - left(0.5)
            f = folds(r, ww, d * min(1.2, ww ** 0.5 + 0.2), pegs, wn)

            def at(s, t):
                T = t0 + (t1 - t0) * t
                sag, z = f(s, T)
                X = left(t) + (right(t) - left(t)) * s
                return (x + X, line(x + X) - 0.012 - (sag if t0 == 0 else 0) + y0 + (y1 - y0) * t + 0.018 * math.sin(6 * s + ph[1]) * t, z)
            so = lambda v: np.clip(dirt + 0.25 * np.clip((line(x) - v[:, 1]) / l - 0.75, 0, 1) + 0.08 * np.sin(v[:, 0] * 9 + ph[3]) * np.sin(v[:, 1] * 5 + ph[1]), 0, 0.7)
            q = linen(r, at, nu, nv, ww, abs(y1 - y0), dye=dye, tint=tn, soot=so)
            p.add(q)
            if hem:                                           # the hem, doubled
                h = 0.035 / max(0.1, abs(y1 - y0))
                p.add(linen(r, lambda s, t: A(at(s, 1 - h * (1 - t))) + (0, 0, 0.004), nu, 1, ww, 0.04, dye=dye, tint=tn, soot=dirt + 0.22)[:1])
            return at
        if kind == 'shirt':
            at = lay(lambda t: -w * (0.46 + 0.06 * t), lambda t: w * (0.46 + 0.06 * t), 0.0, -l, 10, 5, (0.06, 0.94))
            for s in (-1, 1):                                 # sleeves, hanging straight down from the shoulder and blown out a little
                a, b = (lambda t, s=s: s * w * (0.36 + 0.22 * t)), (lambda t, s=s: s * w * (0.66 + 0.40 * t))
                lay(*((a, b) if s > 0 else (b, a)), -0.02, -l * 0.60, 4, 5, (0.5,), deep * 0.8, wind * 1.6)
            p.add(linen(r, lambda s, t: A(at(0.40 + 0.20 * s, 0.03 + 0.22 * t)) + (0, 0, 0.007), 2, 2, 0.1, 0.2, dye=dye, tint=0.2, soot=0.55)[:1])   # the slit at the neck
        elif kind == 'apron':
            lay(lambda t: -w * (0.42 + 0.10 * t), lambda t: w * (0.42 + 0.10 * t), -0.05, -l, 11, 7, (0.03, 0.97))
            lay(lambda t: -w * 0.43, lambda t: w * 0.43, 0.0, -0.075, 8, 1, (0.03, 0.97), hem=False, tn=0.9)
            for s in (-1, 1):
                p.add(linen(r, lambda a, t, s=s: (x + s * w * (0.44 + 0.02 * a + 0.05 * math.sin(3 * t + s)), line(x) - 0.03 - 0.62 * t, 0.03 * math.sin(5 * t + s) + 0.10 * t * t), 1, 5, 0.03, 0.6, dye=dye, tint=0.8, soot=dirt))
        elif kind == 'long':
            lay(lambda t: -w * (0.50 + 0.05 * t), lambda t: w * (0.50 + 0.05 * t), 0.0, -l * 0.40, 7, 3, (0.05, 0.95), hem=False, t1=0.42)
            for s in (-1, 1):
                a, b = (lambda t, s=s: s * w * 0.10 * t), (lambda t, s=s: s * w * (0.55 + 0.03 * t))
                lay(*((a, b) if s > 0 else (b, a)), -l * 0.40 + 0.03, -l * (1.0 if s > 0 else 0.97), 4, 5, (0.05, 0.95), t0=0.38)
        else:
            at = lay(lambda t: -w * 0.5, lambda t: w * 0.5, 0.0, -l, max(9, int(w * 13)), 4, (0.03, 0.5, 0.97))
            if r.random() < 0.8:                              # mended
                a0, b0 = r.uniform(0.15, 0.6), r.uniform(0.45, 0.7)
                p.add(linen(r, lambda s, t: A(at(a0 + 0.16 / w * s, b0 + 0.18 / l * t)) + (0, 0, 0.007), 3, 3, 0.16, 0.18, dye=0 if dye else INDIGO, tint=0.5, soot=dirt + 0.15)[:1])
        for s in ((-0.44, 0.44) if kind != 'sheet' else (-0.47, 0.0, 0.47)):
            y = line(x + s * w)
            p.add(board((x + s * w, y - 0.055, 0.006), (x + s * w, y + 0.045, 0.006), 0.024, 0.030, r, 'rail1', 'rail0', up=(0, 0, 1)))


@thing('weir')
def eel_traps():
    """Three plaited of withies, a bottle with a neck that lets one in and not out, and the lid of one."""
    r = rng_of(6091)
    p = Piece('eel_traps', ao_reach=0.4)
    prof = [(0.150, 0.0), (0.175, 0.10), (0.185, 0.35), (0.165, 0.62), (0.105, 0.82), (0.070, 0.92), (0.088, 1.0)]
    for (x, y, z), ry, rx, s in (((-0.34, 0.17, 0.10), 8, 88, 0.98), ((0.10, 0.17, 0.16), -12, 90, 1.0), ((-0.10, 0.44, 0.14), 20, 84, 0.90)):
        m = xf((x, y, z - 0.45), ry=ry, rx=rx, s=s) if True else None
        q = lathe([(a * 0.93, b) for a, b in prof[::2]], 8, 'tar', wear=0, soot=0.85, tint=0, angle=80)
        p.add(q, m=m)
        k = lathe(prof, 10, NET, wear=0, angle=80, dye=MUSTARD, soot=0.1, tint=0.7)
        a = np.arctan2(k.v[k.f][..., 0], k.v[k.f][..., 2]) / (2 * PI)
        a = np.where(a - a[:, :1] > 0.5, a - 1, np.where(a - a[:, :1] < -0.5, a + 1, a))
        k.uv = np.stack([a * 0.4125, k.v[k.f][..., 1] * 0.42], -1)   # 12 withies' crossings round it, whole
        p.add(k, m=m)
        for rr, h in ((0.158, 0.02), (0.190, 0.30), (0.170, 0.60), (0.094, 0.99)):
            p.add(tube([(rr * math.sin(t), h, rr * math.cos(t)) for t in np.linspace(0, 2 * PI, 10)[:-1]], 0.013, 3, 'wood', closed=True, up=A([0, 1.0, 0]), wear=0, tint=0.9, soot=0.05), m=m)
        for t in np.linspace(0, 2 * PI, 7)[:-1]:
            p.add(tube([(a * 1.02 * math.sin(t), b, a * 1.02 * math.cos(t)) for a, b in prof[1::2]], 0.008, 3, 'wood', caps=False, wear=0, tint=0.8, soot=0.05), m=m)
    p.add(rope([(-0.42, 0.10, 0.42), (-0.20, 0.03, 0.62), (0.16, 0.025, 0.60), (0.34, 0.03, 0.46), (0.52, 0.025, 0.50)], 0.014, 4))
    return p


# the boat, and the wheel

def strakes(p, r, st, strips, inner=True, soot=0.1, tint=0.2):
    """A hull of planks: st is (x, [(z, y), ...]) from the keel to the rail; each strake its own board, lapped over the one below."""
    from masonry import TIMBER
    for j, strip in enumerate(strips):
        y0, y1 = TIMBER[strip]
        for s in (-1, 1):
            o = r.random()
            for side in ((1, -1) if inner else (1,)):
                V, UV, F = [], [], []
                for x, sec in st:
                    (za, ya), (zb, yb) = sec[j], sec[j + 1]
                    lap = 0.016 * (1 if j else 0)
                    off = 0.0 if side > 0 else -0.026
                    V += [(x, ya - (0.012 if j else 0), s * (za + lap + off)), (x, yb, s * (zb + off))]
                    UV += [(o + x / 2, y1 / 2), (o + x / 2, y0 / 2)]
                n = len(st)
                for i in range(n - 1):
                    F += [(2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1)]
                F = A(F)
                q = Part(V, F, 'timber', uv=A(UV)[F], wear=0, angle=35, tint=tint + 0.15 * r.random(), soot=soot if side > 0 or callable(soot) else soot + 0.2)
                p.add(orient(q, (0, 0.25 * side if j else -side, s * side)))


@thing('weir')
def punt():
    """Flat-bottomed, square at both ends, tarred, a pole and an eel spear laid in it, and some of the river. The waterline is at 0."""
    r = rng_of(6101)
    p = Piece('punt', ground=False)
    st = []
    for x, b, lift in ((-2.1, 0.36, 0.30), (-1.7, 0.47, 0.06), (-0.8, 0.54, -0.10), (0.6, 0.54, -0.10), (1.6, 0.47, 0.06), (2.1, 0.36, 0.30)):
        top = 0.38 + abs(x) * 0.03
        mid = (lift + top) / 2
        st.append((x, [(0.0, lift), (b * 0.88, lift), (b * 0.95, mid), (b, top)]))
    strakes(p, r, st, ('plank0', 'plank1', 'plank3'), soot=lambda v: np.clip(0.55 - v[:, 1] * 0.9, 0.12, 0.6))
    # rails, ends, ribs, bottom boards
    for s in (-1, 1):
        for a, b in zip(st, st[1:]):
            p.add(board((a[0], a[1][-1][1] + 0.012, s * (a[1][-1][0] - 0.012)), (b[0], b[1][-1][1] + 0.012, s * (b[1][-1][0] - 0.012)), 0.062, 0.030, r, 'rail1', 'rail0', up=(0, 1, 0), ends=False, tint=0.8))
    for s in (-1, 1):
        p.add(board((s * 2.10, 0.37, -0.36), (s * 2.10, 0.37, 0.36), 0.16, 0.045, r, 'plank2', 'rail0', up=(1, 0, 0)))
        p.add(board((s * 1.93, 0.455, -0.42), (s * 1.93, 0.455, 0.42), 0.24, 0.04, r, 'plank0', 'rail0', up=(0, 1, 0)), board((s * 1.70, 0.445, -0.45), (s * 1.70, 0.445, 0.45), 0.20, 0.036, r, 'plank3', 'rail0', up=(0, 1, 0)))
        p.add(tube([(s * 2.0 + 0.055 * math.sin(a), 0.49, 0.055 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8)[:-1]], 0.012, 4, 'iron', closed=True, up=A([0, 1.0, 0])))
    for x in (-1.15, -0.45, 0.25, 0.95):
        for s in (-1, 1):
            p.add(board((x, -0.06, s * 0.45), (x, 0.40, s * 0.515), 0.05, 0.04, r, 'rail0', 'rail1', up=(1, 0, 0), ends=False, soot=0.3))
        p.add(board((x, -0.055, -0.46), (x, -0.055, 0.46), 0.05, 0.045, r, 'rail1', 'rail0', up=(0, 1, 0), ends=False, soot=0.35))
    for z, st_ in ((-0.30, 'plank1'), (-0.05, 'plank2'), (0.22, 'plank0')):
        p.add(board((-1.25, -0.015, z), (1.05 - 0.3 * (z > 0), -0.015, z + 0.01), 0.22, 0.022, r, st_, 'rail0', up=(0, 1, 0), drop=True, soot=0.2))
    p.add(board((0.72, 0.30, -0.51), (0.72, 0.30, 0.51), 0.24, 0.042, r, 'plank3', 'rail1', up=(0, 1, 0), tint=0.8), board((-0.72, 0.30, -0.51), (-0.72, 0.30, 0.51), 0.26, 0.042, r, 'plank2', 'rail1', up=(0, 1, 0), tint=0.7))
    p.add(tube([(-1.85, 0.51, 0.22), (0.4, 0.475, 0.05), (2.75, 0.54, -0.14)], [0.026, 0.030, 0.026], 6, 'wet', soot=0.05), tube([(-1.6, 0.50, -0.20), (1.35, 0.50, -0.30)], 0.019, 5, 'wet', soot=0.1))
    for k in (-1, 0, 1):
        p.add(tube([(1.35, 0.50, -0.30), (1.45, 0.50, -0.303 + k * 0.045), (1.72, 0.505, -0.305 + k * 0.06)], [0.012, 0.012, 0.004], 4, 'iron', caps=False))
    for k in range(3):
        R = 0.17 - 0.035 * k
        p.add(rope([(1.28 + R * math.sin(a), 0.012 + 0.026 * k, 0.12 + R * math.cos(a)) for a in np.linspace(0, 2 * PI, 10)], 0.017, 4))
    lighter(p, 0.9)
    ph = r.uniform(0, 6)
    p.add(lathe([(0.30, -0.02), (0.27, 0.07), (0.15, 0.13), (0.0, 0.15)], 10, 'mud', wear=0, soot=0.85, angle=80, wobble=lambda a, y: 1 + 0.2 * np.sin(2 * a + ph)).moved(xf((-1.18, 0, 0.05))))
    p.add(knitted_mound(r, 0.33, 0.17, ph).moved(xf((-1.18, 0, 0.05))))
    return p


def knitted_mound(r, R, h, ph, dye=LINEN):
    q = lathe([(R, 0.0), (R * 0.86, h * 0.55), (R * 0.45, h * 0.92), (0.0, h)], 10, NET, wear=0, angle=80, dye=dye, soot=0.1, tint=0.8, wobble=lambda a, y: 1 + 0.2 * np.sin(2 * a + ph))
    c = q.v[q.f]
    q.uv = np.stack([c[..., 0] * 0.75, c[..., 2] * 0.75], -1)
    return q


@thing('weir')
def great_wheel():
    """Undershot, 9 m across, two rims of felloes held with iron, paddles that the river has been at. The axle runs along z through the origin, so that the game can turn it."""
    r = rng_of(6113)
    p = Piece('great_wheel', ground=False, ao_reach=1.4)
    N, R, W = 20, 4.35, 0.72
    P = lambda q, a, z: (math.cos(a) * q, math.sin(a) * q, z)
    for s in (-1, 1):
        for q, w, h, strip in ((R, 0.13, 0.36, 'plank'), (R - 1.15, 0.10, 0.20, 'beam')):
            for i in range(N):
                a, b = 2 * PI * i / N, 2 * PI * (i + 1) / N
                st = f'plank{r.integers(4)}' if strip == 'plank' else f'beam{r.integers(3)}'
                rad = A(P(1, (a + b) / 2, 0))
                e = 0.004
                p.add(board(P(q, a + e, s * W), P(q, b - e, s * W), h, w, r, st, 'beam2', up=(0, 0, s), ends=False, soot=0.28 * r.random() ** 2, tint=r.random()))
                if strip == 'plank' and i % 2 == 0:            # a strap over the joint
                    c = A(P(q, a, s * (W + w / 2 + 0.008)))
                    t = A([-math.sin(a), math.cos(a), 0]) * 0.17
                    p.add(board(c - t, c + t, 0.055, 0.014, r, 'band0', side=None, up=(0, 0, s), drop=True))
        for i in range(8):
            a = 2 * PI * (i + 0.5) / 8
            p.add(board(P(0.24, a, s * (W - 0.02)), P(R - 0.08, a, s * (W - 0.02)), 0.21, 0.13, r, f'beam{i % 3}', 'beam1', up=(0, 0, s), ends=False, soot=0.15, taper=0.86))
    for i in range(N):
        a = 2 * PI * i / N
        if i == 13:
            continue
        w = W + 0.18 if i != 6 else 0.35
        for k, st in ((0, 'plank0'), (1, 'plank2')):            # each paddle two boards; the outer is the one that splits
            c = R + 0.03 - 0.40 * k
            z1 = w - (r.uniform(0.1, 0.5) if k == 0 and r.random() < 0.3 else 0)
            p.add(board(P(c, a, -w), P(c, a, z1), 0.385, 0.05, r, st if i % 3 else 'plank3', 'rail0', up=(-math.sin(a), math.cos(a), 0), soot=0.10 + 0.25 * (k == 0), tint=r.random()))
    lighter(p, 0.7)
    p.add(tube([(0, 0, -1.5), (0, 0, 1.5)], 0.32, 12, 'plank', angle=40, wear=0, uvscale=1.0))
    for z in (-1.42, -0.98, -0.45, 0.45, 0.98, 1.42):
        p.add(tube([(0, 0, z - 0.045), (0, 0, z + 0.045)], 0.342, 12, 'iron', angle=40))
    for i in range(8):                                        # wedges between spokes and axle
        a = 2 * PI * i / 8
        for s in (-1, 1):
            p.add(board(P(0.30, a, s * (W - 0.02)), P(0.62, a, s * (W - 0.02)), 0.10, 0.09, r, 'rail0', 'rail1', up=(0, 0, s), soot=0.2))
    for i in (1, 2, 4, 7, 8, 11, 14, 16, 17):                 # weed on the paddles, hanging as it was when they stopped
        a = 2 * PI * i / N
        p.add(weeds(r, [(0, 0, W * r.uniform(-0.6, 0.6), 0.45, 0.6)]), m=xf(P(R + 0.12, a, 0)))
    return p


# ---- the Long Field --------------------------------------------------------------------------------------------------------

EARLESS = 64                                                  # u from here on is straw without an ear: src/engine/knit.ts


def straw_card(r, base, way, h, w, n, droop=0.10, normal=None, tint=None, ears=True, segs=2, soot=0.0, side=None, two=True):
    """n straws standing side by side on a card that bends the way it leans."""
    base, way = A(base, float), A(way, float) / np.linalg.norm(way)
    side = A(side if side is not None else np.cross(way, (0.13, 0.99, 0.07) if abs(way[1]) < 0.97 else (0.3, 0, 0.95)), float)
    side /= max(np.linalg.norm(side), 1e-9)
    out = A([way[0], 0, way[2]])
    V, UV = [], []
    o = float(r.integers(0, 50)) + (0 if ears else EARLESS)
    for i in range(segs + 1):
        t = i / segs
        c = base + way * h * t + out * droop * t * t - (0, droop * 0.7 * t * t * (np.linalg.norm(out) + 0.15), 0)
        k = w * (0.72 + 0.45 * t)
        V += [c - side * k / 2, c + side * k / 2]
        UV += [(o, t * 0.995), (o + n, t * 0.995)]
    F = A([q for i in range(segs) for q in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))])
    nn = A(normal, float) if normal is not None else out * 0.75 + (0.08, 0.75, 0.08)
    nn = np.tile(nn / np.linalg.norm(nn), (len(V), 1))
    m = dict(n=nn, wear=0, tint=r.random() if tint is None else tint, soot=soot)
    a = Part(V, F, 'bristle', uv=A(UV)[F], **m)
    return [a, Part(V, F[:, ::-1], 'bristle', uv=A(UV)[F][:, ::-1], **m)] if two else [a]


def sheaf_at(r, s=1.0, cards=9):
    """Standing on its butt, 1 m: cut straw below, a band of twisted straw, and ears that hang outward."""
    out = []
    ph = r.uniform(0, 6, 2)
    out.append(lathe([(0.0, 0.012), (0.10, 0.004), (0.163, 0.010)], 9, 'litter', angle=60, wear=0, tint=0.9, uvscale=2.6, soot=0.12, flip=True, wobble=lambda a, y: 1 + 0.09 * np.sin(3 * a + ph[0]) + 0.06 * np.sin(5 * a + ph[1])))
    out.append(lathe([(0.165, 0.0), (0.150, 0.14), (0.096, 0.40), (0.105, 0.52), (0.135, 0.66), (0.10, 0.76), (0.0, 0.79)], 9, 'straw', uvrot=90, angle=75, wear=0, tint=r.uniform(0.5, 0.9), uvoff=(r.random(), r.random()),
                     soot=lambda v: np.clip(0.34 - v[:, 1] * 0.7, 0, 0.34) + 0.35 * (v[:, 1] > 0.70), wobble=lambda a, y: 1 + 0.09 * np.sin(3 * a + ph[0]) + 0.06 * np.sin(5 * a + ph[1])))
    out.append(tube([(0.106 * math.sin(a), 0.405 + 0.012 * math.sin(2 * a + ph[0]), 0.106 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9)[:-1]], 0.019, 4, 'straw', closed=True, up=A([0, 1.0, 0]), wear=0, tint=0.2, soot=0.35))
    for i in range(cards):
        a = 2 * PI * (i + r.uniform(-0.25, 0.25)) / cards
        d = A([math.sin(a), 0, math.cos(a)])
        k = i % 3
        lean = (0.42, 0.20, 0.62)[k] + r.uniform(-0.06, 0.06)
        out += straw_card(r, d * (0.085, 0.05, 0.10)[k] + (0, (0.52, 0.56, 0.46)[k], 0), d * lean + (0, 1, 0), r.uniform(0.44, 0.56), 0.21, 9, droop=r.uniform(0.05, 0.15), segs=2, side=(d[2], 0, -d[0]), tint=r.uniform(0.45, 1.0))
    for i in range(4):                                        # what sticks out of the butt
        a = 2 * PI * (i + r.random()) / 4
        d = A([math.sin(a), 0, math.cos(a)])
        out += straw_card(r, d * 0.12 + (0, 0.26, 0), d * 0.38 + (0, -1, 0), 0.25, 0.17, 8, droop=0.0, ears=False, segs=1, side=(d[2], 0, -d[0]), normal=d + (0, 0.6, 0), tint=r.random(), soot=0.2)
    return [q.moved(xf(s=s)) for q in out]


@thing('field')
def rick_half():
    """The old rick with new sheaves on it."""
    import kit_field
    old = kit_field.sheaf_body
    try:
        kit_field.sheaf_body = lambda r, s=1.0: kit_field.Many(sheaf_at(r, s, 8))
        return kit_field.rick_half()
    finally:
        kit_field.sheaf_body = old


def put(p, parts, m):
    for q in parts:
        p.add(q, m=m)


@thing('field')
def stook():
    r = rng_of(6211)
    p = Piece('stook', ground=False, ao_reach=0.5)
    for i in range(3):
        for s in (-1, 1):
            put(p, sheaf_at(r, 1.10, 8), xf((-0.36 + 0.36 * i + r.uniform(-0.03, 0.03), 0, s * 0.31), rx=-s * (19 + r.uniform(-3, 3)), ry=r.uniform(-60, 60), rz=(i - 1) * -5))
    from kit_field import straws
    return p.add(straws(r, 14, -0.8, 0.8, -0.7, 0.7, 0.02))


@thing('field')
def sheaf():
    r = rng_of(6217)
    p = Piece('sheaf', ground=False, ao_reach=0.4)
    put(p, sheaf_at(r, 1.08), xf((-0.47, 0.145, 0), rz=-87, ry=0))
    put(p, sheaf_at(r, 1.02), xf((-0.40, 0.135, 0.33), rz=-86, ry=14))
    from kit_field import straws
    return p.add(straws(r, 12, -0.8, 0.8, -0.4, 0.7, 0.02))


@thing('field')
def straw_heap():
    """Loose, as it falls off a fork."""
    r = rng_of(6221)
    p = Piece('straw_heap', ground=False, ao_reach=0.4)
    ph = r.uniform(0, 6, 3)
    H = lambda x, z: 0.46 * np.clip(1 - (np.hypot(x * 1.05 + 0.08 * np.sin(z * 4 + ph[0]), z) / 0.98) ** 1.7, -0.05, 1) * (1 + 0.20 * np.sin(x * 5 + ph[1]) * np.sin(z * 4.4 + ph[2]))
    g = np.linspace(-1.08, 1.08, 11)
    V = [(x + r.uniform(-0.04, 0.04), H(x, z) + r.uniform(-0.02, 0.03), z + r.uniform(-0.04, 0.04)) for z in g for x in g]
    F = [q for j in range(10) for i in range(10) for a in [j * 11 + i] if max(V[a][1], V[a + 1][1], V[a + 11][1], V[a + 12][1]) > 0.0 for q in ((a, a + 12, a + 1), (a, a + 11, a + 12))]
    p.add(orient(Part(V, F, 'litter', angle=80, wear=0, tint=0.95, uvscale=0.9, soot=lambda v: np.clip(0.22 - v[:, 1] * 0.8, 0, 0.22)), (0, 1, 0)))
    p.parts[-1].pale = 0.55
    for i in range(44):
        a, t = 2.4 * i + r.uniform(-0.3, 0.3), (r.random() * 0.93) ** 0.55
        d = A([math.sin(a), 0, math.cos(a)])
        x, z = d[0] * t * 0.92, d[2] * t * 0.92
        q = r.uniform(-1.1, 1.1)
        w = A([math.sin(a + q), r.uniform(0.12, 0.62) * (1.2 - t), math.cos(a + q)])
        p.add(straw_card(r, (x - w[0] * 0.1, max(0.02, float(H(x, z)) - 0.03), z - w[2] * 0.1), w, r.uniform(0.32, 0.50), 0.24, 7, droop=0.10, ears=False, segs=2 if i % 2 else 1, normal=(d[0] * t * 0.7, 1, d[2] * t * 0.7), two=i % 3 == 0))
    from kit_field import straws
    return p.add(straws(r, 14, -1.2, 1.2, -1.2, 1.2, 0.02))


def hurdle_of(name, seed, gone=False):
    """Split hazel, woven wet and dried in the sun. Two metres; the ends of the rods are turned round the last stake."""
    from kit_field import grass
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='wall', ao_reach=0.4)
    z0, n = -0.18, 7
    xs = [-0.97 + 1.94 * i / (n - 1) for i in range(n)]
    for i, x in enumerate(xs):
        lean = r.uniform(-1.5, 1.5)
        p.add(tube([(x, -0.03, z0), (x + lean * 0.012, 0.55, z0 + r.uniform(-0.01, 0.01)), (x + lean * 0.02, 1.02 + r.uniform(-0.05, 0.10), z0)], [0.026, 0.022, 0.015], 5, 'wood', tint=r.random(), wear=0, uvrot=0, soot=0.05))
        p.parts[-1].pale = 0.4
    rows, top = (13, 0.93)
    h = (top - 0.07) / rows
    for j in range(rows):
        y = 0.07 + h * (j + 0.5)
        a, b = 0, n - 1
        if gone and j > 5:                                    # somebody went through here
            if j % 2:
                b = max(1, 3 - (j - 5) // 3)
            else:
                a = min(n - 2, 4 + (j - 5) // 3)
        k = [i for i in range(a, b + 1)]
        P = []
        for i in k:
            z = 0.030 * (1 if (i + j) % 2 else -1)
            P.append((xs[i], y + r.uniform(-0.009, 0.009), z0 + z))
        for end, i, s in ((0, a, -1), (-1, b, 1)):             # past the last stake: to the next hurdle, or broken off in the air
            q = P[end]
            if i in (0, n - 1):
                e = (s * 1.0, y, z0)
            else:
                e = (q[0] + s * r.uniform(0.10, 0.30), q[1] - r.uniform(-0.03, 0.10), z0 - q[2] + z0 + r.uniform(-0.04, 0.10))
            P.insert(0 if end == 0 else len(P), e)
        m = len(P)
        w = h * r.uniform(0.42, 0.56)
        V = [c for q in P for c in ((q[0], q[1] - w, q[2]), (q[0], q[1] + w * 0.15, q[2] + 0.017), (q[0], q[1] + w, q[2] - 0.002))]
        F = A([q for i in range(m - 1) for c in (0, 1) for q in ((3 * i + c, 3 * i + 3 + c, 3 * i + 4 + c), (3 * i + c, 3 * i + 4 + c, 3 * i + 1 + c))])
        ou, ov = r.random(2)
        uv = A([(ou + q[0] / 2, ov + 0.02 * c) for q in P for c in range(3)])
        t, lay = r.random(), 'wood' if r.random() < 0.72 else 'board'
        q = orient(Part(V, F, lay, uv=uv[F], angle=85, wear=0, tint=t, soot=0.10 * r.random()), (0, 0, 1))
        q.pale = r.uniform(0.35, 0.9) if lay == 'wood' else 0.2
        B = A([q for i in range(m - 1) for q in ((2 * i, 2 * i + 3, 2 * i + 1), (2 * i, 2 * i + 2, 2 * i + 3))])
        w2 = [c for v in range(m) for c in (V[3 * v], V[3 * v + 2])]
        b_ = orient(Part(A(w2) - (0, 0, 0.004), B, lay, uv=A([(ou + c[0] / 2, ov + 0.02 * (i % 2)) for i, c in enumerate(w2)])[B], wear=0, tint=t * 0.7, angle=85, soot=0.1), (0, 0, -1))
        b_.pale = 0.3
        p.add(q, b_)
    if gone:
        p.add(tube([(0.05, 0.02, 0.10), (0.42, 0.07, 0.05), (0.93, 0.42, z0 + 0.03)], [0.012, 0.016, 0.014], 4, 'wood', caps=False, tint=0.9, uvrot=0), tube([(-0.55, 0.70, z0 + 0.05), (-0.10, 0.44, 0.02), (0.16, 0.05, 0.16)], [0.014, 0.014, 0.010], 4, 'wood', caps=False, tint=0.6, uvrot=0))
    for x in (-0.72, 0.08, 0.72):
        p.add(grass(r, x, -0.02, 5, 0.30, 0.12), grass(r, x + 0.2, -0.42, 5, 0.42, 0.14))
    return p


@thing('field')
def hurdle_a():
    return hurdle_of('hurdle_a', 6229)


@thing('field')
def hurdle_b():
    return hurdle_of('hurdle_b', 6247, True)


def cartwheel(r, m, R=0.62, w=0.085, spokes=10, side=1):
    """Felloes, a tyre worn bright, spokes let into a turned nave. In the plane of x and y."""
    out = []
    n = spokes // 2 * 3
    a_ = np.linspace(0, 2 * PI, n + 1)[:-1]
    for i in range(n):
        a, b = a_[i], a_[i] + 2 * PI / n
        q0, q1 = A([math.cos(a), math.sin(a), 0]), A([math.cos(b), math.sin(b), 0])
        out.append(board(q0 * (R - 0.055), q1 * (R - 0.055), 0.115, w, r, 'beam1' if i % 3 else 'beam2', 'beam0', up=(0, 0, 1), ends=False, tint=0.5 + 0.3 * r.random(), soot=0.12 * (i % 3 == 0)))
    out.append(tube([(R * 1.012 * math.cos(a), R * 1.012 * math.sin(a), 0) for a in a_], 0.040, 4, 'iron', closed=True, up=A([0, 0, 1.0]), turn=PI / 4, soot=0.1, wear=0.6))
    out[-1].v[:, 2] *= 1.45
    for i in range(spokes):
        a = 2 * PI * (i + 0.5) / spokes
        d = A([math.cos(a), math.sin(a), 0])
        out.append(board(d * 0.08 + (0, 0, side * 0.03), d * (R - 0.10), 0.060, 0.045, r, 'rail1', 'rail0', up=(0, 0, 1), ends=False, taper=0.72, tint=r.uniform(0.3, 0.9)))
    out.append(lathe([(0.0, -0.13), (0.070, -0.13), (0.085, -0.06), (0.115, 0.0), (0.090, 0.08), (0.075, 0.16), (0.0, 0.17)], 9, 'wood', uvrot=90, angle=45, wear=0.4, soot=0.15).moved(xf(rx=90)))
    for z, q in ((-0.08, 0.088), (0.10, 0.088)):
        out.append(tube([(0, 0, z - 0.014), (0, 0, z + 0.014)], q, 9, 'iron', angle=40, wear=0.4))
    return [q.moved(m) for q in out]


@thing('field')
def cart():
    """The harvest cart, down on the side where the wheel came off. Four sheaves were as far as they got."""
    from kit_field import straws
    r = rng_of(6257)
    p = Piece('cart', ao_reach=0.8)
    m = xf((0, 0.50, 0), rx=13, rz=-3)
    at = lambda *q: m[:3, :3] @ A(q, float) + m[:3, 3]
    for i, st in enumerate(('plank0', 'plank2', 'plank1', 'plank3', 'plank0', 'plank2')):
        e = r.uniform(0, 0.03)
        p.add(board((-1.25 + e, 0.10 + r.uniform(-0.004, 0.004), -0.55 + 0.22 * i), (1.25 - r.uniform(0, 0.05), 0.10, -0.55 + 0.22 * i), 0.212, 0.045, r, st, 'rail0', seg=2, sag=0.010, drop=False, tint=r.uniform(0.3, 0.9), soot=lambda v: 0.10 + 0.12 * np.sin(v[:, 0] * 5)), m=m)
    for x in (-1.12, 0, 1.12):
        p.add(board((x, 0.035, -0.74), (x, 0.035, 0.74), 0.085, 0.09, r, 'beam0', 'beam2', up=(0, 1, 0)), m=m)
    for s in (-1, 1):
        lean = 14
        n = xf((0, 0.06, s * 0.665), rx=s * lean)
        p.add(board((-1.27, 0.15, 0), (1.27, 0.15, 0), 0.20, 0.035, r, 'plank3' if s > 0 else 'plank1', 'rail0', up=(0, 0, 1), soot=0.08), m=m @ n)
        for y, l in ((0.42, 1.36), (0.66, 1.46)):
            p.add(board((-l, y, 0.0), (l, y + 0.01, 0.0), 0.075, 0.045, r, 'rail1' if y < 0.5 else 'beam1', 'rail0', up=(0, 0, 1), seg=2, sag=0.012), m=m @ n)
        for x in (-1.13, -0.57, 0, 0.57, 1.13):
            if s > 0 and x == 0.57:
                continue                                     # one is missing; a rope does for it
            p.add(board((x, -0.07, s * 0.040), (x, 0.74, s * 0.040), 0.055, 0.045, r, 'rail0', 'rail1', up=(0, 0, 1), tint=r.uniform(0.3, 0.9)), m=m @ n)
        for x in (-1.13, 1.13):
            p.add(board((x, 0.03, s * 0.070), (x, 0.24, s * 0.070), 0.045, 0.012, r, 'band0', side=None, up=(0, 0, 1), drop=True), m=m @ n)
        p.add(tube([at(1.0, 0.0, s * 0.42), at(2.2, -0.12, s * 0.40), at(3.05, -0.33, s * 0.36)], [0.052, 0.046, 0.030], 6, 'wood', wear=0.4, uvrot=0, tint=0.7))
        p.add(rope([at(2.7, -0.20, s * 0.38), at(2.72, -0.42, s * 0.36), at(2.85, -0.60, s * 0.30), at(3.1, -0.66, s * 0.22)], 0.014, 4))
    q = m @ xf((0, 0.06, 0.665), rx=14)
    p.add(rope([q[:3, :3] @ A(v) + q[:3, 3] for v in ((0.50, 0.12, 0.05), (0.56, 0.42, 0.06), (0.55, 0.68, 0.06), (0.60, 0.42, 0.05), (0.56, 0.12, 0.05))], 0.013, 4, soot=0.1, tint=1.0))
    p.add(tube([at(0, -0.05, -0.95), at(0, -0.05, 0.95)], 0.05, 6, 'iron'), board(at(0, -0.045, -0.72), at(0, -0.045, 0.72), 0.13, 0.11, r, 'beam2', 'beam0', up=(0, 1, 0)))
    p.add(cartwheel(r, xf((0, 0.68, -0.90), rx=6), 0.66, side=-1))
    for x, z, a in ((-0.78, -0.42, 5), (-0.26, -0.44, -8), (0.34, -0.42, 12), (0.80, 0.44, 172)):
        n = m @ xf((x, 0.26, z), ry=a) @ xf(rx=88)
        put(p, sheaf_at(r, 1.02, 9), n)
    for _ in range(16):
        x, z = r.uniform(-1.1, 1.1), r.uniform(-0.5, 0.6)
        b = r.uniform(0, 2 * PI)
        w = m[:3, :3] @ A([math.cos(b), 0.10, math.sin(b)])
        p.add(straw_card(r, at(x, 0.135, z), w, r.uniform(0.25, 0.4), 0.18, 5, droop=0.02, ears=False, segs=1, normal=m[:3, :3] @ A([0, 1.0, 0.1]), two=False))
    return p.add(straws(r, 18, -1.5, 1.5, -1.1, 1.3, 0.02))


@thing('field')
def cart_wheel():
    """The one that came off, where it rolled to, with grass through it."""
    from kit_field import grass
    r = rng_of(6259)
    p = Piece('cart_wheel', ground=False, ao_reach=0.4)
    p.add(cartwheel(r, xf((0, 0.10, 0), rx=-84, ry=20), 0.62))
    for x, z, n in ((0.1, 0.1, 7), (-0.32, 0.22, 5), (0.30, -0.30, 5), (0.62, 0.30, 5)):
        p.add(grass(r, x, z, n, 0.32, 0.12))
    return p


@thing('field')
def crow_post():
    """Two sticks and a sack coat, stuffed. Somebody has been wearing the rest of it."""
    from kit_field import grass
    r = rng_of(6263)
    p = Piece('crow_post', ground=False, ao_reach=0.5)
    p.add(tube([(0.02, -0.05, 0), (0.0, 1.0, 0), (-0.03, 1.98, 0.01)], [0.045, 0.04, 0.032], 6, 'board', uvrot=0, soot=lambda v: np.clip(0.35 - v[:, 1] * 0.6, 0, 0.4)), tube([(-0.80, 1.47, 0), (0.0, 1.50, 0), (0.74, 1.42, 0.02)], [0.024, 0.030, 0.022], 6, 'board', uvrot=0))
    ph = r.uniform(0, 6, 4)
    # the coat: rings from the shoulders down, open in front
    prof = [(1.555, 0.10, 0.075), (1.535, 0.22, 0.105), (1.46, 0.30, 0.135), (1.28, 0.27, 0.155), (1.10, 0.235, 0.140), (1.05, 0.215, 0.125), (0.94, 0.27, 0.165), (0.74, 0.32, 0.20), (0.56, 0.36, 0.23)]
    n = 16
    V = []
    for j, (y, a, b) in enumerate(prof):
        t = j / (len(prof) - 1)
        for i in range(n + 1):
            u = 0.16 + (2 * PI - 0.32) * i / n + 0.06 * (1 - t)
            f = 1 + (0.07 * math.sin(6 * u + ph[0]) + 0.04 * math.sin(11 * u + ph[1])) * (0.3 + t)
            V.append((a * f * math.sin(u) + 0.02 * math.sin(3 * t + ph[3]), y - (0.05 * math.sin(4 * u + ph[2]) + 0.035 * math.sin(9 * u)) * (t > 0.95) - 0.02 * abs(math.sin(u)) * (t < 0.3), b * f * math.cos(u) + 0.05 * t * t))
    F = A([q for j in range(len(prof) - 1) for i in range(n) for a in [j * (n + 1) + i] for q in ((a, a + n + 1, a + n + 2), (a, a + n + 2, a + 1))])
    uv = A([(0.9 * i / n, 0.02 + 0.055 * j) for j in range(len(prof)) for i in range(n + 1)])
    dirt = lambda v: np.clip(0.30 + 0.25 * np.clip((0.8 - v[:, 1]) / 0.3, 0, 1) + 0.12 * np.sin(v[:, 0] * 13 + ph[0]), 0, 0.8)
    q = Part(V, F, 'cloth_bone', uv=uv[F], dye=INDIGO, soot=dirt, tint=0.7, angle=85, wear=0)
    from mesh import face_normals
    fn, _ = face_normals(q.v, q.f)
    c = q.v[q.f].mean(1)
    if ((c - (0, 0, 0)) * (1, 0, 1) * fn).sum() < 0:
        q.f, q.uv = q.f[:, ::-1], q.uv[:, ::-1]
    p.add(q, Part(q.v * (0.985, 1, 0.985), q.f[:, ::-1], 'cloth_bone', uv=q.uv[:, ::-1], dye=CHARCOAL, soot=0.5, tint=0.3, angle=85, wear=0))
    for s in (-1, 1):                                        # sleeves: out along the stick, and a cuff that has slid down
        P = [(s * 0.20, 1.45, 0.0), (s * 0.42, 1.42, 0.015), (s * 0.58, 1.36, 0.03), (s * 0.69, 1.24, 0.04)]
        p.add(tube(P, [0.115, 0.095, 0.085, 0.098], 9, 'cloth_bone', caps=False, dye=INDIGO, soot=dirt, tint=0.75, angle=85, wear=0))
        for i in range(5):
            w = A([s * r.uniform(0.2, 0.9), r.uniform(-1.0, -0.2), r.uniform(-0.5, 0.6)])
            p.add(straw_card(r, (s * 0.67, 1.27, 0.04), w, r.uniform(0.18, 0.27), 0.11, 6, droop=0.0, ears=False, segs=1, normal=(0, 0.8, 0.5)))
        # lapels
        p.add(linen(r, lambda a, t, s=s: (s * (0.02 + 0.055 * a * (1 - 0.6 * t) + 0.02 * t), 1.52 - 0.36 * t, 0.125 + 0.045 * t - 0.02 * a), 2, 3, 0.1, 0.36, dye=INDIGO, tint=0.9, soot=0.15))
    p.add(tube([(0.095 * math.sin(a), 1.57 + 0.015 * math.cos(a), 0.075 * math.cos(a)) for a in np.linspace(0.5, 2 * PI - 0.5, 9)], 0.030, 5, 'cloth_bone', dye=INDIGO, soot=0.25, tint=0.9, wear=0, angle=80))
    p.add(rope([(0.232 * math.sin(a), 1.075 - 0.01 * math.sin(a * 2), 0.018 + 0.145 * math.cos(a)) for a in np.linspace(0, 2 * PI, 13)], 0.016, 4, soot=0.1, tint=1.0))
    p.add(rope([(0.02, 1.07, 0.17), (0.05, 0.96, 0.19), (0.04, 0.86, 0.20)], 0.012, 3, soot=0.1, tint=1.0))
    for x, y, w, h, dye in ((-0.13, 1.30, 0.13, 0.12, MADDER), (0.17, 0.80, 0.14, 0.15, MUSTARD)):
        p.add(linen(r, lambda a, t: (x + w * (a - 0.5), y - h * t, 0.172 + 0.02 * (y < 1) - 0.25 * (x + w * (a - 0.5)) ** 2 * 2.2 + 0.03 * (y < 1)), 3, 2, w, h, dye=dye, tint=0.4, soot=0.3)[:1])
    for i in range(7):
        a = r.uniform(0, 2 * PI)
        p.add(straw_card(r, (0.05 * math.sin(a), 1.50, 0.03 * math.cos(a)), (math.sin(a) * 0.55, 1, math.cos(a) * 0.45), r.uniform(0.18, 0.27), 0.13, 7, droop=0.05, ears=False, segs=1, tint=r.random()))
    for i in range(6):
        a = 2 * PI * i / 6
        p.add(straw_card(r, (0.20 * math.sin(a), 0.68, 0.06 + 0.12 * math.cos(a)), (math.sin(a) * 0.25, -1, math.cos(a) * 0.25), 0.26, 0.17, 7, droop=0.0, ears=False, segs=1, normal=(math.sin(a), 0.6, math.cos(a)), soot=0.2))
    return p.add(grass(r, 0, 0.05, 12, 0.42, 0.2))


def sack_up(r, m, h=0.72, w=0.24, dye=LINEN, lean=0.0, open_=False):
    """Standing, full to two thirds, its neck tied, the corners of its foot sticking out."""
    ph = r.uniform(0, 6, 4)
    prof = [(0.80, 0.0), (1.0, 0.05), (1.06, 0.22), (1.0, 0.42), (0.86, 0.56), (0.50, 0.66), (0.24, 0.705), (0.30, 0.75), (0.44, 0.82)] if not open_ else [(0.80, 0.0), (1.0, 0.05), (1.05, 0.22), (1.0, 0.42), (0.98, 0.56), (1.02, 0.61), (1.08, 0.60), (1.10, 0.54)]
    n = 11
    V = []
    for k, y in prof:
        for i in range(n):
            a = 2 * PI * i / n
            f = 1 + 0.05 * math.sin(2 * a + ph[0]) + 0.06 * math.sin(5 * a + ph[1] + 5 * y) * (0.5 + y) + (0.10 * abs(math.cos(2 * a)) if y < 0.1 else 0)
            if y > 0.6 and not open_:
                f *= 1 + 0.22 * math.sin(5 * a + ph[2])
            V.append((math.sin(a) * w * k * f + lean * y * y, y * h / 0.72 * (1 - 0.05 * math.sin(a + ph[3]) * (0.3 < y < 0.65)), math.cos(a) * w * 0.86 * k * f))
    F = A([q for j in range(len(prof) - 1) for i in range(n) for q in ((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n), (j * n + i, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))])
    a = A([[(i % n) / n for i in f] for f in F])
    a = np.where(a - a.min(1, keepdims=True) > 0.5, a - 1, a)
    vy = A([[prof[i // n][1] for i in f] for f in F])
    uv = np.stack([a * 0.75 + r.random(), 0.52 + vy * 0.5], -1)
    c = r.uniform(0.0, 0.2)
    out = [Part(V, F, 'cloth_bone', uv=uv, dye=dye, angle=85, wear=0, tint=r.uniform(0.3, 0.8), soot=lambda v: np.clip(c + 0.42 * np.clip(0.16 - v[:, 1], 0, 0.16) / 0.16 + 0.10 * np.sin(v[:, 0] * 14 + ph[1]), 0, 0.8))]
    if not open_:
        out.append(Part(A(V) * (0.96, 0.995, 0.96), F[-2 * n:, ::-1], 'cloth_bone', uv=uv[-2 * n:, ::-1], dye=dye, soot=0.5, tint=0.3, wear=0, angle=85))
        y = 0.705 * h / 0.72
        out.append(rope([(w * 0.26 * math.sin(t) + lean * 0.5, y, w * 0.24 * math.cos(t)) for t in np.linspace(0, 2 * PI, 8)[:-1]], 0.014, 4, closed=True, up=A([0, 1.0, 0]), soot=0.1, tint=0.9))
        out[-1].dye = MUSTARD
    return [q.moved(m) for q in out]


@thing('field')
def corn_sacks():
    """Three full and one open, a wooden shovel in it."""
    r = rng_of(6269)
    p = Piece('corn_sacks', ao_reach=0.5)
    for q in ((xf((-0.36, 0, -0.06), ry=20, rz=3), 0.74, 0.235, LINEN, -0.05, False), (xf((0.13, 0, -0.12), ry=140, rz=-2), 0.80, 0.245, 0, 0.06, False), (xf((0.44, 0, 0.20), ry=60, rz=-6), 0.66, 0.225, LINEN, 0.04, False), (xf((-0.08, 0, 0.36), ry=-20), 0.62, 0.235, LINEN, 0.0, True)):
        p.add(sack_up(r, q[0], q[1], q[2], q[3], q[4], q[5]))
    s = Swell(r, 0.012, 0.12)
    g = [(0.0, 0.0)] + [(k * math.sin(a), k * math.cos(a)) for k in (0.12, 0.225) for a in np.linspace(0, 2 * PI, 11)[:-1]]
    f = Delaunay(A(g)).simplices
    p.add(orient(Part([(-0.08 + x, 0.51 + 0.05 * (1 - (x * x + z * z) / 0.05) + float(s(x, z)), 0.36 + z * 0.88) for x, z in g], f, 'litter', uvscale=3.0, wear=0, angle=85, tint=1.0), (0, 1, 0)))
    p.parts[-1].pale = 0.9
    p.add(tube([(-0.05, 0.50, 0.36), (0.02, 0.80, 0.30), (0.06, 1.08, 0.26)], 0.017, 5, 'wood', wear=0.5, uvrot=0, tint=0.9))
    from kit_field import straws
    return p.add(straws(r, 8, -0.7, 0.7, -0.2, 0.7, 0.02))


@thing('field')
def trough():
    """Half an oak, hollowed with an adze. The water has the evening in it."""
    from kit_field import grass
    r = rng_of(6271)
    p = Piece('trough', ao_reach=0.5)
    sw = Swell(r, 0.018, 0.5)
    L, n = 0.86, 6
    out_ = [(-0.31, 0.50), (-0.345, 0.36), (-0.30, 0.18), (-0.17, 0.07), (0.17, 0.07), (0.30, 0.18), (0.345, 0.36), (0.31, 0.50)]
    in_ = [(0.235, 0.50), (0.22, 0.30), (-0.22, 0.30), (-0.235, 0.50)]
    ring = out_ + in_
    m = len(ring)
    xs = np.linspace(-L, L, n + 1)
    V = [(x, y + float(sw(x, z * 3)) * (y > 0.1) + (0.03 * math.sin(x * 4) if y > 0.45 else 0), z + float(sw(x + 5, y * 4))) for x in xs for z, y in ring]
    F = [q for i in range(n) for j in range(m) for a, b in [(i * m + j, i * m + (j + 1) % m)] for q in ((a, b, b + m), (a, b + m, a + m))]
    uv0 = np.concatenate([[0], np.cumsum(np.hypot(*(np.diff(A(ring + ring[:1]), axis=0)).T))]) / 2
    UV = [((V[a][0] / 2, uv0[j]), (V[a][0] / 2, uv0[j + 1]), (V[a + m][0] / 2, uv0[j + 1]), (V[a + m][0] / 2, uv0[j])) for i in range(n) for j in range(m) for a in [i * m + j]]
    UV = A([q for u in UV for q in ((u[0], u[1], u[2]), (u[0], u[2], u[3]))])
    q = Part(V, F, 'board', uv=UV, angle=48, wear=0.8, tint=0.6, soot=lambda v: np.clip(0.42 - v[:, 1] * 0.75 + 0.25 * (np.abs(v[:, 2]) < 0.225) * (v[:, 1] < 0.42), 0.05, 0.7))
    p.add(outward_of(q))
    for s in (-1, 1):                                        # the ends, left thick
        x = s * L
        c = [(x, y + 0.02 * r.uniform(-1, 1) * (y > 0.45), z) for z, y in out_]
        f = [(0, i, i + 1) for i in range(1, len(c) - 1)]
        p.add(orient(Part(c, f, 'board', wear=0.4, tint=0.8, soot=0.2, axis=0, uvscale=1.5), (s, 0, 0)))
        p.add(orient(quad((s * (L - 0.10), 0.28, -0.23), (s * (L - 0.10), 0.28, 0.23), (s * (L - 0.10), 0.50, 0.24), (s * (L - 0.10), 0.50, -0.24), 'board', soot=0.45, wear=0), (-s, 0, 0)), orient(quad((s * (L - 0.10), 0.50, -0.24), (s * (L - 0.10), 0.50, 0.24), (s * L, 0.50, 0.30), (s * L, 0.50, -0.30), 'board', soot=0.1, wear=0), (0, 1, 0)))
        p.add(stone((0.24, 0.15, 0.62), r, bevel=0.03, chips=2, chipsize=0.07, layer='rough', soot=0.2, drop=('-y',)), m=xf((s * 0.55, 0.055, 0), ry=r.uniform(-6, 6)))
        p.add(tube([(s * 0.42, y, z) for z, y in [(a * 1.03, b) for a, b in out_]], 0.016, 4, 'iron', caps=False, wear=0.5))
    p.add(quad((-L + 0.10, 0.425, 0.235), (L - 0.10, 0.425, 0.235), (L - 0.10, 0.425, -0.235), (-L + 0.10, 0.425, -0.235), 'iron', dye=INDIGO, soot=0.35, tint=0.0, wear=0))
    for _ in range(4):
        a = r.uniform(0, PI)
        p.add(straw_card(r, (r.uniform(-0.6, 0.5), 0.432, r.uniform(-0.12, 0.12)), (math.cos(a), 0.0, math.sin(a) * 0.4), 0.2, 0.08, 3, droop=0, ears=False, segs=1, normal=(0, 1, 0), two=False))
    return p.add(grass(r, 0.6, 0.42, 9, 0.34, 0.2), grass(r, -0.5, 0.42, 8, 0.3, 0.2), grass(r, -0.75, -0.36, 7, 0.36, 0.15))


def outward_of(q):
    from mesh import outward
    return outward(q)


@thing('weir')
def net_floats():
    """Green glass, blown by somebody who had the breath for it, in a heap of the net it belongs to."""
    r = rng_of(6121)
    p = Piece('net_floats', ao_reach=0.4)
    s, ph = Swell(r, 0.045, 0.42), r.uniform(0, 6, 3)
    H = lambda x, z: np.maximum(0.0, 0.17 * np.clip(1 - np.hypot(x / 0.62, z / 0.50) ** 2.2, 0, 1) + s(x, z) * np.clip(1.15 - np.hypot(x / 0.62, z / 0.50), 0, 1)) + 0.012
    g = np.linspace(-1, 1, 10)
    V = [(x * 0.70 * (1 + 0.10 * math.sin(4 * z + ph[0])), z * 0.58 * (1 + 0.12 * math.sin(5 * x + ph[1]))) for z in g for x in g]
    F = A([q for j in range(9) for i in range(9) for a in [j * 10 + i] if np.hypot(*g[[i, j]]) < 1.28 and np.hypot(g[i + 1], g[j + 1]) < 1.32 for q in ((a, a + 11, a + 1), (a, a + 10, a + 11))])
    P = A([(x, float(H(x, z)), z) for x, z in V])
    p.add(orient(Part(P * (0.90, 0.80, 0.90) - (0, 0.004, 0), F, 'mud', angle=85, wear=0, soot=0.75, tint=0.2), (0, 1, 0)))
    for k, dye, t in ((0.0, LINEN, 0.7), (0.022, GREEN, 0.4)):
        uv = A([(x * 0.85 + 0.03 * math.sin(7 * z + k * 90), z * 0.95 + 0.03 * math.sin(6 * x + k * 50)) for x, z in V])
        Q = P + (0, k, 0)
        if k:
            Q = Q * (0.72, 1.15, 0.80) + (0.10, 0, -0.03)
        p.add(orient(Part(Q, F, NET, uv=uv[F], angle=85, wear=0, dye=dye, soot=0.12, tint=t), (0, 1, 0)))
    for x, y, z, q in ((-0.24, 0.20, 0.05, 0.155), (0.12, 0.20, 0.17, 0.14), (0.30, 0.17, -0.13, 0.13), (0.00, 0.21, -0.19, 0.16), (-0.44, 0.10, -0.20, 0.10)):
        b = glass(r, x, y, z, q)
        p.add(b)
        for way in ((1, 0, 0.35), (0.2, 0, 1)):             # the cord it is slung in
            w = A(way) / np.linalg.norm(way)
            u = np.cross(w, (0, 1.0, 0))
            p.add(tube([A((x, y, z)) + (w * math.cos(a) + A((0, 1.0, 0)) * math.sin(a)) * q * 1.02 for a in np.linspace(0.1, PI - 0.1, 7)], 0.009, 3, 'cloth_bone', caps=False, wear=0, soot=0.2, tint=0.8, dye=LINEN))
    for x, z, a in ((0.50, 0.30, 20), (-0.10, 0.44, 70), (0.44, -0.36, -40), (-0.56, 0.24, 10)):
        p.add(corkfloat(r, x, 0.062, z, rx=90, ry=a))
    p.add(rope([(-0.56, 0.05, 0.24), (-0.30, 0.10, 0.40), (-0.10, 0.06, 0.44), (0.20, 0.10, 0.42), (0.50, 0.05, 0.30), (0.62, 0.05, 0.0), (0.44, 0.06, -0.36)], 0.014, 4, soot=0.1, tint=0.9))
    return p


# ---- the Round -------------------------------------------------------------------------------------------------------------

def rubble_face(p, r, x0, x1, h, z, way=1, step=0.17, tint=0.9, soot=0.04):
    """Dry stone from the front: the sheet of broken stone, laid flatter and larger than it is, with some that stand out."""
    s = Swell(r, 0.022, 0.32)
    f = lambda x, y: z + way * (s(x, y) * np.clip((1.0 - np.abs(x)) / 0.12 + 0.25, 0, 1) - 0.05 * np.clip(y / max(h, 0.1), 0, 1))
    p.add(skin(x0, 0.0, x1, h, f, 'rough', r, step=step, face=(0, 0, way), soot=lambda v: np.clip(soot + 0.30 * np.clip((0.16 - v[:, 1]) / 0.16, 0, 1), 0, 0.7), tint=tint, uvscale=0.62, uvoff=tuple(r.random(2))))
    p.parts[-1].pale = 0.45


@thing('snow')
def garden_wall():
    """Dry stone, two courses and a row on edge along the top, and what has fallen on it since."""
    from kit_snow import cap
    r = rng_of(6301)
    p = Piece('garden_wall', ao_reach=0.35, ao_power=0.6)
    for way in (1, -1):
        rubble_face(p, r, -0.98, 0.98, 0.50, way * 0.20, way)
        for _ in range(3):                                    # the long ones that hold both faces together
            x, y = r.uniform(-0.75, 0.75), r.choice([0.09, 0.24, 0.38])
            p.add(stone((r.uniform(0.22, 0.40), r.uniform(0.09, 0.14), 0.12), r, bevel=0.022, chips=0, drop=('-z' if way > 0 else '+z',), layer='slab', soot=0.12, tint=r.random(), uvoff=(r.random(), r.random())), m=xf((x, y, way * 0.185), rz=r.uniform(-5, 5)))
    for s in (-1, 1):
        for j, (a, h) in enumerate(((0.26, 0.19), (0.16, 0.15), (0.22, 0.16))):
            p.add(stone((a, h - 0.008, 0.42 - 0.02 * j), r, bevel=0.028, chips=0, jitter=0.03, drop=('-y', '-x' if s > 0 else '+x'), layer='slab', soot=0.10, tint=r.random(), uvoff=(r.random(), r.random())), m=xf((s * (0.985 - a / 2), (0.095, 0.265, 0.42)[j], 0), ry=r.uniform(-3, 3)))
    x = -0.96
    while x < 0.93:                                           # on edge, leaning on one another
        w = r.uniform(0.11, 0.19)
        h = r.uniform(0.13, 0.19)
        p.add(stone((w, h, r.uniform(0.34, 0.42)), r, bevel=0, chips=0, jitter=0.05, drop=('-y',), layer='slab', soot=0.05, tint=r.random(), uvoff=(r.random(), r.random())), m=xf((x + w / 2, 0.47 + h / 2, r.uniform(-0.015, 0.015)), rz=r.uniform(-11, -3), ry=r.uniform(-5, 5)))
        x += w + 0.012
    for a, b, h, y in ((-1.0, 1.0, 0.16, 0.625),):
        p.add(cap(r, b - a, 0.33, h, 5, 5, hang=0.05, rough=0.35), m=xf(((a + b) / 2, y, 0)))
    for q in p.parts:                                         # frost on it: it is the palest stone there is
        if q.layer in ('rough', 'slab'):
            q.pale, q.soot = 1.0, 0.0 if not callable(q.soot) else (lambda v: np.clip(0.16 - v[:, 1], 0, 0.16))
    from kit_snow import mound
    for x, z, k in ((-0.55, 0.26, 0.30), (0.35, 0.27, 0.42), (0.10, -0.27, 0.36), (0.80, -0.25, 0.25)):    # blown up against its foot
        p.add(mound(r, k, 0.17, 0.13), m=xf((x, 0, z)))
    return p


def stepping(name, seed, stones):
    from kit_snow import cap, field, mound
    from kit_weir import ball
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.05, ao_power=0.3)
    p.add(field(1.0, 5, (-0.012, 0.010), 'trodden', r, y=-0.06, soot=0.42, tint=0.4))
    for x, z, swept in stones:
        k = r.uniform(0, 6, 5)
        wob = lambda a, y=0: 1 + 0.085 * np.sin(2 * a + k[0]) + 0.055 * np.sin(3 * a + k[1]) + 0.035 * np.sin(5 * a + k[2]) + 0.018 * np.sin(9 * a + k[3])
        n = 20
        p.add(lathe([(0.545, -0.056), (0.515, -0.046), (0.485, -0.034), (0.46, -0.036)], n, 'snow', wear=0, tint=0.4, angle=85, soot=0.42, wobble=lambda a, y: (wob(a) * (1 + 0.05 * np.sin(7 * a + k[4])))).moved(xf((x, 0, z))))        # ice has grown out from it
        s = lathe([(0.47, -0.10), (0.485, -0.02), (0.470, 0.012), (0.435, 0.030), (0.30, 0.038), (0.0, 0.040)], n, 'slab', angle=70, soot=lambda v: np.clip(0.42 - (v[:, 1] + 0.02) * 9, 0.0, 0.6) if swept else 0.35, tint=0.8, wear=0.3, wobble=wob)
        s.v[:, 1] += 0.008 * np.sin(s.v[:, 0] * 9 + k[0]) * np.sin(s.v[:, 2] * 8 + k[1]) * (s.v[:, 1] > 0.02)
        s.uv = None
        s.uvoff = tuple(r.random(2))
        p.add(s, m=xf((x, 0, z)))
        if swept:                                             # somebody has been here with a broom: it lies along one side
            a = np.linspace(0.6, 3.6, 9)
            V = [((d + dd) * math.sin(q) * float(wob(q)), y * math.sin(PI * i / 8) ** 0.6 + 0.030, (d + dd) * math.cos(q) * float(wob(q))) for i, q in enumerate(a) for d, dd, y in ((0.30, 0.03 * math.sin(5 * q + k[2]), 0.004), (0.36, 0.0, 0.055), (0.43, 0.0, 0.058), (0.475, 0.0, -0.012))]
            F = [t for i in range(8) for j in range(3) for b in [i * 4 + j] for t in ((b, b + 1, b + 5), (b, b + 5, b + 4))]
            p.add(orient(Part(V, F, 'snow', wear=0, tint=0.8, angle=85), (0, 1, 0)), m=xf((x, 0, z)))
        else:                                                 # a pillow, thicker to one side, hanging over a little
            q = lathe([(0.415, 0.026), (0.452, 0.040), (0.455, 0.070), (0.415, 0.115), (0.28, 0.144), (0.0, 0.152)], n, 'snow', wear=0, tint=0.8, angle=85, wobble=lambda a, y: wob(a) * (1 + 0.02 * np.sin(6 * a + k[3])))
            q.v[:, 1] = 0.026 + (q.v[:, 1] - 0.026) * (1 + 0.8 * q.v[:, 0] * math.sin(k[0]) + 0.8 * q.v[:, 2] * math.cos(k[0]))
            p.add(q, m=xf((x, 0, z)))
    for _ in range(2):
        x, z = r.uniform(-0.8, 0.8, 2)
        if not any(math.hypot(x - a, z - b) < 0.75 for a, b, _ in stones):
            p.add(stone((0.24, 0.14, 0.18), r, bevel=0.04, chips=2, chipsize=0.07, drop=('-y',), layer='rough', soot=0.45), m=xf((x, -0.04, z), ry=r.uniform(0, 180)))
            p.add(mound(r, 0.11, 0.08, 0.05).moved(xf((x, 0.02, z))))
    return p


@thing('snow')
def brook_step():
    return stepping('brook_step', 6311, ((-0.08, 0.5, False), (0.10, -0.5, False)))


@thing('snow')
def brook_swept():
    return stepping('brook_swept', 6317, ((0.04, 0.5, True), (-0.10, -0.5, False)))


def frozen_row(name, seed, things):
    """A line across the garden, 3.9 m. It froze as the wind had it: every fold has stayed, and the hems have ice on them. Nobody sees through."""
    from kit_snow import cap, icicles, mound
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    for x in (-1.92, 1.92):
        p.add(board((x, 0, 0), (x, 2.06, 0), 0.10, 0.09, r, 'beam0', 'beam1', up=(0, 0, 1), soot=0.1, tint=0.8), mound(r, 0.26, 0.24, 0.15, 12).moved(xf((x, 0, 0))), mound(r, 0.085, 0.080, 0.10, 10).moved(xf((x, 2.055, 0))))
        p.add(board((x - 0.15, 1.92, 0), (x + 0.15, 1.92, 0), 0.055, 0.055, r, 'rail1', 'rail0', up=(0, 0, 1)))
    line = lambda x: 1.94 - 0.10 * (1 - (x / 1.92) ** 2)
    hang(p, r, line, things, 0.075, 0.10)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-1.92, 1.92, 8)], 0.013, 3))
    for x, w, l, dye, kind, dirt in things:
        c = cap(r, w * 0.94, 0.030, 0.045, 5, 5, hang=0.012, rough=0.4)
        p.add(c, m=xf((x, line(x) + 0.004, 0.004)))
        icicles(p, r, x + w * r.uniform(-0.40, 0.40, 4), line(x) - l + 0.03, 0.10)
    return p


@thing('snow')
def wash_row_a():
    return frozen_row('wash_row_a', 6329, ((-1.30, 1.05, 1.42, LINEN, 'sheet', 0.10), (-0.24, 0.92, 1.28, INDIGO, 'sheet', 0.05), (0.62, 0.50, 1.40, LINEN, 'long', 0.16), (1.40, 0.82, 1.46, 0, 'sheet', 0.08)))


@thing('snow')
def wash_row_b():
    return frozen_row('wash_row_b', 6337, ((-1.42, 0.80, 1.42, MUSTARD, 'sheet', 0.10), (-0.46, 0.62, 1.05, LINEN, 'shirt', 0.08), (0.50, 0.52, 1.36, MADDER, 'long', 0.10), (1.40, 0.84, 1.46, LINEN, 'sheet', 0.12)))


@thing('snow')
def forge():
    """Still warm. A stone hearth at the height of a hand, a bed of coals, a hood of riveted plate under a chimney breast, and the bellows with their pole."""
    from kit_snow import cap
    r = rng_of(6343)
    p = Piece('forge', ao_reach=0.7)
    for m, w, d in ((xf((0, 0, 0)), 2.04, 0.50), (xf((0, 0, 0), ry=180), 2.04, 0.50), (xf((0, 0, 0), ry=90), 1.0, 1.02), (xf((0, 0, 0), ry=-90), 1.0, 1.02)):
        q = Piece('x')
        rubble_face(q, r, -w / 2, w / 2, 0.80, d, soot=0.22)
        p.add(q.parts, m=m)
    for sx in (-1, 1):
        for sz in (-1, 1):                                    # quoins
            for j in range(4):
                a, b = (0.34, 0.20) if (j + (sx > 0) + (sz > 0)) % 2 else (0.20, 0.34)
                p.add(stone((a, 0.196, b), r, bevel=0, chips=0, jitter=0.05, drop=('-y', '-x' if sx > 0 else '+x', '-z' if sz > 0 else '+z'), layer='slab', soot=0.18, tint=r.random(), uvoff=(r.random(), r.random())), m=xf((sx * (1.05 - a / 2), 0.10 + 0.2 * j, sz * (0.55 - b / 2)), ry=r.uniform(-1.5, 1.5)))
    for a, b in ((-1.10, -0.30), (-0.29, 0.44), (0.45, 1.10)):    # its slabs, one cracked away at the front
        p.add(stone((b - a, 0.095, 1.20), r, bevel=0.024, chips=2, chipsize=0.10, layer='slab', soot=lambda v: np.clip(0.75 - 1.0 * np.hypot(v[:, 0], v[:, 2]) * (a < 0 < b or a < -0.3 < b), 0.12, 0.8), drop=('-y',), tint=r.random()), m=xf(((a + b) / 2, 0.835, 0)))
    # the fire: a bed of coals that glows from between them
    X, Z, R = -0.25, 0.08, 0.40
    s, g = Swell(r, 1.0, 0.10), np.linspace(-1, 1, 14)
    V, E = [], []
    for z in g:
        for x in g:
            q = math.hypot(x, z)
            k = float(s(x * R, z * R))
            V.append((X + x * R * 1.25, 0.878 + 0.085 * max(0, 1 - q * q) + 0.030 * k * (q < 1), Z + z * R))
            E.append(max(0.0, 1.15 - 1.3 * q) * min(1.0, max(0.0, 0.30 - 0.85 * k)) * 2.0)
    F = A([t for j in range(13) for i in range(13) for a in [j * 14 + i] if math.hypot(g[i], g[j]) < 1.05 and math.hypot(g[i + 1], g[j + 1]) < 1.05 for t in ((a, a + 15, a + 1), (a, a + 14, a + 15))])
    E = A(E)
    p.add(orient(Part(V, F, 'rough', angle=25, wear=0, tint=0.2, uvscale=2.6, emit=lambda v: E, soot=lambda v: np.clip(0.95 - E * 0.6, 0.2, 0.95), dye=CHARCOAL), (0, 1, 0)))
    for i in range(9):                                        # a kerb of half bricks round it
        a = 2 * PI * i / 9 + 0.2
        p.add(stone((0.20, 0.09, 0.10), r, bevel=0, chips=0, jitter=0.05, drop=('-y',), layer='brick', soot=0.45, tint=r.random(), uvoff=(r.random(), r.random())), m=xf((X + 0.56 * math.sin(a), 0.925, Z + 0.44 * math.cos(a)), ry=math.degrees(a) * 1.0 + r.uniform(-9, 9)))
    # the hood: plate, bent in to the flue, a rolled rim, straps and their rivets
    prof = [(1.50, 0.78, 0.50, 0.0), (1.62, 0.76, 0.48, 0.0), (1.90, 0.52, 0.34, -0.10), (2.16, 0.36, 0.25, -0.18), (2.40, 0.34, 0.24, -0.20)]
    cx = -0.23
    n = 20
    def rim(y, a, b, z, k=0):
        out = []
        for i in range(n):
            t = 2 * PI * i / n
            c, s_ = math.cos(t), math.sin(t)
            e = 0.45
            out.append((cx + math.copysign(abs(c) ** e, c) * a, y, z + math.copysign(abs(s_) ** e, s_) * b))
        return out
    V = [q for y, a, b, z in prof for q in rim(y, a, b, z)]
    F = A([t for j in range(len(prof) - 1) for i in range(n) for a, b in [(j * n + i, j * n + (i + 1) % n)] for t in ((a, b, b + n), (a, b + n, a + n))])
    from mesh import outward
    hood = Part(V, F, 'iron', angle=50, wear=0.5, soot=lambda v: np.clip(0.60 - (v[:, 1] - 1.5) * 0.4, 0.25, 0.6), tint=0.5)
    fn = np.cross(hood.v[F[:, 1]] - hood.v[F[:, 0]], hood.v[F[:, 2]] - hood.v[F[:, 0]])
    if ((hood.v[F].mean(1) - (cx, 1.9, -0.1)) * fn).sum() < 0:
        hood.f = hood.f[:, ::-1]
    p.add(hood, Part(hood.v * (1, 1, 1), hood.f[:, ::-1], 'iron', angle=50, wear=0, soot=0.95, tint=0))
    p.add(tube(rim(1.50, 0.785, 0.505, 0.0), 0.022, 5, 'iron', closed=True, up=A([0, 1.0, 0]), soot=0.2, wear=0.6))
    for j in (1, 3):
        y, a, b, z = prof[j]
        q = rim(y + 0.02, a + 0.006, b + 0.006, z)
        for i in range(n):
            p.add(board(q[i], q[(i + 1) % n], 0.055, 0.012, r, 'band0', side=None, up=(q[i][0] - cx, 0.3, q[i][2] - z), drop=True, ends=False))
    for x, z in ((-0.96, 0.44), (0.50, 0.44), (-0.96, -0.46), (0.50, -0.46)):
        p.add(tube([(x, 0.87, z), (x, 1.50, z * 0.96)], 0.026, 6, 'iron', soot=0.3, wear=0.5), tube([(x, 0.87, z), (x, 0.90, z)], 0.050, 6, 'iron', soot=0.2))
    for j in range(4):                                        # the chimney, over it
        h = 0.24
        p.add(stone((0.72 - 0.02 * j, h - 0.01, 0.52), r, bevel=0.022, chips=0, layer='brick', soot=0.35 - 0.06 * j, drop=('-y', '+y') if j < 3 else ('-y',), uvoff=(r.random(), r.random())), m=xf((cx, 2.42 + h * (j + 0.5), -0.20), ry=r.uniform(-1.5, 1.5)))
    p.add(cap(r, 0.72, 0.52, 0.16, 5, 5, hang=0.05), m=xf((cx, 3.375, -0.20)))
    # the bellows: two pear-shaped boards, leather in pleats between them, a nozzle into the fire
    m = xf((0.98, 1.02, 0.02), ry=180, rz=4)
    pear = [(0.0, 0.05), (0.12, 0.10), (0.30, 0.19), (0.50, 0.235), (0.66, 0.21), (0.74, 0.12)]
    ring = [(x, z) for x, z in pear] + [(x, -z) for x, z in pear[::-1]]
    for y, tilt in ((0.0, 0), (0.24, 9)):
        c = xf((0, y, 0), rz=tilt)
        top = [(x, 0.030, z) for x, z in ring]
        bot = [(x, 0.0, z) for x, z in ring]
        k = len(ring)
        f = [(0, i, i + 1) for i in range(1, k - 1)]
        p.add([orient(Part(top, f, 'timber', uv=A([[(top[i][0] / 2, 0.03 + (top[i][2] + 0.25) * 0.42) for i in t] for t in f]), wear=0, tint=0.7, soot=0.1), (0, 1, 0)), orient(Part(top + bot, [t for i in range(k) for t in ((i, (i + 1) % k, k + (i + 1) % k), (i, k + (i + 1) % k, k + i))], 'wood', wear=0.6, soot=0.1, angle=40), (0, 0, 0.001))], m=m @ c)
        fix = p.parts[-1]
        nn = np.cross(fix.v[fix.f[:, 1]] - fix.v[fix.f[:, 0]], fix.v[fix.f[:, 2]] - fix.v[fix.f[:, 0]])
        bad = ((fix.v[fix.f].mean(1) - fix.v.mean(0)) * nn).sum(1) < 0
        fix.f[bad] = fix.f[bad][:, ::-1]
    V = []
    for j in range(7):
        t = j / 6
        for x, z in ring:
            k = 0.93 if j % 2 else 0.80
            V.append((0.37 + (x - 0.37) * k, 0.03 + t * (0.215 + x * 0.155), z * k))
    k = len(ring)
    F = A([t for j in range(6) for i in range(k) for a, b in [(j * k + i, j * k + (i + 1) % k)] for t in ((a, b, b + k), (a, b + k, a + k))])
    leather = Part(V, F, 'cloth_bone', dye=CHARCOAL, soot=0.35, tint=0.5, wear=0.3, angle=25)
    nn = np.cross(leather.v[F[:, 1]] - leather.v[F[:, 0]], leather.v[F[:, 2]] - leather.v[F[:, 0]])
    bad = ((leather.v[F].mean(1) - (0.37, 0.15, 0)) * nn).sum(1) < 0
    leather.f[bad] = leather.f[bad][:, ::-1]
    p.add(leather, m=m)
    p.add(tube([(0.98, 1.05, 0.02), (0.60, 0.99, 0.05), (0.22, 0.95, 0.07)], [0.050, 0.034, 0.024], 7, 'iron', soot=0.3))
    p.add(board((0.24, 1.34, 0.30), (1.10, 1.44, 0.30), 0.05, 0.04, r, 'rail0', 'rail1', up=(0, 0, 1)), rope([(0.30, 1.35, 0.30), (0.31, 1.26, 0.16), (0.30, 1.25, 0.05)], 0.010, 3))
    # what he put down: tongs in the fire with a shoe in them, a hammer
    for k in (-1, 1):
        p.add(tube([(0.10 + 0.05 * k, 0.945, 0.60), (0.02 - 0.012 * k, 0.955, 0.36), (-0.08 + 0.02 * k, 0.965, 0.20)], 0.011, 4, 'iron', soot=0.1, wear=0.5))
    p.add(tube([(-0.11 + 0.065 * math.sin(a), 0.975, 0.10 + 0.075 * math.cos(a)) for a in np.linspace(-2.4, 2.4, 9)], 0.014, 4, 'iron', caps=False, emit=1.0))
    p.add(stone((0.075, 0.065, 0.17), r, bevel=0.010, chips=0, layer='iron', tint=0.9, soot=0).moved(xf((0.72, 0.92, 0.42), ry=35)), tube([(0.72, 0.925, 0.42), (0.48, 0.915, 0.58)], 0.015, 5, 'wood', wear=0.5))
    p.flame(-0.25, 1.02, 0.12)
    return p


@thing('snow')
def anvil():
    """A hundredweight and a half on an elm butt held with a hoop."""
    from kit_snow import mound
    r = rng_of(6353)
    p = Piece('anvil', ao_reach=0.4)
    k = r.uniform(0, 6)
    p.add(lathe([(0.35, 0.0), (0.315, 0.10), (0.295, 0.28), (0.30, 0.455), (0.285, 0.470), (0.0, 0.472)], 14, 'wood', angle=50, uvrot=90, soot=lambda v: np.clip(0.35 - v[:, 1] * 0.7, 0.05, 0.35), wear=0.5, wobble=lambda a, y: 1 + 0.05 * np.sin(3 * a + k) + 0.03 * np.sin(7 * a)))
    p.add(tube([(0.303 * math.sin(a), 0.36, 0.303 * math.cos(a)) for a in np.linspace(0, 2 * PI, 15)[:-1]], 0.018, 4, 'iron', closed=True, up=A([0, 1.0, 0]), wear=0.5))
    # sections along x: (x, half width, y0, y1)
    def loft(rows, tint=0.8, **kw):
        V = [q for x, w, a, b in rows for q in ((x, a, -w), (x, a, w), (x, b, w), (x, b, -w))]
        F = [t for i in range(len(rows) - 1) for j in range(4) for a, b in [(4 * i + j, 4 * i + (j + 1) % 4)] for t in ((a, b, b + 4), (a, b + 4, a + 4))] + [(0, 2, 1), (0, 3, 2)] + [(4 * (len(rows) - 1) + a, 4 * (len(rows) - 1) + b, 4 * (len(rows) - 1) + c) for a, b, c in ((0, 1, 2), (0, 2, 3))]
        q = Part(V, F, 'iron', angle=25, wear=1.0, tint=tint, **kw)
        nn = np.cross(q.v[q.f[:, 1]] - q.v[q.f[:, 0]], q.v[q.f[:, 2]] - q.v[q.f[:, 0]])
        c = q.v[q.f].mean(1)
        x = np.clip(c[:, 0], rows[0][0] + 0.02, rows[-1][0] - 0.02)
        m = np.stack([x, np.interp(x, [w[0] for w in rows], [(w[2] + w[3]) / 2 for w in rows]), 0 * x], 1)
        bad = ((c - m) * nn).sum(1) < 0
        q.f[bad] = q.f[bad][:, ::-1]
        return q
    m = xf((0, 0.47, 0), ry=8)
    p.add(loft([(-0.20, 0.10, 0.0, 0.035), (-0.12, 0.115, 0.0, 0.07), (0.12, 0.115, 0.0, 0.07), (0.20, 0.10, 0.0, 0.035)], soot=0.15), loft([(-0.115, 0.075, 0.05, 0.20), (-0.07, 0.055, 0.05, 0.20), (0.07, 0.055, 0.05, 0.20), (0.115, 0.075, 0.05, 0.20)], soot=0.2), m=m)
    p.add(loft([(-0.20, 0.068, 0.185, 0.315), (-0.10, 0.072, 0.17, 0.318), (0.16, 0.072, 0.17, 0.318), (0.30, 0.070, 0.245, 0.318)], tint=1.0), m=m)
    horn = lathe([(0.058, 0.0), (0.052, 0.08), (0.036, 0.18), (0.014, 0.26), (0.0, 0.275)], 9, 'iron', wear=0.6, tint=1.0, angle=70).moved(xf((-0.20, 0.245, 0), rz=84))
    p.add(horn, m=m)
    p.add(stone((0.085, 0.075, 0.19), r, bevel=0.012, chips=0, layer='iron', tint=1.0, wear=0.8).moved(xf((0.05, 0.830, 0.01), ry=34)), tube([(0.05, 0.835, 0.01), (0.30, 0.815, 0.19), (0.38, 0.80, 0.25)], 0.016, 5, 'wood', wear=0.6))
    return p.add(mound(r, 0.36, 0.26, 0.10).moved(xf((-0.20, 0, -0.18))), mound(r, 0.26, 0.17, 0.07).moved(xf((0.26, 0, 0.16))))


def holly_body(p, r, w, h, d, cards_, seed_up=0.55):
    """Clipped, and grown out again: leaves in sprays over a dark inside."""
    from sprays import cards
    nx, ny = max(4, int(w * 3)), 5
    q = lambda t: d * (1 - 0.38 * t ** 2.4)
    s = Swell(r, 0.07, 0.6)
    V = [((i / nx - 0.5) * w, h * j / ny, q(j / ny) - d + (0 if i in (0, nx) else float(s(i * 0.4, j * 0.4)))) for i in range(nx + 1) for j in range(ny + 1)]
    F = [t for i in range(nx) for j in range(ny) for a in [i * (ny + 1) + j] for t in ((a, a + ny + 1, a + ny + 2), (a, a + ny + 2, a + 1))]
    p.add(orient(Part(A(V) - (0, 0, 0.07), F, 'cloth_bone', dye=GREEN, soot=0.92, tint=0.0, wear=0, angle=70, uvscale=1.6), (0, 0, 1)))

    def at(r):
        x, t = r.uniform(-w / 2, w / 2), r.uniform(0.04, 1.0) ** 0.8
        return A([x, h * t, q(t) - d + float(s(x + 1, t * 2)) * 0.6 - 0.05]), A([r.normal(0, 0.12), 0.25 + 0.5 * t * t, 1.0])
    p.add(cards(at, cards_, r, (0.30, 0.46), soot=lambda y: 0.50 - 0.42 * y / h, up=seed_up))


@thing('snow')
def holly_hedge():
    from kit_snow import cap, foot
    r = rng_of(6361)
    p = Piece('holly_hedge', tile='wall', ao_reach=0.5, ao_power=0.8)
    H = 1.90
    holly_body(p, r, 2.0, H, 0.5, 130)
    p.add(cap(r, 2.0, 0.42, 0.17, 10, 6, ends=False, hang=0.10, rough=0.35), m=xf((0, H - 0.03, -0.30)))
    foot_ = Piece('x')
    foot(foot_, r)
    return p.add(foot_.parts[-1])


@thing('snow')
def holly():
    """A bush of it, with its berries, and more snow than it asked for."""
    from kit_snow import mound
    from sprays import cards
    r = rng_of(6367)
    p = Piece('holly', ao_reach=0.5)
    ys, qs, k = [0, 0.35, 0.85, 1.25, 1.45], [0.42, 0.62, 0.58, 0.38, 0.08], 1.3
    p.add(lathe([(0.34, 0.02), (0.52, 0.35), (0.48, 0.85), (0.28, 1.20), (0.0, 1.34)], 9, 'cloth_bone', dye=GREEN, soot=0.95, tint=0.0, wear=0, angle=60))

    def at(r):
        a, y = r.uniform(0, 2 * PI), r.uniform(0.10, 1.38)
        q = float(np.interp(y, ys, qs)) * (1 + 0.12 * math.sin(3 * a + 5 * y + k))
        return A([math.sin(a) * q, y, math.cos(a) * q]), A([math.sin(a), 0.2 + 0.5 * y / 1.4, math.cos(a)])
    p.add(cards(at, 105, r, (0.30, 0.46), soot=lambda y: 0.45 - 0.30 * y, up=0.5))
    p.add(mound(r, 0.38, 0.36, 0.24, 13).moved(xf((0.02, 1.27, 0))))
    for a, y, q in ((0.5, 0.92, 0.50), (2.3, 1.02, 0.46), (4.2, 0.80, 0.54), (5.4, 1.08, 0.42), (1.3, 0.62, 0.58)):
        p.add(mound(r, 0.20, 0.14, 0.085, 10).moved(xf((math.sin(a) * q, y, math.cos(a) * q), ry=math.degrees(a))))
    return p


@thing('snow')
def cot_wall_a():
    """Cob on a stone foot, limewashed every spring but the last few."""
    from kit_snow import EAVE, eaves, foot
    r = rng_of(6373)
    p = Piece('cot_wall_a', tile='wall')
    cob(p, r, -1, 0.30, 1, EAVE, [(0.40, 0.50, 0.36, 0.19, 18)])
    eaves(p, r)
    foot(p, r)
    p.add(board((-0.55, 0.32, 0.014), (-0.57, EAVE - 0.05, 0.014), 0.13, 0.06, r, 'beam0', 'beam1', up=(0, 0, 1), drop=True, ends=False, soot=0.12, tint=0.7))
    return p


def cob(p, r, x0, y0, x1, y1, holes=()):
    sw, streak = Swell(r, 0.018, 0.8), Swell(r, 1.0, 0.16)
    z = lambda x, y: (sw(x, y)) * np.clip((1 - np.abs(x)) / 0.18, 0, 1)
    P = [ragged(r, *h) for h in holes]
    p.add(skin(x0, y0, x1, y1, z, 'cob', r, P, tint=0.7, uvoff=tuple(r.random(2)), soot=lambda v: np.clip(0.30 - v[:, 1] * 0.22, 0, 0.3) + np.clip((v[:, 1] - 2.0) * 0.6, 0, 0.3) + 0.13 * np.clip(streak(v[:, 0], v[:, 1] * 0.12), 0, 1)))
    for q in P:
        p.add(lip(q, z, 0.045, 'cob', soot=0.30, tint=0.5))
        a, b, c, d = q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max()
        s = Swell(r, 0.016, 0.2)
        p.add(skin(a, max(y0 - 0.05, c), b, d, lambda x, y: -0.045 + s(x, y), 'rough', r, step=0.16, soot=0.0, tint=0.9, uvscale=0.8))
        p.parts[-1].pale = 1.0


# ---- iron that stands in every place ----------------------------------------------------------------------------------------

def candelabrum():
    """Beaten, twisted, and never once cleaned: five candles over their pans, and what has run down hangs from the pans like beards."""
    from kit_props import candle, glow, wick
    from mesh import Field
    r = rng_of(439)
    p = Piece('candelabrum', ao_reach=0.5)
    p.add(lathe([(0.078, 0.17), (0.060, 0.215), (0.030, 0.245), (0.026, 0.30), (0.048, 0.325), (0.026, 0.35)], 9, 'iron', angle=45, soot=0.1))
    V, F = [], []
    n = 15
    for i in range(n):                                       # a square bar with three turns in it
        t = i / (n - 1)
        for k in range(4):
            a = 2 * PI * (k / 4 + 1.5 * t)
            q = 0.030 - 0.006 * t
            V.append((math.sin(a) * q, 0.34 + 0.66 * t, math.cos(a) * q))
    F = A([t for i in range(n - 1) for k in range(4) for a, b in [(i * 4 + k, i * 4 + (k + 1) % 4)] for t in ((a, b, b + 4), (a, b + 4, a + 4))])
    from mesh import outward
    p.add(outward(Part(V, F, 'iron', angle=30, wear=1.0, soot=0.05, tint=0.6)))
    p.add(lathe([(0.022, 0.98), (0.050, 1.01), (0.064, 1.05), (0.050, 1.09), (0.024, 1.12), (0.022, 1.19), (0.036, 1.21), (0.022, 1.24), (0.019, 1.41)], 9, 'iron', angle=45, soot=0.05))
    for i in range(3):                                       # feet, their ends rolled up
        a = i * 2 * PI / 3
        path = [(0.02, 0.235), (0.10, 0.250), (0.185, 0.170), (0.225, 0.070), (0.285, 0.026), (0.335, 0.040), (0.345, 0.080), (0.315, 0.095), (0.300, 0.072)]
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in path], [0.026, 0.024, 0.022, 0.021, 0.022, 0.018, 0.015, 0.012, 0.009], 5, 'iron', caps=False, wear=0.5, angle=95, up=A([math.cos(a), 0, -math.sin(a)])))
        p.add(tube([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.03, 0.42), (0.085, 0.40), (0.105, 0.33), (0.085, 0.27))], [0.012, 0.012, 0.012, 0.011], 4, 'iron', caps=False, wear=0.5, angle=95, up=A([math.cos(a), 0, -math.sin(a)])))
    W = Field((-0.5, 0.95, -0.42), (0.5, 1.80, 0.42), 0.0105)
    tips = []
    seats = [(0, 0, 1.42)] + [(math.sin(a) * 0.30, math.cos(a) * 0.30, 1.25 + 0.05 * (i % 2)) for i, a in enumerate((PI / 2, PI / 2 + 1.25, -PI / 2, -PI / 2 + 1.25))]
    for i, (x, z, y) in enumerate(seats):
        if i:
            d = math.hypot(x, z)
            ux, uz = x / d, z / d
            p.add(tube([(ux * q, w, uz * q) for q, w in ((0.02, 1.06), (0.09, y - 0.27), (0.19, y - 0.255), (0.275, y - 0.17), (0.31, y - 0.08), (0.30, y - 0.015))], [0.017, 0.016, 0.015, 0.015, 0.015, 0.017], 5, 'iron', caps=False, wear=0.5, angle=95, up=A([uz, 0, -ux])))
            p.add(tube([(ux * q, w, uz * q) for q, w in ((0.17, y - 0.25), (0.13, y - 0.19), (0.155, y - 0.145), (0.19, y - 0.165))], [0.011, 0.010, 0.009, 0.007], 4, 'iron', caps=False, wear=0.5, angle=95, up=A([uz, 0, -ux])))
        k = r.uniform(0, 6)
        p.add(lathe([(0.018, y - 0.03), (0.055, y - 0.018), (0.088, y + 0.006), (0.094, y + 0.020), (0.084, y + 0.014), (0.0, y + 0.004)], 10, 'iron', angle=40, wear=0.8, wobble=lambda a, yy, k=k: 1 + 0.03 * np.sin(3 * a + k)).moved(xf((x, 0, z))))
        tips.append(candle(W, r, x, z, (0.20, 0.17, 0.11, 0.14, 0.19)[i], 0.036, y0=y + 0.01, drips=4, pool=False, k=0.014))
        W.ellipsoid((x, y + 0.016, z), (0.080, 0.012, 0.080), 0.02)
        for j in range(4 if i else 2):                       # over the rim, and down
            a = r.uniform(0, 2 * PI)
            q, l = 0.090, r.uniform(0.05, 0.19)
            W.run([(x + 0.06 * math.sin(a), y + 0.020, z + 0.06 * math.cos(a)), (x + q * math.sin(a), y + 0.014, z + q * math.cos(a)), (x + (q + 0.008) * math.sin(a), y - 0.02, z + (q + 0.008) * math.cos(a)), (x + (q + 0.004) * math.sin(a), y - l, z + (q + 0.004) * math.cos(a))], 0.012, 0.010, 1.5, 0.014)
    p.add(W.mesh(440, emit=glow(tips, 0.6, 0.08), tint=0.6))
    for x, y, z in tips:
        p.add(wick(x, y, z, 0.035))
        p.flame(x, y + 0.035, z)
    return p

