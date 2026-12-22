"""The Mourner: hooded shroud with a split hem, one pauldron, a bladed candle snuffer and a lantern on a chain.
Usage: python3.13 tools/art/mourner.py [--preview DIR] [--clips a,b] [--no-export]"""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import rig as rg
from lib.rig import V, Part, smooth, fbm, noise, norm, lerp

pi_ = math.pi
INK, ASH, BONE = V(.034, .036, .046), V(.21, .195, .175), V(.46, .40, .31)
# She wears the only dyed cloth in the abbey: madder, the red of the wool by Ida's fire. Nobody she went to finish has any colour left.
MADDER, LINING, GOLD, BRASS = V(.170, .0085, .011), V(.40, .165, .040), V(.50, .27, .075), V(.62, .38, .12)
LEATHER, IRON, STEEL, WOOD, SKINV = V(.075, .047, .032), V(.17, .17, .18), V(.52, .52, .54), V(.10, .06, .038), V(.012, .011, .012)

# ------------------------------------------------------------------------------------------------ skeleton
F0R = norm(V(-.50, -.84, .14)); F0L = F0R * V(-1, 1, 1)
HANDR = V(-.545, 1.0, .03); HANDL = HANDR * V(-1, 1, 1); GRIP = HANDR + norm(HANDR - V(-.395, 1.235, -.01)) * rg.Biped.PALM
PANELS = {'hemFL': 30, 'hemSL': 90, 'hemBL': 150, 'hemBR': 210, 'hemSR': 270, 'hemFR': 330}

def ring(deg, r, y, sq=0.82):
    a = math.radians(deg); return V(math.sin(a) * r, y, math.cos(a) * r * sq)

BONES = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .98, 0)), ('spine', 'hips', (0, 1.12, -.005)), ('chest', 'spine', (0, 1.30, -.01)), ('neck', 'chest', (0, 1.53, -.01)), ('head', 'neck', (0, 1.62, .01)),
         ('armL', 'chest', (.205, 1.465, -.01)), ('foreL', 'armL', (.395, 1.235, -.01)), ('handL', 'foreL', HANDL), ('armR', 'chest', (-.205, 1.465, -.01)), ('foreR', 'armR', (-.395, 1.235, -.01)), ('handR', 'foreR', HANDR),
         ('legL', 'hips', (.10, .94, 0)), ('shinL', 'legL', (.115, .51, .015)), ('footL', 'shinL', (.12, .09, -.02)), ('legR', 'hips', (-.10, .94, 0)), ('shinR', 'legR', (-.115, .51, .015)), ('footR', 'shinR', (-.12, .09, -.02)),
         ('weapon', 'handR', GRIP), ('tip', 'weapon', GRIP), ('chain', 'hips', (.30, .955, .07)), ('lantern', 'chain', (.30, .72, .07)), ('flame', 'lantern', (.30, .52, .07)),
         ('pauldron', 'chest', (.205, 1.465, -.01)), ('hood', 'head', (0, 1.70, -.12)), ('tail1', 'chest', (0, 1.30, -.20)), ('tail2', 'tail1', (0, .86, -.27))]
for n, a in PANELS.items(): BONES += [(n + '1', 'hips', ring(a, .185, .93)), (n + '2', n + '1', ring(a, .29, .52))]
RIG = rg.Rig(BONES); WF = rg.weapon_bind(RIG); TIPW = V(.52, .70, 0); RIG.rest[RIG.index['tip']] = GRIP + WF @ TIPW

def on_weapon(p): return p.moved(WF, GRIP)

# ------------------------------------------------------------------------------------------------ pieces

def cloth(p, base, seed=0, inner=.45, rough=.92, hem=None, trans=.0):
    """Woven cloth: mottled, worn on ridges, dirty at the hem, dark inside."""
    p.paint(base, rough, 0, trans); p.mottle(5, .22, seed).mottle(23, .12, seed + 5).edges(.9, .75)
    if hem is not None: p.shade(lerp(.42, 1.0, smooth(hem[0], hem[1], p.v[:, 1])))
    p.shade(np.where(p.uv[:, 2] > .5, inner, 1.0)); return p

def torso():
    prof = [(.90, .185, .145, 0), (.985, .172, .135, 0), (1.06, .168, .132, .004), (1.16, .180, .138, .006), (1.27, .200, .150, .004), (1.37, .210, .150, -.002), (1.46, .180, .125, -.008), (1.53, .10, .09, -.01)]
    P = []; c = 26
    for y, a, b, z in prof:
        th = np.arange(c) / c * 2 * math.pi; fold = 1 + .035 * np.sin(th * 7 + y * 3) * smooth(1.5, 1.2, y) + .02 * np.sin(th * 13 + 1); P.append(np.stack([np.sin(th) * a * fold, np.full(c, y), np.cos(th) * b * fold + z], 1))
    p = rg.grid(np.array(P), closed=True, deg=80); cloth(p, INK * 1.3, 1); return p.skin_chain(['hips', 'spine', 'chest'], np.interp(p.v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2]))

def panel(name, deg, k):
    rows, cols = 12, 9; half = 38; P = np.zeros((rows, cols, 3)); rnd = noise(np.array([[k * 3.1, j * .9, 0] for j in range(cols)]), 1.0, 5)
    lay = .012 if k % 2 else 0.0; hemy = .13 + (.05 if 'F' in name else -.035 if 'B' in name else 0) + .13 * (rnd - .3) + .05 * np.abs(np.linspace(-1, 1, cols)) ** 2
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols):
            a = lerp(-1, 1, j / (cols - 1)); w = half * (1 - .16 * smooth(.45, 1, t)); y = lerp(.955, hemy[j], t); r = np.interp(y, [.05, .3, .6, .86, .96], [.455, .385, .30, .215, .178]) + lay
            r += (.012 + .036 * t) * math.cos(a * math.pi * 2.0 + k) * smooth(.12, .5, t); r += .05 * smooth(.6, 1, t) * (1 - abs(a)) * (.5 if 'F' in name else 1)
            P[i, j] = ring(deg + a * w, r, y, .84 if not 'B' in name else .92)
    p = rg.sheet(P[::-1], .012, deg=75); cloth(p, MADDER * .62, 10 + k, hem=(-.10, .75)); p.mix(LINING, (p.uv[:, 2] > .5) * .85)
    h = p.v[:, 1]; edge = smooth(.90, 1.0, np.abs(p.uv[:, 0] * 2 - 1)); p.mix(GOLD * .55, edge * .5 * (p.uv[:, 2] < .5)); p.mix(V(.13, .12, .11), smooth(.24, .04, h) * fbm(p.v, 14, 3) * .55)
    return p.skin_chain(['hips', name + '1', name + '2'], np.interp(h, [.36, .60, .74, .93], [2, 1.1, .95, 0]))

def under():
    P = []; c = 20
    for y, a, b in [(.93, .150, .112), (.80, .150, .112), (.68, .150, .115), (.56, .155, .120)]:
        th = np.arange(c) / c * 2 * math.pi; P.append(np.stack([np.sin(th) * a, y + .03 * np.sin(th * 5) * (y < .5), np.cos(th) * b * (1 + .05 * np.sin(th * 9))], 1))
    p = rg.sheet(np.array(P[::-1]), .01, closed=True, deg=80); cloth(p, V(.034, .027, .026), 21, inner=.3); x, y = p.v[:, 0], p.v[:, 1]; s = smooth(.93, .66, y); l = smooth(-.13, .13, x)
    return p.skin_top2(['hips', 'legL', 'legR'], np.stack([(1 - s) * 1.0, s * l, s * (1 - l)], 1))

def leg():
    th = rg.tube([(.10, .92, 0), (.108, .72, .008), (.115, .55, .015), (.117, .48, .012)], [.088, .078, .064, .060], 8, deg=80).paint(V(.030, .026, .026), .9); th.skin2('legL', 'shinL', smooth(.57, .46, th.v[:, 1]))
    boot = rg.sculpt(lambda p: rg.smin(rg.smin(rg.smin(rg.sd_bone(p, (.117, .50, .012), (.12, .30, -.012), .068, .070), rg.sd_bone(p, (.12, .30, -.012), (.12, .11, -.02), .066, .050), .03), rg.sd_ball(p, (.12, .055, -.035), (.050, .055, .058)), .04),
                     rg.smax(rg.sd_bone(p, (.12, .055, .0), (.125, .035, .135), .052, .042), .004 - p[..., 1], .01), .05), (.02, -.02, -.12), (.22, .60, .22), .013, 300)
    y = boot.v[:, 1]; boot.paint(LEATHER * .75, .62).mottle(12, .3, 3).edges(.6, .5); wrap = (np.sin(y * 95 + boot.v[:, 0] * 14) > .1) & (y > .17) & (y < .47); boot.mix(BONE * .33, wrap * .55); boot.shade(lerp(.5, 1, smooth(0, .3, y)))
    boot.skin_chain(['legL', 'shinL', 'footL'], np.interp(y, [.08, .15, .46, .53], [2, 1, 1, .4])); return [th, boot]

def mantle():
    rows, cols = 9, 44; P = np.zeros((rows, cols, 3)); th = np.arange(cols) / cols * 2 * math.pi; tat = noise(np.stack([np.cos(th) * 3.1, np.sin(th) * 3.1, 0 * th], 1), 1.6, 9)
    for i in range(rows):
        t = i / (rows - 1); sx, cz = np.sin(th), np.cos(th); X = np.interp(t, [0, .15, .35, .55, .8, 1], [.095, .15, .240, .328, .388, .412]); Z = np.interp(t, [0, .15, .35, .6, 1], [.085, .125, .165, .195, .222])
        drop = np.interp(t, [0, .15, .35, .55, .8, 1], [1.565, 1.545, 1.505, 1.44, 1.32, 1.21]); fz = np.interp(t, [0, .2, .5, 1], [1.565, 1.52, 1.41, 1.19]); s = np.abs(sx) ** 1.6; y = drop * s + fz * (1 - s)
        y = y - smooth(.5, 1, t) * (.10 * np.maximum(-cz, 0) ** 2 + .05 * np.maximum(cz, 0) ** 6) - smooth(.6, 1, t) * .10 * (tat - .5)
        fold = 1 + (.075 * np.sin(th * 9 + 1.0) + .03 * np.sin(th * 15)) * smooth(.3, 1, t); P[i] = np.stack([np.sign(sx) * np.abs(sx) ** .88 * X * fold, y, np.sign(cz) * np.abs(cz) ** .92 * Z * fold - .012], 1)
    p = rg.sheet(P[::-1], .014, closed=True, deg=75); cloth(p, MADDER * 1.1, 31, inner=.25); e = 1 - p.uv[:, 1]; p.shade(lerp(1.08, .62, smooth(.35, 1, 1 - p.uv[:, 1]))); p.mix(GOLD * .7, smooth(.90, .97, e) * .7)
    x, y = p.v[:, 0], p.v[:, 1]; a = smooth(.15, .32, np.abs(x)) * .86
    return p.skin_top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (x > 0), a * (x <= 0)], 1))

def tail():
    rows, cols = 12, 8; P = np.zeros((rows, cols, 3))
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols):
            a = lerp(-1, 1, j / (cols - 1)); hem = .36 + .12 * noise(V(j * .9, 3, 1), 1, 4) - .06 * (1 - abs(a)) + (.10 if j == 5 else 0); y = lerp(1.44, hem, t); w = np.interp(t, [0, .3, 1], [.13, .165, .15])
            z = -np.interp(y, [.3, .6, .9, 1.2, 1.35, 1.45], [.50, .43, .33, .235, .195, .155]) + .045 * abs(a) ** 2 - .028 * math.cos(a * 6.5) * smooth(.15, .7, t); P[i, j] = (a * w + .012 * math.sin(t * 7), y, z)
    P = P[:, ::-1]; p = rg.sheet(P[::-1], .012, deg=75); cloth(p, MADDER * .9, 41, inner=.3); y = p.v[:, 1]; p.shade(lerp(.45, 1, smooth(.35, 1.25, y))); p.mix(GOLD * .5, smooth(.88, 1, np.abs(p.uv[:, 0] * 2 - 1)) * .6)
    return p.skin_chain(['chest', 'tail1', 'tail2'], np.interp(y, [.70, .95, 1.18, 1.36], [2, 1.1, .9, 0]))

def hood():
    # centre y, centre z, half width, half height, lean of the ring
    K = [(1.672, .160, .112, .162, .050), (1.684, .135, .130, .180, .038), (1.692, .085, .148, .188, .025), (1.698, .02, .160, .186, .010), (1.690, -.05, .155, .176, 0), (1.672, -.115, .130, .152, -.01), (1.642, -.170, .096, .110, -.01), (1.600, -.222, .060, .066, -.01), (1.548, -.262, .032, .034, 0), (1.490, -.285, .008, .010, 0)]
    cols = 22; P = []
    for i, (y, z, w, h, lean) in enumerate(K):
        th = np.arange(cols) / cols * 2 * math.pi; s, c = np.sin(th), np.cos(th); ww = w * np.where(c > 0, np.abs(s) ** (1 + .45 * np.maximum(c, 0)) * np.sign(s) + 0, np.sign(s) * np.abs(s) ** .75)
        crease = 1 + (.045 * np.cos(th * 4 + i * .35) * np.abs(np.sin(th)) + .035 * np.abs(np.sin(i * 1.9 + np.abs(((th + pi_) % (2 * pi_)) - pi_) * 1.6)) + .05 * np.exp(-((((th + pi_) % (2 * pi_)) - pi_) / .16) ** 2)) * (i > 0) * (i < 8); P.append(np.stack([ww * crease, y + h * c * crease, z + lean * c - .028 * (1 - np.abs(c)) * (i == 0)], 1))
    p = rg.sheet(np.array(P)[::-1], .017, closed=True, deg=75, flip=True); cloth(p, MADDER * .95, 51, inner=.07); front = p.uv[:, 1]; th = np.abs(((p.uv[:, 0] + .5) % 1) - .5); p.mix(GOLD * .6, np.maximum(smooth(.80, .86, front), smooth(.035, .012, th) * smooth(.25, .5, front) * .8) * (p.uv[:, 2] < .5) * .85); p.shade(np.where(p.uv[:, 2] < .5, 1 + .25 * smooth(1.6, 1.88, p.v[:, 1]), 1))
    p.skin2('head', 'hood', smooth(-.11, -.23, p.v[:, 2]))
    face = rg.ellipsoid((0, 1.665, .045), (.088, .125, .088), 10, 8).paint(SKINV, .95); wrap = (face.v[:, 1] < 1.655); face.mix(BONE * .22, wrap * (.75 + .25 * np.sin(face.v[:, 1] * 160))); face.skin('head')
    # layered cowl
    out = [p, face]
    for k, (y, r, h) in enumerate([(1.545, .150, .050), (1.500, .178, .045)]):
        th = np.linspace(0, 2 * math.pi, 27)[:-1]; path = np.stack([np.sin(th) * r * 1.0, y + .018 * np.sin(th * 2 + k * 2) - .035 * np.maximum(np.cos(th), 0) ** 2 * (1 + k), np.cos(th) * r * .82 - .005], 1); n = len(path); rr = 6; Q = np.zeros((n, rr, 3))
        for i in range(n):
            o = norm(path[i] * V(1, 0, 1)); 
            for j in range(rr): a = j / rr * 2 * math.pi; Q[i, j] = path[i] + o * math.cos(a) * h * .62 * (1 + .2 * math.sin(i * 1.7 + j)) + V(0, 1, 0) * math.sin(a) * h
        q = rg.grid(np.concatenate([Q, Q[:1]]), closed=True, deg=80); rg.weld(q); rg.outward_ring(q, path); cloth(q, INK * (2.0 - .4 * k), 60 + k); q.edges(.3, .6); q.skin2('chest', 'neck', .5 if k == 0 else .15); out.append(q)
    return out

def stole():
    out = []
    for sx, nm, end in ((1, 'hemFL', .40), (-1, 'hemFR', .30)):
        ys = np.concatenate([np.linspace(1.21, 1.0, 5), np.linspace(.92, end, 8)]); P = []
        for i, y in enumerate(ys):
            t = i / (len(ys) - 1); r = np.interp(y, [.3, .6, .86, .985, 1.06, 1.16, 1.27, 1.37, 1.47], [.405, .33, .245, .165, .162, .172, .186, .182, .15]); cx = sx * np.interp(y, [.3, .9, 1.2, 1.47], [.135, .072, .080, .105]); w = np.interp(y, [.3, 1.0, 1.47], [.062, .048, .05])
            P.append([(cx + a * w, y + (.03 * abs(a) if i == len(ys) - 1 else 0), math.sqrt(max(r * r - (cx + a * w) ** 2 * .7, .001)) + .010 + .006 * math.cos(a * 3)) for a in (-1, -.33, .33, 1)])
        p = rg.sheet(np.array(P)[::-1], .010, deg=60); cloth(p, INK * 1.7, 70 + sx, inner=.4); y = p.v[:, 1]; p.shade(lerp(.42, 1, smooth(.30, 1.15, y))); mark = (np.abs(y - .50) < .035) | (np.abs(y - .43) < .012); p.mix(GOLD, mark * .85)
        p.skin_top2(['chest', 'spine', 'hips', nm + '1', nm + '2'], np.stack([np.interp(y, [1.2, 1.33], [0, 1]), np.interp(y, [1.0, 1.10, 1.2, 1.33], [0, .9, 1, 0]), np.interp(y, [.80, .93, .99, 1.1], [0, .95, 1, .05]), np.interp(y, [.36, .60, .74, .93], [0, .9, 1, .05]), np.interp(y, [.36, .60, .74], [1, .1, 0])], 1)); out.append(p)
    return out

def belt():
    th = np.linspace(0, 2 * math.pi, 23)[:-1]; P = [np.stack([np.sin(th) * .182 * k, np.full(22, y) + .012 * np.sin(th), np.cos(th) * .146 * k], 1) for y, k in ((.945, .97), (.955, 1.03), (1.0, 1.03), (1.01, .97))]
    b = rg.grid(np.array(P), closed=True, deg=35).paint(LEATHER * 1.4, .5).mottle(20, .25, 2).edges(.8, .4).skin('hips'); out = [b]
    out.append(rg.lathe([(0, .012), (.030, .012), (.038, .004), (.038, -.004)], 8, (0, .98, .150), (0, 0, 1)).paint(IRON * 1.5, .38, 1).edges(1, .3).skin('hips'))
    arm = rg.tube([(.165, .985, .03), (.235, .995, .055), (.285, .985, .068), (.30, .955, .07)], [.013, .012, .011, .009], 6).paint(IRON, .45, 1).edges(.8, .3).skin('hips'); out.append(arm)
    # a bundle of unlit candles and a pouch, tools of the trade
    for k in range(5): a, h = -.155 - .032 * (k % 3), .19 + .02 * ((k * 2) % 3); z = -.135 - .030 * (k // 3); out.append(rg.tube([(a, .885, z), (a - .012, .885 + h, z - .012)], [.0175, .0165], 6).paint(BONE * 1.05, .55, 0, .5).shade(1 - .06 * k).skin('hips'))
    out.append(rg.tube([(-.215, .96, -.13), (-.18, .965, -.165), (-.135, .96, -.175)], [.03, .034, .03], 6).paint(LEATHER, .6).skin('hips'))
    out.append(rg.sculpt(lambda p: rg.smin(rg.sd_ball(p, (-.215, .90, .045), (.045, .065, .055)), rg.sd_ball(p, (-.215, .935, .045), (.048, .03, .058)), .02), (-.3, .80, -.05), (-.13, 1.0, .14), .013, 90).paint(LEATHER * 1.2, .6).edges(.7, .6).skin('hips'))
    return out

def arm():
    """Left arm; the right is its mirror."""
    s, e, h = V(.205, 1.465, -.01), V(.395, 1.235, -.01), HANDL; d1, d2 = norm(e - s), norm(h - e); out = []
    up = rg.tube([s - d1 * .02, s + d1 * .08, s + d1 * .18, e - d1 * .03, e + d2 * .05, e + d2 * .115], [.080, .082, .076, .074, .082, .090], 12, deg=80, cap=(True, False), disp=lambda u, v: .007 * np.sin(u * 2 * math.pi * 4 + v * 9) + .016 * (v > .95) * np.sin(u * 2 * math.pi * 5)); t = (up.v - e) @ norm(d1 + d2)
    cloth(up, INK * 1.35, 81); up.mix(ASH * .5, smooth(.86, 1, up.uv[:, 1]) * .7); up.skin2('armL', 'foreL', smooth(-.05, .05, t)); out.append(up)
    K = 15; path = [e + d2 * x for x in np.linspace(-.02, .285, K)]; r = np.interp(np.linspace(0, 1, K), [0, .35, 1], [.052, .056, .040]) + .0055 * np.where(np.arange(K) % 2, 1, -1)
    f = rg.tube(path, r, 9, deg=35, cap=(False, True)); lo = (np.round(f.uv[:, 1] * (K - 1)) % 2) == 0; f.paint(BONE * .42, .9).mottle(25, .3, 7).shade(np.where(lo, .42, 1.0)); f.shade(lerp(1, .72, smooth(.6, 1, f.uv[:, 1]))); f.skin('foreL'); out.append(f)
    out.append(fist()); return out

def fist():
    """Closed left hand around a bar along Z through GRIP."""
    f = norm(HANDL - V(.395, 1.235, -.01)); z = V(0, 0, 1); o = norm(np.cross(f, z)); o = o if o[0] > 0 else -o; g = HANDL + f * rg.Biped.PALM; at = lambda a, b, c: g + f * a + o * b + z * c
    def fn(p):
        d = rg.smin(rg.sd_bone(p, at(-.085, .004, 0), at(-.03, .020, 0), .038, .040), rg.sd_bone(p, at(-.02, .030, -.034), at(-.005, .030, .036), .026, .028), .03)
        for k, c in enumerate((-.044, -.015, .015, .045)):
            s = 1 - .05 * abs(k - 1.6); q = [at(.006, .040, c), at(.040 * s, .022, c), at(.038 * s, -.018, c * .95), at(.004, -.036, c * .92), at(-.020, -.026, c * .9)]; fd = 9.0
            for i in range(4): fd = rg.smin(fd, rg.sd_bone(p, q[i], q[i + 1], .0165 - .001 * i, .0155 - .001 * i), .006)
            d = rg.smin(d, fd, .007)
        th = rg.smin(rg.sd_bone(p, at(-.055, .0, .030), at(-.030, -.028, .058), .021, .018), rg.sd_bone(p, at(-.030, -.028, .058), at(.012, -.038, .046), .018, .014), .01); return rg.smin(d, th, .01)
    p = rg.sculpt(fn, g - .15, g + .15, .0085, 420); p.paint(LEATHER * 1.5, .55).mottle(18, .25, 4).edges(.8, .9); w = (p.v - HANDL) @ f; p.mix(BONE * .55, smooth(.03, .0, w) * .8); return p.skin('handL')

def pauldron():
    c = V(.215, 1.440, -.01); out = []
    for i, (tilt, r, a0, a1, wide) in enumerate([(-8, .165, -52, 40, 72), (-30, .158, -20, 40, 66), (-52, .150, -14, 40, 60)]):
        rows, cols = 6, 11; P = np.zeros((rows, cols, 3))
        for a in range(rows):
            for b in range(cols):
                v = math.radians(lerp(a0, a1, a / (rows - 1))); u = math.radians(lerp(-wide, wide, b / (cols - 1))); rr = r * (1 + .10 * smooth(.75, 1, a / (rows - 1)) + (.16 * smooth(.25, 0, a / (rows - 1)) if i == 0 else 0)); crest = 1 + .05 * math.exp(-(u / .16) ** 2)
                P[a, b] = c + rg.rz(tilt) @ V(math.sin(v) * rr * math.cos(u * .55) * crest, math.cos(v) * math.cos(u) * rr * crest, math.sin(u) * rr * 1.06)
        p = rg.sheet(P, .013, deg=38, flip=True); p.paint(IRON * 1.5, .36, 1).mottle(9, .45, 90 + i).edges(1.6, .6); rim = np.maximum(smooth(.86, 1, p.uv[:, 1]), smooth(.93, 1, np.abs(p.uv[:, 0] * 2 - 1))); p.mix(STEEL * .75, rim * .75); p.rough = lerp(p.rough, .28, rim); p.shade(np.where(p.uv[:, 2] > .5, .3, 1)); p.skin('pauldron'); out.append(p)
    for u in (-.62, 0, .62): out.append(rg.lathe([(0, .012), (.012, .008), (.015, 0)], 6, c + rg.rz(-8) @ V(.0, math.cos(u) * .172, math.sin(u) * .180), rg.rz(-8) @ norm(V(0, math.cos(u), math.sin(u)))).paint(STEEL, .3, 1).skin('pauldron'))
    return out

def lantern():
    """A little larger than life: it is the hero's own light."""
    top = V(.30, .72, .07); out = lantern_parts()
    for p in out:
        if p.bones == ['lantern']: p.v = top + (p.v - top) * 1.18
    return out

def lantern_parts():
    x, z = .30, .07; out = []; L = lambda prof, s, y, **k: rg.lathe(prof, s, (x, y, z), **k); iron = lambda p, b='lantern': p.paint(BRASS * .8, .38, 1).edges(1.3, .4).skin(b)
    for k in range(6):   # chain: links alternate, stretched between hook and lantern
        t0, t1 = k / 6, (k + 1.25) / 6; y0, y1 = lerp(.955, .725, t0), lerp(.955, .725, min(t1, 1)); a = .013; X = V(1, 0, 0) if k % 2 else V(0, 0, 1); m = (y0 + y1) / 2; hh = (y0 - y1) / 2; c = V(x, 0, z)
        path = [c + X * a * u + V(0, m + hh * w, 0) for u, w in ((1, .6), (1, -.6), (0, -1), (-1, -.6), (-1, .6), (0, 1), (1, .6))]; p = rg.tube(path, .0052, 4, cap=(False, False), deg=80).paint(IRON * 1.3, .4, 1); out.append(p.skin2('chain', 'lantern', np.clip((.955 - p.v[:, 1]) / .23, 0, 1)))
    out.append(iron(L([(0, .722), (.012, .715), (.016, .69), (.034, .680), (.060, .655), (.108, .628), (.108, .616), (.075, .612)], 6, 0, deg=30)))
    out.append(iron(L([(.070, .492), (.098, .486), (.102, .462), (.080, .448), (.045, .432), (0, .420)], 6, 0, deg=30)))
    for k in range(6):
        a = k / 6 * 2 * math.pi; r = .082; out.append(iron(rg.tube([(x + math.sin(a) * r, .488, z + math.cos(a) * r), (x + math.sin(a) * r * 1.06, .55, z + math.cos(a) * r * 1.06), (x + math.sin(a) * r, .618, z + math.cos(a) * r)], .0085, 4, deg=30)))
    g = L([(.066, .490), (.072, .55), (.066, .614)], 6, 0, deg=80).paint(V(.9, .55, .22), .3, 0, 1, .55); g.emis = lerp(.35, .75, np.clip(1 - np.abs(g.v[:, 1] - .54) / .07, 0, 1)); out.append(g.skin('lantern'))
    out.append(L([(.0, .492), (.03, .492), (.028, .53), (0, .532)], 6, 0).paint(BONE, .5, 0, 1, .9).skin('lantern')); return out

def snuffer():
    out = []; W = lambda p: on_weapon(p).skin('weapon')
    sh = rg.tube([(0, y, 0) for y in (-.95, -.6, -.3, .1, .5, .93)], [.0165, .0175, .0185, .0185, .0175, .0170], 7).paint(WOOD, .55).mottle(14, .35, 6).edges(.5, .3); out.append(W(sh))
    for y0, y1, r in ((-1.0, -.90, .024), (.60, .635, .026), (.725, .80, .027), (.90, .945, .025)): out.append(W(rg.lathe([(0, y0), (r * .8, y0), (r, y0 + .01), (r, y1 - .01), (r * .8, y1), (0, y1)], 7).paint(IRON, .4, 1).edges(1, .4)))
    K = 9; w = rg.tube([(0, lerp(-.16, .16, i / (K - 1)), 0) for i in range(K)], [.0225 + .0025 * (i % 2) for i in range(K)], 7, deg=35).paint(BONE * .5, .9).mottle(30, .4, 2); w.shade(np.where(np.round(w.uv[:, 1] * (K - 1)) % 2 == 0, .55, 1)); out.append(W(w))
    out.append(W(rg.tube([(0, .90, 0), (.004, .985, 0), (.030, 1.045, 0), (.078, 1.075, 0), (.130, 1.070, 0)], [.021, .020, .019, .019, .024], 7).paint(IRON, .42, 1).edges(1, .3)))
    ax = norm(V(1, -.22, 0)); b = rg.lathe([(0, -.004), (.030, 0), (.050, .018), (.060, .055), (.068, .10), (.084, .150), (.112, .188), (.118, .200), (.108, .204), (.078, .155), (.060, .10), (.045, .04), (0, .03)], 14, (.118, 1.068, 0), ax, deg=40)
    q = (b.v - V(.118, 1.068, 0)) @ ax; rr = np.linalg.norm(b.v - V(.118, 1.068, 0) - np.outer(q, ax), axis=1); inside = (b.uv[:, 1] > .72); b.paint(V(.23, .205, .165), .38, 1).mottle(10, .35, 8).edges(1.5, .5); b.shade(np.where(inside, .16, 1)); lip = (q > .184); b.mix(STEEL * .8, lip * .75); soot = smooth(.10, .20, q) * (~lip) * .45; b.shade(1 - soot); out.append(W(b))
    out.append(W(rg.lathe([(.064, .075), (.074, .080), (.074, .092), (.066, .097)], 14, (.118, 1.068, 0), ax, deg=30).paint(IRON, .4, 1)))
    for a in (.4, 2.6, 4.5): out.append(W(rg.drip(V(.118, 1.068, 0) + ax * .185 + V(0, 0, math.sin(a) * .09) + V(-ax[1], ax[0], 0) * math.cos(a) * .09, .06, .012, 4).paint(BONE * .8, .5, 0, .8)))
    # the blade: a bevelled crescent
    c = np.array([(-.03, .765), (.03, .800), (.12, .842), (.23, .858), (.34, .842), (.44, .796), (.53, .722), (.60, .625), (.645, .51)]); ww = [.040, .050, .060, .064, .062, .056, .046, .030, .003]; tk = [.011, .011, .010, .009, .0085, .008, .007, .006, .003]
    T = norm(np.gradient(c, axis=0)); N = np.stack([-T[:, 1], T[:, 0]], 1); R = []
    for i in range(len(c)):   # spine on the outer curve, edge on the inner
        o, inn = c[i] + N[i] * ww[i] * .75, c[i] - N[i] * ww[i] * 1.0; mid = c[i] - N[i] * ww[i] * .35; t = tk[i]; R.append([(*o, t * .8), (*o, -t * .8), (*mid, -t), (*inn, 0), (*mid, t)])
    bl = rg.grid(np.array(R), closed=True, deg=22); rg.outward(bl); bl.paint(IRON * 1.3, .34, 1); k = np.round(bl.uv[:, 0] * 5).astype(int) % 5; bl.mix(STEEL * 1.35, (k == 3) * 1.0); bl.rough = np.where(k == 3, .18, bl.rough); bl.mottle(16, .25, 12); out.append(W(bl)); return out

def build():
    parts = [torso(), under(), mantle(), tail()] + [panel(n, a, k) for k, (n, a) in enumerate(PANELS.items())] + hood() + stole() + belt() + pauldron() + lantern() + snuffer()
    for f in (leg, arm):
        for p in f(): parts += [p, p.mirrored()]
    return rg.Model(parts, RIG)

if __name__ == '__main__':
    from mourner_anim import main
    main(build, RIG, WF)
