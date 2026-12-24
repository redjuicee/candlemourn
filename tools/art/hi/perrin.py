"""Perrin Lowe, who took the letters round for twenty years of Thursdays: a long coat, a cape against the wet, a cap with an hour's snow on it, and a face that smiled at dogs.

    python3 tools/art/hi/perrin.py sculpt [piece,...] | grey | bake | paint | film | all        (snowkin.py)

His right hand has a stick, his left is free for the bag. A letter, five letters in a fan and a pencil lie beside him as he is modelled: the clips fetch them."""
from snowkin import *
B = Kin('perrin'); J = B.J; Z = -.015; HEAD = (0, 1.797, .062); BIG = 1.34; TOP = V(0, 2.040, -.005); RF = J['weapon']; D0 = norm(V(-.06, -1, .16)); CANE = .98; TURN = dict(pitch=5, roll=-2)
M_ = wax.turn(np.eye(3, dtype=np.float32), (0, 0, 0), **TURN)          # rows: where the axes go
def at(x, y, z): return V(*HEAD) + (V(x, y, z) * BIG) @ M_.T

# ------------------------------------------------------------------------------------------------ cloth
CO = [(1.600, 0, .005, .108, .100), (1.535, 0, -.010, .215, .135), (1.40, 0, -.004, .222, .170), (1.28, 0, -.008, .208, .168), (1.16, 0, -.012, .192, .163), (1.04, 0, -.014, .206, .182), (.90, 0, -.018, .236, .218), (.70, 0, -.024, .272, .266), (.48, 0, -.032, .300, .306), (.27, 0, -.04, .322, .338)]
CA = [(1.622, 0, .004, .106, .100), (1.612, 0, -.002, .190, .130), (1.585, 0, -.008, .275, .158), (1.53, 0, -.012, .328, .184), (1.44, 0, -.014, .362, .212), (1.31, 0, -.016, .398, .236)]
def coat_folds(a, t):
    low = smooth(.42, .95, t); back = np.maximum(-np.cos(a), 0); return crest(a * 5 + 1.2 * np.sin(a * 2 + .6)) * lerp(.002, .030, low) + .007 * np.sin(a * 3 + t * 5) * t + crest(t * 15 + 1.8 * np.sin(a * 2)) * .006 * smooth(.30, .42, t) * smooth(.60, .48, t) + .010 * back * crest(a * 11) * low
def cape_folds(a, t): return crest(a * 4.5 + .8 * np.sin(a * 3) + .5) * lerp(.001, .022, smooth(.45, 1, t)) + .008 * np.sin(a * 11 + 2) * smooth(.4, 1, t) + .004 * np.sin(t * 9 + a * 5)
def onto(prof, folds, a, y, out=0.0):
    pr = np.array(prof); a, y = np.asarray(a, float), np.asarray(y, float); t = np.interp(-y, -pr[:, 0], np.linspace(0, 1, len(pr))); g = lambda k: np.interp(t, np.linspace(0, 1, len(pr)), pr[:, k]); f = folds(a, t) + out; return np.stack([np.sin(a) * (g(3) + f), y, g(2) + np.cos(a) * (g(4) + f)], -1)
def body_w(v): y = v[:, 1]; c = smooth(1.17, 1.36, y); s = smooth(1.02, 1.16, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
SK = B.skirts((.90, 1.06), cz=-.02, more=('hem1', 'hem2', .42, .72))
def coat_w(v): (a, b), (c, d) = body_w(v), SK(v); u = v[:, 1] > 1.055; return np.where(u[:, None], a, c), np.where(u[:, None], b, d)
def cape_w(v): k = smooth(1.62, 1.50, v[:, 1]); l, r = smooth(.14, .29, v[:, 0]) * .8 * k, smooth(.14, .29, -v[:, 0]) * .8 * k; return B.two({'chest': 1 - l - r, 'armL': l, 'armR': r})
def gap(v): return np.where(v[:, 2] > Z, .006 + .16 * np.maximum(.86 - v[:, 1], 0) ** 1.2 - np.abs(v[:, 0] - .012), -1)
@B.piece
def coat():
    hem = lambda v: (v[:, 1] < .295 + .018 * np.sin(turn_to(v, Z) * 5) + .035 * (ridge(v, 11, 6, 2) - .6)) | (gap(v) > 0) & (v[:, 1] < .90) | ((np.abs(v[:, 0] + .01) < .004 + .10 * np.maximum(.62 - v[:, 1], 0)) & (v[:, 2] < Z) & (v[:, 1] < .66))
    return robe('coat', CO, n=260, m=120, folds=coat_folds, gone=hem, tris=2500, by=.014, density=.95, lining=.2)
@B.piece
def cape():
    open_ = lambda v: (v[:, 1] < 1.335 + .022 * np.sin(turn_to(v, Z) * 4 + 1) + .02 * (fbm(v, 12, 4) - .5)) | ((v[:, 2] > 0) & (np.abs(v[:, 0]) < .012 + .22 * np.maximum(1.565 - v[:, 1], 0)))
    return robe('cape', CA, n=240, m=80, folds=cape_folds, gone=open_, tris=1750, by=.012, density=1.15, lining=.2)
@B.piece
def collar():
    """Up, against the wind."""
    a = np.linspace(.42, 2 * np.pi - .42, 90); t = np.linspace(0, 1, 16)[:, None]; r = lerp(.112, .132, t) + .004 * np.sin(a * 7); y = 1.590 + t * (.085 + .018 * np.cos(a * 1)) ; return sheet('collar', np.stack([np.sin(a) * r, y + 0 * r, .012 + np.cos(a) * r * .98], -1), by=.010, tris=420, density=.9, lining=.35, axis=lambda v: v * [0, 1, 0] + [0, 0, .01])
@B.piece
def muffler():
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] - .022); r = np.hypot(p[:, 0] / 1.0, (p[:, 2] - .022) / .98); y = 1.625 + .022 * np.cos(a) - .012 * np.sin(a * 2); u, v = r - .098, p[:, 1] - y; b = np.arctan2(v, u) + a * 1.6; d = np.hypot(u, v * .80) - .034 - .007 * np.cos(b * 4) - .003 * np.sin(a * 60 + b * 2); k = ball(p, (.062, 1.592, .118), (.040, .036, .034)) - .004 * np.sin(p[:, 0] * 120); return smin(d, k, .012) * .85
    v, m = biggest(*sculpt(f, (-.17, 1.53, -.14), (.17, 1.70, .19), .0036)); return Piece(v, m, 'muffler', ['neck', 'chest'], None, 850, 1.1)
@B.piece
def scarf():
    out = []
    for i, (x0, l) in enumerate(((.030, .42), (.092, .31))):
        t, e = np.linspace(0, 1, 56), np.linspace(-1, 1, 20); y = 1.590 - l * t; q = np.stack([x0 + .022 * t + .010 * np.sin(t * 5 + i), y, 0 * t], 1); front = np.where(y > 1.335, onto(CA, cape_folds, np.arctan2(q[:, 0], .2), y)[:, 2], onto(CO, coat_folds, np.arctan2(q[:, 0], .18), y)[:, 2]); q[:, 2] = np.maximum.accumulate(ndi.gaussian_filter1d(np.maximum(front, .140), 4, mode='nearest')) + .022 + .012 * i
        G = np.stack([q + V(1, 0, -.25) * (w * .040) + V(0, 0, 1) * (.006 * np.cos(w * 5 + t * 4 + i))[:, None] for w in e], 1); out += sheet('scarf', G, by=.011, tris=330, density=1.1, lining=.15, axis=lambda v: v * [0, 1, 0], mask=lambda v, y1=1.590 - l: np.stack([sat((v[:, 1] - y1) / .40), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1))
        rs = np.random.default_rng(i); b = wax.Beads(*strands([[(*(q[-1] + V(w * .038, .006, -w * .009)), .0062), (*(q[-1] + V(w * .040 + rs.normal(0, .003), -.030, .004)), .0050), (*(q[-1] + V(w * .042 + rs.normal(0, .006), -.058, .002)), .0062)] for w in np.linspace(-1, 1, 9)], .004), .003); v, m = sculpt(b, b.p.min(0) - .02, b.p.max(0) + .02, .0034); out.append(Piece(v, m, 'tassel', ['scarf'], None, 100, .5))
    return out

# ------------------------------------------------------------------------------------------------ head
def face(p):
    q = wax.turn(p, HEAD, **TURN) / BIG; s = mirrored(q); d, _ = wax.skull(q, mouth=.002, gaunt=.35); lid = ball(s, (.0305, -.004, .083), (.0215, .0165, .0215)); d = smin(d, lid, .005); d = smin(d, limb(s, (.016, -.023, .090), (.046, -.021, .076), .0055, .0060), .010)     # lids, and what hangs under them
    d = smin(d, limb(q, (0, .014, .096), (0, -.024, .124), .0105, .0170), .012); d = smin(d, ball(s, (.0125, -.031, .112), (.0095, .0080, .0110)), .006); d = smin(d, ball(s, (.043, -.036, .064), (.028, .024, .027)), .016); d = smin(d, ball(s, (.045, -.072, .030), (.028, .034, .040)), .024)
    d = smin(d, ball(q, (0, -.100, .078), (.029, .022, .024)), .014); d = smin(d, limb(s, (0, -.072, .100), (.016, -.071, .094), .0070, .0050), .006); d = smin(d, ball(s, (.0845, -.012, -.008), (.0085, .030, .019)), .008); d = smax(d, -ball(s, (.093, -.010, -.004), (.006, .018, .010)), .004)
    for k in range(3): d = smax(d, -limb(s, (.054, -.002 - k * .006, .078), (.068, .008 - k * .016, .058), .0016, .0010), .0025)         # what smiling at dogs has done
    d = smax(d, -limb(s, (.020, -.034, .102), (.036, -.062, .080), .0030, .0022), .006); d = smax(d, -limb(s, (.012, .044, .094), (.044, .042, .076), .0018, .0012), .004); return d * BIG, q, s
def stub(p): return smin(limb(p, (0, 1.93, .0), TOP, .058, .037), limb(p, (0, 1.96, 0), (0, 1.985, 0), .075, .058), .02)
@B.piece
def head():
    a = np.array([.3, .8, 1.9, 2.5, 3.9, 4.3, 5.6]); st = np.stack([np.sin(a) * .036, np.full(7, 2.032), -.005 + np.cos(a) * .036], 1).astype(np.float32); q = wax.run_down(stub, st, length=.085, r0=.0105, r1=.0055, seed=9, step=.005, hang=.012, lift=.25); W_ = wax.Beads(q[0], q[1], .008)
    def f(p): d, _, _ = face(p); d = smin(d, limb(p, (0, 1.55, 0), (0, 1.70, .030), .066, .062), .03); w = smin(stub(p), W_(p), .012); w = smax(w, -ball(p, TOP + V(0, .004, 0), (.025, .018, .025)), .005); w = smax(w, p[:, 1] - TOP[1] - .005 * np.sin(p[:, 0] * 90), .005); return smin(d, w, .008)
    v, m = biggest(*sculpt(f, (-.18, 1.52, -.16), (.18, 2.08, .27), .0030)); p = v.astype(np.float32); d, q, s = face(p); eye = np.exp(-((s[:, 1] + .0085 - 3.0 * (s[:, 0] - .031) ** 2 * 3) / .0014) ** 2) * smooth(.024, .019, np.abs(s[:, 0] - .0305)) * (s[:, 2] > .07); lip = np.exp(-((q[:, 1] + .0655) / .0018) ** 2) * smooth(.028, .020, s[:, 0]) * (s[:, 2] > .07)
    red = smooth(.030, .008, np.linalg.norm(s - V(.045, -.032, .084), axis=1)) + smooth(.024, .008, np.linalg.norm(q - V(0, -.027, .132), axis=1)) + .7 * smooth(.02, .0, np.abs(s[:, 0] - .088)) * smooth(.05, .02, np.abs(s[:, 1]))
    return Piece(v, m, 'head', None, np.stack([smooth(.004, -.002, stub(p)), sat(eye + lip), sat(red), 0 * eye], 1), 2700, 2.0)
@B.piece
def hair():
    """Moustache, brows, and what comes out from under the cap."""
    rs = np.random.default_rng(3); L = []
    for s in (-1, 1):
        for i in range(10): u = i / 9; a = (s * (.003 + .010 * u), -.043 - .010 * u, .1185 - .004 * u); b = (s * (.024 + .012 * u), -.050 - .016 * (1 - u), .108 - .010 * u); c = (s * (.040 + .012 * u + rs.normal(0, .002)), -.066 - .022 * (1 - u) + rs.normal(0, .003), .088 - .010 * u); L.append([(*at(*a), .0070), (*at(*b), .0085), (*at(*c), .0040)])
        for i in range(8): u = i / 7; a = (s * (.010 + .036 * u), .020 + .004 * np.sin(u * 3), .104 - .024 * u); L.append([(*at(*a), .0068), (*at(a[0] + s * .012, a[1] + .007 + rs.normal(0, .002), a[2] + .004), .0036)])
        for i in range(9): u = i / 8; z = .040 - .070 * u; L.append([(*at(s * .078, .035, z), .010), (*at(s * .083, .008, z - .002), .009), (*at(s * (.080 + rs.normal(0, .002)), -.012 - .034 * (u < .35), z + .004), .0045)])
    for a in np.linspace(1.75, 2 * np.pi - 1.75, 24): x, z = np.sin(a), np.cos(a); L.append([(*at(x * .078, .035, z * .098 - .012), .012), (*at(x * .080, .004, z * .101 - .011), .011), (*at(x * .073, -.030 + rs.normal(0, .007), z * .094 - .006), .0045)])
    b = wax.Beads(*strands(L, .004), .0032); v, m = sculpt(b, b.p.min(0) - .02, b.p.max(0) + .02, .0032); return Piece(v, m, 'hair', ['head'], None, 1350, 1.1)
@B.piece
def wick(): v, f = sculpt(lambda p: limb(p, TOP - V(0, .02, 0), TOP + V(.005, .040, -.004), .0085, .0055), TOP - .05, TOP + .07, .003); return Piece(v, f, 'wick', ['head'], None, 40, 1)
@B.piece
def cap():
    """Flat, a peak, a band with the red gone out of it, a badge, and an hour of snow."""
    c = J['cap']; R = dict(pitch=5, roll=3)
    def f(p):
        q = wax.turn(p, c, **R); r = np.hypot(q[:, 0] / .98, q[:, 2] / 1.04); a = np.arctan2(q[:, 0], q[:, 2]); band = smax(np.abs(r - .136) - .0095, np.abs(q[:, 1] + .014) - .034, .006); crown = ball(q, (0, .036, -.006), (.182, .034, .186)) - .0018 * np.sin(a * 9 + r * 40) * smooth(.06, .14, r); crown = smax(crown, -(ball(q, (0, .012, 0), (.128, .036, .134))), .004); d = smin(band, crown, .012)
        d = smin(d, np.hypot(r - .139, q[:, 1] - .016) - .0058, .003); z = q[:, 2]; y = -.036 - .20 * np.maximum(z - .11, 0) - 2.6 * q[:, 0] ** 2 * smooth(.08, .2, z); peak = smax(np.abs(q[:, 1] - y) - .0055, ball(q * [1, 0, 1], (0, 0, .075), (.132, 1, .148)), .005); peak = smax(peak, .128 - r, .004); d = smin(d, peak, .004)
        d = np.minimum(d, ball(q, (0, -.006, .152), (.021, .024, .007))); d = np.minimum(d, np.hypot(np.hypot(r - .147, q[:, 1] + .036 + .1 * (z - .11)), np.maximum(.06 - z, 0)) - .0050); sn = snow_on(q); d = np.minimum(d, sn); return smax(d, -(stub(p) - .003), .004) * .8
    def snow_on(q): g = fbm(q, 14, 5, 3) - .5; return np.minimum(ball(q, (-.012, .060, -.022), (.150, .025, .146)), ball(q, (.085, .062, .055), (.058, .017, .050))) - .018 * g
    v, m = biggest(*sculpt(f, c - V(.22, .12, .22), c + V(.22, .11, .26), .0036), 1, 1500); q = wax.turn(v.astype(np.float32), c, **R); r = np.hypot(q[:, 0] / .98, q[:, 2] / 1.04)
    return Piece(v, m, 'cap', ['cap'], np.stack([smooth(.003, -.001, snow_on(q)), smooth(.016, .010, q[:, 1]) * smooth(-.034, -.030, q[:, 1]) * (r > .138), ((q[:, 2] > .1) & ((q[:, 1] < -.030) | (r > .152)) & (q[:, 1] < .0)).astype(float), smooth(.003, 0, ball(q, (0, -.006, .152), (.022, .025, .008)))], 1), 1450, 1.4)

# ------------------------------------------------------------------------------------------------ arms and legs
def grip(where, along, k): R = body.frame(along, V(0, -.2, .97)); o = V(*where) - R @ (V(.002, -.092, -.026) * k); return lambda p: wax.fingers(((p - o.astype(np.float32)) @ R.astype(np.float32)) / k * V(1 if np.linalg.det(R) > 0 else -1, 1, 1), spread=.4, curl=(60, 72, 50), long=1.05, thin=1.3) * k
@B.piece
def arms():
    out = []
    for n in 'LR':
        S, E, H = J['arm' + n], J['fore' + n], J['hand' + n]; d = norm(H - E); L_ = float(np.linalg.norm(H - E))
        def f(p, S=S, E=E, H=H, d=d, L_=L_):
            t = (p - E) @ d; u = (p - S) @ norm(E - S); w = p - E - t[:, None] * d; r = np.linalg.norm(w, axis=1); g = smin(limb(p, S, E, .086, .070), limb(p, E, H - d * .06, .070, .064), .03) - .007 * crest(t * 38 + 2.5 * noise(p, 8, 3)) * smooth(.12, .0, np.abs(t)) - .004 * crest(u * 30 + 3 * noise(p, 7, 5)) - .004 * (fbm(p, 15, 5) - .5); g = smax(g, t - L_ * .74, .006); cuff = smax(np.abs(r - .070) - .011, np.abs(t - L_ * .60) - .055, .006); return smin(g, cuff, .003) * .9
        v, m = biggest(*sculpt(f, np.minimum(np.minimum(S, E), H) - .12, np.maximum(np.maximum(S, E), H) + .12, .0046)); w = np.linalg.norm(v - (E + V(0, .01, -.055)), axis=1); out.append(Piece(v, m, 'sleeve' + n, None, np.stack([smooth(.062, .056, w), smooth(.545, .575, (v - E) @ d / L_), 0 * w, 0 * w], 1), 780, 1.0))
        if n == 'R': g = grip(RF, D0, 1.30); hand = lambda p, H=H, E=E, d=d: smin(g(p), limb(p, E + d * L_ * .55, H, .040, .032), .016)
        else: R = body.frame(V(1, .1, .3), d + V(-.15, -.10, .2)).astype(np.float32); side = 1 if np.linalg.det(R) > 0 else -1; hand = lambda p, H=H, E=E, d=d, R=R, side=side: smin(wax.fingers(((p - H) @ R) / 1.30 * V(-side, 1, 1), spread=.8, curl=(22, 30, 22), thin=1.3) * 1.30, limb(p, E + d * L_ * .55, H, .040, .032), .016)
        v, m = biggest(*sculpt(hand, H - .24, H + .24, .0032)); out.append(Piece(v, m, 'hand' + n, None, None, 950, 1.5))
    return out
@B.piece
def legs():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        A, K_, F = J['leg' + n], J['shin' + n], J['foot' + n]
        f = lambda p, A=A, K_=K_, F=F: smax(smin(limb(p, A - UP * .1, K_, .092, .072), limb(p, K_, F, .074, .074), .04) - .006 * crest(p[:, 1] * 34 + 3 * noise(p, 7, 2)) - .005 * (fbm(p, 14, 3) - .5), F[1] + .10 - p[:, 1], .008); v, m = biggest(*sculpt(f, (F[0] - .13, .1, -.15), (F[0] + .13, .98, .17), .006)); out.append(Piece(v, m, 'trouser' + n, None, None, 340, .7))
        def g(p, F=F, s=s): d = smin(limb(p, F + V(0, .17, .012), F + V(0, .02, .0), .076, .060), ball(p, F + V(s * .010, -.030, .078), (.054, .046, .118)), .035); d = d - .003 * np.sin(p[:, 1] * 110 + 3 * noise(p, 12)) * smooth(.08, .13, p[:, 1]); d = np.minimum(d, smax(np.abs(np.hypot(p[:, 0] - F[0], p[:, 2] - F[2] - .012) - .078) - .009, np.abs(p[:, 1] - F[1] - .165) - .022, .005)); return smax(np.minimum(d, box(p, F + V(s * .008, -.082, .052), (.050, .015, .116), .013)), .002 - p[:, 1], .003)
        v, m = biggest(*sculpt(g, F + V(-.12, -.12, -.12), F + V(.12, .22, .24), .0046)); out.append(Piece(v, m, 'boot' + n, None, None, 470, 1.0))
    return out

# ------------------------------------------------------------------------------------------------ what he carries
@B.piece
def strap():
    """Under the cape, or it would saw through the cloth at every step."""
    out = []
    for way in ([(-.62, 1.585), (-.60, 1.50), (-.30, 1.40), (.10, 1.29), (.62, 1.18), (1.25, 1.095)], [(-2.45, 1.585), (-2.50, 1.50), (-2.80, 1.40), (-3.25, 1.29), (-3.80, 1.18), (-4.50, 1.095)]):
        t = np.linspace(0, len(way) - 1, 90); w = np.array(way); a, y = (np.interp(t, np.arange(len(w)), w[:, k]) for k in (0, 1)); q = onto(CO, coat_folds, a, y, .010); far = lambda q: np.hypot(q[:, 0], q[:, 2] - Z); q = ndi.gaussian_filter1d(q, 2.5, axis=0, mode='nearest'); D = norm(np.gradient(q, axis=0)); o = norm((q - V(0, 0, Z)) * [1, 0, 1]); e = norm(np.cross(D, o)); q = q + o * .014; G = np.stack([q + e * x * .024 for x in np.linspace(-1, 1, 7)], 1); out += sheet('strap', G, by=.008, tris=260, density=.9, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, Z])
    a = np.arange(120) / 120 * 2 * np.pi; G = np.stack([onto(CO, coat_folds, a, np.full(120, 1.085 + h), .012) for h in np.linspace(.022, -.022, 6)]); out += sheet('belt', G, True, by=.008, tris=330, density=.7, lining=.1, axis=lambda v: v * [0, 1, 0] + [0, 0, Z]); z = float(onto(CO, coat_folds, [0], [1.085], .03)[0, 2]); v, m = sculpt(lambda p: smax(box(p, (0, 1.085, z), (.034, .031, .006), .004), -box(p, (0, 1.085, z), (.022, .019, .02), .002), .002), (-.05, 1.03, z - .03), (.05, 1.14, z + .03), .003); out.append(Piece(v, m, 'brass', ['hips'], None, 90, .7)); return out
@B.piece
def buttons():
    P = []
    for x in (-.075, .075):
        for y in np.linspace(1.315, .93, 5): q = onto(CO, coat_folds, [np.arctan2(x, .17)], [y], .010)[0]; P.append((*q, .0170))
    b = np.array(P); f = lambda p: np.min([ball(p, c[:3], (c[3], c[3], .010)) for c in b], 0); v, m = sculpt(f, b[:, :3].min(0) - .04, b[:, :3].max(0) + .04, .0034); return Piece(v, m, 'button', None, None, 280, 1.0)
@B.piece
def bag():
    """Canvas and leather, his badge on the flap, and rather fewer letters than it was made for."""
    o = J['bag'] + V(.055, 0, -.02); c = o + V(.028, -.165, 0); out = []
    def f(p): q = p - c; q = q - V(1, 0, 0) * (.018 * np.sin(q[:, 1] * 14))[:, None]; h = .125; d = box(q, (0, 0, 0), (.052, h, .165), .034) - .018 * smooth(.05, -.12, q[:, 1]) * smooth(.17, .05, np.abs(q[:, 2])) - .006 * crest(q[:, 1] * 20 + 6 * noise(p, 6, 3)) * smooth(.02, -.05, q[:, 1]) - .004 * (fbm(p, 20, 4) - .5); d = smax(d, -box(q, (0, h, 0), (.036, .03, .146), .012), .006); return np.minimum(d, np.hypot(np.hypot(q[:, 0] - .046, q[:, 1] + .1) , np.maximum(np.abs(q[:, 2]) - .15, 0)) - .008) * .85
    v, m = biggest(*sculpt(f, c - V(.12, .19, .21), c + V(.13, .16, .21), .0052)); out.append(Piece(v, m, 'bag', ['bag'], None, 620, .9))
    t, e = np.linspace(0, 1, 40), np.linspace(-1, 1, 36); K = np.array([(-.040, -.030), (-.010, .006), (.050, .000), (.092, -.045), (.108, -.110), (.112, -.175), (.110, -.205)]); C = np.stack([ndi.map_coordinates(K[:, j], [t * 6], order=2, mode='nearest') for j in (0, 1)], 1); G = np.stack([np.stack([C[:, 0] + .006 * np.sin(x * 4 + t * 5) * t, C[:, 1] - .012 * np.cos(x * 1.5) * t ** 3, 0 * t + x * .178], 1) + o - V(.028, .02, 0) for x in e], 1)
    out += sheet('flap', G, by=.009, tris=420, density=1.3, lining=.2, axis=lambda v: v * [0, 0, 1] + V(*c) * [1, 1, 0]); q = o + V(.090, -.135, 0); v, m = sculpt(lambda p: np.minimum(smax(limb(p, q, q + V(.001, 0, 0), .036, .036), np.abs(p[:, 0] - q[0]) - .006, .003), limb(p, q, q + V(.007, 0, 0), .016, .014)), q - .05, q + .05, .0032); out.append(Piece(v, m, 'badge', ['bag'], None, 120, 1.2))
    for i, (z, h, r) in enumerate(((-.09, .010, 7), (-.02, .030, -6), (.06, .004, 12))): out.append(paper('mail', o + V(.022 + .010 * i, h - .02, z), (.0035, .052, .062), rot(r, 0, 5), 'bag', i))
    return out
def rot(x, y, z): return wax.turn(np.eye(3, dtype=np.float32), (0, 0, 0), x, y, z).T
def paper(tag, c, h, R, bone, seed):
    """An envelope is six faces and no more."""
    g = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * h; F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; v, f = [], []
    for q in F: k = len(v); v += [g[i] for i in q]; f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    v = np.array(v); f = np.array(f); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); bad = (n * v[f].mean(1)).sum(1) < 0; f[bad] = f[bad][:, ::-1]; thin = int(np.argmin(h)); u = [k for k in range(3) if k != thin]; w = V(*c) + v @ np.asarray(R, float).T; mk = np.stack([v[:, u[0]] / h[u[0]] * .5 + .5, v[:, u[1]] / h[u[1]] * .5 + .5, v[:, thin] > 0, np.full(len(v), (seed + 1) / 8)], 1)
    p = Piece(w, f, tag, [bone], mk, 12, 1.2); p.low = (w, f); return p
@B.piece
def post():
    L_, F_, P_ = J['letter'], J['fan'], J['pencil']; out = [paper('mail', L_, (.115, .078, .0035), np.eye(3), 'letter', 6)]
    for i in range(5): R = rot(0, 0, (i - 2) * 19); out.append(paper('mail', F_ + R @ V(0, .105, 0) + V(0, 0, .008 * i), (.062, .098, .0032), R, 'fan', i))
    v, m = sculpt(lambda p: limb(p, L_ - V(0, .004, .003), L_ - V(0, .004, .008), .018, .016), L_ - .04, L_ + .03, .003); out.append(Piece(v, m, 'seal', ['letter'], None, 60, 1)); v, m = sculpt(lambda p: smin(limb(p, P_ - UP * .085, P_ - UP * .06, .002, .0078), limb(p, P_ - UP * .06, P_ + UP * .07, .0078, .0078), .001), P_ - V(.02, .10, .02), P_ + V(.02, .09, .02), .0024); out.append(Piece(v, m, 'pencil', ['pencil'], None, 40, .8)); return out
@B.piece
def lantern():
    """A hook, a tin roof, four bars and a stub."""
    o = J['lantern'] + V(-.030, 0, .015); up = lambda p: o[1] - p[:, 1]
    def f(p):
        q = p - o; t = -q[:, 1]; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); ring = np.hypot(np.hypot(q[:, 0], q[:, 1] + .030) - .036, q[:, 2]) - .0072; roof = smax(np.abs(r - lerp(.014, .076, sat((t - .060) / .055))) - .006, np.maximum(.056 - t, t - .118), .004); knob = ball(q, (0, -.062, 0), (.020, .014, .020)); rim = np.hypot(r - .074, t - .118) - .0060; base = smax(r - lerp(.062, .076, smooth(.245, .262, t)), np.abs(t - .268) - .022, .005); d = np.min([ring, roof, knob, rim, base], 0)
        for i in range(4): b = i * np.pi / 2 + .5; c = V(np.sin(b), 0, np.cos(b)); d = np.minimum(d, limb(q, c * .066 - UP * .112, c * .067 - UP * .252, .0068, .0068))
        return np.minimum(d, np.hypot(r - .066, t - .182) - .0048) * .9
    v, m = sculpt(f, o - V(.10, .31, .10), o + V(.10, .03, .10), .0036); g = lambda p: smax(np.hypot(p[:, 0] - o[0], p[:, 2] - o[2]) - .050 - .007 * np.sin(sat((up(p) - .115) / .135) * np.pi), np.abs(up(p) - .182) - .068, .006); w, n = sculpt(g, o - V(.08, .27, .08), o + V(.08, 0, .08), .0045); return [Piece(v, m, 'lantern', ['lantern'], None, 900, .9), Piece(w, n, 'glass', ['lantern'], None, 220, 1.0)]
@B.piece
def stick():
    top = RF - D0 * .085; pts = [RF - D0 * .055 + V(0, .012, .092), RF - D0 * .088 + V(0, .018, .048), top, RF, RF + D0 * .5, RF + D0 * (CANE - .04)]
    def f(p): t = (p - RF) @ D0; d = body.path(p, pts, [.017, .021, .021, .0195, .0175, .0150], .02) - .0022 * ridge(p, (30, 7, 30), 4, 2); d = d - .005 * smooth(.02, .0, np.abs(t - .27)) - .004 * smooth(.02, 0, np.abs(t - .58)); return np.minimum(d, limb(p, RF + D0 * (CANE - .075), RF + D0 * CANE, .0185, .0170)) * .9
    q = np.array(pts); v, m = biggest(*sculpt(f, q.min(0) - .05, q.max(0) + V(.05, .05, .09), .0040)); return Piece(v, m, 'stick', ['weapon'], None, 420, .8)

def head_w(v): t = smooth(1.60, 1.68, v[:, 1]); j = smooth(1.722, 1.700, v[:, 1]) * smooth(.085, .115, v[:, 2]) * t; return B.two({'neck': 1 - t, 'head': t - j, 'jaw': j})
def hand_w(n): f = B.arm(n); return f
B.W.update(coat=coat_w, cape=cape_w, collar=lambda v: B.two({'neck': smooth(1.59, 1.66, v[:, 1]) * .6, 'chest': 1 - smooth(1.59, 1.66, v[:, 1]) * .6}), head=head_w, strap=lambda v: B.two({'chest': smooth(1.20, 1.40, v[:, 1]), 'hips': 1 - smooth(1.20, 1.40, v[:, 1])}), belt=lambda v: B.two({'hips': 1 + 0 * v[:, 0]}), button=coat_w, scarf=lambda v: B.two({'scarf': 1 + 0 * v[:, 0]}))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n), 'trouser' + n: B.leg(n), 'boot' + n: B.leg(n)})

# ------------------------------------------------------------------------------------------------ paint
NIGHT = tone(0, (.0018, .0034, .0105), .38, (.0070, .0150, .049), .68, (.020, .040, .112), 1, (.062, .098, .205))
BRASS = tone(0, (.020, .012, .004), .45, (.140, .088, .030), .75, (.36, .245, .10), 1, (.62, .47, .24))
HIDE = tone(0, (.008, .005, .003), .45, (.050, .030, .017), .75, (.125, .080, .046), 1, (.26, .185, .12))
def paint(M, tags):
    s = Palette(M, tags); on = s.on
    def metal(i, tn, r=.32): x = .5 + (fbm(s.P[i], 30, 3) - .5) * .6 + s.form(i, .5, .1, .5); s.col[i] = tn(x); s.metal[i] = .85; s.rough[i] = r + (fbm(s.P[i], 50, 4) - .5) * .25
    for t in ('coat', 'cape', 'collar', 'sleeveL', 'sleeveR'): s.wool(on(t), NIGHT, weave=.75, light=.05 if t in ('cape', 'collar') else 0)
    i = on('coat'); p = s.P[i]; f = p[:, 2] > 0; pl = f * np.exp(-((p[:, 0] - .100) / .0030) ** 2) * smooth(1.40, 1.34, p[:, 1]); s.h[i] -= pl * .006; s.col[i] *= (1 - .55 * pl)[:, None]; gash = f * smooth(.012, .004, np.abs(np.abs(p[:, 0]) - .165)) * 0; s.rime(i, .30, .52, much=.95); s.rime(on('cape'), 1.33, 1.41, much=.3)
    i = on('cape'); p = s.P[i]; a = turn_to(p, Z); e = np.exp(-((p[:, 1] - (1.362 + .022 * np.sin(a * 4 + 1))) / .0035) ** 2); s.h[i] -= e * .004; s.col[i] = lerp(s.col[i], V(.12, .028, .022), (e * .55 * smooth(.3, .5, fbm(p, 20, 3)))[:, None])       # piping, once red
    for n in 'LR': i = on('sleeve' + n); s.col[i] = lerp(s.col[i], HIDE(.5 + s.form(i))[:, :], (s.K[i, 0] * .9)[:, None]); s.col[i] *= (1 + .35 * s.K[i, 1])[:, None]
    wl = tone(0, (.030, .024, .018), .4, (.110, .090, .066), .7, (.225, .190, .145), 1, (.40, .36, .29)); s.wool(on('muffler'), wl, z0=.02, weave=.9); s.wool(on('scarf'), wl, z0=.0, weave=.8); s.wool(on('tassel'), wl, weave=.4); i = on('scarf'); k = s.K[i, 0]; band = smooth(.008, .004, np.abs(k - .10)) + smooth(.030, .024, np.abs(k - .19)); s.col[i] = lerp(s.col[i], V(.022, .058, .046), (sat(band) * .85)[:, None])
    i = on('muffler'); p = s.P[i]; b = smooth(.55, .8, np.sin(turn_to(p, .02) * 9 + p[:, 1] * 40)); s.col[i] = lerp(s.col[i], V(.022, .058, .046), (b * .75)[:, None])
    s.wool(on('trouserL', 'trouserR'), tone(0, (.005, .005, .006), .5, (.032, .030, .034), 1, (.12, .115, .12)), weave=.8); s.leather(on('bootL', 'bootR'), tone(0, (.004, .0032, .0028), .5, (.028, .019, .013), 1, (.13, .095, .065)), .45); s.rime(on('bootL', 'bootR'), .06, .24, much=.9); s.rime(on('trouserL', 'trouserR'), .22, .40, much=.7)
    i = on('head'); p = s.P[i]; w, dark, red = s.K[i, 0], s.K[i, 1], s.K[i, 2]; s.waxen(i, pale=.06); s.col[i] = lerp(s.col[i], s.col[i] * V(1.10, .56, .46), (red * .72 * (1 - w))[:, None]); s.col[i] = lerp(s.col[i], V(.030, .016, .013), (dark * .9)[:, None]); s.h[i] -= dark * .002; s.col[i] *= (1 - .6 * smooth(1.66, 1.60, p[:, 1]))[:, None]; s.burnt(i, TOP, .010, .044); s.sheen(i, TOP + V(0, .004, 0), .036)
    for n in 'LR': i = on('hand' + n); s.waxen(i, pale=.05); d = np.linalg.norm(s.P[i] - J['hand' + n], axis=1); s.col[i] = lerp(s.col[i], s.col[i] * V(1.05, .66, .56), (smooth(.10, .20, d) * .6)[:, None])
    i = on('hair'); p = s.P[i]; x = .5 + (fbm(p, (60, 14, 60), 3, 3) - .5) * .8 + s.form(i, .5, .1, .5); s.col[i] = tone(0, (.05, .048, .046), .45, (.19, .185, .175), .75, (.36, .35, .33), 1, (.58, .57, .55))(x); s.rough[i] = .7; s.h[i] = (fbm(p, (90, 20, 90), 5, 2) - .5) * .004
    i = on('wick'); s.col[i] = V(.012, .009, .008); s.glow[i] = smooth(2.06, 2.075, s.P[i][:, 1])
    i = on('cap'); K = s.K[i]; p = s.P[i]; s.wool(i, NIGHT, weave=.3, light=.03); s.col[i] = lerp(s.col[i], tone(0, (.03, .006, .005), .5, (.125, .026, .020), 1, (.28, .10, .08))(.5 + (fbm(p, 24, 3) - .5) + s.form(i)), K[:, 1:2]); pk = K[:, 2] * (1 - K[:, 3]); s.col[i] = lerp(s.col[i], np.tile(V(.010, .009, .010), (len(p), 1)), pk[:, None]); s.rough[i] = lerp(s.rough[i], .22, pk); s.h[i] *= 1 - pk
    b = K[:, 3] > .5; j = np.where(i)[0][b]; metal(j, BRASS); sn = K[:, 0]; s.col[i] = lerp(s.col[i], lerp(V(.36, .41, .50), V(.62, .66, .72), sat(.5 + s.mid[i] * .5 + (fbm(p, 55, 5, 2) - .5) * .5)[:, None]), sn[:, None]); s.rough[i] = lerp(s.rough[i], .86, sn); s.h[i] = lerp(s.h[i], (fbm(p, 60, 9, 3) - .5) * .004, sn); s.thin[i] = np.maximum(s.thin[i], sn * .34); s.metal[i] *= 1 - sn
    s.leather(on('strap', 'belt'), HIDE, .5); i = on('strap'); s.leather(on('flap'), HIDE, .48); i = on('flap'); p = s.P[i]; d = J['bag'] + V(.055, 0, -.02); e = np.exp(-((np.abs(p[:, 2] - d[2]) - .162) / .0022) ** 2); s.h[i] -= e * .004 * smooth(.35, .6, np.sin(p[:, 1] * 420) * .5 + .5)
    s.wool(on('bag'), tone(0, (.022, .017, .011), .4, (.085, .068, .044), .7, (.170, .140, .095), 1, (.30, .26, .19)), z0=float(J['bag'][2]), weave=.5); metal(on('badge', 'brass', 'button'), BRASS)
    i = on('mail'); K = s.K[i]; x, y, side, k = K.T; c = np.tile(V(.52, .455, .335), (len(x), 1)) * (.82 + .30 * fbm(s.P[i], 26, 3))[:, None] * (.90 + .10 * np.sin(k * 50))[:, None]; long = y > 2; g = (side > .5) & (np.abs(y - .5) < .26); ln = np.max([smooth(.030, .018, np.abs(y - .5 - q)) * (np.abs(x - .45) < l) * smooth(.25, .5, noise(np.stack([x * 34, y * 9 + k * 40, 0 * x], 1), 1.0, 3)) for q, l in ((.12, .26), (-.04, .32), (-.20, .18))], 0) * (side > .5); c = lerp(c, V(.03, .028, .05), (ln * .8)[:, None]); st = (side > .5) * (np.abs(x - .87) < .07) * (np.abs(y - .80) < .11); c = lerp(c, V(.30, .035, .028), (st * .9)[:, None]); flapl = (side <= .5) * smooth(.022, .010, np.abs(np.abs(x - .5) * .95 - np.abs(y - 1) * .95 + .0)) ; c = c * (1 - .5 * flapl)[:, None]; s.col[i] = c; s.rough[i] = .85; s.h[i] = 0
    i = on('seal'); s.col[i] = V(.26, .022, .018); s.rough[i] = .3; i = on('pencil'); s.col[i] = np.where((s.P[i][:, 1] > J['pencil'][1] - .058)[:, None], V(.24, .035, .025), V(.30, .22, .13)); s.rough[i] = .5
    metal(on('lantern'), tone(0, (.010, .010, .010), .5, (.055, .052, .048), .8, (.15, .14, .125), 1, (.30, .28, .25)), .42); i = on('glass'); y = (J['lantern'][1] - .182 - s.P[i][:, 1]) / .065; s.col[i] = lerp(V(1.0, .62, .22), V(.62, .26, .06), sat(np.abs(y + .1))[:, None]); s.rough[i] = .12; s.glow[i] = sat(1.05 - .65 * np.abs(y + .1))
    i = on('stick'); p = s.P[i]; t = (p - RF) @ D0; x = .5 + (fbm(p, (40, 6, 40), 3, 3) - .5) * .8 + s.form(i, .5, .1, .4); s.col[i] = tone(0, (.022, .015, .010), .5, (.115, .078, .050), 1, (.32, .24, .165))(x); s.rough[i] = .5; metal(np.where(i)[0][t > CANE - .078], tone(0, (.01, .01, .01), .5, (.05, .05, .05), 1, (.2, .2, .2)))
    s.snow(on('cape'), .60, 3, y=(1.45, 1.53)); s.snow(on('sleeveL', 'sleeveR'), .5, 13, y=(1.50, 1.56)); s.snow(on('collar'), .5, 6); s.snow(on('muffler'), .35, 8); s.snow(on('flap'), .75, 11, y=(1.02, 1.07)); s.snow(on('bootL', 'bootR'), .30, 5); return s.done()

def loose(t, v): y = v[:, 1]; return dict(coat=.7 * smooth(.95, .3, y), cape=.30 * smooth(1.48, 1.33, y), scarf=.4 * smooth(1.5, 1.2, y), tassel=.45 + 0 * y).get(t, 0 * y)
CLIPS = [('idle', 0), ('idle', 0, 120), ('idle', 0, 200), ('walk', .2), ('walk', .6), ('attack', .5), ('attack2', .7), ('reach', .5), ('kneel', 1.0), ('circle', 1.0), ('summon', .8), ('speak', .8), ('sit', 1.5), ('rise', .4), ('snuffout', .8), ('death', 1.2)]
G_ = dict(coat=(.05, .08, .17), cape=(.08, .12, .22), collar=(.08, .12, .22), muffler=(.4, .34, .26), scarf=(.4, .34, .26), head=(.6, .52, .42), hair=(.45, .44, .42), cap=(.08, .12, .24), handL=(.6, .52, .42), handR=(.6, .52, .42), bag=(.3, .24, .15), flap=(.2, .12, .07), strap=(.2, .12, .07), belt=(.2, .12, .07), glass=(1, .6, .2), stick=(.25, .17, .1), button=(.6, .45, .2), badge=(.6, .45, .2), mail=(.6, .55, .4))
if __name__ == '__main__': B.main(paint, CLIPS, 2.15, loose=loose, grey=G_)
