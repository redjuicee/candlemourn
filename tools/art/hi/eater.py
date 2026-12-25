"""The Sin-Eater: a long cloak of soot cloth, patched with whatever was given, its sour plum lining turned out at the front, the hem and the collar; a flat cap, bare feet, the maple bowl with what is in it, a blackthorn, a bag of bread, the lantern behind the hip.

    python3 tools/art/hi/eater.py make [part ...] | clay [part ...] | bake | paint | file | look        (tailor.py; as mourner.py)
"""
from faces import PALE, WEATHERED, alive, living
from tailor import *
PN = dict(hemFL=48, hemSL=100, hemBL=153, hemBR=207, hemSR=260, hemFR=312)
H = Hero('eater', 1.02, dx=.052, hx=.012, panels=PN, y2=.50); J = H.J; HR, HY = .205, .118

# ------------------------------------------------------------------------------------------------ what is sewn on: (u, v, wide, high in metres, turned by, stuff)
PATCH = dict(cape=[(.345, .47, .30, .25, 9, 1), (.615, .60, .33, .27, -8, 2), (.185, .60, .20, .24, -14, 3), (.805, .52, .23, .26, 11, 2), (.485, .84, .17, .13, 5, 4), (.44, .20, .13, .11, -16, 3)],
             hemFL=[(.60, .30, .15, .16, 6, 1), (.35, .62, .11, .13, -9, 3)], hemSL=[(.48, .42, .19, .17, -7, 3)], hemBL=[(.40, .30, .18, .21, 8, 2), (.66, .70, .14, .14, -10, 4)], hemBR=[(.55, .42, .20, .19, -5, 1)], hemSR=[(.45, .28, .18, .18, 9, 4)], hemFR=[(.42, .45, .16, .17, -8, 1), (.64, .22, .12, .13, 12, 2)])
SPAN = dict(cape=(1.5, 3.1, .60)); IDS = ['cape'] + list(PN)
def patches(name, u, v):
    """Which stuff lies on top there (0: the cloak's own) and how far it is to that patch's edge, metres."""
    w0, w1, L = SPAN.get(name, (.34, .62, .78)); W_ = lerp(w0, w1, v); kind = np.zeros(len(u), int); e = np.full(len(u), -1., np.float32)
    for i, (a, b, w, h, r, k) in enumerate(PATCH[name]):
        x, y = (u - a) * W_, (v - b) * L; r = math.radians(r); X, Y = x * math.cos(r) + y * math.sin(r), y * math.cos(r) - x * math.sin(r); X = X + .010 * np.sin(Y * 30 + i); Y = Y + .008 * np.sin(X * 26 + 2 * i); d = np.minimum(w / 2 - np.abs(X), h / 2 - np.abs(Y)); d = np.minimum(d, (w / 2 + h / 2 - np.abs(X) - np.abs(Y)) * .8 - .012); on = d > 0; kind[on] = k; e = np.where(on, d, np.maximum(e, d))
    return kind, e
def lift(name, u, v): k, e = patches(name, u, v); return .0055 * smooth(-.002, .004, e)

# ------------------------------------------------------------------------------------------------ cloth
RAD = ([-.1, .12, .35, .62, .88, .96, 1.02], [.50, .490, .440, .372, .300, .280, .25])
def wide_c(p): return M.torso_c(p / V(1.30, 1, 1.20)) * 1.15
def wide_hoop(p): y = p[:, 1]; q = np.sqrt(p[:, 0] ** 2 + (p[:, 2] / .87) ** 2) - np.interp(y, *RAD) + .030; return smax(smax(q * .85, y - 1.0, .03), -.05 - y, .01)
def body(): return H.body(lambda p: smin(wide_c(p), limb(M.sym(p), (.10, 1.50, -.012), (.262, 1.468, -.012), .085, .100), .05))
@H.part
def cloak():
    out = []; lay = [M.coll(wide_hoop, (-.56, -.08, -.50), (.56, 1.02, .50), .018), body()]; m, n = 34, 44
    for k in (1, 3, 5, 0, 2, 4):
        name, deg = list(PN.items())[k]; front = 'F' in name; a = np.linspace(-1, 1, n); t = np.linspace(0, 1, m); rs = np.random.default_rng(60 + k); half = 33 if front else 38; over = 0 if k % 2 else .020; warp = a + .13 * np.sin(a * 4.3 + k * 2.1) + .05 * np.sin(a * 9 + k); ph = rs.uniform(0, 6.28); folds = 1.7 + .4 * (k % 3); hem = .150 + .035 * front - .02 * ('B' in name); G = np.zeros((m, n, 3))
        for i in range(m): y = lerp(.970, hem, t[i]); amp = lerp(.006, .052, smooth(.0, .75, t[i])); r = np.interp(y, *RAD) + .012 + over + amp; th = np.radians(deg + a * half); r = r + amp * np.sin(warp * np.pi * folds + ph) + amp * .35 * np.sin(warp * np.pi * folds * 2.3 + ph * 2) + .03 * smooth(.55, 1, t[i]); G[i] = np.stack([np.sin(th) * r, np.full(n, y), np.cos(th) * r * .87], 1)
        pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, lay, frames=34, bend=5, stiffness=6, mass=.45, gap=.006); lay.append(thicken(G))
        def keep(u, v, P, k=k): q = np.stack([u * 5 + k * 7, 0 * u, 0 * u], 1); return (1 - v) - .015 - .085 * fbm(q, 1.0, 3 + k, 2) ** 1.6 - .045 * ridge(q, 2.6, 9 + k, 2) ** 4
        out += cloth('cloak', G, by=.012, keep=keep, tris=560, inner=120, weights=('panel', name), density=.88, lining=.35, extra=lambda u, v, P, k=k: np.full(len(u), (k + 1) / 8), ripple=lambda u, v, P, name=name: (fbm(P, (9, 5, 9), 60, 3) - .5) * .012 + lift(name, u, v))
    H.keep('cloak', lay[2:]); return out
@H.part
def cape():
    def keep(u, v, P): q = np.stack([np.cos(u * 6.283) * 4, np.sin(u * 6.283) * 4, 0 * u], 1); return (1 - v) - .012 - .085 * fbm(q, 1.3, 23, 2) ** 1.8 - .045 * ridge(q, 2.2, 29, 2) ** 5
    import cloth as C; plain = C.cloth
    def sewn(tag, G, **k): r = k.pop('ripple'); return plain(tag, G, ripple=lambda u, v, P: r(u, v, P) + lift('cape', u, v) + .007 * smooth(.068, .062, np.minimum(u, 1 - u)), **k)
    globals_ = H.cape.__func__.__globals__; globals_['cloth'] = sewn
    try: q, G = H.cape('cape', lambda back, side: .53 + .19 * back ** 1.3 + .07 * side, gap=17, y0=1.590, r0=.128, slope=(5, 32), lay=[body()] + H.lay('cloak'), tris=2600, inner=360, keep=keep, seed=52, folds=1.3, rows=38, cols=170, bend=18, lining=.32, sq=1.10)
    finally: globals_['cloth'] = plain
    H.keep('cape', G); return list(q)
@H.part
def collar():
    a = np.radians(np.linspace(-150, 150, 64)); R_ = [(1.500, .200), (1.545, .198), (1.590, .202), (1.628, .214), (1.654, .234), (1.660, .256)]; G = np.array([[(math.sin(t) * r * 1.04, y + .014 * math.sin(t * 3 + 1) * (y > 1.6) - .075 * smooth(1.8, 2.6, abs(t)) * (y > 1.53), -math.cos(t) * r * .92 - .008) for t in a] for y, r in R_])
    keep = lambda u, v, P: np.minimum(v, 1) * 0 + (1 - v) + .02 - .05 * smooth(.60, .8, fbm(np.stack([u * 12, 0 * u, 0 * u], 1), 1.0, 8, 2)); out = list(cloth('collar', G, by=.016, step=.005, keep=keep, tris=460, inner=330, weights=('cowl',), density=1.1, lining=.9, soften=1, outward=lambda v: v * [1, 0, 1], ripple=lambda u, v, P: (fbm(P, 11, 9, 3) - .5) * .014))
    p = M.cowl()[0]; p.v = (p.v - [0, 1.54, 0]) * [.84, 1, .90] + [0, 1.535, .010]; p.tag = 'scarf'; p.tris = 700; out.append(p); return out
@H.part
def trunk():
    def f(p): return np.maximum(wide_c(p) + .006 * np.sin(p[:, 1] * 55 + 2 * np.sin(polar(p) * 2)) * smooth(1.25, 1.0, p[:, 1]), p[:, 1] - 1.50) * .75
    v, m = sculpt(f, (-.31, .84, -.23), (.31, 1.54, .23), .005); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.006, -.006, np.abs(v[:, 0] + .01 * np.sin(v[:, 1] * 20)) - np.interp(v[:, 1], [.9, 1.05, 1.3, 1.5], [.075, .055, .085, .07])) * (v[:, 2] > 0); a = Piece(v, m, 'vest', None, K, 380, .75); a.weights = ('trunk',); out = [a]
    def b(p):
        r = np.sqrt((p[:, 0] / .228) ** 2 + (p[:, 2] / .180) ** 2) - 1; y = p[:, 1] - .975 - .014 * np.sin(polar(p) + 1); d = box(np.stack([r * .2, y, 0 * y], 1), (.02, 0, 0), (.011, .030, 1), .005); q = p - V(0, .982, .206); e = smax(np.maximum(np.maximum(np.abs(q[:, 0]) - .044, np.abs(q[:, 1]) - .040), np.abs(q[:, 2]) - .007), -np.maximum(np.abs(q[:, 0]) - .028, np.abs(q[:, 1]) - .025), .003); return np.minimum(d, e) * .8
    v, m = sculpt(b, (-.27, .90, -.23), (.27, 1.05, .23), .0038); out.append(Piece(v, m, 'belt', ['hips'], None, 260, .8)); return out

# ------------------------------------------------------------------------------------------------ limbs
@H.part
def limbs():
    EL, WR, SH = M.EL, M.WR, M.SH; d2 = norm(WR - EL); L = M.limbs(); out = []
    s = L[0]; s.push(np.full(len(s.v), .016)); s.tris = 340; s.density = .75; out += H.both(s)
    def fore(p):
        q = p - EL; t = q @ d2; r = q - t[:, None] * d2; u = norm(np.cross(d2, V(0, 0, 1))); h = np.arctan2(r @ np.cross(d2, u), r @ u); r = np.linalg.norm(r, axis=1); d = np.full(len(p), 9., np.float32)
        for t0, R, w in ((.030, .090, .034), (.072, .088, .030), (.108, .084, .026)): d = np.minimum(d, (np.hypot((r - R + .020) / .024, (t - t0 - .012 * np.sin(h + t0 * 30)) / w) - 1) * .022 - .003 * np.sin(h * 5 + t * 60))
        return np.minimum(d, smax(r - .076, np.abs(t - .03) - .08, .01)) * .75
    v, m = biggest(*sculpt(fore, (.38, 1.02, -.13), (.66, 1.34, .16), .0038)); out += H.both(Piece(v, m, 'rolled', ['foreL'], None, 330, .85))
    def arm(p): return smin(limb(p, EL + d2 * .06, EL + d2 * .14, .050, .050), limb(p, EL + d2 * .14, WR + d2 * .005, .050, .036), .02)
    v, m = sculpt(arm, (.36, .92, -.10), (.70, 1.34, .14), .005); out += H.both(Piece(v, m, 'arm', ['foreL'], None, 110, .8)); out += H.both(H.fist('hand', 500, cuff=False, k=1.06))
    x0 = .12 + H.hx
    def trouser(p):
        q = p - V(H.hx, 0, 0); d = smin(limb(q, (.10, .93, 0), (.112, .56, .015), .098, .076), limb(q, (.112, .56, .015), (.117, .415, .01), .074, .078), .03); d = d - .007 * np.sin(q[:, 1] * 62 + polar(q - V(.11, 0, 0)) * 2 + 1); y = q[:, 1]; r = np.hypot(q[:, 0] - .117, q[:, 2] - .010); d = smax(d, .375 - y, .008)
        for y0, R in ((.385, .080), (.425, .078)): d = np.minimum(d, (np.hypot((r - R + .012) / .020, (y - y0 - .008 * np.sin(polar(q - V(.117, 0, .01)) * 2 + y0 * 50)) / .023) - 1) * .018)
        return smax(d, -np.maximum(r - .056, y - .42), .004) * .8
    v, m = biggest(*sculpt(trouser, (.0, .34, -.13), (.26, 1.03, .14), .005)); q = Piece(v, m, 'trousers', None, None, 300, .55); q.weights = ('shank', 'L'); out += H.both(q)
    def foot(p):
        q = p - V(H.hx, 0, 0); d = tube(q, [(.117, .50, .010), (.119, .34, -.012), (.120, .20, -.012), (.120, .105, -.022)], [.050, .054, .038, .036], .03); d = smin(d, ball(q, (.120, .048, -.050), (.036, .046, .042)), .03); d = smin(d, limb(q, (.120, .075, -.010), (.126, .040, .090), .040, .030), .035); d = smin(d, limb(q, (.106, .030, .085), (.150, .026, .078), .026, .022), .02); d = np.minimum(d, 9); d = smin(d, ball(q, (.093, .100, -.016), .016), .012); d = smin(d, ball(q, (.149, .092, -.024), .016), .012)
        for k in range(5): xt, z1, r = .096 + .0175 * k + .002 * (k == 0), (.150, .152, .143, .132, .118)[k], (.0150, .0112, .0106, .0100, .0098)[k]; d = smin(d, tube(q, [(xt + .004, .030, .085), (xt, .030, z1 - .022), (xt, .016, z1)], [r, r * 1.05, r * .95], .004), .0035)
        return smax(d, -q[:, 1], .006) * .85
    v, m = biggest(*sculpt(foot, (.04, -.01, -.12), (.24, .48, .20), .0036)); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.140, .150, v[:, 2] + .008) * (v[:, 1] > .014) * 0; q = Piece(v, m, 'foot', None, K, 460, 1.0); q.weights = ('leg', 'L'); out += H.both(q); return out

# ------------------------------------------------------------------------------------------------ head
FACE, OWN = living((0, 1.656, .050), .113, 900, nose=1.15, wide=1.06, jaw=1.12, old=.9, smile=-.15, lids=.38, cheeks=.60, eye=.84)
@H.part
def head():
    out = [FACE()]
    def hair(p):
        a = M.sym(p); th = np.arctan2(p[:, 0], -p[:, 2]); d = smin(ball(p, (0, 1.672, -.004), (.108, .108, .112)), limb(p, (0, 1.64, -.070), (0, 1.545, -.105), .078, .048), .04); d = smin(d, limb(a, (.092, 1.668, .030), (.100, 1.575, .046), .032, .022), .02); d = smax(d, p[:, 2] - .050 + .55 * np.maximum(p[:, 1] - 1.665, 0) - .9 * np.maximum(1.65 - p[:, 1], 0) * (np.abs(p[:, 0]) > .06), .012); lock = np.sin(th * 13 + p[:, 1] * 26 + 1.5 * np.sin(p[:, 1] * 40)); return (d + .009 * lock * smooth(1.70, 1.58, p[:, 1]) + .004 * np.sin(th * 41 + p[:, 1] * 30)) * .7
    v, m = biggest(*sculpt(hair, (-.16, 1.45, -.18), (.16, 1.80, .12), .0036)); out.append(Piece(v, m, 'hair', ['head'], None, 560, .85)); return out
CAP = V(.010, 1.752, -.006)
def cap_frame(p): return wax.turn(p, CAP, pitch=9, roll=-7)
@H.part
def cap():
    """Eight pieces of tweed and a button, worn soft, pulled to one side."""
    def f(p):
        q = cap_frame(p); th = polar(q); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; R = .212 + .008 * np.sin(th * 2 + 1) - .010 * np.cos(th); seam = np.abs(np.sin(th * 4)); d = (np.sqrt((r / R) ** 2 + (np.where(y > 0, y / .074, y / .046)) ** 2) - 1) * .055; d = d + .0040 * smooth(.22, .0, seam) * smooth(.02, .10, r) * smooth(.205, .165, r) + smooth(.19, .15, r) * (.010 * np.exp(-((th - 2.2) / .5) ** 2 - ((r - .12) / .04) ** 2) + .007 * np.exp(-((th + 1.4) / .4) ** 2 - ((r - .14) / .03) ** 2)) - .0018 * np.sin(th * 5 + r * 60) * smooth(.12, .2, r)
        band = smax(np.abs(np.hypot(q[:, 0], q[:, 2] * .94) - .126) - .010, np.abs(y + .043) - .022, .005); d = smin(d, band, .008); d = smin(d, ball(q, (0, .078, 0), (.017, .010, .017)), .003)
        a = np.clip(th / 1.12, -1, 1); reach = .118 + .098 * np.maximum(1 - a ** 2, 0) ** .55; yp = -.036 - .20 * (r - .118) - 1.2 * np.maximum(r - .118, 0) ** 2 - .9 * q[:, 0] ** 2; peak = np.maximum(np.maximum((np.abs(y - yp) - .0065) * .85, r - reach), np.maximum(.108 - r, np.abs(th) - 1.12)); return np.minimum(d, peak) * .7
    v, m = biggest(*sculpt(f, CAP - V(.28, .18, .30), CAP + V(.28, .15, .30), .0038)); q = cap_frame(v.astype(np.float32)); r = np.hypot(q[:, 0], q[:, 2]); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.060, .025, np.abs(np.sin(polar(q) * 4)) * r / .2) * (q[:, 1] > -.012) * smooth(.012, .03, r); K[:, 1] = ((np.floor(polar(q) * 4 / np.pi) % 2) == 0) * (q[:, 1] > -.02); K[:, 2] = (q[:, 1] < -.048) * (r > .130) * (q[:, 2] > 0); K[:, 3] = smooth(.022, .018, r) * (q[:, 1] > .06); return [Piece(v, m, 'cap', ['head'], K, 1050, 1.2)]

# ------------------------------------------------------------------------------------------------ what is carried
def loaf_f(p, c, r, h):
    q = p - V(*c); th = polar(q); rr = np.hypot(q[:, 0], q[:, 2]); d = (np.sqrt((rr / (r * (1 + .04 * np.sin(th * 3 + 1)))) ** 2 + ((q[:, 1] - h * .38) / (h * .62)) ** 2) - 1) * h * .55; cut = np.minimum(np.abs(q[:, 0] + q[:, 2]), np.abs(q[:, 0] - q[:, 2])) * .707; return smax(d + .012 * np.exp(-(cut / (r * .13)) ** 2) * smooth(h * .5, h * .8, q[:, 1]) - .003 * noise(p, 60, 4), -q[:, 1], .006), cut
@H.part
def bowl():
    o = J['bowl']; out = []; yo = np.array([0, .004, .012, .030, .060, .095, HY]); ro = np.array([.066, .074, .082, .138, .178, .198, HR]); yi = np.array([.030, .034, .050, .080, .110, HY + .02]); ri = np.array([.0, .080, .140, .172, .188, .192])
    def f(p):
        q = p - o; r = np.hypot(q[:, 0], q[:, 2]); th = polar(q); y = q[:, 1] + .0022 * np.sin(th * 2 + 1); R = np.interp(y, yo, ro) + .0016 * np.sin(y * 420) * smooth(.03, .045, y); rim = HY - .010 * np.exp(-((th - .9) / .10) ** 2) - .006 * np.exp(-((th + 2.1) / .06) ** 2); d = np.maximum(np.maximum((r - R) * .72, -y), y - rim); d = smax(d, (np.interp(y, yi, ri) - r) * .72 * np.where(y > .030, 1, -9) + np.where(y > .030, 0, -.2), .004) if False else np.maximum(d, np.where(y > .030, (np.interp(y, yi, ri) - r) * .72, -1)); d = np.minimum(d, np.hypot((r - .196) * .9, y - rim + .001) - .0095); band = np.maximum(np.abs(r - R) - .0045, np.abs(y - .074) - .0095); return np.minimum(d, band * .8)
    v, m = biggest(*sculpt(f, o - V(.23, .02, .23), o + V(.23, .15, .23), .0036)); q = v - o; r = np.hypot(q[:, 0], q[:, 2]); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.0110, .0095, np.abs(q[:, 1] - .074)) * (r > np.interp(q[:, 1], yo, ro) - .002); K[:, 1] = (r < np.interp(q[:, 1], yo, ro) - .010) & (q[:, 1] > .028) & (q[:, 1] < HY - .012); K[:, 2] = smooth(HY - .012, HY - .002, q[:, 1]); out.append(Piece(v, m, 'bowl', ['bowl'], K, 1150, 1.2))
    def broth(p): q = p - o; r = np.hypot(q[:, 0], q[:, 2]); y = HY * .74 + .0028 * np.sin(r * 90) + .002 * np.sin(q[:, 0] * 50 + q[:, 2] * 31) + .010 * smooth(.168, .186, r); return np.maximum(np.abs(q[:, 1] - y) - .008, r - .184) * .8
    v, m = sculpt(broth, o - V(.2, 0, .2), o + V(.2, .13, .2), .0045); out.append(Piece(v, m, 'broth', ['bowl'], None, 190, 1.0))
    c = o + V(.050, HY * .52, -.040); v, m = biggest(*sculpt(lambda p: loaf_f(p, c, .088, .096)[0], c - .12, c + .13, .0036)); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.013, .006, loaf_f(v.astype(np.float32), c, .088, .096)[1]) * smooth(.04, .06, v[:, 1] - c[1]); out.append(Piece(v, m, 'bread', ['bowl'], K, 300, 1.0)); return out
@H.part
def bag():
    b = V(.352, .862, -.252); out = []
    def f(p): q = p - b; th = polar(q); d = smin(ball(q, (0, -.052, 0), (.084, .100, .128)), ball(q, (0, .050, 0), (.058, .050, .092)), .05); d = smin(d, (np.hypot((np.hypot(q[:, 0], q[:, 2] * .66) - .052) / .016, (q[:, 1] - .098) / .026) - 1) * .015, .015); d = d + .007 * np.exp(-((q[:, 1] - .062) / .010) ** 2) - .0075 * np.sin(th * 7 + q[:, 1] * 10) * smooth(-.06, .05, q[:, 1]) - .003 * np.sin(th * 3 + q[:, 1] * 60); return smax(d, -(np.maximum(np.hypot(q[:, 0], q[:, 2] * .66) - .044, .07 - q[:, 1])), .006) * .75
    v, m = biggest(*sculpt(f, b - V(.13, .19, .17), b + V(.13, .16, .17), .0038)); out.append(Piece(v, m, 'sack', ['bag'], None, 460, .9))
    def cord(p): q = p - b; r = np.hypot(q[:, 0] * 1.0, q[:, 2] * .66); d = np.hypot(r - .057, q[:, 1] - .062 - .006 * np.sin(polar(q) * 2)) - .0068; return np.minimum(d, tube(p, [b + V(-.052, .066, .01), b + V(-.070, .11, .02), b + V(-.085, .135, .045)], [.0065, .0065, .0065])) * .8
    v, m = biggest(*sculpt(cord, b - V(.13, .02, .12), b + V(.09, .16, .12), .0032), 1); out.append(Piece(v, m, 'cord', ['bag'], None, 170, .7))
    def end(p): q = p - b; d = tube(q, [(0, .04, -.010), (.008, .13, -.028), (.016, .19, -.048), (.02, .212, -.058)], [.050, .052, .046, .034], .02); cut = np.abs((q[:, 1] % .042) - .021); return (d + .006 * np.exp(-(cut / .005) ** 2) * (q[:, 0] > -.02) - .003 * noise(p, 60, 4)) * .8
    v, m = sculpt(end, b - V(.08, .02, .13), b + V(.10, .28, .08), .0036); K = np.zeros((len(v), 4), np.float32); q = v - b; K[:, 0] = smooth(.009, .004, np.abs((q[:, 1] % .042) - .021)) * (q[:, 0] > -.02) * (q[:, 1] > .09); out.append(Piece(v, m, 'bread', ['bag'], K, 200, .9)); return out + H.lamp(.90)
@H.part
def stick():
    """A blackthorn cut in a hedge nobody owned: knuckles all the way up, and the root of it for a head."""
    wob = lambda y: np.stack([.016 * np.sin(y * 6.0 + .5), y, .014 * np.sin(y * 4.3)], -1); kn = [(-.24, 1.0), (-.12, 3.1), (.13, .4), (.22, 4.4), (.34, 2.6), (.44, 5.3), (.55, 1.4), (.64, 3.6), (.73, .2), (.80, 4.8)]
    def f(p):
        y = p[:, 1]; c = wob(y); a = np.arctan2(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); r = np.hypot(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); R = np.interp(y, [-.34, .2, .86], [.0150, .0210, .0260]) + .0022 * np.sin(a * 3 + y * 14) + .0012 * np.sin(a * 7 - y * 30); d = np.maximum(r - R, np.maximum(-.33 - y, y - .92))
        for i, (h, t) in enumerate(kn): b = wob(np.array(h)); o = V(math.sin(t), .45, math.cos(t)); L = .024 + .014 * ((i * 3) % 4) / 3; d = smin(d, tube(p, [b, b + o * L * .8, b + o * L * 1.35], [.022, .0145, .0085]), .012); d = smin(d, ball(p, b, (.029, .017, .029)), .012)
        d = smin(d, smin(ball(p, (.010, .930, 0), (.056, .064, .054)), ball(p, (.056, .968, .010), (.036, .032, .033)), .03), .03); d = smin(d, smin(ball(p, (-.040, .905, .032), .032), ball(p, (-.012, .985, -.030), .030), .02), .02); d = smin(d, ball(p, (.022, .888, -.044), .022), .015); return (d + .003 * np.sin(p[:, 0] * 130 + 2 * np.sin(p[:, 2] * 90) + p[:, 1] * 60) * smooth(.86, .92, y)) * .8
    v, m = biggest(*sculpt(f, (-.11, -.37, -.11), (.13, 1.05, .11), .0032)); out = [H.onto(Piece(v, m, 'thorn', None, None, 1150, 1.1))]
    def iron(p): y = p[:, 1]; c = wob(y); r = np.hypot(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); d = np.maximum(r - .0205, np.maximum(-.365 - y, y + .285)); return np.minimum(d, np.hypot(r - .0205, y + .288) - .0045) * .9
    v, m = sculpt(iron, (-.05, -.39, -.05), (.05, -.27, .05), .003); out.append(H.onto(Piece(v, m, 'iron', None, None, 110, .8)))
    def grip(p): y = p[:, 1]; c = wob(y); a = np.arctan2(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); r = np.hypot(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); s = y / .024 + a / (2 * np.pi); k = s - np.floor(s); return np.maximum(r - .0232 - .0045 * k * smooth(1, .9, k), np.abs(y - .01) - .095) * .8
    v, m = sculpt(grip, (-.05, -.10, -.05), (.05, .12, .05), .0028); out.append(H.onto(Piece(v, m, 'grip', None, None, 170, 1.0))); return out

# ------------------------------------------------------------------------------------------------ paint
def tweed(p, dark, light):
    """A herringbone, broad enough to be seen."""
    s = p[:, 0] * .8 + p[:, 2] * .8; col = np.floor(s / .014); z = np.where(col % 2 == 0, s + p[:, 1], s - p[:, 1]); w = smooth(-.3, .3, np.sin(z * 900)); return dark + (light - dark) * (w * .55 + .45 * fbm(p, 60, 5, 2))[:, None], w
STUFFS = {1: ((.022, .022, .021), (.078, .074, .064)), 2: ((.028, .0022, .0175), (.070, .0052, .043)), 3: ((.020, .0105, .0060), (.066, .036, .020)), 4: ((.040, .030, .020), (.098, .076, .050))}
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; soot = dict(dark=(.0030, .0029, .0034), base=(.0056, .0050, .0060), light=(.0105, .0095, .0110), crest=(.030, .026, .029)); plum = dict(dark=(.020, .0018, .0140), base=(.046, .0032, .0270), light=(.078, .0052, .0440), crest=(.120, .0120, .072))
    def turned(b, where, e_in):   # lining turned out
        p = s.P[b]; k = lerp(.10, 1.0, smooth(-.75, .25, s.mid[b]) * smooth(-.9, .15, s.big[b])); c = mix(np.broadcast_to(V(*plum['base']), p.shape).copy(), V(*plum['light']), smooth(.35, .7, fbm(p, (9, 4, 9), 31, 3))); c = mix(c, V(*plum['dark']), smooth(.5, .78, fbm(p, (6, 3, 6), 35)) * .7) * k[:, None]; c = mix(c, V(*plum['crest']), smooth(.15, .8, s.mid[b]) * .5 + smooth(.3, .9, s.fine[b]) * .3); c *= lerp(.80, 1.40, smooth(-.25, .75, s.N[b, 1]))[:, None]; s.col[b] = mix(s.col[b], c, where); st = smooth(.0030, .0014, np.abs(e_in)) * (np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * 330) > -.1); s.col[b] = mix(s.col[b], V(.16, .13, .10), st * .7); s.h[b] -= .0025 * smooth(.003, .001, np.abs(e_in + .004)); s.rough[b] = lerp(s.rough[b], .70, where)
    for t, mud in (('cape', 0), ('cloak', .40)):
        b = s.wool((t,), **soot, mud=mud, dust=.55, stain=.4); i = np.where(b)[0]; u, v, e, x = s.K[b, 0], s.K[b, 1], s.K[b, 2] * .06, s.K[b, 3]
        if t == 'cape': turned(b, np.maximum(smooth(.066, .063, np.minimum(u, 1 - u)), smooth(.0565, .0535, e + .004 * fbm(s.P[b], 12, 3)) * smooth(.30, .42, fbm(s.P[b], (7, 7, 7), 44, 3))), np.minimum(np.minimum(u, 1 - u) * 2.6 - .168, 9))
        else: num = np.round(x * 8).astype(int) - 1; f = np.where(num == 0, u, np.where(num == 5, 1 - u, 9.)); turned(b, np.maximum(smooth(.24, .22, f), smooth(.036, .033, e) * smooth(.3, .42, fbm(s.P[b], (7, 7, 7), 44, 3)) * (e > 0)), (f - .235) * .5)
        for k, name in enumerate(IDS):
            on = np.ones(len(i), bool) if t == 'cape' else np.round(x * 8).astype(int) == k
            if (t == 'cape') != (name == 'cape') or not on.any(): continue
            j = i[on]; kind, d = patches(name, u[on], v[on]); p = s.P[j]; fold = lerp(.10, 1.0, smooth(-.75, .25, s.mid[j]) * smooth(-.9, .15, s.big[j])) * lerp(.85, 1.35, smooth(-.25, .75, s.N[j, 1]))
            for q, (dk, lt) in STUFFS.items():
                a = kind == q
                if not a.any(): continue
                c, w = tweed(p[a], V(*dk), V(*lt)) if q == 1 else (lerp(V(*dk), V(*lt), smooth(.25, .75, fbm(p[a], (12, 12, 12), 50 + q, 4))[:, None]), 0); c = mix(c * fold[a][:, None], V(*lt) * 1.5, smooth(.3, .9, s.fine[j[a]]) * .35); c = mix(c, V(.030, .022, .017), smooth(.55, .8, fbm(p[a], 8, 66, 3)) * .5); s.col[j[a]] = c; s.h[j[a]] = (fbm(p[a], 90, 6, 2) - .5) * (.0022 if q != 3 else .0010) + (.0004 * np.sin((p[a, 0] + p[a, 2]) * 1100) if q == 4 else 0); s.rough[j[a]] = .9 if q != 3 else .6
            # big stitches over the edge, in whatever thread there was
            along = (u[on] * 2.4 + v[on] * .8) * 1.0; near = smooth(.0085, .0065, np.abs(d)) ; st = near * smooth(.55, .75, np.sin(along * 6.283 * 34)); s.col[j] = mix(s.col[j], V(.21, .185, .15), st * .85); s.h[j] += st * .0016; s.col[j] = s.col[j] * (1 - .65 * smooth(.006, .001, np.abs(d + .003)) * (1 - st))[:, None]
        if mud: p = s.P[b]; w_ = p[:, 1] + (fbm(p, (16, 4, 16), 6, 3) - .5) * .30; s.col[b] = mix(s.col[b], V(.020, .0135, .0095), smooth(.32, .08, w_) * .8)
    s.wool(('collar',), **soot, dust=.3); b = s.on('collar'); turned(b, smooth(.022, .019, s.K[b, 2] * .06), 9 + 0 * s.K[b, 2])
    for t in ('cape_in', 'cloak_in', 'collar_in'): s.wool((t,), **plum, dust=0, mud=.30 if t == 'cloak_in' else 0, stain=.3); b = s.on(t); s.col[b] *= 1.0 if t == 'collar_in' else .75; s.rough[b] = .72
    s.wool(('sleeve', 'trousers'), **soot, dust=.15, mud=.0); s.linen(('rolled',), dark=(.040, .042, .050), light=(.115, .120, .140), dirt=.55)
    s.wool(('vest',), **plum, dust=0); b = s.on('vest'); p = s.P[b]; w = s.K[b, 0]; c = np.broadcast_to(V(.17, .155, .125), p.shape) * (lerp(.2, 1.1, smooth(-.7, .3, s.mid[b])) * lerp(.7, 1.1, fbm(p, 16, 3)))[:, None]; s.col[b] = mix(s.col[b] * .6, c, w)
    s.wool(('scarf',), (.018, .019, .023), (.048, .051, .062), (.085, .090, .108), (.16, .165, .185), dust=0, stain=.3); b = s.on('scarf'); p = s.P[b]; a = polar(p, -.008); stripe = smooth(-.15, .15, np.sin(a * 9 + p[:, 1] * 22)); c = np.broadcast_to(V(.062, .0045, .040), p.shape) * lerp(.15, 1.2, smooth(-.8, .3, s.mid[b]))[:, None]; s.col[b] = mix(s.col[b], c, stripe); s.h[b] += np.sin((p[:, 1] + .12 * a) * 900) * .0006
    b = s.on('cap'); p = s.P[b]; seam, alt, peak, knob = s.K[b].T; c, w = tweed(cap_frame(p), V(.018, .018, .0175), V(.076, .071, .060)); c = c * lerp(.82, 1.12, alt)[:, None] * lerp(.12, 1.0, smooth(-.75, .2, s.mid[b]))[:, None]; c = mix(c, V(.17, .16, .135), smooth(.25, .85, s.fine[b]) * .5); c = mix(c, c * .42, seam); c = c * lerp(1, .55, peak)[:, None]; c = mix(c, V(.030, .026, .024), smooth(.50, .75, fbm(p, 10, 33)) * .6); c = c * lerp(.75, 1.35, smooth(-.2, .8, s.N[b, 1]))[:, None]; s.col[b] = c; s.rough[b] = .92; s.h[b] = w * .0007 - seam * .002 + (fbm(p, 80, 3, 2) - .5) * .0018
    s.leather(('belt', 'grip'), (.036, .019, .011), (.090, .048, .025), (.21, .125, .066), .45); b = s.on('belt'); q = b.copy(); q[b] = (s.P[b, 2] > .190) & (np.abs(s.P[b, 0]) < .048); s.col[q] = V(.13, .135, .145); s.metal[q] = 1; s.rough[q] = .38
    alive(s, s.on('face'), OWN, WEATHERED, eye=0.84, iris=(.050, .032, .016), brow=(.045, .042, .042), thick=1.6, stubble=1.0, tired=.9, red=.8); s.hair('hair', (.055, .055, .058), (.25, .25, .255)); s.skin('hand', (.200, .100, .062)); s.skin('arm', (.200, .100, .062)); s.skin('foot', (.190, .095, .058)); b = s.on('foot'); p = s.P[b]; d = smooth(.16, .0, p[:, 1] + (fbm(p, 20, 6) - .5) * .16); s.col[b] = mix(s.col[b], V(.034, .024, .017), d * .8); s.rough[b] = lerp(s.rough[b], .8, d)
    # maple, turned and waxed
    b = s.on('bowl'); o = J['bowl']; q = s.P[b] - o; iron, ins, rim, _ = s.K[b].T; r = np.hypot(q[:, 0], q[:, 2]); a = polar(q); g = fbm(np.stack([q[:, 0] * 14 + .02 * np.sin(a * 5), q[:, 1] * 90, q[:, 2] * 120], 1), 1.0, 3, 4); curl = .5 + .5 * np.sin(a * 34 + 3 * np.sin(q[:, 1] * 60)); c = mix(np.broadcast_to(V(.085, .032, .0095), q.shape).copy(), V(.235, .105, .034), smooth(.25, .75, g)); c = c * lerp(.86, 1.12, curl)[:, None] * lerp(.25, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; c = mix(c, V(.42, .235, .100), rim * .75 + smooth(.25, .9, s.fine[b]) * .4); stain = ins * smooth(.02, .16, .20 - r + .1 * fbm(q, 20, 5)); c = mix(c, V(.030, .008, .016), sat(ins * .85)); c = mix(c, V(.040, .040, .044), iron); s.col[b] = c; s.rough[b] = lerp(lerp(.36, .55, g), .45, iron); s.metal[b] = iron * .9; s.h[b] = (g - .5) * .0010
    b = s.on('broth'); p = s.P[b]; r = np.linalg.norm((p - o)[:, [0, 2]], axis=1); c = mix(np.broadcast_to(V(.0050, .0016, .0042), p.shape).copy(), V(.045, .0040, .030), smooth(.45, .75, fbm(p, (22, 5, 22), 4, 4))); c = mix(c, V(.075, .012, .050), smooth(.160, .182, r)); s.col[b] = c; s.rough[b] = .13; s.h[b] = (fbm(p, 24, 4, 3) - .5) * .004
    b = s.on('bread'); p = s.P[b]; cut = s.K[b, 0]; c = mix(np.broadcast_to(V(.115, .042, .012), p.shape).copy(), V(.27, .125, .042), smooth(.3, .7, fbm(p, 22, 5, 4))); c = mix(c, V(.055, .018, .007), smooth(.5, .75, fbm(p, 14, 9)) * .7); c = mix(c, V(.42, .30, .165), cut * .85); c = mix(c, V(.42, .37, .30), smooth(.60, .75, fbm(p, 40, 12, 3)) * .5 * smooth(.2, .8, s.N[b, 1])); s.col[b] = c * lerp(.3, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; s.rough[b] = .75; s.h[b] = (fbm(p, 80, 5, 3) - .5) * .003
    s.linen(('sack',), dark=(.060, .048, .033), light=(.175, .150, .110), dirt=.7); s.linen(('cord',), dark=(.05, .035, .02), light=(.16, .12, .07), dirt=.3)
    s.wood(('thorn',), (.0065, .0038, .0034), (.0270, .0145, .0115), (70, 70, 70), .40); b = s.on('thorn'); s.col[b] = mix(s.col[b], V(.115, .062, .036), smooth(.35, .95, s.fine[b]) * .75); s.rough[b] -= smooth(.3, .9, s.fine[b]) * .1
    s.steel(('iron', 'chain'), (.036, .037, .042), (.095, .098, .108), (.36, .37, .40), .42, .6, .5); s.steel(('lamp',), (.040, .042, .048), (.105, .110, .122), (.34, .36, .39), .42, .25, .4); s.glass()
    # sewn (needle.py)
    import needle; s.sewing(('cloak', 'cape'), (.115, .100, .072), .0285, dark=.86); W = s.needle(); W.seam(('sleeve',), needle.arms(M), (.100, .088, .064)); W.seam(('sack',), needle.plane((1, 0, 0)), (.060, .045, .030)); W.seam(('trousers',), needle.legs(M), (.085, .075, .055))
    return s.done()

# The parts of src/engine/worn.ts: 1 the cap, 2 cloak and cape, 3 hands, 4 feet, 5 the lantern's frame; 7 is soot cloth that takes the second coat and nothing else.
WORN = dict(cap=1, cloak=2, cape=2, collar=7, sleeve=7, trousers=7, hand=3, foot=4, lamp=5)
def loose(t, v): y = v[:, 1]; return dict(cloak=.85 * smooth(.95, .15, y), cape=.45 * smooth(1.36, .95, y), sack=.25 * np.ones_like(y)).get(t, 0 * y)
K_ = (.05, .05, .055); P_ = (.20, .02, .13); S_ = (.5, .3, .2)
if __name__ == '__main__': H.main(paint, WORN, loose, dict(cloak=K_, cape=K_, collar=K_, sleeve=K_, trousers=K_, vest=P_, scarf=(.2, .2, .24), cap=(.25, .24, .2), face=S_, hand=S_, arm=S_, foot=S_, rolled=(.3, .3, .34), bowl=(.5, .25, .08), bread=(.5, .28, .1), broth=(.05, .01, .03), sack=(.45, .4, .3), thorn=(.06, .035, .03), belt=(.15, .08, .05), glass=(1, .6, .2)))
