"""The second two dozen of cherished things, and the four things each of six people left (docs/NIGHTS.md, 7).

Each function builds one object; the comment is the line it has to show. What is cherished has a little fire about it. What belonged to
somebody carries their token, always in the same corner: a disc in their colour with one thing on it."""
from bidder import hat as tall_hat
from keepsakes import RX, bail, band, bell, buttons, cage, coat, collar, keepsake, pin, roof, shaft
from lib import *
from ringer import bell_metal, big_bell
from sexton import spade
from teller import bee, honey, key, skep
from wearables import boot, bow, cowl, edge, fastener, glove, laces, mitten, pair, seams


def enamel(name, rgb, k=0.12):
    return mat('enamel_' + name, rgb, 0.3, vary=0.08, bump=0.04, coat=0.7, emit=rgb, emit_k=k, ao=0.3)


def token(who, pitch=12.0, x=0.72, z=-0.72, r=0.34):
    """Whose it was. It faces the viewer whatever the thing behind it does."""
    xf = R(-pitch, 'X') @ T(x, -1.5, z) @ S(r)
    face = {'voss': (0.03, 0.075, 0.26), 'wroe': (0.78, 0.68, 0.48), 'slate': (0.05, 0.15, 0.035), 'thorpe': (0.5, 0.035, 0.02), 'tasker': (0.62, 0.2, 0.03), 'pellow': (0.82, 0.82, 0.8), 'tallis': (0.06, 0.2, 0.24)}[who]
    f, pale, dark = enamel(who, face), enamel('pale', (0.9, 0.8, 0.58), 0.35), ink()
    lathe([(0.001, -0.06), (0.98, -0.06), (0.98, 0.06), (0.001, 0.06)], f, xf=xf @ R(90, 'X'), sharp=30)
    ring(0.97, 0.115, brass(), xf=xf @ R(90, 'X'), n=60)
    q = xf @ T(0, -0.1, 0)
    if who == 'voss':      # the moon she walked home by
        a = [(0.58 * math.cos(t), 0.58 * math.sin(t)) for t in np.linspace(math.radians(62), math.radians(298), 30)]
        b = [(0.23 + 0.47 * math.cos(t), 0.47 * math.sin(t)) for t in np.linspace(math.radians(285), math.radians(75), 26)]
        plate(a + b, 0.08, pale, xf=q @ R(18), bevel=0.02)
    elif who == 'wroe':    # the news
        box(1.0, 0.06, 0.2, dark, xf=q @ T(0, 0, 0.36), bevel=0.01)
        for z_, w in ((0.06, 1.2), (-0.17, 1.2), (-0.4, 0.8)):
            box(w, 0.06, 0.1, dark, xf=q @ T(0, 0, z_), bevel=0.01)
    elif who == 'slate':   # beans
        gr = enamel('pod', (0.3, 0.5, 0.1), 0.25)
        tube([(-0.6, 0, 0.36), (-0.36, 0, -0.06), (0.06, 0, -0.32), (0.6, 0, -0.28)], [0.03, 0.25, 0.27, 0.03], gr, xf=q, n=30, flat=0.35)
        for t, u in ((-0.36, 0.0), (-0.07, -0.21), (0.25, -0.3)):
            ball(0.15, pale, xf=q @ T(t, -0.12, u), sy=0.5, seg=16)
    elif who == 'thorpe':  # soup, and it is hot
        plate([(-0.58, 0.02), (0.58, 0.02), (0.44, -0.34), (0.2, -0.52), (-0.2, -0.52), (-0.44, -0.34)], 0.08, pale, xf=q, bevel=0.02)
        for s in (-0.26, 0.06, 0.38):
            tube([(s, 0, 0.14), (s - 0.1, 0, 0.3), (s + 0.04, 0, 0.44), (s - 0.05, 0, 0.62)], [0.02, 0.065, 0.065, 0.02], pale, xf=q, n=20, seg=8)
    elif who == 'tasker':  # early
        sun = enamel('sun', (1.0, 0.72, 0.2), 0.7)
        plate([(0.36 * math.cos(t), 0.36 * math.sin(t)) for t in np.linspace(0, PI, 24)], 0.08, sun, xf=q @ T(0, 0, -0.2), bevel=0.015)
        for i in range(5):
            tube([(0.48, 0, 0), (0.74, 0, 0)], [0.07, 0.03], sun, xf=q @ T(0, 0, -0.2) @ R(-18 - i * 36), n=4, seg=8)
        box(1.5, 0.06, 0.1, dark, xf=q @ T(0, 0, -0.27), bevel=0.01)
    elif who == 'tallis':  # the boat, on the way over
        plate([(-0.66, 0.02), (0.66, 0.02), (0.46, -0.28), (-0.46, -0.28)], 0.08, pale, xf=q, bevel=0.02)
        tube([(0.1, 0, 0.0), (0.1, 0, 0.6)], 0.045, pale, xf=q, n=4, seg=8)
        ball(0.13, enamel('sun', (1.0, 0.72, 0.2), 0.7), xf=q @ T(0.1, -0.02, 0.62), seg=14)
        for z_ in (-0.44, -0.6):
            tube([(-0.6, 0, z_), (-0.3, 0, z_ + 0.09), (0, 0, z_), (0.3, 0, z_ + 0.09), (0.6, 0, z_)], 0.045, pale, xf=q, n=30, seg=8)
    else:                  # a good plate
        blue = enamel('china', (0.05, 0.13, 0.42), 0.2)
        ring(0.68, 0.07, blue, xf=q @ R(90, 'X'), n=50, seg=10)
        for i in range(5):
            ball(0.13, blue, xf=q @ R(i * 72) @ T(0, 0, 0.2), sy=0.4, seg=14)
        ball(0.09, enamel('sun', (1.0, 0.72, 0.2), 0.7), xf=q @ T(0, -0.04, 0), seg=12)


def of(who):
    """A keepsake with its owner's token on it."""
    def wrap(f):
        def build():
            o = f() or {}
            token(who, o.get('pitch', 12.0))
            return o
        build.__name__ = f.__name__
        keepsake(build)
        return f
    return wrap


def peg_line(z=0.86, sag=0.06):
    tube([(-1.12, 0.05, z + sag), (0, 0.05, z - sag), (1.12, 0.05, z + sag)], 0.022, bone(), n=30, seg=8)


def apron(m, xf=None, w=0.52, hem=-0.98, top=0.8, bib=0.3, wave=0.05, seed=1, pocket=None):
    """A bib apron hanging flat, in soft folds."""
    xf = xf if xf is not None else Matrix()
    g = rng(seed)
    ph = g.uniform(0, 6.3, 3)
    v, nv, nu = [], 60, 60
    for i in range(nv):
        q = i / (nv - 1)
        z = top + (hem - top) * q
        half = float(np.interp(z, [hem, 0.1, 0.24, top], [w * 1.22, w, bib * 1.02, bib]))
        for j in range(nu):
            s = j / (nu - 1) * 2 - 1
            amp = wave * (0.15 + q) * 1.2
            v.append((s * half * (1 + 0.02 * math.sin(9 * q)), -amp * (math.sin(s * 7 + ph[0]) + 0.5 * math.sin(s * 13 + ph[1])) - 0.08 * (1 - s * s), z - 0.035 * abs(math.sin(s * 3.5 + ph[2])) * q))
    mesh(v, grid_faces(nv, nu, False), m, smooth=180, solid=0.03, xf=xf)
    if pocket:
        plate([(-0.26, -0.16), (0.26, -0.16), (0.27, 0.16), (-0.27, 0.16)], 0.04, pocket, xf=xf @ T(0, -0.19, -0.28) @ R(-4, 'X'), bevel=0.014)
        stitch([(-0.24, -0.235, -0.16), (0, -0.24, -0.16), (0.24, -0.235, -0.16)], cloth('apronstitch', (0.35, 0.28, 0.2)), n=9, r=0.012, xf=xf)


# ------------------------------------------------------------------ cherished: for everybody

@keepsake
def pym_apron():  # Asked no questions. Wrung things out hard.
    c = cloth('wash', (0.74, 0.7, 0.62), bump=0.25, vary=0.1)
    peg_line()
    apron(c, wave=0.085, seed=4, pocket=c)
    wd = ash()
    for x in (-0.24, 0.24):
        box(0.075, 0.16, 0.3, wd, xf=T(x, -0.06, 0.84) @ R(4 if x < 0 else -5), bevel=0.02)
    for s in (-1, 1):   # the strings are still going
        tube([(s * 0.5, -0.04, 0.1), (s * 0.74, -0.1, 0.24), (s * 0.86, -0.12, 0.02), (s * 1.08, -0.1, 0.12)], [0.04, 0.045, 0.045, 0.02], c, n=40, flat=0.4)
    b = mat('suds', (0.7, 0.8, 0.95), 0.05, vary=0, bump=0, coat=1, emit=(0.45, 0.65, 1.0), emit_k=0.35)
    for x, z, r in ((-0.86, -0.72, 0.13), (-0.68, -0.94, 0.17), (-0.95, -0.98, 0.09), (0.76, -0.62, 0.1), (0.86, -0.9, 0.16), (0.66, -1.02, 0.08), (-0.78, -0.4, 0.06), (0.92, -0.38, 0.055)):
        ball(r, b, xf=T(x, -0.35, z), seg=20)
    flame(0.2, T(0.9, -0.62, -0.78), light=8)
    point((0, 0.5, -0.4), 40)
    return dict(pitch=8)


@keepsake
def holloway_blanket():  # It faced the road with him, eleven winters.
    w = oak()
    for x in (-0.52, 0.52):
        tube([(x, 0.3, -1.05), (x, 0.3, -0.2), (x * 1.04, 0.4, 1.02)], [0.05, 0.06, 0.05], w, n=20)
        ball(0.075, w, xf=T(x * 1.04, 0.4, 1.05), seg=16)
        tube([(x, -0.5, -1.05), (x, -0.5, -0.22)], 0.055, w, n=8)
    box(1.24, 0.95, 0.09, w, xf=T(0, -0.1, -0.2), bevel=0.03)
    for y in (-0.5, 0.3):
        tube([(-0.52, y, -0.7), (0.52, y, -0.7)], 0.035, w, n=6)
    # the blanket: over the back, over the seat, and down
    path = [(0.56, 0.3), (0.46, 0.98), (0.34, 1.0), (0.2, 0.45), (0.12, 0.0), (-0.1, -0.1), (-0.42, -0.11), (-0.6, -0.2), (-0.66, -0.52), (-0.64, -0.86)]
    p = smooth_path([(0, a, b) for a, b in path], 70)
    c, d, r = cloth('plaid', (0.36, 0.1, 0.055), bump=1.0, bump_scale=26), cloth('plaid2', (0.6, 0.48, 0.3), bump=1.0, bump_scale=26), cloth('plaid3', (0.07, 0.1, 0.12), bump=1.0, bump_scale=26)
    wide = [-0.47, -0.33, -0.27, -0.06, 0.06, 0.27, 0.33, 0.47]
    for a, b, m in zip(wide, wide[1:], (c, d, c, r, c, d, c)):
        v = [(a + (b - a) * j / 4, q[1] - 0.025 * math.sin((a + (b - a) * j / 4) * 9 + i * 0.12) * (i / 70), q[2]) for i, q in enumerate(p) for j in range(5)]
        mesh(v, grid_faces(70, 5, False), m, smooth=180, solid=0.055)
    for i in (16, 33, 50, 60):
        tube([(-0.48, p[i][1] - 0.035, p[i][2] + 0.03), (0, p[i][1] - 0.04, p[i][2] + 0.03), (0.48, p[i][1] - 0.035, p[i][2] + 0.03)], 0.026, d if i % 2 else r, n=16, seg=8)
    for i in range(15):
        x = -0.45 + i * 0.064
        tube([(x, -0.64, -0.84), (x + 0.01, -0.66, -1.0)], [0.02, 0.026], d, n=5, seg=8)
    candle(0.24, 0.1, xf=T(0.78, -0.5, -1.05), seed=2)
    flame(0.32, T(0.78, -0.5, -0.78), light=22)
    return dict(pitch=16, span=3.1)


@keepsake
def skerry_lamp():  # She held it up until the cart was out of sight.
    w = mat('gate', (0.24, 0.17, 0.11), 0.8, vary=0.45, scale=6, bump=0.7, bump_scale=16)
    box(0.22, 0.22, 2.1, w, xf=T(0.62, 0.25, -0.05), bevel=0.04)
    lathe([(0.2, 0), (0.001, 0.2)], w, seg=4, xf=T(0.62, 0.25, 1.0) @ R(45, 'Z'), sharp=20)
    for z in (-0.86, -0.42, 0.02):
        box(1.6, 0.08, 0.16, w, xf=T(-0.28, 0.2, z), bevel=0.025)
    tube([(-1.0, 0.12, -0.9), (0.5, 0.12, 0.04)], 0.055, w, n=6)
    m = brass()
    tube([(0.6, 0.12, 0.78), (0.36, -0.1, 0.92), (0.02, -0.3, 0.86), (-0.06, -0.34, 0.72)], 0.035, iron(), n=30)
    x = T(-0.08, -0.36, 0.1)
    lathe([(0.3, 0.3), (0.3, 0.34), (0.12, 0.52), (0.1, 0.6), (0.001, 0.62)], m, xf=x, sharp=25)
    lathe([(0.001, -0.42), (0.32, -0.42), (0.32, -0.34), (0.26, -0.32)], m, xf=x, sharp=25)
    lathe(curve_prof([(0.25, -0.33), (0.3, -0.05), (0.24, 0.3)], 16), pane_mat('gateglass', (1.0, 0.42, 0.1), 2.6, -0.08, 0.02, 0.5, clear=0.2), xf=x)
    for a in (20, 110, 200, 290):
        tube([(0.3, 0, -0.34), (0.33, 0, 0), (0.3, 0, 0.32)], 0.024, m, xf=x @ R(a, 'Z'), n=10, seg=8)
    ring(0.07, 0.02, m, xf=x @ T(0, 0, 0.66) @ R(90, 'X'), n=24, seg=8)
    flame(0.4, x @ T(0, 0, -0.26), light=40)
    return dict(pitch=10)


@keepsake
def turley_lamp():  # Filled to the top. You heard the cart first anyway.
    w = oak()
    x = T(0.3, 0.4, 0.05) @ R(-16, 'Z') @ R(90, 'X')
    ring(0.9, 0.075, w, xf=x, n=90, wide=1.5)
    ring(0.985, 0.03, iron(), xf=x, n=90, wide=3.2)
    for i in range(8):
        a = i * PI / 4 + 0.2
        tube([(0, 0, 0), (0.88 * math.cos(a), 0.88 * math.sin(a), 0)], [0.06, 0.045], w, xf=x, n=5)
    lathe([(0.001, -0.18), (0.17, -0.18), (0.2, 0), (0.17, 0.18), (0.001, 0.2)], iron(), xf=x, sharp=30)
    # so full that it runs over
    m = brass()
    y = T(-0.28, -0.4, -0.3)
    lathe([(0.001, -0.62), (0.4, -0.62), (0.42, -0.5), (0.36, -0.46)], m, xf=y, sharp=25)
    lathe(curve_prof([(0.34, -0.48), (0.42, -0.12), (0.34, 0.28)], 18), pane_mat('cartglass', (1.0, 0.4, 0.08), 3.6, -0.28, -0.42, 0.6, clear=0.1, streak=0.2), xf=y)
    lathe([(0.4, 0.26), (0.42, 0.32), (0.22, 0.5), (0.2, 0.62), (0.26, 0.64), (0.26, 0.68)], m, xf=y, sharp=25)
    for a in (45, 135, 225, 315):
        tube([(0.38, 0, -0.5), (0.46, 0, -0.1), (0.38, 0, 0.3)], 0.026, m, xf=y @ R(a, 'Z'), n=10, seg=8)
    flame(0.72, y @ T(0, 0, 0.56), light=46, k=10)
    d = ember(5)
    for a, ln in ((-60, 0.5), (-105, 0.34), (-140, 0.62), (-20, 0.3)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(0.28 * c, 0.28 * s, 0.44), (0.43 * c, 0.43 * s, 0.3), (0.47 * c, 0.47 * s, 0.3 - ln)], [0.03, 0.034, 0.05], d, xf=y, n=16, seg=8)
    return dict(pitch=12)


@keepsake
def quick_ring():  # She had heard the joke. She let you finish, every time.
    g = gold()
    band(g, 0.74, 0.1, 1.7, xf=T(0, 0.1, -0.2) @ R(68, 'X'))
    # the same stone three times over, and each time it is funnier
    for i, (x, z, r, k, tl) in enumerate(((-0.44, 0.44, 0.12, 0.2, -24), (-0.1, 0.62, 0.18, 0.55, -5), (0.4, 0.55, 0.28, 1.1, 22))):
        q = T(x, -0.16, z) @ R(tl)
        gm = mat(f'joke{i}', (0.8, 0.16, 0.02), 0.06, vary=0.12, bump=0, coat=1, emit=(1.0, 0.27, 0.03), emit_k=k)
        lathe([(0.001, -r * 0.7), (r, 0.0), (r, r * 0.22), (r * 0.62, r * 0.62), (0.001, r * 0.62)], gm, xf=q, seg=8, sharp=10)
        for j in range(4):
            a = j * PI / 2 + PI / 4
            tube([(r * 0.4 * math.cos(a), r * 0.4 * math.sin(a), -r * 0.8), (r * 1.06 * math.cos(a), r * 1.06 * math.sin(a), r * 0.24)], r * 0.12, g, xf=q, n=5, seg=8)
    ha = ember(4.0, 'ha', (1.0, 0.5, 0.12))
    for a in (-32, -4, 24, 52):
        c = T(0.42, -0.2, 0.6) @ R(a + 12)
        tube([c @ Vector((0, 0, 0.36)), c @ Vector((0, 0, 0.52))], [0.012, 0.024], ha, n=4, seg=8)
    point((0.45, -0.6, 0.7), 10)
    return dict(pitch=10)


@keepsake
def grange_ring():  # She let the abbot have his turn. Then she had hers.
    s = mat('silver', (0.6, 0.58, 0.55), 0.26, 1.0, vary=0.2, bump=0.12, edge=0.6)
    band(s, 0.62, 0.1, 1.6, xf=T(0, 0.15, 0.32) @ R(68, 'X'))
    # the board, with the last move on it
    a, b = mat('sqd', (0.09, 0.04, 0.02), 0.35, vary=0.3, bump=0.1, coat=0.4), mat('sql', (0.66, 0.46, 0.24), 0.4, vary=0.2, bump=0.1, coat=0.4)
    x = T(0, -0.25, -0.66) @ R(38, 'Z')
    for i in range(4):
        for j in range(4):
            box(0.36, 0.36, 0.12, a if (i + j) % 2 else b, xf=x @ T((i - 1.5) * 0.36, (j - 1.5) * 0.36, -0.1), bevel=0.008)
    box(1.62, 1.62, 0.08, oak(), xf=x @ T(0, 0, -0.18), bevel=0.02)

    def man(m, p, n=1):
        for k in range(n):
            lathe([(0.001, 0), (0.15, 0), (0.16, 0.02), (0.16, 0.08), (0.14, 0.1), (0.1, 0.085), (0.001, 0.085)], m, xf=x @ T(*p, -0.04 + k * 0.105), sharp=30, seg=40)
    bk, wh = mat('manb', (0.03, 0.025, 0.025), 0.3, vary=0.1, bump=0, coat=0.6), mat('manw', (0.8, 0.66, 0.46), 0.35, vary=0.1, bump=0, coat=0.5)
    man(bk, (-0.18, 0.18)), man(bk, (-0.18, -0.54)), man(bk, (0.54, 0.18))
    man(wh, (0.18, -0.18), 2)
    ring(0.17, 0.02, ember(7), xf=x @ T(0.18, -0.18, 0.18), n=30, seg=8)
    # she has jumped him
    tube([x @ Vector(p) for p in ((-0.54, 0.54, 0.0), (-0.42, 0.42, 0.34), (-0.18, 0.18, 0.52), (0.06, -0.06, 0.44), (0.18, -0.18, 0.22))], [0.006, 0.02, 0.028, 0.036], ember(5), n=60, seg=8)
    return dict(pitch=24)


@keepsake
def dale_cap():  # Beaten by a goat, on purpose. It takes good timing.
    c = cloth('goatcap', (0.34, 0.1, 0.055), bump=1.0, bump_scale=26)
    lathe(curve_prof([(0.001, 0.4), (0.3, 0.37), (0.62, 0.2), (0.74, -0.08), (0.66, -0.3), (0.6, -0.34)], 30), c, solid=0.05, squash=0.94, wob=0.02, lining=void())
    ring(0.63, 0.1, cloth('capband', (0.62, 0.52, 0.36), bump=1.0, bump_scale=30), xf=T(0, 0, -0.34) @ S(1, 0.94, 1), wide=1.3)
    plate([(-0.56, 0), (-0.42, 0.24), (0, 0.36), (0.42, 0.24), (0.56, 0), (0.3, -0.06), (-0.3, -0.06)], 0.07, c, xf=T(0, -0.6, -0.42) @ R(66, 'X') @ R(180), bevel=0.025, smooth_n=50)
    for i in range(14):    # knitted, in ribs
        a = -PI * (i + 0.5) / 14
        tube([(r * math.cos(a), r * 0.94 * math.sin(a), z + 0.01) for r, z in ((0.12, 0.395), (0.36, 0.35), (0.63, 0.19), (0.745, -0.06), (0.67, -0.27))], 0.036, c, n=14, seg=8)
    ball(0.13, cloth('capband', (0.62, 0.52, 0.36)), xf=T(0, 0, 0.46), bumps=0.15, seg=18)
    h = mat('gohorn', (0.2, 0.15, 0.1), 0.4, vary=0.5, scale=5, bump=0.4, bump_scale=8)
    for s in (-1, 1):
        pts = [(s * 0.36, -0.1, 0.26), (s * 0.52, 0.0, 0.68), (s * 0.8, 0.12, 0.98), (s * 1.12, 0.1, 0.94), (s * 1.24, -0.02, 0.66)]
        tube(pts, [0.17, 0.15, 0.115, 0.075, 0.012], h, n=60, seg=20)
        p = smooth_path(pts, 60)
        for i in range(3, 50, 4):
            t = p[i + 1] - p[i - 1]
            ring(0.168 - 0.0024 * i, 0.016, h, xf=Matrix.Translation(Vector(p[i])) @ Vector(t).to_track_quat('Z', 'Y').to_matrix().to_4x4(), n=24, seg=8)
        plate([(0, 0), (0.1, -0.12), (0.09, -0.32), (0, -0.44), (-0.09, -0.32), (-0.1, -0.12)], 0.05, c, xf=T(s * 0.7, -0.16, -0.02) @ R(-s * 42), bevel=0.016, smooth_n=30)
    # a tuft, singed: that was the timing
    g = rng(4)
    for i in range(16):
        a = g.uniform(-0.5, 0.5)
        tube([(0.08 * a, -0.5, 0.28), (0.3 * a, -0.62, 0.42), (0.62 * a, -0.68, 0.34 + 0.2 * (1 - abs(a)))], [0.03, 0.022, 0.006], cloth('tuft', (0.62, 0.52, 0.38), bump=0.2), n=10, seg=6)
    for x, z in ((-0.2, 0.62), (0.05, 0.72), (0.26, 0.6)):
        ball(0.03, ember(7), xf=T(x, -0.7, z), seg=10)
    return dict(pitch=14, span=3.1)


@keepsake
def cobb_hood():  # The loudest whisper in the valley. Not from under this.
    c = cloth('whisper', (0.09, 0.12, 0.17), bump=0.6, bump_scale=26, sheen=0.6)
    cowl(c, void(), face=52, pleats=6, amp=0.05, seed=9)
    edge(cloth('whisperedge', (0.24, 0.3, 0.38), bump=0.5), 52, 0.05)
    # one finger, to where the lips would be
    s = cloth('finger', (0.3, 0.24, 0.18), bump=0.3)
    x = T(0.03, -0.78, -0.24) @ R(5)
    ball(0.17, s, xf=x @ T(0.02, 0, -0.12), sx=1.15, sy=0.7, sz=0.95)
    tube([(0, 0, -0.1), (0, -0.02, 0.2), (0, 0.0, 0.52)], [0.075, 0.07, 0.055], s, xf=x, n=14)
    ball(0.056, s, xf=x @ T(0, 0, 0.52), seg=16)
    for i, d in enumerate((-0.12, -0.04, 0.05)):
        tube([(0.1, -0.1, d - 0.08), (0.2, -0.04, d - 0.05), (0.14, 0.04, d - 0.04)], 0.055, s, xf=x, n=10)
    ring(0.2, 0.05, c, xf=x @ T(0.03, 0.02, -0.32) @ S(1, 0.7, 1), wide=2.0)
    # and the candle does not stir
    flame(0.3, T(-0.02, -0.12, 0.42), light=16, lean=0, k=6)
    return dict(pitch=10)


def rose(x, z, k=1.0, y=-0.6, rgb=(0.72, 0.3, 0.26), name='rose'):
    m = mat(name, rgb, 0.6, vary=0.15, bump=0.1, sss=0.3, sheen=0.4)
    q = T(x, y, z) @ S(k)
    for r, n, o in ((0.15, 5, 0.0), (0.1, 4, 0.5), (0.05, 3, 0.9)):
        for i in range(n):
            a = 2 * PI * (i + o) / n
            ball(0.1, m, xf=q @ T(r * math.cos(a), -0.05 * (3 - r * 20), r * math.sin(a)) @ R(-math.degrees(a) + 90), sx=1.1, sy=0.5, sz=0.75, seg=14)


@keepsake
def dray_gloves():  # Everybody got an arm to lean on, and a wet shoulder.
    w = cloth('wedding', (0.82, 0.74, 0.66), bump=0.2, vary=0.06, sheen=0.5)
    x1, x2 = T(-0.4, 0.05, 0.16) @ R(9) @ S(1.16), T(0.4, 0.0, 0.16) @ R(-9) @ S(1.16)
    for x, r in ((x1, True), (x2, False)):
        glove(w, x, r, cuff=w, cuff_h=0.6, cuff_w=0.3, fat=0.84, spread=0.7)
        seams(cloth('weddingseam', (0.5, 0.42, 0.36)), x, r)
        for i in range(13):
            a = -PI * i / 12
            ring(0.036, 0.011, w, xf=x @ T(0.3 * math.cos(a), 0.17 * math.sin(a), -0.84) @ R(90, 'X'), n=16, seg=6)
    # the flowers, held between them
    gn = mat('stalk', (0.12, 0.2, 0.06), 0.6)
    for x, z, k, c in ((0.0, -0.06, 1.35, 0), (-0.27, -0.2, 1.05, 1), (0.28, -0.22, 1.05, 1), (0.02, -0.4, 1.0, 1), (-0.16, 0.18, 0.85, 1), (0.2, 0.16, 0.85, 0)):
        rose(x, z, k, rgb=((0.75, 0.12, 0.07), (0.85, 0.6, 0.5))[c], name=f'rose{c}')
    for i in range(7):
        a = -0.42 + 0.14 * i
        tube([(a * 0.5, -0.5, -0.36), (a * 0.25, -0.52, -0.66), (a * 0.9, -0.5, -1.0)], 0.024, gn, n=12, seg=8)
    bow(cloth('posy', (0.66, 0.5, 0.3), bump=0.1), T(0, -0.66, -0.64), 0.95, 0.42)
    pm = mat('rose0', (0.75, 0.12, 0.07))
    for x, z, a in ((0.72, -0.72, 30), (0.52, -0.98, -20), (-0.66, -0.92, 60)):
        ball(0.075, pm, xf=T(x, -0.6, z) @ R(a), sx=1.2, sy=0.3, seg=12)
    for x, z in ((-0.5, 0.94), (0.0, 0.62), (0.52, 0.92)):
        ball(0.028, ember(6), xf=T(x, -0.4, z), seg=10)
    return dict(pitch=8)


@keepsake
def thornley_mitts():  # He could not close his hands by the end. Others did it.
    a, b = cloth('ebb', (0.17, 0.2, 0.25), bump=1.0, bump_scale=24), cloth('ebb2', (0.6, 0.52, 0.38), bump=1.0, bump_scale=24)
    r_, w = cloth('other', (0.5, 0.11, 0.06), bump=1.0, bump_scale=26), cloth('other2', (0.66, 0.56, 0.4), bump=1.0, bump_scale=26)
    mitten(a, T(0.08, 0.2, 0.14) @ R(6) @ S(1.6), True, b, b)
    # somebody else's, smaller, closed round it from both sides
    mitten(r_, T(-0.56, -0.5, -0.62) @ R(58) @ S(0.86), True, w, w)
    mitten(r_, T(0.56, -0.5, -0.56) @ R(-60) @ S(0.86), False, w, w)
    for x, z in ((-0.1, -0.28), (0.06, -0.18), (0.2, -0.3)):
        ball(0.036, ember(7), xf=T(x, -0.74, z), seg=10)
    point((0.0, -0.7, -0.4), 14)
    return dict(pitch=8)


@keepsake
def duchess_boots():  # Not a dog for rain. There are two more of these somewhere.
    y = mat('duck', (0.85, 0.42, 0.03), 0.22, vary=0.12, scale=3, bump=0.12, bump_scale=5, coat=0.9)
    k = ink()
    for x, s in ((T(0.5, 0.35, 0.02) @ R(-4, 'Z') @ S(1.05), 3), (T(-0.02, -0.25, -0.02) @ R(10, 'Z') @ S(1.05), 5)):
        boot(y, x, top=0.2, r=0.36, foot=0.72, wide=0.34, sole=k, wob=0.015, seed=s, flare=1.14, ankle=0.92, toe_h=0.4)
        ring(0.41, 0.05, k, xf=x @ T(0, 0, 0.18), wide=1.4)
    # a paw on each, so that nobody argued
    p = T(-0.02, -0.25, -0.02) @ R(10, 'Z') @ T(-0.02, -0.41, -0.2)
    ball(0.12, k, xf=p, sx=1.1, sy=0.3, sz=0.9, seg=18)
    for a, z in ((-0.16, 0.1), (-0.06, 0.19), (0.06, 0.19), (0.16, 0.1)):
        ball(0.05, k, xf=p @ T(a, 0, z), sy=0.3, sz=1.25, seg=12)
    w = mat('water', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    lathe(curve_prof([(0.001, 0.05), (0.8, 0.04), (1.05, 0.02), (1.1, 0.0)], 12), w, xf=T(-0.05, 0.0, -1.08) @ S(1, 0.7, 1), wob=0.05, freq=3)
    for x, z, a in ((-0.95, -0.72, -38), (-0.8, -0.48, -24), (0.95, -0.7, 38), (0.86, -0.46, 24), (-0.55, 0.62, 0), (0.12, 0.78, 0), (0.82, 0.52, 0)):
        lathe(curve_prof([(0.001, 0.15), (0.02, 0.09), (0.055, -0.02), (0.04, -0.07), (0.001, -0.085)], 14), w, xf=T(x, -0.5, z) @ R(a) @ S(1.1), seg=18)
    # a tail of light where the wind is not
    tube([(-0.02, -0.22, 0.22), (-0.06, -0.3, 0.5), (0.06, -0.26, 0.74)], [0.03, 0.02, 0.003], ember(5), n=16, seg=8)
    return dict(pitch=18)


@keepsake
def last_boots():  # With growing room in the toes. They were for later.
    m = mat('last', (0.36, 0.13, 0.05), 0.42, vary=0.35, bump=0.35, bump_scale=10, coat=0.2)
    la = cloth('lastlace', (0.75, 0.62, 0.42))
    b1, b2 = T(0.46, 0.42, 0.2) @ R(-12) @ R(-4, 'Z'), T(-0.02, -0.14, 0.0) @ R(9) @ R(6, 'Z')
    for x, s in ((b1, 51), (b2, 53)):
        boot(m, x, top=0.3, r=0.3, foot=0.98, wide=0.33, sole=bone(), wob=0.03, seed=s, toe_up=0.16, toe_h=0.4)
        laces(la, x, 0.3, -0.3, 0.12, 3)
    # paper in the toes, some of it coming out at the top
    p = paper()
    for x, z, a in ((-0.1, 0.4, -20), (0.1, 0.46, 16), (0.0, 0.36, 60)):
        ball(0.19, p, xf=b2 @ T(x, 0, z) @ R(a), sx=0.9, sy=0.8, bumps=0.3, seed=int(a) + 30, seg=18)
    # going already
    g = rng(5)
    for i, (z, ln) in enumerate(((-0.92, 0.72), (-0.66, 0.46), (-0.3, 0.6), (0.05, 0.36))):
        x0 = 0.5 + 0.1 * (i % 2)
        tube([(x0, -0.42, z), (x0 + ln * 0.6, -0.42, z + 0.03), (x0 + ln, -0.42, z + 0.02)], [0.004, 0.036, 0.002], ember(5), n=20, seg=8)
        ball(0.028, ember(7), xf=T(x0 + ln + 0.1, -0.42, z + g.uniform(0, 0.1)), seg=10)
    point((0.7, -0.7, -0.7), 16)
    return dict(pitch=12, span=3.1)


@keepsake
def candless_pin():  # She held the note until the kettle found it.
    c = mat('kettle', (0.78, 0.3, 0.12), 0.26, 1.0, vary=0.35, scale=4, bump=0.2, bump_scale=7, edge=0.8)
    b = brass()
    x = T(0.05, 0, -0.25)
    lathe(curve_prof([(0.001, -0.62), (0.56, -0.62), (0.68, -0.48), (0.62, -0.12), (0.4, 0.16), (0.24, 0.22)], 34), c, xf=x, sharp=50)
    lathe(curve_prof([(0.27, 0.2), (0.24, 0.27), (0.08, 0.33), (0.04, 0.38)], 12), c, xf=x)
    ball(0.075, ink(), xf=x @ T(0, 0, 0.43), seg=16)
    tube([(-0.54, 0, -0.34), (-0.78, 0, -0.2), (-0.86, 0, 0.1), (-1.0, 0, 0.24)], [0.14, 0.1, 0.075, 0.06], c, xf=x, n=30)
    tube([(-0.4, 0, 0.14), (-0.44, 0, 0.5), (0, 0, 0.74), (0.44, 0, 0.5), (0.4, 0, 0.14)], [0.035, 0.05, 0.065, 0.05, 0.035], b, xf=x, n=50)
    # it sings: the steam goes up in one long note
    s = mat('steam2', (0.75, 0.72, 0.66), 0.9, vary=0, bump=0, emit=(1, 0.75, 0.5), emit_k=0.6, ao=0)
    tube([(-0.98, -0.02, 0.06), (-1.1, -0.02, 0.3), (-0.86, -0.02, 0.52), (-1.02, -0.02, 0.78), (-0.8, -0.02, 1.02)], [0.012, 0.045, 0.06, 0.045, 0.004], s, n=50, seg=10)
    for px, pz, k in ((-0.56, 0.72, 1.0), (-0.32, 0.98, 0.8)):
        ball(0.085 * k, ember(4, 'note', (1.0, 0.5, 0.12)), xf=T(px, -0.1, pz) @ R(-20), sx=1.25, seg=16)
        tube([(px + 0.085 * k, -0.1, pz), (px + 0.1 * k, -0.1, pz + 0.3 * k), (px + 0.22 * k, -0.1, pz + 0.2 * k)], 0.018, ember(4, 'note', (1.0, 0.5, 0.12)), n=12, seg=8, smooth=False)
    flat = [(-0.36, 0.2), (-0.16, 0.27), (0.06, 0.3), (0.27, 0.27), (0.46, 0.2)]
    for i, (fx, h) in enumerate(flat):
        flame(h, T(fx, -0.3, -1.06), light=6 if i % 2 else 0, k=8, lean=0.08 * (i - 2))
    fastener(b, -1.0, 1.15, -0.4, 0.3, -6)
    return dict(pitch=8, span=3.1)


@keepsake
def hythe_pin():  # Saved for years. It turns out it was for this.
    s = mat('twine', (0.6, 0.42, 0.22), 0.85, vary=0.3, scale=10, bump=0.9, bump_scale=34)
    s2 = mat('twine2', (0.72, 0.56, 0.34), 0.85, vary=0.3, scale=10, bump=0.9, bump_scale=34)
    c = Vector((0.05, 0, 0.02))
    ball(0.6, s, xf=Matrix.Translation(c), seg=32)
    g = rng(12)
    for i in range(40):  # wound every way there is
        rot = R(g.uniform(0, 180), 'X') @ R(g.uniform(0, 180), 'Z') @ R(g.uniform(0, 180))
        o = g.uniform(-0.34, 0.34)
        ring(math.sqrt(0.64 ** 2 - o ** 2), 0.038, s2 if i % 3 == 0 else s, xf=Matrix.Translation(c) @ rot @ T(0, 0, o), n=60, seg=8)
    tube([(0.3, -0.58, -0.2), (0.62, -0.62, -0.5), (0.3, -0.6, -0.82), (-0.2, -0.6, -0.78), (-0.5, -0.6, -0.98), (-0.94, -0.58, -0.82)], 0.04, s2, n=80, seg=10)
    # the end of it is alight, for once
    ball(0.05, ember(8), xf=T(-0.96, -0.58, -0.82), seg=12)
    flame(0.4, T(-0.97, -0.58, -0.82), light=24)
    st = steel()
    tube([(-0.98, -0.3, 0.86), (0.2, -0.75, 0.1), (1.05, -0.5, -0.5)], [0.02, 0.036, 0.004], st, n=20, seg=10)
    ball(0.12, mat('pinhead', (0.6, 0.04, 0.03), 0.15, bump=0, coat=1), xf=T(-1.0, -0.29, 0.88), seg=20)
    return dict(pitch=8)


# ------------------------------------------------------------------ cherished: two for each class

@keepsake
def plum_hook():  # It came with the ham. He had it longer.
    m = iron()
    shaft(ash(), (-0.92, -1.0), (-0.42, 0.66), 0.08)
    collar(m, -0.44, 0.6, 0.1, 17, 2.4)
    tube([(-0.44, 0, 0.6), (-0.32, 0, 1.0), (0.06, 0, 1.14), (0.36, 0, 0.92), (0.4, 0, 0.62), (0.26, -0.08, 0.42), (0.1, -0.1, 0.5)], [0.06, 0.055, 0.05, 0.05, 0.048, 0.04, 0.006], steel(), n=70)
    # the ham
    sk = mat('hamskin', (0.5, 0.17, 0.05), 0.35, vary=0.35, scale=4, bump=0.2, bump_scale=9, coat=0.4)
    x = T(0.42, -0.02, -0.34) @ R(-8)
    lathe(curve_prof([(0.001, 0.84), (0.07, 0.8), (0.09, 0.6), (0.2, 0.36), (0.42, 0.02), (0.46, -0.3), (0.32, -0.56), (0.001, -0.64)], 40), sk, xf=x, squash=0.78, wob=0.02)
    for i in range(5):   # scored, and a clove in every other square
        for s in (-1, 1):
            z = 0.12 - i * 0.14
            tube([(s * 0.44 * math.sin(a), -0.38 * math.cos(a) * math.sqrt(max(0.05, 1 - ((z - 0.3 * a) / 0.75) ** 2)) - 0.0, z - 0.3 * a) for a in np.linspace(-0.5, 0.9, 12)], 0.012, ink(), xf=x, n=12, seg=6, smooth=False)
    tube([(-0.03, 0, 0.72), (-0.02, 0, 0.95)], 0.05, bone(), xf=x, n=6)
    ring(0.09, 0.03, cloth('hamstring', (0.62, 0.5, 0.34)), xf=x @ T(0, 0, 0.62), wide=1.8, n=30)
    for a, z in ((-20, -0.05), (15, -0.22), (-10, -0.36)):
        ball(0.032, ember(6), xf=x @ T(0.42 * math.sin(math.radians(a)), -0.38, z), seg=10)
    flame(0.26, T(0.42, -0.3, -1.12), light=16)
    flame(0.2, T(0.2, -0.3, -1.1), light=0)
    flame(0.18, T(0.62, -0.3, -1.1), light=0)
    return dict(pitch=8)


def book(xf, cover, open_=16, w=0.74, h=0.96, lines=True):
    """Lying open, its spine along z, tilted towards the reader."""
    pg = mat('page', (0.8, 0.7, 0.52), 0.75, vary=0.06, bump=0.05, sss=0.1)
    for s in (-1, 1):
        plate([(0, -h / 2), (w * 1.06, -h / 2 - 0.03), (w * 1.06, h / 2 + 0.03), (0, h / 2)], 0.05, cover, xf=xf @ S(s, 1, 1) @ R(-open_, 'Z') if s > 0 else xf @ R(open_, 'Z') @ S(-1, 1, 1), bevel=0.0)
        v = []
        for i in range(12):
            for j in range(2):
                u = i / 11
                v.append((s * w * u, -0.05 - 0.17 * math.sin(PI * min(1, u * 1.25) ** 0.7) * (1 - 0.35 * u) - math.sin(math.radians(open_)) * w * u * 0, (j - 0.5) * h * 0.94))
        mesh(v, grid_faces(12, 2, False), pg, smooth=180, solid=0.04, xf=xf)
        if lines:
            for k in range(6):
                z = 0.32 - k * 0.12
                tube([(s * 0.16, -0.225, z), (s * 0.36, -0.215, z), (s * (0.62 if k < 5 or s < 0 else 0.36), -0.185, z)], 0.011, ink(), xf=xf, n=8, seg=6)


@keepsake
def attley_lamp():  # She read the last page first, and the rest walking home.
    book(T(0, -0.1, -0.62) @ R(-58, 'X') @ S(1.24), mat('bookcover', (0.22, 0.045, 0.035), 0.5, vary=0.3, bump=0.3))
    b = brass()
    x = T(0.0, 0.3, -0.36)
    lathe(curve_prof([(0.001, -0.3), (0.3, -0.3), (0.28, -0.22), (0.1, -0.14), (0.1, -0.02), (0.26, 0.06), (0.3, 0.2), (0.2, 0.32), (0.17, 0.36)], 34), b, xf=x)
    lathe(curve_prof([(0.17, 0.36), (0.27, 0.56), (0.24, 0.8), (0.12, 1.02), (0.12, 1.34)], 30), pane_mat('readglass', (1, 0.42, 0.1), 1.2, 0, 0.22, 0.5, clear=0.45), xf=x)
    flame(0.5, x @ T(0, 0, 0.38), light=46, k=10)
    tube([(0.22, 0, 0.1), (0.5, 0, 0.16), (0.46, 0, -0.18), (0.24, 0, -0.24)], 0.03, b, xf=x, n=30)
    # the last page, turned already
    pg = mat('page', (0.8, 0.7, 0.52), 0.75)
    v = [(0.12 + 0.62 * math.sin(a) * 0.9, -0.5 + 0.55 * j - 0.1 * a, -0.42 + 0.42 * (1 - math.cos(a)) + 0.18 * j) for a in np.linspace(0, 1.75, 14) for j in (0, 1)]
    mesh(v, grid_faces(14, 2, False), pg, smooth=180, solid=0.014)
    tube([(-0.02, -0.55, -0.9), (-0.06, -0.7, -1.0), (0.02, -0.74, -1.16)], [0.03, 0.036, 0.04], cloth('mark', (0.6, 0.06, 0.03)), n=12, flat=0.4)
    return dict(pitch=20)


@keepsake
def ostrey_bell():  # Fire, flood and his birthday. Once it was all three.
    x = T(-0.24, 0.05, 0.1) @ R(28)
    big_bell(x @ T(0, 0, -0.62) @ S(1.0), bell_metal(), r=0.5, h=0.84, bands=gold())
    tube([(0, 0, 0.36), (0, 0, 0.98)], [0.075, 0.09, 0.075], oak(), xf=x, n=10)
    ball(0.11, brass(), xf=x @ T(0, 0, 1.0))
    bow(cloth('birthday', (0.62, 0.05, 0.03), bump=0.15, sheen=0.6), x @ T(0, -0.2, 0.3) @ R(-28), 1.15, 0.5)
    # and the cake
    c = T(0.58, -0.5, -0.92)
    sp, ic = mat('sponge', (0.72, 0.42, 0.15), 0.85, vary=0.25, scale=12, bump=0.6, bump_scale=30), mat('icing', (0.86, 0.76, 0.62), 0.4, vary=0.05, bump=0.05, sss=0.3)
    lathe([(0.001, 0), (0.4, 0), (0.41, 0.3), (0.001, 0.3)], sp, xf=c, sharp=30)
    lathe(curve_prof([(0.43, 0.2), (0.44, 0.32), (0.36, 0.37), (0.001, 0.37)], 14), ic, xf=c, wob=0.03, freq=7)
    for i in range(9):
        a = 2 * PI * i / 9
        ball(0.055, ic, xf=c @ T(0.42 * math.cos(a), 0.42 * math.sin(a), 0.17 - 0.05 * (i % 2)), sz=1.6, seg=12)
    for i, a in enumerate((-150, -90, -30, 60)):
        p = c @ T(0.24 * math.cos(math.radians(a)), 0.24 * math.sin(math.radians(a)), 0.36)
        tube([(0, 0, 0), (0, 0, 0.2)], 0.03, cloth(f'bc{i % 2}', ((0.7, 0.1, 0.06), (0.8, 0.7, 0.5))[i % 2]), xf=p, n=4, seg=10)
        flame(0.2, p @ T(0, 0, 0.21), light=9)
    return dict(pitch=14)


@keepsake
def sparrow_boots():  # There is gravy on the left one. He would not hear of it.
    m = mat('pie', (0.2, 0.115, 0.06), 0.48, vary=0.45, bump=0.4, bump_scale=10)
    pair(lambda x, i: (boot(m, x, top=0.5, r=0.31, foot=0.88, sole=ink(), wob=0.05, seed=61 + i, flare=1.12), ring(0.345, 0.05, leather(), xf=x @ T(0, 0, 0.46), wide=1.8)), a=(0.5, 0.44, 0.1), b=(0.14, -0.05, 0.08))
    # the gravy
    g = mat('gravy', (0.3, 0.11, 0.025), 0.08, vary=0.2, bump=0, coat=1, emit=(1, 0.3, 0.03), emit_k=0.25)
    b = T(0.14, -0.05, 0.08) @ R(8, 'Z')
    tube([(0.33 * math.sin(a), -0.35 * math.cos(a), 0.5) for a in np.linspace(-0.9, 0.7, 14)], [0.02, 0.075, 0.08, 0.075, 0.02], g, xf=b, n=14, seg=10)
    for a, ln in ((-0.6, 0.3), (-0.15, 0.56), (0.3, 0.36)):
        x, y = 0.34 * math.sin(a), -0.355 * math.cos(a)
        tube([(x, y, 0.5), (x, y - 0.01, 0.5 - ln)], [0.06, 0.05], g, xf=b, n=8, seg=10)
        ball(0.066, g, xf=b @ T(x, y - 0.01, 0.5 - ln), sz=1.3, seg=12)
    # the pie
    cr = mat('piecrust', (0.72, 0.4, 0.13), 0.6, vary=0.35, scale=6, bump=0.4, bump_scale=16)
    p = T(-0.66, -0.66, -0.98)
    lathe([(0.001, 0), (0.38, 0), (0.5, 0.24), (0.5, 0.28)], mat('dish', (0.72, 0.62, 0.46), 0.3, vary=0.1, bump=0.05, coat=0.5), xf=p, sharp=30)
    lathe(curve_prof([(0.5, 0.27), (0.36, 0.4), (0.001, 0.46)], 14), cr, xf=p)
    for i in range(20):
        a = 2 * PI * i / 20
        ball(0.07, cr, xf=p @ T(0.49 * math.cos(a), 0.49 * math.sin(a), 0.29), sz=0.75, seg=12)
    for d in (-35, 35):
        plate([(0, 0), (0.07, 0.12), (0, 0.26), (-0.07, 0.12)], 0.03, cr, xf=p @ T(0, -0.1, 0.44) @ R(-68, 'X') @ R(d), bevel=0.01, smooth_n=20)
    for a in (-1, 0, 1):
        ball(0.045, ember(6), xf=p @ T(0.16 * a, -0.24, 0.41), sx=1.5, sy=1, sz=0.5, seg=10)
    st = mat('steam', (0.6, 0.55, 0.5), 0.9, vary=0, bump=0, emit=(1, 0.6, 0.35), emit_k=0.5)
    for x, k in ((-0.8, 1.0), (-0.54, 0.8)):
        tube([(x, -0.6, -0.44), (x - 0.09, -0.6, -0.44 + 0.22 * k), (x + 0.06, -0.6, -0.44 + 0.44 * k), (x - 0.03, -0.6, -0.44 + 0.68 * k)], [0.004, 0.026, 0.026, 0.002], st, n=30, seg=8)
    return dict(pitch=18)


@keepsake
def barrow_spade():  # He said nobody likes a sheet tucked in too tight.
    x = T(-0.12, 0, 0.0) @ R(24) @ S(0.96)
    spade(x, w=0.56, h=0.84, shaft_=1.02, point=0.1, dish=0.14)
    # the sheet, not too tight
    c = cloth('sheet', (0.72, 0.66, 0.56), bump=0.3, vary=0.08)
    v, nv, nu = [], 30, 40
    for i in range(nv):
        q = i / (nv - 1)
        for j in range(nu):
            s = j / (nu - 1)
            v.append((-0.66 + 1.4 * s + 0.12 * q, -0.32 - 0.2 * math.sin(PI * min(1, q * 1.4)) - 0.045 * math.sin(s * 17 + q * 3), 0.3 - 0.16 * math.sin(s * PI) - 0.62 * q * (0.55 + 0.45 * math.sin(s * PI * 0.9 + 0.3)) - 0.02 * math.sin(s * 11)))
    mesh(v, grid_faces(nv, nu, False), c, smooth=180, solid=0.035, xf=T(0.02, 0, -0.32) @ R(-14))
    tube([(-0.66 + 1.4 * s, -0.36 - 0.045 * math.sin(s * 17), 0.3 - 0.16 * math.sin(s * PI) - 0.02 * math.sin(s * 11)) for s in np.linspace(0, 1, 30)], 0.045, cloth('sheethem', (0.3, 0.36, 0.42)), xf=T(0.02, 0, -0.32) @ R(-14), n=30, seg=10, smooth=False)
    # sods, thrown over the shoulder
    e, d = mat('sod', (0.075, 0.045, 0.026), 0.95, vary=0.6, scale=14, bump=0.9, bump_scale=26), ember(6)
    for a, z, r in ((0.7, 0.8, 0.13), (0.95, 0.5, 0.1), (0.42, 1.0, 0.09), (1.02, 0.14, 0.075)):
        ball(r, e, xf=T(a, -0.1, z), bumps=0.25, seed=int(a * 10), seg=16)
        ball(0.026, d, xf=T(a - 0.17, -0.14, z + 0.12), seg=10)
    tube([(0.1, 0.06, 1.12), (0.55, 0.0, 1.1), (0.95, -0.02, 0.76), (1.12, 0, 0.2)], [0.003, 0.018, 0.026, 0.003], ember(3.0, 'arc', (1.0, 0.45, 0.1)), n=40, seg=8)
    return dict(pitch=10)


def strokes(paths, m, xf, r=0.022, k=1.0):
    for p in paths:
        tube([(x * k, 0, z * k) for x, z in p], r, m, xf=xf, n=max(2, len(p)), seg=6, smooth=False)


@keepsake
def fipps_gloves():  # They spelled him wrong all his life. He cut the stone.
    m = mat('cutter', (0.4, 0.32, 0.23), 0.7, vary=0.35, bump=0.5, bump_scale=14)
    x1, x2 = T(-0.42, 0.25, 0.32) @ R(-12) @ S(1.12), T(0.44, 0.2, 0.3) @ R(12) @ S(1.12)
    for x, r in ((x1, True), (x2, False)):
        glove(m, x, r, cuff=m, cuff_h=0.42, cuff_w=0.31, fat=1.06)
        seams(cloth('cutterseam', (0.66, 0.54, 0.38)), x, r, 0.014)
    st = mat('slab', (0.36, 0.345, 0.32), 0.85, vary=0.25, bump=0.6, bump_scale=18)
    s = T(0, -0.42, -0.72) @ R(-3) @ R(-10, 'X')
    box(1.9, 0.22, 0.66, st, xf=s, bevel=0.04)
    e = ember(5)
    q = s @ T(-0.72, -0.12, -0.14)
    F = [[(0, 0), (0, 0.36), (0.2, 0.36)], [(0, 0.19), (0.15, 0.19)]]
    P_ = [[(0, 0), (0, 0.36), (0.14, 0.36), (0.2, 0.28), (0.14, 0.18), (0, 0.18)]]
    I_ = [[(0, 0), (0, 0.36)]]
    S_ = [[(0.2, 0.32), (0.1, 0.37), (0.01, 0.3), (0.05, 0.21), (0.16, 0.16), (0.2, 0.07), (0.1, 0.0), (0, 0.05)]]
    for dx, l in ((0, F), (0.34, I_), (0.5, P_), (0.82, P_), (1.16, S_)):
        strokes(l, e, q @ T(dx, 0, 0), 0.028)
    # and the tool he put it right with
    tube([(-0.1, 0, 0.0), (0.6, 0, 0.0)], 0.042, steel(), xf=T(0.32, -0.7, -1.02) @ R(-8), n=6)
    tube([(-0.12, 0, 0), (-0.5, 0, 0.0)], [0.06, 0.075, 0.06], oak(), xf=T(0.32, -0.7, -1.02) @ R(-8), n=10)
    return dict(pitch=10)


@keepsake
def thrupp_key():  # He told them everything. They told nobody.
    m = mat('hivekey', (0.72, 0.42, 0.12), 0.3, 1.0, vary=0.4, bump=0.15, edge=0.9)
    x = T(0.12, 0, 0.42) @ R(26)
    key(m, x, long=1.2, r=0.08, teeth=((0, 0.32), (0.17, 0.22), (0.32, 0.34)), bow_r=0.42, bow_t=0.06)
    # its bow is a hive
    s = mat('skepgold', (0.75, 0.46, 0.15), 0.6, 0.2, vary=0.3, scale=16, bump=0.6, bump_scale=34)
    for i, (r, z) in enumerate(((0.32, -0.26), (0.345, -0.15), (0.34, -0.04), (0.31, 0.07), (0.25, 0.17), (0.17, 0.25), (0.08, 0.3))):
        ring(r, 0.07, s, xf=x @ T(0, 0, z) @ S(1, 0.8, 1), n=50, seg=12)
    lathe([(0.001, 0.3), (0.3, 0.0), (0.32, -0.3)], s, xf=x @ S(1, 0.8, 1))
    ball(0.1, ember(5), xf=x @ T(0, -0.29, -0.16), sy=0.5, sz=0.8, seg=16)
    bee(-0.62, 0.66, 200, 0.42, y=-0.6)
    bee(0.82, 0.24, 30, 0.36, y=-0.6)
    bee(-0.72, -0.12, 160, 0.3, y=-0.6)
    g = ember(3.0, 'hum', (1.0, 0.55, 0.12))
    for r, w in ((0.56, 0.012), (0.68, 0.018)):
        c = x @ Vector((0, 0, 0))
        tube([(c.x + r * math.cos(a), -0.1, c.z + r * math.sin(a)) for a in np.linspace(0.7, 2.1, 20)], [0.002, w, w, 0.002], g, n=20, seg=8, smooth=False)
    return dict(pitch=10)


@keepsake
def edric_hood():  # The honey was in the lectern. The rest was in here.
    c = cloth('edric', (0.24, 0.14, 0.07), bump=0.7, bump_scale=22)
    cowl(c, void(), face=55, pleats=7, amp=0.055, seed=17)
    edge(c, 55, 0.05)
    h = honey()
    # it has got everywhere
    a = math.radians(55)
    tube([(-0.44, -0.42, 0.42), (-0.32, -0.36, 0.8), (0, -0.24, 0.98), (0.32, -0.36, 0.8), (0.44, -0.42, 0.42)], [0.03, 0.075, 0.085, 0.075, 0.03], h, n=40, seg=12)
    for x, z, ln in ((-0.36, 0.72, 0.34), (-0.2, 0.86, 0.5), (0.02, 0.92, 0.3), (0.2, 0.84, 0.66), (0.37, 0.7, 0.28)):
        tube([(x, -0.36, z), (x, -0.42, z - ln * 0.5), (x, -0.43, z - ln)], [0.055, 0.04, 0.05], h, n=14, seg=12)
        ball(0.066, h, xf=T(x, -0.43, z - ln), sz=1.25, seg=16)
    ball(0.3, h, xf=T(0.34, -0.66, -0.62), sy=0.22, sz=0.6, seg=26, bumps=0.12)
    for x, ln in ((0.2, 0.34), (0.38, 0.46), (0.52, 0.24)):
        tube([(x, -0.7, -0.64), (x, -0.74, -0.66 - ln)], [0.07, 0.055], h, n=8, seg=12)
        ball(0.068, h, xf=T(x, -0.74, -0.66 - ln), sz=1.2, seg=16)
    # the spoon
    w = oak()
    tube([(-0.72, -0.84, -0.2), (-0.36, -0.86, -0.86)], [0.036, 0.045], w, n=8)
    ball(0.15, w, xf=T(-0.32, -0.86, -0.95) @ R(30), sx=0.85, sy=0.45, sz=1.2, seg=20)
    ball(0.12, h, xf=T(-0.32, -0.94, -0.95), sy=0.5, sz=1.2, seg=18)
    bee(-0.72, 0.36, 30, 0.42, y=-0.8)
    bee(0.78, 0.2, 170, 0.36, y=-0.8)
    point((0, -0.5, 0.3), 8)
    return dict(pitch=10)


@keepsake
def dapper_staff():  # Remembered for the hat. The staff was just as good.
    w = mat('dapper', (0.3, 0.13, 0.05), 0.3, vary=0.4, scale=6, bump=0.25, bump_scale=10, coat=0.5)
    a, b = (-0.5, -1.12), (0.1, 0.9)
    tube([(a[0], 0, a[1]), (-0.22, 0, -0.14), (b[0], 0, b[1])], [0.06, 0.07, 0.085], w, n=20)
    ang = math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))
    ring(0.075, 0.03, brass(), xf=T(-0.47, 0, -1.02) @ R(ang), wide=2.4)
    for q in (0.62, 0.67):
        ring(0.09, 0.024, ember(5), xf=T(a[0] + (b[0] - a[0]) * q, 0, a[1] + (b[1] - a[1]) * q) @ R(ang), wide=1.2)
    # polished where his hand went, and the hat it is remembered for
    ball(0.2, w, xf=T(0.13, -0.02, 0.62), sz=1.15, seg=26)
    ring(0.17, 0.03, brass(), xf=T(0.12, 0, 0.44) @ R(ang), wide=1.3, n=40)
    tall_hat(0.16, 0.0, 0.8, 0.98, 12)
    f = mat('jay', (0.12, 0.25, 0.42), 0.5, vary=0.3, bump=0.1, sheen=0.4)
    plate([(0, 0), (0.07, 0.16), (0.06, 0.42), (0, 0.6), (-0.06, 0.42), (-0.07, 0.16)], 0.02, f, xf=T(0.44, -0.3, 0.86) @ R(34), bevel=0.006, smooth_n=30)
    r = cloth('mourner', (0.7, 0.62, 0.48), bump=0.1)
    for k, ln in ((0.0, 0.95), (0.1, 0.7)):
        tube([(-0.08, -0.08, 0.2), (0.24 + k, -0.16, 0.06), (0.2 + k * 2, -0.14, -ln * 0.5), (0.52 + k * 2, -0.12, -ln * 0.75), (0.46 + k * 2, -0.1, -ln)], [0.035, 0.05, 0.055, 0.055, 0.05], r if k else ink(), n=50, seg=10, flat=0.35)
    return dict(pitch=6, rim=1.2)


def little_hen(xf, m, comb, up=True):
    body = [(-0.86, 0.5), (-0.62, 0.62), (-0.44, 0.5), (-0.34, 0.1), (0.1, 0.0), (0.48, 0.24), (0.86, 0.62), (0.98, 0.42), (0.9, -0.05), (0.66, -0.46), (0.2, -0.66), (-0.26, -0.6), (-0.56, -0.3), (-0.66, 0.1), (-0.72, 0.3)]
    plate(body, 0.3, m, xf=xf, bevel=0.1, smooth_n=50)
    ball(0.5, m, xf=xf @ T(0.06, -0.06, -0.24), sx=1.0, sy=0.45, sz=0.64, seg=24)
    plate([(-0.3, 0.1), (0.1, 0.13), (0.45, 0.02), (0.5, -0.08), (0.1, -0.16), (-0.26, -0.08)], 0.08, m, xf=xf @ T(0.04, -0.3, -0.14) @ R(-14), bevel=0.03, smooth_n=26)
    for i in range(3):
        ball(0.1, comb, xf=xf @ T(-0.72 + 0.12 * i, 0, 0.68), sy=0.6, seg=10)
    lathe([(0.09, 0), (0.001, 0.2)], brass(), xf=xf @ T(-0.84, -0.02, 0.42) @ R(-108), seg=10)
    ball(0.055, ink(), xf=xf @ T(-0.66, -0.17, 0.46), seg=10)


@keepsake
def loom_pin():  # Nine hens, named after nine sisters. All at once, always.
    comb = mat('comb', (0.6, 0.05, 0.03), 0.4, bump=0.1, emit=(1, 0.1, 0.03), emit_k=0.2)
    ms = [pewter(), mat('henb', (0.62, 0.34, 0.13), 0.33, 0.95, vary=0.3, bump=0.2, edge=0.8), mat('henw', (0.72, 0.68, 0.6), 0.35, 0.8, vary=0.15, bump=0.2, edge=0.5)]
    g = rng(3)
    i = 0
    for row, (n, z, y, k) in enumerate(((2, 0.62, 0.25, 0.34), (3, 0.12, 0.0, 0.38), (4, -0.46, -0.3, 0.42))):
        for j in range(n):
            x = (j - (n - 1) / 2) * (0.62 if n > 2 else 0.66) + 0.03 * (-1) ** row
            f = -1 if (i % 4 == 1) else 1
            little_hen(T(x, y - 0.03 * j, z + 0.05 * (j % 2)) @ R(g.uniform(-9, 9)) @ S(k * f, k, k), ms[i % 3], comb)
            i += 1
    fastener(brass(), -1.15, 1.15, -0.8, 0.0, 0)
    box(2.0, 0.12, 0.08, brass(), xf=T(0, -0.25, -0.79), bevel=0.02)
    for x, z in ((-0.92, 0.36), (0.94, 0.5), (0.0, 1.06)):
        ball(0.03, ember(7), xf=T(x, -0.4, z), seg=10)
        ball(0.018, ember(7), xf=T(x + 0.08, -0.4, z + 0.12), seg=10)
    return dict(pitch=8)


# ------------------------------------------------------------------ Hanne Voss, midwife

@of('voss')
def voss_lantern():  # It hung by her door, trimmed, for thirty years of nights.
    m = mat('nighttin', (0.16, 0.2, 0.27), 0.4, 0.75, vary=0.35, bump=0.25, edge=1.0)
    x = T(-0.1, 0, -0.05)
    lathe(curve_prof([(0.001, -0.95), (0.44, -0.95), (0.46, -0.8), (0.42, -0.58), (0.2, -0.5), (0.18, -0.42)], 30), m, xf=x, sharp=40)
    lathe(curve_prof([(0.2, -0.42), (0.38, -0.2), (0.4, 0.05), (0.26, 0.32), (0.2, 0.4)], 30), pane_mat('nightglass', (1.0, 0.45, 0.12), 2.0, -0.1, -0.12, 0.6, clear=0.25), xf=x)
    lathe([(0.24, 0.38), (0.26, 0.46), (0.18, 0.6), (0.18, 0.74), (0.3, 0.76), (0.12, 0.88), (0.001, 0.9)], m, xf=x, sharp=30)
    for s in (-1, 1):
        tube([(s * 0.44, 0, -0.76), (s * 0.54, 0, -0.5), (s * 0.54, 0, 0.36), (s * 0.4, 0, 0.62), (s * 0.18, 0, 0.66)], 0.04, m, xf=x, n=40)
    for z in (-0.12, 0.12):
        ring(0.45, 0.016, m, xf=x @ T(0, 0, z), n=60, seg=8)
    bail(m, 0.5, 0.44, 0.68, 0.026)
    flame(0.42, x @ T(0, 0, -0.42), light=26)
    # new ribbon on it, for whoever was coming
    bow(cloth('cradle', (0.68, 0.72, 0.8), bump=0.1), T(-0.62, -0.18, 0.5), 0.9, 0.55)
    return dict(pitch=10)


@of('voss')
def voss_apron():  # She brought two. It was never the first one you saw.
    c = cloth('clean', (0.84, 0.8, 0.72), bump=0.15, vary=0.05)
    b = cloth('cleanb', (0.3, 0.4, 0.58), bump=0.2, vary=0.1)
    tube([(-0.62, 0.05, 0.86), (-0.05, 0.05, 0.92), (0.52, 0.05, 0.86)], 0.04, oak(), n=20)
    tube([(-0.05, 0.05, 0.92), (-0.05, 0.05, 1.1), (0.05, 0.05, 1.16), (0.08, 0.05, 1.06)], 0.022, iron(), n=20, seg=8)
    x = T(-0.05, 0, 0.02)
    apron(c, x, w=0.56, hem=-0.82, wave=0.025, seed=2)
    for s in (-1, 1):
        tube([(s * 0.28, -0.03, 0.78), (s * 0.34, 0.03, 0.9)], 0.045, c, xf=x, n=6, flat=0.4)
    tube([(-0.57, -0.1, 0.13), (0, -0.17, 0.09), (0.57, -0.1, 0.13)], 0.05, b, xf=x, n=20, flat=0.5)
    # the creases from the press, still in it
    for z in (-0.18, -0.5):
        tube([(-0.58, -0.09, z), (0, -0.15, z), (0.6, -0.09, z)], 0.008, cloth('creaseb', (0.5, 0.46, 0.4)), xf=x, n=16, seg=6)
    # the other one, folded
    for i in range(3):
        box(0.96 - 0.03 * i, 0.5, 0.1, c if i < 2 else b, xf=T(-0.42, -0.55, -1.02 + i * 0.1) @ R(6 - 4 * i, 'Z'), bevel=0.04)
    return dict(pitch=10)


@of('voss')
def voss_gloves():  # She kept them on until the last moment, to be kind.
    c, d = cloth('vossg', (0.24, 0.3, 0.42), bump=1.0, bump_scale=24), cloth('vossf', (0.8, 0.72, 0.58), bump=1.0, bump_scale=18, vary=0.15)
    x1, x2 = T(-0.48, 0.1, 0.12) @ R(-10) @ S(1.2), T(0.34, -0.05, 0.12) @ R(10) @ S(1.2)
    g = rng(8)
    for x, r in ((x1, True), (x2, False)):
        glove(c, x, r, cuff=None, fat=1.16)
        for i in range(26):    # lambswool cuffs
            a = 2 * PI * i / 26
            ball(0.085, d, xf=x @ T(0.23 * math.cos(a), 0.13 * math.sin(a), -0.3 - 0.13 * (i % 2)), bumps=0.12, seed=i, seg=12)
    point((-0.05, -0.7, 0.0), 12)
    # warm: a stone from the hearth in a cloth
    e = mat('hearth', (0.16, 0.08, 0.05), 0.7, emit=(1, 0.28, 0.04), emit_k=1.4)
    ball(0.24, e, xf=T(-0.1, -0.6, -0.9), sz=0.62, seg=20, bumps=0.06)
    robe([(0.1, 0.3, 0.26, 0), (0.0, 0.42, 0.34, 0), (-0.12, 0.54, 0.42, 0)], cloth('hot', (0.7, 0.62, 0.5)), pleats=9, amp=0.1, solid=0.03, xf=T(-0.1, -0.6, -0.98))
    return dict(pitch=14)


@of('voss')
def voss_ring():  # Worn round the neck. Her hands were needed.
    band(gold(), 0.46, 0.085, 1.7, xf=T(-0.06, -0.1, -0.5) @ R(66, 'X'))
    c = cloth('cord', (0.5, 0.56, 0.68), bump=1.0, bump_scale=40)
    tube([(-0.02, -0.16, 0.0), (-0.34, 0, 0.42), (-0.7, 0, 0.84), (-0.42, 0, 1.12), (0.0, 0, 1.08), (0.4, 0, 1.12), (0.68, 0, 0.84), (0.3, 0, 0.42), (-0.1, -0.14, 0.0), (-0.14, 0.08, -0.12), (-0.04, 0.1, -0.05)], 0.036, c, n=160, seg=10)
    for z in (0.03, 0.12):
        ball(0.075, c, xf=T(-0.06, -0.12, z), seg=16, sz=0.8)
    # a tiny knitted sock on the same cord, she never said whose
    s = cloth('sockw', (0.8, 0.72, 0.6), bump=1.0, bump_scale=36)
    x = T(-0.66, -0.2, 0.34) @ R(8) @ S(0.62)
    tube([(0.1, 0, 0.36), (0.1, 0, -0.1), (0.06, 0, -0.3), (-0.2, 0, -0.42), (-0.42, 0, -0.42)], [0.19, 0.18, 0.2, 0.18, 0.12], s, xf=x, n=40)
    ring(0.18, 0.05, cloth('sockb', (0.3, 0.42, 0.62), bump=1.0), xf=x @ T(0.1, 0, 0.34), n=30)
    return dict(pitch=10)


# ------------------------------------------------------------------ Enoch Wroe, who read the news

def newspaper(xf, w=0.8, h=1.0, fold=True):
    p = mat('news', (0.72, 0.66, 0.54), 0.85, vary=0.12, bump=0.15)
    k = mat('print', (0.09, 0.08, 0.075), 0.9, vary=0, bump=0)
    box(w, 0.05, h, p, xf=xf, bevel=0.012)
    if fold:
        box(w * 0.98, 0.04, h * 0.5, p, xf=xf @ T(0.02, 0.05, h * 0.27) @ R(3), bevel=0.012)
    f = xf @ T(0, -0.032, 0)
    box(w * 0.84, 0.012, h * 0.11, k, xf=f @ T(0, 0, h * 0.38), bevel=0)
    for c in (-1, 0, 1):
        for i in range(8):
            if c == 1 and i < 4:
                continue
            box(w * 0.24, 0.01, h * 0.026, k, xf=f @ T(c * w * 0.29, 0, h * (0.25 - i * 0.08)), bevel=0)
    box(w * 0.24, 0.012, h * 0.27, k, xf=f @ T(w * 0.29, 0, h * 0.13), bevel=0)


@of('wroe')
def wroe_lantern():  # He read the headlines by it, and then what he thought.
    newspaper(T(0.36, 0.25, -0.1) @ R(9) @ R(-8, 'X'), 1.05, 1.5)
    m = brass()
    x = T(-0.42, -0.2, -0.02)
    xf = R(20, 'Z')
    for a in range(6):   # six panes
        q = x @ R(60 * a + 20, 'Z')
        box(0.36, 0.02, 0.8, pane_mat('newsglass', (1.0, 0.42, 0.1), 2.2, -0.42, -0.3, 0.6, clear=0.2), xf=q @ T(0, -0.34, -0.3), bevel=0)
        tube([(0.2, -0.345, -0.74), (0.2, -0.345, 0.12)], 0.03, m, xf=q, n=4, seg=8)
    lathe([(0.001, -0.88), (0.46, -0.88), (0.48, -0.78), (0.4, -0.72)], m, xf=x @ xf, seg=6, sharp=20)
    lathe([(0.48, 0.1), (0.5, 0.16), (0.2, 0.46), (0.14, 0.6), (0.18, 0.64), (0.001, 0.7)], m, xf=x @ xf, seg=6, sharp=20)
    ring(0.16, 0.03, m, xf=x @ T(0, 0, 0.82) @ R(90, 'X'), n=36)
    candle(0.32, 0.11, xf=x @ T(0, 0, -0.74))
    flame(0.36, x @ T(0, 0, -0.38), light=30)
    return dict(pitch=10)


@of('wroe')
def wroe_boots():  # Four miles with the news. He never opened it on the way.
    m = mat('wroeb', (0.09, 0.07, 0.065), 0.4, vary=0.4, bump=0.35, bump_scale=9, coat=0.3)
    b1, b2 = T(0.36, 0.42, 0.1) @ R(-8, 'Z'), T(-0.04, -0.12, 0.08) @ R(8, 'Z')
    for x, s in ((b1, 71), (b2, 73)):
        boot(m, x, top=0.48, r=0.32, foot=0.86, wide=0.36, sole=mat('round', (0.3, 0.18, 0.09), 0.7, bump=0.4), wob=0.03, seed=s, toe_h=0.44, flare=1.04)
        laces(cloth('wroelace', (0.6, 0.5, 0.34)), x, 0.32, -0.28, 0.3, 4)
    # the paper, rolled, and still tied
    p = mat('news', (0.72, 0.66, 0.54), 0.85, vary=0.12, bump=0.15)
    x = b1 @ T(0.0, 0, 0.5) @ R(14)
    lathe([(0.001, 0.62), (0.05, 0.62), (0.06, 0.6), (0.1, 0.62), (0.15, 0.6), (0.17, 0.62), (0.18, -0.2)], p, xf=x, sharp=30)
    k = mat('print', (0.09, 0.08, 0.075), 0.9)
    for z in (0.46, 0.38, 0.06, -0.01):
        ring(0.176, 0.011, k, xf=x @ T(0, 0, z), n=30, seg=6, wide=1.8)
    ring(0.185, 0.026, cloth('newstie', (0.6, 0.08, 0.04)), xf=x @ T(0, 0, 0.22), n=30, seg=8)
    return dict(pitch=16)


@of('wroe')
def wroe_cap():  # He took it off for the deaths, and for the prices.
    c = cloth('tweed', (0.3, 0.27, 0.21), bump=1.0, bump_scale=30, vary=0.4)
    d = cloth('tweed2', (0.5, 0.42, 0.28), bump=0.6)
    x = T(0, 0, -0.1) @ R(-6)
    v, nv, nu = [], 40, 90
    prof = curve_prof([(0.001, 0.62), (0.4, 0.58), (0.82, 0.36), (0.94, 0.1), (0.82, -0.12), (0.62, -0.2)], nv)
    for r, z in prof:
        for j in range(nu):
            a = 2 * PI * j / nu
            front = max(0.0, -math.sin(a))
            v.append((r * math.cos(a), r * 0.92 * math.sin(a) - 0.12 * front, z - 0.16 * front * (r / 0.94) ** 2 + 0.03 * math.cos(8 * a) * (r / 0.94) * (1 if z > 0 else 0)))
    mesh(v, [f[::-1] for f in grid_faces(nv, nu, True)], c, smooth=180, solid=0.04, lining=void(), xf=x)
    for i in range(8):    # eight pieces and a button
        a = 2 * PI * i / 8 + PI / 8
        pts = [(r * 1.01 * math.cos(a), r * 0.93 * math.sin(a) - 0.12 * max(0, -math.sin(a)), z + 0.025 - 0.16 * max(0, -math.sin(a)) * (r / 0.94) ** 2 + 0.03 * math.cos(8 * a) * (r / 0.94) * (1 if z > 0 else 0)) for r, z in prof[1:30:3]]
        tube(pts, 0.016, d, xf=x, n=len(pts), seg=6, smooth=False)
    ball(0.09, c, xf=x @ T(0, -0.0, 0.65), sz=0.6, seg=18)
    pk = [(0.64 * math.cos(t), 0.62 * math.sin(t)) for t in np.linspace(PI * 1.04, PI * 1.96, 24)]
    out = [(0.82 * math.cos(t), -0.18 + 0.98 * math.sin(t)) for t in np.linspace(PI * 1.94, PI * 1.06, 24)]
    plate(pk + out, 0.07, c, xf=x @ T(0, -0.06, -0.28) @ R(-78, 'X'), bevel=0.025)
    # a pencil, behind the band
    tube([(-0.7, -0.62, -0.02), (-1.02, -0.5, 0.44)], 0.045, mat('pencil', (0.62, 0.28, 0.04), 0.4, coat=0.4), xf=x, n=6, seg=6)
    lathe([(0.045, 0), (0.001, 0.13)], bone(), xf=x @ T(-1.02, -0.5, 0.44) @ R(-35), seg=10)
    return dict(pitch=20)


@of('wroe')
def wroe_pin():  # He could see perfectly well. They made it official.
    g = gold()
    x = T(0, 0, 0.28) @ R(-9)
    gl = mat('lens', (0.35, 0.45, 0.55), 0.04, vary=0, bump=0, coat=1.0, emit=(0.5, 0.7, 1.0), emit_k=0.22)
    for s in (-1, 1):
        ring(0.42, 0.055, g, xf=x @ T(s * 0.54, 0, 0) @ R(90, 'X'), n=70)
        lathe([(0.001, 0.05), (0.2, 0.04), (0.4, 0.0)], gl, xf=x @ T(s * 0.54, 0.0, 0) @ R(90, 'X'))
        tube([(s * 0.54 - 0.24, -0.08, 0.02), (s * 0.54 - 0.12, -0.09, 0.2), (s * 0.54 + 0.04, -0.08, 0.27)], [0.004, 0.026, 0.004], mat('glint', (0.6, 0.7, 0.85), 0.1, vary=0, bump=0, emit=(0.6, 0.75, 1.0), emit_k=1.6), xf=x, n=16, seg=8)
        ball(0.06, g, xf=x @ T(s * 0.99, 0, 0.05), seg=14)
        tube([(s * 0.99, 0, 0.05), (s * 0.98, 0.3, 0.06), (s * 0.86, 0.5, -0.1)], 0.028, g, xf=x, n=20, seg=8)
    tube([(-0.15, 0, 0.08), (0, -0.05, 0.2), (0.15, 0, 0.08)], 0.045, g, xf=x, n=16)
    # what he read them the prices from
    newspaper(T(-0.12, 0.35, -0.42) @ R(6) @ R(-12, 'X'), 1.3, 1.0, fold=False)
    fastener(steel(), -1.1, 1.1, -0.1, 0.12, -9)
    return dict(pitch=8)


# ------------------------------------------------------------------ Una Slate, who planted beans

def beans(spots, k=1.0):
    ms = [mat('beanw', (0.8, 0.7, 0.5), 0.35, vary=0.1, bump=0, coat=0.4), mat('beanr', (0.42, 0.09, 0.05), 0.3, vary=0.3, bump=0, coat=0.5), mat('beang', (0.3, 0.42, 0.14), 0.4, vary=0.2, bump=0, coat=0.3)]
    g = rng(17)
    for i, (x, y, z) in enumerate(spots):
        a = g.uniform(0, 180)
        tube([(-0.075, 0, 0.03), (0, 0, -0.02), (0.075, 0, 0.03)], [0.03, 0.062, 0.03], ms[i % 3], xf=T(x, y, z) @ R(a, 'Z') @ R(g.uniform(-40, 40)) @ S(k * g.uniform(1.0, 1.25)), n=12, seg=12)


@of('slate')
def slate_lantern():  # She sorted beans by it, Tuesday. There were a lot of beans.
    m = mat('shed', (0.16, 0.2, 0.13), 0.55, 0.4, vary=0.5, scale=5, bump=0.4, bump_scale=9, edge=1.4)
    x = T(-0.16, 0.1, 0.16) @ S(0.96)
    p = pane_mat('shedglass', (1.0, 0.42, 0.09), 2.2, -0.16, 0.0, 0.6, clear=0.2)
    box(0.94, 0.94, 0.12, m, xf=x @ R(24, 'Z') @ T(0, 0, -0.68), bevel=0.02)
    q = x @ R(24, 'Z')
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(0.09, 0.09, 1.0, m, xf=q @ T(sx * 0.38, sy * 0.38, -0.14), bevel=0.012)
    for a in range(4):
        box(0.7, 0.02, 0.95, p, xf=q @ R(90 * a, 'Z') @ T(0, -0.37, -0.14), bevel=0)
    # a house for a flame, with a pitched roof
    mesh([(-0.56, -0.52, 0.36), (0.56, -0.52, 0.36), (0.56, 0.52, 0.36), (-0.56, 0.52, 0.36), (0, -0.52, 0.8), (0, 0.52, 0.8)], [(0, 1, 4), (2, 3, 5), (0, 4, 5, 3), (1, 2, 5, 4), (0, 3, 2, 1)], m, smooth=0, bevel=0.025, xf=q)
    tube([(0, -0.3, 0.8), (0, -0.24, 1.04), (0, 0.24, 1.04), (0, 0.3, 0.8)], 0.03, iron(), xf=q, n=24)
    candle(0.36, 0.12, xf=x @ T(0, 0, -0.62), seed=5)
    flame(0.38, x @ T(0, 0, -0.22), light=30)
    g = rng(4)
    beans([(g.uniform(-0.95, 0.5), g.uniform(-0.95, -0.35), -0.92 + g.uniform(0, 0.12)) for _ in range(46)])
    return dict(pitch=18)


@of('slate')
def slate_gloves():  # His. She did not see why they should stop.
    m = mat('garden', (0.36, 0.33, 0.2), 0.8, vary=0.5, scale=4, bump=0.6, bump_scale=18)
    k = cloth('gardencuff', (0.12, 0.2, 0.09), bump=0.9)
    x1, x2 = T(-0.44, 0.05, 0.16) @ R(-14) @ S(1.24), T(0.42, 0.02, 0.2) @ R(13) @ S(1.24)
    e = mat('earth', (0.05, 0.03, 0.02), 0.9, vary=0.6, bump=0.9)
    for x, r in ((x1, True), (x2, False)):
        ends = glove(m, x, r, cuff=k, cuff_h=0.36, cuff_w=0.32, fat=1.2, tip=e)
    # a seedling, held up between them
    gr, dk = mat('shoot', (0.26, 0.46, 0.08), 0.5, vary=0.2, sss=0.2, emit=(0.4, 0.8, 0.1), emit_k=0.06), e
    ball(0.3, dk, xf=T(-0.04, -0.5, -0.72), sz=0.62, bumps=0.18, seg=22)
    tube([(-0.04, -0.5, -0.6), (-0.08, -0.54, -0.2), (0.0, -0.54, 0.12), (0.08, -0.54, 0.16)], [0.045, 0.036, 0.03, 0.02], gr, n=30, seg=10)
    for a, s, z in ((-60, 1.0, 0.1), (58, 1.0, 0.14), (-75, 0.6, -0.16), (80, 0.55, -0.22)):
        plate([(0, 0), (0.12, 0.1), (0.15, 0.26), (0, 0.44), (-0.15, 0.26), (-0.12, 0.1)], 0.03, gr, xf=T(-0.02, -0.56, z) @ R(a) @ S(s), bevel=0.01, smooth_n=30)
    beans([(-0.52, -0.7, -0.92), (-0.36, -0.75, -0.98), (0.22, -0.75, -0.95)], 1.2)
    return dict(pitch=10)


@of('slate')
def slate_clogs():  # They stood by the back door with his, the right way round.
    a, b = mat('hers', (0.52, 0.34, 0.17), 0.5, vary=0.35, scale=8, bump=0.35, bump_scale=14), mat('his', (0.2, 0.12, 0.07), 0.55, vary=0.4, scale=8, bump=0.4, bump_scale=14)

    def one(m, xf, i):
        boot(m, xf, top=-0.3, r=0.26, foot=0.96, wide=0.3, heel=0.12, sole=m, sole_t=0.12, toe_up=0.42, wob=0.004, flare=1.02, lining=cloth('clogin', (0.2, 0.12, 0.06)), toe_h=0.4, seed=i)
    st = mat('step', (0.27, 0.25, 0.22), 0.9, vary=0.3, bump=0.7, bump_scale=10)
    box(2.3, 1.7, 0.14, st, xf=T(0, 0.25, -0.86), bevel=0.05)
    # his behind, big; hers in front, small
    for x, y in ((0.62, 0.8), (0.22, 0.42)):
        one(b, T(x - 0.05, y, 0.42) @ R(6, 'Z') @ S(1.2), 1)
    for x, y in ((0.5, -0.02), (0.12, -0.32)):
        one(a, T(x - 0.2, y - 0.02, 0.12) @ R(6, 'Z') @ S(0.92), 2)
    gr = mat('vine', (0.13, 0.17, 0.065), 0.65, vary=0.3)
    for x, z, k in ((-1.0, -0.1, 1.0), (1.0, 0.0, 0.9)):
        tube([(x, 0.85, -0.8), (x + 0.05, 0.85, z), (x - 0.03, 0.85, z + 0.6 * k)], 0.022, gr, n=20, seg=8)
        for i, a in enumerate((-60, 50, -40, 60)):
            plate([(0, 0), (0.12, 0.12), (0.1, 0.24), (0, 0.36), (-0.1, 0.24), (-0.12, 0.12)], 0.02, gr, xf=T(x + 0.03, 0.82, z - 0.3 + 0.26 * i) @ R(a) @ S(0.8 * k), bevel=0.006, smooth_n=24)
    return dict(pitch=26)


@of('slate')
def slate_shawl():  # Black. She hung it on the bean poles after, for the birds.
    w = ash()
    for a, b in (((-0.72, -1.1), (0.2, 1.12)), ((0.5, -1.1), (-0.3, 1.12)), ((-0.12, -1.1), (-0.06, 1.16))):
        tube([(a[0], 0.2, a[1]), (b[0], 0.12, b[1])], [0.05, 0.04], w, n=8)
    tube([(-0.2, 0.0, 0.76), (0.1, 0.02, 0.8), (0.02, 0.24, 0.78)], 0.03, bone(), n=16, seg=8)
    c = cloth('monday', (0.055, 0.052, 0.062), bump=1.0, bump_scale=24, sheen=1.0)
    rows = [(0.86, 0.1, 0.12, 0.08), (0.76, 0.26, 0.2, 0.06), (0.5, 0.42, 0.3, 0.03), (0.1, 0.62, 0.38, 0), (-0.2, 0.76, 0.42, 0)]
    hem = lambda a: 0.62 * max(0.0, 1 - abs(((a / PI) % 2)) / 0.62) + 0.62 * max(0.0, 1 - abs((2 - (a / PI) % 2)) / 0.62)
    robe(rows, c, void(), pleats=7, amp=0.08, hem=hem, seed=8, solid=0.05)
    fr = cloth('mondayf', (0.13, 0.12, 0.14), sheen=0.8)
    for i in range(-14, 15):
        a = i / 14 * 1.4
        x, y, z = math.sin(a) * 0.78, -math.cos(a) * 0.44, -0.2 - hem(a)
        tube([(x, y, z + 0.03), (x * 1.02, y * 1.02, z - 0.1), (x, y, z - 0.2)], [0.026, 0.02, 0.03], fr, n=8, seg=8)
    gr = mat('vineb', (0.2, 0.32, 0.08), 0.6, vary=0.3)
    tube([(-0.6 + 0.76 * q + 0.09 * math.cos(q * 16), 0.12 + 0.1 * math.sin(q * 16), -0.95 + 1.9 * q) for q in np.linspace(0, 1, 60)], 0.026, gr, n=60, seg=8, smooth=False)
    for x, z, a in ((-0.72, -0.5, -60), (-0.5, -0.74, 70), (0.3, 0.98, 60), (0.02, 1.0, -70), (0.62, 0.0, 60)):
        plate([(0, 0), (0.13, 0.13), (0.12, 0.26), (0, 0.4), (-0.12, 0.26), (-0.13, 0.13)], 0.02, gr, xf=T(x, -0.1 if z > 0.5 else -0.3, z) @ R(a) @ S(0.8), bevel=0.006, smooth_n=26)
    # the bird
    b = mat('robin', (0.26, 0.17, 0.1), 0.7, vary=0.3, sheen=0.4)
    x = T(-0.4, -0.3, 0.62) @ S(1.1)
    ball(0.17, b, xf=x, sx=1.2, sy=0.85, seg=22)
    ball(0.15, mat('breast', (0.85, 0.2, 0.03), 0.6, emit=(1, 0.2, 0.02), emit_k=0.3), xf=x @ T(-0.07, -0.05, -0.02), sy=0.85, seg=20)
    ball(0.105, b, xf=x @ T(-0.12, 0, 0.17), seg=18)
    lathe([(0.03, 0), (0.001, 0.09)], ink(), xf=x @ T(-0.21, -0.02, 0.17) @ R(-95), seg=8)
    ball(0.02, ink(), xf=x @ T(-0.16, -0.09, 0.2), seg=8)
    plate([(0, -0.05), (0.3, -0.1), (0.32, -0.02), (0, 0.05)], 0.04, b, xf=x @ T(0.12, 0, 0.0) @ R(12), bevel=0.01)
    return dict(pitch=8)


# ------------------------------------------------------------------ Addy Thorpe, who blew on the soup

@of('thorpe')
def thorpe_lamp():  # It had a pot on it from October until May.
    m = mat('stove', (0.09, 0.085, 0.085), 0.5, 0.8, vary=0.4, bump=0.5, bump_scale=12, edge=1.8)
    x = T(-0.12, 0, -0.1)
    lathe(curve_prof([(0.001, -0.8), (0.46, -0.8), (0.52, -0.5), (0.5, 0.0), (0.4, 0.14), (0.46, 0.18), (0.46, 0.22)], 30), m, xf=x, sharp=40)
    for a in (-100, -40, 20, 80, 160):
        tube([(0.42, 0, -0.78), (0.56, 0, -0.96)], [0.05, 0.04], m, xf=x @ R(a, 'Z'), n=5)
    # its little window
    f = x @ T(-0.02, -0.53, -0.32)
    plate([(-0.24, -0.2), (0.24, -0.2), (0.24, 0.12), (0, 0.3), (-0.24, 0.12)], 0.04, pane_mat('stovedoor', (1.0, 0.36, 0.06), 5, -0.14, -0.42, 0.45, clear=0, streak=0.3), xf=f, bevel=0.01)
    for u in (-0.12, 0.0, 0.12):
        tube([(u, -0.04, -0.2), (u, -0.04, 0.2)], 0.02, m, xf=f, n=4, seg=8)
    tube([(-0.26, -0.03, -0.21), (0.26, -0.03, -0.21), (0.26, -0.03, 0.13), (0, -0.03, 0.32), (-0.26, -0.03, 0.13), (-0.26, -0.03, -0.21)], 0.03, brass(), xf=f, n=6, seg=8, smooth=False)
    flame(0.22, f @ T(0, -0.1, -0.16), light=26, k=8)
    # the pot, and what was in it
    p = mat('pot', (0.5, 0.07, 0.035), 0.25, vary=0.2, bump=0.1, coat=0.8)
    y = x @ T(0, 0, 0.24)
    lathe(curve_prof([(0.001, 0.0), (0.4, 0.0), (0.5, 0.1), (0.5, 0.42), (0.54, 0.46)], 20), p, xf=y, solid=0.05, sharp=50)
    ring(0.52, 0.035, p, xf=y @ T(0, 0, 0.45), n=70)
    for s in (-1, 1):
        tube([(s * 0.5, 0, 0.36), (s * 0.68, 0, 0.36), (s * 0.68, 0, 0.22), (s * 0.5, 0, 0.2)], 0.04, p, xf=y, n=20)
    lathe([(0.001, 0.4), (0.48, 0.4)], mat('soup', (0.7, 0.3, 0.05), 0.3, vary=0.4, scale=8, bump=0.4, emit=(1, 0.35, 0.05), emit_k=0.3), xf=y)
    for a, r in ((20, 0.25), (150, 0.2), (260, 0.28)):
        ball(0.08, mat('carrot', (0.9, 0.3, 0.02), 0.5), xf=y @ T(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), 0.42), sz=0.5, seg=12)
    st = mat('steam', (0.6, 0.55, 0.5), 0.9, vary=0, bump=0, emit=(1, 0.6, 0.35), emit_k=0.4)
    for u, k in ((-0.2, 0.8), (0.04, 1.0), (0.26, 0.7)):
        tube([(u, 0, 0.5), (u - 0.09, 0, 0.5 + 0.16 * k), (u + 0.07, 0, 0.5 + 0.34 * k), (u - 0.02, 0, 0.5 + 0.54 * k)], [0.004, 0.03, 0.03, 0.002], st, xf=y, n=30, seg=8)
    return dict(pitch=18, span=3.1)


@of('thorpe')
def thorpe_gloves():  # One was for the oven. The other was for your chin.
    a, b = cloth('oven', (0.52, 0.09, 0.05), bump=0.6), cloth('oven2', (0.78, 0.68, 0.5), bump=0.6)

    def mitt(xf, m, tr, right):
        s = 1 if right else -1
        q = xf @ S(s, 1, 1)
        plate([(-0.26, -0.6), (0.26, -0.6), (0.3, -0.1), (0.34, 0.3), (0.24, 0.62), (0.0, 0.72), (-0.22, 0.6), (-0.28, 0.2), (-0.3, 0.04)], 0.2, m, xf=q, bevel=0.09, smooth_n=60)
        ball(0.15, m, xf=q @ T(-0.36, -0.02, 0.02) @ R(-38), sy=0.75, sz=1.9, seg=22)
        for i in range(-2, 4):   # quilting
            for d in (-1, 1):
                pts = [(max(-0.27, min(0.3, 0.17 * i + d * u - 0.05)), -0.118, u * 1.0 + 0.1) for u in np.linspace(-0.42, 0.42, 7)]
                tube(pts, 0.011, tr, xf=q, n=7, seg=6, smooth=False)
        box(0.62, 0.27, 0.16, tr, xf=q @ T(0, 0, -0.58), bevel=0.05)
        ring(0.08, 0.02, tr, xf=q @ T(0.26, 0, -0.72) @ R(90, 'X'), n=24, seg=8)
    mitt(T(-0.42, 0.1, 0.12) @ R(-14) @ S(1.24), a, b, True)
    mitt(T(0.36, -0.12, 0.08) @ R(15) @ S(1.24), b, a, False)
    # a scorch, from the one time
    ball(0.12, mat('scorch', (0.06, 0.03, 0.02), 0.9), xf=T(-0.3, -0.12, 0.62), sy=0.2, sx=1.3, seg=18, bumps=0.2)
    return dict(pitch=8)


@of('thorpe')
def thorpe_cap():  # You could tell what was for supper by it.
    c = cloth('mob', (0.82, 0.76, 0.66), bump=0.4, vary=0.08)
    x = T(0, 0, -0.1)
    v, nv, nu = [], 44, 160
    prof = curve_prof([(0.001, 0.86), (0.36, 0.82), (0.74, 0.54), (0.84, 0.16), (0.66, -0.18), (0.6, -0.26), (0.72, -0.36), (0.96, -0.5)], nv)
    for i, (r, z) in enumerate(prof):
        q = i / (nv - 1)
        am = 0.035 * math.sin(PI * min(1, q * 1.25)) if q < 0.75 else 0.06 * (q - 0.7) * 5
        for j in range(nu):
            a = 2 * PI * j / nu
            k = 1 + am * math.sin(a * 22)
            v.append((r * k * math.cos(a), r * k * 0.95 * math.sin(a), z + (0.05 * math.sin(a * 22) if q > 0.86 else 0)))
    mesh(v, [f[::-1] for f in grid_faces(nv, nu, True)], c, smooth=180, solid=0.03, lining=void(), xf=x)
    r = cloth('capribbon', (0.55, 0.06, 0.035), bump=0.15, sheen=0.5)
    ring(0.625, 0.055, r, xf=x @ T(0, 0, -0.23) @ S(1, 0.95, 1), wide=1.7)
    bow(r, x @ T(0.3, -0.62, -0.22) @ R(-6), 1.0, 0.36)
    # beetroot, gravy, a leaf of something
    for px, pz, rr, rgb in ((-0.34, 0.34, 0.13, (0.42, 0.02, 0.08)), (-0.12, 0.2, 0.07, (0.42, 0.02, 0.08)), (0.4, 0.42, 0.1, (0.34, 0.15, 0.03)), (0.2, 0.58, 0.055, (0.34, 0.15, 0.03))):
        d = 1.05 * math.sqrt(max(0.02, float(np.interp(-pz, [-z_ for _, z_ in prof[:30]], [r_ for r_, _ in prof[:30]])) ** 2 - px ** 2))
        ball(rr, mat(f'stain{rgb[0]}', rgb, 0.8, bump=0), xf=x @ T(px, -d * 0.93, pz) @ R(math.degrees(math.atan2(px, d)), 'Z') @ R(-30 * max(0, pz - 0.1) * 2, 'X'), sy=0.35, bumps=0.2, seg=18)
    gr = mat('parsley', (0.12, 0.26, 0.05), 0.6)
    for a in (-50, 0, 50):
        ball(0.07, gr, xf=x @ T(-0.52, -0.62, 0.52) @ R(a) @ T(0, 0, 0.08), sy=0.35, seg=12, bumps=0.2)
    return dict(pitch=14)


@of('thorpe')
def thorpe_spoon():  # She blew on it first. Then you could have it.
    w = mat('spoonwood', (0.5, 0.29, 0.13), 0.5, vary=0.35, scale=8, bump=0.3, bump_scale=18)
    x = T(0.0, 0, 0.0) @ R(-42)
    v, nv, nu = [], 22, 60
    for i in range(nv):
        q = i / (nv - 1)
        for k in range(nu):
            a = 2 * PI * k / nu
            v.append((0.42 * q * math.cos(a), 0.2 * (1 - q * q) - 0.04, -0.56 + 0.54 * q * math.sin(a)))
    mesh(v, grid_faces(nv, nu, True), w, smooth=180, solid=0.075, xf=x)
    tube([(0, 0.0, -0.04), (0, -0.02, 0.5), (0, 0, 1.2)], [0.085, 0.06, 0.085], w, xf=x, n=24)
    s = mat('soup', (0.7, 0.3, 0.05), 0.2, vary=0.3, scale=8, bump=0.1, coat=0.8, emit=(1, 0.35, 0.05), emit_k=0.35)
    lathe([(0.001, 0.0), (0.92, 0.0)], s, xf=x @ T(0, -0.02, -0.56) @ S(0.38, 1, 0.5) @ R(90, 'X'))
    ball(0.07, mat('carrot', (0.9, 0.3, 0.02), 0.5), xf=x @ T(0.1, -0.06, -0.45), sy=0.5, seg=12)
    ball(0.06, mat('pea', (0.3, 0.5, 0.08), 0.5), xf=x @ T(-0.12, -0.06, -0.66), sy=0.6, seg=12)
    st = mat('steam', (0.6, 0.55, 0.5), 0.9, vary=0, bump=0, emit=(1, 0.6, 0.35), emit_k=0.5)
    c = x @ Vector((0, 0, -0.5))
    for u, k in ((-0.2, 1.0), (0.06, 1.25), (0.3, 0.9)):
        tube([(c.x + u, -0.15, c.z + 0.1), (c.x + u - 0.1, -0.15, c.z + 0.1 + 0.26 * k), (c.x + u + 0.08, -0.15, c.z + 0.1 + 0.52 * k), (c.x + u - 0.03, -0.15, c.z + 0.1 + 0.82 * k)], [0.004, 0.036, 0.036, 0.002], st, n=30, seg=8)
    bow(cloth('spoonbow', (0.55, 0.06, 0.035), bump=0.15), x @ T(0, -0.09, 0.36) @ R(42), 1.0, 0.4)
    fastener(brass(), -1.1, 1.1, 0.24, 0.2, 8)
    return dict(pitch=8)


# ------------------------------------------------------------------ Old Fen Tasker, who liked the mornings

@of('tasker')
def tasker_lamp():  # In bed by eight at thirty. He liked the mornings.
    b = brass()
    x = T(-0.1, 0.05, 0.0)
    lathe(curve_prof([(0.001, -0.98), (0.5, -0.98), (0.48, -0.9), (0.2, -0.82), (0.12, -0.66), (0.3, -0.52), (0.34, -0.36), (0.2, -0.24)], 34), b, xf=x)
    # a shade with the sun coming up all round it
    sh = pane_mat('morning', (1.0, 0.5, 0.13), 1.9, -0.1, 0.1, 0.85, clear=0.0, streak=0.2)
    lathe([(0.78, -0.1), (0.34, 0.72)], sh, xf=x, solid=0.02)
    ring(0.78, 0.03, b, xf=x @ T(0, 0, -0.1), n=90)
    ring(0.34, 0.03, b, xf=x @ T(0, 0, 0.72), n=60)
    d = mat('cut', (0.32, 0.12, 0.03), 0.8, emit=(1, 0.3, 0.03), emit_k=0.15)
    y = mat('cutsun', (1, 0.8, 0.3), 0.8, emit=(1, 0.72, 0.25), emit_k=5.0, bump=0)
    face = x @ T(0, -0.575, 0.28) @ R(-28, 'X')     # against the slope of the front
    plate([(0.21 * math.cos(t), 0.21 * math.sin(t)) for t in np.linspace(0, PI, 24)], 0.03, y, xf=face @ T(0, 0, -0.2), bevel=0.004)
    for i in range(5):
        tube([(0.28, 0.0, 0), (0.44, 0.0 + 0.04 * abs(i - 2), 0)], [0.032, 0.018], y, xf=face @ T(0, 0, -0.2) @ R(-18 - i * 36), n=4, seg=8)
    tube([(0.79 * math.sin(a), -0.79 * math.cos(a) + 0.03, 0.0) for a in np.linspace(-1.4, 1.4, 30)], 0.028, d, xf=x @ T(0, 0, 0.02) @ S(0.93, 0.93, 1), n=30, seg=8, smooth=False)
    point((-0.1, 0, 0.1), 26)
    point((-0.1, -0.5, -0.4), 10)
    # his nightcap, over the knob
    c = cloth('nightcap', (0.36, 0.4, 0.48), bump=0.8)
    tube([(0, 0, 0.72), (0.02, 0, 0.94), (0.2, -0.04, 1.08), (0.42, -0.12, 0.98), (0.56, -0.2, 0.74)], [0.3, 0.24, 0.15, 0.09, 0.05], c, xf=x, n=40, seg=20)
    ring(0.3, 0.055, cloth('nightcapb', (0.75, 0.68, 0.54), bump=1.0), xf=x @ T(0, 0, 0.74), wide=1.4, n=50)
    ball(0.1, cloth('nightcapb', (0.75, 0.68, 0.54)), xf=x @ T(0.58, -0.22, 0.66), bumps=0.15, seg=16)
    return dict(pitch=10, span=3.1)


@of('tasker')
def tasker_cardigan():  # He grew into it, in the end. Everybody was pleased.
    c = cloth('cardi', (0.44, 0.27, 0.08), bump=1.2, bump_scale=26)
    d = cloth('cardi2', (0.24, 0.14, 0.06), bump=1.0, bump_scale=26)
    coat(c, d, w=0.56, waist=0.6, hemw=0.66, hem=-0.78, gap=6, lower=12, sleeve=0.19, collar_=False, pleats=5, amp=0.03, seed=5, arm_out=0.22, depth=0.34)
    for s in (-1, 1):
        x = s * 0.48
        ring(0.17, 0.07, d, xf=T(x + s * 0.25, -0.13, -0.36) @ R(12, 'X'), n=36)            # cuffs
        plate([(-0.11, -0.15), (0.11, -0.15), (0.13, 0), (0.11, 0.15), (-0.11, 0.15), (-0.13, 0)], 0.05, leather(), xf=T(x + s * 0.2, -0.2, 0.1) @ R(-s * 10), bevel=0.02, smooth_n=30)   # elbows
        tube([(s * 0.16, -0.12, 0.88), (s * 0.12, -0.3, 0.5), (s * 0.05, -0.36, 0.2), (s * 0.05, -0.37, -0.3), (s * 0.13, -0.44, -0.76)], 0.055, d, n=40, seg=10, flat=0.6)     # the band
        box(0.3, 0.06, 0.28, c, xf=T(s * 0.34, -0.42, -0.46) @ R(s * 22, 'Z'), bevel=0.03)
        box(0.3, 0.07, 0.07, d, xf=T(s * 0.34, -0.425, -0.33) @ R(s * 22, 'Z'), bevel=0.02)
    buttons(mat('horn', (0.4, 0.22, 0.09), 0.22, coat=0.6), [(0.03, -0.42, 0.24), (0.03, -0.43, 0.02), (0.03, -0.44, -0.2), (0.05, -0.46, -0.42)], 0.062)
    # a handkerchief and a biscuit
    plate([(-0.12, -0.1), (0.13, -0.1), (0.16, 0.06), (0.02, 0.16), (-0.1, 0.08)], 0.04, bone(), xf=T(-0.36, -0.44, -0.24) @ R(-22, 'Z') @ R(8), bevel=0.012)
    return dict(pitch=8)


@of('tasker')
def tasker_slippers():  # He had them on at his own wedding.
    a, b, l = cloth('tartan', (0.42, 0.09, 0.05), bump=0.6), cloth('tartan2', (0.75, 0.5, 0.12), bump=0.4), cloth('slipin', (0.78, 0.68, 0.52), bump=1.2, bump_scale=18)

    def one(xf):
        boot(a, xf, top=-0.52, r=0.24, foot=0.92, wide=0.34, heel=0.06, sole=mat('felt2', (0.14, 0.1, 0.07), 0.9, bump=0.6), sole_t=0.1, wob=0.006, flare=1.0, lining=l, toe_h=0.42, mouth=False)
        ring(1.0, 0.24, l, xf=xf @ T(0.0, 0, -0.52) @ S(0.25, 0.26, 0.25), n=50, seg=12)
        for x in (-0.36, -0.52, -0.68):    # stripes over the toe
            h = float(np.interp(-x, [0.3, 0.6, 0.92], [0.4, 0.3, 0.1]))
            tube([(x + 0.01, 0.33 * math.cos(t), -0.86 + h * math.sin(t) ** 0.7) for t in np.linspace(0.05, PI - 0.05, 16)], 0.022, b, xf=xf, n=16, seg=8, smooth=False)
        ball(0.13, l, xf=xf @ T(-0.34, -0.02, -0.42), bumps=0.2, seg=18)
    one(T(0.42, 0.42, 0.98) @ R(-8, 'Z') @ S(1.4))
    one(T(0.12, -0.42, 0.62) @ R(10, 'Z') @ S(1.4))
    # a flower from the day
    rose(-0.86, -0.66, 1.0, y=-0.9, rgb=(0.85, 0.72, 0.55), name='rosew')
    tube([(-0.84, -0.86, -0.7), (-0.6, -0.86, -0.84), (-0.36, -0.86, -0.82)], 0.022, mat('stalk', (0.12, 0.2, 0.06), 0.6), n=12, seg=8)
    return dict(pitch=22)


@of('tasker')
def tasker_ring():  # He turned it while he thought. There was no hurry.
    s = mat('thumb', (0.5, 0.42, 0.3), 0.34, 1.0, vary=0.4, bump=0.25, bump_scale=8, edge=1.0)
    x = T(-0.06, 0, 0.06) @ R(58, 'X')
    ring(0.7, 0.15, s, xf=x, wide=2.1, n=140)
    ring(0.79, 0.05, gold(), xf=x @ T(0, 0, 0.02), wide=2.2, n=120)
    for i in range(26):   # worn smooth on one side
        a = 2 * PI * i / 26
        if math.cos(a - 0.9) < 0.55:
            tube([(0.83 * math.cos(a), 0.83 * math.sin(a), -0.24), (0.86 * math.cos(a + 0.05), 0.86 * math.sin(a + 0.05), 0.0), (0.83 * math.cos(a + 0.1), 0.83 * math.sin(a + 0.1), 0.24)], 0.02, s, xf=x, n=10, seg=8)
    # round, and round again
    w = bone()
    for a0, k in ((2.3, 1.02), (5.4, 1.02)):
        t = np.linspace(a0, a0 + 1.35, 24)
        pts = [(-0.06 + k * 1.02 * math.cos(q), -0.5, 0.06 + k * 0.92 * math.sin(q)) for q in t]
        tube(pts, [0.004, 0.03, 0.036, 0.036], w, n=24, seg=8, smooth=False)
        e, d = np.array(pts[-1]), np.array(pts[-1]) - np.array(pts[-3])
        lathe([(0.1, 0), (0.001, 0.2)], w, xf=T(*e) @ R(math.degrees(math.atan2(d[0], d[2]))), seg=16)
    return dict(pitch=10)


# ------------------------------------------------------------------ Ivy Pellow, who was keeping it for best

def china(name='china', rgb=(0.86, 0.85, 0.82)):
    return mat(name, rgb, 0.12, vary=0.04, bump=0.02, coat=1.0, sss=0.1)


@of('pellow')
def pellow_lamp():  # For company. It has never been lit.
    g, w, bl = gold(), china(), mat('chinab', (0.05, 0.12, 0.4), 0.2, vary=0.2, bump=0, coat=0.8)
    x = T(-0.08, 0, 0)
    lathe(curve_prof([(0.001, -1.0), (0.42, -1.0), (0.4, -0.92), (0.16, -0.86)], 16), g, xf=x)
    lathe(curve_prof([(0.16, -0.86), (0.4, -0.66), (0.44, -0.46), (0.3, -0.26), (0.16, -0.2)], 26), w, xf=x)
    lathe([(0.2, -0.22), (0.24, -0.16), (0.2, -0.08)], g, xf=x, sharp=30)
    lathe(curve_prof([(0.18, -0.1), (0.46, 0.08), (0.56, 0.36), (0.44, 0.64), (0.2, 0.76), (0.2, 0.8)], 34), w, xf=x)
    lathe(curve_prof([(0.12, 0.76), (0.13, 1.1)], 6), mat('coldglass', (0.4, 0.5, 0.6), 0.06, vary=0, bump=0, coat=1, emit=(0.4, 0.6, 0.9), emit_k=0.15), xf=x)
    ring(0.21, 0.03, g, xf=x @ T(0, 0, 0.79), n=40)

    def flower(px, py, pz, k, yaw):
        q = x @ T(px, py, pz) @ R(yaw, 'Z')
        for i in range(5):
            ball(0.085 * k, bl, xf=q @ R(i * 72) @ T(0, 0, 0.1 * k), sy=0.25, seg=12)
        ball(0.05 * k, g, xf=q @ T(0, -0.02, 0), sy=0.5, seg=10)
    flower(-0.12, -0.55, 0.34, 1.35, -12), flower(0.3, -0.45, 0.14, 0.9, 32), flower(0.24, -0.45, 0.56, 0.8, 26), flower(-0.36, -0.38, 0.56, 0.7, -40), flower(-0.02, -0.44, -0.5, 1.0, 0)
    for z, r in ((0.1, 0.475), (0.62, 0.455)):
        ring(r, 0.014, bl, xf=x @ T(0, 0, z), n=70, seg=6)
    # the ticket is still on
    tube([(-0.2, -0.2, -0.16), (-0.52, -0.34, -0.24), (-0.66, -0.36, -0.42)], 0.013, bone(), n=16, seg=6)
    p = T(-0.72, -0.4, -0.6) @ R(12)
    plate([(-0.15, -0.2), (0.15, -0.2), (0.15, 0.12), (0, 0.22), (-0.15, 0.12)], 0.025, paper(), xf=p, bevel=0.006)
    for z in (0.0, -0.09):
        tube([(-0.09, -0.02, z), (0.09, -0.02, z)], 0.013, ink(), xf=p, n=4, seg=6)
    return dict(pitch=8)


@of('pellow')
def pellow_ring():  # Kept in the box. The box was the everyday one.
    v, w = cloth('boxvelvet', (0.05, 0.09, 0.24), bump=0.2, sheen=1.0), mat('boxw', (0.3, 0.15, 0.06), 0.4, vary=0.4, scale=6, bump=0.2, coat=0.3)
    x = T(-0.06, 0, -0.5) @ R(14, 'Z')
    for sx, sy, dx, dy in ((1.5, 0.1, 0, -0.52), (1.5, 0.1, 0, 0.52), (0.1, 1.1, -0.7, 0), (0.1, 1.1, 0.7, 0)):
        box(sx, sy, 0.56, w, xf=x @ T(dx, dy, -0.24), bevel=0.03)
    box(1.4, 1.0, 0.3, v, xf=x @ T(0, 0, -0.16), bevel=0.08)
    l = x @ T(0, 0.56, 0.04) @ R(-14, 'X')
    box(1.5, 0.1, 1.06, w, xf=l @ T(0, 0.02, 0.54), bevel=0.03)
    box(1.3, 0.1, 0.88, cloth('satin', (0.6, 0.55, 0.46), bump=0.1, sheen=0.8, rough=0.5), xf=l @ T(0, -0.04, 0.54), bevel=0.05)
    box(0.16, 0.06, 0.18, brass(), xf=x @ T(0, -0.58, -0.06), bevel=0.02)
    # the ring, standing in it, good as new
    s = x @ T(0, -0.12, 0.34)
    ring(0.42, 0.065, gold(), xf=s @ R(80, 'X'), wide=1.2, n=100)
    gm = mat('sapph', (0.05, 0.16, 0.6), 0.04, vary=0.1, bump=0, coat=1, emit=(0.1, 0.3, 1.0), emit_k=0.12)
    lathe([(0.001, -0.16), (0.17, 0.0), (0.17, 0.05), (0.1, 0.11), (0.001, 0.11)], gm, xf=s @ T(0, -0.06, 0.52), seg=8, sharp=10)
    for i in range(4):
        a = i * PI / 2 + PI / 4
        tube([(0.07 * math.cos(a), 0.07 * math.sin(a), -0.16), (0.17 * math.cos(a), 0.17 * math.sin(a), 0.07)], 0.024, gold(), xf=s @ T(0, -0.06, 0.52), n=5, seg=8)
    return dict(pitch=20)


@of('pellow')
def pellow_gloves():  # For handling the plates, if it ever came to that.
    w = cloth('white', (0.84, 0.82, 0.78), bump=0.12, vary=0.05, sheen=0.4)
    p, bl = china(), mat('chinab', (0.05, 0.12, 0.4), 0.2, vary=0.2, bump=0, coat=0.8)
    # the plate
    c = T(0, 0.12, 0.2) @ R(90, 'X')
    lathe([(0.001, 0.0), (0.52, 0.0), (0.62, 0.07), (0.94, 0.12), (0.96, 0.1), (0.62, 0.02), (0.5, -0.05), (0.001, -0.05)], p, xf=c, seg=100, sharp=35)
    for r, z, k in ((0.92, 0.125, 0.024), (0.64, 0.085, 0.018)):
        ring(r, k, bl, xf=c @ T(0, 0, z), n=100, seg=8)
    for i in range(12):
        a = 2 * PI * i / 12
        ball(0.055, bl, xf=c @ T(0.79 * math.cos(a), 0.79 * math.sin(a), 0.11), sz=0.3, seg=12)
    for i in range(6):
        a = 2 * PI * i / 6
        ball(0.1, bl, xf=c @ T(0.17 * math.cos(a), 0.17 * math.sin(a), 0.02), sz=0.25, seg=14)
    ball(0.08, gold(), xf=c @ T(0, 0, 0.03), sz=0.4, seg=14)
    # held very carefully
    glove(w, T(-0.66, -0.24, -0.42) @ R(24) @ S(1.0), False, cuff=w, cuff_h=0.34, cuff_w=0.26, fat=0.9, spread=0.8, depth=0.14)
    glove(w, T(0.62, -0.24, -0.36) @ R(-24) @ S(1.0), True, cuff=w, cuff_h=0.34, cuff_w=0.26, fat=0.9, spread=0.8, depth=0.14)
    return dict(pitch=6)


@of('pellow')
def pellow_brooch():  # She was going to wear it. She was waiting for a nice day.
    # on its card from the shop
    box(1.7, 0.05, 2.1, mat('card', (0.7, 0.62, 0.5), 0.85, vary=0.08, bump=0.1), xf=T(-0.05, 0.25, 0) @ R(-4), bevel=0.02)
    tube([(-0.7, 0.2, 0.86), (0.62, 0.2, 0.77)], 0.014, gold(), n=4, seg=6)
    tube([(-0.76, 0.2, -0.72), (0.4, 0.2, -0.8)], 0.014, gold(), n=4, seg=6)
    g = gold()
    x = T(-0.05, 0, 0.02)
    bl, cl = mat('sapph', (0.05, 0.16, 0.6), 0.04, vary=0.1, bump=0, coat=1, emit=(0.1, 0.3, 1.0), emit_k=0.1), mat('pearl', (0.85, 0.78, 0.7), 0.12, vary=0.03, bump=0, coat=1, sss=0.3)
    # a sun, for the day
    for i in range(16):
        a = i * 22.5
        k = 0.72 if i % 2 == 0 else 0.56
        tube([(0, 0, 0.3), (0, -0.02, k)], [0.055, 0.02], g, xf=x @ R(a), n=6, seg=8)
        ball(0.062 if i % 2 == 0 else 0.042, cl if i % 2 == 0 else bl, xf=x @ R(a) @ T(0, -0.03, k + 0.03), seg=14)
    lathe([(0.001, 0.06), (0.3, 0.05), (0.36, 0.0), (0.34, -0.05)], g, xf=x @ R(90, 'X'), sharp=30)
    ring(0.3, 0.035, g, xf=x @ T(0, -0.07, 0) @ R(90, 'X'), n=50)
    ball(0.25, bl, xf=x @ T(0, -0.06, 0), sy=0.5, seg=30)
    tube([(-0.13, -0.18, 0.06), (-0.06, -0.19, 0.13), (0.03, -0.18, 0.15)], [0.004, 0.022, 0.004], mat('glint', (0.6, 0.7, 0.85), 0.1, vary=0, bump=0, emit=(0.6, 0.75, 1.0), emit_k=1.6), xf=x, n=12, seg=8)
    return dict(pitch=6)


def rope(pts, r=0.055, xf=None, name='hemp', rgb=(0.58, 0.44, 0.26)):
    """Three strands round one another along a path."""
    m = cloth(name, rgb, bump=0.8, bump_scale=30)
    p = [Vector(v) for v in smooth_path(pts, 160)]
    ln = sum((b - a).length for a, b in zip(p, p[1:]))
    for s in range(3):
        q, d = [], 0.0
        for i, v in enumerate(p):
            t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
            if i:
                d += (v - p[i - 1]).length
            u = t.cross(Vector((0.13, 1, 0.21))).normalized()
            w = t.cross(u)
            a = 2 * PI * (s / 3 + d / (r * 9))
            q.append(v + (u * math.cos(a) + w * math.sin(a)) * r * 0.55)
        tube(q, r * 0.62, m, xf=xf, n=len(q), seg=8, smooth=False)


@keepsake
def allbright_bell():  # For the end of play. She never had to ring it twice.
    g = gold()
    x = T(0.04, 0, -0.08) @ R(14)
    # a hand bell on a bar pin, no bigger than a thumb, and a red thread tied on by a class
    big_bell(x @ T(0, 0, -0.62) @ S(0.98), bell_metal(), r=0.56, h=0.86, bands=g)
    tube([(0, 0, 0.32), (0, 0, 0.44), (0, 0, 0.84)], [0.07, 0.1, 0.075], oak(), xf=x, n=14)
    ball(0.1, g, xf=x @ T(0, 0, 0.88))
    tube([(-0.72, 0.1, 0.56), (0.76, 0.1, 0.5)], 0.045, g, n=6, seg=12)
    for a in (-0.74, 0.78):
        ball(0.075, g, xf=T(a, 0.1, 0.56 if a < 0 else 0.5), seg=16)
    bow(cloth('redthread', (0.62, 0.04, 0.03), bump=0.2, sheen=0.5), x @ T(0, -0.13, 0.42) @ R(-14), 0.95, 0.44)
    e = ember(4.0, 'ringing', (1.0, 0.62, 0.2))
    for s in (-1, 1):
        for i, r in enumerate((0.82, 1.0)):
            c = [(r * math.cos(a) * s, -0.1, r * math.sin(a) - 0.3) for a in np.linspace(math.radians(-24), math.radians(26), 16)]
            tube(c, [0.012, 0.034 - 0.01 * i, 0.012], e, xf=T(0.12, 0, 0), n=16, seg=8)
    point((0.1, -0.7, -0.4), 14)
    return dict(pitch=8)


@keepsake
def farthing_ring():  # It says who to take him back to. He was always there already.
    b, g = brass(), gold()
    # the ring off a collar, a strap through it, and the tag
    st = mat('strap', (0.2, 0.075, 0.035), 0.55, vary=0.3, bump=0.3)
    ring(0.4, 0.075, b, xf=T(0, 0, 0.42) @ R(90, 'X') @ R(8, 'Y'), n=70)
    for s in (-1, 1):
        plate([(0.0, -0.13), (0.74, -0.17), (0.76, 0.11), (0.0, 0.13)], 0.07, st, xf=T(0.3 * s, 0.06, 0.62) @ (R(-16) if s > 0 else R(180 + 16)), bevel=0.02)
        for t in (0.26, 0.5):
            ball(0.04, b, xf=T(0.3 * s, 0.0, 0.62) @ R(-16 * s) @ T(t * s, 0, -0.02), sy=0.5, seg=12)
    x = T(0.02, -0.12, -0.38) @ R(-7)
    lathe([(0.001, -0.05), (0.56, -0.05), (0.6, 0.0), (0.56, 0.05), (0.001, 0.05)], g, xf=x @ R(90, 'X'), sharp=30, seg=90)
    ring(0.5, 0.022, b, xf=x @ T(0, -0.05, 0) @ R(90, 'X'), n=80, seg=8)
    ring(0.12, 0.035, b, xf=T(0.03, -0.06, 0.2), n=40, seg=10)
    # one paw, and one ear that he had left
    k = ink()
    p = x @ T(-0.02, -0.07, -0.08)
    ball(0.17, k, xf=p, sx=1.12, sy=0.22, sz=0.88, seg=22)
    for a, z in ((-0.23, 0.12), (-0.09, 0.25), (0.09, 0.25), (0.23, 0.12)):
        ball(0.072, k, xf=p @ T(a, 0, z), sy=0.3, sz=1.25, seg=14)
    e = ember(3.4, 'home', (1.0, 0.55, 0.14))
    for i, a in enumerate(np.linspace(-150, -30, 9)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        ball(0.02 + 0.012 * (i % 2), e, xf=x @ T(0.74 * c, 0.0, 0.74 * s), seg=8)
    point((0, -0.8, -0.8), 12)
    return dict(pitch=6)


@of('tallis')
def tallis_lamp():  # Hung low, so that he could see the step, and they could too.
    m = iron()
    # on its bracket off the bow, the ropework round it, the river under it
    plate([(-1.0, 0.98), (-0.82, 0.98), (-0.7, 0.7), (-0.78, -1.0), (-1.0, -1.0)], 0.16, oak(), xf=T(0, 0.3, 0), bevel=0.03, smooth_n=30)
    tube([(-0.78, 0.2, 0.72), (-0.4, 0.1, 0.94), (0.02, 0, 0.92), (0.06, 0, 0.72)], 0.045, m, n=24, seg=10)
    x = T(0.06, 0, -0.18)
    ring(0.13, 0.03, m, xf=x @ T(0, 0, 0.86) @ R(90, 'X'), n=36)
    lathe([(0.001, 0.78), (0.14, 0.74), (0.18, 0.6), (0.46, 0.46), (0.48, 0.38), (0.36, 0.36)], brass(), xf=x, sharp=25)
    lathe(curve_prof([(0.34, 0.36), (0.5, 0.1), (0.5, -0.16), (0.34, -0.42)], 24), pane_mat('bowglass', (1.0, 0.5, 0.14), 2.6, 0.06, -0.22, 0.6, clear=0.16, streak=0.12), xf=x)
    lathe([(0.36, -0.42), (0.48, -0.44), (0.5, -0.56), (0.42, -0.66), (0.001, -0.66)], brass(), xf=x, sharp=25)
    for a in range(0, 360, 60):
        tube([(0.36, 0, 0.4), (0.535, 0, 0.1), (0.535, 0, -0.16), (0.36, 0, -0.46)], 0.022, m, xf=x @ R(a + 15, 'Z'), n=16, seg=8)
    ring(0.545, 0.022, m, xf=x @ T(0, 0, -0.03), n=70, seg=8)
    flame(0.44, x @ T(0, 0, -0.38), light=36)
    rope([(-0.92, -0.02, 0.2), (-0.66, -0.08, 0.12), (-0.92, -0.02, 0.02), (-0.66, -0.08, -0.08), (-0.86, -0.1, -0.3), (-0.8, -0.1, -0.94)], 0.05)
    w = mat('riverlit', (0.1, 0.24, 0.26), 0.06, vary=0.1, bump=0.2, bump_scale=5, emit=(0.9, 0.45, 0.12), emit_k=0.12)
    lathe(curve_prof([(0.001, 0.03), (0.6, 0.03), (0.86, 0.0)], 12), w, xf=T(0.08, -0.05, -1.0) @ S(1, 0.6, 1), wob=0.05, freq=4)
    return dict(pitch=9)


@of('tallis')
def tallis_jersey():  # Knitted by somebody who was quite sure he would get it wet.
    c = cloth('gansey', (0.045, 0.09, 0.2), bump=1.4, bump_scale=34, vary=0.25, sheen=0.5)
    d = cloth('ganseyrib', (0.07, 0.13, 0.27), bump=1.2, bump_scale=20)
    f = lambda v: 0.0
    rows = [(0.8, 0.26, 0.2, 0.0), (0.74, 0.42, 0.24, 0.0), (0.56, 0.58, 0.28, 0.0), (0.2, 0.58, 0.32, 0), (-0.3, 0.57, 0.33, 0), (-0.72, 0.6, 0.34, 0), (-0.86, 0.54, 0.32, 0)]
    robe(rows, c, void(), pleats=3, amp=0.015, seed=4, solid=0.05)
    for z in np.linspace(-0.86, -0.72, 4):
        ring(0.575, 0.03, d, xf=T(0, 0, z) @ S(1, 0.58, 1), n=80, seg=8)
    for i, z in enumerate((0.8, 0.87, 0.94)):
        ring(0.27 - 0.012 * i, 0.045, d, xf=T(0, 0, z) @ S(1, 0.78, 1), n=60, seg=10)
    for s in (-1, 1):
        tube([(0.42 * s, 0, 0.58), (0.68 * s, -0.04, 0.34), (0.78 * s, -0.14, -0.06), (0.66 * s, -0.3, -0.38)], [0.2, 0.2, 0.17, 0.14], c, n=40, seg=24)
        for k in range(3):
            ring(0.145, 0.03, d, xf=T((0.665 + 0.012 * k) * s, -0.3 + 0.03 * k, -0.4 + 0.07 * k) @ R(-14 * s) @ R(24, 'X'), n=36, seg=8)
    # cables and ladders down the front, a different one for each river he had not been on
    for x in (-0.3, 0.0, 0.3):
        y = lambda z, x=x: -0.345 * math.sqrt(max(0.05, 1 - (x / 0.62) ** 2)) - 0.012
        for ph in (0, PI):
            tube([(x + 0.045 * math.sin(q * 26 + ph), y(q) - 0.02 * math.cos(q * 26 + ph), q) for q in np.linspace(-0.62, 0.5, 90)], 0.024, d, n=90, seg=8, smooth=False)
    for x in (-0.15, 0.15):
        for z in np.linspace(-0.58, 0.46, 12):
            tube([(x - 0.045, -0.35, z), (x + 0.045, -0.35, z)], 0.014, d, n=3, seg=6)
    # and it is wet
    w = mat('drops', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    for x, z in ((-0.42, -1.04), (0.06, -1.08), (0.4, -1.02), (-0.72, -0.68), (0.18, -0.96)):
        lathe(curve_prof([(0.001, 0.12), (0.02, 0.07), (0.045, -0.02), (0.03, -0.055), (0.001, -0.07)], 12), w, xf=T(x, -0.3, z), seg=16)
    return dict(pitch=8)


@of('tallis')
def tallis_cap():  # He took it off to nobody, and put it on them if it rained.
    c = cloth('ferrycap', (0.05, 0.065, 0.1), bump=0.7, bump_scale=26, vary=0.2)
    x = T(0, 0, -0.12) @ R(-5)
    lathe(curve_prof([(0.001, 0.62), (0.5, 0.58), (0.88, 0.42), (0.92, 0.28), (0.74, 0.16), (0.68, 0.1)], 30), c, xf=x @ R(-9, 'X') @ S(1, 0.92, 1), wob=0.03, freq=5)
    lathe([(0.66, 0.14), (0.68, 0.1), (0.68, -0.18), (0.66, -0.22)], mat('capband', (0.035, 0.035, 0.05), 0.5, bump=0.2), xf=x @ S(1, 0.92, 1), solid=0.02, lining=void())
    pk = [(0.66 * math.cos(t), 0.6 * math.sin(t)) for t in np.linspace(PI * 1.08, PI * 1.92, 26)]
    out = [(0.76 * math.cos(t), -0.16 + 0.86 * math.sin(t)) for t in np.linspace(PI * 1.9, PI * 1.1, 26)]
    plate(pk + out, 0.05, mat('peak', (0.02, 0.02, 0.028), 0.16, coat=0.9, vary=0.2, bump=0.1), xf=x @ T(0, -0.02, -0.24) @ R(-68, 'X'), bevel=0.02)
    rope([(-0.6, -0.36, -0.04), (-0.3, -0.6, -0.08), (0, -0.67, -0.09), (0.3, -0.6, -0.08), (0.6, -0.36, -0.04)], 0.036, xf=x, name='goldrope', rgb=(0.7, 0.45, 0.12))
    for s in (-1, 1):
        ball(0.055, brass(), xf=x @ T(0.61 * s, -0.36, -0.04), seg=16)
    # a badge the class had made him: a boat, cut out of a tin lid
    q = x @ T(0, -0.7, 0.22) @ R(-14, 'X')
    t = pewter()
    plate([(-0.24, 0.0), (0.24, 0.0), (0.16, -0.12), (-0.16, -0.12)], 0.03, t, xf=q, bevel=0.006)
    plate([(-0.02, 0.03), (0.16, 0.03), (-0.02, 0.26)], 0.03, t, xf=q, bevel=0.006)
    w = mat('drops', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    for a, b in ((-0.62, 0.42), (0.34, 0.5), (0.66, 0.36), (-0.2, 0.55), (-0.42, 0.24), (0.5, 0.2)):
        ball(0.035, w, xf=x @ T(a, -0.5 - 0.12 * (b < 0.4), b), sz=1.2, seg=12)
    return dict(pitch=16)


@of('tallis')
def tallis_gloves():  # Palms gone. He said that the rope knew him now.
    l = mat('ropeglove', (0.34, 0.19, 0.09), 0.7, vary=0.45, bump=0.5, bump_scale=12)
    p = mat('wornthrough', (0.62, 0.42, 0.24), 0.45, vary=0.3, bump=0.15)
    x1, x2 = T(-0.42, 0.02, 0.14) @ R(-14) @ S(1.16), T(0.4, -0.12, 0.1) @ R(16) @ S(1.16)
    for x, r in ((x1, True), (x2, False)):
        glove(l, x, r, cuff=l, cuff_h=0.34, fat=1.12)
        seams(cloth('waxthread', (0.75, 0.6, 0.35)), x, r)
        ball(0.17, p, xf=x @ T(0, -0.09, 0.03), sx=1.15, sy=0.3, sz=1.1, seg=24, bumps=0.08)
    # the rope, going through both of them
    rope([(-1.05, -0.34, -0.42), (-0.6, -0.42, -0.1), (-0.3, -0.4, 0.16), (0.05, -0.44, 0.02), (0.36, -0.48, 0.12), (0.7, -0.42, 0.42), (1.05, -0.34, 0.62)], 0.085)
    return dict(pitch=9)


@of('tallis')
def tallis_boots():  # Bought for the sea. He went over the river in them, and back.
    m = mat('seaboot', (0.035, 0.05, 0.05), 0.2, vary=0.3, bump=0.15, bump_scale=6, coat=0.9)
    tn = mat('turned', (0.5, 0.36, 0.2), 0.7, vary=0.3, bump=0.3)
    for x, s in ((T(0.44, 0.38, 0.1) @ R(-8, 'Z'), 21), (T(0.0, -0.18, 0.06) @ R(8, 'Z'), 23)):
        boot(m, x, top=0.78, r=0.33, foot=0.8, wide=0.35, sole=mat('seasole', (0.3, 0.2, 0.12), 0.7), wob=0.03, seed=s, flare=1.1, toe_h=0.42)
        lathe(curve_prof([(0.385, 0.84), (0.42, 0.78), (0.425, 0.5), (0.4, 0.46)], 14), tn, xf=x, wob=0.03, freq=4)
        for a in (-0.5, 0.5):
            tube([(0.42 * math.sin(a), -0.42 * math.cos(a), 0.5), (0.41 * math.sin(a), -0.44 * math.cos(a), 0.72), (0.4 * math.sin(a), -0.4 * math.cos(a), 0.9)], 0.022, tn, xf=x, n=12, seg=6, flat=0.5)
    # the river, up to where it always came
    w = mat('water', (0.2, 0.36, 0.38), 0.05, vary=0, bump=0, emit=(0.2, 0.42, 0.5), emit_k=0.35)
    lathe(curve_prof([(0.001, 0.05), (0.8, 0.04), (1.05, 0.02), (1.1, 0.0)], 12), w, xf=T(-0.05, 0.0, -1.02) @ S(1, 0.7, 1), wob=0.05, freq=3)
    for r in (0.7, 0.92):
        ring(r, 0.016, w, xf=T(-0.1, -0.1, -0.96) @ S(1, 0.62, 1), n=80, seg=6, wob=0.02)
    # a chalk hand, about so high up
    h = mat('chalkhand', (0.82, 0.82, 0.78), 0.9, vary=0.2, bump=0, emit=(0.8, 0.8, 0.75), emit_k=0.12)
    q = T(0.0, -0.18, 0.06) @ R(8, 'Z') @ T(-0.02, -0.35, 0.02)
    ball(0.07, h, xf=q, sy=0.2, sz=0.9, seg=14)
    for a in (-34, -12, 10, 32):
        ball(0.026, h, xf=q @ R(a) @ T(0, 0, 0.12), sy=0.35, sz=2.0, seg=10)
    ball(0.026, h, xf=q @ R(74) @ T(0, 0, 0.09), sy=0.35, sz=1.6, seg=10)
    return dict(pitch=15)


@of('tallis')
def tallis_whistle():  # One blast for the dog. Two, and he had seen you, sit still.
    b, g = brass(), gold()
    x = T(-0.02, 0, -0.04) @ R(38)
    # a bosun's call: the ball, the pipe, the keel under it
    ball(0.3, g, xf=x @ T(-0.52, 0, 0.0), seg=40)
    ring(0.07, 0.03, ink(), xf=x @ T(-0.5, -0.02, 0.29), n=30, seg=8)
    tube([(-0.4, 0, 0.27), (0.1, 0, 0.25), (0.62, 0, 0.13), (0.98, 0, 0.0)], [0.06, 0.07, 0.085, 0.1], g, xf=x, n=40, seg=20)
    plate([(-0.34, 0.2), (0.62, 0.08), (0.56, -0.16), (0.2, -0.1), (-0.1, -0.2), (-0.36, -0.1)], 0.05, b, xf=x, bevel=0.012, smooth_n=50)
    for t in (0.0, 0.36, 0.7):
        ring(0.085, 0.024, b, xf=x @ T(t, 0, 0.255 - 0.18 * t * t) @ R(90 + 14 * t), n=30, seg=8)
    ring(0.12, 0.028, b, xf=x @ T(0.24, 0, -0.24) @ R(90, 'X'), n=36, seg=8)
    # its lanyard, with a knot for each of them: nine
    pts = [(-0.02, -0.02, -0.36), (0.3, -0.1, -0.72), (0.02, -0.12, -0.92), (-0.5, -0.1, -0.84), (-0.86, -0.06, -0.46), (-0.92, 0.0, 0.1), (-0.74, 0.04, 0.6), (-0.3, 0.06, 0.88), (0.2, 0.08, 0.86)]
    c = cloth('lanyard', (0.72, 0.66, 0.54), bump=0.7, bump_scale=30)
    path = smooth_path(pts, 120)
    tube(path, 0.03, c, n=120, seg=8, smooth=False)
    for i in range(9):
        v = path[8 + i * 12]
        ball(0.062, c, xf=T(*v), seg=14, bumps=0.15)
    e = ember(3.0, 'blown', (1.0, 0.6, 0.2))
    for i, r in enumerate((0.14, 0.24, 0.34)):
        tube([(r * math.cos(a), 0, 0.42 + r * math.sin(a)) for a in np.linspace(math.radians(40), math.radians(140), 14)], [0.008, 0.024 - 0.005 * i, 0.008], e, xf=x @ T(-0.5, 0, -0.06), n=14, seg=6)
    return dict(pitch=8)


SCHOOL = ['allbright_bell', 'farthing_ring', 'tallis_lamp', 'tallis_jersey', 'tallis_cap', 'tallis_gloves', 'tallis_boots', 'tallis_whistle']
CHERISHED_24 = ['pym_apron', 'holloway_blanket', 'skerry_lamp', 'turley_lamp', 'quick_ring', 'grange_ring', 'dale_cap', 'cobb_hood', 'dray_gloves', 'thornley_mitts', 'duchess_boots', 'last_boots', 'candless_pin', 'hythe_pin',
                'plum_hook', 'attley_lamp', 'ostrey_bell', 'sparrow_boots', 'barrow_spade', 'fipps_gloves', 'thrupp_key', 'edric_hood', 'dapper_staff', 'loom_pin']
BELONGINGS_24 = [f'{w}_{t}' for w, ts in (('voss', 'lantern apron gloves ring'), ('wroe', 'lantern boots cap pin'), ('slate', 'lantern gloves clogs shawl'), ('thorpe', 'lamp gloves cap spoon'), ('tasker', 'lamp cardigan slippers ring'), ('pellow', 'lamp ring gloves brooch')) for t in ts.split()]
