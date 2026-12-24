"""One of the Slates: somebody old who sat behind Dora Lamb, in the coat they were buried in, a slate held up before the face.   python3 tools/art/hi/slate.py [sculpt [piece,piece]|grey|bake|paint|film|all]

Small, bent, all coat: from the camera one sees a pale frame with a sum in chalk, a red mitten on the one side of it and a bare hand on the other, and a stub of candle
burning over it. What only some of them wear (PART) is chosen by the game: cape, muffler, cap, a shawl over the head, a satchel, and which of three things is written on the slate."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, fitted, WAX
from osmer import man
from tailor import Stuff
NAME = 'slate'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; pi = np.pi
two = lambda m: body.two(ID, m)
def ring(p, z0=-.06): return np.arctan2(p[:, 0], p[:, 2] - z0)

# ------------------------------------------------------------------------------------------------ cloth: sheets swept round the body, folds and all, closed by a rim
def swept(tag, prof, folds, tris, density=1.0, rows=300, n=520, gap=0.0, rim=.016, mask=None, hem=None, tilt=None):
    """prof: rows of (y, rx, rz, cz). folds(A, y, t) -> metres outward. gap: half the angle left open in front. The last rows turn in under the hem."""
    k = np.linspace(0, len(prof) - 1, rows); P_ = np.array(prof, float); y, rx, rz, c = [ndi.gaussian_filter1d(np.interp(k, np.arange(len(prof)), P_[:, i]), 5, mode='nearest')[:, None] for i in range(4)]
    th = np.linspace(-pi + gap, pi - gap, n + 1)[:n] if gap == 0 else np.linspace(gap, 2 * pi - gap, n); A = th[None].repeat(rows, 0); t = np.linspace(0, 1, rows)[:, None] + 0 * A; Y = y + 0 * A
    if hem is not None: Y = Y + hem(A) * smooth(.80, 1, t)
    d = folds(A, Y, t); X = np.sin(A) * (rx + d); Z = np.cos(A) * (rz + d) + c; G = np.stack([X, Y, Z], -1)
    if tilt is not None: G = tilt(G)
    G = ndi.gaussian_filter(G, (.8, .8, 0), mode=('nearest', 'wrap' if gap == 0 else 'nearest', 'nearest'))
    out = np.stack([np.sin(A[-1]), 0 * A[-1], np.cos(A[-1])], -1); inn = [G[-1] - out * rim * .5 - V(0, rim * .5, 0), G[-1] - out * rim + V(0, rim * .2, 0), G[-1] - out * rim * 1.3 + V(0, .05, 0)]; R = np.concatenate([G, np.array(inn)]); m = len(R); wrap = gap == 0
    i = np.arange(m - 1)[:, None] * n + np.arange(n if wrap else n - 1)[None]; j = np.arange(m - 1)[:, None] * n + ((np.arange(n if wrap else n - 1)[None] + 1) % n); q = np.stack([i, i + n, j + n, i, j + n, j], -1).reshape(-1, 3); v = R.reshape(-1, 3); nn = vnormals(v, q)
    want = np.stack([np.sin(A), .2 + 0 * A, np.cos(A)], -1).reshape(-1, 3)
    if (nn[:rows * n] * want).sum(1).mean() < 0: q = q[:, ::-1]
    K = np.zeros((len(v), 4)); K[:, 3] = np.r_[t.ravel(), np.ones(3 * n)]
    if mask is not None: a = mask(A, Y, t); K[:rows * n, 0] = a[0].ravel(); K[:rows * n, 1] = a[1].ravel()
    return Piece(v, q, tag, None, K, tris, density)
def pleats(A, count, seed, wob=.4, sharp=.65):
    g = np.random.default_rng(seed); w = np.cumsum(g.uniform(.5, 1.5, count)); w = w / w[-1] * 2 * pi - pi; W = np.angle(np.exp(1j * (A + wob))); ph = np.interp(W, np.r_[-pi, w], np.arange(count + 1)); am = np.r_[g.uniform(.6, 1.25, count), 1][np.floor(ph).astype(int).clip(0, count - 1)]; return np.abs(np.sin(ph * pi)) ** sharp * am
def nz(A, Y, f, s, o=2): q = np.stack([np.sin(A) * f[0], Y * f[1], np.cos(A) * f[0]], -1).reshape(-1, 3); return fbm(q, 1, s, o).reshape(A.shape) - .5
COAT = [(1.090, .085, .080, .015), (1.055, .150, .125, -.020), (1.00, .198, .165, -.055), (.92, .208, .178, -.078), (.80, .212, .186, -.085), (.72, .216, .190, -.082), (.55, .252, .226, -.070), (.36, .286, .262, -.052), (.18, .318, .294, -.040), (.03, .345, .322, -.032)]
FRONT = .055          # where the one side lies over the other
def coat_mask(A, Y, t):
    x = np.sin(A) * .2; lap = np.exp(-((x - FRONT) / .010) ** 2) * (np.cos(A) > 0); return lap, smooth(.70, .73, Y) * smooth(.79, .76, Y)
def make_coat():
    def f(A, Y, t):
        w = nz(A, Y, (1.4, 1.5), 3) * .9; low = smooth(.78, .10, Y); d = .070 * low * (pleats(A + w, 11, 5) - .5) + .030 * smooth(.6, .1, Y) * (pleats(A + w * 1.3, 21, 9) - .5) + .012 * (1 - low) * (pleats(A + w * 2, 9, 4) - .4); front = np.cos(A) > .3; x = np.sin(A) * .22
        d = d + .010 * smooth(FRONT + .004, FRONT - .004, x) * front * smooth(1.08, 1.0, Y); d = d - .020 * np.exp(-((Y - .755) / .035) ** 2) + .007 * smooth(.030, .026, np.abs(Y - .755)); return d + .010 * nz(A, Y, (6, 6), 7, 3) + .034 * np.exp(-((Y - .97) / .09) ** 2) * smooth(-.3, -.95, np.cos(A))          # half a belt, a back that has bent
    hem = lambda A: .045 * (nz(A, 0 * A, (3, 1), 21, 2) + .10) + .060 * smooth(.16, .30, nz(A, 0 * A, (7, 1), 24, 1)); p = swept('coat', COAT, f, 1500, .95, hem=hem, mask=coat_mask)
    # buttons, two by two; one has gone
    bv, bf, n = [p.v], [p.f], len(p.v); K = [p.mask]
    for i, y in enumerate((.955, .885, .815, .66, .575, .49)):
        for x in (.004, .108):
            if (i, x) == (3, .108): continue
            near = p.v[(np.abs(p.v[:, 0] - x) < .02) & (np.abs(p.v[:, 1] - y) < .012) & (p.v[:, 2] > -.03)]; z = near[:, 2].max() if len(near) else .1; a, b = sculpt(lambda q: smax(ball(q, (x, y, z), (.0145, .0145, .010)), -ball(q, (x, y, z + .012), (.008, .008, .006)), .002), (x - .02, y - .02, z - .015), (x + .02, y + .02, z + .015), .0022); a, b = fewer(a, b, 60); bv.append(a); bf.append(b + n); n += len(a); k = np.zeros((len(a), 4)); k[:, 0] = 2; K.append(k)
    p.v, p.f, p.mask = np.concatenate(bv), np.concatenate(bf), np.concatenate(K).astype(np.float32); p.tris = 1900; return p
def w_coat(v):
    y, z = v[:, 1], v[:, 2]; low = smooth(.70, .56, y); f = smooth(-.17, .03, z); up = smooth(.86, .97, y); mid = smooth(.72, .84, y) * (1 - up); side = smooth(.17, .23, np.abs(v[:, 0])) * smooth(.80, .95, y) * .35
    return two({'chest': up * (1 - side), 'spine': mid, 'hips': (1 - low) * (1 - up) * (1 - mid), 'skirtF': low * f, 'skirtB': low * (1 - f), 'armL': up * side * (v[:, 0] > 0), 'armR': up * side * (v[:, 0] <= 0)})
CAPE = [(1.110, .095, .090, .010), (1.085, .155, .140, -.010), (1.035, .250, .205, -.045), (.965, .322, .250, -.070), (.87, .352, .278, -.082), (.755, .372, .296, -.088)]
def make_cape():
    def f(A, Y, t): w = nz(A, Y, (1.4, 1.5), 13) * .8; return .040 * smooth(.25, 1, t) * (pleats(A + w, 10, 15) - .5) + .016 * smooth(.4, 1, t) * (pleats(A + w * 1.4, 19, 6) - .5) + .006 * nz(A, Y, (7, 7), 17, 3)
    return swept('cape', CAPE, f, 620, .95, rows=130, n=420, gap=.38, hem=lambda A: .05 * (nz(A, 0 * A, (3, 1), 31, 2)) + .03 * smooth(.14, .3, nz(A, 0 * A, (8, 1), 33, 1)) + .035 * smooth(.2, .9, np.cos(A)))
def w_cape(v): a = smooth(.15, .29, np.abs(v[:, 0])) * .80 * (1 - .45 * smooth(.10, .24, np.abs(v[:, 2] + .06))); return two({'chest': 1 - a, 'armL': a * (v[:, 0] > 0), 'armR': a * (v[:, 0] <= 0)})

# ------------------------------------------------------------------------------------------------ arms
def arm_pts(s): A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; d = norm(C - B); return A, B, C, d
def make_sleeve(s):
    A, B, C, d = arm_pts(s); e = C - d * .045
    def f(p):
        t = (p - B) @ d; L = float(np.linalg.norm(e - B)); r = path(p, [A + V(0, .020, 0), A * .45 + B * .55, B, B * .45 + e * .55, e], [.078, .080, .078, .072, .078], .03); q = p - B; ang = np.arctan2(q @ norm(np.cross(d, V(0, 1, 0))), q @ norm(np.cross(d, np.cross(d, V(0, 1, 0)))))
        r = r - .0085 * np.sin(np.linalg.norm(p - B, axis=1) * 95 + 1.6 * np.sin(ang * 2) + ID['arm' + s]) * np.exp(-(np.linalg.norm(p - B, axis=1) / .13) ** 2) - .008 * (fbm(p, 16, 5, 3) - .5); cuff = np.maximum(np.abs(t - L + .028) - .030, np.linalg.norm(p - B - t[:, None] * d, axis=1) - .090); r = smax(r, t - L, .008); r = np.minimum(r, cuff * .8); return smax(r, -limb(p, e - d * .02, e + d * .08, .056, .058), .006)
    lo, hi_ = np.minimum(np.minimum(A, B), C) - .13, np.maximum(np.maximum(A, B), C) + .13; v, g = biggest(*sculpt(f, lo, hi_, .0042)); t = (v - B) @ d; K = np.zeros((len(v), 4)); K[:, 0] = smooth(float(np.linalg.norm(e - B)) - .062, float(np.linalg.norm(e - B)) - .056, t); return Piece(v, g, 'sleeve' + s, None, K, 460, .95)
def w_sleeve(s):
    def w(v): A, B, C, d2 = arm_pts(s); d1 = norm(B - A); e = smooth(-.055, .055, (v - B) @ norm(d1 + d2)); t = (1 - smooth(-.07, .07, (v - A) @ d1)) * .75; return two({'chest': t * (1 - e), 'arm' + s: (1 - t) * (1 - e), 'fore' + s: e})
    return w
def frame_(d, back): y = -norm(d); z = norm(back - y * (back @ y)); return np.stack([np.cross(y, z), y, z], 1).astype(np.float32)
def make_handR():
    A, B, C, d = arm_pts('R'); up_ = norm(V(.16, .86, .30)); R = frame_(up_, V(-.25, -.2, .95)); k = 1.12; at = C - d * .012 + V(0, -.010, .006); f = lambda p: np.minimum(wax.fingers(((p - at) @ R) / k, spread=1.2, curl=(10, 22, 20), long=1.05, thin=1.0) * k, limb(p, C - d * .11, at + up_ * .012, .034, .029)); v, g = biggest(*sculpt(f, C - .20, C + .24, .0030)); return Piece(v, g, 'handR', ['handR'], None, 620, 1.25)
def make_mitten():
    A, B, C, d = arm_pts('L'); P0 = V(.243, 1.062, .352)
    def f(p):
        r = smin(limb(p, C - d * .085, C - d * .01, .046, .044), ball(p, C + V(-.012, .010, .012), (.052, .056, .056)), .02); r = smin(r, limb(p, P0 + V(.012, .030, -.016), P0 + V(-.052, .036, .032), .032, .025), .02); r = smin(r, limb(p, P0 + V(.004, -.030, -.004), P0 + V(-.046, -.030, .036), .021, .018), .016)
        t = (p - C) @ d; r = r - .0016 * np.sin(t * 520) ; rib = np.abs(t + .066) < .028; return r - np.where(rib, .0045 + .0025 * np.sin(np.arctan2(p[:, 0] - C[0], p[:, 1] - C[1]) * 22), 0)
    v, g = biggest(*sculpt(f, C - .16, C + .16, .0030)); K = np.zeros((len(v), 4)); K[:, 0] = smooth(-.036, -.040, (v - C) @ d); return Piece(v, g, 'mitten', ['handL'], K, 380, 1.1)

# ------------------------------------------------------------------------------------------------ the slate
SC = V(-.001, 1.121, .347) + V(0, .013, .019); SR = np.stack([V(.999, .026, -.018), norm(V(-.032, .829, -.558)), norm(V(0, .558, .83))], 1).astype(np.float32); SW, SH = .2350, .1870
def make_board():
    def f(p):
        q = (p - SC) @ SR; q = q + (fbm(p, 14, 6, 2)[:, None] - .5) * .003; a = np.abs(q); out = np.linalg.norm(np.maximum(np.stack([a[:, 0] - SW + .018, a[:, 1] - SH + .018], 1), 0), axis=1) - .018; hole = np.maximum(a[:, 0] - SW + .042, a[:, 1] - SH + .042); fr = smax(np.maximum(out, -hole), a[:, 2] - .0165, .005); pl = np.maximum(np.maximum(a[:, 0] - SW + .026, a[:, 1] - SH + .026), a[:, 2] - .0065)
        cr = q - V(SW, SH, 0); fr = smax(fr, (cr[:, 0] * .8 + cr[:, 1] + .034 - .008 * np.sin(q[:, 0] * 130)) * .8, .003)          # a corner has been knocked off
        for sx in (-1, 1): fr = smax(fr, -(np.abs(np.abs(q[:, 1]) - SH + .032) - .0012 + 9 * (np.abs(q[:, 0] - sx * (SW - .016)) > .018)), .001)          # where the frame is joined
        peg = np.linalg.norm(np.stack([a[:, 0] - SW + .016, a[:, 1] - SH + .016], 1), axis=1) - .005; return np.minimum(np.minimum(fr, np.maximum(peg, a[:, 2] - .0185)), pl)
    v, g = biggest(*sculpt(f, SC - V(.29, .24, .18), SC + V(.29, .24, .18), .0030)); q = np.abs((v - SC) @ SR); K = np.zeros((len(v), 4)); K[:, 0] = smooth(.038, .041, np.minimum(SW - q[:, 0], SH - q[:, 1])) ; return Piece(v, g, 'board', ['slate'], K, 520, 1.0)
def make_face(k):
    """What is written: a plate of its own a hair before the slate, so that they do not all have the same sum."""
    m, n = 34, 44; u, w = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m)); q = np.stack([u * (SW - .040 - .0004 * k), w * (SH - .040), 0 * u + .0085], -1).reshape(-1, 3); v = q @ SR.T + SC; i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).ravel(); f = np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)]); K = np.zeros((len(v), 4)); K[:, 0], K[:, 1] = (u.ravel() + 1) / 2, (w.ravel() + 1) / 2
    p = Piece(v, f, f'sum{k}', ['slate'], K, 2, 1.50 + .03 * k); c = np.array([0, n - 1, m * n - 1, (m - 1) * n]); p.low = (v[c], np.array([[0, 1, 2], [0, 2, 3]])); return p
def make_rag():
    """A wet rag on a string, tied to the frame."""
    a = SC + SR @ V(-SW + .016, -SH + .012, 0); L = [[(*a, .0035), (*(a + V(-.004, -.06, .004)), .0032), (*(a + V(0, -.125, 0)), .0035)]]; B = wax.Beads(*strands(L, .003), .002); c = a + V(0, -.165, 0); f = lambda p: np.minimum(B(p), smax(ball(p, c, (.034, .050, .026)) - .010 * np.sin(np.arctan2(p[:, 0] - c[0], p[:, 2] - c[2]) * 5 + p[:, 1] * 30), -(p[:, 1] - c[1] + .040 + .012 * np.sin(p[:, 0] * 190)), .006)); v, g = biggest(*sculpt(f, c - .07, a + .02, .0030)); K = np.zeros((len(v), 4)); K[:, 0] = v[:, 1] < c[1] + .040; return Piece(v, g, 'rag', ['slate'], K, 200, .9)

# ------------------------------------------------------------------------------------------------ the head
FACE, LOOK, BIG = (0, 1.160, .088), -14, 1.42; TOP = J['flame'] + V(0, -.012, 0)
def local(p): return wax.turn(p, FACE, pitch=LOOK) / BIG
def wick_wax(): L = [[(x * .034, 1.262 + dy, .062 + z * .030, .012), (x * .062, 1.225 + dy, .064 + z * .062, .010), (x * .086, 1.16 + dy, .070 + z * .085, .0085), (x * .092, 1.10 + dy * 2, .076 + z * .088, .0070), (x * .090, 1.075 + dy * 2, .078 + z * .086, .0095)] for x, z, dy in ((1, .1, 0), (.75, -.7, .02), (.1, -1, -.01), (-.6, -.8, .01), (-1, -.05, -.015), (-.75, .72, .03), (.55, .85, .035))]; return wax.Beads(*strands(L, .004), .007)
def make_head():
    B = wick_wax(); b = V(.002, 1.235, .050)
    def f(p): d = man(local(p))[0] * BIG; c = limb(p, b, TOP - V(0, .004, 0), .046, .034); a = np.arctan2(p[:, 0] - TOP[0], p[:, 2] - TOP[2]); c = smax(c - .004 * np.sin(a * 3 + p[:, 1] * 40), p[:, 1] - TOP[1] - .008 * np.sin(a * 2 + 1), .008); c = smax(c, -ball(p, TOP + V(0, .010, 0), (.024, .022, .024)), .006); d = smin(smin(d, c, .022), B(p), .012); return smax(d, .985 - p[:, 1], .02)
    v, g = biggest(*sculpt(f, (-.18, .97, -.10), (.18, 1.38, .29), .0036)); q = v.astype(np.float32); _, k, e = man(local(q)); top = np.linalg.norm(q - TOP, axis=1); K = np.stack([np.maximum(k, e * .6), smooth(.075, .020, top), smooth(.012, 0, np.minimum(B(q), limb(q, b, TOP, .046, .036))), 0 * k], 1); return Piece(v, g, 'head', None, K, 1150, 1.25)
def w_head(v): a = smooth(1.03, 1.09, v[:, 1]); return two({'neck': 1 - a, 'head': a})
def make_hair():
    """What is left of it, from ear to ear behind, white and thin."""
    def f(p): q = local(p); s = np.abs(q[:, 0]); d = ball(q, (0, .020, -.018), (.092, .092, .104)); a = np.arctan2(q[:, 0], -q[:, 2]); d = d - .0045 * np.sin(a * 42 + 4 * np.sin(q[:, 1] * 40)) * smooth(.09, .0, q[:, 1]); low = -.085 - .030 * np.sin(a * 9) - .02 * np.sin(a * 23); d = smax(d, q[:, 1] - .058 - .012 * np.sin(a * 11), .006); d = smax(d, low - q[:, 1], .004); return smax(d, q[:, 2] - .018 - .010 * np.sin(q[:, 1] * 60), .006) * BIG * .8
    v, g = biggest(*sculpt(f, (-.19, .98, -.12), (.19, 1.32, .20), .0038)); return Piece(v, g, 'hair', ['head'], None, 360, .9)
def make_cap():
    """A flat cap with the candle through it."""
    def f(p): q = local(p); a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], (q[:, 2] + .004) * .94); crown = smax(np.linalg.norm(np.stack([np.maximum(r - .096 - .003 * np.abs(np.sin(a * 4)) * smooth(.03, .09, r), 0), q[:, 1] - .070 + .30 * np.maximum(q[:, 2], 0) * .3], 1), axis=1) - .023 - .004 * np.abs(np.sin(a * 4)), -9 + 0 * r, .01); band = smax(np.abs(r - .088) - .006, np.abs(q[:, 1] - .048) - .015, .004); peak = smax(np.abs(q[:, 1] - .036 + (q[:, 2] - .08) * .35 + q[:, 0] ** 2 * 3) - .0042, np.maximum(np.hypot(q[:, 0], q[:, 2] - .035) - .092, .072 - q[:, 2]), .003); d = np.minimum(np.minimum(crown, band), peak); return smax(d, -(np.hypot(p[:, 0] - TOP[0], p[:, 2] - TOP[2] + .006) - .052), .008) * BIG * .8
    v, g = biggest(*sculpt(f, (-.22, 1.12, -.14), (.22, 1.36, .32), .0040)); return Piece(v, g, 'cap', ['head'], None, 420, .9)
def make_shawl():
    """Over the head and pinned under the chin."""
    def f(p):
        q = local(p); s = mirrored(q); a = np.arctan2(q[:, 0], -q[:, 2]); d = ball(q, (0, .016, -.020), (.102, .108, .112)); d = smin(d, limb(q, (0, -.05, -.030), (0, -.185, -.050), .100, .158), .05); d = d - .017 * (pleats(a + .4 * np.sin(q[:, 1] * 16), 13, 8) - .5) * smooth(.10, -.04, q[:, 1]) - .004 * (fbm(q, 40, 3, 2) - .5); face = smin(ball(q, (0, -.006, .115), (.066, .092, .095)), limb(q, (0, -.08, .12), (0, -.13, .15), .052, .040), .02); d = smax(np.abs(d) - .0065, -face, .010); d = np.minimum(d, smin(ball(s, (.010, -.128, .078), (.022, .016, .016)), limb(s, (.010, -.130, .080), (.030, -.196, .098), .012, .020), .01)); d = smax(d, -.215 - q[:, 1] - .02 * np.sin(a * 7), .006); return smax(d, -(np.hypot(p[:, 0] - TOP[0], p[:, 2] - TOP[2] + .004) - .050 + 9 * (p[:, 1] < 1.22)), .008) * BIG * .8
    v, g = biggest(*sculpt(f, (-.32, .80, -.28), (.32, 1.36, .34), .0046)); return Piece(v, g, 'shawl', None, None, 760, .9)
def w_shawl(v): a = smooth(.96, 1.07, v[:, 1]); return two({'chest': 1 - a, 'head': a})
def make_muffler():
    """Knitted by somebody, long enough for two."""
    def f(p):
        a = ring(p, -.004); r = np.hypot(p[:, 0], (p[:, 2] + .004) * .98); y = p[:, 1] - 1.062 - .012 * np.cos(a + .5) + .014 * np.sin(a); d1 = np.hypot(r - .128, y + .012) - .036; d2 = np.hypot(r - .116, y - .036 - .010 * np.sin(a * 1.0 + 2)) - .031; d = smin(d1, d2, .006); rib = np.sin(a * 62 + p[:, 1] * 90) * .0022; d = d + rib
        t = path(p, [V(.045, 1.055, -.130), V(.060, .99, -.205), V(.072, .86, -.272), V(.082, .70, -.292), V(.086, .585, -.306)], [.034, .036, .038, .040, .044], .01); fl = smax(np.abs((p[:, 2] + .118 + .42 * (1.02 - p[:, 1]) * smooth(1.06, .7, p[:, 1]))) * 1 - .5, -9 + 0 * t, .01); d = smin(d, t + .0024 * np.sin(p[:, 1] * 210), .010); return smax(d, .575 + .012 * np.sin(p[:, 0] * 330) - p[:, 1], .004) * .9
    v, g = biggest(*sculpt(f, (-.19, .55, -.37), (.19, 1.16, .19), .0042)); K = np.zeros((len(v), 4)); K[:, 0] = v[:, 1]; return Piece(v, g, 'muffler', None, K, 640, .95)
def w_muffler(v): a = smooth(1.0, .84, v[:, 1]); return two({'chest': 1 - a, 'scarf': a})
def make_satchel():
    c = V(-.215, .655, -.150); R = np.stack([norm(V(.62, 0, -.78)), V(0, 1, 0), norm(V(-.78, 0, -.62))], 1).astype(np.float32)
    def f(p):
        q = (p - c) @ R; bagd = box(q, (0, -.02, 0), (.105, .082, .034), .020) - .006 * (fbm(p, 18, 4, 2) - .5) * 2; flap = np.minimum(box(q, (0, .020, .030), (.110, .052, .010), .008), box(q, (0, .062, .0), (.110, .012, .036), .010)); strap = np.minimum(box(q, (-.050, -.028, .042), (.011, .040, .005), .003), box(q, (.050, -.028, .042), (.011, .040, .005), .003)); book = box(q, (.02, .070, -.006), (.070, .040, .016), .003); d = np.minimum(np.minimum(bagd, flap), np.minimum(strap, book))
        a = path(p, [c + V(.02, .06, -.02), V(-.10, .86, -.262), V(.06, 1.00, -.232), V(.150, 1.065, -.120), V(.175, 1.03, .040), V(.09, .93, .135), V(-.07, .80, .145), V(-.20, .70, .040), c + V(-.02, .05, .06)], [.013] * 9, .01); return np.minimum(d, a)
    v, g = biggest(*sculpt(f, (-.36, .50, -.33), (.24, 1.12, .20), .0042), keep=2); q = (v - c) @ R; K = np.zeros((len(v), 4)); K[:, 0] = (np.abs(q[:, 0] - .02) < .071) & (q[:, 1] > .083); K[:, 1] = (np.abs(np.abs(q[:, 0]) - .05) < .013) & (q[:, 2] > .036) & (np.abs(q[:, 1] + .055) < .009); return Piece(v, g, 'satchel', None, K, 620, .85)
def w_satchel(v): a = smooth(.80, .92, v[:, 1]); return two({'hips': 1 - a, 'chest': a})
def make_boot(s):
    F = J['foot' + s]; f = lambda p: smax(smin(smin(limb(p, F + V(0, .12, .02), F + V(0, .0, .0), .040, .044), limb(p, F + V(0, -.030, .02), F + V(0, -.034, .125), .042, .038), .03), ball(p, F + V(0, -.02, .125), (.044, .038, .050)), .02), .004 - p[:, 1], .004); v, g = biggest(*sculpt(f, F - V(.09, .08, .10), F + V(.09, .16, .22), .005)); return Piece(v, g, 'boot' + s, ['foot' + s], None, 110, .5)

MAKE = dict(coat=make_coat, cape=make_cape, sleeveL=lambda: make_sleeve('L'), sleeveR=lambda: make_sleeve('R'), handR=make_handR, mitten=make_mitten, board=make_board, sum1=lambda: make_face(1), sum2=lambda: make_face(2), sum3=lambda: make_face(3), rag=make_rag, head=make_head, hair=make_hair, cap=make_cap, shawl=make_shawl, muffler=make_muffler, satchel=make_satchel, bootL=lambda: make_boot('L'), bootR=lambda: make_boot('R'))
W = dict(coat=w_coat, cape=w_cape, sleeveL=w_sleeve('L'), sleeveR=w_sleeve('R'), head=w_head, shawl=w_shawl, muffler=w_muffler, satchel=w_satchel)
PART = dict(cape=1, muffler=2, cap=3, shawl=4, satchel=5, sum1=6, sum2=7, sum3=8, hair=9)
def loose(tag, v): y = v[:, 1]; return .55 * smooth(.60, .05, y) if tag == 'coat' else .45 * smooth(.95, .78, y) if tag == 'cape' else .8 * smooth(.95, .60, y) if tag == 'muffler' else .8 * smooth(SC[1] - SH, SC[1] - SH - .14, y) if tag == 'rag' else .35 * smooth(.75, .6, y) if tag == 'satchel' else 0 * y
def put(p): w, p.weights = p.weights, None; pickle.dump(p, open(f'{T}/{p.tag}.pkl', 'wb')); p.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
def pieces():
    out = [get(k) for k in MAKE]
    for p in out: p.charts = dict(coat=26, board=10, muffler=16, satchel=26, cap=10, shawl=12, sum1=1, sum2=1, sum3=1, rag=5).get(p.tag, 7)
    return out

# ------------------------------------------------------------------------------------------------ paint
def chalk(u, v, k):
    """Strokes in the plate's own square: 0..1 across and up."""
    out = np.full(len(u), 9., np.float32); x, y = u * 1.27, v
    def line(*pts):
        for (a, b), (c, d) in zip(pts, pts[1:]): e = V(c - a, d - b); t = sat(((x - a) * e[0] + (y - b) * e[1]) / max(float(e @ e), 1e-9)); np.minimum(out, np.hypot(x - a - t * e[0], y - b - t * e[1]), out=out)
    def ringed(cx, cy, r, s=1.0): line(*[(cx + r * s * math.cos(q), cy + r * math.sin(q)) for q in np.linspace(.3, 2 * pi + .1, 14)])
    if k == 1: line((.46, .86), (.54, .93), (.55, .57)); ringed(.79, .75, .17, .68); line((.30, .36), (.44, .37)); ringed(.76, .40, .090, .85); line((.845, .42), (.83, .24), (.72, .20)); line((.26, .145), (1.02, .16))
    if k == 2:
        for j, y0 in enumerate((.64, .20)):
            for i in range(5 if j == 0 else 4): a = .20 + i * .135; line((a, y0), (a + .02, y0 + .24)) if i < 4 else line((.12, y0 + .03), (.74, y0 + .22))
        line((.92, .28), (1.12, .60)); line((.92, .60), (1.12, .28))
    if k == 3:
        line((.16, .40), (.30, .24), (.92, .24), (1.10, .43), (.16, .40)); [ringed(.30 + i * .068, .50, .027) for i in range(9)]; [line((.30 + i * .068, .465), (.30 + i * .068, .40)) for i in range(9)]; line((.95, .62), (1.12, .16)); [line(*[(.10 + q * .06, .12 + o + .015 * math.sin(q * 1.6 + o * 40)) for q in range(18)]) for o in (0, -.05)]; ringed(1.05, .84, .07)
    return out
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix
    navy = dict(dark=(.0050, .0070, .0125), base=(.0135, .0190, .0330), light=(.0230, .0310, .0500), crest=(.080, .092, .112))
    s.wool(('coat',), **navy, mud=.24, dust=.55, weave=1.0, stain=.35); s.wool(('sleeveL', 'sleeveR'), **navy, dust=.5); s.wool(('cape',), dark=(.0060, .0075, .0110), base=(.0165, .0205, .0285), light=(.0270, .0320, .0420), crest=(.090, .098, .108), dust=.6)
    b = s.on('coat'); m = s.K[b]; p = s.P[b]; s.col[b] = mix(s.col[b], V(.002, .003, .005), sat(m[:, 0]) * (m[:, 0] < 1.5) * .55); bt = m[:, 0] > 1.2; q = np.where(b)[0][bt]; s.col[q] = V(.16, .105, .040) * lerp(.5, 1.5, fbm(s.P[q], 60, 3, 2))[:, None]; s.metal[q] = .85; s.rough[q] = .38
    # elbows and seat have been mended with what there was; the hem has been let down once and shows it
    band = np.exp(-((p[:, 1] - .105 - .012 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 3)) / .006) ** 2); s.col[b] = mix(s.col[b], V(.050, .056, .066), band * .55)
    for c, r, tone_ in ((V(-.20, .36, .16), .080, (.050, .036, .022)), (V(.15, .30, -.29), .095, (.018, .026, .020)), (V(.27, .52, .02), .060, (.060, .052, .044))):
        d = np.max(np.abs((p - c) * [1, 1, .8]), 1) + .010 * (fbm(p, 30, 3, 2) - .5); on = smooth(r, r - .004, d); st = np.exp(-((d - r + .010) / .003) ** 2) * (np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * 520) > 0); s.col[b] = mix(mix(s.col[b], V(*tone_) * 1.0, on * .85), V(.16, .15, .13), st * .7); s.h[b] += .0025 * on
    # chalk on their sleeves and fronts, where the slate is wiped
    for t in ('sleeveR', 'sleeveL', 'coat', 'cape'): b = s.on(t); p = s.P[b]; w = smooth(.46, .70, fbm(p, (9, 9, 9), 71, 4)) * (smooth(.80, 1.0, p[:, 1]) if t == 'coat' else .9) * smooth(-.05, .15, p[:, 2]); s.col[b] = mix(s.col[b], V(.27, .28, .28), w * .42)
    for t in ('sleeveL', 'sleeveR'): b = s.on(t); w = s.K[b, 0]; s.col[b] = mix(s.col[b], s.col[b] * 1.9 + V(.010, .010, .012), w * .6)
    s.wool(('mitten',), (.060, .0050, .0045), (.150, .0120, .0090), (.200, .0190, .0130), (.30, .060, .040), dust=.3); b = s.on('mitten'); w = s.K[b, 0]; s.col[b] = mix(s.col[b], s.col[b] * V(.45, .5, .55), w * .6)
    s.wool(('muffler',), (.060, .050, .036), (.135, .110, .072), (.180, .150, .100), (.28, .25, .19), dust=.2, stain=.45); b = s.on('muffler'); y = s.P[b, 1]; st = smooth(-.2, .2, np.sin(y * 78)) * smooth(1.0, .95, y); s.col[b] = mix(s.col[b], s.col[b] * V(.32, .42, .62), st * .85)
    s.wool(('shawl',), (.020, .017, .015), (.052, .044, .037), (.082, .070, .058), (.17, .15, .13), dust=.4); b = s.on('shawl'); p = s.P[b]; ck = np.maximum(smooth(.80, .95, np.sin(p[:, 0] * 110 + p[:, 2] * 60)), smooth(.80, .95, np.sin(p[:, 1] * 105))); s.col[b] = mix(s.col[b], s.col[b] * 2.0, ck * .5)
    s.wool(('cap',), (.018, .014, .010), (.050, .038, .026), (.076, .058, .040), (.15, .12, .09), dust=.3)
    s.leather(('bootL', 'bootR'), (.0050, .0045, .0045), (.0130, .0110, .0100), (.050, .044, .040), .4, mud=.10); s.leather(('satchel',), (.026, .0120, .0050), (.070, .034, .0140), (.17, .105, .055), .46); b = s.on('satchel'); m = s.K[b]; s.col[b] = mix(s.col[b], V(.34, .30, .21), m[:, 0]); s.col[b] = mix(s.col[b], V(.20, .15, .07), m[:, 1]); s.metal[b] = m[:, 1] * .8
    # the slate: beech gone grey with hands, and the stone in it
    s.wood(('board',), (.150, .108, .066), (.330, .262, .178), grain=(70, 70, 70), r=.62); b = s.on('board'); p = s.P[b]; q = (p - SC) @ SR; long = np.abs(q[:, 0]) > SW - .042; g = fbm(np.where(long[:, None], q * [160, 9, 160], q * [9, 160, 160]), 1, 3, 3); s.col[b] = s.col[b] * lerp(.70, 1.18, g)[:, None]; s.col[b] = mix(s.col[b], V(.060, .042, .028), smooth(.50, .75, fbm(p, 24, 9, 3)) * .6); s.col[b] = mix(s.col[b], V(.0140, .0165, .0210), s.K[b, 0]); s.rough[b] = lerp(s.rough[b], .55, s.K[b, 0])
    for k in (1, 2, 3):
        b = s.on(f'sum{k}'); u, v = s.K[b, 0], s.K[b, 1]; q = np.stack([u * 1.27, v, 0 * u + k], 1).astype(np.float32); c = np.broadcast_to(V(.0145, .0175, .0225), (int(b.sum()), 3)).copy() * lerp(.8, 1.25, fbm(q, 5, 2, 4))[:, None]; wipe = smooth(.40, .74, fbm(q @ np.array([[.8, .6, 0], [-.6, .8, 0], [0, 0, 1]], np.float32) * [2.0, 11, 1], 1, 21 + k, 3)); c = mix(c, V(.150, .160, .165), wipe * .34); d = chalk(u, v, k) + .010 * (fbm(q, 60, 5, 2) - .5); ln = smooth(.026, .012, d) * smooth(.18, .42, fbm(q, 90, 7, 2)); old = smooth(.020, .008, np.abs(chalk(u + .05, v - .06, k % 3 + 1))) * .16; c = mix(c, V(.62, .63, .60), np.maximum(ln, old)); s.col[b] = c; s.rough[b] = .55 + .3 * np.maximum(wipe * .5, ln); s.h[b] = .0004 * ln
    s.linen(('rag',), dark=(.10, .10, .10), light=(.27, .27, .26), dirt=.4)
    # wax that was a face
    for t in ('head', 'handR'):
        b = s.on(t); p = s.P[b]; run = fbm(p, (60, 9, 60), 12, 3); big_ = fbm(p, 9, 30, 3); x = .60 + (run - .5) * .30 + (big_ - .5) * .40 + s.mid[b] * .34 + s.fine[b] * .20 + s.big[b] * .2 - smooth(.8, .25, s.ao[b]) * .42; c = WAX(x); c = c * lerp(1, V(.86, .92, 1.02), .6); s.rough[b] = lerp(.28, .48, run); s.thin[b] = .45; s.h[b] = (run - .5) * .0016
        if t == 'head': m = s.K[b]; c = mix(c, V(.010, .006, .006), m[:, 0] * .9); c = mix(c, V(.62, .50, .30), m[:, 2] * .35); hot = m[:, 1]; c = mix(c, V(.75, .42, .15), hot * .6); s.glow[b] = hot * .55
        else: c = mix(c, V(.60, .61, .60), smooth(.45, .62, fbm(p, 30, 8, 3)) * .45); far = (p - J['handR']) @ norm(J['handR'] - J['foreR']); c = mix(c, V(.62, .63, .62), smooth(.06, .15, far) * .6); s.rough[b] = lerp(s.rough[b], .9, smooth(.06, .15, far))
        s.col[b] = c
    s.hair('hair', (.14, .135, .125), (.42, .41, .39))
    b = s.on('board', 'sum1', 'sum2', 'sum3', 'mitten', 'rag', 'satchel', 'hair', 'muffler'); s.thin[b] = .30          # these keep their own colour whatever coat is chosen (looks_school.ts)
    return s.done()
CLIPS = [('idle', .5, 25), ('idle', .5, 115), ('idle', .5, 205), ('idle', .5, -60), ('walk', .2, 60), ('run', .25, 60), ('attack', .3, 40), ('attack', .6, 40), ('circle', .6, 40), ('snuffout', .6, 40), ('hit', .1, 60), ('alert', .3, 30), ('sit', 1.2, 60), ('death', .5, 60), ('death', 1.6, 60), ('rise', .5, 60)]
if __name__ == '__main__':
    fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=1.42, size=int(os.environ.get('SIZE', 1024)), part=PART, loose=loose, some=('cape', 'muffler', 'cap', 'shawl', 'satchel', 'sum1', 'sum2', 'sum3', 'hair'), grey=dict(coat=(.08, .10, .16), cape=(.10, .11, .15), head=(.6, .53, .42), handR=(.6, .53, .42), mitten=(.4, .04, .03), board=(.5, .4, .28), sum1=(.05, .05, .06), sum2=(.05, .05, .06), sum3=(.05, .05, .06), hair=(.5, .5, .48), muffler=(.35, .28, .18), shawl=(.16, .13, .11), cap=(.14, .1, .07), satchel=(.2, .1, .04), rag=(.4, .4, .4), sleeveL=(.09, .11, .17), sleeveR=(.09, .11, .17)))
