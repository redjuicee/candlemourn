"""How the Weir's people move (signs and channels: enemy_anim, weir_rig). Under everything they do is the river: they lean on
something that is not there, arms float up when nobody minds them, and nothing they wear stops when they do.
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from enemy_geo import V, unit, rot, smooth
from enemy_anim import Clip, FPS
from enemy_clips import FEET, add, stride, wave
from enemy_preview import Scene
import enemy_sheets

sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
STILL = {'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}
M = lambda p: V(-p[0], p[1], p[2])   # the same on her other side


# ---------------------------------------------------------------- the Drowned

def drowned(rig):
    HR, HL = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    PR, PL = (-1, .15, -.3), (1, .15, -.3)
    rest = {**STILL, 'head': (4, 0, 0), 'handR>': HR, 'handL>': HL, 'handR^': PR, 'handL^': PL, 'handR': (0, 0, 0), 'handL': (0, 0, 0), 'fingR': (0, 0, 0), 'fingL': (0, 0, 0)}
    C = []

    def sway(t, ch, T=3.0):   # standing in a current
        u = t / T
        add(ch, 'hips@', .035 * wave(u), -.012 + .010 * wave(u, 2, .1), .012 * wave(u, 1, .3)); add(ch, 'hips', 2 * wave(u, 1, .2), 4 * wave(u, 1, .1), -2.5 * wave(u, 1, .05))
        add(ch, 'chest', 2 * wave(u, 1, .05), 3 * wave(u, 1, .0), 2.5 * wave(u, 1, -.1)); add(ch, 'head', 5 * wave(u, 1, -.1), 7 * wave(u, 1, -.2), 4 * wave(u, 1, -.05))
        add(ch, 'handR>', .05 * wave(u, 1, -.15), .045 + .045 * wave(u, 1, -.3), .04 * wave(u, 1, -.05)); add(ch, 'handL>', .05 * wave(u, 1, -.2), .045 + .045 * wave(u, 1, .1), .04 * wave(u, 1, .2))
        for k, p in (('R', -.45), ('L', -.05)): add(ch, 'hand' + k, -10 + 14 * wave(u, 1, p), 0, 0); add(ch, 'fing' + k, -6 + 14 * wave(u, 1, p - .1), 0, 0)
    C.append(Clip('idle', 3.0, [(0, rest)], True, sway, base=rest))

    def wade(k, lean, hz, hy, amp):
        def body(u, ch):
            add(ch, 'hips@', -.045 * k * wave(u, 1, .02), -.025 * k - .022 * k * wave(u, 2, .10), .02 * k * wave(u, 2, .3)); add(ch, 'hips', lean + 3 * wave(u, 2, .2), 9 * k * wave(u, 1, .25), 5 * k * wave(u, 1, .02))
            add(ch, 'spine', lean * .3, -4 * k * wave(u, 1, .25), 0); add(ch, 'chest', lean * .2 + 2 * wave(u, 2, .1), -6 * k * wave(u, 1, .25), -3 * k * wave(u, 1, .0))
            add(ch, 'neck', -lean * .7, 0, 0); add(ch, 'head', -lean * .7 + 3 * wave(u, 2, .0), 5 * wave(u, 1, .1), -4 * wave(u, 1, .05))
            s = wave(u, 1, .22)
            ch['handR>'] = HR + V(.03 * s, hy + .05 * wave(u, 2, .3) + .04 * s, hz + amp * s); ch['handL>'] = HL + V(.03 * s, hy + .05 * wave(u, 2, .55) - .04 * s, hz - amp * s)
            for q, p in (('R', 0), ('L', .5)): add(ch, 'hand' + q, -14 * k + 12 * wave(u, 1, p), 0, 0); add(ch, 'fing' + q, 16 * wave(u, 1, p - .15), 0, 0)
        return body
    f, v = stride(1.13, .60, .60, .10, {'footL': 0, 'footR': .5}, (26, -10), 18, .02, wade(1, 4, .04, .06, .10)); C.append(Clip('walk', 1.13, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.70, .80, .48, .20, {'footL': 0, 'footR': .5}, (44, -10), 26, .03, wade(1.5, 13, .22, .28, .17)); C.append(Clip('run', .70, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [
        (0, rest), (.07, {'hips@': (0, -.03, -.06), 'hips': (-5, 8, 3), 'spine': (-9, 7, 0), 'chest': (-13, 12, 4), 'neck': (-10, 0, 0), 'head': (-18, -12, 10), 'handR>': HR + V(-.14, .16, -.02), 'handL>': HL + V(.12, .10, .06)}),
        (.17, {'hips@': (0, -.03, -.03), 'chest': (4, 2, 0), 'spine': (2, 2, 0), 'head': (14, 4, -4), 'neck': (6, 0, 0), 'handR>': HR + V(-.08, .06, .06)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [
        (0, rest), (.08, {'head': (14, 0, 0), 'hips@': (0, -.03, 0)}),
        (.21, {'hips@': (0, .03, -.03), 'spine': (-9, 0, 0), 'chest': (-12, 0, 0), 'neck': (-24, 0, 0), 'head': (-34, 0, 8), 'handR>': HR + V(-.10, .22, -.06), 'handL>': HL + V(.10, .22, -.06), 'handR': (-30, 0, 0), 'handL': (-30, 0, 0), 'fingR': (-20, 0, 0), 'fingL': (-20, 0, 0)}),
        (.42, {'hips@': (0, .025, -.025), 'spine': (-8, 0, 0), 'chest': (-10, 0, 0), 'neck': (-20, 0, 0), 'head': (-30, 0, 12), 'handR>': HR + V(-.09, .20, .02), 'handL>': HL + V(.09, .20, .02)}), (.6, rest)], base=rest))
    # one arm comes up out of the water, a long way round, and rakes
    C.append(Clip('attack', .9, [
        (0, rest),
        (.20, {'hips@': (-.03, -.05, -.05), 'hips': (2, -14, -2), 'chest': (-6, -14, -4), 'handR>': (-.62, .95, .05), 'handR^': (-.8, -.3, -.6), 'handL>': HL + V(.02, .04, .04)}),
        (.36, {'hips@': (-.05, .03, -.10), 'hips': (-6, -20, -4), 'spine': (-10, -14, -4), 'chest': (-14, -20, -6), 'neck': (-14, 14, 0), 'head': (-20, 24, 4), 'handR>': (-.66, 1.56, .10), 'handR^': (-1, -.2, -.2), 'handR': (-34, 0, 0), 'fingR': (-26, 0, 0), 'footL%': (0, 0, 0, 0, 0)}),
        (.42, {'handR>': (-.62, 1.60, .20), 'footL%': (0, .06, .08, -4, 0)}),
        (.50, {'hips@': (.03, -.10, .10), 'hips': (14, 14, 3), 'spine': (10, 10, 2), 'chest': (12, 16, 4), 'neck': (-10, -8, 0), 'head': (-14, -10, 0), 'handR>': (-.16, .80, .98), 'handR^': (-1, .1, -.1), 'handR': (10, 0, 0), 'fingR': (6, 0, 0), 'footL%': (0, 0, .24, 0, 0)}),
        (.59, {'hips@': (.05, -.13, .12), 'hips': (17, 24, 4), 'spine': (13, 14, 3), 'chest': (16, 24, 5), 'neck': (-2, -14, 0), 'head': (0, -16, 0), 'handR>': (.30, .46, .72), 'fingR': (30, 0, 0)}),
        (.70, {'hips@': (.04, -.11, .10), 'hips': (14, 18, 3), 'chest': (13, 18, 4), 'handR>': (.18, .48, .60), 'footL%': (0, 0, .24, 0, 0)}),
        (.80, {'footL%': (0, .05, .10, 8, 0)}), (.90, rest)], base=rest, contact=.5))
    # both arms open as far as they go, and shut; and do not open again until the clip does
    shut = {'hips@': (0, -.19, .24), 'hips': (24, 0, 0), 'spine': (12, 0, 0), 'chest': (10, 0, 0), 'neck': (-14, 0, 0), 'head': (-20, 0, 6), 'handR>': (.10, .80, 1.00), 'handL>': (-.08, .68, .98), 'handR^': (-1, .3, .2), 'handL^': (1, .3, .2), 'handR': (0, 34, 0), 'handL': (0, -34, 0), 'fingR': (0, 40, 0), 'fingL': (0, -40, 0),
            'footL%': (0, 0, .40, 0, 0), 'footR%': (0, .02, -.16, 34, 0)}
    C.append(Clip('attack2', 1.0, [
        (0, rest),
        (.22, {'hips@': (0, -.16, -.14), 'hips': (8, 0, 0), 'spine': (4, 0, 0), 'chest': (0, 0, 0), 'neck': (-14, 0, 0), 'head': (-18, 0, 0), 'handR>': (-.70, .72, .30), 'handL>': (.70, .72, .30), 'handR^': (-.6, .3, -1), 'handL^': (.6, .3, -1), 'handR': (-10, -20, 0), 'handL': (-10, 20, 0), 'fingR': (-10, -10, 0), 'fingL': (-10, 10, 0)}),
        (.34, {'hips@': (0, -.19, -.16), 'hips': (6, 0, 0), 'handR>': (-.78, .84, .30), 'handL>': (.78, .84, .30), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.44, {'footL%': (0, .14, .20, 6, 0), 'handR>': (-.68, .90, .68), 'handL>': (.68, .84, .68)}),
        (.55, {**shut, 'handR>': (-.10, .82, 1.06), 'handL>': (.10, .72, 1.04), 'handR': (0, 12, 0), 'handL': (0, -12, 0), 'fingR': (0, 10, 0), 'fingL': (0, -10, 0)}),
        (.62, {**shut}), (.70, {'hips@': (0, -.24, .18), 'hips': (20, 3, 0), 'handR>': (.10, .76, .86), 'handL>': (-.08, .64, .84)}),
        (.80, {**shut, 'hips@': (0, -.21, .18), 'handR>': (.08, .78, .88), 'handL>': (-.06, .66, .86)}), (.90, {'footL%': (0, .06, .16, 8, 0), 'footR%': (0, .02, -.05, 10, 0)}), (1.0, rest)], base=rest, contact=.55))
    hold = {**rest, **shut, 'hips@': (0, -.21, .18), 'handR>': (.08, .78, .86), 'handL>': (-.06, .66, .84)}
    def tug(t, ch):
        add(ch, 'hips@', .02 * wave(t), -.02 - .02 * wave(t, 2), -.05 + .05 * wave(t, 2, .2)); add(ch, 'chest', 3 * wave(t, 2, .1), 5 * wave(t), 4 * wave(t, 1, .1)); add(ch, 'head', 6 * wave(t, 2, .3), -8 * wave(t), 6 * wave(t, 1, .2))
        for k in ('handR>', 'handL>'): add(ch, k, .02 * wave(t), -.03 * wave(t, 2, .1), -.05 + .05 * wave(t, 2, .2))
    C.append(Clip('stuck', 1.0, [(0, hold)], True, tug, base=hold))

    down = {'hips@': (.03, -.56, -.02), 'hips': (62, 6, 4), 'spine': (12, 0, 0), 'chest': (4, 6, 0), 'neck': (-2, 0, 0), 'head': (-10, 22, 14), 'handR>': (-.34, .10, 1.02), 'handL>': (.44, .10, .74), 'handR^': (-1, .7, -.2), 'handL^': (1, .7, -.2), 'handR': (0, 0, 0), 'handL': (0, 0, 0), 'handR!': (-46, 0, 0), 'handL!': (-46, 14, 0), 'fingR': (0, 0, 0), 'fingL': (0, 0, 0),
            'footL%': (.04, .05, -.52, 80, 0), 'footR%': (-.05, .05, -.44, 76, 0)}
    C.append(Clip('death', 1.5, [
        (0, {**rest, 'handR!': (0, 0, 0), 'handL!': (0, 0, 0)}),
        (.10, {'hips@': (0, -.02, -.05), 'hips': (-6, 6, 2), 'spine': (-9, 4, 0), 'chest': (-12, 6, 4), 'neck': (-14, 0, 0), 'head': (-20, -8, 10), 'handR>': HR + V(-.14, .22, 0), 'handL>': HL + V(.14, .26, .0)}),
        (.24, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.03)}),
        (.54, {'hips@': (0, -.38, .0), 'hips': (10, 4, 0), 'spine': (4, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (8, 0, 4), 'handR>': (-.44, .52, .40), 'handL>': (.46, .56, .36), 'footL%': (.02, .05, -.36, 70, 0), 'footR%': (-.03, .05, -.30, 66, 0), 'handR!': (-20, 0, 0), 'handL!': (-20, 0, 0)}),
        (.66, {'hips@': (0, -.37, .02), 'hips': (14, 4, 0), 'head': (16, 0, 6)}),
        (1.08, {**down, 'head': (0, 16, 10)}), (1.2, {'hips@': (.03, -.54, -.02), 'chest': (1, 6, 0)}), (1.5, down)], base=rest))
    # up through the surface: a hand, a second hand, the candle, and then the whole weight of the coat
    under = {'hips@': (0, -1.62, -.05), 'hips': (-8, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 0), 'neck': (-10, 0, 0), 'head': (-10, 0, 0), 'handR>': (-.30, -.55, .32), 'handL>': (.30, -.62, .32), 'handR^': (-1, -.2, -.3), 'handL^': (1, -.2, -.3), 'handR!': (0, 0, 0), 'handL!': (0, 0, 0),
             'footL%': (0, -1.62, 0, 30, 0), 'footR%': (0, -1.62, 0, 30, 0)}
    C.append(Clip('rise', 1.2, [
        (0, under),
        (.16, {'hips@': (0, -1.36, -.05), 'handR>': (-.26, .26, .40), 'handR!': (-50, 0, 0), 'handL>': (.30, -.40, .34)}),
        (.27, {'handR>': (-.32, .10, .60), 'handR!': (-40, 0, 0), 'handR^': (-1, .7, -.3), 'handL>': (.30, .22, .40), 'handL!': (-50, 0, 0)}),
        (.38, {'hips@': (0, -1.02, -.05), 'hips': (6, 0, 0), 'handL>': (.34, .10, .58), 'handL!': (-40, 0, 0), 'handL^': (1, .7, -.3), 'neck': (-14, 0, 0), 'head': (-30, 0, 0), 'footL%': (0, -1.05, 0, 20, 0), 'footR%': (0, -1.05, 0, 20, 0)}),
        (.60, {'hips@': (0, -.52, -.10), 'hips': (32, 0, 3), 'spine': (12, 0, 0), 'chest': (6, 0, 0), 'neck': (-16, 0, 0), 'head': (-22, 0, 8), 'handR>': (-.35, .10, .60), 'handL>': (.35, .10, .58), 'footL%': (0, -.50, -.10, 30, 0), 'footR%': (0, -.50, -.10, 30, 0)}),
        (.74, {'hips@': (.03, -.40, -.04), 'hips': (36, 0, 0), 'spine': (12, 0, 0), 'handL>': (.36, .10, .60), 'handR>': (-.35, .11, .62), 'footL%': (0, .06, .04, 4, 0), 'footR%': (-.03, .03, -.30, 60, 0)}),
        (.82, {'footL%': (0, 0, .10, 0, 0)}),
        (.95, {'hips@': (.04, -.16, .03), 'hips': (18, -5, 4), 'spine': (4, 0, 0), 'chest': (-2, 0, 0), 'neck': (-8, 0, 0), 'head': (-14, 0, -6), 'handR>': HR + V(-.06, .02, .10), 'handL>': HL + V(.04, .10, .06), 'handR!': (-20, 0, 0), 'handL!': (-20, 0, 0), 'footR%': (0, .06, -.08, 26, 0)}),
        (1.06, {'footR%': (0, 0, 0, 0, 0), 'footL%': (0, .01, .05, 0, 0), 'hips@': (.02, -.04, .01), 'hips': (2, 0, 0)}), (1.2, {**rest, 'handR!': (0, 0, 0), 'handL!': (0, 0, 0)})], base=rest))
    # sits down in it and lets the arms float: somebody has opened the last sluice
    sit = {'hips@': (0, -.66, -.14), 'hips': (-14, 0, 0), 'spine': (8, 0, 0), 'chest': (2, 0, 0), 'neck': (-6, 0, 0), 'head': (-14, 8, 6), 'handR>': (-.52, .22, .36), 'handL>': (.52, .22, .36), 'handR^': (-1, .3, -.6), 'handL^': (1, .3, -.6), 'handR!': (-74, 0, 0), 'handL!': (-74, 0, 0), 'footL%': (.04, .05, .46, -46, 6), 'footR%': (-.05, .05, .40, -42, -10)}
    C.append(Clip('sit', 1.6, [
        (0, {**rest, 'handR!': (0, 0, 0), 'handL!': (0, 0, 0)}), (.24, {'spine': (-5, 0, 0), 'chest': (-7, 0, 0), 'neck': (-14, 0, 0), 'head': (-18, 0, 6)}),
        (.42, {'hips@': (0, -.08, -.04), 'hips': (6, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (.60, {'footL%': (.01, .05, .10, -10, 0)}),
        (.86, {'hips@': (0, -.42, -.15), 'hips': (14, 0, 0), 'spine': (10, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (4, 0, 0), 'handR>': (-.50, .24, .20), 'handL>': (.50, .24, .20), 'footL%': (.01, 0, .22, 0, 2), 'footR%': (-.02, 0, .12, 0, -4), 'handR!': (-50, 0, 0), 'handL!': (-50, 0, 0)}),
        (1.14, {**sit, 'head': (4, 4, 4), 'footL%': (.02, .04, .40, -28, 5), 'footR%': (-.04, .03, .32, -24, -8)}), (1.6, sit)], base=rest))
    return C


# ---------------------------------------------------------------- the Eelwife

def eelwife(rig):
    HR, HL = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    PR, PL = (-1, -.4, -.4), (1, -.4, -.4)
    rest = {**STILL, 'chest': (3, 0, 0), 'neck': (4, 0, 0), 'head': (6, 0, 0), 'handR>': HR, 'handL>': HL, 'handR^': PR, 'handL^': PL, 'handR': (0, 0, 0), 'handL': (0, 0, 0)}
    HERE_, GONE = {'free': 0, 'lie': (-.36, 1.0, .4)}, {'free': 1, 'lie': (-.30, -2.5, .4)}
    SHOULDER = V(-.30, 1.33, .28)      # where the next net comes from
    C = []

    def weigh(t, ch):   # hefts the net, and the basket answers
        u = t / 3.0
        add(ch, 'hips@', .022 * wave(u), -.008 + .006 * wave(u, 2, .1), 0); add(ch, 'hips', 0, 2 * wave(u), 2.2 * wave(u, 1, .02)); add(ch, 'chest', 1.5 * wave(u, 2), -1 * wave(u), -1.5 * wave(u, 1, -.05)); add(ch, 'head', 3 * wave(u, 2, .1), 14 * wave(u, 1, .12), 4 * wave(u, 1, -.1))
        h = max(0, wave(u, 2, .30)); add(ch, 'handR>', -.02, .07 * h, .02 * h); add(ch, 'handL>', 0, .015 * wave(u, 1, .3), 0)
    C.append(Clip('idle', 3.0, [(0, rest)], True, weigh, base=rest))

    def waddle(k, lean):
        def body(u, ch):
            add(ch, 'hips@', -.05 * k * wave(u, 1, .02), -.02 - .022 * k * wave(u, 2, .1), 0); add(ch, 'hips', lean, 6 * k * wave(u, 1, .25), 7 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .4, -4 * k * wave(u, 1, .25), -2 * k * wave(u, 1, .02))
            add(ch, 'chest', lean * .3 + 1.5 * wave(u, 2, .1), -3 * k * wave(u, 1, .25), -3 * k * wave(u, 1, -.03)); add(ch, 'head', -lean * 1.1, 0, -3 * k * wave(u, 1, .05))
            add(ch, 'handR>', -.03 * k, .02 * wave(u, 2, .2) + .03 * (k - 1), .05 * k * wave(u, 1, .25)); add(ch, 'handL>', .03 * k, .02 * wave(u, 2, .3) + .03 * (k - 1), -.05 * k * wave(u, 1, .25))
        return body
    f, v = stride(.98, .62, .60, .07, {'footL': 0, 'footR': .5}, (18, -12), 18, .02, waddle(1, 3)); C.append(Clip('walk', .98, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.60, .74, .50, .13, {'footL': 0, 'footR': .5}, (34, -12), 26, .02, waddle(1.4, 9)); C.append(Clip('run', .60, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [
        (0, rest), (.07, {'hips@': (0, -.03, -.05), 'hips': (-4, 6, 3), 'spine': (-6, 6, 2), 'chest': (-8, 12, 4), 'neck': (-8, 0, 0), 'head': (-14, 0, 10), 'handL>': HL + V(.10, .14, .04), 'handR>': HR + V(-.10, .10, -.04)}),
        (.18, {'hips@': (0, -.03, -.02), 'chest': (6, 2, 0), 'head': (16, 0, -3), 'handL>': HL + V(.03, .03, .02)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [
        (0, rest), (.09, {'head': (14, 0, 0), 'hips@': (0, -.02, 0)}),
        (.23, {'hips@': (0, .02, -.03), 'spine': (-4, 0, 0), 'chest': (-6, 0, 4), 'neck': (-8, 0, 0), 'head': (-14, 0, -8), 'handR>': HR + V(-.08, .22, -.02), 'handL>': HL + V(.04, .06, .02)}),
        (.42, {'hips@': (0, .015, -.025), 'chest': (-5, 0, 3), 'head': (-12, 0, -10), 'handR>': HR + V(-.08, .20, -.02)}), (.6, rest)], base=rest))
    # swings it low behind her, once over the scarf, and lets it open
    C.append(Clip('attack', 1.2, [
        (0, {**rest, **HERE_}),
        (.16, {'handR>': (-.44, .98, .30), 'hips@': (.0, -.05, .0), 'hips': (4, -8, 0), 'chest': (6, -8, 0)}),
        (.34, {'handR>': (-.70, 1.02, -.20), 'handR^': (-.8, -.2, -.8), 'hips@': (-.05, -.08, -.06), 'hips': (2, -22, -3), 'spine': (0, -14, -2), 'chest': (-2, -24, -6), 'neck': (0, 22, 0), 'head': (0, 32, 0), 'handL>': (.26, 1.12, .52), 'handL^': PL, 'footL%': (0, 0, 0, 0, 0)}),
        (.46, {'handR>': (-.62, 1.66, -.16), 'handR^': (-1, -.2, -.3), 'hips@': (-.05, -.02, -.08), 'chest': (-9, -22, -6), 'footL%': (0, .05, .06, 0, 0)}),
        (.54, {'handR>': (-.40, 1.83, .18), 'handR^': (-1, -.2, .1)}),
        (.60, {**HERE_, 'handR>': (-.22, 1.56, .62), 'hips@': (.03, -.06, .10), 'hips': (9, 12, 2), 'spine': (7, 10, 2), 'chest': (10, 18, 3), 'neck': (-6, -12, 0), 'head': (-10, -16, 0), 'handL>': (.44, 1.02, .28), 'footL%': (0, 0, .22, 0, 0)}),
        (.634, {'free': 1, 'lie': (-.12, 1.30, 1.10)}), (.70, {'free': 1, 'lie': (0, .95, 1.95), 'handR>': (.02, 1.20, .66), 'hips@': (.04, -.08, .12), 'hips': (12, 18, 3), 'spine': (9, 14, 2), 'chest': (12, 24, 4), 'head': (-6, -18, 0)}), (.734, GONE),
        (.84, {'handR>': (.0, 1.12, .60), 'hips@': (.03, -.06, .10), 'footL%': (0, 0, .22, 0, 0), 'head': (0, -6, 0)}),
        (.98, {**GONE, 'handR>': SHOULDER, 'handR^': (-1, -.5, .2), 'hips@': (0, -.03, .02), 'hips': (2, 0, 0), 'spine': (0, 0, 0), 'chest': (2, 4, 0), 'neck': (4, 0, 0), 'head': (8, -14, 0), 'footL%': (0, .04, .06, 6, 0), 'handL>': HL}),
        (1.0, GONE), (1.034, HERE_), (1.2, {**rest, **HERE_})], base=rest, contact=.6))
    # hand over hand: whoever it is, they are coming up
    def haul(a, b, lean, back):
        return {'handR>': a, 'handL>': b, 'hips@': (0, -.10, back), 'hips': (lean, 0, 0), 'spine': (lean * .6, 0, 0), 'chest': (lean * .8, 0, 0)}
    far, near = V(-.10, 1.06, .72), V(-.28, 1.10, .22)
    C.append(Clip('attack2', 1.2, [
        (0, {**rest, **GONE}),
        (.16, {**haul(far, M(near) + (0, 0, .1), 14, .06), 'head': (-14, 0, 0), 'footL%': (0, .04, .10, 0, 0)}), (.22, {'footL%': (0, 0, .20, 0, 0)}),
        (.42, {**haul(near + (-.04, .06, -.06), M(far) + (0, 0, .0), -10, -.10), 'head': (4, -6, 0), 'chest': (-8, -12, 0)}),
        (.52, {**haul(near + (.06, -.02, .20), M(far) + (0, .02, .0), -2, -.04)}),
        (.62, {**haul(far + (0, .02, .02), M(far) + (-.02, -.04, -.10), 6, .04), 'chest': (6, 0, 0)}),
        (.82, {**haul(far + (0, .03, 0), M(near) + (.04, .06, -.06), -12, -.13), 'head': (4, 6, 0), 'chest': (-10, 12, 0), 'footL%': (0, 0, .20, 0, 0)}),
        (.92, {'footL%': (0, .04, .08, 6, 0)}),
        (1.0, {**GONE, 'handR>': SHOULDER, 'handR^': (-1, -.5, .2), 'hips@': (0, -.03, .0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (2, 4, 0), 'head': (8, -14, 0), 'handL>': HL, 'footL%': (0, 0, 0, 0, 0)}),
        (1.034, HERE_), (1.2, {**rest, **HERE_})], base=rest, contact=.42))
    down = {'hips@': (0, -.52, -.12), 'hips': (20, 0, 0), 'spine': (18, 0, 3), 'chest': (20, 0, 5), 'neck': (14, 0, 0), 'head': (18, 6, -8), 'handR>': (-.44, .16, .50), 'handL>': (.44, .16, .46), 'handR^': (-1, .3, -.3), 'handL^': (1, .3, -.3), 'footL%': (.03, .05, -.36, 74, 0), 'footR%': (-.03, .05, -.32, 72, 0), 'free': 1, 'lie': (-.52, .10, .72)}
    C.append(Clip('death', 1.5, [
        (0, {**rest, 'free': 0, 'lie': (-.36, 1.0, .4)}), (.10, {'hips@': (0, -.02, -.05), 'hips': (-5, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 4), 'neck': (-8, 0, 0), 'head': (-16, 0, 10), 'handR>': HR + V(-.12, .16, 0), 'handL>': HL + V(.12, .16, 0)}),
        (.26, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.03), 'free': 0, 'lie': (-.50, .70, .60)}),
        (.60, {'hips@': (0, -.42, .0), 'hips': (8, 0, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 2), 'neck': (6, 0, 0), 'head': (10, 0, 0), 'handR>': (-.46, .40, .42), 'handL>': (.46, .42, .36), 'footL%': (.02, .05, -.32, 70, 0), 'footR%': (-.02, .05, -.28, 68, 0), 'free': 1, 'lie': (-.52, .14, .68)}),
        (.74, {'hips@': (0, -.41, .0), 'chest': (10, 0, 2)}), (1.16, {**down, 'head': (10, 4, -4)}), (1.26, {'chest': (18, 0, 5)}), (1.5, down)], base=rest))
    C.append(Clip('sit', 1.6, [
        (0, {**rest, 'free': 0, 'lie': (-.36, 1.0, .4)}), (.24, {'neck': (-6, 0, 0), 'head': (-12, 0, 6)}), (.40, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.10, -.02), 'free': 0, 'lie': (-.50, .60, .60)}),
        (.90, {'hips@': (0, -.42, .0), 'hips': (8, 0, 0), 'spine': (8, 0, 0), 'chest': (6, 0, 0), 'head': (12, 0, 0), 'handR>': (-.40, .52, .40), 'handL>': (.40, .56, .36), 'footL%': (.02, .05, -.32, 70, 0), 'footR%': (-.02, .05, -.30, 70, 0), 'free': 1, 'lie': (-.50, .12, .62)}),
        (1.6, {**down, 'hips@': (0, -.50, -.10), 'hips': (4, 0, 0), 'spine': (4, 0, 0), 'chest': (4, 0, 0), 'neck': (2, 0, 0), 'head': (-4, 0, 5), 'handR>': (-.22, .56, .32), 'handL>': (.22, .56, .32), 'lie': (-.50, .10, .62)})], base=rest))
    return C


# ---------------------------------------------------------------- the Lockman

def lockman(rig):
    PR, PL = (-1, -.4, -.7), (1, -.4, -.7)
    HL0 = V(.62, 1.20, .30)
    pole = lambda r, d, b, hold=1, slide=-.52, **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, 'holdL': hold, 'slide': slide, **k}
    stand = pole((-.62, 1.37, .40), (.03, 1, .05), (1, 0, .3), 0, **{'handL>': HL0})
    rest = {**STILL, 'chest': (2, 0, 0), 'handR^': PR, 'handL^': PL, 'handL': (0, 0, 0), 'free': 0, 'lie': (0, 1, 0), **stand}
    C = []
    # leans on it, and feels for the bottom with it once
    C.append(Clip('idle', 3.6, [
        (0, {**rest, 'hips@': (-.02, 0, 0), 'hips': (0, 3, 1.5), 'head': (6, -10, 0)}),
        (.9, {'hips@': (-.045, -.02, .02), 'hips': (3, 5, 3), 'chest': (4, 4, 2), 'head': (12, -16, -3), 'gripR': (-.62, 1.37, .42)}),
        (1.7, {'hips@': (.0, .0, 0), 'hips': (0, 0, 0), 'chest': (0, 0, 0), 'head': (2, 8, 2), 'gripR': (-.62, 1.45, .42), 'shaft': unit(V(.06, 1, -.03))}),
        (2.2, {'gripR': (-.61, 1.52, .48), 'shaft': unit(V(.07, 1, -.08)), 'chest': (-2, -4, 0), 'head': (4, 16, 3)}),
        (2.5, {'gripR': (-.61, 1.35, .48), 'shaft': unit(V(.07, 1, -.08)), 'hips@': (-.03, -.03, .02), 'chest': (5, 2, 1), 'head': (14, 10, 0)}),
        (3.0, {'gripR': (-.62, 1.37, .43), 'hips@': (-.03, -.015, .01), 'head': (8, 0, 0)}), (3.6, {**rest, 'hips@': (-.02, 0, 0), 'hips': (0, 3, 1.5), 'head': (6, -10, 0)})], True, base=rest))
    CARRY = pole((-.46, 1.28, .46), (.30, .36, .88), (.3, -1, 0), 0)

    def tramp(k, lean):
        def body(u, ch):
            add(ch, 'hips@', -.07 * k * wave(u, 1, .02), -.04 - .035 * k * wave(u, 2, .10), 0); add(ch, 'hips', lean, 7 * k * wave(u, 1, .25), 4 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .5, -4 * k * wave(u, 1, .25), 0)
            add(ch, 'chest', lean * .5 + 2 * k * wave(u, 2, 0), -5 * k * wave(u, 1, .22), 2.5 * k * wave(u, 1, -.05)); add(ch, 'head', -lean + 2 * wave(u, 2, .1), 2 * wave(u, 1, .2), -3 * wave(u, 1, -.05))
            ch['gripR'] = CARRY['gripR'] + V(-.045 * k * wave(u, 1, .02), .025 * wave(u, 2, .2), .05 * k * wave(u, 1, .22)); ch['shaft'] = unit(V(.30 + .05 * k * wave(u, 1, .2), .36 + .03 * k * wave(u, 2, .15), .88))
            ch['handL>'] = V(.60, 1.20 + .04 * k * wave(u, 2, .1), .22 - .24 * k * wave(u, 1, .22))
        return body
    base = {**rest, **CARRY}
    f, v = stride(1.44, 1.08, .62, .12, {'footL': 0, 'footR': .5}, (20, -12), 20, .04, tramp(1, 5)); C.append(Clip('walk', 1.44, loop=True, extra=f, base=base, speed=v))
    f, v = stride(1.06, 1.16, .56, .17, {'footL': 0, 'footR': .5}, (28, -12), 24, .04, tramp(1.2, 10)); C.append(Clip('run', 1.06, loop=True, extra=f, base=base, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.07, {'hips@': (0, -.02, -.04), 'spine': (-3, 3, 0), 'chest': (-5, 6, 4), 'head': (-12, 0, 8), 'handL>': HL0 + V(.06, .10, .06)}), (.17, {'chest': (4, -1, -2), 'spine': (1, 0, 0), 'head': (8, 0, -4), 'hips@': (0, -.02, -.01)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [
        (0, rest), (.09, {'hips@': (0, -.04, .01), 'chest': (5, 0, 0), 'head': (10, 0, 0)}),
        (.24, {'hips@': (0, .02, -.03), 'spine': (-4, 0, 0), 'chest': (-7, -6, 0), 'head': (-14, 0, -6), 'gripR': (-.64, 1.50, .46), 'handL>': HL0 + V(.10, .18, .10)}),
        (.34, {'gripR': (-.64, 1.36, .46), 'chest': (-3, -4, 0)}), (.44, {'head': (-10, 0, 4), 'handL>': HL0 + V(.08, .14, .08)}), (.6, rest)], base=rest))

    # the long sweep. His hands hardly move; four metres away it is a wall
    def round_(a, dip, r, y=0.0):
        """Pole at `a` degrees from straight ahead (+ to his left), pointing down by `dip`, hook leading."""
        d = V(sin(rad(a)) * cos(rad(dip)), -sin(rad(dip)), cos(rad(a)) * cos(rad(dip)))
        return pole(r, d, V(cos(rad(a)), .12, -sin(rad(a))))
    C.append(Clip('attack', 1.5, [
        (0, rest),
        (.22, {**round_(-60, -34, (-.64, 1.44, .40)), 'handL^': (1, -.5, -.2), 'hips@': (.02, -.05, 0), 'hips': (2, -10, 0), 'chest': (2, -8, 0)}),
        (.50, {**round_(-118, -8, (-.62, 1.46, .24)), 'hips@': (-.08, -.10, -.06), 'hips': (0, -26, -3), 'spine': (-2, -18, -2), 'chest': (-3, -24, -5), 'neck': (0, 20, 0), 'head': (-2, 34, 0)}),
        (.62, {**round_(-124, -5, (-.62, 1.47, .20)), 'hips@': (-.09, -.10, -.07), 'hips': (0, -28, -3), 'chest': (-3, -27, -5), 'footL%': (0, 0, 0, 0, 0)}),
        (.70, {**round_(-84, 8, (-.62, 1.32, .52)), 'footL%': (0, .07, .16, 0, 4), 'hips': (4, -12, 0)}),
        (.80, {**round_(-4, 19, (-.10, 1.12, .84)), 'hips@': (.04, -.17, .10), 'hips': (9, 12, 2), 'spine': (8, 12, 2), 'chest': (10, 18, 0), 'neck': (-4, -8, 0), 'head': (-6, -12, 0), 'footL%': (0, 0, .28, 0, 10)}),
        (.90, {**round_(62, 15, (.24, 1.16, .74)), 'hips@': (.09, -.16, .10), 'hips': (8, 26, 3), 'spine': (7, 20, 3), 'chest': (8, 30, 4), 'neck': (0, -14, 0), 'head': (-2, -22, 0), 'footR%': (0, 0, 0, 14, 10)}),
        (1.02, {**round_(84, 9, (.22, 1.22, .66)), 'holdL': 0, 'handL>': (-.02, 1.34, .52), 'hips': (7, 26, 3), 'chest': (7, 28, 4)}),
        (1.14, {**round_(74, 4, (.18, 1.24, .66)), 'holdL': 0, 'handL>': (.30, 1.34, .50), 'hips': (6, 24, 2), 'spine': (5, 16, 2), 'chest': (6, 24, 2), 'footL%': (0, 0, .28, 0, 10), 'footR%': (0, 0, 0, 8, 6)}),
        (1.34, {**pole((-.42, 1.30, .56), (.18, .80, .56), (.9, 0, .1), 0), 'handL>': (.60, 1.22, .36), 'footL%': (0, .06, .10, 6, 4), 'hips': (3, 4, 0), 'chest': (3, 4, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0)}), (1.5, rest)], base=rest, contact=.80))
    # out over the water, down behind you, and home
    C.append(Clip('attack2', 1.7, [
        (0, rest),
        (.26, {**pole((-.44, 1.42, .40), (.10, .35, .92), (0, -1, .3), 1, -.30), 'hips@': (0, -.06, -.03), 'hips': (2, -12, 0), 'chest': (0, -12, 0)}),
        (.54, {**pole((-.46, 1.48, .14), (.06, .10, .99), (0, -1, 0), 1, -.26), 'hips@': (-.03, -.12, -.16), 'hips': (-4, -22, -2), 'spine': (-4, -14, -1), 'chest': (-5, -20, -3), 'neck': (0, 16, 0), 'head': (-2, 28, 0)}),
        (.66, {**pole((-.46, 1.49, .12), (.06, .10, .99), (0, -1, 0), 1, -.26), 'hips@': (-.03, -.13, -.18), 'footL%': (0, 0, 0, 0, 0)}),
        (.73, {'footL%': (0, .08, .22, 0, 0)}),
        (.80, {**pole((-.12, 1.42, .98), (.02, -.04, 1.0), (0, -1, 0)), 'hips@': (.03, -.22, .24), 'hips': (14, 14, 2), 'spine': (10, 10, 1), 'chest': (10, 14, 0), 'neck': (-8, -8, 0), 'head': (-14, -10, 0), 'footL%': (0, 0, .46, 0, 6), 'footR%': (0, .02, -.10, 26, 0)}),
        (.92, {**pole((-.12, 1.32, .98), (.02, -.27, .96), (0, -1, 0)), 'hips@': (.03, -.24, .25)}),
        (1.16, {**pole((-.42, 1.26, .30), (.10, -.26, .96), (0, -1, 0), 1, -.40), 'hips@': (-.02, -.20, -.16), 'hips': (-6, -12, 0), 'spine': (-4, -10, 0), 'chest': (-6, -14, -2), 'neck': (0, 10, 0), 'head': (4, 14, 0), 'footL%': (0, 0, .46, -10, 6), 'footR%': (0, 0, 0, 0, 0)}),
        (1.32, {**pole((-.44, 1.32, .16), (.12, -.24, .95), (0, -1, 0), 1, -.30), 'hips@': (-.03, -.20, -.22), 'chest': (-8, -18, -2)}),
        (1.44, {'footL%': (0, .06, .20, 0, 3)}),
        (1.55, {**pole((-.58, 1.36, .30), (.10, .66, .66), (.6, -.4, .3), 0), 'handL>': (.56, 1.24, .34), 'hips@': (0, -.06, -.04), 'hips': (0, -4, 0), 'spine': (0, 0, 0), 'chest': (0, -4, 0), 'head': (0, 0, 0), 'footL%': (0, 0, 0, 0, 0)}), (1.7, rest)], base=rest, contact=.80))
    # the hook has found something in the floor that will not come up
    E = V(.04, .02, 2.86)
    def tug(dip, side=0.0, **k):
        d = unit(V(side, -sin(rad(dip)), cos(rad(dip)))); return pole(E - d * 2.45, d, V(.25, -1, 0), **k)
    fixed = {'footL%': (0, 0, .28, 0, 6), 'footR%': (0, 0, -.06, 0, -8)}
    C.append(Clip('stuck', 1.0, [
        (0, {**tug(27), 'hips@': (0, -.18, .0), 'hips': (10, 4, 0), 'spine': (8, 0, 0), 'chest': (9, 0, 0), 'head': (4, 0, 0)}),
        (.16, {**tug(25), 'hips@': (0, -.22, .05), 'hips': (13, 4, 0), 'chest': (12, 0, 0), 'head': (8, 0, 0)}),
        (.36, {**tug(31, .04), 'hips@': (.02, -.19, -.13), 'hips': (2, 5, 0), 'spine': (0, 4, 0), 'chest': (-2, 8, 3), 'head': (-14, 0, 5)}),
        (.46, {**tug(31, .04), 'hips@': (.02, -.195, -.12), 'chest': (0, 8, 1)}), (.58, {**tug(27), 'hips@': (0, -.20, -.02), 'hips': (8, 3, 0), 'spine': (6, 0, 0), 'chest': (7, 0, 0), 'head': (6, 0, 0)}),
        (.78, {**tug(31, -.05), 'hips@': (-.03, -.19, -.12), 'hips': (3, 6, 0), 'spine': (0, 5, 0), 'chest': (-2, 8, -4), 'head': (-12, 0, -5)})], True, base={**rest, **fixed, 'head': (0, 0, 0)}))
    down = {'hips@': (0, -.66, -.14), 'hips': (16, 0, 2), 'spine': (20, 0, 2), 'chest': (24, 0, 4), 'neck': (12, 0, 0), 'head': (20, 4, 6), **pole((-.62, .24, .62), (.42, -.055, .90), (1, 0, -.4), 0), 'free': 1, 'lie': (-.62, .075, .66), 'handR^': (-1, .4, -.4), 'handL>': (.50, .26, .52), 'handL^': (1, .4, -.4), 'footL%': (.03, .05, -.48, 74, 0), 'footR%': (-.03, .05, -.42, 72, 0)}
    C.append(Clip('death', 1.7, [
        (0, rest), (.14, {'hips@': (0, -.02, -.06), 'hips': (-4, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 4), 'head': (-18, 0, 8), 'handL>': HL0 + V(.12, .22, .10)}),
        (.34, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.14, -.02), 'handL>': (.05, 1.30, .62), 'handL^': (1, -.3, -.2)}),
        (.72, {**pole((-.50, 1.18, .58), (.02, 1, .0), (1, 0, .3), 0), 'hips@': (0, -.56, .02), 'hips': (10, 0, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 0), 'neck': (4, 0, 0), 'head': (12, 0, 0), 'handL>': (-.36, .92, .56), 'free': 0, 'lie': (-.50, 1.18, .58), 'footL%': (.02, .05, -.42, 70, 0), 'footR%': (-.02, .05, -.36, 68, 0)}),
        (.94, {**pole((-.50, 1.10, .58), (.05, 1, .04), (1, 0, -.1), 0), 'hips@': (0, -.57, .0), 'free': 1, 'lie': (-.50, 1.14, .59), 'handL>': (.10, .84, .60), 'chest': (12, 0, 0)}),
        (1.12, {'lie': (-.54, .92, .62), 'shaft': unit(V(.28, .68, .68)), 'gripR': (-.56, .70, .60), 'handL>': (.44, .50, .54)}),
        (1.30, {**down, 'head': (12, 2, 3), 'shaft': unit(V(.42, -.055, .90))}), (1.38, {'shaft': unit(V(.42, .01, .90)), 'chest': (22, 0, 4)}), (1.46, {'shaft': unit(V(.42, -.055, .90))}), (1.7, down)], base=rest))
    C.append(Clip('sit', 1.7, [
        (0, rest), (.26, {'head': (-10, 0, 4), 'chest': (-3, 0, 0)}), (.44, {'hips@': (0, -.10, .0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (1.0, {**pole((-.50, 1.34, .56), (.0, 1, .02), (1, 0, .3), 0), 'hips@': (0, -.56, .0), 'hips': (8, 0, 0), 'spine': (6, 0, 0), 'chest': (6, 0, 0), 'head': (8, 0, 0), 'handL>': (.40, .70, .46), 'footL%': (.02, .05, -.42, 70, 0), 'footR%': (-.02, .05, -.38, 70, 0)}),
        (1.7, {**pole((-.44, 1.12, .52), (.0, 1, .02), (1, 0, .3), 0), 'hips@': (0, -.64, -.12), 'hips': (4, 0, 0), 'spine': (6, 0, 0), 'chest': (8, 0, -3), 'neck': (6, 0, 0), 'head': (14, -8, -8), 'handL>': (.30, .74, .40), 'footL%': (.03, .05, -.46, 76, 0), 'footR%': (-.03, .05, -.42, 76, 0)})], base=rest))
    return C


# ---------------------------------------------------------------- Hester

def hester(rig):
    PR, PL = (-1, -.5, -.6), (1, -.5, -.6)
    HIP = V(.47, 1.27, .13)                # her left hand on her hip, where it has always been
    KO, TB = 1.62, .52
    key = lambda r, d, b=(-1, 0, .1), hold=0, slide=-.36, **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, 'holdL': hold, 'slide': slide, **k}
    PLANT = V(-.60, 1.665, .40)
    stand = key(PLANT, (0, -1, .02), **{'handL>': HIP, 'handL^': (1, .1, -.45), 'handL!': (30, -60, 0), 'handL~': 1})
    on = {'free': 0, 'lie': PLANT, 'capoff': 0, 'capat': (0, 2.43, .02), 'cap': (0, 0, 0)}
    rest = {**STILL, 'hips@': (.03, 0, 0), 'hips': (0, -4, -2), 'chest': (0, 4, 2), 'jaw': (0, 0, 0), 'handR^': PR, **stand, **on}
    C = []

    def breathe(t, ch, T=3.0, k=1.0):
        u = t / T
        add(ch, 'hips@', .015 * k * wave(u), -.006 + .005 * wave(u, 2), 0); add(ch, 'spine', -1 * k * wave(u, 1, .2), 0, 0); add(ch, 'chest', -1.6 * k * wave(u, 1, .15), 1.5 * wave(u, 1, .1), 1 * wave(u)); add(ch, 'head', 2 * wave(u, 1, .0), 9 * k * wave(u, 1, .2), 2 * wave(u, 1, -.1))
    C.append(Clip('idle', 3.0, [(0, rest)], True, breathe, base=rest))
    SH = key((-.40, 1.66, .47), (-.12, .56, -.82), (-.5, -.8, -.4))     # over the shoulder, like a spade
    def walk(u, ch):
        add(ch, 'hips@', -.05 * wave(u, 1, .02), -.030 - .024 * wave(u, 2, .10), 0); add(ch, 'hips', 5, 8 * wave(u, 1, .25), 3.5 * wave(u, 1, .02)); add(ch, 'spine', 2, -6 * wave(u, 1, .25), 0); add(ch, 'chest', 2 + 1.2 * wave(u, 2), -6 * wave(u, 1, .24), -2 * wave(u)); add(ch, 'head', -5 + 1.5 * wave(u, 2, .1), 4 * wave(u, 1, .22), 0)
        ch['gripR'] = SH['gripR'] + V(-.03 * wave(u, 1, .02), .02 * wave(u, 2, .15), .02 * wave(u, 1, .2)); ch['shaft'] = unit(V(-.12, .56 + .03 * wave(u, 2, .1), -.82))
        ch['handL>'] = V(.60, 1.27 + .03 * wave(u, 2, .1), .16 - .26 * wave(u, 1, .22)); ch['handL^'] = V(1, .1, -.7); ch['handL~'] = V(0)
    f, v = stride(1.32, 1.08, .60, .09, {'footL': 0, 'footR': .5}, (22, -14), 22, .05, walk); C.append(Clip('walk', 1.32, loop=True, extra=f, base={**rest, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'chest': (0, 0, 0), **SH, 'handL!': (0, 0, 0)}, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (.03, -.02, -.06), 'spine': (-4, 4, 0), 'chest': (-6, 10, 3), 'neck': (-6, 0, 0), 'head': (-14, -8, 8), 'jaw': (12, 0, 0)}), (.16, {'chest': (4, 3, 1), 'head': (8, 2, -2), 'hips@': (.03, -.02, -.02), 'neck': (3, 0, 0)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.10, {'head': (10, 14, 0)}), (.28, {'hips@': (.02, .015, -.03), 'chest': (-5, -6, 0), 'neck': (-5, 0, 0), 'head': (-10, -6, 0), 'gripR': PLANT + V(0, .13, .02), 'jaw': (8, 0, 0)}), (.38, {'gripR': PLANT + V(0, .0, .02), 'chest': (0, -2, 0)}), (.6, rest)], base=rest))

    def round_(a, dip, r, lead=1):
        d = V(sin(rad(a)) * cos(rad(dip)), -sin(rad(dip)), cos(rad(a)) * cos(rad(dip))); return key(r, d, V(cos(rad(a)) * lead, .15, -sin(rad(a)) * lead), 1)
    free_hand = {'handL~': 1, 'handL^': (1, -.4, -.4)}
    base = {**rest, 'handL!': (0, 0, 0), 'handL~': 1}
    calm = {k: x for k, x in rest.items() if k not in ('handL!', 'handL~')}      # the hand on the hip is only set in the poses that stand still
    rest2 = {**calm}
    base2 = {k: x for k, x in rest.items() if k not in ('handL!', 'handL~')}
    # she mows with it
    C.append(Clip('attack', 1.4, [
        (0, rest2),
        (.24, {**round_(-70, 24, (-.62, 1.52, .36)), 'holdL': 1, 'handL^': (1, -.5, -.2), 'hips@': (0, -.06, .0), 'hips': (4, -14, 0), 'spine': (4, -8, 0), 'chest': (4, -10, 0)}),
        (.52, {**round_(-128, -24, (-.60, 1.72, .16)), 'hips@': (-.08, -.03, -.10), 'hips': (-2, -28, -3), 'spine': (-3, -20, -2), 'chest': (-5, -28, -5), 'neck': (0, 24, 0), 'head': (-2, 40, 0), 'jaw': (6, 0, 0)}),
        (.62, {**round_(-136, -27, (-.60, 1.74, .12)), 'hips@': (-.09, -.03, -.11), 'hips': (-2, -30, -3), 'chest': (-5, -31, -5), 'footL%': (0, .02, .04, 0, 0)}),
        (.71, {**round_(-84, 4, (-.64, 1.42, .52)), 'footL%': (0, .07, .26, 0, 4), 'hips': (6, -10, 0), 'chest': (4, -8, 0)}),
        (.80, {**round_(-3, 26, (-.10, 1.20, .92)), 'hips@': (.05, -.20, .20), 'hips': (14, 12, 2), 'spine': (12, 12, 1), 'chest': (12, 18, 0), 'neck': (-6, -8, 0), 'head': (-10, -14, 0), 'footL%': (0, 0, .42, 0, 10), 'footR%': (0, .01, -.06, 20, 0), 'jaw': (18, 0, 0)}),
        (.89, {**round_(70, 20, (.28, 1.20, .80)), 'hips@': (.10, -.20, .20), 'hips': (12, 28, 3), 'spine': (10, 20, 3), 'chest': (9, 32, 4), 'neck': (0, -16, 0), 'head': (-4, -26, 0)}),
        (1.0, {**round_(102, 4, (.34, 1.28, .62)), 'hips': (9, 34, 3), 'chest': (6, 38, 4), 'jaw': (6, 0, 0)}),
        (1.14, {**round_(88, 6, (.20, 1.30, .66)), 'hips@': (.06, -.12, .12), 'hips': (6, 24, 2), 'spine': (5, 14, 2), 'chest': (5, 24, 2), 'footL%': (0, 0, .42, 0, 10), 'footR%': (0, 0, 0, 0, 0)}),
        (1.27, {**key((-.40, 1.52, .62), (.30, -.88, .35), (-.3, .1, 1), .4), 'footL%': (0, .05, .16, 6, 4), 'hips': (2, 4, 0), 'chest': (2, 4, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0)}), (1.4, rest2)], base=base2, contact=.80))
    # up with both hands, down through the floor, and a quarter turn: something under the room opens
    dn = lambda y, x=-.10, z=.62: V(x, y, z)
    C.append(Clip('attack2', 1.9, [
        (0, rest2),
        (.34, {**key((-.38, 1.62, .52), (.06, -1, .06), (-1, 0, .1), 1, .34), 'hips@': (0, -.08, .0), 'hips': (5, 0, 0), 'spine': (4, 0, 0), 'chest': (4, 0, 0), 'head': (12, 0, 0), 'handL^': (1, -.4, -.3)}),
        (.82, {**key(dn(2.34, -.08, .50), (0, -1, .10), (-1, 0, 0), 1, .34), 'hips@': (0, .05, -.10), 'hips': (-7, 0, 0), 'spine': (-7, 0, 0), 'chest': (-10, 0, 0), 'neck': (-4, 0, 0), 'head': (-12, 0, 0), 'handR^': (-1, -.3, 0), 'handL^': (1, -.3, 0), 'footL%': (0, 0, 0, 16, 0), 'footR%': (0, 0, 0, 16, 0), 'jaw': (10, 0, 0)}),
        (.98, {**key(dn(2.38, -.08, .48), (0, -1, .10), (-1, 0, 0), 1, .34), 'hips@': (0, .06, -.11)}),
        (1.10, {**key(dn(1.46), (0, -1, .03), (-1, 0, 0), 1, .34), 'hips@': (0, -.26, .10), 'hips': (18, 0, 0), 'spine': (12, 0, 0), 'chest': (14, 0, 0), 'neck': (-4, 0, 0), 'head': (-6, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'jaw': (18, 0, 0)}),
        (1.18, {**key(dn(1.44), (0, -1, .03), (-1, 0, 0), 1, .34), 'hips@': (0, -.29, .11), 'hips': (20, 0, 0), 'head': (4, 0, 0)}),
        (1.46, {**key(dn(1.45), (0, -1, .03), (-.25, 0, 1), 1, .34), 'hips': (18, 9, 0), 'spine': (12, 5, 0), 'chest': (13, 6, 0), 'neck': (0, -5, 0), 'head': (4, -8, 0), 'jaw': (4, 0, 0)}),
        (1.60, {**key(dn(1.50), (0, -1, .03), (-.35, 0, 1), 1, .34), 'hips@': (0, -.20, .07), 'handL^': (1, -.4, -.3), 'handR^': PR}),
        (1.75, {**key((-.40, 1.72, .50), (.0, -1, .03), (-.9, 0, .5), .5, .34), 'hips@': (.01, -.05, .02), 'hips': (4, 4, 0), 'spine': (3, 2, 0), 'chest': (3, 4, 0), 'neck': (0, 0, 0), 'head': (2, 0, 0)}), (1.9, rest2)], base=base2, contact=1.10))
    # straight at you, as into a lock
    C.append(Clip('reach', 1.2, [
        (0, rest2),
        (.24, {**key((-.52, 1.46, .16), (.10, -.30, .95), (0, -1, 0), 1), 'hips@': (-.02, -.10, -.12), 'hips': (0, -20, 0), 'spine': (0, -14, 0), 'chest': (-2, -20, 0), 'neck': (0, 16, 0), 'head': (0, 32, 0), 'handL^': (1, -.6, -.3)}),
        (.46, {**key((-.54, 1.50, .04), (.12, -.16, .98), (0, -1, 0), 1), 'hips@': (-.03, -.12, -.20), 'hips': (-3, -25, 0), 'chest': (-4, -25, 0), 'footL%': (0, .05, .10, 0, 0)}),
        (.60, {**key((-.14, 1.38, 1.05), (.02, -.14, .99), (0, -1, 0), 1), 'hips@': (.04, -.22, .30), 'hips': (16, 14, 1), 'spine': (12, 10, 0), 'chest': (12, 14, 0), 'neck': (-10, -8, 0), 'head': (-14, -12, 0), 'footL%': (0, 0, .52, 0, 6), 'footR%': (0, .02, -.12, 32, 0), 'jaw': (18, 0, 0)}),
        (.74, {**key((-.14, 1.37, 1.04), (.02, -.14, .99), (-1, 0, 0), 1), 'hips@': (.04, -.22, .30)}),
        (.86, {**key((-.20, 1.40, .84), (.02, -.24, .96), (-1, 0, 0), 1), 'hips@': (.03, -.16, .18), 'hips': (10, 8, 0), 'spine': (8, 6, 0), 'chest': (8, 8, 0), 'footL%': (0, 0, .52, 0, 6), 'footR%': (0, .01, -.08, 18, 0), 'jaw': (4, 0, 0)}),
        (1.02, {**key((-.44, 1.58, .58), (.04, -.86, .46), (-1, 0, 0), .3), 'footL%': (0, .06, .20, 6, 3), 'footR%': (0, 0, 0, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0)}), (1.2, rest2)], base=base2, contact=.60))
    # the wheel's lever: it is above her, to her left, and it has always stuck
    C.append(Clip('snuffout', 2.0, [
        (0, rest2),
        (.30, {'head': (-6, 30, 0), 'neck': (-2, 14, 0), 'handL>': (.66, 1.50, .34), 'handL^': (1, -.3, -.5), 'chest': (0, 10, 0)}),
        (.66, {'handL>': (.50, 2.62, .46), 'handL^': (1, .1, -.3), 'handL': (0, 0, 0), 'hips@': (.07, .05, .0), 'hips': (-3, 6, -4), 'spine': (-5, 8, -5), 'chest': (-8, 14, -7), 'head': (-22, 26, 0), 'footL%': (0, 0, 0, 14, 0), 'footR%': (0, 0, 0, 18, 0)}),
        (.86, {'handL>': (.50, 2.66, .47), 'hips@': (.07, .06, .0)}),
        (1.02, {'handL>': (.51, 2.40, .52), 'hips@': (.08, -.08, .02), 'jaw': (12, 0, 0)}),
        (1.20, {'handL>': (.52, 1.42, .56), 'handL^': (1, .3, -.4), 'hips@': (.10, -.30, .06), 'hips': (14, 14, 3), 'spine': (10, 10, 3), 'chest': (14, 14, 6), 'neck': (0, 6, 0), 'head': (4, 10, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'jaw': (18, 0, 0)}),
        (1.32, {'handL>': (.52, 1.38, .56), 'hips@': (.10, -.32, .07)}), (1.52, {'handL>': (.54, 1.40, .52), 'hips@': (.08, -.24, .05), 'head': (-8, -4, 0), 'neck': (0, 0, 0), 'jaw': (2, 0, 0)}), (2.0, rest2)], base=base2, contact=1.20))
    # Wat!
    C.append(Clip('summon', 1.6, [
        (0, rest2),
        (.30, {'handL>': (.34, 1.76, .48), 'handL^': (1, -.6, 0), 'hips@': (.02, -.03, -.04), 'chest': (-2, -4, 0), 'head': (2, -8, 0)}),
        (.62, {'handL>': (.23, 2.12, .40), 'handL^': (1, -.5, .1), 'hips@': (.0, .02, -.12), 'hips': (-5, 0, 0), 'spine': (-6, 0, 0), 'chest': (-10, -6, 0), 'neck': (-4, 0, 0), 'head': (-14, -6, 0), 'jaw': (4, 0, 0)}),
        (.78, {'hips@': (.0, .02, -.13), 'chest': (-11, -6, 0)}),
        (.90, {'handL>': (.24, 2.02, .68), 'hips@': (.02, -.10, .12), 'hips': (10, 4, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 0), 'neck': (2, 0, 0), 'head': (-16, 0, 0), 'jaw': (30, 0, 0)}),
        (1.12, {'handL>': (.24, 2.01, .69), 'hips@': (.02, -.11, .13), 'head': (-15, 6, 3), 'jaw': (26, 0, 0)}), (1.26, {'jaw': (2, 0, 0), 'handL>': (.40, 1.80, .62), 'head': (-4, 10, 5)}), (1.6, rest2)], base=base2, contact=.90))

    def talk(t, ch):
        u = t / 2.4; breathe(t, ch, 2.4, .7); j = max(0, wave(u, 3)) * (.6 + .4 * wave(u, 1, .1)) + .6 * max(0, wave(u, 5, .2)) * max(0, -wave(u))
        ch['jaw'] = V(2 + 16 * j, 0, 0); add(ch, 'head', -2 * j + 2 * wave(u, 2), 5 * wave(u, 1, .3), 3 * wave(u, 1, .1)); add(ch, 'handL>', .03 * wave(u, 1, .1), .05 * wave(u, 2, -.1), .03 * wave(u))
    C.append(Clip('speak', 2.4, [(0, {**rest2, 'handL>': (.42, 1.50, .58), 'handL^': (1, -.4, -.4)})], True, talk, base=base2))

    # ---- the third part: no key, no cap, wet hair, and both arms out in front of her
    off = {'free': 1, 'lie': (0, -5, 0), 'capoff': 1, 'capat': (0, -5, 0), 'cap': (0, 0, 0), 'shaft': (0, -1, 0), 'bite': (-1, 0, 0), 'holdL': 0, 'slide': -.36}
    AR, AL = V(-.40, 1.34, .66), V(.36, 1.42, .62)
    bare = {**STILL, 'hips@': (0, -.06, 0), 'hips': (6, 0, 0), 'spine': (5, 0, 0), 'chest': (5, 0, 0), 'neck': (0, 0, 0), 'head': (-2, 0, 0), 'jaw': (3, 0, 0), 'handR^': (-1, -.4, -.4), 'handL^': (1, -.4, -.4), 'gripR': AR, 'handL>': AL, **off}

    def search(t, ch, T=2.4):   # feels along the water
        u = t / T
        breathe(t, ch, T, 1.4); add(ch, 'chest', 0, 6 * wave(u), 0); add(ch, 'head', 6 * wave(u, 1, .1), 12 * wave(u, 1, .05), 0); add(ch, 'gripR', .08 * wave(u, 1, .1), .06 * wave(u, 1, .35), .05 * wave(u, 1, .0)); add(ch, 'handL>', .08 * wave(u, 1, .0), .06 * wave(u, 1, -.15), -.05 * wave(u, 1, .1))
    C.append(Clip('circle', 2.4, [(0, bare)], True, search, base=bare))
    def rush(u, ch):
        add(ch, 'hips@', -.05 * wave(u, 1, .02), -.05 - .035 * wave(u, 2, .10), .03); add(ch, 'hips', 8 + 2 * wave(u, 2, .2), 11 * wave(u, 1, .25), 4 * wave(u, 1, .02)); add(ch, 'spine', 4, -8 * wave(u, 1, .25), 0); add(ch, 'chest', 2, -9 * wave(u, 1, .24), 0); add(ch, 'neck', -8, 0, 0); add(ch, 'head', -12 + 3 * wave(u, 2, .1), 5 * wave(u, 1, .2), 0)
        s = wave(u, 1, .22); ch['gripR'] = AR + V(.02, .06 + .06 * wave(u, 2, .2), .10 + .20 * s); ch['handL>'] = AL + V(-.02, .06 + .06 * wave(u, 2, .45), .10 - .20 * s)
    f, v = stride(.86, 1.16, .50, .16, {'footL': 0, 'footR': .5}, (34, -14), 28, .05, rush); C.append(Clip('run', .86, loop=True, extra=f, base=bare, speed=v))
    C.append(Clip('stuck', .3, [(0, bare), (.06, {'hips@': (0, -.08, -.06), 'spine': (-2, 4, 0), 'chest': (-4, 10, 3), 'neck': (-6, 0, 0), 'head': (-16, -8, 8), 'jaw': (12, 0, 0), 'gripR': AR + V(-.10, .08, -.10), 'handL>': AL + V(.08, .06, -.06)}), (.16, {'chest': (8, 2, 0), 'head': (8, 0, -2), 'neck': (3, 0, 0)}), (.3, bare)], base=bare))
    # right, left, right: not at you, at the water in front of you
    k0 = {**bare, 'hips@': (0, -.14, .06), 'hips': (12, 10, 0), 'spine': (9, 6, 0), 'chest': (9, 10, 0), 'neck': (-6, -6, 0), 'head': (-10, -8, 0), 'gripR': (-.52, 1.60, .36), 'handL>': (.26, 1.02, .78), 'footL%': (0, 0, .22, 0, 6), 'footR%': (0, .02, -.16, 24, -6), 'jaw': (14, 0, 0)}
    C.append(Clip('frenzy', .9, [
        (0, k0),
        (.17, {'gripR': (-.48, 2.36, .22), 'handR^': (-1, -.2, .1), 'handL>': (.46, 1.24, .44), 'hips@': (-.03, -.08, .0), 'hips': (6, -14, -2), 'spine': (2, -10, -2), 'chest': (-2, -16, -4), 'neck': (-4, 10, 0), 'head': (-10, 16, 0)}),
        (.30, {'gripR': (-.16, .92, 1.16), 'handR^': (-1, .1, .0), 'handL>': (.58, 1.52, .22), 'hips@': (.04, -.24, .20), 'hips': (22, 12, 2), 'spine': (13, 10, 1), 'chest': (13, 16, 2), 'neck': (-12, -8, 0), 'head': (-18, -12, 0), 'jaw': (24, 0, 0)}),
        (.40, {'gripR': (-.10, .84, 1.00), 'handL>': (.60, 1.92, .16), 'hips@': (.05, -.20, .15), 'hips': (18, 14, 2)}),
        (.57, {'gripR': (-.42, 1.24, .52), 'handL>': (.46, 2.32, .20), 'handL^': (1, -.2, .1), 'hips@': (.03, -.09, .02), 'hips': (7, 14, 2), 'spine': (2, 10, 2), 'chest': (-2, 16, 4), 'neck': (-4, -10, 0), 'head': (-10, -16, 0), 'jaw': (12, 0, 0)}),
        (.70, {'gripR': (-.56, 1.44, .28), 'handL>': (.14, .96, 1.06), 'handL^': (1, .1, 0), 'hips@': (-.04, -.24, .19), 'hips': (22, -12, -2), 'spine': (13, -10, -1), 'chest': (13, -14, -2), 'neck': (-12, 8, 0), 'head': (-18, 12, 0), 'jaw': (24, 0, 0)}),
        (.79, {'handL>': (.12, .90, .94), 'hips@': (-.03, -.20, .14)}), (.9, k0)], loop=True, base=bare, contact=.30))
    # she lets it go. It has been eleven years; it takes her a moment to find out how
    piv, ks = V(-.60, .045, .42), []
    for q in range(9):      # the key goes over by itself
        s = q / 8; th = 88 * s ** 2.2; d = unit(V(-.10 * sin(rad(th)), -cos(rad(th)), -sin(rad(th))))
        ks.append((.62 + .55 * s, {'free': 1, 'lie': piv - d * KO + V(0, .02 * s, 0), 'shaft': d, 'bite': (-1, 0, 0)}))
    hc = V(-.17, 2.24, .22)
    C.append(Clip('rise', 2.0, [
        (0, rest2), (.22, {'head': (14, -26, 0), 'neck': (4, -10, 0), 'chest': (2, -2, 0)}), (.55, {'free': 0, 'gripR': PLANT, 'head': (16, -26, 0), 'neck': (4, -10, 0), 'jaw': (0, 0, 0)}), (.585, {'free': 1, 'lie': PLANT}),
        *ks, (.74, {'gripR': (-.66, 1.60, .28), 'hips@': (.02, -.02, -.04), 'handL>': (.48, 1.30, .30)}),
        (1.00, {'gripR': (-.34, 2.36, .22), 'handR^': (-1, -.2, .1), 'neck': (0, 0, 0), 'head': (6, 0, 0), 'chest': (0, 0, 0), 'hips': (0, 0, 0), 'capoff': 0, 'capat': (-.10, 2.44, .06), 'cap': (0, 0, 0)}),
        (1.08, {'capoff': 1, 'capat': (-.12, 2.50, .06), 'gripR': (-.38, 2.44, .20)}), (1.24, {'capat': (-.50, 2.26, .34), 'cap': (0, 0, 50), 'gripR': (-.62, 2.14, .38), 'head': (0, 0, 0)}),
        (1.36, {'capat': (-.78, 1.60, .52), 'cap': (30, 0, 100), 'gripR': (-.70, 1.66, .44)}), (1.60, {'capat': (-.92, .13, .66), 'cap': (10, 20, 174)}), (2.0, {**bare, 'free': 1, 'lie': ks[-1][1]['lie'], 'shaft': ks[-1][1]['shaft'], 'capoff': 1, 'capat': (-.92, .13, .66), 'cap': (10, 20, 174)})], base=base2))
    # on her knees, with a face that is not there between her two hands
    FACE = V(0, 1.06, .74)
    knees = {**bare, 'hips@': (0, -.60, -.10), 'hips': (4, 0, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 0), 'neck': (6, 0, 0), 'head': (14, 0, 0), 'jaw': (0, 0, 0), 'gripR': FACE + V(-.15, 0, 0), 'handL>': FACE + V(.15, -.05, -.07), 'handR^': (-1, -.6, -.2), 'handL^': (1, -.6, -.2), 'footL%': (.02, .05, -.44, 76, 4), 'footR%': (-.02, .05, -.48, 76, -4)}
    C.append(Clip('kneel', 1.6, [
        (0, bare), (.28, {'hips@': (0, -.05, -.10), 'hips': (-2, 0, 0), 'spine': (-2, 0, 0), 'chest': (-5, 0, 0), 'neck': (-4, 0, 0), 'head': (-12, 0, 4), 'jaw': (10, 0, 0), 'gripR': (-.56, 1.40, .42), 'handL>': (.52, 1.42, .40), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.78, {'hips@': (0, -.56, -.02), 'hips': (14, 0, 0), 'spine': (12, 0, 0), 'chest': (12, 0, 0), 'neck': (4, 0, 0), 'head': (14, 0, 0), 'gripR': (-.42, .74, .66), 'handL>': (.40, .76, .62), 'footL%': (.02, .05, -.40, 70, 4), 'footR%': (-.02, .05, -.44, 70, -4), 'jaw': (2, 0, 0)}),
        (.92, {'hips@': (0, -.55, -.02)}), (1.6, knees)], base=bare))
    # and lets him go past
    C.append(Clip('sit', 2.4, [
        (0, knees), (.5, {'head': (4, 0, 0), 'neck': (0, 0, 0), 'jaw': (6, 0, 0)}), (1.0, {'gripR': FACE + V(-.17, .03, .02), 'handL>': FACE + V(.17, -.02, -.05), 'jaw': (0, 0, 0)}),
        (1.6, {'gripR': FACE + V(-.36, -.14, .14), 'handL>': FACE + V(.38, -.18, .10), 'hips': (8, 0, 0), 'chest': (10, 4, 0), 'head': (-8, 12, 0), 'neck': (-4, 8, 0)}),
        (2.4, {'gripR': FACE + V(-.42, -.32, -.10), 'handL>': FACE + V(.42, -.34, -.12), 'hips@': (0, -.64, -.12), 'hips': (2, 0, 0), 'spine': (6, 0, 0), 'chest': (6, 4, 0), 'head': (-10, 18, 4), 'neck': (-4, 8, 0)})], base=bare))
    low = {**bare, 'hips@': (0, -.66, -.10), 'hips': (34, 0, 2), 'spine': (26, 0, 2), 'chest': (24, 4, 3), 'neck': (12, 0, 0), 'head': (22, 6, 8), 'jaw': (4, 0, 0), 'gripR': (-.44, .10, 1.06), 'handL>': (.46, .16, .86), 'handR^': (-1, .5, -.3), 'handL^': (1, .5, -.3), 'footL%': (.02, .05, -.46, 78, 4), 'footR%': (-.02, .05, -.50, 78, -4)}
    C.append(Clip('death', 1.6, [
        (0, bare), (.16, {'hips@': (0, -.05, -.12), 'hips': (-6, 0, 0), 'spine': (-6, 0, 0), 'chest': (-10, 0, 0), 'neck': (-8, 0, 0), 'head': (-18, 0, 6), 'gripR': (-.64, 1.54, .42), 'handL>': (.62, 1.54, .40), 'jaw': (22, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}),
        (.60, {'hips@': (0, -.58, .0), 'hips': (12, 0, 0), 'spine': (12, 0, 0), 'chest': (12, 0, 0), 'neck': (4, 0, 0), 'head': (12, 0, 0), 'gripR': (-.50, .54, .66), 'handL>': (.50, .58, .60), 'footL%': (.02, .05, -.42, 72, 4), 'footR%': (-.02, .05, -.46, 72, -4)}),
        (.72, {'hips@': (0, -.57, .0)}), (1.22, {**low, 'head': (14, 4, 4)}), (1.32, {'chest': (22, 4, 3)}), (1.6, low)], base=bare))
    return C


# ---------------------------------------------------------------- pictures

SPACE = {'drowned': 1.5, 'eelwife': 1.7, 'lockman': 3.4, 'hester': 2.7}


def row(e, name, path, cols, yaw=35, el=50, w=1800):
    c = next(k for k in e.clips if k.name == name); sp, last = SPACE[e.name], len(c.L) - 1
    fr = np.linspace(0, last, cols + (1 if c.loop else 0))[:cols]
    if c.contact: fr[int(np.argmin(np.abs(fr - c.contact * FPS)))] = c.contact * FPS
    s = Scene(); h = e.height
    for i, f in enumerate(fr):
        P, N, fl = e.pose(c, int(round(f))); keep = P[e.mesh.T].min((1, 2)) if False else None
        s.add(e.mesh, P, N, ((i - (cols - 1) / 2) * sp, 0), yaw, fl, max(1, h / 1.9))
    k = h * .62 + sp * .80; s.shoot(path, (0, h * .40, 0), sp * cols, (w, int(w * k / (sp * cols))), el, ss=2)
    im = Image.open(path).convert('RGB'); d = ImageDraw.Draw(im)
    for i, f in enumerate(fr):
        t = int(round(f)) / FPS; hit = c.contact and abs(t - c.contact) < .017
        d.text((6 + i * w / cols, 3), f'{name} {t:.2f}' + (' contact' if hit else ''), fill=(255, 190, 110) if hit else (175, 165, 150))
    return im


def pictures(e, out, turn=True, cols=None):
    cols = cols or {'lockman': 8, 'hester': 9}.get(e.name, 10)
    if turn: enemy_sheets.turnaround(e, f'{out}/{e.name}-turn.png')
    ims = [row(e, c.name, f'{out}/.row.png', cols) for c in e.clips]
    for n in range(0, len(ims), 6): enemy_sheets.stack(ims[n:n + 6], f'{out}/{e.name}-moves{n // 6 + 1}.png')
