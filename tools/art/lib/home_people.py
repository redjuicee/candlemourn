"""The four people of the Late House. They are alive: warm skin, dyed wool, tools in their hands.

Same conventions as the dead (see enemy_geo), but nothing on them glows and nothing drips. Each has one shape that can be
told from twenty metres: Ida a round heap of shawl in a chair, Bess a tall column, Tobit a barrel, Maud a square."""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import LIMBS, legs

SKIN, SKIN_OLD, SKIN_RED = V(.40, .205, .130), V(.42, .235, .165), V(.42, .180, .115)
WOOL, LINEN = V(.50, .44, .35), V(.44, .39, .31)
MUSTARD, MADDER, BOTTLE = V(.250, .138, .036), V(.165, .036, .027), V(.021, .056, .040)
BROWN, LEATHER, INK = V(.075, .042, .024), V(.105, .052, .026), V(.020, .016, .015)
BRASS, IRON = V(.42, .26, .08), V(.085, .085, .09)


def alive(pal, seed=2, gain=1.0):
    """pal: (colour, roughness) per material; hollows go dark, height does not."""
    base = wax_paint([(np.asarray(c) * 1.12 * gain, r, 0, 0, 0) for c, r in pal], height=.02, seed=seed)

    def f(P, N, MW, field):
        # wax_paint lays one material over the last; these shares make that an even blend with no wax left under it
        return base(P, N, MW / np.maximum(np.cumsum(MW, 1), 1e-9), field)
    return f


def painted(paint, *zones):
    """Dyes parts of a cloth after it is painted. zones: (test(P, N) -> 0..1, colour)."""
    def f(P, N, MW, field):
        C, M = paint(P, N, MW, field)
        lum = C.mean(1, keepdims=True) / max(1e-6, float(np.median(C.mean(1))))
        for test, col in zones:
            w = np.clip(np.asarray(test(P, N), float), 0, 1)[:, None]
            C = C * (1 - w) + np.asarray(col) * np.clip(lum, .45, 1.35) * w
        return C, M
    return f


def face(f, c, R, r, bone='head', skin=0, dark=1, lip=2, nose=1.0, jaw=1.0, old=0.0, ears=True, wide=1.0):
    """A head with somebody in it. r is half its height; mats: skin, dark, lips."""
    at = lambda x, y, z: c + R @ (V(x, y, z) * r)
    f.ell(at(0, .10, -.04), V(.76 * wide, .88, .88) * r, bone, R, .02, skin)
    f.ell(at(0, -.42, .22), V(.56 * wide, .54, .56) * r * V(jaw, 1, jaw), bone, R, .035, skin)
    f.ell(at(0, -.78, .50), V(.24 * jaw, .17, .20) * r, bone, R, .03, skin)
    for s in (-1, 1):
        f.ell(at(s * .38 * wide, -.22, .56), V(.25, .22, .24) * r, bone, R, .03, skin)
        if ears:
            f.ell(at(s * .78 * wide, -.10, -.02), V(.09, .23, .15) * r, bone, R, .008, skin)
        f.ell(at(s * .31, .02, .84), V(.17, .13, .14) * r, bone, R, .010, skin, True)                       # sockets
        f.ell(at(s * .31, .01, .785), V(.105, .085 - .02 * old, .10) * r, bone, R, .003, dark)              # eyes
        f.cone(at(s * .14, .22, .84), at(s * .50, .20, .70), .075 * r, .055 * r, bone, .010, 3)             # brows
    f.cone(at(0, .10, .84), at(0, -.24, .98), .085 * r, .135 * r * nose, bone, .02, skin)
    f.ell(at(0, -.27, .96), V(.17, .11, .14) * r * nose, bone, R, .015, skin)
    f.ell(at(0, -.55, .80), V(.24, .055, .10) * r, bone, R, .006, lip)
    return at


def hand(f, h, d, palm, s, n, r=.034, curl=.5, mat=0):
    """A hand at h reaching along d with its palm towards `palm`; s is the side the thumb is on along cross(d, palm)."""
    d, palm = unit(V(*d)), unit(V(*palm))
    x = unit(np.cross(d, palm)) * s
    f.ell(h + d * r * 1.0, V(1.12, .62, 1.25) * r, 'hand' + n, np.stack([x, palm, d], 1), .015, mat)
    for i in range(4):
        a = h + d * r * 1.95 + x * r * (.78 - .52 * i)
        b = a + d * r * (1.0 - .3 * curl) + palm * r * .55 * curl
        e = b + d * r * (.7 - 1.0 * curl) + palm * r * (.3 + .7 * curl)
        f.cone(a - d * r * .3, b, .33 * r, .31 * r, 'hand' + n, .006, mat).cone(b, e, .31 * r, .26 * r, 'hand' + n, .004, mat)
    a = h + d * r * .7 + x * r * 1.0
    f.cone(a, a + (d * .7 + x * .45 + palm * .5) * r * 1.1, .38 * r, .30 * r, 'hand' + n, .010, mat)


def cloth_tube(f, pts, radii, bones, mat, k=.03):
    f.chain([V(*p) for p in pts], radii, bones, k, mat)


def ringcord(c, R, rx, ry, r, n, sides=5):
    return tube([c + R @ V(rx * math.cos(t), ry * math.sin(t), 0) for t in np.linspace(0, 2 * math.pi, n)], [r] * n, sides, False)


# ---------------------------------------------------------------- Ida, who sits up

def ida():
    """Modelled sitting: she has never been seen out of that chair. Seat height 0.45, back of the chair at z = -0.25."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .53, -.08)), ('spine', 'hips', (0, .66, -.10)), ('chest', 'spine', (0, .82, -.09)),
         ('neck', 'chest', (0, .985, -.015)), ('head', 'neck', (0, 1.03, .02)),
         ('armR', 'chest', (-.145, .90, -.04)), ('foreR', 'armR', (-.215, .70, .02)), ('handR', 'foreR', (-.075, .755, .205)), ('weapon', 'handR', (-.045, .775, .245)),
         ('armL', 'chest', (.145, .90, -.04)), ('foreL', 'armL', (.215, .69, .02)), ('handL', 'foreL', (.085, .68, .205)), ('cup', 'handL', (.03, .70, .245)),
         *legs((.09, .53, -.02), (.105, .515, .36), (.10, .085, .37)),
         ('shawl', 'chest', (0, .80, .02))]
    rig = Rig(J, {'handR': Limb('armR', 'foreR', 'handR', (-.9, -.5, -.3)), 'handL': Limb('armL', 'foreL', 'handL', (.9, -.5, -.3))}, [], None, {}, {})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}

    # the head: small, tilted forward, a face like a kept apple; hair combed flat from a parting into a coil low at the back
    h = Field(.0012, 40, 3)
    c, R = V(0, 1.115, .045), rot(8)
    at = face(h, c, R, .112, old=1, nose=1.15, jaw=.92)
    for s in (-1, 1):
        h.cone(at(s * .18, .92, .42), at(s * .80, .20, .10), .20 * .112, .20 * .112, 'head', .02, 3)
        h.cone(at(s * .80, .20, .10), at(s * .40, -.05, -.75), .19 * .112, .26 * .112, 'head', .03, 3)
        h.cone(at(s * .06, -.60, .86), at(s * .20, -.62, .80), .035 * .112, .03 * .112, 'head', .004, 1, True)
    h.ell(at(0, .34, -.25), V(.80, .69, .76) * .112, 'head', R, .02, 3)
    h.ell(at(0, .30, -1.02), V(.42, .40, .30) * .112, 'head', R, .006, 3)
    h.cone((0, .96, -.03), (0, 1.05, .015), .050, .048, ('neck', 'head'), .03, 0)

    d = Field(.003, 16, 5)                                       # the dress: a lap, a hem, two shoes under it
    d.ell((0, .60, -.09), (.155, .14, .125), 'hips', None, .05).ell((0, .80, -.10), (.150, .17, .115), 'chest', None, .06)
    for s, n in ((1, 'L'), (-1, 'R')):
        k, ft = jp['shin' + n], jp['foot' + n]
        d.cone((s * .085, .535, -.04), k + (0, .012, -.01), .098, .080, 'leg' + n, .05)
        d.cone(k + (0, 0, -.01), ft + (s * .02, .06, .0), .082, .118, 'shin' + n, .06)
        d.cone(ft + (s * .02, .06, .0), ft + (s * .02, .0, .0), .115, .120, 'shin' + n, .05)
        for t in (-1, 0, 1):                                     # folds from the knee
            d.cone(k + (s * .03 + .045 * t, .03, .055 - .02 * abs(t)), ft + (s * .03 + .07 * t, .0, .10 - .03 * abs(t)), .014, .026, 'shin' + n, .03)
        d.ell(ft + (0, -.050, .115), (.042, .036, .095), 'foot' + n, None, .008, 1)
        cloth_tube(d, [jp['arm' + n], jp['fore' + n], jp['fore' + n] * .3 + jp['hand' + n] * .7], [.062, .060, .050], ['arm' + n, 'fore' + n], 0)
    d.ell((0, .575, .15), (.13, .035, .20), 'hips', None, .05)   # the lap sags between her knees
    d.cone((0, .50, .33), (0, .06, .375), .095, .125, 'hips', .05).cone((0, .53, .02), (0, .505, .33), .10, .085, 'hips', .05)     # and holds together between them

    s_ = Field(.004, 14, 7)                                      # the shawl: most of what there is of her
    s_.ell((0, .925, -.115), (.205, .105, .120), 'chest', rot(18), .05)                                     # round shoulders
    s_.ell((0, .80, -.150), (.205, .185, .105), 'chest', rot(6), .06)
    for q, n in ((1, 'L'), (-1, 'R')):
        s_.cone((q * .10, .955, -.03), (q * .205, .80, -.03), .070, .085, ('chest', 'arm' + n), .05)
        s_.cone((q * .205, .80, -.03), (q * .225, .665, .0), .082, .072, 'arm' + n, .05)
        s_.cone((q * .085, .965, .015), (q * .045, .80, .075), .042, .046, 'chest', .03)                     # its two edges, crossed and pinned
        s_.cone((q * .045, .80, .075), (q * -.05, .70, .080), .044, .034, 'chest', .03)
    s_.ell((0, .885, .02), (.055, .10, .07), 'chest', None, .02, 0, True)
    for q, n in ((1, 'L'), (-1, 'R')):                           # a wool-white border
        s_.cone((q * .070, .985, .046), (q * .026, .81, .114), .015, .016, 'chest', .006, 1)
        s_.cone((q * .165, .655, .035), (q * .285, .655, .02), .019, .019, 'arm' + n, .008, 1)
    s_.ell((0, .80, .124), (.020, .020, .012), 'chest', None, .002, 2)                                       # the pin

    hs = Field(.001, 40, 8)
    hand(hs, jp['handR'], (.55, -.15, .6), (.5, -.6, -.1), 1, 'R', .027, .9)
    hand(hs, jp['handL'], (-.75, .25, .45), (-.1, .9, .1), 1, 'L', .028, .55)
    for n in 'LR':
        hs.cone(jp['fore' + n] * .35 + jp['hand' + n] * .65, jp['hand' + n], .028, .023, 'fore' + n, .01)

    hair = V(.33, .315, .30)
    local = lambda P: (P - c) @ R / .112                         # x across, y up, z out of the face
    def strands(P, N):                                           # the comb's lines, and the coil's
        q = local(P); coil = q[:, 2] < -.86; on = (q[:, 2] < .30) & (q[:, 1] > -.2) | (q[:, 1] > .62)
        turn = np.arctan2(q[:, 1] - .30, q[:, 0]); far = np.hypot(q[:, 0], q[:, 1] - .30)
        return on * np.where(coil, .5 + .5 * np.sin(far * 34 + turn), .5 + .5 * np.sin(q[:, 0] * 30 + 1.2 * np.sin(q[:, 2] * 3))) * .75
    def parting(P, N):
        q = local(P); return smooth(np.abs(q[:, 0]), .055, .02) * (q[:, 1] > .5) * (q[:, 2] > -.55)
    lap = lambda P: np.where(P[:, 2] < .40, .115, .125)
    apron = lambda P, N: smooth(lap(P) - np.abs(P[:, 0]), -.012, .012) * ((N[:, 1] > .35) & (P[:, 2] > .0) | (N[:, 2] > .2) & (P[:, 2] > .30) & (P[:, 1] > .14)) * (P[:, 1] > .14)
    edge = lambda P: .625 + .06 * np.abs(P[:, 0]) / .2 - .045 * smooth(-P[:, 2], .02, .20)       # the shawl's hem, lower at the back
    band = lambda a, c: (lambda P, N: smooth(P[:, 1] - edge(P), a - .008, a + .002) * (1 - smooth(P[:, 1] - edge(P), c - .002, c + .008)) * (P[:, 1] < .95))
    ms = [mesh_field(h, 1700, b, painted(alive([(SKIN_OLD, .55), (INK, .25), (V(.30, .10, .08), .6), (hair, .7)], 3), (strands, hair * .42), (parting, SKIN_OLD * .7)), .0068, .012, (0, 1, 2, 3), .004, .7),
          mesh_field(d, 1700, b, painted(alive([(BOTTLE * 1.1, .85), (INK * 1.6, .5)], 4), (apron, WOOL * .95)), .011, .025, (0, 1), .006),
          mesh_field(s_, 2300, b, painted(alive([(MADDER * 1.15, .92), (WOOL, .92), (BRASS, .35)], 5), (band(-.2, .038), WOOL * .85), (band(.075, .105), MUSTARD * .9)), .010, .03, (0, 1, 2), .005),
          mesh_field(hs, 640, b, alive([(SKIN_OLD, .6)], 6), .0062, .012, (0,))]
    ms[1].P[:, 1] = np.maximum(ms[1].P[:, 1], .004)              # the hem lies on the floor
    # the cup, its saucer, the tea in it, and the spoon
    c = jp['cup']
    P, T = lathe([(-.012, .0), (-.012, .034), (.0, .062), (.004, .062), (-.006, .03), (-.006, 0)], c, c + UP, 10)
    ms.append(hard(P, T, 'cup', b, WOOL * 1.2, .3, var=.08))
    P, T = lathe([(.0, .0), (.0, .022), (.022, .038), (.056, .043), (.056, .037), (.044, .036), (.044, 0)], c, c + UP, 10)
    col = np.tile(WOOL * 1.25, (len(P), 1)); col[-20:] = V(.10, .032, .008)
    ms.append(hard(P, T, 'cup', b, col, .25, var=.05))
    P, T = tube([c + V(.036, .045, 0), c + V(.060, .036, 0), c + V(.034, .014, 0)], [.005] * 3, 4)
    ms.append(hard(P, T, 'cup', b, WOOL * 1.2, .3))
    w = jp['weapon']
    P, T = tube([w + V(-.018, .035, .01), w + V(.006, -.005, .0), w + V(.022, -.042, -.004)], [.0045, .004, .007], 4)
    ms.append(hard(P, T, 'weapon', b, V(.45, .42, .38), .3, .7))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- Bess Harrow

STANDING = dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-.7, -.5, -.6)), handL=Limb('armL', 'foreL', 'handL', (.7, -.5, -.6)))


def skirt_weights2(cz, top, hip, chest):
    def f(P):
        t = smooth(P[:, 2], cz - .13, cz + .13); u = 1 - smooth(P[:, 1], top - .12, top); v = 1 - smooth(P[:, 1], hip, chest)
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}
    return f


def bess():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.00, -.02)), ('spine', 'hips', (0, 1.12, -.03)), ('chest', 'spine', (0, 1.28, -.03)),
         ('neck', 'chest', (0, 1.50, -.005)), ('head', 'neck', (0, 1.565, .015)),
         ('armR', 'chest', (-.175, 1.435, -.01)), ('foreR', 'armR', (-.235, 1.175, -.02)), ('handR', 'foreR', (-.12, 1.12, .20)), ('weapon', 'handR', (-.08, 1.135, .265)),
         ('armL', 'chest', (.175, 1.435, -.01)), ('foreL', 'armL', (.235, 1.175, -.02)), ('handL', 'foreL', (.12, 1.10, .20)), ('work', 'handL', (.095, 1.10, .265)),
         *legs((.09, .95, -.01), (.095, .52, .03), (.10, .085, -.02)),
         ('skirtF', 'hips', (0, 1.04, .06)), ('skirtB', 'hips', (0, 1.04, -.10)), ('tape', 'chest', (0, 1.36, .13))]
    rig = Rig(J, STANDING, [Spring('work', (0, -.30, .03), 6, 1.0, 3.0, 60), Spring('tape', (0, -.24, .02), 30, 1.0, 4.0, 30)], None, {}, {'footL': V(.11, 0, .09), 'footR': V(-.11, 0, .09)})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}
    h = Field(.001, 40, 3)
    r = .113
    c, R = V(0, 1.665, .035), rot(3)
    at = face(h, c, R, r, nose=1.05, jaw=.95)
    h.ell(at(0, .30, -.22), V(.82, .82, .84) * r, 'head', R, .015, 3)
    for s in (-1, 1):
        h.cone(at(s * .10, .92, .46), at(s * .80, .28, .14), .20 * r, .22 * r, 'head', .02, 3)
    n = 9                                                         # a braid wound into a crown: she gains a hand's height by it
    for i in range(n):
        a, a2 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        q = lambda a, i: at(.50 * math.sin(a), 1.06 + .05 * (i % 2), -.20 + .50 * math.cos(a))
        h.cone(q(a, i), q(a2, i + 1), .20 * r, .24 * r, 'head', .004, 3)
    h.ell(at(0, 1.22, -.22), V(.40, .32, .40) * r, 'head', R, .01, 3)
    h.cone((0, 1.47, -.02), (0, 1.60, .012), .052, .047, ('neck', 'head'), .03, 0)

    u = Field(.002, 20, 5)                                        # bodice, blouse, sleeves pushed up past the elbow
    u.ell((0, 1.36, -.025), (.155, .16, .115), 'chest', None, .05).ell((0, 1.355, .045), (.125, .075, .072), 'chest', None, .04)
    u.cone((0, 1.24, -.03), (0, 1.08, -.025), .118, .128, ('spine', 'hips'), .05)
    u.cone((-.10, 1.462, -.02), (.10, 1.462, -.02), .060, .060, 'chest', .02, 1).cone((0, 1.45, -.01), (0, 1.515, -.01), .072, .058, 'chest', .02, 1)
    sl = Field(.002, 20, 6)                                       # sleeves by themselves, so that a raised arm does not drag the bodice with it
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f = jp['arm' + n], jp['fore' + n]
        u.ell(a - (s * .01, .005, 0), (.062, .062, .062), 'chest', None, .03, 1)
        sl.cone(a + (s * .01, 0, 0), a * .35 + f * .65, .076, .072, 'arm' + n, .03)
        sl.cone(a * .30 + f * .70, a * .10 + f * .90, .080, .074, 'arm' + n, .012)                            # the roll
        u.cone((s * .095, 1.49, -.02), (s * .075, 1.20, .098), .022, .018, 'chest', .008, 2)                  # apron straps
    u.box((0, 1.235, .098), (.080, .100, .014), 'chest', rot(-7), .012, .012, 2)                              # its bib

    k = Field(.001, 40, 8)
    for s, n in ((1, 'L'), (-1, 'R')):
        k.cone(jp['arm' + n] * .15 + jp['fore' + n] * .85, jp['fore' + n], .040, .041, ('arm' + n, 'fore' + n), .02)
        k.cone(jp['fore' + n], jp['hand' + n], .042, .026, 'fore' + n, .02)
    hand(k, jp['handR'], (.35, .10, .9), (.6, -.5, -.1), 1, 'R', .031, .8)
    hand(k, jp['handL'], (-.15, .05, .9), (-.6, -.5, .0), -1, 'L', .031, .75)

    skirt = Loft([(1.13, 0, -.025, .132, .108), (1.04, 0, -.02, .175, .150), (.80, 0, -.015, .235, .215), (.40, 0, -.01, .285, .270), (.03, 0, .0, .330, .320)], 9, .055, .7)
    sw = skirt_weights2(-.02, 1.06, 1.05, 1.2)
    ap = Loft([(1.10, 0, .004, .137, .112), (1.03, 0, .012, .180, .154), (.80, 0, .020, .238, .222), (.42, 0, .025, .286, .276), (.24, 0, .03, .305, .296)], 9, .055, .7)
    apron = ap.mesh(6, 30, b, sw, LINEN * 1.1, ragged=.0, seed=9, trans=0, rough=.9, lip=False)
    a = np.degrees(np.arctan2(apron.P[:, 0], apron.P[:, 2]))
    apron.T = apron.T[(np.abs(a[apron.T]) < 62).all(1)]
    feet = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        feet.cone(jp['shin' + n] - (0, .2, 0), jp['foot' + n], .045, .036, 'shin' + n).ell(jp['foot' + n] + (0, -.045, .09), (.042, .040, .115), 'foot' + n)

    red = V(.105, .030, .014)
    ms = [mesh_field(h, 1600, b, alive([(SKIN, .5), (INK, .25), (V(.34, .09, .07), .5), (red, .6)], 3), .0068, .012, (0, 1, 2, 3), .004, .7),
          mesh_field(u, 1250, b, alive([(MUSTARD, .85), (WOOL, .85), (LINEN * 1.1, .85)], 4), .0095, .02, (0, 1, 2), .003), mesh_field(sl, 560, b, alive([(WOOL, .85)], 5), .0095, .02),
          mesh_field(k, 900, b, alive([(SKIN, .55)], 6), .0066, .012, (0,)),
          mesh_field(feet, 130, b, alive([(BROWN * .7, .6)], 6), .014),
          skirt.mesh(8, 30, b, sw, MUSTARD * .95, ragged=.02, seed=6, trans=0, inner=MUSTARD * .1), apron]
    # tape round her neck, both ends down the front
    bib = lambda x, y: V(x, y, .150 - .10 * max(0, y - 1.36) / .1 * .55)
    for s, l in ((1, .30), (-1, .20)):
        pts = [V(0, 1.535, -.085), V(s * .055, 1.525, -.060), V(s * .080, 1.495, .015), V(s * .072, 1.43, .092), V(s * .066, 1.36, .137), V(s * .064, 1.36 - l * .5, .142), V(s * .066, 1.36 - l, .140)]
        P, Tt = [], []
        for p in pts:
            P += [p - V(.013, 0, 0), p + V(.013, 0, 0), p + V(.0, 0, .006)]
        for i in range(len(pts) - 1):
            o = i * 3
            for x, y in ((0, 2), (2, 1), (1, 0)):
                Tt += [(o + x, o + y, o + 3 + y), (o + x, o + 3 + y, o + 3 + x)]
        P = np.array(P); col = np.tile(V(.46, .37, .14), (len(P), 1))
        ms.append(hard(P, np.array(Tt), lambda P: {'chest': smooth(P[:, 1], 1.30, 1.38), 'tape': 1 - smooth(P[:, 1], 1.30, 1.38)}, b, col, .6, var=.1))
    # pincushion on the left wrist, bristling
    w = jp['foreL'] * .22 + jp['handL'] * .78 + V(.012, .040, .0)
    q = Field(); q.ell(w, (.034, .026, .034), 'foreL')
    ms.append(mesh_field(q, 130, b, alive([(MADDER * 1.7, .8)], 7), .006))
    for i in range(5):
        a_ = i * 1.26
        P, T = tube([w + V(.014 * math.cos(a_), .018, .014 * math.sin(a_)), w + V(.028 * math.cos(a_), .056, .028 * math.sin(a_))], [.0022, .0045], 3)
        ms.append(hard(P, T, 'foreL', b, V(.7, .68, .62), .3, .4))
    # the needle, and the shroud she is hemming over her left hand
    g = jp['weapon']
    P, T = tube([g + V(-.030, -.012, -.010), g + V(.040, .016, .012)], [.0035, .002], 3)
    ms.append(hard(P, T, 'weapon', b, V(.75, .72, .66), .25, .8))
    o = jp['work']
    P, nu, nv = [], 7, 6
    for j in range(nv + 1):
        t = j / nv
        for i in range(nu + 1):
            s = i / nu - .5
            fold = .022 * math.sin(s * 17 + .8) * (.3 + t)
            P.append(o + V(s * (.13 + .20 * t) + .01, .012 - .36 * t - .05 * abs(s) * t + (.025 if t == 0 else 0) * math.cos(s * 3), .010 + fold - .02 * t))
    T = []
    for j in range(nv):
        for i in range(nu):
            a_ = j * (nu + 1) + i
            T += [(a_, a_ + nu + 1, a_ + nu + 2), (a_, a_ + nu + 2, a_ + 1)]
    P, T = np.array(P), np.array(T)
    N = geo_normals(P, T)
    if N[:, 2].mean() < 0:
        T, N = T[:, ::-1], -N
    W = bone_weights(P, lambda P: {'handL': smooth(P[:, 1], o[1] - .05, o[1]), 'work': 1 - smooth(P[:, 1], o[1] - .05, o[1])}, b)
    nz = noise(P, 30, 4)
    for sg in (1, -1):
        C = np.tile(WOOL * 1.15, (len(P), 1)) * (.8 + .3 * nz)[:, None]
        ms.append(Mesh(P + N * .003 * sg, N * sg, C, np.tile(V(.9, 0, 0, 0), (len(P), 1)), W, T if sg > 0 else T[:, ::-1]))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- Tobit Fenn

def tobit():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .74, -.02)), ('spine', 'hips', (0, .86, -.03)), ('chest', 'spine', (0, 1.02, -.04)),
         ('neck', 'chest', (0, 1.215, .0)), ('head', 'neck', (0, 1.255, .025)),
         ('armR', 'chest', (-.225, 1.15, -.02)), ('foreR', 'armR', (-.315, .935, -.02)), ('handR', 'foreR', (-.20, .90, .19)), ('weapon', 'handR', (-.175, .945, .245)),
         ('armL', 'chest', (.225, 1.15, -.02)), ('foreL', 'armL', (.315, .935, -.02)), ('handL', 'foreL', (.215, .845, .17)),
         *legs((.115, .70, -.01), (.13, .40, .03), (.135, .085, -.02)),
         ('keysR', 'hips', (-.215, .765, .09)), ('keysL', 'hips', (.225, .765, .05))]
    rig = Rig(J, STANDING, [Spring('keysR', (0, -.20, 0), 0, 1.0, 1.4, 50), Spring('keysL', (0, -.20, 0), 0, 1.0, 1.7, 50)], None, {}, {'footL': V(.15, 0, .10), 'footR': V(-.15, 0, .10)})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}
    r = .125
    h = Field(.001, 40, 3)
    c, R = V(0, 1.355, .045), rot(4)
    at = face(h, c, R, r, nose=1.45, jaw=1.12, wide=1.08)
    for s in (-1, 1):                                             # bald on top, a wing of grey over each ear, whiskers down to the chin
        h.ell(at(s * .84, .14, -.18), V(.24, .30, .44) * r, 'head', R @ rot(0, s * 14, 0), .015, 3).ell(at(s * .98, .20, -.30), V(.20, .20, .30) * r, 'head', R, .02, 3)
        h.cone(at(s * .80, -.10, .16), at(s * .62, -.66, .44), .17 * r, .22 * r, 'head', .02, 3)
        h.cone(at(s * .62, -.66, .44), at(s * .16, -.98, .66), .24 * r, .22 * r, 'head', .02, 3)
        h.cone(at(s * .06, -.40, .98), at(s * .46, -.52, .80), .12 * r, .07 * r, 'head', .008, 3)            # moustache
    h.ell(at(0, .0, -.66), V(.66, .28, .30) * r, 'head', R, .03, 3)
    h.cone((0, 1.17, -.02), (0, 1.28, .01), .080, .078, ('neck', 'head'), .03, 0)

    u = Field(.002, 18, 5)
    u.ell((0, .93, .035), (.228, .205, .205), 'spine', None, .05).ell((0, 1.09, -.03), (.215, .145, .145), 'chest', None, .07)     # belly first
    u.ell((0, .775, -.01), (.205, .115, .175), 'hips', None, .05, 2)
    sl = Field(.002, 18, 6)
    u.cone((-.12, 1.175, -.02), (.12, 1.175, -.02), .075, .075, 'chest', .05, 1).cone((0, 1.17, -.005), (0, 1.235, .002), .100, .082, 'chest', .02, 1)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, hd = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        u.ell(a - (s * .02, .005, 0), (.072, .072, .072), 'chest', None, .04, 1)
        sl.cone(a, f, .086, .078, 'arm' + n, .04).cone(f, f * .25 + hd * .75, .078, .066, 'fore' + n, .03).cone(f * .25 + hd * .75, f * .12 + hd * .88, .046, .046, 'fore' + n, .008, 1)
        u.cone((s * .055, 1.16, .125), (s * .020, .98, .225), .024, .020, 'chest', .012)                     # lapels
        u.cone((s * .06, .77, .19), (s * .10, .735, .165), .030, .026, 'hips', .02)                           # waistcoat points
    u.ell((0, 1.13, .135), (.045, .085, .045), 'chest', rot(-20), .012, 1)                                   # shirt front
    u.ell((0, 1.185, .110), (.052, .030, .030), 'chest', None, .008, 4)                                      # a madder neckerchief
    for i in range(4):
        y = 1.02 - .075 * i
        z = .035 + .205 * math.sqrt(max(0, 1 - ((y - .93) / .205) ** 2))
        u.ell((.012, y, z + .012), (.015, .015, .012), 'spine', None, .002, 5)                                # brass buttons

    lg = Field(.002, 18, 6)
    for s, n in ((1, 'L'), (-1, 'R')):
        k, ft = jp['shin' + n], jp['foot' + n]
        lg.cone(jp['leg' + n], k, .108, .080, 'leg' + n, .04).ell(k + (0, .01, 0), (.088, .055, .088), 'leg' + n, None, .02)
        lg.cone(k - (0, .05, 0), ft + (0, .03, 0), .060, .050, 'shin' + n, .02, 1).ell(ft + (0, -.045, .045), (.060, .048, .135), 'foot' + n, None, .02, 2)
        lg.cone(ft + (0, .045, 0), ft + (0, 0, 0), .058, .060, 'foot' + n, .02, 2)

    k = Field(.001, 40, 8)
    hand(k, jp['handR'], (.25, .75, .65), (.75, .1, -.3), 1, 'R', .036, .9)
    hand(k, jp['handL'], (-.55, -.15, .7), (-.55, -.2, -.6), -1, 'L', .036, .6)

    grey = V(.30, .28, .26)
    ms = [mesh_field(h, 1500, b, alive([(SKIN_RED, .42), (INK, .25), (V(.34, .09, .07), .5), (grey, .75)], 3), .0074, .012, (0, 1, 2, 3), .004, .7),
          mesh_field(sl, 760, b, alive([(WOOL * .95, .85), (BROWN * .8, .6)], 5), .0095, .02, (0, 1), .005),
          mesh_field(u, 1700, b, alive([(BOTTLE * 1.5, .7), (WOOL * .95, .85), (BROWN, .8), (BROWN * .8, .6), (MADDER * 1.3, .8), (BRASS * 1.3, .35)], 4), .0095, .02, (0, 1, 2, 3, 4, 5), .005),
          mesh_field(lg, 800, b, alive([(BROWN * 1.25, .85), (WOOL * .7, .9), (INK * 1.5, .5)], 5), .012, .02, (0, 1, 2), .006),
          mesh_field(k, 640, b, alive([(SKIN_RED, .5)], 6), .0074, .012, (0,))]
    # the eyeglass, pushed up on his brow, on its strap
    g = at(.30, .52, .80)
    Rg = R @ rot(-38, 12, 0)
    P, T = lathe([(-.012, .026), (-.012, .036), (.016, .034), (.016, .026)], g, g + Rg @ V(0, 0, 1), 10)
    ms.append(hard(P, T, 'head', b, BRASS * 1.2, .3, .8))
    P, T = lathe([(.008, .028), (.012, .0)], g, g + Rg @ V(0, 0, 1), 10)
    ms.append(hard(P, T, 'head', b, V(.30, .38, .42), .08, .2, var=.05))
    P, T = tube([at(1.00 * r * 0 + .82 * math.sin(q), .44 - .16 * math.cos(q) * -1 * .6, -.04 + .92 * math.cos(q)) for q in np.linspace(0, 2 * math.pi, 14)], [.0085] * 14, 4, False)
    ms.append(hard(P, T, 'head', b, INK * 2, .8))
    # the belt, and every key that was ever left with him
    P, T = tube([V(math.sin(q) * .205, .785 - .035 * max(0, math.cos(q)), -.005 + math.cos(q) * (.200 if math.cos(q) > 0 else .165)) for q in np.linspace(0, 2 * math.pi, 17)], [.021] * 17, 4, False)
    ms.append(hard(P, T, 'hips', b, LEATHER, .6))
    rng = np.random.default_rng(4)
    for n, cnt, s in (('keysR', 7, -1), ('keysL', 5, 1)):
        o = jp[n]
        P, T = ringcord(o - UP * .045, rot(0, 70 * s, 0), .046, .046, .0065, 9, 4)
        ms.append(hard(P, T, n, b, IRON * 1.5, .4, .8))
        for i in range(cnt):
            q = (i / (cnt - 1) - .5)
            t = o - UP * .088 + V(s * .012 * (i % 2), 0, q * .050)
            l = rng.uniform(.11, .17)
            e = t + unit(V(s * (.10 + .05 * (i % 2)), -1, q * 1.1)) * l
            col = (BRASS, IRON * 1.8, V(.20, .11, .06))[i % 3]
            x = unit(np.cross(e - t, V(s, 0, 0)))
            P, T = tube([t, e], [.0062, .0062], 4); ms.append(hard(P, T, n, b, col, .4, .7, wear=.1))
            P, T = boxmesh(e + x * .016 + UP * .012, (.004, .013, .016), rot(math.degrees(math.atan2(x[1], x[2])))); ms.append(hard(P, T, n, b, col, .4, .7))
            P, T = tube([t + x * .015 * math.cos(w) + unit(e - t) * .015 * (math.sin(w) - .6) for w in np.linspace(0, 2 * math.pi, 6)], [.0052] * 6, 3, False)
            ms.append(hard(P, T, n, b, col, .4, .7))
    # the ring he is not sure about
    g = jp['weapon']
    P, T = ringcord(g, rot(0, 40, 0), .017, .017, .0052, 9, 4)
    ms.append(hard(P, T, 'weapon', b, V(.75, .46, .12), .18, .9, emis=.12, var=.1))
    P, T = lathe([(0, .0), (0, .008), (.010, .007), (.015, 0)], g + UP * .017, g + UP, 5)
    ms.append(hard(P, T, 'weapon', b, V(.45, .05, .04), .1, 0, emis=.25, var=.05))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- Sister Maud

def maud():
    lad = unit(V(.10, -.36, .93))
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .90, -.02)), ('spine', 'hips', (0, 1.02, -.03)), ('chest', 'spine', (0, 1.18, -.035)),
         ('neck', 'chest', (0, 1.385, .0)), ('head', 'neck', (0, 1.435, .02)),
         ('armR', 'chest', (-.235, 1.32, -.01)), ('foreR', 'armR', (-.335, 1.09, -.01)), ('handR', 'foreR', (-.19, 1.04, .22)), ('weapon', 'handR', (-.175, 1.035, .265)),
         ('armL', 'chest', (.235, 1.32, -.01)), ('foreL', 'armL', (.335, 1.09, -.01)), ('handL', 'foreL', (.215, .985, .20)),
         *legs((.11, .86, -.01), (.12, .48, .03), (.125, .085, -.02)),
         ('skirtF', 'hips', (0, .94, .06)), ('skirtB', 'hips', (0, .94, -.10)), ('cord', 'hips', (.235, .91, .10))]
    rig = Rig(J, STANDING, [Spring('cord', (0, -.35, 0), 4, 1.0, 2.5, 40)], None, {'weapon': lad}, {'footL': V(.135, 0, .10), 'footR': V(-.135, 0, .10)})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}
    r = .120
    h = Field(.001, 40, 3)
    c, R = V(0, 1.535, .04), rot(4)
    at = face(h, c, R, r, nose=1.1, jaw=1.12, wide=1.06)
    h.ell(at(0, .28, -.16), V(.88, .84, .92) * r, 'head', R, .012, 3)
    rng = np.random.default_rng(3)
    for i in range(16):                                           # cropped with the wick shears, without a glass
        a = 2 * math.pi * i / 16
        p = at(.80 * math.sin(a), .62 + .10 * rng.uniform(-1, 1) - .22 * (math.cos(a) < -.2) + .16 * (math.cos(a) > .5), -.12 + .82 * math.cos(a))
        h.cone(p, p + R @ (V(.12 * math.sin(a), -.16 - .20 * (math.cos(a) < .3), .08 * math.cos(a)) * r), .17 * r, .12 * r, 'head', .012, 3)
    for i in range(6):
        a = i * 1.05
        h.cone(at(.35 * math.sin(a), 1.00, -.12 + .4 * math.cos(a)), at(.50 * math.sin(a) + .08, 1.08, -.05 + .50 * math.cos(a)), .16 * r, .11 * r, 'head', .012, 3)
    h.cone((0, 1.34, -.02), (0, 1.46, .015), .072, .068, ('neck', 'head'), .03, 0)

    u = Field(.002, 18, 5)
    u.ell((0, 1.24, -.03), (.225, .175, .150), 'chest', None, .06).ell((0, 1.225, .055), (.175, .095, .090), 'chest', None, .05)
    sl = Field(.002, 18, 6)
    u.cone((-.02, 1.08, -.02), (.02, .98, -.02), .180, .185, ('spine', 'hips'), .06)
    u.cone((-.15, 1.345, -.02), (.15, 1.345, -.02), .078, .078, 'chest', .05).cone((0, 1.345, -.01), (0, 1.41, .0), .100, .080, 'chest', .02)
    u.cone((-.05, 1.395, .068), (.05, 1.395, .068), .018, .018, 'chest', .01, 1)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f = jp['arm' + n], jp['fore' + n]
        u.ell(a - (s * .02, .005, 0), (.080, .080, .080), 'chest', None, .04)
        sl.cone(a, a * .45 + f * .55, .098, .098, 'arm' + n, .04)                                             # sleeves gathered up into a great knot of cloth
        sl.ell(a * .38 + f * .62 + (s * .01, 0, -.01), (.106, .078, .106), 'arm' + n, None, .03)
        P0 = a * .20 + f * .80
        sl.cone(P0 - (.045, 0, 0), P0 + (.045, 0, 0), .062, .062, 'arm' + n, .01, 1)                          # tied with tape
        u.cone((s * .13, 1.40, -.01), (s * .12, 1.24, .125), .026, .026, 'chest', .010, 2)
    u.box((0, 1.17, .130), (.145, .145, .012), 'chest', rot(-6), .012, .02, 2)                                # leather bib

    k = Field(.0012, 30, 8)                                       # arms: skin above, a day's wax from the elbow down
    for s, n in ((1, 'L'), (-1, 'R')):
        f, hd = jp['fore' + n], jp['hand' + n]
        k.cone(jp['arm' + n] * .2 + f * .8, f, .056, .054, ('arm' + n, 'fore' + n), .02)
        k.cone(f, f * .7 + hd * .3, .055, .052, 'fore' + n, .02).cone(f * .72 + hd * .28, hd, .054, .038, 'fore' + n, .02, 1)
        d = hd - f
        for i, (t, q) in enumerate(((.30, .4), (.45, 2.3), (.62, 4.2), (.38, 5.4))):                         # its edge is not straight
            x, y, z_ = frame(d)
            p = f + d * t + (x * math.cos(q) + y * math.sin(q)) * .040
            k.cone(p - d * .10, p + d * .12, .014, .018, 'fore' + n, .02, 1)
        k.cone(f * .5 + hd * .5 - UP * .038, f * .5 + hd * .5 - UP * .075, .013, .010, 'fore' + n, .02, 1)
        k.cone(f * .3 + hd * .7 - UP * .032, f * .3 + hd * .7 - UP * .085, .012, .010, 'fore' + n, .02, 1)
    hand(k, jp['handR'], (.05, -.10, .95), (.75, -.4, .0), 1, 'R', .037, .95, 1)
    hand(k, jp['handL'], (-.35, -.30, .85), (-.5, -.75, -.1), -1, 'L', .037, .35, 1)

    hab = V(.255, .238, .205)
    skirt = Loft([(1.00, 0, -.02, .192, .178), (.90, 0, -.015, .232, .212), (.60, 0, -.01, .272, .255), (.25, 0, -.005, .312, .298), (.035, 0, .0, .335, .322)], 8, .05, .3)
    sw = skirt_weights2(-.02, .97, .95, 1.1)
    ap = Loft([(1.02, 0, .006, .194, .184), (.90, 0, .015, .236, .220), (.60, 0, .020, .276, .264), (.30, 0, .025, .312, .302)], 8, .05, .3)
    apron = ap.mesh(6, 28, b, sw, LEATHER * .9, ragged=.02, seed=9, trans=0, rough=.55, lip=False, hemwax=.5, wax=(.42, .36, .27))
    a = np.degrees(np.arctan2(apron.P[:, 0], apron.P[:, 2]))
    apron.T = apron.T[(np.abs(a[apron.T]) < 66).all(1)]
    feet = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        feet.cone(jp['shin' + n] - (0, .2, 0), jp['foot' + n], .05, .042, 'shin' + n).ell(jp['foot' + n] + (0, -.040, .09), (.055, .045, .125), 'foot' + n)
    wax = V(.62, .53, .38)
    ms = [mesh_field(h, 1550, b, alive([(SKIN * V(1.05, .95, .9), .5), (INK, .25), (V(.34, .10, .08), .5), (V(.27, .265, .26), .8)], 3), .0072, .012, (0, 1, 2, 3), .004, .7),
          mesh_field(sl, 680, b, alive([(hab, .9), (LINEN * .9, .85)], 5), .010, .02, (0, 1), .005),
          mesh_field(u, 1350, b, alive([(hab, .9), (LINEN * .9, .85), (LEATHER, .55)], 4), .010, .02, (0, 1, 2), .005),
          mesh_field(k, 1250, b, alive([(SKIN * V(1.05, .95, .9), .5), (wax, .3)], 6), .0074, .012, (0, 1), .008),
          mesh_field(feet, 130, b, alive([(BROWN * .7, .6)], 6), .014),
          skirt.mesh(8, 28, b, sw, hab, ragged=.02, seed=6, trans=0, inner=hab * .1, hemwax=.12, wax=(.30, .25, .18)), apron]
    # the cord of the order, and at the end of it, where the others have a bell, a pair of wick shears
    P, T = tube([V(math.sin(q) * .206, .955 - .02 * math.cos(q), -.018 + math.cos(q) * (.200 if math.cos(q) > 0 else .182)) for q in np.linspace(0, 2 * math.pi, 17)], [.015] * 17, 4, False)
    ms.append(hard(P, T, 'hips', b, WOOL * .8, .9))
    o = jp['cord']
    P, T = tube([o + UP * .02, o - UP * .15, o - UP * .29], [.011, .010, .010], 4)
    ms.append(hard(P, T, 'cord', b, WOOL * .8, .9))
    for q in (-1, 1):
        P, T = tube([o - UP * .29 + V(0, 0, q * .018), o - UP * .345 + V(0, 0, q * .020), o - UP * .37, o - UP * .46 - V(0, 0, q * .012)], [.007, .008, .010, .004], 4)
        ms.append(hard(P, T, 'cord', b, IRON * 1.4, .4, .8, wear=.1))
    # the skimmer: a long handle, a flat pierced dish, wax on its lip
    g = jp['weapon']; e = g + lad * .46
    P, T = tube([g - lad * .20, g - lad * .18, g + lad * .20, e], [.015, .011, .010, .009], 5)
    ms.append(hard(P, T, 'weapon', b, IRON * 1.7, .4, .8, wear=.1))
    P, T = lathe([(-.012, 0), (-.008, .055), (.014, .092), (.020, .092), (.004, .055), (.0, 0)], e + V(.01, -.012, .07), e + V(.01, -.012, .07) + unit(V(0, 1, .05)), 12)
    col = np.tile(IRON * 1.7, (len(P), 1)); col[-24:] = wax * 1.0
    ms.append(hard(P, T, 'weapon', b, col, .4, .4, wear=.05))
    rig.dish = e + V(.01, 0, .07)
    return rig, Mesh.join(ms)
