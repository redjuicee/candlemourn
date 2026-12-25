"""Osmer, Who Keeps Her: the abbot under eleven years of other people's candles.   python3 tools/art/hi/osmer.py [sculpt [piece,piece]|grey|bake|paint|film|all]

A cope gone black, its gold bands tarnished, under wax that has run from his crown to the floor and set there; put-out candles grow out of his
shoulders and his train; a child's blanket lies over his left arm, still in the shape of whoever was in it. The wax over his face is a piece of
its own (`mask`, part 1): the game leaves it off for the last part of the fight, and the man is underneath. Pieces are kept in /tmp/hi_osmer."""
import math, os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, tone, fitted, WAX, IRON
NAME = 'osmer'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; UP = V(0, 1, 0); pi = np.pi
two = lambda m: body.two(ID, m)
def wrap(a): return np.angle(np.exp(1j * a))

# ------------------------------------------------------------------------------------------------ the cope: a sheet round him, folds and wax pressed out of it
PROF = np.array([(2.02, .33, .26, -.03), (1.72, .35, .29, .0), (1.45, .37, .32, .01), (1.18, .405, .365, .0), (.86, .475, .445, .0), (.55, .585, .565, -.02), (.29, .73, .725, -.055), (.16, .85, .85, -.09), (.085, 1.0, .99, -.13), (.050, 1.13, 1.11, -.18), (.030, 1.24, 1.22, -.22), (.012, 1.31, 1.29, -.25)])
FLOORS = 7.0          # from this row of PROF on it lies on the floor
def arches(a, seed, n, w, l, far=.35):
    """Runs beside one another round him: how far down each angle hangs, as if poured: arches between, round ends."""
    g = np.random.default_rng(seed); L = np.zeros_like(a)
    for k in range(n): c = (k + g.uniform(-far, far)) / n * 2 * pi; hw = g.uniform(*w); ll = g.uniform(0, 1) ** 1.7 * (l[1] - l[0]) + l[0]; x = np.abs(wrap(a - c)) / hw; L = np.maximum(L, ll * np.sqrt(np.maximum(1 - x ** 2.6, 0)) ** .7)
    return L
def opening(y): return .115 + .20 * smooth(1.5, .1, y)
def make_robe():
    n, m = 1000, 560; th = np.arange(n) / n * 2 * pi - pi; k0 = np.linspace(0, len(PROF) - 1, m); A = th[None].repeat(m, 0); K = k0[:, None].repeat(n, 1); u = np.stack([np.sin(A), 0 * A, np.cos(A)], -1).reshape(-1, 3)
    y, x, z, c = [ndi.gaussian_filter1d(np.interp(k0, np.arange(len(PROF)), PROF[:, i]), 12, mode='nearest')[:, None] for i in range(4)]; o = smooth(5.8, 11, K); back = np.maximum(-np.cos(A), 0) ** 1.6; lob = fbm(u, 1.7, 8, 2).reshape(m, n); lob2 = arches(th + .35 * np.sin(th * 2 + 1), 9, 11, (.14, .30), (.4, 1))
    ex = o * (.55 * (lob - .5) + .16 * (lob2 - .4)); tr = o * back * .62 + smooth(3, 8.5, K) * back * .10; B = np.stack([np.sin(A) * (x + ex), y + 0 * A, np.cos(A) * (z + ex + tr) + c], -1)
    def normal(P): du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); return norm(np.cross(du, dv) * -1)
    N = normal(B); N = N * np.sign((N * np.stack([np.sin(A), .3 + 0 * A, np.cos(A)], -1)).sum(-1, keepdims=True)); step = np.linalg.norm(np.gradient(B, axis=0), axis=-1).mean(1); S = np.cumsum(step); s = S[:, None] + 0 * A; X, Y, Z = B[..., 0], B[..., 1], B[..., 2]
    # folds: uneven, hung from the shoulders, new ones opening further down, and heaped where they reach the floor
    rs = np.random.default_rng(5); q = np.stack([np.sin(A) * 1.3, s * .55, np.cos(A) * 1.3], -1).reshape(-1, 3); warp = (fbm(q, 1.5, 3, 2).reshape(m, n) - .5)
    def folds(cnt, seed, wob): g = np.random.default_rng(seed); w = np.cumsum(g.uniform(.45, 1.55, cnt)); w = w / w[-1] * 2 * pi - pi; ph = np.interp(wrap(A + warp * wob), np.r_[-pi, w], np.arange(cnt + 1)); f = np.abs(np.sin(ph * pi)); am = np.r_[g.uniform(.55, 1.25, cnt), 1][np.floor(ph).astype(int).clip(0, cnt - 1)]; return (f ** .62) * am
    f1, f2 = folds(15, 4, .55), folds(27, 11, .8); down = smooth(1.75, .35, Y); d = (.010 + .088 * down) * (f1 - .55) * (1 - .45 * o) + (.030 * smooth(1.0, .25, Y)) * (f2 - .5) + o * .026 * (ridge(np.stack([X, 0 * X, Z], -1).reshape(-1, 3), (3.4, 1, 3.4), 6, 2).reshape(m, n) - .55)
    # in front it stands open over a linen alb
    X0 = opening(Y); front = (Z > 0) | (Y > 1.75) & (np.cos(A) > 0); inn = smooth(.012, -.018, np.abs(X) - X0 - .02 * np.sin(Y * 9)) * (np.cos(A) > 0); alb = .5 + .5 * np.sin(X / X0 * 6 + 1.3 * np.sin(Y * 2.2) + warp * 7); roll = np.exp(-((np.abs(X) - X0 - .018) / .017) ** 2) * (np.cos(A) > 0); d = lerp(d, d * .15 - .040 + .020 * down * (alb ** .7 - .5), inn) + .016 * roll * smooth(.05, .3, Y)
    band_b = smooth(.100, .092, np.abs(X)) * (np.cos(A) < 0); band_f = smooth(.118, .110, np.abs(np.abs(X) - X0 - .066) * 2) * (np.cos(A) > 0); band = np.maximum(band_b, band_f) * (1 - inn); d = d + .006 * band
    # the wax: poured from the shoulders in heavy runs, risen from the floor into the folds
    L = .30 + arches(th, 21, 11, (.10, .22), (.10, 1.75), .3); L = np.where(np.abs(wrap(th)) < .34, np.minimum(L, .30 + .30 * np.abs(wrap(th)) / .34), L); wob = (noise(np.stack([np.sin(A) * 4, s * 2.6, np.cos(A) * 4], -1).reshape(-1, 3), 1, 5).reshape(m, n) - .5) * .16; col = ((A + wob * smooth(.2, 1, s) + pi) / (2 * pi) * n).astype(int) % n; Ld = L[col]; top = s < Ld
    rise = .10 + .30 * arches(th + .05, 33, 23, (.05, .15), (.10, 1), .35); foot = Y < rise * (.75 + .5 * noise(u, 6, 3).reshape(m, n)) + .03; w = top | foot; per = np.concatenate([w, w, w], 1); rr = np.linalg.norm(np.stack([X, Z - c], -1), axis=-1).mean(1)
    D = np.minimum(ndi.distance_transform_edt(per, sampling=(S[-1] / m, .55 * 2 * pi / n))[:, n:2 * n], .4); thick_ = np.where(foot & ~top, .030, .036) * np.sqrt(sat(D / .045) * (2 - sat(D / .045))); run = fbm(np.stack([np.sin(A) * 9, s * .9, np.cos(A) * 9], -1).reshape(-1, 3), 1, 12, 3).reshape(m, n)
    lipd = np.exp(-((S[-1] - s) / .10) ** 2); W = thick_ * (.85 + .4 * run) + (D > 0) * .012 * smooth(.02, .2, D) * (run - .45) + .035 * lipd * (D > 0); W = ndi.gaussian_filter(W, 1.2, mode=('nearest', 'wrap'))
    cloth_f = d * lerp(1, lerp(.50, .30, o), sat(D / .08)); P = B + N * (cloth_f + W)[..., None]; P = ndi.gaussian_filter(P, (1.0, 1.0, 0), mode=('nearest', 'wrap', 'nearest')); P[..., 1] = np.maximum(P[..., 1], .006 + .035 * smooth(0, .12, S[-1] - s)); P[-1, :, 1] = 0; P[-2, :, 1] = np.minimum(P[-2, :, 1], .02)
    i = np.arange(m - 1)[:, None] * n + np.arange(n)[None]; j = np.arange(m - 1)[:, None] * n + (np.arange(n)[None] + 1) % n; q = np.stack([i, i + n, j + n, i, j + n, j], -1).reshape(-1, 3); v = P.reshape(-1, 3); nn = vnormals(v, q)
    if (nn * N.reshape(-1, 3)).sum(1).mean() < 0: q = q[:, ::-1]
    mk = np.stack([smooth(.0, .012, D), inn, band, sat(s / S[-1])], -1).reshape(-1, 4); np.savez(f'{T}/robe_sheet.npz', v=v, f=q); return Piece(v, q, 'robe', None, mk, 4700, .80)

# ------------------------------------------------------------------------------------------------ shoulders
def trunk(p):
    s = mirrored(p); d = ball(p, (0, 2.02, -.03), (.44, .42, .32)); d = smin(d, limb(s, (0, 2.30, -.05), (.40, 2.17, -.05), .215, .185), .10); d = smin(d, limb(p, (0, 2.28, -.04), (0, 2.46, .05), .20, .150), .08); return smin(d, ball(p, (0, 2.20, -.17), (.36, .24, .20)), .10)          # he stoops: a hump behind the neck
STUBS = [(.36, 2.30, -.12, .27, .050), (.47, 2.24, -.03, .15, .055), (.27, 2.36, -.22, .17, .046), (.53, 2.13, -.13, .20, .042), (.42, 2.18, -.24, .10, .052), (.40, 2.27, .06, .09, .046),
         (-.34, 2.32, -.14, .14, .052), (-.46, 2.24, -.06, .30, .047), (-.28, 2.36, -.24, .24, .044), (-.52, 2.12, -.16, .12, .050), (-.40, 2.26, .05, .17, .040), (.10, 2.40, -.31, .14, .050), (-.09, 2.39, -.32, .25, .046), (.0, 2.27, -.39, .10, .052)]
def stub_line(x, y, z, h, r): b = V(x, y - .07, z); ax = norm(V(x * .42, 1, (z + .04) * .55)); return b, b + ax * (h + .07), ax
def candle_field(b, t, ax, r, k):
    def f(p):
        q = p + (noise(p, 17, 90 + k)[:, None] - .5) * .010; h = (p - t) @ ax; d = limb(q, b, t + ax * .03, r * 1.14, r * .97); o = p - t - h[:, None] * ax; an = np.arctan2(o[:, 0], o[:, 2]); d = d - .006 * smooth(.62, .85, noise(np.stack([np.sin(an) * 1.6, 0 * an + k, np.cos(an) * 1.6], 1), 2.4, k)) * smooth(-.16, -.01, h)
        d = smax(d, h - .010 * np.sin(an + k) - .006 * np.sin(an * 3 + k), .010); return smax(d, -ball(p, t + ax * .012, (r * .72, r * .62, r * .72)), .008)
    return f
def low_edge(p): a = np.arctan2(p[:, 0], p[:, 2]); return 1.98 - .10 * np.cos(a * 2) + .055 * np.sin(a * 5 + 1) + .035 * np.sin(a * 9 + 2) + .02 * np.sin(a * 17)
def make_mantle():
    C = [candle_field(*stub_line(*c)[:2], stub_line(*c)[2], c[4], i) for i, c in enumerate(STUBS)]
    def cands(p): d = np.full(len(p), 9., np.float32); [np.minimum(d, f(p), out=d) for f in C]; return d
    rs = np.random.default_rng(8); n = 40; a = np.arange(n) / n * 2 * pi + rs.uniform(-.09, .09, n); st = np.stack([np.sin(a) * .46, 2.20 + rs.uniform(-.08, .10, n), np.cos(a) * .33 - .04], 1).astype(np.float32)
    for _ in range(40): st -= wax.grad(trunk, st) * np.clip(trunk(st), -.05, .05)[:, None] * .8
    P, R, t = wax.run_down(trunk, st, length=.46, r0=.037, r1=.018, seed=12, step=.009, hang=.34, lift=.02); R = R * lerp(1.1, .85, sat(t / 2)); keep = ~((np.abs(P[:, 0]) < .20) & (P[:, 2] > .1) & (P[:, 1] < 2.12)); B = wax.Beads(P[keep], R[keep], .014)
    def coat(p): return smooth(-.03, .05, p[:, 1] - low_edge(p))
    flow = lambda p: fbm(p, (11, 1.5, 11), 4, 3)
    def skin(p): c = coat(p); return trunk(p) - .058 * c * (.10 + 1.45 * flow(p)) + .014 * (1 - c) * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 17 + p[:, 1] * 6) * .5
    f_ = lambda p: smin(smin(skin(p), B(p), .022), cands(p), .030); cut = lambda p: smax(f_(p), 1.70 - p[:, 1] - 9 * (B(p) < .03), .01)
    v, f = biggest(*sculpt(lambda p: np.where((p[:, 1] < 1.74) & (B(p) > .012), np.maximum(f_(p), 1.70 - p[:, 1]), f_(p)), (-.80, 1.28, -.72), (.80, 2.78, .52), .0072)); q = v.astype(np.float32); cd = cands(q)
    top = np.zeros(len(q)); 
    for c in STUBS: b, tt, ax = stub_line(*c); top = np.maximum(top, smooth(c[4] * .85, c[4] * .35, np.linalg.norm(q - tt - ax * .004, axis=1)))
    mk = np.stack([np.maximum(np.maximum(coat(q), smooth(.012, .0, B(q))), smooth(.02, 0, cd)), smooth(.012, 0, cd), top, 0 * top], 1); return Piece(v, f, 'mantle', None, mk, 3850, 1.0)
def w_mantle(v):
    x, y = v[:, 0], v[:, 1]; a = smooth(.27, .52, np.abs(x)) * .52 * smooth(1.45, 1.95, y); return two({'chest': 1 - a, 'armL': a * (x > 0), 'armR': a * (x <= 0)})

# ------------------------------------------------------------------------------------------------ sleeves
def arm_axis(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; d1, d2 = norm(B - A), norm(C - B); return [A - d1 * .06, A + d1 * .10, A + d1 * .28, A + d1 * .46, B - d1 * .03, B + d2 * .12, B + d2 * .26, B + d2 * .40, B + d2 * .50]
def make_sleeve(s):
    pts = np.array(arm_axis(s)); r = [.13, .175, .175, .165, .165, .175, .20, .235, .235]; droop = [0, .0, .03, .05, .08, .14, .21, .30, .30]; n, m = 420, 300; th = np.arange(n) / n * 2 * pi; ts = np.linspace(0, len(pts) - 1, m); c = np.stack([ndi.gaussian_filter1d(np.interp(ts, np.arange(len(pts)), pts[:, k]), 13, mode='nearest') for k in range(3)], 1); r = ndi.gaussian_filter1d(np.interp(ts, np.arange(len(pts)), r), 10, mode='nearest'); dr = ndi.gaussian_filter1d(np.interp(ts, np.arange(len(pts)), droop), 10, mode='nearest')
    tn = norm(np.gradient(c, axis=0)); down = V(0, -1, 0); rows = []; ns = []; n1o = None
    for i in range(m):
        n1 = down - tn[i] * (down @ tn[i]); n1 = norm(n1) if np.linalg.norm(n1) > .25 else norm(n1 + V(0, 0, -.3)); n1 = n1 if n1o is None else norm(n1o * .8 + n1 * .2); n1 = norm(n1 - tn[i] * (n1 @ tn[i])); n1o = n1; n2 = np.cross(tn[i], n1); u, w = np.cos(th), np.sin(th); hang = np.maximum(u, 0) ** 1.4 * dr[i]
        rows.append(c[i] + np.outer(r[i] * u + hang * .35, n1) + np.outer(r[i] * w * .95, n2) + np.outer(hang * .75 * (1 - abs(tn[i] @ down) ** 2 * .9), down)); ns.append(np.outer(u, n1) + np.outer(w, n2))
    B, N = np.array(rows), np.array(ns); t = np.linspace(0, 1, m)[:, None] + 0 * th; A = th[None] + 0 * t; q = np.stack([np.cos(A) * 1.2, t * 1.4, np.sin(A) * 1.2], -1).reshape(-1, 3); wp = fbm(q, 2.2, 5 if s == 'L' else 8, 2).reshape(m, n) - .5; f1 = np.abs(np.sin((A * 7 / 2) + wp * 6)) ** .65; el = np.exp(-((t - .46) / .13) ** 2)
    d = (.010 + .040 * smooth(.35, 1, t)) * (f1 - .5) + .022 * el * np.sin(t * 95 + 2.5 * np.sin(A * 2) + wp * 9) * (.5 + .5 * np.cos(A + pi)) + .012 * (fbm(q, 7, 3, 3).reshape(m, n) - .5)
    band = smooth(.845, .855, t) * smooth(.975, .965, t); d += .007 * band; up = -np.cos(A); L = .20 + arches(th + .3, 40 if s == 'L' else 47, 9, (.16, .40), (.1, .75), .3) * smooth(-.7, .3, up[0]); top = (t < L[None]) | ((t > .985 - .035 * noise(np.stack([np.cos(th), np.sin(th), 0 * th], 1), 6, 3)) & False)
    D = np.minimum(ndi.distance_transform_edt(np.concatenate([top] * 3, 1), sampling=(1.0 / m, 1.0 / n))[:, n:2 * n], .3); W = .026 * np.sqrt(sat(D / .045) * (2 - sat(D / .045))) * (.6 + .9 * fbm(np.stack([np.cos(A) * 7, t * 2, np.sin(A) * 7], -1).reshape(-1, 3), 1, 9, 2).reshape(m, n)); P = ndi.gaussian_filter(B + N * (d * lerp(1, .6, sat(D / .1)) + W)[..., None], (1, 1, 0), mode=('nearest', 'wrap', 'nearest'))
    inner = (B + N * (d - .020)[..., None])[::-1][:int(m * .62)]; rim = [P[-1] * .6 + inner[0] * .4 + tn[-1] * .010, P[-1] * .3 + inner[0] * .7 + tn[-1] * .008]
    def grid(R):
        R = np.array(R); mm = len(R); i = np.arange(mm - 1)[:, None] * n + np.arange(n)[None]; j = np.arange(mm - 1)[:, None] * n + (np.arange(n)[None] + 1) % n; return R.reshape(-1, 3), np.stack([i, i + n, j + n, i, j + n, j], -1).reshape(-1, 3)
    out = []
    for R, tag, tris, dens, tt in (([*P, *rim], 'sleeve' + s, 1100, .85, np.r_[t[:, 0], 1, 1]), ([rim[1], *inner], f'sleeve{s}_in', 220, .4, np.r_[1, t[::-1, 0][:len(inner)]])):
        v, f = grid(R); nn = vnormals(v, f); want = (N if tag[-1] != 'n' else -N[::-1]); k = min(len(R), len(want)) * n
        if (nn[:k] * want.reshape(-1, 3)[:k]).sum(1).mean() < 0: f = f[:, ::-1]
        mk = np.zeros((len(v), 4)); mk[:, 3] = np.repeat(tt, n)
        if tag[-1] != 'n': mk[:m * n, 0] = smooth(0, .012, D).ravel(); mk[:m * n, 2] = band.ravel()
        out.append(Piece(v, f, tag, None, mk, tris, dens))
    # what hangs from the mouth of it
    e = P[-1]; rs = np.random.default_rng(3 if s == 'L' else 4); lines = []
    for k in np.argsort(e[:, 1])[:n // 3][:: max(1, n // 3 // 7)]: x = e[k]; l = rs.uniform(.08, .30); w = rs.uniform(.016, .027); lines.append([(*(x + UP * .05), w * .5), (*x, w), (*(x - UP * l * .6), w * .6), (*(x - UP * l * .9), w * .55), (*(x - UP * l), w * .85)])
    v, f = sculpt(wax.Beads(*strands(lines), .008), e.min(0) - [.06, .40, .06], e.max(0) + .1, .006); mk = np.zeros((len(v), 4)); mk[:, 3] = 1; out.append(Piece(v, f, f'drops{s}', ['fore' + s], mk, 180, .8)); return out
def by_row(tag, s):
    def w(v):
        p = pickle.load(open(f'{T}/{tag}.pkl', 'rb')); t = p.mask[cKDTree(p.v).query(v)[1], 3]; e = smooth(.40, .62, t); return two({'arm' + s: 1 - e, 'fore' + s: e})
    return w

# ------------------------------------------------------------------------------------------------ hands that worked: long, knotted, the tips burnt
GS = 1.22
FR0 = norm(J['handR'] - J['foreR']); PR = norm(np.cross(FR0, V(0, 0, 1)) * -1); PR = PR if PR[0] > 0 else -PR
FL0 = norm(J['handL'] - J['foreL']); UPL = norm(V(0, 1, 0) - FL0 * FL0[1])
def hand(s):
    H = J['hand' + s]
    if s == 'R': f, n = FR0, PR; z = norm(np.cross(f, n)); z = z if z[2] > 0 else -z; F = ((.052, .30, .16), (.018, .350, .04), (-.017, .335, -.07), (-.050, .27, -.20)); bend_ = lambda l, c, sp: [(.15, .0, c), (.17 + l * .42, .008, c + sp * .10), (.17 + l * .74, .045, c + sp * .17), (.17 + l * 1.0, .105, c + sp * .20)]; TH = [(.035, .015, .05), (.115, .045, .115), (.20, .075, .135), (.275, .10, .125)]
    else: f, n = FL0, UPL; z = np.cross(n, f); z = z if z[2] > 0 else -z; F = ((-.052, .29, -.10), (-.018, .340, -.03), (.018, .33, .05), (.052, .27, .15)); bend_ = lambda l, c, sp: [(.145, .0, c), (.145 + l * .40, .035, c + sp * .12), (.145 + l * .66, .115, c + sp * .2), (.145 + l * .74, .205, c + sp * .22)]; TH = [(.03, .015, .055), (.10, .05, .12), (.175, .10, .15), (.235, .15, .145)]
    R = np.stack([f, n, z], 1).astype(np.float32)
    def field(p):          # in the hand's own frame: along the fingers, towards the palm, across
        q = (p - H) @ R; k = lerp(1.0, GS, smooth(-.3, 0, q[:, 0])); q = q / k[:, None]; d = smin(limb(q, (-.36, 0, 0), (-.03, 0, 0), .052, .036), smin(ball(q, (.09, 0, 0), (.115, .032, .070)), ball(q, (.075, .020, .040), (.060, .026, .032)), .02), .045); d = smin(d, ball(q, (-.035, -.022, -.032), (.024, .020, .020)), .015)
        nail = np.full(len(p), 9., np.float32)
        for c, l, sp in F:
            Q = bend_(l, c, sp); fd = smin(smin(limb(q, Q[0], Q[1], .0195, .0160), limb(q, Q[1], Q[2], .0160, .0140), .006), limb(q, Q[2], Q[3], .0142, .0085), .006)
            for x, r in ((Q[0], .0270), (Q[1], .0235), (Q[2], .0195)): fd = smin(fd, ball(q, V(*x) - V(0, .004, 0), r), .008)          # knuckles that ache
            fd = smin(fd, limb(q, (.015, -.026, c * .5), V(*Q[0]) - V(0, .020, 0), .0055, .0075), .010); a, b = V(*Q[2]), V(*Q[3]); ax = norm(b - a); o = norm(V(0, -1, 0) - ax * (-ax[1])); nl = limb(q, a + (b - a) * .62 + o * .0095, b + o * .0065 + ax * .010, .0075, .0050); fd = smin(fd, nl, .0025); nail = np.minimum(nail, nl); d = smin(d, fd, .011)
        td = smin(smin(limb(q, TH[0], TH[1], .029, .0195), limb(q, TH[1], TH[2], .0195, .0160), .008), limb(q, TH[2], TH[3], .0160, .0085), .006); td = smin(td, ball(q, TH[1], .0245), .008); td = smin(td, ball(q, TH[2], .0195), .006); d = smin(d, td, .018)
        return (d - .0022 * np.sin(q[:, 0] * 190 + 3 * np.sin(q[:, 2] * 60)) * smooth(.5, .9, noise(q, 19, 4)) * smooth(-.02, .08, q[:, 0])) * k, nail, q
    return field, R, H
def make_hand(s):
    field, R, H = hand(s); rs = np.random.default_rng(6); st = np.array([H + R @ V(x, y, c) for x, y, c in ((-.14, 0, 0), (-.06, -.02, .02), (.02, -.02, -.03), (.10, -.02, .01), (.05, .01, .04))]).astype(np.float32); g = lambda p: field(p)[0]
    for _ in range(30): st -= wax.grad(g, st) * np.clip(g(st), -.03, .03)[:, None] * .8
    P, Q, _t = wax.run_down(g, st, length=.20, r0=.017, r1=.009, seed=3, step=.006, hang=.09, lift=.2); B = wax.Beads(P, Q, .008); v, f = biggest(*sculpt(lambda p: smin(g(p), B(p), .008), H - .56, H + .60, .0058)); q = v.astype(np.float32); d, nl, h = field(q); mk = np.stack([np.maximum(smooth(.007, .0, B(q)), smooth(-.10, -.20, h[:, 0])), smooth(.004, .0, nl), sat(h[:, 0] / .55), 0 * d], 1); return Piece(v, f, 'hand' + s, None, mk, 1300, 1.25)
def w_hand(s):
    R, H = hand(s)[1:]
    def w(v):
        q = (v - H) @ R; a, b, c = q.T; a0 = smooth(-.12, -.03, a)
        if s == 'R': th = (c > .068) & (a > .04) & (a < .36) & (c > .05 + .10 * np.maximum(a - .16, 0) * 4) & (b + .4 * (c - .07) > -.02); return two({'foreR': 1 - a0, 'handR': np.where(th, smooth(.10, .05, a), a0 * smooth(.25, .16, a)), 'fingersR1': np.where(th, 0, smooth(.16, .25, a) * smooth(.45, .37, a)), 'fingersR2': np.where(th, 0, smooth(.37, .45, a)), 'thumbR': th * smooth(.05, .10, a)})
        th = c > .102; return two({'foreL': 1 - a0, 'handL': a0 * np.where(th, 1, smooth(.23, .14, a)), 'fingersL1': np.where(th, 0, smooth(.14, .23, a) * smooth(.39, .32, a)), 'fingersL2': np.where(th, 0, smooth(.32, .39, a))})
    return w

# ------------------------------------------------------------------------------------------------ the head: a man, what the wax has made of him, and the crown
FACE = (0, 2.612, .118); LOOK = -23; BIG = 2.28
def local(p): return wax.turn(p, FACE, pitch=LOOK) / BIG
def there(q): a = math.radians(LOOK); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); return np.asarray(q, float) * BIG @ X.T + V(*FACE)
def man(q):
    """An old man who has not slept: (field, dark inside, eye)."""
    s = mirrored(q); d = ball(q, (0, .028, -.012), (.077, .088, .096)); d = smin(d, ball(q, (0, -.014, .040), (.056, .066, .050)), .03); d = smin(d, ball(q, (0, -.058, .040), (.044, .050, .052)), .018); d = smin(d, ball(s, (.045, -.024, .060), (.020, .013, .020)), .018)
    d = smin(d, limb(s, (.008, .040, .092), (.056, .014, .070), .0125, .0110), .012); d = smax(d, -ball(s, (.062, -.056, .062), (.019, .026, .030)), .024); jaw = smin(limb(s, (.060, -.034, .000), (.050, -.078, .024), .013, .013), limb(s, (.050, -.078, .024), (.014, -.104, .072), .013, .016), .01); d = smin(d, smin(jaw, ball(q, (0, -.104, .074), (.024, .017, .016)), .010), .014)
    d = smax(d, -ball(s, (.031, -.001, .096), (.0205, .0150, .024)), .010); eye = ball(s, (.0300, -.0010, .0755), .0158); d = np.minimum(d, eye); lid = np.minimum(limb(s, (.012, .0085, .0875), (.029, .0130, .0915), .0034, .0040), limb(s, (.029, .0130, .0915), (.049, .0005, .080), .0040, .0032)); bag = path(s, [(.013, -.0095, .088), (.028, -.0165, .0890), (.047, -.0095, .080)], [.0030, .0046, .0028], .004); d = smin(d, np.minimum(lid, bag), .004)
    d = smax(d, -limb(s, (.020, -.026, .098), (.044, -.040, .085), .0030, .0022), .008)          # and below them where the tears have gone
    d = smin(d, limb(q, (0, .022, .090), (0, -.008, .106), .0070, .0085), .016); d = smin(d, limb(q, (0, -.008, .106), (0, -.031, .1165), .0080, .0105), .012); d = smin(d, ball(s, (.0125, -.0325, .1010), (.0080, .0068, .0100)), .007); d = smax(d, -limb(s, (.022, -.036, .101), (.034, -.068, .086), .0028, .0025), .010)
    lip = ball(q, (0, -.067, .098), (.0195, .0050, .022)); lip = np.minimum(lip, ball(s, (.020, -.070, .090), (.006, .004, .014))); d = smin(d, limb(s, (0, -.0585, .0945), (.022, -.067, .084), .0048, .0032), .010); d = smin(d, limb(s, (0, -.0760, .0930), (.018, -.0765, .084), .0062, .0040), .010); d = smax(d, -lip, .003)
    d = smin(d, smax(ball(s, (.079, -.006, -.012), (.007, .025, .016)), -ball(s, (.086, -.004, -.008), (.006, .015, .009)), .003), .006); d = smin(d, limb(q, (0, -.06, -.03), (0, -.16, -.055), .040, .045), .02); w = np.sin(q[:, 1] * 620 + 9 * np.abs(q[:, 0]) * 30) * smooth(.045, .060, q[:, 1]) * smooth(.095, .085, q[:, 1]) * smooth(.03, .06, q[:, 2]); return d - .0011 * w, smooth(.002, -.004, lip), smooth(.0015, -.0005, eye) * smooth(.004, .010, smin(lid, bag, .001))
def make_face():
    f_ = lambda p: man(local(p))[0] * BIG; v, f = biggest(*sculpt(lambda p: smax(smax(f_(p), 2.20 - p[:, 1], .02), p[:, 1] - 2.80, .02), (-.27, 2.16, -.18), (.27, 2.92, .48), .0052)); d, k, e = man(local(v.astype(np.float32))); return Piece(v, f, 'face', None, np.stack([k, e, 0 * d, 0 * d], 1), 1700, 1.5)
def w_face(v): q = local(v.astype(np.float32)); j = smooth(-.052, -.072, q[:, 1] - .30 * np.maximum(.03 - q[:, 2], 0) * 1.5) * smooth(-.01, .05, q[:, 2]); return two({'head': 1 - j, 'jaw': j})
def melted(q):
    """The same face as wax has pulled it down: hollows for eyes, a mouth that has never been shut. (field, dark)."""
    s = mirrored(q); d0 = man(q)[0]; y = q[:, 1]; skew = V(.10, 0, 0); r = q.copy(); d = smin(d0, ball(q, (0, -.030, .060), (.060, .080, .052)), .012) - .0165 - .006 * fbm(q, (60, 10, 60), 5, 2)
    d = smin(d, limb(s, (.004, .046, .112), (.064, .012, .082), .0125, .0105), .012); d = smin(d, ball(q, (0, -.150, .080), (.030, .040, .022)), .022); d = smin(d, limb(s, (.034, -.066, .098), (.030, -.140, .088), .014, .012), .016)          # brow, a chin that has run
    e = s - np.stack([.10 * np.maximum(-y, -.03) + 0 * y, 0 * y, 0 * y], 1) * .9; eye = smin(ball(e, (.0325, -.002, .121), (.0235, .0180, .0260)), ball(e, (.0360, -.028, .117), (.0145, .0310, .0220)), .010); mouth = smin(ball(q, (0, -.068, .124), (.0175, .0170, .028)), ball(q, (0, -.104, .120), (.0250, .0330, .030)), .014)
    d = smax(d, -eye, .007); d = smax(d, -mouth, .007); d = smin(d, limb(q, (0, .020, .112), (0, -.030, .138), .0100, .0125), .010); return d, np.maximum(smooth(.004, -.004, eye), smooth(.004, -.005, mouth))
def make_mask():
    rs = np.random.default_rng(3); L = []
    for k in range(9):          # what ran on from the chin
        x = (k - 4) / 4; a = abs(x); r = lerp(.0125, .0085, a) * rs.uniform(.8, 1.25); z = .112 - .040 * a ** 1.6; e = -.255 + .060 * a + rs.uniform(-.035, .035); L.append([(x * .040, -.140, z - .022, r * .7), (x * .048, -.158, z - .006, r), (x * .050 + rs.uniform(-.004, .004), -.185, z + .004, r * .75), (x * .049, e, z + .001, r * .50), (x * .049, e - .006, z, r * .85)])
    for s in (-1, 1):          # and out of the eyes, and over them
        L.append([(s * .036, -.050, .108, .0045), (s * .041, -.075, .106, .0060), (s * .045, -.108, .098, .0062), (s * .046, -.150, .094, .0045), (s * .046, -.156, .094, .0062)]); L.append([(s * .025, .036, .118, .0060), (s * .027, .014, .127, .0042), (s * .028, -.012, .129, .0030), (s * .031, -.044, .125, .0030), (s * .032, -.052, .122, .0030)])
        L.append([(s * .043, .030, .110, .0055), (s * .046, .010, .116, .0040), (s * .048, -.010, .114, .0028), (s * .048, -.015, .114, .0040)]); L.append([(s * .062, .030, .078, .0080), (s * .068, -.020, .072, .0095), (s * .066, -.075, .064, .0080), (s * .062, -.130, .062, .0060), (s * .062, -.140, .062, .0080)])
    P, R = strands(L, .0025); B = wax.Beads(P, R, .0030)
    def f_(p): q = local(p); d = smin(melted(q)[0], B(q), .0060); d = smax(d, -(q[:, 2] - .012 - .30 * np.maximum(-q[:, 1] - .05, 0)), .006); return smax(d, q[:, 1] - .058 - .010 * np.sin(q[:, 0] * 130), .008) * BIG
    v, f = biggest(*sculpt(f_, (-.30, 1.85, .05), (.30, 2.90, .62), .0055)); q = local(v.astype(np.float32)); d, k = melted(q); return Piece(v, f, 'mask', None, np.stack([k * smooth(.0, .004, B(q)), smooth(.004, 0, B(q)), 0 * d, 0 * d], 1), 2100, 1.4)
def w_mask(v):
    q = local(v.astype(np.float32)); j = smooth(-.072, -.120, q[:, 1]) * smooth(.03, .06, q[:, 2]); c = smooth(2.24, 1.98, v[:, 1]) * .8; return two({'mask': (1 - j) * (1 - c), 'jaw': j * (1 - c), 'chest': c})
FLAMES = [('flame', .062, 180, .40), ('flame1', .056, 222, .32), ('flame2', .054, 100, .33), ('flame3', .053, 296, .25), ('flame4', .054, 24, .20)]
DEAD = [(140, .215, .058), (258, .155, .060), (62, .135, .060), (336, .110, .056), (198, .16, .046), (120, .10, .050), (356, .055, .046), (278, .08, .044), (40, .07, .044)]          # put out: angle round the skull, height, radius
def crown_lines():
    out = []
    for k, r, a, h in FLAMES: a = math.radians(a); ax = norm(V(math.sin(a) * .17, 1, math.cos(a) * .15 - .05)); t = J[k] - ax * .052; out.append((t - ax * h, t, ax, r, k))
    for a, h, r in DEAD: a = math.radians(a); ax = norm(V(math.sin(a) * .24, 1, math.cos(a) * .20 - .05)); b = V(math.sin(a) * .186, 2.735 - .02 * math.cos(a), math.cos(a) * .190 + .045); out.append((b, b + ax * h * 1.15, ax, r * .92, None))
    return out
POOL = V(0, 2.845, .035)
def make_crown():
    CL = crown_lines(); C = [candle_field(b, t, ax, r, 30 + i) for i, (b, t, ax, r, _) in enumerate(CL)]
    def cands(p): d = np.full(len(p), 9., np.float32); [np.minimum(d, f(p), out=d) for f in C]; return d
    head = lambda p: (ball(local(p), (0, .030, -.012), (.081, .091, .099))) * BIG
    ring = lambda p: smin(head(p) - .016, np.linalg.norm(np.stack([np.linalg.norm((p - V(0, 0, .045))[:, [0, 2]] * V(1, .98), axis=1) - .190, (p[:, 1] - 2.760) * .8], 1), axis=1) - .046 - .010 * noise(p, 11, 3), .05)          # they have grown together into one ring
    rs = np.random.default_rng(14); n = 30; a = np.arange(n) / n * 2 * pi + rs.uniform(-.09, .09, n); st = np.stack([np.sin(a) * .24, 2.745 + rs.uniform(-.02, .03, n), np.cos(a) * .24 + .045], 1).astype(np.float32)
    for _ in range(40): st -= wax.grad(ring, st) * np.clip(ring(st), -.05, .05)[:, None] * .8
    solid = lambda p: np.minimum(ring(p), np.minimum(trunk(p) - .03, limb(p, (0, 2.62, -.02), (0, 2.35, -.06), .17, .17))); front = np.abs(wrap(a)) < 1.0; P, R, t = [], [], []
    for idx, l, h in ((~front, .62, .22), (front, .09, .10)): x = wax.run_down(solid, st[idx], length=l, r0=.027, r1=.013, seed=9, step=.007, hang=h, lift=.05); P.append(x[0]); R.append(x[1] * lerp(1.1, .75, sat(x[2]))); 
    P, R = np.concatenate(P), np.concatenate(R); q = local(P.astype(np.float32)); ok = ~((q[:, 2] > .055) & (q[:, 1] < .034) & (np.abs(q[:, 0]) < .066)); B = wax.Beads(P[ok], R[ok], .010)
    def cap(p): a = np.arctan2(p[:, 0], p[:, 2] - .045); low = 2.725 - .27 * smooth(1.0, 1.9, np.abs(a)) - .10 * smooth(1.9, 2.8, np.abs(a)) + .020 * np.sin(a * 7 + 1) + .012 * np.sin(a * 13); return smax(head(p) - .022 - .012 * fbm(p, (12, 3, 12), 6, 2), low - p[:, 1], .02)
    wax_ = lambda p: np.maximum(smax(smin(smin(smax(ring(p), 2.700 - p[:, 1], .02), cap(p), .03), B(p), .018), -ball(p, POOL + V(0, .070, 0), (.150, .095, .150)), .018), -9); f_ = lambda p: smin(np.minimum(wax_(p), np.maximum(np.abs(p[:, 1] - POOL[1] + .012) - .012 - .0025 * np.sin(p[:, 0] * 70 + p[:, 2] * 50), np.linalg.norm((p - POOL)[:, [0, 2]], axis=1) - .150)), cands(p), .020)
    v, f = biggest(*sculpt(f_, (-.42, 1.95, -.46), (.42, 3.30, .46), .0064)); q = v.astype(np.float32); hot, burnt = np.zeros(len(q)), np.zeros(len(q))
    for b, t_, ax, r, k in CL:
        h = (q - t_) @ ax; rr = np.linalg.norm(q - t_ - h[:, None] * ax, axis=1)
        if k: hot = np.maximum(hot, smooth(-.15, .0, h) * smooth(r * 1.9, r * 1.1, rr))
        else: burnt = np.maximum(burnt, smooth(r * 1.1, r * .5, np.linalg.norm(q - t_ - ax * .004, axis=1)))
    return Piece(v, f, 'crown', None, np.stack([hot, burnt, smooth(.012, 0, cands(q)), smooth(.150, .120, np.linalg.norm((q - POOL)[:, [0, 2]], axis=1)) * smooth(-.030, -.012, q[:, 1] - POOL[1]) * smooth(.012, .004, q[:, 1] - POOL[1])], 1), 3000, 1.1)
def w_crown(v): c = smooth(2.52, 2.24, v[:, 1]) * .92; return two({'head': 1 - c, 'chest': c})
def make_wicks():
    V_, F_, n = [], [], 0
    for b, t, ax, r, k in crown_lines(): v, f = sculpt(lambda p: path(p, [t - ax * .035, t + ax * .020, t + ax * .045 + V(.008, 0, .006)], [.009, .0085, .006], .004), t - .07, t + .08, .0045); V_.append(v); F_.append(f + n); n += len(v)
    v = np.concatenate(V_); return Piece(v, np.concatenate(F_), 'wicks', ['head'], np.zeros((len(v), 4)), 200, .8)

# ------------------------------------------------------------------------------------------------ what he carries
def make_chain():
    """The abbot's chain, and the key to the last door: the only things the wax has slid off."""
    K = 25; f_ = lambda p: trunk(p) - .030; c = []
    for i in range(K):
        u = i / (K - 1) * 2 - 1; a = u * 1.12; y = 2.36 - .40 * (1 - abs(u) ** 1.8); lo, hi_ = .1, .9
        for _ in range(26): r = (lo + hi_) / 2; q = np.array([[math.sin(a) * r, y, math.cos(a) * r - .02]], np.float32); lo, hi_ = (lo, r) if f_(q)[0] > .016 else (r, hi_)
        c.append(q[0])
    c = np.array(c); g = norm(np.gradient(c, axis=0)); lines = []
    for i in range(K):
        n = norm(wax.grad(f_, c[i:i + 1])[0]); w = norm(np.cross(g[i], n)); k = i % 2; side = w if k else norm(n * .75 + w * .5); q = np.linspace(0, 2 * pi, 15); lines.append(np.c_[c[i] + np.outer(np.cos(q), g[i]) * .034 + np.outer(np.sin(q), side) * .022, np.full(15, .0095)])
    lowest = c[K // 2]; o = lowest + V(-.02, -.055, .030); q = np.linspace(0, 2 * pi, 19); lines.append(np.c_[o + np.outer(np.cos(q), V(1, .1, 0)) * .046 + np.outer(np.sin(q), V(-.1, 1, .1)) * .046, np.full(19, .0125)]); d = norm(V(-.10, -1, .16)); a = o + d * .05
    key = lambda p: np.minimum(limb(p, a, a + d * .255, .0155, .0130), np.minimum(limb(p, a + d * .035, a + d * .050, .024, .024), np.minimum(box(p, a + d * .180 + V(.040, 0, 0), (.036, .017, .010), .004), box(p, a + d * .235 + V(.034, 0, 0), (.030, .014, .010), .004))))
    B = [wax.Beads(*strands([l], .004), .003, 4) for l in lines]
    def fld(p): d = key(p); [np.minimum(d, b(p), out=d) for b in B]; return d
    v, f = sculpt(fld, c.min(0) - [.08, .42, .08], c.max(0) + .12, .0052); return Piece(v, f, 'chain', ['chest'], None, 1150, .7)
def make_blanket():
    """A child's blanket, wrapped as one is wrapped, and nobody in it."""
    a, b = V(.47, 1.965, .315), V(.02, 1.895, .575); ax = norm(b - a); u = norm(UP - ax * (ax @ UP)); w = np.cross(ax, u); L = float(np.linalg.norm(b - a))
    def loc(p): q = p - a; return q @ ax, q @ u, q @ w
    R_ = lambda x: np.interp(x, [-.2, 0, .30, .62, .90, 1.10, 1.25], [.055, .085, .112, .116, .124, .132, .120])
    def f_(p):
        t, h, s = loc(p); x = t / L; h = h + .055 * np.sin(np.pi * np.clip(x, 0, 1)); q = p + (noise(p, 6, 3)[:, None] - .5) * .07; an = np.arctan2(s, h); e = q @ ax; g = (q @ w); f1 = lambda k, c: 1 - np.abs(np.sin(k)) ** .55 if c else np.abs(np.sin(k)) ** .55
        c1 = f1(e * 13 + g * 17 + 1.0, 0); c2 = f1(e * 11 - g * 19 + .4, 0); m_ = smooth(.40, .60, noise(p, 5, 9)); fold = lerp(c1, c2, m_); rr = np.hypot(h * 1.28, s * .94); R = R_(x) + .012 * np.sin(an * 2 + 1) * smooth(.6, 1.1, x); d = rr - R - .020 * fold - .012 * fbm(p, 11, 2, 3); d = smax(d, -t - .06, .07); mouth = 1.06 - .20 * np.cos(an) + .07 * np.sin(an * 3 + .7) + .03 * np.sin(an * 7); d = smax(d, t - L * mouth, .016); hol = smax(rr - R + .014, -(t - L * (.44 - .12 * np.cos(an))), .05); d = smax(d, -hol, .010)
        flap = path(p, [a + ax * L * .42 - u * .06 + w * .105, a + ax * L * .40 - u * .20 + w * .130, a + ax * L * .36 - u * .36 + w * .135, a + ax * L * .33 - u * .50 + w * .130], [.050, .075, .058, .010], .03); flap = smax(flap, np.abs((p - a) @ w - .112 - .024 * smooth(0, .25, -h) - .018 * np.sin(t * 58 + h * 9)) - .010, .008); return smin(d, flap, .02) * .8
    lo = np.minimum(a, b) - [.26, .62, .26]; v, f = biggest(*sculpt(f_, lo, np.maximum(a, b) + .26, .0062)); t, h, s = loc(v.astype(np.float32)); h = h + .055 * np.sin(np.pi * np.clip(t / L, 0, 1)); rr = np.hypot(h * 1.28, s * .94); r = R_(t / L); return Piece(v, f, 'blanket', ['foreL'], np.stack([smooth(.004, -.010, rr - r) * smooth(L * .25, L * .5, t), sat(t / L * .8), sat(-h * 2), 0 * t], 1), 1000, 1.1)
TRAIN = [(-.55, -1.05, .20, .060), (-.38, -1.20, .11, .066), (.62, -.95, .16, .058), (.35, -1.45, .24, .054), (.16, -1.58, .09, .062), (-.92, -.30, .13, .060), (-1.02, -.12, .22, .050), (.98, -.18, .10, .064), (.86, .38, .15, .056), (-.80, .55, .08, .062), (-.10, -1.30, .15, .050), (.74, -.70, .07, .055)]
def make_stubs():
    v0 = np.load(f'{T}/robe_sheet.npz')['v']; tr = cKDTree(v0[:, [0, 2]]); V_, F_, M_, n = [], [], [], 0
    for i, (x, z, h, r) in enumerate(TRAIN):
        y = float(np.median(v0[tr.query([[x, z]], k=30)[1][0], 1])); ax = norm(V(.10 * math.sin(i * 2.3), 1, .10 * math.cos(i * 1.7))); b = V(x, y - .03, z); t = b + ax * (h + .03); c = candle_field(b, t, ax, r, 60 + i); wk = lambda p: limb(p, t - ax * .03, t + ax * .035, .009, .006); pool = lambda p: ball(p, V(x, y, z), (r * 2.0, .035, r * 2.0)); v, f = sculpt(lambda p: np.minimum(smin(c(p), pool(p), .03), wk(p)), V(x, y, z) - [.2, .06, .2], V(x, y, z) + [.2, .40, .2], .0075); V_.append(v); F_.append(f + n); n += len(v); q = v.astype(np.float32); M_.append(np.stack([smooth(r * .85, r * .35, np.linalg.norm(q - t, axis=1)), 0 * q[:, 0], 0 * q[:, 0], np.full(len(q), (i + .5) / len(TRAIN))], 1))
    return Piece(np.concatenate(V_), np.concatenate(F_), 'stubs', None, np.concatenate(M_), 620, .75)

# ------------------------------------------------------------------------------------------------ bones
def w_robe(v):
    y = v[:, 1]; a = (np.arctan2(v[:, 0], v[:, 2]) / (pi / 4)) % 8; i = np.floor(a).astype(int) % 8; f = a - np.floor(a); f = f * f * (3 - 2 * f); t = smooth(1.35, .22, y); s = smooth(1.52, 1.78, y); c = smooth(1.80, 1.98, y); up = 1 - t; m = {f'robe{k}': t * ((1 - f) * (i == k) + f * ((i + 1) % 8 == k)) for k in range(8)}; m['hips'] = up * (1 - s); m['spine'] = up * s * (1 - c); m['chest'] = up * s * c; return two(m)
def w_stubs(v): c = np.array([[x, .05, z] for x, z, _, _ in TRAIN]); return w_robe(c[cKDTree(c[:, [0, 2]]).query(v[:, [0, 2]])[1]])
W = dict(robe=w_robe, mantle=w_mantle, face=w_face, mask=w_mask, crown=w_crown, stubs=w_stubs, handR=w_hand('R'), handL=w_hand('L'), **{f'sleeve{s}{e}': by_row(f'sleeve{s}{e}', s) for s in 'LR' for e in ('', '_in')})
MAKE = dict(robe=make_robe, mantle=make_mantle, sleeveL=lambda: make_sleeve('L'), sleeveR=lambda: make_sleeve('R'), handL=lambda: make_hand('L'), handR=lambda: make_hand('R'), face=make_face, mask=make_mask, crown=make_crown, wicks=make_wicks, chain=make_chain, blanket=make_blanket, stubs=make_stubs)
def put(p):
    for x in (p if isinstance(p, list) else [p]): w, x.weights = x.weights, None; pickle.dump(x, open(f'{T}/{x.tag}.pkl', 'wb')); x.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
ORDER = ['robe', 'mantle', 'sleeveL', 'sleeveL_in', 'dropsL', 'sleeveR', 'sleeveR_in', 'dropsR', 'handL', 'handR', 'face', 'mask', 'crown', 'wicks', 'chain', 'blanket', 'stubs']
CHARTS = dict(robe=22, sleeveL=5, sleeveR=5, sleeveL_in=2, sleeveR_in=2, stubs=50, chain=60, dropsL=14, dropsR=14)          # more than there are closed shells, or they cannot be opened
NEAR = dict(mask=(2.7, 2100), face=(2.4, 1700))          # his face: more room in the picture than its size asks for
def pieces():
    out = [get(k) for k in ORDER]
    for p in out:
        p.charts = CHARTS.get(p.tag)
        if p.tag in NEAR: p.density, p.tris = NEAR[p.tag]
    return out

# ------------------------------------------------------------------------------------------------ paint
CLOTH = tone(0, (.0030, .0028, .0042), .35, (.0105, .0095, .0140), .65, (.030, .026, .035), .85, (.070, .062, .074), 1, (.15, .135, .145))
GOLD = tone(0, (.010, .006, .003), .4, (.060, .037, .013), .7, (.190, .120, .042), 1, (.46, .32, .13))
SKIN = tone(0, (.050, .018, .012), .3, (.150, .072, .048), .55, (.300, .175, .125), .8, (.44, .30, .225), 1, (.60, .46, .36))
def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal = np.zeros(n, np.float32); glow = np.zeros(n, np.float32); thin = np.zeros(n, np.float32); h = np.zeros(n, np.float32); cv, wide, broad = curve(M, 3), curve(M, 9), curve(M, 26); up = N[:, 1]
    def waxen(p, i, pale=.0, dirt=0.0, k=1.0):
        run = fbm(p, (30, 3.5, 30), 12, 3); big = fbm(p, 2.6, 30, 3); x = .54 + pale + (run - .5) * .26 * k + (big - .5) * .45 + (wide[i] * .28 + cv[i] * .16 + broad[i] * .16) * k + (up[i] - .3) * .06 - smooth(.7, .2, ao[i]) * .42 - dirt; c = WAX(x) * V(1.04, .98, .86); old = smooth(.50, .68, fbm(p, (3.4, 1.1, 3.4), 77, 3)); c = lerp(c, c * V(.80, .66, .46), (old * .38)[:, None]); soot = smooth(.60, .80, fbm(p, (9, 2.0, 9), 71, 4)) * smooth(.2, -.4, wide[i]); c = lerp(c, c * .35, (soot * .42)[:, None])
        return c, lerp(.24, .46, run) + sat(dirt) * .4 + soot * .2, (run - .5) * .0040 + (fbm(p, 60, 3, 2) - .5) * .0014
    def mix(i, w, a, b): c, r, hh = a; wc, wr, wh = b; col[i] = lerp(c, wc, w[:, None]); rough[i] = lerp(r, wr, w); h[i] = lerp(hh, wh, w); thin[i] = w * .42
    def wool(p, i, a, along, light=0.0): s1 = fbm(np.stack([a * 60, along * 7, 0 * a], 1), 1.0, 4, 2); s2 = fbm(np.stack([a * 7, along * 60, 0 * a], 1), 1.0, 14, 2); x = .40 + light + (fbm(p, 2.6, 61, 3) - .5) * .5 + (s1 + s2 - 1) * .22 + wide[i] * .38 + broad[i] * .28 + cv[i] * .30 - smooth(.75, .2, ao[i]) * .40; return CLOTH(x), .92 + 0 * x, (s1 + s2 - 1) * .0035 + (fbm(p, 14, 8, 3) - .5) * .010
    def weave(p, i, a, along, w):
        """Gold thread on the bands: flames in lozenges, half of it gone."""
        u, v_ = a, along; cell = .16; k = np.floor(v_ / cell); y = (v_ / cell - k - .5) * 2; x = u * 2; loz = np.abs(np.abs(x) * 1.0 + np.abs(y) * .9 - .86); fl = np.hypot(x * 2.6, np.where(y < 0, y * 2.4 + .3, y * 1.45 + .18)) - .50 * (1 - .35 * sat(y * 1.4)); g = np.maximum(smooth(.13, .06, loz), smooth(.05, -.03, fl)); g = np.maximum(g, smooth(.80, .86, np.abs(x)) * smooth(1.0, .95, np.abs(x))); gone = smooth(.44, .60, fbm(p, 11, 41, 3)); thread = .5 + .5 * np.sin(v_ * 900); y_ = .60 + wide[i] * .3 + cv[i] * .3 + (fbm(p, 20, 6, 2) - .5) * .6 - smooth(.7, .3, ao[i]) * .3
        gold = GOLD(y_); base = GOLD(y_ * .32) * V(.7, .62, .8); w2 = g * (1 - .72 * gone); return lerp(base, gold, w2[:, None]), .62 - .18 * w2, g * .0035 + thread * .0008 * w, .62 * w2
    # --- the cope
    i = is_('robe'); p = P[i]; m = M.mask[i]; along = m[:, 3] * 3.6; r0 = np.hypot(p[:, 0], p[:, 2]); an = np.arctan2(p[:, 0], p[:, 2]); c, r_, hh = wool(p, i, an * 1.0, along); w, inn, band = m[:, 0], m[:, 1], m[:, 2]
    lin = .52 + (fbm(p, (9, 2.2, 9), 4, 3) - .5) * .6 + wide[i] * .5 + broad[i] * .3 + cv[i] * .3 - smooth(.75, .25, ao[i]) * .5; lc = tone(0, (.022, .020, .020), .4, (.060, .054, .050), .75, (.130, .118, .104), 1, (.24, .22, .195))(lin); stain = smooth(1.2, .1, p[:, 1] + (fbm(p, 5, 7) - .5) * .6); lc = lerp(lc, lc * V(.52, .42, .30), (stain * .8)[:, None]); c = lerp(c, lc, inn[:, None]); hh = lerp(hh, (fbm(p, (60, 9, 60), 5, 2) - .5) * .004, inn)
    fr = p[:, 2] > 0; X0 = opening(p[:, 1]); bx = np.where((np.cos(an) > 0), (np.abs(p[:, 0]) - X0 - .066) / .118, p[:, 0] / .200) ; gc, gr, gh, gm = weave(p, i, bx, along, 1.0); b2 = smooth(.3, .7, band); c = lerp(c, gc, b2[:, None]); r_ = lerp(r_, gr, b2); hh = lerp(hh, gh, b2); me = gm * b2; mud = smooth(.32, .02, p[:, 1]) * (.35 + .5 * smooth(.4, .6, fbm(p, 6, 9))); c = lerp(c, V(.030, .023, .016), (mud * .55)[:, None]); far = smooth(.75, 1.35, r0)
    mix(i, w, (c, r_, hh), waxen(p, i, pale=lerp(.02, -.02, smooth(.8, 1.2, r0)), k=lerp(.8, .40, smooth(.6, 1.0, r0)), dirt=.05 * smooth(1.0, 1.55, r0) + .24 * smooth(.93, .985, m[:, 3]) * smooth(.3, .7, fbm(p, 7, 88, 2) + .1) + .05 * smooth(1.3, .4, p[:, 1]))); cold = w * smooth(.75, 1.15, r0); col[i] = lerp(col[i], col[i] * V(.60, .74, 1.0), cold[:, None])          # what lies on the floor has gone cold: warm, it would be floor
    metal[i] = me * (1 - w)
    for s in 'LR':
        i = is_('sleeve' + s); p = P[i]; m = M.mask[i]; t = m[:, 3]; c_, d_ = J['fore' + s], norm(J['hand' + s] - J['fore' + s]); q = p - c_; o = q - (q @ d_)[:, None] * d_; e1 = norm(np.cross(d_, V(.2, 1, .1))); a = np.arctan2(o @ e1, o @ np.cross(d_, e1)); c, r_, hh = wool(p, i, a, t * 1.2); gc, gr, gh, gm = weave(p, i, (t - .91) / .125, a * .30, 1.0); b2 = smooth(.3, .7, m[:, 2]); c = lerp(c, gc, b2[:, None]); r_ = lerp(r_, gr, b2); hh = lerp(hh, gh, b2); mix(i, m[:, 0], (c, r_, hh), waxen(p, i)); metal[i] = gm * b2 * (1 - m[:, 0])
        i = is_(f'sleeve{s}_in'); col[i] = CLOTH(.30 + (fbm(P[i], 6, 3) - .5) * .3) * smooth(0, .8, M.mask[i][:, 3])[:, None]; rough[i] = .95
        i = is_('drops' + s); w = np.ones(i.sum()); z = waxen(P[i], i, pale=.08); mix(i, w, z, z)
    # --- shoulders: wax over what cloth there is left, and candles that other people brought, each a little different
    i = is_('mantle'); p = P[i]; m = M.mask[i]; an = np.arctan2(p[:, 0], p[:, 2]); c, r_, hh = wool(p, i, an, p[:, 1]); wc, wr, wh = waxen(p, i, pale=lerp(-.06, .06, smooth(1.7, 2.35, p[:, 1]))); tr = cKDTree(np.array([stub_line(*q)[1] for q in STUBS])); k = tr.query(p)[1]; hue = np.array([[1, .98, .92], [.80, .62, .40], [1, .90, .72], [.62, .50, .40], [1.05, 1.05, 1.05], [.90, .74, .50]])[k % 6]; wc = lerp(wc, wc * hue, (m[:, 1] * .9)[:, None]); wc = lerp(wc, V(.010, .008, .007), (m[:, 2] * .92)[:, None]); mix(i, m[:, 0], (c, r_, hh), (wc, wr + m[:, 2] * .4, wh))
    i = is_('stubs'); p = P[i]; m = M.mask[i]; k = (m[:, 3] * len(TRAIN)).astype(int); wc, wr, wh = waxen(p, i, pale=.10); hue = np.array([[1, .98, .92], [.80, .62, .40], [1, .90, .72], [.62, .50, .40], [1.05, 1.05, 1.05], [.90, .74, .50]])[k % 6]; wc = lerp(wc * hue, V(.010, .008, .007), (m[:, 0] * .92)[:, None]); mix(i, 0 * wr + 1, (wc, wr, wh), (wc, wr, wh))
    # --- the crown: clean and pale where it is still being fed, lit through under each flame
    i = is_('crown'); p = P[i]; m = M.mask[i]; wc, wr, wh = waxen(p, i, pale=.16 * smooth(2.45, 2.80, p[:, 1])); hot = m[:, 0]; wc = lerp(wc, V(.86, .60, .32), (hot * .7)[:, None]); wc = lerp(wc, V(.010, .008, .007), (m[:, 1] * .94)[:, None]); mix(i, 0 * wr + 1, (wc, wr, wh), (wc, wr, wh)); mo = m[:, 3]; d1, d2 = cells(p * V(1, 0, 1), 15, 4); vein = smooth(.22, .02, d2 - d1); col[i] = lerp(col[i], lerp(V(.62, .30, .080), V(.80, .52, .20), vein[:, None]), mo[:, None]); rough[i] = lerp(rough[i], .10, mo); h[i] *= 1 - mo; thin[i] = lerp(.42, .85, hot); glow[i] = np.maximum(.50 * hot ** 1.7, mo * lerp(.14, .52, vein))
    i = is_('wicks'); col[i] = V(.008, .007, .006)
    # --- what the wax has made of his face
    i = is_('mask'); p = P[i]; m = M.mask[i]; q = local(p); wc, wr, wh = waxen(p, i, pale=.15); wc = lerp(wc, wc * V(.50, .30, .20), (smooth(.030, .012, np.abs(np.abs(q[:, 0]) - .034)) * smooth(.030, .0, q[:, 1]) * smooth(-.13, -.02, q[:, 1]) * .45)[:, None]); wc = lerp(wc, V(.0045, .0028, .0022), (m[:, 0] ** .7)[:, None]); mix(i, 0 * wr + 1, (wc, lerp(wr * .85, .9, m[:, 0]), wh), (wc, lerp(wr * .85, .9, m[:, 0]), wh)); thin[i] *= 1 - m[:, 0]
    s = mirrored(q); e = smooth(.0052, .0030, np.linalg.norm((s - V(.0285, -.0035, 0))[:, :2], axis=1)) * smooth(.4, .8, m[:, 0]); col[i] = lerp(col[i], V(.42, .36, .27), e[:, None]); rough[i] = lerp(rough[i], .08, e); glow[i] = np.maximum(glow[i], .055 * e)          # far in, somebody still looks out
    # --- and the man: raw where it came away, eyes that have not been shut for eleven years
    i = is_('face'); p = P[i]; m = M.mask[i]; q = local(p); s = mirrored(q); x = .56 + (fbm(p, 12, 3, 4) - .5) * .5 + wide[i] * .40 + cv[i] * .28 + broad[i] * .25 - smooth(.7, .25, ao[i]) * .35; c = SKIN(x); raw = smooth(.46, .62, fbm(p, 9, 90, 3)); c = lerp(c, c * V(1.05, .48, .40), (raw * .75)[:, None]); red = np.exp(-((np.linalg.norm((s - V(.031, -.003, .088)) * V(1, 1.2, .6), axis=1) - .017) / .008) ** 2); c = lerp(c, V(.20, .035, .025), (red * .72)[:, None]); hollow = np.exp(-(((s[:, 0] - .050) / .014) ** 2 + ((s[:, 1] + .050) / .022) ** 2)); c = lerp(c, c * .55, (hollow * .7)[:, None])
    stub = smooth(-.050, -.075, q[:, 1]) * smooth(-.01, .03, q[:, 2]); c = lerp(c, lerp(c, V(.42, .40, .37), smooth(.58, .75, noise(p, 230, 3))[:, None]), (stub * .8)[:, None]); lips = np.exp(-(((np.abs(q[:, 1] + .067) - .007) / .004) ** 2)) * smooth(.024, .016, s[:, 0]) * smooth(.07, .085, q[:, 2]); c = lerp(c, V(.20, .070, .058), (lips * .6)[:, None]); tears = smooth(.0045, .001, np.abs(s[:, 0] - .036 - .05 * np.maximum(-q[:, 1] - .02, 0))) * smooth(-.010, -.02, q[:, 1]) * smooth(-.085, -.06, q[:, 1]); wet = np.maximum(tears, red * .5); c = lerp(c, c * 1.25, (tears * .5)[:, None])
    e = m[:, 1]; ed = np.linalg.norm((s - V(.0285, -.0035, .0890))[:, :2], axis=1); ec = lerp(V(.50, .42, .35), V(.10, .13, .15), smooth(.0072, .0062, ed)[:, None]); ec = lerp(ec, V(.003, .003, .003), smooth(.0036, .0028, ed)[:, None]); c = lerp(c, ec, e[:, None]); c = lerp(c, V(.012, .004, .003), m[:, 0][:, None]); col[i] = c; rough[i] = lerp(lerp(.55, .22, wet), .06, e); h[i] = (fbm(p, 55, 4, 3) - .5) * .0035 * (1 - e); thin[i] = .16 * (1 - e)
    # --- hands: burnt fingertips, wax to the wrist
    for s in 'LR':
        i = is_('hand' + s); p = P[i]; m = M.mask[i]; x = .50 + (fbm(p, 11, 1, 4) - .5) * .55 + wide[i] * .45 + cv[i] * .32 + broad[i] * .3 - smooth(.7, .3, ao[i]) * .35; c = SKIN(x) * V(.92, .90, .92); vein = ridge(p, (7, 7, 7), 5, 3); c = lerp(c, V(.075, .050, .070), (smooth(.82, .95, vein) * .5)[:, None]); burnt = smooth(.52, .90, m[:, 2] + (fbm(p, 14, 6) - .5) * .30); c = lerp(c, V(.020, .010, .008), (burnt * .88)[:, None]); nl = m[:, 1]; c = lerp(c, lerp(V(.17, .12, .075), V(.030, .020, .014), burnt[:, None]), (nl * .8)[:, None]); mix(i, m[:, 0], (c, lerp(.62, .34, nl) + 0 * x, (fbm(p, 48, 2, 3) - .5) * .0035 + smooth(.82, .95, vein) * .002), waxen(p, i, pale=.05)); thin[i] = np.maximum(thin[i], .12)
    # --- iron, and a child's blanket
    i = is_('chain'); p = P[i]; g = fbm(p, 20, 3, 3); x = .58 + (g - .5) * .6 + cv[i] * .5 + wide[i] * .3; rust = smooth(.52, .72, fbm(p, 9, 21, 3)); col[i] = lerp(IRON(x) * 1.35, V(.075, .026, .010), (rust * .6)[:, None]); metal[i] = .85 * (1 - rust * .7); rough[i] = lerp(.40, .72, rust); h[i] = (g - .5) * .003
    i = is_('blanket'); p = P[i]; m = M.mask[i]; x = .52 + (fbm(p, 6, 3, 3) - .5) * .5 + wide[i] * .45 + cv[i] * .30 + broad[i] * .2 - smooth(.6, .2, ao[i]) * .30; c = tone(0, (.014, .030, .060), .35, (.060, .125, .220), .7, (.140, .250, .380), 1, (.34, .45, .55))(x); st = smooth(.70, .82, .5 + .5 * np.sin(m[:, 1] * 118)); c = lerp(c, tone(0, (.05, .045, .04), .6, (.30, .27, .22), 1, (.52, .48, .42))(x), (st * .75)[:, None]); c = lerp(c, c * V(.70, .60, .46), (smooth(.55, .75, fbm(p, 5, 31, 3)) * .5)[:, None]); c = c * lerp(1, .10, m[:, 0])[:, None]; col[i] = c; rough[i] = .96; knit = np.sin(p[:, 0] * 420) * np.sin(p[:, 1] * 420 + p[:, 2] * 300); h[i] = knit * .0010 + (fbm(p, 30, 3, 2) - .5) * .006; thin[i] = .05
    crease = smooth(-.55, .0, wide) * smooth(-.8, -.05, cv); col *= lerp(.45, 1, np.maximum(crease, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .06, 1), metal=np.clip(metal, 0, 1), glow=np.clip(glow, 0, 1), thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.72, 1, smooth(-.6, .1, broad)), 0, 1))

CLIPS = [('idle', 0), ('idle', 0, 110), ('idle', 0, 200), ('walk', .4), ('run', .3), ('attack', .56), ('attack', .8), ('attack', 1.0), ('attack2', .9), ('attack2', 1.15), ('reach', .6), ('snuffout', 1.0), ('summon', .8), ('frenzy', .3), ('frenzy', .7), ('hit', .06), ('kneel', 1.5), ('death', 1.6)]
def loose(tag, v): return 0 * v[:, 0]
if __name__ == '__main__':
    a = sys.argv
    if len(a) > 1 and a[1] in ('sculpt', 'all'):
        for k in (a[2].split(',') if len(a) > 2 else MAKE): t = time.time(); p = MAKE[k](); put(p); print(k, [(x.tag, len(x.f), x.v.min(0).round(2).tolist(), x.v.max(0).round(2).tolist()) for x in (p if isinstance(p, list) else [p])], f'{time.time() - t:.0f} s', flush=True)
        if a[1] == 'sculpt': sys.exit()
        a[1] = 'bake'; del a[2:]
    G = dict(robe=(.13, .12, .14), mantle=(.55, .48, .36), sleeveL=(.10, .09, .11), sleeveR=(.10, .09, .11), handL=(.4, .28, .2), handR=(.4, .28, .2), face=(.45, .3, .24), mask=(.62, .55, .42), crown=(.62, .55, .42), chain=(.2, .2, .2), blanket=(.2, .3, .42), stubs=(.55, .48, .36), dropsL=(.55, .48, .36), dropsR=(.55, .48, .36))
    fitted(NAME, T, OLD, {k: 0 for k in ORDER}, put, get, pieces, paint, CLIPS, tall=3.2, size=int(os.environ.get('SIZE', 2048)), ship_size=1024, part=dict(mask=1), loose=loose, some=('mask',), grey=G)
