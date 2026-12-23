"""The four who go in beside the Mourner: the Ringer, the Sexton, the Teller, the Bidder, the Sin-Eater. docs/CLASSES.md says who they are.
Usage: python3.13 tools/art/heroes.py [ringer sexton teller bidder eater] [--preview DIR] [--clips a,b] [--turn] [--no-export]"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mourner as M
from lib import rig as rg, hero_kit as kit
from lib.rig import V, smooth, fbm, noise, norm, lerp

pi, sin, cos = math.pi, math.sin, math.cos
BRASS, IRON, STEEL, BONE, LEATHER, WOOD = M.BRASS, M.IRON, M.STEEL, M.BONE, M.LEATHER, M.WOOD
STD = dict(hemFL=30, hemSL=90, hemBL=150, hemBR=210, hemSR=270, hemFR=330)

def disc_hat(rings, cols, c, wave=lambda th, r: 0 * th, th_=.016, deg=70):
    """A hat's brim and crown in one sheet. rings: (radius, height) from the edge of the brim to the top."""
    th = np.arange(cols) / cols * 2 * pi; P = np.array([np.stack([np.sin(th) * r, h + wave(th, r), np.cos(th) * r], 1) for r, h in rings]) + V(*c); return rg.sheet(P, th_, closed=True, deg=deg)

# ------------------------------------------------------------------------------------------------ the Ringer

VERDI, VERDI2, TAN, FLEECE, WOOL = V(.020, .152, .140), V(.010, .070, .068), V(.155, .076, .034), V(.50, .43, .33), V(.052, .036, .027)

def ringer():
    b = kit.Build(.062, .03, STD, r1=.235, r2=.30, y2=.70, lamp=('hips', (.385, .955, .08), .20), extra=[('bell', 'weapon', ('W', 0, 1.150, 0)), ('rope1', 'hips', (-.20, .95, -.20)), ('rope2', 'rope1', (-.215, .70, -.235))], tip=(0, 1.02, 0)); P = []
    P += [kit.trunk([(.90, .245, .195, 0), (.985, .238, .192, .004), (1.06, .240, .196, .012), (1.16, .248, .198, .016), (1.27, .262, .192, .008), (1.37, .268, .182, -.002), (1.46, .235, .145, -.008), (1.53, .12, .11, -.01)], WOOL * 1.5), kit.under(b, WOOL * .8, .215, .165, .62)]
    rad = ([.40, .55, .75, .90, .96], [.395, .355, .300, .252, .232])
    P += [kit.panel(b, n, k, rad, .455 + (.03 if 'F' in n else 0), VERDI2 * 1.25, V(.17, .085, .03), BRASS * .55, rows=8, cols=8, dark=(.10, .85), wave=.024, flare=.04) for k, n in enumerate(STD)]
    P.append(kit.cape(b, VERDI, 1.27, 1.30, .92, .012, trim=BRASS * .85, rows=8, cols=40, seed=31, ragged=.03, fold=.9, lining=V(.2, .1, .04)))
    # a standing collar of fleece, a beard that has not been cut since, and the leather cap with its flaps against the noise
    P.append(kit.roll(1.572, .150, .052, FLEECE * .85, sq=.88, seed=3, sag=.05)); h = V(0, 1.690, .012)
    P.append(kit.face())
    beard = rg.sculpt(lambda p: rg.smin(rg.smin(rg.sd_ball(p, V(0, 1.575, .115), (.088, .075, .050)), rg.sd_bone(p, V(0, 1.55, .13), V(.0, 1.44, .165), .068, .026), .05), rg.smin(rg.sd_bone(p, V(.0, 1.632, .128), V(.062, 1.612, .100), .017, .012), rg.sd_bone(p, V(.0, 1.632, .128), V(-.062, 1.612, .100), .017, .012), .02), .02), (-.14, 1.38, 0), (.14, 1.68, .24), .0135, 300)
    beard.paint(V(.40, .37, .33), .9).mottle(24, .35, 4).edges(.6, .9); beard.shade(1 + .22 * np.sin(beard.v[:, 0] * 130 + beard.v[:, 1] * 20)); P.append(beard.skin2('head', 'chest', smooth(1.56, 1.42, beard.v[:, 1]) * .55))
    dome = rg.lathe([(.134, -.005), (.142, .03), (.136, .085), (.110, .135), (.070, .163), (.022, .172), (0, .172)], 16, h, deg=80, disp=lambda t, u: .007 * np.abs(np.sin(t * 3)) * (1 - u)); dome.paint(TAN, .5).mottle(11, .35, 5).edges(.5, .5); th = np.arctan2(dome.v[:, 0], dome.v[:, 2] - .012); dome.mix(TAN * .35, (np.abs(np.sin(th * 3)) < .13) * .7); P.append(dome.skin('head'))
    P.append(rg.lathe([(0, .200), (.020, .196), (.026, .182), (.018, .170), (.034, .163), (0, .160)], 8, h).paint(BRASS, .3, .7).skin('head'))
    band = kit.roll(1.706, .143, .036, FLEECE, sq=1.0, sag=-.012, seed=9, n=22, z=.012, sway=.0); P.append(band.skin('head'))
    th = np.radians(np.linspace(72, 288, 13)); nape = rg.sheet(np.array([[(sin(a) * r, y + .02 * cos(a * 3), .012 + cos(a) * r) for a in th] for y, r in ((1.700, .138), (1.630, .146), (1.560, .168))]), .018, deg=75, flip=True); nape.paint(TAN * .85, .5).mottle(14, .35, 8).edges(.9, .5); nape.mix(FLEECE, smooth(.75, .95, nape.uv[:, 1]) * .85); P.append(nape.skin2('head', 'neck', smooth(1.68, 1.56, nape.v[:, 1]) * .5))
    for sx in (1, -1):    # the flaps stand off like two small shields
        rows, cols = 6, 6; Q = np.zeros((rows, cols, 3))
        for i in range(rows):
            t = i / (rows - 1); w = np.interp(t, [0, .3, .7, 1], [.080, .098, .084, .030])
            for j in range(cols): a = lerp(-1, 1, j / (cols - 1)); Q[i, j] = V(sx * (.140 + .070 * t ** 1.3 - .025 * a * a), 1.702 - .200 * t, .005 + a * w - .012 * t)
        q = rg.sheet(Q, .022, deg=70, flip=sx > 0); q.paint(TAN * 1.15, .5).mottle(14, .35, 8).edges(1.0, .5); rim = np.maximum(smooth(.70, .95, np.abs(q.uv[:, 0] * 2 - 1)), smooth(.75, .95, q.uv[:, 1])); q.mix(FLEECE, np.maximum(rim, q.uv[:, 2] > .5) * .92); P.append(q.skin('head'))
    P += kit.both(kit.leg(b, WOOL * 1.25, 1.35, LEATHER * 1.1, .42, cuff=LEATHER * 2.0))
    P += kit.both(kit.arm(b, VERDI2 * 1.1, 1.24, cuff=BRASS * .55, fore=TAN * .75, hand=TAN * 1.25, puff=.008))
    P += kit.belt(LEATHER * 1.8, .250, .204, .975, .046, BRASS, 1.7)
    # a spare rope at the belt, with its woollen grip
    p = rg.tube([(-.20, .97, -.19), (-.20, .93, -.215), (-.21, .84, -.23), (-.215, .70, -.235), (-.222, .55, -.24), (-.225, .43, -.24), (-.225, .36, -.24)], [.016, .016, .017, .034, .036, .028, .010], 7); p.paint(BONE, .9).mottle(30, .3, 5); y = p.v[:, 1]; p.mix(np.where((np.floor(y / .048) % 2)[:, None] > 0, VERDI, FLEECE), smooth(.78, .74, y) * smooth(.40, .44, y)); P.append(p.skin_chain(['hips', 'rope1', 'rope2'], np.interp(y, [.64, .76, .90, .96], [2, 1, 1, 0])))
    P += kit.lantern(b)
    # the pole, its striped grip, the fork, the bell
    P += [kit.shaft(b, -1.0, .80, [.021, .023, .024, .024, .024, .025], V(.15, .085, .045)), kit.ferrule(b, -1.05, -.94, .031), kit.ferrule(b, .74, .83, .036), kit.wrap(b, -.34, .10, .029, FLEECE, 13, .8, VERDI)]
    for s in (1, -1): P.append(b.weapon(rg.tube([(0, .80, 0), (0, .845, s * .08), (0, .885, s * .165), (0, .955, s * .212), (0, 1.07, s * .220), (0, 1.185, s * .220)], [.026, .024, .022, .021, .020, .021], 6).paint(IRON * 1.1, .42, 1).edges(1, .3)))
    hs = rg.tube([(0, 1.165, z) for z in (-.255, -.20, 0, .20, .255)], [(.030, .030), (.036, .036), (.050, .048), (.036, .036), (.030, .030)], 6, deg=35).paint(V(.15, .085, .045), .6).mottle(14, .3, 3).edges(.7, .4); hs.mix(BRASS, smooth(.215, .22, np.abs(hs.v[:, 2]))); P.append(b.weapon(hs))
    B = rg.lathe([(0, 1.128), (.050, 1.126), (.090, 1.104), (.108, 1.062), (.116, .995), (.130, .930), (.162, .876), (.186, .852), (.184, .838), (.160, .846), (.112, .93), (.095, 1.03), (0, 1.06)], 18, deg=46); y = B.v[:, 1]; r = np.hypot(B.v[:, 0], B.v[:, 2]); ins = B.uv[:, 1] > .68
    B.paint(BRASS * 1.05, .34, .62).mottle(9, .5, 8).edges(.7, .6); green = smooth(.45, .62, fbm(B.v * V(1, .35, 1), 13, 7)) * .75; B.mix(VERDI * 1.1, green * (~ins)); B.metal = B.metal * (1 - green * .8); B.rough = lerp(B.rough, .8, green); B.mix(BRASS * 1.5, np.maximum(smooth(.17, .182, r) * (~ins), np.exp(-((y - 1.06) / .008) ** 2) * .8)); B.shade(np.where(ins, .14, 1)); P.append(b.weapon(B, 'bell'))
    P.append(b.weapon(rg.tube([(0, 1.05, 0), (0, .90, 0), (0, .872, 0), (0, .835, 0), (0, .815, 0)], [.010, .012, .036, .036, .012], 7).paint(IRON, .45, 1).edges(.8, .3), 'bell'))
    chains = [kit.hems(b, .41, .44, rad=.15, keep=.15, freq=2.1), rg.Chains(b.rig, [dict(bones=['rope1', 'rope2'], tip=V(-.225, .36, -.24), freq=.8, damp=.5, drag=.3, rad=.15, soft=.8, out=V(-.6, 0, -.8), keep=.19, hang=.7)], legs=1., floor=.06),
              kit.lamp(b, (1, 0, .1), .31, .18), rg.Chains(b.rig, [dict(bones=['bell'], tip=b.on((0, .84, 0)), freq=1.25, damp=.16, drag=.05, hang=0., limit=40)])]
    return b, P, chains, 1.045

# ------------------------------------------------------------------------------------------------ the Sexton

MOSS, MOSS2, EARTH, LINEN, ASHG = V(.032, .098, .014), V(.026, .068, .013), V(.088, .056, .034), V(.42, .39, .29), V(.30, .33, .26)
# Tarred cloth, near black and wet, and new hemp: what keeps his green from being all there is of him.
OILSKIN, HEMP = V(.036, .031, .022), V(.40, .27, .12)

def sexton():
    PN = dict(hemF=0, hemSL=80, hemBL=148, hemBR=212, hemSR=280)
    b = kit.Build(.018, .01, PN, r1=.20, r2=.27, y2=.62, lamp=('chest', (.115, 1.300, .235), .10), tip=(0, .98, 0)); P = []
    P += [kit.trunk([(.90, .195, .155, 0), (.985, .185, .150, 0), (1.06, .186, .152, -.004), (1.16, .196, .160, -.014), (1.27, .212, .172, -.026), (1.37, .222, .172, -.034), (1.46, .19, .145, -.026), (1.53, .10, .09, -.01)], MOSS2 * 1.7, folds=1.3), kit.under(b, EARTH * .5, .165, .125, .60)]
    rad = ([.30, .45, .62, .90, .96], [.330, .300, .265, .205, .190])
    for k, n in enumerate(PN):
        if n == 'hemF':   # a digger's apron, stiff with clay
            q = kit.panel(b, n, 1, ([.2, .45, .62, .9, .96], [.300, .285, .262, .212, .198]), .30, EARTH * 1.5, EARTH * .5, None, half=44, rows=9, cols=8, wave=.016, flare=.02, ragged=.03, dirt=.9, dark=(0, .8)); q.mix(ASHG * .8, smooth(.42, .30, q.v[:, 1]) * fbm(q.v, 11, 2) * .9); P.append(q)
        else: P.append(kit.panel(b, n, k, rad, .40 + (.05 if 'S' in n else -.02), MOSS2 * 1.5, V(.05, .035, .02), None, half=37, rows=8, cols=7, wave=.030, dirt=.8, dark=(.05, .85)))
    # linen shoulders under an old yoke of oilskin, a knitted muffler
    P.append(kit.cape(b, OILSKIN, 1.05, 1.12, .16, .028, rows=7, cols=30, seed=12, ragged=.05, fold=.45, z0=-.02)); P[-1].rough = np.full(len(P[-1].v), .42); P[-1].mix(ASHG * .6, smooth(.5, 1, 1 - P[-1].uv[:, 1]) * fbm(P[-1].v, 9, 4) * .6)
    bib = kit.strap([(0, y, z) for y, z in ((.99, .162), (1.10, .172), (1.22, .172), (1.33, .164))], [.115, .118, .112, .085], .016, (0, 0, 1), EARTH * 1.7, bone='spine'); bib.skin_chain(['hips', 'spine', 'chest'], np.interp(bib.v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2])); P.append(bib)
    P.append(kit.roll(1.545, .138, .056, LINEN * .55, sq=.95, seed=4, sag=.055, z=.0)); P[-1].mix(MOSS, (np.floor(np.arctan2(P[-1].v[:, 0], P[-1].v[:, 2]) * 3) % 2) * .75); end = rg.sheet(np.array([[(x + .065 - .02 * t, 1.53 - .24 * t, .175 + .02 * sin(t * 3) - .015 * abs(x) * 10) for x in (-.045, 0, .045)] for t in np.linspace(0, 1, 5)]), .018, deg=70, flip=True); kit.cloth(end, LINEN * .5, 5); end.mix(MOSS, (np.floor(end.uv[:, 1] * 5) % 2) * .7); P.append(end.skin('chest'))
    P.append(kit.face(kit.SKIN * .9, c=(0, 1.660, .050)))
    stub = rg.sculpt(lambda p: rg.smin(rg.sd_ball(p, V(0, 1.585, .105), (.072, .050, .046)), rg.sd_bone(p, V(-.045, 1.630, .128), V(.045, 1.630, .128), .014), .03), (-.12, 1.5, .02), (.12, 1.68, .20), .014, 130).paint(V(.30, .29, .26), .9).mottle(30, .4, 4).edges(.6, .8); P.append(stub.skin('head'))
    # the hat: wide, heavy with rain, worn pale along its edge
    wav = lambda t, r: smooth(.13, .37, r) * (-.050 * np.cos(2 * t) - .022 * np.sin(3 * t + .8) - .012 * np.cos(5 * t))
    hat = disc_hat([(.375, 1.655), (.355, 1.672), (.285, 1.700), (.205, 1.716), (.150, 1.722), (.139, 1.752), (.136, 1.800), (.122, 1.855), (.092, 1.900), (.048, 1.922), (.0, 1.926)], 26, (0, 0, .012), wav, .018); top_ = smooth(1.75, 1.93, hat.v[:, 1]); hat.v[:, 2] -= .055 * top_; hat.v[:, 0] += .020 * top_ * np.sin(hat.v[:, 2] * 40); hat.skin('head'); kit.cloth(hat, MOSS, 7, inner=.35); r = np.hypot(hat.v[:, 0], hat.v[:, 2] - .012); hat.mix(ASHG * 1.15, smooth(.325, .372, r) * (hat.uv[:, 2] < .5) * .55); hat.shade(1 + .35 * smooth(1.80, 1.87, hat.v[:, 1])); hat.mix(EARTH, smooth(.5, .8, fbm(hat.v, 8, 3)) * .5); P.append(hat)
    P.append(rg.lathe([(.139, 1.722), (.156, 1.728), (.154, 1.768), (.137, 1.774)], 16, (0, 0, .012), deg=50).paint(LINEN * .95, .85).mottle(22, .35, 6).edges(.4, .5).skin('head'))
    sprig = [rg.tube([V(-.150, 1.745, .02 + .02 * k), V(-.185 - .01 * k, 1.80, -.01 - .045 * k), V(-.205 - .015 * k, 1.835 - .01 * k, -.05 - .075 * k)], [.011, .024, .004], 5) for k in (-.6, .3, 1.1)]; P += [q.paint(V(.030, .075, .030), .7).edges(.8, .3).skin('head') for q in sprig]   # yew, from the churchyard
    P += kit.both(kit.leg(b, EARTH * .75, 1.30, LEATHER * .9, .45, mud=.75)); 
    for q in P[-4:]: q.mix(ASHG * .55, smooth(.55, .05, q.v[:, 1]) * smooth(.35, .7, fbm(q.v, 10, 9)) * .8)
    P += kit.both(kit.arm(b, LINEN, 1.10, bare=True, fore=kit.SKIN * 1.05, hand=kit.SKIN * .85, puff=.016, folds=.010, end=.085))
    P += kit.belt(LEATHER * 1.5, .200, .162, .975, .030, IRON * 1.6)
    # the strap that carries the lamp, and a rolled sheet across the small of his back
    P.append(kit.strap([(.115, 1.315, .200), (.10, 1.40, .175), (.115, 1.49, .10), (.125, 1.525, 0), (.10, 1.48, -.13), (.0, 1.34, -.215), (-.12, 1.18, -.195), (-.205, 1.05, -.09), (-.215, 1.02, .02), (-.165, 1.07, .13), (-.02, 1.20, .185), (.115, 1.30, .200)], .024, .014, (0, .2, 1), LEATHER * 2.2)); P[-1].skin2('chest', 'spine', smooth(1.25, 1.08, P[-1].v[:, 1]))
    roll_ = rg.tube([(-.235, 1.085, -.185), (-.20, 1.10, -.225), (0, 1.125, -.268), (.20, 1.14, -.235), (.235, 1.14, -.195)], [.050, .068, .078, .068, .050], 9, disp=lambda u, v: .006 * np.sin(u * 25)).paint(LINEN * .40, .9).mottle(12, .3, 6).edges(.5, .6); roll_.mix(LEATHER, (np.abs(np.abs(roll_.v[:, 0]) - .13) < .018) * 1.); P.append(roll_.skin2('spine', 'chest', .35))
    # two more straps round the sheet, three pegs for whoever has no stone yet, the lowering rope over his hip, and the keys to the gate
    for k, (x, h_, tip) in enumerate(((-.075, .36, .02), (-.015, .44, -.01), (.050, .33, .03))): q = rg.tube([(x, 1.02, -.292), (x + .02 + .3 * tip, 1.16, -.318), (x + .05 + tip, 1.02 + h_, -.335)], [.013, .017, .019], 6, deg=40).paint(V(.24, .15, .075) * (1 + .15 * k), .75).mottle(18, .3, 20 + k).edges(.9, .4); q.mix(LINEN * 1.05, smooth(.80, .86, q.uv[:, 1])); P.append(q.skin2('chest', 'spine', smooth(1.33, 1.2, q.v[:, 1])))
    for k in range(4): t = np.linspace(.15 * k, 2 * pi + .15 * k + .35, 19); q = rg.tube(np.stack([.246 + .021 * k + .010 * np.sin(t * 3 + k), .805 + (.150 - .006 * k) * np.cos(t), -.045 + (.105 - .004 * k) * np.sin(t)], 1), .0145, 5, deg=70).paint(HEMP * (1.05 - .08 * k), .9).mottle(42, .45, 30 + k).edges(.6, .6); P.append(q.skin('hips'))
    q = rg.tube([(.205, .985, -.045), (.262, .985, -.045), (.330, .955, -.045), (.330, .90, -.045), (.262, .885, -.045)], [.017] * 5, 5).paint(LEATHER * 2.2, .6).edges(.8, .3); P.append(q.skin('hips'))
    t = np.linspace(0, 2 * pi, 13); P.append(rg.tube(np.stack([-.232 + 0 * t, .905 + .036 * np.cos(t), .075 + .036 * np.sin(t)], 1), .0075, 5).paint(IRON * 1.7, .35, .9).edges(.8, .2).skin('hips'))
    for k, a_ in enumerate((-.35, .05, .42)): d_ = V(-.10, -cos(a_), sin(a_)); o_ = V(-.236, .875, .075); q = rg.tube([o_, o_ + d_ * .055, o_ + d_ * (.120 - .012 * k)], [.007, .008, .008], 5).paint((IRON * 1.9, BRASS * .8, STEEL)[k], .3, .9); P.append(q.skin('hips')); P.append(rg.ellipsoid(o_ + d_ * (.112 - .012 * k) + V(0, 0, .014), (.007, .016, .018), 6, 4).paint((IRON * 1.9, BRASS * .8, STEEL)[k], .3, .9).skin('hips'))
    P += kit.lantern(b, 1.06, links=2)
    # the spade
    P += [kit.shaft(b, -.72, .62, .0215, V(.20, .115, .058)), kit.wrap(b, -.10, .16, .0245, LINEN * .5, 9), kit.ferrule(b, .50, .60, .030)]
    P.append(b.weapon(rg.tube([(x, -.735, 0) for x in (-.085, -.05, 0, .05, .085)], [.018, .021, .025, .021, .018], 7).paint(V(.20, .115, .058), .5).edges(.7, .3)))
    R = []; ys = [.545, .60, .625, .70, .82, .93, 1.0, 1.045]; W_ = [.028, .036, .148, .152, .148, .132, .088, .010]
    for y, w in zip(ys, W_): bow = .030 * (y - .55); R.append([(-w, y, bow * 0 + .012), (-w * .5, y, -.010), (0, y, -.016), (w * .5, y, -.010), (w, y, .012)])
    bl = rg.sheet(np.array(R), .013, deg=40); bl.paint(IRON * 1.25, .38, .8).mottle(9, .45, 11).edges(1.2, .4); edge = np.maximum(smooth(.90, 1.0, np.abs(bl.uv[:, 0] * 2 - 1)) * (bl.v[:, 1] > .64), smooth(.955, 1.03, bl.v[:, 1])); bl.mix(STEEL * 1.4, edge * .95); bl.rough = lerp(bl.rough, .2, edge); bl.mix(EARTH, smooth(.5, .7, fbm(bl.v, 12, 2)) * .55 * (1 - edge)); P.append(b.weapon(bl)); P.append(b.weapon(rg.tube([(0, .56, -.012), (0, .72, -.018), (0, .84, -.012)], [.026, .016, .006], 6).paint(IRON * 1.3, .4, 1)))
    chains = [kit.hems(b, .33, .33, rad=.115, keep=.13, freq=2.2), kit.lamp(b, (0, 0, 1), .06, .15, freq=.8, damp=.7, hang=1., limit=70)]
    return b, P, chains, 1.0

# ------------------------------------------------------------------------------------------------ the Teller

STRAW, HONEY, INKB, GAUZE = V(.44, .180, .012), V(.56, .25, .018), V(.026, .022, .023), V(.105, .088, .070)

def coils(p, axis_h, pitch, dark=.45):
    k = np.abs(((axis_h / pitch) % 1) - .5) * 2; return p.shade(lerp(1.0, dark, smooth(.55, 1, k)))

def teller():
    b = kit.Build(-.022, 0, STD, r1=.185, r2=.33, y2=.50, lamp=('hips', (.375, .965, .12), .20), extra=[('skep', 'chest', (0, 1.30, -.17))], tip=(.10, .72, 0)); P = []
    P += [kit.trunk([(.90, .180, .145, 0), (.985, .150, .125, 0), (1.06, .142, .120, .002), (1.16, .158, .130, .006), (1.27, .180, .148, .008), (1.37, .188, .145, .0), (1.46, .160, .12, -.006), (1.53, .085, .08, -.01)], INKB * 1.5), kit.under(b, STRAW * .30, .175, .150, .40)]
    rad = ([.05, .3, .6, .86, .96], [.535, .455, .340, .222, .176])
    for k, n in enumerate(STD): P.append(kit.panel(b, n, k, rad, .10 + (.04 if 'F' in n else 0), INKB * 1.3, INKB * 1.2, HONEY * .9, half=36, sides=0., rows=10, cols=8, ragged=.02, wave=.045, flare=.03, dirt=.08, dark=(-.5, .6)))
    ap = kit.panel(b, 'hemFL', 7, ([.05, .3, .6, .86, .96], [.555, .478, .362, .240, .192]), .27, STRAW * .95, STRAW * .4, None, half=0, rows=2, cols=2)   # placeholder for its skin only
    rows, cols = 10, 9; Q = np.zeros((rows, cols, 3))
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols): a = lerp(-1, 1, j / (cols - 1)); y = lerp(.985, .245 + .035 * a * a, t); r = np.interp(y, [.05, .3, .6, .86, .96, 1.0], [.580, .500, .382, .258, .200, .178]) + (.010 + .02 * t) * cos(a * pi * 3); Q[i, j] = kit.ring(a * lerp(26, 29, t), r, y)
    q = rg.sheet(Q[::-1], .011, deg=75); kit.cloth(q, V(.105, .075, .042), 77, hem=(-.35, .75)); q.mix(HONEY * .9, np.maximum(smooth(.86, .90, 1 - q.uv[:, 1]), smooth(.90, .96, np.abs(q.uv[:, 0] * 2 - 1)) * .45) * (q.uv[:, 2] < .5)); h, x = q.v[:, 1], q.v[:, 0]; lo = smooth(.62, .40, h); up = smooth(.70, .93, h); L = smooth(-.10, .10, x)
    P.append(q.skin_top2(['hips', 'hemFL1', 'hemFR1', 'hemFL2', 'hemFR2'], np.stack([up, (1 - up) * (1 - lo) * L, (1 - up) * (1 - lo) * (1 - L), lo * L, lo * (1 - L)], 1)))
    P.append(kit.cape(b, INKB * 1.9, .84, .92, .62, .006, trim=HONEY, rows=7, cols=32, seed=17, ragged=.03, fold=.8, lining=STRAW * .5))
    P.append(kit.face(kit.SKIN * 1.05, r=(.078, .108, .086)))
    # the veil hangs from the brim, tucked into the collar; the hat above it is all straw
    th = np.arange(24) / 24 * 2 * pi; rowsv = [(.262, 1.735), (.270, 1.66), (.262, 1.58), (.222, 1.505), (.170, 1.478)]; vl = rg.sheet(np.array([np.stack([np.sin(th) * r * (1 + .05 * np.sin(th * 8 + i)), y + 0 * th, np.cos(th) * r * (1 + .05 * np.sin(th * 8 + i)) * .95 + .008], 1) for i, (r, y) in enumerate(rowsv)])[::-1], .008, closed=True, deg=80)
    kit.cloth(vl, GAUZE, 8, inner=.4); vl.trans[:] = .12; net = (np.abs(np.sin(np.arctan2(vl.v[:, 0], vl.v[:, 2]) * 12)) * .3 + .8); vl.shade(net); vl.mix(STRAW * .45, smooth(1.52, 1.49, vl.v[:, 1]) * .7); P.append(vl.skin2('head', 'chest', smooth(1.66, 1.50, vl.v[:, 1])))
    wav = lambda t, r: smooth(.14, .39, r) * (-.028 * np.cos(2 * t) + .010 * np.sin(3 * t + 1)); hat = disc_hat([(.395, 1.708), (.388, 1.722), (.352, 1.731), (.316, 1.738), (.280, 1.745), (.244, 1.751), (.208, 1.755), (.172, 1.759), (.146, 1.762), (.142, 1.800), (.128, 1.842), (.088, 1.862), (.0, 1.868)], 28, (0, 0, .010), wav, .015, 60); hat.paint(STRAW, .8).mottle(18, .3, 5).edges(.6, .5); r = np.hypot(hat.v[:, 0], hat.v[:, 2] - .01)
    k = np.round(hat.uv[:, 1] * 12).astype(int); hat.shade(np.where((k % 2 == 0) & (r > .15), .46, 1.08)); hat.shade(np.where(hat.uv[:, 2] > .5, .35, 1)); hat.mix(INKB, smooth(.368, .384, r) * .95); P.append(hat.skin('head'))
    P.append(rg.lathe([(.143, 1.762), (.156, 1.766), (.153, 1.802), (.141, 1.806)], 16, (0, 0, .01), deg=50).paint(INKB, .7).skin('head')); 
    for s in (1, -1): tb = rg.sheet(np.array([[(s * (.03 + .05 * t) + x * (1 + t), 1.785 - .075 * t - .06 * t * t, -.150 - .20 * t) for x in (-.020, .020)] for t in np.linspace(0, 1, 5)]), .006, deg=70, flip=True); P.append(kit.cloth(tb, INKB, 4).skin('head'))
    P += kit.both(kit.leg(b, INKB, .9, LEATHER * .8, .40, tris=150))
    P += kit.both(kit.arm(b, INKB * 1.9, .92, cuff=HONEY * .8, fore=V(.42, .32, .16), hand=V(.46, .35, .18), puff=.014))
    P += kit.belt(HONEY * .8, .160, .134, .985, .026, None)
    # the skep on her back: coiled straw on a board, two straps, and a few of the ones who live there
    c = V(0, 1.115, -.315); hv = rg.lathe([(0, .0), (.185, .0), (.192, .03), (.196, .10), (.190, .18), (.170, .26), (.132, .325), (.080, .365), (.030, .380), (0, .383)], 18, c, deg=70, disp=lambda t, u: .0035 * np.sin(t * 9)); hv.paint(STRAW * .95, .85).mottle(16, .3, 9).edges(.4, .4); lv = np.round(hv.uv[:, 1] * 9).astype(int); hv.shade(np.where(lv % 2 == 0, .66, 1.08))
    door = np.exp(-((hv.v[:, 0]) / .045) ** 2 - ((hv.v[:, 1] - c[1] - .07) / .05) ** 2) * (hv.v[:, 2] < c[2]); hv.mix(V(.01, .006, .003), np.clip(door * 1.6, 0, 1)); P.append(hv.skin('skep'))
    P.append(rg.lathe([(0, -.028), (.205, -.028), (.212, -.018), (.212, 0), (.19, .004)], 12, c, deg=30).paint(WOOD * 1.8, .7).mottle(12, .3, 2).edges(.8, .3).skin('skep')); P.append(rg.lathe([(0, .435), (.018, .43), (.026, .405), (.020, .38), (.034, .372)], 8, c).paint(STRAW * .7, .8).skin('skep'))
    for s in (1, -1): P.append(kit.strap([(s * .13, 1.21, -.165), (s * .135, 1.40, -.165), (s * .13, 1.512, -.08), (s * .125, 1.512, .04), (s * .12, 1.40, .145), (s * .125, 1.24, .160), (s * .155, 1.14, .07), (s * .15, 1.13, -.07)], .017, .012, (0, .3, 1), LEATHER * 2.4))
    for i, (a, y) in enumerate(((.7, .21), (-.9, .27), (2.4, .24), (1.9, .12), (-2.2, .30))): r = np.interp(y, [.1, .18, .26, .325], [.196, .19, .17, .132]) + .012; n = V(sin(a), .25, cos(a)); q = rg.ellipsoid(c + V(sin(a) * r, y, cos(a) * r), (.015, .013, .024), 5, 4); q.paint(HONEY * 1.3, .5, 0, 0, .35); P.append(q.skin('skep'))
    P += kit.lantern(b, 1.10)
    # the key of the bee-house door, as long as her arm twice over
    KEY = V(.30, .29, .28); P += [kit.shaft(b, -.52, .76, .0175, KEY), kit.ferrule(b, -.50, -.44, .034, BRASS), kit.ferrule(b, .32, .36, .029, BRASS), kit.ferrule(b, .40, .43, .026, KEY), kit.wrap(b, -.12, .14, .0225, HONEY * .6, 9), kit.ferrule(b, .73, .80, .026, KEY)]
    P[-6].metal[:] = .75; P[-6].rough[:] = .4
    for cx, cy, r in ((0, -.72, .072), (-.088, -.60, .058), (.088, -.60, .058)): a = np.linspace(0, 2 * pi, 11); q = rg.tube([(cx + sin(t) * r, cy + cos(t) * r, 0) for t in a], .0165, 6, up=(0, 0, 1), cap=(False, False)); P.append(b.weapon(q.paint(KEY * 1.15, .36, .8).edges(1, .4)))
    outline = [(.0, .50), (.20, .50), (.20, .555), (.125, .555), (.125, .59), (.215, .59), (.215, .645), (.125, .645), (.125, .68), (.20, .68), (.20, .735), (.0, .735)]
    for x0, x1, y0, y1 in ((.0, .125, .50, .735), (.115, .205, .50, .555), (.115, .225, .59, .645), (.115, .205, .68, .735)):
        g = rg.tube([((x0 + x1) / 2, y0, 0), ((x0 + x1) / 2, y1, 0)], 1., up=(0, 0, 1), shape=np.array([(-(x1 - x0) / 2, -.013), (-(x1 - x0) / 2, .013), ((x1 - x0) / 2, .013), ((x1 - x0) / 2, -.013)]), deg=30); P.append(b.weapon(g.paint(KEY * 1.25, .34, .75).mottle(14, .3, 4).edges(1.2, .3)))
    chains = [kit.hems(b, .52, .10, rad=.16, keep=.15, freq=1.6, drag=1.2), kit.lamp(b, (1, 0, .3), .40, .17)]
    return b, P, chains, .97

# ------------------------------------------------------------------------------------------------ the Bidder

BLACK, WHITE, PLUSH = V(.014, .019, .038), V(.55, .63, .76), V(.020, .022, .030)
# Half mourning, for the lining: he has been at this for longer than anybody has to wear black.
LILAC, LAUREL = V(.140, .055, .260), V(.016, .060, .028)

def bidder():
    PN = dict(tailL=158, tailR=202, sideL=102, sideR=258)
    b = kit.Build(-.012, -.006, PN, r1=.180, r2=.245, y2=.56, lamp=('weapon', (.215, .985, 0), .10), extra=[('rib1', 'head', (0, 1.80, -.125)), ('rib2', 'rib1', (0, 1.50, -.215)), ('crape1', 'weapon', ('W', 0, 1.02, 0)), ('crape2', 'crape1', ('W', 0, .80, -.03))], tip=(0, 1.12, 0)); P = []
    t = kit.trunk([(.90, .170, .135, 0), (.985, .152, .124, 0), (1.06, .146, .122, .004), (1.16, .160, .132, .006), (1.27, .188, .146, .004), (1.37, .205, .146, -.002), (1.46, .180, .122, -.008), (1.53, .085, .08, -.01)], BLACK * 1.3, folds=.35, cols=24); x, y, z = t.v.T; f = smooth(.012, -.004, np.abs(x) - np.interp(y, [.9, 1.05, 1.3, 1.5], [.075, .050, .085, .055])) * (z > .02); t.mix(WHITE * .85, f); t.mix(BLACK, f * (np.abs(x) < .008) * .6); P.append(t)
    P.append(kit.under(b, BLACK, .150, .112, .70))
    rad = ([.2, .4, .6, .86, .96], [.375, .325, .265, .185, .170])
    for k, n in enumerate(PN): tl = 'tail' in n; P.append(kit.panel(b, n, k, rad, .27 if tl else .62, BLACK * 1.15, LILAC * 1.5, WHITE * 1.05, half=26 if tl else 34, rows=11 if tl else 6, cols=9, ragged=.0, wave=.020, flare=.05, dirt=.0, dark=(-.8, .6)))
    P.append(kit.cape(b, BLACK * 1.5, 1.0, 1.06, .52, .012, trim=WHITE * 1.1, rows=9, cols=34, seed=44, ragged=0., fold=.35, lining=LILAC, band=.74))
    # collar, bands, sash
    P.append(kit.roll(1.548, .100, .046, WHITE, sq=.92, sag=.02, seed=2, z=.005, n=18, sway=0.)); 
    for s in (1, -1): q = rg.sheet(np.array([[(s * (.008 + .05 * a + .022 * tt), 1.535 - .20 * tt, .128 + .045 * tt - .02 * a) for a in ((0, .5, 1) if s > 0 else (1, .5, 0))] for tt in np.linspace(0, 1, 4)]), .010, deg=60, flip=True); P.append(kit.cloth(q, WHITE, 3, inner=.5).skin('chest'))
    P.append(kit.strap([(.185, 1.455, .0), (.155, 1.50, .085), (.09, 1.40, .165), (0, 1.27, .175), (-.09, 1.13, .150), (-.155, 1.02, .07), (-.165, .985, -.03), (-.09, 1.06, -.135), (.02, 1.23, -.175), (.12, 1.40, -.160), (.175, 1.49, -.075), (.185, 1.455, .0)], .056, .014, (.35, 1, 0), LILAC * 1.7, .8)); P[-1].skin_chain(['hips', 'spine', 'chest'], np.interp(P[-1].v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2]))
    P.append(kit.face(kit.SKIN * 1.25, r=(.076, .116, .088), nose=.040)); hair = rg.sculpt(lambda p: rg.smax(rg.sd_ball(p, V(0, 1.665, .005), (.098, .110, .105)), p[..., 2] - .045, .02), (-.13, 1.52, -.13), (.13, 1.80, .08), .016, 120).paint(V(.34, .33, .31), .85).mottle(25, .35, 3).edges(.4, .8); P.append(hair.skin('head'))
    # the hat, with the crape falling behind
    hc = (0, 0, .004); hat = disc_hat([(.200, 1.742), (.192, 1.754), (.150, 1.744), (.123, 1.745), (.120, 1.80), (.119, 1.90), (.127, 2.00), (.140, 2.070), (.133, 2.084), (.0, 2.084)], 20, hc, lambda t, r: smooth(.12, .2, r) * .028 * np.abs(np.sin(t)) ** 2 - smooth(.12, .2, r) * .012 * np.cos(t) ** 2, .013, 45); hat.paint(PLUSH, .75).mottle(7, .25, 4).edges(.9, .4); r = np.hypot(hat.v[:, 0], hat.v[:, 2] - .004); hat.mix(WHITE * .95, smooth(.165, .185, r) * .95); hat.mix(PLUSH * 1.5, smooth(2.066, 2.083, hat.v[:, 1]) * .6); P.append(hat.skin('head'))
    P.append(rg.lathe([(.121, 1.752), (.134, 1.757), (.133, 1.850), (.119, 1.856)], 18, hc, deg=50, disp=lambda t, u: .004 * np.sin(t * 4)).paint(WHITE, .9).mottle(20, .25, 5).edges(.4, .5).skin('head'))
    for s in (1, -1): P.append(rg.sculpt(lambda p: rg.sd_ball(p, V(s * .048, 1.80, -.142), (.050, .034, .022)), (s * .048 - .07, 1.74, -.19), (s * .048 + .07, 1.86, -.10), .013, 60).paint(WHITE * .95, .9).edges(.5, .8).skin('head'))
    for s, w, ln, col in ((1, .062, .84, WHITE), (-1, .058, .66, LILAC * 1.5)):
        ts = np.linspace(0, 1, 10); q = rg.sheet(np.array([[(s * (.022 + .045 * a) + u * w * (1 + .35 * a), 1.80 - ln * a + (.03 * abs(u) if a == 1 else 0), np.interp(1.80 - ln * a, [1.0, 1.3, 1.5, 1.7, 1.8], [-.285, -.262, -.222, -.165, -.140]) - .010 * sin(a * 9 + s) - .008 * (1 - abs(u))) for u in (-1, 0, 1)] for a in ts]), .007, deg=75, flip=True); kit.cloth(q, col, 9 + s, inner=.7); P.append(q.skin_chain(['head', 'rib1', 'rib2'], np.interp(q.v[:, 1], [1.42, 1.56, 1.72, 1.80], [2, 1.1, .9, 0])))
    # silver buttons, the list of who is asked, and a wreath on his arm's side with a ribbon on it: he never comes with nothing
    for y in (1.05, 1.13, 1.21):
        for sx in (1, -1): P.append(rg.ellipsoid(V(sx * np.interp(y, [1.05, 1.21], [.055, .078]), y, np.interp(y, [1.05, 1.21], [.140, .158])), (.013, .013, .008), 6, 4).paint(STEEL * 1.3, .25, .9).skin('spine'))
    q = rg.tube([(-.07, .985, -.165), (.06, .955, -.185), (.17, .925, -.165)], [.026, .027, .026], 8, deg=50).paint(V(.62, .58, .47), .85).edges(.5, .5); q.mix(LILAC, np.abs(q.uv[:, 1] - .5) < .12); P.append(q.skin('hips'))
    t = np.linspace(0, 2 * pi, 25)[:-1]; wc = V(.205, .80, .015); ring = rg.tube(np.stack([wc[0] + .020 * np.sin(2 * t) + .055 * np.cos(t) * -.35, wc[1] + .122 * np.cos(t), wc[2] + .122 * np.sin(t)], 1)[np.r_[0:24, 0]], .030, 6, deg=60); ring.paint(LAUREL * .7, .8).mottle(30, .5, 71); P.append(ring.skin('hips'))
    for k, a_ in enumerate(np.linspace(0, 2 * pi, 23)[:-1]):
        c_ = wc + V(.018 - .019 * cos(a_), .122 * cos(a_), .122 * sin(a_)); d_ = norm(V(.55 * (1 if k % 2 else .2), -sin(a_) + .5 * cos(a_) * (1 if k % 2 else -1), cos(a_) + .5 * sin(a_) * (1 if k % 2 else -1)))
        P.append(rg.tube([c_, c_ + d_ * .035, c_ + d_ * .075], [(.006, .006), (.022, .008), (.003, .003)], 5).paint(LAUREL * (1.0 + .5 * (k % 3)), .6).edges(1., .3).skin('hips'))
    for k, (dy, dz) in enumerate(((-.13, .055), (-.15, -.045))): q = rg.sheet(np.array([[(wc[0] + .045 + .02 * a, wc[1] - .10 + dy * a, wc[2] + dz * a + u * .024 * (1 + .4 * a)) for u in (-1, 0, 1)] for a in np.linspace(0, 1, 5)]), .006, deg=75, flip=True); kit.cloth(q, WHITE, 60 + k, inner=.8); P.append(q.skin('hips'))
    P.append(rg.ellipsoid(wc + V(.040, -.105, 0), (.020, .026, .040), 7, 5).paint(WHITE * 1.05, .9).skin('hips'))
    P += kit.both(kit.leg(b, BLACK * 1.2, .88, BLACK * .8, .46, tris=190, mud=.8, gaiter=WHITE * .72, cuff=BLACK * 1.4))
    P += kit.both(kit.arm(b, BLACK * 1.6, .94, cuff=WHITE * .9, fore=BLACK * 1.4, hand=WHITE * .95, folds=.004))
    band = rg.lathe([(.078, -.034), (.093, -.028), (.093, .028), (.078, .034)], 11, lerp(b.sh, b.elbow, .80), norm(b.elbow - b.sh), deg=50).paint(WHITE, .9).skin('armL'); P.append(band)
    P += kit.belt(BLACK * .7, .160, .134, .985, .020, STEEL)
    # the staff: black, wound with white, a silver knob, a hook for the lamp, ribbons
    P += [kit.shaft(b, -1.10, 1.03, .0195, BLACK * 1.4, n=5), kit.ferrule(b, -1.14, -1.03, .027, STEEL), kit.ferrule(b, .94, .99, .030, STEEL), kit.wrap(b, -.22, .10, .0235, WHITE * .9, 9), kit.wrap(b, .42, .90, .0225, WHITE, 11, .9, BLACK * 1.3)]
    P.append(b.weapon(rg.lathe([(0, 1.01), (.022, 1.01), (.026, 1.03), (.018, 1.045), (.040, 1.075), (.046, 1.11), (.034, 1.145), (.012, 1.16), (0, 1.162)], 10).paint(STEEL * 1.3, .25, .9).edges(.8, .3)))
    P.append(b.weapon(rg.tube([(0, .965, 0), (.06, 1.035, 0), (.135, 1.075, 0), (.200, 1.055, 0), (.215, .995, 0)], [.014, .014, .013, .012, .010], 6).paint(IRON * 1.4, .4, 1).edges(1, .3)))
    for i, (s, w, ln, col) in enumerate(((1, .034, .56, WHITE), (-1, .036, .44, BLACK * 1.7))):
        ts = np.linspace(0, 1, 8); q = rg.sheet(np.array([[(-.015 - .03 * a + u * w, 1.0 - ln * a, -.030 - .012 * s - .045 * a + .010 * sin(a * 8 + i * 2)) for u in (-1, 0, 1)] for a in ts]), .006, deg=75, flip=True); kit.cloth(q, col, 19 + s, inner=.75); q = q.moved(b.WF, b.grip); wy = (q.v - b.grip) @ b.WF[:, 1]; P.append(q.skin_chain(['weapon', 'crape1', 'crape2'], np.interp(wy, [.72, .84, .96, 1.0], [2, 1.1, .9, 0])))
    P += kit.lantern(b, 1.10, links=2)
    chains = [kit.hems(b, .35, .27, rad=.10, keep=.12, freq=1.7, drag=1.1), rg.Chains(b.rig, [dict(bones=['rib1', 'rib2'], tip=V(0, 1.10, -.275), freq=1.0, damp=.4, drag=1.6, hang=.9, limit=80, soft=.6, out=V(0, 0, -1), keep=.13)], floor=.05),
              rg.Chains(b.rig, [dict(bones=['chain', 'lantern'], tip=b.lamp_y - V(0, .36, 0), freq=.8, damp=.6, drag=.12, soft=1., hang=1., limit=100), dict(bones=['crape1', 'crape2'], tip=b.on((0, .50, -.06)), freq=.25, damp=.9, drag=1.6, hang=0., limit=175, grav=11)], floor=.05)]
    return b, P, chains, 1.08

# ------------------------------------------------------------------------------------------------ the Sin-Eater

SOOT, PEWTER, PLUM, MAPLE, CRUST = V(.0195, .020, .0275), V(.108, .121, .150), V(.098, .0075, .070), V(.36, .190, .072), V(.25, .115, .036)
TWEED = PEWTER * V(1.12, 1., .84)   # a warmer grey than the cloak, so that the cap stays what it is in either coat

def patch(p, rows, cols, u0, u1, v0, v1, col, skin, off=.007, n=5, seed=0):
    """A piece of other cloth sewn on a sheet of `rows` by `cols`: across from u0 to u1 and along from v0 to v1 (0..1), with its stitches."""
    G, N = p.v[:rows * cols].reshape(rows, cols, 3), p.vnormals()[:rows * cols].reshape(rows, cols, 3)
    def at(A, u, v):
        x, y = u * (cols - 1), v * (rows - 1); i, j = min(int(y), rows - 2), min(int(x), cols - 2); a, b = x - j, y - i; return (A[i, j] * (1 - a) + A[i, j + 1] * a) * (1 - b) + (A[i + 1, j] * (1 - a) + A[i + 1, j + 1] * a) * b
    tilt = .10 * (noise(np.array([[seed * 1.7, 0, 0]]), 1.3, 3)[0] - .5); Q = np.array([[at(G, lerp(u0, u1, s) + tilt * (t - .5) * (v1 - v0), lerp(v0, v1, t)) + norm(at(N, lerp(u0, u1, s), lerp(v0, v1, t))) * off for s in np.linspace(0, 1, n)] for t in np.linspace(0, 1, n)])
    q = rg.sheet(Q, .006, deg=75); kit.cloth(q, col, seed); e = np.maximum(np.abs(q.uv[:, 0] * 2 - 1), np.abs(q.uv[:, 1] * 2 - 1)); q.mix(BONE * .9, (e > .95) * (np.round((q.uv[:, 0] + q.uv[:, 1]) * (n - 1)) % 2 == 0) * .22); return skin(q)

def loaf(c, r, seed=0, dark=1., n=12):
    """A round loaf with a cross cut in it."""
    p = rg.lathe([(0, .0), (r[0] * .82, .0), (r[0], r[1] * .30), (r[0] * .94, r[1] * .62), (r[0] * .66, r[1] * .90), (r[0] * .30, r[1]), (0, r[1] * 1.02)], n, c, deg=80, disp=lambda t, u: r[0] * .05 * np.sin(t * 3 + seed)); p.paint(CRUST * dark, .75).mottle(16, .5, seed).edges(.6, .4)
    d = p.v - V(*c); cut = np.minimum(np.abs(d[:, 0] + d[:, 2]), np.abs(d[:, 0] - d[:, 2])); p.mix(V(.50, .36, .20) * dark, smooth(r[0] * .17, r[0] * .05, cut) * smooth(r[1] * .5, r[1] * .8, d[:, 1]) * .9); return p

def eater():
    PN = dict(hemFL=48, hemSL=100, hemBL=153, hemBR=207, hemSR=260, hemFR=312); HR, HY = .205, .118   # the bowl: how wide and how deep
    fd = norm(kit.HAND - kit.FORE); probe = V(.205 + .052, 1.465, -.01) + kit.HAND; bowl = probe + fd * .07 + V(-.045, .055, .075)
    b = kit.Build(.052, .012, PN, r1=.285, r2=.41, y2=.50, lamp=('hips', (-.395, .96, -.17), .17), extra=[('bowl', 'handL', tuple(bowl)), ('bag', 'hips', (.335, 1.00, -.235))], tip=(0, .95, 0)); P = []
    P += [kit.trunk([(.90, .205, .165, 0), (.985, .200, .165, .004), (1.06, .204, .170, .010), (1.16, .214, .172, .012), (1.27, .230, .168, .004), (1.37, .240, .162, -.004), (1.46, .215, .135, -.008), (1.53, .11, .10, -.01)], PLUM * .55, folds=.7), kit.under(b, SOOT * .9, .185, .145, .62)]
    ap = P[0]; ap.mix(PEWTER * .8, smooth(.05, .03, np.abs(ap.v[:, 0])) * (ap.v[:, 2] > 0) * .55)   # a shirt where the waistcoat does not meet
    rad = ([.12, .35, .62, .88, .96], [.505, .455, .385, .312, .292]); rows, cols = 11, 7; y2 = b.y2; clothes = [SOOT * 1.75, SOOT * 1.45, SOOT * 1.65, SOOT * 1.5, SOOT * 1.7, SOOT * 1.8]
    bits = dict(hemFL=((.40, .82, .10, .32, TWEED * .62, 1), (.18, .50, .50, .66, V(.052, .031, .020), 2)), hemSL=((.25, .72, .30, .52, V(.058, .034, .021), 3),), hemBL=((.15, .62, .08, .30, PLUM * .6, 4), (.45, .85, .52, .70, TWEED * .55, 5)), hemBR=((.30, .80, .24, .46, TWEED * .7, 6),), hemSR=((.20, .66, .06, .26, V(.050, .029, .019), 7),), hemFR=((.22, .62, .34, .54, TWEED * .55, 8), (.45, .82, .05, .20, PLUM * .55, 9)))
    for k, n in enumerate(PN):
        skin = lambda q, n=n: q.skin_chain(['hips', n + '1', n + '2'], np.interp(q.v[:, 1], [y2 - .16, y2 + .08, y2 + .22, .93], [2, 1.1, .95, 0]))
        q = kit.panel(b, n, k, rad, .175 + (.05 if 'F' in n else 0), clothes[k], PLUM * 1.25, PLUM * 1.2, half=36, rows=rows, cols=cols, wave=.030, flare=.045, ragged=.06, dirt=.45, dark=(-.15, .8), seed=40)
        if 'F' in n: u = q.uv[:, 0] if n == 'hemFL' else 1 - q.uv[:, 0]; q.mix(PLUM, smooth(.30, .17, u) * (q.uv[:, 2] < .5) * .95)   # the front is turned back
        P.append(q); P += [patch(q, rows, cols, u0, u1, v0, v1, c, skin, seed=s) for u0, u1, v0, v1, c, s in bits[n]]
    # the cape of it, broad as a door, open in front, and a collar that has been turned up since October
    cp = kit.cape(b, SOOT * 1.9, 1.24, 1.30, 1.60, .010, rows=9, cols=40, seed=52, ragged=.05, fold=.62, lining=PLUM * 1.1, painted=.36, trim=PLUM * 1.35, band=.80); th = np.arctan2(cp.v[:, 0], cp.v[:, 2]); out = cp.uv[:, 2] < .5; cp.mix(PLUM, smooth(.30, .20, np.abs(th) - .10 * smooth(1.5, 1.2, cp.v[:, 1])) * out * .95); cp.mix(PLUM * .25, smooth(.045, .02, np.abs(th)) * out); P.append(cp)
    def on_cape(q): x = q.v[:, 0]; a = smooth(.15 + b.dx * .6, .32 + b.dx, np.abs(x)) * .86; return q.skin_top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (x > 0), a * (x <= 0)], 1))
    full = np.concatenate([cp.v[:360].reshape(9, 40, 3), cp.v[:360].reshape(9, 40, 3)[:, :1]], 1); nn = cp.vnormals()[:360].reshape(9, 40, 3); nn = np.concatenate([nn, nn[:, :1]], 1)
    class wide:
        v = full.reshape(-1, 3)
        @staticmethod
        def vnormals(): return nn.reshape(-1, 3)
    for u0, u1, v0, v1, c, s in ((.13, .24, .10, .46, TWEED * .78, 11), (.40, .50, .30, .62, V(.075, .044, .026), 12), (.52, .62, .06, .34, PLUM * .6, 13), (.72, .84, .28, .62, TWEED * .6, 14)): P.append(patch(wide, 9, 41, u0, u1, v0, v1, c, on_cape, .009, 5, s))
    a = np.radians(np.linspace(-142, 142, 17)); col = rg.sheet(np.array([[(sin(t) * r * (1.05 - .05 * cos(t)), y - .055 * smooth(1.9, 2.5, abs(t)) * (y > 1.56) , -cos(t) * r * .92 - .006) for t in a] for y, r in ((1.505, .165), (1.565, .172), (1.625, .196), (1.675, .222))]), .016, deg=75, flip=True); rg.outward(col); d_ = col.v - V(0, 0, -.006); io = np.einsum('ij,ij->i', col.vnormals() * V(1, 0, 1), d_ * V(1, 0, 1)); kit.cloth(col, SOOT * 1.9, 53, inner=1.); col.mix(PLUM * 1.35, (io < 0) * .97); col.mix(PLUM, smooth(1.655, 1.67, col.v[:, 1]) * .8); P.append(col.skin2('chest', 'neck', .25))
    P.append(kit.roll(1.560, .118, .046, PEWTER * 1.15, sq=.92, seed=5, sag=.045, z=.0)); P[-1].mix(PLUM * .8, (np.floor(np.arctan2(P[-1].v[:, 0], P[-1].v[:, 2]) * 2.6 + P[-1].v[:, 1] * 9) % 3 == 0) * .7)
    for u0, u1, s in ((.010, .056, 21), (.944, .990, 22)): P.append(patch(wide, 9, 41, u0, u1, .0, .94, PLUM * 1.1, on_cape, .016, 9, s))   # and its two lapels
    # a face that has been out in all weathers and minds nobody, and grey hair cut with the bread knife
    f = kit.face(kit.SKIN * 1.12, c=(0, 1.665, .048), r=(.084, .118, .092), nose=.028); y, z, x = f.v[:, 1] - 1.665, f.v[:, 2] - .048, np.abs(f.v[:, 0]); f.shade(1 - .40 * np.exp(-((x - .040) / .020) ** 2 - ((y + .012) / .012) ** 2) * (z > 0)); f.shade(1 - .45 * np.exp(-(x / .030) ** 2 - ((y + .072) / .008) ** 2) * (z > 0)); f.mix(kit.SKIN * V(1.45, .95, .95), np.exp(-((x - .052) / .022) ** 2 - ((y + .030) / .020) ** 2) * (z > 0) * .5); P.append(f)
    hair = rg.sculpt(lambda p: rg.smax(rg.smin(rg.sd_ball(p, V(0, 1.668, -.006), (.104, .108, .112)), rg.smin(rg.sd_ball(p, V(.082, 1.622, .0), (.036, .060, .048)), rg.sd_ball(p, V(-.082, 1.622, .0), (.036, .060, .048)), .02), .03), p[..., 2] - .058 - .2 * np.maximum(1.66 - p[..., 1], 0) * 0, .02), (-.15, 1.50, -.14), (.15, 1.80, .10), .015, 200); hair.paint(V(.30, .31, .33), .9).mottle(30, .4, 3).edges(.6, .8); hair.shade(1 + .25 * np.sin(np.arctan2(hair.v[:, 0], -hair.v[:, 2]) * 22)); P.append(hair.skin('head'))
    # the cap: eight pieces and a button, worn soft, pulled to one side
    cc = V(.012, 0, .004); wav = lambda t, r: smooth(.10, .20, r) * (-.020 * np.cos(t) + .016 * np.sin(t)); cap = disc_hat([(.122, 1.690), (.127, 1.716), (.172, 1.722), (.208, 1.740), (.214, 1.760), (.186, 1.792), (.128, 1.815), (.055, 1.826), (.0, 1.828)], 32, tuple(cc), wav, .012, 70); r = np.hypot(cap.v[:, 0] - cc[0], cap.v[:, 2] - cc[2]); th = np.arctan2(cap.v[:, 0] - cc[0], cap.v[:, 2] - cc[2]); kit.cloth(cap, TWEED * .66, 7, inner=.4); up_ = cap.v[:, 1] > 1.745; cap.shade(np.where(up_ & (np.abs(((th / pi * 4) % 1) - .5) > .42), .50, 1.)); cap.shade(np.where((np.floor(th * 8 / pi * 2) % 2 == 0) & up_, 1.10, .95)); cap.mix(SOOT * 1.5, smooth(1.722, 1.712, cap.v[:, 1]) * .85); P.append(cap.skin('head'))
    P.append(rg.ellipsoid(cc + V(0, 1.830, 0), (.022, .014, .022), 7, 4).paint(TWEED * .5, .8).skin('head'))
    a = np.radians(np.linspace(-62, 62, 11)); pk = rg.sheet(np.array([[(cc[0] + sin(t) * lerp(.122, .150, k), 1.706 - .012 * k - .040 * k * k - .012 * abs(sin(t)) * k, cc[2] + cos(t) * .120 + k * (.108 * max(0., 1 - (t / 1.10) ** 2) ** .6)) for t in a] for k in (0, .5, 1)]), .012, deg=70); 
    if pk.vnormals()[:33, 1].mean() < 0: pk = pk.flipped()
    kit.cloth(pk, TWEED * .5, 8); pk.shade(1 - .35 * (pk.uv[:, 1] > .9)); P.append(pk.skin('head'))
    # legs, rolled at the shin, and bare feet
    L = kit.leg(b, SOOT * 1.9, 1.10, kit.SKIN * .95, .40, cuff=SOOT * 2.4, mud=.35); f = L[1]; ax = V(.12 + b.hx, 0, 0); k = smooth(.12, .20, f.v[:, 1]); sl = 1 - .24 * k; f.v[:, 0] = ax[0] + (f.v[:, 0] - ax[0]) * sl; f.v[:, 2] = f.v[:, 2] * sl; toe = smooth(.115, .160, f.v[:, 2]); f.shade(1 - .45 * toe * (np.sin((f.v[:, 0] - ax[0]) * 170) > .55)); f.mix(V(.075, .055, .042), smooth(.10, .0, f.v[:, 1]) * .65); P += kit.both(L)
    A = kit.arm(b, SOOT * 2.0, 1.26, cuff=PLUM * 1.1, fore=PEWTER * .85, hand=kit.SKIN * 1.12, puff=.012, end=.135); P += kit.both(A)
    P += kit.belt(LEATHER * 1.7, .212, .176, .985, .036, M.STEEL * .7, 1.2)
    # the bowl. It is washed before anybody else touches it, and burned after
    o = V(*bowl); B = rg.lathe([(0, .0), (.070, .0), (.076, .012), (HR * .72, .040), (HR * .93, HY * .72), (HR, HY), (HR * .985, HY + .010), (HR * .90, HY + .002), (HR * .82, HY * .70), (HR * .60, .046), (0, .034)], 24, o, deg=48); y = B.v[:, 1] - o[1]; r = np.hypot(B.v[:, 0] - o[0], B.v[:, 2] - o[2]); ins = B.uv[:, 1] > .68; B.paint(MAPLE, .55).mottle(14, .35, 4).edges(.6, .4); B.shade(1 + .20 * np.sin(np.arctan2(B.v[:, 0] - o[0], B.v[:, 2] - o[2]) * 3 + y * 60)); B.mix(MAPLE * 1.55, smooth(HR * .92, HR * .97, r) * smooth(HY * .9, HY, y)); B.shade(np.where(ins, .55, 1)); B.mix(IRON * .8, np.exp(-((y - HY * .62) / .008) ** 2) * (~ins) * .8); P.append(B.skin('bowl'))
    sin_ = rg.lathe([(HR * .885, HY * .800), (HR * .70, HY * .815), (HR * .35, HY * .80), (0, HY * .81)], 20, o, deg=80, disp=lambda t, u: .003 * np.sin(t * 5)); sin_.paint(V(.020, .010, .017), .16).mix(PLUM * .5, smooth(HR * .75, HR * .88, np.hypot(sin_.v[:, 0] - o[0], sin_.v[:, 2] - o[2])) * .8); sin_.ao_floor = .4
    if sin_.vnormals()[:, 1].mean() < 0: sin_ = sin_.flipped()
    P.append(sin_.skin('bowl')); P.append(loaf(o + V(.055, HY * .55, -.045), (.080, .085), 3, 1.05).skin('bowl'))
    # a linen bag for what is not to be eaten at once, and the end of a loaf looking out of it
    bg = V(.355, .86, -.255); q = rg.sculpt(lambda p: rg.smin(rg.sd_ball(p, bg + V(0, -.045, 0), (.075, .100, .125)), rg.sd_ball(p, bg + V(0, .055, 0), (.060, .060, .105)), .05), bg - .20, bg + .20, .017, 260); q.paint(V(.30, .27, .21), .95).mottle(16, .4, 6).edges(.7, .8); P.append(q.skin('bag')); l2 = rg.tube([bg + V(.0, .05, -.02), bg + V(.01, .14, -.035), bg + V(.02, .20, -.055), bg + V(.025, .225, -.065)], [.050, .054, .046, .018], 9, deg=80).paint(CRUST * 1.1, .8).mottle(18, .5, 3).edges(.6, .4); P.append(l2.skin('bag'))
    st = kit.strap([(.335, 1.00, -.235), (.255, 1.18, -.262), (.115, 1.40, -.245), (-.06, 1.53, -.150), (-.150, 1.553, -.02), (-.135, 1.50, .125)], .020, .012, (.2, 1, -.6), LEATHER * 2.3); P.append(st.skin_chain(['hips', 'spine', 'chest'], np.interp(st.v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2])))
    P += kit.lantern(b, 1.06, links=3)
    # the blackthorn, cut in a hedge nobody owned: knuckles all the way up, and the root of it for a head
    BT = V(.060, .034, .030); ys = np.linspace(-.34, .86, 15); wob = lambda y: V(.016 * sin(y * 6.0 + .5), y, .014 * sin(y * 4.3)); rr = np.interp(ys, [-.34, .2, .86], [.0155, .0215, .0255]) * (1 + .20 * (np.arange(15) % 3 == 1)); s = rg.tube([wob(y) for y in ys], rr, 8, deg=70).paint(BT, .38).mottle(20, .5, 6).edges(1.1, .4); P.append(b.weapon(s))
    for i, y in enumerate((-.12, .16, .33, .50, .66, .78)): t = i * 2.4; c = wob(y); P.append(b.weapon(rg.tube([c, c + V(sin(t) * .034, .012, cos(t) * .034), c + V(sin(t) * .044, .018, cos(t) * .044)], [.016, .013, .006], 5).paint(BT * 1.8, .45).edges(.9, .4)))
    kn = rg.sculpt(lambda p: rg.smin(rg.smin(rg.sd_ball(p, V(.010, .925, .0), (.054, .062, .052)), rg.sd_ball(p, V(.050, .960, .010), (.032, .030, .030)), .03), rg.smin(rg.sd_ball(p, V(-.034, .900, .030), .030), rg.sd_ball(p, V(-.010, .975, -.028), .026), .02), .025), (-.10, .80, -.10), (.12, 1.04, .10), .012, 260); kn.paint(BT * 1.5, .34).mottle(22, .5, 8).edges(1.3, .5); P.append(b.weapon(kn)); P += [kit.ferrule(b, -.36, -.29, .021, IRON * 1.2), kit.wrap(b, -.07, .09, .0245, PLUM * .9, 9)]
    chains = [kit.hems(b, .485, .19, rad=.13, keep=.17, freq=1.55, damp=.42, drag=1.0), kit.lamp(b, (-1, 0, -.35), .36, .17), rg.Chains(b.rig, [dict(bones=['bag'], tip=(.355, .74, -.255), freq=1.0, damp=.6, drag=.1, rad=.12, hang=.8, limit=60, out=V(.8, 0, -.7), keep=.33)], legs=1., floor=.05)]
    b.extra = carried; b.palmL = fd; return b, P, chains, 1.02

def carried(bp, P, R, X):
    """The bowl stands on the left fist and stays level, whatever the arm does; channel `bw` tips it (pitch, yaw, roll)."""
    g = bp.rig.index; h, w = g['handL'], g['bowl']; f = R[g['chest']][:, 2] * V(1, 0, 1); yaw = np.degrees(math.atan2(f[0], f[2])); Q = rg.ry(yaw) @ rg.euler(P.get('bw', V(0, 0, 0))); at = X[h] + R[h] @ norm(kit.HAND - kit.FORE) * .07 + Q @ V(-.045, .055, .075); at[1] = max(at[1], .006); R[w] = Q; X[w] = at

HEROES = dict(ringer=ringer, sexton=sexton, teller=teller, bidder=bidder, eater=eater)

def grown(model, B, k):
    """The whole body k times as large, clips and all."""
    if k == 1: return
    model.v = model.v * k; model.rig.rest = model.rig.rest * k
    for _, _, fr in B:
        for i in range(len(fr)): fr[i] = (fr[i][0], fr[i][1] * k)

if __name__ == '__main__':
    from heroes_anim import main
    main(HEROES)
