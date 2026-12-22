"""The Tallowed: people of Sallow, drowned in wax, each still at one chore.

a) went back to look for something dropped on the floor. Thin, bent, one arm set hard against the body, still holding a
   dead candle-holder; the other arm hangs, its fingers run long.
b) carried water. Both arms have set over the yoke, and the yoke into the back; the buckets are full of wax.
"""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring

CLOTH_BLUE, CLOTH_BROWN = V(.034, .046, .070), V(.060, .042, .030)
BONE = V(.60, .53, .42)
DARK = (V(.012, .010, .010), .9, 0, 0, 0)
IRON, WOOD = V(.050, .050, .055), V(.085, .052, .028)


def legs(hip, knee, ankle):
    j = []
    for s, n in ((1, 'L'), (-1, 'R')):
        m = V(s, 1, 1)
        j += [('leg' + n, 'hips', V(*hip) * m), ('shin' + n, 'leg' + n, V(*knee) * m), ('foot' + n, 'shin' + n, V(*ankle) * m)]
    return j


LIMBS = {'footL': Limb('legL', 'shinL', 'footL', (0.05, 0, 1)), 'footR': Limb('legR', 'shinR', 'footR', (-0.05, 0, 1))}


BALLS_A = {'footL': V(.112, .012, .10), 'footR': V(-.105, .0, .08)}
BALLS_B = {'footL': V(.14, .0, .13), 'footR': V(-.14, .0, .13)}


def skirt_follow(gain=.8, back=.75, limit=70):
    """Front and back of a skirt pushed by whichever thigh leads or trails."""
    def f(rig, L, D, G, P, ch):
        gh = G[rig.i('hips')]
        a = []
        for n in ('L', 'R'):
            d = gh.T @ (P[rig.i('shin' + n)] - P[rig.i('leg' + n)])
            a.append(math.degrees(math.atan2(d[2], -d[1])))
        rest = [math.degrees(math.atan2(*(rig.rest[rig.i('shin' + n)] - rig.rest[rig.i('leg' + n)])[[2, 1]] * (1, -1))) for n in ('L', 'R')]
        a = [x - r for x, r in zip(a, rest)]
        L[rig.i('skirtF')] = rot(-min(limit, max(-8, max(a))) * gain) @ L[rig.i('skirtF')]
        L[rig.i('skirtB')] = rot(-max(-limit, min(8, min(a))) * back) @ L[rig.i('skirtB')]
    return f


def skirt_weights(cz=0.0, w=.12, waist=None, top='hips'):
    def f(P):
        t = smooth(P[:, 2], cz - w, cz + w)
        u = np.ones(len(P)) if waist is None else 1 - smooth(P[:, 1], waist[0], waist[1])
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, top: 1 - u}
    return f


def head(field, c, R, r, bone='head', mouth=1.0, brow=True, eyes=True, k=.03):
    """A melted face: heavy brow, sunk sockets, a mouth that has slid open. `r` is the half height of the skull."""
    at = lambda x, y, z: c + R @ (V(x, y, z) * r)
    field.ell(c, V(.76, 1.0, .88) * r, bone, R, k)
    field.ell(at(0, -.55, .28), V(.50, .55, .52) * r, bone, R, k * 1.5)
    if brow:
        field.cone(at(-.42, .16, .74), at(.42, .10, .74), .17 * r, .19 * r, bone, k)
        field.cone(at(0, .12, .82), at(.04, -.32, .98), .10 * r, .13 * r, bone, k)
    if eyes:
        for s in (-1, 1):
            field.ell(at(s * .34, -.10, .80), V(.23, .20 + .06 * (s > 0), .26) * r, bone, R @ rot(0, 0, s * 18), k * .5, 1, True)
    field.ell(at(.05, -.72, .76), V(.18, .32 * mouth, .28) * r, bone, R, k * .5, 1, True)


def wick(top, bones, bone='head', h=.075, r=.011):
    P, T = tube([top - UP * .03, top + UP * h * .6 + V(.004, 0, .004), top + UP * h + V(.014, 0, .008)], [r, r, r * .8], 4)
    return hard(P, T, bone, bones, (.014, .011, .010), .95, var=.1)


def crater(field, c, r, bone='head', k=.02, up=UP):
    """The pool around the wick: a raised rim that has run over."""
    x, y, _ = frame(up)
    n = 7
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        field.cone(c + (x * math.cos(a) + y * math.sin(a)) * r, c + (x * math.cos(b) + y * math.sin(b)) * r, r * .36, r * .36, bone, k)


def ring_points(c, rx, rz, a0, a1, n, y=0.0, seed=0, jit=.4):
    rng = np.random.default_rng(seed)
    a = np.radians(np.linspace(a0, a1, n) + rng.uniform(-jit, jit, n) * (a1 - a0) / n)
    return np.stack([c[0] + np.sin(a) * rx, np.full(n, c[1]) + rng.uniform(-.5, .5, n) * y, c[2] + np.cos(a) * rz], 1)


# ---------------------------------------------------------------- a

def model_a():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .88, -.03)), ('spine', 'hips', (0, 1.00, -.06)), ('chest', 'spine', (0, 1.15, -.08)),
         ('neck', 'chest', (0, 1.34, .04)), ('head', 'neck', (0, 1.40, .14)), ('flame', 'head', (.012, 1.645, .185)),
         ('armR', 'chest', (-.17, 1.27, .02)), ('foreR', 'armR', (-.25, 1.00, -.01)), ('handR', 'foreR', (-.26, .73, .10)), ('fingR', 'handR', (-.265, .63, .125)),
         ('armL', 'chest', (.17, 1.27, .02)), ('foreL', 'armL', (.235, 1.02, .05)), ('handL', 'foreL', (.05, 1.0, .235)),
         *legs((.085, .85, -.02), (.095, .47, .05), (.10, .085, -.01)),
         ('skirtF', 'hips', (0, .92, .06)), ('skirtB', 'hips', (0, .92, -.10))]
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-.3, 0, -1))),
              [Spring('fingR', (0, -.16, .02), 90, .4, 9, 50), ],
              skirt_follow(.8, back=.62), {}, BALLS_A)
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}

    dress = Loft([(1.30, 0, -.02, .165, .115), (1.18, 0, -.06, .180, .125), (.98, 0, -.05, .150, .115), (.86, 0, -.02, .168, .140),
                  (.60, 0, .0, .205, .185), (.22, 0, .01, .250, .235)], 8, .075)
    legsf = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        legsf.cone(jp['leg' + n], jp['shin' + n], .062, .042, 'leg' + n)
        legsf.cone(jp['shin' + n], jp['foot' + n], .040, .027, 'shin' + n)
    legsf.cone(jp['footL'] + (0, -.02, -.03), V(.115, .030, .135), .036, .026, 'footL')
    # the right foot is a lump of its own drips, dragged along
    legsf.ell(V(-.105, .05, .045), (.085, .062, .125), 'footR').ell(V(-.10, .11, .0), (.055, .085, .06), 'footR')
    legsf.cone(V(-.145, .02, .13), V(-.155, .018, .165), .030, .022, 'footR').cone(V(-.05, .02, .12), V(-.05, .018, .16), .028, .021, 'footR')

    w = Field(.006, 11, 3)
    # neck, hump and the poured shoulders
    w.ell((0, 1.245, -.045), (.205, .105, .145), 'chest', rot(18), .05)
    w.ell((.03, 1.16, -.125), (.13, .13, .075), 'chest', None, .06)
    w.cone((0, 1.30, .0), (0, 1.41, .13), .070, .062, ('chest', 'head'), .06)
    hc, hR = V(0, 1.475, .195), rot(34, 4, -7)
    head(w, hc, hR, .118)
    crater(w, V(.006, 1.578, .175), .040)
    # wax that ran down over the face like hair
    for x, z0, l, bl in ((-.075, .20, .22, .016), (.082, .20, .27, .018), (-.052, .27, .13, .012), (.06, .275, .17, .013), (.098, .13, .24, .017), (-.095, .12, .20, .016)):
        a = V(x * .7, 1.555, z0 - .02); m = V(x * 1.08, 1.47, z0 + .035); e = V(x * 1.1, 1.47 - l, z0 + .055)
        w.cone(a, m, .024, .022, 'head', .03).cone(m, e, .021, bl * .8, 'head', .025).cone(e, e - UP * .012, bl * 1.15, bl, 'head', .012)
    # the arm that set against the ribs
    w.cone(jp['armL'], jp['foreL'], .062, .050, 'armL', .06).cone(jp['foreL'], jp['handL'], .050, .036, ('foreL', 'handL'), .05)
    w.ell(jp['handL'] + (0, 0, .015), (.045, .032, .045), 'handL', None, .04)
    # the arm that did not
    w.cone(jp['armR'], jp['foreR'], .056, .038, ('armR', 'foreR'), .05)
    w.cone(jp['foreR'], jp['foreR'] * .66 + jp['handR'] * .34, .038, .030, 'foreR', .03)
    hd = jp['handR']
    w.cone(hd + (.002, .05, -.02), hd + (0, -.035, .012), .027, .036, 'handR', .03)
    for dx, dz, l, f in ((-.030, .015, .22, 1), (-.010, .030, .27, 1.05), (.013, .026, .24, 1), (.030, .008, .17, .9)):
        a = hd + (dx * .7, -.05, dz); m = hd + (dx * 1.25, -.05 - l * .45, dz + .022); e = hd + (dx * 1.35, -.05 - l, dz + .018)
        w.cone(a, m, .0165 * f, .0135 * f, ('handR', 'fingR'), .012).cone(m, e, .013 * f, .0105, 'fingR', .012)
    solid = Both(dress, w)
    nb = nearest_bone(rig, ('chest', 'spine', 'hips', 'neck', 'head', 'armR', 'armL', 'foreL'))
    hip_ok = lambda P: ['hips' if (n in ('chest', 'spine') and p[1] < .93) else n for n, p in zip(nb(P), P)]
    pour(w, solid, ring_points((0, 1.27, -.05), .19, .14, 95, 268, 11, .08, 4), .40, hip_ok, (.030, .017, .025), .026, .12, seed=11)
    pour(w, solid, ring_points((0, 1.20, -.06), .20, .16, 100, 262, 6, .08, 7), .36, hip_ok, (.024, .015, .021), .02, .16, seed=15)
    pour(w, solid, ring_points((0, 1.24, -.02), .16, .12, -60, 55, 6, .05, 5), .26, hip_ok, (.026, .016, .023), .026, .13, seed=12)
    pour(w, solid, [(.20, 1.02, .10), (.24, 1.0, .06), (.14, .99, .19), (.23, 1.10, .0)], .10, hip_ok, (.026, .016, .023), .03, .17, seed=13)
    pour(w, solid, [(-.23, 1.10, .0), (-.21, 1.18, .03), (-.25, 1.0, -.03)], .10, hip_ok, (.022, .013, .018), .02, .11, seed=14)

    # a plate of it has fallen off the back: dress, spine and ribs
    w.ell((-.055, 1.135, -.215), (.095, .125, .085), 'chest', rot(0, 0, -14), .012, 1, True)
    bn = Field()
    for i, (y, z) in enumerate(((1.27, -.165), (1.20, -.205), (1.125, -.205), (1.05, -.180), (.985, -.165))):
        bn.ell((0.012 * (-1) ** i, y, z), (.024, .021, .030), 'chest' if y > 1.08 else 'spine', None, .012)
    for y, a in ((1.155, 0), (1.095, 1), (1.035, 2)):
        pts = [V(math.sin(t) * -(.186 - .008 * a), y - .035 * math.sin(t), -.06 + math.cos(t) * (.138 - .004 * a)) for t in np.linspace(.35, 2.2, 5)]
        bn.chain(pts, [.013] * 5, 'chest' if a < 2 else 'spine', .006)
    f0, f1 = jp['foreR'], hd
    for s in (-1, 1):
        o = V(.017 * s, 0, .012 * s)
        bn.cone(f0 * .75 + f1 * .25 + o * .8, f0 * .05 + f1 * .95 + o, .0125, .0135, 'foreR', .002)

    bone_pal = lambda P, N, MW, f: wax_paint([(BONE, .7, 0, 0, .1)], seed=8)(P, N, np.ones((len(P), 1)), f)
    skin = wax_paint([None], (.72, .66, .60), seed=5)
    ms = [mesh_field(w, 3300, b, wax_paint([None, DARK], (1.0, 1.02, 1.05), soot=(V(.006, 1.60, .175), .085), seed=2), .0125, .03, (0, 1)),
          mesh_field(legsf, 460, b, skin, .012),
          mesh_field(bn, 330, b, bone_pal, .009),
          dress.mesh(7, 26, b, lambda P: {**(lambda t, u, v: {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)})(smooth(P[:, 2], -.13, .11), 1 - smooth(P[:, 1], .80, .93), 1 - smooth(P[:, 1], .93, 1.12))},
                     CLOTH_BLUE, ragged=.12, seed=6, hemwax=.18, wax=(.17, .130, .09), tears=((25, 40, .20), (-150, 30, .12)))]
    # the candle-holder: a pan, a ring for the thumb, a stub that went out
    c = V(.035, 1.035, .285)
    P, T = lathe([(-.012, .0), (-.012, .05), (.0, .068), (.018, .078), (.012, .066), (.002, .03), (.002, 0)], c, c + V(.08, .98, .18), 10)
    ms.append(hard(P, T, 'handL', b, IRON, .5, .8, wear=.10))
    P, T = tube([c, c + V(.006, .05, .008)], [.022, .019], 6)
    ms.append(hard(P, T, 'handL', b, WAX_OLD, .45, 0, trans=.5))
    ms.append(wick(V(.006, 1.585, .178), b))
    return rig, Mesh.join(ms)


# ---------------------------------------------------------------- b

def model_b():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .86, -.02)), ('spine', 'hips', (0, .99, -.04)), ('chest', 'spine', (0, 1.16, -.05)),
         ('neck', 'chest', (0, 1.38, .06)), ('head', 'neck', (0, 1.42, .14)), ('flame', 'head', (-.01, 1.685, .165)),
         ('armR', 'chest', (-.23, 1.34, .0)), ('foreR', 'armR', (-.40, 1.14, .06)), ('handR', 'foreR', (-.44, 1.405, .0)),
         ('armL', 'chest', (.23, 1.34, .0)), ('foreL', 'armL', (.40, 1.14, .06)), ('handL', 'foreL', (.44, 1.405, .0)),
         *legs((.115, .82, -.01), (.13, .46, .055), (.135, .09, -.01)),
         ('pailL', 'chest', (.635, 1.43, -.075)), ('pailR', 'chest', (-.635, 1.43, -.075))]
    rig = Rig(J, dict(LIMBS), [Spring('pailL', (0, -.62, 0), 0, 1.0, 1.6, 75, .02), Spring('pailR', (0, -.62, 0), 0, 1.0, 1.9, 75, .02)], balls=BALLS_B)
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}

    # the coat, open over the belly, and an apron
    coat = Loft([(1.36, 0, -.04, .205, .13), (1.22, 0, -.05, .235, .165), (1.02, 0, -.02, .232, .190), (.88, 0, .0, .228, .185), (.62, 0, .0, .245, .205), (.50, 0, .0, .262, .215)], 7, .045, 1.0)
    lg = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        lg.cone(jp['leg' + n], jp['shin' + n], .098, .070, 'leg' + n).cone(jp['shin' + n], jp['foot' + n], .072, .055, 'shin' + n)
        lg.ell(jp['foot' + n] + (s * .005, -.035, .055), (.072, .055, .135), 'foot' + n, None, .04)
        lg.cone(jp['foot' + n] + (0, .10, -.0), jp['foot' + n] + (0, .02, 0), .070, .078, ('shin' + n, 'foot' + n), .03, 1)
    w = Field(.007, 10, 9)
    w.ell((0, 1.30, -.07), (.27, .135, .165), 'chest', rot(14), .06).ell((0, 1.17, -.13), (.19, .17, .09), 'chest', None, .06)
    w.cone((0, 1.34, .02), (0, 1.43, .12), .098, .088, ('chest', 'head'), .06)
    hc, hR = V(0, 1.485, .165), rot(22, -6, 9)
    head(w, hc, hR, .132, mouth=.8)
    crater(w, V(-.012, 1.612, .15), .046)
    for x, z0, l, bl in ((-.095, .15, .20, .020), (.10, .15, .16, .018), (-.055, .245, .20, .015), (.04, .26, .25, .016)):
        a = V(x * .7, 1.59, z0 - .02); m = V(x * 1.05, 1.49, z0 + .03); e = V(x * 1.1, 1.49 - l, z0 + .055)
        w.cone(a, m, .028, .026, 'head', .03).cone(m, e, .024, bl * .85, 'head', .025).cone(e, e - UP * .012, bl * 1.2, bl, 'head', .012)
    # wax climbs out along the beam and has swallowed the hands
    yk = [V(-.70, 1.462, -.085), V(-.42, 1.425, -.075), V(-.16, 1.415, -.085), V(.16, 1.415, -.085), V(.42, 1.425, -.075), V(.70, 1.462, -.085)]
    for s, n in ((1, 'L'), (-1, 'R')):
        w.cone(jp['arm' + n], jp['fore' + n], .078, .056, ('arm' + n, 'fore' + n), .06)
        w.cone(jp['fore' + n], jp['hand' + n], .054, .044, ('fore' + n, 'hand' + n), .04)
        w.cone(V(s * .36, 1.445, -.06), V(s * .52, 1.455, -.07), .056, .048, 'hand' + n, .05)
        w.cone(V(s * .20, 1.41, -.08), V(s * .37, 1.435, -.075), .075, .050, 'chest', .05)
        for i in range(3):
            x = s * (.40 + .038 * i)
            w.cone(V(x, 1.455, -.03), V(x, 1.40, .0 - .01 * i), .020, .016, 'hand' + n, .012)
    solid = Both(coat, w)
    nb = nearest_bone(rig, ('chest', 'spine', 'hips', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'))
    hb = lambda P: ['chest' if n == 'head' and p[1] < 1.36 else ('chest' if n[:4] in ('hand', 'fore', 'armL', 'armR') and abs(p[0]) < .27 else n) for n, p in zip(nb(P), P)]
    pour(w, solid, ring_points((0, 1.32, -.07), .24, .16, 100, 262, 8, .05, 4), .42, hb, (.042, .026, .036), .04, .10, seed=21)
    pour(w, solid, ring_points((0, 1.30, 0), .19, .13, -60, 60, 6, .05, 5), .30, hb, (.038, .023, .032), .04, .10, seed=22)
    pour(w, solid, [(s * x, 1.40, z) for s in (1, -1) for x, z in ((.30, -.08), (.40, -.06), (.50, -.075))], .05, hb, (.026, .015, .022), .025, .15, seed=23)
    pour(w, solid, [(s * .40, 1.13, .06) for s in (1, -1)] + [(.35, 1.16, .05)], .05, hb, (.026, .015, .023), .025, .15, seed=24)

    ms = [mesh_field(w, 2650, b, wax_paint([None, DARK], (1.0, .90, .76), soot=(V(-.012, 1.63, .15), .09), seed=4), .014, .03, (0, 1)),
          mesh_field(lg, 520, b, wax_paint([(CLOTH_BROWN * .8, .9, 0, 0, 0), None], (.8, .7, .6), seed=5), .015, .03, (0, 1), .012),
          coat.mesh(6, 22, b, lambda P: {'chest': smooth(P[:, 1], 1.0, 1.16), 'hips': (1 - smooth(P[:, 1], 1.0, 1.16)) * smooth(P[:, 1], .55, .8),
                                         'legL': (1 - smooth(P[:, 1], .55, .8)) * smooth(P[:, 0], -.1, .1), 'legR': (1 - smooth(P[:, 1], .55, .8)) * (1 - smooth(P[:, 0], -.1, .1))},
                    CLOTH_BROWN, ragged=.10, seed=8, hemwax=.15, wax=(.17, .125, .085), tears=((0, 34, .22),))]
    P, T = tube(yk, [.036, .046, .050, .050, .046, .036], 6)
    ms.append(hard(P, T, 'chest', b, WOOD, .75, wear=.06))
    for s, n, seed in ((1, 'pailL', 31), (-1, 'pailR', 32)):
        o = rig.rest[rig.i(n)]
        t, bt = o + V(0, -.46, 0), o + V(0, -.72, 0)
        P, T = lathe([(-.005, .0), (0, .118), (.115, .136), (.215, .150), (.275, .156), (.275, .138), (.235, .132), (.235, 0)], bt, t, 11)
        col = np.tile(WOOD * .9, (len(P), 1)); y = P[:, 1]
        ms.append(hard(P, T, n, b, col, .8, wear=.05))
        for yy, r in ((.05, .131), (.20, .152)):
            P, T = lathe([(-.014, r - .004), (-.014, r + .006), (.014, r + .009), (.014, r - .002)], bt + UP * yy, bt + UP * (yy + 1), 11)
            ms.append(hard(P, T, n, b, IRON, .5, .8, wear=.08))
        # one bail and one stiff cord
        P, T = tube([t + V(-.14 * s * 0, -.02, .145), t + V(0, .14, .085), t + V(0, .20, 0), t + V(0, .14, -.085), t + V(0, -.02, -.145)], [.011] * 5, 4)
        ms.append(hard(P, T, n, b, IRON, .5, .8))
        P, T = tube([o + V(0, .055, 0), o + V(.0, -.27, 0)], [.018, .016], 4)
        ms.append(hard(P, T, n, b, (.12, .09, .055), .95))
        # wax to the brim and over it
        f = Field(.006, 14, seed)
        f.ell(t + V(0, .005, 0), (.142, .040, .142), n, None, .03)
        rng = np.random.default_rng(seed)
        for i in range(5):
            a = i * 2 * math.pi / 5 + rng.uniform(-.4, .4); d = V(math.sin(a), 0, math.cos(a)); l = rng.uniform(.10, .30)
            f.cone(t + d * .12 + UP * .012, t + d * .168 + UP * -.02, .026, .025, n, .02).cone(t + d * .168 - UP * .02, t + d * .160 - UP * l, .024, .017, n, .02)
            f.cone(t + d * .160 - UP * l, t + d * .160 - UP * (l + .01), .024, .022, n, .012)
        ms.append(mesh_field(f, 230, b, wax_paint([None], (.95, .9, .82), seed=seed), .014))
    ms.append(wick(V(-.012, 1.62, .15), b))
    return rig, Mesh.join(ms)
