"""What the painted heroes beside the Mourner share: her tailoring on another skeleton, and one painter for each kind of stuff (docs/LOOK.md).

    H = Hero('bidder', 1.08)        the old body's bones. Everything is modelled at the Mourner's size and made H.k times as large when it is baked
    @H.part                         a function that gives pieces; make, clay, bake, paint, file and look are the steps, as in mourner.py
    S = Stuff(M, tags, H)           the painter: S.wool('coat', ...), S.leather(...), S.steel(...), S.done()
"""
import os, pickle, sys, time
import numpy as np
from hi import *
from cloth import *
import glb, wax
import mourner as M

def fall(x, m, w): return np.exp(-((x - m) / w) ** 2)
def polar(p, z0=0.0): return np.arctan2(p[:, 0], p[:, 2] - z0)
def tube(p, pts, rs, k=.01):
    d = np.full(len(p), 9., np.float32)
    for i in range(len(pts) - 1): d = smin(d, limb(p, pts[i], pts[i + 1], rs[i], rs[i + 1]), k)
    return d

class Hero:
    def __init__(s, name, k, dx=0.0, hx=0.0, panels=None, y2=.52):
        s.name, s.k, s.dx, s.hx, s.panels, s.y2 = name, k, dx, hx, panels or {}, y2; s.old = glb.load(os.path.join(HERE, 'rigs', name + '.glb')); s.T = f'/tmp/hi_{name}'; os.makedirs(s.T, exist_ok=True); s.parts = {}; s.kept = {}
        s.J = {q: V(*(s.old.rest[i] / k)) for i, q in enumerate(s.old.names)}; s.hers = {q: v.copy() for q, v in M.J.items()}; s.weights = dict(M.WEIGHTS); s.lids = {}
        if 'armL' not in s.J: return   # a horse has nothing of hers
        # The Mourner's own functions, on these bones.
        M.OLD, M.IX, M.J = s.old, s.old.index, s.J; M.SH, M.EL, M.WR, M.GRIP = s.J['armL'], s.J['foreL'], s.J['handL'], s.J.get('weapon', s.J['handR']); M.HAND_DIR = (s.J['handR'] - s.J['foreR']).astype(float); M.WR3 = M.weapon_frame()
        s.weights['panel'] = lambda q, n: chain(s.old, ['hips', n + '1', n + '2'], lambda z: np.interp(z[:, 1], [s.y2 - .16, s.y2 + .08, s.y2 + .22, .93], [2, 1.1, .95, 0]), [0, 1, 2])(q)
        s.weights['mantle'] = s.on_cape; s.weights['row'] = lambda q, names, ys: chain(s.old, list(names), lambda z: np.interp(z[:, 1], ys, np.arange(len(names))[::-1]), list(range(len(names))))(q)
        s.weights['along'] = lambda q, names, ys: chain(s.old, list(names), lambda z: np.interp((z - M.GRIP) @ M.WR3[:, 1], ys, np.arange(len(names))[::-1]), list(range(len(names))))(q)
    def on_cape(s, q): a = smooth(.15 + s.dx * .6, .33 + s.dx, np.abs(q[:, 0])) * .86 * (1 - .5 * smooth(.05, .17, np.abs(q[:, 2]))); return M.top2(['chest', 'armL', 'armR'], np.stack([1 - a, a * (q[:, 0] > 0), a * (q[:, 0] <= 0)], 1))
    # ---- steps
    def part(s, fn): s.parts[fn.__name__] = fn; return fn
    def get(s, n): return pickle.load(open(f'{s.T}/{n}.pkl', 'rb'))
    def pieces(s, names=None): return [p for n in (names or s.parts) if os.path.exists(f'{s.T}/{n}.pkl') for p in s.get(n)]
    def keep(s, name, x): pickle.dump(x, open(f'{s.T}/{name}.lay', 'wb')); return x
    def lay(s, name): return pickle.load(open(f'{s.T}/{name}.lay', 'rb'))
    def bones(s, meta):
        P = [Piece(np.zeros((0, 3)), np.zeros((0, 3)), t, b) for t, b, _ in meta]
        for p, (_, _, w) in zip(P, meta): p.weights = None if w is None else (lambda v, w=w: s.weights[w[0]](v / s.k, *w[1:]))
        return P
    def main(s, paint, worn, loose, colours, size=2048):
        what, more = (sys.argv[1] if len(sys.argv) > 1 else 'make'), sys.argv[2:]; name = s.name
        if what == 'make':
            for n in more or s.parts: t0 = time.time(); q = s.parts[n](); pickle.dump(q, open(f'{s.T}/{n}.pkl', 'wb')); print(n, round(time.time() - t0), 's', sum(len(p.v) for p in q), 'fine corners', sum(len((p.low or fewer(p.v, p.f, p.tris))[1]) for p in q), 'triangles', flush=True)
        if what == 'clay':
            from clay import clay; tilt = tuple(int(x) for x in os.environ.get('TILT', '52,14').split(',')); clay(s.pieces(more or None), f'{s.T}/clay.png', colours=colours, tilt=tilt, views=tuple(int(x) for x in os.environ.get('VIEWS', '200,20,110').split(',')), tall=float(os.environ.get('TALL', '1.95')))
        if what in ('all', 'bake'):
            P = s.pieces()
            for p in P:
                p.low = p.low if p.low is not None else fewer(p.v, p.f, p.tris); p.v = p.v * s.k; p.low = (p.low[0] * s.k, p.low[1])
            L = lay(P, size); B = bake(L, P, size); pickle.dump((L, B, [(p.tag, p.bones, p.weights) for p in P]), open(f'{s.T}/bake.pkl', 'wb')); print({p.tag: int((L.piece[L.f[:, 0]] == i).sum()) for i, p in enumerate(P)})
        if what in ('all', 'bake', 'paint', 'file', 'look'):
            L, B, meta = pickle.load(open(f'{s.T}/bake.pkl', 'rb')); tags = [m[0] for m in meta]; jj, ww = weights(L, s.bones(meta), s.old); o = np.zeros((len(L.v), 2), int)
            for i, t in enumerate(tags): on = L.piece == i; t = t.replace('_in', ''); o[on, 0] = worn.get(t, 0); o[on, 1] = np.round(255 * np.clip(loose(t, L.v[on] / s.k), 0, 1))
            jj = np.c_[jj, o]
            if what == 'file': file(name, L, jj, ww, s.old)
            elif what != 'look':
                t0 = time.time(); B.P = B.P / s.k; C = paint(B, tags); B.P = B.P * s.k; print('paint', round(time.time() - t0), 's', flush=True); part = np.array([worn.get(t, 0) for t in tags] + [0])[B.piece]; br = C['colour'] @ V(.3, .4, .3); print('how bright each part is (PAINTED in src/engine/dresses.ts):', [round(float(np.median(br[(part == q) & B.inside])), 4) for q in range(8) if ((part == q) & B.inside).any()])
                ship(name, L, jj, ww, B, C, s.old, how=dict(color=(1024, 'etc1s'), normal=(1024, 'uastc'), surface=(1024, 'etc1s')))
            if os.environ.get('LOOK', '1') == '1' and what != 'file': look(name, L, f'{s.T}/look.png', w=560, h=760, tall=1.9 * s.k, views=(200, 20, 110), spp=10)
    # ---- cloth
    def body(s, more=None): f = M.body_c if more is None else lambda p: smin(M.body_c(p), more(p), .05); return M.coll(f, (-.80, .80, -.36), (.80, 1.72, .36))
    def cape(s, tag, long, gap=13, y0=1.558, r0=.112, slope=(16, 34), lay=(), tris=2400, inner=300, by=.013, keep=None, rows=34, cols=150, bend=14, seed=62, folds=1.0, density=1.15, frames=55, lining=.25, z0=-.012, sq=1.04):
        """A round of heavy wool over both shoulders, open in front. long(back, side): how far it falls."""
        m, n = rows, cols; g = np.radians(gap); th = np.linspace(g, 2 * np.pi - g, n); G = np.zeros((m, n, 3)); L = long(np.maximum(-np.cos(th), 0), np.abs(np.sin(th)))
        for i in range(m):
            t = i / (m - 1); q = L * t; a = np.radians(lerp(*slope, t)); r = r0 + q * np.cos(a); G[i] = np.stack([np.sin(th) * r * sq, y0 - q * np.sin(a) + folds * .012 * (np.sin(th * 6 + 1 + seed) + .6 * np.sin(th * 11 + seed)) * t, np.cos(th) * r + z0], 1)
        pin = np.zeros((m, n)); pin[:2] = 1; G = hang(G, pin, list(lay), frames=frames, bend=bend, stiffness=9, mass=.6, gap=.009, friction=1.5)
        return cloth(tag, G, by=by, keep=keep, tris=tris, inner=inner, weights=('mantle',), gores=4, lining=lining, density=density, outward=lambda v: v * [1, 0, 1] + [0, .25, 0], ripple=lambda u, v, P: (fbm(P, (8, 6, 8), seed, 3) - .5) * .011), G
    # ---- limbs, one side; both() gives the other
    def both(s, p):
        r = p.mirrored(); r.weights = None if p.weights is None else (p.weights[0], 'R', *p.weights[2:]); return [p, r]
    def fist(s, tag, tris=520, cuff=True, k=1.0, bones=('handL',)):
        """A fist round a bar along z through the grip."""
        EL, WR = M.EL, M.WR; f = norm(WR - EL); z = V(0, 0, 1); o = norm(np.cross(f, z)); o = o if o[0] > 0 else -o; g = WR + f * .085; at = lambda a, b, c: g + f * a * 1.06 * k + o * b * 1.08 * k + z * c * 1.10 * k
        def fn(p):
            d = smin(limb(p, at(-.085, .004, 0), at(-.03, .020, 0), .038 * k, .043 * k), limb(p, at(-.02, .030, -.036), at(-.005, .030, .038), .028 * k, .030 * k), .03)
            for j, c in enumerate((-.046, -.015, .016, .047)):
                e = tube(p, [at(.006, .042, c), at(.042 * (1 - .05 * abs(j - 1.6)), .024, c), at(.040, -.018, c * .95), at(.004, -.036, c * .92), at(-.020, -.026, c * .9)], [.0178 * k, .0172 * k, .0162 * k, .0152 * k, .0142 * k], .005); e = smin(e, ball(p, at(.006, .043, c), .0195 * k), .005); e = smin(e, ball(p, at(.043, .023, c), .0182 * k), .004); d = smin(d, e, .004)
            d = smin(d, tube(p, [at(-.055, 0, .030), at(-.030, -.028, .060), at(.012, -.038, .048)], [.022 * k, .019 * k, .015 * k], .006), .008); d = smin(d, limb(p, WR - f * .05, WR + f * .02, .036, .037), .02)
            if cuff:
                t = (p - WR) @ f; q = np.linalg.norm((p - WR) - t[:, None] * f, axis=1); R = np.interp(t, [-.10, -.05, .0, .03], [.062, .053, .044, .042]); d = np.minimum(d, smax(np.abs(q - R) - .0045, np.abs(t + .036) - .060, .004)); d = np.minimum(d, np.hypot(q - R - .002, t + .094) - .0065)
            return d * .85
        v, m = biggest(*sculpt(fn, g - .20, g + .16, .003), 1, 3000); return Piece(v, m, tag, list(bones), None, tris, 1.0)
    def lamp(s, scale=1.0, links=True, tag='lamp'):
        """The Mourner's lantern on this one's chain."""
        C, B = s.J['chain'], s.J['lantern']; top = s.hers['lantern'].astype(float); out = []
        for p in M.lantern()[:2]: p.v = (p.v - top) * scale + B; p.tag = tag if p.tag == 'lamp' else p.tag; out.append(p)
        y1 = B[1] + .004; n = max(3, int(round((C[1] - y1) / .0275)))
        def chain_(p):
            d = np.full(len(p), 9., np.float32)
            for k in range(n + 1): q = p - V(C[0], lerp(C[1], y1, k / n), C[2]); a, b = (0, 2) if k % 2 else (2, 0); d = np.minimum(d, np.hypot(np.hypot(q[:, a], np.maximum(np.abs(q[:, 1]) - .009, 0)) - .0095, q[:, b]) - .0042)
            return d
        v, f = sculpt(chain_, (C[0] - .03, y1 - .03, C[2] - .03), (C[0] + .03, C[1] + .03, C[2] + .03), .0024); q = Piece(v, f, 'chain', None, None, 32 * (n + 1), .7); q.weights = ('row', ('chain', 'lantern'), (y1, C[1] - .01)); return out + [q]
    def onto(s, p, tris=None): p.v = M.onto(p.v); p.low = None if p.low is None else (M.onto(p.low[0]), p.low[1]); p.bones = ['weapon']; p.weights = None; return p
    def face(s, tag='face', nose=1.0, gaunt=1.0, wide=1.0, tris=620, c=(0, 1.668, .050), density=1.3):
        """A living face, eyes lowered: brow, nose, cheekbones, a closed mouth. Masks: 0 the line of the lids, 1 the lips, 2 the hollows."""
        C = V(*c)
        def f(p):
            q = (p - C) / V(wide, 1, 1); a = M.sym(q); d = ball(q, (0, .016, -.014), (.080, .116, .092)); d = smin(d, ball(q, (0, -.078, .036), (.034, .034, .032)), .04); d = smin(d, limb(a, (.010, .037, .070), (.054, .032, .050), .0125, .010), .014)
            d = smin(d, limb(q, (0, .032, .070), (0, -.014, .070 + .030 * nose), .010, .0145), .010); d = smin(d, ball(a, (.012, -.018, .080), (.010, .009, .011)), .006); d = smin(d, ball(a, (.049, -.012, .046), (.022, .017, .022)), .016); d = smin(d, limb(a, (.062, -.030, -.010), (.026, -.094, .034), .020, .018), .03)
            d = smax(d, -ball(a, (.031, .012, .090), (.022, .014, .020)), .010); d = smax(d, -ball(a, (.052, -.052, .062), (.018, .030, .020 * gaunt)), .022); d = smin(d, ball(a, (.031, .009, .060), (.0195, .0125, .014)), .003); d = smax(d, -limb(a, (.014, .001, .082), (.047, .002, .070), .0020, .0020), .002)
            d = smin(d, smin(ball(q, (0, -.050, .070), (.024, .0062, .012)), ball(q, (0, -.062, .067), (.019, .0075, .012)), .002), .006); d = smax(d, -limb(a, (0, -.0555, .084), (.026, -.056, .072), .0018, .0015), .002)
            for k in (0, 1): d = smax(d, -limb(a, (.019 + .004 * k, -.022, .078), (.036 + .006 * k, -.064 - .006 * k, .058), .0022, .0012), .004)
            return d * .9
        v, m = biggest(*sculpt(f, C - V(.13, .16, .06), C + V(.13, .15, .14), .0026)); q = ((v - C) / [wide, 1, 1]).astype(np.float32); a = M.sym(q); eye = limb(a, (.014, .001, .078), (.047, .002, .066), .002, .002); lip = np.minimum(ball(q, (0, -.050, .072), (.024, .008, .014)), ball(q, (0, -.062, .069), (.020, .009, .014))); K = np.stack([smooth(.012, .002, eye), smooth(.003, -.002, lip), smooth(.030, .0, np.linalg.norm(a - V(.031, .006, .072), axis=1)), 0 * lip], 1); return Piece(v, m, tag, ['head'], K, tris, density)

class Stuff:
    """The painter's table: every kind of stuff takes tags and colours (linear) and writes colour, roughness, metal and height."""
    def __init__(s, M_, tags):
        n = len(M_.P); s.M, s.P, s.N, s.ao, s.K = M_, M_.P, M_.N, M_.ao, M_.mask; s.tag = np.array(tags + [''])[M_.piece]; s.col = np.zeros((n, 3), np.float32); s.rough = np.full(n, .85, np.float32); s.metal, s.glow, s.thin, s.h = (np.zeros(n, np.float32) for _ in range(4)); s.fine, s.mid, s.big = curve(M_, 2.5), curve(M_, 7), curve(M_, 22)
    def on(s, *t): return np.isin(s.tag, t)
    @staticmethod
    def mix(a, b, t): return a + (np.asarray(b, np.float32) - a) * np.asarray(t)[:, None]
    def flat(s, tags, colour, rough=.9): b = s.on(*tags); s.col[b] = V(*colour); s.rough[b] = rough
    def wool(s, tags, dark, base, light, crest, weave=1.0, dust=.4, mud=0.0, stain=.5, trim=None, sheen=0.0):
        """Heavy cloth. mud: how high dirt climbs, metres. trim: (colour, from, to, share that lives) sewn along the edge, metres from it."""
        b = s.on(*tags); p = s.P[b]; mix = s.mix; u, v, e = s.K[b, 0], s.K[b, 1], s.K[b, 2] * .06; sheet = (s.K[b, 2] > 0).any(); up = s.N[b, 1]; m_, g_, f_ = s.mid[b], s.big[b], s.fine[b]; y = p[:, 1]
        c = np.broadcast_to(V(*base), p.shape).copy(); c = mix(c, V(*light), smooth(.35, .75, fbm(p, (7, 3.5, 7), 11))); c = mix(c, V(*dark), smooth(.46, .76, fbm(p, (5, 3, 5), 15)) * .8); slub = fbm(np.stack([p[:, 0] * 90 + p[:, 2] * 60, y * 14, p[:, 2] * 40], 1), 1.0, 7, 3); c *= lerp(1 - .30 * weave, 1 + .30 * weave, slub)[:, None]
        c *= lerp(.08, 1.0, smooth(-.70, .25, m_) * smooth(-.90, .15, g_))[:, None]; c = mix(c, V(*crest), smooth(.10, .75, m_) * smooth(.25, .7, fbm(p, 22, 21, 3)) * .6 + smooth(.3, .85, f_) * smooth(.45, .7, fbm(p, 30, 27, 3)) * .35)
        c = mix(c, V(.060, .055, .055), smooth(.55, .95, up) * smooth(.45, .75, fbm(p, 13, 33)) * dust); s.rough[b] = lerp(.80, .95, slub) - sheen
        if sheet:
            band = smooth(.031, .028, e); seam = smooth(.0032, .0014, np.abs(e - .0275)); s.h[b] += -.0016 * seam + .0012 * band; c = mix(c, c * .55, seam)
            if trim is not None:
                tc, e0, e1, live = trim; q = smooth(e0 - .0015, e0 + .0015, e) * smooth(e1 + .0015, e1 - .0015, e); worn = lerp(1 - live, 1, smooth(.26, .50, fbm(p, (26, 26, 26), 41, 3))); cord = .5 + .5 * np.sin((p[:, 0] + p[:, 1] * 1.3 + p[:, 2]) * 700); t = np.broadcast_to(V(*tc), p.shape) * lerp(.55, 1.15, fbm(p, 34, 43, 3))[:, None] * lerp(.18, 1.0, smooth(-.7, .2, m_))[:, None]; c = mix(c, t, q * worn); s.h[b] += .0022 * q * worn * (.7 + .3 * cord); s.rough[b] = lerp(s.rough[b], .72, q * worn)
            fray = smooth(.006, .001, e); c = mix(c, V(*crest), fray * .7 * smooth(.3, .6, fbm(p, 60, 3, 2)))
        if mud:
            wick = y + (fbm(p, (16, 4, 16), 6, 3) - .5) * .30; d = smooth(mud, mud * .2, wick); c = mix(c, V(.017, .0115, .008), d * .88); cl = d * smooth(.45, .75, fbm(p, 34, 8, 3)); c = mix(c, V(.040, .028, .019), cl * .6); s.h[b] += cl * .0022; s.rough[b] = lerp(s.rough[b], .6, smooth(mud * .8, mud * .1, wick) * .6)
        c = c * lerp(.80, 1.50, smooth(-.25, .75, up))[:, None]; c = c * lerp(1, 1 - stain, smooth(.50, .72, fbm(p, (4.5, 2.6, 4.5), 95, 4)))[:, None]; s.h[b] += (fbm(p, 95, 2, 3) - .5) * .0020 * weave + (fbm(p, (26, 14, 26), 5, 3) - .5) * .0030; s.col[b] = c; return b
    def linen(s, tags, dark=(.10, .098, .095), light=(.27, .275, .28), dirt=.5, low=0.0):
        b = s.on(*tags); p = s.P[b]; mix = s.mix; c = mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), smooth(.15, .7, fbm(p, 12, 3))); c *= lerp(.16, 1.08, smooth(-.75, .25, s.mid[b]) * smooth(-1, .1, s.big[b]))[:, None]; c = mix(c, V(*light) * 1.25, smooth(.2, .8, s.fine[b]) * .4); c = mix(c, V(.050, .036, .026), smooth(.50, .74, fbm(p, 9, 9)) * dirt)
        if low: c = mix(c, V(.035, .025, .018), smooth(low, low * .25, p[:, 1] + (fbm(p, 14, 6) - .5) * .2) * .85)
        s.col[b] = c; s.rough[b] = .88; s.thin[b] = .10; s.h[b] = (fbm(p, 120, 5, 2) - .5) * .0014 + np.sin((p[:, 0] + p[:, 2] * .8) * 1500) * .0002; return b
    def leather(s, tags, dark, light, edge, r=.5, mud=0.0):
        b = s.on(*tags); p = s.P[b]; mix = s.mix; c = mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), fbm(p, 20, 5)); cr = ridge(p, 55, 9, 2); c *= lerp(.22, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; w = smooth(.12, .7, s.fine[b]) * lerp(.5, 1, smooth(.3, .6, fbm(p, 40, 8, 2))); c = mix(c, V(*edge), w * .8); s.rough[b] = lerp(r, r + .25, fbm(p, 30, 6)) - w * .08; s.h[b] = -smooth(.86, .97, cr) * .0014 + (fbm(p, 120, 7, 2) - .5) * .0010
        if mud: d = smooth(mud, mud * .12, p[:, 1] + (fbm(p, 20, 6) - .5) * .16); c = mix(c, V(.045, .032, .023), d * .85); s.rough[b] = lerp(s.rough[b], .8, d); s.h[b] += d * (fbm(p, 60, 2, 3) - .5) * .004
        s.col[b] = c; return b
    def steel(s, tags, dark, base, edge, r=.42, rust=.4, scratch=.6):
        b = s.on(*tags); p = s.P[b]; mix = s.mix; c = mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*base), smooth(.25, .7, fbm(p, 14, 3))); c *= lerp(.22, 1.05, smooth(-.7, .1, s.mid[b]))[:, None]; w = smooth(.12, .55, s.fine[b]); ru = smooth(.56, .74, fbm(p, 17, 61)) * smooth(.1, -.5, s.mid[b] - .2) * rust; c = mix(c, V(.075, .032, .016), ru); c = mix(c, V(*edge), w * .85); sc = (smooth(.955, .985, ridge(p, (22, 90, 60), 12, 1)) + smooth(.96, .985, ridge(p, (80, 18, 70), 18, 1))) * scratch; c = mix(c, V(*edge), sat(sc) * .45); s.col[b] = c; s.metal[b] = 1 - ru * .8; s.rough[b] = np.clip(r + (fbm(p, 24, 4) - .5) * .30 - w * .12 + ru * .4, .14, 1); s.h[b] = (fbm(p, 40, 9, 2) - .5) * .0016 - sat(sc) * .0005; return b
    def skin(s, tag, tone_=(.235, .125, .080), red=(.27, .085, .055), pale=1.0, rough=.52):
        b = s.on(tag); p = s.P[b]; mix = s.mix; eye, lip, hollow, _ = s.K[b].T; c = np.broadcast_to(V(*tone_), p.shape).copy() * pale; c *= lerp(.72, 1.22, fbm(p, 22, 3, 3))[:, None]; c = mix(c, V(*red) * pale, smooth(.45, .75, fbm(p, 16, 17)) * .45); c *= lerp(.20, 1.10, smooth(-.75, .2, s.mid[b]))[:, None]; c = mix(c, V(.030, .015, .014), hollow * .55); c = mix(c, V(.010, .006, .006), eye * .9); c = mix(c, V(.13, .040, .034) * pale, lip * .75); s.col[b] = c; s.rough[b] = rough + (fbm(p, 50, 4, 2) - .5) * .2; s.thin[b] = .06; s.h[b] = (fbm(p, 170, 6, 2) - .5) * .0010; return b
    def hair(s, tag, dark, light, along=lambda p: p[:, 1]):
        b = s.on(tag); p = s.P[b]; g = fbm(p, (150, 16, 150), 3, 3); c = s.mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), smooth(.3, .75, g)); s.col[b] = c * lerp(.2, 1.1, smooth(-.7, .3, s.mid[b]))[:, None]; s.rough[b] = .80; s.h[b] = (g - .5) * .004; return b
    def wood(s, tags, dark, light, grain=(90, 90, 6), r=.6, frame=None):
        b = s.on(*tags); p = s.P[b] if frame is None else frame(s.P[b]); g = fbm(p, grain, 3, 3); c = s.mix(np.broadcast_to(V(*dark), p.shape).copy(), V(*light), smooth(.2, .8, g)); c *= lerp(.35, 1.2, smooth(-.6, .4, s.mid[b]))[:, None]; c = s.mix(c, V(*light) * 1.7, smooth(.25, .8, s.fine[b]) * .5); s.col[b] = c; s.rough[b] = lerp(r + .14, r - .08, g); s.h[b] = (g - .5) * .0016; return b
    def glass(s, tag='glass', cold=0.0):
        b = s.on(tag); p = s.P[b]; y = p[:, 1]; m = np.median(y) if b.any() else 0; g = np.exp(-((y - m + .03) / .075) ** 2); s.col[b] = s.mix(np.broadcast_to(V(.55, .20, .045), p.shape).copy(), V(.95, .62, .26), g); s.glow[b] = lerp(.55, 1.0, g) * lerp(.8, 1.1, fbm(p, (30, 6, 30), 3, 3)); s.rough[b] = .22; return b
    def sewing(s, tags, thread, off=.0285, **k): """Hems of sheets, by the metres from the edge that they bring (needle.py)."""; s.needle().hem(tags, thread, off, lambda i: s.K[i, 2] * .06, **k)
    def needle(s, bulge=None): import needle; return needle.Needle(s.P, s.N, s.tag, s.col, s.rough, s.h, texel(s.M), s.fine if bulge is None else bulge)
    def done(s): return dict(colour=np.maximum(s.col, 0), rough=np.clip(s.rough, .10, 1), metal=sat(s.metal), glow=sat(s.glow), thin=sat(s.thin), normal=bump(s.M, s.h), ao=np.clip(s.ao * lerp(.72, 1, smooth(-.7, .05, s.mid)), 0, 1))

def film(name, wants, out, size=(300, 380), yaw=25, tilt=48, cols=6, spp=6):
    """The finished body in its clips, in its own colours, without the game: film('bidder', [('reap1', .18), ('walk', .2, 200)], path)."""
    import pose; from PIL import Image
    o = glb.load(os.path.join(ROOT, 'public/assets/char', name + '.glb')); at = o.doc['meshes'][0]['primitives'][0]['attributes']; uv = o.get(at['TEXCOORD_0']).astype(float)
    t = o.doc['meshes'][0]['primitives'][0].get('material'); im = np.asarray(Image.open(f'/tmp/hi_{name}/color.png').convert('RGB').resize((1024, 1024))) / 255.; im = im ** 2.2
    ext = (((o.doc.get('materials') or [{}])[t or 0].get('normalTexture') or {}).get('extensions') or {}).get('KHR_texture_transform') or {}; uv = uv * ext.get('scale', [1, 1]) + ext.get('offset', [0, 0])
    k = (uv * 1024).astype(int).clip(0, 1023); pose.film(o, o.v, o.f, o.j, o.w, wants, out, im[k[:, 1], k[:, 0]] * 2.4 + .012, size, spp, yaw=yaw, tilt=tilt, tall=2.05, cols=cols)
if __name__ == '__main__': film(sys.argv[1], [tuple([x.split(':')[0]] + [float(y) for y in x.split(':')[1:]]) for x in sys.argv[2].split(',')], sys.argv[3])
