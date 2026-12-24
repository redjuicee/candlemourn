"""Farthing, the ferryman's dog: a rough-coated lurcher with a grey muzzle and one ear.   python3 tools/art/hi/ferry_dog.py [sculpt [piece,piece]|grey|bake|paint|film|all]

His coat is laid lock by lock: `flesh` is the dog without it, `flow` says which way the hair lies there, `comb` grows a lock from every place and lets it
stand off and hang, and all of it is fused into one skin. The strands inside a lock are painted along the same flow. What he may have on (wax, scarf, bowl) hangs
on bones of its own and is folded away by src/engine/dogparts.ts, which also gives the scarf its wool: `thin` is what tells it from him. Kept in /tmp/hi_ferry_dog."""
import math, os, pickle, sys
import numpy as np
from hi import *
import glb, wax, body
from body import path, strands, mirrored, tone, fitted, WAX
NAME = 'ferry_dog'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}; ID = OLD.index; UP = V(0, 1, 0); two = lambda m: body.two(ID, m)
SIDE = dict(L=1, R=-1); M_ = lambda s: V(SIDE[s], 1, 1); BOWL = V(1.6, 0, 0); HC = V(0, .700, .415); H_ = lambda *a: HC + V(*a)

# ------------------------------------------------------------------------------------------------ the dog under his coat
def trunk(p):
    s = mirrored(p); d = ball(wax.turn(p, (0, .478, .150), pitch=10), (0, 0, 0), (.098, .128, .165)); d = smin(d, limb(p, (0, .520, .06), (0, .520, -.22), .080, .068), .06); d = smin(d, ball(p, (0, .480, -.03), (.082, .092, .16)), .05); d = smin(d, ball(p, (0, .497, -.275), (.084, .088, .110)), .05)
    d = smin(d, limb(p, (0, .535, .20), (0, .632, .345), .084, .062), .05); return smin(d, limb(p, (0, .622, .33), (0, .672, .395), .062, .056), .03)
def skull_(p):
    s = mirrored(p); d = ball(wax.turn(p, HC + V(0, .004, 0), pitch=8), (0, 0, 0), (.071, .062, .083)); d = smin(d, path(p, [H_(0, -.012, .050), H_(0, -.034, .110), H_(0, -.044, .168)], [.047, .036, .030], .02), .03); d = smin(d, limb(s, H_(.022, .036, .058), H_(.044, .034, .044), .015, .013), .012)
    d = smax(d, -ball(s, H_(.037, .012, .079), (.013, .011, .012)), .008); return d
def nose_(p): s = mirrored(p); d = ball(p, H_(0, -.026, .193), (.0205, .0165, .0150)); return smax(d, -ball(s, H_(.009, -.029, .207), (.0050, .0045, .007)), .004)
def eye_(p): return ball(mirrored(p), H_(.0365, .0130, .0745), .0125)
def jaw_(p): return smin(path(p, [H_(0, -.070, .030), H_(0, -.083, .090), H_(0, -.080, .150)], [.026, .021, .017], .01), limb(mirrored(p), H_(.034, -.050, .015), H_(.016, -.074, .110), .012, .010), .012)
EAR = [H_(.044, .046, -.014), H_(.086, .040, -.020), H_(.112, -.018, -.012), H_(.112, -.090, .006)]
def ear_(p):
    n = norm(V(.62, .50, .30)); d = path(p, EAR, [.024, .036, .036, .014], .02); k = np.abs((p - EAR[1]) @ n + 1.05 * np.maximum(0, EAR[1][1] - p[:, 1]) * .55) - .0075; return smin(smax(d, k, .008), limb(p, EAR[0], EAR[1], .018, .012), .012)
STUMP = [H_(-.044, .044, -.014), H_(-.078, .062, -.022)]
def leg_(which, s):
    m = M_(s)
    if which == 'arm':
        A, B, C = J['arm' + s], J['fore' + s], J['hand' + s]; F = V(.096, .026, .222) * m
        d = lambda p: smin(smin(path(p, [A + V(-.012, .03, 0) * m, A * .5 + B * .5 + V(0, 0, -.006), B + V(0, .01, 0)], [.052, .040, .028], .03), path(p, [B, B * .5 + C * .5, C, F + V(0, .012, -.010)], [.029, .024, .021, .022], .015), .02), paw(p, F, s), .016)
    else:
        A, B, C = J['leg' + s], J['shin' + s], J['foot' + s]; F = V(.096, .026, -.334) * m
        d = lambda p: smin(smin(path(p, [A + V(-.014, .0, .004) * m, A * .5 + B * .5 + V(0, .0, -.012), B + V(0, .01, 0)], [.066, .052, .032], .03), path(p, [B, B * .5 + C * .5 + V(0, .006, -.004), C + V(0, .004, .0)], [.033, .026, .018], .015), .02), smin(limb(p, C, F + V(0, .014, -.012), .018, .021), paw(p, F, s), .016), .012)
    return A, B, C, F, d
def paw(p, c, s):
    d = ball(p, c + V(0, .002, 0), (.032, .026, .040))
    for i, x in enumerate((-.022, -.008, .008, .022)): a = c + V(x * .9, .004, .018); b = c + V(x * 1.35, -.004, .052 - .009 * (i in (0, 3))); d = smin(d, limb(p, a, b, .0135, .0130), .006)
    return smax(d, .001 - p[:, 1], .004)
TAIL = [V(0, .525, -.34), J['tail1'], J['tail2'], J['tail3'], V(0, .435, -.79)]
def tail_(p): return path(p, TAIL, [.036, .030, .022, .017, .009], .02)

# ------------------------------------------------------------------------------------------------ which way the hair lies
def flow(p, tag):
    """A unit vector at every point: where a hair that grows there wants to go."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; o = np.zeros_like(p); sx = np.tanh(x / .03)
    if tag == 'trunk':
        low = smooth(.56, .40, y); front = smooth(.20, .32, z) * smooth(.60, .52, y); neck = smooth(.26, .36, z) * (1 - front)
        o = V(0, 0, -1) + V(0, -1, 0) * (.35 + 1.0 * low + 1.6 * front)[:, None] + V(1, 0, 0) * (sx * .30 * (1 - low))[:, None] + V(0, -.5, 0) * neck[:, None]
        o += V(0, 0, .8) * front[:, None]; o += V(0, -.3, -.3) * smooth(-.24, -.36, z)[:, None]
    elif tag == 'head':
        muz = smooth(.505, .535, z); o = V(0, -.15, -1) + V(1, 0, 0) * (sx * .55)[:, None] + (V(0, -1.25, .55) + V(1, 0, 0) * (sx * .5)[:, None]) * (muz * smooth(.700, .665, y))[:, None]; cheek = smooth(.70, .66, y) * (1 - muz); o += V(0, -.9, 0) * cheek[:, None]
    elif tag == 'jaw': o = V(0, -1, .10) + V(1, 0, 0) * (sx * .25)[:, None] + V(0, 0, -.6) * smooth(.52, .46, z)[:, None]
    elif tag == 'earL': o = np.tile(V(.25, -1, .1), (len(p), 1))
    elif tag == 'tail': o = V(0, -.35, -1) + V(0, -.9, 0) * smooth(.012, -.012, y - np.interp(z, [-.79, -.68, -.53, -.37], [.435, .47, .505, .53]))[:, None]
    else: o = V(0, -1, -.28) + V(1, 0, 0) * (np.tanh((x - SIDE[tag[-1]] * .09) / .02) * .12)[:, None]          # legs
    n = noise(p, 9, 3)[:, None] * V(1, 0, 0) + noise(p, 9, 4)[:, None] * V(0, 1, 0) + noise(p, 9, 5)[:, None] * V(0, 0, 1) - .5; return norm(norm(o) + n * .95)

def scatter(v, f, gap, seed):
    """Places on a skin, no two nearer than gap(point)."""
    rs = np.random.default_rng(seed); a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); i = rs.choice(len(f), 30000, p=a / a.sum()); b = rs.dirichlet((1, 1, 1), 30000); p = np.einsum('ij,ijk->ik', b, v[f[i]]); g = gap(p); keep = g < 1; p, g = p[keep], g[keep]; tree = cKDTree(p); dead = np.zeros(len(p), bool); out = []
    for k in range(len(p)):
        if dead[k]: continue
        out.append(k); dead[tree.query_ball_point(p[k], g[k])] = True
    return p[out].astype(np.float32)
def comb(field, at, tag, long, wide, lift=.35, droop=.5, seed=0, rings=9):
    """Locks from the places `at`: (vertices, faces, how far along its lock, a number of its own). long(p), wide(p) in metres. They leave the skin at `lift`, lie down again and hang."""
    n = len(at); g = wax.grad(field, at); at = at - g * field(at)[:, None]; L = long(at) * (.72 + .56 * noise(at, 90, seed + 1)); W = wide(at) * (.8 + .4 * noise(at, 120, seed + 2)); own = noise(at, 311, seed + 3); p = at - g * .006; P, D, G = [], [], []; step = L / (rings - 1); lf = lift * (.55 + .9 * noise(at, 70, seed + 9))
    for k in range(rings):
        t = k / (rings - 1); gr = wax.grad(field, p); d = flow(p, tag); d = d - gr * (d * gr).sum(1, keepdims=True) * (1 - .45 * t); d = norm(d); d = norm(d + gr * (lf * (1 - .7 * t))[:, None] - UP * (droop * t * t)); q = p + d * step[:, None]; sd = field(q); q = q + wax.grad(field, q) * np.maximum(.0015 + .004 * t - sd, 0)[:, None]; P.append(p.copy()); D.append(d); G.append(gr); p = q
    P, D, G = (np.stack(a, 1) for a in (P, D, G)); S = norm(np.cross(D, G)); U = norm(np.cross(S, D)); m = 8; an = np.arange(m) / m * 2 * np.pi; t = np.linspace(0, 1, rings); prof = np.sin(np.pi * np.minimum(.16 + t * .84, 1) ** .72) ** .8; prof[-1] = .05; bend = (own - .5)[:, None] * .9 * t[None] ** 2
    w = W[:, None] * prof[None]; h = np.minimum(.0046, W * .30)[:, None] * prof[None]; c = P + S * (bend * L[:, None] * .35)[..., None]; v = c[:, :, None] + S[:, :, None] * (w[:, :, None] * np.cos(an))[..., None] * .5 + U[:, :, None] * (h[:, :, None] * np.sin(an))[..., None]; v = v.reshape(-1, 3)
    f = np.array([[a * m + b, a * m + (b + 1) % m, (a + 1) * m + (b + 1) % m, a * m + b, (a + 1) * m + (b + 1) % m, (a + 1) * m + b] for a in range(rings - 1) for b in range(m)]).reshape(-1, 3); cap = np.array([[0, b + 1, b] for b in range(1, m - 1)] + [[(rings - 1) * m, (rings - 1) * m + b, (rings - 1) * m + b + 1] for b in range(1, m - 1)]); f = np.concatenate([f, cap]); q = v[:rings * m]; vol = np.einsum('ij,ij->i', q[f[:, 0]] - q.mean(0), np.cross(q[f[:, 1]] - q.mean(0), q[f[:, 2]] - q.mean(0))).sum()
    f = f if vol > 0 else f[:, ::-1]; F = (f[None] + np.arange(n)[:, None, None] * rings * m).reshape(-1, 3); return v, F, np.tile(np.repeat(t, m), n), np.repeat(own, rings * m)
def furred(field, lo, hi_, tag, sets, tris, density=1.0, extra=None, step=.0034, bare=None):
    """Skin and its locks as one piece. sets: (gap, long, wide, lift, droop). mask: along the lock, the lock's own number, bare, free."""
    v, f = sculpt(field, lo, hi_, .0045); parts, lv, lt, lo_ = [(v, f)], [], [], []
    for k, (gap, *rest) in enumerate(sets): a = scatter(v, f, gap, 11 + k); b = comb(field, a, tag, *rest, seed=17 * k); parts.append(b[:2]); lv.append(b[0]); lt.append(b[2]); lo_.append(b[3]); print(tag, len(a), 'locks')
    if extra is not None: parts.append(extra)
    V_, F_ = fuse(parts, step); V_, F_ = biggest(V_, F_, 1, 400); q = V_.astype(np.float32); d, i = cKDTree(np.concatenate(lv)).query(q); on = smooth(.010, .004, d); return Piece(V_, F_, tag, None, np.stack([np.concatenate(lt)[i] * on, np.concatenate(lo_)[i], np.zeros(len(q)) if bare is None else bare(q), 0 * d], 1), tris, density)
c_ = lambda x: (lambda p: np.full(len(p), x, np.float32))
def make_trunk():
    under = lambda p: np.maximum(smooth(.47, .40, p[:, 1]) * smooth(-.26, -.2, p[:, 2]), smooth(.22, .30, p[:, 2]) * smooth(.60, .52, p[:, 1])); rump = lambda p: smooth(-.27, -.35, p[:, 2]) * smooth(.52, .46, p[:, 1]); mane = lambda p: smooth(.10, .20, p[:, 2]) * smooth(.58, .62, p[:, 1])
    return furred(trunk, (-.17, .28, -.44), (.17, .80, .50), 'trunk', [(c_(.0165), lambda p: .082 + .030 * under(p) + .02 * rump(p) + .016 * mane(p), c_(.0135), .24, .25), (lambda p: np.where(under(p) + rump(p) + mane(p) > .4, .023, .044), lambda p: .080 + .050 * under(p) + .02 * rump(p), c_(.0215), 1.05, .95)], 3250, 1.0)
def make_head():
    top = lambda p: smooth(.70, .74, p[:, 1]) * smooth(.47, .43, p[:, 2]); face = lambda p: np.minimum(np.minimum(np.linalg.norm(p - H_(0, -.026, .200), axis=1) - .024, eye_(p) - .004), 1)
    mus = lambda p: smooth(.535, .555, p[:, 2]) * smooth(.688, .668, p[:, 1]); cheek = lambda p: smooth(.48, .44, p[:, 2]) * smooth(.71, .67, p[:, 1]); brow = lambda p: np.exp(-(np.linalg.norm(mirrored(p) - H_(.034, .036, .064), axis=1) / .018) ** 2)
    f_ = lambda p: smin(skull_(p), limb(p, *STUMP, .021, .011), .012); near = lambda p, g: np.where(face(p) < .003, 9, g)
    P = furred(f_, (-.13, .58, .29), (.13, .82, .64), 'head', [(lambda p: near(p, .0115 - .003 * smooth(.50, .56, p[:, 2])), lambda p: .026 + .022 * top(p) + .024 * mus(p) + .034 * cheek(p) + .010 * brow(p), lambda p: .0085 + .003 * cheek(p), .25, .30), (lambda p: near(p, np.where(brow(p) > .5, .010, np.where(mus(p) > .5, .013, 9))), lambda p: np.where(brow(p) > .5, .036, .050), c_(.0120), .95, .9)], 1750, 1.6, step=.0027)
    fuse_ = sculpt(lambda p: np.minimum(nose_(p), eye_(p)), (-.08, .62, .45), (.08, .74, .65), .0024); n = len(P.v); v = np.concatenate([P.v, fuse_[0]]); f = np.concatenate([P.f, fuse_[1] + n]); m = np.concatenate([P.mask, np.zeros((len(fuse_[0]), 4))]); q = v.astype(np.float32); m[:, 2] = smooth(.0022, .0004, nose_(q)); m[:, 3] = smooth(.0020, .0004, eye_(q)); return Piece(v, f, 'head', None, m, 1950, 1.6)
def make_jaw(): return furred(jaw_, (-.07, .50, .40), (.07, .67, .63), 'jaw', [(c_(.0105), lambda p: .026 + .042 * smooth(.47, .53, p[:, 2]), c_(.0115), .40, .8)], 420, 1.4, step=.0027)
def make_ear(): return furred(ear_, (.02, .55, .33), (.20, .79, .47), 'earL', [(c_(.0135), lambda p: .030 + .022 * smooth(.70, .63, p[:, 1]), c_(.0145), .30, .5)], 480, 1.3, step=.003)
def make_leg(which, s):
    A, B, C, F, d = leg_(which, s); lo, hi_ = np.minimum(np.minimum(A, B), np.minimum(C, F)) - .11, np.maximum(np.maximum(A, B), np.maximum(C, F)) + .11; lo[1] = -.012; back = lambda p: smooth(-.004, -.022, p[:, 2] - np.interp(p[:, 1], [C[1], B[1], A[1]], [C[2], B[2], A[2]])) * smooth(.10, .16, p[:, 1]); toes = lambda p: np.where(p[:, 1] < .016, 9, 1)
    return furred(d, lo, hi_, which + s, [(lambda p: np.maximum(.0165 - .003 * smooth(.2, .1, p[:, 1]), 0) * toes(p), lambda p: .022 + .018 * smooth(.05, .09, p[:, 1]) + .032 * smooth(.25, .40, p[:, 1]) + .022 * back(p), lambda p: .0105 + .003 * smooth(.25, .40, p[:, 1]), .22, .25), (lambda p: np.where((back(p) > .5) & (p[:, 1] > .12), .021, 9), lambda p: .062 + .034 * smooth(.2, .4, p[:, 1]), c_(.018), 1.0, .75)], 780 if which == 'arm' else 820, .95, extra=sculpt(lambda p: claws(p, F), F - .07, F + .09, .0028))
def claws(p, c):
    d = np.full(len(p), 9., np.float32)
    for i, x in enumerate((-.022, -.008, .008, .022)): b = c + V(x * 1.35, -.004, .052 - .009 * (i in (0, 3))); d = np.minimum(d, limb(p, b + V(0, .001, .006), b + V(x * .1, -.010, .024), .0052, .0022))
    return d
def make_tail(): return furred(tail_, (-.12, .24, -.96), (.12, .64, -.30), 'tail', [(c_(.0160), lambda p: .070 + .020 * smooth(-.4, -.6, p[:, 2]), c_(.0130), .25, .4), (lambda p: np.where((p[:, 1] < np.interp(p[:, 2], [-.79, -.68, -.53, -.37], [.435, .47, .505, .53])) & (p[:, 2] < -.42), .020, 9), lambda p: .120 - .04 * smooth(-.68, -.8, p[:, 2]), c_(.021), .7, 1.3)], 760, .9)

# ------------------------------------------------------------------------------------------------ what he may have on
TOP = V(0, .815, .362)
def make_waxH():
    base = lambda p: skull_(p) - .010; rs = np.random.default_rng(3); L = [[(x * .3, .800, .362 + z * .3, .013), (x * .75, .772, .372 + z * .7, .013), (x, .735 - .4 * l, .378 + z, .0115), (x * 1.04, .720 - l, .382 + z, .009), (x * 1.04, .712 - l, .382 + z, .0125)] for x, z, l in ((.062, .035, .030), (.074, -.012, .075), (.018, -.070, .035), (-.050, -.040, .02), (-.074, .012, .080), (-.045, .058, .035), (.018, .072, .020))]
    B = wax.Beads(*strands(L, .003), .006); pool = lambda p: smax(np.abs(base(p)) - .006 - .005 * noise(p, 26, 3), .742 - p[:, 1] + .02 * noise(p, 30, 2), .008)
    st = lambda p: smax(smax(limb(p + (noise(p, 40, 5)[:, None] - .5) * .006, (0, .750, .372), TOP, .037, .025), p[:, 1] - TOP[1] - .006 * np.sin(np.arctan2(p[:, 0], p[:, 2] - TOP[2])), .006), -ball(p, TOP + V(0, .004, 0), (.017, .012, .017)), .005); f_ = lambda p: smin(smin(pool(p), B(p), .010), st(p), .014)
    v, f = biggest(*sculpt(f_, (-.13, .58, .24), (.13, .86, .52), .0032)); w = sculpt(lambda p: path(p, [TOP - UP * .012, TOP + UP * .012, J['flame'] + V(.004, .002, 0)], [.005, .005, .004], .004), TOP - .03, TOP + .05, .0025); q = np.concatenate([v, w[0]]).astype(np.float32); m = np.zeros((len(q), 4), np.float32); m[:, 0] = smooth(.030, .010, np.linalg.norm(q - TOP, axis=1)); m[len(v):, 1] = smooth(TOP[1] + .004, TOP[1] + .018, q[len(v):, 1]); return Piece(q, np.concatenate([f, w[1] + len(v)]), 'waxH', ['waxH'], m, 620, 1.2)
def poured(tag, bone, starts, seed, tris):
    f0 = lambda p: trunk(p) - .012; st = np.array(starts, np.float32); st = st - wax.grad(f0, st) * f0(st)[:, None]; P, R, t = wax.run_down(f0, np.repeat(st, 3, 0) + np.random.default_rng(seed).uniform(-.02, .02, (len(st) * 3, 3)).astype(np.float32), length=.17, r0=.0150, r1=.0090, seed=seed, step=.004, hang=.07, lift=.25); B = wax.Beads(P, R * lerp(1.2, .8, sat(t / 1.6)), .008); lo, hi_ = P.min(0) - .05, P.max(0) + .05
    pool = lambda p: smax(np.abs(f0(p)) - .007, np.min([np.linalg.norm((p - s) / V(1, 1, 1.5), axis=1) for s in st], 0) - .034 - .014 * noise(p, 30, 2), .008); v, f = biggest(*sculpt(lambda p: smin(B(p), pool(p), .012), lo, hi_, .0038), 1, 500); return Piece(v, f, tag, [bone], None, tris, 1.0)
S0, S1 = V(0, .572, .246), norm(V(0, .60, .80)); SX = V(1, 0, 0); SY = np.cross(S1, SX)
def scarf_(p):
    q = p - S0; a = np.arctan2(q @ SX, q @ SY); r = np.hypot(q @ SX, q @ SY); h = q @ S1; ring = .099 + .010 * smooth(.03, -.05, h); d = np.full(len(p), 9., np.float32)
    for k, (h0, r0, w, ph) in enumerate(((.020, .000, .0235, .4), (-.024, .009, .0265, 2.2))): c = h0 + .010 * np.sin(a + ph) + .006 * np.sin(3 * a + ph); fold = .0045 * np.sin(5 * a + 60 * (h - c) + ph) + .003 * np.sin(11 * a + ph * 3); d = smin(d, np.hypot((r - ring - r0) * 1.15, h - c) - w - fold, .004)
    return d * .85
def scarf_t(a): return (a / (2 * np.pi)) % 1
END = [V(.048, .512, .330), V(.058, .470, .345), V(.060, .410, .346), V(.056, .350, .338)]
def end_(p):
    y = np.clip((p[:, 1] - .350) / .162, 0, 1); cx = np.interp(p[:, 1], [.350, .410, .470, .512], [.056, .060, .058, .048]); cz = np.interp(p[:, 1], [.350, .410, .470, .512], [.338, .346, .345, .330]); u = p[:, 0] - cx + .25 * (p[:, 2] - cz); n = p[:, 2] - cz - .25 * (p[:, 0] - cx); wide = .029 - .006 * y; th = .0075 + .0025 * np.cos(u / .011 * np.pi); slab = np.maximum(np.maximum(np.abs(u) - wide, np.abs(n - .004 * np.sin(u * 90)) - th), np.maximum(p[:, 1] - .515, .352 - p[:, 1])); d = slab
    for k in range(6): x = (k - 2.5) * .0100; d = smin(d, limb(np.stack([u, p[:, 1], n], 1), (x, .356, 0), (x + .003 * math.sin(k * 2.1), .318 - .006 * (k % 2), .003 * math.cos(k * 1.7)), .0062, .0040), .003)
    return d
def make_scarf(tag):
    def f(): v, f_ = biggest(*sculpt(lambda p: smin(scarf_(p), ball(p, V(.044, .516, .326), (.032, .026, .024)), .008), (-.17, .42, .12), (.17, .73, .42), .0034)); return Piece(v, f_, tag, ['scarf'], None, 440 - 16 * (tag[-1] == 'B'), 1.15 - .07 * (tag[-1] == 'B'))          # charts of one size would be laid over each other
    return f
def make_end(tag): return lambda: Piece(*sculpt(end_, (-.0, .29, .29), (.12, .53, .40), .0027), tag, ['scarfT'], None, 190 - 10 * (tag[-1] == 'B'), 1.15 - .07 * (tag[-1] == 'B'))
def make_collar(): n0, n1 = V(0, .580, .268), norm(V(0, .62, .78)); y = np.cross(n1, SX); pts = [n0 + (SX * math.cos(a) + y * math.sin(a)) * .092 for a in np.linspace(0, 2 * math.pi, 33)]; v, f = sculpt(lambda p: np.min([limb(p, a, b, .0085, .0085) for a, b in zip(pts[:-1], pts[1:])], 0), (-.12, .47, .14), (.12, .69, .38), .004); return Piece(v, f, 'collar', ['neck'], None, 190, .7)
def make_tag(): c = J['tag'] + V(0, -.030, .020); f_ = lambda p: np.maximum(np.linalg.norm((p - c)[:, :2], axis=1) - .027, np.abs((p - c) @ norm(V(0, .15, 1))) - .0035); v, f = sculpt(f_, c - .04, c + .04, .0022); return Piece(v, f, 'tag', ['tag'], np.stack([np.linalg.norm((v - c)[:, :2], axis=1) / .027, 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1), 70, 1.3)
def make_bowl():
    prof = np.array([(.118, 0), (.133, .012), (.141, .058), (.136, .070), (.121, .066), (.104, .022), (.0, .018)]); an = np.linspace(0, 2 * np.pi, 97)[:-1]; k = np.interp(np.linspace(0, len(prof) - 1, 60), np.arange(len(prof)), prof[:, 0]), np.interp(np.linspace(0, len(prof) - 1, 60), np.arange(len(prof)), prof[:, 1]); sh, f = body.tube_sheet([np.stack([np.sin(an) * r, 0 * an + y, np.cos(an) * r], 1) for r, y in zip(*k)]); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); w = np.array([[0, .046, 0]] + [[math.sin(a) * .116, .046, math.cos(a) * .116] for a in an]); wf = np.array([[0, 1 + i, 1 + (i + 1) % 96] for i in range(96)]); w, wf = finer(w, wf, 2) if False else (w, wf)
    if np.einsum('ij,ij->i', vnormals(sh, f)[:96 * 5], sh[:96 * 5]).mean() < 0: f = f[:, ::-1]
    v = np.concatenate([sh, w]) + BOWL; m = np.zeros((len(v), 4)); m[len(sh):, 0] = 1; m[:len(sh), 1] = np.repeat(np.linspace(0, 1, 60), 96); return Piece(v, np.concatenate([f, wf + len(sh)]), 'bowl', ['bowl'], m, 380, .8)

# ------------------------------------------------------------------------------------------------ bones
w_back = chain(OLD, ['hips', 'spine', 'chest', 'neck', 'head'], lambda v: v[:, 2] + .35 * np.maximum(v[:, 1] - .52, 0), [-.24, -.08, .12, .32, .44])
def w_leg(a, b, c, top):
    def w(v): d1, d2 = norm(J[b] - J[a]), norm(J[c] - J[b]); e = smooth(-.04, .04, (v - J[b]) @ norm(d1 + d2)); h = smooth(-.022, .022, (v - J[c]) @ norm(d2 - UP)); t = (1 - smooth(-.06, .05, (v - J[a]) @ d1)) * .7 * (1 - e); return two({top: t, a: (1 - e) * (1 - t), b: e * (1 - h), c: e * h})
    return w
def w_head(v): e = smooth(.35, .40, v[:, 2] + .3 * np.maximum(v[:, 1] - .68, 0)); r = smooth(-.050, -.066, v[:, 0]) * smooth(.73, .75, v[:, 1]); return two({'neck': 1 - e, 'head': e * (1 - r), 'earR': r * e})
def w_ear(v): e = smooth(.050, .085, v[:, 0]); return two({'earL': e, 'head': 1 - e})
W = dict(trunk=w_back, head=w_head, jaw=lambda v: two({'jaw': np.ones(len(v)), 'head': 0 * v[:, 0]}), earL=w_ear, tail=chain(OLD, ['hips', 'tail1', 'tail2', 'tail3'], lambda v: v[:, 2], [-.34, -.44, -.60, -.74]), **{f'arm{s}': w_leg('arm' + s, 'fore' + s, 'hand' + s, 'chest') for s in 'LR'}, **{f'leg{s}': w_leg('leg' + s, 'shin' + s, 'foot' + s, 'hips') for s in 'LR'})
MAKE = dict(trunk=make_trunk, head=make_head, jaw=make_jaw, earL=make_ear, armL=lambda: make_leg('arm', 'L'), armR=lambda: make_leg('arm', 'R'), legL=lambda: make_leg('leg', 'L'), legR=lambda: make_leg('leg', 'R'), tail=make_tail, collar=make_collar, tag=make_tag, scarfA=make_scarf('scarfA'), scarfB=make_scarf('scarfB'), endA=make_end('endA'), endB=make_end('endB'),
            waxH=make_waxH, waxC=lambda: poured('waxC', 'waxC', [(.01, .62, .16), (-.02, .61, .05)], 5, 560), waxP=lambda: poured('waxP', 'waxP', [(.03, .60, -.24)], 9, 300), bowl=make_bowl)
def put(p): w, p.weights = p.weights, None; pickle.dump(p, open(f'{T}/{p.tag}.pkl', 'wb')); p.weights = w
def get(k): p = pickle.load(open(f'{T}/{k}.pkl', 'rb')); p.weights = W.get(k); return p
def pieces(): return [get(k) for k in MAKE]
OFF = ('scarfA', 'scarfB', 'endA', 'endB', 'waxH', 'waxC', 'waxP', 'bowl', 'collar', 'tag')

# ------------------------------------------------------------------------------------------------ paint
COAT = tone(0, (.0080, .0044, .0026), .25, (.026, .0135, .0068), .5, (.068, .036, .0165), .75, (.150, .086, .042), 1, (.29, .19, .105)); GREY = tone(0, (.020, .017, .015), .3, (.085, .076, .068), .6, (.26, .24, .215), 1, (.56, .53, .48))
def strand_(P, D, f=300, k=12, gap=.0036, seed=0):
    """Noise drawn out along the hair: 0..1, one line of a lock."""
    s = sum(noise(P + D * (gap * j), f, seed) for j in range(-k, k + 1)) / (2 * k + 1); a, b = np.quantile(s, (.03, .97)); return sat((s - a) / (b - a))
def paint(M, tags):
    n = len(M.P); P, N, ao, m = M.P, M.N, M.ao, M.mask; is_ = lambda *t: np.isin(M.piece, [k for k, x in enumerate(tags) if x in t]); col = np.zeros((n, 3), np.float32); rough = np.full(n, .8, np.float32); metal, glow, thin, h = (np.zeros(n, np.float32) for _ in range(4)); cv, wide, broad = curve(M, 3), curve(M, 8), curve(M, 24)
    for t in ('trunk', 'head', 'jaw', 'earL', 'armL', 'armR', 'legL', 'legR', 'tail'):
        i = is_(t); p = P[i]; D = flow(p, 'trunk' if t == 'trunk' else t); D = norm(D - N[i] * (D * N[i]).sum(1, keepdims=True)); st = strand_(p, D); fine = strand_(p, D, 620, 6, .0025, 5); q, own = m[i, 0], m[i, 1]
        up = N[i, 1]; saddle = smooth(.50, .60, p[:, 1]) * smooth(.36, .22, p[:, 2]) if t in ('trunk', 'tail') else .8 * smooth(.02, .05, np.abs(p[:, 0])) * smooth(.735, .70, p[:, 1]) * 0 if t == 'head' else 0 * q
        x = .47 + (st - .5) * .46 + (fine - .5) * .20 + (own - .5) * .16 + .10 * smooth(.45, 1, q) + wide[i] * .10 + cv[i] * .06 - smooth(.6, .15, ao[i]) * .22 - .26 * saddle + (fbm(p, 5, 61, 2) - .5) * .45 + .16 * smooth(.46, .34, p[:, 1]); c = COAT(x)
        # What has gone grey: muzzle, brows, chin, some of his chest, and his paws.
        if t in ('head', 'jaw'): mz = smooth(.485, .555, p[:, 2] + .02 * (own - .5)) if t == 'head' else smooth(.44, .52, p[:, 2]); br = np.exp(-(np.linalg.norm(mirrored(p) - H_(.036, .036, .068), axis=1) / .022) ** 2) if t == 'head' else 0; g = sat(np.maximum(mz * (.92 if t == 'jaw' else .55 + .45 * smooth(.012, .026, np.abs(p[:, 0]) + .8 * np.maximum(.69 - p[:, 1], 0))), br * 1.1) + (own - .5) * .25 * mz)
        elif t == 'trunk': g = smooth(.24, .30, p[:, 2]) * smooth(.52, .46, p[:, 1]) * smooth(.075, .035, np.abs(p[:, 0]) + .02 * own) * .85
        elif t[:3] in ('arm', 'leg'): g = smooth(.10, .045, p[:, 1] + .04 * own) * .55
        else: g = 0 * q
        c = lerp(c, GREY(x + .12), g[:, None]); c = lerp(c, c * V(1.15, .92, .72), (smooth(.55, .8, fbm(p, 9, 81, 2)) * .5 * (1 - g))[:, None])
        col[i] = c; rough[i] = lerp(.78, .52, smooth(.5, .95, st)) + .1 * g; h[i] = (st - .5) * .0030 + (fine - .5) * .0010; thin[i] = 0
        if t in ('armL', 'armR', 'legL', 'legR'): cl = smooth(.022, .010, p[:, 1]) * (q < .05); mud = smooth(.055, .0, p[:, 1]); col[i] = lerp(col[i], V(.030, .021, .014), (mud * .45)[:, None])
        if t == 'head':
            nz, ey = m[i, 2], m[i, 3]; e = p.copy(); s = mirrored(p); look = np.linalg.norm(s - H_(.0385, .0160, .0865), axis=1); iris = tone(0, (.004, .003, .003), .0042, (.004, .003, .003), .0050, (.16, .070, .016), .0085, (.085, .034, .009), .0100, (.006, .004, .004), .02, (.010, .007, .006))(look); col[i] = lerp(col[i], iris, ey[:, None]); col[i] = lerp(col[i], V(.0055, .0050, .0055) * (1 + sat(cv[i]))[:, None], nz[:, None]); rough[i] = lerp(lerp(rough[i], .10, ey), .24, nz); h[i] = h[i] * (1 - ey) * (1 - nz) + nz * (noise(p, 420, 3) - .5) * .0009; lids = smooth(.0075, .001, eye_(p)) * (1 - ey); col[i] = lerp(col[i], V(.007, .005, .004), (lids * .85)[:, None]); lip = np.exp(-((p[:, 1] - np.interp(p[:, 2], [.45, .58], [.632, .628])) / .006) ** 2) * smooth(.47, .5, p[:, 2]); col[i] = lerp(col[i], V(.010, .007, .007), (lip * .5 * (1 - nz))[:, None])
        if t == 'earL': inn = smooth(.1, -.5, N[i] @ norm(V(.62, .5, .3))); col[i] = lerp(col[i] * .82, V(.075, .036, .028), (inn * .5)[:, None])
    for t in ('scarfA', 'scarfB', 'endA', 'endB'):
        i = is_(t); p = P[i]
        if t[:5] == 'scarf': q = p - S0; a = np.arctan2(q @ SX, q @ SY); hh = q @ S1; u = a * .10; band = (a / (2 * np.pi) * 7 + .25 + .02 * np.sin(hh * 90)) % 1; v_ = hh; stripe = smooth(.30, .27, np.abs(band - .5) * 2 + .06 * (noise(p, 160, 4) - .5))
        else: u = p[:, 1]; v_ = p[:, 0]; band = ((p[:, 1] - .350) / .050 + .1) % 1; stripe = smooth(.36, .32, np.abs(band - .5) * 2 + .06 * (noise(p, 160, 4) - .5)) * (p[:, 1] > .352)
        rib = .5 + .5 * np.cos(v_ / .0088 * 2 * np.pi + .5 * np.sin(u * 40)); knit = np.abs(np.sin(u / .0062 * np.pi + np.abs(((v_ / .0088) % 1) - .5) * 5)); x = .62 + .30 * rib + .22 * (knit - .5) + .22 * wide[i] + .12 * broad[i] - .30 * smooth(.7, .25, ao[i]) + (fbm(p, 30, 7, 2) - .5) * .25; base = np.clip(x, .12, 1.1)[:, None]
        wool = base * V(.62, .62, .62); st = base * (V(.80, .74, .60) if t[-1] == 'A' else V(.120, .052, .018)); col[i] = lerp(wool, st, stripe[:, None]); thin[i] = .36 * (1 - stripe); rough[i] = .90; h[i] = rib * .0014 + knit * .0007
    for t in ('waxH', 'waxC', 'waxP'): i = is_(t); p = P[i]; run = fbm(p, (60, 9, 60), 12, 3); x = .62 + (run - .5) * .34 + (fbm(p, 9, 30, 3) - .5) * .4 + wide[i] * .3 + cv[i] * .15 - smooth(.8, .25, ao[i]) * .35; c = WAX(x); mm = m[i] if t == 'waxH' else 0 * m[i]; c = lerp(c, V(.016, .011, .009), (mm[:, 0] * .75)[:, None]); c = lerp(c, V(.4, .1, .03), mm[:, 1:2]); col[i] = c; glow[i] = np.maximum(mm[:, 1], .14 * mm[:, 0]); thin[i] = .5; rough[i] = lerp(.2, .4, run); h[i] = (run - .5) * .002
    i = is_('collar'); p = P[i]; tw = .5 + .5 * np.sin(np.arctan2(p[:, 0], p[:, 1] - .58) * 60 + p[:, 2] * 300); col[i] = lerp(V(.060, .040, .022), V(.20, .145, .080), tw[:, None]); h[i] = tw * .002
    i = is_('tag'); r = m[i, 0]; col[i] = lerp(V(.26, .095, .040), V(.09, .030, .016), (smooth(.70, .78, r) * smooth(.92, .84, r) + .5 * smooth(.45, .6, fbm(P[i], 90, 3)))[:, None].clip(0, 1)); metal[i] = .85; rough[i] = .30
    i = is_('bowl'); p = P[i] - BOWL; w_ = m[i, 0]; g = m[i, 1]; glaze = tone(0, (.050, .034, .022), .5, (.115, .080, .050), 1, (.21, .160, .105))(.55 + (fbm(p, 24, 4, 3) - .5) * .8 + .3 * cv[i] + .012 * np.sin(p[:, 1] * 900) * 8); band = smooth(.006, .003, np.abs(p[:, 1] - .046)) * smooth(.10, .13, np.hypot(p[:, 0], p[:, 2])) * (g < .5); glaze = lerp(glaze, V(.012, .030, .075), (band * .85)[:, None]); col[i] = lerp(glaze, V(.020, .024, .024), w_[:, None]); rough[i] = lerp(.32, .04, w_)
    fur = is_('trunk', 'head', 'jaw', 'earL', 'armL', 'armR', 'legL', 'legR', 'tail') & (m[:, 2] < .3); calm = norm(blur(M, M.N, 5)); M.N = np.where(fur[:, None], norm(lerp(calm, M.N, .5)), M.N)          # a coat is soft: its locks lie in colour more than in relief, or every one of them gets an edge of moonlight
    crease = smooth(-.6, .0, wide) * smooth(-.85, -.1, cv); col *= lerp(np.where(fur, .82, .62), 1, np.maximum(crease, glow))[:, None]; return dict(colour=col, rough=np.clip(rough, .04, 1), metal=metal, glow=np.clip(glow, 0, 1), thin=thin, normal=bump(M, h), ao=np.clip(ao * lerp(.8, 1, smooth(-.6, .1, broad)), 0, 1))
CLIPS = [('idle', 0, 40), ('idle', .9, 130), ('idle', .5, -50), ('walk', .2, 90), ('run', .1, 90), ('run', .25, 90), ('sit', .9, 40), ('sit', .9, 130), ('kneel', .5, 40), ('snuffout', 1, 40), ('frenzy', .3, 60), ('circle', .6, 60), ('attack', .3, 60), ('speak', .2, 40), ('summon', .5, 60), ('death', 1.4, 60)]
PART = dict(scarfA=1, endA=1, scarfB=2, endB=2)
def loose(tag, v): return dict(tail=.8 * smooth(-.5, -.75, v[:, 2]), earL=.5 * smooth(.70, .60, v[:, 1]), endA=.6 * smooth(.45, .33, v[:, 1]), endB=.6 * smooth(.45, .33, v[:, 1])).get(tag, .55 * smooth(.42, .36, v[:, 1]) if tag == 'trunk' else .5 * smooth(.57, .53, v[:, 1]) if tag == 'jaw' else 0 * v[:, 0])
if __name__ == '__main__':
    F_ = (.10, .065, .04); fitted(NAME, T, OLD, MAKE, put, get, pieces, paint, CLIPS, tall=.95, size=int(os.environ.get('SIZE', 1024)), part=PART, loose=loose, some=OFF, grey=dict(trunk=F_, tail=F_, armL=F_, armR=F_, legL=F_, legR=F_, head=(.14, .1, .07), jaw=(.3, .27, .23), earL=(.05, .03, .02), scarfA=(.05, .1, .3), endA=(.05, .1, .3), waxH=(.6, .5, .35), waxC=(.6, .5, .35), waxP=(.6, .5, .35), bowl=(.2, .15, .1)))
