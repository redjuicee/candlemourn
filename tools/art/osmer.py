"""Osmer, Who Keeps Her: an abbot in a robe that is one frozen pour of wax, a crown of candle stubs, one arm always cradling nothing.
The wax over his face is skinned to its own bone, `mask`. No clip animates it: scale that bone to nothing for the last phase.
Usage: python3.13 tools/art/osmer.py [--preview DIR] [--clips a,b] [--no-export]"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import rig as rg
from lib.rig import V, smooth, fbm, noise, norm, lerp, clamp01

WAX, OLDWAX, DIRT = V(.56, .475, .345), V(.26, .205, .145), V(.055, .044, .036)
SKIN, HOLLOW, SOOT, IRON = V(.52, .40, .315), V(.045, .026, .022), V(.018, .015, .014), V(.15, .15, .16)
pi, sin, cos = math.pi, math.sin, math.cos

HEAD = V(0, 2.52, .10); ROBE = 8
CANDLES = [  # angle round the skull (0 = brow), height, radius, lit
    (180, .350, .036, 0), (140, .225, .034, None), (222, .275, .033, 1), (258, .13, .036, None), (100, .285, .032, 2), (62, .10, .037, None), (296, .21, .031, 3), (24, .165, .032, 4), (336, .075, .036, None)]
def candle_base(a): a = math.radians(a); return HEAD + V(sin(a) * .150, .235 - .035 * cos(a), cos(a) * .165 - .035)
def candle_axis(a): r = math.radians(a); return norm(V(sin(r) * .17, 1, cos(r) * .15 - .05))
HS, HP, GS = 1.15, V(0, 2.44, .06), 1.22   # head and hands are larger than life; scaled about the neck and the wrists
def big(p): return HP + (np.asarray(p) - HP) * HS
FL = {k: candle_base(a) + candle_axis(a) * (h + .035) for a, h, r, k in CANDLES if k is not None}

HR = V(-.86, 1.16, .04); FR0 = norm(HR - V(-.66, 1.74, -.04)); PR = norm(np.cross(FR0, V(0, 0, 1)) * -1); PR = PR if PR[0] > 0 else -PR     # right hand: finger direction, palm direction
HL = V(.04, 1.70, .50); FL0 = norm(HL - V(.58, 1.76, .16)); UPL = norm(V(0, 1, 0) - FL0 * FL0[1])                                                  # left hand lies palm up
def rp(t): return HR + FR0 * t * GS
def lp(t): return HL + FL0 * t * GS
BONES = [('root', None, (0, 0, 0)), ('hips', 'root', (0, 1.45, 0)), ('spine', 'hips', (0, 1.68, -.02)), ('chest', 'spine', (0, 1.98, -.05)), ('neck', 'chest', (0, 2.36, .02)), ('head', 'neck', HEAD),
         ('armL', 'chest', (.36, 2.26, -.04)), ('foreL', 'armL', (.58, 1.76, .16)), ('handL', 'foreL', HL), ('armR', 'chest', (-.36, 2.26, -.04)), ('foreR', 'armR', (-.66, 1.74, -.04)), ('handR', 'foreR', HR),
         ('legL', 'hips', (.16, 1.40, 0)), ('shinL', 'legL', (.18, .76, .03)), ('footL', 'shinL', (.18, .12, -.03)), ('legR', 'hips', (-.16, 1.40, 0)), ('shinR', 'legR', (-.18, .76, .03)), ('footR', 'shinR', (-.18, .12, -.03)),
         ('weapon', 'handR', rp(.18) + PR * .05), ('flame', 'head', big(FL[0]))] + [(f'flame{k}', 'head', big(FL[k])) for k in (1, 2, 3, 4)] + \
        [('fingersR1', 'handR', rp(.17)), ('fingersR2', 'fingersR1', rp(.335)), ('thumbR', 'handR', rp(.06) + V(0, 0, .06)), ('fingersL1', 'handL', lp(.16)), ('fingersL2', 'fingersL1', lp(.30) + UPL * .06),
         ('jaw', 'head', big(HEAD + V(0, -.01, .02))), ('mask', 'head', big(HEAD + V(.02, .06, .02)))] + [(f'robe{i}', 'root', (sin(i * pi / 4) * .95, 0, cos(i * pi / 4) * .95)) for i in range(ROBE)]
RIG = rg.Rig(BONES)

# ------------------------------------------------------------------------------------------------ wax

def runs(th, seed, n, wmin, wmax, lmin, lmax):
    """Drips round a rim: returns how far each angle hangs below the rim and how much of a ridge it is."""
    g = np.random.default_rng(seed); L, R = np.zeros_like(th), np.zeros_like(th)
    for k in range(n):
        c = (k + g.uniform(-.32, .32)) / n * 2 * pi; w = g.uniform(wmin, wmax); l = g.uniform(lmin, lmax) * (1.35 if g.random() < .3 else .8); x = np.abs((th - c + pi) % (2 * pi) - pi) / w; b = np.exp(-x ** 3.0 * .9); L = np.maximum(L, l * np.sqrt(np.maximum(1 - (x / 1.25) ** 2, 0)) ** .8); R = np.maximum(R, b)
    return L, R

def pour(ys, rx, rz, cz, cols, seed, drips, rows, edge, ridge=.05, bead=.028, tuck=.06, rough=.032, sq=1.0):
    """One curtain of wax: a loft through (ys, rx, rz, cz) whose lower edge runs down in drips. uv = (around, along)."""
    th = np.arange(cols) / cols * 2 * pi; L, R = runs(th, seed, *drips); R2 = runs(th, seed + 1, 27, .05, .09, 1, 1)[1]; P = np.zeros((rows + 2, cols, 3)); s = np.sign(np.sin(th)) * np.abs(np.sin(th)) ** sq; c = np.sign(np.cos(th)) * np.abs(np.cos(th)) ** sq; bott = edge - L
    yk = ys[::-1]
    for i in range(rows + 2):
        v = min(i / (rows - 1), 1.0); w = v ** .85; y = lerp(ys[0], bott, w) if i < rows else bott + (.02 if i == rows else .10); yy = np.clip(y, ys[-1], ys[0]); X = np.interp(yy, yk, rx[::-1]); Z = np.interp(yy, yk, rz[::-1]); C = np.interp(yy, yk, cz[::-1])
        d = ridge * (R - .35) * smooth(.05, .7, v) + .016 * (R2 - .4) * smooth(.1, .4, v) + bead * np.exp(-((v - .93) / .075) ** 2) * (.5 + .5 * R); q = np.stack([s * X, y, c * Z + C], 1); d = d + rough * 2 * (fbm(q, 4.5, seed, 2) - .5) * smooth(0, .2, v)
        if i == rows: d = d - tuck * .45
        if i == rows + 1: d = d - tuck
        P[i] = np.stack([s * (X + d), y, c * (Z + d) + C], 1)
    p = rg.grid(P[::-1], closed=True, deg=85); p.uv[:, 1] = 1 - p.uv[:, 1]; p.ridge = np.tile(R, rows + 2)[::-1] if False else np.concatenate([R] * (rows + 2)); return p

def wax(p, seed=0, top=2.4, bot=.0, tint=1.0, light=.55):
    y = p.v[:, 1]; c = p.curvature(); h = smooth(bot, top, y); base = lerp(DIRT * 1.9, WAX, np.power(h, 1.25)[:, None]) * tint; stain = smooth(.45, .75, fbm(p.v * V(1, .28, 1), 3.2, seed + 3)); base = lerp(base, OLDWAX * (.35 + .65 * h[:, None]), (.55 * stain)[:, None])
    p.paint(base, .5 - .16 * smooth(0, .5, c) + .22 * (1 - h), 0, clamp01(.30 + .6 * np.maximum(c, 0) + .2 * h) * (.10 + .90 * h)); p.shade(1 + light * np.maximum(c, 0) + .85 * np.minimum(c, 0)); p.mottle(9, .16, seed); p.shade(lerp(.75, 1.0, h)); p.mix(WAX * .72, smooth(.10, .55, c) * (1 - h) * .55 * smooth(.35, .6, fbm(p.v * V(1, .4, 1), 2.6, seed + 8))); return p

def robe():
    out = []; cols = 84; rows = 19; th = np.arange(cols) / cols * 2 * pi; L, R = runs(th, 5, 17, .10, .17, .2, .9); lob = fbm(np.stack([np.cos(th) * 1.7, np.sin(th) * 1.7, 0 * th], 1), 1.0, 8, 2); lob2 = runs(th + .35 * np.sin(th * 2 + 1) + .2 * np.sin(th * 3), 9, 10, .12, .28, .5, 1.0)[1]
    prof = [(1.18, .37, .33, .0, 0), (1.02, .405, .365, .0, 0), (.86, .45, .42, .0, .2), (.70, .50, .475, -.01, .4), (.55, .56, .54, -.02, .6), (.41, .63, .62, -.035, .8), (.29, .715, .71, -.055, 1), (.19, .81, .81, -.08, 1), (.115, .93, .93, -.11, .9), (.07, 1.07, 1.06, -.15, .7), (.052, 1.19, 1.17, -.19, .5), (.044, 1.29, 1.27, -.23, .3), (.0, 1.335, 1.315, -.25, .2)]
    Y, X, Z, C, W = [np.array(q) for q in zip(*prof)]; k0 = np.linspace(0, len(prof) - 1, rows); P = []; back = np.maximum(-np.cos(th), 0) ** 1.6
    for k in k0:
        y, x, z, c, w = [np.interp(k, np.arange(len(prof)), q) for q in (Y, X, Z, C, W)]; o = smooth(6.5, 12, k); d = .085 * w * (R - .42) + .05 * w * (fbm(np.stack([np.cos(th), np.full(cols, y) * .7, np.sin(th)], 1), 4, 11, 2) - .5) + o * (.62 * (lob - .5) + .15 * (lob2 - .4)); tr = o * back * .62 + smooth(3, 9, k) * back * .10
        yy = y + .030 * o * (1 - smooth(10.8, 12, k)) * (lob2 - .3); P.append(np.stack([np.sin(th) * (x + d), np.maximum(yy, 0 if k > 11.9 else .012), np.cos(th) * (z + d + tr) + c], 1))
    p = rg.grid(np.array(P)[::-1], closed=True, deg=85); wax(p, 1, 2.1, -.10, .80, .8); rim = p.v[:, 1] < .06; p.mix(WAX * .55, smooth(.075, .045, p.v[:, 1]) * .55 * smooth(.3, .6, fbm(p.v, 3.0, 77))); rr = np.linalg.norm(p.v[:, [0, 2]], axis=1); p.shade(np.where(rim, .75, 1.0)); p.mix(DIRT * .6, smooth(.25, .0, p.v[:, 1]) * smooth(.5, .7, fbm(p.v, 5, 2)) * .6); out.append(robe_skin(p))
    b = pour([1.95, 1.7, 1.5, 1.2, .9, .6, .3], [.335, .335, .355, .41, .485, .58, .70], [.265, .275, .30, .355, .445, .55, .69], [-.03, .0, .01, .0, 0, -.02, -.05], 76, 21, (15, .10, .155, .14, .52), 16, .95, ridge=.075, bead=.05, tuck=.12); wax(b, 4, 2.45, .05, .92, .7); out.append(robe_skin(b))
    return out

def robe_skin(p):
    v = p.v; y = v[:, 1]; a = (np.arctan2(v[:, 0], v[:, 2]) / (pi / 4)) % ROBE; i = np.floor(a).astype(int) % ROBE; f = a - np.floor(a); f = f * f * (3 - 2 * f); t = smooth(1.35, .22, y) ; W = np.zeros((len(v), ROBE + 5)); N = np.arange(len(v)); W[N, i] = t * (1 - f); W[N, (i + 1) % ROBE] = t * f
    s = smooth(1.52, 1.78, y); up = 1 - t; W[:, ROBE] = up * (1 - s); W[:, ROBE + 1] = up * s
    c = smooth(1.80, 1.98, y); W[:, ROBE + 4] = W[:, ROBE + 1] * c; W[:, ROBE + 1] *= 1 - c
    return p.skin_top2([f'robe{k}' for k in range(ROBE)] + ['hips', 'spine', 'legL', 'legR', 'chest'], W)

def mantle():
    """The upper pour: over the shoulders and down the chest, thickest where the candles stood."""
    p = pour([2.50, 2.44, 2.38, 2.30, 2.16, 1.98, 1.7, 1.3], [.125, .20, .33, .455, .53, .545, .53, .52], [.115, .175, .245, .295, .335, .355, .36, .37], [.05, .02, -.02, -.045, -.05, -.04, -.02, 0], 72, 33, (13, .12, .20, .08, .36), 15, 1.78, ridge=.06, bead=.055, tuck=.11, sq=.9)
    wax(p, 7, 2.5, .75, 1.0, .7); x, y = p.v[:, 0], p.v[:, 1]; a = smooth(.27, .50, np.abs(x)) * .55 * smooth(1.35, 1.9, y); return p.skin_top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (x > 0), a * (x <= 0)], 1))

def sleeve(s, e, h, side):
    """A hanging sleeve: the wax ran down from the arm and set. Its mouth hangs open under the wrist."""
    d1, d2 = norm(e - s), norm(h - e); pts = [s - d1 * .06, s + d1 * .10, s + d1 * .28, s + d1 * .46, e - d1 * .03, e + d2 * .12, e + d2 * .26, e + d2 * .40, e + d2 * .47]; r = [.12, .155, .15, .145, .15, .16, .185, .215, .205]; droop = [0, .0, .02, .04, .07, .12, .19, .27, .26]; cols = 18; P = []; th = np.arange(cols) / cols * 2 * pi; g = runs(th, 40 + side, 6, .25, .4, .5, 1)[1]
    T, S, N = rg.frames_along(np.array(pts), V(0, 0, 1)); down = V(0, -1, 0)
    for i, q in enumerate(pts):
        n1 = down - T[i] * (down @ T[i]); n1 = norm(n1) if np.linalg.norm(n1) > .25 else norm(n1 + V(0, 0, -.3)); n2 = np.cross(T[i], n1); u, w = np.cos(th), np.sin(th); rr = r[i] * (1 + .10 * (g - .4) * smooth(1, 5, i)); hang = np.maximum(u, 0) ** 1.4 * droop[i] * (1 + .35 * (g - .5) * (i > 5)); P.append(q + np.outer(rr * u + hang * .35, n1) + np.outer(rr * w * .92, n2) + np.outer(hang * .75 * (1 - abs(T[i] @ down) ** 2 * .9), down))
    p = rg.sheet(np.array(P), .03, closed=True, deg=80); c = p.v.mean(0); p2 = rg.outward(p) if False else p
    n = p.vnormals(); m = p.uv[:, 2] < .5; ax = np.array(pts)[np.clip(np.round(p.uv[:, 1] * (len(pts) - 1)).astype(int), 0, len(pts) - 1)]
    if np.einsum('ij,ij->i', n[m], (p.v - ax)[m]).mean() < 0: p = rg.sheet(np.array(P), .03, closed=True, deg=80, flip=True)
    wax(p, 50 + side, 2.4, .6, .98, .7); p.shade(np.where(p.uv[:, 2] > .5, .22, 1)); S1 = 'L' if side > 0 else 'R'; p.skin2('arm' + S1, 'fore' + S1, smooth(.40, .62, p.uv[:, 1])); out = [p]
    rng = np.random.default_rng(60 + side)
    for k in range(6):
        j = int(np.argmin(np.abs(((th - (k - 2.5) * .42) + pi) % (2 * pi) - pi))); b = P[-1][j]; dr = rg.drip(b + V(0, .015, 0), rng.uniform(.10, .30), rng.uniform(.018, .028), 5, rows=4); out.append(wax(dr, 70 + k, 2.4, .5).skin('fore' + S1))
    return out

# ------------------------------------------------------------------------------------------------ hands

def hand_r():
    f, n, z = FR0, PR, norm(np.cross(FR0, PR)); z = z if z[2] > 0 else -z; at = lambda a, b, c: HR + f * a + n * b + z * c; w0 = V(-.66, 1.74, -.04)
    def fn(p):
        d = rg.smin(rg.sd_bone(p, HR - f * .34, at(-.02, 0, 0), .046, .034), rg.sd_ball((p - HR) @ np.stack([f, n, z], 1), (.09, 0, 0), (.115, .032, .066)), .05)
        for k, (c, l, sp) in enumerate(((.050, .30, .16), (.018, .345, .04), (-.016, .33, -.07), (-.048, .27, -.20))):
            q0, q1, q2, q3 = at(.15, .0, c), at(.17 + l * .42, .008, c + sp * .10), at(.17 + l * .74, .045, c + sp * .17), at(.17 + l * 1.0, .105, c + sp * .20); fd = rg.smin(rg.smin(rg.sd_bone(p, q0, q1, .0175, .0145), rg.sd_bone(p, q1, q2, .0145, .0125), .006), rg.sd_bone(p, q2, q3, .0125, .006), .006)
            for q, r in ((q0, .0225), (q1, .0195), (q2, .0165)): fd = rg.smin(fd, rg.sd_ball(p, q, r), .008)
            d = rg.smin(d, fd, .012)
        t = [at(.035, .015, .05), at(.115, .045, .115), at(.20, .075, .135), at(.275, .10, .125)]; td = rg.smin(rg.smin(rg.sd_bone(p, t[0], t[1], .024, .017), rg.sd_bone(p, t[1], t[2], .0175, .014), .008), rg.sd_bone(p, t[2], t[3], .0135, .006), .006); return rg.smin(d, td, .018)
    p = rg.sculpt(fn, HR - .52, HR + .56, .0125, 1000); q = p.v - HR; a, b, c = q @ f, q @ n, q @ z; skin_paint(p, 3); p.mix(HOLLOW * 1.4, smooth(.36, .50, a) * .75); p.mix(WAX * .8, smooth(-.05, -.22, a) * .85)
    thumb = (c > .068) & (a > .04) & (a < .30) & (b + .4 * (c - .07) > -.02) & (c > .05 + .10 * np.maximum(a - .16, 0) * 4); W = np.stack([smooth(-.03, -.12, a), smooth(-.12, -.03, a) * smooth(.21, .13, a), smooth(.13, .21, a) * smooth(.37, .30, a), smooth(.30, .37, a), 0 * a], 1); W[thumb] = 0; W[thumb, 4] = 1; W[thumb, 1] = smooth(.09, .05, a[thumb]); p.v = HR + (p.v - HR) * lerp(1.0, GS, smooth(-.3, 0, a))[:, None]; return p.skin_top2(['foreR', 'handR', 'fingersR1', 'fingersR2', 'thumbR'], W)

def hand_l():
    """Palm up, fingers curved round something the size of a child's head, or of nothing."""
    f, u = FL0, UPL; s = np.cross(u, f); s = s if s[2] > 0 else -s; at = lambda a, b, c: HL + f * a + u * b + s * c
    def fn(p):
        d = rg.smin(rg.sd_bone(p, HL - f * .36, at(-.02, 0, 0), .048, .035), rg.sd_ball((p - HL) @ np.stack([f, u, s], 1), (.09, 0, 0), (.115, .030, .068)), .05)
        for k, (c, l, sp) in enumerate(((-.050, .29, -.10), (-.017, .335, -.03), (.017, .325, .05), (.050, .27, .15))):
            q0, q1, q2, q3 = at(.145, .0, c), at(.145 + l * .40, .035, c + sp * .12), at(.145 + l * .66, .115, c + sp * .2), at(.145 + l * .74, .205, c + sp * .22); fd = rg.smin(rg.smin(rg.sd_bone(p, q0, q1, .0175, .0145), rg.sd_bone(p, q1, q2, .0145, .0125), .006), rg.sd_bone(p, q2, q3, .0125, .006), .006)
            for q, r in ((q0, .022), (q1, .0195), (q2, .0165)): fd = rg.smin(fd, rg.sd_ball(p, q, r), .008)
            d = rg.smin(d, fd, .012)
        t = [at(.03, .015, .055), at(.10, .05, .12), at(.175, .10, .15), at(.235, .15, .145)]; return rg.smin(d, rg.smin(rg.smin(rg.sd_bone(p, t[0], t[1], .024, .017), rg.sd_bone(p, t[1], t[2], .017, .0135), .008), rg.sd_bone(p, t[2], t[3], .0135, .006), .006), .018)
    p = rg.sculpt(fn, HL - V(.46, .20, .42), HL + V(.44, .34, .40), .0125, 950); q = p.v - HL; a = q @ f; skin_paint(p, 4); p.mix(HOLLOW * 1.4, smooth(.12, .24, q @ u) * .6); p.mix(WAX * .8, smooth(-.05, -.22, a) * .85); th = (q @ s) > .085
    W = np.stack([smooth(-.03, -.12, a), smooth(-.12, -.03, a) * np.where(th, 1, smooth(.20, .12, a)), np.where(th, 0, smooth(.12, .20, a) * smooth(.33, .27, a)), np.where(th, 0, smooth(.27, .33, a))], 1); p.v = HL + (p.v - HL) * lerp(1.0, GS, smooth(-.3, 0, a))[:, None]; return p.skin_top2(['foreL', 'handL', 'fingersL1', 'fingersL2'], W)

def skin_paint(p, seed):
    p.paint(SKIN, .55, 0, .12).mottle(14, .22, seed); c = p.curvature(); p.shade(1 + .55 * np.maximum(c, 0) + 1.0 * np.minimum(c, 0)); return p

# ------------------------------------------------------------------------------------------------ head

def head_sdf(p):
    q = p - HEAD; x, y, z = q[..., 0], q[..., 1], q[..., 2]; m = np.stack([np.abs(x), y, z], -1); B, C, s = rg.sd_ball, rg.sd_bone, rg.smin
    d = B(m, (0, .135, -.035), (.128, .135, .160)); d = s(d, B(m, (0, .03, .055), (.092, .125, .098)), .05)                      # skull, face
    d = s(d, C(m, (0, .088, .150), (.082, .092, .100), .022, .020), .025)                                                            # brow
    d = s(d, C(m, (.072, .000, .112), (.108, .025, .020), .019, .016), .025)                                                         # cheekbones
    d = s(d, C(m, (0, -.118, .118), (.058, -.095, .055), .025, .021), .03); d = s(d, C(m, (.058, -.095, .055), (.092, -.005, -.02), .020, .018), .03)   # jaw
    d = rg.smax(d, -B(m, (.078, -.045, .098), (.030, .052, .040)), .030)                                                             # hollow cheeks
    d = rg.smax(d, -B(m, (.047, .052, .162), (.033, .027, .042)), .018)                                                              # sockets
    d = s(d, C(m, (0, .072, .150), (0, -.008, .200), .012, .021), .014); d = s(d, B(m, (.018, -.014, .172), (.014, .012, .016)), .012)   # nose
    d = rg.smax(d, -C(m, (0, -.064, .172), (.032, -.074, .148), .0115, .008), .010); d = s(d, C(m, (0, -.046, .160), (.034, -.060, .140), .0085, .007), .010); d = s(d, C(m, (0, -.084, .150), (.030, -.088, .132), .010, .008), .010)   # mouth, corners down
    d = s(d, B(m, (.045, .048, .128), .0215), .004)                                                                                  # eyes
    d = s(d, C(m, (.130, .045, -.03), (.128, .000, -.02), .020, .014), .012); return s(d, C(q, (0, -.05, -.05), (0, -.20, -.07), .072, .085), .04)       # ears, neck

def head():
    p = rg.sculpt(head_sdf, HEAD + V(-.20, -.24, -.24), HEAD + V(.20, .32, .27), .0095, 1750); q = p.v - HEAD; skin_paint(p, 5); ax = np.abs(q[:, 0]); g = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((q[:, 1] - c[1]) / r[1]) ** 2 + ((q[:, 2] - c[2]) / r[2]) ** 2))
    p.mix(HOLLOW, np.clip(1.25 * g((.047, .052, .13), (.036, .030, .04)), 0, 1) * .93); p.mix(HOLLOW * 1.6, .75 * g((.080, -.045, .09), (.026, .045, .05))); p.mix(HOLLOW, .9 * g((0, -.066, .16), (.036, .013, .03))); eye = np.linalg.norm(np.stack([ax - .045, q[:, 1] - .050, q[:, 2] - .150], 1), axis=1) < .0125; p.mix(V(.62, .58, .50), eye * 1.0); p.rough = np.where(eye, .15, p.rough); p.mix(V(.42, .20, .15), .35 * g((0, .0, .19), (.02, .03, .03)))
    j = smooth(-.045, -.075, q[:, 1] - .10 * (q[:, 2] - .10)) * smooth(-.03, .06, q[:, 2]); return [p.skin2('head', 'jaw', j)]

def mask():
    """Half the face gone under wax, with a beard of drips. Skinned to `mask`."""
    def fn(p):
        q = p - HEAD; x, y, z = q[..., 0], q[..., 1], q[..., 2]; h = head_sdf(p); edge = .012 + .030 * np.sin(y * 34) * (y < .10) + .075 * smooth(.05, .16, y) * -1 + .02 * np.sin(y * 71 + 1); d = rg.smax(h - .024 - .014 * np.sin(x * 46 + 2) * smooth(.15, -.1, y), edge - x, .02); d = rg.smax(d, -.135 - y, .02); d = rg.smax(d, -(z + .10), .03)
        rng = np.random.default_rng(3)
        for k in range(9):
            a = .012 + k * .0145; t = HEAD + V(a, -.085 + .010 * k, .150 - .011 * k); l = rng.uniform(.10, .27) * (1 - .045 * k); b = t + V(.006, -l, .012); d = rg.smin(d, rg.smin(rg.sd_bone(p, t, b, .021, .0115), rg.sd_ball(p, b, (.0165, .026, .0165)), .02), .022)
        for a, l in ((-.030, .13), (-.060, .09)): t = HEAD + V(a, -.105, .125); d = rg.smin(d, rg.sd_bone(p, t, t + V(0, -l, .01), .015, .009), .012)
        return d
    p = rg.sculpt(fn, HEAD + V(-.12, -.42, -.18), HEAD + V(.20, .26, .27), .0105, 1100); wax(p, 9, 2.75, 1.9, 1.08, .8); return p.skin('mask')

def crown():
    """Candle stubs fused to the skull, wax poured over the brow and down the neck."""
    def fn(p):
        q = p - HEAD; h = head_sdf(p); y, z = q[..., 1], q[..., 2]; a = np.arctan2(q[..., 0], z); low = .155 - .05 * np.cos(a) * -1 - .10 * smooth(1.2, 2.6, np.abs(a)) + .028 * np.sin(a * 7 + 1) + .016 * np.sin(a * 13); d = rg.smax(h - .024, low - y, .02)
        for k, (g, hh, r, lit) in enumerate(CANDLES): b = candle_base(g); d = rg.smin(d, rg.sd_ball(p, b + V(0, .0, 0), (.054, .040, .054)), .03); o = norm(V(sin(math.radians(g)), 0, cos(math.radians(g)))); t = b + o * .035; d = rg.smin(d, rg.sd_bone(p, t, t + V(o[0] * .012, -.10 - .07 * ((k * 5) % 3) / 2, o[2] * .010), .017, .011), .02)
        return d
    p = rg.sculpt(fn, HEAD + V(-.27, -.12, -.29), HEAD + V(.27, .34, .26), .0125, 1300); wax(p, 12, 2.8, 2.2, 1.0, .8); p.skin('head'); out = [p]
    for k, (a, h, r, lit) in enumerate(CANDLES):
        b, ax = candle_base(a), candle_axis(a); n = 6; t = np.linspace(0, 1, n); path = [b + ax * (h * x) + V(sin(k + x * 2) * .006, 0, cos(k * 2 + x * 2) * .006) for x in t]; rad = r * (1.12 - .16 * t + .06 * np.sin(t * 9 + k)); path += [path[-1] + ax * .004, path[-1] - ax * .008]; rad = np.concatenate([rad, [r * .82, r * .45]])
        c = rg.tube(path, rad, 9, deg=60, cap=(False, True)); wax(c, 20 + k, 2.9, 2.2, 1.12, .5); top = smooth(.13 if lit is not None else .05, 0, h - (c.v - b) @ ax)
        if lit is not None: c.emis = .62 * top ** 1.6; c.trans = np.maximum(c.trans, top); c.mix(V(.95, .62, .28), top * .6)
        else: c.mix(SOOT, top * .75)
        out.append(c.skin('head')); out.append(rg.tube([path[5] - ax * .005, path[5] + ax * .035], [.0045, .003], 4).paint(SOOT, .9).skin('head'))
        for m in range(2): g = 2.4 * k + m * 2.9; o = V(sin(g), 0, cos(g)); out.append(wax(rg.drip(b + ax * h * .97 + o * r * .92, h * (.55 + .3 * m) + .02, .010, 4, rows=4), 80 + k, 2.9, 2.2, 1.1).skin('head'))
    return out

def shoulder_candles():
    out = []; spots = [(.40, 2.31, -.10, .15, .036), (.33, 2.36, -.16, .09, .040), (.47, 2.24, -.02, .07, .038), (.44, 2.22, -.19, .12, .032), (-.38, 2.33, -.12, .07, .040), (-.45, 2.25, -.07, .13, .034), (-.30, 2.36, -.19, .17, .033), (.10, 2.38, -.25, .12, .036), (-.10, 2.36, -.26, .08, .040)]
    for k, (x, y, z, h, r) in enumerate(spots):
        b = V(x, y - .05, z); ax = norm(V(x * .35, 1, z * .5)); t = np.linspace(0, 1, 4); path = [b + ax * (h + .05) * q for q in t]; path += [path[-1] - ax * .010]; c = rg.tube(path, list(r * (1.25 - .3 * t)) + [r * .5], 8, deg=60, cap=(False, True)); wax(c, 90 + k, 2.5, 1.8, 1.05); c.mix(SOOT, smooth(.04, 0, h + .05 - (c.v - b) @ ax) * .8); out.append(c.skin('chest')); out.append(rg.tube([path[3], path[3] + ax * .03], [.005, .003], 4).paint(SOOT, .9).skin('chest'))
    return out

def chain_of_office():
    """The one thing the wax has not covered: an abbot's iron chain and the key to the last door."""
    out = []; K = 23
    for i in range(K):
        u = i / (K - 1) * 2 - 1; a = u * 1.05; y = 2.30 - .50 * (1 - abs(u) ** 1.7); r = np.interp(y, [1.7, 1.98, 2.16, 2.30], [.385, .385, .355, .325]); r = r + .035; c = V(sin(a) * r * .95, y, cos(a) * r + .045); tang = norm(V(cos(a) * .5, .9 * np.sign(u) * abs(u) ** .7, -sin(a) * .3)); n = norm(V(sin(a), .25, cos(a))); w = np.cross(tang, n); k = i % 2
        pts = [c + tang * .040 * cos(q) + (w if k else n * .6 + w * .5) * .022 * sin(q) for q in np.linspace(0, 2 * pi, 7)]; out.append(rg.tube(pts, .0095, 3, cap=(False, False), deg=80).paint(IRON * 1.3, .4, 1).skin('chest'))
    c = V(0, 1.745, .455); out.append(rg.tube([c + V(0, .05, 0), c + V(0, -.20, .01)], [.013, .013], 6).paint(IRON * 1.4, .36, 1).skin('chest')); out.append(rg.tube([c + V(0, .05 + .045 + .045 * sin(q), 0) + V(.045 * cos(q), 0, 0) for q in np.linspace(0, 2 * pi, 9)], .011, 5, cap=(False, False), deg=80).paint(IRON * 1.4, .36, 1).skin('chest'))
    for dy, w in ((-.155, .06), (-.19, .045)): out.append(rg.tube([c + V(0, dy, .01), c + V(w, dy, .01)], .012, 4).paint(IRON * 1.4, .36, 1).skin('chest'))
    return out

def headgroup():
    out = head() + [mask()] + crown()
    for p in out: p.v = big(p.v)
    return out

def build():
    parts = robe() + [mantle(), hand_r(), hand_l()] + sleeve(V(-.36, 2.26, -.04), V(-.66, 1.74, -.04), HR, -1) + sleeve(V(.36, 2.26, -.04), V(.58, 1.76, .16), HL, 1) + headgroup() + shoulder_candles() + chain_of_office()
    return rg.Model(parts, RIG, ao_dist=1.0)

if __name__ == '__main__':
    from osmer_anim import main
    main(build, RIG)
