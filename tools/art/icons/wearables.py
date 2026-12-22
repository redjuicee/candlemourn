"""Hoods, gloves, boots and brooches (32 keepsakes), and three things of the house: a penny, a bundle, a door.

Each function builds one object; the comment is the line it has to show."""
from keepsakes import keepsake
from lib import *

THINGS = {}


def thing(f):
    THINGS[f.__name__] = f
    return f


# ------------------------------------------------------------------ hoods

def cowl(m, lining=None, face=58, cape=0.95, hem=-0.92, gap=7, lower=14, pleats=6, amp=0.05, seed=1, xf=None, solid=0.045, peak=0.0):
    """A hood on nobody, with a short cape."""
    rows = [(1.06 + peak, 0.01, 0.01, 0.16), (1.02, 0.2, 0.24, 0.12), (0.86, 0.43, 0.48, 0.06), (0.5, 0.56, 0.6, 0.0), (0.12, 0.52, 0.52, 0.02), (-0.12, 0.44, 0.42, 0.04),
            (-0.26, 0.56, 0.46, 0.03), (-0.45, cape * 0.86, 0.56, 0.0), (hem, cape, 0.64, 0.0)]
    f = PchipInterpolator([0, 0.04, 0.14, 0.32, 0.5, 0.6, 0.68, 1.0], [0, face * 0.7, face, face, face * 0.75, gap * 0.6, gap * 0.6, lower])
    robe(rows, m, lining or void(), open=lambda v: float(f(v)), pleats=pleats, amp=amp, seed=seed, solid=solid, xf=xf)


def edge(m, face=58, r=0.035, y=0.0, xf=None):
    """The rolled edge round the face, where the light catches."""
    a = math.radians(face)
    pts = [(-0.36, -0.29, -0.06), (-0.5 * math.sin(a) - 0.02, -0.33, 0.2), (-0.5 * math.sin(a) - 0.03, -0.34, 0.52), (-0.33, -0.28, 0.86), (0, -0.16, 1.0),
           (0.33, -0.28, 0.86), (0.5 * math.sin(a) + 0.03, -0.34, 0.52), (0.5 * math.sin(a) + 0.02, -0.33, 0.2), (0.36, -0.29, -0.06)]
    tube([(x, q + y, z) for x, q, z in pts], r, m, n=80, seg=12, xf=xf)


def bow(m, xf, k=1.0, tail=0.5):
    for s in (-1, 1):
        tube([(0, 0, 0), (s * 0.16 * k, -0.04, 0.1 * k), (s * 0.3 * k, -0.02, 0.04 * k), (s * 0.18 * k, 0.0, -0.05 * k), (0, 0, 0)], [0.025 * k, 0.05 * k, 0.065 * k, 0.05 * k, 0.025 * k], m, n=30, seg=10, flat=0.5, xf=xf)
        tube([(0, 0, 0), (s * 0.08 * k, -0.03, -tail * 0.45), (s * 0.13 * k, -0.01, -tail)], [0.03 * k, 0.04 * k, 0.055 * k], m, n=20, seg=10, flat=0.4, xf=xf)
    ball(0.06 * k, m, xf=xf, seg=16)


@keepsake
def haymaking_hood():  # One hood between three sisters. They freckled in turns.
    c = cloth('hay', (0.62, 0.47, 0.27), bump=0.6, bump_scale=30)
    cowl(c, cloth('hay_in', (0.3, 0.2, 0.1)), face=62, pleats=8, amp=0.045, seed=3)
    # a wide stiff brim against the sun
    v = []
    for j in range(60):
        a = math.radians(-118 + 236 * j / 59)
        for q in (0, 1):
            r = 0.52 + 0.36 * q * (0.55 + 0.45 * math.cos(a * 0.76))
            v.append((r * math.sin(a), -0.34 - 0.26 * q * math.cos(a * 0.7), 0.42 + r * math.cos(a) * 1.12))
    mesh(v, grid_faces(60, 2, False), c, smooth=180, solid=0.04)
    # three sisters, three ribbons
    for i, (x, rgb) in enumerate(((-0.24, (0.42, 0.07, 0.04)), (0.02, (0.55, 0.33, 0.06)), (0.27, (0.12, 0.16, 0.22)))):
        bow(cloth(f'rib{i}', rgb, bump=0.2), T(x, -0.62, -0.3 - 0.05 * (i % 2)), 0.62, 0.52 - 0.08 * i)
    h = mat('straw', (0.72, 0.5, 0.18), 0.7, vary=0.3, bump=0.2)
    for x, z, a in ((0.36, 1.0, 40), (0.44, 0.98, 58), (0.5, 0.9, 72)):
        tube([(x, -0.3, z), (x + 0.4 * math.sin(math.radians(a)), -0.34, z + 0.4 * math.cos(math.radians(a)))], [0.022, 0.014], h, n=8, seg=8)
        ball(0.045, h, xf=T(x + 0.42 * math.sin(math.radians(a)), -0.34, z + 0.42 * math.cos(math.radians(a))) @ R(a), sz=2.2, seg=12)
    return dict(pitch=10)


@keepsake
def bee_veil():  # The bees got in once. He stood still and finished his pipe.
    s = mat('strawhat', (0.6, 0.42, 0.18), 0.7, vary=0.25, scale=14, bump=0.8, bump_scale=30)
    lathe(curve_prof([(0.001, 1.08), (0.26, 1.06), (0.4, 0.96), (0.43, 0.72), (0.5, 0.68), (0.96, 0.6), (0.98, 0.58)], 34), s, solid=0.045, wob=0.012, lining=void())
    ring(0.435, 0.055, cloth('hatband', (0.14, 0.09, 0.06)), xf=T(0, 0, 0.76))
    net = mat('net', (0.62, 0.55, 0.42), 0.8, vary=0.1, bump=0)
    prof = lambda q: (0.8 + 0.1 * math.sin(q * PI) - 0.24 * q ** 3, 0.6 - 1.35 * q)
    for i in range(15):
        r, z = prof(i / 14)
        ring(r, 0.009, net, xf=T(0, 0, z), n=80, seg=6)
    for j in range(36):
        a = 2 * PI * j / 36
        tube([(prof(q)[0] * math.cos(a), prof(q)[0] * math.sin(a), prof(q)[1]) for q in np.linspace(0, 1, 12)], 0.009, net, n=12, seg=6, smooth=False)
    ring(0.58, 0.045, cloth('drawstring', (0.5, 0.38, 0.24)), xf=T(0, 0, -0.77))
    # the pipe, still going
    o = oak()
    lathe(curve_prof([(0.001, -0.16), (0.1, -0.14), (0.14, 0.0), (0.12, 0.14), (0.09, 0.14)], 18), o, xf=T(-0.22, -0.5, -0.22), solid=0.02)
    tube([(-0.16, -0.5, -0.3), (0.05, -0.4, -0.24), (0.22, -0.2, -0.06)], [0.045, 0.034, 0.03], ink(), n=18)
    ball(0.075, ember(5), xf=T(-0.22, -0.5, -0.09), sz=0.5, seg=14)
    y, k = mat('bee', (0.8, 0.4, 0.04), 0.6, bump=0.2, emit=(1, 0.4, 0.03), emit_k=0.15), ink()
    w = mat('wing', (0.7, 0.72, 0.75), 0.2, vary=0, bump=0, sss=0.3)
    for x, z, a, q in ((-0.62, 0.12, 20, 1), (0.5, 0.26, -30, -1), (0.78, -0.42, 10, 1), (-0.52, -0.62, -15, -1), (0.24, -0.58, 25, 1)):
        xf = T(x, -0.92, z) @ R(a) @ S(1.25)
        for i in range(5):
            ball(0.062 - 0.007 * abs(i - 2), y if i % 2 else k, xf=xf @ T((i - 2) * 0.04, 0, 0), seg=14)
        for d in (-20, 25):
            ball(0.075, w, xf=xf @ R(d) @ T(0, 0, 0.1), sx=0.5, sy=0.2, seg=12)
    return dict(pitch=14)


@keepsake
def choir_hood():  # Deep enough to sleep in. The abbot only looked at the front row.
    r = cloth('choir', (0.17, 0.035, 0.03), bump=0.4, sheen=0.5)
    cowl(r, void(), face=54, pleats=7, amp=0.05, seed=7)
    edge(r, 54, 0.05)
    # a pillow, where a face should be
    p = cloth('pillow', (0.75, 0.66, 0.5), bump=0.3, bump_scale=18, vary=0.1)
    plate([(-0.4, -0.5), (0, -0.42), (0.4, -0.5), (0.36, 0), (0.42, 0.5), (0, 0.43), (-0.42, 0.5), (-0.36, 0)], 0.42, p, xf=T(0.02, -0.06, 0.34) @ R(14), bevel=0.19, smooth_n=70)
    for a in np.linspace(-0.5, 0.5, 4):
        tube([(a * 0.5 - 0.06, -0.36, 0.5), (a * 0.6, -0.38, 0.34), (a * 0.4 + 0.02, -0.35, 0.18)], [0.004, 0.012, 0.004], cloth('crease', (0.42, 0.34, 0.24)), n=14, seg=6)
    # white pleated collar over the cape
    w = cloth('surplice', (0.78, 0.7, 0.56), bump=0.25, vary=0.08)
    v = []
    for i in range(5):
        q = i / 4
        for j in range(200):
            a = 0.12 + (2 * PI - 0.24) * j / 199
            k = 1 + 0.05 * q * math.sin(a * 26)
            v.append((math.sin(a) * (0.5 + 0.36 * q) * k, 0.03 - math.cos(a) * (0.44 + 0.2 * q) * k, -0.2 - 0.2 * q))
    mesh(v, [f[::-1] for f in grid_faces(5, 200, False)], w, smooth=180, solid=0.03)


@keepsake
def rain_hood():  # It has kept the wet off four people and a cake.
    o = mat('oil2', (0.15, 0.17, 0.11), 0.36, vary=0.4, scale=3, bump=0.3, bump_scale=5, coat=0.35)
    cowl(o, void(), face=52, pleats=5, amp=0.05, seed=12, cape=1.0)
    edge(o, 52, 0.045)
    w = mat('water', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    for x, z, k in ((-0.86, -1.06, 1.1), (0.84, -1.1, 1.0), (-0.52, 0.62, 0.8), (0.6, 0.4, 0.9), (0.95, -0.7, 0.8)):
        lathe(curve_prof([(0.001, 0.15), (0.02, 0.09), (0.06, -0.02), (0.04, -0.08), (0.001, -0.095)], 16), w, xf=T(x, -0.62, z) @ S(k), seg=20)
    # the cake, dry
    sp = mat('sponge', (0.72, 0.42, 0.15), 0.85, vary=0.25, scale=12, bump=0.6, bump_scale=30)
    ic = mat('icing', (0.82, 0.72, 0.58), 0.4, vary=0.05, bump=0.05, sss=0.3)
    jam = mat('jam', (0.4, 0.03, 0.02), 0.25, bump=0, coat=0.5)
    c = T(0.02, -0.95, -0.86)
    for z, h, m, r in ((0.0, 0.17, sp, 0.42), (0.17, 0.05, jam, 0.425), (0.22, 0.17, sp, 0.42), (0.39, 0.06, ic, 0.44)):
        a = np.linspace(-0.2, PI * 1.55, 60)
        pts = [(0, 0)] + [(r * math.cos(t), r * math.sin(t)) for t in a]
        plate(pts, h, m, xf=c @ T(0, 0, z + h / 2) @ R(-90, 'X') @ R(90), bevel=0.012)
    lathe([(0.001, -0.03), (0.6, -0.02), (0.62, 0.02), (0.55, 0.0), (0.001, 0.0)], bone(), xf=c, sharp=30)
    ball(0.075, mat('cherry', (0.5, 0.02, 0.02), 0.15, bump=0, coat=1.0), xf=c @ T(-0.12, -0.12, 0.5), seg=18)
    return dict(pitch=20)


@keepsake
def knitted_cap():  # Her first. The ears are for some other kind of head.
    a_, b_ = cloth('capa', (0.42, 0.2, 0.09), bump=0.5, bump_scale=40), cloth('capb', (0.62, 0.52, 0.38), bump=0.5, bump_scale=40)
    # every rib is a row of stitches over the crown
    n = 34
    lathe([(0.8 * math.sin(a), 0.9 * math.cos(a)) for a in np.linspace(0.01, PI / 2, 20)], cloth('capin', (0.2, 0.1, 0.05)), xf=T(0, 0, -0.28), squash=0.92)
    for j in range(n):
        t = 2 * PI * j / n
        if math.sin(t) > 0.45:
            continue
        for i in range(9):
            p = 0.1 + 1.4 * i / 9
            q = p + 0.17
            f = lambda u, d: (0.82 * math.sin(u) * math.cos(t + d), 0.76 * math.sin(u) * math.sin(t + d), -0.28 + 0.92 * math.cos(u))
            m = b_ if i in (4, 5) else a_
            w = 0.018 + 0.052 * math.sin(p)
            for s in (-1, 1):
                tube([f(p, s * 0.075), f(q, s * 0.02)], [w, w * 0.8], m, n=4, seg=8)
    ring(0.8, 0.12, b_, xf=T(0, 0, -0.42) @ S(1, 0.94, 1), wide=1.5)
    for j in range(40):
        t = -PI * j / 39
        tube([(0.93 * math.cos(t), 0.87 * math.sin(t), -0.24), (0.95 * math.cos(t), 0.89 * math.sin(t), -0.6)], 0.045, b_, n=4, seg=8)
    # one ear up, one ear thinking about it
    for x, an, k in ((-0.52, -22, 1.0), (0.56, 48, 0.86)):
        xf = T(x, -0.08, 0.34) @ R(an) @ S(k)
        plate([(-0.24, -0.1), (0.24, -0.1), (0.16, 0.3), (0, 0.62), (-0.16, 0.3)], 0.16, a_, xf=xf, bevel=0.06, smooth_n=40)
        plate([(-0.12, 0), (0.12, 0), (0.08, 0.25), (0, 0.44), (-0.08, 0.25)], 0.05, b_, xf=xf @ T(0, -0.09, 0), bevel=0.02, smooth_n=30)
    tube([(0.72, -0.6, -0.55), (0.86, -0.66, -0.78), (0.72, -0.68, -0.92), (0.88, -0.7, -1.06)], 0.03, a_, n=30, seg=8)
    return dict(pitch=12)


@keepsake
def widow_hood():  # Black for a year. Then she put the red ribbon back.
    b = cloth('widow', (0.05, 0.045, 0.05), bump=0.4, sheen=0.8)
    cowl(b, void(), face=56, pleats=8, amp=0.055, seed=5)
    edge(b, 56, 0.04)
    lace = cloth('lace', (0.13, 0.12, 0.13), bump=0.3)
    for i in range(27):   # a scalloped hem
        a = -1.45 + 2.9 * i / 26
        ring(0.055, 0.016, lace, xf=T(0.97 * math.sin(a), -0.66 * math.cos(a), -0.96) @ R(math.degrees(a), 'Z') @ R(90, 'X'), n=18, seg=6)
    r = cloth('red', (0.62, 0.035, 0.025), bump=0.15, sheen=0.6)
    bow(r, T(0, -0.56, -0.16), 1.5, 0.72)


@keepsake
def rudge_hood():  # Thea Rudge's night hood. She knew which boards. The baby never woke.
    c = cloth('night', (0.4, 0.4, 0.42), bump=0.8, bump_scale=26)
    cowl(c, cloth('night_in', (0.35, 0.2, 0.11)), face=60, pleats=5, amp=0.045, seed=16, cape=0.98)
    f = cloth('nightfur', (0.72, 0.63, 0.48), bump=1.0, bump_scale=22)
    edge(f, 60, 0.085)
    # her light, held low
    br = brass()
    x = T(0.0, -0.92, -0.98)
    lathe(curve_prof([(0.001, 0.0), (0.24, 0.0), (0.33, 0.07), (0.35, 0.1)], 14), br, xf=x, solid=0.025)
    ring(0.1, 0.022, br, xf=x @ T(0.42, 0, 0.07) @ R(90, 'X'), n=30)
    candle(0.34, 0.1, xf=x @ T(0, 0, 0.02), seed=3)
    flame(0.36, x @ T(0.01, 0, 0.42), light=26)
    point((0, -0.25, 0.3), 5)
    return dict(pitch=14)


@keepsake
def tunny_hood():  # Rafe Tunny's well hood. It was dark down there, so he hit it. It was the bucket.
    c = cloth('well', (0.085, 0.1, 0.095), bump=0.7, bump_scale=20)
    cowl(c, cloth('well_in', (0.3, 0.09, 0.02), emit=(1, 0.3, 0.04), emit_k=0.5), face=56, pleats=6, amp=0.06, seed=22)
    edge(c, 56, 0.05)
    # darker outside than in: something in there is alight
    flame(0.5, T(0, 0.02, 0.18), light=26, k=7)
    st = mat('stave', (0.26, 0.15, 0.075), 0.65, vary=0.4, scale=8, bump=0.5, bump_scale=18)
    b = T(0.34, -0.98, -0.96) @ R(10) @ S(0.84)
    v = [(0.36, 0), (0.43, 0.3), (0.5, 0.6)]
    lathe(v, st, xf=b, solid=0.05, lining=void(), seg=22, sharp=8)
    lathe([(0.001, 0.02), (0.36, 0.02)], st, xf=b)
    for r, z in ((0.385, 0.1), (0.475, 0.48)):
        ring(r, 0.028, iron(), xf=b @ T(0, 0, z), wide=2.0)
    tube([(-0.49, 0, 0.56), (-0.44, -0.2, 0.84), (0, -0.3, 0.98), (0.44, -0.2, 0.84), (0.49, 0, 0.56)], 0.026, iron(), xf=b, n=40)
    # where he hit it
    g = rng(3)
    for i in range(6):
        a = 2 * PI * i / 6
        tube([(-0.16, -0.46, 0.3), (-0.16 + 0.1 * math.cos(a), -0.47, 0.3 + 0.1 * math.sin(a)), (-0.16 + 0.19 * math.cos(a + g.uniform(-.3, .3)), -0.46, 0.3 + 0.19 * math.sin(a))], [0.022, 0.014, 0.003], void(), xf=b, n=10, seg=6)
    ball(0.08, void(), xf=b @ T(-0.16, -0.455, 0.3), sy=0.3, seg=14)
    return dict(pitch=16)


# ------------------------------------------------------------------ gloves

FINGERS = ((-0.17, 0.36, -8), (-0.05, 0.44, -2), (0.075, 0.42, 3), (0.19, 0.32, 10))


def glove(m, xf, right=True, cuff=None, cuff_h=0.3, cuff_w=0.29, short=1.0, fat=1.0, spread=1.0, thumb=1.0, tip=None, depth=0.18):
    """A glove standing on its cuff, back of the hand to the front."""
    s = 1 if right else -1
    xf = xf @ S(s, 1, 1)
    plate([(-0.21, -0.26), (0.21, -0.26), (0.27, 0.03), (0.26, 0.3), (-0.24, 0.3), (-0.26, 0.03)], depth, m, xf=xf, bevel=0.08, smooth_n=44)
    ends = []
    for x, ln, an in FINGERS:
        ln *= short
        q = xf @ T(x, 0, 0.22) @ R(an * spread)
        tube([(0, 0, 0), (0, -0.01, ln * .6), (0, -0.02, ln)], [0.076 * fat, 0.078 * fat, 0.064 * fat], m, n=14, xf=q)
        if short >= 0.6:
            ball(0.064 * fat, tip or m, xf=q @ T(0, -0.02, ln), seg=16)
        else:
            ball(0.058 * fat, void(), xf=q @ T(0, -0.02, ln), sz=0.35, seg=16)
            ring(0.062 * fat, 0.018, m, xf=q @ T(0, -0.02, ln), n=24, seg=8)
        ends.append(q @ Vector((0, -0.02, ln)))
    q = xf @ T(-0.18, -0.03, -0.04) @ R(-50)
    tl = 0.34 * thumb
    tube([(0, 0, 0), (0, -0.01, tl * 0.6), (0.03, -0.02, tl)], [0.1 * fat, 0.088 * fat, 0.072 * fat], m, n=14, xf=q)
    ball(0.071 * fat, tip or m, xf=q @ T(0.03, -0.02, tl), seg=16)
    ends.append(q @ Vector((0.03, -0.02, tl)))
    if cuff:
        lathe(curve_prof([(0.215, 0.02), (cuff_w * 0.86, -cuff_h * 0.4), (cuff_w, -cuff_h)], 12), cuff, xf=xf @ T(0, 0, -0.22), squash=0.55, solid=0.035, lining=void())
    return ends


def seams(m, xf, right=True, r=0.012):
    """Three raised lines on the back of the hand."""
    s = 1 if right else -1
    for x in (-0.11, 0.015, 0.135):
        tube([(s * x, -0.105, 0.2), (s * x * 0.8, -0.115, 0.04), (s * x * 0.7, -0.105, -0.1)], [r, r * 1.2, r * 0.5], m, xf=xf, n=12, seg=8)


def mitten(m, xf, right=True, cuff=None, stripe=None):
    s = 1 if right else -1
    xf = xf @ S(s, 1, 1)
    ball(0.36, m, xf=xf @ T(0.0, 0, 0.12), sx=0.84, sy=0.42, sz=1.35, seg=36, bumps=0.02)
    q = xf @ T(-0.17, -0.02, -0.08) @ R(-42)
    ball(0.13, m, xf=q @ T(0, 0, 0.16), sy=0.8, sz=1.7, seg=22)
    c = cuff or m
    for j in range(18):   # ribbing
        t = 2 * PI * j / 18
        tube([(0.24 * math.cos(t), 0.12 * math.sin(t), -0.24), (0.25 * math.cos(t), 0.13 * math.sin(t), -0.56)], 0.048, c, xf=xf, n=4, seg=8)
    if stripe:
        for z, rr in ((0.24, 0.302), (0.12, 0.312)):
            ring(rr, 0.022, stripe, xf=xf @ T(0, 0, z) @ S(1, 0.5, 1), n=60, seg=8)


@keepsake
def odd_gloves():  # Two people lost one each, and it was cold.
    a, b = leather(), cloth('oddwool', (0.2, 0.25, 0.17), bump=1.0, bump_scale=30)
    x1 = T(-0.42, 0.1, 0.1) @ R(-12) @ S(1.25)
    glove(a, x1, True, cuff=a, cuff_h=0.34, cuff_w=0.31)
    seams(mat('oddseam', (0.4, 0.22, 0.11), 0.6), x1, True, 0.014)
    ring(0.24, 0.024, brass(), xf=x1 @ T(0, 0, -0.3) @ S(1, 0.55, 1), n=50, seg=10)
    x2 = T(0.42, -0.22, -0.14) @ R(13) @ S(1.02)
    glove(b, x2, False, cuff=cloth('oddcuff', (0.6, 0.48, 0.3), bump=1.0, bump_scale=26), cuff_h=0.36, cuff_w=0.25, fat=1.18)
    return dict(pitch=10)


@keepsake
def hedger_gloves():  # He always told the hedge what he was about to do to it.
    h = mat('hedge', (0.36, 0.2, 0.09), 0.55, vary=0.45, bump=0.5, bump_scale=12)
    x1 = T(0.32, 0.12, 0.06) @ R(10) @ S(1.22)
    glove(h, x1, True, cuff=h, cuff_h=0.62, cuff_w=0.4, fat=1.14)
    x2 = T(-0.36, -0.14, 0.02) @ R(-9) @ S(1.22)
    glove(h, x2, False, cuff=h, cuff_h=0.62, cuff_w=0.4, fat=1.14)
    for x, r in ((x1, True), (x2, False)):
        seams(ink(), x, r)
        stitch([(-0.32, -0.21, -0.76), (0, -0.24, -0.76), (0.32, -0.21, -0.76)], bone(), n=9, r=0.012, xf=x)
    # a bramble, told
    gr = mat('bramble', (0.16, 0.2, 0.06), 0.6, bump=0.3)
    path = [(-1.08, -0.3, -0.66), (-0.6, -0.5, -0.38), (-0.1, -0.52, -0.42), (0.4, -0.42, -0.24), (0.86, -0.36, 0.12), (1.12, -0.3, 0.5)]
    tube(path, [0.035, 0.045, 0.045, 0.04, 0.03, 0.012], gr, n=60)
    p = smooth_path(path, 23)
    for i in range(1, 22):
        a = 60 if i % 2 else 150
        q = T(*p[i]) @ R(a + 30)
        lathe([(0.03, 0.02), (0.012, 0.09), (0.001, 0.15)], bone(), xf=q, seg=10)
    lf = mat('leaf', (0.13, 0.2, 0.05), 0.6, vary=0.3, bump=0.4)
    for k, a in ((3, -30), (9, 160), (17, -20)):
        for d in (-40, 0, 40):
            plate([(0, 0), (0.08, 0.1), (0.07, 0.2), (0, 0.3), (-0.07, 0.2), (-0.08, 0.1)], 0.02, lf, xf=T(p[k][0], p[k][1] - 0.05, p[k][2]) @ R(a + d), bevel=0.006, smooth_n=26)
    return dict(pitch=10)


@keepsake
def church_gloves():  # She took one off to shake his hand. He told people.
    w = cloth('kid', (0.8, 0.72, 0.6), bump=0.15, vary=0.08, sheen=0.5)
    x1 = T(0.2, 0.1, 0.12) @ R(16) @ S(1.28)
    glove(w, x1, True, cuff=w, cuff_h=0.52, cuff_w=0.3, fat=0.86)
    seams(cloth('kidseam', (0.5, 0.42, 0.32)), x1, True)
    # the other one, taken off and laid across
    x2 = T(-0.16, -0.36, -0.5) @ R(-72) @ S(1.2)
    glove(w, x2, False, cuff=w, cuff_h=0.5, cuff_w=0.27, fat=0.78, spread=0.5, depth=0.12)
    seams(cloth('kidseam', (0.5, 0.42, 0.32)), x2, False)
    for x in (x1, x2):
        for i in range(3):
            ball(0.035, mat('pearl', (0.85, 0.78, 0.7), 0.12, vary=0.03, bump=0, coat=1, sss=0.3), xf=x @ T(0.0, -0.16 - 0.015 * i, -0.36 - 0.12 * i), seg=14)
        for i in range(13):   # a lace edge
            a = -PI * i / 12
            ring(0.034, 0.011, w, xf=x @ T(0.3 * math.cos(a), 0.17 * math.sin(a), -0.76) @ R(90, 'X'), n=16, seg=6)
    return dict(pitch=12)


@keepsake
def market_mitts():  # No fingers, for counting change. No change, most weeks.
    c = cloth('mitt', (0.3, 0.14, 0.1), bump=1.0, bump_scale=26)
    d = cloth('mittcuff', (0.5, 0.4, 0.27), bump=1.0, bump_scale=26)
    x1 = T(-0.4, 0.12, 0.1) @ R(-10) @ S(1.35)
    x2 = T(0.42, -0.14, 0.02) @ R(11) @ S(1.35)
    for x, r in ((x1, True), (x2, False)):
        glove(c, x, r, cuff=None, short=0.42, fat=1.16, thumb=0.6)
        for j in range(16):
            t = 2 * PI * j / 16
            tube([(0.21 * math.cos(t), 0.11 * math.sin(t), -0.2), (0.23 * math.cos(t), 0.13 * math.sin(t), -0.56)], 0.05, d, xf=x, n=4, seg=8)
        ring(0.265, 0.02, d, xf=x @ T(0, 0, 0.05) @ S(1, 0.42, 1), n=50, seg=8)
    # the week's takings
    coin(T(0.02, -0.5, -0.86) @ R(-66, 'X') @ R(-12), 0.23)
    return dict(pitch=14)


def coin(xf, r=0.5, m=None, face=True, hot=0.0):
    """A penny with a candle on it, lying in x-z with its face to -y."""
    m = m or mat('copper', (0.85, 0.36, 0.15), 0.38, 1.0, vary=0.45, bump=0.2, bump_scale=7, edge=1.0)
    lathe([(0.001, -0.05), (0.96, -0.05), (1.0, -0.03), (1.0, 0.03), (0.97, 0.055), (0.88, 0.055), (0.85, 0.03), (0.001, 0.03)], m, xf=xf @ S(r) @ R(90, 'X'), sharp=30, seg=72)
    if face:
        f = xf @ S(r)
        plate([(-0.13, -0.56), (0.13, -0.56), (0.13, 0.08), (-0.13, 0.08)], 0.09, m, xf=f @ T(0, -0.05, 0), bevel=0.03)
        plate([(-0.34, -0.66), (0.34, -0.66), (0.3, -0.55), (-0.3, -0.55)], 0.09, m, xf=f @ T(0, -0.05, 0), bevel=0.02)
        plate([(0, 0.62), (0.12, 0.38), (0.13, 0.24), (0, 0.13), (-0.13, 0.24), (-0.1, 0.38)], 0.1, ember(hot) if hot else m, xf=f @ T(0.01, -0.05, 0), bevel=0.03, smooth_n=30)
        for i in range(24):
            a = 2 * PI * i / 24
            ball(0.028, m, xf=f @ T(0.76 * math.sin(a), -0.045, 0.76 * math.cos(a)), seg=8)


@keepsake
def farrier_gloves():  # The horse stood on this one. He had just taken his hand out.
    g = mat('farrier', (0.2, 0.11, 0.065), 0.5, vary=0.5, bump=0.5, bump_scale=10)
    x1 = T(0.0, 0.05, 0.02) @ R(-14) @ S(1.5)
    glove(g, x1, True, cuff=g, cuff_h=0.38, cuff_w=0.35, fat=1.16, spread=1.7, depth=0.1)
    # the shoe, exactly where the hand was
    i_ = steel()
    pts = [(0.36 * math.cos(math.radians(d)), 0.42 * math.sin(math.radians(d))) for d in np.linspace(-62, 242, 40)]
    inn = [(0.23 * math.cos(math.radians(d)), 0.29 * math.sin(math.radians(d))) for d in np.linspace(236, -56, 40)]
    s = T(0.0, -0.28, 0.05) @ R(16)
    plate([*pts, *inn], 0.09, i_, xf=s, bevel=0.025)
    for d in (-20, 10, 40, 140, 170, 200):
        a = math.radians(d)
        box(0.05, 0.03, 0.05, void(), xf=s @ T(0.295 * math.cos(a), -0.045, 0.355 * math.sin(a)) @ R(-d), bevel=0.005)
    nails = iron()
    for x, z, a in ((-0.82, -0.9, 60), (-0.62, -0.98, 100), (0.72, -0.96, 40)):
        xf = T(x, -0.4, z) @ R(a)
        tube([(0, 0, -0.14), (0, 0, 0.14)], [0.008, 0.026], nails, xf=xf, n=6, seg=6)
        box(0.075, 0.05, 0.04, nails, xf=xf @ T(0, 0, 0.15), bevel=0.01)
    return dict(pitch=10)


@keepsake
def string_mittens():  # Threaded through both sleeves, so he lost the coat instead.
    c = cloth('mit', (0.45, 0.1, 0.06), bump=1.0, bump_scale=26)
    d = cloth('mitw', (0.7, 0.6, 0.45), bump=1.0, bump_scale=26)
    x1 = T(-0.56, 0, -0.34) @ R(168) @ S(1.12)
    x2 = T(0.52, -0.1, -0.5) @ R(-170) @ S(1.12)
    mitten(c, x1, True, d, d)
    mitten(c, x2, False, d, d)
    a, b = x1 @ Vector((0, 0, -0.56)), x2 @ Vector((0, 0, -0.56))
    tube([a, (-0.62, 0, 0.6), (-0.3, 0, 0.92), (0.05, 0, 0.8), (0.1, -0.03, 0.62), (-0.04, -0.05, 0.58), (-0.06, -0.02, 0.76), (0.28, 0, 0.94), (0.58, 0, 0.55), b], 0.036, d, n=140, seg=10)
    return dict(pitch=8)


@keepsake
def hollis_gloves():  # Brother Hollis's gloves. Mostly he carried them. People wanted the hands.
    c = cloth('hollis', (0.3, 0.2, 0.12), bump=0.9, bump_scale=26)
    d = cloth('holliscuff', (0.55, 0.44, 0.3), bump=1.0, bump_scale=24)
    x1 = T(-0.42, 0.04, -0.06) @ R(-9) @ S(1.3)
    x2 = T(0.42, 0.0, -0.06) @ R(9) @ S(1.3)
    warm = pane_mat('warmth', (1.0, 0.34, 0.06), 3.2, cx=0.0, cz=0.0, r=0.95, clear=0.0, streak=0.3)
    for x, r in ((x1, True), (x2, False)):
        glove(c, x, r, cuff=d, cuff_h=0.34, cuff_w=0.28, fat=1.06)
        s = 1 if r else -1
        # the warmth is still in the palms
        plate([(0.02 * s, -0.16), (0.16 * s, -0.04), (0.14 * s, 0.14), (0, 0.2), (-0.14 * s, 0.13), (-0.13 * s, -0.06)], 0.03, warm, xf=x @ T(0, -0.1, 0.02), bevel=0.012, smooth_n=40)
    flame(0.4, T(0, -0.34, -0.22), light=30)
    for s in (-1, 1):
        tube([(s * 0.1, -0.1, 0.5), (s * 0.02, -0.1, 0.72), (s * 0.14, -0.1, 0.94), (s * 0.05, -0.1, 1.12)], [0.004, 0.02, 0.022, 0.002], mat('steam', (0.6, 0.55, 0.5), 0.9, vary=0, bump=0, emit=(1, 0.6, 0.35), emit_k=0.35), n=30, seg=8)
    return dict(pitch=10)


@keepsake
def bram_gloves():  # Lettice Bram's counter gloves. Thumbs worn through. Nobody went home a penny short.
    c = cloth('bram', (0.17, 0.19, 0.22), bump=0.4)
    x1 = T(-0.32, 0.18, 0.16) @ R(-14) @ S(1.24)
    ends = glove(c, x1, True, cuff=c, cuff_h=0.36, cuff_w=0.27, fat=0.98, tip=None)
    seams(cloth('bramseam', (0.42, 0.42, 0.42)), x1)
    x2 = T(0.42, 0.1, 0.12) @ R(12) @ S(1.2)
    ends2 = glove(c, x2, False, cuff=c, cuff_h=0.36, cuff_w=0.27, fat=0.98)
    seams(cloth('bramseam', (0.42, 0.42, 0.42)), x2, False)
    for e in (ends[-1], ends2[-1]):   # the thumbs
        ball(0.075, ember(5), xf=T(e[0], e[1] - 0.05, e[2]), sy=0.6, seg=14)
    # a counted pile, warm on top
    for i in range(6):
        coin(T(-0.2 + 0.012 * math.sin(i * 2), -0.62, -1.0 + i * 0.052) @ R(-90, 'X'), 0.3, face=i == 5, hot=6 if i == 5 else 0)
    for i in range(3):
        coin(T(0.42, -0.66 + 0.02 * i, -1.0 + i * 0.052) @ R(-90, 'X'), 0.3, face=i == 2, hot=6 if i == 2 else 0)
    coin(T(0.9, -0.5, -0.8) @ R(18) @ R(20, 'Z'), 0.24, hot=5)
    point((0.0, -0.8, -0.5), 14)
    return dict(pitch=22)


# ------------------------------------------------------------------ boots

def boot(m, xf, top=0.85, r=0.3, foot=0.92, wide=0.27, flare=1.0, sole=None, heel=0.13, toe_up=0.0, wob=0.02, lining=None, seed=0, mouth=True, ankle=0.86, toe_h=0.3, sole_t=0.09):
    """A boot seen from the side, its toe to -x. The heel stands at x = r, the ground is z = -1."""
    zs = np.array([top, top * 0.5 + 0.05, 0.0, -0.36, -0.5, -0.62, -0.74, -0.88])
    lo = -1 + heel + sole_t * 0.4
    zs = np.interp(zs, [-0.88, -0.36, top], [lo, -0.36 + heel * 0.4, top])
    fx = np.array([-r * flare, -r * 0.98, -r * 0.92, -r * ankle, -r * 1.25, -foot * 0.62, -foot * 0.95, -foot]) + np.array([0, 0, 0, 0, 0, 0.02, 0, 0.02])
    bx = np.array([r * flare, r * 0.98, r * 0.96, r * ankle, r * 0.9, r * 0.98, r * 1.05, r * 1.0])
    wy = np.array([r * flare, r * 0.95, r * 0.92, r * 0.76, wide * 0.8, wide * 0.92, wide, wide * 0.94])
    t = np.linspace(0, 1, len(zs))
    f = [PchipInterpolator(t, q) for q in (zs, fx, bx, wy)]
    g = rng(seed)
    ph = g.uniform(0, 6.3, 4)
    v, nv, nu = [], 70, 64
    for i in range(nv):
        q = i / (nv - 1)
        z, a, b, w = (float(k(q)) for k in f)
        c, h = (a + b) / 2, (b - a) / 2
        crease = wob * math.exp(-((q - 0.42) / 0.16) ** 2)
        for j in range(nu):
            u = 2 * PI * j / nu
            k = 1 + crease * 1.6 * math.sin(26 * q + 2 * math.cos(u) + ph[0]) + wob * 0.6 * math.sin(3 * u + ph[1] + 5 * q)
            x = c + h * k * math.cos(u)
            # the toe is rounder and lower than the heel
            low = max(0.0, (c - x) / max(h, 0.01)) ** 2
            y = w * k * math.sin(u) * (1 - 0.18 * low)
            lift = toe_up * max(0.0, (-x - foot * 0.35) / foot) ** 1.5 * (1 if q > 0.5 else 0)
            v.append((x, y, z + lift))
    faces = grid_faces(nv, nu, True)
    faces.append(tuple((nv - 1) * nu + j for j in range(nu))[::-1])
    mesh(v, [q[::-1] for q in faces], m,  # the lining goes on the back of each face
          smooth=180, xf=xf, solid=0.04, lining=lining or void())
    if mouth:
        ring(1.0, 0.035 / r, m, xf=xf @ T(0, 0, top) @ S(r * flare, r * flare, r), n=60, seg=10)
    if sole:
        so = []
        for j in range(60):
            u = 2 * PI * j / 60
            x = (-foot + r) / 2 + (foot + r) / 2 * 1.06 * math.cos(u)
            nar = 1 - 0.28 * math.exp(-((x + foot * 0.12) / 0.24) ** 2)
            so.append((x, wide * 1.12 * math.sin(u) * nar))
        plate(so, sole_t, sole, xf=xf @ T(0, 0, -1 + heel + sole_t / 2 - 0.01) @ R(-90, 'X'), bevel=0.015)
        hl = [(r * 0.0 + (r * 1.02) * max(0.0, math.cos(a)) ** 0.8, wide * 0.92 * math.sin(a)) for a in np.linspace(-PI / 2, PI / 2, 24)]
        plate(hl, heel, sole, xf=xf @ T(0, 0, -1 + heel / 2) @ R(-90, 'X'), bevel=0.012)


def laces(m, xf, r=0.3, z0=-0.3, z1=0.6, n=5, eye=None, side=-1, tie=True, w=0.13):
    """Up the front of the shaft, seen from the side: crosses between two rows of eyelets."""
    for i in range(n):
        z = z0 + (z1 - z0) * i / (n - 1)
        a, b = math.radians(205), math.radians(248)
        p = lambda ang, zz: (r * 1.04 * math.cos(ang), r * 1.02 * math.sin(ang), zz)
        tube([p(a, z), p((a + b) / 2, z + 0.02), p(b, z + (z1 - z0) / n * 0.55)], 0.018, m, xf=xf, n=10, seg=8)
        for q in (a, b):
            ball(0.028, eye or brass(), xf=xf @ T(*p(q, z)), seg=10)
    if tie:
        bow(m, xf @ T(*[r * 1.12 * math.cos(math.radians(228)), r * 1.12 * math.sin(math.radians(228)), z1 + 0.05]), 0.6, 0.3)


def pair(f, a=(0.28, 0.42, 0.12), b=(-0.02, -0.12, 0.0), yaw=8, k=1.0):
    """One boot behind the other, and a little to the right."""
    f(T(*a) @ R(yaw - 16, 'Z') @ S(k), 0)
    f(T(*b) @ R(yaw, 'Z') @ S(k), 1)


@keepsake
def second_boots():  # He went in the best pair. These stayed on the mat.
    m = mat('second', (0.13, 0.075, 0.045), 0.48, vary=0.55, bump=0.5, bump_scale=9)
    pair(lambda x, i: (boot(m, x, top=0.62, r=0.29, foot=0.86, sole=ink(), wob=0.05, seed=i), laces(cloth('lace2', (0.45, 0.34, 0.2)), x, 0.29, -0.25, 0.45, 4)), a=(0.4, 0.42, 0.06), b=(0.04, -0.14, 0.06))
    t = cloth('mat', (0.36, 0.27, 0.16), bump=1.0, bump_scale=20)
    box(2.3, 1.36, 0.07, t, xf=T(0, 0.08, -0.98), bevel=0.03)
    for i in range(17):
        y = -0.56 + i * 0.08
        for s in (-1, 1):
            tube([(s * 1.14, y, -0.98), (s * 1.27, y + 0.02 * (i % 3 - 1), -1.0)], [0.024, 0.016], t, n=5, seg=6)
    for s in (-0.42, 0.52):
        box(2.31, 0.06, 0.012, cloth('matline', (0.4, 0.1, 0.05)), xf=T(0, s, -0.943), bevel=0.003)
    return dict(pitch=20)


def shoe(m, xf, sole, r=0.2, foot=0.86, bowm=None, tip=0):
    boot(m, xf, top=-0.42, r=r, foot=foot, wide=0.24, sole=sole, heel=0.2, sole_t=0.06, wob=0.008, flare=1.15, seed=tip, lining=cloth('shoein', (0.5, 0.38, 0.25)))
    if bowm:
        bow(bowm, xf @ T(-0.42, -0.02, -0.34) @ R(8), 0.95, 0.2)


@keepsake
def dancing_shoes():  # Worn through at the wedding. Resoled for the christening.
    m = cloth('dancing', (0.38, 0.07, 0.05), bump=0.15, sheen=0.6, rough=0.5)
    new, r = mat('newsole', (0.66, 0.46, 0.26), 0.55, vary=0.1, bump=0.15), cloth('shoebow', (0.75, 0.66, 0.5), bump=0.1)
    shoe(m, T(0.32, 0.12, 0.42) @ R(10, 'Z') @ S(1.45), new, bowm=r)
    # the other one has kicked itself over: look, new soles
    shoe(m, T(-0.12, -0.5, -0.22) @ R(-14) @ R(78, 'X') @ S(1.32), new, tip=1, bowm=None)
    x = T(-0.12, -0.5, -0.22) @ R(-14) @ R(78, 'X') @ S(1.32)
    for i in range(16):   # the cobbler's nails
        u = 2 * PI * i / 16
        ball(0.02, brass(), xf=x @ T(-0.33 + 0.5 * math.cos(u), 0.19 * math.sin(u), -0.815), seg=8)
    return dict(pitch=16)


@keepsake
def carrier_boots():  # They know every gate in the valley, and which dog.
    m = mat('carrier', (0.22, 0.11, 0.05), 0.42, vary=0.4, bump=0.35, bump_scale=10)
    pair(lambda x, i: boot(m, x, top=0.78, r=0.31, foot=0.9, sole=ink(), wob=0.035, seed=4 + i, flare=1.06), a=(0.42, 0.44, 0.0), b=(0.02, -0.14, 0.0))
    b = T(0.02, -0.14, 0) @ R(8, 'Z')
    for z in (0.5, -0.24):
        ring(0.315, 0.03, leather(), xf=b @ T(0, 0, z), wide=2.4)
        box(0.13, 0.04, 0.15, brass(), xf=b @ T(-0.1, -0.33, z), bevel=0.02)
    # letters, and the one with the seal
    p = paper()
    for x, a, y in ((0.14, 14, 0.06), (-0.08, -10, -0.02)):
        xf = b @ T(x, y, 0.92) @ R(a)
        plate([(-0.24, -0.3), (0.24, -0.3), (0.24, 0.3), (-0.24, 0.3)], 0.025, p, xf=xf, bevel=0.008)
        if x < 0:
            tube([(-0.23, -0.02, 0.29), (0, -0.022, 0.05), (0.23, -0.02, 0.29)], 0.008, ink(), xf=xf, n=9, seg=6, smooth=False)
            ball(0.075, mat('seal', (0.5, 0.03, 0.02), 0.3, bump=0.2, coat=0.4), xf=xf @ T(0, -0.02, 0.05), sy=0.35, seg=18, bumps=0.08)
    # which dog
    for i, d in enumerate((-16, -5, 6, 17)):
        a = math.radians(d)
        ball(0.042, void(), xf=T(0.36 + 0.02 * (i in (0, 3)), -0.2 - 0.09 * math.cos(a), -0.62 + 0.5 * math.sin(a)), sx=0.8, sy=0.8, seg=10)
    return dict(pitch=14)


@keepsake
def yard_clogs():  # You could hear her coming. She meant it as a courtesy.
    w = mat('clog', (0.5, 0.32, 0.16), 0.5, vary=0.35, scale=8, bump=0.35, bump_scale=14)
    def one(x, i):
        boot(w, x, top=-0.3, r=0.26, foot=0.96, wide=0.3, heel=0.12, sole=w, sole_t=0.12, toe_up=0.42, wob=0.004, flare=1.02, lining=cloth('clogin', (0.2, 0.12, 0.06)), toe_h=0.4)
        plate([(-0.3, -0.09), (0.3, -0.09), (0.3, 0.09), (-0.3, 0.09)], 0.05, leather(), xf=x @ T(-0.3, -0.27, -0.55) @ R(-18) @ R(16, 'X'), bevel=0.018)
        for q in (-0.22, 0.0, 0.22):
            ball(0.03, brass(), xf=x @ T(-0.3 + q, -0.31, -0.55 + q * 0.3), seg=10)
    one(T(0.44, 0.3, 0.62) @ R(-6, 'Z') @ S(1.36), 0)
    one(T(0.12, -0.36, 0.3) @ R(8, 'Z') @ S(1.36), 1)
    h = mat('straw', (0.72, 0.5, 0.18), 0.7, vary=0.3, bump=0.2)
    g = rng(6)
    for i in range(16):
        x, a = g.uniform(-0.12, 0.42), g.uniform(-40, 40)
        o = T(x, -0.36 + g.uniform(-.12, .12), -0.12) @ R(a)
        tube([(0, 0, -0.1), (0.02, 0, g.uniform(0.14, 0.34))], [0.013, 0.008], h, xf=o, n=5, seg=6)
    # you could hear them
    for k, wd in ((1.0, 0.034), (1.17, 0.022)):
        for c in ((-1.0, -0.72),):
            pts = [(c[0] + 0.24 - 0.34 * k * math.cos(a), -0.5, c[1] + 0.34 * k * math.sin(a) * 1.0) for a in np.linspace(-0.65, 0.65, 20)]
            tube(pts, [0.004, wd, wd, 0.004], bone(), n=20, seg=8, smooth=False)
    return dict(pitch=20)


@keepsake
def leaking_boots():  # The left one leaks. He always put the right one in first.
    m = mat('wader', (0.12, 0.13, 0.1), 0.25, vary=0.4, scale=3, bump=0.3, bump_scale=6, coat=0.6)
    pair(lambda x, i: (boot(m, x, top=1.02, r=0.31, foot=0.86, sole=ink(), wob=0.045, seed=9 + i, flare=1.22),
                       ring(0.36, 0.05, leather(), xf=x @ T(0, 0, 0.86), wide=1.8)), a=(0.44, 0.44, 0.06), b=(0.02, -0.14, 0.02))
    w = mat('water', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    for (z, ln, y) in ((-0.52, 0.42, -0.4), (-0.66, 0.3, -0.42)):
        x0 = -0.42 if z > -0.6 else -0.62
        tube([(x0, y, z), (x0 - ln * 0.55, y - 0.05, z + 0.08), (x0 - ln, y - 0.08, z - 0.16), (x0 - ln * 1.12, y - 0.08, -0.98)], [0.026, 0.03, 0.032, 0.045], w, n=30, seg=10)
    lathe(curve_prof([(0.001, 0.04), (0.5, 0.035), (0.68, 0.015), (0.72, 0.0)], 12), w, xf=T(-0.62, -0.42, -1.02) @ S(0.9, 0.5, 1), wob=0.06, freq=3)
    for x, z in ((-1.1, -0.62), (-0.98, -0.4), (-1.16, -0.82)):
        ball(0.035, w, xf=T(x, -0.5, z), seg=10)
    # a small fish, out of the top
    f = mat('fish', (0.45, 0.5, 0.52), 0.25, 0.6, vary=0.3, bump=0.3, bump_scale=30)
    fx = T(-0.02, -0.12, 1.12) @ R(-14)
    ball(0.13, f, xf=fx, sx=0.75, sy=0.4, sz=1.9, seg=22)
    plate([(0, -0.02), (0.15, 0.16), (0.05, 0.12), (0, 0.13), (-0.05, 0.12), (-0.15, 0.16)], 0.03, f, xf=fx @ T(0, 0, 0.22), bevel=0.008)
    return dict(pitch=14, span=3.1)


@keepsake
def handed_boots():  # Five brothers were careful with them. Then came Alice.
    m = mat('handed', (0.3, 0.17, 0.08), 0.6, vary=0.55, scale=4, bump=0.7, bump_scale=9)
    b1, b2 = T(0.4, 0.44, 0.06) @ R(-8, 'Z'), T(0.02, -0.14, 0.0) @ R(8, 'Z')
    boot(m, b1, top=0.42, r=0.28, foot=0.84, sole=oak(), wob=0.09, seed=21, flare=1.12)
    boot(m, b2, top=0.4, r=0.28, foot=0.84, sole=oak(), wob=0.09, seed=23, flare=1.2)
    # a toe has come out to see
    so = cloth('sock', (0.6, 0.08, 0.05), bump=1.0, bump_scale=30)
    ball(0.17, so, xf=b2 @ T(-0.76, -0.06, -0.66), sx=0.9, sy=1.0, sz=0.8, seg=20)
    for i in range(9):
        a = 2 * PI * i / 9
        ball(0.045, m, xf=b2 @ T(-0.7, -0.06 + 0.18 * math.cos(a), -0.63 + 0.15 * math.sin(a)), seg=8)
    for x, z, a, rgb in ((-0.02, 0.05, 12, (0.45, 0.3, 0.12)), (-0.34, -0.5, -30, (0.2, 0.22, 0.26))):
        c = cloth(f'hp{x}', rgb)
        plate([(-0.13, -0.12), (0.13, -0.12), (0.13, 0.12), (-0.13, 0.12)], 0.03, c, xf=b2 @ T(x, -0.3 if x > -0.1 else -0.27, z) @ R(a), bevel=0.01)
        for k in range(4):
            q = [(-0.13, -0.06), (-0.13, 0.06), (0.13, -0.06), (0.13, 0.06)][k]
            tube([(q[0] - 0.035, 0, q[1]), (q[0] + 0.035, 0, q[1])], 0.012, bone(), xf=b2 @ T(x, -0.325 if x > -0.1 else -0.295, z) @ R(a), n=4, seg=6)
    # what she kept in the other one: two daisies and a frog's worth of grass
    pe, ye, gn = bone(), mat('disc', (0.85, 0.45, 0.04), 0.7, emit=(1, 0.5, 0.05), emit_k=0.2), mat('stalk', (0.14, 0.22, 0.06), 0.6)
    for x, z, a, k in ((0.24, 0.92, -14, 1.0), (0.56, 0.98, 12, 0.85)):
        xf = T(x, 0.3, z) @ R(a) @ S(k)
        tube([(0, 0.02, 0), (0.02, 0.05, -0.3), (0.05 if x < 0.4 else -0.05, 0.1, -0.62)], 0.022, gn, xf=xf, n=12, seg=8)
        for i in range(12):
            plate([(0, 0.05), (0.04, 0.12), (0.03, 0.21), (0, 0.23), (-0.03, 0.21), (-0.04, 0.12)], 0.02, pe, xf=xf @ R(i * 30), bevel=0.006, smooth_n=16)
        ball(0.075, ye, xf=xf @ T(0, -0.03, 0), sy=0.6, seg=14)
    tube([(0.05, -0.42, 0.3), (-0.12, -0.5, 0.0), (0.02, -0.52, -0.3), (-0.1, -0.5, -0.62), (0.1, -0.52, -0.96)], 0.02, cloth('lace3', (0.55, 0.42, 0.25)), n=50, seg=8)
    return dict(pitch=16)


def flat_flames(pts, m, g, k=0.2):
    for x, y, z in pts:
        flame(k * g.uniform(0.8, 1.35), T(x, y, z), light=0, lean=g.uniform(-0.15, 0.2), k=8)


@keepsake
def carter_boots():  # Elm Carter's muddy boots. The clean side was yours. It was never mentioned.
    m = mat('carter', (0.17, 0.09, 0.05), 0.5, vary=0.4, bump=0.4, bump_scale=10)
    mud = mat('mud', (0.04, 0.027, 0.018), 0.55, vary=0.5, scale=8, bump=1.0, bump_scale=9)
    b1, b2 = T(0.42, 0.44, 0.06) @ R(-8, 'Z'), T(0.02, -0.14, 0.0) @ R(8, 'Z')
    for x, s in ((b1, 31), (b2, 33)):
        boot(m, x, top=0.74, r=0.3, foot=0.88, sole=mud, wob=0.04, seed=s, flare=1.05)
        ring(0.31, 0.03, leather(), xf=x @ T(0, 0, 0.58), wide=2.2)
    g = rng(12)
    for i in range(54):   # mud to the ankle, all on one side
        u = g.uniform(0, 1)
        x = 0.3 - 1.2 * u
        z = -0.95 + abs(g.normal(0, 0.16)) + 0.18 * (1 - u)
        d = 0.30 if x > -0.25 else 0.27 * (1 - 0.5 * ((-x - 0.25) / 0.65) ** 2)
        ball(g.uniform(0.05, 0.11), mud, xf=b2 @ T(x, -d - 0.0, min(z, -0.45 + 0.4 * (1 - u) ** 2)), sy=0.6, seg=12, bumps=0.15, seed=i)
    # the path took: embers in every step of it
    e = ember(6)
    for i in range(9):
        x = -0.98 + i * 0.25
        tube([(x, -0.62 + 0.05 * math.sin(i * 2), -1.02), (x + 0.13, -0.64, -1.0), (x + 0.26, -0.62 + 0.05 * math.sin(i * 2 + 2), -1.02)], [0.02, 0.045, 0.02], e, n=10, seg=8)
    flat_flames([(-0.96, -0.66, -1.0), (-0.66, -0.7, -1.0), (-0.32, -0.68, -1.0), (0.06, -0.7, -1.0), (0.44, -0.68, -1.0), (0.82, -0.62, -1.0), (1.08, -0.5, -1.0)], e, g, 0.27)
    point((-0.1, -0.95, -0.75), 26)
    return dict(pitch=16)


@keepsake
def crewe_boots():  # Barnaby Crewe's boots. He had stopped to do them up. He had always stopped.
    m = mat('crewe', (0.1, 0.055, 0.04), 0.3, vary=0.35, bump=0.25, bump_scale=10, coat=0.3)
    la = cloth('lace4', (0.6, 0.47, 0.3))
    b1, b2 = T(0.44, 0.44, 0.06) @ R(-8, 'Z'), T(0.04, -0.14, 0.0) @ R(8, 'Z')
    boot(m, b1, top=0.7, r=0.29, foot=0.88, sole=oak(), wob=0.03, seed=41)
    laces(la, b1, 0.29, -0.28, 0.5, 5)
    boot(m, b2, top=0.7, r=0.29, foot=0.88, sole=oak(), wob=0.03, seed=43)
    laces(la, b2, 0.29, -0.28, 0.5, 5, tie=False)
    # one lace undone, and burning down like a wick
    tube([(-0.16, -0.42, 0.52), (-0.42, -0.52, 0.42), (-0.56, -0.56, 0.0), (-0.34, -0.58, -0.4), (-0.6, -0.62, -0.74), (-0.98, -0.6, -0.86)], 0.026, la, n=60, seg=10)
    tube([(-0.12, -0.42, 0.52), (0.14, -0.5, 0.44), (0.2, -0.52, 0.12), (0.12, -0.52, -0.12)], 0.026, la, n=30, seg=10)
    ball(0.045, ember(8), xf=T(-1.0, -0.6, -0.86), seg=12)
    flame(0.42, T(-1.0, -0.6, -0.86), light=26)
    return dict(pitch=14)


# ------------------------------------------------------------------ brooches

def fastener(m, x0=-0.9, x1=0.9, z=0.0, y=0.16, a=0):
    """The long pin at the back, showing at both ends."""
    q = R(a)
    tube([(x0, y, z), (x1, y, z)], [0.006, 0.03, 0.032, 0.032], m, xf=q, n=20, seg=10)
    ball(0.055, m, xf=q @ T(x1, y, z), seg=14)


@keepsake
def coat_button():  # She cut it off while he slept, the night before he sailed.
    n = mat('horn', (0.2, 0.1, 0.045), 0.22, vary=0.7, scale=3, bump=0.1, coat=0.6)
    x = R(-8)
    lathe(curve_prof([(0.001, 0.02), (0.5, 0.03), (0.6, 0.1), (0.74, 0.13), (0.8, 0.04), (0.76, -0.08), (0.001, -0.1)], 40), n, xf=x @ R(90, 'X'), seg=90)
    for a in (45, 135, 225, 315):
        ball(0.1, void(), xf=x @ T(0.2 * math.cos(math.radians(a)), -0.03, 0.2 * math.sin(math.radians(a))), sy=0.3, seg=18)
    # the thread, still in it, cut
    th = cloth('navy', (0.62, 0.5, 0.34), bump=0.6)
    for d in (-0.035, 0.0, 0.035):
        tube([(-0.14 + d, -0.02, -0.14 - d), (0, -0.12, 0.0), (0.14 + d, -0.02, 0.14 - d)], 0.026, th, xf=x, n=20, seg=8)
        tube([(-0.14 + d, -0.02, 0.14 + d), (0, -0.15, 0.0), (0.14 + d, -0.02, -0.14 + d)], 0.026, th, xf=x, n=20, seg=8)
    tube([(0.14, -0.06, -0.14), (0.3, -0.22, -0.34), (0.22, -0.26, -0.7), (0.42, -0.26, -0.98)], 0.024, th, xf=x, n=40, seg=8)
    tube([(-0.14, -0.06, -0.14), (-0.22, -0.22, -0.4), (-0.1, -0.24, -0.66), (-0.24, -0.24, -0.84)], 0.024, th, xf=x, n=40, seg=8)
    # a scrap of the coat came too
    plate([(-0.86, -0.4), (-0.5, -0.86), (0.1, -0.8), (0.6, -0.9), (0.96, -0.3), (0.84, 0.3), (0.95, 0.66), (0.3, 0.94), (-0.3, 0.84), (-0.84, 0.9), (-0.78, 0.2)], 0.05, cloth('seacoat', (0.05, 0.075, 0.13), bump=1.0, bump_scale=26), xf=T(0, 0.12, 0) @ R(10), bevel=0.015)
    fastener(brass(), -1.15, 1.15, 0.45, -0.02 + 0.06, 24)
    return dict(pitch=8)


@keepsake
def pewter_hen():  # From somebody who had been told she liked hens.
    p = pewter()
    body = [(-0.86, 0.5), (-0.62, 0.62), (-0.44, 0.5), (-0.34, 0.1), (0.1, 0.0), (0.48, 0.24), (0.86, 0.62), (0.98, 0.42), (0.9, -0.05), (0.66, -0.46), (0.2, -0.66), (-0.26, -0.6), (-0.56, -0.3), (-0.66, 0.1), (-0.72, 0.3)]
    plate(body, 0.2, p, bevel=0.085, smooth_n=90)
    ball(0.5, p, xf=T(0.06, -0.03, -0.24), sx=1.02, sy=0.42, sz=0.66, seg=40)
    # wing
    for i, (x, z, k) in enumerate(((0.02, -0.12, 1.0), (0.16, -0.2, 0.86), (0.28, -0.29, 0.7))):
        plate([(-0.3, 0.1), (0.1, 0.13), (0.42, 0.02), (0.5, -0.08), (0.1, -0.14), (-0.26, -0.08)], 0.05, p, xf=T(x, -0.24 - 0.02 * i, z) @ R(-14) @ S(k), bevel=0.02, smooth_n=40)
    for i in range(3):   # comb
        ball(0.085, mat('comb', (0.5, 0.05, 0.03), 0.4, bump=0.1), xf=T(-0.72 + 0.11 * i, 0, 0.66 + (0.04 if i == 1 else 0)), sy=0.6, seg=14)
    ball(0.07, mat('comb', (0.5, 0.05, 0.03), 0.4, bump=0.1), xf=T(-0.84, -0.03, 0.28), sy=0.6, sz=1.4, seg=14)
    lathe([(0.075, 0), (0.03, 0.1), (0.001, 0.17)], brass(), xf=T(-0.84, -0.02, 0.44) @ R(-108), seg=14)
    ball(0.04, ink(), xf=T(-0.66, -0.13, 0.48), seg=12)
    for x in (-0.06, 0.2):
        tube([(x, 0, -0.6), (x, 0, -0.92)], 0.035, p, n=5)
        for d in (-1, 0, 1):
            tube([(x, 0, -0.9), (x - 0.12 + 0.02 * d, -0.09 * d, -0.95)], [0.03, 0.018], p, n=5)
    # one egg, in case
    ball(0.17, mat('shell', (0.8, 0.66, 0.48), 0.4, vary=0.08, bump=0.05, sss=0.2), xf=T(0.62, -0.1, -0.86) @ R(80), sz=1.25, seg=26)
    fastener(steel(), -1.0, 1.12, -0.12, 0.2, -4)
    return dict(pitch=8)


@keepsake
def thistle_pin():  # The third time he gave it to her, she did not give it back.
    s = mat('silver', (0.6, 0.58, 0.55), 0.26, 1.0, vary=0.2, bump=0.12, edge=0.6)
    x = R(-10)
    ball(0.42, s, xf=x @ T(0, 0, 0.0), sz=0.95, seg=36)
    g = rng(5)
    for row in range(5):   # scales
        z = -0.28 + row * 0.13
        rr = math.sqrt(max(0.42 ** 2 - (z / 0.95) ** 2, 0.02))
        n = 11
        for i in range(n):
            a = 2 * PI * (i + 0.5 * (row % 2)) / n
            q = x @ T(rr * math.cos(a), rr * math.sin(a), z) @ R(math.degrees(a), 'Z') @ R(58 - row * 12)
            lathe([(0.06, 0), (0.03, 0.09), (0.001, 0.2)], s, xf=q, seg=10)
    p = cloth('purple', (0.2, 0.07, 0.24), bump=0.1, sheen=0.7)
    p2 = cloth('purple2', (0.42, 0.2, 0.42), bump=0.1, sheen=0.7)
    for i in range(120):
        a, q = g.uniform(0, 2 * PI), math.sqrt(g.uniform(0, 1))
        r0, r1 = 0.24 * q, 0.56 * q
        h = 0.88 - 0.16 * q + g.uniform(-.05, .05)
        tube([(r0 * math.cos(a), r0 * math.sin(a), 0.32), (r0 * 1.2 * math.cos(a), r0 * 1.2 * math.sin(a), 0.55), (r1 * math.cos(a), r1 * math.sin(a), h)], [0.022, 0.02, 0.012], p2 if i % 4 == 0 else p, xf=x, n=8, seg=6)
    tube([(0, 0, -0.36), (0.02, 0, -0.7), (-0.05, 0, -1.08)], [0.055, 0.05, 0.03], s, xf=x, n=16)
    for d, k in ((-1, 1.0), (1, 0.9)):   # two leaves with teeth
        lf = [(0, -0.04), (0.16, 0.1), (0.2, 0.02), (0.34, 0.16), (0.4, 0.06), (0.52, 0.2), (0.72, 0.2), (0.54, 0.3), (0.44, 0.38), (0.34, 0.28), (0.24, 0.34), (0.16, 0.2), (0.04, 0.12)]
        plate([(d * a * k, b * k) for a, b in lf][::d], 0.05, s, xf=x @ T(0.02, -0.02, -0.78), bevel=0.014)
    fastener(s, -0.95, 0.95, -0.44, 0.2, 28)
    return dict(pitch=8)


@keepsake
def glass_curl():  # Everyone knew whose it was, so nobody wrote it down.
    g = gold()
    x = R(-6)
    ring(1.0, 0.09, g, xf=x @ S(0.68, 1, 0.86) @ R(90, 'X'), n=110)
    ring(1.0, 0.03, g, xf=x @ S(0.58, 1, 0.76) @ T(0, -0.06, 0) @ R(90, 'X'), n=110, seg=10)
    for i in range(38):   # a rope of little beads
        a = 2 * PI * i / 38
        ball(0.036, g, xf=x @ T(0.8 * math.cos(a), -0.02, 0.98 * math.sin(a)), seg=10)
    lathe([(0.001, 0.0), (1.0, 0.0)], cloth('velvet', (0.055, 0.035, 0.07), sheen=0.8), xf=x @ S(0.62, 1, 0.8) @ T(0, 0.04, 0) @ R(90, 'X'))
    # the curl, tied with thread
    h = [mat(f'hair{i}', c, 0.38, vary=0.2, bump=0.1, sheen=0.3) for i, c in enumerate(((0.42, 0.17, 0.05), (0.55, 0.26, 0.08), (0.3, 0.11, 0.035)))]
    r = rng(9)
    for i in range(26):
        o, t0 = r.normal(0, 0.032), r.uniform(-0.1, 0.1)
        pts = []
        for q in np.linspace(0, 1, 40):
            a = -1.4 + t0 + q * 9.2
            k = 0.4 * (1 - q) ** 0.8 + 0.05 + o * (1 - 0.6 * q)
            pts.append((0.02 + k * math.cos(a), -0.08 - 0.05 * math.sin(i + q * 5) * 0.4, -0.04 + k * math.sin(a) * 1.12))
        tail = [(-0.2 + o * 2 + r.normal(0, .03), -0.08, -0.62 + r.normal(0, .03)), (-0.06 + o, -0.09, -0.52)]
        tube(tail + pts, [0.006, 0.014, 0.015, 0.014, 0.008], h[i % 3], xf=x, n=90, seg=6)
    ring(0.075, 0.02, cloth('curltie', (0.7, 0.62, 0.48)), xf=x @ T(-0.08, -0.09, -0.52) @ R(60), n=20, seg=8, wide=1.6)
    # the glass: only where it catches the window
    gl = mat('glint', (0.6, 0.7, 0.85), 0.1, vary=0, bump=0, emit=(0.6, 0.75, 1.0), emit_k=0.9)
    tube([(0.45 * math.cos(a), -0.2, 0.62 * math.sin(a)) for a in np.linspace(0.5, 1.25, 16)], [0.004, 0.02, 0.024, 0.004], gl, xf=x, n=16, seg=8, smooth=False)
    fastener(g, -1.0, 1.0, 0.0, 0.12, -18)
    return dict(pitch=6)


@keepsake
def plough_medal():  # First prize. There was the one plough.
    b = bronze()
    x = T(0, 0, -0.34)
    lathe([(0.001, -0.06), (0.66, -0.06), (0.7, -0.02), (0.7, 0.06), (0.64, 0.1), (0.6, 0.05), (0.001, 0.04)], b, xf=x @ R(90, 'X'), seg=100, sharp=30)
    f = x @ T(-0.02, -0.07, 0.02) @ S(0.98)
    # the plough
    tube([(-0.5, 0, -0.02), (-0.1, 0, -0.04), (0.14, 0, 0.0), (0.46, 0, 0.3)], [0.03, 0.04, 0.04, 0.03], gold(), xf=f, n=30, seg=12)
    tube([(0.1, 0, -0.02), (0.3, 0, 0.12), (0.54, 0, 0.12)], [0.03, 0.03, 0.026], gold(), xf=f, n=20, seg=12)
    plate([(-0.12, -0.02), (0.12, -0.02), (0.02, -0.18), (-0.34, -0.3), (-0.2, -0.16)], 0.06, gold(), xf=f, bevel=0.015)
    ring(0.11, 0.022, gold(), xf=f @ T(-0.44, 0, -0.17) @ R(90, 'X'), n=30, seg=8)
    for k in range(3):
        tube([(-0.44 + 0.1 * math.cos(k * PI / 3), 0, -0.17 + 0.1 * math.sin(k * PI / 3)), (-0.44 - 0.1 * math.cos(k * PI / 3), 0, -0.17 - 0.1 * math.sin(k * PI / 3))], 0.012, gold(), xf=f, n=4, seg=6)
    for z, w in ((-0.36, 0.42), (-0.44, 0.3)):
        tube([(-w, 0, z), (-w / 3, 0, z + 0.03), (w / 3, 0, z - 0.02), (w, 0, z + 0.02)], 0.018, gold(), xf=f, n=30, seg=8)
    # one: there was no need to count further
    plate([(-0.05, 0), (0.05, 0), (0.05, 0.24), (-0.02, 0.24), (-0.09, 0.17), (-0.05, 0.16)], 0.05, gold(), xf=f @ T(-0.06, 0, 0.26), bevel=0.012)
    r1, r2 = cloth('prize', (0.1, 0.16, 0.24), bump=0.2), cloth('prize2', (0.72, 0.62, 0.45), bump=0.2)
    ring(0.1, 0.026, b, xf=x @ T(0, 0, 0.78) @ R(90, 'X'), n=30, seg=10)
    for i in range(5):
        a, w = -0.26 + i * 0.13, 0.13
        plate([(a * 0.55 - w * 0.3, -0.0), (a * 0.55 + w * 0.3, -0.0), (a + w / 2, 0.52), (a - w / 2, 0.52)], 0.04, r2 if i % 2 else r1, xf=T(0, 0.0, 0.48), bevel=0.004)
    box(0.8, 0.12, 0.12, brass(), xf=T(0, 0, 1.03), bevel=0.03)
    return dict(pitch=6)


@keepsake
def jam_pin():  # Bent opening a jar. She said the jam was worth it.
    s = mat('silver', (0.6, 0.58, 0.55), 0.26, 1.0, vary=0.2, bump=0.12, edge=0.6)
    j = mat('jamjar', (0.42, 0.02, 0.015), 0.08, vary=0.25, scale=6, bump=0.05, coat=1.0, sss=0.35, emit=(0.8, 0.03, 0.01), emit_k=0.1)
    x = T(0.34, 0.25, -0.2)
    lathe(curve_prof([(0.001, -0.8), (0.5, -0.8), (0.56, -0.7), (0.56, 0.2), (0.5, 0.36), (0.42, 0.4), (0.42, 0.5)], 40), j, xf=x, sharp=60)
    c = cloth('jamcloth', (0.68, 0.58, 0.42), bump=0.4)
    robe([(0.66, 0.02, 0.02, 0), (0.65, 0.4, 0.4, 0), (0.56, 0.5, 0.5, 0), (0.42, 0.52, 0.52, 0), (0.22, 0.72, 0.72, 0)], c, pleats=9, amp=0.09, seed=3, solid=0.03, xf=x @ R(9))
    ring(0.5, 0.032, cloth('jamtie', (0.42, 0.08, 0.05)), xf=x @ R(9) @ T(0, 0, 0.47))
    plate([(-0.3, -0.2), (0.3, -0.2), (0.3, 0.2), (-0.3, 0.2)], 0.02, paper(), xf=x @ T(-0.06, -0.58, -0.26) @ R(-5), bevel=0.006)
    for i, z in enumerate((0.07, -0.05)):
        tube([(-0.2, 0, z), (-0.08, 0, z + 0.03), (0.04, 0, z - 0.02), (0.2 - 0.1 * i, 0, z + 0.02)], 0.016, ink(), xf=x @ T(-0.06, -0.6, -0.26) @ R(-5), n=20, seg=6)
    # the pin: a ring with a gap, and a spike that has seen use
    p = T(-0.4, -0.62, 0.0)
    tube([(0.42 * math.cos(a), 0, 0.42 * math.sin(a)) for a in np.linspace(math.radians(-68), math.radians(248), 60)], 0.055, s, xf=p, n=60, seg=14, smooth=False)
    for a in (-68, 248):
        ball(0.1, s, xf=p @ T(0.42 * math.cos(math.radians(a)), 0, 0.42 * math.sin(math.radians(a))), seg=18)
    tube([(-0.02, -0.08, 0.62), (0.0, -0.1, 0.2), (0.02, -0.1, -0.2), (-0.02, -0.1, -0.5), (-0.24, -0.1, -0.72), (-0.52, -0.1, -0.72)], [0.05, 0.045, 0.04, 0.034, 0.026, 0.006], s, xf=p, n=60, seg=12)
    ring(0.075, 0.035, s, xf=p @ T(-0.02, -0.04, 0.44) @ R(0), n=26, seg=8)
    ball(0.055, j, xf=p @ T(-0.5, -0.1, -0.76), seg=12)
    ball(0.04, j, xf=p @ T(-0.42, -0.1, -0.92), sz=1.5, seg=12)
    return dict(pitch=12)


@keepsake
def ward_spoon():  # Clemence Ward's spoon brooch. Made out of the other spoon, when she was ready to.
    s = mat('silver', (0.6, 0.58, 0.55), 0.22, 1.0, vary=0.2, bump=0.08, edge=0.6)
    x = R(-20) @ T(0.0, 0, 0.0)
    # the bowl
    v, nv, nu = [], 22, 60
    for i in range(nv):
        q = i / (nv - 1)
        for k in range(nu):
            a = 2 * PI * k / nu
            r = q * (1 - 0.13 * math.sin(a))
            v.append((0.4 * r * math.cos(a), 0.2 * (1 - q * q), -0.42 + 0.54 * r * math.sin(a)))
    mesh(v, grid_faces(nv, nu, True), s, smooth=180, solid=0.045, xf=x)
    # the handle, turned round on itself until it was a brooch
    tube([(0, 0.0, 0.06), (0.02, -0.03, 0.3), (0.12, -0.05, 0.62), (0.42, -0.06, 0.86), (0.76, -0.08, 0.66), (0.72, -0.12, 0.28), (0.4, -0.16, 0.16), (0.2, -0.2, 0.36), (0.34, -0.23, 0.56), (0.5, -0.24, 0.46)], [0.045, 0.05, 0.055, 0.062, 0.068, 0.075, 0.08, 0.085, 0.09, 0.05], s, xf=x, n=120, seg=14, flat=0.6)
    # supper for one, kept warm
    flame(0.6, x @ T(-0.02, -0.1, -0.64) @ R(20), light=20, k=8)
    fastener(s, -1.0, 0.95, -0.06, 0.24, 14)
    return dict(pitch=6)


@keepsake
def pottinger_pin():  # Lew Pottinger's watch pin. There is no watch on it. He liked to come in and ask.
    g = brass()
    # the bow it hangs from
    for s in (-1, 1):
        tube([(0, 0, 0), (s * 0.28, -0.04, 0.2), (s * 0.58, 0, 0.12), (s * 0.4, 0.02, -0.08), (0, 0, 0)], [0.04, 0.06, 0.07, 0.06, 0.04], g, xf=T(-0.28, 0, 0.78), n=50, seg=12)
    ball(0.11, g, xf=T(-0.28, -0.04, 0.78), seg=20)
    fastener(g, -1.0, 0.5, 0.78, 0.12, 0)
    chain((-0.28, -0.02, 0.7), (0.06, -0.02, 0.32), g, links=5, r=0.07, t=0.021)
    # the case, open, with nothing in it but time
    x = T(0.24, 0, -0.36) @ R(6)
    lathe([(0.5, -0.12), (0.62, -0.1), (0.66, 0.0), (0.62, 0.1), (0.52, 0.12), (0.5, 0.06), (0.5, -0.06), (0.5, -0.12)], g, xf=x @ R(90, 'X'), seg=90, sharp=40)
    lathe([(0.001, -0.08), (0.52, -0.08)], cloth('casein', (0.12, 0.05, 0.02), emit=(1, 0.3, 0.04), emit_k=0.35), xf=x @ R(90, 'X'))
    ring(0.1, 0.03, g, xf=x @ T(0, 0, 0.78) @ R(90, 'X'), n=30, seg=10)
    lathe([(0.07, 0.6), (0.1, 0.63), (0.1, 0.7), (0.06, 0.72)], g, xf=x, seg=24, solid=0.02)
    for i in range(12):
        a = 2 * PI * i / 12
        k = 0.05 if i % 3 == 0 else 0.028
        ball(k, ember(6), xf=x @ T(0.41 * math.sin(a), -0.02, 0.41 * math.cos(a)), sy=0.5, seg=12)
    flame(0.5, x @ T(0, -0.05, -0.22), light=26)
    return dict(pitch=6)


# ------------------------------------------------------------------ the house

@thing
def penny():  # They were laid out with pennies on their eyes.
    c2 = mat('copper2', (0.42, 0.17, 0.08), 0.42, 1.0, vary=0.6, bump=0.3, bump_scale=6, edge=1.0)
    coin(T(0.42, 0.3, 0.3) @ R(20, 'Z') @ R(10), 0.62, c2)
    coin(T(-0.24, -0.1, -0.2) @ R(-10, 'Z') @ R(-8), 0.8)
    return dict(pitch=6, key=1.7, fill=2)


@thing
def bundle():  # What was in the bag, tied up in the bag.
    c = cloth('bundle', (0.4, 0.29, 0.18), bump=0.9, bump_scale=24)
    prof = curve_prof([(0.001, -0.95), (0.5, -0.94), (0.84, -0.7), (0.92, -0.36), (0.74, 0.02), (0.36, 0.26), (0.18, 0.36)], 40)
    v, nu = [], 120
    for i, (r, z) in enumerate(prof):
        q = i / (len(prof) - 1)
        for j in range(nu):
            a = 2 * PI * j / nu
            k = 1 + 0.07 * q * math.sin(9 * a + 1.3) + 0.05 * q * math.sin(17 * a) + 0.035 * math.sin(3 * a + 2)
            v.append((r * k * math.cos(a), r * k * math.sin(a) * 0.9, z))
    mesh(v, grid_faces(len(prof), nu, True), c, smooth=180, solid=0.04)
    # the knot, and four corners
    ball(0.2, c, xf=T(0, -0.04, 0.42), sx=1.25, sy=1.0, sz=0.8, bumps=0.08, seg=26)
    for a, s, h in ((-62, 1.0, 0.0), (58, 1.0, 0.04), (-18, 0.7, 0.1), (24, 0.78, 0.05)):
        xf = T(0, -0.05, 0.42) @ R(a) @ S(s)
        plate([(-0.07, 0.05), (0.07, 0.05), (0.2, 0.34), (0.16, 0.62 + h), (0.0, 0.5), (-0.12, 0.68), (-0.2, 0.34)], 0.06, c, xf=xf, bevel=0.022, smooth_n=50)
    # the light of something kept, through the weave
    warm = pane_mat('bundleglow', (1.0, 0.38, 0.07), 2.4, cx=0.05, cz=0.02, r=0.4, clear=0.0, streak=0.5)
    for a, z, w, h in ((0.1, 0.0, 0.07, 0.2),):
        plate([(0, h), (w, h * 0.1), (w * 0.4, -h), (-w * 0.5, -h * 0.9), (-w, h * 0.2)], 0.03, warm, xf=T(math.sin(a) * 0.66, -math.cos(a) * 0.6, z) @ R(math.degrees(a), 'Z') @ R(-38, 'X'), bevel=0.01, smooth_n=30)
    # a cord round its neck, and a patch
    ring(0.24, 0.045, cloth('bcord', (0.42, 0.09, 0.05)), xf=T(0, -0.02, 0.3) @ S(1, 0.9, 1), wide=1.2)
    pc = cloth('bpatch', (0.22, 0.2, 0.2), bump=0.8, bump_scale=30)
    pq = T(-0.34, -0.78, -0.44) @ R(-24, 'Z') @ R(9)
    plate([(-0.2, -0.17), (0.2, -0.17), (0.2, 0.17), (-0.2, 0.17)], 0.04, pc, xf=pq, bevel=0.012)
    for u, w_ in ((-0.12, 0.17), (0.04, 0.17), (0.16, 0.17), (-0.12, -0.17), (0.04, -0.17), (0.16, -0.17)):
        tube([(u, -0.03, w_ - 0.04), (u, -0.03, w_ + 0.04)], 0.012, bone(), xf=pq, n=4, seg=6)
    steel_ = brass()   # a handle that would not go in
    tube([(0.42, 0.1, 0.12), (0.72, 0.12, 0.5), (0.98, 0.12, 0.84)], [0.045, 0.04, 0.05], ash(), n=14)
    ring(0.07, 0.02, steel_, xf=T(0.98, 0.12, 0.9) @ R(90, 'X'), n=24, seg=8)
    point((0, -1.2, -0.4), 5)
    return dict(pitch=14)


@thing
def door():  # A plain door frame, and the kitchen on the other side.
    o = mat('frame', (0.26, 0.15, 0.08), 0.6, vary=0.5, scale=7, bump=0.45, bump_scale=16)
    for s in (-1, 1):
        box(0.2, 0.26, 2.1, o, xf=T(s * 0.68, 0, -0.05), bevel=0.03)
    box(1.72, 0.3, 0.22, o, xf=T(0, 0, 1.08), bevel=0.03)
    box(1.9, 0.62, 0.12, mat('sill', (0.3, 0.29, 0.28), 0.8, vary=0.4, bump=0.6), xf=T(0, -0.08, -1.12), bevel=0.03)
    lit = pane_mat('kitchen', (1.0, 0.42, 0.11), 2.2, cx=0.1, cz=-0.2, r=1.5, clear=0.0, streak=0.12)
    box(1.2, 0.02, 2.06, lit, xf=T(0, 0.12, -0.04), bevel=0)
    # a slice of it: a table, a cup, a chair back
    k = mat('dark', (0.06, 0.025, 0.012), 0.8, bump=0)
    box(0.7, 0.03, 0.06, k, xf=T(-0.22, 0.06, -0.4), bevel=0.005)
    box(0.06, 0.03, 0.6, k, xf=T(0.02, 0.06, -0.72), bevel=0.005)
    lathe([(0.001, 0), (0.07, 0), (0.09, 0.15)], k, xf=T(-0.2, 0.06, -0.37), squash=0.4)
    ring(0.04, 0.013, k, xf=T(-0.09, 0.06, -0.29) @ R(90, 'X'), n=20, seg=6)
    # the door itself, standing open towards you
    d = T(0.6, -0.14, -0.04) @ R(-62, 'Z')
    for i in range(4):
        box(0.29, 0.07, 2.0, o, xf=d @ T(0.16 + i * 0.29, 0, 0), bevel=0.018)
    for z in (0.6, -0.6):
        box(0.9, 0.04, 0.1, iron(), xf=d @ T(0.48, -0.05, z), bevel=0.012)
        box(0.9, 0.04, 0.1, iron(), xf=d @ T(0.48, 0.05, z), bevel=0.012)
    ball(0.06, brass(), xf=d @ T(1.08, 0.08, -0.05), seg=16)
    point((0, -0.4, -0.5), 22)
    return dict(pitch=10, yaw=-14, span=3.1)
