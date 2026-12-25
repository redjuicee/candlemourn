"""Bess Harrow, who sews burying clothes: tall and straight, mustard wool, a linen apron, a red braid wound into a crown, a tape round her neck and a shroud half hemmed.

    python3 tools/art/hi/bess.py sculpt [piece,...] | grey | bake | paint | film | file | all        (homefolk.py)"""
from homefolk import *
from faces import alive
B = Kin('bess'); J = B.J; C = V(0, 1.668, .036); R = rx(12); r = .118
at, F, own = face(C, R, r, nose=.92, jaw=.92, smile=.9, lids=.18, eye=.96, look=(0, -.30), cheeks=1.05)
SK = [(1.115, 0, -.022, .134, .110), (1.06, 0, -.020, .165, .138), (.96, 0, -.018, .205, .182), (.80, 0, -.015, .238, .220), (.55, 0, -.012, .268, .252), (.30, 0, -.008, .296, .284), (.022, 0, 0, .326, .316)]
def pleats(a, t): k = smooth(.03, .30, t); return crest(a * 7 + .9 * np.sin(a * 2 + .4) + t * .8) * lerp(.004, .024, k) + crest(a * 15 + 1.1) * .005 * smooth(.5, .05, t) + .007 * np.sin(a * 3 + t * 4) * t
SW = B.skirts((.92, 1.08), cz=-.02, spread=.15)
def body_w(v): y = v[:, 1]; c = smooth(1.16, 1.34, y); s = smooth(1.03, 1.15, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
def low_w(v): (a, b), (c, d) = body_w(v), SW(v); u = v[:, 1] > 1.075; return np.where(u[:, None], a, c), np.where(u[:, None], b, d)
@B.piece
def skirt(): return robe('skirt', SK, n=230, m=100, folds=pleats, gone=lambda v: v[:, 1] < .030 + .004 * np.sin(turn_to(v, 0) * 9), tris=1100, by=.010, density=.95, lining=.12)
@B.piece
def apron():
    half = lambda t: np.radians(lerp(50, 62, smooth(0, .4, t))); p = frontal('apron', SK, pleats, half, 1.085, .245, 640, out=.014, calm=.30, mask=None)
    G = lambda x0, x1, y0, y1, z: None; t = np.linspace(0, 1, 30); e = np.linspace(-1, 1, 24); T_, E_ = np.meshgrid(t, e, indexing='ij'); y = lerp(1.375, 1.085, T_); x = E_ * lerp(.078, .098, T_); z = np.interp(y, [1.08, 1.16, 1.25, 1.34, 1.39], [.112, .112, .128, .126, .112]) - x * x * 2.6 + .004 * np.sin(x * 60 + 1) * T_
    return p + sheet('bib', np.stack([x, y, z], -1), by=.007, tris=130, density=1.2, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, -.03])
@B.piece
def band():
    a = np.arange(110) / 110 * 2 * np.pi; G = np.stack([on_profile(SK, pleats, a, np.full(110, 1.082 + h), .010 - 2 * abs(h) * .1) * [1, 1, 1] for h in np.linspace(.022, -.020, 6)]); out = sheet('band', G, True, by=.007, tris=150, density=.8, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, -.02])
    q = on_profile(SK, pleats, [np.pi], [1.08], .016)[0]; L = [[(*(q + V(s * .004, 0, 0)), .011), (*(q + V(s * .055, .034, -.016)), .015), (*(q + V(s * .075, -.006, -.018)), .014), (*(q + V(s * .010, -.004, -.006)), .010)] for s in (-1, 1)] + [[(*q, .012), (*(q + V(s * .022, -.12, -.030)), .014), (*(q + V(s * .040, -.27, -.052)), .016)] for s in (-1, 1)]; return out + [beads('bow', L, 150, k=.006, density=.6)]
@B.piece
def bodice():
    def f(p):
        s = mirrored(p); d = ball(p, (0, 1.355, -.030), (.152, .175, .112)); d = smin(d, limb(p, (0, 1.26, -.028), (0, 1.09, -.024), .112, .122), .05); d = smin(d, ball(s, (.060, 1.335, .040), (.070, .072, .064)), .035); d = smin(d, limb(s, (.02, 1.452, -.022), (.150, 1.436, -.014), .056, .060), .04)
        a = np.arctan2(p[:, 0], p[:, 2] + .02); d = d - .0035 * crest(p[:, 1] * 44 + 3.5 * noise(p, 8, 3) + 1.5 * np.sin(a * 2)) * smooth(1.27, 1.15, p[:, 1]) - .0035 * (fbm(p, 16, 4, 3) - .5); col = smax(np.abs(np.hypot(p[:, 0], (p[:, 2] + .006) * .96) - .066) - .010, np.abs(p[:, 1] - 1.497 + .10 * np.maximum(p[:, 2], 0)) - .026, .006); col = smax(col, -(p[:, 2] - .035 + 1.2 * np.abs(p[:, 0])) * 1 if False else col, .001); d = smin(d, col, .010)
        for k in range(7): y = 1.45 - .052 * k; z = .112 + .02; d = d
        return smax(d, 1.07 - p[:, 1], .01) * .85
    v, m = biggest(*sculpt(f, (-.24, 1.05, -.20), (.24, 1.54, .16), .0046)); q = v.astype(np.float32); col = smooth(1.474, 1.480, q[:, 1]) * (np.hypot(q[:, 0], q[:, 2]) < .09); return Piece(v, m, 'bodice', None, np.stack([col, 0 * col, 0 * col, 0 * col], 1), 640, .95)
@B.piece
def sleeves(): return [arm_sleeve('sleeve' + n, J['arm' + n] - V(s * .012, 0, 0), J['fore' + n], .074, .070, 340, roll=.017, folds=.007, to=.90, seed=3 + s) for n, s in (('L', 1), ('R', -1))]
@B.piece
def arms():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        E, H = J['fore' + n], J['hand' + n]; d = norm(H - E); up = V(s * .35, .9, -.1); g = palm(H - d * .012, d, up, 1.02, curl=(34, 46, 34) if n == 'R' else (30, 40, 30), spread=.5, thumb=-1 if n == 'L' else 1)
        f = lambda p, E=E, H=H, d=d, g=g, n=n: smin(smin(smin(limb(p, lerp(J['arm' + n], E, .82), E, .040, .043), limb(p, E, lerp(E, H, .45), .043, .038), .02), limb(p, lerp(E, H, .45), H - d * .006, .037, .0245), .02), g(p), .014)
        v, m = biggest(*sculpt(f, np.minimum(E, H) - .14, np.maximum(E, H) + .14, .0033)); v_ = v.astype(np.float32); k = (v_ - H) @ d; out.append(Piece(v, m, 'hand' + n, None, np.stack([0 * k, 0 * k, smooth(.06, .12, k) * .7 + .5 * smooth(.05, .02, np.linalg.norm(v_ - E - V(0, -.01, -.04), axis=1)), 0 * k], 1), 540, 1.45))
    return out
@B.piece
def head_(): return head('head', F, C, r, 1560, extra=neck(V(0, 1.43, -.020), V(0, 1.60, .010), .052, .046))
@B.piece
def hair():
    """Combed back from a parting, and the braid wound twice round."""
    def cap(p): q = own(p); s = mirrored(q); d = ball(q, (0, .20, -.14), (.855, .86, .90)); line = .52 + .28 * smooth(.45, .0, s[:, 0]) - 1.15 * np.maximum(s[:, 0] - .52, 0) - .55 * np.maximum(-(q[:, 2] - .42), 0) * 1.55; d = d - .014 * np.sin(s[:, 0] * 34 + 5 * q[:, 1]) * smooth(.95, .75, s[:, 0]) * .6; d = smax(d, line * .0 + (.60 - q[:, 1]) * smooth(.15, .5, q[:, 2]) * .9 - .0 + np.where(q[:, 2] > .15, 0, 0) - .9 * np.maximum(.62 - q[:, 2], 0) * .55, .03); d = smax(d, .013 - s[:, 0] - .5 * np.maximum(-.1 - q[:, 2], 0) - .6 * np.maximum(.62 - q[:, 1], 0), .02) if False else d; return d * r * .8
    L = []
    for k in range(3):
        t = np.linspace(0, 2 * np.pi * 1.02, 120); w = t * 10 + k * 2 * np.pi / 3; rr = .60 + .105 * np.sin(w); y = .840 + .085 * np.sin(2 * w) + .030 * np.cos(w) - .035 * np.cos(t); L.append([(*at(rr * np.sin(a), yy, -.15 + rr * .98 * np.cos(a)), 0.0142) for a, yy, rr in zip(t, y, rr)])
    b = wax.Beads(*strands(L, .004), 0.0014, 5); v, m = biggest(*sculpt(lambda p: np.minimum(cap(p), b(p)), C - V(.13, .10, .16), C + V(.13, .16, .14), .0028), 1, 1500); q = v.astype(np.float32); n = b(q) < cap(q) + .001; return Piece(v, m, 'hair', ['head'], np.stack([n.astype(np.float32), 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0]], 1), 950, 1.4)
@B.piece
def wisps():
    L = [[(*at(s * .11, .235, .875), .0032), (*at(s * .30, .295, .825), .0040), (*at(s * .49, .205, .675), .0020)] for s in (-1, 1)]; return beads('brow', L, 90, k=.002, step=.0018, density=1.0, bones=['head'], near=4)
@B.piece
def tape():
    out = []
    for s, l in ((1, .30), (-1, .21)):
        pts = np.array([(0, 1.532, -.082), (s * .058, 1.522, -.056), (s * .085, 1.490, .012), (s * .080, 1.43, .084), (s * .074, 1.36, .126), (s * .072, 1.36 - l * .5, .142), (s * .074, 1.36 - l, .146)]); t = np.linspace(0, 6, 46); q = np.stack([ndi.gaussian_filter1d(np.interp(t, np.arange(7), pts[:, k]), 2, mode='nearest') for k in range(3)], 1); D = norm(np.gradient(q, axis=0)); o = norm(q * [1, 0, 1] + V(0, .05, .08)); e = norm(np.cross(D, o)); G = np.stack([q + o * .006 + e * w * .013 for w in (-1, -.33, .33, 1)], 1); s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        def mk(v, q=q, s_=s_): i = cKDTree(q).query(v)[1]; return np.stack([s_[i], 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1)
        out += sheet('tape', G, by=.005, step=.004, tris=130, density=1.1, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, -.02], mask=mk)
    return out
@B.piece
def cushion():
    w = lerp(J['foreL'], J['handL'], .74) + V(.010, .040, .0); f = lambda p: np.minimum(ball(p, w, (.032, .024, .032)) - .003 * np.abs(np.sin(3 * np.arctan2(p[:, 0] - w[0], p[:, 2] - w[2]))), np.hypot(np.hypot(*(np.stack([(p - lerp(J['foreL'], J['handL'], .74)) @ q for q in (norm(np.cross(J['handL'] - J['foreL'], V(0, 1, 0))), norm(np.cross(np.cross(J['handL'] - J['foreL'], V(0, 1, 0)), J['handL'] - J['foreL'])))]))) - .034, (p - lerp(J['foreL'], J['handL'], .74)) @ norm(J['handL'] - J['foreL'])) - .006); v, m = biggest(*sculpt(f, w - .08, w + .06, .0030), 1, 300)
    L = [[(*(w + V(.014 * np.cos(a), .016, .014 * np.sin(a))), .0020), (*(w + V(.026 * np.cos(a), .046, .026 * np.sin(a))), .0040)] for a in np.arange(5) * 1.26]; return [Piece(v, m, 'cushion', ['foreL'], None, 110, 1.1), beads('pin', L, 50, k=.001, step=.0022, density=.5, bones=['foreL'], near=3)]
@B.piece
def needle(): g = J['weapon']; return beads('needle', [[(*(g + V(-.030, -.012, -.010)), .0030), (*(g + V(.044, .018, .014)), .0022)]], 24, k=.001, step=.0022, density=.5, bones=['weapon'], near=3)
@B.piece
def shroud():
    """What she is hemming hangs over her left hand."""
    o = J['work']; t, e = np.linspace(0, 1, 46), np.linspace(-.5, .5, 60); T_, E_ = np.meshgrid(t, e, indexing='ij'); fold = .020 * np.sin(E_ * 21 + .8 + 1.3 * np.sin(T_ * 2)) * (.35 + T_) + .008 * np.sin(E_ * 47 + 2) * T_; G = np.stack([o[0] + .01 + E_ * (.13 + .22 * T_), o[1] + .014 - .40 * T_ - .05 * np.abs(E_) * T_ + .026 * np.exp(-T_ * 14) * np.cos(E_ * 3), o[2] + .012 + fold - .02 * T_], -1)
    return sheet('work', G, by=.006, step=.0045, tris=330, density=1.1, lining=.3, axis=lambda v: v - V(0, 0, 1), mask=lambda v: np.stack([sat((o[1] + .014 - v[:, 1]) / .40), sat((v[:, 0] - o[0]) * 3 + .5), 0 * v[:, 0], 0 * v[:, 0]], 1))
@B.piece
def shoes(): return [shoe('shoe', J['foot' + n], 8 * s, 90, k=.9) for n, s in (('L', 1), ('R', -1))]
def head_w(v): t = smooth(1.50, 1.60, v[:, 1]); return B.two({'neck': 1 - t, 'head': t})
def up_w(v): c = smooth(1.485, 1.52, v[:, 1]) * .5; (a, b) = body_w(v); d = B.two({'chest': 1 - c, 'neck': c}); u = v[:, 1] > 1.40; return np.where(u[:, None], d[0], a), np.where(u[:, None], d[1], b)
one = lambda b: (lambda v: B.two({b: 1 + 0 * v[:, 0]}))
B.W.update(skirt=low_w, apron=low_w, bib=body_w, band=low_w, bow=low_w, bodice=up_w, head=head_w, hair=one('head'), brow=one('head'), tape=lambda v: B.two({'chest': smooth(1.30, 1.38, v[:, 1]), 'tape': 1 - smooth(1.30, 1.38, v[:, 1])}), cushion=one('foreL'), pin=one('foreL'), needle=one('weapon'), work=lambda v: B.two({'handL': smooth(J['work'][1] - .05, J['work'][1], v[:, 1]), 'work': 1 - smooth(J['work'][1] - .05, J['work'][1], v[:, 1])}), shoe=lambda v: tuple(np.where((v[:, :1] > 0), a, b) for a, b in zip(B.leg('L')(v), B.leg('R')(v))))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n)})

MUSTARD = tone(0, (.022, .009, .0015), .35, (.095, .044, .007), .65, (.215, .110, .020), 1, (.36, .215, .060))
RED = tone(0, (.010, .0022, .001), .40, (.062, .0125, .0042), .70, (.150, .036, .0115), 1, (.33, .115, .042))
def paint(M, tags):
    s = Folk(M, tags); on = s.on; s.cloth(on('skirt', 'bodice'), MUSTARD, weave=.8); i = on('skirt'); p = s.P[i]
    for y, w in ((.105, .009), (.140, .0045), (.082, .0035)): k = smooth(w, w * .6, np.abs(p[:, 1] - y)); s.col[i] = lerp(s.col[i], V(.055, .012, .009) * lerp(.5, 1.5, sat(.5 + s.mid[i]))[:, None], (k * .85)[:, None])
    s.col[i] *= lerp(.55, 1, smooth(.0, .10, p[:, 1] + (fbm(p, 9, 3) - .5) * .06))[:, None]
    i = on('bodice'); K = s.K[i, 0]; p = s.P[i]; seam = np.exp(-((np.abs(p[:, 0]) - .012) / .0022) ** 2) * (p[:, 2] > 0) * (p[:, 1] > 1.10); s.h[i] -= seam * .002; s.col[i] *= (1 - .4 * seam)[:, None]; c = LINEN(.55 + s.form(i, .4, .2, .3)); s.col[i] = lerp(s.col[i], c, K[:, None])
    s.cloth(on('sleeveL', 'sleeveR'), LINEN, weave=.5, thin=.18, light=-.04); s.cloth(on('apron', 'bib', 'band', 'bow'), LINEN, weave=.6, thin=.12, light=.12, fold=.45); i = on('apron'); p = s.P[i]
    for x0, y0 in ((-.105, .84), (.105, .84)): q = np.maximum(np.abs(p[:, 0] - x0) - .062, np.abs(p[:, 1] - y0) - .072); e = np.exp(-(q / .0022) ** 2) * (p[:, 1] < y0 + .060); top = np.exp(-((p[:, 1] - y0 - .072) / .006) ** 2) * (np.abs(p[:, 0] - x0) < .062); s.h[i] += smooth(.002, -.002, q) * .0022 - e * .002; s.col[i] *= (1 - .45 * e - .35 * top)[:, None]
    hem = np.exp(-((p[:, 1] - .285) / .0025) ** 2); s.col[i] *= (1 - .3 * hem)[:, None]; s.h[i] -= hem * .002; s.stain(i, (.10, .070, .040), 5, .35, y=(.9, .4))
    s.skin(on('head', 'handL', 'handR'), red=.70); alive(s, on('head'), own, SKIN, eye=.96, look=(0, -.30), iris=(.040, .090, .055), brow=(.150, .050, .016), thick=.8, stubble=0, red=.75, lips=(.200, .052, .042), tired=.2, pale=.06); s.hair(on('hair'), RED, lambda p: np.where(own(p)[:, 1] > .70, np.arctan2(own(p)[:, 0], own(p)[:, 2] + .15) * .35 + own(p)[:, 1] * .8, own(p)[:, 0] + .1 * own(p)[:, 1])); s.hair(on('brow'), RED, lambda p: p[:, 0] * 6, light=-.12)
    i = on('hair'); q = own(s.P[i]); pt = smooth(.05, .015, np.abs(q[:, 0])) * (q[:, 2] > .30) * (q[:, 1] < .80); s.col[i] = lerp(s.col[i], SKIN(.40 + 0 * pt), (pt * .8)[:, None])
    i = on('tape'); K = s.K[i, 0]; s.col[i] = V(.40, .29, .075) * (.85 + .3 * fbm(s.P[i], 30, 3))[:, None]; tick = smooth(.0022, .0012, np.abs(K / .025 - np.round(K / .025)) * .025); s.col[i] = lerp(s.col[i], V(.03, .02, .015), (tick * .8)[:, None]); s.rough[i] = .6
    s.cloth(on('cushion'), tone(0, (.02, .003, .002), .5, (.16, .022, .014), 1, (.34, .08, .05)), weave=.3); s.metalled(on('pin', 'needle'), STEEL, .25); i = on('pin'); s.metal[i] = 0; s.col[i] = np.where((s.P[i][:, 1] > (lerp(J['foreL'], J['handL'], .74) + V(0, .040, 0))[1] + .036)[:, None], V(.45, .42, .36), V(.2, .2, .2))
    s.cloth(on('work'), LINEN, weave=.4, light=.10, thin=.35); i = on('work'); K = s.K[i]; st = np.exp(-((K[:, 0] - .93) / .008) ** 2) * (np.sin(K[:, 1] * 260) > -.2); s.col[i] = lerp(s.col[i], V(.10, .02, .015), (st * .75)[:, None])
    s.leather(on('shoe'), tone(0, (.004, .0032, .0028), .5, (.030, .018, .011), 1, (.13, .085, .055)), .42); return s.finish()
if __name__ == '__main__': B.main(paint, [('idle', 0, 20), ('idle', 3, 0), ('idle', 6, 60), ('speak', .9, 30), ('speak', 2, 0), ('alert', .5, 30)], 1.9, grey=dict(skirt=(.21, .11, .02), bodice=(.21, .11, .02), head=(.30, .17, .11), hair=(.2, .06, .02), handL=(.3, .17, .11), handR=(.3, .17, .11), apron=(.35, .32, .26), bib=(.35, .32, .26), sleeveL=(.35, .32, .26), sleeveR=(.35, .32, .26), work=(.4, .38, .33), tape=(.4, .3, .08)))
