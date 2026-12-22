"""The Bidder's pictures: seven skills, four staffs and three cherished things. What she does is cold and pale, never fire:
people come out of the dark. Skills are named bidder_0 .. bidder_6 by their place on the bar."""
from keepsakes import band, buttons, coat, hanger_peg
from lib import *
from skills import EMPTY, PX, X, Z, fill, noise, over, picture, step

SKILLS = {}
KEEPSAKES = {}


def skill(f):
    SKILLS[f.__name__] = f
    return f


def keepsake(f):
    KEEPSAKES[f.__name__] = f
    return f


def frost(d, k=1.0):
    """Density to light, as `fire` in skills.py, but the light of snow: thin is blue-grey, thick is bone."""
    d = np.clip(d, 0, 1.4)
    hot = 0.9 + 3.4 * np.clip(d, 0, 1.2)[..., None] ** 3
    rgb = np.stack([0.62 * d ** 1.5, 0.86 * d ** 1.2, 1.15 * d], -1) * hot * k
    a = 1 - np.exp(-2.6 * d)
    return np.concatenate([rgb * a[..., None], a[..., None]], -1)


def dark(d):
    d = np.clip(d, 0, 1)
    return np.concatenate([np.stack([0.012 * d, 0.014 * d, 0.02 * d], -1), d[..., None]], -1)


def ringlight(cx, cz, r, w, flat=1.0, seed=3):
    e = np.hypot(X - cx, (Z - cz) / flat)
    return np.exp(-((e - r) / w) ** 2) * (0.6 + 0.7 * noise(X * 4, Z * 4, seed))


black = lambda: cloth('crape', (0.02, 0.02, 0.024), bump=0.5)
white = lambda: cloth('linen', (0.72, 0.68, 0.6), bump=0.5)
felt = lambda: mat('hat', (0.022, 0.022, 0.027), 0.38, vary=0.3, bump=0.12, bump_scale=60)


def ribbons(x, z, side=1, long=0.8, seed=0, two=True):
    """Crape tied to a staff, falling and blowing a little."""
    for i, m in enumerate((black(), white()) if two else (black(),)):
        s = side * (1 if i == 0 else 0.62)
        d = i * 0.1
        pts = [(x, -0.08, z), (x + s * 0.16, -0.12 - d, z + 0.03), (x + s * 0.27, -0.13 - d, z - long * 0.2), (x + s * 0.2, -0.12 - d, z - long * 0.42), (x + s * 0.36, -0.13 - d, z - long * 0.62), (x + s * (0.3 + d), -0.12 - d, z - long * 0.82), (x + s * (0.46 + d), -0.1 - d, z - long)]
        tube(pts, [0.03, 0.055, 0.066, 0.06, 0.068, 0.06, 0.066], m, n=60, seg=10, flat=0.2)
        # the bow
        for q in (-1, 1):
            tube([(x, -0.1, z), (x + q * 0.13, -0.17 - d, z + 0.1 + d * 0.4), (x + q * 0.2, -0.16 - d, z + 0.01), (x, -0.1, z)], [0.02, 0.045, 0.045, 0.02], m, n=30, seg=8, flat=0.3)
    ring(0.1, 0.035, black(), xf=T(x, 0, z) @ R(-14 * side), wide=2.2)


def hat(x, y, z, k=1.0, tilt=0, band_=True):
    xf = T(x, y, z) @ R(tilt) @ S(k)
    f = felt()
    lathe(curve_prof([(0.001, 0.62), (0.3, 0.62), (0.34, 0.58), (0.31, 0.3), (0.31, 0.06), (0.36, 0.02), (0.56, 0.05), (0.57, 0.02), (0.33, -0.03), (0.3, 0.0)], 44), f, xf=xf)
    if band_:
        ring(0.325, 0.022, black(), xf=xf @ T(0, 0, 0.13), wide=4)


def staff(m, foot, head, r=0.06):
    tube([(foot[0], 0, foot[1]), (head[0], 0, head[1])], [r * 0.85, r, r], m, n=20, seg=18)


# -------------------------------------------------------------------- skills

@skill
def bidder_0():  # Knock: the foot of the staff on a board, and the sound going out from it.
    b = mat('staff', (0.03, 0.026, 0.026), 0.35, vary=0.2, bump=0.1)
    staff(b, (0.02, -0.5), (0.62, 1.2), 0.095)
    ring(0.12, 0.05, brass(), xf=T(0.03, 0, -0.42) @ R(19.4), wide=2)
    ribbons(0.44, 0.7, 1, 0.75)
    box(1.7, 0.5, 0.12, oak(), xf=T(0, 0.05, -0.62), bevel=0.03)
    obj = picture()
    d = sum(ringlight(0, -0.52, r, 0.05 + 0.012 * i, 0.52, 4 + i) * k for i, (r, k) in enumerate(((0.42, 1.0), (0.78, 0.75), (1.16, 0.45))))
    burst = np.exp(-(np.hypot(X, (Z + 0.5) / 0.7) / 0.2) ** 2)
    return over(frost(burst * 1.2), over(obj, frost(d)))


@skill
def bidder_1():  # Ask: a door open a hand's breadth, and somebody on the other side.
    o = oak()
    for x in (-0.78, 0.78):
        box(0.2, 0.3, 2.35, o, xf=T(x, 0.1, 0), bevel=0.03)
    box(1.76, 0.3, 0.2, o, xf=T(0, 0.1, 1.14), bevel=0.03)
    dr = mat('door', (0.07, 0.065, 0.075), 0.55, vary=0.4, bump=0.5)
    xf = T(-0.66, 0.05, 0) @ R(-34, 'Z')
    for i in range(4):
        box(0.27, 0.1, 2.05, dr, xf=xf @ T(0.14 + i * 0.28, 0, 0), bevel=0.022)
    for z in (0.62, -0.62):
        box(1.12, 0.05, 0.12, iron(), xf=xf @ T(0.56, -0.07, z), bevel=0.015)
    ring(0.15, 0.038, brass(), xf=xf @ T(0.86, -0.12, 0.05) @ R(90, 'X'))
    obj = picture()
    open_ = step(0.2, 0.32, X) * step(0.7, 0.62, X) * step(-1.05, -0.98, Z) * step(1.04, 0.98, Z)
    who = fill([(0.36, -1.05), (0.36, 0.25), (0.44, 0.42), (0.44, 0.62), (0.36, 0.64), (0.36, 0.68), (0.42, 0.7), (0.42, 0.98), (0.7, 0.98), (0.7, -1.05)], 0.02)
    lit = frost(open_ * (0.75 + 0.35 * noise(X * 2, Z * 2, 5)) * 1.0)
    spill = np.exp(-((X - 0.42 - (-(Z + 1.0)) * 0.2) / 0.3) ** 2) * step(-0.95, -1.35, Z) * 0.6
    return over(obj, over(dark(who * open_ * 0.92), lit)) + frost(spill) * (1 - np.clip(obj[..., 3:4], 0, 1))


@skill
def bidder_2():  # Lift Together: a bier, and hands under it.
    xf = T(0, 0, 0.18) @ R(9)
    o = oak()
    for y in (-0.34, 0.34):
        tube([(-1.32, y, 0), (1.32, y, 0)], 0.06, o, xf=xf, n=10)
    for x in (-0.8, -0.4, 0, 0.4, 0.8):
        box(0.24, 0.86, 0.06, o, xf=xf @ T(x, 0, 0.05), bevel=0.015)
    robe([(0.4, 0.62, 0.2, 0), (0.36, 0.82, 0.32, 0), (0.12, 0.92, 0.42, 0), (-0.16, 0.95, 0.46, 0)], black(), pleats=9, amp=0.04, seed=3, xf=xf)
    skin, cuff = mat('hand', (0.6, 0.48, 0.4), 0.6, vary=0.15, sss=0.2), white()
    for x in (-1.08, 1.08):
        c = xf @ T(x, -0.36, 0)
        tube([(0, 0, -0.62), (0, 0, -0.16)], [0.15, 0.13], black(), xf=c, n=10)
        ring(0.12, 0.04, cuff, xf=c @ T(0, 0, -0.16), wide=1.6)
        ball(0.13, skin, xf=c @ T(0, -0.02, -0.02), sy=0.9)
        for k in range(4):
            tube([(-0.09 + k * 0.06, -0.1, -0.05), (-0.09 + k * 0.06, -0.13, 0.05), (-0.09 + k * 0.06, -0.04, 0.1)], 0.032, skin, xf=c, n=10, seg=8)
    obj = picture()
    up = np.zeros_like(X)
    for x, h, k in ((-0.62, 0.62, 0.8), (-0.22, 0.85, 1.0), (0.2, 0.9, 1.0), (0.6, 0.7, 0.8)):
        zz = Z - 0.62 + x * 0.14
        up = np.maximum(up, k * np.exp(-((X - x) / (0.055 * np.clip(1.1 - zz / h, 0.05, 1))) ** 2) * step(0, 0.12, zz) * step(h, h * 0.35, zz))
    under = np.exp(-((X / 1.2) ** 2 + ((Z + 1.02) / 0.1) ** 2)) * 0.8
    return over(obj, frost(up * 0.95 + under))


@skill
def bidder_3():  # Close Ranks: hats, seen from above, all the way round.
    n = 6
    for i in range(n):
        a = 2 * PI * i / n + 0.26
        x, y = math.sin(a) * 0.86, -math.cos(a) * 0.86
        hat(x, y, -0.1, 0.78, tilt=0)
        ball(0.36, black(), xf=T(x, y, -0.42), sz=0.62)
        ring(0.33, 0.05, white(), xf=T(x, y, -0.42), wide=1.2)
    obj = picture(pitch=52)
    g = np.exp(-(np.hypot(X, Z / 0.85) / 0.36) ** 2)
    d = g * 1.15 + ringlight(0, 0, 1.28, 0.05, 0.86, 6) * 0.9
    return over(obj, frost(d))


@skill
def bidder_4():  # Black Horse: out of the dark, with his plume up.
    head = [(-0.98, -0.36), (-1.04, -0.14), (-0.9, 0.06), (-0.62, 0.3), (-0.36, 0.6), (-0.2, 0.78), (-0.16, 1.04), (0.0, 0.86), (0.1, 0.96), (0.14, 0.74), (0.42, 0.5), (0.7, 0.1), (0.92, -0.42), (1.02, -1.1), (-0.12, -1.1), (-0.12, -0.72), (-0.22, -0.38), (-0.42, -0.28), (-0.62, -0.36), (-0.8, -0.46)]
    hide = mat('hide', (0.045, 0.045, 0.055), 0.36, vary=0.35, bump=0.15, bump_scale=30)
    for y, k in ((0.0, 0.05), (-0.1, 0.05), (-0.17, 0.045)):  # built up in layers, so the cheek stands out
        q = 1 - abs(y) * 0.55
        plate([((a + 0.02) * q - 0.02, (b + 0.12) * q - 0.12) for a, b in head], 0.14, hide, bevel=k, smooth_n=120, xf=T(0, y, 0))
    le, br = leather(), brass()
    for a, b in (((-0.86, 0.1), (-0.62, -0.34)), ((-0.3, 0.66), (-0.16, -0.42)), ((-0.72, -0.02), (-0.2, 0.36))):
        tube([(a[0], -0.23, a[1]), ((a[0] + b[0]) / 2, -0.25, (a[1] + b[1]) / 2), (b[0], -0.23, b[1])], 0.035, le, n=12, flat=0.6)
    ring(0.09, 0.026, br, xf=T(-0.62, -0.25, -0.3) @ R(90, 'X'))
    ball(0.055, mat('eyeball', (0.9, 0.95, 1), 0.15, vary=0, bump=0, emit=(0.7, 0.86, 1), emit_k=2.4), xf=T(-0.36, -0.22, 0.28))
    pl = cloth('plume', (0.72, 0.7, 0.66), bump=1.2, bump_scale=40)
    for k in range(5):
        s = k - 2
        tube([(-0.05, 0, 0.88), (0.0 + s * 0.08, -0.02 * s, 1.12), (0.12 + s * 0.14, 0, 1.28 - abs(s) * 0.05), (0.26 + s * 0.15, 0, 1.18 - abs(s) * 0.08)], [0.02, 0.07, 0.08, 0.02], pl, n=20, seg=10)
    obj = picture(rim=1.7)
    mane = np.zeros_like(X)
    q = noise(X * 1.3 + 4, (Z - X * 0.35) * 8, 12, 3)
    back = step(0.12, 0.5, X - 0.42 + (Z - 0.5) * 0.55) * step(1.45, 0.7, X) * step(-1.2, -0.8, Z) * step(1.0, 0.5, Z)
    mane = back * np.clip(q * 1.7 - 0.55, 0, 1)
    breath = np.exp(-(((X + 1.18) / 0.22) ** 2 + ((Z + 0.36) / 0.13) ** 2)) * (0.4 + 0.9 * noise(X * 5, Z * 5, 8))
    return over(frost(breath * 0.75), over(obj, frost(mane * 0.95)))


@skill
def bidder_5():  # The Whole Village: every door there is, open.
    out = EMPTY
    for i, (x, z, k) in enumerate(((-0.92, 0.32, 0.72), (0.0, 0.62, 0.7), (0.92, 0.32, 0.72), (-0.5, -0.12, 0.95), (0.5, -0.12, 0.95), (0.0, -0.66, 1.25))):
        w, h = 0.27 * k, 0.44 * k
        arch = fill([(x - w, z - h), (x - w, z + h * 0.35)] + [(x - w * math.cos(a), z + h * 0.35 + w * math.sin(a)) for a in np.linspace(0, PI, 24)] + [(x + w, z - h)], 0.01)
        house = fill([(x - w * 1.75, z - h), (x - w * 1.75, z + h * 0.85), (x, z + h * 1.95), (x + w * 1.75, z + h * 0.85), (x + w * 1.75, z - h)], 0.012)
        b = z - h
        man = fill([(x - w * 0.52, b), (x - w * 0.55, z + h * 0.08), (x - w * 0.2, z + h * 0.24), (x - w * 0.2, z + h * 0.42), (x - w * 0.46, z + h * 0.44), (x - w * 0.46, z + h * 0.5), (x - w * 0.26, z + h * 0.5), (x - w * 0.26, z + h * 0.88), (x + w * 0.26, z + h * 0.88), (x + w * 0.26, z + h * 0.5), (x + w * 0.46, z + h * 0.5), (x + w * 0.46, z + h * 0.44), (x + w * 0.2, z + h * 0.42), (x + w * 0.2, z + h * 0.24), (x + w * 0.55, z + h * 0.08), (x + w * 0.52, b)], 0.008)
        edge = np.clip(house - gaussian_filter(house, 5), 0, 1) * 1.7
        glow = arch * (0.72 + 0.5 * np.exp(-((Z - z) / h) ** 2)) * (0.8 + 0.12 * i / 5)
        spill = np.exp(-(((X - x) / (w * 1.4)) ** 2 + ((Z - b) / (0.075 * k)) ** 2)) * 0.6
        out = over(dark(house * 0.97), out)
        out = over(frost(np.maximum(edge * (0.35 + 0.35 * noise(X * 5, Z * 5, i)), spill)), out)
        out = over(dark(man * 0.98), over(frost(glow * 1.02), out))
    return out.astype(np.float32)


@skill
def bidder_6():  # Excuse Me: one hat raised, and she is on the other side already.
    hat(0.46, 0, 0.1, 1.2, tilt=24)
    ribbons(0.02, 0.2, -1, 0.95, two=True)
    obj = picture()
    cx, cz = 0.1, -0.05
    th, r = np.degrees(np.arctan2(Z - cz, X - cx)), np.hypot(X - cx, (Z - cz) / 0.8)
    th = np.where(th < -100, th + 360, th)
    d = np.zeros_like(X)
    for r0, a0, a1, w in ((1.12, 100, 250, 0.075), (0.88, 120, 235, 0.05), (1.12, -80, 40, 0.075), (0.88, -65, 25, 0.045)):
        t = np.clip((th - a0) / (a1 - a0), 0, 1)
        d = np.maximum(d, np.exp(-((r - r0) / (w * (0.25 + 0.9 * t))) ** 2) * step(a0, a0 + 25, th) * step(a1, a1 - 12, th) * (0.35 + 0.9 * t))
    return over(obj, frost(d * (0.7 + 0.5 * noise(X * 5, Z * 5, 4))))


# ------------------------------------------------------------------- staffs

@keepsake
def ribbon_staff():  # Black one side, white the other. It depends who died.
    a, b = (-0.6, -1.1), (0.4, 1.0)
    st = mat('painted', (0.024, 0.022, 0.024), 0.32, vary=0.2, bump=0.1)
    staff(st, a, b, 0.075)
    ball(0.13, brass(), xf=T(0.44, 0, 1.08))
    ring(0.09, 0.035, brass(), xf=T(-0.55, 0, -0.98) @ R(25.5), wide=2.4)
    ribbons(0.24, 0.66, 1, 1.25)
    ribbons(0.24, 0.66, -1, 0.85)
    return dict(rim=1.2)


@keepsake
def hall_stand():  # It had held a lot of hats.
    m = oak()
    a = R(-24)
    lathe(curve_prof([(0.001, -1.25), (0.1, -1.22), (0.13, -1.1), (0.075, -1.0), (0.085, -0.6), (0.14, -0.48), (0.08, -0.38), (0.075, 0.2), (0.13, 0.3), (0.085, 0.42), (0.08, 0.8), (0.15, 0.95), (0.1, 1.08), (0.001, 1.15)], 80), m, xf=a)
    for s, z in ((1, 0.62), (-1, 0.5)):
        tube([(0, 0, z), (s * 0.2, -0.02, z - 0.04), (s * 0.34, -0.04, z + 0.06), (s * 0.38, -0.04, z + 0.2)], [0.05, 0.045, 0.04, 0.035], brass(), xf=a, n=24)
        ball(0.06, brass(), xf=a @ T(s * 0.385, -0.04, z + 0.23))
    hat(-0.12, -0.12, 0.68, 0.72, tilt=-14)
    return dict(rim=1.2)


@keepsake
def curtain_pole():  # She drew them herself, when she heard you on the path.
    a, b = (-1.12, 0.2), (0.78, 0.94)
    k = (b[1] - a[1]) / (b[0] - a[0])
    staff(oak(), a, b, 0.07)
    xf = T(b[0], 0, b[1]) @ R(68.7)
    lathe(curve_prof([(0.06, -0.06), (0.11, 0.0), (0.06, 0.06), (0.15, 0.2), (0.12, 0.34), (0.001, 0.42)], 30), brass(), xf=xf)
    cu = cloth('curtain', (0.3, 0.32, 0.36), bump=0.9)
    for i in range(6):
        t = 0.2 + i * 0.125
        x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        ring(0.125, 0.022, brass(), xf=T(x, 0, z - 0.03) @ R(68.7))
    # it hangs straight down from a pole that is not level
    rows = [(0.0, 0.64, 0.05, 0), (-0.35, 0.6, 0.09, 0), (-0.85, 0.63, 0.11, 0), (-1.42, 0.68, 0.13, 0)]
    lean = Matrix(((1, 0, 0, 0), (0, 1, 0, 0), (k, 0, 1, 0), (0, 0, 0, 1)))
    robe(rows, cu, pleats=11, amp=0.2, seed=5, xf=T(-0.14, 0.0, 0.46) @ lean)
    return dict(rim=1.15)


@keepsake
def walking_stick():  # He said he could manage without it, and sat down.
    w = mat('thorn', (0.085, 0.045, 0.026), 0.42, vary=0.4, bump=0.5, bump_scale=9)
    tube([(-0.46, 0, -1.12), (-0.18, 0, -0.42), (0.08, 0, 0.3), (0.2, 0, 0.72), (0.4, 0, 1.0), (0.68, 0, 0.98), (0.8, 0, 0.7), (0.72, 0, 0.5)], [0.05, 0.06, 0.07, 0.078, 0.085, 0.09, 0.088, 0.075], w, n=70, seg=20)
    for x, z, r in ((-0.27, -0.63, 0.045), (-0.02, 0.02, 0.05), (0.12, 0.46, 0.045)):
        ball(r, w, xf=T(x + 0.05, -0.03, z))
    ring(0.062, 0.03, brass(), xf=T(-0.42, 0, -1.02) @ R(21.8), wide=2.6)
    ribbons(0.1, 0.36, 1, 0.62, two=False)
    return {}


# --------------------------------------------------------------- cherished

@keepsake
def moss_staff():  # Crispin Moss's door staff. Three knocks. You knew it was him, and what about.
    a, b = (-0.7, -1.12), (0.3, 0.62)
    st = mat('worn', (0.05, 0.034, 0.024), 0.4, vary=0.4, bump=0.35)
    staff(st, a, b, 0.085)
    # a door knocker for a head: a brass hand holding a ball
    br = brass()
    ring(0.12, 0.045, br, xf=T(b[0] - 0.03, 0, b[1] - 0.04) @ R(29.9), wide=2)
    xf = T(b[0], 0, b[1]) @ R(29.9)
    lathe(curve_prof([(0.1, 0), (0.13, 0.08), (0.1, 0.2), (0.15, 0.3)], 20), br, xf=xf)
    ball(0.23, br, xf=xf @ T(0, 0, 0.5))
    for k in range(4):
        g = -0.36 + k * 0.24
        tube([(g * 0.4, -0.12, 0.26), (g * 0.75, -0.25, 0.46), (g * 0.7, -0.2, 0.68)], [0.055, 0.052, 0.04], br, xf=xf, n=18, seg=10)
    ribbons(0.1, 0.24, 1, 1.0)
    flame(0.34, xf=T(0.62, 0.02, 1.1), light=26)
    return dict(rim=1.15)


@keepsake
def best_coat():  # Everybody's best coat. Kept for weddings. Worn to these.
    bk = cloth('best', (0.035, 0.036, 0.048), bump=0.5)
    hanger_peg()
    coat(bk, cloth('best_in', (0.42, 0.38, 0.32)), w=0.52, waist=0.42, hemw=0.56, hem=-0.98, gap=8, lower=30, pleats=4, amp=0.03, seed=8)
    # the white band on the arm, and a flower that has been in the buttonhole since some June
    for s in (1,):
        ring(0.178, 0.04, white(), xf=T(s * 0.585, -0.03, 0.2) @ R(-9 * s), wide=2.6)
    pet = mat('petal', (0.9, 0.86, 0.78), 0.6, vary=0.05, bump=0, sss=0.3)
    for k in range(6):
        a = 2 * PI * k / 6
        ball(0.062, pet, xf=T(-0.25 + math.cos(a) * 0.075, -0.37, 0.46 + math.sin(a) * 0.075), sy=0.5)
    ball(0.045, mat('eye', (0.9, 0.36, 0.04), 0.7, emit=(1, 0.34, 0.04), emit_k=1.6), xf=T(-0.25, -0.41, 0.46), sy=0.6)
    buttons(brass(), [(0.05, -0.37, 0.1), (0.05, -0.38, -0.08)], 0.05)
    return dict(rim=1.2)


@keepsake
def wake_ring():  # Nan Orchard's wake ring. Nobody left hers hungry, or before four.
    band(gold(), R0=0.74, r=0.12, wide=2.0)
    # a loaf on it where a stone would be, with one light stuck in
    crust = mat('crust', (0.42, 0.2, 0.07), 0.6, vary=0.4, bump=0.6, bump_scale=9)
    ball(0.36, crust, xf=T(0, -0.1, 0.72), sx=1.15, sy=0.85, sz=0.66, bumps=0.03, seed=5)
    ln = cloth('cut', (0.86, 0.7, 0.46), bump=0.6)
    for x in (-0.17, 0.02, 0.2):
        tube([(x - 0.06, -0.32, 0.86), (x, -0.2, 0.95), (x + 0.06, -0.02, 0.96)], 0.026, ln, n=12, seg=8, flat=0.6)
    candle(0.2, 0.05, xf=T(0.02, -0.08, 0.92), drips=2, seed=3)
    flame(0.3, xf=T(0.02, -0.08, 1.16), light=26)
    return dict(pitch=18)
