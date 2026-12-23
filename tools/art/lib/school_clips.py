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
from school_people import OPEN, SHELF, SLATE_C, WRIST_L, WRIST_R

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


# ---------------------------------------------------------------- Farthing

def ferry_dog(rig):
    PAWS = {k + '%': (0, 0, 0, 0, 0) for k in ('handL', 'handR', 'footL', 'footR')}
    zero = {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'jaw': (0, 0, 0), 'tail1': (0, 0, 0), 'earL': (0, 0, 0), 'earR': (0, 0, 0), **PAWS}
    C = []

    def wag(t, ch, n=6, T=2.6, k=1.0): add(ch, 'tail1', 0, 26 * k * wave(t / T, n), 0); add(ch, 'hips', 0, -3 * k * wave(t / T, n, .05), 0)
    # listens, with the one he has
    C.append(Clip('idle', 2.6, [(0, zero), (.35, {'head': (-6, 8, 14), 'neck': (-6, 4, 0), 'earL': (0, 0, 14)}), (.95, {'head': (-6, 9, 15), 'neck': (-6, 4, 0)}), (1.25, {'head': (2, -8, -4), 'neck': (4, -10, 0), 'jaw': (0, 0, 0), 'chest': (0, 0, 0)}), (1.6, {'head': (4, -12, 0), 'jaw': (14, 0, 0), 'chest': (1.5, 0, 0)}), (1.75, {'jaw': (8, 0, 0)}), (1.9, {'jaw': (14, 0, 0)}), (2.05, {'jaw': (8, 0, 0)}), (2.2, {'jaw': (13, 0, 0)}), (2.4, {'jaw': (0, 0, 0)})], True, wag, base=zero))

    def trot(u, ch, k=1.0, nk=-4):
        add(ch, 'hips@', .008 * wave(u, 1, .1), -.012 + .014 * wave(u, 2, .1), 0); add(ch, 'hips', 1.5 * wave(u, 2, .3), 4 * k * wave(u, 1, .2), 3 * k * wave(u, 1, .05)); add(ch, 'spine', 0, -4 * k * wave(u, 1, .2), -2 * k * wave(u, 1, .05)); add(ch, 'chest', -1.5 * wave(u, 2, .3), -3 * k * wave(u, 1, .22), 2 * k * wave(u, 1, .3))
        add(ch, 'neck', nk + 3 * wave(u, 2, .05), 3 * wave(u, 1, .2), 0); add(ch, 'head', 2 - 3 * wave(u, 2), 2 * wave(u, 1, .15), 0); add(ch, 'tail1', 16, 20 * wave(u, 2, .45), 0); add(ch, 'earL', 0, 0, 10 * max(0, wave(u, 2, .3)))
    f, v = quad(.5667, .44, .55, .07, {'footL': 0, 'handR': .03, 'footR': .5, 'handL': .53}, trot, .012, (-46, 10, 14), (22, -8, 22)); C.append(Clip('walk', .5667, loop=True, extra=f, base=zero, speed=v))

    def gallop(nk, k=1.0, jaw=8):
        def body(u, ch):
            g = wave(u, 1, .02)
            add(ch, 'hips@', 0, -.030 + .040 * k * wave(u, 1, .47) + .014 * wave(u, 2, .1), -.02 * g); add(ch, 'hips', 13 * k * wave(u, 1, .10), 0, 0); add(ch, 'spine', -9 * k * wave(u, 1, .06) + 2, 0, 0); add(ch, 'chest', -13 * k * wave(u, 1, .02), 0, 0)
            add(ch, 'neck', nk + 10 * k * wave(u, 1, .92), 0, 0); add(ch, 'head', -2 - nk * .5 - 7 * k * wave(u, 1, .88), 0, 0); add(ch, 'jaw', jaw, 0, 0); add(ch, 'tail1', 10 + 14 * wave(u, 1, .75), 0, 0); add(ch, 'earL', 0, 0, 30 + 20 * wave(u, 1, .6))
        return body
    PH = {'footL': .94, 'footR': .03, 'handL': .44, 'handR': .56}
    f, v = quad(.3333, .62, .28, .13, PH, gallop(6), .018, (-80, 20, 30), (46, -24, 44)); C.append(Clip('run', .3333, loop=True, extra=f, base=zero, speed=v))
    # and off with it: head up, so that it does not drag, and very pleased
    f, v = quad(.3667, .56, .30, .12, PH, gallop(-24, .8, 16), .018, (-80, 20, 30), (46, -24, 44)); C.append(Clip('stuck', .3667, loop=True, extra=f, base=zero, speed=v))
    C.append(Clip('hit', .3, [(0, zero), (.07, {'hips@': (-.04, -.06, -.05), 'hips': (0, 6, -8), 'spine': (4, 12, -4), 'chest': (4, 14, -4), 'neck': (8, 20, 0), 'head': (16, 12, 12), 'jaw': (18, 0, 0), 'tail1': (-34, 0, 0)}), (.17, {'hips@': (-.02, -.05, -.02), 'neck': (14, 4, 0), 'head': (8, 0, 0), 'chest': (2, 2, 0), 'spine': (0, 2, 0), 'jaw': (6, 0, 0), 'tail1': (-30, 0, 0)}), (.3, zero)], base=zero))
    C.append(Clip('alert', .6, [(0, zero), (.06, {'neck': (8, 0, 0)}), (.16, {'neck': (-22, 0, 0), 'head': (12, 0, 0), 'chest': (-5, 0, 0), 'hips@': (0, .005, -.01), 'earL': (0, 0, 40), 'earR': (0, 0, -20), 'tail1': (34, 0, 0)}), (.38, {'neck': (-20, 0, 0), 'head': (10, 0, 16), 'chest': (-5, 0, 0), 'tail1': (34, 0, 0), 'earL': (0, 0, 34)}), (.6, zero)], base=zero))
    # down for it, and up again with it
    C.append(Clip('attack', .8, [(0, zero), (.15, {'hips@': (0, -.03, .02), 'chest': (10, 0, 0), 'neck': (36, 0, 0), 'head': (4, 0, 0), 'jaw': (6, 0, 0)}),
        (.24, {'jaw': (32, 0, 0)}), (.30, {'hips@': (0, -.05, .05), 'hips': (8, 0, 0), 'spine': (5, 0, 0), 'chest': (16, 0, 0), 'neck': (50, 0, 0), 'head': (4, 0, 8), 'jaw': (14, 0, 0), 'handL%': (0, 0, .07, 0, 0), 'handR%': (0, 0, .03, 0, 0), 'tail1': (28, 0, 0)}), (.36, {'jaw': (12, 0, 0), 'neck': (50, 0, 0), 'head': (2, 0, -8)}),
        (.56, {'hips@': (0, 0, -.01), 'hips': (-3, 0, 0), 'spine': (-2, 0, 0), 'chest': (-6, 0, 0), 'neck': (-28, 0, 0), 'head': (4, 0, 0), 'jaw': (14, 0, 0), 'tail1': (30, 0, 0)}), (.66, {'handL%': (0, .03, .03, -10, 0)}), (.8, zero)], base=zero, contact=.30))
    # as he was told
    KN = {'footL^': (.25, .5, 1), 'footR^': (-.25, .5, 1)}; ST = {'footL^': (.1, -.5, 1), 'footR^': (-.1, -.5, 1)}
    seat = {'hips@': (0, -.275, .02), 'hips': (-40, 0, 0), 'spine': (4, 0, 0), 'chest': (12, 0, 0), 'neck': (4, 0, 0), 'head': (22, 0, 6), 'tail1': (34, 24, 0), 'handL%': (-.01, 0, -.085, 0, 0), 'handR%': (.01, 0, -.075, 0, 0), 'footL%': (.045, .02, .20, -46, 14), 'footR%': (-.045, .02, .19, -46, -14), **KN}
    C.append(Clip('sit', 1.0, [(0, {**zero, **ST}), (.16, {'neck': (8, 0, 0), 'hips@': (0, -.02, -.02)}), (.34, {'hips@': (0, -.15, -.01), 'hips': (-20, 0, 0), 'footL%': (.02, .03, .10, -20, 8), 'footR%': (-.02, .0, .09, -20, -8), 'footL^': (.2, 0, 1), 'footR^': (-.2, 0, 1), 'handL%': (0, 0, -.02, 0, 0), 'handR%': (0, 0, -.0, 0, 0)}),
        (.52, {**seat, 'neck': (14, 0, 0), 'head': (26, 0, 0), 'tail1': (40, -10, 0)}), (.66, {'neck': (0, 0, 0), 'head': (20, 0, 0)}), (1.0, seat)], base=zero, ground=True))
    # nobody has hurt him. He is lying down
    lie = {'hips@': (0, -.335, .0), 'hips': (-3, 0, 0), 'spine': (0, 0, 0), 'chest': (4, 0, 0), 'neck': (44, 0, 0), 'head': (-34, 6, 6), 'tail1': (2, 20, 0), 'earL': (0, 0, 10), 'handL%': (.02, .03, .20, 80, 4), 'handR%': (-.02, .03, .235, 80, -4), 'footL%': (.05, .03, .23, -62, 10), 'footR%': (-.05, .03, .22, -62, -10), **KN}
    C.append(Clip('death', 1.5, [(0, {**zero, **ST}), (.14, {'neck': (12, 0, 0), 'head': (8, 0, 0), 'hips@': (0, -.03, -.02), 'tail1': (26, 0, 0)}), (.42, {'hips@': (0, -.18, -.01), 'hips': (-14, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (10, 0, 0), 'footL%': (.03, .02, .13, -30, 6), 'footR%': (-.03, .02, .12, -30, -6), 'handL%': (0, 0, .02, 0, 0), 'handR%': (0, 0, .02, 0, 0), 'footL^': (.2, .1, 1), 'footR^': (-.2, .1, 1)}),
        (.60, {'handL%': (.01, .06, .10, 20, 0), 'handR%': (0, .02, .06, 24, 0)}), (.84, {**lie, 'neck': (4, 0, 0), 'head': (6, 0, 0)}), (1.0, {'neck': (0, 0, 0), 'head': (6, 10, 6)}), (1.38, {'neck': (46, 0, 0), 'head': (-34, 6, 6)}), (1.5, lie)], base=zero, ground=True))

    # ---- what he does at home, and on the way there. The names are the ones the game has: kneel is leaning, snuffout sleeping, reach pointing, speak barking, frenzy the shake, circle the roll, summon digging, attack2 the bow
    def bob(n, T, k): return lambda t: wave(t / T, n) * k
    leans = {**seat, 'hips@': (.035, -.275, .02), 'hips': (-40, 0, -9), 'spine': (4, 4, -5), 'chest': (10, 6, -7), 'neck': (-10, 14, -4), 'head': (4, 16, -14), 'jaw': (7, 0, 0), 'tail1': (34, 20, 0), 'earL': (0, 0, 24)}

    def pressed(t, ch): u = t / 2.4; k = wave(u, 2); add(ch, 'neck', -4 * k, 5 * wave(u, 2, .1), 0); add(ch, 'head', -5 * wave(u, 2, .06), 0, -6 * wave(u, 1, .2)); add(ch, 'chest', 0, 0, -2 * k); add(ch, 'hips@', .010 * k, 0, 0); add(ch, 'tail1', 0, 26 * wave(u, 6), 0); add(ch, 'earL', 0, 0, 10 * max(0, wave(u, 2, .2)))
    C.append(Clip('kneel', 2.4, [(0, leans)], True, pressed, base=leans, ground=True))
    curl = {**lie, 'hips@': (-.02, -.350, .06), 'hips': (-2, -48, 12), 'spine': (0, 46, 2), 'chest': (4, 58, 4), 'neck': (26, 58, 0), 'head': (-4, 40, 20), 'jaw': (0, 0, 0), 'tail1': (-8, -84, 0), 'tail2': (0, -50, 0), 'earL': (0, 0, 6), 'handL%': (.17, .03, -.10, 80, 70), 'handR%': (.19, .03, .02, 80, 80), 'footL%': (.20, .03, .16, -62, 50), 'footR%': (.12, .03, .26, -62, 40)}

    def breathes(t, ch): u = t / 4; add(ch, 'chest', 0, 0, 1.6 * wave(u)); add(ch, 'spine', -2.2 * wave(u), 0, 0); add(ch, 'hips@', 0, .006 * wave(u), 0); add(ch, 'head', 1.2 * wave(u, 1, .1), 0, 0); add(ch, 'earL', 0, 0, 14 * max(0, wave(u, 1, .55)) ** 8); add(ch, 'tail1', 0, 5 * max(0, wave(u, 1, .3)) ** 6, 0)
    C.append(Clip('snuffout', 4.0, [(0, curl)], True, breathes, base=curl, ground=True))
    # there. All of him says so, down to the tail
    there = {**zero, 'hips@': (0, -.035, .045), 'hips': (3, 0, 0), 'spine': (1, 0, 0), 'chest': (3, 0, 0), 'neck': (24, 0, 0), 'head': (-22, 0, 0), 'tail1': (22, 0, 0), 'earL': (0, 0, 36), 'handR%': (.01, .17, .045, 74, 0), 'handL%': (0, 0, .02, 0, 0), 'footL%': (0, 0, -.06, 6, 0), 'footR%': (0, 0, .02, 0, 0)}

    def stiff(t, ch): u = t / 1.6; add(ch, 'tail1', 0, 2.5 * wave(u, 8), 0); add(ch, 'head', 0, 0, 1.2 * wave(u, 1)); add(ch, 'handR%', 0, .008 * wave(u, 2), 0, 0, 0); add(ch, 'chest', .8 * wave(u, 1, .2), 0, 0)
    C.append(Clip('reach', 1.6, [(0, there)], True, stiff, base=there))
    # twice, and each of them lifts his feet
    brace = {'hips@': (0, -.04, -.03), 'hips': (-4, 0, 0), 'chest': (6, 0, 0), 'neck': (-6, 0, 0), 'head': (-2, 0, 0), 'jaw': (6, 0, 0), 'tail1': (30, 0, 0), 'earL': (0, 0, 34)}; woof = {'hips@': (0, .015, .05), 'hips': (2, 0, 0), 'chest': (-10, 0, 0), 'neck': (-16, 0, 0), 'head': (-12, 0, 0), 'jaw': (34, 0, 0), 'handL%': (.01, .045, .05, 10, 0), 'handR%': (-.01, .035, .05, 10, 0), 'tail1': (42, 0, 0), 'earL': (0, 0, 4)}
    C.append(Clip('speak', .9, [(0, zero), (.12, {**brace, 'handL%': (0, 0, 0, 0, 0), 'handR%': (0, 0, 0, 0, 0)}), (.22, woof), (.36, {**brace, 'handL%': (.01, 0, .05, 0, 0), 'handR%': (-.01, 0, .05, 0, 0)}), (.48, {**woof, 'handL%': (.01, .04, .08, 10, 0), 'handR%': (-.01, .05, .08, 10, 0)}), (.64, {**brace, 'jaw': (10, 0, 0), 'handL%': (.01, 0, .08, 0, 0), 'handR%': (-.01, 0, .08, 0, 0)}), (.9, zero)], base=zero))

    # all of the river out of all of the dog: it begins at the nose and leaves by the tail
    def shakes(t, ch):
        k = smooth(t, .10, .26) * (1 - smooth(t, .95, 1.2))
        for n, d, r in (('head', 0, 30), ('neck', .02, 16), ('chest', .05, 15), ('spine', .08, 8), ('hips', .12, 15)): q = smooth(t, .10 + d * 2, .24 + d * 2) * (1 - smooth(t, .80 + d * 2, 1.02 + d * 2)); add(ch, n, 0, 0, r * q * wave((t - d) * 5.6))
        add(ch, 'tail1', 0, 40 * k * wave((t - .2) * 5.6), 0); add(ch, 'hips@', .012 * k * wave((t - .1) * 5.6), 0, 0)
    C.append(Clip('frenzy', 1.3, [(0, zero), (.14, {'hips@': (0, -.05, -.01), 'neck': (18, 0, 0), 'head': (4, 0, 0), 'handL%': (.03, 0, .02, 0, 4), 'handR%': (-.03, 0, .02, 0, -4), 'footL%': (.03, 0, 0, 0, 6), 'footR%': (-.03, 0, 0, 0, -6), 'earL': (0, 0, 30)}), (.95, {'hips@': (0, -.05, -.01), 'neck': (18, 0, 0), 'head': (4, 0, 0)}), (1.08, {'neck': (-6, 0, 0), 'head': (-4, 0, 0), 'hips@': (0, 0, 0), 'handL%': (.03, 0, .02, 0, 4), 'handR%': (-.03, 0, .02, 0, -4), 'footL%': (.03, 0, 0, 0, 6), 'footR%': (-.03, 0, 0, 0, -6)}), (1.3, zero)], extra=shakes, base=zero))
    # over, and everything in the air
    flank = {**lie, 'hips@': (-.06, -.36, 0), 'hips': (0, 0, 80), 'neck': (10, 0, 0), 'head': (-4, 0, 6), 'handL%': (-.24, .20, .10, 60, 0), 'handR%': (-.20, .06, .12, 70, 0), 'footL%': (-.26, .22, .10, -40, 0), 'footR%': (-.24, .06, .12, -40, 0), 'handL^': (-1, .3, -.5), 'handR^': (-1, .1, -.5), 'footL^': (-1, .3, .5), 'footR^': (-1, .1, .5)}
    back = {**lie, 'hips@': (-.05, -.355, 0), 'hips': (0, 0, 172), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (-24, 0, 0), 'head': (-20, 0, 0), 'jaw': (18, 0, 0), 'tail1': (10, 0, 0), 'earL': (0, 0, -30), 'handL%': (-.24, .40, .00, 70, 0), 'handR%': (.10, .42, .03, 80, 0), 'footL%': (-.26, .42, .12, -50, 0), 'footR%': (.12, .40, .16, -50, 0), 'handL^': (0, 1, -.6), 'handR^': (0, 1, -.6), 'footL^': (0, 1, .6), 'footR^': (0, 1, .6)}

    def wriggles(t, ch):
        k = smooth(t, .95, 1.2) * (1 - smooth(t, 2.2, 2.45))
        add(ch, 'hips', 0, 12 * k * wave(t * 1.6), 6 * k * wave(t * 1.6, 1, .2)); add(ch, 'chest', 0, -16 * k * wave(t * 1.6, 1, .1), 0); add(ch, 'neck', 0, -12 * k * wave(t * 1.6, 1, .2), 0); add(ch, 'tail1', 0, 24 * k * wave(t * 4), 0)
        for n, p in (('handL', 0), ('handR', .5), ('footL', .3), ('footR', .8)): add(ch, n + '%', .03 * k * wave(t * 1.6, 1, p), .03 * k * wave(t * 2.4, 1, p), .02 * k * wave(t * 1.6, 1, p), 0, 0)
    C.append(Clip('circle', 3.2, [(0, seat), (.45, {**lie, 'neck': (10, 0, 0), 'head': (4, 0, 0)}), (.80, flank), (1.05, back), (2.25, back), (2.5, flank), (2.85, {**lie, 'neck': (4, 0, 0), 'head': (4, 0, 0)}), (3.2, seat)], extra=wriggles, base=seat, ground=True))

    # something is down there
    def digs(t, ch):
        for n, p in (('handL', 0), ('handR', .5)): u = (t / .4 + p) % 1; add(ch, n + '%', 0, .10 * max(0, wave(u)), .13 * wave(u, 1, .25), 40 * max(0, wave(u, 1, .1)), 0)
        add(ch, 'chest', 2 * wave(t / .4, 2), 3 * wave(t / .4), 0); add(ch, 'head', 3 * wave(t / .4, 2, .1), 0, 4 * wave(t / .4)); add(ch, 'tail1', 0, 22 * wave(t / .4), 0)
    down_ = {**zero, 'hips@': (0, -.03, .03), 'hips': (10, 0, 0), 'spine': (5, 0, 0), 'chest': (12, 0, 0), 'neck': (38, 0, 0), 'head': (10, 0, 0), 'tail1': (34, 0, 0), 'handL%': (0, 0, .07, 0, 0), 'handR%': (0, 0, .07, 0, 0), 'earL': (0, 0, 20)}
    C.append(Clip('summon', .4, [(0, down_)], True, digs, base=down_))
    bow = {**zero, 'hips@': (0, -.03, -.05), 'hips': (24, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (-38, 0, 0), 'head': (-4, 0, 8), 'jaw': (16, 0, 0), 'tail1': (24, 0, 0), 'earL': (0, 0, 20), 'handL%': (.03, .01, .20, 50, 4), 'handR%': (-.03, .01, .16, 50, -4)}

    def eager(t, ch): add(ch, 'tail1', 0, 34 * wave(t / .8, 3), 0); add(ch, 'hips', 0, 6 * wave(t / .8, 3, .05), 0); add(ch, 'head', 0, 0, 8 * wave(t / .8)); add(ch, 'hips@', 0, .012 * wave(t / .8, 2), 0)
    C.append(Clip('attack2', .8, [(0, bow)], True, eager, base=bow))
    C.append(Clip('rise', .9, [(0, lie), (.18, {'neck': (6, 0, 0), 'head': (-4, 0, 0)}), (.42, {'hips@': (0, -.20, -.02), 'hips': (-22, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (8, 0, 0), 'handL%': (0, 0, .05, 0, 0), 'handR%': (0, 0, .03, 0, 0), 'footL%': (.03, .02, .14, -30, 6), 'footR%': (-.03, .02, .13, -30, -6), 'footL^': (.2, .1, 1), 'footR^': (-.2, .1, 1)}), (.66, {'hips@': (0, .0, .02), 'hips': (6, 0, 0), 'neck': (-10, 0, 0), 'head': (-4, 0, 0), 'tail1': (24, 0, 0), 'footL%': (0, 0, .0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.9, {**zero, **ST})], base=zero, ground=True))
    return C


# ---------------------------------------------------------------- Miss Allbright

BEAR = V(-.20, 1.46, .50)                   # where she holds the lamp when she goes along with it
DESK = .80                                  # the top of it; its near edge is 0.34 m in front of her, and the seat is 0.46 high


def euler(R):
    return tuple(np.degrees([math.asin(max(-1, min(1, -R[1, 2]))), math.atan2(R[0, 2], R[2, 2]), math.atan2(R[1, 0], R[1, 1])]))


def allbright(rig):
    PR, PL = (-1, -.4, -.7), (1, -.3, -.7)
    RF, D0 = rig.rest[rig.i('weapon')], rig.points['weapon']; HL = rig.rest[rig.i('handL')]; AWAY = V(0, -5, 0)
    stick = lambda r, d, b=(0, 0, 1), **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, **k}
    face = np.stack([V(0, 1, 0), V(0, 0, 1), V(1, 0, 0)], 1)      # the register flat, cover up, its back to her left
    SHUT = (0, -OPEN, 0); held = euler(rot(-52, 0, 0) @ face); flat_ = euler(face)
    under = {'book=': (.10, 1.24, .40, *held, 0), 'cover': SHUT}
    lamp0 = {'lampon': 0, 'lamph': (0, -1, 0), 'lampat': AWAY, 'lampyaw': 0}
    rest = {**STILL, 'jaw': (0, 0, 0), 'handR^': PR, 'handL^': PL, 'handL>': HL, 'handL!': (0, 0, 0), **stick(RF, D0), 'holdL': 0, 'slide': 0, 'free': 0, 'lie': RF, 'book@': -SHELF, **under, **lamp0}
    C = []

    def breathe(t, ch, T=3.2, k=1.0): u = t / T; add(ch, 'hips@', .006 * k * wave(u), -.004 + .004 * wave(u, 2), 0); add(ch, 'chest', -1.2 * k * wave(u, 1, .15), 0, .5 * wave(u)); add(ch, 'head', 1.5 * wave(u, 1), 0, 0)
    # counts them. Taps once for each row
    C.append(Clip('idle', 3.2, [(0, rest), (.45, {'head': (2, 24, 0), 'neck': (0, 8, 0)}), (.9, {'head': (3, 8, 0), 'neck': (0, 3, 0)}), (1.35, {'head': (2, -10, 0), 'neck': (0, -4, 0)}), (1.8, {'head': (2, -26, 0), 'neck': (0, -8, 0), **stick(RF, D0)}), (2.05, {**stick(RF + V(0, .055, .0), D0)}), (2.16, {**stick(RF + V(0, -.012, 0), D0), 'head': (6, -4, 0)}), (2.6, {'head': (-5, 0, 0), 'neck': (-3, 0, 0), **stick(RF, D0)})], True, breathe, base=rest))

    def going(k, lean, lamp=False):
        def body(u, ch):
            add(ch, 'hips@', -.022 * k * wave(u, 1, .02), -.016 * k - .015 * k * wave(u, 2, .10), .01 * k); add(ch, 'hips', lean, 6 * k * wave(u, 1, .25), 2.5 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .3, -4 * k * wave(u, 1, .25), 0); add(ch, 'chest', 1 * wave(u, 2, .1), -4 * k * wave(u, 1, .24), -1.5 * k * wave(u)); add(ch, 'neck', -lean * .4, 0, 0); add(ch, 'head', -lean * .6 + 1.2 * wave(u, 2, .1), 0, 0)
            ch['handL>'] = HL + V(-.018 * k * wave(u, 1, .02), .012 * k * wave(u, 2, .2) + .0, .012 * lean)
            if lamp: ch['gripR'] = BEAR + V(-.02 * wave(u, 1, .02), .02 * wave(u, 2, .2), .03 * wave(u, 1, .2)); ch['lamph'] = unit(V(.10 * wave(u, 1, .1), -1, -.16 + .12 * wave(u, 2, .1)))
            else: s_ = wave(u, 1, .22); ch['gripR'] = V(-.275, 1.0 + .015 * wave(u, 2, .2), .20 + .11 * k * s_); ch['shaft'] = unit(V(-.10, -.52 - .10 * s_, .85))
        return body
    f, v = stride(1.0, .80, .62, .07, {'footL': 0, 'footR': .5}, (20, -14), 20, .025, going(1, 2)); C.append(Clip('walk', 1.0, loop=True, extra=f, base=rest, speed=v))

    def talk(t, ch):
        u = t / 2.4; breathe(t, ch, 2.4, .7); j = max(0, wave(u, 4)) * (.6 + .4 * wave(u, 1, .1)) + .5 * max(0, wave(u, 7, .2)) * max(0, -wave(u)); ch['jaw'] = V(1 + 13 * j, 0, 0); add(ch, 'head', -2 * j + 2 * wave(u, 2), 5 * wave(u, 1, .3), 2 * wave(u, 1, .1)); add(ch, 'gripR', 0, .012 * wave(u, 2, .1), 0)
    C.append(Clip('speak', 2.4, [(0, rest)], True, talk, base=rest))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.02, -.05), 'spine': (-4, 5, 0), 'chest': (-6, 10, 3), 'neck': (-6, 0, 0), 'head': (-14, -8, 7), 'jaw': (10, 0, 0), **stick(RF + V(-.05, .06, -.02), (-.30, -.80, .50))}), (.16, {'chest': (3, 2, 0), 'spine': (1, 0, 0), 'head': (7, 0, -2), 'neck': (2, 0, 0), 'hips@': (0, -.015, -.01), 'jaw': (0, 0, 0)}), (.3, rest)], base=rest))
    # over the top of her glasses
    C.append(Clip('alert', .6, [(0, rest), (.10, {'head': (6, 8, 0)}), (.24, {'hips@': (0, .01, -.01), 'chest': (-4, 0, 0), 'neck': (8, 0, 0), 'head': (10, 0, 0), **stick(RF + V(0, .06, 0), D0)}), (.32, {**stick(RF + V(0, -.012, 0), D0)}), (.44, {'neck': (8, 0, 0), 'head': (9, 0, 0), 'chest': (-3, 0, 0)}), (.6, rest)], base=rest))
    # you. There
    C.append(Clip('attack', 1.2, [(0, rest), (.30, {**stick((-.36, 1.62, .02), (-.25, .92, -.20)), 'hips@': (-.01, .0, -.05), 'hips': (-2, -14, 0), 'spine': (-2, -8, 0), 'chest': (-5, -14, -2), 'neck': (0, 12, 0), 'head': (0, 22, 0), 'handR^': (-1, -.5, -.1)}), (.44, {**stick((-.37, 1.66, -.02), (-.28, .90, -.32)), 'hips@': (-.01, .005, -.06), 'footL%': (0, .02, .03, 0, 0)}),
        (.60, {**stick((-.10, 1.36, .62), (.03, -.22, 1)), 'hips@': (.02, -.05, .12), 'hips': (6, 12, 0), 'spine': (4, 8, 0), 'chest': (4, 14, 0), 'neck': (-3, -10, 0), 'head': (-4, -16, 0), 'footL%': (0, 0, .26, 0, 4), 'footR%': (0, .01, -.03, 18, 0), 'handR^': (-1, -.5, -.2), 'jaw': (14, 0, 0)}), (.68, {**stick((-.10, 1.34, .62), (.03, -.30, 1)), 'jaw': (4, 0, 0)}), (.88, {**stick((-.10, 1.35, .61), (.03, -.27, 1)), 'hips@': (.02, -.05, .11), 'hips': (5, 12, 0), 'chest': (4, 13, 0), 'footL%': (0, 0, .26, 0, 4), 'footR%': (0, .01, -.03, 18, 0)}),
        (1.04, {'footL%': (0, .04, .10, 6, 2), 'footR%': (0, 0, 0, 0, 0)}), (1.2, rest)], base=rest, contact=.60))
    # a line, from the margin to the edge of the page
    C.append(Clip('reach', 1.5, [(0, rest), (.36, {**stick((-.56, 1.40, .22), (-.62, -.10, .78)), 'hips@': (-.03, -.02, -.02), 'hips': (0, -18, 0), 'spine': (0, -12, 0), 'chest': (-2, -18, -2), 'neck': (0, 8, 0), 'head': (2, 10, 0), 'handR^': (-1, -.6, -.2)}), (.52, {**stick((-.57, 1.40, .20), (-.68, -.08, .74)), 'hips': (0, -20, 0), 'chest': (-2, -20, -2), 'head': (2, 12, 0)}),
        (.74, {**stick((-.16, 1.36, .62), (-.05, -.12, 1)), 'hips': (3, 0, 0), 'spine': (2, 0, 0), 'chest': (2, 0, 0), 'neck': (0, 0, 0), 'head': (4, -2, 0), 'hips@': (0, -.03, .05)}),
        (.90, {**stick((.20, 1.38, .54), (.66, -.10, .75)), 'hips@': (.03, -.03, .04), 'hips': (2, 18, 0), 'spine': (2, 12, 0), 'chest': (2, 20, 0), 'neck': (0, -8, 0), 'head': (3, -10, 0)}), (.98, {**stick((.23, 1.39, .50), (.78, -.06, .62)), 'chest': (2, 22, 0)}), (1.14, {**stick((.21, 1.40, .50), (.72, .02, .68)), 'hips': (2, 16, 0), 'spine': (2, 10, 0), 'chest': (1, 18, 0)}), (1.5, rest)], base=rest, contact=.90))
    # down the page with it, one name after another. There were ten
    TILT = rot(-22, 0, 0); PAGE = V(.07, 1.17, .48); UPP = TILT @ V(0, 0, 1)      # up the page. She holds it flat enough for anybody to look over her shoulder
    line = lambda q: stick(PAGE + UPP * (.11 - .25 * q) + TILT @ V(-.105, .075, 0), (-.86, .42, .20), (0, 0, 1))
    reads = {**rest, 'book=': (*PAGE, *euler(TILT @ face), 1), 'cover': (0, 0, 0), 'handL>': (.19, .985, .40), 'handL!': (-12, -40, -90), 'handL^': (1, -.4, -.4), 'handR^': (-1, -.35, -.2), 'neck': (12, 0, 0), 'head': (18, -6, 0), 'chest': (3, 0, 0), 'spine': (1, 0, 0)}
    C.append(Clip('snuffout', 1.6, [(0, {**reads, **line(0), 'head': (13, -5, 0)}), *[(.13 + i * .128, {**line((i + .6) / 10)}) for i in range(10)], (.60, {'head': (17, -6, 0)}), (1.30, {'head': (24, -6, 0), 'neck': (14, 0, 0), **line(1.0)}), (1.42, {'head': (25, -6, 5)})], True, base=reads))
    TUCK = {'free': 1, 'lie': V(.235, 1.235, .19), 'shaft': unit(V(.10, -.35, -1)), 'bite': (0, 1, 0)}     # the pointer goes under her arm with the book
    # round with it. It wants oil
    crank = {**rest, **TUCK, 'gripR': (-.10, 1.18, .50), 'hips@': (0, -.03, .03), 'hips': (5, 0, 0), 'spine': (3, 0, 0), 'chest': (4, 0, 0), 'neck': (-4, 0, 0), 'head': (-4, 8, 0), 'handR^': (-1, -.5, -.3)}
    def turning(t, ch): a = 2 * pi * t / 1.2; x, y = -sin(a), cos(a); ch['gripR'] = V(-.10 + .15 * x, 1.18 + .15 * y, .52); add(ch, 'chest', 2.5 * -y, 5 * x, 1.5 * x); add(ch, 'spine', 2 * -y, 2 * x, 0); add(ch, 'hips@', .012 * x, .012 * y, .015 * -y); add(ch, 'head', 1.5 * y, -4 * x, 0)
    C.append(Clip('circle', 1.2, [(0, crank)], True, turning, base=crank))
    # now then
    palm = lambda p, a: {'handL>': p, 'handL!': a, 'handL^': (1, -.4, -.5)}
    C.append(Clip('summon', 1.3, [(0, rest), (.18, {'free': 0, 'gripR': (.10, 1.18, .30), 'shaft': unit(V(.20, -.35, -1)), 'bite': (0, 1, 0), 'lie': TUCK['lie']}), (.24, {**TUCK, 'gripR': (.02, 1.20, .34)}), (.38, {'gripR': (-.20, 1.42, .36), **palm((.24, 1.36, .32), (0, 0, -10)), 'chest': (-4, 0, 0), 'head': (-4, 0, 0)}), (.50, {'gripR': (-.015, 1.40, .42), **palm((.085, 1.38, .36), (0, 0, -10))}),
        (.65, {'gripR': (-.22, 1.44, .36), **palm((.26, 1.38, .32), (0, 0, -10))}), (.80, {'gripR': (-.015, 1.41, .42), **palm((.085, 1.39, .36), (0, 0, -10)), 'chest': (0, 0, 0), 'head': (2, 0, 0), 'jaw': (12, 0, 0)}), (.90, {'jaw': (0, 0, 0), 'gripR': (-.02, 1.40, .42), **palm((.09, 1.38, .36), (0, 0, -10))}), (1.06, {**TUCK, 'gripR': (.02, 1.20, .34), **palm(HL + V(0, .03, .03), (0, 0, 0))}), (1.12, {'free': 0, 'gripR': (.06, 1.18, .32), 'shaft': unit(V(.10, -.35, -1)), 'bite': (0, 1, 0), 'lie': TUCK['lie']}), (1.3, rest)], base=rest, contact=.80))

    # ---- the third part: no pointer. The lamp is in her right hand, and she has stopped looking where she puts her feet
    POST = V(-.10, 1.42, .56)
    gone = {'free': 1, 'lie': AWAY, 'shaft': unit(V(0, -.2, 1)), 'bite': (0, 1, 0)}
    bear = {**rest, **gone, 'gripR': BEAR, 'lampon': 1, 'lampat': POST, 'lamph': (0, -1, 0), 'handR^': (-1, -.6, -.1), 'hips@': (0, -.02, .02), 'hips': (4, 0, 0), 'spine': (3, 0, 0), 'chest': (3, 4, 0), 'neck': (-4, 0, 0), 'head': (-4, -4, 0)}
    LAID = {'free': 1, 'lie': V(-.52, .025, .16), 'shaft': unit(V(-.12, 0, 1)), 'bite': (0, 1, 0)}
    C.append(Clip('rise', 2.0, [(0, rest), (.22, {'head': (14, 8, 0), 'neck': (6, 0, 0)}),
        (.62, {**stick((-.50, .19, .20), (-.12, -.10, 1), (0, 1, 0)), 'lie': LAID['lie'], 'handL>': (.36, .62, .36), 'handL!': (50, 0, 0), 'free': 0, 'hips@': (-.05, -.52, -.04), 'hips': (38, -8, -8), 'spine': (18, -6, -4), 'chest': (16, -8, -6), 'neck': (0, 0, 0), 'head': (6, 8, 0), 'handR^': (-1, .3, -.5), 'footL%': (0, 0, .10, 0, 0), 'footR%': (0, .02, -.16, 34, 0)}), (.70, {**LAID, 'gripR': (-.50, .20, .20)}),
        (.80, {'hips@': (-.05, -.48, -.04), 'handL>': (.36, .66, .36), 'handL!': (50, 0, 0)}), (1.1333, {**LAID, 'handL>': HL, 'handL!': (0, 0, 0), 'gripR': (-.14, 1.36, .50), 'hips@': (0, -.03, .02), 'hips': (6, 0, 0), 'spine': (3, 0, 0), 'chest': (3, 0, 0), 'neck': (-2, 0, 0), 'head': (4, -4, 0), 'handR^': (-1, -.5, -.2), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'lampon': 0, 'lampat': AWAY}), (1.1667, {'lampat': POST}), (1.24, {'gripR': POST, 'lampon': 0}), (1.30, {'lampon': 1, 'gripR': POST}),
        (1.62, {'gripR': (-.18, 1.66, .46), 'chest': (-3, 0, 0), 'head': (-12, -4, 0), 'jaw': (8, 0, 0)}), (2.0, {**bear, **LAID})], base=rest))
    f, v = stride(.70, .92, .52, .11, {'footL': 0, 'footR': .5}, (30, -14), 24, .025, going(1.5, 8, True)); C.append(Clip('run', .70, loop=True, extra=f, base=bear, speed=v))
    # out over the water, and is there anybody
    out = {**bear, 'gripR': (-.16, 1.50, .88), 'hips@': (0, -.07, .13), 'hips': (14, 4, 0), 'spine': (8, 4, 0), 'chest': (7, 14, 0), 'neck': (-4, -6, 0), 'head': (-8, -22, -12), 'handL>': (.165, 1.70, .18), 'handL!': (-80, 40, -90), 'handL^': (1, -.4, -.2), 'footL%': (0, 0, .14, 0, 4), 'footR%': (0, .01, -.10, 18, 0)}
    def hark(t, ch): u = t / 2.4; add(ch, 'head', 1.5 * wave(u, 2), 7 * wave(u), 2 * wave(u, 1, .2)); add(ch, 'gripR', .05 * wave(u, 1, .1), .02 * wave(u, 2), 0); ch['lamph'] = unit(V(.10 * wave(u, 2, .1), -1, .05 * wave(u, 1, .3))); add(ch, 'chest', 1 * wave(u, 1, .3), 3 * wave(u, 1, .1), 0); add(ch, 'hips@', 0, .006 * wave(u, 2), 0)
    C.append(Clip('stuck', 2.4, [(0, out)], True, hark, base=out))
    flung = lambda r, h, **k: {'gripR': r, 'lamph': unit(V(*h)), **k}
    # with it, at whatever is in the way: from her right to her left
    cockR = {**flung((-.58, 1.34, .02), (-.55, -.45, -.70)), 'hips@': (-.04, -.04, -.05), 'hips': (2, -20, 0), 'spine': (1, -14, 0), 'chest': (-2, -22, -3), 'neck': (0, 14, 0), 'head': (-2, 30, 0)}
    atR = {**flung((-.08, 1.24, .66), (-.10, -.30, 1)), 'hips@': (.03, -.09, .14), 'hips': (9, 10, 0), 'spine': (6, 8, 0), 'chest': (6, 12, 0), 'neck': (-4, -8, 0), 'head': (-8, -10, 0), 'jaw': (16, 0, 0)}
    pastR = {**flung((.32, 1.32, .46), (.80, .05, .30)), 'hips@': (.05, -.07, .11), 'hips': (6, 24, 0), 'spine': (4, 16, 0), 'chest': (3, 26, 2), 'neck': (0, -14, 0), 'head': (-4, -26, 0), 'jaw': (4, 0, 0)}
    C.append(Clip('attack2', 1.3, [(0, bear), (.34, cockR), (.44, {**cockR, **flung((-.59, 1.36, -.02), (-.50, -.30, -.85)), 'footL%': (0, .02, .03, 0, 0)}), (.52, {**flung((-.46, 1.24, .42), (-.85, -.35, .30)), 'footL%': (0, .05, .20, 0, 3)}), (.60, {**atR, 'footL%': (0, 0, .30, 0, 5), 'footR%': (0, .01, -.04, 20, 0)}), (.72, pastR), (.84, {**pastR, **flung((.32, 1.34, .44), (.55, -.70, .10)), 'footL%': (0, 0, .30, 0, 5), 'footR%': (0, .01, -.04, 20, 0)}), (1.06, {**flung((-.02, 1.40, .54), (-.15, -1, .10)), 'footL%': (0, .05, .12, 6, 3), 'footR%': (0, 0, 0, 0, 0), 'hips': (4, 4, 0), 'spine': (3, 2, 0), 'chest': (3, 6, 0), 'neck': (-3, 0, 0), 'head': (-4, -4, 0)}), (1.3, bear)], base=bear, contact=.60))
    # one step and the lamp, another and back, and the third with all of it
    cockL = {**flung((.34, 1.36, .40), (.75, -.10, -.35)), 'hips@': (.04, -.05, .02), 'hips': (3, 22, 0), 'spine': (2, 14, 0), 'chest': (0, 26, 2), 'neck': (0, -14, 0), 'head': (-4, -26, 0)}
    pastL = {**flung((-.52, 1.30, .36), (-.85, .05, .25)), 'hips@': (-.04, -.07, .10), 'hips': (6, -18, 0), 'spine': (4, -12, 0), 'chest': (3, -20, -2), 'neck': (0, 12, 0), 'head': (-4, 22, 0), 'jaw': (4, 0, 0)}
    high = {**flung((-.24, 2.02, .06), (-.10, .45, -.85)), 'hips@': (0, .02, -.06), 'hips': (-4, -8, 0), 'spine': (-5, -4, 0), 'chest': (-9, -8, 0), 'neck': (-2, 4, 0), 'head': (-4, 8, 0), 'handR^': (-1, -.2, .2), 'jaw': (8, 0, 0)}
    downp = {**flung((-.10, 1.02, .78), (0, -.75, .66)), 'hips@': (.02, -.20, .20), 'hips': (20, 8, 0), 'spine': (11, 6, 0), 'chest': (11, 8, 0), 'neck': (-10, -6, 0), 'head': (-14, -8, 0), 'handR^': (-1, -.3, .0), 'jaw': (18, 0, 0)}
    C.append(Clip('frenzy', 2.2, [(0, bear), (.26, {**cockR, 'footL%': (0, .05, .06, 0, 0)}), (.40, {**flung((-.50, 1.26, .36), (-.85, -.35, .10)), 'footL%': (0, .06, .22, 0, 3)}), (.50, {**atR, 'footL%': (0, 0, .30, 0, 5), 'footR%': (0, .01, -.06, 22, 0)}), (.60, pastR), (.76, {**cockL, 'footL%': (0, 0, .10, 0, 3), 'footR%': (0, .06, .02, 10, 0)}), (.90, {**flung((.22, 1.28, .56), (.80, -.35, .40)), 'footL%': (0, 0, .0, 0, 2), 'footR%': (0, .06, .20, 0, -3)}),
        (1.0, {**atR, 'hips': (9, -6, 0), 'spine': (6, -4, 0), 'chest': (6, -6, 0), 'neck': (-4, 4, 0), 'head': (-8, 4, 0), 'footR%': (0, 0, .30, 0, -5), 'footL%': (0, .01, -.06, 22, 0)}), (1.10, pastL), (1.30, {**high, 'footR%': (0, 0, .10, 0, -3), 'footL%': (0, .05, .04, 6, 0)}), (1.40, {'gripR': (-.24, 2.04, .06), 'footL%': (0, .07, .22, 0, 3)}), (1.50, {**downp, 'footL%': (0, 0, .36, 0, 5), 'footR%': (0, .02, -.10, 32, 0)}), (1.62, {**downp, 'hips@': (.02, -.21, .20), 'jaw': (6, 0, 0)}),
        (1.90, {**flung((-.14, 1.30, .62), (.10, -1, -.10)), 'hips@': (.01, -.07, .10), 'hips': (8, 2, 0), 'spine': (5, 0, 0), 'chest': (5, 4, 0), 'neck': (-4, 0, 0), 'head': (-6, -4, 0), 'footL%': (0, .04, .16, 6, 3), 'footR%': (0, 0, 0, 0, 0), 'handR^': (-1, -.6, -.1)}), (2.2, bear)], base=bear, contact=1.50))
    # back on its post with it, and down at the desk
    ON = V(.02, DESK + .020, .56)
    desk = {**rest, **gone, 'lampat': AWAY, 'lampon': 0, 'hips@': (0, -.49, -.12), 'hips': (6, 0, 0), 'spine': (5, 0, 0), 'chest': (6, 0, 0), 'neck': (6, 0, 0), 'head': (14, 0, 0), 'handR^': (-1, -.3, -.5), 'handL^': (1, -.3, -.5), 'footL%': (0, 0, .24, 0, 3), 'footR%': (0, 0, .18, 0, -3), 'book=': (*ON, *flat_, 1), 'cover': SHUT, 'gripR': (-.19, DESK + .085, .47), 'handL>': (.23, DESK + .055, .40), 'handL!': (0, -30, 90)}
    C.append(Clip('kneel', 3.0, [(0, bear), (.34, {'gripR': POST + V(0, .03, 0), 'lampon': 1, 'lamph': (0, -1, 0), 'chest': (2, 0, 0)}), (.44, {'gripR': POST, 'lampon': 1, 'jaw': (0, 0, 0)}), (.50, {'lampon': 0, 'gripR': POST}), (.6667, {'lampat': POST, 'gripR': (-.20, 1.30, .44)}), (.70, {'lampat': AWAY}),
        (.74, {'hips@': (0, -.04, .02), 'book=': (.10, 1.24, .40, *held, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'handL>': HL, 'handL!': (0, 0, 0)}), (.92, {'footL%': (0, .03, .10, 0, 2)}), (1.16, {'hips@': (0, -.36, -.11), 'hips': (18, 0, 0), 'spine': (10, 0, 0), 'chest': (6, 0, 0), 'footL%': (0, 0, .24, 0, 3), 'footR%': (0, .02, .09, 0, -2), 'book=': (.07, 1.02, .50, *euler(rot(-24, 0, 0) @ face), 1), 'handL>': (.18, .93, .40), 'handL!': (0, -30, 30)}),
        (1.34, {**desk, 'cover': SHUT, 'gripR': (-.10, DESK + .10, .50)}), (1.46, {'gripR': (-.08, DESK + .10, .52)}), (1.70, {'cover': (0, 0, 0), 'gripR': (.12, DESK + .18, .52)}), (1.86, {'cover': (0, 0, 0), 'gripR': (-.10, DESK + .10, .42)}),
        (2.02, {'gripR': (.055, DESK + .090, .435), 'head': (18, 0, 0)}), (2.36, {'gripR': (-.115, DESK + .090, .435), 'head': (18, -4, 0)}), (2.44, {'cover': (0, 0, 0), 'gripR': (.10, DESK + .13, .48)}), (2.68, {'cover': SHUT, 'gripR': (-.10, DESK + .11, .50)}), (3.0, desk)], base=bear))
    # that is everybody
    C.append(Clip('sit', 2.6, [(0, desk), (.5, {'head': (12, 0, 0), 'chest': (4, 0, 0)}), (.9, {'gripR': (-.055, DESK + .095, .47), 'handL>': (.105, DESK + .110, .33), 'handL!': (0, -50, 90), 'chest': (8, 0, 0), 'spine': (7, 0, 0)}), (1.3, {'hips@': (0, -.495, -.13), 'spine': (8, 0, 0), 'chest': (10, 0, 0), 'neck': (8, 0, 0), 'head': (18, 0, 0)}),
        (2.0, {'spine': (2, 0, 0), 'chest': (1, -5, 0), 'neck': (-4, -10, 0), 'head': (-8, -24, 3)}), (2.6, {**desk, 'hips@': (0, -.49, -.13), 'gripR': (-.055, DESK + .095, .47), 'handL>': (.105, DESK + .110, .33), 'handL!': (0, -50, 90), 'spine': (3, 0, 0), 'chest': (2, -5, 0), 'neck': (-4, -10, 0), 'head': (-7, -26, 4)})], base=desk))
    # for when nobody lets her get to it: down on the boards, the lamp beside her
    SET = V(-.42, .425, .46)
    low = {**bear, 'hips@': (.02, -.74, -.04), 'hips': (6, 8, 4), 'spine': (12, 0, 2), 'chest': (14, 0, 2), 'neck': (10, 0, 0), 'head': (18, 10, 8), 'lampon': 0, 'lampat': SET, 'gripR': (-.32, .30, .34), 'handR^': (-1, .3, -.4), 'footL%': (.02, .05, -.26, 72, 0), 'footR%': (-.03, .05, -.34, 74, 0), 'handL>': (.23, .36, .26)}
    C.append(Clip('death', 1.8, [(0, bear), (.12, {'hips@': (0, -.03, -.06), 'spine': (-4, 0, 0), 'chest': (-8, 0, 0), 'neck': (-6, 0, 0), 'head': (-14, 0, 6), 'jaw': (10, 0, 0)}), (.30, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.72, {**low, 'hips@': (0, -.66, .0), 'hips': (10, -4, -2), 'chest': (10, -6, -2), 'head': (12, 6, 0), 'lampon': 1, 'lamph': (0, -1, 0), 'gripR': SET + V(0, .06, 0), 'jaw': (0, 0, 0)}), (.86, {'lampon': 1, 'gripR': SET}), (.94, {'lampon': 0, 'gripR': SET}), (1.26, {**low, 'chest': (17, 0, 2)}), (1.8, low)], base=bear))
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
