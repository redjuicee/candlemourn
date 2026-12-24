"""The ground of the Round, five pictures of it in one array (tex/snow_ground.ktx2): src/engine/snowground.ts reads them.

    python3 tools/art/ground_snow.py            draws them, a sheet to look at in tools/art/out, and packs them

r and g are how far the surface leans (x and z), b its height, a something of its own:
  0 crust    snow as the wind left it: ripples across the wind, a broken skin, crumbs      a: how fine and loose it is
  1 trodden  prints over prints, with the rims that they pushed up                          a: how dirty
  2 ice      b: white dust that has blown over it; r, g: scratches; a: the breaks in it, which the shader follows downwards
  3 setts    split stones in courses that a hand has laid; a: which stone it is (its tone)
  4 mud      earth that froze as the cartwheels left it, with stones in it                  a: stone or earth
Nothing is taken from anywhere: noise, and prints that are pressed into it one by one."""
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

import textures as T
from textures import N, U, V, cells, fbm, pits, ridged, smooth, warp

HERE = os.path.dirname(os.path.abspath(__file__))
SIDE = 512
#          metres that one picture covers, and how steep a lean of 1 is
SIZE = {'crust': 5.0, 'trodden': 3.2, 'ice': 6.0, 'setts': 3.2, 'mud': 4.0}
STEEP = 1.6


def lean(h, metres):
    """How the surface leans, in STEEPs, -1..1."""
    px = metres / N
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    gz = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    return np.clip(gx / STEEP, -1, 1), np.clip(gz / STEEP, -1, 1)


def level(h, lo=0.5, hi=99.5):
    a, b = np.percentile(h, (lo, hi))
    return np.clip((h - a) / (b - a), 0, 1)


def crust():
    m = SIZE['crust']
    wu, wv = warp(0.22, 3, 11, 4)
    # ripples stand across the wind, short, steep on their lee side, and run into each other
    big, mid, fine = fbm(3, 4, 13, 4), fbm(14, 14, 14, 4, 0.55), fbm(110, 110, 15, 3, 0.7)
    a = fbm(5, 17, 12, 4, 0.42, wu, wv)
    rip = 1 - np.abs(a) * 1.7
    where = smooth(-0.30, 0.35, fbm(3, 3, 16, 3) + 0.3 * big)
    lumps = -pits(260, 17, 0.006, 0.030, 0.016, 1.0) * smooth(0.0, 0.5, fbm(4, 4, 18, 4))
    crumbs = -pits(1100, 19, 0.002, 0.009, 0.006) * smooth(0.05, 0.45, fbm(5, 5, 20, 4))
    h = 0.026 * big + 0.016 * rip * where + 0.0060 * mid + 0.0012 * fine + lumps + crumbs
    return h, np.clip(0.55 + 0.25 * fbm(6, 6, 21, 4) + 0.15 * fine, 0, 1)


def boot(k, mirror):
    """A sole and a heel, 0..1, on k by k texels that are 0.36 m wide; what it pushes up is under 0."""
    g = (np.arange(k) + 0.5) / k * 0.36 - 0.18
    x, y = np.meshgrid(g, g)
    x = x * (1 if mirror else -1)
    bend = 0.010 * np.sin((y + 0.05) * 14)
    ball = np.hypot((x - bend) / 0.052, (y - 0.052) / 0.088)
    heel = np.hypot((x + 0.004) / 0.037, (y + 0.088) / 0.044)
    waist = np.hypot((x + 0.003) / 0.030, (y + 0.02) / 0.07)
    d = np.minimum(np.minimum(ball, heel), waist)
    deep = 1 - smooth(0.80, 1.06, d)
    deep *= 1 - 0.30 * smooth(1.1, 0.8, waist) * (ball > 1) * (heel > 1)
    rim = np.exp(-((d - 1.22) / 0.16) ** 2)
    return deep, rim


def press(h, n, seed, deep, size=(0.95, 1.2), ways=None):
    """Presses n prints into h (metres), one after the other, so that the last lies over the first."""
    r = np.random.default_rng(seed)
    px = SIZE['trodden'] / N
    k = int(0.36 / px) | 1
    old = np.zeros_like(h)
    for i in range(n):
        s, a = r.uniform(*size), r.uniform(0, 2 * np.pi) if ways is None or r.random() < 0.35 else r.choice(ways) + r.normal(0, 0.25)
        d, rim = boot(k, r.random() < 0.5)
        c, q = np.cos(a) / s, np.sin(a) / s
        g = np.arange(k) - k // 2
        X, Y = np.meshgrid(g, g)
        at = np.stack([c * Y - q * X + k // 2, q * Y + c * X + k // 2])
        d, rim = map_coordinates(d, at, order=1), map_coordinates(rim, at, order=1)
        x0, y0 = r.integers(0, N, 2)
        ix, iy = (x0 + g) % N, (y0 + g) % N
        w = h[np.ix_(iy, ix)]
        floor = np.average(w, weights=d + 1e-3) - deep * r.uniform(0.5, 1.0)
        # the sole is flat; what was there before is pushed to the side
        new = w * (1 - d) + (floor + (w - floor) * 0.18) * d + rim * deep * 0.34
        h[np.ix_(iy, ix)] = new
        old[np.ix_(iy, ix)] = np.maximum(old[np.ix_(iy, ix)] * (1 - 0.5 * d), d)
    return h, old


def trodden():
    big, mid, fine = fbm(3, 3, 31, 4), fbm(11, 11, 32, 5, 0.6), fbm(100, 100, 33, 3, 0.7)
    h = 0.020 * big + 0.013 * mid + 0.007 * ridged(7, 7, 38, 5, 0.55, *warp(0.12, 4, 39, 4))
    # the oldest are hardly there any more, the last few are plain
    h, _ = press(h.copy(), 150, 34, 0.024, ways=[0.4, 0.4 + np.pi])
    h = gaussian_filter(h, 9, mode='wrap') + 0.006 * mid
    h, _ = press(h, 46, 40, 0.026, ways=[0.4, 0.4 + np.pi])
    h = gaussian_filter(h, 3.5, mode='wrap')
    h, old = press(h, 13, 41, 0.026, ways=[0.4, 0.4 + np.pi])
    crumbs = -pits(1700, 35, 0.002, 0.012, 0.011) * smooth(-0.15, 0.35, fbm(5, 5, 36, 4))
    h = gaussian_filter(h, 1.4, mode='wrap') + crumbs + 0.0012 * fine
    dirt = np.clip(0.42 + 0.15 * old + 0.75 * fbm(3, 3, 37, 6, 0.6) + 0.12 * fine - 0.5 * level(crumbs), 0, 1)
    return h, dirt


def walk(r, x, y, a, steps, bend):
    """One break: how it runs, in tiles."""
    out = [(x, y)]
    turn = 0.0
    for _ in range(steps):
        turn = turn * 0.86 + r.normal(0, bend)
        if r.random() < 0.06:
            a += r.normal(0, 0.55)
        a += turn
        x, y = x + np.cos(a) * 0.012, y + np.sin(a) * 0.012
        out.append((x, y))
    return np.array(out), a


def ice():
    r = np.random.default_rng(51)
    crack = np.zeros((N, N), np.float32)

    def draw(p, w0, w1, much):
        # thin where it ends, and broken here and there
        for i in range(len(p) - 1):
            t = i / max(1, len(p) - 1)
            w = w0 + (w1 - w0) * t
            for s in np.linspace(0, 1, 7, endpoint=False):
                x, y = (p[i] * (1 - s) + p[i + 1] * s) * N
                R = int(np.ceil(w)) + 1
                X, Y = np.meshgrid(np.arange(-R, R + 1), np.arange(-R, R + 1))
                fx, fy = x - np.floor(x), y - np.floor(y)
                k = np.clip(w - np.hypot(X - fx, Y - fy) + 0.5, 0, 1) * much * (1 - 0.7 * t)
                ix, iy = (int(np.floor(x)) + X[0]) % N, (int(np.floor(y)) + Y[:, 0]) % N
                crack[np.ix_(iy, ix)] = np.maximum(crack[np.ix_(iy, ix)], k)

    # a few long ones that everything else runs out from, and short ones off them
    for i in range(7):
        a = r.uniform(0, 2 * np.pi)
        p, _ = walk(r, r.random(), r.random(), a, r.integers(50, 95), 0.018)
        draw(p, r.uniform(1.6, 2.8), 0.8, r.uniform(0.75, 1))
        for j in r.integers(4, len(p) - 4, r.integers(4, 8)):
            b = np.arctan2(*(p[j + 1] - p[j])[::-1]) + r.choice([-1, 1]) * r.uniform(0.5, 1.3)
            q, _ = walk(r, *p[j], b, r.integers(7, 30), 0.03)
            draw(q, r.uniform(0.9, 1.6), 0.5, r.uniform(0.4, 0.8))
    # a star where something was thrown at it
    for _ in range(2):
        x, y = r.random(2)
        for a in np.linspace(0, 2 * np.pi, 9, endpoint=False):
            q, _ = walk(r, x, y, a + r.normal(0, 0.2), r.integers(5, 16), 0.03)
            draw(q, 1.6, 0.5, 0.8)
    hair = smooth(0.012, 0.0, np.abs(fbm(5, 5, 52, 3, 0.4, *warp(0.2, 4, 53, 4)))) * smooth(0.0, 0.35, fbm(3, 3, 54, 3)) * 0.35
    crack = np.maximum(gaussian_filter(crack, 0.6, mode='wrap'), hair)
    dust = smooth(-0.05, 0.55, fbm(3, 5, 55, 6, 0.6, *warp(0.25, 3, 56, 4)) + 0.35 * fbm(20, 60, 57, 3))
    h = 0.0030 * fbm(4, 4, 58, 4) + 0.004 * dust - 0.003 * smooth(0.2, 0.8, crack) + 0.0011 * np.abs(fbm(5, 90, 59, 3))
    return h, crack, dust


def setts():
    m, r = SIZE['setts'], np.random.default_rng(71)
    rows = 15
    wu, wv = warp(0.018, 4, 72, 3)
    y = (wv % 1) * rows
    j = np.floor(y).astype(int) % rows
    h, tone = np.full((N, N), -0.03, np.float32), np.zeros((N, N), np.float32)
    fine, mid = fbm(90, 90, 73, 4, 0.65), fbm(18, 18, 74, 4)
    for k in range(rows):
        n = int(r.integers(11, 15))
        cut = np.cumsum(r.uniform(0.7, 1.35, n))
        cut = cut / cut[-1]
        x = (wu + r.random()) % 1
        i = np.searchsorted(cut, x).clip(0, n - 1)
        a, b = np.concatenate([[0], cut])[i], cut[i]
        dx = np.minimum(x - a, b - x) * m
        dy = np.minimum(y % 1, 1 - y % 1) * m / rows
        cx, cy = ((x - a) / (b - a) - 0.5) * 2, ((y % 1) - 0.5) * 2
        gap, R = 0.009, 0.030
        u, v = np.clip((dx - gap) / R, 0, 1), np.clip((dy - gap) / R, 0, 1)
        edge = 1 - np.sqrt(np.clip((1 - u) ** 2 + (1 - v) ** 2, 0, 1))
        up, tx, ty, t = r.uniform(-0.007, 0.007, n)[i], r.normal(0, 0.004, n)[i], r.normal(0, 0.004, n)[i], r.random(n)[i]
        gone = (r.random(n) < 0.03)[i]
        s = -0.030 + np.sqrt(edge) * 0.030 + up + tx * cx + ty * cy + 0.0035 * mid + 0.0010 * fine
        s = np.where(gone, -0.026 + 0.004 * mid, s)
        on = j == k
        h[on], tone[on] = s[on], np.where(gone, 0.05, 0.25 + 0.7 * t)[on]
    h = np.maximum(h, -0.026 + 0.005 * fbm(40, 40, 75, 4))
    return h, np.clip(tone + 0.10 * fine, 0, 1)


def mud():
    big, mid, fine = fbm(3, 3, 91, 5, 0.55), fbm(16, 16, 92, 5, 0.6), fbm(90, 90, 93, 4, 0.7)
    clod = ridged(12, 12, 94, 4, 0.55, *warp(0.1, 5, 95, 4))
    d, i, p = cells(420, 96, 2, *warp(0.03, 20, 97, 3))
    r = np.random.default_rng(98)
    R = (0.010 + 0.030 * r.random(420) ** 3) / SIZE['mud'] * 1.6
    q = np.clip(1 - (d[..., 0] / R[i[..., 0]]) ** 2, 0, 1)
    peb = np.sqrt(q) * R[i[..., 0]] * SIZE['mud'] * 0.8
    h = 0.012 * big + 0.007 * mid + 0.006 * clod + 0.0012 * fine
    h = np.maximum(h, h * 0.5 + peb)
    return h, np.clip(np.where(peb > 0.004, 0.55 + 0.45 * r.random(420)[i[..., 0]], 0.25 + 0.2 * mid), 0, 1)


def small(a):
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((SIDE, SIDE), Image.BOX))


def main():
    out = os.path.join(HERE, 'out')
    os.makedirs(out, exist_ok=True)
    files, sheet = [], []
    for name, f in (('crust', crust), ('trodden', trodden), ('ice', ice), ('setts', setts), ('mud', mud)):
        got = f()
        h, own = got[0], got[1]
        gx, gz = lean(h, SIZE[name])
        third = got[2] if len(got) > 2 else level(h)
        px = np.stack([small(gx) * 0.5 + 0.5, small(gz) * 0.5 + 0.5, small(third), small(own)], 2)
        img = (np.clip(px, 0, 1) * 255 + 0.5).astype(np.uint8)
        dst = os.path.join(out, f'ground_{name}.png')
        Image.fromarray(img, 'RGBA').save(dst)
        files.append(dst)
        # lit from the left and a little above, to look at
        n = np.stack([-(img[..., 0] / 127.5 - 1) * STEEP, np.ones((SIDE, SIDE)), -(img[..., 1] / 127.5 - 1) * STEEP], 2)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        l = np.array([-0.8, 0.45, -0.4])
        s = np.clip(n @ (l / np.linalg.norm(l)), 0, 1)
        sheet.append(np.concatenate([(s * 255).astype(np.uint8), img[..., 2], img[..., 3]], 0))
        print(name, 'lean', float(np.abs(gx).mean() * STEEP).__round__(3), 'height mm', round(float(np.ptp(h)) * 1000), flush=True)
    Image.fromarray(np.concatenate(sheet, 1)).save(os.path.join(out, 'ground_sheet.png'))
    dst = os.path.abspath(os.path.join(T.TEX, 'snow_ground.ktx2'))
    p = subprocess.run([T.BASISU, '-ktx2', '-tex_type', '2darray', '-mipmap', '-mip_filter', 'kaiser', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '3.0', '-uastc_rdo_d', '32768', '-ktx2_zstandard_level', '20', '-uastc_rdo_m', '-linear', '-mip_linear', '-output_file', dst, *files], capture_output=True, text=True)
    if p.returncode or not os.path.exists(dst):
        sys.exit(p.stdout[-3000:] + p.stderr[-2000:])
    print(f'snow_ground.ktx2 {os.path.getsize(dst) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
