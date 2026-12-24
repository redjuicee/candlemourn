"""What the five of the Round share (docs/PLACES-5.md): cloth that is laid out and not simulated, wool, snow that lies on whoever goes slowly, and the row of steps.

    B = Kin('neighbour')          the old body's bones (rigs/<id>.glb); B.J their places, B.two(...) shares of bones
    @B.piece                      a function that gives a Piece or several; its name is the piece's
    B.main(paint, clips, ...)     sculpt [piece,piece] | grey [tilt] | bake | paint | film [yaw] | file | all      (body.fitted, TIGHT=1 packs well)
  Cloth: robe() turns a profile round a body and folds it, sheet() takes any grid of points; both give a skin with two sides and `lining` cut off from it.
  Paint: Palette(M, tags): wool, wax, leather, snow, rime."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax, body, pose
from body import strands, tone, split, mirrored

UP = V(0, 1, 0)
def crest(x): return 1 - np.abs(np.sin(x)) ** 1.3 * 2          # folds of heavy cloth: broad valleys, narrower backs
def turn_to(p, o): return np.arctan2(p[:, 0], p[:, 2] - o)

class Kin:
    def __init__(s, name): s.name = name; s.old = glb.load(os.path.join(HERE, 'rigs', name + '.glb')); s.T = f'/tmp/hi_{name}'; os.makedirs(s.T, exist_ok=True); s.J = {k: V(*s.old.rest[i]) for i, k in enumerate(s.old.names)}; s.make, s.W = {}, {}
    def piece(s, fn): s.make[fn.__name__] = fn; return fn
    def two(s, m): return body.two(s.old.index, m if len(m) > 1 else {**m, 'root' if 'root' not in m else 'hips': 0 * next(iter(m.values()))})          # always two
    def arm(s, n, a=.09, b=.05):
        A, B_, C = s.J['arm' + n], s.J['fore' + n], s.J['hand' + n]; d1, d2 = norm(B_ - A), norm(C - B_)
        def f(v): e = smooth(-a, a, (v - B_) @ norm(d1 + d2)); h = smooth(-b, .02, (v - C) @ d2); return s.two({'arm' + n: 1 - e, 'fore' + n: e * (1 - h), 'hand' + n: e * h})
        return f
    def leg(s, n):
        k, f_ = s.J['shin' + n][1], s.J['foot' + n][1]; return lambda v: s.two({'foot' + n: 1 - smooth(f_ - .01, f_ + .10, v[:, 1]), 'shin' + n: smooth(f_ - .01, f_ + .10, v[:, 1]) * (1 - smooth(k - .10, k + .10, v[:, 1])), 'leg' + n: smooth(k - .10, k + .10, v[:, 1])})
    def skirts(s, top=(.60, .78), cz=-.03, spread=.14, more=()):
        """Hips above, then the front and the back of what hangs. more: (bone in front or None, bone behind or None, y0, y1): a second joint further down."""
        def f(v):
            t = smooth(-spread, spread, v[:, 2] - cz); u = 1 - smooth(*top, v[:, 1]); m = {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': 1 - u}
            if more: lo = 1 - smooth(more[2], more[3], v[:, 1]); [m.update({b: m[a] * lo, a: m[a] * (1 - lo)}) for a, b in (('skirtF', more[0]), ('skirtB', more[1])) if b]
            return s.two(m)
        return f
    def put(s, k, ps): pickle.dump([(p, q) for p in ps for q in [getattr(p, 'low', None)]] if False else ps, open(f'{s.T}/{k}.pkl', 'wb'))
    def get(s, k):
        ps = pickle.load(open(f'{s.T}/{k}.pkl', 'rb'))
        for p in ps: p.weights = s.W.get(p.tag.replace('_in', ''))
        return ps
    def main(s, paint, clips, tall, size=1024, part=None, loose=None, some=(), grey={}):
        what = sys.argv[1] if len(sys.argv) > 1 else 'all'; more = sys.argv[2] if len(sys.argv) > 2 else None; T, old = s.T, s.old; import charts
        part, loose = part or {}, loose or (lambda t, v: 0 * v[:, 1]); every = lambda: [p for k in s.make for p in s.get(k)]
        if what in ('all', 'sculpt'):
            for k in (more.split(',') if more else s.make):
                t = time.time(); ps = s.make[k](); ps = ps if isinstance(ps, (list, tuple)) else [ps]; [setattr(p, 'weights', None) for p in ps]; s.put(k, ps); print(k, [(p.tag, len(p.f), p.tris) for p in ps], f'{time.time() - t:.0f} s', flush=True)
        if what == 'grey':
            v, f, c, n = [], [], [], 0
            for p in every():
                if p.tag.endswith('_in') or (len(sys.argv) > 3 and p.tag in sys.argv[3].split(',')): continue
                a, b = fewer(p.v, p.f, p.tris * 6); v.append(a); f.append(b + n); n += len(a); c.append(np.tile(grey.get(p.tag, (.13, .12, .13)), (len(a), 1)))
            v, f, c = map(np.concatenate, (v, f, c)); h = np.zeros((len(v), 2), int); pose.film(old, v, f, h, h, [(None, 0, a) for a in (20, 110, 200, 290)], f'{T}/grey.png', c, (460, 620), 10, tilt=float(more or 52), tall=tall * .82)
        if what in ('all', 'bake'):
            P = every(); L = charts.low(P, size, tight=os.environ.get('TIGHT', '0') == '1'); M = bake(L, P, size, some=some); tags = [p.tag for p in P]; pickle.dump((L, M, tags, weights(L, P, old)), open(f'{T}/bake.pkl', 'wb')); print({t: int((L.piece[L.f[:, 0]] == k).sum()) for k, t in enumerate(tags)}, f'{L.used:.0%} used')
        if what in ('all', 'bake', 'paint', 'file'):
            L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb'))
            if what == 'file': jj, ww = weights(L, every(), old)
            o = np.zeros((len(L.v), 2), int)
            for k, t in enumerate(tags): m = L.piece == k; t = t.replace('_in', ''); o[m, 0] = part.get(t, 0); o[m, 1] = np.round(255 * np.clip(loose(t, L.v[m]), 0, 1))
            jj = np.c_[jj, o]
            if what == 'file': file(s.name, L, jj, ww, old)
            else: ship(s.name, L, jj, ww, M, paint(M, tags), old, how=dict(color=(1024, 'etc1s'), normal=(1024, 'uastc'), surface=(1024, 'etc1s')))
            if os.environ.get('LOOK', '1') == '1' and what != 'file': look(s.name, L, f'{T}/look.png', w=560, h=780, views=(20, 120, 215), tall=tall, zoom=1.12, spp=12)
        if what == 'film':
            from PIL import Image; L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); jj, ww = weights(L, every(), old); off = (sys.argv[3].split(',') if len(sys.argv) > 3 else []); f = L.f[~np.isin(np.array([t.replace('_in', '') for t in tags])[L.piece[L.f[:, 0]]], off)]
            im = np.flipud(np.asarray(Image.open(f'{T}/color.png'))[..., :3] / 255.) ** 2.2; k = (L.uv * len(im)).astype(int).clip(0, len(im) - 1); pose.film(old, L.v, f, jj, ww, clips, f'{T}/film.png', im[k[:, 1], k[:, 0]] * 1.7 + .01, (290, 340), 6, yaw=float(more or 25), tilt=46, tall=tall * 1.05)

# ------------------------------------------------------------------------------------------------ cloth
def grid(G, closed):
    m, n = G.shape[:2]; k = n if closed else n - 1; a, b = np.meshgrid(np.arange(m - 1), np.arange(k), indexing='ij'); c = (b + 1) % n; q = np.stack([a * n + b, (a + 1) * n + b, (a + 1) * n + c, a * n + c], -1).reshape(-1, 4); return G.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def sheet(tag, G, closed=False, gone=None, by=.012, step=.005, tris=900, density=1.0, lining=.3, axis=lambda v: v * [0, 1, 0], mask=None):
    """G (rows, columns, 3). gone(v): True where it is torn away. Gives the cloth and its lining. mask(v): the four numbers of a place."""
    v, f = grid(np.asarray(G, float), closed); n = vnormals(v, f)
    if (n * (v - axis(v))).sum() < 0: f = f[:, ::-1]
    if gone is not None: g = gone(v.astype(np.float32)); f = f[~g[f].any(1)]; v, f = biggest(v, f, 1, 400)
    a, b = biggest(*thick(v, f, by, step), 1, 2000); p = Piece(a, b, tag, None, None if mask is None else mask(a.astype(np.float32)), tris, density); out = split(p, (v, f), lining, axis); out[1].tag = tag + '_in'; return out
def robe(tag, prof, n=220, m=90, folds=lambda a, t: 0 * a, hem=None, **k):
    """prof: rows of (y, x0, z0, rx, rz) from the top down; folds(a, t) metres outwards."""
    prof = np.asarray(prof, float); t = np.linspace(0, 1, m); y = np.interp(t, np.linspace(0, 1, len(prof)), prof[:, 0]); c = np.stack([ndi.gaussian_filter1d(np.interp(t, np.linspace(0, 1, len(prof)), prof[:, j]), m / 34, mode='nearest') for j in range(5)], 1); a = np.arange(n) / n * 2 * np.pi; A, T_ = np.meshgrid(a, t); f = folds(A, T_)
    G = np.stack([c[:, 1:2] + np.sin(A) * (c[:, 3:4] + f), np.repeat(c[:, 0:1], n, 1), c[:, 2:3] + np.cos(A) * (c[:, 4:5] + f)], -1); z = float(prof[:, 2].mean()); return sheet(tag, G, True, axis=lambda v: v * [0, 1, 0] + [0, 0, z], **k)

# ------------------------------------------------------------------------------------------------ colours
class Palette:
    def __init__(s, M, tags):
        n = len(M.P); s.M, s.P, s.N, s.ao, s.K = M, M.P, M.N, M.ao, M.mask; s.tag = np.array(tags + [''])[M.piece]; s.col = np.zeros((n, 3), np.float32); s.rough = np.full(n, .88, np.float32); s.metal, s.glow, s.thin, s.h = (np.zeros(n, np.float32) for _ in range(4)); s.cv, s.mid, s.big = curve(M, 2.5), curve(M, 7), curve(M, 22); s.up = M.N[:, 1]
    def on(s, *t): return np.isin(s.tag, [x for q in t for x in (q, q + '_in')])
    def form(s, i, a=.36, b=.30, c=.30, d=.45): return s.mid[i] * a + s.big[i] * b + s.cv[i] * c - smooth(.75, .2, s.ao[i]) * d
    def wool(s, i, tn, z0=-.03, light=0.0, weave=1.0, dust=0.0, check=None):
        """Coarse, hand spun: slubs along and across, felted where it rubs. check: (colour, metres from line to line, width) of a windowpane woven in."""
        p = s.P[i]; a = turn_to(p, z0); r = np.hypot(p[:, 0], p[:, 2] - z0) + .02; s1 = fbm(np.stack([a * 24, p[:, 1] * 5, 0 * a], 1), 1.0, 4, 3); s2 = fbm(np.stack([a * 4, p[:, 1] * 56, 0 * a], 1), 1.0, 14, 3); x = .45 + light + (fbm(p, 4.5, 61, 3) - .5) * .5 + ((s1 - .5) * .42 + (s2 - .5) * .32) * weave + s.form(i); c = tn(x)
        if check is not None: cc, gap_, w = check; u, v = a * .30 / gap_, p[:, 1] / gap_; g = np.maximum(smooth(w, w * .6, np.abs(u - np.round(u)) * gap_), smooth(w, w * .6, np.abs(v - np.round(v)) * gap_)) * smooth(.25, .5, fbm(p, 30, 8, 2)); c = lerp(c, V(*cc) * lerp(.35, 1.2, sat(x))[:, None], g[:, None])
        if dust: c = lerp(c, V(.10, .105, .115), (smooth(.3, .9, s.up[i]) * smooth(.4, .75, fbm(p, 12, 33)) * dust)[:, None])
        inner = np.char.endswith(s.tag[i].astype(str), '_in'); c = c * np.where(inner, .38, 1)[:, None]; s.col[i] = c; s.rough[i] = .90; s.h[i] = (s1 + s2 - 1) * .0055 * weave + (fbm(p, 17, 8, 3) - .5) * .010 + (fbm(p, 110, 3, 2) - .5) * .0016; s.thin[i] = 0
    def waxen(s, i, w=None, pale=0.0, dirt=0.0):
        """Wax in the cold: paler and bluer than in the abbey, set hard."""
        p = s.P[i]; run = fbm(p, (34, 4, 34), 12, 3); x = .50 + pale + (run - .5) * .40 + (fbm(p, 4.5, 30, 3) - .5) * .5 + s.form(i, .34, .2, .22, .55) - dirt; c = tone(0, (.050, .034, .026), .28, (.150, .115, .080), .55, (.300, .255, .190), .8, (.470, .425, .345), 1, (.62, .60, .54))(x); w = np.ones(len(p)) if w is None else w
        s.col[i] = lerp(s.col[i], c, w[:, None]); s.rough[i] = lerp(s.rough[i], lerp(.34, .56, run), w); s.h[i] = lerp(s.h[i], (run - .5) * .0028 + (fbm(p, 70, 3, 2) - .5) * .0010, w); s.thin[i] = np.maximum(s.thin[i], w * .5)
    def leather(s, i, tn, r=.5): p = s.P[i]; x = .45 + (fbm(p, 18, 3) - .5) * .7 + s.form(i, .45, .2, .45); s.col[i] = tn(x); s.rough[i] = r + (fbm(p, 40, 4) - .5) * .25; s.h[i] = (fbm(p, 60, 3) - .5) * .004 - smooth(.86, .97, ridge(p, 50, 9, 2)) * .0014
    def snow(s, i, much=.5, seed=3, low=.45, high=.95, y=None):
        """What has settled on whatever looks up: in patches, thick in folds, thin on edges."""
        p = s.P[i]; g = fbm(p, 6.5, seed, 3); lies = np.maximum(s.up[i], .55) - .10 * s.cv[i] + (g - .5) * 1.1 + (much - .5) * 1.1; w = smooth(low + .22, low + .36, lies) * smooth(0, .3, s.up[i])          # in a few whole patches: many small ones are a zebra from above
        if y is not None: w = w * smooth(y[0], y[1], p[:, 1])
        c = lerp(V(.34, .39, .48), V(.60, .64, .70), sat(.5 + s.mid[i] * .4 + (fbm(p, 60, 5, 2) - .5) * .6)[:, None]); s.col[i] = lerp(s.col[i], c, w[:, None]); s.rough[i] = lerp(s.rough[i], .86, w); s.h[i] = lerp(s.h[i], .010 * w + (fbm(p, 70, 9, 3) - .5) * .004, w); s.thin[i] = np.maximum(s.thin[i], w * .34)
    def rime(s, i, y0, y1, seed=5, much=.8):
        """The hem has been wet and has frozen, y0 whole to y1 nothing."""
        p = s.P[i]; w = smooth(y1, y0, p[:, 1] + (fbm(p, (13, 5, 13), seed, 3) - .5) * .30) * smooth(.34, .62, fbm(p, 24, seed + 3, 3) + s.cv[i] * .16) * much; s.col[i] = lerp(s.col[i], V(.27, .315, .38), w[:, None]); s.rough[i] = lerp(s.rough[i], .55, w); s.h[i] += w * .004; s.thin[i] = np.maximum(s.thin[i], w * .30)
    def burnt(s, i, at, r0, r1): d = np.linalg.norm(s.P[i] - V(*at), axis=1) + (fbm(s.P[i], 32, 3) - .5) * .05; w = smooth(r1, r0, d); s.col[i] = lerp(s.col[i], V(.012, .009, .008), (w * .85)[:, None])
    def sheen(s, i, at, r): s.glow[i] = np.maximum(s.glow[i], smooth(r, r * .45, np.linalg.norm(s.P[i] - V(*at), axis=1)))
    def done(s):
        k = smooth(-.65, .05, s.mid) * smooth(-.85, -.05, s.cv); s.col *= lerp(.42, 1, np.maximum(k, s.glow))[:, None]; s.col = s.col * lerp(.86, 1.30, smooth(-.2, .8, s.up))[:, None]
        return dict(colour=np.maximum(s.col, 0), rough=np.clip(s.rough, .12, 1), metal=sat(s.metal), glow=sat(s.glow), thin=sat(s.thin), normal=bump(s.M, s.h), ao=np.clip(s.ao * lerp(.72, 1, smooth(-.6, .1, s.big)), 0, 1))
