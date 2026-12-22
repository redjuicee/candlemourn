"""The Wickhound: one of the abbey's dogs. Nobody poured a candle for it, so it lay down where the wax dripped."""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import BONE, DARK, wick

COAT = V(.046, .041, .040)


def model():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .80, -.42)), ('spine', 'hips', (0, .82, -.16)), ('chest', 'spine', (0, .82, .10)),
         ('neck', 'chest', (0, .84, .40)), ('head', 'neck', (0, .845, .72)), ('jaw', 'head', (0, .805, .775)), ('flame', 'head', (0, 1.005, .70)),
         ('earL', 'head', (.06, .925, .69)), ('earR', 'head', (-.06, .925, .69)),
         ('tail1', 'hips', (0, .80, -.56)), ('tail2', 'tail1', (0, .67, -.80)), ('tail3', 'tail2', (0, .52, -.97))]
    for s, n in ((1, 'L'), (-1, 'R')):
        m = V(s, 1, 1)
        J += [('arm' + n, 'chest', V(.105, .72, .33) * m), ('fore' + n, 'arm' + n, V(.120, .475, .22) * m), ('hand' + n, 'fore' + n, V(.115, .15, .285) * m),
              ('leg' + n, 'hips', V(.10, .74, -.44) * m), ('shin' + n, 'leg' + n, V(.125, .47, -.31) * m), ('foot' + n, 'shin' + n, V(.115, .27, -.60) * m)]
    limbs = {}
    balls = {}
    for s, n in ((1, 'L'), (-1, 'R')):
        limbs['hand' + n] = Limb('arm' + n, 'fore' + n, 'hand' + n, (.1 * s, -.5, -1))
        limbs['foot' + n] = Limb('leg' + n, 'shin' + n, 'foot' + n, (.1 * s, -.5, 1))
        balls['hand' + n], balls['foot' + n] = V(.118 * s, 0, .345), V(.118 * s, 0, -.515)
    rig = Rig(J, limbs, [Spring('earL', (.05, -.12, -.02), 70, .4, 7, 60), Spring('earR', (-.05, -.12, -.02), 70, .4, 7, 60),
                         Spring('tail1', (0, -.13, -.24), 60, .15, 8, 55), Spring('tail2', (0, -.15, -.17), 45, .2, 6, 60), Spring('tail3', (0, -.16, -.08), 35, .25, 5, 60)],
              balls=balls)
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}

    c = Field(.004, 12, 3)  # the dog
    c.ell((0, .69, .25), (.118, .175, .235), 'chest', rot(-8), .05).ell((0, .765, .02), (.092, .105, .22), ('spine'), None, .07)
    c.ell((0, .775, -.18), (.080, .080, .17), 'spine', None, .06).ell((0, .755, -.43), (.100, .115, .165), 'hips', rot(10), .05)
    c.cone((0, .80, .36), (0, .835, .56), .095, .070, ('chest', 'neck'), .06).cone((0, .835, .56), (0, .85, .72), .070, .058, ('neck', 'head'), .04)
    for s, n in ((1, 'L'), (-1, 'R')):
        m = V(s, 1, 1)
        c.ell(V(.092, .70, .30) * m, (.050, .15, .085), 'arm' + n, rot(24), .04).cone(jp['arm' + n] * (1, 1, 1) + (0, -.05, -.02), jp['fore' + n], .058, .038, 'arm' + n, .04)
        c.cone(jp['fore' + n], jp['hand' + n], .036, .023, ('fore' + n), .03)
        c.cone(jp['hand' + n], V(.118, .035, .325) * m, .025, .028, 'hand' + n, .02).ell(V(.118, .026, .35) * m, (.036, .026, .055), 'hand' + n, None, .02, 2)
        c.ell(V(.098, .66, -.40) * m, (.058, .165, .115), 'leg' + n, rot(-22), .04).cone(jp['leg' + n] + (0, -.1, .06), jp['shin' + n], .066, .043, 'leg' + n, .04)
        c.cone(jp['shin' + n], jp['foot' + n], .040, .022, 'shin' + n, .03).cone(jp['foot' + n], V(.118, .04, -.54) * m, .024, .025, 'foot' + n, .02)
        c.ell(V(.118, .026, -.505) * m, (.036, .026, .055), 'foot' + n, None, .02, 2)
    c.chain([jp['tail1'] + (0, 0, .05), jp['tail2'], jp['tail3'], V(0, .40, -1.05)], [.036, .024, .018, .010], ['tail1', 'tail2', 'tail3'], .02)
    # sunk flanks
    for s in (-1, 1):
        c.ell((s * .125, .70, -.17), (.055, .085, .10), 'spine', None, .05, 0, True)

    bn = Field()
    for i, z in enumerate((.30, .235, .17, .105, .045)):
        for s in (-1, 1):
            pts = [V(s * (math.sin(t) * (.121 - .005 * i)), .70 + .012 * i + math.cos(t) * (.158 - .014 * i), z - .045 * (t - 1)) for t in np.linspace(.85, 2.25, 4)]
            bn.chain(pts, [.012, .013, .012, .008], 'chest' if i < 3 else 'spine', .006)

    w = Field(.005, 13, 5)  # what fell on it
    # a mask over the whole head: it has no eyes to see you with
    w.ell((0, .882, .735), (.082, .074, .098), 'head', rot(8), .02).cone((0, .862, .80), (0, .822, .975), .050, .034, 'head', .025)
    w.ell((0, .828, .978), (.038, .030, .034), 'head', None, .02)
    for s in (-1, 1):
        w.ell((s * .055, .892, .812), (.022, .021, .030), 'head', None, .012, 1, True)
        w.cone((s * .058, .935, .69), (s * .112, .895, .672), .030, .034, 'ear' + ('L' if s > 0 else 'R'), .02).cone((s * .112, .895, .672), (s * .140, .775, .668), .034, .018, 'ear' + ('L' if s > 0 else 'R'), .015)
        for z, l in ((.85, .075), (.915, .10), (.965, .06)):
            w.cone((s * .035, .835, z), (s * .037, .80 - l, z + .004), .015, .010, 'head', .015)
    w.cone((0, .807, .76), (0, .765, .93), .030, .021, 'jaw', .015).cone((0, .765, .92), (0, .66, .925), .015, .010, 'jaw', .012).cone((.015, .775, .87), (.014, .69, .87), .014, .009, 'jaw', .012)
    # the ridge it lay under, and a row of stubs that took root there
    ridge = [V(0, .885, .60), V(0, .885, .40), V(0, .878, .20), V(0, .862, .02), V(0, .852, -.16), V(0, .868, -.36), V(0, .845, -.52)]
    w.chain(ridge, [.040, .050, .056, .050, .044, .054, .036], ['neck', 'chest', 'chest', 'spine', 'spine', 'hips'], .05)
    stubs = [(.50, .085, .023, 'neck'), (.31, .150, .027, 'chest'), (.14, .10, .030, 'chest'), (-.04, .165, .025, 'spine'), (-.22, .085, .028, 'spine'), (-.40, .125, .026, 'hips')]
    for i, (z, h, r, bone) in enumerate(stubs):
        y = np.interp(z, [p[2] for p in ridge[::-1]], [p[1] for p in ridge[::-1]]) + .045
        x = .018 * (-1) ** i
        w.cone((x * .6, y - .03, z), (x * 1.3, y + h, z - .01), r * 1.25, r, bone, .035)
        w.ell((x * 1.3, y + h + .012, z - .01), (r * .75, .016, r * .75), bone, None, .008, 1, True)
    solid = Both(c, w)
    bands = [(.46, 'neck'), (.12, 'chest'), (-.28, 'spine'), (-9, 'hips')]
    def bo(P):
        r = []
        for p in P:
            n = next(k for z, k in bands if p[2] > z)
            r.append(n)
        return r
    rng = np.random.default_rng(3)
    zs = np.linspace(.50, -.50, 9) + rng.uniform(-.035, .035, 9)
    for s in (-1, 1):
        z = zs + (.02 if s > 0 else -.02)
        pour(w, solid, np.stack([np.full(9, s * .045), np.full(9, .875), z], 1), [.30, .10, .26, .16, .34, .09, .22, .30, .15][::s], bo, (.027, .0165, .023), .028, .15, seed=41 + s, wander=.18, floor=.2)
    pour(w, solid, [(s * .05, .62, z) for s in (-1, 1) for z in (.32, .20, .08)], .02, bo, (.017, .011, .015), .02, .16, seed=48)

    ms = [mesh_field(c, 1560, b, wax_paint([(COAT, .72, 0, 0, 0), None, (V(.30, .22, .14), .5, 0, 0, .4)], seed=6, height=.9), .013, .035, (0, 1, 2), .012),
          mesh_field(w, 2350, b, wax_paint([None, DARK], (1.0, .97, .92), seed=3, height=.75, soot=(V(0, .93, .70), .05)), .0115, .035, (0, 1)),
          mesh_field(bn, 300, b, lambda P, N, MW, f: wax_paint([(BONE * .9, .7, 0, 0, .1)], seed=8, height=.7)(P, N, np.ones((len(P), 1)), f), .009)]
    for i, (z, h, r, bone) in enumerate(stubs):
        y = np.interp(z, [p[2] for p in ridge[::-1]], [p[1] for p in ridge[::-1]]) + .045
        ms.append(wick(V(.018 * (-1) ** i * 1.3, y + h, z - .01), b, bone, .045, .008))
    ms.append(wick(V(0, .935, .70), b, 'head', .06, .010))
    return rig, Mesh.join(ms)
