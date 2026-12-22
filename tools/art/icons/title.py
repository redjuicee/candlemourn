"""The Candlemourn lettering for the start screen.

The letters are drawn here, stroke by stroke, with a broad nib held at thirty degrees, then thickened into wax
that has run. The L is the candle. From the right, the Mourner's snuffer is already on its way to it.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.ndimage import distance_transform_edt
from shapely.geometry import MultiPoint, Point
from shapely.ops import unary_union
from skimage.measure import marching_cubes

from lib import *

NIB, HOLD = 0.2, math.radians(30)


def pen(pts, w=NIB, n=40, curved=True):
    """One stroke of the nib along a path."""
    p = smooth_path(pts, n) if curved and len(pts) > 2 else np.array(pts, float)
    d = np.array([math.cos(HOLD), math.sin(HOLD)]) * w / 2
    return unary_union([MultiPoint([a - d, a + d, b - d, b + d]).convex_hull.buffer(0.022) for a, b in zip(p, p[1:])])


def arc(cx, cy, rx, ry, a, b, n=40):
    return [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]


def stem(x, top=1.0, foot=0.0):
    return [pen([(x, top), (x, foot)]), pen([(x - 0.1, top - 0.035), (x + 0.02, top + 0.015)], 0.12), pen([(x - 0.08, foot - 0.005), (x + 0.12, foot + 0.035)], 0.12)]


def G_C():
    return 0.86, [pen(arc(0.47, 0.5, 0.41, 0.5, 52, 312), n=60), pen([(0.72, 0.89), (0.8, 0.78)], 0.15)]


def G_A():
    return 0.92, [pen([(0.46, 1.04), (0.3, 0.55), (0.06, 0.0)], 0.12), pen([(0.4, 1.02), (0.62, 0.5), (0.82, 0.0)]), pen([(0.17, 0.42), (0.42, 0.29), (0.66, 0.42)], 0.11, curved=False),
                  pen([(-0.04, 0.0), (0.16, 0.03)], 0.1), pen([(0.76, 0.0), (0.95, 0.05)], 0.12)]


def G_N():
    return 0.92, [*stem(0.12), pen([(0.1, 0.98), (0.45, 0.5), (0.8, 0.02)]), pen([(0.8, 1.02), (0.8, 0.0)], 0.13), pen([(0.68, 0.99), (0.9, 1.03)], 0.12)]


def G_D():
    return 0.94, [*stem(0.14), pen([(0.08, 0.98), (0.42, 0.98), (0.78, 0.78), (0.86, 0.48), (0.72, 0.16), (0.4, 0.0), (0.12, 0.02)], n=60)]


def G_L():
    return 0.7, [pen([(0.16, 0.02), (0.36, 0.0), (0.56, 0.02), (0.68, 0.16)]), pen([(-0.02, -0.005), (0.2, 0.03)], 0.14)]


def G_E():
    return 0.84, [pen(arc(0.47, 0.5, 0.41, 0.5, 58, 316), n=60), pen([(0.12, 0.5), (0.4, 0.53), (0.68, 0.51)], 0.15), pen([(0.68, 0.92), (0.78, 0.8)], 0.15)]


def G_M():
    return 1.22, [pen([(0.62, 1.0), (0.3, 0.92), (0.12, 0.52), (0.16, 0.1), (0.24, 0.0)], n=50), pen([(0.6, 1.0), (0.6, 0.02)]), pen([(0.54, 0.98), (0.88, 0.96), (1.1, 0.6), (1.06, 0.1)], n=50),
                  pen([(0.52, 0.0), (0.7, 0.035)], 0.12), pen([(1.0, 0.0), (1.2, 0.05)], 0.13), pen([(0.14, -0.005), (0.32, 0.035)], 0.12)]


def G_O():
    return 0.98, [pen(arc(0.49, 0.5, 0.41, 0.5, 0, 360), n=80)]


def G_U():
    return 0.94, [pen([(0.13, 1.0), (0.12, 0.4), (0.26, 0.05), (0.52, 0.04), (0.78, 0.3)], n=50), *stem(0.8), pen([(0.03, 0.965), (0.17, 1.015)], 0.12)]


def G_R():
    return 0.9, [*stem(0.14), pen([(0.08, 0.98), (0.44, 0.98), (0.7, 0.8), (0.58, 0.56), (0.2, 0.47)], n=50), pen([(0.38, 0.5), (0.6, 0.22), (0.84, 0.0), (0.98, 0.04)], n=30)]


def letters(word='CANDLEMOURN', gap=0.125):
    """Every outline, moved into place. Returns the pieces, the x of the candle, and the width."""
    from shapely.affinity import translate
    x, out, candle_x = 0.0, [], 0.0
    for ch in word:
        x += 0.05 if ch == 'L' else 0
        w, parts = globals()['G_' + ch]()
        if ch == 'L':
            candle_x = x + 0.17
        out.append(translate(unary_union(parts), x, 0))
        x += w + gap - (0.06 if ch == 'L' else 0)
    return out, candle_x, x - gap


def drips(shape, g, n, longest):
    """Wax that ran off the bottom of a letter and stopped."""
    x0, _, x1, _ = shape.bounds
    out = []
    for i in range(n):
        x = x0 + (x1 - x0) * (i + g.uniform(0.15, 0.85)) / n
        ln = longest * g.uniform(0.25, 1.0)
        w = g.uniform(0.026, 0.042)
        cut = shape.intersection(MultiPoint([(x - 0.004, -0.2), (x + 0.004, -0.2), (x - 0.004, 0.45), (x + 0.004, 0.45)]).convex_hull)
        if cut.is_empty:
            continue
        top = cut.bounds[1] + 0.05
        out.append(unary_union([MultiPoint([(x - w * 1.7, top), (x + w * 1.7, top), (x - w, top - ln * 0.4), (x + w, top - ln * 0.4), (x - w * 0.85, top - ln), (x + w * 0.85, top - ln)]).convex_hull, Point(x, top - ln).buffer(w * 1.2)]))
    return out


def wax_mesh(shape, m, res=230, depth=0.13, soft=0.085):
    """Swell a flat shape into a rounded solid."""
    from PIL import ImageDraw
    x0, y0, x1, y1 = shape.bounds
    p = 0.06
    W, H = int((x1 - x0 + 2 * p) * res), int((y1 - y0 + 2 * p) * res)
    q = 3
    im = Image.new('L', (W * q, H * q), 0)
    d = ImageDraw.Draw(im)
    px = lambda c: [((x - x0 + p) * res * q, (y - y0 + p) * res * q) for x, y in c]
    for poly in getattr(shape, 'geoms', [shape]):
        d.polygon(px(poly.exterior.coords), fill=255)
        for h in poly.interiors:
            d.polygon(px(h.coords), fill=0)
    a = np.asarray(im) > 127
    sd = (distance_transform_edt(a) - distance_transform_edt(~a)).astype(np.float32) / (q * res)
    sd = gaussian_filter(sd, q * 1.5)[q // 2::q, q // 2::q]
    t = np.clip(sd / soft, 0, 1)
    h = depth * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + np.minimum(sd, 0) * 3
    h = gaussian_filter(h, 1.2)
    nz = int(depth * res * 2) + 8
    y = (np.arange(nz) - nz / 2) / res
    vol = h[:, :, None] - np.abs(y)[None, None, :]
    v, f, _, _ = marching_cubes(vol.astype(np.float32), 0.0)
    v = v / res
    co = np.stack([v[:, 1] + x0 - p, v[:, 2] - nz / 2 / res, v[:, 0] + y0 - p], -1).astype(np.float32)
    me = bpy.data.meshes.new('w')
    me.vertices.add(len(co))
    me.vertices.foreach_set('co', co.ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f[:, ::-1].astype(np.int32).ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.materials.append(m)
    return link(bpy.data.objects.new('w', me))


def build(px=1920, samples=64):
    """Returns the linear picture and where the flame is, as fractions of its width and height."""
    reset()
    g = rng(31)
    shapes, cx, width = letters()
    m = mat('titlewax', (0.66, 0.51, 0.33), 0.42, vary=0.3, scale=2.4, bump=0.22, bump_scale=6, sss=0.4, ao=0.8)
    for i, s in enumerate(shapes):
        near = 1 - min(abs(i - 4) / 6, 1)      # the ones by the flame have run furthest
        run = unary_union([s, *drips(s, g, 3 if i != 4 else 4, 0.16 + 0.26 * near)])
        run = run.buffer(0.03).buffer(-0.045).buffer(0.015)
        wax_mesh(run, m)
    candle(1.3, 0.135, m, xf=T(cx, 0, -0.02), drips=6, seed=9)
    fz = 1.32
    flame(0.52, xf=T(cx + 0.01, 0, fz), light=120, k=8)
    # the snuffer, coming in from the right
    ir = iron()
    bx, bz = cx + 0.78, 1.98
    tilt = T(bx, 0, bz) @ R(20)
    lathe(curve_prof([(0.02, 0), (0.06, -0.02), (0.13, -0.2), (0.2, -0.4), (0.3, -0.56)], 24), ir, xf=tilt, solid=0.025, lining=void())
    ring(0.3, 0.028, ir, xf=tilt @ T(0, 0, -0.56))
    ball(0.055, ir, xf=tilt)
    tube([(bx, 0, bz), (bx + 0.03, 0, bz + 0.17), (bx + 0.2, 0, bz + 0.26), (bx + 0.42, 0, bz + 0.12), (bx + 0.62, 0, bz - 0.05)], [0.032, 0.036, 0.038, 0.042, 0.045], ir, n=50)
    end = width + 0.25
    a, b = (bx + 0.58, 0, bz - 0.02), (end, 0, 1.36)
    tube([a, b], [0.05, 0.055, 0.05], oak(), n=60)
    ang = math.degrees(math.atan2(a[2] - b[2], b[0] - a[0]))
    for q in (0.02, 0.05, 0.94, 0.985):
        ring(0.058, 0.02, ir, xf=T(a[0] + (b[0] - a[0]) * q, 0, a[2] + (b[2] - a[2]) * q) @ R(90 + ang), n=30, wide=1.4)
    mid = width / 2 + 0.05
    area((cx - 0.6, -4.6, 3.6), (cx + 0.4, 0, 0.5), 2.5, 330, (1.0, 0.72, 0.46))
    area((mid + 6, 3.5, 4), (mid + 1, 0, 0.6), 4, 900, COLD)
    area((mid - 6, 3.5, 3), (mid - 1, 0, 0.6), 4, 600, COLD)
    area((cx, -2.6, 1.9), (cx, 0, 0.5), 0.9, 210, (1.0, 0.5, 0.17))
    span, tall = width + 1.1, 3.35
    zc = 0.82
    py = int(px * tall / span)
    img = shoot(px=px, py=py, samples=samples, pitch=0, span=span, center=(mid, 0, zc))
    return img, ((cx + 0.02 - mid) / span + 0.5, 0.5 - (fz + 0.2 - zc) / tall)


def finish_title(img):
    a = img.copy()
    # bloom() measures its spread by height; the title wants the same glow as the icons
    return develop(bloom(a, 0.9, 1.0), 1.05)


if __name__ == '__main__':
    img, spot = build(px=int(sys.argv[2]) if len(sys.argv) > 2 else 1200, samples=32)
    d = finish_title(img)
    im = to_image(np.concatenate([d[..., :3], d[..., 3:]], -1))
    bg = Image.new('RGBA', im.size, (8, 6, 6, 255))
    bg.alpha_composite(im)
    bg.convert('RGB').save(sys.argv[1])
    print(spot, im.size)
