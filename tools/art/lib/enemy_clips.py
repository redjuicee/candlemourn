"""How each of the dead moves. Times are seconds, angles degrees (see enemy_anim for the signs).

Tallowed: the upper body has set, so it moves as one piece and the legs do all the work, until it lunges.
Hound: low, long and quiet. Chandler: never spills. Tollman: every blow is a pull on a bell rope that is not there.
"""
import math
import numpy as np
from enemy_geo import V, unit, rot, smooth
from enemy_anim import Clip, foot_cycle, FPS

FEET = {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}
sin, cos, pi = math.sin, math.cos, math.pi


def add(ch, k, *v):
    ch[k] = np.asarray(ch.get(k, (0,) * len(v)), float) + v


def stride(cycle, length, stance, lift, phases, pitch=(22, -10), heel=18, width=0.0, body=None, land=.2):
    """Feet of a gait. phases: {'footL': 0, ...}. Speed over the ground is length / (stance * cycle)."""
    cycle = snap(cycle)
    def f(t, ch):
        for i, (foot, ph) in enumerate(phases.items()):
            st = stance[foot] if isinstance(stance, dict) else stance
            ln = length * st / (max(stance.values()) if isinstance(stance, dict) else st)
            lf = lift[foot] if isinstance(lift, dict) else lift
            u = (t / cycle + ph) % 1
            z, y, s = foot_cycle(u, st, ln, lf, land)
            if s < 0:
                q = u / st
                p = pitch[1] * (1 - smooth(q, 0, .18)) + heel * smooth(q, .62, 1)
            else:
                p = heel + (pitch[0] - heel) * smooth(s, 0, .3) + (pitch[1] - pitch[0]) * smooth(s, .35, 1)
            if lf < .02:
                p = 0
            side = 1 if foot[-1] == 'L' else -1
            add(ch, foot + '%', -side * width, y, z, p, 0)
        if body:
            body((t / cycle) % 1, ch)
    return f, length / ((max(stance.values()) if isinstance(stance, dict) else stance) * cycle)


def snap(t):
    """A whole number of frames, or the loop would pop."""
    return round(t * FPS) / FPS


def wave(u, k=1, ph=0.0):
    return sin(2 * pi * (k * u + ph))


# ---------------------------------------------------------------- Tallowed, thin

def tallowed_a(rig):
    H = rig.rest[rig.i('handR')]
    C = []
    head0 = (4, 0, 0)
    C.append(Clip('idle', 3.0, [
        (0.0, {'head': (4, -20, -3), 'neck': (0, -6, 0), 'hips@': (.012, 0, 0), 'hips': (0, -3, 1), 'chest': (0, 0, 0), 'handR>': H}),
        (0.9, {'head': (9, -24, -4), 'neck': (3, -9, 0), 'hips@': (.016, -.010, 0), 'chest': (2.5, 0, 0), 'handR>': H + (.0, -.015, .03)}),
        (1.55, {'head': (2, 10, 3), 'neck': (0, 4, 0), 'hips@': (-.012, -.004, 0), 'hips': (0, 3, -1.5), 'chest': (.5, 0, 0)}),
        (2.3, {'head': (10, 21, 5), 'neck': (3, 9, 0), 'hips@': (-.016, -.010, 0), 'chest': (2.5, 0, 0), 'handR>': H + (.01, -.01, .0)}),
        (2.75, {'head': (3, -4, 1), 'neck': (0, -1, 0)})], True, base=FEET))

    def body(u, ch):
        # one good leg (left) and one lump of wax: up and over the left, drop on to the right
        add(ch, 'hips@', -.030 * wave(u, 1, .02), -.018 - .020 * wave(u, 2, .1) - .012 * wave(u, 1, .3), .0)
        add(ch, 'hips', 3 + 2 * wave(u, 2, .2), 7 * wave(u, 1, .25), 5.5 * wave(u, 1, .02))
        add(ch, 'spine', 1, -3 * wave(u, 1, .25), -1.5 * wave(u, 1, .02))
        add(ch, 'chest', 1.5 * wave(u, 2, .15), -3 * wave(u, 1, .25), -1 * wave(u, 1, .05))
        add(ch, 'head', 6 + 3 * wave(u, 2, .05), 5 * wave(u, 1, .0), -4 * wave(u, 1, .05))
        add(ch, 'armR', -4 - 9 * wave(u, 1, .20), 0, -3)
        add(ch, 'foreR', -8 - 5 * wave(u, 1, .12), 0, 0)
    f, v = stride(1.0, .56, {'footL': .56, 'footR': .56}, {'footL': .055, 'footR': .012}, {'footL': 0, 'footR': .47}, (18, -8), 16, .0, body)
    C.append(Clip('walk', 1.0, loop=True, extra=f, base=FEET, speed=v))

    def rbody(u, ch):
        add(ch, 'hips@', -.025 * wave(u, 1, .02), -.055 - .035 * wave(u, 2, .08), .03)
        add(ch, 'hips', 14 + 3 * wave(u, 2, .2), 11 * wave(u, 1, .25), 6 * wave(u, 1, .02))
        add(ch, 'spine', 5, -5 * wave(u, 1, .25), 0)
        add(ch, 'chest', 4 + 3 * wave(u, 2, .15), -7 * wave(u, 1, .25), 0)
        add(ch, 'neck', -14, 0, 0)
        add(ch, 'head', -18 + 4 * wave(u, 2, .0), 0, -6 * wave(u, 1, .05))
        add(ch, 'armR', -88 - 12 * wave(u, 1, .20), 0, -10)
        add(ch, 'foreR', -4 - 12 * wave(u, 1, .08), 0, 0)
        add(ch, 'handR', 30, 0, 0)
    f, v = stride(.62, .72, .48, {'footL': .12, 'footR': .05}, {'footL': 0, 'footR': .48}, (40, -10), 26, .02, rbody)
    C.append(Clip('run', .62, loop=True, extra=f, base=FEET, speed=v))

    C.append(Clip('hit', .3, [
        (0, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'armR': (0, 0, 0), 'foreR': (0, 0, 0)}),
        (.07, {'hips@': (0, -.03, -.06), 'hips': (-6, 8, 3), 'spine': (-10, 8, 2), 'chest': (-14, 12, 4), 'neck': (-12, 0, 0), 'head': (-16, -14, 12), 'armR': (24, 0, -32), 'foreR': (-28, 0, 0)}),
        (.16, {'hips@': (0, -.035, -.035), 'spine': (3, 3, 0), 'chest': (4, 3, 0), 'neck': (8, 0, 0), 'head': (14, 4, -4), 'armR': (-8, 0, -16)}),
        (.30, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'armR': (0, 0, 0), 'foreR': (0, 0, 0)})], base=FEET))

    C.append(Clip('alert', .6, [
        (0, {'hips@': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'armR': (0, 0, 0), 'foreR': (0, 0, 0)}),
        (.07, {'neck': (5, 0, 0), 'head': (14, 6, 0), 'hips@': (0, -.015, 0)}),
        (.20, {'hips@': (0, .025, -.03), 'spine': (-9, 0, 0), 'chest': (-13, 0, 0), 'neck': (-26, 0, 0), 'head': (-36, 0, 10), 'armR': (10, 0, -16), 'foreR': (-14, 0, 0)}),
        (.40, {'hips@': (0, .02, -.025), 'spine': (-8, 0, 0), 'chest': (-11, 0, 0), 'neck': (-22, 0, 0), 'head': (-33, 0, 14), 'armR': (4, 0, -14)}),
        (.60, {'hips@': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'armR': (0, 0, 0), 'foreR': (0, 0, 0)})], base=FEET))

    # for a moment she stands up straight, for the first time in years; then the whole arm comes down
    P0 = (-.3, 0, -1)
    C.append(Clip('attack', .9, [
        (0, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'handR>': H, 'handR^': P0, 'footL%': (0, 0, 0, 0, 0)}),
        (.12, {'hips@': (-.02, -.04, -.02), 'hips': (4, -8, 0), 'handR>': H + (-.10, .02, -.10), 'handR^': (-.6, 0, -1)}),
        (.22, {'handR>': (-.58, 1.22, -.12), 'handR^': (-.9, -.5, -.6)}),
        (.33, {'hips@': (-.05, .035, -.09), 'hips': (-8, -18, -3), 'spine': (-14, -14, -4), 'chest': (-20, -20, -6), 'neck': (-20, 18, 0), 'head': (-28, 26, 6), 'handR>': (-.50, 1.70, -.30), 'handR^': (-1, -.1, .3)}),
        (.41, {'hips@': (-.05, .045, -.10), 'hips': (-9, -20, -3), 'spine': (-15, -15, -4), 'chest': (-22, -22, -7), 'neck': (-20, 20, 0), 'head': (-28, 30, 6), 'handR>': (-.50, 1.74, -.34), 'handR^': (-1, -.1, .3), 'footL%': (0, .0, 0, 0, 0)}),
        (.455, {'handR>': (-.40, 1.72, .26), 'handR^': (-1, .1, .2), 'footL%': (0, .07, .14, -6, 0)}),
        (.50, {'hips@': (.03, -.09, .10), 'hips': (14, 14, 3), 'spine': (12, 10, 2), 'chest': (16, 16, 4), 'neck': (-10, -10, 0), 'head': (-16, -10, 0), 'handR>': (-.10, 1.02, .82), 'handR^': (-1, 0, -.2), 'footL%': (0, 0, .24, 0, 0)}),
        (.58, {'hips@': (.05, -.12, .13), 'hips': (18, 22, 4), 'spine': (15, 14, 3), 'chest': (20, 22, 5), 'neck': (0, -14, 0), 'head': (4, -14, 0), 'handR>': (.24, .50, .62), 'handR^': (-1, 0, -.4)}),
        (.68, {'hips@': (.04, -.10, .11), 'hips': (15, 18, 3), 'chest': (17, 18, 4), 'handR>': (.16, .46, .48), 'footL%': (0, 0, .24, 0, 0)}),
        (.79, {'footL%': (0, .04, .11, 8, 0)}),
        (.90, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'handR>': H, 'handR^': P0, 'footL%': (0, 0, 0, 0, 0)})], base=FEET, contact=.5))

    # folds to the floor as if it had found the thing, and goes off like a trap
    C.append(Clip('attack2', 1.0, [
        (0, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'handR>': H, 'handR^': P0, 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.24, {'hips@': (0, -.25, -.16), 'hips': (20, -10, 0), 'spine': (10, -6, 0), 'chest': (10, -10, 0), 'neck': (-12, 6, 0), 'head': (-14, 10, 0), 'handR>': (-.42, .42, -.18), 'handR^': (-1, .5, -.6)}),
        (.32, {'hips@': (0, -.28, -.19), 'hips': (22, -12, 0), 'spine': (11, -6, 0), 'chest': (11, -12, 0), 'neck': (-14, 6, 0), 'head': (-18, 12, 0), 'handR>': (-.44, .40, -.24), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.43, {'footL%': (0, .16, .24, 10, 0), 'handR>': (-.36, .98, .42), 'handR^': (-1, 0, -.4)}),
        (.55, {'hips@': (0, -.17, .26), 'hips': (32, 10, 0), 'spine': (12, 8, 0), 'chest': (10, 14, 0), 'neck': (-26, -8, 0), 'head': (-34, -10, 0), 'handR>': (-.10, 1.12, 1.24), 'handR^': (-1, -.2, -.2), 'footL%': (0, 0, .46, 0, 0), 'footR%': (0, .03, -.26, 46, 0)}),
        (.66, {'hips@': (.02, -.25, .30), 'hips': (38, 16, 0), 'spine': (16, 12, 0), 'chest': (18, 20, 0), 'neck': (-16, -8, 0), 'head': (-10, -8, 0), 'handR>': (.10, .55, 1.12), 'footR%': (0, .02, -.24, 44, 0)}),
        (.76, {'hips@': (.02, -.23, .27), 'hips': (34, 14, 0), 'handR>': (.06, .50, .92), 'footL%': (0, 0, .46, 0, 0), 'footR%': (0, .02, -.22, 38, 0)}),
        (.88, {'footL%': (0, .05, .18, 10, 0), 'footR%': (0, .02, -.06, 10, 0)}),
        (1.0, {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'handR>': H, 'handR^': P0, 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)})], base=FEET, contact=.55))

    down = {'hips@': (.04, -.60, -.10), 'hips': (52, 8, 5), 'spine': (20, 4, 4), 'chest': (16, 4, 6), 'neck': (2, 0, 0), 'head': (-22, 24, 12), 'handR>': (-.22, .10, .74), 'handR^': (-1, .5, -.2),
            'fingR': (-70, 0, 0), 'handR!': (-50, 0, 0), 'footL%': (.04, .05, -.42, 78, 0), 'footR%': (-.05, .05, -.36, 74, 0)}
    stand = {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'handR>': H, 'handR^': P0, 'fingR': (0, 0, 0), 'handR!': (0, 0, 0),
             'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}
    C.append(Clip('death', 1.4, [
        (0, stand),
        (.10, {'hips@': (0, -.02, -.05), 'hips': (-6, 6, 2), 'spine': (-8, 4, 0), 'chest': (-12, 6, 4), 'neck': (-14, 0, 0), 'head': (-20, -8, 10), 'handR>': H + (-.10, .06, -.05)}),
        (.24, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.03)}),
        (.52, {'hips@': (.0, -.44, .02), 'hips': (6, 4, 0), 'spine': (4, 0, 0), 'chest': (2, 0, 0), 'neck': (4, 0, 0), 'head': (12, 0, 4), 'handR>': (-.32, .50, .22), 'footL%': (.02, .05, -.36, 70, 0), 'footR%': (-.03, .05, -.30, 66, 0)}),
        (.62, {'hips@': (.0, -.43, .02), 'hips': (8, 4, 0), 'head': (18, 0, 6), 'handR>': (-.30, .42, .30), 'handR!': (-10, 0, 0)}),
        (1.02, {**down, 'head': (-6, 14, 10)}),
        (1.12, {'hips@': (.04, -.585, -.10), 'chest': (13, 4, 6)}),
        (1.4, down)], base=FEET))
    C.append(Clip('rise', 1.2, [
        (0, down),
        (.16, {'hips@': (.04, -.60, -.10), 'head': (-30, 30, 14), 'handR>': (-.24, .11, .70)}),
        (.42, {'hips@': (.0, -.47, -.06), 'hips': (38, 0, 0), 'spine': (10, 0, 0), 'chest': (-6, -10, -4), 'neck': (-10, 0, 0), 'head': (-30, 0, -8), 'handR>': (-.26, .11, .62), 'footL%': (.04, .05, -.42, 78, 0), 'footR%': (-.05, .05, -.36, 74, 0)}),
        (.60, {'footL%': (.02, .10, -.05, 30, 0)}),
        (.74, {'hips@': (.05, -.34, .04), 'hips': (32, -6, 4), 'spine': (12, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (-4, 6, 6), 'handR>': (-.30, .30, .50), 'handR!': (-30, 0, 0), 'footL%': (0, 0, .10, 0, 0), 'footR%': (-.04, .05, -.30, 70, 0)}),
        (.94, {'hips@': (.05, -.13, .04), 'hips': (20, -8, 5), 'spine': (8, 0, 0), 'chest': (6, 0, 0), 'handR>': H + (-.06, .0, .16), 'footR%': (0, .06, -.10, 30, 0)}),
        (1.06, {'footL%': (0, .01, .06, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (.02, -.04, .01)}),
        (1.2, stand)], base=FEET))
    # sits on the floor with its legs out, as you do at the end of a day
    sit = {'hips@': (0, -.755, -.20), 'hips': (-10, 0, 0), 'spine': (14, 0, 0), 'chest': (10, 0, 0), 'neck': (10, 0, 0), 'head': (18, 10, 8), 'handR>': (-.34, .13, .10), 'handR^': (-1, .3, -.6), 'handR!': (-25, 0, 0), 'fingR': (-50, 0, 0),
           'footL%': (.02, .05, .50, -52, 6), 'footR%': (-.05, .05, .42, -42, -14)}
    C.append(Clip('sit', 1.6, [
        (0, stand),
        (.22, {'spine': (-4, 0, 0), 'chest': (-6, 0, 0), 'neck': (-14, 0, 0), 'head': (-16, 0, 6), 'hips@': (0, .0, -.01)}),
        (.42, {'hips@': (0, -.08, -.04), 'hips': (6, 0, 0), 'head': (-10, 0, 6), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.60, {'footL%': (.01, .05, .10, -10, 0)}),
        (.85, {'hips@': (0, -.46, -.18), 'hips': (16, 0, 0), 'spine': (12, 0, 0), 'chest': (6, 0, 0), 'neck': (-4, 0, 0), 'head': (0, 0, 4), 'handR>': (-.40, .22, -.06), 'handR^': (-1, .3, -.6), 'handR!': (-10, 0, 0), 'footL%': (.01, 0, .24, 0, 2), 'footR%': (-.02, 0, .12, 0, -4)}),
        (1.12, {**sit, 'head': (4, 4, 4), 'spine': (8, 0, 0), 'footL%': (.02, .04, .44, -30, 5), 'footR%': (-.04, .03, .34, -24, -10)}),
        (1.20, {'hips@': (0, -.745, -.20)}),
        (1.6, sit)], base=FEET))
    return C


# ---------------------------------------------------------------- Tallowed, broad

def tallowed_b(rig):
    C = []
    head0 = (0, 0, 0)
    C.append(Clip('idle', 2.6, [
        (0, {'hips@': (.022, 0, 0), 'hips': (0, 2, 2.2), 'spine': (0, 1, 1), 'chest': (0, 1, 1.2), 'head': (2, -8, -4)}),
        (.6, {'chest': (2, 1, 1.0), 'head': (6, -10, -4)}),
        (1.3, {'hips@': (-.022, -.012, 0), 'hips': (0, -2, -2.2), 'spine': (0, -1, -1), 'chest': (0, -1, -1.2), 'head': (2, 8, 5)}),
        (1.95, {'chest': (2, -1, -1.0), 'head': (7, 10, 5)})], True, base=FEET))

    def body(u, ch):
        add(ch, 'hips@', -.042 * wave(u, 1, .02), -.022 - .026 * wave(u, 2, .10), 0)
        add(ch, 'hips', 4 + 1.5 * wave(u, 2, .2), 6 * wave(u, 1, .25), 6.0 * wave(u, 1, .02))
        add(ch, 'spine', 2, -2 * wave(u, 1, .25), 1.0 * wave(u, 1, .0))
        add(ch, 'chest', 3 + 1.5 * wave(u, 2, .1), -1 * wave(u, 1, .25), 1.5 * wave(u, 1, -.05))
        add(ch, 'head', 3 + 3 * wave(u, 2, .0), 0, -5 * wave(u, 1, .0))
    f, v = stride(1.12, .60, .60, .07, {'footL': 0, 'footR': .5}, (18, -14), 18, -.01, body)
    C.append(Clip('walk', 1.12, loop=True, extra=f, base=FEET, speed=v))

    def rbody(u, ch):
        add(ch, 'hips@', -.035 * wave(u, 1, .02), -.055 - .045 * wave(u, 2, .08), .03)
        add(ch, 'hips', 13 + 3 * wave(u, 2, .2), 9 * wave(u, 1, .25), 5 * wave(u, 1, .02))
        add(ch, 'spine', 6, -2 * wave(u, 1, .25), 0)
        add(ch, 'chest', 7 + 2 * wave(u, 2, .12), 3 * wave(u, 1, .2), 3 * wave(u, 1, -.05))
        add(ch, 'head', -18 + 4 * wave(u, 2, .0), 0, -4 * wave(u, 1, .0))
    f, v = stride(.74, .72, .47, .12, {'footL': 0, 'footR': .5}, (34, -12), 24, 0, rbody)
    C.append(Clip('run', .74, loop=True, extra=f, base=FEET, speed=v))

    zero = {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': head0, 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}
    C.append(Clip('hit', .3, [
        (0, zero), (.08, {'hips@': (0, -.03, -.045), 'hips': (-4, -6, -2), 'spine': (-7, -5, -2), 'chest': (-9, -9, -4), 'neck': (-8, 0, 0), 'head': (-14, 10, -10)}),
        (.18, {'hips@': (0, -.03, -.02), 'spine': (2, 0, 0), 'chest': (4, -1, 0), 'head': (12, 0, 3), 'neck': (4, 0, 0)}), (.3, zero)], base=FEET))
    C.append(Clip('alert', .6, [
        (0, zero), (.08, {'head': (12, 0, 0), 'hips@': (0, -.03, 0), 'chest': (3, 0, 0)}),
        (.22, {'hips@': (0, .02, -.03), 'hips': (-3, 0, 0), 'spine': (-6, 0, 0), 'chest': (-9, 0, 5), 'neck': (-18, 0, 0), 'head': (-28, 0, -8)}),
        (.42, {'hips@': (0, .015, -.025), 'spine': (-5, 0, 0), 'chest': (-7, 0, 3), 'neck': (-15, 0, 0), 'head': (-24, 0, -10)}), (.6, zero)], base=FEET))
    # the yoke comes round like a gate with a pail on the end of it
    C.append(Clip('attack', .9, [
        (0, zero),
        (.30, {'hips@': (-.04, -.07, -.03), 'hips': (4, -26, -2), 'spine': (4, -24, -2), 'chest': (2, -28, -9), 'neck': (-4, 24, 0), 'head': (-10, 34, 0), 'footR%': (0, 0, 0, 0, -14), 'footL%': (0, 0, 0, 0, -8)}),
        (.38, {'hips@': (-.05, -.08, -.04), 'hips': (4, -29, -2), 'spine': (4, -26, -2), 'chest': (2, -31, -10), 'neck': (-4, 26, 0), 'head': (-10, 38, 0), 'footL%': (0, 0, 0, 0, -8)}),
        (.44, {'footL%': (0, .05, .10, 0, 0)}),
        (.50, {'hips@': (.03, -.09, .08), 'hips': (9, 22, 2), 'spine': (7, 24, 3), 'chest': (6, 30, -6), 'neck': (-6, -20, 0), 'head': (-8, -30, 0), 'footL%': (.02, 0, .20, 0, 12), 'footR%': (0, 0, 0, 12, 14)}),
        (.59, {'hips@': (.05, -.10, .09), 'hips': (10, 34, 3), 'spine': (8, 32, 4), 'chest': (6, 40, 0), 'neck': (-4, -24, 0), 'head': (-4, -34, 0), 'footR%': (0, 0, 0, 22, 26)}),
        (.72, {'hips': (8, 26, 2), 'spine': (6, 24, 3), 'chest': (4, 28, 3), 'hips@': (.04, -.08, .07), 'footL%': (.02, 0, .20, 0, 12), 'footR%': (0, 0, 0, 14, 20)}),
        (.81, {'footL%': (.01, .04, .10, 4, 4)}),
        (.90, zero)], base=FEET, contact=.5))
    # the lunge: throws its weight at you, with the load behind it
    C.append(Clip('attack2', 1.0, [
        (0, zero),
        (.24, {'hips@': (0, -.17, -.17), 'hips': (-10, 0, 0), 'spine': (-8, 0, 0), 'chest': (-14, 0, 0), 'neck': (-4, 0, 0), 'head': (8, 0, 0)}),
        (.33, {'hips@': (0, -.20, -.20), 'hips': (-10, 0, 0), 'spine': (-9, 0, 0), 'chest': (-16, 0, 0), 'head': (10, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.44, {'footL%': (0, .16, .22, 8, 0)}),
        (.55, {'hips@': (0, -.20, .27), 'hips': (30, 0, 0), 'spine': (16, 0, 0), 'chest': (22, 0, 0), 'neck': (-10, 0, 0), 'head': (-20, 0, 0), 'footL%': (0, 0, .46, 0, 0), 'footR%': (0, .02, -.22, 44, 0)}),
        (.64, {'hips@': (0, -.27, .30), 'hips': (36, 0, 0), 'spine': (20, 0, 0), 'chest': (26, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0)}),
        (.77, {'hips@': (0, -.24, .27), 'hips': (30, 0, 0), 'spine': (17, 0, 0), 'chest': (20, 0, 0), 'footL%': (0, 0, .46, 0, 0), 'footR%': (0, .02, -.20, 38, 0)}),
        (.89, {'footL%': (0, .06, .18, 8, 0), 'footR%': (0, .02, -.05, 10, 0)}),
        (1.0, zero)], base=FEET, contact=.55))
    down = {'hips@': (.02, -.55, -.12), 'hips': (32, -8, -8), 'spine': (16, 0, -10), 'chest': (12, 0, -14), 'neck': (12, 0, 0), 'head': (14, 0, -14), 'footL%': (.05, .05, -.38, 74, 0), 'footR%': (-.05, .05, -.32, 70, 0)}
    C.append(Clip('death', 1.4, [
        (0, zero), (.10, {'hips@': (0, -.02, -.05), 'hips': (-5, 0, 2), 'spine': (-6, 0, 0), 'chest': (-8, 0, 4), 'neck': (-10, 0, 0), 'head': (-18, 0, 8)}),
        (.26, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.02)}),
        (.55, {'hips@': (0, -.42, .02), 'hips': (4, 0, 3), 'spine': (4, 0, 4), 'chest': (2, 0, 6), 'neck': (0, 0, 0), 'head': (4, 0, 6), 'footL%': (.04, .05, -.34, 70, 0), 'footR%': (-.04, .05, -.30, 66, 0)}),
        (.66, {'hips@': (0, -.41, .02), 'chest': (4, 0, 2), 'head': (12, 0, 4)}),
        (1.05, {**down, 'chest': (15, 0, -17), 'head': (4, 0, -8)}), (1.16, {'chest': (11, 0, -12), 'hips@': (.02, -.54, -.12)}), (1.4, down)], base=FEET))
    C.append(Clip('rise', 1.2, [
        (0, down), (.18, {**down, 'head': (-12, 0, -4), 'neck': (0, 0, 0)}),
        (.44, {'hips@': (-.02, -.44, -.02), 'hips': (22, 0, 4), 'spine': (12, 0, 3), 'chest': (8, 0, 8), 'head': (-10, 0, 4), 'footL%': (.05, .05, -.38, 74, 0), 'footR%': (-.05, .05, -.32, 70, 0)}),
        (.60, {'footL%': (.03, .10, -.04, 26, 0)}),
        (.74, {'hips@': (.05, -.36, .05), 'hips': (26, 0, -4), 'spine': (12, 0, -2), 'chest': (10, 0, -5), 'head': (-4, 0, 0), 'footL%': (0, 0, .10, 0, 0), 'footR%': (-.04, .05, -.28, 66, 0)}),
        (.95, {'hips@': (.05, -.14, .05), 'hips': (18, 0, 3), 'spine': (8, 0, 2), 'chest': (6, 0, 4), 'footR%': (0, .06, -.10, 28, 0)}),
        (1.07, {'footL%': (0, .01, .05, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (.02, -.04, .01)}), (1.2, zero)], base=FEET))
    # the pails touch the floor first: he sets the load down
    sit = {'hips@': (0, -.70, -.20), 'hips': (-12, 0, 0), 'spine': (12, 0, 0), 'chest': (10, 0, 0), 'neck': (12, 0, 0), 'head': (20, -6, -6), 'footL%': (.06, .05, .46, -46, 14), 'footR%': (-.06, .05, .40, -38, -14)}
    C.append(Clip('sit', 1.6, [
        (0, zero), (.24, {'spine': (-4, 0, 0), 'chest': (-5, 0, 0), 'neck': (-10, 0, 0), 'head': (-16, 0, 4)}),
        (.44, {'hips@': (0, -.10, -.04), 'hips': (8, 0, 0), 'spine': (2, 0, 0), 'head': (-6, 0, 4), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.62, {'footL%': (.02, .05, .10, -8, 4)}),
        (.88, {'hips@': (0, -.44, -.17), 'hips': (18, 0, 0), 'spine': (10, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (4, 0, 0), 'footL%': (.03, 0, .22, 0, 8), 'footR%': (-.03, 0, .14, 0, -8)}),
        (1.16, {**sit, 'head': (4, -2, -2), 'footL%': (.05, .04, .40, -28, 12), 'footR%': (-.05, .03, .33, -22, -12)}), (1.24, {'hips@': (0, -.69, -.20)}), (1.6, sit)], base=FEET))
    return C


# ---------------------------------------------------------------- Wickhound

PAWS = {'handL%': (0, 0, 0, 0, 0), 'handR%': (0, 0, 0, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}


def quad(cycle, length, stance, lift, phases, body, width=0.0, hand=(-50, 10, 10), foot=(16, -8, 20)):
    """Four feet. hand and foot give the pitch of the lower leg: in the air, at landing, at push-off."""
    cycle = snap(cycle)
    def f(t, ch):
        for k, ph in phases.items():
            u = (t / cycle + ph) % 1
            z, y, s = foot_cycle(u, stance, length, lift * (1.15 if k[0] == 'h' else 1), .25)
            a, l, o = hand if k[0] == 'h' else foot
            if s < 0:
                p = l + (o - l) * (u / stance) ** 1.3
            else:
                p = o + (a - o) * smooth(s, 0, .45) + (l - a) * smooth(s, .5, 1)
            side = 1 if k[4] == 'L' else -1
            # turn about the ankle, not the paw, while in the air: the paw trails
            add(ch, k + '%', -side * width, y, z, p, 0)
        body((t / cycle) % 1, ch)
    return f, length / (stance * cycle)


def wickhound(rig):
    C = []
    low = {'neck': (10, 0, 0), 'head': (4, 0, 0)}
    C.append(Clip('idle', 2.6, [
        (0, {'neck': (14, -8, 0), 'head': (6, -10, -3), 'chest': (0, 0, 0), 'hips@': (0, 0, 0), 'jaw': (3, 0, 0), 'tail1': (0, -6, 0)}),
        (.5, {'chest': (1.5, 0, 0), 'neck': (18, -12, 0), 'head': (2, -14, -4), 'hips@': (0, -.008, 0)}),
        (.95, {'neck': (12, 4, 0), 'head': (-4, 6, 2), 'chest': (0, 0, 0)}),
        (1.1, {'jaw': (3, 0, 0)}), (1.3, {'jaw': (9, 0, 0), 'neck': (14, 10, 0), 'head': (4, 14, 5), 'tail1': (0, 6, 0)}),
        (1.8, {'chest': (1.5, 0, 0), 'hips@': (0, -.008, 0), 'neck': (19, 12, 0), 'head': (3, 12, 4), 'jaw': (3, 0, 0)}),
        (2.3, {'neck': (13, -2, 0), 'head': (-2, -2, 0), 'chest': (0, 0, 0)})], True, base=PAWS))

    def walk(u, ch, k=1.0, dn=0.0, nk=10):
        add(ch, 'hips@', .012 * wave(u, 1, .1), dn - .010 * wave(u, 2, .1), 0)
        add(ch, 'hips', 1.5 * k * wave(u, 2, .3), 5 * k * wave(u, 1, .2), 4 * k * wave(u, 1, .05))
        add(ch, 'spine', 0, -5 * k * wave(u, 1, .2), -3 * k * wave(u, 1, .05))
        add(ch, 'chest', -1.5 * k * wave(u, 2, .3), -4 * k * wave(u, 1, .22), 3 * k * wave(u, 1, .32))
        add(ch, 'neck', nk + 3 * wave(u, 2, .05), 4 * wave(u, 1, .2), -2 * k * wave(u, 1, .3))
        add(ch, 'head', 2 - 3 * wave(u, 2, .0), 2 * wave(u, 1, .15), 0)
        add(ch, 'tail1', 0, 9 * wave(u, 1, .45), 0)
    f, v = quad(.86, .72, .60, .085, {'footL': 0, 'handL': .78, 'footR': .5, 'handR': .28}, walk, .025)
    C.append(Clip('walk', .86, loop=True, extra=f, base=PAWS, speed=v))
    # hunting: belly to the floor, shoulder blades working, head dead level
    f, v = quad(.66, .86, .50, .10, {'footL': 0, 'handL': .78, 'footR': .5, 'handR': .28}, lambda u, ch: walk(u, ch, 1.5, -.17, 15), .035, (-58, 16, 14), (18, -14, 26))
    C.append(Clip('circle', .66, loop=True, extra=f, base=PAWS, speed=v))

    def gallop(u, ch):
        s = wave(u, 1, .02)        # +1: gathered under itself, -1: stretched out
        add(ch, 'hips@', 0, -.05 + .055 * wave(u, 1, .47) + .02 * wave(u, 2, .1), -.03 * s)
        add(ch, 'hips', 13 * wave(u, 1, .10), 0, 0)
        add(ch, 'spine', -9 * wave(u, 1, .06) + 2, 0, 0)
        add(ch, 'chest', -13 * wave(u, 1, .02), 0, 0)
        add(ch, 'neck', 14 + 10 * wave(u, 1, .92), 0, 0)
        add(ch, 'head', -2 - 7 * wave(u, 1, .88), 0, 0)
        add(ch, 'jaw', 9, 0, 0)
        add(ch, 'tail1', -26 + 14 * wave(u, 1, .75), 0, 0)
    f, v = quad(.44, .86, .30, .20, {'footL': .94, 'footR': .03, 'handL': .44, 'handR': .56}, gallop, .035, (-80, 22, 30), (46, -24, 44))
    C.append(Clip('run', .44, loop=True, extra=f, base=PAWS, speed=v))

    zero = {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (12, 0, 0), 'head': (4, 0, 0), 'jaw': (3, 0, 0), 'tail1': (0, 0, 0), 'earL': (0, 0, 0), 'earR': (0, 0, 0), **PAWS}
    C.append(Clip('hit', .3, [
        (0, zero), (.07, {'hips@': (-.05, -.06, -.05), 'hips': (0, 6, -8), 'spine': (4, 12, -4), 'chest': (4, 14, -4), 'neck': (0, 26, 0), 'head': (18, 16, 14), 'jaw': (26, 0, 0), 'tail1': (24, 0, 0)}),
        (.17, {'hips@': (-.02, -.05, -.02), 'neck': (18, 4, 0), 'head': (8, 0, 0), 'chest': (2, 2, 0), 'spine': (0, 2, 0), 'jaw': (12, 0, 0)}), (.3, zero)], base=PAWS))
    C.append(Clip('alert', .6, [
        (0, zero), (.07, {'neck': (18, 0, 0), 'head': (8, 0, 0)}),
        (.17, {'neck': (-26, 0, 0), 'head': (16, 0, 0), 'chest': (-4, 0, 0), 'hips@': (0, .0, -.03), 'jaw': (0, 0, 0), 'earL': (-20, 0, 60), 'earR': (-20, 0, -60), 'tail1': (-40, 0, 0)}),
        (.40, {'neck': (-24, 0, 0), 'head': (14, 0, 8), 'chest': (-4, 0, 0), 'hips@': (0, -.01, -.03), 'tail1': (-44, 0, 0), 'earL': (-20, 0, 55), 'earR': (-20, 0, -55)}), (.6, zero)], base=PAWS))
    # down on its elbows, back end up, and gone
    C.append(Clip('attack', .8, [
        (0, zero),
        (.15, {'hips@': (0, -.10, -.14), 'hips': (13, 0, 0), 'spine': (5, 0, 0), 'chest': (5, 0, 0), 'neck': (-14, 0, 0), 'head': (-6, 0, 0), 'jaw': (6, 0, 0), 'tail1': (-30, 0, 0)}),
        (.21, {'hips@': (0, -.17, -.17), 'hips': (9, 0, 0), 'spine': (5, 0, 0), 'chest': (4, 0, 0), 'neck': (-16, 0, 0), 'head': (-4, 0, 0), 'handL%': (0, 0, 0, 0, 0), 'handR%': (0, 0, 0, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.26, {'handL%': (0, .28, .06, -46, 0), 'handR%': (0, .24, .03, -50, 0)}),
        (.31, {'hips@': (0, .10, .04), 'hips': (-24, 0, 0), 'spine': (-4, 0, 0), 'chest': (-2, 0, 0), 'neck': (2, 0, 0), 'head': (4, 0, 0), 'jaw': (18, 0, 0), 'handL%': (0, .42, .12, -70, 0), 'handR%': (0, .36, .08, -80, 0), 'footL%': (0, .05, -.18, 50, 0), 'footR%': (0, .05, -.22, 52, 0)}),
        (.40, {'hips@': (0, .30, .14), 'hips': (-8, 0, 0), 'spine': (-3, 0, 0), 'chest': (-4, 0, 0), 'neck': (0, 0, 0), 'head': (-14, 0, 0), 'jaw': (46, 0, 0), 'handL%': (0, .60, .42, -40, 0), 'handR%': (0, .56, .36, -46, 0), 'footL%': (0, .38, -.52, 88, 0), 'footR%': (0, .36, -.56, 92, 0), 'tail1': (10, 0, 0)}),
        (.45, {'hips@': (0, .28, .18), 'hips': (6, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (16, 0, 0), 'head': (10, 0, 0), 'jaw': (6, 0, 0), 'handL%': (0, .34, .48, -16, 0), 'handR%': (0, .30, .42, -20, 0), 'footL%': (0, .36, -.42, 80, 0), 'footR%': (0, .34, -.46, 84, 0)}),
        (.53, {'hips@': (0, .08, .16), 'hips': (14, 0, 0), 'spine': (6, 0, 0), 'chest': (0, 0, 0), 'neck': (14, 12, 0), 'head': (14, 14, 14), 'jaw': (0, 0, 0), 'handL%': (0, 0, .34, 12, 0), 'handR%': (0, 0, .28, 14, 0), 'footL%': (0, .20, -.10, 50, 0), 'footR%': (0, .18, -.14, 54, 0), 'tail1': (-34, 0, 0)}),
        (.60, {'hips@': (0, -.10, .13), 'hips': (6, 0, 0), 'spine': (0, 0, 0), 'chest': (2, 0, 0), 'neck': (8, -12, 0), 'head': (12, -16, -14), 'footL%': (0, 0, .14, 0, 0), 'footR%': (0, 0, .10, 0, 0), 'handL%': (0, 0, .30, 14, 0), 'handR%': (0, 0, .24, 14, 0)}),
        (.70, {'hips@': (0, -.05, .06), 'neck': (12, 0, 0), 'head': (6, 0, 0), 'handL%': (0, .04, .12, -20, 0), 'footR%': (0, .03, .04, 8, 0), 'handR%': (0, 0, .15, 12, 0), 'footL%': (0, 0, .07, 0, 0)}),
        (.80, zero)], base=PAWS, contact=.45))
    down = {'hips@': (.02, -.63, .0), 'hips': (2, 0, -80), 'spine': (4, -8, 0), 'chest': (4, -4, 2), 'neck': (14, 14, 0), 'head': (10, 12, 4), 'jaw': (16, 0, 0), 'tail1': (16, 0, 0)}
    legs_dn = {'armL': (14, 0, 6), 'foreL': (-46, 0, 0), 'handL': (52, 0, 0), 'armR': (-14, 0, 4), 'foreR': (-14, 0, 0), 'handR': (34, 0, 0),
               'legL': (-22, 0, 4), 'shinL': (16, 0, 0), 'footL': (-14, 0, 0), 'legR': (2, 0, 4), 'shinR': (10, 0, 0), 'footR': (-10, 0, 0)}
    fk = lambda w: {k + '~': (w,) for k in ('handL', 'handR', 'footL', 'footR')}
    C.append(Clip('death', 1.3, [
        (0, {**zero, **fk(1), **{k: (0, 0, 0) for k in legs_dn}}),
        (.10, {'neck': (-10, 10, 0), 'head': (-10, 10, 10), 'hips@': (-.02, -.05, -.02), 'jaw': (24, 0, 0), **fk(1), **{k: (0, 0, 0) for k in legs_dn}}),
        (.30, {**fk(0), 'armL': (34, 0, 4), 'foreL': (-74, 0, 0), 'handL': (40, 0, 0), 'armR': (24, 0, 2), 'foreR': (-60, 0, 0), 'handR': (34, 0, 0), 'legL': (-34, 0, 2), 'shinL': (40, 0, 0), 'footL': (-20, 0, 0), 'legR': (-12, 0, 2), 'shinR': (34, 0, 0), 'footR': (-16, 0, 0)}),
        (.34, {'hips@': (-.03, -.22, .02), 'hips': (6, 0, -8), 'spine': (2, 0, -4), 'chest': (10, 0, -6), 'neck': (16, 0, 0), 'head': (8, 0, 6)}),
        (.70, {**down, 'neck': (-6, 6, 0), 'head': (-4, 6, 0), **fk(0), **legs_dn}),
        (.78, {'hips@': (.02, -.61, .0), 'hips': (2, 0, -76)}),
        (.95, {**down, 'neck': (16, 17, 0), 'head': (12, 14, 4)}),
        (1.3, {**down, **legs_dn, 'tail1': (22, 0, 0)})], base=PAWS, ground=True))
    # curls up beside the others when it is over
    lie = {'hips@': (.02, -.53, -.04), 'hips': (4, -10, -10), 'spine': (0, 14, -4), 'chest': (0, 16, 4), 'neck': (30, 24, 0), 'head': (18, 22, 8), 'jaw': (0, 0, 0), 'tail1': (10, 30, 0),
           'handL%': (.02, .02, .20, 74, 10), 'handR%': (-.02, .02, .24, 74, 0), 'footL%': (.10, .03, .30, -64, 0), 'footR%': (-.06, .03, .28, -64, 0), 'footL^': (.1, .8, .6), 'footR^': (-.1, .8, .6)}
    C.append(Clip('sit', 1.6, [
        (0, {**zero, 'footL^': (.1, -.5, 1), 'footR^': (-.1, -.5, 1)}), (.3, {'neck': (-6, 0, 0), 'head': (4, 0, 0), 'hips@': (0, 0, -.02)}), (.45, {**PAWS, 'footL^': (.1, -.3, 1), 'footR^': (-.1, -.3, 1)}),
        (.8, {'hips@': (.02, -.28, -.10), 'hips': (-14, -4, -4), 'chest': (4, 6, 0), 'neck': (12, 6, 0), 'footL%': (.04, .0, .16, -30, 0), 'footR%': (-.03, .0, .14, -30, 0), 'handL%': (0, 0, .06, 12, 0), 'handR%': (0, 0, .08, 12, 0)}),
        (1.2, {**lie, 'neck': (14, 14, 0), 'head': (8, 12, 4)}), (1.6, lie)], base=PAWS, ground=True))
    return C


# ---------------------------------------------------------------- Chandler

def chandler(rig):
    C = []
    hr, wp = rig.rest[rig.i('handR')], rig.rest[rig.i('weapon')]
    hl, pt = rig.rest[rig.i('handL')], rig.rest[rig.i('pot')]
    pool = pt + V(0, -.23, 0)   # the surface in the pot
    grip = wp - hr

    def ladle(cup, d):
        """Hand and shaft so that the ladle's bowl is at `cup`, seen along `d` from the hand."""
        d = unit(np.asarray(d, float))
        return {'handR>': np.asarray(cup, float) - d * .60 - grip, 'weapon->': d}
    D0 = V(.60, -.70, .16)
    rest = {**FEET, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (2, 6, 0), 'neck': (4, 6, 0), 'head': (10, 12, -4), 'hood1': (0, 0, 0), 'handL>': hl, 'handR^': (-.8, -.5, -.6), 'handL^': (.8, -.5, -.6), **ladle(pool + (-.02, .03, .0), D0)}
    ks = [(0, {**rest})]
    for i in range(1, 7):  # stirs once round, so that it does not skin over
        a = i / 6 * 2 * pi
        ks.append((i * .22, {**ladle(pool + (-.02 * cos(a) - .045 * (1 - cos(a)) * 0 + .05 * sin(a), .03, .05 * (1 - cos(a)) - .02), D0 + V(.05 * sin(a), 0, .05 * cos(a) - .05))}))
    ks += [(1.75, {**ladle(pool + (-.03, .26, .02), D0 + (0, .10, .02)), 'head': (4, 12, -6), 'chest': (0, 6, 0), 'neck': (2, 6, 0)}),
           (2.15, {**ladle(pool + (-.02, .27, .02), D0 + (0, .10, .02)), 'head': (5, 12, -8)}),
           (2.6, {**ladle(pool + (.0, .12, .02), D0 + (0, .04, .02)), 'head': (12, 12, -4), 'chest': (3, 6, 0)}),
           (3.0, {**rest})]
    C.append(Clip('idle', 3.0, ks, True, base=rest))

    def carry(y=0.0, z=0.0, x=0.0):
        return hl + V(x, y, z)

    def body(u, ch):
        # his feet hurry and nothing above the belt does
        add(ch, 'hips@', -.014 * wave(u, 1, .02), -.030 - .006 * wave(u, 2, .1), 0)
        add(ch, 'hips', 3, 5 * wave(u, 1, .25), 1.5 * wave(u, 1, .02))
        add(ch, 'spine', 1, -4 * wave(u, 1, .25), -1 * wave(u, 1, .02))
        ch['chest'] = V(3, 5 - 1 * wave(u, 1, .25), 0)
        ch['head'] = V(12, 13, -5)
        ch['handL>'] = carry(.02, .02, 0) + V(0, .006 * wave(u, 2, .2), 0)
        ch.update({k: np.asarray(v, float) for k, v in ladle(pool + (-.01, .05 + .006 * wave(u, 2, .2), .02), D0).items()})
    f, v = stride(.92, .70, .58, .075, {'footL': 0, 'footR': .5}, (20, -12), 20, .02, body)
    C.append(Clip('walk', .92, loop=True, extra=f, base=rest, speed=v))

    def rbody(u, ch):
        add(ch, 'hips@', -.02 * wave(u, 1, .02), -.05 - .035 * wave(u, 2, .08), .04)
        add(ch, 'hips', 16 + 2 * wave(u, 2, .2), 8 * wave(u, 1, .25), 3 * wave(u, 1, .02))
        add(ch, 'spine', 5, -6 * wave(u, 1, .25), 0)
        ch['chest'] = V(4, 0, 0); ch['neck'] = V(-6, 0, 0)
        ch['head'] = V(-8 + 3 * wave(u, 2, 0), 6, 0)
        ch['handL>'] = V(.26, 1.16 + .02 * wave(u, 2, .2), .46)
        ch['handR>'] = V(-.36, 1.08 + .05 * wave(u, 1, .2), .34 + .10 * wave(u, 1, .25)); ch['weapon->'] = V(-.25, .35, .9)
    f, v = stride(.58, .88, .47, .16, {'footL': 0, 'footR': .5}, (48, -12), 30, .02, rbody)
    C.append(Clip('run', .58, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [
        (0, rest), (.07, {'hips@': (0, -.03, -.05), 'hips': (-5, 6, 2), 'spine': (-7, 6, 2), 'chest': (-8, 14, 3), 'neck': (-10, 6, 0), 'head': (-14, 0, 12), 'handL>': hl + V(.05, .07, -.02), 'handR>': hr + V(-.12, .12, -.06), 'weapon->': (.2, .1, .9)}),
        (.18, {'hips@': (0, -.03, -.02), 'chest': (6, 6, 0), 'head': (16, 10, -2), 'neck': (6, 6, 0), 'handL>': hl + V(.01, .01, 0)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [
        (0, rest), (.10, {**ladle(pool + (-.02, .0, 0), D0), 'head': (13, 12, -4)}),
        (.24, {'neck': (-6, 0, 0), 'head': (-12, -4, 7), 'chest': (-3, -4, 0), 'spine': (-3, 0, 0), 'hips@': (0, .01, -.02), **ladle(pool + (-.06, .13, .08), (.55, -.55, .35)), 'handL>': hl + V(.03, .05, -.05)}),
        (.42, {'neck': (-5, 0, 0), 'head': (-10, -4, 10), 'chest': (-2, -4, 0), 'handL>': hl + V(.03, .045, -.05), **ladle(pool + (-.06, .125, .08), (.55, -.55, .35))}), (.6, rest)], base=rest))
    # dips, swings it back low without losing a drop, and lets it go over the top
    C.append(Clip('attack', 1.1, [
        (0, rest),
        (.13, {**ladle(pool + (.0, -.03, .02), D0 + (0, -.1, 0)), 'hips@': (.02, -.04, .0), 'chest': (8, 10, 3), 'head': (16, 14, 0)}),
        (.26, {'handR>': (-.34, 1.24, .22), 'weapon->': (.05, .10, 1.), 'chest': (-2, -10, 0), 'spine': (-2, -8, 0), 'head': (-4, 6, 0), 'handL>': hl + V(.05, .02, -.04), 'handR^': (-1, -.5, -.3)}),
        (.33, {'handR>': (-.50, 1.30, .02), 'weapon->': (-.92, .22, .10)}),
        (.40, {'handR>': (-.55, 1.40, -.24), 'weapon->': (-.62, .30, -.72), 'handR^': (-.7, -.8, -.2), 'hips@': (-.03, -.05, -.08), 'hips': (-5, -16, -2), 'spine': (-7, -14, -3), 'chest': (-10, -26, -6), 'neck': (0, 26, 0), 'head': (-4, 34, 2), 'footL%': (0, 0, 0, 0, 0)}),
        (.47, {'handR>': (-.55, 1.47, -.27), 'weapon->': (-.45, .55, -.75), 'hips@': (-.035, -.05, -.09), 'hips': (-5, -18, -2), 'chest': (-11, -28, -6), 'head': (-4, 36, 2), 'footL%': (0, .03, .06, 0, 0)}),
        (.54, {'handR>': (-.42, 1.86, .10), 'weapon->': (-.15, 1.0, -.12), 'handR^': (-1, -.3, .1)}),
        (.60, {'handR>': (-.24, 1.72, .50), 'weapon->': (.05, .62, .80), 'handR^': (-1, -.4, 0), 'hips@': (.02, -.03, .08), 'hips': (8, 12, 2), 'spine': (7, 10, 2), 'chest': (10, 18, 3), 'neck': (-6, -14, 0), 'head': (-10, -16, 0), 'footL%': (0, 0, .20, 0, 0), 'handL>': (.36, 1.08, .16)}),
        (.71, {'handR>': (.02, 1.18, .62), 'weapon->': (.35, -.55, .85), 'handR^': (-1, -.2, -.3), 'hips@': (.03, -.06, .10), 'hips': (12, 18, 3), 'spine': (9, 14, 2), 'chest': (14, 24, 4), 'neck': (-6, -14, 0), 'head': (-6, -18, 0), 'handL>': (.40, 1.06, .16)}),
        (.84, {'handR>': (.0, 1.12, .52), 'weapon->': (.42, -.60, .72), 'footL%': (0, 0, .20, 0, 0), 'hips@': (.02, -.05, .08), 'handL>': hl + V(.03, .0, .02), 'head': (4, 4, 0)}),
        (.97, {'footL%': (0, .04, .08, 6, 0)}), (1.1, rest)], base=rest, contact=.6))
    # the flat of the ladle: get away from the pot
    C.append(Clip('attack2', .8, [
        (0, rest),
        (.22, {'handR>': (-.60, 1.30, .08), 'weapon->': (-.88, .12, -.42), 'handR^': (-.6, -.9, -.2), 'hips@': (-.04, -.05, -.03), 'hips': (0, -18, 0), 'spine': (0, -16, 0), 'chest': (0, -26, -3), 'neck': (0, 24, 0), 'head': (2, 30, 0), 'handL>': (.36, 1.10, .06)}),
        (.30, {'handR>': (-.62, 1.32, .02), 'weapon->': (-.82, .14, -.52), 'hips': (0, -20, 0), 'chest': (0, -29, -3), 'handL>': (.36, 1.12, .02), 'footL%': (0, 0, 0, 0, 0)}),
        (.355, {'handR>': (-.55, 1.26, .42), 'weapon->': (-.75, .02, .66), 'footL%': (0, .03, .08, 0, 0)}),
        (.40, {'handR>': (-.18, 1.18, .62), 'weapon->': (.05, -.10, 1.), 'handR^': (-1, -.6, 0), 'hips@': (.03, -.05, .08), 'hips': (6, 14, 0), 'spine': (4, 14, 0), 'chest': (6, 22, 2), 'neck': (-2, -14, 0), 'head': (-4, -20, 0), 'footL%': (0, 0, .16, 0, 0)}),
        (.48, {'handR>': (.16, 1.18, .54), 'weapon->': (.90, -.05, .42), 'hips': (7, 24, 0), 'spine': (5, 20, 0), 'chest': (7, 32, 3), 'handL>': (.42, 1.10, .0), 'neck': (0, -18, 0), 'head': (0, -26, 0)}),
        (.58, {'handR>': (.14, 1.16, .46), 'weapon->': (.88, -.20, .40), 'hips': (6, 20, 0), 'chest': (6, 26, 3), 'footL%': (0, 0, .16, 0, 0)}),
        (.69, {'footL%': (0, .04, .06, 6, 0)}), (.8, rest)], base=rest, contact=.4))
    # puts the pot down first
    down = {'hips@': (.02, -.62, -.12), 'hips': (30, 10, -4), 'spine': (20, 6, -4), 'chest': (22, 8, -4), 'neck': (14, 0, 0), 'head': (16, 8, -10), 'hood1': (10, 0, 0), 'handL>': (.34, .505, .52), 'handL^': (1, .2, -.4), 'handR>': (-.32, .10, .52), 'handR^': (-1, .5, -.2), 'weapon->': (-.42, -.02, .9),
            'footL%': (.04, .05, -.40, 76, 0), 'footR%': (-.05, .05, -.34, 72, 0)}
    C.append(Clip('death', 1.5, [
        (0, rest), (.10, {'hips@': (0, -.02, -.05), 'hips': (-5, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 3), 'neck': (-8, 0, 0), 'head': (-14, 0, 10), 'handR>': hr + V(-.10, .06, -.02), 'weapon->': (.1, -.3, .9), 'handL>': hl + V(.03, .03, 0)}),
        (.26, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.12, -.03), 'handR>': (-.36, .86, .30), 'weapon->': (-.25, -.5, .85)}),
        (.60, {'hips@': (0, -.48, .02), 'hips': (10, 8, 0), 'spine': (10, 6, 0), 'chest': (10, 10, 4), 'neck': (6, 8, 0), 'head': (12, 16, 0), 'handL>': (.33, .53, .48), 'handL^': (1, .2, -.4), 'handR>': (-.34, .30, .42), 'handR^': (-1, .5, -.2), 'weapon->': (-.42, -.10, .9), 'footL%': (.03, .05, -.36, 72, 0), 'footR%': (-.04, .05, -.30, 68, 0)}),
        (.82, {'hips@': (0, -.49, .02), 'hips': (12, 8, 0), 'chest': (12, 10, 4), 'handL>': (.34, .505, .50), 'head': (18, 20, 0)}),
        (1.24, {**down, 'head': (10, 8, -6)}), (1.32, {'chest': (20, 8, -4)}), (1.5, down)], base=rest))
    C.append(Clip('sit', 1.6, [
        (0, rest), (.22, {'neck': (-6, 0, 0), 'head': (-10, 0, 6)}),
        (.36, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.02)}),
        (.85, {'hips@': (0, -.48, .0), 'hips': (10, 6, 0), 'spine': (8, 4, 0), 'chest': (8, 8, 2), 'neck': (6, 8, 0), 'head': (12, 14, 0), 'handL>': (.33, .52, .46), 'handL^': (1, .2, -.4), 'handR>': (-.22, .72, .30), 'weapon->': (.1, -.55, .8), 'footL%': (.03, .05, -.36, 72, 0), 'footR%': (-.04, .05, -.32, 72, 0)}),
        (1.6, {'hips@': (0, -.60, -.10), 'hips': (6, 4, 0), 'spine': (8, 4, 0), 'chest': (8, 6, 0), 'neck': (12, 4, 0), 'head': (22, 6, -4), 'handL>': (.33, .505, .42), 'handR>': (-.14, .56, .30), 'weapon->': (-.12, -.42, .9), 'footL%': (.04, .05, -.40, 78, 0), 'footR%': (-.04, .05, -.38, 78, 0)})], base=rest))
    return C


# ---------------------------------------------------------------- Tollman

def tollman(rig):
    C = []
    hr, wp, hl = (rig.rest[rig.i(n)] for n in ('handR', 'weapon', 'handL'))
    grip = wp - hr
    BALL = 1.08

    def drag(h, back=(-.16, 0, -1.), r=.20):
        """The clapper trailing from the hand at h, its ball on the floor."""
        y = (h[1] + grip[1] - r) / BALL
        y = min(max(y, -.98), .98)
        b = unit(np.asarray(back, float)) * math.sqrt(1 - y * y)
        return V(b[0], -y, b[2])

    def both(h, d, gap=-.30, l=None):
        """Right hand at h, shaft along d, left hand further up the shaft."""
        h, d = np.asarray(h, float), unit(np.asarray(d, float))
        return {'handR>': h, 'weapon->': d, 'handL>': (h + grip + d * gap + (.10, .06, -.02)) if l is None else l}
    pr, pl = V(-.6, 0, -1), V(.6, 0, -1)
    rest = {**FEET, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'handR>': hr, 'weapon->': drag(hr), 'handL>': hl, 'handR^': pr, 'handL^': pl}
    # one hand still goes up for the rope, and still pulls it
    C.append(Clip('idle', 3.0, [
        (0, {**rest, 'hips@': (.0, 0, 0), 'hips': (0, 0, 0)}),
        (.55, {'handL>': (.60, 1.30, .50), 'handL^': (1, -.4, -.4), 'chest': (-1, 4, 2), 'head': (-6, 8, 0)}),
        (1.15, {'handL>': (.44, 1.98, .66), 'handL^': (1, -.6, 0), 'hips@': (-.03, .012, -.01), 'hips': (-1, 3, -1.5), 'spine': (-1, 2, -1), 'chest': (-3, 7, 3), 'head': (-14, 10, 4)}),
        (1.35, {'handL>': (.44, 2.0, .66), 'chest': (-3, 7, 3)}),
        (1.75, {'handL>': (.50, 1.16, .56), 'hips@': (.03, -.035, .02), 'hips': (2, -2, 1.5), 'spine': (3, -2, 1), 'chest': (5, -3, -2), 'head': (10, 0, -2)}),
        (2.3, {'handL>': (.62, 1.05, .34), 'handL^': (.8, -.2, -.8), 'chest': (1, -1, 0), 'hips@': (.02, -.012, .01), 'head': (4, 0, 0)}),
        (3.0, rest)], True, base=rest))

    def body(u, ch, k=1.0, lean=4):
        add(ch, 'hips@', -.075 * k * wave(u, 1, .02), -.035 - .035 * k * wave(u, 2, .10), 0)
        add(ch, 'hips', lean, 7 * k * wave(u, 1, .25), 4 * k * wave(u, 1, .02))
        add(ch, 'spine', lean * .5, -5 * k * wave(u, 1, .25), 0)
        # the bell swings late, like a bell
        add(ch, 'chest', lean * .5 + 2 * k * wave(u, 2, -.02), -4 * k * wave(u, 1, .20), 4.5 * k * wave(u, 1, -.10))
        add(ch, 'head', 2 * wave(u, 2, .1), 0, -4 * wave(u, 1, -.1))
        h = hr + V(-.075 * k * wave(u, 1, .02) * .6 - .03, .02 * wave(u, 2, .1), -.06 + .07 * k * wave(u, 1, .25))
        ch['handR>'] = h; ch['weapon->'] = drag(h, (-.16 + .05 * wave(u, 1, .1), 0, -1))
        ch['handL>'] = hl + V(-.05 * wave(u, 1, .02), .02 * wave(u, 2, .1), -.16 * k * wave(u, 1, .22))
    f, v = stride(1.36, .98, .62, .11, {'footL': 0, 'footR': .5}, (20, -12), 20, .05, body)
    C.append(Clip('walk', 1.36, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(1.02, 1.02, .57, .15, {'footL': 0, 'footR': .5}, (26, -12), 24, .05, lambda u, ch: body(u, ch, 1.15, 9))
    C.append(Clip('run', 1.02, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [
        (0, rest), (.07, {'hips@': (0, -.02, -.04), 'spine': (-3, 3, 0), 'chest': (-5, 5, 5), 'head': (-12, 0, 8)}), (.17, {'chest': (3, -1, -3), 'spine': (1, 0, 0), 'head': (8, 0, -4), 'hips@': (0, -.02, -.01)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [
        (0, rest), (.09, {'hips@': (0, -.04, .01), 'chest': (4, 0, 0), 'head': (8, 0, 0)}),
        (.24, {'hips@': (0, .02, -.04), 'spine': (-4, 0, 0), 'chest': (-8, 0, 5), 'head': (-16, 0, -6), 'handR>': hr + V(-.05, .20, .08), 'weapon->': drag(hr + V(-.05, .20, .08)), 'handL>': hl + V(.08, .16, .10)}),
        (.42, {'hips@': (0, .015, -.035), 'spine': (-4, 0, 0), 'chest': (-7, 0, -4), 'head': (-14, 0, 4), 'handR>': hr + V(-.05, .18, .08), 'weapon->': drag(hr + V(-.05, .18, .08)), 'handL>': hl + V(.08, .14, .10)}), (.6, rest)], base=rest))

    # the slam: both hands go up as far as they will reach, as for the first pull of the day; then his whole weight
    HIT = both((-.13, 1.02, .98), (0, -.76, .65))
    ZIT = (-.13, 1.02, .98)
    C.append(Clip('attack', 1.5, [
        (0, rest),
        (.24, {**both((-.52, 1.16, .34), (-.42, -.72, -.55), l=V(.10, 1.22, .62)), 'hips@': (-.04, -.09, -.02), 'hips': (6, -14, 0), 'spine': (4, -10, 0), 'chest': (4, -14, 0), 'head': (0, 14, 0), 'handL^': (1, -.5, -.3)}),
        (.44, {**both((-.42, 1.75, .56), (-.45, -.10, -.88), -.22), 'hips@': (-.02, -.02, -.05), 'hips': (0, -10, 0), 'handR^': (-1, -.6, 0)}),
        (.64, {**both((-.22, 2.62, .50), (-.10, .86, -.50), -.22), 'hips@': (0, .05, -.10), 'hips': (-7, 0, 0), 'spine': (-7, 0, 0), 'chest': (-9, 0, 0), 'neck': (0, 0, 0), 'head': (-12, 0, 0), 'handR^': (-1, -.4, .3), 'handL^': (1, -.4, .3), 'footL%': (0, 0, 0, 14, 0), 'footR%': (0, 0, 0, 14, 0)}),
        (.82, {**both((-.20, 2.68, .44), (-.05, .78, -.62), -.22), 'hips@': (0, .075, -.12), 'hips': (-8, 0, 0), 'spine': (-8, 0, 0), 'chest': (-11, 0, 0), 'head': (-14, 0, 0), 'footL%': (0, 0, 0, 20, 0), 'footR%': (0, 0, 0, 20, 0)}),
        (.89, {**both((-.18, 2.36, .92), (0, .62, .78), -.22)}),
        (.95, {**HIT, 'hips@': (0, -.24, .10), 'hips': (20, 0, 0), 'spine': (14, 0, 0), 'chest': (18, 0, 0), 'head': (-8, 0, 0), 'handR^': (-1, .2, -.2), 'handL^': (1, .2, -.2), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (1.02, {**both((-.13, .98, .97), (0, -.74, .67)), 'hips@': (0, -.28, .11), 'hips': (22, 0, 0), 'spine': (16, 0, 0), 'chest': (21, 0, 0), 'head': (2, 0, 0)}),
        (1.16, {**both((-.13, 1.03, .96), (0, -.77, .64)), 'hips@': (0, -.24, .09), 'hips': (19, 0, 0), 'spine': (14, 0, 0), 'chest': (17, 0, 0), 'head': (4, 0, 0), 'handR^': (-1, .2, -.4), 'handL^': (1, .2, -.4)}),
        (1.33, {**both((-.52, 1.08, .52), (-.30, -.78, .30), l=V(.50, 1.10, .60)), 'hips@': (-.02, -.10, .02), 'hips': (8, -6, 0), 'spine': (6, -4, 0), 'chest': (6, -6, 3)}),
        (1.5, rest)], base=rest, contact=.95))
    # the sweep: the same pull, sideways
    C.append(Clip('attack2', 1.3, [
        (0, rest),
        (.20, {'handR>': (-.86, 1.16, .02), 'weapon->': drag(V(-.86, 1.16, .02), (-.5, 0, -1)), 'hips@': (.03, -.07, 0), 'hips': (4, -14, 0), 'handL>': (.62, 1.30, .40)}),
        (.44, {'handR>': (-.96, 1.50, -.24), 'weapon->': (-.62, .02, -.78), 'handR^': (-.4, -.9, -.4), 'hips@': (-.07, -.10, -.05), 'hips': (2, -26, -3), 'spine': (0, -20, -2), 'chest': (-2, -28, -6), 'head': (-4, 30, 0), 'handL>': (.34, 1.42, .70), 'handL^': (1, -.6, -.1)}),
        (.54, {'handR>': (-.96, 1.53, -.30), 'weapon->': (-.55, .05, -.83), 'hips@': (-.08, -.10, -.06), 'hips': (2, -28, -3), 'chest': (-2, -31, -6), 'footL%': (0, 0, 0, 0, 0)}),
        (.62, {'handR>': (-.88, 1.36, .44), 'weapon->': (-.95, -.18, .25), 'footL%': (0, .06, .16, 0, 0)}),
        (.70, {'handR>': (-.30, 1.16, .92), 'weapon->': (.02, -.36, .93), 'handR^': (-1, -.4, -.2), 'hips@': (.04, -.15, .10), 'hips': (10, 16, 2), 'spine': (8, 16, 2), 'chest': (9, 24, 0), 'head': (-4, -14, 0), 'handL>': (.86, 1.40, .10), 'handL^': (.8, -.5, -.6), 'footL%': (0, 0, .26, 0, 8)}),
        (.82, {'handR>': (.30, 1.30, .84), 'weapon->': (.94, -.14, .30), 'hips@': (.08, -.15, .10), 'hips': (9, 30, 3), 'spine': (7, 24, 3), 'chest': (7, 36, 6), 'handL>': (.92, 1.44, -.14), 'footR%': (0, 0, 0, 16, 10)}),
        (.94, {'handR>': (.26, 1.34, .78), 'weapon->': (.93, -.05, .10), 'hips': (8, 28, 3), 'chest': (6, 33, 4), 'footL%': (0, 0, .26, 0, 8)}),
        (1.12, {'handR>': (-.36, 1.12, .66), 'weapon->': (.05, -.84, .52), 'hips': (5, 6, 0), 'spine': (4, 4, 0), 'chest': (4, 4, -3), 'footL%': (0, .06, .12, 6, 4), 'handL>': (.80, 1.22, .14)}),
        (1.2, {'weapon->': (-.40, -.80, -.30)}),
        (1.3, rest)], base=rest, contact=.7))

    # the ball stays in the floor; everything else pulls
    BP = V(-.13, .17, 1.70)
    fixed = {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}

    def pull(ang, side=0.0):
        d = -unit(V(side, sin(math.radians(ang)), -cos(math.radians(ang))))
        return both(BP - d * BALL - grip, d)
    C.append(Clip('stuck', 1.0, [
        (0, {**pull(50), 'hips@': (0, -.22, .08), 'hips': (18, 0, 0), 'spine': (13, 0, 0), 'chest': (15, 0, 0), 'head': (2, 0, 0)}),
        (.16, {**pull(47), 'hips@': (0, -.27, .10), 'hips': (21, 0, 0), 'spine': (15, 0, 0), 'chest': (18, 0, 0), 'head': (6, 0, 0)}),
        (.36, {**pull(57, .05), 'hips@': (.02, -.20, -.12), 'hips': (10, 2, 0), 'spine': (4, 2, 0), 'chest': (0, 4, 3), 'head': (-10, 0, 4)}),
        (.46, {**pull(56, .05), 'hips@': (.02, -.205, -.11), 'chest': (1, 4, 1)}),
        (.58, {**pull(50), 'hips@': (0, -.24, .04), 'hips': (16, 0, 0), 'spine': (11, 0, 0), 'chest': (13, 0, 0), 'head': (4, 0, 0)}),
        (.78, {**pull(56, -.07), 'hips@': (-.03, -.20, -.10), 'hips': (11, -3, 0), 'spine': (5, -2, 0), 'chest': (2, -5, -4), 'head': (-8, 0, -4)})], True, base={**rest, **fixed, 'handR^': (-1, .2, -.4), 'handL^': (1, .2, -.4)}))
    # his knees go and the bell comes down over him, and rings on its rim until it is still
    floor = {'hips@': (0, -.76, -.02), 'hips': (6, 0, 0), 'spine@': (0, -.10, 0), 'chest@': (0, -.455, .0), 'spine': (-2, 0, 0), 'neck': (0, 0, 0), 'head': (24, 0, 8), 'handR>': (-.98, .10, .40), 'handR^': (-.5, 1, -.4), 'weapon->': (-.30, -.02, .95),
             'handL>': (.94, .10, .44), 'handL^': (.5, 1, -.4), 'handL!': (-60, 0, 0), 'footL%': (-.04, .02, .02, 0, 10), 'footR%': (.04, .02, .0, 0, -10)}
    C.append(Clip('death', 1.6, [
        (0, {**rest, 'spine@': (0, 0, 0), 'chest@': (0, 0, 0), 'handL!': (0, 0, 0)}),
        (.16, {'hips@': (0, -.02, -.06), 'hips': (-4, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 4), 'head': (-18, 0, 8), 'handR>': hr + V(-.08, .12, .04), 'weapon->': drag(hr + V(-.08, .12, .04)), 'handL>': hl + V(.10, .16, .10)}),
        (.38, {'hips@': (.02, -.20, .02), 'hips': (6, 0, 2), 'spine': (4, 0, 0), 'chest': (6, 0, -4), 'head': (4, 0, 0), 'spine@': (0, 0, 0), 'chest@': (0, 0, 0), 'handR>': (-.90, .86, .30), 'weapon->': drag(V(-.90, .86, .30), (-.5, 0, -.5))}),
        (.70, {**floor, 'chest': (8, 0, 7), 'weapon->': (-.62, -.10, .60)}),
        (.82, {'chest': (-5, 0, -5), 'chest@': (0, -.425, 0), 'weapon->': (-.40, .02, .88)}),
        (.95, {'chest': (4, 0, -3), 'chest@': (0, -.45, 0), 'weapon->': (-.30, -.02, .95)}),
        (1.08, {'chest': (-1, 0, 3.5)}), (1.20, {'chest': (-1.5, 0, 0)}), (1.32, {'chest': (0, 0, -1.2)}), (1.45, {'chest': (.6, 0, .2)}),
        (1.6, {**floor, 'chest': (0, 0, 0)})], base=rest))
    # the same thing, meant: lays the clapper down, folds his legs and lets the bell cover him
    still = {**floor, 'head': (20, 0, 5), 'weapon->': (-.55, -.02, .84), 'chest': (0, 0, 0)}
    C.append(Clip('sit', 1.6, [
        (0, {**rest, 'spine@': (0, 0, 0), 'chest@': (0, 0, 0), 'handL!': (0, 0, 0)}),
        (.25, {'head': (-10, 0, 4), 'chest': (-3, 0, 1)}),
        (.40, {'hips@': (.02, -.12, .0), 'spine@': (0, 0, 0), 'chest@': (0, 0, 0), 'chest': (3, 0, -1), 'handR>': (-.86, .90, .26), 'weapon->': drag(V(-.86, .90, .26), (-.6, 0, -.6))}),
        (.80, {'handR>': (-.95, .42, .40), 'weapon->': drag(V(-.95, .42, .40), (-1, 0, .1)), 'hips@': (.0, -.46, .02), 'chest@': (0, -.20, 0), 'spine@': (0, -.04, 0), 'chest': (4, 0, 2)}),
        (1.28, {**still, 'chest': (1.5, 0, -1.5), 'head': (8, 0, 2)}), (1.42, {'chest': (-.6, 0, .6)}), (1.6, still)], base=rest))
    return C
