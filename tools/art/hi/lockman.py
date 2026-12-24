"""The Lockman, who kept the gates.   python3 tools/art/hi/lockman.py [sculpt extras bake paint poses]      then slim.py lockman

An oilskin with somebody very large in it: a cape that sheds the river, a storm hood come down over the eyes, a beard of tallow, a boat hook of nearly four metres to bring in whoever is going under.
What only some have (looks.ts): the coil of rope 1, weed on the shoulders 2, the ferry lantern 3, mussels on the hem 4, the short cape 5."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
from body import strands, two as two__
from riverfolk import *
NAME = 'lockman'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; rs = np.random.default_rng(7)
RF, LF = V(-.40, 1.30, .46), V(.17, 1.42, .52); D0 = norm(LF - RF); E = RF + D0 * 2.45; A0 = RF - D0 * 1.30; SIDE = norm(np.cross(D0, V(0, 1, 0))); UP_ = np.cross(SIDE, D0)
HC, BIG = V(0, 2.225, .185), 1.55
two_ = lambda m: two__(OLD.index, m)

# ------------------------------------------------------------------------------------------------ oilskin: it does not fold, it breaks
def breaks(q, f, seed): r = ridge(q, f, seed, 3); return .030 * (r - .62) + .016 * (ridge(q, f * 2.3, seed + 5, 2) - .6)
def rough_sheet(G, by, f, seed): v = G.reshape(-1, 3).astype(np.float32); u = norm(v * V(1, 0, 1)); return (v + u * (breaks(v * V(1, .8, 1), f, seed) * by)[:, None]).reshape(G.shape)
CAPE = [(2.13, -.01, .165, .150), (2.07, -.01, .33, .235), (2.00, -.015, .52, .325), (1.90, -.02, .665, .405), (1.70, -.03, .765, .485), (1.52, -.04, .815, .535), (1.40, -.045, .835, .560)]
COAT = [(1.98, -.02, .34, .22), (1.60, -.02, .39, .30), (1.24, -.01, .345, .300), (1.12, .0, .360, .320), (.80, .0, .440, .405), (.50, .0, .505, .485), (.33, .0, .540, .525)]
def cape():
    h = lambda th, u: .05 * np.cos(th * 2) - .05 * np.abs(np.sin(th * 5 + 1.3)) ** 3 + .10 * (fbm(u, 3.0, 5, 3) - .45) + .10 * smooth(.62, .9, ridge(u, 3.4, 8, 2)); G = rough_sheet(drape_(CAPE, 620, 210, 7, h, .85, 12), 1.3, 3.6, 3); v, f = net_of(G); slit = np.minimum.reduce([np.abs(turnback(np.arctan2(v[:, 0], v[:, 2]) - c)) * .7 - w * smooth(hh, hh - .30, v[:, 1]) for c, hh, w in ((2.2, 1.72, .035), (-1.9, 1.62, .045), (.62, 1.58, .03))]); f = f[~(slit < 0)[f].any(1)]; return Piece(*thick(v, f, .022, .0085), 'cape', None, None, 2500, .95)
def caplet():
    """A second, shorter one over it, buttoned at the throat."""
    P = [(2.17, .0, .165, .165), (2.10, -.01, .36, .265), (2.02, -.015, .56, .365), (1.93, -.02, .690, .440), (1.82, -.03, .745, .490)]; h = lambda th, u: .035 * np.cos(th * 2) - .03 * np.abs(np.sin(th * 4 + .4)) ** 3 + .05 * (fbm(u, 4, 25, 3) - .45); G = rough_sheet(drape_(P, 560, 110, 8, h, .5, 32), 1.0, 4.4, 13); v, f = net_of(G); return Piece(*thick(v, f, .020, .0085), 'caplet', ['chest', 'armL', 'armR', 'neck'], None, 900, .8)
def w_cape(v): lo = smooth(1.95, 1.55, v[:, 1]); back = smooth(-.05, -.28, v[:, 2]); side = smooth(.34, .66, np.abs(v[:, 0])) * (1 - back) * .8 * lo; return two_({'capeB': back * lo, 'armL': side * (v[:, 0] > 0), 'armR': side * (v[:, 0] <= 0), 'chest': 1 - back * lo - side})
def coat_():
    h = lambda th, u: .09 * (fbm(u, 3.0, 15, 3) - .5) - .08 * smooth(.6, .9, ridge(u, 3.4, 18, 2)); G = rough_sheet(drape_(COAT[1:], 520, 210, 9, h, .75, 52), 1.0, 4.2, 23); v, f = net_of(G); a = np.arctan2(v[:, 0], v[:, 2]); gone = (np.abs(turnback(a - .10)) * .45 < .012 + .07 * smooth(1.0, .35, v[:, 1])) & (v[:, 1] < 1.05); f = f[~gone[f].any(1)]; return Piece(*thick(v, f, .020, .0085), 'coat', None, None, 1500, .75)
def w_coat(v): t = smooth(-.20, .20, v[:, 2]); u = 1 - smooth(1.02, 1.2, v[:, 1]); s = 1 - smooth(1.2, 1.55, v[:, 1]); return two_({'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * s, 'chest': (1 - u) * (1 - s)})
def limbs(p):
    """Sleeves, a chest to hang them on, waders."""
    d = ball(p, (0, 1.70, -.03), (.36, .34, .26))
    for k in 'LR':
        s = 1 if k == 'L' else -1; A, B, C = J['arm' + k] - V(0, .08, 0), J['fore' + k], J['hand' + k]; M = lerp(B, C, .74); a = smin(limb(p, A, B, .135, .118), limb(p, B, M, .120, .126), .05); ax = norm(C - B); w = p - M; h = w @ ax; r = np.linalg.norm(w - h[:, None] * ax, axis=1); a = a - breaks(p, 6.5, 4 + s) * 1.3 * smooth(.02, .10, np.linalg.norm(p - M, axis=1)); a = smax(a, h - .02 - .03 * (noise(p, 12, s + 3) - .5), .008); cuff = np.maximum(np.abs(r - .122) - .014, np.abs(h + .035) - .050); a = smin(a, cuff, .01); a = smax(a, -np.maximum(r - .098, -h - .05), .008); d = np.minimum(d, a)
        l = smin(limb(p, J['leg' + k], J['shin' + k], .15, .125), limb(p, J['shin' + k], J['foot' + k] + V(0, .03, 0), .128, .108), .04) - breaks(p, 6.0, 14 + s) * 1.2 * smooth(.1, .25, p[:, 1]); F = J['foot' + k]; f = smin(limb(p, F + V(0, .02, 0), F + V(0, -.05, .0), .112, .108), limb(p, F + V(s * .005, -.055, .02), F + V(s * .015, -.062, .185), .095, .078), .05); f = smin(f, box(p, F + V(s * .008, -.118, .08), (.085, .018, .175), .012), .012); d = np.minimum(d, smin(l, f, .03))
    return smax(d, .002 - p[:, 1], .004)
def w_limbs(v):
    from hi import weights
    m = v[:, 1] > 1.02; j, w = np.zeros((len(v), 2), int), np.zeros((len(v), 2)); L = Low(); L.v = v[m]; L.piece = np.zeros(m.sum(), int); q = Piece(v, np.zeros((0, 3)), 'x', ['chest', 'armL', 'armR', 'foreL', 'foreR']); j[m], w[m] = weights(L, [q], OLD)
    for k in 'LR': n = ~m & ((v[:, 0] > 0) == (k == 'L')); j[n], w[n] = chain(OLD, ['foot' + k, 'shin' + k, 'leg' + k], lambda q: q[:, 1], [.10, .38, .86])(v[n])
    return j, w

# ------------------------------------------------------------------------------------------------ the hood, and what is in it
def hood(p):
    q = wax.turn(p, (0, 2.31, .05), pitch=14); a = np.arctan2(q[:, 0], q[:, 2]); d = ball(q, (0, .01, -.01), (.262, .275, .285)); d = smin(d, ball(q, (0, .13, -.02), (.175, .165, .190)), .06); d = smin(d, limb(p, (0, 2.10, .02), (0, 2.02, -.01), .205, .265), .09); d = d - breaks(p, 5.0, 8) * 1.1
    seam = np.exp(-(q[:, 0] / .010) ** 2) * (q[:, 1] > -.05); d = d - .006 * seam; peak = smax(ball(q, (0, .115, .215), (.215, .085, .195)), -ball(q, (0, .055, .225), (.200, .085, .200)), .01); d = smin(d, peak, .03)          # the peak has come down over the eyes
    open_ = ball(q, (0, -.075, .300), (.168, .215, .235)); d = smax(d, -open_, .014); d = smax(d, -ball(q, (0, -.03, .06), (.200, .205, .215)), .01); rim = np.abs(open_) + .0; d = np.where(np.abs(d) < .03, d - .010 * np.exp(-(rim / .016) ** 2), d); return smax(d, -(np.hypot(p[:, 0], p[:, 2] - .02) - .072 - .02 * (noise(p, 20, 3) - .5)) * np.where(p[:, 1] > 2.45, 1, 0) + np.where(p[:, 1] > 2.45, 0, -9), .008)
def _runs():
    from pour import Flow
    solid = lambda p: np.minimum(hood(p), smin(limb(p, (0, 2.10, .02), (0, 2.0, -.01), .22, .30), limb(p, (-.55, 1.93, -.02), (.55, 1.93, -.02), .10, .10), .1)); a = np.radians([10, 36, 62, 88, 121, 150, 171, 204, 232, 258, 291, 322, 344]); S = np.stack([np.sin(a) * .135, np.full(len(a), 2.60), .015 + np.cos(a) * .135], 1).astype(np.float32)
    for _ in range(50): S -= wax.grad(solid, S) * np.clip(solid(S), -.03, .03)[:, None] * .8
    P, R, t = wax.run_down(solid, S, length=.40, r0=.019, r1=.010, seed=77, step=.010, hang=.10, lift=.10); return wax.Beads(P, R * lerp(1.15, .85, sat(t)), .014)
RUNS = _runs()
BEARD = []
for x, l, r in ((-.125, .34, .024), (-.085, .52, .030), (-.040, .66, .033), (.004, .50, .030), (.050, .74, .034), (.092, .44, .028), (.128, .30, .022), (-.105, .24, .020), (.02, .36, .026)): BEARD.append([(x * .72, 2.110, .270, r * 1.3), (x * .95, 2.040, .330, r * 1.45), (x * 1.10, 1.96, .372, r * 1.15), (x * 1.22, 2.10 - l * .8, .415 + .02 * np.sin(x * 40), r * .75), (x * 1.24, 2.10 - l, .420, r * .62), (x * 1.24, 2.085 - l, .420, r * .98)])
BRD = wax.Beads(*strands(BEARD), .012)
def face(p):
    s, k = skull(p, HC, BIG, 14, 5, mouth=.040, gaunt=.8); d = s - .006 - .004 * fbm(p, (30, 6, 30), 4, 2); d = smin(d, limb(p, (0, 2.0, .05), (0, 2.16, .13), .10, .095), .04); an = np.arctan2(p[:, 0], p[:, 2] - .02); edge = 2.535 - .085 * np.abs(np.sin(an * 3.5 + .6 + .5 * np.sin(an * 2))) ** .6 - .05 * noise(np.stack([np.sin(an), 0 * an, np.cos(an)], 1), 2.4, 5); pour_ = smax(hood(p) - .017 - .006 * fbm(p, 14, 6, 2), edge - p[:, 1], .012); w = np.minimum(smin(RUNS(p), pour_, .02), BRD(p)); c = smin(limb(p, (0, 2.42, .0), (0, 2.615, .02), .150, .070), ball(p, (0, 2.545, .015), (.13, .05, .13)), .04); m = np.minimum(w, c); d = smin(d, m, .018); return crater(d, p, (0, 2.655, .02), .060), m, k
def shaft(p):
    q = p - RF; t = q @ D0; b, c = q @ UP_, q @ SIDE; r = np.hypot(b, c); R = np.interp(t, [-1.3, -.8, 0, .9, 1.9, 2.4], [.031, .037, .039, .037, .033, .033]); d = np.maximum(r - R - .0025 * np.sin(np.arctan2(b, c) * 3 + t * 4) - .003 * (fbm(np.stack([b * 40, t * 3, c * 40], 1), 1.0, 3, 3) - .5), np.maximum(-1.30 - t, t - 2.44)); wrap = np.maximum(np.abs(r - R - .004) - .008 - .003 * np.sin(t * 380), np.abs(t + .12) - .11); return np.minimum(d, np.minimum(wrap, np.maximum(np.abs(r - R - .004) - .008 - .003 * np.sin(t * 380), np.abs(t - .60) - .09)))
def hook(p):
    q = p - E; t, b, c = q @ D0, q @ UP_, q @ SIDE; r = np.hypot(b, c); d = np.maximum(r - .053 + .05 * smooth(-.32, -.36, t), np.maximum(-.34 - t, t))
    for x in (-.31, -.05): d = np.minimum(d, np.maximum(r - .062, np.abs(t - x) - .014))
    d = smin(d, np.maximum(limb(p, E - D0 * .05, E + D0 * .41, .043, .003), np.abs(c) - .030), .012); H = [E - D0 * .02, E + D0 * .09 - UP_ * .12, E + D0 * .06 - UP_ * .26, E - D0 * .10 - UP_ * .335, E - D0 * .27 - UP_ * .30, E - D0 * .37 - UP_ * .22]; R = [.042, .044, .042, .037, .027, .004]
    for i in range(5): d = smin(d, limb(p, V(*H[i]), V(*H[i + 1]), R[i], R[i + 1]), .010)
    for o in (.7, 1.5): d = np.minimum(d, np.maximum(np.abs(np.hypot(b, c) - .042) - .010, np.abs(t + o) - .03))
    d = np.minimum(d, np.maximum(np.hypot(*( (p - A0) @ UP_, (p - A0) @ SIDE)) - .040, np.abs((p - A0) @ D0 - .03) - .035)); return d - .003 * (fbm(p, 30, 5, 3) - .5)

# ------------------------------------------------------------------------------------------------ what only some have
def shell_():
    G = drape_(CAPE, 620, 210, 7, lambda th, u: .05 * np.cos(th * 2), .85, 12).reshape(-1, 3); tr = cKDTree(G); N = vnormals(*net_of(G.reshape(210, 620, 3))); N = N * np.sign((N * (G * V(1, 0, 1) + V(0, .15, 0))).sum(1))[:, None]
    def on(p): d, i = tr.query(p, workers=2); return ((p - G[i]) * N[i]).sum(1).astype(np.float32) - .024
    return on
def coil(on):
    L = []
    for q in range(3):
        o = .058 * q; K = np.array([(.30 - o, 2.03, .0), (.27 - o, 1.95, .34), (.05 - o, 1.68, .54), (-.20 - o, 1.42, .52), (-.44 - o * .5, 1.31, .28), (-.50 - o * .3, 1.28, -.12), (-.24 - o, 1.42, -.50), (.05 - o, 1.72, -.56), (.24 - o, 1.96, -.36)]); t = np.linspace(0, 9, 170, endpoint=False); i = np.floor(t).astype(int); f = t - i; g = lambda k: K[(i + k) % 9]; f = f[:, None]; c = .5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f ** 2 + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * f ** 3); c = c.astype(np.float32)
        for _ in range(18): c = c - wax.grad(on, c, .01) * np.clip(on(c) - .030, -.04, .04)[:, None] * .6
        c = ndi.gaussian_filter1d(c, 1.5, axis=0, mode='wrap'); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[c, c[:1]], axis=0), axis=1))]; u = np.arange(0, s[-1], .008); c = np.stack([np.interp(u, s, np.r_[c[:, k], c[0, k]]) for k in range(3)], 1); tn = norm(np.roll(c, -1, 0) - np.roll(c, 1, 0)); n1 = norm(np.cross(tn, V(.3, 1, .2))); n2 = np.cross(tn, n1)
        for k in range(3): a = u * 26 + k * 2.094; L.append(np.c_[c + (n1 * np.cos(a)[:, None] + n2 * np.sin(a)[:, None]) * .0165, np.full(len(c), .0185)])
    A = np.concatenate(L); v, f = biggest(*sculpt(wax.Beads(A[:, :3], A[:, 3], .003), A[:, :3].min(0) - .05, A[:, :3].max(0) + .05, .0068), 3, 800); return Piece(v, f, 'rope', ['chest'], None, 1450, .55)
def weed(on):
    def mat(p):
        o = on(p) + .004; q = p + (noise(p, 5, 31)[:, None] - .5) * .14; an = np.arctan2(p[:, 0], p[:, 2] * 1.5); st = np.stack([np.sin(an) * 9, p[:, 1] * 3.0, np.cos(an) * 9], 1) + (noise(p, 7, 3)[:, None] - .5) * .9; g = fbm(st, 1.0, 33, 3); low = 1.62 + .22 * fbm(np.stack([np.sin(an), 0 * an, np.cos(an)], 1), 3.2, 6, 3) - .22 * noise(st * V(1.6, 0, 1.6), 1.0, 9); return np.maximum(np.abs(o - .012) - .012 - .012 * (g - .4), np.maximum(low - p[:, 1], np.maximum(p[:, 1] - 2.06, np.maximum((.44 - g) * .25, (np.cos(an - 2.6) * -1 - .35) * .1))))
    v, f = biggest(*sculpt(mat, (-.95, 1.25, -.75), (.95, 2.12, .70), .0085), 14, 400); return Piece(v, f, 'weed', None, None, 1500, .55)
def mussels():
    """Whatever stands in the river long enough is built on: mussels in clumps along the hem and on one shoulder."""
    G = drape_(COAT[1:], 520, 210, 9, lambda th, u: 0 * th, .75, 52).reshape(-1, 3); G = G[(G[:, 1] > .42) & (G[:, 1] < .80)]; C = G[rs.integers(0, len(G), 9)]; pts, ax, n = [], [], []
    for c in C:
        for _ in range(rs.integers(6, 13)): i = np.argmin(np.linalg.norm(G - (c + rs.normal(0, .045, 3)), axis=1)); o = norm(G[i] * V(1, 0, 1)); pts.append(G[i] + o * rs.uniform(.014, .032)); ax.append(norm(rs.normal(0, .6, 3) + V(0, -.8, 0) + o * .6)); n.append(norm(np.cross(ax[-1], rs.normal(0, 1, 3))))
    pts, ax, n = map(np.array, (pts, ax, n)); tr = cKDTree(pts)
    def f(p):
        d, i = tr.query(p, k=4, workers=2); out = np.full(len(p), 9., np.float32)
        for k in range(4): q = p - pts[i[:, k]]; a = (q * ax[i[:, k]]).sum(1); b = (q * n[i[:, k]]).sum(1); c = np.linalg.norm(q - a[:, None] * ax[i[:, k]] - b[:, None] * n[i[:, k]], axis=1); w = .021 * (1 - .45 * np.clip(a / .038, -1, 1)); out = np.minimum(out, (np.sqrt((a / .040) ** 2 + (c / w) ** 2 + (b / .0125) ** 2) - 1) * .0125)
        return out
    v, f_ = sculpt(f, pts.min(0) - .06, pts.max(0) + .06, .0058); return Piece(v, f_, 'mussels', None, None, 1050, .6)
def lantern():
    o = J['lamp']; q0 = o - V(0, .40, 0)
    def f(p):
        q = p - q0; r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; a = np.arctan2(q[:, 0], q[:, 2]); d = np.minimum(np.maximum(r - .088, np.abs(y - .014) - .016), np.maximum(r - .092 + 1.1 * np.maximum(y - .215, 0), np.maximum(.200 - y, y - .275))); d = np.minimum(d, np.maximum(r - .058, np.maximum(-y, y - .21))); c = np.abs(turnback(a * 4)) / 4 * .078; d = np.minimum(d, np.maximum(np.hypot(c, r - .078) - .0075, np.abs(y - .11) - .10)); d = np.minimum(d, np.hypot(r - .080, y - .115) - .006); d = np.minimum(d, np.hypot(np.hypot(q[:, 0], y - .315) - .042, q[:, 2]) - .0065); return np.minimum(d, limb(p, q0 + V(0, .355, 0), o + V(-.02, .03, 0), .010, .010))
    return Piece(*sculpt(f, q0 - .13, o + .08, .0050), 'lantern', ['lamp'], None, 620, .8)
def extras(): on = shell_(); P = [coil(on), weed(on), mussels(), lantern(), caplet()]; print([(p.tag, len(p.f)) for p in P], flush=True); return P

def make():
    P = []; t0 = time.time(); m4 = lambda *a: np.stack([*a, *[0 * a[0]] * (4 - len(a))], 1)
    def add(field, lo, hi_, step, tag, tris, density=1.0, bones=None, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 500); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0), flush=True)
    add(lambda p: face(p)[0], (-.46, 1.28, -.46), (.46, 2.74, .56), .0070, 'face', 2300, 1.4, ['head', 'chest'], lambda q: (lambda h: m4(smooth(.012, .0, h[1]), h[2] * (1 - smooth(.0, -.01, .012 - h[1]))))(face(q)), 3)
    add(hood, (-.42, 1.76, -.42), (.42, 2.62, .58), .0068, 'hood', 1250, 1.2, ['head', 'neck'])
    for g in (cape, coat_): P.append(g()); print(P[-1].tag, len(P[-1].f), round(time.time() - t0), flush=True)
    add(limbs, (-.86, -.01, -.36), (.86, 2.10, .62), .0085, 'limbs', 1500, .7, None, None, 3)
    def h2(p):
        a, n = fist(p, LF, D0, J['handL'], 2.05, .045); b, m = fist(p, RF, D0, J['handR'], 2.05, .045); q = np.minimum(a, b)
        for k in 'LR': q = smin(q, limb(p, lerp(J['fore' + k], J['hand' + k], .55), J['hand' + k], .075, .064), .02)
        return q, np.minimum(n, m)
    add(lambda p: h2(p)[0], (-.66, 1.10, .16), (.44, 1.66, .68), .0056, 'hands', 1500, 1.1, ['handL', 'handR', 'foreL', 'foreR'], lambda q: m4(smooth(.005, -.002, h2(q)[1])), 2)
    lo, hi2 = np.minimum(A0, E) - .10, np.maximum(A0, E) + .10; add(shaft, lo, hi2, .0075, 'pole', 420, .45, ['weapon']); add(hook, np.minimum(A0, E) - .10, E + V(.50, .45, .15), .0072, 'hook', 900, .8, ['weapon'], None, 4)
    F = J['flame']; add(lambda p: limb(p, F + V(0, -.075, 0), F + V(.004, .012, 0), .013, .008), F - .1, F + .06, .0045, 'wick', 24, .8, ['head']); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); return P

def paint(M, tags):
    X = Paint(M, tags); P = X.P; F = J['flame'] - V(0, .03, 0)
    b = X.at('face'); w, dark = M.mask[b].T[:2]; s, sr, sh = X.flesh(b, big=1.6); wx, wr, wh, soot, gl = X.tallow(b, F, .17, 3, (.56, .55, .44), (.33, .31, .21), (.065, .050, .028)); c = lerp(s, wx, w[:, None]); c = mixc(c, V(.004, .006, .007), smooth(.15, .7, dark) * .97); X.put(b, c, lerp(sr, wr, w), lerp(sh, wh, w), lerp(.10, .42, w)); X.glow[b] = gl * w
    def oil(b, seed, tar, skin, edge, low=.6):
        """Oilskin: linseed gone black, amber where it is worn through, a hundred small cracks, salt where water dried."""
        p = P[b]; g = fbm(p, 5, seed, 4); worn = smooth(.10, .75, X.mid[b] * .65 + X.wide[b] * .5 + (fbm(p, 16, seed + 2, 3) - .5) * .7); c = lerp(V(*tar), V(*skin), smooth(.35, .72, g)[:, None]); c = mixc(c, V(*edge), worn * .75); c = c * lerp(.18, 1.1, smooth(-.7, .3, X.wide[b] * .6 + X.mid[b] * .5))[:, None]; q = p + (noise(p, 9, 3)[:, None] - .5) * .06; cr = smooth(.09, .02, np.subtract(*cells(q, 15, seed)[::-1])) * smooth(.40, .62, fbm(p, 6, seed + 7, 3)); c = mixc(c, np.asarray(V(*edge)) * 1.25, cr * .35); salt = smooth(.60, .78, fbm(p, (9, 3, 9), seed + 13, 4)); c = mixc(c, V(.115, .125, .115), salt * .30); y = p[:, 1] + (fbm(p, (6, 3, 6), 8, 3) - .5) * .5; mud = smooth(low, low - .5, y); c = mixc(c, V(.050, .046, .030), mud * .8)
        run_ = smooth(.55, .85, fbm(p, (30, 2.4, 30), seed + 2, 3)); return c, np.clip(.24 + .22 * worn + .16 * salt + mud * .25 - run_ * .10 + (g - .5) * .12, .12, .9), (g - .5) * .005 - cr * .0026 + (fbm(p, 40, 5, 3) - .5) * .0016
    X.put(b := X.at('cape'), *oil(b, 3, (.010, .013, .011), (.034, .035, .020), (.135, .100, .040)), .06); X.put(b := X.at('caplet'), *oil(b, 13, (.014, .013, .008), (.046, .036, .016), (.165, .110, .038)), .06); X.put(b := X.at('hood'), *oil(b, 23, (.013, .013, .009), (.042, .036, .018), (.155, .108, .040)), .06); X.put(b := X.at('coat'), *oil(b, 33, (.009, .012, .011), (.026, .030, .022), (.095, .078, .038), .85), .04); X.put(b := X.at('limbs'), *oil(b, 43, (.010, .010, .009), (.026, .024, .018), (.080, .062, .034), .5), .03)
    for t in ('cape', 'coat', 'hood', 'caplet'): b = X.at(t); q = P[b]; mid = V(0, 2.28, .06) if t == 'hood' else V(0, 0, 0); inn = (X.N[b] * ((q - mid) * (V(1, 1, 1) if t == 'hood' else V(1, 0, 1)))).sum(1) < -.012; X.col[b] *= np.where(inn, .28, 1)[:, None]; X.rough[b] = np.where(inn, .8, X.rough[b])
    b = X.at('hood'); d = np.linalg.norm((P[b] - V(0, 2.56, .02)) * V(1, .5, 1), axis=1); burnt = smooth(.17, .10, d + (fbm(P[b], 20, 4) - .5) * .05); X.col[b] = mixc(X.col[b], V(.012, .010, .009), burnt * .9); X.rough[b] = lerp(X.rough[b], .85, burnt)
    b = X.at('hands'); c, r, h = X.flesh(b, big=1.8); c = mixc(c, V(.10, .115, .11), M.mask[b][:, 0] * .7); X.put(b, c, r, h, .10)
    b = X.at('pole'); c, r, h = X.wood(b, D0, 3, (.030, .024, .016), (.145, .115, .072)); t = (P[b] - RF) @ D0; wr_ = np.maximum(smooth(.125, .105, np.abs(t + .12)), smooth(.10, .085, np.abs(t - .60))); rc, rr, rh = X.rope(b, 4); c = lerp(c, rc, wr_[:, None]); c = mixc(c, V(.016, .020, .014), smooth(1.2, 2.3, t) * .75); X.put(b, c, lerp(r, .7, wr_), h * (1 - wr_), 0)
    b = X.at('hook'); c, r, h, me = X.iron(b, 5, .30, .5); X.put(b, c, r, h, 0, me)
    if len(tags) > 9:
        b = X.at('lantern'); c, r, h, me = X.iron(b, 15, .4, .1); g = smooth(.35, .6, fbm(P[b], 26, 9, 3)); c = lerp(V(.060, .040, .018), V(.075, .155, .125), g[:, None]) * lerp(.3, 1.2, smooth(-.6, .3, X.mid[b]))[:, None]; q = P[b] - J['lamp'] + V(0, .40, 0); glass = (np.hypot(q[:, 0], q[:, 2]) < .062) & (q[:, 1] > .03) & (q[:, 1] < .20); c = np.where(glass[:, None], V(.020, .034, .034), c); X.put(b, c, np.where(glass, .12, .6), h * .7, 0, np.where(glass, 0, .5 * (1 - g)))
        X.put(b := X.at('rope'), *X.rope(b, 9), 0); X.put(b := X.at('weed'), *X.weed(b), .3); b = X.at('mussels'); g = noise(P[b], 45, 3); c = lerp(V(.010, .012, .022), V(.055, .062, .095), smooth(.4, .8, g)[:, None]); c = mixc(c, V(.26, .27, .26), smooth(.45, .95, X.cv[b]) * .6); X.put(b, c, .26, (fbm(P[b], 120, 4, 2) - .5) * .0012, 0)
    b = X.at('wick'); X.col[b] = V(.012, .010, .009); X.rough[b] = .95; X.glow[b] = smooth(F[1], F[1] + .04, P[b][:, 1]); return X.out()
def w_hip(v): return w_coat(v)
WEIGHTS = dict(cape=w_cape, coat=w_coat, limbs=w_limbs, weed=w_cape, mussels=w_coat)
PART = dict(rope=1, weed=2, lantern=3, mussels=4, caplet=5)
def loose(tag, v): y = v[:, 1]; return dict(cape=.35 * smooth(1.8, 1.4, y), coat=.5 * smooth(1.0, .35, y), weed=.4 * smooth(1.9, 1.5, y), mussels=.5 * smooth(1.0, .35, y), caplet=.12 * smooth(2.0, 1.8, y)).get(tag, 0 * y)
CLAY = dict(face=(.5, .48, .38), hands=(.45, .47, .44), cape=(.07, .07, .045), caplet=(.10, .08, .04), hood=(.10, .08, .04), coat=(.05, .055, .045), limbs=(.04, .04, .035), pole=(.2, .16, .1), hook=(.1, .12, .11), rope=(.25, .2, .12), weed=(.05, .06, .03), mussels=(.03, .035, .06), lantern=(.1, .2, .16))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('hit', .4), ('attack', .3), ('attack', .53), ('attack', .7), ('attack2', .3), ('attack2', .5), ('stuck', .4), ('alert', .6), ('death', .4), ('death', 1), ('sit', 1)]
if __name__ == '__main__': go(dict(face=2000, hood=950, cape=1900, coat=1100, limbs=850, hands=1200, pole=260, hook=620, rope=1150, weed=1100, mussels=760, lantern=480, caplet=640), 1.72, NAME=NAME, OLD=OLD, T=T, make=make, clay=lambda p: CLAY.get(p.tag, (.02, .02, .02)), paint=paint, WEIGHTS=WEIGHTS, SHOTS=SHOTS, tall=2.7, extras=extras, part=PART, loose=loose)
