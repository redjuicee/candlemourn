"""A Neighbour: somebody small in a shawl that is large enough for two, with a candle burned down on the crown and snow on both shoulders.

    python3 tools/art/hi/neighbour.py sculpt [piece,...] | grey | bake | paint | film | all        (snowkin.py)

They go three abreast with their arms through each other's, so nothing sticks out at the elbows and everything that differs is on head, back and front:
a headscarf or a knitted cap, a bundle, an apron, icicles."""
from snowkin import *
B = Kin('neighbour'); J = B.J; Z = -.03; HEAD = (0, 1.318, .062); BIG = 1.22; TOP = V(0, 1.520, .004)

def neck_w(v): t = smooth(1.13, 1.23, v[:, 1]); return B.two({'chest': 1 - t, 'head': t})
def shawl_w(v): f = smooth(.08, .16, -v[:, 2]) * (1 - smooth(.93, 1.05, v[:, 1])); l, r = smooth(.17, .33, v[:, 0]) * .75, smooth(.17, .33, -v[:, 0]) * .75; o = 1 - l - r; return B.two({'fringe': f * o, 'chest': (1 - f) * o, 'armL': l, 'armR': r})

# ------------------------------------------------------------------------------------------------ cloth
@B.piece
def gown():
    rs = np.random.default_rng(3); ph = np.cumsum(rs.uniform(.6, 1.4, 13)); ph = ph / ph[-1] * 2 * np.pi; fold = lambda a: np.interp(a, np.r_[0, ph], np.arange(14)) * np.pi
    f = lambda a, t: crest(fold(a) + .5 * np.sin(t * 5 + a * 3)) * lerp(.004, .036, smooth(.10, .95, t)) + .012 * np.sin(a * 3 + t * 4) * t
    hem = lambda v: v[:, 1] < .040 + .050 * smooth(.40, .75, fbm(np.stack([np.sin(turn_to(v, Z)) * 2, np.cos(turn_to(v, Z)) * 2, 0 * v[:, 0]], 1), 2.6, 4, 3)) + .03 * (ridge(v, 9, 6, 2) - .6)
    return robe('gown', [(1.06, 0, -.02, .150, .118), (.95, 0, -.025, .172, .140), (.80, 0, Z, .195, .172), (.62, 0, Z, .232, .212), (.34, 0, Z, .272, .256), (.03, 0, Z, .306, .296)], folds=f, gone=hem, tris=1500, by=.013, density=.85, lining=.22)
SH = [(1.222, 0, .012, .098, .098), (1.205, 0, .002, .175, .128), (1.165, 0, -.008, .278, .166), (1.09, 0, -.014, .362, .198), (1.00, 0, -.018, .425, .218), (.92, 0, -.02, .452, .234), (.80, 0, -.026, .440, .248), (.68, 0, -.03, .400, .254)]
def shawl_folds(a, t):
    s = np.sin(a); back = np.maximum(-np.cos(a), 0); return crest(a * 6.5 + 1.5 * np.sin(a * 2 + 1) + t * 1.8 * np.sign(s)) * lerp(.004, .034, smooth(.14, .85, t)) + crest(t * 8 + 2.6 * np.abs(s) + 1.2 * np.sin(a * 3)) * .017 * back * smooth(.12, .35, t) + .010 * np.sin(a * 17 + 3 * np.sin(a * 4)) * smooth(.4, 1, t)
def edge(a): return .930 - .250 * np.maximum(-np.cos(a), 0) ** 1.8 - .040 * np.sin(a) ** 2 + .016 * np.sin(a * 9 + 1) + .012 * np.sin(a * 21)
@B.piece
def shawl(): return robe('shawl', SH, folds=shawl_folds, gone=lambda v: v[:, 1] < edge(turn_to(v, Z)), tris=1700, by=.016, density=1.15, lining=.2, mask=lambda v: np.stack([sat((v[:, 1] - edge(turn_to(v, Z))) / .12), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1))
def on_shawl(a, y, out=0.0):
    pr = np.array(SH); t = np.interp(-y, -pr[:, 0], np.linspace(0, 1, len(pr))); g = lambda k: np.interp(t, np.linspace(0, 1, len(pr)), pr[:, k]); f = shawl_folds(a, t) + out; return np.stack([np.sin(a) * (g(3) + f), y, g(2) + np.cos(a) * (g(4) + f)], -1)
@B.piece
def fringe():
    """Knotted by hand, every one its own length."""
    rs = np.random.default_rng(5); L = []
    for a in np.linspace(.30, 2 * np.pi - .30, 84): a += rs.normal(0, .02); y = float(edge(np.array([a]))[0]); q = on_shawl(np.array([a]), np.array([y + .008]))[0]; o = norm(q * [1, 0, 1]); n = rs.uniform(.055, .10); sw = rs.normal(0, .010, 2); L.append([(*(q + UP * .012), .0085), (*(q + V(sw[0] * .3, -.016, sw[1] * .3)), .0105), (*(q + o * .004 + V(sw[0], -n * .55, sw[1])), .0085), (*(q + o * .006 + V(sw[0] * 1.6, -n, sw[1] * 1.6)), .0095)])
    b = wax.Beads(*strands(L, .006), .004); P = b.p; v, f = sculpt(b, P.min(0) - .02, P.max(0) + .02, .0042); return Piece(v, f, 'fringe', None, None, 1050, .55)
@B.piece
def lap():
    """Its ends, crossed over the chest and tucked in."""
    out = []
    for k, s in enumerate((1, -1)):
        t, e = np.linspace(0, 1, 60), np.linspace(-1, 1, 26); K = np.array([(s * .150, 1.196, .078), (s * .128, 1.120, .176), (s * .030, 1.010, .226), (-s * .085, .915, .232), (-s * .150, .850, .200)]); C = np.stack([ndi.map_coordinates(K[:, j], [t * 4], order=2, mode='nearest') for j in range(3)], 1); D = norm(np.gradient(C, axis=0)); o = norm(C * [1, 0, 1] + [0, .03, 0]); w = norm(np.cross(D, o)) * s
        G = np.array([C + w * x * lerp(.082, .062, t)[:, None] + o * (.012 * k + .010 * crest(x * 5.2 + t * 2.2 + k)[:, None] * np.ones((1, 1)) - .018 * x * x) for x in e]); out += sheet('lap', G, by=.013, tris=300, density=1.05, lining=.12, axis=lambda v: v * [0, 1, 0] - [0, 0, .1])
    return out
@B.piece
def apron():
    t, a = np.linspace(0, 1, 70), np.linspace(-.92, .92, 60); T_, A = np.meshgrid(t, a, indexing='ij'); y = lerp(.90, .20, T_); r = np.interp(-y, [-.95, -.62, -.34, -.2], [.176, .232, .274, .288]) + .036 + .016 * crest(A * 4.6 + .6 * np.sin(T_ * 4)) * T_ + .006; G = np.stack([np.sin(A) * r, y, Z + np.cos(A) * r * .96], -1)
    return sheet('apron', G, gone=lambda v: v[:, 1] < .235 + .05 * (fbm(v, 9, 6, 3) - .5) + .05 * np.abs(v[:, 0]), by=.010, tris=420, density=.9, lining=.15, axis=lambda v: v * [0, 1, 0] + [0, 0, Z])

# ------------------------------------------------------------------------------------------------ head
def face(p): d, k = wax.skull(wax.turn(p, HEAD, pitch=-9, roll=4) / BIG, mouth=.020, gaunt=.8); return d * BIG, k
def skin_(p):
    q = wax.turn(p, HEAD, pitch=-9, roll=4) / BIG; d, k = face(p); s = mirrored(q); d = smin(d, limb(q, (0, .014, .096), (0, -.026, .122), .010, .015) * BIG, .010); d = smin(d, ball(s, (.044, -.036, .066), (.024, .021, .020)) * BIG, .016); return smin(d, limb(p, (0, 1.10, .005), (0, 1.24, .03), .062, .056), .03), k          # still somebody: a nose, cheeks that were red once
def stub(p): return smin(limb(p, (0, 1.40, .008), (0, 1.505, .004), .062, .044), limb(p, (0, 1.40, .01), (0, 1.43, .01), .092, .070), .025)
@B.piece
def head():
    solid = lambda p: smin(ball(p, V(*HEAD) + V(0, .028, -.024), (.128, .130, .136)), stub(p), .02); a = np.array([.35, 1.15, 2.1, 2.9, 3.6, 4.6, 5.5]); st = np.stack([np.sin(a) * .045, np.full(7, 1.500), np.cos(a) * .045], 1).astype(np.float32); q = wax.run_down(solid, st, length=.085, r0=.0135, r1=.008, seed=6, step=.006, hang=.03, lift=.25); W_ = wax.Beads(q[0], q[1] * lerp(1.1, .75, sat(q[2])), .010)
    def f(p): d, _ = skin_(p); w = smin(stub(p), W_(p), .014); w = smax(w, -ball(p, TOP + V(0, .004, 0), (.028, .020, .028)), .006); w = smax(w, p[:, 1] - TOP[1] - .006 * np.sin(p[:, 0] * 80) - .10 * p[:, 0], .006); return smin(d, w, .008)
    v, m = biggest(*sculpt(f, (-.17, 1.08, -.17), (.17, 1.56, .25), .0032)); q = v.astype(np.float32); d, k = skin_(q); p = Piece(v, m, 'head', None, np.stack([smooth(.004, -.002, np.minimum(stub(q), W_(q)) - np.minimum(d, .02) * .2), k, 0 * k, 0 * k], 1), 1500, 1.7); return p
@B.piece
def wick(): v, f = sculpt(lambda p: limb(p, TOP - V(0, .02, 0), TOP + V(.006, .034, -.004), .0085, .0055), TOP - .05, TOP + .06, .003); return Piece(v, f, 'wick', ['head'], None, 40, 1)
def hole(p): return ball(p, V(*HEAD) + V(0, -.028, .125), (.092, .122, .125))
@B.piece
def scarf():
    """A headscarf, pulled forward and knotted so that it stays."""
    c = V(*HEAD) + V(0, .020, -.026)
    def f(p):
        q = p - c; a = np.arctan2(q[:, 0], q[:, 1] + .10); r = ball(p, c, (.148, .146, .156)); drape_ = .013 * crest(np.arctan2(np.abs(q[:, 0]), -(q[:, 1] + .18)) * 7 + q[:, 2] * 13) * smooth(.10, .0, q[:, 1]) + .007 * crest(q[:, 2] * 24 + 2 * np.abs(q[:, 0]) / .1) * smooth(-.02, .08, q[:, 1]) + .004 * np.sin(q[:, 2] * 46 + a * 5); d = r - drape_; low = limb(mirrored(p), c + V(.112, -.050, .035), c + V(.012, -.168, .075), .040, .030); d = smin(d, low, .03)
        d = smin(d, limb(p, c + V(0, -.05, -.10), c + V(.006, -.175, -.150), .078, .022), .03); d = smax(d, -hole(p), .010); d = smax(d, -(face(p)[0] - .012), .006); rim = np.hypot(hole(p) + .004, np.maximum(np.abs(r) - .004, 0)) - .0100; d = smin(d, np.where(p[:, 2] > .05, rim, 9), .006)
        d = smax(d, -(stub(p) - .001), .004); d = smin(d, ball(p, c + V(0, -.176, .088), (.034, .026, .028)), .008)
        for s, l in ((1, .115), (-1, .090)): d = smin(d, limb(p, c + V(s * .012, -.180, .092), c + V(s * .052, -.180 - l, .108), .013, .026) + .006 * np.sin(p[:, 0] * 160), .008)
        return d * .85
    v, m = biggest(*sculpt(f, c - V(.20, .33, .22), c + V(.20, .20, .19), .0036)); return Piece(v, m, 'scarf', None, None, 1000, 1.25)
@B.piece
def cap():
    """Knitted, with a brim turned up and flaps for the ears."""
    c = V(*HEAD) + V(0, .024, -.020)
    def f(p):
        q = p - c; a = np.arctan2(q[:, 0], q[:, 2]); up_ = q[:, 1] + .26 * q[:, 2] * 0; rib = .0045 * np.abs(np.sin(a * 15)); d = smax(ball(p, c, (.140, .152, .144)) - rib * smooth(.15, .05, q[:, 1]) - .004 * np.sin(q[:, 1] * 150), -(q[:, 1] - .012 + .10 * q[:, 2] * -1), .010); d = smax(d, -(ball(p, c, (.122, .134, .126))), .006)
        r = np.linalg.norm(q[:, [0, 2]] / V(.146, .150), axis=1) - 1; roll = np.hypot(r * .148, (q[:, 1] - .034 - .10 * q[:, 2]) * .62) - .0195 - .004 * np.abs(np.sin(a * 15)); d = smin(d, roll, .006); s = mirrored(p) - c; flap = smax(ball(s, (.128, -.050, .012), (.022, .092, .060)), s[:, 1] - .04, .01); d = smin(d, flap, .012); d = smin(d, limb(s, (.130, -.125, .018), (.118, -.225, .055), .010, .007), .006)
        d = smax(d, -(stub(p) - .001), .004); return smax(d, -(face(p)[0] - .006), .005) * .8
    v, m = biggest(*sculpt(f, c - V(.20, .27, .20), c + V(.20, .19, .20), .0036), 1, 2000); return Piece(v, m, 'cap', ['head'], None, 850, 1.2)

# ------------------------------------------------------------------------------------------------ arms and what is under the hem
@B.piece
def arms():
    out = []
    for s, n in ((1, 'L'), (-1, 'R')):
        E, H = J['fore' + n], J['hand' + n]; S = J['arm' + n]; d = norm(H - E); u = norm(np.cross(np.cross(d, UP), d)); side = np.cross(u, d) * s
        def sleeve(p, E=E, H=H, S=S, d=d): t = (p - E) @ d; return smax(smin(limb(p, S, E, .080, .074), limb(p, E, H - d * .02, .076, .060), .03) - .006 * np.sin(t * 62 + 2.4 * noise(p, 9, 3)) - .006 * (fbm(p, 14, 5) - .5), t - .205, .008)
        v, m = biggest(*sculpt(sleeve, np.minimum(np.minimum(S, E), H) - .12, np.maximum(np.maximum(S, E), H) + .12, .0052)); out.append(Piece(v, m, 'sleeve' + n, None, None, 330, .7))
        def mitt(p, H=H, d=d, u=u, side=side):
            q = p - H; t, y, x = q @ d, q @ u, q @ side; R = np.stack([x, y, t], 1); m_ = ball(R, (0, -.006, .066), (.052, .033, .082)); m_ = smin(m_, limb(R, (0, 0, -.02), (0, 0, .02), .042, .044), .02); m_ = smin(m_, limb(R, (-.030, .010, .012), (-.062, .022, .070), .020, .018), .010); a = np.arctan2(x, y); cuff = smax(np.abs(np.hypot(x, y) - .050) - .010 - .003 * np.abs(np.sin(a * 11)), np.abs(t + .035) - .032, .006); return np.minimum(m_ - .003 * (fbm(p, 60, 4, 2) - .5), cuff) * .85
        v, m = biggest(*sculpt(mitt, H - .12, H + .17, .0036)); out.append(Piece(v, m, 'mitt' + n, None, None, 360, 1.25))
    return out
@B.piece
def boots():
    out = []
    for n in 'LR':
        F, K_ = J['foot' + n], J['shin' + n]; s = 1 if n == 'L' else -1
        def f(p, F=F, K_=K_, s=s): d = smin(limb(p, F + V(0, .16, .01), F + V(0, .01, 0), .058, .055), ball(p, F + V(s * .012, -.030, .070), (.054, .044, .118)), .035); d = d - .004 * np.sin(p[:, 1] * 80 + 2 * noise(p, 12)); return smax(np.minimum(d, box(p, F + V(s * .010, -.070, .052), (.056, .012, .122), .010)), .002 - p[:, 1], .003)
        v, m = biggest(*sculpt(f, F + V(-.10, -.10, -.10), F + V(.10, .22, .22), .005)); out.append(Piece(v, m, 'boot' + n, None, None, 220, .7))
    return out

# ------------------------------------------------------------------------------------------------ what only some have
BU = V(-.015, 1.045, -.315)
@B.piece
def bundle():
    """What one takes over to a neighbour's: something in a cloth, tied by its corners, on a cord."""
    def f(p):
        q = p - BU; a = np.arctan2(q[:, 0], q[:, 1]); r = np.linalg.norm(q / V(1, .86, .82), axis=1); d = r - .148 - .010 * (fbm(p, 9, 3) - .5) - .0085 * crest(a * 5 + r * 8) * smooth(-.02, .12, q[:, 1]); k = BU + V(0, .135, .010); d = smin(d, ball(p, k, (.040, .030, .034)), .02)
        for s, z in ((1, .3), (-1, -.2), (.4, -1)): d = smin(d, limb(p, k, k + V(s * .080, .050, z * .05), .014, .024) + .005 * np.sin(p[:, 0] * 150), .010)
        return d * .85
    v, m = biggest(*sculpt(f, BU - .24, BU + .25, .0048)); return Piece(v, m, 'bundle', ['chest'], None, 520, .9)
@B.piece
def ice():
    rs = np.random.default_rng(8); L = []
    for a in np.r_[rs.uniform(1.4, 4.9, 24), rs.uniform(.5, 1.2, 6), rs.uniform(5.1, 5.8, 6)]: y = float(edge(np.array([a]))[0]) + .012; q = on_shawl(np.array([a]), np.array([y]), .010)[0]; l = rs.uniform(.05, .17); L.append([(*(q + UP * .015), .0075), (*q, .0085), (*(q - UP * l * .45), .0052), (*(q - UP * l), .0014)])
    b = wax.Beads(*strands(L, .005), .006); v, f = sculpt(b, b.p.min(0) - .03, b.p.max(0) + .03, .003); return Piece(v, f, 'ice', None, None, 460, .6)

B.W.update(gown=B.skirts(), shawl=shawl_w, fringe=shawl_w, ice=shawl_w, lap=lambda v: B.two({'chest': smooth(.84, .98, v[:, 1]), 'spine': 1 - smooth(.84, .98, v[:, 1])}), apron=B.skirts((.60, .80)), head=neck_w, scarf=lambda v: B.two({'chest': .6 * (1 - smooth(1.04, 1.16, v[:, 1])), 'head': .4 + .6 * smooth(1.04, 1.16, v[:, 1])}), sleeveL=B.arm('L'), sleeveR=B.arm('R'), mittL=B.arm('L'), mittR=B.arm('R'), bootL=B.leg('L'), bootR=B.leg('R'))

# ------------------------------------------------------------------------------------------------ paint
def paint(M, tags):
    s = Palette(M, tags); on = s.on
    s.wool(on('gown'), tone(0, (.0030, .0036, .0060), .4, (.011, .014, .025), .7, (.030, .037, .058), 1, (.075, .088, .12)), light=.02); s.rime(on('gown'), .03, .17, much=.6)
    sh = tone(0, (.012, .0105, .0095), .35, (.040, .035, .031), .65, (.092, .082, .072), 1, (.20, .185, .165))
    for t in ('shawl', 'lap'): s.wool(on(t), sh, weave=1.25, check=((.017, .017, .024), .085, .0095))
    i = on('shawl'); e = s.K[i, 0]; b = smooth(.10, .14, e) * smooth(.36, .32, e); s.col[i] = lerp(s.col[i], s.col[i] * V(.30, .30, .40), b[:, None]); s.wool(on('fringe'), tone(0, (.02, .017, .015), .5, (.085, .074, .062), 1, (.21, .19, .16)), weave=.5); s.rime(on('fringe'), .72, .92, much=.35)
    s.wool(on('scarf'), tone(0, (.0060, .0085, .0080), .4, (.022, .032, .030), .7, (.055, .074, .068), 1, (.13, .155, .14)), z0=.03, weave=.7); s.wool(on('cap'), tone(0, (.012, .008, .004), .4, (.050, .033, .014), .7, (.110, .076, .036), 1, (.22, .165, .09)), z0=.03, weave=.5)
    s.wool(on('apron'), tone(0, (.03, .028, .026), .4, (.095, .092, .088), .7, (.185, .18, .172), 1, (.30, .295, .285)), weave=.45); i = on('apron'); p = s.P[i]; s.col[i] = lerp(s.col[i], V(.035, .027, .022), (smooth(.52, .72, fbm(p, 9, 17, 4)) * .75)[:, None]); s.rime(i, .20, .40)
    s.wool(on('bundle'), tone(0, (.010, .009, .013), .4, (.040, .036, .050), .7, (.095, .088, .112), 1, (.20, .19, .22)), z0=float(BU[2]), weave=.6, check=((.16, .155, .15), .060, .008))
    s.wool(on('sleeveL', 'sleeveR'), tone(0, (.0030, .0036, .0060), .4, (.012, .015, .026), .7, (.032, .038, .060), 1, (.08, .09, .12))); s.wool(on('mittL', 'mittR'), tone(0, (.014, .008, .003), .4, (.062, .038, .013), .7, (.135, .086, .034), 1, (.27, .19, .09)), z0=.22, weave=.6); s.leather(on('bootL', 'bootR'), tone(0, (.004, .0035, .003), .5, (.022, .017, .014), 1, (.09, .075, .06))); s.rime(on('bootL', 'bootR'), .02, .10)
    i = on('head'); p = s.P[i]; w, k = s.K[i, 0], s.K[i, 1]; s.waxen(i, pale=.04); q = wax.turn(p, HEAD, pitch=-9, roll=4) / BIG; a = mirrored(q); flush = smooth(.030, .006, np.linalg.norm(a - V(.046, -.034, .080), axis=1)) + smooth(.022, .006, np.linalg.norm(q - V(0, -.026, .128), axis=1)); s.col[i] = lerp(s.col[i], s.col[i] * V(1.05, .52, .46), (flush * .75 * (1 - w))[:, None])
    s.col[i] = lerp(s.col[i], V(.010, .008, .009), sat(k * 1.1)[:, None]); s.col[i] = lerp(s.col[i], s.col[i] * .3, smooth(1.20, 1.12, p[:, 1])[:, None]); s.thin[i] *= 1 - k; s.burnt(i, TOP, .012, .050); s.sheen(i, TOP + V(0, .004, 0), .040)
    i = on('wick'); s.col[i] = V(.012, .009, .008); s.glow[i] = smooth(1.535, 1.55, s.P[i][:, 1])
    i = on('ice'); s.col[i] = lerp(V(.20, .27, .34), V(.50, .58, .66), sat(.5 + s.mid[i])[:, None]); s.rough[i] = .16; s.thin[i] = .8
    s.snow(on('shawl'), .56, 3, y=(1.03, 1.11)); s.snow(on('scarf', 'cap'), .55, 7, y=(1.33, 1.40)); s.snow(on('bundle'), .85, 9, y=(1.03, 1.12)); s.snow(on('bootL', 'bootR'), .6, 5)
    return s.done()

PART = dict(scarf=1, cap=2, bundle=3, apron=4, ice=5, lap=6)
def loose(t, v): y = v[:, 1]; return dict(gown=.75 * smooth(.85, .1, y), shawl=.35 * smooth(1.10, .75, y), fringe=.5 + 0 * y, ice=.3 + 0 * y, apron=.75 * smooth(.85, .2, y)).get(t, 0 * y)
CLIPS = [('idle', 0), ('idle', 0, 120), ('idle', 0, 200), ('walk', .2), ('walk', .6), ('run', .2), ('hit', .12), ('attack', .4), ('attack', .8), ('reach', .4), ('attack2', .6), ('stuck', .4), ('circle', .5), ('sit', .8), ('rise', .3), ('death', 1.2)]
G_ = dict(gown=(.05, .07, .13), shawl=(.32, .28, .24), lap=(.36, .32, .28), fringe=(.4, .36, .3), scarf=(.10, .16, .14), head=(.6, .55, .45), cap=(.35, .25, .1), mittL=(.4, .25, .08), mittR=(.4, .25, .08), bundle=(.25, .22, .3), apron=(.5, .5, .48), ice=(.6, .8, .9))
if __name__ == '__main__': B.main(paint, CLIPS, 1.62, part=PART, loose=loose, some=tuple(PART), grey=G_)
