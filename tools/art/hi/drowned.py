"""The Drowned: somebody who went in with a coat on. python3 tools/art/hi/drowned.py [sculpt|extras|bake|paint|poses|file]   (steps as in tallowed_a.py)

Under the wax the abbey's dead dried; these never did. So everything is heavy and hangs: a greatcoat full of river, hair in ropes, weed over the shoulders, and out of the
sleeves two long white hands. The face looks up, because whoever goes under does. What only some have (looks.ts): weed 1, a net 2, a sou'wester 3, long hair 4, a rope 5, tails of the coat 6."""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
from pour import Flow, coat, run, wax_paint
NAME = 'drowned'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
HEAD = V(0, 1.315, .265); PITCH, ROLL, BIG = -40, 7, 1.26
RB, RH = .24, .12
rs = np.random.default_rng(5)
def sym(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
def ang(p, z0): return np.arctan2(p[:, 0], p[:, 2] - z0)

# ------------------------------------------------------------------------------------------------ the coat
def shoulders(p):
    s = sym(p); d = ball(p, (0, 1.045, -.075), (.215, .165, .170)); d = smin(d, limb(s, (.03, 1.165, .03), (.205, 1.105, .085), .085, .078), .07)
    d = smin(d, limb(s, (.075, 1.15, -.215), (.125, .98, -.225), .040, .030), .05); d = smin(d, ball(p, (0, .915, -.085), (.180, .16, .155)), .06); d = smin(d, ball(p, (0, .87, .02), (.150, .13, .115)), .05); return smin(d, ball(p, (0, .77, -.075), (.172, .075, .150)), .05)
def folds(p, f=1.0):
    """Wet wool: from the shoulders down it hangs in few heavy ropes, sucked in between them; over the shoulders it is stretched, and creased where the arms pull."""
    a = ang(p, -.06); y = p[:, 1]; q = np.stack([np.sin(a) * 1.5, y * .9, np.cos(a) * 1.5], 1); w = np.where(p[:, 2] < -.02, p[:, 0] * 25 + 1.2, a * 5.2) + 3.0 * noise(q, 1.6, 5) + 1.0 * np.sin(y * 7 + a * 2); c = np.cos(w); r = np.sign(c) * np.abs(c) ** .6; low = smooth(1.12, .84, y)
    cross_ = np.sin(y * 52 + 5.0 * noise(q, 2.6, 8) + 2.2 * np.sin(a * 2)) * smooth(.98, .88, y) * smooth(.74, .82, y); pull = (ridge(np.stack([p[:, 0] * 1.0, y * 2.2 + np.abs(p[:, 0]) * 1.6, p[:, 2]], 1), 6.5, 13, 2) - .62) * smooth(.92, 1.06, y)
    return f * (.024 * r * low + .009 * cross_ + .034 * pull + .012 * (noise(q, 4.5, 9) - .5))
def coatF(p):
    d = shoulders(p) - folds(p) - .006; y = p[:, 1]
    x = p[:, 0] - (.045 + .10 * (1.0 - y)); lap = np.exp(-(x / .010) ** 2) * (p[:, 2] > 0) * smooth(1.14, 1.05, y); d = d + .011 * lap - .008 * smooth(.0, -.012, x) * smooth(-.10, -.03, x) * (p[:, 2] > 0)
    belt = np.exp(-((y - .825 - .012 * np.sin(p[:, 0] * 9)) / .019) ** 4) * (p[:, 2] < .02); d = d - .010 * belt + .007 * np.exp(-((y - .792) / .010) ** 2) * (p[:, 2] < .02); d = d + .008 * np.exp(-(p[:, 0] / .006) ** 2) * (p[:, 2] < -.1) * smooth(.84, .9, y)      # half a belt behind, and the seam down his back
    for k in range(4):                                                    # horn buttons, one lost
        if k == 2: continue
        b = V(-.012 - .012 * k, 1.075 - .078 * k, 0); z = .165 + .02 * k; q = p - b; r = np.hypot(q[:, 0], q[:, 1]); d = np.where((p[:, 2] > 0) & (r < .017), np.minimum(d, np.maximum(r - .0135, d - .010)), d)
    return d
def collarF(p):
    """Turned up, stiff with water, wide open in front."""
    q = wax.turn(p, (0, 1.165, .105), pitch=26); a = np.arctan2(q[:, 0], -q[:, 2]); open_ = smooth(2.45, 2.05, np.abs(a)); R = .108 + .30 * np.maximum(q[:, 1], -.02) + .006 * np.sin(a * 5 + 1); r = np.hypot(q[:, 0] * .93, q[:, 2]); top = .098 * open_ + .016 * np.sin(a * 3 + .5) + .012 * (noise(p, 22, 3) - .5) - .035
    return np.maximum(np.maximum(np.abs(r - R) - .0085, q[:, 1] - top), -.075 - q[:, 1]) * .8 + (1 - open_) * .03
def sleeveF(p, k):
    s = 1 if k == 'L' else -1; A, B, C = J['arm' + k], J['fore' + k], J['hand' + k]; q = p; t = sat(((p - A) @ (B - A)) / float((B - A) @ (B - A))); e = lerp(B, C, .80)
    d = smin(limb(p, A + V(-.02 * s, .0, -.01), B, .092, .070), limb(p, B, e, .068, .074), .04); u = np.where(np.linalg.norm(p - A, axis=1) < np.linalg.norm(p - e, axis=1), t, 1 + sat(((p - B) @ (e - B)) / float((e - B) @ (e - B))))
    cr = ridge(np.stack([p[:, 0], p[:, 1] * 1.8, p[:, 2] * 1.5], 1), 13, 4 + s, 2); ring = np.sin(u * 10 + 4.5 * noise(q, 8, 4 + s) + s); d = d - (.030 * (cr - .66) + .007 * ring) * smooth(.15, .7, u) - .010 * (noise(p, 9, 21) - .5)
    ax = norm(C - B); w = p - e; h = w @ ax; r = np.linalg.norm(w - h[:, None] * ax, axis=1); d = smax(d, h - .018 - .035 * (noise(p, 17, 31 + s) - .5), .006); return smax(d, -np.maximum(r - .054, -h - .055), .006)      # the cuff is wide and empty
def armF(p, k):
    B, C = J['fore' + k], J['hand' + k]; d = limb(p, B, lerp(B, C, .5), .036, .034); return smin(d, limb(p, lerp(B, C, .5), C, .032, .0235), .02)
def handF(p, k):
    """Too long, too white, spread; the fingers have been in the water so long that they are thick at the ends."""
    s = 1 if k == 'L' else -1; c, f = J['hand' + k], J['fing' + k]; d0 = norm(f - c + V(-.10 * s, -.03, .0)); z = norm(np.cross(d0, V(s, 0, .25))); x = np.cross(d0, z) * s; at = lambda a, b, h: c + d0 * a + x * b + z * h * s
    d = smin(limb(p, at(-.03, 0, 0), at(.02, 0, 0), .025, .031), limb(p, at(.035, -.026, 0), at(.045, .030, 0), .026, .024), .02); d = smin(d, limb(p, at(.07, -.034, 0), at(.075, .036, 0), .019, .018), .02)
    for i, (b, l) in enumerate(((-.040, .155), (-.014, .190), (.014, .182), (.040, .140))):
        cu = .022 + .006 * i; P = [at(.075, b, 0), at(.075 + l * .42, b * 1.5, -.010 * s), at(.075 + l * .76, b * 1.75, -cu * s), at(.075 + l, b * 1.75, -(cu + .030) * s)]; g = 9.
        for j, (r0, r1) in enumerate(((.0135, .0125), (.0125, .0112), (.0112, .0118))): g = np.minimum(g, limb(p, P[j], P[j + 1], r0, r1))
        for j in (1, 2): g = smin(g, ball(p, P[j], .0148), .006)
        d = smin(d, g, .008)
    a, b, e = at(.015, -.030, 0), at(.060, -.074, -.012 * s), at(.105, -.090, -.034 * s); return smin(d, smin(limb(p, a, b, .0165, .0135), limb(p, b, e, .0130, .0110), .005), .012)
def torsoF(p): d = coatF(p); return smin(np.minimum(d, collarF(p)), smin(sleeveF(p, 'L'), sleeveF(p, 'R'), .01), .018)

# ------------------------------------------------------------------------------------------------ head: what the river left of a face, wax over the crown, hair in ropes
def frame_(p): return wax.turn(p, HEAD, pitch=PITCH * .45, roll=ROLL)
def hood_():
    f = Flow((-np.pi * RH, np.pi * RH), (1.02, 1.56), wrap=True); a = lambda u: np.abs(u / RH); f.above(lambda u: 1.405 - .10 * smooth(.6, 1.5, a(u)), .008, 20, 2)
    f.runs(np.array([-.62, .18, .74, -1.1, 1.15, 2.2, -2.3]) * RH, [1.40, 1.41, 1.39, 1.36, 1.35, 1.33, 1.33], [.10, .045, .205, .17, .12, .16, .20], [.0125, .010, .0145, .014, .013, .015, .016], seed=9, root=1.5, high=.95); return f.done()
H_ = hood_()
def headF(p):
    s, k = wax.skull(wax.turn(p, HEAD, pitch=PITCH, roll=ROLL) / BIG, mouth=.034, gaunt=.8); b = s * BIG - .0035; n = limb(p, (0, 1.13, .10), (0, 1.27, .215), .052, .046); b = smin(b, n, .025); q = frame_(p); sd, r = H_.at(np.arctan2(q[:, 0], q[:, 2] + .01) * RH, p[:, 1]); d = b - coat(sd, r, .012, .013, .5)
    top = J['flame'] + V(0, -.018, -.006); d = smin(d, ball(p, top - V(0, .040, .004), (.058, .036, .054)), .035); d = smax(d, -ball(p, top + V(0, .020, 0), (.026, .024, .026)), .010); return d, sd, k

# ------------------------------------------------------------------------------------------------ legs, tails of the coat
def legs(p):
    d = 9.
    for k in 'LR':
        A, B, C = J['leg' + k], J['shin' + k], J['foot' + k]; l = smin(limb(p, A, B, .078, .056), limb(p, B, C, .054, .040), .02) - .008 * np.sin(p[:, 1] * 60 + 4 * noise(p, 9, 3)) * smooth(.5, .3, p[:, 1])
        if k == 'L': f = smin(limb(p, C + V(0, .06, 0), C + V(0, -.02, .0), .058, .050), limb(p, C + V(0, -.040, -.01), C + V(.006, -.045, .125), .046, .040), .03); f = np.minimum(f, box(p, C + V(.003, -.075, .045), (.046, .011, .105), .010))      # one boot
        else:
            f = smin(ball(p, C + V(0, -.045, -.02), (.032, .040, .042)), limb(p, C + V(0, -.02, .01), C + V(-.004, -.062, .125), .034, .025), .02)
            for i in range(5): x = (i - 2) * -.0165; f = smin(f, limb(p, C + V(x * .8, -.066, .115), C + V(x * 1.35, -.074, .180 - abs(i - 1) * .010), .0120, .0105), .005)
        d = np.minimum(d, smin(l, f, .015))
    return smax(d, .002 - p[:, 1], .004)
def skirt():
    """The tails: so heavy that they hang straight and drag, slit up the back and open in front."""
    n, m = 440, 170; th = (np.arange(n) / n * 2 * np.pi)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(.835, .045, t); q = np.stack([np.sin(th) * 1.8 + 0 * t, np.cos(th) * 1.8 + 0 * t, 0 * th + t * .5], -1); big = noise(q, 1.35, 41) + noise(q, 2.6, 42) * .55; big = (big - big.mean()) / big.std(); f = np.cos(th * 8 + 3.4 * noise(q, 1.0, 45)); f = f * (.6 + .8 * noise(q, 1.7, 46)) + .3 * np.cos(th * 19 + 5 * noise(q, 1.2, 47)) * smooth(.15, .7, t); fold = np.sign(f) * np.abs(f) ** .65
    r = lerp(.170, .262, smooth(0, .3, t) * .45 + t * .55) + (.010 + .036 * smooth(.02, .6, t)) * fold + .022 * big * smooth(.1, .8, t); x = np.sin(th) * r * 1.06; z = np.cos(th) * r * .96 - .080 - .045 * t * np.maximum(0, -np.cos(th)); v = np.stack([x, y + 0 * th, z], -1).reshape(-1, 3)
    quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]; u = np.stack([np.sin(th) + 0 * t, np.cos(th) + 0 * t, 0 * (t + th)], -1).reshape(-1, 3); a = np.repeat(np.arctan2(np.sin(th), np.cos(th)), m, 0).ravel()
    hem = .165 + .24 * (fbm(u, 2.3, 14, 3) - .42) + .12 * (ridge(u, 5.0, 16, 2) - .6) + .05 * (noise(u, 17, 12) - .5) + .035 * (noise(u, 46, 13) - .5); hem = hem - .10 * (np.abs(a) > 2.2); slit = np.minimum.reduce([np.abs(np.angle(np.exp(1j * (a - c)))) * .26 - w * smooth(h, .10, v[:, 1]) for c, h, w in ((.22, .80, .11), (3.05, .56, .05), (-1.5, .36, .04), (1.75, .30, .035))]); hole = np.minimum.reduce([np.linalg.norm((v - V(*c)) / V(r_, r_ * 1.4, r_), axis=1) for c, r_ in (((.24, .38, -.05), .04), ((-.20, .30, -.22), .05))]) + .35 * (noise(v, 40, 9) - .5)
    gone = (v[:, 1] < hem) | (slit < .004 * noise(v, 60, 3)) | (hole < 1); f = quads[~gone[quads].any(1)]; return thick(v, np.concatenate([f[:, :3], f[:, [0, 2, 3]]]), .016, .0050)

# ------------------------------------------------------------------------------------------------ what lies over it
def over(p): return smin(smin(coatF(p), collarF(p), .02), smin(sleeveF(p, 'L'), sleeveF(p, 'R'), .01), .05)
def ribbons(starts, length, w, seed, hang=.14, lift=.7):
    """Flat blades that lie on him and hang where he ends: beads along a run, drawn wide across it."""
    P, R, t = wax.run_down(over, starts, length=length, r0=w, r1=w * .6, seed=seed, step=.0055, hang=hang, lift=lift); return wax.Beads(P, R * (.70 + .6 * noise(P, 9, seed)), .006)
def weed():
    """A mat of it over the shoulders and the back, and what hangs from that."""
    th = np.r_[rs.uniform(-2.9, 2.9, 20), [-.35, .25, 2.9, -2.8]]; S = np.stack([.15 * np.sin(th), 1.17 + .02 * np.cos(th * 2), .02 + .12 * np.cos(th)], 1); B = ribbons(S, .52, .0150, 4, .26); C = ribbons(S[::3] + V(.02, .01, 0), .36, .023, 14, .12)
    def f(p):
        o = over(p); q = p + (noise(p, 6, 31)[:, None] - .5) * .10; g = fbm(q, (13, 4, 13), 33, 3); mat = np.maximum(np.abs(o - .008) - .011 - .006 * np.sin(g * 60), (.50 - g + .9 * np.maximum(1.0 - p[:, 1], 0) + .5 * np.maximum(p[:, 2] - .12, 0)) * .30); return smin(np.minimum(B(p), C(p)), mat, .012)
    v, m = biggest(*sculpt(f, (-.55, .30, -.42), (.55, 1.32, .55), .0042), 4, 900); return Piece(v, m, 'weed', None, None, 1500, .85)
def net():
    """A torn net that he came up in: cords on a skew grid, thrown over the back and one shoulder."""
    def f(p):
        d = over(p) - .012; a = ang(p, -.06) * .22; y = p[:, 1]; u, w = (a + y * .72) / .058, (a - y * .72) / .058; wob = (noise(p, 14, 3) - .5) * .5; g = np.minimum(np.abs((u + wob) % 1 - .5), np.abs((w + wob) % 1 - .5)) * .058 * .81; c = np.hypot(g, d) - .0052; knot = np.hypot(np.hypot(((u + wob + .0) % 1 - .5), ((w + wob) % 1 - .5)) * .058, d) - .0090
        edge = np.maximum.reduce([.80 + .16 * (noise(p, 6, 7)) - y, y - 1.20, p[:, 0] * -1 - .27, (p[:, 2] - .10 - .35 * p[:, 0]) * .8]); return np.maximum(np.minimum(c, knot), edge)
    v, m = biggest(*sculpt(f, (-.45, .62, -.42), (.55, 1.30, .45), .0040), 1, 300); P, R, t = wax.run_down(over, [(.16, 1.13, -.10), (-.10, 1.1, -.24), (.05, 1.0, -.27)], length=.10, r0=.026, r1=.026, seed=3); corks = lambda p: np.minimum.reduce([ball(p, c, (.030, .030, .024)) for c in ((.21, .93, -.23), (-.03, .87, -.30), (-.21, .97, -.20))])
    a, b = sculpt(corks, (-.32, .78, -.40), (.40, 1.06, .10), .005); return [Piece(v, m, 'net', None, None, 1100, .75), Piece(a, b, 'cork', None, None, 160, .7)]
def souwester(p):
    """Oilskin, brim long behind; the wick has burnt through the crown."""
    q = wax.turn(p, HEAD + V(0, .055, -.012), pitch=-16, roll=ROLL); a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; cr = np.abs(ball(q, (0, .0, 0), (.135, .108, .145))) - .006; cr = np.maximum(cr, -y - .005); long = lerp(.180, .275, smooth(1.2, 2.8, np.abs(a))) + .008 * np.sin(a * 7); drop = -.02 - .28 * np.maximum(r - .125, 0) - .55 * np.maximum(r - .20, 0) + .010 * np.sin(a * 4 + 1); br = np.maximum(np.maximum(np.abs(y - drop) * .92 - .0065, r - long), .120 - r); d = smin(cr, br, .010)
    for k in range(5): t = np.abs(np.angle(np.exp(1j * (a - k * 1.2566 - .3)))) * r; d = d - .004 * np.exp(-(t / .006) ** 2) * (y > .0)
    return smax(d, -(np.hypot(p[:, 0] - J['flame'][0], p[:, 2] - J['flame'][2]) - .046 - .012 * (noise(p, 40, 8) - .5)), .004)
def short_hair():
    """Ropes of it, from the crown down past the jaw."""
    th = np.r_[np.linspace(.75, 2 * np.pi - .75, 25), np.linspace(1.0, 2 * np.pi - 1.0, 13)]; q = np.stack([np.sin(th) * .10, np.r_[np.full(25, 1.375), np.full(13, 1.42)], .235 + np.cos(th) * .10], 1); bodyF = lambda p: smin(headF(p)[0], over(p), .03); P, R, t = wax.run_down(bodyF, q, length=.20, r0=.0150, r1=.0095, seed=28, step=.008, hang=.17, lift=.45); B = wax.Beads(P, R * (1.12 - .45 * sat(t / 2)), .006); v, m = biggest(*sculpt(lambda p: B(p) + .0030 * np.sin((p[:, 0] + p[:, 2]) * 420), (-.32, .85, -.06), (.32, 1.50, .52), .0036), 8, 400); return Piece(v, m, 'hair', None, None, 900, .8)
def long_hair():
    """For whoever had it to the waist: it lies before the face and over the back."""
    q = [(.055, 1.37, .33), (-.075, 1.36, .325), (.10, 1.35, .27), (-.11, 1.35, .25), (.09, 1.36, .17), (-.09, 1.36, .17), (.03, 1.37, .15), (-.03, 1.37, .15), (.115, 1.33, .30), (-.10, 1.33, .30)]; bodyF = lambda p: smin(headF(p)[0], over(p), .03); P, R, t = wax.run_down(bodyF, q, length=.50, r0=.0165, r1=.011, seed=8, step=.009, hang=.22, lift=.6); B = wax.Beads(P, R, .005); v, m = biggest(*sculpt(lambda p: B(p) + .0035 * np.sin((p[:, 0] + p[:, 2]) * 420), (-.40, .55, -.40), (.40, 1.46, .55), .0040), 8, 400); return Piece(v, m, 'long', None, None, 900, .8)
def rope_():
    """Tied to him by somebody who meant to pull."""
    n = 220; th = np.linspace(-np.pi, np.pi, n, endpoint=False); q = np.stack([np.sin(th) * .5, .93 + .03 * np.sin(th * 2), np.cos(th) * .5 - .07], 1).astype(np.float32); d0 = norm(q - V(0, .93, -.07))
    for _ in range(40): q = q - d0 * np.maximum(over(q) - .010, -.02)[:, None] * .7
    s = np.arange(n); an = s * .55; up = V(0, 1, 0); P = np.concatenate([q + (d0 * np.cos(an + k * np.pi)[:, None] + up * np.sin(an + k * np.pi)[:, None]) * .0095 + V(0, dy, 0) for k in (0, 1) for dy in (0, .034)]); B = wax.Beads(P, np.full(len(P), .0135), .0025); k0 = q[n // 2 + 6]
    f = lambda p: np.minimum(smin(B(p), ball(p, k0 + V(0, .015, .012), (.036, .040, .028)), .006), np.minimum(wax.rope(p, k0, k0 + V(-.03, -.42, .07), .0140, 60), wax.rope(p, k0, k0 + V(.05, -.24, .06), .0140, 60))); v, m = biggest(*sculpt(f, (-.40, .42, -.42), (.40, 1.06, .42), .0040), 1, 500); return Piece(v, m, 'rope', None, None, 560, .7)

# ------------------------------------------------------------------------------------------------ bones
def two(cols, names):
    w = np.stack(cols, 1); o = np.argsort(-w, 1)[:, :2]; x = np.take_along_axis(w, o, 1); return np.array([OLD.index[n] for n in names])[o], x / np.maximum(x.sum(1, keepdims=True), 1e-9)
def by_height(names, stops): return chain(OLD, names, lambda v: v[:, 1], stops)
def side(v): return np.where(v[:, 0] > 0, 0, 1)
def w_arm(v):
    """Along the arm, whichever side: shoulder, elbow, wrist, fingers."""
    j, w = np.zeros((len(v), 2), int), np.zeros((len(v), 2)); w[:, 0] = 1
    for k in 'LR':
        m = (v[:, 0] > 0) == (k == 'L'); p = v[m]; A, B, C, F = (np.asarray(J[b + k], float) for b in ('arm', 'fore', 'hand', 'fing')); ab, bc, cf = norm(B - A), norm(C - B), norm(F - C); e = (p - B) @ norm(ab + bc); wr = (p - C) @ norm(bc + cf); fi = (p - F) @ cf
        t = smooth(-.06, .06, e) + smooth(-.035, .030, wr) * (e > 0) + smooth(-.025, .035, fi) * (wr > 0); ix = np.array([OLD.index[b + k] for b in ('arm', 'fore', 'hand', 'fing')]); a = np.clip(np.floor(t).astype(int), 0, 2); f = np.clip(t - a, 0, 1); j[m] = np.stack([ix[a], ix[a + 1]], 1); w[m] = np.stack([1 - f, f], 1)
    return j, w
def armness(v):
    p = v.astype(np.float32); s = smooth(.02, -.03, np.minimum(sleeveF(p, 'L'), sleeveF(p, 'R')) - shoulders(p) - .02); return s * smooth(.17, .27, np.abs(v[:, 0]))
def w_coat(v):
    y = v[:, 1] - .25 * (v[:, 2] - .05); j, w = by_height(['hips', 'spine', 'chest'], [.78, .90, 1.02])(np.c_[v[:, 0], y, v[:, 2]]); a = armness(v); ja, wa = w_arm(v); on = a > .5; j[on], w[on] = ja[on], wa[on]
    m = (a > .02) & (a <= .5); j[m] = np.stack([np.full(m.sum(), OLD.index['chest']), ja[m, 0]], 1); w[m] = np.stack([1 - a[m], a[m]], 1); m = on & (wa[:, 0] > .98) & (a < .98) & (ja[:, 0] == np.where(v[:, 0] > 0, OLD.index['armL'], OLD.index['armR'])); j[m, 1] = OLD.index['chest']; w[m] = np.stack([a[m], 1 - a[m]], 1); return j, w
def w_head(v): t = ((v - np.array([0, 1.13, .10])) @ np.array([0, .14, .115])) / .0328; return two([smooth(.45, .1, t), smooth(.1, .4, t) * smooth(1.0, .6, t), smooth(.55, .95, t)], ['chest', 'neck', 'head'])
def w_hair(v): t = smooth(1.30, 1.05, v[:, 1]) * smooth(.12, .22, v[:, 2]); b = smooth(1.26, 1.10, v[:, 1]) * smooth(.22, .10, v[:, 2]); return two([(1 - t) * (1 - b), t, b], ['head', 'hair', 'chest'])
def w_skirt(v): t = smooth(-.18, .06, v[:, 2]); u = 1 - smooth(.62, .82, v[:, 1]); return two([1 - u, t * u, (1 - t) * u], ['hips', 'skirtF', 'skirtB'])
def w_over(v): j, w = w_coat(v); m = v[:, 1] < .80; a, b = w_skirt(v); j[m], w[m] = a[m], b[m]; return j, w
def w_long(v): far = v[:, 2] < .16; j, w = w_hair(v); a, b = w_over(v); m = far & (v[:, 1] < 1.16); j[m], w[m] = a[m], b[m]; return j, w
def one(name): return lambda v: (np.tile([OLD.index[name], 0], (len(v), 1)), np.tile([1., 0.], (len(v), 1)))
def w_leg(v):
    j, w = np.zeros((len(v), 2), int), np.zeros((len(v), 2))
    for k in 'LR': m = (v[:, 0] > 0) == (k == 'L'); j[m], w[m] = chain(OLD, ['foot' + k, 'shin' + k, 'leg' + k], lambda q: q[:, 1], [.07, .27, .52])(v[m])
    return j, w
WEIGHTS = dict(coat=w_coat, head=w_head, hair=w_hair, arms=w_arm, legs=w_leg, skirt=w_skirt, wick=one('head'), weed=w_over, net=w_over, cork=w_over, hat=one('head'), long=w_long, rope=w_over)
PART = dict(weed=1, net=2, cork=2, hat=3, long=4, rope=5, skirt=6)
def loose(tag, v): y = v[:, 1]; return dict(skirt=smooth(.78, .08, y), weed=.8 * smooth(1.0, .45, y), net=.35 * smooth(1.0, .75, y), cork=.5 + 0 * y, hair=.5 * smooth(1.25, 1.0, y), long=.6 * smooth(1.2, .8, y), rope=smooth(.90, .45, y), coat=.10 * smooth(.95, .75, y)).get(tag, 0 * y)
CLAY = dict(coat=(.07, .10, .10), skirt=(.06, .09, .09), arms=(.42, .46, .46), legs=(.12, .13, .14), hair=(.03, .035, .03), weed=(.10, .16, .04), net=(.3, .25, .15), cork=(.35, .2, .1), hat=(.25, .18, .04), long=(.03, .035, .03), rope=(.3, .24, .15), wick=(.01, .01, .01))
def clay(p): return lerp(V(.30, .34, .35), V(.55, .50, .40), p.mask[:, :1]) * (1 - .95 * p.mask[:, 1:2]) if p.tag == 'head' else CLAY[p.tag]

def make():
    t0 = time.time(); P = []; wx = lambda sd: smooth(-.0015, .0035, sd)
    def add(field, lo, hi_, step, tag, tris, density=1.0, mask=None, keep=1): v, f = biggest(*sculpt(field, lo, hi_, step), keep, 400); P.append(Piece(v, f, tag, None, None if mask is None else mask(v.astype(np.float32)), tris, density)); print(tag, len(f), round(time.time() - t0), flush=True)
    z = lambda q: np.zeros(len(q)); add(lambda p: headF(p)[0], (-.18, 1.08, .02), (.18, 1.52, .52), .0034, 'head', 1500, 1.35, lambda q: (lambda h: np.stack([wx(h[1]), h[2] * (1 - smooth(.004, .010, h[1])), z(q), z(q)], 1))(headF(q)))
    P.append(short_hair()); print('hair', len(P[-1].f), round(time.time() - t0), flush=True)
    add(torsoF, (-.56, .66, -.36), (.56, 1.34, .56), .0044, 'coat', 2900, 1.0, lambda q: np.stack([smooth(.010, .0, collarF(q)), smooth(.006, -.004, np.minimum(sleeveF(q, 'L'), sleeveF(q, 'R')) - coatF(q)), z(q), z(q)], 1))
    add(lambda p: np.minimum(smin(armF(p, 'L'), handF(p, 'L'), .012), smin(armF(p, 'R'), handF(p, 'R'), .012)), (-.50, .28, .10), (.50, .95, .78), .0034, 'arms', 1500, 1.15, None, 2)
    add(legs, (-.24, -.01, -.18), (.24, .82, .22), .0045, 'legs', 560, .55, None, 2); v, f = skirt(); v, f = biggest(v, f, 1, 3000); P.append(Piece(v, f, 'skirt', None, None, 1350, .80)); print('skirt', len(f), round(time.time() - t0))
    F = J['flame']; add(lambda p: limb(p, F + V(0, -.030, -.004), F + V(.003, .016, 0), .0085, .0055), F - .05, F + .05, .003, 'wick', 24, .8); pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); return P
def extras():
    P = []
    for g in (weed, net, lambda: Piece(*biggest(*sculpt(souwester, (-.33, 1.15, -.10), (.33, 1.52, .56), .0040), 1), 'hat', None, None, 620, .8), long_hair, rope_):
        q = g(); q = q if isinstance(q, list) else [q]; P += q; print([(p.tag, len(p.f)) for p in q], flush=True)
    return P

def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; col = np.zeros((n, 3), np.float32); rough = np.full(n, .5, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, mid = curve(M, 2.5), curve(M, 10), curve(M, 5); is_ = lambda *t: np.isin(M.piece, [tags.index(k) for k in t]); mixc = lambda a, b, t: a + (np.asarray(b, np.float32) - a) * np.asarray(t)[:, None]
    def flesh(p, b):
        """Skin that has been in cold water for years: nearly white, blue in the hollows, a tide of green."""
        g = fbm(p, 11, 1); fine = fbm(p, 85, 2, 3); vein = ridge(p, (17, 9, 17), 5, 3); c = lerp(V(.200, .245, .250), V(.345, .375, .345), g[:, None]); c = mixc(c, V(.085, .130, .165), smooth(.80, .94, vein) * .65); c = mixc(c, V(.105, .150, .090), smooth(.55, .78, fbm(p, 7, 8)) * .60); c = mixc(c, V(.15, .085, .110), smooth(.62, .80, fbm(p, 15, 18)) * .45); c = c * lerp(.18, 1.15, smooth(-.65, .35, mid[b]))[:, None] * lerp(.5, 1.0, smooth(-.5, .2, wide[b]))[:, None]
        return mixc(c, np.minimum(c * 1.5 + .02, .6), smooth(.25, .8, cv[b]) * .5), lerp(.42, .26, fine), (fine - .5) * .0026 + smooth(.8, .95, vein) * .0012 + np.sin(fbm(p, 24, 71) * 60) * .0005
    b = is_('head'); p = P[b]; w, dark, _, _ = M.mask[b].T; s, sr, sh = flesh(p, b); wx, wr, wh, soot, gl = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], V(.60, .56, .44), V(.36, .32, .22), V(.075, .055, .030), J['flame'], .085, 3); c = lerp(s, wx, w[:, None]); c = mixc(c, V(.004, .006, .006), smooth(.15, .7, dark) * .97); lip = smooth(.02, .3, w) * smooth(.98, .6, w); col[b] = c * (1 - .5 * lip)[:, None]; rough[b] = lerp(sr, wr * .9, w); glow[b] = gl * w; thin[b] = lerp(.12, .60, w) * (1 - soot); h[b] = lerp(sh, wh, w)
    b = is_('arms'); p = P[b]; c, rr, hh = flesh(p, b); tip = smooth(.52, .36, p[:, 1]); c = c * lerp(.55, 1.22, smooth(.80, .60, p[:, 1]))[:, None]; nail = smooth(.42, .39, p[:, 1]) * smooth(.2, .6, N[b][:, 2]); c = mixc(c, V(.10, .125, .135), nail * .5); c = mixc(c, V(.40, .42, .38), tip * smooth(.0, .5, mid[b]) * .4); col[b] = c; rough[b] = rr; h[b] = hh; thin[b] = .10
    def wool(b, dark, base, light, seed, wet=.40):
        """Black cloth that drips: green-black in its folds, slate where the light lies on it, silt up from the hem, a skin of weed here and there."""
        p = P[b]; m_, g_ = mid[b], wide[b]; c = mixc(np.broadcast_to(V(*base), p.shape).copy(), V(*light), smooth(.40, .75, fbm(p, (7, 3, 7), seed))); c = mixc(c, V(*dark), smooth(.46, .74, fbm(p, (5, 3, 5), seed + 4)) * .8); slub = fbm(np.stack([p[:, 0] * 90 + p[:, 2] * 60, p[:, 1] * 16, p[:, 2] * 40], 1), 1.0, 7, 3); c *= lerp(.70, 1.30, slub)[:, None]; fold = smooth(-.75, .45, g_ * .65 + m_ * .5); c = c * lerp(.10, 1.25, fold)[:, None]
        c = mixc(c, np.asarray(V(*light)) * 2.1, smooth(.30, .95, m_ * .55 + g_ * .6) * .55); wick = p[:, 1] + (fbm(p, (9, 4, 9), 6, 3) - .5) * .42; silt = smooth(.52, .10, wick); c = mixc(c, V(.052, .046, .030) * lerp(.35, 1.2, fold)[:, None], silt * .8); alga = smooth(.60, .76, fbm(p, (9, 5, 9), seed + 9, 4)) * smooth(-.2, .5, N[b][:, 1] + .3); c = mixc(c, V(.036, .066, .020) * lerp(.5, 1.4, slub)[:, None], alga * .75); run_ = smooth(.60, .72, fbm(p, (40, 4, 40), seed + 12, 2)); col[b] = c * lerp(.85, 1.35, smooth(-.3, .8, N[b][:, 1]))[:, None]
        rough[b] = np.clip(wet + .16 * (slub - .5) + silt * .22 - run_ * .14 + alga * .1, .16, .9); h[b] = (slub - .5) * .0016 + (fbm(p, 26, 5, 3) - .5) * .0030 + silt * (fbm(p, 50, 5) - .5) * .003 + alga * .0015
    wool(is_('coat'), (.010, .016, .017), (.024, .037, .040), (.050, .072, .074), 11, .38); wool(is_('skirt'), (.009, .014, .015), (.020, .031, .033), (.042, .060, .062), 21, .42)
    b = is_('coat'); p = P[b]; btn = np.zeros(b.sum(), np.float32)
    for k in (0, 1, 3): q = p - V(-.012 - .012 * k, 1.075 - .078 * k, 0); btn = np.maximum(btn, smooth(.0145, .0125, np.hypot(q[:, 0], q[:, 1])) * (p[:, 2] > .02))
    col[b] = mixc(col[b], V(.26, .22, .15), btn * .9); rough[b] = lerp(rough[b], .25, btn); edge = M.mask[b][:, 0] * smooth(.2, .7, cv[b]); col[b] = mixc(col[b], V(.13, .165, .160), edge * .7)
    inside = is_('skirt'); q = P[inside]; inn = (N[inside] * np.stack([q[:, 0], 0 * q[:, 0], q[:, 2] + .08], 1)).sum(1) < -.004; col[inside] *= np.where(inn, .3, 1)[:, None]
    for t, seed in (('hair', 3), ('long', 5)): b = is_(t); p = P[b]; g = fbm(p, (120, 9, 120), seed, 3); c = lerp(V(.008, .010, .008), V(.040, .042, .030), g[:, None]); col[b] = mixc(c * lerp(.25, 1.2, smooth(-.6, .3, mid[b]))[:, None], V(.10, .105, .080), smooth(.3, .9, cv[b]) * .55); rough[b] = lerp(.20, .42, g); h[b] = (g - .5) * .0035
    b = is_('legs'); p = P[b]; c, rr, hh = flesh(p, b); cloth_ = smooth(.20, .24, p[:, 1]); boot = (p[:, 0] > 0) & (p[:, 1] < .21); c = c * .6; c = mixc(c, V(.018, .024, .026) * lerp(.4, 1.6, fbm(p, 24, 3))[:, None], cloth_); c = np.where(boot[:, None], lerp(V(.016, .012, .010), V(.050, .036, .024), smooth(.3, .8, fbm(p, 20, 9))[:, None]), c); mud = smooth(.16, .02, p[:, 1] + (fbm(p, 14, 6) - .5) * .2); col[b] = mixc(c, V(.045, .040, .028), mud * .7); rough[b] = .42; h[b] = hh
    b = is_('weed'); p = P[b]; g = fbm(p, (60, 7, 60), 3, 3); c = lerp(V(.012, .020, .007), V(.044, .054, .018), g[:, None]); c = mixc(c, V(.060, .040, .016), smooth(.46, .68, fbm(p, 9, 12)) * .8); col[b] = mixc(c * lerp(.25, 1.3, smooth(-.6, .3, mid[b]))[:, None], V(.105, .115, .050), smooth(.3, .9, cv[b]) * .5); rough[b] = .24 + .22 * g; thin[b] = .35; h[b] = (g - .5) * .004
    for t, a_, b_ in (('net', (.075, .060, .036), (.24, .20, .13)), ('rope', (.080, .064, .038), (.27, .215, .135))): b = is_(t); p = P[b]; c = lerp(V(*a_), V(*b_), fbm(p, 40, 2)[:, None]); c = mixc(c, V(.040, .048, .022), smooth(.5, .7, fbm(p, 9, 4)) * .6); col[b] = c * lerp(.2, 1.2, smooth(-.5, .4, cv[b]))[:, None]; rough[b] = .62; h[b] = (fbm(p, 160, 5, 2) - .5) * .0016
    b = is_('cork'); p = P[b]; col[b] = lerp(V(.12, .065, .030), V(.26, .15, .075), fbm(p, 40, 2)[:, None]); rough[b] = .8; h[b] = -smooth(.6, .8, fbm(p, 60, 4)) * .002
    b = is_('hat'); p = P[b]; g = fbm(p, 9, 5); c = lerp(V(.050, .038, .012), V(.150, .108, .028), smooth(.25, .75, g)[:, None]); c = mixc(c, V(.014, .013, .010), smooth(.5, .75, fbm(p, 14, 8)) * .7); c = c * lerp(.25, 1.2, smooth(-.6, .3, mid[b]))[:, None]; burnt = smooth(.085, .045, np.linalg.norm((p - J['flame']) * V(1, .5, 1), axis=1)); c = mixc(c, V(.008, .007, .006), burnt * .9); col[b] = mixc(c, V(.24, .20, .10), smooth(.3, .9, cv[b]) * .5); rough[b] = lerp(.24, .45, g); h[b] = (fbm(p, 30, 4) - .5) * .002
    b = is_('wick'); col[b] = V(.012, .010, .009); rough[b] = .95; glow[b] = smooth(J['flame'][1] - .012, J['flame'][1] + .010, P[b][:, 1])
    top = lerp(.70, 1.06, smooth(-.5, .8, N[:, 1])); return dict(colour=np.clip(col * top[:, None], 0, .85), rough=np.clip(rough, .10, 1), metal=metal, glow=glow, thin=np.clip(thin, 0, 1), normal=bump(M, h), ao=np.clip(ao * lerp(.6, 1, smooth(-.7, .1, wide)), 0, 1))
SHOTS = [('idle', 0), ('walk', .25), ('walk', .75), ('run', .3), ('hit', .4), ('alert', .5), ('attack', .3), ('attack', .55), ('attack2', .4), ('attack2', .6), ('stuck', .3), ('rise', .35), ('rise', .7), ('death', .5), ('death', 1), ('sit', 1)]
TRIS = dict(coat=2550, weed=1450, net=1080, long=700, arms=1300, head=1450, hair=700, skirt=1150, hat=520, rope=460, legs=520)
def low_(P, S, gap):
    import charts
    for p in P: p.tris = TRIS.get(p.tag, p.tris)
    return charts.low(P, S, gap)
if __name__ == '__main__': import hi; hi.low = low_; run(NAME, OLD, T, make, clay, paint, WEIGHTS, SHOTS, tall=1.55, extras=extras, part=PART, loose=loose)
