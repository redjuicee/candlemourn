"""The Eelwife, who sold them off the bridge for forty years and knew what they ate.   python3 tools/art/hi/eelwife.py [sculpt extras bake paint poses]      then slim.py eelwife

Short, broad, sleeves rolled: a headscarf the candle has burnt through, a hide apron black from the job, a withy basket on her back that still moves. The net in her right hand, its line in her left.
What only some have (looks.ts): a net over the shoulder 1, a shawl 2, eels that hang out of the basket 3."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
from body import strands, two as two__
from riverfolk import *
NAME = 'eelwife'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; rs = np.random.default_rng(17); two_ = lambda m: two__(OLD.index, m)
HC, BIG = V(0, 1.515, .130), 1.16
SKIRT = [(.97, .0, .322, .284), (.88, .0, .345, .310), (.72, .0, .385, .362), (.50, .0, .432, .412), (.25, .0, .462, .455), (.10, .0, .480, .480), (.045, .0, .492, .496)]
AX, BC, EX = norm(V(0, .90, -.44)), V(.03, 1.00, -.34), V(1, 0, 0); EY = norm(np.cross(AX, EX))

# ------------------------------------------------------------------------------------------------ bodice, sleeves, skirt, apron
def trunk(p):
    d = ball(p, (0, 1.10, -.01), (.325, .26, .275)); d = smin(d, ball(sym(p), (.115, 1.155, .155), (.150, .125, .135)), .06); d = smin(d, limb(sym(p), (0, 1.29, .0), (.27, 1.275, .01), .115, .115), .08); return smin(d, limb(p, (0, 1.30, .02), (0, 1.42, .07), .11, .10), .05)
def bodice(p):
    y, a = p[:, 1], ang(p); d = trunk(p); d = d - .042 * (ridge(np.stack([p[:, 0], y * 1.9 + np.abs(p[:, 0]), p[:, 2]], 1), 6.0, 13, 3) - .62) - .008 * np.sin(a * 15 + 4 * noise(p, 4, 3)) * smooth(1.08, .95, y)
    for k in 'LR':
        s = 1 if k == 'L' else -1; A, B, C = J['arm' + k], J['fore' + k], J['hand' + k]; M = lerp(B, C, .36); sl = smin(limb(p, A + V(.01 * s, -.01, 0), B, .120, .100), limb(p, B, M, .098, .094), .04); sl = sl - .036 * (ridge(np.stack([p[:, 0], p[:, 1] * 1.4, p[:, 2]], 1), 9, 4 + s, 3) - .62); ax = norm(C - B); w = p - M; h = w @ ax; r = np.linalg.norm(w - h[:, None] * ax, axis=1); sl = smax(sl, h, .008)
        for o, R, t in ((-.030, .088, .026), (.004, .090, .024), (.030, .080, .018)): sl = smin(sl, np.hypot(r - R - .006 * (noise(p, 17, 5) - .5), h - o) - t, .005)
        d = smin(d, sl, .035)
    return smax(d, .90 - y, .01)
def skirt():
    G = drape_(SKIRT, 560, 200, 12, lambda th, u: .05 * (fbm(u, 3.4, 14, 3) - .45) + .06 * smooth(.6, .9, ridge(u, 3.4, 16, 2)), .72, 60); v, f = net_of(G); return Piece(*thick(v, f, .018, .0065), 'skirt', None, None, 1500, .8)
def w_skirt(v): t = smooth(-.15, .15, v[:, 2]); u = 1 - smooth(.76, .90, v[:, 1]); s = 1 - smooth(.90, 1.08, v[:, 1]); return two_({'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': (1 - u) * s, 'chest': (1 - u) * (1 - s)})
def apron():
    """Hide: it does not hang, it stands."""
    th = np.linspace(-1.12, 1.12, 300); prof = [(1.31, .06, .165, .200), (1.20, .05, .262, .275), (1.08, .02, .350, .335), (.93, .0, .362, .335), (.80, .0, .414, .392), (.50, .0, .490, .478), (.21, .0, .524, .520)]; G = drape_(prof, 300, 240, 5, lambda t, u: .09 * (np.abs(t) / 1.12) ** 3 + .04 * (fbm(u, 5, 3, 3) - .5), .34, 80, th); v, f = net_of(G, False); y = v[:, 1]; a = np.abs(np.arctan2(v[:, 0], v[:, 2] - .02)); w = np.where(y > .95, .66 + .5 * smooth(1.05, .95, y), 1.12); gone = a > w; f = f[~gone[f].any(1)]
    v, f = thick(v, f, .018, .0065); q = v.astype(np.float32); return Piece(v - vnormals(v, f) * (.010 * (ridge(q, 7, 3, 3) - .6))[:, None], f, 'apron', None, None, 900, 1.0)
def belt(p): a = ang(p); r = np.hypot(p[:, 0] / .378, p[:, 2] / .345); return np.maximum(np.abs(r - 1) * .36 - .014, np.abs(p[:, 1] - .925 - .012 * np.sin(3 * a)) - .024)
def strap():
    L = [[(.24, 1.02, -.17, .026), (.27, 1.26, -.10, .026), (.215, 1.405, .0, .026), (.12, 1.37, .185, .026), (-.07, 1.27, .315, .026), (-.23, 1.10, .315, .026), (-.365, 1.0, .06, .026), (-.27, .98, -.20, .026)]]; return wax.Beads(*strands(L), .004)
def shoes(p):
    d = 9.
    for k in 'LR': F = J['foot' + k]; f = smin(limb(p, J['shin' + k], F, .062, .055), limb(p, F + V(0, -.022, -.03), F + V(0, -.035, .13), .060, .050), .03); d = np.minimum(d, smin(f, box(p, F + V(0, -.072, .055), (.050, .014, .120), .01), .012))
    return smax(d, .002 - p[:, 1], .004)

# ------------------------------------------------------------------------------------------------ head, scarf
def solid_(p): return smin(ball(p, HC + V(0, .035, -.045), (.158, .158, .160)), smin(trunk(p), limb(p, (0, 1.36, .05), (0, 1.45, .08), .12, .12), .05), .05)
def _runs():
    a = np.radians([14, 46, 74, 108, 139, 166, 197, 226, 258, 290, 326]); S = np.stack([np.sin(a) * .085, np.full(len(a), 1.66), .085 + np.cos(a) * .085], 1).astype(np.float32)
    for _ in range(40): S -= wax.grad(solid_, S) * np.clip(solid_(S), -.03, .03)[:, None] * .8
    P, R, t = wax.run_down(solid_, S, length=.24, r0=.0125, r1=.0070, seed=57, step=.007, hang=.08, lift=.15); return wax.Beads(P, R * lerp(1.15, .85, sat(t)), .010)
RUNS = _runs()
def headF(p):
    s, k = skull(p, HC, BIG, 10, 4, mouth=.026, gaunt=.25); q = wax.turn(p, HC, pitch=10, roll=4); d = s - .009; d = smin(d, ball(sym(q), (.052, -.040, .078), (.030, .026, .026)), .025); d = smin(d, ball(q, (0, -.125, .055), (.080, .045, .065)), .035); d = smin(d, ball(q, (0, -.155, .030), (.105, .045, .080)), .03); d = smin(d, limb(p, (0, 1.32, .04), (0, 1.42, .08), .095, .09), .04)
    an = np.arctan2(p[:, 0], p[:, 2] - .085); edge = 1.632 - .050 * np.abs(np.sin(an * 3.5 + .4 + .5 * np.sin(an * 2))) ** .6 - .03 * noise(np.stack([np.sin(an), 0 * an, np.cos(an)], 1), 2.4, 5); pour_ = smax(solid_(p) - .010 - .004 * fbm(p, 20, 6, 2), edge - p[:, 1], .008)
    m = smin(smin(RUNS(p), pour_, .014), smin(limb(p, (0, 1.58, .085), (0, 1.67, .085), .105, .055), ball(p, (0, 1.645, .085), (.075, .030, .075)), .03), .02); return crater(smin(d, m, .012), p, (0, 1.695, .085), .048), m, k
def scarf(p):
    q = p - HC; d = ball(p, HC + V(0, .032, -.045), (.154, .154, .156)); d = smin(d, ball(p, HC + V(0, -.085, -.055), (.128, .11, .120)), .05); a = np.arctan2(q[:, 0], q[:, 2]); pull = np.sin((q[:, 1] * 2.2 + np.abs(q[:, 0]) * 1.2 + .8 * q[:, 2]) * 46 + 5 * noise(p, 7, 3)); d = d - .0065 * pull * smooth(.05, -.10, q[:, 2]) - .018 * (ridge(p, 9, 5, 3) - .6); d = smin(d, limb(sym(q), (.128, -.02, .025), (.012, -.150, .125), .034, .026), .03)
    face = ball(q, (0, -.015, .150), (.105, .128, .105)); d = smax(d, -face, .012); d = d - .007 * np.exp(-(np.abs(face) / .010) ** 2) * (np.abs(d) < .03); d = smax(d, -ball(p, HC + V(0, -.02, -.01), (.112, .13, .112)), .008); knot = smin(ball(q, (0, -.155, .140), (.036, .030, .028)), np.minimum(limb(q, (-.01, -.16, .15), (-.085, -.265, .165), .016, .030), limb(q, (.01, -.16, .15), (.072, -.285, .160), .016, .032)), .012); d = smin(d, knot + .005 * np.sin((q[:, 0] - q[:, 1]) * 190), .010); tail = smax(limb(q, (0, -.08, -.17), (.01, -.30, -.185), .10, .012), np.abs(q[:, 2] + .165 + .12 * q[:, 1] * 0 + .012 * np.sin(q[:, 0] * 50)) - .012, .006); d = smin(d, tail, .02)
    return smax(d, -np.maximum(np.hypot(p[:, 0], p[:, 2] - .085) - .062 - .02 * (noise(p, 26, 3) - .5), 1.60 - p[:, 1]), .006)
def arms(p):
    out = 9.; nail = 9.
    for k, c, dd in (('R', J['weapon'] + V(0, .035, -.012), V(0, 1, 0)), ('L', J['coil'] + V(0, .035, -.01), norm(V(1, .1, 0)))):
        B, C = J['fore' + k], J['hand' + k]; d = limb(p, lerp(B, C, .30), C, .070, .046); d = smin(d, ball(p, lerp(B, C, .5) + V(0, .02, 0), .062), .03); f, n = fist(p, c, dd, C, 1.40, .030); d = smin(d, f, .02); out, nail = np.minimum(out, d), np.minimum(nail, n)
    return out, nail

# ------------------------------------------------------------------------------------------------ basket, eels, net, line
def bloc(p): q = p - BC; return q @ AX, q @ EX, q @ EY
RB_ = lambda h: np.interp(h, [-.03, .0, .06, .16, .26, .32], [.18, .195, .245, .285, .305, .325])
def basket(p):
    h, x, y = bloc(p); r = np.hypot(x, y); a = np.arctan2(x, y); row = h / .021; par = np.floor(row) % 2; wv = np.cos(a * 17 + par * np.pi) * .0080 + np.abs(np.sin(row * np.pi)) ** .6 * .0060; R = RB_(h); d = np.maximum(np.abs(r - R + .010) - .012 - wv, np.maximum(-h - .015, h - .325)); d = np.minimum(d, np.maximum(r - RB_(np.maximum(h, 0)) + .01, np.abs(h) - .014))
    tw = .006 * np.sin(a * 40 + h * 60)
    for hh, t in ((.330, .024), (.125, .015), (.0, .017)): d = smin(d, np.hypot(r - RB_(hh) - .004, h - hh) - t - tw, .004)
    return np.where(np.abs(r - R) > .08, np.maximum(d, .02), d) * .8
def _eel(pts, r): return [(*q, rr) for q, rr in zip(pts, r)]
def eel_body(L, seed):
    P, R = strands([L], .006); t = np.linspace(0, 1, len(P)); R = np.array(R) * (1 + .03 * np.sin(t * 50)); h0 = P[0]; B = wax.Beads(P, R, .006); return B
TOP = BC + AX * .27
def eels_in():
    A = [_eel([TOP + EX * -.17 + EY * .10 - AX * .06, TOP + EX * -.10 + EY * .17 + AX * .040, TOP + EX * .06 + EY * .14 + AX * .062, TOP + EX * .17 + EY * .0 + AX * .035, TOP + EX * .14 + EY * -.12 - AX * .04], [.028, .038, .041, .035, .02]), _eel([TOP + EX * .13 + EY * .14 - AX * .05, TOP + EX * .02 + EY * .02 + AX * .066, TOP + EX * -.10 + EY * -.08 + AX * .055, TOP + EX * -.19 + EY * -.03 - AX * .04], [.028, .040, .038, .024]),
         _eel([TOP + EX * -.05 + EY * -.20 - AX * .05, TOP + EX * .06 + EY * -.17 + AX * .030, TOP + EX * .16 + EY * -.05 + AX * .02, TOP + EX * .05 + EY * .06 + AX * .02, TOP + EX * -.14 + EY * .05 + AX * .02, TOP + EX * -.20 + EY * -.08 - AX * .04], [.02, .032, .036, .036, .033, .02])]
    B = [eel_body(l, i) for i, l in enumerate(A)]; pan = lambda p: (lambda h, x, y: np.maximum(np.hypot(x, y) - .285, np.abs(h - .222 - .012 * np.sin(x * 30) * np.sin(y * 28)) - .014))(*bloc(p)); return lambda p: np.minimum(np.minimum.reduce([b(p) for b in B]), pan(p))
def eels_out():
    e1, e2 = J['eel1'], J['eel2']; L = [_eel([TOP + EX * -.02 + EY * .02 - AX * .03, TOP + EX * -.12 + EY * .15 + AX * .075, e1 + V(0, .055, .02), e1 + V(-.01, -.05, -.045), e1 + V(.0, -.17, -.05), e1 + V(.035, -.27, -.035), e1 + V(.0, -.37, -.02)], [.026, .038, .042, .040, .036, .031, .014]), _eel([TOP + EX * .02 + EY * -.10 - AX * .02, TOP + EX * .17 + EY * -.02 + AX * .085, e2 + V(.01, .04, .0), e2 + V(.055, -.05, -.01), e2 + V(.05, -.16, .0), e2 + V(.02, -.25, -.01)], [.026, .038, .040, .038, .030, .014])]
    B = [eel_body(l, i) for i, l in enumerate(L)]; f = lambda p: np.minimum(B[0](p), B[1](p)); v, m = sculpt(f, np.minimum(e1, e2) - V(.16, .46, .16), np.maximum(e1, e2) + V(.18, .22, .40), .0058); return Piece(v, m, 'eels', None, None, 560, .8)
def w_eels(v): L = v[:, 0] < .02; e = np.where(L, J['eel1'][1], J['eel2'][1]); lo = smooth(e + .06, e - .03, v[:, 1]) if False else 1 - sat((v[:, 1] - e + .03) / .09); return two_({'chest': 1 - lo, 'eel1': lo * L, 'eel2': lo * ~L})
def net():
    g = J['weapon']; n = 9; rings = [(-.03, .024), (.10, .060), (.24, .112), (.37, .158), (.50, .190), (.605, .208)]; pt = lambda i, k: g + V(np.sin(2 * np.pi * (i + .5 * (k % 2)) / n) * rings[k][1], -rings[k][0], np.cos(2 * np.pi * (i + .5 * (k % 2)) / n) * rings[k][1]); L = []; K = []
    for k in range(5):
        for i in range(n):
            K.append(pt(i, k))
            for j in ((i, (i - 1) % n) if k % 2 == 0 else (i, (i + 1) % n)): a, b = pt(i, k), pt(j, k + 1); m = (a + b) / 2 - V(0, .010, 0); L.append([(*a, .0095), (*m, .0090), (*b, .0095)])
    P, R = strands(L, .006); B = wax.Beads(P, R, .002, 4); kt = cKDTree(np.array(K)); leads = [pt(i, 5) for i in range(n)]
    def f(p):
        d = np.minimum(B(p), kt.query(p, workers=2)[0].astype(np.float32) - .0150)
        for c in leads: d = np.minimum(d, ball(p, c + V(0, -.012, 0), (.022, .036, .022)))
        y = g[1] - p[:, 1]; r = np.hypot(p[:, 0] - g[0], p[:, 2] - g[2]); a = np.arctan2(p[:, 0] - g[0], p[:, 2] - g[2]); R_ = np.interp(y, [-.12, -.05, .10, .26, .42, .55], [.048, .028, .044, .088, .118, .080]); return np.minimum(d, np.maximum(r - R_ - .012 * np.abs(np.sin(a * 4 + y * 9)) - .012 * noise(p, 14, 4), np.maximum(-.11 - y, y - .54 - .04 * np.sin(a * 3))))          # the rest of it, gathered inside
    v, m = biggest(*sculpt(f, g - V(.27, .70, .27), g + V(.27, .16, .27), .0048), 1); return Piece(v, m, 'net', ['weapon'], None, 1900, .8)
def line():
    o = J['coil']; L = []
    for r, d in ((.115, .0), (.13, .022), (.105, -.022), (.12, .010)): a = np.linspace(0, 2 * np.pi, 25); L.append(np.stack([o[0] + d + .012 * np.sin(2 * a), o[1] - .105 + np.cos(a) * r * 1.05, o[2] + np.sin(a) * r * .8, np.full(25, .0125)], 1))
    v, f = sculpt(wax.Beads(*strands(L), .002), o - V(.10, .30, .16), o + V(.10, .10, .16), .0048); return Piece(v, f, 'line', ['coil'], None, 560, .6)
def shoulder_net():
    C = np.array([V(-.17, .74, .425), V(-.19, .93, .400), V(-.21, 1.14, .365), V(-.235, 1.335, .23), V(-.25, 1.425, .02), V(-.26, 1.34, -.135), V(-.27, 1.12, -.22), V(-.29, .90, -.30)]); L = []; t = np.linspace(0, 7, 26); mid = np.stack([np.interp(t, np.arange(8), C[:, k]) for k in range(3)], 1); mid = ndi.gaussian_filter1d(mid, 1.2, axis=0, mode='nearest')
    for s in np.linspace(-1, 1, 6): w = .105 * s; L.append([(*(m + V(w + .018 * np.sin(i * 1.9 + s * 5), -.02 * abs(s), .012 * np.sin(i * 2.7 + s * 9))), .017 + .006 * np.sin(i * 1.3 + s * 4)) for i, m in enumerate(mid)])
    for i in range(1, 25, 2): L.append([(*(mid[i] + V(-.115, -.02, 0)), .010), (*(mid[i] + V(0, .016, .012)), .011), (*(mid[min(i + 1, 25)] + V(.115, -.02, 0)), .010)])
    B = wax.Beads(*strands(L), .004); corks = [mid[i] + V(-.125, -.005, .012) for i in range(1, 25, 4)]
    v, f = biggest(*sculpt(lambda p: np.minimum(B(p), np.minimum.reduce([ball(p, c, (.026, .030, .030)) for c in corks])), mid.min(0) - .16, mid.max(0) + .14, .0062), 2, 500); q = v.astype(np.float32); ck = smooth(.004, -.001, np.minimum.reduce([ball(q, c, (.026, .030, .030)) for c in corks])); return Piece(v, f, 'drape', None, np.stack([ck, 0 * ck, 0 * ck, 0 * ck], 1), 760, .6)
def w_drape(v): d = smooth(1.24, 1.02, v[:, 1]) * (v[:, 2] > 0); return two_({'drape': d, 'chest': 1 - d})
def shawl():
    P = [(1.42, .02, .135, .135), (1.38, .01, .26, .20), (1.31, .0, .385, .275), (1.20, .0, .435, .345), (1.10, .0, .440, .370)]; G = drape_(P, 420, 100, 9, lambda th, u: -.10 * np.maximum(-np.cos(th), 0) ** 3 + .05 * np.cos(th * 2) + .03 * (fbm(u, 4, 5, 3) - .5), .45, 90); v, f = net_of(G); a = np.arctan2(v[:, 0], v[:, 2]); gone = np.abs(a) < .30 * smooth(1.36, 1.10, v[:, 1]); f = f[~gone[f].any(1)]; return Piece(*thick(v, f, .018, .0065), 'shawl', ['chest', 'armL', 'armR'], None, 680, .8)
def extras(): P = [shoulder_net(), shawl(), eels_out()]; print([(p.tag, len(p.f)) for p in P], flush=True); return P

def make():
    P = []; t0 = time.time(); m4 = lambda *a: np.stack([*a, *[0 * a[0]] * (4 - len(a))], 1)
    def add(field, lo, hi_, step, tag, tris, density=1.0, bones=None, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 400); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0), flush=True)
    add(lambda p: headF(p)[0], (-.24, 1.30, -.16), (.24, 1.76, .32), .0042, 'head', 1600, 1.5, ['head'], lambda q: (lambda h: m4(smooth(.008, .0, h[1]), h[2] * (1 - smooth(.0, -.01, .008 - h[1]))))(headF(q)), 2)
    add(scarf, (-.22, 1.16, -.24), (.22, 1.72, .34), .0045, 'scarf', 900, 1.1, ['head', 'chest'])
    add(bodice, (-.62, .88, -.32), (.62, 1.46, .36), .0058, 'bodice', 1500, .9, ['chest', 'armL', 'armR', 'foreL', 'foreR'])
    for g in (skirt, apron, net, line): P.append(g()); print(P[-1].tag, len(P[-1].f), round(time.time() - t0), flush=True)
    S = strap(); add(lambda p: np.minimum(belt(p), S(p)), (-.44, .86, -.40), (.44, 1.46, .40), .0060, 'strap', 420, .5, ['chest', 'hips'], None, 2)
    add(lambda p: arms(p)[0], (-.56, .86, .06), (.52, 1.18, .52), .0045, 'arms', 1150, 1.2, ['handL', 'handR', 'foreL', 'foreR'], lambda q: m4(smooth(.004, -.002, arms(q)[1])), 2)
    add(basket, (-.38, .84, -.82), (.44, 1.44, -.02), .0052, 'basket', 1300, .9, ['chest']); E_ = eels_in(); add(E_, (-.34, .98, -.80), (.40, 1.46, -.10), .0058, 'catch', 620, .8, ['chest'], None, 4)
    add(shoes, (-.24, -.01, -.12), (.24, .44, .22), .0060, 'shoes', 200, .4, ['footL', 'footR', 'shinL', 'shinR'], None, 2)
    F = J['flame']; add(lambda p: limb(p, F + V(0, -.055, 0), F + V(.003, .012, 0), .009, .006), F - .08, F + .05, .0035, 'wick', 24, .8, ['head']); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); return P

def paint(M, tags):
    X = Paint(M, tags); P = X.P; F = J['flame'] - V(0, .02, 0)
    b = X.at('head'); w, dark = M.mask[b].T[:2]; s, sr, sh = X.flesh(b, (.215, .225, .205), (.375, .365, .310), 1.2); q = wax.turn(P[b], HC, pitch=10, roll=4); x = np.abs(q[:, 0]); blush = np.exp(-(((x - .058) / .026) ** 2 + ((q[:, 1] + .040) / .026) ** 2)); s = mixc(s, V(.24, .085, .070), blush * .55); wx, wr, wh, soot, gl = X.tallow(b, F, .11, 3); c = lerp(s, wx, w[:, None]); c = mixc(c, V(.004, .006, .007), smooth(.15, .7, dark) * .97); X.put(b, c, lerp(sr, wr, w), lerp(sh, wh, w), lerp(.10, .42, w)); X.glow[b] = gl * w
    b = X.at('scarf'); c, r, h = X.wool(b, (.006, .018, .010), (.016, .058, .034), (.040, .115, .068), 11, .46, (.2, .1), .3); d = np.linalg.norm((P[b] - V(0, 1.65, .085)) * V(1, .6, 1), axis=1); burnt = smooth(.110, .070, d + (fbm(P[b], 24, 4) - .5) * .04); q = P[b] - HC; dots = np.linalg.norm(((q * V(1, 1, 1)) / .040 - np.floor(q / .040) - .5), axis=1); c = mixc(c, V(.19, .20, .13), smooth(.30, .22, dots) * smooth(.35, .55, fbm(P[b], 12, 5)) * .7); X.put(b, mixc(c, V(.012, .010, .009), burnt * .9), lerp(r, .85, burnt), h, .06)
    X.put(b := X.at('bodice'), *X.wool(b, (.018, .015, .016), (.050, .040, .040), (.105, .085, .080), 21, .52, (1.1, .8), .35), .04); X.put(b := X.at('skirt'), *X.wool(b, (.010, .014, .017), (.026, .036, .045), (.060, .076, .088), 31, .40, (.34, .04)), .03); q = P[b]; inn = (X.N[b] * (q * V(1, 0, 1))).sum(1) < -.01; X.col[b] *= np.where(inn & (q[:, 1] > .05), .3, 1)[:, None]
    X.put(b := X.at('shawl'), *X.linen(b, 45, (.215, .130, .070), (.034, .020, .012), (.05, .04, .02), (1.22, .9)), .06) if 'shawl' in tags else None
    def hide(b, seed):
        """Leather, oiled by forty years of eels: brown at the bib, black and slick where the knife was wiped, scales stuck to it."""
        p = P[b]; g = fbm(p, 6, seed, 4); y = p[:, 1] + (fbm(p, (6, 3, 6), 8, 3) - .5) * .4; k = smooth(1.05, .45, y); c = lerp(lerp(V(.040, .022, .011), V(.150, .085, .040), smooth(.3, .7, g)[:, None]), V(.013, .010, .008), k[:, None] * .85); c = c * lerp(.25, 1.1, smooth(-.7, .3, X.wide[b] * .6 + X.mid[b] * .5))[:, None]; c = mixc(c, V(.27, .17, .09), smooth(.35, .95, X.cv[b]) * .5); sc = smooth(.80, .86, noise(p, 85, 6)) * smooth(.5, .7, fbm(p, 7, 9)); c = mixc(c, V(.32, .36, .36), sc * .75); blood = smooth(.62, .74, fbm(p, (12, 5, 12), 31, 3)) * smooth(1.2, .7, y); c = mixc(c, V(.060, .010, .008), blood * .55); cut = smooth(.96, .99, np.abs(np.sin((p[:, 0] * .8 + p[:, 1]) * 60 + 6 * noise(p, 4, 6)))) * smooth(.6, .7, fbm(p, 9, 61)); return c, np.clip(lerp(.52, .22, k) - sc * .1 + (g - .5) * .15, .12, .9), (g - .5) * .004 - cut * .0022 + (fbm(p, 70, 3, 2) - .5) * .0010
    X.put(b := X.at('apron'), *hide(b, 5), .02); X.put(b := X.at('strap'), *hide(b, 15), 0); X.put(b := X.at('shoes'), *hide(b, 25), 0)
    b = X.at('arms'); c, r, h = X.flesh(b, big=1.2); c = mixc(c, V(.21, .085, .075), smooth(.35, .75, X.mid[b]) * .45); c = mixc(c, V(.10, .115, .11), M.mask[b][:, 0] * .7); X.put(b, c, r, h, .10)
    b = X.at('basket'); h_, x, y = bloc(P[b]); g = fbm(np.stack([np.arctan2(x, y) * 14, h_ * 90, 0 * h_], 1).astype(np.float32), 1.0, 3, 3); c = lerp(V(.040, .024, .011), V(.200, .130, .062), g[:, None]) * lerp(.10, 1.2, smooth(-.5, .35, X.cv[b] * .6 + X.mid[b] * .6))[:, None]; c = mixc(c, V(.030, .036, .020), smooth(.5, .7, fbm(P[b], 7, 9, 3)) * smooth(.20, .0, h_) * .75); inn = np.hypot(x, y) < RB_(h_) - .015; c = c * np.where(inn, .3, 1)[:, None]; X.put(b, c, .52, (g - .5) * .003, 0)
    for t in ('catch', 'eels'):
        if t not in tags: continue
        b = X.at(t); belly = smooth(.2, -.6, X.N[b][:, 1]); g = fbm(P[b], 22, 5, 3); c = lerp(V(.009, .022, .020), V(.032, .062, .050), g[:, None]); c = mixc(c, V(.26, .27, .20), belly * .55 * (t == 'eels')); c = mixc(c, V(.10, .13, .10), smooth(.5, .9, X.cv[b]) * .5); X.put(b, c * lerp(.2, 1.1, smooth(-.5, .2, X.mid[b]))[:, None], .13, (g - .5) * .0010, .05)
    b = X.at('net'); g = J['weapon']; c, r, h = X.rope(b, 9); lead = (P[b][:, 1] < g[1] - .578); mr = np.hypot(P[b][:, 0] - g[0], P[b][:, 2] - g[2]); y = g[1] - P[b][:, 1]; inside = (mr < np.interp(y, [-.12, -.05, .10, .26, .42, .55], [.0, .0, .058, .108, .142, .105])) & (y > .04); c = np.where(inside[:, None], c * V(.28, .34, .26), c); lc = lerp(V(.030, .034, .038), V(.16, .17, .175), smooth(-.2, .7, X.cv[b])[:, None]); X.put(b, np.where(lead[:, None], lc, c), np.where(lead, .38, r), h, 0, np.where(lead, .7, 0))
    X.put(b := X.at('line'), *X.rope(b, 19), 0)
    if 'drape' in tags: b = X.at('drape'); c, r, h = X.rope(b, 29, (.050, .048, .028), (.175, .160, .095)); k = M.mask[b][:, 0]; c = mixc(c, V(.22, .125, .060), k); X.put(b, c, lerp(r, .8, k), h, 0)
    b = X.at('wick'); X.col[b] = V(.012, .010, .009); X.rough[b] = .95; X.glow[b] = smooth(F[1], F[1] + .03, P[b][:, 1]); return X.out()
WEIGHTS = dict(skirt=w_skirt, apron=w_skirt, eels=w_eels, drape=w_drape)
PART = dict(drape=1, shawl=2, eels=3)
def loose(tag, v): y = v[:, 1]; return dict(skirt=.55 * smooth(.8, .1, y), apron=.25 * smooth(.8, .2, y), shawl=.25 * smooth(1.35, 1.1, y), drape=.3 * smooth(1.2, .8, y)).get(tag, 0 * y)
CLAY = dict(head=(.5, .48, .38), arms=(.45, .47, .44), scarf=(.04, .14, .08), bodice=(.12, .10, .10), skirt=(.06, .08, .10), apron=(.12, .07, .04), basket=(.3, .2, .1), catch=(.05, .10, .09), eels=(.05, .10, .09), net=(.3, .24, .15), line=(.3, .24, .15), drape=(.2, .18, .11), shawl=(.3, .18, .1))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('hit', .4), ('alert', .6), ('attack', .3), ('attack', .48), ('attack', .7), ('attack2', .35), ('attack2', .7), ('death', .4), ('death', 1), ('sit', 1)]
if __name__ == '__main__': go(dict(head=1500, scarf=800, bodice=1350, skirt=1300, apron=780, net=1700, line=480, strap=360, arms=1080, basket=1200, catch=560, drape=680, shawl=620, eels=500), 1.10, NAME=NAME, OLD=OLD, T=T, make=make, clay=lambda p: CLAY.get(p.tag, (.03, .02, .02)), paint=paint, WEIGHTS=WEIGHTS, SHOTS=SHOTS, tall=1.75, extras=extras, part=PART, loose=loose)
