"""The Tollman: the ringer who wears the bell that was cut down on him.   python3 tools/art/hi/tollman.py [sculpt [piece,piece]|grey|bake|paint|film|all]

Cast bronze over a drowned giant: the bell with its bands, letters, crack and the hole he looks out of; wax from the candle somebody set on the
crown; the clapper for a club. Pieces are kept in /tmp/hi_tollman, as in chandler.py."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, tube_sheet, mirrored, tone, frame, fitted, split, WAX, IRON
NAME = 'tollman'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; UP = V(0, 1, 0); WD = norm(V(-.12, -.70, -.62)); MID = V(0, 0, -.05)

# ------------------------------------------------------------------------------------------------ the bell
PY = np.array([1.30, 1.335, 1.37, 1.42, 1.52, 1.62, 1.74, 1.98, 2.22, 2.44, 2.55, 2.63, 2.675, 2.70]); PR = np.array([.800, .806, .796, .755, .690, .632, .580, .505, .463, .437, .405, .335, .24, .10])
def around(p): q = p - MID; return np.linalg.norm(q[:, [0, 2]], axis=1), np.arctan2(q[:, 0], q[:, 2])
def shell(p, out=0.0):
    r, a = around(p); y = p[:, 1]; dent = .016 * (fbm(p, 2.6, 3, 2) - .5) * 2 + .020 * np.exp(-((a + 1.9) ** 2 + ((y - 2.05) * 3) ** 2) / .10); R = np.interp(y, PY, PR) + out - dent * smooth(2.6, 2.4, y); slope = np.interp(y, [1.40, 1.55, 1.8, 2.4, 2.55, 2.62, 2.68], [.72, .82, .95, .99, .80, .52, .30]); return np.maximum((r - R) * slope, y - 2.705 - out)
BANDS = [(1.355, .010, .012), (1.445, .012, .013), (1.605, .013, .014), (1.655, .009, .010), (2.275, .009, .010), (2.315, .014, .015), (2.455, .014, .015), (2.495, .008, .009), (1.90, .008, .008)]
def gap(p):
    """Where it broke: a ragged hole over his face, and a crack from there down to the lip. Below nought: gone."""
    e = (fbm(p, 6.5, 8, 3) - .5) * .13 + (np.abs(noise(p, 13, 4) - .5)) * .05; a = ball(p, (.015, 2.13, .50), (.250, .320, .36)) + e; b = np.maximum(np.abs(p[:, 0] - .10 - .075 * np.sin(p[:, 1] * 13) - .05 * np.sin(p[:, 1] * 31) - (1.9 - p[:, 1]) * .12) - .004 - .040 * smooth(1.55, 1.95, p[:, 1]) - .034 * smooth(1.46, 1.30, p[:, 1]) - .008 * noise(p, 30, 2), -p[:, 2]); return np.minimum(a, np.maximum(b, p[:, 1] - 2.0))
def bites(p): return np.minimum(ball(p, (-.46, 1.27, .60), (.13, .105, .20)), ball(p, (.42, 1.27, -.66), (.17, .12, .20))) + (fbm(p, 9, 5, 2) - .5) * .07
def arm_holes(p): s = mirrored(p); return np.minimum(ball(s, (.70, 1.84, .0), (.33, .335, .235)), ball(s, (.76, 1.50, .04), (.18, .31, .19))) + (fbm(p, 8, 6, 2) - .5) * .05
def letters(p):
    """A row of raised signs between two bands, in no alphabet: 0..1."""
    r, a = around(p); n = 26; u = (a / (2 * np.pi) + .5) * n; k = np.floor(u); x = (u - k - .5) * 1.25; y = (p[:, 1] - 2.385) / .052; h = lambda s: sign(k, s); d = np.minimum(np.abs(x + .28), np.where(h(1) > .35, np.abs(x - .28), 9)); d = np.where(np.abs(y) < 1, d, 9)
    d = np.minimum(d, np.where(h(2) > .4, np.maximum(np.abs(y - .85 + 1.7 * (h(3) > .5) * 0) * .32, np.abs(x) - .28), 9)); d = np.minimum(d, np.where(h(4) > .5, np.maximum(np.abs(y + (x * 2.4) * np.sign(h(5) - .5)) * .28, np.abs(x) - .28), 9)); d = np.minimum(d, np.where(h(6) > .6, np.maximum(np.abs(y) * .32, np.abs(x) - .28), 9)); return smooth(.115, .055, d) * (np.abs(y) < 1.05) * (h(7) > .08)
def sign(k, s): v = np.sin(k * 127.1 + s * 311.7) * 43758.5453; return v - np.floor(v)
def cast(p):
    d = shell(p); y = p[:, 1]
    for yy, w, h in BANDS: d = d - h * np.exp(-((y - yy) / w) ** 2 * .9)
    d = d - .013 * letters(p); r, a = around(p); d = d - .012 * smooth(.62, .85, np.sin(a * 16) * .5 + .5) * smooth(2.10, 2.13, y) * smooth(2.265, 2.24, y) * smooth(2.10, 2.24, y + .05 * np.cos(a * 16))      # a frieze of hanging tongues under the upper band
    return smax(np.abs(d + .030) - .030, 1.305 - y, .012)
def crown_iron(p):
    s = mirrored(p); d = path(s, [(.150, 2.66, -.05), (.165, 2.77, -.05), (.12, 2.825, -.05), (.06, 2.835, -.05)], [.040, .038, .038, .036], .02); q = np.stack([np.abs(p[:, 2] + .05), p[:, 1], p[:, 0] - 0], 1); return smin(d, path(q, [(.150, 2.66, 0), (.165, 2.75, 0), (.11, 2.80, 0), (.0, 2.80, 0)], [.036, .034, .034, .032], .02), .02)
def bell_iron(p):
    d = smin(cast(p), crown_iron(p), .02); d = smax(d, -gap(p), .008); d = smax(d, -bites(p), .010); return smax(d, -arm_holes(p), .012)
CANDLE = V(.0, 2.885, -.06)
def candle(p):
    return smin(limb(p, (0, 2.62, -.05), (0, 2.78, -.055), .165, .115), limb(p, (0, 2.74, -.055), CANDLE - V(0, .01, 0), .105, .082), .05)
def make_bell():
    outer = lambda p: smin(smax(smax(shell(p, .008), -gap(p), .02), -arm_holes(p), .02), candle(p), .08); solid = lambda p: smin(np.maximum(shell(p, .010), 1.30 - p[:, 1]), candle(p), .10); rs = np.random.default_rng(3)
    def fall(a, r, y): P = np.stack([np.sin(a) * r, y, -.05 + np.cos(a) * r], 1).astype(np.float32); [np.copyto(P, P - wax.grad(solid, P) * np.clip(solid(P), -.04, .04)[:, None] * .8) for _ in range(30)]; return P
    a = np.array([40, 63, 121, 134, 183, 214, 226, 287, 299]) * np.pi / 180; A = wax.run_down(solid, fall(a, .235, np.full(len(a), 2.70)), length=1.00, r0=.043, r1=.016, seed=6, step=.010, hang=.12, lift=.15); b = np.array([.35, 1.7, 2.45, 3.5, 4.4, 5.35]); B = wax.run_down(solid, fall(b, .36, np.full(6, 2.62)), length=.42, r0=.028, r1=.016, seed=14, step=.009, hang=.12, lift=.15)
    c = np.array([18, 48, 130, 158, 183, 205, 228, 300, 338]) * np.pi / 180; C = wax.run_down(solid, fall(c, .74, np.full(9, 1.44)), length=.12, r0=.028, r1=.014, seed=5, step=.008, hang=.24, lift=.2); thinner = lambda x, a, b: x[1] * np.where(x[2] < 1, lerp(a, b, sat(x[2]) ** .7), b * lerp(1.0, 1.35, sat(x[2] - 1))) * (.50 + .95 * noise(x[0] * [1, .25, 1], 6, 4)) * lerp(.35, 1, smooth(0, .22, x[2])); P = np.concatenate([A[0], B[0], C[0]]); R = np.concatenate([thinner(A, 1.05, .46), thinner(B, 1.05, .5), thinner(C, .85, .60)]); far = np.minimum(gap(P), arm_holes(P)) > -.02; W = wax.Beads(P[far], R[far], .016)
    def sheet(p): r, an = around(p); low = 2.53 + .120 * np.sin(an * 2 + 2.6) + .070 * np.sin(an * 5 + 1) + .03 * np.sin(an * 11 + 1); return shell(p, .046 * smooth(0, .10, p[:, 1] - low + .02) + .030 * (fbm(p, 7, 3, 2) - .5) * smooth(2.5, 2.6, p[:, 1]) - .035 * smooth(0, .07, low - .02 - p[:, 1]) - .004)
    def poured(p):
        d = smin(smin(W(p), candle(p), .030), smax(smax(sheet(p), -shell(p) - .02, .01), -gap(p), .02), .030); r, an = around(p); d = smax(d, p[:, 1] - CANDLE[1] - .012 * np.sin(an * 2 + .6) - .007 * np.sin(an * 5), .010); return smax(d, -ball(p, CANDLE + V(0, .008, 0), (.062, .040, .062)), .010)
    iron = lambda p: bell_iron(p); v, f = biggest(*sculpt(lambda p: smin(iron(p), poured(p), .008), (-.92, 1.05, -.98), (.92, 3.02, .90), .0075)); q = v.astype(np.float32); i, w = iron(q), poured(q); r, an = around(q); inner = smooth(-.018, -.040, shell(q)); m = np.stack([smooth(.007, .0, w) * smooth(-.012, .0, i), letters(q) * (np.abs(shell(q)) < .03), inner, smooth(.05, .0, np.minimum(np.minimum(np.abs(gap(q)), np.abs(bites(q))), np.abs(arm_holes(q))))], 1); return Piece(v, f, 'bell', ['chest'], m, 4000, 1.05)

# ------------------------------------------------------------------------------------------------ the man
HEAD = (.015, 2.170, .345); PITCH = -8; ROLL = -7; BIG = 2.15
def head(p): d, k = wax.skull(wax.turn(p, HEAD, pitch=PITCH, roll=ROLL) / BIG, mouth=.030, gaunt=1.1); return d * BIG, k
def make_head():
    L = []; rs = np.random.default_rng(4)
    for k in range(7): x = (k - 3) / 3; a = abs(x); r = lerp(.036, .022, a) * rs.uniform(.65, 1.2); z = .530 - .06 * a ** 2; e = 1.55 + .20 * a + rs.uniform(-.09, .14); L.append([(.03 + x * .125, 2.02 + .05 * a, z - .03, r * .8), (.03 + x * .135, 1.93, z + .02, r), (.03 + x * .12, 1.80, z + .055, r * .9), (.03 + x * .10, lerp(1.8, e, .6), z + .085, r * .6), (.03 + x * .10, e, z + .10, r * .42), (.03 + x * .10, e - .02, z + .10, r * .75)])
    for s in (-1, 1): L.append([(HEAD[0] + s * .05, 2.245, .545, .014), (HEAD[0] + s * .130, 2.215, .490, .018), (HEAD[0] + s * .168, 2.11, .43, .014), (HEAD[0] + s * .168, 2.03, .42, .010)])
    B = wax.Beads(*strands(L), .008); neck = lambda p: smin(limb(p, (0, 1.90, .02), (.01, 2.08, .20), .150, .115), limb(mirrored(p), (.06, 1.92, .12), (.08, 2.10, .24), .035, .03), .03)
    fl = lambda p: smin(smin(head(p)[0], neck(p), .05), ball(p, (.015, 2.31, .29), (.17, .10, .18)), .04); v, f = biggest(*sculpt(lambda p: smin(fl(p), B(p), .010), (-.25, 1.45, -.12), (.30, 2.50, .74), .0052)); q = v.astype(np.float32); m = np.stack([smooth(.008, 0, B(q)), head(q)[1], smooth(2.20, 2.34, q[:, 1]), 0 * q[:, 0]], 1); p = Piece(v, f, 'head', None, m, 1900, 1.45); p.weights = W['head']; return p
def torso(p): return smin(ball(p, (0, 1.70, -.05), (.40, .42, .27)), limb(p, (0, 1.45, -.04), (0, 1.10, -.03), .30, .30), .1)
def make_torso(): v, f = sculpt(lambda p: smax(torso(p), p[:, 1] - 2.0, .02), (-.5, 1.02, -.45), (.5, 2.1, .4), .013); p = Piece(v, f, 'torso', None, None, 220, .4); p.weights = W['torso']; return p
def flesh(p, s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; o = V(1 if s == 'L' else -1, 0, 0); m = lambda t, a, b: lerp(a, b, t)
    d = ball(p, A + V(0, .02, 0) + o * .035, (.175, .185, .175)); d = smin(d, limb(p, A, B, .135, .105), .05); d = smin(d, ball(p, m(.48, A, B) + V(0, .01, .055), (.105, .165, .100)), .035); d = smin(d, ball(p, m(.55, A, B) - V(0, 0, .065), (.100, .175, .085)), .035); d = smin(d, ball(p, B + V(0, -.01, -.045), .085), .03)
    d = smin(d, limb(p, B, m(.42, B, C), .108, .122), .035); d = smin(d, limb(p, m(.42, B, C), C, .120, .080), .04); d = smin(d, limb(p, m(.1, B, C) + o * .055, m(.75, B, C) + o * .035, .050, .032), .03); return d
def grip(s, at, along, k): R = frame(along, V(0, -.25, .97)); o = np.asarray(at, float) - R @ (V(.002, -.092, -.026) * k * [(1 if s == 'R' else -1), 1, 1]); return lambda p: wax.fingers(((p - o.astype(np.float32)) @ R.astype(np.float32)) / k * V(1 if (np.linalg.det(R) > 0) == (s == 'R') else -1, 1, 1), spread=.4, curl=(60, 72, 50), long=1.05, thin=1.25) * k
def make_arm(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; hd = grip(s, J['weapon'], WD, 2.35) if s == 'R' else grip(s, C + V(.0, -.06, .06), V(.1, 1, -.05), 2.30); o = V(1 if s == 'L' else -1, 0, 0); f_ = lambda p: smin(flesh(p, s), hd(p), .035); rs = np.random.default_rng(5 if s == 'L' else 9)
    n = 8; t = rs.uniform(-.1, .6, n); st = np.array([A + (B - A) * x + UP * .22 + o * rs.uniform(-.10, .14) + V(0, 0, rs.uniform(-.12, .14)) for x in t]).astype(np.float32); st = np.concatenate([st, np.array([B + (C - B) * x + UP * .16 + o * rs.uniform(-.07, .07) for x in rs.uniform(.1, .8, 3)])]).astype(np.float32)
    for _ in range(40): st -= wax.grad(lambda q: flesh(q, s), st) * np.clip(flesh(st, s), -.03, .03)[:, None] * .8
    P, R, _t = wax.run_down(lambda q: flesh(q, s), st, length=.40, r0=.024, r1=.011, seed=21, step=.009, hang=.16, lift=.15); D = wax.Beads(P, R, .012); over = lambda p: smin(flesh(p, s) - .016 * smooth(-.02, .05, p[:, 1] - A[1] + (fbm(p, 9, 3, 2) - .5) * .25 + .03), hd(p), .035)
    lo, hi_ = np.minimum(np.minimum(A, B), C) - .27, np.maximum(np.maximum(A, B), C) + .27; v, f = biggest(*sculpt(lambda p: smin(over(p), D(p), .012), lo, hi_, .0058)); q = v.astype(np.float32); m = np.stack([np.maximum(smooth(.010, .001, D(q)), smooth(.004, .013, flesh(q, s) + 0) * (q[:, 1] > A[1] + .02) * (hd(q) > .01)), smooth(.03, 0, hd(q)), 0 * q[:, 0], 0 * q[:, 0]], 1); p = Piece(v, f, 'arm' + s, None, m, 1500, 1.0); p.weights = W['arm' + s]; return p
def make_rope():
    """What is left of the bell rope: seven turns round his arm, and the rest hangs."""
    B, C = J['foreL'], J['handL']; ax = norm(C - B); x = norm(np.cross(ax, UP)); y = np.cross(x, ax); t = np.linspace(0, 1, 330); r = .128 + .010 * np.sin(t * 50); L = B + np.outer(.10 + .235 * t, ax) + np.outer(np.cos(t * 2 * np.pi * 6.5) * r, x) + np.outer(np.sin(t * 2 * np.pi * 6.5) * r, y); return _cord([L], .021, 'coil', ['foreL'], 720)
def _cord(lines, r, tag, bones, tris):
    P, Q = [], []
    for l in lines:
        l = np.asarray(l, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; t = np.arange(0, s[-1], .007); c = np.stack([np.interp(t, s, l[:, k]) for k in range(3)], 1); d = norm(np.gradient(c, axis=0)); u = norm(np.cross(d, V(.31, .22, .9))); w = np.cross(d, u)
        for k in range(3): g = t * 34 + k * 2.0944; P.append(c + (u * np.cos(g)[:, None] + w * np.sin(g)[:, None]) * r * .52)
    B = wax.Beads(np.concatenate(P), np.full(sum(map(len, P)), r * .60), .0025); a = np.concatenate(P); v, f = biggest(*sculpt(B, a.min(0) - .05, a.max(0) + .05, .0052), 8, 400); return Piece(v, f, tag, bones, None, tris, 1.0)
def make_hang():
    a, b = J['rope1'], J['rope2']; l = [a + V(-.02, .10, .04), a, a * .5 + b * .5, b, b - UP * .20, b - UP * .34]; p = _cord([l], .030, 'hang', None, 300); e = b - UP * .36; fray = wax.Beads(*strands([[(*(e + UP * .06), .024), (*(e + V(np.cos(q) * .022, -.05, np.sin(q) * .022)), .014), (*(e + V(np.cos(q) * .055, -.15 - .02 * (k % 3), np.sin(q) * .055)), .005)] for k, q in enumerate(np.linspace(0, 2 * np.pi, 8)[:-1])]), .004); v, f = sculpt(lambda q: np.minimum(fray(q), torus(q, e + UP * .055, .026, .016)), e - .2, e + .12, .0048); v, f = np.concatenate([p.v, v]), np.concatenate([p.f, f + len(p.v)]); p = Piece(v, f, 'hang', None, None, 480, .9); p.weights = W['hang']; return p
def torus(p, c, R, r): q = p - V(*c); return np.linalg.norm(np.stack([np.linalg.norm(q[:, [0, 2]], axis=1) - R, q[:, 1]], 1), axis=1) - r

def make_coat():
    n, m = 150, 56; th = np.arange(n) / n * 2 * np.pi; rs = np.random.default_rng(6); ph = np.cumsum(rs.uniform(.6, 1.4, 10)); ph = ph / ph[-1] * 2 * np.pi; fold = np.interp(th, np.r_[0, ph], np.arange(11)) * 2 * np.pi; rings = []
    for i in range(m): t = i / (m - 1); r = .335 + .20 * t + (.02 + .075 * t) * np.sin(fold) + .012 * t * np.sin(fold * 2.4); rings.append(np.stack([np.sin(th) * r * 1.15, np.full(n, lerp(1.30, .42, t)), np.cos(th) * r * .97 - .03], 1))
    v, q = tube_sheet(rings); q = q[:, ::-1]; pin = np.where(np.repeat(np.arange(m), n) < 2, 1., 0.); body = sculpt(lambda p: np.minimum(limb(p, (0, 1.32, -.03), (0, 1.0, -.03), .30, .33), np.minimum(limb(mirrored(p), J['legL'], J['shinL'], .20, .175), limb(mirrored(p), J['shinL'], J['footL'], .175, .16))), (-.6, .05, -.5), (.6, 1.5, .5), .022); v = drape(v, q, pin, [body], frames=30, bend=.8, stiffness=6, mass=.6); v, f = finer(v, q, 1); an = np.arctan2(v[:, 0], v[:, 2] + .03); c = np.stack([np.sin(an) * 2, np.cos(an) * 2, 0 * an], 1)
    hem = .47 + .30 * smooth(.42, .72, fbm(c, 2.6, 4, 3)) + .10 * (ridge(c, 5, 6, 2) - .5); hole = fbm(v, 7, 21, 3) > .70; gone = (v[:, 1] < hem) | (hole & (v[:, 1] < 1.0)); f = f[~gone[f].any(1)]; f = biggest(v, f, 1, 3000); v, f = f; np.savez(f'{T}/coat_sheet.npz', v=v, f=f); vv, ff = biggest(*thick(v, f, .018, .0062), 1, 3000); p = Piece(vv, ff, 'coat', None, None, 1020, .7); p.weights = W['coat']; return p
def make_leg(s):
    A, B, C = J['leg' + s], J['shin' + s], J['foot' + s]; o = V(1 if s == 'L' else -1, 0, 0)
    def cloth(p): d = smin(limb(p, A, B, .175, .145), limb(p, B, C + UP * .10, .142, .125), .05); y = p[:, 1]; d = d - .012 * np.sin(y * 52 + 3 * np.sin(np.arctan2(p[:, 0] - B[0], p[:, 2]) + 1) + 4 * noise(p, 4, 3)) * smooth(.95, .75, y) - .014 * (fbm(p, 9, 5) - .5); return smax(d, .235 + .05 * (fbm(p, 12, 6, 2) - .5) - y, .012)
    def foot(p):
        d = smin(limb(p, C + UP * .16, C + UP * .02, .100, .095), ball(p, C + V(0, -.07, -.035), (.100, .075, .110)), .04); d = smin(d, limb(p, C + V(0, -.03, .02) + o * .005, C + V(0, -.085, .17) + o * .015, .098, .068), .04)
        for i in range(5): x = (i - 2) * .043; l = .285 - .018 * (i if s == 'L' else 4 - i) + (.02 if i == (0 if s == 'L' else 4) else 0); d = smin(d, limb(p, C + V(x * .85, -.095, .17) + o * .015, C + V(x * 1.2, -.108, l) + o * .02, .036, .031 if i != (0 if s == 'L' else 4) else .038), .014)
        return smax(d, .003 - p[:, 1], .006)
    pool = lambda p: smax(np.linalg.norm((p - C - V(0, -.13, .06)) * V(1, 1, .72), axis=1) - .175 - .06 * (noise(p, 11, 5) - .5), p[:, 1] - .024 - .02 * noise(p, 14, 8), .012); v, f = biggest(*sculpt(lambda p: smin(np.minimum(cloth(p), foot(p)), smax(pool(p), .003 - p[:, 1], .004), .012), C + V(-.27, -.16, -.27), np.maximum(A, C) + V(.27, .24, .40), .0066)); q = v.astype(np.float32); m = np.stack([smooth(.006, 0, pool(q)), (foot(q) < cloth(q)) * 1., 0 * q[:, 0], 0 * q[:, 0]], 1); p = Piece(v, f, 'leg' + s, None, m, 950, .85); p.weights = W['leg' + s]; return p
def make_belt():
    def d(p):
        an = np.arctan2(p[:, 0] / .40, (p[:, 2] + .03) / .34); y = 1.195 + .016 * np.sin(an * 2); r = np.linalg.norm(np.stack([p[:, 0] / .405, (p[:, 2] + .03) / .345], 1), axis=1); s = np.maximum(np.abs(r - 1) * .36 - .016, np.abs(p[:, 1] - y) - .062) - .006; k = np.round(an / .26) * .26; stud = np.linalg.norm(p - np.stack([np.sin(k) * .428, y, np.cos(k) * .368 - .03], 1), axis=1) - .020; b = smax(np.abs(box(p, (.03, 1.195, .34), (.075, .085, .02), .012)) - .012, np.abs(p[:, 2] - .345) - .022, .004); return np.minimum(np.minimum(s, stud), b)
    v, f = biggest(*sculpt(d, (-.5, 1.05, -.5), (.5, 1.35, .45), .007)); return Piece(v, f, 'belt', ['hips'], None, 380, .9)
def make_clapper():
    g = J['weapon']; x = norm(np.cross(WD, UP)); y = np.cross(x, WD); S = [-.36, -.22, .50, .74, .84, .90, .97, 1.06, 1.17, 1.26, 1.33, 1.40, 1.52]; R = [.036, .041, .047, .058, .075, .125, .195, .232, .226, .170, .100, .070, .062]
    def loc(p): q = p - g; t = q @ WD; u, w = q @ x, q @ y; return t, u, w, np.hypot(u, w), np.arctan2(u, w)
    def iron(p):
        t, u, w, r, a = loc(p); d = (r - np.interp(t, S, R) + .012 * (fbm(p, 9, 3, 2) - .5) - .004 * np.cos(a * 8) * smooth(.6, .3, t)) * .75; d = smax(d, np.abs(t - .58) - .94, .012); d = d - .009 * np.exp(-((t - .68) / .014) ** 2) - .011 * np.exp(-((t - 1.115) / .030) ** 2) - .008 * np.exp(-((t - 1.36) / .014) ** 2); d = smin(d, np.linalg.norm(np.stack([np.hypot(t + .45, u) - .088, w], 1), axis=1) - .027, .012); return d
    lash = lambda p: (lambda t, u, w, r, a: smax(np.abs(r - .052) - .010 - .007 * np.cos((t * 95 + a)), np.abs(t - .02) - .21, .006))(*loc(p)); rs = np.random.default_rng(3); st = np.array([g + WD * 1.02 + (x * np.cos(q) + y * np.sin(q)) * .24 for q in rs.uniform(0, 6.28, 12)]).astype(np.float32)
    for _ in range(40): st -= wax.grad(iron, st) * np.clip(iron(st), -.03, .03)[:, None] * .8
    P, Q, _t = wax.run_down(iron, st, length=.34, r0=.028, r1=.014, seed=4, step=.008, hang=.05, lift=.2); B = wax.Beads(P, Q, .010); a, b = g - WD * .56, g + WD * 1.55; v, f = biggest(*sculpt(lambda p: smin(np.minimum(iron(p), lash(p)), B(p), .008), np.minimum(a, b) - .27, np.maximum(a, b) + .27, .0062)); q = v.astype(np.float32); m = np.stack([smooth(.007, 0, B(q)), smooth(.004, 0, lash(q)), loc(q)[0], 0 * q[:, 0]], 1); return Piece(v, f, 'clapper', ['weapon'], m, 1350, 1.1)
def make_wick(): v, f = sculpt(lambda p: path(p, [CANDLE - V(0, .03, 0), CANDLE + V(0, .02, 0), CANDLE + V(.010, .065, -.012)], [.013, .012, .009], .004), CANDLE - .08, CANDLE + .10, .0045); return Piece(v, f, 'wick', ['chest'], None, 40, 1)

# ------------------------------------------------------------------------------------------------ bones
two = lambda m: body.two(ID, m)
def w_coat(v): t = smooth(-.20, .20, v[:, 2]); u = 1 - smooth(1.00, 1.18, v[:, 1]); return two({'skirtF': t * u, 'skirtB': (1 - t) * u, 'hips': 1 - u})
def w_arm(s):
    A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; a, b = norm(B - A), norm(C - B)
    def f(v): e = smooth(-.11, .11, (v - B) @ norm(a + b)); h = smooth(-.10, .03, (v - C) @ b); return two({'arm' + s: 1 - e, 'fore' + s: e * (1 - h), 'hand' + s: e * h})
    return f
def w_leg(s): return lambda v: two({'foot' + s: 1 - smooth(.10, .24, v[:, 1]), 'shin' + s: smooth(.10, .24, v[:, 1]) * (1 - smooth(.48, .74, v[:, 1])), 'leg' + s: smooth(.48, .74, v[:, 1])})
W = dict(head=lambda v: two({'head': smooth(1.84, 2.0, v[:, 1]) * smooth(-.02, .16, v[:, 2]), 'neck': .001 + 0 * v[:, 0], 'chest': 1 - smooth(1.84, 2.0, v[:, 1]) * smooth(-.02, .16, v[:, 2])}), torso=lambda v: two({'chest': smooth(1.2, 1.6, v[:, 1]), 'hips': 1 - smooth(1.2, 1.6, v[:, 1])}), armL=w_arm('L'), armR=w_arm('R'), coat=w_coat, legL=w_leg('L'), legR=w_leg('R'), hang=chain(OLD, ['rope1', 'rope2'], lambda v: v[:, 1], [J['rope2'][1] + .12, J['rope2'][1] - .12]))
MAKE = dict(bell=make_bell, wick=make_wick, head=make_head, torso=make_torso, armL=lambda: make_arm('L'), armR=lambda: make_arm('R'), coil=make_rope, hang=make_hang, coat=make_coat, legL=lambda: make_leg('L'), legR=lambda: make_leg('R'), belt=make_belt, clapper=make_clapper)
def put(p): w, p.weights = p.weights, None; pickle.dump(p, open(f'{T}/{p.tag}.pkl', 'wb')); p.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
def pieces():
    out = []
    for k in MAKE:
        p = get(k)
        if k == 'coat': z = np.load(f'{T}/coat_sheet.npz'); out += split(p, (z['v'], z['f']), .4, lambda v: v * [0, 1, 0] - [0, 0, .03])
        else: out.append(p)
    return out

# ------------------------------------------------------------------------------------------------ paint
BRONZE = tone(0, (.0045, .0050, .0050), .35, (.017, .018, .0165), .62, (.046, .043, .034), .85, (.135, .108, .070), 1, (.36, .285, .175))
def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal = np.zeros(n, np.float32); glow = np.zeros(n, np.float32); thin = np.zeros(n, np.float32); h = np.zeros(n, np.float32); cv, wide, broad = curve(M, 3), curve(M, 9), curve(M, 26); up = N[:, 1]
    def waxen(p, i, pale=.0, dirt=0.0): run = fbm(p, (34, 4, 34), 12, 3); big = fbm(p, 3.6, 30, 3); x = .45 + pale + (run - .5) * .42 + (big - .5) * .60 + wide[i] * .34 + cv[i] * .20 + broad[i] * .20 + (up[i] - .3) * .14 - smooth(.8, .25, ao[i]) * .5 - dirt; return WAX(x), lerp(.27, .50, run) + sat(dirt) * .35, (run - .5) * .0030 + (fbm(p, 70, 3, 2) - .5) * .0010
    def mix(i, w, a, b): c, r, hh = a; wc, wr, wh = b; col[i] = lerp(c, wc, w[:, None]); rough[i] = lerp(r, wr, w); h[i] = lerp(hh, wh, w); thin[i] = w * .42
    # --- the bell: bronze gone black, green where water stood, bare on every edge he knocks
    i = is_('bell'); p = P[i]; m = M.mask[i]; r, an = around(p); g = fbm(p, 9, 3, 4); fine = fbm(p, 46, 9, 3); x = .40 + (g - .5) * .55 + (fine - .5) * .35 + cv[i] * .50 + wide[i] * .34 - smooth(.75, .3, ao[i]) * .25 + smooth(1.46, 1.33, p[:, 1]) * .16 + m[:, 1] * .42; c = BRONZE(x - .04); green = smooth(.47, .66, fbm(p, (7, 2.4, 7), 21, 4) + .10 * smooth(.2, -.6, wide[i]) + .10 * smooth(0, .6, up[i])) * smooth(.55, .05, cv[i] + wide[i] * .5); c = lerp(c, lerp(V(.018, .042, .036), V(.070, .125, .100), fine[:, None]), (green * .72)[:, None]); streak = smooth(.55, .75, fbm(p, (26, 1.6, 26), 5, 3)); c = lerp(c, c * V(.40, .36, .34), (streak * .7)[:, None]); bare = m[:, 3] * smooth(.05, .5, cv[i]); c = lerp(c, V(.42, .31, .17), (bare * .75)[:, None])
    scr = smooth(.955, .985, ridge(p @ np.array([[.8, -.6, 0], [.6, .8, 0], [0, 0, 1]], np.float32), (3, 60, 3), 44, 1)) * smooth(.5, .7, fbm(p, 5, 13)); c = lerp(c, V(.23, .18, .11), (scr * .55)[:, None]); c = lerp(c, c * .22, m[:, 2][:, None]); me = (1 - green * .75) * .85; pit = smooth(.64, .78, noise(p, 38, 6)); hh = (fine - .5) * .0045 + (fbm(p, 17, 8, 3) - .5) * .010 - pit * .0030 - scr * .0012
    w = m[:, 0]; mix(i, w, (c, lerp(.36, .74, sat(green + (1 - x) * .5)) + pit * .1, hh), waxen(p, i, pale=.06 * smooth(2.4, 2.8, p[:, 1]))); metal[i] = me * (1 - w); s = smooth(.115, .03, np.linalg.norm(p - CANDLE, axis=1) + (noise(p, 22, 3) - .5) * .07); col[i] = lerp(col[i], V(.012, .009, .008), (s * .8)[:, None]); glow[i] = smooth(.062, .036, np.linalg.norm(p - CANDLE - V(0, .012, 0), axis=1)) * .8
    # --- the face in the hole
    i = is_('head'); p = P[i]; m = M.mask[i]; c, r_, hh = waxen(p, i, pale=.04); fr = mirrored(wax.turn(p, HEAD, pitch=PITCH, roll=ROLL) / BIG); eye = smooth(1.25, .55, np.linalg.norm((fr - V(.030, .000, .085)) / V(.027, .021, .05), axis=1)); c = lerp(c, c * V(.78, .50, .40), (smooth(.4, .62, fbm(p, 14, 90)) * .5)[:, None]); neck = smooth(2.02, 1.92, p[:, 1]) * smooth(.42, .33, p[:, 2]); c = lerp(c, c * .30, neck[:, None]); c = lerp(c, V(.007, .004, .003), sat(eye + m[:, 1])[:, None]); col[i] = c; rough[i] = r_; h[i] = hh; thin[i] = .4 * (1 - eye)
    i = is_('torso'); col[i] = V(.014, .011, .011)
    # --- arms: grey drowned skin, wax on it, hands white with it
    for t in 'LR':
        i = is_('arm' + t); p = P[i]; m = M.mask[i]; g = fbm(p, 7, 1); vein = ridge(p, (8, 5, 8), 5, 3); x = .46 + (g - .5) * .7 + wide[i] * .45 + cv[i] * .30 + broad[i] * .3 - smooth(.7, .3, ao[i]) * .35; c = tone(0, (.030, .020, .018), .4, (.105, .078, .066), .7, (.205, .165, .140), 1, (.36, .30, .25))(x); c = lerp(c, V(.050, .034, .050), (smooth(.80, .93, vein) * .6)[:, None]); bru = smooth(.55, .75, fbm(p, 4.5, 66)); c = lerp(c, c * V(.62, .44, .52), (bru * .6)[:, None]); hd = m[:, 1]; c = lerp(c, tone(0, (.055, .030, .020), .5, (.26, .18, .125), 1, (.56, .46, .34))(x), (hd * .75)[:, None]); mix(i, m[:, 0], (c, .58 + 0 * g, (fbm(p, 40, 2, 3) - .5) * .0045 + smooth(.8, .95, vein) * .003), waxen(p, i))
    # --- wool and hide
    def wool(p, i, tn, light=0.0): a = np.arctan2(p[:, 0], p[:, 2] + .03); s1 = fbm(np.stack([a * 22, p[:, 1] * 5, 0 * a], 1), 1.0, 4, 3); s2 = fbm(np.stack([a * 4, p[:, 1] * 52, 0 * a], 1), 1.0, 14, 3); x = .44 + light + (fbm(p, 3.5, 61, 3) - .5) * .45 + (s1 - .5) * .4 + (s2 - .5) * .3 + wide[i] * .36 + broad[i] * .3 + cv[i] * .3 - smooth(.75, .2, ao[i]) * .45; return tn(x), .90 + 0 * x, (s1 + s2 - 1) * .006 + (fbm(p, 15, 8, 3) - .5) * .014
    i = is_('coat'); p = P[i]; c, r_, hh = wool(p, i, tone(0, (.006, .0035, .004), .35, (.030, .016, .017), .7, (.080, .046, .044), 1, (.19, .14, .125))); low = smooth(.95, .50, p[:, 1] + (fbm(p, 5, 7) - .5) * .4); c = lerp(c, V(.060, .046, .034), (low * .55)[:, None]); d = smooth(.62, .66, fbm(p, (13, 3, 13), 71, 3)); mix(i, d * .85, (c, r_, hh), waxen(p, i, dirt=.12)); inn = i.copy(); inn[i] = (N[i] * np.stack([p[:, 0], 0 * p[:, 0], p[:, 2] + .03], 1)).sum(1) < -.08; col[inn] *= .4
    for t in 'LR': i = is_('leg' + t); p = P[i]; m = M.mask[i]; c, r_, hh = wool(p, i, tone(0, (.005, .005, .006), .4, (.024, .023, .025), .7, (.060, .057, .058), 1, (.15, .145, .14))); x = .46 + (fbm(p, 9, 1) - .5) * .8 + wide[i] * .5 + cv[i] * .35; sk = tone(0, (.025, .016, .014), .5, (.13, .098, .080), 1, (.33, .27, .22))(x); c = lerp(c, sk, m[:, 1][:, None]); mud = smooth(.30, .04, p[:, 1] + (fbm(p, 9, 6) - .5) * .2); c = lerp(c, V(.045, .033, .024), (mud * .5)[:, None]); mix(i, m[:, 0], (c, lerp(r_, .62, m[:, 1]), hh * (1 - .7 * m[:, 1])), waxen(p, i, dirt=.16))
    i = is_('coil', 'hang'); p = P[i]; x = .48 + (fbm(p, 22, 2) - .5) * .7 + cv[i] * .5 + wide[i] * .3 - smooth(.7, .3, ao[i]) * .3; col[i] = tone(0, (.022, .014, .008), .5, (.135, .092, .050), 1, (.34, .26, .16))(x); rough[i] = .9; h[i] = (fbm(p, 90, 5, 2) - .5) * .003
    i = is_('belt'); p = P[i]; x = .42 + (fbm(p, 9, 3) - .5) * .7 + wide[i] * .45 + cv[i] * .35; col[i] = tone(0, (.012, .007, .005), .5, (.060, .031, .016), 1, (.24, .15, .085))(x); rough[i] = .5; h[i] = (fbm(p, 24, 3) - .5) * .005
    # --- the clapper: iron, polished where it struck for two hundred years
    i = is_('clapper'); p = P[i]; m = M.mask[i]; g = fbm(p, 14, 3, 4); x = .42 + (g - .5) * .6 + cv[i] * .5 + wide[i] * .3 + .40 * np.exp(-((m[:, 2] - 1.115) / .075) ** 2) * smooth(.3, .6, fbm(p, 9, 4)); rust = smooth(.50, .70, fbm(p, 8, 21, 4)) * smooth(.75, .45, x); c = lerp(IRON(x), lerp(V(.040, .014, .006), V(.115, .042, .016), g[:, None]), (rust * .75)[:, None]); lash = m[:, 1]; c = lerp(c, tone(0, (.02, .012, .007), .5, (.095, .058, .030), 1, (.26, .18, .10))(.45 + cv[i] * .6 + (g - .5) * .6), lash[:, None]); mix(i, m[:, 0] * smooth(.5, .7, m[:, 2]), (c, lerp(lerp(.60, .28, smooth(.6, 1, x)) + rust * .3, .85, lash), (fbm(p, 30, 9, 3) - .5) * .008), waxen(p, i)); metal[i] = .85 * (1 - rust * .8) * (1 - lash) * (1 - m[:, 0] * smooth(.5, .7, m[:, 2]))
    i = is_('wick'); col[i] = V(.010, .008, .007); glow[i] = smooth(CANDLE[1] + .01, CANDLE[1] + .04, P[i][:, 1])
    crease = smooth(-.55, .0, wide) * smooth(-.8, -.05, cv); col *= lerp(.45, 1, np.maximum(crease, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .12, 1), metal=np.clip(metal, 0, 1), glow=np.clip(glow, 0, 1), thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.72, 1, smooth(-.6, .1, broad)), 0, 1))

CLIPS = [('idle', 0), ('idle', 0, 110), ('idle', 0, 200), ('walk', .2), ('walk', .7), ('run', .2), ('hit', .12), ('alert', .4), ('attack', .4), ('attack', .8), ('attack', .95), ('attack2', .4), ('attack2', .7), ('attack2', .9), ('stuck', .3), ('death', 1.2)]
PART = dict(coil=1, hang=2)
def loose(tag, v): y = v[:, 1]; return dict(coat=.8 * smooth(1.2, .45, y), hang=smooth(1.7, 1.1, y)).get(tag.replace('_in', ''), 0 * y)
if __name__ == '__main__':
    fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=2.9, size=int(os.environ.get('SIZE', 2048)), part=PART, loose=loose, grey=dict(bell=(.20, .24, .22), head=(.6, .55, .45), armL=(.4, .34, .3), armR=(.4, .34, .3), coat=(.16, .1, .1), clapper=(.3, .3, .32), coil=(.45, .33, .2), hang=(.45, .33, .2)))
