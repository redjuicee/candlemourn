"""Osmer's moves. He is heavy, old and careful of what he thinks he is holding: the left arm leaves its cradle only when it must.
His feet are never seen; the pool of wax drags after the body (bones robe0..7)."""
import math
import numpy as np
from lib import rig as rg
from lib.rig import V, Clip, smooth, lerp, norm, gait
from mourner_anim import strips, REPO

sin, cos, pi = math.sin, math.cos, math.pi
D = lambda **k: k

def clips(p):
    """p: the Biped, for rest positions."""
    C = []; ch = p.p('chest'); CR = p.p('handL') - ch     # the cradle, in chest space
    # his standing shape: bowed over the arm, right hand hanging low
    S = D(hips=(0, -.05, 0), hipsR=(1, 0, 0), spine=(1, 3, 0), chest=(0, 4, 0), neck=(-2, 4, 2), head=(-4, 9, 6), fL=(.20, 0, .10, 0, 12), fR=(-.20, 0, -.08, 0, -14), aL=CR, aR=(-.68, -.88, .20), eR=(-6, 0, 0), ebR=(-.75, -.35, -.55), ebL=(.80, -.55, -.10),
          cR=(8, 14, 6), cL=(0, 0, 0), jaw=0.0, eL=(0, 0, 0), clavL=(0, 0, 0), clavR=(0, 0, 0), knL=.1, knR=.1)
    def rock(t, P, T, k=1.0):   # the arm rocks, always
        a = 2 * pi * t / T; P['aL'] = P['aL'] + V(.030 * sin(a), .014 * sin(2 * a), .014 * cos(a)) * k; P['eL'] = P['eL'] + V(0, 0, 4 * sin(a)) * k; P['cL'] = P['cL'] + V(3 * sin(a + 1), 4 * sin(a + .4), 0) * k; return P
    def idle(t, P):
        T = 3.0; a = 2 * pi * t / T; b = sin(a); rock(t, P, T); P['hips'] = P['hips'] + V(.028 * sin(a - .4), -.012 + .010 * sin(2 * a), 0); P['hipsR'] = P['hipsR'] + V(0, 0, -1.6 * sin(a - .4)); P['spine'] = P['spine'] + V(-1.2 * b, 1.5 * sin(a - .2), 1.4 * sin(a - .4)); P['chest'] = P['chest'] + V(-1.6 * b, 1.2 * b, 0)
        P['head'] = P['head'] + V(2.2 * sin(a - .9), 3 * sin(a - .5), 2.5 * sin(a - .7)); P['aR'] = P['aR'] + V(.012 * sin(a - 1), .012 * b, .022 * sin(a - 1.2)); P['cR'] = P['cR'] + V(4 * sin(a - 1.4), 6 * sin(a - 1.8), 0); P['clavR'] = V(0, .012 * b, 0); P['clavL'] = V(0, .012 * b, 0); return P
    C.append(Clip('idle', 3.0, [(0, S), (3.0, {})], True, idle))

    def going(T, st, z, lean, amp, armz):
        def f(t, P):
            q = t / T; a = 2 * pi * q; P['fL'] = gait(q, st, *z, .10, strike=-8, toeoff=32, fold=30, x=.18, yaw=8); P['fR'] = gait(q + .5, st, *z, .10, strike=-8, toeoff=32, fold=30, x=-.18, yaw=-8); c, s = cos(a), sin(a); d = cos(2 * a - 2 * pi * st)
            P['hips'] = P['hips'] + V(.055 * amp * sin(a - .3), -.030 * amp * d, .03 * amp * sin(2 * a - .5)); P['hipsR'] = P['hipsR'] + V(lean * .4 + 1.5 * d, -6 * amp * c, -3.2 * amp * sin(a - .2)); P['spine'] = P['spine'] + V(lean * .35, 5 * amp * c, 2.6 * amp * sin(a - .2)); P['chest'] = P['chest'] + V(lean * .25 - 1.5 * d, 5 * amp * c, 1.8 * amp * sin(a - .5))
            P['neck'] = P['neck'] + V(-lean * .2, -2 * c, 0); P['head'] = P['head'] + V(-lean * .25 + 2.0 * amp * cos(2 * a - 4.2), -3 * c, -2.5 * amp * sin(a - .6)); P['aR'] = P['aR'] + V(-.03 * abs(c), .05 * c * c, armz * c); P['eR'] = P['eR'] + V(12 * sin(a - .8), 0, 0); P['cR'] = P['cR'] + V(8 * sin(a - 1.2), 10 * sin(a - 1.6), 0); return rock(t, P, T, .8)
        return f
    W = 1.6; C.append(Clip('walk', W, [(0, S), (W, {})], True, going(W, .62, (.50, -.52), 12, 1.5, .24))); C[-1].speed = 1.02 / (.62 * W); C[-1].drag = .10
    W = .9; C.append(Clip('run', W, [(0, {**S, 'hips': (0, -.14, .04), 'aR': (-.62, -.52, .10), 'cR': (-14, 4, -10)}), (W, {})], True, going(W, .50, (.60, -.66), 48, 1.6, .26))); C[-1].speed = 1.26 / (.50 * W); C[-1].drag = .24

    # ---- sweep: the right arm gathers wax behind him and throws it across the floor
    C.append(Clip('attack', 1.4, [
        (0, S),
        (.26, D(hips=(-.05, -.12, -.04), hipsR=(6, -16, -2), spine=(8, -10, 2), chest=(8, -12, 3), neck=(4, 14, 0), head=(6, 24, 3), aR=(-.72, -.62, -.12), cR=(-6, 0, -8), eR=(0, 0, 0))),
        (.56, D(hips=(-.12, .0, -.16), hipsR=(-3, -34, -5), spine=(-4, -20, 5), chest=(-6, -26, 8), neck=(6, 26, 0), head=(6, 40, 4), fL=(.22, .10, .24, 0, 6), aR=(-1.06, .66, -.42), ebR=(-.6, -.2, -.9), cR=(-20, -12, -18), eR=(-26, 0, 0), jaw=8.0, clavR=(-.02, .07, -.03))),
        (.62, D(hips=(-.11, .0, -.15), hipsR=(-3, -36, -5), aR=(-1.08, .70, -.46))),
        (.725, D(hips=(-.03, -.14, .06), hipsR=(11, -10, 0), spine=(10, -8, 1), chest=(8, -12, 2), neck=(0, 10, 0), head=(0, 18, 0), fL=(.24, 0, .46, -4, 8), RW=(-1.22, .98, .42), cR=(-10, 0, -14), clavR=(0, 0, .04), jaw=16.0)),
        (.80, D(hips=(.08, -.30, .26), hipsR=(26, 16, 2), spine=(15, 10, -3), chest=(12, 10, -4), neck=(-8, -4, 0), head=(-12, -4, 0), fL=(.24, 0, .48, 0, 8), fR=(-.20, 0, -.10, 26, -14), RW=(-.05, .36, 1.38), cR=(0, 6, -8), eR=(-12, 0, 0), clavR=(.05, -.02, .08), jaw=20.0)),
        (.87, D(hips=(.12, -.31, .28), hipsR=(25, 34, 4), spine=(13, 20, -5), chest=(10, 24, -6), neck=(-8, -14, 0), head=(-10, -20, 0), RW=(.78, .42, 1.12), aL=CR + V(.06, .06, -.04))),
        (1.0, D(hips=(.12, -.25, .24), hipsR=(19, 42, 4), spine=(10, 24, -5), chest=(7, 30, -6), neck=(-5, -20, 0), head=(-6, -28, 0), aR=(.58, -.40, .46), cR=(10, 22, 6), jaw=8.0)),
        (1.4, S)], contact=.80)); C[-1].wave = 1

    # ---- both hands to the floor: he lets the cradle down, gently, and the other hand falls like a door
    C.append(Clip('attack2', 1.8, [
        (0, S),
        (.36, D(hips=(0, -.16, -.03), hipsR=(12, 0, 0), spine=(10, 0, 0), chest=(9, 0, 0), neck=(8, 2, 0), head=(14, 6, 3), aR=(-.58, -.70, .22), cR=(20, 30, 10))),
        (.80, D(hips=(0, .03, -.16), hipsR=(-9, -4, 0), spine=(-9, -2, 0), chest=(-14, -4, 0), neck=(-6, 2, 0), head=(-10, 4, 0), RW=(-.62, 3.06, .10), ebR=(-.9, .0, -.3), eR=(-20, 0, 0), cR=(-18, -10, -16), aL=CR + V(-.02, .20, -.03), jaw=14.0, clavR=(.0, .10, 0), clavL=(0, .05, 0))),
        (.96, D(hips=(0, .035, -.15), hipsR=(-10, -4, 0), chest=(-15, -4, 0), RW=(-.62, 3.10, .06))),
        (1.04, D(hips=(0, -.26, .10), hipsR=(28, 0, 0), spine=(18, 0, 0), chest=(14, 0, 0), neck=(-4, 0, 0), head=(-4, 0, 0), aR=(-.50, .36, .98), cR=(-10, 0, -14), aL=CR + V(.12, -.22, .20), jaw=20.0)),
        (1.10, D(hips=(0, -.64, .22), hipsR=(40, 0, 0), spine=(28, 0, 0), chest=(26, 0, 0), neck=(-18, 0, 0), head=(-26, 0, 0), RW=(-.42, .16, 1.34), LW=(.36, .16, 1.10), RH=((-.12, -.12, 1), (0, -1, -.1)), LH=((-.75, .0, .65), (0, 1, 0)), cR=(-8, -30, -14), cL=(-8, -14, 0), fL=(.26, 0, .30, 0, 12), fR=(-.26, 0, .0, 30, -14), knL=.4, knR=.4, ebR=(-.9, .2, -.3), ebL=(.9, .2, -.3), jaw=24.0, clavR=(0, 0, .04), clavL=(0, 0, .04))),
        (1.18, D(hips=(0, -.67, .23), hipsR=(42, 0, 0), RW=(-.42, .13, 1.34), LW=(.36, .14, 1.10))),
        (1.36, D(hips=(0, -.62, .20), hipsR=(38, 0, 0), spine=(27, 0, 0), chest=(24, 0, 0), neck=(-12, 0, 0), head=(-10, 4, 0), RW=(-.42, .13, 1.32), LW=(.34, .18, 1.08), jaw=8.0)),
        (1.62, D(hips=(0, -.20, .04), hipsR=(18, 0, 0), spine=(14, 0, 0), chest=(12, 2, 0), neck=(6, 4, 0), head=(14, 8, 3), aL=CR + V(0, -.05, .04), aR=(-.46, -.72, .36), eL=(0, 0, 0), eR=(-10, 0, 0), cL=(4, 6, 0), cR=(4, 8, 0), ebL=(.80, -.55, -.10), ebR=(-.75, -.35, -.55), clavR=(0, 0, 0), clavL=(0, 0, 0))),
        (1.8, S)], contact=1.10))

    # ---- reach: one long arm, a hand that closes on nothing
    C.append(Clip('reach', 1.2, [
        (0, S),
        (.24, D(hips=(-.04, -.10, -.12), hipsR=(0, -20, -3), spine=(2, -14, 3), chest=(0, -20, 4), neck=(4, 16, 0), head=(4, 28, 2), aR=(-.74, -.10, -.14), ebR=(-.7, -.1, -.7), cR=(24, 40, 16), eR=(-20, 0, 0), jaw=4.0)),
        (.46, D(hips=(-.05, -.09, -.18), hipsR=(-4, -26, -3), spine=(-2, -18, 3), chest=(-4, -26, 5), aR=(-.78, .0, -.34), cR=(34, 54, 20), fL=(.20, .08, .28, -4, 6))),
        (.54, D(hips=(.02, -.16, .12), hipsR=(12, 4, 0), spine=(8, 8, -1), chest=(8, 10, -2), neck=(-2, 0, 0), head=(-6, -2, 0), fL=(.22, .01, .50, -4, 6), RW=(-.42, 1.75, 1.15), cR=(-10, -4, -14), clavR=(0, .02, .06), jaw=16.0)),
        (.60, D(hips=(.06, -.25, .32), hipsR=(22, 22, 2), spine=(12, 18, -3), chest=(12, 22, -4), neck=(-10, -14, 0), head=(-14, -20, 0), fL=(.22, 0, .50, 0, 6), fR=(-.20, 0, -.12, 34, -10), RW=(-.04, 1.28, 1.74), RH=((.0, .0, 1), (.45, -.85, 0)), cR=(-20, -14, -22), clavR=(.05, .04, .16), jaw=24.0)),
        (.70, D(hips=(.06, -.25, .32), RW=(-.04, 1.27, 1.72), cR=(44, 60, 26))),
        (.80, D(hips=(.04, -.20, .20), hipsR=(15, 10, 1), spine=(9, 8, -1), chest=(9, 6, -1), neck=(-4, -4, 0), head=(-4, -4, 0), RW=(-.30, 1.35, 1.05), cR=(54, 72, 30), clavR=(0, .03, .02), jaw=8.0)),
        (1.2, S)], contact=.60))

    # ---- the lamps go out: he raises his hand to them and pinches
    C.append(Clip('snuffout', 2.0, [
        (0, S),
        (.40, D(hips=(0, -.13, -.02), hipsR=(8, -4, 0), spine=(9, 0, 0), chest=(9, 0, 0), neck=(8, 4, 0), head=(16, 10, 4), aR=(-.42, -.50, .46), cR=(10, 20, 6))),
        (1.00, D(hips=(0, .04, -.06), hipsR=(-6, -4, 0), spine=(-7, -2, 0), chest=(-13, -4, 0), neck=(-12, 0, 0), head=(-20, 2, 0), RW=(-.72, 3.10, .42), ebR=(-.9, -.2, -.3), RH=((.1, 1, .25), (.35, -.2, .9)), cR=(-10, 0, -20), aL=CR + V(-.03, .30, -.03), cL=(6, 10, 0), clavR=(0, .12, 0), clavL=(0, .08, 0), fL=(.20, 0, .10, 10, 12), fR=(-.20, 0, -.08, 10, -14), jaw=10.0)),
        (1.14, D(hips=(0, .045, -.06), RW=(-.72, 3.14, .42), cR=(-16, -4, -26), jaw=12.0)),
        (1.20, D(hips=(0, .02, -.05), chest=(-11, -4, 0), head=(-14, 2, 0), RW=(-.70, 3.04, .46), cR=(58, 66, 34), jaw=2.0)),
        (1.32, D(hips=(0, -.08, .0), hipsR=(4, -2, 0), spine=(4, 0, 0), chest=(2, 0, 0), neck=(2, 2, 0), head=(4, 6, 0), aR=(-.64, .62, .46), cR=(62, 70, 36), fL=(.20, 0, .10, 0, 12), fR=(-.20, 0, -.08, 0, -14))),
        (1.58, D(hips=(0, -.13, .02), hipsR=(8, 0, 0), spine=(9, 2, 0), chest=(9, 3, 0), neck=(9, 4, 2), head=(16, 10, 5), aR=(-.50, -.50, .30), eR=(-10, 0, 0), aL=CR + V(-.01, .05, -.01), cR=(30, 40, 16), clavR=(0, 0, 0), clavL=(0, 0, 0), jaw=0.0)),
        (2.0, S)], contact=1.20))

    # ---- summon: palm up, he lifts the rows out of their niches
    C.append(Clip('summon', 1.6, [
        (0, S),
        (.34, D(hips=(-.04, -.20, .04), hipsR=(18, -8, -2), spine=(14, -4, 1), chest=(12, -6, 2), neck=(0, 6, 0), head=(4, 12, 2), aR=(-.62, -.86, .42), cR=(-10, 0, -14), RH=((-.1, -.35, .9), (.1, .9, .35)))),
        (.90, D(hips=(-.02, .0, -.06), hipsR=(-3, -8, 0), spine=(-4, -4, 0), chest=(-9, -8, 1), neck=(-7, 6, 0), head=(-12, 10, 0), aR=(-.92, .34, .56), ebR=(-.6, -.75, -.1), RH=((-.2, .45, .9), (.1, .9, -.4)), cR=(12, 20, -6), aL=CR + V(0, .08, -.02), jaw=18.0, clavR=(0, .06, 0))),
        (1.12, D(hips=(-.02, .005, -.06), aR=(-.92, .40, .58), cR=(30, 40, 10), jaw=22.0)),
        (1.6, S)], contact=.90))

    # ---- frenzy: badly, with everything he has left
    F = D(hips=(0, -.20, .08), hipsR=(18, 0, 0), spine=(12, 0, 0), chest=(10, 0, 0), neck=(-6, 0, 0), head=(-8, 0, 0), fL=(.26, 0, .26, 0, 12), fR=(-.24, 0, -.14, 22, -14), aL=CR + V(.05, .05, -.05), ebR=(-.8, .1, -.6), eR=(0, 0, 0), clavR=(0, 0, .03), jaw=18.0, cL=(8, 14, 0))
    k0 = {**S, **F, 'hips': (-.04, -.12, -.02), 'hipsR': (10, -8, -2), 'spine': (8, -6, 2), 'chest': (4, -8, 3), 'neck': (-2, 8, 0), 'head': (-2, 12, 6), 'aR': (-.88, -.02, .22), 'cR': (-6, 0, -10)}
    C.append(Clip('frenzy', .9, [
        (0, k0),
        (.17, D(hips=(-.10, -.05, -.08), hipsR=(4, -26, -4), spine=(2, -16, 5), chest=(-4, -22, 7), neck=(2, 20, 0), head=(2, 32, 8), aR=(-1.00, .56, -.22), cR=(-18, -10, -16), jaw=10.0)),
        (.24, D(hips=(-.02, -.18, .10), hipsR=(14, -6, -1), spine=(9, -4, 1), chest=(6, -6, 2), neck=(-3, 8, 0), head=(-4, 12, 2), aR=(-.84, -.04, .50), jaw=20.0)),
        (.30, D(hips=(.06, -.27, .24), hipsR=(24, 16, 2), spine=(14, 10, -3), chest=(11, 12, -4), neck=(-9, -8, 0), head=(-12, -10, -4), RW=(-.08, .72, 1.42), cR=(0, 6, -10), jaw=26.0)),
        (.38, D(hips=(.09, -.27, .25), hipsR=(23, 34, 4), spine=(12, 20, -5), chest=(9, 26, -7), neck=(-8, -18, 0), head=(-10, -26, -6), RW=(.72, .66, 1.12), jaw=18.0)),
        (.52, D(hips=(.09, -.17, .08), hipsR=(12, 42, 4), spine=(6, 24, -5), chest=(0, 32, -7), neck=(-3, -24, 0), head=(-2, -36, -8), aR=(.56, .16, .44), cR=(16, 26, 8), ebR=(-.6, .5, .3), jaw=8.0)),
        (.62, D(hips=(.03, -.18, .13), hipsR=(15, 14, 1), spine=(9, 10, -1), chest=(6, 16, -2), neck=(-5, -8, 0), head=(-6, -12, -2), RW=(.45, .95, 1.22), cR=(-4, 0, -8), jaw=20.0)),
        (.70, D(hips=(-.05, -.26, .22), hipsR=(22, -14, -2), spine=(13, -8, 3), chest=(10, -8, 4), neck=(-8, 8, 0), head=(-10, 10, 4), RW=(-.25, .80, 1.44), cR=(-20, -14, -20), ebR=(-.8, .1, -.6), jaw=26.0)),
        (.78, D(hips=(-.08, -.22, .14), hipsR=(18, -22, -3), spine=(11, -14, 4), chest=(8, -18, 6), neck=(-6, 14, 0), head=(-8, 20, 6), aR=(-.94, -.16, .44), jaw=20.0)),
        (.90, dict(k0))], loop=True, contact=.30))

    # ---- hit, alert
    C.append(Clip('hit', .30, [(0, S), (.06, D(hips=(-.02, -.09, -.10), hipsR=(-4, -6, -3), spine=(-3, -4, -2), chest=(-5, -8, -4), neck=(12, -6, 4), head=(20, -12, 10), aR=(-.58, -.60, .12), aL=CR + V(.03, .03, -.04), cL=(8, 16, 0), cR=(-10, -6, -10), jaw=10.0)), (.14, D(hips=(-.015, -.09, -.08), hipsR=(2, -4, -2), spine=(4, -1, -1), chest=(5, -2, -2), neck=(12, 0, 3), head=(16, 0, 8))), (.30, S)], contact=.06))
    C.append(Clip('alert', .60, [(0, S), (.10, D(head=(16, 14, 8), hips=(0, -.08, 0))), (.30, D(hips=(0, -.02, -.05), hipsR=(-1, -6, 0), spine=(-2, -6, 1), chest=(-4, -10, 2), neck=(-7, 2, 0), head=(-10, 4, -4), aR=(-.60, -.60, .16), aL=CR + V(.05, .07, -.06), cL=(10, 18, 0), cR=(-12, -8, -14), jaw=6.0)), (.44, D(head=(-8, 3, -3))), (.60, D(hips=(0, -.05, -.02), hipsR=(2, -5, 0), spine=(2, -4, 1), chest=(1, -7, 1), neck=(0, 3, 0), head=(-2, 5, -2), jaw=2.0))]))

    # ---- kneel: he gives up the snuffer. The right hand ends open on his knee side, palm up
    down = D(hips=(0, -.78, -.10), hipsR=(5, 2, 1), spine=(8, 3, 0), chest=(8, 5, 0), neck=(-4, 3, 2), head=(-16, 5, 7), fL=(.24, .04, -.42, 82, 10), fR=(-.24, .04, -.46, 82, -10), knL=.12, knR=.12, RW=(-.36, .82, .78), RH=((.22, .0, 1), (0, 1, 0)), cR=(6, 14, -6), aL=CR + V(-.02, .02, .02), ebR=(-.8, -.5, -.3), jaw=2.0)
    C.append(Clip('kneel', 1.5, [(0, S), (.28, D(hips=(.02, -.10, -.10), hipsR=(-3, 3, 2), spine=(0, 2, 0), chest=(-3, 2, 0), neck=(-2, 0, 0), head=(-6, 2, 0), aR=(-.55, -.55, .10), cR=(-6, 0, -8), jaw=12.0)), (.66, D(hips=(.03, -.44, -.04), hipsR=(16, 4, 3), spine=(14, 2, 0), chest=(13, 3, 0), neck=(6, 2, 0), head=(12, 6, 4), fL=(.22, .02, -.05, 46, 10), fR=(-.22, .04, -.30, 74, -12), aR=(-.55, -.70, .34), jaw=6.0)), (.98, {**down, 'hips': (0, -.80, -.08), 'hipsR': (12, 2, 1), 'spine': (15, 3, 0), 'chest': (17, 5, 0), 'neck': (10, 4, 0), 'head': (16, 8, 5)}), (1.14, {**down, 'hips': (0, -.77, -.10), 'head': (10, 8, 5), 'neck': (6, 4, 1)}), (1.5, down)], contact=.98)); C[-1].spread = .16
    # ---- speak: to the arm, not to you
    def talk(t, P):
        T = 2.4; a = 2 * pi * t / T; rock(t, P, T, 1.1); b = sin(a); j = max(0, sin(3 * a)) * (.65 + .35 * sin(a + .6)) + .6 * max(0, sin(5 * a + 1)) * max(0, -b); P['jaw'] = np.asarray(3 + 17 * j); P['head'] = P['head'] + V(3 * sin(2 * a) - 2 * j, 7 * sin(a - .4), 5 * sin(a + .5)); P['neck'] = P['neck'] + V(2 * sin(2 * a - .5), 3 * b, 0); P['chest'] = P['chest'] + V(-1.5 * sin(2 * a), 3 * b, 1.5 * sin(a)); P['hips'] = P['hips'] + V(.022 * sin(a - .3), -.008 * cos(2 * a), 0)
        P['aR'] = P['aR'] + V(.05 * sin(a + .4), .07 * sin(2 * a - .8), .06 * b); P['cR'] = P['cR'] + V(8 * sin(2 * a), 10 * sin(2 * a - .5), 6 * b); P['eR'] = P['eR'] + V(-10 * sin(2 * a - .4), 0, 0); return P
    C.append(Clip('speak', 2.4, [(0, {**S, 'aR': (-.40, -.30, .52), 'eR': (-26, 0, 0), 'cR': (4, 16, -4), 'neck': (-3, 2, 2), 'head': (-9, 6, 4)}), (2.4, {})], True, talk))
    # ---- death: folds over the arm, all the way, and cools
    C.append(Clip('death', 1.6, [(0, S), (.16, D(hips=(-.03, -.06, -.14), hipsR=(-9, -4, -3), spine=(-8, -2, 0), chest=(-12, -4, 0), neck=(-10, 0, 0), head=(-20, 0, 6), aR=(-.70, -.20, .10), cR=(-18, -10, -18), jaw=22.0)), (.50, D(hips=(0, -.42, -.04), hipsR=(12, 0, 0), spine=(14, 0, 0), chest=(12, 2, 0), neck=(6, 2, 0), head=(12, 4, 5), fL=(.22, .02, -.05, 46, 10), fR=(-.22, .04, -.25, 74, -12), aR=(-.55, -.66, .36), cR=(4, 8, 0), jaw=10.0)),
        (.80, {**down, 'hips': (0, -.82, -.06), 'hipsR': (18, 0, 0), 'RW': (-.52, .40, .74)}), (.92, D(hips=(0, -.79, -.07))), (1.24, D(hips=(.03, -.86, -.06), hipsR=(32, 4, 3), spine=(31, 4, 0), chest=(30, 6, -2), neck=(16, 4, 0), head=(20, 8, 6), aL=CR + V(-.02, -.04, -.06), RW=(-.52, .14, 1.00), RH=((-.2, -.05, 1), (.2, 1, 0)), cR=(16, 26, 4), jaw=4.0)), (1.34, D(hipsR=(35, 4, 3), hips=(.03, -.87, -.06))), (1.6, D(hipsR=(34, 4, 3), hips=(.03, -.87, -.06), jaw=0.0))], contact=.80)); C[-1].spread = .22
    for c in C:   # a man this size turns less than he means to
        if c.name in ('attack', 'reach', 'frenzy'):
            for _, k in c.keys:
                for n in ('hipsR', 'spine', 'chest', 'neck', 'head'):
                    if n in k: k[n] = (k[n][0], k[n][1] * .66, k[n][2])
    return C

def extra(bp, P, R, X):
    """Fingers and jaw. cR / cL: curl of the first joint, of the second, and of the thumb, in degrees (+ closes)."""
    from osmer import FR0, PR, FL0, UPL
    g = bp.rig.index; ax = {'R': np.cross(FR0, PR), 'L': np.cross(FL0, UPL)}
    for S, f0 in (('R', FR0), ('L', FL0)):
        c = np.asarray(P.get('c' + S, (0, 0, 0)), float); h = g['hand' + S]; a, b = g[f'fingers{S}1'], g[f'fingers{S}2']; q1 = rg.axis_angle(ax[S], math.radians(c[0])); q2 = rg.axis_angle(ax[S], math.radians(c[1])); r = bp.rig.rest
        X[a] = X[h] + R[h] @ (r[a] - r[h]); R[a] = R[h] @ q1; X[b] = X[a] + R[a] @ (r[b] - r[a]); R[b] = R[a] @ q2
        if S == 'R': t = g['thumbR']; X[t] = X[h] + R[h] @ (r[t] - r[h]); R[t] = R[h] @ rg.axis_angle(ax[S], math.radians(c[2]))
    j, h = g['jaw'], g['head']; X[j] = X[h] + R[h] @ (bp.rig.rest[j] - bp.rig.rest[h]); R[j] = R[h] @ rg.rx(float(P.get('jaw', 0)))

def pool(clip, ts, fr, bp):
    """The wax on the floor follows the hips late and heavily, bunches out when he sinks, and drags backwards as he walks."""
    g = bp.rig.index; n = len(ts); ids = [g[f'robe{i}'] for i in range(8)]; rest = bp.rig.rest[ids]; h0 = bp.p('hips'); tg = []
    for R, X in fr:
        h = X[g['hips']] - h0; f = R[g['hips']] @ V(0, 0, 1); yaw = math.atan2(f[0], f[2]); q = rg.ry(math.degrees(yaw) * .45); low = max(0, -h[1] - .15); tg.append((rest @ q.T) * (1 + min(.20, low * .28)) + V(h[0] * .8, 0, h[2] * .8))
    tg = np.array(tg); k = (2 * pi * 1.5) ** 2; d = 2 * .75 * 2 * pi * 1.5; p = tg[0].copy(); v = np.zeros_like(p); loops = 5 if clip.loop else 1; out = np.zeros((n, 8, 3)); out[0] = p
    for L in range(loops):
        for i in range(n - 1):
            h = (ts[i + 1] - ts[i]) / 6
            for s in range(6): t = lerp(tg[i], tg[i + 1], (s + 1) / 6); v += (k * (t - p) - d * v) * h; p = p + v * h
            out[i + 1] = p
        if clip.loop: 
            if L == loops - 1: out[0] = first
            first = p.copy()
    if clip.loop:
        e = out[n - 1] - out[0]; out = out - e[None] * (np.arange(n) / (n - 1))[:, None, None]
    dr = getattr(clip, 'drag', 0)
    if dr:   # surges: each part of the rim is hauled forward by its own knee, then slides back
        for m in range(n):
            a = 2 * pi * ts[m] / clip.length
            for i in range(8): th = i * pi / 4; side = sin(th); w = a if side >= 0 else a + pi; out[m, i] += V(0, 0, dr * (abs(side) * .8 + .2) * cos(w - .5 - .5 * (1 - cos(th))) - dr * .9 * (1 - .4 * cos(th)))
    for m, (R, X) in enumerate(fr):
        for i, b in enumerate(ids): X[b] = out[m, i]; R[b] = np.eye(3)

def bake_all(RIG, only=None):
    bp = rg.Biped(RIG, extra=extra, weapon=False, foot_ball=.20, foot_heel=-.10); from osmer import PR, UPL; bp.palm = {'R': PR, 'L': UPL}; bp.default.update(cR=V(0, 0, 0), cL=V(0, 0, 0), jaw=np.array(0.0)); out = []
    for c in clips(bp):
        if only and c.name not in only: continue
        c.compile(bp); ts = c.times(); fr = rg.solve_all(c, bp, ts); pool(c, ts, fr, bp); out.append((c, ts, fr)); print(f'{c.name:9s} {c.length:.3f} s  {len(ts)} frames  reach {c.overs}' + (f'  contact {c.contact}' if c.contact else '') + (f'  stride {c.speed:.2f} m/s' if hasattr(c, 'speed') else ''), flush=True)
    return out

def main(build, RIG):
    import sys
    a = sys.argv; model = build(); only = a[a.index('--clips') + 1].split(',') if '--clips' in a else None; B = bake_all(RIG, only)
    if '--preview' in a:
        from lib import preview
        strips(model, B, a[a.index('--preview') + 1], preview, prefix='osmer', cell=(4.4, 4.0), center=1.25)
    if '--no-export' not in a and not only: rg.finish('osmer', model, RIG, [(c.name, ts, fr) for c, ts, fr in B], REPO)
