"""A guest, who was asked and has come: a bearer in his one black coat, bareheaded, white gloves, a white band on each arm. There may be thirteen of him, so he is light.

    python3 tools/art/hi/guest.py make [part ...] | clay [part ...] | bake | paint | file | look        (tailor.py; as mourner.py)
"""
from tailor import *
H = Hero('guest', 1.0, dx=.012); J = H.J

@H.part
def coat():
    """The skirts of it go with the legs; open in front, vented behind."""
    m, n = 28, 96; g = math.radians(7); th = np.linspace(g, 2 * np.pi - g, n); t = np.linspace(0, 1, m); G = np.zeros((m, n, 3))
    for i in range(m): y = lerp(1.015, .47, t[i]); amp = lerp(.003, .030, smooth(.05, .9, t[i])); r = np.interp(y, [.45, .70, .90, 1.02], [.262, .236, .200, .178]) + amp; r = r + amp * np.sin(th * 7 + .8 * np.sin(th * 2)) + .4 * amp * np.sin(th * 15 + 1); G[i] = np.stack([np.sin(th) * r, np.full(n, y), np.cos(th) * r * .86], 1)
    pin = np.zeros((m, n)); pin[:2] = 1; hoop = M.coll(lambda p: smax(smax((np.sqrt(p[:, 0] ** 2 + (p[:, 2] / .86) ** 2) - np.interp(p[:, 1], [.4, .7, .9, 1.02], [.235, .210, .180, .165])) * .85, p[:, 1] - 1.0, .02), .40 - p[:, 1], .01), (-.3, .35, -.3), (.3, 1.05, .3), .014); G = hang(G, pin, [hoop], frames=30, bend=8, stiffness=8, mass=.45, gap=.006)
    keep = lambda u, v, P: np.where((np.abs(u - .5) < .004) & (v > .30), -1, 1 - v - .003); return list(cloth('coat', G, by=.013, keep=keep, tris=1100, inner=260, weights=('mail',), gores=2, lining=.3, soften=2, outward=lambda v: v * [1, 0, 1], ripple=lambda u, v, P: (fbm(P, (9, 5, 9), 60, 3) - .5) * .008))
@H.part
def trunk():
    def f(p):
        a = M.sym(p); y = p[:, 1]; d = M.torso_c(p / V(1.06, 1, 1.06)); d = smin(d, limb(a, (.10, 1.47, -.012), (.215, 1.445, -.012), .070, .088), .04); d = d + .005 * np.sin(y * 58 + 2 * np.sin(polar(p) * 2)) * smooth(1.25, 1.05, y) - .010 * smooth(1.06, 1.03, y) * smooth(.97, 1.0, y)
        x = a[:, 0]; edge = np.interp(y, [1.10, 1.20, 1.34, 1.47], [.004, .040, .088, .104]); lap = smooth(.004, -.004, np.abs(x - edge - .022) - .022) * (p[:, 2] > 0) * smooth(1.08, 1.12, y) * smooth(1.52, 1.47, y); d = d - .010 * lap + .012 * smooth(.004, -.004, x - edge) * (p[:, 2] > 0) * smooth(1.08, 1.12, y); return smax(d, y - 1.53, .01) * .75
    v, m = biggest(*sculpt(f, (-.33, .90, -.24), (.33, 1.58, .24), .0042)); K = np.zeros((len(v), 4), np.float32); x, y = np.abs(v[:, 0]), v[:, 1]; edge = np.interp(y, [1.10, 1.20, 1.34, 1.47], [.004, .040, .088, .104]); K[:, 0] = smooth(.003, -.003, x - edge) * (v[:, 2] > 0) * smooth(1.10, 1.13, y); K[:, 1] = smooth(.006, .002, np.abs(x - edge)) * (v[:, 2] > 0); p = Piece(v, m, 'body', None, K, 900, .95); p.weights = ('trunk',); out = [p]
    def c(p):
        a = polar(p, .0); r = np.hypot(p[:, 0], (p[:, 2] - .004) * 1.06); y = p[:, 1]; d = smax(np.abs(r - np.interp(y, [1.49, 1.60], [.092, .080])) - .007, np.maximum(1.48 - y, y - 1.598 + .030 * smooth(.5, .1, np.abs(a))), .004); return np.minimum(d, smin(ball(p, (.024, 1.497, .118), (.026, .014, .012)), ball(p, (-.024, 1.497, .118), (.026, .014, .012)), .01)) * .85
    v, m = sculpt(c, (-.13, 1.46, -.13), (.13, 1.62, .15), .0036); K = np.zeros((len(v), 4), np.float32); K[:, 0] = (v[:, 2] > .100) & (v[:, 1] < 1.515); p = Piece(v, m, 'linen', None, K, 260, .9); p.weights = ('cowl',); out.append(p)
    def cc(p): a = polar(p, 0.0); r = np.hypot(p[:, 0], p[:, 2] * 1.05); y = p[:, 1] - .012 * np.cos(a); R = np.interp(y, [1.45, 1.52, 1.565], [.165, .125, .112]); return smax(np.abs(r - R) * .8 - .010, np.maximum(np.maximum(1.462 - y, y - 1.572), (.62 - np.abs(a)) * .12), .006) * .8
    v, m = biggest(*sculpt(cc, (-.20, 1.43, -.20), (.20, 1.61, .20), .004)); p = Piece(v, m, 'collar', None, None, 300, .8); p.weights = ('cowl',); out.append(p); return out
@H.part
def limbs():
    EL, WR, SH = M.EL, M.WR, M.SH; d1, d2 = norm(EL - SH), norm(WR - EL); L = M.limbs(); out = []
    for i, n, t, k in ((0, 'sleeve', 420, .75), (6, 'trousers', 200, .55), (8, 'boot', 300, .7)): p = L[i]; p.tag, p.tris, p.density = n, t, k; out += H.both(p)
    def fore(p): q = p - EL; t = q @ d2; r = np.linalg.norm(q - t[:, None] * d2, axis=1); d = np.maximum(np.maximum(r - np.interp(t, [-.04, .06, .15, .26], [.066, .060, .052, .050]) - .004 * np.sin(t * 80), -t - .04), t - .235); return np.minimum(d, smax(np.abs(r - .050) - .006, np.abs(t - .238) - .016, .004)) * .8
    v, m = biggest(*sculpt(fore, (.32, .95, -.12), (.62, 1.36, .15), .004)); K = np.zeros((len(v), 4), np.float32); K[:, 0] = smooth(.226, .230, (v - EL) @ d2); out += H.both(Piece(v, m, 'fore', ['foreL'], K, 200, .8)); out += H.both(H.fist('glove', 330))
    c = SH + (EL - SH) * .60
    def band(p): q = p - c; t = q @ d1; r = np.linalg.norm(q - t[:, None] * d1, axis=1); return smax(np.abs(r - .084) - .008 - .003 * np.sin(t * 200), np.abs(t + .006 * np.sin(q[:, 2] * 40)) - .036, .006) * .8
    v, m = biggest(*sculpt(band, c - .14, c + .14, .004)); out += H.both(Piece(v, m, 'linen', ['armL'], None, 150, .9)); return out
@H.part
def head():
    out = [H.face(nose=1.0, gaunt=1.3, tris=440, c=(0, 1.664, .040))]
    def hair(p):
        a = M.sym(p); th = np.arctan2(p[:, 0], -p[:, 2]); d = smin(ball(p, (0, 1.688, -.010), (.096, .112, .110)), limb(p, (0, 1.64, -.070), (0, 1.585, -.078), .058, .040), .04); d = smin(d, limb(a, (.076, 1.672, .030), (.076, 1.622, .040), .020, .012), .012); part = p[:, 0] - .034; front = .086 + .014 * np.cos(p[:, 0] * 22) - 1.1 * np.maximum(1.735 - p[:, 1], 0) * (np.abs(p[:, 0]) < .070); d = smax(d, p[:, 2] - front, .012); s = np.where(part > 0, np.arctan2(p[:, 2], p[:, 1] - 1.62), np.arctan2(p[:, 2] + .3 * part, p[:, 1] - 1.62)); return (d - .0050 * np.sin(s * 34 + part * 40) + .008 * np.exp(-(part / .005) ** 2) * smooth(1.72, 1.76, p[:, 1]) * smooth(-.08, -.02, p[:, 2])) * .75
    v, m = biggest(*sculpt(hair, (-.14, 1.50, -.16), (.14, 1.84, .12), .0034)); out.append(Piece(v, m, 'hair', ['head'], None, 560, 1.0)); return out
def paint(B, tags):
    s = Stuff(B, tags); mix = s.mix; ink = dict(dark=(.0028, .0031, .0050), base=(.0058, .0066, .0110), light=(.0100, .0115, .0185), crest=(.030, .035, .048)); white = dict(dark=(.13, .14, .155), light=(.31, .335, .37), dirt=.20)
    s.wool(('coat',), **ink, mud=0, dust=.35); s.wool(('body', 'sleeve', 'fore', 'collar', 'trousers'), **ink, dust=.35); s.wool(('coat_in',), **ink, dust=0); s.linen(('linen', 'glove'), **white)
    b = s.on('body'); p = s.P[b]; w, e = s.K[b, 0], s.K[b, 1]; c = np.broadcast_to(V(.27, .29, .32), p.shape) * (lerp(.25, 1.05, smooth(-.7, .3, s.mid[b])) * lerp(.8, 1.05, fbm(p, 14, 3)))[:, None]; tie = smooth(.004, .002, np.abs(p[:, 0]) - np.interp(p[:, 1], [1.12, 1.46], [.020, .012])); c = mix(c, V(.008, .009, .014), tie); s.col[b] = mix(mix(s.col[b], c, w), V(.002, .002, .003), e * .8)
    for y in (.0, .07): q = smooth(.0100, .0085, np.hypot(np.abs(p[:, 0]) - .050 - y * .1, p[:, 1] - 1.075 - y * -1.0)) * (p[:, 2] > 0); s.col[b] = mix(s.col[b], V(.10, .11, .125), q)
    b = s.on('fore'); w = s.K[b, 0]; s.col[b] = mix(s.col[b], V(.27, .29, .32), w); b = s.on('linen'); w = s.K[b, 0]; s.col[b] = mix(s.col[b], V(.008, .009, .014), w)
    s.leather(('boot',), (.0050, .0050, .0065), (.0120, .0120, .0150), (.050, .048, .048), .36, mud=.07); s.skin('face', (.235, .150, .110), pale=.95); s.hair('hair', (.0060, .0050, .0052), (.036, .030, .029)); s.rough[s.on('hair')] = .48; return s.done()
def loose(t, v): y = v[:, 1]; return .7 * smooth(.95, .45, y) if t == 'coat' else 0 * y
K_ = (.03, .032, .045); W_ = (.6, .62, .65)
if __name__ == '__main__': H.main(paint, {}, loose, dict(coat=K_, body=K_, collar=K_, sleeve=K_, fore=K_, trousers=K_, boot=(.03, .03, .03), linen=W_, glove=W_, face=(.45, .3, .22), hair=(.03, .025, .025)), size=1024)
