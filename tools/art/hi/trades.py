"""What the Ringer, the Sexton and the Teller share beyond tailor.py: rope, fleece, coiled straw, beards, big boots, bare arms, and how those are painted.

    p = rope('rope', path, .014)           a laid rope of three strands along a path, with its own light triangles
    K = Trade(M, tags)                     Stuff and more: K.rope(...), K.fleece(...), K.bronze(...), K.straw(...)
"""
import os, sys
import numpy as np
from hi import *
from cloth import *
from tailor import Hero, Stuff, fall, polar, tube
import mourner as MO, wax

# ------------------------------------------------------------------------------------------------ shapes
def spline(P, n):
    """n points along a smooth line through P, evenly apart."""
    P = np.asarray(P, float); s = np.linspace(0, len(P) - 1, 400); Q = np.stack([ndi.map_coordinates(np.r_[2 * P[:1] - P[3:0:-1], P, 2 * P[-1:] - P[-2:-5:-1]][:, k] if len(P) > 3 else P[:, k], [s + (3 if len(P) > 3 else 0)], order=3 if len(P) > 3 else 1, mode='nearest') for k in range(3)], 1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, Q[:, k]) for k in range(3)], 1), t
def frames(C, up=(0, 1, 0)):
    T = norm(np.gradient(C, axis=0)); N = np.zeros_like(T); q = np.asarray(up, float) + 1e-3
    for i, t in enumerate(T): q = q - t * (q @ t); q = q / max(np.linalg.norm(q), 1e-9); N[i] = q
    return T, N, np.cross(T, N)
def sweep(C, ring, up=(0, 1, 0)):
    """ring(i share along 0..1, metres along, angles) -> (a, b) offsets; gives v, f of a closed tube with flat ends."""
    T, N, B = frames(C, up); a, b = ring; V_ = C[:, None] + N[:, None] * a[..., None] + B[:, None] * b[..., None]; m, n = a.shape; f = tri(quads(m, n, True)); v = np.concatenate([V_.reshape(-1, 3), C[:1], C[-1:]]); k = np.arange(n); f = np.concatenate([f, np.stack([np.full(n, m * n), k, (k + 1) % n], 1), np.stack([np.full(n, m * n + 1), (m - 1) * n + (k + 1) % n, (m - 1) * n + k], 1)])
    vol = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum(); return v, (f if vol > 0 else f[:, ::-1])
def rope(tag, path, r, bones=None, weights=None, density=.8, lay=5.0, seg=None, sides=6, thick=None, step=.004, flat=None):
    """Masks: 0 which strand (its middle 1, the groove 0), 1 share of the length, 2 metres along over 2."""
    C, t = spline(path, 9); L = t[-1]; n = max(12, int(L / step)); C, t = spline(path, n); A = np.linspace(0, 2 * np.pi, 21)[:-1][None]; R = r * (np.ones(n) if thick is None else thick(t / L))[:, None]; ph = A - (t / (r * lay))[:, None]; s = np.abs(np.cos(ph * 1.5)); rr = R * (.80 + .24 * s ** .6)
    v, f = sweep(C, (rr * np.cos(A), rr * np.sin(A) * np.ones_like(rr))); K = np.zeros((len(v), 4), np.float32); K[:-2, 0] = s.ravel(); K[:-2, 1] = np.repeat(t / L, 20); K[:-2, 2] = np.repeat(t / 2, 20); K[-1, 1] = 1
    m = seg or max(6, int(L / (r * 3.2))); C2, t2 = spline(path, m); a = np.linspace(0, 2 * np.pi, sides + 1)[:-1][None]; R2 = r * 1.0 * (np.ones(m) if thick is None else thick(t2 / L))[:, None]; lo = sweep(C2, (R2 * np.cos(a), R2 * np.sin(a)))
    p = Piece(v, f, tag, bones, K, len(lo[1]), density); p.low = lo; p.weights = weights; return p
def strap(tag, path, w, th, up, bones=None, weights=None, density=.8, seg=18, face=None):
    """A flat band; up is what its flat side looks along (roughly), or face(C) gives it per point."""
    def ring_(n):
        C, t = spline(path, n); T = norm(np.gradient(C, axis=0)); U = np.broadcast_to(np.asarray(up, float), C.shape) if face is None else face(C); U = norm(U - T * (U * T).sum(1, keepdims=True)); W = np.cross(T, U); return C, U, W, t
    def make(n, prof):
        C, U, W, t = ring_(n); P = C[:, None] + W[:, None] * prof[None, :, :1] * w + U[:, None] * prof[None, :, 1:] * th; m, k = P.shape[:2]; f = tri(quads(m, k, True)); v = np.concatenate([P.reshape(-1, 3), C[:1], C[-1:]]); q = np.arange(k); f = np.concatenate([f, np.stack([np.full(k, m * k), q, (q + 1) % k], 1), np.stack([np.full(k, m * k + 1), (m - 1) * k + (q + 1) % k, (m - 1) * k + q], 1)]); vol = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum(); return v, (f if vol > 0 else f[:, ::-1]), t
    x = np.linspace(-1, 1, 15); y = 1 - .35 * np.abs(x) ** 6; edge = fall(np.abs(x), .80, .10) * .25; top = np.stack([x, y - edge + .12 * fall(np.abs(x), .93, .06)], 1); prof = np.concatenate([top, np.stack([x[::-1], -.6 * np.ones(15)], 1)]); v, f, t = make(int(max(40, spline(path, 9)[1][-1] / .004)), prof); K = np.zeros((len(v), 4), np.float32); K[:-2, 0] = np.tile(np.r_[x, x[::-1]] * .5 + .5, len(t)); K[:-2, 1] = np.repeat(t / t[-1], 30); K[:-2, 2] = np.repeat(t / 2, 30)
    lv, lf, _ = make(seg, np.array([(-1, .55), (-.6, 1.), (.6, 1.), (1, .55), (1, -.6), (-1, -.6)])); p = Piece(v, f, tag, bones, K, len(lf), density); p.low = (lv, lf); p.weights = weights; return p
def turned(tag, prof, n=64, by=.0, c=(0, 0, 0), ripple=None, tris=500, density=1.0, seg=20, keep=None, mask=None):
    """A closed body of revolution about y. prof: (radius, height) rows from one end on the axis to the other; keep: rows for the light one."""
    P = np.asarray(prof, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.unique(np.r_[np.linspace(0, d[-1], max(24, int(d[-1] / .003))), d]); Q = np.stack([np.interp(t, d, P[:, k]) for k in (0, 1)], 1); N = np.stack([np.gradient(Q[:, 1]), -np.gradient(Q[:, 0])], 1); N = norm(N)
    def body(Q, N, k, rip):
        th = np.arange(k) / k * 2 * np.pi; rows = [np.stack([np.sin(th) * q[0], np.full(k, q[1]), np.cos(th) * q[0]], 1) + (rip[i][:, None] * np.stack([np.sin(th) * N[i, 0], np.full(k, N[i, 1]), np.cos(th) * N[i, 0]], 1) if rip is not None else 0) for i, q in enumerate(Q)]; v = np.concatenate(rows); f = tri(quads(len(Q), k, True)); a = v[f]; f = f[np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-10]; vol = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum(); return v + np.asarray(c), (f if vol > 0 else f[:, ::-1])
    rip = None
    if ripple is not None: th = np.arange(n) / n * 2 * np.pi; rip = [ripple(th, t[i] / d[-1], Q[i]) * np.ones(n) for i in range(len(Q))]
    v, f = body(Q, N, n, rip); K = np.zeros((len(v), 4), np.float32); K[:, 0] = np.tile(np.arange(n) / n, len(Q)); K[:, 1] = np.repeat(t / d[-1], n)
    lv, lf = body(P if keep is None else P[keep], norm(np.ones((len(P), 2))), seg, None); u, i = np.unique(np.round(lv, 5), axis=0, return_inverse=True); lf = i.reshape(-1)[lf]; lf = lf[(lf[:, 0] != lf[:, 1]) & (lf[:, 1] != lf[:, 2]) & (lf[:, 0] != lf[:, 2])]; p = Piece(v, f, tag, None, K, len(lf), density); p.low = (u, lf); return p
def lumps(p, k=34, s=3): return (1 - cells(p, k, s)[0]) * .6 + (1 - cells(p, k * 1.9, s + 9)[0]) * .4
def fleece(tag, field, lo, hi_, bones=None, weights=None, tris=700, density=.8, deep=.020, k=34, step=.0040):
    """Sheepskin over a field: curls as thick as a finger."""
    v, f = biggest(*sculpt(lambda p: (field(p) - deep * (lumps(p, k) - .45)) * .75, lo, hi_, step)); q = Piece(v, f, tag, bones, None, tris, density); q.weights = weights; return q
def beard(C, shape, lo, hi_, tag='beard', tris=700, density=1.0, flow=(62, 8, 62), deep=.017):
    """Hair as locks: shape is the mass, flow the grain."""
    C = V(*C)
    def f(p): q = p - C; w = q + (noise(p, 9, 5)[:, None] - .5) * V(.05, 0, .05); return (shape(q) - deep * (ridge(w, flow, 7, 2) - .55) - .010 * (ridge(w, (24, 4, 24), 8, 1) - .5)) * .6
    v, g = biggest(*sculpt(f, C + V(*lo), C + V(*hi_), .0030)); return Piece(v, g, tag, ['head'], None, tris, density)

# ------------------------------------------------------------------------------------------------ limbs
def upper(H, tag='sleeve', k=1.0, end=.085, tris=420, folds=1.0, cuff=None):
    """The sleeve to below the elbow. cuff(t2, r) -> field, joined on."""
    SH, EL, WR = MO.SH, MO.EL, MO.WR; d1, d2 = norm(EL - SH), norm(WR - EL)
    def along(p, a, d): q = p - a; t = q @ d; r = q - t[:, None] * d; u = norm(np.cross(d, V(0, 0, 1))); return t, np.arctan2(r @ np.cross(d, u), r @ u), np.linalg.norm(r, axis=1)
    def f(p):
        d = smin(limb(p, SH + d1 * .02, EL, .086 * k, .076 * k), limb(p, EL, EL + d2 * end, .078 * k, .082 * k), .03); t, h, _ = along(p, SH, d1); t2, h2, r2 = along(p, EL, d2); el = np.exp(-((p - EL) ** 2).sum(1) / .085 ** 2)
        d = d + folds * (.010 * np.sin(t * 95 + np.sin(h * 2) * 1.6) * el - .008 * np.sin(h * 3 + t * 26 + 1) * smooth(.02, .12, t) + .006 * np.sin(h2 * 2 + t2 * 70) * smooth(.02, .08, t2)); d = smax(d - .005 * (fbm(p, 18, 3) - .5), t2 - end, .008)
        return (d if cuff is None else np.minimum(d, cuff(t2, r2, h2))) * .75
    v, g = biggest(*sculpt(f, (.10, 1.02, -.18), (.68, 1.60, .20), .0042)); q = Piece(v, g, tag, None, None, tris, .8); q.weights = ('sleeve', 'L'); return q
def shaped_boot(H, tag='boot', k=1.0, top=.50, cuff=0.0, tris=520, wraps=0.0, toe=1.0, straps=()):
    """A heavy boot; cuff: how far its top is turned down, metres."""
    X = H.hx
    def f(p):
        p = p - V(X, 0, 0); y = p[:, 1]; d = smin(limb(p, (.117, top, .010), (.12, .30, -.014), .070 * k, .074 * k), limb(p, (.12, .30, -.014), (.12, .12, -.02), .072 * k, .056 * k), .03); h = polar(p - V(.118, 0, -.01)); g = .5 + .5 * np.sin(y * 75 + 1.2 * np.sin(h + 1)); d = d + .0055 * g * smooth(.13, .19, y) * smooth(.36, .28, y)
        if wraps: s = y / .040 + h / (2 * np.pi); q = s - np.floor(s); d = d - .006 * q * smooth(1, .92, q) * smooth(.14, .18, y) * smooth(top - .03, top - .06, y)
        if cuff: d = np.minimum(d, smax(limb(p, (.117, top + .02, .010), (.119, top - cuff, .0), .092 * k, .090 * k) + .004 * np.sin(h * 5 + 2), np.maximum(y - top - .012, top - cuff + .012 * np.sin(h * 3) - y), .008))
        else: d = np.minimum(d, np.maximum(limb(p, (.117, top + .015, .010), (.1175, top - .03, .006), .084 * k, .077 * k), y - top - .02))
        foot = smin(ball(p, (.12, .070, -.040), (.050 * k, .064, .060)), limb(p, (.121, .066, .01), (.127, .044, .118 * toe), .051 * k, .042 * k), .04); d = smin(d, foot, .035)
        for yy, zz, tilt in straps: c = p - V(.122, yy, zz); d = np.minimum(d, np.maximum(np.abs(np.hypot(c[:, 0], (c[:, 1] + .01) if tilt else c[:, 2]) - (.056 if tilt else .078) * k) - .005, np.abs((c[:, 2] + c[:, 1] * .4) if tilt else c[:, 1]) - .013))
        sole = np.maximum(np.minimum(limb(p, (.12, .012, -.045), (.12, .012, -.02), .058 * k, .054 * k), limb(p, (.12, .012, .0), (.128, .012, .124 * toe), .051 * k, .048 * k)), np.abs(y - .013) - .014); return np.minimum(smax(d, .012 - y, .006), sole) * .8
    v, g = biggest(*sculpt(f, (.0, -.02, -.15), (.28 + X, top + .10, .25), .0042)); q = Piece(v, g, tag, None, None, tris, .8); q.weights = ('leg', 'L'); return q
def trouser(H, tag='trousers', k=1.0, tris=170, low=.42):
    X = H.hx
    def f(p): p = p - V(X, 0, 0); d = smin(limb(p, (.10, .93, 0), (.112, .56, .015), .088 * k, .070 * k), limb(p, (.112, .56, .015), (.117, low, .01), .070 * k, .066 * k), .03); a = polar(p - V(.11, 0, 0)); return (d - .007 * np.sin(p[:, 1] * 52 + a * 2) - .006 * np.sin(a * 5 + p[:, 1] * 9)) * .75
    v, g = biggest(*sculpt(f, (-.03 + X, low - .06, -.15), (.24 + X, 1.03, .16), .0055)); q = Piece(v, g, tag, None, None, tris, .45); q.weights = ('shank', 'L'); return q
def bare(H, tag='arm', k=1.0, tris=300):
    """A forearm with its cords and the wrist's bones."""
    EL, WR = MO.EL, MO.WR; f_ = norm(WR - EL); o = norm(np.cross(f_, V(0, 0, 1)))
    def f(p):
        t = (p - EL) @ f_; d = smin(limb(p, EL, EL + f_ * .10, .050 * k, .054 * k), limb(p, EL + f_ * .10, WR, .054 * k, .033 * k), .02)
        for a, r0, r1 in ((.4, .050, .028), (2.0, .046, .024), (3.6, .050, .026), (5.1, .044, .024)): u = o * math.cos(a) + np.cross(f_, o) * math.sin(a); d = smin(d, limb(p, EL + f_ * .04 + u * r0 * .72 * k, WR - f_ * .02 + u * r1 * .72, .017 * k, .008), .010)
        return smax(d, t - .30, .01) * .9
    v, g = biggest(*sculpt(f, np.minimum(EL, WR) - .09, np.maximum(EL, WR) + .09, .0035)); return Piece(v, g, tag, ['foreL'], None, tris, 1.0)
def rolled(H, tag='rolled', k=1.0, at=.055, tris=360):
    """A sleeve turned up in three thick rolls."""
    EL, WR = MO.EL, MO.WR; f_ = norm(WR - EL)
    def f(p):
        q = p - EL; t = q @ f_; r = q - t[:, None] * f_; u = norm(np.cross(f_, V(0, 0, 1))); h = np.arctan2(r @ np.cross(f_, u), r @ u); R = np.linalg.norm(r, axis=1); d = np.full(len(p), 9., np.float32)
        for i, (x, rad, w) in enumerate(((at, .072, .024), (at + .028, .076, .022), (at - .028, .073, .022))): y = t - x - .007 * np.sin(h * 2 + i * 2); d = smin(d, np.hypot(np.maximum(R - rad * k + .004 * np.sin(h * 5 + i * 3), 0), y) - w - .0015 * np.sin(h * 9 + i), .004)
        return d * .8
    v, g = biggest(*sculpt(f, EL + f_ * at - .15, EL + f_ * at + .15, .0036)); return Piece(v, g, tag, ['foreL'], None, tris, .9)

# ------------------------------------------------------------------------------------------------ colours
class Trade(Stuff):
    def rope(s, tags, dark, light, stripe=None, edge=1.35):
        """stripe(share, metres) -> (share painted over, colour)."""
        b = s.on(*tags); p = s.P[b]; st, u, m = s.K[b, 0], s.K[b, 1], s.K[b, 2] * 2; g = fbm(p, 95, 3, 3); c = s.mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), smooth(.2, .8, g))
        if stripe is not None:
            for w, col in stripe(u, m, p): c = s.mix(c, V(*col), w)
        c *= lerp(.13, 1.15, smooth(.10, .80, st))[:, None] * lerp(.7, 1.15, fbm(p, 9, 7))[:, None]; c = s.mix(c, c * edge, smooth(.85, 1, st)); s.col[b] = c; s.rough[b] = .92; s.h[b] = (g - .5) * .0022 + (s.K[b, 0] - .5) * .003; return b
    def fleece(s, tags, dark=(.055, .040, .028), light=(.29, .245, .18), dirt=.5):
        b = s.on(*tags); p = s.P[b]; L = lumps(p, 34); curl = fbm(p, 120, 5, 2); t = smooth(-.6, .5, s.mid[b] * .8 + s.fine[b] * .4); c = s.mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), t * lerp(.65, 1.1, curl)); c = s.mix(c, V(.045, .031, .021), smooth(.48, .72, fbm(p, 9, 9)) * dirt * .7); s.col[b] = c * lerp(.75, 1.2, smooth(-.2, .8, s.N[b, 1]))[:, None]; s.rough[b] = .95; s.thin[b] = .05; s.h[b] = (curl - .5) * .005; return b
    def bronze(s, tags, dark=(.045, .030, .012), base=(.17, .105, .034), edge=(.55, .40, .18), patina=.7, r=.34, green=(.020, .085, .068)):
        """Bell metal: brown gold, bright where it is touched, and verdigris where the rain stands."""
        b = s.steel(tags, dark, base, edge, r, 0, .5); p = s.P[b]; q = sat(smooth(.40, .62, fbm(p * V(1, .32, 1), 13, 7)) * smooth(.45, -.35, s.mid[b] - .1) + smooth(-.15, -.6, s.mid[b]) * .7) * patina; mot = fbm(p, 60, 12, 3); s.col[b] = s.mix(s.col[b], V(*green) * lerp(.55, 1.5, mot)[:, None], q); s.metal[b] *= 1 - .85 * q; s.rough[b] = lerp(s.rough[b], .82, q); s.h[b] += q * (mot - .4) * .0022; return b
    def straw(s, tags, coil, along, dark=(.060, .026, .004), light=(.36, .185, .030), pitch=.034, bind=.030, r=.62, groove=.10, plait=0.0):
        """Coils of straw sewn to each other; plait > 0: flat braid instead, every strand slanting to the middle of its row. coil(p): metres across them, along(p): metres round."""
        b = s.on(*tags); p = s.P[b]; x = coil(p) / pitch; k = np.abs(x - np.round(x)) * 2; round_ = np.sqrt(np.maximum(1 - k ** 2, 0)); a = along(p); row = np.round(x); g = fbm(np.stack([a * 6, coil(p) * 260, row * .37], 1), 1.0, 3, 3); c = s.mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), smooth(.18, .72, g)); y = a / bind + (row % 2) * .5 + k * .35; q = np.abs(y - np.round(y)) * bind; bd = smooth(.0052, .0036, q)
        c = s.mix(c, V(*light) * V(1.05, 1.15, 1.7) * .9, bd * .75 * (1 - plait)); ch = smooth(.12, .42, np.abs(a / bind + k * .95 + (row % 2) * .5 - np.round(a / bind + k * .95 + (row % 2) * .5))); c = s.mix(c, c * lerp(.42, 1.18, ch)[:, None], plait + 0 * ch); c *= lerp(groove, 1.12, smooth(.0, .62, round_))[:, None] * lerp(.7, 1.15, fbm(p, 7, 17))[:, None]; s.col[b] = c * lerp(.55, 1.05, smooth(-.7, .3, s.mid[b]))[:, None]; s.rough[b] = lerp(r + .15, r - .12, g); s.h[b] = round_ * .0060 + (g - .5) * .0016 + bd * .0018 * (1 - plait) + ch * .0030 * plait; s.thin[b] = .05; return b

# ------------------------------------------------------------------------------------------------ skirts
def skirts(H, lay, rows, wide, hem, half=(31, 41, 38), folds=1.0, amp=(.007, .055), y0=.965, tag='skirt', tris=520, inner=110, torn=1.0, order=None, open_=9, flat=.87, lamp=None, bend=6, step=.0045, density=.95, m=30, n=44, gap=.006, only=None, by=.012, cut=None):
    """The panels of a coat or a dress, one bone pair each. rows, wide: heights and radii of what they hang round; hem(name): how high each ends; lamp: (x, z, radius, y0, y1) of the hollow a lantern has beaten."""
    out = []; lay = list(lay); names = list(H.panels); order = order or [k for k in range(len(names)) if k % 2] + [k for k in range(len(names)) if not k % 2]
    for k in order:
        if only and names[k] not in only: continue
        name = names[k]; deg = H.panels[name]; front = 'F' in name; deg = deg + open_ * (1 if name.endswith('L') else -1 if name.endswith('R') else 0) * front; a = np.linspace(-1, 1, n); t = np.linspace(0, 1, m); h = half[0] if front else half[1] if k % 2 else half[2]; over = 0 if k % 2 else .018; ph = (k * 2.399) % 6.28; fo = (1.9 + .45 * (k % 3)) * folds; warp = a + .13 * np.sin(a * 4.3 + k * 2.1) + .05 * np.sin(a * 9 + k); G = np.zeros((m, n, 3)); lo = hem(name)
        for i in range(m):
            y = lerp(y0, lo, t[i]); am = lerp(*amp, smooth(.0, .75, t[i])); r = np.interp(y, rows, wide) + .010 + over + am; th = np.radians(deg + a * h * lerp(.94, 1.0, t[i])); f = am * np.sin(warp * np.pi * fo + ph) + am * .35 * np.sin(warp * np.pi * fo * 2.3 + ph * 2); r = r + f + .03 * smooth(.55, 1, t[i]); G[i] = np.stack([np.sin(th) * r, np.full(n, y), np.cos(th) * r * flat], 1)
        pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, lay, frames=30, bend=bend, stiffness=6, mass=.45, gap=gap)
        if lamp:
            lx, lz, R_, l0, l1 = lamp; x, y, z = G[..., 0], G[..., 1], G[..., 2]; r_ = R_ * smooth(l0 - .1, l0 + .02, y) * smooth(l1 + .12, l1, y); d = np.abs(z - lz); lim = lx - np.sqrt(np.maximum(r_ ** 2 - d ** 2, 0)) + 9 * (d >= r_); G[..., 0] = np.where(x > 0, smin(x, np.maximum(lim, .15), .02), x)
        lay.append(thicken(G))
        def keep(u, v, P, k=k): q = np.stack([u * 5 + k * 7, 0 * u, 0 * u], 1); return (1 - v) - torn * (.02 + .07 * fbm(q, 1.0, 3 + k, 2) ** 1.5 + .06 * ridge(q, 2.6, 9 + k, 2) ** 4) + 1e-4 - (0 if cut is None else 9 * cut(P))
        out += cloth(tag, G, by=by, step=step, keep=keep, tris=tris, inner=inner, weights=('panel', name), density=density, lining=.30, extra=lambda u, v, P, k=k: np.full(len(u), k / 8), ripple=lambda u, v, P: (fbm(P, (9, 5, 9), 60, 3) - .5) * .012)
    return out, lay
def laid(H, name, P, off, up=.3):
    """Lays a path on the outside of a sheet that was kept (H.keep)."""
    G = H.lay(name); f = tri(quads(*G.shape[:2])); v = G.reshape(-1, 3); n = vnormals(v, f); n = n if (n * (v * [1, 0, 1] + [0, up, 0])).sum() > 0 else -n; v = v + n * .010; P = np.asarray(P, float)
    d, i = cKDTree(v).query(P, k=12); w = 1 / np.maximum(d, .004) ** 2; w /= w.sum(1, keepdims=True); q = (v[i] * w[..., None]).sum(1); m = norm((n[i] * w[..., None]).sum(1)); return q + m * off, d[:, 0]
def hat(H, rows, tag='hat', c=(0, 0, .012), wave=None, tris=1500, inner=420, by=.014, step=.0045, n=120, keep=None, density=1.3, ripple=None, lining=.5, gores=4):
    """Crown and brim in one sheet. rows: (radius, height) from the top outwards; wave(angle, radius) -> metres up."""
    C, _ = spline(np.c_[np.array(rows), np.zeros(len(rows))], 60); C = C[:, :2]; th = np.arange(n) / n * 2 * np.pi; G = np.stack([np.stack([np.sin(th) * max(r, .004), y + (wave(th, r) if wave else 0 * th), np.cos(th) * max(r, .004)], 1) for r, y in C]) + np.asarray(c)
    return cloth(tag, G, closed=True, by=by, step=step, keep=keep, tris=tris, inner=inner, weights=('one', 'head'), density=density, lining=lining, gores=gores, outward=lambda v: (v - [0, 1.60, 0]) * [.2, 1, .2], ripple=ripple), G
def round_(prof, z=0.0, top=1.5, low=.86):
    """A trunk as a field, from rows (height, half width, half depth, middle in z)."""
    q = np.array(prof, float)
    def f(p): y = p[:, 1]; a, b, c = (np.interp(y, q[:, 0], q[:, k]) for k in (1, 2, 3)); d = (np.sqrt((p[:, 0] / a) ** 2 + ((p[:, 2] - c) / b) ** 2) - 1) * np.minimum(a, b); return smax(smax(d, y - top, .05), low - y, .02)
    return f
def arms_(k=1.0):
    def f(p): s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); SH, EL, WR = MO.SH, MO.EL, MO.WR; d = limb(s, SH + V(-.05, .0, 0), SH + V(.01, -.01, 0), .090 * k, .094 * k); d = smin(d, limb(s, SH, EL, .084 * k, .072 * k), .03); return smin(d, limb(s, EL, WR, .066 * k, .048 * k), .02)
    return f
def bell2d(x, y, k=1.0):
    """A bell drawn flat, 1 high (y down), as a distance."""
    w = np.interp(y, [-.5, -.42, -.30, .10, .34, .42], [.0, .12, .20, .26, .42, .46]); return np.minimum(np.maximum(np.abs(x) - w, np.abs(y + .04) - .46), np.hypot(x, y - .46) - .10) * k

def film(name, shots, path, size=(240, 300), spp=4):
    """The shipped body with its colours in the middle of its clips, from behind and in front in turn: 40 s for sixteen, without the game."""
    import glb, pose; from PIL import Image
    o = glb.load(os.path.join(ROOT, 'public/assets/char', name + '.glb')); uv = o.get(o.doc['meshes'][0]['primitives'][0]['attributes']['TEXCOORD_0']).astype(float); im = np.asarray(Image.open(f'/tmp/hi_{name}/color.png').convert('RGB')).astype(float) / 255; s = im.shape[0]; c = im[(uv[:, 1] * s).astype(int).clip(0, s - 1), (uv[:, 0] * s).astype(int).clip(0, s - 1)] ** 2.2 * 2.5; pose.film(o, o.v, o.f, o.j, o.w, [(a, t, 25 if i % 2 else 205) for i, (a, t) in enumerate(shots)], path, colour=c, size=size, spp=spp)
SHOTS = [('walk', .2), ('run', .2), ('run', .45), ('hit', .15), ('reap1', .1), ('reap1', .3), ('reap2', .2), ('reap3', .3), ('lance', .2), ('censer', .3), ('snuff', .3), ('vigil', .3), ('dawnfall', .6), ('dash', .1), ('drink', .4), ('death', 1.0)]
if __name__ == '__main__': [film(n, SHOTS, f'/tmp/hi_{n}/film.png') for n in sys.argv[1:]]
