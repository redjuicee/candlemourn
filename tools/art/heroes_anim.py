"""How the Ringer, the Sexton, the Teller and the Bidder move. What everybody does alike (stand, walk, run, step, drink, stagger, fall)
is the Mourner's own clip bent to their build; what a skill does is their own, and lasts as long as the game says (TIMES)."""
import copy, math, os, sys
import numpy as np
import mourner_anim as MA
from mourner_anim import H, arc, REPO
from lib import rig as rg
from lib.rig import V, Clip, smooth, lerp, norm, gait

sin, cos, pi = math.sin, math.cos, math.pi
WEAPON = ('W', 'C')

def hers(): return {c.name: c for c in MA.clips()}

def bent(c, add=None, put=None, wide=0., turn=None, length=None, contact=None, func=None, wind=None, scale=None):
    """Her clip in another body: `add` is added to channels in every key, `put` replaces them, feet stand `wide` further apart; length and contact retime it."""
    c = copy.copy(c); keys = []; seen = set(); add = add or {}; put = put or {}
    for t, p in c.keys:
        q = dict(p)
        for k, v in put.items():
            if k in WEAPON: 
                if 'W' in q or 'C' in q: q.pop('W', None); q.pop('C', None); q[k] = v
            elif k in q or not keys: q[k] = v
        for k, v in (scale or {}).items():
            if k in q: q[k] = np.asarray(q[k], float) * v
        for k, v in add.items():
            if k in q or not keys: q[k] = np.asarray(q.get(k, V(0, 0, 0)), float) + np.asarray(v, float)
        for k, s in (('fL', 1), ('fR', -1)):
            if k in q: q[k] = np.asarray(q[k], float) + V(s * wide, 0, 0, 0, 0)
        if c.contact and (contact or length):
            L = length or c.length; C = contact or c.contact * L / c.length; t = t / c.contact * C if t <= c.contact else C + (t - c.contact) / (c.length - c.contact) * (L - C)
        elif length: t = t * length / c.length
        keys.append((t, q))
    f0, k0 = c.func, (c.length / length if length else 1.)
    if f0 or func:
        def both(t, P):
            if f0: P = f0(t * k0, P) or P
            if wide and f0 and c.loop and c.name != 'idle': P['fL'] = P['fL'] + V(wide, 0, 0, 0, 0); P['fR'] = P['fR'] - V(wide, 0, 0, 0, 0)
            return (func(t, P) or P) if func else P
        c.func = both
    if c.contact and (contact or length): c.contact = contact or c.contact * length / c.length
    if length: c.length = length
    c.keys = keys
    if wind is not None: c.wind = wind
    return c

def stance(**k): return {**dict(fL=(.17, 0, .22, 0, 14), fR=(-.19, 0, -.20, 0, -32), lw=1, gR=-.22, gL=-.60, ebR=(-.7, -.5, -.3), ebL=(.75, -.45, -.3), eL=(0, 0, 0), knL=.15, knR=.2), **k}
def B(h=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), **k): return dict(hips=h, hipsR=hr, spine=sp, chest=ch, neck=nk, head=hd, **k)

def slam(name, T, up, down, wide=0., low=0., start=None, step=.30, end=None, g=-.22, gl=-.60, over=(-.10, 1.82, .02), od=(0, .55, -.83), **k):
    """Over the head and down in front of the feet."""
    C = T * .4; st = stance(gR=g, gL=gl); s = lambda x: x * C / .34; w = V(wide, 0, 0, 0, 0)
    return Clip(name, T, [
        (0, {**st, **B((-.04, -.09, .06), (7, -26, -3), (5, -14, 3), (4, -18, 3), (0, 16, 0), (0, 22, 0)), 'fL': V(.18, 0, .30, 10, 20) + w, 'fR': V(-.19, 0, .02, 0, -20) - w, 'W': start or arc(-100, 24, (-.42, 1.16, .06), 1, g, 0)}),
        (s(.13), dict(**B((-.04, -.02, -.02), (-2, -26, -4), (-3, -12, 3), (-6, -14, 5), (3, 16, 0), (6, 20, 0)), fL=V(.18, .06, .28, 14, 14) + w, W=H((-.30, 1.55, -.04), (-.45, .72, -.50), (.3, .5, .8), g))),
        (s(.235), dict(**B((0, .035, .03), (-11, -6, 0), (-9, -3, 0), (-15, -2, 0), (6, 2, 0), (10, 2, 0)), fL=V(.18, .17, step + .10, 6, 8) + w, fR=V(-.18, 0, -.08, 30, -22) - w, W=H(over, od, (0, -od[2], od[1]), g))),
        (s(.285), dict(**B((0, -.05, .14), (6, 0, 0), (4, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0)), fL=V(.18, .05, step + .28, -8, 8) + w, W=H((-.08, 1.62, .50), (0, .80, .60), (0, -.60, .80), g))),
        (C, dict(**B((0, -.27 + low, .26), (30, 2, 0), (16, 1, 0), (12, 2, 0), (-13, 0, 0), (-16, 0, 0)), fL=V(.18, 0, step + .32, 0, 8) + w, fR=V(-.18, 0, -.10, 54, -14) - w, W=H(*down, g))),
        (C + (T - C) * .12, dict(hips=(0, -.29 + low, .27), hipsR=(32, 2, 0), W=H(V(*down[0]) + V(0, .035, -.01), norm(V(*down[1])) + V(0, .05, 0), down[2], g))),
        (C + (T - C) * .42, dict(hips=(0, -.275 + low, .255), hipsR=(30, 1, 0), W=H(V(*down[0]) + V(0, .01, 0), down[1], down[2], g))),
        (T, end or dict(**B((-.02, -.09, .08), (8, -14, -1), (6, -6, 1), (5, -8, 1), (-1, 9, 0), (0, 12, 0)), fL=V(.18, 0, .34, 0, 12) + w, fR=V(-.18, 0, -.06, 14, -22) - w, W=arc(-62, 26, (-.22, 1.08, .30), 1, g, 0)))], contact=C, **k)

def chop(c, T, wide, low, g, gl, pitch=0., lift=0.):
    """Her level cuts for something that weighs three times as much: deeper in the knees, more of the back in it, and it carries them round."""
    c = bent(c, length=T, contact=T * .4, wide=wide, add=dict(hips=(0, low, 0), spine=(3, 0, 0), chest=(3, 0, 0), head=(-5, 0, 0)), scale=dict(hipsR=V(1.15, 1.15, 1.3), spine=V(1, 1.25, 1.3), chest=V(1, 1.2, 1.3)))
    for _, p in c.keys:
        if 'W' in p: o, d, s = p['W']; h = o + d * -.22; d = norm(d + V(0, pitch, 0)); p['W'] = H(h + V(0, lift, 0), d, s, g)
        p['gR'] = g
        if 'gL' in p: p['gL'] = gl
    c.keys[0][1]['gL'] = gl; return c

def hold(t0, pose): return (t0, pose)

# ------------------------------------------------------------------------------------------------ the Ringer: slow to start and slower to stop

def ringer():
    m = hers(); C = []; W = .055; heavy = dict(hips=(0, -.035, 0), spine=(3, 0, 0), chest=(4, 0, 0), head=(-5, 0, 0)); up = lambda y, x=-.50, z=.20, g=.12: H((x, y, z), (-.10, 1, .02), (-.93, 0, .36), g)
    C.append(bent(m['idle'], heavy, dict(W=up(1.08), gR=.12, aL=(.42, -.36, .10)), W, scale=dict(hipsR=V(1, .6, .5)))); idle = dict(C[0].keys[0][1])
    shoulder = dict(C=H((-.225, -.10, .30), (-.40, .60, -.69), (-.85, -.2, .3), -.30), gR=-.30, aL=(.40, -.36, .04))
    C.append(bent(m['walk'], heavy, shoulder, W)); C.append(bent(m['run'], dict(hips=(0, .005, 0), hipsR=(-3, 0, 0), spine=(1, 0, 0), chest=(1, 0, 0), head=(3, 0, 0)), dict(C=H((-.26, -.14, .27), (-.45, .50, -.74), (-.85, -.2, .3), -.30), gR=-.30, aL=(.42, -.24, .12)), W * .6))
    C.append(chop(m['reap1'], .60, W, -.03, -.16, -.62, .04)); C.append(chop(m['reap2'], .60, W, -.03, -.16, -.62, .04))
    C.append(slam('reap3', .85, None, ((-.05, .84, .78), (.02, -.36, .93), (0, -.93, -.36)), W, start=arc(-118, 20, (-.50, 1.14, .04), 1, -.16, 0), g=-.16, gl=-.60))
    # Peal: the whole pole is thrown up and caught, and the floor rings
    two = stance(gR=.02, gL=.30, ebL=(.85, -.4, -.2), ebR=(-.85, -.4, -.2)); pole = lambda y, z=.36, lean=0.: H((-.13, y, z), (-.02, 1, lean), (-.95, 0, .3), .02); f = dict(fL=(.27, 0, .14, 0, 24), fR=(-.27, 0, -.06, 0, -26))
    C.append(Clip('lance', .8, [
        (0, {**two, **f, **B((0, -.06, 0), (5, -6, 0), (5, -3, 0), (6, -3, 0), (3, 4, 0), (4, 5, 0)), 'W': pole(1.12)}),
        (.12, dict(**B((0, -.19, -.01), (15, 0, 0), (12, 0, 0), (12, 0, 0), (6, 0, 0), (8, 0, 0)), W=pole(1.06, .36, .02))),
        (.24, dict(**B((0, .045, .02), (-6, 0, 0), (-9, 0, 0), (-13, 0, 0), (-4, 0, 0), (-8, 0, 0)), fL=(.27, 0, .14, 32, 22), fR=(-.27, 0, -.06, 32, -24), W=pole(1.60, .30, -.02))),
        (.32, dict(**B((0, -.21, .04), (9, 0, 0), (0, 0, 0), (-7, 0, 0), (-6, 0, 0), (-9, 0, 0)), fL=(.30, 0, .16, 0, 26), fR=(-.30, 0, -.08, 0, -28), W=pole(1.05, .42, .02))),
        (.40, dict(**B((0, -.17, .02), (2, 0, 0), (-7, 0, 0), (-15, 0, 0), (-10, 0, 0), (-15, 0, 0)), W=pole(1.06, .41, .03))),
        (.60, dict(hips=(0, -.15, .02), W=pole(1.055, .40, .03))), (.80, dict(**B((0, -.07, 0), (5, -4, 0), (5, -2, 0), (6, -2, 0), (3, 3, 0), (0, 4, 0)), **f, W=pole(1.10)))], contact=.32, world=True)); C[-1].burst = .32
    # Passing Bell: one long pull on a rope nobody else can see
    C.append(Clip('censer', .7, [
        (0, {**idle, **f, 'gR': .12}), (.13, dict(**B((-.01, .03, 0), (-5, 0, 0), (-6, 0, -3), (-9, 2, -5), (-6, 2, 0), (-14, 4, 0)), fL=(.27, 0, .16, 26, 20), LW=(.17, 1.96, .26), ebL=(.8, .3, .1), eL=(-60, 0, 0))),
        (.28, dict(**B((.02, -.21, .10), (24, 6, 0), (14, 4, 2), (12, 5, 3), (-6, -3, 0), (-4, -4, 0)), fL=(.27, 0, .20, 0, 16), LW=(.13, .86, .42), ebL=(.85, -.3, -.4), eL=(-10, 0, 0))),
        (.40, dict(hips=(.02, -.22, .10), LW=(.14, .82, .42))), (.70, {**idle, **f, 'gR': .12, 'LW': (.42, .92, .22)})], contact=.28, world=True))
    # Half-Muffled: the bell held in both arms like a child, and on he goes
    hug = dict(**B((0, -.13, .02), (13, 0, 0), (10, 4, 0), (12, 6, -3), (6, -2, 0), (2, -4, -6)), C=H((-.20, -.22, .30), (.74, .66, .08), (-.6, .7, .3), .16), gR=.16, gL=.62, lw=1, ebR=(-.8, -.5, -.1), ebL=(.8, -.6, .1), knL=.1, knR=.1)
    def tread(t, P):
        a = 2 * pi * t / .66; P['fL'] = gait(t / .66, .46, .34, -.40, .14, strike=-10, toeoff=44, fold=52, x=.16, yaw=10); P['fR'] = gait(t / .66 + .5, .46, .34, -.40, .14, strike=-10, toeoff=44, fold=52, x=-.16, yaw=-10); P['hips'] = P['hips'] + V(.028 * sin(a), -.018 * cos(2 * a - 1.6), 0); P['hipsR'] = P['hipsR'] + V(0, -9 * cos(a), -4 * sin(a)); P['chest'] = P['chest'] + V(0, 7 * cos(a), 3 * sin(a)); return P
    C.append(Clip('snuff', .66, [(0, hug), (.66, {})], True, tread, wind=(0, 0, -3)))
    # Sally: the bell goes first
    ram = dict(**B((0, -.15, .06), (30, -6, 0), (14, -4, 0), (10, -5, 0), (-16, 6, 0), (-24, 8, 0)), C=H((-.13, -.24, .13), (.12, .72, .69), (-.4, .6, -.7), -.30), gR=-.30, gL=-.02, lw=1, ebR=(-.7, .1, -.8), ebL=(.8, -.5, .1), knL=.05, knR=.05)
    def rush(t, P):
        T = .46; a = 2 * pi * t / T; P['fL'] = gait(t / T, .32, .42, -.62, .30, strike=-8, toeoff=60, fold=88, x=.12, yaw=5); P['fR'] = gait(t / T + .5, .32, .42, -.62, .30, strike=-8, toeoff=60, fold=88, x=-.12, yaw=-5); P['hips'] = P['hips'] + V(.014 * sin(a), -.03 * cos(2 * a - 2), 0); P['hipsR'] = P['hipsR'] + V(0, -10 * cos(a), -4 * sin(a)); P['chest'] = P['chest'] + V(0, 9 * cos(a), 3 * sin(a)); return P
    C.append(Clip('vigil', .46, [(0, ram), (.46, {})], True, rush, wind=(0, .4, -8)))
    # Nine Tailors: nine strokes, four tenths of a second each, walking all the while
    toll = {**two, **B((0, -.11, .03), (8, 0, 0), (3, 0, 0), (-2, 0, 0), (0, 0, 0), (0, 0, 0)), 'W': pole(1.05, .40, .02), 'lw': 1, 'fL': (.22, 0, 0, 0, 18), 'fR': (-.22, 0, 0, 0, -18)}
    def nine(t, P):
        i = min(8, int(t / .4 + 1e-6)); u = t / .4 - i; big = 1.35 if i == 8 else 1.; h = rg.pchip([0, .20, .30, .40, .52, 1], [[.05], [.20 * big], [.18 * big], [0], [.028], [.05]], u)[0]; a = 2 * pi * t / 1.2; k = h / .2
        P['fL'] = gait(t / .8 - .1, .62, .17, -.17, .07, x=.22, yaw=18); P['fR'] = gait(t / .8 + .4, .62, .17, -.17, .07, x=-.22, yaw=-18); d = V(.05 * sin(a), 1, .05 * cos(a)); P['hips'] = V(.02 * sin(a), -.15 + .13 * k, .03); P['hipsR'] = V(12 - 14 * k, 16 * sin(a), 3 * cos(a)); P['spine'] = V(5 - 9 * k, 7 * sin(a), 0); P['chest'] = V(1 - 13 * k, 8 * sin(a), 0); P['head'] = V(-3 - 6 * k, -12 * sin(a), 0)
        R, X = nine.bp.spine_fk({**nine.bp.default, **P}); w = pole(1.05 + 1.6 * h, .42 - .06 * k); P['wp'] = R['chest'].T @ (w[0] - X['chest']); P['wq'] = rg.mat_quat(R['chest'].T @ rg.frame(d, w[2])); return P
    c = Clip('dawnfall', 3.6, [(0, toll), (3.6, {})], True, nine); c.needs = nine; c.contact = .16; C.append(c)
    C.append(bent(m['dash'], heavy, dict(C=H((-.30, -.22, .05), (-.35, .35, -.87), (-.85, -.3, .2), -.20), aL=(.40, -.22, .16)), W * .5)); C.append(bent(m['drink'], heavy, dict(W=up(1.08), gR=.12), W)); C.append(bent(m['hit'], heavy, dict(W=arc(-30, 62, (-.26, 1.14, .24), 1, -.05), gL=-.24), W, scale=dict(hipsR=.7, chest=.7)))
    C.append(fall(m, heavy, W)); return C

def fall(m, add, wide, g=None):
    """Down on both knees, and there they stay: nobody she went in for ever fell on their face at a bedside."""
    return bent(m['death'], {k: V(*v) * .6 for k, v in add.items() if k != 'hips'}, None, wide * .5)

# ------------------------------------------------------------------------------------------------ the Sexton: bent from forty years of it, and quick with the one tool

def sexton():
    m = hers(); C = []; W = .035; stoop = dict(hips=(0, -.055, -.03), hipsR=(6, 0, 0), spine=(11, 0, 0), chest=(13, 0, 0), neck=(-4, 0, 0), head=(-14, 0, 0)); half = {k: V(*v) * .5 for k, v in stoop.items()}
    C.append(bent(m['idle'], stoop, dict(W=H((-.42, 1.12, .30), (.0, -1, .02), (-1, 0, .12), -.07), gR=-.07, LW=(.13, 1.02, .30), eL=(0, 0, 0), ebR=(-.8, -.4, -.3), ebL=(.8, -.45, -.3)), W)); C[-1].keys[0][1].pop('aL', None); idle = dict(C[0].keys[0][1])
    shoulder = dict(C=H((-.21, -.16, .30), (-.36, .44, -.82), (-.9, -.2, .3), -.36), gR=-.36, aL=(.31, -.38, .10))
    C.append(bent(m['walk'], stoop, shoulder, W)); C.append(bent(m['run'], dict(hips=(0, .01, 0), spine=(5, 0, 0), chest=(7, 0, 0), head=(-8, 0, 0)), dict(C=H((-.30, -.30, .10), (-.30, .20, -.93), (-.85, -.3, .2), -.15), gR=-.15), W * .5))
    C.append(chop(m['reap1'], .52, W, -.04, -.12, -.66, -.06, -.06)); C.append(chop(m['reap2'], .52, W, -.04, -.12, -.66, -.06, -.06))
    dig = stance(gR=-.20, gL=-.44, ebR=(-.85, -.3, -.3), ebL=(.85, -.3, -.3)); D = lambda y, z, lean=.06, x=-.13, side=.10: H((x, y - .16, z), norm(V(side, -1, lean)), (-1, -side, 0), -.20)   # `side`: the handle leans out past the brim of the hat
    def driven(name, T, tail, c=None):
        c = T * .4; return Clip(name, T, [
            (0, {**dig, **B((-.02, -.08, .0), (4, -8, 0), (7, -4, 0), (8, -4, 0), (-4, 4, 0), (-14, 6, 0)), 'fL': (.16, 0, .24, 0, 12), 'fR': (-.19, 0, -.16, 0, -24), 'W': D(1.36, .52, -.16, -.17, .16)}),
            (c * .55, dict(**B((-.02, .03, .0), (-4, -6, 0), (-4, -3, 0), (-6, -3, 0), (2, 4, 0), (4, 5, 0)), fL=(.10, .34, .34, 6, 4), W=D(1.60, .50, -.10, -.16, .16))),
            (c, dict(**B((0, -.21, .10), (17, 0, 0), (13, 0, 0), (13, 0, 0), (-8, 0, 0), (-24, 0, 0)), fL=(.02, .13, .52, 0, 2), fR=(-.18, 0, -.18, 34, -18), W=D(1.17, .60, -.10)))] + tail(T, c), contact=c)
    ready = lambda T: (T, {**B((-.02, -.09, .0), (4, -8, 0), (7, -4, 0), (8, -4, 0), (-4, 4, 0), (-14, 6, 0)), 'fL': (.17, 0, .26, 0, 12), 'fR': (-.19, 0, -.16, 6, -24), 'W': D(1.34, .52, -.16, -.17, .16)})
    C.append(driven('reap3', .72, lambda T, c: [(c + .05, dict(hips=(0, -.20, .17), W=D(1.15, .60, -.10))), (c + .18, dict(hips=(0, -.18, .16))), ready(T)]))
    # Spadeful: under it, and away
    sc = stance(gR=.02, gL=-.42, ebR=(-.8, -.45, -.1), ebL=(.8, .1, -.4)); X = (-1, 0, 0)
    C.append(Clip('lance', .60, [
        (0, {**sc, **B((-.02, -.10, -.02), (12, -20, 0), (11, -10, 0), (12, -12, 0), (-2, 12, 0), (-8, 18, 0)), 'fL': (.16, 0, .30, 0, 10), 'fR': (-.19, 0, -.20, 0, -34), 'W': H((-.26, .86, .22), (-.10, -.42, .90), X, .02)}),
        (.12, dict(**B((-.04, -.25, -.03), (28, -26, 0), (17, -12, 0), (15, -14, 0), (-8, 16, 0), (-20, 22, 0)), W=H((-.26, .56, .18), (-.16, -.38, .90), X, .02))),
        (.18, dict(**B((.0, -.24, .10), (28, -8, 0), (15, -2, 0), (13, -4, 0), (-9, 4, 0), (-20, 6, 0)), fL=(.17, .02, .46, -8, 8), W=H((-.14, .60, .44), (-.02, -.24, .97), X, .02))),
        (.24, dict(**B((.03, -.10, .19), (10, 12, 0), (5, 8, 0), (3, 10, 0), (-4, -8, 0), (-6, -10, 0)), fL=(.17, 0, .48, 0, 8), fR=(-.18, 0, -.18, 38, -20), W=H((-.03, 1.12, .60), (.06, .22, .97), X, .02))),
        (.32, dict(**B((.04, -.05, .19), (3, 20, 0), (-2, 12, 0), (-5, 14, 0), (0, -12, 0), (2, -14, 0)), W=H((.03, 1.38, .50), (.20, .62, .76), X, .02))),
        (.60, dict(**B((-.01, -.09, .06), (11, -6, 0), (10, -3, 0), (12, -4, 0), (-2, 6, 0), (-8, 8, 0)), fL=(.17, 0, .30, 0, 10), fR=(-.19, 0, -.18, 6, -28), W=H((-.18, .98, .32), (-.04, -.05, 1), X, .02)))], contact=.24))
    # Open Grave: in to the shoulder, and the floor comes up on the blade
    C.append(driven('censer', .85, lambda T, c: [(c + .06, dict(hips=(0, -.21, .17), W=D(1.12, .60, -.10))), (c + .22, dict(**B((-.01, -.24, -.02), (26, -6, 0), (15, -4, 0), (12, -5, 0), (-6, 4, 0), (-10, 6, 0)), fL=(.17, 0, .40, 0, 10), fR=(-.19, 0, -.18, 0, -24), W=H((-.14, .74, .34), (0, -.42, .91), X, -.30), gR=-.30)), (c + .34, dict(**B((-.02, -.13, .0), (12, -10, 0), (8, -6, 0), (6, -8, 0)), W=H((-.18, 1.00, .36), (-.10, -.05, 1), X, -.30))), ready(T)]))
    # Headstone: hauled up out of the ground with one hand
    side = dict(W=H((-.40, 1.10, .22), (.0, -1, .02), (-.9, 0, .4), -.36), gR=-.36, lw=0)
    C.append(Clip('snuff', .75, [
        (0, {**idle, **side, 'LW': (.30, .95, .30)}), (.15, dict(**B((.03, -.36, .10), (32, 6, 0), (20, 4, 0), (18, 6, -3), (-6, -4, 0), (-14, -4, 0)), fL=(.20, 0, .32, 0, 18), fR=(-.20, 0, -.20, 36, -20), LW=(.12, .28, .56), eL=(-40, 0, 0), ebL=(.9, -.1, -.4), W=H((-.42, 1.02, .24), (.0, -1, .06), (-.9, 0, .4), -.44), gR=-.44)),
        (.30, dict(**B((-.01, .015, .03), (-7, -6, 0), (-6, -4, 0), (-9, -6, 3), (0, 6, 0), (-4, 8, 0)), fR=(-.20, 0, -.16, 16, -20), LW=(.24, 1.80, .34), eL=(30, 0, 0), ebL=(.95, -.2, -.2))), (.42, dict(hips=(-.01, .0, .03), LW=(.25, 1.82, .33))), (.75, {**idle, **side, 'LW': (.32, 1.02, .28), 'eL': (0, 0, 0)})], contact=.30))
    C.append(slam('vigil', .75, None, ((-.05, .66, .74), (.01, -.40, .92), X), W, low=-.03, start=arc(-90, 30, (-.40, 1.10, .06), 1, -.20, 0), g=-.20, gl=-.66))
    # Fill Them In: the whole floor pressed shut under the shaft
    lay = lambda y, z, tip=0.: H((-.36, y, z), (1, tip, 0), (0, 0, 1), -.34)
    C.append(Clip('dawnfall', 1.2, [
        (0, {**idle, 'W': lay(.96, .34), 'gR': -.34, 'gL': .34, 'fL': (.22, 0, .12, 0, 22), 'fR': (-.22, 0, -.06, 0, -22)}),
        (.16, dict(**B((0, -.20, .0), (24, 0, 0), (17, 0, 0), (16, 0, 0), (-4, 0, 0), (-6, 0, 0)), W=lay(.70, .40), ebL=(.8, .2, -.5), ebR=(-.8, .2, -.5))),
        (.34, dict(**B((0, .045, .0), (-9, 0, 0), (-9, 0, 0), (-13, 0, 0), (-4, 0, 0), (-10, 0, 0)), fL=(.22, 0, .12, 34, 20), fR=(-.22, 0, -.06, 34, -20), W=lay(1.90, .10))),
        (.40, dict(hips=(0, .05, .02), W=lay(1.92, .14))),
        (.48, dict(**B((0, -.50, .10), (38, 0, 0), (22, 0, 0), (20, 0, 0), (-12, 0, 0), (-24, 0, 0)), fL=(.27, 0, .20, 0, 26), fR=(-.27, 0, -.14, 40, -24), W=lay(.30, .66), knL=.35, knR=.35)),
        (.56, dict(hips=(0, -.53, .10), W=lay(.26, .67))), (.86, dict(hips=(0, -.51, .10), W=lay(.27, .67))),
        (1.2, {**idle, 'W': lay(.98, .38), 'gL': .34, 'gR': -.34})], contact=.48, world=True)); C[-1].burst = .48
    # Go Under: the game lowers him through the floor and brings him up again; he only makes himself narrow, the spade straight up over him
    K = []
    for t, d in ((0, 0), (.10, 1.), (.24, 1.), (.32, 0)): K.append((t, {**B((0, -.06 - .04 * d, 0), (8 - 4 * d, 0, 0), (12 - 10 * d, 0, 0), (13 - 11 * d, 0, 0), (-4, 0, 0), (-10 * d, 0, 0)), 'W': H((-.10, 1.02 + .30 * d, .36 - .06 * d), (.02, -1, .06), (-.9, 0, .4), -.20), 'gR': -.20, 'gL': -.44, 'lw': 1, 'fL': (.12, .10 * d, .10 - .08 * d, 40 * d, 10), 'fR': (-.12, .04 * d, -.12 + .10 * d, 50 * d, -10), 'ebR': (-.85, -.3, -.2), 'ebL': (.85, -.3, -.2)}))
    C.append(Clip('dash', .32, K, contact=.10))
    C.append(bent(m['drink'], half, side, W)); C.append(bent(m['hit'], half, dict(W=arc(-20, -30, (-.24, 1.12, .24), 1, -.20), gR=-.20, gL=-.52), W)); last = bent(m['death'], {k: v * .4 for k, v in half.items() if k != 'hips'}, None, W * .5); g = .3
    for _, p in last.keys:   # she lets the hook sink head up; his blade is on the floor already
        g = float(p.get('gR', g))
        if 'W' in p: o, d, s_ = p['W']; p['W'] = H(o + d * g, -d, s_, -.07 if d[1] > .5 else -.20); p['gR'] = -.07 if d[1] > .5 else -.20
    C.append(last); return C

# ------------------------------------------------------------------------------------------------ the Teller: small neat movements, as anybody learns who works among bees

def teller():
    m = hers(); C = []; W = -.02; easy = dict(hips=(0, -.01, 0), chest=(-2, 0, 0)); one = dict(lw=0, gR=0., ebR=(-.75, -.6, -.1), ebL=(.75, -.4, -.5), eL=(0, 0, 0)); cane = dict(W=H((-.42, 1.06, .24), (-.22, .96, .10), (-.8, 0, .6), 0.), gR=0.)
    C.append(bent(m['idle'], easy, {**cane, 'aL': (.27, -.34, .20)}, W)); idle = dict(C[0].keys[0][1])
    C.append(bent(m['walk'], {**easy, 'hips': (0, -.03, 0)}, dict(C=H((-.36, -.34, .16), (-.12, .90, .36), (-.7, 0, .7), 0.), gR=0., aL=(.29, -.35, .05)), W)); C.append(bent(m['run'], dict(hips=(0, -.015, 0), hipsR=(-3, 0, 0), spine=(-2, 0, 0), chest=(-2, 0, 0)), dict(C=H((-.36, -.32, .02), (-.30, .16, -.94), (-.8, -.3, .3), 0.), gR=0.), W))
    legs = dict(fL=(.13, 0, .20, 0, 12), fR=(-.15, 0, -.16, 0, -28)); rest = (.27, 1.02, .22)
    C.append(Clip('reap1', .50, [
        (0, {**one, **legs, **B((-.03, -.04, -.02), (2, -22, -2), (3, -10, 2), (0, -14, 2), (0, 14, 0), (2, 20, 0)), 'W': arc(-60, 50, (-.42, 1.12, .06), 1, 0), 'LW': rest}),
        (.09, dict(**B((-.05, -.05, -.05), (0, -32, -3), (0, -14, 3), (-3, -20, 4), (0, 20, 0), (3, 28, 0)), W=arc(-95, 62, (-.46, 1.26, -.10), 1, 0), LW=(.24, 1.10, .30))),
        (.20, dict(**B((.02, -.07, .07), (7, 8, 1), (5, 6, -1), (4, 8, -2), (-3, -6, 0), (-4, -8, 0)), fL=(.13, 0, .32, 0, 10), fR=(-.15, 0, -.16, 26, -22), W=arc(4, 4, (-.10, 1.28, .56), 1, 0, 0), LW=(.34, .98, -.02))),
        (.28, dict(**B((.03, -.06, .07), (6, 16, 1), (4, 10, -2), (3, 14, -3), (-2, -14, 0), (-3, -18, 0)), W=arc(42, 14, (.06, 1.22, .50), 1, 0), LW=(.36, 1.0, -.06))), (.50, dict(**B((.0, -.04, .02), (3, 4, 0), (3, 3, 0), (2, 4, 0), (0, -4, 0), (0, -6, 0)), W=arc(48, 40, (-.02, 1.14, .36), 1, 0), LW=rest, fR=(-.15, 0, -.14, 8, -26)))], contact=.20))
    C.append(Clip('reap2', .50, [
        (0, {**one, **legs, **B((.0, -.04, .02), (3, 6, 0), (3, 4, 0), (2, 6, 0), (0, -4, 0), (0, -8, 0)), 'W': arc(48, 40, (-.02, 1.14, .36), -1, 0), 'LW': rest}),
        (.09, dict(**B((.03, -.05, -.01), (1, 24, 2), (1, 14, -2), (-2, 18, -3), (0, -14, 0), (2, -22, 0)), W=arc(100, 58, (.08, 1.30, .22), -1, 0), LW=(.34, .92, .0))),
        (.20, dict(**B((-.02, -.07, .07), (7, -8, -1), (5, -6, 1), (4, -8, 2), (-3, 6, 0), (-4, 8, 0)), fL=(.13, 0, .30, 0, 10), fR=(-.15, 0, -.16, 22, -22), W=arc(-4, 4, (-.14, 1.28, .56), -1, 0), LW=(.26, 1.10, .26))),
        (.28, dict(**B((-.04, -.06, .06), (6, -18, -1), (4, -10, 2), (3, -14, 3), (-2, 14, 0), (-3, 18, 0)), W=arc(-52, 14, (-.36, 1.22, .40), -1, 0))), (.50, dict(**B((-.03, -.04, .0), (3, -16, 0), (3, -8, 0), (1, -10, 0), (0, 10, 0), (0, 14, 0)), W=arc(-56, 44, (-.40, 1.14, .14), -1, 0), LW=rest, fR=(-.15, 0, -.16, 6, -26)))], contact=.20))
    C.append(Clip('reap3', .65, [
        (0, {**one, **legs, **B((-.03, -.04, .0), (3, -16, 0), (3, -8, 0), (1, -10, 0), (0, 10, 0), (0, 14, 0)), 'W': arc(-56, 44, (-.40, 1.14, .14), 1, 0), 'LW': rest}),
        (.14, dict(**B((0, .02, -.05), (-6, -6, 0), (-8, -3, 0), (-13, -4, 0), (2, 4, 0), (4, 5, 0)), fL=(.13, .09, .22, 10, 10), W=H((-.32, 1.76, -.02), (-.18, .86, -.47), (0, .5, .86), 0), LW=(.34, 1.72, -.04), ebL=(.9, .1, -.2))),
        (.26, dict(**B((0, -.13, .17), (17, 0, 0), (10, 0, 0), (9, 0, 0), (-8, 0, 0), (-12, 0, 0)), fL=(.13, 0, .48, 0, 8), fR=(-.15, 0, -.16, 42, -18), W=H((-.12, 1.12, .66), (.03, .0, 1), (0, -1, 0), 0), LW=(.16, 1.10, .62), ebL=(.8, -.5, .1))),
        (.36, dict(hips=(0, -.13, .17), W=H((-.12, 1.10, .66), (.02, -.05, 1), (0, -1, 0), 0))), (.65, dict(**B((-.02, -.04, .04), (4, -12, 0), (3, -6, 0), (2, -8, 0), (0, 8, 0), (0, 11, 0)), fL=(.13, 0, .24, 0, 12), fR=(-.15, 0, -.12, 8, -26), W=arc(-50, 46, (-.38, 1.14, .18), 1, 0), LW=rest))], contact=.26))
    keyback = arc(-140, 20, (-.42, 1.02, -.02), 1, 0)
    # Smoke: a long low puff from the left hand
    C.append(Clip('lance', .55, [
        (0, {**one, **legs, **B((0, -.05, 0), (4, 10, 0), (4, 6, 0), (3, 8, 0), (0, -8, 0), (0, -12, 0)), 'W': arc(-110, 40, (-.42, 1.08, .06), 1, 0), 'LW': (.36, .98, .06)}),
        (.10, dict(**B((.03, -.11, -.05), (10, 26, 0), (7, 14, 0), (6, 18, 0), (-3, -16, 0), (-4, -26, 0)), LW=(.44, .82, -.26), ebL=(.7, .2, -.8), W=keyback)),
        (.22, dict(**B((-.01, -.10, .14), (13, -14, 0), (7, -8, 0), (5, -12, 0), (-6, 10, 0), (-9, 14, 0)), fL=(.13, 0, .42, 0, 8), fR=(-.15, 0, -.14, 30, -22), LW=(.12, 1.20, .64), eL=(-30, 0, 0), ebL=(.7, -.7, .1))),
        (.32, dict(hips=(-.02, -.09, .14), hipsR=(11, -20, 0), LW=(.02, 1.32, .60))), (.55, dict(**B((0, -.04, .02), (4, 0, 0), (3, 0, 0), (2, 0, 0), (0, 0, 0), (0, 0, 0)), **legs, LW=rest, eL=(0, 0, 0), W=arc(-70, 55, (-.42, 1.08, .16), 1, 0)))], contact=.22))
    # Skep: from her back to the floor
    C.append(Clip('censer', .75, [
        (0, {**idle, 'LW': (.27, 1.05, .22), 'lw': 0}), (.13, dict(**B((0, -.05, .0), (9, 12, 0), (8, 6, 0), (10, 8, 4), (2, -4, 0), (4, -8, 0)), LW=(.20, 1.52, -.20), ebL=(.9, .4, .1), W=H((-.42, 1.04, .18), (-.30, .93, -.10), (-.8, 0, .6), 0))),
        (.30, dict(**B((.02, -.40, .18), (30, 6, 0), (18, 4, 0), (15, 6, 0), (-8, -3, 0), (-8, -5, 0)), fL=(.15, 0, .40, 0, 12), fR=(-.15, 0, -.26, 60, -12), LW=(.10, .34, .66), eL=(-30, 0, 0), ebL=(.8, -.2, -.5), W=H((-.42, .72, .20), (-.40, .88, -.10), (-.8, 0, .6), 0))),
        (.40, dict(hips=(.02, -.39, .18), LW=(.10, .35, .66))), (.75, {**idle, 'LW': (.27, 1.05, .22), 'eL': (0, 0, 0)})], contact=.30, world=True))
    # Honey: over the shoulder, a lob
    C.append(Clip('snuff', .60, [
        (0, {**one, **legs, **B((0, -.04, 0), (2, 10, 0), (2, 6, 0), (0, 8, 0), (0, -8, 0), (0, -10, 0)), 'W': arc(-90, 40, (-.42, 1.08, .08), 1, 0), 'LW': (.32, 1.16, .10)}),
        (.11, dict(**B((.02, .0, -.07), (-7, 26, 2), (-6, 14, -2), (-10, 18, -4), (2, -14, 0), (4, -24, 0)), fL=(.13, .08, .22, 8, 10), LW=(.40, 1.78, -.20), ebL=(1, .1, -.1), eL=(-40, 0, 0))),
        (.24, dict(**B((-.01, -.10, .16), (15, -12, 0), (9, -8, 0), (7, -12, 0), (-8, 10, 0), (-12, 12, 0)), fL=(.13, 0, .46, 0, 8), fR=(-.15, 0, -.14, 36, -20), LW=(.10, 1.46, .62), eL=(20, 0, 0), ebL=(.8, -.2, .3), W=keyback)),
        (.33, dict(hips=(-.02, -.11, .16), hipsR=(17, -20, 0), LW=(-.02, 1.08, .58))), (.60, dict(**B((0, -.04, .02), (4, 0, 0), (3, 0, 0), (2, 0, 0), (0, 0, 0), (0, 0, 0)), **legs, LW=rest, eL=(0, 0, 0), W=arc(-70, 55, (-.42, 1.08, .16), 1, 0)))], contact=.24))
    # Black Ribbon: she draws the name in the air, and points
    C.append(Clip('vigil', .70, [
        (0, {**one, **legs, **B((-.03, -.04, -.01), (2, -14, 0), (2, -8, 0), (0, -10, 0), (0, 10, 0), (0, 13, 0)), 'W': arc(-60, 50, (-.40, 1.14, .10), 1, 0), 'LW': rest}),
        (.09, dict(**B((-.03, .0, -.04), (-4, -26, 0), (-4, -14, 0), (-7, -16, 3), (0, 16, 0), (2, 22, 0)), W=arc(-120, 66, (-.38, 1.62, -.04), 1, 0))),
        (.18, dict(**B((.01, .01, .0), (-4, 6, 0), (-5, 4, 0), (-8, 6, 0), (2, -4, 0), (4, -6, 0)), W=arc(70, 74, (-.10, 1.76, .22), 1, 0), LW=(.40, 1.12, -.02))),
        (.28, dict(**B((-.0, -.07, .13), (8, -30, 0), (5, -14, 0), (3, -18, 0), (-4, 22, 0), (-5, 34, 0)), fL=(.13, 0, .20, 0, 6), fR=(-.12, 0, .22, 0, -8), W=arc(0, 2, (-.12, 1.40, .64), 1, 0), LW=(.44, 1.05, -.22))),
        (.46, dict(hips=(0, -.065, .13), W=arc(0, 5, (-.12, 1.41, .64), 1, 0))), (.70, dict(**B((-.02, -.04, .03), (4, -14, 0), (3, -7, 0), (2, -9, 0), (0, 9, 0), (0, 13, 0)), **legs, W=arc(-50, 48, (-.38, 1.14, .18), 1, 0), LW=rest))], contact=.28))
    # The Queen: everything she has kept, called down
    C.append(Clip('dawnfall', 1.2, [
        (0, {**idle, 'LW': (.27, 1.05, .22), 'lw': 0}), (.18, dict(**B((0, -.21, .0), (20, 0, 0), (15, 0, 0), (15, 0, 0), (8, 0, 0), (14, 0, 0)), W=H((-.22, .92, .42), (.10, .80, .55), (0, -.5, .8), 0), LW=(.22, .92, .42), ebL=(.9, -.2, -.3), fL=(.17, 0, .12, 0, 18), fR=(-.17, 0, -.08, 0, -18))),
        (.36, dict(**B((0, .045, .0), (-6, 0, 0), (-8, 0, 0), (-12, 0, 0), (-6, 0, 0), (-12, 0, 0)), W=H((-.16, 1.94, .12), (.03, 1, .02), (-1, 0, .1), 0), LW=(.20, 1.92, .10), ebL=(.9, .1, -.1), fL=(.17, 0, .12, 36, 16), fR=(-.17, 0, -.08, 36, -16))),
        (.48, dict(**B((0, .0, -.02), (-9, 0, 0), (-11, 0, 0), (-17, 0, 0), (-10, 0, 0), (-16, 0, 0)), W=H((-.52, 1.70, .06), (-.42, .90, .05), (-1, 0, .1), 0), LW=(.56, 1.66, .04), fL=(.17, 0, .12, 0, 18), fR=(-.17, 0, -.08, 0, -18))),
        (.80, dict(hips=(0, -.01, -.02), W=H((-.53, 1.67, .06), (-.44, .89, .08), (-1, 0, .1), 0), LW=(.57, 1.62, .04))), (1.2, {**idle, 'LW': (.27, 1.05, .22)})], contact=.48, world=True)); C[-1].burst = .48
    C.append(bent(m['dash'], dict(hips=(0, .03, 0), hipsR=(-6, 0, 0)), dict(C=H((-.50, -.10, -.16), (-.52, .10, -.85), (-.75, -.35, .3), 0), aL=(.52, -.08, -.18), ebL=(.6, .1, -.7), gR=0.), W)); C.append(bent(m['drink'], easy, cane, W)); C.append(bent(m['hit'], easy, dict(W=arc(-30, 60, (-.36, 1.14, .22), 1, 0), gR=0., lw=0, aL=(.30, -.12, .24)), W)); C.append(bent(m['death'], easy, None, W)); return C

# ------------------------------------------------------------------------------------------------ the Bidder: upright, whatever happens

def bidder():
    m = hers(); C = []; W = -.045; prim = dict(hips=(.02, .015, .01), spine=(-3, 0, 0), chest=(-5, 0, 0), neck=(-1, 0, 0), head=(-1, 0, 0)); F = (-.85, 0, .5); st = lambda y=1.18, x=-.44, z=.20, g=.10, d=(-.05, 1, .02): H((x, y, z), d, F, g)
    C.append(bent(m['idle'], prim, dict(W=st(), gR=.10, LW=(.09, 1.02, -.21), ebL=(.95, -.2, -.5), fL=(.13, 0, .05, 0, 18), fR=(-.13, 0, -.03, 0, -18), eL=(0, 0, 60)), 0., scale=dict(hipsR=V(.5, .4, .2), spine=V(.5, .3, .2), chest=V(.5, .3, .2), head=V(1, .4, .3), hips=V(.3, .6, 1)))); C[-1].keys[0][1].pop('aL', None); idle = dict(C[0].keys[0][1])
    up = dict(C=H((-.36, -.20, .24), (-.06, 1, -.02), F, .10), gR=.10)
    C.append(bent(m['walk'], {**prim, 'hips': (.02, -.03, .01)}, {**up, 'aL': (.28, -.38, .02)}, W * .5)); C.append(bent(m['run'], dict(hips=(0, -.01, 0), hipsR=(-7, 0, 0), spine=(-6, 0, 0), chest=(-7, 0, 0), neck=(4, 0, 0), head=(9, 0, 0)), dict(C=H((-.34, -.24, .22), (-.10, .96, -.26), F, .10), gR=.10), 0.))
    one = dict(lw=0, gR=.10, ebR=(-.75, -.6, -.1), ebL=(.8, -.4, -.5), eL=(0, 0, 0)); legs = dict(fL=(.12, 0, .16, 0, 12), fR=(-.14, 0, -.14, 0, -24)); hip = (.28, .98, -.08)
    def rap(name, sx, T=.50):
        c = T * .4; return Clip(name, T, [
            (0, {**one, **legs, **B((-.01, -.02, 0), (1, -10 * sx, 0), (0, -5 * sx, 0), (-2, -6 * sx, 0), (0, 6 * sx, 0), (2, 8 * sx, 0)), 'W': H((-.36, 1.20, .20), (-.14 * sx, 1, .05), (0, .1, 1), .10), 'LW': hip}),
            (c * .5, dict(**B((-.02, .01, -.05), (-4, -20 * sx, 0), (-4, -9 * sx, 0), (-8, -11 * sx, 0), (2, 12 * sx, 0), (6, 15 * sx, 0)), fL=(.12, .05, .18, 8, 10), W=H((-.34, 1.44, .02), (-.30 * sx, .90, -.34), (0, .4, .9), .10))),
            (c, dict(**B((.01, -.06, .10), (9, 8 * sx, 0), (5, 4 * sx, 0), (4, 6 * sx, 0), (-5, -6 * sx, 0), (-8, -6 * sx, 0)), fL=(.12, 0, .36, 0, 8), fR=(-.14, 0, -.14, 26, -20), W=H((-.15, 1.16, .58), (.10 * sx, -.02, 1), (0, -1, 0), .10), LW=(.30, 1.0, -.16))),
            (c * 1.35, dict(hips=(.01, -.05, .10), W=H((-.16, 1.20, .55), (.10 * sx, .12, .99), (0, -1, .1), .10))), (T, dict(**B((-.01, -.02, .02), (2, -8 * sx, 0), (0, -4 * sx, 0), (-2, -5 * sx, 0), (0, 5 * sx, 0), (1, 7 * sx, 0)), **legs, W=H((-.34, 1.18, .24), (.12 * sx, .97, .22), (0, -.2, 1), .10), LW=hip))], contact=c)
    C.append(rap('reap1', 1)); C.append(rap('reap2', -1))
    bar = lambda y, z, tip=.12: H((-.27, y, z), (1, tip, 0), (0, 0, 1), -.28); two = {**one, 'lw': 1, 'gR': -.28, 'gL': .26, 'ebL': (.8, -.5, -.3), 'ebR': (-.8, -.5, -.3)}
    C.append(Clip('reap3', .65, [
        (0, {**two, **legs, **B((-.01, -.02, 0), (1, -6, 0), (0, -3, 0), (-2, -4, 0), (0, 4, 0), (1, 5, 0)), 'W': bar(1.16, .32, .5)}), (.13, dict(**B((0, -.09, -.17), (-7, -10, 0), (-6, -6, 0), (-10, -8, 0), (4, 8, 0), (8, 12, 0)), fL=(.12, .10, .20, 14, 10), fR=(-.14, 0, -.20, 0, -26), W=bar(1.30, .17, .20))),
        (.26, dict(**B((0, -.15, .24), (19, 2, 0), (9, 1, 0), (6, 2, 0), (-9, 0, 0), (-14, 0, 0)), fL=(.12, 0, .56, 0, 8), fR=(-.14, 0, -.16, 48, -18), W=bar(1.20, .82, .06))), (.33, dict(hips=(0, -.16, .25), W=bar(1.18, .83, .05))), (.44, dict(hips=(0, -.13, .20), W=bar(1.18, .74, .10))), (.65, dict(**B((-.01, -.02, .04), (3, -5, 0), (1, -3, 0), (-1, -4, 0), (0, 4, 0), (0, 5, 0)), **legs, W=bar(1.14, .36, .5)))], contact=.26))
    # Ask: the bow, and the open hand
    C.append(Clip('lance', .75, [
        (0, idle), (.12, dict(**B((0, .02, -.02), (-3, 0, 0), (-4, 0, 0), (-6, 0, 0), (0, 0, 0), (2, 0, 0)), LW=(.20, 1.36, .34), ebL=(.95, .0, -.1), eL=(0, 0, 0))),
        (.30, dict(**B((.0, -.05, -.05), (18, 8, 0), (13, 5, 0), (13, 6, 0), (8, 8, 0), (12, 12, 0)), fL=(.10, 0, .24, -10, 14), fR=(-.13, 0, -.08, 0, -22), LW=(.62, 1.08, .34), eL=(-30, 0, 0), W=st(1.16, -.46, .20))), (.46, dict(hips=(0, -.055, -.05), hipsR=(20, 9, 0), LW=(.64, 1.05, .32))), (.75, idle)], contact=.30, world=True))
    # Lift Together: on three
    lift = lambda y, z: H((-.24, y, z), (.02, 1, .03), F, -.05)
    C.append(Clip('censer', .80, [
        (0, {**idle, 'W': lift(1.10, .30), 'gR': -.05, 'gL': -.50, 'lw': 0}), (.18, dict(**B((0, -.26, .06), (22, 0, 0), (14, 0, 0), (12, 0, 0), (-6, 0, 0), (-10, 0, 0)), fL=(.18, 0, .20, 0, 16), fR=(-.18, 0, -.12, 22, -18), W=lift(1.02, .44), LW=(.24, .66, .46), eL=(-50, 0, 0), ebL=(.9, -.2, -.4), knL=.2, knR=.2)),
        (.32, dict(**B((0, .05, .04), (-6, 0, 0), (-6, 0, 0), (-10, 0, 0), (-4, 0, 0), (-8, 0, 0)), fL=(.18, 0, .20, 26, 14), fR=(-.18, 0, -.12, 30, -18), W=lift(1.82, .26), LW=(.32, 1.90, .24), eL=(20, 0, 0))), (.44, dict(hips=(0, .035, .04), W=lift(1.84, .24), LW=(.33, 1.90, .22))), (.80, {**idle, 'W': lift(1.14, .28)})], contact=.32, world=True))
    # Close Ranks: both hands on the staff, and not a step back. It ends as it is held.
    post = lambda y: H((-.045, y, .38), (0, 1, 0), (-1, 0, .1), .08); shut = dict(**B((0, -.035, .0), (2, 0, 0), (0, 0, 0), (0, 0, 0), (3, 0, 0), (9, 0, 0)), fL=(.15, 0, .03, 0, 20), fR=(-.15, 0, -.01, 0, -20), W=post(1.19), gR=.08, gL=.20, lw=1, ebL=(.95, -.1, -.1), ebR=(-.95, -.1, -.1))
    C.append(Clip('snuff', .80, [(0, {**idle, 'lw': .0}), (.16, dict(**B((0, .02, .0), (-2, 0, 0), (-3, 0, 0), (-5, 0, 0), (0, 0, 0), (-2, 0, 0)), W=post(1.42), gR=.08, gL=.20, lw=.8, ebL=(.95, -.1, -.1), ebR=(-.95, -.1, -.1), fL=(.15, 0, .03, 10, 20), fR=(-.15, 0, -.01, 10, -20))), (.32, dict(shut, hips=(0, -.06, 0))), (.50, shut), (.80, {})], contact=.32, world=True))
    # Black Horse: she shows it the way
    C.append(Clip('vigil', .75, [
        (0, {**one, **legs, **B((-.01, -.02, 0), (1, -8, 0), (0, -4, 0), (-2, -5, 0), (0, 5, 0), (1, 7, 0)), 'W': H((-.40, 1.20, .16), (-.12, 1, .0), F, .10), 'LW': hip}), (.13, dict(**B((-.03, .0, -.08), (-5, -40, 0), (-5, -20, 0), (-8, -26, 3), (0, 28, 0), (2, 42, 0)), W=arc(-165, 34, (-.50, 1.46, -.22), 1, .10), LW=(.20, 1.24, .42), ebL=(.8, -.4, .1))),
        (.22, dict(**B((0, -.03, .06), (4, -10, 0), (2, -4, 0), (0, -6, 0), (-2, 8, 0), (-2, 10, 0)), fL=(.12, .03, .40, -6, 8), W=arc(-70, 30, (-.44, 1.40, .30), 1, .10))),
        (.30, dict(**B((.02, -.09, .16), (8, 14, 0), (4, 8, 0), (2, 12, 0), (-4, -12, 0), (-6, -18, 0)), fL=(.12, 0, .48, 0, 6), fR=(-.14, 0, -.14, 34, -20), W=arc(2, 6, (-.13, 1.40, .62), 1, .10), LW=(.46, 1.12, -.34), ebL=(.7, -.2, -.7))), (.50, dict(hips=(.02, -.085, .16), W=arc(3, 8, (-.13, 1.41, .62), 1, .10))),
        (.75, dict(**B((-.01, -.02, .02), (2, -6, 0), (0, -3, 0), (-2, -4, 0), (0, 4, 0), (1, 5, 0)), **legs, W=H((-.40, 1.20, .20), (-.08, 1, .06), F, .10), LW=hip))], contact=.30))
    # The Whole Village: one knock on the floor that every door hears
    C.append(Clip('dawnfall', 1.2, [
        (0, idle), (.18, dict(**B((0, -.04, .0), (5, 0, 0), (3, 0, 0), (2, 0, 0), (4, 0, 0), (8, 0, 0)), W=st(1.14, -.34, .30, .10, (0, 1, 0)), LW=(.20, 1.20, .34), ebL=(.9, -.3, -.1), eL=(0, 0, 0))),
        (.36, dict(**B((0, .05, .0), (-5, 0, 0), (-6, 0, 0), (-9, 0, 0), (-4, 0, 0), (-8, 0, 0)), fL=(.13, 0, .06, 34, 18), fR=(-.13, 0, -.04, 34, -18), W=st(1.86, -.28, .24, .10, (0, 1, 0)), LW=(.24, 1.80, .22))),
        (.48, dict(**B((0, -.10, .03), (5, 0, 0), (0, 0, 0), (-4, 0, 0), (-2, 0, 0), (-4, 0, 0)), fL=(.20, 0, .10, 0, 24), fR=(-.20, 0, -.06, 0, -24), W=st(1.24, -.34, .40, .10, (0, 1, 0)), LW=(.56, 1.42, .16), eL=(-20, 0, 0))),
        (.60, dict(**B((0, -.05, .01), (-3, 0, 0), (-7, 0, 0), (-13, 0, 0), (-6, 0, 0), (-10, 0, 0)), W=st(1.24, -.36, .38, .10, (0, 1, 0)), LW=(.66, 1.56, .06))), (.86, dict(hips=(0, -.045, .01), LW=(.67, 1.54, .06))), (1.2, idle)], contact=.48, world=True)); C[-1].burst = .48
    C.append(bent(m['dash'], dict(hips=(0, .10, 0), hipsR=(-20, 0, 0), spine=(-10, 0, 0), chest=(-9, 0, 0), neck=(10, 0, 0), head=(20, 0, 0)), dict(C=H((-.38, -.18, .06), (-.14, .95, -.28), F, .10), gR=.10, aL=(.10, .50, .16), ebL=(.95, .1, .1), eL=(-20, 0, 0)), 0.))
    C.append(bent(m['drink'], prim, dict(W=st(), gR=.10), W * .5)); C[-1].keys[0][1].update({k: idle[k] for k in ('W', 'gR', 'LW', 'ebL', 'fL', 'fR') if k in idle}); C.append(bent(m['hit'], prim, dict(W=H((-.36, 1.16, .20), (-.1, .98, .10), F, .10), gR=.10, lw=0, aL=(.30, -.20, .20)), W * .5)); C.append(bent(m['death'], {k: V(*v) * .5 for k, v in prim.items()}, None, W * .5)); return C

# Seconds and contact of every skill as the game plays them (src/game/data/<class>.ts), so that nothing needs stretching.
TIMES = dict(ringer=dict(reap1=(.60, .24), reap2=(.60, .24), reap3=(.85, .34), lance=(.70, .28), censer=(.62, .25)),
             sexton=dict(reap1=(.50, .20), reap2=(.50, .20), reap3=(.74, .34), lance=(.50, .20), censer=(.55, .30), snuff=(.70, .36), vigil=(.62, .35), dawnfall=(1.2, .34)),
             teller=dict(reap1=(.42, .15), reap2=(.42, .15), reap3=(.62, .24), lance=(.45, .20), censer=(.55, .30), snuff=(.55, .26), vigil=(.55, .28), dawnfall=(1.1, .55)),
             bidder=dict(reap1=(.46, .18), reap2=(.46, .18), reap3=(.68, .30), lance=(.55, .30), censer=(.50, .20), snuff=(.45, .20), vigil=(.65, .30), dawnfall=(1.1, .60)))
# As fast as the feet push at rate 1, and as fast as the game takes them (player.ts: walking at 1.6 m/s, running at the hero's own speed).
STRIDE = dict(walk=1.39, run=5.); PACE = dict(ringer=5.05, sexton=5.2, teller=5.4, bidder=5.4); SIZE = dict(teller=.97, bidder=1.08)   # and how much larger the whole body is made afterwards (heroes.py)
def timed(who, c):
    if c.name in STRIDE:   # quicker steps and not longer ones, so that a foot on the floor stays where it is
        k = (1.6 if c.name == 'walk' else PACE[who]) / STRIDE[c.name] / SIZE.get(who, 1.); f0 = c.func; c.func = lambda t, P: f0(t * k, P) or P; c.keys = [(t / k, p) for t, p in c.keys]; c.length /= k; return c
    if c.name not in TIMES[who]: return c
    L, k = TIMES[who][c.name]; f = lambda t: t / c.contact * k if t <= c.contact else k + (t - c.contact) / (c.length - c.contact) * (L - k)
    c.keys = [(f(t), p) for t, p in c.keys]; c.length, c.contact = L, k
    if hasattr(c, 'burst'): c.burst = k
    return c

MOVES = dict(ringer=ringer, sexton=sexton, teller=teller, bidder=bidder)

# ------------------------------------------------------------------------------------------------ baking

# How deep a tool may go into the floor, where that is what it is for (metres). Everywhere else it slides up through the hands.
INTO = dict(sexton=dict(reap3=.24, censer=.30, snuff=.26, dash=.30, vigil=.12, dawnfall=.02))
def clear(who, c, b, parts, bp, ts):
    """The poses of a clip with the tool kept out of the floor and out of the body: how much is found on every frame, spread a little in time, and then taken up by the hands."""
    g = b.rig.index; W = np.concatenate([p.v for p in parts if p.bones and set(p.bones) <= {'weapon', 'tip', 'bell'}]) - b.rig.pos('weapon'); W = W @ rg.weapon_bind(b.rig); y0, y1 = W[:, 1].min(), W[:, 1].max(); into = INTO.get(who, {}).get(c.name, 0.); Ps, up, lift, out = [], [], [], []
    S = np.linspace(y0, y1, 60)[:, None]
    for t in ts:
        P = {**bp.default, **c.pose(t, bp)}; R, X = bp.spine_fk(P); wR = R['chest'] @ rg.quat_mat(P['wq']); wX = X['chest'] + R['chest'] @ P['wp']; d = wR[:, 1]; Ps.append(P)
        need = max(0., .012 - into - (W @ wR.T + wX)[:, 1].min()); s = min(need / max(abs(d[1]), .25), .26) * (1 if d[1] > 0 else -1); up.append(s); lift.append(max(0., need - s * d[1]))
        pts = wX + d * S; q = 0.
        for lo, hi, r in (('hips', 'chest', .14), ('chest', 'neck', .14), ('neck', 'head', .11)):   # seen in the frame of that part of him: whatever crosses it goes in front
            o = (pts - X[lo]) @ R[lo]; h = abs(b.rig.pos(hi)[1] - b.rig.pos(lo)[1]) + (.16 if hi == 'head' else 0); inside = (o[:, 1] > -.02) & (o[:, 1] < h) & (np.abs(o[:, 0]) < r)
            if inside.any(): z = o[inside]; k = np.sqrt(r * r - z[:, 0] ** 2) - z[:, 2]; k = k[z[:, 2] > -r * .75]; q = max(q, float(k.max()) if len(k) else 0.)
        out.append(min(max(q, 0.), .15))
    def spread(a, wide):
        a = np.array(a); n = len(a); m = n - 1 if c.loop else n; at = lambda i: a[i % m] if c.loop else a[min(max(i, 0), n - 1)]
        top = np.array([max(at(i + k) for k in range(-wide, wide + 1)) if a.min() >= 0 else at(i) for i in range(n)]); a = top; k = np.array([1, 2, 1]) / 4
        for _ in range(wide): a = np.array([k[0] * at(i - 1) + k[1] * at(i) + k[2] * at(i + 1) for i in range(n)])
        return a
    out = spread(out, 2) if c.name not in ('hit', 'death') else np.zeros(len(ts))
    fr = []
    for i, t in enumerate(ts):
        P = Ps[i]; R, _ = bp.spine_fk(P); C = R['chest']; d = C @ rg.quat_mat(P['wq'])[:, 1]; P['wp'] = P['wp'] + C.T @ (d * up[i] + V(0, lift[i], 0)) + V(0, 0, out[i]); P['gR'] = P['gR'] - up[i]; P['gL'] = P['gL'] - up[i]; bp.now = float(t); fr.append(bp.solve(P))
    c.moved = max(np.abs(up).max(), max(lift)), out.max(); return fr

def bake_all(who, b, chains, only=None, parts=None):
    for s in chains: s.SUB = 4   # nothing on these four is as stiff as her chain
    bp = rg.Biped(b.rig, foot_ball=.168); bp.slides = True; out = []
    for c in (timed(who, q) for q in MOVES[who]()):
        if only and c.name not in only: continue
        burst = getattr(c, 'burst', None); gust = None; need = getattr(c, 'needs', None)
        if burst: gust = lambda t, b_=burst: V(0, 15 * math.exp(-max(0, t - 1.0 - b_) * 5) * (t - 1.0 > b_), 0)
        if need: need.bp = bp
        c.compile(bp); ts = c.times(); bp.over = 0.; bp.overs = {}; fr = clear(who, c, b, parts, bp, ts); c.overs = {k: (round(float(d) * 100, 1), round(t, 2)) for k, (d, t) in bp.overs.items() if d > .015}
        for s in chains: s.run(fr, np.diff(ts), c.wind, c.loop, wind_fn=gust)
        out.append((c, ts, fr)); print(f'  {c.name:9s} {c.length:.2f} s  {len(ts)} frames  reach {c.overs}  slid {c.moved[0] * 100:.0f} cm, out {c.moved[1] * 100:.0f} cm' + (f'  contact {c.contact:.2f}' if c.contact else ''), flush=True)
    return out

def main(HEROES):
    import heroes as HM
    from lib import preview
    a = sys.argv[1:]; only = a[a.index('--clips') + 1].split(',') if '--clips' in a else None; out = a[a.index('--preview') + 1] if '--preview' in a else None
    if out: os.makedirs(out, exist_ok=True)
    for who in [n for n in HEROES if n in a] or list(HEROES):
        b, parts, chains, size = HEROES[who](); model = rg.Model(parts, b.rig); print(who, model.tris, 'triangles', len(model.v), 'vertices', len(b.rig.names), 'bones', flush=True); A = bake_all(who, b, chains, ['idle'] if '--turn' in a else only, parts)
        if '--no-export' not in a and not only and '--turn' not in a: HM.grown(model, A, size); rg.finish(who, model, b.rig, [(c.name, ts, fr) for c, ts, fr in A], REPO)
        if out:
            idle = next((fr[0] for c, _, fr in A if c.name == 'idle'), None)
            if idle is not None: preview.sheet(model, [idle] * 8, f'{out}/{who}-turn.png', cols=4, cell=(2.0, 2.3), px=430, yaw=[35, 125, 215, 305] * 2, pitch=48, center_y=.95); preview.sheet(model, [idle] * 3, f'{out}/{who}-level.png', cols=3, cell=(1.9, 2.5), px=620, yaw=[25, 90, 200], pitch=12, center_y=1.05)
            if '--turn' not in a:   # five frames of every clip: how it starts, the wind-up, the contact, what follows, the end
                F, lab = [], []
                for c, ts, fr in A:
                    n = len(ts) - 1; q = c.contact / c.length if c.contact and not c.loop else 0; k = [int(round(n * x)) for x in ((0, q * .55, q, q + (1 - q) * .35, 1) if q else (0, .2, .4, .6, .8))]
                    for i in k: F.append(fr[i]); lab.append(f'{c.name} {ts[i]:.2f}' + (' *' if c.contact and abs(ts[i] - c.contact) < .025 else ''))
                preview.sheet(model, F, f'{out}/{who}-clips.png', cols=10, cell=(2.7, 2.7), px=190, yaw=35, center_y=.95, labels=lab, ss=1)
