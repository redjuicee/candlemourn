"""A goose. Nobody ever told the geese. Feather upon feather in rows, wings out to the side as it is modelled (the clips fold them), a stub of candle, and on some a ribbon that somebody tied.

    python3 tools/art/hi/goose.py sculpt [piece,...] | grey | bake | paint | film | all        (snowkin.py)"""
from snowkin import *
B = Kin('goose'); J = B.J; TOP = V(0, .955, .225); HC = V(0, .880, .255)

def rows(along, a, wide, per, seed=0):
    """Feathers like tiles: how high one stands here (0..1, highest at its own edge), and how near its edge. `along` grows towards the tail."""
    u = along / wide; k = np.floor(u); v = a * per / (2 * np.pi) + .5 * (k % 2) + .15 * _n(k, seed); x = (v - np.floor(v)) * 2 - 1; t = u - k; e = t + .42 * x * x          # the edge is an arc
    late = e > 1; t2 = np.where(late, e - 1, e); return np.where(late, t2 * .4, t2), np.abs(e - 1), k * 7 + np.floor(v)
def _n(k, s): return noise(np.stack([np.atleast_1d(k) * 1.7 + s, 0 * k, 0 * k], 1), 1.0, 5) * 2 - 1
def shape(p):
    d = smin(ball(p, (0, .378, -.05), (.148, .132, .238)), ball(p, (0, .385, .095), (.130, .132, .128)), .06); d = smin(d, ball(p, (0, .270, -.10), (.105, .080, .150)), .05); d = smin(d, limb(p, (0, .40, -.22), (0, .432, -.340), .082, .030), .05); d = smin(d, limb(p, (0, .43, .150), J['neck2'], .084, .050), .06); d = smin(d, limb(p, J['neck2'], J['neck3'], .049, .041), .03); return smin(d, limb(p, J['neck3'], (0, .858, .242), .041, .040), .03)
def feathers(p):
    a = np.arctan2(p[:, 0], p[:, 1] - .37); h, e, _ = rows(-p[:, 2] + .4, a, .052, 15); g = np.arctan2(p[:, 0], p[:, 2] - .21); n = .5 + .5 * np.sin(g * 11 + p[:, 1] * 46); up_ = smooth(.50, .60, p[:, 1]) * smooth(.05, .13, p[:, 2]); h = h * smooth(.05, .11, np.hypot(p[:, 0], p[:, 1] - .37)); return lerp(h * .0085, n * .0035, up_)
@B.piece
def body_():
    v, m = biggest(*sculpt(lambda p: (shape(p) - feathers(p)) * .85, (-.20, .15, -.42), (.20, .90, .32), .0036)); p = Piece(v, m, 'body', None, None, 1650, 1.2); return p
@B.piece
def head():
    def f(p):
        s = mirrored(p); d = smin(ball(p, HC, (.045, .043, .061)), limb(p, HC + V(0, -.02, -.02), J['neck3'] + V(0, .04, .01), .042, .041), .02); up_ = smin(limb(p, HC + V(0, .004, .042), HC + V(0, -.020, .122), .029, .0145), limb(p, HC + V(0, .022, .040), HC + V(0, .006, .080), .017, .012), .010); low = limb(p, HC + V(0, -.026, .040), HC + V(0, -.036, .108), .017, .009); beak = smax(np.minimum(up_, low), -box(p, HC + V(0, -.0245, .100), (.05, .0016, .055)), .002); d = smin(d, beak, .005); d = smin(d, ball(s, HC + V(.036, .014, .022), (.0115, .0110, .0115)), .003); return smax(d, -ball(s, HC + V(.012, .004, .098), (.0030, .0025, .0060)), .002)
    v, m = biggest(*sculpt(f, HC - V(.08, .13, .10), HC + V(.08, .09, .16), .0024)); p = v.astype(np.float32); s = mirrored(p); k = smooth(.040, .048, p[:, 2] - HC[2] + .10 * (HC[1] - p[:, 1]) * 0 + .15 * np.maximum(.012 - s[:, 0], 0)); eye = smooth(.0135, .0120, np.linalg.norm(s - HC - V(.040, .014, .022), axis=1)); return Piece(v, m, 'head', None, np.stack([k, eye, 0 * k, 0 * k], 1), 820, 1.8)
@B.piece
def wax_():
    a = np.array([.5, 1.8, 3.3, 4.6, 5.6]); solid = lambda p: np.minimum(limb(p, (0, .905, .232), TOP, .034, .026), ball(p, HC, (.045, .043, .061))); st = np.stack([np.sin(a) * .027, np.full(5, .950), .225 + np.cos(a) * .027], 1).astype(np.float32); q = wax.run_down(solid, st, length=.040, r0=.0085, r1=.005, seed=8, step=.004, hang=.008, lift=.3); W_ = wax.Beads(q[0], q[1], .006); f = lambda p: smax(smin(limb(p, (0, .912, .232), TOP, .034, .026), W_(p), .008), -ball(p, TOP + V(0, .003, 0), (.017, .012, .017)), .004)
    v, m = biggest(*sculpt(f, (-.09, .80, .12), (.09, .98, .33), .0026), 3, 300); out = [Piece(v, m, 'wax', None, None, 430, 1.4)]; v, m = sculpt(lambda p: limb(p, TOP - V(0, .012, 0), TOP + V(.003, .026, -.002), .0062, .0042), TOP - .04, TOP + .05, .0024); out.append(Piece(v, m, 'wick', ['head'], None, 40, 1)); return out
def quill(p, c, ang, half, wide, thick_=.0060):
    q = p - V(*c); s_, c_ = np.sin(ang), np.cos(ang); l = -q[:, 2] * c_ + q[:, 0] * s_; w = q[:, 0] * c_ + q[:, 2] * s_; t = l / (2 * half); y = q[:, 1] + .010 * (t - .3) ** 2 - .10 * w * w / wide; b = wide * np.sqrt(np.maximum(1 - np.maximum(t * 1.0 - .45, 0) ** 2 / .305, .02)) * smooth(-.12, .10, t + .02); return smax(smax(np.abs(w) - b, np.abs(l - half) - half, .004), np.abs(y) - thick_, .003), l, w
def wing(p, s):
    """Coverts in three rows over twelve flight feathers. Gives the field and which feather, how far along, how far aside."""
    q = p * V(s, 1, 1); o = J['wingL']; d = np.full(len(p), 9., np.float32); who, al, asd = np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p))
    def lay(e, k, l, w): nonlocal d, who, al, asd; m = e < d; d = np.where(m, e, d); who, al, asd = np.where(m, k, who), np.where(m, l, al), np.where(m, w, asd)
    for i in range(12):
        inner = i < 6; x = .02 + i * .052 if inner else .315 + (i - 6) * .030; a = np.radians(4 + i * 3 if inner else 24 + (i - 6) * 10.5); l = .250 if inner else .270 + .012 * (i - 6); e, u, w = quill(q, o + V(x, -.004 - .0024 * i, -.02), a, l / 2, .034); lay(e, i, u / l, w / .034)
    for r, (y, l, n, w_) in enumerate(((.007, .155, 9, .033), (.014, .105, 10, .030), (.020, .062, 11, .027))):
        for i in range(n): x = .0 + i / (n - 1) * (.46 - .02 * r); a = np.radians(3 + 38 * smooth(.45, 1, i / (n - 1))); e, u, w = quill(q, o + V(x, y - .012 * i / n, .012 - .035 * smooth(.6, 1, i / (n - 1))), a, l / 2, w_); lay(e, 20 + r * 12 + i, u / l, w / w_)
    b = body.path(q, [o - V(.03, .01, 0), J['tipL'] + V(0, 0, .012), J['tipL'] + V(.19, -.010, -.035)], [.040, .024, .009], .03); m = b < d; who = np.where(m, 60, who); al = np.where(m, .5, al); return smin(d, b, .008), who, al, asd
@B.piece
def wings():
    out = []
    for s, n in ((1, 'L'), (-1, 'R')): v, m = biggest(*sculpt(lambda p, s=s: wing(p, s)[0] * .8, (-.02 if s > 0 else -.90, .40, -.36), (.90 if s > 0 else .02, .54, .16), .0040, coarse=3), 1, 800); _, k, l, w = wing(v.astype(np.float32), s); out.append(Piece(v, m, 'wing' + n, ['wing' + n, 'tip' + n], np.stack([k / 64, sat(l), w * .5 + .5, 0 * l], 1), 900, 1.0))
    return out
@B.piece
def tail():
    def f(p): return np.min([quill(p, (np.sin(a) * .03, .432 - .003 * abs(i - 3), -.300), a, .080, .027)[0] for i in range(7) for a in [np.radians((i - 3) * 15)]], 0) * .8
    v, m = biggest(*sculpt(f, (-.16, .38, -.52), (.16, .47, -.26), .0036), 1, 300); return Piece(v, m, 'tail', ['tail1'], None, 260, .9)
@B.piece
def legs():
    out = []
    for n, s in (('L', 1), ('R', -1)):
        h, k, a = J['leg' + n], J['shin' + n], J['foot' + n]; fl = a + V(0, -.024, 0)
        def f(p, h=h, k=k, a=a, fl=fl):
            d = smin(limb(p, h + V(0, .02, 0), k, .064, .024), limb(p, k, a, .0165, .0150), .012); q = p - fl; t = q[:, 2] / .105; toes = np.min([limb(p, a - UP * .010, fl + V(x, .002, z), .0120, .0085) for x, z in ((-.054, .080), (0, .104), (.054, .080), (0, -.034))], 0); web = smax(np.abs(q[:, 1] - .002 - .004 * t) - .0050, np.abs(q[:, 0]) - .056 * t, .003); web = smax(web, q[:, 2] - .088 + .012 * np.cos(q[:, 0] * 110), .003); return smin(smin(d, toes, .006), smax(web, -q[:, 2], .003), .004)
        v, m = biggest(*sculpt(f, (h[0] - .09, .0, -.12), (h[0] + .09, .36, .13), .0032)); out.append(Piece(v, m, 'leg' + n, None, np.stack([smooth(.200, .180, v[:, 1]), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1), 330, 1.0))
    return out
@B.piece
def ribbon():
    """Somebody tied it. A bow, two ends, and a small bell."""
    c = (J['neck2'] * .75 + J['neck3'] * .25)
    def f(p):
        r = np.hypot(p[:, 0], p[:, 2] - c[2]); d = smax(np.abs(r - .053) - .0045, np.abs(p[:, 1] - c[1] + .25 * (p[:, 2] - c[2])) - .013, .003); k = c + V(0, -.012, .058); s = mirrored(p); loop = np.hypot(np.hypot((s[:, 0] - .028) * .75, p[:, 1] - k[1] - .002) - .0165, np.maximum(np.abs(p[:, 2] - k[2]) - .008, 0)) - .0042; d = np.min([d, ball(p, k, (.011, .011, .010)), loop, ball(p, k + V(0, -.024, .010), (.0140, .0135, .0140))], 0)
        for x, l in ((.030, .075), (-.026, .060)): d = np.minimum(d, smax(np.hypot(limb(p, k, k + V(x, -l, .012), .001, .001), 0) - .0105, np.abs(p[:, 2] - k[2] - .012 * sat((k[1] - p[:, 1]) / l) - .004 * np.sin(p[:, 1] * 90)) - .0038, .003))
        return d * .85
    v, m = biggest(*sculpt(f, c - V(.08, .13, .08), c + V(.08, .06, .12), .0028), 1, 200); k = c + V(0, -.036, .068); return Piece(v, m, 'ribbon', None, np.stack([smooth(.0165, .0150, np.linalg.norm(v - k, axis=1)), 0 * v[:, 0], 0 * v[:, 0], 0 * v[:, 0]], 1), 480, 1.1)
@B.piece
def feather():
    o = J['feather']; f = lambda p: quill((p - V(*o)) * V(1, 1, 1), (0, 0, .10), 0.0, .10, .026, .0050)[0] * .8; v, m = biggest(*sculpt(f, o - V(.06, .04, .14), o + V(.06, .04, .14), .0032)); return Piece(v, m, 'feather', ['feather'], None, 60, .7)

def neck_w(v):
    y = v[:, 1] + .25 * (v[:, 2] - .22); c = smooth(.08, .17, v[:, 2]); t = lambda a, b: smooth(a, b, y); n1, n2, n3, h = t(.42, .50) * c, t(.55, .64) * c, t(.69, .77) * c, t(.81, .87) * c; f = smooth(-.10, .06, v[:, 2]); tl = smooth(-.19, -.29, v[:, 2]); return B.two({'tail1': tl, 'hips': (1 - f) * (1 - tl), 'chest': f * (1 - n1), 'neck': f * (n1 - n2), 'neck2': f * (n2 - n3), 'neck3': f * (n3 - h), 'head': f * h})
def head_w(v): h = smooth(.80, .85, v[:, 1]); j = smooth(HC[1] - .021, HC[1] - .026, v[:, 1]) * smooth(HC[2] + .038, HC[2] + .05, v[:, 2]); return B.two({'neck3': 1 - h, 'head': h * (1 - j), 'jaw': h * j})
def wing_w(n): return lambda v: (lambda t: B.two({'wing' + n: 1 - t, 'tip' + n: t}))(smooth(.33, .43, np.abs(v[:, 0]) + .45 * np.minimum(v[:, 2] - .08, 0) * smooth(.25, .5, np.abs(v[:, 0])) * .5))
B.W.update(body=neck_w, head=head_w, wax=head_w, ribbon=neck_w, wingL=wing_w('L'), wingR=wing_w('R'))

# ------------------------------------------------------------------------------------------------ paint
WHITE = tone(0, (.13, .14, .155), .4, (.40, .41, .42), .7, (.60, .60, .59), 1, (.74, .74, .72)); GREY = tone(0, (.016, .018, .023), .4, (.065, .070, .083), .7, (.145, .152, .170), 1, (.30, .31, .33)); ORANGE = tone(0, (.16, .040, .008), .45, (.50, .155, .025), .75, (.72, .29, .065), 1, (.86, .50, .20))
def paint(M, tags):
    s = Palette(M, tags); on = s.on; barb = lambda p, a, b: (np.sin((a * 1.0 + np.abs(b) * .8) * 420) * .5 + .5)
    i = on('body'); p = s.P[i]; a = np.arctan2(p[:, 0], p[:, 1] - .37); h, e, k = rows(-p[:, 2] + .4, a, .052, 15); x = .52 + (_n(k, 2) * .10) + s.form(i, .3, .25, .3, .5) + .14 * h; back = smooth(.36, .45, p[:, 1] + .25 * (np.abs(p[:, 0]) < .2) * 0) * smooth(.17, .06, p[:, 2]) * smooth(.60, .52, p[:, 1]); rump = smooth(-.20, -.27, p[:, 2]); g = sat(back * (1 - rump) + .35 * smooth(.56, .9, fbm(p, 9, 4)) * (1 - back)); c = lerp(WHITE(x), GREY(x), g[:, None]); rim = smooth(.05, .11, np.hypot(p[:, 0], p[:, 1] - .37)) * smooth(.16, .04, e) * smooth(.60, .50, p[:, 1]); c = lerp(c, c * lerp(.55, 2.3, g)[:, None], (rim * .8)[:, None]); s.col[i] = c; s.rough[i] = .82; s.h[i] = (h - .5) * .004 + barb(p, p[:, 2], a * .15) * .0006 + (fbm(p, 60, 3, 2) - .5) * .0012; s.thin[i] = 0
    i = on('head'); K = s.K[i]; p = s.P[i]; x = .55 + s.form(i, .4, .2, .3) + (fbm(p, 60, 3, 2) - .5) * .3; c = lerp(WHITE(x), ORANGE(x + .02), K[:, 0:1]); tip = smooth(HC[2] + .108, HC[2] + .118, p[:, 2]); c = lerp(c, V(.60, .52, .42), (tip * .8)[:, None]); ring = smooth(.0175, .0150, np.linalg.norm(mirrored(p) - HC - V(.038, .014, .022), axis=1)); c = lerp(c, ORANGE(.55 + 0 * x), ring[:, None]); c = lerp(c, V(.006, .005, .005), K[:, 1:2]); s.col[i] = c; s.rough[i] = np.where(K[:, 1] > .5, .10, lerp(.82, .42, K[:, 0])); s.h[i] = (fbm(p, 90, 5, 2) - .5) * .0014
    s.waxen(on('wax'), pale=.03); s.burnt(on('wax'), TOP, .006, .030); s.sheen(on('wax'), TOP + V(0, .003, 0), .025); i = on('wick'); s.col[i] = V(.012, .009, .008); s.glow[i] = smooth(.968, .978, s.P[i][:, 1])
    for n in 'LR':
        i = on('wing' + n); K = s.K[i]; k, l, w = np.round(K[:, 0] * 64), K[:, 1], K[:, 2] * 2 - 1; fl = k < 12; x = .50 + _n(k, 6) * .10 + s.form(i, .4, .1, .4) - .10 * fl; c = GREY(x); edge = smooth(.70, .95, np.abs(w)) + smooth(.80, .97, l); under = s.N[i][:, 1] < -.2; c = np.where(fl[:, None], c * V(.55, .54, .56), c); c = lerp(c, V(.46, .47, .48), (sat(edge) * np.where(fl, .45, .75))[:, None]); c = np.where(under[:, None], lerp(c, V(.36, .37, .39), .55), c); lead = k == 60; c = np.where(lead[:, None], WHITE(x - .08), c); s.col[i] = c; s.rough[i] = .78; s.h[i] = np.exp(-(w / .07) ** 2) * .0018 + barb(p, l * .1, w * .03) * .0010
    i = on('tail', 'feather'); p = s.P[i]; x = .60 + s.form(i, .5, .1, .5) + (fbm(p, (90, 9, 9), 4, 2) - .5) * .4; s.col[i] = WHITE(x); s.rough[i] = .8; s.h[i] = (fbm(p, (120, 9, 9), 4, 2) - .5) * .002
    for n in 'LR': i = on('leg' + n); p = s.P[i]; K = s.K[i]; x = .48 + s.form(i, .5, .15, .4) + (fbm(p, 40, 4) - .5) * .5; s.col[i] = lerp(WHITE(x), ORANGE(x - .06), K[:, 0:1]); s.rough[i] = lerp(.82, .5, K[:, 0]); s.h[i] = np.maximum(np.sin(p[:, 1] * 520), 0) * .0012 * K[:, 0]
    i = on('ribbon'); K = s.K[i]; x = .5 + s.form(i, .5, .15, .5); s.wool(i, tone(0, (.05, .006, .006), .45, (.20, .024, .020), .75, (.38, .070, .052), 1, (.60, .20, .15)), weave=.15); s.rough[i] = .5; s.col[i] = lerp(s.col[i], tone(0, (.02, .012, .004), .45, (.20, .13, .045), 1, (.66, .50, .25))(x), K[:, 0:1]); s.metal[i] = K[:, 0] * .85; s.rough[i] = lerp(s.rough[i], .28, K[:, 0]); s.thin[i] = np.maximum(s.thin[i], .3)
    s.snow(on('body'), .44, 3, y=(.47, .50)); return s.done()

PART = dict(ribbon=1)
def loose(t, v): return 0 * v[:, 1]
CLIPS = [('idle', 0), ('idle', 0, 120), ('idle', 0, 200), ('walk', .2), ('walk', .4), ('run', .2), ('hit', .12), ('attack', .4), ('attack', .8), ('alert', .6), ('circle', .5), ('sit', .8), ('death', 1.0)]
G_ = dict(body=(.6, .6, .6), head=(.6, .5, .4), wax=(.6, .5, .4), wingL=(.25, .26, .3), wingR=(.25, .26, .3), tail=(.6, .6, .6), legL=(.6, .25, .06), legR=(.6, .25, .06), ribbon=(.6, .08, .06), feather=(.6, .6, .6))
if __name__ == '__main__': B.main(paint, CLIPS, 1.02, part=PART, loose=loose, some=('ribbon',), grey=G_)
