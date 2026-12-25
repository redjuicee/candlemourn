"""Sister Maud, who poured candles at the Long Vigil: broad and square, a habit of undyed wool, a leather apron with eleven years of wax on it, sleeves shoved up,
grey hair cropped with the wick shears, and the skimmer in her hand.

    python3 tools/art/hi/maud.py sculpt [piece,...] | grey | bake | paint | film | file | all        (homefolk.py)"""
from homefolk import *
from faces import alive
B = Kin('maud'); J = B.J; C = V(0, 1.540, .044); R = rx(13); r = .125
at, F, own = face(C, R, r, nose=1.10, wide=1.05, jaw=1.10, smile=.65, old=.55, lids=.22, cheeks=1.10, look=(0, -.28))
SK = [(1.040, 0, -.022, .186, .162), (.98, 0, -.022, .212, .190), (.86, 0, -.018, .242, .222), (.66, 0, -.012, .270, .252), (.42, 0, -.008, .296, .280), (.20, 0, -.004, .318, .304), (.026, 0, 0, .336, .324)]
def folds(a, t): k = smooth(.05, .5, t); return crest(a * 5.5 + .9 * np.sin(a * 2 + 1.4) + t * .7) * lerp(.004, .023, k) + .008 * np.sin(a * 3 + t * 4 + 1) * t
SW = B.skirts((.84, 1.00), cz=-.02, spread=.15)
def body_w(v): y = v[:, 1]; c = smooth(1.06, 1.24, y); s = smooth(.93, 1.05, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
def low_w(v): (a, b), (c, d) = body_w(v), SW(v); u = v[:, 1] > .99; return np.where(u[:, None], a, c), np.where(u[:, None], b, d)
@B.piece
def skirt(): return robe('skirt', SK, n=230, m=96, folds=folds, gone=lambda v: v[:, 1] < .034 + .006 * np.sin(turn_to(v, 0) * 7), tris=1100, by=.012, density=.92, lining=.12)
@B.piece
def apron():
    half = lambda t: np.radians(lerp(58, 64, t)); p = frontal('apron', SK, folds, half, 1.030, .285, 620, out=.016, calm=.18, by=.010, hem=lambda a: .012 * np.sin(a * 5 + 1), density=1.25)
    t = np.linspace(0, 1, 30); e = np.linspace(-1, 1, 26); T_, E_ = np.meshgrid(t, e, indexing='ij'); y = lerp(1.300, 1.020, T_); x = E_ * lerp(.105, .150, T_ ** .7); z = np.interp(y, [1.0, 1.10, 1.20, 1.27, 1.31], [.172, .160, .168, .150, .128]) + .004 - x * x * 2.2
    return p + sheet('bib', np.stack([x, y, z], -1), by=.010, tris=170, density=1.25, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, -.03])
@B.piece
def straps(): L = [[(s * .098, 1.292, .134, .010), (s * .122, 1.372, .072, .010), (s * .118, 1.408, -.010, .010), (s * .100, 1.372, -.112, .010), (s * .030, 1.20, -.196, .010), (0, 1.10, -.206, .010)] for s in (-1, 1)]; return beads('strap', L, 210, k=.003, step=.0045, density=.7)
@B.piece
def cord():
    a = np.arange(120) / 120 * 2 * np.pi; q = on_profile(SK, folds, a, .985 - .012 * np.cos(a), .030); P = np.concatenate([q + np.stack([0 * a, .009 * np.sin(a * 26 + k * np.pi), 0 * a], 1) + norm(q * [1, 0, 1]) * (.009 * np.cos(a * 26 + k * np.pi))[:, None] for k in (0, 1)]); b = wax.Beads(P, np.full(len(P), .0105), .002, 5); v, m = sculpt(b, P.min(0) - .03, P.max(0) + .03, .0042); out = [Piece(v, m, 'cord', None, None, 420, .7)]
    o = J['cord']; f = lambda p: np.minimum(wax.rope(p, o + UP * .03, o - UP * .29, .0125, 60), np.minimum(ball(p, o + V(0, .012, .008), (.024, .020, .022)), ball(p, o - UP * .10, (.018, .015, .018)))); v, m = sculpt(f, o - V(.05, .33, .05), o + V(.05, .06, .06), .0038); out.append(Piece(v, m, 'tail', ['cord'], None, 170, .7))
    def g(p): q = p - (o - UP * .29); d = 9.; d = np.minimum(limb(q, (0, -.075, -.004), (0, -.175, .014), .0075, .0025), limb(q, (0, -.075, .004), (0, -.175, -.014), .0075, .0025)); d = np.minimum(d, limb(q, (0, -.075, -.004), (0, -.045, .012), .006, .005)); d = np.minimum(d, limb(q, (0, -.075, .004), (0, -.045, -.012), .006, .005)); return np.minimum(d, np.minimum(np.hypot(np.hypot(q[:, 1] + .026, q[:, 2] - .020) - .019, q[:, 0]) - .0050, np.hypot(np.hypot(q[:, 1] + .026, q[:, 2] + .020) - .019, q[:, 0]) - .0050))
    v, m = sculpt(g, o - UP * .29 - V(.03, .20, .06), o - UP * .29 + V(.03, .02, .06), .0030); out.append(Piece(v, m, 'shears', ['cord'], None, 190, .8)); return out
@B.piece
def bodice():
    def f(p):
        s = mirrored(p); d = ball(p, (0, 1.235, -.032), (.215, .185, .148)); d = smin(d, limb(p, (0, 1.12, -.026), (0, 1.00, -.024), .172, .176), .05); d = smin(d, ball(s, (.080, 1.215, .048), (.092, .092, .080)), .04); d = smin(d, limb(s, (.03, 1.350, -.022), (.205, 1.325, -.012), .072, .076), .05)
        a = np.arctan2(p[:, 0], p[:, 2] + .02); d = d - .005 * crest(p[:, 1] * 36 + 3 * noise(p, 7, 3) + 1.5 * np.sin(a * 2)) * smooth(1.20, 1.08, p[:, 1]) - .005 * (fbm(p, 13, 4, 3) - .5); q = np.hypot(p[:, 0], (p[:, 2] + .002) * .95); cowl = np.hypot(q - lerp(.092, .115, sat((-p[:, 2]) / .1)), (p[:, 1] - 1.385 + .32 * np.maximum(p[:, 2], 0)) * .8) - .024 - .005 * crest(a * 4 + 1); return smax(smin(d, cowl, .012), .98 - p[:, 1], .01) * .85
    v, m = biggest(*sculpt(f, (-.31, .96, -.23), (.31, 1.45, .20), .0050)); return Piece(v, m, 'bodice', None, None, 680, .92)
@B.piece
def sleeves(): return [arm_sleeve('sleeve' + n, J['arm' + n] - V(s * .015, 0, 0), J['fore' + n], .088, .078, 340, roll=.019, folds=.008, to=.93, seed=5 + s) for n, s in (('L', 1), ('R', -1))]
LAD = norm(V(.10, -.36, .93))
@B.piece
def arms():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        E, H = J['fore' + n], J['hand' + n]; d = norm(H - E)
        g = palm(H - d * .010, d, V(s * .4, .9, -.1), 1.16, curl=(20, 28, 22), spread=.8, thumb=-1) if n == 'L' else fist(J['weapon'], LAD, d + V(0, -.3, 0), 1.14, curl=(78, 86, 58), off=(.002, -.086, -.024))
        f = lambda p, E=E, H=H, d=d, g=g, n=n: smin(smin(smin(limb(p, lerp(J['arm' + n], E, .85), E, .050, .054), limb(p, E, lerp(E, H, .40), .054, .048), .02), limb(p, lerp(E, H, .40), H - d * .004, .047, .031), .02), g(p), .016)
        q = lambda p, E=E, H=H, d=d: smooth(.50, .60, ((p - E) @ d) / float(np.linalg.norm(H - E)) + (fbm(p, 16, 7, 2) - .5) * .55) * smooth(1.06, .90, ((p - E) @ d) / float(np.linalg.norm(H - E)) + (fbm(p, 20, 9, 2) - .5) * .3)
        v, m = biggest(*sculpt(lambda p: f(p) - .004 * q(p), np.minimum(E, H) - .17, np.maximum(E, H) + .17, .0036)); v_ = v.astype(np.float32); k = (v_ - H) @ d; out.append(Piece(v, m, 'hand' + n, None, np.stack([0 * k, 0 * k, smooth(.06, .12, k) * .8, 0 * k], 1), 580, 1.4)); W_[n] = q
    return out
W_ = {}
@B.piece
def head_(): return head('head', F, C, r, 1520, extra=neck(V(0, 1.30, -.022), V(0, 1.47, .010), .072, .066))
@B.piece
def hair():
    """Cropped, by herself, without a glass."""
    rs = np.random.default_rng(4); L = []
    for ring, (n_, up, rad) in enumerate(((1, 1.02, .02), (7, 1.00, .30), (15, .82, .62), (20, .52, .86), (18, .14, .93), (11, -.18, .90))):
        for i in range(n_):
            a = 2 * np.pi * (i + .5 * (ring % 2)) / n_ + rs.normal(0, .05); fr = np.cos(a)
            if ring >= 3 and fr > (.42, .10, -.25)[ring - 3]: continue
            y = up + rs.normal(0, .03) + (.10 if fr > .3 else 0); p0 = V(rad * .80 * np.sin(a), y, -.12 + rad * .92 * fr); out_ = V(np.sin(a), -.50 - .25 * ring, fr) if fr < .5 or ring > 2 else V(np.sin(a) * .8 + .25, -.30, fr); p1 = p0 + norm(out_) * .20; p2 = p1 + norm(out_ * [.6, 1.6, .6]) * .15; p2 = p2 + V(*rs.normal(0, .035, 3)); L.append([(*at(*p0), .0160), (*at(*p1), .0135), (*at(*p2), .0045)])
    b = wax.Beads(*strands(L, .004), .006, 6); cap = lambda p: (lambda q: smax(ball(q, (0, .16, -.12), (.84, .86, .92)), np.where(q[:, 2] > -.1, .62 - 1.1 * np.maximum(.62 - q[:, 2], 0) - q[:, 1], -.28 - q[:, 1]), .05) * r * .8)(own(p)); v, m = biggest(*sculpt(lambda p: smin(b(p), cap(p), .008), C - V(.16, .10, .18), C + V(.16, .18, .16), .0032), 1, 1200); return Piece(v, m, 'hair', ['head'], None, 1000, 1.25)
@B.piece
def brow(): L = [[(*at(s * .11, .230, .880), .0040), (*at(s * .30, .285, .830), .0052), (*at(s * .50, .200, .680), .0028)] for s in (-1, 1)]; return beads('brow', L, 90, k=.002, step=.0020, density=1.0, bones=['head'], near=4)
@B.piece
def skimmer():
    g = J['weapon']; e = g + LAD * .46; c = e + V(.01, -.012, .07); n = norm(V(0, 1, .05))
    def f(p):
        t = (p - g) @ LAD; d = limb(p, g - LAD * .19, e + LAD * .04, .0125, .0095); d = np.minimum(d, limb(p, g - LAD * .20, g - LAD * .17, .018, .016)); q = p - c; h = q @ n; w = np.linalg.norm(q - h[:, None] * n, axis=1); dish = smax(np.abs(h - .022 * smooth(.03, .10, w) + .006) - .0052, w - .100, .004); a = np.arctan2(q[:, 0], q[:, 2])
        for R_, k in ((.030, 5), (.062, 9)): x = np.abs(np.mod(a / (2 * np.pi) * k + .5, 1) - .5) / k * 2 * np.pi * R_; dish = smax(dish, .0072 - np.hypot(w - R_, x), .002)
        lip = ball(p, c + V(.02, .012, .085), (.050, .014, .020)); return np.minimum(d, smin(dish, lip, .008))
    v, m = biggest(*sculpt(f, np.minimum(g - LAD * .22, c - .12) - V(.02, .02, .0), np.maximum(g - LAD * .22, c + .12) + V(.03, .03, .03), .0036), 1, 300); q = (v - c).astype(np.float32); return Piece(v, m, 'skim', ['weapon'], np.stack([smooth(.004, -.002, ball(v.astype(np.float32), c + V(.02, .012, .085), (.054, .017, .024))), 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0]], 1), 520, 1.0)
@B.piece
def shoes(): return [shoe('shoe', J['foot' + n], 8 * s, 90, k=1.1, long=.125) for n, s in (('L', 1), ('R', -1))]
def head_w(v): t = smooth(1.37, 1.47, v[:, 1]); return B.two({'neck': 1 - t, 'head': t})
one = lambda b: (lambda v: B.two({b: 1 + 0 * v[:, 0]}))
B.W.update(skirt=low_w, apron=low_w, bib=body_w, strap=body_w, cord=lambda v: B.two({'hips': 1 + 0 * v[:, 0]}), tail=one('cord'), shears=one('cord'), bodice=body_w, head=head_w, hair=one('head'), brow=one('head'), skim=one('weapon'), shoe=lambda v: tuple(np.where((v[:, :1] > 0), a, b) for a, b in zip(B.leg('L')(v), B.leg('R')(v))))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n)})

HABIT = tone(0, (.020, .017, .013), .35, (.085, .075, .060), .65, (.185, .165, .135), 1, (.32, .295, .25))
GREYHAIR = tone(0, (.030, .028, .027), .40, (.095, .090, .085), .70, (.205, .195, .185), 1, (.37, .36, .34))
TAN = tone(0, (.009, .0045, .002), .40, (.058, .026, .011), .70, (.130, .062, .026), 1, (.27, .150, .075))
def paint(M, tags):
    s = Folk(M, tags); on = s.on; s.cloth(on('skirt', 'bodice', 'sleeveL', 'sleeveR'), HABIT, weave=1.1, rough=.93); i = on('skirt'); p = s.P[i]; s.col[i] *= lerp(.45, 1, smooth(.0, .16, p[:, 1] + (fbm(p, 8, 3) - .5) * .10))[:, None]
    s.leather(on('apron', 'bib', 'strap'), TAN, .46)
    for t, y in (('apron', .72), ('bib', 1.10)):          # wax: runs down the front, thick where she leans on the rim
        i = on(t); p = s.P[i]; g = fbm(p, (16, 2.6, 16), 5, 3) + (fbm(p, 7, 9, 2) - .5) * .5 + .10 * smooth(.16, .05, np.abs(p[:, 1] - y)); w = smooth(.65, .70, g); s.waxen(i, w * .90, pale=-.14); s.h[i] += w * .005 * smooth(.60, .72, g); e = np.exp(-((np.abs(p[:, 0]) - .012) / .4) ** 2) * 0
    s.skin(on('head', 'handL', 'handR'), red=.75, pale=-.02, iris=(.045, .060, .060)); alive(s, on('head'), own, SKIN, look=(0, -.28), iris=(.075, .095, .100), brow=(.100, .090, .080), thick=.9, stubble=0, red=.85, lips=(.175, .055, .044), tired=.4, pale=-.02); s.hair(on('hair'), GREYHAIR, lambda p: np.arctan2(own(p)[:, 0], own(p)[:, 2] + .12) * .55, light=.02); s.hair(on('brow'), GREYHAIR, lambda p: p[:, 0] * 6, light=-.15)
    for n in 'LR': i = on('hand' + n); E, H = J['fore' + n], J['hand' + n]; d = norm(H - E); l = float(np.linalg.norm(H - E)); p = s.P[i]; u = ((p - E) @ d) / l; w = smooth(.46, .56, u + (fbm(p, 16, 7, 2) - .5) * .55) * smooth(1.10, .94, u + (fbm(p, 20, 9, 2) - .5) * .3); s.waxen(i, w * .9, pale=.02)
    i = on('cord', 'tail'); s.cloth(i, LINEN, weave=.3, light=-.02); s.metalled(on('shears', 'skim'), STEEL, .34); i = on('skim'); s.waxen(i, s.K[i, 0], pale=.05); s.metal[i] *= 1 - s.K[i, 0]
    s.leather(on('shoe'), tone(0, (.004, .0032, .0028), .5, (.030, .018, .011), 1, (.13, .085, .055)), .5); return s.finish()
if __name__ == '__main__': B.main(paint, [('idle', 0, 20), ('idle', 2.5, 0), ('idle', 5, 60), ('speak', .9, 30), ('speak', 2, 0), ('alert', .5, 30)], 1.75, grey=dict(skirt=(.19, .17, .14), bodice=(.19, .17, .14), sleeveL=(.19, .17, .14), sleeveR=(.19, .17, .14), head=(.30, .17, .11), hair=(.3, .3, .29), handL=(.3, .17, .11), handR=(.3, .17, .11), apron=(.13, .06, .026), bib=(.13, .06, .026), strap=(.13, .06, .026), skim=(.2, .2, .2)))
