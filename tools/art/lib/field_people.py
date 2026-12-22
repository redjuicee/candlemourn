"""The Long Field's people (docs/PLACES.md): the ones who went out to help, that August, and are still helping.

They burn like the abbey's dead and are wax like them, but they are dry: sacking, corduroy and straw, sun on one side of them for
eleven years. Each is a dark shape with one light part, told apart from above:
the Gleaner a bent back beside a pale full apron; the Crowman a black cross with straw at its ends; the Mower a pair of shoulders and a
long bright blade; Harvey a great straw disc over two bare arms.
"""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import DARK, LIMBS, legs, skirt_follow, head, wick, crater
from weir_rig import fist, open_hand, ribbon
from weir_people import strand, loft_panel, sheet
from field_rig import StrawRig, ScytheRig

BLUE, BLUE_DEEP, BLUE_PALE = V(.024, .040, .066), V(.008, .012, .020), V(.062, .088, .118)
RUST, RUST_DEEP = V(.120, .036, .014), V(.040, .015, .009)
BROWN, BROWN_DEEP, BLACK = V(.034, .022, .014), V(.012, .008, .006), V(.0125, .0110, .0115)
STRAW, STRAW_PALE, STRAW_OLD = V(.250, .155, .048), V(.430, .300, .115), V(.115, .070, .026)
SACK, LINEN = V(.330, .245, .135), V(.40, .34, .25)
POPPY, HIDE, ASH = V(.380, .020, .012), V(.074, .034, .014), V(.150, .098, .050)
STEEL, IRON = V(.42, .43, .44), V(.040, .036, .034)
DRY = (1.0, .97, .89)     # wax that has stood in the sun


def cloth(rgb, rough=.86, trans=.10):
    return (rgb, rough, 0, 0, trans)


def tuft(c, d, n, l, r, spread, bone, bones, seed=1, base=.04, cols=(STRAW_OLD, STRAW_PALE), droop=0.0, flat=None):
    """A bunch of stalks from c along d. Each is one long three-sided splinter, or two joints of one where it droops."""
    rng = np.random.default_rng(seed); c = np.asarray(c, float); x, y, d = frame(d); ms = []
    seg = 2 if droop else 1; P, N, C, T = [], [], [], []
    for i in range(n):
        a, q = rng.uniform(0, 2 * math.pi), math.sqrt((i + .5) / n)
        o = (x * math.cos(a) + y * math.sin(a))
        if flat is not None: o = unit(o - np.asarray(flat, float) * (o @ np.asarray(flat, float)) * .8)
        g = unit(d + o * spread * q); s = c + o * base * q - d * rng.uniform(0, .3) * l * .3
        ln = l * rng.uniform(.62, 1.12); ux, uy, _ = frame(g); k = len(P); w0 = rng.uniform(0, 2)
        col = cols[0] + (cols[1] - cols[0]) * rng.uniform(0, 1) ** .8
        for j in range(seg):
            t = j / seg; p = s + g * ln * t - UP * droop * ln * t * t
            for m in range(3):
                b = w0 + m * 2.0944; e = ux * math.cos(b) + uy * math.sin(b)
                P.append(p + e * r * (1 - .35 * t)); N.append(unit(e + o * .5 + UP * .25)); C.append(col * (.55 + .45 * (t + .2) if j == 0 else 1))
        P.append(s + g * ln - UP * droop * ln); N.append(unit(o * .5 + g + UP * .2)); C.append(col * 1.12)
        for j in range(seg - 1):
            for m in range(3):
                a0, a1 = k + j * 3 + m, k + j * 3 + (m + 1) % 3; T += [(a0, a1, a0 + 3), (a1, a1 + 3, a0 + 3)]
        for m in range(3): T.append((k + (seg - 1) * 3 + m, k + (seg - 1) * 3 + (m + 1) % 3, k + seg * 3))
    P, N, C, T = map(np.array, (P, N, C, T)); m = len(P)
    return Mesh(P, N, C, np.tile((.72, 0, 0, .25), (m, 1)), bone_weights(P, bone, bones), T)


def ears(c, d, n, l, spread, bone, bones, seed=1, col=STRAW_PALE, base=.04, r=.017):
    """Wheat: a stalk each, and a fat ear at the end of it."""
    rng = np.random.default_rng(seed); x, y, d = frame(d); ms = []
    for i in range(n):
        a = 2 * math.pi * (i * .382 + rng.uniform(-.1, .1)); q = math.sqrt((i + .5) / n); o = x * math.cos(a) + y * math.sin(a)
        g = unit(d + o * spread * q); s = np.asarray(c, float) + o * base * q; ln = l * rng.uniform(.75, 1.1)
        P, T = lathe([(-ln, .006), (-.02, .006), (.035, r), (.075, r * .85), (.135, 0)], s + g * ln, s + g * ln + g, 3)
        ms.append(hard(P, T, bone, bones, np.where((((P - s - g * ln) @ g) > -.01)[:, None], col * 1.05, STRAW), .7, seed=seed + i, trans=.2, split=60))
    return Mesh.join(ms)


def lay(solid, pts, off, rounds=5, fine=True):
    """Points moved on to the surface of `solid`, `off` metres above it, with one more between every two."""
    q = np.array(pts, float)
    if fine: q = np.array([p for i in range(len(q) - 1) for p in (q[i], (q[i] + q[i + 1]) / 2)] + [q[-1]])
    for _ in range(rounds): q -= field_grad(solid.d, q) * (solid.d(q) - off)[:, None]
    return list(q)


def poppy(c, n, r, bone, bones, seed=1):
    """Four petals and a black eye."""
    x, y, n = frame(n); c = np.asarray(c, float); P, T = [c - n * r * .2], []
    for i in range(8):
        a = i * math.pi / 4 + .2 * (i % 2); q = r * (1.0 if i % 2 else .94); P.append(c + (x * math.cos(a) + y * math.sin(a)) * q + n * r * (.42 if i % 2 else .06))
    for i in range(8): T.append((0, 1 + i, 1 + (i + 1) % 8))
    k = len(P); P += [c + n * r * .30] + [c + (x * math.cos(a) + y * math.sin(a)) * r * .24 - n * r * .05 for a in np.radians([0, 120, 240])]; T += [(k, k + 1, k + 2), (k, k + 2, k + 3), (k, k + 3, k + 1)]
    P, T = np.array(P), np.array(T); N = np.tile(n, (len(P), 1)) + unit(P - c + 1e-6) * .4
    col = np.array([POPPY * .5] + [POPPY * (1.15 if i % 2 else .85) for i in range(8)] + [BLACK] * 4)
    front = Mesh(P, unit(N), col, np.tile((.55, 0, 0, .5), (len(P), 1)), bone_weights(P, bone, bones), T)
    return Mesh.join([front, Mesh(P - n * .004, -unit(N), col * .7, front.M, front.W, T[:8][:, ::-1])])


def scythe(ms, b, rf, d0, bite, out, back, length, width, grips, s=1.0):
    """The shaft through his right fist along d0, the blade at the end of it along `bite`, its edge towards him. Returns the marks of it."""
    side = unit(np.cross(d0, bite)); e, a = rf + d0 * out, rf - d0 * back
    at = lambda t: rf + d0 * t + side * .030 * s * math.sin((t + back) / (out + back) * 2 * math.pi)     # bent as they grow
    ts = [-back, -back * .60, -.17, 0, .28, .62, out * .55, out * .8, out - .05]     # close together where he holds it: what two fists hide is cut away
    P, T = tube([at(t) for t in ts], np.array([.030, .034, .035, .035, .034, .033, .032, .031, .036]) * s, 6)
    ms.append(hard(P, T, 'weapon', b, ASH * 1.15, .55, wear=.08, var=.35))
    for g in grips:      # the two handles, where his hands are not
        q = at(g); P, T = tube([q, q + bite * -.05 * s + side * .02, q - bite * .19 * s + side * .035 * s], np.array([.026, .021, .026]) * s, 5); ms.append(hard(P, T, 'weapon', b, ASH * .7, .5, wear=.06))
        ms.append(hard(*lathe([(-.022, .040 * s), (.022, .040 * s)], q, q + d0, 6), 'weapon', b, IRON, .5, .6))
    for o in (.16, .07): ms.append(hard(*lathe([(-.03, .038 * s), (-.024, .048 * s), (.024, .048 * s), (.03, .038 * s)], e - d0 * o, e - d0 * o + d0, 7), 'weapon', b, IRON * 1.2, .5, .6, wear=.1))
    n = 11; P, C = [], []
    for i in range(n):   # spine above, spine below, edge: three points at every step of it
        t = i / (n - 1); c = e + bite * (length * (t - .06)) - d0 * (length * .30 * t ** 2.0 - length * .06 * math.sin(math.pi * min(1, t * 1.3)))
        w = width * (1.0 if t > .12 else .55 + 3.7 * t) * (1 - t ** 2.6) + .004; dirn = unit(-d0 + bite * -.45 * t)
        P += [c + side * .013 * s * (1 - .7 * t), c - side * .013 * s * (1 - .7 * t), c + dirn * w]; C += [IRON * 1.6, IRON * 1.6, STEEL * 1.7]
        P += [c + dirn * w * .35 + side * .006, c + dirn * w * .35 - side * .006]; C += [STEEL * .95 + RUST * .12] * 2
    P, C, T = np.array(P), np.array(C), []
    for i in range(n - 1):
        k, m = i * 5, i * 5 + 5
        for u, v in ((0, 3), (3, 2), (2, 4), (4, 1), (1, 0)): T += [(k + u, k + v, m + u), (k + v, m + v, m + u)]
    T += [(0, 1, 3), (1, 4, 3), (3, 4, 2)]
    old, N, T2 = geo_normals(P, np.array(T), 40); Pn = P[old]; c = P.mean(0)
    if (np.cross(P[np.array(T)][:, 1] - P[np.array(T)][:, 0], P[np.array(T)][:, 2] - P[np.array(T)][:, 0]) * (P[np.array(T)].mean(1) - c)).sum() < 0: N, T2 = -N, T2[:, ::-1]
    nz = noise(Pn, 16, 5); Cn = C[old] * (.8 + .4 * nz)[:, None]
    ms.append(Mesh(Pn, N, Cn, np.stack([.28 + .3 * nz, np.full(len(Pn), .35), np.zeros(len(Pn)), np.zeros(len(Pn))], 1), bone_weights(Pn, 'weapon', b), T2))
    return e, a, e + bite * length * .9 - d0 * length * .27


def trousers(f, jp, r, k=.05, mat=0, gather=True):
    """Two legs of corduroy, tied below the knee."""
    for n in 'LR':
        h, q, a = jp['leg' + n], jp['shin' + n], jp['foot' + n]; tie = q * .80 + a * .20
        f.cone(h, h * .4 + q * .6, r, r * .90, 'leg' + n, k, mat).cone(h * .4 + q * .6, q, r * .90, r * .82, 'leg' + n, k, mat)
        f.cone(q, tie, r * .84, r * .62, 'shin' + n, k, mat).cone(tie - UP * .03, q * .45 + a * .55, r * .74, r * .74, 'shin' + n, .02, mat).cone(q * .45 + a * .55, a + UP * .06, r * .74, r * .60, 'shin' + n, k, mat)


def boot(f, a, n, s, side, mat=0):
    f.ell(a + V(side * .008, -.040 * s, .085 * s), V(.092, .070, .185) * s, 'foot' + n, None, .05, mat).cone(a + (0, .10 * s, -.01), a + (0, -.01, -.01), .090 * s, .085 * s, ('shin' + n, 'foot' + n), .04, mat)
    f.box(a + V(side * .008, -.095 * s, .055 * s), V(.074, .020, .168) * s, 'foot' + n, None, .02, .01, mat)


# ---------------------------------------------------------------- the Gleaner

def gleaner():
    """Whatever the others leave is hers by right. Nobody has ever told her what happens when they leave nothing."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .78, -.18)), ('spine', 'hips', (0, .87, -.10)), ('chest', 'spine', (0, .97, .06)),
         ('neck', 'chest', (0, 1.00, .28)), ('head', 'neck', (0, .985, .37)), ('flame', 'head', (0, 1.225, .40)), ('tails', 'head', (0, 1.04, .30)),
         ('armR', 'chest', (-.20, .95, .20)), ('foreR', 'armR', (-.33, .67, .20)), ('handR', 'foreR', (-.27, .42, .42)), ('fingR', 'handR', (-.265, .335, .475)),
         ('armL', 'chest', (.20, .95, .20)), ('foreL', 'armL', (.45, .80, .10)), ('handL', 'foreL', (.34, .83, .34)),
         *legs((.10, .74, -.17), (.135, .42, -.02), (.135, .085, -.12)),
         ('sack', 'handL', (.29, .84, .32)), ('skirtF', 'hips', (0, .74, -.06)), ('skirtB', 'hips', (0, .74, -.30))]
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, .1, -.5)), handL=Limb('armL', 'foreL', 'handL', (1, .1, -.5))),
              [Spring('sack', (.04, -.24, -.18), 90, .6, 6, 30), Spring('tails', (0, -.05, -.20), 60, .5, 6, 45)],
              skirt_follow(.75, back=.6, limit=55), {}, {'footL': V(.135, 0, .0), 'footR': V(-.135, 0, .0)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    skirt = Loft([(.90, 0, -.13, .13, .12), (.84, 0, -.16, .205, .185), (.74, 0, -.18, .245, .235), (.55, 0, -.16, .275, .270), (.33, 0, -.14, .315, .310)], 7, .075, .4)

    def sw(P):
        t = smooth(P[:, 2], -.30, -.04); u = 1 - smooth(P[:, 1], .68, .80); return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': 1 - u}
    bo = Field(.011, 8, 3)     # the back: round, and higher than her head
    bo.ell((0, .905, -.10), (.205, .150, .185), 'spine', rot(-24), .06).ell((0, .985, .08), (.235, .140, .220), 'chest', rot(-6), .07).cone((-.15, .985, .20), (.15, .985, .20), .085, .085, 'chest', .06)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        bo.cone(a, f, .080, .066, 'arm' + n, .05).cone(f, f * .72 + h * .28, .070, .072, 'fore' + n, .03)
    hc, hR = V(0, 1.005, .455), rot(30, 0, 5)
    k = Field(.004, 10, 2)     # kerchief, tied behind
    k.ell(hc + (0, .025, -.030), (.128, .122, .135), 'head', hR, .02).cone(hc + (0, .0, -.12), hc + (0, .005, -.165), .05, .035, 'head', .03)
    k.cone(hc + (0, .0, -.155), hc + (-.075, -.035, -.30), .034, .012, 'tails', .01).cone(hc + (0, .0, -.155), hc + (.085, -.02, -.28), .034, .012, 'tails', .01)
    k.ell(hc + (0, -.055, .075), (.095, .11, .085), 'head', hR, .015, 1, True)
    w = Field(.004, 12, 4)
    head(w, hc + (0, -.012, .018), hR, .112, mouth=1.0); w.cone((0, .97, .24), (0, .97, .38), .058, .056, ('chest', 'head'), .04)
    top = V(0, 1.150, .405); crater(w, top, .040); w.ell(top - (0, .022, 0), (.085, .045, .085), 'head', None, .03)
    for q, l in ((20, .05), (75, .13), (125, .17), (172, .12), (222, .19), (285, .14), (335, .07)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * .035, top + d * .105 - UP * .035, top + d * .138 - UP * (.04 + l)], .024, ['head'], .018)
    f, h = jp['foreR'], jp['handR']; w.cone(f * .74 + h * .26, h, .050, .031, 'foreR', .02); open_hand(w, h, unit(V(.05, -.8, .55)), V(.35, -.4, -.75), 'handR', 'fingR', 1.25, -1, .32, 1.15, .22, 0, .008)
    f, h = jp['foreL'], jp['handL']; w.cone(f * .74 + h * .26, h, .050, .032, 'foreL', .02); fist(w, h + V(-.045, -.015, .045), V(.55, -.2, .8), h, 'handL', 1.15, .030, 0)
    ft = Field()
    for n in 'LR': ft.cone(jp['shin' + n] + UP * .05, jp['foot' + n], .055, .042, 'shin' + n, .03, 1).ell(jp['foot' + n] + (0, -.035, .065), (.056, .048, .120), 'foot' + n, None, .03)
    sk = Field(.007, 8, 5)     # her apron, gathered up and as full as it goes
    c = V(.335, .64, .12)
    sk.ell(c, (.195, .205, .215), 'sack', rot(0, 20, 8), .05).ell(c + (-.05, -.10, .03), (.150, .125, .165), 'sack', None, .06).cone(c + (-.02, .12, .06), V(.285, .835, .285), .125, .050, 'sack', .05).cone(V(.285, .835, .285), V(.275, .885, .365), .046, .085, 'sack', .02)
    sk.cone(c + (-.05, .13, -.06), V(.10, .845, -.10), .085, .060, ('sack', 'hips'), .05)
    ms = [mesh_field(w, 1000, b, wax_paint([None, DARK], DRY, height=1.1, soot=(top + UP * .02, .07), seed=2), .0115, .022, (0, 1)),
          mesh_field(bo, 430, b, wax_paint([cloth(BLUE * 1.5)], height=1.0, seed=3), .016, .035),
          mesh_field(k, 190, b, wax_paint([cloth(RUST * 1.05, .8), (V(.01, .006, .005), .9, 0, 0, 0)], height=1.0, seed=4), .0125, .02, (0, 1)),
          mesh_field(sk, 260, b, wax_paint([cloth(SACK * 1.15, .9, .2)], height=.7, seed=6), .016, .03),
          mesh_field(ft, 110, b, wax_paint([cloth(BROWN, .7), cloth(BROWN * 1.6)], height=.5, seed=5), .015, .02, (0, 1)),
          skirt.mesh(7, 18, b, sw, BLUE * 1.55, BLUE_DEEP * .6, ragged=.09, rough=.88, seed=6, fade_in=.3, trans=.12, lip=False, tears=((200, 22, .10),)),
          *shawl(Both(bo, skirt), b),
          ears((.275, .875, .36), (-.18, .55, .85), 5, .15, .75, 'sack', b, 3), tuft((.275, .87, .355), (-.15, .5, .85), 12, .20, .009, .8, 'sack', b, 5, .045)]
    ms.append(wick(top + UP * .012, b, 'head', .065, .010))
    return rig, Mesh.join(ms)


def shawl(solid, b):
    """Crossed over behind: two lines on a back that is otherwise all one thing."""
    out = []
    for pts, w, c in (([(-.20, 1.05, .24), (-.17, 1.10, .10), (-.06, 1.06, -.08), (.07, .98, -.24)], .115, BLUE_PALE), ([(.20, 1.05, .24), (.17, 1.10, .10), (.05, 1.06, -.08), (-.09, .97, -.25)], .115, BLUE_PALE * .85)):
        P, T = ribbon(lay(solid, pts, .014), w, lambda p: field_grad(solid.d, np.asarray(p, float)[None])[0], .6); out.append(hard(P, T, lambda P: {'chest': smooth(P[:, 2], -.08, .06), 'spine': 1 - smooth(P[:, 2], -.08, .06)}, b, c, .88, var=.35))
    return out


# ---------------------------------------------------------------- the Crowman

def crowman():
    """They dressed the pole in his coat the week after, because it was a good coat. Nobody asked what he thought of it."""
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.00, 0)), ('spine', 'hips', (0, 1.14, 0)), ('chest', 'spine', (0, 1.34, 0)),
         ('neck', 'chest', (0, 1.60, .02)), ('head', 'neck', (0, 1.66, .035)), ('hat', 'head', (0, 1.90, .02)), ('flame', 'head', (0, 2.215, .0)),
         ('armR', 'chest', (-.20, 1.51, -.01)), ('foreR', 'armR', (-.52, 1.485, -.03)), ('handR', 'foreR', (-.815, 1.46, .0)), ('fingR', 'handR', (-.94, 1.44, .01)),
         ('armL', 'chest', (.20, 1.51, -.01)), ('foreL', 'armL', (.52, 1.485, -.03)), ('handL', 'foreL', (.815, 1.46, .0)),
         ('legL', 'hips', (.095, .98, .02)), ('legR', 'hips', (-.095, .98, .02)), ('shinL', 'legL', (.115, .60, .05)), ('shinR', 'legR', (-.115, .62, .05)),
         ('pole', 'hips', (0, .72, -.07)), ('tailF', 'hips', (0, 1.0, .10)), ('tailB', 'hips', (0, 1.0, -.12)), ('cuffR', 'foreR', (-.66, 1.45, -.02)), ('cuffL', 'foreL', (.66, 1.45, -.02)), ('hay', 'hips', (0, .92, .02))]
    rig = StrawRig(J, {}, [Spring('shinL', (0, -.30, 0), 30, .8, 3, 60), Spring('shinR', (0, -.30, 0), 30, .8, 3, 60), Spring('tailF', (0, -.40, .08), 70, .6, 5, 28), Spring('tailB', (0, -.42, -.10), 55, .6, 4, 40),
                         Spring('cuffR', (0, -.20, 0), 40, 1.0, 5, 60), Spring('cuffL', (0, -.20, 0), 40, 1.0, 5, 60)], None, {}, {'pole': V(0, 0, -.07)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    coat = Loft([(1.63, 0, .0, .085, .085), (1.56, 0, -.01, .215, .135), (1.42, 0, .0, .235, .165), (1.20, 0, .0, .195, .155), (1.06, 0, .0, .190, .155), (.86, 0, .0, .255, .215), (.50, 0, -.02, .365, .330)], 7, .07, .4)

    def cw(P):
        y, z = P[:, 1], P[:, 2]; t = smooth(z, -.12, .12); u = 1 - smooth(y, .92, 1.06); v = 1 - smooth(y, 1.12, 1.36); return {'tailF': t * u, 'tailB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}
    sl = Field(.007, 9, 2)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; m = f * .30 + h * .70
        sl.ell(a + (s * .0, .0, 0), (.105, .095, .10), 'arm' + n, None, .05).cone(a, f, .085, .076, 'arm' + n, .05).cone(f, m, .078, .092, 'fore' + n, .04)
    sl.ell((0, 1.545, -.02), (.19, .09, .12), 'chest', None, .06)
    lg = Field(.006, 9, 6)
    for s, n in ((1, 'L'), (-1, 'R')):
        h, q = jp['leg' + n], jp['shin' + n]; lg.cone(h, q, .088, .078, 'leg' + n, .04).cone(q, q + V(s * .005, -.20 - .06 * (s > 0), .0), .078, .074, 'shin' + n, .04)
    hc, hR = V(0, 1.775, .060), rot(4, 0, 0)
    fc = Field(.005, 11, 5)     # a flour sack, filled, tied, and a face let into it
    fc.ell(hc + (0, .02, -.02), (.140, .165, .145), 'head', hR, .03).ell(hc + (0, -.07, .015), (.120, .095, .120), 'head', hR, .05).cone(hc + (0, -.12, -.01), hc + (0, -.185, -.03), .075, .055, 'neck', .03).cone(hc + (0, -.185, -.03), hc + (0, -.225, -.03), .050, .095, 'neck', .015)
    for s, r in ((-1, .040), (1, .035)): fc.ell(hc + V(s * .056, .020, .128), (r, r * 1.25, .05), 'head', rot(0, 0, s * 12), .012, 1, True)
    fc.cone(hc + (-.062, -.082, .135), hc + (.0, -.098, .148), .013, .016, 'head', .008, 1, True).cone(hc + (.0, -.098, .148), hc + (.066, -.074, .132), .016, .012, 'head', .008, 1, True)
    fc.cone(hc + (0, .0, .125), hc + (.005, -.045, .142), .020, .026, 'head', .03)
    w = Field(.004, 12, 7)      # what came down over it from the candle, and one hand that is not straw
    top = V(0, 2.140, .0); crater(w, top, .044); w.cone((0, 1.98, .005), top - UP * .01, .075, .050, 'head', .03)
    for q, l in ((15, .02), (70, .05), (130, .06), (180, .03), (230, .07), (300, .05)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * .035, top + d * .085 - UP * .06, top + d * .105 - UP * (.10 + l)], .026, ['head'], .018)
    for pts in ([(.035, 1.93, .175), (.050, 1.835, .205), (.058, 1.755, .205), (.052, 1.62, .200)], [(.085, 1.93, .13), (.115, 1.80, .165), (.120, 1.66, .165)], [(-.02, 1.93, .175), (-.012, 1.80, .222), (-.006, 1.735, .228)], [(-.11, 1.93, .08), (-.142, 1.80, .10), (-.140, 1.70, .10)]): strand(w, [V(*p) for p in pts], .027, ['head'], .022)
    h = jp['handR']; w.cone(h + (.12, .003, -.015), h, .036, .032, 'foreR', .02); open_hand(w, h, V(-1, -.12, .10), V(.0, -1, .25), 'handR', 'fingR', 1.35, 1, .22, 1.25, .30, 0, .008)
    hat = Field(.004, 10, 8); c0 = V(0, 1.945, -.005); cR = rot(-17, 0, 7)     # wide and black, the crown stove in where the candle came up
    hat.rev(c0, [(.115, .005, .016), (.20, -.004, .013), (.285, -.022, .012)], 'hat', cR, .02).rev(c0 + cR @ V(0, .06, 0), [(.132, -.055, .017), (.128, .035, .016), (.112, .085, .016)], 'hat', cR, .02)
    hat.ell(c0 + cR @ V(.27, -.035, .05), (.06, .035, .13), 'hat', cR @ rot(0, 0, -38), .03)
    ms = [mesh_field(w, 1050, b, wax_paint([None], DRY, height=2.0, soot=(top + UP * .02, .08), seed=2), .0125, .022),
          mesh_field(fc, 640, b, wax_paint([cloth(SACK * 1.5, .92, .2), DARK], height=1.2, seed=3), .0125, .025, (0, 1), .008),
          mesh_field(sl, 480, b, wax_paint([cloth(BLACK * 1.8)], height=1.8, seed=4), .017, .035),
          mesh_field(lg, 240, b, wax_paint([cloth(RUST_DEEP * 1.25)], height=1.2, seed=5), .018, .035),
          mesh_field(hat, 560, b, wax_paint([cloth(BLACK * 1.5, .7)], height=1.8, seed=6), .0125, .02),
          coat.mesh(10, 26, b, cw, BLACK * 2.3, BLACK * .4, ragged=.16, rough=.85, seed=11, fade_in=.35, trans=.1, tears=((5, 20, .34), (183, 16, .30), (100, 14, .16), (262, 14, .12)))]
    # his lapels, turned back, and a madder waistcoat behind them, one button left
    P, T = loft_panel(coat, -20, 20, 1.10, 1.56, .012, 5, 4); ms.append(sheet(P, T, 'chest', b, RUST * .9, .8, 8, .3, .1, False))
    for s in (-1, 1): P, T = ribbon([V(s * .075, 1.585, .125), V(s * .115, 1.47, .175), V(s * .085, 1.33, .180), V(s * .03, 1.20, .168)], .075, V(s * .2, .1, 1)); ms.append(hard(P, T, 'chest', b, BLACK * 3.2, .8))
    P, T = lathe([(-.008, 0), (-.008, .017), (.008, .017), (.010, 0)], V(.01, 1.36, .180), V(.01, 1.36, .180) + V(0, .1, 1), 6); ms.append(hard(P, T, 'chest', b, V(.30, .20, .07), .35, .7))
    ms.append(hard(*tube([V(math.sin(a) * .082, 1.595, .025 + math.cos(a) * .082) for a in np.linspace(0, 2 * math.pi, 9)], [.018] * 9, 4, False), 'neck', b, STRAW_OLD * .8, .8))
    ms.append(hard(*tube([V(math.sin(a) * .172, 1.055 + .01 * math.sin(2 * a), math.cos(a) * .150) * (1.15, 1, 1.15) for a in np.linspace(0, 2 * math.pi, 13)], [.019] * 13, 4, False), 'hips', b, STRAW_OLD * 1.2, .8))
    # the pole, and the one across
    ms.append(hard(*tube([V(0, 0, -.07), V(.004, .10, -.07), V(-.01, .55, -.072), V(.006, 1.1, -.070)], [.008, .036, .042, .040], 6), lambda P: {'pole': np.ones(len(P))}, b, ASH * .8, .7, var=.4))
    ms.append(hard(*tube([V(.60, 1.480, -.02), V(1.055, 1.445, .0)], [.028, .024], 5), 'foreL', b, ASH * .8, .7))
    # straw at every end of him
    tl = lambda c, d, n, l, sp, bn, sd, dr=0.0, bs=.045, r=.0105: ms.append(tuft(c, d, n, l, r, sp, bn, b, sd, bs, droop=dr))
    L_, R_ = jp['handL'], jp['handR']
    tl(L_ - (.07, .0, .0), (1, -.10, .05), 40, .31, .62, 'handL', 3, .12, .055, .0115); tl(R_ + (.14, .01, -.02), (-1, -.05, .0), 22, .17, .75, 'foreR', 4, 0, .06)
    tl((.60, 1.43, -.02), (.1, -1, 0), 8, .22, .5, 'cuffL', 5); tl((-.62, 1.43, -.02), (-.1, -1, 0), 7, .20, .5, 'cuffR', 6)
    tl((0, 1.60, .02), (0, -.15, 1), 16, .19, 1.0, 'chest', 7, .3, .07); tl((0, 1.61, -.04), (0, .0, -1), 14, .17, 1.1, 'chest', 8, .3, .06)
    for s, n in ((1, 'L'), (-1, 'R')): e = jp['shin' + n] + V(s * .005, -.16 - .06 * (s > 0), 0); tl(e, (0, -1, .1), 13, .22, .55, 'shin' + n, 9 + s, 0, .05)
    tl((0, .84, -.05), (0, -1, 0), 26, .36, .45, 'hay', 12, 0, .11); tl(hc + (0, .14, -.03), (0, .2, -1), 9, .15, 1.0, 'head', 13, .5, .09)
    ms.append(poppy(c0 + cR @ V(-.105, .035, .110), unit(V(-.65, .30, .75)), .052, 'hat', b))
    ms.append(wick(top + UP * .012, b, 'head', .07, .011))
    rig.loose = ('hat',)
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- the Mower

M_OUT, M_BACK = 1.62, .62     # metres of scythe before and behind his right fist


def mower():
    """Paid by the acre. He has cut the same one four thousand times and keeps the count."""
    rf, lf = V(-.40, 1.22, .45), V(.16, 1.32, .50); d0 = unit(lf - rf)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.14, -.05)), ('spine', 'hips', (0, 1.32, -.05)), ('chest', 'spine', (0, 1.58, -.03)),
         ('neck', 'chest', (0, 1.93, .06)), ('head', 'neck', (0, 2.01, .13)), ('flame', 'head', (0, 2.475, .07)),
         ('armR', 'chest', (-.41, 1.82, .0)), ('foreR', 'armR', (-.60, 1.46, .02)), ('handR', 'foreR', (-.45, 1.23, .35)), ('weapon', 'handR', rf),
         ('armL', 'chest', (.41, 1.82, .0)), ('foreL', 'armL', (.57, 1.45, .04)), ('handL', 'foreL', (.24, 1.32, .40)),
         *legs((.18, 1.08, -.04), (.21, .61, .05), (.225, .13, -.04)),
         ('apron', 'hips', (0, 1.14, .30)), ('horn', 'hips', (-.33, 1.16, -.16)), ('scarf', 'chest', (.05, 1.90, -.19))]
    side = unit(np.cross(d0, UP)); bite = np.cross(side, d0) * -1
    rig = ScytheRig(J, {'R': (rf, d0), 'L': (lf, d0)}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.4, -.7)), handL=Limb('armL', 'foreL', 'handL', (1, -.4, -.7))),
                  [Spring('horn', (0, -.24, 0), 0, 1.0, 3, 50), Spring('scarf', (.02, -.24, -.08), 50, .6, 5, 40)], apron_follow(.75), {'weapon': d0, 'bite': bite}, {'footL': V(.235, 0, .17), 'footR': V(-.235, 0, .17)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    sh = Field(.013, 7, 3)       # shirt: all shoulders, and a back like a door
    sh.ell((0, 1.66, -.05), (.44, .29, .285), 'chest', None, .06).ell((0, 1.40, -.02), (.355, .26, .275), 'spine', None, .08).ell((0, 1.20, -.02), (.330, .17, .270), 'hips', None, .06).ell((0, 1.32, .14), (.27, .22, .19), 'spine', None, .08)
    sh.cone((-.33, 1.84, -.02), (.33, 1.84, -.02), .165, .165, 'chest', .08).cone((0, 1.90, .0), (0, 1.98, .05), .17, .14, 'chest', .06)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        sh.ell(a + (s * .02, .0, 0), (.185, .18, .175), 'arm' + n, None, .06).cone(a, a * .2 + f * .8, .172, .150, 'arm' + n, .05).cone(a * .34 + f * .66, a * .14 + f * .86, .158, .160, 'arm' + n, .012)
    tr = Field(.007, 8, 4); trousers(tr, jp, .165, .06); tr.ell((0, 1.10, -.04), (.30, .16, .25), 'hips', None, .08)
    bt = Field(.003, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, 1.28, s)
    w = Field(.006, 10, 8)
    hc, hR = V(0, 2.135, .150), rot(16, 0, -5)
    head(w, hc, hR, .185, 'head', .9, k=.035); w.cone((0, 1.88, .02), (0, 2.05, .11), .150, .135, ('chest', 'head'), .06); w.ell(hc + (0, -.115, .05), (.135, .075, .11), 'head', None, .05)   # a neck like a gatepost, and a jaw to match
    top = V(0, 2.395, .070); crater(w, top, .058); w.ell(top - (0, .05, 0), (.125, .075, .125), 'head', None, .05)
    for q, l in ((12, .10), (52, .22), (95, .30), (140, .36), (180, .30), (218, .40), (262, .28), (312, .24)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); o = V(0, 0, .035)
        strand(w, [top + d * .05, top + d * .145 - UP * .06 + o * .3, top + d * .196 - UP * (.09 + l * .5) + o, top + d * .200 - UP * (.10 + l) + o], .038, ['head'], .03)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; e = unit(h - f)
        w.cone(a * .2 + f * .8, f, .118, .112, 'arm' + n, .03).cone(f, f * .62 + h * .38, .112, .110, 'fore' + n, .04).cone(f * .62 + h * .38, h, .108, .064, 'fore' + n, .04)
    hands = Field(.003, 14, 8); fist(hands, rf, d0, jp['handR'], 'handR', 2.0, .040, 0, .016); fist(hands, lf, d0, jp['handL'], 'handL', 2.0, .040, 0, .016)
    ms = [mesh_field(w, 1900, b, wax_paint([None, DARK], DRY, seed=10, height=2.2, soot=(top + UP * .02, .11)), .0185, .04, (0, 1)),
          mesh_field(hands, 1250, b, wax_paint([None], DRY, seed=7, height=1.2), .0145, .02),
          mesh_field(sh, 1250, b, wax_paint([cloth(BLUE * 1.45)], seed=9, height=2.0), .024, .05),
          mesh_field(tr, 760, b, wax_paint([cloth(BROWN * 1.15)], seed=8, height=1.4), .024, .045),
          mesh_field(bt, 420, b, wax_paint([cloth(BROWN_DEEP * 1.4, .6)], seed=6, height=.8), .021, .03)]
    # the apron: a whole hide, worn pale where the snath rubs
    body = Loft([(1.80, 0, .0, .30, .265), (1.62, 0, .0, .37, .30), (1.35, 0, .01, .37, .335), (1.14, 0, .02, .36, .335), (.92, 0, .04, .40, .345), (.52, 0, .06, .43, .365)], 1, 0)
    aw = lambda P: {'apron': 1 - smooth(P[:, 1], .98, 1.20), 'hips': smooth(P[:, 1], .98, 1.20) * (1 - smooth(P[:, 1], 1.25, 1.42)), 'chest': smooth(P[:, 1], 1.25, 1.42)}
    P, T = loft_panel(body, -64, 64, .52, 1.24, .030, 7, 10, lambda s, t: .10 * t * (2 * s - 1) ** 2 + .02 * t * math.sin(11 * s)); A = sheet(P, T, aw, b, HIDE * 1.5, .5, 7, .3, .05, True, .4); ms.append(A)
    P, T = loft_panel(body, -36, 36, 1.22, 1.74, .040, 5, 6); A = sheet(P, T, aw, b, HIDE * 1.65, .5, 8, .3, .05, False); ms.append(A)
    for s in (-1, 1): P, T = ribbon(lay(sh, [V(s * .20, 1.70, .30), V(s * .235, 1.93, .16), V(s * .20, 1.99, -.05), V(s * .10, 1.86, -.27), V(s * -.10, 1.55, -.345), V(s * -.26, 1.26, -.24)], .018), .062, lambda p: field_grad(sh.d, np.asarray(p, float)[None])[0], 1); ms.append(hard(P, T, 'chest', b, HIDE * 1.1, .5))
    ms.append(hard(*tube(lay(sh, [V(math.sin(a) * .36, 1.225 + .012 * math.sin(3 * a), -.005 + math.cos(a) * .34) for a in np.linspace(0, 2 * math.pi, 17)], .022, 5, False), [.030] * 17, 4, False), 'hips', b, HIDE * .55, .5))
    # poppy red round his neck, the only thing on him anybody chose
    nk = [V(math.sin(a) * .178, 1.955 + .030 * math.cos(a + 3.14) + .010 * math.sin(3 * a), .055 + math.cos(a) * .170) for a in np.linspace(0, 2 * math.pi, 13)]
    ms.append(hard(*tube(nk, [.040] * 13, 5, False), 'chest', b, POPPY * .62, .8, var=.35))
    P, T = ribbon([V(.02, 1.955, -.125), V(.05, 1.93, -.235), V(.08, 1.82, -.355), V(.09, 1.68, -.400)], .14, V(0, .5, -1), .1); ms.append(hard(P, T, lambda P: {'scarf': 1 - smooth(P[:, 1], 1.86, 1.93), 'chest': smooth(P[:, 1], 1.86, 1.93)}, b, POPPY * .55, .8, var=.35))
    o = jp['horn']; ms.append(hard(*lathe([(-.30, .0), (-.29, .030), (-.12, .058), (.02, .066), (.02, .05), (.0, .0)], o, o + UP, 7), 'horn', b, V(.16, .115, .07), .35, wear=.1)); ms.append(hard(*tube([o - UP * .05, o + V(.012, .10, 0)], [.030, .022], 4), 'horn', b, V(.12, .13, .14), .8))   # the stone in its horn
    for n in 'LR':    # tied with straw below the knee
        c = jp['shin' + n] * .80 + jp['foot' + n] * .20; ms.append(hard(*tube([c + V(math.sin(a) * .118, 0, math.cos(a) * .118) for a in np.linspace(0, 2 * math.pi, 9)], [.020] * 9, 4, False), 'shin' + n, b, STRAW, .8)); ms.append(tuft(c + V((1 if n == 'L' else -1) * .12, 0, .02), ((1 if n == 'L' else -1), -.7, .2), 6, .17, .010, .5, 'shin' + n, b, 5, .015))
    e, a, tip = scythe(ms, b, rf, d0, bite, M_OUT, M_BACK, 1.05, .150, (-.10, -.66 + .12), 1.2)
    ms.append(ears(hc + (.075, -.155, .16), (.55, -.25, .8), 1, .16, 0, 'head', b, 4, STRAW_PALE, 0, .020))    # and one stalk to chew
    ms.append(wick(top + UP * .015, b, 'head', .085, .015))
    rig.tips = {'blade': ('weapon', e), 'point': ('weapon', tip), 'butt': ('weapon', a)}
    rig.loose = ('weapon',)
    return rig, Mesh.join(ms)


def apron_follow(gain):
    """An apron that is pushed by whichever thigh is in front."""
    def f(rig, L, D, G, P, ch):
        gh = G[rig.i('hips')]; m = 0
        for n in 'LR':
            d = gh.T @ (P[rig.i('shin' + n)] - P[rig.i('leg' + n)]); r = rig.rest[rig.i('shin' + n)] - rig.rest[rig.i('leg' + n)]
            m = max(m, math.degrees(math.atan2(d[2], -d[1]) - math.atan2(r[2], -r[1])))
        L[rig.i('apron')] = rot(-min(75, m) * gain)
    return f


# ---------------------------------------------------------------- Harvey Tull

H_OUT, H_BACK = 1.95, .70


def harvey():
    """A tenant of forty acres. He put the hat on to go out, and has not been in since to take it off."""
    rf, lf = V(-.39, 1.30, .50), V(.14, 1.42, .55); d0 = unit(lf - rf)
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.33, -.12)), ('spine', 'hips', (0, 1.52, -.13)), ('chest', 'spine', (0, 1.80, -.05)),
         ('neck', 'chest', (0, 2.13, .13)), ('head', 'neck', (0, 2.20, .23)), ('flame', 'head', (0, 2.79, .20)), ('jaw', 'head', (0, 2.275, .285)), ('cap', 'head', (0, 2.47, .225)),
         ('armR', 'chest', (-.35, 2.02, .04)), ('foreR', 'armR', (-.55, 1.60, .0)), ('handR', 'foreR', (-.44, 1.32, .38)), ('weapon', 'handR', rf), ('fingR', 'handR', (-.40, 1.31, .50)),
         ('armL', 'chest', (.35, 2.02, .04)), ('foreL', 'armL', (.53, 1.60, .02)), ('handL', 'foreL', (.23, 1.42, .44)), ('fingL', 'handL', (.18, 1.42, .55)),
         *legs((.145, 1.27, -.11), (.175, .70, .04), (.19, .135, -.09)),
         ('hemF', 'hips', (0, 1.30, .08)), ('hemB', 'hips', (0, 1.30, -.30)), ('rag', 'hips', (-.17, 1.30, -.31)), ('beard', 'jaw', (0, 2.19, .37))]
    side = unit(np.cross(d0, UP)); bite = np.cross(side, d0) * -1
    rig = ScytheRig(J, {'R': (rf, d0), 'L': (lf, d0)}, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-1, -.5, -.6)), handL=Limb('armL', 'foreL', 'handL', (1, -.5, -.6))),
                  [Spring('hemB', (0, -.26, -.08), 70, .5, 6, 32), Spring('rag', (0, -.30, -.05), 25, .9, 4, 45), Spring('beard', (0, -.26, .03), 45, .7, 7, 24)], hem_follow, {'weapon': d0, 'bite': bite}, {'footL': V(.20, 0, .13), 'footR': V(-.20, 0, .13)})
    b = rig.names; jp = {n: rig.rest[i] for i, n in enumerate(b)}
    shirt = Loft([(2.13, 0, .04, .16, .13), (2.06, 0, .0, .29, .19), (1.92, 0, -.04, .325, .245), (1.72, 0, -.08, .295, .235), (1.50, 0, -.12, .245, .205), (1.36, 0, -.12, .255, .215), (1.24, 0, -.12, .285, .250), (1.06, 0, -.12, .315, .285)], 9, .045, .5)
    vest = Loft([(2.10, 0, .02, .20, .155), (2.05, 0, -.01, .30, .205), (1.92, 0, -.04, .345, .268), (1.72, 0, -.08, .318, .260), (1.50, 0, -.12, .270, .232), (1.36, 0, -.12, .280, .245), (1.20, 0, -.12, .315, .285)], 5, .025, 1.2)

    def cw(P):
        y, z = P[:, 1], P[:, 2]; t = smooth(z, -.24, .0); u = 1 - smooth(y, 1.24, 1.38); v = 1 - smooth(y, 1.42, 1.62); c = smooth(y, 1.62, 1.84)
        return {'hemF': t * u, 'hemB': (1 - t) * u, 'hips': (1 - u) * v, 'spine': (1 - u) * (1 - v) * (1 - c), 'chest': (1 - u) * (1 - v) * c}
    yoke = Field(.005, 8, 2)    # the shoulders of it, and where the sleeves were
    yoke.cone((-.25, 2.02, .0), (.25, 2.02, .0), .125, .125, 'chest', .07).cone((0, 2.05, .02), (0, 2.13, .10), .135, .115, 'chest', .05).ell((0, 1.95, -.07), (.29, .17, .19), 'chest', None, .06)
    for s in (1, -1): yoke.ell((s * .315, 2.02, .025), (.060, .145, .135), 'chest', rot(0, 0, s * 14), .03)
    tr = Field(.007, 8, 4); trousers(tr, jp, .150, .05); tr.ell((0, 1.28, -.12), (.245, .16, .215), 'hips', None, .08)
    bt = Field(.003, 9, 5)
    for s, n in ((1, 'L'), (-1, 'R')): boot(bt, jp['foot' + n], n, 1.36, s)
    w = Field(.005, 11, 7)
    hc, hR = V(0, 2.325, .285), rot(20, 0, 4)
    head(w, hc, hR, .172, 'head', .5, k=.03); at = lambda x, y, z: hc + hR @ (V(x, y, z) * .172)
    w.cone((0, 2.06, .06), (0, 2.26, .24), .088, .080, ('chest', 'head'), .05)
    for s in (-1, 1): w.cone(V(s * .05, 2.05, .13), at(s * .42, -.35, .0), .026, .024, ('chest', 'head'), .025); w.ell(at(s * .80, -.10, .05), (.022, .058, .040), 'head', hR, .015); w.cone(at(s * .55, -.12, .62), at(s * .50, -.62, .50), .030, .024, 'head', .035)   # cords, ears, cheekbones
    w.cone(at(0, .10, .92), at(.04, -.34, 1.18), .024, .036, 'head', .02)                                             # a nose that has caught the sun
    w.cone(at(-.32, -.92, .55), at(.32, -.92, .55), .042, .042, 'jaw', .03).ell(at(0, -1.06, .52), (.080, .055, .075), 'jaw', None, .03)
    for s in (-1, 1): strand(w, [at(s * .04, -.50, 1.06), at(s * .30, -.62, 1.02), at(s * .46, -.98, .92), at(s * .46, -1.42, .84)], .036, ['head'], .022)   # wax where the moustache was
    for x, l in ((-.30, .60), (-.12, 1.10), (.10, 1.30), (.30, .75)): strand(w, [at(x, -1.02, .82), at(x * 1.05, -1.40, .88), at(x * .9, -1.45 - l * .55, .84), at(x * .7, -1.45 - l, .74)], .036, ['jaw', ('jaw', 'beard'), 'beard'], .026)
    top = V(0, 2.715, .200); crater(w, top, .052); w.cone((0, 2.46, .215), top - UP * .012, .100, .058, 'head', .04)
    for q, l in ((25, .10), (80, .05), (128, .13), (178, .16), (226, .09), (282, .14), (335, .06)):
        a = math.radians(q); d = V(math.sin(a), 0, math.cos(a)); strand(w, [top + d * .042, top + d * .090 - UP * .05, top + d * .118 - UP * (.075 + l * .5), top + d * .150 - UP * (.09 + l)], .030, ['head'], .018)
    for s, n in ((1, 'L'), (-1, 'R')):     # arms that have done nothing else for forty Augusts
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]; e = unit(h - f); m = a * .55 + f * .45
        w.ell(a + V(s * .025, .0, .0), (.125, .130, .125), 'arm' + n, None, .05).cone(a, m, .112, .104, 'arm' + n, .05).cone(m, f, .102, .078, 'arm' + n, .05).ell(m + V(s * .02, 0, .035), (.068, .13, .070), 'arm' + n, rot(0, 0, s * 25), .05)
        w.ell(f + V(s * .012, 0, -.03), (.066, .070, .062), 'fore' + n, None, .04).cone(f, f * .66 + h * .34, .086, .094, 'fore' + n, .04).cone(f * .66 + h * .34, h, .092, .052, 'fore' + n, .04)
        x = unit(np.cross(e, V(0, 1, 0)))
        for o in (-.030, .030): w.cone(f * .5 + h * .5 + x * o + UP * .058, h * .95 + f * .05 + x * o * .8 + UP * .036, .018, .015, 'fore' + n, .02)     # tendons
        strand(w, [a + V(s * .06, .10, .07), a + V(s * .135, -.03, .075), a + V(s * .150, -.17, .06), a + V(s * .160, -.30, .045)], .030, ['arm' + n], .025); strand(w, [f + V(s * .06, -.02, -.02), f + V(s * .055, -.13, .0), f + V(s * .05, -.24, .01)], .026, ['fore' + n], .02)
    hands = Field(.002, 20, 8); fist(hands, rf, d0, jp['handR'], 'handR', 1.95, .040, 0, .014); fist(hands, lf, d0, jp['handL'], 'handL', 1.95, .040, 0, .014)
    ms = [mesh_field(w, 5600, b, wax_paint([None, DARK], DRY, seed=5, height=2.3, soot=(top + UP * .02, .10)), .0155, .035, (0, 1)),
          mesh_field(hands, 1900, b, wax_paint([None], DRY, seed=7, height=1.2), .0125, .02),
          mesh_field(yoke, 700, b, wax_paint([cloth(BLUE_PALE * 1.05)], seed=9, height=2.0), .019, .04),
          mesh_field(tr, 1700, b, wax_paint([cloth(BROWN * 1.25)], seed=8, height=1.5), .021, .04),
          mesh_field(bt, 900, b, wax_paint([cloth(BROWN_DEEP * 1.6, .55)], seed=6, height=.8), .019, .03),
          shirt.mesh(12, 34, b, cw, BLUE_PALE * 1.15, BLUE_DEEP * .6, ragged=.05, rough=.88, seed=6, fade_in=.3, trans=.15, tears=((92, 12, .10), (268, 12, .10)))]
    over = Both(vest, yoke)
    # a waistcoat over it, open, the back of it bleached by one side of the sky
    for a0, a1, y0, y1, rw, cl in ((22, 181, 1.17, 1.80, 8, 12), (-181, -22, 1.17, 1.80, 8, 12), (22, 58, 1.78, 2.08, 5, 5), (-58, -22, 1.78, 2.08, 5, 5), (114, 246, 1.78, 2.08, 5, 9)):
        low = y0 < 1.5
        P, T = loft_panel(vest, a0, a1, y0, y1, .010, rw, cl, (lambda s, t, k=a0: -.06 * smooth(abs(s if k > 0 else 1 - s), .25, 0) * smooth(t, .6, 1) + .02 * t * math.sin(17 * s)) if low else lambda s, t, k=a0: 0.0)
        ms.append(sheet(P, T, cw, b, BROWN * 1.15, .8, 7, .35, .1, low))
    for s in (-1, 1): P, T = ribbon(lay(over, [V(s * .155, 1.46, .10), V(s * .185, 1.78, .175), V(s * .185, 2.04, .13), V(s * .165, 2.13, .0), V(s * .12, 2.02, -.22), V(s * .0, 1.72, -.350), V(s * -.11, 1.46, -.350)], .020), .052, lambda p: field_grad(over.d, np.asarray(p, float)[None])[0], 1); ms.append(hard(P, T, 'chest', b, HIDE * 1.7, .5))
    for y, x in ((1.86, .015), (1.70, -.01), (1.54, .01)): ms.append(hard(*lathe([(-.008, 0), (-.008, .015), (.008, .015), (.010, 0)], V(x, y, np.interp(y, [1.5, 1.92], [.095, .215])), V(x, y, 0) + V(0, .1, 1), 6), 'chest', b, LINEN, .4))
    ms.append(hard(*tube([V(math.sin(a) * .268, 1.385 + .010 * math.sin(3 * a), -.12 + math.cos(a) * .232) for a in np.linspace(0, 2 * math.pi, 19)], [.026] * 19, 4, False), 'hips', b, HIDE * .8, .5))
    nk = [V(math.sin(a) * .128, 2.125 + .035 * math.cos(a + 3.14) + .008 * math.sin(3 * a), .085 + math.cos(a) * .118) for a in np.linspace(0, 2 * math.pi, 13)]; ms.append(hard(*tube(nk, [.026] * 13, 4, False), 'chest', b, LINEN * .55, .85))
    o = jp['rag']; P, T = ribbon([o + V(.0, .05, .03), o + V(0, .0, -.02), o + V(.02, -.14, -.045), o + V(.01, -.30, -.05)], .17, V(0, 0, -1), .55); ms.append(hard(P, T, 'rag', b, POPPY * .55, .85, var=.4))
    for n in 'LR':
        s = 1 if n == 'L' else -1; c = jp['shin' + n] * .80 + jp['foot' + n] * .20; ms.append(hard(*tube([c + V(math.sin(a) * .108, .006 * math.sin(3 * a), math.cos(a) * .108) for a in np.linspace(0, 2 * math.pi, 11)], [.020] * 11, 5, False), 'shin' + n, b, STRAW, .8)); ms.append(tuft(c + V(s * .11, 0, .02), (s, -.8, .2), 9, .19, .009, .55, 'shin' + n, b, 5, .015))
    ms += straw_hat(b)
    e, a, tip = scythe(ms, b, rf, d0, bite, H_OUT, H_BACK, 1.25, .165, (-.12, -.58), 1.25)
    ms.append(wick(top + UP * .015, b, 'head', .08, .013))
    rig.tips = {'blade': ('weapon', e), 'point': ('weapon', tip), 'butt': ('weapon', a)}
    rig.loose = ('cap', 'weapon')
    return rig, Mesh.join(ms)


def hem_follow(rig, L, D, G, P, ch):
    gh = G[rig.i('hips')]; a = []
    for n in 'LR':
        d = gh.T @ (P[rig.i('shin' + n)] - P[rig.i('leg' + n)]); r = rig.rest[rig.i('shin' + n)] - rig.rest[rig.i('leg' + n)]; a.append(math.degrees(math.atan2(d[2], -d[1]) - math.atan2(r[2], -r[1])))
    L[rig.i('hemF')] = rot(-min(80, max(0, *a)) * .8); L[rig.i('hemB')] = rot(-max(-60, min(0, *a)) * .6) @ L[rig.i('hemB')]


def straw_hat(b, c=V(0, 2.475, .225), R=rot(3, 0, -4), r=.47):
    """Plaited in rings, wide, gone at the edge. The candle has come up through the crown."""
    n = 40; rng = np.random.default_rng(7); rag = rng.uniform(-1, 1, n); prof = []
    ring = [(.092, .205, 0), (.150, .200, 0), (.178, .165, 0), (.182, .09, 1), (.186, .030, 1), (.200, .008, 0), (.235, .001, 0), (.275, -.005, 0), (.315, -.013, 0), (.355, -.022, 0), (.395, -.034, 0), (.435, -.047, 0), (r, -.060, 0)]
    P, C = [], []
    for i, (q, y, band) in enumerate(ring):
        for j in range(n):
            w = 2 * math.pi * j / n; out = smooth(q, .20, r); x = q + out * (.030 * rag[j] if i == len(ring) - 1 else 0) + out * .012 * math.sin(2 * w + .5)
            yy = y - out * (.055 * (1 + math.sin(2 * w + 2.2)) * .5 + .030 * math.sin(3 * w + .4) + (.05 * max(0, math.cos(w - 2.6)) ** 6))
            P.append((math.sin(w) * x, yy, math.cos(w) * x))
            plait = .95 + .16 * rng.uniform(-1, 1) + .10 * math.sin(5 * w)
            C.append(BLUE * 1.6 if band else (STRAW_PALE * 1.05 if i % 2 else STRAW * .85) * plait)
    P, C = np.array(P), np.array(C); T = quads(len(ring), n); N = geo_normals(P, T)
    if N[-n:, 1].mean() < 0: T, N = T[:, ::-1], -N
    P, N = P @ R.T + c, N @ R.T; m = len(P); M_ = np.tile((.74, 0, 0, .35), (m, 1)); W = bone_weights(P, 'cap', b)
    out = [Mesh(np.concatenate([P, P - N * .010]), np.concatenate([N, -N]), np.concatenate([C, C * .38]), np.concatenate([M_, M_]), np.concatenate([W, W]), np.concatenate([T, T[:, ::-1] + m]))]
    for w, l, sd in ((150, .15, 1), (38, .12, 2), (262, .13, 3), (205, .10, 4)):    # where the edge has come undone
        a = math.radians(w); d = R @ V(math.sin(a), -.18, math.cos(a)); out.append(tuft(c + R @ V(math.sin(a) * (r - .03), -.075, math.cos(a) * (r - .03)), d, 7, l, .008, .5, 'cap', b, sd, .05))
    out.append(poppy(c + R @ V(-.150, .075, .125), R @ unit(V(-.72, .28, .66)), .066, 'cap', b)); out.append(ears(c + R @ V(-.165, .03, .10), R @ unit(V(-.75, .55, -.25)), 3, .13, .55, 'cap', b, 6, STRAW_PALE, .02))
    return out
