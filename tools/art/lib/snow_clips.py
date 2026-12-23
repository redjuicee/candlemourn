"""How the Round's people move (signs and channels: enemy_anim, weir_rig, school_rig). All of them are wading, and none of them would say so.
The Neighbours are never quite upright without each other; the Lamplighter does it as he has done it ten thousand times; the Coalman
begins every blow at his heels; Perrin Lowe is always a little ahead of his own feet, and sorry about it.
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
from snow_people import CAPAT, FAN, LETTER, PENCIL, NECK, SHELF

sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
FLAT = {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}
SPACE = {'neighbour': 1.5, 'lamplighter': 3.0, 'coalman': 2.9, 'goose': 1.35, 'perrin': 2.2}
DUSK = dict(suns=[(-40, 46, (2.3, 1.5, .80)), (150, 42, (.55, .85, 1.55))], amb=(.17, .21, .33), floor=(.30, .36, .47), exposure=.42)


def turnaround(e, path):
    """The same five views as everybody's, on snow, a lamp on one side of them and the moon on the other."""
    h, sp, ims = e.height, e.height * {'goose': 1.5, 'neighbour': .85, 'lamplighter': .62}.get(e.name, .74), []
    for el in (50, 12):
        s = Scene()
        for i, y in enumerate((0, 45, 90, 180, -90)):
            P, N, f = e.pose('idle', 0); s.add(e.mesh, P, N, ((i - 2) * sp, 0), y, f, max(1, h / 1.9))
        k = (h * .78 + sp * .5) if el == 50 else h * 1.35
        s.shoot(path, (0, h * .52, 0), sp * 5, (1700, int(1700 * k / (sp * 5))), el, **DUSK); ims.append(Image.open(path).copy())
    enemy_sheets.stack(ims, path)


def turned(v, a): return rot(0, a, 0) @ np.asarray(v, float)


def spun(rig, ch, a, feet=None):
    """Everything about somebody turned to their left by `a` degrees on the spot; `feet` may be behind: {'footL': (angle, lift)}."""
    h = rig.rest[rig.i('hips')]
    for k, v in list(ch.items()):
        v = np.asarray(v, float)
        if k == 'hips@': ch[k] = turned(h + v, a) - h
        elif k == 'hips' or k[-1] == '!': ch[k] = v + (0, a, 0)
        elif k[-1] == '%':
            q, up = (feet or {}).get(k[:-1], (a, 0)); b = rig.balls[k[:-1]]; p = turned(b + v[:3], q) - b; ch[k] = V(p[0], p[1] + up, p[2], v[3], v[4] + q); ch[k[:-1] + '^'] = turned(ch.get(k[:-1] + '^', rig.limbs[k[:-1]].pole), q)
        elif k[-1] == '=': ch[k] = np.concatenate([turned(v[:3], a), v[3:4], v[4:5] + a, v[5:]])
        elif k[-1] in '>^' or k in ('gripR', 'shaft', 'bite', 'lie'): ch[k] = turned(v, a)


def paces(u, n=4, lift=.05):
    """Feet of somebody who turns once round in a loop: each stands, and then catches up, n times."""
    out = {}
    for f, ph in (('footL', 0.0), ('footR', .5)):
        q = u * n + ph; s = q - math.floor(q); m = smooth(s, .5, 1.0); out[f] = ((math.floor(q) + m - ph) * 360 / n - 360 / n * .25, lift * sin(pi * min(1, max(0, (s - .5) * 2))))
    return out


# ---------------------------------------------------------------- a Neighbour

def neighbour(rig):
    PR, PL = (-1, -.5, -.5), (1, -.5, -.5); HR, HL = rig.rest[rig.i('handR')], rig.rest[rig.i('handL')]
    both = lambda r, dy=0.0, dz=0.0, x=0.0: {'handR>': V(r[0], r[1], r[2]), 'handL>': V(-r[0] + x, r[1] + dy, r[2] + dz)}
    rest = {**STILL, 'chest': (2, 0, 0), 'handR^': PR, 'handL^': PL, 'skirtF': (0, 0, 0), **both(HR)}; C = []

    def sway(t, ch): u = t / 3; add(ch, 'hips@', .016 * wave(u), -.004 + .004 * wave(u, 2, .1), 0); add(ch, 'hips', 0, 0, 1.6 * wave(u, 1, .02)); add(ch, 'chest', -1.2 * wave(u, 2, .1), 0, 1.2 * wave(u, 1, .1)); j = .010 * wave(u, 2, .2); add(ch, 'handR>', .012 * wave(u), j, 0); add(ch, 'handL>', .012 * wave(u), j, 0)
    # first to the one, then to the other
    C.append(Clip('idle', 3.0, [(0, rest), (.45, {'head': (4, 26, -5), 'neck': (0, 10, 0)}), (1.0, {'head': (6, 28, -6), 'neck': (0, 10, 0)}), (1.5, {'head': (0, 0, 0), 'neck': (0, 0, 0)}), (1.95, {'head': (4, -26, 5), 'neck': (0, -10, 0)}), (2.4, {'head': (6, -28, 6), 'neck': (0, -10, 0)})], True, sway, base=rest))

    def wade(u, ch): k = wave(u, 1, .02); add(ch, 'hips@', -.034 * k, -.020 - .016 * wave(u, 2, .10), .015); add(ch, 'hips', 7, 3 * wave(u, 1, .25), 4.5 * k); add(ch, 'chest', 3 + 1.5 * wave(u, 2, .1), -2 * wave(u, 1, .25), -1.5 * k); add(ch, 'neck', -4, 0, 0); add(ch, 'head', -4 + 2 * wave(u, 2, .1), 0, -3 * k); j = V(-.034 * k, -.012 * wave(u, 2, .2) - .015, .045); ch['handR>'] = HR + j; ch['handL>'] = HL + j
    f, v = stride(.90, .56, .62, .075, {'footL': 0, 'footR': .5}, (20, -10), 16, .015, wade); C.append(Clip('walk', .90, loop=True, extra=f, base=rest, speed=v))

    def hurry(u, ch): wade(u, ch); add(ch, 'hips', 7, 0, 1.5 * wave(u, 1, .02)); add(ch, 'hips@', 0, -.02, .03); add(ch, 'neck', -4, 0, 0); add(ch, 'head', -4, 0, 0); add(ch, 'handR>', 0, -.03, .07); add(ch, 'handL>', 0, -.03, .07)
    f, v = stride(.5333, .72, .54, .10, {'footL': 0, 'footR': .5}, (30, -10), 24, .015, hurry); C.append(Clip('run', .5333, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.03, -.06), 'hips': (-7, 6, 4), 'spine': (-5, 5, 0), 'chest': (-9, 8, 4), 'neck': (-8, 0, 0), 'head': (-15, -8, 9), 'handR>': HR + V(-.10, .14, .04), 'handL>': HL + V(.08, .10, .0)}), (.17, {'chest': (5, 1, 0), 'spine': (1, 0, 0), 'head': (9, 2, -3), 'neck': (2, 0, 0), 'hips@': (0, -.02, -.01), **both(HR + V(0, -.02, .02))}), (.3, rest)], base=rest))
    # who is that
    C.append(Clip('alert', .6, [(0, rest), (.12, {'hips@': (0, -.02, -.01), 'head': (6, 0, 0)}), (.26, {'hips@': (0, .012, .05), 'hips': (8, 0, 0), 'chest': (2, 0, 0), 'neck': (-10, 0, 0), 'head': (-14, 0, 8), **both(HR + V(0, .05, .03))}), (.42, {'neck': (-10, 0, 0), 'head': (-14, 0, 8), 'hips': (8, 0, 0), 'hips@': (0, .01, .05)}), (.6, rest)], base=rest))
    # all of them at once, and it is meant kindly
    OUT = {**both((-.56, 1.02, -.10), .0), 'handR^': (-1, -.5, -.9), 'handL^': (1, -.5, -.9)}; IN = {**both((-.13, .98, .70)), 'handR^': (-1, -.2, -.1), 'handL^': (1, -.2, -.1)}
    C.append(Clip('attack', 1.3, [(0, rest), (.26, {**OUT, 'hips@': (0, -.05, -.07), 'hips': (-3, 0, 0), 'spine': (-5, 0, 0), 'chest': (-7, 0, 0), 'neck': (2, 0, 0), 'head': (4, 0, 0)}), (.56, {**both((-.60, 1.08, -.15)), 'hips@': (0, -.06, -.09), 'hips': (-4, 0, 0), 'spine': (-6, 0, 0), 'chest': (-9, 0, 0), 'footL%': (0, 0, 0, 0, 0), 'head': (6, 0, 0)}), (.68, {**both((-.62, 1.02, .22)), 'handR^': (-1, -.4, -.5), 'handL^': (1, -.4, -.5), 'footL%': (0, .06, .16, 0, 0), 'hips': (6, 0, 0)}),
        (.80, {**IN, 'hips@': (0, -.10, .22), 'hips': (17, 0, 0), 'spine': (8, 0, 0), 'chest': (8, 0, 0), 'neck': (-10, 0, 0), 'head': (-14, 0, 0), 'footL%': (0, 0, .34, 0, 0), 'footR%': (0, .015, -.05, 26, 0)}), (.92, {**both((-.07, .95, .70)), 'hips@': (0, -.105, .22), 'hips': (18, 0, 0)}), (1.10, {**both((-.20, .92, .42)), 'handR^': PR, 'handL^': PL, 'hips@': (0, -.05, .09), 'hips': (6, 0, 0), 'spine': (2, 0, 0), 'chest': (3, 0, 0), 'neck': (0, 0, 0), 'head': (0, 0, 0), 'footL%': (0, .04, .12, 4, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.3, rest)], base=rest, contact=.80))
    # come along
    C.append(Clip('reach', .8, [(0, rest), (.14, {**both((-.34, .98, .10)), 'hips@': (0, -.04, -.05), 'hips': (-3, 0, 0), 'head': (4, 0, 0)}), (.30, {**both((-.27, 1.06, .62)), 'handR^': (-1, -.2, -.1), 'handL^': (1, -.2, -.1), 'hips@': (0, -.05, .14), 'hips': (13, 0, 0), 'spine': (6, 0, 0), 'chest': (6, 0, 0), 'neck': (-8, 0, 0), 'head': (-10, 0, 0), 'footR%': (0, 0, .22, 0, 0), 'footL%': (0, .01, -.04, 20, 0)}), (.40, {**both((-.055, 1.00, .66)), 'hips@': (0, -.05, .15)}), (.56, {**both((-.055, .94, .44)), 'hips@': (0, -.06, .06), 'hips': (3, 0, 0), 'spine': (0, 0, 0), 'chest': (0, 0, 0), 'neck': (0, 0, 0), 'head': (4, 0, 0), 'footR%': (0, 0, .22, 0, 0), 'footL%': (0, 0, 0, 0, 0)}), (.68, {'footR%': (0, .04, .08, 0, 0), 'handR^': PR, 'handL^': PL}), (.8, rest)], base=rest, contact=.40))
    c = C[-1]; C.append(Clip('attack2', .8, base=rest, contact=.40)); C[-1].tracks = c.tracks      # the same: alone it is all one of them can do
    # has you, and pats your arm
    kept = {**rest, **both((-.075, .97, .47)), 'handR^': (-1, -.3, -.2), 'handL^': (1, -.3, -.2), 'hips@': (0, -.04, .03), 'hips': (5, 0, 0), 'chest': (4, 0, 0), 'neck': (-4, 0, 0), 'head': (-6, 0, 10)}
    def pats(t, ch): u = t / 1.2; k = max(0, wave(u, 2)) ** 2; add(ch, 'handR>', 0, .055 * k, .01 * k); add(ch, 'hips@', .012 * wave(u), .005 * wave(u, 2, .1), 0); add(ch, 'hips', 0, 0, 1.5 * wave(u, 1, .03)); add(ch, 'head', 3 * wave(u, 2), 5 * wave(u, 1, .2), 0)
    C.append(Clip('stuck', 1.2, [(0, kept)], True, pats, base=kept))
    # on either side of her there was somebody. The game turns her round
    lone = {**rest, **both((-.52, .98, .20)), 'handR^': (-1, -.7, -.6), 'handL^': (1, -.7, -.6), 'hips@': (0, -.03, 0), 'hips': (5, 0, 0), 'chest': (3, 0, 0), 'neck': (-3, 0, 0), 'head': (-4, 0, 0)}

    def looks(t, ch):
        u = t / 2.4; add(ch, 'head', 3 * wave(u, 4), 38 * wave(u, 2), 5 * wave(u, 2, .1)); add(ch, 'neck', 0, 14 * wave(u, 2), 0); add(ch, 'chest', 0, 10 * wave(u, 2, -.05), 0); add(ch, 'handR>', 0, .05 * wave(u, 2, .1), .08 * wave(u, 2)); add(ch, 'handL>', 0, -.05 * wave(u, 2, .1), -.08 * wave(u, 2)); add(ch, 'hips@', .020 * wave(u, 4), .010 * wave(u, 8, .1), 0); add(ch, 'hips', 0, 0, 3 * wave(u, 4))
        for f, ph in (('footL%', 0), ('footR%', .5)): w = max(0, wave(u, 4, ph)); add(ch, f, 0, .05 * w, .02 * w, 8 * w, 0)
    C.append(Clip('circle', 2.4, [(0, lone)], True, looks, base=lone))
    seat = {**rest, 'hips@': (0, -.545, -.10), 'hips': (-8, 0, 3), 'spine': (6, 0, 0), 'chest': (12, 0, 2), 'neck': (8, 0, 0), 'head': (18, 8, 8), 'handR>': (-.17, .40, .30), 'handL>': (.16, .39, .33), 'handR^': (-1, -.1, -.3), 'handL^': (1, -.1, -.3), 'footL%': (.03, .02, .42, -40, 8), 'footR%': (-.02, .02, .37, -40, -8), 'skirtF': (-32, 0, 0)}
    # out of a heap of snow by the way
    C.append(Clip('rise', 1.2, [(0, seat), (.22, {**seat, 'head': (-6, -10, 0), 'neck': (0, 0, 0), 'chest': (8, 0, 0)}), (.45, {'hips@': (0, -.50, .0), 'hips': (24, 0, -4), 'spine': (12, 0, 0), 'chest': (8, 0, 0), 'handR>': (-.34, .16, .26), 'handL>': (.34, .18, .30), 'footL%': (.02, 0, .10, 0, 5), 'footR%': (-.02, .02, .04, 6, -5)}), (.78, {'hips@': (0, -.14, .03), 'hips': (18, 0, 2), 'spine': (8, 0, 0), 'chest': (6, 0, 0), 'head': (-8, 0, 0), **both((-.24, .74, .30)), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'handR^': PR, 'handL^': PL, 'skirtF': (0, 0, 0)}), (.98, {'hips@': (0, .010, 0), 'hips': (-2, 0, 0), 'spine': (-2, 0, 0), 'chest': (-2, 0, 0), 'head': (-4, 0, 0)}), (1.2, rest)], base=rest))
    # a door, and a light: hands off the knot of the scarf, a dip of the knees, and hands folded. The elbows stay out, so whoever has her arm keeps it
    KNOT = {**both((-.080, 1.085, .200)), 'handR^': (-1, -.35, -.2), 'handL^': (1, -.35, -.2)}; FOLD = {**both((-.088, .915, .262), .010, .034), 'handR^': (-1, -.45, -.3), 'handL^': (1, -.45, -.3)}
    C.append(Clip('sit', 1.8, [(0, rest), (.16, {'hips@': (0, .010, -.02), 'hips': (-2, 0, 0), 'chest': (-3, 0, 0), 'neck': (-8, 0, 0), 'head': (-12, 0, 0)}), (.50, {**KNOT, 'hips@': (0, -.005, -.01), 'neck': (-4, 0, 0), 'head': (-4, 0, 6)}), (.78, {**KNOT, 'head': (4, 0, 4), 'neck': (2, 0, 0), 'chest': (2, 0, 0), 'hips': (0, 0, 0)}), (1.12, {**FOLD, 'hips@': (0, -.085, -.02), 'hips': (9, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (10, 0, 0), 'head': (18, 0, 2)}), (1.5, {**FOLD, 'hips@': (0, -.015, 0), 'hips': (4, 0, 0), 'spine': (2, 0, 0), 'chest': (5, 0, 0), 'neck': (6, 0, 0), 'head': (13, 0, 7)}), (1.8, {**FOLD, 'hips@': (0, -.012, 0), 'head': (12, 0, 8)})], base=rest))
    # sits down where she is. It is only for a minute
    C.append(Clip('death', 1.6, [(0, rest), (.10, {'hips@': (0, -.02, -.06), 'hips': (-6, 4, 0), 'chest': (-8, 4, 3), 'neck': (-8, 0, 0), 'head': (-14, -6, 8), **both(HR + V(-.10, .10, .06))}), (.26, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hips@': (0, -.08, -.04), 'hips': (6, 0, 0)}), (.42, {'footL%': (.02, .06, .14, -6, 4), 'skirtF': (0, 0, 0)}), (.62, {**seat, 'hips@': (0, -.46, -.12), 'hips': (6, 0, 0), 'chest': (6, 0, 0), 'neck': (0, 0, 0), 'head': (2, 0, 0), 'handR>': (-.42, .34, .10), 'handL>': (.42, .36, .12)}), (.74, {**seat, 'hips@': (0, -.555, -.10), 'head': (12, 0, 0), 'handR>': (-.40, .26, .14), 'handL>': (.40, .27, .16)}), (1.12, {**seat, 'head': (4, 14, -4), 'neck': (0, 6, 0)}), (1.6, seat)], base=rest))
    return C


# ---------------------------------------------------------------- Perrin Lowe

STEP = .36          # height of what he sits down on at the end


def perrin(rig):
    PR, PL = (-1, -.4, -.7), (1, -.4, -.7); RF, D0 = rig.rest[rig.i('weapon')], rig.points['weapon']; HL, HAND = rig.rest[rig.i('handL')], rig.rest[rig.i('handR')] - RF; LAN = rig.rest[rig.i('lantern')]
    stick = lambda r, d, b=(0, 0, 1), **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, **k}; plant = lambda r, tip: stick(r, V(*tip) - V(*r))
    left = lambda p, a=(0, 0, 0), pole=PL: {'handL>': p, 'handL!': a, 'handL^': pole}
    at = lambda n, p, a=(0, 0, 0), w=1: {n + '=': (*p, *a, w)}
    EAR = V(.112, 1.835, .070) - PENCIL; IN = V(0, 1.36, .0)
    put = {'letter@': IN - LETTER, 'fan@': IN - UPV * .09 - FAN, 'pencil@': EAR, 'pencil': (96, 0, 0), **at('letter', IN, w=0), **at('fan', IN, w=0), **at('pencil', EAR + PENCIL, w=0), **at('lantern', LAN, w=0), **at('cap', CAPAT, w=0)}
    rest = {**STILL, 'jaw': (0, 0, 0), 'hips': (2, 0, 0), 'chest': (4, 0, 0), 'neck': (2, 0, 0), 'head': (-4, 0, 0), 'skirtF': (0, 0, 0), 'handR^': PR, 'holdL': 0, 'slide': 0, 'free': 0, 'lie': RF, **stick(RF, D0), **left(HL), **put}; C = []
    swap = lambda n, t, a, b: [(t - 1 / 30, a), (t, b)]

    def puff(t, ch, T=3.2, k=1.0, n=2): u = t / T; w = wave(u, n); add(ch, 'chest', -1.8 * k * w, 0, 0); add(ch, 'hips@', .006 * k * wave(u), -.004 + .005 * k * wave(u, n, -.05), 0); add(ch, 'handL>', 0, .006 * k * w, 0); add(ch, 'head', 1.4 * k * wave(u, n, -.1), 0, 0)
    # it was here. He looks up the lane, and down it, and pats the bag
    C.append(Clip('idle', 3.2, [(0, rest), (.45, {'head': (-4, 28, 0), 'neck': (2, 10, 0)}), (.9, {'head': (-6, 30, 0), 'neck': (2, 10, 0)}), (1.4, {'head': (-4, -26, 0), 'neck': (2, -9, 0), **left(HL)}), (1.8, {'head': (-6, -28, 0), 'neck': (2, -9, 0), **left((.33, 1.13, .10), (0, 30, 60), (1, -.2, -.8))}), (2.05, {'head': (10, 12, 0), 'neck': (6, 4, 0), **left((.36, 1.05, .07), (20, 30, 80), (1, -.2, -.8))}), (2.2, left((.37, 1.08, .07), (20, 30, 80), (1, -.2, -.8))), (2.35, {'head': (10, 12, 0), 'neck': (6, 4, 0), **left((.36, 1.05, .07), (20, 30, 80), (1, -.2, -.8))}), (2.8, {'head': (-2, 0, 0), 'neck': (2, 0, 0)})], True, puff, base=rest))

    def trudge(k, lean, run=False):
        def body(u, ch):
            add(ch, 'hips@', -.022 * k * wave(u, 1, .02), -.022 * k - .016 * k * wave(u, 2, .10), .02 * k); add(ch, 'hips', lean, 6 * k * wave(u, 1, .25), 3 * k * wave(u, 1, .02)); add(ch, 'spine', lean * .5, -4 * k * wave(u, 1, .25), 0); add(ch, 'chest', lean * .3 + 1.5 * wave(u, 2, .1), -4 * k * wave(u, 1, .24), -2 * k * wave(u)); add(ch, 'neck', -lean * .5, 0, 0); add(ch, 'head', -lean * .8 + 1.5 * wave(u, 2, .1), 0, 0)
            s_ = wave(u, 1, .22)
            if run: ch.update(stick(V(-.38, 1.10 + .03 * wave(u, 2, .2), .24 + .14 * s_), V(-.12, -.62, .62 + .25 * s_))); ch.update(left(V(.325, 1.16 + .015 * wave(u, 2, .2), .10), (0, 30, 60), (1, -.1, -.8)))
            else:
                q = (u + .52) % 1; z = .50 - .96 * q / .62 if q < .62 else -.46 + .96 * smooth(q, .62, 1.0); up = 0 if q < .62 else .10 * sin(pi * (q - .62) / .38); r = V(-.365, 1.0 + .012 * wave(u, 2, .2), .24 + .16 * s_); ch.update(plant(r, (-.42, .02 + up, .15 + z * .75))); ch['handL>'] = HL + V(.03, .0 + .01 * wave(u, 2, .2), .02 - .10 * s_); ch['handL!'] = (0, 10, 0)
        return body
    f, v = stride(1.0, .84, .60, .10, {'footL': 0, 'footR': .5}, (24, -14), 20, .025, trudge(1, 5)); C.append(Clip('walk', 1.0, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.70, 1.02, .50, .16, {'footL': 0, 'footR': .5}, (34, -14), 26, .025, trudge(1.6, 11, True)); C.append(Clip('run', .70, loop=True, extra=f, base=rest, speed=v))

    def talk(t, ch): u = t / 2.4; puff(t, ch, 2.4, .8); j = max(0, wave(u, 4)) * (.6 + .4 * wave(u, 1, .1)) + .5 * max(0, wave(u, 7, .2)) * max(0, -wave(u)); ch['jaw'] = V(1 + 12 * j, 0, 0); add(ch, 'head', -2 * j, 5 * wave(u, 1, .3), 4 * wave(u, 1, .1))
    # sorry, sorry, only him: a hand to the cap, and then nobody knows what to do with it
    PEAK = left((.215, 1.785, .235), (-28, -58, 0), (1, -.4, -.2)); SORRY = left((.30, 1.20, .38), (0, 25, -70))
    C.append(Clip('speak', 2.4, [(0, {**rest, **SORRY}), (.8, left((.34, 1.24, .36), (-6, 35, -80))), (1.5, left((.27, 1.18, .40), (0, 20, -60)))], True, talk, base={**rest, **SORRY}))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.03, -.06), 'spine': (-5, 5, 0), 'chest': (-7, 10, 3), 'neck': (-6, 0, 0), 'head': (-16, -8, 8), 'jaw': (10, 0, 0), **stick(RF + V(-.05, .08, -.02), (-.30, -.80, .40)), **left(HL + V(.10, .14, .04), (-20, 0, 0))}), (.16, {'chest': (7, 2, 0), 'spine': (2, 0, 0), 'head': (5, 0, -2), 'neck': (3, 0, 0), 'hips@': (0, -.02, -.01), 'jaw': (0, 0, 0)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.12, {'hips@': (0, -.02, 0), 'head': (4, 0, 0)}), (.28, {**PEAK, 'hips@': (0, .012, -.02), 'chest': (-3, 0, 0), 'neck': (-2, 0, 0), 'head': (-10, 0, 0)}), (.40, {**PEAK, 'head': (4, 0, 0), 'neck': (3, 0, 0), 'chest': (0, 0, 0)}), (.6, rest)], base=rest))
    # five of them, out of the bag and over the snow, faces up
    BAG = left((.33, 1.12, .06), (60, 20, 20), (1, .1, -.8)); hold = lambda p, a: {**left(p, a), }
    SW = [(.40, (.44, 1.26, .20), 50), (.50, (.34, 1.28, .50), 20), (.60, (.06, 1.24, .66), -20), (.72, (-.24, 1.24, .56), -60)]
    fan = lambda p, y, w=1: at('fan', V(*p) + rot(0, y, 0) @ V(0, .02, .10), (70, y, 0), w); arm = lambda p, y: left(p, (0, y, 70), (1, -.3, -.4))
    C.append(Clip('attack', 1.2, [(0, rest), (.20, {**BAG, 'hips': (4, 12, 0), 'chest': (6, 10, 0), 'neck': (4, 8, 0), 'head': (12, 16, 0), 'hips@': (0, -.03, 0)}), (.30, {**BAG, 'hips': (4, 14, 0), 'chest': (6, 14, 2)}), *swap('fan', .3333, fan((.36, 1.18, .10), 70, 0), fan((.36, 1.18, .10), 70, 1)), (.40, {**arm(*SW[0][1:]), **fan(*SW[0][1:]), 'hips': (2, 20, 0), 'spine': (0, 10, 0), 'chest': (2, 18, 0), 'neck': (2, -8, 0), 'head': (-2, -20, 0), 'footR%': (0, .02, .06, 0, 0)}),
        (.50, {**arm(*SW[1][1:]), **fan(*SW[1][1:]), 'footR%': (0, .04, .20, 0, -3)}), (.60, {**arm(*SW[2][1:]), **fan(*SW[2][1:]), 'hips@': (0, -.08, .13), 'hips': (10, -8, 0), 'spine': (5, -6, 0), 'chest': (6, -10, 0), 'neck': (-3, 6, 0), 'head': (-8, 10, 0), 'footR%': (0, 0, .28, 0, -4), 'footL%': (0, .01, -.04, 18, 0), 'jaw': (8, 0, 0)}), (.6333, fan((.02, 1.24, .68), -28, 0)), (.72, {**arm(*SW[3][1:]), 'hips': (8, -18, 0), 'spine': (4, -10, 0), 'chest': (4, -16, 0), 'head': (-6, 20, 0)}),
        (.96, {**left(HL + V(0, .06, .06)), 'hips@': (0, -.04, .05), 'hips': (4, -4, 0), 'spine': (2, 0, 0), 'chest': (4, -2, 0), 'neck': (0, 0, 0), 'head': (-4, 0, 0), 'jaw': (0, 0, 0), 'footR%': (0, .04, .10, 4, 0), 'footL%': (0, 0, 0, 0, 0)}), (1.2, rest)], base=rest, contact=.60))
    # twice, and not loudly
    K0, K1 = left((.10, 1.40, .42), (-70, 0, 0), (1, -.5, -.3)), left((.08, 1.42, .585), (-58, 0, 0), (1, -.5, -.3))
    C.append(Clip('reach', 1.1, [(0, rest), (.20, {**K0, 'hips@': (0, -.02, .02), 'hips': (6, -6, 0), 'head': (-4, 4, 6)}), (.30, {**K1, 'hips': (8, -8, 0)}), (.39, K0), (.50, {**K1, 'hips@': (0, -.03, .05), 'hips': (9, -9, 0), 'chest': (5, -4, 0), 'head': (-6, 6, 8)}), (.60, left((.12, 1.40, .44), (-70, 0, 0), (1, -.5, -.3))), (.82, {**K0, **left((.16, 1.34, .36), (-60, 0, 0)), 'head': (-2, -14, 12), 'neck': (2, -4, 0), 'hips': (7, 0, 0)}), (1.1, rest)], base=rest, contact=.50))
    # who is it for? One knee in the snow, the lantern held close
    LAID = {'free': 1, 'lie': V(-.50, .05, .30), 'shaft': unit(V(-.10, 0, -1)), 'bite': (-1, 0, 0)}; UPP = V(-.045, .98, .36); LH = V(.24, 1.00, .34)
    note = lambda p, a=(-52, 0, 0), w=1: at('letter', p, a, w)
    ADR = (-.050, 1.035, .43); reads = {**rest, **LAID, 'gripR': V(-.155, .985, .40), 'handR!': (-40, 40, 0), **left(LH, (0, -20, 0), (1, -.5, -.4)), 'lantern=': (.235, .97, .445, 0, 0, 0, 1), **note(ADR), 'hips@': (0, -.47, -.02), 'hips': (6, 0, 0), 'spine': (6, 0, 0), 'chest': (8, 0, 0), 'neck': (12, 0, 0), 'head': (16, 0, 0), 'footL%': (.02, 0, .30, 0, 6), 'footR%': (-.02, .055, -.30, 68, 0)}

    def spell(t, ch):
        u = t / 2.6; x = (u * 3) % 1; s_ = (x / .82 if x < .82 else 1 - smooth(x, .82, 1.0)) - .5; add(ch, 'head', 2.0 * math.floor(u * 3 % 3) * (1 if u < .97 else 0) * 0 + 1.5 * wave(u, 1, .75), -9 * s_, 0); add(ch, 'letter=', 0, .006 * wave(u, 2), 0, 2 * wave(u, 1, .1), 0, 0, 0); add(ch, 'gripR', 0, .006 * wave(u, 2), 0); d = V(.018 * wave(u, 1, .2), .014 * wave(u, 2, .1), .02 * wave(u)); add(ch, 'handL>', *d); add(ch, 'lantern=', *d, 0, 0, 0, 0); add(ch, 'chest', -1.8 * wave(u, 3), 0, 0); add(ch, 'jaw', 3 + 3 * wave(u, 6), 0, 0)
    C.append(Clip('kneel', 2.6, [(0, reads)], True, spell, base=reads))
    # he had it by heart
    lost = {**rest, **stick((-.42, 1.02, .20), (-.35, -1, .30)), **left((.30, 1.42, .52), (0, 0, 0), (1, -.6, -.3)), 'lantern=': (.285, 1.37, .60, 0, 0, 0, 1), 'hips@': (0, -.03, 0), 'hips': (4, 0, 0)}

    def lose(t, ch): u = t / 3.2; add(ch, 'head', 2 * wave(u, 4), 24 * wave(u, 2), 3 * wave(u, 2, .2)); add(ch, 'neck', 0, 9 * wave(u, 2), 0); d = V(.07 * wave(u, 2, .05), .025 * wave(u, 4), 0); add(ch, 'handL>', *d); add(ch, 'lantern=', *d, 0, 0, 0, 0); add(ch, 'hips@', .010 * wave(u, 4), .010 * wave(u, 8, .1), 0); add(ch, 'chest', -1.5 * wave(u, 4, .2), 6 * wave(u, 2, .05), 0); spun(rig, ch, 360 * u, paces(u))
    C.append(Clip('circle', 3.2, [(0, lost)], True, lose, base=lost))
    # into it, with both arms. It gives, and then there is more of it
    duck = {**stick((-.10, 1.60, .38), (.55, .80, .10)), **left((.17, 1.62, .34), (-80, -30, 0), (1, -.3, -.1)), 'handR^': (-1, -.3, -.1)}
    C.append(Clip('summon', 1.5, [(0, rest), (.30, {**duck, 'hips@': (0, -.10, -.10), 'hips': (4, 10, 0), 'spine': (8, 6, 0), 'chest': (10, 6, 0), 'neck': (10, 0, 0), 'head': (16, -8, 0), 'footL%': (0, 0, 0, 0, 0)}), (.58, {**duck, 'hips@': (0, -.13, -.13), 'hips': (6, 12, 0), 'spine': (10, 6, 0), 'chest': (12, 8, 0), 'head': (18, -8, 0)}), (.68, {'footL%': (0, .06, .20, 0, 3)}),
        (.80, {**stick((-.44, 1.42, .52), (-.75, .55, .35)), **left((.44, 1.42, .50), (-70, 40, 0), (1, -.4, -.2)), 'hips@': (0, -.13, .22), 'hips': (18, 0, 0), 'spine': (6, 0, 0), 'chest': (0, 0, 0), 'neck': (-6, 0, 0), 'head': (-10, 0, 0), 'jaw': (14, 0, 0), 'footL%': (0, 0, .38, 0, 5), 'footR%': (0, .015, -.08, 28, 0)}), (1.02, {**stick((-.48, 1.44, .48), (-.80, .50, .30)), **left((.48, 1.44, .46), (-70, 46, 0), (1, -.4, -.2)), 'hips@': (0, -.135, .23), 'hips': (18, 0, 0), 'footL%': (0, 0, .38, 0, 5), 'footR%': (0, .015, -.08, 28, 0), 'jaw': (6, 0, 0)}), (1.28, {**stick((-.38, 1.05, .30), (-.10, -1, .30)), **left(HL + V(.03, .06, .05)), 'hips@': (0, -.05, .08), 'hips': (6, 0, 0), 'handR^': PR, 'spine': (2, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (-4, 0, 0), 'jaw': (0, 0, 0), 'footL%': (0, .04, .14, 6, 3), 'footR%': (0, 0, 0, 0, 0)}), (1.5, rest)], base=rest, contact=.80))
    # excuse me
    C.append(Clip('attack2', 1.1, [(0, rest), (.26, {**stick((-.56, 1.36, -.02), (-.60, .55, -.55)), 'hips@': (-.03, -.03, -.05), 'hips': (0, -20, 0), 'spine': (0, -12, 0), 'chest': (0, -20, -3), 'neck': (0, 12, 0), 'head': (-2, 28, 0), **left((.24, 1.20, .30), (0, 0, 0))}), (.40, {**stick((-.58, 1.38, -.06), (-.50, .60, -.66)), 'footL%': (0, .02, .03, 0, 0)}), (.48, {**stick((-.50, 1.22, .36), (-.95, .0, .25)), 'footL%': (0, .05, .18, 0, 3)}),
        (.55, {**stick((-.12, 1.14, .62), (-.08, -.12, 1), (0, 1, 0)), 'hips@': (.03, -.09, .15), 'hips': (9, 10, 0), 'spine': (6, 8, 0), 'chest': (6, 12, 0), 'neck': (-4, -8, 0), 'head': (-8, -10, 0), 'jaw': (12, 0, 0), 'footL%': (0, 0, .30, 0, 5), 'footR%': (0, .01, -.04, 20, 0)}), (.66, {**stick((.24, 1.20, .50), (.90, .10, .35), (0, 1, 0)), 'hips': (6, 24, 0), 'spine': (4, 16, 0), 'chest': (3, 24, 2), 'neck': (0, -14, 0), 'head': (-4, -24, 0), **left((.40, 1.16, .16), (0, 30, 0))}), (.74, {**stick((.25, 1.22, .48), (.92, .15, .25), (0, 1, 0)), 'footL%': (0, 0, .30, 0, 5), 'footR%': (0, .01, -.04, 20, 0)}),
        (.92, {**stick((-.24, 1.08, .42), (.05, -1, .35)), **left(HL), 'hips@': (0, -.04, .06), 'hips': (4, 4, 0), 'spine': (2, 2, 0), 'chest': (4, 4, 0), 'neck': (2, 0, 0), 'head': (-4, -4, 0), 'jaw': (0, 0, 0), 'footL%': (0, .04, .12, 6, 3), 'footR%': (0, 0, 0, 0, 0)}), (1.1, rest)], base=rest, contact=.55))
    # in the snow, with the letter on his knee. He has got as far as the bottom of it
    KNEE = V(.10, .555, .335); W0 = V(-.035, .625, .285)
    pen = lambda p, w=1: at('pencil', p + V(-.018, .052, .012), (-24, 0, 28), w)
    snow = {**rest, **LAID, 'lie': V(-.52, .05, .22), 'gripR': W0 + V(-.055, .035, -.030), 'handR!': (10, 40, -30), 'handR^': (-1, -.2, -.5), **left((.235, .52, .235), (10, -10, -40), (1, .1, -.5)), **note(KNEE, (-64, -6, 0)), **pen(W0), 'hips@': (0, -.845, -.14), 'hips': (-4, 0, 0), 'spine': (10, 0, 0), 'chest': (12, 0, 0), 'neck': (12, 0, 0), 'head': (20, -4, 4), 'footL%': (.03, .0, .40, 0, 6), 'footR%': (-.10, .10, .62, -24, -22)}

    def writes(t, ch):
        u = t / 3.0; k = smooth(u, .06, .12) * (1 - smooth(u, .58, .64)); x = min(1, max(0, (u - .10) / .48)); q = .11 * x * k; d = V(q + .008 * k * wave(u, 24), .010 * (1 - k) + .004 * k * wave(u, 24, .25), .004 * k * wave(u, 24, .25)); up = smooth(u, .62, .74) * (1 - smooth(u, .92, 1.0)); d = d + V(-.02, .12, .03) * up
        add(ch, 'gripR', *d); add(ch, 'pencil=', *d, 0, 0, 0, 0); add(ch, 'head', -24 * up, 12 * up, 0); add(ch, 'neck', -10 * up, 0, 0); add(ch, 'chest', -4 * up - 1.4 * wave(u, 3), 0, 0)
    C.append(Clip('sit', 3.0, [(0, snow)], True, writes, base=snow))
    away = {**at('pencil', EAR + PENCIL + V(0, -.10, .05), w=0)}
    C.append(Clip('rise', 1.3, [(0, snow), (.20, {'head': (-6, 0, 0), 'neck': (0, 0, 0), **note(KNEE, (-64, -6, 0)), **pen(W0)}), *swap('letter', .30, {**note((.14, .70, .26), (-50, 0, 0), 1), **pen(W0, 1)}, {**note((.14, .70, .26), (-50, 0, 0), 0), **pen(W0, 0)}), (.44, {'gripR': (-.50, .13, .20), 'handL>': (.34, .16, .10), 'free': 1, 'lie': (-.52, .05, .22), 'shaft': LAID['shaft'], 'hips@': (0, -.70, .0), 'hips': (22, 0, 0), 'spine': (12, 0, 0), 'footL%': (0, 0, .22, 0, 4), 'footR%': (-.03, .02, .10, 0, -8)}), (.54, {'free': 0, 'gripR': (-.48, .24, .24), 'shaft': unit(V(-.10, -.12, -1)), 'bite': (-1, 0, 0)}),
        (.64, {'gripR': (-.46, .50, .32), 'shaft': unit(V(-.30, -.55, -.25)), 'bite': (-1, 0, .3)}), (.78, {**plant((-.42, .88, .36), (-.44, .02, .34)), 'hips@': (0, -.34, .05), 'hips': (20, 0, 0), 'spine': (10, 0, 0), 'chest': (8, 0, 0), 'head': (-8, 0, 0), **left((.26, .72, .34), (30, 0, 0)), 'footL%': (0, 0, .14, 0, 3), 'footR%': (0, .02, -.08, 20, 0)}), (1.04, {'hips@': (0, .005, .02), 'hips': (4, 0, 0), 'footL%': (0, .02, .04, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.3, rest)], base=rest))
    # hers
    HELD = (.0, 1.33, .40); two = {**LAID, 'free': 1, 'lie': (0, -3, 0), 'gripR': V(-.125, 1.27, .385), 'handR!': (-30, 40, 0), **left((.135, 1.24, .33), (-30, -30, 0)), **note(HELD, (-40, 0, 0))}
    base = {**rest, **{k: two[k] for k in ('free', 'lie', 'shaft', 'bite')}}
    C.append(Clip('snuffout', 2.0, [(0, {**base, 'gripR': (-.25, 1.10, .32), 'handR!': (0, 20, 0), **note((.20, 1.16, .30), (-20, 0, 0), 1)}), (.30, {**two, 'neck': (10, 0, 0), 'head': (12, 0, 0)}), (.60, {'head': (12, 8, 0)}), (.80, {'head': (14, -8, 0)}), (.84, {'head': (15, 8, 0)}), (1.02, {'head': (17, -7, 0)}), (1.16, {'head': (18, 0, 0), 'neck': (12, 0, 0), **two, 'chest': (5, 0, 0)}), (1.40, {**two, 'head': (18, 0, 0)}), (1.74, {'gripR': V(-.065, 1.40, .235), 'handR!': (-20, 70, 0), 'handL>': (.10, 1.31, .235), 'handL!': (-20, -60, 0), **note((.0, 1.40, .195), (-6, 0, 0)), 'chest': (0, 0, 0), 'spine': (-2, 0, 0), 'neck': (-6, 0, 0), 'head': (-12, 0, 4)}), (2.0, {'gripR': V(-.065, 1.40, .235), 'handL>': (.10, 1.31, .235), 'head': (-12, 0, 4)})], base=base))
    # a step at last. It turned out to be the right one
    CAPON = V(-.11, .60, .36); CR = (12, -14, 0)
    step = {**rest, **LAID, 'skirtF': (-20, 0, 0), 'lie': V(-.46, .03, .20), 'hips@': (0, STEP + .105 - 1.0, -.16), 'hips': (-4, 0, 0), 'spine': (6, 0, 0), 'chest': (10, 0, 0), 'neck': (6, 0, 0), 'head': (12, 0, 0), 'gripR': V(-.255, .600, .335), 'handR!': (20, 30, 40), 'handR^': (-1, -.2, -.5), **left((.17, .60, .27), (30, -20, 60), (1, -.1, -.5)), 'footL%': (.02, 0, .22, 0, 6), 'footR%': (-.02, 0, .17, 0, -8), **at('cap', CAPON, CR)}; no = lambda d: {k: v for k, v in d.items() if k != 'cap='}
    C.append(Clip('death', 2.8, [(0, rest), (.14, {'hips@': (0, -.02, -.04), 'chest': (-2, 0, 0), 'head': (-10, 0, 0)}), (.40, {'head': (10, 20, 0), 'neck': (4, 10, 0), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), **stick(RF, D0)}), (.60, {'skirtF': (0, 0, 0), 'footL%': (.01, .04, .12, 0, 3)}),
        (.95, {**no(step), 'free': 0, 'lie': step['lie'], **stick((-.42, .62, .24), (-.12, -.80, -.45)), 'hips@': (0, STEP + .13 - 1.0, -.17), 'hips': (14, 0, 0), 'spine': (10, 0, 0), 'chest': (8, 0, 0), 'head': (2, 0, 0)}), (1.06, {'hips@': (0, STEP + .100 - 1.0, -.16)}), (1.20, {'free': 0, 'gripR': (-.44, .24, .20), 'shaft': LAID['shaft'], 'bite': LAID['bite'], 'spine': (14, 0, 0), 'chest': (14, 0, 0)}), (1.28, {'free': 1}), (1.60, {'gripR': (-.150, 1.42, .11), 'handR!': (-60, 30, 0), 'spine': (4, 0, 0), 'chest': (2, 0, 0), 'neck': (4, 0, 0), 'head': (4, 0, 0), 'handR^': (-1, -.2, .1), **at('cap', (.0, 1.42, -.03), (5, 0, 0), 0)}),
        (1.6333, at('cap', (.0, 1.42, -.03), (5, 0, 0), 0)), (1.6667, at('cap', (.0, 1.43, .0), (5, 0, 0), 1)), (1.90, {**at('cap', (-.08, 1.20, .40), (20, -20, 0)), 'gripR': (-.22, 1.20, .40)}), (2.25, {**step, 'head': (14, 0, 0)}), (2.8, step)], base=rest))
    return C


UPV = V(0, 1, 0)

# ---------------------------------------------------------------- the Lamplighter

def lamplighter(rig):
    PR, PL = (-1, -.4, -.7), (1, -.3, -.7); RF = rig.rest[rig.i('weapon')]; HL = rig.rest[rig.i('handL')]; F = (0, 0, 1)
    pole = lambda r, d, b=F, hold=0, slide=.28, **k: {'gripR': r, 'shaft': unit(V(*d)), 'bite': b, 'holdL': hold, 'slide': slide, **k}
    rest = {**STILL, 'hat': (0, 0, 0), 'chest': (3, 0, 0), 'neck': (3, 0, 0), 'handR^': PR, 'handL^': PL, 'handL>': HL, 'free': 0, 'lie': RF, **pole(RF, (0, 1, 0))}; C = []
    # counts along the lane with his chin. One of them is out
    C.append(Clip('idle', 3.6, [(0, rest), (.5, {'head': (-2, 30, 0), 'neck': (3, 10, 0)}), (1.0, {'head': (-4, 18, 0), 'neck': (3, 6, 0)}), (1.5, {'head': (-4, 4, 0), 'neck': (3, 2, 0)}), (2.0, {'head': (-4, -12, 0), 'neck': (3, -4, 0), 'chest': (3, 0, 0)}), (2.5, {'head': (-10, -28, 8), 'neck': (0, -10, 0), 'chest': (1, -5, 0)}), (3.1, {'head': (-10, -28, 8), 'neck': (0, -10, 0), 'chest': (1, -5, 0)})], True,
                  lambda t, ch: (add(ch, 'hips@', .008 * wave(t / 3.6), -.003 + .003 * wave(t / 3.6, 2), 0), add(ch, 'spine', .8 * wave(t / 3.6, 2, .1), 0, .6 * wave(t / 3.6))), base=rest))
    SH = V(-.215, 1.545, .275)

    def lope(u, ch):
        add(ch, 'hips@', -.022 * wave(u, 1, .02), -.045 - .024 * wave(u, 2, .10), .02); add(ch, 'hips', 6, 8 * wave(u, 1, .25), 3 * wave(u, 1, .02)); add(ch, 'spine', 3, -5 * wave(u, 1, .25), 0); add(ch, 'chest', 1 + 1.5 * wave(u, 2, .1), -5 * wave(u, 1, .24), -2 * wave(u)); add(ch, 'neck', -5, 0, 0); add(ch, 'head', -4 + 2 * wave(u, 2, .1), 0, 0)
        ch.update(pole(SH + V(-.02 * wave(u, 1, .02), -.045 - .022 * wave(u, 2, .14), .05), (-.06, .60 + .04 * wave(u, 2, .3), -.78), (0, .7, .6))); s_ = wave(u, 1, .22); ch['handL>'] = HL + V(.01, .02 + .02 * wave(u, 2, .2), .06 - .22 * s_)
    f, v = stride(1.10, 1.12, .60, .13, {'footL': 0, 'footR': .5}, (28, -16), 24, .025, lope); C.append(Clip('walk', 1.10, loop=True, extra=f, base=rest, speed=v))
    def stalk(u, ch): lope(u, ch); add(ch, 'hips', 7, 0, 0); add(ch, 'spine', 3, 0, 0); add(ch, 'hips@', 0, -.03, .03); add(ch, 'neck', -4, 0, 0); add(ch, 'head', -6, 0, 0); add(ch, 'gripR', 0, -.05, .14); add(ch, 'handL>', 0, .06, -.02)
    f, v = stride(.80, 1.30, .50, .18, {'footL': 0, 'footR': .5}, (36, -16), 28, .025, stalk); C.append(Clip('run', .80, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {'hips@': (0, -.03, -.06), 'spine': (-6, 5, 0), 'chest': (-8, 10, 4), 'neck': (-6, 0, 0), 'head': (-16, -8, 9), 'hat': (-7, 0, 6), **pole(RF + V(-.04, .08, -.02), (-.14, 1, -.10)), 'handL>': HL + V(.12, .20, .08)}), (.17, {'chest': (6, 2, 0), 'spine': (2, 0, 0), 'head': (7, 0, -3), 'neck': (3, 0, 0), 'hips@': (0, -.02, -.01), 'hat': (3, 0, -2)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.14, {'hips@': (0, -.02, 0), 'head': (8, 0, 0), **pole(RF + V(0, .10, .02), (0, 1, .06))}), (.26, {**pole(RF + V(0, -.005, 0), (0, 1, 0)), 'hips@': (0, .012, .02), 'chest': (0, 0, 0), 'neck': (-6, 0, 0), 'head': (-10, 0, -6)}), (.42, {'neck': (-6, 0, 0), 'head': (-10, 0, -6), 'chest': (0, 0, 0)}), (.6, rest)], base=rest))
    # down with it, slowly, and it is lit. He is careful with this part
    DN = (0, -1, -.6); LOW = pole((-.20, 1.10, .26), (.10, -.72, .70), DN, 1, .30)
    C.append(Clip('attack', 1.7, [(0, rest), (.34, {**pole((-.32, 1.40, .30), (.05, 1, .22), F, 0), 'handL>': (.02, 1.46, .42), 'hips@': (0, .0, -.04), 'chest': (-3, -8, 0), 'head': (-4, 8, 0)}), (.46, {**pole((-.30, 1.40, .30), (.07, .92, .40), F, 1, .24)}), (.80, {**pole((-.24, 1.20, .20), (.11, -.30, .95), (0, -1, .2), 1, .28), 'hips@': (0, -.06, .04), 'hips': (8, -16, 0), 'spine': (6, -10, 0), 'chest': (6, -14, 0), 'neck': (0, 12, 0), 'head': (4, 20, 0), 'footL%': (0, .03, .16, 0, 3)}),
        (1.0, {**LOW, 'hips@': (0, -.13, .10), 'hips': (15, -18, 0), 'spine': (10, -10, 0), 'chest': (8, -14, 0), 'neck': (0, 12, 0), 'head': (4, 22, 0), 'footL%': (0, 0, .28, 0, 5), 'footR%': (0, .005, -.05, 10, 0)}), (1.18, {**LOW, 'hips@': (0, -.13, .10), 'hips': (15, -18, 0), 'spine': (10, -10, 0), 'chest': (8, -14, 0), 'footL%': (0, 0, .28, 0, 5), 'footR%': (0, .005, -.05, 10, 0)}), (1.42, {**pole((-.32, 1.36, .30), (.03, .80, .50), (0, -.4, .9), 0), 'handL>': (.12, 1.28, .34), 'hips@': (0, -.04, .04), 'hips': (4, -4, 0), 'spine': (2, -2, 0), 'chest': (3, -4, 0), 'neck': (3, 0, 0), 'head': (0, 4, 0), 'footL%': (0, .04, .12, 4, 3), 'footR%': (0, 0, 0, 0, 0)}), (1.7, rest)], base=rest, contact=1.0))
    # long, thin and straight, and out of the way with you
    POKE = {**pole((-.20, 1.28, .46), (.05, -.10, 1), (0, -1, 0), 1, .26), 'hips@': (0, -.15, .24), 'hips': (13, -20, 0), 'spine': (8, -14, 0), 'chest': (7, -20, 0), 'neck': (-6, 16, 0), 'head': (-12, 30, 0), 'footL%': (0, 0, .46, 0, 5), 'footR%': (0, .02, -.10, 30, 0)}
    C.append(Clip('attack2', 1.1, [(0, rest), (.22, {**pole((-.34, 1.30, .05), (.18, .25, .95), (0, -1, .3), 1, .30), 'hips@': (0, -.05, -.06), 'hips': (2, -20, 0), 'spine': (0, -12, 0), 'chest': (0, -16, 0), 'neck': (0, 14, 0), 'head': (-2, 26, 0)}), (.38, {**pole((-.36, 1.28, -.08), (.16, .06, 1), (0, -1, .1), 1, .32), 'hips@': (0, -.07, -.10), 'hips': (2, -26, 0), 'spine': (0, -16, 0), 'chest': (0, -20, 0), 'neck': (0, 18, 0), 'head': (-2, 34, 0), 'footL%': (0, .02, .04, 0, 0)}), (.48, {'footL%': (0, .06, .32, 0, 4)}), (.55, POKE), (.66, {**POKE, **pole((-.20, 1.27, .45), (.05, -.12, 1), (0, -1, 0), 1, .26)}),
        (.88, {**pole((-.33, 1.26, .24), (.05, .72, .60), (0, -.6, .8), 0), 'handL>': (.14, 1.20, .32), 'hips@': (0, -.06, .08), 'hips': (5, -6, 0), 'spine': (3, -4, 0), 'chest': (4, -4, 0), 'neck': (0, 4, 0), 'head': (-2, 6, 0), 'footL%': (0, .04, .18, 6, 3), 'footR%': (0, 0, 0, 0, 0)}), (1.1, rest)], base=rest, contact=.55))
    # and that one
    UPR = {**pole((-.215, 1.66, .36), (.05, .94, .34), (0, -.3, 1), 0), 'handL>': (.30, 1.24, .20), 'handR^': (-1, -.4, -.2), 'hips@': (0, .035, .05), 'hips': (-2, 0, 0), 'spine': (-5, 0, 0), 'chest': (-6, -6, 2), 'neck': (-8, 0, 0), 'head': (-20, 4, 0), 'footL%': (0, 0, .10, 18, 0), 'footR%': (0, 0, 0, 22, 0)}
    C.append(Clip('snuffout', 1.5, [(0, rest), (.30, {**pole((-.27, 1.18, .30), (.02, 1, .10), F, 0), 'handL>': (.28, 1.10, .16), 'hips@': (0, -.06, 0), 'hips': (4, 0, 0), 'head': (-10, 0, 0), 'footL%': (0, 0, 0, 0, 0)}), (.74, UPR), (.82, {**UPR, **pole((-.215, 1.70, .36), (.05, .95, .32), (0, -.3, 1), 0), 'handL>': (.30, 1.24, .20)}), (.90, {**UPR, **pole((-.215, 1.60, .37), (.05, .93, .37), (0, -.3, 1), 0), 'handL>': (.30, 1.24, .20), 'hips@': (0, .02, .05)}), (1.04, {**UPR, 'head': (-12, 4, 6)}), (1.24, {**pole((-.32, 1.24, .28), (0, 1, .06), F, 0), 'handL>': (.12, 1.18, .28), 'handR^': PR, 'hips@': (0, -.03, 0), 'hips': (2, 0, 0), 'spine': (0, 0, 0), 'chest': (3, 0, 0), 'neck': (3, 0, 0), 'head': (4, 0, 0), 'footL%': (0, 0, .0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.5, rest)], base=rest, contact=.90))
    # somebody has opened a door. The hat comes off over the flame, and is held where a hat is held
    hat = lambda p, a=(0, 0, 0), w=1: {'hat=': (*p, *a, w)}; h0 = {**rest, 'chest': (0, 0, 0), 'neck': (0, 0, 0)}; ON = V(*rig.rest[rig.i('hat')]); BRIM = {'handL!': (-70, -20, 0), 'handL^': (1, -.35, .1)}
    HEART = {**hat((.035, 1.440, .285), (78, 0, 0)), 'handL>': (.205, 1.375, .300), 'handL!': (-30, -60, 0), 'handL^': (.45, -1, -.35)}
    C.append(Clip('sit', 2.0, [(0, {**rest, **hat(ON, w=0), 'handL!': (0, 0, 0)}), (.18, {**h0, 'hips@': (0, .010, -.03), 'head': (-10, 0, 0), 'handL>': (.33, 1.42, .20)}), (.48, {**h0, **BRIM, **hat(ON, w=0), 'hips@': (0, .005, -.01), 'head': (0, 0, 0), 'handL>': (.235, 1.905, .115)}), (.4667 + 1 / 15, {**hat(ON, w=1), **BRIM, 'head': (0, 0, 0), 'handL>': (.235, 1.905, .115)}), (.80, {**hat((.030, 2.235, .075), (6, 0, -10)), **BRIM, 'handL>': (.255, 2.115, .150), 'head': (3, 0, 0)}), (1.02, {**hat((.10, 2.06, .33), (30, 0, -14)), 'handL>': (.31, 1.95, .34), 'handL!': (-60, -40, 0)}), (1.34, {**HEART, 'neck': (7, 0, 0), 'head': (10, 0, 0), 'chest': (5, 0, 0), 'spine': (3, 0, 0)}),
        (1.62, {**HEART, 'hips@': (0, -.030, 0), 'hips': (3, 0, 0), 'spine': (6, 0, 0), 'chest': (8, 0, 0), 'neck': (11, 0, 0), 'head': (16, 0, 3)}), (2.0, {**HEART, 'hips@': (0, -.022, 0), 'hips': (2, 0, 0), 'spine': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (9, 0, 0), 'head': (13, 0, 5)})], base={**rest, **hat(ON, w=0), 'handL!': (0, 0, 0)}))
    # it can go beside him for once
    BY = {'free': 1, 'lie': V(-.52, .045, .30), 'shaft': unit(V(-.10, 0, 1)), 'bite': (-1, .5, 0)}
    low = {'hips@': (0, -.86, -.06), 'hips': (8, 0, 2), 'spine': (12, 0, 2), 'chest': (16, 0, 2), 'neck': (10, 0, 0), 'head': (20, 8, 6), 'hat': (0, 0, 0), 'handL>': (.17, .60, .26), 'gripR': V(-.14, .56, .34), 'handL^': (1, -.1, -.4), 'handR^': (-1, -.1, -.4), 'footL%': (.02, .06, -.30, 72, 0), 'footR%': (-.03, .06, -.38, 74, 0)}
    C.append(Clip('death', 2.0, [(0, rest), (.12, {'hips@': (0, -.03, -.06), 'spine': (-5, 0, 0), 'chest': (-7, 4, 0), 'neck': (-4, 0, 0), 'head': (-14, 0, 6), 'hat': (-6, 0, 0)}), (.34, {'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0), 'hat': (0, 0, 0)}), (.74, {**low, **pole((-.42, .92, .30), (-.04, 1, .02)), 'free': 0, 'hips@': (0, -.78, .0), 'hips': (4, 0, 0), 'spine': (4, 0, 0), 'chest': (6, -6, 0), 'neck': (2, 0, 0), 'head': (4, -14, 0), 'footL%': (.02, .05, -.24, 60, 0), 'footR%': (-.03, .05, -.30, 62, 0)}), (1.16, {**pole((-.50, .16, .40), (-.10, .05, 1), (-1, .5, 0)), 'free': 0, 'hips': (18, 0, -4), 'spine': (14, 0, -4), 'chest': (16, -6, -4)}), (1.24, {**BY, 'gripR': V(-.50, .16, .40), 'lie': V(-.50, .10, .40)}), (1.32, BY), (1.60, {**low, 'chest': (19, 0, 2)}), (2.0, {**low, **BY})], base=rest))
    return C


# ---------------------------------------------------------------- the Coalman

def coalman(rig):
    PR, PL = (-1, -.5, -.4), (1, -.5, -.4)
    sack = lambda n, p, y=0.0, r=0.0, empty=0.0: {'sack=': (*n, p, y, r, 1), 'load@': (0, .26 * empty, 0)}
    def fists(n, w=.085, a=(0, 0, 0), h=0.0): n = V(*n); return {'handR>': n + V(-w, h, -.05), 'handL>': n + V(w, h, -.05)}
    ON = V(-.185, 1.665, .245); SIDE = V(.40, .93, .30); BENT = {'hips@': (0, -.05, .02), 'hips': (12, 0, 0), 'spine': (10, 0, 0), 'chest': (9, 4, 2), 'neck': (-8, 0, 0), 'head': (-14, 0, 0)}
    rest = {**STILL, 'flap': (0, 0, 0), **BENT, 'handR^': (-1, -.6, .1), 'handL^': PL, 'handR>': ON + V(-.02, -.03, .07), 'handR!': (-60, 0, 20), 'handL>': SIDE, 'handL!': (0, 0, 0), **sack(ON, 66)}; FREE = {'handR!': (0, 0, 0), 'handL!': (0, 0, 0)}; C = []
    def bob(t, ch, T=3.4): u = t / T; d = V(.010 * wave(u), -.005 + .008 * wave(u, 2, .1), 0); add(ch, 'hips@', *d); add(ch, 'handR>', *d); add(ch, 'sack=', *d, 1.5 * wave(u, 2, .2), 0, 0, 0); add(ch, 'chest', -1.5 * wave(u, 2), 0, 0); add(ch, 'handL>', *d)
    # hitches it up. He is not stopping
    H = V(0, .055, .01); C.append(Clip('idle', 3.4, [(0, rest), (.6, {'head': (-14, 20, 0)}), (1.3, {'head': (-14, -16, 0)}), (1.9, {'hips@': (0, -.05, .02), 'head': (-8, 0, 0), 'handR>': rest['handR>'], 'sack=': rest['sack='], 'spine': (10, 0, 0)}), (2.08, {'hips@': (0, -.09, .02), 'spine': (12, 0, 0)}), (2.24, {'hips@': (0, -.03, .02), 'spine': (7, 0, 0), 'handR>': rest['handR>'] + H, 'sack=': (*(ON + H * 1.4), 72, 0, 0, 1)}), (2.44, {'hips@': (0, -.06, .02), 'handR>': rest['handR>'], 'sack=': rest['sack=']}), (2.7, {'hips@': (0, -.05, .02), 'spine': (10, 0, 0)})], True, bob, base=rest))

    def plod(u, ch): k = wave(u, 1, .02); d = V(-.040 * k, -.025 - .022 * wave(u, 2, .10), .03); add(ch, 'hips@', *d); add(ch, 'hips', 5, 5 * wave(u, 1, .25), 4 * k); add(ch, 'spine', 2, -3 * wave(u, 1, .25), 0); add(ch, 'chest', 2 * wave(u, 2, .1), -3 * wave(u, 1, .24), -2 * k); add(ch, 'head', -6 + 2 * wave(u, 2, .1), 0, -2 * k); d = d + V(-.015 * k, -.035, .085); add(ch, 'handR>', *d); add(ch, 'sack=', *d, 3 * wave(u, 2, .2), 0, 4 * wave(u, 1, .1), 0); add(ch, 'handL>', d[0], d[1], d[2] - .13 * wave(u, 1, .22))
    f, v = stride(1.20, .78, .64, .09, {'footL': 0, 'footR': .5}, (18, -10), 16, .035, plod); C.append(Clip('walk', 1.20, loop=True, extra=f, base=rest, speed=v))
    f, v = stride(.8667, .92, .57, .12, {'footL': 0, 'footR': .5}, (24, -12), 22, .035, plod); C.append(Clip('run', .8667, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.07, {'hips@': (0, -.07, -.04), 'spine': (4, 5, 0), 'chest': (2, 10, 4), 'neck': (-12, 0, 0), 'head': (-20, -8, 8), 'handL>': SIDE + V(.06, .16, .05), 'sack=': (*(ON + V(.02, .0, -.05)), 58, 0, 6, 1), 'handR>': rest['handR>'] + V(.02, 0, -.05)}), (.17, {'chest': (12, 4, 2), 'spine': (12, 0, 0), 'head': (-10, 0, -3), 'hips@': (0, -.07, .02)}), (.3, rest)], base=rest))
    C.append(Clip('alert', .6, [(0, rest), (.14, {'head': (-8, 0, 0)}), (.30, {'hips@': (0, -.03, .0), 'spine': (6, 0, 0), 'chest': (4, 4, 2), 'neck': (-10, 0, 0), 'head': (-22, 0, 6), 'handL>': (.34, 1.22, .42)}), (.42, {'head': (-22, 0, 6), 'neck': (-10, 0, 0), 'handL>': (.34, 1.20, .42)}), (.6, rest)], base=rest))

    def blow(name, L, dip, high, hit, k, load):
        N0, N1, N2 = V(-.10, 1.74, .16), V(-.02, 2.02, .06), V(0, .95, .80); end = {**rest, 'sack=': (*ON, 66 + 360, 0, 0, 1)}; em = {'load@': (0, .26 * load, 0)}
        C.append(Clip(name, L, [(0, {**rest, **em}), (dip, {'hips@': (0, -.17, .0), 'hips': (14, 0, 0), 'spine': (10, 0, 0), 'chest': (10, 0, 0), 'neck': (-8, 0, 0), 'head': (-12, 0, 0), 'handR>': N0 + V(-.09, -.04, -.02) + V(0, -.12, .12), 'handL>': N0 + V(.09, -.04, .0) + V(0, -.12, .12), 'handR!': (-70, 0, 10), 'handL!': (-70, 0, -10), 'sack=': (*(N0 + V(0, -.12, .12)), 60, 0, 0, 1), 'handL^': (1, -.5, .1)}),
            (high, {'hips@': (0, .015, -.05), 'hips': (-3, 0, 0), 'spine': (-6, 0, 0), 'chest': (-8, 0, 0), 'neck': (-2, 0, 0), 'head': (-4, 0, 0), 'handR>': N1 + V(-.09, -.08, 0), 'handL>': N1 + V(.09, -.08, 0), 'handR!': (-160, 0, 0), 'handL!': (-160, 0, 0), 'handR^': (-1, .1, .4), 'handL^': (1, .1, .4), 'sack=': (*N1, 140, 0, 0, 1), 'footL%': (0, 0, 0, 0, 0)}), (high + (hit - high) * .55, {'footL%': (0, .07, .28, 0, 4), 'sack=': (*V(0, 1.86, .52), 215, 0, 0, 1), 'handR>': V(-.09, 1.78, .44), 'handL>': V(.09, 1.78, .44)}),
            (hit, {'hips@': (0, -.24, .20), 'hips': (24, 0, 0), 'spine': (16, 0, 0), 'chest': (14, 0, 0), 'neck': (-14, 0, 0), 'head': (-22, 0, 0), 'handR>': N2 + V(-.09, .02, -.06), 'handL>': N2 + V(.09, .02, -.06), 'handR!': (-40, 0, 0), 'handL!': (-40, 0, 0), 'handR^': (-1, .1, -.2), 'handL^': (1, .1, -.2), 'sack=': (*N2, 324, 0, 0, 1), 'footL%': (0, 0, .44, 0, 6), 'footR%': (0, .015, -.08, 26, 0), **em}), (hit + .10 * k, {'sack=': (*(N2 + V(0, -.05, .01)), 330, 0, 0, 1), 'handR>': N2 + V(-.09, -.03, -.05), 'handL>': N2 + V(.09, -.03, -.05), 'hips@': (0, -.255, .20), 'load@': (0, .26 * load + .05, 0)}),
            (hit + .30 * k, {'sack=': (*(N2 + V(0, -.02, -.04)), 338, 0, 0, 1), 'handR>': N2 + V(-.09, .0, -.10), 'handL>': N2 + V(.09, .0, -.10), 'hips@': (0, -.22, .18), 'hips': (22, 0, 0), 'footL%': (0, 0, .44, 0, 6), 'footR%': (0, .015, -.08, 26, 0)}), (hit + .56 * k, {'sack=': (-.52, 1.22, .36, 386, 0, 0, 1), 'handR>': (-.52, 1.17, .33), 'handR!': (-20, 0, 0), 'handL>': (.30, 1.10, .40), 'handL!': (0, 0, 0), 'hips@': (0, -.10, .10), 'hips': (14, -8, 0), 'spine': (8, -6, 0), 'chest': (8, -8, 0), 'neck': (-8, 0, 0), 'head': (-12, 8, 0), 'handR^': (-1, -.5, -.3), 'handL^': PL, 'footL%': (0, .05, .18, 6, 3), 'footR%': (0, 0, 0, 0, 0)}), (L - .12 * k, {'sack=': (-.30, 1.70, .26, 424, 0, 0, 1), 'handR>': (-.30, 1.66, .28), 'handR^': (-1, -.6, .1)}), (L, {**end, **em})], base=rest, contact=hit))
    blow('attack', 2.0, .34, .82, 1.10, 1.0, 0); blow('attack2', 1.4, .22, .54, .75, .72, .35)
    # empty. That was all of it. His hands are cold
    DOWN = sack((.50, .46, .34), -6, 0, -4, 1.0)
    cold = {**rest, **FREE, **DOWN, 'hips@': (0, -.02, 0), 'hips': (4, 0, 0), 'spine': (4, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (4, 0, 0), 'handR^': (-1, -.7, -.2), 'handL^': (1, -.7, -.2), 'handR>': (-.16, 1.24, .46), 'handL>': (.16, 1.24, .46), 'handR!': (-10, 0, 0), 'handL!': (-10, 0, 0)}

    def beats(t, ch):
        u = t / 2.4; q = u * 2 % 1; a = smooth(u, .46, .54) * (1 - smooth(u, .94, 1.0)) if u < .94 else 1 - smooth(u, .94, 1.0); n = 3 * q; c = abs(cos(pi * n)); clap = V(.075 + .20 * (1 - c), 0, 0)
        for s, h in ((-1, 'handR>'), (1, 'handL>')): hug = V(-s * (.17 - .62 * (1 - c)), 1.42 + .05 * s * c, .34 - .16 * (1 - c)); ch[h] = V(s * clap[0], 1.24 + .02 * wave(u, 2), .46) * (1 - a) + hug * a
        add(ch, 'hips@', .014 * wave(u, 2), -.012 * c, 0); add(ch, 'chest', 3 * c, 0, 0); add(ch, 'head', 3 * c, 8 * wave(u), 0); add(ch, 'hips', 0, 0, 1.5 * wave(u, 2))
        for f, ph in (('footL%', 0), ('footR%', .5)): add(ch, f, 0, .045 * max(0, wave(u, 2, ph)) ** 2, 0, 0, 0)
    C.append(Clip('stuck', 2.4, [(0, cold)], True, beats, base=cold))
    # there is always snow
    M = V(.24, .60, .56); G = {'handL>': M + V(.10, .02, -.06), 'handL!': (-30, -20, 0), 'handL^': (1, .1, -.3)}; dig = lambda y: {'handR>': (-.30, .16 + y, .66), 'handR!': (50, 0, 0), 'handR^': (-1, .3, -.3)}; tip = {'handR>': (.10, .74, .56), 'handR!': (0, -40, 60), 'handR^': (-1, .1, -.2)}
    stoop = {'hips@': (0, -.36, .0), 'hips': (32, 0, 0), 'spine': (18, 0, 0), 'chest': (14, 0, 0), 'neck': (-6, 0, 0), 'head': (-4, 8, 0), 'footL%': (.04, 0, .10, 0, 8), 'footR%': (-.05, 0, -.04, 0, -8)}
    C.append(Clip('summon', 2.0, [(0, cold), (.24, {**stoop, **G, **dig(.10), **sack(M, -6, 0, 0, 1.0)}), (.34, {**dig(0), 'load@': (0, .26, 0)}), (.50, {**tip, 'chest': (12, 6, 0)}), (.60, {'load@': (0, .20, 0)}), (.68, {**dig(0), 'chest': (15, -4, 0)}), (.84, {**tip, 'chest': (12, 6, 0)}), (.92, {'load@': (0, .11, 0)}), (1.02, {**dig(0), 'chest': (15, -4, 0)}), (1.20, {**tip, **stoop, **G, 'chest': (12, 6, 0), 'load@': (0, .05, 0), 'sack=': (*M, 0, 0, 0, 1)}), (1.32, {'load@': (0, 0, 0), 'handR>': M + V(-.06, .02, -.04), 'handR!': (-20, 0, 0), 'sack=': (*(M + V(0, .06, 0)), 0, 0, 0, 1)}),
        (1.62, {'sack=': (-.50, 1.18, .42, 14, 0, 0, 1), 'handR>': (-.50, 1.14, .38), 'handR!': (-30, 0, 0), 'handL>': (.02, 1.10, .52), 'handL!': (-20, 0, 0), 'hips@': (0, -.12, .02), 'hips': (14, -12, 0), 'spine': (8, -8, 0), 'chest': (6, -10, 0), 'handR^': (-1, -.5, -.3), 'handL^': PL, 'footL%': (0, 0, .04, 0, 4), 'footR%': (0, 0, 0, 0, 0)}), (1.84, {'sack=': (-.32, 1.72, .26, 62, 0, 0, 1), 'handR>': (-.32, 1.68, .28), 'handR^': (-1, -.6, .1)}), (2.0, rest)], base=rest, contact=1.20))
    # and he sat down
    UNDER = sack((0, .245, -.16), 88, 0, 0, .3); seat = {**rest, **FREE, **UNDER, 'hips@': (0, -.445, -.42), 'hips': (2, 0, 0), 'spine': (12, 0, 0), 'chest': (14, 0, 2), 'neck': (6, 0, 0), 'head': (16, 6, 6), 'handR>': (-.20, .74, .10), 'handL>': (.21, .74, .08), 'handR!': (40, 20, 0), 'handL!': (40, -20, 0), 'handR^': (-1, 0, -.4), 'handL^': (1, 0, -.4), 'footL%': (.03, 0, .02, 0, 10), 'footR%': (-.04, 0, -.06, 0, -12)}
    C.append(Clip('death', 2.2, [(0, rest), (.12, {'hips@': (0, -.05, -.04), 'spine': (2, 0, 0), 'chest': (0, 6, 4), 'neck': (-10, 0, 0), 'head': (-20, 0, 6)}), (.50, {'sack=': (-.50, 1.10, .20, 30, 0, 0, 1), 'handR>': (-.50, 1.06, .16), 'handR^': PR, 'hips': (12, -10, 0), 'spine': (10, -6, 0), 'chest': (8, -8, 0), 'head': (4, -20, 0), 'neck': (0, -8, 0)}), (.80, {'sack=': (-.34, .50, .06, 60, 0, 0, 1), 'handR>': (-.44, .62, .10), 'hips@': (.04, -.26, -.02), 'hips': (26, -10, -4), 'handL>': (.34, .84, .30), 'footL%': (0, 0, 0, 0, 0), 'footR%': (0, 0, 0, 0, 0)}), (1.0, {**UNDER, 'handR>': (-.46, .70, .04), 'hips@': (.02, -.26, -.14)}), (1.32, {**seat, 'load@': (0, .04, 0), 'hips@': (0, -.41, -.42), 'hips': (14, 0, 0), 'chest': (10, 0, 0), 'head': (0, 0, 0), 'neck': (0, 0, 0)}), (1.44, {**seat, 'hips@': (0, -.46, -.42), 'head': (6, 0, 0)}), (1.70, {**seat, 'spine': (4, 0, 0), 'chest': (2, 0, 0), 'neck': (-4, 0, 0), 'head': (-8, 0, 0)}), (2.2, seat)], base=rest))
    return C


# ---------------------------------------------------------------- a goose

def goose(rig):
    FE = V(0, .30, -1.0); shut = {'wingL': (-116, 97, 0), 'wingR': (-116, -97, 0), 'tipL': (0, 6, 6), 'tipR': (0, -6, -6)}
    rest = {**STILL, 'neck2': (0, 0, 0), 'neck3': (0, 0, 0), 'jaw': (0, 0, 0), 'tail1': (0, 0, 0), 'feather@': (0, -3, 0), 'feather': (0, 0, 0), **shut}; C = []
    out = lambda up=0.0, tip=0.0, back=0.0, pit=0.0: {'wingL': (pit, back, up), 'wingR': (pit, -back, -up), 'tipL': (0, back * .5, tip), 'tipR': (0, -back * .5, -tip)}
    neck = lambda a, b, c, h, y=0.0, j=0.0: {'neck': (a, y * .3, 0), 'neck2': (b, y * .3, 0), 'neck3': (c, y * .2, 0), 'head': (h, y * .4, 0), 'jaw': (j, 0, 0)}
    # one eye, and the other eye, and something under a wing
    C.append(Clip('idle', 3.2, [(0, {**rest, **neck(-6, 6, 2, -2)}), (.35, neck(-10, 8, 4, -2, 60)), (.95, neck(-10, 8, 4, -2, 62)), (1.15, neck(-6, 6, 2, -2, -50)), (1.6, neck(-8, 8, 2, -2, -54)), (1.95, {'neck': (-20, -30, 0), 'neck2': (-10, -60, 0), 'neck3': (30, -40, 0), 'head': (50, -20, 0), 'jaw': (0, 0, 0)}), (2.15, {'head': (62, -20, 0), 'jaw': (8, 0, 0)}), (2.3, {'head': (50, -20, 0), 'jaw': (0, 0, 0)}), (2.45, {'neck': (-20, -30, 0), 'neck2': (-10, -60, 0), 'neck3': (30, -40, 0), 'head': (62, -20, 0), 'jaw': (8, 0, 0), 'tail1': (0, 0, 0)}), (2.85, {**neck(-6, 6, 2, -2), 'tail1': (0, 22, 0)}), (2.95, {'tail1': (0, -22, 0)}), (3.05, {'tail1': (0, 16, 0)})], True, lambda t, ch: add(ch, 'hips@', 0, .003 * wave(t / 3.2, 2), 0), base=rest))

    def waddle(k, w=9): return lambda u, ch: (add(ch, 'hips@', -.022 * k * wave(u, 1, .02), -.008 - .008 * wave(u, 2, .1), 0), add(ch, 'hips', 2, 7 * k * wave(u, 1, .25), w * wave(u, 1, .02)), add(ch, 'chest', 0, -3 * k * wave(u, 1, .25), -.5 * w * wave(u, 1, .02)), add(ch, 'neck', 4 + 9 * wave(u, 2, .10), 0, -.3 * w * wave(u, 1, .02)), add(ch, 'neck2', -6 * wave(u, 2, .10), 0, 0), add(ch, 'head', -4 - 5 * wave(u, 2, .10), 0, 0), add(ch, 'tail1', 0, 14 * wave(u, 1, .3), 0))
    f, v = stride(.5333, .21, .60, .045, {'footL': 0, 'footR': .5}, (40, -10), 30, .018, waddle(1)); C.append(Clip('walk', .5333, loop=True, extra=f, base=rest, speed=v))
    C.append(Clip('hit', .3, [(0, rest), (.06, {**neck(-24, 20, 20, -10, 0, 22), 'hips@': (0, -.02, -.04), 'hips': (-12, 8, 6), **out(24, 10, 40, -20)}), (.17, {**neck(12, 6, 0, -14, 0, 8), 'hips@': (0, -.02, -.01), 'hips': (4, 0, 0), 'wingL': (-90, 76, 0), 'wingR': (-90, -76, 0)}), (.3, rest)], base=rest))
    # they were here first
    C.append(Clip('alert', .7, [(0, rest), (.14, {**neck(-14, -2, 6, 6), 'hips@': (0, .010, -.015), 'hips': (-12, 0, 0), **out(28, 6, 45, -15)}), (.26, {**neck(-10, -4, 6, 4, 0, 6), **out(36, 12, 30, 5)}), (.42, {**neck(34, 30, 8, -58, 0, 30), 'hips@': (0, -.010, .03), 'hips': (2, 0, 0), **out(30, 14, 28, 0)}), (.50, neck(32, 32, 8, -56, 10, 26)), (.58, neck(34, 30, 8, -58, -8, 30)), (.7, {**neck(40, 32, 10, -72, 0, 20), **out(24, 10, 20, 0), 'hips@': (0, -.012, .02), 'hips': (4, 0, 0)})], base=rest))
    c = C[-1]; C.append(Clip('attack', .7, base=rest, contact=.70)); C[-1].tracks = c.tracks      # that is how it begins: then `run`
    low = {**rest, **neck(46, 34, 10, -80, 0, 22), 'hips': (6, 0, 0), 'hips@': (0, -.012, .02), **out(12, 0, 14)}

    def flap(n, a=30, c=8):
        def body(u, ch): w = wave(u, n); w2 = wave(u, n, -.14); add(ch, 'wingL', -10 * wave(u, n, .25), 0, a * w); add(ch, 'wingR', -10 * wave(u, n, .25), 0, -a * w); add(ch, 'tipL', 0, 0, a * .9 * w2); add(ch, 'tipR', 0, 0, -a * .9 * w2); add(ch, 'hips@', 0, -.010 * w, 0)
        return body
    def going(u, ch): flap(1)(u, ch); waddle(.8, 5)(u, ch)
    f, v = stride(.2667, .31, .30, .06, {'footL': 0, 'footR': .5}, (50, -10), 40, .015, going); C.append(Clip('run', .2667, loop=True, extra=f, base=low, speed=v))
    # which way was it
    lost = {**rest, **neck(-4, 6, 4, -4, 0, 18), 'hips': (-6, 0, 10), 'hips@': (-.36, -.005, 0), **out(20, 0, 16)}

    def ring(t, ch):
        T = 1.2; u = t / T; g, _ = stride(.30, .30, .40, .05, {'footL': 0, 'footR': .5}, (40, -10), 30, .015, None); g(t, ch)
        for k in ('footL%', 'footR%'): add(ch, k, -.36, 0, 0, 0, 0)
        flap(5, 28)(u, ch); add(ch, 'neck', 0, 0, 6 * wave(u, 2)); add(ch, 'head', 0, 24 * wave(u, 2, .1), 0); add(ch, 'jaw', 8 * wave(u, 6), 0, 0); spun(rig, ch, -360 * u)
    C.append(Clip('circle', 1.2, [(0, lost)], True, ring, base=lost))
    # told to for once, by a light. Down behind first, a shake of the wings, and one eye on the door
    down = {**rest, 'hips@': (0, -.222, .01), 'hips': (0, 0, 0), 'footL%': (-.01, .0, .02, 0, 14), 'footR%': (.01, .0, .02, 0, -14)}
    C.append(Clip('sit', 1.6, [(0, rest), (.14, neck(-16, -2, 8, 8)), (.42, {**down, **neck(-4, 4, 2, -4), 'hips@': (0, -.17, -.02), 'hips': (-10, 0, 0), 'wingL': (-86, 76, 6), 'wingR': (-86, -76, -6)}), (.62, {**down, 'hips': (3, 0, 0), 'wingL': (-86, 76, 6), 'wingR': (-86, -76, -6)}), (.72, {'tail1': (0, 24, 0)}), (.80, {'tail1': (0, -24, 0)}), (.88, {**shut, 'tail1': (0, 18, 0), 'hips': (0, 0, 0)}), (1.0, {'tail1': (0, 0, 0), **neck(-6, 8, 2, -4)}), (1.35, neck(4, 22, 6, -30, 24)), (1.6, neck(4, 24, 6, -30, 28))], base=rest))
    # puts itself away, head and all. One feather is late
    fold = {**rest, 'hips@': (0, -.225, .0), 'hips': (0, 0, 0), 'neck': (64, 14, 0), 'neck2': (30, 0, -52), 'neck3': (4, 0, -58), 'head': (-24, 0, -30), 'footL%': (-.01, .0, .02, 0, 14), 'footR%': (.01, .0, .02, 0, -14), 'tail1': (10, 0, 0)}
    fly = lambda p, r: {'feather@': V(*p) - FE, 'feather': r}
    C.append(Clip('death', 1.8, [(0, rest), (.10, {**neck(-20, 10, 16, -6, 0, 20), 'hips': (-14, 0, 6), 'hips@': (0, .01, -.03), **out(44, 20, 20, -10)}), (.28, {**out(30, 10, 30, -20), 'hips@': (0, -.06, 0), 'hips': (0, 0, 0)}), (.32, fly((.10, -3, .0), (0, 0, 0))), (.3333, fly((.16, .62, -.02), (20, 0, 40))), (.52, {'hips@': (0, -.235, 0), 'hips': (6, 0, 0), **neck(20, 16, 6, -30, 0, 0), 'wingL': (-60, 60, 10), 'wingR': (-60, -60, -10)}), (.62, fly((.36, .66, .12), (-10, 40, -30))), (.74, {**shut, 'hips@': (0, -.222, 0)}), (.95, fly((.14, .46, .22), (15, 90, 35))), (1.10, {**neck(-10, 10, 0, 0, 20), 'hips': (0, 0, 0)}), (1.25, fly((.38, .24, .20), (-10, 140, -30))), (1.5, {**fold, 'neck': (60, 14, 0)}), (1.6, fly((.30, .03, .30), (0, 175, 6))), (1.8, {**fold, **fly((.30, .012, .30), (0, 180, 0))})], base=rest))
    return C
