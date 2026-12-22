"""The Ringer's pictures: his seven skills, his bells, and three things somebody was fond of.
His skills are sound, not fire: brass and verdigris, and pale gold rings painted in numpy behind and in front of the object."""
from keepsakes import ICONS, keepsake
from lib import *
from skills import EMPTY, PX, SKILLS, X, Z, noise, over, picture, skill, sole, step
from wearables import glove


def patina():
    return mat('patina', (0.13, 0.34, 0.27), 0.5, 0.75, vary=0.7, scale=4, bump=0.35, bump_scale=10, edge=2.2)


def bell_metal():
    return mat('bell_metal', (0.6, 0.36, 0.12), 0.3, 1.0, vary=0.45, scale=4, bump=0.14, edge=0.9)


def big_bell(xf, m, r=0.62, h=1.0, bands=None, clapper=True, loops=True):
    """A church bell, its lip at z = 0 and its crown at h."""
    b = bands or m
    prof = [(0.02, h), (r * 0.4, h * 0.985), (r * 0.55, h * 0.9), (r * 0.6, h * 0.72), (r * 0.66, h * 0.45), (r * 0.78, h * 0.2), (r * 0.97, h * 0.04), (r, 0)]
    lathe(curve_prof(prof, 44), m, xf=xf, solid=0.05, lining=void(), sharp=60)
    ring(r * 0.985, 0.045, b, xf=xf @ T(0, 0, 0.02))
    ring(r * 0.8, 0.02, b, xf=xf @ T(0, 0, h * 0.2))
    ring(r * 0.615, 0.022, b, xf=xf @ T(0, 0, h * 0.7))
    ring(r * 0.605, 0.014, b, xf=xf @ T(0, 0, h * 0.77))
    if loops:
        for a in (-1, 1):
            tube([(0.03 * a, 0, h), (0.17 * a, 0, h + 0.07), (0.13 * a, 0, h + 0.22), (0, 0, h + 0.24)], 0.04, b, xf=xf, n=16, seg=10)
    if clapper:
        tube([(0, 0, h * 0.4), (0.02, 0, -0.06)], 0.035, iron(), xf=xf, n=4)
        ball(0.105, iron(), xf=xf @ T(0.02, 0, -0.09))


def sound(d, k=1.0, green=0.0):
    """Density to light, as `fire` does it, in pale gold; green leans it to verdigris."""
    d = np.clip(d, 0, 1.4)
    hot = 1.1 + 3.4 * np.clip(d, 0, 1.2)[..., None] ** 3
    gold = np.stack([1.3 * d ** 0.95, 0.95 * d ** 1.12, 0.42 * d ** 1.6], -1)
    leaf = np.stack([0.24 * d ** 1.5, 1.0 * d, 0.7 * d ** 1.08], -1)
    rgb = (gold * (1 - green) + leaf * green) * hot * k
    a = 1 - np.exp(-3.0 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def hoop(cx, cz, rx, rz, w=0.03, seed=1, ragged=0.5):
    """A ring of sound: thin, brighter on its outside, a little uneven."""
    q = np.hypot((X - cx) / rx, (Z - cz) / rz)
    th = np.arctan2((Z - cz) / rz, (X - cx) / rx)
    n = noise(np.cos(th) * 3 + seed, np.sin(th) * 3 + seed * 2, seed)
    s = (q - 1) * min(rx, rz)
    line = np.exp(-(s / w) ** 2)
    wake = np.clip(1 + s / (w * 7), 0, 1) ** 2.2 * (s < 0) * 0.3
    return (line + wake) * (1 - ragged + ragged * 1.5 * n)


@skill
def ringer_0():  # Toll. Two swings and a heavy one.
    xf = T(0.42, 0, 0.42) @ R(118) @ S(0.86)
    big_bell(xf @ T(0, 0, -0.55), bell_metal(), bands=patina())
    top = xf @ Vector((0, 0, 0.55))
    tube([(-1.02, 0.1, -1.04), tuple(top)], 0.075, oak(), n=12)
    for k in (0.06, 0.2):
        ring(0.1, 0.03, iron(), xf=T(top.x - k * 1.0, 0.0, top.z - k) @ R(45), wide=1.8)
    obj = picture()
    cx, cz, r0 = -0.85, -0.95, 1.92
    r, th = np.hypot(X - cx, Z - cz), np.degrees(np.arctan2(Z - cz, X - cx))
    along = np.clip((th - 47) / 58, 0, 1)
    st = noise(r * 8, th * 0.03, 4)
    d = np.clip(1 - np.abs(r - r0 + 0.28) / (0.42 * (1 - along) + 0.02), 0, 1) ** 0.9 * (0.4 + 1.0 * st) * step(42, 56, th) * (1 - along) ** 0.7
    d = np.maximum(d, np.exp(-((r - r0) / 0.03) ** 2) * step(38, 55, th) * (1 - along) * 1.1)
    front = np.maximum(hoop(0.72, 0.06, 0.62, 0.5, 0.028, 3), hoop(0.76, 0.02, 0.4, 0.3, 0.024, 5) * 0.8) * step(0.35, 0.75, X)
    return over(sound(front * 0.95), over(obj, sound(d * 1.1)))


@skill
def ringer_1():  # Peal. Everybody who hums bursts.
    big_bell(T(0, 0, -0.5) @ S(0.82), bell_metal(), bands=patina())
    obj = picture(pitch=4)
    back = EMPTY
    d = np.zeros_like(X)
    for i, r in enumerate((0.78, 1.04, 1.3)):
        d = np.maximum(d, hoop(0, -0.06, r, r, 0.034 - i * 0.004, 7 + i) * (1.15 - i * 0.2))
    th, r = np.degrees(np.arctan2(Z + 0.06, X)), np.hypot(X, Z + 0.06)
    g = rng(5)
    for i in range(26):
        a, L = -180 + i * 360 / 26 + g.uniform(-4, 4), g.uniform(0.8, 1.42)
        off = np.abs((th - a + 180) % 360 - 180)
        d = np.maximum(d, np.clip(1 - off / (2.4 * np.clip(1 - r / L, 0, 1) + 1e-3), 0, 1) * (r > 0.62) * (r < L) * 0.9)
    back = sound(np.maximum(d, 0.55 * np.exp(-(r / 0.75) ** 4)))
    burst = np.zeros_like(X)
    for a, q in ((28, 1.06), (152, 1.08), (-34, 1.12), (214, 1.1), (92, 1.14)):   # where somebody stood
        x, z = q * math.cos(math.radians(a)), q * math.sin(math.radians(a)) - 0.06
        s = np.hypot(X - x, Z - z)
        star = np.exp(-(np.abs((X - x) * (Z - z)) / 0.0016) ** 0.6) * np.clip(1 - s / 0.26, 0, 1)
        burst = np.maximum(burst, np.maximum(1.3 * np.exp(-(s / 0.07) ** 2), star))
    return over(sound(burst), over(obj, back))


@skill
def ringer_2():  # Passing Bell. It goes on tolling without you.
    w, i = oak(), iron()
    for s in (-1, 1):
        tube([(0.78 * s, 0.1, -0.98), (0.56 * s, 0.1, 0.92)], 0.075, w, n=8)
        tube([(0.92 * s, -0.25, -1.02), (0.62 * s, 0.05, -0.55)], 0.05, w, n=6)
    tube([(-0.76, 0.1, 0.8), (0.76, 0.1, 0.8)], 0.085, w, n=8)
    tube([(-0.68, 0.1, -0.76), (0.68, 0.1, -0.76)], 0.05, w, n=8)
    for s in (-1, 1):
        ring(0.1, 0.022, i, xf=T(0.36 * s, 0.1, 0.8) @ R(90), wide=2.2)
    big_bell(T(0.05, 0, -0.38) @ R(-9) @ S(0.86), patina(), bands=bell_metal())
    obj = picture(pitch=9)
    floor = [hoop(0, -0.98, r, r * 0.26, 0.026, 3 + n) * k for n, (r, k) in enumerate(((0.56, 0.9), (0.86, 1.0), (1.16, 0.8)))]
    d = np.maximum.reduce(floor)
    air = np.maximum(hoop(0.05, 0.02, 0.86, 0.62, 0.02, 9) * 0.55, hoop(0.05, 0.02, 1.12, 0.84, 0.018, 11) * 0.4) * step(-0.75, -0.4, Z)
    return over(sound(d * (Z < -0.96)), over(obj, sound(np.maximum(d * (Z >= -0.96), air))))


@skill
def ringer_3():  # Half-Muffled. They hardly hurt you for a moment.
    m = patina()
    xf = T(0, 0, -0.62) @ S(1.02)
    big_bell(xf, m, bands=bell_metal(), clapper=False)
    lt = mat('muffle', (0.24, 0.1, 0.045), 0.55, vary=0.5, bump=0.6, bump_scale=10)
    lathe(curve_prof([(0.44, 0.62), (0.5, 0.42), (0.6, 0.2), (0.71, 0.02), (0.66, -0.1), (0.4, -0.16), (0.001, -0.18)], 34), lt, xf=xf, wob=0.03, freq=7, sharp=70)
    for z, r in ((0.5, 0.485), (0.12, 0.67)):
        ring(r, 0.032, leather(), xf=xf @ T(0, 0, z), wide=2.4)
        box(0.17, 0.05, 0.16, bell_metal(), xf=xf @ T(0.1, -r - 0.03, z), bevel=0.02)
        box(0.09, 0.06, 0.08, leather(), xf=xf @ T(0.1, -r - 0.035, z), bevel=0.01)
    for a in (-52, -18, 38):
        a = math.radians(a - 90)
        tube([(0.485 * math.cos(a), 0.485 * math.sin(a), 0.5), (0.63 * math.cos(a), 0.63 * math.sin(a), 0.2), (0.7 * math.cos(a), 0.7 * math.sin(a), 0.0)], 0.022, bone(), xf=xf, n=10, seg=8)
    obj = picture(pitch=10)
    back, front = np.zeros_like(X), np.zeros_like(X)
    for n, (cz, rx, k) in enumerate(((-0.55, 1.18, 1.0), (-0.12, 1.06, 0.9), (0.3, 0.9, 0.8))):   # it stays close to him
        h = hoop(0, cz, rx, rx * 0.25, 0.034, 13 + n) * k
        back, front = np.maximum(back, h * (Z >= cz)), np.maximum(front, h * (Z < cz))
    return over(sound(front, 1.0, 0.85), over(obj, sound(back * 0.8, 1.0, 0.85)))


@skill
def ringer_4():  # Sally. Whoever is in the way comes with you.
    xf = T(0.42, 0, -0.02) @ R(97) @ S(0.98)
    big_bell(xf @ T(0, 0, -0.5), bell_metal(), bands=patina(), clapper=False)
    top = xf @ Vector((0, 0, 0.5))
    tube([(-1.34, 0.05, 0.12), tuple(top)], 0.075, oak(), n=8)
    rope = cloth('sally', (0.5, 0.36, 0.2), bump=1.0, bump_scale=18)     # the woolly part of a bell rope
    red = cloth('sally2', (0.3, 0.06, 0.05), bump=1.0, bump_scale=18)
    for n in range(5):
        tube([(-1.1 + n * 0.13, 0.03, 0.105 - n * 0.013), (-0.99 + n * 0.13, 0.03, 0.09 - n * 0.013)], 0.125, red if n % 2 else rope, n=6)
    obj = picture()
    front = np.zeros_like(X)
    for n, (x, k) in enumerate(((0.35, 1.15), (0.12, 0.85), (-0.12, 0.55))):
        front = np.maximum(front, hoop(x, -0.06, 0.92, 0.98, 0.04 - n * 0.005, 21 + n) * k * step(x + 0.3, x + 0.75, X))
    st = noise(X * 0.9 + 3, Z * 11, 31, 3)
    streaks = np.clip(st * 2.1 - 1.05, 0, 1) * step(0.1, -0.7, X) * np.clip(1 - np.abs(Z + 0.02) / 0.85, 0, 1) * step(-1.45, -1.1, X) * 1.2
    return over(sound(front), over(obj, sound(streaks)))


@skill
def ringer_5():  # Nine Tailors. Nine strokes, each wider than the last.
    big_bell(T(0, 0, -1.02) @ S(0.62), mat('dark_bell', (0.05, 0.05, 0.045), 0.45, 0.8, bump=0.2, edge=1.2), clapper=False)
    obj = picture(pitch=0, key=0.6, rim=0.8, fill=0.4)
    cz = -0.88
    r, th = np.hypot(X, Z - cz), np.degrees(np.arctan2(Z - cz, X))
    d = np.zeros_like(X)
    for n in range(9):
        q = 0.46 + n * 0.17
        last = n == 8
        half = 80 - n * 4.2
        arc = np.exp(-((r - q) / (0.034 if last else 0.024)) ** 2) + np.clip(1 + (r - q) / 0.13, 0, 1) ** 2 * (r < q) * 0.3
        d = np.maximum(d, arc * step(half + 7, half - 6, np.abs(th - 90)) * (1.35 if last else 0.62 + 0.05 * n) * (0.6 + 0.7 * noise(X * 4, Z * 4, 40 + n)))
    d = np.maximum(d, 0.8 * np.exp(-(r / 0.42) ** 4))
    return over(obj, sound(d))


@skill
def ringer_6():  # Backstroke. Whoever you go through is left humming.
    a, b = sole(-0.55, -0.42, 62, 0.86), sole(0.52, 0.1, 62, 0.98, -1)
    out = EMPTY
    for m, k, (cx, cz) in ((a, 0.7, (-0.5, -0.42)), (b, 1.1, (0.5, 0.1))):
        inner = gaussian_filter(m, 8)
        shape = np.maximum(np.clip(m - inner * 0.62, 0, 1) * 1.7, m * (0.4 + 0.5 * noise(X * 6, Z * 6, 3))) * k
        rings = np.maximum(hoop(cx, cz, 0.74, 0.5, 0.026, 8), hoop(cx, cz, 0.94, 0.66, 0.022, 9) * 0.7) * k * (1 - np.clip(m * 2, 0, 1))
        out = over(sound(shape, 1.0, 0.0), over(sound(rings, 1.0, 0.7), out))
    return out


# ---------------------------------------------------------------------------------------- bells

def pole(foot=(-0.95, -1.08), head=(0.02, 0.5), m=None, r=0.075):
    tube([(foot[0], 0.1, foot[1]), (head[0], 0.1, head[1])], [r, r * 1.05, r * 0.92], m or ash(), n=24, seg=18)


def crook(m, head=(0.02, 0.5), at=(0.52, 0.72)):
    """The iron that a bell hangs from at the end of a pole."""
    hx, hz = head
    tube([(hx - 0.06, 0.1, hz - 0.12), (hx + 0.05, 0.08, hz + 0.24), (hx + 0.26, 0.04, hz + 0.44), (at[0], 0, at[1] + 0.2), (at[0], 0, at[1])], [0.055, 0.05, 0.045, 0.045, 0.04], m, n=36)
    ring(0.1, 0.03, m, xf=T(hx - 0.03, 0.1, hz - 0.05) @ R(31), wide=2)


@keepsake
def hand_bell():  # Four children came to it, and once a goat.
    pole(m=ash())
    big_bell(T(0.46, 0, -0.06) @ R(-6) @ S(0.68), bell_metal(), r=0.6, h=0.9, loops=False)
    # its own turned handle, tied to the end of the pole with string
    xf = T(0.46, 0, -0.06) @ R(-6) @ S(0.68)
    lathe(curve_prof([(0.06, 0.88), (0.11, 1.0), (0.07, 1.16), (0.12, 1.34), (0.1, 1.5), (0.001, 1.55)], 26), oak(), xf=xf)
    tube([(0.0, 0.1, 0.46), (0.2, 0.05, 0.82), (0.36, 0, 0.8)], 0.05, ash(), n=16)
    s = cloth('string', (0.62, 0.52, 0.34), bump=1.0, bump_scale=40)
    for n in range(6):
        ring(0.125, 0.017, s, xf=T(0.52 - 0.004 * n, 0, 0.72 + n * 0.035) @ R(-6 + (-1) ** n * 7), n=30, seg=8)
    tube([(0.4, -0.1, 0.74), (0.3, -0.16, 0.6), (0.34, -0.18, 0.44)], 0.015, s, n=14, seg=8)
    # four spoons, and what the goat left of the fifth
    w = mat('spoon', (0.45, 0.28, 0.13), 0.55, vary=0.3, bump=0.3)
    for x, z, a, ln in ((-0.42, 0.72, -32, 0.62), (-0.62, 0.5, -52, 0.6), (-0.72, 0.22, -72, 0.6), (-0.3, 0.92, -12, 0.55)):
        q = T(x, 0.02, z) @ R(a) @ S(0.62)
        ball(0.15, w, xf=q @ T(0, 0, 0.4), sy=0.4, sz=1.35, seg=18)
        tube([(0, 0, 0.26), (0, 0, 0.26 - ln)], [0.05, 0.035], w, xf=q, n=5, seg=10)
    return dict(pitch=14)


@keepsake
def school_bell():  # Rung at nine. The last one in was always the teacher.
    pole(m=oak())
    crook(iron())
    big_bell(T(0.52, 0, -0.3), bell_metal(), r=0.52, h=0.86)
    # the slate it hung beside, and how many mornings
    fr, sl, ch = ash(), mat('slate', (0.05, 0.055, 0.065), 0.6, vary=0.3, bump=0.15), mat('chalk', (0.8, 0.78, 0.72), 0.9, vary=0.15, bump=0.4, emit=(0.8, 0.78, 0.7), emit_k=0.15)
    q = T(-0.42, 0.28, 0.36) @ R(-10)
    box(0.86, 0.05, 1.02, sl, xf=q, bevel=0.01)
    for x in (-0.43, 0.43):
        box(0.08, 0.09, 1.1, fr, xf=q @ T(x, 0, 0), bevel=0.02)
    for z in (-0.51, 0.51):
        box(0.94, 0.09, 0.08, fr, xf=q @ T(0, 0, z), bevel=0.02)
    for i in range(4):
        tube([(-0.28 + i * 0.12, -0.04, 0.3), (-0.27 + i * 0.12, -0.04, 0.06)], 0.016, ch, xf=q, n=6, seg=6)
    tube([(-0.34, -0.045, 0.1), (0.14, -0.045, 0.27)], 0.016, ch, xf=q, n=6, seg=6)
    return dict(pitch=10)


@keepsake
def crier_bell():  # He only ever had good news, and made up the rest.
    pole(m=mat('blackwood', (0.05, 0.035, 0.03), 0.4, vary=0.3, bump=0.2))
    crook(bell_metal())
    big_bell(T(0.52, 0, -0.42) @ R(5), bell_metal(), r=0.62, h=1.0, bands=gold())
    red = cloth('crier', (0.42, 0.05, 0.035), bump=0.3)
    for s, tl in ((-1, 0.62), (1, 0.5)):
        plate([(0, 0), (0.2 * s, 0.13), (0.27 * s, 0.0), (0.2 * s, -0.11)], 0.06, red, xf=T(0.0, -0.06, 0.52), bevel=0.025, smooth_n=24)
        tube([(0.02 * s, -0.06, 0.5), (0.08 * s, -0.12, 0.3), (0.13 * s - 0.04, -0.1, 0.5 - tl)], 0.05, red, n=20, flat=0.35)
    ball(0.075, red, xf=T(0.0, -0.1, 0.52))
    # the news, rolled up
    p = paper()
    q = T(-0.52, -0.05, 0.62) @ R(-38)
    lathe([(0.13, -0.48), (0.135, 0.48)], p, xf=q, solid=0.02)
    lathe([(0.07, -0.47), (0.075, 0.47)], p, xf=q @ T(0.02, 0, 0), solid=0.02)
    plate([(-0.14, -0.47), (0.36, -0.42), (0.4, 0.4), (-0.14, 0.47)], 0.015, p, xf=q @ T(0.02, -0.12, 0), bevel=0.004)
    for z in (0.28, 0.16, 0.04, -0.08, -0.2):
        tube([(0.02, -0.14, z), (0.3 - 0.1 * (z < -0.1), -0.14, z - 0.01)], 0.013, ink(), xf=q, n=5, seg=6)
    return dict(pitch=10)


@keepsake
def cracked_bell():  # It says clank. People came anyway.
    pole(m=oak())
    crook(iron())
    m = patina()
    xf = T(0.46, 0, -0.52) @ R(-7)
    big_bell(xf, m, r=0.7, h=1.1, bands=mat('worn', (0.3, 0.26, 0.12), 0.45, 0.9, vary=0.6, edge=1.2))
    # the crack, from the lip up
    pts = [(-0.02, 0.0), (0.05, 0.16), (-0.04, 0.3), (0.03, 0.46), (-0.02, 0.6), (0.02, 0.76)]
    rad = [0.72, 0.62, 0.56, 0.5, 0.46, 0.44]
    f = [(x - w, -r - 0.02, z) for (x, z), r, w in zip(pts, rad, (0.07, 0.055, 0.045, 0.035, 0.022, 0.004))]
    b = [(x + w, -r - 0.02, z) for (x, z), r, w in zip(pts, rad, (0.07, 0.055, 0.045, 0.035, 0.022, 0.004))]
    mesh(f + b, [(i, i + 1, i + 7, i + 6) for i in range(5)], void(), solid=0.03, xf=xf)
    # wire, to be on the safe side
    st = steel()
    for z, r in ((0.24, 0.6), (0.29, 0.585)):
        ring(r, 0.018, st, xf=xf @ T(0, 0, z) @ R(3))
    tube([(0.12, -0.62, 0.26), (0.2, -0.7, 0.2), (0.16, -0.7, 0.1), (0.24, -0.68, 0.06)], 0.017, st, xf=xf, n=16, seg=8)
    return dict(pitch=9)


@keepsake
def crake_bell():  # Odo Crake's noon bell. Late once, for a wedding. He never said why.
    pole(m=ash())
    crook(gold())
    xf = T(0.5, 0, -0.44)
    big_bell(xf, gold(), r=0.64, h=1.02, bands=bell_metal(), clapper=False)
    # it is lit from inside, as noon is
    flame(0.34, xf=xf @ T(0, 0, -0.34), light=60, k=8)
    ball(0.1, ember(5), xf=xf @ T(0, 0, -0.02))
    # orange blossom, still tied to it
    w = mat('blossom', (0.88, 0.82, 0.7), 0.6, vary=0.05, bump=0, sss=0.3)
    g, eye = mat('leaf', (0.09, 0.16, 0.05), 0.55, vary=0.3), mat('pollen', (0.9, 0.5, 0.06), 0.7, emit=(1, 0.5, 0.05), emit_k=0.4)
    for x, z, k, a in ((-0.02, 0.56, 1.0, 0), (0.2, 0.74, 0.8, 30), (-0.2, 0.36, 0.78, 50), (0.04, 0.28, 0.6, 15)):
        q = T(x, -0.12, z) @ S(k)
        for i in range(5):
            ball(0.1, w, xf=q @ R(i * 72 + a) @ T(0, 0, 0.12), sx=0.75, sy=0.35, sz=1.1, seg=14)
        ball(0.05, eye, xf=q @ T(0, -0.05, 0), seg=12)
    for x, z, a in ((-0.24, 0.62, -50), (0.24, 0.5, 70), (-0.34, 0.2, -110), (0.4, 0.86, 40)):
        plate([(0, 0), (0.08, 0.13), (0, 0.32), (-0.08, 0.13)], 0.02, g, xf=T(x * 0.7, -0.08, z) @ R(a), bevel=0.006, smooth_n=20)
    return dict(pitch=6)


@keepsake
def pike_rope():  # Harl Pike's rope gloves. He took the blame, and did not let go.
    lt = mat('ropeglove', (0.2, 0.1, 0.05), 0.65, vary=0.5, scale=4, bump=0.7, bump_scale=11)
    rp = cloth('hemp', (0.5, 0.36, 0.19), bump=1.0, bump_scale=20)
    # the rope comes down past both of them, burning a little where he held it
    for ph in (0, PI * 2 / 3, PI * 4 / 3):
        pts = [(0.06 + 0.055 * math.cos(ph + t * 0.62) - 0.06 * math.sin(t * 0.13), 0.02 + 0.055 * math.sin(ph + t * 0.62), 1.2 - t * 0.047) for t in range(52)]
        tube(pts, 0.052, rp, n=150, seg=10)
    a, b = T(-0.36, -0.24, 0.42) @ R(62) @ S(1.02), T(0.5, -0.26, -0.42) @ R(-66) @ S(1.02)
    for q, right in ((a, True), (b, False)):
        glove(lt, q, right=right, cuff=leather(), short=0.86, fat=1.08, thumb=1.1)
        for x in (-0.1, 0.06):
            tube([(x, -0.12, 0.2), (x * 0.8, -0.13, -0.1)], 0.016, bone(), xf=q, n=6, seg=6)
    for x, z in ((0.02, 0.44), (0.12, -0.4), (0.04, 0.02)):
        ball(0.05, ember(5), xf=T(x, -0.08, z), sz=1.6, seg=12)
    flame(0.24, xf=T(0.06, -0.1, 0.06), light=26, k=8)
    tube([(0.1, 0, -1.18), (0.3, -0.1, -1.24), (0.62, -0.1, -1.12), (0.5, 0.1, -1.0), (0.1, 0.12, -1.1)], 0.085, rp, n=50)
    return dict(pitch=8)


@keepsake
def tarn_plugs():  # Mossy Tarn's ear flaps. "What?" he said, for thirty years, and was happy.
    lt = mat('flap', (0.27, 0.13, 0.06), 0.55, vary=0.45, bump=0.5, bump_scale=11)
    wool = mat('fleece', (0.72, 0.62, 0.45), 0.95, vary=0.2, scale=12, bump=1.0, bump_scale=9, sheen=0.6)
    lathe(curve_prof([(0.001, 0.98), (0.3, 0.94), (0.56, 0.74), (0.68, 0.42), (0.7, 0.16)], 34), lt, solid=0.05, lining=wool, squash=0.92)
    for a in range(0, 180, 60):       # it was sewn out of six
        a = math.radians(a + 30)
        pts = [(math.cos(a) * r * 1.02, math.sin(a) * r * 0.94, z) for r, z in ((0.7, 0.16), (0.68, 0.42), (0.56, 0.74), (0.3, 0.95), (0, 0.99))]
        tube(pts + [(-x, -y, z) for x, y, z in pts[-2::-1]], 0.02, leather(), n=60, seg=8)
    ball(0.07, brass(), xf=T(0, 0, 1.0))
    g = rng(3)
    for i in range(30):
        a = 2 * PI * i / 30
        ball(0.09 * g.uniform(0.85, 1.2), wool, xf=T(0.7 * math.cos(a), 0.65 * math.sin(a), 0.17), seg=12, bumps=0.12, seed=i)
    for s in (-1, 1):
        q = T(0.66 * s, -0.12, -0.18) @ R(-7 * s)
        plate([(-0.24, 0.36), (0.24, 0.36), (0.27, 0.0), (0.18, -0.34), (0, -0.46), (-0.18, -0.34), (-0.27, 0.0)], 0.13, lt, xf=q, bevel=0.05, smooth_n=50)
        plate([(-0.17, 0.3), (0.17, 0.3), (0.19, 0.0), (0.12, -0.26), (0, -0.35), (-0.12, -0.26), (-0.19, 0.0)], 0.1, wool, xf=q @ T(0.02 * -s, -0.07, 0), bevel=0.05, smooth_n=50)
        # the plug itself: beeswax, and one that has begun to burn
        lathe(curve_prof([(0.001, 0.16), (0.09, 0.13), (0.12, 0), (0.1, -0.12), (0.001, -0.14)], 18), wax(), xf=q @ T(0, -0.16, 0.02) @ R(90, 'X'))
        tube([(0, 0, -0.42), (-0.06 * s, -0.04, -0.68), (-0.3 * s, -0.08, -0.82)], 0.028, leather(), xf=q, n=20, seg=8)
    tube([(0.66, -0.16, 0.02), (0.66, -0.36, 0.05)], 0.012, ink(), n=4, seg=6)
    flame(0.26, xf=T(0.6, -0.34, 0.03), light=30, k=8)
    return dict(pitch=8)


OWN = ['hand_bell', 'school_bell', 'crier_bell', 'cracked_bell', 'crake_bell', 'pike_rope', 'tarn_plugs']
assert all(n in ICONS for n in OWN) and all(f'ringer_{i}' in SKILLS for i in range(7))
