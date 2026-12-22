"""The Chandler, a monk who still pours, and the Tollman, a ringer who wears the bell that was cut down on him."""
import math
import numpy as np
from enemy_geo import *
from enemy_anim import Rig, Limb, Spring
from enemy_tallowed import BONE, DARK, IRON, LIMBS, legs, skirt_follow, head, wick, ring_points

HABIT, HABIT_DARK = V(.050, .036, .030), V(.022, .017, .017)
GLOW = (V(.80, .42, .14), .25, 0, 1.0, 0)

# ---------------------------------------------------------------- the Chandler


def chandler():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .96, -.03)), ('spine', 'hips', (0, 1.08, -.04)), ('chest', 'spine', (0, 1.24, -.04)),
         ('neck', 'chest', (0, 1.47, .02)), ('head', 'neck', (0, 1.53, .05)), ('hood1', 'head', (0, 1.74, -.01)), ('hood2', 'hood1', (0, 1.93, -.075)), ('flame', 'hood2', (0, 2.135, -.165)),
         ('armR', 'chest', (-.19, 1.41, .0)), ('foreR', 'armR', (-.29, 1.17, -.01)), ('handR', 'foreR', (-.235, 1.075, .235)), ('weapon', 'handR', (-.225, 1.065, .275)),
         ('armL', 'chest', (.19, 1.41, .0)), ('foreL', 'armL', (.30, 1.17, .0)), ('handL', 'foreL', (.285, 1.06, .245)), ('pot', 'handL', (.285, 1.035, .285)),
         *legs((.10, .92, -.01), (.105, .50, .05), (.11, .085, -.01)),
         ('skirtF', 'hips', (0, 1.0, .06)), ('skirtB', 'hips', (0, 1.0, -.10))]
    lad = unit(V(.60, -.52, .22))
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-.8, -.5, -.6)), handL=Limb('armL', 'foreL', 'handL', (.8, -.5, -.6))),
              [Spring('hood1', (0, .19, -.06), 420, 0, 22, 9), Spring('hood2', (0, .20, -.09), 260, 0, 14, 20), Spring('pot', (0, -.32, 0), 0, 1.0, 8.0, 50, .02)],
              skirt_follow(.82, back=.62), {'weapon': lad}, {'footL': V(.115, 0, .11), 'footR': V(-.115, 0, .11)})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}
    robe = Loft([(1.44, 0, -.01, .12, .10), (1.36, 0, -.02, .20, .135), (1.12, 0, -.03, .195, .155), (.98, 0, -.03, .185, .155), (.55, 0, -.01, .245, .235), (.035, 0, .0, .345, .345)], 9, .06, .4)
    cape = Loft([(1.50, 0, .01, .125, .115), (1.42, 0, -.01, .245, .175), (1.20, 0, -.02, .305, .230)], 7, .06, 2.0)

    arms = Field(.004, 9, 2)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        arms.cone(a, f, .080, .078, 'arm' + n, .05)
        m = f * .12 + h * .88
        arms.cone(f, m, .078, .092, 'fore' + n, .04)
        arms.cone(f * .3 + h * .7 - UP * .05, m - UP * .175, .070, .030, 'fore' + n, .05)
        d = unit(h - f)
        arms.ell(m + d * .062 - UP * .028, (.072, .085, .040), 'fore' + n, np.stack(frame(d), 1), .015, 1, True)

    hood = Field(.004, 9, 4)
    hood.ell((0, 1.605, .015), (.150, .165, .165), 'head', rot(12), .04).cone((0, 1.66, -.01), jp['hood1'] + (0, .02, -.01), .135, .100, 'head', .05)
    hood.cone(jp['hood1'], jp['hood2'], .102, .060, ('hood1', 'hood2'), .03).cone(jp['hood2'], V(0, 2.09, -.147), .060, .030, 'hood2', .03, 0)
    hood.cone((0, 1.50, .02), (0, 1.44, .0), .135, .16, 'neck', .05)
    hood.ell((0, 1.585, .175), (.098, .135, .110), 'head', rot(10), .025, 1, True)

    w = Field(.005, 13, 6)
    # his face, a long way in, and what ran out of the hood
    head(w, V(0, 1.585, .075), rot(16), .098, 'head', 1.2)
    for x, l, r in ((-.055, .24, .022), (-.02, .36, .026), (.02, .29, .023), (.055, .20, .020)):
        a = V(x * .8, 1.50, .135); m = V(x * 1.1, 1.42, .165); e = V(x * 1.2, 1.46 - l, .195)
        w.cone(a, m, .026, .026, ('head', 'chest'), .03).cone(m, e, .025, r * .75, 'chest', .02).cone(e, e - UP * .015, r, r * .95, 'chest', .012)
    # the tip of the hood is a candle, and has burned for years
    w.cone((0, 2.02, -.115), (0, 2.105, -.155), .043, .030, 'hood2', .02).ell((0, 2.112, -.157), (.030, .018, .030), 'hood2', None, .02)
    solidh = Both(hood, cape, robe)
    def hb(P):
        return ['hood2' if p[1] > 1.94 else 'hood1' if p[1] > 1.76 else 'head' if p[1] > 1.52 else 'chest' for p in P]
    a = np.radians([10, 60, 118, 170, 215, 262, 318])
    pour(w, solidh, np.stack([np.sin(a) * .045, np.full(7, 2.03), -.12 + np.cos(a) * .045], 1), [.18, .34, .20, .46, .26, .38, .24], hb, (.022, .014, .020), .022, .03, seed=61, wander=.1)
    # hands: the only part of him anybody remembered. Large, white, careful.
    for s, n in ((1, 'L'), (-1, 'R')):
        h = jp['hand' + n]; g = jp['pot'] if n == 'L' else jp['weapon']
        d = unit(h - jp['fore' + n])
        w.cone(h - d * .06, h, .030, .034, 'hand' + n, .02).ell((h + g) / 2, (.046, .036, .046), 'hand' + n, None, .02)
        for i in range(3):
            q = g + V(s * (.026 - .026 * i), 0, .012)
            w.cone(q + V(0, .012, -.01), q + V(-s * .006, -.036, .008), .0165, .014, 'hand' + n, .008)
    # the shoulders of the cape
    nb = lambda P: ['chest'] * len(P)
    pour(w, Both(cape), ring_points((0, 1.49, .0), .135, .12, 50, 310, 10, .01, 3), [.30, .22, .36, .26, .20, .38, .24, .34, .20, .30], nb, (.024, .016, .022), .022, .07, seed=62)

    hem = Field(.006, 12, 7)  # wax he has walked through
    rng = np.random.default_rng(5)
    for i in range(15):
        an = 2 * math.pi * (i + rng.uniform(-.3, .3)) / 15
        f = robe.fold(an, 1.0)
        d = V(math.sin(an), 0, math.cos(an)); y1 = rng.uniform(.12, .34)
        bone = 'skirtF' if math.cos(an) > .0 else 'skirtB'
        rad = lambda y: np.interp(y, [.035, .55], [.345, .24]) * f
        hem.cone(d * rad(.05) + UP * .05, d * rad(y1) + UP * y1, .036, .016, bone, .045)
    feet = Field()
    for s, n in ((1, 'L'), (-1, 'R')):
        feet.cone(jp['shin' + n], jp['foot' + n], .05, .04, 'shin' + n).ell(jp['foot' + n] + (0, -.035, .065), (.055, .045, .13), 'foot' + n)

    def rw(P):
        t = smooth(P[:, 2], -.13, .11); u = 1 - smooth(P[:, 1], .90, 1.02); v = 1 - smooth(P[:, 1], 1.02, 1.2)
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}
    dark = (HABIT_DARK * .5, .95, 0, 0, 0)
    ms = [mesh_field(hood, 700, b, wax_paint([(HABIT * 1.15, .85, 0, 0, .3), dark], seed=3, height=1.9), .014, .035, (0, 1), .01),
          mesh_field(arms, 560, b, wax_paint([(HABIT, .85, 0, 0, .3), dark], seed=4, height=1.9), .016, .03, (0, 1), .01),
          mesh_field(w, 2250, b, wax_paint([None, DARK], (1.02, 1.0, .97), seed=5, height=1.9, soot=(V(0, 2.13, -.16), .075)), .0125, .025, (0, 1)),
          mesh_field(hem, 520, b, wax_paint([None], (.45, .38, .31), seed=6, height=.9), .017, .03),
          mesh_field(feet, 120, b, wax_paint([None], (.5, .45, .4), seed=6, height=1.9), .02),
          robe.mesh(8, 28, b, rw, HABIT, ragged=.03, seed=6, hemwax=.22, wax=(.20, .14, .085)),
          cape.mesh(4, 22, b, 'chest', HABIT * 1.25, ragged=.05, seed=7, trans=.1)]
    # rope belt and a bunch of dipped candles on their wicks
    P, T = tube([V(math.sin(a) * .198, .985 + .012 * math.sin(3 * a), -.03 + math.cos(a) * .170) for a in np.linspace(0, 2 * math.pi, 13)], [.016] * 13, 4, False)
    ms.append(hard(P, T, 'hips', b, (.16, .12, .07), .9))
    for x, z, l in ((-.215, .02, .20), (-.225, -.03, .24), (-.21, -.075, .19)):
        t = V(x, .95, z)
        P, T = tube([t, t - UP * .05], [.006, .006], 3); ms.append(hard(P, T, 'hips', b, (.03, .025, .02), .9))
        P, T = tube([t - UP * .05, t - UP * (.05 + l * .5) + V(-.008, 0, 0), t - UP * (.05 + l) + V(-.012, 0, 0)], [.013, .020, .022], 5)
        ms.append(hard(P, T, 'hips', b, WAX_PALE * .8, .4, trans=.6))
    # the pot: a small iron cauldron, brim full
    o = jp['pot']; c = o - UP * .36
    P, T = lathe([(-.135, 0), (-.12, .075), (-.05, .140), (.03, .152), (.085, .135), (.105, .148), (.118, .148), (.112, .125), (.075, .122)], c, c + UP, 14)
    ms.append(hard(P, T, 'pot', b, IRON, .5, .8, wear=.10))
    P, T = lathe([(.092, .128), (.100, .07), (.102, .0)], c, c + UP, 12)
    ms.append(hard(P, T[:, ::-1] if False else T, 'pot', b, GLOW[0], .25, 0, emis=np.concatenate([np.full(12, .75), np.full(24, 1.0)]), var=.05))
    P, T = tube([c + V(.145, .09, 0), c + V(.120, .24, 0), c + V(.05, .34, 0), o, c + V(-.05, .34, 0), c + V(-.120, .24, 0), c + V(-.145, .09, 0)], [.011] * 7, 4)
    ms.append(hard(P, T, 'pot', b, IRON, .5, .8, wear=.06))
    lip = Field(.003, 14, 3)
    for a, l in ((.4, .12), (1.5, .07), (2.6, .15), (4.0, .10), (5.2, .17)):
        d = V(math.sin(a), 0, math.cos(a))
        lip.cone(c + d * .115 + UP * .108, c + d * .152 + UP * .112, .020, .021, 'pot', .015).cone(c + d * .152 + UP * .112, c + d * .160 + UP * (.10 - l), .020, .014, 'pot', .015).cone(c + d * .16 + UP * (.10 - l), c + d * .16 + UP * (.09 - l), .019, .017, 'pot', .01)
    ms.append(mesh_field(lip, 210, b, lambda P, N, MW, f: glow_drip(P, N, c[1]), .011))
    # the ladle
    g = jp['weapon']; e = g + lad * .60
    P, T = tube([g - lad * .34, g, e - lad * .06], [.013, .013, .011], 5)
    ms.append(hard(P, T, 'weapon', b, IRON * 1.6, .45, .8, wear=.10))
    P, T = tube([e - lad * .07, e - lad * .02 + UP * .045, e + UP * .035], [.012, .012, .010], 4); ms.append(hard(P, T, 'weapon', b, IRON * 1.6, .45, .8))
    P, T = lathe([(-.055, 0), (-.045, .040), (-.01, .066), (.025, .070), (.018, .058), (.012, .055)], e, e + UP, 10)
    ms.append(hard(P, T, 'weapon', b, IRON * 1.4, .45, .8, wear=.12))
    P, T = lathe([(.012, .059), (.018, 0)], e, e + UP, 10)
    ms.append(hard(P, T, 'weapon', b, GLOW[0], .25, 0, emis=1.0, var=.05))
    ms.append(wick(V(0, 2.10, -.158), b, 'hood2', .05, .010))
    rig.cup = e
    return rig, Mesh.join(ms)


def glow_drip(P, N, y0):
    """Wax still running: it glows where it leaves the pot and sets pale at the end."""
    h = smooth(P[:, 1], y0 - .10, y0 + .10)[:, None]
    C = np.array(WAX_PALE) * .8 * (1 - h) + GLOW[0] * h
    return C, np.stack([np.full(len(P), .3), np.zeros(len(P)), h[:, 0] ** 2 * .8, np.full(len(P), .8)], 1)


# ---------------------------------------------------------------- the Tollman

def tollman():
    J = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.12, -.04)), ('spine', 'hips', (0, 1.36, -.06)), ('chest', 'spine', (0, 1.66, -.06)),
         ('neck', 'chest', (0, 2.05, .08)), ('head', 'neck', (0, 2.12, .16)), ('flame', 'chest', (.0, 2.90, -.06)),
         ('armR', 'chest', (-.46, 1.98, .02)), ('foreR', 'armR', (-.76, 1.55, -.06)), ('handR', 'foreR', (-.74, 1.10, .14)), ('weapon', 'handR', (-.74, 1.02, .17)),
         ('armL', 'chest', (.46, 1.98, .02)), ('foreL', 'armL', (.76, 1.55, -.04)), ('handL', 'foreL', (.72, 1.10, .16)),
         *legs((.23, 1.06, -.02), (.27, .60, .07), (.29, .14, -.03)),
         ('rope1', 'handL', (.74, 1.12, .12)), ('rope2', 'rope1', (.77, .74, .10)),
         ('skirtF', 'hips', (0, 1.16, .10)), ('skirtB', 'hips', (0, 1.16, -.18))]
    wd = unit(V(-.12, -.70, -.62))
    rig = Rig(J, dict(LIMBS, handR=Limb('armR', 'foreR', 'handR', (-.6, 0, -1)), handL=Limb('armL', 'foreL', 'handL', (.6, 0, -1))),
              [Spring('rope1', (.03, -.38, -.02), 0, 1.0, 1.6, 85, .0), Spring('rope2', (.02, -.40, 0), 0, 1.0, 1.2, 80, .02)],
              skirt_follow(.85, back=.7, limit=38), {'weapon': wd}, {'footL': V(.31, 0, .20), 'footR': V(-.31, 0, .20)})
    b = rig.names
    jp = {n: rig.rest[i] for i, n in enumerate(b)}

    bell = Field(.004, 5, 3)
    prof = [(.10, 2.69, .035), (.27, 2.665, .035), (.385, 2.585, .034), (.435, 2.44, .032), (.462, 2.22, .030), (.500, 1.98, .030), (.565, 1.74, .032), (.665, 1.52, .040), (.765, 1.37, .050)]
    bell.rev((0, 0, -.05), prof, 'chest', None, .03)
    for r, y, t in ((.462, 2.41, .036), (.480, 2.33, .026), (.655, 1.60, .040), (.755, 1.395, .058)):
        bell.rev((0, 0, -.05), [(r, y, t)], 'chest', None, .012)
    for s in (-1, 1):
        bell.ell((s * .66, 1.86, .0), (.34, .36, .27), 'chest', rot(0, 0, s * 8), .02, 1, True)
        bell.ell((s * .72, 1.52, .04), (.20, .30, .20), 'chest', None, .02, 1, True)
        bell.cone((s * .14, 2.68, -.05), (s * .13, 2.80, -.05), .040, .040, 'chest', .03).cone((s * .13, 2.80, -.05), (0, 2.84, -.05), .040, .040, 'chest', .02)
    bell.ell((.02, 2.17, .50), (.205, .245, .27), 'chest', rot(0, 0, -12), .02, 1, True)
    bell.box((.16, 1.96, .50), (.045, .24, .20), 'chest', rot(0, 0, 24), .01, .02, 1, True).box((.055, 1.70, .60), (.030, .17, .20), 'chest', rot(0, 0, -20), .01, .02, 1, True)
    bell.ell((.30, 1.31, .62), (.10, .09, .16), 'chest', rot(0, 0, 20), .02, 1, True).ell((-.38, 1.34, -.62), (.13, .11, .16), 'chest', None, .02, 1, True)

    coat = Loft([(1.95, 0, -.05, .40, .27), (1.55, 0, -.04, .43, .32), (1.20, 0, -.03, .37, .29), (1.05, 0, -.02, .39, .32), (.62, 0, .0, .47, .43), (.40, 0, .0, .50, .47)], 9, .05, 1.2)
    body = Field(.008, 7, 5)
    for s, n in ((1, 'L'), (-1, 'R')):
        a, f, h = jp['arm' + n], jp['fore' + n], jp['hand' + n]
        body.ell(a + (s * .02, 0, 0), (.17, .17, .17), 'arm' + n, None, .06).cone(a, f, .150, .118, 'arm' + n, .07)
        body.cone(f, f * .35 + h * .65, .125, .115, 'fore' + n, .05).cone(f * .35 + h * .65, h, .105, .088, ('fore' + n, 'hand' + n), .04)
        g = jp['weapon'] if n == 'R' else h + V(0, -.08, .03)
        body.ell((h + g) / 2 + (0, -.02, .0), (.095, .105, .105), 'hand' + n, None, .04)
        for i in range(4):
            q = g + V(-s * .02, .052 - .042 * i, .03 - .02 * i)
            body.cone(q + V(s * .072, 0, .01), q + V(s * .02, -.005, .098), .036, .034, 'hand' + n, .012).cone(q + V(s * .02, -.005, .098), q + V(-s * .055, -.01, .06), .034, .028, 'hand' + n, .012)
        body.cone(jp['leg' + n], jp['shin' + n], .165, .130, 'leg' + n).cone(jp['shin' + n], jp['foot' + n] + UP * .02, .125, .118, 'shin' + n)
        body.ell(jp['foot' + n] + (s * .01, -.055, .09), (.135, .088, .225), 'foot' + n, None, .05).ell(jp['foot' + n] + (0, -.07, -.02), (.165, .075, .16), 'foot' + n, None, .06)
        for x, z, l in ((-.10, .20, .05), (.02, .25, .05), (.11, .18, .05)):
            body.cone(jp['foot' + n] + (x, -.10, z), jp['foot' + n] + (x * 1.25, -.118, z + l), .05, .034, 'foot' + n, .06)

    w = Field(.009, 8, 8)
    head(w, V(.01, 2.18, .345), rot(6, 0, -7), .185, 'head', 1.15, k=.03)
    w.cone((0, 2.02, .12), (0, 2.16, .22), .13, .12, ('neck', 'head'), .06)
    for x, z, l, r in ((-.125, .40, .46, .036), (-.045, .50, .80, .040), (.135, .42, .34, .032)):
        a = V(x * .8, 1.99, z - .08); m = V(x, 1.90, z + .04); e = V(x * 1.15, 1.99 - l, z + .10 + .10 * (l > .5))
        w.cone(a, m, .052, .050, ('head', 'chest'), .05).cone(m, e, .046, r * .75, 'chest', .03).cone(e, e - UP * .03, r * 1.05, r, 'chest', .02)
    # the candle that somebody set on the crown, and eleven years of it
    w.ell((0, 2.66, -.05), (.345, .085, .345), 'chest', None, .06).cone((0, 2.70, -.05), (.0, 2.84, -.06), .125, .080, 'chest', .09)
    for q, r in ((35, .10), (95, .075), (150, .11), (205, .15), (232, .13), (290, .08), (338, .09)):
        q = math.radians(q)
        w.ell((math.sin(q) * .32, 2.605, -.05 + math.cos(q) * .32), (r, .095, r), 'chest', rot(0, math.degrees(q), 0) @ rot(48), .08)
    crown = Both(bell)
    a = np.radians(np.array([36, 92, 150, 178, 196, 213, 230, 246, 291, 338]))
    n = len(a)
    pour(w, crown, np.stack([np.sin(a) * .37, np.full(n, 2.60), -.05 + np.cos(a) * .37], 1), [.40, .62, .26, .70, 1.0, 1.25, .8, .4, .5, .24], lambda P: ['chest'] * len(P), (.066, .034, .050), .07, .10, .05, seed=71, wander=.14)
    a = np.radians(np.array([20, 55, 128, 165, 200, 232, 305, 340]))
    pour(w, crown, np.stack([np.sin(a) * .70, np.full(8, 1.50), -.05 + np.cos(a) * .70], 1), .30, lambda P: ['chest'] * len(P), (.036, .022, .031), .025, .24, .04, seed=72)
    armsd = Both(body)
    nb = nearest_bone(rig, ('armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'))
    pts = [jp[k] * (1 - t) + jp[m] * t + V(sx * .1, .10, sz) for k, m, sx in (('armL', 'foreL', 1), ('armR', 'foreR', -1)) for t, sz in ((.1, .05), (.2, -.08), (.55, .06), (.6, -.06))]
    pts += [jp[k] * (1 - t) + jp[m] * t + V(sx * .05, .0, sz) for k, m, sx in (('foreL', 'handL', 1), ('foreR', 'handR', -1)) for t, sz in ((.1, -.12), (.4, -.10), (.35, .10))]
    pour(w, armsd, pts, .22, nb, (.044, .027, .038), .045, .16, .05, seed=73)

    def cw(P):
        t = smooth(P[:, 2], -.20, .20); u = 1 - smooth(P[:, 1], 1.02, 1.2); v = 1 - smooth(P[:, 1], 1.2, 1.55)
        return {'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * v, 'chest': (1 - u) * (1 - v)}
    skinp = wax_paint([None], (.50, .43, .38), seed=9, height=2.6)
    ms = [mesh_field(bell, 1750, b, iron_paint((.030, .034, .038), height=2.4), .024, .05, (0, 1), soft=.7),
          mesh_field(body, 1850, b, skinp, .026, .05),
          mesh_field(w, 2450, b, wax_paint([None, DARK], (1.02, .98, .90), seed=10, height=2.4, soot=(V(0, 2.86, -.06), .13)), .021, .05, (0, 1)),
          coat.mesh(8, 28, b, cw, (.042, .034, .034), ragged=.16, seed=9, hemwax=.2, wax=(.22, .16, .10), tears=((4, 30, .25), (150, 26, .2)), fade_in=.5)]
    P, T = tube([V(math.sin(a) * .395, 1.15 + .015 * math.sin(2 * a), -.03 + math.cos(a) * .32) for a in np.linspace(0, 2 * math.pi, 15)], [.045] * 15, 5, False)
    ms.append(hard(P, T, 'hips', b, (.085, .055, .035), .8))
    # the clapper
    g = jp['weapon']; e = g + wd * 1.08
    P, T = lathe([(-.36, 0), (-.36, .035), (-.22, .040), (.55, .046), (.80, .062), (.90, .085), (.96, .155), (1.05, .200), (1.16, .205), (1.25, .160), (1.31, .085), (1.36, .062), (1.50, .058), (1.52, 0)], g, g + wd, 11)
    ms.append(hard(P, T, 'weapon', b, (.040, .040, .043), .45, .85, 46, wear=.13))
    x, y, d = frame(wd)
    P, T = tube([g - wd * .42 + (x * math.cos(q) + wd * math.sin(q)) * .085 for q in np.linspace(0, 2 * math.pi, 10)], [.026] * 10, 5, False)
    ms.append(hard(P, T, 'weapon', b, (.045, .044, .046), .5, .8, wear=.08))
    f = Field(.006, 10, 12)
    for q, l in ((.5, .20), (2.0, .30), (3.6, .16), (5.0, .26)):
        o = x * math.cos(q) + y * math.sin(q)
        f.cone(e + o * .19 - wd * .10, e + o * .205 + wd * .06, .034, .030, 'weapon', .03).cone(e + o * .205 + wd * .06, e + o * .17 + wd * (l), .030, .020, 'weapon', .02)
    ms.append(mesh_field(f, 220, b, wax_paint([None], (.6, .52, .42), seed=12, height=.5), .02))
    # what is left of the bell rope: round his arm, and hanging
    fa, ha = jp['foreL'], jp['handL']
    ax = unit(ha - fa); rx, ry, _ = frame(ax)
    P, T = tube([fa + ax * (.12 + .035 * q / 2) + (rx * math.cos(q) + ry * math.sin(q)) * .135 for q in np.linspace(0, 6 * math.pi, 25)], [.027] * 25, 4)
    ms.append(hard(P, T, 'foreL', b, (.20, .150, .090), .95))
    r1, r2 = jp['rope1'], jp['rope2']
    P, T = tube([r1, r1 * .5 + r2 * .5], [.030, .030], 5); A = hard(P, T, 'rope1', b, (.20, .150, .090), .95)
    P, T = tube([r1, r1 * .5 + r2 * .5, r2, r2 - UP * .22, r2 - UP * .36, r2 - UP * .46], [.030, .030, .030, .032, .050, .020], 5)
    ms.append(hard(P, T, lambda P: {'rope1': smooth(P[:, 1], r2[1] - .12, r2[1] + .12), 'rope2': 1 - smooth(P[:, 1], r2[1] - .12, r2[1] + .12)}, b, (.20, .150, .090), .95))
    ms.append(wick(V(0, 2.835, -.06), b, 'chest', .10, .017))
    return rig, Mesh.join(ms)
