"""Every move the Mourner makes. Poses are keyed in character space; hems, hood, chain and lantern follow by simulation."""
import math, os, sys
import numpy as np
from lib import rig as rg
from lib.rig import V, Clip, smooth, lerp, norm, gait

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
sin, cos, pi = math.sin, math.cos, math.pi

def H(hand, d, s, g):
    """Weapon placement from the right hand's grip point: shaft direction, striking side, and where on the shaft that hand sits."""
    d = norm(d); return (np.asarray(hand, float) - d * g, d, np.asarray(s, float))

def arc(yaw, el, hand, side, g, roll=0):
    """The shaft points at compass angle yaw (0 ahead, + left), raised by el degrees. side = +1 strikes leftwards, -1 rightwards; roll tips the edge down."""
    a, e = math.radians(yaw), math.radians(el); d = V(sin(a) * cos(e), sin(e), cos(a) * cos(e)); t = V(cos(a), 0, -sin(a)) * side
    return H(hand, d, t * cos(math.radians(roll)) + V(0, -1, 0) * sin(math.radians(roll)), g)

def clips():
    C = []
    # ---- standing: weight on the right leg, one hand high on the planted staff
    idle = dict(hips=(-.045, -.022, -.01), hipsR=(2, -10, -4.5), spine=(4, 3, 3), chest=(5, 6, 3), neck=(2, 3, 0), head=(2, 6, -4), fL=(.17, 0, .15, 0, 24), fR=(-.125, 0, -.05, 0, -14), knL=.10,
                W=H((-.46, 1.26, .23), (-.20, 1, .02), (-.93, 0, .36), .30), gR=.30, gL=-.1, lw=0, aL=(.335, -.33, .10), eL=(8, 0, 0), ebR=(-.75, -.55, -.2), ebL=(.75, -.25, -.65))
    def breathe(t, P):
        a = 2 * pi * t / 2.8; b = sin(a); P['chest'] = P['chest'] + V(-1.6 * b, 0, 0); P['spine'] = P['spine'] + V(-.8 * b, .6 * sin(a + 1), 0); P['hips'] = P['hips'] + V(.006 * sin(a + .8), -.005 + .005 * b, 0); P['head'] = P['head'] + V(1.8 * sin(a - .7), 3.0 * sin(a + 2.2), 0)
        P['clavL'] = P['clavL'] + V(0, .006 * b, 0); P['clavR'] = P['clavR'] + V(0, .005 * b, 0); P['aL'] = P['aL'] + V(.006 * b, .008 * b, .010 * sin(a - .9)); return P
    C.append(Clip('idle', 2.8, [(0, idle), (2.8, {})], True, breathe, world=True)); C[-1].fixed_weapon = True

    # ---- walking: the staff over the shoulder, a tradesman between two jobs
    T = 28 / 30; carry = dict(hips=(0, -.025, 0), hipsR=(3, 0, 0), spine=(4, 0, 0), chest=(4, 0, 0), neck=(4, 0, 0), head=(3, 0, 0), C=H((-.115, -.085, .27), (-.13, .73, -.67), (-.95, -.2, -.05), -.42), gR=-.42, lw=0, aL=(.33, -.36, .02), eL=(0, 0, 0), ebR=(-.6, -.75, .1), ebL=(.5, -.2, -.85))
    WS, WZ = .60, (.37, -.41)
    def walk(t, P):
        p = t / T; a = 2 * pi * p; P['fL'] = gait(p, WS, *WZ, .075, x=.095, yaw=7); P['fR'] = gait(p + .5, WS, *WZ, .075, x=-.095, yaw=-7); c = cos(a); d = cos(2 * a - 2 * pi * .60)
        P['hips'] = P['hips'] + V(.026 * sin(a - .25), -.018 * d, .012 * sin(2 * a)); P['hipsR'] = P['hipsR'] + V(1.2 * d, -8 * c, -4.0 * sin(a - .15)); P['spine'] = P['spine'] + V(0, 5 * c, 3.0 * sin(a - .15)); P['chest'] = P['chest'] + V(-1.0 * d, 8 * c, 1.8 * sin(a - .3)); P['neck'] = P['neck'] + V(0, -2.5 * c, 0); P['head'] = P['head'] + V(1.2 * cos(2 * a - 4.6), -2.5 * c, -1.0 * sin(a))
        P['aL'] = P['aL'] + V(-.02 * abs(c), .035 * c * c, -.20 * c); P['wp'] = P['wp'] + V(0, .010 * cos(2 * a - 4.4), .008 * c); return P
    C.append(Clip('walk', T, [(0, carry), (T, {})], True, walk, wind=(0, 0, -1.4))); C[-1].speed = (WZ[0] - WZ[1]) / (WS * T)

    # ---- running: bent low, the staff trailing at the right hip
    TR = .6; trail = dict(hips=(0, -.085, .02), hipsR=(12, 0, 0), spine=(9, 0, 0), chest=(8, 0, 0), neck=(-6, 0, 0), head=(-12, 0, 0), C=H((-.33, -.38, .02), (-.36, .02, -.93), (-.75, -.35, .3), -.20), gR=-.20, lw=0, aL=(.31, -.26, .10), eL=(0, 0, 0), ebR=(-.55, -.2, -.8), ebL=(.45, -.35, -.8))
    RS, RZ = .34, (.40, -.62)
    def run(t, P):
        p = t / TR; a = 2 * pi * p; P['fL'] = gait(p, RS, *RZ, .30, strike=-10, toeoff=58, fold=88, x=.075, yaw=4); P['fR'] = gait(p + .5, RS, *RZ, .30, strike=-10, toeoff=58, fold=88, x=-.075, yaw=-4); c = cos(a - .25); d = cos(2 * a - 4 * pi * .16)
        P['hips'] = P['hips'] + V(.016 * sin(a), -.034 * d, 0); P['hipsR'] = P['hipsR'] + V(3 * cos(2 * a - 4 * pi * .3), -13 * c, -5 * sin(a)); P['spine'] = P['spine'] + V(0, 10 * c, 4 * sin(a)); P['chest'] = P['chest'] + V(1.5 * d, 15 * c, 3 * sin(a - .3)); P['neck'] = P['neck'] + V(0, -6 * c, 0); P['head'] = P['head'] + V(-2 * d, -6 * c, -2 * sin(a))
        P['aL'] = P['aL'] + V(-.10 * max(0, -c), .10 * max(0, -c) - .03 * max(0, c), -.27 * c); P['wp'] = P['wp'] + V(0, .012 * cos(2 * a - 2.9), .055 * c); P['clavL'] = V(0, .01 * d, -.03 * c); P['clavR'] = V(0, .01 * d, .03 * c); return P
    C.append(Clip('run', TR, [(0, trail), (TR, {})], True, run, wind=(0, .4, -5.0))); C[-1].speed = (RZ[0] - RZ[1]) / (RS * TR)

    # ---- reap: wide, wide, heavy
    st = dict(fL=(.17, 0, .22, 0, 14), fR=(-.19, 0, -.20, 0, -32), lw=1, gR=-.22, gL=-.60, ebR=(-.7, -.5, -.3), ebL=(.75, -.45, -.3), eL=(0, 0, 0), knL=.15, knR=.2)
    R1 = [(0, {**st, 'hips': (-.05, -.05, -.05), 'hipsR': (4, -24, -3), 'spine': (4, -14, 2), 'chest': (4, -20, 3), 'neck': (0, 16, 0), 'head': (4, 22, 0), 'fL': (.17, .02, .24, -8, 12), 'W': arc(-92, 24, (-.42, 1.18, .02), 1, -.22, 10)}),
          (.075, dict(hips=(-.075, -.085, -.09), hipsR=(5, -36, -4), spine=(5, -20, 3), chest=(4, -27, 5), neck=(0, 24, 0), head=(4, 30, 0), fL=(.17, .07, .30, -14, 10), fR=(-.19, 0, -.20, 0, -38), W=arc(-128, 24, (-.46, 1.20, -.14), 1, -.22, 5))),
          (.13, dict(hips=(-.02, -.11, .02), hipsR=(9, -6, -1), spine=(8, -10, 2), chest=(6, -16, 2), neck=(0, 10, 0), head=(4, 14, 0), fL=(.19, .005, .42, -6, 12), fR=(-.19, 0, -.20, 12, -30), W=arc(-72, 4, (-.36, 1.06, .30), 1, -.22, 8))),
          (.18, dict(hips=(.035, -.13, .10), hipsR=(12, 16, 2), spine=(10, 8, -2), chest=(7, 8, -2), neck=(-4, -8, 0), head=(-4, -12, 0), fL=(.19, 0, .42, 0, 14), fR=(-.19, 0, -.20, 30, -22), W=arc(6, -9, (.02, .98, .50), 1, -.22, 12))),
          (.225, dict(hips=(.055, -.13, .13), hipsR=(12, 28, 3), spine=(9, 18, -4), chest=(6, 22, -4), neck=(-3, -18, 0), head=(-4, -26, 0), fR=(-.18, 0, -.20, 38, -14), W=arc(72, -7, (.34, .98, .34), 1, -.22, 10), gL=-.56)),
          (.30, dict(hips=(.06, -.115, .13), hipsR=(10, 36, 3), spine=(7, 24, -4), chest=(5, 30, -5), neck=(-2, -24, 0), head=(-3, -34, 0), fR=(-.18, 0, -.20, 42, -12), W=arc(122, 4, (.46, 1.05, .06), 1, -.22, 0), gL=-.52)),
          (.45, dict(hips=(.045, -.085, .10), hipsR=(7, 30, 3), spine=(5, 20, -3), chest=(4, 24, -3), neck=(0, -20, 0), head=(0, -28, 0), fR=(-.18, 0, -.18, 34, -14), W=arc(114, 12, (.44, 1.10, .06), 1, -.22, 0)))]
    C.append(Clip('reap1', .45, R1, contact=.18))
    R2 = [(0, {**st, 'hips': (.045, -.085, .10), 'hipsR': (7, 30, 3), 'spine': (5, 20, -3), 'chest': (4, 24, -3), 'neck': (0, -20, 0), 'head': (0, -28, 0), 'fL': (.19, 0, .42, 0, 14), 'fR': (-.18, 0, -.18, 34, -14), 'gL': -.54, 'W': arc(116, 14, (.44, 1.12, .06), -1, -.22, 0)}),
          (.075, dict(hips=(.05, -.10, .09), hipsR=(8, 38, 3), spine=(6, 25, -4), chest=(5, 32, -5), neck=(0, -28, 0), head=(2, -36, 0), fR=(-.17, .05, -.10, 24, -14), W=arc(136, 22, (.42, 1.20, -.02), -1, -.22, -8))),
          (.13, dict(hips=(.02, -.12, .12), hipsR=(10, 14, 1), spine=(8, 12, -2), chest=(6, 14, -2), neck=(0, -14, 0), head=(2, -18, 0), fL=(.19, 0, .42, 0, 20), fR=(-.18, .05, .14, -4, -14), W=arc(74, 6, (.32, 1.06, .32), -1, -.22, 6))),
          (.18, dict(hips=(-.02, -.13, .15), hipsR=(12, -14, -1), spine=(9, -6, 2), chest=(7, -8, 2), neck=(-3, 8, 0), head=(-3, 10, 0), fL=(.19, 0, .42, 0, 26), fR=(-.19, 0, .26, 0, -16), gL=-.58, W=arc(-4, -8, (-.02, .98, .56), -1, -.22, 12))),
          (.225, dict(hips=(-.035, -.13, .16), hipsR=(11, -28, -2), spine=(8, -16, 3), chest=(6, -20, 3), neck=(-3, 18, 0), head=(-3, 22, 0), fL=(.19, 0, .42, 14, 28), W=arc(-68, -5, (-.32, .99, .42), -1, -.22, 8))),
          (.30, dict(hips=(-.045, -.115, .15), hipsR=(9, -38, -3), spine=(7, -22, 3), chest=(5, -28, 4), neck=(-2, 26, 0), head=(-2, 32, 0), fL=(.19, 0, .42, 24, 28), W=arc(-118, 8, (-.48, 1.06, .08), -1, -.22, 0))),
          (.45, dict(hips=(-.04, -.09, .12), hipsR=(7, -32, -3), spine=(5, -18, 3), chest=(4, -23, 3), neck=(0, 20, 0), head=(0, 27, 0), fL=(.19, 0, .42, 18, 26), W=arc(-112, 18, (-.46, 1.12, .06), -1, -.22, 0)))]
    C.append(Clip('reap2', .45, R2, contact=.18))
    R3 = [(0, {**st, 'hips': (-.04, -.09, .10), 'hipsR': (7, -32, -3), 'spine': (5, -18, 3), 'chest': (4, -23, 3), 'neck': (0, 20, 0), 'head': (0, 27, 0), 'fL': (.19, 0, .40, 18, 26), 'fR': (-.19, 0, .22, 0, -16), 'W': arc(-112, 18, (-.46, 1.12, .06), 1, -.22, 0)}),
          (.13, dict(hips=(-.06, .0, .02), hipsR=(-4, -40, -5), spine=(-6, -18, 4), chest=(-10, -22, 8), neck=(4, 24, 0), head=(8, 30, 0), fL=(.18, .12, .30, 16, 16), fR=(-.19, 0, .22, 10, -30), W=arc(-152, 52, (-.38, 1.60, -.10), 1, -.22, 18), gL=-.58)),
          (.20, dict(hips=(-.045, .015, .05), hipsR=(-5, -34, -5), spine=(-8, -14, 4), chest=(-12, -18, 8), neck=(6, 20, 0), head=(10, 26, 0), fL=(.19, .16, .46, 0, 12), fR=(-.19, 0, .22, 22, -30), W=arc(-160, 62, (-.30, 1.70, -.06), 1, -.22, 25))),
          (.255, dict(hips=(.0, -.09, .20), hipsR=(12, 0, 0), spine=(10, 0, 0), chest=(8, 2, 0), neck=(-4, 2, 0), head=(-2, 2, 0), fL=(.19, .03, .66, -8, 10), fR=(-.19, 0, .22, 34, -24), W=arc(-50, 48, (-.16, 1.46, .52), 1, -.22, 55))),
          (.30, dict(hips=(.03, -.235, .30), hipsR=(24, 18, 2), spine=(14, 10, -2), chest=(10, 12, -3), neck=(-10, -10, 0), head=(-14, -12, 0), fL=(.19, 0, .68, 0, 10), fR=(-.18, 0, .22, 48, -18), W=arc(8, -20, (.06, .86, .84), 1, -.22, 50))),
          (.35, dict(hips=(.045, -.27, .32), hipsR=(26, 28, 3), spine=(15, 16, -4), chest=(10, 20, -5), neck=(-10, -18, 0), head=(-14, -22, 0), W=arc(62, -17, (.36, .74, .70), 1, -.22, 30))),
          (.45, dict(hips=(.05, -.255, .31), hipsR=(24, 32, 3), spine=(14, 20, -4), chest=(9, 24, -5), neck=(-9, -22, 0), head=(-12, -28, 0), W=arc(92, -8, (.44, .78, .50), 1, -.22, 12))),
          (.65, dict(hips=(.03, -.11, .16), hipsR=(10, 20, 1), spine=(7, 11, -1), chest=(5, 12, -1), neck=(-2, -12, 0), head=(-2, -16, 0), fL=(.18, 0, .42, 0, 12), fR=(-.18, 0, .02, 24, -20), W=arc(70, 22, (.26, 1.12, .32), 1, -.22, 8)))]
    C.append(Clip('reap3', .65, R3, contact=.30))

    # ---- cinder lance: a fencer's thrust, fire off the bell
    L = dict(lw=1, gR=-.52, gL=-.17, ebR=(-.55, -.1, -.85), ebL=(.5, -.8, -.1), knR=.25, knL=.05)
    C.append(Clip('lance', .45, [
        (0, {**st, **L, 'hips': (-.03, -.06, -.07), 'hipsR': (3, -34, -2), 'spine': (3, -16, 2), 'chest': (3, -18, 2), 'neck': (0, 22, 0), 'head': (3, 34, 0), 'fL': (.10, .0, .26, 0, 6), 'fR': (-.17, 0, -.26, 0, -55), 'W': H((-.36, 1.10, -.12), (.18, .12, .97), (-.2, 1, 0), -.52)}),
        (.09, dict(hips=(-.045, -.11, -.15), hipsR=(0, -44, -4), spine=(0, -22, 3), chest=(-3, -24, 4), neck=(2, 30, 0), head=(4, 46, 0), fL=(.10, .06, .34, -16, 4), W=H((-.40, 1.14, -.34), (.20, .10, .97), (-.2, 1, 0), -.52))),
        (.15, dict(hips=(-.01, -.14, .08), hipsR=(12, -22, -1), spine=(9, -8, 1), chest=(8, -6, 1), neck=(-6, 16, 0), head=(-6, 20, 0), fL=(.11, .01, .54, -10, 5), fR=(-.17, 0, -.26, 14, -48), W=H((-.24, 1.10, .20), (.10, .03, .99), (-.2, 1, 0), -.52))),
        (.20, dict(hips=(.01, -.19, .20), hipsR=(19, 0, 0), spine=(13, 6, 0), chest=(11, 10, 0), neck=(-12, -6, 0), head=(-14, -8, 0), fL=(.11, 0, .55, 0, 5), fR=(-.17, 0, -.26, 40, -36), W=H((-.12, 1.10, .50), (.04, .01, 1), (-.2, 1, 0), -.52))),
        (.26, dict(hips=(.01, -.18, .19), hipsR=(17, -2, 0), spine=(11, 5, 0), chest=(9, 8, 0), W=H((-.13, 1.13, .44), (.05, .07, 1), (-.2, 1, 0), -.52))),
        (.45, dict(hips=(0, -.09, .06), hipsR=(7, -18, -1), spine=(5, -6, 1), chest=(4, -8, 1), neck=(-2, 10, 0), head=(0, 18, 0), fL=(.13, 0, .38, 0, 8), fR=(-.17, 0, -.22, 8, -44), W=H((-.28, 1.10, .10), (.10, .16, .98), (-.3, 1, 0), -.52)))], contact=.20))

    # ---- censer: the lantern swung overhead on its whole chain
    TC = .6; cen = dict(hips=(-.02, -.07, 0), hipsR=(4, 0, 0), spine=(2, 0, 0), chest=(0, 0, 0), neck=(4, 0, 0), head=(6, 0, 0), fL=(.23, 0, .12, 0, 26), fR=(-.23, 0, -.10, 0, -30), knL=.25, knR=.25, W=H((-.50, 1.02, .16), (-.52, .80, -.24), (-.6, 0, .75), .02), gR=.02, lw=0, aL=(.12, .55, .10), ebL=(.9, .1, -.1), ebR=(-.8, -.4, -.3), eL=(0, 0, 0))
    def cens(t, P):
        a = 2 * pi * t / TC; s, c = sin(a), cos(a); P['hips'] = P['hips'] + V(-.045 * s, -.012 * cos(2 * a), -.045 * c); P['hipsR'] = P['hipsR'] + V(-6 * c, 9 * sin(a + .5), 5 * s); P['spine'] = P['spine'] + V(-5 * c, 6 * sin(a + .2), 5 * s); P['chest'] = P['chest'] + V(-5 * c, 6 * sin(a), 5 * s); P['head'] = P['head'] + V(4 * c, -10 * s, -4 * s); P['aL'] = V(.10 + .10 * s, .56 - .02 * c, .08 + .10 * c); return P
    def orbit(ts, fr, bp):
        g = bp.rig.index
        for t, (R, X) in zip(ts, fr):
            a = 2 * pi * t / TC - .55; hand = X[g['handL']] + R[g['handL']] @ (norm(V(.5, -.84, .14)) * .085); at = V(sin(a) * 1.62, 1.02 + .05 * sin(a + 1), cos(a) * 1.62); d = at - hand; turn = rg.swing(V(0, -1, 0), d); X[g['chain']] = hand; R[g['chain']] = turn; X[g['lantern']] = at; lag = rg.swing(V(0, -1, 0), norm(d) + V(-cos(a), 0, sin(a)) * .45); R[g['lantern']] = lag; X[g['flame']] = at + lag @ (bp.p('flame') - bp.p('lantern')); R[g['flame']] = lag
    def gust(ph0): return lambda clock: V(6.0 * cos(2 * pi * clock / TC + ph0), .8, -6.0 * sin(2 * pi * clock / TC + ph0))
    C.append(Clip('censer', TC, [(0, cen), (TC, {})], True, cens, post=orbit)); C[-1].gust = gust(-.4)

    # ---- snuff: the bell comes down
    C.append(Clip('snuff', .80, [
        (0, {**st, 'hips': (-.03, -.06, -.02), 'hipsR': (4, -16, -2), 'spine': (3, -8, 2), 'chest': (3, -10, 2), 'neck': (0, 12, 0), 'head': (4, 12, 0), 'W': H((-.30, 1.24, .18), (-.35, .85, .1), (-.3, -.2, 1), -.24), 'gR': -.24, 'gL': -.62}),
        (.14, dict(hips=(-.01, -.10, -.09), hipsR=(10, -8, -1), spine=(4, -5, 1), chest=(0, -6, 1), neck=(0, 8, 0), head=(2, 8, 0), fR=(-.18, 0, -.22, 0, -30), W=H((-.20, 1.46, .16), (-.18, .96, -.25), (-.1, .3, 1), -.24))),
        (.28, dict(hips=(0, .035, -.05), hipsR=(-12, -4, 0), spine=(-10, -2, 0), chest=(-16, -2, 0), neck=(6, 2, 0), head=(12, 2, 0), fL=(.16, .16, .38, 14, 8), fR=(-.17, 0, -.22, 34, -22), W=H((-.10, 1.90, -.10), (-.04, .30, -.95), (0, .95, .30), -.24), gL=-.40)),
        (.33, dict(hips=(0, .025, .02), hipsR=(-8, -3, 0), spine=(-6, -2, 0), chest=(-10, -2, 0), neck=(4, 2, 0), head=(8, 2, 0), fL=(.16, .13, .48, 4, 8), W=H((-.09, 1.88, .10), (-.02, .72, -.70), (0, .70, .72), -.24))),
        (.38, dict(hips=(0, -.13, .16), hipsR=(16, 0, 0), spine=(12, 0, 0), chest=(10, 0, 0), neck=(-6, 0, 0), head=(-6, 0, 0), fL=(.16, .02, .62, -6, 8), fR=(-.17, 0, -.22, 44, -16), gL=-.52, W=H((-.07, 1.46, .62), (.0, .52, .85), (0, -.85, .52), -.24))),
        (.42, dict(hips=(0, -.29, .26), hipsR=(34, 2, 0), spine=(16, 1, 0), chest=(12, 2, 0), neck=(-14, 0, 0), head=(-18, 0, 0), fL=(.16, 0, .67, 0, 8), fR=(-.17, 0, -.22, 58, -12), W=H((-.04, .76, .80), (.02, -.31, .95), (0, -.95, -.31), -.24), gL=-.58)),
        (.47, dict(hips=(0, -.315, .27), hipsR=(37, 2, 0), spine=(17, 1, 0), chest=(13, 2, 0), W=H((-.04, .745, .80), (.02, -.30, .95), (0, -.95, -.30), -.24))),
        (.58, dict(hips=(0, -.29, .25), hipsR=(33, 1, 0), spine=(15, 0, 0), chest=(11, 0, 0), neck=(-12, 0, 0), head=(-14, 0, 0), W=H((-.05, .78, .77), (.02, -.28, .95), (0, -.95, -.28), -.24))),
        (.80, dict(hips=(-.02, -.10, .06), hipsR=(9, -10, -1), spine=(6, -4, 1), chest=(5, -6, 1), neck=(-2, 8, 0), head=(0, 10, 0), fL=(.16, 0, .34, 0, 10), fR=(-.18, 0, -.20, 16, -24), W=H((-.20, 1.12, .38), (.05, .42, .90), (0, -.6, .5), -.24), gL=-.60))], contact=.42))

    # ---- vigil: one knee down, the candle set on the floor with the left hand
    C.append(Clip('vigil', .60, [
        (0, {**idle, 'fL': (.17, 0, .20, 0, 18), 'fR': (-.15, 0, -.16, 0, -20), 'hips': (-.03, -.05, 0)}),
        (.12, dict(hips=(-.03, -.07, .0), hipsR=(4, -18, -3), spine=(2, -8, 2), chest=(2, -10, 3), neck=(2, 12, 0), head=(6, 16, 0), LW=(.26, 1.22, .22), fL=(.17, .06, .32, -10, 12), W=H((-.44, 1.26, .16), (-.10, 1, -.10), (-.8, 0, .6), .30), gR=.30)),
        (.27, dict(hips=(.03, -.30, .16), hipsR=(24, 6, 0), spine=(14, 6, 0), chest=(12, 8, -2), neck=(-4, 0, 0), head=(4, -2, 0), fL=(.19, 0, .46, 0, 12), fR=(-.17, 0, -.22, 42, -14), LW=(.23, .52, .54), W=H((-.44, 1.10, .20), (-.16, 1, -.06), (-.8, 0, .6), .22), gR=.22)),
        (.35, dict(hips=(.045, -.44, .22), hipsR=(34, 10, 1), spine=(18, 8, -2), chest=(14, 10, -4), neck=(-6, 0, 0), head=(6, -2, 0), fR=(-.17, 0, -.22, 62, -10), LW=(.21, .20, .60), eL=(-20, 0, 0), W=H((-.42, .98, .22), (-.18, 1, -.02), (-.8, 0, .6), .12), gR=.12)),
        (.43, dict(hips=(.045, -.43, .21), hipsR=(32, 9, 1), LW=(.21, .21, .60))),
        (.60, dict(hips=(-.02, -.12, .05), hipsR=(8, -4, -2), spine=(6, 2, 2), chest=(6, 2, 2), neck=(3, 2, 0), head=(6, 4, 0), fL=(.17, 0, .28, 0, 18), fR=(-.15, 0, -.16, 18, -16), LW=(.34, 1.02, .30), eL=(0, 0, 0), W=H((-.42, 1.24, .24), (-.02, 1, -.07), (-.75, 0, .66), .28), gR=.28))], contact=.35, world=True))

    # ---- dawnfall: everything the lantern holds, at once
    C.append(Clip('dawnfall', 1.2, [
        (0, {**idle, 'gL': -.05, 'lw': 0}),
        (.16, dict(hips=(0, -.16, -.02), hipsR=(16, 0, 0), spine=(14, 0, 0), chest=(14, 0, 0), neck=(10, 0, 0), head=(16, 0, 0), fL=(.19, 0, .12, 0, 20), fR=(-.19, 0, -.10, 0, -20), W=H((-.09, 1.12, .34), (-.04, 1, -.02), (-.9, 0, .4), .12), gR=.12, gL=-.10, lw=1, ebL=(.85, -.4, -.2), ebR=(-.85, -.4, -.2))),
        (.28, dict(hips=(0, -.18, -.02), hipsR=(18, 0, 0), spine=(15, 0, 0), chest=(15, 0, 0), neck=(12, 0, 0), head=(18, 0, 0), W=H((-.08, 1.08, .34), (-.02, 1, -.03), (-.9, 0, .4), .12))),
        (.47, dict(hips=(0, .045, .02), hipsR=(-6, 0, 0), spine=(-10, 0, 0), chest=(-14, 0, 0), neck=(-6, 0, 0), head=(-10, 0, 0), fL=(.19, 0, .12, 30, 18), fR=(-.19, 0, -.10, 30, -18), W=H((-.06, 1.86, .24), (0, 1, .02), (-.9, 0, .4), .02), gR=.02, gL=-.22)),
        (.53, dict(hips=(0, .05, .02), W=H((-.06, 1.88, .24), (0, 1, .02), (-.9, 0, .4), .02))),
        (.60, dict(hips=(0, -.20, .04), hipsR=(6, 0, 0), spine=(-2, 0, 0), chest=(-8, 0, 0), neck=(-6, 0, 0), head=(-8, 0, 0), fL=(.24, 0, .16, 0, 26), fR=(-.24, 0, -.12, 0, -28), W=H((-.14, 1.03, .40), (0, 1, .02), (-.9, 0, .4), .02), gL=-.18, lw=.9, aL=(.40, -.05, .20))),
        (.68, dict(hips=(0, -.16, .02), hipsR=(-4, 0, 0), spine=(-10, 0, 0), chest=(-18, 0, 0), neck=(-12, 0, 0), head=(-18, 0, 0), lw=0, aL=(.53, .12, -.10), eL=(0, 0, 0), ebL=(.4, -.7, -.5), W=H((-.18, 1.04, .38), (-.03, 1, .0), (-.9, 0, .4), .02))),
        (.90, dict(hips=(0, -.13, .01), hipsR=(-4, 0, 0), spine=(-9, 0, 0), chest=(-16, 0, 0), neck=(-10, 0, 0), head=(-15, 0, 0), aL=(.54, .08, -.10))),
        (1.2, {**idle, 'hips': (-.03, -.08, .02), 'hipsR': (10, -6, -4), 'spine': (11, 2, 3), 'chest': (12, 4, 3), 'neck': (8, 2, 0), 'head': (18, 2, -3), 'fL': (.19, 0, .14, 0, 24), 'fR': (-.17, 0, -.08, 0, -18)})], contact=.60, world=True)); C[-1].burst = .60

    # ---- wickstep, drink, hit, alert
    low = dict(hips=(0, -.22, .12), hipsR=(34, -14, 0), spine=(15, -6, 0), chest=(12, -6, 0), neck=(-14, 8, 0), head=(-22, 10, 0), fL=(.09, .06, .52, 6, 4), fR=(-.09, .10, -.66, 66, -4), lw=0, gR=-.20, aL=(.27, -.30, -.20), eL=(0, 0, 0), ebL=(.5, .1, -.8), ebR=(-.6, .1, -.8), knL=0, knR=0)
    C.append(Clip('dash', .25, [
        (0, {**low, 'hips': (0, -.15, .02), 'hipsR': (18, -8, 0), 'spine': (10, -4, 0), 'fL': (.10, .04, .22, 0, 6), 'fR': (-.10, 0, -.34, 40, -8), 'C': H((-.34, -.36, -.02), (-.40, .10, -.9), (-.75, -.35, .3), -.20)}),
        (.065, {**low, 'C': H((-.33, -.30, -.16), (-.22, .16, -.96), (-.85, -.3, .2), -.20)}),
        (.165, {**low, 'hips': (0, -.24, .13), 'fL': (.09, .05, .50, 4, 4), 'C': H((-.33, -.30, -.17), (-.20, .18, -.96), (-.85, -.3, .2), -.20)}),
        (.25, dict(hips=(0, -.12, .05), hipsR=(16, -10, 0), spine=(10, 4, 0), chest=(8, 8, 0), neck=(-7, -3, 0), head=(-13, -3, 0), fL=(.08, 0, .32, -4, 4), fR=(-.08, .20, -.50, 80, -4), aL=(.30, -.28, -.10), C=H((-.33, -.38, .06), (-.36, .04, -.93), (-.75, -.35, .3), -.20)))], wind=(0, 0, -11), contact=.065))
    C.append(Clip('drink', .60, [
        (0, idle), (.16, dict(hips=(-.045, -.03, -.03), hipsR=(-2, -10, -4), spine=(-2, 2, 2), chest=(-4, 4, 2), neck=(-4, 2, 0), head=(-4, 4, -3), LW=(.05, 1.50, .27), eL=(-30, 0, 0), ebL=(.95, -.1, .1))),
        (.26, dict(hips=(-.045, -.03, -.045), hipsR=(-5, -10, -4), spine=(-6, 2, 2), chest=(-9, 4, 2), neck=(-10, 2, 0), head=(-20, 3, -3), LW=(.03, 1.64, .22), eL=(-46, 0, 0))),
        (.40, dict(hips=(-.045, -.028, -.045), head=(-23, 3, -3), LW=(.03, 1.655, .21))), (.60, idle)], world=True))
    C.append(Clip('hit', .30, [
        (0, {**st, 'hips': (-.02, -.05, -.02), 'hipsR': (2, -14, 0), 'spine': (4, -6, 0), 'chest': (5, -6, 0), 'neck': (4, 8, 0), 'head': (6, 10, 0), 'W': arc(-18, 62, (-.24, 1.18, .25), 1, -.05), 'gR': -.05, 'gL': -.34}),
        (.06, dict(hips=(-.04, -.10, -.14), hipsR=(-9, -26, -6), spine=(-8, -10, -4), chest=(-10, -14, -6), neck=(10, -4, 6), head=(22, -8, 10), fR=(-.20, .02, -.34, 6, -36), W=arc(-30, 70, (-.32, 1.20, .14), 1, -.05))),
        (.14, dict(hips=(-.035, -.10, -.12), hipsR=(0, -22, -4), spine=(2, -9, -2), chest=(2, -11, -3), neck=(8, 2, 3), head=(14, 2, 5), fR=(-.20, 0, -.36, 0, -36))),
        (.30, dict(hips=(-.02, -.05, -.03), hipsR=(3, -14, 0), spine=(4, -6, 0), chest=(5, -6, 0), neck=(4, 8, 0), head=(6, 10, 0), fR=(-.19, 0, -.26, 0, -32), W=arc(-18, 62, (-.24, 1.18, .24), 1, -.05)))], contact=.06))
    C.append(Clip('alert', .60, [
        (0, idle), (.12, dict(hips=(-.045, -.055, -.01), head=(10, 10, -2), neck=(6, 4, 0))), (.24, dict(hips=(-.03, .0, .0), hipsR=(-2, -12, -2), spine=(-2, -2, 1), chest=(-5, -2, 1), neck=(-6, 8, 0), head=(-8, 14, 0), W=H((-.40, 1.36, .28), (-.02, 1, .06), (-.6, 0, .8), .20), gR=.20, LW=(.12, 1.18, .36))),
        (.38, dict(hips=(-.02, -.09, -.02), hipsR=(6, -22, -1), spine=(5, -9, 1), chest=(5, -11, 1), neck=(-2, 12, 0), head=(-2, 18, 0), fL=(.17, 0, .26, 0, 12), fR=(-.17, 0, -.16, 0, -34), W=arc(-14, 40, (-.25, 1.12, .32), 1, -.10), gR=-.10, gL=-.50, lw=1, ebL=(.75, -.45, -.3))),
        (.60, dict(hips=(-.02, -.075, -.02), hipsR=(5, -20, -1), spine=(4, -8, 1), chest=(4, -10, 1), head=(0, 16, 0), W=arc(-16, 44, (-.26, 1.14, .30), 1, -.10)))]))

    # ---- death: down the staff onto both knees, and there stays, head bowed, as at any other bedside
    C.append(Clip('death', 1.5, [
        (0, idle),
        (.14, dict(hips=(-.03, -.07, -.09), hipsR=(-8, -14, -6), spine=(-9, -4, 2), chest=(-12, -4, 2), neck=(-8, 2, 0), head=(-16, 4, 6), LW=(.12, 1.22, .20), fL=(.17, 0, .15, 0, 20), fR=(-.15, 0, -.08, 0, -16), W=H((-.40, 1.30, .22), (-.02, 1, -.05), (-.75, 0, .66), .32))),
        (.34, dict(hips=(-.02, -.22, -.02), hipsR=(14, -8, -4), spine=(12, 0, 2), chest=(12, 2, 0), neck=(8, 2, 0), head=(14, 2, 6), LW=(.10, 1.06, .24), fL=(.16, 0, .10, 20, 14), fR=(-.15, 0, -.12, 34, -14), W=H((-.38, 1.18, .28), (-.04, 1, -.09), (-.75, 0, .66), .20), gR=.20)),
        (.54, dict(hips=(-.01, -.50, -.03), hipsR=(6, -4, -2), spine=(10, 0, 0), chest=(12, 2, -2), neck=(10, 2, 0), head=(20, 0, 8), fL=(.15, .02, -.22, 74, 10), fR=(-.15, .02, -.30, 78, -10), knL=.08, knR=.08, LW=(.13, .84, .24), W=H((-.36, .98, .32), (-.10, 1, -.10), (-.75, 0, .66), .02), gR=.02)),
        (.62, dict(hips=(0, -.475, -.04), hipsR=(8, -3, -2))),
        (.86, dict(hips=(0, -.575, -.13), hipsR=(8, 0, 1), spine=(18, 0, -2), chest=(20, 0, -3), neck=(16, 0, 0), head=(26, 0, 4), fL=(.15, .03, -.30, 84, 8), fR=(-.15, .03, -.34, 84, -8), LW=(.17, .50, .26), W=H((-.42, .70, .36), (-.42, .90, -.02), (-.75, -.2, .6), -.10), gR=-.10)),
        (1.12, dict(hips=(0, -.62, -.19), hipsR=(14, 2, 3), spine=(26, 0, -4), chest=(27, 0, -5), neck=(20, 0, 0), head=(33, 0, 6), LW=(.20, .33, .22), W=H((-.40, .30, .36), (-.90, .22, .36), (.2, -.5, .8), -.10))),
        (1.24, dict(hips=(0, -.63, -.19), hipsR=(17, 2, 3), spine=(28, 0, -4), chest=(29, 0, -5), LW=(.20, .29, .20), W=H((-.38, .13, .34), (-.93, .0, .36), (.36, .0, .93), -.10))),
        (1.5, dict(hips=(0, -.63, -.19), hipsR=(16, 2, 3), spine=(27, 0, -4), chest=(28, 0, -5), neck=(20, 0, 0), head=(34, 0, 6), LW=(.20, .30, .20), W=H((-.38, .13, .34), (-.93, .0, .36), (.36, .0, .93), -.10)))], world=True))
    return C

# ------------------------------------------------------------------------------------------------ secondary rigs

def chain_sets(RIG):
    hem = []; from_ring = {'hemFL': 30, 'hemSL': 90, 'hemBL': 150, 'hemBR': 210, 'hemSR': 270, 'hemFR': 330}
    for n, a in from_ring.items():
        r = math.radians(a); tip = V(sin(r) * .43, .12, cos(r) * .43 * .86); hem.append(dict(bones=[n + '1', n + '2'], tip=tip, freq=1.9, damp=.38, drag=1.0, rad=.125 if 'F' in n or 'B' in n else .105, soft=.45, out=V(sin(r), 0, cos(r)), keep=.11))
    cloth = rg.Chains(RIG, hem, legs=1.0, floor=.05)
    back = rg.Chains(RIG, [dict(bones=['tail1', 'tail2'], tip=V(0, .40, -.46), freq=1.3, damp=.4, drag=1.3, hang=.8, limit=60, rad=.20, soft=.5, out=V(0, 0, -1), keep=.17), dict(bones=['hood'], tip=V(0, 1.49, -.285), freq=3.4, damp=.3, drag=.5, hang=.25, limit=45)], legs=1.0, floor=.06)
    lamp = rg.Chains(RIG, [dict(bones=['chain', 'lantern'], tip=V(.30, .36, .07), freq=.55, damp=.85, drag=.12, rad=.17, soft=1.0, out=V(1, 0, 0), keep=.24)], legs=1.0, floor=.05)
    return [cloth, back, lamp]

def extra(bp, P, R, X):
    g = bp.rig.index; i, a, c = g['pauldron'], g['armL'], g['chest']; q = rg.mat_quat(R[c].T @ R[a]); R[i] = R[c] @ rg.quat_mat(norm(q * V(.45, .45, .45, 1))); X[i] = X[a]

def bake_all(RIG, only=None):
    bp = rg.Biped(RIG, extra=extra, foot_ball=.168); sets = chain_sets(RIG); out = []
    for c in clips():
        if only and c.name not in only: continue
        gust = getattr(c, 'gust', None); burst = getattr(c, 'burst', None)
        if burst:
            def gust(t, b=burst): e = max(0, t - 1.0 - b); k = math.exp(-e * 5) * (t - 1.0 > b); return V(0, 15 * k, 0)
        c.compile(bp); ts = c.times(); fr = rg.solve_all(c, bp, ts)
        for s in sets: s.run(fr, np.diff(ts), c.wind, c.loop, wind_fn=gust)
        if c.post: c.post(ts, fr, bp)
        out.append((c, ts, fr)); print(f'{c.name:9s} {c.length:.3f} s  {len(ts)} frames  reach {c.overs}' + (f'  contact {c.contact}' if c.contact else '') + (f'  stride {c.speed:.2f} m/s' if hasattr(c, 'speed') else ''), flush=True)
    return out

def main(build, RIG, WF):
    a = sys.argv; model = build(); only = a[a.index('--clips') + 1].split(',') if '--clips' in a else None; B = bake_all(RIG, only)
    if '--preview' in a:
        from lib import preview
        strips(model, B, a[a.index('--preview') + 1], preview)
    if '--no-export' not in a and not only: rg.finish('mourner', model, RIG, [(c.name, ts, fr) for c, ts, fr in B], REPO)

def strips(model, B, out, preview, n=12, prefix='hero', cell=(2.7, 2.3), px=270, yaw=35, center=.80):
    os.makedirs(out, exist_ok=True)
    for c, ts, fr in B:
        k = np.unique(np.round(np.linspace(0, len(ts) - (2 if c.loop else 1), min(n, len(ts)))).astype(int))
        if c.contact: k = np.unique(np.append(k, np.argmin(np.abs(ts - c.contact))))
        preview.sheet(model, [fr[i] for i in k], f'{out}/{prefix}-{c.name}.png', cols=6 if len(k) > 5 else len(k), cell=cell, px=px, yaw=yaw, center_y=center, labels=[f'{ts[i]:.2f}' + ('  CONTACT' if c.contact and abs(ts[i] - c.contact) < .018 else '') for i in k])
