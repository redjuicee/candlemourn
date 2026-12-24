"""The hearse horse: black, heavy, feathered at the hooves, under a black cloth edged with white braid; blinkers, three white plumes.

    python3 tools/art/hi/horse.py make [part ...] | clay [part ...] | bake | paint | file | look        (tailor.py; as mourner.py)
"""
from tailor import *
H = Hero('horse', 1.0); J = H.J; o2 = H.old
LEG = dict(fore=[(.150, 1.16, .54), (.155, .92, .575), (.150, .60, .60), (.147, .36, .585), (.145, .15, .565), (.147, .055, .605)], hind=[(.150, 1.18, -.58), (.172, .90, -.60), (.160, .62, -.74), (.155, .36, -.725), (.150, .15, -.70), (.152, .055, -.660)])
RADII = dict(fore=[.165, .105, .064, .043, .052, .062], hind=[.235, .135, .066, .046, .054, .064])
def sym(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def trunk_c(p):
    a = sym(p); d = limb(p, (0, 1.27, -.46), (0, 1.23, .36), .325, .315); d = smin(d, ball(a, (.12, 1.30, -.66), (.235, .290, .330)), .08); d = smin(d, ball(a, (.10, 1.18, .62), (.200, .270, .235)), .10); d = smin(d, limb(p, (0, 1.36, .54), (0, 1.60, .76), .235, .185), .10); return d
def neck_c(p): d = limb(p, (0, 1.44, .62), (0, 1.84, .90), .205, .135); d = smin(d, limb(p, (0, 1.70, .74), (0, 2.02, .93), .135, .100), .08); return d
def w_leg(q, kind, side):
    y = q[:, 1]; b = [kind + side + k for k in '123']; up = 'chest' if kind == 'fore' else 'hips'; A = np.stack([np.interp(y, [.98, 1.22], [0, 1]), np.interp(y, [.52, .70, .98, 1.22], [0, 1, 1, 0]), np.interp(y, [.10, .19, .52, .70], [0, 1, 1, 0]), np.interp(y, [.10, .19], [1, 0])], 1); ix = np.array([o2.index[n] for n in [up] + b]); o = np.argsort(-A, 1)[:, :2]; w = np.take_along_axis(A, o, 1); return ix[o], w / w.sum(1, keepdims=True)
H.weights['leg'] = w_leg
def w_body(q): return chain(o2, ['hips', 'spine', 'chest', 'neck'], lambda z: z[:, 2] + .25 * np.maximum(z[:, 1] - 1.45, 0) * (z[:, 2] > .5), [-.45, -.05, .38, .80])(q)
def w_neck(q): return chain(o2, ['chest', 'neck', 'neck2', 'head'], lambda z: (z[:, 1] - 1.4) * .8 + (z[:, 2] - .6) * .6, [-.02, .14, .42, .62])(q)
H.weights['trunk'] = w_body; H.weights['neck'] = w_neck; H.weights['tail'] = lambda q: chain(o2, ['hips', 'tail1', 'tail2'], lambda z: z[:, 1], [1.44, 1.24, .92])(q)
def small(v, f, tag, tris, density, w=None, bones=None, K=None): p = Piece(v, f, tag, bones, K, tris, density); p.weights = w; return p
@H.part
def body():
    v, f = biggest(*sculpt(lambda p: (trunk_c(p) + .010 * np.sin(p[:, 2] * 16 + p[:, 1] * 7) * smooth(.9, 1.2, p[:, 1]) * 0) * .9, (-.42, .82, -1.06), (.42, 1.86, 1.0), .008)); out = [small(v, f, 'hide', 620, .7, ('trunk',))]
    def neck(p): a = sym(p); d = neck_c(p); d = d + .010 * np.exp(-((a[:, 0] - .09) / .03) ** 2) * smooth(1.3, 1.6, p[:, 1]); return d * .9
    v, f = biggest(*sculpt(neck, (-.27, 1.18, .34), (.27, 2.16, 1.14), .006)); out.append(small(v, f, 'hide', 420, .9, ('neck',)))
    for kind in ('fore', 'hind'):
        pts, rs = LEG[kind], RADII[kind]
        def leg(p):
            d = tube(p, pts[:5], rs[:5], .04); d = smin(d, ball(p, np.array(pts[2]) + [0, 0, .012 if kind == 'fore' else -.020], (.060, .075, .066)), .03); hoof = V(*pts[5]); q = p - hoof; r = np.hypot(q[:, 0], q[:, 2] * .92); h = np.maximum(r - np.interp(p[:, 1], [0, .11], [.088, .062]), np.maximum(-p[:, 1], p[:, 1] - .115)); th = np.arctan2(q[:, 0], q[:, 2]); f_ = V(*pts[4]); q2 = p - f_; rr = np.hypot(q2[:, 0], q2[:, 2]); R = np.interp(p[:, 1], [.030, .07, .16, .27], [.110, .102, .074, .044]); fe = np.maximum((rr - R - .010 * np.sin(np.arctan2(q2[:, 0], q2[:, 2]) * 13 + p[:, 1] * 18)) * .7, np.maximum(.045 + .03 * np.sin(th * 9) ** 2 + .035 * (np.cos(th) > .5) - p[:, 1], p[:, 1] - .27)); d = np.minimum(d, h); return np.minimum(d, fe) * .8
        x = [q[0] for q in pts]; z = [q[2] for q in pts]; v, f = biggest(*sculpt(leg, (-.03, -.02, min(z) - .30), (.42, 1.42, max(z) + .30), .0062)); K = np.zeros((len(v), 4), np.float32); q = v - np.array(pts[5]); K[:, 0] = smooth(.12, .10, v[:, 1]) * (np.hypot(q[:, 0], q[:, 2]) < .096); q2 = v - np.array(pts[4]); K[:, 1] = smooth(.28, .22, v[:, 1]) * (1 - K[:, 0]); p = small(v, f, 'leg', 560, .9, ('leg', kind, 'L'), K=K); r = p.mirrored(); r.weights = ('leg', kind, 'R'); out += [p, r]
    return out
@H.part
def head():
    def f(p):
        a = sym(p); d = limb(p, (0, 2.045, .985), (0, 1.865, 1.285), .108, .064); d = smin(d, ball(a, (.052, 1.975, 1.015), (.052, .100, .100)), .04); d = smin(d, limb(p, (0, 1.885, 1.265), (0, 1.835, 1.325), .064, .052), .02); d = smin(d, limb(a, (.030, 2.075, 1.075), (.034, 1.92, 1.255), .034, .022), .03); d = smax(d, -ball(a, (.044, 1.862, 1.352), (.013, .018, .014)), .010); d = smax(d, -limb(a, (0, 1.815, 1.335), (.055, 1.845, 1.255), .0035, .0035), .004); d = smin(d, ball(a, (.082, 2.040, 1.080), (.020, .020, .022)), .008); ear = smax(limb(a, (.052, 2.130, .935), (.068, 2.270, .940), .036, .007), -limb(a, (.056, 2.150, .965), (.070, 2.270, .962), .024, .006), .006); return smin(d, ear, .012) * .85
    v, m = biggest(*sculpt(f, (-.17, 1.74, .80), (.17, 2.32, 1.42), .0048)); out = [small(v, m, 'hide', 760, 1.2, bones=['head'])]
    def tack(p):
        a = sym(p); ax = norm(V(0, -.18, .30)); q = p - V(0, 2.045, .985); t = q @ ax; r = np.hypot(p[:, 0], (q - t[:, None] * ax) @ norm(np.cross(ax, V(1, 0, 0)))); d = np.full(len(p), 9., np.float32)
        for t0, R, w in ((.255, .092, .014), (.055, .130, .014)): d = np.minimum(d, np.maximum(np.abs(np.hypot(p[:, 0], r * 0 + ((q - t[:, None] * ax) @ norm(np.cross(ax, V(1, 0, 0))))) - R) - .007, np.abs(t - t0) - w))
        d = np.minimum(d, tube(a, [(.100, 2.12, .93), (.122, 2.02, 1.01), (.108, 1.93, 1.13), (.088, 1.88, 1.24)], [.010] * 4, .004)); d = np.minimum(d, tube(a, [(.0, 2.205, .955), (.055, 2.18, .955), (.100, 2.12, .93)], [.013, .012, .010], .004)); d = np.minimum(d, box(a, (.132, 2.040, 1.085), (.0065, .058, .066), .006)); d = np.minimum(d, tube(a, [(.092, 1.878, 1.245), (.16, 1.70, 1.02), (.205, 1.56, .72), (.13, 1.60, .47)], [.009] * 4, .005)); return d * .8
    v, m = biggest(*sculpt(tack, (-.23, 1.50, .36), (.23, 2.25, 1.36), .0046), 1, 400); p = small(v, m, 'tack', 900, .7, ('neck',)); p.weights = ('tack',); out.append(p)
    def disc(p): a = sym(p); d = ball(a, (.142, 2.04, 1.085), (.008, .024, .024)); d = np.minimum(d, ball(a, (.130, 2.120, .955), (.016, .022, .022))); d = np.minimum(d, ball(a, (.100, 1.880, 1.245), (.012, .020, .020))); return np.minimum(d, smax(limb(p, (0, 2.200, .955), (0, 2.285, .965), .030, .022), 2.20 - p[:, 1], .004))
    v, m = sculpt(disc, (-.17, 1.84, .90), (.17, 2.33, 1.30), .0042); out.append(small(v, m, 'silver', 240, .8, bones=['head'])); return out
H.weights['tack'] = lambda q: chain(o2, ['chest', 'neck', 'neck2', 'head'], lambda z: np.where(z[:, 1] > 1.86, .62, (z[:, 1] - 1.4) * .8 + (z[:, 2] - .6) * .6), [-.02, .14, .42, .60])(q)
@H.part
def hair():
    out = []
    def plume(p):
        d = np.full(len(p), 9., np.float32)
        for x1, z1, h, s in ((0, .06, .50, 1.0), (.11, .0, .42, .85), (-.11, .0, .42, .85)):
            pts = [(x1 * .1, 2.27, .960), (x1 * .5, 2.27 + h * .5, .945 - .02), (x1 * .85, 2.27 + h * .88, .960 + z1 * .4), (x1 * 1.05, 2.27 + h * .92, 1.045 + z1), (x1 * 1.1, 2.27 + h * .74, 1.085 + z1)]; d = smin(d, tube(p, pts, [.018, .056 * s, .072 * s, .056 * s, .022], .02), .008)
        frond = np.sin(p[:, 1] * 120 + np.sin(p[:, 0] * 60 + p[:, 2] * 40) * 2.0) * .5 + np.sin(p[:, 1] * 41 + p[:, 0] * 70) * .5; return (d - .0065 * frond) * .6
    v, m = biggest(*sculpt(plume, (-.24, 2.22, .78), (.24, 2.86, 1.26), .0055)); out.append(small(v, m, 'plume', 900, 1.0, bones=['plume']))
    def mane(p):
        pts = [(0, 2.20, 1.02), (.01, 2.185, .905), (.03, 2.06, .80), (.045, 1.90, .70), (.05, 1.74, .585), (.03, 1.64, .47)]; d = np.full(len(p), 9., np.float32)
        for i in range(5): d = smin(d, limb(p * V(.75, 1, 1), pts[i], pts[i + 1], .050, .052), .02)
        for k in range(15): t = k / 14 * 4.999; i = int(t); q = lerp(np.array(pts[i]), np.array(pts[i + 1]), t - i); L = .22 + .05 * math.sin(k * 2.3); d = smin(d, tube(p, [q + [.02, .0, 0], q + [.115 + .02 * math.sin(k), -L * .45, .02], q + [.150, -L, .035 + .02 * math.sin(k * 1.7)]], [.034, .030, .008], .01), .014)
        return (d - .005 * np.sin(p[:, 2] * 120 + p[:, 1] * 70 + np.sin(p[:, 0] * 40) * 2)) * .7
    v, m = biggest(*sculpt(mane, (-.12, 1.30, .34), (.30, 2.30, 1.14), .0055)); out.append(small(v, m, 'hair', 760, .85, ('neck',)))
    def tail(p):
        d = np.full(len(p), 9., np.float32)
        for k in range(7): a = k * .9; c = V(.045 * math.sin(a), 0, .045 * math.cos(a)); d = smin(d, tube(p, [(0, 1.45, -.93), np.array([0, 1.36, -1.03]) + c * .7, np.array([.0, 1.02, -1.10]) + c * 1.4, np.array([.01, .72, -1.10]) + c * 1.2, np.array([.02, .46 + .03 * k % .1, -1.06]) + c * .7], [.034, .040, .046, .036, .010], .02), .010)
        return (d - .006 * np.sin(np.arctan2(p[:, 0], p[:, 2] + 1.08) * 11 + p[:, 1] * 16)) * .7
    v, m = biggest(*sculpt(tail, (-.18, .40, -1.26), (.18, 1.52, -.84), .0055)); out.append(small(v, m, 'hair', 520, .8, ('tail',))); return out
@H.part
def cloth_():
    m, n = 62, 56; s = np.linspace(-1, 1, m); z = np.linspace(-.93, .52, n); G = np.zeros((m, n, 3)); G[..., 0] = (s * .92)[:, None]; G[..., 1] = 1.600 - .015 * np.abs(z + .2)[None] - .05 * np.abs(s)[:, None] ** 2; G[..., 2] = z[None] * (1 + .03 * np.abs(s)[:, None]); pin = np.zeros((m, n)); pin[m // 2 - 1:m // 2 + 1] = .35; bod = M.coll(trunk_c, (-.42, .82, -1.06), (.42, 1.86, 1.0), .022); G = hang(G, pin, [bod], frames=60, bend=9, stiffness=8, mass=.5, gap=.010, friction=3)
    keep = lambda u, v, P: np.minimum(np.minimum(v, 1 - v), .5) - .006 - .030 * np.abs(np.sin(u * np.pi * 7)) ** .6 + .030; q = cloth('cloth', G, by=.014, step=.008, keep=keep, tris=1700, inner=260, weights=None, lining=.3, density=.95, soften=1, outward=lambda v: v * [1, 0, 0] + [0, 1.2, 0], ripple=lambda u, v, P: (fbm(P, (7, 4, 7), 60, 3) - .5) * .010); [setattr(p, 'weights', ('trunk',)) for p in q]; return list(q)
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; P = s.P
    b = s.on('hide', 'leg'); p = P[b]; c = mix(np.broadcast_to(V(.0055, .0055, .0075), p.shape).copy(), V(.0135, .0130, .0165), fbm(p, 6, 3, 3)); c *= lerp(.35, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; g = fbm(p, (60, 26, 60), 4, 3); s.col[b] = c * lerp(.8, 1.2, g)[:, None]; s.rough[b] = lerp(.36, .52, g); s.h[b] = (g - .5) * .003
    b = s.on('leg'); p = P[b]; hoof, fea = s.K[b, 0], s.K[b, 1]; st = fbm(p, (90, 14, 90), 8, 3); c = mix(np.broadcast_to(V(.030, .032, .038), p.shape).copy(), V(.17, .18, .20), st) * lerp(.3, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; c = mix(c, V(.030, .022, .016), smooth(.16, .02, p[:, 1]) * .7); s.col[b] = mix(s.col[b], c, fea * .85); s.col[b] = mix(s.col[b], V(.022, .019, .018), hoof); s.rough[b] = lerp(lerp(s.rough[b], .85, fea), .45, hoof); s.h[b] += fea * (st - .5) * .006
    s.wool(('cloth',), (.0026, .0028, .0048), (.0052, .0058, .0105), (.0092, .0105, .0180), (.028, .032, .046), trim=((.24, .26, .29), .012, .034, .5), dust=.35); s.flat(('cloth_in',), (.030, .008, .065), .8)
    b = s.on('cloth'); p = P[b]; e = s.K[b, 2] * .06; s.col[b] = mix(s.col[b], V(.13, .14, .16), smooth(.0035, .002, np.abs(e - .045)) * .8); m = M.mark((p[:, 2] + .20) / 1.7, (1.36 - p[:, 1]) / 1.7) * (np.abs(p[:, 0]) > .16); s.col[b] = mix(s.col[b], V(.17, .18, .205), m * lerp(.35, .9, smooth(.3, .55, fbm(p, 20, 81, 3)))); s.h[b] += m * .0025
    s.leather(('tack',), (.0070, .0065, .0070), (.0180, .0165, .0175), (.080, .070, .062), .38); s.steel(('silver',), (.070, .074, .084), (.200, .210, .230), (.56, .58, .62), .30, .05, .5); s.hair('hair', (.0040, .0040, .0050), (.024, .023, .027)); s.rough[s.on('hair')] = .45
    b = s.on('plume'); p = P[b]; c = mix(np.broadcast_to(V(.12, .13, .15), p.shape).copy(), V(.36, .385, .42), smooth(-.6, .5, s.mid[b])); s.col[b] = c * lerp(.75, 1.1, fbm(p, (40, 120, 40), 5, 3))[:, None]; s.rough[b] = .9; s.thin[b] = .12; s.h[b] = (fbm(p, (50, 160, 50), 5, 2) - .5) * .004; return s.done()
def loose(t, v): return .5 * smooth(1.25, .85, v[:, 1]) if t == 'cloth' else 0 * v[:, 1]
K_ = (.03, .032, .045); W_ = (.6, .62, .65)
if __name__ == '__main__': H.main(paint, {}, loose, dict(hide=(.05, .05, .055), leg=(.05, .05, .055), cloth=K_, tack=(.1, .06, .05), silver=W_, plume=W_, hair=(.03, .03, .035)), size=1024)
