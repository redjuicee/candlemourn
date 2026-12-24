"""What the bodies made by chandler.py and tollman.py share: strands of wax, sheets of cloth, colours by number, and the row of steps."""
import math, os, pickle, sys, time
import numpy as np
from hi import *
import charts

# ------------------------------------------------------------------------------------------------ forms
def mirrored(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def path(p, pts, rs, k=.03):
    d = limb(p, pts[0], pts[1], rs[0], rs[1])
    for i in range(1, len(pts) - 1): d = smin(d, limb(p, pts[i], pts[i + 1], rs[i], rs[i + 1]), k)
    return d
def strands(lines, step=.005):
    """Beads along bent lines: every line is a list of (x, y, z, r)."""
    P, R = [], []
    for l in lines:
        l = np.asarray(l, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l[:, :3], axis=0), axis=1))]; t = np.linspace(0, s[-1], max(2, int(s[-1] / step))); from_ = [np.interp(t, s, l[:, k]) for k in range(4)]; q = np.stack(from_, 1); k = max(3, int(.03 / step)); pad = np.concatenate([np.repeat(q[:1], k, 0), q, np.repeat(q[-1:], k, 0)]); q = np.stack([np.convolve(pad[:, c], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for c in range(4)], 1); P.append(q[:, :3]); R.append(q[:, 3])
    return np.concatenate(P), np.concatenate(R)
def tube_sheet(rings):
    """A sheet from rings (m, n, 3), closed round, outward."""
    m, n = len(rings), len(rings[0]); return np.concatenate(rings), np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])
def frame(x, fwd):
    """Axes of a hand: x along what it holds, -y where the fingers point; the back of the hand looks up."""
    x = norm(np.asarray(x, float)); y = -norm(np.asarray(fwd, float) - x * (np.asarray(fwd, float) @ x)); z = np.cross(x, y)
    if z[1] < 0: x = -x; z = np.cross(x, y)
    return np.stack([x, y, z], 1)

def split(p, sheet, density, axis):
    """The lining of a cloth becomes a piece of its own with little room in the texture: nobody looks there. `sheet` (v, f): the cloth before it had two sides; axis(v): what it is wrapped round."""
    a, b = fewer(p.v, p.f, int(p.tris * 1.72)); sv, sf = sheet; nn = vnormals(sv, sf); nn = nn * np.sign(np.einsum('ij,ij->i', nn, sv - axis(sv)).mean()); c = a[b].mean(1); i = cKDTree(sv).query(c)[1]; fn = np.cross(a[b[:, 1]] - a[b[:, 0]], a[b[:, 2]] - a[b[:, 0]]); inner = (np.einsum('ij,ij->i', c - sv[i], nn[i]) < 0) & (np.einsum('ij,ij->i', norm(fn), nn[i]) < -.3)
    out = Piece(p.v, p.f, p.tag, p.bones, p.mask, p.tris, p.density); lin = Piece(p.v, p.f, p.tag, p.bones, p.mask, p.tris, density); out.low, lin.low = (a, b[~inner]), (a, b[inner])
    for q in (out, lin):
        if q is lin: q.low = fewer(a, b[inner], int(p.tris * .20))
        u, k = np.unique(q.low[1], return_inverse=True); q.low = (q.low[0][u], k.reshape(-1, 3)); q.weights = p.weights; q.charts = max(3, len(q.low[1]) // 90)
    print(p.tag, len(out.low[1]), 'outside', len(lin.low[1]), 'lining'); return [out, lin]
# ------------------------------------------------------------------------------------------------ bones
def two(ID, m):
    """The two strongest of a dict of shares."""
    k = list(m); A = np.stack([np.asarray(m[q], float) for q in k], 1); o = np.argsort(-A, 1)[:, :2]; w = np.take_along_axis(A, o, 1); return np.array([ID[q] for q in k])[o], w / np.maximum(w.sum(1, keepdims=True), 1e-9)

# ------------------------------------------------------------------------------------------------ colours
def tone(*stops):
    """tone(t, colour, t, colour, ...) -> f(x): colours between stops."""
    ts, cs = np.array(stops[::2], float), np.array(stops[1::2], float); return lambda x: np.stack([np.interp(x, ts, cs[:, k]) for k in range(3)], -1).astype(np.float32)
WAX = tone(0, (.060, .030, .012), .28, (.175, .105, .047), .55, (.330, .235, .125), .8, (.500, .400, .250), 1, (.68, .60, .44))
IRON = tone(0, (.008, .008, .009), .5, (.024, .023, .025), .8, (.060, .055, .052), 1, (.17, .165, .165))

# ------------------------------------------------------------------------------------------------ the steps
def numbers(L, tags, part, loose):
    from pour import numbers as f
    return f(L, tags, part, loose)
def fitted(name, T, old, make, put, get, pieces, paint, clips, tall, size=1024, grey={}, ship_size=None, part=None, loose=None, some=()):
    """sculpt [piece,piece] | grey [tilt] | bake | paint | film [yaw] | all. TIGHT=1: packs the texture slowly and well. LOOK=0: no picture. SIZE: of the texture."""
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; more = sys.argv[2] if len(sys.argv) > 2 else None
    if what in ('all', 'sculpt'):
        for k in (more.split(',') if more else make): t = time.time(); p = make[k](); put(p); print(k, len(p.f), p.v.min(0).round(2), p.v.max(0).round(2), f'{time.time() - t:.0f} s', flush=True)
    if what == 'grey':
        import pose; P = [get(k) for k in make if os.path.exists(f'{T}/{k}.pkl')]; v, f, c, n = [], [], [], 0
        for p in P: a, b = fewer(p.v, p.f, p.tris * 8); v.append(a); f.append(b + n); n += len(a); c.append(np.tile(grey.get(p.tag, (.13, .12, .13)), (len(a), 1)))
        v, f, c = map(np.concatenate, (v, f, c)); h = np.zeros((len(v), 2), int); pose.film(old, v, f, h, h, [(None, 0, a) for a in (20, 110, 200, 290)], f'{T}/grey.png', c, (460, 620), 12, tilt=float(more or 52), tall=tall * .82)
    if what in ('all', 'bake'): P = pieces(); L = charts.low(P, size, tight=os.environ.get('TIGHT', '0') == '1'); M = bake(L, P, size, some=some); pickle.dump((L, M, [p.tag for p in P], weights(L, P, old)), open(f'{T}/bake.pkl', 'wb')); print([(p.tag, int((L.piece[L.f[:, 0]] == k).sum())) for k, p in enumerate(P)])
    if what in ('all', 'bake', 'paint'):
        L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); jj = np.c_[jj, numbers(L, tags, part, loose)] if part else jj; ship(name, L, jj, ww, M, paint(M, tags), old, size=ship_size)
        if os.environ.get('LOOK', '1') == '1': look(name, L, f'{T}/look.png', w=620, h=860, views=(20, 135, 250), tall=tall, zoom=1.12, spp=14)
    if what == 'file': L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); file(name, L, np.c_[jj, numbers(L, tags, part, loose)], ww, old)
    if what == 'film':
        import pose; from PIL import Image; L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); im = np.flipud(np.asarray(Image.open(f'{T}/color.png'))[..., :3] / 255.) ** 2.2; s = len(im); k = (L.uv * s).astype(int).clip(0, s - 1); pose.film(old, L.v, L.f, jj, ww, clips, f'{T}/film.png', im[k[:, 1], k[:, 0]] * 1.6 + .01, (300, 380), 8, yaw=float(more or 25), tilt=48, tall=tall * 1.05)
