"""The Bidder: undertaker's black under two capes with bone-white braid, violet lining, a battered hat with crape that falls to the knees, a wreath, and a wound staff with a lamp on its hook.

    python3 tools/art/hi/bidder.py make [part ...] | clay [part ...] | bake | paint | file | look        (tailor.py; as mourner.py)
"""
from faces import PALE, WEATHERED, alive, living
from tailor import *
PN = dict(tailL=158, tailR=202, sideL=102, sideR=258)
H = Hero('bidder', 1.08, dx=-.012, hx=-.006, panels=PN, y2=.56); J = H.J

# ------------------------------------------------------------------------------------------------ cloth
@H.part
def coat():
    """Two tails to the calf and a side each: she walks out of the front of it."""
    out = []; lay = [M.hoop_mesh(), H.body()]; m, n = 34, 42
    for k, (name, deg) in enumerate([('sideL', 100), ('sideR', 260), ('tailL', 155), ('tailR', 205)]):
        tail = 'tail' in name; s = 1 if name[-1] == 'L' else -1; a = np.linspace(-1, 1, n); t = np.linspace(0, 1, m); half = 33 if tail else 38; hem = .17 if tail else .40; ph = k * 1.9; folds = 1.6 if tail else 1.9; over = .016 * (k // 2); G = np.zeros((m, n, 3))
        warp = a + .11 * np.sin(a * 4.1 + k * 2.1)
        for i in range(m):
            # the front edge of the side is cut away in a curve
            lead = -a * s if not tail else 0 * a; cut = .24 * smooth(.1, 1, lead) ** 1.4 * (not tail); y = lerp(.975, hem + cut, t[i]); amp = lerp(.005, .046, smooth(.05, .8, t[i])); r = np.interp(y, [.05, .30, .55, .80, .95, 1.0], [.43, .355, .285, .215, .178, .168]) + .012 + over + amp
            th = np.radians(deg + a * half * lerp(.95, 1.0, t[i])); r = r + amp * np.sin(warp * np.pi * folds + ph) + .3 * amp * np.sin(warp * np.pi * folds * 2.3 + ph * 2) + .03 * smooth(.5, 1, t[i]); G[i] = np.stack([np.sin(th) * r, y, np.cos(th) * r * .87], 1)
        pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, lay, frames=32, bend=6, stiffness=7, mass=.45, gap=.006); lay.append(thicken(G))
        keep = lambda u, v, P, k=k: 1 - v - .006 - .030 * smooth(.62, .80, fbm(np.stack([u * 9 + k * 7, 0 * u, 0 * u], 1), 1.0, 3 + k, 2))
        out += cloth('coat', G, by=.012, keep=keep, tris=620 if tail else 560, inner=170, weights=('panel', name), density=.95, lining=.5, soften=6, ripple=lambda u, v, P: (fbm(P, (9, 5, 9), 60, 3) - .5) * .010)
    H.keep('coat', lay[2:]); return out
@H.part
def cape():
    keep = lambda u, v, P: (1 - v) - .004 - .035 * smooth(.66, .80, fbm(np.stack([np.cos(u * 6.283) * 6, np.sin(u * 6.283) * 6, 0 * u], 1), 1.3, 23, 2))
    q, G = H.cape('cape', lambda back, side: .42 + .16 * back ** 1.4 + .05 * side, gap=25, lay=[H.body()] + H.lay('coat'), tris=2400, inner=400, keep=keep, seed=62, folds=1.2, lining=.45, bend=12); H.keep('cape', G); return list(q)
@H.part
def cape2():
    """The upper cape, a hand shorter all round."""
    G = H.lay('cape')[:20]; m, n = G.shape[:2]; t = np.linspace(0, 1, m)[:, None, None]; nn = vnormals(G.reshape(-1, 3), tri(quads(m, n))).reshape(m, n, 3); nn = nn * np.sign((nn * (G * [1, 0, 1] + [0, .25, 0])).sum()); nn = norm(ndi.gaussian_filter(nn, (3, 5, 0))); calm = ndi.gaussian_filter(G, (0, 3.5, 0), mode='nearest')
    G = np.where(t > 0, lerp(G, calm, .55 * t), G) + nn * (.016 + .026 * t ** 1.5) + [0, .004, 0]; w = np.linspace(-1, 1, n)[None, :]; G = G + nn * (.012 * np.sin(w * 21 + 1) * t[..., 0] ** 2)[..., None]      # laid over the first, so it can never go through it
    return list(cloth('cape2', G, by=.012, tris=1050, inner=130, weights=('mantle',), gores=3, density=1.15, lining=.25, soften=0, outward=lambda v: v * [1, 0, 1] + [0, .25, 0], ripple=lambda u, v, P: (fbm(P, (8, 6, 8), 71, 3) - .5) * .008))
@H.part
def collar():
    """Turned up to the ears, and a stock of white linen wound under the chin with two bands."""
    a = np.radians(np.linspace(-146, 146, 60)); R_ = [(1.500, .150), (1.540, .148), (1.575, .151), (1.605, .160), (1.632, .175), (1.648, .190)]; G = np.array([[(math.sin(t) * r * (1.03), y + .020 * math.cos(t * 1) * -1 * (y > 1.6) - .06 * smooth(1.9, 2.55, abs(t)) * (y > 1.53), -math.cos(t) * r * .93 - .010) for t in a] for y, r in R_]); out = list(cloth('collar', G, by=.013, step=.005, tris=420, inner=260, weights=('cowl',), density=1.05, lining=.7, soften=1, outward=lambda v: v * [1, 0, 1], ripple=lambda u, v, P: (fbm(P, 12, 9, 2) - .5) * .010))
    def stock(p):
        a = polar(p, .0); d = np.full(len(p), 9., np.float32)
        for k, (y, r, h) in enumerate(((1.505, .118, .030), (1.548, .104, .030), (1.585, .092, .022))):
            c = np.stack([np.sin(a) * r, y + .018 * np.sin(a + k) - .022 * np.maximum(np.cos(a), 0) ** 2, np.cos(a) * r * .95 + .006], 1); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = p - c; x, z = (q * o).sum(1), q[:, 1]; phi = np.arctan2(z, x); d = np.minimum(d, (np.hypot(x / .030, z / h) - 1) * .028 - .006 * np.sin(phi * 3 + a * 3 + k * 2) - .003 * np.sin(phi * 7 - a * 4))
        d = smin(d, ball(p, (0, 1.500, .150), (.034, .026, .026)) - .004 * np.sin(p[:, 0] * 220), .006); return d * .7
    v, f = biggest(*sculpt(stock, (-.18, 1.44, -.16), (.18, 1.64, .20), .0036)); q = Piece(v, f, 'linen', None, None, 420, .9); q.weights = ('cowl',); out.append(q)
    for s, L, w in ((1, .30, .040), (-1, .26, .036)):
        t, x = np.linspace(0, 1, 26), np.linspace(-1, 1, 9); G = np.array([[(s * (.012 + .040 * q) + e * w * (.55 + .6 * q), 1.492 - L * q, .158 + .040 * smooth(0, .5, q) + .008 * math.cos(e * 5 + q * 5) - .006 * e * e) for e in x] for q in t]); out += cloth('linen', G, by=.007, step=.005, tris=110, inner=24, weights=('trunk',), soften=0, outward=lambda v: np.broadcast_to([0, 0, 1.], v.shape))
    return out
@H.part
def trunk():
    def f(p): return (np.maximum(M.torso_c(p) + .004 * np.sin(p[:, 1] * 60 + 2 * np.sin(polar(p) * 2)) * smooth(1.2, 1.0, p[:, 1]), p[:, 1] - 1.50)) * .8
    v, m = sculpt(f, (-.24, .84, -.19), (.24, 1.54, .19), .0045); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.006, -.006, np.abs(v[:, 0]) - np.interp(v[:, 1], [.9, 1.05, 1.3, 1.5], [.055, .045, .085, .06])) * (v[:, 2] > 0); a = Piece(v, m, 'vest', None, K, 520, .75); a.weights = ('trunk',); out = [a]
    # a violet sash from the left shoulder to the right hip, tied there
    L = np.array([(.165, 1.500, .040), (.100, 1.42, .148), (.02, 1.29, .166), (-.07, 1.155, .150), (-.135, 1.05, .102), (-.172, .985, .02), (-.150, .985, -.075)]); t = np.linspace(0, 6, 90); C = np.stack([ndi.map_coordinates(L[:, k], [t], order=3, mode='nearest') for k in range(3)], 1); T = norm(np.gradient(C, axis=0)); o = norm(C * [1, 0, 1]); sd = norm(np.cross(T, o)); x = np.linspace(-1, 1, 9); w_ = (.052 * smooth(-.6, 1.6, t))[:, None]; G = np.array([C + sd * e * w_ + o * (.012 + .006 * math.cos(e * 6)) for e in x])
    q = cloth('sash', G, by=.010, step=.0048, tris=260, inner=20, weights=('trunk',), soften=0, density=.95, outward=lambda v: v * [1, 0, 1]); out += list(q)
    def b(p):
        a = polar(p); r = np.sqrt((p[:, 0] / .174) ** 2 + (p[:, 2] / .148) ** 2) - 1; d = box(np.stack([r * .16, p[:, 1] - .975, 0 * a], 1), (.02, 0, 0), (.010, .024, 1), .005)
        q = p - V(0, .975, .172); e = smax(np.maximum(np.maximum(np.abs(q[:, 0]) - .034, np.abs(q[:, 1]) - .032), np.abs(q[:, 2]) - .006), -np.maximum(np.abs(q[:, 0]) - .020, np.abs(q[:, 1]) - .019), .003); return np.minimum(d, e) * .8
    v, m = sculpt(b, (-.24, .90, -.22), (.24, 1.04, .22), .0036); out.append(Piece(v, m, 'belt', ['hips'], None, 300, .8))
    def mail(p): y = p[:, 1]; q = np.sqrt(p[:, 0] ** 2 + (p[:, 2] / .80) ** 2) - np.interp(y, [.72, .95], [.160, .150]); return smax(np.abs(q) * .85 - .006, np.maximum(y - .97, .74 + .01 * np.sin(polar(p) * 9) - y), .004)
    v, m = sculpt(mail, (-.2, .70, -.17), (.2, 1.0, .17), .005); q = Piece(v, m, 'under', None, None, 200, .4); q.weights = ('mail',); out.append(q); return out

# ------------------------------------------------------------------------------------------------ limbs
@H.part
def limbs():
    EL, WR, SH = M.EL, M.WR, M.SH; d2 = norm(WR - EL); d1 = norm(EL - SH); L = M.limbs(); out = []
    for i in (0, 6, 8): p = L[i]; p.tag = {0: 'sleeve', 6: 'trousers', 8: 'boot'}[i]; p.tris = {0: 330, 6: 330, 8: 480}[i]; p.v[:, 0] += H.hx if i else 0; p.density = {0: .7, 6: .6, 8: .8}[i]; out += H.both(p)
    def fore(p):
        q = p - EL; t = q @ d2; r = q - t[:, None] * d2; u = norm(np.cross(d2, V(0, 0, 1))); h = np.arctan2(r @ np.cross(d2, u), r @ u); r = np.linalg.norm(r, axis=1); R = np.interp(t, [-.04, .06, .15, .27], [.070, .066, .058, .056]); d = np.maximum(np.maximum(r - R - .005 * np.sin(t * 90 + 1.5 * np.sin(h * 2)) * smooth(.14, .0, t), -t - .04), t - .25)
        Rc = np.interp(t, [.135, .20, .275], [.066, .078, .088]); cuff = smax(np.abs(r - Rc) - .006, np.maximum(.135 - t, t - .270 + .02 * (np.abs(h) > 2.9)), .005); return np.minimum(d, cuff) * .8
    v, m = biggest(*sculpt(fore, (.32, .95, -.12), (.62, 1.36, .15), .0036)); K = np.zeros((len(v), 4), np.float32); K[:, 3] = (v - EL) @ d2; out += H.both(Piece(v, m, 'fore', ['foreL'], K, 430, .9))
    out += H.both(H.fist('glove', 520)); return out

# ------------------------------------------------------------------------------------------------ head
hat_c = V(0, 0, .004)
FACE, OWN = living((0, 1.668, .046), .112, 900, nose=1.30, wide=.92, jaw=.90, old=.8, smile=-.30, lids=.46, cheeks=.35, eye=.80)
@H.part
def head():
    f = FACE(); out = [f]
    def hair(p):
        a = M.sym(p); d = smin(ball(p, (0, 1.672, -.004), (.098, .108, .106)), limb(p, (0, 1.64, -.070), (0, 1.555, -.092), .062, .034), .04); d = smin(d, limb(a, (.080, 1.668, .030), (.070, 1.592, .052), .022, .012), .012); d = smax(d, p[:, 2] - .040 + .55 * np.maximum(p[:, 1] - 1.665, 0) - 1.0 * np.maximum(1.64 - p[:, 1], 0) * (np.abs(p[:, 0]) > .05), .012); return (d + .005 * np.sin(np.arctan2(p[:, 0], -p[:, 2]) * 26 + p[:, 1] * 30) + .003 * np.sin(np.arctan2(p[:, 0], -p[:, 2]) * 57)) * .8
    v, m = biggest(*sculpt(hair, (-.14, 1.48, -.16), (.14, 1.80, .10), .0034)); out.append(Piece(v, m, 'hair', ['head'], None, 480, .8)); return out
@H.part
def hat():
    """Tall, and older than its owner: dented, the brim gone soft at the sides."""
    lean = lambda p: np.stack([p[:, 0] + .10 * (p[:, 1] - 1.74), p[:, 1], p[:, 2] + .05 * (p[:, 1] - 1.74)], 1)
    def f(p):
        q = lean(p) - hat_c; th = polar(q); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; yb = 1.746 + .034 * smooth(.12, .22, r) * np.abs(np.sin(th)) ** 2 - .026 * smooth(.12, .22, r) * np.cos(th) ** 2 + .006 * np.sin(th * 3 + 1) * smooth(.14, .22, r)
        brim = smax(np.abs(y - yb) - .0065, np.maximum(r - .222 - .004 * np.sin(th * 5), .10 - r), .004); roll = np.hypot(r - .219 - .004 * np.sin(th * 5), y - yb - .003) - .0105
        R = np.interp(y, [1.74, 1.80, 1.90, 2.00, 2.06, 2.09], [.126, .123, .124, .134, .146, .150]) - .012 * np.exp(-((th - 2.3) / .5) ** 2 - ((y - 1.97) / .05) ** 2) - .009 * np.exp(-((th + .9) / .4) ** 2 - ((y - 2.03) / .04) ** 2); top = 2.088 - .016 * np.exp(-((q[:, 0] - .03) ** 2 + q[:, 2] ** 2) / .07 ** 2) + .012 * q[:, 0] / .12
        crown = smax(r - R, np.maximum(y - top, 1.735 - y), .008); edge = np.hypot(r - R - .001, y - top + .003) - .0065; return np.minimum(np.minimum(smin(brim, crown, .010), roll), edge) * .75
    v, m = biggest(*sculpt(f, (-.26, 1.69, -.25), (.25, 2.12, .26), .0038)); q = lean(v.astype(np.float32)) - hat_c; r = np.hypot(q[:, 0], q[:, 2]); K = np.zeros((len(v), 4), np.float32); K[:, 3] = smooth(.207, .212, r) * (q[:, 1] < 1.80); K[:, 1] = smooth(2.06, 2.09, q[:, 1]); out = [Piece(v, m, 'hat', ['head'], K, 1150, 1.05)]
    def band(p):
        q = lean(p) - hat_c; th = polar(q); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; b = np.exp(-((np.abs(th) - np.pi) / .7) ** 2); hgt = .052 - .010 * b; yc = 1.812 + .006 * np.sin(th * 2); w = (y - yc) / hgt; fold = .0075 * np.sin(w * 7.5 + 1.2 * np.sin(th * 3) + .8 * np.sin(th * 7)) + .003 * np.sin(w * 17 - th * 5); d = smax(np.abs(r - .131) - .008 - fold, np.abs(w) * hgt - hgt, .006); d = smin(d, smax(r - .16, 1.80 - y, .01) * 0 + 9, .01); knot = np.minimum(ball(q, (.052, 1.812, -.150), (.056, .040, .026)), ball(q, (-.050, 1.806, -.150), (.052, .036, .025))); a_ = np.arctan2(q[:, 1] - 1.81, q[:, 0]); knot = knot - .0065 * np.sin(a_ * 9 + np.hypot(q[:, 0], q[:, 1] - 1.81) * 40); d = smin(d, knot, .008); return smin(d, ball(q, (0, 1.810, -.168), (.022, .026, .020)), .004) * .7
    v, m = biggest(*sculpt(band, (-.20, 1.72, -.22), (.20, 1.90, .18), .0034)); out.append(Piece(v, m, 'crape', ['head'], None, 760, 1.0)); return out
@H.part
def ribbons():
    """What falls behind, long and torn at the end: linen and violet."""
    out = []
    for s, w, ln, tag in ((1, .070, .98, 'crape'), (-1, .062, .80, 'violet')):
        t, x = np.linspace(0, 1, 60), np.linspace(-1, 1, 13); G = np.zeros((60, 13, 3))
        for i, a in enumerate(t):
            y = 1.795 - ln * a; ww = w * (.42 + .58 * smooth(0, .12, a)) * (1 + .25 * a); back = np.interp(y, [.8, 1.0, 1.2, 1.35, 1.5, 1.65, 1.8], [-.440, -.405, -.360, -.310, -.262, -.205, -.168]); G[i] = np.stack([s * (.026 + .050 * a) + x * ww + .014 * math.sin(a * 7 + s), np.full(13, y), back - .010 * np.cos(x * 3.3 + a * 4) * (1 + a) - .008 * np.sin(x * 7 + a * 9 + s) + .020 * math.sin(a * 9 + s)], 1)
        keep = lambda u, v, P, s=s: (1 - v) - .075 * np.abs(u * 2 - 1) * (s > 0) - .05 * (1 - np.abs(u * 2 - 1)) * (s < 0) - .035 * fbm(np.stack([u * 7, 0 * u, 0 * u], 1), 1.3, 5, 2) - .002
        out += cloth(tag, G, by=.0075, step=.0042, keep=keep, tris=420, inner=170, weights=('row', ('head', 'rib1', 'rib2'), (1.42, 1.64, 1.78)), density=1.0, lining=.8, soften=2, outward=lambda v: np.broadcast_to([0, .1, -1.], v.shape), ripple=lambda u, v, P: (fbm(P, (18, 8, 18), 60, 3) - .5) * .008)
    return out

# ------------------------------------------------------------------------------------------------ what is carried
@H.part
def wreath():
    c = V(.232, .800, .010); e1, e2 = norm(V(-.30, 1, 0)), V(0, 0, 1.); nrm = norm(np.cross(e1, e2)); nrm = nrm if nrm[0] > 0 else -nrm; R = .118; rs = np.random.default_rng(4); lv = []
    for k in range(46):
        a = k / 46 * 2 * np.pi; o = e1 * math.cos(a) + e2 * math.sin(a); t = -e1 * math.sin(a) + e2 * math.cos(a); side = (-1, .2, 1)[k % 3]; d = norm(t * .95 + o * side * .75 + nrm * (.42 if k % 3 == 1 else .16) + rs.normal(0, .1, 3)); b = c + o * (R + .012 * side); n = norm(nrm + o * side * .5 - d * (nrm @ d)); lv.append((b, d, n, .060 + .016 * rs.random()))
    def f(p):
        q = p - c; u = q @ e1; w = q @ e2; r = np.hypot(u, w); d = np.hypot(r - R, q @ nrm) - .017 - .003 * np.sin(np.arctan2(w, u) * 30)
        for b, a, n, L in lv:
            q = p - b.astype(np.float32); near = np.linalg.norm(q, axis=1) < .11
            if not near.any(): continue
            q = q[near]; t = q @ a.astype(np.float32); z = q @ n.astype(np.float32); x = q @ np.cross(a, n).astype(np.float32); g = np.clip(t / L, 0, 1); wide = .0165 * np.maximum(np.sin(np.pi * g ** .8), 0) ** .8 + .0005; z = z - .010 * g + 1.6 * np.abs(x) ** 1.35 * -1 + 0 * x; e = np.maximum((np.abs(x) - wide) * .8, np.maximum(np.abs(z) - .0032, np.maximum(-t, t - L))); d[near] = np.minimum(d[near], e)
        return d * .85
    v, m = biggest(*sculpt(f, c - V(.09, .21, .21), c + V(.11, .21, .21), .0028)); K = np.zeros((len(v), 4), np.float32); near = np.full(len(v), 9.); lead = np.zeros(len(v)); num = np.zeros(len(v))
    for i, (b, a, n, L) in enumerate(lv):
        q = v - b; t = np.clip(q @ a / L, 0, 1); x = q @ np.cross(a, n); dd = np.linalg.norm(q - a * (t * L)[:, None], axis=1); on = dd < near; near[on] = dd[on]; lead[on] = np.abs(x[on]); num[on] = i
    K[:, 0] = smooth(.0025, .0008, lead); K[:, 1] = (num * .37) % 1; out = [Piece(v, m, 'leaf', ['hips'], K, 950, 1.0)]
    for k, (dy, dz, w) in enumerate(((-.21, .060, .030), (-.25, -.030, .028))):
        t, x = np.linspace(0, 1, 26), np.linspace(-1, 1, 9); G = np.array([[(c[0] + .036 + .035 * a + .006 * math.sin(e * 4 + a * 6), c[1] - .105 + dy * a, dz * a + .01 + e * w * (.7 + .5 * a) + .010 * math.sin(a * 6 + k)) for e in x] for a in t]); keep = lambda u, v, P: 1 - v - .10 * np.abs(u * 2 - 1) - .002; out += cloth('linen', G, by=.007, step=.0045, keep=keep, tris=120, inner=40, bones=['hips'], soften=1, outward=lambda v: np.broadcast_to([1., 0, 0], v.shape))
    v, m = sculpt(lambda p: (np.minimum(ball(p, c + V(.030, -.104, .030), (.020, .024, .032)), np.minimum(ball(p, c + V(.030, -.104, -.030), (.020, .024, .032)), ball(p, c + V(.040, -.106, 0), (.016, .018, .014)))) - .003 * np.sin(p[:, 2] * 200)) * .8, c - V(.02, .15, .08), c + V(.08, -.06, .08), .003); out.append(Piece(v, m, 'linen', ['hips'], None, 160, .9))
    # the list of who is asked, rolled, behind
    ax = norm(V(.235, -.065, .0)); o = V(-.07, .985, -.182); fr = lambda p: ((p - o) @ ax, np.linalg.norm((p - o) - ((p - o) @ ax)[:, None] * ax, axis=1))
    def roll(p): t, r = fr(p); d = smax(r - .026 - .0015 * np.sin(np.arctan2((p - o)[:, 1], (p - o)[:, 2]) + t * 0), np.abs(t - .115) - .118, .004); return np.minimum(d, smax(r - .030, np.minimum(np.abs(t - .06), np.abs(t - .17)) - .011, .003))
    v, m = sculpt(roll, (-.12, .86, -.23), (.22, 1.03, -.13), .0034); K = np.zeros((len(v), 4), np.float32); t, r = fr(v); K[:, 0] = smooth(.015, .012, np.minimum(np.abs(t - .06), np.abs(t - .17))); K[:, 1] = np.maximum(smooth(.004, .001, t), smooth(.226, .230, t)); out.append(Piece(v, m, 'paper', ['hips'], K, 150, .8)); return out
@H.part
def staff():
    out = []
    def winding(p):
        """0..1: linen wound round it: close at the grip, a barber's stripe above and below."""
        y = p[:, 1]; a = polar(p); w = np.zeros(len(p), np.float32)
        for y0, y1, pitch, wide in ((-.22, .12, .034, .47), (.36, .93, .105, .27), (-.92, -.50, .105, .27)): s = y / pitch + a / (2 * np.pi); w = np.maximum(w, smooth(wide, wide - .05, np.abs(s - np.round(s))) * smooth(y0 - .004, y0 + .004, y) * smooth(y1 + .004, y1 - .004, y))
        return w
    def shaft(p): y = p[:, 1]; r = .0195 + .0010 * np.sin(y * 11) + .0008 * np.sin(polar(p) * 6) + .0040 * winding(p); return np.maximum(np.hypot(p[:, 0], p[:, 2]) - r, np.maximum(-1.10 - y, y - 1.03)) * .8
    v, f = sculpt(shaft, (-.03, -1.13, -.03), (.03, 1.06, .03), .0030); K = np.zeros((len(v), 4), np.float32); K[:, 0] = winding(v.astype(np.float32)); out.append(H.onto(Piece(v, f, 'shaft', None, K, 620, 1.1)))
    pr = np.array([(1.000, .021), (1.012, .033), (1.022, .033), (1.032, .022), (1.048, .021), (1.060, .034), (1.066, .034), (1.076, .024), (1.092, .036), (1.112, .050), (1.134, .052), (1.156, .044), (1.172, .026), (1.180, .012), (1.190, .012), (1.198, .004)])
    def silver(p):
        y = p[:, 1]; r = np.hypot(p[:, 0], p[:, 2]); a = polar(p); R = np.interp(y, pr[:, 0], pr[:, 1]); d = np.maximum((r - R * (1 + .055 * np.cos(a * 9) * smooth(1.085, 1.115, y) * smooth(1.175, 1.15, y))) * .75, np.maximum(1.0 - y, y - 1.198))
        for y0, y1, R in ((-1.145, -1.03, .025), (-1.03, -1.018, .029), (.120, .146, .027), (-.246, -.220, .027), (.930, .985, .027)): d = np.minimum(d, np.maximum(r - R, np.maximum(y0 - y, y - y1))); d = np.minimum(d, np.hypot(r - R, y - y1 + .003) - .005)
        d = np.minimum(d, limb(p, (0, -1.13, 0), (0, -1.165, 0), .018, .007)); pts = [(.0, .955, 0), (.055, 1.020, 0), (.125, 1.066, 0), (.190, 1.058, 0), (.222, 1.018, 0), (.215, .990, 0)]; d = np.minimum(d, tube(p, pts, [.0135, .013, .012, .011, .0095, .0085], .008)); d = np.minimum(d, tube(p, [(.0, .905, 0), (.045, .950, 0), (.085, 1.030, 0)], [.009, .008, .008], .006)); d = np.minimum(d, ball(p, (.236, 1.040, 0), .013)); q = p - V(.198, 1.075, 0); d = np.minimum(d, ball(p, (.160, 1.083, 0), .015)); return d * .85
    v, f = sculpt(silver, (-.06, -1.19, -.06), (.27, 1.22, .06), .0030); out.append(H.onto(Piece(v, f, 'silver', None, None, 1250, 1.0)))
    for s, w, ln, tag in ((1, .036, .60, 'crape_s'), (-1, .038, .46, 'violet_s')):
        t, x = np.linspace(0, 1, 40), np.linspace(-1, 1, 9); G = np.array([[(-.018 - .034 * a + e * w * (.5 + .6 * a), 1.0 - ln * a, -.032 - .012 * s - .045 * a + .012 * math.sin(a * 8 + s) + .007 * math.cos(e * 3 + a * 5)) for e in x] for a in t]); keep = lambda u, v, P: 1 - v - .09 * np.abs(u * 2 - 1) - .002
        for p in cloth(tag, G, by=.007, step=.0045, keep=keep, tris=190, inner=70, soften=1, outward=lambda v: np.broadcast_to([0, 0, -1.], v.shape)): H.onto(p); p.bones = None; p.weights = ('along', ('weapon', 'crape1', 'crape2'), (.72, .88, .98)); out.append(p)
    return out + H.lamp(.92)

# ------------------------------------------------------------------------------------------------ paint
BONE, CORD = (.31, .335, .37), (.150, .163, .185)
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; ink = dict(dark=(.0018, .0021, .0040), base=(.0036, .0043, .0086), light=(.0066, .0078, .0150), crest=(.021, .025, .038))
    s.wool(('coat',), **ink, mud=.34, trim=(CORD, .012, .021, .8)); s.wool(('cape',), **ink, trim=(CORD, .010, .022, .7), dust=.5); s.wool(('cape2',), **ink, trim=(CORD, .010, .019, .7), dust=.55); s.wool(('collar',), **ink, trim=(CORD, .006, .013, .7), dust=.2); s.wool(('sleeve', 'fore', 'trousers', 'under'), **ink, mud=.0, dust=.2)
    b = s.on('fore'); t = s.K[b, 3]; q = smooth(.246, .249, t) * smooth(.268, .265, t); q = np.maximum(q, smooth(.146, .148, t) * smooth(.156, .154, t)); s.col[b] = mix(s.col[b], V(*BONE), q * smooth(.2, .45, fbm(s.P[b], 26, 4, 3)) * .9)
    for t, m in (('coat_in', .30), ('cape_in', 0), ('cape2_in', 0), ('collar_in', 0)):   # half mourning inside
        b = s.on(t); p = s.P[b]; c = mix(np.broadcast_to(V(.045, .010, .105), p.shape).copy(), V(.098, .024, .210), smooth(.3, .7, fbm(p, (12, 4, 12), 2, 3))); c *= lerp(.12, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; e = s.K[b, 2] * .06; c = mix(c, V(.010, .011, .020), smooth(.022, .018, e)); c = mix(c, V(.020, .013, .012), smooth(m, m * .4, p[:, 1]) * (m > 0)); s.col[b] = c; s.rough[b] = .55
    b = s.on('sash', 'sash_in', 'violet', 'violet_in', 'violet_s', 'violet_s_in'); p = s.P[b]; e = s.K[b, 2] * .06; c = mix(np.broadcast_to(V(.060, .015, .125), p.shape).copy(), V(.130, .042, .250), smooth(.3, .7, fbm(p, (22, 7, 22), 2, 3))); c *= lerp(.18, 1.1, smooth(-.8, .3, s.mid[b]))[:, None]; c = mix(c, V(.20, .09, .32), smooth(.2, .8, s.fine[b]) * .5); c = mix(c, V(.030, .010, .050), smooth(.0045, .0025, np.abs(e - .009)) * .8); s.col[b] = c; s.rough[b] = .48; s.h[b] = np.sin((p[:, 1] + p[:, 0] * .3) * 1400) * .0003
    s.linen(('linen', 'linen_in', 'glove'), dark=(.12, .127, .137), light=(.31, .33, .36), dirt=.22); s.linen(('crape', 'crape_in', 'crape_s', 'crape_s_in'), dark=(.13, .14, .155), light=(.33, .355, .39), dirt=.25)
    b = s.on('crape', 'crape_in'); p = s.P[b]; low = smooth(1.12, .82, p[:, 1] + (fbm(p, 14, 6) - .5) * .2); s.col[b] = mix(s.col[b], s.col[b] * V(.45, .38, .32), low * .8); g = np.maximum(np.sin(p[:, 0] * 700), np.sin(p[:, 1] * 700)); s.h[b] += g * .0002
    b = s.on('vest'); s.wool(('vest',), **ink, dust=0); p = s.P[b]; w = s.K[b, 0]; c = np.broadcast_to(V(.24, .245, .25), p.shape) * lerp(.3, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; s.col[b] = mix(s.col[b], c, w); pl = smooth(.0022, .0010, np.abs(p[:, 0])) * w; s.col[b] = mix(s.col[b], V(.03, .03, .035), pl)
    for y in (1.05, 1.13, 1.21, 1.29): q = smooth(.0085, .0070, np.hypot(p[:, 0], p[:, 1] - y)) * (p[:, 2] > 0); s.col[b] = mix(s.col[b], V(.3, .31, .33), q); i = np.where(b)[0]; s.metal[i] = np.maximum(s.metal[i], q); s.rough[i] = lerp(s.rough[i], .3, q)
    # the hat: silk plush, brushed round, bald at the edges
    b = s.on('hat'); p = s.P[b]; a = polar(p); y = p[:, 1]; g = fbm(np.stack([a * 9, y * 130, 0 * y], 1), 1.0, 3, 3); c = mix(np.broadcast_to(V(.0030, .0034, .0062), p.shape).copy(), V(.0100, .0115, .0190), g); c *= lerp(.35, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; w = smooth(.15, .7, s.fine[b]) * smooth(.35, .6, fbm(p, 30, 8, 3)); c = mix(c, V(.075, .066, .062), w * .8); c = mix(c, V(.055, .050, .050), smooth(.5, .75, fbm(p, 11, 33)) * smooth(.4, .9, s.N[b, 1]) * .5); tr = s.K[b, 3]; c = mix(c, V(*BONE) * lerp(.6, 1, fbm(p, 40, 4, 2))[:, None], tr * smooth(.25, .45, fbm(p, 20, 41, 3))); s.col[b] = c; s.rough[b] = lerp(lerp(.34, .60, g), .8, tr); s.h[b] = (g - .5) * .0012
    s.leather(('boot',), (.0060, .0060, .0075), (.0150, .0150, .0180), (.060, .056, .052), .42, mud=.09); b = s.on('boot'); p = s.P[b]; y = p[:, 1]; g = smooth(.135, .150, y - .30 * np.maximum(p[:, 2] - .02, 0)) * smooth(.480, .465, y); lin = np.broadcast_to(V(.23, .232, .235), p.shape) * lerp(.25, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; lin = mix(lin, V(.050, .036, .026), smooth(.34, .12, y + (fbm(p, 18, 6) - .5) * .25) * .85); s.col[b] = mix(s.col[b], lin, g); s.rough[b] = lerp(s.rough[b], .88, g)
    for k in range(6): q = smooth(.0085, .0070, np.hypot(y - .19 - k * .045, p[:, 2] - .012)) * (np.abs(p[:, 0]) > .15); s.col[b] = mix(s.col[b], V(.01, .01, .012), q); s.h[b] += q * .003
    s.leather(('belt',), (.0065, .0062, .0072), (.0160, .0150, .0165), (.080, .072, .066), .4); s.steel(('silver', 'chain'), (.070, .074, .084), (.200, .210, .230), (.56, .58, .62), .30, .05, .5); s.steel(('lamp',), (.030, .031, .035), (.090, .094, .104), (.36, .38, .41), .40, .15, .3); b = s.on('belt'); q = b.copy(); q[b] = (s.P[b, 2] > .158) & (np.abs(s.P[b, 0]) < .038); s.col[q] = V(.22, .23, .25); s.metal[q] = 1; s.rough[q] = .35
    s.wood(('shaft',), (.0050, .0048, .0060), (.0140, .0130, .0150), (90, 6, 90), .34); s.glass(); b = s.on('shaft'); p = s.P[b]; w = s.K[b, 0]; c = np.broadcast_to(V(.27, .28, .295), p.shape) * lerp(.55, 1.1, fbm(p, 40, 4, 3))[:, None]; c = mix(c, V(.05, .04, .032), smooth(.55, .8, fbm(p, 15, 9)) * .6); s.col[b] = mix(s.col[b], c, w); s.rough[b] = lerp(s.rough[b], .85, w)
    alive(s, s.on('face'), OWN, PALE, eye=0.8, iris=(.075, .080, .090), brow=(.020, .018, .018), thick=1.2, stubble=.75, tired=1.0, red=.5); s.hair('hair', (.050, .050, .052), (.21, .21, .215))
    b = s.on('leaf'); p = s.P[b]; vein, num = s.K[b, 0], s.K[b, 1]; c = mix(np.broadcast_to(V(.0050, .0190, .0085), p.shape).copy(), V(.0150, .0520, .0170), num); c = mix(c, V(.060, .050, .014), smooth(.80, .95, num) * .8); c *= lerp(.18, 1.15, smooth(-.7, .3, s.mid[b]))[:, None]; c = mix(c, V(.045, .090, .040), vein * .5 + smooth(.3, .9, s.fine[b]) * .35); s.col[b] = c; s.rough[b] = .42; s.h[b] = -vein * .0012
    b = s.on('paper'); p = s.P[b]; rib, end = s.K[b, 0], s.K[b, 1]; c = mix(np.broadcast_to(V(.13, .105, .070), p.shape).copy(), V(.27, .235, .17), fbm(p, 22, 3, 3)); c = mix(c, V(.060, .015, .125), rib); r = np.sin(np.linalg.norm(p - V(.05, .955, -.18), axis=1) * 1600); c = mix(c, V(.05, .035, .02), end * (r > .2) * .8); s.col[b] = c * lerp(.4, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; s.rough[b] = .8
    # sewn (needle.py)
    import needle; s.sewing(('coat', 'cape', 'cape2'), (.050, .052, .062), .0370, dark=.96); W = s.needle(); W.seam(('sleeve', 'fore'), needle.arms(M), (.060, .062, .072)); W.seam(('vest',), needle.plane((1, 0, 0), side=(0, 0, -1)), (.060, .062, .072)); W.seam(('trousers',), needle.legs(M), (.050, .052, .062))
    return s.done()

# The parts of src/engine/worn.ts: 1 the band and what falls from it, 2 the skirts, 3 gloves, 4 boots, 5 the lantern's frame; 7 is black cloth that takes the second coat and nothing else.
WORN = dict(crape=1, coat=2, cape=2, cape2=7, collar=7, sleeve=7, fore=7, trousers=7, vest=7, hat=7, under=7, glove=3, boot=4, lamp=5)
def loose(t, v): y = v[:, 1]; return dict(coat=.85 * smooth(.95, .15, y), cape=.42 * smooth(1.36, 1.02, y), cape2=.15 * smooth(1.45, 1.25, y), crape=.35 * smooth(1.6, .9, y), violet=.35 * smooth(1.6, .95, y)).get(t, 0 * y)
K_ = (.03, .032, .045); W_ = (.6, .62, .65); U_ = (.16, .05, .32)
if __name__ == '__main__': H.main(paint, WORN, loose, dict(coat=K_, cape=K_, cape2=K_, collar=K_, sleeve=K_, fore=K_, trousers=K_, vest=K_, hat=K_, under=K_, boot=(.03, .03, .03), belt=(.05, .04, .04), linen=W_, crape=W_, crape_s=W_, glove=W_, violet=U_, violet_s=U_, sash=U_, leaf=(.05, .15, .06), face=(.45, .3, .22), glass=(1, .6, .2), shaft=(.03, .03, .03)))
