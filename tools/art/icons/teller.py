"""The Teller's pictures: what she does (straw, black, honey gold; bees where the Mourner has fire), her four keys and three cherished things.
The comment beside each is the line it has to show."""
from lib import *
from skills import PX, SPAN, X, Z, noise, over, picture, step

SKILLS, ICONS = {}, {}


def skill(n):
    def put(f):
        SKILLS[f'teller_{n}'] = f
        return f
    return put


def keepsake(f):
    ICONS[f.__name__] = f
    return f


# ------------------------------------------------------------------ what she is made of

def straw():
    return mat('straw', (0.66, 0.44, 0.16), 0.75, vary=0.4, scale=16, bump=0.7, bump_scale=42, sheen=0.2)


def honey(k=0.9):
    return mat(f'honey{k}', (0.8, 0.36, 0.02), 0.1, vary=0.25, bump=0.0, sss=0.4, coat=1.0, emit=(1.0, 0.46, 0.03), emit_k=k, ao=0.2)


def comb():
    return mat('comb', (0.72, 0.42, 0.1), 0.5, vary=0.25, bump=0.15, sss=0.4)


def black():
    return mat('black', (0.022, 0.018, 0.02), 0.45, vary=0.3, bump=0.15, sheen=0.5)


def bee(x, z, ang=0, k=1.0, y=-0.3, wings=26):
    """A bee from the side and a little above, flying towards `ang` (degrees, 0 to the right). About k long."""
    xf = T(x, y, z) @ R(-ang) @ S(k)
    amber = mat('beegold', (0.95, 0.5, 0.05), 0.55, vary=0.15, bump=0.4, bump_scale=30, sheen=0.6, emit=(1, 0.5, 0.04), emit_k=0.5, ao=0.2)
    dark = mat('beedark', (0.03, 0.02, 0.014), 0.4, vary=0.2, bump=0.2, sheen=0.4)
    for i, (px, r) in enumerate(((-0.42, 0.1), (-0.34, 0.165), (-0.235, 0.2), (-0.12, 0.205), (-0.02, 0.17))):     # the stripes
        ball(r, dark if i % 2 == 0 else amber, xf=xf @ T(px, 0, -0.02), sx=0.62, seg=24)
    ball(0.175, amber, xf=xf @ T(0.14, 0, 0.03), seg=24)
    ball(0.13, dark, xf=xf @ T(0.33, 0, 0), sx=0.9, seg=24)
    for s in (-1, 1):
        tube([(0.4, 0.05 * s, 0.07), (0.5, 0.07 * s, 0.16), (0.58, 0.09 * s, 0.13)], 0.016, dark, xf=xf, n=8, seg=6)
    w = mat('wing', (0.9, 0.8, 0.6), 0.25, vary=0.1, bump=0, emit=(1.0, 0.78, 0.42), emit_k=0.55, ao=0)
    for a, ln in ((wings, 0.62), (wings + 34, 0.46)):
        ol = [(0.0, 0.0), (0.09, 0.2), (0.13, 0.42), (0.06, 0.6), (-0.05, 0.6), (-0.1, 0.4), (-0.06, 0.16)]
        plate([(p * 1.1, q * ln / 0.6) for p, q in ol], 0.02, w, xf=xf @ T(0.1, -0.1, 0.12) @ R(-a), bevel=0.006, smooth_n=30)


def gold(d, k=1.0):
    """Density to light, like `fire` in skills.py but honey: never as red."""
    d = np.clip(d, 0, 1.4)
    hot = 1.1 + 4.2 * np.clip(d, 0, 1.2)[..., None] ** 3
    rgb = np.stack([1.35 * d ** 0.95, 0.8 * d ** 1.3, 0.14 * d ** 2.2], -1) * hot * k
    a = 1 - np.exp(-3.0 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def smoke(d, warm=0.0):
    d = np.clip(d, 0, 1)
    c = np.stack([0.34 + 0.5 * warm, 0.33 + 0.24 * warm, 0.32 + 0.02 * warm], -1) * (0.5 + 0.9 * d[..., None])
    a = 1 - np.exp(-2.6 * d)
    return np.concatenate([c * a[..., None], a[..., None]], -1)


def trail(pts, width=0.03, dashes=9.0, fade=1.0):
    """A dashed line of gold along a path: the way a bee has come. Brightest at its end."""
    p = smooth_path([(a, 0, b) for a, b in pts], 90)
    out = np.zeros_like(X)
    for i, (x, _, z) in enumerate(p):
        q = i / 89
        if (q * dashes) % 1 > 0.62:
            continue
        out = np.maximum(out, np.exp(-((X - x) ** 2 + (Z - z) ** 2) / (width * (0.6 + 0.5 * q)) ** 2) * (0.25 + 0.9 * q) * fade)
    return out


def specks(n, seed, pick, size=0.022):
    g, out = rng(seed), np.zeros_like(X)
    for _ in range(n):
        x, z, k = pick(g)
        out = np.maximum(out, np.exp(-((X - x) ** 2 + (Z - z) ** 2) / (size * g.uniform(0.6, 1.4)) ** 2) * k)
    return out


def key(m, xf=None, bow='ring', long=1.35, r=0.075, teeth=((0, 0.3), (0.16, 0.2), (0.3, 0.32)), bow_r=0.34, bow_t=0.075):
    """A key that stands on its bit: the bow is on top, at the origin; the teeth point to the right."""
    xf = xf if xf is not None else Matrix()
    if bow == 'ring':
        ring(bow_r, bow_t, m, xf=xf @ S(1, 1, 0.92) @ R(90, 'X'), n=60)
    elif bow == 'heart':
        for s in (-1, 1):
            ring(bow_r * 0.6, bow_t, m, xf=xf @ T(s * bow_r * 0.62, 0, 0.06) @ R(90, 'X'), n=44)
        ring(bow_r * 0.42, bow_t * 0.9, m, xf=xf @ T(0, 0, bow_r * 0.75) @ R(90, 'X'), n=40)
        tube([(0, 0, 0.04), (0, 0, -bow_r)], bow_t * 1.05, m, n=6, xf=xf)
    elif bow == 'cross':
        ring(bow_r, bow_t, m, xf=xf @ R(90, 'X'), n=60)
        tube([(0, 0, -bow_r), (0, 0, bow_r)], bow_t * 0.85, m, n=6, xf=xf)
        tube([(-bow_r, 0, 0), (bow_r, 0, 0)], bow_t * 0.85, m, n=6, xf=xf)
        for x, z in ((0, 1), (1, 0), (-1, 0)):
            ball(bow_t * 1.8, m, xf=xf @ T(x * bow_r * 1.1, 0, z * bow_r * 1.1), seg=20)
    top = -bow_r * 0.92
    tube([(0, 0, top), (0, 0, top - long)], [r * 1.15, r, r, r], m, n=16, seg=20, xf=xf)
    ring(r * 1.25, r * 0.42, m, xf=xf @ T(0, 0, top - 0.06), wide=1.2, n=36)
    ring(r * 1.15, r * 0.34, m, xf=xf @ T(0, 0, top - 0.2), n=36)
    foot = top - long
    for dz, w in teeth:
        box(w, r * 1.1, 0.115, m, xf=xf @ T(r * 0.7 + w / 2, 0, foot + 0.08 + dz), bevel=0.018)
    box(0.12, r * 1.0, teeth[-1][0] + 0.1, m, xf=xf @ T(r * 0.7 + 0.03, 0, foot + 0.08 + teeth[-1][0] / 2), bevel=0.012)


def skep(xf=None, k=1.0, door=True):
    """A hive of straw rope, coiled."""
    xf = (xf if xf is not None else Matrix()) @ S(k)
    st, tie = straw(), mat('bramble', (0.3, 0.15, 0.05), 0.7, vary=0.3, bump=0.3)
    n = 11
    for i in range(n):
        q = i / (n - 1)
        r = 0.8 * math.sqrt(max(0.0, 1 - (q * 0.985) ** 2.5)) + 0.03
        z = -0.78 + 1.5 * q
        ring(r, 0.086, st, xf=xf @ T(0, 0, z), n=80, seg=14, wob=0.012)
        for j in range(int(26 * r) + 4):      # what binds one round to the next
            a = 2 * PI * (j + 0.5 * (i % 2)) / (int(26 * r) + 4)
            if math.sin(a) < 0.35:
                ball(0.036, tie, xf=xf @ T((r + 0.062) * math.cos(a), (r + 0.062) * math.sin(a), z + 0.05) @ R(math.degrees(a) * 0 + 25), sx=0.5, sz=1.7, seg=8)
    lathe([(0.001, -0.84), (0.76, -0.84), (0.7, -0.3), (0.5, 0.35), (0.001, 0.66)], st, xf=xf, seg=40)
    if door:
        ball(0.2, mat('door', (0.01, 0.006, 0.004), 1.0, vary=0, bump=0, ao=0, emit=(1.0, 0.42, 0.04), emit_k=0.05), xf=xf @ T(0.04, -0.9, -0.6), sy=0.35, sz=0.95, seg=24)
        ring(0.2, 0.04, st, xf=xf @ T(0.04, -0.95, -0.6) @ R(90, 'X'), n=36)


# ------------------------------------------------------------------ what she does

@skill(0)
def tell():  # Knock with the key and say who. Bees go and see to it.
    key(iron(), T(-0.86, 0.1, -0.78) @ R(-128), bow_r=0.33, long=1.0, r=0.085)
    bee(0.95, 0.78, 38, 0.98)
    bee(0.98, -0.12, 8, 0.7)
    bee(0.1, 1.0, 62, 0.62)
    obj = picture()
    d = np.maximum.reduce([trail([(-0.1, -0.2), (0.25, 0.1), (0.62, 0.5)], 0.036), trail([(0.0, -0.32), (0.35, -0.34), (0.66, -0.2)], 0.03), trail([(-0.18, -0.08), (-0.12, 0.35), (0.02, 0.72)], 0.028)])
    r = np.hypot(X + 0.02, Z + 0.18)
    knock = np.exp(-((r - 0.3) / 0.03) ** 2) * step(0.0, 0.25, X + Z + 0.36) + 0.6 * np.exp(-((r - 0.46) / 0.024) ** 2) * step(0.05, 0.35, X + Z + 0.36)
    return over(obj, gold(np.maximum(d, knock * 0.75)))


@skill(1)
def smoke_():  # Smoke where you point. It slows them, and the bees go there first.
    tin, l = mat('tin', (0.4, 0.37, 0.33), 0.38, 0.95, vary=0.4, bump=0.3, edge=1.0), leather()
    xf = T(-0.42, 0, -0.62) @ R(-8)
    lathe([(0.001, -0.46), (0.42, -0.46), (0.44, -0.4), (0.42, 0.24), (0.45, 0.28), (0.4, 0.33), (0.24, 0.62), (0.13, 0.78)], tin, xf=xf, sharp=30)
    tube([(0, 0, 0.62), (0.05, 0, 0.84), (0.25, 0, 0.98)], [0.17, 0.13, 0.11], tin, xf=xf, n=16)
    for z in (-0.28, 0.12):
        ring(0.43, 0.022, brass(), xf=xf @ T(0, 0, z), n=60)
    plate([(-0.5, -0.4), (-0.9, -0.52), (-0.98, 0.44), (-0.5, 0.26)], 0.5, l, xf=xf, bevel=0.05)
    for z in (-0.25, 0.0, 0.22):
        tube([(-0.52, -0.27, z), (-0.92, -0.27, z + 0.03)], 0.018, black(), xf=xf, n=6)
    obj = picture()
    d = np.zeros_like(X)
    for cx, cz, r, k in ((0.0, 0.52, 0.24, 1.0), (0.3, 0.72, 0.34, 0.95), (0.72, 0.62, 0.44, 0.85), (0.5, 1.02, 0.36, 0.75), (1.02, 0.98, 0.34, 0.6), (0.98, 0.26, 0.3, 0.5)):
        e = np.hypot(X - cx, Z - cz) / r + (noise(X * 4.5, Z * 4.5, 12) - 0.5) * 0.9
        d = np.maximum(d, np.clip(1.15 - e, 0, 1) ** 0.8 * k)
    curl = 0.55 + 0.9 * noise(X * 7 + 3 * noise(X * 2, Z * 2, 4), Z * 7, 9)
    warm = np.exp(-((X + 0.08) ** 2 + (Z - 0.44) ** 2) / 0.1)
    glow = specks(9, 3, lambda g: (g.uniform(-0.1, 0.6), g.uniform(0.35, 0.8), g.uniform(0.5, 1.0)), 0.026)
    return over(gold(glow), over(obj, smoke(d * curl, warm)))


@skill(2)
def skep_():  # Set down a hive. It minds the place by itself for a while.
    skep(T(0, 0, -0.16), 1.06)
    area((0.05, -2.4, -1.4), (0, 0, -0.6), 0.9, 40, (1.0, 0.6, 0.15))
    bee(-0.98, 0.62, 152, 0.62)
    bee(1.02, 0.86, 20, 0.66)
    bee(0.86, -0.5, 200, 0.52, y=-1.1)
    obj = picture()
    return over(gold(np.maximum(trail([(-0.3, 1.0), (-0.6, 0.98), (-0.78, 0.76)], 0.026), trail([(0.42, 1.02), (0.6, 0.86), (0.78, 0.8)], 0.026))), obj)


@skill(3)
def honey_():  # Throw a comb. Whoever walks in it is not walking far.
    c, h, lit = comb(), honey(0.12), honey(0.5)
    q = 0.235
    cells = [(i, j) for j in range(-2, 3) for i in range(-2, 3)]
    tilt = T(-0.05, 0, 0.36) @ R(-14)
    g = rng(5)
    for i, j in cells:
        x, z = (i + 0.5 * (j % 2)) * q * 1.76, j * q * 1.53
        if x * x + z * z * 1.4 > 0.86:
            continue
        a = [math.radians(60 * k + 30) for k in range(6)]
        plate([(q * math.cos(t), q * math.sin(t)) for t in a], 0.3, c, xf=tilt @ T(x, 0, z), bevel=0.02, holes=[[(q * 0.76 * math.cos(t), q * 0.76 * math.sin(t)) for t in a]])
        plate([(q * 0.8 * math.cos(t), q * 0.8 * math.sin(t)) for t in a], 0.1, lit if g.random() < 0.35 else h, xf=tilt @ T(x, g.uniform(-0.1, 0.02), z), bevel=0.02)
    for x, z0, z1, w in ((-0.55, 0.1, -0.62, 0.075), (-0.18, -0.1, -0.98, 0.1), (0.22, -0.1, -0.7, 0.08), (0.55, 0.05, -0.42, 0.06)):
        tube([(x, -0.2, z0), (x + 0.01, -0.22, (z0 + z1) / 2), (x, -0.2, z1)], [w * 1.3, w * 0.62, w * 0.85], h, n=30)
        ball(w * 1.35, h, xf=T(x, -0.2, z1), sz=1.35, seg=20)
    lathe(curve_prof([(0.98, -1.16), (0.96, -1.09), (0.62, -1.03), (0.001, -1.0)], 20), h, wob=0.09, freq=4, sharp=180, squash=0.5)
    return picture(pitch=14)


@skill(4)
def ribbon():  # Tie one on. The swarm settles there, and moves house when it is done.
    b = mat('crape', (0.016, 0.014, 0.018), 0.38, vary=0.3, scale=18, bump=0.12, bump_scale=60, sheen=0.2)
    for s in (-1, 1):
        def loop(w, y0):
            p = smooth_path([(0, 0, 0.32), (0.42 * s, y0, 0.72), (0.98 * s, y0, 0.86), (1.12 * s, y0 * 0.5, 0.42), (0.7 * s, -y0, 0.12), (0, 0, 0.24)], 44)
            v = []
            for i, q in enumerate(p):
                k = w * (0.45 + 0.75 * math.sin(PI * i / 43))
                v += [(q[0], q[1] - 0.05, q[2] - k * 0.3), (q[0], q[1] + k, q[2] + k * 0.28)]
            mesh(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(43)], b, smooth=180, solid=0.03)
        loop(0.36, 0.22)
        p = smooth_path([(0.02 * s, -0.1, 0.24), (0.26 * s, -0.16, -0.2), (0.32 * s, -0.1, -0.66), (0.62 * s, -0.16, -1.12)], 40)
        v = []
        for i, q in enumerate(p):
            w = 0.1 + 0.12 * i / 39
            v += [(q[0] - w, q[1] + 0.05 * math.sin(i * 0.4), q[2]), (q[0] + w, q[1] - 0.05 * math.sin(i * 0.4), q[2] + (0.0 if i < 39 else 0.2))]
        mesh(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(39)], b, smooth=180, solid=0.03)
    ball(0.2, b, xf=T(0, -0.16, 0.28), sx=0.95, sz=1.1, bumps=0.06)
    bee(-0.5, 0.36, 24, 0.66, y=-0.6)
    bee(0.62, 0.62, 160, 0.6, y=-0.7)
    bee(0.1, -0.3, 80, 0.62, y=-0.6)
    bee(-0.62, -0.72, 48, 0.5, y=-0.5)
    obj = picture(rim=1.7, key=1.35)
    halo = np.exp(-(np.hypot(X, Z - 0.1) / 0.95) ** 4) * 0.2 * (0.6 + 0.7 * noise(X * 5, Z * 5, 8))
    dots = specks(22, 6, lambda g: (g.normal(0, 0.62), g.normal(0.05, 0.55), g.uniform(0.35, 0.95)), 0.026)
    return over(gold(dots), over(obj, gold(halo)))


@skill(5)
def queen():  # She comes down where you point, and so does everybody. All your Flame.
    bee(-0.02, 0.08, 90, 1.75, y=0, wings=62)
    # one more pair of wings on the other side, and what a queen has on her head
    w = mat('wing', (0.9, 0.8, 0.6), 0.25)
    for a, ln in ((-62, 0.62), (-96, 0.46)):
        ol = [(0.0, 0.0), (0.09, 0.2), (0.13, 0.42), (0.06, 0.6), (-0.05, 0.6), (-0.1, 0.4), (-0.06, 0.16)]
        plate([(p * 1.1, q * ln / 0.6) for p, q in ol], 0.02, w, xf=T(-0.02, 0, 0.08) @ R(-90) @ S(1.75) @ T(0.1, -0.1, -0.1) @ R(180 - a - 0), bevel=0.006, smooth_n=30)
    g = mat('crowngold', (1.0, 0.6, 0.14), 0.2, 1.0, vary=0.1, bump=0.05, edge=0.3, emit=(1, 0.5, 0.05), emit_k=0.35)
    lathe([(0.2, 0), (0.23, 0.02), (0.22, 0.09), (0.21, 0.1)], g, xf=T(-0.02, -0.05, 0.86), solid=0.03)
    for i in range(7):
        a = 2 * PI * i / 7
        tube([(0.21 * math.cos(a), 0.21 * math.sin(a), 0.08), (0.25 * math.cos(a), 0.25 * math.sin(a), 0.3)], [0.045, 0.012], g, xf=T(-0.02, -0.05, 0.86), n=6)
        ball(0.036, g, xf=T(-0.02 + 0.25 * math.cos(a), -0.05 + 0.25 * math.sin(a), 1.17), seg=12)
    obj = picture(pitch=16)
    cz = 0.02
    r, th = np.hypot(X, Z - cz), np.degrees(np.arctan2(Z - cz, X))
    d = np.zeros_like(X)
    for i in range(24):        # everybody comes: short strokes that point to her
        a, s = i * 15 + 4, (i * 0.618) % 1
        off = np.abs((th - a + 180) % 360 - 180) * PI / 180 * r
        r0 = 0.86 + 0.3 * s
        d = np.maximum(d, np.clip(1 - off / 0.03, 0, 1) ** 0.6 * step(r0 - 0.02, r0 + 0.05, r) * step(r0 + 0.34, r0 + 0.1, r) * (0.6 + 0.6 * s))
    swirl = np.clip(1 - np.abs(np.sin(np.radians(th * 1.5) + r * 5.2)) / 0.16, 0, 1) * np.exp(-((r - 0.86) / 0.3) ** 2) * 0.4 * noise(X * 5, Z * 5, 8)
    return over(obj, gold(np.maximum(np.maximum(d, swirl), 0.55 * np.exp(-(r / 0.62) ** 2))))


@skill(6)
def drift():  # Gone in a cloud of them, and back over there.
    hat(T(0.46, 0, 0.42) @ R(-16) @ S(0.86), veil=False)
    bee(-0.62, 0.02, 24, 0.62)
    bee(-0.22, -0.52, 30, 0.72, y=-0.6)
    bee(-1.02, -0.7, 28, 0.5)
    bee(0.52, -0.42, 40, 0.58)
    obj = picture()
    c, s = math.cos(math.radians(30)), math.sin(math.radians(30))
    u, v = X * c + (Z + 0.1) * s, -X * s + (Z + 0.1) * c
    q = np.clip((u + 1.5) / 2.1, 0, 1)
    band = np.clip(1 - np.abs(v + 0.12 + 0.1 * np.sin(u * 3)) / (0.12 + 0.42 * q), 0, 1) * step(0.0, 0.3, q) * step(1.0, 0.8, q)
    st = noise(u * 1.3, v * 11, 7, 3)
    dark = smoke(band * (0.35 + 0.6 * st) * 0.6)
    dark[..., :3] *= 0.35
    dots = specks(46, 12, lambda g: (lambda a: (a, (a + 1.0) * 0.55 - 0.72 + g.normal(0, 0.24), g.uniform(0.3, 1.0)))(g.uniform(-1.2, 0.7)), 0.026)
    return over(gold(np.maximum(dots, band ** 1.5 * st ** 3 * 1.1)), over(obj, dark))


def hat(xf, veil=True):
    """Her broad straw hat with its black band."""
    st = straw()
    prof = [(0.001, 0.52), (0.3, 0.5), (0.43, 0.4), (0.46, 0.1), (0.5, 0.02), (0.8, -0.05), (1.12, -0.16), (1.14, -0.19), (1.1, -0.19), (0.8, -0.1), (0.46, -0.04), (0.001, -0.02)]
    lathe(curve_prof(prof, 60), st, xf=xf, wob=0.02, sharp=70)
    for i in range(9):
        ring(0.55 + i * 0.066, 0.017, st, xf=xf @ T(0, 0, 0.022 - 0.0225 * i), n=90, seg=8, wob=0.05)
    for i in range(5):
        ring(0.462 - 0.004 * i, 0.016, st, xf=xf @ T(0, 0, 0.21 + 0.05 * i), n=70, seg=8)
    ring(0.475, 0.03, black(), xf=xf @ T(0, 0, 0.12), wide=3.2, n=70)
    if veil:
        net = mat('net', (0.05, 0.045, 0.05), 0.8, vary=0.2, bump=0, sheen=0.6)
        for i in range(26):
            a = 2 * PI * i / 26
            f = lambda q, k=1.0: ((0.98 - 0.32 * q ** 0.7 + 0.03 * math.sin(a * 5 + q * 6)) * math.cos(a), (0.98 - 0.32 * q ** 0.7) * math.sin(a), -0.18 - 0.98 * q)
            tube([f(0), f(0.33), f(0.66), f(1)], 0.0075, net, xf=xf, n=14, seg=5)
        for j in range(1, 10):
            q = j / 9
            ring(0.98 - 0.32 * q ** 0.7, 0.007 if j < 9 else 0.03, net, xf=xf @ T(0, 0, -0.18 - 0.98 * q), n=80, seg=6, wob=0.02)


# ------------------------------------------------------------------ her keys

def rust():
    return mat('rust', (0.26, 0.115, 0.05), 0.72, 0.4, vary=0.6, scale=9, bump=0.6, bump_scale=18, edge=0.9)


@keepsake
def back_door_key():  # Everybody knew which flowerpot.
    clay = mat('clay', (0.52, 0.2, 0.09), 0.8, vary=0.25, scale=5, bump=0.35, bump_scale=22)
    pot = T(-0.34, 0.25, -0.08) @ R(-24)
    lathe([(0.5, -0.82), (0.56, -0.82), (0.72, 0.36), (0.8, 0.36), (0.83, 0.66), (0.76, 0.66), (0.7, 0.4), (0.62, 0.2)], clay, xf=pot, sharp=25, lining=None)
    lathe([(0.001, 0.34), (0.4, 0.38), (0.7, 0.32)], mat('soil', (0.05, 0.03, 0.02), 0.95, vary=0.5, bump=0.9, bump_scale=16), xf=pot)
    green, pet = mat('leaf', (0.13, 0.2, 0.06), 0.6, vary=0.3), mat('geranium', (0.62, 0.05, 0.04), 0.6, vary=0.2, sss=0.2)
    for a, h in ((-24, 0.62), (6, 0.78), (30, 0.55)):
        x = 0.5 * math.sin(math.radians(a))
        tube([(0, 0, 0.36), (x * 0.4, 0, 0.36 + h * 0.6), (x, 0, 0.36 + h)], 0.03, green, xf=pot, n=14, seg=8)
        ball(0.2, green, xf=pot @ T(x * 0.5 - 0.12, -0.1, 0.36 + h * 0.42), sz=0.35, seg=16)
        for i in range(6):
            t = 2 * PI * i / 6
            ball(0.085, pet, xf=pot @ T(x + 0.1 * math.cos(t), -0.05, 0.38 + h + 0.08 * math.sin(t)), seg=12)
    key(rust(), T(0.92, -0.62, 0.02) @ R(-14) @ S(0.92), long=0.98)
    return dict(pitch=16)


@keepsake
def larder_key():  # The jam was counted. She let it be known.
    glass = mat('jar', (0.2, 0.012, 0.016), 0.07, vary=0.3, scale=3, bump=0, coat=1, emit=(0.8, 0.05, 0.02), emit_k=0.06, sss=0.2)
    xf = T(-0.4, 0.2, -0.36)
    lathe(curve_prof([(0.001, -0.72), (0.5, -0.72), (0.56, -0.62), (0.56, 0.24), (0.46, 0.4), (0.42, 0.52)], 40), glass, xf=xf, sharp=60)
    g = cloth('gingham', (0.6, 0.5, 0.36))
    robe([(0.7, 0.05, 0.05, 0), (0.68, 0.36, 0.36, 0), (0.56, 0.47, 0.47, 0), (0.3, 0.66, 0.66, 0)], g, xf=xf, pleats=14, amp=0.09, seed=4, nv=40)
    tube([(0.49 * math.cos(2 * PI * i / 30), 0.49 * math.sin(2 * PI * i / 30), 0.5) for i in range(31)], 0.028, mat('string', (0.62, 0.5, 0.3), 0.8), smooth=False, xf=xf)
    plate([(-0.3, -0.2), (0.3, -0.2), (0.3, 0.18), (-0.3, 0.18)], 0.03, paper(), xf=xf @ T(0, -0.57, -0.24), bevel=0.01)
    for i in range(6):         # counted
        x = -0.2 + 0.08 * i if i < 5 else 0
        tube([(x, -0.6, -0.34), (x + 0.01, -0.6, -0.14)] if i < 5 else [(-0.26, -0.605, -0.3), (0.16, -0.605, -0.18)], 0.014, ink(), xf=xf, n=4, seg=6)
    key(brass(), T(0.72, -0.5, 0.42) @ R(-12) @ S(0.98), bow='heart', long=1.12, r=0.07)
    return dict(pitch=14)


@keepsake
def church_key():  # Weighs what a church weighs.
    m = iron()
    key(m, T(-0.5, 0, 0.62) @ R(-34), bow='cross', long=1.42, r=0.13, bow_r=0.4, bow_t=0.085, teeth=((0, 0.42), (0.17, 0.26), (0.34, 0.42), (0.5, 0.3)))
    # the flagstone has given way under it
    st = mat('flag', (0.23, 0.22, 0.21), 0.9, vary=0.25, scale=4, bump=0.5, bump_scale=12)
    for a, b in (([(-0.2, -1.24), (0.42, -1.24), (0.5, -1.06), (-0.12, -1.0)], 0), ([(0.46, -1.24), (1.16, -1.24), (1.14, -0.98), (0.56, -1.07)], 0)):
        plate(a, 0.7, st, xf=T(0, 0.1, 0), bevel=0.02)
    return dict(pitch=10)


@keepsake
def spare_key():  # Nobody remembers what it is spare to.
    key(pewter(), T(-0.32, 0, 0.52) @ R(-20), long=1.24, r=0.075, teeth=((0, 0.22), (0.2, 0.3)))
    s = mat('twine', (0.6, 0.47, 0.28), 0.85, bump=0.6, bump_scale=40)
    tube([(-0.36, -0.1, 0.78), (-0.1, -0.2, 1.02), (0.34, -0.2, 0.94), (0.52, -0.2, 0.66)], 0.026, s, n=40)
    tube([(-0.3, 0.1, 0.8), (-0.0, 0.0, 0.92), (0.36, -0.1, 0.84), (0.54, -0.2, 0.66)], 0.026, s, n=40)
    p = T(0.62, -0.2, 0.1) @ R(10)
    plate([(-0.3, -0.6), (0.3, -0.6), (0.3, 0.42), (0.14, 0.62), (-0.14, 0.62), (-0.3, 0.42)], 0.035, paper(), xf=p, bevel=0.012, holes=[[(0.05 * math.cos(t), 0.48 + 0.05 * math.sin(t)) for t in np.linspace(0, 2 * PI, 14)[:-1]]])
    # once there was a word on it
    fade = mat('fade', (0.4, 0.3, 0.19), 0.9, vary=0.3, bump=0)
    tube([(-0.2, -0.03, 0.12), (-0.12, -0.03, 0.18), (-0.06, -0.03, 0.08), (0.0, -0.03, 0.16), (0.06, -0.03, 0.1)], 0.013, fade, xf=p, n=30, seg=6)
    d = ink()
    tube([(-0.09, -0.035, -0.12), (-0.02, -0.035, -0.02), (0.09, -0.035, -0.08), (0.05, -0.035, -0.2), (0.0, -0.035, -0.28)], 0.022, d, xf=p, n=30, seg=8)
    ball(0.034, d, xf=p @ T(0, -0.03, -0.4), seg=12)
    return dict(pitch=12)


# ------------------------------------------------------------------ cherished

@keepsake
def fenn_key():  # Knock three times, she said, and wipe your feet.
    wood = mat('doorwood', (0.09, 0.13, 0.12), 0.6, vary=0.35, scale=4, bump=0.4, bump_scale=14)
    for i in range(3):
        box(0.5, 0.12, 1.9, wood, xf=T(-0.62 + 0.52 * i, 0.35, 0), bevel=0.03)
    m = brass()
    plate([(-0.26, -0.5), (0.26, -0.5), (0.3, 0), (0.2, 0.5), (0, 0.64), (-0.2, 0.5), (-0.3, 0)], 0.05, m, xf=T(-0.34, 0.24, 0.0), bevel=0.02, smooth_n=60)
    lit = ember(9.0, 'keyhole', (1.0, 0.5, 0.1))
    ball(0.1, lit, xf=T(-0.34, 0.2, 0.12), sy=0.3, seg=20)
    plate([(-0.05, 0.08), (0.05, 0.08), (0.1, -0.24), (-0.1, -0.24)], 0.06, lit, xf=T(-0.34, 0.2, 0.02), bevel=0.01)
    point((-0.34, -0.3, 0.05), 26, r=0.15)
    key(mat('fenn', (0.85, 0.5, 0.16), 0.24, 1.0, vary=0.2, bump=0.1, edge=0.5), T(0.66, -0.55, 0.6) @ R(-16) @ S(1.04), bow='heart', long=1.2, r=0.08)
    ball(0.055, lit, xf=T(0.63, -0.6, 0.72), seg=16)
    bee(-0.72, 0.72, 200, 0.5, y=-0.3)
    return dict(pitch=10)


@keepsake
def straw_bonnet():  # Stung once in sixty years, and he apologised.
    hat(T(0, 0, 0.42) @ R(-7), veil=True)
    ball(0.2, ember(3.4, 'inside', (1.0, 0.46, 0.08)), xf=T(0, 0.1, -0.2), sz=1.2, seg=20)
    point((0, 0, -0.2), 22, r=0.2)
    bee(0.6, 0.62, 160, 0.56, y=-1.0)
    return dict(pitch=15)


@keepsake
def honey_spoon():  # She said it was for her chest. It was not for her chest.
    g = mat('ringgold', (0.95, 0.56, 0.18), 0.2, 1.0, vary=0.12, bump=0.06, edge=0.3)
    ring(0.7, 0.085, g, xf=T(0, 0, -0.32) @ R(90, 'X') @ R(12, 'Y'), wide=1.5)
    # six little cells for a stone, and what has run out of them
    h, lit = honey(0.35), honey(1.6)
    for i in range(7):
        a = 2 * PI * i / 6 + PI / 6
        x, z = (0, 0) if i == 6 else (0.27 * math.cos(a), 0.27 * math.sin(a))
        hexa = lambda r: [(r * math.cos(math.radians(60 * k)), r * math.sin(math.radians(60 * k))) for k in range(6)]
        plate(hexa(0.165), 0.2, g, xf=T(x, -0.12, 0.6 + z), bevel=0.018, holes=[hexa(0.12)])
        plate(hexa(0.13), 0.14, lit if i == 6 else h, xf=T(x, -0.15, 0.6 + z), bevel=0.03)
    tube([(0.2, -0.3, 0.42), (0.23, -0.33, 0.16), (0.22, -0.32, -0.1)], [0.075, 0.04, 0.05], h, n=24)
    ball(0.08, h, xf=T(0.22, -0.32, -0.12), sz=1.4, seg=18)
    tube([(-0.12, -0.3, 0.36), (-0.13, -0.32, 0.2)], [0.055, 0.045], h, n=12)
    ball(0.05, h, xf=T(-0.13, -0.32, 0.17), sz=1.3, seg=14)
    return dict(pitch=14)
