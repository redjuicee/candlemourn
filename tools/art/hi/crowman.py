"""The Crowman: a good black coat on a pole, a flour sack with a face let into it, straw at every end but one. python3 tools/art/hi/crowman.py [sculpt|bake|paint|poses]"""
import numpy as np
from hi import *
import wax
from pour import rivers, run
from fieldhand import *
F = Hand('crowman'); J, OLD, T = F.J, F.OLD, F.T
WICK = J['flame'] - V(0, .020, 0); HC = V(0, 1.775, .060); HAT, HR = V(0, 1.945, -.005), (-15, 7)
YS = np.array([.44, .50, .86, 1.06, 1.20, 1.42, 1.56, 1.63]); LA, LB, LC = [.385, .365, .255, .190, .195, .235, .205, .095], [.350, .330, .215, .155, .155, .165, .135, .090], [-.02, -.02, .0, .0, .0, .0, -.01, .0]
TEARS = ((.05, .20, .34), (3.12, .16, .30), (1.75, .14, .18), (-1.70, .14, .14), (2.5, .09, .16), (-.9, .10, .15), (.85, .08, .10))

def loft(p, add=0.0):
    y = p[:, 1]; a, b, c = (np.interp(y, YS, k) for k in (LA, LB, LC)); a = a + add; b = b + add; z = p[:, 2] - c; r = np.sqrt((p[:, 0] / a) ** 2 + (z / b) ** 2); return (r - 1) * np.minimum(a, b), np.arctan2(p[:, 0] / a, z / b)
def coat(p):
    """Shut with one button and a rope; below it the wind has had it for years."""
    y = p[:, 1]; off, a = loft(p); f = np.cos(a * 7 + 2.5 * noise(np.stack([np.sin(a), np.cos(a), y * .5], 1), 1.2, 4)); low = smooth(1.05, .62, y); fold = .046 * low * np.sign(f) * np.abs(f) ** .7 + .020 * smooth(1.18, 1.06, y) * smooth(.92, 1.03, y) * np.cos(a * 15) + crease(p, y * 16 + a * 3, 3, .016) * smooth(1.10, 1.25, y); hem = .50 + .13 * (noise(np.stack([np.sin(a) * 4, np.cos(a) * 4, 0 * a], 1), 1., 7) - .5) + .03 * np.sin(a * 23 + 3 * np.sin(a * 5))
    for a0, w, h in TEARS: k = np.abs((a - a0 + np.pi) % (2 * np.pi) - np.pi) / w; hem = hem + h * np.maximum(1 - k, 0) ** .8
    d = np.abs(off - fold) - .0085; d = smax(d, (hem - y) * .55, .006); d = smax(d, y - 1.605, .008); x = p[:, 0] - .012; v = np.abs(x) - lerp(.004, .085, smooth(1.24, 1.58, y)); d = smax(d, -smax(smax(v, 1.22 - y, .006), -p[:, 2], .01), .005); lap = smax(smax(np.abs(off - .024) - .008, np.maximum(-v, v - .058 * smooth(1.20, 1.36, y) - .018 * smooth(1.44, 1.46, y) * smooth(1.52, 1.46, y)), .005), np.maximum(1.23 - y, y - 1.585), .006); lap = np.where(p[:, 2] > 0, lap, 9.); return np.minimum(d, lap) * .85
def under(p): off, a = loft(p); return smax(smax(smax(off + .022, -off - .060, .005), np.abs(p[:, 0]) - .13, .01), np.maximum(np.maximum(1.10 - p[:, 1], p[:, 1] - 1.59), .02 - p[:, 2]), .01)
def sleeve(p, n):
    """Cut for a man with arms; it hangs from the pole like washing."""
    A, B, H = J['arm' + n], J['fore' + n], J['hand' + n]; s = 1 if n == 'L' else -1; m = lerp(B, H, .74); x = (p[:, 0] - A[0]) * s; d = smin(ball(p, A + V(0, .004, 0), (.112, .098, .108)), limb(p, A, B, .088, .072), .05); d = smin(d, limb(p, B, m, .074, .096), .04); sag = .055 * smooth(.02, .22, x) * smooth(.62, .40, x) * np.sin(np.clip(x, 0, .6) * 9) ** 2; q = p + np.stack([0 * x, sag * smooth(.02, -.08, p[:, 1] - 1.48), 0 * x], 1); d = smin(d, limb(q, A + V(s * .06, -.035, 0), B + V(s * .04, -.045, 0), .070, .055), .04)
    a = np.arctan2(p[:, 2] - A[2], p[:, 1] - 1.48); d = d - crease(p, x * 30 + a * 1.2 + np.sin(a * 2), 9, .026) * smooth(-.02, .08, x); end = (m[0] - A[0]) * s + .030 * np.sin(a * 5) + .05 * (noise(np.stack([a * 3, 0 * a, 0 * a], 1), 1., 5) - .5) - .055 * np.maximum(1 - np.abs(a - 1.9) / .35, 0); d = smax(d, x - end, .006); return smax(d, -limb(p, lerp(B, m, .55), m + V(s * .1, 0, 0), .055, .078), .008)
def eyes(p): s = sym(p); q = p - HC; return np.minimum(ball(q, (-.056, .020, .128), (.042, .050, .050)), ball(q, (.056, .016, .128), (.036, .043, .050)))
def mouth(p): q = p - HC; x = q[:, 0]; return np.hypot(np.hypot(np.maximum(np.abs(x) - .066, 0), q[:, 1] + .086 + .016 * np.cos(x * 24) + .010 * np.sin(x * 60)), np.maximum(np.abs(q[:, 2] - .135) - .04, 0)) - .0125
def run_(p):
    """What came down over the sack from the candle, and set."""
    d = 9.
    for pts in ([(.035, 1.955, .150), (.050, 1.845, .195), (.058, 1.755, .205), (.052, 1.600, .200)], [(.085, 1.955, .11), (.115, 1.81, .160), (.120, 1.655, .165)], [(-.02, 1.955, .150), (-.012, 1.82, .205), (-.006, 1.735, .222)], [(-.11, 1.95, .06), (-.140, 1.80, .10), (-.140, 1.68, .10)], [(-.075, 1.955, .12), (-.098, 1.86, .160), (-.106, 1.79, .160)], [(.10, 1.94, -.09), (.13, 1.80, -.10), (.125, 1.70, -.09)], [(-.06, 1.94, -.13), (-.07, 1.78, -.165), (-.065, 1.64, -.15)]): P_ = [V(*q) for q in pts]; g = tube(p, P_, [.036, .025, .020, .014][:len(P_)], .012); d = smin(d, smin(g, ball(p, P_[-1], (.021, .027, .021)), .01), .018)
    return d
def candle(p):
    a = np.arctan2(p[:, 0], p[:, 2]); c = limb(p, V(0, 1.96, .005), WICK - V(0, .025, 0), .098, .068) - .020 * np.maximum(noise(np.stack([a * 2.2, p[:, 1] * 5, 0 * a], 1), 1., 41) - .42, 0) * 2 * smooth(0, -.04, p[:, 1] - WICK[1]); c = smax(c, p[:, 1] - WICK[1] - .005 + .028 * np.sin(a * .5 + 2.) ** 2, .010); c = smax(c, -ball(p, WICK + V(0, .010, 0), (.048, .036, .048)), .008)
    for q, l in ((.3, .10), (1.3, .13), (2.4, .09), (3.7, .14), (5.1, .11)): u = V(np.sin(q), 0, np.cos(q)); c = smin(c, tube(p, [WICK + u * .055 - V(0, .03, 0), WICK + u * .100 - V(0, .08, 0), WICK + u * .135 - V(0, .085 + l * .35, 0)], [.022, .021, .017], .01), .014)
    return c
def headF(p):
    q = p - HC; b = smin(ball(q, (0, .02, -.02), (.142, .165, .145)), ball(q, (0, -.07, .015), (.122, .095, .122)), .05); tie = smin(limb(q, (0, -.12, -.01), (0, -.185, -.03), .080, .050), limb(q, (0, -.185, -.03), (0, -.235, -.03), .046, .105), .012); b = smin(b, tie, .03); a = np.arctan2(q[:, 0], q[:, 2] + .02); b = b - .016 * np.abs(np.cos(a * 9 + 1.5 * np.sin(a * 3))) * smooth(-.03, -.15, q[:, 1]) - crease(p, q[:, 1] * 34 + a * 1.5, 13, .012) * smooth(-.02, .08, np.abs(q[:, 1] + .02)); b = b - .006 * np.exp(-(q[:, 0] / .006) ** 2) * (q[:, 2] < 0); b = smin(b, limb(q, (0, .0, .118), (.005, -.045, .146), .020, .027), .03); b = smax(b, -eyes(p), .012); b = smax(b, -mouth(p), .008)
    for x in (-.045, -.015, .018, .048): b = np.minimum(b, limb(q, (x, -.066 - .016 * np.cos(x * 24), .143 - abs(x) * .25), (x + .008, -.112 - .016 * np.cos(x * 24), .139 - abs(x) * .25), .0048, .0048))       # sewn, but not shut
    rope = np.hypot(np.hypot(q[:, 0], q[:, 2] + .03) - .062, q[:, 1] + .186) - .013 - .003 * np.sin(np.arctan2(q[:, 0], q[:, 2]) * 14 + q[:, 1] * 300); b = np.minimum(b, rope); w = smin(run_(p), candle(p), .02); w = w - rivers(p, .006, 26, 4, 3); return smin(b, w, .010), w - b, np.minimum(eyes(p) + .012, mouth(p) + .004)
def hat(p):
    """Wide and black, the crown stove in where the candle came up."""
    q = wax.turn(p, HAT, pitch=HR[0], roll=HR[1]); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); far = smooth(.12, .30, r); E = .312 * (1 + .04 * np.sin(a * 3 + 1) + .05 * (noise(np.stack([a * 5, 0 * a, 0 * a], 1), 1., 3) - .5) - .22 * smooth(.26, .0, np.abs(a - 2.3))); y = q[:, 1] + far * (.030 + .034 * np.cos(a * 2 + .5) + .020 * np.sin(a * 3)) + .006 * np.sin(r * 50 + a * 4) * far; d = np.hypot(np.maximum(r - E, 0), np.maximum(np.abs(y) - .0045, 0)) - .0075; dent = .030 * np.cos(a * 2 + 1.) + .014 * np.sin(a * 5); cr = smax(np.hypot(q[:, 0], q[:, 2]) - lerp(.138, .112, sat(q[:, 1] / .15)) - .010 * np.sin(a * 3 + q[:, 1] * 30), np.maximum(q[:, 1] - .145 - dent, -q[:, 1] - .02), .022); d = smin(d * .8, cr, .016)
    band = np.maximum(np.abs(r - .140) - .010, np.abs(q[:, 1] - .030 - .006 * np.sin(a * 3)) - .018); d = smin(d, band, .004); d = smax(d, -limb(q, (0, -.2, .02), (0, .02, .005), .126, .118), .008); return smax(d, -np.linalg.norm((p - WICK) * V(1, .4, 1), axis=1) + .072 + .03 * (noise(p, 30, 8) - .5), .006)
def poppy(p): c = HAT + V(-.115, .055, .135); q = p - c; ax = norm(V(-.55, .40, .75)); h = q @ ax; o, w = frame(ax, V(0, 1, 0)); a = np.arctan2(q @ o, q @ w); r = np.linalg.norm(q - h[:, None] * ax, axis=1); return np.minimum(np.maximum(np.abs(h - 4.5 * r * r + .012 * np.sin(a * 4)) - .0055, r - .050 - .008 * np.sin(a * 4 + 1)) * .8, ball(p, c + ax * .010, (.014,) * 3))
def straw(c, d, n, length, spread, base, seed, r=.0085, droop=0.0):
    """A stuffed end: a ribbed core and the stalks that have come out of it."""
    c, d = V(*c), norm(V(*d)); o, w = frame(d, V(.3, .2, .93)); g = np.random.default_rng(seed); L = []
    for i in range(n): a, k = g.uniform(0, 2 * np.pi), np.sqrt((i + .5) / n); u = o * np.cos(a) + w * np.sin(a); l = length * g.uniform(.65, 1.05); s0 = c + u * base * k; e = s0 + norm(d + u * spread * k * g.uniform(.5, 1.3)) * l; m = lerp(s0, e, .55) + u * .010; L.append((s0, m, e - V(0, droop * l * .5, 0)))
    def f(p):
        v = p - c; h = v @ d; rr = v - h[:, None] * d; a = np.arctan2(rr @ o, rr @ w); q = np.linalg.norm(rr, axis=1); z = smax(q - base * (1 + h / length * spread * .7) - .007 * np.sin(a * 11 + h * 9), np.abs(h - length * .12) - length * .30, .02) * .8
        for s0, m, e in L: z = np.minimum(z, np.minimum(limb(p, s0, m, r, r), limb(p, m, e, r, r * .55)))
        return z
    P_ = np.array([q for l in L for q in l]); return f, P_.min(0) - .05, P_.max(0) + .05
def hand(p):
    """One hand that is not straw."""
    H = J['handR']; d = limb(p, H + V(.16, .004, -.020), H + V(-.005, 0, 0), .044, .034); d = smin(d, box(p, H + V(-.060, -.006, .004), (.042, .010, .036), .016), .025)
    for k, (z0, dz, l, dy) in enumerate(((.034, .30, .92, -.10), (.012, .10, 1.06, .05), (-.012, -.10, 1.0, -.06), (-.034, -.32, .84, -.18))): a = H + V(-.100, -.004, z0); b = a + V(-.070 * l, dy * .09, dz * .07); c = b + V(-.062 * l, dy * .3 - .012, dz * .05); d = smin(d, smin(limb(p, a, b, .0165, .0140), limb(p, b, c, .0145, .0095), .004) - .002 * np.sin(p[:, 0] * 200), .008)
    t = H + V(-.030, -.010, .040); d = smin(d, tube(p, [t, t + V(-.040, -.022, .046), t + V(-.082, -.050, .058)], [.019, .015, .010], .005), .010); drip = 9.
    for x, z, l in ((-.02, .01, .07), (-.075, -.02, .10), (-.12, .025, .06), (.05, -.01, .05)): drip = np.minimum(drip, limb(p, H + V(x, -.025, z), H + V(x, -.03 - l, z), .012, .006))
    return smin(d, drip, .012)
def legs(p, n):
    A, B = J['leg' + n], J['shin' + n]; e = B + V(0, -.26 if n == 'L' else -.20, 0); d = smin(limb(p, A + V(0, .04, 0), B, .098, .084), limb(p, B, e, .084, .088), .03); y = p[:, 1]; a = np.arctan2(p[:, 0] - B[0], p[:, 2] - B[2]); d = d - crease(p, y * 34 + a * 1.4, 15, .020); d = smax(d, e[1] + .035 * np.sin(a * 3) + .02 * np.sin(a * 7) - y, .006); return smax(d, -limb(p, e + V(0, .06, 0), e - V(0, .1, 0), .062, .070), .006)
pole = lambda p: tube(p, [V(0, .01, -.07), V(.004, .10, -.07), V(-.01, .55, -.072), V(.006, 1.12, -.070)], [.014, .040, .044, .040], .02) - .004 * noise(p, (40, 6, 40), 3)
def rope(p): off, a = loft(p, .020); y = p[:, 1] - 1.055 - .012 * np.sin(2 * a); d = np.hypot(off - .010, y) - .017 - .004 * np.sin(a * 60 + y * 200); o = V(.10, 1.045, .185); return np.minimum(d, np.minimum(smin(ball(p, o, (.034, .030, .026)), tube(p, [o, o + V(.02, -.12, .03), o + V(.012, -.26, .045)], [.014, .013, .017], .01), .01), tube(p, [o, o + V(-.03, -.10, .03), o + V(-.045, -.19, .04)], [.014, .013, .017], .01)))
def make():
    z = lambda q: np.zeros(len(q)); L_, R_ = J['handL'], J['handR']
    F.add(lambda p: headF(p)[0], (-.26, 1.50, -.24), (.26, 2.26, .32), .0045, 'head', 2900, 1.45, lambda q: (lambda h: np.stack([smooth(.004, -.003, h[1]), smooth(.006, -.004, h[2]) * smooth(-.003, .004, h[1]), z(q), z(q)], 1))(headF(q)))
    F.add(hat, HAT - V(.38, .16, .38), HAT + V(.38, .26, .38), .0052, 'hat', 1450, 1.0); F.add(poppy, HAT + V(-.20, -.03, .05), HAT + V(-.03, .15, .24), .0035, 'poppy', 90, .9, None, 2); F.add(coat, (-.46, .40, -.44), (.46, 1.66, .42), .0066, 'coat', 2900, .95, None, 2); F.add(under, (-.18, 1.05, -.02), (.18, 1.64, .22), .0055, 'under', 180, .7); F.add(rope, (-.28, .74, -.26), (.28, 1.14, .30), .0050, 'rope', 330, .7, None, 4)
    for n in 'LR': A, E = J['arm' + n], J['hand' + n]; F.add(lambda p: sleeve(p, n), np.minimum(A, E) - .16, np.maximum(A, E) + .16, .0056, 'sleeve' + n, 950, .95); B = J['shin' + n]; F.add(lambda p: legs(p, n), B + V(-.14, -.34, -.15), B + V(.14, .50, .15), .0055, 'leg' + n, 330, .7); f, lo, hi_ = straw(B + V(0, -.19 if n == 'L' else -.13, 0), (0, -1, .1), 9, .24, .5, .055, 9 if n == 'L' else 8); F.add(f, lo, hi_, .0045, 'strawS' + n, 300, .6, None, 9)
    F.add(hand, R_ - V(.28, .18, .14), R_ + V(.20, .10, .14), .0036, 'hand', 850, 1.1)
    for tag, a, t in (('strawL', (L_ - V(.09, 0, 0), (1, -.10, .05), 24, .34, .60, .060, 3), 760), ('strawR', (R_ + V(.15, .008, -.02), (-1, -.06, 0), 10, .16, .75, .062, 4), 300), ('strawN', (V(0, 1.585, .02), (0, .10, 1), 11, .20, 1.3, .085, 7, .0085, .5), 330), ('strawM', (V(0, 1.60, -.04), (0, .05, -1), 9, .18, 1.3, .075, 8, .0085, .5), 260), ('strawH', (V(0, .86, -.03), (0, -1, 0), 13, .36, .45, .10, 12), 380)): f, lo, hi_ = straw(*a); F.add(f, lo, hi_, .0045, tag, t, .6, None, 9)
    F.add(pole, (-.09, -.02, -.16), (.09, 1.20, .02), .0055, 'pole', 170, .7); F.add(lambda p: limb(p, V(.58, 1.480, -.02), V(1.055, 1.445, 0), .028, .024) - .003 * noise(p, (6, 40, 40), 3), (.54, 1.39, -.08), (1.10, 1.54, .06), .0050, 'bar', 60, .6)
    F.add(lambda p: limb(p, WICK - V(0, .04, 0), WICK + V(.005, .042, .003), .013, .008), WICK - .07, WICK + .07, .0035, 'wick', 30, .8); return F.keep(F.done())
def w_coat(v): y, z = v[:, 1], v[:, 2]; t = smooth(-.12, .12, z); u = 1 - smooth(.92, 1.06, y); c = 1 - smooth(1.12, 1.36, y); return F.two([t * u, (1 - t) * u, (1 - u) * c, (1 - u) * (1 - c)], ['tailF', 'tailB', 'hips', 'chest'])
def w_head(v): n = smooth(1.56, 1.63, v[:, 1]); return F.two([1 - n, n], ['neck', 'head'])
def w_hand(v): t = smooth(-.90, -.96, v[:, 0]); w = smooth(-.76, -.82, v[:, 0]); return F.two([1 - w, w * (1 - t), t], ['foreR', 'handR', 'fingR'])
def w_sleeve(n):
    s = 1 if n == 'L' else -1
    return lambda v: (lambda t: F.two([1 - t, t], ['arm' + n, 'fore' + n]))(smooth(.44, .60, v[:, 0] * s))
def w_leg(n): return lambda v: (lambda t: F.two([1 - t, t], ['leg' + n, 'shin' + n]))(smooth(J['shin' + n][1] + .06, J['shin' + n][1] - .06, v[:, 1]))
one = F.one; W = dict(head=w_head, hat=one('hat'), poppy=one('hat'), coat=w_coat, under=one('chest'), rope=one('hips'), sleeveL=w_sleeve('L'), sleeveR=w_sleeve('R'), legL=w_leg('L'), legR=w_leg('R'), strawSL=one('shinL'), strawSR=one('shinR'), hand=w_hand, strawL=one('handL'), strawR=one('foreR'), strawN=one('chest'), strawM=one('chest'), strawH=one('hay'), pole=one('pole'), bar=one('foreL'), wick=one('head'))
STRAWS = ('strawL', 'strawR', 'strawN', 'strawM', 'strawH', 'strawSL', 'strawSR')
CLAY = dict(hat=(.03, .03, .04), poppy=(.5, .05, .02), coat=(.045, .045, .055), under=(.20, .05, .03), rope=(.30, .22, .10), sleeveL=(.045, .045, .055), sleeveR=(.045, .045, .055), legL=(.15, .07, .04), legR=(.15, .07, .04), hand=(.60, .50, .36), pole=(.18, .14, .10), bar=(.18, .14, .10), wick=(.01, .01, .01), **{k: (.45, .32, .12) for k in STRAWS})
def clay(p): return CLAY[p.tag] if p.tag in CLAY else lerp(V(.33, .27, .19), V(.62, .53, .38), p.mask[:, :1]) * (1 - .95 * p.mask[:, 1:2])
def paint(M, tags):
    t = Table(M, tags, F); keep = {}
    b, p, fold = t.cloth(('head',), (.165, .125, .080), (.300, .240, .160), (.46, .39, .28), weave=2.4, seed=3, stain=.75); q = p - HC; mill = np.hypot(q[:, 0] * 1.0, q[:, 1] - .02); ink = (smooth(.010, .005, np.abs(mill - .118)) + smooth(.008, .004, np.abs(mill - .104))) * (q[:, 2] < -.02) * smooth(.35, .6, fbm(p, 20, 6)); c = lerp(t.col[b], V(.035, .045, .085), (np.clip(ink, 0, 1) * .75)[:, None]); h0, r0 = t.h[b].copy(), t.rough[b].copy(); m = t.M.mask[b]; t.wax(('head',), WICK + V(0, .02, 0), .105, 1.08, .3); w = m[:, 0]; c = c * (1 - .97 * smooth(.1, .7, m[:, 1]))[:, None]; near = smooth(.30, .0, w); t.col[b] = lerp(c, t.col[b], w[:, None]); t.rough[b] = lerp(r0, t.rough[b], w); t.h[b] = lerp(h0, t.h[b], w); t.wax(('hand',), (9, 9, 9), .1, 1.0, 1.0); bh = t.on('hand'); t.thin[bh] = np.maximum(t.thin[bh], .2)
    t.cloth(('coat', 'sleeveL', 'sleeveR'), (.016, .016, .019), (.040, .039, .044), (.155, .140, .125), weave=1.3, seed=6, stain=.5, low=.85, mud=(.105, .072, .040)); b = t.on('coat', 'sleeveL', 'sleeveR'); p = t.P[b]; lime = smooth(.72, .80, fbm(p, (16, 5, 16), 71)) * smooth(.15, .6, t.N[b][:, 1]) * smooth(1.38, 1.5, p[:, 1]); t.col[b] = lerp(t.col[b], V(.42, .40, .35), (lime * .85)[:, None])      # the crows were not afraid of him
    b = t.on('coat'); p = t.P[b]; off, a = loft(p); lap = smooth(.012, .018, off) * (p[:, 2] > 0) * smooth(1.20, 1.25, p[:, 1]) * (np.abs(p[:, 0]) < .16); t.col[b] = lerp(t.col[b], t.col[b] * 1.9 + .006, (lap * .8)[:, None])
    t.cloth(('hat',), (.013, .013, .016), (.034, .032, .035), (.150, .130, .110), weave=.4, seed=9, stain=.5); b = t.on('hat'); d = np.linalg.norm((t.P[b] - WICK) * V(1, .4, 1), axis=1); drip = smooth(.62, .70, fbm(t.P[b], (22, 22, 22), 13)) * smooth(.21, .12, d); t.col[b] = lerp(t.col[b], V(.44, .36, .24), (drip * .9)[:, None]); t.rough[b] = lerp(t.rough[b], .35, drip); t.h[b] += drip * .004; dust = smooth(.4, .95, t.N[b][:, 1]) * fbm(t.P[b], 12, 4); t.col[b] = lerp(t.col[b], V(.17, .125, .075), (dust * .42)[:, None])
    t.cloth(('under',), (.070, .020, .012), (.130, .038, .020), (.22, .10, .06), seed=5); t.cloth(('legL', 'legR'), (.060, .030, .017), (.125, .062, .034), (.22, .14, .09), seed=11); b = t.on('poppy'); t.col[b] = lerp(V(.30, .012, .006), V(.62, .045, .015), fbm(t.P[b], 40, 3)[:, None]) * lerp(.10, 1, smooth(.012, .022, np.linalg.norm(t.P[b] - (HAT + V(-.115, .055, .135)), axis=1)))[:, None]; t.rough[b] = .6; t.thin[b] = .4
    t.straw(STRAWS); t.straw(('rope',), (.17, .115, .050), (.36, .26, .125)); t.wood(('pole',), (.075, .060, .045), (.21, .17, .125), (0, 1, 0)); t.wood(('bar',), (.075, .060, .045), (.21, .17, .125), (1, 0, 0)); t.wick(WICK); return t.done()
SHOTS = [('idle', 0), ('idle', .5), ('walk', .25), ('walk', .75), ('run', .5), ('attack', .3), ('attack', .55), ('attack2', .5), ('circle', .4), ('speak', .5), ('death', .9), ('sit', .5)]
if __name__ == '__main__': tall_pictures(1.15, 2.9); run('crowman', OLD, T, make, clay, paint, W, SHOTS, tall=2.35)
