"""The broad one of the Tallowed: he carried water; his arms have set along the yoke and the yoke into his back. python3 tools/art/hi/tallowed_b.py [sculpt|bake|paint|poses]"""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, looks, wax, posed
from pour import Flow, coat, rivers, run, shell, wax_paint, skin_paint
NAME = 'tallowed_b'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
HEAD = V(0, 1.500, .165); PITCH, ROLL, BIG = -11, -6, 1.36; RB, RH = .27, .13
BY, BZ = 1.440, -.085                                                # the beam
rs = np.random.default_rng(4)
def ang(p, z0): return np.arctan2(p[:, 0], p[:, 2] - z0)

# ------------------------------------------------------------------------------------------------ the man
def trunk(p):
    d = ball(p, (0, 1.175, -.055), (.235, .230, .175)); d = smin(d, ball(p, (0, 1.300, -.125), (.225, .125, .130)), .07); d = smin(d, ball(p, (0, .990, .000), (.232, .200, .195)), .08); s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); d = smin(d, ball(s, (.195, 1.315, -.02), (.085, .080, .085)), .05); return d
SH, EL, WR = V(.215, 1.335, .000), V(.400, 1.385, .045), V(.548, 1.452, -.020)
def arms(p):
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); d = limb(s, SH, EL, .062, .047); d = smin(d, ball(s, lerp(SH, EL, .52) + V(0, .012, .016), (.095, .044, .050)), .03); d = smin(d, ball(s, EL + V(.004, -.020, -.010), .040), .016); d = smin(d, limb(s, EL, lerp(EL, WR, .38), .046, .050), .025); d = smin(d, limb(s, lerp(EL, WR, .38), WR, .048, .029), .03); return smin(d, limb(s, EL + V(.01, .035, .0), WR + V(0, .024, .0), .013, .010), .012)
def hands(p):
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); return wax.fingers(wax.turn(s, WR + V(.012, .004, .024), pitch=-14, roll=16) / 1.42, long=1.18, thin=1.12, spread=1.7, curl=(12, 24, 20)) * 1.42
def closed_skull():
    """A face with wax drawn tight over it: whatever is narrower than two fingers is bridged."""
    from scipy.interpolate import RegularGridInterpolator
    st = .0025; g = [np.arange(a, b, st) for a, b in ((-.12, .12), (-.22, .15), (-.15, .16))]; Q = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3).astype(np.float32); d, k = wax.skull(Q, mouth=.052, gaunt=1.3); sh = [len(a) for a in g]; on = (d < 0).reshape(sh); r = .0150
    out = ndi.distance_transform_edt(~on) * st; big = out < r; back = ndi.distance_transform_edt(big) * st - r; far = ndi.distance_transform_edt(~big) * st + r; f = np.where(big, -np.maximum(back, -9), far); f = np.where(big & (back < 0), -back, f); f = ndi.gaussian_filter(f, 1.3); return RegularGridInterpolator(g, f.astype(np.float32), bounds_error=False, fill_value=None), RegularGridInterpolator(g, ndi.gaussian_filter(k.reshape(sh), 1.0).astype(np.float32), bounds_error=False, fill_value=0)
SK, SD = closed_skull()
def skull(p): q = wax.turn(p, HEAD, pitch=PITCH, roll=ROLL) / BIG; lim = np.clip(q, [-.118, -.218, -.148], [.115, .145, .155]); return (SK(lim) + np.linalg.norm(q - lim, axis=1)).astype(np.float32) * BIG, SD(q).astype(np.float32)

# ------------------------------------------------------------------------------------------------ wax
def mantle():
    f = Flow((-np.pi * RB, np.pi * RB), (.70, 1.50), step=.0025, wrap=True); a = lambda u: u / RB; f.above(lambda u: 1.175 - .02 * np.cos(a(u)), .022, 10, 14); n = 15; th = np.linspace(-np.pi, np.pi, n, endpoint=False) + rs.uniform(-.12, .12, n)
    f.runs(th * RB, 1.19 - .02 * np.cos(th), .17 * rs.uniform(.5, 1.75, n), rs.uniform(.016, .027, n), seed=33, root=1.6, sway=.014); f.hole(1.75 * RB, 1.20, .035, .055).hole(-1.9 * RB, 1.17, .042, .050).hole(2.75 * RB, 1.155, .040, .055); return f.done()
def cascade():
    """From the beam and the arms to his ribs, on both sides: sheets with runs in them, eaten through."""
    f = Flow((-.70, .70), (.70, 1.50)); f.on |= (f.Y > 1.40 - .03 + .30 * np.maximum(0, np.abs(f.U) - .50)) & (np.abs(f.U) < .60); f.on |= (f.Y > np.interp(np.abs(f.U), [.15, .24, .36, .50, .60], [1.02, 1.12, 1.235, 1.315, 1.39]) + f._wob(16, 6) * .05) & (np.abs(f.U) < .60)
    f.runs([-.535, -.450, -.372, -.300, -.232, .225, .290, .355, .425, .490, .560], [1.36, 1.33, 1.27, 1.21, 1.15, 1.14, 1.20, 1.25, 1.30, 1.34, 1.37], [.17, .30, .19, .33, .20, .26, .17, .36, .15, .27, .12], [.016, .021, .017, .024, .020, .022, .018, .025, .017, .021, .015], seed=50, root=1.7, high=.9, sway=.016)
    for u, v, a, b in ((-.42, 1.335, .020, .030), (-.335, 1.285, .024, .040), (-.262, 1.225, .018, .034), (.255, 1.235, .022, .038), (.328, 1.300, .022, .030), (.392, 1.300, .016, .036), (.470, 1.352, .018, .022)): f.hole(u, v, a, b, .3)
    return f.done()
def cowl():
    f = Flow((-np.pi * RH, np.pi * RH), (1.02, 1.74), wrap=True); a = lambda u: np.abs(u / RH); f.on |= (f.Y > 1.435 - .035 * smooth(.6, 1.2, a(f.U)) + .045 * np.sin(f.U / RH * 2 + .6) + .02 * np.sin(f.U / RH * 5)) & (a(f.U) > .80); th = np.array([.92, 1.28, 1.72, 2.20, 2.72, -2.92, -2.35, -1.85, -1.42, -.92]); f.runs(th * RH, np.array([1.52, 1.50, 1.59, 1.50, 1.60, 1.54, 1.60, 1.50, 1.58, 1.52]), [.27, .15, .40, .16, .27, .43, .22, .36, .20, .33], [.019, .013, .026, .014, .019, .027, .015, .022, .014, .020], seed=71, root=.7, high=.95); f.on &= f.Y < 1.62; return f.done()
def brow():
    f = Flow((-np.pi * RH, np.pi * RH), (1.18, 1.80), wrap=True); f.above(lambda u: 1.612 - .10 * smooth(.6, 1.3, np.abs(u / RH)), .010, 18, 12).runs(np.array([-.78, -.40, .02, .36, .74]) * RH, [1.59, 1.61, 1.61, 1.61, 1.59], [.18, .050, .075, .040, .23], [.0165, .013, .014, .012, .0175], seed=91, root=1.7, high=1.0); return f.done()
def spill():
    f = Flow((-np.pi * .165, np.pi * .165), (.66, 1.02), wrap=True); f.above(lambda u: .955, .010, 20, 3); n = 9; th = np.linspace(-np.pi, np.pi, n, endpoint=False) + rs.uniform(-.2, .2, n); f.runs(th * .165, np.full(n, .960), rs.uniform(.05, .22, n), rs.uniform(.012, .020, n), seed=13, root=1.8, high=.9); return f.done()
M_, C_, K_, B_, S_ = mantle(), cascade(), cowl(), brow(), spill()
def beamF(p):
    q = np.stack([p[:, 0], p[:, 1] - BY - .030 * (np.abs(p[:, 0]) / .74) ** 2, p[:, 2] - BZ], 1); r = .050 - .008 * smooth(.35, .75, np.abs(q[:, 0])); c = np.sqrt(q[:, 1] ** 2 + q[:, 2] ** 2); o = np.maximum(np.abs(q[:, 1]), np.abs(q[:, 2])); d = lerp(c, o, .45) * 1.05 - r - .0045 * (noise(p, (5, 34, 34), 5) - .5) * 2; return smax(d, np.abs(q[:, 0]) - .752 - .006 * noise(p, 60, 2), .012)
def bodyF(p):
    t = trunk(p); sd, r = M_.at(ang(p, -.04) * RB, p[:, 1]); w = np.where(sd > -.004, t - .004 - coat(sd, np.maximum(r, rivers(p, .024, 13, 2.0, 41)), .017, .024, .5), 9); ar = arms(p); sa, ra = np.maximum(smooth(.30, .22, np.abs(p[:, 0]) + (noise(p, 24, 13) - .5) * .10), smooth(.505, .54, np.abs(p[:, 0]) + (noise(p, 26, 3) - .5) * .07)) * smooth(-.02, .03, p[:, 1] - np.interp(np.abs(p[:, 0]), [.2, .4, .55], [1.335, 1.385, 1.45]) + (noise(p, 20, 9) - .5) * .09), 0
    d = smin(np.minimum(t, w), ar - .014 * sa, .03); hd = hands(p); d = smin(d, hd, .012)
    ax = np.abs(p[:, 0]); lump = smin(ball(np.stack([ax, p[:, 1], p[:, 2]], 1), (.560, 1.470, -.065), (.062, .052, .066)), ball(np.stack([ax, p[:, 1], p[:, 2]], 1), (.250, 1.425, -.080), (.150, .062, .078)), .02); d = smin(d, lump, .025)
    sc, rc = C_.at(p[:, 0], p[:, 1]); zc = -.030 + .016 * np.sin(p[:, 0] * 27) + .022 * smooth(1.35, 1.05, p[:, 1]) - .02 * smooth(.3, .55, ax); cur = shell(p[:, 2] - zc, sc, rc, .0052); cur = np.where(ax > .14, smax(cur, p[:, 1] - np.interp(ax, [.15, .40, .55, .62], [1.36, 1.375, 1.445, 1.45]), .012), 9); d = smin(d, cur, .018); wx = np.maximum.reduce([smooth(-.0015, .0035, sd) * smooth(-.006, .004, ar - np.minimum(t, w)), smooth(.45, .9, sa), smooth(.010, .002, lump), smooth(.006, .001, cur), .22 * smooth(.004, 0, hd)]); cloth = smooth(.0, .02, ar - t) * smooth(.0, .01, np.minimum(hd, 9))
    return d, wx, smooth(.004, .0, cur), cloth
def headF(p):
    k, dark = skull(p); d = smin(k, limb(p, (0, 1.31, -.02), (0, 1.455, .110), .085, .072), .035); q = wax.turn(p, HEAD, roll=ROLL * .5); a = np.arctan2(q[:, 0], q[:, 2] + .015); sd, r = B_.at(a * RH, p[:, 1]); d = d - coat(sd, np.maximum(r, rivers(p, .012, 17, 3, 10)), .012, .015, .5)
    top = V(*J['flame']) - V(0, .030, 0); rad = np.hypot(p[:, 0] - top[0], (p[:, 2] - top[2]) * .95) + .55 * np.maximum(0, p[:, 1] - top[1] + .05 - .03 * np.sin(np.arctan2(p[:, 0], p[:, 2] - .16) * 2 + 1)); st = np.hypot(np.maximum(rad - .078 - .010 * (noise(p, 20, 4) - .5) * 2, 0), np.maximum(np.abs(p[:, 1] - top[1] + .045) - .040 + .024 * np.sin(np.arctan2(p[:, 0], p[:, 2] - .16) + 2.2), 0)) - .012; d = smin(d, st, .040); d = smax(d, -ball(p, top + V(0, .016, 0), (.066, .030, .062)), .010)
    sk, rk = K_.at(a * RH, p[:, 1]); R = .112 + .030 * smooth(1.60, 1.40, p[:, 1]) - .012 * smooth(1.38, 1.2, p[:, 1]); h = shell(np.hypot(q[:, 0], (q[:, 2] + .02) * .94) - R, sk, rk, .0055); return smin(d, h, .024), dark * smooth(.004, .0, coat(sd, r, .013, .015, .5)), smooth(.004, .0, h)

# ------------------------------------------------------------------------------------------------ what he wears and carries
PT, PB, PR = .970, .690, .158       # a pail: brim, bottom, half its width at the brim (world heights)
def pailF(p):
    q = p - V(J['pailL'][0], 0, J['pailL'][2]); y = q[:, 1]; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); R = lerp(.128, PR, (y - PB) / (PT - PB)); st = np.abs(np.sin(a * 6.5)); wall = np.maximum(np.abs(r - R + .008) - .0085, np.abs(y - (PT + PB) / 2) - (PT - PB) / 2 - .004 * np.floor(a * 13 / 2 / np.pi) % .008) ; wall = wall + .0045 * smooth(.16, .0, st); full = np.maximum(r - R + .006, np.maximum(PB + .02 - y, y - PT + .034 - .004 * noise(p, 30, 3))); d = np.minimum(wall, full)
    for yy in (.755, .895): rr = lerp(.128, PR, (yy - PB) / (PT - PB)); d = np.minimum(d, np.hypot(np.maximum(np.abs(y - yy) - .013, 0), np.maximum(np.abs(r - rr - .003) - .0035, 0)) - .0025)
    sd, rg = S_.at(a * .165, y); w = np.where((r > R - .035) & (y < PT + .03), np.maximum(r - R - .001 - coat(sd, rg, .012, .013, .5), np.maximum(PB + .01 - y, R - .024 - r)), 9); w = smax(w, y - PT - .013, .012); d2 = smin(d, w, .008)
    bail = np.abs(np.hypot(q[:, 2], np.maximum(y - PT + .03, 0) * .80) - .150); bail = np.hypot(bail, q[:, 0]) - .0085; bail = np.where(y > PT - .035, bail, 9); d2 = np.minimum(d2, bail)
    rp = wax.rope(p, (J['pailL'][0], 1.145, BZ + .010), (J['pailL'][0], BY + .02, BZ + .010), .0175, 55); lp = np.hypot(np.hypot(p[:, 1] - BY - .021, p[:, 2] - BZ) - .060, np.abs(p[:, 0] - J['pailL'][0]) - .012) - .0125; d2 = np.minimum(d2, np.minimum(rp, lp)); return d2, smooth(.004, .0, w) * smooth(-.002, .003, sd), smooth(.004, .0, full) * smooth(PT - .05, PT - .04, y), np.maximum(smooth(.006, .002, np.minimum(rp, lp)), 0)

def sheet(prof, th0, th1, n, m, folds, deep, seed, closed, y0, y1, hem=0.0, grow=0.0):
    """Cloth round a body: prof(y) -> half widths across and deep, middle."""
    th = (np.arange(n) / (n if closed else n - 1) * (th1 - th0) + th0)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(y0, y1, t); q = np.stack([np.sin(th) * 2 + 0 * t, np.cos(th) * 2 + 0 * t, 0 * th + t * .5], -1); f = np.cos(th * folds + 4 * noise(q, 1.0, seed)) * (.4 + 1.1 * noise(q, 1.6, seed + 1)); rx, rz, z0 = prof(y); fd = deep * smooth(.05, .8, t) * f + .016 * (noise(q, 1.4, seed + 2) - .5) * 2 + grow; v = np.stack([np.sin(th) * (rx + fd), y + 0 * th, np.cos(th) * (rz + fd) + z0], -1).reshape(-1, 3); k = n if closed else n - 1
    quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(k)])[:, ::-1]; return v, quads, np.repeat(th, m, 0).ravel()
def prof(y): return np.interp(y, [.40, .50, .80, .95, 1.10, 1.25], [.292, .280, .250, .236, .238, .225]), np.interp(y, [.40, .50, .80, .95, 1.10, 1.25], [.245, .238, .215, .200, .190, .170]), np.interp(y, [.5, .95, 1.25], [.0, -.002, -.045])
def cut(v, quads, gone, by): f = quads[~gone[quads].any(1)]; f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]]); return thick(v, f, by, .005)
def tunic():
    v, q, a = sheet(prof, -np.pi, np.pi, 330, 130, 9, .034, 3, True, 1.10, .46); u = np.stack([np.sin(a), np.cos(a), 0 * a], 1); hem = .50 + .11 * (fbm(u, 2.5, 4, 3) - .4) + .06 * (ridge(u, 6, 6, 2) - .6); return cut(v, q, v[:, 1] < hem, .013)
def apron():
    v, q, a = sheet(prof, -1.12, 1.12, 170, 170, 3.2, .020, 17, False, 1.225, .33, grow=.026); wid = np.interp(v[:, 1], [.33, .60, .92, 1.0, 1.10, 1.225], [.88, .98, 1.10, .86, .62, .52]); u = np.stack([np.sin(a), np.cos(a), 0 * a], 1); hem = .375 + .05 * (fbm(u, 4, 8, 3) - .5) + .06 * smooth(.5, .9, np.abs(a)); slit = np.abs(a - .24 - .1 * (v[:, 1] - .4)) * .27 < .05 * smooth(.56, .35, v[:, 1]) + .003 * (noise(v, 50, 2) - .5); return cut(v, q, (np.abs(a) > wid + .02 * (noise(v, 22, 5) - .5)) | (v[:, 1] < hem) | (slit & (v[:, 1] < .56)), .014)
def belt(p):
    rx, rz, z0 = .256, .219, .0; y = p[:, 1] - .935 + .012 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 2); a = np.arctan2(p[:, 0] / rx, (p[:, 2] - z0) / rz); c = np.stack([np.sin(a) * rx, 0 * a, np.cos(a) * rz + z0], 1); o = np.linalg.norm(np.stack([p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]], 1), axis=1); d = np.hypot(np.maximum(np.abs(y) - .020, 0), np.maximum(np.abs(o) - .030, 0)) - .006; b = np.minimum(d, box(p, (.02, .940, .262), (.036, .034, .010), .006)); return b
def legs(p):
    d = 9.
    for k in 'LR':
        s = 1 if k == 'L' else -1; A, B, C = J['leg' + k], J['shin' + k], J['foot' + k]; l = smin(limb(p, A, B, .100, .078), limb(p, B, C + V(0, .10, 0), .078, .066), .03); l = l - .008 * np.sin(p[:, 1] * 95 + 3 * noise(p, 9, 3)) * smooth(.52, .34, p[:, 1]) * smooth(.24, .30, p[:, 1])
        bt = limb(p, C + V(0, .17, -.004), C + V(0, -.02, -.01), .080, .068); bt = smin(bt, limb(p, C + V(0, -.028, .0), C + V(s * .012, -.036, .125), .064, .060), .03); bt = smin(bt, ball(p, C + V(0, .150, -.004), (.094, .024, .094)), .010); bt = bt - .004 * np.sin(p[:, 1] * 120 + p[:, 2] * 40) * smooth(.22, .16, p[:, 1]) * smooth(.06, .10, p[:, 1]); sole = np.maximum(limb(p, C + V(0, -.07, -.03), C + V(s * .014, -.07, .130), .076, .074), np.abs(p[:, 1] - .014) - .014); d = np.minimum(d, np.minimum(smin(l, bt, .008), sole))
    return smax(d, .001 - p[:, 1], .003)

# ------------------------------------------------------------------------------------------------ bones
def two(cols, names): w = np.stack(cols, 1); o = np.argsort(-w, 1)[:, :2]; x = np.take_along_axis(w, o, 1); return np.array([OLD.index[n] for n in names])[o], x / np.maximum(x.sum(1, keepdims=True), 1e-9)
def one(name): return lambda v: (np.tile([OLD.index[name], 0], (len(v), 1)), np.tile([1., 0.], (len(v), 1)))
def w_body(v): j, w = chain(OLD, ['hips', 'spine', 'chest'], lambda v: v[:, 1], [.86, .99, 1.10])(v); far = np.abs(v[:, 0]) > .245; j[far] = OLD.index['chest']; w[far] = [1, 0]; return j, w
def w_head(v): d = np.array([0, .145, .130]); o = np.array([0, 1.31, -.02]); t = np.clip((v - o) @ d / (d @ d), 0, 1.4); t = np.maximum(t, smooth(.090, .115, np.linalg.norm(v - o - t[:, None] * d, axis=1))); return two([smooth(.45, .15, t), smooth(.1, .4, t) * smooth(.95, .6, t), smooth(.55, .9, t)], ['chest', 'neck', 'head'])
def w_cloth(v): y = v[:, 1]; up = smooth(.98, 1.12, y); lo = smooth(.82, .55, y); s = smooth(-.13, .13, v[:, 0]); return two([up, (1 - up) * (1 - lo), lo * s, lo * (1 - s)], ['chest', 'hips', 'legL', 'legR'])
WEIGHTS = dict(body=w_body, head=w_head, beam=one('chest'), tunic=w_cloth, apron=w_cloth, belt=one('hips'), pail=one('pailL'), pail2=one('pailR'), wick=one('head'))

def make():
    t0 = time.time(); P = []; z = lambda q: np.zeros(len(q))
    def add(field, lo, hi_, step, tag, tris, density=1.0, mask=None, keep=1, bones=None): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 500); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0))
    add(lambda p: headF(p)[0], (-.21, 1.12, -.16), (.21, 1.76, .36), .0038, 'head', 1750, 1.1, lambda q: (lambda h: np.stack([np.ones(len(q)), h[1], h[2], z(q)], 1))(headF(q)))
    add(lambda p: bodyF(p)[0], (-.70, .78, -.33), (.70, 1.56, .28), .0045, 'body', 3500, 1.0, lambda q: (lambda h: np.stack([h[1], z(q), h[2], h[3]], 1))(bodyF(q)))
    add(beamF, (-.78, 1.36, -.16), (.78, 1.55, .0), .0045, 'beam', 240, .8)
    v, f = tunic(); v, f = biggest(v, f, 1, 3000); P.append(Piece(v, f, 'tunic', None, None, 950, .72)); v, f = apron(); v, f = biggest(v, f, 1, 3000); P.append(Piece(v, f, 'apron', None, None, 520, .9)); print('cloth', round(time.time() - t0))
    add(belt, (-.31, .87, -.28), (.31, 1.0, .30), .0042, 'belt', 200, .7); add(legs, (-.26, -.01, -.14), (.26, .92, .26), .0050, 'legs', 720, .62, None, 2, ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'])
    add(lambda p: pailF(p)[0], (.42, .66, -.29), (.85, 1.54, .14), .0040, 'pail', 960, .85, lambda q: (lambda h: np.stack([h[1], h[2], z(q), h[3]], 1))(pailF(q)), 2)
    f0 = V(*J['flame']); add(lambda p: limb(p, f0 - V(0, .07, 0), f0 + V(-.004, .012, .004), .0095, .006), (-.05, 1.60, .12), (.03, 1.72, .21), .003, 'wick', 24, .8)
    pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); print('sculpted in', round(time.time() - t0), 's'); return P
# What only some of them have (looks.py), and what some have lost.
def on_beam(x): return BY + .040 + .030 * (abs(x) / .74) ** 2
RACK = [(x, on_beam(x), BZ + dz, l, r, 1.2 * lx, -.05) for x, dz, l, r, lx in ((-.50, .0, .115, .024, -.06), (-.405, .010, .205, .026, .03), (-.30, -.008, .145, .025, -.02), (-.205, .006, .265, .028, .02), (.215, -.004, .235, .028, -.02), (.315, .008, .130, .025, .05), (.405, -.006, .185, .026, -.03), (.505, .004, .095, .024, .06))]
FOOT, TOP = (.075, .93, -.300), (-.135, 1.86, -.235)
def extras():
    P = []; z = lambda q: np.zeros(len(q)); SH_ = looks.sheaf(FOOT, TOP)
    def add(field, lo, hi_, step, tag, tris, density, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep); P.append(Piece(v, f, tag, None, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), flush=True)
    under = lambda p: smin(headF(p)[0], ball(p, (0, 1.24, -.02), (.21, .12, .15)), .06)
    v, f = looks.hood(under, HEAD, J['flame'], (0, .19, .98), sink=1.19, seed=8); P.append(Piece(v, f, 'hood', None, None, 1050, .74))
    add(looks.candles(RACK, 9), (-.60, 1.42, -.17), (.60, 1.80, .02), .0040, 'rack', 720, .74, None, 8)
    add(lambda p: SH_(p)[0], (-.27, .86, -.42), (.20, 2.02, -.13), .0042, 'sheaf', 860, .66, lambda q: np.stack([SH_(q)[1], z(q), z(q), z(q)], 1))
    add(looks.chain_((J['pailL'][0], BY + .005, BZ), 6), (.55, 1.04, -.17), (.72, 1.50, .02), .0036, 'chain', 330, .62, None, 9)
    add(looks.jagged(beamF, .545, .625), (.52, 1.34, -.19), (.72, 1.57, .03), .0036, 'stump', 130, .8); return P
WEIGHTS |= dict(hood=w_head, rack=one('chest'), sheaf=one('chest'), chain=one('pailL'), chain2=one('pailR'), stump=one('chest'), stump2=one('chest'), endL=one('chest'), endR=one('chest'))
PART = dict(pail=1, pail2=2, endL=3, endR=4, stump=5, stump2=6, apron=7, hood=8, rack=9, sheaf=10, chain=11, chain2=12)
def loose(tag, v):
    y = v[:, 1]
    return dict(tunic=.8 * smooth(.95, .45, y), apron=smooth(1.0, .33, y), hood=.35 * smooth(1.42, 1.16, y), pail=.75 * smooth(1.44, .70, y), pail2=.75 * smooth(1.44, .70, y), chain=.9 * smooth(1.44, 1.05, y), chain2=.9 * smooth(1.44, 1.05, y)).get(tag.replace('_in', ''), 0 * y)
CLAY = {'beam': (.10, .065, .04), 'tunic': (.17, .125, .08), 'apron': (.07, .035, .02), 'belt': (.03, .02, .015), 'legs': (.05, .04, .035), 'wick': (.01, .01, .01)}
def clay(p):
    if p.tag in CLAY: return CLAY[p.tag]
    w, dk, _, c = p.mask.T; wx = V(.58, .41, .17)
    if p.tag == 'pail': return lerp(lerp(lerp(V(.13, .08, .045), V(.25, .18, .1), c[:, None]), wx, w[:, None]), V(1, .35, .05), dk[:, None])
    return lerp(lerp(V(.17, .13, .12), V(.17, .125, .08), c[:, None]), wx, w[:, None]) * (1 - .8 * dk[:, None])
def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; col = np.zeros((n, 3), np.float32); rough = np.full(n, .8, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, mid = curve(M, 2.5), curve(M, 10), curve(M, 5); up = N[:, 1]; is_ = lambda *t: np.isin(M.piece, [tags.index(k) for k in t]); TAL = (V(.62, .400, .150), V(.38, .205, .055), V(.105, .038, .011)); wick = V(*J['flame']) + V(0, -.01, 0)
    def sacking(p, b, a):
        x = a * .25; warp, weft = np.sin(x * 2 * np.pi / .0075), np.sin(p[:, 1] * 2 * np.pi / .0075); q = np.stack([x, p[:, 1], 0 * x], 1); slub = fbm(q, (70, 8, 9), 4, 3) * .5 + fbm(q, (8, 80, 9), 5, 3) * .5; form = smooth(-.7, .6, wide[b] * .7 + mid[b] * .5); c = lerp(V(.115, .078, .045), V(.225, .165, .100), smooth(.3, .7, fbm(p, 5, 60))[:, None]) * lerp(.55, 1.5, slub)[:, None] * lerp(.15, 1.3, form)[:, None]; c *= lerp(.72, 1.1, smooth(-1, 1, warp * weft))[:, None]; c = lerp(c, V(.040, .026, .017), (smooth(.55, .8, fbm(p, 7, 19)) * .7)[:, None]); return c, np.full(len(p), .94), warp * weft * .0007 + (slub - .5) * .002
    b = is_('head', 'body'); p = P[b]; w, dark, web, cloth = M.mask[b].T; s, sr, sh = skin_paint(p, cv[b], mid[b], wide[b], 0, (.080, .058, .060), (.205, .155, .145)); k, kr, kh = sacking(p, b, ang(p, -.04)); s, sr, sh = lerp(s, k, cloth[:, None]), lerp(sr, kr, cloth), lerp(sh, kh, cloth); wx, wr, wh, soot, gl = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], *TAL, wick, .12, 7)
    hd = M.piece[b] == tags.index('head'); wx = wx * np.where(hd, lerp(.60, 1.10, smooth(1.22, 1.45, p[:, 1])), lerp(.92, .70, smooth(1.05, 1.32, p[:, 1])))[:, None]      # the head palest
    palm = smooth(.515, .55, np.abs(p[:, 0])) * smooth(1.46, 1.42, p[:, 1]) * (1 - cloth) * (1 - w); s = lerp(s, V(.34, .245, .150) * lerp(.25, 1.15, smooth(-.5, .4, mid[b]))[:, None], (palm * .65)[:, None])      # his hands are dipped
    c = lerp(s, wx, w[:, None]); c = lerp(c, V(.050, .017, .008), (smooth(.05, .65, dark) * .93)[:, None]); lip = smooth(.02, .3, w) * smooth(.98, .6, w); c *= (1 - .5 * lip)[:, None]; col[b] = c; rough[b] = lerp(sr, wr, w); glow[b] = gl * w * 1.2; thin[b] = w * lerp(.35, .60, web) * (1 - soot); h[b] = lerp(sh, wh, w)
    b = is_('beam'); p = P[b]; g = fbm(p, (4, 60, 60), 3, 4); crack = smooth(.80, .92, ridge(p, (2.5, 38, 38), 8, 3)); c = lerp(V(.075, .045, .026), V(.200, .135, .085), g[:, None]); c = lerp(c, V(.30, .235, .165), (smooth(.2, .8, mid[b]) * .7)[:, None]); c = lerp(c, V(.012, .008, .006), crack[:, None] * .9); drip = smooth(.60, .66, fbm(p, (16, 6, 26), 71, 2) + .16 * np.exp(-((np.abs(p[:, 0]) - .50) / .09) ** 2) - .06) * smooth(.0, .6, up[b]); c = lerp(c, TAL[0] * .8, drip[:, None]); band = smooth(.702, .698, np.abs(p[:, 0])) * smooth(.672, .676, np.abs(p[:, 0])); c = lerp(c, V(.10, .095, .095), band[:, None]); col[b] = c; metal[b] = band * .8; rough[b] = lerp(lerp(.85, .35, drip), .5, band); h[b] = g * .004 - crack * .004 + drip * .002 + band * .002
    b = is_('tunic'); p = P[b]; a = ang(p, 0); c, rr, hh = sacking(p, b, a); low = smooth(.72, .48, p[:, 1] + (fbm(p, 9, 7) - .5) * .25); c = lerp(c, c * .4 + V(.012, .008, .005), low[:, None] * .8); inner = (N[b] * np.stack([p[:, 0], 0 * a, p[:, 2]], 1)).sum(1) < -.004; c *= np.where(inner, .3, 1)[:, None]; col[b], rough[b], h[b] = c, rr, hh
    # leather: greased black where he wiped his hands, scuffed at the edges, tallow all down the front
    b = is_('apron'); p = P[b]; a = ang(p, 0); grain, _ = cells(p, 95, 3); big = fbm(p, 7, 13); c = lerp(V(.055, .027, .011), V(.140, .074, .030), smooth(.3, .7, big)[:, None]); scuff = smooth(.58, .75, fbm(p, (30, 10, 30), 23, 4)); c = lerp(c, V(.24, .140, .080), (scuff * .55 + smooth(.25, .8, mid[b]) * .6).clip(0, .85)[:, None]); c *= lerp(.22, 1.1, smooth(-.6, .3, wide[b] * .6 + mid[b] * .6))[:, None]; run_ = smooth(.645, .67, fbm(np.stack([a * .27, p[:, 1], 0 * a], 1), (34, 2.4, 9), 77, 2) - .16 * smooth(1.0, .50, p[:, 1])); c = lerp(c, c * .35, smooth(.52, .7, fbm(p, (12, 5, 12), 40))[:, None] * .7); c = lerp(c, TAL[1] * lerp(.7, 1.5, fbm(p, 30, 5))[:, None], run_[:, None]); seam = np.exp(-((np.abs(np.abs(a) - .80) * .27) / .0035) ** 2) * (np.sin(p[:, 1] * 420) > -.2); c = lerp(c, V(.30, .22, .13), seam[:, None] * .8); inner = (N[b] * np.stack([p[:, 0], 0 * a, p[:, 2]], 1)).sum(1) < -.004; c *= np.where(inner, .3, 1)[:, None]; col[b] = c; rough[b] = lerp(lerp(.40, .72, scuff), .30, run_); thin[b] = run_ * .4; h[b] = (.5 - grain) * .0012 + run_ * .0030 + scuff * .0006 + seam * .0015
    b = is_('belt'); p = P[b]; bk = (np.abs(p[:, 0] - .02) < .046) & (p[:, 2] > .245); c = lerp(V(.030, .016, .010), V(.12, .068, .038), (smooth(.1, .7, cv[b]) * .8 + .2 * fbm(p, 30, 2))[:, None]); c = np.where(bk[:, None], lerp(V(.10, .09, .08), V(.45, .40, .33), smooth(0, .7, cv[b])[:, None]), c); col[b] = c; metal[b] = bk * .9; rough[b] = np.where(bk, .4, .55)
    b = is_('legs'); p = P[b]; y = p[:, 1]; boot = smooth(.255, .245, y); wrap = smooth(.52, .50, y) * (1 - boot); g = fbm(p, 12, 3); c = lerp(V(.040, .034, .032), V(.085, .070, .060), g[:, None]); c = lerp(c, V(.17, .135, .095) * lerp(.6, 1.2, g)[:, None], wrap[:, None]); c = lerp(c, lerp(V(.030, .018, .012), V(.105, .062, .038), smooth(.35, .7, fbm(p, 20, 4))[:, None]), boot[:, None]); c = lerp(c, V(.24, .165, .11), (boot * smooth(.2, .8, mid[b]) * .7)[:, None]); c *= lerp(.2, 1.15, smooth(-.5, .3, mid[b]))[:, None]; mud = smooth(.12, .0, y + (fbm(p, 16, 6) - .5) * .12); c = lerp(c, V(.040, .029, .021), mud[:, None] * .8); spl = smooth(.70, .74, fbm(p, 24, 90, 2)); c = lerp(c, TAL[0] * .8, spl[:, None]); col[b] = c; rough[b] = lerp(lerp(.9, .5, boot), .35, spl); h[b] = np.sin(y * 700) * wrap * .0005 + (fbm(p, 60, 5) - .5) * .002 + spl * .002
    # pails: silvered staves, rusty hoops, and tallow in them that is still on the boil under its skin
    b = is_('pail'); p = P[b]; w, hot, _, rp = M.mask[b].T; q = p - V(J['pailL'][0], 0, J['pailL'][2]); y, a, r = q[:, 1], np.arctan2(q[:, 0], q[:, 2]), np.hypot(q[:, 0], q[:, 2]); sid = np.floor(a * 13 / 2 / np.pi); g = fbm(np.stack([a * .16 + sid, y, r], 1), (60, 5, 30), 3, 4); c = lerp(V(.085, .050, .028), V(.235, .150, .085), g[:, None]) * lerp(.7, 1.25, noise(np.stack([sid, 0 * sid, 0 * sid], 1) * 1.7, 1, 3))[:, None]; groove = smooth(.12, .02, np.abs(np.sin(a * 6.5))); c = lerp(c, V(.014, .009, .006), groove[:, None] * .85); hh = g * .003 - groove * .003
    R = lerp(.128, PR, (y - PB) / (PT - PB)); hoop = np.maximum.reduce([smooth(.017, .013, np.abs(y - yy)) for yy in (.755, .895)]) * smooth(-.006, -.001, r - R); bail = ((y > PT + .012) & (rp < .5) & (w < .5)).astype(np.float32); iron = np.maximum(hoop, bail); rust = smooth(.42, .68, fbm(p, 40, 3)); ic = lerp(lerp(V(.13, .125, .12), V(.16, .066, .026), rust[:, None]), V(.42, .39, .36), (smooth(.25, .8, cv[b]) * .6)[:, None]); c = lerp(c, ic, iron[:, None]); rr = lerp(.8, lerp(.42, .85, rust), iron); c = lerp(c, lerp(V(.085, .056, .032), V(.215, .150, .090), fbm(p, 40, 2)[:, None]) * lerp(.2, 1.2, smooth(-.5, .4, cv[b]))[:, None], rp[:, None])
    wx, wr, wh, _, _ = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], *TAL, V(9, 9, 9), .05, 5); c = lerp(c, wx, w[:, None]); qq = q * V(1, .1, 1); crack = smooth(.86, .95, ridge(qq + (noise(qq, 16, 2)[:, None] - .5) * .05, 13, 6, 2)); pool = smooth(.02, -.03, np.hypot(q[:, 0] - .035, q[:, 2] + .02) - .050 + (fbm(qq, 22, 4) - .5) * .13); crust = 1 - np.maximum(crack * .75, pool); c = lerp(c, lerp(V(.48, .17, .03), V(.150, .062, .020) * lerp(.6, 1.7, fbm(p, 26, 15))[:, None], crust[:, None]), hot[:, None]); col[b] = c; rough[b] = lerp(lerp(rr, wr, w), lerp(.15, .5, crust), hot); metal[b] = iron * (1 - rust * .7) * (1 - w) * .9; thin[b] = w * .45; rimlight = smooth(PT - .06, PT + .005, y) * smooth(PT + .04, PT + .02, y) * smooth(.0, -.03, r - R + .01) * (1 - hot); glow[b] = np.maximum(hot * lerp(.80, .055, crust), np.maximum(rimlight * .15, w * .07 * smooth(PT - .08, PT + .01, y) * (1 - rp))); h[b] = lerp(hh, wh, w) * (1 - hot) + hot * crust * .003
    b = is_('wick'); col[b] = V(.012, .010, .009); rough[b] = .95; glow[b] = smooth(-.01, .01, P[b][:, 1] - J['flame'][1])
    looks.extra(M, tags, col, rough, metal, glow, thin, h, cv, mid, wide, (TAL[0], TAL[1]), dict(hood=J['flame'], rack=looks.tips(RACK)), ((.040, .026, .017), (.150, .098, .058)), 6)
    top = lerp(.60, 1.08, smooth(-.5, .8, up)); col = col * top[:, None]; return dict(colour=np.clip(col, 0, .85), rough=np.clip(rough, .08, 1), metal=np.clip(metal, 0, 1), glow=np.clip(glow, 0, 1), thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.6, 1, smooth(-.7, .1, wide)), 0, 1))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('hit', .4), ('alert', .5), ('attack', .3), ('attack', .55), ('attack2', .35), ('attack2', .55), ('rise', .3), ('death', 1)]
def twin(L, tags):
    """The right pail and the right chain are the left ones again, in the same place of the picture; the ends of the beam come off."""
    by = J['pailR'] - J['pailL']; tags = looks.twins(L, tags, 'pail', by, 'pail2')
    if 'chain' in tags: tags = looks.twins(L, tags, 'chain', by, 'chain2')
    if 'stump' in tags: tags = looks.twins(L, tags, 'stump', 0 * by, 'stump2'); k = L.piece == len(tags) - 1; L.v[k, 0] *= -1; L.n[k, 0] *= -1; f = k[L.f[:, 0]]; L.f[f] = L.f[f][:, ::-1]
    for name, s in (('endL', 1), ('endR', -1)): tags = looks.apart(L, tags, 'beam', lambda m, s=s: m[:, 0] * s > .585, name)
    return tags

if __name__ == '__main__': run(NAME, OLD, T, make, clay, paint, WEIGHTS, SHOTS, tall=1.75, wide=2.0, twin=twin, extras=extras, part=PART, loose=loose)
