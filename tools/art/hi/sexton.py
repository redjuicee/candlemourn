"""The Sexton: a wide hat gone green in the rain, an oilskin yoke, sleeves rolled over bare forearms, a digger's apron stiff with clay, a lamp on his chest, a winding sheet on his back, and the spade.

    python3 tools/art/hi/sexton.py make [piece ...] | clay | bake | paint | file        (steps as in mourner.py, docs/LOOK.md)
"""
from faces import PALE, WEATHERED, alive, living
from trades import *
PN = dict(hemF=0, hemSL=80, hemBL=148, hemBR=212, hemSR=280)
H = Hero('sexton', 1.0, dx=.018, hx=.01, panels=PN, y2=.62); J = H.J
trunk_f = round_([(.86, .200, .160, 0), (.985, .186, .150, 0), (1.06, .186, .152, -.004), (1.16, .196, .160, -.014), (1.27, .212, .172, -.026), (1.37, .222, .172, -.034), (1.46, .19, .145, -.026), (1.53, .10, .09, -.01)])
body_m = lambda: MO.coll(lambda p: smin(trunk_f(p), arms_(1.05)(p), .06), (-.78, .80, -.30), (.78, 1.72, .30))
ROWS, WIDE = [.20, .30, .45, .62, .90, .97], [.345, .330, .300, .265, .205, .192]
def hoop(p): y = p[:, 1]; r = np.interp(y, ROWS, WIDE) - .012; return smax(smax((np.hypot(p[:, 0], p[:, 2] / .86) - r) * .85, y - 1.0, .03), .20 - y, .01)
hoop_m = lambda: MO.coll(hoop, (-.42, .14, -.38), (.42, 1.04, .38), .016)

@H.part
def skirt():
    out, lay = skirts(H, [hoop_m(), body_m()], ROWS, WIDE, lambda n: .37 + (.05 if 'S' in n else -.03), half=(40, 38, 38), folds=1.0, amp=(.006, .048), torn=1.25, tris=480, inner=110, only=('hemSL', 'hemBL', 'hemBR', 'hemSR'), bend=5); H.keep('skirt', lay[2:]); return out
@H.part
def apron():
    """Hide, never washed; its lower half is as stiff as a board with clay."""
    out, lay = skirts(H, [hoop_m(), body_m()] + H.lay('skirt'), ROWS, [w + .006 for w in WIDE], lambda n: .27, half=(45, 45, 45), folds=.75, amp=(.003, .020), torn=.8, tris=620, inner=140, only=('hemF',), bend=22, tag='apron', by=.013)
    def bib(p): y = p[:, 1]; w = np.interp(y, [.96, 1.08, 1.22, 1.36], [.150, .142, .122, .088]); d = np.abs(trunk_f(p) - .016 - .004 * np.sin(p[:, 0] * 38 + 1)) - .0065; return smax(smax(d, np.maximum(np.abs(p[:, 0]) - w, np.maximum(y - 1.36, .95 - y)), .004), -.02 - p[:, 2], .01) * .85
    v, f = biggest(*sculpt(bib, (-.20, .92, -.02), (.20, 1.40, .24), .0036)); q = Piece(v, f, 'bib', None, None, 300, 1.1); q.weights = ('trunk',); return out + [q]
@H.part
def yoke():
    """Tarred cloth over the shoulders, near black, wet."""
    def keep(u, v, P): q = np.stack([np.cos(u * 6.283) * 4, np.sin(u * 6.283) * 4, 0 * u], 1); return (1 - v) - .01 - .13 * fbm(q, 1.4, 23, 2) ** 1.7 - .09 * ridge(q, 2.1, 29, 2) ** 4
    p, G = H.cape('yoke', lambda b, s: .315 + .075 * b ** 1.3 + .055 * s ** 2, gap=9, y0=1.555, r0=.115, slope=(14, 40), lay=[body_m()] + H.lay('skirt'), tris=1700, inner=240, by=.013, keep=keep, rows=28, cols=130, bend=9, seed=12, frames=50, density=1.15, sq=1.06); H.keep('yoke', G); return p
@H.part
def muffler():
    def f(p):
        a = polar(p, -.004); d = np.full(len(p), 9., np.float32)
        for k, (y, r, w, h) in enumerate(((1.520, .152, .046, .040), (1.566, .132, .040, .036))):
            c = np.stack([np.sin(a) * r, y + .020 * np.sin(a * 1.0 + k * 2) - .055 * np.maximum(np.cos(a), 0) ** 3, np.cos(a) * r * .92 - .006], 1); o = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); q = p - c; x, z = (q * o).sum(1), q[:, 1]; phi = np.arctan2(z, x); d = smin(d, (np.sqrt((x / w) ** 2 + (z / h) ** 2) - 1) * h - .006 * np.sin(phi * 3 + a * 2 + k) - .004 * np.sin(a * 7 + phi * 2), .004)
        return d * .7
    v, g = biggest(*sculpt(f, (-.24, 1.40, -.24), (.24, 1.64, .24), .0038)); a = Piece(v, g, 'muffler', None, None, 620, .9); a.weights = ('cowl',); a.mask[:, 0] = (polar(v, -.004) / (2 * np.pi)) % 1; P = [(-.075, 1.505, .155), (-.090, 1.46, .200), (-.098, 1.36, .222), (-.092, 1.25, .222), (-.085, 1.16, .205)]; b = strap('muftail', P, .050, .011, (0, 0, 1), weights=('mantle',), density=1.0, seg=10); return [a, b]
FACE, OWN = living((0, 1.663, .048), .112, 900, nose=1.35, wide=.98, jaw=.95, old=1.0, smile=-.1, lids=.40, cheeks=.60, eye=.84)
@H.part
def head():
    out = [FACE()]
    def mass(q): s = MO.sym(q); d = smin(limb(s, (.004, -.036, .092), (.044, -.050, .076), .020, .015), limb(s, (.044, -.050, .076), (.058, -.115, .060), .015, .006), .01); d = smin(d, ball(q, (0, -.088, .034), (.058, .040, .046)), .012); return smin(d, ball(q, (0, .0, -.066), (.094, .092, .062)), .02)
    out.append(beard((0, 1.660, .052), mass, (-.13, -.16, -.16), (.13, .12, .16), tris=430, density=.9, deep=.011)); return out
def droop(th, r): return smooth(.13, .38, r) * (.018 - .058 * np.cos(2 * th) * np.where(np.cos(th) > 0, .55, 1.15) - .026 * np.sin(3 * th + .8) - .016 * np.cos(5 * th) - .012 * np.sin(8 * th + 2))
@H.part
def hat_():
    rows = [(0, 1.918), (.045, 1.922), (.088, 1.910), (.118, 1.866), (.134, 1.808), (.139, 1.752), (.150, 1.722), (.205, 1.716), (.285, 1.704), (.350, 1.676), (.388, 1.648)]
    def dent(u, v, P):
        up = smooth(1.80, 1.92, P[:, 1]); x, z = P[:, 0], P[:, 2] - .012; d = -.034 * up * np.exp(-(x / .046) ** 2 - ((z + .005) / .075) ** 2) - .020 * np.exp(-(((np.abs(x) - .085) / .03) ** 2 + ((z - .075) / .04) ** 2)) * smooth(1.76, 1.84, P[:, 1]); r = np.hypot(x, z); return d + (fbm(P, 14, 21, 3) - .5) * .012 + .0035 * fall(r, .372, .006) * (P[:, 1] < 1.76)
    def keep(u, v, P): r = np.hypot(P[:, 0], P[:, 2] - .012); a = np.arctan2(P[:, 0], P[:, 2] - .012); rag = .385 - .016 * noise(np.stack([a * 2.2, 0 * a, 0 * a], 1), 1.0, 5) - .034 * np.exp(-((a - 2.25) / .055) ** 2) - .022 * np.exp(-((a + .9) / .04) ** 2); return rag - r
    p, G = hat(H, rows, wave=droop, ripple=dent, keep=keep, tris=1500, inner=380, by=.016); H.keep('hat', G)
    def band(q): p_ = q - V(0, 0, .012); r = np.hypot(p_[:, 0], p_[:, 2]); a = np.arctan2(p_[:, 0], p_[:, 2]); y = q[:, 1] - 1.748 - .004 * np.sin(a * 2 + 1); R = np.interp(q[:, 1], [1.72, 1.752, 1.79], [.153, .146, .142]); return smax(np.abs(r - R - .003 * np.sin(a * 9 + y * 60) * .8) - .008, np.abs(y) - .025, .005) * .8
    v, f = sculpt(band, (-.18, 1.70, -.17), (.18, 1.80, .19), .0036); b = Piece(v, f, 'band', ['head'], None, 260, .9)
    # a sprig of yew stuck in it, from the churchyard, and two candle ends he found
    rs = np.random.default_rng(4); L = []
    for k, (x0, d_) in enumerate((((-.150, 1.752, .030), (-.45, .52, -.72)), ((-.146, 1.750, .050), (-.70, .42, -.35)), ((-.150, 1.750, .005), (-.25, .40, -.95)))):
        a, d_ = V(*x0), norm(V(*d_)); s = norm(np.cross(d_, V(0, 1, 0))); L.append((a, a + d_ * .17, .0045, .0025))
        for j in range(9): t = .035 + j * .0155; q = a + d_ * t; sg = 1 if j % 2 else -1; L.append((q, q + (s * sg * .8 + d_ * .75 + V(0, .12, 0)) * (.042 - .0022 * j), .0060, .0030))
    def yew(p): d = np.full(len(p), 9., np.float32); [np.minimum(d, limb(p, *l), out=d) for l in L]; return d
    v, f = sculpt(yew, (-.34, 1.70, -.20), (-.08, 1.90, .10), .0032); y = Piece(v, f, 'yew', ['head'], None, 330, .7); v, f = sculpt(lambda q: ball(q, (0, 1.878, .008), (.042, .012, .046)), (-.06, 1.85, -.05), (.06, 1.90, .07), .004); g = Piece(v, f, 'plug', ['head'], None, 40, .8); return [*p, b, y, g]
@H.part
def torso():
    def tr(p): a = polar(p); y = p[:, 1]; return (trunk_f(p) - .009 * np.sin(a * 9 + y * 7) * smooth(1.0, 1.1, y) * smooth(1.4, 1.2, y)) * .8
    v, f = sculpt(tr, (-.28, .84, -.25), (.28, 1.56, .22), .0050); a = Piece(v, f, 'coat', None, None, 380, .6); a.weights = ('trunk',)
    def un(p): y = p[:, 1]; an = polar(p); r = np.interp(y, [.58, .75, .95], [.190, .180, .165]) + .007 * np.sin(an * 7 + 1); return smax(np.abs(np.hypot(p[:, 0], p[:, 2] / .80) - r) * .85 - .006, np.maximum(y - .97, .60 + .012 * np.sin(an * 14) - y), .004)
    v, f = sculpt(un, (-.24, .56, -.2), (.24, 1.0, .2), .0055); b = Piece(v, f, 'under', None, None, 220, .4); b.weights = ('mail',); return [a, b]
@H.part
def belt():
    out = []
    def b1(p): a = polar(p); r = np.sqrt((p[:, 0] / .214) ** 2 + (p[:, 2] / .180) ** 2) - 1; y = p[:, 1] - .982 - .006 * np.sin(a + 1); return box(np.stack([r * .19, y, 0 * y], 1), (.012, 0, 0), (.010, .030, 1), .005) * .8
    v, f = sculpt(b1, (-.27, .92, -.24), (.27, 1.04, .24), .0036); out.append(Piece(v, f, 'belt', ['hips'], None, 280, .9))
    def bk(p): q = p - V(0, .982, .186); e = np.maximum(np.maximum(np.abs(q[:, 0]) - .036, np.abs(q[:, 1]) - .040), np.abs(q[:, 2]) - .006); i = np.maximum(np.abs(q[:, 0]) - .023, np.abs(q[:, 1]) - .027); return np.minimum(smax(e, -i, .003), limb(q, (-.032, 0, .004), (.030, 0, .008), .0048, .004))
    v, f = sculpt(bk, (-.05, .92, .165), (.05, 1.04, .205), .0024); out.append(Piece(v, f, 'iron', ['hips'], None, 130, .9))
    # the lowering rope, four turns on a hook over his left hip
    for k in range(4): t = np.linspace(.2 * k, 2 * np.pi + .2 * k, 15); C = np.stack([.268 + .026 * (k % 2) + .012 * (k // 2) + .012 * np.sin(t * 3 + k), .800 + (.158 - .010 * k) * np.cos(t), -.050 + (.112 - .008 * k) * np.sin(t)], 1); out.append(rope('coil', C, .0165, bones=['hips'], seg=18, sides=5, density=.95))
    out.append(rope('coil', [(.255, .87, -.13), (.275, .845, -.10), (.300, .84, -.05), (.290, .845, 0), (.262, .86, .04)], .015, bones=['hips'], seg=7, sides=5, density=.9)); out.append(strap('strap', [(.205, .985, -.050), (.262, .985, -.05), (.325, .962, -.05), (.332, .915, -.05), (.285, .885, -.05)], .020, .006, (0, 1, 0), bones=['hips'], density=.8, seg=6, face=lambda C: norm(C - np.array([.262, .93, -.05]))))
    def keys(p):
        d = np.abs(np.hypot(p[:, 1] - .900, p[:, 2] - .085)); d = np.hypot(np.hypot(p[:, 1] - .900, p[:, 2] - .085) - .044, p[:, 0] + .236) - .0065
        for a_, l in ((-.42, .130), (.02, .155), (.44, .118)):
            o_ = V(-.240 - .010 * a_, .862, .085); e_ = norm(V(-.12, -math.cos(a_), math.sin(a_))); s_ = norm(np.cross(e_, V(1, 0, 0))); d = np.minimum(d, np.hypot(np.linalg.norm((p - o_ - e_ * .012) @ np.stack([e_, s_], 1), axis=1) - .020, (p - o_) @ np.cross(e_, s_)) - .0060); d = np.minimum(d, limb(p, o_ + e_ * .030, o_ + e_ * l, .0070, .0065))
            for t in (l - .008, l - .030): d = np.minimum(d, limb(p, o_ + e_ * t, o_ + e_ * t + s_ * .028, .0068, .0068))
        return d
    v, f = sculpt(keys, (-.31, .68, -.02), (-.19, .97, .20), .0026); out.append(Piece(v, f, 'iron', ['hips'], None, 330, .8)); return out
@H.part
def back():
    """A rolled winding sheet across the small of his back, and three pegs for whoever has no stone yet."""
    out = []; A = [V(-.270, 1.060, -.205), V(-.13, 1.100, -.262), V(.02, 1.125, -.282), (V(.16, 1.135, -.262)), V(.280, 1.125, -.200)]
    def roll(p):
        d = tube(p, A, [.066, .074, .078, .074, .066], .02); x = p[:, 0]; c = np.stack([x, np.interp(x, [a[0] for a in A], [a[1] for a in A]), np.interp(x, [a[0] for a in A], [a[2] for a in A])], 1); q = p - c; h = np.arctan2(q[:, 1], q[:, 2]); r = np.hypot(q[:, 1], q[:, 2]); d = d - .006 * np.sin(h * 3 + x * 30 + 2 * np.sin(x * 14)) + .013 * (fall(np.abs(x - .13), 0, .020) + fall(np.abs(x + .13), 0, .020)); sp = np.abs((r / .015 - h / 6.283) % 1 - .5) * 2; d = smax(d, np.abs(x - .005) - .290 + .010 * smooth(.45, .9, sp), .008); return d * .7
    v, f = biggest(*sculpt(roll, (-.36, .95, -.39), (.36, 1.24, -.10), .0042)); q = Piece(v, f, 'sheet', None, None, 520, 1.0); q.weights = ('trunk',); out.append(q)
    for x0 in (-.13, .13): i = np.interp(x0, [a[0] for a in A], [a[1] for a in A]), np.interp(x0, [a[0] for a in A], [a[2] for a in A]); t = np.linspace(0, 2 * np.pi, 13); C = np.stack([x0 + 0 * t, i[0] + .074 * np.cos(t), i[1] + .074 * np.sin(t)], 1); q = strap('strap', C, .015, .006, (0, 1, 0), density=.8, seg=13, face=lambda C, i=i, x0=x0: norm(C - np.array([x0, i[0], i[1]]))); q.weights = ('trunk',); out.append(q)
    def pegs(p):
        d = np.full(len(p), 9., np.float32)
        for k, (x, h_, tip) in enumerate(((-.075, .40, .05), (-.010, .49, -.01), (.060, .36, .07))): a, b = V(x, 1.02, -.330), V(x + .02 + tip, 1.03 + h_, -.372 + .02 * k); t = sat(((p - a) @ (b - a)) / ((b - a) @ (b - a))); c = a + t[:, None] * (b - a); w = lerp(.011, .021, smooth(0, .25, t)); q = np.abs(p - c); d = np.minimum(d, np.maximum(np.maximum(q[:, 0], q[:, 2]) - w + .003 * (noise(p, 30, k) - .5), np.maximum(-((p - a) @ norm(b - a)), (p - b) @ norm(b - a) - .01)) * .85)
        return d
    v, f = sculpt(pegs, (-.13, .98, -.42), (.19, 1.60, -.29), .0038); q = Piece(v, f, 'pegs', None, None, 150, 1.0); q.weights = ('trunk',); out.append(q)
    P = [(.115, 1.34, .205), (.108, 1.42, .165), (.122, 1.50, .09), (.128, 1.525, 0), (.108, 1.48, -.12), (.0, 1.34, -.21), (-.12, 1.20, -.215), (-.20, 1.10, -.15)]; C, _ = spline(P, 40); C, _ = laid(H, 'yoke', C, .006); C = ndi.gaussian_filter1d(C, 1.2, axis=0, mode='nearest'); s = strap('strap', C, .024, .006, (0, .2, 1), density=.9, seg=24, face=lambda c: norm(c * [1, 0, 1] + [0, .22, 0])); s.weights = ('mantle',); out.append(s)
    def hook(p): q = p - J['chain'] - V(0, .012, -.006); return np.minimum(np.hypot(np.hypot(q[:, 0], q[:, 1]) - .022, q[:, 2]) - .006, box(q, (0, .035, -.004), (.030, .016, .006), .004))
    v, f = sculpt(hook, J['chain'] - V(.05, .04, .05), J['chain'] + V(.05, .08, .05), .0026); out.append(Piece(v, f, 'iron', ['chest'], None, 110, .8)); return out
@H.part
def limbs():
    out = [upper(H, 'sleeve', 1.10, end=.045, tris=360, folds=1.25), rolled(H, at=.060, k=1.12), bare(H, k=1.10), H.fist('hand', tris=560, k=1.10, cuff=False), trouser(H, k=1.06), shaped_boot(H, k=1.08, top=.44, wraps=1, tris=620, straps=((.085, .035, True), (.33, .0, False), (.24, 0., False)))]; return [q for p in out for q in H.both(p)]
@H.part
def lamp(): return H.lamp(.86)
@H.part
def spade():
    out = []; add = lambda p: (H.onto(p), out.append(p))
    def wood(p):
        y = p[:, 1]; a = np.arctan2(p[:, 0], p[:, 2]); d = np.maximum(np.hypot(p[:, 0], p[:, 2]) - .0225 - .0016 * np.sin(y * 9) - .0012 * np.sin(a * 6), np.maximum(y - .60, -.74 - y)); g = tube(p, [(-.098, -.742, 0), (-.05, -.736, 0), (0, -.735, 0), (.05, -.736, 0), (.098, -.742, 0)], [.019, .0215, .026, .0215, .019], .01); return smin(d, g, .012) * .9
    v, f = sculpt(wood, (-.13, -.78, -.04), (.13, .62, .04), .0038); add(Piece(v, f, 'wood', None, None, 330, .9)); add(rope('grip', [(0, y, 0) for y in np.linspace(-.12, .18, 7)], .0275, sides=6, seg=8, lay=1.6, density=.9))
    yy, ww = [.560, .612, .630, .72, .84, .95, 1.02, 1.052], [.030, .080, .158, .168, .163, .143, .094, .012]
    def edge(p): return np.abs(p[:, 0]) - np.interp(p[:, 1], yy, ww) + .008 * np.exp(-((p[:, 1] - .83) / .02) ** 2 - ((p[:, 0] - .16) / .03) ** 2) + .005 * np.exp(-((p[:, 1] - .93) / .012) ** 2) * (p[:, 0] < 0)
    def iron(p):
        x, y, z = p.T; bow = .85 * x ** 2 + .020 * smooth(.62, 1.05, y) - .012; th = .0072 * smooth(1.055, .98, y) + .0012; d = smax((np.abs(z - bow) - th) * .9, np.maximum(edge(p) * .85, np.maximum(.585 - y, y - 1.050)), .003)
        d = smin(d, smax(limb(p, (0, .56, -.004), (0, .86, .004), .027, .006), (z - bow) * 1.0 - .030, .01), .012)                       # the socket runs out into the blade
        for s in (-1, 1): d = np.minimum(d, limb(p, (s * .060, .618, .001), (s * .150, .628, .012), .0125, .0115))                  # turned treads
        r = np.hypot(x, z)
        for y0, y1, R in ((.40, .425, .0285), (.50, .60, .032)): d = np.minimum(d, np.maximum(r - R, np.maximum(y0 - y, y - y1))); d = np.minimum(d, np.hypot(r - R, y - y1 + .004) - .006); d = np.minimum(d, np.hypot(r - R, y - y0 - .004) - .006)
        lang = np.maximum(np.abs(np.abs(z) - .025) - .0045, np.maximum(np.abs(x) - .013, np.maximum(.36 - y, y - .58))); d = np.minimum(d, lang); return np.minimum(d, ball(np.stack([x, y, np.abs(z)], 1), (0, .385, .029), .007))
    v, f = sculpt(iron, (-.19, .34, -.06), (.19, 1.09, .08), .0032); K = np.zeros((len(v), 4), np.float32); p_ = v.astype(np.float32); K[:, 0] = smooth(-.022, -.006, edge(p_)) * (p_[:, 1] > .645); K[:, 1] = smooth(.99, 1.03, p_[:, 1]); K[:, 2] = p_[:, 1] > .62; add(Piece(v, f, 'blade', None, K, 1150, 1.3)); return out

# ------------------------------------------------------------------------------------------------ paint
MOSS = dict(dark=(.0042, .0082, .0018), base=(.0120, .0245, .0034), light=(.0215, .0400, .0056), crest=(.055, .080, .019))
CLAY = V(.120, .112, .078)
def paint(M, tags):
    K = Trade(M, tags); mix = K.mix
    b = K.wool(['skirt'], **MOSS, dust=.3, mud=.80, stain=.5); K.wool(['coat'], (.0032, .0064, .0014), (.0085, .0170, .0026), (.0155, .0290, .0043), (.042, .062, .015), dust=.2)
    b = K.wool(['hat'], **MOSS, dust=0, stain=.35, weave=.6); p = K.P[b]; r = np.hypot(p[:, 0], p[:, 2] - .012); y = p[:, 1]; n = fbm(p, 9, 71, 3)
    K.col[b] *= lerp(.66, .98, smooth(1.80, 1.90, y + (n - .5) * .08))[:, None]; tide = smooth(.018, .004, np.abs(r - .275 - .10 * (n - .5))) * (y < 1.77); K.col[b] = mix(K.col[b], CLAY * .55, tide * .55); wear = smooth(.350, .378, r + .03 * (n - .5)); K.col[b] = mix(K.col[b], V(.135, .140, .072), wear * .75 * smooth(.3, .6, fbm(p, 26, 5, 3))); K.col[b] *= lerp(1, .42, smooth(.205, .150, r) * (y < 1.765))[:, None]; mud = smooth(.62, .74, fbm(p, 8, 3)) * .6; K.col[b] = mix(K.col[b], V(.035, .023, .013), mud)
    rain = smooth(.50, .72, fbm(np.stack([np.arctan2(p[:, 0], p[:, 2]) * 3, r * 2.2, 0 * r], 1), 2.2, 51, 4)); rain *= smooth(.17, .24, r); rain = np.maximum(rain, (y > 1.765) * smooth(.42, .66, fbm(p, (13, 5, 13), 57, 4))); K.col[b] *= lerp(1, .46, rain)[:, None]; ash = smooth(.56, .74, fbm(p, 15, 61, 4)) * smooth(.3, .9, K.N[b, 1]); K.col[b] = mix(K.col[b], CLAY * .42, ash * .5)
    st = smooth(.0024, .0012, np.abs(r - .358)) * (np.sin(np.arctan2(p[:, 0], p[:, 2]) * 130) > -.1); K.col[b] = mix(K.col[b], V(.16, .15, .08), st * .5); K.flat(['plug'], (.0032, .0058, .0012), .9); K.flat(['hat_in'], (.0055, .0085, .0025), .95); K.flat(['skirt_in', 'apron_in'], (.016, .011, .007), .95)
    K.wool(['under', 'trousers'], (.009, .006, .004), (.022, .015, .0095), (.038, .026, .016), (.065, .046, .030), dust=.2, mud=.5)
    # tarred cloth: black, creased, wet where it bulges
    b = K.on('yoke', 'yoke_in'); p = K.P[b]; e = K.K[b, 2] * .06; c = mix(np.broadcast_to(V(.0075, .0068, .0062), p.shape).copy(), V(.021, .0185, .0150), fbm(p, 9, 5)); c *= lerp(.25, 1.15, smooth(-.7, .3, K.mid[b]))[:, None]; cr = smooth(.80, .95, ridge(p, 13, 9, 3)); c = mix(c, V(.075, .066, .050), (cr * .45 + smooth(.35, .9, K.fine[b]) * .5) * .8); c = mix(c, CLAY * .5, smooth(.55, .75, fbm(p, 11, 33, 3)) * smooth(.3, .9, K.N[b, 1]) * .35); c = mix(c, V(.16, .14, .10), smooth(.007, .001, e) * .5 * K.on('yoke')[b]); K.col[b] = c; K.rough[b] = np.clip(lerp(.20, .50, fbm(p, 12, 7, 3)) + cr * .15, .18, 1); K.h[b] = -cr * .0016 + (fbm(p, 60, 3, 2) - .5) * .0010 + np.sin((K.K[b, 0] * 6 % 1) * 6.283) * 0
    # hide and clay
    b = K.leather(['apron', 'bib'], (.022, .0125, .007), (.066, .036, .018), (.17, .105, .058), .62); p = K.P[b]; y = p[:, 1]; w = fbm(p, (9, 5, 9), 3, 4); cl = np.maximum(smooth(.72, .34, y + (w - .5) * .55), smooth(.60, .70, w) * .55); crk = smooth(.86, .96, ridge(p, 24, 40, 2)) * cl; K.col[b] = mix(K.col[b], CLAY * lerp(.45, 1.05, fbm(p, 26, 8, 3))[:, None], cl * .82 * lerp(.45, 1, smooth(-.7, .2, K.mid[b]))); K.col[b] = mix(K.col[b], V(.02, .015, .010), crk * .8); K.h[b] += cl * .0030 * fbm(p, 40, 9, 3) - crk * .0030; K.rough[b] = lerp(K.rough[b], .90, cl); e = K.K[b, 2] * .06; q = smooth(.0024, .0012, np.abs(e - .011)) * (np.sin(K.K[b, 0] * 300 + K.K[b, 1] * 260) > -.1) * K.on('apron')[b]; K.col[b] = mix(K.col[b], V(.20, .15, .085), q * .6)
    K.linen(['sleeve', 'rolled'], (.052, .043, .030), (.165, .142, .100), dirt=.22); b = K.on('sleeve', 'rolled'); p = K.P[b]; s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); low = smooth(1.36, 1.14, s[:, 1] + (fbm(p, (12, 7, 12), 5, 3) - .5) * .20); K.col[b] = mix(K.col[b], V(.050, .036, .022) * lerp(.35, 1.1, smooth(-.7, .3, K.mid[b]))[:, None], low * .62)
    K.linen(['sheet'], (.050, .043, .032), (.150, .132, .098), dirt=.30); K.linen(['band'], (.06, .05, .032), (.175, .15, .10), dirt=.4)
    # knitted: moss and undyed in bars
    for t in ('muffler', 'muftail'):
        b = K.on(t); p = K.P[b]; a = K.K[b, 0] if t == 'muffler' else K.K[b, 1]; n = 11 if t == 'muffler' else 5; s = smooth(.44, .50, np.abs((a * n) % 1 - .5) * 2); knit = np.abs(np.sin(p[:, 1] * 420 + np.abs(np.sin((polar(p) if t == 'muffler' else p[:, 0] * 7) * 42)) * 2.2)); c = mix(np.broadcast_to(V(.170, .145, .098), p.shape).copy(), V(.020, .054, .0065), s); c *= lerp(.18, 1.1, smooth(-.7, .3, K.mid[b]))[:, None] * lerp(.55, 1.1, knit)[:, None]; c = mix(c, V(.03, .022, .014), smooth(.55, .75, fbm(p, 14, 6)) * .5); K.col[b] = c; K.rough[b] = .95; K.h[b] = knit * .0022
    alive(K, K.on('face'), OWN, WEATHERED, eye=0.84, iris=(.060, .075, .035), brow=(.115, .105, .092), thick=1.5, stubble=.9, tired=.85, red=.9); K.hair('beard', (.045, .042, .038), (.27, .26, .235))
    for t in ('arm', 'hand'): b = K.on(t); p = K.P[b]; c = np.broadcast_to(V(.225, .115, .070), p.shape).copy() * lerp(.75, 1.2, fbm(p, 18, 3, 3))[:, None]; c = mix(c, V(.28, .080, .050), smooth(.45, .75, fbm(p, 14, 17)) * .4); c *= lerp(.22, 1.1, smooth(-.7, .25, K.mid[b]))[:, None]; f_ = norm(MO.WR - MO.EL); s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); d = smooth(.12, .34, (s - MO.EL) @ f_ + (fbm(p, 30, 5, 3) - .5) * .16); c = mix(c, V(.040, .027, .017), d * .72); c = mix(c, CLAY * .8, smooth(.60, .72, fbm(p, 34, 8, 3)) * d * .6); K.col[b] = c; K.rough[b] = lerp(.50, .80, d); K.h[b] = (fbm(p, 150, 6, 2) - .5) * .0010 - .0012 * smooth(.88, .97, ridge(p, 60, 4, 2)); K.thin[b] = .05
    K.leather(['strap', 'belt'], (.022, .0115, .006), (.066, .033, .016), (.18, .105, .055), .46); b = K.leather(['boot'], (.016, .0100, .0065), (.042, .026, .015), (.10, .066, .040), .62, mud=.52); p = K.P[b]; d = smooth(.40, .10, p[:, 1] + (fbm(p, 14, 6) - .5) * .4); K.col[b] = mix(K.col[b], CLAY * .5, d * .55 * fbm(p, 24, 9))
    hemp = ((.055, .032, .013), (.255, .162, .072)); K.rope(['coil'], *hemp); K.rope(['grip'], (.04, .030, .020), (.15, .122, .082))
    b = K.on('yew'); p = K.P[b]; K.col[b] = mix(np.broadcast_to(V(.0050, .0160, .0050), p.shape).copy(), V(.018, .046, .012), fbm(p, 40, 3)); K.rough[b] = .55
    K.steel(['iron', 'chain'], (.032, .033, .037), (.092, .094, .100), (.36, .36, .37), .42, .7, .4); K.steel(['lamp'], (.030, .019, .009), (.085, .055, .024), (.36, .25, .11), .44, .3, .3)
    b = K.steel(['blade'], (.034, .035, .040), (.100, .103, .114), (.40, .41, .43), .40, .7, 1.0); p = K.P[b]; loc = (p - J['weapon']) @ MO.WR3; e, tip, bl = K.K[b, 0], K.K[b, 1], K.K[b, 2]; br = np.maximum(e, tip); K.col[b] = mix(K.col[b], V(.50, .515, .54), br * .85); K.rough[b] = lerp(K.rough[b], .20, br); K.metal[b] = np.maximum(K.metal[b], br); use = smooth(.78, 1.0, loc[:, 1] + (fbm(p, 20, 4, 3) - .5) * .12) * bl; K.col[b] = mix(K.col[b], V(.27, .28, .30), use * .6 * (1 - br)); earth = smooth(.50, .66, fbm(p, (13, 13, 13), 2, 4)) * bl * (1 - br) * smooth(1.02, .80, loc[:, 1]); K.col[b] = mix(K.col[b], V(.040, .026, .016), earth * .85); K.metal[b] *= 1 - earth * .9; K.rough[b] = lerp(K.rough[b], .92, earth); K.h[b] += earth * .003 * fbm(p, 50, 6, 3)
    K.wood(['wood'], (.022, .0115, .0055), (.090, .050, .024)); K.wood(['pegs'], (.026, .0155, .008), (.095, .058, .029), grain=(80, 6, 80)); b = K.on('pegs'); p = K.P[b]; top = smooth(1.36, 1.40, p[:, 1] + (noise(p, 40, 2) - .5) * .05 - .06 * (np.abs(p[:, 0] - .01) < .04) + .03 * (p[:, 0] > .05)); K.col[b] = mix(K.col[b], V(.17, .16, .125) * lerp(.6, 1.1, fbm(p, 30, 4))[:, None], top * .75); K.glass()
    # sewn (needle.py)
    import needle; K.sewing(['skirt'], (.130, .115, .062), .0290, dark=.88); K.sewing(['hat'], (.150, .130, .070), .0225, dark=.95); K.sewing(['apron'], (.200, .150, .090), .0240, dark=.92); K.sewing(['yoke'], (.150, .125, .085), .0220, dark=.95); W = K.needle(); W.seam(('sleeve',), needle.arms(MO), (.075, .060, .040)); W.seam(('coat',), needle.plane((1, 0, 0), side=(0, 0, -1)), (.130, .115, .062), both=True)
    return K.done()
WORN = dict(hat=1, plug=1, skirt=2, coat=2, hand=3, boot=4, lamp=5)
def loose(t, v): y = v[:, 1]; return dict(skirt=.75 * smooth(.95, .40, y), apron=.4 * smooth(.95, .30, y), yoke=.32 * smooth(1.40, 1.15, y), muftail=.4 * smooth(1.45, 1.15, y)).get(t, 0 * y)
if __name__ == '__main__': moss = (.06, .15, .02); H.main(paint, WORN, loose, dict(skirt=moss, hat=moss, coat=(.04, .1, .02), yoke=(.03, .028, .025), apron=(.17, .13, .08), bib=(.13, .08, .045), sleeve=(.4, .36, .26), rolled=(.4, .36, .26), sheet=(.4, .36, .28), band=(.4, .36, .26), muffler=(.2, .2, .1), muftail=(.2, .2, .1), coil=(.42, .28, .13), face=(.35, .19, .12), arm=(.35, .19, .12), hand=(.33, .18, .11), beard=(.35, .34, .31), yew=(.02, .06, .02), strap=(.12, .06, .03), belt=(.1, .05, .03), glass=(1, .6, .2), boot=(.07, .045, .03), trousers=(.06, .045, .03), under=(.05, .04, .03), wood=(.2, .11, .05), pegs=(.3, .2, .1)))
