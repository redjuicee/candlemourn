"""The ground of the Long Field, as four layers behind its first four (layout.py): crumbled earth, the straw that lies on it, turf, and the mud of the ruts.

They are only read by engine/fieldfloor.ts, which lays them flat on the world and never turns them. So they may carry what no other layer can: the
shadow that every crumb and stalk throws in this one evening's sun, which stands where Sky.evening() puts it. The three numbers of `orm` are here:
how open a place is, how much of the sun gets to it, and how high it lies (0 to 1), by which one layer lies on the other.
"""
import numpy as np
from scipy.ndimage import map_coordinates
import textures as T
from textures import N, PX, TILE, blur, cells, col, fbm, mix, pick, pits, smooth, tint, warp

SUN = np.array([-0.80, 0.50, 0.25]) / np.linalg.norm([-0.80, 0.50, 0.25])     # as in src/engine/sky.ts


def sunlit(h, soft=0.0035, reach=0.16):
    """How much of the sun gets to every point of a relief in metres. The picture's rows run towards +z."""
    flat = np.hypot(SUN[0], SUN[2]); dx, dz, rise = SUN[0] / flat, SUN[2] / flat, SUN[1] / flat
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); out = np.ones((N, N), np.float32); s = 1.5
    while s * PX < reach:
        q = map_coordinates(h, [yy + dz * s, xx + dx * s], order=1, mode='grid-wrap')
        out = np.minimum(out, smooth(soft, -soft * 0.4, q - h - s * PX * rise)); s *= 1.22
    return out


def level(h): lo, hi = np.percentile(h, 1), np.percentile(h, 99.3); return np.clip((h - lo) / (hi - lo), 0, 1)


def lay(h, c, n, seed, long, wide, lift, colours, along=None, bow=0.045, bed=0.6, tip=1.0):
    """n stalks dropped one after the other: each lies on what is there. along: (angle, spread) or None for any way. Colours are drawn from the list, unevenly along a stalk."""
    rng = np.random.default_rng(seed)
    for k in range(n):
        L, w = rng.uniform(*long), rng.uniform(*wide); a = rng.uniform(0, np.pi) if along is None or rng.random() < 0.25 else rng.normal(*along)
        x0, y0, m = rng.random() * TILE, rng.random() * TILE, max(6, int(L / PX * 1.6)); t = np.linspace(-0.5, 0.5, m); b = rng.normal(0, bow) * L
        px, py = x0 + np.cos(a) * t * L - np.sin(a) * b * (t * t - 0.08) * 4, y0 + np.sin(a) * t * L + np.cos(a) * b * (t * t - 0.08) * 4
        base = h[(py / PX).astype(int) % N, (px / PX).astype(int) % N]; z = np.percentile(base, 100 * bed) + rng.uniform(0, lift)
        cc = np.array(colours[min(len(colours) - 1, int(rng.random() ** 1.3 * len(colours)))], np.float32) * rng.uniform(0.72, 1.25); knots = 1 - 0.35 * (np.abs(((t + rng.random()) * L / 0.11) % 1 - 0.5) < 0.04)
        r = int(np.ceil(w / PX)) + 1
        for o in np.arange(-r, r + 1) * 0.5:
            d = o * PX / (w * (1 - (1 - tip) * (t + 0.5))).clip(PX * 0.5, None); on = np.abs(d) <= 1
            if not on.any(): continue
            X, Y = ((px - np.sin(a) * o * PX) / PX).astype(int) % N, ((py + np.cos(a) * o * PX) / PX).astype(int) % N
            q = z + np.sqrt(np.clip(1 - d * d, 0, 1)) * w * 0.9; up = on & (q > h[Y, X])
            h[Y[up], X[up]] = q[up]; c[Y[up], X[up]] = cc * (knots * (0.80 + 0.25 * (1 - np.abs(d))))[up, None]
    return h, c


def crumbs(seed, sizes=((150, 0.055, 0.024), (900, 0.026, 0.015), (5200, 0.011, 0.007), (16000, 0.0052, 0.0032))):
    """Clods on clods: n of about r metres, h high."""
    h, tone = np.zeros((N, N), np.float32), np.full((N, N), 0.5, np.float32)
    for j, (n, r, hi) in enumerate(sizes):
        wu, wv = warp(r * 0.75, max(8, int(0.8 / r)), seed + j * 9, 3); d, i, _ = cells(n, seed + j * 9 + 1, 2, wu, wv); s = pick(i[..., 0], n, seed + j * 9 + 2, 0.25, 1.0); there = pick(i[..., 0], n, seed + j * 9 + 3) < (0.50, 0.68, 0.75, 0.8)[j]
        f = d[..., 0] * TILE / (r * s); dome = np.where(there, np.clip(1 - f ** 2.4, 0, 1) ** 0.62, 0) * smooth(0, r * 0.12, (d[..., 1] - d[..., 0]) * TILE)
        up = dome * hi * s; h = h + up; tone = mix(tone, pick(i[..., 0], n, seed + j * 9 + 4), smooth(0.1, 0.5, dome) * 0.6)
    return h, tone


def finish(c, h, seed, dark=(0.030, 0.019, 0.012), deep=0.9):
    cav = np.clip((blur(h, 0.016) - h) / 0.007, 0, 1); rim = np.clip((h - blur(h, 0.007)) / 0.0035, 0, 1); c = tint(c, (dark, cav * deep)); c = c * (1 + 0.30 * rim + 0.14 * fbm(60, 60, seed, 3, 0.7))[..., None]
    return c, h, sunlit(h), level(h), None


def tilth():
    """What the harrow left, a summer ago: clods, crumbs, flints, bits of straw."""
    big, mid, _ = fbm(2, 2, 601, 4), fbm(7, 7, 602, 5), 0; h, tone = crumbs(603); h = h + 0.010 * big + 0.008 * mid
    c = tint(col(0.104, 0.063, 0.036), (col(0.176, 0.114, 0.068), smooth(0.45, 1, tone) * 0.9), (col(0.058, 0.034, 0.020), smooth(0.5, 0.0, tone) * 0.8), (col(0.150, 0.100, 0.062), smooth(0.0, 0.6, mid) * 0.5))
    st = pits(230, 611, 0.006, 0.024, 1.0, 0.55, 0.5); st = np.clip(np.abs(st), 0, 1); d, i, _ = cells(230, 611, 1); t = pick(i, 230, 612); h = h + 0.013 * st
    c = tint(c, (tint(col(0.215, 0.195, 0.165), (col(0.115, 0.110, 0.108), t > 0.6), (col(0.270, 0.215, 0.140), t < 0.2)), smooth(0.25, 0.5, st)))
    h, c = lay(h, c, 420, 613, (0.03, 0.16), (0.0018, 0.0034), 0.003, [(0.40, 0.275, 0.115), (0.30, 0.205, 0.090), (0.20, 0.150, 0.085)], bed=0.75)
    return finish(c, h, 614)


def litter():
    """Between the rows: straw and chaff, trodden, laid mostly the way the rows go (along x)."""
    h, tone = crumbs(621, ((60, 0.05, 0.016), (400, 0.024, 0.009), (3000, 0.010, 0.005))); big = fbm(2, 3, 622, 4); h = h + 0.008 * big
    c = tint(col(0.092, 0.056, 0.030), (col(0.150, 0.098, 0.052), smooth(0.5, 1, tone)))
    old, new = [(0.215, 0.150, 0.075), (0.170, 0.122, 0.070), (0.125, 0.090, 0.052)], [(0.450, 0.305, 0.118), (0.545, 0.390, 0.170), (0.365, 0.235, 0.085), (0.250, 0.165, 0.070)]
    h, c = lay(h, c, 1500, 623, (0.04, 0.14), (0.0020, 0.0040), 0.004, old, bed=0.55); h, c = lay(h, c, 1500, 624, (0.09, 0.34), (0.0022, 0.0042), 0.010, new, along=(0, 0.42), bed=0.62)
    h, c = lay(h, c, 900, 625, (0.012, 0.035), (0.0018, 0.0036), 0.006, new[:3], bed=0.8)
    return finish(c, h, 626, (0.034, 0.020, 0.009), 0.92)


def turf():
    """The headland: old grass, bitten short, dry at the tips, with a few broad leaves."""
    h, tone = crumbs(631, ((60, 0.05, 0.014), (420, 0.022, 0.008), (3000, 0.010, 0.004))); big, mid = fbm(2, 2, 632, 4), fbm(6, 6, 633, 5); h = h + 0.010 * big + 0.010 * mid
    c = tint(col(0.060, 0.045, 0.022), (col(0.034, 0.036, 0.012), smooth(-0.2, 0.4, mid)))
    green, dry = [(0.105, 0.135, 0.028), (0.150, 0.170, 0.040), (0.070, 0.105, 0.024), (0.200, 0.190, 0.058)], [(0.330, 0.260, 0.095), (0.270, 0.200, 0.080)]
    h, c = lay(h, c, 2600, 634, (0.05, 0.13), (0.0024, 0.0044), 0.006, [(0.050, 0.070, 0.018), (0.075, 0.090, 0.024)], bow=0.10, bed=0.4, tip=0.2)
    h, c = lay(h, c, 3400, 635, (0.05, 0.15), (0.0022, 0.0042), 0.014, green, bow=0.12, bed=0.55, tip=0.15); h, c = lay(h, c, 900, 636, (0.05, 0.17), (0.0018, 0.0032), 0.016, dry, bow=0.07, bed=0.7, tip=0.3)
    d, i, _ = cells(70, 637, 1); r = pick(i, 70, 638, 0.012, 0.028); leaf = smooth(1, 0.75, d * TILE / r) * (pick(i, 70, 639) < 0.7); h = np.maximum(h, leaf * (blur(h, 0.02) + 0.012)); c = tint(c, (col(0.075, 0.125, 0.040), leaf * 0.9))
    return finish(c, h, 640, (0.012, 0.014, 0.004), 0.94)


def mire():
    """The bottom of a rut and wherever beasts stood: mud that has dried on top, trodden into, with a skin that has curled."""
    big, mid, fine = fbm(2, 2, 651, 4), fbm(6, 6, 652, 5), fbm(40, 40, 653, 4); wu, wv = warp(0.05, 7, 654, 3); d, i, _ = cells(26, 655, 2, wu, wv)
    hoof = 0
    rng = np.random.default_rng(656); yy, xx = np.mgrid[0:N, 0:N] * PX
    for k in range(30):
        x, y, a = rng.random() * TILE, rng.random() * TILE, rng.normal(0, 0.5); X = (xx - x + TILE / 2 + 0.020 * mid) % TILE - TILE / 2; Y = (yy - y + TILE / 2) % TILE - TILE / 2; u, v = X * np.cos(a) + Y * np.sin(a), -X * np.sin(a) + Y * np.cos(a)
        q = 0.22 * fine + np.hypot(u / 0.062, v / (0.052 + 0.10 * np.clip(u, -0.02, 0.05))); cleft = smooth(0.007, 0.002, np.abs(v)) * smooth(-0.03, 0.0, u); hoof = hoof - (smooth(1, 0.80, q) * (1 - 0.75 * cleft) - 0.16 * np.exp(-((q - 1.22) / 0.2) ** 2)) * rng.uniform(0.15, 0.75)
    h = 0.013 * hoof + 0.012 * mid + 0.010 * big + 0.0016 * fine; w2, v2 = warp(0.02, 14, 657, 3); d2, i2, _ = cells(420, 658, 2, w2, v2); gap = (d2[..., 1] - d2[..., 0]) * TILE; dry = smooth(-0.05, 0.35, mid + 0.3 * big); crack = smooth(0.008, 0.0015, gap) * dry; h = h - 0.006 * crack
    cr, tone = crumbs(659, ((500, 0.012, 0.006), (4000, 0.007, 0.004))); h = h + cr * smooth(0.1, 0.5, -mid)
    c = tint(col(0.070, 0.043, 0.026), (col(0.128, 0.083, 0.051), dry * 0.9), (col(0.040, 0.025, 0.016), smooth(0.0, 0.5, -mid) * 0.8), (col(0.024, 0.015, 0.010), crack))
    h, c = lay(h, c, 230, 660, (0.03, 0.15), (0.0018, 0.0032), 0.002, [(0.26, 0.175, 0.080), (0.17, 0.12, 0.065)], bed=0.6)
    return finish(c, h, 661)
