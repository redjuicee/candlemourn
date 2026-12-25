"""Harvey Tull, who has not brought it in: forty acres of a man, stooped, in his shirt, with the hat he put on to go out. python3 tools/art/hi/harvey.py [sculpt|bake|paint|poses]"""
import sys
import numpy as np
from hi import *
import wax
from pour import Flow, coat, rivers, run
from fieldhand import *
import elders
F = Hand('harvey'); J, OLD, T = F.J, F.OLD, F.T
RF, LF = J['weapon'], V(.14, 1.42, .55); D0 = norm(LF - RF); HEAD, PITCH, ROLL = V(0, 2.330, .285), 2, 4; FACE = elders.of('harvey', (0, 2.345, .262), .205, 24, 3); WICK = J['flame'] - V(0, .015, 0)
SHAFT, SB, BLADE, BB = F.scythe(RF, D0, 1.95, .70, 1.25, .175, (-.12, -.58), 1.25)
tilt = lambda p: wax.turn(p, HEAD, pitch=PITCH, roll=ROLL); RH = .165

def trunk(p, by=0.0):
    s = sym(p); d = ball(p, (0, 1.90, -.055), (.315, .245, .225)); d = smin(d, ball(p, (0, 1.62, -.110), (.255, .24, .205)), .09); d = smin(d, ball(p, (0, 1.36, -.120), (.250, .17, .205)), .07); d = smin(d, limb(s, (0, 2.055, .02), (.285, 2.015, .01), .115, .115), .06); d = smin(d, ball(p, (0, 2.02, -.13), (.24, .13, .13)), .07); return smin(d, limb(p, (0, 2.06, .03), (0, 2.13, .10), .125, .100), .05) - by
def ang(p): return np.arctan2(p[:, 0], p[:, 2] + lerp(.12, .0, smooth(1.6, 2.0, p[:, 1])))
def shirt(p):
    """Collarless, torn off at the shoulders, open at the neck."""
    y, a = p[:, 1], ang(p); d = trunk(p, .012) - crease(p, a * 7 + y * 6, 3, .020) * smooth(2.1, 1.8, y) - crease(p, y * 26 + a * 2, 5, .013) * smooth(1.75, 1.45, y) * smooth(1.30, 1.42, y); s = sym(p); hole = ball(s, (.365, 2.03, .03), (.075, .150, .130)); rag = np.abs(hole - .010 * noise(p, 40, 4)) - .012; d = np.minimum(d, smax(rag, .27 - s[:, 0], .006)); v = (np.abs(p[:, 0]) - .050 * smooth(1.80, 2.08, y) - .006); open_ = smax(v, 1.80 - y, .01); d = smax(d, -smax(smax(open_, -p[:, 2], .01), -(trunk(p) + .004), .004), .006); return d
def vest(p):
    """A waistcoat over it, open in front, its back bleached by one side of the sky."""
    y, a = p[:, 1], ang(p); edge = lerp(.36, .62, smooth(1.35, 2.0, y)) + .05 * np.sin(y * 9); front = (np.abs(a) - edge) * .28; s = sym(p); hole = ball(s, (.36, 2.00, .03), (.100, .185, .160)); low = y - 1.215 - .035 * np.cos(a * 2) - .02 * noise(p, 14, 3) - .10 * smooth(.22, .0, np.abs(np.abs(a) - .62)) * .4; off = trunk(p, .040 + .030 * smooth(1.45, 1.22, y)) - crease(p, a * 6 + y * 4, 8, .024) * smooth(1.9, 1.4, y) - crease(p, y * 22 - a * 3, 9, .016) * smooth(1.75, 1.5, y) * smooth(1.28, 1.4, y); d = np.abs(off) - .010; neck = ball(p, (0, 2.19, .10), (.165, .125, .150))
    return smax(smax(smax(smax(d, -front, .010), -hole, .012), -low, .010), -neck, .010)
def tails():
    """The shirt has come out behind."""
    n, m = 300, 60; th = np.linspace(-np.pi, np.pi, n, endpoint=False)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(1.32, 1.02, t); q = np.stack([np.sin(th) * 2 + 0 * t, np.cos(th) * 2 + 0 * t, t * .5 + 0 * th], -1); f = np.cos(th * 11 + 4 * noise(q, 1, 5)); r = lerp(.262, .335, t) + .026 * t * np.sign(f) * np.abs(f) ** .75; x = np.sin(th) * r; z = np.cos(th) * r * .88 - .12; v = np.stack([x, y + 0 * th, z], -1).reshape(-1, 3); quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]
    u = np.stack([np.sin(th) + 0 * t, np.cos(th) + 0 * t, 0 * (t + th)], -1).reshape(-1, 3); a = np.repeat(np.arctan2(np.sin(th), np.cos(th)), m, 0).ravel(); hem = 1.09 + .09 * (fbm(u, 2.6, 4, 3) - .4) + .05 * (ridge(u, 6, 6, 2) - .6) + .10 * smooth(1.2, .5, np.abs(a)); f = quads[~(v[:, 1] < hem)[quads].any(1)]; f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]]); return thick(v, f, .014, .006)
def straps(p):
    """Braces, crossed behind, and a belt with a buckle."""
    y, a = p[:, 1], ang(p); on = trunk(p, .062 + .012 * smooth(1.5, 1.3, y)); front = np.abs(np.abs(p[:, 0]) - lerp(.150, .180, smooth(1.4, 2.0, y))) - .026; back = np.minimum(np.abs(p[:, 0] - (y - 1.78) * .42) - .026, np.abs(p[:, 0] + (y - 1.78) * .42) - .026); w = np.where(p[:, 2] > -.02, front, back); br = smax(smax(np.abs(on) - .007, w, .004), 1.36 - y, .004); by = y - 1.375 - .010 * np.sin(a * 3); belt = smax(np.abs(trunk(p, .066)) - .010, np.abs(by) - .030, .006); bu = smax(np.abs(box(p, (.02, 1.375, .165), (.045, .036, .06), .010)) - .008, np.abs(p[:, 2] - .165) - .012, .003); return np.minimum(np.minimum(br, belt), bu)
def hood_():
    f = Flow((-np.pi * RH, np.pi * RH), (-.30, .30), wrap=True); a = lambda u: np.abs(u / RH); f.above(lambda u: .235 - .26 * smooth(.75, 1.7, a(u)), .010, 16, 2); f.runs(np.array([-1.28, 1.36, -1.8, 1.9]) * RH, [.07, .05, -.02, -.02], [.17, .13, .14, .17], [.016, .016, .015, .016], seed=9, root=1.4, high=.9); return f.done()
HD = hood_()
def beard(p):
    """What ran down his chin and set: a beard, ending in drops. It hangs from under the lip, whichever way his chin points."""
    d = 9.
    for x, l, r in ((-.070, .22, .023), (-.036, .33, .027), (-.002, .40, .030), (.034, .35, .027), (.068, .24, .023), (-.100, .12, .018), (.098, .14, .018)): a = FACE.at(x / .205, -.79 + .8 * (x / .205) ** 2, .60 - abs(x) * 2.4); b = a + V(x * .10, -l * .50, .030); c = a + V(-x * .25, -l, -.010); g = smin(limb(p, a, b, r * 1.10, r * .92), limb(p, b, c, r * .92, r * .42), .01); g = smin(g, ball(p, c, (r * .62, r * .85, r * .62)), .008); d = smin(d, g, .016)
    return d - .006 * (noise(p, (60, 9, 60), 5) - .5)
def headF(p):
    q = tilt(p); b = FACE.field(p); n = limb(p, (0, 2.06, .05), (0, 2.27, .200), .100, .094); sm = sym(p); n = smin(n, limb(sm, (.045, 2.03, .120), (.105, 2.27, .170), .020, .024), .03); b = smin(b, n, .04); sd, r = HD.at(np.arctan2(q[:, 0], q[:, 2] + .02) * RH, q[:, 1]); d = b - coat(sd, np.maximum(r, rivers(q, .012, 16, 3, 6)), .015, .016, .5)
    a = np.arctan2(p[:, 0] - WICK[0], p[:, 2] - WICK[2]); c = limb(p, WICK - V(0, .245, -.02), WICK - V(0, .034, 0), .098, .066) - .016 * np.maximum(noise(np.stack([a * 2.6, p[:, 1] * 5, 0 * a], 1), 1.0, 31) - .42, 0) * 2 * smooth(0, -.05, p[:, 1] - WICK[1]); c = smax(c, p[:, 1] - WICK[1] - .004 + .022 * np.sin(a + 1.) ** 2, .010); c = smax(c, -ball(p, WICK + V(0, .010, 0), (.046, .034, .046)), .008); d = smin(d, c, .022); bd = beard(p); return smin(d, bd, .010), np.maximum(np.maximum(sd, smooth(.008, -.004, bd) * .02), smooth(.014, -.004, c) * .02)
HAT = F.hat(V(0, 2.525, .075), (-27, -5), .475, .172, .150, 7, WICK, bite=2.3, hole=.074, up=1.15)          # pushed back off his forehead, as one does to look at the sky
def rag(p):
    """A red spotted handkerchief once; the sun has had it."""
    o = J['rag']; d = tube(p, [o + V(0, .06, .04), o + V(0, 0, -.02), o + V(.02, -.14, -.045), o + V(.01, -.30, -.05)], [.030, .045, .060, .040], .02); return smax(d, np.abs((p - o) @ norm(V(.15, .1, 1)) + .02 + .02 * np.sin(p[:, 0] * 60 + p[:, 1] * 12)) - .012, .008)
def nose_glow(p): return p
def make():
    z = lambda q: np.zeros(len(q)); wx = lambda sd: smooth(-.0015, .0035, sd)
    F.add(lambda p: headF(p)[0], (-.26, 1.72, .00), (.26, 2.80, .62), .0042, 'head', 4300, 1.45, lambda q: np.stack([wx(headF(q)[1]), z(q), z(q), z(q)], 1)); F.P[-1:] = elders.halves(F.P[-1], FACE, 3.8, .85)
    F.add(HAT, (-.56, 2.06, -.46), (.56, 2.96, .70), .0055, 'hat', 1900, 1.0); F.add(shirt, (-.46, 1.18, -.42), (.46, 2.22, .30), .0060, 'shirt', 1500, .75); F.add(vest, (-.46, 1.16, -.46), (.46, 2.24, .34), .0055, 'vest', 2500, 1.0); F.add(straps, (-.42, 1.28, -.46), (.42, 2.26, .32), .0050, 'straps', 1100, .75, None, 9)
    v, f = tails(); F.mesh(v, f, 'tails', 1000, .75)
    for n, c in (('L', LF), ('R', RF)):
        A, B, C = J['arm' + n], J['fore' + n], J['hand' + n]; lo = np.minimum(np.minimum(A, B), np.minimum(C, c)) - .16; hi_ = np.maximum(np.maximum(A, B), np.maximum(C, c)) + .16; g = lambda p: smin(F.forearm(p, n, 1.12, True), F.fist(p, c, D0, n, 1.42), .012); rv = lambda p: rivers(p, .012, 17, 3, 7 if n == 'L' else 12)
        F.add(lambda p: g(p) - rv(p), lo, hi_, .0050, 'arm' + n, 2150, 1.0, lambda q: np.stack([wx(rv(q) - .0045) * .9, z(q), z(q), .16 * np.ones(len(q))], 1))
        F.add(lambda p: smin(F.leg_(p, n, .150), ball(p, (0, 1.27, -.12), (.235, .15, .205)) + .012, .05) if n == 'L' else F.leg_(p, n, .150), (-.02 if n == 'L' else -.42, .10, -.36), (.42 if n == 'L' else .02, 1.44, .24), .0062, 'leg' + n, 950, .70); F.add(lambda p: F.tie_(p, n, .150), J['shin' + n] + V(-.25, -.42, -.24), J['shin' + n] + V(.25, .10, .24), .0050, 'tie' + n, 260, .6, None, 9); F.add(lambda p: F.boot_(p, n, 1.36, 1 if n == 'L' else -1), J['foot' + n] + V(-.16, -.16, -.18), J['foot' + n] + V(.16, .20, .34), .0055, 'boot' + n, 620, .75, None, 5)
    F.add(SHAFT, *SB, .0052, 'shaft', 1000, .75, None, 5); F.add(BLADE, *BB, .0050, 'blade', 700, .95); F.add(rag, J['rag'] + V(-.14, -.40, -.20), J['rag'] + V(.14, .14, .14), .0050, 'rag', 260, .7)
    F.add(lambda p: limb(p, WICK - V(0, .03, 0), WICK + V(.005, .045, .004), .013, .008), WICK - .08, WICK + .08, .004, 'wick', 30, .8); return F.keep(F.done())
def w_trunk(v): y, z = v[:, 1], v[:, 2]; t = smooth(-.24, .0, z); u = 1 - smooth(1.24, 1.38, y); a = 1 - smooth(1.42, 1.62, y); c = smooth(1.62, 1.84, y); return F.two([t * u, (1 - t) * u, (1 - u) * a, (1 - u) * (1 - a) * (1 - c), (1 - u) * (1 - a) * c], ['hemF', 'hemB', 'hips', 'spine', 'chest'])
def w_head(v):
    p = v.astype(np.float32); n = smooth(2.12, 2.26, v[:, 1] + .6 * np.maximum(v[:, 2] - .22, 0)); y0 = float(FACE.at(0, -.79, .6)[1]); bd = smooth(.012, -.002, beard(p)) * smooth(y0 + .03, y0 - .02, v[:, 1]); hang = bd * smooth(y0 - .04, y0 - .22, v[:, 1]); jaw = np.maximum(bd - hang, elders.jaw(FACE, p) * (1 - hang) * n); return F.two([(1 - n) * (1 - bd), np.maximum(n - jaw - hang, 0), jaw, hang], ['chest', 'head', 'jaw', 'beard'])
def w_legL(v): j, w = F.leg('L')(v); return j, w
one = F.one; W = dict(head=w_head, skull=w_head, hat=one('cap'), shirt=w_trunk, vest=w_trunk, straps=w_trunk, tails=w_trunk, armL=F.arm('L'), armR=F.arm('R'), legL=w_legL, legR=F.leg('R'), tieL=one('shinL'), tieR=one('shinR'), bootL=F.leg('L'), bootR=F.leg('R'), shaft=one('weapon'), blade=one('weapon'), rag=one('rag'), wick=one('head'))
CLAY = dict(hat=(.42, .29, .11), shirt=(.20, .23, .28), vest=(.07, .045, .03), straps=(.16, .09, .045), tails=(.20, .23, .28), legL=(.12, .085, .05), legR=(.12, .085, .05), tieL=(.4, .3, .1), tieR=(.4, .3, .1), bootL=(.08, .05, .03), bootR=(.08, .05, .03), shaft=(.22, .15, .09), blade=(.35, .35, .36), rag=(.18, .05, .03), wick=(.01, .01, .01))
def clay(p): return CLAY[p.tag] if p.tag in CLAY else lerp(V(.20, .14, .13), V(.55, .46, .33), np.maximum(p.mask[:, :1], p.mask[:, 3:4])) * (1 - .95 * p.mask[:, 1:2])
def paint(M, tags):
    t = Table(M, tags, F); b = t.wax(('head', 'skull'), WICK + V(0, .03, 0), .14, 1.05, .30); w = t.M.mask[b][:, 0]; c, r_, h, th, f = FACE.skin(t.P[b], t.N[b], t.M.ao[b]); t.col[b] = lerp(c, t.col[b], w[:, None]); t.rough[b] = lerp(r_, t.rough[b], w); t.h[b] = lerp(h, t.h[b], w); t.thin[b] = lerp(th, t.thin[b], w); b = t.wax(('armL', 'armR'), (9, 9, 9), .1, .82, .12); p = t.P[b]; sun = smooth(.3, .7, fbm(p, 5, 77)) * (1 - t.M.mask[b][:, 0]); t.col[b] = lerp(t.col[b], t.col[b] * V(1.25, .82, .62), (sun * .8)[:, None])                         # forty Augusts
    t.hat('hat', (.022, .028, .046)); t.cloth(('shirt', 'tails'), (.105, .115, .130), (.200, .210, .225), (.36, .36, .36), seed=3)
    b, p, fold = t.cloth(('vest',), (.030, .020, .013), (.062, .041, .025), (.150, .108, .072), weave=1.6, seed=7); chk = np.maximum(np.sin(p[:, 0] * 190 + p[:, 2] * 190), np.sin(p[:, 1] * 190)) > .93; t.col[b] = np.where(chk[:, None], t.col[b] * 2.0, t.col[b]); pt = box(p, (-.17, 1.55, -.34), (.060, .065, .10), .006); on = smooth(.004, -.002, pt); t.col[b] = lerp(t.col[b], V(.085, .075, .050) * lerp(.4, 1.3, fold)[:, None], on[:, None]); st = np.exp(-((pt + .007) / .0035) ** 2) * (np.sin((p[:, 0] + p[:, 1]) * 420) > 0); t.col[b] = lerp(t.col[b], V(.36, .30, .20), (st * .8)[:, None]); t.h[b] += on * .003
    t.cloth(('legL', 'legR'), (.052, .035, .020), (.110, .076, .044), (.200, .150, .095), seed=11, low=.62, cord=34); t.leather(('bootL', 'bootR'), (.030, .018, .011), (.070, .042, .025), (.170, .115, .070), mud=.16); b = t.leather(('straps',), (.055, .030, .015), (.130, .075, .038), (.270, .180, .100)); p = t.P[b]; bu = np.zeros(len(t.P), bool); bu[b] = np.abs(box(p, (.02, 1.375, .165), (.045, .036, .06), .010)) < .013; t.iron(bu, .3)
    t.straw(('tieL', 'tieR')); t.wood(('shaft',), (.080, .050, .028), (.235, .160, .095), D0, (RF, LF)); rf, d0, bite, side, e, L_, w_, out, back = F.sc; b = t.on('shaft'); q = (t.P - rf) @ d0; t.iron(b & (np.minimum(np.abs(q - out + .17), np.abs(q - out + .08)) < .036), .7); t.blade(); b, p, _ = t.cloth(('rag',), (.075, .028, .016), (.130, .052, .030), (.21, .11, .07), seed=5); d = smooth(.62, .48, cells(p, 26, 5)[0] / .42); t.col[b] = lerp(t.col[b], V(.30, .24, .17), (d * .6)[:, None]); t.wick(WICK)
    b = t.on('head', 'skull', 'armL', 'armR'); t.rough[b] = np.minimum(t.rough[b], .64)          # over .7 the game takes it for linen (stuff.ts)
    # sewn (needle.py), as large as he is
    import needle; W = needle.Needle(t.P, t.N, np.array(tags + [''])[M.piece], t.col, t.rough, t.h, texel(M), t.cv); big = dict(pitch=.040, long=.022, wide=.0092); W.hem(('vest',), (.26, .200, .125), .038, dark=.8, **big); W.hem(('tails',), (.40, .40, .38), .034, dark=.85, **big); W.hem(('straps',), (.40, .30, .18), .022, dark=.95, **big)
    for n, s_ in (('L', 1), ('R', -1)): W.seam(('leg' + n,), needle.round_arm(J['leg' + n], J['shin' + n], J['foot' + n], out=(s_, 0, .1)), (.24, .18, .11), **big)
    return t.done()
SHOTS = [('idle', 0), ('walk', .25), ('run', .5), ('attack', .3), ('attack', .55), ('attack2', .5), ('reach', .5), ('stuck', .5), ('circle', .4), ('frenzy', .4), ('kneel', .8), ('sit', .5)]
if __name__ == '__main__': tall_pictures(1.42, 3.5); run('harvey', OLD, T, make, clay, paint, W, SHOTS, tall=2.9)
