"""The Teller: a straw hat as wide as her shoulders, crape and a bee veil under it, ink-black skirts edged with honey, a skep on her back with its door lit, a smoker at her hip, and the key of the bee house.

    python3 tools/art/hi/teller.py make [piece ...] | clay | bake | paint | file        (steps as in mourner.py, docs/LOOK.md)
"""
from trades import *
STD = dict(hemFL=30, hemSL=90, hemBL=150, hemBR=210, hemSR=270, hemFR=330)
H = Hero('teller', .97, dx=-.022, panels=STD, y2=.50); J = H.J
def w_apron(q):   # as the two panels under it, and across the slit between them
    t = np.interp(q[:, 1], [.34, .58, .72, .93], [2, 1.1, .95, 0]); L = smooth(-.05, .05, q[:, 0]); h, a, c = np.maximum(1 - t, 0), 1 - np.abs(t - 1), np.maximum(t - 1, 0); return MO.top2(['hips', 'hemFL1', 'hemFR1', 'hemFL2', 'hemFR2'], np.stack([h, a * L, a * (1 - L), c * L, c * (1 - L)], 1))
H.weights['apron'] = w_apron; H.weights['veil'] = lambda q: MO.two(q, 'head', 'chest', smooth(1.66, 1.50, q[:, 1]))
trunk_f = round_([(.86, .195, .160, 0), (.985, .148, .124, 0), (1.06, .140, .119, .002), (1.16, .156, .130, .006), (1.27, .180, .148, .008), (1.37, .188, .145, .0), (1.46, .160, .12, -.006), (1.53, .085, .08, -.01)])
body_m = lambda: MO.coll(lambda p: smin(trunk_f(p), arms_(.98)(p), .05), (-.74, .80, -.28), (.74, 1.72, .28))
ROWS, WIDE = [.03, .10, .30, .60, .86, .97], [.525, .515, .440, .325, .212, .165]
def hoop(p): y = p[:, 1]; r = np.interp(y, ROWS, WIDE) - .012; return smax(smax((np.hypot(p[:, 0], p[:, 2] / .86) - r) * .8, y - 1.0, .03), -.04 - y, .01)
hoop_m = lambda: MO.coll(hoop, (-.60, -.08, -.54), (.60, 1.04, .54), .018)

@H.part
def skirt():
    out, lay = skirts(H, [hoop_m(), body_m()], ROWS, WIDE, lambda n: .085 - (.035 if 'B' in n else 0), half=(35, 36, 36), folds=1.25, amp=(.005, .055), torn=.55, tris=520, inner=100, open_=-1, lamp=(.375, .12, .150, .46, .78), bend=4, m=36, n=46, density=.82, cut=lambda P: (np.abs(np.arctan2(P[:, 0], P[:, 2] / .87)) < np.radians(19)) & (P[:, 2] > 0) & (P[:, 1] < .90))   # nothing that could come through the apron
    H.keep('skirt', lay[2:]); return out
@H.part
def apron():
    m, n = 34, 32; a = np.linspace(-1, 1, n); G = np.zeros((m, n, 3))
    for i in range(m): t = i / (m - 1); y = lerp(.990, .225, t); q = lerp(27, 31, t); th = np.radians(a * q); r = np.interp(y, ROWS, WIDE) + lerp(.030, .122, smooth(0, .7, t)) + lerp(.002, .022, t) * np.cos(a * np.pi * 2.6 + .5 + .3 * np.sin(t * 4)) + .012 * t * np.sin(a * 11 + 1); G[i] = np.stack([np.sin(th) * r, np.full(n, y) - .035 * t * np.cos(a * 1.5) + .003 * np.sin(a * 20), np.cos(th) * r * .87], 1)
    def keep(u, v, P): return (1 - v) - .03 * ridge(np.stack([u * 5, 0 * u, 0 * u], 1), 2.6, 9, 2) ** 4 + 1e-4
    return cloth('apron', G, by=.011, keep=keep, tris=620, inner=90, weights=('apron',), density=1.15, lining=.25, outward=lambda v: np.broadcast_to([0, .1, 1.], v.shape), ripple=lambda u, v, P: (fbm(P, (9, 5, 9), 60, 3) - .5) * .008)
@H.part
def mantelet():
    def keep(u, v, P): q = np.stack([np.cos(u * 6.283) * 4, np.sin(u * 6.283) * 4, 0 * u], 1); return (1 - v) - .008 - .06 * ridge(q, 2.1, 29, 2) ** 5
    p, G = H.cape('mantelet', lambda b, s: .285 + .020 * b + .075 * s ** 2, gap=8, y0=1.556, r0=.108, slope=(12, 36), lay=[body_m()], tris=1500, inner=200, by=.012, keep=keep, rows=26, cols=130, bend=8, seed=17, frames=48, density=1.15, sq=1.02, folds=1.2); H.keep('mantelet', G); return p
def droop(th, r): return smooth(.15, .40, r) * (.012 - .034 * np.cos(2 * th) + .012 * np.sin(3 * th + 1) - .006 * np.sin(7 * th))
HAT = [(0, 1.868), (.050, 1.866), (.092, 1.858), (.124, 1.838), (.139, 1.804), (.145, 1.766), (.172, 1.758), (.244, 1.750), (.316, 1.736), (.372, 1.720), (.402, 1.704)]
HAT_L = float(np.linalg.norm(np.diff(np.array(HAT), axis=0), axis=1).sum())
@H.part
def hat_():
    def keep(u, v, P): r = np.hypot(P[:, 0], P[:, 2] - .010); a = np.arctan2(P[:, 0], P[:, 2] - .010); return .400 - .007 * noise(np.stack([a * 30, 0 * a, 0 * a], 1), 1.0, 5) - .055 * np.exp(-((a - 2.5) / .045) ** 2) - .030 * np.exp(-((a + 1.15) / .06) ** 2) - r
    def coils(u, v, P): x = v * HAT_L / .0335; k = np.abs(x - np.round(x)) * 2; return .0065 * np.sqrt(np.maximum(1 - k ** 2, 0)) + (fbm(P, 12, 21, 2) - .5) * .008
    p, G = hat(H, HAT, c=(0, 0, .010), wave=droop, ripple=coils, keep=keep, tris=1500, inner=300, by=.012, step=.0042, n=130, density=1.35, lining=.4)
    def band(q): w = q - V(0, 0, .010); r = np.hypot(w[:, 0], w[:, 2]); a = np.arctan2(w[:, 0], w[:, 2]); y = q[:, 1] - 1.787; R = np.interp(q[:, 1], [1.75, 1.77, 1.80, 1.83], [.158, .156, .152, .140]); return smax(np.abs(r - R - .0025 * np.sin(a * 5 + y * 160)) - .007, np.abs(y) - .029, .005) * .8
    v, f = sculpt(band, (-.18, 1.74, -.17), (.18, 1.83, .19), .0036); b = Piece(v, f, 'ribbon', ['head'], None, 240, .9)
    def bow(p): s = MO.sym(p - V(0, 1.785, -.158)); d = np.abs(np.hypot((s[:, 0] - .045) / 1.5, s[:, 1] * 1.0 + .10 * s[:, 0]) - .022) - .006; d = smax(d, np.abs(s[:, 2] + .012) - .024, .006); return np.minimum(d, ball(s, (0, 0, -.010), (.017, .020, .022))) * .7
    v, f = sculpt(bow, (-.11, 1.73, -.22), (.11, 1.84, -.11), .0036); c = Piece(v, f, 'ribbon', ['head'], None, 200, .9); out = [*p, b, c]
    for s, l in ((1, 1.0), (-1, .78)): P = [(s * .012, 1.780, -.170), (s * .030, 1.772, -.235), (s * .052, 1.755, -.330), (s * .068, 1.715, -.418), (s * .078, 1.62, -.452), (s * .072, 1.62 - .14 * l, -.462), (s * .088, 1.62 - .26 * l, -.480)]; q = strap('ribbon', P, .027, .0045, (0, 1, -.2), density=.8, seg=12, bones=['head']); out.append(q)
    return out
@H.part
def veil():
    n = 96; th = np.arange(n) / n * 2 * np.pi; rows, _ = spline([(.258, 1.742, 0), (.276, 1.68, 0), (.272, 1.60, 0), (.232, 1.525, 0), (.176, 1.486, 0), (.140, 1.480, 0)], 30); G = np.array([np.stack([np.sin(th) * r * (1 + w * (.022 * np.sin(th * 23 + i * .06 + 1.5 * np.sin(th * 3)) + .020 * np.sin(th * 13 + 1 + np.sin(th * 2)) + .012 * np.sin(th * 37))), y + 0 * th, np.cos(th) * r * .96 * (1 + w * (.022 * np.sin(th * 23 + i * .06 + 1.5 * np.sin(th * 3)) + .020 * np.sin(th * 13 + 1 + np.sin(th * 2)) + .012 * np.sin(th * 37))) + .008], 1) for i, (r, y, _) in enumerate(rows) for w in (smooth(0, 9, i) * .9 + .25,)])
    return cloth('veil', G, closed=True, by=.007, step=.0050, tris=900, inner=120, weights=('veil',), density=.9, lining=.3, gores=3, ripple=lambda u, v, P: (fbm(P, (14, 6, 14), 63, 3) - .5) * .008)
@H.part
def head(): v, f = sculpt(lambda p: limb(p, (0, 1.62, 0), (0, 1.48, -.01), .060, .070), (-.1, 1.38, -.1), (.1, 1.70, .1), .006); return [H.face('face', nose=.9, wide=.92, tris=300, c=(0, 1.665, .046)), Piece(v, f, 'neck', ['neck'], None, 60, .3)]
@H.part
def torso():
    def tr(p): a = polar(p); y = p[:, 1]; return (trunk_f(p) - .0035 * np.abs(np.sin(a * 9)) * smooth(1.0, 1.1, y) * smooth(1.45, 1.3, y)) * .8
    v, f = sculpt(tr, (-.24, .86, -.20), (.24, 1.56, .20), .0046); a = Piece(v, f, 'bodice', None, None, 400, .75); a.weights = ('trunk',)
    def sash(p):
        a = polar(p); d = np.full(len(p), 9., np.float32); y = p[:, 1]
        for k, (c, h) in enumerate(((.995, .022), (1.030, .020), (.962, .018))): R = np.interp(y, [.94, .985, 1.06], [.178, .162, .152]); r = np.hypot(p[:, 0], p[:, 2] / .85) - R - .004 * np.sin(a * 3 + k); yy = y - c - .010 * np.sin(a + k * 2); d = smin(d, (np.hypot(np.maximum(np.abs(yy) - h * .5, 0), r) - .013 - .002 * np.sin(a * 11 + yy * 120)), .005)
        return d * .75
    v, f = sculpt(sash, (-.23, .92, -.20), (.23, 1.08, .20), .0036); b = Piece(v, f, 'sash', None, None, 420, 1.0); b.weights = ('trunk',)
    def un(p): y = p[:, 1]; an = polar(p); r = np.interp(y, [.36, .60, .95], [.255, .215, .150]) + .010 * np.sin(an * 8 + 1) * smooth(.9, .6, y); return smax(np.abs(np.hypot(p[:, 0], p[:, 2] / .84) - r) * .85 - .006, np.maximum(y - .97, .40 + .014 * np.sin(an * 14) - y), .004)
    v, f = sculpt(un, (-.30, .35, -.26), (.30, 1.0, .26), .0060); c = Piece(v, f, 'under', None, None, 240, .4); c.weights = ('mail',); return [a, b, c]
S0 = V(0, 1.115, -.318)
def dome(k=1.0): return [(0, -.004), (.190, -.004), (.200, .020), (.206, .10), (.200, .185), (.178, .270), (.137, .338), (.082, .380), (.034, .396), (0, .398)]
SKEP_L = float(np.linalg.norm(np.diff(np.array(dome()), axis=0), axis=1).sum())
@H.part
def skep():
    out = []; P = dome(); coil = lambda th, t, q: .0085 * np.sqrt(max(0, 1 - (2 * abs(t * SKEP_L / .042 - round(t * SKEP_L / .042))) ** 2)) * (q[1] > .002) + .004 * np.sin(th * 3 + q[1] * 9) - .060 * np.exp(-((np.abs((th + .0) % (2 * np.pi) - np.pi) / .20) ** 4 + ((q[1] - .062) / .036) ** 4))
    p = turned('skep', P, n=96, c=S0, ripple=coil, seg=20, density=1.3); out.append(p)
    def board(p): q = p - S0; r = np.hypot(q[:, 0], q[:, 2]); return smax(r - .222, np.abs(q[:, 1] + .020) - .014, .006) * .9
    v, f = sculpt(board, S0 - V(.25, .06, .25), S0 + V(.25, .02, .25), .0040); out.append(Piece(v, f, 'board', None, None, 160, .9))
    out.append(turned('knot', [(0, .452), (.016, .450), (.027, .432), (.022, .408), (.040, .392), (0, .388)], n=30, c=S0, seg=9, density=1.0)); P = [S0 + V(.205 * math.sin(t), -.004 + .012 * math.sin(t * 3), .205 * math.cos(t)) for t in np.linspace(0, 6.283, 15)]
    out.append(rope('cord', P, .013, seg=20, sides=5, density=.8))
    for t0 in (.9, 2.24): out.append(strap('strap', [S0 + V(math.sin(a) * .206 * math.sin(t0 + .0) * 0 + math.cos(t0) * r, y, math.sin(t0) * r) for r, y, a in ((.232, -.03, 0), (.226, .10, 0), (.219, .19, 0), (.196, .28, 0), (.150, .352, 0), (.060, .402, 0), (-.060, .402, 0), (-.150, .352, 0), (-.196, .28, 0), (-.219, .19, 0), (-.226, .10, 0), (-.232, -.03, 0))], .015, .0055, (0, 1, 0), density=.8, seg=22, face=lambda C: norm(C - S0 - V(0, .08, 0))))
    def wax_(p):   # comb and wax that has run over the sill
        q = p - S0; d = np.full(len(p), 9., np.float32)
        for x, l, r in ((-.040, .050, .011), (-.012, .085, .014), (.020, .040, .011), (.046, .070, .012)): d = smin(d, limb(q, (x, .035, -.196), (x * 1.05, .026 - l, -.226 + .008 * (l > .06)), r, r * .75), .012); d = smin(d, ball(q, (x * 1.05, .024 - l, -.226 + .008 * (l > .06)), r * 1.05), .006)
        return d * .9
    v, f = sculpt(wax_, S0 + V(-.09, -.10, -.26), S0 + V(.09, .08, -.16), .0032); out.append(Piece(v, f, 'honey', None, None, 220, .9))
    for q in out: q.bones = ['skep']; q.weights = None
    for s in (1, -1): A = [(s * .135, 1.21, -.150), (s * .138, 1.36, -.165), (s * .135, 1.49, -.105), (s * .130, 1.525, 0), (s * .122, 1.44, .125), (s * .124, 1.32, .165), (s * .145, 1.20, .140), (s * .165, 1.13, .03), (s * .150, 1.12, -.09)]; C, _ = spline(A, 44); D, far = laid(H, 'mantelet', C, .008); C = lerp(D, C, smooth(.03, .07, far)[:, None]); C = ndi.gaussian_filter1d(C, 1.4, axis=0, mode='nearest'); q = strap('strap', C, .021, .0065, (0, .3, 1), density=.9, seg=22, face=lambda c: norm(c * [1, 0, 1] + [0, .16, 0])); q.weights = ('mantle',); out.append(q)
    return out
def bee(at, look, up, k=1.0):
    """A bee, large: body, waist, two wings."""
    at, l, u = V(*at), norm(V(*look)), norm(V(*up)); s = norm(np.cross(u, l)); u = np.cross(l, s)
    def f(p): q = (p - at) @ np.stack([s, u, l], 1).astype(np.float32) / k; d = smin(ball(q, (0, .008, -.013), (.010, .0095, .018)), ball(q, (0, .010, .010), (.0095, .0095, .011)), .003); w = np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1); return np.minimum(d, ball(w, (.017, .017, -.008), (.014, .003, .009))) * k * .8
    v, m = sculpt(f, at - .042 * k, at + .042 * k, .0028); q = ((v - at) @ np.stack([s, u, l], 1)) / k; K = np.zeros((len(v), 4), np.float32); K[:, 0] = np.abs(q[:, 0]) > .0112; K[:, 1] = sat((q[:, 2] + .035) / .06); return Piece(v, m, 'bees', None, K, 46, 1.0)
@H.part
def bees():
    out = []
    for i, (a, y) in enumerate(((.75, .215), (-.9, .275), (2.45, .245), (1.95, .125), (-2.2, .305), (-2.75, .15), (2.95, .115), (-1.6, .19))): r = np.interp(y, [.1, .185, .27, .338], [.206, .20, .178, .137]) + .012; n = V(math.sin(a), .25 + y, math.cos(a)); b = bee(S0 + V(math.sin(a) * r, y, math.cos(a) * r), V(math.cos(a * 5), 1.2 * math.sin(a * 9) + .3, -math.sin(a * 5)), n, 1.05); b.bones = ['skep']; out.append(b)
    for a, r in ((2.0, .33), (-2.4, .28), (.5, .30), (-.7, .355)): b = bee(V(math.sin(a) * r, np.interp(r, [.244, .316, .402], [1.752, 1.738, 1.706]) + float(droop(np.array([a]), np.array([r]))[0]) + .008, math.cos(a) * r + .010), V(math.cos(a * 7), 0, math.sin(a * 7)), V(0, 1, 0), 1.05); b.bones = ['head']; out.append(b)
    return out
@H.part
def smoker():
    """The smoker at her right hip: a tin with a crooked spout, and its bellows."""
    fr = lambda p: wax.turn(p, (-.262, .845, .075), roll=-7, yaw=-65)
    def tin(p): q = fr(p); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; R = np.interp(y, [-.085, .055, .075, .105, .125], [.052, .052, .044, .020, .017]); d = smax((r - R) * .85, np.maximum(-.088 - y, y - .122), .003); d = np.minimum(d, limb(q, (0, .112, 0), (0, .150, .034), .019, .013)); [d := np.minimum(d, np.hypot(r - .052, y - h) - .0055) for h in (-.080, .048, -.02)]; return d
    v, f = sculpt(tin, (-.36, .72, -.03), (-.16, 1.03, .19), .0030); a = Piece(v, f, 'tin', ['hips'], None, 330, 1.0)
    def bel(p): q = fr(p) - V(.066, -.015, 0); y = q[:, 1]; fold = .010 * np.abs(((q[:, 0] / .012) % 1) - .5) * 2; return box(q, (0, 0, 0), (.026, .062, .042), .010) * .8 - fold * .5
    v, f = sculpt(bel, (-.36, .72, -.03), (-.14, 1.0, .20), .0034); b = Piece(v, f, 'strap', ['hips'], np.zeros((len(v), 4)), 150, .8); return [a, b]
@H.part
def limbs():
    f_ = norm(MO.WR - MO.EL)
    def gaunt(p):
        t = (p - MO.EL) @ f_; q = p - MO.EL - t[:, None] * f_; r = np.linalg.norm(q, axis=1); u = norm(np.cross(f_, V(0, 0, 1))); h = np.arctan2(q @ np.cross(f_, u), q @ u); R = np.interp(t, [-.02, .04, .16, .32], [.104, .092, .059, .044]) + .005 * np.sin(t * 70 + np.sin(h + 1) * 1.5) * smooth(.06, .14, t); d = smax(np.abs(r - R) - .0065, np.maximum(t - .315, -.012 + .010 * np.sin(h * 3) - t), .004); return np.minimum(d, np.hypot(r - R - .002, t + .008 - .010 * np.sin(h * 3)) - .008) * .75
    v, f = biggest(*sculpt(gaunt, np.minimum(MO.EL, MO.WR) - .12, np.maximum(MO.EL, MO.WR) + .12, .0036)); g = Piece(v, f, 'gaunt', None, None, 420, 1.1); g.weights = ('sleeve', 'L')
    out = [upper(H, 'sleeve', 1.02, end=.025, tris=380, folds=1.5), g, H.fist('glove', tris=520, k=.98, cuff=False), shaped_boot(H, k=.92, top=.30, tris=330)]; return [q for p in out for q in H.both(p)]
@H.part
def lamp(): return H.lamp(.95)
@H.part
def key():
    out = []; add = lambda p: (H.onto(p), out.append(p)); e = np.arange(3)
    def iron(p):
        x, y, z = p.T; r = np.hypot(x, z); d = np.maximum(r - .0185 - .0010 * np.sin(y * 40), np.maximum(y - .775, -.55 - y)); 
        for y0, R in ((-.535, .030), (-.500, .026), (.300, .028), (.345, .031), (.420, .028), (.765, .030)): d = np.minimum(d, np.hypot(np.maximum(r - R + .008, 0), np.maximum(np.abs(y - y0) - .006, 0)) - .0085)
        d = np.minimum(d, ball(p, (0, .792, 0), (.022, .026, .022)))
        for cx, cy, R in ((0, -.735, .078), (-.096, -.605, .064), (.096, -.605, .064)): d = smin(d, np.hypot(np.hypot(x - cx, y - cy) - R, z) - .0175, .010)
        d = smin(d, ball(p, (0, -.832, 0), (.018, .026, .018)), .008)
        for s in (-1, 1): d = smin(d, ball(p, (s * .176, -.605, 0), .019), .008)
        th = .0140 + .003 * smooth(.02, .10, x); b = np.maximum(np.maximum(.0 - x, x - .222), np.maximum(.505 - y, y - .742))            # the bit, with its wards cut in
        for x0, x1, y0, y1 in ((.128, .30, .568, .592), (.128, .30, .655, .680), (.060, .100, .56, .690), (.170, .188, .48, .545), (.170, .188, .702, .78)): b = np.maximum(b, -np.maximum(np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1)))
        return np.minimum(d, smax(b, np.abs(z) - th, .004)) * .9
    v, f = sculpt(iron, (-.21, -.88, -.05), (.25, .84, .05), .0034); add(Piece(v, f, 'key', None, None, 1500, 1.0)); add(rope('grip', [(0, y, 0) for y in np.linspace(-.14, .17, 7)], .0265, sides=7, seg=9, lay=1.7, density=1.0))
    for s, l in ((1, .20), (-1, .145)): q = strap('ribbon', [(.004 * s, -.44, .024), (.030 * s, -.455, .050), (.050 * s, -.44 + l * .4, .062), (.040 * s, -.44 + l, .070), (.058 * s, -.44 + l * 1.5, .064)], .022, .004, (0, 0, 1), density=.7, seg=8); add(q)
    add(turned('ribbon', [(0, -.465), (.026, -.462), (.031, -.440), (.026, -.418), (0, -.415)], n=30, seg=8, density=.7)); return out

# ------------------------------------------------------------------------------------------------ paint
INK = dict(dark=(.0026, .0024, .0031), base=(.0068, .0063, .0078), light=(.0140, .0130, .0155), crest=(.042, .040, .046)); GOLD = (.300, .150, .018)
def comb(x, y, a=.030):
    """Honeycomb lines, a metres across a cell: distance to the nearest wall."""
    q = np.stack([x / a, y / a], -1); s = np.array([1., 1.7320508]); def_ = lambda o: (q - o) - np.round((q - o) / s) * s; g, h = def_(0 * s), def_(s * .5); w = np.where((g ** 2).sum(-1, keepdims=True) < (h ** 2).sum(-1, keepdims=True), g, h); w = np.abs(w); return (.5 - np.maximum(w[..., 0], w[..., 0] * .5 + w[..., 1] * .8660254)) * a
def paint(M, tags):
    K = Trade(M, tags); mix = K.mix
    for t, w in (('skirt', .56), ('mantelet', 1.9)):
        b = K.wool([t], **INK, dust=.15, mud=.34 if t == 'skirt' else 0, stain=.35, weave=.7, trim=(GOLD, .006, .0185, .8)); p = K.P[b]; u, v, e = K.K[b, 0], K.K[b, 1], K.K[b, 2] * .06; low = smooth(.70, .80, v); shade = lerp(.22, 1.1, smooth(-.6, .3, K.mid[b])); worn = lerp(.3, 1, smooth(.28, .52, fbm(p, 22, 81, 3)))
        L = 1.0 if t == 'skirt' else .31; y = (1 - v) * L; edge = smooth(.024, .030, e) * smooth(.150 if t == 'skirt' else .075, .110 if t == 'skirt' else .055, y + .02 * noise(np.stack([u * 9, 0 * u, 0 * u], 1), 1.0, 3)); g = smooth(.0032, .0016, comb(u * w * (lerp(.55, 1, v)), y, .034 if t == 'skirt' else .026)) * edge * low; K.col[b] = mix(K.col[b], V(*GOLD)[None] * .8 * shade[:, None], g * worn * .85); K.h[b] += g * worn * .0014; K.rough[b] = lerp(K.rough[b], .55, g * worn)
    K.wool(['bodice', 'sleeve'], (.003, .0028, .0034), (.0080, .0074, .0088), (.0155, .0145, .0165), (.042, .040, .044), dust=.2, stain=.3, weave=.6)
    for t in ('ribbon',): b = K.on(t); p = K.P[b]; c = mix(np.broadcast_to(V(.0050, .0046, .0056), p.shape).copy(), V(.014, .013, .015), fbm(p, 20, 3)); c *= lerp(.4, 1.3, smooth(-.6, .4, K.mid[b]))[:, None]; rib = np.sin((p[:, 0] + p[:, 1] + p[:, 2]) * 900); K.col[b] = c; K.rough[b] = .42; K.h[b] = rib * .0003
    K.flat(['skirt_in', 'mantelet_in'], (.060, .030, .006), .95); K.flat(['hat_in'], (.050, .024, .005), .9); K.flat(['under'], (.0060, .0050, .0052), .95); K.flat(['neck', 'apron_in'], (.010, .008, .007), .9)
    # waxed cloth the colour of honey, stained where she wipes her hands
    b = K.wool(['apron'], (.030, .0145, .0030), (.076, .038, .0060), (.120, .062, .0100), (.24, .145, .040), dust=.15, mud=.48, stain=.60, weave=.8, trim=((.012, .010, .010), .006, .016, .85)); p = K.P[b]; u, v = K.K[b, 0], K.K[b, 1]; g = smooth(.0030, .0014, comb((u - .5) * .42, v * .76, .042)) * smooth(.56, .72, v + .10 * noise(np.stack([u * 9, 0 * u, 0 * u], 1), 1.0, 8)); K.col[b] = mix(K.col[b], V(.015, .011, .009), g * .75); dr = smooth(.70, .73, fbm(p, (22, 8, 22), 71, 2)) * smooth(.9, .6, p[:, 1]); K.col[b] = mix(K.col[b], V(.30, .15, .020), dr * .7); K.rough[b] = lerp(K.rough[b] - .04, .24, dr); K.h[b] += dr * .0020
    b = K.wool(['sash'], (.055, .024, .0030), (.150, .070, .0080), (.23, .115, .014), (.38, .22, .05), dust=0, stain=.3)
    # straw
    c = K.on('hat'); v = K.K[:, 1]; H_ = lambda p: K.K[K.on('hat'), 1] * HAT_L; b = K.straw(['hat'], H_, lambda p: np.arctan2(p[:, 0], p[:, 2] - .010) * np.maximum(np.hypot(p[:, 0], p[:, 2] - .010), .05), dark=(.075, .038, .0065), light=(.260, .148, .026), pitch=.0335, bind=.021, groove=.34, plait=1.0); p = K.P[b]; r = np.hypot(p[:, 0], p[:, 2] - .010); K.col[b] = mix(K.col[b], K.col[b] * V(.35, .28, .25), smooth(.50, .70, fbm(p, 6, 23, 4)) * .70 + .5 * smooth(.190, .155, r) * (p[:, 1] < 1.775)); K.col[b] = mix(K.col[b], K.col[b] * V(1.25, 1.25, 1.5), smooth(.30, .40, r) * .5); bind = smooth(.374, .379, r); K.col[b] = mix(K.col[b], V(.0095, .0088, .0105) * lerp(.5, 1.5, fbm(p, 40, 4))[:, None], bind * .95)
    b = K.straw(['skep'], lambda p: K.K[K.on('skep'), 1] * SKEP_L, lambda p: np.arctan2(p[:, 0], p[:, 2] - S0[2]) * np.maximum(np.hypot(p[:, 0], p[:, 2] - S0[2]), .05), dark=(.050, .021, .003), light=(.215, .108, .018), pitch=.042, bind=.036); p = K.P[b]; q = p - S0; a = np.abs(np.arctan2(q[:, 0], -q[:, 2])); door = np.exp(-((a / .22) ** 4 + ((q[:, 1] - .062) / .038) ** 4)); dd = smooth(.30, .70, door); K.col[b] = mix(K.col[b], V(.65, .26, .03), dd); K.glow[b] = dd * .55 * lerp(.5, 1, fbm(p, 40, 3)); K.rough[b] = lerp(K.rough[b], .5, dd); rim = smooth(.06, .25, door) * (1 - dd); K.col[b] = mix(K.col[b], V(.035, .015, .004), rim * .8); K.col[b] = mix(K.col[b], K.col[b] * V(.32, .26, .24), smooth(.48, .72, fbm(p, 7, 29, 4)) * .8); K.col[b] = mix(K.col[b], K.col[b] * .35, smooth(.09, .0, q[:, 1]) * .5 * (1 - dd))
    K.rope(['knot', 'cord'], (.045, .022, .005), (.22, .115, .022)); K.rope(['grip'], (.050, .024, .004), (.21, .105, .014)); b = K.on('honey'); p = K.P[b]; K.col[b] = mix(np.broadcast_to(V(.30, .120, .012), p.shape).copy(), V(.55, .27, .035), fbm(p, 30, 3)); K.rough[b] = .16; K.thin[b] = .30; K.glow[b] = .02
    # gauze: a net over the dark, paler where it folds
    b = K.on('veil', 'veil_in'); p = K.P[b]; u = K.K[b, 0]; y = p[:, 1]; net = np.maximum(smooth(.55, .95, np.abs(np.sin(u * 2 * np.pi * 85))), smooth(.55, .95, np.abs(np.sin(y * 330)))); c = mix(np.broadcast_to(V(.012, .0100, .0095), p.shape).copy(), V(.075, .064, .052), net * .75); c *= lerp(.35, 1.35, smooth(-.6, .5, K.mid[b]))[:, None]; f = np.exp(-((np.arctan2(p[:, 0], p[:, 2]) / .30) ** 2 + ((y - 1.655) / .085) ** 2)); c = mix(c, V(.17, .105, .075), f * .35); K.col[b] = c; K.rough[b] = .7; K.thin[b] = .28; K.h[b] = net * .0006
    K.skin('face', (.250, .135, .090), (.28, .085, .058)); K.leather(['gaunt', 'glove'], (.060, .036, .016), (.165, .108, .050), (.33, .235, .125), .58); K.leather(['strap'], (.026, .0135, .0065), (.074, .036, .016), (.19, .110, .055), .46); K.leather(['boot'], (.0095, .0065, .005), (.026, .017, .011), (.08, .052, .032), .55, mud=.2)
    b = K.on('bees'); w, l = K.K[b, 0], K.K[b, 1]; st = (np.sin(l * 38) > .1); c = np.where(st[:, None], V(.012, .008, .005), V(.62, .30, .025)); K.col[b] = mix(c, V(.45, .42, .36), w); K.rough[b] = .4; K.glow[b] = np.where(st, 0, .08) * (1 - w)
    K.steel(['iron', 'chain'], (.032, .033, .037), (.092, .094, .100), (.36, .36, .37), .42, .5, .4); K.steel(['lamp'], (.034, .018, .006), (.105, .058, .017), (.42, .27, .10), .40, 0, .3); K.steel(['tin'], (.040, .038, .037), (.130, .126, .120), (.42, .41, .39), .38, .8, .8); b = K.on('tin'); p = K.P[b]; so = smooth(.88, .98, p[:, 1] + (fbm(p, 20, 4) - .5) * .06); K.col[b] = mix(K.col[b], V(.010, .008, .007), so * .85); K.metal[b] *= 1 - so * .7; K.rough[b] = lerp(K.rough[b], .8, so)
    b = K.steel(['key'], (.036, .036, .038), (.105, .104, .104), (.44, .43, .41), .38, .9, .8); p = K.P[b]; loc = (p - J['weapon']) @ MO.WR3; col = np.zeros(len(p)); [np.maximum(col, smooth(.018, .014, np.abs(loc[:, 1] - y0)), out=col) for y0 in (-.535, -.500, .300, .345, .420, .765)]; col *= np.hypot(loc[:, 0], loc[:, 2]) > .0205; K.col[b] = mix(K.col[b], V(.30, .175, .050) * lerp(.4, 1.2, smooth(-.6, .3, K.mid[b]))[:, None], col); K.wood(['board'], (.030, .016, .007), (.110, .062, .028), grain=(8, 80, 80)); K.glass()
    # sewn (needle.py)
    import needle; K.sewing(['skirt', 'mantelet'], (.105, .075, .032), .0330, dark=.95); K.sewing(['apron'], (.30, .20, .075), .0300, dark=.86); W = K.needle(); W.seam(('sleeve', 'gaunt'), needle.arms(MO), (.150, .105, .050), both=True)
    return K.done()
WORN = dict(hat=1, skirt=2, mantelet=2, bodice=2, sleeve=2, glove=3, gaunt=3, boot=4, lamp=5)
def loose(t, v): y = v[:, 1]; return dict(skirt=.85 * smooth(.95, .12, y), apron=.75 * smooth(.95, .25, y), mantelet=.35 * smooth(1.40, 1.22, y), ribbon=.8 * smooth(1.70, 1.40, y) * (v[:, 2] < -.3), veil=.10 * smooth(1.72, 1.6, y) * smooth(1.48, 1.55, y)).get(t, 0 * y)
if __name__ == '__main__': ink, st = (.035, .033, .038), (.55, .32, .07); H.main(paint, WORN, loose, dict(skirt=ink, mantelet=ink, bodice=ink, sleeve=ink, ribbon=(.02, .02, .022), hat=st, skep=st, apron=(.4, .22, .05), sash=(.5, .28, .05), veil=(.16, .14, .12), gaunt=(.35, .25, .13), glove=(.35, .25, .13), honey=(.8, .4, .05), cord=st, knot=st, grip=st, bees=(.8, .45, .05), board=(.2, .12, .05), strap=(.12, .06, .03), boot=(.05, .035, .025), glass=(1, .6, .2), face=(.4, .25, .18)))
