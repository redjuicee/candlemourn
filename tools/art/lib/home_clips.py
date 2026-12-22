"""How the four of the Late House pass the time. Long idles with a small business of their own; `speak` loops while she stands
with them; `alert` is the moment they see who has come in. Angles and signs as in enemy_anim."""
import math
import numpy as np
from enemy_geo import V, unit, smooth
from enemy_anim import Clip
from enemy_clips import FEET, add, wave

pi = math.pi


def breath(length, n, amount=1.0, sway=.006):
    """Breathing and the shift of weight that people never stop doing."""
    def f(t, ch):
        u = t / length
        add(ch, 'chest', -1.1 * amount * wave(u, n), 0, 0)
        add(ch, 'neck', .8 * amount * wave(u, n, -.04), 0, 0)
        add(ch, 'hips@', sway * wave(u, 1), -.003 * abs(wave(u, 1, .1)), 0)
        add(ch, 'hips', 0, 0, 60 * sway * wave(u, 1, .0))
        add(ch, 'chest', 0, 0, -50 * sway * wave(u, 1, .0))
    return f


def ida(rig):
    R0, L0 = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    rest = {'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (2, 0, 0), 'head': (4, 0, 0), 'handR>': R0, 'handL>': L0, 'cup': (0, 0, 0), 'weapon': (0, 0, 0), 'legR': (0, 0, 0), 'shinR': (0, 0, 0)}
    still = lambda L, n: breath(L, n, 1.2, 0)
    ks = [(0, {**rest, 'head': (10, 6, 0)})]
    for i in range(1, 13):                                       # three times round, and one tap on the rim
        a = i / 4 * 2 * pi
        ks.append((.2 + i * .2, {'handR>': R0 + (.013 * math.sin(a), .002, .013 * (1 - math.cos(a)) - .008), 'weapon': (6 * math.cos(a), 0, 6 * math.sin(a))}))
    ks += [(2.7, {'handR>': R0 + (0, .030, 0), 'head': (12, 8, 0), 'weapon': (0, 0, 0)}), (2.8, {'handR>': R0 + (.012, .018, .0)}), (2.9, {'handR>': R0 + (0, .032, 0)}),
           (3.5, {'handR>': R0 + (-.05, -.10, -.05), 'handL>': L0, 'head': (6, 3, 0), 'chest': (0, 0, 0)}),
           (4.2, {'handL>': V(.050, .915, .165), 'handR>': R0 + (-.055, -.115, -.05), 'head': (12, 2, 0), 'neck': (6, 0, 0), 'chest': (3, 0, 0), 'cup': (0, 0, 0)}),      # a sip
           (4.6, {'handL>': V(.045, .930, .155), 'head': (-4, 2, 0), 'neck': (0, 0, 0), 'cup': (-28, 0, 0)}),
           (4.95, {'handL>': V(.045, .930, .155), 'head': (-5, 2, 0), 'cup': (-32, 0, 0)}),
           (5.7, {'handL>': L0 + (0, -.015, -.01), 'head': (3, -4, 0), 'neck': (2, 0, 0), 'chest': (-2, 0, 0), 'cup': (0, 0, 0)}),
           (6.6, {'head': (1, -22, 2), 'neck': (0, -8, 0)}),                                                                      # looks at the door
           (7.6, {'head': (2, -23, 2), 'neck': (0, -8, 0), 'handL>': L0 + (0, -.02, -.01), 'chest': (0, 0, 0)}),
           (8.6, {'head': (14, -8, 5), 'neck': (8, -2, 0), 'chest': (3, 0, 0)}),                                                  # and dozes
           (9.8, {'head': (27, -3, 8), 'neck': (15, 0, 2), 'chest': (6, 0, 1), 'handL>': L0 + (0, -.035, -.01), 'handR>': R0 + (-.055, -.12, -.05)}),
           (10.6, {'head': (30, -2, 9), 'neck': (16, 0, 2), 'chest': (6.5, 0, 1)}),
           (10.85, {'head': (4, 2, 0), 'neck': (-2, 0, 0), 'chest': (-2, 0, 0), 'handL>': L0 + (0, .01, 0)}),                     # no, awake
           (11.3, {'head': (3, 5, 0), 'neck': (1, 0, 0), 'handR>': R0 + (-.03, -.04, -.03), 'handL>': L0}),
           (12.0, {**rest, 'head': (10, 6, 0)})]
    C = [Clip('idle', 12.0, ks, True, still(12.0, 4), base=rest)]
    C.append(Clip('speak', 4.0, [
        (0, {**rest, 'head': (-14, 8, 0), 'neck': (-2, 4, 0), 'handR>': R0 + (-.03, -.07, .0)}),
        (.6, {'head': (-9, 6, -3), 'handR>': R0 + (-.05, .02, .06), 'weapon': (-10, 0, 0)}),
        (1.1, {'head': (-15, 10, 2), 'handR>': R0 + (-.07, .0, .09), 'chest': (3, 2, 0)}),
        (1.8, {'head': (-7, 6, 4), 'handR>': R0 + (.02, -.10, -.02), 'chest': (1, 0, 0)}),
        (2.5, {'head': (-13, 2, -4), 'handL>': L0 + (0, .03, .03), 'chest': (0, 0, 0)}),
        (3.2, {'head': (-6, 8, 2), 'handL>': L0, 'handR>': R0 + (-.02, -.09, -.01)}),
        (4.0, {**rest, 'head': (-14, 8, 0), 'neck': (-2, 4, 0), 'handR>': R0 + (-.03, -.07, .0)})], True, still(4.0, 1), base=rest))
    C.append(Clip('alert', 1.4, [
        (0, {**rest}), (.25, {'head': (7, 0, 0)}), (.6, {'head': (-21, 4, 0), 'neck': (-6, 0, 0), 'chest': (-3, 0, 0), 'handR>': R0 + (-.03, .02, .02)}),
        (.95, {'head': (-15, 6, -5), 'handR>': V(-.135, .945, .205), 'weapon': (-30, 0, 0)}), (1.4, {'head': (-16, 7, -4), 'neck': (-4, 2, 0), 'chest': (-1, 0, 0), 'handR>': R0 + (-.03, -.05, .0), 'weapon': (0, 0, 0)})], base=rest))
    return C


def bess(rig):
    R0, L0 = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    rest = {**FEET, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (3, 0, 0), 'head': (12, 0, 0), 'handR>': R0, 'handL>': L0, 'handR': (0, 0, 0), 'handL': (0, 0, 0)}
    eyeR, eyeL = V(-.085, 1.475, .245), V(.075, 1.44, .255)
    ks = [(0, {**rest}),
          (.8, {'handR>': eyeR, 'handL>': eyeL, 'head': (4, 0, 7), 'neck': (0, 0, 2), 'chest': (-3, 0, 0)}),                       # the needle to the light
          (1.3, {'handR>': eyeR + (.012, .004, .0), 'head': (6, 2, 9), 'neck': (5, 0, 2)}), (1.6, {'handR>': eyeR + (-.012, 0, -.004)}),
          (1.95, {'handR>': eyeR + (.016, .004, .0), 'head': (7, 2, 10)}), (2.2, {'handR>': eyeR + (.018, .003, 0), 'handL>': eyeL, 'head': (7, 2, 10)}),
          (2.55, {'handR>': eyeR + (-.05, .03, .0), 'head': (2, -6, 2), 'neck': (0, 0, 0)}),
          (3.1, {'handR>': V(-.44, 1.40, .16), 'handL>': eyeL + (.02, -.08, .0), 'head': (0, -28, -3), 'chest': (-2, -10, 0), 'handR': (0, 30, 0)}),  # and the thread out to the length of an arm
          (3.5, {'handR>': V(-.45, 1.39, .15), 'head': (1, -29, -3), 'chest': (-2, -11, 0)}),
          (4.2, {'handR>': R0 + (0, .02, .02), 'handL>': L0 + (0, .02, .01), 'head': (15, 2, 0), 'neck': (6, 0, 0), 'chest': (2, 0, 0), 'handR': (0, 0, 0)})]
    for i in range(3):                                            # three stitches
        t = 4.5 + i * .95
        ks += [(t, {'handR>': R0 + (.075, .0, .03), 'head': (17, 5, 0)}), (t + .25, {'handR>': R0 + (.085, -.025, .03), 'handR': (15, 0, 0)}),
               (t + .60, {'handR>': R0 + (-.10, .11, .05), 'handR': (-10, 10, 0), 'head': (13, 0, 1)}), (t + .8, {'handR>': R0 + (-.02, .05, .03), 'handR': (0, 0, 0)})]
    ks += [(7.6, {'handR>': R0 + (0, .02, .0), 'handL>': L0 + (.03, .05, .06), 'head': (10, 10, 6), 'chest': (0, 4, 0)}),           # holds it off and looks
           (8.3, {'handL>': L0 + (.03, .06, .06), 'head': (9, 12, -4)}), (9.0, {**rest})]
    C = [Clip('idle', 9.0, ks, True, breath(9.0, 3), base=rest)]
    up = {**rest, 'head': (-7, 0, 0), 'neck': (0, 0, 0), 'handR>': R0 + (-.03, -.02, .02), 'handL>': L0 + (0, -.05, 0)}
    C.append(Clip('speak', 3.6, [
        (0, up), (.5, {'handR>': V(-.33, 1.34, .26), 'handR': (0, 20, 30), 'head': (-3, -4, -4), 'chest': (1, -4, 0)}),
        (.95, {'handR>': V(-.36, 1.24, .28), 'head': (-9, 3, 3)}), (1.5, {'handR>': V(-.16, 1.18, .28), 'handL>': L0 + (.05, .06, .04), 'head': (-2, 6, 4), 'chest': (2, 5, 0)}),
        (2.1, {'handL>': L0 + (.10, .06, .03), 'handR>': R0 + (-.02, .03, .02), 'handR': (0, 0, 0), 'head': (-8, -6, -2)}),
        (2.9, {'handL>': L0 + (0, -.03, 0), 'head': (-3, 2, 0), 'chest': (0, 0, 0)}), (3.6, up)], True, breath(3.6, 1), base=rest))
    C.append(Clip('alert', 1.2, [
        (0, rest), (.2, {'head': (16, 0, 0)}), (.5, {'head': (-6, 4, 0), 'neck': (-3, 0, 0), 'chest': (-3, 3, 0), 'handL>': L0 + (0, -.03, 0)}),
        (.8, {'handR>': V(-.24, 1.34, .24), 'handR': (0, 0, 20), 'head': (4, 5, -3)}), (1.2, {**up, 'head': (-2, 3, 0)})], base=rest))
    return C


def tobit(rig):
    R0, L0 = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    rest = {**FEET, 'hips@': (0, 0, 0), 'hips': (0, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (2, 0, 0), 'head': (8, -4, 0), 'handR>': R0, 'handL>': L0, 'handR': (0, 0, 0), 'handL': (0, 0, 0)}
    top = V(-.135, 1.425, .255)
    turn = lambda a: {'handR': (0, a, 0)}
    ks = [(0, rest),
          (.9, {'handR>': top, 'head': (-16, -10, 6), 'neck': (-6, -3, 0), 'chest': (-6, 0, 0), 'spine': (-3, 0, 0), 'handL>': L0 + (.0, .02, -.02), **turn(-20)}),
          (1.5, {'handR>': top + (0, .015, 0), **turn(35), 'head': (-17, -9, 10)}), (2.1, {'handR>': top + (.01, .02, .01), **turn(-30), 'head': (-18, -12, 4)}),
          (2.7, {'handR>': top + (0, .01, .02), **turn(30), 'head': (-16, -10, 11), 'chest': (-7, 0, 0)}), (3.2, {'handR>': top + (.03, -.03, -.05), **turn(0), 'head': (-8, -9, 8), 'chest': (-2, 0, 0)}),
          (3.9, {'handR>': V(-.115, 1.00, .275), 'head': (14, -6, 0), 'neck': (6, 0, 0), 'chest': (2, 0, 0), 'spine': (0, 0, 0)})]                  # breathes on it, rubs it on the green
    for i in range(4):
        ks.append((4.15 + i * .22, {'handR>': V(-.115 + .05 * (i % 2), .985 - .03 * (i % 2), .272), 'handR': (0, 0, 14 * (i % 2))}))
    ks += [(5.3, {'handR>': V(-.13, 1.13, .29), 'head': (13, -8, -3), 'handR': (0, 0, 0)}), (5.9, {'handR>': V(-.13, 1.135, .29), 'head': (10, -8, 5)}),
           (6.4, {'handL>': L0, 'hips': (0, 0, 0), 'hips@': (0, 0, 0)}),
           (6.8, {'handL>': V(.285, .80, .13), 'head': (16, 16, 0), 'handR>': R0 + (.0, .06, .02), 'hips': (0, 3, 2), 'hips@': (.012, -.008, 0)}),    # feels for a key
           (7.1, {'handL>': V(.295, .765, .12), 'hips': (0, 4, -2)}), (7.4, {'handL>': V(.285, .80, .13), 'hips': (0, 3, 2), 'head': (17, 18, 0)}),
           (8.4, rest)]
    C = [Clip('idle', 8.4, ks, True, breath(8.4, 3, 1.3), base=rest)]
    up = {**rest, 'head': (-11, 0, 0), 'neck': (-3, 0, 0), 'chest': (-2, 0, 0), 'handR>': R0 + (.02, .0, .02)}
    C.append(Clip('speak', 3.2, [
        (0, up), (.4, {'handL>': V(.40, 1.00, .24), 'handR>': V(-.40, 1.00, .24), 'handL': (0, 0, -30), 'handR': (0, 0, 30), 'head': (-8, 5, 5), 'hips@': (0, .006, 0)}),   # what can I do
        (.9, {'handL>': V(.38, .96, .26), 'handR>': V(-.38, .97, .26), 'head': (-14, -5, -5)}), (1.4, {'handL>': L0 + (0, .03, .02), 'handL': (0, 0, 0), 'handR>': V(-.12, 1.06, .33), 'handR': (0, 0, 0), 'head': (-2, 2, 0)}),
        (1.8, {'handR>': V(-.12, 1.02, .35), 'head': (-6, 3, 0), 'chest': (2, 0, 0)}), (2.1, {'handR>': V(-.12, 1.07, .32), 'head': (-3, 2, 3)}), (2.5, {'handR>': V(-.13, 1.02, .33), 'head': (-10, 0, 0)}), (3.2, up)],
        True, breath(3.2, 1, 1.3), base=rest))
    C.append(Clip('alert', 1.2, [
        (0, rest), (.3, {'head': (12, -4, 0)}), (.55, {'head': (-10, 4, 0), 'neck': (-4, 0, 0), 'chest': (-5, 0, 0), 'hips@': (0, .010, 0)}),
        (.85, {'handL>': V(.36, 1.08, .24), 'handL': (0, 0, -25), 'head': (4, 4, 4), 'chest': (4, 0, 0), 'hips@': (0, -.008, 0)}), (1.2, up)], base=rest))
    return C


def maud(rig):
    R0, L0, W0 = (rig.rest[rig.i(k)] for k in ('handR', 'handL', 'weapon'))
    lad = rig.points['weapon']
    grip, reach = W0 - R0, rig.dish - W0

    def dish(p, dx=0.0, dy=0.0):
        """Hand and handle so that the skimmer's dish is at p."""
        d = unit(lad + V(dx, dy, 0))
        return {'handR>': V(*p) - reach - grip, 'weapon->': d}
    # the pot stands in front of her: rim at 0.96, middle 0.72 m away
    P0 = V(-.06, 1.00, .74)
    rest = {**FEET, 'hips@': (0, 0, 0), 'hips': (2, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (6, 0, 0), 'head': (14, -2, 0), 'handL>': L0 + (.04, .02, .10), 'handL': (0, 0, 0), **dish(P0)}
    ks = [(0, rest)]
    for i, (x, z) in enumerate(((-.18, .70), (-.16, .84), (.0, .90), (.12, .84), (.14, .72), (.0, .66), (-.14, .70))):       # round the surface, slowly, so as not to fold the skin in
        ks.append((.5 + i * .42, {**dish((x, .985, z), .4 * x), 'chest': (7 + 6 * (z - .74), -14 * x, 0), 'head': (15, -20 * x, 0), 'hips@': (.05 * x, -.004, 0)}))
    ks += [(3.6, {**dish((-.04, 1.10, .74)), 'head': (10, -2, 0), 'chest': (3, 0, 0)}), (4.0, {**dish((-.04, 1.13, .72)), 'head': (12, -4, 5)}),        # lets it run off
           (4.7, {**dish((-.36, 1.02, .66), -.45), 'head': (13, -20, 0), 'chest': (5, -12, 0)}), (5.0, {**dish((-.38, .97, .64), -.5)}), (5.2, {**dish((-.38, 1.01, .64), -.5)}), (5.4, {**dish((-.38, .97, .64), -.5)}),   # knocks it out
           (5.6, {'handL>': L0 + (.04, .02, .10), 'handL': (0, 0, 0)}),
           (6.2, {**dish((-.22, 1.04, .66), -.2), 'handL>': V(.135, 1.565, .165), 'handL': (0, 0, 40), 'head': (4, 4, -8), 'neck': (0, 0, 0), 'chest': (-2, 0, 0), 'spine': (0, 0, 0), 'hips': (0, 0, 0)}),    # the back of a wrist over the brow
           (6.55, {'handL>': V(.06, 1.590, .195), 'head': (6, -3, -8)}), (6.9, {'handL>': V(.15, 1.560, .160), 'head': (3, 4, -7), **dish((-.22, 1.04, .66), -.2)}),
           (7.6, {'handL>': L0 + (.05, .03, .10), 'handL': (0, 0, 0), 'spine': (3, 0, 0), 'head': (13, 0, 0)}), (8.2, rest)]
    C = [Clip('idle', 8.2, ks, True, breath(8.2, 3), base=rest)]
    up = {**rest, 'head': (-2, 0, 0), 'neck': (0, 0, 0), 'chest': (0, 0, 0), 'spine': (0, 0, 0), 'hips': (0, 0, 0), **dish((-.26, .98, .62), -.25), 'handL>': L0 + (.03, -.02, .02)}
    C.append(Clip('speak', 3.6, [
        (0, up), (.6, {'handL>': V(.30, 1.10, .28), 'handL': (0, 0, -30), 'head': (3, 5, 3), 'chest': (2, 4, 0)}), (1.1, {'handL>': V(.33, 1.04, .30), 'head': (-3, 2, -2)}),
        (1.7, {'handL>': L0 + (.02, .02, .04), 'handL': (0, 0, 0), **dish((-.18, 1.08, .66), -.15), 'head': (4, -5, -4), 'chest': (1, -5, 0)}),                    # points with the skimmer, as she always has
        (2.1, {**dish((-.18, 1.03, .68), -.15), 'head': (-2, -4, 0)}), (2.5, {**dish((-.18, 1.08, .66), -.15), 'head': (3, -2, 3)}), (3.6, up)], True, breath(3.6, 1), base=rest))
    C.append(Clip('alert', 1.2, [
        (0, rest), (.35, {'head': (18, 0, 0)}), (.65, {'head': (-6, 4, 0), 'neck': (-3, 0, 0), 'chest': (-2, 0, 0), 'spine': (0, 0, 0), 'hips': (0, 0, 0), **dish((-.18, 1.05, .66), -.15)}),
        (.95, {'head': (5, 4, 0), 'handL>': V(.28, 1.03, .24)}), (1.2, up)], base=rest))
    return C
