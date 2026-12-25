"""The Mourner: a hooded shroud of madder over quilted mail, one dented pauldron, the order's stole, a lantern and the bladed candle snuffer.

    python3 tools/art/hi/mourner.py make [piece ...]   sculpts and drapes; every part is kept in /tmp/hi_mourner/<part>.pkl and made again only when named
    python3 tools/art/hi/mourner.py clay [part ...]    a grey picture of what is there
    python3 tools/art/hi/mourner.py bake | paint       unwraps and bakes | paints, ships and takes a picture
"""
import os, pickle, sys, time
import numpy as np
from hi import *
from cloth import *
import glb, wax
NAME = 'mourner'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; IX = OLD.index
SH, EL, WR = J['armL'], J['foreL'], J['handL']; GRIP = J['weapon']
PANELS = {'hemFL': 30, 'hemSL': 90, 'hemBL': 150, 'hemBR': 210, 'hemSR': 270, 'hemFR': 330}
sym = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def ang(p, z0=0.0): return np.arctan2(p[:, 0], p[:, 2] - z0)
def top2(names, M):
    """Per place the two strongest of a table of shares (n, bones)."""
    ix = np.array([IX[n] for n in names]); o = np.argsort(-M, 1)[:, :2]; w = np.take_along_axis(M, o, 1); return ix[o], w / np.maximum(w.sum(1, keepdims=True), 1e-9)

# Which bones a piece hangs on, by its place in the bind pose (the same shares as the old body had).
def w_skirt(q, name): return chain(OLD, ['hips', name + '1', name + '2'], lambda z: np.interp(z[:, 1], [.36, .60, .74, .93], [2, 1.1, .95, 0]), [0, 1, 2])(q)
def w_tail(q): return chain(OLD, ['chest', 'tail1', 'tail2'], lambda z: np.interp(z[:, 1], [.70, .95, 1.18, 1.36], [2, 1.1, .9, 0]), [0, 1, 2])(q)
def w_mantle(q): a = smooth(.15, .33, np.abs(q[:, 0])) * .86; return top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (q[:, 0] > 0), a * (q[:, 0] <= 0)], 1))
def two(q, a, b, t): return np.stack([np.full(len(q), IX[a]), np.full(len(q), IX[b])], 1), np.stack([1 - t, t], 1)
def w_hood(q): return two(q, 'head', 'hood', smooth(-.12, -.26, q[:, 2]))
def w_one(q, b): return np.full((len(q), 2), IX[b]), np.tile([1., 0.], (len(q), 1))
def w_cowl(q): return two(q, 'chest', 'neck', smooth(1.49, 1.60, q[:, 1]) * .55)
def w_trunk(q): return chain(OLD, ['hips', 'spine', 'chest'], lambda z: np.interp(z[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2]), [0, 1, 2])(q)
def w_mail(q): s = smooth(.93, .66, q[:, 1]); l = smooth(-.13, .13, q[:, 0]); return top2(['hips', 'legL', 'legR'], np.stack([1 - s, s * l, s * (1 - l)], 1))
def w_stole(q, nm): y = q[:, 1]; return top2(['chest', 'spine', 'hips', nm + '1', nm + '2'], np.stack([np.interp(y, [1.2, 1.33], [0, 1]), np.interp(y, [1.0, 1.10, 1.2, 1.33], [0, .9, 1, 0]), np.interp(y, [.80, .93, .99, 1.1], [0, .95, 1, .05]), np.interp(y, [.36, .60, .74, .93], [0, .9, 1, .05]), np.interp(y, [.36, .60, .74], [1, .1, 0])], 1))
def w_sleeve(q, s): s_ = np.array([1 if s == 'L' else -1, 1, 1]); a = q * s_; t = (a - EL) @ norm(norm(EL - SH) + norm(WR - EL)); return two(q, 'arm' + s, 'fore' + s, smooth(-.05, .05, t))
def w_shank(q, s): return two(q, 'leg' + s, 'shin' + s, smooth(.57, .46, q[:, 1]))
def w_leg(q, s): return chain(OLD, ['leg' + s, 'shin' + s, 'foot' + s], lambda z: np.interp(z[:, 1], [.08, .15, .46, .53], [2, 1, 1, .4]), [0, 1, 2])(q)
def w_chain(q): return two(q, 'chain', 'lantern', np.clip((.955 - q[:, 1]) / .23, 0, 1))
WEIGHTS = {k[2:]: f for k, f in list(globals().items()) if k.startswith('w_')}

# ------------------------------------------------------------------------------------------------ what the cloth hangs on
def torso_c(p):
    y = p[:, 1]; a = np.interp(y, [.86, .98, 1.08, 1.20, 1.33, 1.45, 1.52], [.170, .160, .148, .168, .185, .165, .10]); b = np.interp(y, [.86, .98, 1.08, 1.20, 1.33, 1.45, 1.52], [.135, .130, .120, .132, .140, .120, .085])
    d = (np.sqrt((p[:, 0] / a) ** 2 + ((p[:, 2] + .008) / b) ** 2) - 1) * np.minimum(a, b); d = smax(d, y - 1.50, .05); d = smax(d, .84 - y, .02); return smin(d, limb(p, (0, 1.45, -.01), (0, 1.62, .005), .070, .062), .05)
def arms_c(p): s = sym(p); d = limb(s, SH + V(-.03, .004, 0), SH + V(.02, -.01, 0), .088, .092); d = smin(d, limb(s, SH, EL, .080, .066), .03); return smin(d, limb(s, EL, WR, .062, .046), .02)
def body_c(p): return smin(torso_c(p), arms_c(p), .06)
def hoop(p):
    """What keeps the skirt wide: wool stands by itself."""
    y = p[:, 1]; r = np.interp(y, [0, .10, .30, .55, .80, .95, 1.0], [.40, .385, .325, .262, .200, .170, .15]); q = np.sqrt(p[:, 0] ** 2 + (p[:, 2] / .86) ** 2) - r; return smax(smax(q * .85, y - 1.0, .03), -.05 - y, .01)
def coll(field, lo, hi_, step=.014): return biggest(*sculpt(field, lo, hi_, step))
def body_mesh(): return coll(body_c, (-.70, .80, -.25), (.70, 1.72, .25))
def hoop_mesh(): return coll(hoop, (-.46, -.08, -.42), (.46, 1.02, .42), .016)

# ------------------------------------------------------------------------------------------------ cloth
def beside_lantern(G):
    """The lantern has beaten itself a hollow in the skirt."""
    G = G.copy(); x, y, z = G[..., 0], G[..., 1], G[..., 2]; R_ = .152 * smooth(.30, .42, y) * smooth(.84, .70, y); d = np.abs(z - .07); lim = .300 - np.sqrt(np.maximum(R_ ** 2 - d ** 2, 0)) + 9 * (d >= R_); lim = np.maximum(lim, .150); G[..., 0] = np.where(x > 0, smin(x, lim, .02), x); return G
def skirt():
    """Six panels, gathered under the belt; the odd ones lie over the even ones, so there are slits to walk with."""
    out = []; lay = [hoop_mesh(), body_mesh()]; m, n = 34, 46
    for k in (1, 3, 5, 0, 2, 4):
        name, deg = list(PANELS.items())[k]; front = 'F' in name; deg += 9 * (1 if 'L' in name else -1) * front; a = np.linspace(-1, 1, n); t = np.linspace(0, 1, m); rs = np.random.default_rng(40 + k); half = 31 if front else 41 if k % 2 else 38; over = 0 if k % 2 else .020
        warp = a + .13 * np.sin(a * 4.3 + k * 2.1) + .05 * np.sin(a * 9 + k); ph = rs.uniform(0, 6.28); folds = 1.9 + .45 * (k % 3); hem = .085 + (.050 if 'F' in name else -.02 if 'B' in name else .015); G = np.zeros((m, n, 3))
        for i in range(m):
            y = lerp(.965, hem, t[i]); amp = lerp(.007, .058, smooth(.0, .75, t[i])); amp = amp * (.62 if 'B' in name else 1); r = np.interp(y, [.05, .10, .30, .55, .80, .95, 1.0], [.41, .395, .34, .28, .215, .180, .17]) + .012 + over + amp; w = half * lerp(.92, 1.0, t[i]); th = np.radians(deg + a * w); f = amp * np.sin(warp * np.pi * folds + ph) + amp * .35 * np.sin(warp * np.pi * folds * 2.3 + ph * 2)
            r = r + f + .045 * smooth(.55, 1, t[i]) * (1.0 if 'B' in name else .5); G[i] = np.stack([np.sin(th) * r, np.full(n, y), np.cos(th) * r * .87], 1)
        pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, lay, frames=34, bend=4, stiffness=6, mass=.45, gap=.006); G = beside_lantern(G); lay.append(thicken(G))
        def keep(u, v, P, k=k): q = np.stack([u * 5 + k * 7, 0 * u, 0 * u], 1); rag = .035 + .10 * fbm(q, 1.0, 3 + k, 2) ** 1.5 + .05 * ridge(q, 2.6, 9 + k, 2) ** 3; slit = .30 * noise(np.stack([np.round(u * 9 + k), 0 * u, 0 * u], 1) + .37, 1.0, 77); near = np.abs((u * 9 + k) - np.round(u * 9 + k)) * .1; return np.where((near < .010 * sat((v - 1 + slit) / np.maximum(slit, .01))) & (slit > .17), -1, (1 - v) - rag)
        ripple = lambda u, v, P: (fbm(P, (9, 5, 9), 60, 3) - .5) * .012
        out += cloth('skirt', G, by=.011, keep=keep, tris=590, inner=130, weights=('skirt', name), density=.88, lining=.28, extra=lambda u, v, P, k=k: np.full(len(u), k / 5), ripple=ripple)
    return out, lay[2:]

def tail(lay):
    """The long panel down her back, with the order's mark on it."""
    m, n = 46, 40; a = np.linspace(-1, 1, n); G = np.zeros((m, n, 3)); L = 1.22
    for i in range(m):
        t = i / (m - 1); y = 1.455 - L * t; w = np.interp(t, [0, .3, 1], [.150, .165, .235]); amp = .004 + .030 * smooth(.1, .8, t); z = -np.interp(y, [.1, .3, .6, .9, 1.1, 1.3, 1.46], [.56, .515, .43, .335, .265, .215, .165]) - .02
        G[i] = np.stack([a * w, np.full(n, y), z + .055 * a ** 2 * (1 - t * .5) - (amp * np.sin(a * 8.6 + .6) + amp * .4 * np.sin(a * 15 + 2)) * (.22 + .78 * np.abs(a) ** 1.6)], 1)
    pin = np.zeros((m, n)); pin[:3] = 1; G = hang(G, pin, [body_mesh(), hoop_mesh()] + lay, frames=40, bend=10, stiffness=8, mass=.45, gap=.007)
    def keep(u, v, P): q = np.stack([u * 5, 0 * u, 0 * u], 1); rag = .03 + .09 * fbm(q, 1.1, 13, 2) + .04 * ridge(q, 2.3, 19, 2) ** 3 + .05 * np.abs(u * 2 - 1); return np.where(np.abs(u - .63 + (v - .8) * .05) < .012 * smooth(.76, 1, v), -1, (1 - v) - rag)
    return cloth('tail', G, by=.012, keep=keep, tris=1150, inner=160, weights=('tail',), density=1.12, lining=.25, outward=lambda v: np.broadcast_to([0, .2, -1.], v.shape), ripple=lambda u, v, P: (fbm(P, (8, 5, 8), 61, 3) - .5) * .010), G

def mantle(lay):
    """Three quarters of a round of heavy wool over both shoulders, open in front under the clasp."""
    m, n = 36, 150; gap = np.radians(13); th = np.linspace(gap, 2 * np.pi - gap, n); G = np.zeros((m, n, 3)); back = np.maximum(-np.cos(th), 0); side = np.abs(np.sin(th)); L = .45 + .15 * back ** 1.5 + .05 * side
    for i in range(m):
        t = i / (m - 1); s = L * t; slope = np.radians(lerp(16, 34, t)); r = .112 + s * np.cos(slope); G[i] = np.stack([np.sin(th) * r * 1.04, 1.558 - s * np.sin(slope) + .012 * (np.sin(th * 6 + 1) + .6 * np.sin(th * 11)) * t, np.cos(th) * r - .012], 1)
    pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, [body_mesh()] + lay, frames=55, bend=14, stiffness=9, mass=.6, gap=.009, friction=1.5)
    def keep(u, v, P): q = np.stack([np.cos(u * 6.283) * 4, np.sin(u * 6.283) * 4, 0 * u], 1); return (1 - v) - .02 - .10 * fbm(q, 1.3, 23, 2) ** 1.6 - .05 * ridge(q, 2.2, 29, 2) ** 4
    return cloth('mantle', G, by=.013, keep=keep, tris=2550, inner=300, weights=('mantle',), gores=4, lining=.25, density=1.2, outward=lambda v: v * [1, 0, 1] + [0, .25, 0], ripple=lambda u, v, P: (fbm(P, (8, 6, 8), 62, 3) - .5) * .011), G

def hood():
    """Heavy, a little too large, slipping back into a soft peak."""
    K = [(1.668, .160, .122, .172, .022), (1.690, .140, .141, .192, .022), (1.703, .095, .160, .200, .018), (1.710, .030, .172, .200, .010), (1.704, -.045, .168, .194, 0), (1.690, -.115, .146, .176, -.010), (1.668, -.180, .116, .146, -.020), (1.630, -.238, .086, .108, -.03), (1.575, -.285, .062, .074, -.03), (1.505, -.312, .042, .046, -.02), (1.435, -.322, .024, .026, -.01), (1.385, -.322, .006, .008, 0)]
    K = np.array(K); s = np.linspace(0, len(K) - 1, 34); K = np.stack([ndi.map_coordinates(K[:, c], [s], order=3, mode='nearest') for c in range(5)], 1); n = 76; th = np.arange(n) / n * 2 * np.pi; G = np.zeros((len(K), n, 3)); c, si = np.cos(th), np.sin(th)
    for i, (y, z, w, h, lean) in enumerate(K): ww = w * np.where(c > 0, np.abs(si) ** (1 + .30 * np.maximum(c, 0)) * np.sign(si), np.sign(si) * np.abs(si) ** .80); G[i] = np.stack([ww, y + h * c, z + lean * c], 1)
    head = coll(lambda p: smin(ball(p, (0, 1.700, -.002), (.118, .142, .135)), limb(p, (0, 1.72, -.06), (0, 1.63, -.21), .10, .045), .05), (-.2, 1.4, -.34), (.2, 1.92, .2), .013); pin = np.zeros((len(K), n)); pin[:2] = .95; pin[2:] = .08
    R = G.copy(); G = hang(G, pin, [head], closed=True, frames=30, bend=3, stiffness=6, mass=.4, gap=.005, shrink=-.15, pin_strength=.6); t = (1 - smooth(1, 7, np.arange(len(K))))[:, None, None]; G = lerp(G, R + (G - R).mean(1, keepdims=True), t * .85)   # the rim keeps its line
    return cloth('hood', G, closed=True, by=.017, step=.004, tris=1800, inner=260, weights=('hood',), density=1.3, lining=.35, gores=2, outward=lambda v: (v - [0, 1.68, 0]) * [1, 1, .3], ripple=lambda u, v, P: (fbm(P, 11, 63, 3) - .5) * .008)


def cowl():
    """A long dark scarf wound twice round the neck."""
    def f(p):
        d = np.full(len(p), 9., np.float32); a = ang(p, -.008)
        for k, (y, r, h, w, tl) in enumerate(((1.500, .172, .040, .052, .10), (1.548, .148, .042, .044, -.13), (1.590, .122, .030, .034, .06))):
            c = np.stack([np.sin(a) * r, y + r * tl * np.sin(a + k) - .045 * np.maximum(np.cos(a), 0) ** 3 * (1 - k * .3), np.cos(a) * r * .86 - .008], 1); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = p - c; x, z = (q * o).sum(1), q[:, 1]; phi = np.arctan2(z, x)
            fold = .0085 * np.sin(phi * 3 + a * 2.0 + k * 2) * (.6 + .4 * np.sin(a * 2 + k)) + .005 * np.sin(phi * 6 - a * 3 + k) + .006 * np.sin(a * 5 + k); d = np.minimum(d, (np.sqrt((x / w) ** 2 + (z / h) ** 2) - 1) * min(w, h) - fold)
        return d * .7
    v, f_ = biggest(*sculpt(f, (-.25, 1.40, -.24), (.25, 1.66, .24), .0036)); p = Piece(v, f_, 'cowl', None, None, 760, .85); p.weights = ('cowl',); return [p]

def stole(lay):
    """Two bands from the neck over the skirt, with the order's marks and a fringe."""
    out = []; m, n = 60, 12
    for sx, nm, end in ((1, 'hemFL', .34), (-1, 'hemFR', .27)):
        G = np.zeros((m, n, 3)); a = np.linspace(-1, 1, n)
        for i in range(m): y = lerp(1.47, end, i / (m - 1)); r = np.interp(y, [.2, .3, .6, .86, .985, 1.06, 1.16, 1.27, 1.37, 1.47], [.545, .520, .440, .325, .236, .205, .196, .200, .192, .16]); cx = sx * np.interp(y, [.3, .9, 1.2, 1.47], [.118, .088, .078, .100]); x = cx + a * .054; G[i] = np.stack([x, np.full(n, y), np.sqrt(np.maximum(r * r - x * x, .001)) * .93], 1)
        pin = np.zeros((m, n)); pin[:3] = 1; G = hang(G, pin, [body_mesh(), hoop_mesh()] + lay, frames=24, bend=18, stiffness=10, mass=.5, gap=.009)
        def keep(u, v, P): return np.where((v > .955) & (np.abs((u * 9) % 1 - .5) > .36), -1, 1 - v - .012 * noise(np.stack([np.round(u * 9), 0 * u, 0 * u], 1) + .3, 1.0, 5) + 1e-4)
        out += cloth('stole', G, by=.011, step=.0035, keep=keep, tris=270, inner=50, weights=('stole', nm), density=1.0, soften=1, outward=lambda v: np.broadcast_to([0, 0, 1.], v.shape))
    return out

# ------------------------------------------------------------------------------------------------ what is under it
def quilt(p, r, k): a = ang(p) * r; u, w = (a + p[:, 1]) / k, (a - p[:, 1]) / k; e = np.minimum(np.abs(u - np.round(u)), np.abs(w - np.round(w))) * k; return .0065 * smooth(0, .016, e)
def under():
    def trunk(p): d = np.maximum(torso_c(p), p[:, 1] - 1.50); return (d - quilt(p, .17, .052) + .004) * .8
    v, f = sculpt(trunk, (-.24, .84, -.19), (.24, 1.54, .19), .0042); a = Piece(v, f, 'trunk', None, None, 560, .55); a.weights = ('trunk',)
    # mail to the thigh
    def mail(p): y = p[:, 1]; an = ang(p, -.005); r = np.interp(y, [.55, .70, .95], [.186, .172, .155]) + .010 * np.sin(an * 6 + 1) * smooth(.9, .65, y); q = np.sqrt(p[:, 0] ** 2 + ((p[:, 2] + .005) / .80) ** 2) - r; return smax(np.abs(q) * .85 - .006, np.maximum(y - .97, .60 + .018 * np.sin(an * 14) - y), .004)
    v, f = sculpt(mail, (-.24, .55, -.2), (.24, 1.0, .2), .0045); b = Piece(v, f, 'mail', None, None, 520, .65); b.weights = ('mail',)
    return [a, b]
def limbs():
    """The left arm and leg; the others are their mirror."""
    d1, d2 = norm(EL - SH), norm(WR - EL); out = []
    def along(p, a, d): q = p - a; t = q @ d; r = q - t[:, None] * d; u = norm(np.cross(d, V(0, 0, 1))); return t, np.arctan2(r @ np.cross(d, u), r @ u), np.linalg.norm(r, axis=1)
    def sleeve(p):
        d = smin(limb(p, SH + d1 * .02, EL, .084, .074), limb(p, EL, EL + d2 * .075, .076, .079), .03); t, h, _ = along(p, SH, d1); t2, h2, _ = along(p, EL, d2); el = np.exp(-((p - EL) ** 2).sum(1) / .075 ** 2); d = d + .010 * np.sin(t * 95 + np.sin(h * 2) * 1.6) * el - .008 * np.sin(h * 4 + t * 14) * smooth(.02, .12, t) + .006 * np.sin(h2 * 7) * smooth(.03, .08, t2)
        return smax(d - .004 * (fbm(p, 18, 3) - .5), t2 - .085, .008) * .75
    v, f = biggest(*sculpt(sleeve, (.12, 1.08, -.13), (.55, 1.58, .13), .0042)); m = np.zeros((len(v), 4), np.float32); q = Piece(v, f, 'sleeve', None, m, 400, .75); q.weights = ('sleeve', 'L'); out.append(q)
    def wraps(p):
        t, h, r = along(p, EL, d2); s = t / .034 + h / (2 * np.pi) + .12 * np.sin(h + 1); k = s - np.floor(s); s2 = t / .075 - h / (2 * np.pi) * 1.0 + .3; k2 = np.abs(s2 - np.round(s2)); d = limb(p, EL + d2 * .02, WR + d2 * .01, .057, .043); return (d - .0065 * k * smooth(1.0, .93, k) - .0045 * smooth(.16, .12, k2)) * .8
    v, f = sculpt(wraps, (.36, .94, -.09), (.62, 1.30, .11), .003); q = Piece(v, f, 'wraps', ['foreL'], None, 320, .95); out.append(q)
    out.append(glove())
    def trouser(p): d = smin(limb(p, (.10, .93, 0), (.112, .56, .015), .086, .062), limb(p, (.112, .56, .015), (.117, .44, .01), .062, .058), .03); return (d - .005 * np.sin(p[:, 1] * 80 + ang(p - V(.11, 0, 0)) * 2)) * .8
    v, f = sculpt(trouser, (0, .40, -.12), (.22, 1.03, .13), .0055); q = Piece(v, f, 'trousers', None, None, 130, .3); q.weights = ('shank', 'L'); out.append(q)
    def boot(p):
        d = smin(limb(p, (.117, .50, .010), (.12, .30, -.014), .068, .073), limb(p, (.12, .30, -.014), (.12, .12, -.02), .071, .053), .03); y = p[:, 1]; h = ang(p - V(.118, 0, -.01)); s = y / .040 + h / (2 * np.pi); k = s - np.floor(s); d = d - .006 * k * smooth(1, .92, k) * smooth(.14, .18, y) * smooth(.47, .44, y); d = np.minimum(d, np.maximum(limb(p, (.117, .515, .010), (.1175, .47, .006), .083, .076), y - .52)); foot = smin(ball(p, (.12, .070, -.040), (.046, .060, .056)), limb(p, (.121, .066, .01), (.127, .041, .118), .047, .037), .04); d = smin(d, foot, .035)
        for z, yy in ((.035, .085), (.085, .070)): c = p - V(.122, yy, z); d = np.minimum(d, np.maximum(np.abs(np.sqrt(c[:, 0] ** 2 + (c[:, 1] + .01) ** 2) - .050) - .005, np.abs(c[:, 2] + c[:, 1] * .4) - .012))
        sole = np.maximum(np.minimum(limb(p, (.12, .012, -.045), (.12, .012, -.02), .053, .049), limb(p, (.12, .012, .0), (.128, .012, .124), .046, .043)), np.abs(y - .012) - .013); return np.minimum(smax(d, .012 - y, .006), sole) * .8
    v, f = biggest(*sculpt(boot, (.02, -.02, -.13), (.23, .56, .23), .0042)); q = Piece(v, f, 'boot', None, None, 420, .75); q.weights = ('leg', 'L'); out.append(q)
    both = []
    for p in out:
        r = p.mirrored(); r.weights = None if p.weights is None else (p.weights[0], 'R'); both += [p, r]
    return both
def glove():
    """A closed fist round a bar along Z through the grip, in heavy leather with a cuff."""
    f = norm(WR - EL); z = V(0, 0, 1); o = norm(np.cross(f, z)); o = o if o[0] > 0 else -o; g = WR + f * .085; at = lambda a, b, c: g + f * a * 1.06 + o * b * 1.08 + z * c * 1.10
    def fn(p):
        d = smin(limb(p, at(-.085, .004, 0), at(-.03, .020, 0), .040, .043), limb(p, at(-.02, .030, -.036), at(-.005, .030, .038), .028, .030), .03); d = np.minimum(d, ball(p, at(-.012, .058, 0), (.016, .016, .046)))
        for k, c in enumerate((-.046, -.015, .016, .047)):
            s = 1 - .05 * abs(k - 1.6); q = [at(.006, .042, c), at(.042 * s, .024, c), at(.040 * s, -.018, c * .95), at(.004, -.036, c * .92), at(-.020, -.026, c * .9)]; e = np.full(len(p), 9., np.float32)
            for i in range(4): e = smin(e, limb(p, q[i], q[i + 1], .0175 - .001 * i, .0165 - .001 * i), .005)
            for i in (0, 1, 2): e = smin(e, ball(p, q[i], .0195 - .001 * i), .004)
            d = smin(d, e, .004)
        th = smin(limb(p, at(-.055, .0, .030), at(-.030, -.028, .060), .022, .019), limb(p, at(-.030, -.028, .060), at(.012, -.038, .048), .019, .015), .006); d = smin(d, th, .008)
        t = (p - WR) @ f; r = np.linalg.norm((p - WR) - t[:, None] * f, axis=1); R = np.interp(t, [-.105, -.06, .0, .03], [.069, .060, .047, .043]); cuff = smax(np.abs(r - R) - .005, np.abs(t + .038) - .066, .004); cuff = np.minimum(cuff, np.sqrt((r - R - .003) ** 2 + (t + .104) ** 2) - .0075); strap = np.maximum(np.abs(r - .049) - .006, np.abs(t + .008) - .012); return np.minimum(np.minimum(d, cuff), strap) * .85
    v, m = biggest(*sculpt(fn, g - .17, g + .15, .003), 1, 3000); return Piece(v, m, 'glove', ['handL'], None, 560, 1.0)

def belt():
    out = []
    def b1(p):
        a = ang(p); r = np.sqrt((p[:, 0] / .176) ** 2 + (p[:, 2] / .150) ** 2) - 1; y = p[:, 1] - .985 - .008 * np.sin(a + 1); d = box(np.stack([r * .16, y, 0 * y], 1), (0.02, 0, 0), (.010, .027, 1), .005)
        y2 = p[:, 1] - .945 + .045 * np.sin(a - .5); r2 = np.sqrt((p[:, 0] / .192) ** 2 + (p[:, 2] / .166) ** 2) - 1; d = np.minimum(d, box(np.stack([r2 * .17, y2, 0 * y], 1), (.03, 0, 0), (.008, .018, 1), .004))
        return d * .8
    v, f = sculpt(b1, (-.25, .85, -.22), (.25, 1.05, .22), .0036); out.append(Piece(v, f, 'belt', ['hips'], None, 380, .9))
    def buckle(p): q = p - V(0, .985, .172); e = np.maximum(np.maximum(np.abs(q[:, 0]) - .036, np.abs(q[:, 1]) - .038), np.abs(q[:, 2]) - .006); i = np.maximum(np.abs(q[:, 0]) - .023, np.abs(q[:, 1]) - .025); d = smax(e, -i, .003); d = np.minimum(d, limb(q, (-.032, 0, .004), (.030, 0, .008), .0045, .004)); return d
    v, f = sculpt(buckle, (-.05, .93, .15), (.05, 1.04, .195), .0022); out.append(Piece(v, f, 'metal', ['hips'], None, 130, 1.0))
    def pouch(p): q = wax.turn(p, (-.225, .885, .060), pitch=0, yaw=-68, roll=5); d = box(q, (0, 0, 0), (.055, .062, .030), .026); d = d - .004 * np.sin(q[:, 0] * 90) * smooth(.02, -.05, q[:, 1]); flap = np.maximum(box(q, (0, .018, .012), (.060, .048, .030), .016), -.022 - q[:, 1] + 6 * q[:, 0] ** 2); d = np.minimum(d, flap - .003); return np.minimum(d, ball(q, (0, -.018, .046), .009))
    v, f = sculpt(pouch, (-.32, .79, -.04), (-.13, .98, .16), .0033); out.append(Piece(v, f, 'pouch', ['hips'], None, 200, .8))
    fr = lambda p: wax.turn(p, (-.232, .985, -.120), roll=62, yaw=58)
    def cand(p):
        d = np.full(len(p), 9., np.float32); q = fr(p)
        for k in range(5): x, z, h = (k % 3) * .041 - .050 + (k // 3) * .020, -.034 * (k // 3), .105 + .014 * ((k * 5) % 4); d = smin(d, limb(q, (x, -h, z), (x, h - .01 * k, z), .0195, .0185), .005); d = np.minimum(d, limb(q, (x, h - .01 * k, z), (x + .004, h + .034 - .01 * k, z + .003), .0055, .005))
        return d
    v, f = biggest(*sculpt(cand, (-.42, .74, -.40), (.06, 1.12, .06), .0036), 1); out.append(Piece(v, f, 'candles', ['hips'], None, 300, .7))
    def tie(p):
        q = fr(p); d = np.full(len(p), 9., np.float32)
        for y0 in (-.040, .040): d = np.minimum(d, np.maximum(np.abs(box(q, (-.009, 0, -.017), (.066, .4, .042), .026)) - .0055, np.abs(q[:, 1] - y0 - .05 * q[:, 0]) - .026))
        return d
    v, f = sculpt(tie, (-.42, .74, -.40), (.06, 1.12, .06), .0036); out.append(Piece(v, f, 'pouch', ['hips'], None, 150, .8)); return out

# ------------------------------------------------------------------------------------------------ metal, bone, glass
def rot(z): z = math.radians(z); return np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1.]])
def pauldron():
    """Three lames over the left shoulder, hammered, one bad dent."""
    c = np.array([.222, 1.452, -.012]); out = []; g = lambda x, m, s: np.exp(-((x - m) / s) ** 2)
    for i, (tilt, r, a0, a1, wide, lift) in enumerate(((-60, .160, -6, 44, 56, 0), (-34, .170, -14, 42, 62, .004), (-8, .180, -56, 40, 67, .009))):
        m, n = 26, 40; v_, u_ = np.meshgrid(np.radians(np.linspace(a0, a1, m)), np.radians(np.linspace(-wide, wide, n)), indexing='ij'); t = np.linspace(0, 1, m)[:, None]; rr = (r + lift) * (1 + .11 * smooth(.72, 1, t) + (.20 * smooth(.22, 0, t) if i == 2 else 0)); crest = 1 + .055 * np.exp(-(u_ / .13) ** 2)
        G = np.stack([np.sin(v_) * rr * np.cos(u_ * .85) * crest, np.cos(v_) * np.cos(u_) * rr * crest, np.sin(u_) * rr * 1.07], -1) @ rot(tilt).T + c
        def dents(u, v, P, i=i): e = np.minimum(np.minimum(u, 1 - u) * 5, np.minimum(v, 1 - v) * 2.2); roll = .0055 * g(e, .10, .06) - .0030 * g(e, .26, .04); fl = sum(g(u, .5 + k * .15 * (.55 + .45 * v), .022) for k in (-2, -1, 1, 2)); roll = roll + (.0052 * fl * smooth(.16, .34, v) * smooth(.93, .78, v) if i == 2 else 0); d = (fbm(P, 26, 70 + i, 2) - .5) * .0055; return roll + d - (.017 * np.exp(-(((u - .33) / .11) ** 2 + ((v - .52) / .16) ** 2)) + .009 * np.exp(-(((u - .72) / .07) ** 2 + ((v - .7) / .12) ** 2)) if i == 2 else .010 * np.exp(-(((u - .6) / .1) ** 2 + ((v - .6) / .2) ** 2)))
        out += cloth('plate', G, by=.010, step=.0032, tris=270, inner=40, weights=('one', 'pauldron'), density=1.35, lining=.35, outward=lambda v: v - c, ripple=dents, extra=lambda u, v, P, i=i: np.full(len(u), i / 3))
    def riv(p):
        d = np.full(len(p), 9., np.float32)
        for tilt, r, vv in ((-8, .187, 33), (-34, .177, 34), (-60, .166, 35)):
            for u in (-42, -21, 21, 42): a, b = math.radians(vv), math.radians(u); q = c + rot(tilt) @ np.array([math.sin(a) * r * math.cos(b * .85) * 1.03, math.cos(a) * math.cos(b) * r * 1.03, math.sin(b) * r * 1.10]); d = np.minimum(d, ball(p, q, .0095))
        return d
    v, f = sculpt(riv, (.05, 1.25, -.24), (.46, 1.72, .24), .0026); out.append(Piece(v, f, 'metal', ['pauldron'], None, 12 * 16, .8)); return out

def clasp():
    """The order's mark at her throat: a snuffer over a flame, in a ring; a short chain."""
    C = V(0, 1.452, .176)
    def f(p):
        q = wax.turn(p, C, pitch=-14); r = np.hypot(q[:, 0], q[:, 1]); z = q[:, 2]; d = np.maximum(r - .043, np.abs(z) - .006); d = np.minimum(d, np.hypot(r - .041, z - .004) - .0062); bell = np.maximum(np.abs(q[:, 0]) - np.interp(q[:, 1], [-.012, .002, .016, .022], [.021, .012, .009, .0]), np.maximum(-.012 - q[:, 1], q[:, 1] - .022)); d = np.minimum(d, np.maximum(bell, np.abs(z - .007) - .005)); d = np.minimum(d, limb(q, (0, .02, .008), (.012, .034, .008), .0035, .0035)); d = np.minimum(d, ball(q, (0, -.024, .007), (.006, .010, .006)))
        for s in (-1, 1):
            for k in range(5): a = V(s * (.046 + k * .013), .004 + .0035 * abs(k - 2.) - .007, -.004 - k * .0030); e = q - a; w = np.hypot(np.hypot(e[:, 0] * .75, e[:, 1 + k % 2]) - .0065, e[:, 2 - k % 2]) - .0036; d = np.minimum(d, w)
        return d
    v, m = sculpt(f, (-.13, 1.39, .12), (.13, 1.52, .21), .0022); return [Piece(v, m, 'brass', ['chest'], None, 330, 1.2)]

def mask():
    """Bone, worn smooth: closed eyes, a closed mouth."""
    C = V(0, 1.668, .058)
    def f(p):
        q = wax.turn(p, C, pitch=-6); s = sym(q); d = ball(q, (0, .012, -.012), (.084, .118, .092)); d = smin(d, ball(q, (0, -.070, .036), (.040, .040, .036)), .04); d = smin(d, limb(s, (.010, .034, .070), (.052, .030, .052), .012, .009), .016); d = smin(d, limb(q, (0, .030, .070), (0, -.018, .092), .009, .013), .012); d = smin(d, ball(s, (.042, -.022, .050), (.024, .018, .020)), .02)
        d = smax(d, -ball(s, (.031, .010, .088), (.021, .013, .019)), .010); d = smin(d, ball(s, (.031, .008, .060), (.019, .012, .013)), .004); d = smax(d, -limb(s, (.014, .001, .080), (.047, .002, .068), .0022, .0022), .003); d = smin(d, smin(ball(q, (0, -.046, .073), (.020, .006, .012)), ball(q, (0, -.058, .071), (.016, .007, .012)), .002), .006); d = smax(d, -limb(s, (0, -.0515, .087), (.021, -.050, .076), .0018, .0015), .002); return smax(d, -.012 - q[:, 2], .01)
    v, m = biggest(*sculpt(f, (-.12, 1.52, .02), (.12, 1.82, .19), .0026)); q = wax.turn(v.astype(np.float32), C, pitch=-6); s = sym(q); eye = limb(s, (.014, .001, .082), (.047, .002, .070), .002, .002); lip = limb(s, (0, -.0515, .087), (.021, -.050, .076), .001, .001); M = np.stack([smooth(.009, .001, eye), smooth(.007, .001, lip), smooth(.0045, .002, np.abs(s[:, 0] - .031 - .006 * np.sin(q[:, 1] * 60))) * smooth(-.002, -.012, q[:, 1]) * smooth(-.085, -.03, q[:, 1]), 0 * lip], 1); return [Piece(v, m, 'mask', ['head'], M, 620, 3.0)]

def hexa(x, z, R, turn=0.0): a = np.arctan2(x, z) + turn; k = np.pi / 3; b = a - np.round(a / k) * k; r = np.hypot(x, z); return r * np.cos(b) - R, r * np.sin(b)
def lantern():
    """Brass, six panes, a roof like a chapter house; a little larger than life: it is her own light."""
    K = 1.32; top = V(.30, .72, .07); loc = lambda p: (p - top) / K + top - V(.30, 0, .07)
    def cage(p):
        q = loc(p); x, y, z = q.T; r = np.hypot(x, z); h, s = hexa(x, z, 0)
        roof = np.interp(y, [.610, .618, .640, .660, .676, .690], [.092, .094, .056, .038, .032, .014]); d = np.maximum((h - roof) * .75, np.maximum(.606 - y, y - .692)); d = np.minimum(d, np.maximum(h - .096, np.abs(y - .610) - .005)); d = np.minimum(d, np.maximum(h - .030, np.abs(y - .672) - .006)); rib = np.maximum(np.abs(np.abs(s) - (h + .0) * .577) - .004, np.maximum(h - roof - .005, np.maximum(.61 - y, y - .67))); d = np.minimum(d, rib * .7)
        d = np.minimum(d, np.hypot(np.hypot(x, y - .706) - .016, z) - .0050); base = np.interp(y, [.424, .440, .452, .470, .480, .492], [.022, .046, .078, .092, .092, .084]); d = np.minimum(d, np.maximum(np.maximum((h - base) * .8, .424 - y), y - .492)); d = np.minimum(d, np.maximum(h - .096, np.abs(y - .486) - .005)); d = np.minimum(d, ball(q, (0, .418, 0), .011))
        a = np.arctan2(x, z) + np.pi / 6; k = np.pi / 3; b = a - np.round(a / k) * k; bx, bz = r * np.sin(b), r * np.cos(b) - .094; d = np.minimum(d, np.maximum(np.hypot(bx, bz) - .0066 - .003 * np.exp(-((y - .55) / .008) ** 2), np.maximum(.486 - y, y - .612)))
        arch = np.maximum(np.abs(h - .080) - .004, np.maximum(-(np.hypot(s, y - .575) - .036), np.maximum(.575 - y, y - .614))); return np.minimum(d, arch) * K
    v, f = sculpt(cage, (.14, .33, -.09), (.46, .75, .23), .0026); out = [Piece(v, f, 'lamp', ['lantern'], None, 980, 1.2)]
    def glass(p): q = loc(p); h, s = hexa(q[:, 0], q[:, 2], 0); return smax(h - .076, np.abs(q[:, 1] - .549) - .064, .004) * K
    v, f = sculpt(glass, (.16, .37, -.07), (.44, .66, .21), .005); out.append(Piece(v, f, 'glass', ['lantern'], None, 60, .8))
    def chain_(p):
        d = np.full(len(p), 9., np.float32)
        for k in range(9): y = lerp(.948, .728, k / 8); q = p - V(.30, y, .07); a, b = (0, 2) if k % 2 else (2, 0); e = np.hypot(np.hypot(q[:, a], np.maximum(np.abs(q[:, 1]) - .009, 0)) - .0095, q[:, b]) - .0042; d = np.minimum(d, e)
        arm = smin(limb(p, (.165, .985, .03), (.24, .998, .055), .012, .011), limb(p, (.24, .998, .055), (.30, .962, .07), .011, .009), .01); return d, arm
    v, f = sculpt(lambda p: chain_(p)[0], (.27, .69, .04), (.33, .98, .10), .0024); q = Piece(v, f, 'metal', None, None, 280, .7); q.weights = ('chain',); out.append(q); v, f = sculpt(lambda p: chain_(p)[1], (.14, .93, .0), (.33, 1.03, .11), .003); out.append(Piece(v, f, 'metal', ['hips'], None, 70, .7)); return out

WF = OLD.W[IX['weapon']][:3, :3]
def weapon_frame():
    f = norm(HAND_DIR); y = np.array([0, 0, 1.]); x = norm(f - y * (f @ y)); return np.stack([x, y, np.cross(x, y)], 1)
HAND_DIR = (J['handR'] - J['foreR']).astype(float); WR3 = weapon_frame()
def onto(v): return v @ WR3.T + GRIP.astype(float)
def snuffer():
    """Two metres: ash, iron, the bell that puts out and the blade for whoever will not lie down. Modelled upright (y along the shaft, x the way it strikes)."""
    out = []; ax = norm(np.array([1, -.22, 0.])); B0 = np.array([.118, 1.068, 0]); side = np.array([-ax[1], ax[0], 0])
    def add(p, extra=None): p.v = onto(p.v); p.low = None if p.low is None else (onto(p.low[0]), p.low[1]); p.bones = ['weapon']; p.weights = None; out.append(p)
    def shaft(p): y = p[:, 1]; a = np.arctan2(p[:, 0], p[:, 2]); r = .0195 + .0016 * np.sin(y * 9) + .0012 * np.sin(a * 6) - .004 * smooth(.0, 1.0, np.abs(y)); return np.maximum(np.hypot(p[:, 0], p[:, 2]) - r, np.abs(y) - .94) * .9
    v, f = sculpt(shaft, (-.03, -1.0, -.03), (.03, 1.0, .03), .0036); add(Piece(v, f, 'wood', None, None, 200, .9))
    def grip(p): y = p[:, 1]; a = np.arctan2(p[:, 0], p[:, 2]); s = y / .021 + a / (2 * np.pi); k = s - np.floor(s); s2 = y / .06 - a / (2 * np.pi); k2 = np.abs(s2 - np.round(s2)); return np.maximum(np.hypot(p[:, 0], p[:, 2]) - .0215 - .0045 * k * smooth(1, .9, k) - .003 * smooth(.14, .1, k2), np.abs(y) - .185) * .8
    v, f = sculpt(grip, (-.04, -.21, -.04), (.04, .21, .04), .0026); add(Piece(v, f, 'grip', None, None, 160, 1.0))
    def iron(p):
        y = p[:, 1]; r = np.hypot(p[:, 0], p[:, 2]); a = np.arctan2(p[:, 0], p[:, 2]); d = np.full(len(p), 9., np.float32)
        for y0, y1, R in ((-.975, -.88, .025), (-.215, -.190, .026), (.190, .215, .026), (.585, .635, .0275), (.715, .815, .031), (.885, .955, .028)): b = np.maximum(r - R, np.maximum(y0 - y, y - y1)); d = np.minimum(d, b); [d := np.minimum(d, np.hypot(r - R, y - e) - .0055) for e in (y0 + .004, y1 - .004)]
        d = np.minimum(d, limb(p, (0, -.972, 0), (0, -.994, 0), .017, .006)); lang = np.maximum(np.abs(np.abs(p[:, 2]) - .0225) - .0042, np.maximum(np.abs(p[:, 0]) - .012 * smooth(.36, .50, y) - .002, np.maximum(.38 - y, y - .73))); d = np.minimum(d, lang)
        P_ = [(0, .92, 0), (.002, .985, 0), (.022, 1.046, 0), (.062, 1.076, 0), (.128, 1.072, 0)]; e = np.full(len(p), 9., np.float32)
        for k in range(4): e = smin(e, limb(p, P_[k], P_[k + 1], .021 - .0005 * k, .0205), .008)
        d = np.minimum(d, e); d = np.minimum(d, ball(p, (.030, 1.052, 0), .027)); q = p - V(*(B0 + ax * .088)); t = q @ ax.astype(np.float32); rr = np.linalg.norm(q - t[:, None] * ax.astype(np.float32), axis=1); d = np.minimum(d, np.hypot(rr - .070, t) - .0075); d = np.minimum(d, np.hypot(rr - .068, t - .016) - .0045)
        for yy, w in ((.745, .046), (.785, .046)): d = np.minimum(d, box(p, (.0, yy, 0), (w, .012, .030), .006))
        return d * .9
    v, f = sculpt(iron, (-.07, -1.13, -.10), (.24, 1.19, .10), .0030); add(Piece(v, f, 'iron', None, None, 760, .9))
    # the bell, turned like a church bell
    pr = np.array([(.004, -.004), (.030, -.002), (.050, .016), (.060, .052), (.067, .10), (.082, .150), (.108, .188), (.122, .204)]) * [1.10, 1.10]; s = np.linspace(0, len(pr) - 1, 40); pr = np.stack([ndi.map_coordinates(pr[:, c], [s], order=3, mode='nearest') for c in (0, 1)], 1); n = 72; th = np.arange(n) / n * 2 * np.pi; G = B0 + ax * pr[:, 1, None, None] + (side * np.cos(th)[None, :, None] + np.array([0, 0, 1.]) * np.sin(th)[None, :, None]) * pr[:, 0, None, None]
    e = lambda x, m, w: np.exp(-((x - m) / w) ** 2); a, b = cloth('bell', G, closed=True, by=.010, step=.0034, tris=600, inner=190, density=1.15, lining=.6, outward=lambda v: (v - B0) - ((v - B0) @ ax)[:, None] * ax * .9, ripple=lambda u, v, P: .0035 * (e(v, .97, .02) + e(v, .84, .014) + e(v, .80, .010) + .6 * e(v, .42, .02)) + (fbm(P, 30, 5, 2) - .5) * .003 - .008 * np.exp(-(((u - .3) / .05) ** 2 + ((v - .72) / .08) ** 2))); add(a); add(b)
    # wax that has run on it
    lip = [B0 + ax * .222 + side * math.cos(t) * .128 + np.array([0, 0, 1.]) * math.sin(t) * .128 for t in (2.2, 2.85, 3.05, 3.3, 4.2)]
    def drips(p):
        d = np.full(len(p), 9., np.float32)
        for k, q in enumerate(lip): l = (.05, .085, .035, .11, .05)[k]; d = smin(d, limb(p, q + V(0, .012, 0), q - V(0, l, 0), .0095, .0048), .008); d = smin(d, ball(p, q - V(0, l, 0), .0085), .006); d = smin(d, limb(p, q, q - ax.astype(np.float32) * .05 + (B0 + ax * .15 - q) * .16, .010, .005), .010)
        for t, l in ((-.15, .17), (.08, .10), (.22, .155), (1.5, .12)): q0 = B0 + ax * .11 + side * math.cos(t) * .078 + np.array([0, 0, 1.]) * math.sin(t) * .078; q1 = B0 + ax * (.11 + l * .7) + side * math.cos(t) * .118 + np.array([0, 0, 1.]) * math.sin(t) * .118; d = smin(d, limb(p, q0, q1, .011, .017), .020)
        return d
    v, f = sculpt(drips, (.1, .75, -.17), (.42, 1.26, .17), .0030); add(Piece(v, f, 'wax', None, None, 250, .8))
    # the blade
    c = np.array([(-.075, .742), (-.03, .770), (.03, .802), (.12, .842), (.23, .858), (.34, .842), (.44, .796), (.53, .722), (.60, .625), (.645, .51)]); ww = np.array([.030, .046, .058, .070, .076, .074, .066, .054, .036, .002]); tk = np.array([.012, .013, .013, .012, .0115, .011, .010, .009, .0075, .003]); K_ = 210; t = np.linspace(0, len(c) - 1, K_); it = lambda a: ndi.map_coordinates(a, [t], order=3, mode='nearest') if a.ndim == 1 else np.stack([it(a[:, k]) for k in range(a.shape[1])], 1); C_, w_, k_ = it(c), np.maximum(it(ww), .001), np.maximum(it(tk), .002); Tn = norm(np.gradient(C_, axis=0)); Nn = np.stack([-Tn[:, 1], Tn[:, 0]], 1)
    q = np.linspace(0, 1, 34); chip = np.zeros(K_); 
    for x, d_, s_ in ((60, .010, 2.2), (96, .006, 1.6), (101, .012, 2.0), (139, .007, 2.4), (171, .009, 1.8)): chip += d_ * np.exp(-((np.arange(K_) - x) / s_) ** 2)
    o_ = C_ + Nn * (w_ * .75)[:, None]; i_ = C_ - Nn * (w_ * 1.0 - chip)[:, None]; row = o_[:, None] * (1 - q)[None, :, None] + i_[:, None] * q[None, :, None]; h = np.where(q < .60, 1 - .30 * np.exp(-((q - .33) / .10) ** 2), np.maximum((1 - q) / .40, 0) ** .9) * smooth(0, .03, q + .012); z = k_[:, None] * h[None]; top, bot = np.dstack([row, z]), np.dstack([row, -z]); ring = np.concatenate([top, bot[:, ::-1][:, 1:-1]], 1); f = tri(quads(*ring.shape[:2], True)); v = ring.reshape(-1, 3); cap = [np.stack([np.full(ring.shape[1] - 2, s0), s0 + np.arange(1, ring.shape[1] - 1), s0 + np.arange(2, ring.shape[1])], 1) for s0 in (0, (K_ - 1) * ring.shape[1])]; f = np.concatenate([f, cap[0][:, ::-1], cap[1]]); vol = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum(); f = f if vol > 0 else f[:, ::-1]
    Q = np.concatenate([q, q[::-1][1:-1]]); m = np.zeros((len(v), 4), np.float32); m[:, 0] = np.tile(Q, K_); m[:, 1] = np.repeat(np.linspace(0, 1, K_), len(Q)); add(Piece(v, f, 'blade', None, m, 480, 1.35)); return out

# ------------------------------------------------------------------------------------------------ paint
def mark(x, y):
    """The order's mark, about 0.2 m across: a ring, the snuffer's bell coming down on a candle, three tears under it. Metres, y down. 1 inside."""
    r = np.hypot(x, y); d = np.minimum(np.abs(r - .092) - .0065, np.abs(r - .076) - .0018); w = np.interp(y, [-.052, -.046, -.030, -.012, -.006], [.0, .011, .014, .026, .032]); d = np.minimum(d, np.maximum(np.abs(x) - w, np.abs(y + .029) - .023)); d = np.minimum(d, np.maximum(np.abs(x) - .0032, np.abs(y + .072) - .022)); d = np.minimum(d, np.maximum(np.abs(x) - .0095, np.abs(y - .046) - .026))
    fl = np.hypot(x / .55, (y - .008) - .0) - .012; d = np.minimum(d, fl)
    for k in range(3): c = .118 + k * .034; d = np.minimum(d, np.hypot(x / .62, np.where(y < c, (y - c) * .55, y - c)) - .0095 + k * .0014)
    for a in range(12): t = a * np.pi / 6; q = np.abs(x * np.cos(t) - y * np.sin(t)); s = x * np.sin(t) + y * np.cos(t); d = np.minimum(d, np.maximum(q - .0035, np.abs(s - .106) - .008)) if a % 6 else d
    return smooth(.0018, -.0018, d)

def paint(M, tags):
    n = len(M.P); P, N, ao, K = M.P, M.N, M.ao, M.mask; T_ = np.array(tags + ['']); tag = T_[M.piece]; col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4))
    fine, mid, big = curve(M, 2.5), curve(M, 7), curve(M, 22); up = N[:, 1]; mix = lambda a, b, t: a + (np.asarray(b, np.float32) - a) * np.asarray(t)[:, None]; on = lambda *t: np.isin(tag, t)
    # --- madder wool
    for t in ('hood', 'mantle', 'tail', 'skirt'):
        b = on(t); p = P[b]; u, v, e = K[b, 0], K[b, 1], K[b, 2] * .06; f_, m_, g_ = fine[b], mid[b], big[b]; y = p[:, 1]
        c = np.broadcast_to(V(.058, .0025, .0052), p.shape).copy(); c = mix(c, V(.100, .0050, .0072), smooth(.35, .75, fbm(p, (7, 3.5, 7), 11))); c = mix(c, V(.026, .0022, .0052), smooth(.48, .76, fbm(p, (5, 3, 5), 15)) * .8); slub = fbm(np.stack([u * 60 if t != 'mantle' else u * 150, v * 7, 0 * u], 1), 1.0, 7, 3); c *= lerp(.72, 1.28, slub)[:, None]
        c *= lerp(.07, 1.0, smooth(-.70, .25, m_) * smooth(-.90, .15, g_))[:, None]; crest = smooth(.10, .75, m_) * smooth(.25, .7, fbm(p, 22, 21, 3)); c = mix(c, V(.150, .0145, .0140), crest * .6); wear = smooth(.3, .85, f_) * smooth(.45, .7, fbm(p, 30, 27, 3)); c = mix(c, V(.150, .034, .027), wear * .4)
        c = mix(c, V(.022, .016, .015), smooth(.55, .95, up[b]) * smooth(.45, .75, fbm(p, 13, 33)) * .5)                                     # ash that has settled
        # hem: a band turned under, two rows of stitches, one worn gold thread
        band = smooth(.031, .028, e); c = mix(c, c * V(.62, .62, .62), band); st = np.sin((u * (130 if t == 'mantle' else 60) + v * 45) * 6.283); seam = smooth(.0032, .0014, np.abs(e - .0275)); h[b] += -.0016 * seam + .0012 * band; row = smooth(.0062, .0036, np.abs(e - .0165)); live = smooth(.36, .56, fbm(p, 9, 41, 3)); gold = row * live; c = mix(c, V(.125, .062, .018), gold * lerp(.55, .8, (st > -.3))); metal[b] = np.maximum(metal[b], gold * .25); rough[b] = lerp(lerp(.82, .95, slub), .62, gold); h[b] += .0015 * gold * (st > -.3)
        fray = smooth(.007, .001, e); c = mix(c, V(.075, .024, .017), fray * .6 * smooth(.3, .6, fbm(p, 60, 3, 2)))
        if t == 'hood':   # a seam over the crown
            s = np.abs(p[:, 0] + .006 * np.sin(p[:, 2] * 40)); q = smooth(.0040, .0015, s) * (p[:, 1] > 1.60); h[b] -= .0022 * q; c = mix(c, c * .3, q * .8); q = smooth(.0022, .0012, np.abs(s - .010)) * (np.sin(p[:, 2] * 420) > -.2) * (p[:, 1] > 1.6) * live; c = mix(c, V(.17, .09, .027), q * .7)
        if t == 'tail':
            y_ = (v - .645) * 1.22; x_ = (u - .5) * np.interp(v, [0, .3, 1], [.30, .33, .47]); m = mark(x_ / 1.36, y_ / 1.36); worn = lerp(.55, 1.0, smooth(.28, .55, fbm(p, 24, 81, 3))) * lerp(.55, 1, smooth(-.5, .1, m_)); hatch = .8 + .2 * np.sin((x_ + y_) * 1900); c = mix(c, V(.36, .27, .14), m * worn * hatch * .95); metal[b] = np.maximum(metal[b], m * worn * .12); rough[b] = lerp(rough[b], .55, m * worn); h[b] += .0018 * m * worn
        if t in ('tail', 'skirt'):
            wick = y + (fbm(p, (16, 4, 16), 6, 3) - .5) * .34; mud = smooth(.40, .10, wick); c = mix(c, V(.013, .0085, .006), mud * .88); cl = mud * smooth(.45, .75, fbm(p, 34, 8, 3)); c = mix(c, V(.034, .024, .017), cl * .6); h[b] += cl * .0022; rough[b] = lerp(rough[b], .55, smooth(.30, .06, wick) * .6); sp = smooth(.72, .78, fbm(p, 34, 90, 2)) * smooth(.95, .4, y); c = mix(c, V(.010, .006, .005), sp * .7)
        c = c * lerp(.80, 1.50, smooth(-.25, .75, up[b]))[:, None]; stain = smooth(.50, .72, fbm(p, (4.5, 2.6, 4.5), 95, 4)); c = c * lerp(1, .55, stain)[:, None]
        if t == 'hood': c = c * lerp(.62, 1.08, smooth(1.52, 1.78, y))[:, None]
        if t == 'mantle': c = c * lerp(.60, 1.05, smooth(.10, .55, e / .06 + .25 * fbm(p, 14, 97)))[:, None]
        if t in ('tail', 'skirt'): c = c * lerp(.80, 1.30, smooth(.10, .75, y))[:, None]
        dr = smooth(.80, .82, fbm(p, (26, 13, 26), 71, 2)) * smooth(.60, .30, y) * .22 * (t in ('tail', 'skirt')); c = mix(c, V(.24, .19, .12), dr); rough[b] = lerp(rough[b], .32, dr); thin[b] = dr * .4; h[b] += dr * .0022
        h[b] += (fbm(p, 95, 2, 3) - .5) * .0020 + (fbm(p, (26, 14, 26), 5, 3) - .5) * .0035 * smooth(.02, .06, e + .02); col[b] = c
        b = on(t + '_in'); p = P[b]; c = mix(np.broadcast_to(V(.013, .0022, .0030), p.shape).copy(), V(.005, .0015, .002), fbm(p, 9, 2)); mud = smooth(.36, .10, p[:, 1] + (fbm(p, 9, 6) - .5) * .2) * (t in ('tail', 'skirt')); col[b] = mix(c, V(.022, .015, .011), mud); rough[b] = .95
    # --- dark wool, quilting
    b = on('cowl'); p = P[b]; c = mix(np.broadcast_to(V(.010, .010, .014), p.shape).copy(), V(.027, .026, .031), fbm(p, 14, 3)); c *= lerp(.22, 1.15, smooth(-.8, .3, mid[b]))[:, None]; c = mix(c, V(.060, .057, .058), smooth(.2, .8, fine[b]) * .5); col[b] = c; rough[b] = .94; rib = np.sin((p[:, 1] * 1.0 + .12 * ang(p)) * 900); h[b] = rib * .0006 + (fbm(p, 80, 3, 3) - .5) * .0022
    b = on('stole'); p = P[b]; u, v, e = K[b, 0], K[b, 1], K[b, 2] * .06; c = mix(np.broadcast_to(V(.008, .008, .012), p.shape).copy(), V(.020, .019, .023), fbm(p, 12, 3)); c *= lerp(.35, 1.1, smooth(-.8, .2, mid[b]))[:, None]; x_ = (u - .5) * .108; y_ = v * 1.17; g = smooth(.0032, .0018, np.abs(e - .010)); g = np.maximum(g, mark(x_ / .42, (y_ - .985) / .42)); g = np.maximum(g, smooth(.0045, .003, np.minimum(np.abs(y_ - .905), np.abs(y_ - 1.075))))
    for k, yy in enumerate((.56, .66, .76, .84)): q = np.minimum(np.maximum(np.abs(x_) - .0055, np.abs(y_ - yy - .010) - .017), np.hypot(x_ / .6, np.where(y_ < yy - .024, (y_ - yy + .024) * .5, y_ - yy + .024)) - .0085); q = np.minimum(q, np.maximum(np.abs(x_) - .017, np.abs(y_ - yy - .030) - .0028)); g = np.maximum(g, smooth(.0012, -.0008, q))
    fr = (v > .955); worn = smooth(.25, .55, fbm(p, 26, 55, 3)); c = mix(c, V(.24, .18, .095), g * lerp(.4, .95, worn)); c = mix(c, V(.10, .072, .036), fr * .7); low = smooth(.55, .28, p[:, 1] + (fbm(p, 12, 6) - .5) * .2); c = mix(c, V(.028, .020, .015), low * .55); col[b] = c; rough[b] = lerp(.92, .55, g); metal[b] = g * .1; h[b] = .0014 * g + (fbm(p, 90, 5, 2) - .5) * .0014
    b = on('stole_in'); col[b] = V(.012, .011, .013); rough[b] = .95
    b = on('trunk', 'sleeve', 'trousers'); p = P[b]; c = mix(np.broadcast_to(V(.012, .0115, .014), p.shape).copy(), V(.031, .028, .029), fbm(p, 16, 4)); c *= lerp(.22, 1.1, smooth(-.7, .3, mid[b]))[:, None]; c = mix(c, V(.065, .056, .050), smooth(.3, .9, fine[b]) * .5); col[b] = c; rough[b] = .9; h[b] = (fbm(p, 100, 5, 3) - .5) * .002
    b = on('mail'); p = P[b]; a = ang(p) * .17; y = p[:, 1]; s_ = .0105; row = np.floor(y / s_ * 1.25); qx = (a / s_ + .5 * (row % 2)); qx = (qx - np.round(qx)) * s_; qy = (y / s_ * 1.25 - row - .5) * s_ / 1.25; rr = np.hypot(qx, qy * .9); ring = smooth(.0026, .0010, np.abs(rr - .0040)); c = mix(np.broadcast_to(V(.006, .006, .008), p.shape).copy(), mix(np.broadcast_to(V(.12, .125, .14), p.shape).copy(), V(.055, .032, .02), smooth(.5, .75, fbm(p, 18, 3)) * .6), ring); col[b] = c * lerp(.4, 1.1, smooth(-.6, .3, mid[b]))[:, None]; metal[b] = ring * .9; rough[b] = lerp(.8, .42, ring); h[b] = ring * .0025
    # --- linen, leather
    b = on('wraps'); p = P[b]; c = mix(np.broadcast_to(V(.080, .062, .042), p.shape).copy(), V(.155, .130, .094), fbm(p, 20, 3)); c *= lerp(.18, 1.1, smooth(-.7, .25, mid[b]))[:, None]; c = mix(c, V(.024, .013, .009), smooth(.48, .72, fbm(p, 11, 9)) * .75); col[b] = c; rough[b] = .92; h[b] = (fbm(p, 130, 5, 2) - .5) * .0016
    for t, dark, light, edge, r in (('glove', (.030, .0165, .0115), (.070, .038, .023), (.170, .100, .058), .50), ('boot', (.022, .0135, .010), (.052, .031, .020), (.12, .075, .046), .60), ('belt', (.036, .019, .011), (.090, .048, .025), (.21, .125, .066), .45), ('pouch', (.040, .022, .013), (.105, .058, .032), (.22, .135, .075), .52), ('grip', (.026, .017, .012), (.070, .046, .032), (.17, .115, .075), .6)):
        b = on(t); p = P[b]; c = mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), fbm(p, 20, 5)); cr = ridge(p, 55, 9, 2); c *= lerp(.22, 1.1, smooth(-.7, .3, mid[b]))[:, None]; w = smooth(.12, .7, fine[b]) * lerp(.5, 1, smooth(.3, .6, fbm(p, 40, 8, 2))); c = mix(c, V(*edge), w * .8); rough[b] = lerp(r, r + .25, fbm(p, 30, 6)) - w * .08; h[b] = -smooth(.86, .97, cr) * .0014 + (fbm(p, 120, 7, 2) - .5) * .0010
        if t == 'boot': mud = smooth(.24, .03, p[:, 1] + (fbm(p, 20, 6) - .5) * .16); c = mix(c, V(.045, .032, .023), mud * .85); rough[b] = lerp(rough[b], .8, mud); h[b] += mud * (fbm(p, 60, 2, 3) - .5) * .004
        col[b] = c
    b = on('wraps', 'glove', 'boot', 'belt', 'pouch', 'grip'); q = on('wraps')[b]; col[b] *= np.where(q, 1, .62)[:, None]
    # --- metals
    def steel(b, dark, base, edge, r, rust=.5, scratch=1.0):
        p = P[b]; c = mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*base), smooth(.25, .7, fbm(p, 14, 3))); c *= lerp(.22, 1.05, smooth(-.7, .1, mid[b]))[:, None]; w = smooth(.12, .55, fine[b]) ; ru = smooth(.56, .74, fbm(p, 17, 61)) * smooth(.1, -.5, mid[b] - .2) * rust; c = mix(c, V(.075, .032, .016), ru); c = mix(c, V(*edge), w * .85); sc = (smooth(.955, .985, ridge(p, (22, 90, 60), 12, 1)) + smooth(.96, .985, ridge(p, (80, 18, 70), 18, 1))) * scratch; c = mix(c, V(*edge), sat(sc) * .45); col[b] = c; metal[b] = 1 - ru * .8; rough[b] = np.clip(r + (fbm(p, 24, 4) - .5) * .30 - w * .12 + ru * .4, .14, 1); h[b] = (fbm(p, 40, 9, 2) - .5) * .0016 - sat(sc) * .0005 + ru * (fbm(p, 120, 3, 2) - .5) * .002
    steel(on('plate'), (.048, .052, .062), (.115, .122, .140), (.36, .375, .41), .46); b = on('plate'); u, v = K[b, 0], K[b, 1]; g = smooth(.006, .002, np.abs(np.minimum(np.minimum(u, 1 - u) * .30, np.minimum(v, 1 - v) * .19) - .034)); col[b] = mix(col[b], V(.03, .028, .03), g * .85); h[b] -= g * .0012; b = on('plate_in'); col[b] = V(.02, .018, .018); rough[b] = .8
    steel(on('metal'), (.05, .05, .056), (.14, .14, .15), (.42, .42, .44), .40, .4, 0); steel(on('iron'), (.036, .037, .042), (.095, .098, .108), (.36, .37, .40), .42, .6, .5)
    steel(on('bell'), (.036, .029, .019), (.095, .075, .046), (.36, .31, .22), .42, .2, .8); b = on('bell'); v = K[b, 1]; soot = smooth(.62, .92, v + (fbm(P[b], 14, 4) - .5) * .5) * (v < .955); col[b] *= lerp(1, .35, soot)[:, None]; rough[b] += soot * .25; b = on('bell_in'); col[b] = mix(np.broadcast_to(V(.012, .010, .009), P[b].shape).copy(), V(.05, .042, .032), smooth(.85, 1, K[b, 1])); rough[b] = .9; metal[b] = .3
    steel(on('brass'), (.085, .046, .014), (.24, .140, .040), (.60, .41, .17), .34, 0, .3); steel(on('lamp'), (.034, .018, .006), (.105, .058, .017), (.42, .27, .10), .40, 0, .3); b = on('lamp'); q = P[b]; top = smooth(.58, .66, q[:, 1]) * smooth(.35, .65, fbm(q, 22, 3)); col[b] = mix(col[b], V(.018, .014, .011), top * .55); rough[b] += top * .2; metal[b] *= 1 - top * .5
    b = on('blade'); p, q, l = P[b], K[b, 0], K[b, 1]; dk = mix(np.broadcast_to(V(.045, .047, .056), p.shape).copy(), V(.110, .114, .126), fbm(p, 24, 3)); dk *= lerp(.4, 1.1, smooth(-.6, .2, mid[b]))[:, None]; br = mix(np.broadcast_to(V(.27, .28, .30), p.shape).copy(), V(.46, .475, .50), smooth(.3, .7, fbm(p, 22, 5, 3))); be = smooth(.585, .625, q); c = mix(dk, br, be); ln = smooth(.018, .008, np.abs(q - .565)); c = mix(c, V(.70, .72, .76), ln * .6 + smooth(.90, .985, q) * .9); w = smooth(.15, .6, fine[b]) * (q < .5); c = mix(c, V(.55, .57, .60), w * .8); st = smooth(.55, .8, fbm(p, 13, 77)) * (1 - be * .6); c = mix(c, V(.050, .030, .020), st * .6); col[b] = c; metal[b] = 1 - st * .3; rough[b] = np.clip(lerp(.46, .20, be) + st * .25 + (fbm(p, 30, 2) - .5) * .12, .13, 1); h[b] = (1 - be) * (fbm(p, 46, 9, 2) - .5) * .0030 - .0010 * smooth(.012, .005, np.abs(q - .10)) + be * (fbm(np.stack([l * 260, q * 2, 0 * q], 1), 1.0, 8, 2) - .5) * .0008
    # --- wood, wax, bone, glass
    b = on('wood'); p = P[b]; g = fbm(p, (90, 90, 6), 3, 3); c = mix(np.broadcast_to(V(.020, .011, .0065), p.shape).copy(), V(.058, .034, .019), g); c *= lerp(.45, 1.15, smooth(-.5, .4, fine[b]))[:, None]; col[b] = c; rough[b] = lerp(.72, .5, g); h[b] = (g - .5) * .0016
    b = on('wax', 'candles'); p = P[b]; c = mix(np.broadcast_to(V(.20, .150, .088), p.shape).copy(), V(.34, .285, .195), fbm(p, 24, 3)); c = mix(c, V(.17, .105, .050), smooth(.0, -.6, mid[b]) * .8); w = on('candles')[b] & (fine[b] > .55) & (fbm(p, 60, 2, 2) > .62); col[b] = c; rough[b] = .38; thin[b] = .25; k_ = on('candles')[b]; q = smooth(.10, .13, ((p - V(-.232, .985, -.120)) ** 2).sum(1) ** .5 - .02); c = mix(c, V(.05, .035, .022), smooth(.4, .7, fbm(p, 30, 8)) * .6 * k_); col[b] = c
    b = on('mask'); p = P[b]; eye, lip, tear, _ = K[b].T; c = mix(np.broadcast_to(V(.40, .365, .295), p.shape).copy(), V(.60, .565, .48), fbm(p, 16, 3)); c *= lerp(.30, 1.05, smooth(-.8, .15, mid[b]))[:, None]; crk = smooth(.965, .992, ridge(p + (fbm(p, 20, 2)[:, None] - .5) * .04, (14, 9, 14), 33, 1)) * (p[:, 0] > .005); c = mix(c, V(.035, .025, .02), crk * .85); c = mix(c, V(.020, .015, .015), np.maximum(eye, lip * .9)); c = mix(c, V(.030, .020, .020), tear * lerp(.55, 1, fbm(p, 40, 4, 2)) * .92); rim = smooth(.088, .066, p[:, 2]); c = mix(c, V(.08, .06, .045), rim * .7); col[b] = c; rough[b] = .48; h[b] = -crk * .0015 + (fbm(p, 60, 3, 2) - .5) * .0008
    b = on('glass'); p = P[b]; g = np.exp(-((p[:, 1] - .51) / .075) ** 2); streak = fbm(p, (30, 6, 30), 3, 3); col[b] = mix(np.broadcast_to(V(.55, .20, .045), p.shape).copy(), V(.95, .62, .26), g); glow[b] = lerp(.55, 1.0, g) * lerp(.8, 1.1, streak); rough[b] = .22; thin[b] = 0
    # --- sewn: hems, the hood's crown, sleeves (needle.py)
    import needle; me = sys.modules[__name__]; W = needle.Needle(P, N, tag, col, rough, h, texel(M), fine); ed = lambda i: K[i, 2] * .06; W.hem(('hood', 'mantle', 'skirt', 'tail'), (.185, .098, .045), .0285, ed, dark=.86); W.seam(('hood',), lambda p: np.where(p[:, 1] > 1.60, p[:, 0] + .006 * np.sin(p[:, 2] * 40), 9.), (.185, .098, .045), both=True, deep=.3)
    W.seam(('sleeve',), needle.arms(me), (.085, .075, .065)); W.hem(('cowl',), (.075, .070, .070), .020)
    return dict(colour=col, rough=np.clip(rough, .10, 1), metal=sat(metal), glow=sat(glow), thin=sat(thin), normal=bump(M, h), ao=np.clip(ao * lerp(.72, 1, smooth(-.7, .05, mid)), 0, 1))

# What she wears, as src/engine/worn.ts counts it (PARTS), one higher; 0 is what stays as it is. Every corner has its number in the file as _PART.
WORN = dict(hood=1, mantle=2, tail=2, skirt=2, glove=3, boot=4, lamp=5)
def loose(tag, v):
    """How freely a corner swings after her, 0..1: the hem most, the mantle's edge and the tails of the stole a little."""
    y = v[:, 1]; return dict(skirt=.85 * smooth(.95, .12, y), tail=.8 * smooth(1.2, .3, y), mantle=.45 * smooth(1.38, 1.05, y), stole=.9 * smooth(1.05, .35, y), candles=.3 * np.ones_like(y)).get(tag.replace('_in', ''), 0 * y)
def numbers(L, meta):
    o = np.zeros((len(L.v), 2), int)
    for k, m in enumerate(meta): i = L.piece == k; o[i, 0] = WORN.get(m[0].replace('_in', ''), 0); o[i, 1] = np.round(255 * np.clip(loose(m[0], L.v[i]), 0, 1))
    return o
BUTT = 6
def butt(L, jj, ww):
    """The lower end of the shaft, behind the hand, is a part of its own: in the second and third swing it goes through her shoulder, and the game leaves it out for that moment (src/engine/characters.ts)."""
    g, t = OLD.rest[OLD.index['weapon']], OLD.rest[OLD.index['tip']]; ax = (t - g) / np.linalg.norm(t - g); own = (jj[:, 0] == OLD.index['weapon']) & (ww[:, 0] > .9); f = L.f; far = own[f].all(1) & (((L.v[f].mean(1) - g) @ ax) < -.175)
    a = np.unique(f[far]); both = np.intersect1d(a, np.unique(f[~far])); new = np.arange(len(L.v)); new[both] = np.arange(len(both)) + len(L.v); f = f.copy(); f[far] = new[f[far]]; L.f = f
    for k in ('v', 'n', 'uv', 'piece'): setattr(L, k, np.r_[getattr(L, k), getattr(L, k)[both]])
    jj, ww = np.r_[jj, jj[both]], np.r_[ww, ww[both]]; jj[np.unique(f[far]), 2] = BUTT; print('the butt:', int(far.sum()), 'triangles'); return jj, ww
PARTS = {}
def part(name, *needs):
    def d(fn): PARTS[name] = (fn, needs); return fn
    return d
def get(name): return pickle.load(open(f'{T}/{name}.pkl', 'rb'))
def pieces(names=None): return [p for n in (names or PARTS) if os.path.exists(f'{T}/{n}.pkl') for p in get(n)[0]]
part('skirt')(skirt); part('tail', 'skirt')(tail); part('mantle', 'tail')(lambda G: mantle([thicken(G)])); part('hood')(lambda: (hood(), None))
part('stole', 'skirt')(lambda lay: (stole(lay), None))
for f_ in (cowl, under, limbs, belt, pauldron, clasp, mask, lantern, snuffer): part(f_.__name__)(lambda f_=f_: (f_(), None))

if __name__ == '__main__':
    what, more = (sys.argv[1] if len(sys.argv) > 1 else 'make'), sys.argv[2:]
    if what == 'make':
        for n in more or PARTS:
            t0 = time.time(); fn, needs = PARTS[n]; pickle.dump(fn(*[get(k)[1] for k in needs]), open(f'{T}/{n}.pkl', 'wb')); print(n, round(time.time() - t0), 's', sum(len(p.v) for p in get(n)[0]), 'fine corners', sum(len((p.low or fewer(p.v, p.f, p.tris))[1]) for p in get(n)[0]), 'triangles', flush=True)
    if what == 'clay':
        from clay import clay; red = (.22, .02, .02); clay(pieces(more or None), f'{T}/clay.png', colours=dict(skirt=red, tail=red, mantle=red, hood=red, cowl=(.05,.05,.06), stole=(.05, .05, .06), glass=(1, .6, .2), boot=(.07, .04, .03), glove=(.08, .05, .03), belt=(.08, .05, .03), trunk=(.06, .06, .07), sleeve=(.06, .06, .07)), tilt=(52, 12))
    if what in ('all', 'bake'):
        P = pieces(); S = int(os.environ.get('SIZE', 2048)); L = lay(P, S); M = bake(L, P, S); pickle.dump((L, M, [(p.tag, p.bones, p.weights) for p in P]), open(f'{T}/bake.pkl', 'wb'))
    if what in ('all', 'bake', 'paint', 'look', 'file'):
        L, M, meta = pickle.load(open(f'{T}/bake.pkl', 'rb')); P = [Piece(np.zeros((0, 3)), np.zeros((0, 3)), t, b) for t, b, _ in meta]
        for p, (_, _, w) in zip(P, meta): p.weights = None if w is None else (lambda v, w=w: WEIGHTS[w[0]](v, *w[1:]))
        if what == 'file': jj, ww = weights(L, P, OLD); jj, ww = butt(L, np.c_[jj, numbers(L, meta)], ww); file(NAME, L, jj, ww, OLD)
        elif what != 'look': t0 = time.time(); C = paint(M, [m[0] for m in meta]); print('paint', round(time.time() - t0), 's', flush=True); jj, ww = weights(L, P, OLD); jj, ww = butt(L, np.c_[jj, numbers(L, meta)], ww); ship(NAME, L, jj, ww, M, C, OLD, how=dict(color=(2048, 'etc1s'), normal=(1024, 'uastc'), surface=(1024, 'etc1s')))
        if what == 'look' or 'look' in more: look(NAME, L, f'{T}/look.png', w=640, h=860, tall=1.9, views=(200, 20, 110), spp=16)
