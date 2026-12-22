"""How the Long Field's people move (signs and channels: enemy_anim, weir_rig, field_rig). Everything they do is work: nobody here
swings at anyone, they are in the way of the harvest. The Crowman does not move at all; he is only ever somewhere else.
"""
import math
import numpy as np
from PIL import Image
import enemy_sheets
from enemy_geo import V, unit, rot, smooth
from enemy_anim import Clip, FPS
from enemy_clips import add, stride, wave
from enemy_preview import Scene
from weir_clips import STILL

sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
FLAT = {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}


# ---------------------------------------------------------------- the Gleaner

def gleaner(rig):
    HR, HL = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    PR, PL = (-1, .1, -.5), (1, .1, -.5)
    rest = {**STILL, 'handR>': HR, 'handL>': HL, 'handR^': PR, 'handL^': PL, 'handR': (0, 0, 0), 'handL!': (0, 0, 0), 'fingR': (0, 0, 0)}
    MOUTH = V(.12, .93, .46)       # of the apron, from where her right hand comes to it
    C = []
    # one here, one there, and in
    C.append(Clip('idle', 3.0, [
        (0, rest), (.30, {'hips@': (-.02, -.05, .02), 'hips': (5, 5, 0), 'handR>': (-.24, .24, .60), 'handR': (10, 0, 0), 'fingR': (-14, 0, 0), 'head': (8, 10, 0)}),
        (.52, {'hips@': (-.03, -.08, .03), 'hips': (8, 6, 0), 'handR>': (-.18, .17, .66), 'fingR': (34, 0, 0), 'head': (12, 12, 0)}), (.66, {'handR>': (-.18, .18, .66), 'fingR': (52, 0, 0)}),
        (1.08, {'hips@': (.01, .01, -.01), 'hips': (-3, -6, 0), 'chest': (0, -5, 0), 'handR>': MOUTH, 'handR': (30, 30, 0), 'fingR': (40, 0, 0), 'head': (6, -20, 0), 'handL>': HL + V(0, .02, .02)}),
        (1.26, {'handR>': MOUTH + V(.07, -.05, -.03), 'handL>': HL + V(0, -.02, .0)}), (1.38, {'handR>': MOUTH + V(.0, .03, .02), 'handL>': HL + V(0, .02, .01), 'fingR': (0, 0, 0)}),
        (1.80, {'hips@': (.0, -.02, .01), 'hips': (2, 8, 0), 'chest': (0, 4, 0), 'handR>': HR + V(-.05, -.04, .06), 'handR': (0, 0, 0), 'head': (4, 24, 4)}),
        (2.30, {'head': (-14, 14, -6), 'neck': (-6, 0, 0), 'hips': (0, 2, 0), 'handR>': HR}), (2.62, {'head': (-14, -14, 4), 'neck': (-6, 0, 0)})], True, base=rest))

    def scurry(k, lean, hug=False):
        def body(u, ch):
            add(ch, 'hips@', -.025 * k * wave(u, 1, .02), -.03 * k - .024 * k * wave(u, 2, .10), .01); add(ch, 'hips', lean + 2 * wave(u, 2, .2), 7 * k * wave(u, 1, .25), 5 * k * wave(u, 1, .02))
            add(ch, 'chest', 3 * wave(u, 2, .1), -6 * k * wave(u, 1, .25), -4 * k * wave(u, 1, -.03)); add(ch, 'neck', -lean * .5, 0, 0); add(ch, 'head', -8 - lean * .4 + 3 * wave(u, 2, .0), 4 * wave(u, 1, .1), -4 * wave(u, 1, .05))
            s = wave(u, 1, .22)
            if hug: ch['handL>'] = V(.17, .84 + .02 * wave(u, 2, .2), .50); ch['handR>'] = V(-.06, .70 + .02 * wave(u, 2, .3), .60); ch['handR'] = V(0, 60, 0); ch['fingR'] = V(0, 30, 0); ch['handR^'] = V(-1, -.4, .1); add(ch, 'hips', -4, 0, 0); add(ch, 'chest', -8, 0, 0)
            else: ch['handR>'] = HR + V(-.05 * k, .08 * k + .04 * wave(u, 2, .1), .02 + .16 * k * s); ch['fingR'] = V(16 * wave(u, 1, .1), 0, 0); ch['handL>'] = HL + V(0, .015 * wave(u, 2, .3), -.02 * s)
        return body
    f, v = stride(.80, .54, .56, .08, {'footL': 0, 'footR': .5}, (24, -10), 18, .01, scurry(1, 3)); C.append(Clip('walk', .80, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.4667, .70, .44, .17, {'footL': 0, 'footR': .5}, (46, -10), 28, .02, scurry(1.5, 9)); C.append(Clip('run', .4667, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.4667, .70, .44, .19, {'footL': 0, 'footR': .5}, (50, -10), 28, .02, scurry(1.6, 6, True)); C.append(Clip('stuck', .4667, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.07, {'hips@': (0, -.04, -.06), 'hips': (-8, 8, 4), 'spine': (-8, 6, 0), 'chest': (-12, 10, 5), 'neck': (-10, 0, 0), 'head': (-18, -14, 10), 'handR>': HR + V(-.16, .22, .02), 'handL>': HL + V(.12, .10, .04)}),
        (.17, {'hips@': (0, -.04, -.02), 'chest': (4, 2, 0), 'head': (12, 4, -4), 'handR>': HR + V(-.06, .08, .06), 'handL>': HL + V(.03, -.03, .03)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.07, {'head': (10, -10, 0), 'hips@': (0, -.03, 0)}),
        (.17, {'hips@': (0, .02, -.04), 'spine': (-14, 0, 0), 'chest': (-16, 6, 0), 'neck': (-14, 0, 0), 'head': (-26, 18, 12), 'handL>': HL + V(-.10, .12, -.02), 'handR>': HR + V(.06, .30, .02), 'handR': (0, 40, 0)}),
        (.30, {'head': (-26, -18, -12), 'neck': (-14, 0, 0)}), (.44, {'hips@': (0, .015, -.03), 'spine': (-12, 0, 0), 'chest': (-14, 4, 0), 'head': (-22, -14, -8), 'handL>': HL + V(-.08, .10, -.02)}), (.6, rest)], base=rest))
    # in, and away with it
    C.append(Clip('attack', .8, [(0, rest),
        (.20, {'hips@': (-.02, -.12, -.12), 'hips': (4, -14, 0), 'chest': (0, -14, 0), 'handR>': (-.36, .60, .02), 'handR': (0, 0, 0), 'head': (-14, 20, 0), 'fingR': (-20, 0, 0), 'handL>': HL + V(-.03, .03, -.06)}),
        (.32, {'hips@': (-.02, -.13, -.13), 'handR>': (-.40, .64, .0), 'footR%': (0, 0, 0, 0, 0)}), (.38, {'footR%': (0, .08, .22, 0, 0)}),
        (.45, {'hips@': (.02, -.12, .24), 'hips': (8, 22, 0), 'spine': (-2, 10, 0), 'chest': (-4, 16, 0), 'neck': (-10, -10, 0), 'head': (-18, -26, 0), 'handR>': (-.10, .78, 1.12), 'handR^': (-1, .1, -.1), 'handR': (-20, 0, 0), 'fingR': (6, 0, 0), 'footR%': (0, 0, .44, 0, 0), 'footL%': (0, .03, -.05, 24, 0)}),
        (.51, {'handR>': (-.07, .76, 1.08), 'fingR': (56, 0, 0)}),
        (.62, {'hips@': (0, -.05, .06), 'hips': (0, -4, 0), 'spine': (0, 0, 0), 'chest': (0, -4, 0), 'neck': (0, 0, 0), 'head': (0, -10, 0), 'handR>': MOUTH, 'handR': (20, 30, 0), 'footR%': (0, .07, .16, 10, 0), 'footL%': (0, 0, 0, 0, 0)}), (.70, {'handR>': MOUTH + V(.06, -.05, -.03), 'fingR': (30, 0, 0)}), (.8, rest)], base=rest, contact=.45))
    # a clod, or the stone she has been saving
    C.append(Clip('attack2', 1.0, [(0, rest),
        (.14, {'hips@': (-.02, -.12, .03), 'hips': (10, 6, 0), 'handR>': (-.22, .16, .58), 'fingR': (40, 0, 0), 'handR^': PR}), (.19, {'handR>': (-.22, .17, .58), 'fingR': (60, 0, 0)}),
        (.36, {'hips@': (-.05, .02, -.14), 'hips': (-14, -26, -3), 'spine': (-18, -12, 0), 'chest': (-20, -20, -6), 'neck': (0, 20, 0), 'head': (4, 30, 0), 'handR>': (-.50, 1.18, -.26), 'handR^': (-.8, -.5, -.5), 'handR': (-30, 0, 0), 'handL>': HL + V(-.02, .10, .0), 'footL%': (0, .06, .06, 0, 0)}),
        (.42, {'handR>': (-.46, 1.28, -.24), 'hips@': (-.05, .02, -.13)}),
        (.50, {'hips@': (.03, -.05, .16), 'hips': (6, 20, 2), 'spine': (-6, 12, 0), 'chest': (-4, 24, 2), 'neck': (-6, -12, 0), 'head': (-10, -20, 0), 'handR>': (-.24, 1.20, .72), 'handR^': (-1, -.1, .0), 'handR': (20, 0, 0), 'fingR': (0, 0, 0), 'footL%': (0, 0, .24, 0, 0), 'footR%': (0, .03, -.04, 24, 0)}),
        (.62, {'handR>': (.08, .66, .80), 'hips': (10, 26, 2), 'chest': (4, 28, 2)}), (.80, {'hips@': (.02, -.03, .06), 'handR>': HR + V(.04, .10, .10), 'hips': (4, 8, 0), 'chest': (0, 8, 0), 'footL%': (0, .06, .10, 8, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.0, rest)], base=rest, contact=.5))
    # up out of the stubble, and first of all a hand to the small of her back
    low = {'hips@': (0, -.47, -.02), 'hips': (28, 0, 0), 'spine': (8, 0, 0), 'chest': (14, 0, 0), 'neck': (16, 0, 0), 'head': (22, 0, 0), 'handR>': (-.24, .12, .52), 'handL>': (.22, .32, .42), 'handR^': (-1, .5, -.4), 'footL%': (.02, .02, -.02, 26, 6), 'footR%': (-.02, .02, -.08, 34, -6)}
    BACKHAND = {'handR>': (-.13, .93, -.30), 'handR^': (-1, .1, .2), 'handR': (0, -60, 0)}
    C.append(Clip('rise', 1.2, [(0, {**rest, **low}), (.14, {'head': (-6, 14, 0), 'neck': (6, 0, 0)}), (.24, {'hips@': (0, -.46, -.02), 'head': (-12, -14, 0)}),
        (.52, {'hips@': (0, -.12, .02), 'hips': (4, 0, 0), 'spine': (-8, 0, 0), 'chest': (-8, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'handR>': (-.40, .70, .10), 'handL>': (.32, .80, .36), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'handR^': (-1, .1, .2)}),
        (.72, {'hips@': (0, .05, .10), 'hips': (-12, 0, 0), 'spine': (-26, 0, 0), 'chest': (-30, 0, 0), 'neck': (-6, 0, 0), 'head': (-10, 0, 6), 'handL>': (.32, .92, .34), **BACKHAND}),
        (.84, {'hips@': (0, .055, .12), 'hips': (-14, 0, 0), 'spine': (-28, 0, 0), 'chest': (-32, 0, 0), 'head': (-16, 0, 6)}), (1.02, {'hips@': (0, .0, .04), 'handR>': (-.36, .70, .16), 'handR^': (-1, .1, .0), 'handR': (0, 0, 0)}), (1.2, rest)], base=rest))
    down = {'hips@': (.02, -.55, .02), 'hips': (30, 6, 3), 'spine': (8, 0, 0), 'chest': (4, 6, 0), 'neck': (8, 0, 0), 'head': (12, 26, 14), 'handR>': (-.36, .10, .84), 'handL>': (.30, .34, .46), 'handR^': (-1, .7, -.2), 'handR': (-40, 0, 0), 'footL%': (.04, .05, -.36, 78, 0), 'footR%': (-.05, .05, -.28, 74, 0)}
    C.append(Clip('death', 1.5, [(0, rest), (.10, {'hips@': (0, -.02, -.06), 'hips': (-8, 6, 2), 'spine': (-12, 0, 0), 'chest': (-14, 6, 4), 'neck': (-12, 0, 0), 'head': (-20, -8, 10), 'handR>': HR + V(-.16, .30, 0), 'handL>': HL + V(.12, .16, .0)}),
        (.26, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.02)}),
        (.56, {'hips@': (0, -.40, .0), 'hips': (-4, 4, 0), 'spine': (-6, 0, 0), 'chest': (-6, 0, 0), 'neck': (0, 0, 0), 'head': (8, 0, 4), 'handR>': (-.46, .44, .44), 'handL>': (.36, .52, .40), 'footL%': (.02, .05, -.26, 70, 0), 'footR%': (-.03, .05, -.20, 66, 0)}), (.70, {'hips@': (0, -.39, .0), 'hips': (-2, 4, 0)}),
        (1.08, {**down, 'head': (4, 20, 10)}), (1.2, {'hips@': (.02, -.53, .02), 'chest': (1, 6, 0)}), (1.5, down)], base=rest))
    lap = {'hips@': (0, -.63, -.10), 'hips': (-34, 0, 0), 'spine': (-14, 0, 0), 'chest': (-10, 0, 0), 'neck': (0, 0, 0), 'head': (-6, 10, 6), 'handL>': (.13, .56, .26), 'handL^': (1, .1, -.4), 'handR>': (-.10, .44, .36), 'handR^': (-1, .1, -.4), 'handR': (0, 70, 0), 'fingR': (0, 0, 0), 'footL%': (.05, .05, .50, -44, 8), 'footR%': (-.05, .05, .44, -40, -10)}
    C.append(Clip('sit', 1.6, [(0, rest), (.26, {'hips@': (0, .03, .06), 'spine': (-20, 0, 0), 'chest': (-22, 0, 0), 'hips': (-8, 0, 0), 'head': (-8, 0, 6), **BACKHAND}),
        (.44, {'hips@': (0, -.06, .0), 'hips': (-4, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.60, {'footL%': (.01, .05, .10, -10, 0)}),
        (.88, {'hips@': (0, -.42, -.14), 'hips': (-8, 0, 0), 'spine': (-10, 0, 0), 'chest': (-8, 0, 0), 'head': (4, 0, 0), 'handR>': (-.46, .24, .06), 'handR^': (-1, .3, .2), 'handR': (-50, 0, 0), 'handL>': (.26, .62, .32), 'footL%': (.02, 0, .24, 0, 3), 'footR%': (-.02, 0, .14, 0, -4)}),
        (1.16, {**lap, 'head': (6, 4, 4), 'footL%': (.04, .04, .42, -28, 6), 'footR%': (-.04, .03, .36, -24, -8)}), (1.6, lap)], base=rest))
    return C


# ---------------------------------------------------------------- the Crowman

def crowman(rig):
    """Arms are angles: yaw brings the right one forward with +, the left with -; roll lowers the right with +, the left with -."""
    def P(tilt=(0, 0, 0), at=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0), R=(0, 0, 0), r=(0, 0, 0), L=(0, 0, 0), l=(0, 0, 0), hand=(0, 0, 0), legs=(0, 0), hat=(0, 0, 0), **k):
        c = V(*chest)
        return {'stake': at, 'hips': tilt, 'spine': tuple(c * .4), 'chest': tuple(c * .6), 'neck': tuple(V(*head) * .35), 'head': tuple(V(*head) * .65), 'hat': hat, 'armR': R, 'foreR': r, 'armL': L, 'foreL': l, 'handR': hand, 'fingR': (0, 0, 0), 'legL': (legs[0], 0, 0), 'legR': (legs[1], 0, 0), **k}
    out = P(head=(6, 0, 3), R=(0, 0, 4), L=(0, 0, -3))                                                            # what anybody would expect
    cocked = P(tilt=(3, 8, 4), chest=(4, 6, 4), head=(10, -14, -26), R=(0, 6, -10), r=(0, 8, 78), L=(0, -4, 6), l=(0, -10, 10), hand=(0, 0, 14), hat=(0, 0, -6))      # one arm broken at the elbow, and he is listening
    reach = P(tilt=(13, -6, -3), chest=(20, -4, 0), head=(-12, 6, 10), R=(0, 66, 2), r=(0, 14, -8), L=(0, -58, -14), l=(0, -26, 16), hand=(0, 0, -20), legs=(-10, 14))    # both hands out, at the height of a face
    over = P(tilt=(17, 4, 0), chest=(16, 0, 6), head=(26, 0, -8), R=(0, 30, -58), r=(0, 30, -20), L=(0, -34, 50), l=(0, -34, 26), hand=(0, 0, 60), legs=(16, -8), hat=(4, 0, 0))   # as high as they go
    C = [Clip('idle', 3.0, [(0, out)], True, base=out)]
    for n, p in (('speak', cocked), ('circle', reach), ('snuffout', over)): C.append(Clip(n, .5, [(0, p)], True, base=p))

    def hop(half, length, stance, lift, a, b, lean):
        """Two hops of the pole to a clip: it stands while the ground goes by, and everything else changes at once in the air."""
        def f(t, ch):
            u = (t / half) % 2; k = int(u); u -= k; q = u / stance if u < stance else 1.0; s = max(0.0, (u - stance) / (1 - stance))
            v = -length / stance * (1 - stance)
            z = length * (.5 - q) if not s else (2 * s**3 - 3 * s**2 + 1) * -length / 2 + (s**3 - 2 * s**2 + s) * v + (-2 * s**3 + 3 * s**2) * length / 2 + (s**3 - s**2) * v
            th = -math.degrees(math.asin(np.clip(z / 1.02, -.9, .9))) + lean; m = smooth(s, .15, .75); x, y = (a, b) if k == 0 else (b, a)
            for c in x: ch[c] = np.asarray(x[c], float) * (1 - m) + np.asarray(y[c], float) * m
            jolt = math.exp(-u * half * 26) * sin(u * half * 62) if not s else 0.0
            ch['hips'] = V(th, ch['hips'][1], ch['hips'][2] + 2.5 * jolt); ch['stake'] = V(0, lift * sin(pi * s), z - sin(rad(lean)) * .5); add(ch, 'chest', -th * .45 + 5 * jolt, 0, 0); add(ch, 'head', -th * .3 + 9 * jolt, 0, 0)
            for n, g in (('armR', 1), ('armL', -1)): add(ch, n, 0, 0, g * 7 * jolt)
            for n, g in (('legL', 1), ('legR', -1)): add(ch, n, 16 * g * wave(t / half / 2) - th * .6, 0, 0)
        return f, length / (stance * half)
    A = P(tilt=(0, 14, 5), chest=(6, 10, 0), head=(4, -20, 10), R=(0, 44, 18), r=(0, 24, 10), L=(0, 26, 8), l=(0, 6, -12), hand=(0, 0, 10)); B = P(tilt=(0, -14, -5), chest=(6, -10, 0), head=(4, 20, -14), R=(0, -22, -6), r=(0, -4, 20), L=(0, -40, -20), l=(0, -28, -4), hand=(0, 0, -10))
    f, v = hop(.6, .58, .62, .13, A, B, 4); C.append(Clip('walk', 1.2, loop=True, extra=f, base=out, speed=v))
    A = P(tilt=(0, 12, 6), chest=(14, 10, 0), head=(-6, -12, 12), R=(0, 74, -10), r=(0, 12, -6), L=(0, -28, -26), l=(0, -34, 8), hand=(0, 0, -16)); B = P(tilt=(0, -12, -6), chest=(14, -10, 0), head=(-6, 12, -12), R=(0, 30, 24), r=(0, 34, -8), L=(0, -72, 12), l=(0, -14, 6), hand=(0, 0, 10))
    f, v = hop(.3333, .70, .62, .20, A, B, 12); C.append(Clip('run', .6667, loop=True, extra=f, base=out, speed=v))
    C.append(Clip('hit', .3, [(0, out), (.05, P(tilt=(-9, 10, 4), chest=(-12, 10, 6), head=(-18, 0, 20), R=(0, -16, -24), r=(0, 0, 40), L=(0, 14, 30), l=(0, 0, -40), hat=(-10, 0, 8))), (.14, P(tilt=(4, -4, -2), chest=(5, -4, -2), head=(12, 0, -10), R=(0, 6, 18), r=(0, 0, -10), L=(0, -4, -16), l=(0, 0, 10))), (.22, P(tilt=(-2, 0, 1), head=(0, 0, 8), R=(0, 0, 0), L=(0, 0, 2))), (.3, out)], base=out))
    # the head first. Then the rest of him has always been turned that way
    C.append(Clip('alert', .6, [(0, out), (.10, out), (.14, P(head=(0, 0, -30), R=(0, 0, 4), L=(0, 0, -3))), (.24, P(head=(0, 0, -31), R=(0, 0, 4), L=(0, 0, -3))), (.29, P(tilt=(6, 0, 0), chest=(8, 0, 0), head=(-8, 0, 22), R=(0, 10, 14), r=(0, 20, -44), L=(0, -10, -14), l=(0, -20, 44), hand=(0, 0, -30))),
        (.44, P(tilt=(6, 0, 0), chest=(8, 0, 0), head=(-8, 0, 23), R=(0, 10, 14), r=(0, 20, -45), L=(0, -10, -14), l=(0, -20, 45), hand=(0, 0, -30))), (.50, out), (.6, out)], base=out))
    # falls on you with both of them
    up = P(tilt=(-13, 0, 0), chest=(-16, 0, 0), head=(-4, 0, 8), R=(0, 24, -72), r=(0, 10, -14), L=(0, -24, 74), l=(0, -10, 14), hand=(0, 0, -20), legs=(-10, -14))
    hitp = P(tilt=(30, 0, 0), at=(0, 0, .24), chest=(34, 0, 0), head=(-30, 0, 0), R=(0, 82, 16), r=(0, 4, 6), L=(0, -80, -20), l=(0, -6, -4), hand=(0, 0, 20), legs=(26, 34))
    C.append(Clip('attack', 1.1, [(0, out), (.10, P(tilt=(4, 0, 0), chest=(6, 0, 0), head=(8, 0, 0), R=(0, 10, 16), L=(0, -10, -16))), (.24, up), (.46, {**up, 'hips': (-15, 0, 0)}), (.52, {'stake': (0, .08, .10)}), (.60, hitp), (.68, {**hitp, 'hips': (33, 0, 0), 'chest': (24, 0, 0)}), (.84, {**hitp, 'hips': (30, 0, 0)}), (.90, {'stake': (0, .07, .12)}), (.97, P(tilt=(-4, 0, 0), chest=(0, 0, 0), head=(4, 0, 12), R=(0, 6, -8), L=(0, -4, 10))), (1.1, out)], base=out, contact=.6))
    # and up they go, all of them
    shut = P(tilt=(9, 0, 0), chest=(26, 0, 0), head=(26, 0, 0), R=(0, 84, 34), r=(0, 60, 6), L=(0, -84, -26), l=(0, -62, -6), hand=(0, 20, 0), legs=(-12, -16))
    wide = P(tilt=(-10, 0, 0), chest=(-18, 0, 0), head=(-26, 0, 0), R=(0, -16, -36), r=(0, -6, -10), L=(0, 16, 38), l=(0, 6, 10), hand=(0, 0, -20), legs=(14, 10), hat=(-8, 0, 0))
    C.append(Clip('attack2', 1.3, [(0, out), (.22, shut), (.58, {**shut, 'hips': (12, 0, 0), 'chest': (18, 0, 0)}), (.70, wide), (.78, {**wide, 'hips': (-12, 0, 0)}), (1.05, {**wide, 'hips': (-9, 0, 0), 'head': (-14, 0, 6)}), (1.12, out), (1.3, out)], base=out, contact=.7))

    # the coat comes down the pole. The pole stands there a moment longer, and then nothing is holding it either
    def stand(roll, w=1.0, back=0.0): R = rot(back, 0, roll); return tuple(V(0, 0, -.07) + R @ V(0, .72, 0)) + (back, 0, roll, w)
    loose = lambda n, w=0.0: tuple(rig.rest[rig.i(n)]) + (0, 0, 0, w)
    off = {'pole=': stand(0, 1), 'hat=': loose('hat'), 'hay=': loose('hay')}
    def fell(**k): k['hips@'] = k.pop('stake'); return k      # off the pole: his hips are where they are
    heap = {'hips@': (0, -.83, .10), 'hips': (74, 8, 0), 'spine': (10, 0, 0), 'chest': (4, 0, 6), 'neck': (6, 0, 0), 'head': (4, 30, 20), 'armR': (0, 24, -8), 'foreR': (0, 26, 6), 'armL': (0, 10, 6), 'foreL': (0, -40, -4), 'handR': (0, 0, 0), 'legL': (6, 0, 10), 'legR': (4, 0, -14), 'tailF': (6, 0, 0), 'tailB': (-6, 0, 0)}
    C.append(Clip('death', 1.6, [(0, {**fell(**out), **off, 'tailF': (0, 0, 0), 'tailB': (0, 0, 0)}), (.08, fell(**P(chest=(-12, 8, 4), head=(-20, 0, 18), R=(0, -14, -30), r=(0, 0, 30), L=(0, 12, 34), l=(0, 0, -34)))), (.18, {**fell(**P(chest=(2, 4, 0), head=(16, 0, -6), R=(0, 6, 34), r=(0, 0, 44), L=(0, -6, -40), l=(0, 0, -40))), 'hat=': loose('hat'), 'hay=': loose('hay')}),
        (.24, {'hat=': (.02, 1.95, .06, -10, 0, 4, 1)}), (.40, {'hat=': (.22, 1.86, .30, 30, 20, -30, 1), 'hips': (10, 4, 0), 'hips@': (0, -.30, .02), 'hay=': (.02, .52, .06, 0, 0, 0, 1)}),
        (.62, {'hips': (40, 8, 0), 'hips@': (0, -.70, .06), 'spine': (20, 0, 0), 'chest': (14, 0, 4), 'neck': (16, 0, 0), 'head': (20, 10, 6), 'armR': (0, 40, 50), 'foreR': (0, 20, 14), 'armL': (0, -36, -50), 'foreL': (0, -20, -14), 'pole=': stand(0, 1), 'hat=': (.52, .90, .74, 80, 40, -60, 1), 'hay=': (.10, .20, .02, -50, 0, 10, 1)}),
        (.80, {'hat=': (.66, .10, .96, 14, 60, -10, 1), 'hay=': (.16, .13, .0, -84, 30, 0, 1)}), (.88, {**heap, 'pole=': stand(6, 1, -3)}), (.92, {'hat=': (.69, .16, 1.0, 24, 66, -4, 1)}), (1.04, {'pole=': stand(20, 1, -8), 'hat=': (.72, .055, 1.04, 6, 74, 3, 1)}),
        (1.26, {'pole=': stand(86, 1, -14)}), (1.33, {'pole=': stand(82, 1, -14)}), (1.42, {'pole=': stand(87.5, 1, -14)}), (1.6, {**heap, 'hat=': (.72, .055, 1.04, 6, 74, 3, 1), 'hay=': (.16, .13, .0, -84, 30, 0, 1)})], base=fell(**out)))
    # may put his arms down
    seat = {'stake': (0, -.80, .13), 'hips': (-8, 0, 0), 'spine': (4, 0, 0), 'chest': (4, 0, 0), 'neck': (8, 0, 0), 'head': (16, 8, 10), 'armR': (0, 40, 66), 'foreR': (0, 40, 8), 'armL': (0, -40, -64), 'foreL': (0, -44, -8), 'handR': (0, 20, 0), 'legL': (-78, 10, 0), 'legR': (-74, -12, 0), 'tailF': (-66, 0, 0), 'tailB': (34, 0, 0), 'hat': (4, 0, 0)}
    C.append(Clip('sit', 1.6, [(0, {**out, 'pole=': stand(0), 'hay=': loose('hay'), 'tailF': (0, 0, 0), 'tailB': (0, 0, 0)}), (.24, {'head': (-6, 0, 4), 'armR': (0, 0, -4), 'armL': (0, 0, 5)}), (.60, {'armR': (0, 10, 62), 'armL': (0, -8, -58), 'foreR': (0, 6, 8), 'foreL': (0, -6, -8), 'stake': (0, 0, 0), 'head': (8, 0, 4), 'legL': (0, 0, 0), 'legR': (0, 0, 0), 'tailF': (0, 0, 0), 'tailB': (0, 0, 0), 'hay=': loose('hay', 1)}),
        (1.10, {**seat, 'stake': (0, -.82, .13), 'head': (22, 0, 4), 'pole=': stand(0, 1), 'hay=': (.0, .16, .16, -80, 0, 0, 1)}), (1.24, {'stake': (0, -.79, .13)}), (1.6, {**seat, 'pole=': stand(3, 1, -4)})], base=out))
    return C


# ---------------------------------------------------------------- what the two with scythes share

def hold(r, d, b, left=1, slide=-.50, slip=0.0, **k):
    return {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, 'holdL': left, 'slide': slide, 'slip': slip, **k}


def sweep(a, dip, r, lead=1, **k):
    """The shaft `a` degrees from straight ahead (+ to his left), pointing down by `dip`; the blade lies flat and goes in front: lead 1 cuts from right to left."""
    d = V(sin(rad(a)) * cos(rad(dip)), -sin(rad(dip)), cos(rad(a)) * cos(rad(dip)))
    return hold(r, d, V(cos(rad(a)) * lead, .02, -sin(rad(a)) * lead), **k)


def turned(yaw, p, balls):
    """A pose with the whole of him turned by `yaw` about where he stands."""
    R = rot(0, yaw, 0); q = {}
    for k, v in p.items():
        if k in ('gripR', 'shaft', 'bite', 'lie', 'hips@') or k[-1] in '>^': q[k] = R @ np.asarray(v, float)
        elif k == 'hips' or k[-1] == '!': q[k] = V(*v) + V(0, yaw, 0)
        elif k[-1] == '%': b = balls[k[:-1]]; x = R @ (b + V(*v[:3])) - b; q[k] = (*x, v[3], v[4] + yaw)
        else: q[k] = v
    return q


KNEES = {'footL^': (.05, 0, 1), 'footR^': (-.05, 0, 1)}


# ---------------------------------------------------------------- the Mower

def mower(rig):
    PR, PL = (-1, -.4, -.7), (1, -.4, -.7)
    HL0 = V(.64, 1.12, .20)
    SHOULDER = hold((-.47, 1.60, .47), (-.06, .66, -.75), (.95, -.10, .05), 0, slip=-.22, **{'handL>': HL0})
    rest = {**STILL, 'chest': (3, 0, 0), 'head': (2, 0, 0), 'handR^': PR, 'handL^': PL, 'handL': (0, 0, 0), 'free': 0, 'lie': (0, 1, 0), **SHOULDER, **KNEES}
    C = []

    def settle(t, ch):      # shifts his feet, chews
        u = t / 3.6
        add(ch, 'hips@', .035 * wave(u), -.012 + .010 * wave(u, 2, .1), 0); add(ch, 'hips', 0, 3 * wave(u, 1, .1), 2 * wave(u, 1, .02)); add(ch, 'chest', 1.8 * wave(u, 2, .1), -3 * wave(u, 1, .1), -1.5 * wave(u)); add(ch, 'head', 4 * wave(u, 1, .3) + 1.5 * wave(u, 6), 14 * wave(u, 1, .15), 3 * wave(u, 1, -.1))
        add(ch, 'gripR', .02 * wave(u), .012 * wave(u, 2, .1), 0); add(ch, 'handL>', .035 * wave(u), .01 * wave(u, 2), .02 * wave(u, 1, .2))
    C.append(Clip('idle', 3.6, [(0, rest)], True, settle, base=rest))

    def tramp(k, lean):
        def body(u, ch):
            add(ch, 'hips@', -.075 * k * wave(u, 1, .02), -.04 - .035 * k * wave(u, 2, .10), 0); add(ch, 'hips', lean, 7 * k * wave(u, 1, .25), 4.5 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .5, -4 * k * wave(u, 1, .25), 0)
            add(ch, 'chest', lean * .4 + 2 * k * wave(u, 2, 0), -6 * k * wave(u, 1, .22), 2.5 * k * wave(u, 1, -.05)); add(ch, 'head', -lean + 2 * wave(u, 2, .1), 2 * wave(u, 1, .2), -3 * wave(u, 1, -.05))
            ch['gripR'] = SHOULDER['gripR'] + V(-.05 * k * wave(u, 1, .02), .028 * wave(u, 2, .2) - .02, .03 * lean * .1 + .04 * k * wave(u, 1, .22)); ch['shaft'] = unit(V(-.06 + .04 * k * wave(u, 1, .1), .66 + .03 * k * wave(u, 2, .15), -.75))
            ch['handL>'] = V(.64, 1.14 + .05 * k * wave(u, 2, .1), .20 - .30 * k * wave(u, 1, .22))
        return body
    f, v = stride(1.30, 1.06, .62, .12, {'footL': 0, 'footR': .5}, (20, -12), 20, .03, tramp(1, 4)); C.append(Clip('walk', 1.30, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.90, 1.22, .54, .18, {'footL': 0, 'footR': .5}, (30, -12), 24, .03, tramp(1.25, 10)); C.append(Clip('run', .90, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.07, {'hips@': (0, -.02, -.04), 'spine': (-3, 3, 0), 'chest': (-5, 7, 4), 'head': (-12, 0, 8), 'handL>': HL0 + V(.08, .12, .06)}), (.17, {'chest': (5, -1, -2), 'spine': (1, 0, 0), 'head': (8, 0, -4), 'hips@': (0, -.02, -.01)}), (.3, rest)], base=rest))
    ready = {**sweep(-62, 30, (-.52, 1.24, .46)), 'hips@': (0, -.10, 0), 'hips': (5, -12, 0), 'spine': (5, -8, 0), 'chest': (6, -10, 0), 'head': (-6, 16, 0)}
    ROUND = {**hold((-.58, 1.50, .40), (-.93, .30, -.10), (.0, -.05, 1), .3, slip=-.10), 'hips@': (-.01, -.06, 0)}      # by way of his right side, never through himself
    OVER = {**hold((-.36, 1.52, .56), (-.30, .92, .25), (.9, .1, .1), .1, slip=-.12), 'handL>': (.54, 1.24, .38)}
    # down off the shoulder: that is all the notice he gives
    C.append(Clip('alert', .6, [(0, rest), (.12, {'head': (10, 6, 0), 'gripR': (-.48, 1.70, .46), 'hips@': (0, .01, 0)}), (.24, ROUND), (.36, ready), (.43, {**ready, 'hips@': (0, -.12, 0)}), (.52, ROUND), (.6, rest)], base=rest))
    RB = {**sweep(-122, 14, (-.57, 1.25, .40), slide=-.52), 'hips@': (-.09, -.14, -.06), 'hips': (6, -30, -3), 'spine': (4, -20, -2), 'chest': (4, -28, -4), 'neck': (0, 22, 0), 'head': (-6, 38, 0)}
    MID = {**sweep(0, 27, (-.10, 1.08, .86)), 'hips@': (.03, -.20, .12), 'hips': (13, 8, 2), 'spine': (11, 8, 1), 'chest': (11, 12, 0), 'neck': (-6, -6, 0), 'head': (-12, -10, 0)}
    LB = {**sweep(90, 14, (.44, 1.22, .62), slide=-.42), 'hips@': (.09, -.15, .06), 'hips': (8, 28, 3), 'spine': (6, 18, 3), 'chest': (5, 28, 4), 'neck': (0, -20, 0), 'head': (-4, -34, 0)}
    # one: from his right to his left
    C.append(Clip('attack', 1.15, [(0, rest), (.10, ROUND), (.20, {**ready}), (.38, RB), (.46, {**RB, 'hips@': (-.10, -.14, -.07), 'footL%': (0, .03, .06, 0, 0)}), (.53, {**sweep(-66, 24, (-.52, 1.12, .60)), 'footL%': (0, .06, .20, 0, 4), 'hips': (10, -10, 0), 'chest': (8, -8, 0)}),
        (.60, {**MID, 'footL%': (0, 0, .30, 0, 8), 'footR%': (0, .01, -.04, 16, 0)}), (.67, {**sweep(62, 24, (.24, 1.12, .78)), 'hips': (11, 26, 3), 'spine': (9, 18, 2), 'chest': (9, 28, 2)}), (.76, {**LB}), (.86, {**LB, 'hips@': (.08, -.13, .05), 'footL%': (0, 0, .30, 0, 8), 'footR%': (0, 0, 0, 0, 0)}),
        (1.0, {**sweep(30, -10, (-.10, 1.40, .66), left=.4), 'handL>': (.44, 1.28, .46), 'hips': (4, 8, 0), 'spine': (3, 6, 0), 'chest': (4, 8, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'footL%': (0, .06, .12, 6, 4)}), (1.08, OVER), (1.15, rest)], base=rest, contact=.60))
    # two: and back, the blade turned over
    LBR = {**LB, **sweep(90, 12, (.42, 1.26, .62), -1, slide=-.42)}; RBR = {**RB, **sweep(-116, 10, (-.57, 1.27, .40), -1, slide=-.52)}; MIDR = {**MID, **sweep(0, 27, (-.10, 1.08, .86), -1), 'hips': (13, -4, -2), 'spine': (11, -2, -1), 'chest': (11, -2, 0), 'head': (-12, 4, 0), 'neck': (-6, 0, 0)}
    C.append(Clip('attack2', 1.15, [(0, rest), (.09, {**ROUND, 'bite': (-.1, .9, .3)}), (.18, {**sweep(-20, -4, (-.34, 1.40, .62), -1)}), (.27, {**sweep(50, 4, (.12, 1.34, .66), -1), 'hips@': (.02, -.08, .02), 'hips': (5, 14, 0), 'spine': (4, 10, 0), 'chest': (5, 16, 0), 'head': (-4, -10, 0)}), (.38, LBR), (.46, {**LBR, 'hips@': (.10, -.15, .05), 'footR%': (0, .03, .06, 0, 0)}), (.53, {**sweep(62, 24, (.24, 1.12, .76), -1), 'footR%': (0, .06, .20, 0, -4), 'hips': (11, 18, 1)}),
        (.60, {**MIDR, 'footR%': (0, 0, .30, 0, -8), 'footL%': (0, .01, -.04, 16, 0)}), (.67, {**sweep(-64, 24, (-.44, 1.12, .66), -1), 'hips': (11, -18, -2), 'spine': (9, -14, -2), 'chest': (9, -20, -2)}), (.76, RBR), (.86, {**RBR, 'hips@': (-.08, -.12, -.05), 'footR%': (0, 0, .30, 0, -8), 'footL%': (0, 0, 0, 0, 0)}),
        (.93, {**hold((-.60, 1.42, .34), (-.93, .22, -.30), (-.1, .9, -.4), .5)}), (1.04, {**hold((-.54, 1.52, .44), (-.45, .45, -.60), (.8, .5, -.2), .2), 'handL>': (.40, 1.24, .42), 'hips': (4, -8, 0), 'spine': (3, -4, 0), 'chest': (4, -6, 0), 'neck': (0, 0, 0), 'head': (0, 6, 0), 'footR%': (0, .06, .12, 6, -3)}), (1.15, rest)], base=rest, contact=.60))
    # three: he lets it run out through his hands and goes right round with it
    FAR = dict(slide=.18, slip=.56); B_ = rig.balls; keys = []
    wound = {**sweep(-134, 10, (-.57, 1.25, .34), **FAR), 'hips@': (-.10, -.20, -.12), 'hips': (8, -38, -3), 'spine': (5, -24, -2), 'chest': (4, -32, -4), 'neck': (0, 26, 0), 'head': (-6, 44, 0)}
    whirl = {**sweep(4, 11, (-.06, 1.12, 1.10), **FAR), 'hips@': (0, -.24, .28), 'hips': (14, -4, 0), 'spine': (14, -5, 0), 'chest': (15, -6, 0), 'neck': (-12, 4, 0), 'head': (-12, -6, 0), 'footL%': (-.18, 0, .10, 0, 0), 'footR%': (-.16, .02, -.16, 26, -14), **KNEES}
    for t, y in ((1.0, 0), (1.07, 52), (1.15, 110), (1.24, 172), (1.285, 201), (1.33, 230), (1.43, 284), (1.56, 330), (1.70, 354)):
        p = turned(y, whirl, B_); s = (1.0, 0)[y in (0,)]; p['footR%'] = (*V(*p['footR%'][:3]) + V(0, .05 * s * sin(rad(y / 2)), 0), *p['footR%'][3:]); keys.append((t, p))
    full = {k: v for k, v in rest.items()}; full['hips'] = (0, 360, 0); full['footL%'] = (0, 0, 0, 0, 360); full['footR%'] = (0, 0, 0, 0, 360)
    C.append(Clip('reach', 2.1, [(0, rest), (.22, ready), (.55, {**wound, 'slip': 0.0, 'slide': -.50}), (.80, wound), (.86, {**wound, 'hips@': (-.11, -.20, -.13), 'footL%': (0, .02, .06, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.93, {**sweep(-74, 11, (-.52, 1.14, .68), **FAR), 'hips': (10, -14, 0), 'spine': (9, -8, 0), 'chest': (8, -10, 0), 'footL%': (-.09, .06, .12, 0, 0)}), *keys,
        (1.86, {**{k: v for k, v in turned(360, {**hold((-.50, 1.46, .50), (.10, .30, .90), (.7, 0, -.1), .4, slip=.0), 'hips': (4, 0, 0), 'hips@': (0, -.08, .04), 'footL%': (-.09, .05, .05, 6, 0), 'footR%': (0, 0, 0, 0, 0)}, B_).items()}, 'handL>': (.50, 1.24, .40), 'spine': (3, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), **KNEES}), (1.98, {'gripR': (-.42, 1.54, .54), 'shaft': unit(V(-.25, .94, .22)), 'bite': (.95, .1, .1), 'holdL': .1, 'slip': -.12}), (2.1, full)], base=rest, contact=1.0))
    C.append(Clip('stuck', 1.0, *tug(rig, 1.62, V(-.08, .02, 2.20), {**rest, 'handL^': PL}, 1.0, .75)))
    LIE = V(-.92, .10, .50); LAID = {'free': 1, 'lie': LIE, 'shaft': unit(V(.10, .0, 1)), 'bite': (-1, .0, .1)}
    down = {'hips@': (0, -.68, -.14), 'hips': (18, 0, 2), 'spine': (20, 0, 2), 'chest': (22, 0, 4), 'neck': (12, 0, 0), 'head': (20, 4, 6), 'gripR': (-.62, .24, .60), 'holdL': 0, 'slide': -.5, 'slip': 0, **LAID, 'handR^': (-1, .4, -.4), 'handL>': (.52, .26, .52), 'handL^': (1, .4, -.4), 'footL%': (.03, .05, -.46, 74, 0), 'footR%': (-.03, .05, -.40, 72, 0)}
    fall = lambda s: {'free': 1 if s else 0, 'lie': V(-.52, 1.50, .46) * (1 - s) + LIE * s, 'shaft': unit(V(-.06, .66, -.75) * (1 - s) + V(.10, 0, 1) * s + V(-.6, 0, 0) * 4 * s * (1 - s)), 'bite': V(.95, -.1, .05) * (1 - s) + V(-1, 0, .1) * s + V(0, -1, 0) * 3 * s * (1 - s)}
    drop = [(.26 + .036 * i, fall(i / 9)) for i in range(10)]
    C.append(Clip('death', 1.7, [(0, rest), (.12, {'hips@': (0, -.02, -.06), 'spine': (-5, 0, 0), 'chest': (-9, 0, 4), 'head': (-18, 0, 8), 'handL>': HL0 + V(.10, .20, .06), 'gripR': (-.54, 1.66, .44), 'slip': -.22}), *drop,
        (.30, {'slip': 0.0, 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'gripR': (-.60, 1.40, .44)}), (.74, {'hips@': (0, -.50, -.02), 'hips': (10, 0, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 2), 'neck': (4, 0, 0), 'head': (12, 0, 0), 'gripR': (-.62, .74, .44), 'handL>': (.60, .70, .36), 'footL%': (.02, .05, -.40, 70, 0), 'footR%': (-.02, .05, -.34, 68, 0)}), (.88, {'hips@': (0, -.485, -.02)}), (1.34, {**down, 'head': (12, 4, 2)}), (1.44, {'chest': (20, 0, 4)}), (1.7, down)], base=rest))
    seat = {'hips@': (0, -.94, -.22), 'hips': (-10, 0, 0), 'spine': (10, 0, 0), 'chest': (8, 0, 0), 'neck': (4, 0, 0), 'head': (8, 6, 5), 'gripR': (-.34, .62, .44), 'handL>': (.32, .56, .38), 'handR^': (-1, .1, -.4), 'handL^': (1, .1, -.4), 'holdL': 0, 'slip': 0, **LAID, 'footL%': (.06, .06, .56, -42, 8), 'footR%': (-.06, .06, .48, -40, -10)}
    C.append(Clip('sit', 1.8, [(0, rest), (.24, {'head': (-8, 0, 4), 'slip': -.22, 'gripR': (-.50, 1.56, .47)}), *[(t - .02, k) for t, k in drop], (.46, {'hips@': (0, -.12, -.06), 'hips': (6, 0, 0), 'slip': 0.0, 'gripR': (-.56, 1.20, .42), 'handL>': (.58, 1.0, .32), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.66, {'footL%': (.02, .05, .12, -10, 0)}),
        (1.02, {'hips@': (0, -.62, -.24), 'hips': (14, 0, 0), 'spine': (12, 0, 0), 'chest': (10, 0, 0), 'gripR': (-.62, .44, .20), 'handL>': (.60, .42, .18), 'footL%': (.03, 0, .28, 0, 4), 'footR%': (-.03, 0, .18, 0, -4)}), (1.32, {**seat, 'head': (16, 0, 2), 'footL%': (.05, .05, .48, -28, 6), 'footR%': (-.05, .04, .40, -26, -8)}), (1.8, seat)], base=rest))
    return C


def tug(rig, out, E, rest, T, k=1.0):
    """The blade has gone into the ground at E and will not come out. Returns what Clip wants after its name and length."""
    def at(dip, side=0.0, **q):      # hands well up the shaft, for the pull
        d = unit(V(side, -sin(rad(dip + 4)), cos(rad(dip + 4)))); return hold(E - d * (out + .28), d, V(.05, -1, -.2), slip=.28, slide=-.30, **q)
    fixed = {'footL%': (0, 0, .30, 0, 6), 'footR%': (0, 0, -.08, 0, -8)}
    return ([(0, {**at(30), 'hips@': (0, -.20, .0), 'hips': (11, 4, 0), 'spine': (9, 0, 0), 'chest': (10, 0, 0), 'head': (4, 0, 0)}), (.16 * T, {**at(28), 'hips@': (0, -.24, .06), 'hips': (14, 4, 0), 'chest': (13, 0, 0), 'head': (8, 0, 0)}),
             (.36 * T, {**at(35, .04), 'hips@': (.02, -.21, -.14 * k), 'hips': (2, 5, 0), 'spine': (0, 4, 0), 'chest': (-2, 8, 3), 'head': (-14, 0, 5)}), (.46 * T, {**at(35, .04), 'hips@': (.02, -.215, -.13 * k), 'chest': (0, 8, 1)}), (.58 * T, {**at(30), 'hips@': (0, -.22, -.02), 'hips': (8, 3, 0), 'spine': (6, 0, 0), 'chest': (7, 0, 0), 'head': (6, 0, 0)}),
             (.78 * T, {**at(35, -.05), 'hips@': (-.03, -.21, -.13 * k), 'hips': (3, 6, 0), 'spine': (0, 5, 0), 'chest': (-2, 8, -4), 'head': (-12, 0, -5)})], True, None, None, None, None, False, {**rest, **fixed, 'head': (0, 0, 0)})


# ---------------------------------------------------------------- Harvey Tull

def harvey(rig):
    PR, PL = (-1, -.5, -.6), (1, -.5, -.6)
    OUT, BACK = 1.95, .70
    HL0 = V(.45, 1.36, .13)       # a thumb in his belt
    G0, DS, BS = V(-.46, 1.76, .46), unit(V(-.13, .62, -.76)), V(-.90, -.05, .12)
    # on his shoulder, where it lives: the blade lies flat enough there to be seen from any side
    staff = hold(G0, DS, BS, 0, slip=-.30, **{'handL>': HL0})
    ROUND = {**hold((-.58, 1.62, .42), (-.93, .30, -.10), (-.2, -.05, 1), .3, slip=-.12), 'hips@': (-.01, -.05, 0)}
    OVER = {**hold((-.34, 1.74, .56), (.10, .98, .12), (-1, 0, .1), .3, slip=-.15)}
    on = {'free': 0, 'lie': G0, 'capoff': 0, 'capat': tuple(rig.rest[rig.i('cap')]), 'cap': (0, 0, 0)}
    rest = {**STILL, 'hips@': (-.03, 0, 0), 'hips': (0, 4, 2), 'spine': (2, 0, 0), 'chest': (2, -4, -2), 'jaw': (0, 0, 0), 'handR^': PR, 'handL^': PL, 'handL': (0, 0, 0), **KNEES, **staff, **on}
    C = []

    def breathe(t, ch, T=3.6, k=1.0):
        u = t / T; add(ch, 'hips@', .016 * k * wave(u), -.006 + .006 * wave(u, 2), 0); add(ch, 'spine', -1.2 * k * wave(u, 1, .2), 0, 0); add(ch, 'chest', -2 * k * wave(u, 1, .15), 2 * wave(u, 1, .1), 1 * wave(u)); add(ch, 'head', 3 * wave(u, 1, .0), 10 * k * wave(u, 1, .2), 2 * wave(u, 1, -.1)); add(ch, 'handL>', .02 * wave(u), .015 * wave(u, 1, .2), .02 * wave(u, 1, .1))
    C.append(Clip('idle', 3.6, [(0, rest)], True, breathe, base=rest))
    def walk(u, ch):
        add(ch, 'hips@', -.05 * wave(u, 1, .02), -.035 - .026 * wave(u, 2, .10), 0); add(ch, 'hips', 5, 8 * wave(u, 1, .25), 3.5 * wave(u, 1, .02)); add(ch, 'spine', 3, -6 * wave(u, 1, .25), 0); add(ch, 'chest', 3 + 1.4 * wave(u, 2), -7 * wave(u, 1, .24), -2 * wave(u)); add(ch, 'head', -7 + 1.8 * wave(u, 2, .1), 4 * wave(u, 1, .22), 0)
        ch['gripR'] = G0 + V(-.03 * wave(u, 1, .02), .02 * wave(u, 2, .15), .03 + .02 * wave(u, 1, .2)); ch['shaft'] = unit(V(-.13, .62 + .03 * wave(u, 2, .1), -.76)); ch['handL>'] = V(.60, 1.24 + .04 * wave(u, 2, .1), .16 - .34 * wave(u, 1, .22))
    def hurry(u, ch): walk(u, ch); add(ch, 'hips', 6, 0, 0); add(ch, 'spine', 4, 0, 0); add(ch, 'head', -8, 0, 0); add(ch, 'hips@', 0, -.03, .02)
    f, v = stride(.96, 1.36, .5417, .17, {'footL': 0, 'footR': .5}, (30, -14), 26, .05, hurry); C.append(Clip('run', .96, loop=True, extra=f, base={**rest, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'chest': (0, 0, 0), 'spine': (0, 0, 0)}, speed=v))
    f, v = stride(1.40, 1.22, .60, .11, {'footL': 0, 'footR': .5}, (22, -14), 22, .05, walk); C.append(Clip('walk', 1.40, loop=True, extra=f, base={**rest, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'chest': (0, 0, 0), 'spine': (0, 0, 0)}, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (-.03, -.02, -.06), 'spine': (-4, -4, 0), 'chest': (-6, -10, -3), 'neck': (-6, 0, 0), 'head': (-12, 8, -8), 'jaw': (12, 0, 0), 'handL>': HL0 + V(.08, .14, .06)}), (.16, {'chest': (5, -3, -1), 'head': (8, -2, 2), 'hips@': (-.03, -.02, -.02), 'neck': (3, 0, 0)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.10, {'head': (8, -14, 0)}), (.30, {'hips@': (-.02, .02, -.04), 'spine': (-5, 0, 0), 'chest': (-8, 6, 0), 'neck': (-10, 0, 0), 'head': (-16, 4, 0), 'jaw': (8, 0, 0)}), (.42, {'head': (-15, 4, 0), 'chest': (-7, 5, 0)}), (.6, rest)], base=rest))
    ready = {**sweep(-60, 26, (-.50, 1.34, .50)), 'handL^': (1, -.5, -.2), 'hips@': (0, -.08, 0), 'hips': (5, -12, 0), 'spine': (5, -8, 0), 'chest': (5, -10, 0), 'head': (-6, 14, 0)}
    RB = {**sweep(-126, 10, (-.58, 1.44, .24)), 'hips@': (-.08, -.12, -.10), 'hips': (5, -30, -3), 'spine': (4, -20, -2), 'chest': (3, -28, -4), 'neck': (0, 22, 0), 'head': (-6, 38, 0)}
    MID = {**sweep(0, 25, (-.10, 1.14, .96)), 'hips@': (.04, -.22, .22), 'hips': (14, 8, 2), 'spine': (12, 8, 1), 'chest': (12, 12, 0), 'neck': (-6, -6, 0), 'head': (-12, -10, 0)}
    LB = {**sweep(98, 12, (.40, 1.32, .70), slide=-.44), 'hips@': (.09, -.16, .14), 'hips': (9, 36, 3), 'spine': (7, 22, 3), 'chest': (6, 36, 4), 'neck': (0, -18, 0), 'head': (-4, -32, 0)}
    LBR = {**LB, **sweep(98, 12, (.38, 1.34, .70), -1, slide=-.44)}; RBR = {**RB, **sweep(-118, 10, (-.58, 1.42, .28), -1)}
    MIDR = {**MID, **sweep(0, 25, (-.10, 1.14, .96), -1), 'hips': (14, -4, -2), 'spine': (12, -2, -1), 'chest': (12, -2, 0), 'neck': (-6, 0, 0), 'head': (-12, 4, 0)}
    mR, mL = {**sweep(-64, 23, (-.52, 1.20, .66)), 'hips': (11, -10, 0), 'chest': (9, -8, 0)}, {**sweep(60, 23, (.24, 1.20, .86)), 'hips': (12, 26, 3), 'spine': (10, 18, 2), 'chest': (9, 28, 2)}
    lift = {**hold((-.56, 1.48, .54), (-.10, .80, .55), (-1, 0, -.1), .2, slip=-.40), 'handL>': (.50, 1.34, .40), 'hips': (3, 4, 0), 'spine': (3, 0, 0), 'chest': (3, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'hips@': (0, -.06, .02)}
    liftR = {**lift, 'bite': (-.4, -.2, -.9)}
    # a step, and what stood there does not
    C.append(Clip('attack', 1.4, [(0, rest), (.12, ROUND), (.26, ready), (.46, RB), (.55, {**RB, 'hips@': (-.09, -.12, -.10), 'footL%': (0, .03, .10, 0, 0)}), (.62, {**mR, 'footL%': (0, .08, .34, 0, 4)}), (.70, {**MID, 'footL%': (0, 0, .50, 0, 8), 'footR%': (0, .02, -.10, 26, 0), 'jaw': (6, 0, 0)}), (.78, {**mL}), (.89, {**LB}), (1.0, {**LB, 'hips@': (.08, -.14, .13), 'footL%': (0, 0, .50, 0, 8), 'footR%': (0, .02, -.10, 26, 0)}),
        (1.18, {**lift, 'footL%': (0, .06, .20, 6, 4), 'footR%': (0, 0, 0, 0, 0), 'jaw': (0, 0, 0)}), (1.4, rest)], base=rest, contact=.70))
    C.append(Clip('attack2', 1.3, [(0, rest), (.10, OVER), (.20, {**sweep(34, 4, (.0, 1.42, .74), -1), 'handL^': (1, -.5, -.2), 'hips@': (.02, -.08, .02), 'hips': (5, 14, 0), 'spine': (4, 10, 0), 'chest': (5, 16, 0), 'head': (-4, -10, 0)}), (.38, LBR), (.46, {**LBR, 'hips@': (.10, -.16, .12), 'footR%': (0, .03, .10, 0, 0)}), (.53, {**sweep(60, 23, (.24, 1.20, .84), -1), 'footR%': (0, .08, .28, 0, -4), 'hips': (12, 18, 1)}),
        (.60, {**MIDR, 'footR%': (0, 0, .42, 0, -8), 'footL%': (0, .02, -.08, 24, 0)}), (.68, {**sweep(-62, 23, (-.46, 1.20, .74), -1), 'hips': (12, -18, -2), 'spine': (9, -14, -2), 'chest': (9, -20, -2)}), (.79, RBR), (.90, {**RBR, 'hips@': (-.08, -.12, -.06), 'footR%': (0, 0, .42, 0, -8), 'footL%': (0, .01, -.05, 16, 0)}), (1.08, {**liftR, 'footR%': (0, .06, .18, 6, -3), 'footL%': (0, 0, 0, 0, 0)}), (1.3, rest)], base=rest, contact=.60))
    # straight up and straight down, as you would open a hard furrow
    E = V(-.06, .02, 2.72); dn = unit(V(0, -sin(rad(34)), cos(rad(34)))); fix = {'footL%': (0, 0, .30, 0, 6), 'footR%': (0, 0, -.08, 0, -8)}
    high = {**hold((-.10, 2.16, .34), (-.05, .52, -.86), (0, .85, .52), slide=-.38), 'hips@': (0, .02, -.14), 'hips': (-8, 0, 0), 'spine': (-10, 0, 0), 'chest': (-16, 0, 0), 'neck': (-4, 0, 0), 'head': (-4, 0, 0), 'handR^': (-1, -.3, .1), 'handL^': (1, -.3, .1), 'jaw': (10, 0, 0)}
    bitten = {**hold(E - dn * (OUT + .28), dn, V(.05, -1, -.2), slip=.28, slide=-.30), 'hips@': (0, -.24, .10), 'hips': (20, 0, 0), 'spine': (14, 0, 0), 'chest': (16, 0, 0), 'neck': (-6, 0, 0), 'head': (-12, 0, 0), 'handR^': PR, 'handL^': (1, -.4, -.4), 'jaw': (16, 0, 0), **fix}
    C.append(Clip('reach', 1.8, [(0, rest), (.26, {**hold((-.32, 1.88, .52), (-.06, .95, -.30), (-.4, .28, .87), slide=-.46, slip=-.1), 'hips@': (0, -.10, .02), 'hips': (4, 0, 0), 'spine': (2, 0, 0), 'chest': (2, 0, 0), 'head': (0, 0, 0)}), (.48, {**hold((-.22, 2.02, .56), (-.03, .97, .22), (0, -.22, .97), slide=-.46)}), (.66, high), (.84, {**high, 'hips@': (0, .04, -.16), 'chest': (-18, 0, 0), 'footL%': (0, 0, 0, 10, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.90, {**hold((-.12, 2.12, .56), (-.03, .94, .32), (0, -.32, .94), slide=-.46), 'footL%': (0, .07, .16, 4, 3), 'hips': (2, 0, 0)}), (.95, {**hold((-.10, 1.72, .98), (-.01, .30, .95), (0, -.95, .30), slide=-.48)}), (1.0, bitten), (1.08, {**bitten, 'hips@': (0, -.27, .11), 'head': (4, 0, 0), 'jaw': (4, 0, 0)}), (1.36, {**bitten, 'hips@': (0, -.20, -.02), 'hips': (10, 0, 0), 'chest': (10, 0, 0)}),
        (1.48, {**hold((-.36, 1.50, .74), (.0, .20, .97), (-.2, -.9, .1), .6), 'hips': (6, 0, 0), 'spine': (6, 0, 0), 'chest': (6, 0, 0)}), (1.60, {**lift, 'footL%': (0, .06, .12, 6, 3), 'footR%': (0, 0, 0, 0, 0), 'jaw': (0, 0, 0)}), (1.8, rest)], base=rest, contact=1.0))
    C.append(Clip('stuck', 1.2, *tug(rig, OUT, E, {**rest, 'hips@': (0, 0, 0), 'handL^': (1, -.4, -.4)}, 1.2, .45)))

    # along the row. This is what he would be doing if nobody had come
    def row(u, ch):
        c = 40.0; a = -92 + 170 * smooth(u, .10, .50) if u < .56 else 78 - 170 * smooth(u, .56, 1.0); up = 0 if u < .5 else sin(pi * min(1, (u - .5) / .5)); y = a / 90
        s = sweep(a, 25 - 16 * up, V(-.10 + .36 * y, 1.18 + .14 * up + .06 * abs(y), .84 - (.22 * y if y > 0 else 0)), slide=-.50 + .06 * abs(y))
        ch.update({k: np.asarray(x, float) for k, x in s.items()})
        add(ch, 'hips@', .04 * y, -.17 - .02 * wave(u, 2, .1), .06); add(ch, 'hips', 11, 20 * y, 2 * y); add(ch, 'spine', 9, 12 * y, 0); add(ch, 'chest', 9, 20 * y, 0); add(ch, 'neck', -4, -10 * y, 0); add(ch, 'head', -8, -16 * y, 0)
    f, v = stride(2.0, .92, .66, .08, {'footL': .72, 'footR': .22}, (16, -8), 14, .02, row); C.append(Clip('circle', 2.0, loop=True, extra=f, base={**{k: x for k, x in rest.items() if k not in ('hips@', 'hips', 'spine', 'chest', 'neck', 'head')}, 'handL^': (1, -.5, -.2)}, speed=v))
    # three, and in no hurry at all
    C.append(Clip('frenzy', 2.6, [(0, rest), (.09, ROUND), (.18, ready), (.32, RB), (.36, {**RB, 'footL%': (0, .03, .08, 0, 0)}), (.43, {**mR, 'footL%': (0, .06, .20, 0, 4)}), (.50, {**MID, 'footL%': (0, 0, .34, 0, 6), 'footR%': (0, .01, -.04, 14, 0)}), (.58, mL), (.70, LB), (.82, {**LB, **sweep(120, -6, (.32, 1.46, .62), .1), 'footL%': (0, 0, .34, 0, 6), 'footR%': (0, .01, -.04, 14, 0)}), (.94, {**LBR, 'footR%': (0, .06, .10, 6, 0)}),
        (1.02, {**sweep(60, 23, (.24, 1.20, .84), -1), 'hips': (12, 18, 1), 'footR%': (0, .06, .30, 0, -4)}), (1.10, {**MIDR, 'footR%': (0, 0, .46, 0, -6), 'footL%': (0, .02, .20, 22, 0)}), (1.18, {**sweep(-62, 23, (-.46, 1.20, .74), -1), 'hips': (12, -18, -2), 'spine': (9, -14, -2), 'chest': (9, -20, -2)}), (1.30, RBR),
        (1.44, {**RB, **sweep(-134, -8, (-.58, 1.54, .16), .1, slide=-.30, slip=.2)}), (1.58, {**RB, **sweep(-140, 8, (-.58, 1.44, .14), slide=-.17, slip=.46), 'hips@': (-.10, -.16, -.10), 'footR%': (0, 0, .30, 0, -6), 'footL%': (0, .01, .20, 10, 0)}), (1.66, {'footL%': (0, .06, .34, 0, 0)}), (1.73, {**sweep(-66, 15, (-.50, 1.26, .74), slide=-.17, slip=.46), 'hips': (11, -10, 0), 'chest': (9, -8, 0)}),
        (1.80, {**MID, **sweep(0, 17, (-.08, 1.22, 1.10), slide=-.17, slip=.46), 'hips@': (.04, -.26, .34), 'footL%': (0, 0, .66, 0, 8), 'footR%': (0, .02, .0, 28, 0), 'jaw': (10, 0, 0)}), (1.88, {**mL, **sweep(66, 15, (.26, 1.26, .94), slide=-.17, slip=.46)}), (2.0, {**LB, 'hips@': (.09, -.18, .22), 'slip': .46, 'slide': -.17}), (2.16, {**LB, 'hips@': (.08, -.16, .20), 'slip': .1, 'slide': -.4, 'footL%': (0, 0, .66, 0, 8), 'footR%': (0, .02, .0, 26, 0)}), (2.38, {**lift, 'footL%': (0, .06, .26, 6, 4), 'footR%': (0, 0, 0, 0, 0), 'jaw': (0, 0, 0)}), (2.6, rest)], base=rest, contact=.50))
    # how long have we got
    BROW = V(.23, 2.52, .50)
    C.append(Clip('snuffout', 2.2, [(0, rest), (.34, {'head': (-6, 22, 0), 'neck': (-4, 8, 0), 'handL>': (.52, 1.80, .52)}), (.80, {'handL>': BROW, 'handL^': (1, -.35, .1), 'handL': (0, 0, 0), 'hips@': (-.03, .03, -.08), 'hips': (-5, 10, 0), 'spine': (-8, 6, 0), 'chest': (-14, 10, 0), 'neck': (-14, 6, 0), 'head': (-22, 14, 0), 'jaw': (3, 0, 0)}),
        (1.20, {'handL>': BROW + V(.02, .03, .0), 'chest': (-16, 11, 0), 'head': (-25, 15, 0), 'jaw': (8, 0, 0)}), (1.50, {'handL>': BROW + V(.02, .03, .0), 'chest': (-15, 11, 0), 'neck': (-14, 6, 0), 'head': (-24, 15, 0)}), (1.86, {'handL>': (.60, 1.50, .32), 'handL^': PL, 'head': (4, 4, 0), 'neck': (0, 0, 0), 'jaw': (0, 0, 0)}), (2.2, rest)], base=rest, contact=1.20))
    # two fingers, and the ricks answer
    LIPS = V(.17, 2.10, .52)
    C.append(Clip('summon', 1.6, [(0, rest), (.30, {'handL>': (.38, 1.80, .58), 'handL^': (1, -.6, 0), 'head': (4, 4, 0)}), (.60, {'handL>': LIPS + V(0, .02, -.06), 'hips@': (-.02, .0, -.08), 'hips': (-4, 0, 0), 'spine': (-6, 0, 0), 'chest': (-10, 0, 0), 'neck': (-6, 0, 0), 'head': (-4, 0, 0), 'jaw': (12, 0, 0)}), (.72, {'chest': (-12, 0, 0), 'handL>': LIPS + V(0, .02, -.07)}),
        (.80, {'handL>': LIPS + V(0, .03, .10), 'hips@': (-.01, -.05, .06), 'hips': (6, 0, 0), 'spine': (5, 0, 0), 'chest': (6, 0, 0), 'neck': (-6, 0, 0), 'head': (-14, 0, 0), 'jaw': (7, 0, 0)}), (1.10, {'handL>': LIPS + V(0, .03, .10), 'hips@': (-.01, -.055, .065), 'head': (-15, 3, 0)}), (1.26, {'handL>': (.48, 1.74, .52), 'jaw': (0, 0, 0), 'head': (-4, 8, 0)}), (1.6, rest)], base=rest, contact=.80))

    def talk(t, ch):
        u = t / 2.4; breathe(t, ch, 2.4, .7); j = max(0, wave(u, 3)) * (.6 + .4 * wave(u, 1, .1)) + .6 * max(0, wave(u, 5, .2)) * max(0, -wave(u))
        ch['jaw'] = V(2 + 17 * j, 0, 0); add(ch, 'head', -2 * j + 2 * wave(u, 2), 5 * wave(u, 1, .3), 3 * wave(u, 1, .1)); add(ch, 'handL>', .03 * wave(u, 1, .1), .05 * wave(u, 2, -.1), .03 * wave(u))
    C.append(Clip('speak', 2.4, [(0, {**rest, 'neck': (-6, 0, 0), 'head': (-10, 0, 0), 'handL>': (.44, 1.50, .52), 'handL^': (1, -.4, -.4)})], True, talk, base=rest))
    # the change: he stops. Wipes it down, heel to point, and then looks to see who has been in his way
    dw, bw, rw = unit(V(.56, .42, .64)), V(.86, -.10, -.46), V(-.44, 1.24, .56)
    held = hold(rw, dw, bw, 0, slip=-1.38); heel = rw + dw * (OUT - 1.38); bu = unit(bw - dw * (bw @ dw)); wipe = lambda q: heel + bu * q - dw * (.28 * q * q) + V(-.02, .06, -.04)
    C.append(Clip('rise', 2.8, [(0, rest), (.30, {'head': (6, 0, 0), 'hips@': (0, -.03, 0)}), (.62, {**held, 'hips@': (0, -.05, .0), 'hips': (2, -6, 0), 'spine': (3, 0, 0), 'chest': (4, 0, 0), 'neck': (2, -10, 0), 'head': (4, -20, 0), 'handL>': wipe(.05), 'handL^': (1, -.6, -.2)}), (.80, {'handL>': wipe(.05), 'head': (2, -22, 0)}),
        (1.50, {**held, 'handL>': wipe(.66), 'handL^': (1, -.5, -.2), 'chest': (4, 12, 0), 'neck': (0, -14, 0), 'head': (2, -32, 0)}), (1.62, {'handL>': wipe(.72) + V(.06, .02, .08)}), (1.84, {**held, 'handL>': (.58, 1.36, .42), 'chest': (3, 4, 0), 'head': (4, -26, 0), 'neck': (0, -12, 0)}),
        (2.20, {'handL^': PL, 'neck': (-10, 0, 0), 'head': (-14, 0, 0), 'hips': (0, 0, 0), 'spine': (-2, 0, 0), 'chest': (-3, 0, 0), 'hips@': (-.02, .0, -.02), 'jaw': (0, 0, 0)}), (2.45, {'neck': (-10, 0, 0), 'head': (-14, 0, 0), 'spine': (-2, 0, 0), 'chest': (-3, 0, 0)}), (2.8, rest)], base=rest))

    # ---- the end of it
    LIE = V(-.98, .11, .62); laid = {'free': 1, 'lie': LIE, 'shaft': unit(V(.08, 0, 1)), 'bite': (-1, 0, .08), 'slip': 0.0, 'slide': -.5, 'holdL': 0}
    def lay(t0, t1):      # lowered, not dropped: his hand goes most of the way with it
        ks = []
        for i in range(9):
            s = i / 8; e = s * s * (3 - 2 * s); d = unit(DS * cos(e * pi / 2) + V(.08, 0, 1) * sin(e * pi / 2)); g = V(*G0) * (1 - e) + LIE * e
            ks.append((t0 + (t1 - t0) * s, {'free': 1, 'lie': g, 'shaft': d, 'bite': unit(BS * (1 - e) + V(-1, 0, .08) * e), 'slip': 0.0}))
        return ks
    AR, AL = V(-.56, 1.30, .22), V(.56, 1.30, .20)
    slump = {'hips@': (0, -.86, -.12), 'hips': (14, 0, 2), 'spine': (18, 0, 2), 'chest': (18, 3, 3), 'neck': (8, 0, 0), 'head': (18, 6, 6), 'jaw': (3, 0, 0), 'gripR': (-.42, .40, .62), 'handL>': (.42, .42, .54), 'handR^': (-1, .4, -.3), 'handL^': (1, .4, -.3), 'footL%': (.02, .06, -.46, 76, 4), 'footR%': (-.02, .06, -.50, 76, -4)}
    slack = [(0, {'slip': staff['slip'], 'free': 0, 'lie': G0}), (.29, {'slip': staff['slip'], 'free': 0, 'lie': G0})]
    def down_slip(ks):    # `lie` is where his fist would be on it: let go of, it keeps where it was
        for t, k in ks: s = (t - ks[0][0]) / (ks[-1][0] - ks[0][0]); e = s * s * (3 - 2 * s); k['lie'] = k['lie'] + k['shaft'] * staff['slip'] * (1 - e)
        return ks
    fall = down_slip(lay(.32, 1.0))
    C.append(Clip('death', 2.0, [(0, rest), (.12, {'hips@': (0, -.03, -.08), 'spine': (-6, 0, 0), 'chest': (-10, 0, 0), 'neck': (-6, 0, 0), 'head': (-16, 0, -6), 'jaw': (16, 0, 0)}), *slack, *fall,
        (.66, {'hips@': (-.06, -.24, .04), 'hips': (20, -14, 0), 'spine': (14, -6, 0), 'chest': (12, -8, 0), 'neck': (4, 0, 0), 'head': (10, 0, 0), 'gripR': (-.74, .98, .60), 'handL>': AL, 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'jaw': (2, 0, 0)}), (.98, {'hips@': (-.06, -.40, .04), 'hips': (28, -16, 0), 'gripR': (-.80, .52, .62), 'footR%': (0, .02, -.12, 26, 0)}),
        (1.24, {'hips@': (0, -.66, -.02), 'hips': (14, -4, 0), 'spine': (12, 0, 0), 'chest': (10, 0, 0), 'gripR': (-.60, .56, .52), 'handL>': (.52, .72, .44), 'footL%': (.02, .06, -.36, 66, 4), 'footR%': (-.02, .06, -.44, 72, -4)}), (1.36, {'hips@': (0, -.65, -.03)}), (1.72, {**slump, 'head': (12, 4, 2)}), (2.0, {**slump, **laid})], base=rest))
    # sits down. It is only ground; he had forgotten that it was
    seat = {'hips@': (0, -1.10, -.24), 'hips': (-14, 0, 0), 'spine': (8, 0, 0), 'chest': (6, 0, 0), 'neck': (2, 0, 0), 'head': (8, 0, 3), 'jaw': (0, 0, 0), 'gripR': (-.34, .66, .42), 'handL>': (.32, .62, .36), 'handR^': (-1, .1, -.4), 'handL^': (1, .1, -.4), 'footL%': (.06, .06, .64, -44, 8), 'footR%': (-.07, .06, .52, -40, -10)}
    C.append(Clip('kneel', 2.4, [(0, rest), (.20, {'head': (-6, 0, 0)}), *slack, *down_slip(lay(.32, 1.0)), (.66, {'hips@': (-.04, -.22, .0), 'hips': (18, -12, 0), 'spine': (12, -6, 0), 'chest': (10, -8, 0), 'head': (8, 0, 0), 'gripR': (-.74, 1.0, .60), 'handL>': AL}), (.98, {'hips@': (-.04, -.42, -.04), 'hips': (24, -14, 0), 'gripR': (-.80, .54, .62), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.12, {'footL%': (.02, .06, .14, -8, 2)}),
        (1.50, {'hips@': (0, -.76, -.28), 'hips': (16, 0, 0), 'spine': (12, 0, 0), 'chest': (10, 0, 0), 'gripR': (-.66, .42, .14), 'handL>': (.64, .42, .12), 'footL%': (.03, 0, .30, 0, 4), 'footR%': (-.03, 0, .20, 0, -4)}), (1.86, {**seat, 'gripR': (-.60, .36, .10), 'handL>': (.58, .36, .10), 'head': (14, 0, 0), 'footL%': (.05, .05, .56, -30, 6), 'footR%': (-.06, .04, .44, -26, -8)}), (2.4, {**seat, **laid})], base=rest))
    # and, after a while, his hat off
    cp = rig.rest[rig.i('cap')]; brim = V(.30, 1.30, .22)
    sit0 = {**rest, **seat, **laid}
    R = rig.fk(*rig.solve(sit0)[:2]); c0 = R[1][rig.i('cap')]; Rc = R[0][rig.i('cap')]; off = lambda p, rx=0, rz=0: {'capoff': 1, 'capat': p, 'cap': (rx, 0, rz)}
    side = lambda p: p + V(.33, -.12, .08); knee = V(.10, .80, .56)
    C.append(Clip('sit', 2.8, [(0, sit0), (.30, {'neck': (0, 0, 0), 'head': (2, 0, 2)}), (.80, {'handL>': side(c0), 'handL^': (1, -.3, .1), 'capoff': 0, 'capat': c0, 'cap': (0, 0, 0), 'head': (6, 0, 2)}), (.834, {'capoff': 1}), (1.06, {**off(c0 + V(.02, .36, .02)), 'handL>': side(c0 + V(.0, .34, .02)), 'head': (0, 0, 0)}),
        (1.30, {**off(c0 + V(.34, .22, .20), 10, -14), 'handL>': side(c0 + V(.30, .16, .16))}), (1.70, {**off(knee, 4, 4), 'handL>': knee + V(.28, .02, -.16), 'handL^': (1, .1, -.4), 'gripR': (-.30, .84, .52), 'head': (10, 0, 0)}), (2.10, {'head': (0, 0, 0), 'neck': (0, 0, 0)}), (2.8, {**off(knee, 4, 4), 'handL>': knee + V(.28, .02, -.16), 'gripR': (-.30, .84, .52), 'hips': (-16, 0, 0), 'spine': (2, 0, 0), 'chest': (0, 0, 0), 'neck': (-10, 6, 0), 'head': (-12, 12, 3)})], base=sit0))
    return C


# ---------------------------------------------------------------- pictures

SPACE = {'gleaner': 1.5, 'crowman': 2.1, 'mower': 3.2, 'harvey': 3.6}
EVENING = dict(suns=[(-62, 24, (4.4, 2.05, .72)), (150, 40, (.30, .46, .80))], amb=(.14, .17, .24), floor=(.20, .135, .055), exposure=.36)


def turnaround(e, path):
    """The same five views as everybody's, in the light of the place: a low sun, and stubble under them."""
    h, sp, ims = e.height, e.height * (1.05 if e.name == 'gleaner' else .95), []
    for el in (50, 12):
        s = Scene()
        for i, y in enumerate((0, 45, 90, 180, -90)):
            P, N, f = e.pose('idle', 0); s.add(e.mesh, P, N, ((i - 2) * sp, 0), y, f, max(1, h / 1.9))
        k = (h * .78 + sp * .5) if el == 50 else h * 1.35
        s.shoot(path, (0, h * .52, 0), sp * 5, (1500, int(1500 * k / (sp * 5))), el, **EVENING); ims.append(Image.open(path).copy())
    enemy_sheets.stack(ims, path)
