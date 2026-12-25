"""What a joiner, a cooper, an upholsterer and a glazier made for the Late House: the rest of its furniture, newer than kit_house.py's and kit_mended.py's, same names, same origins,
same room to walk in. kit_home.py builds these with its own. Wood is turned, planed and worn at the corners instead of being boxes; pictures are the ones that every place has."""
import math

import numpy as np
from kit_house import (CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM, cloth, coins, jar, leather, loaf, post, sheet)
from kit_mended import CLOCK, SHELVES, disc, flat
from kit_props import wood as sawn
from kit_stone import orient, quad, rect
from mesh import A, PI, Field, Part, Piece, panel_stone, rng_of, stone, xf
from mesh import slab_cut as cut_out
from mesh import lathe as spun
from mesh import tube as piped

# Small things take one point of their sheet and nothing else: a good one, looked for. No seams then, so a corner is one corner, and nobody sees the difference at this size.
GOOD_IRON, GOOD_WAX, GOOD_WOOL, GOOD_BONE = (dict(uvscale=0, uvoff=o) for o in ((0.689, 0.0757), (0.9165, 0.0649), (0.5854, 0), (0.2524, 0)))
BRASS = dict(layer='iron', dye=MUSTARD, tint=1.0, wear=1.0, **GOOD_IRON)
STEEL = dict(layer='iron', tint=1.0, wear=1.0, **GOOD_IRON)
CHINA = dict(layer='wax', wear=0, **GOOD_WAX)                        # what is wax elsewhere, dry and shiny
STRAW = dict(layer='cloth_bone', half=1, dye=MUSTARD, wear=0)


def wood(*a, **kw):
    """kit_props.py's board, its struck edges shaded round into its sides: half the corners, and softer."""
    kw.setdefault('angle', 62)
    return sawn(*a, **kw)


def slab_cut(*a, **kw):
    kw.setdefault('angle', 62)
    return cut_out(*a, **kw)


GOOD = dict(iron=(GOOD_IRON['uvoff'], 0.09), wax=(GOOD_WAX['uvoff'], 0.09), cloth_bone=(None, 0.05))


def spare(p):
    """What is thin or small has one wear all over and is shaded round: then its corners are shared, and it costs a third."""
    for q in p.parts:
        at, most = GOOD.get(q.layer, (None, 0))
        if q.uv is None and q.uvscale and np.ptp(q.v, 0).max() < most:
            q.uvscale, q.uvoff = 0, at or (GOOD_BONE if q.half else GOOD_WOOL)['uvoff']
        thin = q.layer in ('wood', 'iron') and getattr(q, 'round', False)
        if q.uvscale == 0 or thin:
            if q.wear:
                q.pale, q.wear = getattr(q, 'pale', 0) + (0.5 if q.layer == 'iron' else 0.12), 0
            q.angle = max(q.angle, 78)
    return p


def near_by(m):
    """Every joined bit of a piece at the picture's first repeat: the same picture, in numbers small enough for sixteen bits (engine/snug.ts)."""
    first = np.arange(len(m['uv']))
    idx = np.asarray(m['idx']).reshape(-1, 3)
    while True:
        low = first[idx].min(1)
        was = first.copy()
        np.minimum.at(first, idx.ravel(), np.repeat(low, 3))
        first = first[first]
        if (first == was).all():
            break
    least = np.full_like(m['uv'], np.inf)
    np.minimum.at(least, first, m['uv'])
    m['uv'] = m['uv'] - np.floor(least[first] + 1e-4)


def around(q, sides, rings, turn_first):
    """One seam, down its length: the grain and the weave run along it."""
    if q.uvscale == 0:
        return q
    P = q.v[:sides * rings].reshape(rings, sides, 3)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P.mean(1), axis=0), axis=1) + (np.abs(np.diff(np.linalg.norm(P - P.mean(1, keepdims=True), axis=2).mean(1))) if turn_first else 0))]) / 2
    girth = min(np.linalg.norm(np.roll(P, -1, 1) - P, axis=2).sum(1).max() / 2, 0.45)
    idx = q.f
    ring, side = np.minimum(idx // sides, rings - 1), idx % sides
    wrap = (side.max(1) - side.min(1) > sides // 2)[:, None] & (side == 0) if sides > 2 else np.zeros_like(side, bool)
    v = (side + wrap * sides) / sides * girth
    v = v + 0.015 + 0.5 * q.half if q.half is not None else v + q.uvoff[1]
    q.uv = np.stack([long[ring] + q.uvoff[0], v], -1)
    return q


def tube(path, r, sides=6, *a, **kw):
    q = piped(path, r, sides, *a, **kw)
    q.round = True
    return q if kw.get('closed') else around(q, sides, len(path), False)


def lathe(prof, seg, layer='iron', *a, **kw):
    q = spun(prof, seg, layer, *a, **kw)
    whole = abs(kw.get('arc', 360) - 360) < 1e-6
    return around(q, seg, len(prof), True) if whole and layer in ('cloth_bone', 'iron') else q


# hands ------------------------------------------------------------------------------------------------------------

def turned(prof, sides=8, r=None, layer='wood', angle=46, **kw):
    """Off a lathe, with the grain along it and one seam."""
    q = spun(prof, sides, layer, angle=angle, **kw)
    o = (r.random(), r.random()) if r is not None else (0.3, 0.6)
    th, rad = np.arctan2(q.v[:, 0], q.v[:, 2]), max(np.hypot(q.v[:, 0], q.v[:, 2]).max(), 0.03)
    t = th[q.f]
    t = np.where((t.max(1) - t.min(1) > PI)[:, None] & (t < 0), t + 2 * PI, t)
    q.uv = np.stack([q.v[:, 1][q.f] / 2 + o[0], t * rad / 2 + o[1]], -1)
    q.round = True
    return q


def leg(h, R, r, sides=8, **kw):
    """A turned leg: a foot, a taper, two rings, a swelling and a square shoulder's worth of wood at the top."""
    return turned([(R * 0.80, 0), (R * 0.58, h * 0.11), (R * 0.98, h * 0.52), (R * 0.68, h * 0.62), (R * 1.06, h * 0.655), (R * 0.70, h * 0.69), (R * 1.08, h * 0.80), (R * 1.08, h)], sides, r, **kw)


def plank(l, h, w, r, n=4, m=2, rnd=0.012, top=None, ends=True, under=False, layer='wood', angle=52, **kw):
    """A board along x, middle at the origin, whose upper edges have gone round. top(x, z): how much the upper face stands over or under where it was planed."""
    e = min(rnd, h * 0.8)
    xs = [-l / 2, -l / 2 + e, *np.linspace(-l / 2 + e, l / 2 - e, n + 1)[1:-1], l / 2 - e, l / 2]
    half = [(w / 2, -h / 2), (w / 2, h / 2 - e), (w / 2 - 0.3 * e, h / 2 - 0.3 * e), (w / 2 - e, h / 2)]
    sec = half + [(w / 2 - e - (w - 2 * e) * i / m, h / 2) for i in range(1, m)] + [(-z, y) for z, y in half[::-1]]
    v = []
    for i, x in enumerate(xs):
        low = e * 0.8 if i in (0, len(xs) - 1) else 0
        for z, y in sec:
            up = y > -h / 2 + 1e-9
            v.append((x, y + ((top(x, z) if top else 0) - low if up else 0), z * (1 - (0.6 * low / w if up else 0))))
    k, f = len(sec), []
    for i in range(len(xs) - 1):
        for j in range(k if under else k - 1):
            a, b, c, d = i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j
            f += [(a, b, c), (a, c, d)]
    if ends:
        for o, s in ((0, 1), ((len(xs) - 1) * k, -1)):
            f += [(o, o + j, o + j + 1)[::s] for j in range(1, k - 1)]
    q = Part(v, f, layer, angle=angle, uvoff=(r.random(), r.random()), **kw)
    c = q.v[q.f]
    if np.einsum('ij,ij->i', c[:, 0], np.cross(c[:, 1], c[:, 2])).sum() < 0:
        q.f = q.f[:, ::-1]
    return q.fixed()


def moulding(x0, x1, zb, zf, prof, sides=(True, True), lid=True, **kw):
    """A run of moulding round the front and the ends of a case: prof is (how far out, how high), from below."""
    v, f = [], []
    for o, y in prof:
        v += [(x0 - o, y, zb), (x0 - o, y, zf + o), (x1 + o, y, zf + o), (x1 + o, y, zb)]
    for i in range(len(prof) - 1):
        for j in range(3):
            if (j == 0 and not sides[0]) or (j == 2 and not sides[1]):
                continue
            a = i * 4 + j
            f += [(a, a + 1, a + 5), (a, a + 5, a + 4)]
    kw.setdefault('angle', 38)
    out = [Part(v, f, 'wood', **kw).fixed()]
    if lid:
        o, y = prof[-1]
        out.append(orient(quad((x0 - o, y, zb), (x0 - o, y, zf + o), (x1 + o, y, zf + o), (x1 + o, y, zb), 'wood', **{**kw, 'tint': 0.5}), (0, 1, 0)))
    return out


def panelled(w, h, r, rows=(1.0,), cols=1, stile=0.085, t=0.03, tint=0.6, soot=0.1, back=False):
    """A frame with fielded panels in it, standing in the xy plane with its foot in the middle at the origin and its face at z = 0. rows: shares of its height, from below."""
    out, y = [], stile
    room = h - stile * (len(rows) + 1)
    drop = ('+x', '-x') if back else ('+x', '-x', '-z')
    for s in (-1, 1):
        out.append(wood(h, stile, t, r, bevel=0.007, drop=drop, tint=tint, soot=soot).moved(xf((s * (w / 2 - stile / 2), h / 2, -t / 2), rz=90)))
    inner = w - 2 * stile
    for k in range(len(rows) + 1):
        out.append(wood(inner, stile, t - 0.003, r, bevel=0.007, drop=drop, tint=tint + 0.12, soot=soot).moved(xf((0, y - stile / 2, -t / 2 - 0.0015))))
        if k == len(rows):
            break
        ph = room * rows[k]
        n = (inner - stile * (cols - 1)) / cols
        for c in range(cols):
            x = -inner / 2 + n / 2 + c * (n + stile)
            for d in (1, -1) if back else (1,):
                q = panel_stone(rect(-n / 2, 0, n / 2, ph), -0.004 if d > 0 else -0.012, -0.020, r, bevel=min(0.040, n * 0.22), chip=0, nick=0, tilt=0, bulge=0, layer='wood', tint=tint * 0.6, soot=soot + 0.10,
                                uvmap=lambda v, o=r.random(2): np.stack([v[:, 1] / 2 + o[0], v[:, 0] / 2 + o[1]], 1))
                out.append(q.moved(xf((x, y, 0)) if d > 0 else xf((x, y, -t), ry=180)))
            if c:
                out.append(wood(ph, stile, t - 0.003, r, bevel=0.007, drop=drop, tint=tint, soot=soot).moved(xf((x - n / 2 - stile / 2, y + ph / 2, -t / 2 - 0.0015), rz=90)))
        y += ph + stile
    return out


def knob(x, y, z, s=1.0, m=None):
    q = lathe([(0.020, 0), (0.022, 0.003), (0.008, 0.006), (0.008, 0.014), (0.019, 0.020), (0.017, 0.029), (0, 0.032)], 8, angle=50, **BRASS)
    return q.moved(xf((x, y, z), s=s) @ xf(rx=90))


def drop_handle(p, x, y, z, w=0.075):
    """A brass plate with a bail that hangs from it."""
    p.add(slab_cut([(-w * 0.75, 0.008), (-w * 0.45, -0.018), (w * 0.45, -0.018), (w * 0.75, 0.008), (w * 0.45, 0.024), (-w * 0.45, 0.024)], 0, 0.004, bevel=0.0, back=False, **BRASS), m=xf((x, y, z)))
    p.add(tube([(x - w / 2, y + 0.006, z + 0.008), (x - w * 0.42, y - 0.026, z + 0.014), (x, y - 0.034, z + 0.016), (x + w * 0.42, y - 0.026, z + 0.014), (x + w / 2, y + 0.006, z + 0.008)], 0.0055, 4, caps=False, **BRASS))


def hinge(p, m, y, s, l=0.17):
    """A strap of iron over a door, thinner towards its end."""
    p.add(slab_cut([(0, -0.017), (s * l * 0.8, -0.008), (s * l, 0), (s * l * 0.8, 0.008), (0, 0.017)][::s], 0, 0.006, 'iron', bevel=0.0, back=False, tint=0.7, wear=1.0), m=m @ xf((0, y, 0)))


def stack(p, r, x, y, z, w, d, dyes, m=None, ry=4):
    """Linen, folded in three, one on the other: one sees the folds from the front."""
    m = np.eye(4) if m is None else m
    for n, (dye, pale) in enumerate(dyes):
        h = r.uniform(0.050, 0.072)
        q = m @ xf((x + r.uniform(-0.01, 0.01), y, z), ry=r.uniform(-ry, ry))
        for i in range(2):
            p.add(tube([(-w / 2, h / 2 * (i + 0.5), d / 2 - 0.016 - 0.006 * i), (w / 2, h / 2 * (i + 0.5), d / 2 - 0.013)], h * 0.26, 4, 'cloth_bone', wear=0, angle=80, caps=False, half=pale, dye=dye, tint=0.8, soot=0.04), m=q)
        p.add(cloth((w, h, d - 0.035), r, bevel=min(0.020, h * 0.4), jitter=0.02, drop=('-y', '+z', '-z') + (() if n == len(dyes) - 1 else ('+y',)), pale=bool(pale), dye=dye, tint=0.8, soot=0.04), m=q @ xf((0, h / 2, -0.014)))
        y += h
    return y


def apple(x, y, z, s, dye, r, pale=0):
    """One of last autumn's."""
    return lathe([(0.55, -0.72), (1.0, 0.02), (0.72, 0.70), (0.20, 0.80), (0.0, 0.62)], 7, 'cloth_bone', half=pale, dye=dye, wear=0, angle=80, tint=r.uniform(0.6, 1.0), **(GOOD_BONE if pale else GOOD_WOOL), soot=lambda v: np.clip(0.16 + 0.7 * (v[:, 1] > 0.5) * (np.hypot(v[:, 0], v[:, 2]) < 0.3), 0, 1)).moved(xf((x, y, z), s=s, ry=r.uniform(0, 360), rx=r.uniform(-28, 28), rz=r.uniform(-28, 28)))


def dish(p, x, y, z, s=1.0, dye=INDIGO, sides=12, m=None):
    """A plate with a foot, a well and a rim that stands up, a band of colour painted on that by hand. The band lies on it, because the low tier's models lose corners."""
    q = (np.eye(4) if m is None else m) @ xf((x, y, z), s=s)
    p.add(lathe([(0.064, 0.0), (0.123, 0.0235), (0.118, 0.0255), (0.074, 0.0105), (0.0, 0.0085)], sides, tint=0.95, angle=50, soot=lambda v: 0.05 + 0.10 * (np.abs(np.hypot(v[:, 0], v[:, 2]) - 0.075) < 0.008), **CHINA), m=q)
    p.add(lathe([(0.1155, 0.0258), (0.103, 0.0222)], sides, dye=dye, tint=0.9, angle=60, **CHINA), m=q)


def mug(p, x, y, z, s=1.0, ry=30, dye=LINEN, full=True, m=None):
    q = (np.eye(4) if m is None else m) @ xf((x, y, z), s=s, ry=ry)
    p.add(lathe([(0.033, 0), (0.041, 0.035), (0.037, 0.070), (0.043, 0.088), (0.034, 0.072)], 8, dye=dye, tint=0.95, angle=50, **CHINA), m=q)
    if full:
        p.add(lathe([(0.0350, 0.073), (0.0, 0.073)], 8, dye=MUSTARD, soot=0.75, tint=0.2, **CHINA), m=q)
    p.add(tube([(0.036, 0.072, 0), (0.066, 0.066, 0), (0.066, 0.034, 0), (0.038, 0.020, 0)], 0.0075, 4, caps=False, dye=dye, tint=0.9, angle=80, **CHINA), m=q)


def spoon(p, x, y, z, ry, s=1.0):
    m = xf((x, y, z), ry=ry, s=s)
    p.add(lathe([(0.0, 0.002), (0.013, 0.004), (0.017, 0.008)], 7, squash=(1, 1.5), angle=70, **STEEL), tube([(0, 0.006, 0.022), (0, 0.010, 0.06), (0, 0.006, 0.12)], [0.0045, 0.0035, 0.0065], 3, angle=180, caps=False, **STEEL), m=m)


def straw_on(n, r, x0, x1, y, z0, z1, lift=0.05):
    """A fistful of straw: long thin leaves of it, crossing."""
    v, f = [], []
    for _ in range(n):
        x, z, a, l = r.uniform(x0, x1), r.uniform(z0, z1), r.uniform(0, PI), r.uniform(0.06, 0.13)
        d, s = A([math.cos(a), 0, math.sin(a)]) * l, A([-math.sin(a), 0, math.cos(a)]) * 0.005
        c, u = A([x, y + r.uniform(0, lift * 0.4), z]), A([0, r.uniform(0.2, 1) * lift, 0])
        o = len(v)
        v += [c - d, c + s + u, c - s + u, c + d + u * 0.3]
        f += [(o, o + 1, o + 2), (o + 1, o + 3, o + 2)]
    return orient(Part(v, f, tint=0.9, angle=85, **STRAW), (0, 1, 0))


# what is meant for sitting and for keeping things in -----------------------------------------------------------------

def inn_bench():
    """A form of elm on four turned legs that come through it, their wedged ends rubbed level by three hundred years of breeches; the middle hollowed and pale. In the place of the place's own bench, in the house only."""
    r = rng_of(3301)
    p = Piece('inn_bench', ao_reach=0.4)
    hollow = lambda x, z: -0.011 * math.exp(-((abs(x) - 0.36) / 0.24) ** 2) * math.exp(-(z / 0.13) ** 2) + 0.004 * math.sin(x * 3.1 + 1) - 0.010 * max(0, abs(z) - 0.10) * (abs(x) < 0.6)
    for s, w, c in ((-1, 0.150, -0.098), (1, 0.196, 0.078)):             # split down its length once, and nobody has minded
        q = plank(1.56 - 0.012 * (s < 0), 0.052, w - 0.005, r, n=6, m=2, rnd=0.014, top=lambda x, z, c=c: hollow(x, z + c), tint=0.75 + 0.2 * s, soot=lambda v: np.clip(0.34 * np.clip((np.abs(v[:, 0]) - 0.50) / 0.26, 0, 1) + 0.4 * (v[:, 1] < 0.0), 0, 0.6))
        q.pale = 0.32
        p.add(q, m=xf((0.003 * s, 0.424, c)))
    for sx in (-1, 1):
        for sz in (-1, 1):
            a, b = A([sx * 0.66, 0, sz * 0.165]), A([sx * 0.585, 0.44, sz * 0.085])
            d = b - a
            m = xf(tuple(a), rx=math.degrees(math.atan2(d[2], d[1])), rz=-math.degrees(math.atan2(d[0], math.hypot(d[1], d[2]))))
            p.add(turned([(0.018, 0), (0.024, 0.02), (0.021, 0.08), (0.030, 0.22), (0.022, 0.275), (0.031, 0.29), (0.022, 0.305), (0.029, 0.36), (0.025, 0.42)], 7, r, tint=0.35, soot=0.12), m=m)
            p.add(lathe([(0.023, 0.0), (0.021, 0.003), (0, 0.0035)], 8, 'wood', tint=0.1, soot=0.35, angle=60), quad((-0.017, 0.0042, 0.0025), (0.017, 0.0042, 0.0025), (0.017, 0.0042, -0.0025), (-0.017, 0.0042, -0.0025), 'wood', soot=0.0, tint=1.0), m=xf((b[0], 0.4505 + hollow(b[0], b[2]), b[2]), ry=25 * sx * sz))
        p.add(tube([(sx * 0.632, 0.165, -0.135), (sx * 0.632, 0.168, 0), (sx * 0.632, 0.165, 0.135)], [0.011, 0.016, 0.011], 6, 'wood', caps=False, tint=0.6, uvrot=90))
    p.add(tube([(-0.632, 0.168, 0), (0, 0.172, 0), (0.632, 0.168, 0)], [0.012, 0.018, 0.012], 6, 'wood', caps=False, tint=0.6))
    return p


def inn_barrel():
    """A water cask: eighteen staves, four hoops with their rivets, the head let in a hand's breadth under the rim, and on it a pewter measure and the ring that another one left."""
    r = rng_of(3307)
    p = Piece('inn_barrel', ao_reach=0.4)
    n, H = 18, 0.92
    ys = (0.0, 0.10, 0.30, 0.46, 0.62, 0.82, 0.905, H)
    R = lambda y: 0.272 + 0.066 * math.sin(PI * min(1, max(0, y / H))) ** 0.8
    v, f, uv, so = [], [], [], []
    off = r.uniform(-0.0035, 0.0035, n)
    top = r.uniform(-0.006, 0.004, n)
    for i in range(n):
        a0, a1 = 2 * PI * i / n, 2 * PI * (i + 1) / n
        o, o1, o2 = len(v), r.random(), r.random()
        for j, y in enumerate(ys):
            yy = y + (top[i] if j >= len(ys) - 1 else 0)
            for k, (a, d) in enumerate(((a0 + 0.012, -0.004), ((a0 + a1) / 2, 0.003), (a1 - 0.012, -0.004))):
                q = R(y) + off[i] + d - (0.006 if j == len(ys) - 1 else 0)
                v.append((q * math.sin(a), yy, q * math.cos(a)))
                uv.append((yy / 2 + o1, (k - 1) * 0.026 + o2))
                so.append(0.45 if k != 1 else 0.12 + 0.35 * max(0, 0.18 - y) / 0.18)
        for j in range(len(ys) - 1):
            for k in range(2):
                a = o + j * 3 + k
                f += [(a, a + 1, a + 4), (a, a + 4, a + 3)]
        b, y = len(v), H + top[i]                                      # the chime: each stave's own end, and the inside of it
        for q, yy in ((R(H) + off[i] - 0.010, y), (R(H) - 0.030, y - 0.003), (R(H) - 0.036, 0.845)):
            for a in (a0 + 0.012, a1 - 0.012):
                v.append((q * math.sin(a), yy, q * math.cos(a)))
                uv.append((q / 2 + o1, (a - a0) * 0.14 + o2))
                so.append(0.05 if yy > 0.88 else 0.6)
        f += [(b, b + 1, b + 3), (b, b + 3, b + 2), (b + 2, b + 3, b + 5), (b + 2, b + 5, b + 4)]
    S, F = A(so), A(f)
    p.add(Part(v, F, 'wood', uv=A(uv)[F], angle=32, tint=0.55, soot=lambda _: S))
    for y, w, t in ((0.075, 0.045, 0.9), (0.27, 0.036, 0.7), (0.65, 0.036, 0.8), (0.845, 0.045, 1.0)):
        q = lathe([(R(y - w / 2) + 0.004, y - w / 2), (R(y) + 0.0085, y - w / 2 + 0.004), (R(y) + 0.0085, y + w / 2 - 0.004), (R(y + w / 2) + 0.004, y + w / 2)], n, 'iron', angle=40, tint=t, wear=1.0, soot=0.12)
        p.add(q, stone((0.055, w * 0.94, 0.006), r, bevel=0, chips=0, drop=('-z',), layer='iron', tint=0.3, soot=0.35, wear=0.0).moved(xf(ry=40 + 70 * y) @ xf((0, y, R(y) + 0.010))))
        for d in (-0.014, 0.014):
            p.add(lathe([(0.007, 0), (0, 0.005)], 5, 'iron', tint=1.0, wear=1.0).moved(xf(ry=40 + 70 * y) @ xf((d, y, R(y) + 0.013)) @ xf(rx=90)))
    y, ro = 0.868, R(H) - 0.034                                        # the head, of five boards
    cuts = (-1, -0.62, -0.20, 0.24, 0.66, 1)
    for i in range(5):
        z0, z1 = cuts[i] * ro, cuts[i + 1] * ro
        P = []
        for z in np.linspace(z0 + 0.0025, z1 - 0.0025, 4):
            P.append((math.sqrt(max(0, ro * ro - z * z)), z))
        P = P + [(-x, z) for x, z in P[::-1]]
        e = r.uniform(-0.003, 0.003)
        v = [(x, y + e, z) for x, z in P]
        p.add(orient(Part(v, [(0, k, k + 1) for k in range(1, 7)], 'wood', uvoff=(r.random(), r.random()), tint=r.uniform(0.35, 0.9), soot=lambda q: 0.12 + 0.35 * np.clip((np.hypot(q[:, 0], q[:, 2]) - ro * 0.75) / (ro * 0.25), 0, 1)), (0, 1, 0)))
    p.add(orient(Part([(x, y - 0.006, z) for x, z in disc(0, 0, ro, 12)], [(0, i, i + 1) for i in range(1, 11)], 'rough', soot=1.0, tint=0), (0, 1, 0)))
    p.add(turned([(0.034, y), (0.030, y + 0.020), (0, y + 0.022)], 8, r, tint=0.9, soot=0.05), m=xf((-0.02, 0, 0.165)))                        # the bung
    p.add(tube([(0.055 * math.sin(t), 0.0045, 0.055 * math.cos(t)) for t in np.arange(10) * PI / 5], 0.0035, 3, 'iron', closed=True, up=(0, 1, 0), soot=0.9, tint=0, wear=0), m=xf((-0.115, y - 0.002, -0.05)))
    m = xf((0.095, y + 0.002, -0.045), ry=-35)                         # the measure
    p.add(lathe([(0.058, 0), (0.060, 0.008), (0.050, 0.018), (0.043, 0.075), (0.047, 0.112), (0.056, 0.128), (0.051, 0.128), (0.042, 0.108), (0.038, 0.030), (0, 0.026)], 12, 'iron', tint=1.0, wear=1.0, angle=50), m=m)
    p.add(tube([(0.046, 0.108, 0), (0.090, 0.104, 0), (0.092, 0.055, 0), (0.047, 0.030, 0)], 0.0075, 4, 'iron', caps=False, tint=1.0, wear=1.0), m=m)
    return p


def inn_crate():
    """Slats round four posts, with gaps one can see the straw through; open, and full of what is left of the autumn's apples. Rope to carry it by."""
    r = rng_of(3313)
    p = Piece('inn_crate', ao_reach=0.35)
    W, D, H = 0.74, 0.62, 0.62
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(wood(H - 0.02, 0.045, 0.045, r, bevel=0.005, drop=('-x',), tint=0.2, wear=0.2, soot=lambda v: 0.10 + 0.45 * (v[:, 0] > 0.29)), m=xf((sx * (W / 2 - 0.045), H / 2 + 0.004, sz * (D / 2 - 0.045)), rz=90))
    for a, w, d in ((0, W, D), (90, D - 0.034, W), (180, W, D), (270, D - 0.034, W)):
        for k, (y, h) in enumerate(((0.085, 0.13), (0.235, 0.115), (0.385, 0.125), (0.535, 0.13))):
            t = r.uniform(-0.8, 0.8)
            m = xf(ry=a) @ xf((r.uniform(-0.004, 0.004), y, d / 2 - 0.012), rz=t)
            p.add(wood(w - r.uniform(0, 0.012), h, 0.017, r, bevel=0.006, drop=('+x', '-x', '-y'), tint=r.uniform(0.25, 1.0), soot=0.08 + 0.22 * (k == 0)), m=m)
            p.add(quad((-w / 2, -h / 2, 0.0085), (w / 2, -h / 2, 0.0085), (w / 2, -h / 2, -0.0085), (-w / 2, -h / 2, -0.0085), 'wood', soot=0.5), m=m)
            for s in (-1, 1) if a in (0, 270) else ():
                for e in (-0.03, 0.03):
                    p.add(orient(Part([(-0.007, -0.007, 0.0095), (0.007, -0.007, 0.0095), (0.007, 0.007, 0.0095), (-0.007, 0.007, 0.0095)], [(0, 1, 2), (0, 2, 3)], soot=0.35, tint=0.2, layer='iron', **GOOD_IRON), (0, 0, 1)), m=m @ xf((s * (w / 2 - 0.045), e, 0)))
    p.add(orient(quad((-W / 2 + 0.02, 0.44, -D / 2 + 0.02), (W / 2 - 0.02, 0.44, -D / 2 + 0.02), (W / 2 - 0.02, 0.44, D / 2 - 0.02), (-W / 2 + 0.02, 0.44, D / 2 - 0.02), soot=0.55, tint=0.4, **STRAW), (0, 1, 0)))
    for a in (0, 90, 180, 270):                                        # what one sees through the gaps
        w, d = (W, D) if a % 180 == 0 else (D, W)
        p.add(orient(quad((-w / 2 + 0.03, 0.02, d / 2 - 0.028), (w / 2 - 0.03, 0.02, d / 2 - 0.028), (w / 2 - 0.03, 0.5, d / 2 - 0.028), (-w / 2 + 0.03, 0.5, d / 2 - 0.028), soot=0.7, tint=0.3, **STRAW), (0, 0, 1)), m=xf(ry=a))
    s = 0.056
    for j in range(4):
        for i in range(5):
            if (i * 5 + j * 3) % 11 == 4:
                continue
            x, z = -0.268 + i * 0.124 + (0.050 if j % 2 else 0) + r.uniform(-0.008, 0.008), -0.190 + j * 0.122 + r.uniform(-0.008, 0.008)
            if x > W / 2 - 0.08:
                continue
            p.add(apple(x, 0.475 + r.uniform(0, 0.014), z, s * r.uniform(0.9, 1.08), (MADDER, GREEN, MADDER, MUSTARD, MADDER)[(i * 2 + j * 3) % 5], r, 1))
    for x, z in ((-0.17, -0.10), (-0.05, -0.02), (0.07, 0.05), (0.13, -0.08), (-0.08, 0.13), (0.20, 0.10)):
        p.add(apple(x, 0.560, z, s, (MADDER, MADDER, GREEN)[int(x * 50) % 3], r, 1))
    p.add(straw_on(16, r, -0.30, 0.30, 0.485, -0.24, 0.24, 0.022))
    for sx in (-1, 1):
        p.add(tube([(sx * (W / 2 + 0.002), 0.47, -0.10), (sx * (W / 2 + 0.030), 0.40, -0.06), (sx * (W / 2 + 0.034), 0.385, 0.06), (sx * (W / 2 + 0.002), 0.47, 0.10)], 0.012, 5, half=0, layer='cloth_bone', dye=MUSTARD, tint=0.4, soot=0.25, wear=0, caps=False))
    return p


def inn_register():
    """The desk of the register: a turned post on four scrolled feet, a sloping top with a ledge, and the book, thick as a loaf by now, its ribbon hanging out of it, ink and a quill by it."""
    r = rng_of(3319)
    p = Piece('inn_register', ao_reach=0.4)
    foot = [(0.030, 0.10), (0.110, 0.060), (0.185, 0.0), (0.290, 0.0), (0.300, 0.028), (0.275, 0.055), (0.235, 0.060), (0.190, 0.105), (0.130, 0.175), (0.085, 0.265), (0.045, 0.330), (0.030, 0.330)]
    for a in (45, 135, 225, 315):
        p.add(slab_cut(foot, -0.022, 0.022, 'wood', bevel=0.006, tint=0.5, uvoff=(r.random(), r.random()), angle=40).fixed(), m=xf(ry=a))
    p.add(turned([(0.045, 0.085), (0.060, 0.11), (0.060, 0.32), (0.078, 0.345), (0.078, 0.365), (0.046, 0.385), (0.040, 0.42), (0.064, 0.52), (0.070, 0.58), (0.050, 0.68), (0.036, 0.75), (0.058, 0.775), (0.058, 0.79), (0.040, 0.81), (0.044, 0.90), (0.085, 0.955), (0.110, 1.01)], 10, r, tint=0.55))
    p.add(turned([(0.0, 0.050), (0.020, 0.058), (0.030, 0.075), (0.022, 0.092), (0.045, 0.100)], 8, r, tint=0.7))
    m = xf((0, 1.04, 0.0), rx=28)
    p.add(plank(0.72, 0.034, 0.27, r, n=2, m=1, rnd=0.010, under=True, tint=0.8), m=m @ xf((0, 0, -0.135)))
    p.add(plank(0.72, 0.034, 0.27, r, n=2, m=1, rnd=0.010, under=True, tint=0.6), m=m @ xf((0, 0, 0.137)))
    p.add(plank(0.74, 0.060, 0.026, r, n=2, m=1, rnd=0.010, tint=0.9), m=m @ xf((0, 0.022, 0.276)))
    p.add(plank(0.72, 0.045, 0.020, r, n=2, m=1, rnd=0.009, tint=0.9), m=m @ xf((0, 0.034, -0.262)))
    for x in (-0.33, -0.11, 0.11, 0.33):
        p.add(lathe([(0.009, 0), (0.007, 0.004), (0, 0.006)], 6, **BRASS), m=m @ xf((x, 0.026, 0.289), rx=90))
    # the book
    c = m @ xf((0, 0.019, 0.01))
    for s in (-1, 1):
        p.add(cloth((0.262, 0.014, 0.40), r, bevel=0.005, soot=0.30, dye=MADDER, jitter=0, tint=0.4, drop=('-y',)), m=c @ xf((s * 0.140, 0.008, 0), rz=s * -1.5))
        for z in (-1, 1):
            p.add(slab_cut([(0, 0), (0.05, 0), (0, 0.05)], 0, 0.004, bevel=0.0, back=False, **BRASS), m=c @ xf((s * 0.271, 0.0165, z * 0.200), rx=-90) @ xf(rz=(0 if z > 0 else 270) if s < 0 else (90 if z > 0 else 180)))
    p.add(cloth((0.05, 0.020, 0.40), r, bevel=0.006, soot=0.35, dye=MADDER, jitter=0, tint=0.4, drop=('-y',)), m=c @ xf((0, 0.010, 0)))
    n = 8
    for s, tall in ((-1, 0.050), (1, 0.036)):
        us = np.linspace(0, 1, n)
        hs = 0.022 + tall * np.sin(np.minimum(1, us * 1.5 + 0.02) * PI / 2) ** 0.7 * (1 - 0.35 * us ** 2)
        page = lambda u, t: (s * (0.004 + 0.245 * u), float(np.interp(u, us, hs)) + 0.002 * math.sin(9 * t + 5 * u), -0.180 + 0.360 * t)
        p.add(sheet(page, n - 1, 3, (0, 1, 0), half=1, dye=LINEN, tint=1.0, angle=70, soot=lambda v: np.clip(0.30 * np.exp(-np.abs(v[:, 0]) / 0.02) + 0.05, 0, 1)), m=c)
        # the edges of all those leaves, in front and at the side
        e = [(s * (0.004 + 0.245 * u), h) for u, h in zip(us, hs)]
        v = [(x, 0.016, 0.180) for x, _ in e] + [(x, h, 0.180) for x, h in e]
        p.add(orient(Part(v, [q for i in range(n - 1) for q in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))], 'cloth_bone', half=1, dye=MUSTARD, tint=0.6, wear=0, soot=0.25), (0, 0, 1)), m=c)
        v = [(s * 0.2495, y, z) for y in (0.016, float(hs[-1])) for z in (-0.180, 0.180)]
        p.add(orient(Part(v, [(0, 1, 3), (0, 3, 2)], 'cloth_bone', half=1, dye=MUSTARD, tint=0.6, wear=0, soot=0.25), (s, 0, 0)), m=c)
        lines, F = [], []                                              # who, and when: names in one column, a number in the other
        for i in range(13 if s < 0 else 8):
            t = 0.13 + 0.062 * i
            for u0, u1 in ((0.16, 0.42 + 0.20 * ((i * 0.618) % 1)), (0.76, 0.84)):
                o, k = len(lines), 3 if u1 - u0 > 0.2 else 1
                for q in range(k + 1):
                    u = u0 + (u1 - u0) * q / k
                    for d in (0, 0.020 if i else 0.034):
                        a = page(u, t + d)
                        lines.append((a[0], a[1] + 0.0016, a[2]))
                F += [w for q in range(k) for w in ((o + 2 * q, o + 2 * q + 1, o + 2 * q + 3), (o + 2 * q, o + 2 * q + 3, o + 2 * q + 2))]
        p.add(orient(Part(lines, F, 'cloth_bone', soot=0.62, dye=CHARCOAL, tint=0.2, wear=0), (0, 1, 0)), m=c)
    p.add(sheet(lambda a, t: (0.010 + 0.016 * a + 0.03 * t * t, 0.034 - 0.035 * max(0, t - 0.55) - 0.30 * max(0, t - 0.68) + 0.022 * math.sin(min(1, t * 1.5) * PI), 0.10 + 0.20 * min(t, 0.72) + 0.02 * max(0, t - 0.72)), 1, 9, (0, 0.8, 1), dye=MADDER, tint=1.0, soot=0.0), m=c)
    # ink, and what one writes with
    p.add(lathe([(0.027, 0), (0.030, 0.006), (0.028, 0.030), (0.014, 0.038), (0.015, 0.046), (0.010, 0.046), (0.009, 0.036), (0, 0.036)], 9, dye=INDIGO, tint=0.5, soot=0.2, angle=45, **CHINA), m=m @ xf((0.315, 0.018, -0.20)))
    q = m @ xf((0.318, 0.05, -0.20), ry=20, rz=-24, rx=-20)
    p.add(tube([(0, 0, 0), (0, 0.24, 0)], [0.0022, 0.0015], 3, 'cloth_bone', half=1, dye=LINEN, wear=0))
    p.parts[-1] = p.parts[-1].moved(q)
    p.add(sheet(lambda a, t: ((a - 0.5) * 0.052 * math.sin(PI * min(1, t * 0.9 + 0.12)) ** 0.7 + 0.03 * t * t, 0.07 + 0.19 * t, 0.012 * (1 - abs(2 * a - 1)) + 0.03 * t * t), 2, 5, (0, 0, 1), two=True, half=1, dye=LINEN, tint=1.0, soot=lambda v: 0.05 + 0.25 * (np.sin(v[:, 1] * 130) > 0.6)), m=q)
    return p


def cupboard():
    """The one that keeps things. 1.5 m wide, 2.1 m tall: a moulded cornice, fielded panels in the doors and in the side one sees, feet cut out of the plinth. The right door stands ajar, and it is not empty."""
    r = rng_of(3323)
    p = Piece('cupboard', ao_reach=0.6)
    W, D, Ht, y0 = 1.42, 0.54, 2.02, 0.13
    foot = lambda w: [(-w / 2, 0), (-w / 2 + 0.13, 0), (-w / 2 + 0.155, 0.045), (-w / 2 + 0.23, 0.075), (w / 2 - 0.23, 0.075), (w / 2 - 0.155, 0.045), (w / 2 - 0.13, 0), (w / 2, 0), (w / 2, y0), (-w / 2, y0)]
    p.add(slab_cut(foot(W + 0.05), 0, 0.03, 'wood', bevel=0.006, back=False, tint=0.45, soot=0.25).fixed(), m=xf((0, 0, D / 2 - 0.005)))
    p.add(slab_cut(foot(D + 0.02), 0, 0.03, 'wood', bevel=0.006, back=False, tint=0.45, soot=0.25).fixed(), m=xf((-W / 2 + 0.005, 0, 0.01), ry=-90))
    p.add(moulding(-W / 2, W / 2, -D / 2, D / 2, [(0.026, y0), (0.026, y0 + 0.010), (0.014, y0 + 0.030), (0.002, y0 + 0.036)], (True, False), lid=False, tint=0.7))
    p.add(panelled(D, Ht - y0, r, (0.46, 0.54), tint=0.5, soot=0.16), m=xf((-W / 2, y0, 0), ry=-90))
    p.add(orient(quad((W / 2, 0, -D / 2), (W / 2, 0, D / 2), (W / 2, Ht, D / 2), (W / 2, Ht, -D / 2), 'wood', soot=0.4, uvrot=90), (1, 0, 0)))
    p.add(orient(quad((-W / 2, y0, -D / 2), (W / 2, y0, -D / 2), (W / 2, Ht, -D / 2), (-W / 2, Ht, -D / 2), 'wood', soot=0.5), (0, 0, -1)))
    # inside
    for i in range(4):
        x0, x1 = -0.04 + 0.185 * i, -0.04 + 0.185 * (i + 1)
        p.add(orient(quad((x0, y0, -D / 2 + 0.03), (x1 - 0.004, y0, -D / 2 + 0.03), (x1 - 0.004, Ht, -D / 2 + 0.03), (x0, Ht, -D / 2 + 0.03), 'wood', uvrot=90, uvoff=(0.23 * i, 0.37 * i), soot=0.5, tint=(0.4 * i) % 1), (0, 0, 1)))
    p.add(orient(quad((W / 2 - 0.02, y0, -D / 2), (W / 2 - 0.02, y0, D / 2), (W / 2 - 0.02, Ht, D / 2), (W / 2 - 0.02, Ht, -D / 2), 'wood', soot=0.45, uvrot=90), (-1, 0, 0)))
    ys = (y0 + 0.02, 0.62, 1.08, 1.54)
    for y in ys:
        p.add(wood(0.74, 0.026, D - 0.07, r, bevel=0.005, drop=('+x', '-x', '-z'), soot=0.25, tint=0.8), m=xf((0.35, y, -0.015)))
        p.add(sheet(lambda a, t, y=y: (-0.01 + 0.70 * a, y + 0.014 - 0.045 * t - 0.020 * t * abs(math.sin(a * PI * 7)), 0.224), 14, 1, (0, 0, 1), half=1, dye=LINEN, tint=1.0, soot=0.05))                    # an edging of paper, cut in scallops
    stack(p, r, 0.17, 1.553, 0.0, 0.30, 0.34, ((LINEN, 1), (LINEN, 1), (INDIGO, 0)))
    stack(p, r, 0.52, 1.553, 0.0, 0.28, 0.34, ((MUSTARD, 1), (LINEN, 1)))
    stack(p, r, 0.20, 1.093, 0.0, 0.32, 0.34, ((MADDER, 0), (LINEN, 1), (GREEN, 0), (LINEN, 1)))
    for x, h, q, dye in ((0.47, 0.19, 0.058, GREEN), (0.60, 0.15, 0.050, MADDER)):
        p.add(lathe([(q * 0.7, 0), (q, h * 0.35), (q * 0.95, h * 0.62), (q * 0.55, h * 0.80), (q * 0.62, h * 0.92), (q * 0.50, h), (0, h * 0.96)], 10, dye=dye, tint=0.8, angle=60, **CHINA), m=xf((x, 1.093, 0.05)))
    p.add(wood(0.34, 0.17, 0.26, r, bevel=0.010, drop=('-y',), tint=0.9), m=xf((0.22, 0.72, 0.02), ry=6))
    p.add(slab_cut([(-0.02, -0.03), (0.02, -0.03), (0.02, 0.03), (-0.02, 0.03)], 0, 0.006, bevel=0, back=False, **BRASS), m=xf((0.22, 0.75, 0.02), ry=6) @ xf((0, 0, 0.13)))
    stack(p, r, 0.53, 0.633, 0.0, 0.26, 0.32, ((PLUM, 0), (LINEN, 1), (INDIGO, 0)))
    p.add(cloth((0.40, 0.20, 0.30), r, bevel=0.06, segments=2, dye=GREEN, jitter=0.1, soot=0.06), m=xf((0.30, 0.27, 0.0), ry=5))
    # the doors
    w, h, z = W / 2 - 0.012, Ht - y0 - 0.03, D / 2 + 0.028
    for sg, turn in ((1, 0), (-1, 58)):
        m = xf((-sg * (W / 2 - 0.006), y0 + 0.035, z), ry=turn)
        p.add(panelled(w, h, r, (0.44, 0.56), tint=0.65, soot=0.06, back=sg < 0), m=m @ xf((sg * w / 2, 0, 0)))
        for y in (0.20, h - 0.20):
            hinge(p, m @ xf((sg * 0.002, 0, 0.0)), y, sg)
        p.add(knob(0, 0, 0, 1.25), m=m @ xf((sg * (w - 0.042), h * 0.49, 0.0)))
    k = xf((-0.036, y0 + 0.035 + h * 0.43, z))                          # a keyhole, with the key in it and a rag on that
    p.add(slab_cut([(0.014 * math.sin(-t), 0.026 * math.cos(t)) for t in np.arange(8) * PI / 4], 0, 0.003, bevel=0, back=False, **BRASS), m=k)
    p.add(tube([(0, 0, 0), (0, 0, 0.030)], 0.004, 4, **BRASS), tube([(0.014 * math.sin(t), 0.012 * math.cos(t), 0.042) for t in np.arange(6) * PI / 3], 0.0038, 3, closed=True, up=(0, 0, 1), **BRASS), m=k)
    p.add(sheet(lambda a, t: ((a - 0.5) * (0.010 + 0.03 * t), -0.012 - 0.11 * t, 0.042 + 0.006 * math.sin(6 * t)), 1, 4, (0, 0, 1), two=True, dye=MADDER, tint=1.0), m=k)
    # the top of it
    p.add(moulding(-W / 2, W / 2, -D / 2, D / 2, [(0.030, Ht - 0.065), (0.034, Ht - 0.050), (0.034, Ht - 0.020), (0.044, Ht - 0.012), (0.050, Ht + 0.010), (0.080, Ht + 0.040), (0.092, Ht + 0.048), (0.092, Ht + 0.072)], (True, True), lid=False, tint=0.75))
    for i, (z0, z1) in enumerate(((-D / 2, -0.06), (-0.055, 0.145), (0.15, D / 2 + 0.092))):
        p.add(orient(quad((-W / 2 - 0.092, Ht + 0.072, z0), (W / 2 + 0.092, Ht + 0.072, z0), (W / 2 + 0.092, Ht + 0.072, z1), (-W / 2 - 0.092, Ht + 0.072, z1), 'wood', uvoff=(0.31 * i, 0.43 * i), tint=0.3 + 0.3 * i, soot=0.28), (0, 1, 0)))
    y = Ht + 0.074                                                       # and what nobody has asked for yet: a rolled blanket, a hatbox, a jug
    for i, (yy, zz, dye) in enumerate(((0.075, 0.075, GREEN), (0.075, -0.085, PLUM), (0.205, -0.005, INDIGO))):
        m = xf((-0.36, y + yy, zz), ry=2 * i - 2)
        p.add(tube([(-0.27, 0, 0), (0.0, 0.004, 0), (0.27, 0, 0)], 0.077, 9, 'cloth_bone', dye=dye, tint=0.8, soot=0.08, wear=0, caps=False, angle=80), m=m)
        for s in (-1, 1):
            p.add(lathe([(0.077, 0), (0.060, 0.006), (0.052, 0.000), (0.036, 0.007), (0.028, 0.001), (0, 0.006)], 9, 'cloth_bone', dye=dye, tint=0.6, wear=0, angle=30, soot=lambda v: 0.10 + 0.5 * (v[:, 1] < 0.003)), m=m @ xf((s * 0.27, 0, 0), rz=-90 * s))
            p.add(tube([(s * 0.15, 0.080 * math.sin(t), 0.080 * math.cos(t)) for t in np.arange(8) * PI / 4], 0.008, 3, 'wood', closed=True, up=(1, 0, 0), soot=0.45, tint=0.3), m=m)
    p.add(lathe([(0.150, 0), (0.152, 0.13), (0.160, 0.13), (0.160, 0.175), (0.150, 0.182), (0, 0.186)], 14, 'cloth_bone', half=1, dye=MUSTARD, tint=0.5, wear=0, angle=40, soot=lambda v: 0.12 + 0.35 * (np.abs(v[:, 1] - 0.13) < 0.005)), m=xf((0.22, y, 0.03)))
    p.add(lathe([(0.05, 0), (0.078, 0.06), (0.075, 0.12), (0.045, 0.17), (0.056, 0.205), (0.046, 0.205), (0.030, 0.16), (0, 0.15)], 11, dye=INDIGO, tint=0.9, angle=60, **CHINA), m=xf((0.54, y, -0.02)))
    return p


def armchair():
    """Ida's. Faces +z; the seat is at 0.45 and 0.56 wide between the arms. Green wool gone thin, buttoned, piped in mustard; wings against the draught; arms that end in a scroll."""
    r = rng_of(3329)
    p = Piece('armchair', ao_reach=0.45)
    worn = lambda v: np.clip(0.04 + 0.30 * np.clip((0.35 - v[:, 1]) / 0.3, 0, 1), 0, 1)
    wool = dict(layer='cloth_bone', half=0, dye=GREEN, wear=0)
    pipe = dict(layer='cloth_bone', half=0, dye=MUSTARD, wear=0, soot=0.20, tint=0.7, caps=False, angle=80)
    p.add(cloth((0.60, 0.20, 0.60), r, bevel=0.04, tint=0.4, drop=('-y',), dye=GREEN, soot=worn), m=xf((0, 0.31, 0.03)))
    p.add(tube([(-0.30, 0.225, 0.30), (-0.30, 0.225, 0.337), (0.30, 0.225, 0.337), (0.30, 0.225, 0.30)], 0.009, 4, **pipe))
    n = 6                                                                 # the cushion has a hollow in it, by now
    v = [(-0.275 + 0.55 * i / n, 0.462 - 0.040 * (math.sin(PI * i / n) * math.sin(PI * j / n)) ** 0.8 - (0.035 if i in (0, n) or j in (0, n) else 0), -0.20 + 0.53 * j / n) for j in range(n + 1) for i in range(n + 1)]
    f = [q for j in range(n) for i in range(n) for q in ((j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1), (j * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1))]
    p.add(orient(Part(v, f, 'cloth_bone', half=0, dye=MUSTARD, soot=0.10, tint=0.8, wear=0, angle=80), (0, 1, 0)))
    p.add(cloth((0.56, 0.075, 0.55), r, bevel=0.030, soot=0.14, tint=0.7, dye=MUSTARD, drop=('-y', '+y')), m=xf((0, 0.392, 0.065)))
    # the back: a pad that swells between buttons, under a crest that rises in the middle
    m = xf((0, 0.79, -0.30), rx=-9)
    nx, ny = 8, 8
    crest = lambda x: 0.055 * math.cos(min(1, abs(x) / 0.30) * PI / 2) ** 1.5

    def pad(i, j):
        x, y = -0.27 + 0.54 * i / nx, -0.36 + 0.74 * j / ny
        dent = 1.0 if (i + j) % 2 == 0 and 0 < i < nx and 0 < j < ny else 0.0
        return (x, y + crest(x) * max(0, y) / 0.38, 0.112 - 0.036 * dent - 0.055 * (i in (0, nx) or j in (0, ny)))
    v = [pad(i, j) for j in range(ny + 1) for i in range(nx + 1)]
    f = []
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i
            f += [(a, b, c), (a, c, d)] if (i + j) % 2 == 0 else [(a, b, d), (b, c, d)]
            if (i + j) % 2 == 0 and i and j > ny // 2:
                x, y, z = pad(i, j)
                p.add(lathe([(0.012, 0), (0.009, 0.005), (0, 0.007)], 6, 'cloth_bone', dye=MUSTARD, tint=0.8, wear=0, angle=70), m=m @ xf((x, y, z), rx=90))
    p.add(orient(Part(v, f, tint=0.6, angle=75, soot=lambda q: 0.05 + 6.0 * np.clip(0.098 - q[:, 2], 0, 0.05), **wool), (0, 0, 1)), m=m)
    out = [(-0.31, -0.40), (0.31, -0.40)] + [(x, 0.385 + crest(x)) for x in (0.31, 0.20, 0.10, 0, -0.10, -0.20, -0.31)]
    p.add(slab_cut(out, -0.085, 0.045, bevel=0.030, angle=70, tint=0.35, soot=worn, **wool), m=m)
    top = [(x, 0.372 + crest(x) + 0.012, 0.042) for x in (-0.315, -0.22, -0.11, 0, 0.11, 0.22, 0.315)]
    p.add(tube(top, [0.036, 0.050, 0.054, 0.056, 0.054, 0.050, 0.036], 8, tint=0.75, soot=0.05, angle=80, **wool), m=m)
    for s in (-1, 1):
        p.add(cloth((0.10, 0.36, 0.57), r, bevel=0.030, tint=0.4, drop=('-y', '+y'), dye=GREEN, soot=worn), m=xf((s * 0.358, 0.40, 0.015)))
        p.add(tube([(s * 0.360, 0.590, -0.27), (s * 0.368, 0.600, -0.05), (s * 0.374, 0.604, 0.15), (s * 0.376, 0.600, 0.318)], [0.062, 0.072, 0.080, 0.080], 10, tint=0.75, soot=lambda q: 0.04 + 0.0 * q[:, 0], angle=70, caps=False, **wool))
        q = xf((s * 0.376, 0.600, 0.318), rx=90)                        # the scroll: pleats run into a button
        p.add(lathe([(0.080, -0.004), (0.077, 0.008), (0.050, 0.013), (0.016, 0.006), (0, 0.006)], 12, tint=0.7, angle=70, wobble=None, soot=lambda v: 0.10 + 0.45 * (np.abs(np.sin(np.arctan2(v[:, 0], v[:, 2]) * 6)) < 0.3) * (np.hypot(v[:, 0], v[:, 2]) < 0.07), **wool), m=q)
        p.add(lathe([(0.017, 0.006), (0.014, 0.014), (0, 0.017)], 8, 'cloth_bone', dye=MUSTARD, tint=0.8, wear=0, angle=70), m=q)
        p.add(tube([(s * 0.376 + 0.079 * math.sin(t), 0.600 + 0.079 * math.cos(t), 0.324) for t in np.arange(12) * PI / 6], 0.007, 4, closed=True, up=(0, 0, 1), **{k: v for k, v in pipe.items() if k != 'caps'}))
        # a wing: straight behind, round before, lower towards the arm
        w = [(-0.13, 0.0), (0.10, 0.0), (0.165, 0.06), (0.150, 0.15), (0.130, 0.24), (0.165, 0.36), (0.170, 0.46), (0.120, 0.55), (0.03, 0.585), (-0.13, 0.575)]
        mw = xf((s * 0.322, 0.625, -0.235), ry=s * 97 - 0, rx=0) if s > 0 else xf((s * 0.322, 0.625, -0.235), ry=-97)
        out = [(-x * s, y) for x, y in w]
        out = out if s < 0 else out[::-1]
        p.add(slab_cut(out, -0.038, 0.038, bevel=0.026, angle=75, tint=0.55, soot=lambda v: 0.05 + 0.10 * (v[:, 1] < 0.7), **wool), m=mw)
        p.add(tube([(-x * s, y, 0.0) for x, y in w[2:9]], 0.0085, 4, **pipe), m=mw @ xf(s=1.012))
        p.add(turned([(0.012, 0.024), (0.026, 0.034), (0.034, 0.075), (0.022, 0.100), (0.036, 0.112), (0.036, 0.124), (0.026, 0.135), (0.030, 0.22)], 8, r, tint=0.3), m=xf((s * 0.31, 0, 0.275)))
        p.add(lathe([(0.017, 0), (0.017, 0.022)], 7, **BRASS), m=xf((s * 0.31 - 0.011, 0.017, 0.275), rz=90))                                        # on castors, before
        p.add(tube([(s * 0.33, 0, -0.29), (s * 0.31, 0.12, -0.24), (s * 0.31, 0.22, -0.24)], [0.020, 0.028, 0.030], 5, 'wood', tint=0.3, soot=0.2, uvrot=90))
    # a square of linen where heads go, its edge cut in points
    p.add(sheet(lambda a, t: (-0.135 + 0.27 * a, 0.372 + crest(-0.135 + 0.27 * a) + 0.014 + 0.058 * math.cos(min(t, 0.75) * 2.7) - (0.30 * (t - 0.62) if t > 0.62 else 0) - (0.022 * abs(math.sin(a * PI * 5)) if t > 0.99 else 0), 0.042 + 0.060 * math.sin(min(t, 0.75) * 2.7) + 0.02 * max(0, t - 0.62)), 10, 5, (0, 0.6, 1), half=1, dye=LINEN, tint=1.0, soot=0.0, uvscale=0.4), m=m)

    # the shawl over the back and down one side, knitted, fringed by being old
    def fn(s, t):
        u = t * 1.9 - 0.55
        x = 0.10 + 0.20 * s + 0.03 * math.sin(7 * s + 2 * t)
        w = 0.010 * math.sin(s * 14 + t * 4)
        e = crest(x)
        if u < 0:
            return (x, 1.232 + e + u * 0.95 + w * 0.5, -0.490 - 0.08 * u + w + 0.07 * max(0, 1 + u * 5))
        k = min(1, u / 0.22)
        return (x + 0.03 * u, 1.252 + e - 0.02 * k - max(0, u - 0.22) * 0.55 + w * 0.4, -0.45 + 0.235 * k + 0.08 * max(0, u - 0.22) + w)
    for q in sheet(fn, 5, 8, (0, 0.6, 0.6), half=1, soot=lambda v: 0.10 + 0.28 * (np.sin(v[:, 1] * 38) > 0), dye=MADDER, tint=0.9):
        p.add(q, Part(q.v, q.f[:, ::-1], q.layer, uv=q.uv[:, ::-1], angle=80, wear=0, soot=0.4, dye=MADDER, tint=0.6))
    return p


def firewood():
    """Split, not sawn: halves and quarters with the bark on, a few whole, pale where the axe went. Between four stakes on two rails. Its top is level: the cat likes it there."""
    r = rng_of(3331)
    p = Piece('firewood', ao_reach=0.22)
    kinds = {
        'half': [(-1, 0), (-0.86, 0.52), (-0.42, 0.90), (0.10, 0.98), (0.60, 0.78), (0.94, 0.36), (1, 0)],
        'quarter': [(0, -0.05), (1.25, 0.0), (1.16, 0.50), (0.88, 0.90), (0.48, 1.16), (0.0, 1.25)],
        'round': [(math.cos(t) * (1 + 0.06 * math.sin(3 * t)), math.sin(t)) for t in np.arange(8) * PI / 4]}
    rows = (('round', 'half', 'half', 'quarter', 'round', 'half', 'quarter'), ('half', 'quarter', 'round', 'half', 'quarter', 'half'), ('quarter', 'half', 'half', 'round', 'quarter', 'half', 'half'), ('half', 'round', 'half', 'quarter', 'half', 'half'), ('quarter', 'half', 'quarter', 'half', 'quarter'))
    y = 0.075
    for j, row in enumerate(rows):
        n = len(row)
        for i, kind in enumerate(row):
            s = r.uniform(0.060, 0.072) * (0.92 if kind == 'round' else 1.0)
            x = (i - (n - 1) / 2) * (0.94 / 7) + r.uniform(-0.008, 0.008)
            l = r.uniform(0.40, 0.47)
            turn = r.uniform(0, 360) if kind == 'round' else (r.choice([0, 180]) + r.uniform(-16, 16) if kind == 'half' else r.uniform(0, 360))
            sec = A(kinds[kind]) * s * r.uniform(0.94, 1.06, (len(kinds[kind]), 1))
            c = sec.mean(0)
            sec = sec - c
            k, o = len(sec), r.random(2)
            bark = [q for q in range(k) if kind == 'round' or (kind == 'half' and q < k - 1) or (kind == 'quarter' and 0 < q < k - 1)]
            m = xf((x, y + 0.0 * i, r.uniform(-0.015, 0.02)), ry=r.uniform(-2, 2), rz=turn)
            for faces, kw in ((bark, dict(tint=r.uniform(0.0, 0.5), soot=0.34, wear=0.2, angle=60)), ([q for q in range(k) if q not in bark], dict(tint=1.0, soot=0.0, wear=0.0, angle=30))):
                v, f, uv = [], [], []
                for q in faces:
                    a, b = sec[q], sec[(q + 1) % k]
                    b0 = len(v)
                    v += [(*a, -l / 2), (*b, -l / 2), (*b, l / 2), (*a, l / 2)]
                    uv += [(o[0] - l / 4, o[1] + q * 0.03), (o[0] - l / 4, o[1] + q * 0.03 + 0.03), (o[0] + l / 4, o[1] + q * 0.03 + 0.03), (o[0] + l / 4, o[1] + q * 0.03)]
                    f += [(b0, b0 + 1, b0 + 2), (b0, b0 + 2, b0 + 3)]
                if f:
                    w = Part(v, f, 'wood', uv=A(uv)[A(f)], **kw)
                    if faces is not bark:
                        w.pale = 0.9                                      # new wood
                    p.add(w, m=m)
            for z, d in ((l / 2, 1),):                                     # the end one sees: rings, dark under the bark
                mid = sec * 0.55
                v = [(0, 0, z)] + [(*q, z) for q in mid] + [(*q, z - 0.002) for q in sec]
                f = [(0, 1 + q, 1 + (q + 1) % k) for q in range(k)] + [w for q in range(k) for w in ((1 + q, 1 + k + q, 1 + k + (q + 1) % k), (1 + q, 1 + k + (q + 1) % k, 1 + (q + 1) % k))]
                p.add(orient(Part(v, f, 'cloth_bone', half=1, dye=MUSTARD if (i + j) % 3 == 0 else LINEN, tint=r.random(), wear=0, angle=60, soot=lambda q, k=k: np.concatenate([[0.55], np.full(k, 0.18), np.full(k, 0.62)])), (0, 0, d)), m=m)
        y += 0.107 if j else 0.105
    for z in (-0.13, 0.13):
        p.add(wood(1.00, 0.030, 0.045, r, bevel=0.005, drop=('-y',), tint=0.5), m=xf((0, 0.015, z)))
        for s in (-1, 1):
            p.add(turned([(0.020, 0), (0.024, 0.03), (0.022, 0.56), (0.028, 0.585), (0.020, 0.610), (0, 0.620)], 7, r, tint=0.6), m=xf((s * 0.495, 0, z), rz=-s * 2))
    p.add(tube([(-0.505, 0.50, 0.13), (-0.515, 0.49, 0.0), (-0.505, 0.50, -0.13)], 0.010, 4, 'cloth_bone', dye=MUSTARD, soot=0.3, wear=0, caps=False))
    return p


def pot(p, m, s, metal, sides=14, belly=1.0):
    """A kettle: a flat foot, a belly with a seam, a lid with a knob, a swan's neck and a bail with a wooden grip."""
    k = dict(metal)
    so = k.pop('soot', lambda v: np.clip(0.75 - v[:, 1] * 9, 0, 0.75))
    p.add(lathe([(0.112, 0.0), (0.146, 0.012), (0.156, 0.045), (0.152 * belly, 0.085), (0.128, 0.130), (0.088, 0.158), (0.076, 0.162), (0.076, 0.170), (0.081, 0.172), (0.079, 0.179), (0.045, 0.192), (0.012, 0.197)], sides, angle=48, soot=so, **k), m=m)
    p.add(lathe([(0.009, 0.196), (0.007, 0.206), (0.016, 0.214), (0.015, 0.224), (0, 0.230)], 8, angle=50, **k), m=m)
    p.add(tube([(0.130, 0.045, 0), (0.185, 0.062, 0), (0.212, 0.105, 0), (0.222, 0.150, 0), (0.250, 0.172, 0)], [0.034, 0.028, 0.020, 0.015, 0.013], 8, caps=False, soot=0.04, **k), m=m)
    for sg in (-1, 1):
        p.add(lathe([(0.013, 0), (0.010, 0.006), (0, 0.008)], 6, **k), m=m @ xf((sg * 0.106, 0.146, 0), rz=-sg * 55))
        p.add(tube([(sg * 0.108, 0.150, 0), (sg * 0.128, 0.205, 0), (sg * 0.105, 0.262, 0), (sg * 0.056, 0.288, 0)], 0.0062, 5, 'iron', caps=False, tint=0.5, wear=1.0), m=m)
    p.add(turned([(0.009, -0.060), (0.015, -0.050), (0.0165, 0.0), (0.015, 0.050), (0.009, 0.060)], 8, None, tint=0.35, soot=0.2), m=m @ xf((0, 0.289, 0), rz=90))


def kettle():
    """Black iron, and older than the house."""
    p = Piece('kettle', ao_reach=0.15)
    pot(p, xf(s=1.05), 1.05, dict(layer='iron', tint=0.8, wear=0.9))
    return p


def house_kettle():
    """Copper, beaten, on a trivet, with a lid that fits."""
    p = Piece('house_kettle', ao_reach=0.15)
    R = 0.150
    p.add(tube([(R * math.sin(t), 0.105, R * math.cos(t)) for t in np.arange(14) * PI / 7], 0.009, 5, 'iron', closed=True, up=(0, 1, 0), tint=0.4, wear=1.0))
    for i in range(3):
        a = i * 2 * PI / 3 + 0.5
        s, c = math.sin(a), math.cos(a)
        p.add(tube([(0.200 * s, 0.004, 0.200 * c), (0.176 * s, 0.012, 0.176 * c), (0.158 * s, 0.060, 0.158 * c), (0.150 * s, 0.108, 0.150 * c), (0.02 * s, 0.108, 0.02 * c)], [0.013, 0.010, 0.010, 0.009, 0.008], 5, 'iron', tint=0.4, wear=1.0))
    pot(p, xf((0, 0.114, 0), s=1.24), 1.24, dict(layer='iron', dye=MUSTARD, tint=1.0, wear=1.0, emit=0.012, soot=lambda v: np.clip(0.70 - (v[:, 1] - 0.114) * 9, 0, 0.7)), 16, 1.02)
    return p


def stool():
    """Three legs, a dished seat, a hand's hold cut in it."""
    r = rng_of(3343)
    p = Piece('stool', ao_reach=0.35)
    q = lathe([(0.150, 0.400), (0.176, 0.408), (0.183, 0.424), (0.178, 0.440), (0.160, 0.449), (0.100, 0.441), (0.0, 0.437)], 16, 'wood', angle=44, tint=0.7, soot=lambda v: 0.06 + 0.25 * (v[:, 1] < 0.425) + 0.22 * np.exp(-((np.hypot(v[:, 0], v[:, 2]) - 0.165) / 0.02) ** 2))
    q.pale = 0.10
    p.add(q)
    p.add(orient(Part([(x * 1.0, 0.4418, z) for x, z in ((-0.040, -0.011), (0.040, -0.011), (0.050, 0), (0.040, 0.011), (-0.040, 0.011), (-0.050, 0))], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)], 'wood', soot=1.0, tint=0, wear=0), (0, 1, 0)))
    for i in range(3):
        a = i * 2 * PI / 3 + 0.3
        s, c = math.sin(a), math.cos(a)
        m = xf((0.205 * s, 0, 0.205 * c), ry=math.degrees(a)) @ xf(rx=-14.5)
        p.add(turned([(0.015, 0), (0.021, 0.02), (0.018, 0.08), (0.027, 0.20), (0.019, 0.255), (0.028, 0.27), (0.019, 0.285), (0.025, 0.36), (0.022, 0.415)], 7, r, tint=0.35), m=m)
        b = a + 2 * PI / 3
        p.add(tube([(0.166 * s, 0.150 + 0.012 * i, 0.166 * c), (0.083 * (s + math.sin(b)), 0.152 + 0.012 * i, 0.083 * (c + math.cos(b))), (0.166 * math.sin(b), 0.150 + 0.012 * i, 0.166 * math.cos(b))], [0.009, 0.014, 0.009], 5, 'wood', caps=False, tint=0.6))
    return p


def notice_board():
    """By the door, on the wall: z = 0 is its face. Old boards in a moulded frame under a little gable, and what people have pinned there one over the other."""
    r = rng_of(3347)
    p = Piece('notice_board', wall=True, ground=False, ao_reach=0.22)
    y0, w, h = 1.06, 0.88, 0.80
    for i in range(5):
        x0, x1 = -0.41 + 0.164 * i, -0.41 + 0.164 * (i + 1) - 0.004
        p.add(panel_stone(rect(x0, y0 + 0.02, x1, y0 + h - 0.02), 0.045 + r.uniform(-0.003, 0.003), 0.030, r, bevel=0.006, chip=0, nick=0, tilt=0, bulge=0, layer='wood', tint=0.25 + 0.5 * r.random(), soot=0.25,
                          uvmap=lambda v, o=r.random(2): np.stack([v[:, 1] / 2 + o[0], v[:, 0] / 2 + o[1]], 1)))
    for s in (-1, 1):                                                     # the frame: a flat, a step and a bead
        for a, b, c, d in ((0.060, 0.050, 0.8, 0.0), (0.022, 0.070, 1.0, -0.018)):
            p.add(wood(h + 0.06, a, b, r, bevel=0.007, drop=('+x', '-x', '-z'), tint=c), m=xf((s * (w / 2 + d), y0 + h / 2, b / 2), rz=90))
            p.add(wood(w + 0.06 + 2 * d, a, b + 0.002, r, bevel=0.007, drop=('-z',), tint=c), m=xf((0, y0 + h / 2 + s * (h / 2 + d), b / 2)))
        p.add(lathe([(0.017, 0), (0.014, 0.006), (0, 0.010)], 7, **BRASS), m=xf((s * w / 2, y0 + 0.0, 0.052), rx=90))
        p.add(lathe([(0.017, 0), (0.014, 0.006), (0, 0.010)], 7, **BRASS), m=xf((s * w / 2, y0 + h, 0.052), rx=90))
        q = xf((s * 0.262, y0 + h + 0.100, 0.0), rz=-s * 15)               # two boards against the rain that never comes in
        p.add(plank(0.60, 0.030, 0.125, r, n=2, m=1, rnd=0.009, tint=0.8, under=True), m=q @ xf((0, 0, 0.0625)))
    p.add(orient(Part([(-0.45, y0 + h + 0.03, 0.055), (0.45, y0 + h + 0.03, 0.055), (0, y0 + h + 0.145, 0.055)], [(0, 1, 2)], 'wood', tint=0.4, soot=0.15), (0, 0, 1)))
    p.add(flat(disc(0, y0 + h + 0.078, 0.026, 8), 0.057, MUSTARD, True, emit=0.03))

    def paper(x, y, sw, sh, turn, curl, ph, dye, z, kind, pin):
        def leaf(s, t):
            c = 0.018 * max(0, abs(2 * s - 1) - 0.55) * (t > 0.7) * 4
            return ((s - 0.5) * sw * (1 - 0.05 * t * t), -sh * t, 0.004 + curl * t * t + 0.008 * math.sin(s * 5 + ph) * t + c * t)
        m = xf((x, y, z), rz=turn)
        nu, nv = (4, 6) if sh > 0.3 else (2, 3)
        q = sheet(leaf, nu, nv, (0, 0, 1), half=1, dye=dye, tint=1.0, emit=0.03, soot=lambda v: 0.03 + 0.18 * np.exp(-((-v[:, 1] / sh - 0.5) / 0.02) ** 2))
        p.add(q, m=m)
        v, f = [], []

        def stroke(s0, s1, t0, t1):
            o, n = len(v), 2
            for i in range(n + 1):
                for t in (t0, t1):
                    a = leaf(s0 + (s1 - s0) * i / n, t)
                    v.append((a[0], a[1], a[2] + 0.0022))
            for i in range(n):
                f.extend([(o + 2 * i, o + 2 * i + 1, o + 2 * i + 3), (o + 2 * i, o + 2 * i + 3, o + 2 * i + 2)])
        if kind == 'bill':                                                 # a word in tall letters, a cut of something, small print
            for i in range(5):
                stroke(0.16 + 0.145 * i, 0.16 + 0.145 * i + 0.09, 0.09, 0.19)
            stroke(0.30, 0.70, 0.27, 0.50)
            for i in range(5):
                stroke(0.14, 0.86 - 0.22 * ((i * 0.618) % 1), 0.58 + 0.065 * i, 0.60 + 0.065 * i)
        else:
            for i in range(int(sh / 0.036)):
                t = 0.16 + i * 0.036 / sh * 0.92
                if t < 0.9:
                    stroke(0.12, 0.88 - 0.45 * ((i * 0.618 + ph) % 1), t, t + 0.010 / sh)
        p.add(orient(Part(v, f, 'cloth_bone', soot=0.55, dye=CHARCOAL, tint=0.2, wear=0), (0, 0, 1)), m=m)
        if pin == 'seal':
            p.add(sheet(lambda a, t: ((a - 0.5) * 0.02 + 0.012, -sh + 0.05 - 0.09 * t, 0.012 + curl), 1, 2, (0, 0, 1), dye=MADDER, tint=0.9), lathe([(0.024, 0), (0.020, 0.006), (0.012, 0.004), (0, 0.004)], 9, 'wax', dye=MADDER, tint=1.0, wear=0, angle=50).moved(xf((0.012, -sh + 0.055, curl + 0.004), rx=90)), m=m)
        p.add(lathe([(0.012, 0), (0.011, 0.006), (0, 0.011)], 7, **(BRASS if pin != 'red' else dict(layer='cloth_bone', dye=MADDER, tint=1.0, wear=0))), m=m @ xf((0.004 * math.sin(ph), -0.016, 0.006), rx=90))
    paper(-0.265, y0 + 0.735, 0.225, 0.380, 4, 0.045, 0.3, LINEN, 0.050, 'bill', 'nail')
    paper(0.010, y0 + 0.755, 0.205, 0.300, -3, 0.030, 1.9, 0, 0.052, 'letter', 'red')
    paper(0.275, y0 + 0.720, 0.215, 0.410, -6, 0.060, 4.0, LINEN, 0.050, 'letter', 'seal')
    paper(-0.105, y0 + 0.410, 0.145, 0.190, -9, 0.030, 2.6, MUSTARD, 0.056, 'letter', 'nail')
    paper(0.080, y0 + 0.330, 0.170, 0.225, 5, 0.040, 5.2, LINEN, 0.050, 'bill', 'red')
    paper(-0.310, y0 + 0.270, 0.130, 0.165, 8, 0.020, 1.1, 0, 0.050, 'letter', 'nail')
    p.add(tube([(0.36, y0 + 0.22, 0.056), (0.355, y0 + 0.12, 0.060), (0.35, y0 + 0.055, 0.062)], 0.0022, 3, 'cloth_bone', half=1, wear=0, caps=False), tube([(0.349, y0 + 0.060, 0.062), (0.343, y0 - 0.030, 0.066)], 0.006, 5, 'cloth_bone', dye=MADDER, wear=0))      # a stub of pencil on a string
    return p


# what is bought -------------------------------------------------------------------------------------------------------

def table_top(p, r, L, W, y, tints=(0.6, 0.85, 0.5, 0.75)):
    """Four boards that have moved a little, held by one across each end."""
    z = -W / 2
    used = lambda x, z: -0.004 * math.exp(-((abs(z) - 0.27) / 0.09) ** 2) * (1 + math.sin(x * 9)) + 0.002 * math.sin(x * 4 + z * 9)
    for i in range(4):
        w = W / 4
        p.add(plank(L - 0.20, 0.044, w - 0.005, r, n=5, m=2, rnd=0.007, top=lambda x, zz, c=z + w / 2: used(x, zz + c) + 0.0015 * (i % 2), ends=False, tint=tints[i], soot=lambda v: np.clip(0.05 + 0.2 * (np.sin(v[:, 0] * 7 + v[:, 2] * 5) > 0.75), 0, 1)), m=xf((0, y - 0.022, z + w / 2)))
        z += w
    for s in (-1, 1):
        p.add(plank(W + 0.012, 0.046, 0.105, r, n=2, m=1, rnd=0.012, tint=0.95), m=xf((s * (L / 2 - 0.0535), y - 0.0225, 0), ry=90))
        for zz in (-0.3, -0.1, 0.1, 0.3):
            p.add(lathe([(0.009, 0), (0, 0.0015)], 6, 'wood', soot=0.7, tint=0), m=xf((s * (L / 2 - 0.05), y + 0.0008, zz * W)))
    p.add(orient(quad((-L / 2 + 0.02, y - 0.046, -W / 2 + 0.01), (L / 2 - 0.02, y - 0.046, -W / 2 + 0.01), (L / 2 - 0.02, y - 0.046, W / 2 - 0.01), (-L / 2 + 0.02, y - 0.046, W / 2 - 0.01), 'wood', soot=0.6), (0, -1, 0)))


def frame_under(p, r, xs, zq, y, R=0.044):
    for x in xs:
        for s in (-1, 1):
            p.add(leg(y - 0.046, R, r, 8, tint=0.4, soot=lambda v: 0.10 + 0.3 * np.clip((0.12 - v[:, 1]) / 0.12, 0, 1)), m=xf((x, 0, s * zq)))
        p.add(wood(2 * zq - 0.06, 0.085, 0.026, r, bevel=0.005, drop=('+x', '-x', '+y')), m=xf((x, y - 0.090, 0), ry=90))
        p.add(tube([(x, 0.115, -zq), (x, 0.117, 0), (x, 0.115, zq)], [0.015, 0.021, 0.015], 6, 'wood', caps=False, tint=0.6))
    for s in (-1, 1):
        p.add(wood(xs[-1] - xs[0] - 0.06, 0.085, 0.026, r, bevel=0.005, drop=('+x', '-x', '+y')), m=xf(((xs[0] + xs[-1]) / 2, y - 0.090, s * zq)))
    p.add(tube([(xs[0], 0.117, 0), ((xs[0] + xs[-1]) / 2, 0.120, 0), (xs[-1], 0.117, 0)], [0.015, 0.022, 0.015], 6, 'wood', caps=False, tint=0.6))


def runner(p, L, y, dye, line, over=0.18):
    """A strip of wool down the middle and over both ends, with a border woven in and its warp left hanging."""
    half = L / 2 + 0.002
    LL = 2 * (half + over)

    def fn(s, t):
        x = -LL / 2 + LL * t
        w = 0.165 * (2 * s - 1)
        lift = 0.0065 + 0.0025 * math.sin(x * 7 + s * 3)
        if abs(x) < half:
            return (x, y + lift, w + 0.004 * math.sin(x * 6))
        o = abs(x) - half
        return (math.copysign(half + min(0.014, 0.4 * o + 0.004), x), y + 0.004 - o, w + 0.010 * math.sin(s * 9))
    ends = [0, 0.5 * over / LL, over / LL]
    ts = ends + list(np.linspace(over / LL, 1 - over / LL, 11))[1:-1] + [1 - e for e in ends[::-1]]

    def strip(s0, s1, dy, pale, up, **kw):
        return sheet(lambda s, t: tuple(A(fn(s0 + (s1 - s0) * s, float(np.interp(t * (len(ts) - 1), range(len(ts)), ts)))) + A([0, up, 0])), 1, len(ts) - 1, (0, 1, 0), dye=dy, half=pale, angle=60, **kw)
    for s0, s1, dy, pale in ((0, 0.10, dye, 0), (0.10, 0.17, line, 1), (0.17, 0.83, dye, 0), (0.83, 0.90, line, 1), (0.90, 1, dye, 0)):
        p.add(strip(s0, s1, dy, pale, 0.0, tint=0.7, soot=0.05))
    v, f = [], []                                                         # lozenges, one after another
    n = int(L / 0.17)
    for i in range(n):
        x = -L / 2 + 0.09 + (L - 0.18) * i / (n - 1)
        o, k = len(v), 0.040 if i % 2 else 0.028
        t = (x + LL / 2) / LL
        yy = fn(0.5, t)[1] + 0.0025
        v += [(x - k, yy, 0), (x, yy, k * 1.5), (x + k, yy, 0), (x, yy, -k * 1.5)]
        f += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    p.add(orient(Part(v, f, 'cloth_bone', half=1, dye=line, tint=0.8, wear=0, soot=0.05), (0, 1, 0)))
    v, f = [], []
    for s in (-1, 1):
        for i in range(11):
            z = -0.155 + 0.031 * i
            o = len(v)
            x = s * (half + 0.015)
            v += [(x, y + 0.006 - over, z - 0.007), (x, y + 0.006 - over, z + 0.007), (x + s * 0.004, y - 0.050 - over - 0.006 * (i % 2), z)]
            f += [(o, o + 1, o + 2)] if s < 0 else [(o + 1, o, o + 2)]
    p.add(Part(v, f, 'cloth_bone', half=1, dye=line, tint=0.8, wear=0))


def supper(p, r, y, places, x0=0.0):
    """Who sits where: a plate, a mug, a spoon, and what is left on some of the plates."""
    for i, (x, z, dye, mugged) in enumerate(places):
        s = 1 if z > 0 else -1
        dish(p, x, y, z, 1.0, dye)
        spoon(p, x + s * 0.155, y + 0.001, z - s * 0.05, 0 if s > 0 else 180)
        if mugged:
            mug(p, x - s * 0.15, y, z - s * 0.10, 1.12, 40 * i)
        if i % 3 == 0:                                                     # stew
            p.add(lathe([(0.068, 0.0125), (0.040, 0.021), (0, 0.022)], 9, 'wax', dye=MUSTARD, soot=0.80, tint=0.3, wear=0, angle=80, **GOOD_WAX, wobble=lambda a, yy: 1 + 0.07 * np.sin(2 * a + i)), m=xf((x, y, z)))
        elif i % 3 == 1:                                                   # a heel of bread
            p.add(lathe([(0.046, 0.010), (0.050, 0.020), (0.030, 0.045), (0, 0.050)], 8, 'wood', dye=MUSTARD, tint=1.0, wear=0.6, angle=80, squash=(1.0, 0.72)), m=xf((x + 0.01, y, z), ry=40 * i))


def candlestick(p, x, y, z, h=0.16):
    p.add(lathe([(0.052, 0), (0.054, 0.008), (0.020, 0.018), (0.012, 0.030), (0.018, 0.048), (0.011, 0.062), (0.022, 0.078), (0.018, 0.080)], 10, angle=45, **BRASS), lathe([(0.0165, 0.076), (0.0150, 0.076 + h * 0.85), (0.011, 0.076 + h), (0, 0.074 + h)], 7, angle=60, emit=0.16, tint=1.0, **CHINA), m=xf((x, y, z)))
    p.add(tube([(x, y + 0.074 + h, z), (x + 0.003, y + 0.090 + h, z)], 0.002, 3, 'iron', soot=1.0, tint=0))


def bread(p, r, x, y, z, ry, s=1.0, cut=True):
    """On its board, begun, with the knife by it."""
    m = xf((x, y, z), ry=ry)
    p.add(plank(0.42, 0.020, 0.20, r, n=2, m=1, rnd=0.007, tint=0.25), m=m @ xf((0, 0.0105, 0)))
    loaf(p, r, m @ xf((-0.035, 0.020, 0)), s)
    if cut:
        for i in range(2):
            p.add(lathe([(0.052, 0), (0.054, 0.006), (0.050, 0.016), (0, 0.017)], 9, 'cloth_bone', half=1, dye=MUSTARD, tint=1.0, wear=0, angle=40, soot=lambda v: 0.5 * (np.hypot(v[:, 0], v[:, 2]) > 0.049), squash=(1.0, 0.85)), m=m @ xf((0.135 + 0.028 * i, 0.022 + 0.012 * i, 0.012 * i), rz=-14 * i))
    p.add(slab_cut([(0, -0.010), (0.15, -0.007), (0.175, 0.006), (0, 0.010)], 0, 0.0025, 'iron', bevel=0, back=False, tint=1.0, wear=1.0), tube([(-0.09, 0, 0.002), (0, 0, 0.002)], [0.009, 0.007], 5, 'wood', soot=0.4, tint=0.1), m=m @ xf((-0.02, 0.026, 0.085), rx=-90))


def fruit(p, r, x, y, z, n=6):
    """A turned bowl, and apples in it."""
    p.add(turned([(0.055, 0), (0.105, 0.042), (0.122, 0.066), (0.114, 0.068), (0.03, 0.022), (0, 0.022)], 12, r, tint=0.9), m=xf((x, y, z)))
    for i in range(n):
        a = i * 2 * PI / (n - 1)
        d = 0.058 if i < n - 1 else 0.0
        p.add(apple(x + d * math.sin(a), y + (0.068 if i < n - 1 else 0.115), z + d * math.cos(a), 0.041, (MADDER, GREEN, MUSTARD, MADDER, GREEN, MADDER)[i % 6], r, 0))


def jug(p, x, y, z, dye, s=1.0, ry=0):
    m = xf((x, y, z), ry=ry, s=s)
    p.add(lathe([(0.048, 0), (0.056, 0.006), (0.088, 0.065), (0.084, 0.115), (0.050, 0.165), (0.052, 0.200), (0.062, 0.215), (0.044, 0.195), (0, 0.150)], 12, dye=dye, tint=0.8, angle=60, soot=lambda v: 0.05 + 0.5 * (np.hypot(v[:, 0], v[:, 2]) < 0.045) * (v[:, 1] > 0.05), **CHINA), m=m)
    p.add(tube([(0.052, 0.195, 0), (0.105, 0.190, 0), (0.120, 0.130, 0), (0.086, 0.070, 0)], [0.009, 0.011, 0.010, 0.008], 6, caps=False, dye=dye, tint=0.8, angle=80, **CHINA), m=m)


def table_laid():
    """Laid for two. It always is."""
    r = rng_of(3359)
    p = Piece('table_laid', ao_reach=0.45)
    y = 0.75
    table_top(p, r, 1.62, 0.88, y)
    frame_under(p, r, (-0.66, 0.66), 0.33, y)
    runner(p, 1.62, y, INDIGO, LINEN)
    supper(p, r, y, ((-0.50, 0.27, INDIGO, True), (0.52, -0.27, INDIGO, True)))
    bread(p, r, 0.13, y + 0.008, 0.05, 18, 0.95)
    m = xf((-0.24, y + 0.008, -0.05), ry=205)
    pot(p, m, 1.0, dict(layer='iron', tint=0.8, wear=0.9), 12)
    candlestick(p, 0.52, y + 0.008, 0.02)
    return p


def house_table():
    """Two more boards. 2.5 m, laid for six, and nobody has cleared the mugs."""
    r = rng_of(3361)
    p = Piece('house_table', ao_reach=0.45)
    y = 0.75
    table_top(p, r, 2.5, 0.92, y)
    frame_under(p, r, (-1.10, 0, 1.10), 0.34, y)
    runner(p, 2.5, y, MADDER, MUSTARD)
    supper(p, r, y, [(x, z, (INDIGO, MADDER, GREEN)[i % 3], i % 2 == 0) for i, (x, z) in enumerate(((-0.80, 0.29), (0.0, 0.30), (0.80, 0.29), (-0.80, -0.29), (0.0, -0.30), (0.80, -0.29)))])
    bread(p, r, 0.47, y + 0.008, 0.0, 14, 1.0)
    jug(p, -0.02, y + 0.008, 0.02, GREEN, 1.0, 60)
    candlestick(p, -0.24, y + 0.008, 0.0)
    candlestick(p, 0.88, y + 0.008, 0.02, 0.11)
    fruit(p, r, -0.56, y + 0.008, -0.01)
    return p


def house_chair():
    """With a back. Somebody asked for backs: posts off the lathe, three slats bent to a spine, a seat of twisted rush."""
    r = rng_of(3371)
    p = Piece('house_chair', ao_reach=0.35)
    zb = lambda y: -0.185 - 0.075 * max(0, (y - 0.45) / 0.57) ** 1.2
    for s in (-1, 1):
        p.add(turned([(0.014, 0), (0.021, 0.015), (0.018, 0.06), (0.022, 0.16), (0.018, 0.27), (0.024, 0.285), (0.018, 0.30), (0.023, 0.40), (0.026, 0.435), (0.024, 0.475), (0, 0.482)], 8, r, tint=0.45), m=xf((s * 0.185, 0, 0.180)))
        p.add(tube([(s * 0.165, 0, -0.205), (s * 0.168, 0.20, -0.190), (s * 0.170, 0.45, zb(0.45)), (s * 0.174, 0.70, zb(0.70)), (s * 0.180, 1.00, zb(1.0))], [0.016, 0.020, 0.021, 0.018, 0.015], 7, 'wood', uvrot=90, tint=0.45))
        p.add(turned([(0.010, 0), (0.019, 0.010), (0.008, 0.020), (0.018, 0.036), (0.013, 0.052), (0, 0.058)], 8, r, tint=0.6), m=xf((s * 0.180, 0.995, zb(1.0)), rx=-7))
        for y in (0.17, 0.30):
            p.add(tube([(s * 0.180, y, 0.18), (s * 0.176, y, 0), (s * 0.168, y, -0.19)], [0.008, 0.012, 0.008], 5, 'wood', caps=False, tint=0.65))
    for y in (0.21, 0.34):
        p.add(tube([(-0.18, y, 0.18), (0, y, 0.18), (0.18, y, 0.18)], [0.009, 0.014, 0.009], 6, 'wood', caps=False, tint=0.65))
    p.add(tube([(-0.165, 0.24, -0.19), (0.165, 0.24, -0.19)], 0.010, 5, 'wood', caps=False, tint=0.6))
    for k, y in enumerate((0.585, 0.730, 0.875)):                          # slats, hollow for a back, higher in the middle
        q = []
        for d in (0.0, 0.011):
            for i in range(7):
                u = i / 6
                x = -0.170 + 0.340 * u
                bow, rise = -0.030 * math.sin(PI * u), (0.016 + 0.008 * k) * math.sin(PI * u)
                q += [(x, y - 0.034, zb(y) + bow + d), (x, y + 0.036 + rise, zb(y + 0.036) + bow + d)]
        f = []
        for i in range(6):
            a, b = 2 * i, 14 + 2 * i
            f += [(b, b + 2, b + 3), (b, b + 3, b + 1), (a, a + 3, a + 2), (a, a + 1, a + 3), (a + 1, b + 1, b + 3), (a + 1, b + 3, a + 3)]
        p.add(Part(q, f, 'wood', tint=0.7, uvoff=(r.random(), r.random()), angle=40))
    # rush: from every rail towards the middle, strand by strand
    c = [(-0.205, 0.205), (0.205, 0.205), (0.188, -0.200), (-0.188, -0.200)]
    n = 8
    for k in range(4):
        a, b = A(c[k]), A(c[(k + 1) % 4])
        v, f = [], []
        for i in range(n + 1):
            t = i / n * 0.97
            for d, up in ((0.0, 0.0), (0.5, 0.0055)) if i < n else ((0.0, 0.0),):
                q = (t + d / n * 0.97)
                x0, x1 = a * (1 - q), b * (1 - q)
                y = 0.468 + up - 0.012 * q - (0.016 if i == 0 and d == 0 else 0)
                o = len(v)
                v += [(x0[0], y, x0[1]), (x1[0], y, x1[1])]
                if o:
                    f += [(o - 2, o - 1, o + 1), (o - 2, o + 1, o)]
        L = max(abs(b - a))
        p.add(orient(Part(v, f, angle=50, tint=0.7, soot=lambda q, n=n: np.where(np.arange(len(q)) // 2 % 2 == 0, 0.42, 0.04), **STRAW), (0, 1, 0)))
        d = (b - a) / np.linalg.norm(b - a)
        p.add(tube([(*(a * 1.0),)[:1] + (0.452,) + (*(a * 1.0),)[1:], (*(b * 1.0),)[:1] + (0.452,) + (*(b * 1.0),)[1:]], 0.017, 6, caps=False, angle=80, soot=0.18, tint=0.6, **STRAW))
    return p


def house_dresser():
    """Plates stand in three rows; the game puts as many there as there are. Drawers over doors, half a turned column on each corner, a rack with cut sides, and cups on hooks."""
    r = rng_of(3373)
    p = Piece('house_dresser', ao_reach=0.45)
    W, D = 1.36, 0.42
    z = D / 2 - 0.01
    p.add(moulding(-W / 2, W / 2, -D / 2, D / 2 - 0.012, [(0.022, 0), (0.022, 0.085), (0.010, 0.105), (0.0, 0.110)], lid=False, tint=0.3, soot=0.25))
    p.add(panelled(D - 0.012, 0.75, r, (1.0,), tint=0.5, soot=0.14), m=xf((W / 2, 0.11, -0.006), ry=90))
    p.add(orient(quad((-W / 2, 0.1, -D / 2), (-W / 2, 0.1, D / 2 - 0.012), (-W / 2, 0.86, D / 2 - 0.012), (-W / 2, 0.86, -D / 2), 'wood', soot=0.35), (-1, 0, 0)))      # the cupboard stands before it
    p.add(orient(quad((-W / 2, 0.1, z - 0.030), (W / 2, 0.1, z - 0.030), (W / 2, 0.86, z - 0.030), (-W / 2, 0.86, z - 0.030), 'wood', soot=0.75), (0, 0, 1)))
    for x in (-W / 2 + 0.035, 0, W / 2 - 0.035):
        p.add(post(0.76, 0.07, 0.03, r, bevel=0.006, drop=('+x', '-x', '-z'), tint=0.5), m=xf((x, 0.10, z - 0.018)))
        p.add(turned([(0.020, 0), (0.024, 0.02), (0.014, 0.045), (0.022, 0.20), (0.017, 0.30), (0.024, 0.325), (0.017, 0.350), (0.021, 0.42), (0.012, 0.455), (0.024, 0.475), (0.024, 0.495)], 8, r, tint=0.8, start=-90, arc=180), m=xf((x, 0.115, z - 0.004)))
    p.add(wood(W, 0.035, 0.03, r, bevel=0.006, drop=('+x', '-x', '-z'), tint=0.6), m=xf((0, 0.628, z - 0.018)))
    for s in (-1, 1):
        x, w = s * (W / 4), W / 2 - 0.105
        p.add(panelled(w, 0.505, r, (1.0,), stile=0.070, t=0.022, tint=0.65, soot=0.05), m=xf((x, 0.113, z - 0.012)))
        p.add(knob(0, 0, 0, 1.0), m=xf((x - s * (w / 2 - 0.035), 0.40, z - 0.012)))
        for y in (0.20, 0.53):
            hinge(p, xf((x + s * w / 2, 0, z - 0.012)), y, -s, 0.10)
        p.add(plank(w, 0.028, 0.170, r, n=2, m=1, rnd=0.010, tint=0.85 if s > 0 else 0.7), m=xf((x, 0.738, z - 0.012), rx=90))      # a drawer, its lip gone round
        for d in (-0.13, 0.13):
            drop_handle(p, x + d, 0.742, z + 0.003)
    p.add(plank(W + 0.09, 0.044, D + 0.065, r, n=4, m=2, rnd=0.014, top=lambda x, zz: -0.004 * math.exp(-(x / 0.3) ** 2) * (zz > 0), tint=0.85, under=True), m=xf((0, 0.883, 0.012)))
    # the rack
    side = [(-0.10, 0.0), (0.105, 0.0), (0.095, 0.06), (0.045, 0.13), (0.035, 0.20), (0.075, 0.30), (0.098, 0.36), (0.060, 0.46), (0.040, 0.58), (0.075, 0.70), (0.098, 0.76), (0.060, 0.88), (0.055, 1.00), (0.10, 1.12), (0.10, 1.18), (-0.10, 1.18)]
    for s in (-1, 1):
        q = slab_cut(side, -0.017, 0.017, 'wood', bevel=0.005, tint=0.5, uvrot=90, angle=40).fixed()
        p.add(q, m=xf((s * (W / 2 - 0.03), 0.90, -0.10), ry=-90))
    for i in range(6):
        x0, x1 = -W / 2 + 0.03 + (W - 0.06) / 6 * i, -W / 2 + 0.03 + (W - 0.06) / 6 * (i + 1)
        p.add(panel_stone(rect(x0, 0.90, x1, 2.08), -D / 2 + 0.024, -D / 2 + 0.014, r, bevel=0.007, chip=0, nick=0, skip=(0, 2), tilt=0, bulge=0, layer='wood', soot=0.32, tint=0.25 + 0.5 * r.random(), uvmap=lambda v, o=r.random(2): np.stack([v[:, 1] / 2 + o[0], v[:, 0] / 2 + o[1]], 1)))
    for y in SHELVES[1:]:
        p.add(plank(W - 0.09, 0.028, 0.185, r, n=2, m=1, rnd=0.007, ends=False, under=True, tint=0.7), m=xf((0, y - 0.014, -0.105)))
        p.add(tube([(-W / 2 + 0.045, y + 0.038, -0.018), (W / 2 - 0.045, y + 0.038, -0.018)], 0.0075, 5, 'wood', caps=False, tint=0.95))
        for x in (-0.42, 0, 0.42):
            p.add(tube([(x, y - 0.002, -0.018), (x, y + 0.038, -0.018)], 0.006, 4, 'wood', caps=False, tint=0.9))
    for i in range(6):                                                     # cups under the lower shelf
        x = -0.50 + 0.20 * i
        p.add(tube([(x, 1.256, -0.024), (x, 1.236, -0.024), (x, 1.230, -0.010), (x, 1.240, -0.002)], 0.0028, 3, caps=False, **BRASS))
        mug(p, 0, 0, 0, 0.86, 0, (LINEN, INDIGO, LINEN, GREEN, LINEN, MADDER)[i], False, m=xf((x, 1.202, -0.014), ry=-90) @ xf((0, 0, 0), rz=62) @ xf((-0.056, -0.045, 0)))
    p.add(moulding(-W / 2 + 0.012, W / 2 - 0.012, -D / 2, 0.010, [(0.0, 2.055), (0.006, 2.075), (0.010, 2.095), (0.040, 2.130), (0.052, 2.136), (0.052, 2.158)], tint=0.8))
    p.add(slab_cut([(-0.60, 0)] + [(-0.60 + 1.2 * i / 12, -0.035 - 0.022 * abs(math.cos(i * PI / 2))) for i in range(13)] + [(0.60, 0)], 0, 0.014, 'wood', bevel=0.0, back=False, tint=0.7).fixed(), m=xf((0, 2.068, -0.004)))
    jug(p, 0.50, 0.905, 0.115, INDIGO, 0.9, 140)
    stack(p, r, -0.46, 0.905, 0.115, 0.22, 0.17, ((LINEN, 1), (MADDER, 0)))
    p.add(lathe([(0.10, 0), (0.115, 0.006), (0.165, 0.030), (0.160, 0.034), (0.10, 0.014), (0, 0.012)], 14, dye=LINEN, tint=0.9, angle=50, **CHINA), m=xf((0.30, 2.160, -0.09)))
    jug(p, -0.42, 2.160, -0.10, GREEN, 0.9, 200)
    return p


def house_plate():
    """Standing on edge, leaning back. Its foot is the origin."""
    p = Piece('house_plate', ground=False, ao_reach=0.05)
    m = xf(rx=-12) @ xf((0, 0.098, 0)) @ xf(rx=90)
    p.add(lathe([(0.0, 0.0095), (0.052, 0.0095), (0.062, 0.0145), (0.095, 0.0235), (0.098, 0.0215), (0.055, 0.004), (0.0, 0.0035)][::-1], 16, tint=0.95, angle=40, soot=lambda v: 0.04 + 0.22 * (np.abs(np.hypot(v[:, 0], v[:, 2]) - 0.057) < 0.007), **CHINA), m=m)
    p.add(lathe([(0.0925, 0.0238), (0.079, 0.0202)], 16, dye=INDIGO, tint=0.9, angle=60, **CHINA), m=m)
    p.add(orient(Part([(0.026 * (1 if k % 2 == 0 else 0.45) * math.sin(k * PI / 6), 0.0102, 0.026 * (1 if k % 2 == 0 else 0.45) * math.cos(k * PI / 6)) for k in range(12)], [(0, k, k + 1) for k in range(1, 11)], dye=INDIGO, tint=0.8, **CHINA), (0, 1, 0)), m=m)      # a flower in the middle, by hand
    return p


def house_bed():
    """By the low wall. 1.95 m along x, the head at -x: turned posts, a board with a moon painted on it, spindles at the foot; a grey blanket until there is a quilt."""
    r = rng_of(3389)
    p = Piece('house_bed', ao_reach=0.45)
    L, D = 1.95, 0.92
    for sx, h in ((-1, 0.98), (1, 0.64)):
        for sz in (-1, 1):
            p.add(turned([(0.024, 0), (0.038, 0.02), (0.040, 0.05), (0.024, 0.09), (0.036, 0.13), (0.038, 0.40), (0.026, 0.425), (0.040, 0.445), (0.026, 0.465), (0.030, h - 0.14), (0.022, h - 0.10), (0.038, h - 0.085), (0.020, h - 0.065), (0.036, h - 0.030), (0.030, h - 0.002), (0, h + 0.012)], 8, r, tint=0.45), m=xf((sx * L / 2, 0, sz * D / 2)))
    head = [(-0.43, 0.40), (0.43, 0.40), (0.43, 0.74)] + [(0.43 * math.cos(t), 0.74 + 0.03 * (abs(math.cos(t)) < 0.99) + 0.155 * math.sin(t) ** 1.4) for t in np.linspace(0.18, PI - 0.18, 9)] + [(-0.43, 0.74)]
    p.add(slab_cut(head, -0.014, 0.014, 'wood', bevel=0.006, tint=0.65, angle=40).fixed(), m=xf((-L / 2, 0, 0), ry=90))
    z = 0.0155                                                             # painted once, by hand: a moon and a candle and some stars
    paint = []
    a, b = np.radians(np.linspace(60, 300, 7)), np.radians(np.linspace(285, 75, 7))
    for i in range(6):
        paint.append(flat([(0.015 + 0.062 * math.cos(t), 0.765 + 0.062 * math.sin(t)) for t in (a[i], a[i + 1])] + [(0.042 + 0.055 * math.cos(t), 0.765 + 0.053 * math.sin(t)) for t in (b[i + 1], b[i])], z, MUSTARD, True, soot=0.0, emit=0.05))
    for x, y in ((-0.17, 0.80), (-0.25, 0.72), (0.17, 0.80), (0.25, 0.72), (-0.10, 0.69), (0.12, 0.69)):
        paint.append(flat([(x + 0.016 * (1 if k % 2 == 0 else 0.4) * math.sin(-k * PI / 4), y + 0.016 * (1 if k % 2 == 0 else 0.4) * math.cos(k * PI / 4)) for k in range(8)], z, LINEN, True, emit=0.04))
    for s in (-1, 1):
        paint.append(flat([(s * 0.36, 0.62), (s * 0.375, 0.62), (s * 0.385, 0.75), (s * 0.350, 0.75)][::s], z, GREEN, False, soot=0.1))
    p.add(paint, m=xf((-L / 2, 0, 0), ry=90))
    x = L / 2
    p.add(turned([(0.016, -0.42), (0.024, -0.30), (0.017, -0.26), (0.026, -0.10), (0.028, 0.0), (0.026, 0.10), (0.017, 0.26), (0.024, 0.30), (0.016, 0.42)], 8, r, tint=0.7), m=xf((x, 0.565, 0), rx=90))
    for i in range(6):
        p.add(turned([(0.010, 0.36), (0.016, 0.41), (0.010, 0.44), (0.017, 0.48), (0.009, 0.555)], 6, r, tint=0.65), m=xf((x, 0, -0.35 + 0.14 * i)))
    p.add(wood(D - 0.06, 0.14, 0.032, r, bevel=0.006, drop=('+x', '-x'), tint=0.6), m=xf((x, 0.32, 0), ry=90))
    for sz in (-1, 1):
        p.add(wood(L - 0.06, 0.14, 0.032, r, bevel=0.007, drop=('+x', '-x'), tint=0.6), m=xf((0, 0.32, sz * (D / 2 - 0.004))))
    # ticking, striped, and what lies on it
    def bag(s, t):
        a = PI * t
        z = 0.435 * -math.copysign(abs(math.cos(a)) ** 0.35, math.cos(a))
        return (-L / 2 + 0.03 + (L - 0.08) * s, 0.365 + 0.155 * abs(math.sin(a)) ** 0.35 + 0.004 * math.sin(s * 40), z)
    p.add(sheet(bag, 6, 12, (0, 1, 0), half=1, dye=LINEN, tint=0.7, angle=70, soot=lambda v: np.where(np.abs(v[:, 2]) < 0.38, 0.02, 0.06 + 0.34 * (np.sin((v[:, 1] * 1.0 + np.abs(v[:, 2])) * 105) > 0.2))))
    F = Field((-1.0, 0.44, -0.42), (-0.48, 0.80, 0.42), 0.020)
    F.ellipsoid((-0.755, 0.590, 0.0), (0.165, 0.075, 0.300), 0.02)
    for sx in (-1, 1):
        for sz in (-1, 1):
            F.capsule((-0.755 + sx * 0.09, 0.580, sz * 0.21), (-0.755 + sx * 0.150, 0.585, sz * 0.315), 0.050, 0.018, 0.05)
    q = F.mesh(340, 'cloth_bone', half=1, dye=LINEN, tint=1.0, wear=0, soot=lambda v: np.clip(0.06 + 0.28 * np.exp(-((v[:, 1] - 0.578) / 0.010) ** 2) + 0.12 * (np.sin(v[:, 2] * 60 + np.sin(v[:, 0] * 25) * 2) > 0.6) * (np.abs(v[:, 2]) > 0.16), 0, 1))
    p.add(q)

    def blanket(s, t):
        z = (2 * t - 1) * 0.64
        x = -0.47 + 1.41 * s
        e = max(0, abs(z) - 0.415)
        k = min(1, e / 0.04)
        fold = 0.014 * math.sin(x * 15 + 1.3 * math.copysign(1, z)) * min(1, e / 0.14)
        return (x, 0.533 + 0.007 * math.sin(x * 9 + z * 6) * (1 - k) - max(0, e - 0.012) * 1.12, math.copysign(min(abs(z), 0.415 + 0.022 * k) + fold * k, z))
    grey = lambda v: np.clip(0.05 + 0.45 * ((np.abs(v[:, 0] + 0.33) < 0.035) | (np.abs(v[:, 0] - 0.80) < 0.035)), 0, 1)
    p.add(sheet(blanket, 18, 12, (0, 1, 0), dye=CHARCOAL, half=1, tint=0.7, angle=70, soot=grey))
    p.add(sheet(lambda s, t: tuple(A(blanket(0.02 + 0.10 * s, t)) + A([-0.02, 0.012 + 0.010 * math.sin(s * PI), 0.004 * math.copysign(1, t - 0.5)])), 3, 12, (0, 1, 0), dye=LINEN, half=1, tint=1.0, angle=70, soot=0.04))     # the sheet, turned down
    return p


# Tobit's glass ---------------------------------------------------------------------------------------------------------

def ring_on(p, m, stone_of=None, s=1.0):
    p.add(tube([(0.017 * math.cos(t), 0.020 + 0.017 * math.sin(t), 0) for t in np.arange(9) * 2 * PI / 9], 0.0040, 4, closed=True, up=(0, 0, 1), emit=0.05, **BRASS), m=m @ xf(s=s))
    if stone_of is not None:
        p.add(lathe([(0.006, 0.036), (0.011, 0.043), (0, 0.051)], 5, 'wax', **GOOD_WAX, dye=stone_of, tint=1.0, wear=0, emit=0.10, angle=20), m=m @ xf(s=s))


def necklace(p, m, w, l, dye):
    """A chain with a drop, laid out."""
    P = [(w * math.sin(t) * (0.75 + 0.25 * math.cos(t)), 0.004, -l * math.cos(t)) for t in np.linspace(-2.5, 2.5, 13)][::-1]
    P = [(x, y, -z) for x, y, z in P]
    p.add(tube(P, 0.0032, 3, up=(0, 1, 0), emit=0.04, **BRASS), m=m)
    p.add(lathe([(0.012, 0), (0.014, 0.005), (0.008, 0.011), (0, 0.012)], 7, 'wax', **GOOD_WAX, dye=dye, tint=1.0, wear=0, emit=0.08, angle=30), m=m @ xf((0, 0.002, l * 0.99)))


def watch(p, m):
    p.add(lathe([(0.026, 0), (0.028, 0.006), (0.022, 0.010)], 12, angle=35, emit=0.03, **BRASS), lathe([(0.0225, 0.0095), (0, 0.0095)], 12, tint=1.0, emit=0.04, **CHINA), m=m)
    p.add(tube([(0.007 * math.cos(t), 0.004, -0.034 + 0.007 * math.sin(t)) for t in np.arange(6) * PI / 3], 0.0025, 3, closed=True, up=(0, 1, 0), **BRASS), m=m)
    p.add(orient(Part([(-0.001, 0.0102, 0), (0.001, 0.0102, 0), (0, 0.0102, -0.016), (0, 0.0102, 0.001), (0.0115, 0.0102, 0.007), (0, 0.0102, -0.001)], [(0, 1, 2), (3, 4, 5)], 'iron', soot=1.0, tint=0, wear=0), (0, 1, 0)), m=m)


def goblet(p, m, s=1.0):
    p.add(lathe([(0.029, 0), (0.007, 0.012), (0.007, 0.050), (0.031, 0.080), (0.029, 0.105), (0, 0.070)], 7, angle=45, emit=0.03, **BRASS), m=m @ xf(s=s))


def velvet(p, r, w, d, y, step=0.0, dye=PLUM):
    """A tray of it, with a pad across the middle where rings are pushed in."""
    p.add(cloth((w, 0.028, d), r, bevel=0.009, dye=dye, pale=True, drop=('-y',), jitter=0.0, soot=0.30), m=xf((0, y + 0.014, 0)))


def glass(p, w, d, y0, y1, rad=0.0085, posts=True):
    """Brass where the panes meet, a ball on every corner; and all one sees of the glass: the light that slides over it."""
    kw = dict(emit=0.03, **BRASS)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(tube([(sx * w / 2, y0, sz * d / 2), (sx * w / 2, y1, sz * d / 2)], rad, 6, caps=False, **kw))
            p.add(lathe([(0, -rad * 1.9), (rad * 1.6, -rad * 0.9), (rad * 1.6, rad * 0.9), (0, rad * 1.9)], 7, angle=80, **kw), m=xf((sx * w / 2, y1, sz * d / 2)))
    for y in (y0, y1):
        for s in (-1, 1):
            p.add(tube([(-w / 2, y, s * d / 2), (w / 2, y, s * d / 2)], rad, 6, caps=False, **kw), tube([(s * w / 2, y, -d / 2), (s * w / 2, y, d / 2)], rad, 6, caps=False, **kw))
    shine = dict(layer='wax', **GOOD_WAX, dye=LINEN, wear=0, tint=0.6, soot=0.6, emit=0.0)
    H = y1 - y0
    for s in (1, -1):                                                      # on the panes: a light that begins at the frame and thins out as it goes down
        for x, b in ((-0.34, 0.022), (0.24, 0.014)):
            v = [(x * w, y0 + H * 0.45), (x * w + H * 0.22 + b, y1 - rad), (x * w + H * 0.22, y1 - rad)]
            p.add(orient(Part([(q, yy, s * (d / 2 + 0.002)) for q, yy in v], [(0, 1, 2)], **shine), (0, 0, s)))
        v = [(-0.10 * d, y0 + H * 0.5), (0.14 * d + 0.014, y1 - rad), (0.14 * d, y1 - rad)]
        p.add(orient(Part([(s * (w / 2 + 0.002), yy, q) for q, yy in v], [(0, 1, 2)], **shine), (s, 0, 0)))


def top_light(p, w, d, y):
    """The same on a lid of glass."""
    for x, b in ((-0.30, 0.024), (0.20, 0.016)):
        p.add(orient(Part([(x * w, y + 0.002, -d * 0.46), (x * w + b, y + 0.002, -d * 0.46), (x * w + 0.10, y + 0.002, d * 0.25)], [(0, 1, 2)], 'wax', **GOOD_WAX, dye=LINEN, wear=0, tint=0.6, soot=0.6), (0, 1, 0)))


def house_case():
    """Stands on a counter. 0.72 m wide: a moulded tray on four balls, brass, glass, and on plum velvet what Tobit is proudest of."""
    r = rng_of(3391)
    p = Piece('house_case', ao_reach=0.15)
    w, d = 0.70, 0.32
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(lathe([(0.010, 0), (0.017, 0.009), (0.010, 0.018)], 8, angle=70, **BRASS), m=xf((sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02))))
    p.add(moulding(-w / 2, w / 2, -d / 2, d / 2, [(0.016, 0.016), (0.018, 0.026), (0.010, 0.036), (0.012, 0.044), (0.002, 0.054)], lid=False, tint=0.35), orient(quad((-w / 2, 0.016, -d / 2 - 0.002), (w / 2, 0.016, -d / 2 - 0.002), (w / 2, 0.054, -d / 2 - 0.002), (-w / 2, 0.054, -d / 2 - 0.002), 'wood', tint=0.3), (0, 0, -1)))
    velvet(p, r, w - 0.012, d - 0.012, 0.048)
    p.add(tube([(-0.17, 0.082, -0.085), (0.15, 0.082, -0.085)], [0.020, 0.020], 8, 'cloth_bone', dye=PLUM, tint=0.9, wear=0, angle=80, soot=0.02))      # the pad for rings
    for i, dye in enumerate((MADDER, None, INDIGO, GREEN, None, MUSTARD)):
        ring_on(p, xf((-0.145 + 0.054 * i, 0.088, -0.085)), dye, 1.05)
    necklace(p, xf((-0.255, 0.077, -0.020)), 0.052, 0.085, GREEN)
    watch(p, xf((-0.125, 0.077, 0.050), ry=-15))
    watch(p, xf((-0.040, 0.077, 0.062), ry=20))
    for i, (x, z, dye) in enumerate(((0.045, 0.045, MADDER), (0.110, 0.070, INDIGO))):                  # brooches
        p.add(lathe([(0.024, 0), (0.025, 0.004), (0.016, 0.007)], 10, angle=35, emit=0.03, **BRASS), lathe([(0.016, 0.006), (0.011, 0.013), (0, 0.015)], 8, 'wax', **GOOD_WAX, dye=dye, tint=1.0, wear=0, emit=0.08, angle=25), m=xf((x, 0.077, z)))
    necklace(p, xf((0.205, 0.077, 0.020)), 0.040, 0.075, MADDER)
    goblet(p, xf((0.285, 0.076, -0.065)))
    coins(p, r, 0.290, 0.077, 0.075, 4, 0.032, 0.015, 8)
    glass(p, w, d, 0.055, 0.268)
    top_light(p, w, d, 0.270)
    p.add(lathe([(0.012, 0), (0.007, 0.006), (0.014, 0.016), (0, 0.021)], 8, **BRASS), m=xf((0, 0.272, d / 2 - 0.0)))
    return p


def house_case_tall():
    """On its own feet, with a lock. 0.84 x 0.44 m, 1.75 m tall: doors below, three floors of velvet over them, a cornice."""
    r = rng_of(3407)
    p = Piece('house_case_tall', ao_reach=0.35)
    w, d = 0.80, 0.40
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(turned([(0.018, 0), (0.034, 0.02), (0.036, 0.05), (0.020, 0.075), (0.030, 0.10)], 9, r, tint=0.4), m=xf((sx * (w / 2 - 0.035), 0, sz * (d / 2 - 0.035))))
    p.add(moulding(-w / 2, w / 2, -d / 2, d / 2, [(0.016, 0.095), (0.018, 0.115), (0.004, 0.135), (0.0, 0.14)], lid=False, tint=0.4))
    for m, ww in ((xf((0, 0.14, d / 2)), None), (xf((-w / 2, 0.14, 0), ry=-90), d)):
        p.add(panelled(ww or w, 0.36, r, (1.0,), 1 if ww else 2, stile=0.055, t=0.024, tint=0.55, soot=0.08), m=m)
    p.add(orient(quad((w / 2, 0.14, -d / 2), (w / 2, 0.14, d / 2), (w / 2, 0.5, d / 2), (w / 2, 0.5, -d / 2), 'wood', soot=0.3), (1, 0, 0)))              # nobody sees that side: a wall is there
    p.add(moulding(-w / 2, w / 2, -d / 2, d / 2, [(0.0, 0.498), (0.012, 0.506), (0.020, 0.518), (0.020, 0.534), (0.006, 0.544)], tint=0.75))
    for s in (-1, 1):
        p.add(knob(s * 0.055, 0.33, d / 2, 0.9))
    p.add(slab_cut([(-0.012, -0.020), (0.012, -0.020), (0.016, 0.010), (0, 0.024), (-0.016, 0.010)], 0, 0.004, bevel=0, back=False, **BRASS), m=xf((0, 0.41, d / 2)))
    p.add(orient(quad((-w / 2 + 0.01, 0.54, -d / 2 + 0.01), (w / 2 - 0.01, 0.54, -d / 2 + 0.01), (w / 2 - 0.01, 1.60, -d / 2 + 0.01), (-w / 2 + 0.01, 1.60, -d / 2 + 0.01), 'cloth_bone', half=1, dye=PLUM, soot=0.45, wear=0), (0, 0, 1)))
    # each floor is less deep than the one under it, so that one can see down into all three
    for i, (y, dd) in enumerate(((0.546, 0.36), (0.90, 0.30), (1.25, 0.25))):
        zc = -d / 2 + 0.015 + dd / 2
        p.add(cloth((w - 0.03, 0.026, dd), r, bevel=0.007, dye=PLUM, pale=True, jitter=0.0, soot=0.30), m=xf((0, y + 0.013, zc)))
        p.add(tube([(-w / 2 + 0.015, y + 0.013, zc + dd / 2 + 0.003), (w / 2 - 0.015, y + 0.013, zc + dd / 2 + 0.003)], 0.006, 5, caps=False, emit=0.02, **BRASS))
    y = 0.572
    necklace(p, xf((-0.27, y, 0.02)), 0.060, 0.105, MADDER)
    necklace(p, xf((-0.12, y, 0.03)), 0.045, 0.090, INDIGO)
    for i, dye in enumerate((GREEN, None, MADDER)):
        ring_on(p, xf((0.0 + 0.055 * i, y, 0.09)), dye, 1.25)
    watch(p, xf((0.02, y, 0.0), s=1.25))
    watch(p, xf((0.10, y, 0.01), ry=-20, s=1.25))
    goblet(p, xf((0.22, y, -0.03)), 1.4)
    goblet(p, xf((0.31, y, 0.04)), 1.1)
    y = 0.926                                                               # a neck of velvet with something on it, a box that plays, candlesticks
    for x, dye in ((-0.24, GREEN), (0.24, MADDER)):
        p.add(lathe([(0.075, 0), (0.078, 0.012), (0.060, 0.070), (0.036, 0.115), (0.034, 0.165), (0, 0.172)], 10, 'cloth_bone', dye=CHARCOAL, tint=0.6, wear=0, angle=70, squash=(1, 0.6)), m=xf((x, y, -0.08)))
        P = [(0.056 * math.sin(t) * (1 - 0.25 * math.cos(t)), 0.085 + 0.052 * math.cos(t), 0.036 + 0.012 * (1 - math.cos(t))) for t in np.linspace(0.6, 2 * PI - 0.6, 11)]
        p.add(tube([(a, 0.110 + (b - 0.085), c) for a, b, c in P], 0.0036, 3, up=(0, 0, 1), caps=False, emit=0.05, **BRASS), m=xf((x, y, -0.08)))
        p.add(lathe([(0.011, 0), (0.013, 0.004), (0, 0.011)], 7, 'wax', **GOOD_WAX, dye=dye, tint=1.0, wear=0, emit=0.10, angle=25), m=xf((x, y + 0.055, -0.08 + 0.062), rx=70))
    p.add(wood(0.17, 0.075, 0.11, r, bevel=0.006, tint=0.9, drop=('-y',)), m=xf((-0.02, y + 0.038, -0.07), ry=8))
    p.add(slab_cut([(-0.05, 0), (0, -0.026), (0.05, 0), (0, 0.026)], 0, 0.002, bevel=0, back=False, **BRASS), m=xf((-0.02, y + 0.0755, -0.07), ry=8) @ xf(rx=-90))
    y = 1.276
    goblet(p, xf((-0.28, y, -0.08)), 1.7)
    for x in (0.26, 0.33):
        p.add(lathe([(0.032, 0), (0.010, 0.016), (0.013, 0.045), (0.008, 0.060), (0.018, 0.110), (0.0, 0.110)], 7, angle=45, emit=0.03, **BRASS), m=xf((x, y, -0.09)))
    p.add(lathe([(0.0, -0.075), (0.045, -0.060), (0.075, 0), (0.045, 0.060), (0, 0.075)], 10, dye=INDIGO, tint=1.0, angle=80, **CHINA), m=xf((-0.05, y + 0.105, -0.08), rz=23))
    p.add(tube([(-0.05 + 0.088 * math.sin(a), y + 0.105 + 0.088 * math.cos(a), -0.08) for a in np.linspace(0.4, PI + 0.4, 7)], 0.005, 4, up=(0, 0, 1), **BRASS), lathe([(0.046, 0), (0.040, 0.012), (0.010, 0.030)], 8, angle=40, **BRASS).moved(xf((-0.05, y, -0.08))))
    watch(p, xf((0.12, y + 0.045, -0.10), rx=68, s=1.5))
    glass(p, w, d, 0.55, 1.60, 0.011)
    p.add(tube([(0, 0.55, d / 2), (0, 1.60, d / 2)], 0.009, 5, caps=False, emit=0.03, **BRASS))
    p.add(moulding(-w / 2, w / 2, -d / 2, d / 2, [(0.0, 1.592), (0.010, 1.600), (0.012, 1.630), (0.022, 1.638), (0.045, 1.668), (0.052, 1.674), (0.052, 1.696)], lid=False, tint=0.7))
    for i in range(2):
        z0, z1 = (-d / 2, -0.01) if i == 0 else (-0.005, d / 2 + 0.052)
        p.add(orient(quad((-w / 2 - 0.052, 1.696, z0), (w / 2 + 0.052, 1.696, z0), (w / 2 + 0.052, 1.696, z1), (-w / 2 - 0.052, 1.696, z1), 'wood', uvoff=(0.3 * i, 0.4 * i), tint=0.4 + 0.3 * i, soot=0.15), (0, 1, 0)))
    p.add(slab_cut([(-0.20, 0), (0.20, 0), (0.17, 0.030), (0.09, 0.036), (0.05, 0.070), (0, 0.082), (-0.05, 0.070), (-0.09, 0.036), (-0.17, 0.030)], -0.012, 0.012, 'wood', bevel=0.005, tint=0.8).fixed(), m=xf((0, 1.695, d / 2 + 0.030)))
    return p


def house_clock():
    """On the wall. A hood with a pediment, two small columns, a round dial in brass; under it the long case with a window for the pendulum. The hands and the pendulum are pieces of their own, because it goes."""
    r = rng_of(3413)
    p = Piece('house_clock', wall=True, ground=False, ao_reach=0.22)
    y = CLOCK
    p.add(wood(0.43, 0.46, 0.15, r, bevel=0.010, drop=('-z', '-y'), tint=0.4), m=xf((0, y, 0.085)))
    ring = [(0.212 * math.cos(t), 0.212 * math.sin(t)) for t in np.linspace(0, 2 * PI, 17)[:-1]]
    p.add(panel_stone(rect(-0.205, y - 0.222, 0.205, y + 0.222), 0.166, 0.158, r, bevel=0.012, chip=0, nick=0, tilt=0, bulge=0, layer='wood', tint=0.7, soot=0.05))
    p.add(moulding(-0.215, 0.215, 0, 0.16, [(0.0, y + 0.225), (0.010, y + 0.235), (0.012, y + 0.250), (0.034, y + 0.275), (0.040, y + 0.280), (0.040, y + 0.296)], tint=0.8))
    p.add(moulding(-0.215, 0.215, 0, 0.16, [(0.030, y - 0.262), (0.030, y - 0.250), (0.012, y - 0.236), (0.004, y - 0.226)], tint=0.8, lid=False))
    p.add(orient(Part([(-0.245, y - 0.262, 0), (0.245, y - 0.262, 0), (0.245, y - 0.262, 0.19), (-0.245, y - 0.262, 0.19)], [(0, 1, 2), (0, 2, 3)], 'wood', soot=0.5), (0, -1, 0)))
    # a broken pediment: two curls and a ball between them
    curl = [(0.030, 0.0), (0.255, 0.0), (0.255, 0.030), (0.170, 0.050), (0.110, 0.090), (0.075, 0.130), (0.035, 0.138), (0.022, 0.110), (0.045, 0.092), (0.030, 0.060)]
    for s in (-1, 1):
        q = [(s * x, yy) for x, yy in curl]
        p.add(slab_cut(q if s > 0 else q[::-1], 0, 0.030, 'wood', bevel=0.006, tint=0.65, back=True).fixed(), m=xf((0, y + 0.294, 0.140)))
        p.add(lathe([(0.017, 0), (0.014, 0.006), (0, 0.009)], 8, **BRASS), m=xf((s * 0.042, y + 0.294 + 0.112, 0.170), rx=90))
        p.add(turned([(0.018, -0.215), (0.020, -0.205), (0.012, -0.190), (0.015, -0.06), (0.013, 0.05), (0.011, 0.185), (0.019, 0.200), (0.019, 0.215)], 8, r, tint=0.85), m=xf((s * 0.226, y, 0.158)))
        for yy in (-0.205, 0.205):
            p.add(lathe([(0.021, -0.007), (0.021, 0.007)], 8, **BRASS), m=xf((s * 0.226, y + yy, 0.158)))
        p.add(wood(0.60, 0.040, 0.115, r, bevel=0.007, drop=('+x', '-x', '-z'), tint=0.6), m=xf((s * 0.130, y - 0.545, 0.0575), rz=90))
    p.add(turned([(0.015, 0), (0.022, 0.010), (0.010, 0.022), (0.024, 0.046), (0.014, 0.068), (0.004, 0.100), (0, 0.104)], 9, None, layer='iron', dye=MUSTARD, tint=1.0, wear=1.0), m=xf((0, y + 0.296, 0.150)))
    p.add(orient(quad((-0.12, y - 0.84, 0.02), (0.12, y - 0.84, 0.02), (0.12, y - 0.24, 0.02), (-0.12, y - 0.24, 0.02), 'wood', soot=0.75, uvrot=90), (0, 0, 1)))
    p.add(slab_cut([(-0.108, 0), (0.108, 0), (0.108, -0.05), (0.07, -0.028), (0, -0.018), (-0.07, -0.028), (-0.108, -0.05)][::-1], 0, 0.012, 'wood', bevel=0, back=False, tint=0.7), m=xf((0, y - 0.262, 0.090)))
    p.add(moulding(-0.150, 0.150, 0, 0.115, [(0.004, y - 0.905), (0.020, y - 0.880), (0.024, y - 0.862), (0.016, y - 0.850), (0.0, y - 0.842)], tint=0.8))
    p.add(slab_cut([(-0.13, 0), (0.13, 0), (0.095, -0.045), (0.035, -0.060), (0, -0.095), (-0.035, -0.060), (-0.095, -0.045)][::-1], 0, 0.045, 'wood', bevel=0.008, tint=0.6, back=False).fixed(), m=xf((0, y - 0.900, 0.02)))
    # the dial
    p.add(lathe([(0.172, 0), (0.198, 0.004), (0.200, 0.012), (0.190, 0.018), (0.178, 0.012), (0.174, 0.006)], 24, angle=40, emit=0.03, **BRASS).moved(xf((0, y, 0.163), rx=90)))
    p.add(flat(disc(0, y, 0.180, 24), 0.1745, LINEN, True, emit=0.10, tint=0.9))
    p.add([flat([(0.130 * math.cos(a), y + 0.130 * math.sin(a)), (0.134 * math.cos(a), y + 0.134 * math.sin(a)), (0.134 * math.cos(b), y + 0.134 * math.sin(b)), (0.130 * math.cos(b), y + 0.130 * math.sin(b))], 0.1762, CHARCOAL, False, soot=0.6) for a, b in zip(np.arange(16) * PI / 8, (np.arange(16) + 1) * PI / 8)])
    ink = dict(dye=CHARCOAL, pale=False, soot=0.85)
    for i in range(12):                                                    # numerals: as many strokes as each needs, near enough
        a = i * PI / 6
        s, c = math.sin(a), math.cos(a)
        for o, wd in {0: ((-0.013, 0.005), (0.0, 0.0028), (0.013, 0.005)), 3: ((-0.009, 0.0035), (0, 0.0035), (0.009, 0.0035)), 6: ((-0.009, 0.0045), (0.006, 0.0045)), 9: ((-0.009, 0.0035), (0.007, 0.005))}.get(i, ((-0.005, 0.003), (0.005, 0.003)) if i % 2 else ((0, 0.005),)):
            q = [(o - wd, 0.140), (o + wd, 0.140), (o + wd, 0.168), (o - wd, 0.168)]
            p.add(flat([(s * v + c * u, y + c * v - s * u) for u, v in q], 0.1765, **ink))
    p.add(flat([(math.cos(t) * (0.030 if k % 2 else 0.055), y + math.sin(t) * (0.030 if k % 2 else 0.055)) for k, t in enumerate(np.arange(16) * PI / 8)], 0.1760, MUSTARD, True, soot=0.2))
    return p


def house_pendulum():
    """Hangs from its origin."""
    p = Piece('house_pendulum', ground=False, ao_reach=0.05)
    p.add(tube([(0, 0, 0), (0, -0.44, 0)], 0.005, 4, **BRASS))
    p.add(lathe([(0.0, -0.010), (0.056, -0.005), (0.060, 0.0), (0.056, 0.005), (0.036, 0.010), (0.030, 0.007), (0.0, 0.013)], 16, angle=35, emit=0.06, **BRASS).moved(xf((0, -0.47, 0), rx=90)))
    return p


# the window, the bees, the candles, the floor ---------------------------------------------------------------------------

def geranium(p, r, x, y, z, dye, s=1.0, turn=0.0):
    """A clay pot in its saucer, round scalloped leaves with a dark ring, heads of small flowers on stalks."""
    clay = dict(layer='cloth_bone', half=1, dye=MADDER, wear=0, **GOOD_BONE)
    m = xf((x, y, z), s=s, ry=turn)
    p.add(lathe([(0.055, 0), (0.078, 0.013), (0.05, 0.006)], 10, angle=40, soot=0.35, tint=0.5, **clay), lathe([(0.046, 0.006), (0.063, 0.080), (0.074, 0.080), (0.077, 0.108), (0.066, 0.108)], 10, angle=40, soot=lambda v: 0.18 + 0.25 * (np.abs(v[:, 1] - 0.08) < 0.004), tint=0.6, **clay), lathe([(0.066, 0.098), (0, 0.102)], 10, 'wood', soot=0.9, tint=0.1, wear=0), m=m)
    n = 15
    V, F, S = [], [], []
    for i in range(n):
        a, up = i * 2.4 + r.uniform(-0.3, 0.3), ((i * 0.618) % 1)
        d = 0.108 * math.sqrt(max(0.0, 1.05 - up))
        c = A([d * math.sin(a), 0.110 + 0.130 * up, d * math.cos(a)])
        nrm = A([math.sin(a) * (1.1 - 0.8 * up), 0.7 + up * 0.5, math.cos(a) * (1.1 - 0.8 * up)])
        nrm /= np.linalg.norm(nrm)
        u = np.cross(nrm, (0, 1, 0.01))
        u /= np.linalg.norm(u)
        w = np.cross(nrm, u)
        R, o = r.uniform(0.036, 0.050), len(V)
        V.append(c - nrm * 0.007)
        S.append(0.42)
        for k in range(8):
            t = k * PI / 4
            q = R * (1.0 if k % 2 else 0.88) * (0.55 if k == 2 else 1)
            V.append(c + u * math.cos(t) * q + w * math.sin(t) * q + nrm * (0.004 * (k % 2)))
            S.append(0.02 + 0.16 * r.random() + 0.2 * (1 - up))
        F += [(o, o + 1 + k, o + 1 + (k + 1) % 8) for k in range(8)]
    S = A(S)
    q = orient(Part(V, F, 'cloth_bone', half=1, dye=GREEN, tint=0.8, wear=0, angle=180, soot=lambda _: S + 0.25, **GOOD_BONE), (0, 1, 0))
    p.add(q, m=m)
    for k in range(3):                                                     # heads of flowers: a ball of little lozenges
        a = k * 1.7 + 0.5
        d, h = 0.030 + 0.035 * (k % 2), 0.265 + 0.035 * ((k * 0.618) % 1) * 2
        top = A([d * math.sin(a), h, d * math.cos(a)])
        p.add(tube([(top[0] * 0.4, 0.12, top[2] * 0.4), tuple(top)], 0.0028, 3, 'cloth_bone', dye=GREEN, wear=0, caps=False, half=1), m=m)
        V, F = [], []
        for i in range(9):
            t, g = i * 2.4, 1 - 1.5 * (i + 0.5) / 9
            nrm = A([math.sin(t) * math.sqrt(1 - g * g), g, math.cos(t) * math.sqrt(1 - g * g)])
            u = np.cross(nrm, (0.1, 1, 0.2))
            u /= np.linalg.norm(u)
            w, c, o, R = np.cross(nrm, u), top + nrm * 0.030, len(V), 0.0185
            V += [c + nrm * 0.004] + [c + (u * math.cos(b) + w * math.sin(b)) * R for b in np.arange(5) * PI / 2.5]
            F += [(o, o + 1 + j, o + 1 + (j + 1) % 5) for j in range(5)]
        P = A(V)
        f = A(F)
        nn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])
        flip = np.einsum('ij,ij->i', nn, P[f].mean(1) - top) < 0
        f[flip] = f[flip][:, ::-1]
        p.add(Part(P, f, 'cloth_bone', half=1 if dye == LINEN else 0, dye=dye, tint=1.0, wear=0, angle=180, emit=0.02, soot=lambda v: np.where(np.arange(len(v)) % 6 == 0, 0.40, 0.0), **(GOOD_BONE if dye == LINEN else GOOD_WOOL)), m=m)


def house_sill():
    """Three pots of geraniums on the sill, and curtains that Bess had the ends of, tied back, on rings."""
    r = rng_of(3433)
    p = Piece('house_sill', wall=True, ground=False, ao_reach=0.14)
    y = 1.268
    for i, (x, dye, s) in enumerate(((-0.33, MADDER, 1.0), (0.02, LINEN, 1.08), (0.345, MADDER, 0.94))):
        geranium(p, r, x, y, 0.020, dye, s, 70 * i)
    for s in (-1, 1):
        n, m = 24, 7

        def fn(a, t, s=s):
            pinch = math.exp(-((t - 0.46) / 0.20) ** 2)
            w = 0.36 * (1 - 0.68 * pinch)
            inner = 0.74 - w
            sag = -0.05 * (1 - a) * pinch
            deep = 0.017 * (1 - 0.35 * pinch) * (0.7 + 0.5 * t)
            return (s * (inner + w * a), 2.650 - 1.33 * t + sag + 0.02 * (1 - a) * math.sin(t * PI), 0.075 + deep * math.sin(a * 2 * PI * 4) + 0.020 * pinch * math.sin(a * PI))
        fold = lambda v, s=s: 0.0
        g = [fn(i / n, j / m) for j in range(m + 1) for i in range(n + 1)]
        so = A([0.02 + 0.24 * (0.5 - 0.5 * math.sin(i / n * 2 * PI * 4)) ** 1.5 for j in range(m + 1) for i in range(n + 1)])
        p.add(sheet(fn, n, m, (0, 0, 1), dye=MUSTARD, half=1, tint=0.8, soot=lambda v, so=so: so))
        p.add(sheet(lambda a, t, s=s, fn=fn: tuple(A(fn(a, 0.93 + 0.045 * t)) + A([0, 0, 0.003])), n, 1, (0, 0, 1), dye=MADDER, tint=0.8, soot=lambda v: 0.08))      # a band along the hem
        for i in range(5):
            x = s * (0.74 - 0.36 * (i + 0.25) / 4.5)
            p.add(tube([(x, 2.678 + 0.021 * math.cos(t), 0.075 + 0.021 * math.sin(t)) for t in np.arange(6) * PI / 3], 0.0036, 3, closed=True, up=(1, 0, 0), angle=180, **BRASS))
        yy = 2.650 - 1.33 * 0.46                                            # the tie, with a tassel
        p.add(tube([(s * 0.600, yy - 0.035, 0.075), (s * 0.615, yy - 0.045, 0.125), (s * 0.68, yy - 0.030, 0.135), (s * 0.755, yy + 0.010, 0.100), (s * 0.775, yy + 0.045, 0.02)], 0.012, 6, 'cloth_bone', dye=MADDER, tint=0.9, wear=0, caps=False, angle=80))
        p.add(lathe([(0.013, -0.10), (0.017, -0.045), (0.009, -0.035), (0.013, -0.022), (0, -0.010)], 7, 'cloth_bone', dye=MADDER, tint=1.0, wear=0, angle=50), m=xf((s * 0.645, yy - 0.040, 0.138)))
        p.add(lathe([(0.012, 0), (0.024, 0.012), (0.018, 0.030), (0, 0.038)], 8, angle=60, **BRASS), m=xf((s * 0.80, 2.690, 0.075), rz=-90 * s))
        p.add(tube([(s * 0.77, 2.690, 0.0), (s * 0.77, 2.690, 0.075)], 0.007, 4, 'iron', caps=False, tint=0.7))
    p.add(tube([(-0.80, 2.690, 0.075), (0.80, 2.690, 0.075)], 0.011, 6, tint=0.9, layer='wood'))
    return p


def braid(rx, rz, wide, pitch, phase):
    """One round of a plait lying on an oval: lozenges that lean in from both sides, by strand."""
    n = max(12, int(round(PI * (3 * (rx + rz) - math.sqrt((3 * rx + rz) * (rx + 3 * rz))) / pitch / 3)) * 3)
    out = {0: ([], []), 1: ([], []), 2: ([], [])}
    ts = np.linspace(0, 2 * PI, 721)
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(rx * np.cos(ts)), np.diff(rz * np.sin(ts))))])
    at = lambda q: float(np.interp((q % 1) * L[-1], L, ts))

    def P(q, u, y):
        t = at(q)
        c = A([rx * math.cos(t), 0, rz * math.sin(t)])
        nr = A([math.cos(t) / rx, 0, math.sin(t) / rz])
        nr /= np.linalg.norm(nr)
        return c + nr * u + A([0, y, 0])
    for i in range(n):
        for s in (-1, 1):
            v, f = out[(i + (s > 0)) % 3]
            q0 = (i + (0.5 if s > 0 else 0)) / n + phase
            d, o = 1 / n, len(v)
            v += [P(q0 + 0.10 * d, s * wide * 0.50, 0.007), P(q0 + 0.62 * d, s * wide * 0.52, 0.007), P(q0 + 1.55 * d, -s * wide * 0.02, 0.013), P(q0 + 0.98 * d, -s * wide * 0.05, 0.013), P(q0 + 0.80 * d, s * wide * 0.27, 0.0205)]
            f += [t[::s] for t in ((o, o + 1, o + 4), (o + 1, o + 2, o + 4), (o + 2, o + 3, o + 4), (o + 3, o, o + 4))]      # the two sides lean against each other
    return out


def house_ragrug():
    """Round and round, out of everybody: strips of old coats plaited in threes and the plait sewn to itself, eight times round. 2.3 x 1.7 m. One sees which coat every strand was."""
    r = rng_of(3449)
    p = Piece('house_ragrug', ao_reach=0.05, ground=False)
    rounds = [((MADDER, 1), (MADDER, 1), (CHARCOAL, 1)), ((INDIGO, 1), (INDIGO, 1), (CHARCOAL, 1)), ((LINEN, 1), (LINEN, 1), (MADDER, 1)), ((GREEN, 1), (GREEN, 1), (INDIGO, 1)), ((MUSTARD, 1), (MUSTARD, 1), (CHARCOAL, 1)),
              ((MADDER, 1), (MADDER, 1), (PLUM, 1)), ((LINEN, 1), (INDIGO, 1), (LINEN, 1)), ((GREEN, 1), (GREEN, 1), (MUSTARD, 1))]
    N, wide = len(rounds), 0.103
    all_ = {}
    for k, dyes in enumerate(rounds):
        rz = 0.85 - wide * (k + 0.5)
        rx = rz + 0.30
        for st, (v, f) in braid(rx, max(rz, 0.03), wide, 0.124, 0.013 * k).items():
            V, F = all_.setdefault(dyes[st], ([], []))
            o = len(V)
            V += [q + A([0, 0.0018 * math.sin(7 * q[0] + 5 * q[2]), 0]) for q in v]
            F += [tuple(o + i for i in t) for t in f]
    for (dye, pale), (V, F) in all_.items():
        V = A(V)
        # every strip its own shade, dark where it goes under the next
        own = np.repeat(r.uniform(0.0, 0.25, len(V) // 5), 5)
        so = np.where(np.arange(len(V)) % 5 == 4, 0.12, 0.62) + own
        # its weave runs along the strip
        q = Part(V, F, 'cloth_bone', half=pale, dye=dye, tint=0.7, wear=0, angle=180, axis=1, soot=lambda _, so=so: np.clip(so, 0, 1))
        p.add(orient(q, (0, 1, 0)))
    v = [(0, 0.006, 0)] + [(1.155 * math.cos(t), 0.0045, 0.852 * math.sin(t)) for t in np.arange(40) * PI / 20]
    p.add(orient(Part(v, [(0, i + 1, (i + 1) % 40 + 1) for i in range(40)], 'cloth_bone', dye=CHARCOAL, soot=0.8, tint=0.1, wear=0), (0, 1, 0)))
    return p


def dip(x, y, z, L, q, r, dye=0, pale=1, lean=0.0):
    """A dipped candle: thin where the wick comes out, fuller below, a round end with the last drop on it."""
    kw = dict(layer='wax', dye=dye, tint=0.8 + 0.2 * r.random(), emit=0.02, wear=0, **GOOD_WAX)
    return [lathe([(0.0, -L - 0.010), (q * 0.80, -L + 0.004), (q, -L + 0.030), (q * 0.62, -0.050), (0, -0.036)], 6, angle=80, **kw).moved(xf((x, y, z), rz=lean)),
            tube([(0.0, -0.040, 0), (0.0, 0.004, 0)], 0.0022, 3, 'cloth_bone', half=1, caps=False, wear=0, angle=180, **GOOD_BONE).moved(xf((x, y, z), rz=lean))]


def house_dips():
    """Three dozen on a rack, drying straight. 1.6 m along x, seen from both sides: turned posts on sledge feet, two floors of rods, and under them a board for what falls."""
    r = rng_of(3457)
    p = Piece('house_dips', ao_reach=0.25)
    for s in (-1, 1):
        p.add(turned([(0.030, 0.05), (0.030, 0.26), (0.020, 0.29), (0.032, 0.31), (0.020, 0.33), (0.028, 0.60), (0.024, 0.84), (0.032, 0.87), (0.032, 0.97), (0.022, 0.99), (0.028, 1.15), (0.024, 1.32), (0.032, 1.35), (0.032, 1.44), (0.016, 1.455), (0.026, 1.485), (0.016, 1.51), (0, 1.518)], 8, r, tint=0.5), m=xf((s * 0.80, 0, 0)))
        p.add(slab_cut([(-0.215, 0), (-0.13, 0), (-0.10, 0.018), (0.10, 0.018), (0.13, 0), (0.215, 0), (0.205, 0.035), (0.10, 0.058), (0.045, 0.085), (-0.045, 0.085), (-0.10, 0.058), (-0.205, 0.035)], -0.028, 0.028, 'wood', bevel=0.007, tint=0.4).fixed(), m=xf((s * 0.80, 0, 0), ry=90))
        for y in (1.40, 0.92):
            p.add(wood(0.19, 0.032, 0.030, r, bevel=0.006, tint=0.75), m=xf((s * 0.80, y - 0.006, 0), ry=90))
    p.add(plank(1.54, 0.020, 0.24, r, n=3, m=1, rnd=0.006, tint=0.5, soot=0.15), m=xf((0, 0.115, 0)))
    for i in range(9):                                                     # what has fallen on it
        p.add(lathe([(0.014 + 0.008 * (i % 3), 0), (0.008, 0.005), (0, 0.006)], 6, 'wax', tint=0.3, soot=0.35, wear=0, angle=80, **GOOD_WAX, wobble=lambda a, yy, i=i: 1 + 0.2 * np.sin(2 * a + i)), m=xf((-0.66 + 0.165 * i, 0.125, 0.055 * (-1) ** i)))
    p.add(tube([(-0.78, 0.115, 0), (0.78, 0.115, 0)], 0.014, 5, 'wood', caps=False, tint=0.4))
    shades = [(LINEN, 1), (MUSTARD, 1), (LINEN, 1), (MADDER, 0), (LINEN, 1), (0, 1)]
    for k, y in enumerate((1.40, 0.92)):
        for z in (-0.060, 0.060):
            p.add(tube([(-0.80, y + 0.016, z), (0, y + 0.012, z), (0.80, y + 0.016, z)], 0.0095, 5, 'wood', caps=False, tint=0.85))
        for i in range(18):
            x = -0.71 + 1.42 * i / 17
            dy, pale = shades[(i // 3 + k * 2) % 6]
            p.add(dip(x, y + 0.010, 0.060 if i % 2 else -0.060, 0.30 + 0.02 * ((i * 7 + k) % 3), 0.0155 + 0.002 * (i % 3), r, dy, pale, r.uniform(-1.5, 1.5)))
    return p


def dipping_pot():
    """As kit_house.py has it: but what hangs on the frame behind it was dipped, not cut out."""
    from kit_house import dipping_pot as old
    r = rng_of(3461)
    q = old()
    p = Piece('dipping_pot', ao_reach=0.6)
    p.parts = [k for k in q.parts if not (k.layer == 'wax' and k.v[:, 2].max() < -0.36) and not (k.layer == 'wood' and k.v[:, 1].max() > 1.3)]
    p.flames = q.flames
    for s in (-1, 1):
        p.add(turned([(0.030, 0), (0.030, 0.30), (0.019, 0.33), (0.030, 0.355), (0.019, 0.38), (0.026, 0.80), (0.022, 1.32), (0.031, 1.35), (0.031, 1.47), (0.021, 1.49), (0.024, 1.70), (0.031, 1.73), (0.031, 1.85), (0.015, 1.865), (0.026, 1.895), (0.014, 1.92), (0, 1.925)], 8, r, tint=0.5), m=xf((s * 0.53, 0, -0.44)))
    for y in (1.80, 1.42):
        p.add(tube([(-0.60, y, -0.44), (0, y - 0.006, -0.44), (0.60, y, -0.44)], 0.017, 7, 'wood', tint=0.7))
    for y, L0 in ((1.80, 0.23), (1.42, 0.27)):
        for i in range(8):
            if (i + (y > 1.5) * 2) % 8 == 5:
                continue
            x, L = -0.44 + i * 0.125, L0 + r.uniform(-0.02, 0.03)
            p.add(dip(x, y - 0.016, -0.415, L, r.uniform(0.0125, 0.0175), r, LINEN, 1, r.uniform(-1.2, 1.2)))
            p.add(tube([(x, y - 0.018, -0.418), (x, y + 0.018, -0.430)], 0.0030, 3, 'cloth_bone', half=1, wear=0, caps=False, angle=180, **GOOD_BONE))
    return p


def house_skeps():
    """Two of straw on a bench, coil on coil, bound with bramble, with their doors to the beans and a hackle against the rain."""
    r = rng_of(3463)
    p = Piece('house_skeps', ao_reach=0.3)
    p.add(plank(1.12, 0.045, 0.42, r, n=3, m=2, rnd=0.012, tint=0.7, under=True), m=xf((0, 0.402, 0)))
    for s in (-1, 1):
        p.add(slab_cut([(-0.19, 0), (-0.09, 0), (-0.05, 0.07), (0.05, 0.07), (0.09, 0), (0.19, 0), (0.15, 0.38), (-0.15, 0.38)], -0.022, 0.022, 'wood', bevel=0.006, tint=0.5, uvrot=90).fixed(), m=xf((s * 0.42, 0, 0), ry=90))
    p.add(wood(0.84, 0.06, 0.03, r, bevel=0.006, drop=('+x', '-x'), tint=0.6), m=xf((0, 0.20, 0)))
    for x, k, lean in ((-0.27, 1.0, 0), (0.27, 0.92, 2)):
        m = xf((x, 0.425, 0), s=k, rz=lean)
        prof, n, H = [], 8, 0.33
        for i in range(n):
            a, b = i / n, (i + 0.5) / n
            w = lambda t: 0.205 * math.sqrt(max(0.0, 1 - (t * 0.985) ** 2.6))
            prof += [(w(a) - 0.004, H * a), (w(b) + 0.006, H * b)]
        prof += [(0.030, H), (0.026, H + 0.030), (0.034, H + 0.048), (0, H + 0.056)]
        sides = 18
        q = lathe(prof, sides, angle=100, tint=0.8, **GOOD_BONE, wobble=lambda a, yy: 1 + 0.012 * np.sin(a * 11 + yy * 150), **STRAW)
        q.soot = lambda v, H=H: np.clip(0.06 + 0.40 * (np.arange(len(v)) // sides % 2 == 0) + 0.24 * ((np.arange(len(v)) + (np.arange(len(v)) // sides) // 2) % 3 == 0), 0, 1)
        p.add(q, m=m)
        door = [(0.040 * math.cos(t), 0.004 + 0.050 * math.sin(t)) for t in np.linspace(0, PI, 7)]
        p.add(flat(door, 0.0, CHARCOAL, False, soot=1.0).moved(xf((0, 0, 0.212), rx=-4)), m=m)
        p.add(tube([(0.045 * math.cos(t), 0.004 + 0.056 * math.sin(t), 0.211) for t in np.linspace(0, PI, 7)], 0.008, 4, caps=False, angle=80, soot=0.2, tint=0.5, **STRAW), m=m)
        p.add(wood(0.16, 0.014, 0.07, r, bevel=0.004, drop=('-z',), tint=0.8), m=m @ xf((0, 0.004, 0.235)))
    return p


JOINER = [cupboard, armchair, firewood, kettle, stool, notice_board, dipping_pot, table_laid, inn_bench, inn_barrel, inn_crate, inn_register,
          house_kettle, house_table, house_chair, house_dresser, house_plate, house_bed, house_case, house_case_tall, house_clock, house_pendulum, house_sill, house_ragrug, house_dips, house_skeps]
