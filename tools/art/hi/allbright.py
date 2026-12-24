"""Miss Allbright, who has not closed the register.   python3 tools/art/hi/allbright.py [sculpt [piece,piece]|grey|bake|paint|film|all]

Small and upright: a slate-blue skirt with the river in its hem, a pinafore with thirty children's ink on it, a grey cardigan somebody knitted in cables, its sleeves pushed up, and two
arms white with chalk to the elbow. Glasses, a bun with a red pencil through it and a candle on top. The pointer, the register and the landing lamp are bones of their own; the last two are
modelled out at the side, open and in the light, where the clips fetch them from. Shares its cloth with slate.py."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, fitted, WAX
from osmer import man
from tailor import Stuff
from slate import swept, pleats, nz, frame_
NAME = 'allbright'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; pi = np.pi
two = lambda m: body.two(ID, m); UP = V(0, 1, 0)
def closed(d, lo, hi, step, tag, bones, tris, density=1.0, keep=1, mask=None):
    v, g = biggest(*sculpt(d, lo, hi, step), keep); return Piece(v, g, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)

# ------------------------------------------------------------------------------------------------ the skirt, and the pinafore over it
SKIRT = [(1.185, .150, .124, -.010), (1.12, .160, .134, -.010), (1.05, .184, .164, -.010), (.92, .216, .204, -.010), (.72, .246, .244, -.012), (.42, .290, .300, -.016), (.20, .322, .345, -.024), (.018, .350, .380, -.030)]
def gores(A, Y):
    w = nz(A, Y, (1.2, .9), 3) * .8; low = smooth(1.10, .30, Y); d = .078 * low * (pleats(A + w, 14, 25) - .5) + .030 * smooth(.95, .3, Y) * (pleats(A + w * 1.4, 27, 19) - .5)
    return d + .010 * smooth(1.18, 1.10, Y) * (pleats(A, 34, 8) - .5) + .008 * nz(A, Y, (5, 4), 7, 3)
def make_skirt():
    f = lambda A, Y, t: gores(A, Y) + .0055 * (np.exp(-((Y - .128) / .007) ** 2) + np.exp(-((Y - .098) / .007) ** 2)) + .006 * smooth(1.135, 1.142, Y)
    return swept('skirt', SKIRT, f, 3950, .95, rows=480, n=640, hem=lambda A: .012 * nz(A, 0 * A, (3, 1), 21, 2) - .012 * smooth(.2, .34, nz(A, 0 * A, (9, 1), 24, 1)), rim=.016)
def w_skirt(v):
    y, z = v[:, 1], v[:, 2]; t = smooth(-.15, .13, z); u = 1 - smooth(.90, 1.05, y); s = smooth(1.08, 1.22, y); lo = 1 - smooth(.24, .58, y)
    return two({'skirtF': t * u * (1 - lo), 'skirtB': (1 - t) * u * (1 - lo), 'hem1': t * u * lo, 'hem2': (1 - t) * u * lo, 'hips': (1 - u) * (1 - s), 'spine': (1 - u) * s})
def panel(tag, prof, g, folds, tris, density, rows, n, hem=None, turn=.016):
    """A piece of cloth on the front only, from -g to g about her, its edges turned in."""
    k = np.linspace(0, len(prof) - 1, rows); P_ = np.array(prof, float); y, rx, rz, c = [ndi.gaussian_filter1d(np.interp(k, np.arange(len(prof)), P_[:, i]), 5, mode='nearest')[:, None] for i in range(4)]
    u = np.linspace(-1, 1, n)[None].repeat(rows, 0); t = np.linspace(0, 1, rows)[:, None] + 0 * u; A = u * (g(t) if callable(g) else g); Y = y + 0 * A
    if hem is not None: Y = Y + hem(A) * smooth(.75, 1, t)
    e = np.minimum((1 - np.abs(u)) * n / 2, (1 - t) * rows); d = folds(A, Y, t) - turn * np.exp(-e / 2.2) + .0030 * np.exp(-((e - 6) / 2.5) ** 2); G = np.stack([np.sin(A) * (rx + d), Y, np.cos(A) * (rz + d) + c], -1)
    i = (np.arange(rows - 1)[:, None] * n + np.arange(n - 1)[None]).ravel(); f = np.concatenate([np.stack([i, i + n, i + 1], 1), np.stack([i + 1, i + n, i + n + 1], 1)]); v = G.reshape(-1, 3)
    if (vnormals(v, f) * np.stack([np.sin(A), 0 * A, np.cos(A)], -1).reshape(-1, 3)).sum(1).mean() < 0: f = f[:, ::-1]
    K = np.zeros((len(v), 4)); K[:, 0] = np.clip(e.ravel() / 14, 0, 1); K[:, 1] = A.ravel() / pi + .5; K[:, 3] = t.ravel(); return Piece(v, f, tag, None, K, tris, density)
APRON = [(1.165, .154, .130, -.010), (1.10, .166, .142, -.010)] + SKIRT[2:6] + [(.235, .317, .338, -.022)]
def make_apron(): return panel('apron', APRON, lambda t: lerp(.92, 1.22, smooth(0, .5, t)), lambda A, Y, t: gores(A, Y) * .92 + .017 + .010 * (pleats(A + .3, 17, 41) - .5) * smooth(1.12, .9, Y) + .005 * nz(A, Y, (9, 9), 5, 3), 1500, 1.15, 300, 330, hem=lambda A: -.02 * np.cos(A * 1.3) + .012 * nz(A, 0 * A, (6, 1), 3, 2))
def make_bib(): return panel('bib', [(1.445, .194, .158, .002), (1.40, .194, .160, .002), (1.25, .166, .150, -.003), (1.13, .168, .146, -.010)], .60, lambda A, Y, t: .006 * (pleats(A, 21, 4) - .5) * smooth(1.42, 1.2, Y) + .004 * nz(A, Y, (12, 9), 3, 2), 300, 1.15, 120, 150)

# ------------------------------------------------------------------------------------------------ blouse and cardigan
BLOUSE = [(1.632, .060, .058, .012), (1.600, .066, .064, .006), (1.572, .088, .078, .000), (1.545, .146, .098, -.002), (1.50, .182, .112, -.002), (1.40, .184, .148, .002), (1.25, .156, .138, -.003), (1.13, .158, .132, -.010)]
def make_blouse(): return swept('blouse', BLOUSE, lambda A, Y, t: .012 * (pleats(A, 26, 12) - .5) * smooth(1.54, 1.46, Y) + .006 * nz(A, Y, (8, 8), 3, 3) + .007 * smooth(.022, .018, np.abs(np.sin(A) * .16)) * (np.cos(A) > 0) * smooth(1.60, 1.57, Y) + .004 * (np.abs(Y - 1.612) < .010), 700, .8, rows=170, n=420)
KNIT = [(1.590, .092, .078, -.012), (1.562, .134, .096, -.012), (1.520, .198, .122, -.012), (1.45, .216, .152, -.008), (1.36, .210, .170, -.004), (1.24, .194, .166, -.006), (1.14, .200, .174, -.010), (1.02, .226, .212, -.010), (.90, .250, .244, -.010), (.815, .262, .258, -.010)]
GAP = .33
def make_knit():
    def f(A, Y, t):
        e = np.minimum(np.abs(A - GAP), np.abs(2 * pi - GAP - A)); B = np.angle(np.exp(1j * A)); body_ = smooth(.10, .13, e) * smooth(.872, .880, Y); d = 0 * A
        for c0 in (.62, 1.45, 2.35):          # three cables a side, two strands each, and a rope of moss between
            for s in (-1, 1):
                x = (np.abs(B) - c0) * .215; ph = Y * 62 + s * pi / 2; a_ = x - .0125 * np.sin(ph); hi_ = .5 + .5 * np.cos(ph); d = np.maximum(d, np.sqrt(np.maximum(1 - (a_ / .0115) ** 2, 0)) * lerp(.006, .0125, hi_) * (np.abs(x) < .03))
            d = d - .004 * np.exp(-(((np.abs((np.abs(B) - c0) * .215) - .029) / .0035) ** 2))
        moss = .0022 * np.sin(B * 150) * np.sin(Y * 420) * (d < .002); rib = .0042 * np.sin(B * 118); band = .0045 * np.sin(Y * 520); w = nz(A, Y, (1.6, 1.8), 13)
        low = smooth(1.10, .85, Y); fold = .030 * low * (pleats(B + w, 9, 35) - .5) + .012 * smooth(.5, 1, np.abs(np.sin(B))) * np.sin(Y * 70 + 3 * w) * smooth(1.0, 1.1, Y) * smooth(1.42, 1.3, Y)
        return fold + (d + moss) * body_ + rib * smooth(.880, .872, Y) + (.007 + band) * smooth(.13, .10, e) + .006 * w - .030 * np.exp(-e / .010) + .022 * np.exp(-((Y - 1.43) / .10) ** 2) * smooth(-.4, -.95, np.cos(B))
    p = swept('knit', KNIT, f, 2900, 1.12, rows=640, n=1000, gap=GAP, hem=lambda A: .020 * nz(A, 0 * A, (3, 1), 31, 2) - .020 * np.cos(A), rim=.018); bv, bf, n, K = [p.v], [p.f], len(p.v), [p.mask]
    a = GAP + .055
    for y in (1.46, 1.37, 1.28, 1.19, 1.10, 1.01, .92):          # buttons down her left side; she has never missed one, and tonight they are open
        col = p.v[:640 * 1000].reshape(640, 1000, 3)[:, int(round((a - GAP) / (2 * pi - 2 * GAP) * 1000))]; c = col[np.abs(col[:, 1] - y).argmin()]; o = norm(V(math.sin(a), 0, math.cos(a))); R = np.stack([norm(np.cross(V(0, 1, 0), o)), V(0, 1, 0), o], 1).astype(np.float32)
        q_ = lambda p_: smax(ball((p_ - c) @ R, (0, 0, .002), (.0130, .0130, .0070)), -np.minimum(ball((p_ - c) @ R, (-.0035, 0, .010), .0030), ball((p_ - c) @ R, (.0035, 0, .010), .0030)), .001); x, g = sculpt(q_, c - .018, c + .018, .0016); bv.append(x); bf.append(g + n); n += len(x); k = np.zeros((len(x), 4)); k[:, 0] = 1; K.append(k)
    p.v, p.f, p.mask = np.concatenate(bv), np.concatenate(bf), np.concatenate(K).astype(np.float32); p.tris = 2800; return p
def w_torso(v):
    y, z = v[:, 1], v[:, 2]; low = 1 - smooth(.90, 1.05, y); f = smooth(-.15, .13, z); s = smooth(1.08, 1.22, y); c = smooth(1.24, 1.40, y); side = smooth(.15, .22, np.abs(v[:, 0])) * smooth(1.36, 1.48, y) * .45; nk = smooth(1.56, 1.62, y) * .8
    return two({'skirtF': low * f, 'skirtB': low * (1 - f), 'hips': (1 - low) * (1 - s), 'spine': (1 - low) * s * (1 - c), 'chest': c * (1 - side) * (1 - nk), 'neck': c * nk, 'armL': c * side * (v[:, 0] > 0), 'armR': c * side * (v[:, 0] <= 0)})
def arm(s): A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; return A, B, C, norm(C - B)
def make_sleeve(s):
    A, B, C, d = arm(s); e = B + d * .055
    def f(p):
        r = path(p, [A + V(0, .002, -.004), A * .5 + B * .5, B, e], [.080, .078, .073, .070], .035); far = np.linalg.norm(p - B, axis=1); an = np.arctan2(p[:, 0] - B[0], p[:, 2] - B[2]); r = r - .0095 * np.sin(far * 84 + 1.7 * np.sin(an * 2 + 1)) * np.exp(-(far / .13) ** 2) - .008 * (fbm(p, 13, 5, 3) - .5)
        t = (p - B) @ d; ax = np.linalg.norm(p - B - t[:, None] * d, axis=1); a2 = np.arctan2((p - B) @ norm(np.cross(d, UP)), (p - B) @ np.cross(d, norm(np.cross(d, UP))))
        for t0, R, w in ((.052, .064, .021), (.082, .060, .020)): r = smin(r, np.hypot(ax - R, (t - t0 - .006 * np.sin(a2 * 2 + t0 * 90)) * .9) - w - .0022 * np.sin(a2 * 34), .006)
        return smax(r, t - .108, .006)
    v, g = biggest(*sculpt(f, np.minimum(A, B) - .14, np.maximum(A, B) + V(.14, .14, .19), .0040)); t = (v - B) @ d; K = np.zeros((len(v), 4)); K[:, 0] = smooth(.030, .040, t); return Piece(v, g, 'sleeve' + s, None, K, 900, .95)
def w_sleeve(s):
    def w(v): A, B, C, d2 = arm(s); d1 = norm(B - A); e = smooth(-.06, .05, (v - B) @ norm(d1 + d2)); t = (1 - smooth(-.07, .06, (v - A) @ d1)) * .75; return two({'chest': t * (1 - e), 'arm' + s: (1 - t) * (1 - e), 'fore' + s: e})
    return w

# ------------------------------------------------------------------------------------------------ bare arms, chalk to the elbow
RF, D0 = J['weapon'], norm(V(-.10, -.84, .50))
def forearm(p, s):
    A, B, C, d = arm(s); L = float(np.linalg.norm(C - B)); r = path(p, [B + d * .06, B + d * L * .45, C - d * .01], [.046, .043, .029], .02); t = (p - B) @ d; q = p - B - t[:, None] * d; a = np.arctan2(q @ norm(np.cross(d, UP)), q @ np.cross(d, norm(np.cross(d, UP))))
    return r - .0028 * np.maximum(np.sin(a * 5 + 1.2), 0) ** 3 * smooth(.10, .20, t) - .0016 * np.sin(t * 160 + np.sin(a) * 3) * smooth(.12, .0, t)
def make_armR():
    A, B, C, d = arm('R'); g = RF; b = C - g; b = norm(b - D0 * (b @ D0)); w = np.cross(D0, b); w = w if w @ V(-1, 0, .4) > 0 else -w
    def f(p):
        r = smin(forearm(p, 'R'), limb(p, C, g + b * .036, .028, .030), .02); r = smin(r, limb(p, g + b * .030 - D0 * .034, g + b * .030 + D0 * .034, .022, .021), .02)
        for j, (o, R) in enumerate(((-.039, .032), (-.013, .034), (.013, .033), (.037, .030))):
            P_ = np.array([g + D0 * (o + .004 * math.sin(a0)) + (b * math.cos(a0) + w * math.sin(a0)) * R for a0 in np.arange(-.1, 4.1, .26)]); q = np.full(len(p), 9., np.float32)
            for i, (x, y) in enumerate(zip(P_, P_[1:])): q = np.minimum(q, limb(p, x, y, .0135 + .0025 * (i in (3, 8)), .0135 + .0025 * (i in (2, 7))))
            r = smin(r, q, .004)
        th = path(p, [C - w * .012 + b * .0, g + b * .020 - w * .030 - D0 * .040, g - b * .014 - w * .036 - D0 * .012, g - b * .034 - w * .014 + D0 * .008], [.018, .0165, .0145, .0125], .008); return smin(r, th, .008)
    lo, hi_ = np.minimum(np.minimum(B, C), g) - .10, np.maximum(np.maximum(B, C), g) + .10; return closed(f, lo, hi_, .0032, 'armR', None, 1300, 1.2)
def make_armL():
    A, B, C, d = arm('L'); R = frame_(norm(V(-.28, .10, 1)), V(1, .05, .25)); k = 1.10; f = lambda p: smin(forearm(p, 'L'), wax.fingers(((p - C) @ R * V(-1, 1, 1)) / k, spread=.7, curl=(14, 18, 16), long=1.0, thin=1.12) * k, .012); lo, hi_ = np.minimum(B, C) - V(.12, .12, .10), np.maximum(B, C) + V(.12, .12, .28); return closed(f, lo, hi_, .0032, 'armL', None, 1300, 1.2)
def w_arm(s):
    def w(v): A, B, C, d = arm(s); t = smooth(-.055, .015, (v - C) @ d); return two({'fore' + s: 1 - t, 'hand' + s: t})
    return w

# ------------------------------------------------------------------------------------------------ the head
FACE, LOOK, BIG = (0, 1.800, .046), -7, 1.27; TOP = J['flame'] + V(0, -.012, 0); BUN = V(0, 1.930, -.072)
def local(p): q = wax.turn(p, FACE, pitch=LOOK) / BIG; q[:, 0] *= 1 + .17 * smooth(-.015, -.095, q[:, 1]); return q          # a smaller jaw than his
def out(q): a = math.radians(LOOK); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); return np.asarray(q, float) * BIG @ X.T + V(*FACE)
RUNS = [[(s * x0, 1.915 - .01 * abs(k), z0, .0080), (s * x1, 1.872, z0 + .010, .0052), (s * x1 * 1.03, 1.872 - l, z0 + .005, .0040), (s * x1 * 1.03, 1.866 - l, z0 + .005, .0060)] for k, (s, x0, x1, z0, l) in enumerate(((-1, .074, .090, .070, .060), (1, .088, .102, .030, .075), (-1, .090, .103, .018, .040)))]
def make_head():
    B = wax.Beads(*strands(RUNS, .004), .005)
    def f(p):
        q = local(p); s = mirrored(q); d = man(q)[0]; d = smax(d, -ball(s, (.066, -.062, .070), (.016, .030, .026)), .020)          # thinner in the cheek than he was
        for y0, z0, y1, z1 in ((-.090, .0, -.150, -.010),): d = smin(d, limb(s, (.018, y0, z0 + .03), (.012, y1, z1 + .01), .010, .012), .012)
        return smax(smin(d * BIG, B(p), .010), 1.585 - p[:, 1], .02)
    def K(q): _, k, e = man(local(q)); return np.stack([k, e, smooth(.010, 0, B(q)), 0 * k], 1)
    return closed(f, (-.17, 1.56, -.14), (.17, 1.99, .24), .0032, 'head', None, 1900, 1.55, mask=K)
def w_head(v): q = local(v.astype(np.float32)); j = smooth(-.066, -.082, q[:, 1] - .30 * np.maximum(.03 - q[:, 2], 0) * 1.5) * smooth(.0, .05, q[:, 2]) * (v[:, 1] > 1.62); a = smooth(1.60, 1.67, v[:, 1]); return two({'neck': (1 - a) * (1 - j), 'head': a * (1 - j), 'jaw': j})
def make_hair():
    """Scraped back, every hair of it, and two that have come out."""
    bc = ((BUN - V(*FACE)) / BIG).astype(np.float32); ax = norm(bc); v_ = norm(np.cross(ax, V(1, 0, 0))); loose_ = wax.Beads(*strands([[(-.098, 1.86, .050, .003), (-.110, 1.81, .066, .0030), (-.104, 1.755, .080, .0026), (-.094, 1.72, .084, .0016)], [(.099, 1.86, .044, .003), (.110, 1.82, .058, .0028), (.104, 1.775, .070, .0016)], [(.03, 1.94, .075, .0036), (.055, 1.925, .125, .0030), (.066, 1.885, .137, .0022)]], .003), .002)
    def f(p):
        q = local(p); r = q - bc; an = np.arctan2(r[:, 0], r @ v_); d = np.minimum(ball(q, (0, .034, -.018), (.088, .0930, .1030)), smin(ball(q, (0, .034, -.018), (.088, .0930, .1030)), ball(q, (0, -.050, -.050), (.055, .050, .050)), .04)); wave = an * 40 + 3 * fbm(p, 14, 3, 2); d = d - .0042 * (np.abs(np.sin(wave * .5)) ** .6 - .5) - .0015 * np.sin(wave * 3.1)
        line = (q[:, 2] - .030 - (q[:, 1] - .030) * .80 - .010 * np.abs(q[:, 0]) / .08 + .004 * np.sin(an * 23)) / 1.28; return np.minimum(smax(smax(d, line, .012), -.094 - q[:, 1], .01) * BIG * .8, loose_(p))
    return closed(f, (-.16, 1.62, -.16), (.16, 1.99, .20), .0032, 'hair', ['head'], 1300, 1.05, keep=4)
def make_bun():
    """Wound three times round itself; the wax has found it, and one cannot say which holds the other."""
    L = [[(math.sin(a) * .038, 1.972, BUN[2] + .012 + math.cos(a) * .036, .011), (math.sin(a) * .066, 1.950, BUN[2] + math.cos(a) * .066, .0100), (math.sin(a) * .080, 1.925 - l * .5, BUN[2] + math.cos(a) * .080, .0072), (math.sin(a) * .081, 1.922 - l, BUN[2] + math.cos(a) * .081, .0095)] for a, l in ((.35, .055), (1.5, .030), (2.7, .070), (3.6, .040), (4.6, .060), (5.6, .020))]; B = wax.Beads(*strands(L, .004), .006)
    cand = lambda p: smin(smax(limb(p, (0, 1.93, -.060), TOP - V(0, .006, 0), .044, .035), p[:, 1] - TOP[1] - .006 * np.sin(np.arctan2(p[:, 0], p[:, 2] + .05) * 2), .008), ball(p, (0, 1.970, -.060), (.050, .016, .050)), .02); wx = lambda p: smin(cand(p), B(p), .014)
    def f(p):
        q = p - BUN; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); coil = np.full(len(p), 9., np.float32)
        for k, (R, y, w) in enumerate(((.048, -.020, .030), (.040, .010, .027), (.022, .032, .024))): c = np.hypot(r - R, q[:, 1] - y - .010 * np.sin(a + k * 2)) - w; coil = smin(coil, c - .0030 * np.sin(a * 9 + np.arctan2(q[:, 1] - y, r - R) * 3 + k) - .0010 * np.sin(a * 27 + np.arctan2(q[:, 1] - y, r - R) * 9), .003)
        return np.minimum(coil, smax(wx(p), -ball(p, TOP + V(0, .008, 0), (.025, .020, .025)), .006))
    K = lambda q: np.stack([smooth(.003, -.002, wx(q)), smooth(.060, .015, np.linalg.norm(q - TOP, axis=1)), 0 * q[:, 0], 0 * q[:, 0]], 1); return closed(f, BUN - V(.13, .10, .13), V(.13, 2.06, .06), .0032, 'bun', ['head'], 1180, 1.1, mask=K)
PC, PD = BUN + V(0, .004, .0), norm(V(1, .20, -.22))
def make_pencil():
    R = frame_(PD, V(0, 0, 1))
    def f(p): q = (p - PC) @ R; t = -q[:, 1]; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]) * np.cos(np.mod(a, pi / 3) - pi / 6); return np.maximum(r - np.interp(t, [-.170, -.135], [.0012, .0085]), np.maximum(-.170 - t, t - .135)) * .9
    return closed(f, PC - .19, PC + .19, .0024, 'pencil', ['head'], 90, 1.0, mask=lambda v: np.stack([(-((v - PC) @ R)[:, 1] < -.138) * 1., (-((v - PC) @ R)[:, 1] < -.160) * 1., (-((v - PC) @ R)[:, 1] > .118) * 1., 0 * v[:, 0]], 1))
def make_glasses():
    q = np.linspace(0, 2 * pi, 26); L = [[(*out((s * .0315 + math.cos(a) * .0232, -.004 + math.sin(a) * .0195, .1085 - .10 * max(abs(s * .0315 + math.cos(a) * .0232) - .035, 0) * 3)), .0036) for a in q] for s in (-1, 1)] + [[(*out(c), .0034) for c in ((-.0095, -.002, .1090), (0, .003, .1150), (.0095, -.002, .1090))]] + [[(*out(c), .0032) for c in ((s * .0545, .002, .1035), (s * .080, .004, .060), (s * .0875, .004, -.004), (s * .088, -.016, -.022))] for s in (-1, 1)]
    B = wax.Beads(*strands(L, .0022), .0012, 4); c = out((0, 0, .06)); return closed(B, c - V(.14, .06, .14), c + V(.14, .06, .13), .0020, 'glasses', ['head'], 640, .8, keep=5)
def make_collar():
    """Round, starched, a jet brooch where it meets."""
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] - .004); r = np.hypot(p[:, 0], (p[:, 2] - .004) * .98); R = .074 + .75 * np.clip(1.606 - p[:, 1], 0, .1); front = np.abs(a); low = 1.532 + .012 * np.sin(np.clip(front, 0, pi) * 1.0) + .030 * smooth(.22, .04, front) + .030 * smooth(1.7, 2.6, front); return smax(np.abs(r - R - .003) - .0042, np.maximum(low - p[:, 1], p[:, 1] - 1.610), .004) * .85
    return [closed(f, (-.17, 1.50, -.15), (.17, 1.63, .17), .0030, 'collar', None, 420, 1.0), closed(lambda p: np.minimum(ball(p, (0, 1.566, .114), (.0170, .0205, .009)), np.hypot(np.hypot(p[:, 0] / 1.0, (p[:, 1] - 1.566) * .83) - .0185, p[:, 2] - .112) - .0034), (-.03, 1.53, .09), (.03, 1.60, .13), .0018, 'brooch', ['chest'], 120, 1.2)]
def w_collar(v): a = smooth(1.555, 1.61, v[:, 1]) * .8; return two({'chest': 1 - a, 'neck': a})
def make_watch():
    """The school's time, on her chest, a quarter to four."""
    o = J['chain']; c = o + V(0, -.12, .024); top = [o + V(-.085, .115, -.060), o + V(-.062, .050, .002), o + V(-.028, -.040, .020), o + V(0, -.092, .022)]; oth = [o + V(.050, .115, -.040), o + V(.046, .050, .008), o + V(.022, -.040, .020), o + V(0, -.092, .022)]; Ls = []
    for l in (top, oth): P_, _ = strands([[(*x, .01) for x in l]], .0085); Ls.append(P_)
    P_ = np.concatenate(Ls); links = wax.Beads(P_, np.where(np.arange(len(P_)) % 2, .0058, .0040), .0010, 3)
    def f(p): q = p - c; q = np.stack([q[:, 0], q[:, 1], q[:, 2] + .10 * q[:, 1]], 1); r = np.hypot(q[:, 0], q[:, 1]); d = smax(r - .0300, np.abs(q[:, 2]) - .0085, .005); d = smax(d, -np.maximum(r - .0245, .0055 - q[:, 2]), .001); d = np.minimum(d, np.hypot(np.hypot(q[:, 0], q[:, 1] - .036) - .0070, q[:, 2]) - .0026); return np.minimum(d, links(p))
    return closed(f, o + V(-.12, -.17, -.09), o + V(.09, .15, .06), .0021, 'watch', None, 620, .9, keep=3, mask=lambda v: np.stack([(np.hypot(v[:, 0] - c[0], v[:, 1] - c[1]) < .0245) & (v[:, 2] > c[2] + .002), v[:, 0] - c[0] + .5, v[:, 1] - c[1] + .5, 0 * v[:, 0]], 1))
def w_watch(v): a = smooth(J['chain'][1] + .06, J['chain'][1] - .02, v[:, 1]); return two({'chest': 1 - a, 'chain': a})

# ------------------------------------------------------------------------------------------------ what she carries: the pointer, the register, the landing lamp
def make_pointer():
    def f(p):
        t = (p - RF) @ D0; q = p - RF - t[:, None] * D0; r = np.linalg.norm(q, axis=1); R = np.interp(t, [-.19, -.178, -.160, -.145, -.10, .10, .20, .90, .905, .925, .93, .975, .985], [.010, .021, .022, .014, .0165, .0165, .0175, .0125, .0165, .0165, .0125, .0110, .006]); R = R + .0020 * np.sin(t * 380) * (np.abs(t + .118) < .017); return np.maximum((r - R) * .8, np.maximum(-.19 - t, t - .985))
    return closed(f, RF - V(.13, .86, .13), RF + V(.08, .20, .53), .0030, 'pointer', ['weapon'], 520, .75, mask=lambda v: np.stack([((v - RF) @ D0 + .2) / 1.2] * 4, 1))
BK = J['book'].copy(); HG = J['cover'].copy()
def make_book():
    def f(p):
        q = p - BK; lea = np.minimum(box(q, (-.0160, 0, 0), (.0042, .168, .116), .002), smax(box(q, (0, 0, .110), (.0185, .168, .0075), .006), -box(q, (.012, 0, .100), (.012, .2, .008), .001), .002)); band = np.minimum.reduce([box(q, (-.001, y, .1175), (.0190, .006, .0040), .002) for y in (-.11, -.04, .04, .11)])
        wav = .0016 * np.sin(q[:, 2] * 40 + 1) + .0010 * np.sin(q[:, 1] * 22); pg = box(q, (0, 0, -.004), (.0118, .158, .107), .0015) - wav * (q[:, 0] > 0); pg = smax(pg, -(np.abs(np.mod(q[:, 0] * 900, 2 * pi) - pi) * .0012 - .0005 + 9 * (np.maximum(np.abs(q[:, 1]) - .157, np.abs(q[:, 2] + .004) - .106) < 0)), .0005); return np.minimum(np.minimum(lea, band), pg)
    rib = wax.Beads(*strands([[(*(BK + V(.0135, .158, .080)), .0050), (*(BK + V(.0150, .0, .076)), .0045), (*(BK + V(.0140, -.165, .074)), .0050), (*(BK + V(.012, -.20, .070)), .0050), (*(BK + V(.018, -.235, .074)), .0058)]], .003), .002); g = lambda p: np.minimum(f(p), rib(p))
    return closed(g, BK - V(.03, .26, .13), BK + V(.03, .18, .14), .0024, 'book', ['book'], 560, 1.25, keep=3, mask=lambda v: np.stack([(np.maximum(np.abs(v[:, 1] - BK[1]) - .1595, np.abs(v[:, 2] - BK[2] + .004) - .1085) < 0) & (v[:, 0] > BK[0] - .0116), smooth(.003, .001, rib(v)), 0 * v[:, 0], 0 * v[:, 0]], 1))
def shut(p):          # from where the cover lies open to where it is when the book is shut
    q = p - HG; a = .052; x = np.stack([-(q[:, 0] - a * q[:, 2]), q[:, 1], -(q[:, 2] + a * q[:, 0])], 1); return x + (HG - BK)
def make_cover():
    f = lambda p: np.minimum(box(shut(p), (.0155, 0, 0), (.0042, .168, .116), .002), np.minimum(box(shut(p), (.0205, .055, 0), (.0016, .036, .066), .001), smax(np.minimum(box(shut(p), (.0190, .1400, -.0880), (.0030, .0285, .0285), .001), box(shut(p), (.0190, -.1400, -.0880), (.0030, .0285, .0285), .001)), (.215 - np.abs(shut(p)[:, 1]) + shut(p)[:, 2]) * .7 - .0 , .001)))
    return closed(f, HG + V(-.03, -.19, -.02), HG + V(.04, .19, .25), .0024, 'cover', ['cover'], 220, 1.1, keep=4, mask=lambda v: np.stack([shut(v)[:, 0] < .0125, (np.abs(shut(v)[:, 1] - .055) < .0365) & (np.abs(shut(v)[:, 2]) < .0665) & (shut(v)[:, 0] > .0198), shut(v)[:, 1] - .5 * 0 + .5, shut(v)[:, 2] + .5], 1).astype(float))
LP = J['lamp'].copy()
def make_lamp():
    ys = [0, .092, .096, .112, .125, .150, .176, .186, .190, .352, .357, .368, .410, .420]; ro = np.array([(.095, .012), (.100, .026), (.115, .030), (.124, .040), (.130, .058), (.150, .072), (.172, .122), (.181, .130), (.186, .126), (.1865, .070)]); ft = np.array([(.352, .080), (.356, .098), (.366, .112), (.378, .116), (.398, .108), (.408, .122), (.420, .122), (.4205, .0)])
    def f(p):
        q = p - LP; t = -q[:, 1]; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); R = np.interp(t, ro[:, 0], ro[:, 1]) + .0030 * np.cos(a * 12) * smooth(.150, .172, t) * smooth(.183, .178, t); hood = smax((r - R) * .62, np.maximum(ro[0, 0] - t, t - .186), .002); hood = np.maximum(hood, -np.maximum(np.maximum(r - .118, .172 - t), 0 * r - 1) * 1.0)
        vent = np.minimum.reduce([ball(np.stack([r, t, np.angle(np.exp(1j * (a - k * pi / 4))) * .05], 1), (.056, .134, 0), (.012, .007, .010)) for k in range(8)]); hood = smax(hood, -vent, .002); F = np.interp(t, ft[:, 0], ft[:, 1]); foot = smax((r - F) * .7, np.maximum(.352 - t, t - .420), .002)
        bars = np.minimum.reduce([path(np.stack([r, t, np.angle(np.exp(1j * (a - k * pi / 3 - .3))) * .105], 1), [(.112, .178, 0), (.1115, .268, 0), (.106, .364, 0)], [.0060, .0052, .0060], .002) for k in range(6)]); hoop = np.hypot(r - .1125, t - .268) - .0045
        ring = np.hypot(np.hypot(q[:, 0], q[:, 1] + .046) - .046, q[:, 2]) - .0075; neck_ = limb(p, LP + V(0, -.086, 0), LP + V(0, -.102, 0), .012, .014); return np.minimum.reduce([hood, foot, bars, hoop, ring, neck_])
    g = np.array([(.180, .064), (.200, .076), (.235, .089), (.290, .092), (.330, .084), (.362, .070)])
    def gl(p): q = p - LP; t = -q[:, 1]; r = np.hypot(q[:, 0], q[:, 2]); return smax((r - np.interp(t, g[:, 0], g[:, 1])) * .8, np.maximum(.180 - t, t - .362), .003)
    return [closed(f, LP - V(.14, .43, .14), LP + V(.14, .02, .14), .0030, 'lamp', ['lamp'], 1650, .85, keep=3), closed(gl, LP - V(.11, .38, .11), LP + V(.11, -.16, .11), .0045, 'glass', ['lamp'], 300, .5)]
def make_boot(s):
    C = J['foot' + s]; h = lambda q: smin(smin(smin(limb(q, C + V(0, .150, .008), C + V(0, .02, -.01), .050, .044), limb(q, C + V(0, .02, -.01), C + V(0, -.035, -.045), .042, .040), .03), limb(q, C + V(0, -.044, .02), C + V(0, -.056, .135), .042, .034), .03), ball(q, C + V(0, -.054, .150), (.036, .032, .042)), .02)
    def f(q): t = q[:, 1]; d = h(q); lace = np.minimum.reduce([limb(q, C + V(-.018, y, z), C + V(.018, y + .012, z), .0032, .0032) for y, z in ((-.016, .066), (.004, .050), (.026, .044), (.050, .050), (.074, .054))]); return smax(np.minimum(np.minimum(d, lace), smax(d - .006, t - .017, .002)), .003 - t, .003)
    return closed(f, C - V(.09, .11, .12), C + V(.09, .20, .23), .0038, 'boot' + s, ['foot' + s], 360, .7)

GROUP = dict(collar=['collar', 'brooch'], lamp=['lamp', 'glass'])
MAKE = dict(skirt=make_skirt, apron=make_apron, bib=make_bib, blouse=make_blouse, knit=make_knit, sleeveL=lambda: make_sleeve('L'), sleeveR=lambda: make_sleeve('R'), armL=make_armL, armR=make_armR, head=make_head, hair=make_hair, bun=make_bun, pencil=make_pencil, glasses=make_glasses, collar=make_collar, watch=make_watch, pointer=make_pointer, book=make_book, cover=make_cover, lamp=make_lamp, bootL=lambda: make_boot('L'), bootR=lambda: make_boot('R'))
W = dict(skirt=w_skirt, apron=w_skirt, bib=w_torso, blouse=w_torso, knit=w_torso, sleeveL=w_sleeve('L'), sleeveR=w_sleeve('R'), armL=w_arm('L'), armR=w_arm('R'), head=w_head, collar=w_collar, watch=w_watch)
PART = dict(nobody=1)
def loose(tag, v): return .35 * smooth(.62, .05, v[:, 1]) if tag in ('skirt', 'apron') else 0 * v[:, 1]
def put(p):
    for q in (p if isinstance(p, list) else [p]): w, q.weights = q.weights, None; pickle.dump(q, open(f'{T}/{q.tag}.pkl', 'wb')); q.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
CHARTS = dict(skirt=10, apron=4, bib=2, knit=26, blouse=6, book=16, cover=12, lamp=26, glass=4, glasses=16, watch=16, bun=8, pointer=6, pencil=4)
def pieces():
    P_ = [get(k) for g in MAKE for k in GROUP.get(g, [g])]
    for p in P_: p.charts = CHARTS.get(p.tag, 7)
    return P_

# ------------------------------------------------------------------------------------------------ paint
CHALK = V(.60, .615, .605)
def blots(x, y, seed, n, lo, hi_, r0, r1):
    """Drops of ink: how much of it is at (x, y), with splashes."""
    g = np.random.default_rng(seed); out_ = np.zeros(len(x), np.float32)
    for _ in range(n):
        c = g.uniform(lo, hi_); r = g.uniform(r0, r1) * g.uniform(.4, 1); a = np.arctan2(y - c[1], x - c[0]); d = np.hypot(x - c[0], y - c[1]); R = r * (1 + .10 * np.sin(a * 2 + c[0] * 90) + .07 * np.sin(a * 3 + c[1] * 70) + .035 * np.sin(a * 11 + c[0] * 50)); out_ = np.maximum(out_, smooth(1, .86, d / R) * lerp(.75, 1, smooth(.6, .95, d / R)))
        for _ in range(3): q = c + g.normal(0, r * 1.6, 2); rr = r * g.uniform(.08, .22); out_ = np.maximum(out_, smooth(rr, rr * .7, np.hypot(x - q[0], y - q[1])))
    return out_
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; ink = V(.0055, .0075, .0200)
    s.wool(('skirt',), dark=(.0130, .0200, .0340), base=(.0400, .0590, .0920), light=(.0600, .0860, .1280), crest=(.150, .185, .225), mud=.30, dust=.35, stain=.3); b = s.on('skirt'); p = s.P[b]; y = p[:, 1]
    br = np.exp(-((y - .128) / .0075) ** 2) + np.exp(-((y - .098) / .0075) ** 2); s.col[b] = mix(s.col[b], V(.004, .006, .010), sat(br) * .7); wet = smooth(.22, .07, y + .10 * (fbm(p, (7, 2, 7), 12, 3) - .5)); s.col[b] = mix(s.col[b], s.col[b] * .42, wet * .8); s.rough[b] = lerp(s.rough[b], .36, wet * .8)
    q = np.linalg.norm((p - V(-.26, .92, .10)) * V(1, .7, 1), axis=1); s.col[b] = mix(s.col[b], CHALK * .8, smooth(.15, .03, q) * smooth(.40, .62, fbm(p, (24, 9, 24), 8, 3)) * .75)          # where she wipes her hand
    s.linen(('apron', 'bib'), dark=(.205, .200, .180), light=(.455, .445, .405), dirt=.30); b = s.on('apron', 'bib'); p = s.P[b]; m = s.K[b]; x, y = np.arctan2(p[:, 0], p[:, 2]) * .27, p[:, 1]
    st = smooth(.05, .0, np.abs(m[:, 0] - .62)); s.col[b] = mix(s.col[b], s.col[b] * .62, st * .5); s.h[b] -= .0012 * st
    I = blots(x, y, 5, 15, (-.27, .30), (.24, 1.06), .012, .040); I = np.maximum(I, blots(x, y, 9, 2, (.02, .60), (.16, .86), .055, .070)); bl = smooth(.30, .9, I); s.col[b] = mix(s.col[b], ink * lerp(1.0, 2.6, fbm(p, 30, 5, 2))[:, None], bl * .93); s.rough[b] = lerp(s.rough[b], .6, bl)
    for cx, cy, r, k in ((-.155, .845, 1.0, .75), (.105, .955, .9, .6), (-.06, .50, .85, .55)):          # hands, in chalk, some of them hers
        u, w = (x - cx) / r, (y - cy) / r; d = np.hypot(u / .034, w / .036) - 1; d = d * .034
        for i in range(4): a = -.36 + i * .24; ex, ey = math.sin(a) * .088, math.cos(a) * .088; t = sat((u * ex + w * ey) / (ex * ex + ey * ey)); d = np.minimum(d, np.hypot(u - t * ex, w - t * ey) - .0092)
        t = sat((u * -.062 + w * .022) / (.062 ** 2 + .022 ** 2)); d = np.minimum(d, np.hypot(u + t * .062, w - t * .022) - .0100); s.col[b] = mix(s.col[b], CHALK * 1.25, smooth(.004, -.004, d) * smooth(.30, .55, fbm(p, 60, 3, 2)) * k)
    for x0, x1, y0, y1 in ((-.235, -.100, .735, .885),):          # a pocket
        d = np.maximum(np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1)); ln = smooth(.0045, .001, np.abs(d)); s.col[b] = mix(s.col[b], s.col[b] * .45, ln * .8); s.h[b] += .003 * smooth(.001, -.002, d)
    wk = smooth(.42, .20, y + .16 * (fbm(p, (12, 4, 12), 6, 3) - .5)); s.col[b] = mix(s.col[b], V(.085, .070, .050), wk * .72)
    s.linen(('blouse', 'collar'), dark=(.21, .215, .21), light=(.52, .53, .52), dirt=.15)
    grey = dict(dark=(.030, .032, .036), base=(.112, .116, .124), light=(.165, .170, .178), crest=(.33, .335, .345)); s.wool(('knit',), **grey, dust=.2, stain=.25); s.wool(('sleeveL', 'sleeveR'), **grey, dust=.2)
    b = s.on('knit'); p = s.P[b]; bt = s.K[b, 0] > .5; k = np.where(b)[0][bt]; s.col[k] = V(.055, .036, .022) * lerp(.6, 1.5, smooth(-.4, .5, s.fine[k]))[:, None]; s.rough[k] = .35
    # knitted: rows of small vees, and chalk caught in what stands up
    b = s.on('knit', 'sleeveL', 'sleeveR'); p = s.P[b]; an = np.arctan2(p[:, 0], p[:, 2]) * 46; v_ = np.sin((p[:, 1] * 190 + np.abs(np.mod(an, 1) - .5) * 1.6) * 2 * pi * .62); s.h[b] += v_ * .0009; s.col[b] *= lerp(.86, 1.10, sat(v_ * .5 + .5))[:, None]
    near = np.minimum(np.linalg.norm(p - J['foreR'], axis=1), np.linalg.norm(p - J['foreL'], axis=1)); ch = smooth(.24, .08, near) * smooth(.36, .62, fbm(p, 17, 31, 3)); ch = np.maximum(ch, smooth(.60, .78, fbm(p, 8, 77, 3)) * smooth(-.05, .10, p[:, 2]) * .8); s.col[b] = mix(s.col[b], CHALK, ch * lerp(.25, .85, smooth(-.4, .5, s.mid[b])))
    b = s.on('knit'); p = s.P[b]; d = np.max(np.abs((p - V(.205, 1.06, .115)) * V(.8, 1, .8)), 1); s.col[b] = mix(s.col[b], V(.050, .062, .085) * lerp(.7, 1.3, fbm(p, 60, 2, 2))[:, None], smooth(.040, .036, d) * .85)          # darned in the wrong blue
    def waxen(b, tint=(.90, .94, 1.0)): p = s.P[b]; run = fbm(p, (60, 9, 60), 12, 3); big_ = fbm(p, 9, 30, 3); x = .66 + (run - .5) * .22 + (big_ - .5) * .30 + s.mid[b] * .36 + s.fine[b] * .20 + s.big[b] * .2 - smooth(.8, .25, s.ao[b]) * .36; s.rough[b] = lerp(.30, .46, run); return WAX(x) * lerp(1, V(*tint), .7)
    # the arms: wax, and over it the chalk of eleven years, thick at the knuckles, thin where the sleeve has rubbed
    for t in 'LR':
        b = s.on('arm' + t); c = waxen(b); p = s.P[b]; A, E, C, d = arm(t); u = (p - E) @ d; k = smooth(.26, .58, fbm(p, (26, 26, 26), 8, 3) + .30 * smooth(.02, .20, u)) * smooth(-.9, .1, s.mid[b] + .3); c = mix(c, CHALK * lerp(.86, 1.12, fbm(p, 70, 4, 2))[:, None], k * .93); s.rough[b] = lerp(s.rough[b], .95, k); c = mix(c, c * V(.45, .42, .42), smooth(-.05, -.7, s.fine[b]) * .7)
        tip = smooth(.03, .075, np.linalg.norm(p - C, axis=1)) * smooth(.52, .66, fbm(p, 34, 19, 2)); c = mix(c, V(.018, .024, .060), tip * .65); s.col[b] = c
    b = s.on('head'); c = waxen(b, (.96, .95, .95)); p = s.P[b]; m = s.K[b]; q = local(p); sy = mirrored(q); c = mix(c, c * V(1.10, .70, .58), smooth(.034, .010, np.linalg.norm((sy - V(.046, -.028, .070)) * V(1, 1, .6), axis=1)) * .40); hol = np.exp(-((np.linalg.norm((sy - V(.031, -.004, .092)) * V(1, 1.2, .6), axis=1) - .018) / .008) ** 2); c = mix(c, V(.13, .075, .060), hol * .50)
    lips = np.exp(-(((np.abs(q[:, 1] + .067) - .006) / .0045) ** 2)) * smooth(.024, .015, sy[:, 0]) * smooth(.07, .085, q[:, 2]); c = mix(c, V(.27, .100, .080), lips * .60); c = mix(c, V(.012, .006, .005), m[:, 0] * .92); c = mix(c, V(.66, .58, .42), m[:, 2] * .30)
    ed = np.linalg.norm((sy - V(.0300, -.0025, .0890))[:, :2], axis=1); ec = lerp(V(.56, .52, .46), V(.075, .115, .165), smooth(.0076, .0066, ed)[:, None]); ec = lerp(ec, V(.003, .003, .004), smooth(.0040, .0030, ed)[:, None]); c = mix(c, ec, m[:, 1]); s.rough[b] = lerp(s.rough[b], .08, m[:, 1]); s.col[b] = c; s.thin[b] = .30 * (1 - m[:, 1]) * (1 - m[:, 0])
    s.hair('hair', (.145, .150, .160), (.52, .53, .55)); s.hair('bun', (.135, .140, .150), (.49, .50, .52)); b = s.on('bun'); m = s.K[b]; c = waxen(b, (1, 1, 1)); s.col[b] = mix(s.col[b], mix(c, V(.78, .46, .18), m[:, 1] * .6), m[:, 0]); s.glow[b] = m[:, 1] * m[:, 0] * .5; s.thin[b] = m[:, 0] * .4; s.rough[b] = lerp(.62, .34, m[:, 0])
    b = s.on('pencil'); m = s.K[b]; c = np.broadcast_to(V(.42, .026, .018), (int(b.sum()), 3)).copy() * lerp(.6, 1.2, smooth(-.5, .4, s.mid[b]))[:, None]; c = mix(c, V(.42, .27, .14), m[:, 0]); c = mix(c, V(.012, .012, .014), m[:, 1]); s.col[b] = mix(c, V(.30, .22, .09), m[:, 2]); s.rough[b] = .4
    def brass(on, c0=(.060, .040, .013), c1=(.40, .265, .080)): p = s.P[on]; w = smooth(-.2, .6, s.mid[on]) * .5 + smooth(.0, .6, s.fine[on]) * .6 + .28; g = fbm(p, 24, 3, 3); s.col[on] = lerp(V(*c0), V(*c1), sat(w * lerp(.5, 1.3, g))[:, None]); s.metal[on] = .9; s.rough[on] = lerp(.24, .48, g)
    brass(s.on('glasses')); brass(s.on('watch')); b = s.on('watch'); m = s.K[b]; k = np.where(b)[0][m[:, 0] > .5]; u, w = (m[m[:, 0] > .5, 1] - .5), (m[m[:, 0] > .5, 2] - .5); c = np.broadcast_to(V(.56, .54, .47), (len(k), 3)).copy(); r = np.hypot(u, w); an = np.arctan2(u, w); tick = (np.cos(an * 12) > .82) & (r > .0165) & (r < .021)
    def hand_(a, l): t = sat((u * math.sin(a) + w * math.cos(a)) / l); return np.hypot(u - t * l * math.sin(a), w - t * l * math.cos(a)) < .0014
    c[tick | hand_(math.radians(270), .017) | hand_(math.radians(112), .011)] = V(.012, .012, .016); s.col[k] = c; s.metal[k] = 0; s.rough[k] = .25
    s.flat(('brooch',), (.010, .010, .013), .14); b = s.on('brooch'); rim = np.hypot(s.P[b, 0], (s.P[b, 1] - 1.566) * .83) > .0155; brass(np.where(b)[0][rim])
    s.wood(('pointer',), (.26, .165, .080), (.52, .36, .190), grain=(120, 14, 60), r=.42); b = s.on('pointer'); t = s.K[b, 0] * 1.2 - .2; k = np.where(b)[0]; s.col[b] = mix(s.col[b], V(.060, .034, .016), smooth(.10, .02, np.abs(t)) * .65); fe = (t > .902) & (t < .928); brass(k[fe]); s.col[b] = mix(s.col[b], CHALK, smooth(.93, .96, t) * .9 + smooth(.55, .9, t) * smooth(.45, .7, fbm(s.P[b], 30, 3, 3)) * .5 * (~fe))
    # the register
    clothy = lambda p: V(.0140, .0260, .0250) * lerp(.6, 1.5, fbm(p, 40, 3, 3))[:, None]; b = s.on('book'); p = s.P[b]; q = p - BK; m = s.K[b]; c = clothy(p); c = mix(c, V(.115, .020, .014) * lerp(.7, 1.3, fbm(p, 30, 8, 3))[:, None], (q[:, 2] > .088) * 1.); c = mix(c, V(.10, .085, .060), smooth(.15, .7, s.fine[b]) * .6)
    y, z = q[:, 1], .102 - q[:, 2]; face = q[:, 0] > .009; paper = np.broadcast_to(V(.56, .50, .385), p.shape).copy() * lerp(.80, 1.10, fbm(p, 14, 2, 3))[:, None]; edge = np.maximum(np.abs(y) - .10, np.abs(q[:, 2] + .004) - .06); paper = mix(paper, V(.33, .245, .140), smooth(.0, .055, edge + .02 * fbm(p, 30, 4)) * .6); paper = mix(paper, V(.24, .19, .12), (~face) * smooth(-.2, .4, np.sin(q[:, 0] * 900)) * .55)
    rows = np.arange(10); g = np.random.default_rng(4); wr = np.zeros(len(p)); red = smooth(.0026, .0014, np.abs(z - .040)) * 1.; rul = np.zeros(len(p))
    for i in rows:
        y0 = .125 - i * .0265; rul = np.maximum(rul, smooth(.0014, .0007, np.abs(y - y0 + .009))); n = g.uniform(.055, .100); hgt = .0050 * np.sin(z * lerp(560, 760, g.random()) + i) + .0032 * np.sin(z * 263 + i * 2) + .004 * (np.sin(z * 101 + i) > .82); wr = np.maximum(wr, smooth(.0022, .0010, np.abs(y - y0 - hgt * .9)) * (z > .050) * (z < .050 + n) * (np.sin(z * 118 + i * 1.7) > -.86))
        if i < 9: a, h = z - .183, y - y0; tk = np.minimum(np.hypot(a - sat((a * .006 - h * .007) / 8.5e-5) * .006, h + sat((a * .006 - h * .007) / 8.5e-5) * .007), 9); t2 = sat(((a - .006) * .012 + (h + .007) * .018) / 4.68e-4); tk = np.minimum(tk, np.hypot(a - .006 - t2 * .012, h + .007 - t2 * .018)); red = np.maximum(red, smooth(.0026, .0014, tk))
    paper = mix(paper, V(.10, .17, .27), rul * face * .75); paper = mix(paper, V(.012, .014, .034), wr * face * .94); paper = mix(paper, V(.45, .030, .022), red * face * .9); c = mix(c, paper, m[:, 0]); c = mix(c, V(.42, .022, .016), m[:, 1]); s.col[b] = c; s.rough[b] = lerp(.55, .9, m[:, 0])
    b = s.on('cover'); p = s.P[b]; m = s.K[b]; y, z = m[:, 2] - .5, m[:, 3] - .5; c = clothy(p); cor = (np.abs(y) - z > .218) | (z > .092); c = mix(c, V(.115, .020, .014) * lerp(.7, 1.3, fbm(p, 30, 8, 3))[:, None], cor * 1.); lab = np.broadcast_to(V(.52, .46, .34), p.shape).copy(); w = np.maximum(smooth(.0030, .0014, np.abs(y - .064 - .0065 * np.sin(z * 420) - .003 * np.sin(z * 190))) * (np.abs(z) < .050), smooth(.0024, .0012, np.abs(y - .038 - .0035 * np.sin(z * 600))) * (np.abs(z) < .032)); frm = smooth(.0022, .0010, np.abs(np.maximum(np.abs(y - .055) - .030, np.abs(z) - .060)))
    lab = mix(lab, V(.012, .014, .034), np.maximum(w, frm * .8)); c = mix(c, lab, m[:, 1]); ins = np.broadcast_to(V(.44, .385, .285), p.shape).copy() * lerp(.75, 1.1, fbm(p, 12, 6, 3))[:, None]; pl = (np.abs(y - .03) < .055) & (np.abs(z) < .055); ins = mix(ins, V(.030, .050, .075), (pl & ((np.abs(np.abs(y - .03) - .050) < .003) | (np.abs(np.abs(z) - .050) < .003) | (np.abs(np.hypot(y - .035, z) - .024) < .003))) * .8); s.col[b] = mix(c, ins, m[:, 0]); s.rough[b] = lerp(.58, .9, m[:, 0])
    # the lamp off the landing: painted blue once, and brass where hands go
    s.steel(('lamp',), (.010, .014, .018), (.034, .046, .056), (.20, .19, .16), r=.46, rust=.7); b = s.on('lamp'); s.metal[b] *= .6; k = np.where(b)[0]; t = LP[1] - s.P[k, 1]; brass(k[(t < .100) | ((t > .404)) | (np.abs(t - .268) < .008)]); s.glass('glass')
    s.leather(('bootL', 'bootR'), (.0045, .0045, .0055), (.0130, .0125, .0145), (.060, .056, .052), .34, mud=.08); return s.done()
GREY = dict(skirt=(.12, .16, .24), apron=(.55, .54, .50), bib=(.55, .54, .50), blouse=(.6, .6, .6), knit=(.28, .29, .31), sleeveL=(.28, .29, .31), sleeveR=(.28, .29, .31), armL=(.65, .65, .64), armR=(.65, .65, .64), head=(.6, .5, .4), hair=(.4, .4, .42), bun=(.4, .4, .42), pencil=(.5, .05, .04), glasses=(.5, .35, .1), collar=(.6, .6, .6), brooch=(.05, .05, .05), watch=(.5, .35, .1), pointer=(.5, .35, .2), book=(.1, .16, .15), cover=(.1, .16, .15), lamp=(.1, .13, .16), glass=(.8, .5, .2), bootL=(.05, .05, .05), bootR=(.05, .05, .05))
CLIPS = [('idle', .5, 25), ('idle', .5, 115), ('idle', .5, 205), ('idle', .5, -60), ('walk', .2, 60), ('attack', .3, 40), ('attack', .6, 40), ('reach', .6, 30), ('summon', .8, 30), ('snuffout', .8, 40), ('hit', .1, 60), ('stuck', .5, 40), ('attack2', .5, 40), ('frenzy', .5, 40), ('kneel', 2.0, 30), ('sit', 1.0, 60), ('death', .7, 60), ('death', 1.7, 60)]
if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'sculpt':
        for k in (sys.argv[2].split(',') if len(sys.argv) > 2 else MAKE): p = MAKE[k](); put(p); print(k, [(len(q.f), q.v.min(0).round(2).tolist(), q.v.max(0).round(2).tolist()) for q in (p if isinstance(p, list) else [p])], flush=True)
        sys.exit()
    fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=2.05, size=int(os.environ.get('SIZE', 2048)), ship_size=1024, part=PART, loose=loose, grey=GREY)
