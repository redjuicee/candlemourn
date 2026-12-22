"""The seven skills and the heal. Things you do rather than things you own, so each is mostly fire:
a small rendered object with flame painted in numpy behind and in front of it."""
from scipy.ndimage import map_coordinates

from keepsakes import bell, cage, roof
from lib import *

SKILLS = {}
PX, SPAN = 448, 2.9
Z, X = np.mgrid[0:PX, 0:PX]
X = ((X + 0.5) / PX - 0.5) * SPAN
Z = (0.5 - (Z + 0.5) / PX) * SPAN


def skill(f):
    SKILLS[f.__name__] = f
    return f


def noise(x, y, seed, octaves=4):
    """Smooth noise, 0 to 1."""
    out, amp, tot = 0, 1, 0
    for o in range(octaves):
        g = np.random.default_rng(seed + o).random((64, 64))
        out = out + amp * map_coordinates(g, [np.mod(y * 2 ** o + 100, 64), np.mod(x * 2 ** o + 100, 64)], order=3, mode='grid-wrap')
        tot += amp
        amp *= 0.5
    return np.clip(out / tot, 0, 1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fire(d, k=1.0):
    """Density to light: thin fire is deep orange, thick fire goes to pale yellow."""
    d = np.clip(d, 0, 1.4)
    hot = 1.15 + 5.5 * np.clip(d, 0, 1.2)[..., None] ** 3.5
    rgb = np.stack([1.5 * d ** 0.9, 0.62 * d ** 1.5, 0.19 * d ** 2.6], -1) * hot * k
    a = 1 - np.exp(-3.2 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def over(top, under):
    return top + under * (1 - np.clip(top[..., 3:4], 0, 1))


def burn(mask, height=0.5, seed=0, n=36, sway=0.09):
    """Flames standing up from a shape."""
    out = mask.copy()
    wob = noise(X * 3.2, Z * 2.0, seed) - 0.5
    lick = noise(X * 5.5 + 9, Z * 0.7, seed + 9, 3)
    for i in range(1, n):
        s = i / n
        dz = s * height / SPAN * PX
        dx = (wob * sway * 6 * s) / SPAN * PX
        yy, xx = np.mgrid[0:PX, 0:PX].astype(float)
        m = map_coordinates(mask, [yy + dz, xx + dx], order=1, mode='constant')
        out = np.maximum(out, m * np.clip(1.15 - s / np.clip(lick * 1.5 - 0.05, 0.08, 1.2), 0, 1))
    return out


def fill(poly, soft=0.012):
    from PIL import ImageDraw
    q = 3
    im = Image.new('L', (PX * q, PX * q), 0)
    ImageDraw.Draw(im).polygon([((x / SPAN + 0.5) * PX * q, (0.5 - z / SPAN) * PX * q) for x, z in poly], fill=255)
    a = np.asarray(im.resize((PX, PX), Image.BOX), float) / 255
    return gaussian_filter(a, soft / SPAN * PX) if soft else a


def picture(samples=64, **k):
    light_rig(k.pop('key', 1.0), k.pop('rim', 1.0), k.pop('fill', 1.0))
    return shoot(px=PX, samples=samples, span=SPAN, **k)


EMPTY = np.zeros((PX, PX, 4))


@skill
def reap():  # Two wide swings and a heavy one.
    cx, cz, R0 = -0.12, -0.38, 1.12
    st = steel()
    arc = lambda r, t: (cx + r * math.cos(t), cz + r * math.sin(t))
    ts = np.linspace(math.radians(62), math.radians(-24), 40)
    out = [arc(R0, t) for t in ts]
    inn = [arc(R0 - 0.34 * math.sin(PI * min(0.3 + 0.7 * i / 39, 1)) ** 0.8, t) for i, t in enumerate(ts)]
    plate(out + inn[::-1], 0.09, st, bevel=0.03)
    a, b = arc(0.98, math.radians(52)), (-0.62, -1.16)
    tube([(b[0], 0.05, b[1]), (a[0], 0.05, a[1])], 0.062, oak(), n=20)
    ring(0.085, 0.035, iron(), xf=T(a[0] - 0.07, 0.05, a[1] - 0.1) @ R(37), wide=2.2)
    obj = picture()
    th = np.degrees(np.arctan2(Z - cz, X - cx))
    th = np.where(th < -60, th + 360, th)
    r = np.hypot(X - cx, Z - cz)
    along = np.clip((th - 48) / (232 - 48), 0, 1)       # 0 at the blade, 1 at the tail
    w = 0.52 * (1 - along) ** 0.8 + 0.02
    streak = noise(r * 9, th * 0.018, 5, 4)
    inside = np.clip((R0 + 0.02 - r) / w, 0, 1.5)
    d = step(R0 + 0.035, R0 - 0.02, r) * np.clip(1 - inside, 0, 1) ** 1.15 * (0.45 + 1.15 * streak)
    d = d * step(30, 58, th) * step(1.0, 0.75, along) * 1.35
    edge = np.exp(-((r - R0 + 0.03) / 0.03) ** 2) * step(20, 60, th) * (1 - along) ** 0.6
    return over(obj, fire(np.clip(d + edge * 0.9, 0, 1.3)))


@skill
def lance():  # A bolt of fire that goes through whoever is in the way.
    c, s = math.cos(math.radians(42)), math.sin(math.radians(42))
    u, v = X * c + Z * s, -X * s + Z * c
    tip = 1.32
    q = np.clip((tip - u) / 2.75, 0, 1)
    w = 0.33 * np.clip(q / 0.2, 0, 1) ** 0.75 * (1 - q) ** 0.75
    warp = (noise(u * 2.4, v * 5, 3) - 0.5) * 0.28 * q
    w = np.where(w < 0.035, 0, w)
    body = np.clip(1 - np.abs(v + warp) / np.maximum(w, 1e-3), 0, 1) * (q > 0) * (q < 1)
    st = noise(u * 1.6, v * 15, 21, 3)
    d = body ** 0.7 * (0.55 + 0.95 * st) * (1 - q ** 3)
    d = np.maximum(d, 1.3 * np.clip(1 - np.abs(v) / np.maximum(0.13 * np.clip(q / 0.12, 0, 1) ** 0.8 * (1 - q) ** 1.4, 1e-3), 0, 1) * (q > 0) * (q < 0.6))
    back, front = EMPTY, EMPTY
    for uc, h, k in ((0.42, 0.62, 1.0), (-0.32, 0.46, 0.6)):       # what it went through
        e = np.hypot((u - uc - 0.02) / 0.24, v / h)
        rim = np.exp(-((e - 1) / 0.075) ** 2) * k * (0.55 + 0.8 * noise(u * 5, v * 5, 33))
        far = u < uc
        front = front + fire(rim * ~far)
        back = back + fire(rim * far * 0.8)
    g = rng(4)
    sp = np.zeros_like(X)
    for _ in range(16):
        a, b = g.uniform(-1.0, 0.9), g.normal(0, 0.36)
        sp = np.maximum(sp, np.exp(-(((u - a) / 0.05) ** 2 + ((v - b) / 0.017) ** 2)) * g.uniform(0.5, 1.1))
    return over(front, over(fire(np.maximum(d, sp)), back))


def sole(cx, cz, ang, k, mirror=1):
    p = smooth_path([(0.0, 0.98), (0.2, 0.9), (0.3, 0.62), (0.26, 0.3), (0.16, 0.08), (-0.17, 0.08), (-0.2, 0.3), (-0.27, 0.6), (-0.2, 0.88), (0, 0.98)], 80)
    h = smooth_path([(-0.17, -0.06), (0.16, -0.06), (0.21, -0.3), (0.12, -0.5), (0, -0.54), (-0.13, -0.5), (-0.21, -0.3), (-0.17, -0.06)], 50)
    a = math.radians(ang)
    f = lambda q: [(cx + k * (mirror * x * math.cos(a) + (z - .2) * math.sin(a)), cz + k * (-mirror * x * math.sin(a) + (z - .2) * math.cos(a))) for x, z in q]
    return np.maximum(fill(f(p)), fill(f(h)))


@skill
def wickstep():  # Step through them and leave the floor alight behind you.
    a, b = sole(-0.52, -0.5, 24, 0.92), sole(0.48, 0.12, 24, 1.0, -1)
    out = []
    for m, k, hgt, sd in ((a, 0.72, 0.42, 3), (b, 1.12, 0.62, 8)):
        inner = gaussian_filter(m, 9)
        rim = np.clip(m - inner * 0.62, 0, 1) * 1.7
        body = m * (0.42 + 0.5 * noise(X * 6, Z * 6, sd))
        out.append((np.maximum(rim, body) * k, burn(m, hgt, sd) * (1 - m) * 0.62 * k))
    d = np.maximum(np.maximum(out[0][0], out[1][0]), np.maximum(out[0][1], out[1][1]))
    # the line it leaves
    c, s = math.cos(math.radians(32)), math.sin(math.radians(32))
    u, v = X * c + Z * s, -X * s + Z * c
    line = np.exp(-((v + 0.12 + 0.05 * np.sin(u * 5)) / 0.05) ** 2) * step(-1.5, -0.9, u) * step(0.35, -0.1, u) * 0.55
    return fire(np.maximum(d, line * (0.4 + noise(X * 7, Z * 7, 2))))


@skill
def censer():  # Hold to swing the lantern round on its chain.
    cx, cz, rx, rz = 0.0, -0.1, 1.12, 0.62
    a0 = math.radians(-52)
    lx, lz = cx + rx * math.cos(a0), cz + rz * math.sin(a0)
    m = iron()
    tilt = T(lx, -0.5, lz) @ R(-38) @ S(0.86)
    p = pane_mat('cp', (1.0, 0.4, 0.09), 3.2, lx - 0.08, lz - 0.05, 0.6, clear=0.0, streak=0.2)
    before = set(bpy.data.objects)
    cage(m, 0.3, -0.5, 0.22, 0.055, p)
    roof(m, 0.3, 0.24, 0.28)
    for o in set(bpy.data.objects) - before:
        o.matrix_world = tilt @ o.matrix_world
    top = tilt @ Vector((0, 0, 0.7))
    chain((-0.42, 0.1, 0.98), tuple(top), steel(), links=8, r=0.085, t=0.03)
    ring(0.13, 0.04, steel(), xf=T(-0.48, 0.1, 1.05) @ R(90, 'X'), n=36)
    obj = picture()
    q = np.hypot((X - cx) / rx, (Z - cz) / rz)
    ph = np.degrees(np.arctan2((Z - cz) / rz, (X - cx) / rx))
    along = np.mod(-52 - ph, 360) / 360           # runs back round the circle from the lantern
    width = 0.3 * (1 - along) ** 0.7 + 0.03
    st = noise(q * 11, along * 7, 14)
    d = np.clip(1 - np.abs(q - 1 + 0.05 * (st - 0.5)) / width, 0, 1) ** 1.2 * (0.45 + 1.1 * st) * (1 - along) ** 0.55
    d = np.maximum(d, np.exp(-((q - 1) / 0.035) ** 2) * (1 - along) ** 0.7)
    return over(obj, fire(d))


@skill
def snuff():  # One blow from above.
    m = iron()
    tube([(0, 0, 0.7), (0, 0, 1.36)], 0.075, m, n=8)
    lathe(curve_prof([(0.02, 0.92), (0.13, 0.86), (0.3, 0.5), (0.48, 0.1), (0.78, -0.36)], 30), m, solid=0.05, lining=void())
    ring(0.78, 0.065, m, xf=T(0, 0, -0.36))
    ring(0.42, 0.035, m, xf=T(0, 0, 0.24))
    ball(0.13, m, xf=T(0, 0, 0.92))
    area((0, -2.2, -1.6), (0, 0, -0.2), 1.6, 90, (1.0, 0.4, 0.1))
    obj = picture(pitch=10)
    r = np.hypot(X / 1.0, (Z + 0.62) / 0.3)
    th = np.arctan2((Z + 0.62) / 0.3, X)
    n1 = noise(th * 5, r * 1.2, 6)
    # flattened flame bursting out all round under the lip
    out = np.clip((1.38 * (0.72 + 0.5 * n1) - r) / 0.7, 0, 1)
    d = np.maximum(out ** 0.8 * (0.35 + 0.9 * noise(th * 11, r * 2, 40)), 1.2 * np.exp(-((r - 0.62) / 0.16) ** 2))
    d = d * step(-0.22, -0.42, Z)
    spurt = np.zeros_like(X)
    for a, L, w in ((158, 1.0, .1), (172, 1.2, .09), (22, 1.0, .1), (8, 1.2, .09), (196, 1.1, .08), (-16, 1.1, .08), (228, .85, .08), (-48, .85, .08), (270, .62, .1)):
        a = math.radians(a)
        u = X * math.cos(a) + (Z + 0.55) * math.sin(a)
        v = -X * math.sin(a) + (Z + 0.55) * math.cos(a)
        q = np.clip((u - 0.3) / (L + 0.1), 0, 1)
        spurt = np.maximum(spurt, np.clip(1 - np.abs(v) / (w * (1 - q) * np.clip(q * 6, 0, 1) + 1e-3), 0, 1) * (1.15 - q) * (q > 0) * (q < 0.97))
    return over(obj, fire(np.maximum(d * 0.95, spurt)))


@skill
def vigil():  # Plant a candle.
    candle(1.32, 0.26, xf=T(0, 0, -0.95), seed=5, drips=7)
    lathe(curve_prof([(0.26, -0.86), (0.4, -0.93), (0.52, -0.97), (0.5, -1.0), (0.001, -1.0)], 16), wax(), wob=0.08, sharp=60)
    flame(0.78, xf=T(0.02, 0, 0.42), light=70, k=8)
    area((0, -2.5, -1.6), (0, 0, -0.5), 2.0, 60, (1.0, 0.42, 0.12))
    obj = picture(pitch=14, center=(0, 0, 0.06))
    out = []
    for rx, rz, cz, k, h in ((1.26, 0.36, -0.92, 1.0, 0.36),):
        q = np.hypot(X / rx, (Z - cz) / rz)
        rim = np.exp(-((q - 1) / 0.055) ** 2)
        for part in (Z >= cz, Z < cz):
            f = burn(rim * part, h, 17) * (0.6 + 0.6 * noise(X * 6, Z * 4, 5))
            out.append(fire(f * k * (0.8 if part[0, 0] else 1.05)))
        floor = np.clip(1 - q, 0, 1) ** 0.6 * 0.2
    return over(out[1], over(obj, over(out[0], fire(floor))))


@skill
def dawnfall():  # All your Flame at once.
    m = mat('black', (0.02, 0.018, 0.018), 0.5, 0.5, bump=0.2)
    before = set(bpy.data.objects)
    cage(m, 0.24, -0.46, 0.16, 0.06, pane_mat('dp', (1, 0.62, 0.3), 9, 0, -0.5, 0.6, clear=0, streak=0.05), yaw=0)
    roof(m, 0.24, 0.18, 0.22, yaw=0)
    ring(0.12, 0.035, m, xf=T(0, 0, 0.6) @ R(90, 'X'), n=36)
    for o in set(bpy.data.objects) - before:
        o.matrix_world = T(0, 0, -0.42) @ S(1.1) @ o.matrix_world
    obj = picture(pitch=0, key=0.3, rim=0.5, fill=0.3)
    cz = -0.55
    r, th = np.hypot(X, Z - cz), np.degrees(np.arctan2(Z - cz, X))
    up = step(-6, 3, th) * step(186, 177, th)
    d = 1.25 * np.exp(-(r / 0.5) ** 4) * (Z > cz - 0.03)
    for i in range(13):
        a = 4 + i * 172 / 12
        L = (1.75 if i % 2 == 0 else 1.2) + (0.12 if i == 6 else 0)
        wdeg = 6.2 if i % 2 == 0 else 4.2
        ray = np.clip(1 - np.abs(th - a) / (wdeg * np.clip(1 - r / L, 0, 1) + 1e-3), 0, 1) ** 0.6
        d = np.maximum(d, ray * np.clip(1.25 - 0.72 * r / L, 0, 1.2) * (r < L))
    d = np.maximum(d, 0.62 * np.exp(-((r - 0.86) / 0.07) ** 2) * up * (0.5 + noise(X * 6, Z * 6, 3)))
    # the ground it breaks over
    d = np.maximum(d, np.exp(-((Z - cz + 0.36) / (0.05 * np.clip(1.35 - np.abs(X), 0.01, 1) + 0.004)) ** 2) * 1.1 * (np.abs(X) < 1.33))
    d = np.maximum(d, step(-0.38, -0.3, Z - cz) * step(0.02, -0.08, Z - cz) * np.clip(1 - np.abs(X) / 1.25, 0, 1) ** 1.4 * 0.75)
    return over(obj, fire(d))


@skill
def chrism():  # Oil for the hands. Heals you.
    gl = pane_mat('phial', (1.0, 0.5, 0.12), 2.2, 0.12, 0.3, 0.75, clear=0.05, streak=0.2)
    xf = T(0.22, 0, 0.34) @ R(-128) @ S(0.96)
    lathe(curve_prof([(0.001, -0.72), (0.4, -0.7), (0.52, -0.42), (0.46, -0.02), (0.22, 0.2), (0.17, 0.44)], 50), gl, xf=xf, sharp=60)
    b = pewter()
    ring(0.18, 0.045, b, xf=xf @ T(0, 0, 0.44))
    ring(0.2, 0.035, b, xf=xf @ T(0, 0, 0.2))
    for a in range(0, 180, 60):   # a net of wire, so that it survives being dropped
        pts = [(math.cos(t) * r * 1.02, 0, z) for r, z, t in ((0.2, 0.2, 0), (0.46, -0.02, 0), (0.52, -0.42, 0), (0.4, -0.7, 0), (0.05, -0.74, 0), (0.4, -0.7, PI), (0.52, -0.42, PI), (0.46, -0.02, PI), (0.2, 0.2, PI))]
        tube(pts, 0.022, b, xf=xf @ R(a + 15, 'Z'), n=70, seg=8)
    oil = mat('oildrop', (0.9, 0.5, 0.12), 0.08, vary=0, bump=0, sss=0.4, coat=1, emit=(1, 0.5, 0.1), emit_k=1.7, ao=0)
    lip = xf @ Vector((0.05, 0, 0.5))
    drop = curve_prof([(0.001, 0.62), (0.035, 0.46), (0.12, 0.22), (0.25, -0.02), (0.27, -0.18), (0.18, -0.34), (0.001, -0.4)], 40)
    lathe(drop, oil, xf=T(lip.x - 0.0, -0.15, -0.72) @ S(1.12), sharp=180)
    tube([tuple(lip), (lip.x - 0.03, -0.1, lip.z - 0.14)], [0.12, 0.05], oil, n=8)
    st = wax()
    ball(0.17, st, xf=T(0.72, -0.2, -0.92), sz=0.8, bumps=0.05)
    lathe([(0.13, 0), (0.15, 0.16), (0.001, 0.17)], oak(), xf=T(0.72, -0.2, -0.86) @ R(12))
    return picture(pitch=6)
