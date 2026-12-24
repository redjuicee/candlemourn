"""The thin one of the Tallowed: somebody who starved, was dipped, and got up. python3 tools/art/hi/tallowed_a.py [sculpt|paint|all]"""
import os, pickle, sys, time
import numpy as np
from hi import *
import glb, wax
NAME = 'tallowed_a'; OLD = glb.load(os.path.join(HERE, 'rigs', NAME + '.glb')); T = f'/tmp/hi_{NAME}'; os.makedirs(T, exist_ok=True)
J = {k: V(*OLD.rest[i]) for i, k in enumerate(OLD.names)}
HEAD = (0, 1.500, .165); PITCH = 24

def head(p): return wax.skull(wax.turn(p, HEAD, pitch=PITCH, roll=6) / 1.16, mouth=.034)
def body(p):
    """Skin and bone."""
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = ball(p, (0, 1.155, -.075), (.150, .205, .115)); d = smin(d, ball(p, (0, .955, -.045), (.105, .12, .078)), .07); d = smin(d, ball(p, (0, .875, -.03), (.135, .085, .098)), .05)
    d = smin(d, limb(s, (.02, 1.305, .035), (.165, 1.300, .005), .016, .021), .022)                                           # collarbones
    d = smin(d, limb(s, (.055, 1.27, -.165), (.120, 1.13, -.150), .022, .014), .03)                                             # shoulder blades
    rib = np.sin((p[:, 1] - np.abs(p[:, 0]) * .55 + (p[:, 2] + .07) * .35) * 2 * np.pi / .046); d = d - .0085 * smooth(-.5, 1, rib) * smooth(1.00, 1.05, p[:, 1]) * smooth(1.30, 1.24, p[:, 1]) * smooth(.02, .05, np.abs(p[:, 0]))
    for k in range(11): t = k / 10; d = smin(d, ball(p, (0, lerp(.93, 1.36, t), lerp(-.135, -.075, t) - .062 * np.sin(np.pi * (.12 + t * .74))), (.013, .012, .016)), .012)
    neck = limb(p, (0, 1.30, -.035), (0, 1.445, .110), .043, .040); neck = smin(neck, limb(s, (.022, 1.31, .035), (.045, 1.455, .100), .010, .010), .014); d = smin(d, neck, .035)
    d = smin(d, head(p)[0] * 1.16, .012)
    for a, k in ((1, 'L'), (-1, 'R')):
        A, B, C = J['arm' + k], J['fore' + k], J['hand' + k]; arm = smin(ball(p, A + V(a * .004, .004, 0), (.047, .044, .043)), limb(p, A, B, .031, .024), .02); arm = smin(arm, ball(p, lerp(A, B, .42) + V(0, 0, .012), (.028, .062, .029)), .02); arm = smin(arm, ball(p, B, .031), .012); arm = smin(arm, limb(p, B, lerp(B, C, .45), .027, .026), .012); arm = smin(arm, limb(p, lerp(B, C, .45), C, .026, .017), .02); d = smin(d, arm, .025)
    return d
def handR(p): return wax.fingers(wax.turn(p, J['handR'] + V(0, .01, 0), pitch=-8, yaw=-70), long=1.75, spread=1.5, curl=(10, 22, 26))
def handL(p): return wax.fingers(wax.turn(p, J['handL'] + V(.02, 0, -.005), pitch=-70, yaw=35, roll=40), long=1.15, curl=(40, 55, 40))
def legs(p):
    d = 9.
    for k in 'LR':
        A, B, C = J['leg' + k], J['shin' + k], J['foot' + k]; l = smin(limb(p, A, B, .060, .036), ball(p, B + V(0, 0, .012), (.038, .042, .038)), .02); l = smin(l, limb(p, B, lerp(B, C, .35) + V(0, 0, -.018), .034, .036), .015); l = smin(l, limb(p, lerp(B, C, .35) + V(0, 0, -.014), C, .035, .023), .02); l = smin(l, limb(p, lerp(B, C, .08) + V(0, 0, .02), C + V(0, 0, .015), .014, .012), .01)
        f = smin(ball(p, C + V(0, -.045, -.02), (.028, .036, .036)), limb(p, C + V(0, -.02, .01), C + V(.004, -.066, .115), .028, .019), .02)
        for i in range(5): x = (i - 2) * .0135 * (1 if k == 'L' else -1); f = smin(f, limb(p, C + V(x * .8, -.066, .11), C + V(x * 1.25, -.076, .162 - abs(i - 1) * .008), .0095, .0085), .005)
        d = np.minimum(d, smin(l, f, .015))
    return smax(d, .002 - p[:, 1], .004)

def pour():
    """Where the wax went: over the crown, the shoulders, down the arms."""
    rs = np.random.default_rng(5); c = V(0, 1.60, .150); a = rs.uniform(0, 2 * np.pi, 46); r = np.sqrt(rs.uniform(0, 1, 46)) * .085; top = np.stack([c[0] + np.cos(a) * r, np.full(46, 1.70), c[2] + np.sin(a) * r * 1.1], 1)
    s = rs.uniform(0, 1, (54, 2)); side = np.where(np.arange(54) % 2, 1, -1); sh = np.stack([side * lerp(.03, .19, s[:, 0]), np.full(54, 1.44), lerp(-.17, .07, s[:, 1])], 1); far = np.stack([side[:18] * .20, np.full(18, 1.36), rs.uniform(-.03, .05, 18)], 1); P = np.concatenate([top, sh, far]).astype(np.float32)
    for _ in range(80): P[:, 1] -= np.clip(body(P), -.02, .02) * .8          # let them fall on the skin
    keep = np.abs(body(P)) < .01; P = P[keep]; h = P[:, 1] > 1.52
    A = wax.run_down(body, P[h], length=.24, r0=.0135, r1=.0065, seed=3, hang=.17); B = wax.run_down(body, P[~h], length=.36, r0=.0150, r1=.0070, seed=8, hang=.13)
    f = np.concatenate([grad_pts(handR, J['handR'] + V(0, -.16, 0), .07, 9), grad_pts(body, J['foreR'], .06, 7), grad_pts(body, J['foreL'], .06, 7)]); C = wax.run_down(lambda q: np.minimum(body(q), handR(q)), f, length=.07, r0=.009, r1=.005, seed=12, hang=.16)
    return [np.concatenate(x) for x in zip(A, B, C)]
def grad_pts(field, c, r, n):
    a = np.arange(n) * 2.4; P = (np.asarray(c) + np.stack([np.cos(a) * r, np.linspace(-r, r, n) * .6, np.sin(a) * r], 1)).astype(np.float32)
    for _ in range(30): P -= wax.grad(field, P) * field(P)[:, None] * .7
    return P

def make():
    t0 = time.time(); bp, br, bt = pour(); beads = wax.Beads(bp, br, .005); print(len(bp), 'beads', round(time.time() - t0))
    coat = lambda p: body(p) - .012 * smooth(-.25, .35, (p[:, 1] - 1.47 + .10 * smooth(.02, .16, np.abs(p[:, 0])) + (noise(p, 14, 3) - .5) * .16 + smooth(0, .12, p[:, 2] - .16) * -.30) / .2)      # a thick skin over crown and shoulders, thin over the face
    def flesh(p): d = np.minimum(body(p), 9); return smin(smin(coat(p), handR(p), .010), handL(p), .010)
    def all_(p): return smin(flesh(p), beads(p), .009)
    v, f = biggest(*sculpt(all_, (-.36, .80, -.32), (.36, 1.74, .40), .0036)); print('body', len(f), round(time.time() - t0))
    q = v.astype(np.float32); thickness = body(q); w = smooth(.0015, .007, np.minimum(thickness, np.minimum(handR(q), handL(q)))); mask = np.stack([w, head(q)[1], smooth(.02, .0, np.abs(beads(q))), np.zeros(len(q))], 1)
    P = [Piece(v, f, 'body', None, mask, tris=6200, density=1.0)]
    v, f = sculpt(legs, (-.2, -.01, -.14), (.2, .90, .2), .0045); P.append(Piece(v, f, 'legs', ['legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'], None, 1100, .7)); print('legs', round(time.time() - t0))
    # the wick
    wick = lambda p: limb(p, (0, 1.60, .155), (.008, 1.655, .178), .006, .004); v, f = sculpt(wick, (-.03, 1.58, .13), (.04, 1.68, .2), .003); P.append(Piece(v, f, 'wick', ['flame'] if 'flame' in OLD.index else None, None, 40, 1.0))
    # his shirt, long since a skirt: a sheet round the waist that is let go
    n, m = 110, 54; th = np.arange(n) / n * 2 * np.pi; rows = []
    for i in range(m):
        t = i / (m - 1); r = lerp(.142, .40, t ** .9) * (1 + .12 * np.sin(th * 8 + 1) * t); rows.append(np.stack([np.sin(th) * r, np.full(n, lerp(.965, .16, t)), np.cos(th) * r * .86 - .035], 1))
    sv = np.concatenate(rows); quads = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]; pin = np.where(np.repeat(np.arange(m), n) < 2, 1.0, 0.0)
    cb, cf = sculpt(lambda p: np.minimum(body(p), legs(p)), (-.24, .02, -.24), (.24, 1.12, .24), .014); sv = drape(sv, quads, pin, [(cb, cf)], frames=26, bend=.25, stiffness=4); print('cloth', round(time.time() - t0))
    sv, sf = finer(sv, quads, 1)
    # torn: whole threads are gone from the hem upwards, and holes
    ang = np.arctan2(sv[:, 0], sv[:, 2] + .035); hem = .24 + .24 * fbm(np.stack([np.sin(ang) * 3, np.cos(ang) * 3, 0 * ang], 1), 2.4, 4, 3) - .06 + .07 * ridge(np.stack([np.sin(ang) * 6, np.cos(ang) * 6, 0 * ang], 1), 2.0, 6, 2); hole = fbm(sv, 9, 21, 3); gone = (sv[:, 1] < hem) | ((hole > .70) & (sv[:, 1] < .82)); sf = sf[~gone[sf].any(1)]
    v, f = thick(sv, sf, .010, .0045); v, f = biggest(v, f, 1, 2000); P.append(Piece(v, f, 'skirt', ['hips', 'skirtF', 'skirtB', 'legL', 'legR', 'shinL', 'shinR'], None, 2100, .85)); print('skirt', len(f), round(time.time() - t0))
    belt = lambda p: np.minimum(torus_rope(p, .945, .148, .125, -.038), wax.rope(p, (.05, .94, .085), (.075, .72, .150), .011, 90)); v, f = sculpt(belt, (-.2, .70, -.2), (.2, 1.0, .2), .0036); P.append(Piece(v, f, 'rope', ['hips'], None, 420, .9))
    pickle.dump(P, open(f'{T}/pieces.pkl', 'wb')); print('sculpted in', round(time.time() - t0), 's'); return P
def torus_rope(p, y, rx, rz, z0, r=.012, turns=46):
    a = np.arctan2(p[:, 0] / rx, (p[:, 2] - z0) / rz); c = np.stack([np.sin(a) * rx, y + .012 * np.sin(a * 2 + 1), np.cos(a) * rz + z0], 1); o = norm(np.stack([np.sin(a), 0 * a, np.cos(a)], 1)); d = 9.
    for k in range(3): g = a * turns / 2 + k * 2.0944; d = np.minimum(d, np.linalg.norm(p - c - (o * np.cos(g)[:, None] + V(0, 1, 0) * np.sin(g)[:, None]) * r * .5, axis=1) - r * .58)
    return d * .8

def paint(M, tags):
    n = len(M.P); P, N, ao = M.P, M.N, M.ao; is_ = lambda t: M.piece == tags.index(t); col = np.zeros((n, 3), np.float32); rough = np.full(n, .8, np.float32); metal = np.zeros(n, np.float32); glow = np.zeros(n, np.float32); thin = np.zeros(n, np.float32); h = np.zeros(n, np.float32); cv = curve(M, 3); wide = curve(M, 9)
    up = N[:, 1]
    # --- body: dead skin where the wax is thin, wax where it ran
    b = is_('body'); p = P[b]; w, dark = M.mask[b, 0], M.mask[b, 1]; g = fbm(p, 9, 1); fine = fbm(p, 70, 2, 3); vein = ridge(p, (16, 9, 16), 5, 3)
    skin = lerp(V(.115, .092, .080), V(.20, .185, .150), g[:, None]); skin = lerp(skin, V(.075, .038, .042), (smooth(.80, .93, vein) * .55)[:, None]); skin = lerp(skin, V(.05, .045, .04), smooth(.55, .8, fbm(p, 26, 8))[:, None] * .5)
    run = fbm(p, (60, 7, 60), 12, 3); wx = lerp(V(.56, .46, .31), V(.78, .71, .57), smooth(.3, .7, run)[:, None]); wx = lerp(wx, V(.30, .185, .085), (smooth(.62, .85, fbm(p, 7, 30)) * .6)[:, None]); soot = smooth(1.56, 1.66, p[:, 1]) * smooth(.3, .7, fbm(p, 30, 14)); wx = lerp(wx, V(.03, .024, .02), (soot * .8)[:, None])
    grime = smooth(.15, -.6, cv[b]) * .75 + smooth(.75, .35, ao[b]) * .35; c = lerp(skin, wx, w[:, None]); c = lerp(c, V(.045, .028, .018), sat(grime)[:, None] * .85); c = lerp(c, c * 1.35 + .02, (smooth(.15, .7, cv[b]) * .5)[:, None]); c = lerp(c, V(.012, .008, .007), dark[:, None] * .95)
    dust = smooth(.35, .9, up[b]) * smooth(.4, .75, fbm(p, 40, 44)) * .4; c = lerp(c, V(.10, .088, .075), dust[:, None]); col[b] = c; rough[b] = lerp(lerp(.72, .55, fine), lerp(.24, .46, run) + dust * .5, w) + soot * .3; thin[b] = w * lerp(.45, .85, smooth(.02, .0, 0 * w)) * (1 - soot); h[b] = lerp((fine - .5) * .0032 + smooth(.8, .95, vein) * .0012, (run - .5) * .0014 + (fbm(p, 150, 3, 2) - .5) * .0004, w)
    # --- legs
    b = is_('legs'); p = P[b]; g = fbm(p, 11, 3); vein = ridge(p, (18, 8, 18), 15, 3); c = lerp(V(.10, .078, .066), V(.19, .165, .13), g[:, None]); c = lerp(c, V(.06, .03, .035), (smooth(.8, .92, vein) * .6)[:, None]); mud = smooth(.30, .02, p[:, 1] + (fbm(p, 14, 6) - .5) * .25); c = lerp(c, V(.040, .029, .021), mud[:, None] * .9); c *= lerp(.45, 1.15, smooth(-.5, .5, cv[b]))[:, None]; col[b] = c; rough[b] = lerp(.6, .92, mud); h[b] = (fbm(p, 60, 2, 3) - .5) * .003 + mud * (fbm(p, 45, 9) - .5) * .006
    # --- skirt: coarse blue-grey wool, the hem stiff with wax and dirt
    b = is_('skirt'); p = P[b]; a = np.arctan2(p[:, 0], p[:, 2] + .035); weave = np.sin(a * 900 / 2 / np.pi * 1.0) * np.sin(p[:, 1] * 1500); slub = fbm(np.stack([a * 1.3, p[:, 1] * 9, p[:, 2]], 1), (9, 60, 9), 4, 3); wear = smooth(.1, .6, wide[b]); c = lerp(V(.018, .026, .046), V(.050, .062, .088), smooth(.25, .75, fbm(p, 6, 60))[:, None]); c = c * lerp(.75, 1.3, slub)[:, None]; c = lerp(c, V(.12, .125, .135), (wear * .55)[:, None]); low = smooth(.72, .40, p[:, 1] + (fbm(p, 9, 7) - .5) * .34); c = lerp(c, V(.050, .036, .025), low[:, None] * .75)
    drop = smooth(.60, .68, fbm(p, (30, 7, 30), 71, 3)) * smooth(.5, .95, p[:, 1]); c = lerp(c, V(.42, .345, .235), drop[:, None]); inner = (N[b] * np.stack([p[:, 0], 0 * a, p[:, 2] + .035], 1)).sum(1) < 0; c *= np.where(inner, .4, 1)[:, None]; c *= lerp(.4, 1.1, smooth(-.6, .3, cv[b]))[:, None]; col[b] = c; rough[b] = lerp(.93, .35, drop); thin[b] = drop * .5; h[b] = weave * .0004 + (slub - .5) * .0014 + drop * .0022 + low * (fbm(p, 50, 5) - .5) * .003
    b = is_('rope'); p = P[b]; c = lerp(V(.13, .092, .052), V(.25, .19, .115), fbm(p, 40, 2)[:, None]); c *= lerp(.35, 1.2, smooth(-.5, .5, cv[b]))[:, None]; col[b] = c; rough[b] = .9; h[b] = (fbm(p, 160, 5, 2) - .5) * .0016
    b = is_('wick'); col[b] = V(.012, .010, .009); rough[b] = .95; glow[b] = smooth(1.635, 1.655, P[b][:, 1])
    return dict(colour=col, rough=np.clip(rough, .08, 1), metal=metal, glow=glow, thin=thin, normal=bump(M, h), ao=np.clip(ao * lerp(.8, 1, smooth(-.7, .1, wide)), 0, 1))

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'; S = int(os.environ.get('SIZE', 1024))
    if what in ('all', 'sculpt'): P = make()
    if what in ('all', 'bake'): P = pickle.load(open(f'{T}/pieces.pkl', 'rb')); L = low(P, S); M = bake(L, P, S); pickle.dump((L, M, [(p.tag, p.bones) for p in P]), open(f'{T}/bake.pkl', 'wb'))
    L, M, meta = pickle.load(open(f'{T}/bake.pkl', 'rb')); C = paint(M, [m[0] for m in meta]); P = [Piece(np.zeros((0, 3)), np.zeros((0, 3)), t, b) for t, b in meta]; jj, ww = weights(L, P, OLD); ship(NAME, L, jj, ww, M, C, OLD); look(NAME, L, f'{T}/look.png', tall=1.7)
