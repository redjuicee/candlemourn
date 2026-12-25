"""Tobit Fenn, pawnbroker: a barrel on short legs, bottle green waistcoat, shirt sleeves in garters, a madder neckerchief, bald with a wing of grey over each ear and
whiskers to the chin, an eyeglass pushed up on his brow, and every key that was ever left with him.

    python3 tools/art/hi/tobit.py sculpt [piece,...] | grey | bake | paint | film | file | all        (homefolk.py)"""
from homefolk import *
from faces import alive
B = Kin('tobit'); J = B.J; C = V(0, 1.362, .052); R = rx(12); r = .130
at, F, own = face(C, R, r, nose=1.38, wide=1.10, jaw=1.10, smile=.8, old=.75, lids=.16, cheeks=1.22, look=(-.10, -.25))
def body_w(v): y = v[:, 1]; c = smooth(.92, 1.10, y); s = smooth(.76, .90, y) * (1 - c); return B.two({'chest': c, 'spine': s, 'hips': 1 - c - s})
def belly(p):
    d = ball(p, (0, .930, .035), (.232, .212, .208)); d = smin(d, ball(p, (0, 1.085, -.035), (.222, .150, .150)), .07); return smin(d, ball(p, (0, .775, -.012), (.212, .120, .180)), .05)
def z_at(x, y, out=0.0):
    z = np.full(np.broadcast(x, y).shape, .32, np.float32); x, y = np.broadcast_to(x, z.shape), np.broadcast_to(y, z.shape)
    for _ in range(26): z = z - np.maximum(belly(np.stack([x.ravel(), y.ravel(), z.ravel()], 1).astype(np.float32)).reshape(z.shape) - out, -.01) * .8
    return z
@B.piece
def waistcoat():
    def f(p):
        s = mirrored(p); d = belly(p) - .010; d = d - .0035 * crest(p[:, 1] * 30 + 2.5 * noise(p, 8, 3) + 5 * np.abs(p[:, 0])) * smooth(.24, .10, np.abs(p[:, 1] - .93)) * smooth(-.02, .06, p[:, 2]) - .004 * (fbm(p, 13, 4, 3) - .5); hem = .735 + .060 * smooth(.0, .16, s[:, 0]) * smooth(-.05, .10, p[:, 2]) - .030 * smooth(.05, .08, s[:, 0]) * smooth(.13, .09, s[:, 0]) * smooth(0, .1, p[:, 2]); d = smax(d, hem - p[:, 1], .006)
        vee = s[:, 0] - .100 * smooth(1.02, 1.20, p[:, 1]) + .0; d = smax(d, -np.maximum(vee, .05 - p[:, 2]) if False else np.where(p[:, 2] > .03, (.004 + .52 * np.maximum(p[:, 1] - 1.03, 0) - s[:, 0]), -9.).astype(np.float32), .006); arm = np.hypot((p[:, 1] - 1.135) / 1.15, p[:, 2] + .020) - .088; d = smax(d, -np.where(s[:, 0] > .13, arm, 9.).astype(np.float32), .008); d = smax(d, p[:, 1] - 1.195, .008)
        lap = limb(s, (.105, 1.180, .085), (.055, 1.105, .152), .020, .024); lap = smin(lap, limb(s, (.055, 1.105, .152), (.016, 1.030, .212), .024, .012), .02); lap = smax(lap, np.abs(belly(p) - .018) - .010, .004); return np.minimum(d, lap) * .85
    v, m = biggest(*sculpt(f, (-.28, .68, -.25), (.28, 1.24, .29), .0050)); q = v.astype(np.float32); lap = smooth(.022, .026, belly(q)); return Piece(v, m, 'waistcoat', None, np.stack([lap * (q[:, 1] > 1.02), 0 * lap, 0 * lap, 0 * lap], 1), 860, 1.05)
@B.piece
def shirt():
    def f(p):
        s = mirrored(p); d = belly(p) + .002; d = smin(d, limb(s, (.02, 1.165, -.022), (.205, 1.145, -.018), .076, .080), .05); d = smax(d, 1.00 - p[:, 1], .01); col = np.hypot(np.hypot(p[:, 0], (p[:, 2] - .002) * .96) - .096, (p[:, 1] - 1.222 + .25 * np.maximum(p[:, 2], 0)) * .7) - .015; d = smin(d, col, .010); return (d - .004 * crest(p[:, 0] * 90) * smooth(.06, .03, np.abs(p[:, 0])) * smooth(.02, .06, p[:, 2])) * .85
    v, m = biggest(*sculpt(f, (-.31, .98, -.22), (.31, 1.28, .27), .0055)); return Piece(v, m, 'shirt', None, None, 480, .8)
@B.piece
def neckerchief():
    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2] - .006); w = np.hypot(p[:, 0], (p[:, 2] - .006) * .95); y = 1.205 - .045 * np.maximum(np.cos(a), 0) ** 2; d = np.hypot(w - .100 - .012 * np.maximum(np.cos(a), 0), (p[:, 1] - y) * .8) - .019 - .004 * crest(a * 3 + p[:, 1] * 70); k = ball(p, (0, 1.150, .138), (.028, .024, .022)); t = smin(limb(p, (0, 1.150, .138), (-.052, 1.085, .172), .012, .026), limb(p, (0, 1.150, .138), (.044, 1.070, .180), .012, .024), .004); t = smax(t, np.abs(p[:, 2] - .150 - (1.150 - p[:, 1]) * .45) - .012, .006); return smin(smin(d, k, .010), t, .006) * .8
    v, m = biggest(*sculpt(f, (-.15, 1.02, -.13), (.15, 1.25, .22), .0040)); return Piece(v, m, 'kerchief', ['chest'], None, 330, 1.0)
@B.piece
def sleeves(): return [arm_sleeve('sleeve' + n, J['arm' + n] - V(s * .02, -.004, 0), J['fore' + n], .090, .080, 340, folds=.008, to=1.0, H=lerp(J['fore' + n], J['hand' + n], .86), rh=.052, seed=6 + s) for n, s in (('L', 1), ('R', -1))]
@B.piece
def garters():
    out = []
    for n in 'LR':
        S, E = J['arm' + n], J['fore' + n]; d = norm(E - S); c = lerp(S, E, .62); H = J['hand' + n]; h = norm(H - E); w_ = lerp(E, H, .87); f = lambda p, d=d, c=c, h=h, w_=w_: np.minimum(np.hypot((np.linalg.norm((p - c) - ((p - c) @ d)[:, None] * d, axis=1) - .0885), ((p - c) @ d) * .55) - .0085, smax(np.abs(np.linalg.norm((p - w_) - ((p - w_) @ h)[:, None] * h, axis=1) - .050) - .006, np.abs((p - w_) @ h) - .021, .004)); v, m = biggest(*sculpt(f, np.minimum(c, w_) - .13, np.maximum(c, w_) + .13, .0042), 2, 300); q = v.astype(np.float32); g = (np.linalg.norm(q - c, axis=1) < .11).astype(float); out.append(Piece(v, m, 'garter' + n, None, np.stack([g, 0 * g, 0 * g, 0 * g], 1), 150, .8))
    return out
@B.piece
def hands():
    out = []
    for n, d, up, cu, sp, th in (('R', (.30, .72, .62), (-.55, -.2, .75), (54, 62, 44), .3, 1), ('L', (-.52, -.18, .72), (.30, .90, .1), (34, 44, 36), .5, -1)):
        H, E = J['hand' + n], J['fore' + n]; dd = norm(V(*d)); g = palm(H - dd * .024, d, up, 1.12, curl=cu, spread=sp, thumb=th); f = lambda p, H=H, E=E, g=g: smin(g(p), limb(p, lerp(E, H, .68), H, .042, .034), .016); v, m = biggest(*sculpt(f, H - .18, H + .19, .0034)); out.append(Piece(v, m, 'hand' + n, None, np.stack([0 * v[:, 0], 0 * v[:, 0], smooth(.05, .11, np.linalg.norm(v - H, axis=1)) * .9, 0 * v[:, 0]], 1), 470, 1.4))
    return out
@B.piece
def head_(): return head('head', F, C, r, 1480, extra=neck(V(0, 1.15, -.02), V(0, 1.30, .012), .086, .080))
@B.piece
def hair():
    rs = np.random.default_rng(3); L = []
    for s in (-1, 1):
        for i in range(15): u = i / 14; z = .16 - 1.10 * u; L.append([(*at(s * .84 * np.sqrt(max(.02, 1 - (max(0, -(z + .08)) / .88) ** 2)), .30 - .16 * u, z), .013), (*at(s * (.10 + .86 * np.sqrt(max(.02, 1 - (max(0, -(z + .08)) / .90) ** 2))), .10 - .16 * u, z - .05), .016), (*at(s * (.10 + .80 * np.sqrt(max(.02, 1 - (max(0, -(z + .08)) / .90) ** 2))), -.18 - .14 * u + rs.normal(0, .02), z - .05), .006)])          # wings
        for i in range(11): u = i / 10; a = (s * (.86 - .50 * u ** 1.4), -.08 - .72 * u, .16 + .50 * u); L.append([(*at(*a), .015), (*at(a[0] + s * .05, a[1] - .13, a[2] + .05), .016), (*at(a[0] - s * .01 + rs.normal(0, .02), a[1] - .30, a[2] + .07), .005)])          # whiskers
        for i in range(7): u = i / 6; L.append([(*at(s * (.05 + .10 * u), -.375 - .03 * u, .900 - .03 * u), .0095), (*at(s * (.19 + .10 * u), -.43 - .04 * (1 - u), .845 - .05 * u), .0105), (*at(s * (.38 + .09 * u), -.42 + .02 * rs.normal(), .70 - .05 * u), .0040)])          # moustache
    for i in range(8): x = (i - 3.5) / 3.5; L.append([(*at(x * .24, -.84, .60), .014), (*at(x * .20, -1.00, .62), .013), (*at(x * .13, -1.16 + .05 * abs(x), .60), .005)])
    b = wax.Beads(*strands(L, .004), .004, 6); nape = lambda p: ball(own(p), (0, -.02, -.80), (.46, .20, .17)) * r * .8; v, m = biggest(*sculpt(lambda p: smin(b(p), nape(p), .008), b.p.min(0) - .02, b.p.max(0) + .02, .0032), 1, 400); return Piece(v, m, 'hair', ['head'], None, 1000, 1.1)
@B.piece
def brow(): L = [[(*at(s * .11, .235, .880), .0050), (*at(s * .30, .310, .845), .0066), (*at(s * .52, .215, .690), .0030)] for s in (-1, 1)]; return beads('brow', L, 90, k=.002, step=.0022, density=.9, bones=['head'], near=4)
@B.piece
def eyeglass():
    g = at(.30, .58, .78); n = norm(R @ V(.12, .55, .80)); q_ = np.linspace(0, 2 * np.pi, 180); band = np.array([at(.85 * np.sin(a), .40 + .20 * np.cos(a), -.06 + .90 * np.cos(a)) for a in q_]); b = wax.Beads(band, np.full(180, .0056), .003, 6)
    def f(p): q = p - g; h = q @ n; w = np.linalg.norm(q - h[:, None] * n, axis=1); return np.minimum(smax(np.abs(w - .031) - .0055, np.abs(h - .004) - .017, .003), np.minimum(b(p), smax(w - .028, np.abs(h - .010) - .003, .001)))
    v, m = biggest(*sculpt(f, C - V(.16, .02, .17), C + V(.16, .16, .16), .0032), 1, 300); q = (v - g).astype(np.float32); h = q @ n; w = np.linalg.norm(q - h[:, None] * n, axis=1); return Piece(v, m, 'glass', ['head'], np.stack([(w < .0255).astype(float), (w > .042).astype(float), 0 * w, 0 * w], 1), 330, 1.1)
@B.piece
def buttons():
    y = np.array([1.010, .945, .880, .815]); z = z_at(np.full(4, .010), y); P = [(.010, a, b + .012, .0125) for a, b in zip(y, z)]; f = lambda p: np.min([ball(p, c[:3], (c[3], c[3], .009)) for c in P], 0); x = np.linspace(.015, .150, 30); yy = .905 - .045 * np.sin((x - .015) / .135 * np.pi); ch = wax.Beads(np.stack([x, yy, z_at(x, yy) + .016], 1), np.where(np.arange(30) % 2, .0046, .0032), .001, 3); b = np.array(P); v, m = sculpt(lambda p: np.minimum(f(p), ch(p)), (-.03, .78, .12), (.17, 1.05, .30), .0032); return Piece(v, m, 'button', None, None, 170, .9)
@B.piece
def breeches():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        A, K, G = J['leg' + n], J['shin' + n], J['foot' + n]
        f = lambda p, A=A, K=K: smax(smin(limb(p, A + UP * .03, K, .116, .086), ball(p, K + V(0, -.004, 0), (.090, .052, .090)), .02) - .006 * crest(p[:, 1] * 40 + 3 * noise(p, 8, 2)) * smooth(.60, .44, p[:, 1]) - .004 * (fbm(p, 14, 3, 3) - .5), K[1] - .045 - p[:, 1], .006) * .9; v, m = biggest(*sculpt(f, (K[0] - .16, .30, -.17), (K[0] + .16, .84, .18), .0055)); out.append(Piece(v, m, 'breech' + n, None, None, 330, .8))
        g = lambda p, K=K, G=G: smin(limb(p, K - UP * .03, lerp(K, G, .42), .056, .062), limb(p, lerp(K, G, .42), G + UP * .02, .062, .042), .03) - .002 * np.sin(np.arctan2(p[:, 0] - K[0], p[:, 2]) * 16); v, m = biggest(*sculpt(g, (G[0] - .09, .04, -.12), (G[0] + .09, .42, .13), .0055)); out.append(Piece(v, m, 'stocking' + n, None, None, 130, .7)); out.append(shoe('shoe', G, 10 * s, 150, k=1.18, long=.125, density=.8)); c = G + V(s * .012, -.004, .105); v, m = sculpt(lambda p, c=c: smax(box(p, c, (.024, .012, .019), .004), -box(p, c, (.014, .03, .010), .002), .002), c - .04, c + .04, .0032); out.append(Piece(v, m, 'buckle', ['foot' + n], None, 50, .7))
    return out
@B.piece
def belt():
    a = np.arange(120) / 120 * 2 * np.pi; G = []
    for h in np.linspace(.021, -.021, 5):
        y = .785 - .030 * np.maximum(np.cos(a), 0) + h; w = np.full(120, .30)
        for _ in range(26): q = np.stack([np.sin(a) * w, y, np.cos(a) * w], 1).astype(np.float32); w = w - np.maximum(belly(q) - .018, -.01) * .8
        G.append(np.stack([np.sin(a) * w, y, np.cos(a) * w], 1))
    return sheet('belt', np.stack(G), True, by=.008, tris=200, density=.8, lining=.1, axis=lambda v: v * [0, 1, 0])
@B.piece
def keys():
    rs = np.random.default_rng(4); out = []
    for n, cnt, s in (('keysR', 6, -1), ('keysL', 4, 1)):
        o = J[n]; c = o - UP * .045; U = norm(V(.35 * s, 0, 1)); parts = [lambda p, c=c, U=U: np.hypot(np.hypot((p - c) @ U, p[:, 1] - c[1]) - .046, (p - c) @ np.cross(U, UP)) - .0062]
        for i in range(cnt):
            q = i / max(1, cnt - 1) - .5; t = c - UP * .043 * np.cos(q * 1.5) + U * .046 * np.sin(q * 1.6) + V(s * .010 * (i % 2), 0, 0); l = rs.uniform(.10, .15); e = t + norm(V(s * (.08 + .06 * (i % 2)), -1, q * 1.2)) * l; k = norm(e - t); x = norm(np.cross(k, V(s, 0, 0)))
            parts.append(lambda p, t=t, e=e, k=k, x=x: np.minimum(np.minimum(limb(p, t + k * .026, e, .0062, .0062), np.hypot(np.hypot((p - t - k * .010) @ k, (p - t - k * .010) @ x) - .0155, (p - t) @ np.cross(k, x)) - .0052), box((p - e + k * .016 - x * .014) @ np.stack([k, x, np.cross(k, x)], 1), (0, 0, 0), (.013, .014, .0045), .001)))
        g = lambda p, parts=parts: np.min([q(p) for q in parts], 0); v, m = biggest(*sculpt(g, o - V(.12, .28, .15), o + V(.12, .03, .15), .0034), 1, 200); i = np.argmin([q(v.astype(np.float32)) for q in parts], 0); out.append(Piece(v, m, 'keys', [n], np.stack([i / 8., 0 * i, 0 * i, 0 * i], 1), 340 if s < 0 else 220, .8)); out[-1].hang = n
    return out
@B.piece
def ring(): g = J['weapon']; U = norm(V(.77, 0, .64)); f = lambda p: np.minimum(np.hypot(np.hypot((p - g) @ U, p[:, 1] - g[1]) - .0175, (p - g) @ np.cross(U, UP)) - .0052, ball(p, g + UP * .024, (.0115, .009, .0115))); v, m = sculpt(f, g - .04, g + .05, .0024); return Piece(v, m, 'ring', ['weapon'], np.stack([(v[:, 1] > g[1] + .019).astype(float), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1), 130, 1.0)
def head_w(v): t = smooth(1.21, 1.31, v[:, 1]); return B.two({'neck': 1 - t, 'head': t})
one = lambda b: (lambda v: B.two({b: 1 + 0 * v[:, 0]}))
sides = lambda f: (lambda v: tuple(np.where((v[:, :1] > 0), a, b) for a, b in zip(f('L')(v), f('R')(v))))
B.W.update(waistcoat=body_w, shirt=body_w, kerchief=one('chest'), head=head_w, hair=one('head'), brow=one('head'), glass=one('head'), button=body_w, shoe=sides(B.leg), buckle=sides(B.leg), belt=one('hips'), keys=sides(lambda n: one('keys' + n)), ring=one('weapon'))
for n in 'LR': B.W.update({'sleeve' + n: B.arm(n), 'hand' + n: B.arm(n), 'garter' + n: B.arm(n), 'breech' + n: B.leg(n), 'stocking' + n: B.leg(n)})

BOTTLE = tone(0, (.0025, .0065, .0048), .38, (.013, .036, .025), .68, (.034, .082, .058), 1, (.095, .165, .125))
BROWN = tone(0, (.008, .0045, .0025), .40, (.045, .025, .013), .70, (.100, .060, .034), 1, (.21, .145, .09))
MADDER = tone(0, (.012, .0015, .0012), .35, (.085, .011, .007), .65, (.200, .030, .019), 1, (.37, .095, .060))
RUDDY = tone(0, (.032, .010, .007), .30, (.140, .054, .034), .55, (.275, .128, .082), .80, (.360, .195, .135), 1, (.47, .30, .23))
GREY = tone(0, (.030, .028, .026), .40, (.115, .108, .100), .70, (.255, .243, .228), 1, (.47, .455, .43))
def paint(M, tags):
    s = Folk(M, tags); on = s.on; s.cloth(on('waistcoat'), BOTTLE, weave=.6, rough=.72); i = on('waistcoat'); p = s.P[i]; a = np.arctan2(p[:, 0], p[:, 2]); g = smooth(.0045, .0025, np.abs(((p[:, 1] + p[:, 0] * .0) / .030) % 1 - .5) * .030) * smooth(.0045, .0025, np.abs((a * .21 / .030 + np.floor(p[:, 1] / .030) * .5) % 1 - .5) * .030); s.col[i] = lerp(s.col[i], V(.24, .15, .040), (g * .75)[:, None])          # small gold sprigs, worn
    ed = np.exp(-((np.abs(p[:, 0]) - .004) / .003) ** 2) * (p[:, 2] > 0) * (p[:, 1] < 1.03); s.col[i] *= (1 - .7 * ed)[:, None]; s.h[i] -= ed * .003; s.col[i] = lerp(s.col[i], BOTTLE(.62 + s.form(i))[:, :] * 1.25, s.K[i, :1])
    s.cloth(on('shirt', 'sleeveL', 'sleeveR'), LINEN, weave=.5, thin=.16, light=-.02)
    for n in 'LR': i = on('garter' + n); s.cloth(i, LINEN, weave=.3, light=.05); s.col[i] = lerp(s.col[i], V(.012, .011, .012), s.K[i, :1])
    s.cloth(on('kerchief'), MADDER, weave=.4, rough=.75); i = on('kerchief'); p = s.P[i]; dots = smooth(.0052, .0036, np.hypot((p[:, 0] / .022 + np.floor(p[:, 1] / .020) * .5) % 1 - .5, (p[:, 1] / .020) % 1 - .5) * .021); s.col[i] = lerp(s.col[i], V(.42, .37, .28), (dots * .85)[:, None])
    s.cloth(on('breechL', 'breechR'), BROWN, weave=1.1); s.cloth(on('stockingL', 'stockingR'), LINEN, weave=.8, light=-.16); s.leather(on('shoe'), tone(0, (.003, .0025, .0025), .5, (.018, .014, .012), 1, (.11, .09, .075)), .34); s.leather(on('belt'), HIDE, .48); s.metalled(on('buckle', 'button'), BRASS, .28)
    s.skin(on('head', 'handL', 'handR'), RUDDY, red=.72, rough=.44, iris=(.028, .018, .010)); alive(s, on('head'), own, RUDDY, look=(-.10, -.25), iris=(.065, .036, .016), brow=(.200, .185, .165), thick=1.0, stubble=.45, red=1.0, tired=.5, pale=.06); s.hair(on('hair'), GREY, lambda p: np.where(own(p)[:, 1] > -.30, own(p)[:, 2], own(p)[:, 0]) * .9, light=-.02); s.hair(on('brow'), GREY, lambda p: p[:, 0] * 6, light=-.06)
    i = on('glass'); s.metalled(i, BRASS, .26); gl, st = s.K[i, 0], s.K[i, 1]; s.col[i] = lerp(s.col[i], V(.10, .16, .19), gl[:, None]); s.metal[i] *= (1 - gl) * (1 - st); s.rough[i] = lerp(s.rough[i], .10, gl); s.col[i] = lerp(s.col[i], V(.022, .012, .007), st[:, None]); s.rough[i] = lerp(s.rough[i], .7, st)
    i = on('keys'); k = np.round(s.K[i, 0] * 8).astype(int); s.metalled(i, STEEL, .40); j = np.where(i)[0]; b = j[k % 3 == 1]; s.col[b] = BRASS(.52 + s.form(b, .5, .1, .5)); b = j[k % 3 == 0]; s.col[b] = tone(0, (.02, .008, .004), .5, (.10, .045, .022), 1, (.24, .15, .09))(.5 + s.form(b)); i = on('ring'); s.metalled(i, BRASS, .18, .2); s.col[i] = lerp(s.col[i] * 1.3, V(.38, .02, .018), s.K[i, :1]); s.metal[i] *= 1 - s.K[i, 0]; s.rough[i] = .14; return s.finish()
if __name__ == '__main__': B.main(paint, [('idle', 0, 20), ('idle', 3, 0), ('idle', 6, 60), ('speak', .9, 30), ('speak', 2, 0), ('alert', .5, 30)], 1.58, grey=dict(waistcoat=(.03, .08, .06), shirt=(.35, .32, .26), sleeveL=(.35, .32, .26), sleeveR=(.35, .32, .26), kerchief=(.2, .03, .02), head=(.33, .17, .11), hair=(.3, .3, .29), handL=(.33, .17, .11), handR=(.33, .17, .11), breechL=(.09, .05, .03), breechR=(.09, .05, .03), button=(.36, .24, .1), keys=(.2, .2, .2), belt=(.06, .03, .02)))
