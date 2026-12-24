"""The Wickhound: one of the abbey's dogs. Nobody poured a candle for it, so it lay down where it dripped.   python3 tools/art/hi/wickhound.py [sculpt [piece,piece]|grey|bake|paint|film|all]

A sighthound starved to its ribs, black, with the wax of years along its back: a crest of stubs whose wicks still smoulder, a blind mask, four
white feet it lay with in the pool. Dark dog, pale ridge: that is what is left of it at sixty pixels. Pieces are kept in /tmp/hi_wickhound."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, tone, fitted, WAX
NAME = 'wickhound'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; UP = V(0, 1, 0); two = lambda m: body.two(ID, m)
SIDE = dict(L=1, R=-1); M_ = lambda s: V(SIDE[s], 1, 1)

# ------------------------------------------------------------------------------------------------ the dog
def rib(p):
    """Where a rib stands out, 0..1, and where there are any."""
    ph = (p[:, 2] + .34 * (p[:, 1] - .72) + .10 * np.abs(p[:, 0])) / .049; r = .5 + .5 * np.cos(ph * 2 * np.pi); return r ** .8, smooth(-.10, -.03, p[:, 2]) * smooth(.37, .30, p[:, 2]) * smooth(.53, .60, p[:, 1]) * smooth(.875, .83, p[:, 1]) * smooth(.02, .055, np.abs(p[:, 0]))
def flesh(p):
    s = mirrored(p); q = wax.turn(p, (0, .690, .215), pitch=8); d = ball(q, (0, 0, 0), (.110, .182, .240)); d = smin(d, limb(p, (0, .812, .10), (0, .812, -.30), .052, .052), .05); d = smin(d, ball(p, (0, .785, -.14), (.054, .058, .16)), .04); d = smin(d, ball(p, (0, .765, -.42), (.074, .090, .125)), .05)
    d = smin(d, path(s, [(.040, .845, -.36), (.074, .835, -.43), (.060, .790, -.52)], [.024, .030, .024], .02), .022)          # hip bones
    d = smin(d, path(s, [(.050, .895, .26), (.082, .800, .315), (.098, .700, .345)], [.022, .036, .044], .02), .022)          # shoulder blades that work above the back
    d = smin(d, path(p, [(0, .765, .36), (0, .800, .50), (0, .845, .64)], [.108, .074, .058], .04), .05); d = smin(d, limb(s, (.040, .72, .42), (.038, .84, .62), .020, .016), .016); d = smin(d, limb(p, (0, .70, .44), (0, .800, .63), .022, .020), .018)          # sinews of the neck, windpipe
    r, on = rib(p); d = d - on * (.0170 * r - .0100); d = smax(d, -ball(s, (.128, .690, -.175), (.060, .100, .105)), .045); vert = np.exp(-((p[:, 0]) / .022) ** 2) * smooth(.84, .87, p[:, 1]) * (.5 + .5 * np.cos(p[:, 2] / .052 * 2 * np.pi)); return d - .008 * vert - .004 * (fbm(p, 14, 3, 2) - .5)
def make_body():
    v, f = biggest(*sculpt(flesh, (-.24, .42, -.62), (.24, .98, .72), .0042)); r, on = rib(v.astype(np.float32)); return Piece(v, f, 'body', None, np.stack([r * on, on, 0 * on, 0 * on], 1), 2300, 1.0)
BACK = np.array([(-.56, .815), (-.42, .865), (-.30, .872), (-.14, .858), (.04, .862), (.20, .876), (.32, .880), (.46, .870), (.60, .905)])
def ridge_y(z): return np.interp(z, BACK[:, 0], BACK[:, 1])
CREST = [(.50, .085, .027, 1), (.365, .185, .033, 1), (.215, .115, .036, 1), (.075, .215, .032, 0), (-.075, .105, .037, 0), (-.215, .175, .031, 2), (-.350, .080, .036, 2), (-.460, .130, .028, 2)]          # z, height, radius, part
def crest_line(i): z, h, r, _ = CREST[i]; x = .020 * (-1) ** i; y = float(ridge_y(z)); b = V(x * .5, y - .03, z); ax = norm(V(x * 2.2, 1, -.16 - .10 * math.sin(i * 2.1))); return b, b + ax * (h + .03), ax, r
def stub(b, t, ax, r, k):
    def f(p): h = (p - t) @ ax; o = p - t - h[:, None] * ax; an = np.arctan2(o[:, 0], o[:, 2]); d = limb(p + (noise(p, 30, k)[:, None] - .5) * .006, b, t + ax * .02, r * 1.28, r * .92) - .004 * smooth(.62, .85, noise(np.stack([np.sin(an) * 1.6, 0 * an + k, np.cos(an) * 1.6], 1), 2.4, k)) * smooth(-.12, -.01, h); d = smax(d, h - .008 * np.sin(an + k), .007); return smax(d, -ball(p, t + ax * .008, (r * .68, r * .55, r * .68)), .005)
    return f
def crumbs(p, which):
    d = np.full(len(p), 9., np.float32)
    for i in which: b, t, ax, r = crest_line(i); np.minimum(d, stub(b, t, ax, r, i)(p), out=d)
    return d
def make_ridge():
    base = [i for i, c in enumerate(CREST) if c[3] == 0]; rs = np.random.default_rng(5); n = 15; z = np.linspace(.60, -.50, n) + rs.uniform(-.014, .014, n); sd = np.where(np.arange(n) % 2, 1, -1); st = np.stack([sd * .035, ridge_y(z) + .015, z], 1).astype(np.float32)
    for _ in range(30): st -= wax.grad(flesh, st) * np.clip(flesh(st), -.03, .03)[:, None] * .8
    P, R, t = wax.run_down(flesh, st, length=.21, r0=.0165, r1=.0085, seed=17, step=.004, hang=.13, lift=.10); B = wax.Beads(P, R * lerp(1.25, .75, sat(t / 1.6)), .007)
    def pour(p): w = np.abs(p[:, 0]) / np.maximum(np.float32(.022) + .020 * noise(p * V(0, 0, 1), 11, 4) + .012 * np.sin(p[:, 2] * 34), .012); return smax(np.abs(flesh(p) - .008) - .019 * np.sqrt(np.maximum(1 - np.minimum(w, 1) ** 2, 0)) - .004, np.maximum(.80 - p[:, 1], np.maximum(p[:, 2] - .63, -.56 - p[:, 2])), .01)
    f_ = lambda p: smin(smin(pour(p), B(p), .012), crumbs(p, base), .016); v, f = biggest(*sculpt(f_, (-.26, .40, -.62), (.26, 1.14, .70), .0044), 1, 1500); q = v.astype(np.float32); tip = np.zeros(len(q))
    for i in base: b, tt, ax, r = crest_line(i); tip = np.maximum(tip, smooth(r * 1.2, r * .35, np.linalg.norm(q - tt - ax * .004, axis=1)))
    return Piece(v, f, 'ridge', None, np.stack([tip, 0 * tip, 0 * tip, 0 * tip], 1), 2500, 1.05)
def wick_(t, ax, l):
    v, f = sculpt(lambda p: path(p, [t - ax * .02, t + ax * l * .6, t + ax * l + V(.006, 0, -.008)], [.0085, .0080, .0065], .004), t - .04, t + .08, .0032); g = smooth(.05, .8, (v - t) @ ax / l); return v, f, np.stack([1 - g, g, 0 * g, 0 * g], 1)
def make_crest(part, tag):
    V_, F_, M, n = [], [], [], 0
    for i, c in enumerate(CREST):
        if c[3] != part: continue
        b, t, ax, r = crest_line(i); fd = stub(b, t, ax, r, i); v, f = sculpt(lambda p: smin(fd(p), ball(p, b + ax * .03, (r * 1.7, .020, r * 1.9)), .02), np.minimum(b, t) - .08, np.maximum(b, t) + .08, .004); q = v.astype(np.float32); V_.append(v); F_.append(f + n); n += len(v); tip = smooth(r * 1.2, r * .35, np.linalg.norm(q - t - ax * .004, axis=1)); M.append(np.stack([tip, 0 * tip, 0 * tip, 0 * tip], 1))
        v, f, m = wick_(t, ax, .040); V_.append(v); F_.append(f + n); n += len(v); M.append(m)
    return Piece(np.concatenate(V_), np.concatenate(F_), tag, None, np.concatenate(M), 490, 1.0)
def make_wicks():
    V_, F_, M, n = [], [], [], 0
    for i in [*[k for k, c in enumerate(CREST) if c[3] == 0], 'h']:
        if i == 'h': t, ax, l = J['flame'] - V(0, .060, 0), UP, .050
        else: _, t, ax, _ = crest_line(i); l = .040
        v, f, m = wick_(t, ax, l); V_.append(v); F_.append(f + n); n += len(v); M.append(m)
    return Piece(np.concatenate(V_), np.concatenate(F_), 'wicks', None, np.concatenate(M), 90, .9)

# ------------------------------------------------------------------------------------------------ the head
def skull_(p):
    s = mirrored(p); d = ball(p, (0, .868, .725), (.064, .060, .088)); d = smin(d, limb(p, (0, .850, .78), (0, .824, .975), .047, .030), .030); d = smin(d, ball(s, (.050, .845, .765), (.022, .024, .040)), .016); d = smin(d, limb(s, (.018, .905, .80), (.046, .897, .770), .012, .012), .012); d = smin(d, ball(p, (0, .835, .992), (.025, .022, .022)), .010)
    d = smax(d, -ball(s, (.050, .872, .818), (.020, .016, .026)), .008); d = smax(d, -limb(s, (.034, .818, .86), (.024, .806, .985), .011, .009), .008)          # no eyes; the lip drawn up
    d = smax(d, -ball(s, (.010, .838, 1.014), (.0065, .006, .008)), .003); return d - .0035 * np.sin(p[:, 2] * 175 + 14 * np.abs(p[:, 0])) * smooth(.80, .86, p[:, 2]) * smooth(.97, .93, p[:, 2]) * smooth(.83, .86, p[:, 1])
def teeth(p, up):
    s = mirrored(p); d = np.full(len(p), 9., np.float32); k = -1 if up else 1; y0 = .812 if up else .800
    for z, x, l, r in ((.965, .021, .040, .0072), (.935, .027, .017, .0060), (.912, .029, .020, .0065), (.888, .031, .022, .0070), (.862, .033, .018, .0070), (.984, .010, .014, .0050)): z = z if up else z - .016; y = y0 if up else np.interp(z, [.78, .965], [.806, .784]) + .010; d = np.minimum(d, limb(s, (x, y, z), (x + .002, y + k * l, z + .004), r, .0018))
    return d
def make_head():
    L = []; rs = np.random.default_rng(3)
    for s in (-1, 1): L += [[(s * .030, .925, .735, .013), (s * .062, .885, .765, .014), (s * .069, .835, .772, .012), (s * .066, .775, .775, .0075), (s * .066, .765, .775, .010)], [(s * .030, .915, .790, .010), (s * .050, .880, .832, .0075), (s * .046, .845, .846, .0065), (s * .047, .800, .848, .0045), (s * .047, .792, .848, .0065)], [(s * .055, .900, .690, .014), (s * .070, .850, .685, .014), (s * .064, .770, .680, .008), (s * .064, .758, .680, .011)], [(s * .012, .890, .85, .009), (s * .026, .862, .89, .008), (s * .038, .825, .898, .005), (s * .038, .815, .898, .007)]]
    B = wax.Beads(*strands(L, .003), .005)
    def cap(p): low = .888 + .018 * np.sin(p[:, 2] * 60 + 3 * p[:, 0]) - .035 * smooth(.76, .68, p[:, 2]); return smax(skull_(p) - .016 - .005 * noise(p, 22, 3), np.maximum(low - p[:, 1], p[:, 2] - .885 - .03 * np.sin(p[:, 0] * 55)), .012)
    top = lambda p: smin(smin(cap(p), B(p), .010), limb(p, (0, .90, .70), (0, .950, .70), .034, .026), .018); f_ = lambda p: np.minimum(smin(skull_(p), top(p), .004), teeth(p, True)); v, f = biggest(*sculpt(f_, (-.13, .72, .60), (.13, 1.0, 1.05), .0031), 1, 200); q = v.astype(np.float32); s = mirrored(q)
    return Piece(v, f, 'head', None, np.stack([smooth(.004, .0, top(q)), smooth(.003, 0, teeth(q, True)), smooth(.004, -.004, ball(s, (.050, .872, .818), (.020, .016, .026))) * smooth(-.001, .004, B(q)), smooth(.024, .010, np.linalg.norm(q - J['flame'] + V(0, .052, 0), axis=1))], 1), 1650, 1.5)
def make_jaw():
    def f_(p):
        s = mirrored(p); d = smin(limb(s, (.040, .812, .765), (.017, .778, .955), .0145, .0105), limb(p, (0, .780, .935), (0, .779, .966), .018, .015), .012); d = smin(d, limb(p, (0, .795, .78), (0, .775, .93), .020, .012), .012); tongue = path(p, [(0, .803, .80), (0, .797, .90), (.010, .782, .968), (.014, .735, .985)], [.012, .013, .012, .008], .01); return np.minimum(np.minimum(d, tongue), teeth(p, False))
    B = wax.Beads(*strands([[(s * .020, .775, .87, .009), (s * .022, .735, .87, .007), (s * .022, .68 + .03 * (s > 0), .872, .005), (s * .022, .67 + .03 * (s > 0), .872, .0075)] for s in (-1, 1)] + [[(0, .772, .93, .009), (0, .70, .932, .005), (0, .69, .932, .008)]], .003), .004); v, f = biggest(*sculpt(lambda p: smin(f_(p), B(p), .004), (-.08, .64, .72), (.08, .86, 1.02), .0030), 1, 200); q = v.astype(np.float32); tongue = path(q, [(0, .803, .80), (0, .797, .90), (.010, .782, .968), (.014, .735, .985)], [.012, .013, .012, .008], .01); return Piece(v, f, 'jaw', ['jaw'], np.stack([smooth(.003, 0, B(q)), smooth(.003, 0, teeth(q, False)), smooth(.003, 0, tongue), 0 * tongue], 1), 620, 1.3)
def make_ear(s):
    pts = [V(.052, .915, .690) * M_(s), V(.100, .925, .668) * M_(s), V(.138, .870, .650) * M_(s), V(.146, .760, .640) * M_(s)]; n = norm(V(SIDE[s] * .55, .55, .30))
    def f_(p): d = path(p, pts, [.026, .036, .027, .006], .02); k = np.abs((p - pts[1]) @ n + .9 * np.maximum(0, pts[1][1] - p[:, 1]) * .42 - .010 * np.sin(p[:, 1] * 50)) - .0085; return smin(smax(d, k, .008), limb(p, V(.022, .895, .700) * M_(s), pts[1], .026, .012), .012)
    v, f = biggest(*sculpt(f_, np.min(pts, 0) - .06, np.max(pts, 0) + .06, .0034)); return Piece(v, f, 'ear' + s, None, None, 190, 1.0)

# ------------------------------------------------------------------------------------------------ legs, tail
def paw(p, c, s):
    x0 = SIDE[s]; d = ball(p, c + V(0, .004, 0), (.036, .028, .046)); claws = np.full(len(p), 9., np.float32)
    for i, x in enumerate((-.026, -.009, .009, .026)): a = c + V(x * .9, .004, .022); b = c + V(x * 1.35, -.004, .064 - .010 * (i in (0, 3))); d = smin(d, limb(p, a, b, .0155, .0150), .008); d = smin(d, ball(p, (a + b) / 2 + V(0, .008, 0), .0150), .006); claws = np.minimum(claws, limb(p, b + V(0, .002, .008), b + V(x * .1, -.012, .036), .0062, .0020))
    return d, claws
def make_leg(which, s):
    m = M_(s)
    if which == 'arm':
        A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; F = V(.118, .030, .335) * m
        def leg(p): d = smin(path(p, [A + V(0, .02, .0), A * .45 + B * .55 + V(0, 0, -.012), B + V(0, .02, -.004)], [.052, .038, .026], .03), ball(p, B + V(0, -.002, -.018), .023), .012); d = smin(d, path(p, [B, B * .55 + C * .45 + V(0, 0, .004), C + V(0, .03, 0), C - V(0, .01, 0), F + V(0, .012, -.012)], [.030, .0235, .0180, .0255, .0215], .012), .014); d = smin(d, limb(p, B + V(0, 0, -.016), C + V(0, .02, -.016), .010, .008), .010); return d
    else:
        A, B, C = J['leg' + s], J['shin' + s], J['foot' + s]; F = V(.118, .030, -.520) * m
        def leg(p): d = smin(path(p, [A + V(0, .02, -.01), A * .5 + B * .5 + V(0, .02, -.022), B + V(0, .012, 0)], [.062, .050, .030], .03), ball(p, B + V(0, 0, .010), .028), .014); d = smin(d, path(p, [B, B * .5 + C * .5 + V(0, .012, -.006), C + V(0, .012, .010)], [.034, .0290, .0170], .012), .014); d = smin(d, limb(p, B * .35 + C * .65 + V(0, .032, -.018), C + V(0, .018, -.014), .008, .010), .010); d = smin(d, ball(p, C + V(0, .004, -.008), .0235), .008); d = smin(d, limb(p, C, F + V(0, .015, -.022), .0190, .0205), .010); return d
    sock = .20 if which == 'arm' else .24
    def white(p): return smooth(sock - .10, sock - .14, p[:, 1] - .060 * noise(p, 30, 5 + SIDE[s]) - .025 * np.sin(np.arctan2(p[:, 0] - C[0], p[:, 2] - C[2]) * 3 + SIDE[s]))
    f_ = lambda p: np.minimum(smax(smin(leg(p), paw(p, F, s)[0], .014) - .0075 * white(p), .002 - p[:, 1], .004), paw(p, F, s)[1]); lo, hi_ = np.minimum(np.minimum(A, B), np.minimum(C, F)) - .11, np.maximum(np.maximum(A, B), np.maximum(C, F)) + .11; lo[1] = -.012; v, f = biggest(*sculpt(f_, lo, hi_, .0036), 1, 60); q = v.astype(np.float32); return Piece(v, f, which + s, None, np.stack([white(q) * (paw(q, F, s)[1] > .002), smooth(.002, 0, paw(q, F, s)[1]), 0 * q[:, 0], 0 * q[:, 0]], 1), 620, .95)
TAIL = [V(0, .815, -.50), V(0, .800, -.60), J['tail2'], J['tail3'], V(0, .390, -1.055)]
def make_tail(): B = wax.Beads(*strands([[(0, .742, -.70, .012), (0, .690, -.708, .008), (0, .665, -.71, .0095)], [(0, .640, -.85, .010), (0, .585, -.856, .006), (0, .572, -.857, .0085)], [(0, .420, -1.045, .012), (0, .370, -1.058, .010), (0, .345, -1.062, .013)]], .003), .004); v, f = biggest(*sculpt(lambda p: smin(path(p, TAIL, [.036, .029, .0185, .0130, .0085], .02) - .0035 * np.cos(p[:, 2] * 150), B(p), .008), (-.07, .30, -1.12), (.07, .88, -.44), .0036)); return Piece(v, f, 'tail', None, np.stack([smooth(.003, 0, B(v.astype(np.float32)))] + [np.zeros(len(v))] * 3, 1), 420, .9)

# ------------------------------------------------------------------------------------------------ bones
w_back = chain(OLD, ['hips', 'spine', 'chest', 'neck', 'head'], lambda v: v[:, 2], [-.34, -.10, .20, .52, .70])
def w_leg(a, b, c, top):
    def w(v): d1, d2 = norm(J[b] - J[a]), norm(J[c] - J[b]); e = smooth(-.045, .045, (v - J[b]) @ norm(d1 + d2)); h = smooth(-.025, .025, (v - J[c]) @ norm(d2 - UP)); t = (1 - smooth(-.05, .05, (v - J[a]) @ d1)) * .6 * (1 - e); return two({top: t, a: (1 - e) * (1 - t), b: e * (1 - h), c: e * h})
    return w
def w_crest(v): L = [crest_line(i) for i in range(len(CREST))]; c = np.array([l[0] for l in L] + [J['flame']]); at = np.array([(l[0] + l[1]) / 2 for l in L] + [J['flame']]); return w_back(c[cKDTree(at).query(v)[1]])
def w_ear(s): return lambda v: (lambda e: two({'ear' + s: e, 'head': 1 - e}))(smooth(.036, .070, np.abs(v[:, 0])))
W = dict(earL=w_ear('L'), earR=w_ear('R'), body=w_back, ridge=w_back, crestF=w_crest, crestB=w_crest, wicks=w_crest, head=lambda v: two({'head': smooth(.62, .68, v[:, 2]), 'neck': 1 - smooth(.62, .68, v[:, 2])}), tail=chain(OLD, ['hips', 'tail1', 'tail2', 'tail3'], lambda v: v[:, 2], [-.52, -.64, -.86, -1.0]), **{f'arm{s}': w_leg('arm' + s, 'fore' + s, 'hand' + s, 'chest') for s in 'LR'}, **{f'leg{s}': w_leg('leg' + s, 'shin' + s, 'foot' + s, 'hips') for s in 'LR'})
MAKE = dict(body=make_body, ridge=make_ridge, crestF=lambda: make_crest(1, 'crestF'), crestB=lambda: make_crest(2, 'crestB'), wicks=make_wicks, head=make_head, jaw=make_jaw, earL=lambda: make_ear('L'), earR=lambda: make_ear('R'), armL=lambda: make_leg('arm', 'L'), armR=lambda: make_leg('arm', 'R'), legL=lambda: make_leg('leg', 'L'), legR=lambda: make_leg('leg', 'R'), tail=make_tail)
def put(p): w, p.weights = p.weights, None; pickle.dump(p, open(f'{T}/{p.tag}.pkl', 'wb')); p.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
CHARTS = dict(crestF=30, crestB=30, head=26, jaw=14)          # a closed shell that starts as one patch cannot be opened
def pieces():
    out = [get(k) for k in MAKE]
    for p in out: p.charts = CHARTS.get(p.tag)
    return out

# ------------------------------------------------------------------------------------------------ paint
HIDE = tone(0, (.0022, .0018, .0018), .35, (.0068, .0052, .0050), .65, (.020, .0150, .0130), .85, (.055, .042, .034), 1, (.15, .12, .095))
def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal = np.zeros(n, np.float32); glow = np.zeros(n, np.float32); thin = np.zeros(n, np.float32); h = np.zeros(n, np.float32); cv, wide, broad = curve(M, 3), curve(M, 9), curve(M, 26); up = N[:, 1]
    def waxen(p, i, pale=.0, dirt=0.0): run = fbm(p, (60, 9, 60), 12, 3); big = fbm(p, 7, 30, 3); x = .52 + pale + (run - .5) * .36 + (big - .5) * .45 + wide[i] * .30 + cv[i] * .18 + broad[i] * .2 - smooth(.8, .25, ao[i]) * .45 - dirt; c = WAX(x); soot = smooth(.60, .80, fbm(p, (18, 6, 18), 71, 3)); return lerp(c, c * .4, (soot * .5)[:, None]), lerp(.22, .42, run) + soot * .2, (run - .5) * .0022
    def fur(p, i, light=0.0): g = fbm(p, (90, 60, 22), 4, 3); x = .42 + light + (fbm(p, 9, 61, 3) - .5) * .6 + (g - .5) * .35 + wide[i] * .45 + cv[i] * .42 + broad[i] * .25 - smooth(.75, .25, ao[i]) * .35; return HIDE(x), .62 + .2 * (g - .5), (g - .5) * .0028
    def mix(i, w, a, b): c, r, hh = a; wc, wr, wh = b; col[i] = lerp(c, wc, w[:, None]); rough[i] = lerp(r, wr, w); h[i] = lerp(hh, wh, w); thin[i] = w * .42
    i = is_('body'); p = P[i]; m = M.mask[i]; c, r_, hh = fur(p, i); sore = smooth(.30, .85, m[:, 0]) * smooth(.40, .62, fbm(p, 12, 9, 3) + .12); c = lerp(c, tone(0, (.10, .040, .030), .5, (.20, .115, .075), 1, (.40, .31, .22))(.22 + m[:, 0] * .55 + (fbm(p, 30, 2) - .5) * .5), (sore * .80)[:, None]); gap = m[:, 1] * smooth(.35, .05, m[:, 0]); c = lerp(c, c * .30, (gap * .8)[:, None]); fl = smooth(.70, .78, fbm(p, (22, 8, 22), 71, 3)) * smooth(.55, .8, p[:, 1]); mix(i, fl * .7, (c, r_, hh), waxen(p, i, dirt=.05))
    for t in ('ridge', 'crestF', 'crestB'): i = is_(t); p = P[i]; m = M.mask[i]; wc, wr, wh = waxen(p, i, pale=.10 * smooth(.62, .88, p[:, 1])); wc = lerp(wc, V(.014, .009, .007), (m[:, 0] * .9)[:, None]); wc = lerp(wc, V(.40, .10, .03), m[:, 1:2]); mix(i, 0 * wr + 1, (wc, wr, wh), (wc, wr, wh)); glow[i] = np.maximum(.16 * m[:, 0], m[:, 1])
    i = is_('wicks'); m = M.mask[i]; col[i] = lerp(V(.010, .008, .007), V(.40, .10, .03), m[:, 1:2]); glow[i] = m[:, 1]
    i = is_('head'); p = P[i]; m = M.mask[i]; c, r_, hh = fur(p, i, -.02); wet = smooth(.84, .92, p[:, 2]); c = lerp(c, V(.0085, .0060, .0065) * (1 + 2 * sat(cv[i]))[:, None], (wet * .75)[:, None]); s = mirrored(p); gum = np.exp(-((p[:, 1] - .813) / .010) ** 2) * smooth(.83, .87, p[:, 2]); c = lerp(c, V(.105, .020, .022), (gum * .75)[:, None]); r_ = lerp(r_, .13, np.maximum(wet, gum)); c = lerp(c, V(.52, .43, .28), m[:, 1][:, None]); r_ = lerp(r_, .22, m[:, 1]); mix(i, m[:, 0] * (1 - m[:, 1]), (c, r_, hh * (1 - wet)), waxen(p, i, pale=.14)); col[i] = lerp(col[i], V(.004, .003, .003), (m[:, 2] * .95)[:, None]); glow[i] = m[:, 3] * .45
    i = is_('jaw'); p = P[i]; m = M.mask[i]; c, r_, hh = fur(p, i, -.05); c = lerp(c, V(.095, .020, .020), (smooth(.790, .802, p[:, 1]) * .7)[:, None]); c = lerp(c, V(.20, .045, .045), m[:, 2][:, None]); c = lerp(c, V(.50, .41, .27), m[:, 1][:, None]); mix(i, m[:, 0], (c, 0 * r_ + .15, hh * .3), waxen(p, i, pale=.10))
    for s in 'LR':
        i = is_('ear' + s); p = P[i]; fl = smooth(.52, .60, fbm(p, (22, 8, 22), 5, 3)); mix(i, fl, fur(p, i, .03), waxen(p, i, dirt=.05)); thin[i] = np.maximum(thin[i], .25)
        for t in ('arm', 'leg'): i = is_(t + s); p = P[i]; m = M.mask[i]; c, r_, hh = fur(p, i, .02); wc, wr, wh = waxen(p, i, pale=.10, dirt=.22 * smooth(.06, .0, p[:, 1])); mix(i, m[:, 0], (c, r_, hh), (wc, wr, wh)); col[i] = lerp(col[i], V(.018, .014, .012), m[:, 1][:, None])
    i = is_('tail'); p = P[i]; mix(i, M.mask[i][:, 0], fur(p, i, .02), waxen(p, i, pale=.08))
    crease = smooth(-.55, .0, wide) * smooth(-.8, -.05, cv); col *= lerp(.45, 1, np.maximum(crease, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .08, 1), metal=metal, glow=np.clip(glow, 0, 1), thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.72, 1, smooth(-.6, .1, broad)), 0, 1))
CLIPS = [('idle', 0, 60), ('idle', 0, 150), ('idle', 0, -30), ('walk', .2, 90), ('walk', .6, 90), ('circle', .3, 90), ('run', .1, 90), ('run', .3, 90), ('attack', .21, 60), ('attack', .40, 60), ('attack', .53, 60), ('hit', .07, 90), ('alert', .2, 90), ('sit', .5, 60), ('death', 1.0, 90)]
PART = dict(crestF=1, crestB=2)
def loose(tag, v): return 0 * v[:, 0]
if __name__ == '__main__':
    fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=1.25, size=int(os.environ.get('SIZE', 1024)), part=PART, loose=loose, some=('crestF', 'crestB'), grey=dict(body=(.09, .08, .08), ridge=(.6, .53, .4), crestF=(.6, .53, .4), crestB=(.6, .53, .4), head=(.3, .27, .22), jaw=(.2, .1, .1), armL=(.12, .1, .1), armR=(.12, .1, .1), legL=(.12, .1, .1), legR=(.12, .1, .1)))
