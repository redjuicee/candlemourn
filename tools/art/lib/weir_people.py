"""The Weir's people (docs/PLACES.md): everybody the river took, standing in it, waiting to be let past.

They burn like the abbey's dead and are wax like them, but they are wet: wool and oilskin the colour of the bottom, weed,
hanging hair, hands gone pale. Each is one big plain shape from above:
the Drowned a ballooned coat with two long arms in front of it; the Eelwife a round woman with a round basket on her back;
the Lockman a pair of shoulders with a pole four times as long as they are wide; Hester a white cap over a wide wet skirt.
"""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import DARK, LIMBS, legs, skirt_follow, head, wick, crater, ring_points
from weir_rig import PoleRig, GoneRig, fist, open_hand, ribbon

WOOL, WOOL_DEEP = V(.016, .030, .036), V(.007, .012, .015)
OILSKIN, TAR = V(.021, .034, .029), V(.0075, .0085, .0085)
GREEN, WEED, WEED_PALE = V(.012, .044, .030), V(.030, .062, .018), V(.075, .105, .030)
HAIR, HAIR_GREY = V(.0085, .0085, .0100), V(.070, .072, .070)
LEATHER, ROPE, CORK = V(.092, .054, .027), V(.150, .110, .062), V(.42, .30, .17)
VERDIGRIS, IRON, ASH = V(.075, .185, .140), V(.034, .038, .040), V(.150, .108, .066)
PASTE, LINEN = V(.50, .47, .40), V(.36, .345, .30)
PALE = (.88, 1.0, 1.04)   # wax that has lain in water
WETROUGH = .34


def wet(rgb, rough=WETROUGH, trans=.12):
    return (rgb, rough, 0, 0, trans)


def drips(field, c, tops, bone, r=.013, fall=(.05, .16), seed=1, k=.012, mat=0):
    """Water-heavy points along a hem."""
    rng = np.random.default_rng(seed)
    for p in tops:
        p = np.asarray(p, float); l = rng.uniform(*fall)
        field.cone(p, p - UP * l, r * 1.6, r * .7, bone(p) if callable(bone) else bone, k, mat)


def strand(field, pts, r, bones, k=.014, mat=0):
    n = len(pts) - 1
    for i in range(n):
        field.cone(pts[i], pts[i + 1], r * (1 - .45 * i / n), r * (1 - .45 * (i + 1) / n), bones[min(i, len(bones) - 1)], k, mat)


def loft_panel(loft, a0, a1, y0, y1, out, rows, cols, edge=None):
    """A piece of cloth lying on a Loft between two angles (degrees, 0 = front) and two heights, `out` metres off it. Returns P, T of its outside."""
    P = []
    top = loft.r[-1, 0]; bot = loft.r[0, 0]
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols):
            s = j / (cols - 1); a = math.radians(a0 + (a1 - a0) * s)
            y = y1 + (y0 - y1) * t + (edge(s, t) if edge else 0)
            cx, cz, rx, rz = loft.at(y); f = loft.fold(a, smooth((top - y) / (top - bot), 0, .35)) if loft.depth else 1
            o = out * (1 if 0 < j < cols - 1 and i < rows - 1 else .25)
            P.append((cx + math.sin(a) * (rx * f + o), y, cz + math.cos(a) * (rz * f + o)))
    return np.array(P), quads(rows, cols, False)[:, ::-1]


def sheet(P, T, bone, bones, col, rough=WETROUGH, seed=3, var=.25, trans=.1, inside=True, fade=0.0):
    """Cloth from points and triangles, with its back drawn too, dark."""
    N = geo_normals(P, T); n = len(P)
    nz = noise(P, 11, seed) * .6 + noise(P, 31, seed + 1) * .4
    C = np.broadcast_to(np.asarray(col, float), (n, 3)) * (1 - var + 2 * var * nz)[:, None]
    C = C * (1 - fade * smooth(-P[:, 1], -P[:, 1].max(), -P[:, 1].min()))[:, None]
    M = np.stack([np.clip(rough + .25 * (nz - .5), .05, 1), np.zeros(n), np.zeros(n), np.full(n, trans)], 1)
    W = bone_weights(P, bone, bones)
    if not inside:
        return Mesh(P, N, C, M, W, T)
    return Mesh(np.concatenate([P, P - N * .008]), np.concatenate([N, -N]), np.concatenate([C, C * .3]), np.concatenate([M, M]), np.concatenate([W, W]), np.concatenate([T, T[:, ::-1] + n]))


# ---------------------------------------------------------------- the Drowned

BALLS_D = {'footL': V(.135, .0, .09), 'footR': V(-.135, .0, .10)}


def drowned():
    """Went in with a coat on. It has filled, and what is in it is the river."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .76, -.10)), ('spine', 'hips', (0, .88, -.09)), ('chest', 'spine', (0, 1.02, -.02)),
         ('neck', 'chest', (0, 1.17, .14)), ('head', 'neck', (0, 1.20, .23)), ('flame', 'head', (.0, 1.445, .235)), ('hair', 'head', (0, 1.19, .33)),
         ('armR', 'chest', (-.21, 1.10, .10)), ('foreR', 'armR', (-.43, .89, .20)), ('handR', 'foreR', (-.30, .60, .47)), ('fingR', 'handR', (-.285, .52, .53)),
         ('armL', 'chest', (.21, 1.10, .10)), ('foreL', 'armL', (.43, .89, .20)), ('handL', 'foreL', (.30, .60, .47)), ('fingL', 'handL', (.285, .52, .53)),
         *legs((.105, .74, -.08), (.13, .42, .035), (.135, .085, -.03)),
         ('bag', 'spine', (0, .92, -.14)), ('skirtF', 'hips', (0, .70, .06)), ('skirtB', 'hips', (0, .70, -.22))]
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, .15, -.3)), handL=Limb('armL', 'foreL', 'handL', (1, .15, -.3))),
              [Spring('bag', (0, -.12, -.30), 150, .1, 7, 13, -9), Spring('hair', (0, -.30, .04), 25, 1.0, 5, 55, -9)],
              skirt_follow(.7, back=.55, limit=50), {}, BALLS_D)
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.17, 0, .06, .15, .12), (1.11, 0, .02, .27, .20), (.98, 0, -.09, .375, .315), (.82, 0, -.15, .435, .395), (.68, 0, -.14, .42, .38), (.55, 0, -.10, .315, .30), (.47, 0, -.08, .29, .28), (.31, 0, -.06, .335, .33)], 7, .075, .7)

    def cw(P):
        y, z = P[:, 1], P[:, 2]
        lo = 1 - smooth(y, .50, .64); hi = smooth(y, .98, 1.10); mid = 1 - lo - hi; back = smooth(z, .10, -.12)
        t = smooth(z, -.22, .08)
        return {'chest': hi, 'bag': mid * back, 'hips': mid * (1 - back), 'skirtF': lo * t, 'skirtB': lo * (1 - t)}
    cl = Field(.007, 8, 3)     # sleeves, blown up like the coat and tight at the wrist
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        cl.ell(a + (s * .02, .005, -.02), (.115, .105, .115), ('arm' + n), None, .05)
        cl.cone(a, a * .45 + f * .55, .10, .105, 'arm' + n, .05).cone(a * .45 + f * .55, f, .105, .088, 'arm' + n, .04)
        cl.cone(f, f * .55 + h * .45, .088, .092, 'fore' + n, .04).cone(f * .55 + h * .45, f * .2 + h * .8, .088, .047, 'fore' + n, .03)
        cl.cone(jp['leg' + n], jp['shin' + n], .075, .058, 'leg' + n).cone(jp['shin' + n], jp['foot' + n], .060, .046, 'shin' + n)
    cl.cone((0, 1.10, .04), (0, 1.17, .12), .12, .095, 'chest', .05)
    w = Field(.004, 12, 4)     # what is left of them
    hc, hR = V(0, 1.27, .285), rot(38, 5, -8)
    head(w, hc, hR, .118, mouth=1.25)
    w.cone((0, 1.12, .10), (0, 1.22, .22), .062, .058, ('chest', 'head'), .05)
    crater(w, V(0, 1.375, .235), .042)
    w.ell((0, 1.348, .240), (.108, .062, .108), 'head', rot(24), .03)
    for q, l in ((12, .10), (62, .17), (118, .20), (165, .15), (208, .22), (258, .14), (312, .21)):  # wax runs out over the hair
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); c = V(0, 1.355, .235)
        w.cone(c + d * .05, c + d * .130 - UP * (.02 + l * .35), .027, .025, 'head', .025).cone(c + d * .130 - UP * (.02 + l * .35), c + d * .150 - UP * (.03 + l), .024, .015, 'head', .015)
    for s, n in ((1, 'L'), (-1, 'R')):
        h = jp['hand' + n]; f = unit(h - jp['fore' + n])
        w.cone(h - f * .10, h, .030, .031, ('fore' + n, 'hand' + n), .02)
        open_hand(w, h, unit(f + V(0, -.15, .35)), V(-s * .35, -.75, -.4), 'hand' + n, 'fing' + n, 1.42, s, .26, 1.35, .22, 0, .008)
    over = Both(coat, cl)
    for pts in ([(-.03, 1.17, .05), (-.05, 1.10, -.12), (-.02, .98, -.32), (.0, .86, -.46)], [(.07, 1.16, .05), (.11, 1.09, -.10), (.13, .99, -.24)], [(-.09, 1.16, .06), (-.17, 1.10, -.04), (-.22, .99, -.20), (-.24, .86, -.33)],
                [(.09, 1.15, .10), (.19, 1.12, .08), (.29, 1.04, .10), (.37, .95, .16)], [(-.10, 1.15, .11), (-.22, 1.12, .12), (-.33, 1.0, .16)]):
        q = np.array(pts, float)
        for _ in range(4): q -= field_grad(over.d, q) * (over.d(q) - .010)[:, None]
        strand(w, list(q), .034, ['chest', 'chest', 'bag'] if abs(q[-1][0]) < .28 else ['chest', 'armL' if q[-1][0] > 0 else 'armR'], .03)
    ft = Field()               # one boot; the river kept the other
    ft.ell(jp['footL'] + (0, -.03, .055), (.062, .055, .135), 'footL', None, .04).cone(jp['footL'] + (0, .10, 0), jp['footL'] + (0, .0, 0), .066, .062, ('shinL', 'footL'), .03)
    ft.ell(jp['footR'] + (0, -.045, .06), (.045, .034, .115), 'footR', None, .03, 1).cone(jp['shinR'] * .3 + jp['footR'] * .7, jp['footR'] + (0, -.03, 0), .034, .036, ('shinR', 'footR'), .03, 1)

    hr = Field(.003, 20, 5)    # hair, hanging straight down whichever way the head goes
    hr.ell(hc + (0, .035, -.055), (.112, .088, .105), 'head', hR, .03)
    rng = np.random.default_rng(4)
    for q in (-104, -84, -64, -46, -28, 30, 47, 64, 84, 106):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); l = rng.uniform(.26, .42) * (1.0 if abs(q) > 32 else .7)
        p0 = hc + d * V(.095, 0, .090) + UP * .06; p1 = hc + d * V(.128, 0, .118) - UP * .02 + V(0, 0, .02); p2 = p1 - UP * l * .55 + d * .012; p3 = p1 - UP * l
        strand(hr, [p0, p1, p2, p3], .034, ['head', ('head', 'hair'), 'hair'], .016)
    for q in (130, 165, 200, 232):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); p0 = hc + d * .09 + UP * .05
        strand(hr, [p0, hc + d * .135 - UP * .04, hc + d * .19 - UP * .13], .034, ['head'], .016)

    hem = Field()
    drips(hem, None, [(math.sin(a) * .315, .36 + .03 * math.sin(3 * a), -.06 + math.cos(a) * .31) for a in np.radians(np.arange(0, 360, 36) + 12)], lambda p: 'skirtF' if p[2] > -.05 else 'skirtB', .015, (.05, .15), 8)
    ms = [mesh_field(w, 1240, b, wax_paint([None, DARK], PALE, height=1.3, soot=(V(0, 1.40, .235), .075), seed=2), .0125, .022, (0, 1)),
          mesh_field(cl, 420, b, wax_paint([wet(WOOL * 1.6)], height=1.2, seed=3), .016, .03),
          mesh_field(hr, 330, b, wax_paint([wet(HAIR, .26, .2)], height=1.0, seed=4), .0125, .025),
          mesh_field(ft, 130, b, wax_paint([wet(TAR * 1.6, .3), None], PALE, height=.6, seed=5), .015, .02, (0, 1)),
          mesh_field(hem, 90, b, wax_paint([wet(WOOL, .25)], height=.4, seed=6), .014),
          coat.mesh(9, 20, b, cw, WOOL * 1.7, WOOL_DEEP * .5, ragged=.09, rough=WETROUGH, seed=6, fade_in=.3, trans=.12, lip=False)]
    # weed: one length over the shoulder, one round the arm, one that trails from the coat
    solid = Both(coat, cl)
    def lay(pts, off=.030):
        q = np.array(pts, float)
        for _ in range(4):
            q -= field_grad(solid.d, q) * (solid.d(q) - off)[:, None]
        return np.concatenate([[q[i], (q[i] + q[i + 1]) / 2 + field_grad(solid.d, ((q[i] + q[i + 1]) / 2)[None])[0] * .012] for i in range(len(q) - 1)] + [[q[-1]]])
    for pts, col, wd, bn in ((lay([(.05, 1.12, .16), (.16, 1.13, .02), (.22, 1.02, -.18), (.24, .86, -.40), (.20, .68, -.46), (.18, .50, -.40)]), WEED_PALE, .055, cw),
                             (lay([(-.10, 1.12, -.02), (-.20, 1.04, -.18), (-.12, .92, -.38), (-.10, .74, -.50), (-.16, .58, -.42)]), WEED * 1.6, .050, cw),
                             (lay([(-.33, .85, .26), (-.40, .80, .33), (-.44, .72, .32), (-.43, .58, .31)]), WEED_PALE, .040, 'foreR')):
        P, T = ribbon(pts, wd, lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0])
        ms.append(hard(P, T, bn, b, col, .3, trans=.4, seed=9))
    ms.append(wick(V(0, 1.385, .235), b))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- the Eelwife

def eelwife():
    """Sold eels off the bridge for forty years, and knew what they ate."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .80, -.02)), ('spine', 'hips', (0, .94, -.03)), ('chest', 'spine', (0, 1.12, -.02)),
         ('neck', 'chest', (0, 1.36, .06)), ('head', 'neck', (0, 1.41, .10)), ('flame', 'head', (0, 1.725, .085)),
         ('armR', 'chest', (-.29, 1.29, .02)), ('foreR', 'armR', (-.45, 1.04, .04)), ('handR', 'foreR', (-.36, 1.09, .34)), ('weapon', 'handR', (-.355, 1.02, .40)), ('fingR', 'handR', (-.35, 1.08, .44)),
         ('armL', 'chest', (.29, 1.29, .02)), ('foreL', 'armL', (.45, 1.02, .05)), ('handL', 'foreL', (.30, .96, .34)), ('coil', 'handL', (.28, .90, .40)),
         *legs((.13, .76, -.01), (.14, .42, .05), (.145, .085, -.01)),
         ('skirtF', 'hips', (0, .84, .08)), ('skirtB', 'hips', (0, .84, -.14)),
         ('eel1', 'chest', (-.20, 1.27, -.62)), ('eel2', 'chest', (.27, 1.30, -.52)), ('drape', 'chest', (-.26, 1.18, .22))]
    rig = GoneRig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.4)), handL=Limb('armL', 'foreL', 'handL', (1, -.4, -.4))),
                  [Spring('weapon', (0, -.40, 0), 0, 1.0, 5, 160, -9), Spring('coil', (0, -.22, 0), 0, 1.0, 6, 70), Spring('eel1', (0, -.28, -.05), 12, 1.0, 2.0, 60), Spring('eel2', (0.05, -.28, 0), 12, 1.0, 1.6, 60), Spring('drape', (0, -.30, .05), 60, .8, 6, 24)],
                  skirt_follow(.8, back=.62), {}, {'footL': V(.15, 0, .12), 'footR': V(-.15, 0, .12)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    dress = Loft([(1.38, 0, .0, .16, .13), (1.29, 0, -.01, .30, .20), (1.10, 0, .01, .335, .285), (.94, 0, .0, .325, .285), (.86, 0, .0, .345, .310), (.50, 0, .0, .430, .410), (.05, 0, .0, .480, .480)], 9, .05, .4)

    def dw(P):
        t = smooth(P[:, 2], -.15, .15); u = 1 - smooth(P[:, 1], .76, .90); v = 1 - smooth(P[:, 1], .90, 1.08)
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}
    arms = Field(.004, 9, 2)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        arms.ell(a + (s * .01, -.01, 0), (.125, .115, .12), 'arm' + n, None, .05).cone(a, f, .115, .098, 'arm' + n, .05)
        arms.cone(f, f * .55 + h * .45, .096, .088, 'fore' + n, .04).cone(f * .55 + h * .45, f * .48 + h * .52, .097, .090, 'fore' + n, .01)   # rolled
    arms.ell((0, 1.245, .10), (.25, .145, .17), 'chest', None, .06)
    # a head scarf, knotted under the chin
    hc = V(0, 1.515, .125)
    arms.ell(hc + (0, .035, -.045), (.150, .150, .150), 'head', None, .03, 1).ell(hc + (0, -.10, -.05), (.115, .10, .115), 'head', None, .04, 1)
    arms.cone(hc + (-.12, -.04, .03), hc + (0, -.135, .10), .034, .030, 'head', .03, 1).cone(hc + (.12, -.04, .03), hc + (0, -.135, .10), .034, .030, 'head', .03, 1)
    arms.cone(hc + (0, -.135, .11), hc + (-.07, -.22, .15), .030, .016, 'chest', .015, 1).cone(hc + (0, -.135, .11), hc + (.06, -.24, .14), .030, .016, 'chest', .015, 1)
    arms.ell(hc + (0, .0, .13), (.095, .115, .075), 'head', None, .015, 1, True)
    w = Field(.005, 12, 6)
    head(w, hc, rot(12, 0, 4), .125, mouth=.7)
    w.ell(hc + (0, -.10, .055), (.095, .060, .075), 'head', None, .04)      # chins
    crater(w, V(0, 1.655, .085), .048)
    w.cone((0, 1.60, .085), (0, 1.655, .085), .085, .050, 'head', .04)
    for q, l in ((15, .10), (60, .20), (118, .24), (170, .17), (215, .27), (262, .16), (305, .22), (342, .13)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); c = V(0, 1.625, .085)
        p = [c + d * .06, c + d * .135 - UP * .045, c + d * .168 - UP * (.05 + l * .6), c + d * .166 - UP * (.06 + l)]
        strand(w, p, .026, ['head'], .02)
    for s, n in ((1, 'L'), (-1, 'R')):
        f, h = jp['fore' + n], jp['hand' + n]
        w.cone(f * .55 + h * .45, h - unit(h - f) * .02, .068, .044, 'fore' + n, .02)
        fist(w, jp['weapon'] + V(0, .035, -.012) if n == 'R' else jp['coil'] + V(0, .035, -.01), V(0, 1, 0) if n == 'R' else V(1, .1, 0), h, 'hand' + n, 1.35, .030, 0)
    feet = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        feet.cone(jp['shin' + n], jp['foot' + n], .06, .055, 'shin' + n).ell(jp['foot' + n] + (0, -.035, .07), (.068, .050, .145), 'foot' + n)
    ms = [mesh_field(w, 1500, b, wax_paint([None, DARK], (.96, 1.0, .96), seed=5, height=1.6, soot=(V(0, 1.68, .085), .085)), .0125, .025, (0, 1)),
          mesh_field(arms, 640, b, wax_paint([wet(WOOL * 1.7, .45), wet(GREEN * 1.5, .4)], seed=4, height=1.6), .016, .03, (0, 1), .01),
          mesh_field(feet, 110, b, wax_paint([wet(TAR * 1.5, .3)], seed=6, height=.6), .02),
          dress.mesh(8, 24, b, dw, WOOL * 1.55, WOOL_DEEP * .5, ragged=.05, rough=.42, seed=6, trans=.1, lip=True)]
    # the apron: hide, black at the hem with thirty years of the same job
    P, T = loft_panel(dress, -62, 62, .17, .93, .026, 7, 8, lambda s, t: .07 * t * (2 * s - 1) ** 2)
    ms.append(sheet(P, T, dw, b, LEATHER * 1.15, .38, 7, .3, .05, True, .55))
    P, T = loft_panel(Loft([(1.33, 0, .06, .17, .19), (1.18, 0, .06, .25, .25), (.93, 0, .0, .33, .295)], 1, 0), -38, 38, .92, 1.30, .022, 4, 5)
    ms.append(sheet(P, T, dw, b, LEATHER * 1.25, .4, 8, .3, .05, False))
    P, T = tube([V(math.sin(a) * .355, .915 + .012 * math.sin(3 * a), math.cos(a) * .318) for a in np.linspace(0, 2 * math.pi, 15)], [.020] * 15, 4, False)
    ms.append(hard(P, T, 'hips', b, LEATHER * .5, .5))
    # the basket, on a strap across her chest
    ax = unit(V(0, .90, -.44)); bc = V(.03, 1.00, -.34)
    P, T = lathe([(-.02, .0), (-.02, .19), (.06, .245), (.16, .285), (.26, .305), (.315, .325), (.335, .305), (.30, .280), (.24, .27), (.24, 0)], bc, bc + ax, 14, lambda w_, i: 1 + (.022 if i % 2 else -.012) * math.cos(7 * w_))
    col = np.tile(V(.135, .083, .038), (len(P), 1)); t_ = (P - bc) @ ax; r_ = np.linalg.norm(P - bc - t_[:, None] * ax, axis=1)
    inn = (t_ > .2) & (r_ < .29); col[inn] = (.006, .010, .010)
    ms.append(hard(P, T, 'chest', b, col, np.where(inn, .15, .7)[0], wear=.05, var=.4))
    for yy, r in ((.02, .222), (.11, .272), (.21, .300)):
        P, T = tube([bc + ax * yy + (V(1, 0, 0) * math.cos(a) + np.cross(ax, V(1, 0, 0)) * math.sin(a)) * r for a in np.linspace(0, 2 * math.pi, 15)], [.016] * 15, 3, False)
        ms.append(hard(P, T, 'chest', b, (.20, .130, .060), .7))
    P, T = tube([V(.24, 1.02, -.17), V(.25, 1.24, -.10), V(.20, 1.375, .0), V(.10, 1.355, .16), V(-.08, 1.25, .285), V(-.24, 1.08, .275), V(-.34, 1.0, .06), V(-.26, .98, -.20)], [.026] * 8, 4, False)
    ms.append(hard(P, T, 'chest', b, LEATHER * .55, .5))
    ey, ex = unit(np.cross(ax, V(1, 0, 0))), V(1, 0, 0)
    top = bc + ax * .27
    eel = lambda pts, r, bn, seed: ms.append(hard(*tube(pts, r, 5), bn, b, np.array(V(.018, .050, .045)), .13, var=.45, seed=seed))
    eel([top + ex * -.17 + ey * .10 - ax * .03, top + ex * -.10 + ey * .17 + ax * .055, top + ex * .06 + ey * .14 + ax * .075, top + ex * .17 + ey * .0 + ax * .04, top + ex * .14 + ey * -.12 - ax * .02], [.030, .040, .042, .036, .02], 'chest', 11)
    eel([top + ex * .13 + ey * .14 - ax * .03, top + ex * .02 + ey * .02 + ax * .075, top + ex * -.10 + ey * -.08 + ax * .06, top + ex * -.19 + ey * -.03 - ax * .02], [.028, .040, .038, .024], 'chest', 12)
    e1, e2 = jp['eel1'], jp['eel2']
    eel([top + ex * -.02 + ey * .02 - ax * .02, top + ex * -.12 + ey * .15 + ax * .08, e1 + V(0, .045, .02), e1 + V(-.01, -.05, -.045), e1 + V(.0, -.17, -.05), e1 + V(.035, -.27, -.035), e1 + V(.0, -.36, -.02)], [.026, .038, .042, .040, .034, .026, .010],
        lambda P: {'chest': smooth(P[:, 1], e1[1] - .03, e1[1] + .06), 'eel1': 1 - smooth(P[:, 1], e1[1] - .03, e1[1] + .06)}, 13)
    eel([top + ex * .02 + ey * -.10 - ax * .02, top + ex * .17 + ey * -.02 + ax * .085, e2 + V(.01, .04, .0), e2 + V(.055, -.05, -.01), e2 + V(.05, -.16, .0), e2 + V(.02, -.25, -.01)], [.026, .038, .040, .036, .027, .010],
        lambda P: {'chest': smooth(P[:, 1], e2[1] - .03, e2[1] + .06), 'eel2': 1 - smooth(P[:, 1], e2[1] - .03, e2[1] + .06)}, 14)
    # the net over her shoulder: folded, so mostly rope; corks down one side, lead down the other
    path = [V(-.17, .74, .395), V(-.19, .93, .37), V(-.21, 1.14, .325), V(-.235, 1.315, .20), V(-.25, 1.395, .02), V(-.26, 1.31, -.135), V(-.27, 1.12, -.22), V(-.29, .90, -.30)]
    P = np.array([p + V(s * .115 + .012 * math.sin(5 * i + 3 * s), .0 - .03 * abs(s), .0) for i, p in enumerate(path) for s in (-1, 0, 1)])
    nb = lambda P: {'drape': (1 - smooth(P[:, 1], 1.02, 1.24)) * (P[:, 2] > 0), 'chest': 1 - (1 - smooth(P[:, 1], 1.02, 1.24)) * (P[:, 2] > 0)}
    ms.append(sheet(P, quads(8, 3, False), nb, b, V(.052, .060, .030), .6, 5, .35, .2))
    for i in range(7):   # its knots
        q0, q1 = P[3 * i:3 * i + 3], P[3 * i + 3:3 * i + 6]; o = lambda p: p + unit(p - V(-.1, 1.0, .02)) * .012
        for a, c in ((q0[0], q1[1]), (q0[2], q1[1])) if i % 2 else ((q0[1], q1[0]), (q0[1], q1[2])):
            ms.append(hard(*tube([o(a), o(c)], [.011, .011], 3, False), nb, b, ROPE * 1.1, .8))
    for i in range(7):
        c = P[3 * i] + unit(P[3 * i] - V(-.1, 1.0, .02)) * .02
        PP, T = lathe([(-.022, 0), (-.018, .046), (.018, .046), (.022, 0)], c, c + V(.35, .5, .8), 6); ms.append(hard(PP, T, nb, b, CORK, .7))
    g = jp['weapon']; n = 9     # what she throws: gathered in the fist, open below, a bead of lead at every point
    rings = [(-.02, .030), (.14, .075), (.31, .135), (.47, .185), (.60, .205)]
    pt = lambda i, k: g + V(math.sin(2 * math.pi * (i + .5 * (k % 2)) / n) * rings[k][1], -rings[k][0], math.cos(2 * math.pi * (i + .5 * (k % 2)) / n) * rings[k][1])
    PP, T = lathe([(-.56, .125), (-.44, .150), (-.28, .105), (-.12, .055), (.05, .026), (.09, .034)], g, g + UP, 8); ms.append(hard(PP, T, 'weapon', b, V(.030, .036, .020), .7, var=.4))
    for k in range(4):
        for i in range(n):
            for j in ((i, (i - 1) % n) if k % 2 == 0 else (i, (i + 1) % n)):
                ms.append(hard(*tube([pt(i, k), pt(j, k + 1)], [.0105, .0105], 3, False), 'weapon', b, ROPE * 1.25, .8))
    for i in range(n):
        c = pt(i, 4); PP = c + np.array([(0, .042, 0), (.024, 0, 0), (0, 0, .024), (-.024, 0, 0), (0, 0, -.024), (0, -.034, 0)]); T = np.array([(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 1, 4), (5, 1, 2), (5, 2, 3), (5, 3, 4), (5, 4, 1)])
        ms.append(hard(PP, T, 'weapon', b, V(.075, .085, .090), .4, .6))
    o = jp['coil']      # its line, in the other hand
    for r, d in ((.115, .0), (.13, .02), (.105, -.02)):
        ms.append(hard(*tube([o + V(d + .012 * math.sin(2 * a), -.105 + math.cos(a) * r * 1.05, math.sin(a) * r * .8) for a in np.linspace(0, 2 * math.pi, 11)], [.0155] * 11, 3, False), 'coil', b, ROPE * 1.4, .85))
    ms.append(wick(V(0, 1.665, .085), b))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- the Lockman

HOOK_OUT, HOOK_BACK = 2.45, 1.30   # metres of pole before and behind his right fist


def lockman():
    """Kept the gates. He still reaches for whoever is going under, and brings them to him."""
    rf, lf, d0 = V(-.40, 1.30, .46), V(.17, 1.42, .52), unit(V(.55, .12, .06))
    d0 = unit(lf - rf)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.16, -.05)), ('spine', 'hips', (0, 1.38, -.06)), ('chest', 'spine', (0, 1.66, -.05)),
         ('neck', 'chest', (0, 2.04, .06)), ('head', 'neck', (0, 2.13, .14)), ('flame', 'head', (0, 2.685, .02)),
         ('armR', 'chest', (-.42, 1.93, .02)), ('foreR', 'armR', (-.62, 1.56, .04)), ('handR', 'foreR', (-.45, 1.32, .36)), ('weapon', 'handR', rf),
         ('armL', 'chest', (.42, 1.93, .02)), ('foreL', 'armL', (.58, 1.56, .06)), ('handL', 'foreL', (.25, 1.42, .42)),
         *legs((.19, 1.10, -.03), (.215, .62, .06), (.225, .14, -.03)),
         ('skirtF', 'hips', (0, 1.16, .10)), ('skirtB', 'hips', (0, 1.16, -.18)), ('capeB', 'chest', (0, 1.90, -.22)), ('lamp', 'hips', (.36, 1.16, .10))]
    rig = PoleRig(J, {'R': (rf, d0), 'L': (lf, d0)}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.7)), handL=Limb('armL', 'foreL', 'handL', (1, -.4, -.7))),
                  [Spring('capeB', (0, -.45, -.12), 90, .5, 8, 26), Spring('lamp', (0, -.40, 0), 0, 1.0, 3, 60)],
                  skirt_follow(.85, back=.65, limit=45), {'weapon': d0, 'bite': np.cross(d0, unit(np.cross(d0, UP)))}, {'footL': V(.24, 0, .19), 'footR': V(-.24, 0, .19)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(2.0, 0, -.02, .28, .20), (1.86, 0, -.03, .43, .27), (1.55, 0, -.02, .40, .31), (1.22, 0, -.01, .345, .30), (1.12, 0, .0, .36, .32), (.70, 0, .0, .46, .43), (.33, 0, .0, .545, .53)], 8, .05, .9)
    cape = Loft([(2.12, 0, .0, .20, .18), (2.03, 0, -.02, .47, .30), (1.90, 0, -.02, .70, .42), (1.70, 0, -.03, .80, .50), (1.44, 0, -.04, .86, .56)], 8, .045, 2.2)

    def cw(P):
        t = smooth(P[:, 2], -.20, .20); u = 1 - smooth(P[:, 1], 1.02, 1.2); v = 1 - smooth(P[:, 1], 1.2, 1.55)
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}

    def kw(P):   # the cape follows the arms at the sides and swings behind
        lo = 1 - smooth(P[:, 1], 1.55, 1.95); back = smooth(P[:, 2], -.05, -.28); side = smooth(np.abs(P[:, 0]), .34, .66) * (1 - back) * .8 * lo
        return {'capeB': back * lo, 'armL': side * (P[:, 0] > 0), 'armR': side * (P[:, 0] <= 0), 'chest': 1 - back * lo - side}
    sl = Field(.006, 7, 3)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        sl.ell(a - (0, .08, 0), (.13, .12, .13), 'arm' + n, None, .06).cone(a - (0, .08, 0), f, .125, .125, 'arm' + n, .06)
        m = f * .22 + h * .78
        sl.cone(f, m, .135, .138, 'fore' + n, .05); e = unit(h - f); sl.ell(m + e * .115, (.095, .095, .055), 'fore' + n, np.stack(frame(e), 1), .02, 1, True)
        sl.cone(jp['leg' + n], jp['shin' + n], .15, .125, 'leg' + n, .04, 2).cone(jp['shin' + n], jp['foot' + n] + UP * .02, .130, .115, 'shin' + n, .04, 2)   # waders
        sl.ell(jp['foot' + n] + (s * .01, -.055, .085), (.115, .085, .215), 'foot' + n, None, .05, 2)
    hd = Field(.005, 7, 4)   # the hood: wide, low and round, with a peak that has come down over the eyes
    hd.ell((0, 2.31, .05), (.30, .30, .32), 'head', rot(16), .05).cone((0, 2.10, .02), (0, 2.02, -.02), .25, .30, 'neck', .08)
    hd.ell((0, 2.44, .22), (.215, .10, .20), 'head', rot(30), .06)
    hd.cone((-.20, 2.36, .30), (.20, 2.36, .30), .045, .045, 'head', .05).cone((0, 2.50, .0), (0, 2.60, .0), .13, .075, 'head', .08)
    hd.ell((0, 2.20, .33), (.165, .205, .20), 'head', rot(12), .03, 1, True)
    w = Field(.007, 9, 8)
    head(w, V(0, 2.215, .195), rot(16, 0, 5), .165, 'head', 1.3, k=.03)
    for x, l, r in ((-.10, .46, .030), (-.035, .68, .036), (.05, .56, .034), (.11, .38, .028)):   # a beard of it
        a_ = V(x * .9, 2.08, .29); m = V(x * 1.1, 1.98, .345); e = V(x * 1.25, 2.10 - l, .385)
        w.cone(a_, m, .045, .042, ('head', 'chest'), .04).cone(m, e, .040, r * .8, 'chest', .025).cone(e, e - UP * .025, r, r * .95, 'chest', .015)
    w.cone((0, 2.55, .01), (0, 2.645, .02), .10, .062, 'head', .05); crater(w, V(0, 2.65, .02), .058)
    crown = Both(hd, cape)
    a_ = np.radians(np.array([25, 80, 130, 172, 220, 285]))
    pour(w, crown, np.stack([np.sin(a_) * .09, np.full(6, 2.57), .01 + np.cos(a_) * .09], 1), [.15, .30, .62, .38, .72, .28], lambda P: ['head' if p[1] > 2.12 else 'chest' for p in P], (.046, .024, .034), .06, .05, .045, seed=71, wander=.12)
    fist(w, rf, d0, jp['handR'], 'handR', 2.05, .045, 0, .016); fist(w, lf, d0, jp['handL'], 'handL', 2.05, .045, 0, .016)
    ms = [mesh_field(w, 2500, b, wax_paint([None, DARK], (.94, 1.02, 1.0), seed=10, height=2.3, soot=(V(0, 2.67, .02), .12)), .0185, .04, (0, 1)),
          mesh_field(sl, 900, b, wax_paint([wet(OILSKIN * 1.15, .25), (V(.004, .005, .005), .9, 0, 0, 0), wet(TAR * 1.7, .26)], seed=9, height=2.2), .024, .045, (0, 1, 2), .012),
          mesh_field(hd, 720, b, wax_paint([wet(OILSKIN * 1.35, .24), (V(.003, .004, .004), .95, 0, 0, 0)], seed=8, height=2.2), .022, .05, (0, 1), .012),
          coat.mesh(8, 26, b, cw, OILSKIN * 1.45, TAR * .5, ragged=.10, rough=.25, seed=9, trans=.05, tears=((8, 26, .22), (160, 24, .16)), fade_in=.4),
          cape.mesh(5, 26, b, kw, OILSKIN * 1.9, TAR * .5, ragged=.07, rough=.23, seed=10, trans=.05, fade_in=.3)]
    # a coil of wet rope over one shoulder and under the other arm
    over = Both(cape, coat)
    for q in range(3):
        o = .045 * q; pts = np.array([V(.30 - o, 2.0, .0), V(.26 - o, 1.93, .33), V(.05 - o, 1.68, .46), V(-.18 - o, 1.42, .46), V(-.40 - o * .5, 1.30, .22), V(-.42 - o * .3, 1.26, -.12), V(-.22 - o, 1.40, -.44), V(.05 - o, 1.72, -.50), V(.24 - o, 1.94, -.33), V(.30 - o, 2.0, .0)])
        for _ in range(6): pts -= field_grad(over.d, pts) * (over.d(pts) - .034)[:, None]
        pts = [p for i in range(9) for p in (pts[i], (pts[i] + pts[i + 1]) / 2 + field_grad(over.d, ((pts[i] + pts[i + 1]) / 2)[None])[0] * .02)] + [pts[9]]
        ms.append(hard(*tube(pts, [.032] * 19, 4, False), 'chest', b, ROPE * (1.15 - .15 * q), .7, var=.35, seed=q))
    P, T = tube([V(math.sin(a) * .39, 1.17 + .012 * math.sin(2 * a), math.cos(a) * .345) for a in np.linspace(0, 2 * math.pi, 15)], [.038] * 15, 4, False); ms.append(hard(P, T, 'hips', b, LEATHER * .5, .5))
    # a ferry lantern at his belt, verdigris, out
    o = jp['lamp']
    ms.append(hard(*tube([o, o - UP * .12], [.012, .012], 4), 'lamp', b, VERDIGRIS * .6, .5, .5))
    ms.append(hard(*lathe([(-.40, 0), (-.40, .085), (-.37, .09), (-.36, .068), (-.20, .068), (-.19, .092), (-.13, .045), (-.11, 0)], o, o + UP, 7), 'lamp', b, VERDIGRIS, .55, .4, wear=.08))
    # the boat hook
    e = rf + d0 * HOOK_OUT; a = rf - d0 * HOOK_BACK
    side = unit(np.cross(d0, UP)); up_ = np.cross(side, d0)
    pw = np.array([.034, .040, .042, .040, .036, .036])
    P, T = tube([a, a + d0 * .5, rf, rf + d0 * .9, e - d0 * .55, e - d0 * .10], pw, 6)
    t_ = (P - a) @ d0; col = np.where((t_ > 3.05)[:, None], TAR * 2, ASH * 1.35)
    ms.append(hard(P, T, 'weapon', b, col, .5, wear=.05, var=.3))
    ms.append(hard(*lathe([(-.34, .044), (-.34, .056), (-.04, .058), (.0, .046), (.0, 0)], e, e + d0, 7), 'weapon', b, VERDIGRIS * .9, .5, .6, wear=.12))
    ms.append(hard(*tube([e - d0 * .05, e + d0 * .22, e + d0 * .40], [.044, .036, .006], 5), 'weapon', b, VERDIGRIS * 1.15, .4, .7, wear=.15))          # the spike
    hk = [e - d0 * .02, e + d0 * .09 - up_ * .12, e + d0 * .06 - up_ * .26, e - d0 * .10 - up_ * .335, e - d0 * .27 - up_ * .30, e - d0 * .36 - up_ * .23]
    ms.append(hard(*tube(hk, [.044, .044, .042, .037, .026, .006], 5), 'weapon', b, VERDIGRIS * 1.15, .4, .7, wear=.15))   # and the hook
    for q in (.2, 1.0): ms.append(hard(*lathe([(-.03, .046), (-.03, .052), (.03, .052), (.03, .046)], e - d0 * (.5 + q), e - d0 * (.5 + q) + d0, 6), 'weapon', b, VERDIGRIS * .8, .5, .6))
    P, T = ribbon([e - d0 * .30 - up_ * .28, e - d0 * .28 - up_ * .42, e - d0 * .26 - up_ * .60, e - d0 * .27 - up_ * .72], .07, d0); ms.append(hard(P, T, 'weapon', b, WEED_PALE, .3, trans=.4))
    ms.append(wick(V(0, 2.645, .02), b, 'head', .085, .015))
    rig.tips = {'hook': ('weapon', e + d0 * .3), 'butt': ('weapon', a)}
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- Hester Quill

KEY_OUT, KEY_BACK = 1.62, .52


def hester():
    """The miller. The flour on her has been paste for eleven years. She has a key as tall as a man, and all of it is shut."""
    rf, lf = V(-.36, 1.36, .42), V(.12, 1.44, .46)
    d0 = unit(lf - rf)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.22, -.02)), ('spine', 'hips', (0, 1.40, -.03)), ('chest', 'spine', (0, 1.66, -.03)),
         ('neck', 'chest', (0, 2.05, .01)), ('head', 'neck', (0, 2.14, .04)), ('flame', 'head', (0, 2.70, .02)), ('jaw', 'head', (0, 2.24, .08)),
         ('cap', 'head', (0, 2.43, .02)), ('hair1', 'head', (0, 2.24, -.13)), ('hair2', 'hair1', (0, 1.96, -.235)),
         ('armR', 'chest', (-.33, 1.94, .0)), ('foreR', 'armR', (-.52, 1.56, .02)), ('handR', 'foreR', (-.40, 1.37, .33)), ('weapon', 'handR', rf), ('fingR', 'handR', (-.36, 1.37, .43)),
         ('armL', 'chest', (.33, 1.94, .0)), ('foreL', 'armL', (.50, 1.56, .04)), ('handL', 'foreL', (.19, 1.43, .38)), ('fingL', 'handL', (.15, 1.44, .46)),
         *legs((.15, 1.16, -.02), (.16, .62, .07), (.165, .10, -.01)),
         ('skirtF', 'hips', (0, 1.20, .12)), ('skirtB', 'hips', (0, 1.20, -.16)), ('hem1', 'skirtF', (0, .55, .30)), ('hem2', 'skirtB', (0, .55, -.38)), ('apron', 'hips', (0, 1.20, .26))]
    rig = PoleRig(J, {'R': (rf, d0), 'L': (lf, d0)}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.5, -.6)), handL=Limb('armL', 'foreL', 'handL', (1, -.5, -.6))),
                  [Spring('hair1', (0, -.28, -.10), 40, .8, 6, 45), Spring('hair2', (0, -.34, -.04), 18, .9, 4, 55), Spring('hem1', (0, -.45, .10), 110, .4, 7, 20), Spring('hem2', (0, -.45, -.16), 60, .4, 5, 26), Spring('apron', (0, -.7, .15), 90, .5, 6, 16)],
                  skirt_follow(.85, back=.6, limit=55), {'weapon': d0, 'bite': np.cross(d0, unit(np.cross(d0, UP)))}, {'footL': V(.17, 0, .17), 'footR': V(-.17, 0, .17)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    skirt = Loft([(1.46, 0, -.02, .245, .185), (1.32, 0, -.01, .265, .215), (1.22, 0, .0, .315, .265), (.95, 0, -.01, .385, .355), (.55, 0, -.03, .49, .485), (.22, 0, -.05, .60, .63), (.02, 0, -.07, .70, .75)], 10, .06, .3)

    def sw(P):
        y, z = P[:, 1], P[:, 2]; t = smooth(z, -.18, .20); u = 1 - smooth(y, 1.08, 1.26); v = 1 - smooth(y, 1.32, 1.48); lo = (1 - smooth(y, .30, .70))
        return {'skirtF': t * u * (1 - lo), 'skirtB': (1 - t) * u * (1 - lo), 'hem1': t * u * lo, 'hem2': (1 - t) * u * lo, 'hips': (1 - u) * v, 'spine': (1 - u) * (1 - v)}
    bo = Field(.005, 8, 2)     # shirt, bodice, sleeves rolled above the elbow
    bo.ell((0, 1.72, -.02), (.285, .27, .195), 'chest', None, .06).ell((0, 1.50, -.01), (.235, .20, .175), 'spine', None, .08).ell((0, 1.72, .12), (.24, .135, .13), 'chest', None, .06)
    bo.cone((-.27, 1.93, -.01), (.27, 1.93, -.01), .125, .125, 'chest', .07).cone((0, 1.98, 0), (0, 2.08, .02), .10, .085, 'neck', .05)
    bo.ell((0, 2.06, .10), (.10, .10, .08), 'chest', None, .03, 1, True)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f = jp['arm' + n], jp['fore' + n]; m = a * .22 + f * .78
        bo.ell(a + (s * .015, .0, 0), (.145, .14, .14), 'arm' + n, None, .05).cone(a, m, .135, .125, 'arm' + n, .05).cone(a * .30 + f * .70, a * .12 + f * .88, .128, .130, 'arm' + n, .01)
    feet = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        feet.cone(jp['shin' + n], jp['foot' + n], .075, .06, 'shin' + n).ell(jp['foot' + n] + (0, -.045, .085), (.075, .055, .17), 'foot' + n)
    w = Field(.005, 11, 7)
    hc = V(0, 2.29, .075); hR = rot(6, 0, 3)
    head(w, hc, hR, .165, 'head', .55, k=.03)
    w.cone(hc + (-.055, -.115, .115), hc + (.055, -.115, .115), .030, .030, 'jaw', .02).ell(hc + (0, -.145, .085), (.075, .050, .070), 'jaw', None, .03)
    w.cone((0, 2.02, .02), (0, 2.16, .05), .078, .080, ('neck', 'head'), .05)
    w.ell(hc + (0, .10, -.045), (.155, .125, .155), 'head', None, .04)                            # the skull under the cap
    w.cone((0, 2.46, .02), (0, 2.625, .02), .070, .050, 'head', .04); crater(w, V(0, 2.635, .02), .050)   # her candle comes up through it
    for q, l in ((20, .16), (70, .24), (130, .20), (185, .28), (240, .22), (300, .26), (340, .18)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); c = V(0, 2.63, .02)
        strand(w, [c + d * .04, c + d * .078 - UP * .05, c + d * .100 - UP * l * .62], .026, ['head'], .016)
    for x, z, l in ((-.105, .10, .20), (.110, .09, .26), (-.06, .145, .12)):
        strand(w, [hc + (x, .04, z), hc + (x * 1.06, -.08, z + .010), hc + (x * .9, -.10 - l, z - .015)], .027, ['head', 'head'], .035)
    for s, n in ((1, 'L'), (-1, 'R')):                                                            # forearms that have opened gates
        f, h = jp['fore' + n], jp['hand' + n]; a = jp['arm' + n]; e = unit(h - f)
        w.cone(a * .14 + f * .86, f, .100, .092, 'arm' + n, .03).cone(f, f * .6 + h * .4, .092, .086, 'fore' + n, .04).cone(f * .6 + h * .4, h, .084, .052, 'fore' + n, .03)
    hands = Field(.002, 20, 8)
    fist(hands, rf, d0, jp['handR'], 'handR', 1.72, .042, 0, .013); fist(hands, lf, d0, jp['handL'], 'handL', 1.72, .042, 0, .013)
    hr = Field(.004, 14, 6)
    hr.ell(hc + (0, .055, -.045), (.172, .165, .170), 'head', None, .03).ell(hc + (0, -.02, .17), (.115, .15, .10), 'head', None, .02, 1, True)
    for x, l in ((-.15, .75), (-.10, .95), (-.045, 1.05), (.02, 1.0), (.075, 1.1), (.13, .82), (.16, .62)):
        z = -.13 + abs(x) * .55
        strand(hr, [hc + (x, .06, z + .02), V(x * 1.25, 2.20, z - .06), V(x * 1.5, 1.98, -.225 - .03 * math.cos(x * 12)), V(x * 1.6, 2.24 - l * .7, -.27), V(x * 1.5, 2.24 - l, -.275)], .046, ['head', ('head', 'hair1'), ('hair1', 'hair2'), 'hair2'], .022)
    cap = Field(.004, 9, 3)    # a miller's cap: a band, and a great flat crown gone soft with wet
    c0 = V(0, 2.425, .015); cR = rot(-5, 0, 7)
    cap.rev(c0 + (0, -.02, 0), [(.170, -.035, .022), (.178, .035, .024)], 'cap', cR, .02).ell(c0 + (-.02, .075, -.02), (.335, .062, .325), 'cap', cR, .04).ell(c0 + (-.16, .045, -.06), (.17, .07, .20), 'cap', cR @ rot(0, 0, 14), .05)
    cap.cone(c0 + (0, .02, 0), c0 + (0, .30, 0), .082, .082, 'cap', .02, 0, True)

    flour = lambda P: smooth(noise(P * (1, .45, 1), 5.5, 31) + .35 * smooth(P[:, 1], .75, 1.6), .50, .85)
    base = wax_paint([wet(V(.080, .100, .100), .42), (V(.02, .02, .02), .9, 0, 0, 0)], seed=8, height=2.0)
    ms = [mesh_field(w, 3300, b, wax_paint([None, DARK], (.98, 1.0, .97), seed=5, height=2.0, soot=(V(0, 2.66, .02), .10)), .0155, .035, (0, 1)),
          mesh_field(hands, 1500, b, wax_paint([None], PALE, seed=7, height=1.2), .0125, .02),
          mesh_field(bo, 1500, b, base, .019, .04, (0, 1), .012),
          mesh_field(hr, 1050, b, wax_paint([wet(HAIR_GREY, .3, .25), wet(HAIR_GREY * .3, .5)], seed=6, height=1.8), .0165, .035, (0, 1)),
          mesh_field(cap, 620, b, wax_paint([(PASTE * .92, .62, 0, 0, .35)], seed=9, height=2.0), .016),
          mesh_field(feet, 160, b, wax_paint([wet(TAR * 1.6, .3)], seed=6, height=1.0), .02)]
    sk = skirt.mesh(14, 44, b, sw, WOOL * 1.55, WOOL_DEEP * .5, ragged=.02, rough=.5, seed=6, trans=.1)
    y = sk.P[:, 1] + .10 * (noise(sk.P, 6, 12) - .5); dry = smooth(y, 1.02, 1.12) * (sk.M[:, 3] > 0)   # wet to the waist: a line you can see
    sk.C *= (.62 + .7 * dry)[:, None]; sk.M[:, 0] = .24 + .42 * dry
    ms.append(sk)
    # apron: bib and skirt, and the flour on it long since paste
    P, T = loft_panel(skirt, -50, 50, .30, 1.29, .028, 11, 11, lambda s, t: .05 * t * math.sin(9 * s) + .06 * t * (2 * s - 1) ** 2)
    aw = lambda P: {'apron': 1 - smooth(P[:, 1], .95, 1.20), 'hips': smooth(P[:, 1], .95, 1.20)}
    A = sheet(P, T, aw, b, LINEN, .5, 7, .2, .2); f = flour(A.P)[:, None] * (A.C.max(1, keepdims=True) > .12)
    A.C = A.C * (1 - f) + PASTE * f; k = (1 - smooth(A.P[:, 1], .62, 1.05))[:, None]; A.C *= 1 - .72 * k; A.M[:, 0] = np.where(k[:, 0] > .5, .25, .6); ms.append(A)
    bib = Loft([(1.90, 0, .0, .20, .185), (1.74, 0, .02, .26, .245), (1.60, 0, .01, .25, .215), (1.28, 0, .0, .275, .225)], 1, 0)
    P, T = loft_panel(bib, -48, 48, 1.27, 1.87, .030, 5, 7); A = sheet(P, T, lambda P: {'chest': smooth(P[:, 1], 1.45, 1.65), 'spine': 1 - smooth(P[:, 1], 1.45, 1.65)}, b, LINEN * 1.1, .6, 9, .2, .2, False)
    f = flour(A.P)[:, None]; A.C = A.C * (1 - f) + PASTE * f; ms.append(A)
    P, T = tube([V(math.sin(a) * .285, 1.285 + .010 * math.sin(3 * a), -.005 + math.cos(a) * .240) for a in np.linspace(0, 2 * math.pi, 19)], [.026] * 19, 5, False); ms.append(hard(P, T, 'hips', b, LINEN * .55, .5))
    # what the skirt has dragged up
    for i, (a0, y0, y1, c, wd) in enumerate(((35, .85, .05, WEED_PALE, .07), (72, .60, .04, WEED * 1.7, .06), (118, .95, .06, WEED_PALE, .075), (160, .70, .05, WEED * 1.6, .07), (205, .90, .05, WEED_PALE * .8, .08), (250, .55, .04, WEED * 1.8, .06), (292, .80, .05, WEED_PALE, .07), (330, .50, .04, WEED * 1.5, .055))):
        ys = np.linspace(y0, y1, 8); q = []
        for j, yy in enumerate(ys):
            a = math.radians(a0 + 5 * math.sin(j * .8 + i)); cx, cz, rx, rz = skirt.at(yy); f_ = skirt.fold(a, 1.0) + .05
            q.append(V(cx + math.sin(a) * rx * f_, yy, cz + math.cos(a) * rz * f_))
        P, T = ribbon(q, wd, lambda p: unit(V(p[0], .1, p[2] + .04))); ms.append(hard(P, T, sw, b, c, .28, trans=.4, seed=i))
    fringe = Field(.004, 12, 2)     # wax that ran down to the water and stopped there
    rng = np.random.default_rng(3)
    for a in np.radians(np.arange(0, 360, 20) + rng.uniform(-6, 6, 18)):
        cx, cz, rx, rz = skirt.at(.05); d = V(math.sin(a) * (rx + .01), 0, cz + math.cos(a) * (rz + .01)); y1 = rng.uniform(.10, .30)
        cx, cz, rx, rz = skirt.at(y1); e = V(math.sin(a) * (rx + .005), y1, cz + math.cos(a) * (rz + .005))
        fringe.cone(d + UP * .02, e, .060, .020, 'hem1' if math.cos(a) > 0 else 'hem2', .05)
    ms.append(mesh_field(fringe, 620, b, wax_paint([None], (.42, .50, .47), seed=6, height=.9), .02))
    # the key
    a, e = rf - d0 * KEY_BACK, rf + d0 * KEY_OUT; side = unit(np.cross(d0, UP)); up_ = np.cross(side, d0)
    ms.append(hard(*lathe([(-KEY_BACK, .044), (-.30, .044), (-.28, .058), (-.24, .058), (-.22, .040), (.55, .040), (.57, .056), (.63, .056), (.65, .041), (KEY_OUT - .52, .043), (KEY_OUT - .50, .064), (KEY_OUT - .44, .064), (KEY_OUT - .42, .050), (KEY_OUT, .050), (KEY_OUT + .06, .030), (KEY_OUT + .06, 0)], rf, rf + d0, 9), 'weapon', b, IRON, .42, .85, wear=.16))
    P, T = tube([a - up_ * .36, a - up_ * .30, a, a + up_ * .30, a + up_ * .36], [.058, .046, .050, .046, .058], 7); ms.append(hard(P, T, 'weapon', b, IRON * 1.3, .38, .85, wear=.25))
    def plate(pts, th, col, **kw):
        n = len(pts); q = [p + side * th / 2 for p in pts] + [p - side * th / 2 for p in pts]; T = []
        for i in range(1, n - 1): T += [(0, i, i + 1), (n, n + i + 1, n + i)]
        for i in range(n): j = (i + 1) % n; T += [(i, n + i, j), (j, n + i, n + j)]
        ms.append(hard(np.array(q), np.array(T), 'weapon', b, col, .45, .7, **kw))
    k = e - d0 * .36                                                                              # the bit, as wide as a door hinge
    for o, l, h in ((0, .10, .36), (.125, .07, .27), (.225, .10, .38)):
        p = k + d0 * o; plate([p - up_ * .02, p - up_ * h, p + d0 * l - up_ * h, p + d0 * l - up_ * .02], .060, VERDIGRIS * .85, wear=.14)
    plate([k - up_ * .02, k - up_ * .16, k + d0 * .325 - up_ * .16, k + d0 * .325 - up_ * .02], .050, VERDIGRIS * .8, wear=.10)
    P, T = ribbon([k + d0 * .05 - up_ * .34, k + d0 * .04 - up_ * .50, k + d0 * .07 - up_ * .68], .075, d0); ms.append(hard(P, T, 'weapon', b, WEED_PALE, .3, trans=.4))
    ms.append(wick(V(0, 2.635, .02), b, 'head', .08, .013))
    rig.tips = {'key': ('weapon', e), 'bar': ('weapon', a)}
    return rig, Mesh.join(ms)
