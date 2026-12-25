"""Ida, who sits up: a round heap of madder shawl in a green chair, a patchwork over her knees, white hair combed into a knot, a cup of tea and a spoon.
Modelled sitting, like the old body: nobody has ever seen her out of that chair. Its seat is 0.45 high.

    python3 tools/art/hi/ida.py sculpt [piece,...] | grey | bake | paint | film | file | all        (homefolk.py)"""
from homefolk import *
from faces import alive
B = Kin('ida'); J = B.J; C = V(0, 1.120, .050); R = rx(12); r = .118
at, F, own = face(C, R, r, nose=1.06, jaw=.95, smile=.95, old=1.0, lids=.34, cheeks=1.12, look=(0, -.25), eye=.95)
LEGS = {n: (J['leg' + n], J['shin' + n], J['foot' + n]) for n in 'LR'}
def lap_w(v):
    s = smooth(-.03, .03, v[:, 0]); knee = smooth(.02, .24, v[:, 2]); low = smooth(.50, .36, v[:, 1]) * smooth(.22, .34, v[:, 2]); return B.two({'hips': 1 - knee, 'legL': knee * (1 - low) * s, 'legR': knee * (1 - low) * (1 - s), 'shinL': knee * low * s, 'shinR': knee * low * (1 - s)})
@B.piece
def dress():
    def f(p):
        s = mirrored(p); d = ball(p, (0, .60, -.09), (.165, .14, .13)); d = smin(d, ball(p, (0, .80, -.10), (.150, .18, .118)), .06)
        for n, x in (('L', 1), ('R', -1)): A, K, G = LEGS[n]; d = smin(d, limb(p, (x * .085, .535, -.04), K + V(0, .010, -.01), .100, .084), .05); d = smin(d, limb(p, K + V(0, 0, -.01), G + V(x * .02, .05, 0), .084, .120), .06); d = smin(d, limb(p, G + V(x * .02, .05, 0), G + V(x * .025, -.03, 0), .120, .128), .05)
        d = smin(d, ball(p, (0, .565, .15), (.13, .045, .20)), .05); d = smin(d, limb(p, (0, .50, .33), (0, .06, .375), .095, .130), .05); a = np.arctan2(p[:, 0], p[:, 2] - .10); d = d - .011 * crest(a * 13 + .6 * np.sin(p[:, 1] * 9)) * smooth(.46, .10, p[:, 1]) - .004 * (fbm(p, 14, 4, 3) - .5); return smax(d, .006 - p[:, 1], .004) * .85
    v, m = biggest(*sculpt(f, (-.33, -.01, -.27), (.33, 1.0, .54), .0056)); return Piece(v, m, 'dress', None, None, 1150, .85)
@B.piece
def rug():
    """Squares knitted by whoever sat up with her."""
    q = np.array([(-.02, .725), (.10, .682), (.22, .655), (.345, .640), (.430, .605), (.478, .53), (.500, .42), (.512, .31), (.520, .20)]); t = np.linspace(0, 8, 60); P = np.stack([ndi.gaussian_filter1d(np.interp(t, np.arange(9), q[:, k]), 3, mode='nearest') for k in (0, 1)], 1); e = np.linspace(-1, 1, 60); T_, E_ = np.meshgrid(np.arange(60), e, indexing='ij'); x = E_ * .235; u = T_ / 59; side = np.maximum(np.abs(x) - .150, 0)
    knees = .012 * np.cos(x * 30) * smooth(.15, .45, u) * smooth(.15, .10, np.abs(x)); G = np.stack([x * (1 - .06 * smooth(.1, .3, side)), P[T_, 1] - side * (.95 - .5 * u) - knees * .5, P[T_, 0] - side * .65 * smooth(.45, .75, u) + .010 * np.sin(x * 34 + u * 3) * smooth(.5, 1, u)], -1)
    s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; g = G.reshape(-1, 3); uv = np.stack([np.repeat(s_, 60), np.tile(e * .235, 60)], 1)
    def mk(v): i = cKDTree(g).query(v)[1]; return np.stack([uv[i, 0], uv[i, 1] + .235, 0 * v[:, 0], 0 * v[:, 0]], 1)
    return sheet('rug', G, by=.013, step=.0052, tris=640, density=1.3, lining=.12, axis=lambda v: v * [1, 0, 0] + [0, .35, .10], mask=mk)
@B.piece
def bodice(): return [arm_sleeve('sleeve' + n, J['arm' + n], J['fore' + n], .062, .058, 200, folds=.004, to=1.0, H=lerp(J['fore' + n], J['hand' + n], .80), rh=.041, seed=4) for n in 'LR']
def shawl_f(p):
    s = mirrored(p); a = np.arctan2(p[:, 0], p[:, 2] + .06); d = ball(p, (0, .915, -.105), (.215, .125, .130)); d = smin(d, ball(p, (0, .79, -.145), (.215, .19, .118)), .06); d = smin(d, limb(s, (.10, .945, -.03), (.215, .80, -.03), .078, .094), .05); d = smin(d, limb(s, (.215, .80, -.03), (.245, .665, .0), .092, .086), .05)
    d = smin(d, limb(p, (.095, .970, .020), (-.02, .80, .092), .048, .052), .03); d = smin(d, limb(p, (-.02, .80, .092), (-.12, .69, .085), .052, .044), .03); e = limb(p, (-.095, .970, .022), (.03, .79, .118), .046, .050); e = smin(e, limb(p, (.03, .79, .118), (.13, .68, .098), .050, .038), .03); d = smin(d, e, .006)
    d = d - .008 * crest(a * 5 + 7 * p[:, 1] + 1) * smooth(.95, .75, p[:, 1]) - .004 * np.abs(np.sin(p[:, 1] * 150 + 8 * a)); roll = smin(limb(s, (.082, .992, .030), (.055, 1.005, -.055), .026, .030), limb(s, (.055, 1.005, -.055), (0, 1.000, -.085), .030, .031), .02); d = smin(d, roll, .02); d = smax(d, -ball(p, (0, 1.02, .02), (.060, .085, .070)), .015); y0 = .640 + .060 * np.abs(p[:, 0]) / .2 - .055 * smooth(.02, -.20, p[:, 2]) + .012 * np.sin(a * 7); return smax(d, y0 - p[:, 1], .006) * .8
@B.piece
def shawl(): v, m = biggest(*sculpt(shawl_f, (-.38, .53, -.31), (.38, 1.08, .22), .0050)); return Piece(v, m, 'shawl', None, None, 1500, 1.05)
@B.piece
def fringe():
    rs = np.random.default_rng(5); L = []
    for a in np.linspace(-2.75, 2.75, 40):
        d = V(np.sin(a), 0, np.cos(a)); o = V(0, 0, -.06); y0 = None
        for t in np.linspace(.42, .05, 90):
            p = (o + d * t)[None].astype(np.float32); z = p[0, 2]; y = .652 + .060 * abs(p[0, 0]) / .2 - .055 * float(smooth(.02, -.20, z)) + .012 * np.sin(a * 7); p[0, 1] = y
            if shawl_f(p)[0] < .002: break
        q = p[0]; q = q + d * .010; L.append([(*(q - d * .012 + UP * .008), .0058), (*(q - UP * .035 + d * .004 + V(*rs.normal(0, .003, 3))), .0062), (*(q - UP * .072 + d * .001 + V(*rs.normal(0, .006, 3))), .0066)])
    return beads('fringe', L, 420, k=.002, step=.0036, density=.7, near=4)
@B.piece
def pin(): c = V(.024, .800, .172); v, m = sculpt(lambda p: np.minimum(np.hypot(np.hypot(p[:, 0] - c[0], p[:, 1] - c[1]) - .017, p[:, 2] - c[2]) - .0050, limb(p, c + V(-.026, -.012, 0), c + V(.026, .012, .002), .0028, .0022)), c - .04, c + .04, .0028); return Piece(v, m, 'pin', ['chest'], None, 110, .8)
@B.piece
def hands():
    out = []
    for n, d, up, cu, sp, th in (('R', (.45, -.25, .62), (-.35, .85, .15), (76, 84, 52), .30, 1), ('L', (-.72, .22, .50), (.15, -.92, -.30), (12, 18, 12), .6, -1)):
        H, E = J['hand' + n], J['fore' + n]; dd = norm(V(*d)); g = palm(H - dd * .024 - UP * (.018 if n == 'L' else -.006), d, up, .96, curl=cu, spread=sp, thumb=th); f = lambda p, H=H, E=E, g=g: smin(g(p), limb(p, lerp(E, H, .55), H, .032, .0245), .014); v, m = biggest(*sculpt(f, H - .16, H + .17, .0031)); out.append(Piece(v, m, 'hand' + n, None, np.stack([0 * v[:, 0], 0 * v[:, 0], smooth(.05, .11, np.linalg.norm(v - H, axis=1)) * .7, 0 * v[:, 0]], 1), 480, 1.4))
    return out
@B.piece
def head_(): return head('head', F, C, r, 1560, extra=neck(V(0, .93, -.03), V(0, 1.055, .015), .054, .050), down=.95)
@B.piece
def hair():
    """Combed flat from a parting over both ears, and a knot low at the back."""
    L = []
    for s in (-1, 1):
        for k in range(9):
            u = k / 8; a = (s * (.03 + .02 * u), 1.02 - .10 * u * u, .47 - .95 * u); b = (s * (.62 + .10 * np.sin(u * 3)), .78 - .16 * u, .42 - .85 * u); c = (s * .81, .20 - .02 * u, .13 - .55 * u); e = (s * (.70 - .2 * u), -.18, -.30 - .30 * u); L.append([(*at(*a), .0110), (*at(*b), .0130), (*at(*c), .0125), (*at(*e), .0110)])
    knot = []
    for k in range(3): t = np.linspace(0, 2 * np.pi, 60); w = t * 3 + k * 2.09; rr = .20 + .09 * np.sin(w); knot.append([(*at(rr * np.sin(a) * 1.1, .12 + rr * np.cos(a), -1.06 - .11 * np.cos(ww)), .0125) for a, ww, rr in zip(t, w, rr)])
    b = wax.Beads(*strands(L, .004), .0035, 6); k_ = wax.Beads(*strands(knot, .004), .002, 5); cap = lambda p: (lambda q: smax(ball(q, (0, .16, -.12), (.82, .84, .92)), np.where(q[:, 2] > -.05, .60 - 1.1 * np.maximum(.60 - q[:, 2], 0) - q[:, 1], -.25 - q[:, 1]), .05) * r * .8)(own(p)); core = lambda p: ball(own(p), (0, .12, -1.02), (.26, .26, .16)) * r * .8
    v, m = biggest(*sculpt(lambda p: np.minimum(smin(b(p), cap(p), .006), np.minimum(k_(p), core(p))), C - V(.15, .09, .20), C + V(.15, .16, .13), .0030), 1, 1200); return Piece(v, m, 'hair', ['head'], None, 1000, 1.3)
@B.piece
def brow(): L = [[(*at(s * .12, .225, .880), .0036), (*at(s * .30, .290, .830), .0046), (*at(s * .49, .200, .680), .0024)] for s in (-1, 1)]; return beads('brow', L, 80, k=.002, step=.0020, density=.9, bones=['head'], near=4)
@B.piece
def cup():
    c = J['cup'] + V(0, -.004, 0)
    def f(p):
        q = p - c; h = q[:, 1]; w = np.hypot(q[:, 0], q[:, 2]); body_ = smax(np.abs(w - np.interp(h, [-.002, .010, .030, .052], [.018, .036, .046, .050])) - .0040, np.abs(h - .025) - .027, .002); foot = smax(w - .036, np.abs(h - .002) - .005, .002); d = np.minimum(body_, foot); d = np.minimum(d, np.hypot(np.hypot(q[:, 0] - .055, h - .027) - .017, q[:, 2]) - .0050); d = np.minimum(d, smax(w - .044, np.abs(h - .040) - .003, .001)); return np.minimum(d, smax(np.abs(h - .010 * smooth(.03, .07, w) + .008) - .0038, w - .072, .003)) * .8
    v, m = sculpt(f, c - V(.09, .03, .09), c + V(.10, .07, .09), .0030); q = v - c; tea = ((q[:, 1] > .038) & (q[:, 1] < .046) & (np.hypot(q[:, 0], q[:, 2]) < .043)).astype(float); return Piece(v, m, 'cup', ['cup'], np.stack([tea, 0 * tea, 0 * tea, 0 * tea], 1), 420, 1.1)
@B.piece
def spoon(): w = J['weapon']; return beads('spoon', [[(*(w + V(-.022, .042, .012)), .0042), (*(w + V(.006, -.005, 0)), .0032), (*(w + V(.024, -.040, -.004)), .0070)]], 40, k=.002, step=.0024, density=.7, bones=['weapon'], near=4)
@B.piece
def shoes(): return [shoe('shoe', J['foot' + n], 6 * s, 90, k=.9, long=.105) for n, s in (('L', 1), ('R', -1))]
def head_w(v): t = smooth(.97, 1.06, v[:, 1]); return B.two({'neck': 1 - t, 'head': t})
def shawl_w(v): k = smooth(.98, .90, v[:, 1]); l, r_ = smooth(.13, .22, v[:, 0]) * .85 * k, smooth(.13, .22, -v[:, 0]) * .85 * k; return B.two({'chest': 1 - l - r_, 'armL': l, 'armR': r_})
one = lambda b: (lambda v: B.two({b: 1 + 0 * v[:, 0]}))
def dress_w(v): u = smooth(.66, .78, v[:, 1]); a = B.two({'hips': 1 - u, 'chest': u}); b = lap_w(v); k = v[:, 2] < .0; return np.where(k[:, None], a[0], b[0]), np.where(k[:, None], a[1], b[1])
B.W.update(dress=dress_w, rug=lap_w, shawl=shawl_w, fringe=shawl_w, pin=one('chest'), head=head_w, hair=one('head'), brow=one('head'), cup=one('cup'), spoon=one('weapon'), shoe=lambda v: tuple(np.where((v[:, :1] > 0), a, b) for a, b in zip(one('footL')(v), one('footR')(v))))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n)})

MADDER = tone(0, (.012, .0015, .0012), .35, (.070, .009, .006), .65, (.165, .026, .017), 1, (.33, .085, .055))
BOTTLE = tone(0, (.0025, .0060, .0045), .40, (.011, .030, .021), .70, (.030, .070, .050), 1, (.085, .150, .115))
WHITE = tone(0, (.050, .046, .043), .40, (.165, .155, .145), .70, (.330, .315, .295), 1, (.55, .53, .50))
OLD = tone(0, (.030, .012, .009), .30, (.135, .062, .043), .55, (.270, .148, .102), .80, (.355, .215, .155), 1, (.46, .31, .24))
SQUARES = np.array([(.020, .055, .040), (.200, .098, .018), (.105, .018, .013), (.255, .225, .175), (.070, .020, .042), (.022, .040, .085)], np.float32)
def paint(M, tags):
    s = Folk(M, tags); on = s.on; s.cloth(on('dress', 'sleeveL', 'sleeveR'), BOTTLE, weave=.8); s.cloth(on('shawl', 'fringe'), MADDER, weave=1.6, rough=.95, thin=.06)
    i = on('shawl'); p = s.P[i]; a = np.arctan2(p[:, 0], p[:, 2] + .06); y0 = .640 + .060 * np.abs(p[:, 0]) / .2 - .055 * smooth(.02, -.20, p[:, 2]) + .012 * np.sin(a * 7); h = p[:, 1] - y0; x = .5 + s.form(i, .5, .3, .26, .4)          # knitted: rows of stitches, two bands of white and one of mustard
    st = np.sin(p[:, 1] * 520) * np.sin(a * 95 + np.pi * np.floor(p[:, 1] * 520 / np.pi)); s.h[i] += st * .0016; s.col[i] *= (1 + .16 * st)[:, None]
    for y1, w, c in ((.030, .009, LINEN), (.078, .005, LINEN), (.055, .010, tone(0, (.02, .009, .0015), .5, (.16, .08, .014), 1, (.36, .215, .06)))): k = smooth(w, w * .7, np.abs(h - y1)); s.col[i] = lerp(s.col[i], c(x) * .9, (k * .92)[:, None])
    i = on('rug'); K = s.K[i]; u, w = K[:, 0] / .094, K[:, 1] / .094; k = ((np.floor(u) * 3 + np.floor(w) * 5 + np.floor(u * .5) * 2) % 6).astype(int); e = np.minimum(np.abs(u - np.round(u)), np.abs(w - np.round(w))) * .094; x = sat(.62 + s.form(i, .5, .3, .3, .4) + (fbm(s.P[i], 40, 3, 2) - .5) * .3); s.cloth(i, LINEN, weave=1.2, rough=.95); inner = np.char.endswith(s.tag[i].astype(str), '_in'); rnd = np.maximum(np.abs(u - np.floor(u) - .5), np.abs(w - np.floor(w) - .5)); ring = smooth(.05, .02, np.abs(rnd - .27)); c = SQUARES[k] * lerp(.35, 1.45, x)[:, None]; c = lerp(c, SQUARES[(k + 3) % 6] * lerp(.4, 1.4, x)[:, None], (ring * .8)[:, None]); c = lerp(c, V(.24, .215, .17) * lerp(.3, 1.3, x)[:, None], smooth(.0075, .0045, e)[:, None]); s.col[i] = c * np.where(inner, .4, 1)[:, None]; s.h[i] += np.sin(K[:, 0] * 900) * np.sin(K[:, 1] * 900) * .0014 - smooth(.007, .004, e) * .002
    s.metalled(on('pin', 'spoon'), BRASS, .28); s.skin(on('head', 'handL', 'handR'), OLD, red=.62, iris=(.030, .045, .055), lips=(.150, .055, .042)); alive(s, on('head'), own, OLD, eye=.95, look=(0, -.25), iris=(.060, .100, .135), brow=(.40, .37, .33), thick=.8, stubble=0, red=.75, lips=(.170, .062, .050), tired=.45, pale=.06); 
    s.hair(on('hair'), WHITE, lambda p: (lambda q: np.where(q[:, 2] < -.9, np.hypot(q[:, 0], q[:, 1] - .12) * 1.2, q[:, 2] * .9 + .2 * q[:, 1]))(own(p)), light=.04); i = on('hair'); q = own(s.P[i]); pt = smooth(.030, .010, np.abs(q[:, 0])) * (q[:, 2] > -.55) * (q[:, 1] > .5); s.col[i] = lerp(s.col[i], OLD(.35 + 0 * pt), (pt * .8)[:, None]); s.hair(on('brow'), WHITE, lambda p: p[:, 0] * 6, light=-.05)
    i = on('cup'); q = s.P[i] - J['cup']; s.col[i] = V(.46, .43, .36) * lerp(.75, 1.08, s.ao[i])[:, None]; w = np.hypot(q[:, 0], q[:, 2]); band = smooth(.0030, .0016, np.abs(q[:, 1] - .040)) * (w > .044) + smooth(.003, .0016, np.abs(w - .064)) * (q[:, 1] < .012); s.col[i] = lerp(s.col[i], V(.022, .040, .115), (sat(band) * .9)[:, None]); s.col[i] = lerp(s.col[i], V(.085, .026, .007), s.K[i, :1]); s.rough[i] = .16; s.h[i] = 0
    s.leather(on('shoe'), tone(0, (.004, .0032, .0028), .5, (.030, .018, .011), 1, (.13, .085, .055)), .45); return s.finish()
if __name__ == '__main__': B.main(paint, [('idle', 0, 20), ('idle', 3, 0), ('idle', 7, 60), ('speak', .9, 30), ('speak', 2, 0), ('alert', .5, 30)], 1.3, grey=dict(dress=(.02, .06, .045), sleeveL=(.02, .06, .045), sleeveR=(.02, .06, .045), shawl=(.16, .026, .018), fringe=(.16, .026, .018), rug=(.25, .2, .1), head=(.30, .17, .11), hair=(.4, .4, .38), handL=(.3, .17, .11), handR=(.3, .17, .11), cup=(.5, .48, .4)))
