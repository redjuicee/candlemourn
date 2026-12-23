"""The Round's people (docs/PLACES-5.md): five who were always out in it, and were asked in, and had one more to do first.

By the recipe of the abbey's dead. The place is deep blue with one warm yellow in it, so they are dark wool with snow on its shoulders,
and one light part each: the Neighbours a cream shawl; the Lamplighter a thin line with a light at the end of it; the Coalman a pale
sack; a goose its own neck; Perrin Lowe a bag of letters.
"""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Limb, Spring
from enemy_tallowed import DARK, LIMBS, legs, skirt_follow, head, wick, crater
from weir_rig import fist, open_hand, ribbon
from weir_people import strand, loft_panel, sheet
from field_people import cloth, lay, boot
from school_people import button, flat, hanging, wax_runs, field_z
from school_rig import LampRig

NIGHT, NIGHT_DEEP = V(.024, .037, .076), V(.007, .011, .022)
PLUM, PLUM_DEEP = V(.075, .024, .034), V(.024, .009, .013)
WOOL, WOOLDARK = V(.50, .43, .32), V(.20, .165, .12)
HOLLY = V(.026, .060, .038)
RED = V(.290, .022, .016)
SOOT, SOOT_DEEP = V(.020, .018, .018), V(.007, .006, .006)
SACK, HIDE = V(.270, .205, .125), V(.200, .092, .036)
PAPER, INKY = V(.80, .76, .65), V(.03, .035, .07)
ASH, IRON, BRASS = V(.150, .098, .050), V(.036, .038, .042), V(.40, .25, .075)
SNOW, HAIR = V(.66, .73, .84), V(.50, .49, .47)
COLDWAX = (1.0, .985, .94)
SHELF = V(1.3, 0, 0)          # where loose things are modelled, out of everybody's shade: the clips fetch them


class RoundRig(LampRig):
    """'handR!' holds the wrist only while the hand is empty: a fist round a stick goes by the stick."""
    sub, cycles = 2, 2

    def solve(self, ch):
        if 'gripR' in ch and 'handR!' in ch and float(np.atleast_1d(ch.get('free', 0.0))[0]) < .25: ch = {k: v for k, v in ch.items() if k != 'handR!'}
        return super().solve(ch)


def snowed(m, lo, hi=99.0, much=1.0, seed=5, freq=6.0):
    """What has settled on whatever looks up, between two heights."""
    n = noise(m.P, freq, seed); k = smooth(m.N[:, 1] + .5 * (n - .5), .50, .82) * smooth(m.P[:, 1], lo, lo + .08) * (1 - smooth(m.P[:, 1], hi - .05, hi)) * much; k = np.clip(k, 0, 1)[:, None]
    m.C = m.C * (1 - k) + SNOW * (.85 + .3 * n)[:, None] * k; m.M = m.M * (1 - k) + np.array([.92, 0, 0, .25]) * k
    return m


def drift(f, c, s, bone, R=None, mat=0): return f.ell(c, s, bone, R, .02, mat)


def glow(prof, o, d, bone, b, col=V(1.0, .62, .22), n=9, e=.95):
    m = hard(*lathe(prof, o, o + d, n), bone, b, col, .2, trans=1.0, split=80, var=.05); m.M[:, 2] = e
    return m


# ---------------------------------------------------------------- a Neighbour

def neighbour():
    """They saw each other home. Somebody had to be last, and it was agreed that nobody would be."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .74, -.03)), ('spine', 'hips', (0, .87, -.035)), ('chest', 'spine', (0, 1.01, -.02)),
         ('neck', 'chest', (0, 1.165, .01)), ('head', 'neck', (0, 1.21, .03)), ('flame', 'head', (0, 1.560, .005)),
         ('armR', 'chest', (-.170, 1.105, -.01)), ('foreR', 'armR', (-.410, .920, -.04)), ('handR', 'foreR', (-.225, .930, .225)),
         ('armL', 'chest', (.170, 1.105, -.01)), ('foreL', 'armL', (.410, .920, -.04)), ('handL', 'foreL', (.225, .930, .225)),
         *legs((.085, .72, -.02), (.095, .39, .04), (.105, .075, -.015)),
         ('skirtF', 'hips', (0, .72, .06)), ('skirtB', 'hips', (0, .72, -.13)), ('tails', 'head', (0, 1.20, -.08)), ('fringe', 'chest', (0, 1.00, -.16))]
    rig = RoundRig(J, {}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.5, -.5)), handL=Limb('armL', 'foreL', 'handL', (1, -.5, -.5))),
                  [Spring('tails', (0, -.10, -.10), 60, .6, 6, 40), Spring('fringe', (0, -.24, -.06), 90, .5, 6, 26)], skirt_follow(.75, back=.6, limit=60), {}, {'footL': V(.110, 0, .08), 'footR': V(-.110, 0, .08)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.16, 0, .0, .115, .105), (1.09, 0, -.015, .185, .140), (.95, 0, -.02, .195, .165), (.80, 0, -.03, .200, .175), (.62, 0, -.03, .235, .215), (.34, 0, -.03, .270, .255), (.045, 0, -.03, .305, .295)], 9, .07, .4)
    bo = Field(.006, 9, 3)
    bo.cone((-.150, 1.095, -.015), (.150, 1.095, -.015), .088, .088, 'chest', .06)
    for s, n in ((1, 'L'), (-1, 'R')): a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; bo.cone(a, f, .080, .074, 'arm' + n, .05).cone(f, f * .2 + h * .8, .074, .066, 'fore' + n, .03)
    mt = Field(.003, 18, 6)       # mittens: one from each of two pairs
    for s, n in ((1, 'L'), (-1, 'R')):
        f, h = jp['fore' + n], jp['hand' + n]; d = unit(h - f); e = h + d * .055
        mt.cone(h - d * .05, h + d * .01, .048, .044, 'hand' + n, .02, 1 if s < 0 else 0).ell(e + d * .01, (.042, .050, .078), 'hand' + n, np.stack([np.cross(UP, d), UP, d], 1), .02, 1 if s < 0 else 0).cone(h + UP * .03 + d * .01, h + UP * .062 + d * .055, .021, .018, 'hand' + n, .012, 1 if s < 0 else 0)
    hc, hR = V(0, 1.315, .070), rot(6, 0, 2); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .118)
    w = Field(.004, 12, 4); head(w, hc, hR, .118, 'head', .35, k=.024)
    w.cone((0, 1.14, .01), (0, 1.24, .04), .058, .056, ('chest', 'head'), .04); w.cone(at(0, .10, .88), at(.02, -.32, 1.14), .017, .026, 'head', .014)
    for s in (-1, 1): w.ell(at(s * .46, -.34, .66), (.030, .026, .022), 'head', hR, .02)      # cheeks
    top = V(0, 1.500, .005); crater(w, top, .034); w.cone((0, 1.40, .02), top - UP * .01, .058, .040, 'head', .03); wax_runs(w, top, .034, ((25, .02), (95, .06), (160, .08), (225, .05), (300, .07)), thick=.019)
    k = Field(.004, 10, 2)        # a headscarf, knotted under the chin so that it stays
    k.ell(hc + (0, .022, -.022), (.122, .124, .128), 'head', hR, .02).ell(hc + (0, -.030, .085), (.084, .104, .080), 'head', hR, .015, 1, True)
    k.cone(at(-.72, -.62, .30), at(0, -1.12, .58), .030, .026, 'head', .02).cone(at(.72, -.62, .30), at(0, -1.12, .58), .030, .026, 'head', .02).ell(at(0, -1.12, .62), (.034, .028, .028), 'head', None, .012)
    k.cone(hc + (0, -.03, -.10), hc + (.01, -.14, -.165), .060, .016, 'tails', .03)
    ft = Field()
    for s, n in ((1, 'L'), (-1, 'R')): ft.ell(jp['foot' + n] + (s * .01, -.022, .075), (.054, .046, .118), 'foot' + n, None, .03).cone(jp['shin' + n] * .55 + jp['foot' + n] * .45, jp['foot' + n], .046, .050, 'shin' + n, .03)
    ms = [mesh_field(w, 640, b, wax_paint([None, DARK], COLDWAX, height=1.2, soot=(top + UP * .02, .07), seed=2), .0125, .022, (0, 1)),
          snowed(mesh_field(k, 260, b, wax_paint([cloth(PLUM * 1.7, .85), DARK], height=1.1, seed=4), .0125, .02, (0, 1)), 1.33, much=.7),
          mesh_field(mt, 250, b, wax_paint([cloth(WOOL * .9, .95), cloth(RED, .95)], height=.6, seed=8), .0125, .02, (0, 1)),
          mesh_field(bo, 360, b, wax_paint([cloth(NIGHT * 1.9)], height=1.0, seed=3), .017, .035), mesh_field(ft, 80, b, wax_paint([cloth(SOOT * 1.5, .5)], height=.4, seed=5), .017, .02),
          coat.mesh(9, 24, b, hanging(top=(.60, .78), cz=-.03, chest=(.82, 1.0)), NIGHT * 1.9, NIGHT_DEEP, ragged=.014, rough=.88, seed=6, fade_in=.3, trans=.08, lip=False)]
    # the shawl: a point down the back, crossed in front, and long enough for two
    solid = Both(coat, bo); sh = Loft([(1.215, 0, .005, .108, .100), (1.200, 0, -.008, .225, .140), (1.145, 0, -.012, .315, .185), (1.04, 0, -.018, .370, .205), (.94, 0, -.02, .385, .220), (.70, 0, -.03, .300, .225)], 7, .020, 1.0)

    def drop(s, t): q = math.radians(16 + 328 * s); return t * (-.17 * max(0, -math.cos(q)) ** 2 + .055 * math.sin(q) ** 2 + .012 * math.sin(31 * s))

    def sw(P):
        k = smooth(-P[:, 2], .08, .16) * (1 - smooth(P[:, 1], .93, 1.05)); l, r = smooth(P[:, 0], .19, .33) * .75, smooth(-P[:, 0], .19, .33) * .75; o = 1 - l - r; return {'fringe': k * o, 'chest': (1 - k) * o, 'armL': l, 'armR': r}
    P, T = loft_panel(sh, 16, 344, .925, 1.215, .012, 7, 26, drop); m = sheet(P, T, sw, b, WOOL * 1.15, .95, 7, .25, .12)
    row = np.tile(np.repeat(np.arange(7), 26), 2); m.C[row == 5] *= .72; m.C[row == 6] = RED * 1.1; ms.append(snowed(m, 1.04, much=.95))
    for s in (-1, 1): P, T = ribbon(lay(solid, [V(s * .135, 1.175, .05), V(s * .110, 1.09, .15), V(-s * .02, .97, .18), V(-s * .13, .87, .15)], .022 + .006 * s), .115, lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0], .9); ms.append(hard(P, T, lambda P: {'chest': smooth(P[:, 1], .84, .98), 'spine': 1 - smooth(P[:, 1], .84, .98)}, b, WOOL * (1.0 + .08 * s), .95, var=.3))
    for y in (.70, .56, .42): cx, cz, rx, rz = coat.at(y); ms.append(button(V(0, y, cz + rz * 1.02), (0, .1, 1), 'skirtF', b, .015, V(.10, .09, .08)))
    ms.append(wick(top + UP * .008, b, 'head', .055, .009))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- the Lamplighter

UPPOLE, DOWNPOLE = 1.42, 1.18       # of the pole above and below his right fist


def lamplighter():
    """Out by six, lit by dusk, and never thanked. He could have told you to the step how far it was."""
    rf, d0 = V(-.390, 1.215, .235), V(0, 1, 0)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.09, -.02)), ('spine', 'hips', (0, 1.25, -.03)), ('chest', 'spine', (0, 1.48, -.03)),
         ('neck', 'chest', (0, 1.725, .015)), ('head', 'neck', (0, 1.80, .035)), ('flame', 'head', (0, 2.300, .0)), ('hat', 'head', (0, 2.00, .02)),
         ('armR', 'chest', (-.180, 1.645, -.02)), ('foreR', 'armR', (-.375, 1.345, -.04)), ('handR', 'foreR', (-.355, 1.205, .165)), ('weapon', 'handR', rf), ('tip', 'weapon', rf + d0 * UPPOLE + V(0, 0, .10)),
         ('armL', 'chest', (.180, 1.645, -.02)), ('foreL', 'armL', (.275, 1.305, -.05)), ('handL', 'foreL', (.255, 1.050, .080)),
         *legs((.080, 1.03, -.02), (.090, .56, .03), (.100, .095, -.02)),
         ('skirtF', 'hips', (0, 1.06, .06)), ('skirtB', 'hips', (0, 1.06, -.13)), ('hem2', 'skirtB', (0, .60, -.20)), ('scarf', 'chest', (.060, 1.64, -.115))]
    rig = RoundRig(J, {'R': (rf, d0), 'L': (V(.255, .985, .115), V(0, .2, 1))}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.7)), handL=Limb('armL', 'foreL', 'handL', (1, -.3, -.7))),
                  [Spring('scarf', (.02, -.42, -.10), 45, .6, 4, 65), Spring('hem2', (0, -.35, -.08), 60, .5, 5, 26)], skirt_follow(.8, back=.6, limit=50), {'weapon': d0, 'bite': V(0, 0, 1)}, {'footL': V(.105, 0, .105), 'footR': V(-.105, 0, .105)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.72, 0, .0, .092, .085), (1.66, 0, -.02, .180, .118), (1.48, 0, -.02, .178, .142), (1.25, 0, -.03, .140, .125), (1.10, 0, -.025, .155, .142), (.80, 0, -.03, .200, .200), (.30, 0, -.06, .262, .290)], 7, .07, .7)

    def cw(P):
        base = hanging(top=(.96, 1.14), cz=-.03, chest=(1.24, 1.46))(P); lo = 1 - smooth(P[:, 1], .42, .74); q = base['skirtB']; base['hem2'] = q * lo; base['skirtB'] = q * (1 - lo); return base
    bo = Field(.005, 8, 2); bo.cone((-.150, 1.625, -.025), (.150, 1.625, -.025), .078, .078, 'chest', .05).ell((0, 1.50, -.045), (.155, .150, .115), 'chest', None, .06)
    for s, n in ((1, 'L'), (-1, 'R')): a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .22 + h * .78; bo.cone(a, f, .072, .058, 'arm' + n, .05).cone(f, m, .058, .052, 'fore' + n, .03).cone(m * .9 + f * .1, m, .064, .064, 'fore' + n, .008)
    tr = Field(.004, 8, 4)
    for n in 'LR': tr.cone(jp['leg' + n] - UP * .1, jp['shin' + n], .076, .060, 'leg' + n, .04).cone(jp['shin' + n], jp['foot' + n], .060, .056, 'shin' + n, .04)
    bt = Field(.003, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, .80, s)
    hc, hR = V(0, 1.895, .062), rot(8, 0, -3); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .130)
    w = Field(.004, 12, 7); head(w, hc, hR, .130, 'head', .55, k=.022)
    w.cone((0, 1.68, .005), (0, 1.82, .040), .052, .050, ('neck', 'head'), .03).cone(at(0, .12, .86), at(.02, -.42, 1.24), .017, .024, 'head', .014).ell(at(0, -.92, .46), (.044, .060, .046), 'head', hR, .03)
    for s in (-1, 1): w.ell(at(s * .80, -.12, .0), (.016, .044, .032), 'head', hR, .012); w.cone(at(s * .50, -.18, .60), at(s * .38, -.70, .50), .020, .014, 'head', .03)
    top = V(0, 2.235, .0); crater(w, top, .036); wax_runs(w, top + UP * .004, .040, ((30, .05), (80, .16), (140, .10), (200, .19), (265, .08), (320, .14)), thick=.022)
    hd = Field(.002, 20, 8); fist(hd, rf, d0, jp['handR'], 'handR', 1.18, .024, 0, .009); open_hand(hd, jp['handL'], V(0, -1, .25), V(-1, 0, 0), 'handL', 'handL', 1.12, -1, .22, 1.15, .08, 0, .009)
    for n in 'LR': f, h = jp['fore' + n], jp['hand' + n]; hd.cone(f * .28 + h * .72, h, .040, .032, 'fore' + n, .02)
    c0, cR = V(0, 2.000, .025), rot(4, 0, -7); ht = Field(.003, 9, 8)       # a hat that has been rained on since he was thirty
    ht.rev(c0, [(.120, .012, .013), (.185, -.004, .011), (.225, -.022, .010)], 'hat', cR, .012).rev(c0 + cR @ V(0, .10, 0), [(.122, -.09, .012), (.118, .02, .012), (.106, .085, .012)], 'hat', cR, .012).ell(c0 + cR @ V(0, .182, 0), (.110, .022, .110), 'hat', cR, .015)
    ms = [mesh_field(w, 1150, b, wax_paint([None, DARK], COLDWAX, height=2.1, soot=(top + UP * .02, .08), seed=2), .0125, .025, (0, 1)), mesh_field(hd, 820, b, wax_paint([None], COLDWAX, height=1.3, seed=7), .0110, .02),
          snowed(mesh_field(bo, 620, b, wax_paint([cloth(HOLLY * 1.15)], height=1.6, seed=3), .016, .035), 1.58), mesh_field(tr, 260, b, wax_paint([cloth(SOOT * 2.0)], height=1.0, seed=4), .018, .03), mesh_field(bt, 300, b, wax_paint([cloth(SOOT * 1.6, .35)], height=.5, seed=5), .016, .03),
          snowed(mesh_field(ht, 460, b, wax_paint([cloth(SOOT * 1.9, .55)], height=1.9, seed=8), .0125, .02), 1.9, much=.95), coat.mesh(13, 26, b, cw, HOLLY * 1.15, HOLLY * .3, ragged=.05, rough=.85, seed=6, fade_in=.35, trans=.08, tears=((180, 10, .40), (4, 8, .30)))]
    for y in np.linspace(1.62, 1.14, 5): z = field_z(Both(coat, bo), .0, y, .5); ms.append(button(V(0, y, z), (0, .05, 1), 'chest' if y > 1.38 else 'hips', b, .013))
    # a muffler somebody knitted for a longer man, if there was one
    ms.append(hard(*tube([V(math.sin(a) * .098, 1.710 + .024 * math.cos(a), .012 + math.cos(a) * .092) for a in np.linspace(0, 2 * math.pi, 13)], [.044] * 13, 6, False), 'neck', b, WOOL * 1.05, .95))
    o = jp['scarf']
    for dx, l, k_ in ((0, .72, 0), (-.075, .46, 1)):
        n = 7; pts = [o + V(dx + .02 * i / n, .045 - l * i / (n - 1), .0 - .078 * i / (n - 1) - .012 * math.sin(i / (n - 1) * 3)) for i in range(n)]; P, T = ribbon(pts, .098, V(0, .1, -1), 1); c = np.array([WOOL * 1.05 if (i // 2) % 7 not in (4, 5) else RED * 1.1 for i in range(len(P))]); ms.append(hard(P, T, 'scarf', b, c, .95, var=.2))
    # a satchel for wicks, a flask of oil
    ms.append(hard(*boxmesh((.185, 1.06, -.05), (.040, .085, .100), rot(0, 8, 4)), 'hips', b, HIDE * .9, .6, wear=.06)); ms.append(hard(*boxmesh((.205, 1.115, -.05), (.036, .036, .106), rot(0, 8, 12)), 'hips', b, HIDE * .65, .6, wear=.06))
    solid = Both(coat, bo)
    for pts in ([V(-.10, 1.70, .05), V(-.05, 1.55, .15), V(.06, 1.32, .13), V(.15, 1.14, .06)], [V(-.10, 1.70, -.05), V(-.05, 1.55, -.18), V(.06, 1.32, -.17), V(.15, 1.14, -.13)]): P, T = ribbon(lay(solid, pts, .012), .036, lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0], 1); ms.append(hard(P, T, lambda P: {'chest': smooth(P[:, 1], 1.2, 1.4), 'hips': 1 - smooth(P[:, 1], 1.2, 1.4)}, b, HIDE * .6, .6))
    ms += lightpole(b, rf, d0)
    ms.append(wick(top + UP * .012, b, 'head', .060, .010))
    rig.tips = {'tip': ('weapon', rf + d0 * UPPOLE + V(0, 0, .10))}; rig.loose = ('weapon', 'hat', 'tip')
    return rig, Mesh.join(ms)


def lightpole(b, r, d):
    """A pole, a crook for the tap of the lamp, and beside it a small flame in a slotted brass cup."""
    e = r + d * UPPOLE; f = V(0, 0, 1); ms = [hard(*tube([r - d * DOWNPOLE, r - d * .5, r - d * .1, r + d * .3, r + d * (UPPOLE - .20)], [.017, .021, .021, .020, .015], 6), 'weapon', b, ASH * 1.1, .5, wear=.07)]
    ms.append(hard(*lathe([(-DOWNPOLE - .02, 0), (-DOWNPOLE - .02, .022), (-DOWNPOLE + .06, .022)], r, r + d, 6), 'weapon', b, IRON, .5, .6)); ms.append(hard(*lathe([(-.26, .016), (-.25, .024), (-.16, .024), (-.14, .014), (-.02, .012)], e, e + d, 6), 'weapon', b, BRASS, .3, .8, wear=.12))
    ms.append(hard(*tube([e - d * .10, e + d * .03 - f * .02, e + d * .10 - f * .07, e + d * .07 - f * .14, e - d * .01 - f * .14], [.011, .011, .010, .009, .006], 5), 'weapon', b, IRON * 1.6, .4, .7, wear=.15))
    ms.append(hard(*tube([e - d * .12, e - d * .10 + f * .06, e - d * .045 + f * .10], [.011, .011, .011], 5), 'weapon', b, BRASS, .3, .8)); ms.append(hard(*lathe([(-.06, 0), (-.055, .026), (-.02, .040), (-.012, .040), (-.012, .0)], e + f * .10, e + f * .10 + d, 8), 'weapon', b, BRASS * 1.1, .3, .8, wear=.15))
    ms.append(glow([(-.012, .018), (.020, .036), (.060, .027), (.105, .012), (.150, 0)], e + f * .10, d, 'weapon', b)); return ms


# ---------------------------------------------------------------- the Coalman

NECK = V(-.30, 1.48, .30)        # of the sack, as it is modelled: hanging from his fist, out in front of him


def coalman():
    """He was always asked in and never sat down: it was the cushions he was thinking of."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.00, -.03)), ('spine', 'hips', (0, 1.16, -.04)), ('chest', 'spine', (0, 1.40, -.03)),
         ('neck', 'chest', (0, 1.68, .05)), ('head', 'neck', (0, 1.74, .085)), ('flame', 'head', (0, 2.235, .060)), ('flap', 'head', (0, 1.88, -.06)),
         ('armR', 'chest', (-.300, 1.60, -.01)), ('foreR', 'armR', (-.460, 1.27, -.05)), ('handR', 'foreR', (-.320, 1.20, .235)),
         ('armL', 'chest', (.300, 1.60, -.01)), ('foreL', 'armL', (.460, 1.27, -.05)), ('handL', 'foreL', (.320, 1.20, .235)),
         ('sack', 'chest', NECK + SHELF), ('load', 'sack', NECK + SHELF - UP * .34),
         *legs((.135, .95, -.03), (.150, .52, .03), (.165, .105, -.03)),
         ('skirtF', 'hips', (0, .98, .12)), ('skirtB', 'hips', (0, .98, -.18))]
    rig = RoundRig(J, {}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.5, -.4)), handL=Limb('armL', 'foreL', 'handL', (1, -.5, -.4))),
                  [Spring('flap', (0, -.22, -.10), 50, .6, 5, 45)], skirt_follow(.8, back=.55, limit=50), {}, {'footL': V(.175, 0, .125), 'footR': V(-.175, 0, .125)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.70, 0, .03, .13, .12), (1.62, 0, .0, .290, .190), (1.42, 0, .0, .300, .245), (1.18, 0, .0, .268, .245), (1.00, 0, -.02, .272, .250), (.80, 0, -.02, .305, .285), (.52, 0, -.03, .345, .325)], 8, .06, .2)
    bo = Field(.009, 8, 2); bo.cone((-.235, 1.585, -.02), (.235, 1.585, -.02), .135, .135, 'chest', .08).ell((0, 1.46, -.06), (.27, .23, .20), 'chest', None, .08).ell((0, 1.17, .05), (.245, .20, .215), 'spine', None, .08)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .30 + h * .70; bo.cone(a, f, .125, .098, 'arm' + n, .06).cone(f, m, .098, .086, 'fore' + n, .03).cone(m * .88 + f * .12, m, .100, .098, 'fore' + n, .010)
    tr = Field(.006, 8, 4)
    for n in 'LR': tr.cone(jp['leg' + n], jp['shin' + n], .125, .100, 'leg' + n, .05).cone(jp['shin' + n], jp['foot' + n], .100, .090, 'shin' + n, .05).cone(jp['shin' + n] - UP * .06, jp['shin' + n] - UP * .10, .108, .108, 'shin' + n, .01, 1)
    bt = Field(.004, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, 1.10, s)
    hc, hR = V(0, 1.830, .125), rot(6, 0, 3); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .150)
    w = Field(.005, 12, 7); head(w, hc, hR, .150, 'head', .35, k=.03)
    w.cone((0, 1.62, .03), (0, 1.77, .08), .100, .092, ('neck', 'head'), .04).cone(at(0, .10, .86), at(.0, -.28, 1.12), .026, .040, 'head', .016).ell(at(0, -.80, .42), (.085, .070, .075), 'head', hR, .04)
    for s in (-1, 1): w.ell(at(s * .80, -.12, .02), (.020, .046, .034), 'head', hR, .012)
    top = V(0, 2.165, .060); crater(w, top, .046); wax_runs(w, top + UP * .004, .050, ((20, .03), (70, .09), (125, .06), (185, .12), (240, .05), (310, .10)), thick=.028)
    hd = Field(.003, 18, 8)         # fingerless gloves and what comes out of them
    for s, n in ((1, 'L'), (-1, 'R')): f, h = jp['fore' + n], jp['hand' + n]; d = unit(h - f); open_hand(hd, h, d, V(-s, -.1, -.1), 'hand' + n, 'hand' + n, 1.55, s, .42, .95, .06, 0, .012); hd.cone(h - d * .10, h + d * .10, .058, .062, 'hand' + n, .02, 1)
    br = Field(.006, 16, 6)         # a beard that was once another colour, and snow in it now
    br.ell(at(0, -.85, .62), (.100, .085, .062), 'head', hR, .03).ell(at(0, -1.25, .62), (.070, .080, .050), 'head', hR, .03)
    for s in (-1, 1): br.cone(at(s * .72, .02, .24), at(s * .52, -.78, .56), .034, .050, 'head', .03).cone(at(s * .04, -.46, 1.02), at(s * .44, -.62, .82), .026, .018, 'head', .015).cone(at(s * .12, .26, .94), at(s * .52, .22, .84), .020, .022, 'head', .012)
    ht = Field(.004, 9, 8); c0, cR = V(0, 1.955, .085), rot(-3, 0, 5)      # a coalman's hat: leather, no brim, and a flap down his back
    ht.ell(c0 + cR @ V(0, .030, -.010), (.158, .115, .165), 'head', cR, .02).rev(c0, [(.150, -.010, .018), (.160, .018, .018)], 'head', cR, .015)
    ht.cone(c0 + (-.10, -.02, -.13), c0 + (-.13, -.21, -.20), .038, .034, 'flap', .05).cone(c0 + (.10, -.02, -.13), c0 + (.13, -.21, -.20), .038, .034, 'flap', .05).cone(c0 + (0, -.01, -.15), c0 + (0, -.24, -.225), .040, .036, 'flap', .08).cone(c0 + (-.13, -.21, -.20), c0 + (.13, -.21, -.20), .036, .036, 'flap', .05)
    flap = hanging(top=(.90, 1.06), cz=-.02, chest=(1.18, 1.38))
    ms = [mesh_field(w, 1500, b, wax_paint([None, DARK], COLDWAX, height=2.0, soot=(top + UP * .02, .09), seed=2), .0135, .025, (0, 1)), mesh_field(hd, 1300, b, wax_paint([None, cloth(SOOT * 2.2, .9)], COLDWAX, height=1.2, seed=7), .0130, .02, (0, 1)),
          snowed(mesh_field(br, 620, b, wax_paint([cloth(HAIR * .75, .9, .4)], height=1.8, seed=6), .0135, .02), 1.6, much=.4), snowed(mesh_field(bo, 1150, b, wax_paint([cloth(SOOT * 2.4)], height=1.6, seed=3), .019, .045), 1.55, much=.9),
          mesh_field(tr, 420, b, wax_paint([cloth(V(.055, .042, .034)), cloth(ASH, .8)], height=1.0, seed=4), .020, .03, (0, 1)), mesh_field(bt, 420, b, wax_paint([cloth(SOOT * 1.6, .4)], height=.5, seed=5), .018, .03),
          snowed(mesh_field(ht, 760, b, wax_paint([cloth(HIDE * .33, .45)], height=1.9, seed=8), .0145, .025), 1.86, much=.95), coat.mesh(9, 28, b, flap, SOOT * 2.4, SOOT_DEEP, ragged=.05, rough=.85, seed=6, fade_in=.3, trans=.05, tears=((4, 9, .30),))]
    # a leather over his back, studded, where it rests
    P, T = loft_panel(coat, 125, 235, 1.12, 1.66, .050, 7, 9); ms.append(sheet(P, T, lambda P: {'chest': smooth(P[:, 1], 1.2, 1.4), 'spine': 1 - smooth(P[:, 1], 1.2, 1.4)}, b, HIDE * .55, .45, 8, .3, .02))
    ms.append(hard(*tube([V(math.sin(a) * .272, 1.075, .0 + math.cos(a) * .262) for a in np.linspace(0, 2 * math.pi, 17)], [.026] * 17, 5, False), 'hips', b, HIDE * .6, .55)); ms.append(hard(*boxmesh((0, 1.075, .270), (.040, .034, .012)), 'hips', b, BRASS, .35, .8, wear=.15))
    ms.append(hard(*tube([V(math.sin(a) * .128, 1.675 + .02 * math.cos(a), .055 + math.cos(a) * .120) for a in np.linspace(0, 2 * math.pi, 11)], [.042] * 11, 5, False), 'neck', b, RED * .85, .95))
    for x in (-.10, .10):
        for y in np.linspace(1.52, 1.18, 4): z = field_z(Both(coat, bo), x, y, .7); ms.append(button(V(x, y, z), (x, .05, 1), 'chest' if y > 1.32 else 'spine', b, .018, V(.14, .12, .10)))
    ms += coalsack(b, NECK + SHELF); ms.append(wick(top + UP * .012, b, 'head', .070, .012)); rig.loose = ('sack', 'load')
    return rig, Mesh.join(ms)


def coalsack(b, o):
    """Pale with other people's cellars. The half of it below the string is `load`: drawn up, it is empty."""
    f = Field(.012, 7, 4); f.ell(o - UP * .40, (.225, .255, .190), 'sack', None, .06).ell(o - UP * .50 + (.03, 0, .02), (.235, .190, .200), 'sack', None, .08).cone(o - UP * .02, o - UP * .20, .050, .120, 'sack', .05).cone(o + UP * .005, o + UP * .060 + (.01, 0, .02), .044, .074, 'sack', .012)
    for x, z in ((-.17, .10), (.18, -.08), (.02, .16), (-.06, -.15)): f.ell(o + V(x * .85, -.58 + abs(x) * .3, z * .85), (.075, .070, .070), 'sack', None, .04)
    m = mesh_field(f, 900, b, wax_paint([cloth(SACK * 1.35, .95, .1)], height=.1, seed=5), .0165, .03); y = o[1] - m.P[:, 1]; u = smooth(y, .12, .40); m.W[:] = 0; m.W[:, b.index('sack')] = 1 - u; m.W[:, b.index('load')] = u
    k = smooth(noise(m.P, 8, 21), .40, .75) * smooth(y, .05, .5); m.C *= (1 - .70 * k)[:, None]
    ms = [m, hard(*tube([o + V(math.sin(a) * .056, -.005 + .006 * math.sin(2 * a), math.cos(a) * .056) for a in np.linspace(0, 2 * math.pi, 9)], [.013] * 9, 4, False), 'sack', b, HIDE * .8, .8)]
    P, T = ribbon([o + V(-.12, -.33, .205), o + V(0, -.35, .222), o + V(.12, -.34, .205)], .13, V(0, .1, 1), 1); ms.append(hard(P, T, 'load', b, SACK * .62, .95)); return ms


# ---------------------------------------------------------------- a goose

def goose():
    """Nobody ever told the geese."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .36, -.06)), ('spine', 'hips', (0, .375, .01)), ('chest', 'spine', (0, .39, .08)), ('neck', 'chest', (0, .46, .185)), ('neck2', 'neck', (0, .60, .225)), ('neck3', 'neck2', (0, .73, .225)), ('head', 'neck3', (0, .845, .235)), ('jaw', 'head', (0, .862, .290)), ('flame', 'head', (0, 1.015, .225)),
         ('wingL', 'chest', (.105, .475, .080)), ('tipL', 'wingL', (.385, .475, .090)), ('wingR', 'chest', (-.105, .475, .080)), ('tipR', 'wingR', (-.385, .475, .090)),
         *legs((.070, .285, -.02), (.080, .165, -.06), (.080, .035, -.015)), ('tail1', 'hips', (0, .40, -.255)), ('feather', 'root', (0, .30, -1.0))]
    rig = RoundRig(J, {}, {'footL': Limb('legL', 'shinL', 'footL', (.05, 0, -1)), 'footR': Limb('legR', 'shinR', 'footR', (-.05, 0, -1))}, [], None, {}, {'footL': V(.080, 0, .045), 'footR': V(-.080, 0, .045)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    f = Field(.004, 11, 3)          # 0 white, 1 grey, 2 orange, 3 black
    f.ell((0, .375, -.05), (.145, .130, .235), 'hips', rot(-6), .05).ell((0, .380, .09), (.128, .130, .130), 'chest', None, .06).ell((0, .425, -.07), (.120, .092, .205), 'hips', rot(-4), .03, 1).cone((0, .40, -.24), (0, .425, -.345), .078, .034, 'tail1', .05, 0).ell((0, .270, -.10), (.105, .075, .150), 'hips', None, .05)
    f.cone((0, .43, .150), jp['neck2'], .082, .049, 'neck', .05).cone(jp['neck2'], jp['neck3'], .049, .040, 'neck2', .03).cone(jp['neck3'], (0, .855, .240), .040, .040, 'neck3', .03)
    hc = V(0, .880, .255); f.ell(hc, (.044, .044, .060), 'head', rot(12), .02).cone(hc + (0, .000, .045), hc + (0, -.022, .125), .028, .014, 'head', .008, 2).cone(hc + (0, -.024, .045), hc + (0, -.036, .108), .017, .009, 'jaw', .004, 2).ell(hc + (0, .022, .058), (.018, .018, .018), 'head', None, .008, 2)
    for s, n in ((1, 'L'), (-1, 'R')):
        f.ell(hc + (s * .037, .014, .022), (.010, .010, .010), 'head', None, .002, 3); h, k, a = jp['leg' + n], jp['shin' + n], jp['foot' + n]
        f.cone(h, k, .058, .026, 'leg' + n, .04).cone(k, a, .0165, .0145, 'shin' + n, .01, 2)
    top = V(0, .955, .225); w = Field(.003, 14, 5); w.cone((0, .905, .232), top, .032, .026, 'head', .02); crater(w, top, .022, k=.012)
    for q, l in ((30, .02), (110, .045), (190, .09), (265, .06), (330, .03)): a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * .020 - UP * .01, top + d * .040 - UP * .045, top + d * .046 - UP * (.055 + l)], .012, [('head') if l < .08 else 'neck3'], .010)
    white, grey = (V(.62, .62, .60), .82, 0, 0, .25), (V(.105, .108, .122), .85, 0, 0, .1); beak = (V(.62, .20, .035), .45, 0, 0, .2)
    ms = [mesh_field(f, 1220, b, wax_paint([white, grey, beak, (V(.01, .01, .01), .2, 0, 0, 0)], height=.45, seed=6), .0105, .022, (0, 1, 2, 3), .010), mesh_field(w, 260, b, wax_paint([None], COLDWAX, height=.7, soot=(top, .035), seed=3), .0085, .02)]
    for s, n in ((1, 'L'), (-1, 'R')):
        a = jp['foot' + n] + V(0, -.026, .0); P = [a + V(0, .020, -.012), a + V(-.050, 0, .080), a + V(0, .003, .100), a + V(.050, 0, .080), a + V(0, -.006, -.020)]; ms.append(hard(np.array(P), np.array([(0, 1, 2), (0, 2, 3), (4, 2, 1), (4, 3, 2), (0, 4, 1), (0, 3, 4)]), 'foot' + n, b, beak[0], .5, split=20))
        ms += wing(b, jp, s, n)
    P, T = ribbon([V(0, 0, -.10), V(.004, .012, -.03), V(0, .012, .05), V(.006, 0, .11)], .045, V(0, 1, 0), .25); ms.append(hard(P * V(1, 1, 1) + jp['feather'], T, 'feather', b, V(.72, .72, .70), .8, trans=.3))
    for i in range(5): a = math.radians((i - 2) * 16); ms.append(hard(*boxmesh(V(math.sin(a) * .06, .425, -.345 - math.cos(a) * .045), (.022, .006, .070), rot(8, 180 + math.degrees(a), 0)), 'tail1', b, V(.60, .60, .58) if i % 2 else V(.30, .31, .33), .8))
    ms.append(wick(top + UP * .006, b, 'head', .040, .007)); rig.loose = ('wingL', 'wingR', 'tipL', 'tipR', 'feather')
    return rig, Mesh.join(ms)


def wing(b, jp, s, n):
    """Out to its side as it is modelled; the clips fold it. Coverts, then a fan of flight feathers with pale edges."""
    o, t = jp['wing' + n], jp['tip' + n]; f = Field(.003, 12, 7); f.cone(o - V(s * .03, .02, 0), t, .045, .030, ('wing' + n, 'tip' + n), .02).cone(t, t + V(s * .200, 0, -.035), .030, .014, 'tip' + n, .02)
    for x, l in ((.05, .10), (.14, .11), (.23, .10)): f.ell(o + V(s * x, -.004, -l * .75), (.062, .016, .095), 'wing' + n, None, .03)
    f.ell(t + V(s * .07, -.004, -.07), (.095, .013, .080), 'tip' + n, None, .03)
    ms = [mesh_field(f, 210, b, wax_paint([(V(.120, .124, .140), .85, 0, 0, .15)], height=.3, seed=4), .0100, .025)]
    for i in range(12):
        inner = i < 6; x = .02 + i * .050 if inner else .30 + (i - 6) * .030; a = math.radians(4 + i * 3 if inner else 26 + (i - 6) * 10); l = .235 if inner else .255 + .012 * (i - 6); c = o + V(s * x, -.006 - .0022 * i, -.03); d = V(s * math.sin(a), 0, -math.cos(a)); q = unit(np.cross(UP, d)) * .032
        P = [c - q * .6, c + q * .6, c + d * l * .8 - q, c + d * l * .8 + q, c + d * l]; T = [(0, 1, 2), (1, 3, 2), (2, 3, 4)]; P = np.array(P + [p - UP * .003 for p in P]); T = np.array(T + [(a_ + 5, c_ + 5, b_ + 5) for a_, b_, c_ in T]); C = np.array([V(.055, .058, .070)] * 2 + [V(.10, .105, .12)] * 2 + [V(.50, .50, .50)] + [V(.075, .078, .092)] * 2 + [V(.12, .125, .14)] * 2 + [V(.46, .46, .46)])
        ms.append(hard(P, T, ('wing' if inner else 'tip') + n, b, C, .8, trans=.25, split=80, var=.15))
    return ms


# ---------------------------------------------------------------- Perrin Lowe

CANE = .98                       # of the stick below his fist
CAPAT = V(0, 1.930, .030)
LETTER, FAN, PENCIL = V(1.3, 1.30, .10), V(1.3, 1.00, .10), V(1.3, .80, .10)


def perrin():
    """Twenty years of Thursdays. He has one more, and he had the lane by heart."""
    rf = V(-.355, .955, .235); d0 = unit(V(-.06, -1, .16))
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.00, -.01)), ('spine', 'hips', (0, 1.15, -.02)), ('chest', 'spine', (0, 1.36, -.01)),
         ('neck', 'chest', (0, 1.60, .015)), ('head', 'neck', (0, 1.665, .035)), ('jaw', 'head', (0, 1.72, .060)), ('flame', 'head', (0, 2.100, -.005)), ('cap', 'head', CAPAT),
         ('armR', 'chest', (-.205, 1.515, -.01)), ('foreR', 'armR', (-.335, 1.235, -.03)), ('handR', 'foreR', (-.315, 1.010, .165)), ('weapon', 'handR', rf),
         ('armL', 'chest', (.205, 1.515, -.01)), ('foreL', 'armL', (.340, 1.245, -.03)), ('handL', 'foreL', (.250, 1.085, .185)),
         *legs((.100, .955, -.01), (.108, .52, .04), (.118, .100, -.02)),
         ('skirtF', 'hips', (0, .98, .09)), ('skirtB', 'hips', (0, .98, -.13)), ('hem1', 'skirtF', (0, .60, .17)), ('hem2', 'skirtB', (0, .60, -.22)),
         ('bag', 'hips', (.235, 1.085, -.02)), ('lantern', 'hips', (-.235, 1.045, .060)), ('scarf', 'chest', (.075, 1.535, .110)), ('letter', 'chest', LETTER), ('fan', 'chest', FAN), ('pencil', 'head', PENCIL)]
    rig = RoundRig(J, {'R': (rf, d0), 'L': (V(.225, 1.045, .245), V(1, 0, 0))}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.7)), handL=Limb('armL', 'foreL', 'handL', (1, -.4, -.7))),
                  [Spring('hem1', (0, -.32, .05), 110, .4, 7, 20), Spring('hem2', (0, -.32, -.08), 70, .4, 6, 30), Spring('bag', (.03, -.22, 0), 90, .8, 6, 24), Spring('lantern', (-.01, -.26, .01), 30, 1.2, 4, 45), Spring('scarf', (.02, -.26, .04), 50, .6, 5, 45)],
                  skirt_follow(.85, back=.6, limit=60), {'weapon': d0, 'bite': V(0, 0, 1)}, {'footL': V(.128, 0, .118), 'footR': V(-.128, 0, .118)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.595, 0, .005, .108, .100), (1.535, 0, -.010, .215, .135), (1.38, 0, -.004, .218, .168), (1.16, 0, -.012, .188, .160), (1.02, 0, -.015, .206, .184), (.78, 0, -.02, .256, .248), (.27, 0, -.04, .318, .335)], 9, .055, .3)

    def cw(P):
        y = hanging(top=(.90, 1.06), cz=-.02, chest=(1.14, 1.36))(P); lo = 1 - smooth(P[:, 1], .42, .72)
        for a, c in (('skirtF', 'hem1'), ('skirtB', 'hem2')): q = y[a]; y[c] = q * lo; y[a] = q * (1 - lo)
        return y
    bo = Field(.005, 8, 2); bo.cone((-.170, 1.500, -.015), (.170, 1.500, -.015), .092, .092, 'chest', .06).ell((0, 1.37, .0), (.190, .180, .150), 'chest', None, .06)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .24 + h * .76
        bo.ell(a + V(s * .006, .0, 0), (.090, .088, .092), 'arm' + n, None, .04).cone(a, f, .083, .068, 'arm' + n, .05).cone(f, m, .068, .062, 'fore' + n, .03).cone(m * .88 + f * .12, m, .074, .074, 'fore' + n, .008, 1)
        q = f * .55 + a * .45; bo.ell(f + V(s * .012, .01, -.035), (.045, .060, .030), 'fore' + n, None, .012, 2)        # patched at the elbow
    tr = Field(.005, 8, 4)
    for n in 'LR': tr.cone(jp['leg' + n] - UP * .1, jp['shin' + n], .092, .072, 'leg' + n, .04).cone(jp['shin' + n], jp['foot' + n], .074, .072, 'shin' + n, .04)
    bt = Field(.003, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, .90, s); bt.cone(jp['foot' + n] + UP * .10, jp['foot' + n] + UP * .19, .076, .080, 'shin' + n, .02)
    hc, hR = V(0, 1.795, .065), rot(5, 0, 2); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .132)
    w = Field(.0035, 13, 7); head(w, hc, hR, .132, 'head', .12, k=.022)
    w.cone((0, 1.56, .0), (0, 1.70, .035), .064, .062, ('neck', 'head'), .03).cone(at(0, .10, .86), at(.0, -.26, 1.12), .018, .029, 'head', .012).ell(at(0, -.88, .50), (.050, .036, .046), 'jaw', None, .025).cone(at(-.24, -.74, .64), at(.24, -.74, .64), .022, .022, 'jaw', .015)
    for s in (-1, 1): w.ell(at(s * .82, -.14, .0), (.017, .044, .032), 'head', hR, .010); w.ell(at(s * .46, -.26, .70), (.028, .022, .020), 'head', hR, .02); w.cone(at(s * .22, -.24, .92), at(s * .20, -.30, .90), .010, .010, 'head', .01)
    for s in (-1, 1): w.cone(at(s * .58, -.02, .74), at(s * .74, -.12, .56), .006, .004, 'head', .006, 1, True).cone(at(s * .58, -.08, .73), at(s * .72, -.22, .55), .006, .004, 'head', .006, 1, True)     # what smiling at dogs has done
    top = V(0, 2.040, -.005); crater(w, top, .037); w.cone((0, 1.90, .02), top - UP * .010, .060, .040, 'head', .03)
    wax_runs(w, top, .036, ((45, .02), (100, .05), (160, .07), (215, .04), (285, .06)), thick=.018)
    hr = Field(.004, 24, 6)
    for s in (-1, 1): hr.cone(at(s * .04, -.42, 1.04), at(s * .36, -.52, .90), .024, .021, 'head', .014).cone(at(s * .36, -.52, .90), at(s * .60, -.74, .66), .021, .007, 'head', .012).cone(at(s * .14, .22, .96), at(s * .50, .20, .84), .014, .017, 'head', .010).cone(at(s * .70, .26, .12), at(s * .72, -.22, .22), .022, .026, 'head', .015)
    hr.ell(at(0, .02, -.62), (.090, .085, .050), 'head', hR, .03)
    hd = Field(.002, 20, 8); fist(hd, rf, d0, jp['handR'], 'handR', 1.18, .024, 0, .008); open_hand(hd, jp['handL'], V(-.25, -.25, 1), V(-1, .1, -.2), 'handL', 'handL', 1.16, 1, .20, 1.0, .08, 0, .008)
    for n in 'LR': f, h = jp['fore' + n], jp['hand' + n]; hd.cone(f * .28 + h * .72, h, .042, .034, 'fore' + n, .02)
    cp = Field(.003, 10, 8); cR = rot(5, 0, -4)     # the cap: flat, a peak, a band with the red gone out of it, and an hour of snow
    cp.rev(CAPAT, [(.128, -.040, .013), (.131, .005, .013)], 'cap', cR, .01, 1).ell(CAPAT + cR @ V(0, .038, -.004), (.172, .036, .176), 'cap', cR, .018).cone(CAPAT + cR @ V(-.085, -.034, .118), CAPAT + cR @ V(-.045, -.052, .190), .016, .012, 'cap', .03, 2).cone(CAPAT + cR @ V(.085, -.034, .118), CAPAT + cR @ V(.045, -.052, .190), .016, .012, 'cap', .03, 2).cone(CAPAT + cR @ V(-.045, -.050, .180), CAPAT + cR @ V(.045, -.050, .180), .014, .014, 'cap', .04, 2).ell(CAPAT + cR @ V(0, -.040, .138), (.092, .010, .058), 'cap', cR @ rot(18), .02, 2)
    cp.ell(CAPAT + cR @ V(-.02, .062, -.02), (.140, .026, .142), 'cap', cR, .012, 3).ell(CAPAT + cR @ V(.07, .066, .05), (.070, .022, .060), 'cap', cR, .02, 3)
    snowcol = (SNOW * 1.05, .92, 0, 0, .3)
    ms = [mesh_field(w, 3900, b, wax_paint([None, DARK], COLDWAX, height=1.8, soot=(top + UP * .02, .07), seed=5), .0092, .022, (0, 1)), mesh_field(hd, 2500, b, wax_paint([None], COLDWAX, height=1.1, seed=7), .0092, .02),
          snowed(mesh_field(bo, 1900, b, wax_paint([cloth(NIGHT * 1.75), cloth(NIGHT * .8), cloth(HIDE * .55, .7)], height=1.5, seed=3), .014, .035, (0, 1, 2), .008), 1.44, much=.95), mesh_field(tr, 520, b, wax_paint([cloth(V(.050, .048, .052))], height=1.0, seed=4), .017, .03), mesh_field(bt, 760, b, wax_paint([cloth(HIDE * .30, .42)], height=.5, seed=5), .014, .03),
          snowed(mesh_field(hr, 1100, b, wax_paint([cloth(HAIR * 1.15, .85, .4)], height=1.7, seed=6), .0100, .02), 1.6, much=.3), mesh_field(cp, 1300, b, wax_paint([cloth(NIGHT * 1.5, .85), cloth(RED * .8, .8), cloth(SOOT * 1.4, .25), snowcol], height=1.6, seed=8), .0115, .02, (0, 1, 2, 3), .006),
          coat.mesh(18, 44, b, cw, NIGHT * 1.75, NIGHT_DEEP, ragged=.018, rough=.84, seed=6, fade_in=.35, trans=.07, tears=((180, 8, .46), (2, 6, .40)))]
    m = ms[-1]; cake = (1 - smooth(m.P[:, 1] + .10 * (noise(m.P, 9, 12) - .5), .30, .44))[:, None] * (m.M[:, 3:4] > 0); m.C = m.C * (1 - .8 * cake) + SNOW * .8 * .8 * cake        # it comes up to there
    solid = Both(coat, bo); face = lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0]; up2 = lambda P: {'chest': smooth(P[:, 1], 1.16, 1.36), 'hips': 1 - smooth(P[:, 1], 1.16, 1.36)}
    P, T = loft_panel(coat, 60, 300, 1.42, 1.575, .030, 5, 22, lambda s, t: -.03 * t * math.sin(math.pi * s)); ms.append(snowed(sheet(P, T, 'chest', b, NIGHT * 1.5, .85, 7, .25, .05), 1.44, much=1.0))       # a cape to the shoulder blades, against the wet
    for s in (-1, 1): P, T = ribbon([V(s * .045, 1.615, .100), V(s * .100, 1.590, .085), V(s * .120, 1.600, .010), V(s * .080, 1.640, -.075), V(0, 1.655, -.095)], .075, lambda p: V(p[0], .25, p[2]), 1); ms.append(hard(P, T, 'neck', b, NIGHT * 1.35, .85))       # his collar is up
    for x in (-.075, .075):
        for y in np.linspace(1.40, .98, 5): ms.append(button(V(x, y, field_z(solid, x, y, .5)), (x, .05, 1), 'chest' if y > 1.3 else 'spine' if y > 1.1 else 'hips', b, .0150))
    ms.append(hard(*tube([V(math.sin(a) * .100, 1.590 + .02 * math.cos(a), .018 + math.cos(a) * .098) for a in np.linspace(0, 2 * math.pi, 15)], [.040] * 15, 6, False), 'neck', b, WOOL * 1.1, .95))
    o = jp['scarf']; n = 7
    for dx, l in ((0, .40), (.07, .30)): pts = [o + V(dx + .010 * i, .050 - l * i / (n - 1), .046 + .022 * i / (n - 1) + .012 * math.sin(i / (n - 1) * 3)) for i in range(n)]; P, T = ribbon(pts, .078, V(.35, .1, 1), 1); c = np.array([WOOL * 1.1 if (i // 2) % 7 != 5 else HOLLY * 2.5 for i in range(len(P))]); ms.append(hard(P, T, 'scarf', b, c, .95, var=.2))
    # belt and strap, bag, lantern, stick, one letter, five letters, a pencil
    ms.append(hard(*tube([V(math.sin(a) * .200, 1.090, -.012 + math.cos(a) * .176) for a in np.linspace(0, 2 * math.pi, 21)], [.019] * 21, 5, False), 'hips', b, HIDE * .55, .5)); ms.append(hard(*boxmesh((0, 1.090, .180), (.030, .027, .009)), 'hips', b, BRASS, .3, .8, wear=.15))
    for pts in ([V(-.125, 1.60, .03), V(-.10, 1.50, .14), V(.02, 1.32, .18), V(.14, 1.17, .14), V(.215, 1.09, .05)], [V(-.125, 1.60, -.03), V(-.10, 1.50, -.14), V(.02, 1.32, -.18), V(.14, 1.17, -.16), V(.215, 1.09, -.08)]): P, T = ribbon(lay(solid, pts, .024), .050, face, 1); ms.append(hard(P, T, up2, b, HIDE * .75, .55, wear=.05))
    ms += mailbag(b, jp['bag']) + storm(b, jp['lantern'])
    ms.append(hard(*tube([rf - d0 * .06 + V(0, .012, .085), rf - d0 * .085 + V(0, .02, .045), rf - d0 * .085, rf, rf + d0 * .35, rf + d0 * .7, rf + d0 * (CANE - .04)], [.015, .018, .019, .0175, .0165, .0155, .0135], 7), 'weapon', b, ASH * .95, .45, wear=.09)); ms.append(hard(*lathe([(CANE - .06, .017), (CANE - .005, .016), (CANE, 0)], rf, rf + d0, 7), 'weapon', b, IRON * 1.4, .4, .7))
    ms += envelope(LETTER, np.eye(3), 'letter', b, .115, .078, True)
    for i in range(5): R = rot(0, 0, (i - 2) * -19); ms += envelope(FAN + R @ V(0, .105, 0) + V(0, 0, .006 * i), R @ rot(0, 0, 90), 'fan', b, .098, .062, False, i)
    ms.append(hard(*tube([PENCIL - UP * .085, PENCIL - UP * .060, PENCIL + UP * .07], [.0018, .0078, .0078], 6), 'pencil', b, np.array([INKY] * 6 + [RED * 1.4] * 12), .5))
    ms.append(wick(top + UP * .010, b, 'head', .062, .0095)); rig.tips = {'stick': ('weapon', rf + d0 * CANE)}; rig.loose = ('weapon', 'cap', 'letter', 'fan', 'pencil', 'lantern')
    return rig, Mesh.join(ms)


def envelope(c, R, bone, b, x, y, seal, seed=0):
    """Lies in its own xy plane; +z is the side with the address on it."""
    ms = [hard(*boxmesh(c, (x, y, .0028), R), bone, b, PAPER * (1.0 - .06 * (seed % 3)), .9, var=.10, seed=seed + 3)]
    for i, (l, h) in enumerate(((.62, .22), (.80, -.10), (.45, -.42))): ms.append(flat([(-x * .52 + (j * .16) * x, y * h + y * .07 * (-1) ** j) for j in range(int(l / .13))], .0052, c, R, bone, b, INKY, .0036))
    ms.append(flat([(x * .60, y * .66), (x * .84, y * .66)], .030, c, R, bone, b, RED, .0036)); k = R @ np.diag([-1.0, 1, -1])
    for s in (-1, 1): ms.append(flat([(s * x * .96, y * .94), (0, -y * .05)], .0036, c, k, bone, b, WOOLDARK * 1.6, .0036))
    if seal: ms.append(hard(*lathe([(0, 0), (0, .018), (.005, .015), (.006, 0)], c - R @ V(0, y * .05, .003), c - R @ V(0, y * .05, 1), 8), bone, b, RED * 1.2, .35))
    return ms


def mailbag(b, o):
    """Canvas and leather, his badge on the flap, and rather fewer letters than it was made for."""
    f = Field(.005, 9, 4); f.box(o + V(.030, -.155, -.02), (.058, .130, .165), 'bag', rot(0, 0, 4), .035, .02).ell(o + V(.045, -.225, -.02), (.062, .075, .150), 'bag', None, .05)
    fl = Field(.003, 9, 5); fl.box(o + V(.090, -.085, -.02), (.010, .085, .172), 'bag', rot(0, 0, 7), .009, .01).cone(o + V(.082, -.008, -.18), o + V(.082, -.008, .14), .018, .018, 'bag', .02).cone(o + V(.030, .002, -.18), o + V(.030, .002, .14), .018, .018, 'bag', .06)
    ms = [snowed(mesh_field(f, 520, b, wax_paint([cloth(SACK * 1.05, .9)], height=1.0, seed=3), .0125, .02), 1.0, much=.3), snowed(mesh_field(fl, 420, b, wax_paint([cloth(HIDE * 1.15, .5)], height=1.0, seed=4), .0110, .02), 1.0, much=.8)]
    ms.append(hard(*lathe([(-.004, 0), (-.004, .030), (.004, .030), (.007, .018), (.007, 0)], o + V(.106, -.085, -.02), o + V(1.106, -.03, -.02), 12), 'bag', b, BRASS * 1.2, .3, .85, wear=.15))
    for i, (z, h, a) in enumerate(((-.09, .045, 8), (-.03, .065, -6), (.05, .040, 12))): ms.append(hard(*boxmesh(o + V(.020 + .012 * i, h - .015, z), (.0035, .050, .062), rot(a, 0, 6)), 'bag', b, PAPER * (1 - .07 * i), .9, var=.1))
    return ms


def storm(b, o):
    """The lantern on his belt: a hook, a tin roof, four bars and a stub."""
    q = lambda prof, col, n=8, **k: hard(*lathe([(-t, r) for t, r in prof], o, o + UP, n), 'lantern', b, col, **k)
    ms = [hard(*tube([o + V(math.sin(a) * .030, -.030 + math.cos(a) * .034, 0) for a in np.linspace(0, 2 * math.pi, 9)], [.0065] * 9, 4, False), 'lantern', b, IRON * 1.6, .4, .7), q([(.055, 0), (.055, .014), (.070, .024), (.110, .066), (.118, .062), (.118, 0)], V(.075, .072, .065), rough=.4, metal=.6, wear=.14), q([(.245, 0), (.245, .056), (.252, .070), (.285, .070), (.285, 0)], V(.075, .072, .065), rough=.4, metal=.6, wear=.14)]
    g = q([(.117, .044), (.150, .054), (.210, .054), (.246, .046)], V(1.0, .62, .22), 10, rough=.15, trans=1.0, split=80, var=.05); g.M[:, 2] = .9; ms.append(g)
    for i in range(4): a = i * math.pi / 2 + .5; d = V(math.sin(a), 0, math.cos(a)); ms.append(hard(*tube([o + d * .059 - UP * .112, o + d * .061 - UP * .250], [.0055] * 2, 4), 'lantern', b, IRON * 1.5, .4, .7))
    return ms
