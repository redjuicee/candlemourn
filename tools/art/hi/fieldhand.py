"""What the men of the Long Field share: their bones, bare arms, fists round a snath, the scythe, corduroy tied with straw, boots, straw hats, and how all of it is painted.

    F = Hand('harvey')      F.J the joints, F.OLD the old body. The parts are fields in metres, `F.paint(M, tags, ...)` is a table of stuffs with their colours.
"""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
from pour import rivers, skin_paint, wax_paint
sym = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def frame(ax, other): o = norm(np.cross(ax, other)); return o, np.cross(ax, o)
def tube(p, pts, rs, k=.01):
    d = limb(p, pts[0], pts[1], rs[0], rs[1])
    for i in range(1, len(pts) - 1): d = smin(d, limb(p, pts[i], pts[i + 1], rs[i], rs[i + 1]), k)
    return d
def crease(p, f, seed, by, sharp=.7):
    """Folds with round backs and narrow bottoms, by a phase f."""
    w = np.sin(f + 4 * noise(p, 5, seed)); return by * (np.sign(w) * np.abs(w) ** sharp * .5 + .5) * lerp(.35, 1.2, noise(p, 4, seed + 1))

class Hand:
    def __init__(s, name):
        s.name = name; s.OLD = glb.load(os.path.join(HERE, 'rigs', name + '.glb')); s.J = {k: V(*s.OLD.rest[i]) for i, k in enumerate(s.OLD.names)}; s.T = f'/tmp/hi_{name}'; os.makedirs(s.T, exist_ok=True); s.P = []; s.t0 = time.time()
    # ---- bones
    def one(s, name): return lambda v: (np.tile([s.OLD.index[name], 0], (len(v), 1)), np.tile([1., 0.], (len(v), 1)))
    def two(s, cols, names): w = np.stack([c * np.ones(len(cols[-1])) for c in cols], 1); o = np.argsort(-w, 1)[:, :2]; x = np.take_along_axis(w, o, 1); return np.array([s.OLD.index[n] for n in names])[o], x / np.maximum(x.sum(1, keepdims=True), 1e-9)
    def along(s, names, pts, soft=.05):
        """Down a limb: which stretch of it a corner lies by, blended round each joint."""
        P_ = [V(*q) for q in pts]; L = np.r_[0, np.cumsum([np.linalg.norm(b - a) for a, b in zip(P_, P_[1:])])]
        def f(v):
            p = v.astype(np.float32); best = np.full(len(p), 9.); t_ = np.zeros(len(p))
            for i, (a, b) in enumerate(zip(P_, P_[1:])): t = sat(((p - a) @ (b - a)) / float((b - a) @ (b - a))); d = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1); m = d < best; best[m] = d[m]; t_[m] = (L[i] + t * (L[i + 1] - L[i]))[m]
            k = [smooth(L[i] - soft, L[i] + soft, t_) for i in range(1, len(names))]; return s.two([(k[i - 1] if i else 1.) * ((1 - k[i]) if i < len(names) - 1 else 1.) * np.ones(len(p)) for i in range(len(names))], names)
        return f
    def arm(s, n): J = s.J; h = J['hand' + n]; return s.along(['arm' + n, 'fore' + n, 'hand' + n], [J['arm' + n], J['fore' + n], h, h + norm(h - J['fore' + n]) * .12])
    def leg(s, n, first='hips'): J = s.J; return s.along([first, 'leg' + n, 'shin' + n, 'foot' + n], [J['leg' + n] + V(0, .20, 0), J['leg' + n], J['shin' + n], J['foot' + n], J['foot' + n] + V(0, -.05, .15)], .07)
    # ---- making
    def add(s, field, lo, hi_, step, tag, tris, density=1.0, mask=None, keep=1, bones=None):
        v, f = biggest(*sculpt(field, V(*lo), V(*hi_), step), keep, 400); s.P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - s.t0), flush=True)
    def mesh(s, v, f, tag, tris, density=1.0): v, f = biggest(v, f, 1, 3000); s.P.append(Piece(v, f, tag, None, None, tris, density)); print(tag, len(f), flush=True)
    def done(s): P, s.P = s.P, []; return P
    def keep(s, P, what='pieces'): pickle.dump(P, open(f'{s.T}/{what}.pkl', 'wb')); return P

    # ---- legs
    def leg_(s, p, n, r):
        """Corduroy, bagged over a tie of straw under the knee."""
        A, B, C = s.J['leg' + n], s.J['shin' + n], s.J['foot' + n]; tie = lerp(B, C, .22); d = smin(limb(p, A + V(0, .03, 0), lerp(A, B, .6), r * 1.02, r * .86), limb(p, lerp(A, B, .6), B, r * .86, r * .76), .04); d = smin(d, limb(p, B, tie, r * .78, r * .50), .03); y = p[:, 1]
        low = smin(limb(p, tie - V(0, .02, 0), lerp(B, C, .5), r * .62, r * .70), limb(p, lerp(B, C, .5), C + V(0, .08, 0), r * .70, r * .62), .04); a = np.arctan2(p[:, 0] - B[0], p[:, 2] - B[2]); d = np.minimum(smin(d, low, .012), 9.)
        k = crease(p, y * 38 + a * 1.3 + 2 * np.sin(a * 2), 11, r * .15) * (smooth(A[1] - .1, B[1] + .1, y) * smooth(tie[1], B[1] + .02, y) + .8 * smooth(lerp(B, C, .5)[1], C[1] + .10, y)) + crease(p, a * 6 + y * 5, 13, r * .10) * smooth(B[1], A[1], y); return d - k
    def tie_(s, p, n, r):
        B, C = s.J['shin' + n], s.J['foot' + n]; c = lerp(B, C, .22); v = p - c; ax = norm(B - C); h = v @ ax; rr = np.linalg.norm(v - h[:, None] * ax, axis=1); o, w = frame(ax, V(0, 0, 1)); a = np.arctan2(v @ o, v @ w); d = np.hypot(rr - r * .60, np.maximum(np.abs(h) - .014, 0)) - .013 - .004 * np.sin(a * 24 + h * 300); s_ = 1 if n == 'L' else -1
        for k in range(5): q = c + V(s_ * r * .62, 0, .04); d = np.minimum(d, limb(p, q, q + V(s_ * (.05 + .018 * k), -.05 - .03 * k, .03 * (k - 2)), .0085, .0055))
        return d
    def boot_(s, p, n, k, side):
        C = s.J['foot' + n]; q = (p - C) / k; q = np.stack([q[:, 0] * side, q[:, 1], q[:, 2]], 1); d = smin(ball(q, (.004, -.035, .01), (.070, .062, .085)), ball(q, (.010, -.050, .125), (.066, .044, .100)), .05); d = smin(d, limb(q, (0, .115, -.012), (0, -.01, -.01), .072, .066), .04)
        d = d - .008 * np.exp(-((np.abs(q[:, 2] - .045 - .4 * q[:, 1])) / .012) ** 2) * smooth(.02, -.02, q[:, 1]) - crease(q, q[:, 1] * 70 + q[:, 2] * 30, 21, .007) * smooth(-.03, .03, q[:, 1]) * smooth(.14, .09, q[:, 1]); top = np.hypot(np.hypot(q[:, 0], q[:, 2] + .012) - .074, q[:, 1] - .115) - .010; d = smin(d, top, .006); d = smax(d, -limb(q, (0, .30, -.012), (0, .11, -.012), .062, .060), .006)
        sole = box(q, (.010, -.083, .062), (.062, .013, .150), .012); lace = 9.
        for i in range(3): lace = np.minimum(lace, limb(q, (-.035, .015 + .032 * i, .072 - .012 * i), (.035, .022 + .032 * i, .070 - .012 * i), .0055, .0055))
        return np.minimum(np.minimum(d, sole), lace) * k * .9
    # ---- arms and hands
    def forearm(s, p, n, k, up=False):
        """Bare from the elbow, or from the shoulder: an arm that has mown for thirty summers. k: how thick."""
        A, B, C = s.J['arm' + n], s.J['fore' + n], s.J['hand' + n]; sd = 1 if n == 'L' else -1; e = norm(C - B); o = norm(np.cross(e, V(0, 1, 0))); u = np.cross(o, e); d = smin(limb(p, B, lerp(B, C, .30), .074 * k, .088 * k), limb(p, lerp(B, C, .30), C, .088 * k, .046 * k), .03); d = smin(d, ball(p, lerp(B, C, .24) + u * .018 * k + o * .012 * sd, (.060 * k, .085 * k, .060 * k)), .03); d = smin(d, ball(p, B - e * .015, .062 * k), .02)
        for x in (-.026, 0, .024): d = smin(d, limb(p, lerp(B, C, .55) + (o * x * 1.2 + u * .048) * k, lerp(B, C, .97) + (o * x + u * .026) * k, .013 * k, .010 * k), .010)
        if up: m = lerp(A, B, .46); d = smin(d, limb(p, A, B, .092 * k, .064 * k), .035); d = smin(d, ball(p, A + V(sd * .022, .005, 0), (.112 * k, .115 * k, .110 * k)), .04); d = smin(d, ball(p, m + V(sd * .012, 0, .034 * k), (.058 * k, .118 * k, .058 * k)), .03); d = smin(d, ball(p, m + V(sd * .012, .02, -.036 * k), (.052 * k, .125 * k, .050 * k)), .03)
        return d
    def fist(s, p, c, ax, n, k):
        """Four fingers and a thumb round a shaft through c along ax."""
        W = s.J['hand' + n]; c = V(*c); back = norm((W - c) - ax * float((W - c) @ ax)); up = np.cross(ax, back); v = p - c; h = v @ ax; x, y = v @ back, v @ up; rr = np.hypot(x, y); a = np.arctan2(y, -x); d = 9.
        for j in range(4): hj = (j - 1.5) * .0335 * k; r0 = .0405 * k; t = (.0185 - .0012 * abs(j - 1.2)) * k; d = np.minimum(d, np.hypot(rr - r0 - .004 * k * np.cos(a * 3 + .4), h - hj - .004 * k * np.sin(a)) - t * (1 + .10 * np.cos(a * 3 + .4)))
        d = smin(d, smin(limb(p, W, c + back * .058 * k, .047 * k, .052 * k), ball(p, c + back * .050 * k, (.052 * k,) * 3), .03), .012); d = smin(d, limb(p, c + back * .050 * k + ax * .045 * k, c - back * .020 * k + ax * .072 * k - up * .040 * k, .022 * k, .016 * k), .010); return d
    # ---- the scythe
    def scythe(s, rf, d0, out, back, length, width, grips, k):
        rf, d0 = V(*rf), V(*d0); side = norm(np.cross(d0, V(0, 1, 0))); bite = -np.cross(side, d0); side = norm(np.cross(d0, bite)); e = rf + d0 * out; at = lambda t: rf + d0 * t + side * .030 * k * np.sin((t + back) / (out + back) * 2 * np.pi); s.sc = (rf, d0, bite, side, e, length, width, out, back)
        ts = [-back, -back * .5, -.1, .1, .4, out * .45, out * .65, out * .83, out - .02]; pts = [at(t) for t in ts]; rs = [r * k for r in (.030, .034, .034, .034, .033, .033, .032, .034, .040)]
        def shaft(p):
            d = tube(p, pts, rs, .02); q = (p - rf) @ d0; d = d - .003 * k * (noise(p, (30, 30, 30), 3) - .5) - .010 * k * np.exp(-((q - out * .52) / .025) ** 2) - .008 * k * np.exp(-((q + back * .62) / .02) ** 2)
            for g in grips: c = at(g); d = smin(d, tube(p, [c, c - bite * .09 * k + side * .02, c - bite * .20 * k + side * .035 * k], [.026 * k, .021 * k, .028 * k], .01), .008); v = p - c; h = v @ d0; rr = np.linalg.norm(v - h[:, None] * d0, axis=1); d = np.minimum(d, np.hypot(rr - .038 * k, np.maximum(np.abs(h) - .022, 0)) - .007 * k)
            for o in (.17, .08): c = e - d0 * o; v = p - c; h = v @ d0; rr = np.linalg.norm(v - h[:, None] * d0, axis=1); d = np.minimum(d, np.hypot(rr - .042 * k, np.maximum(np.abs(h) - .026, 0)) - .008 * k)
            return d
        def blade(p):
            v = p - e; b = v @ bite; along = -(v @ d0); z = v @ side; t = b / length + .06; T = sat(t); base = length * .30 * T ** 2.0 - length * .06 * np.sin(np.pi * np.minimum(1, T * 1.3)); w = width * np.where(T > .12, 1.0, .55 + 3.7 * T) * (1 - T ** 2.6) + .004; nick = .012 * smooth(.62, .85, noise(p, 32, 4)) * k; u = along - base; edge = np.maximum(-u, u - w + nick); edge = np.maximum(edge, np.maximum(-t * length, (t - 1.0) * length)); th = lerp(.0075, .0030, sat(u / np.maximum(w, .01))) * k; d = np.maximum(edge * .8, np.abs(z) - th); rib = np.hypot(np.hypot(u - .006, z), np.maximum(np.maximum(-t, t - .97) * length, 0)) - .012 * k * (1 - .6 * T); return smin(np.minimum(d, rib), limb(p, e, e + bite * .10 * k - d0 * .02, .034 * k, .020 * k), .01)
        q = np.array([at(-back), at(out), e + bite * length, e + bite * length - d0 * length * .4, e - d0 * width * 1.2 - bite * .1, e + d0 * .1 - bite * .1]); g = np.array([at(g) - bite * .22 * k for g in grips]); return shaft, (np.r_[q[:2], g].min(0) - .07, np.r_[q[:2], g].max(0) + .07), blade, (q[1:].min(0) - .05, q[1:].max(0) + .05)
    # ---- a hat
    def hat(s, c, R, wide, crown, high, seed=5, wick=None, bite=2.1, hole=.05, up=0.0):
        """Plaited straw round a crown; gone at one side; burnt through where the candle came up. R: pitch, roll. up: how far its front is turned up, or nobody sees who wears it."""
        def f(p):
            q = wax.turn(p, c, pitch=R[0], roll=R[1]); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); far = smooth(crown, wide, r); E = wide * (1 + .035 * np.sin(a * 3 + 1) - .20 * smooth(.32, .0, np.abs(a - bite)) + .10 * (noise(np.stack([a * 9, 0 * a, 0 * a], 1), 1.0, seed) - .5)); fr = up * smooth(.35, .95, np.cos(a)); E = E * (1 - .30 * fr); y = q[:, 1] - high * smooth(crown * 1.16, crown * .80, r) + far * wide * (1 - 1.15 * fr) * (.20 + .10 * np.sin(a * 2 + .6) + .06 * np.sin(a * 3 + 2)) + .010 * high * 0
            d = np.hypot(np.maximum(r - E, 0), np.maximum(np.abs(y) - .0050 - .016 * smooth(crown * .74, crown * .84, r) * smooth(crown * 1.18, crown * 1.08, r), 0)) - .006 - .0028 * np.sin(r * 330 + a * .5); band = np.maximum(np.abs(r - crown * 1.13) - .012, np.abs(q[:, 1] - high * .26) - high * .20); d = smin(d * .72, band, .006); top = smax(np.abs(q[:, 1] - high * .98 + .02 * (r / crown) ** 2 * high) - .006, r - crown * .86, .006); d = smin(d, top, .008)
            return d if wick is None else smax(d, -np.linalg.norm((p - wick) * V(1, .35, 1), axis=1) + hole + .02 * (noise(p, 36, 8) - .5), .005)
        s.hatc = (c, R, crown, high, wick, hole); return f

# ------------------------------------------------------------------------------------------------ paint
class Table:
    """One painter for each kind of stuff. Every call takes tags and colours (linear) and writes into the maps; done() gives them back."""
    def __init__(s, M, tags, F):
        n = len(M.P); s.M, s.P, s.N, s.F, s.tags = M, M.P, M.N, F, tags; s.col = np.zeros((n, 3), np.float32); s.rough = np.full(n, .85, np.float32); s.metal, s.glow, s.thin, s.h = (np.zeros(n, np.float32) for _ in range(4)); s.cv, s.wide, s.mid = curve(M, 2.5), curve(M, 10), curve(M, 5)
    def on(s, *t): return np.isin(s.M.piece, [s.tags.index(k) for k in t if k in s.tags])
    def cloth(s, tags, dark, light, crest, weave=1.0, seed=0, low=0.0, cord=0.0, mud=(.062, .040, .025), stain=.8):
        b = s.on(*tags)
        if not b.any(): return b, None, None
        p, wide, mid = s.P[b], s.wide[b], s.mid[b]; t1, t2 = np.sin((p[:, 0] + p[:, 2] * .6) * 700), np.sin(p[:, 1] * 740 + p[:, 2] * 320); slub = fbm(p, (55, 10, 55), 4 + seed, 3) * .5 + fbm(p, (10, 55, 10), 5 + seed, 3) * .5; big = smooth(.3, .7, fbm(p, 4.5, 60 + seed)); fold = smooth(-.70, .60, wide * .7 + mid * .5); c = lerp(V(*dark), V(*light), big[:, None]) * lerp(.62, 1.45, slub)[:, None]
        if cord: a = np.arctan2(p[:, 0] - np.sign(p[:, 0]) * .17, p[:, 2]); k = np.sin(a * cord) * .5 + .5; c = c * lerp(.55, 1.25, k)[:, None]; s.h[b] += k * .0016
        c = c * lerp(.13, 1.35, fold)[:, None]; c = lerp(c, V(*crest), (smooth(.25, .95, mid * .6 + wide * .6) * .62 * lerp(.5, 1, slub))[:, None]); c = lerp(c, c * V(.55, .50, .46), (smooth(.56, .74, fbm(p, 6, 90 + seed, 4)) * stain)[:, None])
        if low: d = smooth(low, low * .25, p[:, 1] + (fbm(p, 7, 7) - .5) * .45); c = lerp(c, V(*mud) * lerp(.4, 1.3, fold)[:, None], (d * .85)[:, None])
        s.col[b] = c; s.rough[b] = .92; s.h[b] += np.maximum(t1, t2) * .0005 * weave + (slub - .5) * .0026; return b, p, fold
    def wax(s, tags, wick, burnt, pale=1.0, bone=.3, tone=((.70, .595, .425), (.43, .325, .195), (.120, .058, .024))):
        """Dead skin where the first mask is 0, tallow where it is 1; the second mask is darkness (sockets, mouth)."""
        b = s.on(*tags)
        if not b.any(): return b
        p = s.P[b]; w, dark, web, pl = s.M.mask[b].T; k, sr, sh = skin_paint(p, s.cv[b], s.mid[b], s.wide[b], pl * .9 + bone); wx, wr, wh, soot, gl = wax_paint(p, s.N[b], s.cv[b], s.mid[b], s.wide[b], s.M.ao[b], *(V(*c) for c in tone), V(*wick), burnt); c = lerp(k, wx * pale, w[:, None]); c = lerp(c, V(.008, .005, .006), (smooth(.15, .7, dark) * .97)[:, None]); s.col[b] = c; s.rough[b] = lerp(sr, wr, w); s.glow[b] = gl * w; s.thin[b] = w * .50 * (1 - soot); s.h[b] = lerp(sh, wh, w); return b
    def leather(s, tags, dark, light, edge, r=.55, mud=0.0, seed=0):
        b = s.on(*tags)
        if not b.any(): return b
        p = s.P[b]; g = fbm(p, 14, 5 + seed); c = lerp(V(*dark), V(*light), g[:, None]); cr = ridge(p, 40, 9 + seed, 2); c = c * lerp(.20, 1.15, smooth(-.7, .3, s.mid[b]))[:, None]; w = smooth(.12, .7, s.cv[b]) * lerp(.5, 1, smooth(.3, .6, fbm(p, 30, 8, 2))); c = lerp(c, V(*edge), (w * .7)[:, None]); s.rough[b] = lerp(r, r + .25, fbm(p, 22, 6)) - w * .08; s.h[b] = -smooth(.86, .97, cr) * .0018 + (fbm(p, 90, 7, 2) - .5) * .0014
        if mud: d = smooth(mud, mud * .15, p[:, 1] + (fbm(p, 14, 6) - .5) * .22); c = lerp(c, V(.070, .045, .028), (d * .85)[:, None]); s.rough[b] = lerp(s.rough[b], .85, d); s.h[b] += d * (fbm(p, 45, 2, 3) - .5) * .005
        s.col[b] = c; return b
    def wood(s, tags, dark, light, ax, grips=()):
        b = s.on(*tags)
        if not b.any(): return b
        p = s.P[b]; o, w = frame(V(*ax), V(0, 1, 0)); q = np.stack([p @ o, p @ w, p @ V(*ax)], 1); g = fbm(q, (85, 85, 5), 3, 3); c = lerp(V(*dark), V(*light), smooth(.2, .8, g)[:, None]) * lerp(.35, 1.2, smooth(-.6, .4, s.mid[b]))[:, None]; c = lerp(c, V(*light) * 1.6, (smooth(.25, .8, s.cv[b]) * .5)[:, None])
        for g_ in grips: c = lerp(c, c * V(.42, .36, .30), smooth(.18, .08, np.linalg.norm(p - V(*g_), axis=1))[:, None])                     # where hands have been for thirty years
        s.col[b] = c; s.rough[b] = lerp(.72, .50, g); s.h[b] = (g - .5) * .0018; return b
    def blade(s, tag='blade'):
        """Hammered, rusted on the back, a hand's breadth of bright edge that has been whetted today."""
        b = s.on(tag)
        if not b.any(): return b
        rf, d0, bite, side, e, length, width, out, back = s.F.sc; p = s.P[b]; v = p - e; t = sat((v @ bite) / length + .06); u = (-(v @ d0) - (length * .30 * t ** 2 - length * .06 * np.sin(np.pi * np.minimum(1, t * 1.3)))) / np.maximum(width * (1 - t ** 2.6), .01); bright = smooth(.52, .72, u + (fbm(p, 14, 3) - .5) * .25); rust = smooth(.42, .66, fbm(p, 13, 61, 4)) * (1 - bright); c = lerp(V(.085, .080, .080), V(.17, .165, .165), fbm(p, 20, 3)[:, None]); c = lerp(c, V(.105, .045, .020), (rust * .9)[:, None]); c = lerp(c, V(.52, .52, .53), (bright * .92)[:, None]); c = lerp(c, V(.60, .59, .58), (smooth(.2, .7, s.cv[b]) * .6)[:, None]); hone = np.sin(((v @ bite) * .8 + (v @ d0)) * 900) * bright
        s.col[b] = c; s.metal[b] = 1 - rust * .85; s.rough[b] = np.clip(lerp(lerp(.50, .85, rust), .26, bright) + hone * .05, .12, 1); s.h[b] = rust * (fbm(p, 60, 4) - .5) * .002 + hone * .00015; return b
    def straw(s, tags, dark=(.21, .130, .040), light=(.52, .355, .135)):
        b = s.on(*tags)
        if not b.any(): return b
        p = s.P[b]; g = fbm(p, 50, 3, 3); s.col[b] = lerp(V(*dark), V(*light), g[:, None]) * lerp(.18, 1.2, smooth(-.6, .4, s.mid[b]))[:, None]; s.rough[b] = .72; s.thin[b] = .28; s.h[b] = (g - .5) * .002; return b
    def hat(s, tag, band, dark=(.135, .085, .032), light=(.42, .285, .110)):
        b = s.on(tag)
        if not b.any(): return b
        c0, R, crown, high, wick, hole = s.F.hatc; q = wax.turn(s.P[b], c0, pitch=R[0], roll=R[1]); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); pl = np.sin(r * 330 + a * .5) * .5 + .5; br = np.sin(a * r * 240 + np.floor(r * 330 / 6.283) * 2) * .5 + .5; c = lerp(V(*dark), V(*light), (pl * .55 + br * .45)[:, None]) * lerp(.25, 1.15, smooth(-.6, .3, s.mid[b]))[:, None]; c = lerp(c, c * V(.45, .42, .42), (smooth(.5, .75, fbm(s.P[b], 5, 15, 3)) * .8)[:, None]); rb = (np.abs(r - crown * 1.13) < .020) & (np.abs(q[:, 1] - high * .26) < high * .24)
        c = np.where(rb[:, None], V(*band) * lerp(.4, 1.3, fbm(s.P[b], 30, 4))[:, None], c)
        if wick is not None: c = c * (1 - .92 * smooth(hole * 2.1, hole * 1.05, np.linalg.norm((s.P[b] - wick) * V(1, .4, 1), axis=1)))[:, None]
        s.col[b] = c; s.rough[b] = .8; s.h[b] = (pl * .5 + br * .5) * .0020; s.thin[b] = .12; return b
    def iron(s, b, rust=.6): p = s.P[b]; ru = smooth(.40, .70, fbm(p, 24, 3)) * rust; c = lerp(V(.060, .058, .062), V(.12, .050, .022), ru[:, None]); s.col[b] = lerp(c, V(.36, .35, .34), (smooth(.2, .7, s.cv[b]) * .6)[:, None]); s.metal[b] = lerp(.9, .15, ru); s.rough[b] = lerp(.42, .85, ru)
    def wick(s, at):
        b = s.on('wick'); s.col[b] = V(.012, .010, .009); s.rough[b] = .95; s.glow[b] = smooth(at[1] + .010, at[1] + .034, s.P[b][:, 1])
    def done(s): col = s.col * lerp(.60, 1.12, smooth(-.5, .8, s.N[:, 1]))[:, None]; return dict(colour=np.clip(col, 0, .85), rough=np.clip(s.rough, .08, 1), metal=s.metal, glow=s.glow, thin=np.clip(s.thin, 0, 1), normal=bump(s.M, s.h), ao=np.clip(s.M.ao * lerp(.6, 1, smooth(-.7, .1, s.wide)), 0, 1))

def tall_pictures(mid, size):
    """posed.py thinks of people: these are taller."""
    import posed; posed.clay.__defaults__ = (None, ((20, 52), (110, 30), (200, 52), (0, 5)), 430, 600, (0, mid, 0), size * .92, 10); posed.poses.__defaults__ = (330, 330, (35, 40), 6, size * 1.15, (0, mid * .85, .1))
