"""The abbey's walls and what is built of timber there, painted as tall fields of height: layers 12 to 17 (layout.ABBEY_LAYERS).

    python3 tools/art/textures.py --abbey wall_foot      one of them, to look at
    python3 tools/art/textures.py --abbey --encode       all ten of the abbey's into tex/abbey_*.ktx2

wall_foot, wall_foot2  the lower two metres of a wall, stone by stone: damp and green at the bottom, some stones gone, some patched with brick
wall_head              the two metres above them: soot, plaster that has come off in sheets
core                   what is inside a wall: rubble in lime, seen where one is broken off
timber                 a sheet of strips (TIMBER): planks, beams, end grain, iron bands, each with its own worn edges, so that a plain box looks sawn
carved                 a sheet of strips (CARVED): mouldings, a frieze, a line of letters, three memorial slabs

A course of stones runs through at every edge of a layer, and the stones that lie over its left and right edge are the same in all walls: so any
foot goes with any head, and any length of wall with any other. `heights()` gives the models the same relief that the pictures were lit from."""
import math
import os

import numpy as np
from textures import MX, MY, N, OUT, PX, TILE, U, UP, V, blur, cells, col, cracks, fbm, level01, mix, perlin, pick, pits, smooth, streaks, tint, warp

PI = math.pi

# ---- strips -------------------------------------------------------------------------------------------------
# Metres from the top of the layer. A strip runs along u and has no end; a model takes a length of it from anywhere.
TIMBER = dict(plank0=(0.00, 0.22), plank1=(0.22, 0.42), plank2=(0.42, 0.66), plank3=(0.66, 0.84), beam0=(0.84, 0.96), beam1=(0.96, 1.08), beam2=(1.08, 1.18), rail0=(1.18, 1.245), rail1=(1.245, 1.31),
              char=(1.31, 1.45), band0=(1.45, 1.51), band1=(1.51, 1.57), rope=(1.57, 1.61), end=(1.61, 1.81), sack=(1.81, 2.00))
CARVED = dict(frieze=(0.00, 0.30), string=(0.30, 0.46), plinth=(0.46, 0.72), letters=(0.72, 0.90), shaft=(0.90, 1.10), slabs=(1.10, 2.00))


def corners(rect, rng, j):
    x0, y0, x1, y1 = rect
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float) + rng.uniform(-j, j, (4, 2))


def lay_stones(rects, seed, gap=0.006, jitter=0.012, ragged=0.007, rnd=0.030, sag=0.0):
    """Every stone its own four-sided shape with rounded corners and a ragged edge. Returns the distance to its joint (m), its number, and
    where in it a point lies, -1 to 1. rects: x0, y0, x1, y1 in metres, y down, x may run over the edge; seeds: a number for each stone."""
    wx = ragged * fbm(12, 12, seed, 5, 0.60)
    wy = ragged * fbm(12, 12, seed + 5, 5, 0.60)
    if sag:
        wy = wy + sag * fbm(3, 1, seed + 8, 2) * np.sin(PI * V) ** 0.5
    X, Y = MX + wx, MY + wy
    dist, ids = np.full((N, N), -1.0, np.float32), np.zeros((N, N), np.int32)
    lx, ly = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    for i, (rect, s) in enumerate(rects):
        rng = np.random.default_rng(s)
        x0, y0, x1, y1 = rect
        w, h = x1 - x0, y1 - y0
        P = corners(rect, rng, min(jitter, 0.16 * min(w, h)))
        cx, cy = P.mean(0)
        for ox in (-TILE, 0, TILE):
            a, b = int((x0 + ox - 0.05) / PX), int((x1 + ox + 0.05) / PX) + 1
            a, b = max(a, 0), min(b, N)
            if a >= b:
                continue
            c, e = max(int((y0 - 0.05) / PX), 0), min(int((y1 + 0.05) / PX) + 1, N)
            q = (slice(c, e), slice(a, b))
            x, y = X[q] - ox, Y[q]
            d = None
            for k in range(4):
                p0, p1 = P[k], P[(k + 1) % 4]
                n = np.array([-(p1 - p0)[1], (p1 - p0)[0]])
                n = n / np.linalg.norm(n)
                di = (x - p0[0]) * n[0] + (y - p0[1]) * n[1]
                if d is None:
                    d = di
                else:                                       # a rounded corner
                    m = np.maximum(rnd - np.abs(d - di), 0) / rnd
                    d = np.minimum(d, di) - m * m * rnd * 0.25
            d = d - gap
            m = d > dist[q]
            for arr, val in ((dist, d), (lx, (x - cx) / (w / 2)), (ly, (y - cy) / (h / 2))):
                t = arr[q]
                t[m] = val[m]
                arr[q] = t
            t = ids[q]
            t[m] = i
            ids[q] = t
    return dist, ids, lx, ly


def courses(heads, common, seed, small=0.10):
    """Stones in uneven courses. heads: their heights from the top, 2 m in all. The one over the left and right edge comes out of `common`."""
    rc, r = np.random.default_rng(common), np.random.default_rng(seed)
    out, y = [], 0.0
    for c, h in enumerate(heads):
        a, b = rc.uniform(0.10, 0.34), rc.uniform(0.10, 0.34)
        s = int(rc.integers(1 << 30))
        out.append(((-a, y, b, y + h), s))
        x, end = b, TILE - a
        while x < end - 1e-6:
            w = h * r.choice([0.75, 1.0, 1.35, 1.7, 2.2, 2.7], p=[0.12, 0.2, 0.26, 0.22, 0.14, 0.06]) * r.uniform(0.9, 1.12)
            w = min(w, 0.95)
            if end - x - w < 0.10:
                w = end - x
            if w > 0.95:
                w = w / 2
            q = r.random()
            if q < small and h > 0.19 and w > 0.16:         # two thin ones in the place of one
                t = r.uniform(0.38, 0.62)
                out += [((x, y, x + w, y + h * t), int(r.integers(1 << 30))), ((x, y + h * t, x + w, y + h), int(r.integers(1 << 30)))]
            elif q < small * 1.7 and w > 0.34:              # a stone and a stack of chips beside it
                t = w - 0.10
                k = 3 if h > 0.2 else 2
                out.append(((x, y, x + t, y + h), int(r.integers(1 << 30))))
                out += [((x + t, y + h * i / k, x + w, y + h * (i + 1) / k), int(r.integers(1 << 30))) for i in range(k)]
            else:
                out.append(((x, y, x + w, y + h), int(r.integers(1 << 30))))
            x += w
        y += h
    return out


def seams(rects):
    return np.array([x0 < 0 for (x0, *_), _ in rects])


FOOT = [0.36, 0.30, 0.38, 0.27, 0.28, 0.41]       # from 2 m down to the floor: the lowest course is the largest
HEAD = [0.24, 0.32, 0.28, 0.38, 0.34, 0.44]


def wall(which, heads, common, seed, foot):
    rects = courses(heads, common, seed)
    n = len(rects)
    seam = seams(rects)
    dist, ids, lx, ly = lay_stones(rects, 500 + common, sag=0.022)
    rng = np.random.default_rng(seed + 3)
    size = np.array([(r[2] - r[0]) * (r[3] - r[1]) for r, _ in rects])
    side = lambda a: np.where(seam, 0, a)                    # the stones that every wall shares are plain ones
    common_r = np.random.default_rng(common + 99)
    # one number for each stone: how far it stands out, how it leans, what it is
    def each(lo, hi):
        v = rng.uniform(lo, hi, n)
        k = common_r.uniform(lo, hi, n)
        idx = np.cumsum(seam) - 1
        return np.where(seam, k[np.maximum(idx, 0)], v).astype(np.float32)
    out, leanx, leany, tone, hue, grit, cut = (each(*q) for q in ((-0.016, 0.018), (-0.010, 0.010), (-0.012, 0.007), (0, 1), (0, 1), (0, 1), (0, 1)))
    big, mid, fine = fbm(2, 2, seed + 11, 4), fbm(8, 8, common + 12, 6, 0.55), fbm(52, 52, common + 13, 4, 0.62)
    # chips knocked off the arrises
    bite = smooth(0.18, 0.62, fbm(15, 15, common + 14, 5, 0.6)) * 0.030
    e = dist - bite * smooth(0.055, 0.0, dist)
    body = smooth(-0.001, 0.010, e)
    face = 0.020 * (1 - np.exp(-np.maximum(e, 0) / 0.013)) + out[ids] + leanx[ids] * lx + leany[ids] * ly
    # a rough bed, a dressed one with the strokes of the chisel, one that has come off in leaves
    ang = (cut[ids] * 2.4 - 1.2)
    s = MX * np.cos(ang) + MY * np.sin(ang) + 0.010 * fbm(9, 9, common + 15, 4)
    dressed = smooth(0.52, 0.60, grit[ids]) * smooth(0.0, 0.3, fbm(4, 4, common + 16, 4) + 0.25)
    leaf = fbm(7, 9, common + 17, 6, 0.52)
    shed = sum(smooth(at, at + 0.03, leaf + 0.06 * fine) for at in (0.10, 0.26, 0.42)) * smooth(0.55, 0.40, grit[ids])
    face += mix(0.0075 * mid + 0.0020 * fine, 0.0022 * mid + 0.0012 * smooth(-0.2, 0.3, fbm(14, 14, common + 19, 4)) * (np.abs(((s / 0.021) % 1) * 2 - 1) - 0.5), dressed) - 0.0045 * shed
    face += pits(1700, common + 18, 0.002, 0.016, 0.008)
    # split where it stood
    lines = []
    for i in np.flatnonzero((size > 0.055) & ~seam & (rng.random(n) < (0.16 if foot else 0.09))):
        x0, y0, x1, y1 = rects[i][0]
        t = rng.uniform(0.25, 0.75)
        lines.append((x0 + (x1 - x0) * t, y0, x0 + (x1 - x0) * (t + rng.uniform(-0.25, 0.25)), y1))
    ck = cracks(lines, seed + 21, 0.0048, 0.055)
    # one long one through everything, where the wall has settled
    settle = cracks([(1.42, 0.0, 1.22, 0.9), (1.22, 0.9, 1.05, 1.5)], seed + 22, 0.0060, 0.10) if which == 1 else np.zeros((N, N), np.float32)
    ck = np.maximum(ck, settle)
    face -= 0.016 * ck
    # the joint: lime that has mostly gone
    lime = fbm(10, 10, common + 23, 5, 0.6)
    joint = -0.020 - 0.022 * smooth(-0.10, 0.35, lime) + 0.004 * fbm(40, 40, common + 24, 3)
    h = mix(joint, face, body)
    # stones that are not there: a hole, and what the middle of the wall is made of
    gone = side((rng.random(n) < (0.060 if which else 0.035)) & (size < 0.11) & (size > 0.02)).astype(bool)
    if which == 1:                                           # a whole patch of the skin has come away
        for i, (r, _) in enumerate(rects):
            cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            if ((cx - 0.92) / 0.42) ** 2 + ((cy - 0.80) / 0.30) ** 2 < 1 and not seam[i] and rng.random() < 0.8:
                gone[i] = True
    hole = gone[ids] * smooth(-0.006, 0.010, dist + 0.006)
    rub, rc, rr = rubble(seed + 31)
    h = mix(h, -0.105 + rub * 0.9, hole)
    # mended with brick, some time
    patch = np.zeros((N, N), np.float32)
    if which == 0:
        patch = gone_patch(rects, ids, dist, seam, (1.35, 1.02, 0.30, 0.17), rng)
    bd, bi, bx, by = small_bricks(seed + 41)
    bh = smooth(0.0, 0.006, bd) * (0.012 + 0.005 * pick(bi, 400, 5, -1, 1)) - 0.012 + 0.002 * fine
    h = mix(h, bh - 0.004, patch)

    # ---- colour
    grey, warm, ochre, dark = col(0.092, 0.095, 0.104), col(0.128, 0.116, 0.098), col(0.150, 0.114, 0.074), col(0.050, 0.051, 0.057)
    q = hue[ids][..., None]
    c = np.where(q < 0.42, grey, np.where(q < 0.76, warm, np.where(q < 0.88, ochre, dark))) * (0.62 + 0.80 * tone[ids])[..., None]
    c = c * (1 + 0.50 * mid + 0.24 * fine + 0.10 * perlin(220, 220, 9))[..., None]
    c = tint(c, (col(0.205, 0.190, 0.160), smooth(0.05, 0.6, shed / 3) * 0.35), (col(0.050, 0.044, 0.040), smooth(0.0, 0.5, fbm(5, 5, common + 25, 6, 0.6)) * 0.45))
    limec = col(0.185, 0.168, 0.138) * (0.75 + 0.5 * lime[..., None])
    c = mix(c, limec, ((1 - body) * smooth(0.42, -0.10, lime) * 0.9)[..., None])
    c = mix(c, rc * 0.62, hole[..., None])
    bc = np.where((pick(bi, 400, 6) > 0.6)[..., None], col(0.150, 0.056, 0.032), col(0.105, 0.046, 0.034)) * (0.7 + 0.6 * pick(bi, 400, 7))[..., None] * (1 + 0.4 * fine[..., None])
    bc = mix(bc, limec * 0.9, (1 - smooth(0.0, 0.006, bd))[..., None])
    c = mix(c, bc, patch[..., None])
    rgh = 0.84 + 0.06 * mid + 0.05 * fine - 0.12 * dressed

    # ---- plaster: what is left of it, thick, with a broken edge, and a red line somebody once ruled round every painted block
    if foot:
        lay = fbm(2, 3, seed + 51, 6, 0.55) + 0.42 * smooth(1.25, 0.25, MY) - 0.40 * (which == 0)
    else:
        lay = fbm(2, 2, seed + 51, 6, 0.55) - 0.30 * smooth(0.55, 0.0, MY) + 0.10 * np.sin(PI * V)
    free = smooth(0.22, 0.46, np.minimum(MX, TILE - MX) + 0.16 * fbm(5, 7, seed + 59, 5, 0.6) - 0.02) * (np.minimum(MX, TILE - MX) > 0.22)
    lay = lay - 0.75 * (1 - free)
    pl = smooth(0.235, 0.255, lay + 0.02 * fine)
    ph = 0.026 + 0.0030 * fbm(6, 6, seed + 52, 5) + 0.0007 * fine
    web = np.abs(fbm(5, 5, seed + 53, 4, 0.5, *warp(0.10, 5, seed + 54, 4)))
    craze = (1 - smooth(0.004, 0.014, web)) * smooth(-0.1, 0.3, fbm(4, 4, seed + 55, 3))
    ph = ph - 0.007 * craze - 0.006 * smooth(0.30, 0.25, lay)
    h = np.where(pl > 0, mix(h, np.maximum(h, ph), pl), h)
    pc = tint(col(0.225, 0.205, 0.172), (col(0.120, 0.104, 0.082), smooth(-0.2, 0.5, fbm(3, 3, seed + 56, 6, 0.6)) * 0.8), (col(0.290, 0.272, 0.238), smooth(0.1, 0.5, fbm(6, 6, seed + 57, 5)) * 0.5),
              (col(0.040, 0.034, 0.028), craze * 0.8))
    ry = np.minimum(np.abs(((MY + 0.004 * mid) % 0.40) - 0.20), 9)
    rx = np.abs(((MX + 0.30 * (np.floor(MY / 0.40 - 0.5) % 2) + 0.004 * mid) % 0.66) - 0.33)
    ruled = (1 - smooth(0.0040, 0.0075, np.minimum(np.abs(ry), np.where(True, rx, 9)))) * smooth(-0.05, 0.25, fbm(9, 9, seed + 58, 4))
    pc = tint(pc, (col(0.150, 0.036, 0.022), ruled * 0.75))
    c = mix(c, pc, pl[..., None])
    rgh = mix(rgh, 0.80 + 0.06 * mid, pl)

    # ---- what the years have put on it
    cav = np.clip((blur(h, 0.022) - h) / 0.010, 0, 1)
    high = np.clip((h - blur(h, 0.030)) / 0.0075, 0, 1)
    c = tint(c, (col(0.235, 0.222, 0.198), high * 0.55 * (1 - pl)), (col(0.018, 0.016, 0.015), cav * 0.68))
    run = streaks(np.clip(cav * 1.2 - 0.25, 0, 1) * smooth(0.0, 0.5, fbm(10, 4, seed + 61, 3)), 0.30, 0.6, seed + 62)
    c = tint(c, (col(0.026, 0.024, 0.024), run * 0.50))
    if foot:
        up = UP + 0.16 * fbm(4, 2, seed_free(common, 63), 5, 0.6)
        damp = smooth(0.62, 0.10, up)
        tide = np.exp(-((up - 0.66) / 0.045) ** 2) * smooth(-0.2, 0.4, fbm(7, 7, common + 64, 4))
        green = smooth(0.42, 0.02, up) * smooth(-0.35, 0.25, fbm(9, 9, common + 65, 5) + 0.6 * cav)
        c = tint(c * (1 - 0.52 * damp)[..., None], (col(0.230, 0.224, 0.205), tide * 0.34), (col(0.034, 0.044, 0.020), green * 0.72))
        moss = smooth(0.10, 0.40, fbm(11, 11, common + 66, 5, 0.6) + 0.85 * cav - 0.30 - 0.9 * smooth(0.0, 0.9, up))
        h = h + moss * (0.008 + 0.006 * fbm(60, 60, 67, 3))
        c = tint(c, (col(0.040, 0.058, 0.018) , moss * 0.88))
        rgh = mix(mix(rgh, 0.50, damp * 0.7), 0.95, moss)
    else:
        smoke = smooth(1.5, 0.1, MY + 0.35 * fbm(3, 2, common + 68, 5))
        c = tint(c, (col(0.020, 0.018, 0.017), smoke * 0.66))
    c = np.clip(c, 0.006, 0.42)
    return c, h, np.clip(rgh, 0.3, 1), level01(h), None


def seed_free(common, k):
    return common + k


def gone_patch(rects, ids, dist, seam, zone, rng):
    x, y, a, b = zone
    k = np.array([(((r[0] + r[2]) / 2 - x) / a) ** 2 + (((r[1] + r[3]) / 2 - y) / b) ** 2 < 1 for r, _ in rects]) & ~seam
    return blur((k[ids]).astype(np.float32), 0.006) * 1.0


def small_bricks(seed):
    """Bricks a hand long, for mending with."""
    r = np.random.default_rng(seed)
    X, Y = MX + 0.003 * fbm(20, 20, seed, 4), MY + 0.004 * fbm(14, 14, seed + 1, 4)
    H, W = 2 / 30, 0.2
    j = np.floor(Y / H).astype(int)
    x = X + (j % 2) * W / 2
    i = np.floor(x / W).astype(int)
    d = np.minimum(np.minimum(x - i * W, (i + 1) * W - x), np.minimum(Y - j * H, (j + 1) * H - Y)) - 0.006
    return d.astype(np.float32), ((j * 11 + i) % 400), 0, 0


def rubble(seed, n=520):
    """Stones of every size thrown into lime. Height about -0.03 to 0.03, colour, roughness."""
    wu, wv = warp(0.030, 8, seed, 4)
    h, c = 0.006 * fbm(12, 12, seed + 1, 5) - 0.020, None
    fine = fbm(60, 60, seed + 2, 3, 0.65)
    limec = tint(col(0.150, 0.136, 0.112), (col(0.080, 0.070, 0.056), smooth(-0.2, 0.4, fbm(5, 5, seed + 3, 5)) * 0.8))
    c = limec * (1 + 0.35 * fine)[..., None]
    for k, (m, rad, tall) in enumerate(((n * 5, 0.018, 0.010), (n, 0.042, 0.024), (n // 5, 0.100, 0.046))):
        d, i, p = cells(m, seed + 10 + k, 2, wu, wv)
        idx = i[..., 0]
        edge = (d[..., 1] - d[..., 0]) * TILE
        size = pick(idx, m, seed + 20 + k, 0.45, 1.0)
        near = d[..., 0] * TILE / (rad * 1.25 * size)
        on = smooth(0.0, rad * 0.16, edge - rad * 0.10) * smooth(1.05, 0.90, near)
        # broken faces: three planes to a stone
        dx, dy = (U - p[idx, 0] + 0.5) % 1 - 0.5, (V - p[idx, 1] + 0.5) % 1 - 0.5
        a = pick(idx, m, seed + 30 + k, 0, 6.28)
        f = np.minimum((dx * np.cos(a) + dy * np.sin(a)), (dx * np.cos(a + 2.3) + dy * np.sin(a + 2.3)) * 0.8) * TILE
        z = tall * (0.40 + 0.6 * size) + 0.55 * f + 0.05 * rad * fine
        h = mix(h, np.maximum(h, z - 0.012), on)
        t = pick(idx, m, seed + 40 + k)[..., None]
        sc = np.where(t < 0.5, col(0.092, 0.092, 0.098), np.where(t < 0.85, col(0.125, 0.110, 0.088), col(0.052, 0.052, 0.058))) * (0.6 + 0.9 * pick(idx, m, seed + 50 + k))[..., None]
        c = mix(c, sc * (1 + 0.30 * fine)[..., None], on[..., None])
    return h.astype(np.float32), c.astype(np.float32), 0.88


def wall_foot():
    return wall(0, FOOT, 600, 610, True)


def wall_foot2():
    return wall(1, FOOT, 600, 640, True)


def wall_head():
    return wall(2, HEAD, 700, 710, False)


def core():
    """The middle of a wall where it is broken off, seen from above."""
    h, c, r = rubble(801, 420)
    fine = fbm(60, 60, 802, 3, 0.65)
    cav = np.clip((blur(h, 0.025) - h) / 0.014, 0, 1)
    high = np.clip((h - blur(h, 0.035)) / 0.012, 0, 1)
    dust = smooth(0.0, 0.5, fbm(4, 4, 803, 5) + 0.5 * cav)
    moss = smooth(0.18, 0.45, fbm(5, 5, 804, 6, 0.6) + 0.35 * cav)
    h = h + moss * 0.010 * (1 + fbm(50, 50, 805, 3))
    c = tint(c, (col(0.215, 0.200, 0.176), high * 0.45), (col(0.060, 0.052, 0.042), dust * 0.45), (col(0.012, 0.011, 0.010), cav * 0.85), (col(0.036, 0.048, 0.018), moss * 0.62))
    return np.clip(c * 1.65, 0, 0.42), h, np.clip(0.86 + 0.08 * fine, 0.4, 1), level01(h), None


# ---- timber ---------------------------------------------------------------------------------------------------

def oak(seed, stretch=1.0):
    """Endless oak, grain along u, the same light as `wood` but coarser: rings that can be read from the camera."""
    wu, wv = U + 0.03 * fbm(2, 5, seed, 3), V + 0.012 * fbm(3, 6, seed + 1, 4)
    rng = np.random.default_rng(seed + 2)
    kn = np.zeros((N, N), np.float32)
    for _ in range(16):
        cx, cy, r = rng.random(), rng.random() * 0.8, 0.006 + 0.008 * rng.random()
        dx, dy = (U - cx + 0.5) % 1 - 0.5, V - cy
        g = np.exp(-((dx / (r * 4)) ** 2 + (dy / (r * 1.8)) ** 2))
        wv = wv + g * np.sign(dy) * r * 0.9 * (1 - np.exp(-(dy / r) ** 2))
        kn = np.maximum(kn, np.exp(-((dx / (r * 1.2)) ** 2 + (dy / (r * 0.8)) ** 2)))
    ring = fbm(1, 34, seed + 3, 3, 0.55, wu, wv)
    fibre = fbm(6, 150, seed + 4, 2, 0.6, wu, wv)
    check = smooth(0.38, 0.55, fbm(4, 52, seed + 5, 2, 0.5, wu, wv)) * smooth(-0.05, 0.30, fbm(4, 9, seed + 6, 3))
    return ring, fibre, check, kn


def timber():
    ring, fibre, check, kn = oak(821)
    big, mid, fine = fbm(3, 2, 822, 4), fbm(9, 14, 823, 5), fbm(70, 70, 824, 3)
    h = 0.0034 * ring + 0.0016 * fibre - 0.0110 * check + 0.0030 * mid - 0.003 * kn
    c = tint(col(0.082, 0.050, 0.029), (col(0.150, 0.098, 0.056), smooth(-0.15, 0.45, ring) * 0.75), (col(0.036, 0.021, 0.012), smooth(0.0, 0.5, -ring) * 0.6), (col(0.135, 0.122, 0.104), smooth(0.05, 0.45, big + 0.5 * mid) * 0.55),
             (col(0.020, 0.012, 0.007), kn * 0.85))
    c = c * (1 + 0.22 * fibre + 0.12 * fine)[..., None]
    r = 0.74 + 0.08 * mid
    rng = np.random.default_rng(825)
    worn = np.zeros((N, N), np.float32)
    lean = 0
    for k, (name, (y0, y1)) in enumerate(TIMBER.items()):
        m = (MY >= y0) & (MY < y1)
        w = y1 - y0
        t = np.minimum(MY - y0, y1 - MY)                      # metres from the strip's edge
        if name.startswith(('plank', 'beam', 'rail', 'char')):
            wob = 0.004 * fbm(8, 2, 830 + k, 5, 0.6) + 0.010 * smooth(0.25, 0.6, fbm(11, 2, 850 + k, 4)) + (0.004 if name != 'rail' else 0)
            e = t - np.maximum(wob, 0.0)
            arr = smooth(0.0, 0.014, e)
            prof = -0.012 * (1 - arr)
            cup = ((MY - (y0 + y1) / 2) / (w / 2)) ** 2 * rng.uniform(-0.003, 0.003)
            tone = rng.uniform(0.72, 1.25)
            h = np.where(m, h + prof + cup, h)
            worn = np.where(m, np.exp(-((e - 0.007) / 0.006) ** 2), worn)
            c = np.where(m[..., None], c * tone * np.array([1, rng.uniform(0.95, 1.05), rng.uniform(0.9, 1.12)], np.float32), c)
            if name.startswith('plank'):                      # nails, two and two, with the black they bleed
                for x in np.arange(rng.uniform(0.05, 0.3), 2, 0.52):
                    for y in (y0 + w * 0.24, y0 + w * 0.76):
                        dx, dy = (MX - x + 1) % 2 - 1, MY - y
                        d = np.hypot(dx, dy)
                        nail = smooth(0.0085, 0.0065, d)
                        h = np.where(nail > 0, mix(h, h * 0.4 + 0.004, nail), h)
                        c = c * (1 - 0.75 * nail - 0.55 * np.exp(-(np.abs(dy) / 0.007) - np.abs(dx) / 0.05) * (1 - nail))[..., None]
            if name == 'char':
                d, i, _ = cells(2600, 861, 2, U, V)
                blk = smooth(0.0, 0.0045, d[..., 1] - d[..., 0])
                ch = 0.010 * blk * (0.6 + 0.4 * pick(i[..., 0], 2600, 862)) - 0.008
                h = np.where(m, h * 0.3 + prof + ch, h)
                cc = tint(col(0.014, 0.013, 0.013), (col(0.060, 0.056, 0.054), blk * smooth(0.2, 0.6, fine + 0.4) * 0.5))
                c = np.where(m[..., None], cc, c)
        elif name.startswith('band'):                         # hammered iron with heads of nails, rust along its edges
            wob = 0.002 * fbm(10, 3, 870 + k, 4)
            e = t - 0.004 - np.maximum(wob, 0)
            on = smooth(0.0, 0.004, e)
            hh = -0.012 + on * (0.012 + 0.0015 * fbm(26, 26, 871 + k, 3))
            x0 = 0.05 if name == 'band0' else 0.10
            dx = np.abs((MX - x0) % 0.20 - 0.10)
            d = np.hypot(dx - 0.0, MY - (y0 + y1) / 2)
            head = np.sqrt(np.clip(1 - (d / 0.013) ** 2, 0, 1))
            hh = hh + 0.009 * head
            rust = smooth(-0.1, 0.5, fbm(9, 9, 872 + k, 6, 0.6) + 0.5 * np.exp(-e / 0.006))
            ic = tint(col(0.060, 0.060, 0.066), (col(0.115, 0.050, 0.022), rust * 0.8), (col(0.170, 0.168, 0.172), np.clip(head * 0.6 + np.exp(-((e - 0.005) / 0.003) ** 2) * 0.4, 0, 1) * 0.6), (col(0.012, 0.010, 0.010), (1 - on)))
            h, c = np.where(m, hh, h), np.where(m[..., None], ic, c)
            r = np.where(m, mix(0.46, 0.85, rust), r)
        elif name == 'rope':
            q = (MY - y0) / w * 2 - 1
            tw = np.sin((MX / 0.040 + q * 0.55) * 2 * PI * 1.0)
            hh = 0.014 * np.sqrt(np.clip(1 - q * q, 0, 1)) + 0.0045 * tw * np.sqrt(np.clip(1 - q * q, 0, 1)) - 0.010
            rc = col(0.165, 0.128, 0.078) * (0.55 + 0.45 * smooth(-0.8, 0.4, tw))[..., None] * (1 + 0.3 * fine[..., None])
            h, c = np.where(m, hh, h), np.where(m[..., None], rc, c)
            r = np.where(m, 0.92, r)
        elif name == 'end':                                   # sawn ends, ten side by side: rings round a middle that is not in it, and cracks out of it
            i = np.floor(MX / 0.2).astype(int)
            x = MX - (i + 0.5) * 0.2
            y = MY - (y0 + y1) / 2
            px, py = pick(i % 10, 10, 881, -0.05, 0.05), pick(i % 10, 10, 882, -0.05, 0.05)
            rr = np.hypot(x - px, y - py) * (1 + 0.05 * mid) + 0.002 * fine
            an = np.arctan2(y - py, x - px)
            rg = np.sin(rr * 2 * PI / 0.0105)
            star = smooth(0.86, 0.97, np.cos(an * 3 + pick(i % 10, 10, 883, 0, 6) + 3 * mid * 0.4)) * smooth(0.0, 0.03, rr) * smooth(0.10, 0.02, rr)
            e = np.minimum(0.1 - np.abs(x), t)
            hh = 0.0018 * rg - 0.010 * star - 0.012 * (1 - smooth(0.0, 0.010, e + 0.003 * fine)) + 0.002 * mid
            ec = tint(col(0.110, 0.078, 0.048), (col(0.050, 0.032, 0.020), smooth(-0.2, 0.8, rg) * 0.6), (col(0.010, 0.007, 0.005), star * 0.95), (col(0.150, 0.125, 0.095), smooth(0.1, 0.5, mid) * 0.5)) * (0.65 + 0.6 * pick(i % 10, 10, 884))[..., None]
            h, c = np.where(m, hh, h), np.where(m[..., None], ec, c)
            r = np.where(m, 0.88, r)
        elif name == 'sack':
            wx, wy = np.sin(MX * 2 * PI / 0.0125), np.sin(MY * 2 * PI / 0.0125)
            fold = fbm(6, 9, 891, 4)
            hh = 0.0016 * wx * wy + 0.012 * fold
            sc = tint(col(0.150, 0.122, 0.082), (col(0.075, 0.058, 0.038), smooth(-0.1, 0.4, fbm(6, 8, 892, 5)) * 0.8), (col(0.24, 0.17, 0.085), smooth(0.25, 0.5, fbm(5, 7, 893, 4)) * 0.6)) * (0.8 + 0.25 * wx * wy + 0.5 * fold)[..., None]
            h, c = np.where(m, hh, h), np.where(m[..., None], sc, c)
            r = np.where(m, 0.93, r)
    cav = np.clip((blur(h, 0.010) - h) / 0.004, 0, 1)
    c = tint(c, (col(0.230, 0.175, 0.112), np.clip(worn, 0, 1) * smooth(-0.35, 0.35, mid) * 0.60), (col(0.009, 0.006, 0.005), np.clip(cav * 0.8 + check * (MY < 1.31), 0, 1) * 0.88))
    # wax that dripped on what the wax makers worked at
    d, i, _ = cells(260, 896, 1, *warp(0.012, 14, 897, 3))
    size = (0.004 + 0.016 * np.random.default_rng(898).random(260) ** 3)[i] * (np.random.default_rng(899).random(260) < 0.5)[i]
    dome = np.sqrt(np.clip(1 - (d * TILE / np.maximum(size, 1e-4)) ** 2, 0, 1)) * (MY < 0.84)
    h = h + dome * 0.006
    c = tint(c, (col(0.330, 0.250, 0.135), smooth(0.05, 0.4, dome) * 0.85))
    r = mix(r, 0.38, smooth(0.05, 0.4, dome))
    return np.clip(c * 1.4, 0.005, 0.45), h, np.clip(r, 0.25, 1), level01(h), None


# ---- carved stone ---------------------------------------------------------------------------------------------------

# Our own letters: strokes on a grid of 4 by 6, y down. Cut with a chisel, so every stroke is a wedge.
GLYPHS = {
    'A': [(0, 6, 2, 0), (2, 0, 4, 6), (0.9, 4, 3.1, 4)], 'B': [(0, 0, 0, 6), (0, 0, 2.6, 0.6), (2.6, 0.6, 2.6, 2.4), (2.6, 2.4, 0, 3), (0, 3, 3.2, 3.6), (3.2, 3.6, 3.2, 5.4), (3.2, 5.4, 0, 6)],
    'C': [(3.6, 0.8, 1.6, 0), (1.6, 0, 0, 2), (0, 2, 0, 4), (0, 4, 1.6, 6), (1.6, 6, 3.6, 5.2)], 'D': [(0, 0, 0, 6), (0, 0, 2.6, 0.8), (2.6, 0.8, 3.6, 3), (3.6, 3, 2.6, 5.2), (2.6, 5.2, 0, 6)],
    'E': [(0, 0, 0, 6), (0, 0, 3, 0), (0, 3, 2.4, 3), (0, 6, 3, 6)], 'F': [(0, 0, 0, 6), (0, 0, 3, 0), (0, 3, 2.4, 3)], 'G': [(3.6, 0.8, 1.6, 0), (1.6, 0, 0, 2), (0, 2, 0, 4), (0, 4, 1.6, 6), (1.6, 6, 3.6, 5), (3.6, 5, 3.6, 3.3), (3.6, 3.3, 2.2, 3.3)],
    'H': [(0, 0, 0, 6), (3.4, 0, 3.4, 6), (0, 3, 3.4, 3)], 'I': [(0, 0, 0, 6)], 'K': [(0, 0, 0, 6), (3.2, 0, 0, 3.2), (0.8, 2.6, 3.4, 6)], 'L': [(0, 0, 0, 6), (0, 6, 3, 6)],
    'M': [(0, 6, 0.4, 0), (0.4, 0, 2.2, 4), (2.2, 4, 4, 0), (4, 0, 4.4, 6)], 'N': [(0, 6, 0, 0), (0, 0, 3.4, 6), (3.4, 6, 3.4, 0)], 'O': [(1.8, 0, 0, 2), (0, 2, 0, 4), (0, 4, 1.8, 6), (1.8, 6, 3.6, 4), (3.6, 4, 3.6, 2), (3.6, 2, 1.8, 0)],
    'P': [(0, 0, 0, 6), (0, 0, 2.8, 0.7), (2.8, 0.7, 2.8, 2.7), (2.8, 2.7, 0, 3.3)], 'R': [(0, 0, 0, 6), (0, 0, 2.8, 0.7), (2.8, 0.7, 2.8, 2.5), (2.8, 2.5, 0, 3), (1, 3, 3.4, 6)],
    'S': [(3, 0.7, 1.4, 0), (1.4, 0, 0, 1.4), (0, 1.4, 3, 4.4), (3, 4.4, 1.6, 6), (1.6, 6, 0, 5.2)], 'T': [(0, 0, 3.6, 0), (1.8, 0, 1.8, 6)], 'U': [(0, 0, 0, 4.4), (0, 4.4, 1.7, 6), (1.7, 6, 3.4, 4.4), (3.4, 4.4, 3.4, 0)],
    'V': [(0, 0, 1.8, 6), (1.8, 6, 3.6, 0)], 'W': [(0, 0, 1, 6), (1, 6, 2.3, 1.5), (2.3, 1.5, 3.6, 6), (3.6, 6, 4.6, 0)], 'Y': [(0, 0, 1.8, 3), (3.6, 0, 1.8, 3), (1.8, 3, 1.8, 6)], '.': [(0.2, 3, 0.7, 3)]}
WIDTH = {'I': 0.4, 'M': 4.4, 'W': 4.6, ' ': 2.0, '.': 0.8}


def letters(text, x, y, tall, width=0.0072, spread=None):
    """How deep each point is cut, 0 to 1. With `spread` the line is drawn out to that length."""
    s = tall / 6
    gap = 1.5
    if spread:
        w0 = sum(WIDTH.get(ch, 3.5) for ch in text)
        gap = (spread / s - w0) / len(text)
    out = np.zeros((N, N), np.float32)
    for ch in text:
        w = WIDTH.get(ch, 3.5)
        for x0, y0, x1, y1 in GLYPHS.get(ch, []):
            a, b = np.array([x + x0 * s, y + y0 * s]), np.array([x + x1 * s, y + y1 * s])
            c0, c1 = int((min(a[0], b[0]) - 0.02) / PX), int((max(a[0], b[0]) + 0.02) / PX) + 1
            r0, r1 = int((min(a[1], b[1]) - 0.02) / PX), int((max(a[1], b[1]) + 0.02) / PX) + 1
            q = np.ix_(np.arange(r0, r1) % N, np.arange(c0, c1) % N)
            X, Y = (np.arange(c0, c1) + 0.5) * PX, (np.arange(r0, r1) + 0.5) * PX
            X, Y = np.meshgrid(X, Y)
            e = b - a
            t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1]) / max(e @ e, 1e-9), 0, 1)
            d = np.hypot(X - a[0] - t * e[0], Y - a[1] - t * e[1])
            out[q] = np.maximum(out[q], np.clip(1 - d / width, 0, 1))
        x += (w + gap) * s
    return out


def bump(x, y, a, b, k=2.0):
    """A cushion: 1 in the middle, 0 at its rim."""
    return np.clip(1 - (np.abs(x / a) ** k + np.abs(y / b) ** k), 0, 1) ** 0.5


def carved():
    big, mid, fine = fbm(2, 2, 901, 4), fbm(8, 8, 902, 6, 0.55), fbm(56, 56, 903, 4, 0.62)
    h = np.zeros((N, N), np.float32)
    gold = np.zeros((N, N), np.float32)
    s = {k: ((MY - a) / (b - a), (MY >= a) & (MY < b), b - a) for k, (a, b) in CARVED.items()}
    # the frieze: little arches, and in each a candle that burns or one that has been put out; between them the snuffer hangs
    q, m, w = s['frieze']
    P = 0.25
    i = np.floor(MX / P).astype(int)
    x, y = (MX % P) - P / 2, MY - CARVED['frieze'][0]
    f = np.where((y < 0.030) | (y > 0.272), 0.030 * np.minimum(1, np.minimum(y, 0.30 - y) / 0.012), 0.0)
    arch = 0.088 - np.where(y < 0.135, np.maximum(0, (0.135 - y)) ** 1.6 * 1.55, 0)
    inside = arch - np.abs(x)
    f = np.maximum(f, np.where(inside < 0, 0.022, 0) * smooth(0.0, -0.006, inside))
    f = np.maximum(f, 0.028 * np.exp(-((inside + 0.010) / 0.0065) ** 2))
    cndl = 0.024 * bump(x, y - 0.215, 0.026, 0.070, 6) + 0.012 * bump(x, y - 0.262, 0.050, 0.014)
    flame = 0.020 * bump(x + 0.004 * np.sin(y * 90), y - 0.115, 0.014, 0.032)
    cap = 0.026 * np.clip(1 - np.abs(x) / np.maximum(0.004 + (y - 0.075) * 0.55, 1e-3), 0, 1) ** 0.5 * (y > 0.075) * (y < 0.142)
    f = np.maximum(f, np.where(i % 4 == 1, np.maximum(cndl, cap), np.maximum(cndl, flame)))
    h = np.where(m, f, h)
    # a string course: hollow under, roll over
    q, m, w = s['string']
    pr = np.interp(q, [0, 0.10, 0.22, 0.34, 0.46, 0.60, 0.74, 0.88, 1.0], [0.0, 0.030, 0.040, 0.030, 0.010, 0.006, 0.020, 0.024, 0.0])
    h = np.where(m, pr, h)
    # a plinth: a slope that sheds the wet, a roll, a plain face
    q, m, w = s['plinth']
    pr = np.interp(q, [0, 0.30, 0.38, 0.46, 0.54, 0.60, 1.0], [0.0, 0.030, 0.046, 0.046, 0.030, 0.022, 0.024])
    jnt = np.abs((MX + 0.21) % 0.5 - 0.25)
    pr = pr - 0.020 * (1 - smooth(0.002, 0.007, jnt))
    h = np.where(m, pr, h)
    # a line of letters between two fillets
    q, m, w = s['letters']
    y0 = CARVED['letters'][0]
    word = letters('SIT WITH THEM . SAY THE NAME . LET IT GO . ', 0.02, y0 + 0.047, 0.082, 0.0080, 2.0)
    f = np.where(np.minimum(q, 1 - q) < 0.13, 0.016, 0.004) - 0.013 * word
    h = np.where(m, f, h)
    # a drum of a shaft, joint every half metre
    q, m, w = s['shaft']
    jnt = np.abs((MX + 0.10) % 0.5 - 0.25)
    h = np.where(m, 0.010 - 0.018 * (1 - smooth(0.002, 0.008, jnt)), h)
    # three slabs: whoever it was is in the middle, the name under it has been scraped off
    q, m, w = s['slabs']
    y = MY - CARVED['slabs'][0]
    j = np.clip(np.floor(MX / (2 / 3)), 0, 2).astype(int)
    x = MX - (j + 0.5) * 2 / 3
    ed = np.minimum(1 / 3 - np.abs(x), np.minimum(y, 0.9 - y))
    f = 0.024 * smooth(0.004, 0.016, ed) - 0.012 * smooth(0.045, 0.053, ed)
    hd = 0.245 - np.where(y < 0.29, np.maximum(0, 0.29 - y) ** 1.7 * 1.9, 0) - np.abs(x)
    f = np.where((ed > 0.053) & (y < 0.62), 0.012 + 0.010 * (smooth(0.0, -0.008, hd)) - 0.012 * smooth(0.0, 0.010, hd), f)
    X, Y = np.abs(x), y
    # a sitter with a hood, hands in the lap, a candle before her
    hood = 0.050 * bump(x, Y - 0.235, 0.064, 0.082) - 0.030 * bump(x, Y - 0.248, 0.034, 0.050)
    torso = 0.044 * bump(x, Y - 0.430, 0.100 + 0.12 * (Y - 0.30), 0.160, 2.6) + 0.006 * np.sin(x * 130 + 8 * np.sin(Y * 11)) * bump(x, Y - 0.45, 0.12, 0.15)
    hands = 0.052 * bump(X - 0.020, Y - 0.440, 0.030, 0.018)
    sitter = np.maximum(np.maximum(hood, torso), np.maximum(hands, 0.050 * bump(x, Y - 0.545, 0.018, 0.060, 5)))
    # the bird that would not stop singing, on a snuffer
    bx, by = x + 0.01, Y - 0.27
    ca, sa = math.cos(0.5), math.sin(0.5)
    ux, uy = bx * ca + by * sa, -bx * sa + by * ca
    bird = np.maximum(0.050 * bump(ux, uy, 0.094, 0.050), 0.046 * bump(bx + 0.080, by + 0.062, 0.034, 0.032))
    bird = np.maximum(bird, 0.036 * bump(ux - 0.125, uy + 0.004, 0.066, 0.017)) + 0.006 * np.sin(ux * 190) * bump(ux - 0.02, uy + 0.01, 0.06, 0.03)
    bird = np.maximum(bird, 0.030 * np.clip(1 + (bx + 0.108) / 0.022, 0, 1) * bump(bx + 0.113, by + 0.060, 0.022, 0.009))
    pole = 0.026 * bump(x, Y - 0.47, 0.011, 0.14, 6)
    bell = 0.040 * np.clip(1 - np.abs(x) / np.maximum((Y - 0.325) * 0.75, 1e-3), 0, 1) ** 0.5 * (Y > 0.335) * (Y < 0.415)
    linnet = np.maximum(np.maximum(bird, pole), bell)
    # two hands round a flame
    hx = X - 0.075 + 0.30 * (Y - 0.36) * (Y > 0.30)
    palm = 0.044 * bump(hx, Y - 0.40, 0.042, 0.130, 2.4) * (Y < 0.56)
    fing = sum(0.036 * bump(X - 0.070 - 0.012 * k + 0.55 * np.maximum(0, 0.30 - Y), Y - 0.255 + 0.010 * k, 0.0115, 0.072, 2.5) for k in range(4))
    fl = 0.040 * bump(x + 0.006 * np.sin(Y * 60), Y - 0.30, 0.026, 0.085) + 0.03 * bump(x, Y - 0.46, 0.020, 0.080, 5)
    palms = np.maximum(np.maximum(palm, fing), fl)
    who = np.where(j == 0, sitter, np.where(j == 1, linnet, palms))
    f = np.where((hd > 0) & (y < 0.62) & (ed > 0.053), np.maximum(f, who), f)
    name = np.maximum(letters('HERE WAS SAID', 0.10, 1.10 + 0.660, 0.044, 0.0055, 0.47), np.maximum(letters('HERE WAS SAID', 2 / 3 + 0.10, 1.10 + 0.660, 0.044, 0.0055, 0.47), letters('HERE WAS SAID', 4 / 3 + 0.10, 1.10 + 0.660, 0.044, 0.0055, 0.47)))
    f = f - 0.007 * name
    scrape = (np.abs(x) < 0.225 + 0.02 * mid) & (np.abs(y - 0.775) < 0.034 + 0.012 * mid)
    f = f - scrape * (0.010 + 0.0050 * np.abs(((x * 40 + y * 130 + 2 * mid) % 1) * 2 - 1))
    h = np.where(m, f, h)
    # worn, chipped, split
    bite = smooth(0.22, 0.60, fbm(10, 10, 905, 6, 0.6))
    soft = blur(h, 0.0075)
    h = mix(h, soft, smooth(-0.1, 0.5, fbm(5, 5, 906, 4)) * 0.75 + 0.15) - bite * 0.024 * smooth(0.004, 0.030, h)
    h += 0.0045 * mid + 0.0012 * fine + pits(1500, 907, 0.002, 0.014, 0.007)
    ck = cracks([(0.20, 1.12, 0.46, 1.95), (1.10, 1.20, 0.80, 1.66), (1.50, 1.98, 1.90, 1.30), (0.7, 0.0, 0.82, 0.30), (1.55, 0.02, 1.48, 0.28), (0.3, 0.72, 0.36, 0.90), (1.30, 0.46, 1.36, 0.72)], 908, 0.0045, 0.07)
    h -= 0.014 * ck
    cav = np.clip((blur(h, 0.016) - h) / 0.0060, 0, 1)
    high = np.clip((h - blur(h, 0.022)) / 0.0055, 0, 1)
    c = tint(col(0.122, 0.116, 0.108), (col(0.165, 0.146, 0.116), smooth(-0.1, 0.5, fbm(4, 4, 909, 6, 0.6)) * 0.7), (col(0.062, 0.064, 0.072), smooth(0.0, 0.5, fbm(5, 5, 910, 6, 0.6)) * 0.7), (col(0.270, 0.254, 0.224), high * 0.62),
             (col(0.040, 0.048, 0.022), smooth(0.15, 0.5, fbm(6, 6, 911, 5) + 0.3 * cav) * 0.45), (col(0.012, 0.010, 0.009), np.clip(cav * 0.92 + ck, 0, 1) * 0.92))
    run = streaks(np.clip(cav * 1.1 - 0.3, 0, 1), 0.10, 0.5, 912)
    c = tint(c * (1 + 0.35 * mid + 0.2 * fine)[..., None], (col(0.026, 0.023, 0.021), run * 0.35))
    return np.clip(c, 0.006, 0.42), h, np.clip(0.80 + 0.06 * mid - 0.16 * high, 0.3, 1), level01(h), None


def heights(name):
    """The relief of a layer in metres, N x N, as it was painted: kept beside the pictures by textures.py."""
    from layout import ABBEY_LAYERS, FIELD_LAYERS, LAYERS, SCHOOL_LAYERS, SNOW_LAYERS, WEIR_LAYERS
    i = len(LAYERS + WEIR_LAYERS + FIELD_LAYERS + SCHOOL_LAYERS + SNOW_LAYERS) + ABBEY_LAYERS.index(name)
    return np.load(f'{OUT}/height_{i}.npy').astype(np.float32)
