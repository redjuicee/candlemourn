"""The Sin-Eater's pictures: seven skills, five sticks and four cherished things. Bread, a maple bowl and a blackthorn, and what
goes into the bowl: sour plum and soot, never fire. Skills are named eater_0 .. eater_6 by their place on the bar."""
from keepsakes import RX, band, buttons, coat, hanger_peg
from lib import *
from skills import EMPTY, X, Z, fill, noise, over, picture, step
from wearables import glove, seams

SKILLS = {}
KEEPSAKES = {}


def skill(f):
    SKILLS[f.__name__] = f
    return f


def keepsake(f):
    KEEPSAKES[f.__name__] = f
    return f


def sour(d, k=1.0):
    """Density to light, as `fire` in skills.py: thin is dark plum, thick is the pale of old pewter."""
    d = np.clip(d, 0, 1.4)
    hot = 0.8 + 1.5 * np.clip(d, 0, 1.2)[..., None] ** 3
    rgb = np.stack([0.60 * d ** 1.0, 0.36 * d ** 2.3, 0.44 * d ** 1.25], -1) * hot * k
    a = 1 - np.exp(-2.8 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def soot(d):
    d = np.clip(d, 0, 1)
    return np.concatenate([np.stack([0.014 * d, 0.009 * d, 0.014 * d], -1), d[..., None]], -1)


def motes(spots):
    """Sins: small round darks with a sour edge."""
    out = EMPTY
    for x, z, r in spots:
        e = np.hypot(X - x, Z - z) / r
        out = over(over(soot(step(1.0, 0.8, e)), sour(np.exp(-((e - 1.0) / 0.42) ** 2) * 0.78)), out)
    return out


def arc_(cx, cz, r, a0, a1, w, flat=1.0, seed=3):
    """A sweep that is thin where it begins and thick where it ends."""
    th, e = np.degrees(np.arctan2((Z - cz) / flat, X - cx)), np.hypot(X - cx, (Z - cz) / flat)
    t = np.mod(th - a0, 360) / (a1 - a0) if a1 > a0 else np.mod(a0 - th, 360) / (a0 - a1)
    on = (t <= 1) * step(0, 0.12, t) * step(1.0, 0.96, t)
    return np.exp(-((e - r) / (w * (0.25 + 0.95 * np.clip(t, 0, 1)))) ** 2) * on * (0.3 + 0.95 * np.clip(t, 0, 1)) * (0.65 + 0.6 * noise(X * 4, Z * 4, seed))


thorn = lambda: mat('blackthorn', (0.085, 0.036, 0.026), 0.34, vary=0.5, bump=0.6, bump_scale=8, coat=0.35)
maple = lambda: mat('maple', (0.52, 0.27, 0.095), 0.45, vary=0.3, scale=7, bump=0.2, bump_scale=20)
crust = lambda: mat('crust', (0.46, 0.2, 0.06), 0.6, vary=0.45, bump=0.6, bump_scale=9)
crumb = lambda: mat('crumb', (0.86, 0.68, 0.42), 0.85, vary=0.18, scale=14, bump=1.1, bump_scale=22)
burnt = lambda: mat('burnt', (0.028, 0.017, 0.024), 0.42, vary=0.6, bump=0.8, bump_scale=8, coat=0.2)
tweed = lambda: cloth('tweed', (0.2, 0.23, 0.29), bump=1.0, bump_scale=30)
soots = lambda: cloth('sootcloth', (0.07, 0.07, 0.09), bump=0.8)
plum = lambda: cloth('plum', (0.27, 0.018, 0.17), bump=0.5)
white = lambda: cloth('tablelinen', (0.72, 0.7, 0.66), bump=0.4)


def stick(foot=(-0.62, -1.15), head=(0.5, 0.86), r=0.085, knob=1.0, y=0.0):
    """A blackthorn with its knuckles and the root for a head."""
    m, g = thorn(), rng(4)
    a, b = Vector((foot[0], y, foot[1])), Vector((head[0], y, head[1]))
    d = b - a
    n = Vector((-d.z, 0, d.x)).normalized()
    p = [a + d * t + n * 0.028 * math.sin(t * 13 + 1) for t in np.linspace(0, 1, 9)]
    tube([tuple(q) for q in p], [r * 0.72, r * 0.8, r * 0.9, r * 0.86, r, r * 0.95, r * 1.08, r, r * 1.1], m, n=80, seg=20)
    for i, t in enumerate((0.16, 0.3, 0.42, 0.56, 0.68, 0.8, 0.9)):
        s = 1 if i % 2 else -1
        c = a + d * t + n * s * r * 0.8 + Vector((0, -0.03 * (i % 3), 0))
        tube([tuple(c - n * s * r * 0.5), tuple(c + n * s * r * 0.45 + d.normalized() * 0.03), tuple(c + n * s * r * 0.8 + d.normalized() * 0.05)], [r * 0.52, r * 0.42, r * 0.16], m, n=14, seg=12)
    for dx, dz, k in ((0.02, 0.06, 0.2), (0.13, 0.14, 0.12), (-0.12, 0.02, 0.11), (0.0, 0.2, 0.11), (0.1, -0.02, 0.1)):
        ball(k * knob, m, xf=T(b.x + dx * knob, y - 0.02, b.z + dz * knob), bumps=0.05, seed=int(g.integers(99)))


def bowl(xf, k=1.0, full=True):
    m = maple()
    lathe(curve_prof([(0.001, 0.0), (0.3, 0.0), (0.34, 0.05), (0.62, 0.16), (0.84, 0.4), (0.9, 0.58), (0.88, 0.62), (0.82, 0.58), (0.72, 0.36), (0.45, 0.17), (0.001, 0.12)], 70), m, xf=xf @ S(k), wob=0.012)
    ring(0.835, 0.018, iron(), xf=xf @ S(k) @ T(0, 0, 0.37), wide=1.6)
    if full:
        lathe([(0.001, 0.0), (0.79, 0.0)], mat('broth', (0.03, 0.008, 0.02), 0.12, vary=0.3, bump=0.1, coat=0.6, emit=(0.5, 0.02, 0.3), emit_k=0.05), xf=xf @ S(k) @ T(0, 0, 0.5))


def bread(xf, k=1.0, m=None, cut=None, seed=3):
    """A round loaf with a cross in it."""
    m = m or crust()
    ball(0.6 * k, m, xf=xf, sx=1.15, sy=1.05, sz=0.7, bumps=0.045, seed=seed, seg=48)
    for s in (1, -1):
        tube([(-0.4 * k * s, -0.36 * k, 0.24 * k), (-0.16 * k * s, -0.16 * k, 0.375 * k), (0.06 * k * s, 0.05 * k, 0.405 * k), (0.4 * k * s, 0.3 * k, 0.26 * k)], [0.02 * k, 0.062 * k, 0.062 * k, 0.02 * k], cut or crumb(), xf=xf, n=30, seg=10, flat=0.7)


# -------------------------------------------------------------------- skills

@skill
def eater_0():  # Say Grace: two taps and a heavy one, and what jumps out of them at the third.
    stick((0.98, 1.22), (-0.3, -0.42), 0.1, 1.3)
    obj = picture()
    hit = np.hypot(X + 0.38, (Z + 0.62) / 0.6)
    d = np.exp(-(hit / 0.3) ** 2) * 1.25 + np.exp(-((hit - 0.66) / 0.07) ** 2) * 0.9 + np.exp(-((hit - 0.98) / 0.05) ** 2) * 0.55
    sweep = arc_(0.42, -0.1, 1.16, 74, 206, 0.17, 0.95, 5)
    return over(motes([(-0.98, 0.02, 0.1), (-0.72, 0.42, 0.075), (0.32, -0.42, 0.085)]), over(obj, sour(np.maximum(d, sweep * 0.9))))


@skill
def eater_1():  # Crust: thrown, broken, and gone round the table.
    xf = T(0.5, -0.1, 0.34) @ R(-28)
    ball(0.52, crust(), xf=xf, sx=1.2, sy=0.9, sz=0.78, bumps=0.06, seed=5, seg=48)
    lathe([(0.001, 0.0), (0.36, 0.0), (0.4, -0.06)], crumb(), xf=xf @ T(-0.38, -0.12, 0.0) @ R(-78) @ R(14, 'X'), wob=0.07)
    for x, z, k, a in ((-0.62, 0.72, 0.2, 20), (-0.86, -0.08, 0.23, 130), (-0.34, -0.74, 0.21, 250)):
        c = T(x, -0.12, z) @ R(a)
        ball(k, crust(), xf=c, sx=1.2, sy=0.9, sz=0.8, bumps=0.12, seed=int(a), seg=24)
        ball(k * 0.8, crumb(), xf=c @ T(-k * 0.42, -k * 0.35, 0), sx=1.0, sy=0.9, sz=0.7, bumps=0.1, seed=int(a) + 1, seg=24)
    g = rng(6)
    for i in range(16):
        ball(float(g.uniform(0.014, 0.034)), crumb(), xf=T(float(g.uniform(-0.75, 0.1)), -0.2, float(g.uniform(-0.6, 0.7))), seg=8)
    obj = picture()
    tr = np.zeros_like(X)
    for (x0, z0), (x1, z1) in (((0.2, 0.46), (-0.62, 0.72)), ((0.1, 0.28), (-0.86, -0.08)), ((0.2, 0.08), (-0.34, -0.74)), ((1.45, 0.98), (0.5, 0.34))):
        L = math.hypot(x1 - x0, z1 - z0)
        u, v = ((X - x0) * (x1 - x0) + (Z - z0) * (z1 - z0)) / L ** 2, ((X - x0) * (z1 - z0) - (Z - z0) * (x1 - x0)) / L
        tr = np.maximum(tr, np.exp(-(v / (0.03 + 0.1 * np.clip(u, 0, 1))) ** 2) * step(0, 0.3, u) * step(1.08, 0.95, u) * (0.35 + 0.65 * np.clip(u, 0, 1)))
    return over(obj, sour(tr * (0.7 + 0.5 * noise(X * 5, Z * 5, 4))))


@skill
def eater_2():  # Second Helping: the bowl held out, and all of it on its way there.
    bowl(T(0, -0.1, -0.52) @ R(0), 1.05)
    skin, sleeve = mat('hand', (0.52, 0.33, 0.24), 0.6, vary=0.2, sss=0.2), soots()
    for s in (1, -1):
        for k in range(4):
            tube([(s * (0.55 + k * 0.11), -0.62 + k * 0.1, -0.62 + k * 0.03), (s * (0.6 + k * 0.11), -0.86 + k * 0.12, -0.3 + k * 0.03), (s * (0.58 + k * 0.1), -0.78 + k * 0.12, -0.06 + k * 0.04)], [0.075, 0.075, 0.06], skin, n=16, seg=12)
        tube([(s * 0.62, -0.5, -0.68), (s * 0.94, -0.42, -1.02), (s * 1.18, -0.4, -1.42)], [0.17, 0.2, 0.27], sleeve, n=20)
        ring(0.17, 0.05, plum(), xf=T(s * 0.8, -0.46, -0.87) @ R(s * -42 + 180), wide=1.8)
    obj = picture(pitch=26)
    cx, cz = 0.0, 0.0
    r, a = np.hypot(X - cx, (Z - cz - 0.06) / 0.62), np.arctan2((Z - cz - 0.06) / 0.62, X - cx)
    w = np.cos(3 * (a + 2.3 * np.log(np.clip(r, 0.05, 3))))
    d = np.clip(w - 0.25, 0, 1) ** 1.3 * step(1.75, 1.05, r) * step(0.1, 0.4, r) * (0.55 + 0.7 * noise(X * 4, Z * 4, 7)) * step(-0.75, -0.2, Z)
    core = np.exp(-(r / 0.34) ** 2) * 1.0
    front = sour(np.maximum(d * 0.95 * step(0.15, 0.35, Z), core))
    return over(motes([(-0.92, 0.66, 0.115), (0.16, 0.98, 0.1), (1.0, 0.46, 0.105), (-0.3, 0.5, 0.075), (0.46, 0.44, 0.07)]), over(front, over(obj, sour(d * 0.9))))


@skill
def eater_3():  # Let It Lie: put down on the ground, black through and through.
    glow = mat('sourcut', (0.4, 0.02, 0.24), 0.5, vary=0.3, bump=0.2, emit=(0.9, 0.17, 0.42), emit_k=1.5)
    bread(T(0, 0, -0.3), 1.42, burnt(), glow, 7)
    obj = picture(pitch=30, rim=1.8)
    g = np.hypot(X, (Z + 0.55) / 0.42)
    under = np.exp(-((g - 1.14) / 0.09) ** 2) * 0.95 + np.exp(-(g / 1.0) ** 2) * 0.45
    fumes = np.zeros_like(X)
    for x, h, s in ((-0.42, 0.95, 1), (0.02, 1.25, 2), (0.44, 1.0, 3)):
        zz = (Z - 0.1) / h
        fumes = np.maximum(fumes, np.exp(-((X - x - 0.1 * np.sin(zz * 6 + s * 2)) / (0.05 + 0.09 * np.clip(zz, 0, 1))) ** 2) * step(-0.1, 0.12, zz) * step(1.0, 0.45, zz) * 0.62)
    return over(sour(fumes), over(obj, sour(under)))


@skill
def eater_4():  # On My Head: the bowl, held up under all of it.
    bowl(T(0, 0, -0.08), 0.98)
    # the cap below, and the two hands that hold it up
    tw = tweed()
    lathe(curve_prof([(0.001, 0.3), (0.3, 0.28), (0.52, 0.16), (0.56, 0.06), (0.44, 0.0), (0.36, -0.06)], 40), tw, xf=T(0, 0, -0.86))
    ball(0.05, tw, xf=T(0, 0, -0.55))
    robe([(0.0, 0.42, 0.34, 0), (-0.12, 0.74, 0.42, 0), (-0.4, 1.02, 0.5, 0), (-0.7, 1.12, 0.55, 0)], soots(), pleats=7, amp=0.06, xf=T(0, 0.1, -0.86))
    skin = mat('hand', (0.52, 0.33, 0.24), 0.6, vary=0.2, sss=0.2)
    for s in (1, -1):
        tube([(s * 0.98, 0, -1.0), (s * 1.0, -0.05, -0.55), (s * 0.82, -0.1, -0.06)], [0.2, 0.17, 0.12], soots(), n=20)
        ball(0.15, skin, xf=T(s * 0.78, -0.16, 0.05))
        for k in range(3):
            tube([(s * 0.8, -0.2 + 0.06 * k, 0.08), (s * (0.9 + 0.02 * k), -0.28 + 0.09 * k, 0.28), (s * 0.86, -0.24 + 0.09 * k, 0.44)], [0.055, 0.055, 0.04], skin, n=14, seg=10)
    obj = picture(pitch=16)
    rain = np.zeros_like(X)
    for x, z0, w, s in ((-0.72, 0.72, 0.05, 0.52), (-0.36, 0.56, 0.065, 0.24), (0.0, 0.48, 0.08, 0.0), (0.38, 0.56, 0.065, -0.24), (0.74, 0.74, 0.05, -0.52)):   # blows, all bent into the one place
        u = (1.42 - Z) / (1.42 - z0)
        xx = x * 1.35 + s * np.clip(u, 0, 1.2) ** 1.6
        rain = np.maximum(rain, np.exp(-((X - xx) / (w * (0.25 + 0.9 * np.clip(u, 0, 1)))) ** 2) * step(0, 0.25, u) * step(1.18, 1.0, u) * (0.45 + 0.7 * np.clip(u, 0, 1)))
    rim = np.exp(-((np.hypot(X / 0.8, (Z - 0.47) / 0.17) - 0.9) / 0.2) ** 2) * 0.5
    return over(sour(np.maximum(rain, rim * step(0.2, 0.5, Z))), obj)


@skill
def eater_5():  # The Whole Table: a place laid for everybody, right down to the dark.
    w, o, pw = white(), oak(), pewter()
    tilt = T(0, 0, -0.18) @ R(-52, 'X')          # looked down along
    L, near, far = 3.6, 0.86, 0.34
    hw = lambda t: near + (far - near) * t
    at = lambda x, t, z=0.0: (x * hw(t), z, -1.0 + 2.05 * t)
    mesh([at(-1, 0), at(1, 0), at(1, 1), at(-1, 1), at(-1, 0, 0), at(1, 0, 0), (near * 1.02, -0.05, -1.5), (-near * 1.02, -0.05, -1.5)], [(0, 1, 2, 3), (4, 7, 6, 5)], w, smooth=0, solid=0.04)
    for s in (1, -1):
        mesh([(s * 1.34, 0.02, -1.22), (s * 1.12, 0.02, -1.22), (s * 0.44, 0.02, 1.0), (s * 0.53, 0.02, 1.0)], [(0, 1, 2, 3)], o, smooth=0, solid=0.09)
    for i, t in enumerate((0.1, 0.34, 0.54, 0.71, 0.85)):
        k = hw(t) / near
        for s in (1, -1):
            c = Matrix.Translation(at(s * 0.68, t, -0.05)) @ S(k)
            lathe([(0.001, 0.0), (0.15, 0.0), (0.21, 0.035)], pw, xf=c @ R(90, 'X') @ S(1.0, 0.72, 1), solid=0.02)
        bread(Matrix.Translation(at(0, t + 0.02, -0.12)) @ S(k * 0.42) @ R(-28, 'X'), 1.0, seed=i)
        ball(0.026 * k + 0.008, mat('light', (1, 0.8, 0.5), 0.5, vary=0, bump=0, emit=(1, 0.5, 0.16), emit_k=9), xf=Matrix.Translation(at(0.3 * (-1) ** i, t + 0.1, -0.3)), sz=1.9)
    obj = picture(pitch=0)
    q = np.exp(-(X / 0.5) ** 2 - ((Z - 1.1) / 0.26) ** 2) * 0.95
    who = np.zeros_like(X)
    for i, t in enumerate((0.02, 0.36, 0.63, 0.84)):      # those who have sat down
        k = hw(t) / near
        for s in (1, -1):
            cx, cz = s * hw(t) * 1.47, -0.78 + 2.05 * t
            who = np.maximum(who, np.maximum(step(1.0, 0.86, np.hypot((X - cx) / (0.125 * k), (Z - cz - 0.27 * k) / (0.15 * k))), step(1.0, 0.9, np.hypot((X - cx) / (0.25 * k), (Z - cz + 0.13 * k) / (0.26 * k)))))
    edge = np.clip(who - gaussian_filter(who, 6), 0, 1) * 1.8
    out = over(obj, sour(q))
    return over(sour(edge * 0.75), over(soot(who * 0.94), out)).astype(np.float32)


@skill
def eater_6():  # Leave the Table: a chair on its back, and nobody in it.
    o = oak()
    xf = T(0.34, 0, -0.36) @ R(-72) @ R(24, 'Z') @ S(1.12)
    for x in (-0.3, 0.3):
        tube([(x, 0.26, -0.62), (x, 0.26, 0.05), (x, 0.34, 0.92)], 0.055, o, xf=xf, n=14)
        tube([(x, -0.3, -0.62), (x, -0.3, 0.03)], 0.055, o, xf=xf, n=8)
        tube([(x, -0.3, -0.3), (x, 0.26, -0.3)], 0.032, o, xf=xf, n=6)
    for z in (0.34, 0.56, 0.78):
        box(0.6, 0.04, 0.12, o, xf=xf @ T(0, 0.30 + (z - 0.3) * 0.08, z), bevel=0.015)
    box(0.76, 0.72, 0.08, mat('rush', (0.5, 0.33, 0.13), 0.85, vary=0.4, scale=16, bump=1.2, bump_scale=30), xf=xf @ T(0, -0.02, 0.05), bevel=0.03)
    obj = picture()
    d = np.zeros_like(X)
    for z0, w, a in ((0.62, 0.085, 0.0), (0.3, 0.06, 0.25), (0.92, 0.05, 0.3), (-0.02, 0.045, 0.1)):
        zz = z0 + 0.22 * np.sin((X + 1.4) * 1.1)
        t = np.clip((1.0 - a - X) / 2.1, 0, 1)
        d = np.maximum(d, np.exp(-((Z - zz) / (w * (0.2 + t))) ** 2) * step(1.05 - a, 0.6 - a, X) * step(-1.4, -1.2, X) * (0.3 + 0.8 * t))
    return over(motes([(-1.06, 0.52, 0.085), (-0.76, 0.2, 0.06)]), over(obj, sour(d * (0.7 + 0.5 * noise(X * 5, Z * 5, 4)))))


# ------------------------------------------------------------------- sticks

@keepsake
def blackthorn():  # For the dogs, on the way home. They never do bark.
    stick((-0.66, -1.16), (0.46, 0.8), 0.095, 1.35)
    ring(0.085, 0.035, iron(), xf=T(-0.62, 0, -1.08) @ R(29.7), wide=2.2)
    tube([(0.3, -0.1, 0.52), (0.52, -0.14, 0.3), (0.42, -0.14, -0.06), (0.2, -0.13, 0.12), (0.26, -0.1, 0.44)], 0.024, leather(), n=40, seg=10)
    return dict(rim=1.3)


@keepsake
def bread_peel():  # The baker leaves it out for you. He has not said why.
    m = mat('peel', (0.55, 0.36, 0.17), 0.7, vary=0.35, scale=9, bump=0.35, bump_scale=20)
    xf = R(32)
    plate([(-0.09, -0.12), (0.09, -0.12), (0.2, 0.06), (0.4, 0.22), (0.42, 0.9), (0.3, 1.16), (0, 1.24), (-0.3, 1.16), (-0.42, 0.9), (-0.4, 0.22), (-0.2, 0.06)], 0.07, m, xf=xf, bevel=0.025, smooth_n=90)
    tube([(0, 0, -1.34), (0, 0, -0.5), (0, 0, 0.06)], [0.075, 0.062, 0.075], m, xf=xf, n=16)
    ring(0.07, 0.02, m, xf=xf @ T(0, 0, -1.3))
    # one roll on it that nobody ordered, and flour
    bread(xf @ T(0, -0.16, 0.68) @ R(-32) @ R(-40, 'X'), 0.46, seed=2)
    f, g = mat('flour', (0.9, 0.88, 0.84), 0.95, vary=0.05, bump=0.3), rng(3)
    for i in range(34):
        a, r = g.uniform(0, 6.28), g.uniform(0.26, 0.46)
        ball(float(g.uniform(0.008, 0.024)), f, xf=xf @ T(math.cos(a) * r * 0.8, -0.045, 0.66 + math.sin(a) * r), sy=0.5, seg=8)
    return dict(rim=1.15)


@keepsake
def porridge_stick():  # Stirred one way only, for sixty years.
    m = mat('spurtle', (0.4, 0.22, 0.1), 0.42, vary=0.4, scale=8, bump=0.2, bump_scale=22, coat=0.2)
    xf = R(-33)
    lathe(curve_prof([(0.001, -1.3), (0.09, -1.27), (0.125, -1.1), (0.115, -0.5), (0.085, 0.3), (0.07, 0.62), (0.12, 0.7), (0.07, 0.78), (0.2, 0.92), (0.23, 1.04), (0.15, 1.12), (0.16, 1.2), (0.001, 1.3)], 100), m, xf=xf)
    for k in range(9):   # a thistle, more or less
        a = 2 * PI * k / 9
        tube([(0.15 * math.cos(a), 0.15 * math.sin(a), 1.1), (0.21 * math.cos(a), 0.21 * math.sin(a), 1.26)], [0.04, 0.012], m, xf=xf, n=8, seg=8)
    p = mat('porridge', (0.72, 0.6, 0.42), 0.4, vary=0.15, bump=0.9, bump_scale=16, sss=0.2, coat=0.5)
    lathe(curve_prof([(0.001, -1.36), (0.13, -1.33), (0.165, -1.15), (0.155, -0.82), (0.125, -0.66), (0.11, -0.66)], 40), p, xf=xf, wob=0.05, freq=4)
    e = xf @ Vector((0, 0, -1.0))
    for dx, ln, r in ((-0.1, 0.36, 0.045), (0.08, 0.2, 0.038)):
        tube([(e.x + dx, -0.14, e.z), (e.x + dx, -0.16, e.z - ln * 0.6), (e.x + dx, -0.16, e.z - ln)], [r * 1.2, r * 0.7, r * 1.2], p, n=16, seg=12)
        ball(r * 1.25, p, xf=T(e.x + dx, -0.16, e.z - ln), sz=1.2, seg=16)
    return dict(rim=1.2)


@keepsake
def gate_stave():  # They always meant to mend that gate.
    m = mat('greenpaint', (0.07, 0.11, 0.1), 0.7, vary=0.6, scale=9, bump=0.6, bump_scale=12, edge=1.4)
    xf = R(27)
    plate([(-0.17, -1.22), (-0.05, -1.3), (0.02, -1.16), (0.1, -1.26), (0.17, -1.1), (0.17, 0.98), (0.0, 1.26), (-0.17, 0.98)], 0.12, m, xf=xf, bevel=0.018)
    st = iron()
    box(0.78, 0.05, 0.12, st, xf=xf @ T(0.2, -0.09, 0.44), bevel=0.02)     # the strap of the hinge came along
    ring(0.09, 0.035, st, xf=xf @ T(0.64, -0.09, 0.44) @ R(0), wide=2)
    for x, z in ((-0.08, 0.44), (0.1, 0.44), (0.36, 0.44), (-0.05, -0.62), (0.07, -0.56)):
        ball(0.04, st, xf=xf @ T(x, -0.12, z), sy=0.6, seg=14)
    tube([(-0.05, -0.08, -0.62), (-0.06, -0.24, -0.6), (-0.04, -0.3, -0.68)], [0.018, 0.016, 0.01], st, xf=xf, n=10, seg=8)
    return dict(rim=1.25)


# --------------------------------------------------------------- cherished

@keepsake
def bodkin_sixpence():  # He paid you before, in case. Then he would not go.
    si = mat('sixpence', (0.66, 0.65, 0.62), 0.26, 1.0, vary=0.3, bump=0.1, edge=0.8)
    xf = T(0, 0, -0.02) @ R(-8) @ R(8, 'X')
    lathe([(0.001, 0.06), (0.74, 0.06), (0.78, 0.09), (0.84, 0.09), (0.86, 0.06), (0.86, -0.06), (0.001, -0.06)], si, xf=xf @ R(90, 'X'), sharp=30, seg=96)
    for i in range(64):
        a = 2 * PI * i / 64
        ball(0.024, si, xf=xf @ T(0.79 * math.cos(a), -0.09, 0.79 * math.sin(a)), seg=8)
    # an old king with a good nose, worn nearly flat by one thumb
    plate([(-0.2, -0.5), (0.24, -0.5), (0.16, -0.28), (0.3, -0.12), (0.34, 0.16), (0.2, 0.42), (-0.06, 0.48), (-0.26, 0.36), (-0.3, 0.2), (-0.42, 0.04), (-0.3, -0.02), (-0.32, -0.16), (-0.24, -0.24), (-0.1, -0.28)], 0.11, si, xf=xf @ T(0, -0.09, 0), bevel=0.045, smooth_n=80)
    for k in range(5):
        a = math.radians(40 + k * 28)
        ball(0.06, si, xf=xf @ T(0.02 + 0.36 * math.cos(a), -0.11, 0.12 + 0.36 * math.sin(a)) @ R(-math.degrees(a)), sx=0.5, sy=0.4, sz=1.2, seg=12)
    # bored for a pin, and the pin
    st = steel()
    tube([(-1.12, -0.12, -0.66), (0.0, -0.2, -0.72), (1.12, -0.12, -0.62)], [0.014, 0.034, 0.04], st, n=30)
    ball(0.085, plum_glass(), xf=T(1.14, -0.12, -0.62))
    point((-0.5, -1.0, -0.7), 10)
    return dict(rim=1.2)


def plum_glass():
    return mat('plumglass', (0.16, 0.008, 0.075), 0.1, vary=0.1, bump=0, coat=1.0, emit=(0.8, 0.06, 0.36), emit_k=0.16)


@keepsake
def larder_gloves():  # So that nobody would say you had touched the butter.
    w, c = cloth('larder', (0.62, 0.6, 0.55), bump=0.5, vary=0.12), cloth('larderc', (0.2, 0.23, 0.29), bump=0.9)
    x1, x2 = T(-0.44, 0.1, 0.16) @ R(-9) @ S(1.24), T(0.42, -0.02, 0.1) @ R(9) @ S(1.24)
    for x, r in ((x1, True), (x2, False)):
        glove(w, x, r, cuff=c, cuff_h=0.42, fat=1.06)
        seams(cloth('larders', (0.35, 0.32, 0.28)), x, r)
    # the butter, with one print in it all the same
    dish = mat('dish', (0.8, 0.8, 0.78), 0.14, vary=0.05, bump=0.02, coat=1.0)
    lathe(curve_prof([(0.001, 0.0), (0.4, 0.0), (0.56, 0.08), (0.58, 0.12), (0.001, 0.05)], 30), dish, xf=T(0.0, -0.66, -1.06))
    b = mat('butter', (0.92, 0.66, 0.2), 0.35, vary=0.08, bump=0.1, sss=0.4)
    box(0.56, 0.36, 0.28, b, xf=T(0, -0.66, -0.86) @ R(10, 'Z'), bevel=0.05)
    ball(0.09, mat('print', (0.6, 0.36, 0.07), 0.5), xf=T(0.05, -0.855, -0.84), sy=0.3, sz=1.25, seg=16)
    return dict(pitch=12)


@keepsake
def clean_plate():  # You were told you could get down when it was finished.
    s = soots()
    hanger_peg()
    coat(s, plum(), w=0.56, waist=0.54, hemw=0.74, hem=-1.06, gap=9, lower=26, sleeve=0.17, pleats=5, amp=0.05, seed=5)
    for i, (x, y, z, a, m) in enumerate(((-0.36, -0.42, -0.62, 8, tweed()), (0.44, -0.38, -0.3, -12, cloth('brownpatch', (0.2, 0.12, 0.07))), (0.36, -0.3, 0.42, 14, tweed()))):
        box(0.24, 0.03, 0.25, m, xf=T(x, y, z) @ R(a) @ R(-10, 'X'), bevel=0.01)
        q = 0.125
        for p in (((-q, -q), (q, -q)), ((q, -q), (q, q)), ((q, q), (-q, q)), ((-q, q), (-q, -q))):
            stitch([(p[0][0], -0.03, p[0][1]), (p[1][0], -0.03, p[1][1])], bone(), n=5, r=0.009, xf=T(x, y, z) @ R(a) @ R(-10, 'X'))
    # plates for buttons, and a spoon in the pocket
    d = mat('plate', (0.8, 0.8, 0.78), 0.14, vary=0.05, bump=0.02, coat=1.0)
    for z in (0.34, 0.06, -0.22):
        lathe([(0.001, 0.0), (0.07, 0.0), (0.105, 0.03), (0.11, 0.02), (0.001, -0.02)], d, xf=T(0.1, -0.36, z) @ R(90, 'X'))
    sp = steel()
    tube([(-0.4, -0.46, -0.2), (-0.44, -0.47, 0.1)], [0.025, 0.02], sp, n=8)
    ball(0.085, sp, xf=T(-0.455, -0.47, 0.2) @ R(-8), sx=0.8, sy=0.35, sz=1.2, seg=20)
    box(0.34, 0.05, 0.05, s, xf=T(-0.38, -0.42, -0.14) @ R(4), bevel=0.02)
    return dict(rim=1.3)


@keepsake
def long_ladle():  # Whoever holds it decides who has had enough.
    p = pewter()
    xf = R(28)
    tube([(0, 0, -0.56), (0, 0, 0.4), (0, 0, 0.98), (0.1, 0, 1.18), (0.24, 0, 1.1), (0.22, 0, 0.96)], [0.07, 0.05, 0.055, 0.05, 0.045, 0.035], p, xf=xf, n=50)
    c = xf @ Vector((0, 0, -0.66))
    b = T(c.x, -0.05, c.z - 0.12) @ R(6) @ R(-22, 'X')
    lathe(curve_prof([(0.001, -0.36), (0.22, -0.33), (0.4, -0.18), (0.46, 0.04), (0.47, 0.07), (0.43, 0.05), (0.36, -0.14), (0.18, -0.27), (0.001, -0.3)], 40), p, xf=b)
    lathe([(0.001, 0.0), (0.42, 0.0)], mat('gravy', (0.05, 0.01, 0.03), 0.12, vary=0.3, bump=0.1, coat=0.8, emit=(0.7, 0.03, 0.4), emit_k=0.16), xf=b @ T(0, 0, 0.0))
    ring(0.075, 0.03, brass(), xf=xf @ T(0, 0, -0.38), wide=2)
    ring(0.07, 0.028, brass(), xf=xf @ T(0, 0, 0.72), wide=2)
    st = mat('steam2', (0.5, 0.45, 0.5), 0.9, vary=0, bump=0, emit=(0.8, 0.5, 0.65), emit_k=0.35)
    for u, k in ((-0.2, 0.9), (0.1, 1.2)):
        tube([(c.x + u, -0.3, c.z + 0.1), (c.x + u - 0.1, -0.3, c.z + 0.1 + 0.26 * k), (c.x + u + 0.08, -0.3, c.z + 0.1 + 0.5 * k), (c.x + u - 0.02, -0.3, c.z + 0.1 + 0.78 * k)], [0.004, 0.036, 0.036, 0.002], st, n=30, seg=8)
    flame(0.26, xf=T(0.86, 0, 0.98), light=16)
    return dict(rim=1.2)


@keepsake
def shut_eye_ring():  # She left it in on purpose. You brought it back.
    # the heel of a loaf, cut face to the front, and the ring baked into it
    xf = T(0, 0.12, -0.3) @ R(-6)
    lathe(curve_prof([(0.001, 0.62), (0.4, 0.58), (0.74, 0.36), (0.86, 0.04), (0.84, -0.16)], 40), crust(), xf=xf @ R(-90, 'X') @ S(1, 0.78, 1), wob=0.03)
    lathe([(0.001, -0.16), (0.79, -0.16)], crumb(), xf=xf @ R(-90, 'X') @ S(1, 0.78, 1) @ T(0, 0, 0.02), wob=0.03)
    ring(0.81, 0.05, crust(), xf=xf @ T(0, -0.14, 0) @ R(90, 'X') @ S(1, 0.78, 1), wob=0.03)
    hole = mat('hole', (0.42, 0.27, 0.13), 0.9, bump=0.4)
    g = rng(5)
    for i in range(20):
        a, r = g.uniform(0, 6.28), g.uniform(0.15, 0.66)
        ball(float(g.uniform(0.02, 0.055)), hole, xf=xf @ T(math.cos(a) * r, -0.15, math.sin(a) * r * 0.76), sy=0.3, sx=1.3, seg=12)
    ring(0.4, 0.075, gold(), xf=T(0.1, -0.24, 0.34) @ R(14) @ R(78, 'X'), wide=1.7, n=120)
    ball(0.09, plum_glass(), xf=T(0.22, -0.3, 0.76), seg=20)
    for k in range(4):
        a = PI / 4 + k * PI / 2
        ball(0.028, gold(), xf=T(0.22 + 0.085 * math.cos(a), -0.36, 0.76 + 0.085 * math.sin(a)), seg=10)
    return dict(pitch=10)
