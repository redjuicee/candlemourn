"""The other pictures the effects are made of, and the packing of all of them.

    nice python3 tools/art/fx_fire.py tools/art/out/fx_fire.png     the fluid, once
    python3 tools/art/fx.py                                         the rest, then encode into public/assets/fx

floor    512 (drawn at 1024), tiles every 3.2 m.  r: nearness to a great break in the stone (1 on it, falls to 0 over 12 cm), g: the same for fine ones,
        b: the skin of poured wax, as height, a: soot and grit
marks   1024, 4 x 4 pictures.     r: cover, g: height, b: where it stays hot, a: something of its own
        row 0 four splashes of wax that fell straight down; row 1 four that were thrown (along +v, from the near edge); row 2 two burns,
        two blows with their breaks; row 3 a flash with a direction, a flash without, a torn puff, a lump with a tail
strand  1024 x 256, tiles both ways, everything drawn out along u.  r: strands, g: tears, b: slow heat, a: hair
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
OUT, DST = os.path.join(HERE, 'out'), os.path.join(HERE, '..', '..', 'public', 'assets', 'fx')
BASISU = os.environ.get('BASISU', '/root/tools/basis_universal/bin/basisu')


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def perlin(h, w, fy, fx, seed):
    r = np.random.default_rng(seed).random((fy, fx)) * 2 * np.pi
    y, x = np.meshgrid((np.arange(h) + 0.5) / h * fy, (np.arange(w) + 0.5) / w * fx, indexing='ij')
    yi, xi = y.astype(int), x.astype(int); fyy, fxx = y - yi, x - xi
    u, v = fxx ** 3 * (fxx * (fxx * 6 - 15) + 10), fyy ** 3 * (fyy * (fyy * 6 - 15) + 10)
    g = lambda a, b: np.cos(r[(yi + a) % fy, (xi + b) % fx]) * (fxx - b) + np.sin(r[(yi + a) % fy, (xi + b) % fx]) * (fyy - a)
    a, b = g(0, 0) * (1 - u) + g(0, 1) * u, g(1, 0) * (1 - u) + g(1, 1) * u
    return ((a * (1 - v) + b * v) * 1.5).astype(np.float32)


def fbm(h, w, fy, fx, octaves, seed, gain=0.5, ridge=False):
    out, amp, total = np.zeros((h, w), np.float32), 1.0, 0
    for o in range(octaves):
        n = perlin(h, w, fy << o, fx << o, seed + o * 17)
        out += amp * (1 - 2 * np.abs(n) if ridge else n); total += amp; amp *= gain
    return out / total


def wrapped(img, y, x, order=1):
    return map_coordinates(img, [y % img.shape[0], x % img.shape[1]], order=order, mode='grid-wrap')


def breaks(n, cells, jag, seed, octaves=5, gain=0.6):
    """Distance to the edges of a tiling of splinters, 0 on an edge, in tiles, measured on the finished picture so that it is true. The edges wander, as breaks do."""
    p = np.random.default_rng(seed).random((cells, 2))
    y, x = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n, indexing='ij')
    wx = x + jag * fbm(n, n, 6, 6, octaves, seed + 1, gain); wy = y + jag * fbm(n, n, 6, 6, octaves, seed + 2, gain)
    all9 = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    k = (cKDTree(all9).query(np.stack([wx, wy], -1).reshape(-1, 2))[1] % cells).reshape(n, n)
    line = (k != np.roll(k, 1, 0)) | (k != np.roll(k, 1, 1)); m = n // 4
    return (distance_transform_edt(~np.pad(line, m, mode='wrap'))[m:-m, m:-m] / n).astype(np.float32)


def floor():
    n = 1024
    big, small = breaks(n, 24, 0.055, 5), breaks(n, 190, 0.028, 8)
    # Not every edge breaks: long ones that stop.
    keep = smooth(-0.30, 0.15, fbm(n, n, 4, 4, 3, 40)); keep2 = smooth(-0.15, 0.3, fbm(n, n, 7, 7, 3, 50))
    a = np.clip(1 - big / 0.0375, 0, 1) * (0.35 + 0.65 * keep); b = np.clip(1 - small / 0.0155, 0, 1) * (0.2 + 0.8 * keep2)
    # Wax: runs over one another, rounded above, sharp where they meet.
    runs = np.sqrt(np.clip(breaks(n, 70, 0.10, 71, 2, 0.5) / 0.055, 0, 1)); fine = np.sqrt(np.clip(breaks(n, 260, 0.05, 75, 2, 0.5) / 0.03, 0, 1))
    wax = np.clip(gaussian_filter(0.62 * runs + 0.14 * fine, 2, mode='wrap') + 0.30 * (fbm(n, n, 4, 4, 4, 60) * 0.9 + 0.4), 0, 1)
    soot = np.clip(0.5 + 0.75 * fbm(n, n, 5, 5, 7, 80, 0.62), 0, 1)
    return np.stack([a, b, wax, soot], -1)


def cell(n=256):
    g = (np.arange(n) + 0.5) / n * 2 - 1
    return np.meshgrid(g, -g)  # x to the right, y up


def drops(field, r, count, near, far, big, tail, forward=False):
    """Droplets thrown off a splash: a round head, and a thread back to where they came from."""
    x, y = cell()
    for _ in range(count):
        a = r.uniform(-0.42, 0.42) * (0.4 + r.random()) if forward else r.uniform(0, 2 * np.pi)
        d = near + (far - near) * r.random() ** 0.8; s = big * (0.25 + 0.75 * r.random() ** 2) * (1.15 - 0.5 * d)
        ux, uy = np.sin(a), np.cos(a); ox, oy = (0, -0.78) if forward else (0, 0)
        px, py = x - ox - ux * d * (1.7 if forward else 1), y - oy - uy * d * (1.7 if forward else 1)
        along, across = px * ux + py * uy, px * uy - py * ux
        long = np.where(along > 0, 1, 1 + tail * r.random())
        e = 1 - np.sqrt((along / long) ** 2 + (across * (1 + np.clip(-along, 0, 1) * 5)) ** 2) / s
        field = np.maximum(field, np.clip(e, -1, 1) * min(1, s * 9))
    return field


def splash(seed, forward):
    x, y = cell(); r = np.random.default_rng(seed)
    w1, w2 = fbm(256, 256, 3, 3, 4, seed + 5), fbm(256, 256, 3, 3, 4, seed + 6)
    f = np.full_like(x, -1.0, dtype=np.float64)
    if forward:
        # Several runs beside one another, each with its heavy head in front, joined where they left.
        for i in range(7):
            a0, long, wide = r.normal(0, 0.26), r.uniform(0.45, 1.25), r.uniform(0.045, 0.095); ux, uy = np.sin(a0), np.cos(a0); px, py = x + w1 * 0.16 - r.normal(0, 0.05), y + 0.74
            along, across = px * ux + py * uy, px * uy - py * ux; q = np.clip(along / long, 0, 1); far = along - q * long
            w = wide * (0.22 + 0.78 * q ** 1.6) * (1 + 0.9 * w2) + 0.012
            f = np.maximum(f, 1 - np.hypot(across, far) / np.maximum(w, 0.006))
    else:
        ang, d = np.arctan2(x, y), np.hypot(x, y); arms = 5 + seed % 4
        reach = np.full_like(d, 0.40)
        for i in range(arms):
            a0 = i / arms * 2 * np.pi + r.normal(0, 0.2); da = np.angle(np.exp(1j * (ang - a0))); wide = r.uniform(0.10, 0.24)
            reach = np.maximum(reach, 0.30 + r.uniform(0.1, 0.42) * np.exp(-np.abs(da / wide) ** 1.3))
        f = 1 - d / (reach * (1 + 0.9 * w1)) + w2 * 0.35
    f = drops(f, r, 46 if forward else 34, 0.35 if forward else 0.45, 1.0 if forward else 0.88, 0.075, 2.6 if forward else 1.4, forward)
    f = np.minimum(f, np.clip((1 - np.maximum(np.abs(x), np.abs(y))) * 9, -0.3, 1))
    cover = smooth(-0.02, 0.05, f)
    d = distance_transform_edt(cover > 0.5) / 128
    # Wax piles up at its edge, sinks in the middle, and is rounded everywhere.
    h = np.clip(d / 0.10, 0, 1); lip = np.sqrt(np.clip(h * (2 - h), 0, 1)); h = lip * (0.72 + 0.22 * np.exp(-((d - 0.09) / 0.05) ** 2) + 0.35 * fbm(256, 256, 5, 5, 4, seed + 9))
    h = gaussian_filter(np.clip(h, 0, 1), 1.0) * cover
    hot = smooth(0.0, 0.32, d + 0.10 * fbm(256, 256, 4, 4, 4, seed + 12)) * cover
    return np.stack([cover, h, hot, np.clip(d / 0.4, 0, 1)], -1)


def burn(seed):
    x, y = cell(); d = np.hypot(x, y) + 0.30 * fbm(256, 256, 3, 3, 5, seed, 0.6)
    ang = np.arctan2(x, y); rays = 0.5 + 0.5 * wrapped(fbm(64, 512, 3, 22, 4, seed + 3), d * 20, (ang / (2 * np.pi) + 0.5) * 512)
    cover = smooth(0.95, 0.30, d + (rays - 0.5) * 0.5) * smooth(1.0, 0.86, np.maximum(np.abs(x), np.abs(y)))
    ash = np.clip(0.5 + fbm(256, 256, 8, 8, 5, seed + 5, 0.65) * 0.9, 0, 1)
    seams = np.clip(fbm(256, 256, 5, 5, 5, seed + 8, 0.55, True) * 1.6 - 0.55, 0, 1)
    return np.stack([cover * (0.55 + 0.45 * rays), ash, seams * smooth(0.8, 0.1, d), rays], -1)


def blow(seed):
    """Stone struck once: long breaks out from the middle that fork and end, splinters between them near it."""
    n = 256; r = np.random.default_rng(seed); x, y = cell(); big = np.full((n, n), 9.0)

    def crack(px, py, a, long, wide, depth):
        nonlocal big
        steps = int(long / 0.03)
        for i in range(steps):
            a += r.normal(0, 0.24); qx, qy = px + np.sin(a) * 0.03, py + np.cos(a) * 0.03
            w = wide * (1 - i / steps) ** 0.8 + 0.0015
            t = np.clip(((x - px) * (qx - px) + (y - py) * (qy - py)) / 0.0009, 0, 1)
            big = np.minimum(big, np.hypot(x - px - t * (qx - px), y - py - t * (qy - py)) - w)
            if depth and r.random() < 0.13:
                crack(qx, qy, a + r.choice([-1, 1]) * r.uniform(0.5, 1.1), long * (1 - i / steps) * 0.55, w * 0.6, depth - 1)
            px, py = qx, qy
    arms = 8
    for i in range(arms):
        crack(0, 0, i / arms * 2 * np.pi + r.normal(0, 0.22), r.uniform(0.5, 0.93), 0.017, 2)
    d = np.hypot(x, y)
    fine = breaks(n, 60, 0.12, seed + 4); near = smooth(0.62, 0.12, d + 0.25 * fbm(n, n, 4, 4, 3, seed + 2))
    line = np.maximum(smooth(0.012, -0.004, big), smooth(0.011, 0.003, fine) * near * 0.85)
    glow = np.clip(1 - big / 0.085, 0, 1) ** 2 * smooth(1.0, 0.2, d)
    plates = np.random.default_rng(seed + 7).random(60)
    p = np.random.default_rng(seed + 4).random((60, 2)); g = (np.arange(n) + 0.5) / n; yy, xx = np.meshgrid(g, g, indexing='ij')
    k = cKDTree(p).query(np.stack([xx, yy], -1).reshape(-1, 2))[1].reshape(n, n)
    high = 0.5 + (plates[k] - 0.5) * 0.8 * near
    edge = smooth(1, 0.93, np.maximum(np.abs(x), np.abs(y)))
    return np.stack([line * edge, high, glow * edge, near * edge], -1)


def flash(seed, forward):
    x, y = cell(); r = np.random.default_rng(seed); f = np.zeros_like(x)
    ox, oy = (0, -0.72) if forward else (0, 0); px, py = x - ox, y - oy; d, ang = np.hypot(px, py), np.arctan2(px, py)
    for _ in range(26 if forward else 22):
        a = r.normal(0, 0.42) if forward else r.uniform(-np.pi, np.pi); long = (r.uniform(0.5, 1.6) * np.exp(-(a / 0.62) ** 2) if forward else r.uniform(0.25, 0.92)); wide = r.uniform(0.025, 0.085)
        da = np.angle(np.exp(1j * (ang - a))); t = np.clip(d / max(long, 0.1), 0, 1)
        f = np.maximum(f, np.clip(1 - np.abs(da) * (d + 0.05) / (wide * (1 - t) ** 0.7 * (0.25 + t) * 1.5 + 1e-3), 0, 1) * (1 - t) ** 0.6)
    core = np.exp(-(d / (0.23 if forward else 0.2)) ** 2)
    tears = np.clip(0.55 + 0.9 * fbm(256, 256, 6, 6, 4, seed + 3), 0, 1)
    edge = smooth(1, 0.9, np.maximum(np.abs(x), np.abs(y)))
    heat = np.clip(f * (0.45 + 0.55 * tears) + core, 0, 1) * edge
    return np.stack([smooth(0.02, 0.3, heat), tears, heat, np.exp(-(d / 0.5) ** 2) * edge], -1)


def torn(seed):
    x, y = cell(); d = np.hypot(x, y); n = fbm(256, 256, 3, 3, 6, seed, 0.6); m = fbm(256, 256, 5, 5, 5, seed + 9, 0.6, True)
    e = smooth(0.05, 0.6, 1 - d * 1.25 + n * 0.9) * smooth(1, 0.8, d)
    return np.stack([e * np.clip(0.4 + 0.8 * m, 0, 1), np.clip(0.5 + n, 0, 1), e * np.clip(m, 0, 1), e], -1)


def lump(seed):
    x, y = cell(); w = fbm(256, 256, 4, 4, 4, seed)
    t = np.clip((0.55 - y) / 1.45, 0, 1); wide = 0.36 * np.sqrt(np.clip(1 - np.clip((y - 0.35) / 0.5, 0, 1) ** 2, 0, 1)) * (1 - t) ** 1.15 + 0.004
    f = 1 - np.abs(x + w * 0.35 * t) / np.maximum(wide * (1 + 0.5 * w), 1e-3)
    f = np.where((y > 0.86) | (y < -0.92), -1, f); c = smooth(0, 0.25, f)
    return np.stack([c, np.sqrt(np.clip(f, 0, 1)), np.clip(f, 0, 1) * (1 - 0.7 * t), np.clip(0.5 + w, 0, 1)], -1)


def marks():
    rows = [[splash(s, False) for s in (301, 312, 323, 334)], [splash(s, True) for s in (411, 422, 433, 444)], [burn(51), burn(62), blow(73), blow(88)], [flash(91, True), flash(97, False), torn(103), lump(109)]]
    return np.concatenate([np.concatenate(r, 1) for r in rows], 0)


def strand():
    h, w = 256, 1024
    s = sum(a * fbm(h, w, fy, fx, 3, sd, 0.55) for a, fy, fx, sd in ((0.5, 10, 2, 1), (0.35, 24, 3, 2), (0.3, 52, 5, 3)))
    s = np.clip(0.5 + s * 1.5, 0, 1)
    tears = np.clip(0.5 + 1.0 * fbm(h, w, 6, 6, 5, 11, 0.6), 0, 1); slow = np.clip(0.5 + 1.2 * fbm(h, w, 3, 3, 3, 21), 0, 1)
    hair = np.clip(fbm(h, w, 60, 5, 2, 31, 0.6, True) * 1.7 - 0.75, 0, 1)
    return np.stack([s, tears, slow, hair], -1)


def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(DST, exist_ok=True)
    want = [a for a in sys.argv[1:] if not a.startswith('-')] or ['floor', 'marks', 'strand', 'fire']
    for name in want:
        src = os.path.join(OUT, f'fx_{name}.png')
        if name != "fire" and "--encodeonly" not in sys.argv:
            Image.fromarray((np.clip(globals()[name](), 0, 1) * 255).round().astype(np.uint8), 'RGBA').save(src)
        if '--look' in sys.argv:
            continue
        dst = os.path.join(DST, f'{name}.ktx2')
        if name == 'floor':  # never seen finer than this (src/fx/art.ts, FLOOR_SIDE)
            a = np.asarray(Image.open(src)).astype(np.float32); half = src.replace('.png', '_512.png')
            Image.fromarray(((a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4).round().astype(np.uint8), 'RGBA').save(half); src = half
        p = subprocess.run([BASISU, '-ktx2', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5', '-ktx2_zstandard_level', '18', '-linear', '-mipmap', *(['-mip_clamp'] if name in ('marks', 'fire') else ['-mip_wrap'] if False else []), '-output_file', dst, src], capture_output=True, text=True)
        if p.returncode:
            sys.exit(p.stdout[-2000:] + p.stderr[-2000:])
        print(name, os.path.getsize(dst) // 1024, 'KB')


if __name__ == '__main__':
    main()
