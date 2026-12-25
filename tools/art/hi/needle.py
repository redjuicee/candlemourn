"""Needlework, drawn into the pictures of a body that is painted already: hems turned under and sewn, seams with a stitch either side, big enough for the game's nearest camera (a stitch is
12 mm long and half as wide: true ones are a tenth of a pixel).

    W = Needle(P, N, tag, col, rough, h, texel, bulge)     arrays of the painter, changed in place; bulge: hi.curve at about 12 mm, where rims are looked for
    W.hem(('mantle',), thread, off=.026)                   along every edge. e: metres from it for each texel of those pieces; left out, it is found
    W.seam(('sleeve',), d, thread)                         where d(p), metres to either side, is 0
"""
import numpy as np
from scipy.spatial import cKDTree
from hi import *

def round_arm(*pts, out=(0, 0, -1)):
    """Metres round a limb from the line that looks `out`: for the seam of a sleeve or a trouser leg."""
    pts = [V(*q) for q in pts]; o = V(*out)
    def d(p):
        best = np.full(len(p), 9., np.float32); r = np.full(len(p), 9., np.float32)
        for a, b in zip(pts, pts[1:]):
            x = norm(b - a); t = np.clip((p - a) @ x, 0, float(np.linalg.norm(b - a))); w = p - a - t[:, None] * x; q = np.linalg.norm(w, axis=1); u = norm(o - x * float(o @ x)); s = np.cross(x, u); m = q < best; best[m] = q[m]; r[m] = (np.arctan2(w @ s, w @ u) * np.maximum(q, .02))[m]
        return r
    return d
def plane(n, c=(0, 0, 0), side=None):
    """Metres from a flat cut; side: only where p @ side > 0."""
    n = norm(V(*n)); return lambda p: np.where(1 if side is None else (p - V(*c)) @ V(*side) > 0, (p - V(*c)) @ n, 9.).astype(np.float32)

def arms(MO):
    """The seam down the back of both sleeves of whoever is built on the Mourner's arms."""
    d = round_arm(MO.SH, MO.EL, MO.WR, out=(.35, -.15, -1)); return lambda p: d(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1).astype(np.float32))

def legs(MO): J = MO.J; d = round_arm(J['legL'], J['shinL'], J['footL'], out=(1, 0, -.2)); return lambda p: d(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1).astype(np.float32))

class Needle:
    def __init__(s, P, N, tag, col, rough, h, texel, bulge): s.P, s.N, s.tag, s.col, s.rough, s.h, s.tx, s.bulge = P, N, tag, col, rough, h, texel, bulge
    def edge(s, i, far=.06):
        """Metres from the rim of whatever sheet the texels i belong to."""
        r = i[s.bulge[i] > .78]
        if len(r) < 40: return np.full(len(i), 9., np.float32)
        t = cKDTree(s.P[r]); r = r[t.query(s.P[r], k=14)[0][:, -1] < .016]; return cKDTree(s.P[r]).query(s.P[i], distance_upper_bound=far)[0].clip(0, 9).astype(np.float32) if len(r) > 40 else np.full(len(i), 9., np.float32)
    def row(s, i, d, thread, pitch=.023, long=.013, wide=.0052, live=.85, seed=3, slant=0.0):
        """Stitches where d is 0: each lies along the line, a little askew; some have worn through. Gives how much thread there is on each of i."""
        near = np.where(np.abs(d) < max(.0035, s.tx * .9))[0]; out = np.zeros(len(i), np.float32)
        if len(near) < 12: return out
        P = s.P[i[near]]; t = cKDTree(P); free = np.ones(len(P), bool); order = np.argsort(noise(P, 3.0, seed) + (P @ V(.31, 1, .47)) * 9); at = []
        for k in order:
            if free[k]: at.append(k); free[t.query_ball_point(P[k], pitch)] = False
        at = np.array(at); rs = np.random.default_rng(seed); q = cKDTree(s.P[i]); ax = np.zeros((len(at), 3)); C = P[at]
        for a, js in enumerate(t.query_ball_point(C, pitch * .8)): g = P[js] - P[js].mean(0); ax[a] = np.linalg.svd(g, full_matrices=False)[2][0] if len(js) > 3 else (0, 1, 0)
        keep = noise(C, 7.0, seed + 5) < .5 + .5 * live if live < 1 else np.ones(len(at), bool)
        for c, x, on, js in zip(C, ax, keep, q.query_ball_point(C, long)):
            if not on or not len(js): continue
            js = np.array(js); g = s.P[i[js]] - c; nn = s.N[i[js]].mean(0); y = np.cross(nn, x); x_ = norm(x + slant * y + .12 * rs.normal() * y); u = g @ x_; w = np.linalg.norm(g - u[:, None] * x_ - (g @ nn)[:, None] * nn, axis=1); l = long * rs.uniform(.42, .54); r = np.hypot(np.maximum(np.abs(u) - l + wide * .5, 0), w); out[js] = np.maximum(out[js], smooth(wide * .5 + s.tx * .45, wide * .5 - s.tx * .45, r) * smooth(-.2, .3, s.N[i[js]] @ nn))
        j = i; m = out[:, None]; s.col[j] = s.col[j] * (1 - .55 * smooth(0, .4, out))[:, None]; s.col[j] = lerp(s.col[j], V(*thread) * lerp(.7, 1.2, fbm(s.P[j], 60, seed, 2))[:, None], m * .92); s.rough[j] = lerp(s.rough[j], .82, out); s.h[j] += out * .0024; return out
    def _i(s, tags): return np.where(np.isin(s.tag, tags))[0]
    def hem(s, tags, thread, off=.026, e=None, dark=.74, seed=3, where=None, rows=1, **k):
        """The edge turned under: a band as thick as two cloths, its inner side in shadow, one row of stitches (or two) on it."""
        for t in tags:
            i = s._i((t,))
            if not len(i): continue
            d = s.edge(i) if e is None else e(i)
            if where is not None: d = np.where(where(s.P[i]), d, 9.)
            band = smooth(off + .002, off - .002, d); step = np.exp(-((d - off - .0035) / .0035) ** 2); s.col[i] *= (1 - (1 - dark) * band - .42 * step)[:, None]; pucker = .5 + .5 * np.sin((s.P[i] @ V(260, 260, 260)) + 5 * noise(s.P[i], 30, seed)); s.h[i] += band * (.0022 + .0010 * pucker * smooth(off * .3, off * .8, d)) - step * .0016
            for n in range(rows): s.row(i, d - off + .0085 + .0095 * n, thread, seed=seed + n, **k)
    def seam(s, tags, d, thread, both=False, seed=11, deep=.50, **k):
        """Two cloths sewn together: a groove, the cloth drawn up beside it, stitches on one side (or both)."""
        i = s._i(tags)
        if not len(i): return
        x = d(s.P[i]); g = np.exp(-(x / .0036) ** 2); s.col[i] *= (1 - deep * g)[:, None]; al = s.P[i] @ V(210, 330, 170); s.h[i] += -.0030 * g + .0013 * np.exp(-((np.abs(x) - .009) / .007) ** 2) * (.6 + .4 * np.sin(al))
        for n, o in enumerate((.0105, -.0105) if both else (.0105,)): s.row(i, x - o, thread, seed=seed + n, **k)
