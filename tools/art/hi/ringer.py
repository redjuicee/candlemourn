"""The Ringer: a short verdigris cape over a bell-ringer's coat, sheepskin at the neck, a leather cap with flaps against the noise, a coil of bell rope, and a bell as big as a head in the fork of his pole.

    python3 tools/art/hi/ringer.py make [piece ...] | clay | bake | paint | file        (steps as in mourner.py, docs/LOOK.md)
"""
from faces import PALE, WEATHERED, alive, living
from trades import *
STD = dict(hemFL=30, hemSL=90, hemBL=150, hemBR=210, hemSR=270, hemFR=330)
H = Hero('ringer', 1.045, dx=.062, hx=.03, panels=STD, y2=.70); J = H.J
H.weights['ropes'] = lambda q: chain(H.old, ['hips', 'rope1', 'rope2'], lambda z: np.interp(z[:, 1], [.64, .76, .90, .96], [2, 1, 1, 0]), [0, 1, 2])(q)
H.weights['head2'] = lambda q: MO.two(q, 'head', 'neck', smooth(1.68, 1.56, q[:, 1]) * .5)
trunk_f = round_([(.86, .245, .195, 0), (.985, .236, .190, .004), (1.06, .238, .194, .012), (1.16, .246, .196, .016), (1.27, .260, .190, .008), (1.37, .266, .180, -.002), (1.46, .235, .145, -.008), (1.53, .12, .11, -.01)])
body_f = lambda p: smin(trunk_f(p), arms_(1.12)(p), .06)
body_m = lambda: MO.coll(body_f, (-.82, .80, -.30), (.82, 1.72, .30))
ROWS, WIDE = [.35, .55, .75, .90, .97], [.400, .355, .300, .252, .236]
def hoop(p): y = p[:, 1]; r = np.interp(y, ROWS, WIDE) - .012; q = np.hypot(p[:, 0], p[:, 2] / .87) - r; return smax(smax(q * .85, y - 1.0, .03), .30 - y, .01)
hoop_m = lambda: MO.coll(hoop, (-.48, .24, -.42), (.48, 1.04, .42), .016)

@H.part
def skirt():
    hem = lambda n: .455 + (.035 if 'F' in n else 0) - (.02 if 'B' in n else 0); out, lay = skirts(H, [hoop_m(), body_m()], ROWS, WIDE, hem, folds=.9, amp=(.006, .040), torn=.55, tris=440, inner=110, lamp=(.385, .08, .165, .52, .78), bend=8); H.keep('skirt', lay[2:]); return out
@H.part
def cape():
    long = lambda back, side: .425 + .115 * back ** 1.4 + .085 * side ** 2; lay = [body_m()] + H.lay('skirt')
    def keep(u, v, P): q = np.stack([np.cos(u * 6.283) * 4, np.sin(u * 6.283) * 4, 0 * u], 1); return (1 - v) - .008 - .045 * ridge(q, 2.0, 29, 2) ** 5
    p, G = H.cape('cape', long, gap=5, y0=1.560, r0=.125, slope=(13, 36), lay=lay, tris=2700, inner=300, by=.016, keep=keep, sq=1.10, bend=16, frames=50, density=1.25, seed=31); H.keep('cape', G); return p
def on_cape(P, off):
    """Lays a path on the cape's outside."""
    G = H.lay('cape'); f = tri(quads(*G.shape[:2])); v = G.reshape(-1, 3); n = vnormals(v, f); n = n if (n * (v * [1, 0, 1] + [0, .3, 0])).sum() > 0 else -n; v = v + n * .010; P = np.asarray(P, float)
    d, i = cKDTree(v).query(P, k=12); w = 1 / np.maximum(d, .004) ** 2; w /= w.sum(1, keepdims=True); q = (v[i] * w[..., None]).sum(1); m = norm((n[i] * w[..., None]).sum(1)); return q + m * off
@H.part
def coil():
    """The bell rope he took down, over the left shoulder and round under the right arm: three turns, with the woollen grip on his chest."""
    out = []
    for k, (dx, dy) in enumerate(((0, 0), (.044, .016), (.086, .034))):
        A = [(.150 + dx * .8, 1.50, -.045), (.135 + dx, 1.46, .09), (.070 + dx * .9, 1.36 + dy, .19), (-.045 + dx * .7, 1.25 + dy, .23), (-.17 + dx * .4, 1.165 + dy, .22), (-.29, 1.125 + dy, .13), (-.33, 1.115 + dy, 0), (-.29, 1.125 + dy, -.14), (-.16 + dx * .4, 1.165 + dy, -.23), (-.03 + dx * .7, 1.27 + dy, -.24), (.075 + dx * .9, 1.40 + dy, -.18), (.150 + dx * .8, 1.50, -.045)]
        C, _ = spline(A, 60); C = on_cape(C, .015); C = ndi.gaussian_filter1d(C, 1.6, axis=0, mode='wrap'); r = .0178
        out.append(rope('coil', C, r, density=1.0, weights=('mantle',), seg=46, sides=6, thick=(lambda s: 1 + .55 * smooth(.10, .13, s) * smooth(.36, .33, s)) if k == 1 else None))
    return out
@H.part
def collar():
    def f(p):
        a = polar(p, -.010); y = 1.545 + .018 * np.sin(a * 2 + 3) - .055 * np.maximum(np.cos(a), 0) ** 2 + .012 * np.maximum(-np.cos(a), 0); r = .170; c = np.stack([np.sin(a) * r, y, np.cos(a) * r * .90 - .010], 1); q = p - c; o = (q * np.stack([np.sin(a), 0 * a, np.cos(a)], 1)).sum(1); return (np.sqrt((o / .054) ** 2 + (q[:, 1] / .050) ** 2) - 1) * .050
    return [fleece('ruff', f, (-.30, 1.42, -.28), (.30, 1.68, .28), weights=('cowl',), tris=900, density=.85, deep=.026, k=26)]
C0 = V(0, 1.690, .012)
FACE, OWN = living((0, 1.640, .060), .112, 900, nose=1.25, wide=1.04, jaw=1.1, old=1.0, smile=-.05, lids=.26, cheeks=.70, eye=.86)
@H.part
def head():
    out = [FACE()]
    def mass(q): s = MO.sym(q); d = smin(ball(q, (0, -.092, .050), (.086, .070, .056)), limb(q, (0, -.12, .062), (0, -.225, .098), .072, .024), .05); d = smin(d, limb(s, (.060, -.045, .025), (.040, -.10, .045), .032, .045), .03); return smin(d, smin(limb(s, (.004, -.036, .086), (.058, -.052, .062), .019, .012), limb(s, (.058, -.052, .062), (.082, -.080, .054), .012, .005), .01), .008)
    v, f = sculpt(lambda p: smax(smin(ball(p, (0, 1.670, .000), (.122, .135, .118)), limb(p, (0, 1.62, -.03), (0, 1.52, -.02), .115, .125), .03), p[:, 2] - .075, .02), (-.16, 1.44, -.17), (.14, 1.82, .10), .006); out.append(Piece(v, f, 'coif', ['head'], None, 90, .4)); out.append(beard((0, 1.640, .060), mass, (-.15, -.27, -.05), (.15, .02, .19), tris=760, density=1.1)); return out
def shell(p, r, y0=-.02):
    """The cap: four pieces of hide drawn over a block."""
    q = p - C0; a = np.arctan2(q[:, 0], q[:, 2]); d = ball(q, (0, .005, -.006), (.143 * r, .168 * r, .150 * r)); s = np.abs(np.sin(a * 2 + np.pi / 4 * 2)); d = d + .010 * fall(s, 0, .16) * smooth(.0, .06, np.hypot(q[:, 0], q[:, 2])) - .0045 * fall(s, .22, .08) + (fbm(p, 16, 5, 3) - .5) * .008; return d
@H.part
def cap():
    out = []
    def dome(p): q = p - C0; d = shell(p, 1.0); d = smax(d, -shell(p, .93), .003); return smax(d, -.012 - q[:, 1], .004) * .85
    v, f = biggest(*sculpt(dome, C0 - V(.18, .05, .19), C0 + V(.18, .20, .18), .0034)); out.append(Piece(v, f, 'cap', ['head'], None, 620, 1.35))
    # two brass straps that cross under the button
    def metal(p):
        q = p - C0; r = np.hypot(q[:, 0], q[:, 2]); d = np.full(len(p), 9., np.float32); base = np.abs(shell(p, 1.02)) - .0042
        for w in (q[:, 0], q[:, 2] + .006): d = np.minimum(d, smax(base, np.maximum(np.abs(w) - .0135, .012 - q[:, 1]), .002))
        d = np.minimum(d, ball(q, (0, .182, -.006), (.026, .020, .026))); d = np.minimum(d, np.maximum(np.hypot(q[:, 0], q[:, 2] + .006) - .038, np.abs(q[:, 1] - .170) - .005))
        for a in range(4):
            for y in (.045, .085, .125): h = np.sqrt(max(0, 1 - (y / .172) ** 2)); d = np.minimum(d, ball(q, (math.sin(a * np.pi / 2) * .150 * h, y, math.cos(a * np.pi / 2) * .157 * h - .006), .0085))
        return d * .85
    v, f = biggest(*sculpt(metal, C0 - V(.18, .01, .19), C0 + V(.18, .22, .18), .0028), 1, 200); out.append(Piece(v, f, 'brass', ['head'], None, 420, .9))
    def band(p): a = polar(p, .010); c = np.stack([np.sin(a) * .147, 1.700 + .010 * np.cos(a) + .006 * np.sin(a * 3), np.cos(a) * .154 + .008], 1); q = p - c; o = (q * np.stack([np.sin(a), 0 * a, np.cos(a)], 1)).sum(1); return (np.sqrt((o / .024) ** 2 + (q[:, 1] / .036) ** 2) - 1) * .024
    out.append(fleece('fleece', band, C0 - V(.22, .07, .22), C0 + V(.22, .09, .22), bones=['head'], tris=620, density=.85, deep=.020, k=36))
    # flaps: two shields of hide with their wool showing, and one at the back
    def flaps(p, wool):
        s = MO.sym(p); t = (1.712 - s[:, 1]) / .195; w = np.interp(t, [-.05, .3, .7, 1.02], [.078, .096, .084, .034]); x0 = .150 + .066 * np.clip(t, 0, 1) ** 1.3 - .030 * ((s[:, 2] - .004) / .09) ** 2; e = np.maximum(np.abs(s[:, 2] - .004 + .012 * t) - w, np.maximum(-t, t - 1.0) * .195)
        if not wool: return smax(np.abs(s[:, 0] - x0) * .92 - .0075 + .004 * fall(np.abs(e), .018, .006), e, .008)
        return np.minimum(smax(np.abs(s[:, 0] - x0 + .013) * .9 - .009, e + .004, .012), np.hypot(np.maximum(np.abs(s[:, 0] - x0) - .002, 0), np.minimum(np.abs(e), 9)) - .014)
    lo, hi_ = (.09, 1.49, -.13), (.27, 1.76, .14); v, f = biggest(*sculpt(lambda p: flaps(p, False) * .85, lo, hi_, .0036)); a = Piece(v, f, 'cap', ['head'], None, 190, 1.2); out += [a, a.mirrored()]
    v, f = biggest(*sculpt(lambda p: (flaps(p, True) - .013 * (lumps(p, 38) - .45)) * .7, lo, hi_, .0040)); a = Piece(v, f, 'fleece', ['head'], None, 330, .8); out += [a, a.mirrored()]
    def nape(p): a = np.arctan2(p[:, 0], -(p[:, 2] - .012)); r = np.hypot(p[:, 0], p[:, 2] - .012); y = p[:, 1]; R = np.interp(y, [1.56, 1.63, 1.71], [.180, .158, .148]); return smax(np.abs(r - R) - .010, np.maximum(np.abs(a) - .95, np.maximum(1.565 + .02 * np.cos(a * 3) - y, y - 1.715)) * .15 / .15, .010) * .7
    v, f = biggest(*sculpt(nape, (-.22, 1.53, -.24), (.22, 1.74, .06), .0040)); q = Piece(v, f, 'cap', None, None, 220, 1.0); q.weights = ('head2',); return out + [q]
@H.part
def torso():
    def tr(p): d = trunk_f(p); a = polar(p); return (d - .010 * np.sin(a * 11 + p[:, 1] * 6) * smooth(1.0, 1.1, p[:, 1]) * smooth(1.4, 1.2, p[:, 1])) * .8
    v, f = sculpt(tr, (-.32, .84, -.25), (.32, 1.56, .25), .0050); a = Piece(v, f, 'coat', None, None, 380, .6); a.weights = ('trunk',)
    def un(p): y = p[:, 1]; an = polar(p); r = np.interp(y, [.60, .75, .95], [.235, .222, .205]) + .008 * np.sin(an * 7 + 1); q = np.hypot(p[:, 0], p[:, 2] / .80) - r; return smax(np.abs(q) * .85 - .006, np.maximum(y - .97, .60 + .012 * np.sin(an * 14) - y), .004)
    v, f = sculpt(un, (-.28, .56, -.24), (.28, 1.0, .24), .0055); b = Piece(v, f, 'under', None, None, 260, .4); b.weights = ('mail',); return [a, b]
@H.part
def belt():
    out = []
    def b1(p): a = polar(p); r = np.sqrt((p[:, 0] / .262) ** 2 + (p[:, 2] / .222) ** 2) - 1; y = p[:, 1] - .980 - .006 * np.sin(a + 1); d = box(np.stack([r * .23, y, 0 * y], 1), (.012, 0, 0), (.013, .049, 1), .006); return (d + .003 * fall(np.abs(y), .036, .005)) * .8
    v, f = sculpt(b1, (-.32, .89, -.28), (.32, 1.07, .28), .0040); out.append(Piece(v, f, 'belt', ['hips'], None, 320, .95))
    def plate(p):   # a buckle like a small gong, and four hand bells beside it
        q = wax.turn(p, (0, .980, .234), pitch=-4); r = np.hypot(q[:, 0], q[:, 1]); z = q[:, 2]; d = np.maximum(r - .058, np.abs(z - .004 * np.cos(r * 60)) - .006); d = np.minimum(d, np.hypot(r - .055, z - .003) - .0075); d = np.minimum(d, np.hypot(r - .034, z - .005) - .0035); return np.minimum(d, ball(q, (0, 0, .008), (.014, .014, .010)))
    v, f = sculpt(plate, (-.08, .90, .18), (.08, 1.06, .275), .0024); out.append(Piece(v, f, 'brass', ['hips'], None, 220, 1.2))
    for k, (deg, s) in enumerate(((-33, 1.0), (-50, 1.16), (-68, 1.34))):
        a = math.radians(deg); c = V(math.sin(a) * .292, .930, math.cos(a) * .248)
        out.append(turned('bells', [(0, .058), (.014, .057), (.021, .044), (.025, .010), (.034, -.018), (.044, -.034), (.043, -.040), (.030, -.030), (0, -.020)], n=40, c=(0, 0, 0), ripple=lambda th, t, q: .0022 * (fall(q[1], .036, .004) + fall(q[1], -.010, .004)), seg=10, density=1.1)); p = out[-1]; p.v = p.v * s + c; p.low = (p.low[0] * s + c, p.low[1]); p.bones = ['hips']
        out.append(rope('ties', [c + V(0, .060 * s, 0), c + V(0, .085 * s, 0) * .98 + V(0, 0, -.004), c + V(0, .115 * s, -.012)], .0085, bones=['hips'], sides=5, seg=4, density=.6))
    return out
@H.part
def grips():
    """The spare rope behind his right hip with its woollen grip, and a tail of loose end."""
    P = [(-.20, .985, -.185), (-.20, .93, -.225), (-.21, .84, -.24), (-.215, .70, -.25), (-.222, .55, -.255), (-.225, .43, -.255), (-.225, .33, -.255)]; return [rope('sally', P, .0165, weights=('ropes',), seg=20, sides=7, thick=lambda s: 1 + 1.45 * smooth(.30, .36, s) * smooth(.86, .80, s) + .25 * smooth(.93, 1, s), density=1.0)]
@H.part
def limbs():
    f_ = norm(MO.WR - MO.EL); out = [upper(H, 'sleeve', 1.22, end=.10, tris=330)]
    def brace(p):
        t = (p - MO.EL) @ f_; q = p - MO.EL - t[:, None] * f_; r = np.linalg.norm(q, axis=1); u = norm(np.cross(f_, V(0, 0, 1))); h = np.arctan2(q @ np.cross(f_, u), q @ u); R = np.interp(t, [.05, .12, .25, .32], [.080, .072, .056, .054]); d = smax(np.abs(r - R) - .007, np.abs(t - .190) - .105, .004)
        for y in (.115, .180, .25): d = np.minimum(d, smax(np.abs(r - R - .008) - .005, np.abs(t - y) - .011, .003))
        for y in (.088, .294): d = np.minimum(d, np.hypot(r - R - .003, t - y) - .0075)
        return d * .8
    v, f = biggest(*sculpt(brace, np.minimum(MO.EL, MO.WR) - .12, np.maximum(MO.EL, MO.WR) + .12, .0034)); out.append(Piece(v, f, 'brace', ['foreL'], None, 330, 1.0))
    out += [H.fist('glove', tris=560, k=1.10), trouser(H, k=1.18), shaped_boot(H, k=1.12, top=.42, cuff=.085, tris=600, straps=((.085, .035, True), (.200, .0, False)))]; return [q for p in out for q in H.both(p)]
@H.part
def lamp(): return H.lamp(1.0)
@H.part
def pole():
    out = []; add = lambda p, bone='weapon': (H.onto(p), setattr(p, 'bones', [bone]), out.append(p))
    def shaft(p): y = p[:, 1]; a = np.arctan2(p[:, 0], p[:, 2]); return np.maximum(np.hypot(p[:, 0], p[:, 2]) - .0225 - .0018 * np.sin(y * 9) - .0014 * np.sin(a * 6), np.maximum(y - .82, -1.0 - y)) * .9
    v, f = sculpt(shaft, (-.035, -1.03, -.035), (.035, .85, .035), .0040); add(Piece(v, f, 'wood', None, None, 170, .85))
    add(rope('sally', [(0, y, 0) for y in np.linspace(-.36, .13, 9)], .0325, sides=8, seg=14, lay=3.2, density=1.1, thick=lambda s: .80 + .28 * np.sin(np.pi * np.clip(s, 0, 1)) ** .6))
    def iron(p):
        y = p[:, 1]; r = np.hypot(p[:, 0], p[:, 2]); d = np.full(len(p), 9., np.float32)
        for y0, y1, R in ((-1.06, -.93, .031), (-.385, -.355, .030), (.125, .155, .031), (.70, .83, .037)):
            d = np.minimum(d, np.maximum(r - R, np.maximum(y0 - y, y - y1)))
            for e in (y0 + .005, y1 - .005): d = np.minimum(d, np.hypot(r - R, y - e) - .0065)
        d = np.minimum(d, limb(p, (0, -1.05, 0), (0, -1.10, 0), .020, .007)); s = np.stack([p[:, 0], y, np.abs(p[:, 2])], 1)
        d = np.minimum(d, tube(s, [(0, .80, 0), (0, .845, .080), (0, .885, .172), (0, .955, .222), (0, 1.07, .232), (0, 1.190, .232)], [.030, .027, .024, .0225, .0215, .0235], .012)); d = np.minimum(d, box(s, (0, 1.183, .232), (.034, .030, .020), .006)); d = np.minimum(d, np.maximum(np.hypot(s[:, 0], y - 1.180) - .017, np.abs(s[:, 2] - .245) - .030))   # the gudgeons run in two bearings
        for y0, z in ((.905, .192), (1.02, .231)): d = np.minimum(d, np.maximum(np.abs(np.hypot(s[:, 0], s[:, 2] - z) - .026) - .004, np.abs(y - y0) - .012))
        return d * .9
    v, f = sculpt(iron, (-.06, -1.13, -.31), (.06, 1.24, .31), .0034); add(Piece(v, f, 'iron', None, None, 1000, .8))
    def stock(p): z = np.abs(p[:, 2]); h = np.interp(z, [0, .09, .15, .22], [.058, .054, .040, .036]); d = box(np.stack([p[:, 0], (p[:, 1] - 1.180) * .040 / h, p[:, 2]], 1), (0, 0, 0), (.040, .040, .214), .010); return (d + .004 * (fbm(p, (40, 40, 5), 3, 3) - .5)) * .7
    v, f = sculpt(stock, (-.07, 1.09, -.24), (.07, 1.27, .24), .0036); add(Piece(v, f, 'stock', None, None, 160, 1.0), 'bell')
    def straps(p):
        d = np.full(len(p), 9., np.float32); z = np.abs(p[:, 2])
        for c, h in ((.055, .062), (.150, .046)): e = box(np.stack([p[:, 0], p[:, 1] - 1.180, 0 * z], 1), (0, 0, 0), (.044, h, 1), .010); d = np.minimum(d, np.maximum(np.abs(e) - .0045, np.abs(z - c) - .013)); d = np.minimum(d, ball(np.stack([np.abs(p[:, 0]), p[:, 1] - 1.180, z], 1), (.049, 0, c), .009))
        for zz in (-.030, .030): d = np.minimum(d, np.hypot(np.hypot(p[:, 0], (p[:, 1] - 1.135) * .8) - .030, p[:, 2] - zz) - .009)
        return d * .8
    v, f = sculpt(straps, (-.08, 1.07, -.19), (.08, 1.27, .19), .0032); add(Piece(v, f, 'iron', None, None, 330, .8), 'bell')
    e = fall; prof = [(0, 1.150), (.030, 1.149), (.066, 1.143), (.100, 1.118), (.119, 1.075), (.127, 1.000), (.140, .935), (.168, .880), (.202, .842), (.212, .822), (.208, .812), (.188, .822), (.158, .872), (.126, .935), (.112, 1.03), (.090, 1.090), (0, 1.100)]
    rip = lambda th, t, q: (.0050 * (e(q[1], 1.090, .0045) + e(q[1], 1.072, .0035) + e(q[1], .968, .004) + e(q[1], .905, .0045) + e(q[1], .890, .0035)) + .004 * e(q[1], .834, .010) - .011 * np.exp(-((((th / 6.283) - .62) / .035) ** 2 + ((q[1] - .87) / .035) ** 2)) + .0022 * (fbm(np.stack([np.sin(th) * 3, np.cos(th) * 3, 0 * th + q[1] * 20], 1), 1.0, 4, 2) - .5)) * (t < .55)
    p = turned('bell', prof, n=110, ripple=rip, seg=22, density=1.35, keep=[0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16]); add(p, 'bell')
    def clap(p): return smin(limb(p, (0, 1.09, 0), (0, .85, 0), .0105, .013), smin(ball(p, (0, .845, 0), (.042, .046, .042)), limb(p, (0, .82, 0), (0, .775, 0), .018, .012), .02), .015) * .9
    v, f = sculpt(clap, (-.06, .74, -.06), (.06, 1.12, .06), .0036); add(Piece(v, f, 'iron', None, None, 170, .7), 'bell'); return out

# ------------------------------------------------------------------------------------------------ paint
VERDI = dict(dark=(.0015, .0125, .0140), base=(.0026, .0330, .0305), light=(.0048, .0560, .0480), crest=(.016, .098, .082))
def frieze(K, b, wide):
    """Bells in a row between two cords, in brass thread, along the hem of the cape."""
    u, v, e = K.K[b, 0], K.K[b, 1], K.K[b, 2] * .06; low = smooth(.70, .80, v); n = round(wide / .078); x = (u * n) % 1 - .5; d = bell2d(x * .078 / .036, (e - .0385) / -.036) * .036; r = np.hypot(x * .088, 0) ; g = smooth(.0010, -.0010, d) * low; dots = smooth(.0060, .0045, np.hypot((np.abs(x) - .5) * .078, (e - .038))) * low; return np.maximum(g, dots)
def paint(M, tags):
    K = Trade(M, tags); mix = K.mix; gold = (.200, .108, .030)
    for t, w, a in (('cape', 3.0, .55), ('skirt', .42, .35)):
        b = K.wool([t], **VERDI, dust=.30, mud=.62 if t == 'skirt' else 0, stain=.45, trim=(gold, .005, .0165 if t == 'cape' else .0125, .8)); p = K.P[b]; g = frieze(K, b, w) if t == 'cape' else 0 * p[:, 0]; e = K.K[b, 2] * .06; g = np.maximum(g, smooth(.0022, .0010, np.abs(e - .0205)) * smooth(.70, .80, K.K[b, 1]) * .9 if t == 'cape' else 0); worn = lerp(.35, 1, smooth(.28, .52, fbm(p, 24, 81, 3))); shade = lerp(.25, 1, smooth(-.6, .3, K.mid[b]))
        K.col[b] = mix(K.col[b], V(*gold)[None] * shade[:, None] * 1.25, g * worn * .92); K.h[b] += .0020 * g * worn; K.rough[b] = lerp(K.rough[b], .58, g * worn); K.metal[b] = np.maximum(K.metal[b], .2 * g * worn)
        if t == 'cape':
            u, v = K.K[b, 0], K.K[b, 1]; K.col[b] *= (lerp(1.16, .62, smooth(.30, .92, v + .25 * (fbm(p, 9, 97) - .5))))[:, None]; s = np.abs(((u + .125) * 4) % 1 - .5) / 4 * 2.6 * v; q = smooth(.0042, .0016, s); K.h[b] -= .0022 * q; K.col[b] = mix(K.col[b], K.col[b] * .3, q * .8); q = smooth(.0022, .0012, np.abs(s - .011)) * (np.sin(v * 330) > -.2); K.col[b] = mix(K.col[b], V(*gold) * .8, q * .6 * worn)
            soot = smooth(.52, .74, fbm(p, (6, 9, 6), 131, 4)); K.col[b] = mix(K.col[b], V(.0045, .0085, .0085), soot * .62)
        if t == 'cape':   # the ringers' mark on his back: a bell in a ring of cord
            x, y = p[:, 0] / .125, (1.305 - p[:, 1]) / .125; r = np.hypot(x, y); d = np.minimum(np.abs(r - 1) - .065, np.abs(r - .83) - .022); d = np.minimum(d, bell2d(x / 1.02, y / 1.02)); d = np.maximum(d, -(np.maximum(np.abs(y - .22) - .022, np.abs(x) - .30))); g = smooth(.012, -.012, d) * (p[:, 2] < -.05) * worn; K.col[b] = mix(K.col[b], V(.27, .185, .075) * shade[:, None], g * .95); K.h[b] += .0022 * g; K.rough[b] = lerp(K.rough[b], .6, g)
    K.wool(['coat', 'sleeve'], (.0012, .008, .0085), (.0020, .020, .0185), (.0035, .034, .029), (.011, .062, .052), dust=.2, stain=.4); K.wool(['under', 'trousers'], (.007, .005, .004), (.016, .0115, .0085), (.028, .020, .014), (.050, .037, .027), dust=.2, mud=.45, stain=.4)
    K.flat(['cape_in', 'skirt_in'], (.030, .015, .0065), .95); b = K.on('cape_in', 'skirt_in'); K.col[b] *= lerp(.5, 1.2, fbm(K.P[b], 12, 4))[:, None]
    K.fleece(['fleece'], (.030, .024, .018), (.20, .175, .135)); K.fleece(['ruff'], (.0075, .0055, .0042), (.062, .044, .030), .2); K.flat(['coif'], (.010, .006, .004)); alive(K, K.on('face'), OWN, WEATHERED, eye=0.86, iris=(.050, .085, .095), brow=(.30, .26, .20), thick=1.7, stubble=.2, red=1.0); K.hair('beard', (.060, .052, .044), (.33, .30, .255))
    b = K.leather(['cap'], (.017, .0072, .0040), (.050, .0205, .0095), (.17, .085, .040), .44); q = K.P[b] - C0; K.leather(['brace', 'belt'], (.020, .0105, .006), (.058, .029, .014), (.17, .095, .045), .44); K.leather(['glove'], (.028, .0145, .008), (.072, .037, .018), (.18, .105, .055), .52); K.leather(['boot'], (.013, .0080, .0055), (.036, .021, .0125), (.10, .060, .034), .58, mud=.30)
    b = K.on('glove', 'boot', 'belt', 'brace'); K.col[b] *= .85
    hemp = ((.045, .027, .012), (.215, .140, .066)); K.rope(['coil'], *hemp, stripe=lambda u, m, p: [(smooth(.10, .13, u) * smooth(.36, .33, u) * (p[:, 0] > 9), VERDI['crest'])]); b = K.on('coil'); K.rope(['ties'], *hemp)
    def sal(u, m, p): on = smooth(.29, .33, u) * smooth(.88, .84, u); long = np.abs(p[:, 0] - J['weapon'][0]) < .08; on = np.where(long, 1, on); s = (m / .058) % 2; q = smooth(.95, 1.05, s) * smooth(2, 1.95, s); return [(on * (1 - q), (.33, .285, .20)), (on * q, (.0045, .075, .064))]
    K.rope(['sally'], *hemp, stripe=sal); b = K.on('sally'); K.h[b] += (fbm(K.P[b], 160, 9, 2) - .5) * .004
    K.steel(['iron', 'chain'], (.032, .033, .037), (.090, .092, .100), (.34, .345, .36), .42, .5, .4); K.steel(['lamp'], (.034, .018, .006), (.105, .058, .017), (.42, .27, .10), .40, 0, .3); K.steel(['brass'], (.085, .046, .014), (.24, .140, .040), (.62, .42, .17), .33, 0, .3); K.bronze(['bells'], patina=.25)
    b = K.bronze(['bell'], dark=(.050, .031, .010), base=(.200, .118, .034), edge=(.66, .47, .20), patina=.95); v = K.K[b, 1]; inside = smooth(.555, .575, v); K.col[b] = mix(K.col[b], V(.012, .009, .006), inside * .9); K.metal[b] *= 1 - inside * .7
    # its name goes round it, between the mouldings
    q = K.P[b]; loc = (q - J['weapon']) @ MO.WR3; y = loc[:, 1]; th = K.K[b, 0] * 2 * np.pi; n = 26; x = (th / 6.283 * n) % 1 - .5; i = np.floor(th / 6.283 * n); yy = (y - .936) / .022; hsh = lambda k: noise(np.stack([i * 7.3 + k, 0 * i, 0 * i], 1), 1.0, 3 + k); stem = np.minimum(np.abs(x + .22), np.where(hsh(1) > .45, np.abs(x - .20), 9)); bar = np.where(hsh(2) > .5, np.abs(yy - .8), np.abs(yy)) * .35 + 9 * (np.abs(x) > .25); let = smooth(.11, .06, np.minimum(stem, bar)) * smooth(1.05, .95, np.abs(yy)) * (i % 7 != 0) * (1 - inside); K.h[b] += let * .0030; K.col[b] = mix(K.col[b], V(.50, .34, .13), let * .55); K.rough[b] = lerp(K.rough[b], .30, let * .6)
    K.wood(['wood'], (.016, .0085, .0045), (.060, .034, .018)); K.wood(['stock'], (.022, .011, .005), (.085, .046, .021), grain=(70, 70, 5)); K.glass()
    # sewn (needle.py)
    import needle; K.sewing(['skirt'], (.115, .125, .085), .0305, dark=.9); W = K.needle(); arm = needle.arms(MO); W.seam(('sleeve',), arm, (.105, .115, .080)); W.seam(('cape',), needle.plane((1, 0, 0), side=(0, 0, -1)), (.115, .125, .085), both=True); W.seam(('cap',), needle.plane((1, 0, 0)), (.16, .10, .055), deep=.2); W.hem(('under',), (.09, .07, .05), .022)
    return K.done()
WORN = dict(cap=1, cape=2, skirt=2, coat=2, sleeve=2, glove=3, boot=4, lamp=5)
def loose(t, v): y = v[:, 1]; return dict(skirt=.7 * smooth(.95, .45, y), cape=.40 * smooth(1.40, 1.10, y), sally=.5 * smooth(.9, .4, y) * (v[:, 2] < -.12)).get(t, 0 * y)
if __name__ == '__main__': teal = (.02, .16, .14); H.main(paint, WORN, loose, dict(cape=teal, skirt=teal, coat=(.02, .1, .09), sleeve=(.02, .1, .09), fleece=(.5, .43, .33), cap=(.16, .08, .035), coil=(.4, .27, .13), sally=(.4, .35, .2), bell=(.4, .25, .07), bells=(.4, .25, .07), brass=(.45, .28, .08), glass=(1, .6, .2), boot=(.07, .04, .03), glove=(.10, .06, .03), belt=(.1, .05, .03), brace=(.1, .05, .03), beard=(.4, .37, .33), face=(.35, .19, .12), trousers=(.05, .04, .03), under=(.05, .04, .03)))
