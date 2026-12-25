"""Hester Quill, Who Holds the River: the miller, wet to the waist for eleven years.   python3 tools/art/hi/hester.py [sculpt extras bake paint poses]      then slim.py hester

Two metres seventy of a woman who has shut every gate there is: a miller's cap gone soft, sleeves rolled over arms that have done it, the flour on her apron long since paste, wool that weighs
as much as she does and drags its silt behind it. In both hands the key of the great sluice. At her belt hang the small keys of all the others, and a boy's cap."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
from riverfolk import *
from pour import Flow, coat
import elders
NAME = 'hester'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
RF, LF = V(-.36, 1.36, .42), V(.12, 1.44, .46); D0 = norm(LF - RF)
HC, PITCH, ROLL = V(0, 2.300, .080), 4, 4; FACE = elders.of('hester', (0, 2.312, .092), .190, 24, 3)
rs = np.random.default_rng(11)

# ------------------------------------------------------------------------------------------------ the bodice, the kerchief, the bib of the apron; sleeves
def trunk(p):
    d = ball(p, (0, 1.72, -.02), (.285, .28, .195)); d = smin(d, ball(p, (0, 1.48, -.01), (.238, .22, .178)), .08); s = sym(p); d = smin(d, ball(s, (.105, 1.735, .125), (.128, .125, .100)), .05); d = smin(d, limb(s, (0, 1.95, -.01), (.27, 1.93, -.01), .118, .118), .07); return smin(d, limb(p, (0, 1.98, 0), (0, 2.10, .03), .092, .080), .05)
def bib(p): a = ang(p); w = .74 + .10 * smooth(1.5, 1.85, p[:, 1]); return smooth(.0, -.02, np.maximum(np.abs(a) - w, np.maximum(p[:, 1] - 1.865 - .015 * np.cos(a * 4), 1.28 - p[:, 1])))
def kerchief(p):
    """Round her neck, a corner of it down her back, the ends knotted in front."""
    a = ang(p, -.01); e = np.where(np.abs(a) > 1.4, 1.90 - .36 * smooth(1.45, 3.0, np.abs(a)), 1.90 + .045 * np.abs(np.sin(a * 1.1)) - .055 * np.exp(-(a / .28) ** 2)) + .012 * np.sin(a * 11); return p[:, 1] - e
def bodice(p):
    y, a = p[:, 1], ang(p); d = trunk(p); q = np.stack([np.sin(a) * 1.4, y, np.cos(a) * 1.4], 1); pull = (ridge(np.stack([p[:, 0], y * 2.0 + np.abs(p[:, 0]) * 1.2, p[:, 2]], 1), 5.0, 13, 3) - .60) * .045; tuck = np.sin(a * 13 + 3 * noise(q, 3, 4)) * .010 * smooth(1.66, 1.42, y); b = bib(p); d = d - (pull + tuck) * (1 - .55 * b) - .012 * b
    seam = np.exp(-((np.abs(p[:, 0]) - .035) / .006) ** 2) * (p[:, 2] < -.02); d = d + .010 * seam - .012 * np.abs(np.sin(y * 46)) ** 8 * (np.abs(p[:, 0]) < .045) * (p[:, 2] < 0) * (y > 1.36)          # laced behind
    belt = np.exp(-((y - 1.395 - .012 * np.sin(a * 2)) / .034) ** 4); d = d - .017 * belt + .006 * belt * np.sin(a * 60 + y * 80) ** 2
    k = kerchief(p); w = smooth(-.004, .010, k); r = ridge(np.stack([np.sin(a), k * 2.6, np.cos(a)], 1), (2.2, 5.5, 2.2), 21, 3); d = d - w * (.014 + .042 * (r - .5) + .012 * np.exp(-(k / .012) ** 2)); knot = smin(ball(p, (0, 1.850, .185), (.045, .036, .036)), np.minimum(limb(p, (-.01, 1.83, .20), (-.075, 1.70, .245), .022, .030), limb(p, (.01, 1.83, .20), (.060, 1.67, .240), .022, .032)), .02); d = smin(d, knot + .008 * np.sin(p[:, 0] * 160 + y * 60), .012)
    d = smax(d, -np.maximum(np.hypot(p[:, 0], (p[:, 2] - .02) * .9) - .100, 2.03 - y), .012); d = smin(d, limb(p, (0, 1.9, 0), (0, 2.12, .035), .078, .070), .008); d = smax(d, -(sleeves(p) + .022), .008); return smax(d, 1.30 - y, .01)          # nothing of it comes through a sleeve
def sleeve(p, k):
    s = 1 if k == 'L' else -1; A, B = J['arm' + k], J['fore' + k]; M = lerp(A, B, .74); d = smin(ball(p, A + V(.015 * s, 0, 0), (.150, .150, .145)), limb(p, A, M, .138, .125), .05); u = sat(((p - A) @ (B - A)) / float((B - A) @ (B - A))); cr = ridge(np.stack([p[:, 0], p[:, 1] * 1.4, p[:, 2]], 1), 7.5, 4 + s, 3); d = d - .050 * (cr - .62) - .010 * np.sin(u * 26 + 5 * noise(p, 6, 4)) * smooth(.2, .6, u)
    ax = norm(B - A); w = p - A; h = w @ ax; r = np.linalg.norm(w - h[:, None] * ax, axis=1); L = float(np.linalg.norm(M - A)); d = smax(d, h - L, .01)
    for i, (o, R, t) in enumerate(((-.030, .124, .030), (.018, .128, .028), (.055, .118, .022))): d = smin(d, np.hypot(r - R + .012 - .010 * noise(p, 13, 5 + i), (h - L - o - .012 * np.sin(np.arctan2(w[:, 0], w[:, 2]) * 2 + i)) * .9) - t, .006)          # rolled three times over
    return d
def sleeves(p): return np.minimum(sleeve(p, 'L'), sleeve(p, 'R'))
def arms(p):
    out, nail = 9., 9.
    for k, c in (('L', LF), ('R', RF)):
        s = 1 if k == 'L' else -1; A, B, C = J['arm' + k], J['fore' + k], J['hand' + k]; M = lerp(A, B, .62); d = smin(limb(p, M, B, .094, .084), limb(p, B, lerp(B, C, .42), .086, .083), .03); d = smin(d, limb(p, lerp(B, C, .36), C, .080, .050), .03); ax = norm(C - B); sd = norm(np.cross(ax, V(0, 1, 0)))
        d = smin(d, limb(p, lerp(B, C, .08) + sd * .030 * s, lerp(B, C, .52) + sd * .026 * s, .060, .034), .02); d = smin(d, ball(p, B + V(.03 * s, -.02, -.055), .045), .03)          # the muscle that turns a key, the elbow
        for o in (-.016, .0, .017): d = smin(d, limb(p, lerp(B, C, .45) + V(0, .066, 0) + sd * o, C + V(0, .036, 0) + sd * o * .8, .010, .009), .010)
        f, n_ = fist(p, c, D0, C, 1.72, .042); d = smin(d, f, .02); out, nail = np.minimum(out, d), np.minimum(nail, n_)
    return out, nail

# ------------------------------------------------------------------------------------------------ head, hair, cap
def frame_(p): return wax.turn(p, HC, pitch=PITCH, roll=ROLL)
RH = .165
def hood_():
    f = Flow((-np.pi * RH, np.pi * RH), (1.90, 2.62), wrap=True, step=.0025); a = lambda u: np.abs(u / RH); f.above(lambda u: 2.480 - .150 * smooth(.45, 1.5, a(u)), .012, 16, 2)
    f.runs(np.array([.16, -1.02, 1.12, 1.7, -1.7, 2.4, -2.5]) * RH, [2.475, 2.40, 2.38, 2.36, 2.36, 2.35, 2.35], [.050, .24, .17, .26, .20, .25, .28], [.013, .018, .016, .019, .018, .020, .020], seed=29, root=1.5, high=.95); return f.done()
H_ = hood_()
def headF(p):
    q = frame_(p); b = FACE.field(p); n = limb(p, (0, 2.03, .012), (0, 2.24, .050), .080, .074); sm = sym(p); n = smin(n, limb(sm, (.030, 2.00, .075), (.082, 2.24, .020), .016, .020), .025); b = smin(b, n, .035)          # and the two cords of her neck
    sd, r = H_.at(np.arctan2(q[:, 0], q[:, 2] + .02) * RH, p[:, 1]); d = b - coat(sd, r, .015, .017, .5); d = smin(d, limb(p, (0, 2.44, .02), (0, 2.585, .02), .085, .056), .04); return crater(smin(d, DR(p), .008), p, (0, 2.652, .02), .050), sd
def hair():
    x = np.r_[np.linspace(-.150, .150, 13), np.linspace(-.12, .12, 8)]; q = np.stack([x, np.r_[np.full(13, 2.36), np.full(8, 2.30)] - .5 * np.abs(x) * .3, .05 - .185 * np.sqrt(np.maximum(1 - (x / .175) ** 2, 0))], 1); side = [(-.165, 2.34, .10), (.165, 2.34, .10), (-.17, 2.33, .05), (.17, 2.33, .06), (.150, 2.36, .14)]; q = np.r_[q, side]
    bod = lambda p: smin(headF(p)[0], np.minimum(bodice(p), sleeves(p)), .05); P, R, t = wax.run_down(bod, q, length=.80, r0=.027, r1=.017, seed=28, step=.012, hang=.34, lift=.45); keep = ~((P[:, 2] > .10) & (P[:, 1] < 1.75)); B = wax.Beads(P[keep], (R * (1.1 - .4 * sat(t / 2)))[keep], .009); v, m = biggest(*sculpt(lambda p: B(p) + .0042 * np.sin((p[:, 0] + p[:, 2]) * 330 + 8 * noise(p, 5, 3)), (-.42, .95, -.55), (.42, 2.50, .42), .0060), 9, 700); return Piece(v, m, 'hair', ['head', 'hair1', 'hair2'], None, 1900, .8)
C0 = V(0, 2.452, -.022)
def cap0(p):
    """A miller's cap: a band, and a great flat crown gone soft with wet; the candle has eaten its way up through it."""
    q = wax.turn(p, C0, pitch=-22, roll=6); a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; front = smooth(.15, .95, np.cos(a)); band = np.maximum(np.abs(r - .178 - .012 * y / .035) - .013, np.abs(y) - .040) + .003 * np.cos(y * 160)
    sag = -.105 * smooth(.12, .34, r) * (.35 + .65 * smooth(.2, -1, np.cos(a + 2.0))) - .03 * smooth(.15, .3, r) * noise(np.stack([np.sin(a), 0 * a, np.cos(a)], 1), 1.6, 5); pl = np.abs(np.sin(a * 13 + 2.2 * noise(np.stack([np.sin(a), 0 * a, np.cos(a)], 1), 2.2, 8))) ** .7 * smooth(.34, .20, r); R = (.335 + .022 * np.sin(a * 2 + 1) + .014 * np.sin(a * 5)) * (1 - .38 * front); h = .056 + .012 * np.sin(q[:, 0] * 17 + 1) * np.sin(q[:, 2] * 15); mid = .072 + sag
    pan = (np.sqrt((r / R) ** 2 + ((y - mid) / h) ** 2 + 1e-9) - 1) * h * .8 + .011 * (1 - pl) * smooth(.31, .23, r) * smooth(.07, .13, r) - .016 * (ridge(np.stack([q[:, 0], q[:, 1] * .3, q[:, 2]], 1), 5.5, 3, 3) - .6) * smooth(.34, .24, r); d = smin(pan, band, .012); d = smax(d, -np.maximum(r - .150, y - .055), .01); return smax(d, -(np.hypot(p[:, 0], p[:, 2] - .02) - .088 - .016 * (noise(p, 22, 8) - .5)), .006)

def _capwax():
    n = 10; a = np.arange(n) / n * 2 * np.pi + rs.uniform(-.12, .12, n); a = a[np.cos(a) < .55]; n = len(a); S = np.stack([np.sin(a) * .105, np.full(n, 2.56), .02 + np.cos(a) * .105], 1).astype(np.float32)
    for _ in range(40): S -= wax.grad(cap0, S) * np.clip(cap0(S), -.03, .03)[:, None] * .8
    P, R, t = wax.run_down(cap0, S, length=.15, r0=.017, r1=.010, seed=41, step=.007, hang=.03, lift=.15); return wax.Beads(P, R, .010)
CW = _capwax()
def capwax(p): return smin(CW(p), np.hypot(np.hypot(p[:, 0], p[:, 2] - .02) - .098 - .012 * (noise(p, 14, 3) - .5), (p[:, 1] - 2.535 + .02 * np.sin(np.arctan2(p[:, 0], p[:, 2]) + 2)) * .7) - .021, .022)
def cap(p): return smax(smin(cap0(p), capwax(p), .012), -(np.hypot(p[:, 0], p[:, 2] - .02) - .074), .006)
def drips(p):
    """Runs down the candle that stands out of it."""
    return DR(p)
def _drips():
    L = []
    for i in range(9): a = i * .698 + rs.uniform(-.2, .2); u = V(np.sin(a), 0, np.cos(a)); l = rs.uniform(.05, .13); L.append([(*(V(0, 2.640, .02) + u * .046), .013), (*(V(0, 2.625, .02) + u * .060), .015), (*(V(0, 2.62 - l, .02) + u * .070), .0105), (*(V(0, 2.61 - l, .02) + u * .072), .014)])
    from body import strands
    return wax.Beads(*strands(L), .005)
DR = _drips()

# ------------------------------------------------------------------------------------------------ skirt, apron, legs
PROF = [(1.45, -.02, .250, .190), (1.35, -.01, .275, .222), (1.22, .0, .325, .275), (.95, -.01, .390, .360), (.55, -.03, .490, .485), (.24, -.05, .590, .615), (.085, -.065, .655, .695), (.030, -.075, .700, .745), (.016, -.085, .745, .800)]
def hem(th, u): return .055 * (fbm(u, 2.6, 14, 3) - .35) + .05 * smooth(.55, .9, ridge(u, 3.0, 16, 2)) * (np.cos(th) > -.3)
def skirt():
    G = drape_(PROF, 700, 300, 11, hem, 1.0, 40); back = np.maximum(-np.cos(np.arctan2(G[..., 0], G[..., 2])), 0) ** 2; low = smooth(.20, .02, G[..., 1]); G[..., 2] -= .10 * back * low; v, f = net_of(G); v, f = thick(v, f, .024, .0085); return Piece(v, f, 'skirt', None, None, 4300, .85)
def w_skirt(v):
    y, z = v[:, 1], v[:, 2]; t = smooth(-.18, .20, z); u = 1 - smooth(1.08, 1.26, y); s = 1 - smooth(1.32, 1.48, y); lo = 1 - smooth(.30, .70, y); return two_({'skirtF': t * u * (1 - lo), 'skirtB': (1 - t) * u * (1 - lo), 'hem1': t * u * lo, 'hem2': (1 - t) * u * lo, 'hips': (1 - u) * s, 'spine': (1 - u) * (1 - s)})
def two_(m):
    from body import two
    return two(OLD.index, m)
def apron():
    th = np.linspace(-.93, .93, 300); prof = [(y, z, a + .036 + .012 * i / 4, b + .040 + .015 * i / 4) for i, (y, z, a, b) in enumerate([(1.40, -.015, .264, .206), (1.22, .0, .325, .275), (.95, -.01, .390, .360), (.62, -.025, .472, .462), (.30, -.045, .570, .590)])]
    G = drape_(prof, 300, 210, 11, lambda t, u: .10 * (np.abs(t) / .93) ** 4 + .07 * (fbm(u, 5, 3, 3) - .5) + .11 * smooth(.6, .85, ridge(u, 4, 9, 2)), .62, 40, th); v, f = net_of(G, False); tear = np.minimum.reduce([np.hypot((v[:, 0] - x) / rx, (v[:, 1] - y) / ry) for x, y, rx, ry in ((.21, .62, .030, .055), (-.16, .47, .022, .040))]) + .4 * (noise(v, 30, 9) - .5); slit = np.abs(v[:, 0] + .05 + .02 * np.sin(v[:, 1] * 20)) - .022 * smooth(.60, .30, v[:, 1]); gone = (tear < 1) | ((slit < 0) & (v[:, 1] < .58)); f = f[~gone[f].any(1)]; v, f = thick(v, f, .015, .0065); return Piece(v, f, 'apron', ['apron', 'hips'], None, 1500, 1.0)
def w_apron(v): a = smooth(1.20, .95, v[:, 1]); return two_({'apron': a, 'hips': 1 - a})
def legs(p):
    d = 9.
    for k in 'LR': B, C = J['shin' + k], J['foot' + k]; l = smin(limb(p, J['leg' + k], B, .105, .080), limb(p, B, C + V(0, .04, 0), .078, .060), .03); f = smin(limb(p, C + V(0, .08, -.02), C + V(0, -.01, -.01), .074, .070), limb(p, C + V(0, -.045, .0), C + V(0, -.050, .16), .062, .058), .03); d = np.minimum(d, smin(l, f, .02))
    return smax(d, .002 - p[:, 1], .004)
def w_leg(v):
    j, w = np.zeros((len(v), 2), int), np.zeros((len(v), 2))
    for k in 'LR': m = (v[:, 0] > 0) == (k == 'L'); j[m], w[m] = chain(OLD, ['foot' + k, 'shin' + k, 'leg' + k], lambda q: q[:, 1], [.06, .36, .90])(v[m])
    return j, w

# ------------------------------------------------------------------------------------------------ the key of the great sluice; what hangs at her belt
KA, KB, KC, KM = norm(V(.990, .118, .082)), norm(V(.118, -.993, .010)), norm(V(-.083, 0, .997)), V(.206, 1.420, .467)
def key(p):
    q = p - KM; t, b, c = q @ KA, q @ KB + .022, q @ KC; u = np.stack([t, b, c], 1); r = np.hypot(b, c); tw = np.maximum(np.abs(b * np.cos(t * 9) + c * np.sin(t * 9)), np.abs(c * np.cos(t * 9) - b * np.sin(t * 9))); sq = lerp(r, tw, smooth(-.70, -.60, t) * smooth(.52, .44, t) * smooth(-.70, -.62, t)); near = np.minimum(np.abs(t + .58), np.abs(t + .09)); sq = np.where(np.abs(t + .335) < .36, r + .003, sq); d = np.maximum(sq - .034, np.maximum(-1.10 - t, t - 1.10))
    for x, R, w in ((-.79, .058, .030), (-.74, .048, .012), (.02, .050, .022), (.55, .062, .034), (.60, .050, .014), (1.09, .050, .024)): d = smin(d, np.maximum(r - R, np.abs(t - x) - w), .006)
    bar = np.maximum(np.hypot(t + 1.05, c) - .031 - .010 * smooth(.20, .36, np.abs(b)), np.abs(b - .01) - .355); d = smin(d, bar, .020); d = smin(d, np.minimum(ball(u, (-1.05, .375, 0), (.050, .036, .050)), ball(u, (-1.05, -.350, 0), (.050, .036, .050))), .012); d = smin(d, ball(u, (-1.05, .01, 0), (.075, .060, .062)), .02)
    def tooth(t0, t1, b1, w): return np.maximum(np.maximum(t0 - t, t - t1), np.maximum(b - b1, np.maximum(-b, np.abs(c) - w)))
    g = np.minimum(tooth(.660, .840, .625, .026), tooth(.915, 1.075, .325, .024)); g = np.maximum(g, -tooth(.725, .775, .36, 1.0) - .0); g = np.maximum(g, -(np.maximum(np.abs(b - .50) - .030, .765 - t))); g = np.maximum(g, -np.maximum(np.abs(b - .21) - .024, t - .985)); g = np.maximum(g, -(np.hypot(t - .75, b - .435) - .026)); g = smax(g, -9 + 0 * t, .004)
    rib = np.maximum(np.abs(np.minimum(np.abs(t - .672), np.abs(t - .828))) - .008, np.maximum(np.maximum(-b, b - .60), np.abs(c) - .033)); return smin(smin(d, g, .010), rib, .006) - .0035 * (fbm(p, 26, 5, 3) - .5)
def small():
    """The small keys, on a ring; the pegs of gates she shut; and his cap."""
    o = V(-.292, 1.335, .130); ring_ = lambda p: np.hypot(np.hypot((p[:, 1] - o[1] + .055), (p[:, 2] - o[2]) * .8 + (p[:, 0] - o[0]) * .55) - .052, (p[:, 0] - o[0]) * .85 - (p[:, 2] - o[2]) * .5) - .0075; ks = []
    for i in range(6): a = (i - 2.5) * .30; top = o + V(-.012 - .010 * (i % 2), -.105, .028 * (i - 2.5) * .8); e = top + V(-.030 - .012 * (i % 3), -.16 - .035 * ((i * 7) % 4), .035 * np.sin(a) + .010 * (i - 2.5)); ks.append((top, e))
    def f(p):
        d = ring_(p)
        for i, (a, e) in enumerate(ks): ax = norm(e - a); d = np.minimum(d, np.minimum(limb(p, a, e, .0075, .0075), np.minimum(np.hypot(np.linalg.norm((p - a) - np.outer((p - a) @ V(0, 0, 1), V(0, 0, 1)) * .3, axis=1) - .022, 0) - .0065 + .0 * p[:, 0], box(p, e + V(0, .014, .020), (.007, .016, .020), .002))))
        return d
    v, m = sculpt(f, (-.44, .92, -.02), (-.22, 1.36, .32), .0046); a = Piece(v, m, 'keys', ['hips'], None, 700, .7)
    h = V(.300, 1.235, .150)
    def boy(p): q = wax.turn(p, h, pitch=18, yaw=62, roll=6); r = np.hypot(q[:, 0], q[:, 1] * 1.0); an = np.arctan2(q[:, 0], q[:, 1]); d = ball(q, (0, 0, .005), (.098, .092, .036)) - .006 * np.abs(np.sin(an * 4)) * smooth(.02, .08, r) - .007 * (fbm(q, 14, 3, 2) - .5); peak = smax(ball(q, (0, -.092, .014), (.066, .052, .012)), -(ball(q, (0, -.05, .01), (.05, .03, .05))), .004); return np.minimum(smin(d, peak, .006), np.minimum(ball(q, (0, 0, .043), .011), limb(p, h + V(-.01, .06, 0), V(.262, 1.39, .10), .007, .007)))
    v, m = sculpt(boy, h - .20, h + .22, .0050); return [a, Piece(v, m, 'boy', ['hips'], None, 420, 1.1)]
def growth():
    """Weed on the key: whatever stands still in a river for long enough."""
    q = np.stack([KM + KA * x - KB * -.01 for x in (.70, .76, .82, .95, 1.04, .58)]) + V(0, -.02, 0); P2, R2, _ = wax.run_down(key, q, length=.42, r0=.016, r1=.009, seed=6, step=.008, hang=.30, lift=.5); B2 = wax.Beads(P2, R2, .007)
    v2, f2 = biggest(*sculpt(B2, KM + V(.35, -.95, -.20), KM + V(1.2, .30, .26), .0060), 6, 300); return [Piece(v2, f2, 'keyweed', ['weapon'], None, 520, .6)]

# ------------------------------------------------------------------------------------------------ all of it
def make():
    P = []; t0 = time.time()
    def add(field, lo, hi_, step, tag, tris, density=1.0, bones=None, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 500); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0), flush=True)
    m4 = lambda *a: np.stack([*a, *[0 * a[0]] * (4 - len(a))], 1)
    add(lambda p: headF(p)[0], (-.27, 1.98, -.24), (.27, 2.74, .32), .0050, 'head', 2300, 1.6, ['head', 'jaw', 'neck'], lambda q: (lambda h: m4(smooth(-.0015, .0035, h[1]) * 1.0, 0 * h[1]))(headF(q))); P[-1:] = elders.halves(P[-1], FACE, 4.2, .75)
    P.append(hair()); print('hair', round(time.time() - t0), flush=True)
    add(bodice, (-.44, 1.26, -.34), (.44, 2.16, .36), .0062, 'bodice', 2500, 1.0, ['chest', 'spine', 'hips', 'neck', 'armL', 'armR'], lambda q: m4(bib(q), smooth(-.004, .010, kerchief(q))))
    add(sleeves, (-.72, 1.46, -.24), (.72, 2.14, .24), .0062, 'sleeves', 1500, .9, ['armL', 'armR', 'chest'], None, 2)
    add(lambda p: arms(p)[0], (-.70, 1.18, -.16), (.70, 1.76, .60), .0050, 'arms', 3000, 1.2, ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'], lambda q: m4(smooth(.004, -.002, arms(q)[1])), 2)
    add(cap, (-.42, 2.18, -.44), (.42, 2.66, .44), .0056, 'cap', 1500, 1.2, ['cap'], lambda q: m4(smooth(.008, -.002, capwax(q))))
    P.append(skirt()); print('skirt', len(P[-1].f), round(time.time() - t0), flush=True); P.append(apron()); print('apron', len(P[-1].f), round(time.time() - t0), flush=True)
    add(legs, (-.32, -.01, -.16), (.32, 1.10, .26), .0080, 'legs', 420, .4, None, None, 2)
    add(key, (-1.05, .72, .24), (1.42, 1.86, .66), .0062, 'key', 1900, .9, ['weapon']); F = J['flame']
    add(lambda p: limb(p, F + V(0, -.075, 0), F + V(.004, .012, 0), .011, .007), F - .1, F + .06, .004, 'wick', 24, .8, ['head']); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); return P
def extras(): P = small() + growth(); print([(p.tag, len(p.f)) for p in P], flush=True); return P

def paint(M, tags):
    X = Paint(M, tags); P = X.P; F = J['flame'] - V(0, .03, 0)
    b = X.at('head', 'skull'); w = M.mask[b][:, 0]; s, sr, sh, thin, f = FACE.skin(P[b], X.N[b], X.ao[b]); q = f['own']; x = np.abs(q[:, 0]); flour = smooth(.50, .66, fbm(P[b], 19, 4, 4)) * smooth(-.25, .15, f['b']) * smooth(.30, .55, q[:, 1] + .55 * x) * (1 - f['eye']); s = mixc(s, V(.44, .43, .39), flour * .55); run = .245 + .045 * np.sin((q[:, 1] + .3) * 7) + .25 * np.maximum(-.12 - q[:, 1], 0) * .3; tears = smooth(.026, .012, np.abs(x - run)) * smooth(-.06, -.13, q[:, 1]) * smooth(-.74, -.55, q[:, 1]) * (q[:, 2] > .3); s = s * (1 - .30 * tears)[:, None]; sr = lerp(sr, .16, tears); sh = sh - tears * .0006          # what has run down there for eleven years
    wx, wr, wh, soot, gl = X.tallow(b, F, .14); c = lerp(s, wx, w[:, None]); lip = smooth(.02, .3, w) * smooth(.98, .6, w); X.put(b, c * (1 - .5 * lip)[:, None], lerp(sr, wr, w), lerp(sh, wh, w), lerp(thin, .42, w)); X.glow[b] = gl * w
    X.put(b := X.at('hair'), *X.hair(b, 3), .05)
    b = X.at('bodice'); m = M.mask[b]; c, r, h = X.wool(b, (.012, .018, .020), (.030, .044, .048), (.062, .084, .088), 11, .62, (.2, .1), .35, 1.62); lc, lr, lh = X.linen(b, 5, low=(1.42, 1.0)); k = smooth(.3, .7, m[:, 0]); c, r, h = lerp(c, lc, k[:, None]), lerp(r, lr, k), lerp(h, lh, k); p = P[b]; kc, kr, kh = X.linen(b, 15, (.155, .110, .062), (.030, .021, .013), (.05, .04, .02), (1.5, 1.2)); st = smooth(.72, .86, .5 + .5 * np.sin(kerchief(p) * 170)); kc = mixc(kc, V(.050, .070, .072), st * .7); k = smooth(.3, .7, m[:, 1]); c, r, h = lerp(c, kc, k[:, None]), lerp(r, kr, k), lerp(h, kh, k); X.put(b, c, r, h, .05); sk = b.copy(); sk[b] = (p[:, 1] > 2.0) & (np.hypot(p[:, 0], p[:, 2] - .02) < .088)
    if sk.any(): X.put(sk, *X.flesh(sk, big=1.5), .1)
    b = X.at('bodice'); belt = np.exp(-((P[b][:, 1] - 1.395 - .012 * np.sin(ang(P[b]) * 2)) / .036) ** 4); rc, rr, rh = X.rope(b, 7); X.col[b] = mixc(X.col[b], np.ones(3, np.float32), 0 * belt); X.col[b] = lerp(X.col[b], rc * .8, belt[:, None])
    X.put(b := X.at('sleeves'), *X.linen(b, 25, (.31, .315, .29), (.050, .054, .050), (.09, .085, .06), (1.60, 1.40)), .08)
    b = X.at('arms'); c, r, h = X.flesh(b, big=1.6); fl = smooth(.52, .66, fbm(P[b], 11, 14, 4)) * smooth(1.40, 1.55, P[b][:, 1]); c = mixc(c, V(.47, .46, .41), fl * .5); c = mixc(c, V(.16, .070, .065), smooth(.45, .75, X.mid[b]) * smooth(.30, .40, P[b][:, 2]) * .45); c = mixc(c, V(.10, .115, .115), M.mask[b][:, 0] * .7); X.put(b, c, r, h, .10)
    b = X.at('cap'); c, r, h = X.linen(b, 35, (.47, .455, .40), (.10, .098, .080), (.13, .11, .07), (2.40, 2.28)); d = np.linalg.norm((P[b] - V(0, 2.56, .02)) * V(1, .4, 1), axis=1); wm = M.mask[b][:, 0]; wx, wr, wh, _, gl = X.tallow(b, F, .10, 8); burnt = (1 - wm) * smooth(.190, .105, d + (fbm(P[b], 20, 4) - .5) * .05); wetr = smooth(.20, .33, d) * smooth(.40, .6, fbm(P[b], 7, 6)); c = mixc(c, V(.10, .105, .085), wetr * .55); c = mixc(c, V(.014, .011, .009), burnt * .93); X.put(b, lerp(c, wx, wm[:, None]), lerp(r, wr, wm), lerp(h, wh, wm), .22 + .2 * wm); X.glow[b] = gl * wm
    b = X.at('skirt'); c, r, h = X.wool(b, (.009, .012, .009), (.024, .031, .024), (.050, .058, .044), 21, .36, (.62, .06), 1.0, 1.10); X.put(b, c, r, h, .03); q = P[b]; inn = (X.N[b] * np.stack([q[:, 0], 0 * q[:, 0], q[:, 2] + .06], 1)).sum(1) < -.01; X.col[b] *= np.where(inn & (q[:, 1] > .05), .3, 1)[:, None]
    X.put(b := X.at('apron'), *X.linen(b, 45, low=(1.02, .52)), .18)
    X.put(b := X.at('legs'), *X.wool(b, (.010, .010, .010), (.020, .018, .016), (.04, .034, .028), 31, .4))
    for t, sd in (('key', 0), ('keys', 40)): c, r, h, me = X.iron(X.at(t), sd, .34, .56 if t == 'key' else .4); X.put(X.at(t), c, r, h, 0, me)
    b = X.at('key'); q = P[b] - KM; tt = q @ KA; grip = smooth(.17, .13, np.minimum(np.abs(tt + .56), np.abs(tt + .08))); X.col[b] = mixc(X.col[b], V(.16, .165, .16), grip * .6); X.rough[b] = lerp(X.rough[b], .26, grip); sil = smooth(.55, .95, tt) * smooth(.45, .62, fbm(P[b], 7, 61, 3)); X.col[b] = mixc(X.col[b], V(.040, .046, .024), sil * .7); X.metal[b] *= 1 - sil
    b = X.at('boy'); c, r, h = X.linen(b, 55, (.11, .165, .230), (.018, .028, .042), (.05, .05, .035), (1.19, 1.08), .5); X.put(b, c, r, h, .06)
    X.put(b := X.at('keyweed'), *X.weed(b), .3)
    b = X.at('wick'); X.col[b] = V(.012, .010, .009); X.rough[b] = .95; X.glow[b] = smooth(J['flame'][1] - .03, J['flame'][1] + .010, P[b][:, 1])
    b = X.at('head', 'skull', 'arms'); X.rough[b] = np.minimum(X.rough[b], .64)          # over .7 the game takes it for linen (stuff.ts)
    # sewn (needle.py), as large as she is
    import needle; W = needle.Needle(P, X.N, np.array(tags + [''])[M.piece], X.col, X.rough, X.h, texel(M), X.cv); big = dict(pitch=.040, long=.023, wide=.0092); W.hem(('apron',), (.40, .37, .30), .040, dark=.86, **big); W.hem(('skirt',), (.105, .115, .095), .046, dark=.8, where=lambda p: p[:, 1] < .40, **big)
    for k, s_ in (('L', 1), ('R', -1)): d = needle.round_arm(J['arm' + k], J['fore' + k], J['hand' + k], out=(.3 * s_, .2, -1)); W.seam(('sleeves',), lambda p: np.where(p[:, 0] * s_ > 0, d(p), 9.), (.105, .095, .075), **big)
    W.seam(('bodice',), lambda p: np.where((p[:, 1] < 1.84) & (p[:, 2] > 0), (np.abs(ang(p)) - .70 - .10 * smooth(1.5, 1.85, p[:, 1])) * .27, 9.), (.30, .28, .23), deep=.35, **big); return X.out()
def w_head(v): n = smooth(2.10, 2.22, v[:, 1]); j = elders.jaw(FACE, v) * n; return two_({'neck': 1 - n, 'head': n - j, 'jaw': j})
WEIGHTS = dict(head=w_head, skull=w_head, skirt=w_skirt, apron=w_apron, legs=w_leg)
CLAY = dict(head=(.45, .47, .44), arms=(.45, .47, .44), hair=(.22, .22, .2), bodice=(.09, .12, .13), sleeves=(.35, .35, .32), cap=(.5, .48, .42), skirt=(.08, .11, .12), apron=(.45, .43, .36), key=(.12, .11, .1), legs=(.05, .05, .05), wick=(.01, .01, .01))
def clay(p): return CLAY.get(p.tag, (.3, .3, .3))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('speak', .4), ('attack', .3), ('attack', .57), ('attack2', .58), ('reach', .5), ('snuffout', .6), ('summon', .55), ('rise', .3), ('rise', .8), ('circle', .3), ('run', .3), ('frenzy', .33), ('kneel', .6), ('death', .6), ('sit', .9)]
if __name__ == '__main__' and sys.argv[1:2] == ['cap']:
    P = pickle.load(open(f'{T}/pieces.pkl', 'rb')); v, f = biggest(*sculpt(cap, (-.42, 2.18, -.44), (.42, 2.66, .44), .0056), 1); k = [p.tag for p in P].index('cap'); q = v.astype(np.float32); P[k].v, P[k].f, P[k].mask = v, f, np.stack([smooth(.008, -.002, capwax(q)), 0 * q[:, 0], 0 * q[:, 0], 0 * q[:, 0]], 1); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); sys.argv.pop(1)
if __name__ == '__main__': go(None, 1.72, NAME=NAME, OLD=OLD, T=T, make=make, clay=clay, paint=paint, WEIGHTS=WEIGHTS, SHOTS=SHOTS, tall=2.7, extras=extras)
