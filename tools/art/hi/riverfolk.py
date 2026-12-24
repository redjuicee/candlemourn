"""What the large bodies of the Weir share (hester.py, lockman.py, eelwife.py): fists round a shaft, cloth that hangs heavy with water, candles, and the colours of whoever has been in a river for eleven years."""
import numpy as np
from hi import *
import wax

def sym(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def ang(p, z0=0.0): return np.arctan2(p[:, 0], p[:, 2] - z0)
def mixc(a, b, t): return a + (np.asarray(b, np.float32) - a) * np.asarray(t, np.float32)[:, None]
def turnback(a): return np.angle(np.exp(1j * a))

# ------------------------------------------------------------------------------------------------ forms
def fist(p, c, d, wrist, s, r):
    """A hand closed round a shaft of radius r through c along d; the arm ends at `wrist`. Gives the field and how near a nail is."""
    c, d, wrist = (np.asarray(x, float) for x in (c, d, wrist)); d = norm(d); u = c - wrist; u = norm(u - d * (u @ d)); v = np.cross(d, u); fr = .0165 * s; at = lambda a, x, y: V(*(c + d * a + u * x + v * y))
    F = np.stack([d, v, u], 1).astype(np.float32); q = (p - at(0, -(r + .012 * s), .004)) @ F; f = ball(q, (0, 0, 0), (.052 * s, .045 * s, .029 * s)); f = smin(f, limb(p, V(*wrist), at(0, -(r + .012 * s), 0), .032 * s, .034 * s), .035); nail = np.full(len(p), 9., np.float32)
    for i in range(4):
        a = (i - 1.5) * .0275 * s; k = 1.0 - .07 * abs(i - 1.2); Q = [at(a, -r * .55, r * 1.08), at(a, r * .80, r * .92), at(a * 1.02, r * 1.10, -r * .45), at(a * 1.03, -.05 * r, -r * 1.14)]; g = 9.
        for j in range(3): g = np.minimum(g, limb(p, Q[j], Q[j + 1], fr * (1.03 - .10 * j) * k, fr * (.94 - .10 * j) * k))
        for j, w in ((0, 1.16), (1, 1.13), (2, 1.02)): g = smin(g, ball(p, Q[j], fr * w * k), .006 * s)
        f = smin(f, limb(p, V(*(wrist * .7 + Q[0] * .3)), Q[0], .006 * s, .009 * s), .012 * s); f = smin(f, g, .0042 * s); n_ = ball(p, Q[3] + V(*(v * -.006 * s)), (.010 * s,) * 3); nail = np.minimum(nail, n_)
    t0, t1, t2 = at(.058 * s, -r * 1.2, -r * .25), at(.052 * s, r * .1, -r * 1.25), at(.030 * s, r * .75, -r * 1.42); th = smin(limb(p, t0, t1, fr * 1.25, fr * 1.05), limb(p, t1, t2, fr * 1.05, fr * .85), .005 * s); return smin(f, th, .007 * s), nail
def crater(d, p, top, r, k=.03):
    """The pool round a wick, its rim run over."""
    d = smin(d, limb(p, V(*top) - V(0, r * 1.9, 0), V(*top) - V(0, .010, 0), r * 1.35, r), k); return smax(d, -ball(p, V(*top) + V(0, r * .30, 0), (r * .74, r * .62, r * .74)), .008)
def drape_(prof, n, m, folds, hem, tuck=1.0, seed=0, th=None):
    """A skirt as a sheet: rows of (y, middle z, radius x, radius z), heavy folds that open downwards, the hem moved and not cut, so that its edge stays an edge. Gives rows (m, n, 3)."""
    prof = np.asarray(prof, float); closed = th is None; th = np.arange(n) / n * 2 * np.pi - np.pi if closed else th; t = np.linspace(0, 1, m); k = t * (len(prof) - 1); y, cz, rx, rz = [ndi.gaussian_filter1d(np.interp(k, np.arange(len(prof)), prof[:, i]), m / len(prof) * .35, mode='nearest')[:, None] for i in range(4)]; A = th[None] + 0 * y; T_ = t[:, None] + 0 * A
    q = np.stack([np.sin(A) * 1.6, T_ * .8, np.cos(A) * 1.6], -1).reshape(-1, 3); w1 = (noise(q, 1.1, seed + 1).reshape(m, n) - .5); w2 = noise(q, 1.9, seed + 2).reshape(m, n); f = np.cos(A * folds + 4.2 * w1 * 2) * (.55 + .9 * w2) + .28 * np.cos(A * (folds * 2 + 3) + 6 * w1 * 2) * smooth(.15, .7, T_); f = np.sign(f) * np.abs(f) ** .62; o = smooth(.05, .75, T_)
    r = tuck * (.010 + .062 * o) * f + .030 * tuck * (noise(q, .9, seed + 5).reshape(m, n) - .5) * o; u = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); drop = hem(th, u)[None] * T_ ** 3; Y = np.maximum(y + drop, .012 + .014 * (f * .5 + .5) * o); return np.stack([np.sin(A) * (rx + r), Y, np.cos(A) * (rz + r) + cz], -1)
def net_of(G, closed=True):
    m, n = G.shape[:2]; i = np.arange(m - 1)[:, None] * n; j = np.arange(n if closed else n - 1)[None]; j2 = (j + 1) % n; a, b, c, d = i + j, i + j2, i + n + j2, i + n + j; q = np.stack([a, d, c, a, c, b], -1).reshape(-1, 3); return G.reshape(-1, 3), q
def skull(p, at, big, pitch=0, roll=0, mouth=.03, gaunt=.6): s, k = wax.skull(wax.turn(p, at, pitch=pitch, roll=roll) / big, mouth=mouth, gaunt=gaunt); return s * big, k

# ------------------------------------------------------------------------------------------------ colours
class Paint:
    """Fills in the texels of one piece after the other."""
    def __init__(s, M, tags):
        n = len(M.P); s.M, s.tags, s.P, s.N, s.ao = M, tags, M.P, M.N, M.ao; s.col = np.zeros((n, 3), np.float32); s.rough = np.full(n, .5, np.float32); s.metal, s.glow, s.thin, s.h = (np.zeros(n, np.float32) for _ in range(4)); s.cv, s.mid, s.wide = curve(M, 2.5), curve(M, 5), curve(M, 11)
    def at(s, *t): return np.isin(s.M.piece, [s.tags.index(k) for k in t if k in s.tags])
    def put(s, b, c, r, h, thin=0.0, metal=0.0): s.col[b] = c; s.rough[b] = r; s.h[b] = h; s.thin[b] = thin; s.metal[b] = metal
    def flesh(s, b, a=(.205, .235, .230), light=(.365, .375, .335), big=1.0):
        """Skin that has been in cold water for years: nearly white, blue in the hollows, a tide of green."""
        p = s.P[b] / big; g = fbm(p, 11, 1); fine = fbm(p, 85, 2, 3); vein = ridge(p, (17, 9, 17), 5, 3); c = lerp(V(*a), V(*light), g[:, None]); c = mixc(c, V(.085, .130, .165), smooth(.80, .94, vein) * .6); c = mixc(c, V(.105, .140, .090), smooth(.55, .78, fbm(p, 7, 8)) * .5); c = mixc(c, V(.17, .085, .090), smooth(.60, .80, fbm(p, 15, 18)) * .5)
        c = c * lerp(.16, 1.15, smooth(-.65, .35, s.mid[b] * .6 + s.wide[b] * .5))[:, None]; return mixc(c, np.minimum(c * 1.5 + .02, .6), smooth(.25, .8, s.cv[b]) * .5), lerp(.42, .26, fine), (fine - .5) * .0026 + smooth(.8, .95, vein) * .0014 + np.sin(fbm(p, 24, 71) * 60) * .0006
    def wool(s, b, dark, base, light, seed, wet=.40, silt=(.52, .10), alga=.8, dry=None):
        """Black cloth that drips: green-black in its folds, slate where the light lies on it, silt up from the hem, a skin of weed here and there. dry: height from which on it is dry."""
        p = s.P[b]; m_, g_ = s.mid[b], s.wide[b]; c = mixc(np.broadcast_to(V(*base), p.shape).copy(), V(*light), smooth(.40, .75, fbm(p, (6, 2.5, 6), seed))); c = mixc(c, V(*dark), smooth(.46, .74, fbm(p, (4, 2.4, 4), seed + 4)) * .8); slub = fbm(np.stack([p[:, 0] * 90 + p[:, 2] * 60, p[:, 1] * 16, p[:, 2] * 40], 1), 1.0, 7, 3); weave = np.sin(p[:, 1] * 900) * np.sin((p[:, 0] + p[:, 2]) * 700)
        c *= lerp(.70, 1.30, slub)[:, None]; fold = smooth(-.75, .45, g_ * .65 + m_ * .5); c = c * lerp(.12, 1.18, fold)[:, None]; c = mixc(c, np.asarray(V(*light)) * 2.0, smooth(.30, .95, m_ * .55 + g_ * .6) * .55); wick = p[:, 1] + (fbm(p, (7, 3, 7), 6, 3) - .5) * .50; mud = smooth(silt[0], silt[1], wick); c = mixc(c, V(.052, .046, .030) * lerp(.35, 1.2, fold)[:, None], mud * .8); al = smooth(.60, .76, fbm(p, (8, 4, 8), seed + 9, 4)) * smooth(-.2, .5, s.N[b][:, 1] + .3) * alga; c = mixc(c, V(.032, .046, .018) * lerp(.5, 1.4, slub)[:, None], al * .8)
        run_ = smooth(.55, .85, fbm(p, (34, 2.6, 34), seed + 2, 3)); r = np.clip(wet + .16 * (slub - .5) + mud * .22 - run_ * .14 + al * .1, .16, .95)
        if dry is not None: k = smooth(dry - .16, dry + .20, p[:, 1] + (fbm(p, (9, 3, 9), 31, 3) - .5) * .30); c = c * lerp(.78, 1.7, k)[:, None]; r = lerp(r, .80, k); line = np.exp(-((k - .25) / .16) ** 2); c = mixc(c, V(.10, .10, .085), line * .35)
        return c, r, (slub - .5) * .0018 + weave * .0003 + (fbm(p, 26, 5, 3) - .5) * .0034 + mud * (fbm(p, 50, 5) - .5) * .003 + al * .0015
    def linen(s, b, seed, pale=(.40, .385, .33), deep=(.085, .082, .066), stain=(.10, .085, .045), low=(.9, .3), wet=.42):
        """Linen with flour on it that has been paste for years: crusts where it lay thick, tide marks, brown water from below."""
        p = s.P[b]; g = fbm(p, 5, seed, 4); warp = np.sin((p[:, 0] + p[:, 2] * .7) * 620) * .5 + np.sin(p[:, 1] * 640) * .5; f = smooth(-.75, .5, s.wide[b] * .6 + s.mid[b] * .55); c = lerp(V(*deep), V(*pale), np.clip(f * (.55 + .6 * g), 0, 1)[:, None]); crust = smooth(.50, .62, fbm(p, (9, 6, 9), seed + 3, 4)); crack = smooth(.10, .02, np.subtract(*cells(p + (noise(p, 9, 3)[:, None] - .5) * .05, 26, seed)[::-1])); c = mixc(c, V(*pale) * 1.22, crust * .7); c = c * (1 - .55 * crust * crack)[:, None]
        y = p[:, 1] + (fbm(p, (6, 3, 6), seed + 8, 3) - .5) * .45; k = smooth(low[0], low[1], y); c = mixc(c, V(*stain) * lerp(.4, 1.5, f)[:, None], k * .86); tide = np.exp(-((y - low[0]) / .035) ** 2); c = mixc(c, V(*stain) * .8, tide * .5); mould = smooth(.60, .72, fbm(p, 17, seed + 21, 3)); c = mixc(c, V(.030, .040, .024), mould * .55); return c, np.clip(lerp(.78, wet, k) + crust * .12, .2, .95), crust * (.0040 - .0050 * crack) + warp * .0005 + (g - .5) * .004
    def iron(s, b, seed=0, wet=.35, rust=.55):
        p = s.P[b]; g = fbm(p, 24, seed + 3, 4); ru = smooth(1 - rust, 1.15 - rust * .8, fbm(p, 8, seed + 21, 4) + .25 * smooth(.2, -.4, s.mid[b])); c = lerp(V(.018, .020, .021), V(.075, .078, .076), g[:, None]); c = mixc(c, V(.30, .31, .30), smooth(.35, .9, s.cv[b]) * .7); rc = lerp(V(.045, .016, .006), V(.150, .058, .018), fbm(p, 45, seed + 8, 3)[:, None]); c = mixc(c, rc, ru * .85) * lerp(.35, 1.1, smooth(-.6, .3, s.mid[b]))[:, None]; pit = smooth(.62, .80, noise(p, 90, seed)); return c, lerp(wet, .78, ru) , (g - .5) * .004 - pit * .0022 + ru * (fbm(p, 60, 4, 3) - .5) * .0036, .85 * (1 - ru * .8)
    def weed(s, b):
        p = s.P[b]; g = fbm(p, (60, 7, 60), 3, 3); c = lerp(V(.011, .016, .008), V(.036, .042, .019), g[:, None]); c = mixc(c, V(.060, .040, .016), smooth(.46, .68, fbm(p, 9, 12)) * .8); return mixc(c * lerp(.25, 1.3, smooth(-.6, .3, s.mid[b]))[:, None], V(.105, .115, .050), smooth(.3, .9, s.cv[b]) * .5), .24 + .22 * g, (g - .5) * .004
    def hair(s, b, seed, dark=(.030, .032, .028), light=(.16, .165, .145)):
        p = s.P[b]; g = fbm(p, (95, 7, 95), seed, 3); c = lerp(V(*dark), V(*light), g[:, None]); return mixc(c * lerp(.18, 1.2, smooth(-.6, .3, s.mid[b]))[:, None], V(*light) * 1.9, smooth(.3, .9, s.cv[b]) * .5), lerp(.24, .44, g), (g - .5) * .005
    def rope(s, b, seed=2, a=(.080, .064, .038), light=(.27, .215, .135)):
        p = s.P[b]; c = lerp(V(*a), V(*light), fbm(p, 40, seed)[:, None]); c = mixc(c, V(.040, .048, .022), smooth(.5, .7, fbm(p, 9, 4)) * .6); return c * lerp(.2, 1.2, smooth(-.5, .4, s.cv[b]))[:, None], .62, (fbm(p, 160, 5, 2) - .5) * .0018
    def wood(s, b, axis, seed=0, dark=(.030, .022, .014), light=(.15, .115, .070)):
        p = s.P[b]; a = p @ V(*axis); o = p - np.outer(a, V(*axis)); g = fbm(np.c_[o[:, 0] * 60 + a * 2, o[:, 1] * 60, o[:, 2] * 60 + a * 2].astype(np.float32), 1.0, seed, 4); c = lerp(V(*dark), V(*light), g[:, None]); return c * lerp(.3, 1.15, smooth(-.6, .3, s.mid[b]))[:, None], .48, (g - .5) * .005
    def tallow(s, b, wick, burnt=.10, seed=3, pale=(.60, .56, .44), warm=(.36, .32, .22), deep=(.075, .055, .030)):
        from pour import wax_paint
        c, r, h, soot, gl = wax_paint(s.P[b], s.N[b], s.cv[b], s.mid[b], s.wide[b], s.ao[b], V(*pale), V(*warm), V(*deep), V(*wick), burnt, seed); return c, r, h, soot, gl
    def out(s, dark=.6):
        top = lerp(.74, 1.06, smooth(-.5, .8, s.N[:, 1])); return dict(colour=np.clip(s.col * top[:, None], 0, .85), rough=np.clip(s.rough, .10, 1), metal=np.clip(s.metal, 0, 1), glow=np.clip(s.glow, 0, 1), thin=np.clip(s.thin, 0, 1), normal=bump(s.M, s.h), ao=np.clip(s.ao * lerp(dark, 1, smooth(-.7, .1, s.wide)), 0, 1))

def go(tris=None, scale=1.0, **k):
    """pour.run for bodies of another size: pictures from further off, islands by charts.py."""
    import hi, posed, charts, functools, pour
    def low_(P, S, gap):
        for p in P: p.tris = (tris or {}).get(p.tag, p.tris)
        return charts.low(P, S, gap, tight=True)
    hi.low = low_; c, q = posed.clay, posed.poses; posed.clay = lambda *a, **kw: c(*a, **{**dict(w=430, h=640, mid=(0, .78 * scale, 0), size=1.75 * scale), **{x: y for x, y in kw.items() if x != 'w'}}); posed.poses = lambda *a, **kw: q(*a, **{**dict(size=2.5 * scale, mid=(0, .8 * scale, .1)), **kw}); pour.run(**k)
