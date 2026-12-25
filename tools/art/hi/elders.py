"""Four old faces: Hester, Harvey, Miss Allbright, Perrin (docs/LOOK.md, "Four who keep a light").

    F = Elder(c, r, pitch, roll, **shape)     a head round c, half as high as r, its chin up by pitch degrees
    F.field(p)                                the skin, in metres; F.own(p) a place in the head's own measure (eyes at y .04, chin at about -.9, crown at 1)
    F.at(x, y, z)                             the other way round
    F.paint(p, n, skin, ...)                  colour, roughness, height and how thin, for the painter of any body

Everything is a number in SHAPE, so four people are four rows and no two share a nose. What is drawn finer than a texel of the model (lines on a forehead, crow's feet) is in the
field as well, a millimetre or two deep, and comes out of the bake as light and shadow.  `python3 elders.py [hester ...]` shows them alone in half a minute."""
import math, os, sys
import numpy as np
from hi import *
from body import tone

SHAPE = dict(wide=1.0, jaw=1.0, long=1.0, chin=1.0, chinz=0.0, crown=1.0,      # the box of it
             brow=1.0, browz=0.0, browy=0.0, socket=1.0, frown=.5, sad=0.0,    # what shades the eyes; sad: the inner ends go up
             eye=1.0, open=1.0, slant=0.0, hood=.5, bag=.6,                    # slant < 0: the outer corner hangs
             nose=1.0, nlen=0.0, hump=0.0, tip=1.0, droop=0.0, bend=0.0,
             bone=1.0, hollow=.5, fat=.5, jowl=.3, fold=.7, down=.3,           # cheekbone, what lies under it, the fold from the nose, the one from the mouth
             lip=1.0, corner=0.0, gape=0.0, purse=0.0,
             lines=.6, crow=.5, dry=.5, ears=.92, look=(0, .10), crook=.02, seed=1)
EX, EY, EZ, ER = .305, .040, .672, .140

class Elder:
    def __init__(s, c, r, pitch=0, roll=0, yaw=0, **shape):
        s.c, s.r = V(*c), r; s.s = {**SHAPE, **shape}; a, b, y = -math.radians(pitch), math.radians(roll), math.radians(yaw); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Z = np.array([[math.cos(b), -math.sin(b), 0], [math.sin(b), math.cos(b), 0], [0, 0, 1]]); Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]]); s.R = (Y @ X @ Z).astype(np.float32)
    def own(s, p):
        q = ((np.asarray(p, np.float32) - s.c) @ s.R / s.r).astype(np.float32); k = s.s['crook']; f = smooth(-.1, .4, q[:, 2])
        if k: q = q.copy(); q[:, 0] += (k * 1.6 * (noise(q * V(.2, 1, .2), 1.7, s.s['seed']) - .5) + k * .25 * np.sin(q[:, 1] * 3 + s.s['seed'])) * f; q[:, 1] += k * .9 * q[:, 0] * f          # nobody is the same on both sides
        return q
    def at(s, x, y, z): return s.c + s.R @ (V(x, y, z) * s.r)
    def lids(s, m):
        """The two edges of the slit at m (one side): height above and below, and how far along, -1 at the nose to 1."""
        g = s.s; t = (m[:, 0] - EX) / (.168 * g['eye']); u = np.maximum(1 - t * t, 0); mid = EY + g['slant'] * .055 * t + .012 * t * t; up = mid + .070 * g['open'] * u ** .72 * (1 - .16 * t); lo = mid - .044 * u ** .85 * (1 + .18 * t); return up, lo, t
    def lines(s, q, m):
        """Creases, in the head's own measure, how deep."""
        g = s.s; X, Y, Z = m.T; front = smooth(.25, .55, Z); d = np.zeros(len(q), np.float32); w = noise(q, 4.0, 31 + g['seed']) - .5; n = noise(q, 9.0, 41 + g['seed'])
        for k in range(4): y0 = .375 + .098 * k + .030 * np.cos(X * 5.5) - .05 * g['sad'] * smooth(.35, 0, X) * -1 + .05 * w; d += .017 * (1 - .13 * k) * g['lines'] * np.exp(-((Y - y0) / .0145) ** 2) * smooth(.56, .30, X + .10 * n) * smooth(.12, .42, noise(np.stack([q[:, 0] * 2.2, 0 * Y + k * 7.7, 0 * Y], 1), 1.0, 5 + g['seed'])) * front
        for x0, dp in ((.060, 1.0), (.012, .35)): d += .020 * dp * g['frown'] * np.exp(-((X - x0 - .03 * (Y - .2) - .05 * w) / .015) ** 2) * smooth(.10, .17, Y) * smooth(.42, .24, Y + q[:, 0] * .5) * front
        a = np.arctan2(Y - EY + .01, np.maximum(X - .43, 1e-3)); rr = np.hypot(Y - EY + .01, X - .43); d += .0125 * g['crow'] * np.maximum(np.cos(a * 7.2 + 1.2 * w), 0) ** 5 * smooth(.055, .10, rr) * smooth(.30, .15, rr + .05 * n) * (X > .43) * smooth(1.25, .85, np.abs(a)) * smooth(.12, .30, Z)
        for k in range(3): x0 = .40 + .072 * k + .10 * np.sin((Y + .40) * 2.4); d += .0070 * g['dry'] * np.exp(-((X - x0 - .06 * w) / .013) ** 2) * smooth(.25, .6, noise(q, 5.0, 91 + k)) * smooth(-.17, -.27, Y) * smooth(-.66, -.50, Y) * smooth(.0, .30, Z)
        for k in range(2): y0 = -.105 - .045 * k - .35 * (X - .30) ** 2 + .05 * (X - .3); d += .0085 * g['bag'] * np.exp(-((Y - y0) / .010) ** 2) * smooth(.20, .13, np.abs(X - .31)) * front
        for k in range(5): d += .0085 * g['purse'] * np.exp(-((X - .025 - .045 * k) / .0085) ** 2) * (smooth(-.40, -.45, Y) * smooth(-.50, -.47, Y) + .7 * smooth(-.58, -.60, Y) * smooth(-.67, -.63, Y)) * front
        return d + .0050 * g['dry'] * (ridge(q, (9, 16, 9), 61 + g['seed'], 3) - .55) * front
    def shape(s, q):
        g = s.s; m = np.stack([np.sqrt(q[:, 0] ** 2 + 4e-5), q[:, 1], q[:, 2]], 1); w, L = g['wide'], g['long']; low = smooth(-.15, -.6, m[:, 1]); y = m[:, 1]; m[:, 1] = y / (1 + (L - 1) * low); q = np.stack([q[:, 0], m[:, 1], q[:, 2]], 1)
        d = ball(q, (0, .18, -.11), (.745 * w, .82 * g['crown'], .88)); d = smin(d, ball(q, (0, .33, .28), (.54 * w, .44 * g['crown'], .50)), .12); d = smin(d, ball(q, (0, -.24, .24), (.50 * w, .50, .53)), .12)
        d = smin(d, limb(m, (.60 * w, -.08, -.06), (.475 * g['jaw'], -.50, .08), .115, .125), .10); d = smin(d, limb(m, (.475 * g['jaw'], -.50, .08), (.13 * g['chin'], -.765, .50 + g['chinz']), .125, .105), .09); d = smin(d, ball(q, (0, -.765, .555 + g['chinz']), (.185 * g['chin'], .135, .150)), .07)
        d = smax(d, -ball(m, (.80 * w, .20, .44), (.17, .30, .34)), .14)                                                                             # temples
        d = smin(d, ball(q, (0, -.21, .525), (.41, .30, .285)), .10); d = smin(d, ball(q, (0, -.48, .585), (.28, .225, .235)), .10)                                                                               # what the teeth hold up
        d = smax(d, -(ball(m, (.535, -.40, .56), (.150, .24, .20)) + .15 * (1 - g['hollow']) + .015), .13)
        b = g['bone']; d = smin(d, limb(m, (.345, -.140, .610), (.60 * w, -.060, .28), .100 * b, .085 * b), .11)
        if g['fat']: d = smin(d, ball(m, (.285, -.265, .665), (.145, .165, .125) * V(1, 1, 1) * (.6 + .4 * g['fat'])), .07)
        if g['jowl']: d = smin(d, ball(m, (.335, -.640, .395), (.135, .135, .190) * V(1, 1, 1) * (.6 + .5 * g['jowl'])), .11)
        # brow, sockets
        bz, by, sd = g['browz'], g['browy'], g['sad'] * .055; r_ = g['brow']; d = smax(d, -ball(m, (.315, .045, .905), (.195, .115, .165)), .09); d = smin(d, limb(m, (.065, .195 + by + sd, .790 + bz), (.300, .235 + by, .765 + bz), .058 * r_, .062 * r_), .085); d = smin(d, limb(m, (.300, .235 + by, .765 + bz), (.515, .165 + by - sd * 1.4, .570 + bz * .5), .062 * r_, .046 * r_), .085)
        d = smin(d, ball(q, (0, .245 + by, .775 + bz * .8), (.10, .10, .075)), .05)
        # the nose: bone, gristle, two wings
        n, z = g['nose'], g['nlen']; bx = g['bend']; d = smin(d, limb(q, (0, .165, .775), (bx * .6, .01, .858 + g['hump'] * .5), .056, .058 * n), .075); d = smin(d, limb(q, (bx * .6, .01, .858 + g['hump'] * .5), (bx, -.185 - g['droop'], .925 + z), .058 * n, .072 * n), .085)
        if g['hump']: d = smin(d, ball(q, (bx * .7, .035, .872 + g['hump']), (.046, .075, .045)), .035)
        d = smin(d, limb(m, (.030, .06, .765), (.070 * n, -.175, .835 + z * .5), .045, .052 * n), .06); d = smin(d, ball(q, (bx, -.205 - g['droop'], .930 + z), V(.088, .078, .082) * n * g['tip']), .030); nq = m - V(0, 0, 0); d = smin(d, ball(nq, (.105 * n, -.235 - g['droop'] * .5, .845 + z * .55), V(.060, .060, .088) * n), .022); d = smin(d, limb(q, (bx, -.262 - g['droop'] * .8, .895 + z * .8), (0, -.315, .815), .026, .034), .03)
        d = smax(d, -limb(m, (.150 * n, -.165, .845 + z * .4), (.176 * n, -.265, .800 + z * .3), .010, .013), .022); d = smax(d, -limb(m, (.066 * n, -.200 - g['droop'], .955 + z), (.082 * n, -.285 - g['droop'] * .7, .925 + z * .7), .004, .006), .020)
        # eyes: a ball, two lids that go round it, the skin that hangs over the upper one, the bag under the lower
        k = g['eye']; e = ball(m, (EX, EY, EZ), ER * k); up, lo, t = s.lids(m)
        if g['bag']: h = g['bag']; d = smin(d, limb(m, (.185, -.070, .765), (.310, -.108, .765), .022 * h, .036 * h), .04); d = smin(d, limb(m, (.310, -.108, .765), (.445, -.060, .665), .036 * h, .020 * h), .04); d = smax(d, -limb(m, (.150, -.085, .835), (.330, -.190, .795), .009 * h, .011 * h), .055)
        sh = ball(m, (EX, EY + .004, EZ - .002), V(.170, .164, .160) * k); d = smin(d, sh, .045); d = smin(d, limb(m, (.150, up.mean() * 0 + .070, .760), (.300, .128, .800), .018, .020), .03)
        if g['hood']: h = g['hood']; d = smin(d, limb(m, (.185, .148 + sd * .5, .770), (.335, .160, .765), .028 * h + .010, .032 * h + .010), .035); d = smin(d, limb(m, (.335, .160, .765), (.480, .066 - sd - .02 * h, .640), .032 * h + .010, .030 * h + .008), .035)
        edge = np.maximum(np.maximum((m[:, 1] - up) * .9, (lo - m[:, 1]) * .9), np.maximum((np.abs(t) - 1) * .16, .60 - m[:, 2])); d = smax(d, -edge, .013); d = np.minimum(d, e)
        # folds
        f = g['fold']
        if f: d = smax(d, -limb(m, (.165 * n, -.205, .835), (.262, -.385, .790), .009 * f, .017 * f), .045 + .03 * f); d = smax(d, -limb(m, (.262, -.385, .790), (.300, -.560, .690), .017 * f, .008 * f), .045 + .02 * f)
        if g['down']: h = g['down']; d = smax(d, -limb(m, (.232, -.545 + g['corner'], .745), (.255, -.735, .610), .012 * h, .010 * h), .035 + .02 * h)
        # the mouth
        c_, l_, o = g['corner'], g['lip'], g['gape']; z0 = .800; d = smax(d, -limb(q, (0, -.350, .850), (0, -.440, .850), .012, .016), .025); d = smin(d, limb(m, (.030, -.476, z0 + .010), (.115, -.478, z0 - .006), .028 * l_, .026 * l_), .022); d = smin(d, limb(m, (.115, -.478, z0 - .006), (.230, -.516 + c_, z0 - .108), .026 * l_, .012 * l_), .022)
        d = smin(d, limb(m, (.0, -.578 - o, z0 - .004), (.110, -.570 - o, z0 - .026), .036 * l_, .032 * l_), .026); d = smin(d, limb(m, (.110, -.570 - o, z0 - .026), (.225, -.524 + c_, z0 - .108), .032 * l_, .012 * l_), .024)
        cut = np.minimum(limb(m, (.0, -.523 - o * .5, z0 + .046), (.125, -.522 - o * .5, z0 + .020), .010 + o * .7, .009 + o * .6), limb(m, (.125, -.522 - o * .5, z0 + .020), (.250, -.520 + c_ * 1.2, z0 - .085), .009 + o * .6, .010)); d = smax(d, -cut, .016)
        d = smax(d, -ball(q, (0, -.658 - o, .800 + g['chinz'] * .5), (.130, .030, .060)), .050); d = smin(d, ball(m, (.262, -.525 + c_, .640), (.050, .060, .060)), .06)
        # ears
        if g['ears']:
            E = g['ears']; u = (m - V(.735 * w, -.02, -.09)) @ np.array([[.88, 0, -.47], [0, 1, 0], [.47, 0, .88]], np.float32).T / E; o_ = ball(u, (.03, 0, 0), (.052, .235, .150)); o_ = smax(o_, -ball(u, (.085, .015, .020), (.052, .175, .100)), .02); o_ = smin(o_, ball(u, (.045, -.02, .015), (.030, .080, .040)), .03); o_ = smin(o_, ball(u, (.03, -.20, .035), (.040, .065, .055)), .02); d = smin(d, o_ * E, .025)
        return d, m, cut, edge
    def field(s, p):
        q = s.own(p); near = np.abs(q).max(1) < 1.6
        if not near.any(): return (np.linalg.norm(q, axis=1) - 1) * s.r * .8
        d, m, _, _ = s.shape(q); up, lo, t = s.lids(m); off = np.where((np.abs(t) < 1.05) & (m[:, 1] < up + .02) & (m[:, 1] > lo - .012) & (m[:, 2] > .62), 0, 1); return (d + s.lines(q, m) * off) * s.r * .82
    # ---------------------------------------------------------------------------------------- paint
    def skin(s, p, n, ao=None, **k): t, w = WEAR[s.name]; return s.paint(p, n, t, ao=ao, **{**w, **k})
    def paint(s, p, n, tone_, field=None, blood=.6, bloody=(1.10, .62, .52), cold=0.0, coldc=(.62, .82, .92), tired=.7, tiredc=(.52, .40, .46), iris=(.075, .085, .080), whites=(.42, .385, .33), brow=(.05, .045, .04), browd=1.0, browh=1.0, lips=(.150, .062, .050), lipd=.75, stubble=0.0, beard=(.20, .19, .175), spots=.4, light=0.0, contrast=1.0, veins=.3, spark=1.0, rim=(.30, .095, .070), lash=.6, lidc=(.66, .50, .46), rough=.52, ao=None):
        g = s.s; q = s.own(p); d, m, cut, edge = s.shape(q); X, Y, Z = m.T; front = smooth(.0, .4, Z); f = field or s.field; sd = g['seed'] * 7
        nm = np.asarray(n, np.float32); rel = lambda h: np.clip(f(p + nm * h * s.r) / (h * s.r * .82) - 1, -1, 1); a, b = rel(.030), rel(.11)                                       # under 0: a crease, over 0: an edge; at two widths
        form = np.clip(a * 1.25 + .0, -1, .5) * .30 + np.clip(b * 1.0, -1, .6) * .34; q3 = np.asarray(p, np.float32) / s.r; blot = fbm(q3, 2.6, 7 + sd, 3) - .5; fine = fbm(q3, 11, 3 + sd, 3) - .5
        x = .56 + light + form * contrast + blot * .24 + fine * .16
        if ao is not None: x = x - .30 * smooth(.75, .25, ao)
        c = tone_(x)
        # Three bands: the forehead yellow, the middle red, the jaw grey. And what has happened to it since.
        nos = np.exp(-(np.linalg.norm((m - V(0, -.20, .93)) * V(1, .8, .8), axis=1) / .20) ** 2); chk = np.exp(-(((X - .40) / .19) ** 2 + ((Y + .21) / .14) ** 2)) * front; ear = smooth(.62, .74, X / g['wide']) * smooth(.32, .20, np.abs(Y + .02)) * (Z < .25); red = sat((nos * .9 + chk + ear * .8) * (.62 + 1.2 * (fbm(q3, 7, 19 + sd, 3) - .30))) * blood; c = lerp(c, c * V(*bloody), red[:, None])
        c = lerp(c, c * V(1.05, 1.0, .80), (smooth(.26, .5, Y) * .45)[:, None]); c = lerp(c, c * V(.84, .92, .98), (smooth(-.42, -.62, Y) * .45 * front)[:, None])
        if cold: c = lerp(c, c * V(*coldc), (cold * smooth(.35, .70, fbm(q3, 3.4, 23 + sd, 3) + .25 * (1 - red)))[:, None])
        v = ridge(q3, (7, 5, 7), 5 + sd, 3); vb = smooth(.80, .93, v); c = lerp(c, c * V(.60, .74, .86), (vb * veins * smooth(.40, .60, X) * smooth(.0, .25, Y))[:, None]); cap = smooth(.84, .94, ridge(q3, 13, 9 + sd, 2)); c = lerp(c, V(.17, .034, .028), (cap * np.maximum(nos, chk) * veins * .55)[:, None])
        sp = smooth(.60, .68, fbm(q3, 8, 71 + sd, 3)) * smooth(.40, .62, noise(q3, 3.0, 73 + sd)); c = lerp(c, c * V(.62, .50, .42), (sp * spots * smooth(-.3, .2, Y))[:, None])
        sock = np.exp(-(((X - EX) / .235) ** 2 + ((Y - .045) / .150) ** 2)) * front; under = np.exp(-(((X - .30) / .165) ** 2 + ((Y + .100) / .052) ** 2)) * front; inner = np.exp(-(((X - .135) / .06) ** 2 + ((Y - .02) / .09) ** 2)) * front; c = lerp(c, c * V(*tiredc), (sat(sock * .55 + under * .75 + inner * .5) * tired)[:, None])
        up, lo, t = s.lids(m); on = (np.abs(t) < 1) & (Y < up) & (Y > lo) & (Z > .62); lidz = np.exp(-(np.maximum(Y - up, 0) / .035) ** 2) * (Y >= up) * smooth(1.25, .95, np.abs(t)) * (Z > .60); c = lerp(c, c * V(*lidc), (lidz * .75)[:, None])
        rm = (np.exp(-((Y - lo + .010) / .011) ** 2) + .6 * np.exp(-((Y - up - .006) / .008) ** 2)) * smooth(1.12, .90, np.abs(t)) * ~on * (Z > .60); c = lerp(c, V(*rim), (sat(rm) * .75)[:, None])
        # Mouth.
        cy = g['corner']; lipz = np.minimum(np.minimum(limb(m, (0, -.476, .815), (.115, -.478, .80), .034 * g['lip'], .031 * g['lip']), limb(m, (.115, -.478, .80), (.235, -.518 + cy, .695), .031 * g['lip'], .010)), np.minimum(limb(m, (0, -.578 - g['gape'], .80), (.110, -.570 - g['gape'], .78), .040 * g['lip'], .036 * g['lip']), limb(m, (.110, -.570 - g['gape'], .78), (.228, -.522 + cy, .695), .036 * g['lip'], .010))); lz = smooth(.014, -.010, lipz) * smooth(-.0, .5, Z); c = lerp(c, np.tile(V(*lips), (len(p), 1)) * lerp(.55, 1.35, sat(x))[:, None], (lz * lipd)[:, None]); slit = smooth(.012, -.002, cut) * (Z > .55); c = lerp(c, V(.012, .005, .005), (slit * .90)[:, None])
        nst = smooth(.012, -.006, ball(m, (.052 * g['nose'], -.300 - g['droop'] * .6, .880 + g['nlen'] * .7), (.036, .026, .050))); c = lerp(c, V(.020, .008, .007), (nst * .9)[:, None])
        jaw = smooth(-.30, -.50, Y + .35 * np.maximum(X - .3, 0)) * smooth(-.25, .15, Z); tash = smooth(-.345, -.375, Y) * smooth(-.52, -.47, Y) * smooth(.30, .20, X) * front; hr = np.maximum(jaw, tash) * (1 - lz) * stubble; c = lerp(c, c * V(.74, .78, .84), (hr * .6)[:, None]); st = smooth(.55, .72, noise(q3 * V(1, .55, 1), 62, 8 + sd)); c = lerp(c, V(*beard), (hr * st * .75)[:, None])
        # Brows, hair by hair.
        sd_ = g['sad'] * .055; u = sat((X - .085) / .44); line = lerp(.215 + g['browy'] + sd_, .185 + g['browy'] - sd_ * 1.2, u) + .042 * np.sin(np.pi * u) ; wd = (.046 - .026 * u) * browh; hairs = fbm(np.stack([X * 13 + 5, (Y - X * lerp(1.1, -.25, sat(u * 2.2))) * 60, q[:, 0] * 0 + np.sign(q[:, 0])], 1), 1.0, 4 + sd, 2); br = smooth(1.35, .45, np.abs(Y - line) / wd + (hairs - .5) * 2.0) * smooth(.060, .12, X) * smooth(.56, .46, X) * smooth(.40, .55, Z) * browd; c = lerp(c, V(*brow) * lerp(.45, 1.7, hairs)[:, None], (br * .92)[:, None])
        # An eye that has been looking for eleven years: yellow white, red in the corners, a dark ring, one spark.
        o = (m - V(EX, EY, EZ)) / (ER * g['eye']); e = norm(o); sx = np.sign(q[:, 0]); lx, ly = g['look']; gz = norm(np.stack([sx * lx, 0 * sx + ly, 1 + 0 * sx], 1)); k = (e * gz).sum(1); cu = e - k[:, None] * gz; W = np.tile(V(*whites), (len(p), 1)); W = lerp(W, V(.26, .070, .052), (smooth(.40, .95, np.abs(t)) * .75)[:, None]); W = lerp(W, V(.28, .060, .050), (smooth(.80, .92, ridge(q3, 26, 13 + sd, 2)) * smooth(.95, .75, k) * .35)[:, None]); W = W * lerp(.38, 1.0, smooth(.004, .062, up - Y))[:, None]
        ir = smooth(.862, .884, k); fib = .72 + .56 * fbm(np.stack([np.arctan2(cu[:, 1], cu[:, 0]) * 5, k * 6, 0 * k], 1), 1.0, 2, 2); I = np.tile(V(*iris), (len(p), 1)) * (fib * lerp(2.3, .75, smooth(-.35, .25, cu[:, 1] / .4)))[:, None]; I = lerp(V(.006, .006, .007), I, smooth(.884, .915, k)[:, None]); I = lerp(I, V(.0022, .0020, .0020), smooth(.966, .976, k)[:, None]); W = lerp(W, I, ir[:, None])
        z_ = norm(V(-.24, .30 + ly, .92)); ws = np.stack([sx * o[:, 0], o[:, 1], o[:, 2]], 1); sk = smooth(.974, .984, norm(ws) @ z_) * spark; W = lerp(W, V(.92, .90, .86), (sk * .95)[:, None]); W = W * lerp(.6, 1, smooth(1.02, .80, np.abs(t)))[:, None]; ey = on.astype(np.float32); c = lerp(c, W, ey[:, None])
        c = lerp(c, V(.012, .009, .008), (np.exp(-((Y - up - .001) / .0075) ** 2) * smooth(1.05, .9, np.abs(t)) * (Z > .60) * lash)[:, None])
        oil = np.maximum(nos, smooth(.30, .5, Y) * smooth(.4, .1, X) * front); R = rough - .10 * oil + fine * .20; R = lerp(R, .36, lz * (1 - slit) * .7); R = lerp(R, .80, np.maximum(br, hr * .5)); R = lerp(R, .24, sat(rm)); R = lerp(R, .07, ey); H = (fbm(q3, 34, 5 + sd, 2) - .5) * .0011 + br * (hairs - .35) * .0024 + hr * st * .0007; return c, np.clip(R, .06, .95), H * (1 - ey), .13 * (1 - ey), dict(eye=ey, lip=lz, brow=br, own=q, m=m, a=a, b=b, x=x)

SKIN = dict(
    hester=dict(wide=1.0, jaw=1.08, long=1.02, chin=1.02, chinz=.02, brow=.98, browz=.008, browy=-.010, frown=1.0, sad=.85, eye=.98, open=.88, slant=-.35, hood=.75, bag=.95, nose=1.02, nlen=.0, hump=.012, tip=.95, droop=.01, bend=.018, bone=1.10, hollow=.72, fat=.40, jowl=.35, fold=.85, down=.95, lip=1.0, corner=-.026, lines=.75, crow=.55, dry=.75, look=(.03, .16), seed=2),
    harvey=dict(wide=1.10, jaw=1.22, long=1.05, chin=1.25, brow=1.35, browz=.030, browy=-.015, frown=.7, sad=.45, eye=.96, open=.86, slant=-.65, hood=1.0, bag=1.15, nose=1.42, nlen=.045, hump=.02, tip=1.10, droop=.03, bend=-.02, bone=1.10, hollow=.45, fat=.9, jowl=.95, fold=1.25, down=.8, lip=.95, corner=-.012, lines=1.15, crow=1.1, dry=1.0, ears=1.10, look=(0, .12), crook=.028, seed=5),
    allbright=dict(wide=.90, jaw=.86, long=.99, chin=.84, chinz=.035, brow=.72, browz=-.012, browy=.030, frown=.2, sad=.15, eye=1.03, open=1.10, slant=-.10, hood=.55, bag=.6, nose=.86, nlen=.050, hump=.024, tip=.86, droop=.024, bone=.98, hollow=.75, fat=.22, jowl=.25, fold=.75, down=.85, lip=.60, corner=.010, purse=.45, lines=.85, crow=1.0, dry=1.2, ears=.95, look=(0, .14), crook=.012, seed=8),
    perrin=dict(wide=.96, jaw=.94, long=1.07, chin=.98, brow=.95, browy=.020, frown=.15, sad=.65, eye=.96, open=.86, slant=-.45, hood=.8, bag=.9, nose=1.16, nlen=.050, hump=.0, tip=1.12, droop=-.012, bone=1.05, hollow=.55, fat=.80, jowl=.45, fold=1.1, down=.35, lip=.85, corner=.034, lines=.8, crow=1.5, dry=.9, ears=1.02, look=(.02, .14), crook=.02, seed=11))

def of(name, c, r, pitch=0, roll=0, yaw=0): F = Elder(c, r, pitch, roll, yaw, **SKIN[name]); F.name = name; return F
def halves(p, F, face, rest, front=lambda q: (q[:, 2] > .22 - .20 * smooth(-.5, -.8, q[:, 1])) & (q[:, 1] < .56) & (q[:, 1] > -1.02) & (np.abs(q[:, 0]) < .66)):
    """The face gets far more room in the picture than the back of a head under a hat: one skin, lowered once, in two pieces: `head` and `skull`."""
    a, b = fewer(p.v, p.f, p.tris); m = front(F.own(a[b].mean(1))); out = []
    for t, on, dens in (('head', m, face), ('skull', ~m, rest)):
        q = Piece(p.v, p.f, t, p.bones, p.mask, p.tris, dens); u, k = np.unique(b[on], return_inverse=True); q.low = (a[u], k.reshape(-1, 3)); q.weights = p.weights; q.charts = 1 if t == 'head' else 7; out.append(q)
    return out
def jaw(F, v):
    """How much of a corner hangs on the jaw: from the lower lip down, and nothing behind the corner of the mouth."""
    q = F.own(v); return smooth(-.525, -.60, q[:, 1] + .45 * np.maximum(.45 - q[:, 2], 0)) * smooth(.05, .30, q[:, 2])

COLD = lambda x: tone(0, (.031, .026, .022), .30, (.147, .129, .104), .55, (.367, .312, .241), .80, (.546, .475, .372), 1, (.660, .647, .521))(x)
SUN = lambda x: tone(0, (.031, .012, .007), .30, (.138, .061, .029), .55, (.297, .151, .075), .80, (.469, .271, .144), 1, (.656, .419, .239))(x)
CHALKY = lambda x: tone(0, (.032, .021, .015), .30, (.139, .099, .067), .55, (.300, .234, .169), .80, (.430, .356, .268), 1, (.528, .477, .376))(x)
FROST = lambda x: tone(0, (.041, .021, .017), .30, (.180, .112, .079), .55, (.392, .278, .203), .80, (.579, .452, .352), 1, (.660, .660, .572))(x)
WEAR = dict(hester=(COLD, dict(blood=.55, bloody=(1.05, .60, .56), cold=.40, tired=1.0, tiredc=(.62, .34, .36), iris=(.050, .075, .080), whites=(.38, .35, .30), brow=(.040, .040, .036), browh=1.0, lips=(.120, .070, .068), spots=.25, veins=.6, rim=(.34, .075, .060))),
            harvey=(SUN, dict(blood=.60, tired=.5, iris=(.040, .060, .085), brow=(.21, .19, .155), browh=1.7, lips=(.130, .050, .036), stubble=.9, beard=(.33, .31, .27), spots=.9, veins=.8)),
            allbright=(CHALKY, dict(contrast=1.35, blood=.50, tired=.65, iris=(.045, .070, .105), brow=(.30, .29, .28), browh=.62, browd=.8, lips=(.190, .085, .070), lipd=.65, spots=.7, veins=.5)),
            perrin=(FROST, dict(blood=1.0, bloody=(1.16, .50, .42), tired=.65, iris=(.060, .042, .024), brow=(.24, .235, .22), browh=1.5, lips=(.165, .062, .050), stubble=.55, beard=(.34, .33, .31), spots=.4, veins=.9)))
def worn(n, F, p, nn, f): t, k = WEAR[n]; return F.paint(p, nn, t, f, **k)[0]

def show(names, path, step=.0095, size=(430, 520), views=((0, 27), (32, 27), (0, 0)), spp=16, colour=None):
    """Alone, from the game's height (52 degrees, less the 25 their chins are up) and level, with whatever each has for a skin."""
    import posed; from PIL import Image; rows = []
    for n in names:
        F = Elder((0, 0, 0), 1.0, **SKIN[n]); f = lambda p: smin(F.field(p), limb(p, (0, -.5, -.05), (0, -1.6, -.28), .40 * F.s['jaw'] ** .5, .44) * .82, .08); v, t = biggest(*sculpt(f, (-1.05, -1.5, -1.15), (1.05, 1.15, 1.2), step)); p = v.astype(np.float32); c = np.full((len(v), 3), .32); b, sc, cam, key, rim = posed.scene(*size, spp)
        if colour: c = colour(n, F, p, vnormals(v, t).astype(np.float32), f)
        posed.coloured(b, v, t, c, rough=.5); key.data.energy, rim.data.energy = 420, 200; key.data.color, rim.data.color = (1, .84, .66), (.55, .70, 1); tiles = []
        for a, tilt in views: posed.aim(cam, key, rim, a, tilt, (0, -.02, .1), 2.15); key.location *= 1.0; sc.render.filepath = path + '.t.png'; b.ops.render.render(write_still=True); tiles.append(np.asarray(Image.open(path + '.t.png').convert('RGB')))
        rows.append(np.hstack(tiles)); print(n, len(t), flush=True)
    Image.fromarray(np.vstack(rows)).save(path); print(path)
if __name__ == '__main__': show([a for a in sys.argv[1:] if a in SKIN] or list(SKIN), '/tmp/elders.png', colour=None if 'grey' in sys.argv else worn)
