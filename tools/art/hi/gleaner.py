"""The Gleaner: bent double, her apron full, one hand always at the ground. python3 tools/art/hi/gleaner.py [sculpt|extras|bake|paint|poses]"""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, looks, wax
from pour import Flow, coat, rivers, run, skin_paint, wax_paint
NAME = 'gleaner'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
HEAD, PITCH, ROLL, BIG = V(0, 1.000, .462), -8, 6, 1.22
WICK = J['flame'] - V(0, .012, 0); RH = .12
sym = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)

# ------------------------------------------------------------------------------------------------ the back and what is over it
def hump(p):
    """Blouse over a back like a hoop: higher than her head."""
    s = sym(p); d = smin(ball(p, (0, .900, -.105), (.175, .135, .170)), ball(p, (0, .985, .075), (.200, .125, .200)), .08); d = smin(d, limb(s, (0, .985, .20), (.165, .975, .20), .075, .070), .06); d = smin(d, ball(p, (0, .82, -.16), (.150, .100, .140)), .06)
    for k in range(7): t = k / 6; d = smin(d, ball(p, (0, lerp(.985, 1.095, np.sin(np.pi * (.12 + t * .62))) , lerp(-.20, .20, t)), (.016, .020, .020)), .022)     # her backbone shows through everything
    return d
def folds(p, by=.013, seed=3):
    """Cloth pulled from the shoulders to the belt."""
    a = np.arctan2(p[:, 0], .35 - p[:, 2] * .3); w = np.sin(a * 21 + 3.4 * noise(p, (7, 7, 4), seed) * 2 + p[:, 2] * 5); return by * (np.sign(w) * np.abs(w) ** .7 * .5 + .5) * lerp(.35, 1.2, noise(p, 6, seed + 1)) + .006 * (ridge(p, 14, seed + 2, 2) - .6)
def shawl_():
    """Seen from above, x and z: over both shoulders to a point behind, one end hanging lower than the other."""
    f = Flow((-.40, .40), (-.46, .40)); edge = -.33 + np.abs(f.U + .025) * 1.32; f.on |= (f.Y > edge + f._wob(9, 3) * .05 + f._wob(30, 4) * .018) & (f.Y < .27 - np.abs(f.U) * .15 + f._wob(12, 6) * .03); f.hole(.10, -.02, .022, .03, seed=4).hole(-.13, .07, .016, .02, seed=7)
    n = 17; us = np.linspace(-.25, .22, n); f.runs(us, -.33 + np.abs(us + .025) * 1.32 + .015, np.full(n, .055) * (.7 + .6 * np.random.default_rng(3).random(n)), np.full(n, .0062), root=.5, seed=9, sway=.02, bulb=1.5, high=.7); return f.done()   # a fringe
SH = shawl_()
def backF(p):
    d = hump(p); up = smooth(.80, .90, p[:, 1] + .12 * smooth(.0, -.3, p[:, 2])); sd, r = SH.at(p[:, 0], p[:, 2]); sd = np.minimum(sd, (p[:, 1] - .80) * 1.5); knit = .0018 * np.sin((p[:, 0] + p[:, 2]) * 260) * np.sin((p[:, 0] - p[:, 2]) * 260); drapes = .013 * smooth(.35, .75, noise(np.stack([(p[:, 0] + p[:, 2] * .5) * 13, p[:, 2] * 4, 0 * p[:, 0]], 1), 1.0, 41))
    return np.minimum(d - folds(p), hump(p) - (coat(sd, r, .020, .010, .35) + drapes * smooth(0, .03, sd) + knit * smooth(0, .01, sd)) * up), sd * up
def sleeve(p, A, B, C, k=1):
    """Rolled up over the elbow."""
    d = smin(limb(p, A, lerp(A, B, .55), .078, .066), limb(p, lerp(A, B, .5), B, .066, .056), .03); t = ((p - A) @ (B - A)) / float((B - A) @ (B - A)); w = np.sin(t * 24 + 5 * noise(p, 13, 5) + 2 * np.arctan2(p[:, 0], p[:, 2])); d = d - .010 * (w * .5 + .5) * smooth(-.1, .2, t) * smooth(1.05, .8, t); q = lerp(B, C, .10); ax = norm(C - B); v = p - q; h = v @ ax; rr = np.linalg.norm(v - h[:, None] * ax, axis=1); roll = np.hypot(rr - .047, np.maximum(np.abs(h) - .016, 0)) - .017 - .004 * np.sin(np.arctan2(v[:, 1], v[:, 0] + v[:, 2]) * 5); return smin(d, roll, .008)

# ------------------------------------------------------------------------------------------------ arms and hands
def armR(p):
    A, B, C = J['armR'], J['foreR'], J['handR']; f = smin(limb(p, lerp(B, C, .02), lerp(B, C, .45), .034, .032), limb(p, lerp(B, C, .45), C, .030, .022), .02); f = smin(f, ball(p, B + V(0, 0, -.004), .040), .015)
    c = C; d = smin(limb(p, c - norm(C - B) * .02, c + V(.004, -.040, .025), .023, .031), ball(p, c + V(.003, -.055, .034), (.048, .040, .034)), .015)
    for dx, dz, l, r in ((-.046, .030, .235, 1.0), (-.016, .052, .285, 1.12), (.018, .048, .265, 1.08), (.044, .024, .205, .95)):
        a = c + V(dx * .8, -.066, .028 + dz * .5); m = c + V(dx * 1.7, -.075 - l * .30, .040 + dz * 1.9); n = c + V(dx * 1.9, -.080 - l * .62, .030 + dz * 1.7); e = c + V(dx * 1.6, -.070 - l * .98, .010 + dz * .9); g = smin(limb(p, a, m, .0132 * r, .0118 * r), limb(p, m, n, .0120 * r, .0098 * r), .004); g = smin(g, limb(p, n, e, .0100 * r, .0058), .005)
        for q, s in ((a, .0170), (m, .0168), (n, .0136)): g = smin(g, ball(p, q, s * r), .006)
        d = smin(d, g, .009)
    d = smin(d, smin(limb(p, c + V(.026, -.028, .015), c + V(.068, -.085, .050), .015, .012), limb(p, c + V(.068, -.085, .050), c + V(.066, -.150, .060), .012, .007), .005), .012)
    return smin(f, d, .015)
def runsR(p):
    y = p[:, 1]; c = np.stack([np.interp(y, [.42, .67], [-.27, -.33]), np.interp(y, [.42, .67], [.42, .20])], 1); return rivers(p, .010, 34, 5, 7) * smooth(.70, .60, y)
def armLF(p):
    B, C = J['foreL'], J['handL']; f = smin(limb(p, lerp(B, C, .0), lerp(B, C, .5), .035, .032), limb(p, lerp(B, C, .5), C, .030, .024), .02); d = ball(p, C + V(-.018, -.006, .018), (.046, .040, .044)); g = 9.
    for k in range(4): z = V(-.030 + .008 * k, .026 - .020 * k, .052 - .004 * abs(k - 1.5)) ; a = C + z; g = np.minimum(g, smin(limb(p, a + V(.030, .006, -.012), a, .0145, .0140), limb(p, a, a + V(-.028, -.010, -.024), .0140, .0115), .005))
    return smin(smin(f, d, .02), g, .006)

# ------------------------------------------------------------------------------------------------ the head
def tilt(p): return wax.turn(p, HEAD, pitch=PITCH, roll=ROLL)
def hood_():
    f = Flow((-np.pi * RH, np.pi * RH), (-.22, .20), wrap=True); a = lambda u: np.abs(u / RH); f.above(lambda u: .066 - .13 * smooth(.6, 1.5, a(u)), .010, 20, 2); f.runs(np.array([-.75, -.18, .34, .80, 1.15, -1.2]) * RH, [.05, .070, .062, .045, .02, .01], [.10, .045, .165, .115, .13, .15], [.0125, .010, .0145, .012, .013, .014], seed=9, root=1.5, high=.95); return f.done()
HD = hood_()
def headF(p):
    q = tilt(p); b, k = wax.skull(q / BIG, mouth=.044, gaunt=1.25); b = b * BIG; b = smin(b, limb(p, (0, .985, .22), (0, .955, .385), .052, .048), .025); sd, r = HD.at(np.arctan2(q[:, 0], q[:, 2] + .01) * RH, q[:, 1]); d = b - coat(sd, np.maximum(r, rivers(q, .010, 22, 3.5, 6)), .013, .013, .5)
    d = smin(d, limb(p, WICK - V(0, .085, .010), WICK - V(0, .012, 0), .052, .038), .030); return smax(d, -ball(p, WICK + V(0, .004, 0), (.025, .020, .025)), .008), sd, k
def kerchief(p):
    """Tied behind, its two ends hanging."""
    q = tilt(p); f = .007 * (np.sin(np.arctan2(q[:, 0], q[:, 1] + .02) * 9 + 3 * noise(q, 12, 8)) * .5 + .5) * smooth(.03, -.10, q[:, 2]); d = ball(q, (0, .032, -.026), (.121, .125, .138)) - f; d = smin(d, limb(q, (0, -.03, -.10), (0, -.055, -.165), .060, .030), .04); inner = ball(q, (0, .020, -.020), (.108, .112, .128))
    cut = (q[:, 2] - .028 - .42 * (q[:, 1] - .03) + .012 * np.sin(q[:, 0] * 40)); d = smax(smax(d, cut, .008), -np.linalg.norm((p - WICK) * V(1, .6, 1), axis=1) + .058 + .012 * (noise(p, 44, 8) - .5), .006); d = smax(d, -inner, .004); r = np.hypot(np.maximum(np.abs(cut + .010) - .010, 0), np.maximum(ball(q, (0, .032, -.026), (.121, .125, .138)) - .002, -.010) + .0) - .006
    k = V(0, -.050, -.172); e = ball(q, k, (.030, .024, .024)); n = lambda t, s: .006 * np.sin(t * 60 + s)
    for x1, y1, z1, s in ((-.085, -.150, -.255, 0), (.075, -.185, -.235, 2), ): e = smin(e, smax(limb(q, k, V(x1, y1, z1), .018, .034) , np.abs((q - k) @ norm(V(.55 if x1 < 0 else -.55, .25, .8))) - .0085 - .004 * np.sin(q[:, 1] * 70 + s), .006), .008)
    return smin(d, e, .010)

# ------------------------------------------------------------------------------------------------ skirt, apron, feet
def skirt():
    n, m = 380, 150; th = (np.arange(n) / n * 2 * np.pi)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(.90, .09, t); q = np.stack([np.sin(th) * 2.0 + 0 * t, np.cos(th) * 2.0 + 0 * t, 0 * th + t * .55], -1); big = noise(q, 1.35, 51) + noise(q, 2.6, 52) * .55; big = (big - big.mean()) / big.std(); ph = th * 10 + 4 * noise(q, 1.0, 55); f = np.cos(ph) * (.5 + .9 * noise(q, 1.7, 56)) + .35 * np.cos(ph * 2.3 + 4 * noise(q, 1.2, 57)) * smooth(.15, .7, t); fold = np.sign(f) * np.abs(f) ** .75
    r = lerp(.150, .285, smooth(0, .25, t) * .42 + t * .58) + (.004 + .034 * smooth(.02, .6, t)) * fold + .020 * big * smooth(.1, .8, t); x = np.sin(th) * r * 1.02; z = np.cos(th) * r * .98 - .165 + .02 * t; v = np.stack([x, y + 0 * th, z], -1).reshape(-1, 3); quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]
    u = np.stack([np.sin(th) + 0 * t, np.cos(th) + 0 * t, 0 * (t + th)], -1).reshape(-1, 3); hem = .175 + .22 * (fbm(u, 2.1, 14, 3) - .35) + .11 * (ridge(u, 5.0, 16, 2) - .6) + .045 * (noise(u, 17, 12) - .5) + .03 * (noise(u, 46, 13) - .5); a = np.repeat(np.arctan2(np.sin(th), np.cos(th)), m, 0).ravel()
    slit = np.minimum.reduce([np.abs(np.angle(np.exp(1j * (a - c)))) * .27 - .05 * smooth(h, .10, v[:, 1]) for c, h in ((.55, .55), (-1.5, .48), (2.75, .60), (-2.6, .42))]); hole = np.minimum.reduce([np.linalg.norm((v - V(*c)) / V(r_, r_ * 1.4, r_), axis=1) for c, r_ in (((-.24, .42, -.05), .036), ((.10, .36, -.42), .040), ((.20, .30, .05), .03))]) + .35 * (noise(v, 40, 9) - .5)
    gone = (v[:, 1] < hem) | (slit < .004 * noise(v, 60, 3)) | (hole < 1); f = quads[~gone[quads].any(1)]; f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]]); return thick(v, f, .013, .0050)
GR = V(.300, .828, .300); SK = V(.325, .640, .130)
def sackF(p):
    """The apron: gathered in a fist, and as full as it goes."""
    d = ball(p, SK, (.178, .195, .200)); d = smin(d, ball(p, SK + V(-.045, -.095, .035), (.150, .125, .165)), .07); d = smin(d, limb(p, SK + V(-.02, .10, .06), GR, .118, .036), .06); d = smin(d, limb(p, SK + V(-.05, .13, -.06), V(.10, .845, -.10), .085, .055), .06); v = p - GR; ax = norm(SK - GR); h = v @ ax; o = norm(np.cross(ax, V(0, 0, 1))); w = np.cross(ax, o); a = np.arctan2(v @ o, v @ w); g = np.sin(a * 13 + 4 * noise(p, 9, 4) + h * 6); d = d - .017 * (np.sign(g) * np.abs(g) ** .7 * .5 + .5) * smooth(.40, .06, h) * smooth(-.02, .08, h); lump = .016 * (noise(p, 17, 5) - .5) * smooth(.10, .28, h); weave = .0014 * np.sin(p[:, 0] * 330 + p[:, 2] * 200) * np.sin(p[:, 1] * 380)
    mouth = ball(p, GR + V(.012, .020, .035), (.060, .030, .052)); return smax(d - lump - weave, -mouth, .012)
rs = np.random.default_rng(5); EARS = [(GR + V(rs.uniform(-.03, .04), .0, rs.uniform(.0, .06)), norm(V(rs.uniform(-.55, .65), rs.uniform(.55, 1.1), rs.uniform(.1, 1.0))), rs.uniform(.14, .26)) for _ in range(9)]
def ears(p):
    d = np.full(len(p), 9., np.float32)
    for k, (a, w, l) in enumerate(EARS):
        e = a + w * l + V(0, -.04 * (k % 3), .03); g = limb(p, a - w * .04, e, .0060, .0052); n = norm(e - a); f = e + n * .095 + V(0, -.012, 0); t = sat(((p - e) @ (f - e)) / float((f - e) @ (f - e))); q = limb(p, e, f, .0125, .0085) - .0045 * np.abs(np.sin(t * 26 + k)) * smooth(0, .1, t) * smooth(1, .85, t); d = np.minimum(d, smin(g, q, .004))
    return d
def feet(p):
    d = 9.
    for k in 'LR':
        B, C = J['shin' + k], J['foot' + k]; l = limb(p, lerp(B, C, .3), C, .036, .028); f = smin(ball(p, C + V(0, -.040, -.01), (.043, .046, .060)), limb(p, C + V(0, -.040, .03), C + V(.004, -.052, .115), .046, .036), .03); f = smin(f, ball(p, C + V(.004, -.040, .150), (.032, .030, .040)), .02); d = np.minimum(d, smin(l, smax(f, .012 - p[:, 1], .006), .008))
    return d

# ------------------------------------------------------------------------------------------------ bones
def one(name): return lambda v: (np.tile([OLD.index[name], 0], (len(v), 1)), np.tile([1., 0.], (len(v), 1)))
def two(cols, names): w = np.stack(cols, 1); o = np.argsort(-w, 1)[:, :2]; x = np.take_along_axis(w, o, 1); return np.array([OLD.index[n] for n in names])[o], x / np.maximum(x.sum(1, keepdims=True), 1e-9)
def w_back(v): t = smooth(-.26, -.10, v[:, 2]); u = smooth(-.08, .07, v[:, 2]); return two([1 - t, t * (1 - u), u], ['hips', 'spine', 'chest'])
def along(names, pts, soft=.35):
    """Down a limb: which stretch of it a corner lies by, blended round each joint."""
    P_ = [V(*q) for q in pts]; L = np.r_[0, np.cumsum([np.linalg.norm(b - a) for a, b in zip(P_, P_[1:])])]
    def f(v):
        p = v.astype(np.float32); best = np.full(len(p), 9.); s = np.zeros(len(p))
        for i, (a, b) in enumerate(zip(P_, P_[1:])): t = sat(((p - a) @ (b - a)) / float((b - a) @ (b - a))); d = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1); m = d < best; best[m] = d[m]; s[m] = (L[i] + t * (L[i + 1] - L[i]))[m]
        cols = []; k = [smooth(L[i] - .035, L[i] + .035, s) for i in range(1, len(names))]
        for i in range(len(names)): cols.append((k[i - 1] if i else 1.) * (1 - k[i] if i < len(names) - 1 else 1.) * np.ones(len(p)))
        return two(cols, names)
    return f
e_ = J['fingR'] + (J['fingR'] - J['handR'])
w_armR = along(['armR', 'foreR', 'handR', 'fingR'], [J['armR'], J['foreR'], J['handR'], J['fingR'] - V(0, .02, 0), e_]); w_armL = along(['armL', 'foreL', 'handL'], [J['armL'], J['foreL'], J['handL'], J['handL'] + V(-.03, 0, .06)])
def w_head(v): t = smooth(.24, .36, v[:, 2]); return two([1 - t, t], ['chest', 'head'])
def w_ker(v): q = tilt(v.astype(np.float32)); t = smooth(-.150, -.200, q[:, 2]); return two([1 - t, t], ['head', 'tails'])
def w_skirt(v): t = smooth(-.30, -.04, v[:, 2]); u = 1 - smooth(.70, .84, v[:, 1]); return two([1 - u, t * u, (1 - t) * u], ['hips', 'skirtF', 'skirtB'])
def w_sack(v): t = smooth(.20, .06, v[:, 0]) * smooth(.70, .80, v[:, 1]); return two([1 - t, t], ['sack', 'hips'])
WEIGHTS = dict(back=w_back, slL=w_armL, slR=w_armR, armR=w_armR, armL=w_armL, head=w_head, ker=w_ker, skirt=w_skirt, sack=w_sack, ears=one('sack'), wick=one('head'), candles=w_back, sheaf=w_back, hat=one('head'))

def make():
    t0 = time.time(); P = []; z = lambda q: np.zeros(len(q)); wx = lambda sd: smooth(-.0015, .0035, sd)
    def add(field, lo, hi_, step, tag, tris, density=1.0, mask=None, keep=1, bones=None): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 400); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0), flush=True)
    add(lambda p: headF(p)[0], (-.17, .80, .17), (.17, 1.24, .66), .0034, 'head', 1700, 1.25, lambda q: (lambda h: np.stack([wx(h[1]), h[2] * (1 - smooth(.004, .010, h[1])), z(q), z(q)], 1))(headF(q)))
    add(kerchief, (-.20, .78, .10), (.20, 1.24, .58), .0040, 'ker', 700, 1.0)
    add(lambda p: backF(p)[0], (-.36, .66, -.42), (.36, 1.20, .36), .0042, 'back', 1500, 1.05, lambda q: np.stack([wx(backF(q)[1]), z(q), z(q), z(q)], 1))
    for k, w in (('L', J), ('R', J)): A, B, C = J['arm' + k], J['fore' + k], J['hand' + k]; lo = np.minimum(np.minimum(A, B), C) - .12; hi_ = np.maximum(np.maximum(A, B), C) + .12; add(lambda p: sleeve(p, A, B, C), lo, hi_, .0042, 'sl' + k, 420, .85)
    add(lambda p: armR(p) - runsR(p), (-.46, .02, .06), (-.10, .78, .66), .0034, 'armR', 1150, 1.0, lambda q: np.stack([wx(runsR(q) - .004), z(q), z(q), .6 * smooth(.45, .30, q[:, 1])], 1)); add(armLF, (.22, .70, .02), (.54, .92, .46), .0036, 'armL', 420, .9)
    add(sackF, (.0, .36, -.20), (.54, .90, .40), .0044, 'sack', 1000, .95); add(ears, (.0, .70, .1), (.75, 1.3, .8), .0036, 'ears', 520, .8, None, 9)
    v, f = skirt(); v, f = biggest(v, f, 1, 3000); P.append(Piece(v, f, 'skirt', None, None, 1200, .80)); add(feet, (-.24, .0, -.24), (.24, .36, .14), .0050, 'feet', 320, .55, None, 2, ['shinL', 'footL', 'shinR', 'footR'])
    add(lambda p: limb(p, WICK - V(0, .02, 0), WICK + V(.004, .030, .004), .0085, .0055), WICK - .05, WICK + .05, .003, 'wick', 24, .8); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); print('sculpted in', round(time.time() - t0), 's'); return P

# What only some have: a straw hat 1, a sheaf on the back 2, stubs of candle 3; what some have lost: the kerchief 4.
STUBS = [(-.075, 1.045, -.11, .135, .026, -.10, -.06), (.020, 1.075, -.05, .19, .029, .04, -.05), (.090, 1.060, .02, .10, .024, .12, .03), (-.12, 1.050, .06, .115, .025, -.14, .03)]
def hatF(p):
    """Plaited straw, wide, eaten away at one side, burnt through by her own wick."""
    q = wax.turn(p, HEAD + V(0, .085, -.045), pitch=8, roll=-7); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); R = .265 + .012 * np.sin(a * 3 + 1) - .070 * smooth(.35, .0, np.abs(a - 2.1)) + .018 * (noise(np.stack([a * 9, 0 * a, 0 * a], 1), 1.0, 5) - .5); y = q[:, 1] - .085 * smooth(.145, .085, r) + .060 * smooth(.12, .28, r) + .014 * np.sin(a * 2 + .6) * smooth(.12, .26, r)
    d = np.hypot(np.maximum(r - R, 0), np.maximum(np.abs(y) - .0045, 0)) - .005 - .0022 * np.sin(r * 420 + a * .5); band = np.maximum(np.abs(r - .118) - .010, np.abs(q[:, 1] - .022) - .018); d = smin(d * .75, band, .006); return smax(d, -np.linalg.norm((p - WICK) * V(1, .45, 1), axis=1) + .046 + .02 * (noise(p, 40, 8) - .5), .005)
SHF = [(rs.uniform(-.045, .045), rs.uniform(-.040, .040), rs.uniform(-.04, .04), rs.uniform(-.05, .05), rs.uniform(-.02, .05)) for _ in range(26)]
def sheafF(p):
    """Tied across her back, ears to the left."""
    d = np.full(len(p), 9., np.float32); c = V(0, 1.150, -.045); ax = norm(V(.94, .20, -.26)); o = norm(np.cross(ax, V(0, 1, 0))); w = np.cross(ax, o)
    for i, (a, b, da, db, e) in enumerate(SHF):
        s = c - ax * (.33 + e) + (o * (a * 1.35 - da * .4) + w * (b * 1.35 - db * .4)); m = c + o * a * .82 + w * b * .82; t = c + ax * (.30 + e) + o * (a * 1.7 + da) + w * (b * 1.7 + db); d = np.minimum(d, smin(limb(p, s, m, .0100, .0100), limb(p, m, t, .0100, .0092), .004)); u = t + norm(t - m) * .085 + V(0, -.018, 0); k = sat(((p - t) @ (u - t)) / float((u - t) @ (u - t))); d = np.minimum(d, limb(p, t, u, .0150, .0095) - .0045 * np.abs(np.sin(k * 22 + i)))
    v = p - c; h = v @ ax; r = np.linalg.norm(v - h[:, None] * ax, axis=1); d = smin(d, limb(p, c - ax * .24, c + ax * .22, .052, .052), .012); return np.minimum(d, np.minimum(*[np.hypot(r - .066, h - x) - .0125 for x in (-.10, .10)]))
def extras():
    P = []
    def add(field, lo, hi_, step, tag, tris, density, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 300); P.append(Piece(v, f, tag, None, None, tris, density)); print(tag, len(f), flush=True)
    add(hatF, (-.32, .90, .08), (.32, 1.24, .74), .0042, 'hat', 620, .75); add(sheafF, (-.52, .94, -.34), (.56, 1.40, .30), .0042, 'sheaf', 900, .75); add(looks.candles(STUBS), (-.22, .96, -.22), (.18, 1.32, .14), .0038, 'candles', 420, .75, 4); return P
PART = dict(hat=1, sheaf=2, candles=3, ker=4)
def loose(tag, v): return dict(skirt=smooth(.80, .10, v[:, 1]), ker=.5 * smooth(1.0, .85, v[:, 1]), ears=.5 * smooth(.85, 1.1, v[:, 1]), sheaf=.12 * smooth(.15, .45, np.abs(v[:, 0]))).get(tag, 0 * v[:, 1])
CLAY = dict(ker=(.22, .07, .03), back=(.06, .08, .12), slL=(.07, .09, .13), slR=(.07, .09, .13), sack=(.30, .23, .14), ears=(.42, .29, .10), skirt=(.05, .06, .10), feet=(.10, .06, .03), wick=(.01, .01, .01))
def clay(p): return CLAY[p.tag] if p.tag in CLAY else lerp(V(.17, .13, .15), V(.55, .46, .33), np.maximum(p.mask[:, :1], .75 * p.mask[:, 3:4])) * (1 - .95 * p.mask[:, 1:2])

def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, mid = curve(M, 2.5), curve(M, 10), curve(M, 5); up = N[:, 1]; is_ = lambda *t: np.isin(M.piece, [tags.index(k) for k in t if k in tags])
    b = is_('head', 'armR', 'armL'); p = P[b]; w, dark, _, pale = M.mask[b].T; s, sr, sh = skin_paint(p, cv[b], mid[b], wide[b], pale * .9 + .15); wx, wr, wh, soot, gl = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], V(.70, .595, .425), V(.43, .325, .195), V(.120, .058, .024), WICK + V(0, .03, 0), .10); hd = M.piece[b] == tags.index('head'); w = np.where(hd, np.maximum(w, .55), w); wx = wx * np.where(hd, 1.06, .85)[:, None]; c = lerp(s, wx, w[:, None]); c = lerp(c, V(.008, .005, .006), (smooth(.15, .7, dark) * .97)[:, None]); mud = smooth(.30, .10, p[:, 1]) * ~hd; c = lerp(c, V(.050, .030, .017), (mud * .75)[:, None]); col[b] = c; rough[b] = lerp(sr, wr, w); glow[b] = gl * w; thin[b] = w * .55 * (1 - soot); h[b] = lerp(sh, wh, w)
    # Wool that was blue: bleached grey on every ridge that sees the sun, nearly black between them.
    def cloth_(b, dark_, light_, crest, weave=1.0, seed=0, low=0.0):
        p = P[b]; t1, t2 = np.sin((p[:, 0] + p[:, 2] * .6) * 900), np.sin(p[:, 1] * 950 + p[:, 2] * 400); slub = fbm(p, (70, 12, 70), 4 + seed, 3) * .5 + fbm(p, (12, 70, 12), 5 + seed, 3) * .5; big = smooth(.3, .7, fbm(p, 6, 60 + seed)); fold = smooth(-.70, .60, wide[b] * .7 + mid[b] * .5); c = lerp(V(*dark_), V(*light_), big[:, None]) * lerp(.62, 1.45, slub)[:, None]; c = c * lerp(.13, 1.35, fold)[:, None]; c = lerp(c, V(*crest), (smooth(.25, .95, mid[b] * .6 + wide[b] * .6) * .62 * lerp(.5, 1, slub))[:, None]); c = lerp(c, c * V(.55, .50, .46), (smooth(.56, .74, fbm(p, 8, 90 + seed, 4)) * .8)[:, None])
        if low: d = smooth(low, low * .25, p[:, 1] + (fbm(p, 9, 7) - .5) * .35); c = lerp(c, V(.062, .038, .022) * lerp(.4, 1.3, fold)[:, None], (d * .85)[:, None])
        col[b] = c; rough[b] = .92; h[b] = np.maximum(t1, t2) * .0004 * weave + (slub - .5) * .0022; return p, fold
    if is_('back').any():
        b = is_('back'); p, fold = cloth_(b, (.040, .052, .080), (.070, .088, .120), (.20, .215, .235)); w = M.mask[b][:, 0]; k = np.sin((p[:, 0] + p[:, 2]) * 260) * np.sin((p[:, 0] - p[:, 2]) * 260); stripe = smooth(.55, .75, np.sin((p[:, 2] - np.abs(p[:, 0]) * 1.32) * 62) * .5 + .5); g = fbm(p, 7, 33); sc = lerp(V(.150, .118, .082), V(.255, .205, .145), g[:, None]); sc = lerp(sc, V(.150, .036, .020), (stripe * .85)[:, None]); sc *= lerp(.14, 1.25, smooth(-.7, .5, wide[b] * .6 + mid[b] * .6))[:, None] * lerp(.70, 1.15, k * .5 + .5)[:, None]; sc = lerp(sc, V(.33, .28, .21), (smooth(.35, .9, mid[b]) * .4)[:, None]); sc = lerp(sc, sc * .45, (smooth(.55, .75, fbm(p, 9, 71, 4)) * .7)[:, None]); col[b] = lerp(col[b], sc, w[:, None]); h[b] = lerp(h[b], k * .0016, w)
    cloth_(is_('slL', 'slR'), (.045, .058, .088), (.080, .100, .135), (.22, .235, .255), seed=3); cloth_(is_('skirt'), (.030, .036, .052), (.062, .072, .092), (.165, .165, .170), seed=5, low=.55)
    b = is_('skirt'); inner = (N[b] * np.stack([P[b][:, 0], 0 * P[b][:, 0], P[b][:, 2] + .165], 1)).sum(1) < -.004; col[b] *= np.where(inner, .30, 1)[:, None]
    b = is_('ker'); p, fold = cloth_(b, (.115, .034, .015), (.190, .062, .024), (.30, .125, .060), seed=9); dots = smooth(.62, .50, cells(p, 34, 5)[0] / .42); col[b] = lerp(col[b], V(.36, .27, .17) * lerp(.2, 1.1, fold)[:, None], (dots * .55)[:, None]); s_ = smooth(.10, .05, np.linalg.norm(p - WICK, axis=1)); col[b] *= (1 - .9 * s_)[:, None]
    b = is_('sack'); p, fold = cloth_(b, (.150, .108, .060), (.250, .185, .108), (.36, .285, .175), weave=2.6, seed=11, low=.0); patch = box(p, (.40, .60, .29), (.055, .050, .05), .004); on = smooth(.004, -.002, patch); col[b] = lerp(col[b], V(.052, .062, .088) * lerp(.4, 1.3, fold)[:, None], on[:, None]); st = np.exp(-((patch + .006) / .003) ** 2) * (np.sin((p[:, 0] + p[:, 1]) * 520) > 0); col[b] = lerp(col[b], V(.40, .33, .22), (st * .8)[:, None]); h[b] += on * .003
    b = is_('ears', 'sheaf'); p = P[b]; g = fbm(p, (60, 60, 60), 3, 3); c = lerp(V(.23, .145, .045), V(.52, .355, .135), g[:, None]) * lerp(.16, 1.2, smooth(-.6, .4, mid[b]))[:, None]; col[b] = c; rough[b] = .72; thin[b] = .30; h[b] = (g - .5) * .002
    if is_('sheaf').any():
        b = is_('sheaf'); c_ = V(0, 1.150, -.045); ax = norm(V(.94, .20, -.26)); v = P[b] - c_; t = v @ ax; r = np.linalg.norm(v - t[:, None] * ax, axis=1); tie = (np.minimum(np.abs(t - .10), np.abs(t + .10)) < .014) & (r > .056); col[b] = np.where(tie[:, None], V(.14, .085, .040) * lerp(.4, 1.2, smooth(-.4, .4, cv[b]))[:, None], col[b])
    b = is_('hat')
    if b.any(): q = wax.turn(P[b], HEAD + V(0, .085, -.045), pitch=8, roll=-7); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); pl = np.sin(r * 420 + a * .5) * .5 + .5; br = np.sin(a * r * 300 + np.floor(r * 420 / 6.283) * 2) * .5 + .5; c = lerp(V(.135, .085, .032), V(.40, .27, .105), (pl * .55 + br * .45)[:, None]) * lerp(.25, 1.15, smooth(-.6, .3, mid[b]))[:, None]; c = lerp(c, c * V(.45, .42, .42), (smooth(.5, .75, fbm(P[b], 7, 15, 3)) * .8)[:, None]); rb = (np.abs(r - .118) < .016) & (np.abs(q[:, 1] - .022) < .024); c = np.where(rb[:, None], V(.030, .034, .048), c); s_ = smooth(.11, .055, np.linalg.norm((P[b] - WICK) * V(1, .5, 1), axis=1)); col[b] = c * (1 - .92 * s_)[:, None]; rough[b] = .8; h[b] = (pl * .5 + br * .5) * .0016; thin[b] = .12
    b = is_('feet'); p = P[b]; g = fbm(p, (20, 60, 20), 3, 3); c = lerp(V(.070, .042, .022), V(.170, .110, .060), g[:, None]) * lerp(.3, 1.2, smooth(-.6, .3, mid[b]))[:, None]; mud = smooth(.09, .02, p[:, 1] + (fbm(p, 24, 6) - .5) * .06); col[b] = lerp(c, V(.050, .031, .019), (mud * .8)[:, None]); rough[b] = .75
    b = is_('wick'); col[b] = V(.012, .010, .009); rough[b] = .95; glow[b] = smooth(WICK[1] + .008, WICK[1] + .028, P[b][:, 1])
    b = is_('candles')
    if b.any(): c, r_, hh, _, g_ = wax_paint(P[b], N[b], cv[b], mid[b], wide[b], ao[b], V(.62, .52, .36), V(.40, .29, .16), V(.10, .055, .025), V(9, 9, 9), .04); tp = looks.tips(STUBS); dd = np.linalg.norm(P[b][:, None] - tp[None], axis=2).min(1); col[b] = lerp(c, V(.02, .015, .012), smooth(.030, .010, dd)[:, None]); rough[b], h[b], thin[b] = r_, hh, .5; glow[b] = smooth(.014, .004, dd) * .9
    col = col * lerp(.60, 1.12, smooth(-.5, .8, up))[:, None]; return dict(colour=np.clip(col, 0, .85), rough=np.clip(rough, .08, 1), metal=metal, glow=glow, thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.6, 1, smooth(-.7, .1, wide)), 0, 1))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('stuck', .4), ('hit', .4), ('attack', .3), ('attack', .55), ('attack2', .5), ('rise', .5), ('sit', .5), ('death', 1)]
if __name__ == '__main__': run(NAME, OLD, T, make, clay, paint, WEIGHTS, SHOTS, tall=1.5, extras=extras, part=PART, loose=loose)
