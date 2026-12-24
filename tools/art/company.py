"""Everything the four bring with them: the guests who carry, the hearse horse, and the things they set down (a headstone, a hive, a bell in its frame, a grave, a long table).
Usage: python3.13 tools/art/company.py [guest horse headstone skep bell_frame grave table] [--preview DIR] [--no-export]"""
import math, os, sys
import bpy  # brings mathutils, which the light in the corners needs
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mourner as M
import mourner_anim as MA
from lib import rig as rg, hero_kit as kit
from lib.rig import V, Clip, smooth, fbm, noise, norm, lerp, gait

pi, sin, cos = math.pi, math.sin, math.cos
BLACK, WHITE, STONE, EARTH, TURF, OAK, STRAW = V(.022, .025, .038), V(.56, .64, .77), V(.080, .084, .082), V(.034, .023, .016), V(.022, .038, .012), V(.040, .025, .015), V(.24, .145, .044)   # the lights of the abbey bleach: these stand beside painted bodies (docs/LOOK.md)

def box(a, b, w, d, up=(0, 0, 1), taper=1., deg=30):
    """A squared timber from a to b."""
    s = np.array([(-1, -1), (-1, 1), (1, 1), (1, -1)]) * V(w, d)[None, :2]; return rg.tube([a, b], [1., taper], up=up, shape=s, deg=deg)

# ------------------------------------------------------------------------------------------------ a guest

def guest():
    b = kit.Build(.012, 0, {}); keep = [n for n in b.rig.names if n not in ('weapon', 'tip', 'chain', 'lantern', 'flame')]
    rig = rg.Rig([(n, b.rig.names[b.rig.parent[b.rig.index[n]]] if b.rig.parent[b.rig.index[n]] >= 0 else None, tuple(b.rig.pos(n))) for n in keep]); b.rig = rig; P = []
    # the coat in one piece, shoulders to knee; its skirts go with the legs
    c = 12; th = np.arange(c) / c * 2 * pi; R = []
    for y, a, d, z in [(.50, .245, .215, -.02), (.72, .220, .185, -.01), (.96, .178, .142, 0), (1.10, .178, .145, .0), (1.30, .225, .165, 0), (1.43, .225, .145, -.01), (1.51, .150, .115, -.02), (1.555, .075, .07, -.01)]: R.append(np.stack([np.sin(th) * a * (1 + .05 * np.cos(th * 6) * (y < .8)), np.full(c, y), np.cos(th) * d * (1 + .05 * np.cos(th * 6) * (y < .8)) + z], 1))
    p = rg.grid(np.array(R), closed=True, deg=70); kit.cloth(p, BLACK * 1.5, 3); x, y, z = p.v.T; p.shade(lerp(.6, 1.15, smooth(.5, 1.45, y))); s = smooth(.95, .62, y); l = smooth(-.12, .12, x); up = lambda a, b_: smooth(a, b_, y)
    P.append(p.skin_top2(['hips', 'spine', 'chest', 'legL', 'legR'], np.stack([(1 - s) * (1 - up(1.02, 1.12)), up(1.02, 1.12) * (1 - up(1.18, 1.30)), up(1.18, 1.30), s * l, s * (1 - l)], 1)))
    # what is white on him: the shirt, the collar, the band on the arm, the gloves
    q = rg.grid(np.array([[(k * w, y_, z_ - abs(k) * .02) for k in (-1, 0, 1)] for y_, w, z_ in ((1.08, .012, .155), (1.30, .062, .182), (1.45, .072, .150), (1.53, .050, .085))]), deg=70); P.append(q.paint(WHITE, .8).skin2('spine', 'chest', smooth(1.1, 1.25, q.v[:, 1])))
    P.append(rg.lathe([(.150, 1.508), (.128, 1.545), (.082, 1.592)], 9, (0, 0, -.004), deg=70).paint(WHITE, .85).skin2('chest', 'neck', .5))
    P.append(rg.ellipsoid((0, 1.672, .030), (.082, .118, .094), 8, 6).paint(kit.SKIN * 1.3, .7).skin('head')); hd = P[-1]; hd.shade(1 - .55 * np.exp(-((np.abs(hd.v[:, 0]) - .04) / .025) ** 2 - ((hd.v[:, 1] - 1.68) / .03) ** 2) * (hd.v[:, 2] > .08))
    hr = rg.grid(np.array([np.stack([np.sin(th[:10] * 12 / 10) * a, np.full(10, y_) + .035 * np.cos(th[:10] * 12 / 10), np.cos(th[:10] * 12 / 10) * a * 1.08 + .015], 1) for y_, a in ((1.665, .094), (1.725, .101), (1.775, .080), (1.803, .035), (1.808, .002))]), closed=True, deg=80); rg.outward(hr); P.append(hr.paint(V(.020, .018, .019), .7).edges(.5, .4).skin('head'))
    for A in kit.both([arm_(b)][0]): P.append(A)
    band = rg.lathe([(.074, -.045), (.086, -.035), (.086, .035), (.074, .045)], 8, lerp(b.sh, b.elbow, .55), norm(b.elbow - b.sh), deg=60).paint(WHITE, .9).skin('armL'); P += kit.both([band])   # on both arms, so that one shows from wherever they are seen
    P += kit.both(leg_(b)); return b, P, guest_clips, []

def arm_(b):
    s, e, h = b.sh, b.elbow, b.hand; d1, d2 = norm(e - s), norm(h - e); p = rg.tube([s + V(-.075, .012, 0), s + d1 * .09, e - d1 * .02, e + d2 * .06, h - d2 * .02], [.058, .078, .062, .058, .048], 7, deg=80); kit.cloth(p, BLACK * 1.5, 9); q = smooth(-.05, .05, (p.v - e) @ norm(d1 + d2)); c = smooth(.05, -.03, (p.v - s) @ d1); p.skin_top2(['chest', 'armL', 'foreL'], np.stack([c, (1 - c) * (1 - q), q], 1))
    return [p, rg.ellipsoid(h + d2 * .055, (.044, .058, .050), 6, 5).paint(WHITE * .95, .8).skin('handL')]
def leg_(b):
    p = rg.tube([(.10, .88, 0), (.115, .52, .015), (.12, .10, -.015)], [.082, .066, .055], 6, deg=80).paint(BLACK * 1.2, .9); p.shade(lerp(.7, 1, smooth(.1, .6, p.v[:, 1]))); p.skin2('legL', 'shinL', smooth(.58, .45, p.v[:, 1]))
    f = rg.tube([(.12, .050, -.075), (.12, .058, -.01), (.125, .038, .09), (.127, .026, .155)], [(.044, .046), (.050, .055), (.048, .036), (.028, .022)], 6, up=(0, 1, 0), deg=70).paint(BLACK * .9, .35); return [p, f.skin('footL')]

def guest_clips(b):
    bp = rg.Biped(b.rig, weapon=False, foot_ball=.168); B = lambda h=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), **k: dict(hips=h, hipsR=hr, spine=sp, chest=ch, neck=nk, head=hd, **k); C = []; eb = dict(ebL=(.8, -.4, -.5), ebR=(-.8, -.4, -.5))
    # hands folded in front, head bowed
    still = dict(**B((0, -.01, 0), (1, 0, 0), (3, 0, 0), (5, 0, 0), (12, 0, 0), (20, 0, 0)), LW=(.055, .93, .27), RW=(-.045, .95, .285), fL=(.11, 0, .02, 0, 14), fR=(-.11, 0, -.02, 0, -14), **eb)
    def breath(t, P): a = 2 * pi * t / 2.6; P['chest'] = P['chest'] + V(-1.5 * sin(a), 0, 0); P['head'] = P['head'] + V(1.5 * sin(a - .8), 2.0 * sin(a + 1), 0); P['hips'] = P['hips'] + V(.007 * sin(a + .7), .003 * sin(a), 0); return P
    C.append(Clip('idle', 2.6, [(0, still), (2.6, {})], True, breath)); T = .93
    def walk(t, P): p = t / T; a = 2 * pi * p; P['fL'] = gait(p, .60, .37, -.41, .075, x=.09, yaw=6); P['fR'] = gait(p + .5, .60, .37, -.41, .075, x=-.09, yaw=-6); P['hips'] = V(.022 * sin(a), -.03 - .015 * cos(2 * a - 3.6), 0); P['hipsR'] = V(3, -7 * cos(a), -3 * sin(a)); P['chest'] = P['chest'] + V(0, 9 * cos(a), 2 * sin(a)); P['aL'] = V(.29, -.42, .02 - .17 * cos(a)); P['aR'] = V(-.29, -.42, .02 + .17 * cos(a)); return P
    C.append(Clip('walk', T, [(0, dict(**B(sp=(4, 0, 0), ch=(4, 0, 0), nk=(8, 0, 0), hd=(12, 0, 0)), aL=(.29, -.42, .02), aR=(-.29, -.42, .02), **eb)), (T, {})], True, walk)); TR = .58
    def run(t, P): p = t / TR; a = 2 * pi * p; P['fL'] = gait(p, .35, .40, -.60, .28, strike=-10, toeoff=56, fold=84, x=.08, yaw=4); P['fR'] = gait(p + .5, .35, .40, -.60, .28, strike=-10, toeoff=56, fold=84, x=-.08, yaw=-4); P['hips'] = V(.015 * sin(a), -.07 - .03 * cos(2 * a - 2), .02); P['hipsR'] = V(12, -11 * cos(a), -4 * sin(a)); P['chest'] = P['chest'] + V(0, 14 * cos(a), 2 * sin(a)); P['aL'] = V(.27, -.24 + .05 * cos(a), .10 - .24 * cos(a)); P['aR'] = V(-.27, -.24 - .05 * cos(a), .10 + .24 * cos(a)); return P
    C.append(Clip('run', TR, [(0, dict(**B(sp=(8, 0, 0), ch=(7, 0, 0), nk=(-3, 0, 0), hd=(-6, 0, 0)), aL=(.27, -.24, .1), aR=(-.27, -.24, .1), ebL=(.5, -.4, -.8), ebR=(-.5, -.4, -.8))), (TR, {})], True, run))
    # a blow with the shoulder and the folded fists behind it
    C.append(Clip('attack', .80, [(0, still), (.19, dict(**B((-.03, -.05, -.08), (0, -28, 0), (2, -12, 0), (0, -18, 0), (4, 18, 0), (4, 26, 0)), fL=(.12, .05, .16, 6, 10), RW=(-.36, 1.28, -.10), LW=(.18, 1.16, .34))),
        (.36, dict(**B((.02, -.12, .20), (16, 24, 0), (10, 10, 0), (9, 16, 0), (-4, -14, 0), (-4, -22, 0)), fL=(.12, 0, .50, 0, 8), fR=(-.13, 0, -.12, 44, -16), RW=(.02, 1.18, .74), LW=(.30, 1.10, .16))), (.45, dict(hips=(.02, -.12, .20), RW=(.05, 1.14, .72))), (.80, still)], contact=.36))
    # what they were asked for: under it, and up
    C.append(Clip('attack2', .90, [(0, still), (.20, dict(**B((0, -.33, .06), (34, 0, 0), (20, 0, 0), (16, 0, 0), (-8, 0, 0), (-12, 0, 0)), fL=(.18, 0, .22, 0, 18), fR=(-.18, 0, -.10, 30, -18), LW=(.20, .42, .50), RW=(-.20, .42, .50))),
        (.36, dict(**B((0, .03, .10), (-8, 0, 0), (-7, 0, 0), (-12, 0, 0), (-6, 0, 0), (-12, 0, 0)), fL=(.18, 0, .22, 22, 14), fR=(-.18, 0, -.10, 34, -18), LW=(.22, 1.88, .26), RW=(-.22, 1.88, .26), ebL=(.9, .1, .3), ebR=(-.9, .1, .3))), (.50, dict(hips=(0, .02, .10), LW=(.23, 1.90, .22), RW=(-.23, 1.90, .22))), (.90, still)], contact=.36))
    C.append(Clip('hit', .30, [(0, still), (.06, dict(**B((0, -.05, -.13), (-8, 10, 4), (-6, 4, 2), (-8, 6, 4), (6, -6, 0), (14, -10, -8)), fR=(-.12, .02, -.26, 6, -20), LW=(.32, 1.12, .20), RW=(-.30, 1.18, .24))), (.30, still)], contact=.06))
    C.append(Clip('alert', .70, [(0, dict(**B((0, -.42, -.30), (34, 0, 0), (26, 0, 0), (24, 0, 0), (16, 0, 0), (28, 0, 0)), LW=(.10, .62, .12), RW=(-.10, .62, .12), fL=(.11, 0, -.08, 0, 10), fR=(-.11, 0, -.42, 40, -10), **eb)), (.26, dict(**B((0, -.16, -.02), (18, -4, 0), (14, 0, 0), (12, 0, 0), (6, 0, 0), (10, 0, 0)), fL=(.11, .04, .22, -8, 10), fR=(-.11, 0, -.36, 40, -12), LW=(.20, .86, .20), RW=(-.20, .86, .20))), (.44, dict(**B((0, .0, .02), (0, 0, 0), (0, 0, 0), (-2, 0, 0), (-2, 0, 0), (-4, 0, 0)), fL=(.11, 0, .10, 0, 12), fR=(-.11, .04, -.10, 20, -14))), (.70, still)]))
    # down to the knees and over on the side, hands together
    C.append(Clip('death', 1.2, [(0, still), (.18, dict(**B((0, -.10, -.06), (-6, 6, 3), (-6, 0, 0), (-8, 0, 0), (-6, 0, 0), (-10, 0, 6)), LW=(.14, 1.20, .20), RW=(-.10, 1.18, .22))), (.50, dict(**B((.02, -.52, .0), (12, 6, 2), (14, 0, 0), (14, 0, 0), (12, 0, 0), (20, 0, 6)), fL=(.13, .02, -.26, 76, 8), fR=(-.13, .02, -.32, 78, -8), LW=(.14, .72, .26), RW=(-.08, .72, .28))),
        (.80, dict(**B((.16, -.72, .02), (30, 12, -46), (18, 4, -8), (16, 4, -8), (10, 0, 0), (16, 0, -6)), LW=(.42, .30, .34), RW=(.18, .42, .42))), (.95, dict(**B((.22, -.80, .02), (26, 14, -78), (14, 4, -6), (12, 4, -5), (10, 0, 0), (14, 0, -8)), LW=(.62, .14, .36), RW=(.50, .22, .42))), (1.2, dict(hips=(.22, -.81, .02), hipsR=(24, 14, -80)))]))
    out = []
    for c in C: c.compile(bp); ts = c.times(); fr = rg.solve_all(c, bp, ts); out.append((c.name, ts, fr)); print(f'  {c.name:8s} {c.length:.2f} s  reach {c.overs}')
    return out

# ------------------------------------------------------------------------------------------------ the hearse horse

LEGS = dict(foreL=((.155, 1.10, .56), (.150, .60, .60), (.145, .12, .565)), foreR=((-.155, 1.10, .56), (-.150, .60, .60), (-.145, .12, .565)), hindL=((.165, 1.12, -.56), (.160, .60, -.74), (.150, .12, -.70)), hindR=((-.165, 1.12, -.56), (-.160, .60, -.74), (-.150, .12, -.70)))
def horse():
    B = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.25, -.45)), ('spine', 'hips', (0, 1.30, 0)), ('chest', 'spine', (0, 1.28, .42)), ('neck', 'chest', (0, 1.42, .66)), ('neck2', 'neck', (0, 1.80, .88)), ('head', 'neck2', (0, 2.08, 1.02)), ('plume', 'head', (0, 2.18, 1.00)), ('tail1', 'hips', (0, 1.42, -.92)), ('tail2', 'tail1', (0, 1.02, -1.08))]
    for n, (a, k, f) in LEGS.items(): p = 'chest' if 'fore' in n else 'hips'; B += [(n + '1', p, a), (n + '2', n + '1', k), (n + '3', n + '2', f)]
    class b: pass
    b.rig = rg.Rig(B); P = []; H = BLACK * 1.15; S = rg.sd_ball
    def body(p):
        d = rg.smin(S(p, (0, 1.28, -.02), (.285, .315, .62)), S(p, (0, 1.32, -.58), (.300, .315, .36)), .16); d = rg.smin(d, S(p, (0, 1.28, .50), (.270, .345, .32)), .14)
        d = rg.smin(d, rg.sd_bone(p, (0, 1.42, .62), (0, 1.80, .88), .200, .135), .14); d = rg.smin(d, rg.sd_bone(p, (0, 1.80, .88), (0, 2.07, 1.00), .140, .105), .08); d = rg.smin(d, rg.sd_bone(p, (0, 2.08, 1.02), (0, 1.84, 1.32), .108, .068), .05)
        for s in (1, -1): d = rg.smin(d, S(p, (s * .165, 1.08, -.56), (.115, .30, .20)), .10); d = rg.smin(d, S(p, (s * .160, 1.10, .55), (.095, .25, .15)), .08); d = rg.smin(d, rg.sd_bone(p, (s * .055, 2.16, .985), (s * .070, 2.275, .985), .034, .010), .02)
        return d
    q = rg.sculpt(body, (-.42, .72, -1.02), (.42, 2.36, 1.46), .032, 1000); q.paint(H, .42).mottle(5, .3, 4).edges(.9, .5); x, y, z = q.v.T; q.shade(lerp(.6, 1.12, smooth(.95, 1.5, y))); f = smooth(1.0, 1.05, z) * (np.abs(x) < .034) * (y < 2.10) * (z > 1.10); q.mix(WHITE * .8, f)
    pts = [('hips', V(0, 1.30, -.60)), ('spine', V(0, 1.28, -.05)), ('chest', V(0, 1.28, .48)), ('neck', V(0, 1.62, .76)), ('neck2', V(0, 1.94, .94)), ('head', V(0, 1.98, 1.18))]; D = np.stack([np.linalg.norm((q.v - c) * V(.4, 1, 1), axis=1) for _, c in pts], 1); W = np.exp(-(D - D.min(1, keepdims=True)) / .07); P.append(q.skin_top2([n for n, _ in pts], W))
    for n, (a, k, f) in LEGS.items():
        a, k, f = V(*a), V(*k), V(*f); hind = 'hind' in n; up = rg.tube([lerp(a, k, .25), lerp(a, k, .65), k, lerp(k, f, .35), lerp(k, f, .82), f], [.118 if hind else .096, .082 if hind else .068, .066, .045, .046, .055], 7, deg=80).paint(H, .45); t = (up.v - k) @ norm(k - a); up.edges(.6, .4); up.mix(WHITE * .75, smooth(.34, .27, up.v[:, 1]) * .9); P.append(up.skin2(n + '1', n + '2', smooth(-.06, .06, t)))
        ft = rg.lathe([(.100, -.02), (.110, .0), (.092, .07), (.062, .17), (.05, .20)], 8, f * V(1, 0, 1) + V(0, .0, .03), deg=60); ft.paint(WHITE * .7, .8).mottle(12, .3, 2); ft.mix(BLACK * .8, ft.v[:, 1] < .055); P.append(ft.skin(n + '3'))
    # mane and tail: hogged for the day, and tied
    mn = rg.sheet(np.array([[(0, y_ - .0 * h + h * .11, z_ - h * .10) for h in (0, 1)] for y_, z_ in ((1.62, .56), (1.80, .72), (1.98, .84), (2.12, .92), (2.17, 1.00))]), .035, deg=60); P.append(mn.paint(V(.05, .052, .06), .7).edges(.6, .4).skin_chain(['chest', 'neck', 'neck2', 'head'], np.interp(mn.v[:, 1], [1.6, 1.78, 2.0, 2.18], [.6, 1, 2, 3])))
    tl = rg.tube([(0, 1.45, -.86), (0, 1.40, -.98), (0, 1.10, -1.06), (0, .75, -1.10), (0, .48, -1.12)], [.05, .06, .105, .095, .015], 7, deg=80, disp=lambda u, v: .012 * np.sin(u * 25)).paint(V(.045, .047, .055), .6).edges(.8, .5); tl.mix(WHITE * .85, np.exp(-((tl.v[:, 1] - 1.32) / .035) ** 2)); P.append(tl.skin_chain(['hips', 'tail1', 'tail2'], np.interp(tl.v[:, 1], [.85, 1.12, 1.36, 1.44], [2, 1.2, 1, 0])))
    # the cloth over the quarters, edged in white, and what goes round the neck
    At = [-1.80, -1.66, -1.2, -.8, -.4, 0, .4, .8, 1.2, 1.66, 1.80]; Tt = [0, .07, .36, .64, .93, 1]; cols, rows = len(At), len(Tt); Q = np.zeros((rows, cols, 3))
    for i in range(rows):
        t = Tt[i]
        for j in range(cols): a = At[j]; r = .352 + .03 * abs(a) ** 2 * .35 + .012 * cos(j * pi); z_ = lerp(-.98, .10, t); Q[i, j] = V(sin(a) * r * (1 - .12 * (t < .05)), 1.335 + cos(a) * r * (1 if abs(a) < 1.571 else 1.9) - .05 * (t < .05), z_)
    cl = rg.sheet(Q, .012, deg=70, flip=True); cj, ci = np.round(cl.uv[:, 0] * (cols - 1)), np.round(cl.uv[:, 1] * (rows - 1)); rgc = ((cj == 0) | (cj == cols - 1) | (ci == 0) | (ci == rows - 1)) * 1.; kit.cloth(cl, BLACK * 1.5, 5, inner=.4); cl.mix(WHITE, np.maximum(rgc, (cj == cols // 2) | ((ci == 3) & (np.abs(cj - cols // 2) <= 2))) * .92); P.append(cl.skin2('hips', 'spine', smooth(-.55, .05, cl.v[:, 2])))
    n_ = norm(V(0, .60, .40)); yk = rg.lathe([(.255, -.05), (.300, -.035), (.300, .035), (.255, .05)], 12, (0, 1.40, .62), n_, deg=50); yk.paint(M.STEEL * .8, .35, .7).edges(1, .4); P.append(yk.skin('chest'))
    # bridle, blinkers, plume
    hd = norm(V(0, -.24, .30))
    for t, r in ((.10, .118), (.68, .092)): P.append(rg.lathe([(r * .92, -.016), (r, -.012), (r, .012), (r * .92, .016)], 8, lerp(V(0, 2.08, 1.02), V(0, 1.84, 1.32), t), hd, deg=50).paint(WHITE * .8, .5).skin('head'))
    for s in (1, -1): bl = box(V(s * .125, 2.09, 1.12), V(s * .145, 1.98, 1.10), .012, .062, up=(0, .5, 1)); P.append(bl.paint(M.STEEL * .55, .4, .5).edges(.8, .3).skin('head'))
    for k, (r, h, z_, c) in enumerate(((.120, .60, 0, 1.), (.105, .38, -.055, .8), (.095, .33, .055, .8))):
        o = V(0, 2.17, 1.0 + z_); pl = rg.tube([o, o + V(0, h * .35, z_ * .5), o + V(0, h * .75, z_ * 1.3 - .03), o + V(0, h, z_ * 2.0 - .11)], [r * .35, r, r * 1.15, r * .25], 7, deg=80, disp=lambda u, v: .012 * np.sin(u * 19) * (v > .2)); pl.paint(WHITE * (1. if k == 0 else .62), .85).edges(.7, .7); P.append(pl.skin('plume'))
    return b, P, horse_clips, []

def horse_clips(b):
    g = b.rig; ix = g.index; bp = rg.Biped.__new__(rg.Biped); bp.over = 0; bp.overs = {}; bp.now = 0; bp.p = g.pos; out = []
    def pose(root, pitch, spine, chest, neck, neck2, head, plume, tail, feet):
        R = np.zeros((len(g.names), 3, 3)); X = np.zeros((len(g.names), 3)); R[0] = np.eye(3); own = dict(hips=(pitch, 0, 0), spine=(spine, 0, 0), chest=(chest, 0, 0), neck=(neck, 0, 0), neck2=(neck2, 0, 0), head=(head, 0, 0), plume=(plume, 0, 0), tail1=tail[0], tail2=tail[1])
        for i, n in enumerate(g.names):
            if i == 0 or n[:-1] in LEGS: continue
            q = g.parent[i]; R[i] = R[q] @ rg.euler(own[n]); X[i] = X[q] + R[q] @ (g.rest[i] - g.rest[q]) + (V(*root) if n == 'hips' else 0)
        for n, (a, k, f) in LEGS.items():
            q = ix['chest' if 'fore' in n else 'hips']; at = X[q] + R[q] @ (V(*a) - g.rest[q]); y, z, fold = feet[n]; hint = V(0, .1, 1) if 'fore' in n else V(0, .1, -1); R1, R2, mid, end = bp.ik(at, n + '1', n + '2', n + '3', V(f[0], f[1] + y, f[2] + z), hint, V(0, 0, 1) if 'fore' in n else V(0, 0, -1))
            for m, r, x in ((n + '1', R1, at), (n + '2', R2, mid), (n + '3', R2 @ rg.rx(fold), end)): R[ix[m]], X[ix[m]] = r, x
        return R, X
    fr = []; n = 72; ts = np.arange(n + 1) / 30
    for t in ts: a = 2 * pi * t / 2.4; fr.append(pose((0, .006 * sin(a), 0), 0, 0, 0, 3 + 2 * sin(a), 2 * sin(a - .5), 8 + 4 * sin(a - .9), -3 * sin(a - 1.2), ((0, 0, 5 * sin(a)), (0, 0, 7 * sin(a - .8))), {k: (0, 0, 0) for k in LEGS}))
    out.append(('idle', ts, fr)); T = 16 / 30; ts = np.arange(17) / 30; fr = []; lag = dict(hindL=.0, hindR=.12, foreL=.44, foreR=.58)
    for t in ts:
        p = t / T; a = 2 * pi * p; F = {}
        for k, ph in lag.items():
            u = (p - ph) % 1.; st = .21; fore = 'fore' in k; z0, z1 = (.70, -.52) if fore else (.76, -.50)
            if u < st: z = lerp(z0, z1, u / st); y, fold = 0, lerp(-10, 35, u / st)
            else: w = (u - st) / (1 - st); z = lerp(z1, z0, smooth(0, 1, w)); y = (.50 if fore else .38) * sin(pi * w ** .85) ** 1.2; fold = 95 * sin(pi * min(1, w * 1.25)) if w < .8 else -8.
            F[k] = (y, z, fold)
        c = cos(a - .9); fr.append(pose((0, .02 + .055 * sin(a - .4), 0), 7 * c, -4 * c, -4 * c + 3, 14 - 7 * c, 10 - 5 * c, -16 + 6 * c, -28 + 10 * sin(a), ((-46 + 8 * sin(a), 0, 0), (-18 + 12 * sin(a - 1), 0, 0)), F))
    fr[-1] = (fr[0][0].copy(), fr[0][1].copy()); out.append(('run', ts, fr)); return out

# ------------------------------------------------------------------------------------------------ things that stand still

def still(names=('root',), rest=((0, 0, 0),)):
    class b: pass
    b.rig = rg.Rig([(n, None if i == 0 else 'root', p) for i, (n, p) in enumerate(zip(names, rest))]); return b
def frozen(b): return [('idle', np.array([0, 1.]), [(np.tile(np.eye(3), (len(b.rig.names), 1, 1)), b.rig.rest.copy())] * 2)]

def heap(r0, r1, h, cols, rows, seed, inner=None):
    pass

def headstone():
    b = still(); P = []; n = 15
    def loop(k, z, dy=0.):
        """The stone's outline, `k` in from the edge: straight sides, a round top with two shoulders."""
        w, top = .36 - k, 1.18; pts = [(-w - .02, -.05 + k * 0), (-w, .55), (-w, .92), (-w + .07, .955)] + [(-(w - .07) * cos(a), .955 + (top - .955 - k) * sin(a)) for a in np.linspace(.22, pi - .22, 7)] + [(w - .07, .955), (w, .92), (w, .55), (w + .02, -.05)]; return np.array([(x, max(y, -.05) + dy, z) for x, y in pts])
    R = np.array([loop(.02, -.085), loop(0, -.065), loop(0, .060), loop(.025, .085), loop(.075, .085), loop(.090, .062)]); R += (noise(R.reshape(-1, 3), 5, 3).reshape(R.shape[:2]) - .5)[..., None] * V(.018, .012, .012)
    s = rg.grid(R, closed=True, deg=32); rg.outward(s); caps = []
    for k, fl in ((0, 0), (-1, 1)):
        q = rg.Part(np.concatenate([R[k], R[k].mean(0)[None]]), [(n, (i + 1) % n, i) if fl else (n, i, (i + 1) % n) for i in range(n)], smooth_deg=30); nz = np.cross(q.v[q.f[0, 1]] - q.v[q.f[0, 0]], q.v[q.f[0, 2]] - q.v[q.f[0, 0]])[2]; q = q if (nz > 0) == (k == -1) else q.flipped(); caps.append(q)
    for q, sd in ((s, 1), (caps[0], 2), (caps[1], 3)): q.paint(STONE * 1.25, .85).mottle(6, .5, sd).edges(1.2, .5); q.mix(TURF * .8, smooth(.52, .75, fbm(q.v, 7, 4)) * smooth(1.2, .3, q.v[:, 1]) * .7); q.shade(lerp(.55, 1.15, smooth(0, .9, q.v[:, 1]))); P.append(q)
    # one candle in relief, worn nearly flat, and three lines nobody has filled in
    fl = rg.tube([(0, .58, .062), (0, .60, .078), (0, .80, .078), (0, .805, .062)], [(.030, .02)] * 4, 6, up=(0, 0, 1), deg=40); P.append(fl.paint(STONE * 1.9, .8).edges(.8, .4)); P.append(rg.tube([(0, .82, .070), (0, .86, .078), (0, .93, .070)], [.008, .026, .004], 6).paint(STONE * 2.2, .7))
    for y in (.30, .38, .46): P.append(box(V(-.17, y, .066), V(.17, y, .066), .012, .012).paint(STONE * .45, .9))
    c = 16; th = np.arange(c) / c * 2 * pi; E = np.array([np.stack([np.sin(th) * r * 1.15 * (1 + .16 * (noise(np.stack([np.sin(th) * 2, np.cos(th) * 2, 0 * th + i], 1), 1.7, 6) - .5)), np.full(c, h) * (1 + (.6 * noise(np.stack([np.sin(th) * 3, np.cos(th) * 3, 0 * th], 1), 1.4, 8) - .3) * (r > .3)), np.cos(th) * r * .72 + .06], 1) for i, (r, h) in enumerate(((.62, .0), (.53, .075), (.42, .12), (.26, .13), (.02, .12)))])
    e = rg.grid(E, closed=True, deg=35); rg.outward(e); e.paint(EARTH * 1.3, .95).mottle(9, .5, 7).edges(1.2, .6); e.mix(TURF * 1.2, smooth(.5, .7, fbm(e.v, 5, 2)) * smooth(.40, .56, np.hypot(e.v[:, 0], e.v[:, 2])) * .9); P.append(e)
    for p in P: p.skin('root')
    ti = rg.rx(-3) @ rg.rz(2.5)
    for p in P[:-1]: p.moved(ti)
    return b, P, frozen, []

def skep():
    b = still(); P = []; c = V(0, .42, 0); hv = rg.lathe([(.270, .0), (.282, .05), (.284, .13), (.272, .22), (.246, .31), (.200, .395), (.135, .460), (.060, .495), (0, .50)], 16, c, deg=70, disp=lambda t, u: .005 * np.sin(t * 9)); hv.paint(STRAW, .85).mottle(12, .3, 9).edges(.4, .4); lv = np.round(hv.uv[:, 1] * 8).astype(int); hv.shade(np.where(lv % 2 == 0, .60, 1.12)); hv.mix(V(.008, .005, .003), np.clip(1.8 * np.exp(-(hv.v[:, 0] / .07) ** 2 - ((hv.v[:, 1] - .52) / .075) ** 2) * (hv.v[:, 2] > 0), 0, 1)); P.append(hv)
    P.append(rg.lathe([(0, .55), (.022, .55), (.040, .515), (.030, .49), (.055, .47)], 8, c).paint(STRAW * .7, .85)); P.append(rg.lathe([(0, -.045), (.32, -.045), (.335, -.03), (.335, -.008), (.32, .0), (.26, .0)], 12, c, deg=30).paint(OAK * 1.3, .7).mottle(9, .4, 2).edges(1, .3))
    for a in (.5, 2.6, 4.7): P.append(rg.tube([(sin(a) * .20, .39, cos(a) * .20), (sin(a) * .31, .0, cos(a) * .31)], [.034, .026], 6).paint(OAK, .7).mottle(12, .3, 4).edges(.6, .3))
    for a, y in ((.5, .24), (-.7, .32), (1.6, .12), (2.8, .28), (-1.9, .20), (.1, .30), (-2.6, .38)): r = np.interp(y, [.13, .22, .31, .395], [.284, .272, .246, .20]) + .014; q = rg.ellipsoid(c + V(sin(a) * r, y, cos(a) * r), (.020, .018, .030), 4, 3); P.append(q.paint(V(.75, .42, .07), .5, 0, 0, .4))
    for p in P: p.skin('root')
    return b, P, frozen, []

def bell_frame():
    b = still(('root', 'bell'), ((0, 0, 0), (0, 1.36, 0))); P = []; w = OAK * 1.25; t = lambda a, c, x=.05, y=.05, **k: box(V(*a), V(*c), x, y, **k).paint(w, .7).mottle(8, .45, len(P)).edges(1.1, .4)
    for s in (1, -1): P += [t((s * .46, .0, -.40), (s * .42, 1.42, -.03), .042, .048), t((s * .46, .0, .40), (s * .42, 1.42, .03), .042, .048), t((s * .45, .42, -.29), (s * .45, .42, .29), .034, .034, up=(0, 1, 0)), t((s * .47, .035, -.52), (s * .47, .035, .52), .055, .038, up=(0, 1, 0))]
    P += [t((-.56, 1.46, 0), (.56, 1.46, 0), .055, .060, up=(0, 1, 0)), t((-.44, .42, 0), (.44, .42, 0), .032, .030, up=(0, 1, 0))]
    for s in (1, -1): P.append(rg.lathe([(0, -.03), (.075, -.03), (.082, -.02), (.082, .02), (.075, .03), (0, .03)], 6, (s * .50, 1.46, 0), (1, 0, 0), deg=30).paint(M.IRON * 1.2, .5, .7).edges(1, .3))
    for p in P: p.skin('root')
    B = rg.lathe([(0, 1.345), (.075, 1.340), (.135, 1.305), (.165, 1.235), (.180, 1.110), (.205, .990), (.262, .890), (.295, .855), (.290, .832), (.250, .850), (.16, 1.05), (0, 1.22)], 14, deg=46); y = B.v[:, 1]; r = np.hypot(B.v[:, 0], B.v[:, 2]); ins = B.uv[:, 1] > .74; B.paint(M.BRASS * 1.05, .35, .6).mottle(7, .5, 8).edges(.7, .5); gr = smooth(.45, .65, fbm(B.v * V(1, .3, 1), 9, 7)) * .8 * (~ins); B.mix(V(.040, .20, .155), gr); B.metal = B.metal * (1 - gr * .8); B.mix(M.BRASS * 1.5, smooth(.27, .29, r) * (~ins)); B.shade(np.where(ins, .15, 1)); P.append(B.skin('bell'))
    P.append(box(V(-.20, 1.375, 0), V(.20, 1.375, 0), .045, .040, up=(0, 1, 0)).paint(w * .8, .7).edges(.8, .3).skin('bell')); P.append(rg.tube([(0, 1.15, 0), (0, .85, 0), (0, .80, 0)], [.014, .045, .020], 6).paint(M.IRON, .5, .8).skin('bell'))
    def swing(b):
        ts = np.arange(67) / 30; fr = []
        for t in ts: R = np.tile(np.eye(3), (2, 1, 1)); R[1] = rg.rx(34 * cos(2 * pi * t / 2.2)); fr.append((R, b.rig.rest.copy()))
        return [('idle', ts, fr)]
    return b, P, swing, []

def grave():
    b = still(); P = []; c = 36; th = np.arange(c) / c * 2 * pi; q4 = lambda t: 1 / (np.abs(np.sin(t)) ** 3.2 + np.abs(np.cos(t)) ** 3.2) ** (1 / 3.2); dirs = np.stack([np.sin(th), 0 * th, np.cos(th)], 1) * q4(th)[:, None]; R = []
    # The bank is narrow and broken: it is seen at a little over twice this size.
    for i, (r, h, j) in enumerate(((.0, .010, 0), (.45, .010, 0), (.69, .014, .03), (.735, .075, .07), (.785, .135, .13), (.85, .130, .2), (.92, .055, .24), (1.0, .003, .26))): a = noise(dirs * 3.4 + V(0, i * .25, 0), 1.7, 5) - .5; e = noise(dirs * 8.5 + V(0, i * .5, 3), 1.6, 9) - .5; R.append(dirs * (r * (1 + j * a))[:, None] + V(0, 1, 0) * (h * (1 + 1.7 * e * (h > .05)))[:, None])
    g = rg.grid(np.array(R), closed=True, deg=20); rg.weld(g); up = np.einsum('ij->i', np.cross(g.v[g.f[:, 1]] - g.v[g.f[:, 0]], g.v[g.f[:, 2]] - g.v[g.f[:, 0]])[:, 1:2]).sum(); g = g if up > 0 else g.flipped(); r = np.hypot(g.v[:, 0], g.v[:, 2]) / q4(np.arctan2(g.v[:, 0], g.v[:, 2])); y = g.v[:, 1]
    g.paint(EARTH * 1.35, .97).mottle(16, .8, 7).edges(1.6, .6); g.mix(V(.12, .085, .06), smooth(.5, .7, fbm(g.v, 18, 3)) * .6); g.shade(np.interp(r, [0, .60, .70, .76, .84], [.012, .03, .16, .55, 1.])); g.ao_floor = 0.; P.append(g)
    rng = np.random.default_rng(11)
    for n in range(20):   # clods thrown up, every fourth one a sod with its grass
        a = n / 20 * 2 * pi + rng.uniform(-.12, .12); s = rng.uniform(.6, 1.25); sod = n % 4 == 0; w = rng.uniform(.8, .98)
        k = V(sin(a), 0, cos(a)) * q4(a) * w + V(0, float(np.interp(w, [.8, .87, .98], [.135, .11, .02])), 0); o = rg.lathe([(0, .042), (.05, .034), (.062, .0), (.04, -.04), (0, -.04)] if not sod else [(0, .036), (.075, .036), (.085, .02), (.07, -.035), (0, -.035)], 5, deg=20)
        o.v = o.v * V(rng.uniform(.8, 1.4) * s, rng.uniform(.8, 1.2) * s, rng.uniform(.8, 1.2) * s) + (noise(o.v * 30, 1.3, n) - .5)[:, None] * .02; o.moved(rg.ry(rng.uniform(0, 360)) @ rg.rx(rng.uniform(-25, 25)), k); o.paint(EARTH * rng.uniform(.9, 1.5), .95).mottle(24, .6, 5)
        if sod: o.mix(TURF * 1.5, smooth(.2, .7, o.vnormals()[:, 1]) * .95)
        P.append(o)
    for p in P: p.skin('root')
    return b, P, frozen, []

# ------------------------------------------------------------------------------------------------ the long table, an overturned chair, a dark loaf

LONG, BAYS, LINEN = 11.0, 5, V(.128, .135, .150)

def table():
    """One file, three things, told apart by the clip it stands in: `idle` the table (`rise` lays it, bay after bay, away from whoever lays it; `death` clears it), `sit` a chair on its side, `stuck` the dark loaf."""
    import heroes as HM
    bay = LONG / BAYS; mid = [-LONG / 2 + bay * (i + .5) for i in range(BAYS)]; b = still(['root'] + [f'bay{i + 1}' for i in range(BAYS)] + ['chair', 'loaf'], [(0, 0, 0)] + [(0, 0, z) for z in mid] + [(0, 0, 0)] * 2); P = []; rng = np.random.default_rng(6); top, wide = .64, .50; lathe = rg.lathe
    pewter = lambda q: q.paint(V(.105, .112, .124), .34, .6).edges(.9, .4)
    for i, z0 in enumerate(mid):
        B = []; a, c = z0 - bay / 2, z0 + bay / 2
        # the cloth: flat on the boards, and hanging; no two bays hang alike
        X = [-wide - .035, -wide - .025, -wide - .005, -wide * .82, 0, wide * .82, wide + .005, wide + .025, wide + .035]; Y = [top - .30, top - .15, top, top + .012, top + .014, top + .012, top, top - .15, top - .30]; Z = np.linspace(a, c, 9); Q = np.zeros((9, 9, 3))
        for r, z in enumerate(Z):
            for k in range(9): w = .035 * sin(z * 7.3 + (k > 4) * 2) * (k in (0, 8)) + .014 * sin(z * 7.3 + (k > 4) * 2) * (k in (1, 7)); Q[r, k] = V(X[k] + w, Y[k] - (.035 * sin(z * 3.1 + k) if k in (0, 8) else 0), z)
        q = rg.sheet(Q, .010, deg=60)
        if q.vnormals()[4 * 9 + 4, 1] < 0: q = rg.sheet(Q, .010, deg=60, flip=True)
        kit.cloth(q, LINEN, 3, inner=.4); x = np.abs(q.v[:, 0]); q.shade(np.where(q.v[:, 1] < top - .05, lerp(.72, 1.05, .5 + .5 * np.sin(q.v[:, 2] * 7.3)), 1)); q.mix(V(.052, .0040, .032), smooth(.17, .12, x) * (q.v[:, 1] > top)); q.shade(.62 + .62 * fbm(q.v, 2.6, 8)); q.mix(V(.045, .012, .018), smooth(.60, .74, fbm(q.v, 4.2, 21)) * .6); q.mix(LINEN * .55, (np.abs(((q.v[:, 2] - a) / bay * 2) % 1 - .5) > .46) * .35 * (q.v[:, 1] > top - .02)); B.append(q)
        for s in (1, -1):
            B += [box((s * .36, 0, z0 - .55 + .02 * s), (s * .34, top - .02, z0 - .55), .034, .034), box((s * .36, 0, z0 + .62), (s * .34, top - .02, z0 + .62), .034, .034)]
            e = .03 * rng.uniform(-1, 1); B += [box((s * (1.0 + e), .285, a + .03), (s * (1.0 - e), .285, c - .03), .13, .020, up=(0, 1, 0))] + [box((s * 1.0 - .09 * s * k, 0, z), (s * 1.0 - .06 * s * k, .27, z), .022, .022) for z in (a + .22, c - .22) for k in (1, -1)]
        for q in B[1:]: q.paint(OAK * 1.35, .72).mottle(9, .45, i).edges(1.1, .4)
        # what stands on it: a plate and a cup to each place, bread down the middle, a light in every second bay
        o = top + .016
        for s in (1, -1):
            for z in (z0 - .55, z0, z0 + .55):
                z += rng.uniform(-.06, .06); B.append(pewter(lathe([(0, .004), (.085, .004), (.118, .016), (.110, .020), (.080, .010), (0, .010)][::1], 10, (s * .335, o, z), deg=40))); B.append(pewter(lathe([(.028, 0), (.036, .05), (.040, .095), (.030, .092), (.020, .055), (0, .055)], 7, (s * (.30 + rng.uniform(-.03, .03)), o, z + .165), deg=60)))
                if rng.random() < .55: B.append(rg.ellipsoid((s * .335, o + .030, z), (.050, .026, .040), 7, 4).paint(V(.15, .062, .018) * rng.uniform(.7, 1.2), .8).edges(.6, .4))
        B.append(HM.loaf(V(rng.uniform(-.04, .04), o, z0 - .30), (.145, .115), i, 1.1, 12)); B.append(HM.loaf(V(rng.uniform(-.04, .04), o, z0 + .60), (.120, .095), i + 5, .95, 11))
        if i % 2 == 0:
            B.append(lathe([(0, 0), (.062, 0), (.056, .016), (.016, .030), (.013, .13), (.034, .142), (.030, .152), (0, .150)], 8, (0, o, z0 + .18), deg=45).paint(M.BRASS * .8, .4, .8).edges(1, .3)); B.append(rg.tube([(0, o + .15, z0 + .18), (0, o + .26, z0 + .18)], .017, 6).paint(V(.42, .36, .24), .6, 0, .7)); B.append(rg.tube([(0, o + .262, z0 + .18), (0, o + .285, z0 + .18), (0, o + .325, z0 + .18)], [.008, .017, .003], 6).paint(V(1, .6, .25), .5, 0, .5, 1.))
        else: j = lathe([(0, 0), (.055, 0), (.082, .06), (.078, .12), (.045, .175), (.052, .205), (.040, .200), (0, .15)], 10, (0, o, z0 + .16), deg=60).paint(V(.085, .055, .042), .35).mottle(12, .3, i).edges(.6, .4); j.mix(V(.23, .17, .10), (j.v[:, 1] > o + .125) * .7); B += [j, rg.tube([(.050, o + .185, z0 + .16), (.105, o + .16, z0 + .16), (.105, o + .10, z0 + .16), (.075, o + .07, z0 + .16)], .012, 5).paint(V(.085, .055, .042), .4)]
        for q in B: P.append(q.skin(f'bay{i + 1}'))
    # the ends of it hang down too
    for z, n, s in ((-LONG / 2, 'bay1', -1), (LONG / 2, f'bay{BAYS}', 1)):
        Q = np.array([[(x, y + (.02 * sin(x * 9) if y < top - .2 else 0), z + s * (.004 + w * (1 + .6 * sin(x * 11)))) for x in np.linspace(-wide - .02, wide + .02, 7)] for y, w in ((top + .010, 0), (top - .10, .018), (top - .30, .030))]); q = rg.sheet(Q, .010, deg=60, flip=s > 0); kit.cloth(q, LINEN * .9, 5, inner=.4); P.append(q.skin(n))
    # a ladder-back, as it was left
    C = []; w = OAK * 1.7; bx = lambda a, c, x=.022, y=.022: C.append(box(V(*a), V(*c), x, y).paint(w, .65).mottle(11, .4, len(C)).edges(1.1, .4))
    for s in (1, -1): bx((s * .20, 0, .19), (s * .19, .45, .18)); bx((s * .20, 0, -.20), (s * .185, 1.02, -.27)); bx((s * .195, .20, .185), (s * .195, .20, -.205), .015, .015)
    for y, z in ((.60, -.225), (.77, -.243), (.94, -.262)): bx((-.19, y, z), (.19, y, z), .012, .045)
    bx((-.195, .24, .187), (.195, .24, .187), .015, .015); q = rg.grid(np.array([[(x, .462 - .012 * (1 - abs(x) / .2) * (1 - abs(z) / .2), z) for x in np.linspace(-.215, .215, 6)] for z in np.linspace(.205, -.21, 6)]), deg=70); q = q if q.vnormals()[14, 1] > 0 else q.flipped(); q.paint(STRAW * .75, .9); q.shade(1 + .35 * np.sin(np.maximum(np.abs(q.v[:, 0]), np.abs(q.v[:, 2])) * 150)); C += [q, box(V(0, .443, -.21), V(0, .443, .205), .215, .012).paint(STRAW * .5, .9)]
    for q in C: q.moved(rg.ry(28) @ rg.rx(-84) @ rg.rz(7), V(.06, .0, .34)); 
    low = min(q.v[:, 1].min() for q in C)
    for q in C: q.v[:, 1] -= low; P.append(q.skin('chair'))
    # and the loaf: black through and through, and it does not get any staler
    L = HM.loaf(V(0, 0, 0), (.34, .235), 2, 1., 18); d = np.minimum(np.abs(L.v[:, 0] + L.v[:, 2]), np.abs(L.v[:, 0] - L.v[:, 2])); L.paint(V(.016, .011, .017), .42).mottle(9, .7, 5).edges(1.6, .5); L.mix(V(.19, .016, .120), smooth(.075, .02, d) * smooth(.10, .19, L.v[:, 1]) * .9); P.append(L.skin('loaf'))
    for k in range(7): a = k * 2.4; r = .36 + .10 * (k % 3); P.append(rg.ellipsoid((sin(a) * r, .012, cos(a) * r), (.030, .018, .024), 5, 3).paint(V(.030, .017, .026), .6).skin('loaf'))
    return b, P, laid, []

def laid(b):
    """Whatever is not meant stands far under the floor. The bays come down one after another, each with a little weight in it."""
    n = len(b.rig.names); g = b.rig.index; I = np.tile(np.eye(3), (n, 1, 1)); bays = [g[f'bay{i + 1}'] for i in range(BAYS)]
    def at(show, drop=None, tip=None):
        R, X = I.copy(), b.rig.rest.copy()
        for k in range(1, n):
            if k not in show: X[k] = X[k] + V(0, -40, 0)
        for j, k in enumerate(bays):
            if drop is not None: X[k] = X[k] + V(0, drop[j], 0); R[k] = rg.rx(tip[j])
        return R, X
    def lay(u): return -40. if u < 0 else 1.5 * (1 - u) ** 2 if u < 1 else .05 * max(0., sin(pi * (u - 1) / .8)) if u < 1.8 else 0.   # falls, touches, lifts a hand's width, lies
    ts = np.arange(19) / 30; rise = [at(bays, [lay((t - .055 * j) / .16) for j in range(BAYS)], [-14 * (1 - smooth(0, 1, (t - .055 * j) / .16)) for j in range(BAYS)]) for t in ts]; te = np.arange(16) / 30; gone = [at(bays, [-1.4 * smooth(0, 1, (t - .04 * j) / .34) for j in range(BAYS)], [0] * BAYS) for t in te]
    two = np.array([0, 1.]); return [('idle', two, [at(bays)] * 2), ('rise', ts, rise), ('death', te, gone), ('sit', two, [at([g['chair']])] * 2), ('stuck', two, [at([g['loaf']])] * 2)]

CAST = dict(table=(table, 11000), guest=(guest, 1500), horse=(horse, 2500), headstone=(headstone, 600), skep=(skep, 600), bell_frame=(bell_frame, 600), grave=(grave, 1400))

if __name__ == '__main__':
    a = sys.argv[1:]; out = a[a.index('--preview') + 1] if '--preview' in a else None
    for who in [n for n in CAST if n in a] or [n for n in CAST if n not in ('guest', 'horse')]:   # those two are painted now (tools/art/hi): named here they are made in the old way again, for their bones and clips
        make, most = CAST[who]; b, parts, clips, _ = make(); model = rg.Model(parts, b.rig, ao_rays=64); print(who, model.tris, 'triangles', len(model.v), 'vertices', len(b.rig.names), 'bones', flush=True); assert model.tris <= most, f'{who}: {model.tris} triangles, the ceiling is {most}'; C = clips(b)
        if out:
            from lib import preview
            os.makedirs(out, exist_ok=True); big = who == 'horse'; cell = (3.4, 3.2) if big else (2.6, 2.5); f0 = C[0][2][0]; preview.sheet(model, [f0] * 4, f'{out}/{who}-turn.png', cols=4, cell=cell, px=380, yaw=[35, 125, 215, 305], pitch=48, center_y=1.1 if big else .7); fr, lab = [], []
            for n, ts, F in C:
                if len(ts) < 3: continue
                for i in np.unique(np.round(np.linspace(0, len(ts) - 1, 7)).astype(int)): fr.append(F[i]); lab.append(f'{n} {ts[i]:.2f}')
            if fr: preview.sheet(model, fr, f'{out}/{who}-clips.png', cols=7, cell=cell, px=230, yaw=60 if big else 35, center_y=1.1 if big else .8, labels=lab)
        if '--no-export' not in a: rg.finish(who, model, b.rig, C, MA.REPO)
