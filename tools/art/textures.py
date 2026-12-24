"""Paints the eight kit materials from height fields and packs them as three KTX2 array textures.

    python3 tools/art/textures.py            all layers, then encode
    python3 tools/art/textures.py slab wax   only these layers, no encoding (for looking at)
    python3 tools/art/textures.py --weir     the four the Weir adds, then encode those (tex/weir_*.ktx2)
    python3 tools/art/textures.py --field    the four of the Long Field (tex/field_*.ktx2)
    python3 tools/art/textures.py --school   the seven of the Ferry School (tex/school_*.ktx2)
    python3 tools/art/textures.py --snow     the four of the Round (tex/snow_*.ktx2)
    python3 tools/art/textures.py --abbey    the four of the abbey itself (tex/abbey_*.ktx2)

A layer is a height field in metres first. Normal, occlusion and most of the roughness and colour come
from it: dirt sits where the height is low, polish where it is high, streaks run down from joints.
Row 0 of an image is v = 0, the top of a wall. Everything wraps at 2 m."""
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from layout import ABBEY_LAYERS, FIELD_LAYERS, LAYERS as COMMON, SCHOOL_LAYERS, SLABS, SNOW_LAYERS, TILE, WEIR_LAYERS, bricks  # noqa: E402

LAYERS = COMMON + WEIR_LAYERS + FIELD_LAYERS + SCHOOL_LAYERS + SNOW_LAYERS + ABBEY_LAYERS

OUT = os.path.join(HERE, 'out')
TEX = os.path.join(HERE, '..', '..', 'public', 'assets', 'tex')
BASISU = os.environ.get('BASISU', '/root/tools/basis_universal/bin/basisu')
N = 1024
PX = TILE / N

_g = (np.arange(N, dtype=np.float32) + 0.5) / N
U, V = np.meshgrid(_g, _g)          # 0..1, V down
MX, MY = U * TILE, V * TILE         # metres, MY down
UP = TILE - MY                      # metres above the bottom edge


# ---- tools -------------------------------------------------------------------------------------

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def blur(a, m):
    """Gaussian blur, radius in metres (a number, or (vertical, horizontal))."""
    s = tuple(v / PX for v in m) if isinstance(m, tuple) else m / PX
    return gaussian_filter(a, s, mode='wrap')


def perlin(fu, fv, seed, u=U, v=V):
    """Tileable gradient noise, about -1..1, fu x fv cells per tile."""
    rng = np.random.default_rng(seed)
    a = rng.random((fv, fu)) * 2 * np.pi
    gx, gy = np.cos(a).astype(np.float32), np.sin(a).astype(np.float32)
    x, y = (u % 1) * fu, (v % 1) * fv
    x0, y0 = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    dx, dy = x - x0, y - y0
    sx, sy = dx ** 3 * (dx * (dx * 6 - 15) + 10), dy ** 3 * (dy * (dy * 6 - 15) + 10)

    def g(ix, iy):
        cx, cy = (x0 + ix) % fu, (y0 + iy) % fv
        return gx[cy, cx] * (dx - ix) + gy[cy, cx] * (dy - iy)
    return 1.5 * mix(mix(g(0, 0), g(1, 0), sx), mix(g(0, 1), g(1, 1), sx), sy)


def fbm(fu, fv, seed, octaves=5, gain=0.5, u=U, v=V):
    s, a, t = 0, 1.0, 0
    for i in range(octaves):
        if max(fu, fv) << i > N // 2:
            break
        s = s + a * perlin(fu << i, fv << i, seed + i * 101, u, v)
        t += a
        a *= gain
    return s / t


def ridged(fu, fv, seed, octaves=5, gain=0.5, u=U, v=V):
    s, a, t = 0, 1.0, 0
    for i in range(octaves):
        if max(fu, fv) << i > N // 2:
            break
        s = s + a * (1 - np.abs(perlin(fu << i, fv << i, seed + i * 101, u, v)) * 1.6)
        t += a
        a *= gain
    return s / t


def warp(amount, f, seed, octaves=4):
    """Warped U, V. amount in metres."""
    a = amount / TILE
    return U + a * fbm(f, f, seed, octaves), V + a * fbm(f, f, seed + 7, octaves)


def cells(n, seed, k=2, u=U, v=V, aspect=1.0):
    """Tileable Worley noise. Distances in tiles (v stretched by aspect), ids, and the points."""
    rng = np.random.default_rng(seed)
    p = rng.random((n, 2)) * (1, aspect)
    d, i = cKDTree(p, boxsize=(1, aspect)).query(np.stack([(u % 1).ravel(), ((v % 1) * aspect).ravel()], 1) % (1, aspect), k=k, workers=2)
    shp = (N, N) if k == 1 else (N, N, k)
    return d.reshape(shp).astype(np.float32), i.reshape(shp), p


def pits(n, seed, r0, r1, depth, soft=0.6, wob=0.9):
    """n round-ish pits of radius r0..r1 metres; returns a height to add (negative)."""
    rng = np.random.default_rng(seed)
    wu, wv = warp(r1 * wob * 2, 56, seed + 3, 4)
    d, i, p = cells(n, seed, 3, wu, wv)
    r = (r0 + (r1 - r0) * rng.random(n) ** 3) / TILE
    dep = 0.4 + 0.6 * rng.random(n)
    h = 0
    for k in range(3):
        rr = r[i[..., k]]
        h = np.minimum(h, -(1 - smooth(1 - soft, 1, d[..., k] / rr)) * dep[i[..., k]] * np.minimum(1, rr / (r1 / TILE) + 0.3))
    return h * depth


def streaks(src, length, wander=0.0, seed=0):
    """Smears src downwards the way water carries dirt, fading over `length` metres."""
    k = np.exp(-PX / length)
    out = np.zeros_like(src)
    acc = np.zeros(N, np.float32)
    rng = np.random.default_rng(seed)
    w = gaussian_filter(rng.standard_normal((N, N)).astype(np.float32), (14, 5), mode='wrap')
    w = w / w.std()
    for turn in range(2):
        for y in range(N):
            if wander:
                acc = map_coordinates(acc, [np.arange(N) + wander * w[y]], order=1, mode='wrap')
            acc = np.maximum(acc * k, src[y])
            if turn:
                out[y] = acc
    return out


def cracks(lines, seed, width=0.003, rough=0.05):
    """Cracks along given lines [(x0,y0,x1,y1)] in metres, wandering, thinning to their ends. Returns depth 0..1."""
    wx = rough * fbm(5, 5, seed, 6, 0.6)
    wy = rough * fbm(5, 5, seed + 9, 6, 0.6)
    out = np.zeros((N, N), np.float32)
    for x0, y0, x1, y1 in lines:
        for ox in (-TILE, 0, TILE):
            for oy in (-TILE, 0, TILE):
                px, py = MX + wx - x0 - ox, MY + wy - y0 - oy
                dx, dy = x1 - x0, y1 - y0
                L2 = dx * dx + dy * dy
                t = (px * dx + py * dy) / L2
                tt = np.clip(t, 0, 1)
                d = np.hypot(px - tt * dx, py - tt * dy)
                w = width * (0.25 + 1.5 * np.sqrt(np.clip(4 * tt * (1 - tt), 0, 1)))
                out = np.maximum(out, 1 - smooth(w * 0.35, w * 1.4, d))
    return out


def rect_field(rects, jitter, seed, warp_m=0.006):
    """For tiles of stones: distance to the nearest joint (m), stone id, and local coords -1..1."""
    wx = warp_m * fbm(9, 9, seed, 5, 0.55)
    wy = warp_m * fbm(9, 9, seed + 5, 5, 0.55)
    dist = np.full((N, N), -1.0, np.float32)
    ids = np.zeros((N, N), np.int32)
    lx, ly = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    for i, (x0, y0, x1, y1) in enumerate(rects):
        cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        for ox in (-TILE, 0, TILE):
            for oy in (-TILE, 0, TILE):
                ax, ay = MX + wx - cx - ox, MY + wy - cy - oy
                r = 0.045   # rounded corners
                qx, qy = np.abs(ax) - hx + r, np.abs(ay) - hy + r
                d = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r)
                m = d > dist
                dist[m], ids[m] = d[m], i
                lx[m], ly[m] = (ax / hx)[m], (ay / hy)[m]
    return dist, ids, lx, ly


def normal(h, strength=1.0):
    """OpenGL normal map (+Y up the image) from a height in metres."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * PX) * strength
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / (2 * PX) * strength
    # slopes past 60 degrees only alias
    m = np.hypot(dx, dy)
    k = np.minimum(1, 1.7 / np.maximum(m, 1e-6))
    n = np.stack([-dx * k, -dy * k, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def occlusion(h, reach=0.09):
    """Horizon occlusion of the height field, eight directions."""
    occ = np.zeros_like(h)
    steps, s = [], 1.0
    while s * PX < reach:
        steps.append(s)
        s *= 1.7
    for a in np.arange(8) * np.pi / 4 + 0.2:
        hor = np.zeros_like(h)
        for s in steps:
            q = np.roll(h, (int(round(np.sin(a) * s)), int(round(np.cos(a) * s))), (0, 1))
            hor = np.maximum(hor, (q - h) / (s * PX) * (1 - (s * PX / reach) ** 2))
        occ += hor / np.sqrt(1 + hor * hor)
    return np.clip(1 - occ / 8, 0, 1)


def col(r, g, b):
    return np.array([r, g, b], np.float32)


def tint(base, *layers):
    """base colour (3,) or (N,N,3); then (colour, mask) pairs painted over it."""
    c = np.broadcast_to(np.asarray(base, np.float32), (N, N, 3)).copy()
    for color, m in layers:
        c += (np.asarray(color, np.float32) - c) * np.clip(m, 0, 1)[..., None]
    return c


def pick(ids, n, seed, lo=0.0, hi=1.0):
    return (lo + (hi - lo) * np.random.default_rng(seed).random(n).astype(np.float32))[ids]


# ---- materials ---------------------------------------------------------------------------------
# Each returns linear albedo, height (m), roughness, metalness, and an optional extra occlusion factor.

def slab():
    n = len(SLABS)
    d, ids, lx, ly = rect_field(SLABS, 0, 11, 0.008)
    big = fbm(2, 2, 21, 4)
    mid = fbm(7, 7, 22, 5)
    fine = fbm(40, 40, 23, 4, 0.6)
    # edges knocked about by feet: the joint widens where noise bites
    bite = smooth(0.12, 0.65, fbm(14, 14, 24, 4)) * 0.045
    e = d - bite * smooth(0.1, 0.02, d)
    body = smooth(-0.002, 0.026, e)
    dish = (1 - np.clip(lx * lx, 0, 1)) * (1 - np.clip(ly * ly, 0, 1))
    tiltx, tilty = pick(ids, n, 1, -1, 1), pick(ids, n, 2, -1, 1)
    h = body * (0.020 + 0.0035 * pick(ids, n, 3, -1, 1)) + body * (0.0026 * (tiltx * lx + tilty * ly))
    h -= body * dish * 0.0045 * pick(ids, n, 4, 0.3, 1)
    # undulation left by the saw and the years, offset per slab so nothing runs over a joint
    uo, vo = U + pick(ids, n, 5), V + pick(ids, n, 6)
    und = fbm(6, 6, 25, 5, 0.55, uo, vo)
    h += body * 0.0038 * und
    # flaked patches: thin layers lifted off, with a crisp lip
    rim = np.exp(-d / 0.07)                               # flakes start at an edge and creep in
    fl = fbm(5, 5, 26, 6, 0.5, uo, vo) + 0.55 * rim + 0.25 * pick(ids, n, 7, -1, 1)
    flake = smooth(0.46, 0.52, fl)
    flake2 = smooth(0.66, 0.70, fl)
    h -= body * (0.0022 * flake + 0.003 * flake2)
    ck = cracks([(1.22, 0.84, 1.52, 1.14), (0.42, 1.28, 0.26, 1.62)], 27, 0.0026, 0.13) * body
    pit = pits(620, 28, 0.002, 0.016, 0.0045)
    h += body * pit * smooth(-0.3, 0.3, mid) - 0.010 * ck + body * 0.0007 * fine
    # packed grit in the joints
    joint = 1 - body
    h += joint * (0.0035 + 0.0035 * fbm(30, 30, 29, 4) + 0.004 * mid)
    cav = np.clip((blur(h, 0.02) - h) / 0.006, 0, 1)
    high = np.clip((h - blur(h, 0.03)) / 0.004, 0, 1)
    wear = smooth(-0.25, 0.35, big + 0.5 * mid) * body             # where feet go
    polish = wear * smooth(0.02, 0.45, dish + 0.3 * high) * (1 - 0.8 * flake)
    wet = smooth(0.18, 0.42, -big + 0.6 * fbm(4, 4, 31, 4) - 40 * (h - blur(h, 0.12))) * 0.75
    dirt = np.clip(joint * 0.9 + cav * 0.7 + 0.45 * smooth(0.05, 0.5, -mid - big) * (1 - polish), 0, 1)
    warm = pick(ids, n, 8)
    c = tint(col(0.088, 0.087, 0.088),
             (col(0.115, 0.104, 0.088), warm * 0.8),
             (col(0.046, 0.051, 0.061), pick(ids, n, 9) ** 1.5 * 0.95),
             (col(0.140, 0.134, 0.124), smooth(0.05, 0.5, fbm(9, 9, 32, 6, 0.6, uo, vo)) * 0.55),
             (col(0.036, 0.035, 0.035), smooth(-0.05, 0.6, fbm(6, 6, 33, 6, 0.62, uo, vo)) * 0.5),
             (col(0.125, 0.120, 0.112), flake * 0.45),
             (col(0.150, 0.145, 0.135), high * 0.5 * body),
             (col(0.030, 0.026, 0.021), dirt * 0.8),
             (col(0.012, 0.011, 0.010), ck * 0.9))
    c *= pick(ids, n, 12, 0.76, 1.20)[..., None]            # no two slabs from the same bed
    c *= (1 + 0.55 * mid * body)[..., None]
    c *= (1 + 0.38 * fine * body + 0.14 * perlin(200, 200, 34))[..., None]
    c *= (1 - 0.42 * wet)[..., None]
    r = 0.80 + 0.10 * mid + 0.06 * fine
    r = mix(r, 0.30 + 0.12 * fine + 0.10 * und, polish)
    r = mix(r, 0.95, dirt * 0.6)
    r = mix(r, 0.17 + 0.05 * smooth(0, 1, joint), wet * 0.9)
    return c, h, r, 0.0, None


def brick():
    st = [(x0, TILE - y1, x1, TILE - y0) for x0, y0, x1, y1 in bricks()]
    n = len(st)
    d, ids, lx, ly = rect_field(st, 0, 41, 0.007)
    uo, vo = U + pick(ids, n, 5), V + pick(ids, n, 6)
    big, mid, fine = fbm(2, 2, 51, 4), fbm(6, 6, 52, 5), fbm(44, 44, 53, 4, 0.6)
    bite = smooth(0.15, 0.7, fbm(12, 12, 54, 5)) * 0.05
    e = d - bite * smooth(0.09, 0.015, d)
    body = smooth(0.0, 0.028, e)
    h = body * (0.026 + 0.005 * pick(ids, n, 3, -1, 1)) + body * 0.003 * (pick(ids, n, 1, -1, 1) * lx + pick(ids, n, 2, -1, 1) * ly)
    # chisel work: short slanting strokes, each stone cut by its own hand and mostly worn off
    ang = pick(ids, n, 7, -0.9, 0.9)
    s = (MX * np.cos(ang) + MY * np.sin(ang)) + 0.006 * fbm(12, 12, 55, 3)
    stroke = np.abs(((s / 0.024) % 1) * 2 - 1)
    margin = smooth(0.055, 0.075, d)
    keep = smooth(-0.1, 0.35, fbm(5, 5, 56, 4, 0.5, uo, vo) + 0.25 * pick(ids, n, 8, -1, 1))
    h += body * margin * keep * 0.0022 * (stroke - 0.5)
    h += body * 0.0055 * fbm(4, 4, 57, 6, 0.55, uo, vo) + body * 0.0012 * fine
    fl = fbm(5, 5, 58, 6, 0.5, uo, vo) + 0.75 * np.exp(-d / 0.06) + 0.30 * pick(ids, n, 9, -1, 1)
    spall = smooth(0.60, 0.68, fl)
    facets = ridged(9, 9, 59, 4, 0.55)
    h -= body * spall * (0.007 + 0.009 * facets)
    ck = cracks([(0.92, 0.50, 1.04, 0.98), (0.98, 0.76, 1.22, 0.60), (1.40, 1.55, 1.58, 1.80)], 60, 0.0028, 0.13) * body
    h += body * pits(480, 61, 0.002, 0.018, 0.006) - 0.012 * ck
    joint = 1 - body
    h += joint * (0.006 * smooth(-0.3, 0.4, mid) + 0.003 * fbm(34, 34, 62, 4))
    cav = np.clip((blur(h, 0.022) - h) / 0.008, 0, 1)
    high = np.clip((h - blur(h, 0.03)) / 0.005, 0, 1)
    # water runs out of the joints and down the faces, wide and faint, then thin and dark
    seed_w = smooth(0.25, 0.65, perlin(26, 6, 63)) * joint
    run = blur(streaks(seed_w, 0.55, 0.5, 64), (0.004, 0.005)) * smooth(-0.3, 0.3, fbm(3, 3, 65, 3))
    seed_l = smooth(0.45, 0.8, perlin(40, 8, 66)) * joint
    lime = blur(streaks(seed_l, 0.28, 0.4, 67), (0.004, 0.003))
    grime = np.clip(joint * 0.85 + cav * 0.6 + 0.5 * smooth(0.0, 0.6, -big - 0.6 * mid), 0, 1)
    c = tint(col(0.098, 0.095, 0.092),
             (col(0.128, 0.114, 0.094), pick(ids, n, 10) * 0.8),
             (col(0.050, 0.054, 0.062), pick(ids, n, 11) ** 1.4 * 0.95),
             (col(0.150, 0.142, 0.130), smooth(0.05, 0.5, fbm(8, 8, 68, 6, 0.6, uo, vo)) * 0.55),
             (col(0.038, 0.036, 0.035), smooth(-0.05, 0.45, fbm(3, 3, 69, 6, 0.62, uo, vo)) * 0.65),
             (col(0.150, 0.138, 0.120), spall * 0.55),
             (col(0.165, 0.158, 0.145), high * 0.45 * body),
             (col(0.036, 0.033, 0.030), run * 0.75),
             (col(0.175, 0.170, 0.158), lime * 0.5),
             (col(0.034, 0.030, 0.026), grime * 0.75),
             (col(0.012, 0.011, 0.010), ck * 0.9))
    c *= pick(ids, n, 13, 0.80, 1.18)[..., None]
    c *= (1 + 0.45 * mid * body)[..., None]
    c *= (1 + 0.36 * fine * body + 0.12 * perlin(200, 200, 70))[..., None]
    r = 0.80 + 0.09 * mid + 0.07 * fine + 0.08 * spall
    r = mix(r, 0.50, high * 0.6)
    r = r - 0.10 * pick(ids, n, 14) * body
    r = mix(r, 0.30 + 0.1 * fine, run * smooth(0.0, 0.5, big + 0.3) * 0.85)
    r = mix(r, 0.95, grime * 0.5)
    return c, h, r, 0.0, None


def trim():
    big, mid, fine = fbm(2, 2, 81, 5), fbm(6, 6, 82, 5), fbm(48, 48, 83, 4, 0.6)
    wu, wv = warp(0.25, 3, 84, 5)
    bed = fbm(2, 9, 85, 5, 0.55, wu, wv)                 # bedding of the stone, lying flat
    h = 0.0035 * mid + 0.0016 * bed + 0.0007 * fine
    rasp = np.abs(((MX * 0.35 + MY + 0.01 * fbm(6, 6, 86, 3)) / 0.013 % 1) * 2 - 1)
    h += 0.0005 * rasp * smooth(-0.1, 0.4, fbm(4, 4, 87, 4))
    lost = smooth(0.34, 0.37, fbm(5, 5, 88, 6, 0.58))    # skin of the stone gone
    h -= lost * (0.003 + 0.004 * ridged(12, 12, 89, 4))
    h += pits(1300, 90, 0.0015, 0.010, 0.0045)
    vein = np.abs(fbm(2, 3, 91, 6, 0.55, wu, wv))
    hair = 1 - smooth(0.002, 0.012, vein)
    ck = hair * smooth(0.0, 0.35, fbm(3, 3, 92, 3))
    h -= 0.006 * ck
    cav = np.clip((blur(h, 0.02) - h) / 0.004, 0, 1)
    high = np.clip((h - blur(h, 0.03)) / 0.003, 0, 1)
    s = smooth(0.35, 0.8, perlin(30, 5, 93)) * smooth(0.0, 0.4, fbm(4, 4, 94, 3))
    run = blur(streaks(s, 0.7, 0.5, 95), (0.006, 0.004))
    grime = np.clip(cav * 0.8 + 0.55 * smooth(0.05, 0.6, -big - 0.5 * mid), 0, 1)
    c = tint(col(0.118, 0.112, 0.103),
             (col(0.150, 0.138, 0.118), smooth(-0.1, 0.5, bed) * 0.6),
             (col(0.078, 0.078, 0.082), smooth(0.0, 0.5, fbm(3, 3, 96, 6, 0.6)) * 0.7),
             (col(0.170, 0.160, 0.142), lost * 0.5),
             (col(0.180, 0.172, 0.158), high * 0.4),
             (col(0.042, 0.038, 0.034), run * 0.65),
             (col(0.040, 0.036, 0.031), grime * 0.7),
             (col(0.020, 0.018, 0.016), ck * 0.8))
    c *= (1 + 0.40 * mid)[..., None] * (1 + 0.32 * fine + 0.10 * perlin(210, 210, 97))[..., None]
    r = 0.66 + 0.12 * mid + 0.06 * fine + 0.18 * lost
    r = mix(r, 0.42, high * 0.5 * smooth(-0.2, 0.3, big))
    r = mix(r, 0.34, run * 0.6)
    r = mix(r, 0.92, grime * 0.5)
    return c, h, r, 0.0, None


def facet(n, seed, amp, slope, u, v, bulge=0.25):
    """Broken faces: every cell is a tilted plane, and the highest plane wins."""
    rng = np.random.default_rng(seed)
    d, i, p = cells(n, seed, 6, u, v)
    a = rng.random(n) * 2 * np.pi
    s = slope * (0.35 + 0.65 * rng.random(n))
    gx, gy, off = (np.cos(a) * s), (np.sin(a) * s), rng.random(n) * amp
    best = np.full((N, N), -9, np.float32)
    who = np.zeros((N, N), np.int32)
    for k in range(6):
        j = i[..., k]
        dx = ((u - p[j, 0] + 0.5) % 1 - 0.5) * TILE
        dy = ((v - p[j, 1] + 0.5) % 1 - 0.5) * TILE
        z = off[j] + gx[j] * dx + gy[j] * dy - (d[..., k] * TILE) ** 2 * bulge * slope / (TILE / n ** 0.5)
        m = z > best
        best[m], who[m] = z[m], j[m]
    return best, who


def ledge(n, seed, amp, slope, u, v):
    """Broken faces that step: each cell keeps its own plane, so edges are little cliffs."""
    rng = np.random.default_rng(seed)
    _, j, p = cells(n, seed, 1, u, v)
    a = rng.random(n) * 2 * np.pi
    s = slope * rng.random(n)
    dx = ((u - p[j, 0] + 0.5) % 1 - 0.5) * TILE
    dy = ((v - p[j, 1] + 0.5) % 1 - 0.5) * TILE
    return ((rng.random(n) * amp)[j] + (np.cos(a) * s)[j] * dx + (np.sin(a) * s)[j] * dy).astype(np.float32), j


def rough():
    wu, wv = warp(0.03, 7, 101, 5)
    a, ia = facet(46, 102, 0.07, 0.55, wu, wv)
    wu2, wv2 = warp(0.03, 12, 103, 5)
    b, ib = ledge(170, 104, 0.020, 0.30, wu2, wv2 * 1.0)
    c3, _ = facet(2600, 105, 0.003, 0.35, U, V)
    fine = fbm(50, 50, 106, 4, 0.65)
    h = 0.8 * a + blur(b, 0.0016) + 0.7 * c3 + 0.0015 * fine
    h -= blur(h, 0.30) * 0.75
    mid, big = fbm(6, 6, 107, 5), fbm(2, 2, 108, 4)
    cav = np.clip((blur(h, 0.03) - h) / 0.012, 0, 1)
    high = np.clip((h - blur(h, 0.03)) / 0.012, 0, 1)
    dust = smooth(0.0, 0.5, mid + 0.3 * big) * (1 - high)
    c = tint(col(0.086, 0.082, 0.079),
             (col(0.128, 0.116, 0.098), pick(ia, 46, 1) * 0.7),
             (col(0.050, 0.052, 0.058), pick(ib, 170, 2) ** 1.5 * 0.7),
             (col(0.165, 0.156, 0.140), high * 0.5),
             (col(0.120, 0.110, 0.094), dust * 0.35),
             (col(0.024, 0.021, 0.018), cav * 0.8))
    c *= (1 + 0.25 * fine)[..., None]
    r = np.clip(0.84 + 0.08 * mid + 0.05 * fine - 0.14 * high, 0, 1)
    return c, h, r, 0.0, None


def wax():
    """Eleven years of it: sheets, then runs over them, all soft, dust in the folds. Runs go down the wall."""
    rng = np.random.default_rng(121)
    wob = 0.050 * fbm(2, 1, 122, 3) + 0.014 * fbm(7, 3, 123, 2)
    x = MX + wob
    lump = fbm(4, 2, 130, 3)
    h = 0.016 * fbm(5, 1, 131, 3) + 0.012 * lump
    age = np.full((N, N), 0.25, np.float32)
    for k in range(74):
        t = k / 74
        cx, cy = rng.random() * TILE, rng.random() * TILE
        w = 0.105 - 0.075 * t ** 0.6 + 0.02 * rng.random()
        L = (0.45 + 0.9 * rng.random()) * (1.2 - 0.5 * t)
        dx = (x - cx + TILE / 2) % TILE - TILE / 2
        dy = (MY - cy) % TILE                         # 0 at the head, grows downwards
        s = dy / L
        tip = 1 - 0.8 * w / L
        bulb = 1 + 0.35 * np.exp(-((s - tip) / (0.9 * w / L)) ** 2)
        end = np.sqrt(np.clip(1 - np.clip((s - tip) / (1 - tip), 0, 1) ** 2, 0, 1))
        ww = w * mix(1.5, 1.0, smooth(0, 0.5, s)) * bulb * end + 1e-5
        q = np.clip(1 - (dx / ww) ** 2, 0, 1)
        z = q ** 0.62 * w * 0.26 * smooth(0.0, 0.45, s) * np.sqrt(end + 1e-6) * ((s < 1) & (q > 0))
        # each run lies on what is already there, and takes up its bumps
        base = blur(h, 0.012) if k % 6 == 0 else base
        nh = np.maximum(h, mix(h, base, 0.55) + z)
        cover = smooth(0.0008, 0.004, z)
        age = mix(age, t, cover)
        h = nh
    h = blur(h, 0.0035) + 0.0014 * fbm(5, 3, 124, 4) + 0.0003 * fbm(24, 24, 125, 4)
    h -= blur(h, 0.35) * 0.7
    big, mid = fbm(2, 2, 126, 4), fbm(7, 5, 127, 5)
    cav = np.clip((blur(h, 0.025) - h) / 0.008, 0, 1)
    high = np.clip((h - blur(h, 0.025)) / 0.008, 0, 1)
    dust = np.clip(cav * 0.95 + 0.35 * smooth(0, 0.6, mid) * (1 - age), 0, 1)
    c = tint(col(0.360, 0.300, 0.205),
             (col(0.460, 0.400, 0.290), age * 0.7),
             (col(0.250, 0.185, 0.105), smooth(-0.1, 0.6, -big + 0.4 * mid) * 0.6),
             (col(0.500, 0.445, 0.340), high * 0.45),
             (col(0.110, 0.084, 0.055), dust * 0.6))
    c *= (1 + 0.07 * fbm(30, 30, 128, 3) + 0.04 * perlin(150, 150, 129))[..., None]
    r = mix(0.50 - 0.16 * age + 0.10 * mid, 0.80, dust * 0.8)
    r = mix(r, 0.28, high * age * 0.6)
    return c, h, r, 0.0, None


def iron():
    big, mid, fine = fbm(2, 2, 141, 4), fbm(7, 7, 142, 5), fbm(52, 52, 143, 4, 0.65)
    d, i, p = cells(300, 144, 2, *warp(0.02, 9, 149, 3))                         # hammer marks: shallow dishes that meet in ridges
    dish = (d[..., 0] * TILE) ** 2
    h = 0.42 * np.minimum(dish, 0.004) * smooth(-0.35, 0.35, fbm(3, 3, 148, 4)) + 0.0026 * mid + 0.0006 * fine
    rustm = smooth(0.02, 0.45, fbm(5, 5, 145, 6, 0.62) + 0.35 * big)
    h += pits(2200, 146, 0.0015, 0.009, 0.0032) * (0.3 + rustm) + rustm * 0.0012 * fbm(60, 60, 147, 3, 0.7)
    cav = np.clip((blur(h, 0.016) - h) / 0.0022, 0, 1)
    high = np.clip((h - blur(h, 0.02)) / 0.0018, 0, 1)
    rust = np.clip(rustm * 0.75 + cav * 0.35 - high * 0.4, 0, 1)
    c = tint(col(0.075, 0.074, 0.076),
             (col(0.150, 0.148, 0.146), high * 0.8),
             (col(0.040, 0.040, 0.043), smooth(0, 0.5, mid) * 0.6),
             (col(0.085, 0.038, 0.018), rust * 0.6),
             (col(0.028, 0.017, 0.011), cav * 0.7))
    c *= (1 + 0.25 * fine)[..., None]
    r = np.clip(mix(0.46 + 0.12 * mid + 0.06 * fine - 0.14 * high, 0.88, rust * 0.9), 0.2, 1)
    m = np.clip(0.92 - rust * 0.95 - cav * 0.2, 0, 1)
    return c, h, r, m, None


def wood():
    """Old oak, grain along u."""
    wu, wv = U + 0.05 * fbm(2, 5, 161, 3), V + 0.022 * fbm(2, 6, 162, 4)
    # knots push the grain aside
    rng = np.random.default_rng(163)
    kn = np.zeros((N, N), np.float32)
    for _ in range(9):
        cx, cy, r = rng.random(), rng.random(), 0.010 + 0.012 * rng.random()
        dx, dy = (U - cx + 0.5) % 1 - 0.5, (V - cy + 0.5) % 1 - 0.5
        g = np.exp(-((dx / (r * 3.2)) ** 2 + (dy / (r * 1.5)) ** 2))
        wv = wv + g * np.sign(dy) * r * 0.8 * (1 - np.exp(-(dy / r) ** 2))
        kn = np.maximum(kn, np.exp(-((dx / (r * 1.1)) ** 2 + (dy / (r * 0.7)) ** 2)))
    ring = fbm(1, 26, 164, 4, 0.6, wu, wv)
    ring2 = fbm(3, 90, 165, 3, 0.6, wu, wv)
    pore = fbm(18, 256, 166, 1, 0.5, wu, wv)
    big, mid = fbm(2, 3, 167, 4), fbm(6, 10, 168, 5)
    check = smooth(0.40, 0.62, fbm(3, 60, 169, 2, 0.5, wu, wv)) * smooth(0.0, 0.35, fbm(3, 7, 170, 3))
    h = 0.0022 * ring + 0.0010 * ring2 - 0.0007 * smooth(0.1, 0.6, pore) + 0.002 * mid - 0.0075 * check - 0.002 * kn
    h -= 0.0025 * smooth(0.30, 0.36, fbm(3, 22, 171, 4))   # splinters gone
    cav = np.clip((blur(h, 0.01) - h) / 0.003, 0, 1)
    high = np.clip((h - blur(h, 0.02)) / 0.002, 0, 1)
    c = tint(col(0.070, 0.044, 0.026),
             (col(0.110, 0.074, 0.046), smooth(-0.2, 0.5, ring) * 0.7),
             (col(0.120, 0.104, 0.086), smooth(0.0, 0.5, big + 0.3 * mid) * 0.55),   # gone grey
             (col(0.034, 0.021, 0.013), smooth(0.0, 0.5, ring2) * 0.5),
             (col(0.145, 0.108, 0.072), high * 0.35),
             (col(0.022, 0.013, 0.008), kn * 0.8),
             (col(0.012, 0.008, 0.006), np.clip(cav * 0.7 + check, 0, 1) * 0.9))
    c *= (1 + 0.10 * pore + 0.08 * perlin(180, 180, 172))[..., None]
    r = np.clip(0.76 + 0.10 * mid - 0.22 * high * smooth(-0.2, 0.3, -big) + 0.15 * check, 0, 1)
    return c, h, r, 0.0, None


def cloth_bone():
    """Two materials: v below 0.5 (the top half of the image) is cloth, the rest is bone and paper."""
    half = smooth(0.496, 0.504, V) * smooth(1.0, 0.992, V) + smooth(0.004, 0.0, V)
    # cloth: coarse weave, sagging folds, water marks
    warpn, weft = np.sin(U * 2 * np.pi * 190 + 2 * fbm(8, 8, 181, 3)), np.sin(V * 2 * np.pi * 190 + 2 * fbm(8, 8, 182, 3))
    weave = np.maximum(warpn * (weft > 0), weft * (weft <= 0) * -1)
    slub = fbm(8, 120, 183, 2) + fbm(120, 8, 184, 2)
    fold = fbm(7, 2, 185, 4)
    hc = 0.0011 * weave + 0.0009 * slub + 0.010 * fold
    mark = fbm(3, 3, 186, 6, 0.55)
    edge = 1 - smooth(0.0, 0.035, np.abs(mark - 0.12))     # tide lines
    cc = tint(col(0.170, 0.150, 0.118), (col(0.095, 0.080, 0.060), smooth(0.0, 0.5, mark) * 0.75),
              (col(0.060, 0.048, 0.034), edge * 0.5), (col(0.235, 0.215, 0.178), smooth(0, 0.6, fold) * 0.4),
              (col(0.050, 0.040, 0.030), smooth(0.2, 0.7, fbm(5, 5, 187, 5)) * 0.6))
    cc *= (1 + 0.16 * weave + 0.10 * slub)[..., None]
    # bone: dense, slightly fibrous, porous patches
    fib = fbm(6, 40, 188, 4, 0.55)
    mid = fbm(6, 6, 189, 5)
    hb = 0.0014 * fib + 0.003 * mid + pits(1500, 190, 0.001, 0.006, 0.0035) * smooth(-0.1, 0.4, fbm(4, 4, 191, 4))
    cavb = np.clip((blur(hb, 0.012) - hb) / 0.002, 0, 1)
    cb = tint(col(0.300, 0.262, 0.195), (col(0.190, 0.150, 0.098), smooth(-0.1, 0.5, mid) * 0.7),
              (col(0.370, 0.335, 0.265), smooth(0.0, 0.6, fib) * 0.4), (col(0.075, 0.056, 0.036), cavb * 0.75))
    cb *= (1 + 0.08 * fbm(50, 50, 192, 3))[..., None]
    c = mix(cc, cb, half[..., None])
    h = mix(hc, hb, half)
    r = mix(0.93 + 0.04 * weave, np.clip(0.58 + 0.12 * mid + 0.25 * cavb, 0, 1), half)
    return c, h, r, 0.0, None


def wet():
    """The same oak, eleven years under water and out of it again: black in the grain, green where it stays damp, and a skin of water."""
    c, h, r, m, _ = wood()
    big, mid = fbm(2, 2, 201, 4), fbm(7, 9, 202, 5)
    damp = smooth(-0.25, 0.35, big + 0.4 * mid)
    slime = smooth(0.05, 0.55, fbm(3, 5, 203, 5) + 0.3 * mid)
    c = tint(c * 1.05,
             (c * col(0.42, 0.44, 0.42), damp * 0.8),
             (col(0.112, 0.112, 0.100), smooth(0.1, 0.6, -big + 0.3 * mid) * 0.45),        # bleached where the sun got it
             (col(0.026, 0.046, 0.022), slime * 0.55))
    high = np.clip((h - blur(h, 0.02)) / 0.002, 0, 1)
    r = np.clip(mix(0.74, 0.30, damp) + 0.10 * mid + 0.10 * slime - 0.08 * high, 0.16, 1)
    return c, h, r, 0.0, None


def tar():
    """Boards under coat on coat of tar: the grain still shows, runs that set on the way down, dull where it has weathered through."""
    _, h, _, _, _ = wood()
    # The grain of `wood` runs along u; so do the boards that wear this.
    rng = np.random.default_rng(211)
    coat = 0.0
    for k in range(40):
        cx, cy, w, L = rng.random() * TILE, rng.random() * TILE, 0.010 + 0.016 * rng.random(), 0.15 + 0.4 * rng.random()
        dy = (MY - cy + TILE / 2) % TILE - TILE / 2
        s = ((MX - cx) % TILE) / L
        coat = np.maximum(coat, np.sqrt(np.clip(1 - (dy / w) ** 2, 0, 1)) * smooth(0, 0.3, s) * (s < 1) * np.sqrt(np.clip(1 - s ** 6, 0, 1)) * w * 0.35)
    big, mid, fine = fbm(2, 2, 212, 4), fbm(6, 9, 213, 5), fbm(40, 40, 214, 3)
    h = 0.55 * h + coat + 0.0006 * mid
    worn = smooth(0.12, 0.6, fbm(3, 9, 215, 6, 0.6) + 0.35 * big) * (coat < 0.0005)
    cav = np.clip((blur(h, 0.01) - h) / 0.002, 0, 1)
    c = tint(col(0.0155, 0.0150, 0.0165), (col(0.030, 0.029, 0.030), smooth(0, 0.6, mid) * 0.7), (col(0.070, 0.058, 0.046), worn * 0.55), (col(0.006, 0.006, 0.007), cav * 0.8))
    c *= (1 + 0.15 * fine)[..., None]
    r = np.clip(0.34 + 0.14 * mid + 0.42 * worn - 0.10 * (coat > 0.001) + 0.1 * cav, 0.14, 1)
    return c, h, r, 0.0, None


def moss():
    """River wall: the abbey's dressed stone with the water at it. Moss sits in the joints and on the ledges, slime runs down from them."""
    c, h, r, m, _ = brick()
    big, mid, fine = fbm(2, 2, 221, 4), fbm(8, 8, 222, 5), fbm(70, 70, 223, 3, 0.7)
    cav = np.clip((blur(h, 0.02) - h) / 0.006, 0, 1)
    grow = smooth(0.10, 0.62, 0.9 * cav + 0.75 * mid + 0.45 * big)
    clump, _i, _p = cells(2600, 224, 1, *warp(0.02, 14, 225, 3))
    tuft = np.clip(1 - (clump * TILE / 0.026) ** 2, 0, 1) * grow
    run = streaks((cav * (mid > 0) * 0.8).astype(np.float32), 0.35, 0.8, 226)
    h = h + 0.006 * grow + 0.007 * tuft + 0.001 * fine * grow
    stone = c * col(0.72, 0.78, 0.80) * 0.88
    c = tint(stone,
             (stone * col(0.45, 0.52, 0.46), np.clip(run, 0, 1) * 0.75),
             (col(0.024, 0.040, 0.014), grow * 0.88),
             (col(0.062, 0.088, 0.026), np.clip(tuft, 0, 1) * smooth(-0.2, 0.5, fbm(5, 5, 227, 4)) * 0.75),
             (col(0.130, 0.130, 0.100), smooth(0.42, 0.62, fbm(14, 14, 228, 4)) * (1 - grow) * 0.35))      # lichen
    r = np.clip(mix(np.clip(r * 0.72 - 0.16 * run, 0.2, 1), 0.93, grow), 0.16, 1)
    return c, h, r, 0.0, None


def mud():
    """The river's floor where it shows: mud with a skin on it, and shingle pressed in."""
    wu, wv = warp(0.03, 9, 231, 4)
    d, i, p = cells(900, 232, 2, wu, wv)
    size = pick(i[..., 0], 900, 233, 0.4, 1.0)
    edge = (d[..., 1] - d[..., 0]) * TILE
    dome = np.sqrt(np.clip(1 - (d[..., 0] * TILE / (0.045 * size)) ** 2, 0, 1)) * smooth(0.0, 0.010, edge)
    big, mid, fine = fbm(2, 2, 234, 4), fbm(7, 7, 235, 5), fbm(60, 60, 236, 3)
    out = smooth(-0.25, 0.25, big + 0.5 * mid)                               # where stones show, and where the mud has closed over them
    st = dome * out
    h = 0.016 * st * size + 0.005 * mid + 0.0008 * fine + 0.006 * big
    seen = smooth(0.12, 0.45, st)
    tone = pick(i[..., 0], 900, 237)
    peb = tint(col(0.075, 0.074, 0.070), (col(0.150, 0.140, 0.120), smooth(0.55, 1, tone)), (col(0.048, 0.056, 0.062), smooth(0.45, 0, tone)), (col(0.095, 0.062, 0.042), (np.abs(tone - 0.5) < 0.05) * 1.0))
    c = tint(col(0.040, 0.034, 0.024), (col(0.026, 0.028, 0.018), smooth(0, 0.5, mid) * 0.7), (peb, seen), (col(0.012, 0.012, 0.009), (1 - seen) * smooth(0.012, 0.0, edge) * out * 0.6), (col(0.026, 0.040, 0.016), smooth(0.25, 0.7, -big + mid) * 0.5))
    c *= (1 + 0.14 * fine)[..., None]
    r = np.clip(mix(0.40 + 0.22 * mid, 0.34 + 0.2 * tone, seen), 0.18, 1)
    return c, h, r, 0.0, None


def straw():
    """Straw laid one way, along u: thatch, the side of a rick, a sheaf. Stalks lie over each other in lengths of a hand."""
    h, tone = np.full((N, N), -0.02, np.float32), np.zeros((N, N), np.float32)
    rng = np.random.default_rng(241)
    wander = 0.016 * fbm(3, 3, 242, 3)
    for k in range(2600):
        cx, cy, L, w = rng.random() * TILE, rng.random() * TILE, 0.16 + 0.34 * rng.random(), 0.0042 + 0.0036 * rng.random()
        a, z = rng.normal(0, 0.075), 0.010 * k / 2600 + 0.006 * rng.random()
        ca, sa = np.cos(a), np.sin(a)
        r = int((L / 2 * abs(ca) + 0.02) / PX) + 2
        t = int((L / 2 * abs(sa) + 0.02 + 0.02) / PX) + 2
        ix, iy = np.arange(-r, r + 1), np.arange(-t, t + 1)
        X, Y = np.meshgrid((int(cx / PX) + ix) % N, (int(cy / PX) + iy) % N)
        dx, dy = np.meshgrid(ix * PX, iy * PX)
        dy = dy - wander[Y, X] + wander[int(cy / PX) % N, int(cx / PX) % N]
        u, v = dx * ca + dy * sa, -dx * sa + dy * ca
        on = (np.abs(u) < L / 2) & (np.abs(v) < w)
        q = z + np.sqrt(np.clip(1 - (v / w) ** 2, 0, 1)) * w
        up = on & (q > h[Y, X])
        h[Y[up], X[up]] = q[up]
        tone[Y[up], X[up]] = rng.random()
    h = np.maximum(h, -0.006)
    big, mid, fine = fbm(2, 2, 243, 4), fbm(7, 7, 244, 5), fbm(6, 160, 245, 2)
    cav = np.clip((blur(h, 0.012) - h) / 0.006, 0, 1)
    c = tint(col(0.300, 0.205, 0.088), (col(0.430, 0.320, 0.150), smooth(0.55, 1.0, tone)), (col(0.170, 0.108, 0.044), smooth(0.38, 0.0, tone)),
             (col(0.215, 0.180, 0.120), smooth(0.05, 0.6, big + 0.4 * mid) * 0.55),                                     # weathered grey
             (col(0.050, 0.030, 0.012), cav * 0.88))
    c *= (1 + 0.14 * fine)[..., None]
    r = np.clip(0.72 + 0.12 * mid + 0.15 * cav, 0.3, 1)
    return c, h, r, 0.0, None


def earth():
    """August ground: baked, cracked where it was wet in spring, small flints, chaff trodden in."""
    wu, wv = warp(0.03, 8, 251, 4)
    d, i, p = cells(150, 252, 2, wu, wv)
    gap = (d[..., 1] - d[..., 0]) * TILE
    big, mid, fine = fbm(2, 2, 253, 4), fbm(8, 8, 254, 5), fbm(64, 64, 255, 4, 0.65)
    dry = smooth(-0.1, 0.4, big + 0.3 * mid)
    crack = smooth(0.016, 0.003, gap + 0.004 * fine) * dry
    st = pits(520, 256, 0.004, 0.017, 1.0, 0.8)
    peb = np.clip(-st if st.min() < 0 else st, 0, 1)
    h = 0.007 * mid + 0.0022 * fine + 0.008 * big - 0.010 * crack + 0.008 * peb
    chaff = np.zeros((N, N), np.float32)
    rng = np.random.default_rng(257)
    for k in range(900):
        x, y, L, a, w = rng.random() * N, rng.random() * N, rng.uniform(12, 46), rng.uniform(0, np.pi), rng.uniform(1.2, 2.4)
        s = np.linspace(-L / 2, L / 2, int(L * 2))
        for o in np.linspace(-w / 2, w / 2, 3):
            X, Y = (x + s * np.cos(a) - o * np.sin(a)).astype(int) % N, (y + s * np.sin(a) + o * np.cos(a)).astype(int) % N
            chaff[Y, X] = 0.5 + 0.5 * rng.random()
    h = h + 0.003 * (chaff > 0)
    cav = np.clip((blur(h, 0.02) - h) / 0.006, 0, 1)
    c = tint(col(0.128, 0.082, 0.047), (col(0.185, 0.128, 0.078), dry * smooth(-0.3, 0.5, mid) * 0.8), (col(0.070, 0.043, 0.025), smooth(0, 0.6, -big) * 0.7),
             (col(0.200, 0.180, 0.150), smooth(0.3, 0.7, peb) * 0.75), (col(0.028, 0.017, 0.010), np.clip(crack + 0.5 * cav, 0, 1) * 0.85), (col(0.380, 0.275, 0.125), chaff * 0.9))
    c *= (1 + 0.16 * fine)[..., None]
    r = np.clip(0.90 + 0.06 * mid - 0.12 * smooth(0.3, 0.7, peb), 0.4, 1)
    return c, h, r, 0.0, None


ROWS, LONG = 26, 9


def redbrick():
    """Farm brick, hand made: 26 rows to two metres, every other one half a brick along, lime mortar gone from the joints."""
    rows = []
    for j in range(ROWS):
        y0, y1, L = j * TILE / ROWS, (j + 1) * TILE / ROWS, TILE / LONG
        for k in range(LONG):
            x0 = k * L + (j % 2) * L / 2
            rows.append((x0, y0, x0 + L, y1))
    dist, ids, lx, ly = rect_field(rows, 0, 261, 0.004)
    n = len(rows)
    big, mid, fine = fbm(2, 2, 262, 4), fbm(9, 9, 263, 5), fbm(70, 70, 264, 3, 0.7)
    face = smooth(0.004, 0.013, dist + 0.003 * mid)
    lost = smooth(0.16, 0.5, fbm(5, 5, 265, 5) + 0.2 * big)
    spall = (pick(ids, n, 266) < 0.07) * face
    h = face * (0.010 + pick(ids, n, 267, -0.002, 0.003)) + 0.0016 * mid + 0.0009 * fine - 0.006 * lost * (1 - face) - 0.007 * spall + 0.0015 * (lx * pick(ids, n, 268, -1, 1)) * face
    t = pick(ids, n, 269)
    cav = np.clip((blur(h, 0.012) - h) / 0.005, 0, 1)
    b = tint(col(0.225, 0.082, 0.046), (col(0.300, 0.132, 0.072), smooth(0.6, 1, t)), (col(0.110, 0.046, 0.036), smooth(0.3, 0, t)), (col(0.075, 0.052, 0.052), (np.abs(t - 0.47) < 0.035) * 0.9))
    c = tint(col(0.250, 0.215, 0.165), (col(0.120, 0.092, 0.064), lost), (b, face), (col(0.270, 0.125, 0.070), spall * 0.8),
             (col(0.255, 0.225, 0.180), smooth(0.35, 0.7, big + 0.5 * mid) * face * 0.35),                              # old limewash
             (col(0.040, 0.026, 0.020), cav * 0.7))
    c *= (1 + 0.13 * fine + 0.1 * mid)[..., None]
    r = np.clip(0.86 + 0.08 * mid, 0.4, 1)
    return c, h, r, 0.0, None


def board():
    """Barn boards nobody ever painted: silver on top, brown where the weather does not get, open in the grain."""
    c, h, r, m, _ = wood()
    big, mid, fine = fbm(2, 3, 271, 4), fbm(4, 14, 272, 5), fbm(6, 200, 273, 2)
    ridge = np.clip((h - blur(h, 0.012)) / 0.0018, -1, 1)
    sun = smooth(-0.45, 0.25, big + 0.5 * mid)
    c = tint(c * 1.5, (col(0.205, 0.180, 0.150), sun * 0.80), (col(0.275, 0.250, 0.215), sun * np.clip(ridge, 0, 1) * 0.6), (col(0.045, 0.032, 0.022), np.clip(-ridge, 0, 1) * 0.75),
             (col(0.150, 0.095, 0.040), smooth(0.35, 0.7, fbm(5, 5, 274, 4)) * 0.4))
    c *= (1 + 0.14 * fine)[..., None]
    return c, h * 1.25, np.clip(0.84 + 0.08 * mid, 0.4, 1), 0.0, None


def lime():
    """Limewash over boards, a coat a year: brushed along, thin on the ridges, gone where shoulders went, green where it stays wet."""
    w, h, _, _, _ = wood()
    big, mid, fine = fbm(2, 2, 281, 4), fbm(5, 9, 282, 5), fbm(3, 150, 283, 2)
    brush = fbm(2, 60, 284, 3, 0.6)
    ridge = np.clip((h - blur(h, 0.012)) / 0.0018, -1, 1)
    off = smooth(0.30, 0.62, fbm(3, 8, 285, 6, 0.6) + 0.25 * big + 0.10 * ridge)                  # where it has come away
    h = 0.45 * h + 0.0007 * brush + 0.0022 * (1 - off)
    c = tint(col(0.360, 0.368, 0.352), (col(0.290, 0.306, 0.306), smooth(-0.2, 0.5, mid) * 0.7), (col(0.430, 0.430, 0.405), smooth(0.1, 0.6, brush) * 0.5), (col(0.200, 0.226, 0.196), smooth(0.20, 0.65, -big + 0.4 * mid) * 0.45),
             (np.clip(w * 1.5, 0, 0.3), off * 0.85), (col(0.10, 0.095, 0.085), np.clip(-ridge, 0, 1) * 0.35))
    c *= (1 + 0.06 * fine)[..., None]
    return c, h, np.clip(0.86 + 0.06 * mid - 0.10 * off, 0.5, 1), 0.0, None


def tarred():
    """Tar on oak, walked on for sixty years: black where nobody goes, brown and nearly polished where everybody did."""
    w, h, _, _, _ = wood()
    big, mid, fine = fbm(2, 2, 291, 4), fbm(4, 11, 292, 5), fbm(5, 180, 293, 2)
    ridge = np.clip((h - blur(h, 0.012)) / 0.0018, -1, 1)
    worn = smooth(-0.35, 0.40, big + 0.55 * mid + 0.22 * ridge)
    c = tint(col(0.044, 0.040, 0.038), (col(0.068, 0.058, 0.050), smooth(0, 0.6, mid) * 0.6), (col(0.200, 0.168, 0.132), worn * 0.80), (col(0.270, 0.236, 0.192), worn * np.clip(ridge, 0, 1) * 0.6), (col(0.010, 0.009, 0.009), np.clip(-ridge, 0, 1) * 0.7))
    c *= (1 + 0.12 * fine)[..., None]
    return c, 0.85 * h, np.clip(0.50 + 0.14 * mid - 0.10 * worn + 0.12 * np.clip(-ridge, 0, 1), 0.2, 1), 0.0, None


def sett():
    """River stone, rounded by carts, and rained on since morning."""
    big, mid, fine = fbm(2, 2, 301, 5), fbm(6, 6, 302, 5), fbm(52, 52, 303, 4, 0.6)
    wu, wv = warp(0.2, 4, 304, 4)
    bed = fbm(3, 7, 305, 5, 0.55, wu, wv)
    pit = pits(1500, 306, 0.0015, 0.008, 0.0035)
    h = 0.0032 * mid + 0.0013 * bed + 0.0008 * fine + pit
    wet_ = smooth(-0.35, 0.25, -mid + 0.5 * big)
    c = tint(col(0.150, 0.156, 0.158), (col(0.190, 0.192, 0.184), smooth(0, 0.5, bed) * 0.6), (col(0.110, 0.098, 0.088), smooth(0.1, 0.6, big) * 0.6), (col(0.078, 0.086, 0.094), wet_ * 0.55), (col(0.040, 0.054, 0.030), smooth(0.35, 0.65, fbm(5, 5, 307, 5)) * 0.4))
    c *= (1 + 0.28 * fine + 0.15 * mid)[..., None]
    return c, h, np.clip(mix(0.72, 0.26, wet_) + 0.06 * fine, 0.16, 1), 0.0, None


def slate():
    """Split, not sawn: thin steps, blue black, and never quite wiped."""
    wu, wv = warp(0.10, 3, 311, 4)
    big, mid, fine = fbm(2, 2, 312, 4), fbm(5, 5, 313, 5), fbm(60, 60, 314, 3)
    step = np.floor((fbm(2, 3, 315, 5, 0.5, wu, wv) + 1) * 5) / 5
    wipe = smooth(0.0, 0.55, fbm(2, 14, 316, 4) + 0.4 * big)
    h = 0.0024 * step + 0.0006 * mid + 0.0003 * fine
    c = tint(col(0.040, 0.047, 0.060), (col(0.060, 0.068, 0.082), smooth(-0.1, 0.5, mid) * 0.6), (col(0.150, 0.158, 0.165), wipe * 0.20), (col(0.050, 0.042, 0.046), smooth(0.2, 0.6, big) * 0.5))
    c *= (1 + 0.12 * fine)[..., None]
    return c, h, np.clip(0.50 + 0.12 * mid + 0.16 * wipe, 0.2, 1), 0.0, None


def snow():
    """New snow, blown a little: soft swells, a fine grain, and a crust in places."""
    big, mid, fine = fbm(2, 2, 321, 4), fbm(5, 5, 322, 5, 0.5), fbm(120, 120, 323, 3, 0.7)
    blown = fbm(3, 9, 324, 4, 0.5)
    h = 0.0075 * big + 0.0050 * mid + 0.0022 * blown + 0.0006 * fine
    crust = smooth(0.15, 0.55, fbm(4, 4, 325, 5) + 0.2 * blown)
    cav = np.clip((blur(h, 0.05) - h) / 0.006, 0, 1)
    c = tint(col(0.560, 0.590, 0.640), (col(0.640, 0.660, 0.690), crust * 0.7), (col(0.400, 0.450, 0.540), cav * 0.55))
    c *= (1 + 0.045 * fine + 0.05 * mid)[..., None]
    return c, h, np.clip(0.80 - 0.18 * crust + 0.05 * fine, 0.4, 1), 0.0, None


def cob():
    """Lime over rough stone and straw, warm, with the stones showing through as swells and a crack or two."""
    big, mid, fine = fbm(2, 2, 331, 4), fbm(5, 5, 332, 5), fbm(60, 60, 333, 4, 0.65)
    lump = fbm(9, 7, 334, 3, 0.45)
    h = 0.0058 * lump + 0.0024 * mid + 0.0008 * fine
    old = smooth(0.25, 0.6, fbm(3, 3, 335, 6, 0.6) + 0.2 * big)
    cav = np.clip((blur(h, 0.03) - h) / 0.004, 0, 1)
    c = tint(col(0.330, 0.305, 0.262), (col(0.400, 0.378, 0.335), smooth(0, 0.6, lump) * 0.7), (col(0.215, 0.180, 0.135), old * 0.6), (col(0.150, 0.140, 0.125), cav * 0.45))
    c *= (1 + 0.10 * fine)[..., None]
    return c, h, np.clip(0.90 + 0.05 * mid, 0.5, 1), 0.0, None


def trodden():
    """What a lane is when it has been walked since Monday: packed, grey, scuffed, with the stones coming through."""
    big, mid, fine = fbm(2, 2, 341, 4), fbm(7, 7, 342, 5, 0.55), fbm(70, 70, 343, 4, 0.7)
    scuff = fbm(11, 11, 344, 3, 0.5)
    bare = smooth(0.22, 0.52, fbm(4, 4, 345, 6, 0.6) + 0.25 * scuff)
    h = 0.0060 * scuff + 0.0038 * mid + 0.0014 * fine - 0.004 * bare
    cav = np.clip((blur(h, 0.03) - h) / 0.004, 0, 1)
    c = tint(col(0.270, 0.285, 0.310), (col(0.400, 0.420, 0.450), smooth(0, 0.5, scuff) * 0.6), (col(0.110, 0.104, 0.098), bare * 0.85), (col(0.150, 0.155, 0.170), cav * 0.5))
    c *= (1 + 0.16 * fine)[..., None]
    return c, h, np.clip(0.72 - 0.30 * smooth(0.1, 0.5, big) * (1 - bare) + 0.06 * fine, 0.25, 1), 0.0, None


def weathered():
    """The abbey's sheet of sawn timber (masonry.py), a winter older: greyer, and nothing of it is metal."""
    import masonry
    c, h, r, _, x = masonry.timber()
    g = c.mean(-1, keepdims=True)
    return mix(c, g * np.array([1.05, 1.0, 0.93], np.float32), 0.35) * 1.05, h, r, 0.0, x


def ice():
    """Black ice with the pond under it: white cracks that meet, air caught in rows, and dust of snow blown over."""
    wu, wv = warp(0.16, 3, 351, 4)
    big, mid, fine = fbm(2, 2, 352, 4), fbm(5, 5, 353, 5, 0.5, wu, wv), fbm(80, 80, 354, 3, 0.6)
    line = lambda k, s, w: smooth(w, 0.0, np.abs(fbm(k, k, s, 3, 0.4, wu, wv)))
    crack = np.maximum(line(2, 355, 0.014), 0.6 * line(4, 356, 0.018))
    dust = smooth(0.12, 0.60, fbm(3, 7, 357, 5) + 0.3 * big)
    bub = np.clip(-pits(700, 358, 0.004, 0.014, 0.004) / 0.004, 0, 1)
    h = 0.0011 * mid + 0.0010 * dust - 0.0012 * crack
    c = tint(col(0.030, 0.052, 0.074), (col(0.058, 0.092, 0.118), smooth(-0.1, 0.5, mid) * 0.7), (col(0.34, 0.42, 0.48), crack * 0.75), (col(0.22, 0.29, 0.34), bub * 0.45), (col(0.50, 0.55, 0.62), dust * 0.55))
    c *= (1 + 0.05 * fine)[..., None]
    return c, h, np.clip(0.10 + 0.42 * dust + 0.25 * crack + 0.04 * mid, 0.06, 1), 0.0, None


# The abbey's own four. What they hand back as "metal" is their height, 0..1, which the floor's shader fills up with wax, water and dirt.

def level01(h, lo=1, hi=99):
    a, b = np.percentile(h, lo), np.percentile(h, hi)
    return np.clip((h - a) / (b - a), 0, 1)


def flag():
    """One face of an old paving stone without an end: every stone of the floor cuts its own piece out of it, turned its own way."""
    big, mid, fine = fbm(2, 2, 401, 4), fbm(6, 6, 402, 6, 0.55), fbm(44, 44, 403, 4, 0.65)
    wu, wv = warp(0.20, 3, 404, 5)
    # the bed of the stone comes off in leaves: terraces with a crisp lip, two and three deep
    leaf = fbm(4, 4, 405, 6, 0.50, wu, wv)
    h = 0.0026 * mid
    lips = np.zeros((N, N), np.float32)
    for k, (at, deep) in enumerate(((0.10, 0.0034), (0.24, 0.0040), (0.38, 0.0048))):
        s = smooth(at, at + 0.018, leaf + 0.05 * fine)
        h -= deep * s
        lips = np.maximum(lips, np.exp(-((leaf + 0.05 * fine - at) / 0.022) ** 2))
    # what is left of the mason's strokes
    ang = 0.5
    s = MX * np.cos(ang) + MY * np.sin(ang) + 0.010 * fbm(9, 9, 406, 4)
    stroke = np.abs(((s / 0.030) % 1) * 2 - 1)
    keep = smooth(0.05, 0.40, fbm(3, 3, 407, 5) - 0.6 * smooth(0.05, 0.12, leaf))
    h += 0.0020 * keep * (stroke - 0.5)
    pit = pits(900, 408, 0.003, 0.024, 0.0070)
    pin = pits(4200, 409, 0.0015, 0.005, 0.0030)
    h += pit * smooth(-0.25, 0.25, fbm(3, 3, 410, 4)) + pin
    ck = np.maximum(cracks([(0.15, 0.30, 0.95, 0.62), (0.62, 0.47, 0.80, 1.10), (1.25, 0.20, 1.85, 0.55), (0.30, 1.35, 1.05, 1.75), (1.35, 1.10, 1.60, 1.85)], 411, 0.0034, 0.20),
                    0.7 * cracks([(1.0, 0.9, 1.45, 0.98), (0.1, 1.0, 0.45, 1.2), (1.7, 1.3, 1.95, 1.5), (0.55, 0.05, 0.75, 0.25)], 412, 0.0020, 0.12))
    h -= 0.013 * ck
    h += 0.0009 * fine
    cav = np.clip((blur(h, 0.018) - h) / 0.0035, 0, 1)
    high = np.clip((h - blur(h, 0.030)) / 0.0026, 0, 1)
    polish = smooth(-0.15, 0.35, big + 0.4 * mid) * (1 - smooth(0.0, 0.004, -pit)) * (1 - 0.7 * cav)
    grime = np.clip(cav * 0.95 + 0.55 * smooth(0.05, 0.55, -mid - 0.5 * big), 0, 1)
    shell = smooth(0.52, 0.60, fbm(14, 14, 413, 4)) * smooth(0.0, 0.3, fbm(3, 3, 414, 3))
    c = tint(col(0.108, 0.104, 0.100),
             (col(0.150, 0.138, 0.118), smooth(-0.1, 0.5, fbm(3, 3, 415, 6, 0.6)) * 0.75),
             (col(0.062, 0.066, 0.076), smooth(0.0, 0.5, fbm(4, 4, 416, 6, 0.6)) * 0.80),
             (col(0.172, 0.162, 0.146), smooth(0.10, 0.12, leaf) * 0.35),
             (col(0.215, 0.205, 0.188), np.clip(lips * smooth(-0.3, 0.3, mid), 0, 1) * 0.55),
             (col(0.225, 0.214, 0.196), high * 0.50),
             (col(0.240, 0.225, 0.200), shell * 0.35),
             (col(0.030, 0.026, 0.022), grime * 0.85),
             (col(0.010, 0.009, 0.008), np.clip(ck * 1.2 + 0.5 * smooth(0.002, 0.006, -pit), 0, 1) * 0.95))
    c *= (1 + 0.45 * mid)[..., None] * (1 + 0.32 * fine + 0.12 * perlin(220, 220, 417))[..., None]
    r = 0.78 + 0.08 * mid + 0.07 * fine
    r = mix(r, 0.36 + 0.10 * fine + 0.10 * mid, polish)
    r = mix(r, 0.94, grime * 0.6)
    return c, h, r, level01(h), None


def grit():
    """What lies under and between the stones: trodden earth, mortar gone to crumbs, chips of stone, straw, drops of wax."""
    wu, wv = warp(0.02, 11, 421, 4)
    big, mid, fine = fbm(3, 3, 422, 4), fbm(9, 9, 423, 5), fbm(70, 70, 424, 3, 0.7)
    h = 0.006 * mid + 0.0016 * fine
    c = tint(col(0.050, 0.041, 0.032), (col(0.082, 0.068, 0.052), smooth(-0.1, 0.5, mid) * 0.7), (col(0.024, 0.020, 0.017), smooth(0.0, 0.6, -big - 0.5 * mid) * 0.8))
    c *= (1 + 0.45 * fine)[..., None]
    r = 0.90 + 0.06 * mid
    # gravel in three sizes, each lying on the one before
    for n, seed, rad, tall, share in ((5200, 425, 0.010, 0.004, 0.55), (1300, 426, 0.020, 0.009, 0.50), (260, 427, 0.040, 0.016, 0.45)):
        d, i, p = cells(n, seed, 2, wu, wv)
        size = pick(i[..., 0], n, seed + 40, 0.35, 1.0) * (pick(i[..., 0], n, seed + 41) < share)
        edge = (d[..., 1] - d[..., 0]) * TILE
        dome = np.sqrt(np.clip(1 - (d[..., 0] * TILE / np.maximum(rad * size, 1e-4)) ** 2, 0, 1)) * smooth(0.0, rad * 0.25, edge)
        fac = pick(i[..., 0], n, seed + 42, -1, 1) * (MX % 0.05) * 0.05
        z = dome ** 0.55 * tall * size
        on = smooth(0.0, 0.0010, z)
        h = np.maximum(h, h * 0.4 + z + fac * dome)
        tone = pick(i[..., 0], n, seed + 43)
        cc = col(0.075, 0.072, 0.070) * (0.5 + 1.5 * tone[..., None] ** 1.5) * (1 + 0.3 * fine[..., None])
        warm = (pick(i[..., 0], n, seed + 44) > 0.86)[..., None]
        cc = np.where(warm, cc * col(1.7, 0.95, 0.65), cc)
        c = c + (cc - c) * on[..., None]
        r = mix(r, 0.70, on)
    # straw, broken short
    rng = np.random.default_rng(431)
    for k in range(230):
        x, y, a, L, w = rng.random() * TILE, rng.random() * TILE, rng.random() * np.pi, rng.uniform(0.05, 0.19), rng.uniform(0.0022, 0.0042)
        dx, dy = (MX - x + 1) % TILE - 1, (MY - y + 1) % TILE - 1
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a) + 0.12 * (dx * dx + dy * dy)
        m = (np.abs(u) < L / 2) * np.sqrt(np.clip(1 - (v / w) ** 2, 0, 1))
        on = smooth(0.1, 0.5, m) * 0.95
        h = np.maximum(h, h + m * 0.0045)
        c = c + (col(0.205, 0.150, 0.072) * rng.uniform(0.35, 1.1) - c) * on[..., None]
        r = mix(r, 0.62, on)
    cav = np.clip((blur(h, 0.016) - h) / 0.005, 0, 1)
    c = tint(c, (col(0.012, 0.010, 0.008), cav * 0.75))
    return c, h, r, level01(h), None


def pour():
    """Wax that ran out over a floor and set, coat on coat: flat tongues with a rounded edge, terraces where one stopped on another, grease and soot
    trodden in, a few bubbles. Seen from above, no way up."""
    wu, wv = warp(0.34, 2, 441, 4)
    a = fbm(2, 2, 442, 3, 0.45, wu, wv)
    b = fbm(3, 3, 443, 3, 0.45, *warp(0.26, 3, 444, 3))
    h = np.zeros((N, N), np.float32)
    rim = np.zeros((N, N), np.float32)
    age = np.zeros((N, N), np.float32)
    for k, (f, at) in enumerate(((a, -0.22), (b, -0.16), (a, 0.02), (b, 0.10), (a, 0.24), (b, 0.33))):
        e = (f - at) / 0.10
        h += 0.0052 * np.sqrt(np.clip(e, 0, 1)) * (1.15 - 0.1 * k)
        rim = np.maximum(rim * 0.8, np.exp(-((e - 0.16) / 0.20) ** 2))
        age = np.where(e > 0, (k + 1) / 6, age)
    h = blur(h, 0.004)
    # fingers and beads that ran off the edges, all ways
    bead, i, _ = cells(150, 445, 1, *warp(0.05, 8, 446, 3))
    size = pick(i, 150, 447) ** 2 * 0.055
    z = np.sqrt(np.clip(1 - (bead * TILE / np.maximum(size, 1e-4)) ** 2, 0, 1)) * size * 0.16
    h = np.maximum(h, h * 0.75 + z)
    mid, fine = fbm(6, 6, 448, 5), fbm(40, 40, 449, 3)
    h += 0.0010 * mid + 0.00016 * fine - np.abs(pits(420, 450, 0.002, 0.007, 0.0016))
    # it shrank as it cooled
    line = np.abs(fbm(3, 3, 451, 4, 0.5, *warp(0.12, 4, 452, 4)))
    ck = 0.35 * (1 - smooth(0.0015, 0.0060, line)) * smooth(0.10, 0.40, fbm(3, 3, 453, 3))
    h -= 0.0032 * ck
    cav = np.clip((blur(h, 0.02) - h) / 0.0035, 0, 1)
    high = np.clip((h - blur(h, 0.03)) / 0.004, 0, 1)
    dirt = np.clip(cav * 0.8 + 0.7 * smooth(0.10, 0.60, fbm(4, 4, 454, 6, 0.6)) + 0.4 * smooth(0.3, 0.7, fbm(18, 18, 455, 4)), 0, 1)
    c = tint(col(0.225, 0.150, 0.068),
             (col(0.330, 0.240, 0.125), age * 0.75),
             (col(0.430, 0.345, 0.205), np.clip(rim * 0.55 + high * 0.5, 0, 1)),
             (col(0.130, 0.074, 0.028), smooth(-0.1, 0.5, -a) * 0.55),
             (col(0.050, 0.036, 0.022), dirt * 0.72),
             (col(0.022, 0.016, 0.011), ck * 0.9))
    c *= (1 + 0.10 * fine + 0.16 * mid)[..., None]
    r = np.clip(0.30 + 0.10 * mid + 0.36 * dirt - 0.08 * high + 0.2 * ck, 0.16, 1)
    return c, h, r, level01(h), None


def furnace():
    """Small fired bricks laid in lime, black with smoke and glazed by heat. Seven courses to the metre and a half."""
    rows, w = 26, 0.25
    rects = []
    for j in range(rows):
        y0, y1 = j * TILE / rows, (j + 1) * TILE / rows
        off = (j % 2) * w / 2
        for i in range(8):
            rects.append((off + i * w, y0, off + (i + 1) * w, y1))
    n = len(rects)
    d, ids, lx, ly = brick_field(rects, 461)
    big, mid, fine = fbm(2, 2, 462, 4), fbm(7, 7, 463, 5), fbm(56, 56, 464, 4, 0.65)
    bite = smooth(0.10, 0.60, fbm(22, 22, 465, 4)) * 0.012
    e = d - 0.003 - bite * smooth(0.03, 0.004, d)
    body = smooth(-0.001, 0.007, e)
    h = body * (0.013 + 0.0040 * pick(ids, n, 1, -1, 1)) + body * 0.0025 * (pick(ids, n, 2, -1, 1) * lx + pick(ids, n, 3, -1, 1) * ly)
    gone = pick(ids, n, 4) > 0.94
    h = np.where(gone, h * 0.15, h)
    h += body * (pits(1500, 466, 0.0015, 0.010, 0.0045) + 0.0010 * fine) + (1 - body) * 0.004 * fbm(30, 30, 467, 4)
    cav = np.clip((blur(h, 0.014) - h) / 0.004, 0, 1)
    high = np.clip((h - blur(h, 0.02)) / 0.004, 0, 1)
    soot = smooth(-0.15, 0.45, fbm(3, 3, 468, 5) + 0.25 * big)
    c = tint(col(0.150, 0.058, 0.032),
             (col(0.205, 0.092, 0.048), pick(ids, n, 5) * 0.9),
             (col(0.070, 0.034, 0.030), pick(ids, n, 6) ** 1.5 * 0.95),
             (col(0.215, 0.190, 0.155), (1 - body) * smooth(-0.3, 0.3, mid) * 0.55),
             (col(0.260, 0.150, 0.092), high * 0.4),
             (col(0.018, 0.014, 0.012), np.clip(soot * 0.75 + cav * 0.7, 0, 1) * 0.88))
    c *= (1 + 0.30 * fine + 0.3 * mid)[..., None]
    r = np.clip(0.84 + 0.05 * fine - 0.30 * soot * body * smooth(0.0, 0.4, mid) + 0.1 * cav, 0.3, 1)
    return c, h, r, level01(h), None


def brick_field(rects, seed):
    """rect_field for many small bricks: each asks only its own neighbourhood."""
    wx, wy = 0.004 * fbm(16, 16, seed, 4, 0.55), 0.004 * fbm(16, 16, seed + 5, 4, 0.55)
    dist, ids = np.full((N, N), -1.0, np.float32), np.zeros((N, N), np.int32)
    lx, ly = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    x, y = MX + wx, MY + wy
    for i, (x0, y0, x1, y1) in enumerate(rects):
        cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
        yy = np.arange(int((y0 - 0.02) / PX), int((y1 + 0.02) / PX) + 1) % N
        xx = np.arange(int((x0 - 0.02) / PX), int((x1 + 0.02) / PX) + 1) % N
        q = np.ix_(yy, xx)
        ax, ay = (x[q] - cx + 1) % TILE - 1, (y[q] - cy + 1) % TILE - 1
        r = 0.010
        qx, qy = np.abs(ax) - hx + r, np.abs(ay) - hy + r
        d = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r)
        m = d > dist[q]
        for a, b in ((dist, d), (lx, ax / hx), (ly, ay / hy)):
            t = a[q]
            t[m] = b[m]
            a[q] = t
        t = ids[q]
        t[m] = i
        ids[q] = t
    return dist, ids, lx, ly


STRENGTH = {'weathered': 1.3, 'tilth': 1.0, 'litter': 1.0, 'turf': 1.0, 'mire': 1.0, 'deal': 1.3, 'sheets': 1.0, 'desk': 1.2, 'riverstone': 1.3, 'silt': 1.2, 'wrack': 1.3, 'plank': 1.4, 'wall_foot': 1.0, 'wall_foot2': 1.0, 'wall_head': 1.0, 'core': 1.0, 'timber': 1.3, 'carved': 1.0, 'flag': 1.35, 'grit': 1.2, 'pour': 1.25, 'furnace': 1.2, 'snow': 0.9, 'cob': 1.1, 'trodden': 1.1, 'ice': 1.0, 'lime': 1.2, 'tarred': 1.3, 'sett': 1.15, 'slate': 1.1, 'straw': 1.0, 'earth': 1.15, 'redbrick': 1.2, 'board': 1.4, 'wet': 1.4, 'tar': 1.3, 'moss': 1.15, 'mud': 1.1, 'slab': 1.25, 'brick': 1.2, 'trim': 1.35, 'rough': 1.0, 'wax': 1.0, 'iron': 1.4, 'wood': 1.4, 'cloth_bone': 1.2}


def save(name):
    import masonry
    if name in GROUND:
        import tilth
        c, h, r, m, _ = getattr(tilth, name)()
    else:
        import schoolroom, weirstone
        c, h, r, m, _ = (globals().get(name) or getattr(masonry, name, None) or getattr(weirstone, name, None) or getattr(schoolroom, name))()
    ao = occlusion(h) ** 1.25
    n = normal(h, STRENGTH[name])
    c = np.clip(c, 0.004, 0.75)
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    to8 = lambda a: np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    i = LAYERS.index(name)
    Image.fromarray(to8(s)).save(f'{OUT}/albedo_{i}.png')
    Image.fromarray(to8(n * 0.5 + 0.5)).save(f'{OUT}/normal_{i}.png')
    if hasattr(masonry, name):                                # the models are cut out of the same relief
        np.save(f'{OUT}/height_{i}.npy', h.astype(np.float16))
    orm = np.stack([ao, np.clip(r, 0.05, 1), np.broadcast_to(np.float32(m), (N, N))], -1)
    Image.fromarray(to8(orm)).save(f'{OUT}/orm_{i}.png')
    print(f'{i} {name}: albedo {c.mean():.3f} ({np.percentile(c, 2):.3f}..{np.percentile(c, 98):.3f})  rough {np.percentile(r, 5):.2f}..{np.percentile(r, 95):.2f}  height {(h.max() - h.min()) * 1000:.0f} mm', flush=True)


# What the game ships. Painted at 1024 for 2 m, but the camera never comes nearer than about 280 pixels to
# the metre (closest zoom, largest internal picture), so the finest level was downloaded and never read.
SHIP = 512


MASONRY = ABBEY_LAYERS[4:]
GROUND = FIELD_LAYERS[4:]                                     # painted by tilth.py


def shipped(kind, i):
    """One layer at the size the game uses: averaged as light, as directions or as plain numbers."""
    a = np.asarray(Image.open(f'{OUT}/{kind}_{i}.png').convert('RGB'), np.float32) / 255
    if kind == 'albedo':
        a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    k = N // SHIP
    a = a.reshape(SHIP, k, SHIP, k, 3).mean((1, 3))
    if kind == 'albedo':
        a = np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - 0.055)
    elif kind == 'normal':
        d = a * 2 - 1
        if LAYERS[i] in MASONRY:                              # no camera comes near enough to see its last grain, which was half of the file
            d = gaussian_filter(d, (0.65, 0.65, 0), mode='wrap')
        a = d / np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-6) * 0.5 + 0.5
    elif LAYERS[i] in MASONRY:                                # nobody asks how high a wall stands, and its shine changes slowly: a third of the bytes
        a = gaussian_filter(a, (1.0, 1.0, 0), mode='wrap')
        a[..., 2] = 0.5
    dst = f'{OUT}/ship_{kind}_{i}.png'
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(dst)
    return dst


def encode(first=0, count=len(COMMON), prefix=''):
    os.makedirs(TEX, exist_ok=True)
    common = ['-ktx2', '-tex_type', '2darray', '-mipmap', '-mip_filter', 'kaiser']
    jobs = {
        'albedo': ['-etc1s', '-q', '255', '-comp_level', '2', '-mip_srgb'],
        'normal': ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '0.6', '-uastc_rdo_m', '-linear', '-mip_linear', '-mip_renorm'],
        'orm': ['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5', '-uastc_rdo_m', '-linear', '-mip_linear'],
    }
    if prefix == 'abbey_':                                     # ten layers, much of it rough stone: nobody sees the loss, and it is a third less to fetch
        jobs['normal'][jobs['normal'].index('0.6')], jobs['orm'][jobs['orm'].index('1.5')] = '3.0', '5.0'
    for k, opt in jobs.items():
        files = [shipped(k, i) for i in range(first, first + count)]
        dst = os.path.abspath(f'{TEX}/{prefix}{k}.ktx2')
        p = subprocess.run([BASISU, *common, *opt, '-output_file', dst, *files], capture_output=True, text=True)
        if p.returncode or not os.path.exists(dst):
            sys.exit(p.stdout[-3000:] + p.stderr[-2000:])
        print(f'{prefix}{k}.ktx2 {os.path.getsize(dst) / 1e6:.2f} MB', flush=True)
        if k != 'albedo':  # the finest level travels by itself, after the door is open
            subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../splitktx.mjs'), dst], check=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    abbey = '--abbey' in sys.argv
    want, weir, field, school, white = [a for a in sys.argv[1:] if a in LAYERS], '--weir' in sys.argv, '--field' in sys.argv, '--school' in sys.argv, '--snow' in sys.argv
    if '--encode' not in sys.argv:
        for name in want or (ABBEY_LAYERS if abbey else SNOW_LAYERS if white else SCHOOL_LAYERS if school else FIELD_LAYERS if field else WEIR_LAYERS if weir else COMMON):
            save(name)
    if not want:
        encode(*((len(LAYERS) - len(ABBEY_LAYERS), len(ABBEY_LAYERS), 'abbey_') if abbey else (len(LAYERS) - len(ABBEY_LAYERS) - len(SNOW_LAYERS), len(SNOW_LAYERS), 'snow_') if white else (len(COMMON + WEIR_LAYERS + FIELD_LAYERS), len(SCHOOL_LAYERS), 'school_') if school else (len(COMMON + WEIR_LAYERS), len(FIELD_LAYERS), 'field_') if field else (len(COMMON), len(WEIR_LAYERS), 'weir_') if weir else ()))
