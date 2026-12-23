"""How the Ferry School's people move (signs and channels: enemy_anim, weir_rig, school_rig). They have stood in line all their lives.
The Slates are never seen to do it; the Monitor does everything as if somebody were watching; Miss Allbright does it once more, slowly.
"""
import math
import numpy as np
from PIL import Image
import enemy_sheets
from enemy_geo import V, unit, rot, smooth
from enemy_anim import Clip, FPS
from enemy_clips import add, stride, wave, quad
from enemy_preview import Scene
from weir_clips import STILL
from school_people import SLATE_C, WRIST_L, WRIST_R

sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
FLAT = {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}


# ---------------------------------------------------------------- a Slate

def slate(rig):
    """The thing in their hands leads: `s` puts it somewhere, at a tilt, and the hands go with it."""
    def s(at=(0, 0, 0), tilt=(0, 0, 0), right=True):
        c = SLATE_C + V(*at); R = rot(*tilt); q = {'handL>': c + R @ (WRIST_L - SLATE_C), 'handL!': tilt}
        return {**q, 'handR>': c + R @ (WRIST_R - SLATE_C), 'handR!': tilt} if right else q
    PR, PL = (-1, -.5, -.3), (1, -.5, -.3)
    rest = {**STILL, 'handR^': PR, 'handL^': PL, 'slate': (0, 0, 0), **s()}
    hand = lambda p, a=(0, 0, 0), pole=PR: {'handR>': p, 'handR!': a, 'handR^': pole}
    # four to be found in: a step nearer to a hand each time
    caught = {**rest, 'hips@': (.02, -.02, .05), 'hips': (6, 10, -3), 'spine': (2, 4, 0), 'chest': (2, 6, 2), 'neck': (0, -6, 0), 'head': (4, -12, 10), 'footL%': (0, 0, .15, 0, 0), 'footR%': (0, .012, -.12, 26, 0), **s((.02, .01, .06), (4, 6, 9))}
    peeping = {**rest, 'hips@': (-.02, -.05, .06), 'hips': (12, -8, 2), 'spine': (4, -4, 0), 'chest': (2, -6, 0), 'neck': (-10, 6, 0), 'head': (-16, 8, -10), 'footR%': (0, 0, .17, 0, 0), 'footL%': (0, .01, -.12, 24, 0), **s((.05, -.155, .06), (14, -6, -6), False), **hand((-.27, .96, .50), (-50, 0, 10))}
    nearly = {**rest, 'hips@': (0, .02, .13), 'hips': (17, 6, 0), 'spine': (6, 4, 0), 'chest': (4, 8, 0), 'neck': (-10, -6, 0), 'head': (-14, -10, 6), 'footL%': (0, 0, .20, 0, 0), 'footR%': (0, .02, -.16, 38, 0), **s((.10, .0, .17), (-4, 14, -8), False), **hand((-.13, 1.13, .72), (60, 0, 0), (-1, -.3, 0))}
    C = []
    for n, p, L in (('idle', rest, 3.0), ('speak', caught, .5), ('circle', peeping, .5), ('snuffout', nearly, .5)): C.append(Clip(n, L, [(0, p)], True, base=p))

    def scuttle(k, lean):
        def body(u, ch):
            add(ch, 'hips@', -.018 * k * wave(u, 1, .02), -.018 * k - .012 * k * wave(u, 2, .10), .015 * k); add(ch, 'hips', lean, 5 * k * wave(u, 1, .25), 4 * k * wave(u, 1, .02)); add(ch, 'chest', 2 * wave(u, 2, .1), -4 * k * wave(u, 1, .25), -3 * k * wave(u, 1, .0)); add(ch, 'neck', -lean * .6, 0, 0); add(ch, 'head', 2 * wave(u, 2, .1), 0, -3 * k * wave(u, 1, .05))
            ch.update(s((-.012 * k * wave(u, 1, .02), .010 * k * wave(u, 2, .2) - .01 * k, .015 + .015 * k), (2 * k * wave(u, 2, .15), 2 * wave(u, 1, .2), 3 * k * wave(u, 1, .05))))
        return body
    f, v = stride(.60, .42, .58, .045, {'footL': 0, 'footR': .5}, (16, -8), 14, .02, scuttle(1, 3)); C.append(Clip('walk', .60, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.3333, .54, .47, .09, {'footL': 0, 'footR': .5}, (26, -8), 22, .02, scuttle(1.7, 11)); C.append(Clip('run', .3333, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.04, -.07), 'hips': (-8, 8, 4), 'spine': (-6, 6, 0), 'chest': (-10, 10, 4), 'neck': (-10, 0, 0), 'head': (-16, -10, 10), **s((.05, -.09, -.02), (16, 14, -20))}), (.17, {'hips@': (0, -.03, -.02), 'chest': (3, 2, 0), 'spine': (1, 0, 0), 'head': (10, 2, -4), 'neck': (2, 0, 0), **s((.0, .02, .01), (-6, 0, 4))}), (.3, rest)], base=rest))
    # over the edge of it, first one eye and then the other, and back
    C.append(Clip('alert', .6, [(0, rest), (.10, {'head': (8, 0, 0), 'hips@': (0, -.03, 0)}), (.22, {'hips@': (0, .02, .02), 'neck': (-8, 0, 0), 'head': (-14, 14, 10), **s((0, -.12, .04), (12, 0, 5))}), (.36, {'neck': (-8, 0, 0), 'head': (-14, -14, -10), **s((0, -.12, .04), (12, 0, -5))}), (.46, {**s((0, .025, -.01), (-4, 0, 0)), 'head': (6, 0, 0), 'neck': (0, 0, 0)}), (.6, rest)], base=rest))
    # tag
    C.append(Clip('attack', .8, [(0, rest),
        (.16, {'hips@': (-.02, -.04, -.05), 'hips': (2, -14, 0), 'chest': (0, -14, 0), 'neck': (0, 10, 0), 'head': (4, 14, 0), **s((.05, .0, -.01), (0, -10, -6), False), **hand((-.30, .98, .10), (20, -20, 0))}), (.24, {'hips@': (-.02, -.05, -.06), 'handR>': (-.30, 1.0, .08), 'footR%': (0, .02, .02, 0, 0)}),
        (.35, {'hips@': (.02, .0, .20), 'hips': (18, 18, 0), 'spine': (6, 10, 0), 'chest': (4, 16, 0), 'neck': (-12, -14, 0), 'head': (-16, -18, 0), **s((.14, .0, .24), (0, 22, -10), False), **hand((-.06, 1.12, .84), (72, 0, 0), (-1, -.2, 0)), 'footR%': (0, 0, .30, 0, 0), 'footL%': (0, .02, -.04, 26, 0)}),
        (.42, {'handR>': (-.05, 1.09, .84), 'handR!': (82, 0, 0), 'hips@': (.02, -.01, .20)}), (.58, {'hips@': (0, -.03, .06), 'hips': (4, 2, 0), 'spine': (0, 0, 0), 'chest': (0, 2, 0), 'neck': (0, 0, 0), 'head': (4, 0, 0), **s((.02, .02, .05), (-4, 4, 0), False), **hand((-.20, .88, .44), (20, 0, 0)), 'footR%': (0, .04, .08, 6, 0), 'footL%': (0, 0, 0, 0, 0)}), (.8, rest)], base=rest, contact=.35))
    # on a bench 0.42 high, as he has sat for a great many Novembers
    seat = {'hips@': (0, -.135, -.12), 'hips': (-6, 0, 0), 'spine': (6, 0, 0), 'chest': (8, 0, 0), 'neck': (4, 0, 0), 'head': (12, 0, 0), 'footL%': (0, 0, .17, 0, 4), 'footR%': (0, 0, .14, 0, -4), **s((0, -.33, -.02), (-14, 0, 0))}
    C.append(Clip('sit', 1.2, [(0, rest), (.20, {'hips': (12, 0, 0), 'hips@': (0, -.04, -.04), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.34, {'footL%': (0, .03, .08, 0, 2), 'footR%': (0, 0, .0, 0, 0)}), (.62, {**seat, 'hips': (10, 0, 0), 'head': (4, 0, 0), 'hips@': (0, -.12, -.10), 'footR%': (0, .02, .08, 0, -2), **s((0, -.22, .02), (-6, 0, 0))}), (.78, {**seat, 'hips@': (0, -.15, -.12), 'head': (16, 0, 0)}), (1.2, seat)], base=rest))
    C.append(Clip('rise', .8, [(0, seat), (.20, {'hips@': (0, -.15, -.09), 'hips': (18, 0, 0), 'head': (-8, 0, 0), 'neck': (-6, 0, 0), **s((0, -.22, .06), (-6, 0, 0)), 'footL%': (0, .01, .10, 0, 3), 'footR%': (0, 0, .08, 0, -3)}), (.46, {'hips@': (0, .015, .02), 'hips': (-2, 0, 0), 'spine': (-4, 0, 0), 'chest': (-4, 0, 0), 'neck': (0, 0, 0), 'head': (-4, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), **s((0, .03, .01), (-4, 0, 0))}), (.58, {'hips@': (0, -.015, 0)}), (.8, rest)], base=rest))
    down = {'hips@': (0, -.44, -.02), 'hips': (18, 6, 4), 'spine': (12, 0, 2), 'chest': (16, 4, 4), 'neck': (12, 0, 0), 'head': (20, 14, 14), 'footL%': (.03, .05, -.20, 74, 0), 'footR%': (-.03, .05, -.16, 70, 0), 'handL>': (.30, .16, .44), 'handL!': (60, 10, -6), **hand((-.26, .10, .42), (70, 0, 0), (-1, .5, -.2)), 'slate': (0, 0, 0)}
    C.append(Clip('death', 1.4, [(0, rest), (.10, {'hips@': (0, -.02, -.06), 'hips': (-8, 6, 2), 'spine': (-10, 0, 0), 'chest': (-10, 6, 4), 'neck': (-10, 0, 0), 'head': (-18, -8, 10), **s((.04, .05, -.02), (-14, 8, -14))}), (.24, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.08, -.02)}),
        (.55, {**down, 'hips@': (0, -.36, .0), 'hips': (0, 4, 0), 'spine': (0, 0, 0), 'chest': (2, 0, 0), 'neck': (0, 0, 0), 'head': (4, 0, 4), **s((.02, -.40, .04), (10, 4, -4)), 'handR^': (-1, .2, -.2)}), (.68, {'hips@': (0, -.35, .0)}), (1.02, {**down, 'chest': (19, 4, 4)}), (1.4, down)], base=rest))
    return C


# ---------------------------------------------------------------- the Monitor

def monitor(rig):
    PR, PL = (-1, -.4, -.6), (1, -.3, -.6)
    bell = lambda r, d=(0, -1, 0), b=(0, 0, 1), **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, 'holdL': 0, 'slide': 0, **k}
    HL = rig.rest[rig.i('handL')]; AT = V(-.10, 1.385, .385)
    quiet = {**bell(AT), 'handL>': HL, 'handL!': (0, 0, 0), 'handL^': PL}       # hand under it. It has not rung by itself yet
    rest = {**STILL, 'chest': (-3, 0, 0), 'neck': (-2, 0, 0), 'head': (-3, 0, 0), 'handR^': PR, 'free': 0, 'lie': AT, 'hat': (0, 0, 0), **quiet}
    side = lambda p, a=(0, 0, 0), pole=PL: {'handL>': p, 'handL!': a, 'handL^': pole}
    C = []
    C.append(Clip('idle', 3.4, [(0, rest), (.5, {'head': (-6, 26, 0), 'neck': (-2, 10, 0)}), (.95, {'head': (-6, 28, 0), 'neck': (-2, 10, 0)}),
        (1.5, {'head': (-4, -22, 0), 'neck': (-2, -8, 0)}), (1.95, {'head': (-4, -24, 0), 'neck': (-2, -8, 0), 'hips@': (0, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (2.35, {'hips@': (0, .045, .02), 'chest': (-7, 0, 0), 'head': (-8, 0, 0), 'neck': (-4, 0, 0), 'footL%': (0, 0, 0, 20, 0), 'footR%': (0, 0, 0, 20, 0), **bell(AT + V(0, .05, .02)), 'handL>': HL + V(0, .05, .02)}), (2.62, {'hips@': (0, .047, .02), 'footL%': (0, 0, 0, 21, 0), 'footR%': (0, 0, 0, 21, 0)}), (2.85, {'hips@': (0, -.008, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)})], True, base=rest))

    def march(k, lean, hat=False):
        def body(u, ch):
            add(ch, 'hips@', -.030 * k * wave(u, 1, .02), -.018 * k - .022 * k * wave(u, 2, .10), 0); add(ch, 'hips', lean, 6 * k * wave(u, 1, .25), 3 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .3, -3 * k * wave(u, 1, .25), 0); add(ch, 'chest', 1.5 * wave(u, 2, .1), -5 * k * wave(u, 1, .24), -2 * k * wave(u, 1, .0)); add(ch, 'neck', -lean * .5, 0, 0); add(ch, 'head', -lean * .6 + 1.5 * wave(u, 2, .1), 2 * wave(u, 1, .2), 0)
            j = V(-.02 * k * wave(u, 1, .02), .016 * k * wave(u, 2, .2) - .015 * k, .02 * k + .035 * lean * .1); ch['gripR'] = AT + j; ch['shaft'] = unit(V(.05 * wave(u, 1, .1), -1, .06 * k * wave(u, 2, .15)))
            if hat: ch.update(side(V(.245, 2.0 + .010 * wave(u, 2, .1), .02 + lean * .012), (-35, 0, 90), (1, .1, -.3)))
            else: ch['handL>'] = HL + j
        return body
    f, v = stride(1.16, .86, .62, .10, {'footL': 0, 'footR': .5}, (12, -14), 16, .035, march(1, 1)); C.append(Clip('walk', 1.16, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.80, 1.08, .52, .18, {'footL': 0, 'footR': .5}, (26, -14), 24, .035, march(1.5, 8, True)); C.append(Clip('run', .80, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.03, -.06), 'spine': (-5, 5, 0), 'chest': (-9, 10, 4), 'neck': (-8, 0, 0), 'head': (-16, -6, 9), 'hat': (-6, 0, 6), **bell((-.24, 1.46, .36), (-.4, -1, .2)), **side(HL + V(.16, .16, .04))}), (.16, {'chest': (4, 0, -1), 'spine': (1, 0, 0), 'head': (6, 0, -3), 'neck': (2, 0, 0), 'hips@': (0, -.02, -.01), 'hat': (3, 0, -2), **bell((-.12, 1.34, .38), (.15, -1, 0))}), (.3, rest)], base=rest))
    # up goes the chin
    C.append(Clip('alert', .6, [(0, rest), (.12, {'hips@': (0, -.015, 0), 'head': (4, 0, 0)}), (.26, {'hips@': (0, .03, -.01), 'chest': (-9, 0, 0), 'spine': (-4, 0, 0), 'neck': (-6, 0, 0), 'head': (-14, 0, 0), 'footL%': (0, 0, 0, 14, 0), 'footR%': (0, 0, 0, 14, 0), **bell(AT + V(-.05, .10, .06), (-.35, -1, .1)), **side(HL + V(.10, .06, .02))}), (.34, {**bell(AT + V(-.03, .09, .06), (.35, -1, .1))}), (.46, {'hips@': (0, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.6, rest)], base=rest))
    BACK = side((.13, 1.08, -.25), (0, 180, 0), (1, .1, -.4))       # the other hand goes behind him, as one does it
    # the bell itself, slow and wide and once: from his right to his left
    C.append(Clip('attack', 1.7, [(0, rest), (.22, {**bell((-.36, 1.36, .34), (-.5, -.8, .3)), 'hips': (0, -8, 0), 'chest': (0, -8, 0), 'handL>': (.26, 1.12, .20), 'handL!': (0, 60, 0)}),
        (.55, {**bell((-.72, 1.50, -.18), (-.80, .10, -.60)), **BACK, 'hips@': (-.06, -.05, -.10), 'hips': (-2, -28, -2), 'spine': (-3, -18, -2), 'chest': (-6, -26, -4), 'neck': (0, 20, 0), 'head': (-4, 36, 0), 'handR^': (-.6, -.8, .1)}), (.70, {**bell((-.71, 1.52, -.23), (-.72, .14, -.68)), 'hips@': (-.07, -.05, -.12), 'hips': (-2, -30, -2), 'footL%': (0, .02, .04, 0, 0)}),
        (.80, {**bell((-.70, 1.40, .30), (-.86, -.08, .40)), 'footL%': (0, .06, .30, 0, 4), 'hips': (4, -10, 0), 'chest': (2, -8, 0)}),
        (.90, {**bell((-.16, 1.30, .86), (.02, -.14, 1), (0, 1, 0)), 'hips@': (.05, -.15, .26), 'hips': (9, 14, 2), 'spine': (7, 10, 0), 'chest': (6, 16, 0), 'neck': (-4, -8, 0), 'head': (-8, -14, 0), 'footL%': (0, 0, .50, 0, 8), 'footR%': (0, .015, -.06, 24, 0), 'handR^': (-1, -.5, .0)}),
        (1.01, {**bell((.34, 1.30, .72), (.84, -.06, .50), (0, 1, 0)), 'hips@': (.09, -.15, .25), 'hips': (8, 28, 3), 'spine': (6, 18, 2), 'chest': (5, 30, 3), 'neck': (0, -16, 0), 'head': (-4, -26, 0)}),
        (1.16, {**bell((.44, 1.34, .52), (.95, .05, .10), (0, 1, 0)), 'chest': (4, 34, 3)}), (1.36, {**bell((.20, 1.30, .56), (.40, -.90, .10)), 'hips@': (.05, -.09, .14), 'hips': (4, 14, 0), 'spine': (3, 8, 0), 'chest': (2, 12, 0), 'neck': (0, 0, 0), 'head': (-2, 0, 0), 'footL%': (0, 0, .50, 0, 8), 'footR%': (0, 0, 0, 0, 0), 'handL>': (.24, 1.06, .06), 'handL!': (0, 90, 0)}),
        (1.52, {'footL%': (0, .05, .18, 6, 4)}), (1.7, rest)], base=rest, contact=.90))
    HIGH = {'hips@': (0, .02, -.02), 'hips': (-1, 0, 0), 'spine': (-3, -4, 2), 'chest': (-6, -8, 4), 'neck': (0, 4, 0), 'head': (-6, 10, 0), 'handR^': (-1, -.3, .1)}
    up = lambda a, y=0.0: bell((-.44 - .08 * sin(rad(a)), 2.20 + y, .16), (-sin(rad(a)), cos(rad(a)), .25))       # mouth up: that is how one rings out of doors
    # up; it sounds at 0.9, and once more on the way down
    C.append(Clip('attack2', 1.6, [(0, rest), (.16, {**bell(AT + V(-.03, -.07, .02), (0, -1, .1)), 'hips@': (0, -.05, .02), 'chest': (2, 0, 0), 'head': (4, 0, 0)}),
        (.46, {**bell((-.42, 1.95, .30), (-.75, .60, .30)), **BACK}), (.68, {**HIGH, **up(48, .02), 'footL%': (0, 0, 0, 10, 0), 'footR%': (0, 0, 0, 10, 0)}), (.80, up(54, .03)), (.90, {**up(-30), 'hips@': (0, -.02, 0)}), (1.02, up(-38)), (1.12, up(40)), (1.20, {**up(44), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (1.36, {**bell((-.44, 1.76, .40), (-.55, -.70, .30)), 'handL>': (.26, 1.08, .10), 'handL!': (0, 90, 0), 'handR^': (-1, -.4, -.2)}), (1.6, rest)], base=rest, contact=.90))
    ring = {**rest, **HIGH, **BACK, **up(0)}

    def peal(t, ch):
        u = t / .9; a = 50 * wave(u); ch.update({k: x for k, x in up(a, .015 * wave(u, 2, .1)).items() if k in ('gripR', 'shaft')}); add(ch, 'chest', 1.5 * wave(u, 2), 2 * wave(u, 1, -.05), 3 * wave(u, 1, -.05)); add(ch, 'hips@', .012 * wave(u), -.012 + .012 * wave(u, 2, .2), 0); add(ch, 'head', 2 * wave(u, 2, .2), 0, -3 * wave(u, 1, -.05))
    C.append(Clip('summon', .9, [(0, ring)], True, peal, base=ring, contact=.225))
    # it won't. He looks up it, and gives it a knock
    look = {**rest, **bell((-.20, 1.50, .40), (.62, .52, .30), (0, 1, 0)), 'hips@': (0, -.06, -.02), 'hips': (6, 0, 0), 'spine': (8, 4, 0), 'chest': (10, 6, 0), 'neck': (8, 0, 0), 'head': (12, 4, 12), **side((.36, 1.62, .40), (0, -30, 60), (1, -.4, -.2))}
    def knock(t, ch):
        u = t; k = max(0, wave(u, 2)) ** 3; add(ch, 'handL>', -.11 * k, -.02 * k, 0); add(ch, 'gripR', -.012 * k, 0, 0); add(ch, 'head', 3 * wave(u, 1), 4 * wave(u, 1, .2), 3 * k); add(ch, 'chest', 1.5 * wave(u, 1, .1), 0, 0)
    C.append(Clip('stuck', 1.0, [(0, look)], True, knock, base=look))
    FLOOR = V(-.42, .338, .56)          # it stands on its own mouth, where nobody will fall over it
    low = {'hips@': (0, -.80, -.04), 'hips': (14, 0, 2), 'spine': (14, 0, 2), 'chest': (14, 2, 3), 'neck': (10, 0, 0), 'head': (24, 6, 8), **side((.16, .42, .40), (60, 0, 0), (1, -.1, -.3)), 'footL%': (.03, .13, -.36, 74, 0), 'footR%': (-.03, .13, -.40, 74, 0)}
    C.append(Clip('death', 1.8, [(0, rest), (.12, {'hips@': (0, -.03, -.08), 'hips': (-5, 0, 0), 'spine': (-7, 0, 0), 'chest': (-10, 0, 0), 'neck': (-6, 0, 0), 'head': (-16, 0, 8), 'hat': (-8, 0, 0), **bell((-.24, 1.40, .40), (-.3, -1, .1)), **side(HL + V(.18, .10, .04))}),
        (.34, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hat': (0, 0, 0)}), (.72, {**low, 'hips@': (0, -.72, .02), 'hips': (6, 0, 0), 'spine': (8, 0, 0), 'chest': (12, -4, 0), 'neck': (6, 0, 0), 'head': (16, -8, 0), **bell(FLOOR + V(0, .10, 0)), 'handR^': (-1, .2, -.4), 'handL>': (.28, .62, .36)}),
        (.94, {**bell(FLOOR), 'free': 0, 'lie': FLOOR}), (1.02, {'free': 1, 'gripR': FLOOR}), (1.30, {**low, 'gripR': (-.20, .52, .42), 'chest': (17, 2, 3)}), (1.8, {**low, 'gripR': (-.17, .47, .42), 'free': 1, 'lie': FLOOR})], base=rest))
    # may sit. He looks round first to see whether he may
    LAP = V(-.02, .74, .30)
    seat = {'hips@': (0, -.90, -.12), 'hips': (-12, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (4, 0, 0), 'head': (8, 0, 0), **bell(LAP, (0, -.92, .30)), **side((.17, .52, .34), (20, 40, 0), (1, .1, -.3)), 'handR^': (-1, .1, -.4), 'footL%': (.06, .10, .50, -24, 12), 'footR%': (-.06, .10, .42, -24, -14)}
    C.append(Clip('sit', 1.8, [(0, rest), (.18, {'head': (-4, 26, 0)}), (.38, {'head': (-4, -24, 0), 'neck': (-2, -4, 0)}), (.54, {'head': (4, 0, 0), 'neck': (0, 0, 0), 'hips@': (0, -.06, -.02), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.70, {'footL%': (.02, .05, .16, -8, 4)}),
        (1.06, {**seat, 'hips@': (0, -.74, -.16), 'hips': (14, 0, 0), 'spine': (10, 0, 0), 'chest': (8, 0, 0), 'footL%': (.05, .01, .44, -14, 10), 'footR%': (-.04, .03, .20, -6, -8), **bell((-.10, .96, .42), (0, -1, .1)), 'handL>': (.34, .34, .02), 'handL!': (0, 0, 0)}), (1.26, {**seat, 'hips@': (0, -.91, -.12)}), (1.42, {'head': (14, 0, 0)}), (1.8, seat)], base=rest))
    return C


# ---------------------------------------------------------------- pictures

SPACE = {'monitor': 2.4, 'slate': 1.35, 'ferry_dog': 1.5, 'allbright': 2.5}
FOG = dict(suns=[(-40, 52, (1.35, 1.45, 1.60)), (150, 40, (.55, .60, .70))], amb=(.36, .39, .44), floor=(.155, .16, .165), exposure=.42)


def turnaround(e, path):
    """The same five views as everybody's, in the light of the place: white air, and worn boards under them."""
    h, sp, ims = e.height, e.height * {'ferry_dog': 1.7, 'slate': .8}.get(e.name, .72), []
    for el in (50, 12):
        s = Scene()
        for i, y in enumerate((0, 45, 90, 180, -90)):
            P, N, f = e.pose('idle', 0); s.add(e.mesh, P, N, ((i - 2) * sp, 0), y, f, max(1, h / 1.9))
        k = (h * .78 + sp * .5) if el == 50 else h * 1.35
        s.shoot(path, (0, h * .52, 0), sp * 5, (1500, int(1500 * k / (sp * 5))), el, **FOG); ims.append(Image.open(path).copy())
    enemy_sheets.stack(ims, path)
