"""The Ferry School's people (docs/PLACES-4.md): four who died old, in bed, a mile off, and are remembered from the bench behind.

By the recipe of the abbey's dead: wax over the person, one small warm flame on the head. The place is pale, so they are dark shapes in
white air, each with one light part: the Monitor a tall black hat over a cream sash; a Slate a pale square held up in front of
a coat; Farthing a wet back; Miss Allbright a grey cardigan and two arms white with chalk. Nobody here is a child or looks like one.
"""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import DARK, LIMBS, legs, skirt_follow, head, wick, crater
from weir_rig import PoleRig, fist, open_hand, ribbon
from weir_people import strand, loft_panel, sheet
from field_people import cloth, lay, boot
from school_rig import LampRig

INK, INK_DEEP = V(.026, .033, .052), V(.008, .010, .016)
SLATE, SLATE_DEEP = V(.050, .072, .100), V(.014, .020, .030)
BOARD, CHALK = V(.235, .290, .335), V(.86, .87, .84)
PALEWOOD, WOOD, DARKWOOD = V(.42, .32, .19), V(.150, .085, .040), V(.050, .030, .018)
CREAM, WHITE = V(.52, .46, .35), V(.60, .58, .53)
GREY = V(.215, .210, .200)
HAIR = V(.46, .45, .43)
RED = V(.270, .018, .014)
BRASS, IRON = V(.40, .25, .075), V(.036, .038, .042)
WETCOAT = V(.150, .066, .024)
PALEWAX = (.98, 1.0, .98)     # wax in fog


def button(p, n, bone, b, r=.014, col=BRASS):
    p, n = np.asarray(p, float), unit(np.asarray(n, float))
    return hard(*lathe([(-.004, r), (.006, r * .8), (.009, 0)], p, p + n, 6), bone, b, col, .32, .75, wear=.12)


def flat(pts2, w, c, R, bone, bones, col=CHALK, z=.0):
    """A chalk line on a plane through c (its own axes R): both ends square, a little rubbed."""
    P, T = [], []; pts2 = [np.asarray(p, float) for p in pts2]
    for a, e in zip(pts2[:-1], pts2[1:]):
        d = (e - a) / max(1e-6, np.linalg.norm(e - a)); s = V(-d[1], d[0]) * w / 2; k = len(P)
        P += [c + R @ V(*q, z) for q in (a - s - d * w * .3, a + s - d * w * .3, e + s + d * w * .3, e - s + d * w * .3)]; T += [(k, k + 2, k + 1), (k, k + 3, k + 2)]
    P, T = np.array(P), np.array(T); n = R @ V(0, 0, 1)
    if (np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]]) @ n) < 0: T = T[:, ::-1]
    nz = noise(P, 60, 3)
    return Mesh(P, np.tile(n, (len(P), 1)), np.asarray(col) * (.8 + .3 * nz)[:, None], np.tile((.95, 0, 0, 0), (len(P), 1)), bone_weights(P, bone, bones), T)


GLYPH = {'1': [[(.12, .74), (.34, 1.0), (.34, 0)]], '0': [[(.30, 1), (.06, .72), (.06, .28), (.30, 0), (.54, .28), (.54, .72), (.30, 1)]],
         '9': [[(.52, .70), (.30, .50), (.07, .72), (.28, 1.0), (.52, .78), (.46, .30), (.24, 0)]], '-': [[(.05, .45), (.52, .47)]]}


def write_on(s, x, y, h, w, c, R, bone, bones, z):
    out = []
    for ch in s:
        out += [flat([(x + p[0] * h * .8, y + p[1] * h) for p in line], w, c, R, bone, bones, CHALK, z) for line in GLYPH.get(ch, [])]; x += h * .54
    return out


def hanging(names=('skirtF', 'skirtB'), top=(.68, .80), cz=0.0, w=.13, hips='hips', chest=None):
    """Weights of a coat: front and back halves below the waist, then hips, and the chest above `chest` where it goes all the way up."""
    def f(P):
        t = smooth(P[:, 2], cz - w, cz + w); u = 1 - smooth(P[:, 1], *top); v = 0 * u if chest is None else smooth(P[:, 1], *chest)
        return {names[0]: t * u, names[1]: (1 - t) * u, hips: (1 - u) * (1 - v), **({} if chest is None else {'chest': (1 - u) * v})}
    return f


def wax_runs(w, top, r, drops, bone='head', thick=.022):
    """What ran down from the candle: (angle, length) each."""
    for q, l in drops:
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * r * .85, top + d * r * 2.2 - UP * r * .8, top + d * r * 2.8 - UP * (r + l)], thick, [bone], .016)


# ---------------------------------------------------------------- a Slate

SLATE_C, SLATE_R = V(0, 1.115, .345), rot(-34, 0, 0)
SLATE_W = (.215, .165)      # half of it, frame and all
WRIST_L, WRIST_R = SLATE_C + SLATE_R @ V(.262, -.060, -.045), SLATE_C + SLATE_R @ V(-.120, -.205, -.050)


def slate():
    """Never once caught moving. The answer has been wanted for some time, and it will not be the one who gives it."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .66, -.08)), ('spine', 'hips', (0, .78, -.09)), ('chest', 'spine', (0, .91, -.07)),
         ('neck', 'chest', (0, 1.04, .03)), ('head', 'neck', (0, 1.075, .085)), ('flame', 'head', (0, 1.352, .060)),
         ('armR', 'chest', (-.185, .985, -.01)), ('foreR', 'armR', (-.275, .800, .04)), ('handR', 'foreR', WRIST_R),
         ('armL', 'chest', (.185, .985, -.01)), ('foreL', 'armL', (.310, .830, .06)), ('handL', 'foreL', WRIST_L), ('slate', 'handL', SLATE_C),
         *legs((.080, .64, -.07), (.092, .355, -.005), (.098, .070, -.055)),
         ('skirtF', 'hips', (0, .66, .02)), ('skirtB', 'hips', (0, .66, -.18)), ('scarf', 'chest', (.045, 1.03, -.135))]
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.5, -.3)), handL=Limb('armL', 'foreL', 'handL', (1, -.5, -.3))),
              [Spring('scarf', (.02, -.22, -.05), 60, .6, 6, 40)], skirt_follow(.7, back=.6, limit=48), {}, {'footL': V(.100, 0, .035), 'footR': V(-.100, 0, .035)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.02, 0, -.03, .165, .125), (.92, 0, -.075, .205, .175), (.74, 0, -.085, .200, .175), (.60, 0, -.075, .220, .200), (.36, 0, -.055, .255, .245), (.015, 0, -.035, .300, .305)], 7, .085, .4)
    bo = Field(.006, 9, 3)          # shoulders, and a back that has carried ninety winters
    bo.cone((-.145, .985, -.035), (.145, .985, -.035), .088, .088, 'chest', .06).ell((0, .955, -.115), (.185, .115, .125), 'chest', rot(-20), .06)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .24 + h * .76
        bo.cone(a, f, .078, .072, 'arm' + n, .05).cone(f, m, .070, .066, 'fore' + n, .03)
    hc, hR = V(0, 1.165, .120), rot(14, 0, 3)
    w = Field(.004, 12, 4)
    head(w, hc, hR, .118, 'head', .45, k=.024); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .118)
    w.cone((0, 1.00, .01), (0, 1.10, .08), .060, .058, ('chest', 'head'), .04); w.cone(at(0, .10, .88), at(.03, -.34, 1.16), .017, .027, 'head', .014)
    for s in (-1, 1): w.ell(at(s * .80, -.14, .02), (.016, .044, .030), 'head', hR, .010)        # ears that went on growing
    top = V(0, 1.295, .060); crater(w, top, .036); w.ell(top - UP * .022, (.075, .042, .075), 'head', None, .03); wax_runs(w, top, .036, ((35, .06), (100, .10), (165, .13), (215, .08), (290, .11)), thick=.019)
    hd = Field(.002, 20, 5)         # the bare hand, behind the thing it holds, chalk to the wrist
    open_hand(hd, WRIST_R, SLATE_R @ V(.10, 1, 0), SLATE_R @ V(0, 0, 1), 'handR', 'handR', .98, -1, .06, 1.05, .16, 0, .008); hd.cone(jp['foreR'] * .4 + WRIST_R * .6, WRIST_R, .038, .032, 'foreR', .02)
    gl = Field(.002, 18, 6)         # and one glove
    e = SLATE_C + SLATE_R @ V(.212, -.060, 0); fist(gl, e, SLATE_R @ V(0, 1, 0), WRIST_L, 'handL', 1.12, .024, 0, .008); gl.cone(jp['foreL'] * .35 + WRIST_L * .65, WRIST_L, .046, .040, 'foreL', .02)
    hr = Field(.004, 16, 6)         # white wool over the ears, none above
    for s in (-1, 1):
        hr.ell(at(s * .66, .12, -.38), (.040, .050, .060), 'head', hR, .03).ell(at(s * .40, -.10, -.80), (.055, .058, .040), 'head', hR, .03).cone(at(s * .72, -.05, .30), at(s * .60, -.66, .46), .026, .036, 'head', .02)
    ft = Field()
    for s, n in ((1, 'L'), (-1, 'R')): ft.ell(jp['foot' + n] + (s * .01, -.022, .075), (.052, .044, .115), 'foot' + n, None, .03).cone(jp['shin' + n], jp['foot' + n], .050, .044, 'shin' + n, .03)
    ms = [mesh_field(w, 620, b, wax_paint([None, DARK], PALEWAX, height=1.1, soot=(top + UP * .02, .07), seed=2), .0125, .022, (0, 1)),
          mesh_field(hd, 230, b, wax_paint([(CHALK * .92, .9, 0, 0, .3)], height=.6, seed=7), .0115, .02), mesh_field(gl, 230, b, wax_paint([cloth(RED, .9)], height=.6, seed=8), .0125, .02),
          mesh_field(hr, 170, b, wax_paint([cloth(HAIR * 1.15, .8, .4)], height=1.0, seed=6), .0125, .02),
          mesh_field(bo, 330, b, wax_paint([cloth(INK * 1.9)], height=1.0, seed=3), .017, .035), mesh_field(ft, 80, b, wax_paint([cloth(INK_DEEP * 1.5, .5)], height=.4, seed=5), .017, .02),
          coat.mesh(9, 24, b, hanging(top=(.56, .72), cz=-.06, chest=(.76, .92)), INK * 1.9, INK_DEEP, ragged=.012, rough=.86, seed=6, fade_in=.3, trans=.08, lip=False)]
    nk = [V(math.sin(a) * .110, 1.030 + .020 * math.cos(a), .012 + math.cos(a) * .104) for a in np.linspace(0, 2 * math.pi, 10)]; ms.append(hard(*tube(nk, [.045] * 10, 5, False), 'chest', b, SLATE * 2.6, .9))
    o = jp['scarf']; P, T = ribbon([o + V(0, .02, -.02), o + V(.01, -.09, -.085), o + V(.03, -.25, -.085), o + V(.02, -.36, -.07)], .085, V(0, .1, -1), 1); ms.append(hard(P, T, 'scarf', b, SLATE * 2.6, .9))
    for y in (.80, .66, .50): cx, cz, rx, rz = coat.at(y); ms.append(button(V(.0, y, cz + rz * 1.01), (0, .1, 1), 'hips' if y > .6 else 'skirtF', b, .015, V(.10, .09, .08)))
    c, R, (x, y) = SLATE_C, SLATE_R, SLATE_W; q = lambda *p: c + R @ V(*p)
    ms.append(hard(*boxmesh(c, (x - .02, y - .02, .007), R), 'slate', b, BOARD, .8, var=.35))
    for p, s in (((0, y - .014, 0), (x, .017, .013)), ((0, .014 - y, 0), (x, .017, .013)), ((x - .014, 0, 0), (.017, y - .028, .012)), ((.014 - x, 0, 0), (.017, y - .028, .012))): ms.append(hard(*boxmesh(q(*p), s, R), 'slate', b, PALEWOOD * 1.25, .7, wear=.08))
    ms += write_on('10', -.056, .016, .108, .0185, c, R, 'slate', b, .0085) + write_on('-9', -.092, -.104, .098, .0185, c, R, 'slate', b, .0085) + [flat([(-.125, -.121), (.105, -.116)], .015, c, R, 'slate', b, CHALK, .0085)]
    ms.append(wick(top + UP * .008, b, 'head', .055, .009))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- the Monitor

BELL = .335     # from his fist to the mouth of it


def monitor():
    """He was trusted with the bell for one term, and mentioned it for sixty years."""
    rf, d0 = V(-.10, 1.385, .385), V(0, -1, 0)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.04, -.03)), ('spine', 'hips', (0, 1.20, -.03)), ('chest', 'spine', (0, 1.42, -.03)),
         ('neck', 'chest', (0, 1.69, .01)), ('head', 'neck', (0, 1.77, .025)), ('flame', 'head', (.010, 2.325, -.005)), ('hat', 'head', (0, 2.00, .02)),
         ('armR', 'chest', (-.235, 1.61, -.02)), ('foreR', 'armR', (-.365, 1.30, -.02)), ('handR', 'foreR', (-.185, 1.405, .305)), ('weapon', 'handR', rf),
         ('armL', 'chest', (.235, 1.61, -.02)), ('foreL', 'armL', (.355, 1.29, -.02)), ('handL', 'foreL', (.085, 1.045, .235)),
         *legs((.105, .98, -.03), (.115, .53, .03), (.125, .105, -.03)),
         ('skirtF', 'hips', (0, 1.02, .10)), ('skirtB', 'hips', (0, 1.02, -.17)), ('knot', 'hips', (.215, 1.08, .07))]
    rig = PoleRig(J, {'R': (rf, d0), 'L': (V(.05, 1.03, .33), V(1, 0, 0))}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.6)), handL=Limb('armL', 'foreL', 'handL', (1, -.3, -.6))),
                  [Spring('knot', (.02, -.26, .02), 50, .7, 5, 45)], skirt_follow(.8, back=.5, limit=46), {'weapon': d0, 'bite': V(0, 0, 1)}, {'footL': V(.130, 0, .125), 'footR': V(-.130, 0, .125)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.66, 0, .0, .135, .115), (1.60, 0, -.02, .235, .150), (1.45, 0, -.015, .240, .185), (1.20, 0, -.02, .190, .162), (1.06, 0, -.03, .200, .175), (.80, 0, -.03, .240, .225), (.30, 0, -.05, .292, .300)], 8, .06, .3)
    bo = Field(.006, 8, 2)
    bo.cone((-.19, 1.585, -.02), (.19, 1.585, -.02), .112, .112, 'chest', .06).ell((0, 1.44, .035), (.205, .19, .165), 'chest', None, .06)     # a chest that is mostly carriage
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .22 + h * .78
        bo.ell(a + V(s * .01, .015, 0), (.100, .100, .105), 'arm' + n, None, .04).cone(a, f, .092, .076, 'arm' + n, .05).cone(f, m, .076, .066, 'fore' + n, .03).cone(m * .9 + f * .1, m, .080, .078, 'fore' + n, .008, 1)
    bo.cone((0, 1.66, .005), (0, 1.755, .012), .104, .096, 'neck', .015, 1)       # up to the chin
    tr = Field(.005, 8, 4)
    for n in 'LR': tr.cone(jp['leg' + n] - UP * .1, jp['shin' + n], .098, .078, 'leg' + n, .04).cone(jp['shin' + n], jp['foot' + n] - UP * .01, .076, .070, 'shin' + n, .04)
    bt = Field(.003, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, .88, s)
    hc, hR = V(0, 1.885, .050), rot(-4, 0, 2)
    w = Field(.004, 12, 7); head(w, hc, hR, .138, 'head', .35, k=.026); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .138)
    w.cone((0, 1.70, .01), (0, 1.80, .035), .072, .070, ('neck', 'head'), .03).cone(at(0, .12, .86), at(.03, -.40, 1.26), .021, .031, 'head', .016).ell(at(0, -.86, .52), (.056, .062, .056), 'head', hR, .03)     # all nose and chin
    for s in (-1, 1): w.ell(at(s * .80, -.12, .02), (.018, .046, .034), 'head', hR, .012); w.cone(at(s * .52, -.16, .62), at(s * .44, -.62, .52), .024, .018, 'head', .03)
    top = V(.010, 2.268, -.005); crater(w, top, .044); wax_runs(w, top + UP * .006, .050, ((20, .06), (75, .16), (140, .09), (190, .20), (250, .07), (310, .15)), thick=.028)
    hd = Field(.002, 20, 8); fist(hd, rf, d0, jp['handR'], 'handR', 1.32, .028, 0, .010)
    open_hand(hd, jp['handL'], V(-.55, -.02, .80), V(0, 1, -.05), 'handL', 'handL', 1.22, 1, .16, 1.0, .07, 0, .010)       # flat under the mouth of the bell, so that it keeps quiet until he says
    for n in 'LR': f, h = jp['fore' + n], jp['hand' + n]; hd.cone(f * .28 + h * .72, h, .048, .040, 'fore' + n, .02)
    hr = Field(.005, 14, 6)        # whiskers one could hide a pencil in
    for s in (-1, 1):
        hr.cone(at(s * .13, .22, .98), at(s * .46, .27, .90), .021, .027, 'head', .012).cone(at(s * .46, .27, .90), at(s * .80, .10, .70), .027, .013, 'head', .012)      # and a pair of eyebrows
        hr.cone(at(s * .70, .20, .16), at(s * .74, -.38, .40), .026, .045, 'head', .02).cone(at(s * .74, -.38, .40), at(s * .80, -.92, .46), .045, .024, 'head', .02).cone(at(s * .05, -.50, 1.04), at(s * .46, -.60, .84), .024, .028, 'head', .015).cone(at(s * .46, -.60, .84), at(s * .82, -.44, .62), .024, .009, 'head', .012)
        hr.ell(at(s * .42, -.05, -.74), (.058, .085, .044), 'head', hR, .03)
    c0, cR = V(0, 1.985, .030), rot(-6, 0, 5); ht = Field(.003, 9, 8)       # a tall hat that has been sat on, once
    ht.rev(c0, [(.125, .012, .014), (.175, .0, .012), (.222, .014, .011)], 'hat', cR, .012).rev(c0 + cR @ V(0, .14, 0), [(.128, -.13, .013), (.120, -.04, .013), (.126, .10, .013), (.134, .135, .013)], 'hat', cR, .012)
    ht.ell(c0 + cR @ V(0, .268, 0), (.132, .016, .132), 'hat', cR, .012).ell(c0 + cR @ V(.165, .155, .07), (.055, .050, .075), 'hat', cR, .03, 0, True)
    flap = hanging(top=(.92, 1.10), cz=-.03, chest=(1.18, 1.40))
    ms = [mesh_field(w, 2100, b, wax_paint([None, DARK], PALEWAX, height=2.1, soot=(top + UP * .02, .08), seed=2), .0125, .025, (0, 1)), mesh_field(hd, 1150, b, wax_paint([None], PALEWAX, height=1.2, seed=7), .0105, .02),
          mesh_field(hr, 580, b, wax_paint([cloth(HAIR * 1.25, .8, .4)], height=1.8, seed=6), .0125, .02), mesh_field(bo, 1150, b, wax_paint([cloth(INK * 1.6), cloth(INK_DEEP * 1.3, .6)], height=1.6, seed=3), .016, .035, (0, 1), .008),
          mesh_field(tr, 330, b, wax_paint([cloth(INK_DEEP * 2.2)], height=1.0, seed=4), .018, .03), mesh_field(bt, 380, b, wax_paint([cloth(INK_DEEP * 1.2, .28)], height=.5, seed=5), .016, .03),
          mesh_field(ht, 760, b, wax_paint([cloth(INK_DEEP * 1.9, .30)], height=1.9, seed=8), .0125, .02),
          coat.mesh(12, 30, b, flap, INK * 1.7, INK_DEEP, ragged=.015, rough=.8, seed=6, fade_in=.35, trans=.06, tears=((180, 9, .34),))]
    for y in np.linspace(1.66, .92, 10):                                             # buttoned
        z = field_z(Both(coat, bo), 0.0, y, .55); ms.append(button(V(.0, y, z), (0, .05, 1), 'neck' if y > 1.64 else 'chest' if y > 1.36 else 'hips', b, .0165))
    solid = Both(coat, bo)
    for pts in ([V(-.150, 1.715, .0), V(-.150, 1.66, .115), V(-.115, 1.55, .20), V(.02, 1.34, .20), V(.15, 1.16, .16), V(.225, 1.08, .06)], [V(-.150, 1.715, .0), V(-.150, 1.67, -.11), V(-.115, 1.56, -.18), V(.02, 1.36, -.20), V(.15, 1.18, -.17), V(.225, 1.08, .04)]):
        P, T = ribbon(lay(solid, pts, .018), .112, lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0], 1); ms.append(hard(P, T, lambda P: {'chest': smooth(P[:, 1], 1.16, 1.36), 'hips': 1 - smooth(P[:, 1], 1.16, 1.36)}, b, CREAM * 1.15, .62, var=.18))
    o = jp['knot']; ms.append(hard(*lathe([(-.012, .02), (-.012, .062), (.012, .052), (.022, 0)], o + V(.03, 0, .01), o + V(1, 0, .3), 8), 'hips', b, CREAM * 1.2, .6))
    for dx, l in ((-.035, .34), (.03, .28)): P, T = ribbon([o + V(.03, 0, .01 + dx), o + V(.075, -.13, .02 + dx * 1.3), o + V(.085, -l, .02 + dx * 1.6)], .085, V(1, .1, 0), 1); ms.append(hard(P, T, 'knot', b, CREAM * 1.05, .62))
    z = c0 + cR @ V(0, .035, 0); ms.append(hard(*tube([z + cR @ V(math.sin(a) * .137, 0, math.cos(a) * .137) for a in np.linspace(0, 2 * math.pi, 15)], [.020] * 15, 4, False), 'hat', b, CREAM * .55, .7))
    ms += handbell(b, rf, d0)
    ms.append(wick(top + UP * .012, b, 'head', .070, .011))
    rig.tips = {'bell': ('weapon', rf + d0 * BELL)}; rig.loose = ('weapon', 'hat')
    return rig, Mesh.join(ms)


def field_z(solid, x, y, z=.6):
    """Where a line from in front meets the cloth."""
    for _ in range(40): z -= float(solid.d(V(x, y, z)[None])[0]) * .9
    return z + .002


def handbell(b, r, d, s=1.0, bone='weapon'):
    q = lambda prof, col, **k: hard(*lathe([(t * s, x * s) for t, x in prof], r, r + d, 14), bone, b, col, **k)
    return [q([(-.155, 0), (-.150, .026), (-.115, .033), (-.075, .022), (-.02, .019), (.045, .020), (.065, .030), (.075, .030)], WOOD * 1.3, rough=.35, wear=.05),
            q([(.066, .012), (.072, .040), (.090, .062), (.130, .076), (.200, .090), (.265, .112), (.305, .142), (.330, .160), (BELL, .158), (.322, .140), (.250, .098), (.120, .064), (.100, .0)], BRASS * 1.15, rough=.24, metal=.8, wear=.22, split=50),
            q([(.18, .010), (.29, .012), (.300, .030), (.330, .034), (.352, .020), (.356, 0)], IRON, rough=.4, metal=.6)]


# ---------------------------------------------------------------- Farthing

BOWL = V(1.6, 0, 0)                          # where his bowl is modelled; the game stands it at the hearth


def ferry_dog():
    """The ferryman's. He had been told to wait there, and he has only one ear to be told with, so he makes sure."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .50, -.27)), ('spine', 'hips', (0, .52, -.10)), ('chest', 'spine', (0, .52, .07)),
         ('neck', 'chest', (0, .56, .24)), ('head', 'neck', (0, .655, .40)), ('jaw', 'head', (0, .620, .445)), ('mouth', 'head', (0, .600, .585)), ('flame', 'head', (0, .842, .365)),
         ('earL', 'head', (.066, .735, .385)), ('earR', 'head', (-.060, .735, .385)), ('tag', 'neck', (0, .515, .345)),
         ('tail1', 'hips', (0, .53, -.37)), ('tail2', 'tail1', (0, .505, -.53)), ('tail3', 'tail2', (0, .47, -.68)),
         # What comes off or goes on: engine/dogparts.ts folds away whichever of these is not wanted. The bowl stands apart, out of everybody's light.
         ('waxH', 'head', (0, .700, .415)), ('waxC', 'chest', (0, .52, .07)), ('waxP', 'hips', (0, .50, -.27)), ('scarf', 'neck', (0, .575, .262)), ('scarfT', 'scarf', (.048, .500, .318)), ('bowl', 'root', BOWL)]
    limbs, balls = {}, {}
    for s, n in ((1, 'L'), (-1, 'R')):
        m = V(s, 1, 1)
        J += [('arm' + n, 'chest', V(.080, .465, .215) * m), ('fore' + n, 'arm' + n, V(.098, .295, .135) * m), ('hand' + n, 'fore' + n, V(.094, .090, .185) * m),
              ('leg' + n, 'hips', V(.078, .475, -.285) * m), ('shin' + n, 'leg' + n, V(.103, .300, -.195) * m), ('foot' + n, 'shin' + n, V(.094, .165, -.385) * m)]
        limbs['hand' + n], limbs['foot' + n] = Limb('arm' + n, 'fore' + n, 'hand' + n, (.1 * s, -.5, -1)), Limb('leg' + n, 'shin' + n, 'foot' + n, (.1 * s, -.5, 1))
        balls['hand' + n], balls['foot' + n] = V(.096 * s, 0, .225), V(.096 * s, 0, -.330)
    rig = Rig(J, limbs, [Spring('earL', (.03, -.13, .01), 60, .5, 6, 60), Spring('tag', (0, -.05, .015), 40, 1, 4, 50), Spring('tail2', (0, -.03, -.15), 80, .15, 7, 45), Spring('tail3', (0, -.05, -.12), 50, .25, 6, 50), Spring('scarfT', (0, -.12, .02), 45, 1, 5, 55)], balls=balls)
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    c = Field(.007, 17, 3)          # broad in front, wet through
    c.ell((0, .465, .165), (.108, .135, .165), 'chest', rot(-10), .05).ell((0, .505, .0), (.100, .100, .16), 'spine', None, .06).ell((0, .505, -.14), (.088, .085, .13), 'spine', None, .05).ell((0, .485, -.275), (.095, .100, .125), 'hips', rot(8), .05)
    c.cone((0, .53, .21), (0, .625, .35), .092, .070, ('chest', 'neck'), .05).cone((0, .61, .34), (0, .665, .40), .070, .070, ('neck', 'head'), .03)
    for s, n in ((1, 'L'), (-1, 'R')):
        m = V(s, 1, 1)
        c.ell(V(.082, .435, .195) * m, (.046, .105, .068), 'arm' + n, rot(24), .03).cone(jp['arm' + n] + (0, -.05, -.02), jp['fore' + n], .048, .036, 'arm' + n, .03).cone(jp['fore' + n], jp['hand' + n], .035, .029, 'fore' + n, .02)
        c.cone(jp['hand' + n], V(.096, .036, .210) * m, .028, .032, 'hand' + n, .02).ell(V(.096, .028, .235) * m, (.038, .028, .052), 'hand' + n, None, .02)
        c.ell(V(.086, .425, -.262) * m, (.050, .115, .085), 'leg' + n, rot(-22), .03).cone(jp['leg' + n] + (0, -.08, .04), jp['shin' + n], .054, .040, 'leg' + n, .03).cone(jp['shin' + n], jp['foot' + n], .037, .026, 'shin' + n, .02)
        c.cone(jp['foot' + n], V(.096, .038, -.350) * m, .026, .028, 'foot' + n, .02).ell(V(.096, .028, -.322) * m, (.038, .028, .052), 'foot' + n, None, .02)
        for z, y, l, bn in ((.10, .40, .15, 'arm' + n), (.155, .33, .11, 'fore' + n), (-.235, .33, .12, 'leg' + n), (-.30, .29, .10, 'leg' + n)): c.cone(V(.100, y, z) * m, V(.102, y - l, z - .035) * m, .026, .008, bn, .02)       # what drips from the backs of his legs
    c.chain([jp['tail1'] + (0, -.01, .05), jp['tail1'], jp['tail2'], jp['tail3'], V(0, .43, -.80)], [.040, .036, .030, .022, .012], ['hips', 'tail1', 'tail2', 'tail3'], .02)
    for z, l, bn in ((-.44, .09, 'tail1'), (-.52, .11, 'tail2'), (-.60, .10, 'tail2'), (-.68, .10, 'tail3'), (-.75, .07, 'tail3')): y = np.interp(z, [-.80, -.68, -.53, -.37], [.43, .47, .505, .53]); c.cone((0, y - .01, z), (0, y - l, z - .035), .022, .007, bn, .02)
    for z, x, l, bn in ((.25, .035, .13, 'chest'), (.19, -.045, .15, 'chest'), (.11, .05, .13, 'chest'), (.04, -.05, .14, 'spine'), (-.03, .045, .12, 'spine'), (-.10, -.04, .13, 'spine'), (-.17, .035, .10, 'spine')): y = .40 if z > .05 else .435; c.cone((x, y, z), (x * 1.1, y - l, z - .02), .034, .008, bn, .03)
    hc, hR = V(0, .700, .415), rot(8)
    c.ell(hc, (.079, .070, .088), 'head', hR, .03).cone(hc + (0, -.018, .055), hc + (0, -.048, .160), .050, .038, 'head', .03, 1).ell(hc + (0, -.040, .172), (.034, .030, .024), 'head', None, .01, 1).ell(hc + (0, -.024, .196), (.019, .015, .013), 'head', None, .004, 2)
    for s in (-1, 1): c.ell(hc + (s * .041, .012, .076), (.016, .015, .018), 'head', None, .008, 2, True).cone(hc + (s * .045, .036, .070), hc + (s * .062, .018, .078), .014, .010, 'head', .01).cone(hc + (s * .030, -.055, .13), hc + (s * .034, -.105, .125), .016, .006, 'head', .012, 1)
    c.cone(hc + (0, -.085, .045), hc + (0, -.094, .135), .027, .020, 'jaw', .008, 1).cone(hc + (0, -.100, .115), hc + (0, -.150, .105), .020, .006, 'jaw', .012, 1)
    c.cone(hc + (.055, .040, -.028), hc + (.086, .012, -.030), .030, .034, 'earL', .015).cone(hc + (.086, .012, -.030), hc + (.092, -.075, -.018), .036, .028, 'earL', .01).cone(hc + (.092, -.075, -.018), hc + (.088, -.115, -.012), .024, .008, 'earL', .01)
    c.cone(hc + (-.055, .040, -.028), hc + (-.080, .050, -.034), .026, .015, 'earR', .012)          # nobody knows. He never minded
    top = V(0, .800, .362); w = Field(.004, 14, 5)
    w.ell((0, .752, .378), (.058, .032, .060), 'waxH', None, .02).cone((0, .755, .372), top, .034, .025, 'waxH', .025); crater(w, top, .021, k=.012)
    for q, l in ((25, .035), (95, .05), (170, .07), (250, .055), (320, .03)): a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * .020 - UP * .01, top + d * .052 - UP * .040, top + d * .072 - UP * (.055 + l)], .017, ['waxH'], .012)
    w.chain([V(.012, .628, .20), V(-.010, .622, .10), V(-.022, .608, .02)], [.024, .042, .020], ['waxC', 'waxC'], .03).ell((.030, .588, -.245), (.040, .020, .052), 'waxP', rot(0, 20, -18), .02)
    for x, z, y, l, bn in ((.05, .165, .625, .06, 'waxC'), (-.055, .085, .622, .15, 'waxC'), (.040, .070, .618, .015, 'waxC'), (.060, -.235, .588, .07, 'waxP')): s = 1 if x > 0 else -1; strand(w, [V(x * .4, y - .003, z), V(x * 1.3, y - .030, z - .008), V(s * .106, y - .072, z - .004), V(s * .112, y - .072 - l, z)], .018, [bn], .016)
    wetfur = (WETCOAT * 1.05, .40, 0, 0, .05)
    ms = [mesh_field(c, 1960, b, wax_paint([wetfur, (V(.300, .230, .165), .5, 0, 0, .1), (V(.008, .007, .007), .22, 0, 0, 0)], height=.6, seed=6), .0105, .022, (0, 1, 2), .010),
          mesh_field(w, 640, b, wax_paint([None], PALEWAX, height=.7, soot=(top + UP * .01, .045), seed=3), .0095, .02)]
    n0, n1 = V(0, .578, .272), unit(V(0, .62, .78)); x, y, _ = frame(n1); ms.append(hard(*tube([n0 + (x * math.cos(a) + y * math.sin(a)) * (.094 + .004 * math.sin(3 * a)) for a in np.linspace(0, 2 * math.pi, 13)], [.0135] * 13, 4, False), 'neck', b, V(.30, .22, .12), .8))
    t = jp['tag'] + (0, -.012, .024); ms.append(hard(*lathe([(-.004, 0), (-.004, .026), (.004, .026), (.005, 0)], t - UP * .02, t - UP * .02 + V(0, .15, 1), 9), 'tag', b, V(.42, .17, .06), .3, .8, wear=.15))
    ms.append(wick(top + UP * .006, b, 'waxH', .045, .008))
    # Bess's scarf: once round and one end hanging. Stripes are marked by having no blue in them (engine/dogparts.ts gives both their colours).
    WOOL, STRIPE = V(.80, .80, .80), V(.80, .80, .02); s0, s1 = V(0, .568, .240), unit(V(0, .56, .82)); x, y, _ = frame(s1); N = 16
    at = lambda a: s0 + (x * math.cos(a) + y * math.sin(a)) * (.101 + .004 * math.sin(2 * a + .6)) + s1 * .010 * math.sin(3 * a)
    for i in range(N):
        a0, a1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N; ms.append(hard(*tube([at(a0 - .03), at((a0 + a1) / 2), at(a1 + .03)], [.027, .031, .027], 5, False), 'scarf', b, STRIPE if i % 4 == 1 else WOOL, .92, 0, var=.12))
    e0 = V(.050, .496, .322); ms.append(hard(*boxmesh((.046, .502, .318), (.044, .040, .042), rot(10, 0, 20)), 'scarf', b, WOOL, .92, 0, var=.12))
    for i in range(5): ms.append(hard(*boxmesh(e0 + V(.004 * i, -.014 - .029 * i, .004 - .004 * i), (.040 + .002 * i, .0295, .015), rot(8, 14, 6)), 'scarfT', b, STRIPE if i in (1, 3) else WOOL, .92, 0, var=.12))
    ms.append(hard(*lathe([(0, 0), (0, .118), (.012, .132), (.058, .140), (.070, .136), (.066, .122), (.022, .104), (.018, 0)], BOWL, BOWL + V(0, 1, 0), 14), 'bowl', b, V(.34, .27, .19), .45, split=40))
    ms.append(hard(*lathe([(.030, .1375), (.030, .1405), (.046, .1425), (.046, .1385)], BOWL, BOWL + V(0, 1, 0), 14), 'bowl', b, V(.05, .10, .19), .4, split=40))
    ms.append(hard(*lathe([(.046, 0), (.046, .114)], BOWL, BOWL + V(0, 1, 0), 14), 'bowl', b, V(.10, .13, .15), .08, split=40))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- Miss Allbright

STICK = .98                                  # of the pointer, in front of her fist
BOOK_AT = V(.252, 1.215, .095)               # the register under her arm: its cover looks out, its back is in front
SHELF, OPEN = V(1.1, 0, 0), -177              # it is modelled lying open and out of everybody's light, or its pages would be as dark as a shut book; the clips take it back ('book@') and shut it
LAMP_LONG = .42                              # from the ring to the foot of the lamp


def allbright():
    """Ten names, nine in the boat. She has counted them again. She has thirty buttons to do up and nobody to do them up on."""
    rf, d0 = V(-.250, .985, .275), unit(V(-.10, -.84, .50))
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.02, -.01)), ('spine', 'hips', (0, 1.16, -.015)), ('chest', 'spine', (0, 1.36, -.01)),
         ('neck', 'chest', (0, 1.585, .0)), ('head', 'neck', (0, 1.655, .015)), ('jaw', 'head', (0, 1.725, .045)), ('flame', 'head', (0, 2.035, -.050)),
         ('armR', 'chest', (-.178, 1.505, -.005)), ('foreR', 'armR', (-.285, 1.235, -.03)), ('handR', 'foreR', (-.258, 1.035, .195)), ('weapon', 'handR', rf), ('lamp', 'handR', (-1.0, 1.0, .0)),
         ('armL', 'chest', (.178, 1.505, -.005)), ('foreL', 'armL', (.322, 1.255, -.035)), ('handL', 'foreL', (.318, 1.085, .165)), ('book', 'chest', BOOK_AT + SHELF), ('cover', 'book', BOOK_AT + SHELF + V(.017, 0, .115)),
         *legs((.085, .98, -.01), (.090, .535, .045), (.095, .095, -.010)),
         ('skirtF', 'hips', (0, 1.00, .09)), ('skirtB', 'hips', (0, 1.00, -.12)), ('hem1', 'skirtF', (0, .45, .20)), ('hem2', 'skirtB', (0, .45, -.24)), ('chain', 'chest', (.03, 1.44, .150))]
    rig = LampRig(J, {'R': (rf, d0), 'L': (V(.25, 1.07, .26), V(1, 0, 0))}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.7)), handL=Limb('armL', 'foreL', 'handL', (1, -.3, -.7))),
                  [Spring('hem1', (0, -.40, .08), 110, .4, 7, 18), Spring('hem2', (0, -.40, -.10), 70, .4, 6, 24), Spring('chain', (0, -.12, .01), 40, 1, 4, 35)],
                  skirt_follow(.85, back=.6, limit=55), {'weapon': d0, 'bite': V(0, 0, 1)}, {'footL': V(.100, 0, .115), 'footR': V(-.100, 0, .115)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    skirt = Loft([(1.20, 0, -.01, .148, .122), (1.12, 0, -.01, .162, .138), (1.02, 0, -.01, .190, .172), (.80, 0, -.01, .232, .226), (.42, 0, -.015, .292, .305), (.012, 0, -.03, .352, .385)], 13, .050, .3)

    def sw(P):
        y, z = P[:, 1], P[:, 2]; t = smooth(z, -.15, .13); u = 1 - smooth(y, .90, 1.05); v = smooth(y, 1.08, 1.22); c = smooth(y, 1.24, 1.40); lo = 1 - smooth(y, .24, .58)
        return {'skirtF': t * u * (1 - lo), 'skirtB': (1 - t) * u * (1 - lo), 'hem1': t * u * lo, 'hem2': (1 - t) * u * lo, 'hips': (1 - u) * (1 - v), 'spine': (1 - u) * v * (1 - c), 'chest': (1 - u) * v * c}
    bo = Field(.003, 10, 2)             # a white blouse, done up
    bo.ell((0, 1.395, .005), (.158, .165, .112), 'chest', None, .05).ell((0, 1.24, -.005), (.142, .13, .108), 'spine', None, .07).ell((0, 1.395, .060), (.128, .075, .072), 'chest', None, .05).cone((-.135, 1.500, -.008), (.135, 1.500, -.008), .066, .066, 'chest', .05)
    bo.cone((0, 1.53, .0), (0, 1.625, .010), .074, .062, 'neck', .025)
    ca = Field(.004, 12, 4)             # what the cardigan has for shoulders, its sleeves pushed up over the elbow
    ca.cone((-.150, 1.500, -.014), (.150, 1.500, -.014), .080, .080, 'chest', .05).ell((0, 1.42, -.055), (.180, .135, .095), 'chest', None, .05)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .72 + h * .28
        ca.ell(a + V(s * .004, -.004, 0), (.082, .082, .082), 'arm' + n, None, .04).cone(a, f, .076, .064, 'arm' + n, .04).cone(f, m, .062, .058, 'fore' + n, .02)
        for t, q in ((.08, .069), (.18, .072), (.27, .068)): x = f * (1 - t) + h * t; ca.ell(x, (q, .020, q), 'fore' + n, np.stack(frame(h - f)[:2] + (frame(h - f)[2],), 1) @ rot(90), .018)
    hc, hR = V(0, 1.790, .045), rot(3, 0, 0); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .126)
    w = Field(.0035, 13, 7); head(w, hc, hR, .126, 'head', .15, k=.022)
    w.cone((0, 1.56, .0), (0, 1.69, .025), .050, .049, ('neck', 'head'), .03).cone(at(0, .10, .86), at(.0, -.30, 1.10), .015, .022, 'head', .012)
    for s in (-1, 1): w.ell(at(s * .78, -.12, .0), (.014, .036, .026), 'head', hR, .010); w.cone(at(s * .52, -.16, .62), at(s * .42, -.52, .56), .020, .016, 'head', .02)
    w.cone(at(-.24, -.72, .64), at(.24, -.72, .64), .021, .021, 'jaw', .015).ell(at(0, -.86, .50), (.048, .034, .046), 'jaw', None, .02)
    top = V(0, 1.985, -.050); crater(w, top, .036); w.cone((0, 1.90, -.045), top - UP * .008, .055, .040, 'head', .03)
    wax_runs(w, top, .036, ((40, .07), (98, .13), (150, .17), (212, .09), (262, .15), (318, .05)), thick=.017)
    w.cone(at(-.20, -.56, .82), at(.18, -.55, .84), .0055, .0055, 'head', .008, 1, True)
    for x, z, l in ((-.70, .38, .07), (.74, .30, .13)): strand(w, [at(x * .86, .50, z), at(x * 1.02, .05, z), at(x * .98, -.4, z - .05), at(x * .94, -.4, z - .10) - UP * l], .0155, ['head', 'head', ('head', 'neck')], .014)
    ar = Field(.002, 18, 8)             # chalk to the elbows
    for n in 'LR': f, h = jp['fore' + n], jp['hand' + n]; ar.cone(f * .80 + h * .20, f * .45 + h * .55, .046, .043, 'fore' + n, .03).cone(f * .45 + h * .55, h, .043, .029, 'fore' + n, .02)
    fist(ar, rf, d0, jp['handR'], 'handR', 1.12, .023, 0, .008); open_hand(ar, jp['handL'], V(-.28, .22, 1), V(-1, 0, -.2), 'handL', 'handL', 1.10, 1, .12, 1.0, .07, 0, .008)
    hr = Field(.004, 26, 6)             # grey, scraped back, and what is left of it on top with a pencil through it
    hr.ell(hc + (0, .035, -.022), (.112, .108, .116), 'head', None, .02).ell(hc + (0, -.030, .115), (.080, .108, .075), 'head', None, .02, 1, True).ell((0, 1.895, -.055), (.074, .046, .072), 'head', rot(-14), .012)
    for q in range(5): a = math.radians(-70 + q * 35); hr.cone(hc + (math.sin(a) * .100, .02, .035 - .06 * abs(math.sin(a))), hc + (math.sin(a) * .050, .098, -.060), .017, .015, 'head', .012)
    ft = Field(.002, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(ft, jp['foot' + n], n, .78, s)
    dust = lambda P, f, a, d: smooth(noise(P * (1, .5, 1), f, 31), .52, .85) * smooth(d, a, 0)
    ms = [mesh_field(w, 4300, b, wax_paint([None, DARK], PALEWAX, height=1.7, soot=(top + UP * .02, .07), seed=5), .0092, .022, (0, 1)), mesh_field(ar, 2700, b, wax_paint([(CHALK * .90, .92, 0, 0, .25)], height=1.0, seed=7), .0092, .02),
          mesh_field(bo, 760, b, wax_paint([cloth(WHITE * 1.1, .8)], height=1.5, seed=9), .014, .03), mesh_field(ft, 380, b, wax_paint([cloth(INK_DEEP * 1.6, .35)], height=.4, seed=6), .014, .03),
          mesh_field(hr, 1300, b, wax_paint([cloth(V(.215, .222, .240), .62, .3), cloth(HAIR * .15, .8)], height=1.6, seed=6), .0105, .02, (0, 1))]
    k = mesh_field(ca, 2100, b, wax_paint([cloth(GREY * 1.45, .95)], height=1.3, seed=8), .0125, .03); q = dust(k.P, 9, .20, np.minimum(np.linalg.norm(k.P - jp['foreR'], axis=1), np.linalg.norm(k.P - jp['foreL'], axis=1)))[:, None]; k.C = k.C * (1 - .8 * q) + CHALK * .8 * .8 * q; ms.append(k)
    sk = skirt.mesh(15, 52, b, sw, SLATE * 1.30, SLATE_DEEP * .6, ragged=.010, rough=.86, seed=6, trans=.06); y = sk.P[:, 1] + .07 * (noise(sk.P, 7, 12) - .5); wet_ = 1 - smooth(y, .10, .19)
    sk.C *= (1 - .55 * wet_)[:, None]; sk.M[:, 0] -= .45 * wet_; q = dust(sk.P, 8, .20, np.linalg.norm((sk.P - V(-.24, .90, .16)) * (1, .75, 1), axis=1))[:, None] * (sk.M[:, 3:4] > 0); sk.C = sk.C * (1 - q) + CHALK * .55 * q; ms.append(sk)     # where she wipes her hand
    card = Loft([(1.555, 0, -.004, .115, .092), (1.505, 0, -.008, .190, .108), (1.40, 0, .0, .200, .152), (1.24, 0, -.004, .182, .148), (1.10, 0, -.01, .196, .176), (.98, 0, -.01, .226, .212), (.83, 0, -.01, .258, .248)], 7, .028, 1.1)
    P, T = loft_panel(card, 15, 345, .84, 1.548, .012, 13, 34, lambda s, t: -.014 * t * (1 - abs(2 * s - 1)) + .006 * t * math.sin(23 * s)); k = sheet(P, T, sw, b, GREY * 1.35, .95, 7, .3, .08); rib = smooth(k.P[:, 1], .905, .885); k.C *= (1 - .45 * rib)[:, None]; ms.append(k)
    for a0, a1 in ((13, 21), (339, 347)): P, T = loft_panel(card, a0, a1, .835, 1.545, .022, 12, 3); ms.append(sheet(P, T, sw, b, GREY * .80, .95, 9, .2, .05, False))      # its edges
    for s in (1, -1):               # two pockets, one of them full of chalk
        P, T = loft_panel(card, s * 52 - 19, s * 52 + 19, .885, 1.015, .028, 4, 6); ms.append(sheet(P, T, sw, b, GREY * 1.05, .95, 11, .2, .05, False))
        if s < 0:
            for j, (x, l, cl) in enumerate(((-6, .05, CHALK), (3, .07, CHALK), (10, .04, RED * 1.4))): a = math.radians(-52 + x); cx, cz, rx, rz = card.at(1.02); q = V(math.sin(a) * (rx + .016), 1.0, cz + math.cos(a) * (rz + .016)); ms.append(hard(*tube([q, q + V(.004 * x / 6, l, .004)], [.0085, .0080], 5), sw, b, cl, .9))
    for y in np.linspace(1.52, 1.24, 6): ms.append(button(V(0, y, field_z(bo, 0, y, .4)), (0, .1, 1), 'chest' if y > 1.3 else 'spine', b, .0095, V(.35, .33, .30)))
    for s in (-1, 1): P, T = ribbon([V(s * .012, 1.578, .072), V(s * .055, 1.565, .070), V(s * .088, 1.575, .030), V(s * .095, 1.60, -.02)], .042, V(s * .4, .5, 1), 1); ms.append(hard(P, T, 'neck', b, WHITE * 1.25, .75))      # a round collar
    ms.append(hard(*lathe([(-.004, .021), (.006, .017), (.010, 0)], V(0, 1.572, .078), V(0, 1.572, .078) + V(0, .15, 1), 9), 'neck', b, SLATE * 2, .2, .3, wear=.1))
    # glasses on her nose and a chain to them; a pencil in the bun
    for s in (-1, 1):
        g = at(s * .35, -.04, 1.00); ms.append(hard(*tube([g + hR @ V(math.sin(a) * .029, math.cos(a) * .023, -.004 * abs(math.sin(a))) for a in np.linspace(0, 2 * math.pi, 13)], [.0040] * 13, 4, False), 'head', b, BRASS * 1.3, .25, .8))
        ms.append(hard(*tube([at(s * .58, .0, .98), at(s * .80, .02, .45), at(s * .82, .0, .02)], [.0035] * 3, 4), 'head', b, BRASS * 1.2, .3, .8))
    ms.append(hard(*tube([at(-.12, .0, 1.03), at(0, .06, 1.08), at(.12, .0, 1.03)], [.0038] * 3, 4), 'head', b, BRASS * 1.3, .25, .8))
    pc = V(0, 1.895, -.055); pd = unit(V(1, .18, -.25)); ms.append(hard(*tube([pc - pd * .125, pc + pd * .105], [.0075, .0075], 6), 'head', b, RED * 1.3, .5)); ms.append(hard(*tube([pc - pd * .150, pc - pd * .125], [.0015, .0072], 6), 'head', b, PALEWOOD, .7))
    o = jp['chain']; ms.append(hard(*lathe([(-.006, .0), (-.006, .024), (.006, .024), (.008, 0)], o + (0, -.12, .018), o + (0, -.12, .018) + V(0, .1, 1), 10), 'chain', b, BRASS * 1.1, .25, .85, wear=.2)); ms.append(hard(*tube([o + (-.095, .125, -.105), o + (-.062, .055, -.018), o + (-.03, -.03, .012), o + (0, -.095, .016), o + (.02, -.03, .012), o + (.035, .055, -.018), o + (.05, .125, -.105)], [.0032] * 7, 3), 'chain', b, BRASS, .3, .8))
    # the pointer
    ms.append(hard(*lathe([(-.19, .0), (-.185, .020), (-.16, .022), (-.15, .016), (.20, .0175), (STICK - .08, .0125), (STICK - .078, .017), (STICK - .012, .0155), (STICK, 0)], rf, rf + d0, 7), 'weapon', b, PALEWOOD * 1.1, .45, wear=.06))
    ms += register(b) + lantern(b, jp['lamp'])
    ms.append(wick(top + UP * .012, b, 'head', .062, .0095))
    rig.tips = {'tip': ('weapon', rf + d0 * STICK), 'lamp': ('lamp', jp['lamp'] - UP * .24)}; rig.loose = ('weapon', 'lamp', 'book', 'cover')
    return rig, Mesh.join(ms)


def register(b):
    """Boards, spine, pages; ten lines on the first page, a red margin, and nothing written against the last."""
    c = BOOK_AT + SHELF; hinge = c + V(.017, 0, .115); ms = []

    def box(at, s, bone, col, **k):
        P, T = boxmesh(c + V(*at), V(*s)); P = P if bone == 'book' else hinge + (P - hinge) @ rot(0, OPEN, 0).T; ms.append(hard(P, T, bone, b, col, **k))
    leather = V(.050, .092, .082); box((-.0155, 0, 0), (.0035, .165, .115), 'book', leather * 1.3, rough=.6, wear=.05); box((.0, 0, .113), (.0175, .165, .0045), 'book', V(.10, .026, .018), rough=.55, wear=.05); box((.0, 0, -.004), (.0125, .157, .108), 'book', V(.50, .44, .33), rough=.9)
    box((.0155, 0, 0), (.0035, .165, .115), 'cover', leather * 1.3, rough=.6, wear=.05); box((.0200, .055, .0), (.0012, .032, .062), 'cover', V(.48, .43, .33), rough=.9); box((.0117, 0, .002), (.0006, .157, .108), 'cover', V(.44, .39, .29), rough=.9)
    page = np.stack([V(0, 0, 1), V(0, 1, 0), V(1, 0, 0)], 1); page[:, 0] *= -1       # read with its back to her left: x runs from the spine to the edge
    ink = V(.03, .035, .06); p0 = c + V(.0132, 0, 0)
    ms.append(flat([(-.070, -.150), (-.070, .150)], .0045, p0, page, 'book', b, RED * 1.6)); rng = np.random.default_rng(4)
    for i in range(10):
        y = .125 - i * .0265; ms.append(flat([(-.055, y - .009), (.095, y - .009)], .0016, p0, page, 'book', b, SLATE * 2.6))
        pts = [(-.050 + j * .012, y + .0045 * (-1) ** j * rng.uniform(.5, 1.2)) for j in range(int(rng.integers(6, 10)))]; ms.append(flat(pts, .0038, p0, page, 'book', b, ink))
        if i < 9: ms.append(flat([(.078, y), (.083, y - .006), (.094, y + .009)], .0034, p0, page, 'book', b, RED * 1.2))
    P, T = ribbon([c + V(.002, .160, .08), c + V(.004, .0, .078), c + V(.003, -.172, .075), c + V(.006, -.225, .070)], .012, V(1, 0, 0), 1); ms.append(hard(P, T, 'book', b, RED * 1.5, .6))
    return ms


def lantern(b, o):
    """The landing lamp: a ring, a hood, a glass, and a flame that is one thing however many wicks it stands on."""
    q = lambda prof, col, n=12, **k: hard(*lathe([(-t, r) for t, r in prof], o, o + UP, n), 'lamp', b, col, **k); ms = []
    ms.append(hard(*tube([o + V(math.sin(a) * .050, -.050 + math.cos(a) * .050, 0) for a in np.linspace(0, 2 * math.pi, 13)], [.0095] * 13, 5, False), 'lamp', b, IRON * 1.4, .4, .7, wear=.15))
    ms.append(q([(.095, .0), (.095, .022), (.115, .030), (.125, .052), (.150, .062), (.175, .125), (.185, .122), (.185, .0)], V(.055, .075, .085), rough=.4, metal=.5, wear=.14)); ms.append(q([(.355, .0), (.355, .085), (.365, .112), (LAMP_LONG - .01, .118), (LAMP_LONG, .108), (LAMP_LONG, 0)], V(.055, .075, .085), rough=.4, metal=.5, wear=.14))
    g = q([(.184, .070), (.225, .088), (.300, .090), (.357, .074)], V(.95, .62, .25), 14, rough=.15, trans=1.0, split=80, var=.05); y = o[1] - g.P[:, 1]; g.M[:, 2] = .55 + .45 * smooth(np.abs(y - .28), .10, .0); ms.append(g)
    for i in range(6): a = i * math.pi / 3 + .3; d = V(math.sin(a), 0, math.cos(a)); ms.append(hard(*tube([o + d * .108 - UP * .180, o + d * .112 - UP * .270, o + d * .108 - UP * .362], [.0065] * 3, 4), 'lamp', b, IRON * 1.5, .4, .7, wear=.12))
    return ms
