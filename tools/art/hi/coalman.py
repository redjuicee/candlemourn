"""The Coalman: always asked in, and never sat down, because of the cushions. As broad as a door, soot to the elbows, a leather over his back and a beard that was once another colour.

    python3 tools/art/hi/coalman.py sculpt [piece,...] | grey | bake | paint | film | all        (snowkin.py)

His sack stands beside him as he is modelled: the clips put it in his fists. `load` is the half of it below the string, and may be empty."""
from snowkin import *
B = Kin('coalman'); J = B.J; Z = -.02; HEAD = (0, 1.842, .120); BIG = 1.46; TOP = V(0, 2.165, .060); TURN = dict(pitch=6, roll=-3); O = J['sack']; HAT = V(0, 1.958, .080)

CO = [(1.715, 0, .03, .135, .125), (1.655, 0, .0, .275, .180), (1.52, 0, .0, .312, .232), (1.36, 0, .005, .300, .262), (1.18, 0, .005, .284, .262), (1.06, 0, -.01, .278, .254), (.86, 0, -.02, .306, .284), (.52, 0, -.03, .352, .335)]
def coat_folds(a, t): low = smooth(.55, .95, t); return crest(a * 4 + 1.3 * np.sin(a * 2 + .4)) * lerp(.003, .024, low) + crest(t * 14 + 2 * np.sin(a * 2 + 1)) * .009 * smooth(.25, .40, t) * smooth(.72, .58, t) + .010 * np.sin(a * 3 + 4 * t) * t
def onto(a, y, out=0.0):
    pr = np.array(CO); a, y = np.asarray(a, float), np.asarray(y, float); t = np.interp(-y, -pr[:, 0], np.linspace(0, 1, len(pr))); g = lambda k: np.interp(t, np.linspace(0, 1, len(pr)), pr[:, k]); f = coat_folds(a, t) + out; return np.stack([np.sin(a) * (g(3) + f), y, g(2) + np.cos(a) * (g(4) + f)], -1)
SK = B.skirts((.90, 1.06), cz=-.02)
def body_w(v): y = v[:, 1]; c = smooth(1.18, 1.38, y); s = smooth(1.02, 1.16, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
def coat_w(v): (a, b), (c, d) = body_w(v), SK(v); u = v[:, 1] > 1.055; return np.where(u[:, None], a, c), np.where(u[:, None], b, d)
@B.piece
def coat():
    gone = lambda v: (v[:, 1] < .555 + .05 * (ridge(v, 8, 6, 2) - .55)) | ((np.abs(v[:, 0]) < .16 * np.maximum(.90 - v[:, 1], 0)) & (v[:, 2] > Z)); return robe('coat', CO, n=220, m=90, folds=coat_folds, gone=gone, tris=1900, by=.017, density=.95, lining=.2)
@B.piece
def leather():
    """Over his back, where it rests: thick, dark with use, studded round the edge."""
    t, a = np.linspace(0, 1, 60), np.linspace(1.75, 2 * np.pi - 1.75, 70); T_, A = np.meshgrid(t, a, indexing='ij'); y = lerp(1.668, 1.03, T_) - .10 * T_ * (np.cos(A) < 0) * np.cos(A) ** 2 * np.sign(1); G = onto(A, np.maximum(y, .80), .026 + .012 * np.cos(A * 6 + T_ * 3)); return sheet('leather', G, by=.014, tris=650, density=1.0, lining=.15, axis=lambda v: v * [0, 1, 0] + [0, 0, Z], mask=lambda v: np.stack([np.minimum(sat((v[:, 1] - 1.0) / .1), 1), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1))
@B.piece
def kerchief():
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] - .055); r = np.hypot(p[:, 0], (p[:, 2] - .055) * 1.05); u, v = r - .128, p[:, 1] - 1.690 - .026 * np.cos(a); b = np.arctan2(v, u) + a * 2; d = np.hypot(u, v * .85) - .036 - .006 * np.cos(b * 3); k = V(-.050, 1.660, .185); d = smin(d, ball(p, k, (.030, .028, .026)), .012)
        for q, l in ((V(-.10, -.10, .03), .5), (V(-.02, -.12, .035), .5)): d = smin(d, limb(p, k, k + q, .012, .024) + .004 * np.sin(p[:, 0] * 150), .008)
        return d * .85
    v, m = biggest(*sculpt(f, (-.21, 1.50, -.13), (.21, 1.78, .26), .0046)); return Piece(v, m, 'kerchief', ['chest', 'neck'], None, 620, 1.0)

# ------------------------------------------------------------------------------------------------ head
def face(p):
    q = wax.turn(p, HEAD, **TURN) / BIG; s = mirrored(q); d, k = wax.skull(q, mouth=.004, gaunt=.4); d = smin(d, limb(q, (0, .012, .096), (0, -.026, .118), .012, .021), .012); d = smin(d, ball(s, (.0305, -.006, .083), (.021, .0145, .021)), .004); d = smin(d, ball(s, (.044, -.036, .064), (.028, .024, .027)), .016); d = smin(d, ball(s, (.0855, -.012, -.008), (.0085, .030, .019)), .008); return d * BIG, q, s
def stub(p): return smin(limb(p, (0, 2.03, .062), TOP, .066, .046), limb(p, (0, 2.06, .062), (0, 2.085, .062), .092, .070), .02)
@B.piece
def head():
    a = np.array([.4, 1.2, 2.1, 2.9, 3.8, 4.8, 5.7]); st = np.stack([np.sin(a) * .046, np.full(7, 2.156), .060 + np.cos(a) * .046], 1).astype(np.float32); under = lambda p: np.minimum(stub(p), hat_(p)[0]); q = wax.run_down(under, st, length=.13, r0=.015, r1=.009, seed=3, step=.006, hang=.03, lift=.3); W_ = wax.Beads(q[0], q[1], .010)
    def f(p): d, _, _ = face(p); d = smin(d, limb(p, (0, 1.62, .03), (0, 1.77, .08), .102, .094), .04); w = smin(stub(p), W_(p), .014); w = smax(w, -ball(p, TOP + V(0, .004, 0), (.032, .022, .032)), .006); return np.minimum(d, w)
    v, m = biggest(*sculpt(f, (-.21, 1.60, -.18), (.21, 2.21, .33), .0040), 3, 800); p = v.astype(np.float32); d, q, s = face(p); e = np.exp(-((q[:, 1] + .011) / .0016) ** 2) * smooth(.023, .018, np.abs(s[:, 0] - .0305)) * (s[:, 2] > .07); red = smooth(.030, .008, np.linalg.norm(s - V(.045, -.032, .084), axis=1)) + smooth(.026, .008, np.linalg.norm(q - V(0, -.027, .130), axis=1)); return Piece(v, m, 'head', None, np.stack([smooth(2.02, 2.05, p[:, 1]), e, red, 0 * e], 1), 1500, 1.7)
def at(x, y, z): M_ = wax.turn(np.eye(3, dtype=np.float32), (0, 0, 0), **TURN); return V(*HEAD) + (V(x, y, z) * BIG) @ M_.T
@B.piece
def beard():
    """Locks, laid one on another, and what the evening left in them."""
    rs = np.random.default_rng(4); L = []
    for row, (y0, z0, w, l, n) in enumerate(((-.108, .070, .052, .085, 15), (-.088, .088, .058, .080, 15), (-.066, .098, .050, .070, 13))):
        for u in np.linspace(-1, 1, n): x = u * w; k = 1 - .45 * u * u; a = (x, y0 + .030 * abs(u), z0 * (1 - .32 * u * u)); b = (x * 1.12 + rs.normal(0, .003), a[1] - l * k * .5, a[2] + .014 - .010 * u * u); c = (x * .92 + rs.normal(0, .005), a[1] - l * k + rs.normal(0, .006), a[2] + .004); L.append([(*at(*a), .0125), (*at(*b), .0135), (*at(*c), .0050)])
    for s in (-1, 1):
        for i in range(8): u = i / 7; L.append([(*at(s * (.004 + .012 * u), -.044 - .008 * u, .116 - .006 * u), .0090), (*at(s * (.028 + .012 * u), -.054 - .012 * (1 - u), .104 - .010 * u), .0110), (*at(s * (.050 + .008 * u), -.084 - .016 * (1 - u), .084 - .010 * u), .0050)])
        for i in range(7): u = i / 6; L.append([(*at(s * (.010 + .036 * u), .020, .104 - .024 * u), .0095), (*at(s * (.024 + .036 * u), .029, .106 - .030 * u), .0045)])
        for i in range(8): z = .030 - .060 * i / 7; L.append([(*at(s * .080, .030, z), .0105), (*at(s * .086, -.010, z), .0115), (*at(s * .076, -.056 - .02 * (z > -.005), z + .012), .007)])
    b = wax.Beads(*strands(L, .005), .0042); v, m = sculpt(b, b.p.min(0) - .03, b.p.max(0) + .03, .0042); return Piece(v, m, 'beard', ['head'], None, 1250, 1.1)
def hat_(p):
    q = wax.turn(p, HAT, pitch=-3, roll=-5); a = np.arctan2(q[:, 0], q[:, 2]); d = smax(ball(q, (0, .020, -.010), (.166, .122, .174)) - .004 * np.abs(np.sin(a * 4)) - .004 * (fbm(q, 14, 4) - .5), -(q[:, 1] + .004), .008); r = np.hypot(q[:, 0], q[:, 2] / 1.05); return smin(d, np.hypot(r - .164, (q[:, 1] - .004) * .7) - .0185 - .002 * np.sin(a * 30), .006), q, r
def drift_(q, d): g = fbm(q, 13, 5, 3) - .5; return smax(d - .016 - .012 * g, .078 - .09 * q[:, 0] - q[:, 1] - .10 * g, .010)
@B.piece
def hat():
    """Leather, no brim to speak of."""
    f = lambda p: (lambda h: smax(smax(np.minimum(h[0], drift_(h[1], h[0])), -(face(p)[0] - .004), .004), -(stub(p) - .003), .004) * .8)(hat_(p)); v, m = biggest(*sculpt(f, HAT - V(.22, .07, .22), HAT + V(.22, .20, .22), .0046), 1, 1500); h_, q, _ = hat_(v.astype(np.float32)); return Piece(v, m, 'hat', ['head'], np.stack([smooth(.004, -.001, drift_(q, h_)), 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0]], 1), 750, 1.2)
@B.piece
def flap():
    t, e = np.linspace(0, 1, 40), np.linspace(-1, 1, 40); T_, E = np.meshgrid(t, e, indexing='ij'); w = lerp(.135, .195, T_); G = np.stack([np.sin(E * 1.05) * w, 1.965 - .285 * T_ - .02 * E * E, -.045 - .045 * T_ - .055 * np.cos(E * 1.25) - .010 * np.cos(E * 7) * T_], -1); return sheet('flap', G, by=.012, tris=330, density=1.0, lining=.2, axis=lambda v: v * [0, 1, 0] + [0, 0, .06])
@B.piece
def wick(): v, f = sculpt(lambda p: limb(p, TOP - V(0, .02, 0), TOP + V(.006, .046, -.004), .0105, .0070), TOP - .06, TOP + .08, .0035); return Piece(v, f, 'wick', ['head'], None, 40, 1)

# ------------------------------------------------------------------------------------------------ arms and legs
@B.piece
def arms():
    out = []
    for n in 'LR':
        S, E, H = J['arm' + n], J['fore' + n], J['hand' + n]; d = norm(H - E); L_ = float(np.linalg.norm(H - E)); s = 1 if n == 'L' else -1
        def f(p, S=S, E=E, H=H, d=d, L_=L_):
            t = (p - E) @ d; u = (p - S) @ norm(E - S); r = np.linalg.norm(p - E - t[:, None] * d, axis=1); g = smin(limb(p, S + V(0, -.01, 0), E, .128, .098), limb(p, E, H - d * .06, .098, .084), .05) - .010 * crest(t * 30 + 2.5 * noise(p, 7, 3)) * smooth(.15, 0, np.abs(t)) - .006 * crest(u * 24 + 3 * noise(p, 6, 5)); g = smax(g, t - L_ * .70, .008); return smin(g, smax(np.abs(r - .092) - .013, np.abs(t - L_ * .66) - .045, .006), .004) * .9
        v, m = biggest(*sculpt(f, np.minimum(np.minimum(S, E), H) - .16, np.maximum(np.maximum(S, E), H) + .16, .0066)); out.append(Piece(v, m, 'sleeve' + n, None, None, 560, .9))
        R = body.frame(V(0, 1, -.1), d).astype(np.float32); R = np.stack([R[:, 0], R[:, 1], np.cross(R[:, 0], R[:, 1])], 1); R = R * V(1, 1, 1 if R[0, 2] * s > 0 else -1); k = 1.62; side = 1 if R[1, 0] > 0 else -1
        g = lambda p, H=H, R=R, side=side: wax.fingers(((p - H) @ R) / k * V(side, 1, 1), spread=.9, curl=(38, 42, 24), long=1.0, thin=1.45) * k
        def h(p, H=H, d=d, g=g): t = (p - H) @ d; r = np.linalg.norm(p - H - t[:, None] * d, axis=1); a = g(p); glove = smax(a - .0055 - .0016 * np.sin(t * 300), t - .165, .003); return np.minimum(np.minimum(a, glove), smax(np.abs(r - .052) - .010, np.abs(t + .02) - .035, .005))
        v, m = biggest(*sculpt(h, H - .30, H + .30, .0040)); t = (v - H) @ d; out.append(Piece(v, m, 'hand' + n, None, np.stack([smooth(.170, .160, t), 0 * t, 0 * t, 0 * t], 1), 760, 1.3))
    return out
@B.piece
def legs():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        A, K_, F = J['leg' + n], J['shin' + n], J['foot' + n]; cord = lambda p, K_=K_: np.hypot(np.hypot(p[:, 0] - K_[0], p[:, 2] - K_[2]) - .104, p[:, 1] - K_[1] + .08) - .009
        f = lambda p, A=A, K_=K_, F=F: smax(np.minimum(smin(limb(p, A - UP * .05, K_, .122, .098), limb(p, K_, F, .100, .092), .05) - .009 * crest(p[:, 1] * 26 + 3 * noise(p, 6, 2)), cord(p)), F[1] + .08 - p[:, 1], .008); v, m = biggest(*sculpt(f, (F[0] - .18, .1, -.18), (F[0] + .18, .98, .19), .0075)); out.append(Piece(v, m, 'trouser' + n, None, None, 330, .7))
        g = lambda p, F=F, s=s: smax(np.minimum(smin(limb(p, F + V(0, .12, .01), F + V(0, .02, 0), .088, .074), ball(p, F + V(s * .012, -.030, .095), (.070, .058, .142)), .035) - .003 * np.sin(p[:, 1] * 90), box(p, F + V(s * .010, -.086, .068), (.048, .016, .122), .014)), .002 - p[:, 1], .003); v, m = biggest(*sculpt(g, F + V(-.14, -.13, -.14), F + V(.14, .20, .28), .006)); out.append(Piece(v, m, 'boot' + n, None, None, 330, .9))
    return out
@B.piece
def belt():
    a = np.arange(120) / 120 * 2 * np.pi; out = sheet('belt', np.stack([onto(a, np.full(120, 1.075 + h), .012) for h in np.linspace(.030, -.030, 6)]), True, by=.010, tris=220, density=.7, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, Z]); z = float(onto([0], [1.075], .035)[0, 2]); v, m = sculpt(lambda p: smax(box(p, (0, 1.075, z), (.044, .040, .008), .005), -box(p, (0, 1.075, z), (.028, .025, .03), .003), .002), (-.07, 1.0, z - .04), (.07, 1.15, z + .04), .0036); out.append(Piece(v, m, 'brass', ['hips'], None, 90, .7)); return out

# ------------------------------------------------------------------------------------------------ his sack
@B.piece
def sack():
    """Pale with other people's cellars; what is in it stands out in corners."""
    def f(p):
        q = p - O; d = smin(ball(q, (0, -.40, 0), (.232, .262, .196)), ball(q, (.03, -.50, .02), (.240, .195, .205)), .08); d = smin(d, limb(q, (0, -.02, 0), (0, -.20, 0), .050, .125), .05); d = smin(d, limb(q, (0, .005, 0), (.012, .070, .02), .044, .080), .012); g = cells(q, 8.5, 3); a = np.arctan2(q[:, 0], q[:, 2])
        d = d - .020 * smooth(.55, .1, g[0]) * smooth(-.18, -.32, q[:, 1]) - .010 * crest(a * 8 + 6 * q[:, 1]) * smooth(-.30, -.08, q[:, 1]) - .006 * (fbm(q, 18, 6) - .5); d = smax(d, -ball(q, (.012, .085, .02), (.062, .030, .050)), .006); return np.minimum(d, np.hypot(np.hypot(q[:, 0], q[:, 2]) - .056, q[:, 1] + .005 - .006 * np.sin(2 * a)) - .013) * .8
    v, m = biggest(*sculpt(f, O - V(.33, .76, .30), O + V(.33, .12, .30), .0080)); return Piece(v, m, 'sack', None, None, 1100, .9)

B.W.update(coat=coat_w, leather=coat_w, belt=lambda v: B.two({'hips': 1 + 0 * v[:, 0]}), flap=lambda v: B.two({'flap': smooth(1.96, 1.86, v[:, 1]), 'head': 1 - smooth(1.96, 1.86, v[:, 1])}), head=lambda v: (lambda t: B.two({'chest': (1 - t) * .4, 'neck': (1 - t) * .6, 'head': t}))(smooth(1.66, 1.76, v[:, 1])), sack=lambda v: (lambda u: B.two({'sack': 1 - u, 'load': u}))(smooth(.12, .40, O[1] - v[:, 1])))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n), 'trouser' + n: B.leg(n), 'boot' + n: B.leg(n)})

# ------------------------------------------------------------------------------------------------ paint
SOOT = tone(0, (.0042, .0038, .0040), .38, (.0155, .0140, .0145), .68, (.045, .041, .042), 1, (.115, .105, .105)); HIDE = tone(0, (.006, .0036, .0022), .45, (.034, .020, .012), .75, (.092, .058, .035), 1, (.21, .15, .10)); BRASS = tone(0, (.020, .012, .004), .45, (.140, .088, .030), .75, (.36, .245, .10), 1, (.62, .47, .24))
def paint(M, tags):
    s = Palette(M, tags); on = s.on
    for t in ('coat', 'sleeveL', 'sleeveR'): s.wool(on(t), SOOT, weave=1.1, dust=.25)
    s.rime(on('coat'), .56, .72, much=.6); i = on('coat'); p = s.P[i]; f = p[:, 2] > 0
    for x in (-.10, .10):
        for y in (1.50, 1.38, 1.26, 1.15): b = f * smooth(.021, .018, np.hypot(p[:, 0] - x, p[:, 1] - y)); s.col[i] = lerp(s.col[i], V(.10, .085, .07), b[:, None]); s.rough[i] = lerp(s.rough[i], .4, b); s.h[i] += b * .005
    s.h[i] -= f * np.exp(-((p[:, 0] - .13) / .0035) ** 2) * .006
    s.leather(on('leather'), HIDE, .42); i = on('leather'); p = s.P[i]; a = np.abs(np.abs(turn_to(p, Z)) - np.pi); e = np.exp(-((a - 1.28) / .025) ** 2); st = e * smooth(.2, .6, np.sin(p[:, 1] * 130)); s.col[i] = lerp(s.col[i], V(.26, .18, .075), st[:, None]); s.metal[i] = np.maximum(s.metal[i], st * .7); s.h[i] += st * .004; s.col[i] = lerp(s.col[i], SOOT(.45 + s.form(i)), (smooth(.45, .7, fbm(p, 7, 5)) * .6)[:, None])
    s.wool(on('kerchief'), tone(0, (.020, .005, .004), .4, (.090, .020, .014), .7, (.20, .060, .042), 1, (.36, .16, .12)), z0=.05, weave=.5); s.wool(on('trouserL', 'trouserR'), tone(0, (.010, .0075, .006), .4, (.045, .034, .026), .7, (.105, .083, .066), 1, (.21, .175, .145)), weave=1.0, dust=.2); s.leather(on('bootL', 'bootR'), tone(0, (.004, .0032, .0028), .5, (.024, .017, .012), 1, (.11, .085, .062)), .5); s.rime(on('bootL', 'bootR', 'trouserL', 'trouserR'), .06, .30, much=.9)
    i = on('head'); p = s.P[i]; w, e, red = s.K[i, 0], s.K[i, 1], s.K[i, 2]; s.waxen(i, pale=.0, dirt=.02); s.col[i] = lerp(s.col[i], s.col[i] * V(1.10, .50, .40), (sat(red) * .75 * (1 - w))[:, None]); soot = smooth(.46, .66, fbm(p, 13, 21, 3)) * (1 - w) * (1 - .5 * sat(red)); s.col[i] = lerp(s.col[i], s.col[i] * V(.24, .22, .22), (soot * .75)[:, None]); s.col[i] = lerp(s.col[i], V(.02, .012, .010), (e * .9)[:, None]); s.h[i] -= e * .002; s.burnt(i, TOP, .012, .058); s.sheen(i, TOP + V(0, .004, 0), .044)
    for n in 'LR': i = on('hand' + n); g = s.K[i, 0]; s.wool(i, SOOT, weave=.5); s.waxen(i, w=1 - g, dirt=.12); s.thin[i] *= 1 - g; i2 = np.where(i)[0]; s.col[i2] = lerp(s.col[i2], s.col[i2] * V(.45, .40, .38), ((1 - g) * smooth(.4, .6, fbm(s.P[i], 26, 5)) * .8)[:, None])
    i = on('beard'); p = s.P[i]; x = .5 + (fbm(p, (50, 12, 50), 3, 3) - .5) * .9 + s.form(i, .5, .15, .5); s.col[i] = tone(0, (.040, .034, .030), .45, (.150, .135, .120), .75, (.31, .29, .265), 1, (.52, .50, .47))(x); s.rough[i] = .75; s.h[i] = (fbm(p, (90, 18, 90), 5, 2) - .5) * .005; s.snow(i, .52, 9)
    i = on('hat'); p = s.P[i]; sn = s.K[i, 0]; s.leather(i, HIDE, .42); s.col[i] = lerp(s.col[i], lerp(V(.36, .41, .50), V(.62, .66, .72), sat(.5 + s.mid[i] * .5 + (fbm(p, 55, 5, 2) - .5) * .5)[:, None]), sn[:, None]); s.rough[i] = lerp(s.rough[i], .86, sn); s.h[i] *= 1 - sn; s.thin[i] = np.maximum(s.thin[i], sn * .34); s.leather(on('flap', 'belt'), HIDE, .46)
    i = on('wick'); s.col[i] = V(.012, .009, .008); s.glow[i] = smooth(2.188, 2.205, s.P[i][:, 1]); i = on('brass'); s.col[i] = BRASS(.5 + s.form(i)); s.metal[i] = .85; s.rough[i] = .32
    i = on('sack'); p = s.P[i]; q = p - O; s.wool(i, tone(0, (.028, .024, .019), .4, (.115, .099, .076), .7, (.23, .205, .160), 1, (.40, .37, .305)), weave=.6); s.h[i] += (np.sin((q[:, 0] + q[:, 2]) * 520) * np.sin(q[:, 1] * 520)) * .0010; so = smooth(.36, .62, fbm(p, 7, 21, 3) + .25 * smooth(-.25, -.60, q[:, 1])) * .80; s.col[i] = lerp(s.col[i], SOOT(.55 + s.form(i)), so[:, None]); cord = np.hypot(np.hypot(q[:, 0], q[:, 2]) - .060, q[:, 1] + .005) < .018; s.col[i] = np.where(cord[:, None], V(.09, .065, .042), s.col[i]); band = (q[:, 2] > .08) * smooth(.014, .009, np.abs(np.abs(q[:, 1] + .40) - .055)) * (np.abs(q[:, 0]) < .13); s.col[i] = lerp(s.col[i], V(.05, .018, .014), (band * .7)[:, None]); s.snow(i, .42, 17)
    s.snow(on('coat', 'leather'), .68, 3, y=(1.54, 1.61)); s.snow(on('sleeveL', 'sleeveR'), .62, 13, y=(1.58, 1.64)); s.snow(on('kerchief'), .4, 8); s.snow(on('flap'), .5, 6); s.snow(on('bootL', 'bootR'), .30, 5); return s.done()

PART = dict(kerchief=1, leather=2, flap=3)
def loose(t, v): y = v[:, 1]; return dict(coat=.55 * smooth(1.0, .55, y)).get(t, 0 * y)
CLIPS = [('idle', 0), ('idle', 0, 120), ('idle', 0, 200), ('walk', .2), ('walk', .6), ('run', .2), ('hit', .12), ('attack', .5), ('attack', .9), ('attack2', .6), ('stuck', .6), ('summon', .8), ('death', 1.2)]
G_ = dict(coat=(.13, .12, .12), sleeveL=(.15, .14, .14), sleeveR=(.15, .14, .14), leather=(.22, .13, .08), kerchief=(.5, .12, .08), head=(.6, .52, .42), beard=(.4, .37, .33), hat=(.22, .13, .08), flap=(.22, .13, .08), sack=(.42, .37, .28), belt=(.2, .12, .07), trouserL=(.25, .2, .16), trouserR=(.25, .2, .16))
if __name__ == '__main__': B.main(paint, CLIPS, 2.30, part=PART, loose=loose, some=tuple(PART), grey=G_)
