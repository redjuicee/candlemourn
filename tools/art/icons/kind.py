"""The kindnesses: 36 for everybody, six for each class. Homely things that somebody left on a dish by a lamp.
The ids are those of src/game/data/nights.ts; the comment beside each is what it does or who it is from."""
from lib import *
import bidder
from bidder import hat
from eater import bowl as maple_bowl, bread as loaf, burnt, crumb, crust, motes, soots, sour, stick, tweed, white
from keepsakes import bell, coat, hanger_peg
from ringer import bell_metal, big_bell, hoop, patina, sound
from sexton import clods, earth, heap, moss_, pit, rock, spade, turf
from skills import SPAN, X, Z, fire, noise, over, picture, step
from teller import bee, black, honey, skep
from wearables import boot, bow, coin, glove, laces

KIND = {}


def kind(name):
    def keep(f):
        KIND[name] = f
        return f
    return keep


# ------------------------------------------------------------------ what homely things are made of

crust = lambda: mat('crust', (0.44, 0.2, 0.065), 0.6, vary=0.45, bump=0.6, bump_scale=9)
crumb = lambda: cloth('crumb', (0.86, 0.68, 0.42), bump=0.7)
linen = lambda: cloth('linen', (0.7, 0.62, 0.48), bump=0.5)
red = lambda: cloth('redwool', (0.5, 0.075, 0.04), bump=0.7)
blue = lambda: cloth('bluewool', (0.09, 0.15, 0.27), bump=0.7)
string = lambda: cloth('string', (0.62, 0.48, 0.28), bump=1.0, bump_scale=40)
clay = lambda: mat('clay', (0.5, 0.2, 0.09), 0.75, vary=0.25, bump=0.3, bump_scale=20)
glaze = lambda: mat('glaze', (0.62, 0.52, 0.36), 0.22, vary=0.15, bump=0.06, coat=0.7)
skin = lambda: mat('skin', (0.55, 0.3, 0.19), 0.55, vary=0.12, bump=0.15, sss=0.25)
soup_ = lambda: mat('soup', (0.62, 0.24, 0.04), 0.2, vary=0.4, scale=9, bump=0.3, coat=0.8, emit=(1, 0.4, 0.06), emit_k=0.25)


def steam(x, z, h=0.9, w=0.2, k=0.55, seed=1):
    """A thread of warmth going up, painted."""
    q = np.clip((Z - z) / h, 0, 1)
    mid = x + 0.12 * np.sin(q * 7 + seed) * (0.3 + q)
    d = np.exp(-((X - mid) / (w * (0.25 + 0.75 * q))) ** 2) * step(0, 0.12, q) * step(1, 0.45, q) * (0.35 + 0.9 * noise(X * 5 + seed, Z * 3, seed)) * k * (Z > z)
    a = 1 - np.exp(-1.7 * d)
    return np.concatenate([np.stack([0.62 * a, 0.5 * a, 0.38 * a], -1), a[..., None]], -1)


def steaming(vapours, **k):
    out = picture(**k)
    for v in vapours:
        out = over(steam(*v), out)
    return out


def mug(xf, m, r=0.34, h=0.62, full=None, side=1):
    lathe(curve_prof([(0.001, 0), (r * 0.86, 0), (r * 0.94, h * 0.12), (r, h * 0.6), (r * 1.02, h)], 24), m, xf=xf, solid=0.05, sharp=60)
    tube([(side * r * 0.95, 0, h * 0.82), (side * r * 1.6, 0, h * 0.8), (side * r * 1.62, 0, h * 0.3), (side * r * 0.95, 0, h * 0.2)], 0.055, m, xf=xf, n=30, seg=12)
    if full:
        lathe([(0.001, 0), (r * 0.97, 0)], full, xf=xf @ T(0, 0, h * 0.86))


def doll(x, z, cl, k=1.0, y=0.0, bonnet=None, tall=1.0):
    """Somebody, as a clothes peg would have them."""
    w = mat('peg', (0.66, 0.44, 0.24), 0.5, vary=0.15, bump=0.12)
    xf = T(x, y, z) @ S(k)
    lathe(curve_prof([(0.001, 0), (0.27, 0), (0.28, 0.06), (0.22, 0.4 * tall), (0.15, 0.62 * tall), (0.09, 0.7 * tall)], 26), cl, xf=xf, sharp=60)
    top = 0.7 * tall
    ball(0.17, w, xf=xf @ T(0, 0, top + 0.13), seg=24)
    for s in (-1, 1):
        ball(0.02, ink(), xf=xf @ T(s * 0.06, -0.158, top + 0.15), seg=10)
    if bonnet:
        ball(0.19, bonnet, xf=xf @ T(0, 0.045, top + 0.17), seg=24)


def flower(xf, k=1.0, pet=None, n=6):
    pet = pet or mat('petalw', (0.9, 0.86, 0.78), 0.6, vary=0.05, bump=0, sss=0.3)
    eye = mat('eyey', (0.95, 0.5, 0.05), 0.7, emit=(1, 0.45, 0.05), emit_k=0.6)
    for i in range(n):
        ball(0.1 * k, pet, xf=xf @ R(i * 360 / n) @ T(0, 0, 0.14 * k), sx=0.72, sy=0.35, seg=14)
    ball(0.07 * k, eye, xf=xf @ T(0, -0.05 * k, 0), sy=0.6, seg=12)


def cloth_square(m, w=1.0, z=-0.62, sag=0.16, seed=1, y=0.0, up=0.0):
    """A cloth laid down, its corners towards the viewer and to the sides."""
    n = 60
    g = rng(seed)
    ph = g.uniform(0, 6.3, 4)
    v = []
    for i in range(n):
        for j in range(n):
            a, b = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1
            x, q = (a - b) * 0.5 * 1.414 * w, (a + b) * 0.5 * 1.414 * w
            r = math.hypot(x, q)
            v.append((x, q * 0.8 + y, z + 0.035 * math.sin(4 * a + ph[0]) * math.sin(5 * b + ph[1]) * r - sag * max(0, r - 0.7) + up * max(0, r - 0.5) ** 1.4 + 0.03 * math.sin(9 * a * b + ph[2]) * r))
    mesh(v, grid_faces(n, n, False), m, smooth=180, solid=0.03)


# ------------------------------------------------------------------ for everybody

@kind('bread')
def _():  # Still warm. No note.
    ball(0.72, crust(), xf=T(0, 0, -0.12) @ R(-6), sx=1.2, sy=0.8, sz=0.74, bumps=0.03, seed=5)
    for x in (-0.44, -0.08, 0.28):
        tube([(x - 0.14, -0.46, 0.2), (x, -0.32, 0.36), (x + 0.14, 0.0, 0.42)], [0.02, 0.07, 0.03], crumb(), n=18, seg=10, flat=0.7)
    c = linen()
    robe([(0.0, 0.95, 0.66, 0), (-0.2, 1.04, 0.74, 0), (-0.42, 0.98, 0.7, 0), (-0.66, 0.78, 0.56, 0)], c, pleats=9, amp=0.07, seed=3, amp_pow=0.6)
    for s in (-1, 1):  # two corners of it, folded back
        plate([(0, 0.32), (0.52 * s, 0.1), (0.42 * s, -0.4), (0.04 * s, -0.24)], 0.05, c, xf=T(s * 0.5, -0.56, -0.02) @ R(s * 16), bevel=0.02)
    for z, r in ((-0.27, 0.0), (-0.36, 0.0)):
        ring(1.0, 0.014, red(), xf=T(0, 0, z) @ S(1.055, 0.76, 1), n=90, seg=8)
    return steaming(((-0.2, 0.36, 0.9, 0.16, 0.5, 2), (0.3, 0.32, 0.8, 0.14, 0.42, 5)), pitch=18)


@kind('coat')
def _():  # He said it never suited him.
    coat(cloth('goodcoat', (0.2, 0.12, 0.06), bump=0.8, bump_scale=26), cloth('goodlining', (0.55, 0.16, 0.05)), w=0.52, waist=0.45, hemw=0.6, hem=-0.98, gap=9, lower=28, seed=5)
    for x, z in ((0.1, 0.32), (0.1, 0.1), (0.1, -0.12)):
        ball(0.055, brass(), xf=T(x, -0.32, z), sy=0.5, seg=18)
    tube([(-0.3, -0.24, 0.78), (0, -0.33, 0.62), (0.3, -0.24, 0.78)], 0.085, red(), n=30, flat=0.8)
    tube([(0.12, -0.34, 0.62), (0.2, -0.4, 0.3), (0.18, -0.41, 0.0)], [0.07, 0.085, 0.1], red(), n=20, flat=0.4)
    return dict(rim=1.2)


@kind('socks')
def _():  # Knitted by someone who could not sleep.
    a, b = cloth('sockg', (0.5, 0.44, 0.34), bump=1.0, bump_scale=22), red()
    tube([(-1.1, 0.06, 1.02), (0, 0.04, 0.92), (1.1, 0.06, 1.06)], 0.022, string(), n=24, seg=8)
    for x, tl, y in ((-0.52, 4, 0), (0.46, -5, -0.1)):
        xf = T(x, y, 0) @ R(tl)
        tube([(0, 0, 0.8), (0, 0, 0.3), (0, 0, -0.2), (-0.03, 0, -0.52), (-0.26, 0, -0.74), (-0.56, 0, -0.8)], [0.24, 0.225, 0.21, 0.24, 0.23, 0.17], a, n=60, seg=24, xf=xf, flat=0.55)
        ball(0.17, b, xf=xf @ T(-0.58, 0, -0.8), sy=0.56, seg=20)
        ball(0.2, b, xf=xf @ T(0.05, -0.02, -0.6), sy=0.6, seg=20)
        for z in (0.42, 0.24, 0.06):
            ring(0.226, 0.03, b, xf=xf @ T(0, 0, z) @ S(1, 0.56, 1), n=40, seg=8, wide=1.3)
        for j in range(18):
            t = 2 * PI * j / 18
            tube([(0.235 * math.cos(t), 0.13 * math.sin(t), 0.86), (0.23 * math.cos(t), 0.127 * math.sin(t), 0.58)], 0.036, a, xf=xf, n=4, seg=8)
        box(0.07, 0.12, 0.3, ash(), xf=T(x + 0.02, y - 0.02, 0.95) @ R(tl), bevel=0.02)
    return dict(pitch=6)


@kind('oil')
def _():  # Left on the step, eleven years of steps.
    m = mat('tin', (0.42, 0.24, 0.1), 0.34, 0.9, vary=0.5, bump=0.25, edge=1.3)
    lathe(curve_prof([(0.001, -0.9), (0.6, -0.9), (0.62, -0.84), (0.6, -0.2), (0.44, 0.12), (0.17, 0.42), (0.13, 0.62)], 44), m, xf=T(0.16, 0, 0), sharp=40)
    for z in (-0.78, -0.26):
        ring(0.61, 0.032, m, xf=T(0.16, 0, z))
    tube([(-0.2, 0, 0.02), (-0.5, 0, 0.42), (-0.82, 0, 0.72), (-1.05, 0, 0.74)], [0.1, 0.07, 0.045, 0.035], m, n=36)
    tube([(0.3, 0, 0.5), (0.72, 0, 0.62), (0.98, 0, 0.24), (0.76, 0, -0.32)], 0.05, m, n=40)
    ball(0.1, brass(), xf=T(0.16, 0, 0.7), seg=18)
    o = mat('oildrop', (0.95, 0.5, 0.1), 0.06, vary=0, bump=0, coat=1, emit=(1, 0.46, 0.07), emit_k=2.4)
    lathe(curve_prof([(0.001, 0.2), (0.03, 0.12), (0.1, -0.02), (0.075, -0.12), (0.001, -0.15)], 20), o, xf=T(-1.06, 0, 0.42))
    lathe([(0.001, 0), (0.26, 0), (0.28, -0.03)], o, xf=T(-0.9, -0.1, -0.9) @ S(1, 0.7, 1))
    plate([(-0.16, 0.14), (0, -0.2), (0.16, 0.14), (0, 0.32)], 0.02, o, xf=T(0.16, -0.6, -0.54), bevel=0.006, smooth_n=30)
    return dict(pitch=14)


@kind('wick')
def _():  # Plaited, waxed and wound round a finger.
    m = cloth('plait', (0.74, 0.62, 0.42), bump=0.9, bump_scale=30)
    n = 190
    for ph in (0, 2.09, 4.19):
        pts = []
        for i in range(n):
            q = i / (n - 1)
            a = q * 2 * PI * 2.6 - 1.2
            r = 0.92 - 0.26 * q * 2.4 * 0.9
            t = i * 0.34 + ph
            up = max(0, q - 0.9) * 10
            pts.append((r * math.cos(a) * (1 - 0.25 * up) + 0.05 * math.cos(t), r * math.sin(a) * 0.66 - 0.05 + 0.02 * up, -0.55 + 0.1 * q * 2.6 + up * 0.95 + 0.05 * math.sin(t)))
        tube(pts, 0.062, m, n=n * 2, seg=9)
    x, y, z = pts[-1]
    ball(0.07, ember(5), xf=T(x, y, z + 0.02), seg=14)
    flame(0.62, xf=T(x, y, z), light=46)
    return dict(pitch=28)


@kind('whetstone')
def _():  # It had done all the scythes in the lane.
    s = mat('whet', (0.3, 0.32, 0.35), 0.75, vary=0.3, scale=4, bump=0.3, bump_scale=30, edge=0.8)
    ball(0.9, s, xf=T(-0.06, 0.05, -0.5) @ R(-10), sx=1.1, sy=0.36, sz=0.24, seg=48)
    out, inn = [], []
    for i in range(34):
        t = i / 33
        a = math.radians(196 - 150 * t)
        w = 0.24 * (1 - t ** 3) + 0.004
        out.append((0.3 + 1.2 * math.cos(a), -0.62 + 1.28 * math.sin(a)))
        inn.append((0.3 + (1.2 - w) * math.cos(a), -0.62 + (1.28 - w) * math.sin(a)))
    plate(out + inn[::-1], 0.05, steel(), bevel=0.02, xf=T(0, -0.36, 0.1))
    obj = picture(pitch=12, rim=1.3)
    g, d = rng(4), np.zeros_like(X)
    for _ in range(34):
        a, r = g.uniform(-0.5, 2.5), abs(g.normal(0, 0.44)) + 0.06
        x, z = -0.78 + r * math.cos(a), -0.42 + r * math.sin(a)
        u, v = (X - x) * math.cos(a) + (Z - z) * math.sin(a), -(X - x) * math.sin(a) + (Z - z) * math.cos(a)
        d = np.maximum(d, np.exp(-((u / 0.06) ** 2 + (v / 0.013) ** 2)) * (1.3 - r))
    return over(fire(np.maximum(d, 1.1 * np.exp(-(np.hypot(X + 0.78, Z + 0.42) / 0.1) ** 2))), obj)


@kind('second')
def _():  # On the back of an envelope.
    p = paper()
    xf = T(-0.06, 0, -0.06) @ R(-9)
    plate([(-1.0, -0.62), (1.0, -0.62), (1.0, 0.62), (-1.0, 0.62)], 0.05, p, xf=xf, bevel=0.012)
    plate([(-1.0, 0.62), (1.0, 0.62), (0.0, -0.06)], 0.03, mat('flap', (0.62, 0.5, 0.32), 0.8, vary=0.15, bump=0.15), xf=xf @ T(0, -0.045, 0), bevel=0.008)
    i = ink()
    for z, x0, x1 in ((-0.24, -0.8, -0.1), (-0.42, -0.8, 0.3)):
        tube([(x0 + (x1 - x0) * k / 14, -0.05, z + 0.035 * math.sin(k * 2.4)) for k in range(15)], 0.02, i, xf=xf, n=60, seg=6)
    tube([(-0.86, -0.06, -0.26), (-0.02, -0.06, -0.21)], 0.024, mat('redink', (0.5, 0.03, 0.02), 0.6, bump=0), xf=xf, n=6, seg=6)
    q = T(0.6, -0.24, 0.1) @ R(28)
    tube([(0, 0, -0.72), (0, 0, 0.72)], 0.075, mat('pencil', (0.55, 0.12, 0.05), 0.4, vary=0.15, bump=0.05), xf=q, n=6, seg=6)
    lathe([(0.001, -0.98), (0.016, -0.94), (0.075, -0.72)], ash(), xf=q, seg=20)
    ball(0.02, i, xf=q @ T(0, 0, -0.96), seg=10)
    ring(0.075, 0.02, brass(), xf=q @ T(0, 0, 0.74), wide=2.4, n=24)
    lathe([(0.07, 0.78), (0.07, 0.92), (0.001, 0.95)], mat('rubber', (0.6, 0.25, 0.2), 0.8), xf=q, seg=20)
    return dict(pitch=8)


@kind('steady')
def _():  # She held them until they stopped shaking.
    a, b = skin(), mat('skin2', (0.42, 0.21, 0.12), 0.6, vary=0.15, bump=0.25, sss=0.2)
    glove(b, T(-0.36, 0.1, -0.14) @ R(48) @ S(1.35), right=True, cuff=cloth('sleeve', (0.13, 0.2, 0.2), bump=0.8), cuff_h=0.5, cuff_w=0.3, spread=0.5)
    glove(a, T(0.3, -0.24, 0.02) @ R(-58) @ S(1.3), right=False, cuff=cloth('sleeve2', (0.42, 0.13, 0.07), bump=0.8), cuff_h=0.5, cuff_w=0.31, spread=0.45)
    ring(0.105, 0.022, gold(), xf=T(0.3, -0.24, 0.02) @ R(-58) @ S(1.3) @ S(-1, 1, 1) @ T(0.075, -0.0, 0.42), n=30, seg=10)
    return dict(pitch=10)


@kind('evening')
def _():  # Nobody wanted to be the first to go home.
    w = oak()
    plate([(-0.95, -0.9), (0.95, -0.9), (0.82, -0.62), (0.7, -0.2), (0.62, 0.42), (0.4, 0.76), (0, 0.9), (-0.4, 0.76), (-0.62, 0.42), (-0.7, -0.2), (-0.82, -0.62)], 0.5, w, bevel=0.06, smooth_n=90)
    box(2.0, 0.66, 0.16, w, xf=T(0, 0, -0.94), bevel=0.03)
    ring(0.48, 0.06, brass(), xf=T(0, -0.27, 0.24) @ R(90, 'X'))
    lathe([(0.001, 0), (0.47, 0)], mat('dial', (0.86, 0.72, 0.46), 0.5, vary=0.12, bump=0.05, emit=(1, 0.55, 0.16), emit_k=0.5), xf=T(0, -0.27, 0.24) @ R(90, 'X'))
    i = ink()
    for k in range(12):
        a = 2 * PI * k / 12
        tube([(0.35 * math.sin(a), -0.29, 0.24 + 0.35 * math.cos(a)), (0.42 * math.sin(a), -0.29, 0.24 + 0.42 * math.cos(a))], 0.018, i, n=3, seg=6)
    tube([(0, -0.31, 0.24), (-0.19, -0.31, 0.4)], [0.03, 0.02], i, n=4, seg=8)
    tube([(0, -0.31, 0.24), (0.02, -0.31, 0.6)], [0.025, 0.014], i, n=4, seg=8)
    ball(0.04, brass(), xf=T(0, -0.32, 0.24), seg=14)
    ball(0.1, brass(), xf=T(0, 0, 0.98), seg=20)
    candle(0.26, 0.1, xf=T(0.78, -0.42, -0.9), drips=3)
    flame(0.32, xf=T(0.78, -0.42, -0.6), light=20)
    return dict(pitch=8)


@kind('headstart')
def _():  # He always counted to twenty very slowly.
    m = mat('runboot', (0.3, 0.15, 0.065), 0.5, vary=0.4, bump=0.4, bump_scale=12)
    xf = T(0.1, 0, 0.12) @ R(-24) @ S(0.92)
    boot(m, xf, top=0.36, r=0.3, foot=0.96, wide=0.29, sole=oak(), heel=0.14, lining=red())
    laces(cloth('lace', (0.72, 0.6, 0.38)), xf, r=0.3, z0=-0.3, z1=0.3, n=4)
    obj = picture(pitch=10)
    d = np.zeros_like(X)
    for z, x0, x1, w in ((0.42, 0.62, 1.32, 0.03), (0.08, 0.7, 1.4, 0.04), (-0.26, 0.6, 1.25, 0.03), (-0.62, 0.5, 1.34, 0.035)):
        q = np.clip((X - x0) / (x1 - x0), 0, 1)
        d = np.maximum(d, np.exp(-((Z - z) / (w * (1 - q) + 0.004)) ** 2) * (X > x0) * (1 - q) * 1.1)
    puff = sum(np.exp(-(((X - x) / r) ** 2 + ((Z + 0.94) / (r * 0.8)) ** 2)) for x, r in ((0.45, 0.2), (0.78, 0.26), (1.12, 0.17))) * (0.4 + noise(X * 5, Z * 5, 3)) * 0.8
    a = 1 - np.exp(-1.5 * puff)
    dust = np.concatenate([np.stack([0.42 * a, 0.32 * a, 0.22 * a], -1), a[..., None]], -1)
    return over(over(dust, fire(d * 0.9)), obj)


@kind('flask')
def _():  # It says For Medicinal Purposes. It was not.
    m = pewter()
    xf = T(0, 0, -0.1) @ R(6)
    plate([(-0.6, -0.9), (0.6, -0.9), (0.72, -0.5), (0.72, 0.3), (0.5, 0.62), (0.18, 0.7), (-0.18, 0.7), (-0.5, 0.62), (-0.72, 0.3), (-0.72, -0.5)], 0.46, m, xf=xf, bevel=0.14, smooth_n=80)
    lathe([(0.14, 0.66), (0.14, 0.86)], m, xf=xf, seg=30)
    lathe([(0.001, 1.08), (0.18, 1.06), (0.2, 0.98), (0.19, 0.86), (0.13, 0.84)], brass(), xf=xf, seg=30)
    chain_ = xf @ Vector((0.18, -0.02, 0.92))
    tube([tuple(chain_), (0.42, -0.1, 0.94), (0.52, -0.12, 0.62)], 0.02, brass(), n=20, seg=8)
    lt = leather()
    robe([(0.0, 0.76, 0.28, 0), (-0.4, 0.77, 0.29, 0), (-0.8, 0.7, 0.28, 0)], lt, xf=xf @ T(0, 0, -0.06), pleats=3, amp=0.0)
    stitch([(-0.7, -0.24, -0.12), (0, -0.31, -0.14), (0.7, -0.24, -0.12)], bone(), n=12, xf=xf)
    leaf = [(0.0, -0.34), (0.13, -0.3), (0.21, -0.17), (0.2, -0.02), (0.11, 0.14), (0.02, 0.38), (-0.05, 0.18), (-0.16, 0.05), (-0.21, -0.12), (-0.15, -0.28)]
    plate(leaf, 0.04, ember(1.3, 'mark', (1, 0.42, 0.1)), xf=xf @ T(0, -0.31, -0.48), bevel=0.01)
    return dict(pitch=8)


@kind('eye')
def _():  # She could thread a needle by one candle.
    st = steel()
    xf = T(-0.1, -0.1, 0.0) @ R(38)
    tube([(0, 0, -1.2), (0, 0, 0.6)], [0.012, 0.07, 0.085], st, xf=xf, n=20, seg=16)
    ring(0.17, 0.055, st, xf=xf @ T(0, 0, 0.8) @ S(0.62, 1, 1.35) @ R(90, 'X'), n=50)
    e = xf @ Vector((0, 0, 0.8))
    tube([(-1.0, 0.1, 0.62), (-0.6, 0.0, 0.9), (-0.1, 0.0, 0.62), tuple(e + Vector((-0.04, 0.1, 0))), tuple(e + Vector((0.05, -0.12, 0))), (0.95, -0.2, 0.2), (0.72, -0.25, -0.3), (0.2, -0.2, -0.42), (0.36, -0.2, -0.86), (0.9, -0.2, -0.92)], 0.034, red(), n=120, seg=10)
    candle(0.5, 0.16, xf=T(-0.72, 0.4, -0.98), drips=4)
    flame(0.46, xf=T(-0.72, 0.4, -0.44), light=40)
    return dict(pitch=8)


@kind('chestnuts')
def _():  # You are meant to cut a cross in them first.
    m = mat('nut', (0.2, 0.065, 0.025), 0.25, vary=0.4, scale=3, bump=0.08, coat=0.5)
    e = ember(5)
    for x, z, y, k, a in ((-0.5, -0.36, 0, 1.0, -14), (0.52, -0.4, -0.05, 0.96, 16), (0.02, 0.36, 0.12, 1.02, 4)):
        xf = T(x, y, z) @ R(a) @ S(k)
        lathe(curve_prof([(0.001, -0.42), (0.36, -0.34), (0.52, -0.04), (0.4, 0.3), (0.12, 0.46), (0.001, 0.56)], 34), m, xf=xf, squash=0.8, sharp=80)
        ball(0.36, mat('nutfoot', (0.5, 0.34, 0.2), 0.8, vary=0.2, bump=0.3), xf=xf @ T(0, 0, -0.3), sy=0.8, sz=0.4, seg=24)
        for b in (45, -45):
            c, s = math.cos(math.radians(b)) * 0.2, math.sin(math.radians(b)) * 0.2
            tube([(-c, -0.36, 0.06 - s), (0, -0.425, 0.06), (c, -0.36, 0.06 + s)], [0.01, 0.045, 0.01], e, xf=xf, n=14, seg=8)
    point((0, -0.9, 0), 14)
    return steaming(((-0.2, 0.7, 0.7, 0.14, 0.5, 3),), pitch=12)


@kind('thread')
def _():  # A ball of string with no beginning.
    m = cloth('twine2', (0.62, 0.36, 0.13), bump=1.0, bump_scale=34)
    ball(0.7, m, xf=T(0, 0, 0.02))
    g = rng(6)
    for i in range(30):
        xf = T(0, 0, 0.02) @ R(g.uniform(0, 180), 'X') @ R(g.uniform(0, 180)) @ R(g.uniform(0, 180), 'Z')
        ring(0.72 + 0.01 * (i % 4), 0.034, m, xf=xf, n=70, seg=8)
    tube([(0.5, -0.4, -0.38), (0.3, -0.62, -0.72), (-0.3, -0.6, -0.86), (-0.92, -0.4, -0.78), (-1.12, -0.3, -0.5), (-0.86, -0.3, -0.36)], 0.036, m, n=70, seg=10)
    ball(0.05, ember(4), xf=T(-0.84, -0.3, -0.35), seg=12)
    return dict(pitch=12)


@kind('cobbles')
def _():  # They used to go barefoot on the bakery side.
    r = mat('cobble', (0.17, 0.165, 0.17), 0.7, vary=0.35, scale=3, bump=0.35, bump_scale=14, edge=0.9)
    box(2.0, 1.7, 0.2, ember(3.0, 'under', (1, 0.3, 0.04)), xf=T(0, 0.02, -0.34), bevel=0.05)
    g = rng(9)
    for j in range(4):
        for i in range(4):
            x, y = -0.78 + i * 0.52 + (0.18 if j % 2 else -0.06), -0.74 + j * 0.48
            ball(0.27, r, xf=T(x, y, -0.2) @ R(g.uniform(0, 90), 'Z'), sx=g.uniform(0.9, 1.06), sy=0.86, sz=0.72, seg=26, bumps=0.05, seed=i * 5 + j)
    obj = picture(pitch=42, key=0.9)
    d = np.clip(np.exp(-((Z - 0.2) / 0.5) ** 2) * np.exp(-(X / 0.95) ** 4) * (noise(X * 4, Z * 1.6, 12) * 1.8 - 0.75), 0, 1)
    return over(fire(d * 0.55), obj)


@kind('milk')
def _():  # From the bottom of the well, on a rope.
    e = mat('enamel', (0.44, 0.56, 0.66), 0.2, vary=0.12, bump=0.05, coat=0.9)
    mk = mat('milk', (0.82, 0.84, 0.86), 0.15, vary=0.03, bump=0, sss=0.4, coat=0.6, emit=(0.6, 0.75, 1), emit_k=0.12)
    lathe(curve_prof([(0.001, -0.9), (0.5, -0.9), (0.62, -0.7), (0.6, -0.2), (0.38, 0.2), (0.34, 0.5), (0.46, 0.72)], 50), e, solid=0.045, xf=T(-0.1, 0, 0))
    ring(0.465, 0.03, blue(), xf=T(-0.1, 0, 0.73))
    lathe([(0.001, 0), (0.37, 0)], mk, xf=T(-0.1, 0, 0.56))
    tube([(0.28, 0, 0.62), (0.78, 0, 0.56), (0.82, 0, -0.04), (0.48, 0, -0.34)], 0.06, e, n=40)
    tube([(-0.55, -0.02, 0.7), (-0.58, -0.02, 0.4), (-0.7, -0.03, -0.1), (-0.72, -0.05, -0.6)], [0.05, 0.05, 0.04, 0.07], mk, n=30)
    ball(0.075, mk, xf=T(-0.72, -0.05, -0.64), sz=1.3)
    for x, z, k in ((0.62, -0.78, 1), (0.96, -0.86, 0.7), (-0.98, -0.88, 0.8)):
        box(0.24 * k, 0.24 * k, 0.24 * k, mat('ice', (0.5, 0.68, 0.85), 0.1, vary=0.1, bump=0.1, coat=1, sss=0.4, emit=(0.4, 0.7, 1), emit_k=0.3), xf=T(x, -0.3, z) @ R(20, 'Z') @ R(10), bevel=0.03)
    return dict(pitch=18, rim=1.6)


@kind('elbows')
def _():  # He carried trays for thirty years.
    w, p = mat('tray', (0.24, 0.11, 0.045), 0.35, vary=0.4, bump=0.2, coat=0.4), pewter()
    xf = T(0, 0, -0.22) @ R(-9)
    lathe([(0.001, 0), (1.0, 0), (1.08, 0.1), (1.12, 0.1), (1.04, -0.05), (0.001, -0.05)], w, xf=xf, squash=0.8)
    beer = mat('beer', (0.86, 0.76, 0.56), 0.6, bump=0.6, bump_scale=20, sss=0.3)
    for x, y, h in ((-0.52, 0.1, 0.62), (0.1, 0.26, 0.7), (0.5, -0.14, 0.62), (-0.1, -0.34, 0.56)):
        mug(xf @ T(x, y, 0.02) @ S(0.82), p, r=0.27, h=h, side=1 if x > 0 else -1)
        ball(0.27, beer, xf=xf @ T(x, y, 0.02 + h * 0.8), sx=0.8, sy=0.8, sz=0.4, bumps=0.12, seed=int(x * 9 + 9))
    glove(skin(), T(0.1, 0.06, -0.72) @ R(8) @ S(1.0), right=True, cuff=linen(), cuff_h=0.34, cuff_w=0.24, spread=2.2)
    return dict(pitch=20)


@kind('saidTwice')
def _():  # She was a little deaf, and thought you were.
    m = brass()
    v = T(0.06, 0, 0.02) @ R(118)
    lathe(curve_prof([(0.62, 0.92), (0.5, 0.78), (0.3, 0.5), (0.16, 0.1), (0.09, -0.4)], 50), m, xf=v, solid=0.035, lining=mat('horn_in', (0.3, 0.13, 0.03), 0.4, 0.8, vary=0.2, bump=0.1))
    ring(0.63, 0.04, m, xf=v @ T(0, 0, 0.93))
    ring(0.17, 0.03, m, xf=v @ T(0, 0, 0.1))
    e = v @ Vector((0, 0, -0.4))
    tube([tuple(e), (-0.52, 0, 0.32), (-0.66, 0, 0.56), (-0.5, 0, 0.72)], [0.09, 0.08, 0.06, 0.055], m, n=30)
    ball(0.085, bone(), xf=T(-0.48, 0, 0.74), seg=18)
    obj = picture(pitch=6, rim=1.2)
    th = np.degrees(np.arctan2(Z + 0.42, X - 0.72))
    d = np.zeros_like(X)
    for r, k in ((0.42, 1.1), (0.64, 0.8)):
        d = np.maximum(d, np.exp(-((np.hypot(X - 0.72, Z + 0.42) - r) / 0.03) ** 2) * step(-95, -70, th) * step(35, 10, th) * k)
    return over(sound(d), obj)


@kind('chair')
def _():  # It fooled his mother for years.
    w = ash()
    xf = R(24, 'Z')
    for x, y, h in ((-0.4, -0.36, 0.0), (0.4, -0.36, 0.0), (-0.4, 0.36, 1.12), (0.4, 0.36, 1.12)):
        tube([(x, y, -1.1), (x, y * (1.0 if h < 0.1 else 1.12), h)], 0.06, w, xf=xf, n=8)
    box(0.98, 0.9, 0.1, w, xf=xf @ T(0, 0, -0.06), bevel=0.03)
    for y in (-0.36, 0.36):
        tube([(-0.4, y, -0.66), (0.4, y, -0.66)], 0.04, w, xf=xf, n=4)
    for x in (-0.4, 0.4):
        tube([(x, -0.36, -0.54), (x, 0.36, -0.54)], 0.04, w, xf=xf, n=4)
    c = cloth('chaircoat', (0.12, 0.15, 0.13), bump=0.8, bump_scale=26)
    robe([(1.12, 0.36, 0.1, 0), (1.02, 0.56, 0.16, 0), (0.5, 0.56, 0.17, 0), (0.0, 0.58, 0.2, 0), (-0.52, 0.62, 0.24, 0)], c, cloth('chairlining', (0.5, 0.14, 0.05)), xf=xf @ T(0, 0.36, 0.06), pleats=5, amp=0.05, open=lambda v: 16 + 20 * v)
    for s in (-1, 1):
        tube([(s * 0.52, 0.32, 1.02), (s * 0.66, 0.26, 0.6), (s * 0.66, 0.2, 0.12)], [0.13, 0.14, 0.12], c, xf=xf, n=24, seg=18)
    f = cloth('chairhat', (0.15, 0.1, 0.06), bump=0.4)
    lathe(curve_prof([(0.001, 0.36), (0.24, 0.34), (0.3, 0.1), (0.32, 0.03), (0.56, 0.0), (0.58, -0.02)], 30), f, xf=xf @ T(0.02, 0.36, 1.18) @ R(-8), solid=0.03)
    return dict(pitch=14)


@kind('smallLights')
def _():  # One for each window at the front.
    for x, y, h, s in ((-0.62, 0.1, 0.5, 1), (0.04, -0.3, 0.72, 2), (0.66, 0.14, 0.42, 3)):
        lathe(curve_prof([(0.001, 0), (0.24, 0), (0.32, 0.07), (0.34, 0.12)], 14), brass(), xf=T(x, y, -0.92), solid=0.03)
        candle(h, 0.15, xf=T(x, y, -0.88), drips=5, seed=s)
        flame(0.46, xf=T(x, y, -0.86 + h), light=26)
    obj = picture(pitch=16)
    q = np.hypot(X / 1.24, (Z + 0.06) / 0.62)
    th = np.arctan2((Z + 0.06) / 0.62, X / 1.24)
    d = np.exp(-((q - 1) / 0.035) ** 2) * (0.25 + 0.75 * np.clip(np.sin(th * 1.5 + 0.8), 0, 1) ** 2) * (Z > -0.3)
    return over(obj, fire(d * 0.9))


@kind('window')
def _():  # She is only looking to see if you are back.
    w = mat('frame', (0.3, 0.2, 0.12), 0.6, vary=0.35, bump=0.35, bump_scale=14)
    box(1.36, 0.04, 1.6, pane_mat('winpane', (1.0, 0.5, 0.14), 2.6, 0.1, 0.0, 1.3, clear=0, streak=0.15), xf=T(0, 0.2, 0.08))
    sh = mat('shadow', (0.012, 0.007, 0.005), 1, vary=0, bump=0, ao=0)
    ball(0.21, sh, xf=T(0.12, 0.12, 0.12), sy=0.2)
    ball(0.13, sh, xf=T(0.2, 0.12, 0.34), sy=0.2)
    plate([(-0.42, -0.72), (0.42, -0.72), (0.36, -0.3), (0.1, -0.08), (-0.1, -0.08), (-0.36, -0.3)], 0.05, sh, xf=T(0.12, 0.12, 0.02), bevel=0.01, smooth_n=40)
    for x in (-0.74, 0.74):
        box(0.16, 0.24, 1.9, w, xf=T(x, 0, 0.08), bevel=0.03)
    for z, h in ((0.98, 0.16), (-0.8, 0.16)):
        box(1.66, 0.24, h, w, xf=T(0, 0, z), bevel=0.03)
    box(0.07, 0.12, 1.6, w, xf=T(0, 0, 0.08), bevel=0.015)
    box(1.4, 0.12, 0.07, w, xf=T(0, 0, 0.3), bevel=0.015)
    box(1.96, 0.5, 0.1, w, xf=T(0, -0.1, -0.92), bevel=0.02)
    c = cloth('nets', (0.62, 0.3, 0.14), bump=0.5)
    for s in (-1, 1):
        robe([(0.9, 0.22, 0.05, 0), (0.2, 0.2, 0.06, 0), (0.0, 0.12, 0.05, 0), (-0.66, 0.2, 0.07, 0)], c, xf=T(s * 0.5, 0.02, 0.0), pleats=6, amp=0.14)
    lathe(curve_prof([(0.1, 0), (0.14, 0.2), (0.15, 0.22)], 8), clay(), xf=T(-0.6, -0.2, -0.86))
    flower(T(-0.62, -0.24, -0.46), 0.9, red())
    tube([(-0.6, -0.2, -0.66), (-0.62, -0.2, -0.46)], 0.02, turf(), n=6, seg=6)
    return dict(pitch=6)


@kind('dog')
def _():  # Nobody's. Then yours.
    f, d = cloth('fur', (0.42, 0.24, 0.1), bump=1.0, bump_scale=30), cloth('furdark', (0.1, 0.055, 0.03), bump=1.0, bump_scale=30)
    w = cloth('furw', (0.7, 0.58, 0.42), bump=1.0, bump_scale=30)
    ball(0.5, f, xf=T(0.36, 0.1, -0.52), sx=1.0, sy=0.8, sz=0.92, bumps=0.03)
    ball(0.42, f, xf=T(-0.02, 0, -0.16) @ R(-24), sx=0.84, sy=0.76, sz=1.3)
    ball(0.26, w, xf=T(-0.22, -0.14, -0.2), sx=0.8, sz=1.4)
    for y in (-0.2, 0.16):
        tube([(-0.2, y, -0.2), (-0.24, y, -0.66), (-0.26, y, -0.98)], [0.17, 0.12, 0.1], f, n=20)
        ball(0.13, w, xf=T(-0.33, y, -1.0), sx=1.3, sz=0.66)
    ball(0.17, w, xf=T(0.12, -0.36, -0.98), sx=1.6, sz=0.6)
    tube([(0.74, 0.1, -0.8), (1.02, 0.05, -0.72), (1.16, 0, -0.42), (1.08, 0, -0.2)], [0.13, 0.12, 0.1, 0.05], f, n=30)
    h = T(-0.22, -0.06, 0.52) @ R(6)
    ball(0.36, f, xf=h, sx=1.0, sy=0.92, sz=0.94)
    ball(0.2, w, xf=h @ T(-0.32, -0.08, -0.1), sx=1.3, sy=0.86, sz=0.78)
    ball(0.075, d, xf=h @ T(-0.55, -0.1, -0.03), seg=16)
    ball(0.045, ink(), xf=h @ T(-0.2, -0.29, 0.08), seg=14)
    ball(0.013, bone(), xf=h @ T(-0.215, -0.33, 0.1), seg=8)
    for y, x in ((-0.26, 0.16), (0.22, 0.1)):
        ball(0.17, d, xf=h @ T(x, y, 0.06) @ R(-16), sx=0.56, sy=0.42, sz=1.7)
    ring(0.3, 0.05, red(), xf=T(-0.13, -0.02, 0.2) @ R(-20), wide=1.5)
    ball(0.07, brass(), xf=T(-0.38, -0.12, 0.1), seg=16)
    return dict(pitch=8, yaw=0)


@kind('nettles')
def _():  # Planted all along the wall, for the boys.
    g_, st = mat('nettle', (0.13, 0.3, 0.075), 0.55, vary=0.4, scale=8, bump=0.6, bump_scale=18, edge=0.4), mat('nstem', (0.2, 0.26, 0.09), 0.6)

    def leaf(xf, k):
        n, a, b = 9, [], []
        for i in range(n):
            q = i / (n - 1)
            w = 0.2 * math.sin(PI * (q * 0.86 + 0.1)) ** 0.8
            a += [(w * 0.86, q * 0.8), (w * 1.16 + 0.02, q * 0.8 - 0.045)]
            b += [(-w * 0.86, q * 0.8), (-w * 1.16 - 0.02, q * 0.8 - 0.045)]
        plate([(0, -0.02)] + a[2:] + [(0, 0.92)] + b[2:][::-1], 0.035, g_, xf=xf @ S(k), bevel=0.008)
        tube([(0, -0.03, 0), (0, -0.04, 0.8)], [0.02, 0.006], st, xf=xf @ S(k), n=6, seg=6)

    for x, y, top, sd in ((-0.42, 0.14, 0.62, 0), (0.44, 0.1, 0.4, 1), (0.0, -0.12, 0.98, 2)):
        tube([(x * 0.5, y, -1.1), (x, y, 0), (x, y, top)], [0.05, 0.04, 0.025], st, n=24, seg=8)
        for i in range(4):
            z = -0.7 + i * (top + 0.66) / 3.6
            for s in (-1, 1):
                leaf(T(x * (0.5 + 0.5 * min(1, (z + 1.1))), y - 0.05, z) @ R(s * (74 - i * 9)) @ R(-24 * (1 if i % 2 else -0.4), 'X'), 0.86 - i * 0.1)
        leaf(T(x, y - 0.04, top - 0.04) @ R(-14 + 14 * sd), 0.4)
    return dict(pitch=10, rim=1.3)


@kind('firstFree')
def _():  # House rule.
    w = oak()
    xf = T(-0.1, 0, -0.1)
    for i in range(14):
        a = 2 * PI * i / 14
        box(0.27, 0.09, 1.4, w, xf=xf @ T(0.56 * math.cos(a), 0.56 * math.sin(a), -0.1) @ R(math.degrees(a) + 90, 'Z'), bevel=0.025)
    for z in (-0.66, 0.36):
        ring(0.62, 0.035, brass(), xf=xf @ T(0, 0, z), wide=2.4)
    f = mat('foam', (0.88, 0.76, 0.54), 0.7, vary=0.08, bump=0.6, bump_scale=16, sss=0.4)
    g = rng(3)
    for i in range(24):
        a, r = g.uniform(0, 6.3), 0.5 * math.sqrt(g.uniform(0, 1))
        ball(g.uniform(0.15, 0.26), f, xf=xf @ T(r * math.cos(a), r * math.sin(a), 0.64 + 0.16 * (1 - r)), seg=16)
    tube([(-0.46, -0.44, 0.6), (-0.52, -0.52, 0.2), (-0.5, -0.5, -0.08)], [0.12, 0.09, 0.1], f, n=20)
    tube([(0.5, 0, 0.42), (1.02, 0, 0.42), (1.06, 0, -0.44), (0.52, 0, -0.52)], 0.095, w, n=40, seg=16)
    return dict(pitch=16)


@kind('soup')
def _():  # There is always more in the pot than you think.
    m = mat('potiron', (0.1, 0.095, 0.095), 0.5, 0.7, vary=0.4, bump=0.5, bump_scale=10, edge=1.6)
    lathe(curve_prof([(0.001, -0.82), (0.44, -0.76), (0.78, -0.44), (0.82, -0.06), (0.7, 0.18), (0.76, 0.26)], 44), m, solid=0.06)
    ring(0.76, 0.045, m, xf=T(0, 0, 0.27))
    for a in (90, 218, 322):
        tube([(0.44 * math.cos(math.radians(a)), 0.44 * math.sin(math.radians(a)), -0.72), (0.56 * math.cos(math.radians(a)), 0.56 * math.sin(math.radians(a)), -1.02)], [0.09, 0.07], m, n=5)
    lathe([(0.001, 0), (0.72, 0)], soup_(), xf=T(0, 0, 0.16))
    g = rng(5)
    for i in range(12):
        a, r = g.uniform(0, 6.3), 0.55 * math.sqrt(g.uniform(0, 1))
        c = (mat('carrot', (0.8, 0.26, 0.03), 0.4, bump=0.1), mat('leek', (0.35, 0.46, 0.12), 0.4, bump=0.1), mat('bean', (0.76, 0.62, 0.4), 0.4, bump=0.1))[i % 3]
        ball(0.1, c, xf=T(r * math.cos(a), r * math.sin(a), 0.17), sz=0.5, seg=14)
    for s in (-1, 1):
        ring(0.13, 0.035, m, xf=T(s * 0.86, 0, 0.06) @ R(90, 'X'), n=30)
    tube([(0.18, 0, 0.18), (0.44, 0.05, 0.62), (0.76, 0.1, 1.08), (0.88, 0.08, 1.06)], [0.04, 0.045, 0.05, 0.035], ash(), n=30)
    point((0, -0.7, 0.9), 10)
    return steaming(((-0.3, 0.3, 1.0, 0.18, 0.6, 1), (0.16, 0.34, 0.9, 0.16, 0.45, 4)), pitch=26)


@kind('nothingToLose')
def _():  # He played his last penny like that.
    p = mat('card', (0.8, 0.72, 0.55), 0.55, vary=0.06, bump=0.08)
    r_, k_ = mat('pip', (0.55, 0.04, 0.02), 0.6, bump=0), ink()
    for i, a in enumerate((-30, -10, 10, 30)):
        xf = T(0, 0.05 - i * 0.05, -0.8) @ R(a) @ T(0, 0, 0.94)
        plate([(-0.36, -0.52), (0.36, -0.52), (0.36, 0.52), (-0.36, 0.52)], 0.03, p, xf=xf, bevel=0.012)
        m = r_ if i % 2 else k_
        q = xf @ T(-0.0, -0.03, 0.12)
        if i % 2:
            plate([(0, -0.22), (0.17, 0), (0, 0.22), (-0.17, 0)], 0.02, m, xf=q, bevel=0.004)
        else:
            for x, z in ((-0.085, -0.02), (0.085, -0.02), (0, 0.12)):
                ball(0.1, m, xf=q @ T(x, 0, z), sy=0.15, seg=18)
            plate([(-0.025, 0), (0.025, 0), (0.06, -0.24), (-0.06, -0.24)], 0.02, m, xf=q, bevel=0.004)
        plate([(0, -0.07), (0.05, 0), (0, 0.07), (-0.05, 0)], 0.02, m, xf=xf @ T(-0.27, -0.025, 0.42), bevel=0.003)
    coin(T(0.42, -0.62, -0.66) @ R(-10), 0.44, hot=3)
    return dict(pitch=10)


@kind('fullStomach')
def _():  # Eat first. She was very firm about it.
    lathe(curve_prof([(0.001, -0.5), (0.7, -0.5), (1.08, -0.36), (1.12, -0.34)], 20), glaze(), solid=0.05)
    ring(0.98, 0.018, blue(), xf=T(0, 0, -0.385))
    c = crust()
    lathe(curve_prof([(0.6, -0.46), (0.8, -0.1), (0.78, 0.0), (0.5, 0.18), (0.001, 0.26)], 30), c, sharp=70)
    for i in range(24):
        a = 2 * PI * i / 24
        ball(0.1, c, xf=T(0.8 * math.cos(a), 0.8 * math.sin(a), -0.04), sz=0.8, seg=14)
    for b in (0, 60, 120):
        a = math.radians(b + 12)
        tube([(0.24 * math.cos(a), 0.24 * math.sin(a), 0.25), (0.5 * math.cos(a), 0.5 * math.sin(a), 0.2)], [0.012, 0.03], ember(2.4), n=6, seg=8)
        tube([(-0.24 * math.cos(a), -0.24 * math.sin(a), 0.25), (-0.5 * math.cos(a), -0.5 * math.sin(a), 0.2)], [0.012, 0.03], ember(2.4), n=6, seg=8)
    ball(0.1, c, xf=T(0, 0, 0.28), sz=0.7)
    for s, a in ((-1, 58),):
        q = T(0.98, -0.6, -0.2) @ R(56) @ R(10, 'X')
        tube([(0, 0, -0.75), (0, 0, 0.1)], [0.045, 0.03], pewter(), xf=q, n=8)
        for x in (-0.09, 0, 0.09):
            tube([(0, 0, 0.08), (x, 0, 0.2), (x, 0, 0.5)], [0.03, 0.026, 0.012], pewter(), xf=q, n=12, seg=8)
    return steaming(((-0.14, 0.26, 0.95, 0.17, 0.55, 2), (0.24, 0.24, 0.8, 0.13, 0.4, 7)), pitch=26)


@kind('roomful')
def _():  # He was only shy with one or two.
    cs = (red(), blue(), cloth('gr', (0.16, 0.22, 0.09)), cloth('och', (0.6, 0.34, 0.08)), linen(), cloth('pl', (0.26, 0.1, 0.16)), cloth('br', (0.24, 0.13, 0.06)))
    for i, (x, y, k) in enumerate(((-0.66, 0.5, 0.92), (-0.2, 0.56, 1.02), (0.28, 0.54, 0.96), (0.72, 0.48, 0.9), (-0.46, 0.04, 0.96), (0.04, 0.02, 0.9), (0.52, 0.04, 1.0), (-0.22, -0.46, 0.78), (0.3, -0.44, 0.86))):
        doll(x * 1.12, -0.7 + y * 0.32, cs[(i * 3) % 7], k * 1.12, y=y, bonnet=(None, black(), cs[(i + 2) % 7])[i % 3])
    return dict(pitch=14)


@kind('twoOfYou')
def _():  # They sat on the wall and said nothing. Every day.
    r = rock()
    g = rng(8)
    for j in range(3):
        for i in range(4):
            w = 0.58
            box(w * 0.96, 0.5, 0.3, r, xf=T(-0.88 + i * w + (0.2 if j % 2 else 0), 0.1, -1.0 + j * 0.31) @ R(g.uniform(-2, 2)), bevel=0.05)
    for i in range(5):
        ball(0.12, moss_(), xf=T(-0.9 + i * 0.46 + g.uniform(-.1, .1), -0.12, -0.24), sz=0.4, sx=1.5, seg=16, bumps=0.1, seed=i)
    doll(-0.3, -0.24, blue(), 1.12, bonnet=black())
    doll(0.32, -0.24, red(), 1.02, bonnet=linen())
    tube([(-0.12, -0.18, 0.2), (0.02, -0.26, 0.08), (0.16, -0.18, 0.18)], 0.05, linen(), n=16)
    return dict(pitch=10)


@kind('armsLength')
def _():  # She waved from the other side of the road.
    xf = T(-0.12, 0, 0.36) @ R(-10) @ S(1.2)
    glove(skin(), xf, right=True, cuff=cloth('wave', (0.12, 0.2, 0.22), bump=0.8), cuff_h=0.22, cuff_w=0.27, spread=1.7)
    tube([tuple(xf @ Vector((0, 0, -0.4))), (-0.36, 0, -0.62), (-0.52, 0, -1.2)], [0.27, 0.28, 0.32], cloth('wave', (0.12, 0.2, 0.22)), n=30, seg=22)
    c = linen()
    v, n = [], 30
    for i in range(n):
        for j in range(n):
            a, b = i / (n - 1), j / (n - 1)
            v.append((0.24 + a * 0.92, -0.2 + 0.09 * math.sin(a * 9 + b * 2), 0.52 - b * 0.62 * (0.3 + a * 0.8) + 0.08 * math.sin(a * 7) - a * 0.12))
    mesh(v, grid_faces(n, n, False), c, smooth=180, solid=0.02)
    ball(0.09, c, xf=T(0.22, -0.2, 0.44), seg=14)
    return dict(pitch=6)


@kind('bigOnes')
def _():  # He held the ladder. He was the ladder.
    w = ash()
    xf = T(-0.1, 0.1, 0) @ R(16)
    for s in (-1, 1):
        tube([(s * 0.36, 0, -1.2), (s * 0.29, 0, 1.2)], 0.07, w, xf=xf, n=10)
    for i in range(7):
        z = -0.96 + i * 0.32
        tube([(-0.36 + 0.03 * i / 3, 0, z), (0.36 - 0.03 * i / 3, 0, z)], 0.045, oak(), xf=xf, n=5)
    b = mat('bigboot', (0.14, 0.075, 0.035), 0.55, vary=0.45, bump=0.5, bump_scale=10)
    boot(b, T(0.62, -0.42, -0.3) @ S(0.8), top=0.32, r=0.34, foot=0.98, wide=0.34, sole=oak(), heel=0.16, lining=void())
    return dict(pitch=10)


@kind('kindWord')
def _():  # It was all they had been waiting for.
    p = paper()
    xf = T(0, 0, -0.08) @ R(7)
    plate([(-0.95, -0.62), (0.95, -0.62), (0.95, 0.62), (-0.95, 0.62)], 0.08, p, xf=xf, bevel=0.015)
    d = mat('fold', (0.5, 0.39, 0.24), 0.9, vary=0.1, bump=0)
    for s in (-1, 1):
        tube([(s * 0.93, -0.05, -0.6), (0, -0.05, 0.02)], 0.014, d, xf=xf, n=4, seg=6)
    plate([(-0.95, 0.62), (0.95, 0.62), (0.06, -0.12), (-0.06, -0.12)], 0.035, mat('flap', (0.64, 0.52, 0.34), 0.8, vary=0.15, bump=0.15), xf=xf @ T(0, -0.055, 0), bevel=0.012)
    s = mat('seal', (0.6, 0.04, 0.02), 0.25, vary=0.15, bump=0.12, coat=0.7, sss=0.2, emit=(1, 0.12, 0.03), emit_k=0.22)
    ball(0.29, s, xf=xf @ T(0, -0.08, -0.06), sy=0.3, bumps=0.07, seed=3)
    heart = [(0.0, -0.2), (0.17, -0.02), (0.18, 0.1), (0.09, 0.16), (0.0, 0.08), (-0.09, 0.16), (-0.18, 0.1), (-0.17, -0.02)]
    plate(heart, 0.05, ember(1.6, 'heart', (1, 0.32, 0.12)), xf=xf @ T(0, -0.165, -0.05), bevel=0.018, smooth_n=50)
    for i, (x, a) in enumerate(((0.62, 24), (0.78, 44))):
        tube([(0.3, -0.12, -0.72), (x, -0.16, -0.5)], 0.016, turf(), n=6, seg=6)
        flower(T(x, -0.2, -0.46) @ R(a), 1.0)
    return dict(pitch=8)


@kind('change')
def _():  # Down the back of a settle, eleven years.
    g = rng(11)
    for i in range(20):
        a, r = g.uniform(0, 6.3), 0.62 * math.sqrt(g.uniform(0, 1))
        coin(T(r * math.cos(a) * 1.2, r * math.sin(a) * 0.7, -0.72 + 0.5 * (1 - r) * (i / 19)) @ R(-90 + g.uniform(-16, 16), 'X') @ R(g.uniform(-14, 14)), 0.27, face=False)
    coin(T(-0.36, -0.34, 0.06) @ R(-14), 0.46)
    coin(T(0.5, -0.4, -0.18) @ R(18) @ R(-14, 'X'), 0.42)
    return dict(pitch=18)


@kind('stairs')
def _():  # Everything goes there in the end.
    w, d = oak(), mat('steps', (0.42, 0.28, 0.15), 0.6, vary=0.35, bump=0.35, bump_scale=14)
    n = 6
    for i in range(n):
        x, z = -0.95 + i * 0.36, -0.86 + i * 0.32
        box(0.44, 1.0, 0.07, d, xf=T(x + 0.04, 0.1, z + 0.16), bevel=0.015)
        box(0.05, 0.96, 0.3, w, xf=T(x - 0.14, 0.1, z), bevel=0.01)
        if i:
            box(0.36, 0.06, 0.32 * i + 0.02, w, xf=T(x, -0.34, z - 0.16 * i - 0.02), bevel=0.01)
    lit = ember(4.2, 'cupb', (1, 0.42, 0.09))
    box(0.56, 0.06, 0.92, lit, xf=T(0.56, -0.37, -0.5), bevel=0.01)
    point((0.56, -0.8, -0.4), 26, r=0.2)
    box(0.5, 0.06, 0.92, d, xf=T(0.28, -0.4, -0.5) @ R(-62, 'Z') @ T(0.0, -0.22, 0) @ R(0, 'Z'), bevel=0.02)
    ball(0.05, brass(), xf=T(0.12, -0.72, -0.5), seg=14)
    ball(0.14, mat('sackb', (0.05, 0.03, 0.02), 1, bump=0), xf=T(0.5, -0.44, -0.86), seg=16)
    box(0.24, 0.05, 0.18, mat('sackb', (0.05, 0.03, 0.02), 1), xf=T(0.7, -0.44, -0.84), bevel=0.01)
    return dict(pitch=14, yaw=0)


@kind('twoCups')
def _():  # One has been standing there a while.
    tea = mat('tea', (0.3, 0.1, 0.02), 0.12, vary=0.1, bump=0, coat=1)
    lathe([(0.001, 0), (1.18, 0), (1.2, -0.06), (0.001, -0.06)], oak(), xf=T(0, 0, -0.66), squash=0.62)
    mug(T(-0.52, 0.06, -0.62) @ S(1.24), glaze(), r=0.36, h=0.62, full=tea, side=-1)
    mug(T(0.48, -0.16, -0.62) @ S(1.24), mat('glaze2', (0.12, 0.2, 0.28), 0.22, vary=0.2, bump=0.06, coat=0.7), r=0.36, h=0.62, full=tea)
    return steaming(((0.48, 0.12, 1.0, 0.18, 0.7, 2),), pitch=24)


@kind('oneMoreLog')
def _():  # You know who this is from. You don't.
    b, e = mat('bark', (0.14, 0.08, 0.045), 0.9, vary=0.5, scale=10, bump=1.0, bump_scale=16), mat('logend', (0.62, 0.4, 0.2), 0.7, vary=0.2, bump=0.3)

    def log(xf, r=0.24, L=1.7, hot=False):
        tube([(-L / 2, 0, 0), (0, 0, 0.01), (L / 2, 0, 0)], r, b, xf=xf, n=20, seg=26)
        for s in (-1, 1):
            lathe([(0.001, 0), (r * 0.94, 0)], e, xf=xf @ T(s * (L / 2 + 0.006), 0, 0) @ R(s * 90))
            for q in (0.35, 0.65):
                ring(r * q, 0.01, mat('ringd', (0.3, 0.16, 0.07), 0.8, bump=0), xf=xf @ T(s * (L / 2 + 0.012), 0, 0) @ R(90), n=30, seg=6)

    log(T(-0.1, 0.24, -0.72) @ R(20, 'Z'))
    log(T(0.12, -0.3, -0.74) @ R(-16, 'Z'), 0.22)
    log(T(0.02, 0.0, -0.36) @ R(-14) @ R(8, 'Z'), 0.25, 1.6)
    for x, y, h in ((-0.42, 0.1, 0.7), (0.02, 0.16, 1.16), (0.42, 0.08, 0.76), (-0.16, -0.2, 0.52), (0.26, -0.2, 0.46)):
        flame(h, xf=T(x, y, -0.32), light=26, w=0.24)
    for x, z in ((-0.3, -0.56), (0.1, -0.54), (0.5, -0.6), (-0.6, -0.7)):
        ball(0.08, ember(4), xf=T(x, -0.3, z), bumps=0.2, seg=14)
    return dict(pitch=14)


# ------------------------------------------------------------------ the Mourner's

@kind('bothSides')
def _():  # He mowed the verge going and coming.
    st = steel()
    for turn in (0, 180):
        out, inn = [], []
        for i in range(40):
            t = i / 39
            a = math.radians(150 - 140 * t)
            w = 0.3 * math.sin(PI * min(0.24 + 0.76 * t, 1)) ** 0.8
            out.append((1.1 * math.cos(a), 1.1 * math.sin(a)))
            inn.append(((1.1 - w) * math.cos(a), (1.1 - w) * math.sin(a)))
        plate(out + inn[::-1], 0.08, st, bevel=0.028, xf=R(turn))
    tube([(-0.66, 0.05, 0.5), (0.66, 0.05, -0.5)], 0.075, oak(), n=20)
    for s in (-1, 1):
        ring(0.09, 0.04, iron(), xf=T(s * 0.6, 0.05, -s * 0.455) @ R(-52.8), wide=2)
    obj = picture(rim=1.3)
    r, th = np.hypot(X, Z), np.arctan2(Z, X)
    d = np.exp(-((r - 1.17) / 0.045) ** 2) + np.clip(1 - np.abs(r - 1.0) / 0.3, 0, 1) ** 1.4 * noise(r * 9, th * 1.2, 5) * 0.8
    return over(obj, fire(np.clip(d * (0.55 + 0.45 * np.cos(th * 2 + 2.2)), 0, 1.2)))


@kind('boxOfThree')
def _():  # Sold in threes. Nobody knows why.
    c = mat('cardb', (0.5, 0.13, 0.06), 0.7, vary=0.2, bump=0.2)
    xf = T(0, 0, -0.5) @ R(20, 'Z')
    box(1.7, 0.86, 0.5, c, xf=xf @ T(0.1, 0, -0.1), bevel=0.02)
    box(1.7, 0.78, 0.42, paper(), xf=xf @ T(-0.3, 0, -0.09), bevel=0.02)
    plate([(-0.5, -0.17), (0.6, -0.17), (0.6, 0.17), (-0.5, 0.17)], 0.02, paper(), xf=xf @ T(0.2, -0.44, -0.1), bevel=0.004)
    plate([(0, -0.12), (0.08, 0.0), (0, 0.15), (-0.08, 0.0)], 0.02, ember(1.6), xf=xf @ T(0.24, -0.46, -0.1), bevel=0.004, smooth_n=20)
    for i, (x, tl) in enumerate(((-0.86, -22), (-0.54, 0), (-0.2, 20))):
        q = T(x * 0.8, -0.08, -0.36) @ R(tl)
        box(0.085, 0.085, 1.0, ash(), xf=q @ T(0, 0, 0.42), bevel=0.01)
        ball(0.09, mat('head', (0.35, 0.05, 0.03), 0.7, emit=(1, 0.3, 0.05), emit_k=1), xf=q @ T(0, 0, 0.94), sz=1.3, seg=16)
        flame(0.54, xf=T(*(q @ Vector((0, 0, 0.9)))), light=24)
    return dict(pitch=18)


@kind('longerChain')
def _():  # Mended with a bit of the dog's.
    m = steel()
    p = smooth_path([(-0.6, 0, 1.1), (-0.95, 0, 0.5), (-0.6, 0, -0.1), (0.1, 0, -0.06), (0.62, 0, 0.36), (0.94, 0, 0.0), (0.66, 0, -0.44)], 24)
    for i in range(23):
        a, b = p[i], p[i + 1]
        c, d = Vector((a + b) / 2), Vector(b - a)
        ring(0.075, 0.03, brass() if 9 <= i <= 12 else m, xf=Matrix.Translation(c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ R(90 * (i % 2), 'Z') @ S(1, 1, 1.32) @ R(90, 'X'), n=26, seg=10)
    lathe(curve_prof([(0.001, -0.52), (0.2, -0.5), (0.34, -0.3), (0.34, -0.1), (0.36, -0.08)], 20), brass(), xf=T(0.62, 0, -0.62), solid=0.04)
    for a in range(0, 360, 60):
        ball(0.055, ember(6), xf=T(0.62 + 0.33 * math.cos(math.radians(a)), 0.33 * math.sin(math.radians(a)), -0.9), seg=12)
    lathe(curve_prof([(0.36, -0.06), (0.26, 0.1), (0.07, 0.2)], 14), brass(), xf=T(0.62, 0, -0.62))
    flame(0.36, xf=T(0.62, -0.3, -0.7), light=30)
    return dict(pitch=8)


@kind('rowOfCandles')
def _():  # One each, so there would be no arguing.
    box(2.1, 0.56, 0.12, oak(), xf=T(0, 0, -0.98), bevel=0.03)
    for i, x in enumerate((-0.68, 0, 0.68)):
        candle(0.86, 0.19, xf=T(x, -0.02, -0.92), drips=6, seed=i + 1)
        flame(0.56, xf=T(x + 0.01, -0.02, 0.02), light=34)
    return dict(pitch=10)


@kind('gently')
def _():  # She did it for the whole street.
    candle(0.62, 0.24, xf=T(-0.1, 0, -1.0), drips=6, seed=4)
    lathe(curve_prof([(0.24, -0.98), (0.44, -1.0), (0.5, -1.03), (0.001, -1.04)], 10), wax(), xf=T(-0.1, 0, 0), wob=0.07)
    bell(-0.1, 0.52, 0.4, 0.62, m=brass())
    tube([(-0.1, 0, 0.5), (0.0, 0, 0.78), (0.4, 0, 0.86), (1.05, 0, 0.62)], [0.05, 0.05, 0.05, 0.045], brass(), n=36)
    glove(skin(), T(1.0, -0.04, 0.42) @ R(-64) @ S(0.0001), right=True)
    ring(0.12, 0.035, brass(), xf=T(1.14, 0, 0.56) @ R(90, 'X'), n=36)
    ball(0.16, ember(3.6), xf=T(-0.1, 0, -0.2), sz=0.8)
    point((-0.1, -0.2, -0.28), 10)
    return steaming(((-0.46, -0.1, 1.2, 0.12, 0.7, 2), (0.24, -0.1, 0.8, 0.1, 0.5, 6)), pitch=10)


@kind('morning')
def _():  # The baker, coming up the hill.
    heap(1.5, 0.7, 0.62, -0.92, 3, turf())
    heap(1.1, 0.5, 0.4, -0.96, 6, earth())
    doll(0.34, -0.42, linen(), 0.62, y=-0.3, bonnet=linen())
    box(0.42, 0.26, 0.14, oak(), xf=T(0.34, -0.42, 0.24), bevel=0.03)
    for x in (0.22, 0.36, 0.48):
        ball(0.09, crust(), xf=T(x, -0.42, 0.35), sx=1.3, seg=14)
    obj = picture(pitch=6, key=0.8, rim=1.6)
    r, th = np.hypot(X + 0.2, Z + 0.32), np.degrees(np.arctan2(Z + 0.32, X + 0.2))
    d = np.clip((0.62 - r) / 0.06, 0, 1) * 0.95
    for i in range(13):
        a = i * 15
        L = 1.36 if i % 2 == 0 else 1.05
        d = np.maximum(d, np.clip(1 - np.abs(th - a) / (4.4 * np.clip(1.1 - r / L, 0, 1) + 1e-3), 0, 1) ** 0.6 * (r > 0.7) * (r < L) * np.clip(1.25 - 0.7 * r / L, 0, 1))
    return over(obj, fire(d * (Z > -0.6)))


# ------------------------------------------------------------------ the Ringer's

def rope(pts, r=0.075, m=None, n=60):
    m = m or cloth('hemp', (0.5, 0.36, 0.19), bump=1.0, bump_scale=20)
    p = smooth_path(pts, n)
    for ph in (0, 2.09, 4.19):
        tube([(q[0] + r * 0.55 * math.cos(i * 0.6 + ph), q[1] + r * 0.55 * math.sin(i * 0.6 + ph), q[2] + r * 0.3 * math.sin(i * 0.6 + ph)) for i, q in enumerate(p)], r * 0.62, m, n=n * 2, seg=9)


def sally(xf, a=None, b=None, L=0.8, r=0.17):
    """The woolly part of a bell rope that one holds."""
    a, b = a or red(), b or linen()
    for i in range(12):
        q = i / 11
        ring(r * (0.55 + 0.45 * math.sin(PI * min(1, q * 1.1 + 0.05)) ** 0.5), 0.05, a if (i // 3) % 2 == 0 else b, xf=xf @ T(0, 0, (0.5 - q) * L), n=30, seg=10, wob=0.06)
        ball(r * 0.8, a, xf=xf @ T(0, 0, (0.5 - q) * L), sz=0.4, seg=12)


@kind('bothEnds')
def _():  # Two brothers. They never let go first.
    rope([(-0.62, 0, 1.0), (-0.62, 0, 0.0), (-0.55, 0, -0.8), (0.0, 0, -1.02), (0.55, 0, -0.8), (0.62, 0, 0.0), (0.62, 0, 1.0)], 0.085, n=90)
    sally(T(-0.62, 0, 0.42), L=1.0)
    sally(T(0.62, 0, 0.24), blue(), L=1.0)
    ball(0.16, cloth('hemp', (0.5, 0.36, 0.19)), xf=T(0.0, -0.04, -1.0), sx=1.4, seg=18, bumps=0.1)
    return dict(pitch=8)


@kind('fullCircles')
def _():  # You learn that one in your second winter.
    w = ash()
    ring(0.98, 0.07, w, xf=T(0, 0.12, 0) @ R(90, 'X'), wide=1.4)
    ring(0.9, 0.02, oak(), xf=T(0, 0.04, 0) @ R(90, 'X'))
    for a in range(0, 180, 45):
        q = R(a + 12)
        tube([tuple(q @ Vector((-0.96, 0.14, 0))), tuple(q @ Vector((0.96, 0.14, 0)))], 0.05, w, n=6)
    ball(0.13, iron(), xf=T(0, 0, 0), sy=0.8)
    big_bell(T(0, -0.3, -0.62) @ S(0.62), bell_metal(), bands=patina())
    rope([(0.7, -0.05, 0.72), (1.02, -0.06, 0.2), (1.06, -0.1, -0.5), (0.98, -0.1, -1.15)], 0.045, n=40)
    return dict(pitch=8)


@kind('heavierBell')
def _():  # It took eight of them to hang.
    big_bell(T(-0.12, 0, -0.86) @ S(1.42), bell_metal(), bands=patina())
    big_bell(T(0.92, -0.62, -1.0) @ R(4) @ S(0.44), bell_metal())
    return dict(pitch=8)


@kind('itCarries')
def _():  # You could hear her from the ferry.
    big_bell(T(-0.56, 0, -0.5) @ R(-16) @ S(0.72), bell_metal(), loops=False)
    lathe(curve_prof([(0.05, 0.7), (0.11, 0.82), (0.07, 1.0), (0.12, 1.16), (0.001, 1.24)], 24), oak(), xf=T(-0.56, 0, -0.5) @ R(-16))
    big_bell(T(0.92, 0.1, 0.2) @ R(14) @ S(0.34), patina(), loops=False)
    obj = picture(pitch=8)
    r, th = np.hypot(X + 0.3, Z + 0.3), np.degrees(np.arctan2(Z + 0.3, X + 0.3))
    d = np.zeros_like(X)
    for i, q in enumerate((0.62, 0.84, 1.06)):
        d = np.maximum(d, np.exp(-((r - q) / 0.03) ** 2) * step(-14, 4, th) * step(66, 46, th) * (1.15 - 0.2 * i))
    return over(sound(d), obj)


@kind('oneForLuck')
def _():  # He could never remember where he had got to.
    st = iron()
    out, inn = [], []
    for i in range(50):
        a = math.radians(-58 + 296 * i / 49)
        out.append((0.98 * math.cos(a), 0.98 * math.sin(a) * 1.08))
        inn.append((0.62 * math.cos(a) * 0.98, 0.66 * math.sin(a) * 1.08))
    plate(out + inn[::-1], 0.16, st, bevel=0.05, xf=R(180) @ T(0, 0, 0))
    for i in range(8):
        a = math.radians(-46 + 272 * i / 7)
        ball(0.055, void(), xf=R(180) @ T(0.8 * math.cos(a), -0.08 if True else 0, 0.86 * math.sin(a)), sy=0.4, seg=12)
    big_bell(T(0, -0.16, -0.36) @ S(0.62), bell_metal(), bands=gold())
    bow(red(), T(0, -0.26, 0.42), 1.1, tail=0.3)
    return dict(pitch=8)


@kind('throughTheWall')
def _():  # They heard him coming, and still.
    m = mat('brick', (0.34, 0.13, 0.07), 0.85, vary=0.4, scale=5, bump=0.5, bump_scale=16, edge=0.5)
    g = rng(5)
    box(1.7, 0.04, 1.9, ember(3.4, 'beyond', (1, 0.44, 0.1)), xf=T(0, 0.4, 0), bevel=0.01)
    for j in range(8):
        for i in range(6):
            x, z = -1.05 + i * 0.42 + (0.21 if j % 2 else 0), -0.96 + j * 0.275
            q = math.hypot(x / 0.56, (z + 0.06) / 0.76)
            if q < 1:
                continue
            box(0.39, 0.34, 0.24, m, xf=T(x, 0.1, z) @ R(g.uniform(-4, 4) * (1.8 if q < 1.4 else 0.4)), bevel=0.025)
    for x, y, z in ((-0.3, -0.5, -1.0), (0.1, -0.62, -1.04), (0.46, -0.45, -0.98), (0.24, -0.4, -0.84), (-0.05, -0.36, -0.86)):
        box(0.34, 0.24, 0.2, m, xf=T(x, y, z) @ R(g.uniform(-50, 50)) @ R(g.uniform(-40, 40), 'Z'), bevel=0.03)
    point((0, -0.3, 0), 20)
    return dict(pitch=8)


# ------------------------------------------------------------------ the Sexton's

@kind('widerSpade')
def _():  # For snow, really.
    spade(T(0, 0, 0.04) @ R(12) @ S(0.9), w=0.78, h=0.96, shaft_=1.02, point=0.12, dish=0.2)
    clods(12, lambda g, i: (g.uniform(-.7, .6), -0.24, -0.82 + g.uniform(-.1, .14)), 0.1, 4, (mat('snow', (0.72, 0.78, 0.86), 0.8, vary=0.05, bump=0.4, sss=0.4),))
    return dict(pitch=10, rim=1.4)


def stone(xf, w=0.4, h=1.0, m=None):
    plate([(-w, 0), (w, 0), (w, h * 0.7)] + [(w * math.cos(a), h * 0.7 + w * 0.8 * math.sin(a)) for a in np.linspace(0.2, PI - 0.2, 14)] + [(-w, h * 0.7)], 0.2, m or rock(), xf=xf, bevel=0.035)


@kind('roomForTwo')
def _():  # They had asked for that.
    pit(1.02, 0.56, -0.66, 4, 26, 0.15)
    stone(T(-0.36, 0.56, -0.5) @ R(-7), 0.33, 0.98)
    stone(T(0.38, 0.56, -0.5) @ R(8), 0.33, 0.9)
    for x in (-0.3, 0.34):
        ball(0.12, ember(1.8, 'gl', (0.6, 1.0, 0.4)), xf=T(x, 0.0, -0.66), sz=0.3, sx=2, seg=16)
    flower(T(0.02, 0.3, -0.02), 1.1)
    flower(T(0.12, 0.28, -0.2), 0.8, red())
    return dict(pitch=22)


@kind('familyStone')
def _():  # Four names on it and a space.
    stone(T(0, 0.1, -0.86) @ R(-2), 0.74, 1.5)
    k = mat('cutline', (0.05, 0.05, 0.045), 0.95, vary=0, bump=0)
    g = rng(7)
    for j in range(4):
        z = 0.42 - j * 0.24
        x = -0.44
        while x < 0.36:
            w = g.uniform(0.09, 0.2)
            tube([(x, -0.03, z), (x + w, -0.03, z + 0.01)], 0.034, k, n=4, seg=6)
            x += w + 0.08
    heap(1.15, 0.5, 0.24, -1.04, 5, turf())
    for x, z, m in ((-0.62, -0.72, None), (-0.36, -0.82, red()), (0.62, -0.74, None)):
        flower(T(x, -0.42, z), 1.0, m)
    ball(0.17, moss_(), xf=T(0.6, 0.0, 0.42), sy=0.6, bumps=0.1)
    return dict(pitch=10)


@kind('bothWays')
def _():  # You have to carry the bier back, too.
    w, d = oak(), ash()
    tube([(0, 0.05, -1.1), (0.02, 0.05, 1.0)], 0.09, w, n=8)
    lathe([(0.001, 0.2), (0.13, 0.04), (0.13, 0)], w, xf=T(0.02, 0.05, 1.0), seg=24)
    for s, z, tl in ((1, 0.56, -5), (-1, 0.1, 6)):
        plate([(-0.24 * s, -0.17), (0.78 * s, -0.17), (1.08 * s, 0), (0.78 * s, 0.17), (-0.24 * s, 0.17)], 0.1, d, xf=T(0, -0.1, z) @ R(tl), bevel=0.02)
        tube([(-0.05 * s, -0.17, z + 0.0), (0.4 * s, -0.17, z + 0.02), (0.72 * s, -0.17, z + 0.03)], 0.024, ink(), n=8, seg=6)
    heap(0.72, 0.5, 0.24, -1.12, 8, turf())
    clods(7, lambda g, i: (g.uniform(-.6, .6), -0.4, -1.02), 0.1, 3, (rock(),))
    return dict(pitch=8)


@kind('goodSoil')
def _():  # Things came up here that nobody had put in.
    heap(1.05, 0.62, 0.46, -0.92, 4)
    clods(16, lambda g, i: (g.uniform(-.95, .95), g.uniform(-.5, -.1), -0.8 + g.uniform(0, .12)), 0.1, 8)
    st = mat('sprout', (0.2, 0.42, 0.08), 0.5, vary=0.2, bump=0.1, sss=0.2, emit=(0.4, 1, 0.25), emit_k=0.1)
    for x, h, s in ((0.0, 1.15, 1.2), (-0.5, 0.62, 0.8), (0.5, 0.74, 0.86)):
        z0 = -0.56 - abs(x) * 0.3
        tube([(x, -0.1, z0), (x * 1.1 + 0.05, -0.12, z0 + h * 0.5), (x * 1.16, -0.12, z0 + h)], [0.05, 0.04, 0.03], st, n=20, seg=10)
        for q in (-1, 1):
            plate([(0, 0), (0.17, 0.2), (0.14, 0.42), (0, 0.6), (-0.14, 0.42), (-0.17, 0.2)], 0.04, st, xf=T(x * 1.16, -0.13, z0 + h - 0.03) @ R(q * 52) @ S(s), bevel=0.014, smooth_n=40)
    for s in (-1, 1):
        tube([(s * 0.1, -0.5, -0.62), (s * 0.46, -0.62, -0.72), (s * 0.7, -0.6, -0.92), (s * 1.0, -0.56, -0.88)], [0.045, 0.035, 0.028, 0.012], ash(), n=24, seg=8)
    return dict(pitch=14)


@kind('digAgain')
def _():  # They found the ring under the first one.
    pit(0.86, 0.5, -0.62, 11, 22, 0.17)
    spade(T(0.62, 0.3, 0.2) @ R(20) @ S(0.76), w=0.34, h=0.9, shaft_=1.0)
    g = gold()
    ring(0.36, 0.06, g, xf=T(-0.24, -0.16, -0.3) @ R(68, 'X') @ R(16), wide=1.4)
    ball(0.09, ember(5, 'glint', (1, 0.8, 0.4)), xf=T(-0.48, -0.3, -0.1), seg=14)
    point((-0.3, -0.5, 0), 10)
    return dict(pitch=22)


# ------------------------------------------------------------------ the Teller's

@kind('strongYear')
def _():  # The lime was in flower until August.
    lf = mat('lime', (0.2, 0.36, 0.08), 0.5, vary=0.3, bump=0.3)
    tube([(-1.1, 0.1, 0.9), (-0.3, 0.05, 0.62), (0.5, 0, 0.84), (1.05, 0, 0.7)], [0.06, 0.05, 0.035, 0.02], oak(), n=30)
    for x, z, a, k in ((-0.72, 0.74, 200, 1.0), (0.1, 0.72, 170, 1.1), (0.66, 0.82, 150, 0.86), (-0.2, 0.7, 20, 0.7)):
        plate([(0, 0), (0.26, 0.2), (0.24, 0.5), (0, 0.76), (-0.24, 0.5), (-0.26, 0.2)], 0.03, lf, xf=T(x, 0.02, z) @ R(a) @ S(k), bevel=0.01, smooth_n=40)
    pl = mat('limef', (0.86, 0.76, 0.4), 0.6, vary=0.1, bump=0, sss=0.3)
    for x, z in ((-0.3, 0.2), (-0.12, 0.06), (0.4, 0.2), (0.3, 0.02)):
        tube([(0.05, -0.04, 0.7), (x, -0.1, z)], 0.012, lf, n=6, seg=6)
        for i in range(7):
            a = 2 * PI * i / 7
            ball(0.05, pl, xf=T(x + 0.08 * math.cos(a), -0.12, z + 0.08 * math.sin(a)), seg=10)
    bee(-0.5, -0.32, 18, 0.95)
    bee(0.52, -0.5, 164, 0.92, y=-0.5)
    bee(0.0, -0.98, 24, 0.72, y=-0.4)
    return dict(pitch=8)


@kind('wetLeaves')
def _():  # He never did learn to build a fire.
    g = rng(12)
    ms = [mat(f'leaf{i}', c, 0.45, vary=0.3, bump=0.3, coat=0.3) for i, c in enumerate(((0.4, 0.14, 0.03), (0.5, 0.28, 0.04), (0.22, 0.12, 0.04), (0.24, 0.26, 0.06)))]
    heap(0.98, 0.7, 0.42, -0.98, 5)
    for i in range(46):
        a, r = g.uniform(0, 6.3), math.sqrt(g.uniform(0, 1))
        plate([(0, -0.3), (0.13, -0.12), (0.16, 0.06), (0, 0.3), (-0.16, 0.06), (-0.13, -0.12)], 0.02, ms[i % 4], xf=T(0.95 * r * math.cos(a), 0.62 * r * math.sin(a), -0.94 + 0.5 * (1 - r * r) + g.uniform(0, .06)) @ R(g.uniform(0, 360), 'Z') @ R(g.uniform(35, 95), 'X') @ S(g.uniform(0.8, 1.2)), bevel=0.006, smooth_n=20)
    for x, z in ((-0.2, -0.5), (0.24, -0.56), (0.02, -0.44)):
        ball(0.07, ember(5), xf=T(x, -0.36, z), seg=10)
    obj = picture(pitch=16)
    d = np.zeros_like(X)
    for x, s in ((-0.34, 3), (0.1, 5), (0.44, 8)):
        q = np.clip((Z + 0.5) / 1.8, 0, 1)
        d = d + np.exp(-((X - x * (1 + q) - 0.22 * np.sin(q * 5 + s)) / (0.14 + 0.36 * q)) ** 2) * step(0, 0.1, q) * step(1, 0.55, q) * (0.2 + 1.1 * noise(X * 3 + s, Z * 2.4, s))
    a = 1 - np.exp(-0.9 * d)
    sm = np.concatenate([np.stack([0.4 * a, 0.37 * a, 0.34 * a], -1), a[..., None]], -1)
    return over(sm, obj)


@kind('threeSkeps')
def _():  # Made from the same straw as the hat.
    skep(T(-0.6, 0.3, -0.06), 0.68)
    skep(T(0.6, 0.3, -0.06), 0.68)
    skep(T(0, -0.5, -0.36), 0.74)
    bee(0.72, 0.86, 160, 0.42, y=-0.6)
    return dict(pitch=14)


@kind('comb')
def _():  # You chew it, and you do not talk.
    h, lit = honey(0.35), honey(1.5)
    wx = mat('combwax', (0.76, 0.44, 0.1), 0.45, vary=0.2, bump=0.1, sss=0.4)
    hexa = lambda r: [(r * math.cos(math.radians(60 * k + 30)), r * math.sin(math.radians(60 * k + 30))) for k in range(6)]
    for j in range(5):
        for i in range(5 - (j % 2)):
            x, z = -0.86 + i * 0.43 + (0.215 if j % 2 else 0), 0.7 - j * 0.373
            if (i, j) in ((0, 4), (4, 0), (4, 4)):
                continue
            plate(hexa(0.25), 0.34, wx, xf=T(x, 0, z), bevel=0.02, holes=[hexa(0.18)])
            plate(hexa(0.2), 0.2, lit if (i * 3 + j) % 4 == 0 else h, xf=T(x, -0.02, z), bevel=0.03)
    for x, z0, z1 in ((-0.4, -0.8, -1.12), (0.06, -0.86, -1.2), (0.38, -0.8, -1.0)):
        tube([(x, -0.14, z0 + 0.2), (x, -0.18, (z0 + z1) / 2), (x, -0.16, z1)], [0.08, 0.05, 0.06], h, n=16)
        ball(0.085, h, xf=T(x, -0.16, z1), sz=1.3, seg=16)
    bee(0.72, 0.8, 200, 0.6, y=-0.6)
    return dict(pitch=8)


@kind('wholeRow')
def _():  # She did every hive, down to the empty one.
    b = mat('crape2', (0.03, 0.026, 0.034), 0.34, vary=0.3, bump=0.12, sheen=0.4)
    for x, y, z, k in ((-0.72, 0.5, 0.3, 0.52), (0.02, 0.0, 0.0, 0.62), (0.76, -0.5, -0.36, 0.72)):
        skep(T(x, y, z), k)
        ring(0.735 * k, 0.05, b, xf=T(x, y, z + 0.02 * k), wide=1.6, n=60)
        bow(b, T(x - 0.05 * k, y - 0.8 * k, z + 0.04 * k), 1.5 * k, tail=0.66 * k)
    return dict(pitch=10, key=1.15)


@kind('longLiveHer')
def _():  # You must tell them there is a new one.
    g = mat('crowngold', (1.0, 0.6, 0.14), 0.2, 1.0, vary=0.1, bump=0.05, edge=0.3, emit=(1, 0.5, 0.05), emit_k=0.3)
    c = T(0, 0, -0.36)
    ball(0.78, red(), xf=c @ T(0, 0, -0.36), sx=1.3, sy=0.8, sz=0.42)
    for s in (-1, 1):
        ball(0.11, g, xf=c @ T(s * 1.02, -0.1, -0.4), seg=16)
    lathe([(0.56, 0), (0.6, 0.03), (0.6, 0.26), (0.57, 0.29)], g, xf=c, solid=0.05, squash=0.9)
    for i in range(8):
        a = 2 * PI * i / 8 + 0.2
        x, y = 0.6 * math.cos(a), 0.54 * math.sin(a)
        plate([(-0.16, 0), (0.16, 0), (0, 0.44)], 0.05, g, xf=c @ T(x, y, 0.24) @ R(math.degrees(a) + 90, 'Z'), bevel=0.014)
        ball(0.066, g, xf=c @ T(x * 1.02, y * 1.02, 0.72), seg=14)
        ball(0.055, honey(1.4), xf=c @ T(x * 1.06, y * 1.06, 0.14), seg=12)
    bee(0.02, 0.72, 20, 0.95, y=-0.2)
    return dict(pitch=16)


# ------------------------------------------------------------------ the Bidder's

@kind('sundayBest')
def _():  # Pressed under the mattress.
    hat(-0.06, 0.1, -0.4, 1.7, tilt=-8)
    c = linen()
    for x, tl, y in ((0.3, 70, -0.62), (0.44, 56, -0.76)):
        glove(c, T(x, y, -0.72) @ R(tl) @ R(20, 'X') @ S(0.86), right=x < 0.4, cuff=c, cuff_h=0.16, cuff_w=0.26, spread=0.4)
    flower(T(-0.44, -0.42, 0.0), 1.3, red(), 7)
    return dict(pitch=14, rim=1.4)


@kind('andYourSister')
def _():  # It would have been rude not to.
    bk = cloth('blackdress', (0.035, 0.035, 0.05), bump=0.6)
    doll(-0.4, -0.98, bk, 1.62, bonnet=black(), tall=1.12)
    doll(0.46, -0.98, bk, 1.36, y=-0.2, bonnet=linen())
    plate([(-0.24, 0), (0.24, 0), (0.1, -0.24), (-0.1, -0.24)], 0.04, linen(), xf=T(-0.4, -0.3, 0.18), bevel=0.02)
    tube([(-0.12, -0.24, -0.12), (0.06, -0.36, -0.24), (0.24, -0.36, -0.2)], 0.075, bk, n=16)
    bow(red(), T(0.46, -0.52, 0.0), 0.8, tail=0.3)
    return dict(pitch=8, rim=1.5)


def horse(xf, m, plume_):
    h = [(0.5, -1.0), (0.62, -0.4), (0.5, 0.3), (0.2, 0.72), (0.12, 0.98), (-0.02, 0.76), (-0.26, 0.62), (-0.52, 0.2), (-0.8, -0.12), (-0.82, -0.3), (-0.62, -0.42), (-0.42, -0.28), (-0.16, -0.16), (-0.12, -0.5), (-0.36, -1.0)]
    for y, q in ((0, 1), (-0.1, 0.9), (0.1, 0.9)):
        plate([(a * q, b * q) for a, b in h], 0.16, m, xf=xf @ T(0, y, 0), bevel=0.06, smooth_n=110)
    ball(0.05, mat('eyeball', (0.9, 0.95, 1), 0.15, vary=0, bump=0, emit=(0.7, 0.86, 1), emit_k=2.4), xf=xf @ T(-0.3, -0.24, 0.24), seg=16)
    lt = brass()
    tube([(-0.56, -0.22, 0.14), (-0.44, -0.24, -0.26)], 0.03, lt, xf=xf, n=8, seg=8)
    tube([(-0.1, -0.22, 0.62), (0.08, -0.24, -0.1)], 0.03, lt, xf=xf, n=8, seg=8)
    for k in range(4):
        s = k - 1.5
        tube([(0.04, 0, 0.86), (0.08 + s * 0.08, 0, 1.12), (0.22 + s * 0.13, 0, 1.26), (0.36 + s * 0.14, 0, 1.12)], [0.02, 0.07, 0.08, 0.02], plume_, xf=xf, n=20, seg=10)


@kind('pairOfHorses')
def _():  # For the ones who could pay. And for her.
    hd = mat('hide', (0.05, 0.05, 0.062), 0.36, vary=0.35, bump=0.15, bump_scale=30)
    hd2 = mat('hide2', (0.03, 0.03, 0.04), 0.36, vary=0.35, bump=0.15, bump_scale=30)
    pl = cloth('plume', (0.72, 0.7, 0.66), bump=1.2, bump_scale=40)
    horse(T(0.42, 0.4, 0.14) @ S(0.86), hd2, pl)
    horse(T(-0.22, -0.2, -0.12) @ S(0.96), hd, pl)
    return dict(rim=1.9, key=1.2)


@kind('shoulders')
def _():  # Nobody said a word. They just stood closer.
    bk = [cloth(f'bd{i}', c, bump=0.6) for i, c in enumerate(((0.05, 0.055, 0.075), (0.035, 0.035, 0.045), (0.07, 0.06, 0.07)))]
    for i, (x, y, k) in enumerate(((-0.74, 0.1, 1.2), (0.74, 0.1, 1.16), (-0.26, -0.1, 1.34), (0.28, -0.16, 1.26))):
        doll(x * 0.9, -0.98, bk[i % 3], k, y=y, tall=1.12)
        hat(x * 0.9, y, -0.98 + k * 1.05, 0.42 * k, tilt=(-5, 4, 2, -3)[i])
    return dict(pitch=6, rim=1.8)


@kind('andAgain')
def _():  # It got stuck in every doorway.
    w = oak()
    for x in (-0.68, 0.68):
        box(0.17, 0.3, 2.2, w, xf=T(x, 0.2, 0), bevel=0.03)
    box(1.7, 0.3, 0.18, w, xf=T(0, 0.2, 1.12), bevel=0.03)
    box(1.24, 0.04, 2.1, mat('nightblue', (0.05, 0.09, 0.16), 0.9, vary=0.3, bump=0, emit=(0.3, 0.5, 1), emit_k=0.16), xf=T(0, 0.4, 0))
    c = mat('coffin', (0.34, 0.19, 0.09), 0.4, vary=0.35, scale=5, bump=0.25, coat=0.3)
    plate([(-0.26, -1.05), (0.26, -1.05), (0.42, 0.42), (0.24, 0.98), (-0.24, 0.98), (-0.42, 0.42)], 0.44, c, xf=T(0, -0.14, 0.0) @ R(52), bevel=0.03)
    for s in (-1, 1):
        for q in (-0.5, 0.4):
            ring(0.08, 0.024, brass(), xf=T(0, -0.14, 0) @ R(52) @ T(s * 0.24, -0.25, q) @ R(90, 'X'), n=26, seg=8)
    return dict(pitch=8, rim=1.4)


@kind('theyStayed')
def _():  # There was washing up to do.
    g = glaze()
    for i in range(6):
        lathe(curve_prof([(0.001, 0), (0.44, 0), (0.7, 0.1), (0.72, 0.1)], 12), g, xf=T(-0.42, 0.06, -0.86 + i * 0.13) @ R((-1) ** i * 1.5), solid=0.035)
    ring(0.6, 0.014, blue(), xf=T(-0.42, 0.06, -0.86 + 5 * 0.13 + 0.085))
    tub = mat('tub', (0.32, 0.34, 0.37), 0.35, 0.8, vary=0.3, bump=0.2, edge=0.8)
    mug(T(0.62, -0.16, -0.86) @ S(1.1), mat('glaze2', (0.12, 0.2, 0.28), 0.22, vary=0.2, bump=0.06, coat=0.7), r=0.3, h=0.5)
    mug(T(0.62, -0.16, -0.26) @ R(180) @ T(0, 0, -0.52) @ S(1.0), g, r=0.28, h=0.46, side=-1)
    s = mat('suds', (0.8, 0.84, 0.88), 0.1, vary=0.05, bump=0, coat=1, sss=0.3)
    top = -0.86 + 5 * 0.13 + 0.1
    lathe(curve_prof([(0.001, 0), (0.44, 0), (0.7, 0.1), (0.72, 0.1)], 12), g, xf=T(-0.34, 0.3, 0.42) @ R(74, 'X') @ R(8, 'Y'), solid=0.035)
    ring(0.6, 0.016, blue(), xf=T(-0.34, 0.3, 0.42) @ R(74, 'X') @ R(8, 'Y') @ T(0, 0, 0.085))
    q = rng(4)
    for i in range(26):
        a, d = q.uniform(0, 6.3), 0.42 * math.sqrt(q.uniform(0, 1))
        ball(0.17 - 0.2 * d * q.uniform(0.6, 1), s, xf=T(-0.42 + d * math.cos(a), -0.06 + d * math.sin(a) * 0.7, top + 0.24 * (0.5 - d) + 0.05), seg=18)
    for x, z, r in ((0.3, 0.44, 0.08), (0.5, 0.7, 0.06), (0.26, 0.86, 0.045)):
        ball(r, s, xf=T(x, -0.3, z), seg=18)
    return dict(pitch=18)


# ------------------------------------------------------------------ the Sin-Eater's

@kind('saidProperly')
def _():  # All the words, with the hat off.
    stick((-0.86, -1.1), (0.34, 0.72), 0.085, 1.2)
    tw = tweed()
    xf = T(0.42, -0.3, -0.62) @ R(-10) @ R(-16, 'X') @ S(1.15)
    lathe(curve_prof([(0.001, 0.3), (0.3, 0.29), (0.56, 0.2), (0.66, 0.09), (0.56, 0.0), (0.42, -0.05)], 40), tw, xf=xf)
    ball(0.05, tw, xf=xf @ T(0, 0, 0.31))
    plate([(-0.42, -0.3), (0.42, -0.3), (0.36, -0.62), (0, -0.74), (-0.36, -0.62)], 0.05, tw, xf=xf @ T(0, 0, 0) @ R(90, 'X') @ S(0.95), bevel=0.02)
    obj = picture()
    r = np.hypot((X + 0.05) / 1.0, (Z + 0.1) / 0.9)
    a = np.degrees(np.arctan2(Z + 0.1, X + 0.05)) % 360
    all_round = np.exp(-((r - 1.12) / (0.04 + 0.08 * (a / 360))) ** 2) * (0.45 + 0.75 * a / 360) * step(1.0, 0.9, a / 360) * step(0, 0.12, a / 360) * (0.7 + 0.5 * noise(X * 4, Z * 4, 5))
    return over(obj, sour(all_round))


@kind('morningsBread')
def _():  # Usually you get what is left.
    loaf(T(-0.3, 0.1, 0.32) @ R(-24, 'X') @ R(-8), 1.02, seed=4)
    for x, z, k, a in ((0.72, 0.5, 0.24, 30), (0.98, 0.06, 0.21, 140), (0.66, -0.36, 0.25, 250), (0.1, -0.66, 0.24, 80), (-0.5, -0.72, 0.25, 200), (-1.02, -0.5, 0.21, 320)):
        c = T(x, -0.3, z) @ R(a)
        ball(k, crust(), xf=c, sx=1.2, sy=0.9, sz=0.8, bumps=0.12, seed=int(a), seg=24)
        ball(k * 0.8, crumb(), xf=c @ T(-k * 0.42, -k * 0.35, 0), sx=1.0, sy=0.9, sz=0.7, bumps=0.1, seed=int(a) + 1, seg=24)
    return dict(pitch=14, rim=1.2)


@kind('deepDish')
def _():  # With the good spoon in it.
    dish = mat('deep', (0.16, 0.2, 0.3), 0.2, vary=0.25, bump=0.06, coat=0.8)
    lathe(curve_prof([(0.001, -0.62), (0.52, -0.62), (0.72, -0.5), (0.86, -0.1), (0.9, 0.3), (0.98, 0.34), (0.98, 0.38), (0.84, 0.36), (0.78, -0.08), (0.6, -0.44), (0.001, -0.5)], 60), dish, xf=T(0, 0, -0.24))
    ring(0.93, 0.02, white(), xf=T(0, 0, 0.12), wide=1.2)
    pie = mat('stew', (0.3, 0.12, 0.045), 0.3, vary=0.4, bump=0.8, bump_scale=10, coat=0.5)
    lathe([(0.001, 0.1), (0.5, 0.08), (0.84, 0.0)], pie, xf=T(0, 0, 0.0), wob=0.04)
    g = rng(8)
    for i in range(14):
        a, r = g.uniform(0, 6.28), g.uniform(0.1, 0.66)
        ball(float(g.uniform(0.07, 0.13)), pie if i % 3 else crust(), xf=T(math.cos(a) * r, math.sin(a) * r, 0.08), sz=0.6, seg=16)
    p = pewter()
    tube([(0.18, -0.2, 0.05), (0.52, -0.3, 0.6), (0.86, -0.34, 1.14)], [0.05, 0.036, 0.06], p, n=24)
    ball(0.085, p, xf=T(0.9, -0.34, 1.2) @ R(32), sx=0.8, sy=0.4, sz=1.4, seg=20)
    return dict(pitch=24, rim=1.2)


@kind('twoLoaves')
def _():  # She always did make one too many.
    loaf(T(0.36, 0.34, 0.34) @ R(-26, 'X') @ R(10), 0.98, seed=6)
    loaf(T(-0.3, -0.42, -0.42) @ R(-26, 'X') @ R(-14), 1.12, burnt(), mat('sourcut2', (0.4, 0.02, 0.24), 0.5, vary=0.3, bump=0.2, emit=(0.9, 0.17, 0.42), emit_k=1.4), 9)
    return dict(pitch=20, rim=1.6)


@kind('broadBack')
def _():  # He carried the piano. Up, and then down again.
    robe([(0.74, 0.2, 0.2, 0), (0.56, 0.62, 0.36, 0), (0.3, 0.92, 0.46, 0), (-0.3, 0.94, 0.48, 0), (-1.1, 0.88, 0.46, 0)], soots(), pleats=6, amp=0.045, xf=T(0, 0.2, -0.26))
    o = oak()
    xf = T(0, -0.12, 0.62) @ R(-7)
    box(1.72, 0.6, 0.5, o, xf=xf, bevel=0.03)
    box(1.6, 0.1, 0.1, white(), xf=xf @ T(0, -0.33, -0.12), bevel=0.01)
    k = mat('ebony', (0.02, 0.018, 0.02), 0.3, bump=0.05, coat=0.5)
    for i in range(11):
        if i % 7 not in (2, 6):
            box(0.07, 0.07, 0.09, k, xf=xf @ T(-0.7 + i * 0.14, -0.39, -0.08), bevel=0.008)
    for s in (1, -1):
        ball(0.03, brass(), xf=xf @ T(s * 0.62, -0.32, 0.12), seg=14)
        tube([(s * 0.86, 0.0, -0.5), (s * 1.02, -0.2, 0.0), (s * 0.84, -0.34, 0.42)], [0.2, 0.17, 0.12], soots(), n=20)
        ball(0.14, mat('hand', (0.52, 0.33, 0.24), 0.6, vary=0.2, sss=0.2), xf=T(s * 0.8, -0.42, 0.42), seg=20)
    return dict(pitch=10, rim=1.4)


@kind('secondSitting')
def _():  # There were more of them than chairs.
    g, w = pewter(), white()
    lathe([(0.001, -0.04), (1.12, -0.04), (1.12, -0.09), (0.001, -0.09)], w, xf=T(0, 0, -0.42), seg=96)
    for i, (x, y) in enumerate(((-0.5, -0.3), (0.5, -0.3))):
        lathe(curve_prof([(0.001, 0), (0.28, 0), (0.42, 0.07), (0.44, 0.06)], 12), g, xf=T(x, y, -0.44), solid=0.03)
        lathe(curve_prof([(0.001, 0), (0.24, 0), (0.36, 0.07), (0.38, 0.06)], 12), g, xf=T(x + 0.02, y, -0.36) @ R(4), solid=0.03)
        loaf(T(x + 0.02, y, -0.2) @ S(0.36), 1.0, seed=i + 2)
    mug(T(0, 0.3, -0.44), mat('mugs', (0.12, 0.2, 0.28), 0.25, vary=0.2, bump=0.06, coat=0.7), r=0.2, h=0.4)
    o = oak()
    for s in (1, -1):       # two more chairs, brought in from somewhere
        xf = T(s * 0.62, 0.6, 0.2) @ R(s * 6)
        for x in (-0.26, 0.26):
            tube([(x, 0, -0.7), (x, 0, 0.2), (x, 0.05, 0.82)], 0.045, o, xf=xf, n=10)
        for z in (0.28, 0.5, 0.72):
            box(0.52, 0.035, 0.1, o, xf=xf @ T(0, 0.03, z), bevel=0.012)
    return dict(pitch=26, rim=1.2)


if __name__ == '__main__':
    import build_kind
    build_kind.main()
