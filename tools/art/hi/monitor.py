"""The Monitor, who was trusted with the bell for one term and mentioned it for sixty years.   python3 tools/art/hi/monitor.py [sculpt [piece,piece]|grey|bake|paint|film|all]

Two metres and a third of black frock coat, buttoned to the chin; white gloves, whiskers, a stovepipe hat with a candle on it, a sash with a brass badge, and the bell, held by its
mouth so that it does not speak before he does. On his back, some nights, the maps he was let carry (PART). Shares its cloth with slate.py."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, fitted, WAX
from osmer import man
from tailor import Stuff
from slate import swept, pleats, nz, frame_
NAME = 'monitor'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; pi = np.pi
two = lambda m: body.two(ID, m)

# ------------------------------------------------------------------------------------------------ the coat
COAT = [(1.755, .098, .096, .005), (1.70, .110, .110, -.005), (1.665, .190, .150, -.015), (1.60, .262, .180, -.028), (1.48, .262, .195, -.032), (1.32, .222, .182, -.030), (1.16, .192, .165, -.030), (1.06, .212, .182, -.032), (.86, .268, .235, -.040), (.62, .318, .290, -.050), (.42, .352, .328, -.056), (.29, .368, .345, -.060)]
LAP = .050
def coat_mask(A, Y, t): x = np.sin(A) * .22; return np.exp(-((x - LAP) / .009) ** 2) * (np.cos(A) > 0), smooth(1.735, 1.700, Y) * smooth(1.655, 1.690, Y)
def make_coat():
    def f(A, Y, t):
        w = nz(A, Y, (1.2, 1.1), 3) * .9; low = smooth(1.10, .45, Y); d = .080 * low * (pleats(A + w, 12, 25) - .5) + .030 * smooth(.95, .4, Y) * (pleats(A + w * 1.3, 23, 19) - .5); pull = .010 * smooth(1.05, 1.2, Y) * np.sin((Y * 1.0 + np.abs(np.sin(A)) * .30) * 46 + 1.5 * np.sin(A * 3)) * smooth(-.2, .5, np.cos(A)); x = np.sin(A) * .22; front = np.cos(A) > .3
        d = d + pull + .010 * smooth(LAP + .004, LAP - .004, x) * front; d = d - .016 * np.exp(-((Y - 1.115) / .022) ** 2); d = d + .012 * np.exp(-((Y - 1.700) / .024) ** 2)          # a seam round the waist, a stand collar
        vent = np.exp(-((np.sin(A) * 1.0) / .035) ** 2) * (np.cos(A) < 0) * smooth(1.0, .7, Y); return d - .030 * vent + .009 * nz(A, Y, (6, 5), 7, 3) + .040 * np.exp(-((Y - 1.57) / .11) ** 2) * smooth(-.4, -.95, np.cos(A))
    hem = lambda A: .05 * nz(A, 0 * A, (3, 1), 21, 2) + .07 * smooth(.14, .30, nz(A, 0 * A, (7, 1), 24, 1)) + .05 * smooth(.6, 1, np.cos(A)); p = swept('coat', COAT, f, 2300, .95, rows=420, n=560, hem=hem, mask=coat_mask, rim=.018)
    bv, bf, n, K = [p.v], [p.f], len(p.v), [p.mask]
    for i, y in enumerate((1.625, 1.56, 1.495, 1.43, 1.365, 1.30, 1.235, 1.17, 1.03, .95)):
        x = -.004; near = p.v[(np.abs(p.v[:, 0] - x) < .02) & (np.abs(p.v[:, 1] - y) < .014) & (p.v[:, 2] > -.03)]; z = near[:, 2].max(); a, b = sculpt(lambda q: smax(ball(q, (x, y, z), (.0170, .0170, .012)), -ball(q, (x, y, z + .014), (.009, .009, .007)), .002), (x - .024, y - .024, z - .018), (x + .024, y + .024, z + .018), .0026); a, b = fewer(a, b, 60); bv.append(a); bf.append(b + n); n += len(a); k = np.zeros((len(a), 4)); k[:, 0] = 2; K.append(k)
    p.v, p.f, p.mask = np.concatenate(bv), np.concatenate(bf), np.concatenate(K).astype(np.float32); p.tris = 2700; return p
def w_coat(v):
    y, z = v[:, 1], v[:, 2]; low = smooth(1.04, .86, y); f = smooth(-.14, .06, z); up = smooth(1.33, 1.46, y); mid = smooth(1.10, 1.24, y) * (1 - up); side = smooth(.19, .28, np.abs(v[:, 0])) * smooth(1.35, 1.52, y) * .5; nk = smooth(1.68, 1.73, y) * .5
    return two({'chest': up * (1 - side) * (1 - nk), 'neck': up * nk, 'spine': mid, 'hips': (1 - low) * (1 - up) * (1 - mid), 'skirtF': low * f, 'skirtB': low * (1 - f), 'armL': up * side * (v[:, 0] > 0), 'armR': up * side * (v[:, 0] <= 0)})
CAPE = [(1.735, .105, .105, .000), (1.695, .190, .160, -.012), (1.62, .330, .235, -.035), (1.50, .398, .275, -.050), (1.34, .430, .305, -.060), (1.19, .442, .320, -.066)]
def make_cape():
    def f(A, Y, t): w = nz(A, Y, (1.4, 1.5), 13) * .8; return .046 * smooth(.25, 1, t) * (pleats(A + w, 12, 35) - .5) + .016 * smooth(.4, 1, t) * (pleats(A + w * 1.4, 21, 6) - .5) + .006 * nz(A, Y, (7, 7), 17, 3)
    return swept('cape', CAPE, f, 760, .9, rows=170, n=460, gap=.52, hem=lambda A: .05 * nz(A, 0 * A, (3, 1), 31, 2) + .04 * smooth(.14, .3, nz(A, 0 * A, (8, 1), 33, 1)) + .05 * smooth(.2, .9, np.cos(A)))
def w_cape(v): a = smooth(.18, .37, np.abs(v[:, 0])) * .80 * (1 - .45 * smooth(.12, .28, np.abs(v[:, 2] + .04))); return two({'chest': 1 - a, 'armL': a * (v[:, 0] > 0), 'armR': a * (v[:, 0] <= 0)})
def round_coat(y, a, out=.012):
    P = np.array(COAT)[::-1]; r = np.interp(y, P[:, 0], P[:, 1]), np.interp(y, P[:, 0], P[:, 2]), np.interp(y, P[:, 0], P[:, 3]); return V(math.sin(a) * (r[0] + out), y, math.cos(a) * (r[1] + out) + r[2])
def make_sash():
    """From his right shoulder to his left hip and up behind, a badge on it, and a knot with two ends."""
    n = 150; q = np.linspace(0, 2 * pi, n, endpoint=False); C = []
    for k in q: a = -.75 + k; y = 1.365 + .285 * math.cos(k + (.0)); C.append(round_coat(y, a, .016))
    C = np.array(C); C = np.stack([ndi.gaussian_filter1d(C[:, i], 3, mode='wrap') for i in range(3)], 1); tn = norm(np.roll(C, -1, 0) - np.roll(C, 1, 0)); out = norm((C - V(0, 0, -.03)) * [1, 0, 1]); side = norm(np.cross(tn, out)); w = np.linspace(-1, 1, 15); rows = []
    for s in w: rows.append(C + side * s * .058 + out * (.004 + .005 * np.sin(s * 5 + q * 9)[:, None] - .010 * s * s))
    G = np.array(rows).transpose(1, 0, 2); m, nn = G.shape[:2]; i = np.arange(m)[:, None]; j = np.arange(nn - 1)[None]; a, b, c, d = i * nn + j, ((i + 1) % m) * nn + j, ((i + 1) % m) * nn + j + 1, i * nn + j + 1; f = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3); v = G.reshape(-1, 3); v, f = thick(v, f, .008, .004); K = np.zeros((len(v), 4)); i = cKDTree(C).query(v)[1]; K[:, 3] = np.abs(np.einsum('ij,ij->i', v - C[i], side[i])) / .058; K[:, 1] = i / n; out_ = [Piece(v, f, 'sash', None, K, 560, 1.0)]
    k = J['knot']; fk = lambda p: np.minimum(smin(ball(p, k + V(.012, -.01, .01), (.030, .036, .046)), 9 + 0 * p[:, 0], .01), np.minimum(smax((path(p, [k + V(.02, -.02, -.01), k + V(.055, -.13, -.030), k + V(.060, -.32, -.050)], [.034, .044, .054], .01)), np.abs(p[:, 0] - k[0] - .040 - .06 * (k[1] - p[:, 1]) - .010 * np.sin(p[:, 2] * 60)) - .008, .004), smax((path(p, [k + V(.02, -.02, .03), k + V(.045, -.12, .060), k + V(.050, -.27, .075)], [.032, .042, .050], .01)), np.abs(p[:, 0] - k[0] - .034 - .05 * (k[1] - p[:, 1]) + .010 * np.sin(p[:, 2] * 70)) - .008, .004))) * .8
    v, f = biggest(*sculpt(fk, k + V(-.06, -.40, -.16), k + V(.16, .08, .18), .0036), 3); out_.append(Piece(v, f, 'knot', ['knot'], None, 320, .8))
    b = round_coat(1.47, .30, .034); o = norm((b - V(0, b[1], -.03)) + V(0, .25, 0)); s_ = norm(np.cross(V(0, 1, 0), o)); u = np.cross(o, s_); R = np.stack([s_, u, o], 1).astype(np.float32)
    def badge(p): q = (p - b) @ R; a = np.arctan2(q[:, 0], q[:, 1]); r = np.hypot(q[:, 0], q[:, 1]); st = r - .040 - .013 * np.cos(a * 8); d = smax(st, np.abs(q[:, 2]) - .006, .003); d = np.minimum(d, smax(np.abs(r - .024) - .003, np.abs(q[:, 2]) - .010, .002)); return np.minimum(d, ball(q, (0, 0, .004), (.014, .014, .010))) * .8
    v, f = biggest(*sculpt(badge, b - .075, b + .075, .0024), 2); out_.append(Piece(v, f, 'badge', ['chest'], None, 200, 1.2)); return out_
def w_sash(v): y = v[:, 1]; up = smooth(1.33, 1.46, y); mid = smooth(1.10, 1.24, y) * (1 - up); return two({'chest': up, 'spine': mid, 'hips': 1 - up - mid})

# ------------------------------------------------------------------------------------------------ arms and what they hold
def arm(s): A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; return A, B, C, norm(C - B)
def make_sleeve(s):
    A, B, C, d = arm(s); e = C - d * .060; L = float(np.linalg.norm(e - B))
    def f(p):
        r = path(p, [A + V(0, .010, 0), A * .45 + B * .55, B, B * .45 + e * .55, e], [.098, .086, .080, .070, .068], .03); t = (p - B) @ d; far = np.linalg.norm(p - B, axis=1); r = r - .0085 * np.sin(far * 88 + 1.8 * np.sin(p[:, 1] * 30) + ID['arm' + s]) * np.exp(-(far / .15) ** 2) - .007 * (fbm(p, 14, 5, 3) - .5); ax = np.linalg.norm(p - B - t[:, None] * d, axis=1); r = smax(r, t - L, .008); cuff = smax(np.abs(t - L + .040) - .044, ax - .083, .004); r = np.minimum(r, cuff); r = np.minimum(r, smax(np.abs(t - L - .008) - .016, ax - .062, .004)); return smax(r, -limb(p, e - d * .01, e + d * .10, .050, .052), .006)
    lo, hi_ = np.minimum(np.minimum(A, B), C) - .14, np.maximum(np.maximum(A, B), C) + .14; v, g = biggest(*sculpt(f, lo, hi_, .0046)); t = (v - B) @ d; K = np.zeros((len(v), 4)); K[:, 0] = smooth(L - .088, L - .080, t) * (t < L + .001); K[:, 1] = t > L + .002; return Piece(v, g, 'sleeve' + s, None, K, 560, .95)
def w_sleeve(s):
    def w(v): A, B, C, d2 = arm(s); d1 = norm(B - A); e = smooth(-.06, .06, (v - B) @ norm(d1 + d2)); t = (1 - smooth(-.08, .06, (v - A) @ d1)) * .75; return two({'chest': t * (1 - e), 'arm' + s: (1 - t) * (1 - e), 'fore' + s: e})
    return w
BC = V(-.100, 0, .385)          # the bell hangs straight down from his fist
def make_fist():
    A, B, C, d = arm('R'); g = V(BC[0], 1.405, BC[2])
    def f(p):
        q = p - g; back = norm(V(C[0] - BC[0], 0, C[2] - BC[2]) + d * .0); r = smin(ball(q, back * .050 + V(0, 0, 0), (.044, .056, .044)), limb(p, C - d * .11, C + d * .01, .040, .042), .03); a = np.arctan2(q[:, 0], q[:, 2])
        for j, y in enumerate((-.045, -.016, .013, .042)):
            for a0 in np.arange(-.3, 3.3, .42): c = V(math.sin(a0 + 3.1) * .044, y + .004 * math.sin(a0), math.cos(a0 + 3.1) * .044); r = smin(r, np.linalg.norm(q - c, axis=1) - .0175, .008)
        r = smin(r, limb(q, back * .05 + V(0, .040, 0), V(.030, .066, .045), .020, .016), .012); return r
    v, m = biggest(*sculpt(f, g - .24, g + .16, .0034)); return Piece(v, m, 'fist', ['handR'], None, 520, 1.1)
def make_palm():
    A, B, C, d = arm('L'); R = frame_(norm(d * V(1, .35, 1)), V(.0, -1, .0)); k = 1.22; f = lambda p: np.minimum(wax.fingers(((p - C) @ R * V(-1, 1, 1)) / k, spread=.9, curl=(-4, 8, 8), long=1.0, thin=1.25) * k, limb(p, C - d * .12, C, .042, .036)); v, m = biggest(*sculpt(f, C - .30, C + .30, .0036)); return Piece(v, m, 'palm', ['handL'], None, 620, 1.0)
def make_bell():
    ys = np.array([1.020, 1.032, 1.060, 1.110, 1.165, 1.215, 1.250, 1.272, 1.285]); rs = np.array([.166, .168, .146, .122, .108, .098, .080, .046, .020]); hy = np.array([1.275, 1.290, 1.315, 1.340, 1.400, 1.460, 1.500, 1.530, 1.548, 1.556]); hr = np.array([.030, .024, .016, .022, .0265, .023, .017, .024, .020, .002])
    from scipy.interpolate import PchipInterpolator as Pch; F, Hn = Pch(ys, rs), Pch(hy, hr)
    def f(p):
        r = np.hypot(p[:, 0] - BC[0], p[:, 2] - BC[2]); y = p[:, 1]; R = F(np.clip(y, ys[0], ys[-1])); R = R + .0030 * (np.abs(y - 1.075) < .004) + .0030 * (np.abs(y - 1.090) < .003) + .0026 * (np.abs(y - 1.205) < .004); out = smax((r - R) * .75, np.maximum(ys[0] - y, y - ys[-1]), .002); inn = np.maximum((r - R + .012) * .75, y - 1.255); b = np.maximum(out, -inn); h = np.maximum((r - Hn(np.clip(y, hy[0], hy[-1]))) * .8, np.maximum(hy[0] - y, y - hy[-1])); cl = np.minimum(limb(p, (BC[0], 1.24, BC[2]), (BC[0] + .03, 1.06, BC[2] + .02), .007, .008), ball(p, (BC[0] + .033, 1.042, BC[2] + .022), .024)); return np.minimum(np.minimum(b, h), cl)
    v, m = biggest(*sculpt(f, V(BC[0] - .19, 1.0, BC[2] - .19), V(BC[0] + .19, 1.58, BC[2] + .19), .0036), 3); K = np.zeros((len(v), 4)); K[:, 0] = v[:, 1] > 1.289; r = np.hypot(v[:, 0] - BC[0], v[:, 2] - BC[2]); K[:, 1] = (r < F(np.clip(v[:, 1], ys[0], ys[-1])) - .006) & (v[:, 1] < 1.262); return Piece(v, m, 'bell', ['weapon'], K, 1050, 1.0)

# ------------------------------------------------------------------------------------------------ head, whiskers, hat
FACE, LOOK, BIG = (0, 1.872, .062), -12, 1.52; HAT = J['hat']; TOP = J['flame'] + V(0, -.012, 0)
def local(p): return wax.turn(p, FACE, pitch=LOOK) / BIG
def make_head():
    def f(p): q = local(p); d = man(q)[0] * BIG; L = [[(s * .052, 1.95, .175, .010), (s * .058, 1.90, .180, .0075), (s * .062, 1.84, .172, .0060), (s * .063, 1.805, .165, .0080)] for s in (-1, 1)] + [[(.02, 1.96, .205, .010), (.028, 1.92, .212, .0070), (.030, 1.895, .213, .0085)]]; d = smin(d, make_head.B(p), .010); return smax(d, 1.700 - p[:, 1], .02)
    L = [[(s * .052, 1.965, .172, .011), (s * .060, 1.91, .176, .0080), (s * .066, 1.84, .160, .0060), (s * .067, 1.805, .150, .0085)] for s in (-1, 1)] + [[(.018, 1.965, .190, .010), (.026, 1.93, .204, .0070), (.028, 1.905, .208, .0085)]]; make_head.B = wax.Beads(*strands(L, .004), .006)
    v, g = biggest(*sculpt(f, (-.19, 1.68, -.16), (.19, 2.10, .30), .0038)); q = v.astype(np.float32); _, k, e = man(local(q)); return Piece(v, g, 'head', None, np.stack([np.maximum(k, e * .6), 0 * k, smooth(.010, 0, make_head.B(q)), 0 * k], 1), 1150, 1.25)
def w_head(v): a = smooth(1.74, 1.80, v[:, 1]); return two({'neck': 1 - a, 'head': a})
def make_whiskers():
    """Mutton chops, brushed out sideways, and a moustache that joins them."""
    def f(p):
        q = local(p); s = mirrored(q); d = path(s, [(.070, .010, .020), (.082, -.040, .030), (.096, -.095, .040), (.104, -.135, .034)], [.014, .026, .034, .016], .02); d = smin(d, path(s, [(.004, -.044, .108), (.032, -.058, .098), (.060, -.066, .070), (.084, -.075, .046)], [.010, .014, .015, .018], .012), .012); d = smin(d, path(s, [(.058, .040, -.050), (.075, .000, -.040), (.066, -.050, -.052), (.030, -.075, -.075)], [.030, .030, .026, .026], .02), .015)
        g = np.sin((s[:, 1] * 1.0 + s[:, 0] * .9) * 260 + 7 * np.sin(s[:, 2] * 45)); return (d - .0032 * g) * BIG * .75
    v, g = biggest(*sculpt(f, (-.24, 1.58, -.15), (.24, 2.02, .30), .0040), 1, 400); return Piece(v, g, 'whiskers', ['head'], None, 620, 1.0)
HR = wax.turn; HT = (4, 0, -5)
def make_hat():
    c = HAT + V(0, -.012, .008)
    def f(p):
        q = wax.turn(p, c, *HT); a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2] * .94); y = q[:, 1]; dent = .018 * np.exp(-((a - .8) / .5) ** 2) * smooth(.05, .16, y) * smooth(.26, .18, y) + .010 * np.exp(-((a + 1.9) / .4) ** 2) * smooth(.08, .2, y); R = .142 - .020 * np.sin(np.clip(y / .285, 0, 1) * pi) + .020 * smooth(.12, .285, y) - dent; crown = smax(r - R, np.abs(y - .140) - .142 + .010 * np.sin(a * 2 + 1), .010); brimy = .014 + .034 * (np.abs(np.sin(a)) ** 2) * smooth(.14, .24, r) - .012 * np.cos(a) * smooth(.14, .24, r); brim = smax(np.abs(y - brimy) - .0055, r - .236 - .006 * np.sin(a * 5), .004); d = smin(crown, brim, .010); band = smax(np.abs(r - R) - .005, np.abs(y - .050) - .026, .003); d = np.minimum(d, band); card = np.maximum(np.maximum(np.abs(np.angle(np.exp(1j * (a - .55)))) * .14 - .040, np.abs(y - .085) - .052), np.abs(r - R - .006) - .0022); d = np.minimum(d, card); d = smax(d, -np.maximum(r - .116, np.abs(y + .02) - .045), .004); return d * .85
    B = wax.Beads(*strands([[(*(HAT + V(math.sin(a) * .10, .276, math.cos(a) * .10)), .013), (*(HAT + V(math.sin(a) * .150, .262, math.cos(a) * .150)), .014), (*(HAT + V(math.sin(a) * .152, .262 - l * .6, math.cos(a) * .148)), .0095), (*(HAT + V(math.sin(a) * .140, .262 - l, math.cos(a) * .137)), .0125)] for a, l in ((.2, .13), (1.1, .07), (2.0, .16), (2.9, .09), (3.9, .14), (4.9, .06), (5.6, .19))], .005), .008)
    cand = lambda p: smin(smax(limb(p, HAT + V(0, .24, -.01), TOP - V(0, .006, 0), .058, .042), p[:, 1] - TOP[1], .008), np.maximum(np.abs(p[:, 1] - HAT[1] - .280) - .012, np.hypot(p[:, 0], p[:, 2] - .02) - .098), .03)
    w_ = lambda p: smin(cand(p), B(p), .014); v, g = biggest(*sculpt(lambda p: np.minimum(f(p), smax(w_(p), -ball(p, TOP + V(0, .008, 0), (.028, .022, .028)), .006)), (-.27, 1.93, -.25), (.27, 2.37, .30), .0044), 2); q = v.astype(np.float32); u = wax.turn(q, c, *HT); a = np.arctan2(u[:, 0], u[:, 2]); wx = smooth(.006, -.001, w_(q)); K = np.stack([wx, smooth(.10, .02, np.linalg.norm(q - TOP, axis=1)) * wx, smooth(.030, .026, np.abs(u[:, 1] - .050)) * (np.hypot(u[:, 0], u[:, 2]) < .16), (np.abs(np.angle(np.exp(1j * (a - .55)))) * .14 < .040) * (np.abs(u[:, 1] - .085) < .052) * (np.hypot(u[:, 0], u[:, 2] * .94) > .128)], 1); return Piece(v, g, 'hat', ['hat'], K, 1150, 1.05)
def make_rolls():
    """The maps, in a strap across his back."""
    ax = norm(V(-.42, 1, -.10)); c = V(.06, 1.42, -.285); s_ = norm(np.cross(ax, V(0, 0, 1))); u = np.cross(ax, s_); L = [(-.052, .0, .40, .036, 0), (.030, -.010, .47, .040, .03), (-.012, .050, .36, .034, -.05), (.070, .040, .33, .026, .02)]
    def f(p):
        d = np.full(len(p), 9., np.float32); q = p - c; h = q @ ax; X, Y = q @ s_, q @ u
        for x, y, l, r, o in L: rr = np.hypot(X - x, Y - y); an = np.arctan2(X - x, Y - y); sp = np.abs(rr - (r - .012 * ((an / (2 * pi)) % 1))) - .0030; e = np.maximum(rr - r + .008, np.abs(h - o) - l + .03); d = np.minimum(d, np.maximum(np.minimum(sp, e), np.abs(h - o) - l))
        for k in (-.13, .15): d = np.minimum(d, smax(np.abs(np.maximum(np.abs(X - .008) * .75, np.abs(Y - .018)) - .078) - .005, np.abs(h - k) - .013, .003))
        return d * .8
    v, g = biggest(*sculpt(f, c - V(.36, .56, .24), c + V(.36, .56, .20), .0052), 6); q = v - c; K = np.zeros((len(v), 4)); K[:, 0] = np.maximum(np.abs(q @ s_ - .008) * .75, np.abs(q @ u - .018)) > .070; return Piece(v, g, 'rolls', ['chest'], K, 760, .75)

# ------------------------------------------------------------------------------------------------ legs
def make_leg(s):
    A, B, C = J['leg' + s], J['shin' + s], J['foot' + s]
    def f(p): d = path(p, [A + V(0, -.10, 0), B, C + V(0, .06, -.005)], [.090, .070, .062], .03); d = d - .006 * np.sin(p[:, 1] * 62 + 2 * np.sin(np.arctan2(p[:, 0] - B[0], p[:, 2] - B[2]) * 2)) * smooth(.45, .15, p[:, 1]); return smax(d, .085 - p[:, 1], .01)
    v, g = biggest(*sculpt(f, np.minimum(A, C) - V(.12, .06, .14), np.maximum(A, B) + V(.12, .0, .14), .0056)); p = Piece(v, g, 'leg' + s, None, None, 170, .6); h = lambda q: smin(smin(limb(q, C + V(0, .02, -.01), C + V(0, -.035, -.045), .050, .050), limb(q, C + V(0, -.040, .02), C + V(0, -.052, .145), .050, .043), .03), ball(q, C + V(0, -.050, .165), (.046, .040, .050)), .02); v, g = biggest(*sculpt(lambda q: smax(np.minimum(h(q), smax(h(q) - .007, q[:, 1] - .020, .002)), .003 - q[:, 1], .003), C - V(.10, .12, .13), C + V(.10, .12, .27), .0044)); return [p, Piece(v, g, 'boot' + s, ['foot' + s], None, 230, .75)]
def w_leg(s): return chain(OLD, ['leg' + s, 'shin' + s, 'foot' + s], lambda v: v[:, 1], [J['shin' + s][1] + .08, J['shin' + s][1] - .08, .06])

GROUP = dict(sash=['sash', 'knot', 'badge'], legL=['legL', 'bootL'], legR=['legR', 'bootR'])
MAKE = dict(coat=make_coat, cape=make_cape, sash=make_sash, sleeveL=lambda: make_sleeve('L'), sleeveR=lambda: make_sleeve('R'), fist=make_fist, palm=make_palm, bell=make_bell, head=make_head, whiskers=make_whiskers, hat=make_hat, rolls=make_rolls, legL=lambda: make_leg('L'), legR=lambda: make_leg('R'))
W = dict(coat=w_coat, cape=w_cape, sash=w_sash, sleeveL=w_sleeve('L'), sleeveR=w_sleeve('R'), head=w_head, legL=w_leg('L'), legR=w_leg('R'))
PART = dict(cape=1, whiskers=2, rolls=3)
def loose(tag, v): y = v[:, 1]; return .55 * smooth(.95, .30, y) if tag == 'coat' else .45 * smooth(1.45, 1.20, y) if tag == 'cape' else .7 * smooth(.95, .62, y) if tag == 'knot' else 0 * y
def put(p):
    for q in (p if isinstance(p, list) else [p]): w, q.weights = q.weights, None; pickle.dump(q, open(f'{T}/{q.tag}.pkl', 'wb')); q.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
CHARTS = dict(coat=30, sash=6, bell=10, rolls=16, hat=10, badge=4)
def pieces():
    out = [get(k) for g in MAKE for k in GROUP.get(g, [g])]
    for p in out: p.charts = CHARTS.get(p.tag, 7)
    return out

# ------------------------------------------------------------------------------------------------ paint
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; black = dict(dark=(.0036, .0040, .0060), base=(.0090, .0098, .0140), light=(.0160, .0172, .0235), crest=(.064, .068, .080))
    s.wool(('coat',), **black, mud=.42, dust=.5, stain=.3); s.wool(('sleeveL', 'sleeveR'), **black, dust=.5); s.wool(('cape',), dark=(.0060, .0066, .0082), base=(.0170, .0180, .0210), light=(.0270, .0285, .0330), crest=(.090, .094, .102), dust=.6); s.wool(('legL', 'legR'), **black, mud=.40, dust=.2)
    def brass(on, c0=(.050, .034, .012), c1=(.30, .200, .062)): p = s.P[on]; w = smooth(-.2, .6, s.mid[on]) * .5 + smooth(.0, .6, s.fine[on]) * .6 + .25; g = fbm(p, 24, 3, 3); s.col[on] = lerp(V(*c0), V(*c1), sat(w * lerp(.5, 1.3, g))[:, None]); ve = smooth(.58, .78, fbm(p, 15, 61, 3)) * smooth(.3, -.4, s.mid[on]); s.col[on] = mix(s.col[on], V(.030, .080, .062), ve * .7); s.metal[on] = 1 - ve * .8; s.rough[on] = np.clip(.30 + (fbm(p, 40, 4, 2) - .5) * .3 + ve * .4, .16, 1)
    b = s.on('coat'); m = s.K[b]; s.col[b] = mix(s.col[b], V(.0015, .0018, .003), sat(m[:, 0]) * (m[:, 0] < 1.5) * .6); s.col[b] = mix(s.col[b], V(.0050, .0055, .0095), m[:, 1] * .5); brass(np.where(b)[0][m[:, 0] > 1.2]); s.col[np.where(b)[0]] *= 1.0
    b = s.on('coat', 'cape', 'sleeveL', 'sleeveR'); p = s.P[b]; ch = smooth(.52, .74, fbm(p, (7, 7, 7), 71, 4)) * smooth(.9, 1.3, p[:, 1]); s.col[b] = mix(s.col[b], V(.24, .25, .25), ch * .22)          # chalk
    s.linen(('sash', 'knot'), dark=(.150, .135, .105), light=(.350, .320, .255), dirt=.55); b = s.on('sash'); m = s.K[b]; hem = smooth(.86, .82, np.abs(m[:, 3] - .92) + .82); s.col[b] = mix(s.col[b], V(.040, .050, .085), smooth(.035, .015, np.abs(m[:, 3] - .84)) * .85); w = smooth(.46, .40, np.abs(m[:, 3] - .10)) * smooth(-.15, .15, np.sin(m[:, 1] * 2 * pi * 34) + .7 * np.sin(m[:, 1] * 2 * pi * 13)) * smooth(.45, .50, m[:, 1]) * smooth(.98, .93, m[:, 1]); s.col[b] = mix(s.col[b], V(.030, .036, .060), w * .65)
    brass(s.on('badge')); b = s.on('bell'); brass(b, (.040, .026, .009), (.36, .235, .070)); m = s.K[b]; p = s.P[b]; ring_ = smooth(.006, .003, np.abs(p[:, 1] - 1.145)) + smooth(.004, .002, np.abs(p[:, 1] - 1.180)); s.col[b] = mix(s.col[b], V(.020, .014, .006), sat(ring_) * .6); s.col[b] = mix(s.col[b], V(.012, .009, .005), m[:, 1] * .85); h = m[:, 0] > .5; q = np.where(b)[0][h]; g = fbm(s.P[q], (60, 7, 60), 5, 3); s.col[q] = lerp(V(.030, .013, .006), V(.115, .055, .024), g[:, None]) * lerp(.5, 1.3, smooth(-.5, .4, s.mid[q]))[:, None]; s.metal[q] = 0; s.rough[q] = .38
    s.linen(('fist', 'palm'), dark=(.16, .165, .17), light=(.42, .43, .43), dirt=.30); b = s.on('fist', 'palm'); s.col[b] = mix(s.col[b], V(.06, .055, .05), smooth(-.1, -.7, s.fine[b]) * .5)
    b = s.on('head'); p = s.P[b]; run = fbm(p, (55, 9, 55), 12, 3); big_ = fbm(p, 9, 30, 3); x = .60 + (run - .5) * .26 + (big_ - .5) * .36 + s.mid[b] * .36 + s.fine[b] * .22 + s.big[b] * .2 - smooth(.8, .25, s.ao[b]) * .42; c = WAX(x); c = c * lerp(1, V(.88, .92, 1.0), .6); m = s.K[b]; c = mix(c, V(.010, .006, .006), m[:, 0] * .9); c = mix(c, V(.62, .50, .30), m[:, 2] * .35); s.col[b] = c; s.rough[b] = lerp(.30, .48, run); s.thin[b] = .42; s.h[b] = (run - .5) * .0016
    s.hair('whiskers', (.150, .145, .135), (.44, .43, .41)); s.thin[s.on('whiskers')] = .30
    b = s.on('hat'); p = s.P[b]; m = s.K[b]; nap = fbm(p, (20, 80, 20), 3, 3); c = lerp(V(.0050, .0052, .0068), V(.0170, .0175, .0215), nap[:, None]) * lerp(.4, 1.25, smooth(-.6, .3, s.mid[b]))[:, None]; c = mix(c, V(.075, .070, .068), smooth(.2, .8, s.fine[b]) * .6 + smooth(.62, .78, fbm(p, 11, 8, 3)) * .28); c = mix(c, V(.055, .009, .007) * lerp(.6, 1.2, nap)[:, None], m[:, 2] * (1 - m[:, 3])); card = m[:, 3] > .5; c[card] = V(.40, .36, .27) * lerp(.7, 1.1, fbm(p[card], 30, 4, 3))[:, None]; u = wax.turn(p, HAT + V(0, -.012, .008), *HT); ln = smooth(.35, .75, np.sin((u[:, 1] - .04) * 2 * pi / .022)) * (fbm(u, (170, 8, 170), 5, 2) > .46); c = mix(c, V(.030, .030, .050), ln * card * .75); wx = m[:, 0]; x = .62 + (fbm(p, (50, 9, 50), 12, 3) - .5) * .3 + s.mid[b] * .3; c = mix(c, WAX(x), wx); c = mix(c, V(.75, .42, .15), m[:, 1] * .6); s.col[b] = c; s.rough[b] = lerp(.62 - .2 * nap, .34, wx); s.glow[b] = m[:, 1] * .55; s.thin[b] = np.maximum(wx * .45, card * .3)
    s.leather(('bootL', 'bootR'), (.0040, .0040, .0050), (.0110, .0110, .0130), (.055, .052, .050), .32, mud=.10)
    b = s.on('rolls'); p = s.P[b]; m = s.K[b]; c = mix(np.broadcast_to(V(.33, .28, .19), p.shape).copy(), V(.17, .115, .060), smooth(.35, .7, fbm(p, 9, 4))); c *= lerp(.25, 1.1, smooth(-.7, .2, s.mid[b]))[:, None]; c = mix(c, V(.055, .026, .011), m[:, 0]); s.col[b] = c; s.rough[b] = .8 - .25 * m[:, 0]; s.thin[b] = .30
    b = s.on('sash', 'knot', 'badge', 'bell', 'fist', 'palm', 'bootL', 'bootR'); s.thin[b] = .30; return s.done()          # what keeps its own colour in every coat (looks_school.ts)
GREY = dict(coat=(.09, .09, .12), cape=(.13, .13, .15), sash=(.5, .46, .38), knot=(.5, .46, .38), badge=(.5, .35, .1), sleeveL=(.09, .09, .12), sleeveR=(.09, .09, .12), fist=(.6, .6, .6), palm=(.6, .6, .6), bell=(.5, .33, .1), head=(.6, .53, .42), whiskers=(.6, .6, .58), hat=(.1, .1, .12), rolls=(.5, .43, .3), legL=(.08, .08, .1), legR=(.08, .08, .1), bootL=(.05, .05, .05), bootR=(.05, .05, .05))
CLIPS = [('idle', .5, 25), ('idle', .5, 115), ('idle', .5, 205), ('idle', .5, -60), ('walk', .2, 60), ('walk', .6, 60), ('attack', .3, 40), ('attack', .7, 40), ('attack2', .4, 40), ('attack2', .9, 40), ('hit', .1, 60), ('stuck', .5, 40), ('summon', .5, 40), ('sit', 1.0, 60), ('death', .5, 60), ('death', 1.5, 60)]
if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'sculpt':
        for k in (sys.argv[2].split(',') if len(sys.argv) > 2 else MAKE): p = MAKE[k](); put(p); print(k, [len(q.f) for q in (p if isinstance(p, list) else [p])], flush=True)
        sys.exit()
    fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=2.3, size=int(os.environ.get('SIZE', 1024)), part=PART, loose=loose, some=('cape', 'whiskers', 'rolls'), grey=GREY)
