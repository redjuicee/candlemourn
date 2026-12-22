"""What the four who go in beside the Mourner are cut from: her skeleton in other builds, and cloth, limbs, hats and lamps with their measures left open.

Everything is modelled as in mourner.py: metres, +Y up, facing +Z, arms a little out, the shaft of whatever they carry along +Z through the right fist.
"""
import math
import numpy as np
import mourner as M
from lib import rig as rg
from lib.rig import V, smooth, fbm, noise, norm, lerp

pi = math.pi
FORE = V(.190, -.230, 0); HAND = V(.340, -.465, .04)   # from the shoulder, as hers
SKIN, SOLE = V(.30, .165, .105), V(.030, .024, .020)

def ring(deg, r, y, sq=.82):
    a = math.radians(deg); return V(math.sin(a) * r, y, math.cos(a) * r * sq)

class Build:
    """A skeleton: shoulders `dx` further out than hers, hips `hx`, and whatever hangs from it."""
    def __init__(s, dx=0., hx=0., panels=None, r1=.185, r2=.29, y2=.52, sq=.82, lamp=('hips', (.30, .955, .07), .235), extra=(), tip=(0, 1, 0)):
        s.dx, s.hx, s.panels, s.y2 = dx, hx, panels or {}, y2; S = V(.205 + dx, 1.465, -.01); s.sh = S; s.elbow = S + FORE; s.hand = S + HAND; m = V(-1, 1, 1); s.grip = s.hand * m + norm(HAND - FORE) * m * rg.Biped.PALM; f = lambda p: tuple(p)
        B = [('root', None, (0, 0, 0)), ('hips', 'root', (0, .98, 0)), ('spine', 'hips', (0, 1.12, -.005)), ('chest', 'spine', (0, 1.30, -.01)), ('neck', 'chest', (0, 1.53, -.01)), ('head', 'neck', (0, 1.62, .01)),
             ('armL', 'chest', f(S)), ('foreL', 'armL', f(s.elbow)), ('handL', 'foreL', f(s.hand)), ('armR', 'chest', f(S * m)), ('foreR', 'armR', f(s.elbow * m)), ('handR', 'foreR', f(s.hand * m))]
        for a, k in (('L', 1), ('R', -1)): B += [('leg' + a, 'hips', (k * (.10 + hx), .94, 0)), ('shin' + a, 'leg' + a, (k * (.115 + hx), .51, .015)), ('foot' + a, 'shin' + a, (k * (.12 + hx), .09, -.02))]
        B += [('weapon', 'handR', f(s.grip)), ('tip', 'weapon', f(s.grip))]; probe = rg.Rig(B); s.WF = rg.weapon_bind(probe)
        s.on = lambda p: np.asarray(p, float) @ s.WF.T + s.grip      # a point of the weapon's own frame, in the bind pose
        B[-1] = ('tip', 'weapon', f(s.on(tip))); par, top, drop = lamp; top = s.on(top) if par == 'weapon' else V(*top)
        s.top = top; s.drop = drop; s.lamp_y = top - V(0, drop, 0); B += [('chain', par, f(top)), ('lantern', 'chain', f(s.lamp_y)), ('flame', 'lantern', f(s.lamp_y - V(0, .15, 0)))]
        for n, p, at in extra: B.append((n, p, f(s.on(at[1:]) if at[0] == 'W' else at)))
        for n, a in s.panels.items(): B += [(n + '1', 'hips', f(ring(a, r1, .93, sq))), (n + '2', n + '1', f(ring(a, r2, y2, sq)))]
        s.rig = rg.Rig(B)
    def weapon(s, p, bone='weapon'): return p.moved(s.WF, s.grip).skin(bone)

# ------------------------------------------------------------------------------------------------ cloth and limbs

cloth = M.cloth

def trunk(prof, col, cols=20, folds=1., seed=1, rough=.92, deg=80):
    P = []; th = np.arange(cols) / cols * 2 * pi
    for y, a, b, z in prof: k = 1 + folds * (.035 * np.sin(th * 7 + y * 3) * smooth(1.5, 1.2, y) + .02 * np.sin(th * 13 + 1)); P.append(np.stack([np.sin(th) * a * k, np.full(cols, y), np.cos(th) * b * k + z], 1))
    p = rg.grid(np.array(P), closed=True, deg=deg); cloth(p, col, seed, rough=rough); return p.skin_chain(['hips', 'spine', 'chest'], np.interp(p.v[:, 1], [.98, 1.10, 1.20, 1.33], [0, .9, 1.1, 2]))

def panel(b, name, k, rad, hem, col, lining, trim=None, half=38, sq=.82, rows=10, cols=7, y0=.955, wave=.036, flare=.05, seed=10, ragged=.13, dirt=.55, th=.012, dark=(-.10, .75), painted=.42, sides=.5):
    """One hanging piece of a skirt or tail. rad: (heights, radii) from the hem up. hem: its height."""
    deg = b.panels[name]; P = np.zeros((rows, cols, 3)); rnd = noise(np.array([[k * 3.1, j * .9, seed * .37] for j in range(cols)]), 1.0, 5); e = np.linspace(-1, 1, cols); hy = hem + ragged * (rnd - .3) + .05 * e ** 2; lay = .012 if k % 2 else 0.
    for i in range(rows):
        t = i / (rows - 1)
        for j in range(cols):
            a = e[j]; y = lerp(y0, hy[j], t); r = np.interp(y, *rad) + lay + (.012 + wave * t) * math.cos(a * pi * 2 + k) * smooth(.12, .5, t) + flare * smooth(.6, 1, t) * (1 - abs(a)); P[i, j] = ring(deg + a * half * (1 - .16 * smooth(.45, 1, t)), r, y, sq)
    p = rg.sheet(P[::-1], th, deg=75); cloth(p, col, seed + k, hem=dark); p.mix(lining, (p.uv[:, 2] > .5) * .85); h = p.v[:, 1]; p.shade(1 + painted * np.cos((p.uv[:, 0] * 2 - 1) * pi * 2 + k) * smooth(.05, .5, 1 - p.uv[:, 1]))
    if trim is not None: p.mix(trim, np.maximum(smooth(.90, 1, np.abs(p.uv[:, 0] * 2 - 1)) * sides, smooth(.93, .97, 1 - p.uv[:, 1]) * .85) * (p.uv[:, 2] < .5))
    p.mix(V(.13, .12, .11), smooth(hem + .12, hem - .08, h) * fbm(p.v, 14, 3) * dirt); y2 = b.y2
    return p.skin_chain(['hips', name + '1', name + '2'], np.interp(h, [y2 - .16, y2 + .08, (y2 + .22 + .93) / 2 if y2 > .6 else y2 + .22, .93], [2, 1.1, .95, 0]))

def under(b, col, a=.155, z=.116, low=.56):
    P = []; c = 16; th = np.arange(c) / c * 2 * pi
    for y in np.linspace(.94, low, 4): P.append(np.stack([np.sin(th) * a, y + .03 * np.sin(th * 5) * (y < low + .05), np.cos(th) * z * (1 + .05 * np.sin(th * 9))], 1))
    p = rg.sheet(np.array(P[::-1]), .01, closed=True, deg=80); cloth(p, col, 21, inner=.3); x, y = p.v[:, 0], p.v[:, 1]; s = smooth(.93, .66, y); l = smooth(-.13, .13, x)
    return p.skin_top2(['hips', 'legL', 'legR'], np.stack([(1 - s), s * l, s * (1 - l)], 1))

def leg(b, col, wide=1., boot=M.LEATHER * .75, top=.47, tris=250, cuff=None, mud=.5, gaiter=None):
    """Trouser and boot, left."""
    x = b.hx; k = 13; ys = np.linspace(0, 1, 7); path = [(lerp(.10, .118, t) + x, lerp(.93, top - .02, t), .013 * t) for t in ys]; r = np.interp(ys, [0, .3, .75, .9, 1], [.090, .088 * wide, .080 * wide, .078 * wide, .064])
    th = rg.tube(path, r, 9, deg=80, disp=lambda u, v: .006 * wide * np.sin(u * 2 * pi * 3 + v * 11)).paint(col, .9).mottle(9, .25, 3).edges(.5, .6); th.shade(lerp(.6, 1, smooth(top - .05, .8, th.v[:, 1]))); th.skin2('legL', 'shinL', smooth(.57, .46, th.v[:, 1]))
    X = V(x, 0, 0); B = rg.sculpt(lambda p: rg.smin(rg.smin(rg.smin(rg.sd_bone(p, V(.117, top, .012) + X, V(.12, .30, -.012) + X, .070 * wide ** .5, .070), rg.sd_bone(p, V(.12, .30, -.012) + X, V(.12, .11, -.02) + X, .067, .054), .03), rg.sd_ball(p, V(.12, .055, -.035) + X, (.052, .055, .060)), .04),
                   rg.smax(rg.sd_bone(p, V(.12, .055, 0) + X, V(.127, .038, .145) + X, .056, .047), .004 - p[..., 1], .01), .05), V(.01, -.02, -.12) + X, V(.23, .60, .23) + X, .0135, tris)
    y = B.v[:, 1]; B.paint(boot, .6).mottle(12, .3, 3).edges(.7, .5); B.shade(lerp(mud, 1, smooth(0, .3, y)))
    if gaiter is not None: B.mix(gaiter, smooth(.13, .17, y)); B.mix(gaiter * .4, (smooth(.13, .17, y) * (np.abs(np.arctan2(B.v[:, 0] - .12 - x, B.v[:, 2]) - .9) < .16)) * .7)
    B.skin_chain(['legL', 'shinL', 'footL'], np.interp(y, [.08, .15, .46, .53], [2, 1, 1, .4])); out = [th, B]
    if cuff is not None: out.append(rg.lathe([(.066, top - .055), (.082, top - .05), (.086, top - .01), (.074, top + .012)], 9, (.117 + x, 0, .012)).paint(cuff, .7).mottle(20, .2, 5).edges(.8, .4).skin('shinL'))
    return out

def arm(b, col, thick=1., cuff=None, fore=None, hand=None, bare=False, puff=0., folds=.007, fore_col=None, end=.115):
    """Left arm. fore: colour of the forearm (wrapped cloth) or skin when `bare`; hand: colour of the fist."""
    s, e, h = b.sh, b.elbow, b.hand; d1, d2 = norm(e - s), norm(h - e); out = []; k = thick
    r = np.array([.060, .067, .074 + puff * .4, .075 + puff, .082 + puff, .090 + puff * .6]) * k
    up = rg.tube([s - d1 * .02, s + d1 * .08, s + d1 * .18, e - d1 * .03, e + d2 * .05, e + d2 * end], r, 11, deg=80, cap=(True, False), disp=lambda u, v: folds * np.sin(u * 2 * pi * 4 + v * 9) + .016 * (v > .95) * np.sin(u * 2 * pi * 5)); t = (up.v - e) @ norm(d1 + d2)
    cloth(up, col, 81); 
    if cuff is not None: up.mix(cuff, smooth(.80, .86, up.uv[:, 1]) * .9)
    up.skin2('armL', 'foreL', smooth(-.05, .05, t)); out.append(up)
    if bare:    # rolled sleeve and a bare, corded forearm
        out.append(rg.lathe([(.062 * k, -.012), (.092 * k, -.004), (.097 * k, .018), (.090 * k, .040), (.064 * k, .046)], 11, e + d2 * (end - .035), d2, deg=70).paint(col * 1.15, .9).mottle(20, .3, 9).edges(.8, .7).skin('foreL'))
        f = rg.tube([e + d2 * x for x in (.06, .11, .17, .23, .29)], np.array([.054, .058, .053, .042, .036]) * k ** .7, 8, deg=80).paint(fore, .62).mottle(16, .25, 7).edges(.5, .5); f.mix(fore * .45, smooth(.72, 1, f.uv[:, 1]) * .5); out.append(f.skin('foreL'))
    else:
        K = 9; rr = np.interp(np.linspace(0, 1, K), [0, .35, 1], [.052, .056, .042]) * k ** .7 + .0055 * np.where(np.arange(K) % 2, 1, -1); f = rg.tube([e + d2 * x for x in np.linspace(.0, .285, K)], rr, 9, deg=50, cap=(False, True)); lo = np.round(f.uv[:, 1] * (K - 1)) % 2 == 0
        f.paint(fore, .85).mottle(25, .3, 7).shade(np.where(lo, .55, 1.)); f.shade(lerp(1, .8, smooth(.6, 1, f.uv[:, 1]))); out.append(f.skin('foreL'))
    q = fist(b); q.paint(hand if hand is not None else M.LEATHER * 1.5, .6).mottle(18, .25, 4).edges(.9, .9); out.append(q.skin('handL')); return out

_fist = None
def fist(b):
    """Her closed left hand, once sculpted, moved out to these shoulders."""
    import copy; global _fist
    if _fist is None: _fist = rg.decimate(M.fist(), 330)
    q = copy.deepcopy(_fist); q.v = q.v + (b.hand - M.HANDL); return q

def both(parts): return [q for p in parts for q in (p, p.mirrored())]

def cape(b, col, sx=1., sz=1., length=1., top=0., trim=None, rows=8, cols=36, seed=31, fold=1., ragged=.10, inner=.25, th_=.014, dag=0, lining=None, z0=0., painted=.48, band=.86):
    """A short cape round the shoulders. dag > 0 cuts the hem into that many points."""
    P = np.zeros((rows, cols, 3)); th = np.arange(cols) / cols * 2 * pi; tat = noise(np.stack([np.cos(th) * 3.1, np.sin(th) * 3.1, 0 * th + seed], 1), 1.6, 9); s_, c_ = np.sin(th), np.cos(th)
    for i in range(rows):
        t = i / (rows - 1); X = np.interp(t, [0, .15, .35, .55, .8, 1], [.095, .15, .240, .328, .388, .412]) * lerp(1, sx, smooth(0, .4, t)); Z = np.interp(t, [0, .15, .35, .6, 1], [.085, .125, .165, .195, .222]) * lerp(1, sz, smooth(0, .4, t)); hem = lambda y, a: a + (y - a) * (length if y < a else 1)
        drop = hem(np.interp(t, [0, .15, .35, .55, .8, 1], [1.565, 1.545, 1.505, 1.44, 1.32, 1.21]), 1.44); fz = hem(np.interp(t, [0, .2, .5, 1], [1.565, 1.52, 1.41, 1.19]), 1.44); s = np.abs(s_) ** 1.6; y = drop * s + fz * (1 - s) + top
        y = y - smooth(.5, 1, t) * (.10 * np.maximum(-c_, 0) ** 2 + .05 * np.maximum(c_, 0) ** 6) - smooth(.6, 1, t) * ragged * (tat - .5)
        if dag: y = y + smooth(.7, 1, t) * .05 * (np.abs(((th / 2 / pi * dag) % 1) - .5) * 4 - 1)
        k = 1 + fold * (.075 * np.sin(th * 9 + 1.0) + .03 * np.sin(th * 15)) * smooth(.3, 1, t); P[i] = np.stack([np.sign(s_) * np.abs(s_) ** .88 * X * k, y, np.sign(c_) * np.abs(c_) ** .92 * Z * k - .012 + z0], 1)
    p = rg.sheet(P[::-1], th_, closed=True, deg=75); cloth(p, col, seed, inner=inner); e = 1 - p.uv[:, 1]; p.shade(lerp(1.10, .62, smooth(.35, 1, e))); th_v = p.uv[:, 0] * 2 * pi; p.shade(1 + painted * np.sin(th_v * 9 + 1.0) * smooth(.25, .8, e) + .18 * np.sin(th_v * 15) * smooth(.4, 1, e))
    if lining is not None: p.mix(lining * .5, p.uv[:, 2] > .5)
    if trim is not None: p.mix(trim, smooth(band, band + .06, e) * .85 * (p.uv[:, 2] < .5))
    x = p.v[:, 0]; a = smooth(.15 + b.dx * .6, .32 + b.dx, np.abs(x)) * .86; return p.skin_top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (x > 0), a * (x <= 0)], 1))

def roll(y, r, h, col, sq=.82, sag=.035, seed=60, n=22, rr=6, z=-.005, bias=.3, sway=.018):
    """A roll of cloth round the neck."""
    th = np.linspace(0, 2 * pi, n + 1)[:-1]; path = np.stack([np.sin(th) * r, y + sway * np.sin(th * 2 + seed) - sag * np.maximum(np.cos(th), 0) ** 2, np.cos(th) * r * sq + z], 1); Q = np.zeros((n, rr, 3))
    for i in range(n):
        o = norm(path[i] * V(1, 0, 1))
        for j in range(rr): a = j / rr * 2 * pi; Q[i, j] = path[i] + o * math.cos(a) * h * .62 * (1 + .2 * math.sin(i * 1.7 + j)) + V(0, 1, 0) * math.sin(a) * h
    q = rg.grid(np.concatenate([Q, Q[:1]]), closed=True, deg=80); rg.weld(q); rg.outward_ring(q, path); cloth(q, col, seed); q.edges(.3, .6); return q.skin2('chest', 'neck', bias)

def face(skin=SKIN, c=(0, 1.665, .045), r=(.086, .118, .092), nose=.03, shade=1.):
    """A head seen from above and in the shade of a hat: brow, nose and cheeks, no more."""
    c = V(*c); p = rg.sculpt(lambda p: rg.smin(rg.smin(rg.sd_ball(p, c, r), rg.sd_bone(p, c + V(0, .025, r[2] - .012), c + V(0, -.022, r[2] + nose * .55), .014, .021), .025), rg.sd_ball(p, c + V(0, -.075, .030), (.062, .045, .058)), .04), c - .17, c + .17, .014, 210)
    p.paint(skin * shade, .62).mottle(20, .2, 3).edges(.5, .8); y, z = p.v[:, 1] - c[1], p.v[:, 2] - c[2]; eye = np.exp(-((np.abs(p.v[:, 0]) - .036) / .018) ** 2 - ((y - .012) / .016) ** 2) * (z > 0); p.shade(1 - .75 * eye); return p.skin('head')

def strap(path, w, th, up, col, rough=.55, metal=0., bone='chest'):
    return rg.band(path, w, th, up).paint(col, rough, metal).mottle(20, .25, 2).edges(.8, .4).skin(bone)

def belt(col=M.LEATHER * 1.4, a=.182, z=.146, y=.975, h=.032, buckle=M.BRASS, big=1.):
    c = 20; th = np.arange(c) / c * 2 * pi; P = [np.stack([np.sin(th) * a * k, np.full(c, q) + .012 * np.sin(th), np.cos(th) * z * k], 1) for q, k in ((y - h, .96), (y - h * .7, 1.03), (y + h * .7, 1.03), (y + h, .96))]
    out = [rg.grid(np.array(P), closed=True, deg=35).paint(col, .5).mottle(20, .25, 2).edges(.8, .4).skin('hips')]
    if buckle is not None: out.append(rg.lathe([(0, .014), (.030 * big, .014), (.040 * big, .004), (.040 * big, -.006)], 8, (0, y, z), (0, 0, 1)).paint(buckle, .35, 1).edges(1, .3).skin('hips'))
    return out

def lantern(b, scale=1.18, links=5, metal=M.BRASS * .8):
    """The same lamp as hers, wherever it hangs."""
    top = b.lamp_y; src = [p for p in M.lantern_parts() if p.bones == ['lantern']]; out = []
    for p in src: p.v = top + (p.v - V(.30, .72, .07)) * scale; out.append(p)
    y0, y1 = b.top[1], top[1]
    for k in range(links):
        a, c = lerp(y0, y1, k / links), lerp(y0, y1, min((k + 1.25) / links, 1)); X = V(1, 0, 0) if k % 2 else V(0, 0, 1); m, hh = (a + c) / 2, (a - c) / 2
        p = rg.tube([V(top[0], m + hh * w, top[2]) + X * .013 * u for u, w in ((1, .6), (1, -.6), (0, -1), (-1, -.6), (-1, .6), (0, 1), (1, .6))], .0055, 4, cap=(False, False), deg=80).paint(M.IRON * 1.3, .4, 1); out.append(p.skin2('chain', 'lantern', np.clip((y0 - p.v[:, 1]) / (y0 - y1), 0, 1)))
    return out

def shaft(b, y0, y1, r=.0175, col=M.WOOD, seed=6, n=6, sides=7):
    return b.weapon(rg.tube([(0, y, 0) for y in np.linspace(y0, y1, n)], r, sides).paint(col, .55).mottle(14, .35, seed).edges(.5, .3))
def ferrule(b, y0, y1, r, col=M.IRON, rough=.4, metal=1, sides=8, bone='weapon'):
    return b.weapon(rg.lathe([(0, y0), (r * .8, y0), (r, y0 + .01), (r, y1 - .01), (r * .8, y1), (0, y1)], sides).paint(col, rough, metal).edges(1, .4), bone)
def wrap(b, y0, y1, r, col, K=9, dark=.55, alt=None, metal=0):
    w = rg.tube([(0, lerp(y0, y1, i / (K - 1)), 0) for i in range(K)], [r + .0025 * (i % 2) for i in range(K)], 7, deg=35).paint(col, .9, metal).mottle(30, .3, 2); k = np.round(w.uv[:, 1] * (K - 1)).astype(int); w.shade(np.where(k % 2 == 0, dark, 1))
    if alt is not None: w.mix(alt, (k // 2) % 2 == 1)
    return b.weapon(w)

# ------------------------------------------------------------------------------------------------ what hangs and swings

def hems(b, tip_r, tip_y, sq=.86, freq=1.9, damp=.38, drag=1., rad=.115, keep=.11, soft=.45, legs=1.0, floor=.05):
    H = []
    for n, a in b.panels.items(): r = math.radians(a); H.append(dict(bones=[n + '1', n + '2'], tip=V(math.sin(r) * tip_r, tip_y, math.cos(r) * tip_r * sq), freq=freq, damp=damp, drag=drag, rad=rad, soft=soft, out=V(math.sin(r), 0, math.cos(r)), keep=keep))
    return rg.Chains(b.rig, H, legs=legs, floor=floor)
def lamp(b, out=(1, 0, 0), keep=.24, rad=.17, freq=.55, damp=.85, hang=.5, legs=1.0, limit=65):
    return rg.Chains(b.rig, [dict(bones=['chain', 'lantern'], tip=b.lamp_y - V(0, .36, 0), freq=freq, damp=damp, drag=.12, rad=rad, soft=1.0, hang=hang, limit=limit, **(dict(out=V(*out), keep=keep) if keep else {}))], legs=legs, floor=.05)
