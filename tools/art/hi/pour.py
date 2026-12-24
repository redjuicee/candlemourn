"""Wax as it was poured: painted flat first (where it lies, its runs, its holes), then given thickness on a body or left hanging as a curtain.

A Flow is a sheet seen flat: u across in metres (round a body: angle times a radius), v the height. Fill it, let runs() go down from an edge, cut holes, done(). Then
  coat(sd, ridge, ...)   how thick it lies on a skin: round at the edge, thickest just behind it, as wax that has run and stopped
  shell(...)             a free hanging sheet of the same shape: thick runs with thin wax between them
"""
import os, pickle, sys, time
import numpy as np
from scipy import ndimage as ndi
from hi import V, fbm, lerp, noise, ridge, sat, smooth

class Flow:
    def __init__(s, u, v, step=.002, wrap=False): s.u, s.v, s.step, s.wrap = u, v, step, wrap; s.U, s.Y = np.meshgrid(np.arange(u[0], u[1], step), np.arange(v[0], v[1], step), indexing='ij'); s.on = np.zeros(s.U.shape, bool); s.ridge = np.zeros(s.U.shape, np.float32)
    def _wob(s, f, seed): return noise(np.stack([s.U, s.Y, 0 * s.U], -1), f, seed) - .5
    def above(s, edge, wob=.02, f=14, seed=1): """All above edge(u)."""; s.on |= s.Y > edge(s.U) + s._wob(f, seed) * 2 * wob; return s
    def runs(s, us, tops, lengths, radii, root=2.4, seed=0, sway=.010, bulb=1.25, high=.8, slim=.62):
        """Runs that leave an edge: wide where they leave it, so that arches stand between them, with a round drop at the end. high: how far they stand out, in radii."""
        W = s.u[1] - s.u[0]
        for k, (u, top, l, r) in enumerate(zip(us, tops, lengths, radii)):
            c = u + sway * 2 * (noise(np.stack([s.Y * 9, 0 * s.Y + k * 3.7, 0 * s.Y], -1), 1.0, seed + 5) - .5) * smooth(top + .02, top - .06, s.Y); d = s.U - c; d = (d + W / 2) % W - W / 2 if s.wrap else d; t = (top - s.Y) / l
            w = r * lerp(1.0, slim, sat(t)) + r * root * np.exp(-np.maximum(top - s.Y, 0) / (r * 2.2)); w = np.where(t < 0, r * (1 + root * .6), w); body = (np.abs(d) < w) & (t < 1) & (t > -.35)
            drop = np.hypot(d, s.Y - (top - l)) < r * bulb * slim * 1.25; s.on |= body | drop; rr = np.maximum(r * lerp(1, slim, sat(t)), 1e-4); h = np.sqrt(np.maximum(1 - (d / (rr * 1.25)) ** 2, 0)) * rr * high * smooth(-.35, .25, t) * (t < 1.0); q = r * bulb * slim * 1.25; h2 = np.sqrt(np.maximum(1 - (d ** 2 + (s.Y - (top - l)) ** 2) / q ** 2, 0)) * q * high; s.ridge = np.maximum(s.ridge, np.maximum(h, h2)).astype(np.float32)
        return s
    def hole(s, u, v, ru, rv, wob=.35, seed=3): W = s.u[1] - s.u[0]; d = s.U - u; d = (d + W / 2) % W - W / 2 if s.wrap else d; s.on &= ~(np.hypot(d / ru, (s.Y - v) / rv) < 1 + s._wob(26, seed + int(u * 100)) * 2 * wob); return s
    def done(s, soft=1.2):
        m = np.concatenate([s.on[-60:], s.on, s.on[:60]]) if s.wrap else s.on; sd = (ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m)) * s.step; sd = ndi.gaussian_filter(sd, soft); s.sd = (sd[60:-60] if s.wrap else sd).astype(np.float32); s.r = ndi.gaussian_filter(s.ridge, soft, mode='wrap' if s.wrap else 'nearest'); return s
    def at(s, u, v): c = np.stack([(np.asarray(u) - s.u[0]) / s.step, (np.asarray(v) - s.v[0]) / s.step]); m = 'grid-wrap' if s.wrap else 'nearest'; return ndi.map_coordinates(s.sd, c, order=1, mode=m), ndi.map_coordinates(s.r, c, order=1, mode=m)

def coat(sd, ridge, thick=.012, round_=.014, lip=.45):
    e = sat(sd / round_); return thick * np.sqrt(np.maximum(1 - (1 - e) ** 2, 0)) + lip * thick * np.exp(-((sd - round_ * .9) / (round_ * .7)) ** 2) * (sd > 0) + ridge * smooth(-.002, .006, sd)
def rivers(p, by, f=30, along=4, seed=0):
    """Older runs under the last ones: soft ribs that follow the fall, `by` metres high."""
    q = p + (noise(p, 7, seed + 9)[:, None] - .5) * .06; return by * smooth(.35, .8, noise(q, (f, along, f), seed) * .80 + noise(q, (f * 2.1, along * 1.6, f * 2.1), seed + 1) * .20)
def shell(off, sd, ridge, web=.004): """off: how far a point is from the middle of the sheet."""; return np.hypot(np.maximum(-sd + .003, 0), np.maximum(np.abs(off) - ridge, 0)) - web - .003 * smooth(0, .02, sd)

def wax_paint(p, N, cv, mid, wide, ao, pale, warm, deep, wick, burnt, seed=0):
    """Old tallow: pale where it stands out and where light falls, amber in the folds, dirt in the creases, soot round the wick. Gives colour, roughness, height, soot, and what shines through from the flame."""
    run_ = fbm(p, (42, 5, 42), 12 + seed, 3); cloud = fbm(p, 6, 30 + seed, 3); c = lerp(warm, pale, smooth(.30, .72, run_ * .55 + cloud * .45)[:, None]); form = smooth(-.75, .30, mid * .45 + wide * .65); c = lerp(deep, c, np.clip(.16 + form, 0, 1)[:, None]); c = lerp(c, deep * .45, (smooth(-.45, -1.0, cv) * .6)[:, None]); c = lerp(c, np.minimum(c * 1.35 + .03, .85), (smooth(.2, .8, mid) * .55)[:, None])
    stain = smooth(.60, .80, fbm(p, (22, 3.5, 22), 51 + seed, 3)); c = lerp(c, warm * .45, stain[:, None] * .40); speck = smooth(.80, .86, noise(p, 120, 5 + seed)) * smooth(.52, .75, fbm(p, 12, 8 + seed)); c = lerp(c, deep * .5, speck[:, None] * .5); amber = smooth(.35, .75, fbm(p, (13, 3, 13), 61 + seed, 2)); c = lerp(c, c * V(.86, .66, .42), (amber * .75)[:, None])
    d = np.linalg.norm((p - wick) * V(1, .8, 1), axis=1); soot = smooth(burnt, burnt * .30, d + (fbm(p, (40, 9, 40), 14 + seed) - .5) * burnt * .9); c = lerp(c, V(.022, .016, .013), (soot * .92)[:, None]); dust = smooth(.4, .95, N[:, 1]) * smooth(.45, .75, fbm(p, 34, 44 + seed)) * .35; c = lerp(c, c * .55 + V(.02, .016, .012), dust[:, None])
    glow = .20 * np.exp(-(np.linalg.norm(p - wick, axis=1) / (burnt * .62)) ** 2)
    return c, np.clip(lerp(.36, .20, smooth(.35, .7, run_)) + dust * .7 + soot * .4 + stain * .12, .1, 1), (run_ - .5) * .0012 + (fbm(p, 130, 3 + seed, 2) - .5) * .0005 - speck * .0006, soot, glow

def skin_paint(p, cv, mid, wide, pale=0.0, a=(.105, .072, .092), b=(.205, .165, .180)):
    """Dead skin, grey and violet, with veins and bruises; pale: how much of it is dried to the bone."""
    g = fbm(p, 9, 1); fine = fbm(p, 80, 2, 3); vein = ridge(p, (15, 8, 15), 5, 3); c = lerp(V(*a), V(*b), g[:, None]); c = lerp(c, V(.13, .10, .055), (smooth(.55, .75, fbm(p, 6, 77)) * .55)[:, None]); c = lerp(c, V(.050, .018, .040), (smooth(.80, .93, vein) * .65)[:, None]); c = lerp(c, V(.085, .028, .040), (smooth(.58, .78, fbm(p, 17, 8)) * .55)[:, None]); c = lerp(c, V(.40, .335, .265), np.asarray(pale)[..., None] * .85 * np.ones((len(p), 1)))
    c = c * lerp(.30, 1.25, smooth(-.55, .45, mid))[:, None] * lerp(.45, 1.0, smooth(-.5, .2, wide))[:, None]; return lerp(c, c * 1.6 + .015, (smooth(.25, .8, cv) * .55)[:, None]), lerp(.66, .48, fine), (fine - .5) * .0030 + smooth(.8, .95, vein) * .0014

def numbers(L, tags, part, loose):
    """What each corner takes along: which part of the body it is (0: always there), and how freely it swings, 0..255."""
    out = np.zeros((len(L.v), 2), int)
    for k, t in enumerate(tags): m = L.piece == k; out[m, 0] = part.get(t, 0); out[m, 1] = np.round(255 * np.clip(loose(t, L.v[m]), 0, 1))
    return out
def run(NAME, OLD, T, make, clay, paint, WEIGHTS, SHOTS, tall=1.75, wide=None, twin=None, extras=None, part=None, loose=None):
    """sculpt: the fine pieces and a picture of them; bake: lower, unwrap, into the square; paint: colours, files, pictures; poses: in the middle of its clips."""
    import posed; from hi import Piece, bake, low, look, ship, weights
    what = sys.argv[1:] or ['sculpt', 'bake', 'paint', 'poses']; S = int(os.environ.get('SIZE', 1024))
    if 'sculpt' in what: posed.clay(make(), f'{T}/clay.png', clay, w=520 if wide else 430)
    if ('sculpt' in what or 'extras' in what) and extras: X = extras(); pickle.dump(X, open(f'{T}/extras.pkl', 'wb')); posed.clay(X, f'{T}/clay_extras.png', lambda p: (.35, .30, .24), w=520 if wide else 430)
    if 'bake' in what: P = pickle.load(open(f'{T}/pieces.pkl', 'rb')) + (pickle.load(open(f'{T}/extras.pkl', 'rb')) if extras else []); L = low(P, S, 2); M = bake(L, P, S, some={p.tag for p in (pickle.load(open(f'{T}/extras.pkl', 'rb')) if extras else [])}); pickle.dump((L, M, [p.tag for p in P], [p.bones for p in P]), open(f'{T}/bake.pkl', 'wb'))
    if 'paint' in what or 'poses' in what:
        L, M, tags, bones = pickle.load(open(f'{T}/bake.pkl', 'rb')); all_ = twin(L, tags) if twin else tags; P = [Piece(np.zeros((0, 3)), np.zeros((0, 3)), t, b) for t, b in zip(all_, bones + [None] * len(all_))]
        for p in P: p.weights = WEIGHTS.get(p.tag)
        jj, ww = weights(L, P, OLD)
        if part: jj = np.c_[jj, numbers(L, all_, part, loose)]
        if 'paint' in what: ship(NAME, L, jj, ww, M, paint(M, tags), OLD); look(NAME, L, f'{T}/look.png', tall=tall, wide=wide, spp=12)
        if 'poses' in what: posed.poses(NAME, L, jj, ww, OLD, f'{T}/poses.png', SHOTS)
