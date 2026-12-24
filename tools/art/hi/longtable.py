"""The Sin-Eater's long table, the chair somebody left, and the dark loaf: one file on the old bones (tools/art/company.py has its clips).   python3 tools/art/hi/longtable.py [sculpt bake paint]

Five bays that come down one after another. Only two of them are made (`A`, `B`) and stand in turn, so that eleven metres of linen, benches and crockery fit one small picture.
Cloth is a sheet of numbers (`cloth`): laid flat with the creases of the cupboard still in it, and falling in folds that end where the next bay's begin."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, charts, body
from body import tone, path
NAME = 'table'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
BAY = 2.2; MID = [-5.5 + BAY * (i + .5) for i in range(5)]; TOP = .652; WIDE = .50; FALL = .30; AT = dict(A=MID[2], B=MID[3])

def tris(q): q = np.asarray(q); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def lathe(prof, at, n=40, fine=60, wob=0.0, seed=0):
    prof = np.array(prof, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; t = np.linspace(0, s[-1], fine); r, y = np.interp(t, s, prof[:, 0]), np.interp(t, s, prof[:, 1]); a = np.arange(n) / n * 2 * np.pi; v, f = body.tube_sheet([np.stack([np.sin(a) * q, 0 * a + h, np.cos(a) * q], 1) for q, h in zip(r, y)]); f = tris(f)
    if wob: v = v + (noise(v, 14, seed)[:, None] - .5) * wob * np.array([1, .3, 1])
    nn = vnormals(v, f); c = np.stack([v[:, 0], 0 * v[:, 0], v[:, 2]], 1); mid = slice(0, n * 6); f = f if (nn[mid] * norm(c[mid])).sum() > -(nn[mid, 1]).sum() * 0 else f[:, ::-1]; return v + np.asarray(at), f, np.repeat(np.linspace(0, 1, fine), n)
def beam(a, b, w, t, up=(0, 1, 0), n=(24, 5, 4), seed=0):
    """A sawn piece with soft worn edges: a box of many small squares, pressed in where it has been knocked."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); lo, hi_ = np.array([-L / 2, -t / 2, -w / 2]), np.array([L / 2, t / 2, w / 2]); q = (sculpt(lambda p: box(p, (0, 0, 0), hi_, .009) + .0045 * smooth(.62, .8, noise(p, (9, 40, 40), seed)) + .0015 * noise(p, (6, 60, 60), seed + 3), lo - .012, hi_ + .012, max(.0075, L / 260)))
    x = (b - a) / L; u = np.array(up, float); u = norm(u - x * (u @ x)); z = np.cross(x, u); return q[0] @ np.stack([x, u, z]) + (a + b) / 2, q[1]
def joined(parts): V_, F_, n = [], [], 0; [(V_.append(p[0]), F_.append(p[1] + sum(len(x) for x in V_[:-1]))) for p in parts]; return np.concatenate(V_), np.concatenate(F_)

PH = {(s, k): (2.399 * (s + 2) * k + .7 * k * k) % 6.283 for s in (-1, 1) for k in (3, 4, 7, 9, 13)}
def folds(z, s, tag):
    """How far the hanging side stands out at z: the same at both ends of a bay, whatever the bay."""
    e = z / BAY * 2 * np.pi; k2 = 1 if tag == 'A' else -1; a = sum(m * np.cos(k * e + (PH[s, k] if k == 4 else 0) + 0 * k2) for k, m in ((4, .5), (9, .35))); b = sum(m * np.sin(k * e + PH[s, k] * k2) for k, m in ((3, .4), (7, .5), (13, .25))) * smooth(BAY / 2, BAY / 2 - .28, np.abs(z)); return a + b
def cloth(tag):
    z = np.linspace(-BAY / 2 - .012, BAY / 2 + .012, 230); u = np.linspace(-(WIDE + FALL + .02), WIDE + FALL + .02, 170); U, Z = np.meshgrid(u, z); au = np.abs(U); s = np.sign(U); t = np.clip((au - WIDE) / FALL, 0, 1.1); win = smooth(BAY / 2, BAY / 2 - .2, np.abs(Z)); f = np.where(U > 0, folds(Z, 1, tag), folds(Z, -1, tag)); out = .012 + (.030 + .030 * f) * t ** .8
    P = np.stack([U, 0 * U, Z], -1).reshape(-1, 3); sd = 3 if tag == 'A' else 8; wr = (ridge(P, (3.1, 1, 2.3), sd, 3) - .5).reshape(U.shape); soft = (fbm(P, (4, 1, 3), sd + 20, 3) - .5).reshape(U.shape); crease = sum(np.exp(-((U - c) / .006) ** 2) for c in (-.25, .25)) + sum(np.exp(-((Z - c) / .006) ** 2) for c in (-.55, .0, .55))
    y = TOP + (.010 * soft + .009 * smooth(.25, .5, wr)) * win + .0035 * crease * win - .006 * smooth(.40, .5, au); k = sat((au - WIDE + .02) / .04); X = np.where(au < WIDE, U, s * (WIDE + out)); Y = np.where(au < WIDE, y, TOP - .012 - (au - WIDE) * (1 - .10 * f * t)); X = lerp(np.where(au < WIDE, U, X), X, k); hem = au > WIDE + FALL; Y = np.where(hem, Y + .004, Y)
    n = len(u); q = np.array([[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(len(z) - 1) for j in range(n - 1)]); v = np.stack([X, Y, Z], -1).reshape(-1, 3); g = tris(q); g = g if vnormals(v, g)[len(v) // 2 + n // 2, 1] > 0 else g[:, ::-1]; return v, g, np.stack([(U.ravel() + .85) / 1.7, (Z.ravel() + 1.2) / 2.4, t.ravel().clip(0, 1), crease.ravel().clip(0, 1)], 1)
def end_(s):
    x = np.linspace(-WIDE - .03, WIDE + .03, 150); t = np.linspace(0, 1, 60); X, Q = np.meshgrid(x, t); f = np.cos(X * 17 + s) * .5 + .4 * np.sin(X * 31 + 2 * s) + .2 * np.sin(X * 47); corner = smooth(.36, .53, np.abs(X)); Y = TOP - .004 - FALL * Q * (1 - .08 * f) - .05 * corner * Q; Z = s * (5.5 + .004 + (.030 + .024 * f) * Q ** .8 + .02 * corner * Q); X2 = X * (1 + .05 * Q); n = len(x); q = np.array([[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(t) - 1) for j in range(n - 1)]); v = np.stack([X2, Y, Z], -1).reshape(-1, 3); g = tris(q); g = g if vnormals(v, g)[len(v) // 2, 2] * s > 0 else g[:, ::-1]; return v, g, np.stack([(X.ravel() + .85) / 1.7, 0 * X.ravel(), Q.ravel(), 0 * X.ravel()], 1)

def bread(at, r, seed, cut=True):
    a = V(*at); f_ = lambda p: (lambda q: smax(smax(ball(q, (0, .012, 0), (r[0], r[1], r[2])) - .006 * (fbm(p, 24, seed) - .5), -q[:, 1] + .001, .012), -np.min([smax(np.abs(q @ norm(V(1, 0, .55)) - o) - .007 * smooth(r[1] * .3, r[1], q[:, 1]) * 1.6, r[1] * .62 - q[:, 1], .003) for o in ((-r[0] * .42, 0, r[0] * .42) if cut else (9,))], 0) * 1., .008))(p - a); R = max(r); v, f = biggest(*sculpt(f_, a - R - .02, a + R + .02, .0050)); q = v - a; m = np.stack([smooth(.55, .95, q[:, 1] / r[1]), 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0]], 1)
    if cut: d = np.min([np.abs(q @ norm(V(1, 0, .55)) - o) for o in (-r[0] * .42, 0, r[0] * .42)], 0); m[:, 1] = smooth(.016, .006, d) * smooth(r[1] * .5, r[1] * .75, q[:, 1])
    return v, f, m
def spots(tag): rs = np.random.default_rng(4 if tag == 'A' else 9); return [(s, z + rs.uniform(-.07, .07), rs.uniform(-.03, .03), rs.random()) for s in (1, -1) for z in (-.62, -.02, .60)]
def make(tag):
    if tag in 'AB':
        out = []; z0 = AT[tag]; mv = lambda v: v + [0, 0, z0]; v, f, m = cloth(tag); out.append(Piece(mv(v), f, 'cloth' + tag, None, m, 460, .85)); o = TOP + .006; rs = np.random.default_rng(5 if tag == 'A' else 6)
        W_ = []
        for s in (1, -1): e = .02 * rs.uniform(-1, 1); W_ += [beam((s * (.93 + e), .285, -BAY / 2 + .010), (s * (.93 - e), .287, BAY / 2 - .010), .125, .042, seed=int(s + 5)), beam((s * (1.065 + e), .285, -BAY / 2 + .022), (s * (1.065 - e), .283, BAY / 2 - .015), .125, .040, seed=int(s + 9))]
        out.append(Piece(mv(joined(W_)[0]), joined(W_)[1], 'bench' + tag, None, None, 210, .95)); G = []
        for s in (1, -1):
            G += [beam((s * 1.0 - .10 * s * k, 0, z), (s * 1.0 - .055 * s * k, .265, z), .050, .042, up=(0, 0, 1), seed=k + 2) for z in (-.86, .86) for k in (1, -1)] + [beam((s * .87, .250, z), (s * 1.13, .250, z), .05, .04, seed=3) for z in (-.86, .86)]
            G += [beam((s * .38, 0, z), (s * .33, TOP - .03, z), .070, .060, up=(1, 0, 0), seed=4) for z in (-.62, .62)]
        out.append(Piece(mv(joined(G)[0]), joined(G)[1], 'legs' + tag, None, None, 250, .45)); C, B, M = [], [], []
        for i, (s, z, dx, r) in enumerate(spots(tag)):
            C.append(lathe([(0, .012), (.062, .012), (.072, .016), (.100, .026), (.118, .028), (.121, .025), (.118, .020), (.080, .006), (.060, 0)], (s * .335, o, z), 44, 50, .003, i)); C.append(lathe([(0, .014), (.024, .014), (.034, .06), (.040, .108), (.043, .110), (.044, .106), (.036, .055), (.029, .012), (.032, .0)], (s * (.225 + dx), o, z + .13), 28, 50, .002, i + 9))
            if r < .6: B.append(bread((s * .335 + dx * .5, o + .012, z), (.050, .040, .038), i + 20, False))
        v = np.concatenate([c[0] for c in C]); f = joined(C)[1]; out.append(Piece(mv(v), f, 'pewter' + tag, None, None, 470, 1.25)); B += [bread((.02, o - .004, -.30), (.150, .095, .110), 1 + ord(tag)), bread((-.03, o - .004, .62), (.115, .085, .100), 2 + ord(tag))]; n = np.concatenate([b[2] for b in B]); out.append(Piece(mv(joined(B)[0]), joined(B)[1], 'bread' + tag, None, n, 300, 1.35))
        if tag == 'A': c = (.02, o, .17); hold = lathe([(0, .150), (.030, .150), (.036, .142), (.020, .132), (.014, .10), (.020, .075), (.013, .05), (.020, .030), (.058, .018), (.066, .010), (.064, 0)], c, 32, 70); out.append(Piece(mv(hold[0]), hold[1], 'holder', None, None, 110, 1.2)); q = V(*c); fw = lambda p: np.minimum(smin(limb(p - q, (0, .145, 0), (0, .245, 0), .021, .019), np.min([limb(p - q, (math.sin(a) * .020, .24, math.cos(a) * .020), (math.sin(a) * .026, .24 - l, math.cos(a) * .026), .006, .008) for a, l in ((.4, .09), (2.2, .05), (3.9, .12), (5.3, .04))], 0), .008), limb(p - q, (0, .24, 0), (.003, .285, 0), .004, .003)); w = sculpt(fw, q + [-.05, .10, -.05], q + [.05, .31, .05], .003); y = (w[0] - q)[:, 1]; out.append(Piece(mv(w[0]), w[1], 'candle', None, np.stack([smooth(.19, .25, y), smooth(.262, .272, y), 0 * y, 0 * y], 1), 90, 1.3))
        else: c = (.03, o, .15); j = lathe([(0, .17), (.040, .19), (.050, .212), (.056, .210), (.047, .176), (.082, .125), (.088, .07), (.062, .008), (.058, 0)], c, 40, 80, .004, 3); h = sculpt(lambda p: path(p - V(*c), [(.045, .192, 0), (.108, .182, 0), (.118, .12, 0), (.080, .07, 0)], [.0095, .0100, .0095, .0085], .01), V(*c) - .02, V(*c) + V(.15, .24, .05), .004); out.append(Piece(mv(joined([j, h])[0]), joined([j, h])[1], 'jug', None, None, 200, 1.2))
        return out
    if tag == 'ends': return [Piece(*end_(s)[:2], 'end' + ('N' if s < 0 else 'S'), None, end_(s)[2], 90, .8) for s in (-1, 1)]
    if tag == 'chair':
        C = []; bx = lambda a, b, w=.042, t=.042, up=(0, 1, 0), k=0: C.append(beam(a, b, w, t, up, seed=len(C)))
        for s in (1, -1): bx((s * .20, 0, .19), (s * .19, .46, .18), up=(0, 0, 1)); bx((s * .20, 0, -.20), (s * .195, .47, -.215), up=(0, 0, 1)); bx((s * .195, .45, -.212), (s * .185, 1.03, -.275), up=(0, 0, 1)); bx((s * .195, .20, .185), (s * .195, .20, -.205), .028, .028); bx((s * .196, .455, .19), (s * .196, .455, -.21), .03, .03)
        for y, z in ((.60, -.228), (.77, -.246), (.94, -.264)): bx((-.19, y, z), (.19, y, z), .018, .085)
        bx((-.195, .24, .187), (.195, .24, .187), .028, .028); bx((-.195, .455, .187), (.195, .455, .187), .03, .03); u = np.linspace(-.205, .205, 90); X, Z = np.meshgrid(u, u); d = np.maximum(np.abs(X), np.abs(Z)); Y = .468 - .022 * (1 - (d / .205) ** 2) + .004 * np.cos(d / .0125 * 2 * np.pi) + .003 * (noise(np.stack([X, Z, 0 * X], -1), 30, 2) - .5); q = np.array([[i * 90 + j, (i + 1) * 90 + j, (i + 1) * 90 + j + 1, i * 90 + j + 1] for i in range(89) for j in range(89)]); sv = np.stack([X, Y, Z], -1).reshape(-1, 3); sf = tris(q); sv2 = sv - [0, .012, 0]; seat = (np.concatenate([sv, sv2]), np.concatenate([sf, sf[:, ::-1] + len(sv)])); wv, wf = joined(C); nw = len(wv); v, f = joined([(wv, wf), seat])
        r = lambda a, ax: (lambda c, s: dict(x=np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), y=np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), z=np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]))[ax])(math.cos(math.radians(a)), math.sin(math.radians(a))); R = r(28, 'y') @ r(-84, 'x') @ r(7, 'z'); m = np.zeros((len(v), 4)); m[nw:, 0] = 1; m[nw:, 1] = np.tile((d / .205).ravel(), 2); m[:, 2] = np.concatenate([0 * wv[:, 0], np.tile((np.abs(X) > np.abs(Z)).ravel(), 2)]); w = v @ R.T + [.06, 0, .34]; w[:, 1] -= w[:, 1].min(); return [Piece(w, f, 'chair', None, m, 560, .9)]
    if tag == 'loaf':
        v, f, m = bread((0, -.01, 0), (.34, .235, .27), 77); rs = np.random.default_rng(3); cr = [sculpt(lambda p, c=V(math.sin(k * 2.4) * (.38 + .1 * (k % 3)), .012, math.cos(k * 2.4) * (.38 + .1 * (k % 3))): ball(p, c, (.030, .018, .024)) + .012 * (noise(p, 60, k) - .5), V(math.sin(k * 2.4) * (.38 + .1 * (k % 3)), .012, math.cos(k * 2.4) * (.38 + .1 * (k % 3))) - .05, V(math.sin(k * 2.4) * (.38 + .1 * (k % 3)), .012, math.cos(k * 2.4) * (.38 + .1 * (k % 3))) + .05, .005) for k in range(6)]; w, g = joined([(v, f), *cr]); return [Piece(w, g, 'loaf', None, np.concatenate([m, np.zeros((len(w) - len(v), 4))]), 380, .8)]

OAK = tone(0, (.012, .0075, .0045), .35, (.045, .027, .0155), .65, (.098, .062, .037), 1, (.23, .17, .115)); LINEN = tone(0, (.030, .028, .028), .3, (.095, .090, .084), .65, (.205, .192, .170), 1, (.36, .335, .29)); PLUM = tone(0, (.010, .0016, .006), .5, (.040, .0050, .024), 1, (.105, .018, .064)); PEWTER = tone(0, (.030, .031, .034), .5, (.115, .118, .125), 1, (.30, .30, .305)); CRUST = tone(0, (.030, .011, .003), .4, (.115, .048, .013), .75, (.235, .118, .038), 1, (.42, .28, .13)); BRASS = tone(0, (.030, .017, .005), .5, (.130, .075, .022), 1, (.33, .215, .080))
def paint(M, tags):
    n = len(M.P); P, N, ao, m = M.P.copy(), M.N, M.ao, M.mask; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .8, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, broad = curve(M, 2.5), curve(M, 7), curve(M, 20)
    def wood(i, grain, dark=0.): p = P[i]; g = fbm(p, grain, 5, 4); r = ridge(p, tuple(x * .6 for x in grain), 9, 3); x = .50 - dark + (g - .5) * .8 - smooth(.8, .97, r) * .30 + (fbm(p, 4, 13, 2) - .5) * .4 + cv[i] * .28 + wide[i] * .12 - smooth(.8, .3, ao[i]) * .3; col[i] = OAK(x); rough[i] = .66 - .16 * smooth(.2, .8, cv[i]); h[i] = (g - .5) * .0025 - smooth(.85, .98, r) * .0018
    for t, z0 in AT.items():
        i = is_('cloth' + t); p = P[i]; u = m[i, 0] * 1.7 - .85; z = m[i, 1] * 2.4 - 1.2; t_ = m[i, 2]; cr = m[i, 3]; q = np.stack([u, 0 * u, z], 1); sd = 1 if t == 'A' else 4; x = .60 + (fbm(q, (9, 1, 9), sd, 3) - .5) * .24 + (fbm(q, (70, 1, 70), sd + 2, 2) - .5) * .14 + wide[i] * .30 + broad[i] * .25 + cv[i] * .10 - smooth(.85, .3, ao[i]) * .35 - .10 * t_; c = LINEN(x); c = lerp(c, c * 1.25, (cr * .5)[:, None])
        au = np.abs(u); w = smooth(.135, .132, au); c = lerp(c, PLUM(x - .05 + .10 * (np.sin(z * 400) * .5)), w[:, None]); line = lambda d, k: smooth(k, k * .6, np.abs(d)); br = np.maximum(line(au - .150, .0035), line(au - .118, .0035)); c = lerp(c, LINEN(x + .25), (br * smooth(.133, .131, au))[:, None]); c = lerp(c, PLUM(x), (br * (au > .133))[:, None]); lo = au - WIDE
        # stitched along the runner and over the hem: a row of small loaves and flames
        k = z / .1375; e = (k % 1 - .5) * .1375; odd = np.floor(k) % 2; mot = np.where(odd > 0, np.hypot(e / .022, (au - .075) / .015), np.hypot(e / .010, (au - .075) / .024)); mk = smooth(1.05, .95, mot) * (1 - smooth(.72, .62, mot) * .75) ; c = lerp(c, LINEN(x + .18), (mk * .9)[:, None]); hemline = np.maximum(line(lo - .235, .004), line(lo - .262, .0025)); dots = smooth(.010, .008, np.hypot((z / .05 % 1 - .5) * .05, lo - .205)); c = lerp(c, PLUM(x + .1), (np.maximum(hemline, dots) * .85)[:, None])
        rs = np.random.default_rng(sd + 40); st = np.zeros(len(u))
        for _ in range(5): cx, cz, r = rs.uniform(-.42, .42), rs.uniform(-1, 1), rs.uniform(.03, .045); d = np.hypot(u - cx, z - cz) + .01 * (noise(q, 40, 3) - .5); st = np.maximum(st, np.exp(-((d - r) / .0035) ** 2) * smooth(.3, .6, noise(q, 22, _)) + .35 * smooth(r, r * .6, d) * (_ % 2)); st = np.maximum(st, smooth(.60, .72, fbm(q, (5, 1, 5), sd + 70, 3)) * .5)
        c = lerp(c, c * V(.62, .30, .34), (st * .75)[:, None]); crumb = smooth(.80, .84, noise(q, 95, sd)) * smooth(.5, .62, fbm(q, 9, sd + 9, 2)) * (t_ < .02); c = lerp(c, V(.26, .15, .06), (crumb * .9)[:, None]); col[i] = c; rough[i] = .92; thin[i] = .12; h[i] = (noise(q, (260, 1, 60), 3) + noise(q, (60, 1, 260), 4) - 1) * .0007 + mk * .0012 + crumb * .002
        wood(is_('bench' + t), (38, 70, 4.5)); wood(is_('legs' + t), (40, 5, 40), .22)
        i = is_('bench' + t); s = smooth(.35, .6, fbm(P[i], (5, 5, 2.4), 33, 3)); col[i] = lerp(col[i], col[i] * 1.35 + .004, (s * smooth(.3, .8, N[i, 1]))[:, None]); rough[i] -= .14 * s
        i = is_('pewter' + t); p = P[i]; x = .50 + (fbm(p, 24, 2, 3) - .5) * .55 + cv[i] * .35 + wide[i] * .2 - smooth(.8, .25, ao[i]) * .3; col[i] = PEWTER(x); metal[i] = .75; rough[i] = lerp(.26, .5, fbm(p, 40, 8, 2)); scr = smooth(.86, .95, ridge(p, (30, 30, 9), 4, 2)); h[i] = -scr * .0006
        i = is_('bread' + t); p = P[i]; x = .48 + .22 * m[i, 0] + (fbm(p, 26, 7, 3) - .5) * .55 + cv[i] * .18 - smooth(.8, .3, ao[i]) * .3; c = CRUST(x); c = lerp(c, V(.44, .33, .19), (m[i, 1] * .85)[:, None]); fl = smooth(.52, .72, fbm(p, 44, 17, 3)) * m[i, 0]; col[i] = lerp(c, V(.46, .41, .33), (fl * .55)[:, None]); rough[i] = .72; h[i] = (fbm(p, 90, 3, 2) - .5) * .0022
    for t in ('endN', 'endS'): i = is_(t); u = m[i, 0] * 1.7 - .85; q = np.stack([u, 0 * u, P[i][:, 1]], 1); x = .56 + (fbm(q, 9, 5, 3) - .5) * .24 + wide[i] * .3 + broad[i] * .25 - smooth(.85, .3, ao[i]) * .3; c = LINEN(x); au = np.abs(u); w = smooth(.135, .132, au); c = lerp(c, PLUM(x), w[:, None]); lo = m[i, 2] * FALL; hl = np.maximum(smooth(.004, .002, np.abs(lo - .235)), smooth(.0025, .0015, np.abs(lo - .262))); dt = smooth(.010, .008, np.hypot((u / .05 % 1 - .5) * .05, lo - .205)); col[i] = lerp(c, PLUM(x + .1), (np.maximum(hl, dt) * .85 * (1 - w))[:, None]); rough[i] = .92; thin[i] = .12
    i = is_('holder'); col[i] = BRASS(.52 + cv[i] * .4 + (fbm(P[i], 30, 2, 3) - .5) * .5); metal[i] = .8; rough[i] = .34
    i = is_('candle'); col[i] = lerp(body.WAX(.74 + cv[i] * .2 + (fbm(P[i], 30, 4) - .5) * .3), V(.4, .1, .03), m[i, 1:2]); glow[i] = np.maximum(m[i, 1], .16 * m[i, 0]); thin[i] = .5; rough[i] = .3
    i = is_('jug'); p = P[i]; y = p[:, 1] - TOP; x = .5 + (fbm(p, 20, 5, 3) - .5) * .6 + cv[i] * .25 + .06 * np.sin(y * 500); c = tone(0, (.018, .009, .005), .5, (.070, .036, .019), 1, (.19, .115, .065))(x); gl = smooth(.118, .126, y + .02 * noise(p, 30, 2)); col[i] = lerp(c, tone(0, (.05, .034, .016), 1, (.30, .225, .115))(x), gl[:, None]); rough[i] = lerp(.6, .18, gl)
    i = is_('chair'); wood(i, (22, 22, 22), .05); s = m[i, 0]; ring = m[i, 1] * .205; x = .5 + .35 * np.cos(ring / .0125 * 2 * np.pi) + (fbm(P[i], 60, 2, 2) - .5) * .5; rush = tone(0, (.030, .018, .007), .5, (.120, .080, .032), 1, (.26, .19, .085))(x); col[i] = lerp(col[i], rush, s[:, None]); rough[i] = lerp(rough[i], .85, s)
    i = is_('loaf'); p = P[i]; x = .4 + .2 * m[i, 0] + (fbm(p, 14, 7, 4) - .5) * .9 + cv[i] * .3; col[i] = lerp(tone(0, (.0035, .0024, .0040), .5, (.012, .0085, .0125), 1, (.040, .030, .041))(x), V(.17, .012, .105), (m[i, 1] * .9)[:, None]); glow[i] = .05 * m[i, 1]; rough[i] = lerp(.30, .5, fbm(p, 20, 3)); h[i] = (fbm(p, 30, 5, 3) - .5) * .006
    cre = smooth(-.7, .0, wide); col *= lerp(.6, 1, np.maximum(cre, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .08, 1), metal=metal, glow=np.clip(glow, 0, 1), thin=thin, normal=bump(M, h), ao=ao)

BONE = dict(A=(0, 2, 4), B=(1, 3))
def spread_out(L, tags):
    """The two bays become five; the thing on the floor each their own bone."""
    V_, N_, U_, F_, B_ = [], [], [], [], []; n = 0
    def put(sel, dz, bone):
        nonlocal n
        k = np.where(sel)[0]; back = np.full(len(L.v), -1); back[k] = np.arange(len(k)); f = L.f[sel[L.f[:, 0]]]; V_.append(L.v[k] + [0, 0, dz]); N_.append(L.n[k]); U_.append(L.uv[k]); F_.append(back[f] + n); B_.append(np.full(len(k), OLD.index[bone])); n += len(k)
    who = np.array([tags[p] for p in L.piece]); of = lambda t: np.array([x[-1] == t and x[:3] != 'end' or x in dict(A=('holder', 'candle'), B=('jug',))[t] for x in who])
    for t in 'AB':
        for b in BONE[t]: put(of(t), MID[b] - AT[t], f'bay{b + 1}')
    put(who == 'endN', 0, 'bay1'); put(who == 'endS', 0, 'bay5'); put(who == 'chair', 0, 'chair'); put(who == 'loaf', 0, 'loaf')
    Q = Low(); Q.v, Q.n, Q.uv, Q.f = map(np.concatenate, (V_, N_, U_, F_)); j = np.concatenate(B_); return Q, np.stack([j, j], 1), np.tile([1., 0.], (len(j), 1))
if __name__ == '__main__':
    what = sys.argv[1:] or ['sculpt', 'bake', 'paint']; S = int(os.environ.get('SIZE', 1024))
    if 'sculpt' in what: P = [q for t in ('A', 'B', 'ends', 'chair', 'loaf') for q in make(t)]; pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); print([(p.tag, len(p.f), p.tris) for p in P])
    if 'bake' in what:
        P = pickle.load(open(f'{T}/pieces.pkl', 'rb')); far = {'chair': (4., 0, 0), 'loaf': (-4., 0, 0)}
        for p in P: p.v = p.v + far.get(p.tag, 0)          # each in its own light
        L = low(P, S, 2); M = bake(L, P, S)
        for k, p in enumerate(P):
            if p.tag in far: L.v[L.piece == k] -= far[p.tag]
        pickle.dump((L, M, [p.tag for p in P]), open(f'{T}/bake.pkl', 'wb'))
    if 'paint' in what: L, M, tags = pickle.load(open(f'{T}/bake.pkl', 'rb')); Q, j, w = spread_out(L, tags); print(len(Q.f), 'triangles'); ship(NAME, Q, j, w, M, paint(M, tags), OLD)
