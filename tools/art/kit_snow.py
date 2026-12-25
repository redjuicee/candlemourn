"""The Round: a village up a lane, under snow, at night. Low cottages with one lit window, holly, dry walls, washing gone stiff, six doors, a pond.

Built and packed by kit.py --snow into kit_snow.glb. Wall pieces keep the abbey's grid (2 m long, 0.5 m deep, face towards +z, origin at the
foot of the face). The eaves are low, at 2.45 m, and the roofs lean away from the camera, so that they never hide the floor behind.
Everything flat has its snow on it (`cap`), and only what is warm glows."""
import math

import numpy as np
from kit_house import CHARCOAL, GREEN, INDIGO, LINEN, MADDER, MUSTARD, PLUM, cloth, sheet
from kit_props import wood
from kit_school import brown, strip, upright
from kit_stone import orient, quad, rect
from kit_weir import ball, lantern, leafstrip, rope
from layout import SLABS
from mesh import A, PI, Part, Piece, lathe, panel_stone, rng_of, slab_cut, stone, tube, xf

EAVE = 2.45
WHITE = dict(wear=0, soot=0.0, angle=80)


def cap(r, w, d, h, nx=5, nz=4, ends=True, hang=0.035, rough=0.18, tilt=0.0):
    """Snow on something w long and d deep, its top at y 0: a cushion, round over its edges and tucked in under them, here thick and there thin. tilt: how much the back is higher."""
    nx, th = max(nx, int(round(w / 0.19))), np.linspace(-PI / 2, PI / 2, (max(nz, 5) if d > 0.2 else 3) + 1)
    f1, f2, a1, a2, a3 = r.uniform(3.0, 5.0), r.uniform(7.0, 10.0), *r.uniform(0, 2 * PI, 3)
    soft = lambda c, k: math.copysign(abs(c) ** k, c)
    half, drop = d / 2 + 0.030, max(hang, 0.004)
    v = []
    for i in range(nx + 1):
        u = i / nx
        x = (u - 0.5) * (w + (0.05 if ends else 0))
        m = min(1.0, min(u, 1 - u) * w / 0.22)                                  # 0 at both ends: what lies there meets the next one
        e = max(0.0, 1 - abs(2 * u - 1) ** 7) ** 0.5 if ends else 1.0
        k = 1 + 1.6 * rough * m * (0.65 * math.sin(f1 * x + a1) + 0.35 * math.sin(f2 * x + a2))
        out = 0.022 * m * math.sin(f2 * 0.8 * x + a3) + 0.012 * m * math.sin(19 * x + a1)
        low = drop * (1 + 0.55 * m * math.sin(f1 * 2.1 * x + a2))
        row = [(-half + 0.05, -low * 0.7)] + [(soft(math.sin(q), 0.62) * half, -low + (h * k * e + low) * abs(math.cos(q)) ** 0.62 if 0 < j < len(th) - 1 else -low) for j, q in enumerate(th)] + [(half - 0.05, -low * 0.7)]
        for z, y in row:
            s = z / half
            v.append((x, y + (0.5 - s * 0.5) * tilt, z * (0.86 + 0.14 * e if ends else 1) + out * s))
    n = len(th) + 2
    f = [t for i in range(nx) for j in range(n - 1) for a in [i * n + j] for t in ((a, a + 1, a + n + 1), (a, a + n + 1, a + n))]
    return orient(Part(v, f, 'snow', tint=0.8, **WHITE), (0, 1, 0.02))


def mound(r, rx, rz, h, sides=9, y=0.0):
    k = r.uniform(0, 6)
    return lathe([(0.94, y - 0.02), (1.0, h * 0.10), (0.95, h * 0.42), (0.74, h * 0.76), (0.38, h * 0.96), (0.0, h)], max(sides, 12), 'snow', tint=0.8, wobble=lambda a, yy: 1 + 0.10 * np.sin(2 * a + k) + 0.06 * np.sin(3 * a - k) + 0.025 * np.sin(5 * a + 2 * k), **WHITE).moved(np.diag([rx, 1, rz, 1.0]))


def icicles(p, r, xs, y, z):
    for x in xs:
        l = r.uniform(0.07, 0.26)
        p.add(lathe([(0.0, -l), (0.010, -l * 0.5), (0.020, 0.0)], 4, 'snow', soot=0, wear=0, tint=1.0, emit=0.05, angle=80).moved(xf((x, y, z))))


def field(half, n, height, layer, r, y=0.0, **kw):
    """A square of ground, its rim at y so that squares meet."""
    g = np.linspace(-half, half, n + 1)
    v = [(x, y + (0 if a in (0, n) or b in (0, n) else r.uniform(*height)), z) for b, z in enumerate(g) for a, x in enumerate(g)]
    f = [t for j in range(n) for i in range(n) for a in [j * (n + 1) + i] for t in ((a, a + n + 2, a + 1), (a, a + n + 1, a + n + 2))]
    kw = {'wear': 0, 'angle': 80, 'soot': 0.0, 'tint': 0.8, **kw}
    return orient(Part(v, f, layer, **kw), (0, 1, 0))


# underfoot -------------------------------------------------------------------------------------------------------

def ground(name, seed, n, height, layer, **kw):
    p = Piece(name, ground=False, tile='floor', ao_reach=0.05, ao_power=0.3)
    return p.add(field(1.0, n, height, layer, rng_of(seed), **kw))


def snowbed_a():
    return ground('snowbed_a', 4001, 8, (-0.012, 0.020), 'snow')


def snowbed_b():
    return ground('snowbed_b', 4003, 8, (-0.020, 0.032), 'snow')


def lane_a():
    return ground('lane_a', 4007, 6, (-0.022, 0.004), 'trodden')


def lane_b():
    """Walked by more people than the other."""
    return ground('lane_b', 4011, 6, (-0.030, 0.000), 'trodden')


def yard(name, seed, deep=()):
    """Flags swept for the horses, snow in the joints."""
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.3, ao_power=0.7)
    for i, (x0, z0, x1, z1) in enumerate(SLABS):
        if i in deep:
            continue
        q = rect(x0 - 1 + 0.012, z0 - 1 + 0.012, x1 - 1 - 0.012, z1 - 1 - 0.012)
        p.add(panel_stone(q, r.uniform(-0.012, 0.004), -0.05, r, bevel=0.03, chip=0.0, nick=0.0, tilt=0.006, bulge=0.006, plane='xz', layer='slab', soot=0.12))
    return p.add(field(1.0, 4, (-0.004, 0.004), 'trodden', r, y=-0.014))


def yard_a():
    return yard('yard_a', 4019)


def yard_b():
    return yard('yard_b', 4021, (3, 6))


def ice_a():
    p = Piece('ice_a', ground=False, tile='floor', ao_reach=0.05, ao_power=0.3)
    return p.add(field(1.0, 1, (0, 0), 'trodden', rng_of(4027), y=-0.03, tint=1.0))


def brook(name, seed, stones=()):
    """The brook going over its bed, black. It only goes over your boots."""
    r = rng_of(seed)
    p = Piece(name, ground=False, tile='floor', ao_reach=0.05, ao_power=0.3)
    p.add(field(1.0, 5, (-0.012, 0.010), 'trodden', r, y=-0.06, soot=0.42, tint=0.4))
    for _ in range(4):
        x, z = r.uniform(-0.8, 0.8, 2)
        if not any(math.hypot(x - a, z - b) < 0.5 for a, b, _ in stones):
            p.add(ball(r, x, -0.05, z, 0.10, dye=0, soot=0.35, layer='rough'))
    for x, z, swept in stones:
        k = r.uniform(0, 6)
        p.add(lathe([(0.47, -0.10), (0.46, 0.0), (0.41, 0.035), (0.0, 0.04)], 11, 'slab', angle=40, soot=0.05 if swept else 0.3, tint=0.9, wobble=lambda a, y: 1 + 0.07 * np.sin(3 * a + k)).moved(xf((x, 0, z))))
        if not swept:
            p.add(mound(r, 0.41, 0.40, 0.065, 9).moved(xf((x, 0.034, z))))
    return p


def brook_a():
    return brook('brook_a', 4049)


def brook_step():
    return brook('brook_step', 4051, ((-0.08, 0.5, False), (0.10, -0.5, False)))


def brook_swept():
    return brook('brook_swept', 4057, ((0.04, 0.5, True), (-0.10, -0.5, False)))


# walls -----------------------------------------------------------------------------------------------------------

def cobface(r, x0, y0, x1, y1, n=3, m=3, z=0.0, soot=None):
    xs, ys = np.linspace(x0, x1, n + 1), np.linspace(y0, y1, m + 1)
    v = [(x, y, z + (0 if i in (0, n) else r.uniform(-0.018, 0.018))) for y in ys for i, x in enumerate(xs)]
    f = [t for j in range(m) for i in range(n) for a in [j * (n + 1) + i] for t in ((a, a + 1, a + n + 2), (a, a + n + 2, a + n + 1))]
    return orient(Part(v, f, 'cob', soot=soot or (lambda q: np.clip(0.34 - q[:, 1] * 0.22, 0, 0.34) + np.clip((q[:, 1] - 2.0) * 0.6, 0, 0.3)), wear=0, tint=r.random(), angle=80), (0, 0, 1))


def eaves(p, r, hip=0, way=1):
    """A plate, rafters' feet, and a hand and a half of snow going away over them. hip: the end where the row turns away and the next roof meets this one; way: 1 round a corner of the house, -1 into a corner of the yard."""
    p.add(brown(2.0, 0.13, 0.12, r, bevel=0.012, drop=('+x', '-x', '-z'), soot=0.35), m=xf((0, EAVE - 0.03, 0.05)))
    for x in (-0.66, 0.0, 0.66):
        p.add(brown(0.34, 0.09, 0.08, r, bevel=0.0, drop=('-x',), soot=0.35), m=xf((x, EAVE + 0.02, 0.16), ry=-90))
    p.add(quad((-1, EAVE + 0.07, 0.0), (1, EAVE + 0.07, 0.0), (1, EAVE + 0.03, 0.36), (-1, EAVE + 0.03, 0.36), 'wood', soot=0.8))
    prof = [(0.36, EAVE + 0.02), (0.43, EAVE + 0.09), (0.40, EAVE + 0.20), (0.24, EAVE + 0.33), (-0.18, EAVE + 0.63), (-0.62, EAVE + 0.95), (-0.74, EAVE + 0.95), (-0.76, EAVE + 0.5)]
    nx = 6
    v = [((i / nx) * 2 - 1, y + (0 if i in (0, nx) or j in (0, 7) else r.uniform(-0.025, 0.035)), z + (0 if i in (0, nx) or j > 2 else r.uniform(-0.03, 0.05))) for i in range(nx + 1) for j, (z, y) in enumerate(prof)]
    n = len(prof)
    if hip:
        e = 0 if hip < 0 else nx * n
        v[e:e + n] = [(hip * (1 + way * z), y, z) for z, y in prof]
    f = [t for i in range(nx) for j in range(n - 1) for a in [i * n + j] for t in ((a, a + n, a + n + 1), (a, a + n + 1, a + 1))]
    p.add(orient(Part(v, f, 'snow', tint=0.8, **WHITE), (0, 0.8, 0.4)))
    for s in (-1, 1):                                             # where a row of cottages ends
        if s == hip:
            continue
        c = [(s * 0.998, y, z) for z, y in prof]
        p.add(orient(Part([(s * 0.998, EAVE + 0.02, -0.3)] + c, [(0, i, i + 1) for i in range(1, n)], 'snow', tint=0.6, **WHITE), (s, 0, 0)))
        p.add(orient(quad((s * 0.995, 0, -0.5), (s * 0.995, 0, 0.0), (s * 0.995, EAVE + 0.05, 0.0), (s * 0.995, EAVE + 0.4, -0.5), 'cob', soot=0.45, wear=0), (s, 0, 0)))
    icicles(p, r, sorted(r.uniform(-0.95, 0.95, 5)), EAVE + 0.03, 0.37)


def foot(p, r, x0=-1.0, x1=1.0):
    n = 3
    w = (x1 - x0) / n
    for i in range(n):
        p.add(stone((w - 0.01, 0.36 + r.uniform(-0.03, 0.03), 0.16), r, bevel=0.03, chips=0, drop=('-y', '-z', '+x', '-x'), layer='rough', soot=0.2), m=xf((x0 + w * (i + 0.5), 0.17, -0.03 + r.uniform(-0.01, 0.01))))
    # it has blown up against it
    xs = np.linspace(x0, x1, 7)
    hs = [0.13] + [r.uniform(0.08, 0.24) for _ in range(5)] + [0.13]
    v = [q for x, h in zip(xs, hs) for q in ((x, h, 0.03), (x, h * 0.55, 0.16), (x, 0.0, 0.36 + h * 0.5))]
    f = [t for i in range(6) for j in range(2) for a in [i * 3 + j] for t in ((a, a + 1, a + 4), (a, a + 4, a + 3))]
    p.add(orient(Part(v, f, 'snow', tint=0.8, **WHITE), (0, 0.7, 0.7)))


def cot_wall_a():
    r = rng_of(4073)
    p = Piece('cot_wall_a', tile='wall')
    p.add(cobface(r, -1, 0.30, 1, EAVE))
    eaves(p, r)
    foot(p, r)
    return p.add(upright(EAVE - 0.3, 0.13, 0.05, r, drop=('+x', '-x', '-z'), bevel=0.012, soot=0.2), m=xf((-0.55, 0.32, 0.02), rz=1.2))


def cot_hip(name, s, way=1):
    r = rng_of(4075)
    p = Piece(name, tile='wall')
    p.add(cobface(r, -1, 0.30, 1, EAVE))
    eaves(p, r, s, way)
    foot(p, r)
    return p


def cot_hip_l():
    return cot_hip('cot_hip_l', -1)


def cot_hip_r():
    return cot_hip('cot_hip_r', 1)


def cot_nook_l():
    return cot_hip('cot_nook_l', -1, -1)


def cot_nook_r():
    return cot_hip('cot_nook_r', 1, -1)


def window(p, r, x, y0, y1, w, z=-0.07, emit=1.0, nx=2, ny=2, dye=GREEN, shut=True):
    """Somebody is in: panes that glow, bars, shutters folded back, and snow on the sill."""
    pw, ph = 2 * w / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            q = quad((x - w + pw * i, y0 + ph * j, z), (x - w + pw * (i + 1), y0 + ph * j, z), (x - w + pw * (i + 1), y0 + ph * (j + 1), z), (x - w + pw * i, y0 + ph * (j + 1), z), 'cloth_bone', half=1, dye=MUSTARD, emit=emit * r.uniform(0.85, 1.1) * (1 - 0.16 * j), wear=0, tint=0.8)
            p.add(orient(q, (0, 0, 1)))
    for i in range(1, nx):
        p.add(strip((x - w + pw * i, y0, z + 0.02), (x - w + pw * i, y1, z + 0.02), 0.045, dye=CHARCOAL, soot=0.5))
    for j in range(1, ny):
        p.add(strip((x - w, y0 + ph * j, z + 0.02), (x + w, y0 + ph * j, z + 0.02), 0.04, dye=CHARCOAL, soot=0.5))
    for s in (-1, 1):
        p.add(orient(quad((x + s * w, y0, 0.02), (x + s * w, y0, z), (x + s * w, y1, z), (x + s * w, y1, 0.02), 'cob', emit=0.10, wear=0), (-s, 0, 0)))
        if shut:
            p.add(slab_cut(rect(x + s * (w + 0.19) - 0.16, y0 - 0.02, x + s * (w + 0.19) + 0.16, y1 + 0.02), 0.01, 0.05, 'wood', bevel=0.0, back=False, uvrot=90, dye=dye, soot=0.05, tint=0.8))
    p.add(brown(2 * w + 0.16, 0.09, 0.09, r, bevel=0.010, drop=('-z',), soot=0.15), m=xf((x, y1 + 0.03, 0.02)))
    p.add(brown(2 * w + 0.24, 0.06, 0.20, r, bevel=0.010, drop=('-z',), soot=0.1), m=xf((x, y0 - 0.03, 0.06)))
    p.add(cap(r, 2 * w + 0.22, 0.17, 0.065, 4, 3), m=xf((x, y0, 0.08)))


def holed(p, r, x0, y0, x1, y1, top=EAVE):
    """The wall round an opening."""
    p.add(cobface(r, -1, 0.30, x0, top, 1, 3), cobface(r, x1, 0.30, 1, top, 1, 3))
    if y0 > 0.32:
        p.add(cobface(r, x0, 0.30, x1, y0, 2, 1))
    p.add(cobface(r, x0, y1, x1, top, 2, 1))


def cot_wall_b():
    r = rng_of(4079)
    p = Piece('cot_wall_b', tile='wall')
    holed(p, r, -0.46, 1.02, 0.46, 1.90)
    window(p, r, 0, 1.02, 1.90, 0.46)
    eaves(p, r)
    foot(p, r)
    return p


def logs(p, r, x0, x1, rows, z, l=0.34, y=0.0, rad=0.075):
    for j in range(rows):
        for i, x in enumerate(np.arange(x0 + (j % 2) * rad, x1 - (j % 2) * rad, rad * 2.05)):
            q = rad * r.uniform(0.82, 1.04)
            p.add(lathe([(q, -l / 2), (q, l / 2), (0.0, l / 2 + 0.004)], 6, 'wood', angle=30, soot=0.12 + 0.2 * r.random(), tint=r.random()).moved(xf((x, y + rad + j * rad * 1.75, z), rx=90, rz=0)))


def cot_wall_c():
    """With next week's wood under the eaves."""
    r = rng_of(4091)
    p = Piece('cot_wall_c', tile='wall')
    p.add(cobface(r, -1, 0.30, 1, EAVE))
    eaves(p, r)
    logs(p, r, -0.82, 0.85, 4, 0.14, l=0.30, rad=0.095)
    return p.add(cap(r, 1.72, 0.3, 0.09, 6, 3), m=xf((0, 0.72, 0.14)))


def hedge(p, r, w, h, d, leaves, ends):
    """A clipped hedge, w long: a lumpy body, leaves that break its edge, berries, and snow where it is flat."""
    nx, ny = max(3, int(w * 3.5)), 5
    v = []
    for i in range(nx + 1):
        for j in range(ny + 1):
            t = j / ny
            y = h * t
            e = i in (0, nx)
            z = d * (1 - 0.35 * t ** 3) + (0 if e else r.uniform(-0.07, 0.07))
            v.append(((i / nx - 0.5) * w, y, z - d))
    n = ny + 1
    f = [t for i in range(nx) for j in range(ny) for a in [i * n + j] for t in ((a, a + n, a + n + 1), (a, a + n + 1, a + 1))]
    p.add(orient(Part(v, f, 'cloth_bone', dye=GREEN, soot=lambda q: np.clip(0.36 - q[:, 1] * 0.12, 0.1, 0.4), tint=0.4, wear=0, angle=60, uvscale=1.6), (0, 0, 1)))
    for _ in range(leaves):
        x, y = r.uniform(-w / 2 + 0.05, w / 2 - 0.05), r.uniform(0.15, h)
        z = d * (1 - 0.35 * (y / h) ** 3) - d
        a, l = r.uniform(-0.9, 0.9), r.uniform(0.11, 0.20)
        t = A([math.sin(a), r.uniform(-0.2, 0.7), 0.9])
        t /= np.linalg.norm(t)
        s = np.cross(t, A([0, 1, 0.0])) * l * 0.45
        o = A([x, y, z - 0.02])
        p.add(orient(Part([o - s * 0.3, o + t * l * 0.55 - s, o + t * l, o + t * l * 0.55 + s], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', dye=GREEN, soot=0.0, tint=0.5 + 0.5 * r.random(), wear=0, angle=20, emit=0.012), (0, 0.6, 0.8)))
    for _ in range(leaves // 9):
        x, y = r.uniform(-w / 2 + 0.1, w / 2 - 0.1), r.uniform(0.6, h - 0.1)
        z = d * (1 - 0.35 * (y / h) ** 3) - d + 0.05
        for k in range(2):
            p.add(lathe([(0.0, -0.028), (0.028, 0.0), (0.0, 0.028)], 5, 'cloth_bone', dye=MADDER, tint=1.0, wear=0, angle=80, emit=0.05).moved(xf((x + r.uniform(-0.04, 0.04), y + r.uniform(-0.04, 0.04), z))))
    p.add(cap(r, w, d * 0.9, 0.15, nx, 4, ends=ends, hang=0.10, rough=0.35), m=xf((0, h, -d * 0.55)))


def holly_hedge():
    r = rng_of(4093)
    p = Piece('holly_hedge', tile='wall')
    hedge(p, r, 2.0, 1.86, 0.5, 44, False)
    for s in (-1, 1):
        p.add(orient(quad((s * 0.99, 0, -0.5), (s * 0.99, 0, 0.0), (s * 0.99, 1.86, -0.17), (s * 0.99, 1.86, -0.5), 'cloth_bone', dye=GREEN, soot=0.6, wear=0), (s, 0, 0)))
    foot_ = Piece('x')
    foot(foot_, r)
    return p.add(foot_.parts[-1])


def drystone(p, r, w, h, d, z, n=4, rows=3):
    ys = np.linspace(0, h, rows + 1)
    for j in range(rows):
        cuts = np.linspace(-w / 2, w / 2, n + 1) + (A([0] + [r.uniform(-0.07, 0.07) for _ in range(n - 1)] + [0]) + (0.0 if j % 2 else 0.0))
        if j % 2:
            cuts = np.concatenate([[-w / 2], (cuts[:-1] + cuts[1:]) / 2, [w / 2]])
        for a, b in zip(cuts, cuts[1:]):
            p.add(stone((b - a - 0.012, ys[j + 1] - ys[j] - 0.008, d + r.uniform(-0.05, 0.03)), r, bevel=0.03, chips=0, jitter=0.04, drop=('-y', '+x', '-x') if 0 < j < rows else ('-y',), layer='rough', soot=0.15 + 0.2 * r.random(), tint=r.random()), m=xf(((a + b) / 2, (ys[j] + ys[j + 1]) / 2, z)))


def snow_wall():
    r = rng_of(4099)
    p = Piece('snow_wall', tile='wall')
    drystone(p, r, 2.0, 0.66, 0.42, -0.24)
    return p.add(cap(r, 2.0, 0.42, 0.15, 6, 4, ends=False, hang=0.05, rough=0.25), m=xf((0, 0.65, -0.24)))


def pier(p, r, h, w):
    n = max(2, int(round(h / 0.36)))
    for j in range(n):
        s = w * r.uniform(0.94, 1.03)
        p.add(stone((s, h / n - 0.008, s), r, bevel=0.035, chips=0, jitter=0.02, drop=('-y',), layer='rough', soot=0.12 + 0.2 * r.random(), tint=r.random()), m=xf((0, h / n * (j + 0.5), 0), ry=r.uniform(-3, 3)))
    p.add(mound(r, w * 0.62, w * 0.62, 0.24, 9), m=xf((0, h - 0.01, 0)))


def snow_corner():
    p = Piece('snow_corner', ground=False)
    pier(p, rng_of(4111), EAVE + 0.05, 0.54)
    return p


def snow_stub():
    p = Piece('snow_stub', ground=False)
    pier(p, rng_of(4127), 0.80, 0.50)
    return p


def lane_arch():
    """Two stone piers and a beam over a gap of 4 m, and a lantern so that one finds the gap."""
    r = rng_of(4129)
    p = Piece('lane_arch', ground=False)
    for s in (-1, 1):
        q = Piece('q')
        pier(q, r, 2.5, 0.46)
        p.add(q.parts[:-1], m=xf((s * 2.24, 0, -0.18)))
        p.add(brown(0.9, 0.10, 0.10, r, bevel=0.012), m=xf((s * 1.86, 2.62, -0.18), rz=-s * 42))
    p.add(brown(5.0, 0.22, 0.24, r, bevel=0.02, chips=2, chipsize=0.08), m=xf((0, 2.96, -0.18)))
    p.add(cap(r, 5.0, 0.26, 0.17, 10, 4, hang=0.05, rough=0.35), m=xf((0, 3.06, -0.18)))
    icicles(p, r, r.uniform(-1.7, 1.7, 6), 2.86, -0.10)
    lantern(p, 0.35, 2.28, -0.18, 1.3, hang=0.36)
    return p


def pickets(p, r, x0, x1, n, h, z):
    for x in np.linspace(x0, x1, n):
        k = h + r.uniform(-0.015, 0.015)
        p.add(slab_cut([(-0.05, 0.10), (0.05, 0.10), (0.05, k - 0.06), (0, k), (-0.05, k - 0.06)], 0, 0.024, 'wood', bevel=0.0, uvrot=90, uvoff=(r.random(), r.random()), tint=0.5 + 0.5 * r.random(), soot=0.1), m=xf((x, 0, z), rz=r.uniform(-1, 1)))
        p.add(lathe([(0.055, 0.0), (0.045, 0.045), (0.0, 0.07)], 5, 'snow', tint=0.8, **WHITE).moved(xf((x, k - 0.045, z + 0.012))))


def snow_gate():
    """Four metres of pickets. It hangs on its left and swings (engine/dungeon.ts)."""
    r = rng_of(4133)
    p = Piece('snow_gate', ground=False, ao_reach=0.4)
    for y in (0.32, 0.92):
        p.add(brown(3.82, 0.11, 0.05, r, bevel=0.010, soot=0.12), m=xf((0, y, -0.225)))
        p.add(cap(r, 3.8, 0.05, 0.05, 10, 2, hang=0.0, rough=0.5), m=xf((0, y + 0.055, -0.225)))
    p.add(brown(math.hypot(3.6, 0.6), 0.09, 0.035, r, bevel=0.0, drop=('+x', '-x'), soot=0.15), m=xf((0, 0.62, -0.222), rz=math.degrees(math.atan2(0.6, 3.6))))
    pickets(p, r, -1.78, 1.78, 15, 1.16, -0.20)
    return p.add(upright(1.42, 0.14, 0.13, r, bevel=0.014), m=xf((-1.90, 0.06, -0.21)))


def garden_gate():
    """Somebody's own gate: two posts with their snow on, a wicket between them, and a letter flap."""
    r = rng_of(4139)
    p = Piece('garden_gate', ground=True, ao_reach=0.5)
    for s in (-1, 1):
        p.add(upright(1.42, 0.20, 0.20, r, bevel=0.02, soot=0.12), m=xf((s * 0.88, 0, 0)))
        p.add(mound(r, 0.17, 0.17, 0.17, 8), m=xf((s * 0.88, 1.41, 0)))
    for y in (0.30, 0.86):
        p.add(brown(1.52, 0.09, 0.05, r, bevel=0.0, soot=0.1), m=xf((0, y, -0.02)))
        p.add(cap(r, 1.5, 0.06, 0.045, 5, 2, hang=0.0), m=xf((0, y + 0.045, -0.02)))
    pickets(p, r, -0.62, 0.62, 6, 1.08, 0.0)
    p.add(mound(r, 0.42, 0.26, 0.12), m=xf((-0.95, 0, 0.05)), )
    return p.add(slab_cut(rect(-0.16, 0.60, 0.16, 0.74), 0.024, 0.04, 'iron', bevel=0.0, dye=MUSTARD, tint=1.0))


# doors -----------------------------------------------------------------------------------------------------------

def cot_door(name, seed, dye, knock, light=0.7):
    """A cottage door on the face of a wall: a step, a frame, one light over it, snow over that, and its own knocker."""
    r = rng_of(seed)
    p = Piece(name, ground=False, wall=True, ao_reach=0.5)
    w, h = 0.46, 1.84
    for s in (-1, 1):
        p.add(upright(2.16, 0.14, 0.17, r, bevel=0.014, drop=('-z',), soot=0.12), m=xf((s * (w + 0.07), 0.0, 0.07)))
    p.add(brown(2 * w + 0.36, 0.15, 0.24, r, bevel=0.016, drop=('-z',), soot=0.12), m=xf((0, 2.20, 0.10)))
    p.add(cap(r, 2 * w + 0.40, 0.26, 0.13, 6, 4, hang=0.05), m=xf((0, 2.27, 0.11)))
    for i in range(4):
        x0 = -w + i * w / 2
        p.add(slab_cut(rect(x0 + 0.005, 0.10, x0 + w / 2 - 0.005, h), 0.02, 0.065, 'wood', bevel=0.006, back=False, uvrot=90, uvoff=(r.random(), r.random()), dye=dye, tint=0.7 + 0.3 * r.random(), soot=lambda v: np.clip(0.25 - v[:, 1] * 0.3, 0, 0.25)))
    p.add(brown(2 * w, 0.05, 0.10, r, bevel=0.0, drop=('-z',)), m=xf((0, h + 0.02, 0.05)))
    for s in (-1, 1):                                             # the light over it
        p.add(orient(quad((min(0, s * w), h + 0.05, 0.03), (max(0, s * w), h + 0.05, 0.03), (max(0, s * w), 2.13, 0.03), (min(0, s * w), 2.13, 0.03), 'cloth_bone', half=1, dye=MUSTARD, emit=light, wear=0, tint=0.8), (0, 0, 1)))
    p.add(strip((0, h + 0.05, 0.045), (0, 2.13, 0.045), 0.04, dye=CHARCOAL, soot=0.5))
    for y in (0.42, 1.50):
        p.add(brown(0.62, 0.055, 0.018, r, layer='iron', bevel=0.0, soot=0.2), m=xf((-0.14, y, 0.074)))
    p.add(stone((1.24, 0.13, 0.46), r, bevel=0.03, chips=0, drop=('-y', '-z'), layer='slab', soot=0.1), m=xf((0, 0.045, 0.22)))
    p.add(cap(r, 0.42, 0.40, 0.05, 3, 3), m=xf((-0.42, 0.11, 0.23)))
    p.add(ball(r, 0.36, 0.95, 0.095, 0.032, dye=MUSTARD, layer='iron'))
    knock(p, r, dict(layer='iron', dye=MUSTARD, tint=1.0, soot=0.0, emit=0.06))
    return p


def _ring(p, r, k, x=0.0, y=1.30, z=0.10, R=0.085, t=0.017, a0=0.0, a1=2 * PI):
    p.add(tube([(x + R * math.sin(a), y - R * math.cos(a), z) for a in np.linspace(a0, a1, 11)], t, 5, up=A([0, 0, 1.0]), **k))


def _hand(p, r, k):
    p.add(tube([(0, 1.44, 0.075), (0, 1.40, 0.12), (0, 1.33, 0.13)], [0.045, 0.035, 0.032], 6, **k))
    for i, (x, l) in enumerate(((-0.036, 0.10), (-0.012, 0.12), (0.012, 0.12), (0.036, 0.10))):
        p.add(tube([(x * 0.8, 1.335, 0.13), (x, 1.335 - l, 0.12), (x * 0.9, 1.335 - l - 0.02, 0.10)], [0.014, 0.012, 0.009], 4, **k))
    p.add(tube([(0.034, 1.35, 0.13), (0.072, 1.29, 0.12)], [0.013, 0.010], 4, **k), ball(r, 0, 1.21, 0.10, 0.045, dye=MUSTARD, layer='iron'))


def _hoop(p, r, k):
    p.add(ball(r, 0, 1.42, 0.095, 0.036, dye=MUSTARD, layer='iron'))
    _ring(p, r, k, y=1.32, R=0.10, t=0.020)


def _fish(p, r, k):
    body = [(-0.15, 0.0), (-0.09, 0.052), (0.02, 0.062), (0.10, 0.030), (0.135, 0.010), (0.19, 0.060), (0.175, 0.0), (0.19, -0.060), (0.135, -0.010), (0.10, -0.030), (0.02, -0.062), (-0.09, -0.052)]
    p.add(slab_cut(body[::-1], 0.0, 0.03, bevel=0.0, **k), m=xf((0, 1.33, 0.085), rz=90))


def _shoe(p, r, k):
    p.add(tube([(0.085 * math.sin(a) * (1.0 if abs(a) > 1 else 1.0), 1.33 + 0.10 * math.cos(a), 0.09) for a in np.linspace(-2.5, 2.5, 11)], 0.022, 5, up=A([0, 0, 1.0]), **k))


def _nail(p, r, k):
    p.add(tube([(0, 1.50, 0.07), (0, 1.50, 0.12)], 0.012, 5, 'iron'), rope([(0, 1.50, 0.11), (0.02, 1.36, 0.10), (0.0, 1.22, 0.10)], 0.011, 4), tube([(0, 1.24, 0.10), (0.004, 1.06, 0.10)], [0.020, 0.006], 5, **k))


def _card(p, r, k):
    p.add(orient(quad((-0.15, 1.24, 0.074), (0.15, 1.24, 0.074), (0.15, 1.42, 0.074), (-0.15, 1.42, 0.074), 'cloth_bone', half=1, dye=LINEN, emit=0.05, wear=0), (0, 0, 1)))
    for i, l in enumerate((0.20, 0.13)):
        p.add(strip((-0.11, 1.37 - i * 0.065, 0.082), (-0.11 + l, 1.37 - i * 0.065, 0.082), 0.022, dye=CHARCOAL, soot=0.2))


def cot_door_a():
    return cot_door('cot_door_a', 4153, GREEN, _hand)


def cot_door_b():
    return cot_door('cot_door_b', 4157, INDIGO, _hoop)


def cot_door_c():
    return cot_door('cot_door_c', 4159, MADDER, _fish)


def cot_door_d():
    return cot_door('cot_door_d', 4177, CHARCOAL, _shoe)


def cot_door_e():
    return cot_door('cot_door_e', 4201, PLUM, _nail)


def cot_door_f():
    return cot_door('cot_door_f', 4211, 0, _card, light=0.35)


# what stands about -----------------------------------------------------------------------------------------------

def stile():
    r = rng_of(4217)
    p = Piece('stile', ao_reach=0.5)
    for s in (-1, 1):
        p.add(upright(1.35 if s < 0 else 1.6, 0.16, 0.16, r, bevel=0.018, soot=0.15), m=xf((s * 0.85, 0, 0)))
        p.add(mound(r, 0.13, 0.13, 0.13, 7), m=xf((s * 0.85, 1.34 if s < 0 else 1.59, 0)))
    for y in (0.42, 0.80, 1.18):
        p.add(brown(1.7, 0.10, 0.06, r, bevel=0.010, soot=0.12), m=xf((0, y, -0.02), rz=r.uniform(-1, 1)))
        p.add(cap(r, 1.6, 0.07, 0.06, 6, 2, hang=0.0, rough=0.5), m=xf((0, y + 0.05, -0.02)))
    p.add(brown(0.36, 0.06, 0.95, r, bevel=0.012), m=xf((0.1, 0.36, 0)))
    p.add(cap(r, 0.40, 0.95, 0.17, 4, 5), m=xf((0.1, 0.39, 0)))   # the step. It is under there.
    return p.add(upright(0.34, 0.16, 0.16, r, bevel=0.0), m=xf((0.1, 0, 0.3)))


def finger_post():
    r = rng_of(4219)
    p = Piece('finger_post', ao_reach=0.4)
    p.add(upright(2.5, 0.15, 0.15, r, bevel=0.016, soot=0.1), mound(r, 0.30, 0.28, 0.16))
    p.add(mound(r, 0.13, 0.13, 0.16, 7), m=xf((0, 2.49, 0)))
    for y, ry, l in ((2.22, 20, 0.95), (1.94, -38, 0.80), (1.66, 62, 0.88)):
        arm = slab_cut([(0.05, -0.10), (l - 0.13, -0.10), (l, 0.0), (l - 0.13, 0.10), (0.05, 0.10)], -0.02, 0.02, 'wood', bevel=0.0, tint=1.0, soot=0, dye=LINEN)
        p.add(arm, m=xf((0, y, 0.08), ry=ry))
        for s in (-1, 1):
            x = 0.16
            for k in (0.10, 0.16, 0.08, 0.13):
                p.add(strip((x, 0.0, s * 0.026), (x + k, 0.0, s * 0.026), 0.05, face=(0, 0, s), dye=CHARCOAL, soot=0.2), m=xf((0, y, 0.08), ry=ry))
                x += k + 0.04
        p.add(cap(r, l - 0.1, 0.05, 0.075, 5, 2, hang=0.0, rough=0.4), m=xf((0, y, 0.08), ry=ry) @ xf((l / 2, 0.10, 0)))
    return p


def post_box():
    """In a little pier of its own, red, with a slot, and a hood of snow."""
    r = rng_of(4229)
    p = Piece('post_box', ao_reach=0.5)
    q = Piece('q')
    pier(q, r, 1.40, 0.62)
    p.add(q.parts[:-1])
    p.add(cap(r, 0.72, 0.70, 0.22, 5, 5), m=xf((0, 1.40, 0)))
    p.add(slab_cut(rect(-0.21, 0.55, 0.21, 1.24), 0.30, 0.37, 'iron', bevel=0.012, dye=MADDER, tint=1.0, soot=0))
    p.add(orient(quad((-0.13, 1.08, 0.378), (0.13, 1.08, 0.378), (0.13, 1.12, 0.378), (-0.13, 1.12, 0.378), 'iron', soot=1.0), (0, 0, 1)))
    p.add(orient(quad((-0.13, 0.80, 0.378), (0.13, 0.80, 0.378), (0.13, 0.98, 0.378), (-0.13, 0.98, 0.378), 'cloth_bone', half=1, dye=LINEN, wear=0, emit=0.03), (0, 0, 1)))
    for i, l in enumerate((0.18, 0.12)):
        p.add(strip((-0.09, 0.93 - i * 0.06, 0.384), (-0.09 + l, 0.93 - i * 0.06, 0.384), 0.02, dye=CHARCOAL, soot=0.2))
    return p.add(cap(r, 0.40, 0.08, 0.05, 3, 2), m=xf((0, 1.24, 0.35)))


def snow_seat():
    r = rng_of(4231)
    p = Piece('snow_seat', ao_reach=0.5)
    for s in (-1, 1):
        for z in (-0.17, 0.17):
            p.add(upright(0.42 if z > 0 else 0.92, 0.08, 0.08, r, bevel=0.0), m=xf((s * 0.68, 0, z)))
    for z in (-0.10, 0.11):
        p.add(brown(1.6, 0.05, 0.19, r, bevel=0.010, tint=0.8), m=xf((0, 0.43, z)))
    for y in (0.66, 0.84):
        p.add(brown(1.6, 0.11, 0.04, r, bevel=0.008, tint=0.8), m=xf((0, y, -0.20), rx=-6))
    p.add(cap(r, 1.5, 0.06, 0.06, 5, 2, hang=0.0, rough=0.4), m=xf((0, 0.90, -0.205)))
    return p.add(cap(r, 0.95, 0.34, 0.10, 5, 4), m=xf((-0.28, 0.455, 0.02)))  # somebody has cleared one end


def snowman():
    """Three balls, coal, a carrot, and a very good hat."""
    r = rng_of(4241)
    p = Piece('snowman', ao_reach=0.6)
    for y, q in ((0.42, 0.50), (1.05, 0.36), (1.56, 0.25)):
        prof = [(max(0.0, math.sin(a)) * q, -math.cos(a) * q) for a in np.linspace(0.25 if y < 0.5 else 0.0, PI, 8)]
        prof[-1] = (0.0, q)
        p.add(lathe(prof, 12, 'snow', tint=0.9, wobble=lambda a, yy, q=q: 1 + 0.03 * np.sin(3 * a + 9 * q), **WHITE).moved(xf((0, y, 0))))
    for x, y, z, s in ((-0.085, 1.62, 0.23, 0.028), (0.085, 1.62, 0.23, 0.030), (0, 1.20, 0.33, 0.032), (0, 1.03, 0.36, 0.032), (0.01, 0.86, 0.34, 0.034)):
        p.add(ball(r, x, y, z, s, dye=CHARCOAL, soot=0.7, layer='iron'))
    for a in np.linspace(-0.9, 0.9, 5):
        p.add(ball(r, 0.11 * math.sin(a), 1.50 - 0.05 * math.cos(a), 0.235, 0.014, dye=CHARCOAL, soot=0.7, layer='iron'))
    p.add(lathe([(0.032, 0.0), (0.022, 0.12), (0.0, 0.24)], 6, 'cloth_bone', dye=MUSTARD, tint=0.9, wear=0, soot=0.05, angle=60).moved(xf((0, 1.56, 0.23), rx=84)))
    for s in (-1, 1):
        p.add(tube([(s * 0.30, 1.12, 0.05), (s * 0.60, 1.26, 0.12), (s * 0.80, 1.42 if s < 0 else 1.20, 0.18)], [0.022, 0.016, 0.009], 4, 'wood', soot=0.4))
        p.add(tube([(s * 0.66, 1.31 if s < 0 else 1.24, 0.14), (s * 0.80, 1.28, 0.05)], [0.012, 0.006], 3, 'wood', soot=0.4))
    m = xf((0.01, 1.74, -0.01), rz=-9, rx=-5)
    p.add(lathe([(0.0, 0.0), (0.36, 0.0), (0.37, 0.018), (0.21, 0.035), (0.20, 0.10), (0.215, 0.36), (0.0, 0.375)], 14, 'cloth_bone', dye=CHARCOAL, tint=0.8, soot=0.30, wear=0.4, angle=45), lathe([(0.206, 0.04), (0.206, 0.10)], 14, 'cloth_bone', dye=MADDER, tint=1.0, wear=0), m=m)
    p.add(mound(r, 0.17, 0.17, 0.05, 8), m=m @ xf((0, 0.37, 0)))
    s = [(0.27 * math.sin(a), 1.36 + 0.015 * math.sin(2 * a), 0.27 * math.cos(a)) for a in np.linspace(0, 2 * PI, 13)]
    return p.add(tube(s, 0.055, 6, 'cloth_bone', caps=False, dye=INDIGO, tint=0.9, wear=0), slab_cut(rect(0.08, 0.86, 0.22, 1.36), 0.30, 0.34, 'cloth_bone', bevel=0.0, half=0, dye=INDIGO, tint=0.8, wear=0))


def forge():
    """Still warm. A stone hearth at the height of a hand, the hood over it, and the bellows beside."""
    r = rng_of(4243)
    p = Piece('forge', ao_reach=0.7)
    drystone(p, r, 2.1, 0.78, 1.10, 0, n=4, rows=3)
    p.add(stone((2.2, 0.10, 1.18), r, bevel=0.03, chips=1, layer='slab', soot=0.3, drop=('-y',)), m=xf((0, 0.82, 0)))
    for _ in range(26):                                           # coals, and the fire in them
        a, d = r.uniform(0, 6.28), 0.40 * math.sqrt(r.random())
        e = max(0.0, 1 - d / 0.36)
        p.add(ember(r, -0.25 + d * 1.3 * math.sin(a), 0.89 + 0.06 * e, 0.10 + d * math.cos(a) * 0.9, r.uniform(0.045, 0.08), e))
    hood = [(-1.0, 1.55, 0.42), (0.55, 1.55, 0.42), (0.10, 2.25, -0.02), (-0.55, 2.25, -0.02), (-1.0, 1.55, -0.52), (0.55, 1.55, -0.52), (0.10, 2.25, -0.42), (-0.55, 2.25, -0.42)]
    p.add(orient(Part([hood[i] for i in (0, 1, 2, 3)], [(0, 1, 2), (0, 2, 3)], 'iron', soot=0.5), (0, 0.4, 1)), orient(Part([hood[i] for i in (1, 5, 6, 2)], [(0, 1, 2), (0, 2, 3)], 'iron', soot=0.5), (1, 0.4, 0)), orient(Part([hood[i] for i in (4, 0, 3, 7)], [(0, 1, 2), (0, 2, 3)], 'iron', soot=0.5), (-1, 0.4, 0)))
    p.add(stone((0.66, 0.95, 0.44), r, bevel=0.03, chips=1, layer='rough', soot=0.35, drop=('-y',)), m=xf((-0.22, 2.68, -0.22)))
    p.add(cap(r, 0.70, 0.48, 0.13, 4, 4), m=xf((-0.22, 3.15, -0.22)))
    for x in (-0.94, 0.50):
        p.add(tube([(x, 0.86, -0.45), (x, 1.56, -0.45)], 0.035, 5, 'iron', soot=0.3))
        p.add(tube([(x, 0.86, 0.38), (x, 1.56, 0.38)], 0.028, 5, 'iron', soot=0.3))
    p.add(brown(0.55, 0.06, 0.40, r, bevel=0.0, tint=0.8), m=xf((0.80, 1.18, 0.0), rz=14))
    p.add(brown(0.55, 0.06, 0.40, r, bevel=0.0, tint=0.8), m=xf((0.80, 0.96, 0.0), rz=-4))
    p.add(lathe([(0.30, 0), (0.24, 0.10), (0.30, 0.20)], 8, 'wood', soot=0.6, angle=80, squash=(1, 0.65)).moved(xf((0.84, 0.95, 0))))
    p.add(tube([(0.9, 0.90, 0.5), (0.7, 0.94, 0.42), (0.1, 0.96, 0.2)], 0.016, 4, 'iron', emit=lambda v: np.clip(0.6 - np.abs(v[:, 0] - 0.0) * 1.4, 0, 0.6)))
    p.flame(-0.25, 1.02, 0.12)
    return p


def ember(r, x, y, z, s, e):
    return lathe([(0.0, -s), (s * 0.9, -s * 0.2), (s * 0.7, s * 0.6), (0.0, s * 0.8)], 5, 'rough', soot=float(np.clip(0.9 - 0.7 * e, 0, 1)), emit=1.6 * e, dye=MUSTARD if e > 0.3 else CHARCOAL, wear=0, angle=20).moved(xf((x, y, z), ry=r.uniform(0, 90)))


def anvil():
    r = rng_of(4253)
    p = Piece('anvil', ao_reach=0.4)
    p.add(lathe([(0.32, 0), (0.29, 0.46), (0.0, 0.47)], 9, 'wood', angle=40, uvrot=90, soot=0.2))
    p.add(slab_cut([(-0.20, 0), (0.20, 0), (0.12, 0.09), (0.10, 0.16), (0.30, 0.22), (0.30, 0.30), (-0.24, 0.30), (-0.50, 0.29), (-0.24, 0.20), (-0.10, 0.16), (-0.12, 0.09)], -0.075, 0.075, 'iron', bevel=0.012, tint=0.9), m=xf((0, 0.47, 0)))
    p.add(tube([(0.02, 0.80, 0.0), (0.24, 0.82, 0.12)], 0.018, 5, 'wood'), stone((0.07, 0.07, 0.17), r, bevel=0.008, chips=0, layer='iron', tint=0.8).moved(xf((0.0, 0.80, 0.0), ry=30)))
    return p.add(mound(r, 0.40, 0.36, 0.09).moved(xf((0.05, 0, -0.1))))


def wheel(p, r, m, R=0.52, n=8):
    p.add(tube([(R * math.sin(a), R * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 17)], 0.045, 4, 'wood', caps=False, turn=PI / 4, up=A([0, 0, 1.0]), soot=0.15), m=m)
    p.add(lathe([(0.09, -0.09), (0.10, 0.0), (0.09, 0.09), (0.0, 0.10)], 8, 'wood', angle=40).moved(xf(rx=90)), m=m)
    for k in range(n):
        a = k * 2 * PI / n
        p.add(tube([(0.07 * math.sin(a), 0.07 * math.cos(a), 0), (R * math.sin(a), R * math.cos(a), 0)], 0.022, 4, 'wood', caps=False), m=m)


def cart_blocks():
    """Up on blocks, wanting one wheel. It has wanted one for some time."""
    r = rng_of(4259)
    p = Piece('cart_blocks', ao_reach=0.6)
    for z in (-0.44, -0.15, 0.15, 0.44):
        p.add(brown(2.3, 0.05, 0.27, r, bevel=0.0, tint=0.7), m=xf((0, 0.72, z)))
    for s in (-1, 1):
        for k, y in enumerate((0.88, 1.10)):
            p.add(brown(2.3, 0.18, 0.045, r, bevel=0.008, tint=0.6, soot=0.08), m=xf((0, y, s * 0.60), rx=s * 8))
        p.add(cap(r, 2.2, 0.06, 0.06, 6, 2, hang=0.0, rough=0.4), m=xf((0, 1.19, s * 0.615)))
        for x in (-1.0, 0, 1.0):
            p.add(upright(0.5, 0.06, 0.05, r, bevel=0.0), m=xf((x, 0.72, s * 0.65), rx=s * 8))
        p.add(brown(1.15, 0.07, 0.07, r, bevel=0.0, soot=0.15), m=xf((-1.62, 0.62, s * 0.42), rz=6))
    p.add(brown(1.3, 0.10, 0.10, r, bevel=0.0, soot=0.3), m=xf((0.35, 0.56, 0), ry=90))
    wheel(p, r, xf((0.35, 0.55, 0.78)))
    for k in range(3):
        p.add(stone((0.34, 0.17, 0.34), r, bevel=0.02, chips=0, layer='wood', soot=0.2), m=xf((0.35, 0.09 + k * 0.17, -0.66), ry=7 * k))
    p.add(stone((0.26, 0.6, 0.26), r, bevel=0.02, chips=0, layer='wood', soot=0.25), m=xf((-0.95, 0.35, 0)))
    return p.add(cap(r, 2.15, 1.08, 0.24, 7, 6, hang=0.0, rough=0.25), m=xf((0, 0.76, 0)))


def horseshoes():
    """On nails, by size, on a board of their own."""
    r = rng_of(4261)
    p = Piece('horseshoes', ao_reach=0.3)
    for s in (-1, 1):
        p.add(upright(1.75, 0.10, 0.08, r, bevel=0.010), m=xf((s * 0.92, 0, -0.03)))
    for y in np.arange(0.55, 1.65, 0.24):
        p.add(brown(1.86, 0.225, 0.035, r, bevel=0.0, tint=0.5, soot=0.15), m=xf((0, y, 0)))
    for j in range(3):
        for i in range(6):
            s = 0.10 - 0.009 * i - 0.012 * j
            x, y = -0.74 + i * 0.295, 1.46 - j * 0.35
            p.add(tube([(x + s * math.sin(a), y + s * 1.12 * math.cos(a), 0.045) for a in np.linspace(-2.45, 2.45, 8)], 0.021, 4, 'iron', up=A([0, 0, 1.0]), tint=0.9, soot=0.0, emit=0.015))
    return p.add(cap(r, 1.95, 0.16, 0.11, 6, 3), m=xf((0, 1.65, -0.01)))


def wash_row(name, seed, things):
    """A line across the garden, 3.9 m, everything on it frozen flat: nobody sees through."""
    r = rng_of(seed)
    p = Piece(name, ao_reach=0.5)
    for x in (-1.92, 1.92):
        p.add(upright(2.05, 0.09, 0.09, r, bevel=0.010), mound(r, 0.24, 0.24, 0.13, 7), m=xf((x, 0, 0)))
        p.add(mound(r, 0.075, 0.075, 0.08, 6), m=xf((x, 2.05, 0)))
    line = lambda x: 1.94 - 0.10 * (1 - (x / 1.92) ** 2)
    p.add(rope([(x, line(x), 0) for x in np.linspace(-1.92, 1.92, 8)], 0.013, 3))
    for x, w, l, dye, kind in things:
        y = line(x) - 0.01
        ph = r.uniform(0, 6, 4)
        # Frozen as the wind had it: broad folds from the pegs down, a hem that has curled, and stiff all the same.
        bend = lambda u, t: 0.012 + (0.045 * math.sin(u * 5.2 + ph[0]) + 0.022 * math.sin(u * 11.7 + ph[1] + 1.5 * t)) * min(1.0, 0.15 + t * 1.3) * w ** 0.5 + 0.05 * math.sin(ph[2]) * t * t
        dirt = lambda v, y=y, l=l: np.clip(0.10 + 0.30 * np.clip((y - v[:, 1]) / l - 0.72, 0, 1) + 0.16 * np.sin(v[:, 0] * 31 + ph[3]) * np.sin(v[:, 1] * 7 + ph[1]), 0, 0.7)
        def piece(left, right, y0, y1, n, m, fall=0.0):           # left(t), right(t): its two edges on the way down
            def at(s, t):
                X = left(t) + (right(t) - left(t)) * s
                return (X, y0 + (y1 - y0) * t + fall * abs(s) * (1 - t) + 0.012 * math.sin(X * 9 + ph[1]) * t - 0.018 * math.sin(s * PI * 2) ** 2 * (1 - t), bend(X, t if y0 >= 0 else 1 + (y1 - y0) * t / -l * 0.4))
            out.append(sheet(at, n, m, (0, 0, 1), two=True, half=1 if dye == LINEN else 0, dye=dye, tint=0.7, soot=dirt))
        out = []
        if kind == 'shirt':                                       # both arms out, and pleased to see you
            piece(lambda t: -w * (0.50 - 0.05 * t), lambda t: w * (0.50 - 0.05 * t), 0.0, -l, 9, 5)
            for sg in (-1, 1):
                a, b = (lambda t, sg=sg: sg * w * (0.48 + 0.02 * t)), (lambda t, sg=sg: sg * w * (1.05 + 0.02 * t))
                piece(*((a, b) if sg > 0 else (b, a)), -0.01, -0.21, 4, 2, 0.10 if sg > 0 else 0)
        elif kind == 'long':                                      # combinations, legs and all
            piece(lambda t: -w * (0.50 + 0.05 * t), lambda t: w * (0.50 + 0.05 * t), 0.0, -l * 0.52, 7, 3)
            for sg in (-1, 1):
                a, b = (lambda t, sg=sg: sg * w * 0.16 * t), (lambda t, sg=sg: sg * w * (0.55 + 0.05 * t))
                piece(*((a, b) if sg > 0 else (b, a)), -l * 0.52 + 0.045, -l, 3, 3)
        else:
            piece(lambda t: -w * 0.5, lambda t: w * 0.5, 0.0, -l, 10, 5)
        for q in out:
            p.add(q, m=xf((x, y, 0), ry=r.uniform(-3, 3)))
        for s in (-0.42, 0.42):
            p.add(brown(0.03, 0.10, 0.03, r, bevel=0.0), m=xf((x + s * w * (0.6 if kind == 'shirt' else 1), y + 0.02, 0)))
        p.add(cap(r, w * (0.6 if kind == 'shirt' else 0.98), 0.03, 0.04, 3, 2, hang=0.01), m=xf((x, y + 0.004, 0)))
        icicles(p, r, x + w * r.uniform(-0.42, 0.42, 3), y - l, 0)
    return p


def wash_row_a():
    return wash_row('wash_row_a', 4271, ((-1.28, 1.05, 1.45, LINEN, 'sheet'), (-0.20, 0.95, 1.30, INDIGO, 'sheet'), (0.62, 0.50, 1.40, LINEN, 'long'), (1.42, 0.80, 1.50, LINEN, 'sheet')))


def wash_row_b():
    return wash_row('wash_row_b', 4273, ((-1.42, 0.78, 1.42, MUSTARD, 'sheet'), (-0.40, 0.62, 1.05, LINEN, 'shirt'), (0.62, 0.52, 1.36, MADDER, 'long'), (1.42, 0.82, 1.48, LINEN, 'sheet')))


def cabbages():
    """Five of them, each with its cap of snow."""
    r = rng_of(4283)
    p = Piece('cabbages', ao_reach=0.3)
    p.add(cap(r, 2.7, 0.62, 0.12, 9, 4, hang=0.02), m=xf((0, 0.0, 0)))
    for i in range(5):
        x, s = -1.04 + i * 0.52 + r.uniform(-0.03, 0.03), r.uniform(0.9, 1.1)
        q = xf((x, 0.10, r.uniform(-0.04, 0.04)), ry=r.uniform(0, 90), s=s)
        p.add(lathe([(0.08, 0.0), (0.17, 0.08), (0.175, 0.18), (0.10, 0.27), (0.0, 0.29)], 8, 'cloth_bone', dye=GREEN, tint=0.9, wear=0, soot=0.05, angle=70), m=q)
        for k in range(6):
            a = k * PI / 3
            u, o = A([math.sin(a), 0, math.cos(a)]), A([math.cos(a), 0, -math.sin(a)])
            v = [u * 0.09, u * 0.24 + o * 0.12 + A([0, 0.10, 0]), u * 0.33 + A([0, 0.17, 0]), u * 0.24 - o * 0.12 + A([0, 0.10, 0])]
            p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3)], 'cloth_bone', dye=GREEN, tint=0.6 + 0.4 * (k % 2), soot=0.12, wear=0, angle=20), (0, 1, 0)), m=q)
        if i < 4:
            p.add(mound(r, 0.17, 0.17, 0.12, 8), m=q @ xf((0, 0.20, 0)))
        else:                                                     # the last has been given a real one
            p.add(lathe([(0.165, 0.0), (0.17, 0.06), (0.14, 0.15), (0.05, 0.20), (0.0, 0.20)], 9, 'cloth_bone', dye=MADDER, tint=1.0, wear=0, angle=60), ball(r, 0, 0.23, 0, 0.045, dye=LINEN, layer='cloth_bone'), m=q @ xf((0, 0.19, 0), rz=8))
    return p


def privy():
    r = rng_of(4289)
    p = Piece('privy', ao_reach=0.6)
    for ry, z in ((0, 0.58), (90, 0.58), (180, 0.58), (-90, 0.58)):
        for i in range(5):
            x0 = -0.60 + i * 0.24
            if ry == 0 and 1 <= i <= 3:
                continue
            p.add(slab_cut(rect(x0, 0.0, x0 + 0.232, 1.95), 0, 0.03, 'wood', bevel=0.0, back=False, uvrot=90, uvoff=(r.random(), r.random()), tint=r.random(), soot=0.15).fixed(), m=xf(ry=ry) @ xf((0, 0, z)))
    for i in range(3):
        p.add(slab_cut(rect(-0.355 + i * 0.237, 0.10, -0.123 + i * 0.237, 1.80), 0.0, 0.03, 'wood', bevel=0.0, back=False, uvrot=90, uvoff=(r.random(), r.random()), dye=GREEN, tint=0.8), m=xf((0, 0, 0.60)))
    for y in (0.4, 1.5):
        p.add(brown(0.68, 0.08, 0.02, r, bevel=0.0, soot=0.1), m=xf((0, y, 0.64)))
    c = [(0.075 * math.sin(a), 0.075 * math.cos(a)) for a in np.linspace(0.6, 2 * PI - 0.6, 7)] + [(0.045 * math.sin(a) + 0.02, 0.045 * math.cos(a)) for a in np.linspace(2 * PI - 0.9, 0.9, 5)]
    p.add(orient(Part([(x, y + 1.62, 0.635) for x, y in c], [(i, i + 1, 11 - i) for i in range(5)] + [(i + 1, 10 - i, 11 - i) for i in range(5)], 'cloth_bone', half=1, dye=MUSTARD, emit=1.1, wear=0, angle=5), (0, 0, 1)))
    v = [(-0.72, 1.92, 0.78), (0.72, 1.92, 0.78), (0.72, 2.25, -0.74), (-0.72, 2.25, -0.74)]
    p.add(orient(Part(v, [(0, 1, 2), (0, 2, 3)], 'wood', soot=0.5), (0, 1, 0.2)))
    p.add(cap(r, 1.5, 1.6, 0.20, 6, 6, hang=0.06), m=xf((0, 2.10, 0.02), rx=12.5))
    icicles(p, r, r.uniform(-0.65, 0.65, 5), 1.93, 0.78)
    return p.add(mound(r, 0.35, 0.22, 0.20).moved(xf((0.68, 0, 0.45))))


def dog_stone():
    r = rng_of(4297)
    p = Piece('dog_stone', ao_reach=0.3)
    p.add(slab_cut([(-0.23, 0), (0.23, 0), (0.23, 0.38), (0.14, 0.50), (0, 0.55), (-0.14, 0.50), (-0.23, 0.38)], -0.06, 0.06, 'slab', bevel=0.02, soot=0.1), m=xf(rx=-5))
    for y, l in ((0.38, 0.13), (0.30, 0.09)):
        p.add(strip((-l, y, 0.075), (l, y, 0.075), 0.025, dye=CHARCOAL, soot=0.4), m=xf(rx=-5))
    p.add(cap(r, 0.34, 0.12, 0.08, 4, 3), m=xf((0, 0.53, -0.04)), )
    p.add(mound(r, 0.40, 0.55, 0.12).moved(xf((0, 0, 0.45))))
    return p.add(tube([(0.10, 0.12, 0.42), (-0.12, 0.13, 0.55)], 0.018, 5, 'cloth_bone', half=1, wear=0), ball(r, 0.11, 0.12, 0.41, 0.03, dye=LINEN, layer='cloth_bone'), ball(r, -0.13, 0.13, 0.56, 0.03, dye=LINEN, layer='cloth_bone'))


def garden_wall():
    r = rng_of(4327)
    p = Piece('garden_wall', ao_reach=0.5)
    drystone(p, r, 1.96, 0.60, 0.36, 0)
    return p.add(cap(r, 1.98, 0.38, 0.16, 6, 4, hang=0.06, rough=0.3), m=xf((0, 0.59, 0)))


def log_pile():
    r = rng_of(4337)
    p = Piece('log_pile', ao_reach=0.4)
    logs(p, r, -0.76, 0.78, 5, 0, l=0.56, rad=0.082)
    for s in (-1, 1):
        p.add(upright(1.0, 0.07, 0.07, r, bevel=0.0), m=xf((s * 0.88, 0, 0)))
    return p.add(cap(r, 1.72, 0.60, 0.17, 7, 4, hang=0.05, rough=0.3), m=xf((0, 0.80, 0)))


def sledge():
    r = rng_of(4339)
    p = Piece('sledge', ao_reach=0.3)
    for s in (-1, 1):
        p.add(tube([(-0.55, 0.05, s * 0.21), (0.42, 0.04, s * 0.21), (0.60, 0.14, s * 0.21), (0.64, 0.30, s * 0.21)], 0.025, 4, 'wood', turn=PI / 4, soot=0.1))
        for x in (-0.4, 0.25):
            p.add(upright(0.20, 0.04, 0.04, r, bevel=0.0), m=xf((x, 0.05, s * 0.21)))
    for z in (-0.17, 0.0, 0.17):
        p.add(brown(1.05, 0.03, 0.14, r, bevel=0.0, tint=0.9, dye=MADDER if z == 0 else 0), m=xf((-0.05, 0.26, z)))
    p.add(rope([(0.64, 0.30, 0.2), (0.82, 0.05, 0.1), (0.95, 0.03, -0.1), (0.64, 0.30, -0.2)], 0.012, 3))
    return p.add(mound(r, 0.28, 0.17, 0.07).moved(xf((-0.3, 0.275, 0))))


def snow_heap():
    r = rng_of(4349)
    p = Piece('snow_heap', ground=True, ao_reach=0.3)
    return p.add(mound(r, 0.62, 0.50, 0.34, 11), mound(r, 0.42, 0.36, 0.20, 9).moved(xf((0.44, 0, 0.18))), mound(r, 0.34, 0.30, 0.15, 8).moved(xf((-0.45, 0, 0.22))))


def snow_lip():
    """What has blown up along the ice, 2 m of it, the ice towards +z."""
    r = rng_of(4357)
    p = Piece('snow_lip', ground=False, tile='wall', ao_reach=0.2)
    xs = np.linspace(-1, 1, 7)
    v = []
    for i, x in enumerate(xs):
        k = 0 if i in (0, 6) else r.uniform(-0.06, 0.10)
        v += [(x, 0.004, -0.42 - k), (x, 0.045 + 0.2 * abs(k), -0.18), (x, 0.055 + 0.2 * abs(k), 0.06 + k), (x, 0.02, 0.17 + k * 1.3), (x, -0.05, 0.21 + k * 1.4)]
    f = [t for i in range(6) for j in range(4) for a in [i * 5 + j] for t in ((a, a + 1, a + 6), (a, a + 6, a + 5))]
    return p.add(orient(Part(v, f, 'snow', tint=0.8, **WHITE), (0, 1, 0.2)))


def holly():
    """A bush of it, with its berries, and more snow than it asked for."""
    r = rng_of(4363)
    p = Piece('holly', ao_reach=0.5)
    k = 1.3
    p.add(lathe([(0.45, 0.0), (0.66, 0.35), (0.62, 0.85), (0.40, 1.25), (0.0, 1.45)], 9, 'cloth_bone', dye=GREEN, soot=0.5, tint=0.2, wear=0, angle=50, wobble=lambda a, y: 1 + 0.13 * np.sin(3 * a + 5 * y + k)))
    for _ in range(46):
        a, y = r.uniform(0, 2 * PI), r.uniform(0.15, 1.35)
        q = np.interp(y, [0, 0.35, 0.85, 1.25, 1.45], [0.45, 0.66, 0.62, 0.40, 0.05]) * (1 + 0.13 * math.sin(3 * a + 5 * y + k))
        o, l = A([math.sin(a) * q * 0.96, y, math.cos(a) * q * 0.96]), r.uniform(0.13, 0.22)
        t = A([math.sin(a + r.uniform(-0.7, 0.7)), r.uniform(-0.2, 0.7), math.cos(a + r.uniform(-0.7, 0.7))])
        t /= np.linalg.norm(t)
        s = np.cross(t, A([0, 1.0, 0])) * l * 0.42
        p.add(orient(Part([o, o + t * l * 0.55 - s, o + t * l, o + t * l * 0.55 + s], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', dye=GREEN, soot=0.05 + 0.3 * r.random(), tint=r.random(), wear=0, angle=20), t + A([0, 0.5, 0])))
    for _ in range(9):
        a, y = r.uniform(0, 2 * PI), r.uniform(0.4, 1.2)
        q = np.interp(y, [0, 0.35, 0.85, 1.25, 1.45], [0.45, 0.66, 0.62, 0.40, 0.05]) * 1.10
        p.add(lathe([(0.0, -0.035), (0.035, 0.0), (0.0, 0.035)], 5, 'cloth_bone', dye=MADDER, tint=1.0, wear=0, angle=80, emit=0.02).moved(xf((math.sin(a) * q, y, math.cos(a) * q))))
    p.add(mound(r, 0.44, 0.42, 0.26, 9).moved(xf((0, 1.22, 0))))
    for a, y in ((0.5, 0.85), (2.4, 0.95), (4.3, 0.78)):
        p.add(mound(r, 0.22, 0.17, 0.10, 7).moved(xf((math.sin(a) * 0.5, y, math.cos(a) * 0.5))))
    return p


def broom():
    """Leaning on whatever is behind it. The bristles are up, which is right."""
    r = rng_of(4373)
    p = Piece('broom', ao_reach=0.2)
    m = xf((0, 0, 0.18), rx=-9)
    p.add(tube([(0, 0, 0), (0, 1.15, 0)], 0.017, 5, 'wood', uvrot=90), lathe([(0.03, 1.12), (0.05, 1.2), (0.13, 1.55), (0.0, 1.53)], 7, 'wood', angle=40, soot=0.3, uvrot=90, squash=(1, 0.6)), m=m)
    return p.add(rope([(0.05 * math.sin(a), 1.2, 0.035 * math.cos(a)) for a in np.linspace(0, 2 * PI, 7)], 0.008, 3), m=m)


# light -----------------------------------------------------------------------------------------------------------

def snow_lantern():
    """A lantern on a crook, stuck in the snow, which has melted a ring round it."""
    r = rng_of(4391)
    p = Piece('snow_lantern', ground=False, ao_reach=0.4)
    p.add(tube([(0, 0, 0), (0, 1.95, 0), (0.06, 2.12, 0), (0.20, 2.17, 0), (0.32, 2.09, 0), (0.32, 2.00, 0)], [0.028, 0.024, 0.022, 0.02, 0.018, 0.014], 5, 'wood', soot=0.25, uvrot=90))
    p.add(mound(r, 0.24, 0.24, 0.16, 8))
    lantern(p, 0.32, 1.53, 0, 1.2, hang=0.34)
    return p.add(mound(r, 0.13, 0.13, 0.09, 7).moved(xf((0.32, 1.86, 0))))


def eave_lamp():
    r = rng_of(4397)
    p = Piece('eave_lamp', ground=False, ao_reach=0.4)
    p.add(tube([(0, 2.30, 0.02), (0, 2.34, 0.30), (0, 2.30, 0.52), (0, 2.22, 0.56)], [0.022, 0.02, 0.017, 0.012], 4, 'iron'), tube([(0, 2.02, 0.03), (0, 2.18, 0.20), (0, 2.33, 0.34)], 0.012, 4, 'iron', caps=False))
    p.add(upright(0.44, 0.13, 0.04, r, bevel=0.008, drop=('-z',)), m=xf((0, 1.95, 0.03)))
    lantern(p, 0, 1.80, 0.56, 1.2, hang=0.30)
    return p.add(mound(r, 0.12, 0.12, 0.08, 7).moved(xf((0, 2.12, 0.56))))


# further off -----------------------------------------------------------------------------------------------------

def snow_tree():
    """Bare, with a line of white along the top of every branch. 3.4 m."""
    r = rng_of(4409)
    p = Piece('snow_tree', ao_reach=0.4)

    def limb(a, d, l, w, deep):
        pts = [a]
        for k in range(3):
            d = d + r.uniform(-0.22, 0.22, 3) + A([0, 0.10, 0])
            d /= np.linalg.norm(d)
            pts.append(pts[-1] + d * l / 3)
        p.add(tube([tuple(q) for q in pts], [w, w * 0.8, w * 0.6, w * 0.35], 4 if deep else 6, 'wood', soot=0.5, uvrot=90, caps=False))
        if deep and abs(d[1]) < 0.86:
            up = A([0, w * 0.55, 0])
            p.add(tube([tuple(q + up) for q in pts], [w * 0.75, w * 0.7, w * 0.55, w * 0.3], 3, 'snow', caps=False, tint=0.9, **WHITE))
        if deep < 2:
            for k in range(3 if deep else 5):
                b = pts[1 + k % 3]
                g = r.uniform(0, 2 * PI)
                limb(b, A([math.sin(g) * 0.95, 0.45, math.cos(g) * 0.95]), l * 0.55, w * 0.5, deep + 1)
    limb(A([0.0, 0, 0]), A([0.05, 1.0, 0.03]), 2.3, 0.13, 0)
    return p.add(mound(r, 0.40, 0.36, 0.16, 8))


def roofed(p, r, w, d, e, top, y=0.0):
    """A roof along x over w by d, eaves at e, ridge at top, deep in snow."""
    nx, prof = 8, [(d / 2 + 0.26, e - 0.10), (d / 2 + 0.34, e + 0.02), (d / 2 + 0.24, e + 0.17), (d / 4, (e + top) / 2 + 0.24), (0.10, top + 0.16), (-0.10, top + 0.16), (-d / 4, (e + top) / 2 + 0.24), (-d / 2 - 0.24, e + 0.17), (-d / 2 - 0.34, e + 0.02), (-d / 2 - 0.26, e - 0.10)]
    n = len(prof)
    v = [((i / nx - 0.5) * (w + 0.5), yy + (0 if i in (0, nx) else r.uniform(-0.05, 0.05)) - 0.10 * math.sin(i / nx * PI), z) for i in range(nx + 1) for z, yy in prof]
    f = [t for i in range(nx) for j in range(n - 1) for a in [i * n + j] for t in ((a, a + n, a + n + 1), (a, a + n + 1, a + 1))]
    p.add(orient(Part(v, f, 'snow', tint=0.8, **WHITE), (0, 1, 0)))
    for s in (-1, 1):
        x = s * (w + 0.5) / 2
        p.add(orient(Part([(x, e, 0)] + [(x, yy, z) for z, yy in prof], [(0, i, i + 1) for i in range(1, n)], 'snow', tint=0.5, soot=0.15, wear=0, angle=80), (s, 0, 0)))
        p.add(orient(Part([(s * w / 2, 0, d / 2), (s * w / 2, 0, -d / 2), (s * w / 2, e, -d / 2), (s * w / 2, top, 0), (s * w / 2, e, d / 2)], [(0, 1, 2), (0, 2, 4), (4, 2, 3)], 'cob', soot=0.25, wear=0), (s, 0, 0)))


def chimney(p, r, x, z, y0, y1, w=0.6):
    p.add(stone((w, y1 - y0, w * 0.9), r, bevel=0.03, chips=1, layer='rough', soot=0.3, drop=('-y',)), m=xf((x, (y0 + y1) / 2, z)))
    p.add(stone((w + 0.12, 0.10, w * 0.9 + 0.12), r, bevel=0.02, chips=0, layer='rough', soot=0.4), m=xf((x, y1, z)))
    p.add(cap(r, w * 0.9, w * 0.8, 0.10, 3, 3), m=xf((x, y1 + 0.05, z)))


def far_cottage():
    """Somebody else's, seen from the lane. Nobody goes in, but there is a light."""
    r = rng_of(4421)
    p = Piece('far_cottage', ground=False, ao_reach=0.8)
    w, d, e, top = 5.0, 3.4, 2.1, 3.7
    for s in (-1, 1):
        p.add(orient(quad((-w / 2, 0, s * d / 2), (w / 2, 0, s * d / 2), (w / 2, e, s * d / 2), (-w / 2, e, s * d / 2), 'cob', soot=0.22, wear=0), (0, 0, s)))
    roofed(p, r, w, d, e, top)
    chimney(p, r, -1.4, -0.2, 3.2, 4.4)
    for x in (-1.35, 1.45):
        q = Piece('q')
        window(q, r, 0, 0.85, 1.55, 0.36, z=0.03, emit=1.0 if x > 0 else 0.7, shut=True, dye=GREEN)
        p.add(q.parts, m=xf((x, 0, d / 2)))
        q = Piece('q')
        window(q, r, 0, 0.85, 1.55, 0.36, z=0.03, emit=0.9, shut=False)
        if x > 0:
            p.add(q.parts, m=xf((w / 2, 0, 0.2), ry=90))
    p.add(slab_cut(rect(-0.40, 0.05, 0.40, 1.72), 0, 0.05, 'wood', bevel=0.0, back=False, uvrot=90, dye=INDIGO), m=xf((0.05, 0, d / 2)))
    p.add(cap(r, 1.0, 0.24, 0.10, 4, 3), m=xf((0.05, 1.76, d / 2 + 0.10)))
    for x, s in ((-2.2, 0.5), (0.9, 0.35), (2.2, 0.45)):
        p.add(mound(r, 0.8, 0.45, s), m=xf((x, 0, d / 2 + 0.1)))
    return p


def last_house():
    """The last one up the lane, seen over its wall: a door that has not been used from this side, and two windows, of which one has a lamp in it.
    The lamp is a piece of its own, because it is turned down in the end. The front stands at z 0."""
    r = rng_of(4423)
    p = Piece('last_house', ground=False, ao_reach=0.8)
    w, d, e, top = 7.6, 3.6, 2.55, 4.5
    q = Piece('q')
    q.add(cobface(r, -w / 2, 0, -2.35, e, 2, 4), cobface(r, -1.45, 0, 1.0, e, 3, 4), cobface(r, 2.0, 0, w / 2, e, 2, 4))
    for x0, x1, y0, y1 in ((-2.35, -1.45, 1.1, 1.95), (1.0, 2.0, 1.05, 2.05)):
        q.add(cobface(r, x0, 0, x1, y0, 1, 2), cobface(r, x0, y1, x1, e, 1, 1))
    window(q, r, 1.5, 1.05, 2.05, 0.50, z=-0.12, emit=1.5, dye=INDIGO)
    window(q, r, -1.9, 1.10, 1.95, 0.45, z=-0.12, emit=0.42, dye=INDIGO)
    # two chairs, against the light: one is worn, the other has been dusted
    for x in (-2.12, -1.68):
        q.add(orient(quad((x - 0.13, 1.12, -0.11), (x + 0.13, 1.12, -0.11), (x + 0.10, 1.58, -0.11), (x - 0.10, 1.58, -0.11), 'wood', soot=0.9), (0, 0, 1)))
    door = cot_door('d', 4427, INDIGO, _hoop, light=0.6)
    q.add(door.parts, m=xf((-0.25, 0.05, 0.0)))
    p.add(q.parts)
    roofed_ = Piece('q')
    roofed(roofed_, r, w, d, e, top)
    p.add(roofed_.parts, m=xf((0, 0, -d / 2)))
    chimney(p, r, 2.7, -d / 2 - 0.1, 3.9, 5.3, 0.7)
    icicles(p, r, r.uniform(-3.7, 3.7, 12), e - 0.09, 0.27)
    for x, s in ((-3.2, 0.5), (2.9, 0.42), (0.75, 0.25)):
        p.add(mound(r, 0.9, 0.5, s), m=xf((x, 0, 0.1)))
    return p


def last_lamp():
    """It was put there for one evening."""
    r = rng_of(4441)
    p = Piece('last_lamp', ground=False, ao_reach=0.1)
    p.add(lathe([(0.10, 0.0), (0.105, 0.02), (0.05, 0.05), (0.035, 0.12), (0.085, 0.17), (0.09, 0.24), (0.04, 0.28), (0.0, 0.285)], 9, 'iron', dye=MUSTARD, tint=1.0, angle=40, emit=0.05))
    p.add(lathe([(0.045, 0.28), (0.085, 0.36), (0.075, 0.46), (0.038, 0.60), (0.036, 0.66)], 9, 'cloth_bone', half=1, dye=MUSTARD, emit=1.6, wear=0, angle=80))
    p.flame(0, 0.42, 0.02)
    return p


def snowfield():
    """Sixteen metres of the fields round the village, its rim level."""
    p = Piece('snowfield', ground=False, tile='floor', ao_reach=0.05, ao_power=0.2)
    r = rng_of(4447)
    return p.add(field(8.0, 10, (-0.05, 0.03), 'snow', r, tint=0.8))


SNOW = [snowbed_a, snowbed_b, lane_a, lane_b, yard_a, yard_b, ice_a, brook_a, brook_step, brook_swept, cot_wall_a, cot_wall_b, cot_wall_c, holly_hedge, snow_wall, snow_corner, snow_stub, lane_arch, snow_gate,
        cot_door_a, cot_door_b, cot_door_c, cot_door_d, cot_door_e, cot_door_f, stile, finger_post, post_box, snow_seat, snowman, forge, anvil, cart_blocks, horseshoes, wash_row_a, wash_row_b, cabbages, privy, dog_stone,
        garden_wall, garden_gate, log_pile, sledge, snow_heap, snow_lip, holly, broom, snow_lantern, eave_lamp, snow_tree, far_cottage, snowfield, last_house, last_lamp, cot_hip_l, cot_hip_r, cot_nook_l, cot_nook_r]
SNOW_LIMIT = dict(snowbed_a=140, snowbed_b=140, lane_a=80, lane_b=260, yard_a=160, yard_b=140, ice_a=20, brook_a=340, brook_step=380, brook_swept=460, cot_wall_a=300, cot_wall_b=420, cot_wall_c=1060,
                  holly_hedge=360, snow_wall=280, snow_corner=300, snow_stub=140, lane_arch=940, snow_gate=740, cot_door_a=600, cot_door_b=580, cot_door_c=440, cot_door_d=500, cot_door_e=440,
                  cot_door_f=400, stile=540, finger_post=340, post_box=240, snow_seat=320, snowman=1680, forge=1080, anvil=260, cart_blocks=960, horseshoes=1380, wash_row_a=1450, wash_row_b=1450,
                  cabbages=840, privy=480, dog_stone=320, garden_wall=280, garden_gate=580, log_pile=1020, sledge=240, snow_heap=220, snow_lip=60, holly=500, broom=100, snow_lantern=340, eave_lamp=300,
                  snow_tree=1000, far_cottage=920, snowfield=220, last_house=1560, last_lamp=220, cot_hip_l=300, cot_hip_r=300, cot_nook_l=300, cot_nook_r=300)

from kit_yard import YARD_LIMIT, yard as stands  # noqa: E402
SNOW += stands('snow')
SNOW_LIMIT.update(YARD_LIMIT)
from kit_things import renewed  # noqa: E402
SNOW_LIMIT = {k: int(v * 1.5) for k, v in SNOW_LIMIT.items()}  # snow that is round over its edges (cap) has half as many more of them
SNOW = renewed('snow', SNOW, SNOW_LIMIT)
