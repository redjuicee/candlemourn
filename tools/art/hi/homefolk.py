"""What the four of the Late House share (docs/HOME.md): they are alive. A face with somebody in it, hands that hold things, and cloth that has been washed often. The
bones, the clips and the way they stand are those of tools/art/people.py; rows of steps, robes and aprons come from snowkin.py.

    at, f = face(c, R, r, ...)     a head round c, half as high as r, turned by R: f(p) gives the field and the four masks, at(x, y, z) a place in its own measure
    Folk(M, tags)                  snowkin's Palette with skin, hair, linen and brass
"""
from snowkin import *

def rx(d): a = np.radians(-d); return np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]], np.float32)          # up is more
def face(c, R, r, nose=1.0, wide=1.0, jaw=1.0, old=0.0, smile=.5, eye=1.0, lids=0.0, cheeks=1.0, ears=True, look=(0, -.22)):
    c = V(*c); at = lambda x, y, z: c + R @ (V(x, y, z) * r)
    def own(p): return ((np.asarray(p, np.float32) - c) @ R / r).astype(np.float32)
    def f(p):
        q = own(p); s = mirrored(q); w = V(wide, 1, 1); n = nose
        d = ball(q, (0, .13, -.08), (.77 * wide, .86, .89)); d = smin(d, ball(q, (0, -.36, .20), (.57 * wide * jaw, .52, .55)), .16); d = smin(d, ball(q, (0, -.74, .47), (.25 * jaw, .17, .20)), .14); d = smin(d, limb(s, (.60 * wide, -.10, -.02), (.34 * jaw, -.62, .26), .15, .14), .14)          # skull, jaw, chin
        d = smin(d, ball(s, (.39 * wide, -.20, .55), (.25, .20 * cheeks, .23 * cheeks)), .13); d = smin(d, ball(s, (.075, -.52, .645), (.215, .165, .175)), .10)
        d = smax(d, -ball(s, (.31, .05, .95), (.21, .115, .15)), .10)                                                                        # sockets
        d = smin(d, limb(q, (0, .20, .80), (0, -.17, .895), .078, .098 * n), .08); d = smin(d, ball(q, (0, -.205, .915), .118 * n), .05); d = smin(d, ball(s, (.095 * n, -.25, .845), (.075, .070, .10)), .035); d = smax(d, -ball(s, (.055, -.325, .885), (.040, .030, .055)), .02)
        ball_ = ball(s, (.31, .035, .745), .152 * eye); up = ball(s, (.31, .050, .742), (.190 * eye, .172 * eye, .180 * eye)); open_ = .085 * eye * (1 - lids); arch = 1.0 * (s[:, 0] - .31) ** 2
        lid = np.minimum(smax(up, (.035 + open_ - arch * 2.2) - s[:, 1], .012), smax(up, s[:, 1] - (.035 - open_ * .80 + arch * 1.6), .012)); d = smin(np.minimum(d, ball_), lid, .012)
        d = smin(d, limb(s, (.13, .235, .835), (.50, .215, .665), .048, .036), .045)
        cn = .055 * smile; mz = .815; d = smin(d, limb(s, (.0, -.485, mz), (.20, -.475 + cn, mz - .115), .048, .022), .03); d = smin(d, limb(s, (0, -.575, mz - .012), (.15, -.555 + cn * .6, mz - .10), .056, .026), .03)
        line = limb(s, (0, -.528, mz + .055), (.235, -.512 + cn * 1.5, mz - .085), .017, .020); d = smax(d, -line, .02)
        d = smax(d, -limb(s, (.17, -.24, .80), (.30, -.46, .70), .004 + .020 * old, .004), .05)                                                                             # from the nose to the mouth
        if old:
            for k in range(3): d = smax(d, -limb(s, (.50, .06 - k * .05, .66), (.62, .15 - k * .12, .50), .014 * old, .008), .025)          # what smiling has done
            for k in range(2): d = smax(d, -limb(s, (0, .44 + k * .13, .835 - k * .05), (.38, .42 + k * .14, .72 - k * .05), .013 * old, .008), .03)
            d = smin(d, limb(s, (.20, -.075, .80), (.42, -.075, .70), .022, .016), .05)
        if ears: d = smin(d, ball(s, (.79 * wide, -.06, -.06), (.085, .235, .150)), .05); d = smax(d, -ball(s, (.88 * wide, -.05, -.01), (.045, .145, .080)), .03)
        gaze = norm(V(look[0], look[1], 1)); e = (s - V(.31, .035, .745)) / (.152 * eye); g = norm(e) @ gaze; on = smooth(.10, .02, np.abs(ball_)) * (s[:, 1] < .035 + open_ - arch * 2.2) * (s[:, 1] > .035 - open_ * .8 + arch * 1.6) * (s[:, 2] > .72)
        lash = smooth(.022, .006, np.abs(s[:, 1] - (.035 + open_ - arch * 2.2 + .012))) * smooth(.22, .17, np.abs(s[:, 0] - .31)) * (s[:, 2] > .70); red = np.maximum(smooth(.34, .08, np.linalg.norm(s - V(.42, -.22, .76), axis=1)), .8 * smooth(.20, .06, np.linalg.norm(q - V(0, -.22, 1.00), axis=1))); red = np.maximum(red, .6 * smooth(.10, .0, np.abs(s[:, 0] - .86 * wide)) * smooth(.25, .1, np.abs(s[:, 1] + .06)))
        lip = smooth(.030, -.015, np.minimum(limb(s, (0, -.485, mz + .02), (.20, -.475 + cn, mz - .10), .040, .016), limb(s, (0, -.575, mz + .01), (.15, -.555 + cn * .6, mz - .085), .046, .018)))
        return d * r * .85, np.stack([on * np.where(g > .885, .45, 1.0) * (.0 + 1.0), np.maximum(lip * .5, smooth(.012, -.004, line)), red, np.maximum(lash, on * (g > .955))], 1)
    return at, f, own
def head(tag, f, c, r, tris, extra=None, density=3.0, down=1.35):
    """The head and its neck as one piece. extra(p): what runs into it."""
    c = V(*c); g = (lambda p: smin(f(p)[0], extra(p), .022)) if extra else (lambda p: f(p)[0]); v, m = biggest(*sculpt(g, c - V(1.1, down + .6, 1.15) * r, c + V(1.1, 1.15, 1.35) * r, .0026)); return Piece(v, m, tag, None, f(v.astype(np.float32))[1], tris, density)
def neck(a, b, ra, rb): return lambda p: limb(p, a, b, ra, rb)
def beads(tag, lines, tris, k=.004, step=.0032, density=1.0, bones=None, near=6, more=None):
    b = wax.Beads(*strands(lines, .004), k, near); q = (lambda p: np.minimum(b(p), more(p))) if more else b; v, m = sculpt(q, b.p.min(0) - .035, b.p.max(0) + .035, step); return Piece(v, m, tag, bones, None, tris, density)
def fist(where, along, fwd, k, curl=(60, 72, 50), side=None, off=(.002, -.092, -.026), spread=.4):
    """Fingers round something that runs along `along`; fwd: where the knuckles point."""
    import body as b; R = b.frame(along, fwd); o = V(*where) - R @ (V(*off) * k); s = 1 if np.linalg.det(R) > 0 else -1; return lambda p: wax.fingers(((p - o.astype(np.float32)) @ R.astype(np.float32)) / k * V(s, 1, 1), spread=spread, curl=curl, long=1.0, thin=1.22) * k
def palm(H, d, up, k, curl=(18, 26, 20), spread=.9, thumb=1):
    """An open hand at H reaching along d, its back towards `up`; thumb 1 or -1: which side."""
    d = norm(V(*d)); z = norm(V(*up) - d * (V(*up) @ d)); y = -d; x = np.cross(y, z); R = np.stack([x * thumb, y, z], 1).astype(np.float32); return lambda p: wax.fingers(((p - V(*H)) @ R) / k, spread=spread, curl=curl, thin=1.22) * k
def arm_sleeve(tag, S, E, ra, rb, tris, roll=0.0, folds=.006, to=1.0, density=.9, H=None, rh=.05, seed=3):
    """From the shoulder to the elbow, and on to the wrist if H is given; rolled up at the end if roll > 0."""
    d = norm(E - S); L_ = float(np.linalg.norm(E - S)) * to; e = S + d * L_
    def f(p):
        t = (p - S) @ d; g = limb(p, S, e, ra, rb); g = g if H is None else smin(g, limb(p, E, H, rb, rh), .03); g = g - folds * crest(t * 34 + 2.4 * noise(p, 9, seed)) * smooth(.03, .10, t) - .004 * (fbm(p, 14, seed + 2, 3) - .5)
        if roll: w = p - S - t[:, None] * d; q = np.linalg.norm(w, axis=1); g = smax(g, t - L_, .006); g = smin(g, np.hypot(q - rb - .003, (t - L_ + .016) * .62) - roll, .006); g = smin(g, np.hypot(q - rb - .001, (t - L_ + .050) * .7) - roll * .8, .006)
        elif H is not None: h = norm(H - E); u = (p - H) @ h; g = smax(g, u, .005)
        return g * .9
    pts = np.array([S, e] + ([H] if H is not None else [])); v, m = biggest(*sculpt(f, pts.min(0) - .12, pts.max(0) + .12, .0046)); return Piece(v, m, tag, None, None, tris, density)
def shoe(tag, F, turn, tris, long=.115, k=1.0, density=.6):
    R = wax.turn(np.eye(3, dtype=np.float32), (0, 0, 0), yaw=turn)
    def g(p): q = (p - F) @ R.T; d = smin(limb(q, (0, .10, 0), (0, -.01, .0), .052 * k, .050 * k), ball(q, (0, -.035, .066), (.046 * k, .040, long)), .03); d = np.minimum(d, box(q, (0, -.076, .042), (.036 * k, .010, long * .80), .010)); return smax(d, .003 - p[:, 1], .003)
    v, m = biggest(*sculpt(g, V(F[0], 0, F[2]) + V(-.17, -.01, -.13), V(F[0], F[1], F[2]) + V(.17, .14, .24), .0048)); return Piece(v, m, tag, None, None, tris, density)
def on_profile(prof, folds, a, y, out=0.0):
    pr = np.array(prof); a, y = np.asarray(a, float), np.asarray(y, float); t = np.interp(-y, -pr[:, 0], np.linspace(0, 1, len(pr))); g = lambda k: np.interp(t, np.linspace(0, 1, len(pr)), pr[:, k]); f = folds(a, t) + out; return np.stack([g(1) + np.sin(a) * (g(3) + f), y, g(2) + np.cos(a) * (g(4) + f)], -1)
def frontal(tag, prof, folds, half, y0, y1, tris, out=.010, n=70, m=60, hem=lambda a: 0 * a, density=1.2, calm=.55, by=.007, round_=.10, sides=None, mask=None):
    """An apron: it follows what it lies on, only flatter. half(t): half its width as an angle."""
    t = np.linspace(0, 1, m); e = np.linspace(-1, 1, n); T_, E_ = np.meshgrid(t, e, indexing='ij'); A = E_ * half(T_); Y = lerp(y0, y1 + hem(A), T_) + round_ * np.abs(E_) ** 6 * T_ ** 8; soft = lambda a, tt: folds(a, tt) * calm + (np.max([np.maximum(folds(a + o, tt), 0) for o in (-.12, -.06, 0, .06, .12)], 0) - folds(a, tt) * calm) * .82
    G = on_profile(prof, soft, A, Y, out); return sheet(tag, G, by=by, tris=tris, density=density, lining=.12, axis=lambda v: v * [0, 1, 0] + [0, 0, float(np.mean([q[2] for q in prof]))], mask=mask)

SKIN = tone(0, (.030, .011, .008), .30, (.130, .056, .036), .55, (.255, .132, .086), .80, (.340, .195, .135), 1, (.44, .28, .21))
LINEN = tone(0, (.030, .024, .018), .35, (.135, .112, .085), .65, (.300, .265, .215), 1, (.50, .46, .39))
BRASS = tone(0, (.020, .012, .004), .45, (.140, .088, .030), .75, (.36, .245, .10), 1, (.62, .47, .24))
STEEL = tone(0, (.010, .010, .011), .45, (.060, .060, .064), .75, (.17, .17, .175), 1, (.40, .40, .40))
HIDE = tone(0, (.007, .004, .0025), .45, (.052, .027, .014), .75, (.125, .070, .038), 1, (.26, .165, .10))
class Folk(Palette):
    def skin(s, i, tn=SKIN, red=.6, rough=.50, pale=0.0, iris=(.030, .020, .012), lips=(.150, .040, .030)):
        """Alive: warm in the hollows, red where the blood is near, and the eyes wet."""
        p = s.P[i]; K = s.K[i]; x = .56 + pale + (fbm(p, 34, 3, 3) - .5) * .20 + (fbm(p, 9, 7, 2) - .5) * .20 + s.form(i, .46, .20, .22, .30); c = tn(x); warm = np.clip(K[:, 2] * red + .30 * smooth(.1, -.5, s.mid[i]), 0, 1); c = lerp(c, c * V(1.22, .60, .50), warm[:, None])
        e, l, _, b = K.T; mouth = smooth(.55, .95, l); c = lerp(c, np.tile(V(*lips), (len(p), 1)) * lerp(.7, 1.3, x)[:, None], (sat(l * 2) * .62)[:, None]); c = lerp(c, V(.022, .007, .006), (mouth * .9)[:, None])
        c = lerp(c, np.where((e < .7)[:, None], V(*iris), V(.40, .37, .33)), smooth(.2, .4, e)[:, None]); c = lerp(c, V(.012, .008, .007), (b * .92)[:, None]); s.col[i] = c; s.rough[i] = lerp(rough + (fbm(p, 50, 4) - .5) * .16, .12, smooth(.2, .4, e)); s.h[i] = (fbm(p, 130, 5, 2) - .5) * .0010 * (1 - smooth(.2, .4, e)); s.thin[i] = .16; s.eyes = (i, e)
    def hair(s, i, tn, along, across=None, fine=1.0, light=0.0):
        """along(p): a number that changes across the strands and not along them."""
        p = s.P[i]; u = along(p); g = fbm(np.stack([u * 70 * fine, p[:, 1] * 3, p[:, 2] * 3], 1), 1.0, 4, 3); x = .46 + light + (g - .5) * .95 + (fbm(p, 12, 9, 2) - .5) * .3 + s.form(i, .5, .2, .35, .5); s.col[i] = tn(x); s.rough[i] = .46 + (g - .5) * .2; s.h[i] = (g - .5) * .0042
    def cloth(s, i, tn, weave=.5, light=0.0, z0=-.03, rough=.90, thin=0.0, fold=1.0):
        """Washed and mended: finer than wool, folds deep in shadow, crests worn pale."""
        p = s.P[i]; th = np.sin(p[:, 1] * 1700) * .5 + np.sin((p[:, 0] + p[:, 2]) * 1500) * .5; x = .50 + light + (fbm(p, 7, 61, 3) - .5) * .36 + (fbm(p, (60, 9, 60), 12, 2) - .5) * .20 * weave + s.form(i, .50 * fold, .30 * fold, .26, .42); c = tn(x); inner = np.char.endswith(s.tag[i].astype(str), '_in'); s.col[i] = c * np.where(inner, .34, 1)[:, None]; s.rough[i] = rough; s.h[i] = (fbm(p, (60, 9, 60), 12, 2) - .5) * .0030 * weave + (fbm(p, 24, 8, 3) - .5) * .0045 + th * .0002; s.thin[i] = thin
    def metalled(s, i, tn, r=.32, scratch=.6): x = .5 + (fbm(s.P[i], 30, 3) - .5) * scratch + s.form(i, .5, .1, .5); s.col[i] = tn(x); s.metal[i] = .85; s.rough[i] = r + (fbm(s.P[i], 50, 4) - .5) * .25
    def stain(s, i, colour, seed, much=.6, f=9, y=None): p = s.P[i]; w = smooth(.56, .70, fbm(p, f, seed, 3)) * much; w = w if y is None else w * smooth(y[0], y[1], p[:, 1]); s.col[i] = lerp(s.col[i], s.col[i] * .35 + V(*colour) * .65, w[:, None])
    def finish(s):
        i, e = getattr(s, 'eyes', (None, None)); r = s.done()
        if i is not None: k = np.where(i)[0] if i.dtype == bool else i; w = smooth(.2, .4, e)[:, None]; r['colour'][k] = lerp(r['colour'][k], s.col[k], w * .0)
        return r
