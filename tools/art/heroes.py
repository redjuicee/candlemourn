"""The four who go in beside the Mourner: the Ringer, the Sexton, the Teller, the Bidder. docs/CLASSES.md says who they are.
Usage: python3.13 tools/art/heroes.py [ringer sexton teller bidder] [--preview DIR] [--clips a,b] [--turn] [--no-export]"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mourner as M
from lib import rig as rg, hero_kit as kit
from lib.rig import V, smooth, fbm, norm, lerp

pi, sin, cos = math.pi, math.sin, math.cos
BRASS, IRON, STEEL, BONE, LEATHER, WOOD = M.BRASS, M.IRON, M.STEEL, M.BONE, M.LEATHER, M.WOOD
STD = dict(hemFL=30, hemSL=90, hemBL=150, hemBR=210, hemSR=270, hemFR=330)

def disc_hat(rings, cols, c, wave=lambda th, r: 0 * th, th_=.016, deg=70):
    """A hat's brim and crown in one sheet. rings: (radius, height) from the edge of the brim to the top."""
    th = np.arange(cols) / cols * 2 * pi; P = np.array([np.stack([np.sin(th) * r, h + wave(th, r), np.cos(th) * r], 1) for r, h in rings]) + V(*c); return rg.sheet(P, th_, closed=True, deg=deg)

# ------------------------------------------------------------------------------------------------ the Ringer

VERDI, VERDI2, TAN, FLEECE, WOOL = V(.036, .170, .138), V(.018, .078, .068), V(.155, .076, .034), V(.50, .43, .33), V(.052, .036, .027)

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

MOSS, MOSS2, EARTH, LINEN, ASHG = V(.078, .118, .034), V(.050, .068, .026), V(.088, .056, .034), V(.42, .39, .29), V(.30, .33, .26)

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
    P.append(kit.cape(b, MOSS2 * 1.25, .86, 1.04, .10, .014, rows=7, cols=30, seed=12, ragged=.05, fold=.7, z0=-.02)); P[-1].mix(ASHG * .6, smooth(.5, 1, 1 - P[-1].uv[:, 1]) * fbm(P[-1].v, 9, 4) * .6)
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

STRAW, HONEY, INKB, GAUZE = V(.50, .275, .058), V(.58, .29, .040), V(.030, .026, .027), V(.170, .150, .125)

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

BLACK, WHITE, PLUSH = V(.019, .021, .030), V(.66, .62, .53), V(.020, .022, .030)

def bidder():
    PN = dict(tailL=158, tailR=202, sideL=102, sideR=258)
    b = kit.Build(-.012, -.006, PN, r1=.180, r2=.245, y2=.56, lamp=('weapon', (.215, .985, 0), .10), extra=[('rib1', 'head', (0, 1.80, -.125)), ('rib2', 'rib1', (0, 1.50, -.215)), ('crape1', 'weapon', ('W', 0, 1.02, 0)), ('crape2', 'crape1', ('W', 0, .80, -.03))], tip=(0, 1.12, 0)); P = []
    t = kit.trunk([(.90, .170, .135, 0), (.985, .152, .124, 0), (1.06, .146, .122, .004), (1.16, .160, .132, .006), (1.27, .188, .146, .004), (1.37, .205, .146, -.002), (1.46, .180, .122, -.008), (1.53, .085, .08, -.01)], BLACK * 1.3, folds=.35, cols=24); x, y, z = t.v.T; f = smooth(.012, -.004, np.abs(x) - np.interp(y, [.9, 1.05, 1.3, 1.5], [.075, .050, .085, .055])) * (z > .02); t.mix(WHITE * .85, f); t.mix(BLACK, f * (np.abs(x) < .008) * .6); P.append(t)
    P.append(kit.under(b, BLACK, .150, .112, .70))
    rad = ([.2, .4, .6, .86, .96], [.375, .325, .265, .185, .170])
    for k, n in enumerate(PN): tl = 'tail' in n; P.append(kit.panel(b, n, k, rad, .27 if tl else .62, BLACK * 1.35, WHITE * .75, WHITE * .75, half=26 if tl else 34, rows=11 if tl else 6, cols=7, ragged=.0, wave=.016, flare=.03, dirt=.12, dark=(-.8, .6)))
    P.append(kit.cape(b, BLACK * 1.5, 1.0, 1.06, .52, .012, trim=WHITE * .95, rows=8, cols=34, seed=44, ragged=0., fold=.35, lining=WHITE * .4))
    # collar, bands, sash
    P.append(kit.roll(1.548, .100, .046, WHITE, sq=.92, sag=.02, seed=2, z=.005, n=18, sway=0.)); 
    for s in (1, -1): q = rg.sheet(np.array([[(s * (.008 + .05 * a + .022 * tt), 1.535 - .20 * tt, .128 + .045 * tt - .02 * a) for a in ((0, .5, 1) if s > 0 else (1, .5, 0))] for tt in np.linspace(0, 1, 4)]), .010, deg=60, flip=True); P.append(kit.cloth(q, WHITE, 3, inner=.5).skin('chest'))
    P.append(kit.strap([(.185, 1.455, .0), (.155, 1.50, .085), (.09, 1.40, .165), (0, 1.27, .175), (-.09, 1.13, .150), (-.155, 1.02, .07), (-.165, .985, -.03), (-.09, 1.06, -.135), (.02, 1.23, -.175), (.12, 1.40, -.160), (.175, 1.49, -.075), (.185, 1.455, .0)], .046, .014, (.35, 1, 0), WHITE * .95, .9)); P[-1].skin_chain(['hips', 'spine', 'chest'], np.interp(P[-1].v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2]))
    P.append(kit.face(kit.SKIN * 1.25, r=(.076, .116, .088), nose=.040)); hair = rg.sculpt(lambda p: rg.smax(rg.sd_ball(p, V(0, 1.665, .005), (.098, .110, .105)), p[..., 2] - .045, .02), (-.13, 1.52, -.13), (.13, 1.80, .08), .016, 120).paint(V(.34, .33, .31), .85).mottle(25, .35, 3).edges(.4, .8); P.append(hair.skin('head'))
    # the hat, with the crape falling behind
    hc = (0, 0, .004); hat = disc_hat([(.200, 1.742), (.192, 1.754), (.150, 1.744), (.123, 1.745), (.120, 1.80), (.119, 1.90), (.127, 2.00), (.140, 2.070), (.133, 2.084), (.0, 2.084)], 20, hc, lambda t, r: smooth(.12, .2, r) * .028 * np.abs(np.sin(t)) ** 2 - smooth(.12, .2, r) * .012 * np.cos(t) ** 2, .013, 45); hat.paint(PLUSH * 1.7, .34).mottle(7, .25, 4).edges(.9, .4); r = np.hypot(hat.v[:, 0], hat.v[:, 2] - .004); hat.mix(WHITE * .30, smooth(.185, .20, r) * .8); hat.mix(V(.09, .10, .13), smooth(2.066, 2.083, hat.v[:, 1]) * .6); P.append(hat.skin('head'))
    P.append(rg.lathe([(.121, 1.752), (.134, 1.757), (.133, 1.850), (.119, 1.856)], 18, hc, deg=50, disp=lambda t, u: .004 * np.sin(t * 4)).paint(WHITE, .9).mottle(20, .25, 5).edges(.4, .5).skin('head'))
    for s in (1, -1): P.append(rg.sculpt(lambda p: rg.sd_ball(p, V(s * .048, 1.80, -.142), (.050, .034, .022)), (s * .048 - .07, 1.74, -.19), (s * .048 + .07, 1.86, -.10), .013, 60).paint(WHITE * .95, .9).edges(.5, .8).skin('head'))
    for s, w, ln, col in ((1, .040, .80, WHITE * .9), (-1, .044, .62, BLACK * 1.6)):
        ts = np.linspace(0, 1, 10); q = rg.sheet(np.array([[(s * (.022 + .045 * a) + u * w * (1 + .35 * a), 1.80 - ln * a + (.03 * abs(u) if a == 1 else 0), np.interp(1.80 - ln * a, [1.0, 1.3, 1.5, 1.7, 1.8], [-.285, -.262, -.222, -.165, -.140]) - .010 * sin(a * 9 + s) - .008 * (1 - abs(u))) for u in (-1, 0, 1)] for a in ts]), .007, deg=75, flip=True); kit.cloth(q, col, 9 + s, inner=.7); P.append(q.skin_chain(['head', 'rib1', 'rib2'], np.interp(q.v[:, 1], [1.42, 1.56, 1.72, 1.80], [2, 1.1, .9, 0])))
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

HEROES = dict(ringer=ringer, sexton=sexton, teller=teller, bidder=bidder)

def grown(model, B, k):
    """The whole body k times as large, clips and all."""
    if k == 1: return
    model.v = model.v * k; model.rig.rest = model.rig.rest * k
    for _, _, fr in B:
        for i in range(len(fr)): fr[i] = (fr[i][0], fr[i][1] * k)

if __name__ == '__main__':
    from heroes_anim import main
    main(HEROES)
