"""The Chandler: a monk who pours the wax and never stopped.   python3 tools/art/hi/chandler.py [sculpt [piece,piece]|grey|bake|paint|all]

The hood is a candle that has burnt down on itself, the beard is what ran out of it, the hem stands in its own pool. Every piece is kept
in /tmp/hi_chandler/<piece>.pkl, so one can be made again alone."""
import os, pickle, sys, time
import numpy as np
from hi import *
import charts, glb, wax
NAME = 'chandler'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index
UP = V(0, 1, 0); LAD = norm(V(.60, -.52, .22)); CUP = J['weapon'] + LAD * .60; POT = J['pot'] - UP * .36

# ------------------------------------------------------------------------------------------------ helpers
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

# ------------------------------------------------------------------------------------------------ bones
def two(m):
    """The two strongest of a dict of shares."""
    k = list(m); A = np.stack([np.asarray(m[q], float) for q in k], 1); o = np.argsort(-A, 1)[:, :2]; w = np.take_along_axis(A, o, 1); return np.array([ID[q] for q in k])[o], w / np.maximum(w.sum(1, keepdims=True), 1e-9)
def w_robe(v):
    t = smooth(-.15, .13, v[:, 2]); u = 1 - smooth(.82, 1.00, v[:, 1]); c = smooth(1.02, 1.22, v[:, 1]); return two({'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * (1 - c), 'chest': (1 - u) * c})
w_head = chain(OLD, ['chest', 'neck', 'head', 'hood1', 'hood2'], lambda v: v[:, 1], [1.33, 1.41, 1.52, 1.80, 1.98])
def w_cape(v):
    a = .62 * smooth(.13, .33, np.abs(v[:, 0])) * smooth(1.50, 1.36, v[:, 1]); return two({'armL': a * (v[:, 0] > 0), 'armR': a * (v[:, 0] <= 0), 'chest': 1 - a})
def w_sleeve(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; a, b = norm(B - A), norm(C - B)
    def f(v): e = smooth(-.085, .085, (v - B) @ norm(a + b)); c = (1 - smooth(-.06, .06, (v - A) @ a)) * (1 - e); return two({'chest': c, 'arm' + s: (1 - e) * (1 - c), 'fore' + s: e})
    return f

def split(p, sheet, density):
    """The lining of a cloth becomes a piece of its own with little room in the texture: nobody looks there. `sheet` (v, f): the cloth before it had two sides."""
    a, b = fewer(p.v, p.f, int(p.tris * 1.72)); sv, sf = sheet; nn = vnormals(sv, sf); nn = nn * np.sign(np.einsum('ij,ij->i', nn, sv - AXIS[p.tag](sv)).mean()); c = a[b].mean(1); i = cKDTree(sv).query(c)[1]; fn = np.cross(a[b[:, 1]] - a[b[:, 0]], a[b[:, 2]] - a[b[:, 0]]); inner = (np.einsum('ij,ij->i', c - sv[i], nn[i]) < 0) & (np.einsum('ij,ij->i', norm(fn), nn[i]) < -.3)
    out = Piece(p.v, p.f, p.tag, p.bones, p.mask, p.tris, p.density); lin = Piece(p.v, p.f, p.tag, p.bones, p.mask, p.tris, density); out.low, lin.low = (a, b[~inner]), (a, b[inner])
    for q in (out, lin):
        if q is lin: q.low = fewer(a, b[inner], int(p.tris * .20))
        u, k = np.unique(q.low[1], return_inverse=True); q.low = (q.low[0][u], k.reshape(-1, 3)); q.weights = p.weights; q.charts = max(3, len(q.low[1]) // 90)
    print(p.tag, len(out.low[1]), 'outside', len(lin.low[1]), 'lining'); return [out, lin]
def _arm(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]
    def f(v): a, b = [x + np.clip(((v - x) @ (y - x)) / ((y - x) @ (y - x)), 0, 1)[:, None] * (y - x) for x, y in ((A, B), (B, C))]; return np.where((np.linalg.norm(v - a, axis=1) < np.linalg.norm(v - b, axis=1))[:, None], a, b)
    return f
AXIS = dict(skirt=lambda v: v * [0, 1, 0] - [0, 0, .02], cape=lambda v: np.minimum(v, [9, 1.30, 9]) * [0, 1, 0], sleeveL=_arm('L'), sleeveR=_arm('R'))
SHEETS = dict(skirt=.32, cape=.35, sleeveL=.6, sleeveR=.6)

# ------------------------------------------------------------------------------------------------ the head: hood, face, beard and the wax over all of it
SPINE = [(0, 1.47, -.005), (0, 1.60, -.005), (0, 1.74, -.022), (0, 1.90, -.066), (0, 2.03, -.120)]; RAD = [.150, .166, .126, .078, .050]
TIP = V(0, 2.112, -.157); FACE = (0, 1.588, .130); LOOK = -20; BIG = 1.24; GAPE = ((0, 1.606, .172), -24, (.112, .168, .172))
def hood(p):
    d = path(p, SPINE, RAD, .05); s = p[:, 1] - p[:, 2] * .9 + np.abs(p[:, 0]) * .25                          # rings of cloth that has sunk down on itself
    f = np.sin((s + .03 * noise(p, 7, 5)) * 2 * np.pi / .083 + 2.5 * noise(p, 4, 9)); d = d - .0065 * f * smooth(1.60, 1.72, p[:, 1]) * smooth(2.02, 1.9, p[:, 1]) - .013 * (noise(p, (20, 3, 20), 2) - .5) * 2
    q = wax.turn(p, GAPE[0], pitch=GAPE[1]); mouth = ball(q, (0, 0, 0), GAPE[2]); rim = np.abs(mouth) - .017; d = smin(d, smax(rim, np.abs(d) - .012, .014), .022)      # a thick rolled brim
    return smax(d, -mouth, .010)
def face(p):
    q = wax.turn(p, FACE, pitch=LOOK) / BIG; d, dark = wax.skull(q * V(1.10, .94, 1.0), mouth=.012, gaunt=1.2, nose=False); s = mirrored(q)
    d = smin(d, limb(q, (0, .022, .094), (0, -.040, .134), .0095, .0125), .010); d = smin(d, limb(s, (.006, .034, .096), (.056, .020, .078), .0135, .010), .010)                          # a long nose, a heavy brow
    d = smin(d, limb(s, (.050, .016, .080), (.060, -.036, .064), .0085, .006), .010)
    return d * BIG, dark
def beard():
    rs = np.random.default_rng(11); L = []
    for k in range(13):          # from the jaw, and longest in the middle
        x = (k - 6) / 6; a = abs(x); z = .240 - .062 * a ** 2; end = 1.02 + .27 * a ** 1.3 + rs.uniform(-.05, .09); r = lerp(.0185, .0125, a) * rs.uniform(.7, 1.2); w = rs.uniform(-.014, .014); z += .012 * (k % 2)
        L.append([(x * .090, 1.515 + .045 * a, z - .030, r * .7), (x * .098, 1.455, z, r), (x * .104 + w, 1.36, z + .018, r * .95), (x * .092 - w, 1.24, z + .024, r * .75), (x * .080 + w, lerp(1.24, end, .7), z + .026, r * .48), (x * .078, end, z + .026, r * .36), (x * .078, end - .010, z + .026, r * .66)])
    for s in (-1, 1):            # moustache, brows that have run
        L.append([(s * .008, 1.518, .262, .011), (s * .036, 1.495, .256, .013), (s * .058, 1.42, .246, .012), (s * .050, 1.32, .254, .007), (s * .050, 1.305, .254, .009)])
        L.append([(s * .030, 1.612, .222, .008), (s * .064, 1.598, .200, .010), (s * .084, 1.55, .176, .009), (s * .086, 1.505, .168, .006), (s * .086, 1.495, .168, .008)])
    L.append([(0, 1.500, .262, .012), (0, 1.43, .262, .017), (.004, 1.28, .258, .015), (-.004, 1.12, .256, .009), (0, 1.02, .254, .007), (0, 1.00, .254, .0105)]); return strands([[(a, b + .010 * (b > 1.4), c + .010, d) for a, b, c, d in l] for l in L])
def stub(p):
    """The tip is a candle that has eaten a hollow into itself."""
    a = V(0, 1.99, -.106); d = limb(p, a, TIP - V(0, .012, -.004), .053, .046); ax = norm(TIP - a); h = (p - TIP) @ ax; r = np.linalg.norm(p - TIP - h[:, None] * ax, axis=1); an = np.arctan2(p[:, 0], p[:, 2] - TIP[2]); lip = .010 * np.sin(an * 2 + .6) + .006 * np.sin(an * 5); d = smax(d, h - lip - .004, .008); return smax(d, -(ball(p, TIP + ax * .012, (.036, .026, .036))), .008)
def make_head():
    base = lambda p: np.minimum(hood(p), stub(p)); outer = lambda p: smin(hood(p), stub(p), .02); rs = np.random.default_rng(4)
    def fall(a, y, r): P = np.stack([np.sin(a) * r, y, -.12 + np.cos(a) * r], 1).astype(np.float32); [np.copyto(P, P - wax.grad(outer, P) * np.clip(outer(P), -.03, .03)[:, None] * .8) for _ in range(25)]; return P
    a = np.arange(12) / 12 * 2 * np.pi + rs.uniform(-.16, .16, 12); A = wax.run_down(outer, fall(a, np.full(12, 2.05), .06), length=.42, r0=.0235, r1=.0095, seed=3, hang=.13, lift=.35)
    a = np.array([1.1, 2.0, 2.9, 3.6, 4.5, 5.3]); Bt = wax.run_down(outer, fall(a, 1.74 + .14 * rs.uniform(0, 1, 6), .13), length=.24, r0=.0150, r1=.008, seed=9, hang=.15, lift=.35)
    B = wax.Beads(np.concatenate([A[0], Bt[0]]), np.concatenate([A[1], Bt[1]]), .0045); hair = wax.Beads(*beard(), .0028)
    def coat(p): an = np.arctan2(p[:, 0], p[:, 2] + .09); low = 1.900 + .070 * np.sin(an * 3 + 1) + .040 * np.sin(an * 7 + 2) + .02 * np.sin(an * 13); return smooth(0, .034, p[:, 1] - low + .012)      # poured over and over: a thick mantle with a scalloped edge
    def skin(p): return smin(hood(p) - .013 * coat(p), stub(p), .018)
    whole = lambda p: smin(smin(skin(p), B(p), .007), smin(face(p)[0], hair(p), .007), .005)
    v, f = biggest(*sculpt(whole, (-.27, .96, -.27), (.27, 2.17, .34), .0036)); q = v.astype(np.float32); h = hood(q); fc, dark = face(q); on = np.minimum(np.minimum(B(q), hair(q)), np.minimum(fc, stub(q))); w = np.maximum(smooth(.006, .0015, on) * smooth(-.002, .003, h - on), smooth(.35, .7, coat(q)) * (h > .004))
    inner = smooth(.012, -.004, ball(wax.turn(q, GAPE[0], pitch=GAPE[1]), (0, 0, 0), GAPE[2])); m = np.stack([w, dark * (np.abs(fc) < .006), smooth(.006, 0, np.minimum(fc, hair(q))), inner * (1 - w)], 1); p = Piece(v, f, 'head', None, m, 3900, 1.18); p.weights = w_head; return p
def make_wick():
    v, f = sculpt(lambda p: path(p, [TIP - V(0, .03, 0), TIP + V(0, .012, -.002), TIP + V(.006, .034, -.012)], [.0085, .0075, .006], .004), TIP - .06, TIP + .06, .003); p = Piece(v, f, 'wick', ['hood2'], None, 50, 1); return p

# ------------------------------------------------------------------------------------------------ cloth
def torso(p, by=0.0):
    d = limb(p, (0, 1.00, -.035), (0, 1.30, -.030), .150, .160); d = smin(d, ball(p, (0, 1.33, -.02), (.215, .115, .135)), .06); d = smin(d, limb(p, (0, 1.36, -.01), (0, 1.48, .0), .13, .115), .05); return smin(d, limb(p, (0, 1.00, -.035), (0, .80, -.02), .150, .175), .05) - by
def arms(p, r=.062):
    d = 9.
    for s in 'LR': d = np.minimum(d, np.minimum(limb(p, J['arm' + s], J['fore' + s], r + .012, r), limb(p, J['fore' + s], J['hand' + s], r, r * .62)))
    return d
def legs(p):
    d = 9.
    for s in 'LR': d = np.minimum(d, np.minimum(limb(p, J['leg' + s], J['shin' + s], .085, .065), limb(p, J['shin' + s], J['foot' + s], .065, .06)))
    return d
FLOOR = (np.array([[-2, 0, -2], [2, 0, -2], [2, 0, 2], [-2, 0, 2.]]), np.array([[0, 2, 1], [0, 3, 2]]))
def make_skirt():
    n, m = 168, 66; th = np.arange(n) / n * 2 * np.pi; rings = []; rs = np.random.default_rng(2); ph = np.cumsum(rs.uniform(.6, 1.4, 11)); ph = ph / ph[-1] * 2 * np.pi; fold = np.interp(th, np.r_[0, ph], np.arange(12)) * 2 * np.pi; amp = np.interp(th, np.r_[0, ph], np.r_[rs.uniform(.7, 1.3, 11), 1][[*range(11), 0]])
    for i in range(m):
        t = i / (m - 1); r = .172 + .245 * t ** .9 + (.012 + .080 * t) * np.sin(fold) * amp + .012 * t * np.sin(fold * 2.5 + 1); rings.append(np.stack([np.sin(th) * r * 1.03, np.full(n, lerp(1.005, .012, t)), np.cos(th) * r * .95 - .032], 1))
    v, q = tube_sheet(rings); pin = np.where(np.repeat(np.arange(m), n) < 2, 1., 0.); body = sculpt(lambda p: np.minimum(torso(p), limb(p, (0, .85, -.03), (0, -.02, .0), .160, .270)), (-.4, .02, -.4), (.4, 1.2, .4), .016); v = drape(v, q, pin, [body, FLOOR], frames=34, bend=.6, stiffness=6, mass=.5, self_collide=False)
    v, q2 = finer(v, q, 1); v[:, 1] = np.maximum(v[:, 1], .004); np.savez(f'{T}/skirt_sheet.npz', v=v, f=q2); an = np.arctan2(v[:, 0], v[:, 2] + .03); c = np.stack([np.sin(an) * 3, np.cos(an) * 3, 0 * an], 1); gone = v[:, 1] < .012 + .11 * smooth(.62, .8, ridge(c, 2.2, 6, 2)) * smooth(.45, .6, noise(c, 1.3, 8)); f = q2[~gone[q2].any(1)]
    cloth = thick(v, f, .013, .005)
    # The hem stands in wax: it has soaked up, run down again and set round the folds.
    tree = cKDTree(cloth[0]); rs = np.random.default_rng(8); ring = v[(v[:, 1] < .30) & (v[:, 1] > .10)]; pick = ring[rs.permutation(len(ring))[:44]]; out = norm(np.stack([pick[:, 0], 0 * pick[:, 0], pick[:, 2] + .03], 1)); L = []
    for a, o in zip(pick, out): h = a[1] * rs.uniform(.35, 1); r = rs.uniform(.006, .012); L.append([(*(a + o * .004), r * .45), (a[0] + o[0] * .012, a[1] - h * .5, a[2] + o[2] * .012, r * .8), (a[0] + o[0] * .022, max(a[1] - h, .012), a[2] + o[2] * .022, r * 1.25)])
    P, R = strands(L); foot = v[v[:, 1] < .05]; foot = foot[rs.permutation(len(foot))[:420]]; an = np.arctan2(foot[:, 0], foot[:, 2]); r = .020 + .034 * noise(foot, 9, 3) ** 2; flat = V(1, 2.6, 1); B_ = wax.Beads(np.concatenate([foot * [1.03, 0, 1.03] + [0, .004, 0]]), r, .016); S_ = wax.Beads(P, R, .006); B = lambda p: smin(B_(p * flat) * .6, S_(p), .012)
    wv, wf = sculpt(lambda p: smax(B(p), .001 - p[:, 1], .003), (-.55, -.01, -.55), (.55, .33, .55), .005); wv, wf = biggest(wv, wf, 60, 300); v, f = fuse([cloth, (wv, wf)], .005); v, f = biggest(v, f, 1, 3000); q = v.astype(np.float32); m = np.zeros((len(v), 4)); near = B(q); m[:, 0] = smooth(.006, .001, near); m[:, 1] = smooth(.05, .0, near)
    p = Piece(v, f, 'skirt', None, m, 2700, .86); p.weights = w_robe; return p
def make_cape():
    n, m = 132, 40; th = np.arange(n) / n * 2 * np.pi; rings = []
    for i in range(m):
        t = i / (m - 1); r = lerp(.118, .400, t ** .8) * (1 + (.03 + .10 * t) * np.sin(th * 8 + .6) + .04 * t * np.sin(th * 19)); rings.append(np.stack([np.sin(th) * r * 1.06, np.full(n, lerp(1.505, 1.330, t)), np.cos(th) * r * .92 - .01], 1))
    v, q = tube_sheet(rings); pin = np.where(np.repeat(np.arange(m), n) < 3, 1., 0.); body = sculpt(lambda p: np.minimum(torso(p, .012), arms(p, .088)), (-.45, .8, -.3), (.45, 1.56, .4), .014); v = drape(v, q, pin, [body], frames=34, bend=.5, stiffness=6, mass=.5)
    v, f = finer(v, q, 1); np.savez(f'{T}/cape_sheet.npz', v=v, f=f); an = np.arctan2(v[:, 0], v[:, 2] + .01); cloth = thick(v, f, .013, .0045); from_ = lambda p: cKDTree(v).query(p, workers=2)[0] - .008
    # What dripped from the hood lies on the shoulders and has run on over the hem.
    rs = np.random.default_rng(6); nn = vnormals(v, f); top = np.where((np.abs(v[:, 1] - 1.40) < .05))[0]; ta = np.arctan2(v[top, 0], v[top, 2]); top = np.concatenate([top[np.abs(np.angle(np.exp(1j * (ta + 2.2)))) < .75][::7][:16], top[np.abs(np.angle(np.exp(1j * (ta - 1.0)))) < .5][::9][:8], top[rs.permutation(len(top))[:5]]]); L = []; tree = cKDTree(v)
    for k in top:
        p = v[k].copy(); r = rs.uniform(.007, .0145); s = []; long = rs.uniform(.08, .40); o = 0
        while o < long:
            _, i = tree.query(p); w = nn[i] * np.sign(nn[i] @ (v[i] - V(0, 1.2, -.02)) + 1e-9); s.append((*(v[i] + w * (.004 + r * .45)), r * lerp(1.1, .6, o / long))); d = -UP - w * (-UP @ w)
            if np.linalg.norm(d) < .15: break
            p = v[i] + norm(d) * .014; o += .014
            if np.linalg.norm(p - v[tree.query(p)[1]]) > .02: [s.append((p[0] + w[0] * .012, p[1] - j * .02, p[2] + w[2] * .012, r * (.55 if j < 3 else .75))) for j in range(rs.integers(2, 7))]; break
        if len(s) > 2: L.append(s)
    B = wax.Beads(*strands(L), .008); wv, wf = sculpt(B, (-.5, .95, -.4), (.5, 1.52, .45), .0045); wv, wf = biggest(wv, wf, 60, 300); V_, F_ = fuse([cloth, (wv, wf)], .0045); V_, F_ = biggest(V_, F_, 1, 3000); m = np.zeros((len(V_), 4)); m[:, 0] = smooth(.006, .001, B(V_.astype(np.float32))); p = Piece(V_, F_, 'cape', None, m, 1900, .95); p.weights = w_cape; return p
def make_sleeve(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; n, m = 64, 52; th = np.arange(n) / n * 2 * np.pi; a, b = norm(B - A), norm(C - B); end = C - b * .035; ts = np.linspace(0, 1, 41); la, lb = np.linalg.norm(B - A), np.linalg.norm(end - B); c = np.array([A + a * x * (la + lb) if x * (la + lb) < la else B + b * (x * (la + lb) - la) for x in ts]); c = ndi.gaussian_filter1d(c, 3, axis=0, mode='nearest'); rings = []; X = V(1, 0, 0)
    for i in range(m):
        t = i / (m - 1); at = np.array([np.interp(t, ts, c[:, k]) for k in range(3)]); d = np.array([np.interp(min(1, t + .02), ts, c[:, k]) - np.interp(max(0, t - .02), ts, c[:, k]) for k in range(3)]); d = norm(d); x = norm(X - d * (X @ d)); y = np.cross(d, x); y = y if y[1] + y[2] * .8 > 0 else -y; x = np.cross(y, d); r = np.interp(t, [0, .4, .6, 1], [.092, .098, .118, .172]) * (1 + .07 * np.sin(th * 6 + t * 3) * smooth(.3, 1, t)); low = np.maximum(0, -np.cos(th)); rings.append(at + np.outer(np.sin(th) * r * .92, x) + np.outer(np.cos(th) * r, y) + np.outer(low * .05 * smooth(.55, 1, t), -UP) - np.outer(low * .05 * smooth(.6, 1, t), d))
    v, q = tube_sheet(rings); row = np.repeat(np.arange(m), n); col = np.tile(np.arange(n), m); top = np.minimum(col, n - col) < 3; pin = np.where(row < 3, 1., np.where(top & (row > m - 4), .6, 0.)); body = sculpt(lambda p: np.minimum(torso(p), arms(p, .058)), (-.45, .8, -.3), (.45, 1.56, .45), .014)
    # What is above the arm lies on it: the sheet is moved down first.
    v = drape(v, q, pin, [body], frames=30, bend=.4, stiffness=6, mass=.5, self_collide=False); v, f = finer(v, q, 1); np.savez(f'{T}/sleeve{s}_sheet.npz', v=v, f=f); vv, ff = thick(v, f, .013, .0045); p = Piece(vv, ff, 'sleeve' + s, None, None, 950, .9); p.weights = w_sleeve(s); return p
def make_torso():
    def blouse(p): an = np.arctan2(p[:, 0], p[:, 2] + .035); y = p[:, 1]; g = smooth(1.22, 1.03, y); return torso(p, .010 + .030 * np.maximum(np.sin(np.pi * sat((y - .99) / .20)), 0)) - g * (.011 * np.sin(an * 13 + 3 * noise(p, 6, 2)) + .006 * np.sin(an * 23 + 1 + y * 9)) - .012 * np.sin(y * 70 + 3 * np.sin(an * 2) + 5 * noise(p, 5, 4)) * smooth(1.02, 1.10, y)          # wool that is belted, and falls over the belt
    v, f = sculpt(lambda p: smax(smax(blouse(p), p[:, 1] - 1.34, .01), .985 - p[:, 1], .01), (-.32, .9, -.32), (.32, 1.4, .3), .005); p = Piece(v, f, 'torso', None, None, 260, .6); p.weights = w_robe; return p
def make_apron():
    """Stiff hide does not follow every fold: it lies over their crests, as a height field in front of him."""
    st = .006; under = np.load(f'{T}/skirt_sheet.npz')['v']; xs, ys = np.arange(-.30, .301, st), np.arange(.16, 1.33, st); H = np.full((len(ys), len(xs)), -.2); tv, _ = sculpt(lambda p: torso(p, .012), (-.3, .9, -.3), (.3, 1.4, .3), .006); rs = np.random.default_rng(1)
    for q in (under, tv): q = q[q[:, 2] > -.02]; i, j = np.round((q[:, 1] - ys[0]) / st).astype(int), np.round((q[:, 0] - xs[0]) / st).astype(int); ok = (i >= 0) & (i < len(ys)) & (j >= 0) & (j < len(xs)); np.maximum.at(H, (i[ok], j[ok]), q[ok, 2])
    H = ndi.grey_closing(H, (15, 23)); H = np.maximum(ndi.gaussian_filter(H, (6, 5)), ndi.gaussian_filter(H, 2) - .012) + .017
    n, m = 74, 190; v = np.linspace(0, 1, m); y = lerp(1.27, .27, v); w = np.interp(y, [.27, .85, .98, 1.08, 1.27], [.215, .200, .168, .118, .092]); U, Y = np.meshgrid(np.linspace(0, 1, n), y); X = (U - .5) * 2 * w[:, None]; Z = ndi.map_coordinates(H, [(Y - ys[0]) / st, (X - xs[0]) / st], order=1, mode='nearest'); t = smooth(.0, 1, sat((.95 - Y) / .65)); Z = Z + t * (.012 * np.sin(X * 34 + Y * 5 + .8) + .010 * np.sin(X * 17 - Y * 9)) + t * .020 * np.abs(U * 2 - 1) ** 3 + .006 * smooth(.04, .0, np.abs(Y - .93)) * np.sin(X * 90)
    v = np.stack([X, Y, Z], -1).reshape(-1, 3); q = np.array([[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(m - 1) for j in range(n - 1)]); f = np.concatenate([q[:, [0, 2, 1]], q[:, [0, 3, 2]]]); u2 = np.stack([U.ravel(), np.repeat(np.linspace(0, 1, m), n)], 1)
    c = np.c_[u2 * [2, 5], 0 * u2[:, 0]]; hole = (1 - u2[:, 1]) < .02 + .11 * smooth(.40, .75, fbm(c, 3.1, 5, 3)); hole |= (np.linalg.norm((u2 - [.70, .80]) * [.4, 1], axis=1) < .020 + .012 * noise(c, 9, 2)) | (np.linalg.norm((u2 - [.30, .66]) * [.4, 1], axis=1) < .010 + .008 * noise(c, 9, 7)); f = f[~hole[f].any(1)]
    vv, ff = biggest(*thick(v, f, .012, .0045), 1, 2000); i = cKDTree(v).query(vv)[1]; m_ = np.zeros((len(vv), 4)); m_[:, :2] = u2[i]; p = Piece(vv, ff, 'apron', None, m_, 900, 1.0); p.weights = lambda v: w_robe(np.c_[v[:, :2], np.full(len(v), .3)]); return p

# ------------------------------------------------------------------------------------------------ hands and things
def hold(s, at, along, k=1.28):
    R = frame(along, J['hand' + s] - J['fore' + s]); o = np.asarray(at, float) - R @ (V(.002, -.092, -.026) * k * [(1 if s == 'R' else -1), 1, 1]); return lambda p: wax.fingers(((p - o.astype(np.float32)) @ R.astype(np.float32)) / k * V(1 if (np.linalg.det(R) > 0) == (s == 'R') else -1, 1, 1), spread=.5, curl=(62, 78, 52), long=1.12) * k
def make_hand(s):
    g = J['weapon'] if s == 'R' else J['pot']; d = hold(s, g, LAD if s == 'R' else V(1, 0, 0)); w = norm(J['hand' + s] - J['fore' + s]); a = J['hand' + s]; field = lambda p: smin(d(p), limb(p, a - w * .16, a - w * .045, .030, .026), .02); v, f = biggest(*sculpt(field, g - .2, g + .2, .0032)); p = Piece(v, f, 'hand' + s, ['hand' + s], None, 560, 1.15); return p
def rod(p, a, b, r): return limb(p, a, b, r, r)
def make_belt():
    a = lambda p: np.arctan2(p[:, 0] / .19, (p[:, 2] + .032) / .175)
    def d(p):
        an = a(p); c = np.stack([np.sin(an) * .198, 1.000 + .010 * np.sin(an * 2 + 1), np.cos(an) * .186 - .032], 1); q = p - c; o = np.stack([np.sin(an), 0 * an, np.cos(an)], 1); strap = np.maximum(np.abs((q * o).sum(1)) - .010, np.abs(q[:, 1]) - .031) - .004; buckle = smax(np.abs(box(p, (0.02, 1.0, .165), (.036, .044, .012), .008)) - .006, np.abs(p[:, 2] - .165) - .012, .002); return np.minimum(strap, buckle)
    v, f = biggest(*sculpt(d, (-.3, .9, -.3), (.3, 1.1, .3), .004)); q = v.astype(np.float32); m = np.zeros((len(v), 4)); m[:, 0] = (box(q, (.02, 1.0, .165), (.044, .052, .03)) < 0) * 1.; return Piece(v, f, 'belt', ['hips'], m, 330, .9)
FRAMES = [((-.262, .945, -.075), (.05, 0, .30), 5, .235), ((.045, .935, -.268), (.32, .03, .03), 6, .25)]       # middle of the bar, how it runs, candles, their length
def make_dips():
    """Dipping frames: a bar with a row of candles on their wicks."""
    out = []; rs = np.random.default_rng(3); bars = []
    for c, d, n, l in FRAMES:
        c, d = V(*c), V(*d); bars.append((c - d / 2, c + d / 2)); out_ = norm(V(c[0], 0, c[2] + .03))
        for i in range(n): t = (i + .5) / n; a = lerp(c - d * .46, c + d * .46, t); L = l * rs.uniform(.72, 1.12); r = rs.uniform(.0175, .0225); lean = out_ * .035 + V(rs.uniform(-.01, .01), 0, rs.uniform(-.01, .01)); out.append((a, a - UP * .05 + lean * .2, a - UP * (.05 + L) + lean, r))
    def wood(p):
        d = 9.
        for a, b in bars: d = np.minimum(d, rod(p, a, b, .0125)); m = (a + b) / 2; top = m + UP * .062 - norm(V(m[0], 0, m[2] + .03)) * .045; [d := np.minimum(d, rod(p, lerp(a, b, t), top, .006)) for t in (.12, .88)]
        return d
    def cand(p):
        d = 9.
        for a, b, c, r in out: k = b + (c - b) * .9; q = smin(limb(p, b, k, r * .55, r), ball(p, k, (r * 1.12, r * 1.5, r * 1.12)), .01) - .0022 * np.sin(p[:, 1] * 95 + a[0] * 50); d = np.minimum(d, np.minimum(q, rod(p, a + UP * .01, b, .0045)))
        return d
    v, f = sculpt(lambda p: np.minimum(wood(p), cand(p)), (-.42, .55, -.42), (.30, 1.05, .15), .0036); q = v.astype(np.float32); m = np.zeros((len(v), 4)); m[:, 0] = cand(q) < wood(q); return Piece(v, f, 'dips', ['hips'], m, 1150, .95)
def make_tools():
    """Tongs and a scraper on his left, behind the pot."""
    o = V(.225, .985, -.055); n = norm(V(.225, 0, -.02)); a = o + n * .022
    def d(p):
        x = rod(p, a, a - UP * .16 + n * .02, .009); x = np.minimum(x, rod(p, a - UP * .16 + n * .02, a - UP * .36 + n * .05 + V(0, 0, .035), .008)); x = np.minimum(x, rod(p, a - UP * .16 + n * .02, a - UP * .36 + n * .05 - V(0, 0, .030), .008)); x = np.minimum(x, np.abs(ball(p, a + UP * .012, (.012, .024, .024))) - .005)
        b = o + n * .022 - V(0, 0, .075); x = np.minimum(x, rod(p, b, b - UP * .16 + n * .03, .011)); return np.minimum(x, box(p, b - UP * .23 + n * .04, (.006, .070, .032), .004))
    v, f = sculpt(d, (.15, .55, -.25), (.42, 1.08, .06), .0036); return Piece(v, f, 'tools', ['hips'], None, 300, .9)
def make_feet():
    def d(p):
        x = 9.
        for s in 'LR': F = J['foot' + s]; x = np.minimum(x, smin(limb(p, F + UP * .10, F, .05, .046), limb(p, F + V(0, -.035, .0), F + V(0, -.048, .115), .048, .040), .03))
        return smax(x, .002 - p[:, 1], .004)
    v, f = sculpt(d, (-.2, -.01, -.1), (.2, .22, .2), .006); return Piece(v, f, 'feet', ['footL', 'footR', 'shinL', 'shinR'], None, 160, .5)

RIM = .108; LEVEL = .078
def pot_iron(p):
    q = p - POT; r = np.linalg.norm(q[:, [0, 2]], axis=1); y = q[:, 1]; an = np.arctan2(q[:, 0], q[:, 2]); s = np.stack([r, y], 1); R = lambda y: np.interp(y, [-.155, -.12, -.06, .0, .05, .085, .12], [.085, .128, .163, .172, .160, .146, .152])
    d = (np.abs(r - R(y) + .008) - .008) * .8; d = smax(smax(d, y - RIM, .006), -.145 - y, .01); d = np.minimum(d, smax(r - R(y), np.abs(y + .135) - .012, .01)); lip = np.linalg.norm(s - V(.152, RIM), axis=1) - .0125; d = smin(d, lip, .008); band = np.maximum(np.abs(r - R(y) - .002) - .006, np.abs(y - .035) - .014); d = np.minimum(d, band)
    k = np.round(an / (np.pi / 5)) * np.pi / 5; d = smin(d, np.linalg.norm(q - np.stack([np.sin(k) * .173, 0 * k + .035, np.cos(k) * .173], 1), axis=1) - .011, .004)
    for a in (.5, 2.6, 4.7): f = V(np.sin(a) * .105, -.13, np.cos(a) * .105); d = smin(d, limb(q, f, f * V(1.25, 1.52, 1.25), .024, .015), .012)
    for x in (-1, 1): d = smin(d, np.abs(ball(q, (x * .172, .085, 0), (.016, .030, .026))) - .008, .006)
    arch = [V(-.176, .092, 0), V(-.150, .235, 0), V(-.085, .325, 0), V(0, .360, 0), V(.085, .325, 0), V(.150, .235, 0), V(.176, .092, 0)]; d = np.minimum(d, path(q, arch, [.0105] * 7, .004)); return d + .0025 * (fbm(p, 26, 3, 2) - .5)
def make_pot():
    L = []; rs = np.random.default_rng(7)
    for a, l, r in ((.12, .21, .0135), (.40, .13, .0105), (.62, .08, .009), (1.45, .15, .012), (2.3, .22, .0135), (2.55, .12, .009), (3.6, .10, .010), (4.3, .17, .012), (5.35, .10, .010), (5.62, .23, .0145)):
        d = V(np.sin(a), 0, np.cos(a)); R = lambda y: np.interp(y, [-.155, -.12, -.06, .0, .05, .085, .12], [.085, .128, .163, .172, .160, .150, .152]) + .006; pts = [POT + d * .125 + UP * (LEVEL + .008), POT + d * .152 + UP * (RIM + .010), POT + d * .168 + UP * (RIM - .008)]; line = [(*x, r) for x in pts]
        for t in np.linspace(.15, 1, 6): y = RIM - .01 - l * t; line.append((*(POT + d * R(y) + UP * y), r * (lerp(.95, .60, t) if t < 1 else .85)))
        L.append(line)
    B = wax.Beads(*strands(L), .007); ring = lambda p: smin(B(p), np.linalg.norm(np.stack([np.linalg.norm((p - POT)[:, [0, 2]], axis=1) - .132, (p - POT)[:, 1] - LEVEL], 1), axis=1) - .013 - .011 * noise(p, 22, 2), .014)
    def top(p): q = p - POT; r = np.linalg.norm(q[:, [0, 2]], axis=1); d1, d2 = cells(q * V(1, 0, 1), 12, 4); return np.maximum(np.abs(q[:, 1] - LEVEL + .012 - .007 * smooth(.02, .16, d2 - d1)) - .010, r - .140) * .8
    f_ = lambda p: np.minimum(pot_iron(p), np.minimum(ring(p), top(p))); v, f = biggest(*sculpt(f_, POT - V(.23, .24, .23), POT + V(.23, .40, .23), .0036)); q = v.astype(np.float32); m = np.zeros((len(v), 4)); i = pot_iron(q); m[:, 0] = smooth(.004, 0, ring(q)) * (i > -.004); m[:, 1] = (top(q) < .004) * (i > .002); p = Piece(v, f, 'pot', ['pot'], m, 1650, 1.15); return p
def ladle_iron(p):
    g = J['weapon']; x = norm(np.cross(LAD, UP)); t = (p - g) @ LAD; d = path(p, [g - LAD * .36, g - LAD * .05, g + LAD * .50], [.0125, .0135, .0115], .004) - .0015 * np.sin(t * 160 + np.arctan2((p - g) @ x, (p - g) @ np.cross(x, LAD)) * 2) * smooth(.12, .16, np.abs(t - .05)); d = np.minimum(d, np.abs(np.linalg.norm(np.stack([(p - g + LAD * .385) @ LAD, (p - g) @ np.cross(x, LAD)], 1), axis=1) - .022) + np.abs((p - g) @ x) - .006)
    d = np.minimum(d, path(p, [g + LAD * .50, CUP - LAD * .085 + UP * .035, CUP - norm(V(LAD[0], 0, LAD[2])) * .080 + UP * .030], [.0125, .012, .011], .006)); q = p - CUP; r = np.linalg.norm(q[:, [0, 2]], axis=1); bowl = np.abs(ball(q, (0, .028, 0), (.090, .088, .090))) - .0065; bowl = smax(bowl, q[:, 1] - .028, .004); lip = np.linalg.norm(np.stack([r - .088, q[:, 1] - .028], 1), axis=1) - .009; return np.minimum(d, smin(bowl, lip, .005))
def make_ladle():
    a = norm(V(LAD[0], 0, LAD[2])); b = np.cross(UP, a); fr = CUP + b * .092 + UP * .030; bk = CUP + a * .082 - b * .03 + UP * .026; c = CUP
    B = wax.Beads(*strands([[(*(c + b * .05 + UP * .018), .018), (*fr, .017), (*(fr + b * .006 - UP * .045), .013), (*(fr + b * .004 - UP * .10), .008), (*(fr + b * .004 - UP * .125), .0075), (*(fr + b * .004 - UP * .142), .017)], [(*(c + a * .05 + UP * .016), .014), (*bk, .013), (*(bk - UP * .05), .010), (*(bk - UP * .07), .011)], [(*(c - a * .05 + UP * .016), .014), (*(c - a * .083 + b * .04 + UP * .024), .012), (*(c - a * .080 + b * .042 - UP * .05), .010)]]), .006)
    top = lambda p: ball(p, CUP + UP * .012, (.084, .012, .084)); v, f = biggest(*sculpt(lambda p: np.minimum(ladle_iron(p), smin(top(p), B(p), .008)), np.minimum(J['weapon'] - LAD * .43, CUP) - .16, np.maximum(J['weapon'] - LAD * .43, CUP) + .16, .0034)); q = v.astype(np.float32); m = np.zeros((len(v), 4)); i = ladle_iron(q); m[:, 0] = smooth(.004, 0, B(q)) * (i > -.004); m[:, 1] = (top(q) < .004) * (i > .002); m[:, 2] = smooth(.05, .0, np.linalg.norm(q - (fr + b * .004 - UP * .142), axis=1)); return Piece(v, f, 'ladle', ['weapon'], m, 760, 1.1)

MAKE = dict(head=make_head, wick=make_wick, skirt=make_skirt, cape=make_cape, sleeveL=lambda: make_sleeve('L'), sleeveR=lambda: make_sleeve('R'), torso=make_torso, apron=make_apron, handL=lambda: make_hand('L'), handR=lambda: make_hand('R'), belt=make_belt, dips=make_dips, tools=make_tools, feet=make_feet, pot=make_pot, ladle=make_ladle)
WEIGHTS = dict(head=w_head, skirt=w_robe, cape=w_cape, sleeveL=w_sleeve('L'), sleeveR=w_sleeve('R'), torso=w_robe, apron=lambda v: w_robe(np.c_[v[:, :2], np.full(len(v), .3)]))
def put(p): w, p.weights = p.weights, None; pickle.dump(p, open(f'{T}/{p.tag}.pkl', 'wb')); p.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = WEIGHTS.get(k); return p
def pieces():
    out = []
    for k in MAKE:
        p = get(k); p.tris, p.density = SHARE[k]
        if k in SHEETS: z = np.load(f'{T}/{k}_sheet.npz'); out += split(p, (z['v'], z['f']), SHEETS[k])
        else: out.append(p)
    return out
# Triangles, and how much more room a piece gets in the texture than its size asks for.
SHARE = dict(head=(2900, 1.25), wick=(40, 1), skirt=(1850, .95), cape=(1150, 1.05), sleeveL=(560, .95), sleeveR=(560, .95), torso=(420, .8), apron=(520, 1.0), handL=(340, 1.3), handR=(340, 1.3), belt=(180, .9), dips=(640, 1.05), tools=(190, .9), feet=(90, .4), pot=(1100, 1.3), ladle=(440, 1.15))

# ------------------------------------------------------------------------------------------------ paint
def tone(*stops):
    """tone(t, colour, t, colour, ...) -> f(x): colours between stops."""
    ts, cs = np.array(stops[::2], float), np.array(stops[1::2], float); return lambda x: np.stack([np.interp(x, ts, cs[:, k]) for k in range(3)], -1).astype(np.float32)
WAX = tone(0, (.060, .030, .012), .28, (.175, .105, .047), .55, (.330, .235, .125), .8, (.500, .400, .250), 1, (.68, .60, .44))
IRON = tone(0, (.008, .008, .009), .5, (.024, .023, .025), .8, (.060, .055, .052), 1, (.17, .165, .165))
WOOL = tone(0, (.0045, .0038, .0045), .35, (.017, .0135, .0135), .7, (.043, .036, .036), 1, (.105, .100, .105))
MOLTEN = tone(0, (.10, .022, .006), .4, (.55, .14, .025), .75, (.95, .42, .08), 1, (1.0, .74, .30))

def rim_of(k, last=True):
    """Distance to the open edge of a cloth: the hem of the cape, the mouth of a sleeve."""
    z = np.load(f'{T}/{k}_sheet.npz'); v, f = z['v'], z['f']; e = np.sort(np.concatenate([f[:, :2], f[:, 1:], f[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); b = np.unique(u[c == 1]); far = np.linalg.norm(v[b] - (V(0, 1.5, 0) if k == 'cape' else J['arm' + k[-1]]), axis=1); b = b[far > (.17 if k == 'cape' else .20)]; tree = cKDTree(v[b]); return lambda p: tree.query(p, workers=2)[0]
def trim(d, p, c, h, i, cv):
    """A border of pale tape, sewn on with two rows, and worn through."""
    on = smooth(.027, .024, d) * smooth(.18, .30, fbm(p, 24, 88) + .12); x = .5 + (fbm(p, 60, 7, 3) - .5) * .9 + cv * .5 - smooth(.55, .8, fbm(p, 13, 41)) * .5; t = tone(0, (.030, .022, .017), .5, (.120, .092, .066), 1, (.30, .25, .19))(x); row = smooth(.0035, .0015, np.abs(d - .021)) + smooth(.0035, .0015, np.abs(d - .006)); return lerp(c, t * (1 - .5 * row * (np.sin((p[:, 0] + p[:, 1] - p[:, 2]) * 500) > 0))[:, None], on[:, None]), h + on * .0035 - row * .0015 * on

def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal = np.zeros(n, np.float32); glow = np.zeros(n, np.float32); thin = np.zeros(n, np.float32); h = np.zeros(n, np.float32); cv, wide, broad = curve(M, 2.5), curve(M, 7), curve(M, 18); up = N[:, 1]
    # --- wax: thick places pale, thin edges honey, creases brown; soot near a flame
    def waxen(p, i, pale=.0, dirt=0.0):
        run = fbm(p, (55, 6, 55), 12, 3); big = fbm(p, 6, 30, 3); x = .43 + pale + (run - .5) * .42 + (big - .5) * .60 + wide[i] * .36 + cv[i] * .20 + broad[i] * .20 + (up[i] - .3) * .14 - smooth(.8, .25, ao[i]) * .50 - dirt; c = WAX(x); r = lerp(.27, .50, run) + sat(dirt) * .35; speck = smooth(.74, .80, noise(p, 95, 6)) * .5; c = lerp(c, c * V(.45, .33, .25), (speck * .6)[:, None]); return c, r, (run - .5) * .0016 + (fbm(p, 130, 3, 2) - .5) * .0005
    # --- wool: black-brown, crests worn to a cold grey, creases black
    def wool(p, i, grain, light=0.0):
        a, y = grain; slub = fbm(np.stack([a * 60, y * 7, 0 * a], 1), 1.0, 4, 3); slub2 = fbm(np.stack([a * 7, y * 70, 0 * a], 1), 1.0, 14, 3); patch = fbm(p, 5, 61, 3); x = .40 + light + (patch - .5) * .42 + (slub - .5) * .40 + (slub2 - .5) * .30 + wide[i] * .36 + broad[i] * .30 + cv[i] * .30 + (up[i] - .2) * .10 - smooth(.75, .2, ao[i]) * .45; c = WOOL(x); weave = np.sin(a * 190) * np.sin(y * 640); nap = smooth(.60, .74, fbm(p, 38, 40, 3)) * smooth(-.1, .5, wide[i]); c = lerp(c, V(.13, .125, .13), (nap * .45)[:, None]); return c, .90 - .14 * smooth(.6, 1, x), weave * .0007 + (slub + slub2 - 1) * .0042 + (fbm(p, 24, 8, 3) - .5) * .009
    def on_wool(i, w, p, c, r, hh, **k):
        wc, wr, wh = waxen(p, i, **k); w = w[:, None]; col[i] = lerp(c, wc, w); rough[i] = lerp(r, wr, w[:, 0]); h[i] = lerp(hh, wh, w[:, 0]); thin[i] = w[:, 0] * .42
    # --- the hood and what is under it
    i = is_('head'); p = P[i]; m = M.mask[i]; an = np.arctan2(p[:, 0], p[:, 2] + .06); c, r, hh = wool(p, i, (an * .16, p[:, 1]), .04); q_ = wax.turn(p, GAPE[0], pitch=GAPE[1]); c, hh = trim(np.where(m[:, 3] > .8, .1, np.abs(ball(q_, (0, 0, 0), GAPE[2]) - .004)), p, c, hh, i, cv[i]); film = smooth(.56, .64, fbm(p, (26, 5, 26), 71, 3) + .50 * smooth(1.80, 2.0, p[:, 1]) - .12) * .8 * (1 - m[:, 3]); w = np.maximum(m[:, 0], film * .75); fc = m[:, 2]; w = np.maximum(w, fc)
    on_wool(i, w, p, c, r, hh, pale=.10 * fc + .08 * smooth(1.7, 2.0, p[:, 1]))
    fr = wax.turn(p, FACE, pitch=LOOK) / BIG; s = mirrored(fr); sock = np.linalg.norm((s - V(.030, .000, .085)) / V(.027, .021, .05), axis=1); eye = smooth(1.25, .55, sock) * fc; under = smooth(.045, .0, np.abs(fr[:, 1] + .052)) * smooth(.05, .02, s[:, 0]) * fc * .0; flush = smooth(.40, .62, fbm(p, 30, 90)) * fc * (p[:, 1] > 1.47)
    c = col[i]; c = lerp(c, c * V(.80, .52, .42), (flush * .45)[:, None]); c = lerp(c, V(.007, .004, .003), sat(eye * .97 + m[:, 1])[:, None]); c = lerp(c, c * V(.35, .26, .22), (m[:, 3] * (1 - fc))[:, None]); soot = smooth(.115, .02, np.linalg.norm(p - TIP, axis=1) + (noise(p, 40, 3) - .5) * .05); c = lerp(c, V(.012, .009, .008), (soot * .85)[:, None]); tip = smooth(1.30, 1.02, p[:, 1]) * fc; c = lerp(c, c * V(.72, .55, .40), (tip * .7)[:, None]); col[i] = c; rough[i] = lerp(rough[i], .8, np.maximum(eye, soot)); thin[i] = thin[i] * (1 - eye) * (1 - soot); pool = smooth(.030, .018, np.linalg.norm(p - TIP - V(0, .0, .002), axis=1)); glow[i] = pool * .8
    # --- cape, sleeves, habit
    i = is_('cape'); p = P[i]; an = np.arctan2(p[:, 0], p[:, 2] + .01); c, r, hh = wool(p, i, (an * .30, p[:, 1]), .05); c, hh = trim(rim_of('cape')(p), p, c, hh, i, cv[i]); spill = smooth(.012, .0, cKDTree(p[M.mask[i, 0] > .5]).query(p)[0] + (noise(p, 60, 3) - .3) * .016) * .7; on_wool(i, np.maximum(M.mask[i, 0], spill * .8), p, c, r, hh, pale=.02)
    for t in 'LR':
        i = is_('sleeve' + t); p = P[i]; A, B, C = J['arm' + t], J['fore' + t], J['hand' + t]; b = norm(C - B); fore = (p - B) @ b; c, r, hh = wool(p, i, (p @ norm(np.cross(b, UP)), fore), .02); c, hh = trim(rim_of('sleeve' + t)(p), p, c, hh, i, cv[i]); cuff = smooth(.19, .235, fore + (noise(p, 24, 3) - .5) * .03) * .5; on_wool(i, cuff * .5, p, c, r, hh, dirt=.26)
    i = is_('skirt', 'torso'); p = P[i]; an = np.arctan2(p[:, 0], p[:, 2] + .03); c, r, hh = wool(p, i, (an * .30, p[:, 1])); low = smooth(.42, .05, p[:, 1] + (fbm(p, 7, 7) - .5) * .30); ash = low * smooth(.35, .75, fbm(p, (22, 9, 22), 17)); c = lerp(c, V(.085, .068, .052), (ash * .60)[:, None]); m = M.mask[i, 0] * .92 * lerp(1, .0, smooth(.13, .24, p[:, 1])); on_wool(i, m, p, c, r, hh, dirt=.08 + .16 * low)
    inn = i.copy(); inn[i] = (N[i] * np.stack([p[:, 0], 0 * an, p[:, 2] + .03], 1)).sum(1) < -.05; inn &= M.mask[:, 0] < .4; col[inn] *= .35
    # --- the apron: hide, scorched from the hem upwards, greasy with wax where his hands wipe it
    i = is_('apron'); p = P[i]; u, v = M.mask[i, 0], M.mask[i, 1]; g = fbm(p, (12, 8, 12), 3, 4); crack = cells(p, 58, 5); vein = smooth(.10, .02, crack[1] - crack[0]); big = cells(p, 16, 6); fold = smooth(.07, .01, big[1] - big[0]); x = .45 + (g - .5) * .9 + wide[i] * .30 + cv[i] * .25 + broad[i] * .2 - smooth(.75, .25, ao[i]) * .4; c = tone(0, (.020, .009, .0045), .4, (.105, .046, .019), .7, (.215, .105, .046), 1, (.36, .21, .11))(x); burn = smooth(.55, .85, v + (fbm(p, 9, 9) - .5) * .50); burn = np.maximum(burn, smooth(.09, .045, np.linalg.norm((np.stack([u, v], 1) - [.70, .80]) * [.4, 1], axis=1))); burn = np.maximum(burn, smooth(.07, .03, np.linalg.norm((np.stack([u, v], 1) - [.30, .66]) * [.4, 1], axis=1))); c = lerp(c, V(.010, .008, .0075), (burn * .85)[:, None]); ed = np.minimum(np.minimum(u, 1 - u) * .4, 1 - v); seam = smooth(.004, .002, np.abs(ed - .018)); thread = seam * (np.sin(p[:, 1] * 420 + p[:, 0] * 420) > -.2); c = lerp(c, V(.17, .12, .07), (thread * .8)[:, None]); worn = smooth(.012, .002, ed) * smooth(.3, .6, g); c = lerp(c, V(.20, .13, .08), (worn * .6)[:, None]); drops = smooth(.70, .73, fbm(p, (60, 14, 60), 77, 3)); hh = -vein * .0008 - fold * .0016 * smooth(.4, .6, g) + (g - .5) * .004 - seam * .0014 + thread * .0016; on_wool(i, drops * .9, p, c, lerp(lerp(.42, .62, g), .93, burn), hh, dirt=.12)
    # --- hands: large, white, careful, burnt at the finger tips
    i = is_('handL', 'handR'); p = P[i]; x = .55 + wide[i] * .55 + cv[i] * .40 + (fbm(p, 24, 3) - .5) * .4 - smooth(.7, .3, ao[i]) * .35; c = tone(0, (.10, .035, .022), .45, (.36, .22, .15), .75, (.62, .50, .38), 1, (.80, .72, .60))(x); col[i] = c; rough[i] = .46; thin[i] = .35; h[i] = (fbm(p, 90, 3, 3) - .5) * .0014
    # --- leather belt, rope work
    i = is_('belt'); p = P[i]; x = .42 + (fbm(p, 14, 3) - .5) * .7 + wide[i] * .4 + cv[i] * .3; c = tone(0, (.012, .007, .005), .5, (.055, .028, .014), 1, (.22, .13, .07))(x); b = M.mask[i, 0]; c = lerp(c, IRON(x + .25), b[:, None]); col[i] = c; rough[i] = lerp(.55, .38, b); metal[i] = b * .85; h[i] = -smooth(.10, .03, np.subtract(*cells(p, 50, 5)[::-1])) * .0008
    # --- iron
    def iron(i, p, bright=0.0):
        g = fbm(p, 32, 3, 3); x = .40 + bright + (g - .5) * .6 + cv[i] * .55 + wide[i] * .30 - smooth(.7, .3, ao[i]) * .2; rust = smooth(.58, .75, fbm(p, 17, 21, 4)) * smooth(.3, -.4, wide[i]); c = lerp(IRON(x), V(.055, .019, .008), (rust * .7)[:, None]); col[i] = c; rough[i] = lerp(.60, .33, smooth(.6, 1, x)) + rust * .3; metal[i] = .85 * (1 - rust * .8); h[i] = (fbm(p, 60, 9, 3) - .5) * .0022 - smooth(.62, .75, noise(p, 70, 4)) * .0010
    i = is_('tools'); iron(i, P[i], .10); i = is_('feet'); col[i] = V(.02, .016, .014); i = is_('wick'); col[i] = V(.010, .008, .007); glow[i] = smooth(TIP[1] + .004, TIP[1] + .022, P[i][:, 1])
    # --- candles on their bars
    i = is_('dips'); p = P[i]; w = smooth(.4, .6, M.mask[i, 0]); wc, wr, wh = waxen(p, i, pale=.10); wood = tone(0, (.02, .011, .006), .5, (.075, .042, .022), 1, (.17, .105, .06))(.5 + (fbm(p, (20, 120, 20), 4, 3) - .5) * 1.0 + wide[i] * .4); col[i] = lerp(wood, wc, w[:, None]); rough[i] = lerp(.85, wr, w); h[i] = wh * w; thin[i] = w * .75
    # --- the pot: a crust of cold wax over iron, a skin that cracks over what is still running
    i = is_('pot'); p = P[i]; iron(i, p, -.02); q = p - POT; m = M.mask[i]; wc, wr, wh = waxen(p, i, pale=-.10, dirt=.14); lip = m[:, 0] * (1 - m[:, 1]); a = np.arctan2(q[:, 0], q[:, 2]); hot = np.zeros(len(p), np.float32)
    for a0, l in ((.12, .20), (2.3, .19), (5.62, .21)): da = np.abs(np.angle(np.exp(1j * (a - a0)))); hot = np.maximum(hot, smooth(.075, .02, da + (noise(p, 60, 4) - .5) * .05) * smooth(RIM - l, RIM - l + .12, q[:, 1]))
    hot *= lip * smooth(-.3, .2, cv[i] + wide[i] + .2); c = lerp(col[i], wc, lip[:, None]); rough[i] = lerp(rough[i], wr, lip); metal[i] *= 1 - lip; h[i] = lerp(h[i], wh, lip)
    d1, d2 = cells(q * V(1, 0, 1) + (fbm(p, 40, 8)[:, None] - .5) * .02, 12, 4); f1, f2 = cells(q * V(1, 0, 1), 40, 9); r = np.linalg.norm(q[:, [0, 2]], axis=1); gap = d2 - d1; open_ = smooth(.100, .020, np.linalg.norm(q - V(.012, LEVEL, .030), axis=1) + (fbm(p, 22, 5) - .5) * .09); heat = np.maximum.reduce([.72 * smooth(.20, .04, gap + (noise(p, 30, 11) - .5) * .16), .55 * smooth(.10, .0, f2 - f1) * smooth(.55, .25, gap), open_ * lerp(.55, 1.15, fbm(p, 26, 7))]); heat = np.maximum(heat, smooth(.120, .134, r) * .55 * noise(p, 26, 5)); s_ = smooth(.4, .6, m[:, 1]); crust = tone(0, (.030, .012, .006), .5, (.085, .038, .016), 1, (.19, .10, .045))(.35 + (fbm(p, 34, 2) - .5) * .9 + gap * .4); surf = lerp(crust, MOLTEN(heat), smooth(.15, .6, heat)[:, None])
    c = lerp(c, surf, s_[:, None]); c = lerp(c, MOLTEN(hot * .9), smooth(.1, .6, hot)[:, None]); col[i] = c; rough[i] = lerp(rough[i], lerp(.55, .18, heat), s_); metal[i] *= 1 - s_; glow[i] = np.maximum(s_ * (.70 * heat ** 2.2 + .10 * smooth(.05, .3, heat)), hot ** 1.6 * .50); h[i] = lerp(h[i], (1 - heat) * .004 + (fbm(p, 60, 3) - .5) * .002, s_); thin[i] = lip * .6
    # --- the ladle
    i = is_('ladle'); p = P[i]; iron(i, p, .20); m = M.mask[i]; lip = m[:, 0] * (1 - m[:, 1]); wc, wr, wh = waxen(p, i, pale=.0); c = lerp(col[i], wc, lip[:, None]); s_ = smooth(.4, .6, m[:, 1]); heat = sat(.55 + (fbm(p, 40, 3) - .5) * 1.2 + smooth(.03, .09, np.linalg.norm(p - CUP, axis=1)) * -.35); c = lerp(c, MOLTEN(heat), s_[:, None]); run = lip * m[:, 2]; c = lerp(c, MOLTEN(.4 + run * .6), smooth(.1, .7, run)[:, None]); col[i] = c; rough[i] = lerp(lerp(rough[i], wr, lip), .2, np.maximum(s_, run)); metal[i] *= (1 - lip) * (1 - s_); glow[i] = np.maximum(s_ * heat ** 1.8 * .75, run ** 1.5 * .70); thin[i] = lip * .6
    crease = smooth(-.55, .0, wide) * smooth(-.8, -.05, cv); col *= lerp(.45, 1, np.maximum(crease, glow))[:, None]
    return dict(colour=col, rough=np.clip(rough, .10, 1), metal=metal, glow=np.clip(glow, 0, 1), thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.72, 1, smooth(-.6, .1, broad)), 0, 1))

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; S = int(os.environ.get('SIZE', 1024))
    if what in ('all', 'sculpt'):
        for k in (sys.argv[2].split(',') if len(sys.argv) > 2 else MAKE): t = time.time(); p = MAKE[k](); put(p); print(k, len(p.f), p.v.min(0).round(2), p.v.max(0).round(2), f'{time.time() - t:.0f} s', flush=True)
    if what == 'film':          # python3 chandler.py film: the finished body in its clips
        import pose; L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); from PIL import Image; im = np.flipud(np.asarray(Image.open(f'{T}/color.png'))[..., :3] / 255.) ** 2.2; k = (L.uv * M.size).astype(int).clip(0, M.size - 1); c = im[k[:, 1], k[:, 0]]; pose.film(OLD, L.v, L.f, jj, ww, pose.CHANDLER, f'{T}/film.png', c * 1.6 + .01, (300, 380), 8, yaw=float(sys.argv[2]) if len(sys.argv) > 2 else 25, tilt=48)
    if what == 'grey':
        import pose; P = [get(k) for k in MAKE if os.path.exists(f'{T}/{k}.pkl')]; v, f, c, n = [], [], [], 0; COL = dict(head=(.5, .47, .42), handL=(.6, .55, .5), handR=(.6, .55, .5), pot=(.25, .2, .18), ladle=(.4, .4, .42), apron=(.35, .22, .14), dips=(.6, .52, .4))
        for p in P: a, b = fewer(p.v, p.f, p.tris * 8); v.append(a); f.append(b + n); n += len(a); c.append(np.tile(COL.get(p.tag, (.13, .12, .13)), (len(a), 1)))
        v, f, c = map(np.concatenate, (v, f, c)); h = np.zeros((len(v), 2), int); pose.film(OLD, v, f, h, h, [(None, 0, a) for a in (20, 110, 200, 290)], f'{T}/grey.png', c, (460, 620), 12, tilt=52 if len(sys.argv) < 3 else float(sys.argv[2]), tall=1.62)
    if what in ('all', 'bake'): P = pieces(); L = charts.low(P, S, tight=os.environ.get('TIGHT', '0') == '1'); M = bake(L, P, S); pickle.dump((L, M, [p.tag for p in P], weights(L, P, OLD)), open(f'{T}/bake.pkl', 'wb')); print([(p.tag, int((L.piece[L.f[:, 0]] == k).sum())) for k, p in enumerate(P)])
    if what in ('all', 'bake', 'paint'):
        L, M, tags, (jj, ww) = pickle.load(open(f'{T}/bake.pkl', 'rb')); C = paint(M, tags); ship(NAME, L, jj, ww, M, C, OLD)
        if os.environ.get('LOOK', '1') == '1': look(NAME, L, f'{T}/look.png', w=620, h=860, views=(20, 135, 250), tall=1.95, zoom=1.12, spp=14)
