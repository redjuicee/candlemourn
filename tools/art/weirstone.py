"""What the Weir's floors are laid of (src/world/paving_weir.ts), layers 12 to 15 of a night there (layout.WEIR_LAYERS). As in the abbey's, the third channel of `orm` is height.

    python3 tools/art/textures.py --weir riverstone      one of them, to look at
    python3 tools/art/textures.py --weir --encode        all eight of the Weir's into tex/weir_*.ktx2

riverstone  one face of a stone that a river has gone over, without an end: every sett cuts its own piece out of it
silt        what lies under and between them: black mud, gravel, willow leaves, bits of shell
wrack       what the water leaves when it goes: mats of weed, all strands one way, duckweed caught in it
plank       eight boards side by side, black oak that has been under water: grain along u, each with its own worn edges and nails"""
import numpy as np
from masonry import oak
from textures import MX, MY, N, TILE, blur, cells, col, cracks, fbm, level01, mix, perlin, pick, pits, smooth, tint, warp

BOARDS = 8                                                    # of a quarter of a metre each


def riverstone():
    big, mid, fine = fbm(2, 2, 1401, 4), fbm(6, 6, 1402, 5, 0.55), fbm(40, 40, 1403, 4, 0.6)
    wu, wv = warp(0.16, 3, 1404, 4)
    bed = fbm(3, 9, 1405, 5, 0.5, wu, wv)                     # the stone's own layers, washed out softly
    h = 0.0052 * bed + 0.0042 * mid + 0.0007 * fine
    pit = pits(700, 1406, 0.003, 0.017, 0.0055)
    h += pit * smooth(-0.1, 0.3, fbm(3, 3, 1407, 4)) + pits(3000, 1408, 0.0015, 0.004, 0.0018)
    ck = cracks([(0.10, 0.35, 0.90, 0.55), (0.70, 0.60, 0.85, 1.20), (1.20, 0.15, 1.80, 0.60), (0.35, 1.40, 1.00, 1.70), (1.40, 1.05, 1.62, 1.90)], 1409, 0.0026, 0.18)
    h -= 0.009 * ck
    vein = smooth(0.016, 0.004, np.abs(fbm(3, 2, 1410, 5, 0.5, wu, wv) - 0.06)) * smooth(0.0, 0.35, fbm(3, 3, 1411, 3))
    h += 0.0012 * vein
    cav, high = np.clip((blur(h, 0.018) - h) / 0.003, 0, 1), np.clip((h - blur(h, 0.030)) / 0.003, 0, 1)
    slime = smooth(0.02, 0.45, fbm(4, 4, 1412, 6, 0.6) + 0.5 * cav - 0.3 * high)
    c = tint(col(0.082, 0.094, 0.098), (col(0.118, 0.120, 0.108), smooth(-0.1, 0.45, fbm(3, 3, 1413, 5, 0.6)) * 0.7), (col(0.048, 0.060, 0.070), smooth(0.0, 0.45, bed) * 0.75),
             (col(0.150, 0.158, 0.150), high * 0.55), (col(0.215, 0.222, 0.205), vein * 0.75), (col(0.030, 0.044, 0.026), slime * 0.60), (col(0.012, 0.014, 0.013), np.clip(cav * 0.75 + ck, 0, 1) * 0.9))
    c *= (1 + 0.40 * mid)[..., None] * (1 + 0.28 * fine + 0.10 * perlin(210, 210, 1414))[..., None]
    r = np.clip(0.40 + 0.10 * mid + 0.10 * fine - 0.10 * high + 0.18 * slime + 0.2 * cav, 0.18, 0.95)
    return c, h, r, level01(h), None


def _leaves(h, c, r, seed, many, long, tones, tall=0.0035):
    """Willow leaves, long and pointed, lying as they fell; the rib shows."""
    rng = np.random.default_rng(seed)
    for _ in range(many):
        x, y, a, L = rng.random() * TILE, rng.random() * TILE, rng.random() * 2 * np.pi, rng.uniform(*long)
        dx, dy = (MX - x + 1) % TILE - 1, (MY - y + 1) % TILE - 1
        if L <= 0:
            continue
        near = (np.abs(dx) < L) & (np.abs(dy) < L)
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        v = v + rng.uniform(-1.2, 1.2) * u * u / L
        t = np.clip(u / L + 0.5, 0, 1)
        w = L * 0.105 * np.sin(np.pi * t) ** 0.8 + 1e-5
        on = near * smooth(1.0, 0.75, np.abs(v) / w) * (np.abs(u) < L / 2)
        tone = np.asarray(tones[rng.integers(len(tones))], np.float32) * rng.uniform(0.6, 1.25)
        rib = smooth(0.0018, 0.0006, np.abs(v))
        h = np.where(on > 0, mix(h, blur(h, 0.02) + tall * (0.6 + 0.4 * np.abs(v) / w), on), h)
        c = c + (tone * (1 + 0.5 * rib[..., None]) - c) * on[..., None] * 0.95
        r = mix(r, 0.42, on)
    return h, c, r


def silt():
    wu, wv = warp(0.03, 8, 1421, 4)
    big, mid, fine = fbm(2, 2, 1422, 4), fbm(7, 7, 1423, 5), fbm(64, 64, 1424, 3, 0.7)
    h = 0.007 * mid + 0.004 * big + 0.0010 * fine
    c = tint(col(0.026, 0.024, 0.018), (col(0.044, 0.040, 0.029), smooth(-0.1, 0.5, mid) * 0.7), (col(0.014, 0.018, 0.012), smooth(0.0, 0.5, -big - 0.4 * mid) * 0.8))
    c *= (1 + 0.35 * fine)[..., None]
    r = 0.42 + 0.18 * mid
    for n, seed, rad, tall, share in ((4200, 1425, 0.011, 0.004, 0.50), (1000, 1426, 0.024, 0.010, 0.42), (190, 1427, 0.050, 0.018, 0.34)):
        d, i, _ = cells(n, seed, 2, wu, wv)
        size = pick(i[..., 0], n, seed + 40, 0.4, 1.0) * (pick(i[..., 0], n, seed + 41) < share)
        dome = np.sqrt(np.clip(1 - (d[..., 0] * TILE / np.maximum(rad * size, 1e-4)) ** 2, 0, 1)) * smooth(0.0, rad * 0.25, (d[..., 1] - d[..., 0]) * TILE)
        z = dome ** 0.7 * tall * size
        on = smooth(0.0, 0.0014, z)
        h = np.maximum(h, h * 0.5 + z)
        tone = pick(i[..., 0], n, seed + 43)
        cc = col(0.070, 0.078, 0.078) * (0.45 + 1.7 * tone[..., None] ** 1.6) * (1 + 0.3 * fine[..., None])
        cc = np.where((pick(i[..., 0], n, seed + 44) > 0.9)[..., None], cc * col(1.6, 1.0, 0.70), cc)
        c = c + (cc - c) * on[..., None]
        r = mix(r, 0.34, on)
    h, c, r = _leaves(h, c, r, 1431, 90, (0.07, 0.14), ((0.120, 0.095, 0.030), (0.070, 0.050, 0.022), (0.060, 0.075, 0.026)))
    # a crescent of mussel shell here and there: blue-black outside, pale where it is worn through
    rng = np.random.default_rng(1433)
    for _ in range(46):
        x, y, a, L = rng.random() * TILE, rng.random() * TILE, rng.random() * 6.283, rng.uniform(0.022, 0.048)
        dx, dy = (MX - x + 1) % TILE - 1, (MY - y + 1) % TILE - 1
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        q = np.hypot(u / L, v / (L * 0.52)) + 0.22 * u / L
        on = smooth(1.0, 0.86, q)
        ring = 0.5 + 0.5 * np.sin(q * 34)
        t = (smooth(0.70, 0.15, q) * rng.uniform(0.1, 0.9))[..., None]
        cc = (col(0.030, 0.036, 0.052) * (1 - t) + col(0.30, 0.31, 0.31) * t) * (0.75 + 0.35 * ring)[..., None]
        h = np.maximum(h, h * (1 - on) + on * (0.012 * np.sqrt(np.clip(1 - q * q, 0, 1)) + 0.003))
        c = c + (cc - c) * on[..., None]
        r = mix(r, 0.20, on)
    cav = np.clip((blur(h, 0.016) - h) / 0.005, 0, 1)
    return tint(c, (col(0.006, 0.007, 0.006), cav * 0.8)), h, np.clip(r, 0.16, 0.9), level01(h), None


def wrack():
    # A stream that never quite runs straight; along it strands, thick ones over thin ones.
    f1, f2 = fbm(2, 3, 1441, 3, 0.5), fbm(4, 5, 1442, 3, 0.5)
    v = MY / TILE + 0.075 * f1 + 0.030 * f2 + 0.006 * fbm(9, 9, 1449, 3)
    u = MX / TILE + 0.03 * f2
    big, mid = fbm(2, 3, 1443, 4), fbm(6, 8, 1444, 5)
    h, tone = np.full((N, N), -0.004, np.float32), np.zeros((N, N), np.float32)
    for k, (count, fat, wav) in enumerate(((71, 0.0034, 6), (43, 0.0052, 4), (23, 0.0078, 3))):
        rows = v * count + 0.55 * fbm(wav, 6, 1450 + k, 3)
        row = np.floor(rows).astype(int)
        q = (rows - row - 0.5) * 2
        have = smooth(-0.10, 0.12, perlin(3, count, 1460 + k) + 0.15 * big)
        z = fat * np.sqrt(np.clip(1 - q * q, 0, 1)) * have + 0.0016 * k * have
        z = z * (1 + 0.10 * np.sin(u * 2 * np.pi * (9 + 4 * k) + q * 1.4 + row * 2.4))      # they are plaited of leaves
        up = z > h
        h = np.where(up, z, h)
        tone = np.where(up, pick(row % count, count, 1470 + k), tone)
    slick = smooth(0.0, 0.004, h)
    clump = smooth(-0.12, 0.30, fbm(5, 6, 1446, 5, 0.6) + 0.4 * big)          # it lies in clots, with slime between them
    h = np.maximum(h * (0.35 + 0.75 * clump), 0.0008 * mid)
    c = tint(col(0.018, 0.024, 0.012), (col(0.034, 0.047, 0.018), slick * smooth(0.2, 0.9, tone) * 0.85), (col(0.044, 0.038, 0.018), slick * smooth(0.72, 0.95, tone) * 0.7), (col(0.024, 0.040, 0.020), smooth(0.0, 0.5, big) * 0.5))
    # duckweed, thousands of it, drifted together
    d, i, _ = cells(9000, 1481, 1)
    size = pick(i, 9000, 1482, 0.0035, 0.0075) * (pick(i, 9000, 1483) < smooth(0.02, 0.50, fbm(3, 4, 1484, 5, 0.6) + 0.2 * mid))
    on = smooth(1.0, 0.7, d * TILE / np.maximum(size, 1e-5))
    h = h + 0.0022 * on
    c = c + (col(0.105, 0.150, 0.036) * (0.55 + 0.8 * pick(i, 9000, 1485))[..., None] - c) * on[..., None]
    h, c, r = _leaves(h, c, np.full((N, N), 0.30, np.float32) + 0.08 * mid, 1486, 60, (0.07, 0.13), ((0.125, 0.092, 0.026), (0.075, 0.048, 0.020)))
    cav = np.clip((blur(h, 0.010) - h) / 0.003, 0, 1)
    return tint(c, (col(0.005, 0.007, 0.004), cav * 0.85)), h, np.clip(r + 0.15 * on, 0.14, 0.9), level01(h), None


def plank():
    ring, fibre, check, kn = oak(1501)
    big, mid, fine = fbm(3, 2, 1502, 4), fbm(9, 14, 1503, 5), fbm(70, 70, 1504, 3)
    h = 0.0046 * ring + 0.0022 * fibre - 0.0110 * check + 0.0030 * mid - 0.003 * kn
    c = tint(col(0.050, 0.043, 0.034), (col(0.105, 0.092, 0.070), smooth(-0.1, 0.45, ring) * 0.75), (col(0.020, 0.018, 0.015), smooth(0.0, 0.5, -ring) * 0.7), (col(0.100, 0.106, 0.096), smooth(0.05, 0.45, big + 0.5 * mid) * 0.5), (col(0.012, 0.010, 0.008), kn * 0.85))
    c = c * (1 + 0.25 * fibre + 0.12 * fine)[..., None]
    r = 0.44 + 0.12 * mid - 0.10 * ring
    rng = np.random.default_rng(1505)
    w, worn = TILE / BOARDS, np.zeros((N, N), np.float32)
    for k in range(BOARDS):
        y0 = k * w
        m, t = (MY >= y0) & (MY < y0 + w), np.minimum(MY - y0, y0 + w - MY)
        e = t - np.maximum(0.006 * fbm(8, 2, 1510 + k, 5, 0.6) + 0.012 * smooth(0.25, 0.6, fbm(11, 2, 1530 + k, 4)) + 0.004, 0)
        cup = ((MY - y0 - w / 2) / (w / 2)) ** 2 * rng.uniform(-0.004, 0.004)
        h = np.where(m, h - 0.012 * (1 - smooth(0.0, 0.016, e)) + cup, h)
        worn = np.where(m, np.exp(-((e - 0.008) / 0.007) ** 2), worn)
        c = np.where(m[..., None], c * rng.uniform(0.65, 1.35) * np.array([1, rng.uniform(0.96, 1.08), rng.uniform(0.92, 1.12)], np.float32), c)
        for x in np.arange(rng.uniform(0.05, 0.5), 2, 0.98):
            for y in (y0 + w * 0.24, y0 + w * 0.76):
                dx, dy = (MX - x + 1) % 2 - 1, MY - y
                nail = smooth(0.0095, 0.007, np.hypot(dx, dy))
                h = np.where(nail > 0, mix(h, h * 0.4 + 0.004, nail), h)
                c = c * (1 - 0.7 * nail - 0.55 * np.exp(-(np.abs(dy) / 0.008) - np.abs(dx) / 0.07) * (1 - nail))[..., None]
    cav = np.clip((blur(h, 0.010) - h) / 0.004, 0, 1)
    slime = smooth(0.05, 0.50, fbm(3, 7, 1541, 6, 0.6) + 0.35 * cav)
    c = tint(c, (col(0.150, 0.152, 0.132), np.clip(worn, 0, 1) * smooth(-0.35, 0.35, mid) * 0.55), (col(0.026, 0.042, 0.020), slime * 0.62), (col(0.006, 0.006, 0.005), np.clip(cav * 0.8 + check, 0, 1) * 0.88))
    return np.clip(c * 1.15, 0.004, 0.40), h, np.clip(r + 0.10 * cav + 0.06 * slime, 0.20, 0.95), level01(h), None
