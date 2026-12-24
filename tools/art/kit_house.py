"""The Late House and its doors: an inn kitchen of oak, limewash and wool, and the frame that stands in the abbey.

Wall pieces keep the abbey's grid (2 m long, 0.5 m deep, face towards +z, origin at the foot of the face), so they lie on
the same cells. Hearth and coat pegs hang on a wall the same way. Everything else has its origin in the middle of its foot."""
import math

import numpy as np
from kit_props import candle, wick, wood
from kit_stone import orient, quad, rect, rubble_stones
from mesh import A, PI, Field, Part, Piece, lathe, panel_stone, pointed, rng_of, slab_cut, stone, tube, xf

# Wool is one bone-coloured layer in the game; the dye it was dipped in goes in the fraction of the layer number.
# The colours themselves are DYES in src/engine/dungeon.ts.
MADDER, GREEN, INDIGO, MUSTARD, PLUM, LINEN, CHARCOAL = 1, 2, 3, 4, 5, 6, 7


def cloth(size, r, bevel=0.03, tint=0.5, soot=0.0, emit=0.0, pale=False, jitter=0.06, segments=1, drop=(), **kw):
    """Folded or stuffed cloth."""
    return stone(size, r, bevel=bevel, chips=0, jitter=jitter, drop=drop, layer='cloth_bone', half=1 if pale else 0, tint=tint, soot=soot,
                 emit=emit, angle=70, wear=0, segments=segments, **kw)


def leather(size, r, bevel=0.02, soot=0.5, tint=0.3, drop=(), **kw):
    return stone(size, r, bevel=bevel, chips=0, jitter=0.08, drop=drop, layer='wood', tint=tint, soot=soot, angle=60, wear=0.4, **kw)


def sheet(fn, nu, nv, facing, two=False, layer='cloth_bone', half=0, **kw):
    """Cloth as a grid: fn(s, t) -> point, s across and t down, both 0..1."""
    v = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    uv = A([(i / nu * 0.5, 0.015 + 0.5 * half + 0.45 * j / nv) for j in range(nv + 1) for i in range(nu + 1)])
    f = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            f += [(a, a + nu + 1, a + nu + 2), (a, a + nu + 2, a + 1)]
    f = A(f)
    kw.setdefault('angle', 80)
    kw.setdefault('wear', 0)
    p = orient(Part(v, f, layer, uv=uv[f], **kw), facing)
    if not two:
        return [p]
    q = Part(p.v - A(facing, float) / np.linalg.norm(facing) * 0.008, p.f[:, ::-1], layer, uv=p.uv[:, ::-1], **kw)
    return [p, q]


def post(h, w, d, r, bevel=0.0, drop=('+x', '-x'), **kw):
    """An upright timber, foot at the origin, grain along it."""
    return wood(h, w, d, r, bevel=bevel, drop=drop, **kw).moved(xf((0, h / 2, 0), rz=90))


def jar(p, r, x, y, z, h=0.13, rad=0.045, layer='iron', sides=6, **kw):
    p.add(lathe([(rad * 0.85, 0), (rad, h * 0.65), (rad * 0.65, h * 0.82), (rad * 0.8, h), (0, h * 1.02)], sides, layer, angle=40, **kw).moved(xf((x, y, z))))


def cup(p, x, y, z, s=1.0):
    p.add(lathe([(0.028, 0), (0.046, 0.05), (0.050, 0.085), (0.042, 0.083), (0.0, 0.066)], 7, 'cloth_bone', half=1, tint=0.9, angle=50, wear=0).moved(xf((x, y, z), s=s)))
    p.add(tube([(0.045, 0.07, 0), (0.078, 0.055, 0), (0.042, 0.025, 0)], 0.008, 3, 'cloth_bone', caps=False, half=1, tint=0.9, wear=0).moved(xf((x, y, z), s=s, ry=30)))


def plate(p, x, y, z, s=1.0, dye=INDIGO):
    """China: what is wax elsewhere, dry and shiny, with a painted ring."""
    m = xf((x, y, z), s=s)
    # The ring lies on the plate instead of being cut into it: the low tier's models lose corners, and the middle must not take the ring's colour.
    p.add(lathe([(0.070, 0.0), (0.120, 0.018), (0.072, 0.009), (0.0, 0.009)], 12, 'wax', tint=1.0, wear=0, angle=60), lathe([(0.117, 0.0192), (0.100, 0.0160)], 12, 'wax', dye=dye, tint=0.9, wear=0, angle=60), m=m)


def loaf(p, r, m, s=1.0):
    """A long one, slashed three times before it went in."""
    p.add(lathe([(0.0, -0.140), (0.045, -0.125), (0.074, -0.075), (0.084, 0.0), (0.074, 0.075), (0.045, 0.125), (0.0, 0.140)], 9, 'wood', dye=MUSTARD, tint=1.0, wear=0.6, angle=80, squash=(0.82, 1.0)), m=m @ xf((0, 0.052 * s, 0), rz=90, s=s))
    for i in (-1, 0, 1):
        p.add(orient(Part([(i * 0.062 - 0.030, 0.1205 - 0.012 * abs(i), -0.038), (i * 0.062 - 0.008, 0.1225 - 0.012 * abs(i), -0.030), (i * 0.062 + 0.030, 0.1205 - 0.012 * abs(i), 0.038), (i * 0.062 + 0.008, 0.1225 - 0.012 * abs(i), 0.030)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=1, dye=MUSTARD, tint=1.0, wear=0), (0, 1, 0)), m=m @ xf(s=s))


def kettle_at(p, m):
    p.add(lathe([(0.10, 0.0), (0.135, 0.05), (0.125, 0.12), (0.07, 0.165), (0.06, 0.175), (0.02, 0.185), (0.022, 0.21), (0.0, 0.215)], 10, 'iron', angle=40, tint=0.8, soot=lambda v: np.clip(0.6 - v[:, 1] * 5, 0, 0.6)),
          tube([(0.11, 0.06, 0), (0.17, 0.10, 0), (0.20, 0.165, 0)], [0.026, 0.019, 0.013], 5, 'iron', tint=0.8),
          tube([(-0.075, 0.15, 0), (-0.085, 0.24, 0), (0, 0.285, 0), (0.085, 0.24, 0), (0.075, 0.15, 0)], 0.011, 4, 'iron', caps=False, tint=0.3), m=m)


# the doors -----------------------------------------------------------------------------------------------------

def door_frame():
    """An ordinary kitchen door frame. It has no business here, and it has been painted every spring."""
    r = rng_of(701)
    p = Piece('door_frame', ao_reach=0.7)
    p.add(stone((1.46, 0.12, 0.62), r, bevel=0.03, chips=2, chipsize=0.09, drop=('-y',), layer='trim', tint=0.6), m=xf((0, 0.06, 0.03)))
    w, h = 0.65, 2.40
    for s in (-1, 1):
        p.add(post(h - 0.12 - 0.15, 0.13, 0.20, r, bevel=0.012, tint=0.75 if s < 0 else 0.55), m=xf((s * (w - 0.065), 0.12, 0)))
        p.add(wood(1.98, 0.035, 0.05, r, bevel=0.0, drop=('+x', '-x'), tint=0.4), m=xf((s * (w - 0.145), 0.12 + 1.03, -0.045), rz=90))      # the stop
        # architrave, front and back, a little wider than the post so that the outline is a door's and not a gallows'
        for sz in (-1, 1):
            p.add(post(h - 0.12 - 0.13, 0.115, 0.028, r, bevel=0.008, tint=0.9), m=xf((s * (w - 0.035), 0.12, sz * 0.112)))
            p.add(wood(0.15, 0.20, 0.045, r, bevel=0.010, drop=('-y',), tint=0.3), m=xf((s * (w - 0.035), 0.22, sz * 0.118)))
        for y in (0.62, 1.86) if s < 0 else ():
            p.add(stone((0.03, 0.17, 0.05), r, bevel=0.006, chips=0, layer='iron', tint=0.9), m=xf((s * (w - 0.14), y, 0.09)))               # hinges
    p.add(stone((0.02, 0.16, 0.07), r, bevel=0.0, chips=0, drop=('+x',), layer='iron', tint=1.0), m=xf((w - 0.135, 1.16, 0.02)))
    p.add(wood(2 * w + 0.02, 0.15, 0.20, r, bevel=0.014, tint=0.6), m=xf((0, h - 0.075, 0)))
    for sz in (-1, 1):
        p.add(wood(2 * w + 0.12, 0.13, 0.030, r, bevel=0.008, tint=0.9), m=xf((0, h - 0.065, sz * 0.113)))
    p.add(wood(2 * w + 0.24, 0.045, 0.31, r, bevel=0.014, chips=1, tint=0.45), m=xf((0, h + 0.018, 0)))
    # a sprig and a horseshoe over it: somebody's idea of keeping things out
    a = np.radians(np.linspace(-215, 35, 7))
    p.add(tube([(0.055 * math.cos(t), h - 0.07 + 0.06 * math.sin(t), 0.140) for t in a], 0.013, 4, 'iron', tint=1.0))
    return p


def door_light():
    """What is on the other side: a slice of kitchen, all in fire colours. Fits the opening of door_frame at the same origin."""
    p = Piece('door_light', ground=False, ao_reach=0.05)
    w, y0, y1 = 0.522, 0.12, 2.26
    nx, ny = 6, 10

    def em(v):
        x, y = v[:, 0], v[:, 1]
        fire = np.exp(-(((x - 0.12) / 0.34) ** 2 + ((y - 0.62) / 0.55) ** 2))
        return np.clip(0.34 + 0.66 * fire + 0.10 * np.exp(-((y - 1.75) / 0.2) ** 2), 0, 1)
    v = [(-w + 2 * w * i / nx, y0 + (y1 - y0) * j / ny, 0) for j in range(ny + 1) for i in range(nx + 1)]
    f = []
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f += [(a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)]
    kw = dict(layer='cloth_bone', half=1, wear=0, tint=1.0)
    p.add(orient(Part(A(v) + (0, 0, -0.03), f, emit=em, **kw), (0, 0, 1)), orient(Part(A(v) + (0, 0, -0.045), f, emit=em, **kw), (0, 0, -1)))
    # what stands in front of that fire, on both sides of the pane, darker than it
    shapes = [([(-w, 2.02), (w, 2.02), (w, 2.16), (-w, 2.16)], 0.10),                                                       # a beam
              ([(-w, 0.12), (w, 0.12), (w, 0.30), (-w, 0.24)], 0.20),                                                       # the floor
              ([(-w, 0.84), (-0.06, 0.84), (-0.06, 0.90), (-w, 0.90)], 0.06), ([(-0.18, 0.22), (-0.13, 0.22), (-0.13, 0.84), (-0.18, 0.84)], 0.06),   # a table
              ([(-0.40, 0.90), (-0.23, 0.90), (-0.20, 0.97), (-0.25, 1.05), (-0.38, 1.05), (-0.43, 0.97)], 0.05),           # the kettle on it
              ([(-0.13, 0.90), (-0.075, 0.90), (-0.07, 0.98), (-0.135, 0.98)], 0.05),
              ([(0.20, 0.26), (0.50, 0.28), (0.50, 0.70), (0.44, 1.16), (0.27, 1.16), (0.25, 0.62), (0.20, 0.60)], 0.05),   # a chair
              ([(0.10, 1.66), (0.16, 1.60), (0.22, 1.66), (0.18, 1.80), (0.14, 1.80)], 0.95), ([(0.155, 1.80), (0.165, 1.80), (0.165, 2.02), (0.155, 2.02)], 0.10)]   # a lamp
    for q, e in shapes:
        k = len(q)
        for z, d in ((-0.024, 1), (-0.051, -1)):
            p.add(orient(Part([(x, y, z) for x, y in q], [(0, i, i + 1) for i in range(1, k - 1)], emit=e, soot=0.6 if e < 0.5 else 0, **kw), (0, 0, d)))
    return p


# the room -----------------------------------------------------------------------------------------------------------

def house_floor():
    r = rng_of(709)
    p = Piece('house_floor', tile='floor', ao_reach=0.25)
    ws = [0.30, 0.27, 0.31, 0.26, 0.29, 0.30, 0.27]
    z = -1.0
    for i, w in enumerate(ws):
        cut = (-0.35, 0.55, -0.75, 0.15, 0.80, -0.10, 0.40)[i]
        o, tn = r.random(2), r.random(2)
        for (x0, x1, sk), t in zip(((-1.0, cut, (3,)), (cut, 1.0, (1,))), tn):
            wear = 0.012 * r.random()
            p.add(panel_stone(rect(x0, z, x1, z + w), -wear, -0.022, r, bevel=0.009, chip=0, nick=0, skip=sk, tilt=0, bulge=0, plane='xz', layer='wood', tint=t, soot=0.12,
                              uvmap=lambda c, o=o, k=round(8 * t) / 8: np.stack([(c[:, 0] + 1) / 2 + o[0], c[:, 1] / 2 + o[1] + k], 1)))
        z += w
    return p


H = 3.72                                                         # the walls' height: a hand over the beams


def plaster(r, x0, y0, x1, y1, z=-0.05, n=1):
    """Limewash between timbers, not quite flat, dirty where people lean and where smoke gathers."""
    def steps(a, b):
        m = min(0.16, (b - a) / 3)                                # a narrow ring next to the timbers holds their shade
        return A([a, a + m, *np.linspace(a + m, b - m, n + 1)[1:-1], b - m, b])
    xs, ys = steps(x0, x1), steps(y0, y1)
    n = len(xs) - 1
    v = [(x, y, z + (0.012 * r.uniform(-1, 1) if 0 < i < n and 0 < j < n else 0)) for j, y in enumerate(ys) for i, x in enumerate(xs)]
    f = []
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            f += [(a, a + 1, a + n + 2), (a, a + n + 2, a + n + 1)]
    so = lambda q: np.clip(0.10 + 0.40 * np.clip((q[:, 1] - 2.5) / 1.1, 0, 1) + 0.25 * np.clip((1.5 - q[:, 1]) / 0.5, 0, 1), 0, 1)
    q = Part(v, f, 'trim', dye=LINEN, soot=so, tint=0.4 + 0.6 * r.random(), uvoff=(r.random(), r.random()), angle=60, wear=0)          # lime over clay, not cloth: that wore a weave
    q.pale = 0.75
    return q


def shell(top=H - 0.02, gap=None):
    """Back, ends and top: seen only from outside and from above."""
    out = [quad((1, 0, -0.5), (-1, 0, -0.5), (-1, top, -0.5), (1, top, -0.5), 'rough', soot=0.6, tint=0.4)]
    for s in (-1, 1):
        out.append(orient(quad((s, 0, -0.5), (s, 0, -0.03), (s, top, -0.03), (s, top, -0.5), 'rough', soot=0.6, tint=0.4), (s, 0, 0)))
    out.append(orient(quad((-1, top, -0.5), (1, top, -0.5), (1, top, -0.06), (-1, top, -0.06), 'rough', soot=0.75, tint=0.2), (0, 1, 0)))
    return out


def wainscot(p, r, x0, x1, top=1.02):
    """Upright boards to the height of a table, with a rail over them and a skirting under."""
    n = max(1, int(round((x1 - x0) / 0.22)))
    w = (x1 - x0) / n
    for i in range(n):
        o = r.random(2)
        p.add(panel_stone(rect(x0 + i * w, 0.155, x0 + (i + 1) * w, top - 0.01), -0.010 + r.uniform(-0.004, 0.004), -0.03, r, bevel=0.010, chip=0, nick=0, skip=(0, 2), tilt=0, bulge=0, layer='wood', soot=0.22,
                          uvmap=lambda c, o=o: np.stack([c[:, 1] / 2 + o[0], c[:, 0] / 2 + o[1]], 1)))
    p.add(wood(x1 - x0, 0.15, 0.05, r, bevel=0.012, drop=('-y', '-z', '+x', '-x'), soot=0.35, tint=0.3), m=xf(((x0 + x1) / 2, 0.075, 0.010)))
    p.add(wood(x1 - x0, 0.07, 0.09, r, bevel=0.012, drop=('-z', '+x', '-x'), tint=0.5), m=xf(((x0 + x1) / 2, top + 0.03, 0.022)))


def timbers(p, r, mid=2.30, x=((-1, 0), (1, 0))):
    """Half a post at each end, so that a run of walls has whole ones; a rail and a plate."""
    for s in (-1, 1):
        p.add(post(H - 0.2, 0.11, 0.12, r, drop=('+x', '-x', '-z', '+y' if s > 0 else '-y'), bevel=0.010, soot=0.15, tint=0.35), m=xf((s * 0.945, 0, -0.005)))
    p.add(wood(2.0, 0.22, 0.20, r, bevel=0.014, drop=('-z', '+x', '-x'), soot=0.35, tint=0.4), m=xf((0, H - 0.11, -0.03)))
    if mid:
        p.add(wood(1.78, 0.13, 0.09, r, bevel=0.012, drop=('-z', '+x', '-x'), soot=0.2, tint=0.6), m=xf((0, mid, -0.012)))


def house_wall():
    r = rng_of(719)
    p = Piece('house_wall', wall=False, tile='wall')
    wainscot(p, r, -0.89, 0.89)
    timbers(p, r)
    p.add(plaster(r, -0.885, 1.09, 0.885, 2.23), plaster(r, -0.885, 2.37, 0.885, H - 0.225))
    a = math.degrees(math.atan2(1.18, 0.72))
    p.add(wood(1.36, 0.12, 0.06, r, bevel=0.010, drop=('-z', '+x', '-x'), soot=0.25, tint=0.5), m=xf((-0.52, 2.92, -0.022), rz=a))          # a brace
    p.add(shell())
    return p


def house_wall_window():
    r = rng_of(727)
    p = Piece('house_wall_window', tile='wall')
    wainscot(p, r, -0.89, 0.89)
    timbers(p, r, mid=0)
    w, y0, y1 = 0.58, 1.26, 2.60
    p.add(plaster(r, -0.885, 1.09, -w - 0.08, H - 0.225), plaster(r, w + 0.08, 1.09, 0.885, H - 0.225), plaster(r, -w - 0.08, y1 + 0.10, w + 0.08, H - 0.225), plaster(r, -w - 0.08, 1.09, w + 0.08, y0 - 0.05))
    for s in (-1, 1):                                             # deep reveals
        p.add(orient(quad((s * w, y0, -0.05), (s * w, y0, -0.30), (s * w, y1, -0.30), (s * w, y1, -0.05), 'cloth_bone', half=1, soot=0.35, tint=0.4, wear=0), (-s, 0, 0)))
        p.add(post(y1 - y0 + 0.16, 0.09, 0.05, r, bevel=0.010, drop=('+x', '-x', '-z'), tint=0.6), m=xf((s * (w + 0.035), y0 - 0.08, -0.03)))
    p.add(wood(2 * w + 0.26, 0.11, 0.06, r, bevel=0.012, drop=('-z',), tint=0.7), m=xf((0, y1 + 0.05, -0.025)))
    p.add(wood(2 * w + 0.22, 0.055, 0.36, r, bevel=0.014, drop=('-z',), tint=0.8), m=xf((0, y0 - 0.02, -0.10)))
    p.add(orient(quad((-w, y1, -0.05), (w, y1, -0.05), (w, y1, -0.30), (-w, y1, -0.30), 'cloth_bone', half=1, soot=0.5, tint=0.3, wear=0), (0, -1, 0)))
    # night, in small panes, no two quite in one plane so that each takes the light by itself
    nx, ny = 4, 5
    pw, ph = 2 * w / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            x, y = -w + pw * i, y0 + ph * j
            a, b, c = r.uniform(-0.012, 0.012, 3)
            p.add(orient(Part([(x, y, -0.29 + a), (x + pw, y, -0.29 + b), (x + pw, y + ph, -0.29 + c), (x, y + ph, -0.29 + a + c - b)], [(0, 1, 2), (0, 2, 3)], 'iron', angle=5, soot=0.45 + 0.3 * r.random(), tint=r.random(), wear=0), (0, 0, 1)))
    for i in range(1, nx):
        p.add(tube([(-w + pw * i, y0, -0.27), (-w + pw * i, y1, -0.27)], 0.017 if i != nx / 2 else 0.032, 4, 'wood', caps=False, turn=PI / 4, uvrot=90, soot=0.2))
    for j in range(1, ny):
        p.add(tube([(-w, y0 + ph * j, -0.265), (w, y0 + ph * j, -0.265)], 0.015, 4, 'wood', caps=False, turn=PI / 4, soot=0.2))
    # a jug with something dried in it, on the sill
    jar(p, r, 0.36, y0 + 0.008, -0.10, 0.19, 0.06, 'cloth_bone', 7, half=1, tint=0.5, soot=0.15, wear=0)
    for a in range(5):
        q = a * 1.3
        p.add(tube([(0.36, y0 + 0.17, -0.10), (0.36 + 0.06 * math.sin(q), y0 + 0.33, -0.10 + 0.05 * math.cos(q)), (0.36 + 0.11 * math.sin(q), y0 + 0.42 - 0.03 * (a % 2), -0.10 + 0.07 * math.cos(q))], [0.004, 0.006, 0.018], 3, 'wood', soot=0.3, wear=0))
    p.add(shell())
    return p


def house_wall_low():
    r = rng_of(733)
    p = Piece('house_wall_low', tile='wall')
    wainscot(p, r, -1.0, 1.0, 0.78)
    p.add(wood(2.0, 0.09, 0.60, r, bevel=0.018, chips=1, chipsize=0.05, drop=('-y', '+x', '-x'), tint=0.55), m=xf((0, 0.855, -0.24)))
    p.add([q for q in shell(0.82)][:3])
    return p


def house_corner():
    """The post the whole house leans on."""
    r = rng_of(739)
    p = Piece('house_corner', ao_reach=0.8)
    p.add(stone((0.74, 0.30, 0.74), r, bevel=0.04, chips=2, chipsize=0.10, drop=('-y',), layer='trim', tint=0.5), m=xf((0, 0.15, 0)))
    p.add(post(H + 0.10 - 0.28, 0.62, 0.62, r, bevel=0.05, drop=('-x',), tint=0.45, soot=lambda v: 0.15 + 0.3 * np.clip((v[:, 1] - 2.4) / 1.2, 0, 1)), m=xf((0, 0.28, 0)))
    p.add(stone((0.68, 0.07, 0.68), r, bevel=0.012, chips=0, layer='iron', tint=0.6), m=xf((0, 0.62, 0)))
    p.add(stone((0.68, 0.07, 0.68), r, bevel=0.012, chips=0, layer='iron', tint=0.6), m=xf((0, H - 0.45, 0)))
    return p


def house_door():
    """The door on this side. The mat has been wiped on for longer than the house has had a floor."""
    r = rng_of(743)
    p = Piece('house_door', tile='wall')
    w, h = 0.52, 2.16
    wainscot(p, r, -0.89, -w - 0.12)
    wainscot(p, r, w + 0.12, 0.89)
    timbers(p, r, mid=0)
    p.add(plaster(r, -0.885, 1.09, -w - 0.13, H - 0.225), plaster(r, w + 0.13, 1.09, 0.885, H - 0.225), plaster(r, -w - 0.13, h + 0.16, w + 0.13, H - 0.225))
    for s in (-1, 1):
        p.add(post(h, 0.13, 0.13, r, bevel=0.014, drop=('+x', '-x', '-z'), tint=0.7), m=xf((s * (w + 0.065), 0, 0.0)))
    p.add(wood(2 * w + 0.40, 0.16, 0.15, r, bevel=0.016, drop=('-z',), tint=0.8), m=xf((0, h + 0.08, 0.0)))
    xs = np.linspace(-w, w, 6)
    for i in range(5):
        o = r.random(2)
        p.add(panel_stone(rect(xs[i], 0.03, xs[i + 1], h), -0.02 + r.uniform(-0.003, 0.003), -0.05, r, bevel=0.011, chip=0, nick=0.3, skip=(2,), tilt=0, bulge=0, layer='wood', tint=(0.2, 0.6, 0.35, 0.8, 0.45)[i],
                          uvmap=lambda c, o=o: np.stack([c[:, 1] / 2 + o[0], c[:, 0] / 2 + o[1]], 1)))
    for y in (0.42, 1.74):
        p.add(slab_cut([(-w + 0.01, y - 0.045), (0.30, y - 0.022), (0.40, y), (0.30, y + 0.022), (-w + 0.01, y + 0.045)], -0.022, 0.0, 'iron', bevel=0.0, back=False, tint=0.9))
    a = np.arange(7) * PI / 3.5
    p.add(tube([(0.36 + 0.06 * math.sin(t), 1.02 + 0.06 * math.cos(t), 0.012) for t in a], 0.012, 4, 'iron', closed=True, tint=1.0, up=(0, 0, 1)))
    p.add(stone((0.09, 0.20, 0.02), r, bevel=0.006, chips=0, drop=('-z',), layer='iron', tint=0.7), m=xf((0.36, 1.08, -0.012)))
    p.add(shell())
    # the mat: rushes, a dark border
    for sx, sz, y, so, half in ((0.98, 0.62, 0.012, 0.75, 0), (0.80, 0.44, 0.017, 0.45, 1)):
        p.add(cloth((sx, y, sz), r, bevel=0.006, soot=so, pale=half, jitter=0.0, drop=('-y',), tint=0.3), m=xf((0, y / 2, 0.48)))
    return p


def beam():
    r = rng_of(751)
    p = Piece('beam', ground=False, ao_reach=0.6)
    b = stone((6.0, 0.30, 0.28), r, bevel=0.03, chips=3, chipsize=0.05, layer='wood', tint=0.3, soot=0.35, uvoff=(0.3, 0.1)).fixed()
    p.add(b, m=xf((0, 3.55, 0)))
    for x in (-1.7, 0.9, 2.1):                                 # hooks, and what winter needs
        p.add(tube([(x, 3.41, 0), (x, 3.33, 0), (x + 0.03, 3.30, 0), (x + 0.05, 3.34, 0)], 0.010, 3, 'iron', tint=0.8))
    for i in range(7):                                          # a string of onions
        q = i * 2.2
        p.add(lathe([(0.0, -0.05), (0.045, -0.01), (0.035, 0.03), (0.0, 0.07)], 5, 'cloth_bone', half=1, soot=0.25 * (i % 3), emit=0.03, wear=0, angle=80).moved(xf((-1.67 + 0.05 * math.sin(q), 3.24 - 0.065 * i, 0.05 * math.cos(q)), rz=20 * math.sin(q))))
    for k in range(3):                                          # herbs, head down
        q = k * PI / 2 + 0.4
        p.add(tube([(0.93, 3.31, 0), (0.93 + 0.05 * math.sin(q), 3.14, 0.05 * math.cos(q)), (0.93 + 0.09 * math.sin(q), 2.98, 0.09 * math.cos(q))], [0.010, 0.035, 0.008], 4, 'wood', soot=0.55, wear=0, tint=0.9))
    return p


def hearth():
    """Wide enough to sit beside, never let go out. Stands against a wall: z = 0 is the wall's face."""
    r = rng_of(757)
    p = Piece('hearth', ao_reach=1.0)
    W, D, ow, oh = 1.30, 0.62, 0.74, 1.12
    for a, b in ((-1.36, -0.52), (-0.51, 0.47), (0.48, 1.36)):          # three flags, the middle one hollowed by whoever stood there to stir, and ash on all of them
        p.add(stone((b - a, 0.10 - 0.008 * (a == -0.51), 0.62 + r.uniform(-0.015, 0.015)), r, bevel=0.024, chips=1, chipsize=0.10, drop=('-y', '-z'), layer='trim', tint=r.uniform(0.1, 0.5), soot=lambda v: 0.34 + 0.40 * np.clip((0.10 - v[:, 2]) / 0.35, 0, 1), wear=0.5), m=xf(((a + b) / 2, 0.05, D + 0.28)))
    # the jambs: field stone in courses, no two alike, black where the smoke has leaned out
    black = lambda v: 0.10 + 0.62 * np.clip((ow + 0.13 - np.abs(v[:, 0])) / 0.16, 0, 1) + 0.25 * np.clip((v[:, 1] - 0.9) / 0.6, 0, 1)
    for s in (-1, 1):
        y = 0.0
        for i, h in enumerate((0.31, 0.25, 0.29, 0.22, 0.27, 0.20)):
            cuts = ((0.0, 0.33, 1.0), (0.0, 0.62, 1.0), (0.0, 0.45, 1.0), (0.0, 1.0), (0.0, 0.36, 1.0), (0.0, 0.58, 1.0))[(i + (s > 0) * 2) % 6]
            for a, b in zip(cuts, cuts[1:]):
                w = (W - ow) * (b - a)
                d = D + 0.030 * r.uniform(-1, 1)
                p.add(stone((w - 0.014, h - 0.014, d), r, bevel=0.034, chips=1 if r.random() < 0.4 else 0, chipsize=0.08, jitter=0.03, drop=('-y', '-z'), layer='trim', tint=r.random(), soot=black, uvoff=(r.random(), r.random())),
                      m=xf((s * (ow + (W - ow) * (a + b) / 2), y + h / 2, d / 2)))
            y += h
        p.add(quad(*[(s * x, yy, D - 0.035) for x, yy in (((ow, 0), (W, 0), (W, 1.54), (ow, 1.54)) if s > 0 else ((W, 0), (ow, 0), (ow, 1.54), (W, 1.54)))], 'rough', soot=0.75))          # what one sees between them
    top = 1.54
    p.add(wood(2.86, 0.24, 0.30, r, bevel=0.028, chips=2, chipsize=0.07, drop=('-z',), tint=0.4, soot=lambda v: 0.7 * np.clip((0.0 - v[:, 1]) / 0.1, 0, 1) * np.clip((0.9 - np.abs(v[:, 0])) / 0.2, 0, 1)), m=xf((0, oh + 0.30, D - 0.02)))   # the bressummer
    p.add(quad((-ow, oh, D - 0.05), (ow, oh, D - 0.05), (ow, oh + 0.2, D - 0.05), (-ow, oh + 0.2, D - 0.05), 'brick', soot=0.85))
    p.add(wood(2.98, 0.06, 0.40, r, bevel=0.016, chips=1, chipsize=0.05, drop=('-z',), tint=0.75), m=xf((0, top + 0.03, D - 0.12)))
    # the breast, limewashed, drawing in to the roof
    ys, wd, dp = (top + 0.05, 2.35, H), (1.18, 0.98, 0.86), (0.50, 0.44, 0.38)
    so = lambda v: np.clip(0.10 + 0.55 * np.exp(-((v[:, 1] - 1.6) / 0.5) ** 2) * np.exp(-(v[:, 0] / 0.7) ** 2) + 0.25 * np.clip((v[:, 1] - 2.8), 0, 1), 0, 1)
    for j in range(2):
        a, b = (wd[j], ys[j], dp[j]), (wd[j + 1], ys[j + 1], dp[j + 1])
        n = 3
        for i in range(n):
            x0, x1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
            p.add(orient(quad((x0 * a[0], a[1], a[2]), (x1 * a[0], a[1], a[2]), (x1 * b[0], b[1], b[2]), (x0 * b[0], b[1], b[2]), 'trim', dye=LINEN, soot=so, tint=0.7, wear=0, angle=60), (0, 0, 1)))
        for s in (-1, 1):
            p.add(orient(quad((s * a[0], a[1], 0), (s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), (s * b[0], b[1], 0), 'trim', dye=LINEN, soot=so, tint=0.5, wear=0), (s, 0, 0)))
    for q in p.parts[-10:]:
        q.pale = 0.75
    p.add(orient(quad((-wd[2], H, 0), (wd[2], H, 0), (wd[2], H, dp[2]), (-wd[2], H, dp[2]), 'rough', soot=0.9), (0, 1, 0)))
    # the fire's own room
    lit = lambda v: 0.42 * np.exp(-(((v[:, 0]) / 0.45) ** 2 + ((v[:, 1] - 0.22) / 0.42) ** 2))
    n = 4
    for j in range(3):
        for i in range(n):
            x0, x1, y0, y1 = -ow + 2 * ow * i / n, -ow + 2 * ow * (i + 1) / n, 0.45 * j, 0.45 * (j + 1)
            p.add(quad((x0, y0, 0.05), (x1, y0, 0.05), (x1, y1, 0.05), (x0, y1, 0.05), 'brick', soot=0.75, emit=lit, tint=0.4))
    for s in (-1, 1):
        p.add(orient(quad((s * ow, 0, 0.05), (s * ow, 0, D - 0.02), (s * ow, oh + 0.2, D - 0.02), (s * ow, oh + 0.2, 0.05), 'brick', soot=0.75, emit=lambda v: 0.10 * np.clip(1 - v[:, 1], 0, 1)), (-s, 0, 0)))
    p.add(orient(quad((-ow, 0.055, 0.05), (ow, 0.055, 0.05), (ow, 0.055, D), (-ow, 0.055, D), 'rough', soot=0.8, emit=0.08), (0, 1, 0)))
    # dogs, logs, embers
    p.add(lathe([(0.44, 0.05), (0.30, 0.13), (0.10, 0.17), (0.0, 0.17)], 9, 'rough', squash=(1.15, 0.55), emit=lambda v: np.clip(0.95 - 1.3 * np.hypot(v[:, 0], v[:, 2] - 0.30), 0.05, 0.9), soot=0.8, angle=20).moved(xf((0, 0, 0.32))))
    p.parts[-1].emit = lambda v: np.clip(0.98 - 1.7 * np.hypot(v[:, 0], (v[:, 2] - 0.32) * 1.6), 0.05, 0.9)
    for s in (-1, 1):
        p.add(tube([(s * 0.34, 0.06, 0.56), (s * 0.34, 0.16, 0.54), (s * 0.34, 0.40, 0.57)], [0.022, 0.02, 0.026], 4, 'iron', tint=0.9), tube([(s * 0.34, 0.16, 0.55), (s * 0.34, 0.15, 0.12)], 0.018, 4, 'iron'))
    hot = lambda v: np.clip(0.75 - (v[:, 1] - 0.16) * 3.2 - 0.8 * np.abs(v[:, 0]), 0.0, 0.75)
    for (x, y, z, l, rad, ry, rz) in ((0.0, 0.215, 0.24, 1.0, 0.070, 4, 2), (0.03, 0.215, 0.40, 0.92, 0.062, -5, -2), (-0.03, 0.325, 0.32, 0.84, 0.060, 14, 7)):
        q = tube([(-l / 2, 0, 0), (0, 0.015, 0), (l / 2, 0, 0)], [rad * 0.9, rad, rad * 0.85], 6, 'wood', soot=0.75, tint=0.1, angle=50)
        q = q.moved(xf((x, y, z), ry=ry, rz=rz))
        q.emit = hot
        p.add(q)
    # a crane, and the pot that is always on
    p.add(tube([(-0.66, 0.10, 0.30), (-0.66, 1.06, 0.30)], 0.020, 4, 'iron'), tube([(-0.66, 1.02, 0.30), (-0.20, 1.02, 0.42), (-0.16, 0.99, 0.43)], 0.016, 4, 'iron'), tube([(-0.17, 1.0, 0.43), (-0.17, 0.80, 0.43)], 0.008, 3, 'iron', caps=False))
    p.add(lathe([(0.0, 0.0), (0.10, 0.02), (0.145, 0.09), (0.13, 0.17), (0.15, 0.19), (0.12, 0.185), (0.0, 0.17)], 9, 'iron', angle=40, soot=0.3, tint=0.4).moved(xf((-0.17, 0.55, 0.43))))
    p.add(tube([(-0.30, 0.73, 0.43), (-0.17, 0.82, 0.43), (-0.04, 0.73, 0.43)], 0.008, 3, 'iron', caps=False))
    # copper: three pans on hooks along the beam, by size, and a jelly mould on the shelf
    for i, (x, q) in enumerate(((-1.18, 0.135), (-0.90, 0.115), (1.14, 0.125))):
        m = xf((x, oh + 0.10, D + 0.145), rx=-6, rz=(5, -4, 3)[i])
        p.add(lathe([(0.0, 0.055), (q * 0.80, 0.050), (q, 0.0), (q * 0.92, 0.004), (q * 0.74, 0.040), (0.0, 0.042)], 10, 'iron', dye=MUSTARD, tint=1.0, wear=1.0, emit=0.015, angle=40), m=m @ xf((0, -0.27, 0), rx=90))
        p.add(slab_cut([(-0.012, -0.20), (0.012, -0.20), (0.016, 0.0), (0.0, 0.02), (-0.016, 0.0)], -0.004, 0.006, 'iron', bevel=0.0, back=False, tint=0.7), m=m)
    p.add(lathe([(0.085, 0), (0.090, 0.05), (0.055, 0.11), (0.030, 0.12), (0.0, 0.10)], 8, 'iron', dye=MUSTARD, tint=1.0, wear=1.0, angle=25).moved(xf((-0.50, top + 0.06, D - 0.13))))
    # on the shelf: a jug, a tin, two candles that have been let burn down
    jar(p, r, -0.98, top + 0.06, D - 0.12, 0.24, 0.075, 'cloth_bone', 7, half=1, tint=0.7, soot=0.1, wear=0)
    jar(p, r, -0.76, top + 0.06, D - 0.14, 0.15, 0.055, 'iron', 6, tint=0.9)
    jar(p, r, 1.02, top + 0.06, D - 0.12, 0.17, 0.065, 'wood', 6, tint=0.5)
    for x, h in ((0.60, 0.15), (0.72, 0.09)):
        p.add(lathe([(0.055, 0), (0.05, 0.015), (0.027, 0.02), (0.025, h), (0.0, h - 0.006)], 6, 'wax', tint=0.8, emit=0.05, angle=50).moved(xf((x, top + 0.06, D - 0.10))))
        p.add(wick(x, top + 0.06 + h, D - 0.10, 0.03))
        p.flame(x, top + 0.06 + h + 0.03, D - 0.10)
    p.flames = [(0.0, 0.34, 0.34), (-0.20, 0.27, 0.36), (0.22, 0.28, 0.33)] + p.flames
    return p


# furniture ------------------------------------------------------------------------------------------------------------

def armchair():
    """Ida's. Faces +z; the seat is at 0.45 and 0.56 wide between the arms."""
    r = rng_of(761)
    p = Piece('armchair', ao_reach=0.5)
    so = 0.10
    worn = lambda v: 0.10 + 0.22 * np.clip((0.35 - v[:, 1]) / 0.3, 0, 1)
    kw = dict(dye=GREEN, soot=worn)
    p.add(cloth((0.60, 0.20, 0.60), r, bevel=0.04, tint=0.4, drop=('-y',), **kw), m=xf((0, 0.31, 0.03)))
    # the cushion has a hollow in it, by now
    n = 5
    v = [(-0.275 + 0.55 * i / n, 0.462 - 0.040 * (math.sin(PI * i / n) * math.sin(PI * j / n)) ** 0.8 - (0.035 if i in (0, n) or j in (0, n) else 0), -0.20 + 0.53 * j / n) for j in range(n + 1) for i in range(n + 1)]
    f = [q for j in range(n) for i in range(n) for q in ((j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1), (j * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1))]
    p.add(orient(Part(v, f, 'cloth_bone', half=0, dye=MUSTARD, soot=0.10, tint=0.8, wear=0, angle=80), (0, 1, 0)))
    p.add(cloth((0.56, 0.075, 0.55), r, bevel=0.030, soot=0.14, tint=0.7, dye=MUSTARD, drop=('-y', '+y')), m=xf((0, 0.392, 0.065)))
    # the back: a pad that swells between buttons, and a roll over the top of it
    m = xf((0, 0.79, -0.30), rx=-9)
    nx, ny = 6, 7
    def pad(i, j):
        x, y = -0.27 + 0.54 * i / nx, -0.36 + 0.74 * j / ny
        dent = 1.0 if (i + j) % 2 == 0 and 0 < i < nx and 0 < j < ny else 0.0
        return (x, y, 0.112 - 0.040 * dent - 0.055 * (i in (0, nx) or j in (0, ny)))
    v = [pad(i, j) for j in range(ny + 1) for i in range(nx + 1)]
    f = []
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i
            f += [(a, b, c), (a, c, d)] if (i + j) % 2 == 0 else [(a, b, d), (b, c, d)]
    p.add(orient(Part(v, f, 'cloth_bone', half=0, dye=GREEN, tint=0.6, wear=0, angle=75, soot=lambda q: 0.05 + 6.0 * np.clip(0.098 - q[:, 2], 0, 0.05)), (0, 0, 1)), m=m)
    p.add(cloth((0.62, 0.80, 0.13), r, bevel=0.045, tint=0.35, drop=('-y', '+z'), **kw), m=m @ xf((0, -0.01, -0.02)))
    p.add(tube([(-0.31, 0.37, 0.035), (-0.16, 0.42, 0.045), (0.16, 0.42, 0.045), (0.31, 0.37, 0.035)], 0.055, 7, 'cloth_bone', dye=GREEN, tint=0.7, soot=0.08, wear=0, angle=80), m=m)
    for s in (-1, 1):
        p.add(cloth((0.11, 0.36, 0.58), r, bevel=0.035, tint=0.4, drop=('-y', '+y'), **kw), m=xf((s * 0.36, 0.40, 0.02)))                                      # arms, and the roll on each
        p.add(tube([(s * 0.365, 0.595, -0.27), (s * 0.370, 0.605, 0.05), (s * 0.370, 0.600, 0.315)], [0.066, 0.075, 0.078], 8, 'cloth_bone', dye=GREEN, tint=0.75, soot=0.06, wear=0, angle=70))
        p.add(lathe([(0.0, 0.012), (0.022, 0.010), (0.058, 0.004), (0.070, 0.0)], 8, 'cloth_bone', dye=MUSTARD, tint=0.6, soot=0.15, wear=0).moved(xf((s * 0.370, 0.600, 0.318), rx=90)))
        p.add(cloth((0.10, 0.52, 0.26), r, bevel=0.045, tint=0.35, **kw), m=xf((s * 0.345, 0.93, -0.20), ry=-s * 10, rx=-7))                         # wings
        for z in (-0.24, 0.27):
            p.add(tube([(s * 0.33, 0, z * 1.06), (s * 0.31, 0.12, z), (s * 0.31, 0.22, z)], [0.022, 0.038, 0.030], 6, 'wood', tint=0.3, soot=0.2, uvrot=90))
    # the shawl over the back and down one side, knitted, fringed by being old
    def fn(s, t):
        u = t * 1.9 - 0.55
        x = -0.20 + 0.46 * s + 0.03 * math.sin(7 * s + 2 * t)
        w = 0.012 * math.sin(s * 14 + t * 4)
        c = 0.10
        if u < 0:
            return (x, 1.225 + u * 0.95 + w * 0.5, -0.485 - 0.08 * u + w + 0.07 * max(0, 1 + u * 5) )
        k = min(1, u / 0.22)
        return (x + 0.03 * u, 1.245 - 0.02 * k - max(0, u - 0.22) * 0.62 + w * 0.4, -0.45 + c * 2.35 * k + 0.08 * max(0, u - 0.22) + w)
    p.add(sheet(fn, 5, 7, (0, 0.6, 0.6), half=1, soot=lambda v: 0.10 + 0.28 * (np.sin(v[:, 1] * 38) > 0), dye=MADDER, tint=0.9))
    q = p.parts[-1]
    p.add(Part(q.v, q.f[:, ::-1], q.layer, uv=q.uv[:, ::-1], angle=80, wear=0, soot=0.4, dye=MADDER, tint=0.6))
    return p


def counter():
    """Two metres of oak that things have been laid on. The buyer stands at +z."""
    r = rng_of(769)
    p = Piece('counter', ao_reach=0.6)
    W, D, Ht = 1.90, 0.56, 0.90
    for i, w in enumerate((0.23, 0.21, 0.24)):
        z = (-0.34 + 0.115, -0.34 + 0.23 + 0.105, -0.34 + 0.44 + 0.12)[i]
        p.add(wood(2.0, 0.055, w - 0.006, r, bevel=0.013, chips=1 if i == 2 else 0, chipsize=0.05, drop=('-y',), tint=(0.5, 0.8, 0.65)[i]), m=xf((0, Ht + 0.027, z)))
    for a, w, d in ((0, W, D), (90, D, W), (180, W, D), (270, D, W)):
        n = 3 if w > 1 else 1
        s = w / n
        m = xf(ry=a) @ xf((0, 0, d / 2))
        for i in range(n):
            x = -w / 2 + s * (i + 0.5)
            p.add(panel_stone(rect(x - s / 2 + 0.05, 0.14, x + s / 2 - 0.05, Ht - 0.08), -0.022, -0.030, r, bevel=0.035, chip=0, nick=0, tilt=0, bulge=0, layer='wood', soot=0.15, tint=0.4,
                              uvmap=lambda c, o=r.random(2): np.stack([c[:, 1] / 2 + o[0], c[:, 0] / 2 + o[1]], 1)), m=m)
        for i in range(n + 1):
            p.add(wood(Ht - 0.10, 0.09, 0.04, r, bevel=0.008, drop=('+x', '-x', '-z'), tint=0.7), m=m @ xf((-w / 2 + s * i, Ht / 2, -0.012), rz=90))
        p.add(wood(w + 0.05, 0.13, 0.05, r, bevel=0.010, drop=('-y', '-z', '+x', '-x'), tint=0.3, soot=0.3), m=m @ xf((0, 0.065, 0.0)))
        p.add(wood(w + 0.02, 0.08, 0.04, r, bevel=0.008, drop=('-z', '+x', '-x', '+y'), tint=0.7), m=m @ xf((0, Ht - 0.04, -0.006)))
    y = Ht + 0.055
    # scales, a ledger, a dish for pennies
    p.add(lathe([(0.07, 0), (0.06, 0.02), (0.014, 0.04), (0.012, 0.30), (0.02, 0.32), (0.0, 0.34)], 6, 'iron', tint=1.0, angle=40), tube([(-0.17, 0.285, 0), (0, 0.305, 0), (0.17, 0.27, 0)], 0.008, 3, 'iron', tint=1.0), m=xf((-0.62, y, -0.05), ry=14))
    for s, yy in ((-1, 0.10), (1, 0.085)):
        m = xf((-0.62, y, -0.05), ry=14) @ xf((s * 0.17, 0, 0))
        p.add(lathe([(0.02, yy - 0.02), (0.07, yy), (0.0, yy - 0.006)], 7, 'iron', tint=1.0, angle=40), m=m)
        for q in range(3):
            t = q * 2.1
            p.add(tube([(0.065 * math.sin(t), yy, 0.065 * math.cos(t)), (0, 0.28, 0)], 0.003, 3, 'iron', caps=False), m=m)
    p.add(leather((0.30, 0.045, 0.22), r, bevel=0.010, soot=0.5, drop=('-y',)), stone((0.27, 0.03, 0.20), r, bevel=0.0, chips=0, layer='cloth_bone', half=1, tint=1.0, wear=0).moved(xf((0.006, 0.005, 0.006))), m=xf((0.10, y + 0.022, 0.02), ry=-12))
    p.add(lathe([(0.05, 0), (0.09, 0.03), (0.082, 0.03), (0.0, 0.014)], 8, 'wood', tint=0.9, angle=40), m=xf((0.62, y, 0.08)))
    coins(p, r, 0.62, y + 0.014, 0.08, 6, 0.045, 0.020)
    return p


def coins(p, r, x, y, z, n, spread, rad, sides=7):
    for i in range(n):
        a, d = i * 2.4, spread * math.sqrt((i + 0.3) / n)
        p.add(lathe([(rad, 0), (rad * 0.94, rad * 0.22), (0, rad * 0.22)], sides, 'iron', angle=30, tint=1.0, wear=1.0, emit=0.05).moved(xf((x + d * math.sin(a), y + 0.0045 * (i % 3) * rad / 0.02, z + d * math.cos(a)), ry=30 * i) @ xf(rx=7 * (i % 3), rz=-6 * (i % 2))))


def rack(p, r, W, D, Ht, ys, back=True):
    """Open shelves: two sides, boards, a boarded back."""
    for s in (-1, 1):
        p.add(post(Ht, 0.04, D, r, bevel=0.008, drop=('-x',), tint=0.45), m=xf((s * W / 2, 0, 0)))
    for y in ys:
        p.add(wood(W - 0.04, 0.035, D - 0.01, r, bevel=0.007, drop=('+x', '-x'), tint=0.65), m=xf((0, y, 0)))
    p.add(wood(W + 0.10, 0.05, D + 0.06, r, bevel=0.012, tint=0.8), m=xf((0, Ht + 0.02, 0.01)))
    if back:
        n = 4
        for i in range(n):
            x0, x1 = -W / 2 + W * i / n, -W / 2 + W * (i + 1) / n
            p.add(orient(quad((x0, 0.05, -D / 2 + 0.01), (x1, 0.05, -D / 2 + 0.01), (x1, Ht, -D / 2 + 0.01), (x0, Ht, -D / 2 + 0.01), 'wood', uvrot=90, uvoff=(0.21 * i, 0.3 * i), soot=0.4, tint=(i * 0.37) % 1), (0, 0, 1)))
        p.add(orient(quad((-W / 2, 0, -D / 2), (W / 2, 0, -D / 2), (W / 2, Ht, -D / 2), (-W / 2, Ht, -D / 2), 'wood', soot=0.5), (0, 0, -1)))


def boot(p, r, m, soot=0.55):
    p.add(leather((0.10, 0.075, 0.25), r, bevel=0.025, soot=soot, drop=('-y',)), m=m @ xf((0, 0.037, 0.03)))
    p.add(tube([(0, 0.05, -0.05), (0, 0.16, -0.055), (0, 0.27, -0.055)], [0.052, 0.050, 0.062], 6, 'wood', soot=soot, tint=0.3, uvrot=90, angle=60), m=m)


def shelf_clothes():
    r = rng_of(773)
    p = Piece('shelf_clothes', ao_reach=0.4)
    W, D, Ht = 1.60, 0.44, 1.90
    ys = (0.12, 0.62, 1.06, 1.48)
    rack(p, r, W, D, Ht, ys)
    kinds = [dict(pale=True, dye=LINEN), dict(soot=0.1, dye=MADDER), dict(soot=0.1, dye=INDIGO), dict(pale=True, soot=0.1, dye=MUSTARD), dict(soot=0.1, dye=GREEN), dict(soot=0.1, dye=PLUM)]
    k = 0
    for y, stacks in ((0.62, ((-0.52, 3), (-0.05, 3), (0.48, 2))), (1.06, ((-0.50, 2), (0.50, 3))), (1.48, ((-0.45, 3), (0.05, 2)))):
        for x, n in stacks:
            yy = y + 0.018
            for i in range(n):
                h = r.uniform(0.055, 0.085)
                p.add(cloth((r.uniform(0.34, 0.40), h, 0.32), r, bevel=0.022, tint=r.random(), jitter=0.04, drop=('-y',), **kinds[k % 6]), m=xf((x + r.uniform(-0.01, 0.01), yy + h / 2, 0.02), ry=r.uniform(-4, 4)))
                yy += h
                k += 1
    # gloves, laid out in pairs over the edge
    for x, kd in ((-0.10, dict(soot=0.1, dye=INDIGO)), (0.12, dict(soot=0.1, dye=MADDER))):
        for s in (-1, 1):
            p.add(cloth((0.075, 0.03, 0.20), r, bevel=0.012, drop=('-y',), **kd), m=xf((x + s * 0.045, 1.095, 0.08), ry=s * 8))
            p.add(cloth((0.07, 0.10, 0.022), r, bevel=0.010, **kd), m=xf((x + s * 0.055, 1.05, 0.215), rx=6))
    for i, x in enumerate((-0.52, 0.30)):
        for s in (-1, 1):
            boot(p, r, xf((x + s * 0.075, 0.137, 0.02), ry=s * 5), 0.35 + 0.2 * i)
    p.add(lathe([(0.0, 0.0), (0.055, 0.0), (0.055, 0.30), (0.0, 0.30)], 6, 'cloth_bone', half=1, tint=0.6, wear=0).moved(xf((0.40, 1.555, 0.02), rz=88) @ xf((0, -0.02, 0))))      # a bolt of shroud linen
    p.add(cloth((0.42, 0.10, 0.30), r, bevel=0.03, soot=0.2, dye=INDIGO), m=xf((-0.35, Ht + 0.095, 0.0), ry=7))
    return p


def shelf_things():
    r = rng_of(787)
    p = Piece('shelf_things', ao_reach=0.35)
    W, D, Ht = 1.60, 0.36, 1.90
    ys = (0.12, 0.62, 1.02)
    rack(p, r, W, D, Ht, ys)
    zb = -D / 2 + 0.02
    # rings on nails, in rows, above the last shelf
    for j in range(2):
        for i in range(8):
            if (i + j * 3) % 5 == 4 or j and i % 2:
                continue
            x, y = -0.66 + i * 0.19, 1.72 - j * 0.22
            p.add(tube([(x, y, zb), (x, y + 0.012, zb + 0.055)], 0.007, 3, 'iron', caps=False))
            R = 0.036
            p.add(tube([(x + R * math.cos(t), y - R + 0.006 + R * math.sin(t), zb + 0.035) for t in np.arange(5) * PI / 2.5], 0.0095, 3, 'iron', closed=True, up=(0, 0, 1), tint=1.0, wear=1.0, emit=0.06 if (i + j) % 3 == 0 else 0.0))
    p.add(wood(W - 0.06, 0.05, 0.02, r, bevel=0.0, drop=('-z', '+x', '-x')), m=xf((0, 1.73, zb)))
    # lanterns
    for x, y, s in ((-0.55, 1.038, 1.0), (0.10, 0.638, 1.15), (0.56, 1.038, 0.9)):
        m = xf((x, y, 0.02), s=s)
        p.add(lathe([(0.07, 0), (0.072, 0.025), (0.055, 0.03)], 6, 'iron', tint=0.8, angle=30), lathe([(0.052, 0.03), (0.052, 0.17)], 6, 'cloth_bone', half=1, soot=0.35, tint=0.6, emit=0.10, wear=0, angle=20),
              lathe([(0.075, 0.165), (0.07, 0.185), (0.025, 0.25), (0.0, 0.255)], 6, 'iron', tint=0.8, angle=30), tube([(-0.03, 0.24, 0), (0, 0.30, 0), (0.03, 0.24, 0)], 0.007, 3, 'iron', caps=False), m=m)
    # jars, a tray of brooches, boxes, a stopped clock
    for i, (x, y) in enumerate(((-0.25, 1.038), (-0.12, 1.038), (0.02, 1.038), (-0.62, 0.638), (-0.48, 0.638), (0.42, 0.638), (0.56, 0.638))):
        jar(p, r, x, y, r.uniform(-0.03, 0.05), r.uniform(0.11, 0.19), r.uniform(0.04, 0.055), ('cloth_bone', 'iron', 'wood')[i % 3], 5, tint=r.random(), **(dict(half=1, wear=0, emit=0.04) if i % 3 == 0 else {}))
    p.add(cloth((0.30, 0.03, 0.22), r, bevel=0.008, soot=0.2, dye=PLUM, drop=('-y',), jitter=0), m=xf((-0.20, 0.655, 0.05), rx=8))
    for i in range(6):
        p.add(lathe([(0.017, 0), (0.012, 0.008), (0, 0.012)], 5, 'iron', tint=1.0, wear=1.0, emit=0.08).moved(xf((-0.30 + 0.095 * (i % 3), 0.668 + 0.012 * (i < 3), 0.0 + 0.09 * (i // 3)))))
    p.add(wood(0.34, 0.20, 0.24, r, bevel=0.012, tint=0.2, drop=('-y',)), m=xf((-0.50, 0.238, 0.0), ry=6))
    p.add(wood(0.26, 0.14, 0.22, r, bevel=0.010, tint=0.7, drop=('-y',)), m=xf((-0.12, 0.208, 0.01), ry=-9))
    p.add(slab_cut([(-0.12, 0), (0.12, 0), (0.12, 0.05), (0.09, 0.09), (0.09, 0.25), (0.0, 0.34), (-0.09, 0.25), (-0.09, 0.09), (-0.12, 0.05)], -0.05, 0.05, 'wood', bevel=0.008, tint=0.5), m=xf((0.45, 0.138, 0.0), ry=-6))
    p.add(lathe([(0.062, 0), (0.062, 0.008), (0, 0.008)], 8, 'cloth_bone', half=1, wear=0, tint=1.0), m=xf((0.455, 0.325, 0.052), ry=-6) @ xf(rx=90))
    p.add(wood(0.40, 0.16, 0.24, r, bevel=0.012, tint=0.35, drop=('-y',)), m=xf((0.42, Ht + 0.125, 0.0), ry=4))
    p.add(lathe([(0.10, 0), (0.14, 0.05), (0.13, 0.05), (0.0, 0.03)], 8, 'iron', tint=1.0, angle=40), m=xf((-0.35, Ht + 0.045, 0.02)))
    return p


def dipping_pot():
    """Maud's: a deep vat let into an iron stove, and the frame she hangs the dipped ones on. Worked from +z."""
    r = rng_of(797)
    p = Piece('dipping_pot', ao_reach=0.6)
    p.add(stone((1.14, 0.08, 1.0), r, bevel=0.02, chips=2, chipsize=0.09, drop=('-y',), layer='slab'), m=xf((0, 0.04, 0)))
    # a pot-bellied stove: three feet, a belly with a band and rivets round it, a plate that things are kept warm on
    for i in range(3):
        t = i * 2 * PI / 3 + PI / 3
        p.add(tube([(0.40 * math.sin(t), 0.08, 0.36 * math.cos(t)), (0.36 * math.sin(t), 0.15, 0.32 * math.cos(t)), (0.30 * math.sin(t), 0.24, 0.27 * math.cos(t))], [0.038, 0.030, 0.045], 6, 'iron', tint=0.5))
    p.add(lathe([(0.26, 0.17), (0.37, 0.21), (0.435, 0.30), (0.450, 0.39), (0.425, 0.49), (0.37, 0.57), (0.36, 0.60)], 14, 'iron', squash=(1, 0.88), angle=60, tint=0.35, soot=lambda v: np.clip(0.55 - (v[:, 1] - 0.17) * 1.1, 0.1, 0.55)))
    p.add(lathe([(0.446, 0.372), (0.466, 0.376), (0.466, 0.410), (0.446, 0.414)], 14, 'iron', squash=(1, 0.88), angle=30, tint=0.9, wear=1.0))
    p.add(lathe([(0.36, 0.595), (0.505, 0.600), (0.512, 0.622), (0.500, 0.640), (0.34, 0.642)], 14, 'iron', squash=(1, 0.88), angle=30, tint=0.7, wear=1.0))
    # the fire door stands open
    z = 0.386
    p.add(orient(quad((-0.15, 0.25, z + 0.012), (0.15, 0.25, z + 0.012), (0.15, 0.49, z + 0.012), (-0.15, 0.49, z + 0.012), 'rough', soot=0.8, emit=lambda v: np.clip(1.0 - 2.4 * (v[:, 1] - 0.25), 0.3, 1)), (0, 0, 1)))
    for a, b, w, h in ((0, 0.232, 0.38, 0.040), (0, 0.508, 0.38, 0.040), (-0.170, 0.370, 0.040, 0.24), (0.170, 0.370, 0.040, 0.24)):
        p.add(stone((w, h, 0.05), r, bevel=0.010, chips=0, drop=('-z',), layer='iron', tint=0.8), m=xf((a, b, z + 0.008)))
    p.add(stone((0.30, 0.25, 0.026), r, bevel=0.010, chips=0, layer='iron', tint=0.6), m=xf((0.19, 0.370, z + 0.035), ry=-62) @ xf((0.15, 0, 0)))
    p.add(tube([(0.345, 0.335, z + 0.30), (0.385, 0.350, z + 0.32), (0.360, 0.395, z + 0.30)], 0.009, 4, 'iron', dye=MUSTARD, wear=1.0, tint=1.0))
    for x, y, zz, l in ((-0.05, 0.285, z + 0.03, 0.22), (0.04, 0.312, z + 0.02, 0.2)):
        p.add(tube([(x - l / 2, y, zz), (x + l / 2, y + 0.02, zz + 0.02)], 0.026, 6, 'wood', soot=0.8, emit=0.25))
    # the vat: beaten copper, black below, a rolled rim; the wax in it stands a hand under that and has set along the edge
    p.add(lathe([(0.29, 0.636), (0.345, 0.70), (0.372, 0.79), (0.378, 0.90), (0.398, 0.930), (0.412, 0.945), (0.410, 0.968), (0.385, 0.975), (0.362, 0.958), (0.352, 0.905)], 16, 'iron', dye=MUSTARD, angle=62, tint=0.9, wear=1.0, soot=lambda v: np.clip(0.75 - (v[:, 1] - 0.64) * 3.2, 0, 0.75)))
    for y, q in ((0.885, 0.3815),):
        for i in range(12):
            t = i * PI / 6 + (y > 0.85) * PI / 12
            p.add(lathe([(0.010, 0), (0.006, 0.006), (0, 0.007)], 4, 'iron', dye=MUSTARD, wear=1.0, tint=1.0).moved(xf((q * math.sin(t), y, q * math.cos(t)), ry=math.degrees(t)) @ xf(rx=90)))
    ripple = lambda v: np.clip(0.36 + 0.16 * np.sin(v[:, 0] * 13 + 2 * np.sin(v[:, 2] * 7)) * np.sin(v[:, 2] * 11 + 1) - 0.34 * np.clip((np.hypot(v[:, 0], v[:, 2]) - 0.27) / 0.08, 0, 1), 0.02, 1)
    p.add(lathe([(0.360, 0.936), (0.335, 0.926), (0.300, 0.917), (0.22, 0.914), (0.11, 0.914), (0.0, 0.914)], 16, 'wax', angle=60, tint=0.9, emit=ripple))
    for s in (-1, 1):
        p.add(tube([(s * 0.408, 0.84 + 0.066 * math.sin(t), 0.075 * math.cos(t)) for t in np.arange(8) * PI / 4], 0.013, 5, 'iron', closed=True, up=(1, 0, 0), angle=70, dye=MUSTARD, wear=1.0))
    F = Field((-0.55, 0.05, -0.5), (0.55, 1.05, 0.55), 0.0125)
    for a, L, q in ((0.35, 0.20, 0.020), (0.62, 0.34, 0.026), (0.90, 0.15, 0.018), (1.55, 0.24, 0.022), (2.5, 0.30, 0.024), (2.8, 0.16, 0.017), (4.2, 0.22, 0.022), (5.2, 0.17, 0.018), (5.62, 0.36, 0.026), (5.95, 0.21, 0.019)):
        F.run([(math.sin(a) * d, y, math.cos(a) * d) for d, y in ((0.375, 0.968), (0.400, 0.980), (0.420, 0.955), (0.406, 0.945 - L * 0.4), (0.392, 0.95 - L * 0.8), (0.390, 0.95 - L))], q * 0.9, q, 1.45, 0.022)
    F.ellipsoid((0.24, 0.650, 0.30), (0.17, 0.016, 0.075), 0.03)
    F.run([(0.25, 0.655, 0.36), (0.27, 0.650, 0.43), (0.272, 0.60, 0.448), (0.272, 0.47, 0.420)], 0.018, 0.020, 1.5, 0.03)
    p.add(F.mesh(430, tint=0.8, emit=lambda v: 0.10 * np.clip((v[:, 1] - 0.88) / 0.1, 0, 1)))
    # the frame behind, and tonight's candles, some dipped more often than others
    for s in (-1, 1):
        p.add(post(1.86, 0.05, 0.05, r, bevel=0.0, drop=('-x',), tint=0.5), m=xf((s * 0.53, 0.0, -0.44)))
    for z, y in ((-0.44, 1.80), (-0.44, 1.42)):
        p.add(tube([(-0.60, y, z), (0.60, y, z)], 0.022, 4, 'wood', turn=0.785))
    for y, L0 in ((1.78, 0.23), (1.40, 0.27)):
        for i in range(8):
            if (i + (y > 1.5) * 2) % 8 == 5:
                continue
            x, L, q = -0.44 + i * 0.125, L0 + r.uniform(-0.02, 0.03), r.uniform(0.014, 0.026)
            p.add(lathe([(0.0, y - 0.075 - L), (q, y - 0.045 - L), (q * 0.86, y - 0.080), (0.003, y)], 5, 'wax', tint=0.9, angle=75).moved(xf((x, 0, -0.44 + 0.035))))
    p.flame(0.0, 0.33, 0.44)
    return p


def cupboard():
    """The one that keeps things. 1.5 m wide, 2.1 m tall; the right door stands ajar and it is not empty."""
    r = rng_of(809)
    p = Piece('cupboard', ao_reach=0.6)
    W, D, Ht = 1.44, 0.56, 2.04
    y0 = 0.12
    for s in (-1, 1):
        p.add(wood(Ht - y0, 0.05, D, r, bevel=0.0, drop=('-x', '+x'), tint=0.5), m=xf((s * (W / 2 - 0.025), (Ht + y0) / 2, 0), rz=90))
    for y, w, d, h in ((0.07, W + 0.06, D + 0.05, 0.14), (Ht + 0.03, W + 0.08, D + 0.07, 0.07), (Ht + 0.085, W + 0.18, D + 0.14, 0.055)):
        p.add(wood(w, h, d, r, bevel=0.015, chips=1 if y > 2.1 else 0, chipsize=0.05, drop=('-y',) if y < 1 else (), tint=0.7), m=xf((0, y, 0.01)))
    p.add(orient(quad((-W / 2, y0, -D / 2), (W / 2, y0, -D / 2), (W / 2, Ht, -D / 2), (-W / 2, Ht, -D / 2), 'wood', soot=0.5), (0, 0, -1)))
    p.add(orient(quad((-W / 2, y0, -D / 2 + 0.03), (W / 2, y0, -D / 2 + 0.03), (W / 2, Ht, -D / 2 + 0.03), (-W / 2, Ht, -D / 2 + 0.03), 'wood', soot=0.85), (0, 0, 1)))
    for y in (0.62, 1.10, 1.58):
        p.add(wood(W - 0.1, 0.03, D - 0.10, r, bevel=0.0, drop=('+x', '-x', '-z'), soot=0.5), m=xf((0, y, -0.03)))

    def leaf(w, sg):
        """A panelled door, hinge at x = 0, running towards sg * x."""
        out = []
        c = sg * w / 2
        h0, h1 = y0 + 0.02, Ht - 0.01
        for x in (sg * 0.05, sg * (w - 0.05)):
            out.append(wood(h1 - h0, 0.10, 0.04, r, bevel=0.007, drop=('+x', '-x'), tint=0.6).moved(xf((x, (h0 + h1) / 2, 0), rz=90)))
        for y, h in ((h0 + 0.06, 0.12), (1.02, 0.12), (h1 - 0.06, 0.12)):
            out.append(wood(w - 0.2, h, 0.038, r, bevel=0.007, drop=('+x', '-x'), tint=0.75).moved(xf((c, y, 0))))
        for a, b in ((h0 + 0.12, 0.96), (1.08, h1 - 0.12)):
            for d, m in ((1, xf()), (-1, xf(ry=180))):
                q = panel_stone(rect(-(w - 0.2) / 2, a, (w - 0.2) / 2, b), 0.010, -0.004, r, bevel=0.05, chip=0, nick=0, tilt=0, bulge=0, layer='wood', tint=0.35, soot=0.12 if d > 0 else 0.4,
                                uvmap=lambda c, o=r.random(2): np.stack([c[:, 1] / 2 + o[0], c[:, 0] / 2 + o[1]], 1))
                out.append(q.moved(xf((c, 0, 0)) @ m))
        out.append(lathe([(0.012, 0), (0.026, 0.02), (0.0, 0.04)], 6, 'iron', tint=1.0, wear=1.0).moved(xf((sg * (w - 0.06), 1.02, 0.02)) @ xf(rx=90)))
        return out
    z = D / 2 + 0.005
    p.add(leaf(W / 2 - 0.02, 1), m=xf((-W / 2 + 0.01, 0, z)))
    p.add(leaf(W / 2 - 0.02, -1), m=xf((W / 2 - 0.01, 0, z), ry=58))
    # what shows through the gap: linen, a lantern, something with a glint
    for y, k in ((0.635, 3), (1.115, 2), (1.595, 3)):
        yy = y
        for i in range(k):
            p.add(cloth((0.42, 0.08, 0.32), r, bevel=0.022, pale=i % 2 == 0, soot=0.1, dye=(LINEN, INDIGO, MUSTARD)[i % 3], drop=('-y',)), m=xf((0.30, yy + 0.04, 0.0), ry=r.uniform(-5, 5)))
            yy += 0.08
    p.add(wood(0.34, 0.20, 0.26, r, bevel=0.012, drop=('-y',), tint=0.9), m=xf((0.30, 0.24, 0.0), ry=8))
    # and on top, where things go that nobody has asked for yet
    p.add(cloth((0.50, 0.15, 0.34), r, bevel=0.045, soot=0.1, dye=GREEN, jitter=0.12), m=xf((-0.36, Ht + 0.185, 0.0), ry=9))
    p.add(lathe([(0.10, 0), (0.12, 0.12), (0.08, 0.20), (0.09, 0.23), (0.0, 0.22)], 7, 'iron', tint=0.9, angle=40).moved(xf((0.42, Ht + 0.112, 0.02))))
    return p


def table_laid():
    """Laid for two. It always is."""
    r = rng_of(811)
    p = Piece('table_laid', ao_reach=0.6)
    y = 0.75
    z = -0.44
    for i, w in enumerate((0.23, 0.21, 0.24, 0.20)):
        p.add(wood(1.60 - r.uniform(0, 0.02), 0.045, w - 0.006, r, bevel=0.012, drop=('-y',), tint=(0.6, 0.85, 0.5, 0.75)[i]), m=xf((0, y - 0.022, z + w / 2)))
        z += w
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(lathe([(0.030, 0), (0.036, 0.10), (0.026, 0.16), (0.042, 0.40), (0.030, 0.50), (0.045, 0.56), (0.045, 0.71)], 6, 'wood', uvrot=90, tint=0.4, angle=40).moved(xf((sx * 0.68, 0, sz * 0.33))))
        p.add(wood(0.62, 0.09, 0.03, r, bevel=0.0, drop=('+x', '-x')), m=xf((sx * 0.68, 0.655, 0), ry=90))
    for sz in (-1, 1):
        p.add(wood(1.32, 0.09, 0.03, r, bevel=0.0, drop=('+x', '-x')), m=xf((0, 0.655, sz * 0.33)))
    # a runner, hanging over both ends
    def fn(s, t):
        x = -0.98 + 1.96 * t
        w = 0.17 * (2 * s - 1)
        if abs(x) < 0.79:
            return (x, y + 0.008, w)
        o = abs(x) - 0.79
        return (math.copysign(0.79 + min(0.02, o), x), y + 0.006 - o, w + 0.012 * math.sin(s * 9))
    p.add(sheet(fn, 2, 9, (0, 1, 0), soot=lambda v: 0.05 + 0.5 * (np.abs(np.abs(v[:, 2]) - 0.17) < 0.02), dye=INDIGO, tint=0.7, angle=50))
    cup(p, -0.34, y, 0.27, 1.25)
    cup(p, 0.36, y, -0.24, 1.25)
    for x, zz in ((-0.52, 0.26), (0.54, -0.25)):
        plate(p, x, y, zz)
    # bread, and the end already cut
    p.add(wood(0.40, 0.022, 0.22, r, bevel=0.006, tint=0.2, drop=('-y',)), m=xf((0.10, y + 0.012, 0.04), ry=18))
    m = xf((0.10, y + 0.022, 0.04), ry=18)
    loaf(p, r, m)
    kettle_at(p, xf((-0.12, y + 0.009, -0.08), ry=205, s=1.05))
    return p


def stool():
    r = rng_of(821)
    p = Piece('stool', ao_reach=0.4)
    p.add(lathe([(0.165, 0.405), (0.18, 0.42), (0.18, 0.445), (0.16, 0.455), (0.0, 0.445)], 10, 'wood', angle=35, tint=0.6))
    for i in range(3):
        a = i * 2 * PI / 3 + 0.3
        p.add(tube([(0.21 * math.sin(a), 0, 0.21 * math.cos(a)), (0.10 * math.sin(a), 0.42, 0.10 * math.cos(a))], [0.020, 0.027], 5, 'wood', uvrot=90, tint=0.3, angle=60))
        b = a + 2 * PI / 3
        p.add(tube([(0.165 * math.sin(a), 0.18, 0.165 * math.cos(a)), (0.165 * math.sin(b), 0.18, 0.165 * math.cos(b))], 0.012, 4, 'wood', caps=False, tint=0.5))
    return p


def rug():
    """Woven from whatever coats were past mending. Flat: 3 x 2 m, 15 mm."""
    r = rng_of(823)
    p = Piece('rug', ao_reach=0.1, ground=False)
    # stripes across the length: (width, soot, dye, pale)
    S = [(0.10, 0.10, INDIGO, 0), (0.05, 0.0, LINEN, 1), (0.16, 0.10, MADDER, 0), (0.05, 0.2, CHARCOAL, 0), (0.08, 0.05, MUSTARD, 1), (0.05, 0.2, CHARCOAL, 0), (0.18, 0.10, GREEN, 0), (0.04, 0.0, LINEN, 1), (0.14, 0.15, INDIGO, 0),
         (0.04, 0.0, MUSTARD, 1), (0.18, 0.10, MADDER, 0), (0.06, 0.2, CHARCOAL, 0)]
    S = S + [(0.74, 0.15, INDIGO, 0)] + S[::-1]
    k = 3.0 / sum(q[0] for q in S)
    x = -1.5
    nz = 4
    for w, so, dy, pale in S:
        w *= k
        v, f, uv = [], [], []
        for j in range(nz + 1):
            z = -1.0 + 2.0 * j / nz
            for a in (x, x + w):
                v.append((a, 0.013 + 0.004 * math.sin(a * 5 + z * 3), z + (0.018 * math.sin(a * 4.0) if j in (0, nz) else 0)))
                uv.append(((z + 1) / 2, 0.5 * pale + 0.03 + 0.2 * (a - x) + 0.13 * ((x * 1.7) % 1)))
        for j in range(nz):
            a = 2 * j
            f += [(a, a + 2, a + 3), (a, a + 3, a + 1)]
        f, uv = A(f), A(uv)
        p.add(orient(Part(v, f, 'cloth_bone', uv=uv[f], soot=so, dye=dy, tint=r.random(), wear=0, angle=80), (0, 1, 0)))
        x += w
    # its thickness, and a diamond down the middle
    for a, b, d in (((-1.5, -1), (1.5, -1), (0, 0, -1)), ((-1.5, 1), (1.5, 1), (0, 0, 1)), ((-1.5, -1), (-1.5, 1), (-1, 0, 0)), ((1.5, -1), (1.5, 1), (1, 0, 0))):
        p.add(orient(quad((a[0], 0.0, a[1]), (b[0], 0.0, b[1]), (b[0], 0.013, b[1]), (a[0], 0.013, a[1]), 'cloth_bone', half=0, soot=0.6, wear=0), d))
    for z in (-0.62, 0.0, 0.62):
        for s, y, dy, pale in ((0.26, 0.020, MADDER, 0), (0.17, 0.023, LINEN, 1), (0.085, 0.026, MUSTARD, 0)):
            p.add(orient(Part([(-s, y, z), (0, y, z + s), (s, y, z), (0, y, z - s)], [(0, 1, 2), (0, 2, 3)], 'cloth_bone', half=pale, soot=0.08, dye=dy, wear=0, tint=0.6), (0, 1, 0)))
    for i in range(20):                                         # the fringe, in tufts
        z = -0.95 + 0.1 * i
        for s in (-1, 1):
            p.add(orient(Part([(s * 1.5, 0.010, z - 0.03), (s * 1.5, 0.010, z + 0.03), (s * (1.57 + 0.02 * r.random()), 0.004, z + r.uniform(-0.02, 0.02))], [(0, 1, 2)], 'cloth_bone', half=1, wear=0, tint=0.4), (0, 1, 0)))
    return p


def hanging_lamp():
    """Hangs from a beam at 3.4 m. The flame stands at 2.19 m, over the head of anybody in the house."""
    r = rng_of(827)
    p = Piece('hanging_lamp', ground=False, ao_reach=0.3)
    p.add(tube([(0, 3.41, 0), (0, 2.62, 0)], 0.011, 4, 'iron', caps=False), lathe([(0.03, 3.36), (0.05, 3.40), (0.05, 3.42)], 6, 'iron'))
    for i in range(3):
        a = i * 2 * PI / 3
        p.add(tube([(0, 2.63, 0), (0.17 * math.sin(a), 2.48, 0.17 * math.cos(a)), (0.17 * math.sin(a), 2.12, 0.17 * math.cos(a))], 0.009, 3, 'iron', caps=False))
    p.add(lathe([(0.24, 2.44), (0.235, 2.455), (0.07, 2.56), (0.03, 2.57), (0.0, 2.57)], 10, 'iron', angle=30, tint=0.9))
    p.add(lathe([(0.225, 2.442), (0.06, 2.54), (0.0, 2.545)], 10, 'iron', angle=60, tint=1.0, wear=0, emit=lambda v: 0.55 - 1.4 * np.hypot(v[:, 0], v[:, 2]), flip=True))
    p.add(lathe([(0.0, 2.05), (0.07, 2.06), (0.12, 2.10), (0.19, 2.12), (0.185, 2.145), (0.05, 2.15), (0.045, 2.17), (0.0, 2.17)], 10, 'iron', angle=34, tint=0.9))
    p.add(lathe([(0.05, 2.165), (0.075, 2.23), (0.06, 2.33), (0.045, 2.37)], 8, 'cloth_bone', half=1, tint=1.0, emit=0.55, wear=0, angle=60))
    p.flame(0, 2.19, 0)
    return p


def firewood():
    r = rng_of(829)
    p = Piece('firewood', ao_reach=0.35)
    rad = 0.075
    rows = (6, 5, 6, 4)
    for j, n in enumerate(rows):
        for i in range(n):
            x = (i - (n - 1) / 2) * 0.155 + r.uniform(-0.01, 0.01)
            q = rad * r.uniform(0.85, 1.08)
            l = r.uniform(0.40, 0.48)
            c = tube([(0, 0, -l / 2), (0, 0, l / 2)], q, 6, 'wood', caps=False, uvrot=90, tint=r.random(), soot=0.3, angle=30, turn=r.uniform(0, 1), uvoff=(r.random(), r.random()))
            p.add(c, m=xf((x, 0.07 + j * 0.132, 0)))
            a = np.arange(6) * PI / 3 + r.uniform(0, 1)
            for z, d in ((l / 2, 1), (-l / 2, -1)):
                v = [(q * 0.93 * math.cos(t), q * 0.93 * math.sin(t), z + 0.002 * d) for t in a]
                p.add(orient(Part(v, [(0, k, k + 1) for k in range(1, 5)], 'cloth_bone', half=1, soot=0.32, tint=r.random(), emit=0.02, wear=0), (0, 0, d)), m=xf((x, 0.07 + j * 0.132, 0)))
    for s in (-1, 1):
        p.add(post(0.62, 0.045, 0.045, r, drop=('-x',)), m=xf((s * 0.515, 0, 0.12)), )
        p.add(post(0.62, 0.045, 0.045, r, drop=('-x',)), m=xf((s * 0.515, 0, -0.12)))
    return p


def coat(p, r, x, w, l, soot, dye, seed, pale=False, tint=0.5, top=1.76, fine=False):
    """A coat on a peg by its collar, still heavy with rain. fine: with folds, a collar, an opening down the front and pockets, for where one walks close by."""
    n, m = (16, 6) if fine else (8, 4)
    ph = seed * 1.7

    def fn(s, t):
        a = (s - 0.5) * PI * 1.06
        rx = (0.07 + (w - 0.07) * min(1, t * 3.2) ** 0.6) * (1 + 0.12 * t)
        rz = 0.05 + 0.12 * min(1, t * 2.5) + 0.03 * t
        k = 1 + (0.20 if fine else 0.13) * t * math.sin(s * 19 + ph) + (0.09 * t * math.sin(s * 43 + ph * 2) - 0.14 * t * math.exp(-((s - 0.52) / 0.05) ** 2) if fine else 0)
        return (x + math.sin(a) * rx * k, top - 0.03 * abs(s - 0.5) - l * t + 0.02 * math.sin(s * 13 + ph) * t, 0.045 + math.cos(a) * rz * k)
    so = lambda v: np.clip(soot + 0.35 * np.clip((top - v[:, 1]) / l - 0.45, 0, 1) + (0.16 * np.sin(v[:, 0] * 37 + ph) * np.sin(v[:, 1] * 9) + 0.55 * np.exp(-((v[:, 0] - x - 0.006) / 0.010) ** 2) * (v[:, 2] > 0.09) if fine else 0), 0, 1)
    p.add(sheet(fn, n, m, (0, 0.2, 1), half=1 if pale else 0, soot=so, dye=dye, tint=tint))
    if fine:
        p.add(sheet(lambda s, t: (x + math.sin((s - 0.5) * PI * 1.1) * (0.072 + 0.035 * t), top + 0.012 - 0.070 * t - 0.03 * abs(s - 0.5), 0.045 + math.cos((s - 0.5) * PI * 1.1) * (0.055 + 0.040 * t)), 8, 1, (0, 0.2, 1), half=1 if pale else 0, soot=soot + 0.12, dye=dye, tint=min(1, tint + 0.2)))
        for s in (-1, 1):                                      # flaps of its pockets, and buttons
            y = top - 0.60 * l
            p.add(sheet(lambda a, t, s=s: (x + s * w * (0.42 + 0.34 * (a - 0.5)), y - 0.055 * t, 0.045 + (0.165 + 0.03 * 0.6) * 1.10 * math.cos(math.asin(min(0.95, 0.42 + 0.34 * (a - 0.5)))) + 0.012), 2, 1, (0, 0.2, 1), half=1 if pale else 0, soot=soot + 0.22, dye=dye, tint=tint))
        for i in range(4):
            y = top - 0.14 - 0.11 * i
            p.add(lathe([(0.012, 0), (0.010, 0.006), (0, 0.007)], 5, 'iron', tint=1.0, wear=1.0).moved(xf((x + 0.022, y, fn(0.53, (top - y) / l)[2] + 0.004), rx=90)))
    for s in (-1, 1):                                          # sleeves
        p.add(tube([(x + s * w * 0.80, top - 0.16, 0.09), (x + s * (w + 0.04), top - 0.38, 0.12), (x + s * (w + 0.02), top - 0.64, 0.14)], [0.055, 0.062, 0.050], 7 if fine else 5, 'cloth_bone', half=1 if pale else 0, soot=soot + 0.1, dye=dye, wear=0, tint=tint, angle=80))


def coat_pegs():
    """On a wall, like the walls: z = 0 is its face. Five coats on five pegs, one for each who may go in, told apart by colour
    and by what hangs over the peg: the Ringer's cape and flaps, the Sexton's wide hat, the Mourner's hood in the middle, the
    Teller's straw hat, the Bidder's top hat. The sixth hangs from a nail beyond the end of the rail, with a stick under it: the
    Sin-Eater's, patched, with its plum lining showing and its cap on top. Nobody had put up a peg."""
    r = rng_of(839)
    p = Piece('coat_pegs', wall=True, ao_reach=0.5)
    p.add(wood(2.24, 0.13, 0.03, r, bevel=0.010, drop=('-z',), tint=0.7), m=xf((0, 1.86, 0.015)))
    X = [-0.88, -0.44, 0.0, 0.44, 0.88]
    for x in X:
        p.add(tube([(x, 1.85, 0.02), (x, 1.87, 0.09), (x, 1.90, 0.115)], [0.014, 0.012, 0.018], 4, 'wood', tint=0.3))
    for x, w, l, soot, dye, tint in ((X[0], 0.185, 0.86, 0.04, GREEN, 0.9), (X[1], 0.155, 1.04, 0.30, MUSTARD, 0.35), (X[2], 0.165, 1.22, 0.02, MADDER, 1.0), (X[3], 0.175, 1.10, 0.0, MUSTARD, 1.0), (X[4], 0.150, 1.26, 0.12, CHARCOAL, 0.6)):
        coat(p, r, x, w, l, soot, dye, x * 3 + 4, tint=tint, top=1.84)
    # the Ringer's short cape over his coat
    def cape(s, t):
        a = (s - 0.5) * PI * 1.04
        k = 0.09 + 0.135 * t ** 0.7
        return (X[0] + math.sin(a) * k * 1.12, 1.84 - 0.36 * t, 0.055 + math.cos(a) * (0.075 + 0.11 * t ** 0.7))
    p.add(sheet(cape, 7, 2, (0, 0.2, 1), soot=0.16, dye=GREEN, tint=1.0))
    # hats, tipped forward over the pegs
    wide = [(0.215, 0.0), (0.105, 0.030), (0.098, 0.095), (0.045, 0.130), (0.0, 0.134)]
    p.add(lathe(wide, 10, 'cloth_bone', soot=0.42, dye=MUSTARD, tint=0.2, angle=50, wear=0), m=xf((X[1], 1.86, 0.10), rx=50))
    p.add(lathe([(0.235, 0.0), (0.110, 0.028), (0.100, 0.085), (0.0, 0.118)], 11, 'cloth_bone', half=1, soot=0.0, dye=MUSTARD, tint=1.0, angle=50, wear=0), m=xf((X[3], 1.86, 0.10), rx=50))
    p.add(lathe([(0.150, 0.0), (0.098, 0.012), (0.088, 0.10), (0.102, 0.215), (0.0, 0.218)], 9, 'cloth_bone', soot=0.10, dye=CHARCOAL, tint=0.4, angle=45, wear=0), m=xf((X[4], 1.87, 0.08), rx=38))
    p.add(lathe([(0.105, 0.0), (0.108, 0.055), (0.075, 0.115), (0.0, 0.140)], 8, 'cloth_bone', soot=0.05, dye=GREEN, tint=1.0, angle=70, wear=0), m=xf((X[0], 1.85, 0.09), rx=30))
    # her hood hangs down behind its own collar
    p.add(lathe([(0.118, 0.0), (0.112, 0.07), (0.060, 0.155), (0.0, 0.185)], 8, 'cloth_bone', soot=0.05, dye=MADDER, tint=1.0, squash=(1, 0.75), angle=70, wear=0), m=xf((X[2], 1.80, 0.10), rx=24))
    # the sixth, on a nail
    N, H = -1.32, 1.70
    p.add(tube([(N, H + 0.03, 0.0), (N, H + 0.04, 0.10), (N, H + 0.075, 0.115)], [0.012, 0.010, 0.016], 4, 'iron', tint=0.4))
    coat(p, r, N, 0.205, 1.30, 0.10, CHARCOAL, 9.1, tint=0.75, top=H)
    for s in (-1, 1):                                          # its front, turned back
        p.add(sheet(lambda u, t, s=s: (N + s * (0.012 + (0.05 + 0.05 * t) * u), H - 0.10 - 1.16 * t, 0.232 + 0.045 * min(1, t * 2.5) - 0.018 * u), 1, 3, (0, 0, 1), dye=PLUM, tint=0.9))
    for x, y, w, h, dye, tint in ((-0.115, -0.62, 0.05, 0.06, 0, 0.8), (0.125, -0.88, 0.055, 0.05, MUSTARD, 0.1), (0.12, -0.36, 0.04, 0.05, 0, 0.6)):
        p.add(sheet(lambda u, t, x=x, y=y, w=w, h=h: (N + x + (u - 0.5) * 2 * w, H + y - (t - 0.5) * 2 * h, 0.262 - abs(x + (u - 0.5) * 2 * w) * 0.42), 1, 1, (0, 0, 1), soot=0.05, dye=dye, tint=tint))
    p.add(lathe([(0.105, 0.0), (0.158, 0.022), (0.160, 0.045), (0.105, 0.085), (0.0, 0.098)], 9, 'cloth_bone', soot=0.22, dye=0, tint=0.3, angle=50, wear=0), m=xf((N, H + 0.03, 0.09), rx=34))
    p.add(tube([(N + 0.26, 0.0, 0.17), (N + 0.245, 0.62, 0.095), (N + 0.24, 1.16, 0.035)], [0.017, 0.021, 0.024], 5, 'wood', soot=0.5, tint=0.1))
    p.add(lathe([(0.0, 0.0), (0.042, 0.02), (0.045, 0.06), (0.0, 0.09)], 6, 'wood', soot=0.4, tint=0.2), m=xf((N + 0.24, 1.15, 0.035)))
    # what has run off them
    p.add(lathe([(0.30, 0.003), (0.0, 0.004)], 9, 'iron', squash=(1.9, 0.42), soot=0.9, wear=0, tint=0).moved(xf((-0.35, 0, 0.17))))
    for s in (-1, 1):
        boot(p, r, xf((0.44 + s * 0.08, 0, 0.18), ry=s * 7), 0.65)
    return p


def kettle():
    p = Piece('kettle', ao_reach=0.2)
    kettle_at(p, xf((0, 0, 0), s=1.15))
    return p


def dress_form():
    """Bess's silent customer, half into a shroud."""
    r = rng_of(853)
    p = Piece('dress_form', ao_reach=0.4)
    for i in range(3):
        a = i * 2 * PI / 3 + PI / 6
        p.add(tube([(0, 0.20, 0), (0.17 * math.sin(a), 0.09, 0.17 * math.cos(a)), (0.25 * math.sin(a), 0.015, 0.25 * math.cos(a))], [0.028, 0.022, 0.02], 4, 'wood', tint=0.4))
    p.add(tube([(0, 0.14, 0), (0, 0.80, 0)], 0.022, 5, 'wood', caps=False, tint=0.6))
    p.add(lathe([(0.13, 0.80), (0.165, 0.86), (0.155, 0.96), (0.115, 1.08), (0.15, 1.24), (0.165, 1.34), (0.12, 1.42), (0.05, 1.45), (0.045, 1.51), (0.0, 1.52)], 10, 'cloth_bone', squash=(1.12, 0.78), half=1, tint=0.7, soot=0.06, wear=0, angle=70))
    p.add(lathe([(0.02, 1.515), (0.035, 1.55), (0.0, 1.59)], 6, 'wood', tint=0.4))
    # the work pinned round it: one shoulder and a long gathered skirt, open at the side
    def fn(s, t):
        a = -2.45 + 4.9 * s
        k = 0.128 + 0.030 * min(1, t * 6) + 0.150 * t ** 0.9
        q = 1 + (0.02 + 0.12 * t) * math.sin(a * 8 + 0.6 + 0.5 * math.sin(a * 3))
        return (math.sin(a) * k * 1.10 * q, 1.125 - 0.90 * t + 0.022 * math.sin(a * 5) * t, math.cos(a) * k * 0.92 * q)
    a, b = sheet(fn, 30, 6, (0, 0, 1), two=True, soot=lambda v: 0.02 + 0.55 * np.clip(0.5 + 0.5 * np.sin(-(np.arctan2(v[:, 0] / 1.10, v[:, 2] / 0.92) * 8 + 0.6 + 0.5 * np.sin(np.arctan2(v[:, 0] / 1.10, v[:, 2] / 0.92) * 3))) - 0.35, 0, 1) * np.clip((1.10 - v[:, 1]) / 0.25, 0, 1), dye=INDIGO, tint=0.8)
    # `orient` weighs by the front, which is most of it
    p.add(a, b)

    def sash(s, t):
        k = 1.05 + 0.015
        x = 0.16 - 0.30 * t
        y = 1.40 - 0.28 * t + (s - 0.5) * 0.10
        return (x, y, 0.145 * math.sqrt(max(0.05, 1 - (x / 0.21) ** 2)) * k)
    p.add(sheet(sash, 2, 8, (0, 0, 1), soot=0.05, dye=INDIGO, tint=0.8))
    return p


def bundle():
    """Everything she was carrying, tied up in a cloth by whoever found her."""
    r = rng_of(857)
    p = Piece('bundle', ao_reach=0.3)
    F = Field((-0.34, -0.03, -0.34), (0.34, 0.52, 0.34), 0.013)
    F.ellipsoid((0, 0.13, 0), (0.235, 0.155, 0.215), 0.03)
    F.ellipsoid((0.07, 0.17, 0.05), (0.13, 0.11, 0.12), 0.05)
    F.ellipsoid((-0.09, 0.15, -0.04), (0.12, 0.12, 0.13), 0.05)
    F.capsule((0, 0.24, 0), (0, 0.325, 0), 0.075, 0.042, 0.06)
    F.ellipsoid((0, 0.34, 0), (0.055, 0.042, 0.055), 0.015)
    for a, l, h in ((0.6, 0.19, 0.44), (3.6, 0.21, 0.42), (2.0, 0.15, 0.31), (5.2, 0.16, 0.30)):      # the four corners of the cloth
        d = (math.sin(a), math.cos(a))
        F.capsule((0, 0.345, 0), (d[0] * l * 0.55, h, d[1] * l * 0.55), 0.024, 0.036, 0.015)
        F.capsule((d[0] * l * 0.55, h, d[1] * l * 0.55), (d[0] * l, h - 0.05, d[1] * l), 0.036, 0.010, 0.015)
    q = F.mesh(380, 'cloth_bone', half=0, tint=0.8, wear=0, dye=MADDER, emit=0.04, cut=lambda v: v[:, 1] < 0.004,
               soot=lambda v: np.clip(0.15 + 0.30 * np.sin(np.arctan2(v[:, 0], v[:, 2]) * 7) * np.clip((v[:, 1] - 0.08) / 0.2, 0, 1), 0, 0.5))
    q.v[:, 1] = np.maximum(q.v[:, 1], 0)
    p.add(q)
    p.add(tube([(0.052 * math.sin(t), 0.315 + 0.008 * math.sin(2 * t), 0.052 * math.cos(t)) for t in np.arange(9) * 2 * PI / 9], 0.011, 4, 'wood', closed=True, up=(0, 1, 0), tint=0.9))
    # the end of a snuffer sticks out of it
    p.add(tube([(0.10, 0.20, -0.02), (0.30, 0.36, -0.10)], 0.013, 5, 'iron', tint=0.9), lathe([(0.030, 0), (0.030, 0.012), (0.008, 0.075), (0.0, 0.08)], 7, 'iron', tint=1.0, wear=1.0).moved(xf((0.295, 0.355, -0.098), ry=112) @ xf(rx=52)))
    return p


def pennies():
    r = rng_of(859)
    p = Piece('pennies', ao_reach=0.05)
    coins(p, r, 0, 0, 0, 7, 0.062, 0.026, 8)
    return p


def notice_board():
    """By the door, on the wall: z = 0 is its face. Four planks in a frame, and three pieces of paper on it, each pinned by somebody else."""
    r = rng_of(863)
    p = Piece('notice_board', wall=True, ground=False, ao_reach=0.35)
    y0, w = 1.06, 0.86
    for i in range(4):
        p.add(wood(w - 0.05 - 0.012 * (i % 2), 0.188, 0.030, r, bevel=0.007, drop=('-z',), tint=0.35 + 0.14 * (i % 3)), m=xf(((-1) ** i * 0.006, y0 + 0.10 + 0.195 * i, 0.045)))
    for s in (-1, 1):
        p.add(post(0.86, 0.055, 0.055, r, bevel=0.007, drop=('-x',), tint=0.8), m=xf((s * w / 2, y0 - 0.035, 0.052)))
    p.add(wood(w + 0.16, 0.055, 0.110, r, bevel=0.010, drop=('-z',), chips=1, tint=0.95), m=xf((0, y0 + 0.845, 0.062)))          # a small roof, for no rain ever
    p.add(wood(w + 0.03, 0.050, 0.060, r, bevel=0.007, drop=('-z',), tint=0.7), m=xf((0, y0 - 0.015, 0.052)))

    # The papers: pale, a little too long for their pins, with something printed at the top and lines of writing under it.
    for x, y, sw, sh, turn, curl, ph in ((-0.255, y0 + 0.700, 0.235, 0.400, 4, 0.050, 0.3), (0.020, y0 + 0.740, 0.215, 0.330, -3, 0.030, 1.9), (0.275, y0 + 0.665, 0.225, 0.430, -7, 0.065, 4.0)):
        def leaf(s, t, sw=sw, sh=sh, curl=curl, ph=ph):
            return ((s - 0.5) * sw, -sh * t, 0.006 + curl * t * t + 0.010 * math.sin(s * 5 + ph) * t)

        def ink(v, sw=sw, sh=sh):
            t, s = -v[:, 1] / sh, v[:, 0] / sw
            print_ = (t > 0.10) & (t < 0.42) & (np.abs(s) < 0.30)
            line = (t > 0.48) & (t < 0.92) & (np.abs(s) < 0.40) & ((t * 100).astype(int) % 14 < 6)
            return np.where(print_, 0.85, np.where(line, 0.55, 0.02))
        p.add(sheet(leaf, 5, 12, (0, 0, 1), half=1, tint=1.0, soot=ink, emit=0.05), m=xf((x, y, 0.062), rz=turn))
        p.add(stone((0.030, 0.030, 0.022), r, bevel=0.008, chips=0, drop=('-z',), layer='cloth_bone', dye=MADDER, tint=1.0, wear=0), m=xf((x, y - 0.022, 0.078)))
    return p


HOUSE = [door_frame, door_light, house_floor, house_wall, house_wall_window, house_wall_low, house_corner, house_door, beam, hearth, armchair, counter, shelf_clothes, shelf_things, dipping_pot,
         cupboard, table_laid, stool, rug, hanging_lamp, firewood, coat_pegs, kettle, dress_form, bundle, pennies, notice_board]
HOUSE_LIMIT = dict(door_frame=700, door_light=400, house_floor=200, house_wall=300, house_wall_window=600, house_wall_low=250, house_corner=250, house_door=500, beam=350, hearth=1900, armchair=1000, counter=900,
                   shelf_clothes=1350, shelf_things=1350, dipping_pot=2300, cupboard=1000, table_laid=1250, stool=200, rug=400, hanging_lamp=350, firewood=700, coat_pegs=1500, kettle=200, dress_form=1100, bundle=520, pennies=250, notice_board=760)
