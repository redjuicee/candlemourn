"""The Lamplighter: out by six, lit by dusk, never thanked. Long and thin in a coat that was holly green, a hat that has been rained on since he was thirty, and the pole.

    python3 tools/art/hi/lamplighter.py sculpt [piece,...] | grey | bake | paint | film | all        (snowkin.py)"""
from snowkin import *
B = Kin('lamplighter'); J = B.J; Z = -.03; HEAD = (0, 1.893, .066); BIG = 1.24; TOP = V(0, 2.235, .0); RF = J['weapon']; UPP, DOWN = 1.42, 1.18; TURN = dict(pitch=10, roll=3)
HAT = J['hat'] + V(0, .0, .005); HR = dict(pitch=5, roll=7)

CO = [(1.735, 0, .002, .094, .086), (1.665, 0, -.02, .184, .122), (1.52, 0, -.02, .186, .146), (1.38, 0, -.026, .164, .138), (1.25, 0, -.03, .148, .130), (1.12, 0, -.028, .162, .148), (.95, 0, -.03, .188, .182), (.72, 0, -.035, .220, .222), (.50, 0, -.048, .246, .262), (.28, 0, -.06, .270, .298)]
def coat_folds(a, t): low = smooth(.40, .95, t); return crest(a * 4 + 1.4 * np.sin(a * 2 + 1)) * lerp(.002, .030, low) + crest(a * 9.5 + t * 2) * .008 * low * np.maximum(-np.cos(a), 0) + crest(t * 17 + 2 * np.sin(a * 2)) * .006 * smooth(.28, .40, t) * smooth(.58, .46, t) + .008 * np.sin(a * 3 + 5 * t) * t
def onto(a, y, out=0.0):
    pr = np.array(CO); a, y = np.asarray(a, float), np.asarray(y, float); t = np.interp(-y, -pr[:, 0], np.linspace(0, 1, len(pr))); g = lambda k: np.interp(t, np.linspace(0, 1, len(pr)), pr[:, k]); f = coat_folds(a, t) + out; return np.stack([np.sin(a) * (g(3) + f), y, g(2) + np.cos(a) * (g(4) + f)], -1)
SK = B.skirts((.96, 1.14), cz=-.03, more=(None, 'hem2', .42, .74))
def body_w(v): y = v[:, 1]; c = smooth(1.27, 1.46, y); s = smooth(1.10, 1.25, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
def coat_w(v): (a, b), (c, d) = body_w(v), SK(v); u = v[:, 1] > 1.135; return np.where(u[:, None], a, c), np.where(u[:, None], b, d)
@B.piece
def coat():
    gone = lambda v: (v[:, 1] < .33 + .03 * np.sin(turn_to(v, Z) * 3 + 1) + .09 * (ridge(v, 9, 6, 2) - .6)) | ((np.abs(v[:, 0] - .01) < .10 * np.maximum(.95 - v[:, 1], 0) ** 1.15) & (v[:, 2] > Z)) | ((np.abs(v[:, 0]) < .13 * np.maximum(.80 - v[:, 1], 0)) & (v[:, 2] < Z))
    return robe('coat', CO, n=220, m=110, folds=coat_folds, gone=gone, tris=1750, by=.013, density=.95, lining=.2)
@B.piece
def cape():
    """Two short capes, one over the other, as coachmen had."""
    pr = [(1.745, 0, .004, .098, .090), (1.735, 0, -.004, .165, .118), (1.700, 0, -.012, .232, .140), (1.62, 0, -.018, .272, .162), (1.50, 0, -.02, .312, .190)]; return robe('cape', pr, n=200, m=56, folds=lambda a, t: crest(a * 4.5 + .7 * np.sin(a * 3)) * lerp(.001, .024, smooth(.3, 1, t)) + .007 * np.sin(a * 10) * t, gone=lambda v: (v[:, 1] < 1.525 + .03 * (ridge(v, 12, 4, 2) - .6) + .012 * np.sin(v[:, 0] * 20)) | ((v[:, 2] > 0) & (np.abs(v[:, 0]) < .3 * np.maximum(1.70 - v[:, 1], 0))), tris=1000, by=.012, density=1.15, lining=.2)
def cape_w(v): k = smooth(1.74, 1.64, v[:, 1]); l, r = smooth(.12, .25, v[:, 0]) * .8 * k, smooth(.12, .25, -v[:, 0]) * .8 * k; return B.two({'chest': 1 - l - r, 'armL': l, 'armR': r})
@B.piece
def muffler():
    """Somebody knitted it for a longer man, if there was one."""
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] - .014); r = np.hypot(p[:, 0], p[:, 2] - .014); out = 9.
        for k, (y0, r0) in enumerate(((1.735, .100), (1.790, .088))): u, v = r - r0, p[:, 1] - y0 - .020 * np.cos(a) - .010 * np.sin(a * 2 + k * 2); b = np.arctan2(v, u) + a * 1.3; out = smin(out, np.hypot(u, v * .85) - .031 - .006 * np.cos(b * 4 + k) - .0025 * np.sin(a * 56), .006)
        return smin(out, ball(p, (.050, 1.715, -.105), (.036, .034, .030)), .012) * .85
    v, m = biggest(*sculpt(f, (-.16, 1.65, -.17), (.16, 1.87, .16), .0040)); return Piece(v, m, 'muffler', ['neck', 'chest'], None, 520, 1.1)
@B.piece
def scarf():
    out = []; o = J['scarf']
    for i, (dx, l) in enumerate(((.012, .74), (-.070, .48))):
        t, e = np.linspace(0, 1, 60), np.linspace(-1, 1, 18); q = np.stack([o[0] + dx + .02 * t + .012 * np.sin(t * 6 + i), o[1] + .05 - l * t, o[2] - .055 - .115 * t - .014 * np.sin(t * 7 + i) - .012 * i], 1); G = np.stack([q + V(1, 0, .12) * (w * .046) - V(0, 0, 1) * (.007 * np.cos(w * 5 + t * 5))[:, None] for w in e], 1)
        out += sheet('scarf', G, by=.011, tris=210, density=1.1, lining=.15, axis=lambda v: v * [0, 1, 0], mask=lambda v, y1=o[1] + .05 - l: np.stack([sat((v[:, 1] - y1) / .6), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1))
    return out

# ------------------------------------------------------------------------------------------------ head
def face(p):
    q = wax.turn(p, HEAD, **TURN) / BIG; s = mirrored(q); d, k = wax.skull(q, mouth=.010, gaunt=.95); d = smin(d, limb(q, (0, .014, .096), (.002, -.040, .130), .0095, .0130), .010); d = smin(d, ball(s, (.0305, -.007, .082), (.0205, .0125, .0205)), .003); d = smin(d, ball(s, (.0845, -.012, -.008), (.0085, .032, .020)), .008); return d * BIG, k * (np.abs(q[:, 1] + .070) < .035), q, s          # a drop on the end of a long nose
def stub(p): return smin(limb(p, (0, 2.12, 0), TOP, .046, .036), limb(p, (0, 2.16, 0), (0, 2.185, 0), .070, .050), .02)
@B.piece
def head():
    a = np.array([.5, 1.4, 2.4, 3.5, 4.6, 5.6]); st = np.stack([np.sin(a) * .036, np.full(6, 2.228), np.cos(a) * .036], 1).astype(np.float32); hat = lambda p: np.minimum(stub(p), hat_(p)[0]); q = wax.run_down(hat, st, length=.10, r0=.0115, r1=.007, seed=11, step=.006, hang=.05, lift=.3); W_ = wax.Beads(q[0], q[1], .009)
    def f(p): d, _, q_, _ = face(p); d = smin(d, limb(p, (0, 1.66, 0), (0, 1.80, .030), .052, .050), .025); d = smin(d, ball(q_ / 1, (.002, -.057, .133), (.0045, .008, .0045)) * BIG, .004); w = smin(stub(p), W_(p), .012); w = smax(w, -ball(p, TOP + V(0, .004, 0), (.024, .018, .024)), .005); return np.minimum(d, w)
    v, m = biggest(*sculpt(f, (-.18, 1.62, -.19), (.18, 2.27, .29), .0034), 3, 800); p = v.astype(np.float32); d, k, q, s = face(p); w = smooth(2.02, 2.05, p[:, 1]); return Piece(v, m, 'head', None, np.stack([w, sat(k), smooth(.022, .006, np.linalg.norm(q - V(.002, -.040, .142), axis=1)) + .7 * smooth(.02, 0, np.abs(s[:, 0] - .088)) * smooth(.05, .02, np.abs(s[:, 1])), 0 * k], 1), 1500, 1.8)
def hat_(p):
    q = wax.turn(p, HAT, **HR); r = np.hypot(q[:, 0] / .97, q[:, 2] / 1.05); a = np.arctan2(q[:, 0], q[:, 2]); y = q[:, 1]; brim = smax(np.abs(y + .012 + .11 * np.maximum(r - .13, 0) - .030 * np.cos(a * 2) * smooth(.12, .22, r) + .010 * np.sin(a * 5 + 1) * smooth(.15, .22, r)) - .0065, r - .228 - .006 * np.sin(a * 3), .004)
    R_ = lerp(.126, .108, sat(y / .19)) + .006 * np.sin(y * 34 + 2 * np.sin(a)) + .004 * np.sin(a * 4 + y * 12); crown = smax(np.abs(r - R_) - .008, np.abs(y - .085) - .100, .006); lid = smax(np.abs(y - .178 + .10 * np.maximum(.10 - r, 0)) - .008, r - .112, .006); d = smin(np.minimum(crown, lid), brim, .010); return d, q, r
def drift_(q, r): g = fbm(q, 15, 5, 3) - .5; a = np.arctan2(q[:, 0], q[:, 2]); ring = np.hypot((r - .172 - .02 * g) * .45, (q[:, 1] - .010 + .11 * np.maximum(r - .13, 0) - .030 * np.cos(a * 2) * smooth(.12, .22, r)) * 1.1) - .026 * smooth(-.45, .15, np.sin(a * 1.0 + .8) + 1.6 * g); return np.minimum(ring, ball(q, (.010, .188, -.010), (.092, .020, .092))) - .014 * g
@B.piece
def hat():
    def f(p): d, q, r = hat_(p); d = smin(d, smax(np.abs(r - .130) - .005, np.abs(q[:, 1] - .024) - .017, .003), .002); return smax(np.minimum(d, drift_(q, r)), -(stub(p) - .003), .004) * .8
    v, m = biggest(*sculpt(f, HAT - V(.27, .10, .28), HAT + V(.27, .25, .28), .0042), 1, 1500); q = wax.turn(v.astype(np.float32), HAT, **HR); r = np.hypot(q[:, 0] / .97, q[:, 2] / 1.05); return Piece(v, m, 'hat', ['hat'], np.stack([smooth(.003, -.001, drift_(q, r)), (np.abs(q[:, 1] - .024) < .019) & (r > .128) & (r < .142), 0 * r, 0 * r], 1).astype(np.float32), 950, 1.3)
@B.piece
def wick(): v, f = sculpt(lambda p: limb(p, TOP - V(0, .02, 0), TOP + V(.005, .040, -.004), .0085, .0055), TOP - .05, TOP + .07, .003); return Piece(v, f, 'wick', ['head'], None, 40, 1)

# ------------------------------------------------------------------------------------------------ arms and legs
def grip(where, along, k): R = body.frame(along, V(0, 0, 1)); o = V(*where) - R @ (V(.002, -.092, -.026) * k); return lambda p: wax.fingers(((p - o.astype(np.float32)) @ R.astype(np.float32)) / k * V(1 if np.linalg.det(R) > 0 else -1, 1, 1), spread=.4, curl=(62, 74, 52), long=1.1, thin=1.15) * k
@B.piece
def arms():
    out = []
    for n in 'LR':
        S, E, H = J['arm' + n], J['fore' + n], J['hand' + n]; d = norm(H - E); L_ = float(np.linalg.norm(H - E)); e_ = .62 if n == 'R' else .74
        def f(p, S=S, E=E, H=H, d=d, L_=L_):
            t = (p - E) @ d; u = (p - S) @ norm(E - S); r = np.linalg.norm(p - E - t[:, None] * d, axis=1); g = smin(limb(p, S, E, .072, .058), limb(p, E, H - d * .04, .058, .050), .03) - .006 * crest(t * 40 + 2.5 * noise(p, 8, 3)) * smooth(.12, 0, np.abs(t)) - .004 * crest(u * 30 + 3 * noise(p, 7, 5)); g = smax(g, t - L_ * e_, .006); return smin(g, smax(np.abs(r - .060) - .010, np.abs(t - L_ * e_ + .035) - .038, .005), .003) * .9
        v, m = biggest(*sculpt(f, np.minimum(np.minimum(S, E), H) - .11, np.maximum(np.maximum(S, E), H) + .11, .0052)); out.append(Piece(v, m, 'sleeve' + n, None, None, 420, .9))
        if n == 'R': g = grip(RF, UP, 1.24); hand = lambda p, H=H, E=E, d=d: smin(g(p), limb(p, E + d * L_ * .5, H, .036, .029), .014)
        else: R = body.frame(V(.25, 0, 1), V(0, -1, .22)).astype(np.float32); side = 1 if np.linalg.det(R) > 0 else -1; hand = lambda p, H=H, E=E, d=d, R=R, side=side: smin(wax.fingers(((p - H) @ R) / 1.24 * V(-side, 1, 1), spread=1.1, curl=(16, 26, 20), long=1.15, thin=1.1) * 1.24, limb(p, E + d * L_ * .5, H, .036, .028), .014)
        v, m = biggest(*sculpt(hand, H - .24, H + .24, .0034)); out.append(Piece(v, m, 'hand' + n, None, None, 620, 1.4))
    return out
@B.piece
def legs():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        A, K_, F = J['leg' + n], J['shin' + n], J['foot' + n]; f = lambda p, A=A, K_=K_, F=F: smax(smin(limb(p, A - UP * .1, K_, .076, .060), limb(p, K_, F, .062, .056), .04) - .006 * crest(p[:, 1] * 30 + 3 * noise(p, 7, 2)), F[1] + .07 - p[:, 1], .008); v, m = biggest(*sculpt(f, (F[0] - .12, .1, -.13), (F[0] + .12, 1.05, .15), .0065)); out.append(Piece(v, m, 'trouser' + n, None, None, 230, .7))
        g = lambda p, F=F, s=s: smax(np.minimum(smin(limb(p, F + V(0, .12, .008), F + V(0, .02, 0), .058, .050), ball(p, F + V(s * .008, -.030, .075), (.046, .042, .118)), .03) - .003 * np.sin(p[:, 1] * 110), box(p, F + V(s * .006, -.080, .050), (.040, .014, .106), .013)), .002 - p[:, 1], .003); v, m = biggest(*sculpt(g, F + V(-.10, -.12, -.10), F + V(.10, .18, .22), .005)); out.append(Piece(v, m, 'boot' + n, None, None, 240, .9))
    return out

# ------------------------------------------------------------------------------------------------ what he carries
@B.piece
def straps():
    way = [(-.55, 1.60), (-.35, 1.48), (.05, 1.34), (.65, 1.20), (1.35, 1.10)]; back = [(-2.55, 1.60), (-2.80, 1.48), (-3.20, 1.34), (-3.80, 1.20), (-4.60, 1.10)]; out = []
    for w in (way, back): w = np.array(w); t = np.linspace(0, len(w) - 1, 70); a, y = (np.interp(t, np.arange(len(w)), w[:, k]) for k in (0, 1)); q = ndi.gaussian_filter1d(onto(a, y, .010), 3, axis=0, mode='nearest'); D = norm(np.gradient(q, axis=0)); e = norm(np.cross(D, norm((q - V(0, 0, Z)) * [1, 0, 1]))); out += sheet('strap', np.stack([q + e * x * .018 for x in np.linspace(-1, 1, 6)], 1), by=.008, tris=110, density=.9, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, Z])
    c = V(.205, 1.015, -.045)
    def f(p): q = wax.turn(p, c, 0, -8, -5); d = box(q, (0, 0, 0), (.036, .088, .100), .022) - .004 * (fbm(p, 20, 4) - .5); lid = box(q, (.008, .038, 0), (.042, .058, .106), .020); return np.minimum(np.minimum(d, lid), box(q, (.050, -.016, 0), (.006, .016, .014), .003)) * .9
    v, m = sculpt(f, c - .17, c + .17, .0045); out.append(Piece(v, m, 'satchel', ['hips'], None, 300, 1.0)); return out
@B.piece
def pole():
    e = RF + UP * UPP; F = V(0, 0, 1)
    def f(p):
        t = p[:, 1] - RF[1]; w = body.path(p, [RF - UP * DOWN, RF - UP * .5, RF - UP * .1, RF + UP * .3, RF + UP * (UPP - .2)], [.0165, .0205, .0205, .0195, .0150], .02) - .0020 * ridge(p, (30, 5, 30), 4, 2); return np.minimum(w, limb(p, RF - UP * (DOWN + .02), RF - UP * (DOWN - .07), .0215, .0225)) * .9
    v, m = biggest(*sculpt(f, RF - V(.05, DOWN + .06, .05), RF + V(.05, UPP - .1, .05), .0052)); out = [Piece(v, m, 'pole', ['weapon'], None, 250, .7)]
    def g(p): c = body.path(p, [e - UP * .10, e + UP * .03 - F * .02, e + UP * .10 - F * .07, e + UP * .07 - F * .14, e - UP * .01 - F * .14], [.0125, .0120, .0110, .0100, .0070], .012); s = np.minimum(limb(p, e - UP * .26, e - UP * .15, .024, .025), limb(p, e - UP * .16, e - UP * .02, .016, .012)); arm = body.path(p, [e - UP * .12, e - UP * .10 + F * .06, e - UP * .045 + F * .10], [.0115, .0115, .0115], .01); q = p - e - F * .10; r = np.hypot(q[:, 0], q[:, 2]); cup = smax(np.abs(r - lerp(.024, .042, sat((q[:, 1] + .06) / .05))) - .005, np.abs(q[:, 1] + .036) - .026, .003); return np.min([c, s, arm, cup, ball(q, (0, -.058, 0), (.026, .008, .026))], 0) * .9
    v, m = biggest(*sculpt(g, e - V(.08, .32, .20), e + V(.08, .15, .18), .0040), 1, 500); out.append(Piece(v, m, 'fitting', ['weapon'], None, 420, 1.0))
    h = e + F * .10; k = lambda p: np.hypot(np.hypot(p[:, 0] - h[0], p[:, 2] - h[2]), 0) - np.interp(p[:, 1] - h[1], [-.02, .0, .025, .06, .105, .150], [.012, .028, .037, .028, .013, .001]); v, m = sculpt(lambda p: smax(k(p), np.abs(p[:, 1] - h[1] - .065) - .085, .004) * .8, h - V(.06, .03, .06), h + V(.06, .17, .06), .004); out.append(Piece(v, m, 'fire', ['weapon'], None, 90, .7)); return out

B.W.update(coat=coat_w, cape=cape_w, head=lambda v: (lambda t: B.two({'chest': (1 - t) * .4, 'neck': (1 - t) * .6, 'head': t}))(smooth(1.72, 1.80, v[:, 1])), strap=lambda v: B.two({'chest': smooth(1.27, 1.46, v[:, 1]), 'hips': 1 - smooth(1.27, 1.46, v[:, 1])}), scarf=lambda v: B.two({'scarf': 1 + 0 * v[:, 0]}))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n), 'trouser' + n: B.leg(n), 'boot' + n: B.leg(n)})

# ------------------------------------------------------------------------------------------------ paint
HOLLY = tone(0, (.0032, .0062, .0044), .38, (.0135, .0265, .0185), .68, (.038, .066, .047), 1, (.105, .145, .11))
BRASS = tone(0, (.020, .012, .004), .45, (.140, .088, .030), .75, (.36, .245, .10), 1, (.62, .47, .24)); HIDE = tone(0, (.008, .005, .003), .45, (.050, .030, .017), .75, (.125, .080, .046), 1, (.26, .185, .12)); FELT = tone(0, (.004, .004, .0045), .45, (.018, .017, .018), .75, (.050, .047, .047), 1, (.13, .125, .125))
def paint(M, tags):
    s = Palette(M, tags); on = s.on
    def metal(i, tn, r=.32): x = .5 + (fbm(s.P[i], 30, 3) - .5) * .6 + s.form(i, .5, .1, .5); s.col[i] = tn(x); s.metal[i] = .85; s.rough[i] = r + (fbm(s.P[i], 50, 4) - .5) * .25
    for t in ('coat', 'cape', 'sleeveL', 'sleeveR'): s.wool(on(t), HOLLY, weave=.8, light=.06 if t == 'cape' else 0, dust=.0)
    i = on('coat'); p = s.P[i]; f = p[:, 2] > 0
    for y in np.linspace(1.44, 1.10, 5): d = np.hypot(p[:, 0] - .035, p[:, 1] - y); b = f * smooth(.0165, .0140, d); s.col[i] = lerp(s.col[i], V(.27, .18, .065), b[:, None]); s.metal[i] = np.maximum(s.metal[i], b * .8); s.rough[i] = lerp(s.rough[i], .32, b); s.h[i] += b * .004
    s.h[i] -= f * np.exp(-((p[:, 0] - .055) / .003) ** 2) * smooth(1.55, 1.48, p[:, 1]) * .005; patch = smooth(.075, .070, np.maximum(np.abs(p[:, 0] + .14), np.abs(p[:, 1] - .70))) * f; s.col[i] = lerp(s.col[i], s.col[i] * V(2.6, 1.5, 1.3) + V(.01, .004, .002), patch[:, None]); s.rime(i, .34, .62, much=.95)
    wl = tone(0, (.030, .022, .015), .4, (.115, .088, .058), .7, (.235, .190, .135), 1, (.42, .37, .29))
    for t in ('muffler', 'scarf'): s.wool(on(t), wl, z0=.01, weave=.8)
    i = on('scarf'); k = s.K[i, 0]; b = smooth(.35, .55, np.sin(k * 44)); s.col[i] = lerp(s.col[i], V(.155, .028, .020), (b * .85)[:, None]); s.rime(i, 1.00, 1.16, much=.4); i = on('muffler'); b = smooth(.45, .65, np.sin(turn_to(s.P[i], .01) * 7 + s.P[i][:, 1] * 30)); s.col[i] = lerp(s.col[i], V(.155, .028, .020), (b * .8)[:, None])
    s.wool(on('trouserL', 'trouserR'), tone(0, (.006, .005, .005), .5, (.035, .030, .028), 1, (.13, .115, .105)), weave=.8); s.leather(on('bootL', 'bootR'), tone(0, (.004, .0032, .0028), .5, (.024, .018, .014), 1, (.11, .09, .07)), .45); s.rime(on('bootL', 'bootR', 'trouserL', 'trouserR'), .08, .34, much=.9)
    i = on('head'); p = s.P[i]; w, dark, red = s.K[i, 0], s.K[i, 1], s.K[i, 2]; s.waxen(i, pale=.05); s.col[i] = lerp(s.col[i], s.col[i] * V(1.10, .48, .40), (sat(red) * .8 * (1 - w))[:, None]); s.col[i] = lerp(s.col[i], V(.014, .010, .010), (dark * .9 * (1 - w))[:, None]); q = wax.turn(p, HEAD, **TURN) / BIG; e = np.exp(-((q[:, 1] + .012) / .0016) ** 2) * smooth(.022, .018, np.abs(np.abs(q[:, 0]) - .0305)) * (q[:, 2] > .07); s.col[i] = lerp(s.col[i], V(.02, .012, .010), (e * .9)[:, None]); s.h[i] -= e * .002; s.burnt(i, TOP, .010, .046); s.sheen(i, TOP + V(0, .004, 0), .036)
    for n in 'LR': i = on('hand' + n); s.waxen(i, pale=.04); d = np.linalg.norm(s.P[i] - J['hand' + n], axis=1); s.col[i] = lerp(s.col[i], s.col[i] * V(1.0, .62, .54), (smooth(.10, .20, d) * .6)[:, None])
    i = on('wick'); s.col[i] = V(.012, .009, .008); s.glow[i] = smooth(2.255, 2.27, s.P[i][:, 1])
    i = on('hat'); K = s.K[i]; p = s.P[i]; x = .5 + (fbm(p, 9, 3, 3) - .5) * .7 + s.form(i, .5, .25, .4); s.col[i] = FELT(x); s.rough[i] = .8; s.h[i] = (fbm(p, 80, 3, 2) - .5) * .002; s.col[i] = lerp(s.col[i], V(.085, .016, .012), K[:, 1:2] * .9); sn = K[:, 0]; s.col[i] = lerp(s.col[i], lerp(V(.36, .41, .50), V(.62, .66, .72), sat(.5 + s.mid[i] * .5 + (fbm(p, 55, 5, 2) - .5) * .5)[:, None]), sn[:, None]); s.rough[i] = lerp(s.rough[i], .86, sn); s.thin[i] = np.maximum(s.thin[i], sn * .34)
    s.leather(on('strap', 'satchel'), HIDE, .5); i = on('pole'); p = s.P[i]; s.col[i] = tone(0, (.022, .015, .010), .5, (.120, .082, .052), 1, (.33, .25, .17))(.5 + (fbm(p, (40, 5, 40), 3, 3) - .5) * .8 + s.form(i, .5, .1, .4)); s.rough[i] = .5; h = p[:, 1] < RF[1] - DOWN + .07; metal(np.where(i)[0][h], tone(0, (.01, .01, .01), .5, (.05, .05, .05), 1, (.2, .2, .2)))
    metal(on('fitting'), BRASS); i = on('fitting'); c = s.P[i][:, 2] < RF[2] - .012; metal(np.where(i)[0][c], tone(0, (.01, .01, .01), .5, (.05, .05, .05), 1, (.2, .2, .2)))
    i = on('fire'); y = (s.P[i][:, 1] - RF[1] - UPP) / .15; s.col[i] = lerp(V(1.0, .80, .42), V(1.0, .34, .06), smooth(.2, .9, y)[:, None]); s.glow[i] = 1; s.rough[i] = .9
    s.snow(on('cape'), .72, 3, y=(1.58, 1.64)); s.snow(on('sleeveL', 'sleeveR'), .5, 13, y=(1.60, 1.66)); s.snow(on('muffler'), .45, 8); s.snow(on('satchel'), .75, 11); s.snow(on('bootL', 'bootR'), .30, 5); return s.done()

PART = dict(muffler=1, scarf=1, cape=2, satchel=3, strap=3)
def loose(t, v): y = v[:, 1]; return dict(coat=.75 * smooth(1.0, .3, y), cape=.35 * smooth(1.68, 1.52, y), scarf=.6 * smooth(1.6, 1.1, y)).get(t, 0 * y)
CLIPS = [('idle', 0), ('idle', 0, 120), ('idle', 0, 200), ('walk', .2), ('walk', .6), ('run', .2), ('hit', .12), ('attack', .5), ('attack', .9), ('attack2', .6), ('snuffout', .6), ('sit', .8), ('death', 1.2)]
G_ = dict(coat=(.07, .14, .10), cape=(.10, .19, .14), muffler=(.42, .34, .24), scarf=(.42, .34, .24), head=(.6, .52, .42), hat=(.14, .13, .13), handL=(.6, .52, .42), handR=(.6, .52, .42), satchel=(.2, .12, .07), strap=(.2, .12, .07), pole=(.25, .17, .1), fitting=(.6, .45, .2), fire=(1, .6, .2))
if __name__ == '__main__': B.main(paint, CLIPS, 2.35, part=PART, loose=loose, some=('muffler', 'scarf', 'cape', 'satchel', 'strap'), grey=G_)
