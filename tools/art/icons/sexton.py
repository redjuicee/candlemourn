"""The Sexton: seven skills, four spades and three cherished things. Earth, moss and worn steel, with a pale green light where the others have fire."""
from lib import *
from skills import EMPTY, PX, SPAN, X, Z, noise, over, picture, step
from wearables import boot, pair

SKILLS, KEEPSAKES = {}, {}


def keepsake(f):
    KEEPSAKES[f.__name__] = f
    return f


def skill(name):
    def keep(f):
        SKILLS[name] = f
        return f
    return keep


# ------------------------------------------------------------------ what everything is made of

def earth():
    return mat('earth', (0.13, 0.078, 0.045), 0.95, vary=0.55, scale=9, bump=0.9, bump_scale=22, ao=0.7)


def turf():
    return mat('turf', (0.14, 0.2, 0.06), 0.95, vary=0.5, scale=12, bump=1.0, bump_scale=40, sheen=0.3)


def rock():
    return mat('rock', (0.36, 0.36, 0.32), 0.85, vary=0.35, scale=5, bump=0.5, bump_scale=18, edge=0.7)


def moss_():
    return mat('mossy', (0.2, 0.3, 0.07), 0.95, vary=0.4, scale=16, bump=1.0, bump_scale=44, sheen=0.4)


def cold(d, k=1.0):
    """Density to light, as `fire` does it, in the green of his."""
    d = np.clip(d, 0, 1.4)
    hot = 1.0 + 3.6 * np.clip(d, 0, 1.2)[..., None] ** 3
    rgb = np.stack([0.56 * d ** 1.25, 0.7 * d ** 1.05, 0.33 * d ** 1.6], -1) * hot * k
    a = 1 - np.exp(-3.0 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def clods(n, spot, size, seed=0, ms=None):
    g = rng(seed)
    ms = ms or (earth(), earth(), turf())
    for i in range(n):
        x, y, z = spot(g, i)
        r = size * g.uniform(0.55, 1.35)
        ball(r, ms[i % len(ms)], xf=T(x, y, z) @ R(g.uniform(0, 180)) @ R(g.uniform(0, 180), 'X'), sx=g.uniform(0.9, 1.4), sy=g.uniform(0.8, 1.2), sz=g.uniform(0.55, 0.9), seg=18, bumps=0.16, seed=int(g.integers(1000)))


def heap(rx, ry, h, z, seed=1, m=None):
    """A mound."""
    g = rng(seed)
    ph = g.uniform(0, 6.3, 4)
    v, nv, nu = [], 26, 90
    for i in range(nv):
        q = i / (nv - 1)
        for j in range(nu):
            t = 2 * PI * j / nu
            k = 1 + 0.07 * math.sin(3 * t + ph[0]) + 0.05 * math.sin(7 * t + ph[1]) + 0.03 * math.sin(13 * t + ph[2] + q * 4)
            v.append((rx * q * k * math.cos(t), ry * q * k * math.sin(t), z + h * (math.cos(q * PI) * 0.5 + 0.5) * (1 + 0.1 * math.sin(5 * t + q * 9 + ph[3]) * q)))
    mesh(v, [f[::-1] for f in grid_faces(nv, nu, True)], m or earth(), smooth=180)


def spade(xf, blade=None, wood=None, w=0.36, h=0.92, shaft_=1.35, point=0.35, grip='d', dish=0.1, neck_=None, r=0.062, tread=True):
    """A spade standing on its point, the foot of the blade at z = -1 and the shaft going up. `point`: how far the corners are cut back."""
    st, wd, ir = blade or steel(), wood or ash(), neck_ or iron()
    v, nu, nv = [], 21, 18
    for i in range(nv):
        q = i / (nv - 1)                     # 0 at the top
        for j in range(nu):
            s = j / (nu - 1) * 2 - 1
            low = h * (1 - point * abs(s) ** 2.2 * 0.5)
            ww = w * (1 - 0.08 * q)
            v.append((s * ww, dish * (1 - s * s) * (1 - 0.6 * q), -1 + h - low * q))
    mesh(v, grid_faces(nv, nu, False), st, smooth=60, solid=0.035, xf=xf)
    if tread:
        for s in (-1, 1):
            tube([(s * w * 0.98, 0.0, -1 + h), (s * w * 0.3, dish * 0.9, -1 + h)], 0.036, st, n=8, seg=10, xf=xf)
    top = -1 + h + shaft_
    lathe(curve_prof([(0.085, -1 + h * 0.62), (0.1, -1 + h * 0.8), (0.08, -1 + h + 0.12), (r * 1.15, -1 + h + 0.42)], 16), ir, xf=xf @ T(0, dish * 0.75, 0), seg=20)
    tube([(0, dish * 0.75, -1 + h + 0.2), (0, dish * 0.6, top)], [r, r * 1.05, r], wd, n=20, seg=16, xf=xf)
    if grip == 'd':
        for s in (-1, 1):
            tube([(0, dish * 0.6, top - 0.1), (s * 0.12, dish * 0.6, top + 0.02), (s * 0.18, dish * 0.6, top + 0.24)], [r, r * 0.85, r * 0.8], wd, n=16, seg=12, xf=xf)
        tube([(-0.21, dish * 0.6, top + 0.24), (0.21, dish * 0.6, top + 0.24)], r * 0.95, wd, n=8, seg=14, xf=xf)
    elif grip == 't':
        tube([(-0.24, dish * 0.6, top), (0, dish * 0.6, top + 0.02), (0.24, dish * 0.6, top)], [r * 0.9, r * 1.2, r * 0.9], wd, n=14, seg=14, xf=xf)
    else:
        ball(r * 1.6, wd, xf=xf @ T(0, dish * 0.6, top), seg=16)
    return top


# ------------------------------------------------------------------ skills

@skill('sexton_0')
def dig():  # Two cuts with the spade and a stamp.
    spade(T(0.1, 0.05, 0.12) @ R(-24) @ S(0.98), w=0.42, h=1.0, shaft_=1.05)
    heap(1.12, 0.62, 0.42, -1.16, 4)
    clods(12, lambda g, i: (g.uniform(-1.0, 0.9), g.uniform(-0.6, -0.1), g.uniform(-1.12, -0.86)), 0.13, 5)
    clods(7, lambda g, i: (-0.62 - 0.09 * i + g.uniform(-.1, .1), -0.2, -0.62 + 0.17 * i + g.uniform(-.08, .08)), 0.09, 8)
    obj = picture(pitch=16, key=1.25)
    cx, cz, R0 = 0.42, 0.34, 1.62
    r, th = np.hypot(X - cx, Z - cz), np.degrees(np.arctan2(Z - cz, X - cx))
    th = np.where(th < 0, th + 360, th)
    along = np.clip((226 - th) / 96, 0, 1)
    w = 0.42 * (1 - along) ** 0.7 + 0.02
    d = step(R0 + 0.03, R0 - 0.03, r) * np.clip(1 - (R0 - r) / w, 0, 1) ** 1.2 * step(228, 214, th) * step(1, 0.6, along) * (0.4 + 1.1 * noise(r * 9, th * 0.02, 5))
    d = np.maximum(d, np.exp(-((r - R0 + 0.02) / 0.028) ** 2) * step(228, 216, th) * (1 - along) ** 0.6 * (th > 128))
    return over(obj, cold(np.clip(d * 1.25, 0, 1.3)))


@skill('sexton_1')
def spadeful():  # A shovel of hot ash in their faces.
    spade(T(-0.62, 0, -0.6) @ R(50) @ R(180) @ S(0.8), w=0.46, h=0.86, shaft_=0.8, dish=-0.2, point=0.1, blade=steel())
    clods(9, lambda g, i: (-0.12 + g.uniform(-.2, .22), -0.28, -0.14 + g.uniform(-.18, .2)), 0.1, 3, (mat('ashheap', (0.2, 0.21, 0.17), 0.95, vary=0.4, bump=0.8, bump_scale=30), ember(3.0)))
    obj = picture(pitch=14, key=1.3)
    c, s = math.cos(math.radians(38)), math.sin(math.radians(38))
    ox, oz = -0.12, -0.16
    u, v = (X - ox) * c + (Z - oz) * s, -(X - ox) * s + (Z - oz) * c
    q = np.clip(u / 1.75, 0, 1)
    wide = 0.13 + 0.62 * q ** 0.9
    puff = noise(u * 3.0, v * 3.4, 12, 5)
    body = np.clip(1.25 - np.abs(v) / wide - 0.9 * np.abs(puff - 0.5) * 2 * q, 0, 1) * step(0, 0.16, u) * step(1.0, 0.6, q)
    ashy = body ** 0.8 * (0.35 + 0.9 * puff)
    grey = np.stack([0.26 * ashy, 0.29 * ashy, 0.21 * ashy, np.clip(ashy * 1.1, 0, 0.92)], -1)
    grey[..., :3] *= (0.55 + 1.1 * step(-0.1, 0.35, v + 0.3 * (puff - 0.5)))[..., None]
    g = rng(7)
    sp = np.zeros_like(X)
    for _ in range(46):
        a = g.uniform(0.12, 1.75)
        b = g.normal(0, 0.36) * (0.13 + 0.62 * a / 1.75)
        k = b / max(a, 0.2)
        uu, vv = u - a, v - b
        uu, vv = uu + vv * k, vv - uu * k
        sp = np.maximum(sp, np.exp(-((uu / 0.055) ** 2 + (vv / 0.018) ** 2)) * g.uniform(0.55, 1.2))
    lit = cold(np.maximum(np.clip(0.75 - np.abs(v) / (0.1 + 0.2 * q), 0, 1) * (1 - q) * step(0, 0.1, u), sp))
    return over(lit, over(grey, obj))


def pit(rx=0.98, ry=0.62, z=-0.42, seed=2, stones=26, size=0.17):
    """A hole seen from above, earth heaped round it."""
    lathe([(0.001, 0.0), (1, 0.0)], mat('hole', (0.0, 0.0, 0.0), 1.0, vary=0, bump=0, ao=0), xf=T(0, 0, z + 0.02) @ S(rx, ry, 1))
    clods(stones, lambda g, i: ((rx + g.uniform(0.02, 0.2)) * math.cos(2 * PI * i / stones), (ry + g.uniform(0.02, 0.2)) * math.sin(2 * PI * i / stones), z + g.uniform(-0.02, 0.1)), size, seed)
    clods(stones, lambda g, i: ((rx + g.uniform(0.18, 0.36)) * math.cos(2 * PI * (i + 0.5) / stones), (ry + g.uniform(0.18, 0.36)) * math.sin(2 * PI * (i + 0.5) / stones), z - g.uniform(0.03, 0.09)), size * 0.85, seed + 1)


def hand(xf, m, k=1.0, curl=0.25):
    """An arm out of the ground, its fingers spread."""
    tube([(0, 0, -0.5), (0.02, 0, -0.1), (0, 0, 0.12)], [0.13 * k, 0.1 * k, 0.095 * k], m, n=20, seg=14, xf=xf)
    ball(0.16 * k, m, xf=xf @ T(0, 0, 0.24), sy=0.55, seg=18)
    for i, a in enumerate((-34, -12, 8, 28)):
        ln = (0.3, 0.36, 0.35, 0.28)[i] * k
        b = math.radians(a)
        tube([(0.11 * math.sin(b * 1.6), 0, 0.34), (0.11 * math.sin(b * 1.6) + ln * 0.55 * math.sin(b), -0.03, 0.34 + ln * 0.6), (0.11 * math.sin(b * 1.6) + ln * math.sin(b * 0.8), -0.03 - ln * curl, 0.34 + ln)], [0.045 * k, 0.04 * k, 0.03 * k], m, n=12, seg=10, xf=xf)
    tube([(0.12, 0, 0.18), (0.26, -0.04, 0.26), (0.3, -0.08, 0.4)], [0.05 * k, 0.045 * k, 0.035 * k], m, n=12, seg=10, xf=xf)


@skill('sexton_2')
def open_grave():  # Whoever walks in sinks.
    pit()
    w = wax()
    hand(T(-0.24, -0.05, 0.02) @ R(-14) @ S(1.15), w)
    hand(T(0.42, 0.14, -0.06) @ R(20) @ S(0.86, 0.86, 0.86), w)
    obj = picture(pitch=33, key=1.35, center=(0, 0, -0.1))
    q = np.hypot(X / 0.95, (Z + 0.42) / 0.45)
    mist = np.clip(1 - q, 0, 1) ** 0.7 * (0.25 + 0.5 * noise(X * 4, Z * 5, 3)) * 0.5
    return over(cold(mist * 0.2), obj)


@skill('sexton_3')
def headstone():  # They cannot leave it alone.
    r = rock()
    out = [(-0.6, -0.9), (0.6, -0.9), (0.62, 0.38)] + [(0.62 * math.cos(math.radians(a)), 0.38 + 0.62 * math.sin(math.radians(a))) for a in range(10, 180, 10)] + [(-0.62, 0.38)]
    xf = T(0.02, 0, 0.08) @ R(6) @ R(-14, 'Z')
    plate(out, 0.3, r, bevel=0.045, xf=xf)
    # squared off, with nothing written on it but lines
    k = mat('cutline', (0.05, 0.05, 0.045), 0.95, vary=0, bump=0)
    for z, a, b in ((0.42, -0.34, 0.34), (0.2, -0.4, 0.4), (-0.02, -0.4, 0.18)):
        box(b - a, 0.02, 0.055, k, xf=xf @ T((a + b) / 2, -0.155, z), bevel=0.01)
    tube([(0.62, -0.158, 0.2), (0.42, -0.16, -0.1), (0.5, -0.16, -0.34), (0.3, -0.16, -0.66)], [0.018, 0.022, 0.016, 0.006], k, n=30, seg=8, xf=xf)
    ms = moss_()
    clods(16, lambda g, i: (-0.6 + g.uniform(0, 0.34), -0.12 - g.uniform(0, 0.1), 0.62 - g.uniform(0, 0.5) if i % 2 else -0.6 + g.uniform(0, .25)), 0.085, 12, (ms,))
    heap(1.12, 0.6, 0.34, -1.1, 6)
    clods(20, lambda g, i: (1.0 * math.cos(2 * PI * i / 20) * g.uniform(0.75, 1.05), 0.5 * math.sin(2 * PI * i / 20) - 0.1, g.uniform(-1.05, -0.82)), 0.14, 3)
    area((0, -2.0, -1.5), (0, 0, -0.4), 1.8, 22, (0.6, 1.0, 0.45))
    obj = picture(pitch=12, key=1.2)
    q = np.hypot(X / 1.28, (Z + 0.86) / 0.36)
    d = np.exp(-((q - 1) / 0.06) ** 2) * (0.5 + 0.8 * noise(X * 5, Z * 6, 8))
    return over(cold(d * (Z < -0.86)), over(obj, cold(d * (Z >= -0.86))))


@skill('sexton_4')
def lych_way():  # The old road opens in front of you.
    r = rock()
    g = rng(5)
    # slabs along a road that goes from lower left to upper right, standing up as it breaks
    for i in range(5):
        t = i / 4
        x, z, k = -0.92 + 1.8 * t, -0.86 + 1.46 * t, 0.62 - 0.24 * t
        for s in (-1, 1):
            h = k * g.uniform(0.9, 1.2)
            xf = T(x + s * (k * 0.46 * 0.75 + 0.09), 0.3 * t, z - s * (k * 0.46 * 0.62 + 0.09)) @ R(s * -34 + 38 + g.uniform(-9, 9)) @ R(g.uniform(-20, 20), 'Z')
            plate([(-k * 0.42, -h * 0.5), (k * 0.36, -h * 0.54), (k * 0.45, h * 0.36), (k * 0.05, h * 0.6), (-k * 0.38, h * 0.42)], 0.15, r, bevel=0.03, xf=xf)
    clods(26, lambda g, i: (-1.05 + 2.0 * (i / 26) + g.uniform(-.24, .24), -0.25, -1.0 + 1.62 * (i / 26) + g.uniform(-.34, .42)), 0.075, 9, (earth(), rock()))
    area((-0.6, -2.0, -1.4), (0, 0, 0), 1.6, 14, (0.6, 1.0, 0.45))
    obj = picture(pitch=8, key=1.2)
    c, s = math.cos(math.radians(39)), math.sin(math.radians(39))
    u, v = X * c + (Z + 0.17) * s, -X * s + (Z + 0.17) * c
    jag = (noise(u * 5, u * 0 + 3, 4) - 0.5) * 0.34
    w = 0.15 * step(-1.5, -1.1, u) * (1 - 0.6 * step(0.4, 1.4, u))
    d = np.clip(1 - np.abs(v + jag) / np.maximum(w, 0.004), 0, 1) ** 0.6 * step(1.5, 1.2, u) * step(-1.55, -1.3, u)
    up = np.zeros_like(X)
    for i in range(12):
        a = -1.15 + i * 0.2
        px, pz = a * c, a * s - 0.17
        L = 0.42 + 0.2 * math.sin(i * 2.3)
        up = np.maximum(up, np.clip(1 - np.abs(X - px) / 0.035, 0, 1) * step(0, 0.05, Z - pz) * np.clip(1 - (Z - pz) / L, 0, 1) * 0.8)
    return over(obj, cold(np.maximum(d * 1.25, up)))


@skill('sexton_5')
def fill_in():  # Every open grave shuts.
    heap(1.0, 0.66, 0.66, -0.98, 9)
    clods(30, lambda g, i: (g.uniform(-1.05, 1.05), g.uniform(-0.62, 0.0), -0.98 + g.uniform(0.0, 0.16)), 0.13, 21)
    spade(T(0.06, 0.0, 0.42) @ R(5) @ S(0.84), w=0.4, h=0.95, shaft_=0.8)
    obj = picture(pitch=14, key=1.0, rim=1.1)
    cz = -0.72
    r, th = np.hypot(X, (Z - cz) * 1.0), np.degrees(np.arctan2(Z - cz, X))
    d = np.zeros_like(X)
    for i in range(11):
        a = 6 + i * 168 / 10
        L, wd = (1.78, 6.4) if i % 2 == 0 else (1.3, 4.2)
        ray = np.clip(1 - np.abs(th - a) / (wd * np.clip(1 - r / L, 0, 1) + 1e-3), 0, 1) ** 0.6
        d = np.maximum(d, ray * np.clip(1.2 - 0.7 * r / L, 0, 1.2) * (r < L))
    q = np.hypot(X / 1.36, (Z + 0.98) / 0.34)
    rim = np.exp(-((q - 1) / 0.055) ** 2) * (0.6 + 0.7 * noise(X * 5, Z * 5, 2))
    d = np.maximum(d * (Z > cz), rim * (Z >= -0.98))
    return over(cold(rim * (Z < -0.98)), over(obj, cold(d * 1.1)))


@skill('sexton_6')
def go_under():  # Down here and up over there.
    pit(0.8, 0.56, -0.72, 14, 24, 0.16)
    f = cloth('hatfelt', (0.12, 0.13, 0.085), bump=0.35)
    xf = T(0.02, -0.02, -0.34) @ R(-9)
    lathe(curve_prof([(0.001, 0.62), (0.26, 0.6), (0.38, 0.46), (0.42, 0.1), (0.5, 0.04), (0.84, 0.0), (1.0, 0.07), (1.02, 0.05)], 44), f, xf=xf, solid=0.045, wob=0.02, lining=void())
    ring(0.415, 0.05, cloth('hatband2', (0.05, 0.04, 0.03)), xf=xf @ T(0, 0, 0.16), wide=1.8)
    w = mat('skin', (0.5, 0.3, 0.2), 0.6, vary=0.15, bump=0.15, sss=0.2)
    for s in (-1, 1):   # two hands holding the edge down
        for i in range(4):
            x = s * (0.74 + 0.0 * i) + (i - 1.5) * 0.1
            tube([(x, -0.44, -0.5), (x, -0.62, -0.46), (x, -0.7, -0.62)], [0.045, 0.05, 0.04], w, n=12, seg=10)
    obj = picture(pitch=24, key=1.3, center=(0, 0, -0.05))
    d = np.zeros_like(X)
    for x0, L in ((-0.36, 0.5), (0.0, 0.66), (0.36, 0.5)):   # straight down
        d = np.maximum(d, np.clip(1 - np.abs(X - x0) / 0.045, 0, 1) ** 0.7 * step(0.42, 0.6, Z) * np.clip(1 - (Z - 0.5) / L, 0, 1))
    return over(obj, cold(d * 0.95))


# ------------------------------------------------------------------ spades

SLANT = T(-0.04, 0, -0.04) @ R(34) @ S(0.86)


@keepsake
def allotment_spade():  # Second prize for leeks. She still talks about the judge.
    spade(T(-0.16, 0, -0.08) @ R(26) @ S(0.88), w=0.36, h=0.92, shaft_=1.2)
    # the leek
    white, green = mat('leekw', (0.8, 0.78, 0.6), 0.45, vary=0.08, bump=0.1, sss=0.3), mat('leekg', (0.16, 0.3, 0.09), 0.5, vary=0.3, bump=0.3)
    xf = T(0.62, -0.18, -0.4) @ R(-14)
    lathe(curve_prof([(0.02, -0.64), (0.13, -0.6), (0.12, -0.3), (0.125, 0.1)], 24), white, xf=xf)
    for i, (a, ln) in enumerate(((-32, 0.85), (-14, 1.0), (4, 1.05), (20, 0.95), (38, 0.78))):
        b = math.radians(a)
        tube([(0.05 * (i - 2) * 0.8, 0, 0.0), (0.1 * math.sin(b), -0.03, 0.3), (ln * 0.75 * math.sin(b), -0.06 - 0.02 * i, 0.3 + ln * 0.62 * math.cos(b))], [0.11, 0.1, 0.02], green, n=24, seg=12, flat=0.3, xf=xf)
    for i in range(9):
        a = math.radians(-60 + i * 15)
        tube([(0, 0, -0.62), (0.1 * math.sin(a), -0.02, -0.72), (0.2 * math.sin(a), -0.03, -0.84 + 0.04 * (i % 3))], [0.014, 0.01, 0.005], white, n=8, seg=6, xf=xf)
    # second prize is blue
    blue, pale = cloth('prize', (0.1, 0.2, 0.42), bump=0.2), paper()
    at = T(-0.02, -0.24, 0.16)
    for i in range(14):
        ball(0.09, blue, xf=at @ R(i * 360 / 14) @ T(0, 0, 0.17), sy=0.35, sx=0.7, seg=12)
    ball(0.13, pale, xf=at @ T(0, -0.05, 0), sy=0.3, seg=20)
    for s in (-1, 1):
        plate([(-0.06, 0), (0.06, 0), (0.07, -0.42), (0, -0.35), (-0.07, -0.42)], 0.02, blue, bevel=0.005, xf=at @ T(s * 0.08, 0.02, -0.1) @ R(s * -14))
    return dict(pitch=10)


@keepsake
def peat_spade():  # Long and thin, like the man who had it.
    xf = T(-0.1, 0, -0.02) @ R(31) @ S(0.94)
    spade(xf, w=0.17, h=1.05, shaft_=1.2, point=0.0, grip='t', dish=0.02, tread=False)
    # the wing that cuts the side of the turf
    plate([(0.15, -0.98), (0.4, -0.9), (0.42, -0.62), (0.17, -0.42)], 0.03, steel(), bevel=0.008, xf=xf @ T(0, -0.05, 0) @ R(-20, 'Z'))
    p = mat('peat', (0.06, 0.035, 0.022), 0.95, vary=0.6, scale=14, bump=0.9, bump_scale=30)
    for x, z, a in ((0.5, -0.86, 0), (0.92, -0.84, 8), (0.72, -0.56, -5)):
        box(0.38, 0.5, 0.26, p, xf=T(x, 0.05, z) @ R(a) @ R(16, 'Z'), bevel=0.04)
    st = mat('straws', (0.45, 0.4, 0.16), 0.8, vary=0.3, bump=0)
    g = rng(3)
    for _ in range(12):
        x = 0.72 + g.uniform(-0.18, 0.18)
        tube([(x, g.uniform(-.1, .2), -0.44), (x + g.uniform(-.08, .08), 0, -0.2 - g.uniform(0, .1))], [0.012, 0.006], st, n=6, seg=6)
    return dict(pitch=12)


@keepsake
def coal_shovel():  # Lent for one winter, four winters ago.
    bk = mat('blackiron', (0.075, 0.075, 0.08), 0.5, 0.85, vary=0.5, bump=0.6, bump_scale=14, edge=2.2)
    xf = T(0.02, 0, -0.02) @ R(38) @ S(0.86)
    spade(xf, blade=bk, wood=oak(), w=0.52, h=0.92, shaft_=1.0, point=0.12, dish=0.24, neck_=bk, tread=False)
    for s in (-1, 1):   # its turned-up sides
        tube([(s * 0.5, -0.04, -0.12), (s * 0.55, -0.12, -0.45), (s * 0.5, -0.06, -0.92)], [0.03, 0.045, 0.02], bk, n=20, seg=10, xf=xf)
    c = mat('coal', (0.022, 0.022, 0.026), 0.22, vary=0.4, bump=0.5, bump_scale=8, coat=0.7)
    g = rng(8)
    for i in range(13):
        r = g.uniform(0.09, 0.17)
        at = xf @ T(g.uniform(-0.3, 0.3), -0.04, -0.84 + g.uniform(0, 0.5)) if i < 9 else T(0.5 + g.uniform(-.1, .5), -0.1, -0.95 + g.uniform(0, .1))
        box(r * 1.5, r * 1.4, r * 1.3, c, xf=at @ R(g.uniform(0, 90)) @ R(g.uniform(0, 90), 'X'), bevel=0.03)
    e = ember(5.0)
    ball(0.075, e, xf=xf @ T(0.1, -0.14, -0.6), bumps=0.2, seg=16)
    tag = paper()
    plate([(-0.14, -0.1), (0.12, -0.1), (0.2, 0), (0.12, 0.1), (-0.14, 0.1)], 0.015, tag, bevel=0.004, xf=T(0.46, -0.2, 0.36) @ R(24))
    tube([(0.28, -0.12, 0.44), (0.36, -0.2, 0.42), (0.6, -0.2, 0.3)], 0.012, cloth('string', (0.5, 0.42, 0.28)), n=10, seg=6)
    return dict(pitch=16)


@keepsake
def beach_spade():  # For the beach. They went twice.
    red = mat('redtin', (0.5, 0.05, 0.03), 0.35, 0.1, vary=0.25, bump=0.25, edge=1.2, coat=0.4)
    spade(T(-0.34, 0, -0.02) @ R(20) @ S(0.98), blade=red, wood=mat('paintwood', (0.62, 0.45, 0.24), 0.5, vary=0.2, bump=0.2), w=0.4, h=0.78, shaft_=0.66, point=0.7, grip='t', neck_=red, r=0.08, tread=False)
    sand = mat('sand', (0.72, 0.55, 0.32), 0.95, vary=0.15, scale=30, bump=0.7, bump_scale=60)
    # one castle, with a flag
    lathe(curve_prof([(0.46, -1.0), (0.38, -0.62), (0.34, -0.34), (0.3, -0.33), (0.001, -0.33)], 30), sand, xf=T(0.56, 0, 0), sharp=50)
    for i in range(8):
        a = 2 * PI * i / 8
        box(0.13, 0.1, 0.12, sand, xf=T(0.56 + 0.27 * math.cos(a), 0.27 * math.sin(a), -0.28) @ R(math.degrees(a) + 90, 'Z'), bevel=0.02)
    heap(1.15, 0.6, 0.14, -1.04, 3, sand)
    tube([(0.56, 0, -0.34), (0.58, 0, 0.22)], 0.018, ash(), n=6, seg=8)
    plate([(0, 0), (0.36, -0.1), (0, -0.22)], 0.015, cloth('flag', (0.12, 0.22, 0.4), bump=0.2), bevel=0.004, xf=T(0.585, 0, 0.2))
    sh = mat('shell2', (0.85, 0.66, 0.52), 0.4, vary=0.1, bump=0.1, sss=0.2)
    for i in range(9):
        a = math.radians(-64 + i * 16)
        tube([(0.0, -0.62, -0.98), (0.2 * math.sin(a), -0.68, -0.98 + 0.24 * math.cos(a))], [0.012, 0.034], sh, n=6, seg=8)
    return dict(pitch=14)


# ------------------------------------------------------------------ cherished

@keepsake
def tolley_spade():  # Ansel Tolley's good spade. He dug a pond with it, by mistake.
    spade(T(-0.06, 0.1, 0.14) @ R(24) @ S(0.88), blade=mat('goodsteel', (0.62, 0.63, 0.62), 0.16, 1.0, vary=0.15, bump=0.06, edge=0.5), wood=oak(), neck_=brass(), w=0.38, h=0.95, shaft_=1.15)
    water = mat('pond', (0.02, 0.05, 0.045), 0.05, vary=0.1, bump=0.12, bump_scale=5, coat=1)
    lathe([(0.001, 0), (1, 0)], water, xf=T(0.05, 0, -0.78) @ S(1.08, 0.72, 1))
    for r in (0.34, 0.56):   # where it went in
        ring(r, 0.012, mat('ripple', (0.3, 0.42, 0.36), 0.1, vary=0, bump=0, coat=1), xf=T(-0.42, 0.0, -0.775) @ S(1, 0.66, 1), n=70, seg=8)
    pad = mat('pad', (0.12, 0.27, 0.07), 0.45, vary=0.3, bump=0.2)
    for x, y, r, a in ((0.66, -0.3, 0.24, 20), (0.34, -0.5, 0.18, 130), (0.86, 0.12, 0.17, 70)):
        t0 = math.radians(a)
        mesh([(0, 0, 0)] + [(r * math.cos(t0 + 0.3 + 5.7 * i / 30), r * math.sin(t0 + 0.3 + 5.7 * i / 30), 0) for i in range(31)], [(0, i + 1, i + 2) for i in range(30)], pad, solid=0.03, xf=T(x, y, -0.75))
    pet, eye = mat('lilyp', (0.9, 0.82, 0.76), 0.5, vary=0.05, bump=0, sss=0.4), mat('lilye', (0.95, 0.6, 0.1), 0.6, vary=0.1, bump=0.3, emit=(1, 0.5, 0.05), emit_k=0.8)
    for n, tilt, ln in ((9, 62, 0.2), (7, 30, 0.17)):
        for i in range(n):
            ball(ln * 0.55, pet, xf=T(0.68, -0.32, -0.7) @ R(i * 360 / n, 'Z') @ R(tilt) @ T(0, 0, ln * 0.6), sx=0.34, sy=0.5, seg=14)
    ball(0.05, eye, xf=T(0.68, -0.32, -0.6), seg=12)
    clods(22, lambda g, i: (0.05 + 1.14 * math.cos(2 * PI * i / 22), 0.8 * math.sin(2 * PI * i / 22), -0.78 + g.uniform(-0.03, 0.05)), 0.13, 31, (earth(), turf()))
    return dict(pitch=24, key=1.15)


@keepsake
def mason_chisel():  # He spelled it wrong and charged for the extra letter.
    r = rock()
    plate([(-0.92, -0.62), (0.9, -0.66), (0.96, 0.24), (-0.88, 0.3)], 0.22, r, bevel=0.04, xf=T(0, 0.14, -0.1) @ R(-4))
    k = mat('cutline2', (0.045, 0.045, 0.04), 0.95, vary=0, bump=0)
    f = T(0, 0.02, -0.1) @ R(-4)
    letters = {'R': [[(0, 0), (0, 1)], [(0, 1), (.5, .95), (.55, .72), (0, .5)], [(.15, .5), (.6, 0)]], 'E': [[(0, 0), (0, 1)], [(0, 1), (.5, 1)], [(0, .5), (.4, .5)], [(0, 0), (.5, 0)]],
               'S': [[(.5, .9), (.2, 1), (.02, .75), (.45, .4), (.4, .06), (0, .1)]], 'T': [[(.3, 0), (.3, 1)], [(0, 1), (.6, 1)]]}
    x = -0.76
    for i, ch in enumerate('RESST'):
        for path in letters[ch]:
            tube([(x + px * 0.36, 0, -0.36 + pz * 0.42) for px, pz in path], 0.026, k, n=max(2, 12 * (len(path) - 1)), seg=8, smooth=len(path) > 2, xf=f)
        x += 0.31
    # the pin: a small gold chisel laid across, with its catch
    xf = T(0.02, -0.2, 0.12) @ R(58) @ S(0.98)
    gd = gold()
    plate([(-0.13, -1.05), (0.13, -1.05), (0.075, -0.5), (0.075, 0.42), (-0.075, 0.42), (-0.075, -0.5)], 0.09, gd, bevel=0.02, xf=xf)
    lathe(curve_prof([(0.075, 0.4), (0.13, 0.46), (0.12, 0.8), (0.16, 0.92), (0.1, 0.99), (0.001, 1.0)], 24), oak(), xf=xf, seg=24)
    ring(0.1, 0.032, gd, xf=xf @ T(0, 0, 0.44))
    ball(0.075, mat('greenstone', (0.12, 0.5, 0.16), 0.08, vary=0.2, bump=0, coat=1, emit=(0.3, 1, 0.35), emit_k=0.5), xf=xf @ T(0, -0.07, 0.12), seg=20)
    g = rng(2)
    for i in range(9):
        box(0.07, 0.06, 0.05, r, xf=T(-0.8 + g.uniform(-.15, .5), -0.2, -0.92 + g.uniform(0, .1)) @ R(g.uniform(0, 90)), bevel=0.012)
    return dict(pitch=8)


@keepsake
def quiet_boots():  # Pell Dunnock's quiet boots. He liked it down there. Nobody asked him things.
    lt = mat('muffled', (0.17, 0.105, 0.06), 0.75, vary=0.45, bump=0.5, bump_scale=14)
    felt, mud, ms = cloth('sole', (0.2, 0.23, 0.13), bump=0.7), earth(), moss_()

    def one(xf, right):
        boot(lt, xf, top=0.5, r=0.3, foot=0.92, wide=0.29, sole=felt, heel=0.1, seed=3 if right else 7, wob=0.03)
        # rags tied round, so that they make no noise
        for z, r in ((-0.05, 0.3), (0.16, 0.31)):
            ring(1.0, 0.14, felt, xf=xf @ T(0, 0, z) @ R(6 if right else -5) @ S(r, r * 0.92, r), n=50, seg=10, wide=1.6, wob=0.04)
        g = rng(4 if right else 6)
        for i in range(16):
            x = g.uniform(-0.86, 0.26)
            ball(g.uniform(0.05, 0.1), mud if i % 3 else ms, xf=xf @ T(x, -0.24 - g.uniform(0, 0.05), -0.96 + g.uniform(0, 0.16)), sz=0.7, seg=12, bumps=0.15, seed=i)

    pair(one)
    # a root that has taken to one of them, with two leaves on it
    st = mat('sprout', (0.16, 0.3, 0.07), 0.6, vary=0.2, bump=0.1, emit=(0.4, 1, 0.3), emit_k=0.12)
    tube([(0.2, -0.3, 0.42), (0.24, -0.34, 0.62), (0.18, -0.34, 0.86)], [0.02, 0.018, 0.012], st, n=16, seg=8)
    for s, z in ((-1, 0.72), (1, 0.84)):
        ball(0.12, st, xf=T(0.19 + s * 0.12, -0.35, z) @ R(s * 58), sx=0.5, sy=0.16, seg=16)
    return dict(pitch=14)
