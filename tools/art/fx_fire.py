"""The fire of the effects: one ball of burning gas let loose in a box, worked out as a fluid and photographed 64 times.

    nice python3 tools/art/fx_fire.py OUT.png        (about four minutes; tools/art/fx.py packs it)

8 x 8 pictures of 128 px, row by row in time. r how hot what one sees is, g how thick it is, b how much light from above
reaches it, a the same heat a good deal further inside (for the glow of soot). numpy and scipy only.
"""
import sys
import numpy as np
from scipy import fft
from scipy.ndimage import map_coordinates, gaussian_filter, zoom

N, H, FRAMES, SUB = 112, 128, 64, 2
rng = np.random.default_rng(7)


def noise(shape, cells, octaves, seed):
    r, out, amp = np.random.default_rng(seed), np.zeros(shape, np.float32), 1.0
    for o in range(octaves):
        c = cells << o
        g = r.standard_normal((c + 3, c + 3, c + 3)).astype(np.float32)
        out += amp * zoom(g, [s / (c + 3) * 1.001 for s in shape], order=3, mode='nearest', grid_mode=False)[:shape[0], :shape[1], :shape[2]]
        amp *= 0.55
    return out / np.abs(out).max()


# axes: x across the picture, y away from the eye, z up
shape = (N, N, H)
X, Y, Z = np.meshgrid(np.arange(N, dtype=np.float32), np.arange(N, dtype=np.float32), np.arange(H, dtype=np.float32), indexing='ij')
cx, cz = N / 2, H * 0.36
dx, dy, dz = X - cx, Y - cx, Z - cz
R = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3
lump = noise(shape, 4, 4, 3)
ball = np.zeros(shape, np.float32)
for i in range(7):  # seven lumps that go up one inside the other, so that it is torn from the start
    o = rng.normal(0, N * 0.035, 3); rad = N * rng.uniform(0.05, 0.085)
    ball = np.maximum(ball, np.clip(1.3 - np.sqrt((dx - o[0]) ** 2 + (dy - o[1]) ** 2 + (dz - o[2]) ** 2) / rad + lump * 0.9, 0, 1))
fuel = np.clip(noise(shape, 7, 3, 9) * 1.6 + 0.5, 0, 1)  # where it burns long, and where it is out at once
heat, dens = ball * 1.0, ball * 1.0
vel = np.zeros((3,) + shape, np.float32)
kx, ky, kz = np.meshgrid(fft.fftfreq(N) * 2 * np.pi, fft.fftfreq(N) * 2 * np.pi, fft.rfftfreq(H) * 2 * np.pi, indexing='ij')
k2 = (kx * kx + ky * ky + kz * kz).astype(np.float32); k2[0, 0, 0] = 1
curl_noise = [noise(shape, 5, 4, 20 + i) for i in range(3)]
grad = lambda f, a: (np.roll(f, -1, a) - np.roll(f, 1, a)) * 0.5
swirl = np.stack([grad(curl_noise[2], 1) - grad(curl_noise[1], 2), grad(curl_noise[0], 2) - grad(curl_noise[2], 0), grad(curl_noise[1], 0) - grad(curl_noise[0], 1)])
swirl /= np.abs(swirl).max()


def project(v, source):
    V = [fft.rfftn(c, workers=2) for c in v]
    div = 1j * (kx * V[0] + ky * V[1] + kz * V[2]) - fft.rfftn(source, workers=2)
    p = -div / k2
    p[0, 0, 0] = 0
    return np.stack([fft.irfftn(V[i] - 1j * k * p, s=shape, workers=2).astype(np.float32) for i, k in enumerate((kx, ky, kz))])


def advect(f, back, order=1):
    return map_coordinates(f, back, order=order, mode='constant', cval=0, prefilter=False).astype(np.float32)


def confine(v, strength):
    w = np.stack([grad(v[2], 1) - grad(v[1], 2), grad(v[0], 2) - grad(v[2], 0), grad(v[1], 0) - grad(v[0], 1)])
    m = np.sqrt((w * w).sum(0)) + 1e-6
    g = np.stack([grad(m, 0), grad(m, 1), grad(m, 2)]); g /= np.sqrt((g * g).sum(0)) + 1e-5
    return strength * np.stack([g[1] * w[2] - g[2] * w[1], g[2] * w[0] - g[0] * w[2], g[0] * w[1] - g[1] * w[0]])


sheet = np.zeros((8 * 128, 8 * 128, 4), np.float32)
for f in range(FRAMES):
    for s in range(SUB):
        t = f * SUB + s
        blow = 0.62 * np.exp(-t / 7.0)
        vel[2] += heat * 0.075 + 0.003 * np.minimum(dens, 1)
        vel += confine(vel, 0.5)
        if t < 40:
            vel += swirl * (1.5 if t < 10 else 0.4) * np.minimum(1, dens * 3)
        vel *= 0.985
        vel = project(vel, ball_now * blow if t else ball * blow)
        back = np.stack([X - vel[0], Y - vel[1], Z - vel[2]])
        heat, dens, fuel = advect(heat, back), advect(dens, back), advect(fuel, back)
        vel = np.stack([advect(c, back) for c in vel])
        # Burns down fastest where it is thin; soot stays.
        heat = np.maximum(heat - 0.002 - 0.017 * (1 - fuel) - 0.008 * (1 - np.clip(dens, 0, 1)), 0) * 0.9925
        dens *= 0.978 if t > 30 else 1.0; dens = np.maximum(dens - (0.0013 if t > 30 else 0), 0)
        ball_now = np.clip(heat * 1.4, 0, 1)
    # The picture: orthographic, from the front, a little absorption on the way.
    d = np.clip(dens - 0.02, 0, 2)
    step = 0.075
    through = np.exp(-np.cumsum(d, 1) * step * 1.0)
    first = np.concatenate([np.ones_like(through[:, :1]), through[:, :-1]], 1)
    take = first * (1 - np.exp(-d * step))
    above = np.exp(-np.cumsum(d[:, :, ::-1], 2)[:, :, ::-1] * 0.055)
    tone = np.clip(heat, 0, 1)
    alpha = take.sum(1)
    hot = (take * tone ** 1.2).sum(1) / np.maximum(alpha, 1e-3)
    light = (take * above).sum(1) / np.maximum(alpha, 1e-3)
    deep = (np.exp(-np.cumsum(d, 1) * step * 0.35) * d * step * tone).sum(1)
    img = np.stack([hot, alpha, light, np.clip(deep * 0.7, 0, 1)], -1)  # x, z
    img = np.transpose(img, (1, 0, 2))[::-1]
    # Square, the ball a little below the middle, nothing at the border.
    pad = (H - N) // 2
    sq = np.zeros((H, H, 4), np.float32); sq[:, pad:pad + N] = img
    a = np.linspace(-1, 1, H); far = np.hypot(a[:, None], a[None, :] * H / N); edge = np.clip((1 - far) / 0.24, 0, 1); edge = edge * edge * (3 - 2 * edge)  # round, and gone before the box ends
    sq[..., 1] *= edge; sq[..., 3] *= edge
    y, x = (f // 8) * 128, (f % 8) * 128
    sheet[y:y + 128, x:x + 128] = sq
    if f % 8 == 0:
        print(f, 'heat', float(heat.max()), 'alpha', float(alpha.max()), flush=True)
np.save(sys.argv[1].replace('.png', '.npy'), sheet)
from PIL import Image
Image.fromarray((np.clip(sheet, 0, 1) * 255).round().astype(np.uint8), 'RGBA').save(sys.argv[1])
