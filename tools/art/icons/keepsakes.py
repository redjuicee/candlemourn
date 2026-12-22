"""The 40 keepsakes. Each function builds one object; the comment is the line it has to show."""
from lib import *

ICONS = {}


def keepsake(f):
    ICONS[f.__name__] = f
    return f


# ------------------------------------------------------------------ snuffers

def bell(x, z, r=0.36, h=0.58, m=None, lip=True, tilt=0):
    m = m or iron()
    xf = T(x, 0, z) @ R(tilt)
    lathe(curve_prof([(0.02, 0), (0.09, -0.02), (r * 0.42, -h * 0.28), (r * 0.7, -h * 0.65), (r, -h)], 22), m, xf=xf, solid=0.03, lining=void())
    if lip:
        ring(r, 0.035, m, xf=xf @ T(0, 0, -h))
    ball(0.075, m, xf=xf @ T(0, 0, 0.02))


def shaft(m, foot=(-0.72, -1.02), head=(0.12, 0.72), r=0.075, taper=0.9):
    tube([(foot[0], 0, foot[1]), (head[0], 0, head[1])], [r, r * 1.05, r * taper], m, n=30, seg=18)


def neck(m, head=(0.12, 0.72), at=(0.7, 0.62), r=0.045, rise=0.3):
    hx, hz = head
    ax, az = at
    tube([(hx - 0.05, 0, hz - 0.1), (hx + 0.06, 0, hz + 0.12), ((hx + ax) / 2 + 0.03, 0, max(hz, az) + rise), (ax - 0.02, 0, az + 0.16), (ax, 0, az)], [r * 1.2, r, r, r * .9, r * .8], m, n=40)


def collar(m, x, z, r=0.1, ang=25.7, w=1.6):
    ring(r, 0.03, m, xf=T(x, 0, z) @ R(ang), wide=w)


@keepsake
def kitchen_snuffer():  # Has taken the tops off candles, eggs and one thumb.
    m = iron()
    bell(-0.38, 0.62, 0.4, 0.62)
    tube([(-0.38, 0, 0.62), (-0.36, 0, 0.86), (-0.12, 0, 0.98), (0.3, 0, 0.9), (0.95, 0, 0.72)], [0.045, 0.05, 0.05, 0.055, 0.05], m)
    ring(0.13, 0.04, m, xf=T(1.1, 0, 0.68) @ R(90, 'X'))
    # the egg, topped, in its cup
    w = oak()
    lathe(curve_prof([(0.001, -1.02), (0.3, -1.02), (0.3, -0.95), (0.1, -0.86), (0.1, -0.76), (0.27, -0.62), (0.34, -0.42), (0.31, -0.4)], 30), w, xf=T(0.42, 0, 0))
    shell = mat('shell', (0.8, 0.66, 0.48), 0.5, vary=0.08, bump=0.05, sss=0.2)
    lathe(curve_prof([(0.05, -0.66), (0.24, -0.52), (0.31, -0.28), (0.29, -0.03)], 20), shell, xf=T(0.42, 0, 0), solid=0.03)
    for i in range(11):  # broken edge
        a = 2 * PI * i / 11
        mesh([(0.29 * math.cos(a - .28), 0.29 * math.sin(a - .28), -0.04), (0.29 * math.cos(a + .28), 0.29 * math.sin(a + .28), -0.04), (0.28 * math.cos(a), 0.28 * math.sin(a), 0.06 + 0.05 * (i % 3))], [(0, 1, 2)], shell, solid=0.025, xf=T(0.42, 0, 0))
    ball(0.25, mat('yolk', (0.95, 0.36, 0.03), 0.25, vary=0.05, bump=0, emit=(1, 0.3, 0.02), emit_k=0.7), xf=T(0.42, 0, -0.06), sz=0.6)
    return dict(pitch=24)


@keepsake
def daisy_hook():  # Worn down by somebody who practised on daisies.
    st = steel()
    shaft(ash(), (-0.62, -1.05), (-0.18, 0.35), 0.085)
    collar(iron(), -0.2, 0.28, 0.1, 17.5, 3)
    # a thin, much-sharpened hook
    out, inn = [], []
    for i in range(26):
        t = i / 25
        a = math.radians(195 - 245 * t)
        ro = 0.62
        wd = 0.2 * math.sin(PI * min(t * 0.75 + 0.22, 1)) ** 0.8 * (1 - t ** 5) + 0.006
        c = (0.38, 0.5)
        out.append((c[0] + ro * math.cos(a), c[1] + ro * math.sin(a) * 0.95))
        inn.append((c[0] + (ro - wd) * math.cos(a), c[1] + (ro - wd) * math.sin(a) * 0.95))
    plate(out + inn[::-1], 0.07, st, bevel=0.022)
    # daisies, one cut and one still falling
    pet = mat('petal', (0.86, 0.8, 0.68), 0.6, vary=0.05, bump=0, sss=0.3)
    eye = mat('eye', (0.9, 0.36, 0.04), 0.7, vary=0.2, bump=0.6, bump_scale=30, emit=(1, 0.3, 0.02), emit_k=0.5)
    stem = mat('stem', (0.12, 0.16, 0.06), 0.7)
    for (x, z, s, tl, st_) in ((0.42, -0.2, 0.36, 10, [(0.42, 0, -0.2), (0.36, 0, -0.6), (0.2, 0, -1.0)]), (0.92, -0.72, 0.25, -25, [(0.92, 0, -0.72), (1.0, 0, -0.92), (1.02, 0, -1.08)])):
        xf = T(x, -0.12, z) @ R(tl)
        for i in range(11):
            ball(s * 0.36, pet, xf=xf @ R(i * 360 / 11) @ T(0, 0, s * 0.62), sx=0.42, sy=0.16, seg=16)
        ball(s * 0.32, eye, xf=xf @ T(0, -0.04, 0), sy=0.5, seg=20)
        tube(st_, 0.03, stem, n=20, seg=10)


@keepsake
def left_snuffer():  # Made for Edie Croom, who was told there was no such thing.
    m = iron()
    # every other snuffer leans right
    shaft(oak(), (0.72, -1.02), (-0.12, 0.72), 0.08)
    tube([(-0.07, 0, 0.62), (-0.18, 0, 0.84), (-0.44, 0, 0.98), (-0.68, 0, 0.78), (-0.7, 0, 0.62)], [0.055, 0.045, 0.045, 0.04, 0.035], m, n=40)
    bell(-0.7, 0.62, 0.38, 0.6)
    collar(m, -0.08, 0.62, 0.1, -25.7, 2)
    # a left glove, tied on by its cuff, thumb the right way for once
    g = cloth('glove', (0.34, 0.2, 0.12), bump=0.3)
    p = T(0.36, -0.2, -0.36) @ R(180 + 8) @ S(0.92)
    palm = [(-0.2, -0.24), (0.2, -0.24), (0.26, 0.05), (0.25, 0.3), (-0.23, 0.3), (-0.25, 0.05)]
    plate(palm, 0.16, g, xf=p, bevel=0.07, smooth_n=40)
    for x, ln, an in ((-0.17, 0.36, -8), (-0.05, 0.44, -2), (0.075, 0.42, 3), (0.19, 0.32, 10)):
        tube([(0, 0, 0), (0, 0, ln * .6), (0, 0, ln)], [0.075, 0.075, 0.06], g, n=12, xf=p @ T(x, 0, 0.22) @ R(an))
        ball(0.06, g, xf=p @ T(x, 0, 0.22) @ R(an) @ T(0, 0, ln), seg=16)
    tube([(0, 0, 0), (0, 0, 0.2), (0, 0, 0.34)], [0.09, 0.085, 0.07], g, n=12, xf=p @ T(-0.18, -0.02, -0.02) @ R(-52))
    ball(0.07, g, xf=p @ T(-0.18, -0.02, -0.02) @ R(-52) @ T(0, 0, 0.34), seg=16)
    lathe([(0.2, 0), (0.25, 0.04), (0.23, 0.2), (0.2, 0.22)], bone(), xf=p @ T(0, 0, -0.42), squash=0.5, solid=0.03)


@keepsake
def verger_pole():  # For high candles, cobwebs and, one evening, a bat.
    m = iron()
    tube([(-0.5, 0, -0.7), (-0.5, 0, 0.8)], 0.075, oak(), n=20)
    tube([(-0.5, 0, 0.7), (-0.46, 0, 1.0), (-0.1, 0, 1.1), (0.7, 0, 1.0)], [0.05, 0.05, 0.045, 0.03], m)
    bell(-0.5 - 0.42, 0.62, 0.26, 0.42)
    tube([(-0.5, 0, 0.85), (-0.7, 0, 0.98), (-0.9, 0, 0.88), (-0.92, 0, 0.62)], 0.035, m)
    # cobweb in the angle
    web = mat('web', (0.7, 0.7, 0.72), 0.7, bump=0, ao=0, emit=(0.6, 0.65, 0.8), emit_k=0.1)
    O = np.array((-0.44, 0.0, 1.02))
    ends = [np.array(p) for p in ((0.62, 0, 0.98), (0.4, 0, 0.72), (0.12, 0, 0.34), (-0.18, 0, -0.02), (-0.45, 0, -0.2))]
    for e in ends:
        tube([O, e], 0.012, web, n=6, seg=6)
    for q in (0.35, 0.6, 0.85):
        for a, b in zip(ends, ends[1:]):
            A, B = O + (a - O) * q, O + (b - O) * q
            tube([A, (A + B) / 2 + (O - (A + B) / 2) * 0.12, B], 0.01, web, n=8, seg=6)
    # the bat, asleep
    b = mat('bat', (0.1, 0.07, 0.065), 0.7, sheen=0.4, bump=0.4)
    xf = T(0.42, -0.1, 0.36) @ S(1.5)
    ball(0.2, b, xf=xf @ T(0, 0, 0), sx=0.8, sy=0.7, sz=1.6)
    ball(0.145, b, xf=xf @ T(0, -0.03, -0.38))
    for s in (-1, 1):
        plate([(0, 0.3), (0.2, 0.3), (0.34, 0.05), (0.3, -0.22), (0.2, -0.12), (0.1, -0.3), (0.02, -0.12)], 0.05, b, xf=xf @ T(0.02 * s, -0.12, 0.02) @ S(s, 1, 1) if s > 0 else xf @ T(-0.02, -0.12, 0.02) @ R(180, 'Z'), bevel=0.015)
        lathe([(0.001, 0), (0.05, 0.06), (0.06, 0.14)], b, xf=xf @ T(0.09 * s, -0.03, -0.47) @ R(180 - 18 * s), seg=16)
        ball(0.024, ember(3), xf=xf @ T(0.06 * s, -0.16, -0.38), seg=12)
        tube([(0.05 * s, 0, 0.28), (0.05 * s, 0.05, 0.46)], 0.02, b, xf=xf, n=6)


@keepsake
def borrowed_snuffer():  # "Return to M. Tarn," it says. Nobody liked to ask who.
    m = iron()
    shaft(ash())
    neck(m)
    bell(0.7, 0.62, 0.38, 0.6)
    collar(m, 0.07, 0.62, 0.1, 25.7, 2)
    # the label
    xf = T(0.3, -0.18, -0.52) @ R(-14)
    plate([(-0.36, -0.3), (0.36, -0.3), (0.36, 0.2), (0.2, 0.36), (-0.2, 0.36), (-0.36, 0.2)], 0.04, paper(), xf=xf, bevel=0.012)
    ring(0.055, 0.02, brass(), xf=xf @ T(0, -0.03, 0.25) @ R(90, 'X'), n=32)
    ik = ink()
    y = -0.035
    for path in ([(-0.22, y, -0.17), (-0.2, y, 0.08), (-0.11, y, -0.08), (-0.02, y, 0.08), (0.0, y, -0.17)], [(0.08, y, 0.08), (0.27, y, 0.08)], [(0.175, y, 0.08), (0.175, y, -0.17)]):
        tube(path, 0.026, ik, xf=xf, n=20, seg=6, smooth=False)
    tube([(-0.24, y, -0.24), (0.0, y, -0.225), (0.26, y, -0.24)], 0.016, ik, xf=xf, n=12, seg=6)
    tube([(-0.12, -0.08, 0.2), (0.0, -0.12, 0.18), (0.16, -0.12, -0.02), (0.24, -0.2, -0.25)], 0.018, bone(), n=30, seg=8)
    ring(0.1, 0.022, bone(), xf=T(-0.13, 0, 0.2) @ R(25.7))


@keepsake
def ash_snuffer():  # The handle has outlasted two wives and a roof.
    m = iron()
    shaft(ash(), (-0.72, -1.02), (0.12, 0.72), 0.135, 0.85)
    neck(m, r=0.05)
    bell(0.72, 0.6, 0.38, 0.6)
    collar(m, 0.09, 0.66, 0.13, 25.7, 2)
    ball(0.17, ash(), xf=T(-0.72, 0, -1.02))
    # two wedding rings pushed on over it
    for x, z in ((-0.36, -0.27), (-0.24, -0.02)):
        ring(0.175, 0.038, gold(), xf=T(x, 0, z) @ R(25.7 + (6 if x < -.3 else -5)), wide=1.5)


@keepsake
def quiet_snuffer():  # Padded, so as not to wake whoever had dozed off.
    m = iron()
    shaft(oak())
    neck(m)
    f = cloth('felt', (0.42, 0.36, 0.3), bump=0.9, bump_scale=24, vary=0.3, sheen=0.7)
    xf = T(0.68, 0, 0.62)
    lathe(curve_prof([(0.02, 0.06), (0.2, 0.02), (0.36, -0.2), (0.42, -0.48), (0.47, -0.64), (0.38, -0.72), (0.3, -0.66)], 34), f, xf=xf, wob=0.025, freq=4)
    y = bone()
    for i in range(9):  # big plain stitches round the hem
        a = math.radians(-170 + i * 20)
        x, q = math.cos(a), math.sin(a)
        tube([(0.425 * x, 0.425 * q, -0.4), (0.455 * x, 0.455 * q, -0.55)], 0.026, y, xf=xf, n=6, seg=8)
    # felt down the shaft too, tied with tape
    tube([(-0.62, 0, -0.82), (-0.28, 0, -0.1)], [0.13, 0.15, 0.13], f, n=24)
    for q in (0.12, 0.5, 0.88):
        ring(0.15, 0.022, y, xf=T(-0.62 + 0.34 * q, 0, -0.82 + 0.72 * q) @ R(25.7))


@keepsake
def hobley_fork():  # The Hobleys' toasting fork. Two prongs, after the arguments.
    m = iron()
    r = lambda p: (R(0) @ Vector(p))
    d = np.array((0.434, 0, 0.9))
    s = np.array((0.9, 0, -0.434))
    foot = np.array((-0.8, 0, -1.02))
    P = lambda a, b=0.0, y=0.0: tuple(foot + d * a + s * b + np.array((0, y, 0)))
    tube([P(0), P(0.55)], 0.085, oak(), n=12)
    collar(brass(), *(P(0.56)[0::2]), 0.09, 25.7, 2)
    tube([P(0.5), P(1.05)], 0.05, m, n=12)
    for k in (-1, 1):
        tube([P(1.0), P(1.12, 0.12 * k), P(1.3, 0.24 * k), P(1.9, 0.24 * k), P(2.3, 0.22 * k)], [0.05, 0.05, 0.045, 0.04, 0.012], m, n=50)
        tube([P(2.06, 0.235 * k, -0.0), P(2.3, 0.22 * k)], [0.044, 0.018], ember(5), n=8)
    # one slice between two twins
    t = mat('toast', (0.62, 0.32, 0.12), 0.85, vary=0.5, scale=4, bump=0.7, bump_scale=22)
    cr = mat('crust', (0.2, 0.08, 0.03), 0.8, bump=0.5)
    c = foot + d * 1.62
    slc = [(-0.4, -0.34), (0.4, -0.34), (0.4, 0.12), (0.5, 0.26), (0.4, 0.44), (0, 0.5), (-0.4, 0.44), (-0.5, 0.26), (-0.4, 0.12)]
    xf = T(c[0], -0.07, c[2]) @ R(25.7)
    plate(slc, 0.14, cr, xf=xf, bevel=0.04, smooth_n=70)
    plate([(x * 0.86, z * 0.86) for x, z in slc], 0.16, t, xf=xf, bevel=0.02, smooth_n=70)


@keepsake
def slate_hook():  # Una Slate's bean hook. She was out with it again on the Tuesday.
    st = steel()
    tube([(-0.55, 0, -1.08), (-0.38, 0, -0.15)], [0.1, 0.085, 0.08], oak(), n=16)
    collar(iron(), -0.38, -0.16, 0.1, 10, 3)
    # billhook: broad back, beak at the top
    o = [(-0.52, -0.12), (-0.26, -0.16), (-0.12, 0.05), (0.02, 0.35), (0.2, 0.56), (0.46, 0.62), (0.7, 0.5), (0.72, 0.62), (0.6, 0.86), (0.3, 1.04), (-0.1, 1.02), (-0.4, 0.78), (-0.54, 0.35)]
    plate(o, 0.1, st, bevel=0.03, smooth_n=110)
    # edge that has just thrown fire
    e = smooth_path([(-0.12, -0.055, 0.05), (0.02, -0.055, 0.35), (0.2, -0.055, 0.56), (0.46, -0.055, 0.62), (0.68, -0.055, 0.52)], 40)
    tube(e, [0.012, 0.03, 0.034, 0.03, 0.01], ember(5), n=40, seg=8, smooth=False)
    # a bean vine up the handle
    gr = mat('vine', (0.13, 0.17, 0.065), 0.65, vary=0.3)
    pts = [(-0.52 + 0.15 * q * 1.1 + 0.15 * math.cos(q * 11), 0.15 * math.sin(q * 11) - 0.0, -1.0 + 1.0 * q) for q in np.linspace(0, 1, 30)]
    tube(pts + [(-0.1, -0.15, 0.02), (0.15, -0.15, -0.1), (0.3, -0.12, -0.28)], 0.026, gr, n=130, seg=8)
    for x, z, a, k in ((0.3, -0.3, 8, 1.0), (0.02, -0.42, -10, 0.85), (0.58, -0.2, 22, 0.8)):
        xf = T(x, -0.16, z) @ R(a) @ S(k)
        tube([(0, 0, 0.05), (0.02, 0, -0.2), (0.06, 0, -0.5), (0.16, 0, -0.76)], [0.02, 0.08, 0.085, 0.015], gr, xf=xf, n=40, flat=0.7)
        for j in range(4):
            ball(0.062, mat('bean', (0.75, 0.66, 0.42), 0.5, sss=0.2, bump=0), xf=xf @ T(0.018 + j * 0.018, -0.05, -0.16 - j * 0.125), seg=14)
    for x, z, a in ((-0.2, -0.62, 60), (-0.72, -0.5, -70), (0.36, 0.02, 40)):
        plate([(0, 0), (0.13, 0.13), (0.12, 0.26), (0, 0.4), (-0.12, 0.26), (-0.13, 0.13)], 0.03, gr, xf=T(x, -0.16, z) @ R(a) @ S(0.8), bevel=0.01, smooth_n=40)


@keepsake
def last_orders():  # It cleared the taproom. One look, then the next man.
    m = iron()
    shaft(oak(), (-0.86, -1.04), (-0.08, 0.66), 0.1)
    tube([(-0.12, 0, 0.56), (-0.02, 0, 0.92), (0.24, 0, 1.06), (0.45, 0, 0.92), (0.46, 0, 0.7)], [0.07, 0.055, 0.05, 0.05, 0.045], m, n=40)
    collar(m, -0.14, 0.53, 0.12, 24.6, 2.4)
    # the snuffer's cup is a pewter tankard, upside down
    p = pewter()
    xf = T(0.44, 0, 0)
    lathe(curve_prof([(0.02, 0.68), (0.4, 0.68), (0.41, 0.62), (0.36, 0.55), (0.35, 0.2), (0.4, -0.2), (0.48, -0.3)], 50), p, xf=xf, solid=0.035, lining=void(), sharp=60)
    for z, r in ((0.45, 0.365), (0.05, 0.375), (-0.3, 0.48)):
        ring(r, 0.034, p, xf=xf @ T(0, 0, z))
    tube([(0.34, -0.05, 0.42), (0.62, -0.08, 0.46), (0.76, -0.1, 0.2), (0.66, -0.08, -0.06), (0.38, -0.04, -0.1)], [0.05, 0.06, 0.06, 0.05, 0.04], p, xf=xf, n=50, flat=0.8)
    # one drop left
    d = mat('ale', (0.8, 0.3, 0.04), 0.1, bump=0, vary=0, emit=(1, 0.4, 0.07), emit_k=2.2)
    for x, z, k in ((0.3, -0.52, 1.0), (0.5, -0.78, 1.25), (0.36, -1.02, 0.7)):
        lathe(curve_prof([(0.001, 0.16), (0.02, 0.1), (0.075, -0.02), (0.05, -0.1), (0.001, -0.12)], 20), d, xf=T(x, -0.1, z) @ S(k), seg=24)


# ------------------------------------------------------------------ shrouds

def hood_rows(w=0.62, hem=-1.1, flare=1.15, top=1.02, head=0.3):
    return [(top, 0.01, 0.01, 0.06), (top - 0.03, head * 0.45, head * 0.5, 0.05), (top - 0.13, head * 0.86, head * 0.95, 0.03), (top - 0.32, head, head * 1.05, 0.0),
            (top - 0.5, head * 0.92, head * 0.9, 0.02), (top - 0.6, head * 1.0, head * 0.85, 0.03), (top - 0.72, w * 0.86, 0.33, 0.03), (top - 0.86, w, 0.38, 0.03),
            (0.0, w * 1.02, 0.42, 0.0), ((hem) * 0.55, w * flare * 0.96, 0.48, 0), (hem, w * flare, 0.52, 0)]


def hood_open(face=62, gap=10, lower=16):
    """Face opening near the top, pinched at the throat, then a gap to the hem."""
    f = PchipInterpolator([0, 0.03, 0.12, 0.3, 0.45, 0.52, 0.6, 1.0], [0, face * 0.7, face, face * 0.95, face * 0.55, gap * 0.45, gap * 0.5, lower])
    return lambda v: float(f(v))


def hanger_peg():
    tube([(0, 0.3, 1.12), (0, -0.12, 1.12), (0, -0.2, 1.2)], [0.045, 0.045, 0.06], iron(), n=14)


def coat(m, lining, w=0.5, waist=0.44, hemw=0.62, hem=-1.05, gap=5, lower=12, sleeve=0.15, collar_=True, arm_out=0.16, seed=2, pleats=5, amp=0.05, depth=0.3):
    rows = [(0.92, 0.17, 0.14, 0.04), (0.86, 0.2, 0.17, 0.04), (0.76, w * 0.75, 0.22, 0.03), (0.62, w, depth * 0.85, 0.02), (0.3, w * 0.94, depth, 0), (0.0, waist, depth * 0.95, 0), (-0.35, (waist + hemw) / 2, depth * 1.1, 0), (hem, hemw, depth * 1.35, 0)]
    f = PchipInterpolator([0, 0.1, 0.3, 0.55, 1], [55, 34, gap, gap, lower])
    robe(rows, m, lining, open=lambda v: float(f(v)), pleats=pleats, amp=amp, seed=seed)
    for s in (-1, 1):
        x = s * w * 0.86
        tube([(x * 0.86, 0.02, 0.66), (x + s * 0.1, -0.02, 0.46), (x + s * arm_out, -0.05, 0.02), (x + s * (arm_out + 0.03), -0.12, -0.34)], [sleeve * 0.95, sleeve * 1.05, sleeve * 0.95, sleeve * 0.95], m, n=40, seg=24)
        ring(sleeve * 0.86, 0.035, m, xf=T(x + s * (arm_out + 0.03), -0.125, -0.35) @ R(12, 'X'), n=40)
        ball(sleeve * 0.84, void(), xf=T(x + s * (arm_out + 0.03), -0.125, -0.35), sz=0.2, seg=20)
        if collar_:
            plate([(0.02, 0.0), (0.2, 0.3), (0.27, 0.12), (0.22, -0.14)], 0.05, m, xf=(T(0.02, -0.24, 0.62) if s > 0 else T(-0.02, -0.24, 0.62) @ R(180, 'Z')) @ R(-12, 'X'), bevel=0.016)
    return rows


def buttons(m, pts, r=0.045):
    for x, y, z in pts:
        ball(r, m, xf=T(x, y, z), sy=0.5, seg=18)


@keepsake
def sitting_shawl():  # Worn thin at one shoulder, where a baby went.
    wool = cloth('shawl', (0.4, 0.33, 0.25), bump=1.0, bump_scale=26)
    rows = [(0.72, 0.24, 0.16, 0.03), (0.66, 0.34, 0.22, 0.02), (0.54, 0.62, 0.28, 0), (0.34, 0.76, 0.34, 0), (0.05, 0.84, 0.4, 0), (-0.25, 0.86, 0.44, 0)]
    hem = lambda a: 0.75 * max(0.0, 1 - abs(((a / PI) % 2)) / 0.62) + 0.75 * max(0.0, 1 - abs((2 - (a / PI) % 2)) / 0.62)
    robe(rows, wool, cloth('shawl_in', (0.12, 0.09, 0.07)), pleats=7, amp=0.07, hem=hem, seed=4, solid=0.05)
    # fringe
    fr = cloth('fringe', (0.5, 0.42, 0.31))
    for i in range(-15, 16):
        a = i / 15 * 1.42
        x, y = math.sin(a) * 0.87, -math.cos(a) * 0.46
        z = -0.25 - hem(a)
        tube([(x, y, z + 0.03), (x * 1.02, y * 1.02, z - 0.1), (x * 1.01 + 0.02 * (i % 2), y, z - 0.22)], [0.03, 0.022, 0.034], fr, n=10, seg=8)
    # knitted stripes
    for z, k in ((0.2, 0.0), (0.08, 0.0)):
        tube([(math.sin(a) * 0.83, -math.cos(a) * 0.42, z - hem(a) * 0.45) for a in np.linspace(-1.35, 1.35, 40)], 0.022, fr, n=40, seg=8, smooth=False)
    # the thin place, with the light coming through it
    thin = pane_mat('thin', (1.0, 0.4, 0.1), 1.5, cx=0.47, cz=0.42, r=0.3, clear=0.0, streak=0.8)
    c = T(0.44, -0.27, 0.43) @ R(26, 'Z') @ R(-40, 'X') @ R(-24)
    plate([(0.24, 0.02), (0.17, 0.13), (0.03, 0.17), (-0.14, 0.13), (-0.23, 0.01), (-0.15, -0.12), (0.02, -0.16), (0.18, -0.1)], 0.05, thin, xf=c, bevel=0.01, smooth_n=50)
    for k in (-0.14, -0.05, 0.05, 0.14):
        tube([(k - 0.02, -0.04, -0.19), (k + 0.02, -0.05, 0), (k, -0.04, 0.19)], 0.014, wool, xf=c, n=10, seg=6)
    for k in (-0.07, 0.04):
        tube([(-0.25, -0.045, k), (0, -0.055, k + 0.02), (0.25, -0.045, k)], 0.014, wool, xf=c, n=10, seg=6)
    pin(-0.02, -0.33, 0.36)


def pin(x, y, z, k=1.0):
    ring(0.085 * k, 0.022 * k, brass(), xf=T(x, y, z) @ R(90, 'X'), n=36)
    tube([(x - 0.14 * k, y - 0.03, z - 0.06 * k), (x + 0.14 * k, y - 0.03, z + 0.06 * k)], [0.012 * k, 0.018 * k], brass(), n=6)


@keepsake
def funeral_best():  # Let out three times. He enjoyed the ham.
    bk = cloth('best', (0.05, 0.047, 0.055), bump=0.25)
    ln = cloth('shirt', (0.72, 0.64, 0.52), bump=0.2)
    inset = cloth('inset', (0.2, 0.17, 0.15), bump=0.3)
    # a wide waistcoat-shaped belly under a coat that nearly meets
    lathe(curve_prof([(0.001, 0.84), (0.16, 0.82), (0.34, 0.6), (0.5, 0.25), (0.6, -0.15), (0.58, -0.45), (0.4, -0.7), (0.001, -0.74)], 40), ln, squash=0.72, xf=T(0, 0.03, 0))
    rows = [(0.94, 0.18, 0.15, 0.05), (0.86, 0.22, 0.2, 0.04), (0.74, 0.46, 0.28, 0.03), (0.56, 0.6, 0.36, 0.02), (0.2, 0.66, 0.45, 0), (-0.15, 0.72, 0.5, 0), (-0.5, 0.72, 0.5, 0), (-1.02, 0.74, 0.5, 0)]
    f = PchipInterpolator([0, 0.12, 0.35, 0.55, 0.72, 1], [60, 40, 24, 13, 17, 34])
    robe(rows, bk, void(), open=lambda v: float(f(v)), pleats=4, amp=0.03, seed=3)
    for s in (-1, 1):
        x = s * 0.55
        tube([(x * 0.86, 0.02, 0.66), (x + s * 0.13, -0.04, 0.44), (x + s * 0.26, -0.08, 0.0), (x + s * 0.27, -0.14, -0.38)], [0.17, 0.19, 0.17, 0.16], bk, n=40, seg=24)
        ring(0.13, 0.045, ln, xf=T(x + s * 0.27, -0.15, -0.42) @ R(12, 'X'), n=36)
        # the three strips let into the sides
        for i in range(3):
            a = 0.55 + i * 0.2
            tube([(s * math.sin(a) * 0.63, -math.cos(a) * 0.42, 0.42), (s * math.sin(a) * 0.68, -math.cos(a) * 0.475, 0.1), (s * math.sin(a) * 0.74, -math.cos(a) * 0.52, -0.2), (s * math.sin(a) * 0.75, -math.cos(a) * 0.52, -0.56)], 0.03, inset, n=24, seg=8)
        plate([(0.0, 0.0), (0.26, 0.42), (0.36, 0.2), (0.2, -0.18)], 0.05, bk, xf=(T(0.05, -0.36, 0.42) if s > 0 else T(-0.05, -0.36, 0.42) @ R(180, 'Z')) @ R(-16, 'X'), bevel=0.016)
    # tie, and one button doing all the work
    plate([(-0.05, 0.05), (0.05, 0.05), (0.075, -0.4), (0, -0.52), (-0.075, -0.4)], 0.05, ink(), xf=T(0, -0.33, 0.66) @ R(-20, 'X'), bevel=0.015)
    buttons(brass(), [(0.0, -0.56, -0.17)], 0.075)
    tube([(-0.17, -0.5, -0.17), (0.17, -0.5, -0.17)], 0.022, bk, n=6)


@keepsake
def patched_shroud():  # Nineteen patches. Only the first is badly sewn.
    sh = cloth('shroud', (0.13, 0.115, 0.11))
    rows = hood_rows(0.6)
    robe(rows, sh, void(), open=hood_open(60, 6, 6), pleats=8, amp=0.05, seed=6)
    g = rng(11)
    tones = [(0.42, 0.34, 0.24), (0.28, 0.2, 0.14), (0.36, 0.33, 0.32), (0.5, 0.43, 0.32), (0.22, 0.24, 0.3)]
    fs = [PchipInterpolator(np.linspace(0, 1, len(rows)), np.array(rows)[:, k]) for k in range(4)]
    zq = lambda z: np.interp(-z, -np.array([float(fs[0](q)) for q in np.linspace(0, 1, 200)]), np.linspace(0, 1, 200))
    spots = [(-52, 0.06), (-28, -0.14), (-60, -0.38), (-30, -0.5), (-50, -0.8), (-20, -0.86), (20, -0.04), (46, 0.1), (62, -0.22), (32, -0.36), (54, -0.6), (24, -0.72), (48, -0.94), (-74, -0.1), (76, -0.52)]
    for i, (deg, z) in enumerate(spots):
        a = math.radians(deg)
        q = zq(z)
        rx, ry, cy = (float(fs[k](q)) * 1.02 for k in (1, 2, 3))
        p = (math.sin(a) * rx, cy - math.cos(a) * ry, z)
        nrm = math.degrees(math.atan2(math.sin(a) / rx, math.cos(a) / ry))
        c = cloth(f'p{i % 5}', tones[i % 5])
        s1, s2 = g.uniform(0.1, 0.14, 2)
        tl = g.uniform(-14, 14)
        xf = T(*p) @ R(nrm, 'Z') @ R(tl)
        plate([(-s1, -s2), (s1, -s2), (s1, s2), (-s1, s2)], 0.05, c, xf=xf, bevel=0.02)
        if i == 1:      # the first one, sewn on by somebody learning
            for k in range(5):
                u = -s1 + 2 * s1 * k / 4
                tube([(u, -0.03, s2 - 0.03), (u + 0.035 * (-1) ** k, -0.04, s2 + 0.05)], 0.016, bone(), xf=xf, n=4, seg=6)
                tube([(-s1 + 0.03, -0.03, u), (-s1 - 0.05, -0.04, u + 0.03 * (-1) ** k)], 0.016, bone(), xf=xf, n=4, seg=6)


@keepsake
def sale_linen():  # She bought it for herself at a sale, forty years early.
    ln = cloth('linen', (0.66, 0.56, 0.42), bump=0.35, bump_scale=60)
    for i, (z, w, d) in enumerate(((-0.62, 1.0, 0.62), (-0.36, 0.97, 0.6), (-0.1, 0.99, 0.6), (0.16, 0.95, 0.58))):
        # each fold is one thick, soft slab with a rolled front edge
        out = [(-d, -0.12), (d * 0.9, -0.12), (d, 0), (d * 0.9, 0.12), (-d, 0.12)]
        sec = smooth_path(out + [out[0]], 60)[:-1]
        v = []
        N = 40
        for k in range(N):
            x = -w + 2 * w * k / (N - 1)
            e = 1 - 0.06 * abs(x / w) ** 6
            for (a, b) in sec:
                v.append((x + 0.01 * math.sin(i * 3), -a * e, z + b * (1 + 0.05 * math.sin(x * 5 + i * 2)) - 0.03 * (x / w) ** 4))
        f = grid_faces(N, len(sec), True) + [tuple(range(len(sec))), tuple((N - 1) * len(sec) + j for j in range(len(sec)))[::-1]]
        mesh(v, f, ln, smooth=60, xf=R(-2 + i * 1.3, 'Z'))
        tube([(-w * .97, -d - 0.005, z), (w * .97, -d - 0.005, z)], 0.012, void(), n=10, seg=6)
    # tape round it, and the ticket still on
    tp = cloth('tape', (0.2, 0.1, 0.07), bump=0.2)
    box(0.15, 1.27, 1.1, tp, xf=T(-0.3, 0, -0.22), bevel=0.03)
    box(2.04, 0.13, 0.03, tp, xf=T(0, -0.05, 0.305), bevel=0.01)
    for a in (-1, 1):
        tube([(-0.3, -0.05, 0.33), (-0.3 + 0.18 * a, -0.09, 0.52), (-0.3 + 0.38 * a, -0.05, 0.48), (-0.3 + 0.2 * a, -0.03, 0.36), (-0.3, -0.05, 0.33)], 0.05, tp, n=40, flat=0.5)
    xf = T(0.42, -0.72, -0.1) @ R(-12)
    plate([(-0.26, -0.36), (0.26, -0.36), (0.26, 0.2), (0.0, 0.4), (-0.26, 0.2)], 0.04, paper(), xf=xf, bevel=0.012)
    ring(0.045, 0.018, brass(), xf=xf @ T(0, -0.03, 0.22) @ R(90, 'X'), n=28)
    for z in (0.02, -0.12, -0.24):
        tube([(-0.16, -0.035, z), (0.0, -0.035, z + 0.02), (0.16, -0.035, z)], 0.02, ink(), xf=xf, n=10, seg=6)
    tube([(0.46, -0.76, 0.12), (0.2, -0.7, 0.4), (-0.2, -0.3, 0.38)], 0.016, bone(), n=20, seg=6)
    return dict(pitch=26)


@keepsake
def toast_habit():  # Has a pocket sewn inside the pocket. There are crumbs in it.
    h = cloth('habit', (0.2, 0.125, 0.075), bump=0.8, bump_scale=22)
    robe(hood_rows(0.56, flare=1.18, head=0.31), h, void(), open=hood_open(58, 0, 0), pleats=7, amp=0.055, seed=9)
    for s in (-1, 1):  # wide sleeves, tucked across
        tube([(s * 0.44, 0, 0.2), (s * 0.68, -0.16, -0.06), (s * 0.5, -0.42, -0.22)], [0.17, 0.2, 0.23], h, n=30, seg=24)
        ball(0.19, void(), xf=T(s * 0.48, -0.47, -0.23) @ R(-s * 50, 'Z') @ R(30, 'X'), sy=0.3, seg=20)
    rp = mat('rope', (0.62, 0.5, 0.32), 0.85, bump=0.9, bump_scale=30)
    ring(0.6, 0.045, rp, xf=T(0, 0, -0.32) @ S(1, 0.78, 1))
    tube([(-0.06, -0.52, -0.33), (-0.1, -0.56, -0.62), (-0.07, -0.58, -0.98)], [0.04, 0.036, 0.05], rp, n=24)
    for z in (-0.6, -0.78):
        ball(0.062, rp, xf=T(-0.1, -0.57, z), seg=14)
    # the pocket, and what is in it
    plate([(-0.2, -0.2), (0.2, -0.2), (0.2, 0.18), (-0.2, 0.18)], 0.07, h, xf=T(0.3, -0.52, -0.68) @ R(16, 'Z') @ R(-3), bevel=0.02)
    t = mat('toast2', (0.75, 0.38, 0.13), 0.85, vary=0.4, scale=8, bump=0.6, bump_scale=30, emit=(1, 0.35, 0.05), emit_k=0.12)
    plate([(-0.15, -0.2), (0.15, -0.2), (0.17, 0.12), (0.08, 0.2), (-0.08, 0.2), (-0.17, 0.12)], 0.06, t, xf=T(0.3, -0.48, -0.44) @ R(14), bevel=0.015, smooth_n=50)
    for x, z in ((0.12, -0.96), (0.42, -1.0), (0.5, -0.86)):
        ball(0.03, t, xf=T(x, -0.6, z), seg=10)


@keepsake
def ferry_oilskin():  # He never learned to swim. He said it would look like doubt.
    o = mat('oil', (0.34, 0.17, 0.035), 0.24, vary=0.4, scale=3, bump=0.3, bump_scale=5, coat=0.8)
    coat(o, void(), w=0.5, waist=0.5, hemw=0.72, gap=2, lower=9, sleeve=0.17, collar_=False, pleats=5, amp=0.045, seed=12, arm_out=0.2)
    # sou'wester
    lathe(curve_prof([(0.001, 1.2), (0.14, 1.18), (0.26, 1.06), (0.29, 0.92), (0.36, 0.86), (0.54, 0.74), (0.55, 0.72)], 40), o, xf=T(0, 0.0, -0.02) @ R(10, 'X'), solid=0.035, wob=0.02, lining=void())
    buttons(brass(), [(0.02, -0.34, 0.5), (0.02, -0.39, 0.22), (0.02, -0.4, -0.06)], 0.05)
    # river water still running off
    w = mat('water', (0.35, 0.5, 0.62), 0.05, vary=0, bump=0, emit=(0.3, 0.5, 0.8), emit_k=0.5)
    for x, z, k in ((-0.6, -1.2, 1), (0.1, -1.24, 1.2), (0.62, -1.18, 0.9)):
        lathe(curve_prof([(0.001, 0.15), (0.02, 0.09), (0.06, -0.02), (0.04, -0.08), (0.001, -0.095)], 16), w, xf=T(x, -0.3, z) @ S(k), seg=20)


@keepsake
def sheep_cloak():  # Smells of sheep. So did Lorrie Tamsin, and no complaints.
    c = cloth('hill', (0.16, 0.13, 0.1), bump=0.9, bump_scale=18)
    robe([(0.7, 0.2, 0.18, 0.03), (0.6, 0.42, 0.27, 0.02), (0.42, 0.62, 0.36, 0), (0.0, 0.68, 0.42, 0), (-0.6, 0.78, 0.5, 0), (-1.02, 0.84, 0.52, 0)], c, cloth('hill_in', (0.3, 0.25, 0.18)), open=lambda v: 5 + 14 * v, pleats=7, amp=0.06, seed=14)
    f = cloth('fleece', (0.7, 0.6, 0.45), bump=1.0, bump_scale=20, vary=0.2)
    g = rng(5)
    for ringi, (z, rx, ry, n, r) in enumerate(((0.8, 0.22, 0.2, 9, 0.13), (0.66, 0.42, 0.32, 15, 0.145), (0.48, 0.6, 0.42, 19, 0.15), (0.29, 0.69, 0.48, 21, 0.14))):
        for i in range(n):
            a = 2 * PI * (i + 0.5 * (ringi % 2)) / n + g.uniform(-0.06, 0.06)
            ball(r * g.uniform(0.9, 1.15), f, xf=T(rx * math.sin(a), -ry * math.cos(a), z + g.uniform(-0.03, 0.03)), bumps=0.09, seed=i, seg=18)
    # hem of fleece, and a horn toggle
    for i in range(23):
        a = -1.35 + 2.7 * i / 22
        if abs(a) > 0.32:
            ball(0.085, f, xf=T(0.86 * math.sin(a), -0.54 * math.cos(a), -1.02), seg=14, bumps=0.08, seed=i)
    tube([(-0.17, -0.62, 0.2), (0, -0.67, 0.18), (0.17, -0.62, 0.22)], [0.03, 0.055, 0.025], bone(), n=14)


@keepsake
def arrowby_shawl():  # One dance left in it.
    a_ = cloth('dance', (0.3, 0.06, 0.045), bump=0.3, sheen=0.6)
    # caught mid-turn: nobody inside, everything flying out
    rows = [(0.86, 0.17, 0.15, 0), (0.78, 0.28, 0.24, 0), (0.62, 0.44, 0.38, 0), (0.34, 0.56, 0.5, 0), (0.02, 0.78, 0.7, 0), (-0.3, 1.14, 1.0, 0), (-0.42, 1.36, 1.2, 0)]
    robe(rows, a_, cloth('dance_in', (0.42, 0.1, 0.05), bump=0.2), pleats=6, amp=0.13, seed=21, twist=2.6, amp_pow=1.2, solid=0.03, xf=R(-9))
    # the hem is alight and does not mind
    t = np.linspace(0, 1, 7)
    fs = [PchipInterpolator(t, np.array(rows)[:, k]) for k in range(4)]
    ph = rng(21).uniform(0, 6.3, 5)
    pts = []
    for j in range(220):
        a = 2 * PI * j / 220
        fold = math.sin(6 * a + ph[0] + 2.6) + 0.5 * math.sin(10.2 * a + ph[1]) + 0.35 * math.sin(3.6 * a + ph[2] - 2)
        k = 1 + 0.13 * fold
        pts.append((math.sin(a) * 1.36 * k, -math.cos(a) * 1.2 * k, -0.42))
    tube(pts, 0.042, ember(5.5), closed=True, seg=8, xf=R(-9))
    g = rng(2)
    for i in range(0, 220, 9):
        p = np.array(pts[i])
        if p[1] < 0.5:
            tube([p, p + (0.02, -0.02, -0.12), p + (g.uniform(-.05, .05), -0.03, -0.26)], [0.028, 0.02, 0.028], cloth('dfr', (0.55, 0.22, 0.09)), n=10, seg=8, xf=R(-9))
    point((0, -0.2, -0.8), 40)
    return dict(pitch=20, span=3.7)


@keepsake
def shale_coat():  # Kept by the door for whoever needed it. That is you.
    w = oak()
    for i in range(4):  # the door
        box(0.4, 0.08, 2.5, w, xf=T(-0.63 + i * 0.42, 0.55, 0.0), bevel=0.02)
    iron_ = iron()
    box(1.7, 0.06, 0.12, iron_, xf=T(0, 0.49, 0.98), bevel=0.02)
    tube([(0, 0.5, 0.98), (0, 0.05, 0.96), (0, 0.0, 1.08)], [0.05, 0.045, 0.06], iron_, n=16)
    c = cloth('spare', (0.3, 0.19, 0.1), bump=0.7, bump_scale=24)
    coat(c, cloth('warm', (0.55, 0.2, 0.05), emit=(1, 0.36, 0.07), emit_k=0.4), w=0.47, waist=0.42, hemw=0.56, hem=-0.98, gap=15, lower=24, sleeve=0.145, arm_out=0.1, seed=31)
    ring(0.07, 0.02, c, xf=T(0, 0.0, 0.98) @ R(90, 'X'), n=24)
    buttons(bone(), [(0.17, -0.31, 0.32), (0.16, -0.31, 0.08), (0.17, -0.33, -0.18)], 0.045)
    point((0, 0.05, 0.1), 9)


@keepsake
def goose_cloak():  # Captain never found out it was only feathers.
    base = cloth('goose', (0.4, 0.37, 0.33))
    rows = [(0.86, 0.17, 0.15, 0.03), (0.74, 0.34, 0.24, 0.02), (0.55, 0.56, 0.32, 0), (0.1, 0.62, 0.38, 0), (-0.5, 0.72, 0.44, 0), (-0.95, 0.78, 0.48, 0)]
    robe(rows, base, void(), open=lambda v: 5 + 10 * v, pleats=5, amp=0.02, seed=41)
    fs = [PchipInterpolator(np.linspace(0, 1, 6), np.array(rows)[:, k]) for k in range(4)]
    fe = mat('feather', (0.78, 0.73, 0.64), 0.6, vary=0.16, bump=0.25, bump_scale=30, sheen=0.3, sss=0.1)
    ed = mat('feather2', (0.3, 0.28, 0.27), 0.6, vary=0.2, bump=0.25)
    shape = [(0, 0.06), (0.09, -0.03), (0.125, -0.2), (0.09, -0.35), (0, -0.43), (-0.09, -0.35), (-0.125, -0.2), (-0.09, -0.03)]
    g = rng(8)
    N = 9
    for k in range(N):
        q = 0.05 + 0.85 * k / (N - 1)
        z, rx, ry, cy = (float(f(q)) for f in fs)
        n = 9 + int(rx * 12)
        for i in range(n):
            a = -1.75 + 3.5 * (i + 0.5 * (k % 2)) / n
            if abs(a) < 0.12 + 0.18 * q:
                continue
            sc = (0.75 + 0.55 * q)
            slope = 40 * (1 - q) ** 2
            xf = T(math.sin(a) * rx * 1.05, cy - math.cos(a) * ry * 1.06 - 0.02, z) @ R(math.degrees(math.atan2(math.sin(a) / rx, math.cos(a) / ry)), 'Z') @ R(-10 - slope, 'X') @ R(g.uniform(-7, 7)) @ S(sc)
            plate(shape, 0.022, ed if (k == N - 1) or g.random() < 0.07 else fe, xf=xf, bevel=0.007, smooth_n=26)
    # a goose is mostly neck: the clasp is its head
    b = mat('beak', (0.8, 0.28, 0.03), 0.4, bump=0.1, emit=(1, 0.3, 0.03), emit_k=0.6)
    gw = mat('gooseneck', (0.85, 0.8, 0.7), 0.6, vary=0.06, bump=0.1, sss=0.2)
    tube([(0.3, -0.34, 0.5), (0.16, -0.42, 0.62), (-0.06, -0.46, 0.62), (-0.2, -0.48, 0.5)], [0.08, 0.085, 0.085, 0.08], gw, n=30)
    ball(0.125, gw, xf=T(-0.22, -0.5, 0.48), sx=1.15)
    tube([(-0.28, -0.52, 0.46), (-0.4, -0.55, 0.38), (-0.52, -0.56, 0.3)], [0.085, 0.07, 0.03], b, n=14, flat=0.7)
    ball(0.028, ink(), xf=T(-0.25, -0.63, 0.52), seg=12)


# ------------------------------------------------------------------ lanterns

def bail(m, w, z, h, r=0.03):
    """The wire a lantern is carried by."""
    tube([(-w, 0, z), (-w * 1.02, 0, z + h * 0.45), (-w * 0.45, 0, z + h), (0, 0, z + h * 1.08), (w * 0.45, 0, z + h), (w * 1.02, 0, z + h * 0.45), (w, 0, z)], r, m, n=60)


def cage(m, w, z0, z1, post=0.055, pane=None, yaw=28):
    """Four posts, two frames, four panes."""
    xf = R(yaw, 'Z')
    for x in (-1, 1):
        for y in (-1, 1):
            box(post * 1.6, post * 1.6, z1 - z0, m, xf=xf @ T(x * w, y * w, (z0 + z1) / 2), bevel=0.015)
    for z in (z0, z1):
        box(w * 2.25, w * 2.25, 0.09, m, xf=xf @ T(0, 0, z), bevel=0.02)
    if pane:
        for a in range(4):
            box(w * 1.9, 0.02, z1 - z0, pane, xf=xf @ R(90 * a, 'Z') @ T(0, -w, (z0 + z1) / 2), bevel=0)
    return xf


def roof(m, w, z, h, yaw=28, vent=True):
    xf = R(yaw + 45, 'Z')
    lathe([(w * 1.65, z), (w * 1.62, z + 0.05), (w * 0.5, z + h), (w * 0.4, z + h * 1.02)], m, seg=4, xf=xf, sharp=20)
    if vent:
        lathe([(w * 0.42, z + h * 0.95), (w * 0.42, z + h * 1.3), (w * 0.55, z + h * 1.32), (w * 0.1, z + h * 1.55), (0.001, z + h * 1.55)], m, seg=32, sharp=30)


@keepsake
def byre_lantern():  # Hung over thirty calvings. It is not easily shocked.
    m = iron()
    p = pane_mat('horn', (1.0, 0.36, 0.07), 2.3, 0, -0.35, 0.75, clear=0.12, streak=0.6)
    cage(m, 0.44, -0.86, 0.3, 0.06, p)
    roof(m, 0.44, 0.34, 0.36)
    candle(0.38, 0.13, xf=T(0, 0, -0.82))
    flame(0.36, xf=T(0, 0, -0.4), light=16)
    bail(m, 0.36, 0.55, 0.52, 0.035)
    # crossed bars, and straw
    xf = R(28, 'Z')
    for a in (0, 90, 270):
        box(0.05, 0.03, 1.1, m, xf=xf @ R(a, 'Z') @ T(0, -0.465, -0.28), bevel=0.01)
        box(0.86, 0.03, 0.05, m, xf=xf @ R(a, 'Z') @ T(0, -0.465, -0.28), bevel=0.01)
    s = mat('straw', (0.72, 0.48, 0.18), 0.7, vary=0.3, bump=0.2)
    g = rng(3)
    for i in range(46):
        x, y = g.uniform(-0.85, 0.85), g.uniform(-0.75, 0.2)
        a = g.uniform(-0.6, 0.6)
        L = g.uniform(0.2, 0.36)
        z = -0.98 + g.uniform(0, 0.1) - abs(x) * 0.06
        tube([(x - L * math.cos(a), y, z - L * math.sin(a) * 0.35), (x, y - 0.03, z + 0.05), (x + L * math.cos(a), y, z + L * math.sin(a) * 0.35)], 0.02, s, n=8, seg=6)
    return dict(pitch=14)


@keepsake
def mended_lantern():  # Dropped on their wedding night. They kept all the pieces.
    m = brass()
    ld = mat('lead', (0.035, 0.033, 0.034), 0.7, 0.0, bump=0.3)
    # a round glass, put back together piece by piece
    prof = curve_prof([(0.26, -0.72), (0.5, -0.5), (0.6, -0.18), (0.52, 0.14), (0.3, 0.36)], 24)
    lathe(prof, pane_mat('glass2', (1.0, 0.4, 0.09), 2.4, 0, -0.2, 0.85, clear=0.1, streak=0.25))
    P = PchipInterpolator([z for _, z in prof], [r for r, _ in prof])

    def seam(path):
        q = smooth_path(path, 30)
        tube([(P(z) * 1.01 * math.sin(a), -P(z) * 1.01 * math.cos(a), z) for a, z in q], 0.03, ld, n=30, seg=8, smooth=False)
    hub = (0.12, -0.12)
    for e in ((-0.5, 0.33), (0.25, 0.35), (0.9, 0.2), (1.4, -0.2), (0.75, -0.62), (0.0, -0.7), (-0.7, -0.6), (-1.3, -0.1)):
        mid = ((hub[0] + e[0]) / 2 + 0.09 * math.sin(e[0] * 9), (hub[1] + e[1]) / 2 + 0.07 * math.cos(e[1] * 9))
        seam([hub, mid, e])
    seam([(-0.35, 0.08), (0.18, 0.12), (0.5, 0.05)])
    seam([(0.5, -0.38), (0.72, -0.1), (0.5, 0.05)])
    seam([(-0.62, -0.34), (-0.2, -0.42), (0.05, -0.4)])
    flame(0.42, xf=T(0, 0, -0.45), light=16)
    lathe([(0.001, -0.98), (0.46, -0.98), (0.46, -0.9), (0.3, -0.84), (0.28, -0.7), (0.32, -0.68)], m, sharp=30)
    lathe([(0.34, 0.34), (0.38, 0.4), (0.24, 0.56), (0.2, 0.7), (0.26, 0.72), (0.1, 0.84), (0.001, 0.86)], m, sharp=30)
    bail(m, 0.36, 0.38, 0.72, 0.03)
    # tied with a bit of ribbon from the day
    tp = cloth('rib', (0.6, 0.52, 0.42), bump=0.1)
    for s in (-1, 1):
        tube([(0, -0.3, 0.47), (0.16 * s, -0.36, 0.57), (0.3 * s, -0.34, 0.5), (0.15 * s, -0.33, 0.43), (0, -0.3, 0.47)], 0.035, tp, n=30, flat=0.5)
        tube([(0, -0.32, 0.46), (0.08 * s, -0.42, 0.3), (0.16 * s, -0.5, 0.14)], 0.032, tp, n=16, flat=0.5)


@keepsake
def window_lamp():  # Lit for a son at sea. He came home and nobody told the lamp.
    w = oak()
    # a pointed window with the night in it
    def arch(k, zb):
        pts = [(-0.72 * k, zb), (0.72 * k, zb), (0.72 * k, 0.2)]
        pts += [(0.72 * k - 0.72 * k * (1 - math.cos(t)) , 0.2 + 0.86 * k * math.sin(t)) for t in np.linspace(0.1, PI / 2, 10)]
        pts += [(-x, z) for x, z in pts[-2:1:-1]]
        return pts
    st = mat('sill', (0.24, 0.21, 0.185), 0.8, vary=0.3, bump=0.7, bump_scale=10)
    plate(arch(1.18, -0.9), 0.3, st, xf=T(0, 0.45, 0), bevel=0.04, holes=[arch(0.92, -0.78)])
    night = mat('night', (0.03, 0.05, 0.1), 0.3, vary=0.5, scale=2, bump=0, ao=0, emit=(0.06, 0.12, 0.3), emit_k=0.6)
    plate(arch(0.95, -0.8), 0.02, night, xf=T(0, 0.52, 0), bevel=0.0)
    for a in ((0, -0.8, 0, 1.0), (-0.7, 0.18, 0.7, 0.18)):
        tube([(a[0], 0.44, a[1]), (a[2], 0.44, a[3])], 0.035, ink(), n=6)
    # moon on the sea, a long way off
    ball(0.1, mat('moon', (0.5, 0.6, 0.8), 1, bump=0, emit=(0.5, 0.65, 1.0), emit_k=1.0), xf=T(0.36, 0.49, 0.5), sy=0.1)
    box(2.0, 0.72, 0.16, st, xf=T(0, 0.12, -0.92), bevel=0.04)
    b = brass()
    lathe(curve_prof([(0.001, -0.84), (0.27, -0.84), (0.25, -0.78), (0.1, -0.72), (0.09, -0.6), (0.24, -0.5), (0.27, -0.36), (0.16, -0.24), (0.14, -0.2)], 40), b, xf=T(-0.12, -0.1, 0))
    lathe(curve_prof([(0.15, -0.2), (0.24, -0.02), (0.2, 0.2), (0.11, 0.4), (0.11, 0.62)], 30), pane_mat('chim', (1, 0.4, 0.1), 0.8, -0.12, 0.05, 0.4, clear=0.6), xf=T(-0.12, -0.1, 0))
    flame(0.44, xf=T(-0.12, -0.1, -0.18), light=24)


@keepsake
def shaded_lamp():  # Dark on one side, so that one of them could sleep.
    b = brass()
    lathe(curve_prof([(0.001, -1.0), (0.5, -1.0), (0.5, -0.94), (0.2, -0.86), (0.08, -0.7), (0.1, -0.55), (0.07, -0.4), (0.24, -0.34), (0.24, -0.29)], 50), b, sharp=30)
    candle(0.4, 0.14, xf=T(0, 0, -0.3))
    flame(0.46, xf=T(0, 0, 0.14), light=36, k=11)
    # half a shade: black iron, on the right
    v, nv, nu = [], 24, 60
    for i in range(nv):
        q = i / (nv - 1)
        r = 0.62 - 0.26 * q
        z = -0.34 + 1.2 * q
        for j in range(nu):
            a = math.radians(-4 + 190 * j / (nu - 1))
            v.append((math.sin(a) * r, -math.cos(a) * r, z))
    mesh(v, grid_faces(nv, nu, False), iron(), smooth=180, solid=0.04, lining=mat('refl', (0.8, 0.4, 0.14), 0.3, 0.9, bump=0.1))
    ring(0.36, 0.03, iron(), xf=T(0, 0, 0.86))
    tube([(0.24, 0, -0.3), (0.45, 0, -0.38), (0.6, 0, -0.34)], 0.03, iron(), n=10)
    tube([(-0.36, 0, 0.86), (-0.3, 0, 1.0), (0, 0, 1.12), (0.3, 0, 1.0), (0.36, 0, 0.86)], 0.028, iron(), n=30)
    # a crescent and a star punched in the sleeping side
    e = ember(3.5)
    for a, z, k in ((62, 0.38, 0.05), (84, 0.1, 0.04), (48, 0.02, 0.035)):
        r = 0.62 - 0.26 * (z + 0.34) / 1.2 + 0.025
        ball(k, e, xf=T(math.sin(math.radians(a)) * r, -math.cos(math.radians(a)) * r, z), seg=12)


@keepsake
def poacher_lantern():  # It has the gamekeeper's initials on it.
    m = iron()
    lathe(curve_prof([(0.001, -0.94), (0.5, -0.94), (0.5, -0.84), (0.44, -0.82), (0.44, 0.34), (0.5, 0.36), (0.5, 0.44)], 60), m, sharp=30, xf=T(0.05, 0, 0))
    lathe([(0.52, 0.42), (0.2, 0.78), (0.2, 0.9), (0.28, 0.9), (0.1, 1.04), (0.001, 1.06)], m, sharp=25, xf=T(0.05, 0, 0))
    # bull's-eye
    xf = T(-0.13, -0.42, -0.14) @ R(-22, 'Z') @ R(90, 'X')
    ring(0.31, 0.06, brass(), xf=xf)
    ball(0.29, pane_mat('eye', (1.0, 0.45, 0.12), 5.0, -0.15, -0.14, 0.34, clear=0.0, streak=0.15), xf=xf, sz=0.45)
    # shutter, half across it
    v = []
    for i in range(2):
        for j in range(20):
            a = math.radians(10 + 62 * j / 19)
            v.append((0.05 + 0.5 * math.sin(a), -0.5 * math.cos(a) - 0.05, -0.56 + 0.86 * i))
    mesh(v, grid_faces(2, 20, False), m, smooth=180, solid=0.05)
    ball(0.055, brass(), xf=T(0.47, -0.4, -0.1), seg=16)
    # two initials that are not his, on a plate
    px = T(0.05, -0.52, -0.74) @ R(4)
    box(0.5, 0.05, 0.24, brass(), xf=px, bevel=0.02)
    ik = ink()
    tube([(-0.05, -0.03, 0.05), (-0.13, -0.03, 0.08), (-0.18, -0.03, 0), (-0.12, -0.03, -0.075), (-0.05, -0.03, -0.05), (-0.05, -0.03, 0.0), (-0.1, -0.03, 0.0)], 0.02, ik, xf=px, n=30, seg=6)
    tube([(0.06, -0.03, -0.075), (0.06, -0.03, 0.075)], 0.02, ik, xf=px, n=6, seg=6)
    tube([(0.17, -0.03, 0.075), (0.07, -0.03, 0.0), (0.18, -0.03, -0.075)], 0.02, ik, xf=px, n=16, seg=6, smooth=False)
    tube([(0.52, 0, 0.3), (0.86, 0, 0.26), (0.9, 0, -0.2), (0.78, 0, -0.55), (0.5, 0, -0.56)], 0.045, m, n=40)
    # a feather nobody can explain
    fe = mat('pheasant', (0.42, 0.22, 0.1), 0.6, vary=0.6, scale=9)
    plate([(0, 0), (0.07, 0.2), (0.075, 0.6), (0.0, 1.0), (-0.075, 0.6), (-0.07, 0.2)], 0.025, fe, xf=T(-0.3, -0.12, 0.42) @ R(-34), bevel=0.008, smooth_n=40)
    tube([(0, -0.03, -0.08), (0, -0.03, 0.9)], [0.016, 0.006], bone(), xf=T(-0.3, -0.12, 0.42) @ R(-34), n=8, seg=6)
    return dict(rim=1.2)


@keepsake
def horse_lantern():  # A child punched the holes. One is meant to be a horse.
    t = mat('tin', (0.3, 0.29, 0.28), 0.4, 0.9, vary=0.35, bump=0.35, bump_scale=8, edge=0.8)
    lathe([(0.001, -1.0), (0.62, -1.0), (0.62, -0.93), (0.57, -0.92), (0.57, 0.36), (0.63, 0.37), (0.63, 0.43)], t, sharp=30)
    lathe([(0.64, 0.41), (0.12, 0.92), (0.001, 0.95)], t, sharp=25)
    ring(0.12, 0.03, t, xf=T(0, 0, 1.04) @ R(90, 'X'), n=40)
    e = ember(7, 'hole', (1.0, 0.36, 0.06))
    R0 = 0.575
    g = rng(6)

    def hole(a, z, r):
        ball(r, e, xf=T(R0 * math.sin(a), -R0 * math.cos(a), z) @ R(math.degrees(a), 'Z'), sy=0.35, seg=12)
    pts = [(-0.62, -0.02), (-0.46, 0.0), (-0.3, 0.02), (-0.14, 0.02), (0.02, 0.02), (0.17, 0.05), (0.27, 0.15), (0.36, 0.25), (0.4, 0.37), (0.5, 0.24), (0.62, 0.15), (0.73, 0.06), (0.56, 0.1), (0.4, 0.08),  # back, neck, head
           (-0.74, -0.12), (-0.78, -0.26),  # tail
           (-0.58, -0.2), (-0.62, -0.36), (-0.6, -0.52), (-0.38, -0.23), (-0.36, -0.4), (-0.42, -0.56),
           (-0.18, -0.21), (0.0, -0.21), (0.14, -0.22), (0.12, -0.4), (0.16, -0.56), (0.29, -0.1), (0.33, -0.3), (0.42, -0.46)]
    for a, z in pts:
        hole(a + g.uniform(-0.015, 0.015), z + 0.02 + g.uniform(-0.012, 0.012), 0.047)
    for i in range(13):  # a border that gives up halfway
        a = -1.35 + i * 0.22
        hole(a, -0.76 + (0.03 * math.sin(i * 2)), 0.036)
    for i in range(9):
        a = -1.2 + i * 0.3
        rr = 0.42
        ball(0.035, e, xf=T(rr * math.sin(a), -rr * math.cos(a), 0.64), seg=10)
    return dict(pitch=8)


@keepsake
def ninepenny_lamp():  # He got it for fourpence, and told you so by its light.
    t = mat('tin2', (0.4, 0.34, 0.27), 0.36, 0.95, vary=0.35, bump=0.35, bump_scale=8, edge=0.8)
    lathe(curve_prof([(0.001, -0.62), (0.5, -0.62), (0.72, -0.56), (0.86, -0.4), (0.9, -0.38)], 40), t, solid=0.04, sharp=60)
    ring(0.89, 0.035, t, xf=T(0, 0, -0.385))
    lathe([(0.2, -0.62), (0.2, -0.26), (0.25, -0.24), (0.25, -0.2), (0.17, -0.2)], t, sharp=30)
    ring(0.19, 0.055, t, xf=T(1.04, -0.12, -0.3) @ R(90, 'X') @ R(10), wide=1.5, n=50)
    candle(0.56, 0.16, xf=T(0, 0, -0.32), seed=8, drips=6)
    flame(0.62, xf=T(0, 0, 0.32), light=40)
    # fourpence, in the saucer
    c = mat('copper', (0.5, 0.27, 0.13), 0.38, 1.0, vary=0.4, bump=0.3, edge=1.0)
    coin = [(0.001, -0.04), (0.2, -0.04), (0.21, 0), (0.2, 0.04), (0.155, 0.04), (0.145, 0.025), (0.001, 0.025)]
    for x, y, z, tx in ((-0.5, -0.36, -0.42, 6), (-0.44, -0.33, -0.33, -4), (0.02, -0.6, -0.42, 0)):
        lathe(coin, c, xf=T(x, y, z) @ R(tx) @ R(24, 'X'), sharp=30)
    lathe(coin, c, xf=T(0.42, -0.4, -0.36) @ R(52, 'X') @ R(16), sharp=30)
    return dict(pitch=30)


@keepsake
def oake_lamp():  # Two wicks. Whoever was up last put out the second.
    b = brass()
    lathe(curve_prof([(0.001, -1.0), (0.44, -1.0), (0.44, -0.93), (0.16, -0.84), (0.09, -0.66), (0.14, -0.5), (0.1, -0.36)], 40), b, sharp=30)
    tube([(-0.62, 0, 0.0), (-0.56, 0, -0.22), (0, 0, -0.38), (0.56, 0, -0.22), (0.62, 0, 0.0)], [0.05, 0.055, 0.08, 0.055, 0.05], b, n=50)
    tube([(0, 0, -0.4), (0, 0, 0.3)], [0.06, 0.04], b, n=10)
    ring(0.13, 0.035, b, xf=T(0, 0, 0.44) @ R(90, 'X'), n=40)
    for s in (-1, 1):
        lathe([(0.001, 0), (0.12, 0.0), (0.27, 0.07), (0.28, 0.1), (0.14, 0.08), (0.14, 0.18), (0.001, 0.18)], b, xf=T(0.62 * s, 0, -0.02), sharp=30)
    candle(0.4, 0.13, xf=T(-0.62, 0, 0.1), seed=3)
    candle(0.28, 0.13, xf=T(0.62, 0, 0.1), seed=4)
    flame(0.5, xf=T(-0.62, 0, 0.55), light=34)
    # the one put out: a red wick and its smoke
    ball(0.035, ember(6), xf=T(0.63, 0, 0.47), seg=10)
    sm = mat('smoke', (0.45, 0.5, 0.58), 1.0, vary=0, bump=0, ao=0, emit=(0.4, 0.5, 0.7), emit_k=0.22)
    tube([(0.63, 0, 0.5), (0.7, 0, 0.66), (0.56, 0, 0.82), (0.7, 0, 1.0), (0.6, 0, 1.16)], [0.014, 0.034, 0.045, 0.036, 0.008], sm, n=60)


@keepsake
def quince_censer():  # Smelled of oranges. The back row moved up.
    b = brass()
    lathe(curve_prof([(0.001, -0.86), (0.3, -0.86), (0.28, -0.78), (0.12, -0.7), (0.14, -0.6), (0.46, -0.4), (0.58, -0.12), (0.56, -0.02)], 40), b, sharp=60)
    ring(0.57, 0.04, b, xf=T(0, 0, -0.02))
    lathe(curve_prof([(0.55, 0.02), (0.48, 0.2), (0.3, 0.38), (0.12, 0.46), (0.1, 0.56), (0.001, 0.6)], 30), b, sharp=60)
    e = ember(6)
    for i in range(-3, 4):  # pierced lid
        a = i * 0.42
        for z, r, k in ((0.13, 0.53, 0.05), (0.27, 0.42, 0.036)):
            ball(k, e, xf=T(r * math.sin(a + (0.21 if z > .2 else 0)), -r * math.cos(a + (0.21 if z > .2 else 0)), z), sx=0.75, sz=1.5, seg=12)
    for x, y in ((-0.56, 0.1), (0.56, 0.1), (0.0, -0.57)):
        chain((x, y, 0.0), (x * 0.1, 0, 1.22), b, links=8 if y > 0 else 8, r=0.05, t=0.018)
    ring(0.1, 0.03, b, xf=T(0, 0, 1.28) @ R(90, 'X'), n=36)
    # half an orange and a curl of peel
    pe = mat('peel', (0.85, 0.27, 0.025), 0.45, vary=0.12, bump=0.7, bump_scale=40, emit=(1, 0.25, 0.01), emit_k=0.15)
    fl = mat('pulp', (0.95, 0.4, 0.06), 0.3, vary=0.15, bump=0.3, emit=(1, 0.3, 0.02), emit_k=0.5)
    pith = mat('pith', (0.85, 0.7, 0.5), 0.7, bump=0)
    xf = T(0.56, -0.5, -0.74) @ R(-20, 'Z')
    ball(0.3, pe, xf=xf @ T(0, 0.06, 0), sy=0.7)
    ball(0.275, pith, xf=xf @ T(0, -0.13, 0), sy=0.14)
    for i in range(8):
        lathe([(0.001, 0), (0.05, 0.06), (0.075, 0.16), (0.04, 0.22), (0.001, 0.23)], fl, xf=xf @ T(0, -0.165, 0) @ R(i * 45 + 10), seg=14, squash=0.4)
    return dict(pitch=14)


@keepsake
def marsh_lamp():  # You sat down for a minute, and it was dark out.
    b = iron()
    lathe(curve_prof([(0.001, -0.84), (0.4, -0.84), (0.38, -0.74), (0.3, -0.7), (0.38, -0.56), (0.4, -0.38), (0.26, -0.24), (0.22, -0.18)], 40), b, xf=T(-0.2, 0.1, 0))
    lathe(curve_prof([(0.24, -0.2), (0.36, 0.02), (0.32, 0.28), (0.17, 0.52), (0.16, 0.92)], 40), pane_mat('kit', (1, 0.42, 0.1), 1.5, -0.2, 0.08, 0.55, clear=0.35), xf=T(-0.2, 0.1, 0))
    ring(0.165, 0.02, brass(), xf=T(-0.2, 0.1, 0.92))
    ring(0.25, 0.035, brass(), xf=T(-0.2, 0.1, -0.2))
    flame(0.56, xf=T(-0.2, 0.1, -0.16), light=30, k=10)
    # the loaf, and one slice cut thick
    cr = mat('loaf', (0.36, 0.15, 0.05), 0.65, vary=0.4, bump=0.5, bump_scale=12)
    cm = mat('crumb', (0.8, 0.6, 0.36), 0.9, vary=0.15, bump=0.8, bump_scale=34)
    sl = [(-0.3, -0.24), (0.3, -0.24), (0.31, 0.03), (0.36, 0.13), (0.24, 0.27), (0, 0.32), (-0.24, 0.27), (-0.36, 0.13), (-0.31, 0.03)]
    lf = T(0.62, -0.1, -0.6) @ R(-52, 'Z')
    plate(sl, 0.66, cr, xf=lf @ T(0, 0.2, 0), bevel=0.06, smooth_n=60)
    plate([(x * .87, z * .87) for x, z in sl], 0.03, cm, xf=lf @ T(0, -0.14, 0), bevel=0.01, smooth_n=60)
    s2 = T(0.24, -0.72, -0.66) @ R(-30, 'Z') @ R(-24, 'X')
    plate(sl, 0.2, cr, xf=s2, bevel=0.03, smooth_n=60)
    plate([(x * .87, z * .87) for x, z in sl], 0.22, cm, xf=s2, bevel=0.01, smooth_n=60)
    return dict(pitch=18)


# ------------------------------------------------------------------ rings

RX = T(0, 0, 0) @ R(62, 'X')       # a ring standing up and leaning back, seen through


def band(m, R0=0.72, r=0.13, wide=1.9, xf=None, **k):
    return ring(R0, r, m, xf=xf if xf is not None else RX, wide=wide, n=140, **k)


@keepsake
def curtain_ring():  # He said he would get her a real one. She said, what for.
    band(brass(), 0.68, 0.12, 1.0, xf=T(0, 0, -0.18) @ R(74, 'X'))
    # the eye it hung by, and a scrap of the curtain
    b = brass()
    lathe([(0.09, 0), (0.1, 0.05), (0.06, 0.08), (0.05, 0.16), (0.001, 0.16)], b, xf=T(0, -0.03, 0.62), sharp=30)
    ring(0.13, 0.04, b, xf=T(0, -0.03, 0.9) @ R(90, 'X'), n=40)
    c = cloth('curtain', (0.3, 0.07, 0.05), bump=0.3)
    v, nv, nu = [], 30, 50
    for i in range(nv):
        q = i / (nv - 1)
        for j in range(nu):
            u = j / (nu - 1) - 0.5
            w = 0.1 + 0.62 * q ** 0.7
            v.append((0.02 + u * w + 0.25 * q * q, -0.12 - 0.07 * math.sin(u * 22) * (0.3 + q), 0.94 - 0.62 * q + 0.05 * math.sin(u * 13) * q + 0.35 * u * q))
    mesh(v, grid_faces(nv, nu, False), c, smooth=180, solid=0.025, xf=T(0.02, 0.0, 0.02))


@keepsake
def thimble_ring():  # Made on the last day of her eyesight, and quite straight.
    s = mat('silver', (0.62, 0.6, 0.57), 0.28, 1.0, vary=0.2, bump=0.05, edge=0.5)
    xf = T(-0.05, 0, -0.1) @ R(28) @ R(16, 'X')
    lathe([(0.66, -0.36), (0.68, -0.3), (0.6, -0.24), (0.52, 0.34), (0.5, 0.36)], s, xf=xf, solid=0.05, sharp=40, seg=96)
    ring(0.67, 0.05, s, xf=xf @ T(0, 0, -0.33))
    pit = mat('pit', (0.03, 0.028, 0.028), 0.6, 0.5, bump=0)
    for k in range(4):
        z = -0.13 + k * 0.125
        r = 0.6 - 0.08 * (z + 0.24) / 0.58 + 0.018
        for i in range(24):
            a = 2 * PI * (i + 0.5 * (k % 2)) / 24
            ball(0.035, pit, xf=xf @ T(r * math.cos(a), r * math.sin(a), z), seg=10)
    # her needle, threaded
    st = steel()
    tube([(-1.0, -0.72, -0.62), (0.85, -0.72, 0.5)], [0.012, 0.035, 0.035], st, n=20)
    ring(0.055, 0.02, st, xf=T(0.9, -0.72, 0.53) @ R(-31) @ S(1.8, 1, 1) @ R(90, 'X'), n=30)
    tube([(0.9, -0.74, 0.53), (1.08, -0.74, 0.2), (0.7, -0.75, -0.3), (0.95, -0.75, -0.66), (0.5, -0.75, -0.86), (0.1, -0.75, -0.72)], 0.026, mat('thr', (0.8, 0.3, 0.06), 0.8, bump=0.3, emit=(1, 0.3, 0.03), emit_k=0.35), n=90)


@keepsake
def soap_ring():  # It took soap to get off. Then she wanted it back on.
    band(gold(), 0.52, 0.09, 2.0, xf=T(-0.05, 0, 0.32) @ R(-14) @ R(70, 'X'))
    sp = mat('soap', (0.72, 0.62, 0.44), 0.28, vary=0.08, bump=0.08, sss=0.5, coat=0.4)
    plate([(-0.85, -0.2), (0.85, -0.2), (0.9, 0.0), (0.85, 0.2), (-0.85, 0.2), (-0.9, 0.0)], 0.95, sp, xf=T(0, 0, -0.58) @ R(4), bevel=0.1)
    bb = mat('bubble', (0.55, 0.62, 0.7), 0.08, vary=0, bump=0, coat=1.0, sss=0.4, ao=0.2)
    g = rng(12)
    for x, y, z, r in ((-0.62, -0.42, -0.26, 0.17), (-0.36, -0.5, -0.3, 0.12), (-0.82, -0.4, -0.42, 0.11), (0.66, -0.4, -0.27, 0.14), (0.45, -0.5, -0.32, 0.09), (0.84, -0.4, -0.4, 0.09), (0.7, -0.1, 0.42, 0.13), (0.88, -0.1, 0.72, 0.08), (0.62, -0.1, 0.98, 0.055)):
        ball(r, bb, xf=T(x, y, z), seg=24)
    return dict(pitch=18)


@keepsake
def cards_ring():  # Two brothers won it from each other every winter.
    p = mat('card', (0.74, 0.65, 0.5), 0.6, vary=0.08, bump=0.05)
    rd = mat('red', (0.4, 0.05, 0.03), 0.7, bump=0)
    bk = ink()
    heart = lambda k: [(0, -0.2 * k), (0.2 * k, 0.03 * k), (0.17 * k, 0.17 * k), (0.07 * k, 0.17 * k), (0, 0.08 * k), (-0.07 * k, 0.17 * k), (-0.17 * k, 0.17 * k), (-0.2 * k, 0.03 * k)]
    sq = [(-0.42, -0.62), (0.42, -0.62), (0.42, 0.62), (-0.42, 0.62)]
    for x, a, y, m in ((-0.34, -17, 0.55, rd), (0.36, 15, 0.45, bk)):
        xf = T(x, y, 0.42) @ R(a)
        plate(sq, 0.03, p, xf=xf, bevel=0.012)
        plate(heart(1.25) if m is rd else [(a_, -b) for a_, b in heart(1.25)], 0.02, m, xf=xf @ T(0, -0.025, 0.17), bevel=0.004, smooth_n=60)
        if m is bk:
            plate([(-0.03, 0), (0.03, 0), (0.08, -0.17), (-0.08, -0.17)], 0.02, m, xf=xf @ T(0, -0.032, 0.1), bevel=0.004)
    xf = T(0, -0.1, -0.42) @ R(70, 'X')
    band(gold(), 0.5, 0.085, 1.9, xf=xf)
    # signet: one half red, one half black
    top = T(0, -0.24, 0.12) @ R(-28, 'X')
    lathe([(0.001, -0.1), (0.24, -0.1), (0.34, 0.02), (0.34, 0.08), (0.28, 0.09), (0.28, 0.07), (0.001, 0.07)], gold(), xf=top @ R(90, 'X'), sharp=30)
    for s, m in ((-1, rd), (1, bk)):
        plate([(0.02 * s, -0.25)] + [(0.25 * s * math.sin(t), -0.25 * math.cos(t)) for t in np.linspace(0.1, PI - 0.1, 14)] + [(0.02 * s, 0.25)], 0.03, m, xf=top @ T(0, -0.09, 0), bevel=0.006)


@keepsake
def bell_ring():  # Hold it in your teeth and it still hums.
    b = mat('bellmetal', (0.62, 0.33, 0.12), 0.34, 1.0, vary=0.45, bump=0.3, edge=1.2)
    xf = T(0, 0, -0.05) @ R(-14) @ R(40, 'X')
    # the band is a slice off a bell: thick sounding lip, thin waist
    prof = [(0.6, 0.3), (0.62, 0.32), (0.66, 0.28), (0.66, 0.05), (0.7, -0.12), (0.86, -0.3), (0.86, -0.36), (0.78, -0.38), (0.6, -0.22), (0.58, 0.0), (0.6, 0.3)]
    lathe(prof, b, xf=xf, seg=140, sharp=40)
    for z, r in ((0.16, 0.665), (0.02, 0.675)):
        ring(r, 0.022, b, xf=xf @ T(0, 0, z), n=120, seg=10)
    # the hum
    e = ember(3.0)
    for s in (-1, 1):
        for i, k in enumerate((1.02, 1.2)):
            pts = [(s * k * math.cos(t), 0.0, k * math.sin(t) * 0.9 + 0.05) for t in np.linspace(-0.42 + i * .06, 0.42 - i * .06, 24)]
            tube(pts, [0.006, 0.03 - i * 0.008, 0.006], e, n=24, seg=8, smooth=False)


@keepsake
def string_ring():  # Tied on to remember something. It is a very good knot.
    s = mat('string', (0.66, 0.52, 0.33), 0.9, vary=0.2, bump=1.0, bump_scale=26)
    # two strands, twisted
    for ph in (0, PI):
        pts = []
        for i in range(260):
            t = 2 * PI * i / 260
            q = 15 * t + ph
            rr = 0.62 + 0.045 * math.cos(q)
            pts.append((rr * math.cos(t), rr * math.sin(t), 0.045 * math.sin(q)))
        tube(pts, 0.05, s, closed=True, seg=10, xf=T(0, 0, -0.32) @ R(64, 'X'))
    # the knot and its bow
    k = T(0, -0.3, 0.26) @ S(1.15)
    for a in (0, 60, 120):
        ring(0.1, 0.05, s, xf=k @ R(a) @ R(90, 'X') @ R(25, 'X'), n=36)
    for q in (-1, 1):
        tube([(0, 0, 0), (0.32 * q, -0.04, 0.32), (0.66 * q, 0, 0.34), (0.6 * q, 0.04, 0.06), (0.26 * q, 0, -0.02), (0, 0, 0)], 0.044, s, xf=k, n=70)
        tube([(0, -0.03, 0), (0.16 * q, -0.1, -0.24), (0.42 * q, -0.08, -0.36), (0.5 * q, -0.06, -0.58)], [0.044, 0.044, 0.04, 0.058], s, xf=k, n=40)


@keepsake
def thread_ring():  # Wound with wool on the inside. He had got thin by then.
    xf = T(0, 0, 0) @ R(8) @ R(56, 'X')
    band(gold(), 0.74, 0.1, 2.2, xf=xf)
    w = cloth('wool', (0.24, 0.27, 0.36), bump=0.9, bump_scale=40, vary=0.2)
    for i in range(27):  # wool over the lower half, thick on the inside
        t = math.radians(-168 + 156 * i / 26)
        c = (0.68 * math.cos(t), 0.68 * math.sin(t), 0)
        xx = xf @ T(*c) @ R(math.degrees(t), 'Z') @ R(6, 'X')
        ring(0.17, 0.052, w, xf=xx @ S(1.05, 1, 1.75) @ R(90, 'X'), n=36, seg=10)
    p = xf @ Vector((0.68, -0.2, 0.1))
    tube([p, (0.95, -0.5, -0.3), (0.8, -0.6, -0.62), (1.0, -0.6, -0.9)], 0.045, w, n=40)


@keepsake
def orr_ring():  # Milicent Orr's sea ring. She went once. You heard about it twice.
    s = mat('silver', (0.62, 0.6, 0.57), 0.28, 1.0, vary=0.2, bump=0.05, edge=0.5)
    band(s, 0.58, 0.085, 1.7, xf=T(0, 0.1, -0.4) @ R(66, 'X'))
    # a cockle shell, set like a jewel, with the fire of one sunset behind it
    v, nv, nu = [], 30, 90
    for i in range(nv):
        q = i / (nv - 1)
        for j in range(nu):
            a = math.radians(-100 + 200 * j / (nu - 1))
            rib = 1 + 0.05 * abs(math.cos(a * 6.3)) * q
            r = 0.72 * q * rib * (0.86 + 0.14 * math.cos(a))
            dome = 0.3 * math.sin(PI * min(q * 0.8 + 0.08, 1)) + 0.05 * abs(math.cos(a * 6.3)) * q
            v.append((r * math.sin(a), -dome, r * math.cos(a)))
    sh = mat('cockle', (0.66, 0.5, 0.42), 0.35, vary=0.22, scale=4, bump=0.2, sss=0.3, coat=0.3)
    mesh(v, grid_faces(nv, nu, False), sh, smooth=180, solid=0.03, xf=T(0, -0.22, 0.12) @ R(-10, 'X'))
    ball(0.11, s, xf=T(0, -0.3, 0.1))
    for k, w in ((0.98, 0.04), (1.18, 0.028)):   # twice
        pts = [(k * math.sin(a), 0.05, 0.12 + k * math.cos(a)) for a in np.linspace(-1.15, 1.15, 40)]
        tube(pts, [0.006, w, w, w, 0.006], ember(4.5), n=40, seg=8, smooth=False)
    return dict(pitch=8)


@keepsake
def osric_ring():  # He said the burn kept his mind on the work.
    m = iron()
    xf = T(0, 0, 0) @ R(12) @ R(52, 'X')
    lathe([(0.6, 0.38), (0.72, 0.38), (0.76, 0.33), (0.76, -0.33), (0.72, -0.38), (0.6, -0.38), (0.57, -0.33), (0.57, 0.33), (0.6, 0.38)], m, xf=xf, seg=140, sharp=30)
    for z in (0.3, -0.3):
        ring(0.765, 0.035, m, xf=xf @ T(0, 0, z), n=120, seg=10)
    # the burn: cracks of ember across the front, one flame standing in them
    g = rng(17)
    e = ember(7)
    for k in range(7):
        a = math.radians(-128 + k * 13)
        z0, z1 = g.uniform(-0.24, -0.08), g.uniform(0.08, 0.24)
        pts = [(0.772 * math.cos(a + d), 0.772 * math.sin(a + d), z) for d, z in ((0, z0), (g.uniform(-.09, .09), z0 / 2), (g.uniform(-.09, .09), z1 / 2), (g.uniform(-.05, .05), z1))]
        tube(pts, [0.01, 0.032, 0.036, 0.01], e, n=20, seg=8, xf=xf)
    pts = [(0.775 * math.cos(math.radians(d)), 0.775 * math.sin(math.radians(d)), 0.05 * math.sin(d * 0.35)) for d in np.linspace(-138, -42, 24)]
    tube(pts, [0.008, 0.035, 0.045, 0.035, 0.008], e, n=60, seg=8, xf=xf)
    w = wax()  # wax that ran down his thumb
    tube([(0.68 * math.cos(math.radians(d)), 0.68 * math.sin(math.radians(d)), 0.4) for d in np.linspace(-128, -34, 30)], [0.02, 0.09, 0.1, 0.12, 0.13, 0.1, 0.03], w, n=30, seg=16, xf=xf, smooth=False)
    for d, ln in ((-68, 0.46), (-52, 0.28), (-108, 0.26)):
        a = math.radians(d)
        p = xf @ Vector((0.74 * math.cos(a), 0.74 * math.sin(a), 0.4))
        tube([p, p + Vector((0, -0.05, -0.1)), p + Vector((0, -0.08, -ln))], [0.07, 0.055, 0.075], w, n=16)
        ball(0.075, w, xf=T(*(p + Vector((0, -0.08, -ln)))), seg=16)


@keepsake
def berrit_ring():  # In a minute, she said. She was finishing a row.
    band(gold(), 0.46, 0.085, 1.9, xf=T(-0.42, -0.5, 0.42) @ R(-20) @ R(72, 'X'))
    n = ash()
    # the knitting, still on its needle
    k = cloth('knit', (0.42, 0.3, 0.2), bump=0.5, bump_scale=40)
    k2 = cloth('knit2', (0.62, 0.52, 0.38), bump=0.5, bump_scale=40)
    rot = R(-18)
    tube([(-1.15, -0.3, 0.42), (1.05, -0.3, 0.42)], [0.012, 0.045, 0.045, 0.045, 0.045], n, xf=rot, n=30)
    ball(0.1, n, xf=rot @ T(1.08, -0.3, 0.42))
    for row in range(8):
        z = 0.36 - row * 0.155
        for c in range(8):
            x = -0.1 + c * 0.14 + 0.02 * math.sin(row)
            m = k2 if row in (2, 3) else k
            for s in (-1, 1):   # one knit stitch: two slanted strands
                tube([(x + 0.07 + s * 0.07, -0.3, z + 0.09), (x + 0.07 + s * 0.042, -0.37, z), (x + 0.07, -0.33, z - 0.11)], [0.04, 0.05, 0.035], m, xf=rot, n=10, seg=10)
    for c in range(8):
        ring(0.075, 0.034, k, xf=rot @ T(-0.03 + c * 0.14, -0.3, 0.42) @ R(90, 'Z') @ R(90, 'X'), n=24, seg=8)
    # last breath: one stitch still warm
    ball(0.075, ember(6), xf=rot @ T(1.02 - 0.0, -0.36, -0.78), seg=14)
    tube([(0.98, -0.33, -0.66), (1.12, -0.36, -0.9), (0.86, -0.38, -1.04), (0.5, -0.38, -1.0)], 0.036, k, xf=rot, n=30)
    return dict(pitch=8)
