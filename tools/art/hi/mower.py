"""The Mower, paid by the acre: shoulders like a door, a hide apron, sleeves rolled up, his head run down to a stump. python3 tools/art/hi/mower.py [sculpt|bake|paint|poses]"""
import numpy as np
from hi import *
import wax
from pour import Flow, coat, rivers, run
from fieldhand import *
F = Hand('mower'); J, OLD, T = F.J, F.OLD, F.T
RF, LF = J['weapon'], V(.16, 1.32, .50); D0 = norm(LF - RF); HEAD, PITCH, ROLL, BIG = V(0, 2.150, .155), 14, -5, 1.62; WICK = J['flame'] - V(0, .020, 0)
SHAFT, SB, BLADE, BB = F.scythe(RF, D0, 1.62, .62, 1.05, .150, (-.10, -.54), 1.2)
tilt = lambda p: wax.turn(p, HEAD, pitch=PITCH, roll=ROLL); RH = .160; TOP = np.array([.52, .92, 1.14, 1.35, 1.62, 1.80, 2.0])

def trunk(p, by=0.0):
    d = ball(p, (0, 1.67, -.055), (.415, .275, .262)); d = smin(d, ball(p, (0, 1.40, -.02), (.335, .25, .255)), .10); d = smin(d, ball(p, (0, 1.20, -.02), (.315, .17, .250)), .07); d = smin(d, ball(p, (0, 1.34, .10), (.26, .21, .185)), .08); s = sym(p); d = smin(d, limb(s, (0, 1.875, -.03), (.35, 1.835, -.02), .150, .150), .07); d = smin(d, ball(s, (.17, 1.80, -.17), (.19, .17, .12)), .06); return smin(d, limb(p, (0, 1.88, .0), (0, 1.99, .06), .165, .135), .06) - by
ang = lambda p: np.arctan2(p[:, 0], p[:, 2] + .05)
def shirt(p):
    """Blue once, sweated through, and open to the third button."""
    y, a = p[:, 1], ang(p); s = sym(p); d = trunk(p, .012) - crease(p, a * 6 + y * 7, 3, .036) * smooth(1.97, 1.75, y) - crease(p, y * 21 + a * 2, 5, .026) * smooth(1.60, 1.35, y); v = np.abs(p[:, 0]) - .080 * smooth(1.62, 1.92, y) - .006; d = smax(d, -smax(smax(smax(v, 1.62 - y, .01), -p[:, 2], .01), -(trunk(p) + .004), .004), .006); collar = np.maximum(np.abs(trunk(p, .034)) - .010, np.abs(y - 1.945 + .05 * smooth(.0, .16, p[:, 2])) - .034); collar = np.maximum(collar, np.hypot(p[:, 0], p[:, 2] - .03) - .215); return smin(d, smax(collar, -v, .006), .010)
def sleeve(p, n):
    """Rolled twice, above the elbow."""
    A, B = J['arm' + n], J['fore' + n]; e = norm(B - A); t = (p - A) @ e; L = float(np.linalg.norm(B - A)); a = np.arctan2((p - A)[:, 2], (p - A)[:, 0]); d = smin(ball(p, A + V(.012 if n == 'L' else -.012, .008, -.005), (.172, .166, .168)), limb(p, A, A + e * L * .60, .160, .160), .05) - crease(p, t * 30 + a * 2.6 + 2 * np.sin(a * 2), 7, .034) * smooth(-.06, .06, t); d = smax(d, t - L * .60, .008); r = np.linalg.norm(p - A - t[:, None] * e, axis=1)
    for k, (q, w) in enumerate(((.53, .163), (.64, .158))): d = smin(d, np.hypot(r - w + .010 * np.sin(a * 3 + k), np.maximum(np.abs(t - L * q - .010 * np.sin(a * 2 + k)) - .018, 0)) - .017, .006)
    return d
def loft(p):
    y = p[:, 1]; a = np.interp(y, TOP, [.415, .385, .372, .378, .372, .32, .28]); b = np.interp(y, TOP, [.375, .350, .338, .336, .300, .275, .25]); c = np.interp(y, TOP, [.06, .04, .02, .01, -.01, -.01, -.01]); z = p[:, 2] - c; r = np.sqrt((p[:, 0] / a) ** 2 + (z / b) ** 2); return (r - 1) * np.minimum(a, b), np.arctan2(p[:, 0] / a, z / b)
def apron(p):
    """A whole hide, neck and all, its edges as the beast left them."""
    y = p[:, 1]; off, a = loft(p); w = lerp(1.12, .56, smooth(1.16, 1.40, y)) + .10 * (noise(np.stack([y * 7, np.sign(p[:, 0]) * 3, 0 * y], 1), 1., 4) - .5); hem = .56 + .10 * np.abs(a) ** 2 + .05 * (noise(np.stack([a * 4, 0 * a, 0 * a], 1), 1., 6) - .5); fold = .030 * np.sin(a * 7 + .6) * smooth(1.05, .60, y) + .012 * np.sin(y * 24 + a * 3) * smooth(1.0, 1.15, y) * smooth(1.40, 1.25, y)
    return smax(smax(smax(np.abs(off - .012 - fold) - .010, (np.abs(a) - w) * .3, .010), hem - y, .010), y - 1.735 - .02 * np.cos(a * 5), .010) * .85
def straps(p):
    """Over his shoulders, crossed behind, and the belt that carries the stone."""
    y, a = p[:, 1], ang(p); on = trunk(p, .034); front = np.abs(np.abs(p[:, 0]) - .205) - .036; back = np.minimum(np.abs(p[:, 0] - (y - 1.62) * .62), np.abs(p[:, 0] + (y - 1.62) * .62)) - .036; br = smax(smax(np.abs(on) - .010, np.where(p[:, 2] > -.02, front, back), .005), np.where(p[:, 2] > -.02, 1.66, 1.25) - y, .005); by = y - 1.215 - .012 * np.sin(a * 3); off, _ = loft(p); belt = smax(np.where(p[:, 2] > .02, np.abs(off - .034), np.abs(trunk(p, .036))) - .011, np.abs(by) - .036, .006); return np.minimum(br, belt)
def scarf(p):
    a = np.arctan2(p[:, 0], p[:, 2] - .045); r = np.hypot(p[:, 0], p[:, 2] - .045); y = p[:, 1] - 1.965 - .045 * np.cos(a + 3.14); d = np.hypot(r - .180, y * .8) - .034 - .009 * np.sin(a * 5 + y * 60); d = smin(d, ball(p, (.045, 1.945, -.165), (.050, .046, .044)), .02); o = J['scarf']
    for k, x in ((0, .02), (1, .09)): q = tube(p, [o, o + V(x, -.13, -.10), o + V(x * 1.4, -.29 + .05 * k, -.13)], [.030, .058, .036], .03); d = smin(d, smax(q, np.abs((p - o) @ norm(V(.1, .55, 1)) + .015 * k + .012 * np.sin(p[:, 0] * 70)) - .012, .008), .012)
    return d
def hood_():
    f = Flow((-np.pi * RH, np.pi * RH), (-.36, .34), wrap=True); a = lambda u: np.abs(u / RH); f.above(lambda u: .095 - .16 * smooth(.6, 1.5, a(u)), .012, 21, 2); f.runs(np.array([-2.9, -2.35, -1.75, -1.2, -.62, .30, .80, 1.35, 1.95, 2.5]) * RH, [-.04, -.05, -.03, .0, .07, .09, .04, -.02, -.04, -.05], [.26, .22, .25, .23, .16, .13, .20, .26, .22, .27], [.021, .018, .021, .020, .017, .014, .019, .021, .018, .021], seed=19, root=1.5, high=1.0); return f.done()
HD = hood_()
def headF(p):
    q = tilt(p); b, k = wax.skull(q / BIG, mouth=.030, gaunt=.8); b = b * BIG; s = sym(q); b = smin(b, limb(q, (-.050, -.150, .105), (.050, -.150, .105), .050, .050), .03); b = smin(b, limb(p, (0, 1.90, .0), (0, 2.08, .10), .140, .122), .045); b = smin(b, ball(s, (.140, -.02, -.01), (.022, .050, .036)), .012); sd, r = HD.at(np.arctan2(q[:, 0], q[:, 2] + .02) * RH, q[:, 1]); d = b - coat(sd, np.maximum(r, rivers(q, .013, 16, 3, 16)), .018, .016, .5)
    a = np.arctan2(p[:, 0] - WICK[0], p[:, 2] - WICK[2]); c = limb(p, WICK - V(0, .20, -.05), WICK - V(0, .030, 0), .132, .100) - .024 * np.maximum(noise(np.stack([a * 2.4, p[:, 1] * 4, 0 * a], 1), 1.0, 33) - .42, 0) * 2 * smooth(0, -.05, p[:, 1] - WICK[1]); c = smax(c, p[:, 1] - WICK[1] - .006 + .034 * np.sin(a * .5 + .4) ** 2, .012); c = smax(c, -ball(p, WICK + V(0, .012, 0), (.074, .050, .074)), .010); return smin(d, c, .030), np.maximum(sd, smooth(.014, -.004, c) * .02), k
def horn(p): o = J['horn']; d = tube(p, [o + V(0, .02, 0), o - V(0, .12, 0), o - V(-.03, .29, .02)], [.062, .054, .022], .02); d = smax(d, -limb(p, o + V(0, .10, 0), o - V(0, .04, 0), .046, .044), .005); return np.minimum(smin(d, np.hypot(np.hypot(p[:, 0] - o[0], p[:, 2] - o[2]) - .058, p[:, 1] - o[1] - .035) - .010, .004), box(p, o + V(.008, .07, 0), (.020, .085, .013), .008))
def stalk(p):
    a = tilt(p); o = V(.065, -.135, .135); e = o + V(.20, -.07, .16); d = limb(a, o, e, .0065, .0055)
    for i in range(5): d = np.minimum(d, ball(a, e + V(.025, -.012, .018) * i + V(0, .009 * (-1) ** i, 0), (.018, .012, .015)))
    return d
def make():
    z = lambda q: np.zeros(len(q)); wx = lambda sd: smooth(-.0015, .0035, sd)
    F.add(lambda p: headF(p)[0], (-.26, 1.84, -.20), (.26, 2.52, .48), .0052, 'head', 2600, 1.45, lambda q: (lambda h: np.stack([wx(h[1]), h[2] * (1 - smooth(.004, .010, h[1])), z(q), z(q)], 1))(headF(q)))
    F.add(shirt, (-.52, 1.02, -.42), (.52, 2.08, .36), .0070, 'shirt', 1500, .8); F.add(apron, (-.50, .46, -.10), (.50, 1.80, .50), .0062, 'apron', 1050, .95, None, 1); F.add(straps, (-.44, 1.12, -.44), (.44, 2.10, .46), .0058, 'straps', 900, .75, None, 6); F.add(scarf, (-.28, 1.56, -.46), (.32, 2.10, .30), .0055, 'scarf', 420, .8); F.add(horn, J['horn'] - V(.10, .38, .10), J['horn'] + V(.12, .20, .10), .0045, 'horn', 230, .7, None, 3)
    for n, c in (('L', LF), ('R', RF)):
        A, B, C = J['arm' + n], J['fore' + n], J['hand' + n]; lo = np.minimum(np.minimum(A, B), np.minimum(C, c)) - .20; hi_ = np.maximum(np.maximum(A, B), np.maximum(C, c)) + .20; g = lambda p: smin(F.forearm(p, n, 1.36, True), F.fist(p, c, D0, n, 1.55), .014); rv = lambda p: rivers(p, .012, 15, 3, 8 if n == 'L' else 13)
        F.add(lambda p: g(p) - rv(p), lo, hi_, .0056, 'arm' + n, 1220, 1.0, lambda q: np.stack([wx(rv(q) - .0045) * .9, z(q), z(q), .16 * np.ones(len(q))], 1)); F.add(lambda p: sleeve(p, n), np.minimum(A, B) - .24, np.maximum(A, B) + .24, .0062, 'sleeve' + n, 470, .8)
        F.add(lambda p: smin(F.leg_(p, n, .168), ball(p, (0, 1.10, -.04), (.285, .15, .235)) + .012, .05) if n == 'L' else F.leg_(p, n, .168), (-.02 if n == 'L' else -.46, .10, -.34), (.46 if n == 'L' else .02, 1.28, .26), .0066, 'leg' + n, 640, .70); F.add(lambda p: F.tie_(p, n, .168), J['shin' + n] + V(-.26, -.42, -.24), J['shin' + n] + V(.26, .10, .26), .0054, 'tie' + n, 150, .6, None, 9); F.add(lambda p: F.boot_(p, n, 1.45, 1 if n == 'L' else -1), J['foot' + n] + V(-.17, -.17, -.20), J['foot' + n] + V(.17, .21, .36), .0058, 'boot' + n, 440, .75, None, 5)
    F.add(SHAFT, *SB, .0056, 'shaft', 760, .75, None, 5); F.add(BLADE, *BB, .0052, 'blade', 520, .95); S = HEAD + V(.12, -.18, .22); F.add(stalk, S - .24, S + .24, .0045, 'stalk', 90, .6, None, 6)
    F.add(lambda p: limb(p, WICK - V(0, .04, 0), WICK + V(.006, .045, .004), .015, .009), WICK - .08, WICK + .08, .004, 'wick', 30, .8); return F.keep(F.done())
def w_trunk(v): y = v[:, 1]; u = smooth(1.18, 1.34, y); c = smooth(1.42, 1.64, y); return F.two([(1 - u), u * (1 - c), u * c], ['hips', 'spine', 'chest'])
def w_apron(v): y = v[:, 1]; h = smooth(.98, 1.20, y); c = smooth(1.25, 1.42, y); return F.two([1 - h, h * (1 - c), c], ['apron', 'hips', 'chest'])
def w_head(v): n = smooth(1.95, 2.08, v[:, 1]); return F.two([1 - n, n], ['chest', 'head'])
def w_scarf(v): t = smooth(1.93, 1.84, v[:, 1]) * smooth(-.12, -.18, v[:, 2]); return F.two([1 - t, t], ['chest', 'scarf'])
def w_straps(v): f = smooth(1.40, 1.30, v[:, 1]); return F.two([f, 1 - f], ['hips', 'chest'])
one = F.one; W = dict(head=w_head, shirt=w_trunk, apron=w_apron, straps=w_straps, scarf=w_scarf, horn=one('horn'), armL=F.arm('L'), armR=F.arm('R'), sleeveL=one('armL'), sleeveR=one('armR'), legL=F.leg('L'), legR=F.leg('R'), tieL=one('shinL'), tieR=one('shinR'), bootL=F.leg('L'), bootR=F.leg('R'), shaft=one('weapon'), blade=one('weapon'), stalk=one('head'), wick=one('head'))
CLAY = dict(shirt=(.11, .15, .22), sleeveL=(.11, .15, .22), sleeveR=(.11, .15, .22), apron=(.26, .17, .09), straps=(.12, .07, .035), scarf=(.22, .04, .025), horn=(.16, .12, .07), legL=(.10, .07, .045), legR=(.10, .07, .045), tieL=(.4, .3, .1), tieR=(.4, .3, .1), bootL=(.07, .045, .03), bootR=(.07, .045, .03), shaft=(.22, .15, .09), blade=(.35, .35, .36), stalk=(.5, .38, .14), wick=(.01, .01, .01))
def clay(p): return CLAY[p.tag] if p.tag in CLAY else lerp(V(.20, .14, .13), V(.55, .46, .33), np.maximum(p.mask[:, :1], p.mask[:, 3:4])) * (1 - .95 * p.mask[:, 1:2])
def paint(M, tags):
    t = Table(M, tags, F); t.wax(('head',), WICK + V(0, .02, 0), .13, 1.05, .30); b = t.wax(('armL', 'armR'), (9, 9, 9), .1, .82, .12); p = t.P[b]; sun = smooth(.3, .7, fbm(p, 5, 77)) * (1 - t.M.mask[b][:, 0]); t.col[b] = lerp(t.col[b], t.col[b] * V(1.25, .80, .60), (sun * .85)[:, None])
    b, p, fold = t.cloth(('shirt', 'sleeveL', 'sleeveR'), (.040, .056, .085), (.082, .108, .150), (.21, .235, .27), seed=3); wet = smooth(.0, .5, np.exp(-((np.abs(p[:, 0]) - .02) / .13) ** 2) * smooth(1.30, 1.55, p[:, 1]) * smooth(1.98, 1.80, p[:, 1]) * (p[:, 2] < 0) + (fbm(p, 5, 8) - .5)); t.col[b] = lerp(t.col[b], t.col[b] * V(.42, .42, .46), (wet * .8)[:, None]); salt = np.exp(-((wet - .30) / .07) ** 2); t.col[b] = lerp(t.col[b], V(.25, .26, .27), (salt * .35)[:, None])       # sweat, and its white edge
    b = t.leather(('apron',), (.095, .055, .028), (.215, .135, .070), (.42, .31, .19), r=.60, mud=.62, seed=2); p = t.P[b]; y = p[:, 1]; rub = np.exp(-((y - 1.27) / .10) ** 2) * smooth(.0, .16, p[:, 2]) * lerp(.4, 1, fbm(p, 16, 5)); green = smooth(1.05, .60, y) * smooth(.42, .7, fbm(p, (10, 4, 10), 25)); t.col[b] = lerp(lerp(t.col[b], V(.33, .24, .145), (rub * .65)[:, None]), V(.060, .062, .022), (green * .55)[:, None]); a = loft(p)[1]; st = np.exp(-(((np.abs(a) - lerp(1.12, .56, smooth(1.16, 1.40, y)) + .07)) / .018) ** 2) * (np.sin(y * 330) > -.2); t.col[b] = lerp(t.col[b], V(.40, .33, .21), (st * .7)[:, None]); t.h[b] += st * .0025       # pale where the snath rubs, green where the corn does
    t.leather(('straps',), (.045, .025, .013), (.105, .060, .030), (.26, .175, .10)); t.cloth(('scarf',), (.105, .016, .010), (.185, .034, .018), (.30, .090, .050), seed=5, stain=.6); t.leather(('horn',), (.075, .050, .028), (.20, .150, .090), (.40, .33, .22), r=.38)
    t.cloth(('legL', 'legR'), (.040, .029, .019), (.088, .064, .040), (.170, .130, .085), seed=11, low=.60, cord=34); t.leather(('bootL', 'bootR'), (.026, .016, .010), (.060, .037, .023), (.160, .110, .068), mud=.17); t.straw(('tieL', 'tieR', 'stalk'))
    t.wood(('shaft',), (.080, .050, .028), (.235, .160, .095), D0, (RF, LF)); rf, d0, bite, side, e, L_, w_, out, back = F.sc; b = t.on('shaft'); q = (t.P - rf) @ d0; t.iron(b & (np.minimum(np.abs(q - out + .17), np.abs(q - out + .08)) < .036), .7); t.blade(); t.wick(WICK); return t.done()
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('run', .7), ('attack', .3), ('attack', .55), ('attack2', .5), ('reach', .5), ('stuck', .5), ('death', .9), ('sit', .5)]
if __name__ == '__main__': tall_pictures(1.25, 3.1); run('mower', OLD, T, make, clay, paint, W, SHOTS, tall=2.6)
