"""Faces that hold up from close by: the living ones of whoever is played, and of the four of the Late House.

    living(c, r, tris, ...)              a head for one of the six (tailor.py's bones): homefolk's face, cut off where a cap or a hat begins; (what makes the Piece, own)
    alive(s, b, own, tone_, ...)         its paint, for snowkin's Palette as well as for tailor's Stuff: blood, stubble, brows hair by hair, and eyes that somebody looks out of

A face gets far more room in the picture than its size asks for (ROOM): at the 4 mm a texel that cloth has, an eye is seven dots wide."""
import numpy as np
from hi import *
from body import mirrored, tone

ROOM = 3.3
WEATHERED = tone(0, (.022, .008, .006), .30, (.110, .046, .029), .55, (.225, .112, .070), .80, (.330, .185, .122), 1, (.45, .29, .21))
PALE = tone(0, (.024, .012, .011), .30, (.115, .060, .048), .55, (.240, .150, .118), .80, (.345, .235, .190), 1, (.46, .34, .285))
def living(c, r=.111, tris=900, tag='face', chin=6, **how):
    import homefolk as h
    R = h.rx(chin); at, f, own = h.face(c, R, r, ears=False, **how); C = V(*c); lo, hi_ = C - V(1.05, 1.10, .75) * r, C + V(1.05, 1.12, 1.30) * r
    def make(): v, m = biggest(*sculpt(lambda p: smax(f(p)[0], -.62 * r - (p - C)[:, 2], .01), lo, hi_, .0019)); return Piece(v, m, tag, ['head'], f(v.astype(np.float32))[1], tris, ROOM)
    return make, own

def alive(s, b, own, tone_=WEATHERED, eye=1.0, look=(0, -.22), iris=(.055, .060, .050), brow=(.030, .024, .020), thick=1.0, stubble=.6, beard=(.050, .046, .044), red=.75, lips=(.165, .050, .038), tired=.6, pale=0.0, whites=(.40, .355, .30)):
    p = s.P[b]; e, l, blood, lash = s.K[b].T; q = own(p); a = mirrored(q); X, Y, Z = a.T; ao = s.ao[b]; m_, f_, g_ = s.mid[b], (s.fine if hasattr(s, 'fine') else s.cv)[b], s.big[b]; front = smooth(-.1, .3, Z)
    deep = 1 - .75 * np.exp(-(((X - .31) / .30) ** 2 + ((Y - .04) / .22) ** 2)) * front          # the lids stand round the eye like spectacles if their creases are as dark as the others
    x = .56 + pale + (.30 * np.clip(m_, -1, 1) + .24 * np.clip(f_, -1, 1) + .10 * g_ - .34 * smooth(.75, .25, ao)) * deep + (fbm(p, 28, 3, 3) - .5) * .20 + (fbm(p, 9, 7, 2) - .5) * .16; c = tone_(x)
    # Three bands, as in every face: brow yellow, the middle red, the jaw grey.
    nose = smooth(.34, .10, np.linalg.norm((a - V(0, -.22, .92)) * V(1, .8, .8), axis=1)); mid_ = np.clip(blood * red + nose * red * .6 + .25 * smooth(.55, .75, fbm(p, 30, 17, 2)) * front, 0, 1); c = lerp(c, c * V(1.12, .72, .64), mid_[:, None]); c = lerp(c, c * V(1.03, 1.02, .82), (smooth(.22, .5, Y) * .5)[:, None])
    vein = smooth(.80, .93, ridge(p, (70, 70, 70), 5, 3)) * np.maximum(nose, blood); c = lerp(c, V(.20, .030, .024), (vein * .35)[:, None])
    under = np.exp(-(((X - .31) / .20) ** 2 + ((Y + .13) / .075) ** 2)) * front; socket = np.exp(-(((X - .30) / .24) ** 2 + ((Y - .05) / .17) ** 2)) * front; c = lerp(c, c * V(.62, .42, .46), (np.maximum(under * tired, socket * .45))[:, None])
    jaw = smooth(-.16, -.42, Y + .30 * np.maximum(X - .2, 0)) * smooth(-.35, .0, Z); lipzone = smooth(.27, .20, X) * smooth(-.44, -.47, Y) * smooth(-.63, -.60, Y); tash = smooth(-.33, -.38, Y) * smooth(-.50, -.46, Y) * smooth(.34, .22, X); hairy = np.maximum(jaw, tash) * (1 - lipzone) * stubble; c = lerp(c, c * V(.66, .70, .78), (hairy * .75)[:, None]); dots = smooth(.52, .70, noise(p, 560, 8)); c = lerp(c, V(*beard), (hairy * dots * .85)[:, None])
    c = lerp(c, np.tile(V(*lips), (len(p), 1)) * lerp(.55, 1.10, sat(x))[:, None], (sat(l * 2) * .80)[:, None]); gap = smooth(.55, .95, l); c = lerp(c, V(.016, .005, .0045), (gap * .94)[:, None])
    # Brows: a band that thins outwards, of hairs that lean outwards.
    t = sat((X - .10) / .42); line = .225 + .115 * np.sin(np.pi * (t * .72 + .12)) - .02; w = (.052 - .030 * t) * thick; st = fbm(np.stack([q[:, 0] * 9 + 7, (Y - X * np.where(t < .3, -.9, .35)) * 46, Z * 3], 1), 1.0, 4, 2); br = smooth(1.35, .55, np.abs(Y - line) / w + (st - .5) * 1.5) * smooth(.075, .13, X) * smooth(.60, .50, X) * smooth(.45, .6, Z); c = lerp(c, V(*brow) * lerp(.5, 1.7, st)[:, None], (br * .94)[:, None])
    # Lids: thinner skin, darker and warmer. From above they are what one sees of an eye, and pale ones look like spectacles.
    lids_ = smooth(1.50, 1.18, np.linalg.norm((a - V(.31, .035, .745)) / (.152 * eye), axis=1)) * front * (1 - smooth(.2, .4, e)); c = lerp(c, c * V(.50, .34, .30), (lids_ * .85)[:, None])
    # The eye: white that is not white, a dark ring, light in the lower half of the iris, and one spark that both have on the same side.
    ey = smooth(.2, .4, e); o = (a - V(.31, .035, .745)) / (.152 * eye); u = norm(o); gz = norm(V(look[0], look[1], 1)); g = u @ gz; cu = u - g[:, None] * gz; w_ = np.tile(V(*whites), (len(p), 1)); w_ = lerp(w_, V(.30, .085, .065), (smooth(.45, 1.0, np.abs(o[:, 0])) * .7)[:, None]); w_ *= lerp(.42, 1.0, smooth(.36, .02, o[:, 1]))[:, None]
    ring = smooth(.860, .885, g); fibre = .75 + .5 * fbm(np.stack([np.arctan2(cu[:, 1], cu[:, 0]) * 5, g * 6, 0 * g], 1), 1.0, 2, 2); ic = np.tile(V(*iris), (len(p), 1)) * (fibre * lerp(2.4, .8, smooth(-.35, .25, cu[:, 1] / .35)))[:, None]; ic = lerp(V(.008, .007, .007), ic, smooth(.885, .915, g)[:, None]); ic = lerp(ic, V(.0025, .0022, .0022), smooth(.962, .972, g)[:, None]); w_ = lerp(w_, ic, ring[:, None])
    z_ = norm(V(-.28, .20, .94)); so = np.stack([np.sign(q[:, 0]) * (np.abs(q[:, 0]) - .31), q[:, 1] - .035, q[:, 2] - .745], 1) / (.152 * eye); spark = smooth(.972, .982, norm(so) @ norm(z_ + V(0, look[1], 0) * .6)); w_ = lerp(w_, V(.95, .92, .86), (spark * .95)[:, None]); c = lerp(c, w_, ey[:, None])
    wet = smooth(.030, .010, np.abs(Y - (.035 - .085 * eye * .80 + 1.6 * (X - .31) ** 2))) * smooth(.22, .16, np.abs(X - .31)) * smooth(.62, .70, Z) * (1 - ey); c = lerp(c, V(.30, .110, .085), (wet * .6)[:, None]); c = lerp(c, V(.010, .007, .006), (np.clip(lash, 0, 1) * (1 - ey) * .62)[:, None])
    s.col[b] = c; oil = np.maximum(nose, smooth(.25, .45, Y) * front); r = .56 - .08 * oil + (fbm(p, 60, 4, 2) - .5) * .16; r = lerp(r, .40, sat(l * 2) * (1 - gap) * .8); r = lerp(r, .72, np.maximum(br, hairy * .4)); r = lerp(r, .22, wet); r = lerp(r, .74, lids_); s.rough[b] = lerp(r, .07, ey); s.thin[b] = .14 * (1 - ey)
    s.h[b] = ((fbm(p, 190, 5, 2) - .5) * .0009 + br * (st - .35) * .0022) * (1 - ey); return b
