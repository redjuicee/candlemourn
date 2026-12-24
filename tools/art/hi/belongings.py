"""What the six leave standing: the Sexton's headstone and open grave, the Teller's skep, the Ringer's bell in its frame.   python3 tools/art/hi/belongings.py [headstone skep bell_frame grave]

Each is one small painted body on the bones it had (tools/art/company.py). They are never larger than a child, so their pictures are 256 a side (slim.py)."""
import math, os, sys
import numpy as np
from hi import *
import glb, body
from body import tone, path, WAX
from longtable import beam, lathe, joined
OAK = tone(0, (.014, .009, .0055), .35, (.050, .031, .018), .65, (.105, .068, .041), 1, (.25, .185, .125)); STONE = tone(0, (.012, .013, .013), .35, (.052, .054, .052), .65, (.120, .122, .112), 1, (.27, .265, .235)); EARTH = tone(0, (.0045, .0028, .0018), .4, (.020, .0125, .0075), .75, (.052, .034, .021), 1, (.120, .085, .056)); MOSS = tone(0, (.008, .012, .004), .5, (.032, .044, .014), 1, (.100, .125, .042)); STRAW = tone(0, (.022, .013, .005), .4, (.105, .066, .022), .75, (.235, .160, .062), 1, (.42, .32, .15)); BRONZE = tone(0, (.018, .012, .006), .5, (.100, .062, .024), 1, (.30, .20, .085)); IRON = tone(0, (.008, .008, .009), .5, (.026, .025, .027), 1, (.13, .125, .12))

def clods(p, at, seed, r=.05): return ball(p, at, (r * 1.2, r * .8, r)) + r * .5 * (noise(p, 1.0 / r * .9, seed) - .5)
def headstone():
    R = lambda p: (lambda q: q)(np.stack([p[:, 0] * math.cos(.044) + p[:, 1] * math.sin(.044), -p[:, 0] * math.sin(.044) + p[:, 1] * math.cos(.044), p[:, 2] + p[:, 1] * .052], 1))
    def slab(q):
        out = smin(np.maximum(np.abs(q[:, 0]) - .355, q[:, 1] - .955), np.hypot(q[:, 0], q[:, 1] - .90) - .285, .012); side = np.abs(q[:, 2]) - .078; d = smax(out, side, .016); inner = smax(out + .050, -(q[:, 2] - .066), .006); d = smax(d, -smax(smax(inner, q[:, 1] * -1 + .20, .01), q[:, 2] * -1, .01), .006)
        chip = smooth(.70, .78, noise(q, 9, 4)) * smooth(-.05, .0, out) * .030; return d + chip + .010 * smooth(.80, .95, ridge(q, (5, 5, 5), 7, 3)) + .004 * (fbm(q, 22, 2, 3) - .5)
    def relief(q): c = limb(q, (0, .56, .068), (0, .755, .068), .034, .030); f = limb(q, (0, .80, .070), (.004, .885, .070), .026, .006); dish = limb(q, (-.075, .545, .066), (.075, .545, .066), .014, .014); return np.minimum(np.minimum(c, f), dish)
    def field(p):
        q = R(p); d = smin(slab(q), relief(q), .006)
        for y, w in ((.45, .19), (.385, .15), (.32, .20)): d = smax(d, -(np.maximum(np.maximum(np.abs(q[:, 0]) - w, np.abs(q[:, 1] - y) - .010 - .008 * (noise(q, (60, 1, 1), 3) > .45)), .060 - q[:, 2]) - .001), .004)
        return d
    v, f = sculpt(field, (-.48, -.06, -.17), (.48, 1.26, .16), .0055); rs = np.random.default_rng(3); C = [(math.sin(a) * r * 1.2, .02, math.cos(a) * r * .72 + .06, k) for a, r, k in zip(rs.uniform(0, 6.28, 26), rs.uniform(.28, .52, 26), rs.uniform(.022, .055, 26))]
    mound = lambda p: smin(ball(p, (0, -.10, .06), (.60, .215, .40)) + .030 * (fbm(p, 9, 6, 3) - .5), np.min([clods(p, c[:3], i, c[3]) for i, c in enumerate(C)], 0), .012); mv = sculpt(lambda p: smax(mound(p), -.012 - p[:, 1], .004), (-.70, -.03, -.40), (.70, .16, .54), .0075)
    return [Piece(v, f, 'stone', None, None, 620, 1.1), Piece(*biggest(*mv), 'earth', None, None, 420, .7)]
def skep():
    c = V(0, .42, 0); prof = np.array([(.0, .272), (.06, .285), (.13, .286), (.22, .273), (.31, .246), (.395, .198), (.46, .130), (.495, .050)]); rad = lambda y: np.interp(y, prof[:, 0], prof[:, 1])
    def dome(p): q = p - c; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); y = q[:, 1]; coil = .0085 * np.abs(np.cos((y + a / 6.283 * .034) / .034 * np.pi)) ** .6; bind = .0018 * np.cos(a * 46 + np.floor((y + a / 6.283 * .034) / .034) * 2.4); d = np.maximum(ball(q, (0, .03, 0), (.292, .478, .292)), -y) - coil - bind + .006; return smax(d, -ball(q, (0, .045, .29), (.060, .040, .09)), .012) * .75
    v, f = biggest(*sculpt(dome, (-.34, .39, -.34), (.34, .98, .34), .0046)); knob = sculpt(lambda p: smin(path(p, [(0, .895, 0), (0, .95, 0), (.006, .985, 0)], [.040, .024, .032], .01), limb(p, (0, .935, 0), (0, .940, 0), .036, .036), .006) - .003 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 11), (-.07, .84, -.07), (.07, 1.04, .07), .004)
    W = [lathe([(0, .0), (.315, .0), (.338, -.008), (.342, -.028), (.325, -.048), (0, -.050)], c, 60, 60, .006, 3)] + [beam((math.sin(a) * .19, .385, math.cos(a) * .19), (math.sin(a) * .31, .0, math.cos(a) * .31), .062, .056, seed=int(a)) for a in (.5, 2.6, 4.7)]; B = []
    for i, (a, y) in enumerate(((.5, .24), (-.7, .32), (1.6, .12), (2.8, .28), (-1.9, .20), (.1, .30), (-2.6, .38), (.25, .02), (-.3, .05))): r = rad(y) + .022; b = c + V(math.sin(a) * r, y, math.cos(a) * r); B.append(sculpt(lambda p: ball(p, b, (.017, .015, .026)), b - .035, b + .035, .004))
    bv, bf = joined(B); return [Piece(*joined([(v, f), knob]), 'straw', None, None, 700, 1.1), Piece(W[0][0], W[0][1], 'wood', None, None, 150, .8), Piece(*joined(W[1:]), 'yoke', None, None, 150, .8), Piece(bv, bf, 'bees', None, None, 170, 1.0)]
def bell_frame():
    W = []; t = lambda a, b, w=.10, h=.095, up=(0, 1, 0): W.append(beam(a, b, w, h, up, seed=len(W)))
    for s in (1, -1): t((s * .46, .0, -.40), (s * .42, 1.42, -.03), .088, .100, (1, 0, 0)); t((s * .46, .0, .40), (s * .42, 1.42, .03), .088, .100, (1, 0, 0)); t((s * .45, .42, -.33), (s * .45, .42, .33), .062, .075); t((s * .47, .038, -.56), (s * .47, .038, .56), .115, .076)
    t((-.60, 1.46, 0), (.60, 1.46, 0), .125, .125); t((-.47, .42, 0), (.47, .42, 0), .06, .07)
    I = [lathe([(0, -.036), (.078, -.034), (.090, -.022), (.090, .022), (.078, .034), (0, .036)], (0, 0, 0), 24, 40) for _ in (0, 1)]; I = [(np.stack([v[:, 1] + s * .600, v[:, 0] * .85 + 1.46, v[:, 2]], 1), f) for (v, f, _), s in zip(I, (1, -1))]; I += [beam((s * .455, 1.30, z), (s * .455, 1.40, z), .03, .11, (1, 0, 0), seed=9) for s in (1, -1) for z in (-.05, .05)]
    pr = [(.012, 1.345), (.070, 1.340), (.130, 1.312), (.158, 1.255), (.170, 1.20), (.176, 1.19), (.172, 1.178), (.180, 1.110), (.200, 1.00), (.212, .985), (.212, .972), (.216, .955), (.255, .895), (.296, .858), (.298, .838), (.286, .828), (.262, .842), (.21, .93), (.165, 1.08), (.15, 1.22), (.10, 1.29), (0, 1.30)]; B = lathe(pr, (0, 0, 0), 72, 190, .003, 4); C = lathe([(0, 1.18), (.013, 1.17), (.014, .93), (.036, .885), (.046, .85), (.036, .815), (.016, .80), (.014, .775), (0, .77)], (0, 0, 0), 20, 50); Y = beam((-.22, 1.385, 0), (.22, 1.385, 0), .10, .085, seed=4)
    bell = Piece(B[0], B[1], 'bell', None, None, 520, 1.2); cl = Piece(C[0], C[1], 'clapper', None, None, 80, .8); yoke = Piece(Y[0], Y[1], 'yoke', None, None, 60, .9)
    I = I + [beam((s * .50, 1.395, -.075), (s * .50, 1.395, .075), .05, .012, seed=8) for s in (1, -1)]
    for p in (bell, cl, yoke): p.weights = lambda v: (np.full((len(v), 2), OLD.index['bell']), np.tile([1., 0.], (len(v), 1)))
    return [Piece(*joined(W), 'wood', None, None, 620, 1.0), Piece(*joined(I), 'iron', None, None, 160, .9), bell, cl, yoke]
def grave():
    th = np.linspace(0, 2 * np.pi, 201)[:-1]; q4 = 1 / (np.abs(np.sin(th)) ** 3.2 + np.abs(np.cos(th)) ** 3.2) ** (1 / 3.2); r = np.linspace(0, 1.0, 110) ** .8; Rr, Th = np.meshgrid(r, th, indexing='ij'); base = np.stack([np.sin(Th) * q4, 0 * Th, np.cos(Th) * q4], -1) * Rr[..., None]; P = base.reshape(-1, 3); wob = (.10 * (fbm(P, 2.6, 5, 3) - .5) + .05 * (fbm(P, 8, 9, 3) - .5)).reshape(Rr.shape); rr = Rr + wob * smooth(.4, .8, Rr)
    h = np.interp(rr, [0, .60, .70, .735, .79, .86, .93, 1.0], [.006, .010, .018, .085, .150, .128, .060, -.004]); lump = (fbm(P, 13, 3, 3) - .5).reshape(Rr.shape) * .070 + (1 - cells(P, 11, 4)[0].reshape(Rr.shape).clip(0, 1)) * .045; h = h + lump * smooth(.70, .78, rr) * smooth(1.02, .92, Rr); v = base.copy(); v[..., 1] = np.maximum(h, -.004 * (Rr > .98)); n = len(th); q = np.array([[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(len(r) - 1) for j in range(n)]); f = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); v = v.reshape(-1, 3); f = f if vnormals(v, f)[len(v) // 3, 1] > 0 else f[:, ::-1]
    e = v[f]; ar = np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1); f = f[ar > 1e-10]; rs = np.random.default_rng(11); K = []
    for k in range(26): a = k / 26 * 6.283 + rs.uniform(-.1, .1); w = rs.uniform(.78, 1.0); q_ = 1 / (abs(math.sin(a)) ** 3.2 + abs(math.cos(a)) ** 3.2) ** (1 / 3.2); at = V(math.sin(a) * q_ * w, float(np.interp(w, [.78, .87, 1.0], [.17, .135, .02])), math.cos(a) * q_ * w); s = rs.uniform(.030, .062); K.append(sculpt(lambda p: clods(p, at, k, s), at - .11, at + .11, .0075))
    return [Piece(v, f, 'pit', None, np.stack([rr.ravel(), 0 * P[:, 0], 0 * P[:, 0], 0 * P[:, 0]], 1), 900, 1.0), Piece(*joined(K), 'clods', None, None, 420, .9)]

def paint(M, tags):
    n = len(M.P); P, N, ao, m = M.P, M.N, M.ao, M.mask; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .85, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, broad = curve(M, 2), curve(M, 5), curve(M, 14); up = N[:, 1]
    base = lambda i, f=18, k=.7: .50 + (fbm(P[i], f, 3, 4) - .5) * k + cv[i] * .30 + wide[i] * .22 - smooth(.85, .3, ao[i]) * .35
    i = is_('stone'); p = P[i]; x = base(i) + .06; c = STONE(x); streak = smooth(.52, .72, fbm(p, (16, 2.2, 16), 9, 3)); c = lerp(c, c * V(.55, .55, .52), (streak * .6)[:, None]); lich = smooth(.62, .70, fbm(p, 11, 21, 3)); c = lerp(c, tone(0, (.10, .095, .05), 1, (.30, .29, .20))(x), (lich * .55)[:, None]); ms = smooth(.40, .62, fbm(p, 9, 31, 3) + .45 * smooth(.45, .0, p[:, 1]) + .30 * smooth(.3, .9, up[i]) - .12); col[i] = lerp(c, MOSS(x + .1), (ms * .85)[:, None]); h[i] = (fbm(p, 60, 5, 3) - .5) * .003 + ms * .002
    for t in ('earth', 'clods', 'pit'):
        i = is_(t); p = P[i]; x = base(i, 24, .8); c = EARTH(x); g = smooth(.50, .66, fbm(p, 7, 41, 3) + .10 * up[i]) * (1. if t == 'earth' else .45); blade = fbm(p, (120, 14, 120), 43, 2); col[i] = lerp(c, MOSS(x - .05 + blade * .4), (g * .85)[:, None]); pale = smooth(.80, .86, noise(p, 70, 47)); col[i] = lerp(col[i], STONE(.6 + .3 * noise(p, 40, 2)), (pale * .5 * (1 - g))[:, None]); rough[i] = .95; h[i] = (fbm(p, 50, 7, 3) - .5) * .008
        if t == 'pit': r = m[i, 0]; col[i] *= np.interp(r, [0, .60, .70, .76, .82], [.02, .05, .22, .7, 1.])[:, None]; root = smooth(.9, .96, ridge(p, (12, 30, 12), 3, 2)) * smooth(.66, .7, r) * smooth(.80, .74, r); col[i] = lerp(col[i], V(.09, .062, .036), (root * .7)[:, None])
    for t in ('wood', 'yoke'):
        i = is_(t); p = P[i]; g = np.maximum(fbm(p, (45, 7, 45), 5, 4), 0); x = .52 + (g - .5) * .9 + cv[i] * .32 + wide[i] * .12 - smooth(.8, .3, ao[i]) * .3 - .15 * smooth(.25, .0, p[:, 1]); c = OAK(x); grey = smooth(.4, .65, fbm(p, 5, 13, 3)) * smooth(.2, .8, up[i]); col[i] = lerp(c, c.mean(1, keepdims=True) * V(1.25, 1.2, 1.1), (grey * .6)[:, None]); rough[i] = .72; h[i] = (g - .5) * .004
    i = is_('straw'); p = P[i]; q = p - V(0, .42, 0); a = np.arctan2(q[:, 0], q[:, 2]); turn = (q[:, 1] + a / 6.283 * .034) / .034; fib = fbm(np.stack([a * 1.2, turn * .8, 0 * a], 1), (9, 22, 1), 3, 3); bind = smooth(.16, .06, np.abs((a * 46 / 6.283 + np.floor(turn) * .38) % 1 - .5)); x = .46 + (fib - .5) * .7 + .30 * np.abs(np.cos(turn * np.pi)) - .18 + cv[i] * .2 + wide[i] * .15 - smooth(.8, .3, ao[i]) * .3 + (fbm(p, 6, 8, 2) - .5) * .3; c = STRAW(x); c = lerp(c, tone(0, (.03, .018, .008), 1, (.17, .11, .045))(x), (bind * .75)[:, None]); hole = smooth(1.12, .95, np.sqrt((q[:, 0] / .060) ** 2 + ((q[:, 1] - .045) / .040) ** 2)) * (q[:, 2] > .1); col[i] = lerp(c, V(.004, .0025, .0015), (hole * .95)[:, None]); h[i] = (fib - .5) * .003 + bind * .0015
    i = is_('bees'); p = P[i]; st = smooth(-.2, .2, np.sin(p[:, 1] * 480 + p[:, 0] * 300)); col[i] = lerp(V(.030, .015, .004), V(.62, .34, .05), st[:, None]); glow[i] = .22 * st; rough[i] = .5
    i = is_('bell'); p = P[i]; x = .50 + (fbm(p, 16, 5, 3) - .5) * .6 + cv[i] * .45 + wide[i] * .3 - smooth(.8, .25, ao[i]) * .3; c = BRONZE(x); ver = smooth(.55, .72, fbm(p, (14, 5, 14), 15, 3) - .2 * cv[i]); col[i] = lerp(c, tone(0, (.010, .022, .018), 1, (.085, .150, .115))(x), (ver * .7)[:, None]); metal[i] = .75 * (1 - ver * .7); rough[i] = lerp(.32, .7, ver); ins = smooth(-.1, -.5, up[i]) * (np.hypot(p[:, 0], p[:, 2]) < .27); col[i] *= lerp(1, .35, ins)[:, None]
    i = is_('iron', 'clapper'); x = base(i, 30); col[i] = lerp(IRON(x), V(.075, .030, .013), (smooth(.55, .7, fbm(P[i], 26, 8, 3)) * .6)[:, None]); metal[i] = .6; rough[i] = .5
    cre = smooth(-.7, .0, wide); col *= lerp(.55, 1, np.maximum(cre, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .08, 1), metal=metal, glow=glow, thin=thin, normal=bump(M, h), ao=ao)

if __name__ == '__main__':
    for name in sys.argv[1:] or ('headstone', 'skep', 'bell_frame', 'grave'):
        OLD = glb.load(os.path.join(HERE, 'rigs', name + '.glb')); os.makedirs(f'/tmp/hi_{name}', exist_ok=True); P = globals()[name]()
        for p in P: p.weights = p.weights or (lambda v: (np.full((len(v), 2), OLD.index['root']), np.tile([1., 0.], (len(v), 1))))
        S = 512; L = low(P, S, 2); M = bake(L, P, S); j, w = weights(L, P, OLD); print(name, [(p.tag, int((L.piece[L.f[:, 0]] == k).sum())) for k, p in enumerate(P)]); tags = [p.tag for p in P]; ship(name, L, j, w, M, paint(M, tags), OLD); look(name, L, f'/tmp/hi_{name}/look.png', w=420, h=420, views=(30, 200), tall=1.3 if name != 'grave' else 1.1, wide=1.5 if name != 'grave' else 2.4, zoom=1.0, spp=10)
