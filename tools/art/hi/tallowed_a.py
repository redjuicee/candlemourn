"""The thin one of the Tallowed: somebody who starved, was dipped, and got up. python3 tools/art/hi/tallowed_a.py [sculpt|bake|paint|all]"""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, looks, wax, posed
from pour import Flow, coat, rivers, run, shell, skin_paint, wax_paint
NAME = 'tallowed_a'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
HEAD = V(0, 1.515, .170); PITCH, ROLL, BIG = -34, 9, 1.34          # his chin is up: from above one sees a face and not a crown
RB, RH = .17, .115                                                  # what an angle is worth in metres, round the trunk and round the head
rs = np.random.default_rng(11)
def ang(p, z0): return np.arctan2(p[:, 0], p[:, 2] - z0)

# ------------------------------------------------------------------------------------------------ bone and skin
def trunk(p, bare=1.0):
    """bare: how far the ribs stand out; under thick wax they do not show."""
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = ball(p, (0, 1.160, -.080), (.146, .200, .116)); d = smin(d, ball(p, (0, 1.275, -.06), (.170, .062, .084)), .05); d = smin(d, ball(p, (0, .965, -.045), (.080, .12, .060)), .05); d = smin(d, ball(p, (0, .875, -.03), (.135, .085, .098)), .05)
    d = smin(d, limb(s, (.02, 1.318, .040), (.186, 1.322, .005), .018, .024), .020)
    d = smin(d, limb(s, (.050, 1.28, -.178), (.128, 1.12, -.172), .026, .016), .026)                                             # shoulder blades
    a = p[:, 1] - np.abs(p[:, 0]) * .50 + (p[:, 2] + .07) * .40; rib = np.sin(a * 2 * np.pi / .052); d = d - .0135 * bare * (smooth(-.4, .9, rib) - .55) * smooth(.985, 1.04, p[:, 1]) * smooth(1.30, 1.25, p[:, 1]) * smooth(.012, .05, np.abs(p[:, 0]))
    d = smax(d, -ball(p, (0, .985, .055), (.075, .075, .050)), .04)                                                              # the belly has fallen in
    for k in range(10): t = k / 9; d = smin(d, ball(p, (0, lerp(.93, 1.36, t), lerp(-.128, -.075, t) - .070 * np.sin(np.pi * (.12 + t * .74))), (.017, .014, .021)), .010)
    return d
def armL(p):
    A, B, C = J['armL'], J['foreL'], J['handL']; d = smin(ball(p, A + V(.006, .006, 0), (.046, .044, .042)), limb(p, A, B, .034, .026), .02); d = smin(d, ball(p, lerp(A, B, .42) + V(0, 0, .012), (.030, .062, .030)), .02); d = smin(d, ball(p, B, .036), .012); d = smin(d, limb(p, B, lerp(B, C, .45), .030, .029), .012); return smin(d, limb(p, lerp(B, C, .45), C, .028, .020), .02)
def handL(p): return wax.fingers(wax.turn(p, J['handL'] + V(.02, 0, -.005), pitch=-70, yaw=35, roll=40) / 1.2, long=1.0, thin=1.15, curl=(45, 60, 40)) * 1.2
def head(p):
    """field, dark, in bone"""; d, k = wax.skull(wax.turn(p, HEAD, pitch=PITCH, roll=ROLL) / BIG, mouth=.050, gaunt=1.2); return d * BIG, k
def neck(p):
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); d = limb(p, (0, 1.28, -.045), (0, 1.455, .085), .046, .040); return smin(d, limb(s, (.026, 1.31, .035), (.050, 1.455, .085), .012, .011), .012)
def armR(p):
    A, B, C = J['armR'], J['foreR'], J['handR']; d = smin(ball(p, A + V(-.004, .004, 0), (.045, .044, .042)), limb(p, A, B, .034, .025), .02); d = smin(d, ball(p, lerp(A, B, .42) + V(0, 0, .014), (.030, .065, .031)), .02); d = smin(d, ball(p, B + V(0, 0, -.006), .038), .012); d = smin(d, limb(p, B, lerp(B, C, .4), .029, .030), .012); return smin(d, limb(p, lerp(B, C, .4), C, .029, .022), .02)
FING = [(-.050, .030, .30, 1.0), (-.018, .050, .375, 1.1), (.016, .046, .345, 1.05), (.046, .022, .270, .95)]
def handR(p):
    """Fingers that went on running: four long ones apart from one another, thick at the joints, a drop at each end; a thumb."""
    c = J['handR']; d = smin(limb(p, c + V(0, .03, -.01), c + V(0, -.035, .012), .023, .030), ball(p, c + V(0, -.060, .018), (.050, .046, .024)), .02)
    for dx, dz, l, f in FING:
        f = f * 1.12; l = l * 1.06
        a = c + V(dx * .75, -.075, dz * .6); m = c + V(dx * 1.45, -.075 - l * .36, dz * 1.5); n = c + V(dx * 1.75, -.075 - l * .66, dz * 1.35); e = c + V(dx * 1.7, -l, dz * .9); g = smin(limb(p, a, m, .0125 * f, .0115 * f), limb(p, m, n, .0118 * f, .0095 * f), .004); g = smin(g, limb(p, n, e, .0100 * f, .0062), .005); g = smin(g, ball(p, a, .0165 * f), .006); g = smin(g, ball(p, m, .0165 * f), .008); g = smin(g, ball(p, n, .0135 * f), .007); g = smin(g, ball(p, e, (.0110, .0165, .0110)), .008); d = smin(d, g, .010)
    d = smin(d, smin(limb(p, c + V(.030, -.030, .0), c + V(.074, -.090, .030), .015, .012), limb(p, c + V(.074, -.090, .030), c + V(.078, -.165, .040), .012, .007), .005), .012); return d
def legs(p):
    d = 9.
    for k in 'LR':
        A, B, C = J['leg' + k], J['shin' + k], J['foot' + k]; l = smin(limb(p, A, B, .062, .038), ball(p, B + V(0, 0, .014), (.044, .048, .044)), .02); l = smin(l, limb(p, B, lerp(B, C, .35) + V(0, 0, -.018), .036, .038), .015); l = smin(l, limb(p, lerp(B, C, .35) + V(0, 0, -.014), C, .036, .025), .02); l = smin(l, limb(p, lerp(B, C, .08) + V(0, 0, .02), C + V(0, 0, .015), .015, .013), .01)
        f = smin(ball(p, C + V(0, -.045, -.02), (.032, .040, .042)), limb(p, C + V(0, -.02, .01), C + V(.004, -.062, .125), .033, .023), .02)
        for i in range(5): x = (i - 2) * .0165 * (1 if k == 'L' else -1); f = smin(f, limb(p, C + V(x * .8, -.066, .115), C + V(x * 1.35, -.074, .180 - abs(i - 1) * .010), .0120, .0105), .005)
        d = np.minimum(d, smin(l, f, .015))
    return smax(d, .002 - p[:, 1], .004)

# ------------------------------------------------------------------------------------------------ wax
def mantle():
    """Over the shoulders like a cape that was poured: long on the back and the left, open over the ribs in front, with a plate broken out of the back."""
    f = Flow((-np.pi * RB, np.pi * RB), (.80, 1.46), wrap=True); a = lambda u: u / RB
    f.above(lambda u: 1.175 + .055 * np.cos(a(u)) - .035 * np.sin(a(u)), .018, 11, 4); n = 13; th = np.linspace(-np.pi, np.pi, n, endpoint=False) + rs.uniform(-.13, .13, n); top = 1.19 + .055 * np.cos(th) - .035 * np.sin(th); l = np.where(np.abs(th) < .8, .075, .15) * rs.uniform(.55, 1.6, n); f.runs(th * RB, top, l, rs.uniform(.012, .021, n), seed=3, root=1.7)
    f.hole(-2.75 * RB, 1.165, .088, .105, seed=5).hole(-2.35 * RB, 1.08, .05, .07, seed=6).hole(-.10 * RB, 1.255, .040, .045, seed=8); return f.done()
def hood():
    """Over the skull: from the crown down the brow, one eye behind it, the mouth left open."""
    f = Flow((-np.pi * RH, np.pi * RH), (1.18, 1.78), wrap=True); a = lambda u: np.abs(u / RH); f.above(lambda u: 1.640 - .165 * smooth(.55, 1.25, a(u)), .008, 20, 2)
    f.runs(np.array([-.70, -.10, .56, .92, -1.05]) * RH, [1.62, 1.64, 1.62, 1.56, 1.54], [.075, .035, .215, .12, .13], [.0125, .010, .0150, .013, .013], seed=9, root=1.5, high=.9); return f.done()
def hair():
    """What ran on past the skull and hangs: a curtain from temple to temple, round the back."""
    f = Flow((-np.pi * RH, np.pi * RH), (1.10, 1.70), wrap=True); a = lambda u: np.abs(u / RH); f.on |= (f.Y > 1.435 - .03 * np.cos(f.U / RH * 2)) & (a(f.U) > .92)
    th = np.array([1.02, 1.42, 1.80, 2.25, 2.68, 3.10, -2.70, -2.25, -1.78, -1.38, -1.00]); f.runs(th * RH, np.array([1.56, 1.52, 1.60, 1.54, 1.61, 1.58, 1.60, 1.53, 1.60, 1.53, 1.56]), [.36, .225, .375, .22, .35, .25, .35, .225, .39, .25, .315], [.0165, .0135, .0185, .014, .018, .0155, .0175, .0135, .0190, .014, .016], seed=21, root=.7, high=.85, sway=.014)
    f.hole(1.6 * RH, 1.455, .014, .024).hole(-2.0 * RH, 1.450, .012, .022).hole(2.9 * RH, 1.46, .012, .018); f.on &= f.Y < 1.62; return f.done()
M_, H_, C_ = mantle(), hood(), hair()
def torsoF(p):
    skin = smin(trunk(p), armL(p), .025); sd, r = M_.at(ang(p, -.07) * RB, p[:, 1]); big = noise(np.stack([ang(p, -.07) * 3.2, p[:, 1] * 2.2, 0 * p[:, 0]], 1), 1.0, 8); w = coat(sd, np.maximum(r, rivers(p, .014, 15, 2.4, 4)), .0125 * lerp(.8, 1.25, big), .020, .5); return np.where(sd > -.004, np.minimum(skin, smin(trunk(p, .0), armL(p), .03) - .006 - w), skin), sd
def frame_(p): return wax.turn(p, HEAD, roll=ROLL * .5)
def hairF(p):
    q = frame_(p); a = np.arctan2(q[:, 0], q[:, 2] + .02); y = p[:, 1]; sd, r = C_.at(a * RH, y); R = .092 + .046 * smooth(1.60, 1.42, y) - .018 * smooth(1.40, 1.20, y) + .018 * smooth(1.6, 2.6, np.abs(a)); return shell(np.hypot(q[:, 0] * 1.03, (q[:, 2] + .02) * .93) - R, sd, r, .0042)
def headF(p):
    b, k = head(p); b = smin(b, neck(p), .020); q = frame_(p); sd, r = H_.at(np.arctan2(q[:, 0], q[:, 2] + .01) * RH, p[:, 1]); d = b - coat(sd, np.maximum(r, rivers(p, .010, 20, 3.5, 6)), .012, .013, .5)
    top = V(.010, 1.655, .172); d = smin(d, ball(p, top - V(0, .034, .012), (.054, .036, .050)), .035); d = smax(d, -ball(p, top + V(0, .022, 0), (.026, .024, .026)), .010)      # the pool round the wick
    return smin(d, hairF(p), .022), sd, k
def armF(p):
    """The other arm: a sleeve of wax from the shoulder, a bare elbow, and wax again over wrist and fingers."""
    s = armR(p); h = handR(p); y = p[:, 1]; c = np.stack([np.interp(y, [.73, 1.0, 1.27], [-.26, -.25, -.17]), np.interp(y, [.73, 1.0, 1.27], [.10, -.01, .02])], 1); a = np.arctan2(p[:, 0] - c[:, 0], p[:, 2] - c[:, 1]); sd, r = A_.at(a * .04, y); return smin(s - coat(sd, r, .0125, .013, .5), h, .014), np.maximum(sd, smooth(.70, .66, y) * .02)
def sleeve():
    f = Flow((-np.pi * .04, np.pi * .04), (.55, 1.42), wrap=True); f.above(lambda u: 1.165, .02, 24, 3).runs([-.095, -.03, .035, .09], [1.17] * 4, [.09, .20, .11, .16], [.0125, .0145, .012, .013], seed=4, root=1.4, high=.9); low = f.Y < .765 + f._wob(30, 7) * .05; f.on |= low; f.runs([-.06, .05], [.90, .86], [.12, .10], [.010, .011], seed=6, root=.4); return f.done()
A_ = sleeve()
def fringe():
    """Drops that let go of the mantle's edge and of the arm, in the air."""
    d = [((.205, 1.00, .075), .15, .0135), ((.165, .985, .135), .095, .011), ((.12, .985, .19), .13, .012), ((-.12, 1.02, -.17), .10, .013), ((.10, 1.0, -.165), .13, .014), ((.03, .985, -.185), .08, .012)]
    def f(p):
        o = 9.
        for (x, y, z), l, r in d: g = smin(limb(p, (x, y + .04, z), (x, y - l * .5, z), r * 1.5, r * .72), limb(p, (x, y - l * .5, z), (x, y - l, z), r * .72, r * .62), .004); o = np.minimum(o, smin(g, ball(p, (x, y - l, z), (r, r * 1.4, r)), .006))
        return o
    return f
FR = fringe()
PAN = V(.030, 1.030, .300)
def panF(p):
    q = wax.turn(p, PAN, pitch=8, roll=-6); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; d = np.hypot(np.maximum(r - .078, 0), np.maximum(np.abs(y - .030 * smooth(.055, .080, r)) - .0045, 0)) - .003; ring = np.hypot(np.hypot(q[:, 0] - .098, q[:, 1] - .012) - .022, q[:, 2]) - .0062; return np.minimum(d, ring)
def stubF(p): q = wax.turn(p, PAN, pitch=8, roll=-6); d = limb(q, (0, .0, 0), (.003, .060, .0), .033, .026); d = smin(d, ball(q, (.012, .006, .006), (.050, .013, .046)), .015); d = smax(d, -ball(q, (.003, .088, 0), (.018, .016, .018)), .006); return smin(d, limb(q, (.022, .055, .012), (.030, .014, .018), .009, .012), .008)

def skirt():
    """Heavy wool with deep folds that swings out from the hips; its hem has gone in tongues."""
    n, m = 420, 170; th = (np.arange(n) / n * 2 * np.pi)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(.985, .115, t); q = np.stack([np.sin(th) * 2.0 + 0 * t, np.cos(th) * 2.0 + 0 * t, 0 * th + t * .55], -1); big = noise(q, 1.35, 31) * 1.0 + noise(q, 2.6, 32) * .55; big = (big - big.mean()) / big.std(); ph = th * 9 + 2.0 * noise(q, 1.0, 35) * 2; f = np.cos(ph); f = f * (.55 + .9 * noise(q, 1.7, 36)) + .35 * np.cos(ph * 2.3 + 4 * noise(q, 1.2, 37)) * smooth(.15, .7, t); fold = np.sign(f) * np.abs(f) ** .75
    r = lerp(.118, .222, smooth(0, .22, t) * .34 + t * .66) + (.004 + .033 * smooth(.02, .6, t)) * fold + .020 * big * smooth(.1, .8, t); r = r + .010 * np.exp(-((t - .045) / .030) ** 2); x = np.sin(th) * r * 1.04; z = np.cos(th) * r * .92 - .032 - .030 * t * np.maximum(0, -np.cos(th)); v = np.stack([x, y + 0 * th, z], -1).reshape(-1, 3)
    quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]; u = np.stack([np.sin(th) + 0 * t, np.cos(th) + 0 * t, 0 * (t + th)], -1).reshape(-1, 3); a = np.repeat(np.arctan2(np.sin(th), np.cos(th)), m, 0).ravel()
    hem = .275 + .30 * (fbm(u, 2.1, 4, 3) - .35) + .13 * (ridge(u, 5.0, 6, 2) - .6) + .05 * (noise(u, 17, 12) - .5) + .035 * (noise(u, 46, 13) - .5); slit = np.minimum.reduce([np.abs(np.angle(np.exp(1j * (a - c)))) * .24 + .0 - .055 * smooth(h, .16, v[:, 1]) for c, h in ((.35, .74), (-1.25, .60), (2.45, .66), (-2.6, .50))]); hole = np.minimum.reduce([np.linalg.norm((v - V(*c)) / V(r_, r_ * 1.5, r_), axis=1) for c, r_ in (((.20, .50, .14), .035), ((-.14, .42, -.22), .045), ((-.22, .56, .08), .026))]) + .35 * (noise(v, 40, 9) - .5)
    gone = (v[:, 1] < hem) | (slit < .004 * noise(v, 60, 3)) | (hole < 1); f = quads[~gone[quads].any(1)]; f = np.concatenate([f[:, :3], f[:, [0, 2, 3]]]); return thick(v, f, .013, .0048)
def rope_(p):
    y, rx, rz, z0 = .955, .140, .122, -.038; a = np.arctan2(p[:, 0] / rx, (p[:, 2] - z0) / rz); c = np.stack([np.sin(a) * rx, y + .016 * np.sin(a * 2 + 1), np.cos(a) * rz + z0], 1); o = norm(np.stack([np.sin(a), 0 * a, np.cos(a)], 1)); d = 9.
    for k in range(2): g = a * 17 + k * np.pi; d = np.minimum(d, np.linalg.norm(p - c - (o * np.cos(g)[:, None] + V(0, 1, 0) * np.sin(g)[:, None]) * .0095, axis=1) - .0118)
    knot = smin(ball(p, (-.055, .945, .105), (.030, .026, .024)), ball(p, (-.040, .925, .118), .017), .006); ends = np.minimum(wax.rope(p, (-.050, .935, .115), (-.085, .660, .195), .0135, 60), wax.rope(p, (-.030, .935, .118), (-.012, .755, .185), .0135, 60)); return np.minimum(np.minimum(d * .8, knot), ends)

# ------------------------------------------------------------------------------------------------ bones
def by_height(names, stops): return chain(OLD, names, lambda v: v[:, 1], stops)
def two(cols, names):
    w = np.stack(cols, 1); o = np.argsort(-w, 1)[:, :2]; x = np.take_along_axis(w, o, 1); return np.array([OLD.index[n] for n in names])[o], x / np.maximum(x.sum(1, keepdims=True), 1e-9)
def w_trunk(v):
    j, w = by_height(['hips', 'spine', 'chest'], [.88, 1.01, 1.13])(v); p = v.astype(np.float32); arm = (np.minimum(armL(p), handL(p)) < trunk(p)) | (v[:, 0] > .15) | (v[:, 2] > .11); j[arm] = OLD.index['chest']; w[arm] = [1, 0]; return j, w
def w_head(v):
    t = np.clip(((v - [0, 1.28, -.045]) @ np.array([0, .175, .130])) / .0475, 0, 1.4); far = smooth(.052, .075, np.linalg.norm(v - (np.array([0, 1.28, -.045]) + t[:, None] * np.array([0, .175, .130])), axis=1)); t = np.maximum(t, far); return two([smooth(.42, .12, t), smooth(.1, .4, t) * smooth(.95, .6, t), smooth(.55, .9, t)], ['chest', 'neck', 'head'])
def w_arm(v): return by_height(['fingR', 'handR', 'foreR', 'armR'], [.55, .68, .83, 1.09])(v)
def w_skirt(v): t = smooth(-.13, .10, v[:, 2]); u = 1 - smooth(.78, .93, v[:, 1]); return two([1 - u, t * u, (1 - t) * u], ['hips', 'skirtF', 'skirtB'])
WEIGHTS = dict(body=w_trunk, head=w_head, arm=w_arm, skirt=w_skirt)
def one(name): return lambda v: (np.tile([OLD.index[name], 0], (len(v), 1)), np.tile([1., 0.], (len(v), 1)))
WEIGHTS |= dict(rope=one('hips'), pan=one('handL'), stub=one('handL'), wick=one('head'))

def make():
    t0 = time.time(); P = []
    def add(field, lo, hi_, step, tag, tris, density=1.0, mask=None, keep=1, bones=None): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 400); P.append(Piece(v, f, tag, bones, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0))
    wx = lambda sd: smooth(-.0015, .0035, sd); z = lambda q: np.zeros(len(q))
    add(lambda p: headF(p)[0], (-.21, 1.10, -.12), (.21, 1.74, .34), .0036, 'head', 3000, 1.12, lambda q: (lambda h, hr: np.stack([np.maximum(wx(h[1]), smooth(.006, .001, hr)), h[2] * (1 - smooth(.004, .010, h[1])), smooth(.004, .0, hr), (1 - smooth(-.002, .004, h[1])) * smooth(1.40, 1.45, q[:, 1] - .3 * (q[:, 2] - .2))], 1))(headF(q), hairF(q)))
    def body(p): d, _ = torsoF(p); return smin(smin(d, handL(p), .012), FR(p), .016)
    add(body, (-.27, .80, -.32), (.34, 1.42, .34), .0038, 'body', 2350, 1.0, lambda q: np.stack([np.maximum(wx(torsoF(q)[1]), np.maximum(smooth(.004, .0, FR(q)), .75 * smooth(.006, .0, handL(q)))), z(q), z(q), z(q)], 1))
    add(lambda p: armF(p)[0], (-.42, .30, -.13), (-.09, 1.40, .24), .0036, 'arm', 1250, 1.0, lambda q: np.stack([wx(armF(q)[1]), z(q), z(q), z(q)], 1))
    add(legs, (-.2, -.01, -.14), (.2, .90, .22), .0045, 'legs', 640, .62, None, 2, ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'])
    v, f = skirt(); v, f = biggest(v, f, 1, 3000); P.append(Piece(v, f, 'skirt', None, None, 1350, .80)); print('skirt', len(f), round(time.time() - t0))
    add(rope_, (-.2, .62, -.2), (.2, 1.0, .24), .0038, 'rope', 260, .7, None, 3); add(panF, (-.09, .96, .18), (.18, 1.10, .42), .003, 'pan', 170, .8, None, 1); add(stubF, (-.05, .99, .22), (.12, 1.13, .38), .003, 'stub', 100, .8)
    add(lambda p: limb(p, (.010, 1.635, .172), (.014, 1.685, .186), .0085, .0055), (-.03, 1.60, .13), (.05, 1.71, .21), .003, 'wick', 24, .8)
    pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); print('sculpted in', round(time.time() - t0), 's'); return P
# What only some of them have (looks.py): hood 4, candles 5, hat 6, wrap 7; and what some have lost: skirt 1, rope 2, pan 3.
STUBS = [(-.085, 1.335, -.135, .150, .027, -.12, -.10), (.010, 1.320, -.178, .215, .030, .02, -.14), (.075, 1.335, -.130, .105, .025, .10, -.05), (.155, 1.345, -.045, .165, .026, .16, .0), (-.040, 1.240, -.215, .120, .026, -.06, -.25), (.085, 1.215, -.200, .095, .024, .10, -.22)]
def extras():
    P = []; z = lambda q: np.zeros(len(q))
    def add(field, lo, hi_, step, tag, tris, density, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep); P.append(Piece(v, f, tag, None, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), flush=True)
    under = lambda p: smin(headF(p)[0], smin(trunk(p, 0), armL(p), .03) - .030, .06)
    v, f = looks.hood(under, HEAD, J['flame'], (0, .56, .83), sink=1.17); P.append(Piece(v, f, 'hood', None, None, 1150, .78))
    add(looks.candles(STUBS), (-.20, 1.12, -.36), (.27, 1.60, .02), .0038, 'candles', 620, .80, None, 6)
    add(lambda p: (lambda h: h[0])(HAT(p)), (-.22, 1.40, -.05), (.24, 1.70, .42), .0036, 'hat', 620, .80, lambda q: np.stack([HAT(q)[1], z(q), z(q), z(q)], 1))
    v, f = looks.wrap(); v, f = biggest(v, f, 1, 2000); P.append(Piece(v, f, 'wrap', None, None, 520, .62)); return P
HAT = looks.pan_hat(J['flame'] - V(0, .022, .004))
WEIGHTS |= dict(hood=lambda v: w_head(v), candles=one('chest'), hat=one('head'), wrap=w_skirt)
PART = dict(skirt=1, rope=2, pan=3, stub=3, hood=4, candles=5, hat=6, wrap=7)
def loose(tag, v):
    y = v[:, 1]
    return dict(skirt=smooth(.88, .15, y), wrap=.8 * smooth(.92, .45, y), rope=smooth(.90, .55, y), hood=.35 * smooth(1.40, 1.15, y), head=.22 * smooth(1.45, 1.15, y)).get(tag, 0 * y)
CLAY = {'legs': (.17, .13, .14), 'skirt': (.06, .08, .12), 'rope': (.22, .16, .09), 'pan': (.05, .05, .06), 'stub': (.5, .4, .26), 'wick': (.01, .01, .01)}
def clay(p): return lerp(V(.17, .13, .15), V(.55, .46, .33), np.maximum(p.mask[:, :1], .75 * p.mask[:, 3:4])) * (1 - .95 * p.mask[:, 1:2]) if p.tag in ('head', 'body', 'arm') else CLAY[p.tag]

def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; col = np.zeros((n, 3), np.float32); rough = np.full(n, .8, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, mid = curve(M, 2.5), curve(M, 10), curve(M, 5); up = N[:, 1]; is_ = lambda *t: np.isin(M.piece, [tags.index(k) for k in t])
    b = is_('head', 'body', 'arm'); p = P[b]; w, dark, web, pale = M.mask[b].T; s, sr, sh = skin_paint(p, cv[b], mid[b], wide[b], pale * 1.15); wx, wr, wh, soot, gl = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], V(.70, .595, .425), V(.43, .325, .195), V(.120, .058, .024), V(*J['flame']) + V(0, .02, -.01), .11)
    hd = M.piece[b] == tags.index('head'); arm = M.piece[b] == tags.index('arm'); wx = wx * np.where(hd, lerp(.62, 1.08, smooth(1.24, 1.47, p[:, 1])), np.where(arm, lerp(1.05, .74, smooth(.72, 1.0, p[:, 1])), lerp(.82, .66, smooth(1.0, 1.3, p[:, 1]))))[:, None] * np.where((hd | arm)[:, None], 1, V(1.0, .93, .84))      # the head palest, then the hand, then shoulders and back
    c = lerp(s, wx, w[:, None]); c = lerp(c, V(.008, .005, .006), (smooth(.15, .7, dark) * .97)[:, None]); lip = smooth(.02, .3, w) * smooth(.98, .6, w); c *= (1 - .55 * lip)[:, None]; teeth = (dark > .1) & (dark < .9); col[b] = c; rough[b] = lerp(sr, wr, w); glow[b] = gl * w; thin[b] = w * lerp(.50, .95, web) * (1 - soot) * smooth(-.6, .2, mid[b] + .4); h[b] = lerp(sh, wh, w)
    b = is_('stub'); wx, wr, wh, _, _ = wax_paint(P[b], N[b], cv[b], mid[b], wide[b], ao[b], V(.62, .52, .36), V(.40, .29, .16), V(.10, .055, .025), PAN + V(0, .06, 0), .035); col[b], rough[b], h[b], thin[b] = wx, wr, wh, .5
    b = is_('legs'); p = P[b]; c, rr, hh = skin_paint(p, cv[b], mid[b], wide[b]); mud = smooth(.30, .02, p[:, 1] + (fbm(p, 14, 6) - .5) * .28); c = lerp(c, V(.038, .028, .022), mud[:, None] * .75); col[b] = c; rough[b] = lerp(rr, .55, mud); h[b] = hh + mud * (fbm(p, 45, 9) - .5) * .005
    # coarse wool, slate blue: bleached and felted on the folds, nearly black between them, its foot stiff with tallow and floor
    b = is_('skirt'); p = P[b]; a = np.arctan2(p[:, 0], p[:, 2] + .035); t1, t2 = np.sin(a * 330), np.sin(p[:, 1] * 1050); weave = np.maximum(t1 * np.sign(np.sin(p[:, 1] * 525)), t2 * .8); slub = fbm(np.stack([a * .25, p[:, 1], 0 * a], 1), (60, 9, 9), 4, 3) * .5 + fbm(np.stack([a * .25, p[:, 1], 0 * a], 1), (9, 70, 9), 5, 3) * .5; big = smooth(.3, .7, fbm(p, 5, 60)); fold = smooth(-.75, .65, wide[b] * .7 + mid[b] * .5)
    c = lerp(V(.045, .062, .100), V(.085, .108, .150), big[:, None]) * lerp(.6, 1.5, slub)[:, None]; c = c * lerp(.16, 1.35, fold)[:, None]; c = lerp(c, V(.24, .26, .30), (smooth(.35, .95, mid[b] * .6 + wide[b] * .6) * .55 * lerp(.6, 1, slub))[:, None])
    low = smooth(.62, .24, p[:, 1] + (fbm(p, 8, 7) - .5) * .42); c = lerp(c, V(.052, .037, .027) * lerp(.4, 1.3, fold)[:, None], low[:, None] * .82); drop = smooth(.66, .69, fbm(np.stack([a * .24, p[:, 1], 0 * a], 1), (44, 5, 9), 71, 2)) * smooth(.62, .84, p[:, 1]) * smooth(-.4, .1, mid[b]); c = lerp(c, V(.36, .295, .20) * lerp(.6, 1.1, fold)[:, None], drop[:, None])
    seam = np.exp(-((p[:, 1] - .80 - .01 * np.sin(a * 3)) / .004) ** 2); c *= (1 - .6 * seam)[:, None]; inner = (N[b] * np.stack([p[:, 0], 0 * a, p[:, 2] + .035], 1)).sum(1) < -.004; c *= np.where(inner, .30, 1)[:, None]; col[b] = c; rough[b] = lerp(lerp(.95, .72, low), .33, drop); thin[b] = drop * .5; h[b] = weave * .00045 + (slub - .5) * .0022 + drop * .0024 + low * (fbm(p, 50, 5) - .5) * .003 - seam * .002
    b = is_('rope'); p = P[b]; c = lerp(V(.17, .115, .060), V(.36, .265, .155), fbm(p, 40, 2)[:, None]); c *= lerp(.18, 1.25, smooth(-.5, .4, cv[b]))[:, None]; col[b] = c; rough[b] = .9; h[b] = (fbm(p, 160, 5, 2) - .5) * .0016
    b = is_('pan'); p = P[b]; rust = smooth(.45, .7, fbm(p, 45, 3)); c = lerp(V(.12, .115, .115), V(.13, .058, .026), rust[:, None]); c = lerp(c, V(.42, .40, .38), (smooth(.2, .7, cv[b]) * .7)[:, None]); col[b] = c; metal[b] = lerp(.9, .2, rust); rough[b] = lerp(.42, .85, rust); h[b] = rust * .0008 * fbm(p, 120, 6)
    b = is_('wick'); col[b] = V(.012, .010, .009); rough[b] = .95; glow[b] = smooth(1.655, 1.680, P[b][:, 1])
    looks.extra(M, tags, col, rough, metal, glow, thin, h, cv, mid, wide, ((.70, .595, .425), (.43, .325, .195)), dict(hood=J['flame'], candles=looks.tips(STUBS)), ((.034, .028, .024), (.118, .092, .068)))
    top = lerp(.62, 1.08, smooth(-.5, .8, up)); col = col * top[:, None]; return dict(colour=np.clip(col, 0, .85), rough=np.clip(rough, .08, 1), metal=metal, glow=glow, thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.6, 1, smooth(-.7, .1, wide)), 0, 1))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('hit', .4), ('alert', .5), ('attack', .3), ('attack', .55), ('attack2', .35), ('attack2', .55), ('rise', .3), ('death', 1)]

if __name__ == '__main__': run(NAME, OLD, T, make, clay, paint, WEIGHTS, SHOTS, tall=1.75, extras=extras, part=PART, loose=loose)
