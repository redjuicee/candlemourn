"""What the Ferry School has under its feet and hands: layers 12 to 14 there (layout.SCHOOL_LAYERS).

    python3 tools/art/textures.py --school deal          one of them, to look at
    python3 tools/art/textures.py --school --encode      all of the school's into tex/school_*.ktx2

deal     floorboards, eight strips (DEAL) of a quarter of a metre: tar left in the grain, worn pale where boots go, nails with their rust, scorches, scrapes
sheets   a sheet of cells (SHEETS): pages of copybook, sums, blots, a drawing of a boat, a register, a map, and the leaves that blow in at the door
desk     two broad strips (DESK) of a school desk's top, varnished black and worn, with names cut into it and ink that never came out; two of its edge and legs

Heights go along in the third channel of `orm`, 0 to 1 over 16 mm, as in the abbey: what chalk, water and dirt go by (engine/schoolfloor.ts)."""
import math

import numpy as np
from masonry import letters, oak
from textures import MX, MY, N, PX, U, V, blur, col, fbm, level01, mix, smooth, tint

PI = math.pi
DEAL = [(i * 0.25, (i + 1) * 0.25) for i in range(8)]
#: metres from the top of the layer: two tops, and what a leg, an edge and a seat are sawn from
DESK = dict(top0=(0.0, 0.62), top1=(0.62, 1.24), seat=(1.24, 1.60), edge=(1.60, 1.70), leg=(1.70, 1.80), end=(1.80, 2.0))
CELL = 0.5
#: pages: column and row of a cell, and how much of it the page takes (w, h in metres of the layer); leaves are quarter cells in the last row
PAGES = {'copy': (0, 0), 'sums': (1, 0), 'blot': (2, 0), 'boat': (3, 0), 'letter': (0, 1), 'count': (1, 1), 'torn': (2, 1), 'plain': (3, 1), 'register': (0, 2), 'map': (2, 2)}
PAGE = (0.36, 0.46)


def deal():
    ring, fibre, check, kn = oak(3821)
    big, mid, fine = fbm(3, 3, 3822, 4), fbm(7, 12, 3823, 5), fbm(80, 80, 3824, 3)
    worn_ = smooth(-0.30, 0.35, big + 0.6 * mid + 0.25 * ring)
    h = 0.0021 * ring + 0.0012 * fibre - 0.0060 * check + 0.0016 * mid - 0.0015 * kn
    # soft wood goes from between the rings, and the rings stand up
    c = tint(col(0.052, 0.043, 0.036), (col(0.175, 0.146, 0.112), worn_ * 0.80), (col(0.235, 0.205, 0.165), worn_ * smooth(0.0, 0.5, ring) * 0.65), (col(0.030, 0.023, 0.018), smooth(0.05, 0.5, -ring) * 0.55), (col(0.040, 0.024, 0.014), kn * 0.85))
    c = c * (1 + 0.20 * fibre + 0.10 * fine)[..., None]
    r = 0.62 - 0.16 * worn_ + 0.10 * mid
    rng = np.random.default_rng(3825)
    worn, seam = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    for k, (y0, y1) in enumerate(DEAL):
        m = (MY >= y0) & (MY < y1)
        w = y1 - y0
        t = np.minimum(MY - y0, y1 - MY)
        wob = 0.0025 * fbm(9, 2, 3830 + k, 5, 0.6) + 0.012 * smooth(0.34, 0.62, fbm(9, 2, 3850 + k, 4)) + 0.003
        e = t - np.maximum(wob, 0)
        prof = -0.013 * (1 - smooth(0, 0.012, e))
        cup = ((MY - (y0 + y1) / 2) / (w / 2)) ** 2 * rng.uniform(-0.0026, 0.0030)
        # scooped where people stood
        scoop = -0.0025 * smooth(0.1, 0.6, fbm(3, 1, 3870 + k, 3))
        h = np.where(m, h + prof + cup + scoop, h)
        worn = np.where(m, np.exp(-((e - 0.006) / 0.006) ** 2), worn)
        seam = np.where(m, smooth(0.010, 0.0, e), seam)
        c = np.where(m[..., None], c * rng.uniform(0.78, 1.22) * np.array([1, rng.uniform(0.97, 1.03), rng.uniform(0.90, 1.10)], np.float32), c)
        for x in np.arange(0.13 + rng.uniform(0, 0.05), 2, 0.5):                       # nailed to a joist every half metre
            for y in (y0 + w * 0.22, y0 + w * 0.78):
                x_, y_ = x + rng.normal(0, 0.012), y + rng.normal(0, 0.008)
                dx, dy = (MX - x_ + 1) % 2 - 1, MY - y_
                d = np.hypot(dx, dy)
                nail = smooth(0.0085, 0.006, d)
                h = np.where(nail > 0, mix(h, h * 0.3 - 0.0025, smooth(0.011, 0.006, d)), h)
                c = c * (1 - 0.70 * nail - 0.50 * np.exp(-(np.abs(dy) / 0.006) - np.abs(dx) / 0.045) * (1 - nail))[..., None]
                c = c + (col(0.075, 0.028, 0.010) * (np.exp(-(d / 0.020) ** 2) * (1 - nail) * 0.5)[..., None])
    # scrapes of benches that were pushed back: long, shallow, a little across the grain
    sc = np.zeros((N, N), np.float32)
    for _ in range(26):
        x, y, a, L = rng.uniform(0, 2), rng.uniform(0, 2), rng.normal(0, 0.5), rng.uniform(0.12, 0.6)
        dx, dy = (MX - x + 1) % 2 - 1, (MY - y + 1) % 2 - 1
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a) + 0.02 * dx * dx
        sc = np.maximum(sc, smooth(0.0045, 0.001, np.abs(v)) * smooth(L / 2, L / 2 - 0.05, np.abs(u)) * rng.uniform(0.4, 1))
    h = h - 0.0010 * sc
    cav = np.clip((blur(h, 0.010) - h) / 0.0032, 0, 1)
    c = tint(c, (col(0.285, 0.250, 0.200), np.clip(worn, 0, 1) * smooth(-0.4, 0.3, mid) * 0.55), (col(0.300, 0.268, 0.218), sc * 0.45), (col(0.010, 0.008, 0.007), np.clip(cav * 0.75 + seam * 0.9 + check * 0.6, 0, 1) * 0.92))
    return np.clip(c, 0.004, 0.5), h, np.clip(r + 0.22 * seam, 0.3, 1), level01(h), None


def pen(out, pts, width):
    """A line through points (metres), how black it is."""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        a0, a1 = int((min(x0, x1) - 0.01) / PX), int((max(x0, x1) + 0.01) / PX) + 1
        b0, b1 = int((min(y0, y1) - 0.01) / PX), int((max(y0, y1) + 0.01) / PX) + 1
        a0, b0, a1, b1 = max(a0, 0), max(b0, 0), min(a1, N), min(b1, N)
        if a1 <= a0 or b1 <= b0:
            continue
        X, Y = np.meshgrid((np.arange(a0, a1) + 0.5) * PX, (np.arange(b0, b1) + 0.5) * PX)
        ex, ey = x1 - x0, y1 - y0
        t = np.clip(((X - x0) * ex + (Y - y0) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
        d = np.hypot(X - x0 - t * ex, Y - y0 - t * ey)
        out[b0:b1, a0:a1] = np.maximum(out[b0:b1, a0:a1], np.clip(1.5 - d / width, 0, 1))


def running(out, x, y, long, tall, rng, width=0.0022):
    """A line of joined writing: up and down strokes leaning the same way, a gap after every word."""
    end = x + long
    while x < end - 0.03:
        word = min(end - x, rng.uniform(0.03, 0.09))
        pts, u = [], 0.0
        while u < word:
            k = rng.random()
            up = tall * (1.9 if k < 0.16 else 1.0)
            dn = -tall * (0.9 if k > 0.88 else 0)
            pts += [(x + u, y), (x + u + 0.004 + up * 0.25, y - up), (x + u + 0.005, y - dn)]
            u += rng.uniform(0.008, 0.013)
        pen(out, pts, width)
        x += word + rng.uniform(0.010, 0.018)


def sheets():
    rng = np.random.default_rng(3901)
    big, mid, fine = fbm(5, 5, 3902, 4), fbm(16, 16, 3903, 5), fbm(120, 120, 3904, 2)
    paper = tint(col(0.460, 0.420, 0.320), (col(0.520, 0.490, 0.410), smooth(-0.2, 0.5, mid)), (col(0.300, 0.225, 0.120), smooth(0.05, 0.6, big + 0.5 * mid) * 0.75), (col(0.170, 0.110, 0.055), smooth(0.35, 0.6, fbm(9, 9, 3905, 5)) * 0.55))
    paper *= (1 + 0.05 * fine)[..., None]
    h = 0.0022 * fbm(9, 9, 3906, 4) + 0.0010 * np.abs(fbm(6, 6, 3907, 2))
    ink, red, wash, dark = (np.zeros((N, N), np.float32) for _ in range(4))
    M = (0.5 - PAGE[0]) / 2, (0.5 - PAGE[1]) / 2

    def at(name):
        cx, cy = PAGES[name]
        return cx * CELL + M[0], cy * CELL + M[1]
    x, y = at('copy')                                     # copybook: the same line, eight times
    for i in range(9):
        pen(wash, [(x + 0.01, y + 0.055 + i * 0.045), (x + 0.35, y + 0.055 + i * 0.045)], 0.0012)
        if i < 7:
            running(ink, x + 0.06, y + 0.053 + i * 0.045, 0.27 - 0.02 * (i == 6), 0.013, rng)
    pen(red, [(x + 0.05, y), (x + 0.052, y + 0.46)], 0.0016)
    x, y = at('sums')
    for i in range(3):
        for j in range(3):
            X, Y = x + 0.035 + i * 0.11, y + 0.05 + j * 0.14
            for q in range(3):
                for d_ in range(2):
                    a, b = X + 0.02 + d_ * 0.026, Y + q * 0.032
                    k = rng.integers(0, 4)
                    pen(ink, [[(a, b), (a + 0.014, b), (a + 0.002, b + 0.022)], [(a + 0.007, b), (a + 0.007, b + 0.023)], [(a + 0.013, b + 0.004), (a + 0.002, b + 0.001), (a + 0.002, b + 0.012), (a + 0.013, b + 0.014), (a + 0.010, b + 0.023), (a, b + 0.022)], [(a + 0.006, b), (a, b + 0.012), (a + 0.007, b + 0.023), (a + 0.014, b + 0.012), (a + 0.006, b)]][k], 0.0026)
            pen(ink, [(X, Y + 0.090), (X + 0.075, Y + 0.090)], 0.0022)
    pen(red, [(x + 0.26, y + 0.36), (x + 0.275, y + 0.385), (x + 0.315, y + 0.33)], 0.0034)
    x, y = at('blot')
    for i in range(6):
        running(ink, x + 0.04, y + 0.06 + i * 0.05, 0.26, 0.012, rng)
    for bx, by, r in ((0.20, 0.27, 0.070), (0.27, 0.36, 0.030), (0.10, 0.38, 0.018), (0.30, 0.20, 0.012), (0.13, 0.17, 0.010)):
        d = np.hypot(MX - x - bx, MY - y - by) * (1 + 0.20 * fbm(9, 9, 3910, 3))
        dark = np.maximum(dark, smooth(r, r * 0.86, d))
        dark = np.maximum(dark, 0.45 * smooth(r * 1.45, r, d + 0.012 * mid))
    x, y = at('boat')                                     # nine in a boat, and one who rows; and the water under it
    pen(ink, [(x + 0.04, y + 0.24), (x + 0.08, y + 0.30), (x + 0.28, y + 0.30), (x + 0.33, y + 0.23), (x + 0.04, y + 0.24)], 0.0040)
    for i in range(10):
        a, b = x + 0.066 + i * 0.026, y + 0.205 + 0.004 * math.sin(i * 3)
        t = 1.7 if i == 9 else 1
        pen(ink, [(a + 0.009 * t * math.cos(q), b - 0.012 * (t - 1) + 0.009 * t * math.sin(q)) for q in np.linspace(0, 2 * PI, 9)], 0.0028)
        pen(ink, [(a, b + 0.010), (a, b + 0.034)], 0.0034)
    pen(ink, [(x + 0.30, y + 0.21), (x + 0.34, y + 0.35)], 0.0030)
    for i in range(3):
        pen(wash, [(x + 0.02 + q * 0.02, y + 0.33 + i * 0.03 + 0.006 * math.sin(q * 1.7 + i)) for q in range(17)], 0.0040)
    pen(ink, [(x + 0.29 + 0.03 * math.cos(q), y + 0.08 + 0.03 * math.sin(q)) for q in np.linspace(0, 2 * PI, 14)], 0.0028)
    x, y = at('letter')
    for i in range(8):
        running(ink, x + 0.03, y + 0.09 + i * 0.038, 0.30 if i < 7 else 0.12, 0.008, rng, 0.0018)
    pen(wash, [(x, y + 0.23), (x + 0.36, y + 0.232)], 0.0030)
    x, y = at('count')                                    # tallies: nine, again and again
    for j in range(5):
        for g in range(2):
            for i in range(5 if g == 0 else 4):
                a, b = x + 0.04 + g * 0.16 + i * 0.024, y + 0.05 + j * 0.082
                pen(ink, [(a, b), (a + rng.uniform(-0.003, 0.003), b + 0.05)] if i < 4 else [(a - 0.11, b + 0.038), (a - 0.012, b + 0.012)], 0.0032)
    pen(red, [(x + 0.02, y + 0.43), (x + 0.34, y + 0.425)], 0.0026)
    x, y = at('torn')
    for i in range(7):
        running(ink, x + 0.03, y + 0.05 + i * 0.05, 0.29, 0.012, rng)
    x, y = at('register')                                 # two pages open: ten names, and ticks in columns
    x -= M[0] - 0.05
    pen(dark, [(x + 0.45, y), (x + 0.45, y + 0.46)], 0.0080)
    for j in range(11):
        pen(wash, [(x + 0.01, y + 0.045 + j * 0.036), (x + 0.89, y + 0.045 + j * 0.036)], 0.0012)
        if j < 10:
            running(ink, x + 0.03, y + 0.074 + j * 0.036, 0.13, 0.010, rng, 0.0020)
            for i in range(17):
                a, b = x + 0.20 + i * 0.040 + (0.03 if i > 5 else 0), y + 0.056 + j * 0.036
                if j < 9:
                    pen(ink, [(a, b + 0.008), (a + 0.006, b + 0.015), (a + 0.018, b)], 0.0024)
    pen(red, [(x + 0.18, y), (x + 0.18, y + 0.46)], 0.0018)
    x, y = at('map')                                      # the river, both banks, and a line that goes over
    x -= M[0] - 0.05
    for o in (-0.028, 0.028):
        pen(wash, [(x + 0.02 + q * 0.054, y + 0.23 + o + 0.07 * math.sin(q * 0.55) + 0.02 * math.sin(q * 1.9)) for q in range(17)], 0.0050)
    pen(red, [(x + 0.44, y + 0.13), (x + 0.45, y + 0.38)], 0.0030)
    for _ in range(40):
        a, b = x + rng.uniform(0.04, 0.84), y + rng.uniform(0.03, 0.43)
        pen(ink, [(a, b), (a + 0.010, b - 0.012), (a + 0.020, b)], 0.0024)
    for a, b in ((0.36, 0.09), (0.40, 0.40), (0.62, 0.10), (0.12, 0.40)):
        running(ink, x + a, y + b, 0.12, 0.009, rng, 0.0020)
    c = tint(paper, (col(0.090, 0.130, 0.190), np.clip(wash, 0, 1) * 0.55), (col(0.018, 0.020, 0.040), np.clip(ink, 0, 1) * 0.86), (col(0.330, 0.030, 0.022), np.clip(red, 0, 1) * 0.85), (col(0.008, 0.010, 0.026), np.clip(dark, 0, 1) * 0.94))
    # the edges of a page have been in many hands
    ex, ey = np.abs((MX % CELL) - CELL / 2) / (PAGE[0] / 2), np.abs((MY % CELL) - CELL / 2) / (PAGE[1] / 2)
    c = tint(c, (col(0.170, 0.115, 0.060), smooth(0.86, 1.02, np.maximum(ex, ey) + 0.05 * mid) * 0.6 * (MY < 1.0)))
    # the last row: leaves, eight of them, a stalk along u and veins out of it; willow, elm, plane, all of them brown by November
    row = MY >= 1.5
    lu, lv = (MX % 0.25) / 0.25, ((MY - 1.5) % 0.25) / 0.25
    k = (np.floor(MX / 0.25) + 8 * np.floor((MY - 1.5) / 0.25)).astype(int) % 16
    tone = np.array([(0.230, 0.100, 0.026), (0.150, 0.060, 0.022), (0.290, 0.170, 0.036), (0.105, 0.058, 0.030), (0.200, 0.066, 0.020), (0.250, 0.140, 0.050), (0.130, 0.092, 0.040), (0.085, 0.044, 0.026)] * 2, np.float32)[k]
    vein = np.maximum(smooth(0.020, 0.006, np.abs(lv - 0.5)), 0.7 * smooth(0.10, 0.02, np.abs(((lu * 6 - np.abs(lv - 0.5) * 5) % 1) - 0.5)) * smooth(0.5, 0.1, np.abs(lv - 0.5)))
    leaf = tone * (0.85 + 0.6 * mid + 0.25 * fine)[..., None] * (1 + 0.35 * vein)[..., None]
    c = np.where(row[..., None], tint(leaf, (col(0.030, 0.018, 0.012), smooth(0.15, 0.6, fbm(20, 20, 3950, 3)) * 0.7)), c)
    h = np.where(row, 0.004 * vein + 0.003 * mid, h)
    return np.clip(c, 0.004, 0.62), h, np.where(row, 0.62, np.clip(0.82 - 0.35 * np.clip(dark, 0, 1), 0.3, 1)), level01(h), None


def desk():
    ring, fibre, check, kn = oak(3961)
    big, mid, fine = fbm(3, 3, 3962, 4), fbm(8, 10, 3963, 5), fbm(80, 80, 3964, 3)
    rng = np.random.default_rng(3965)
    h = 0.0014 * ring + 0.0010 * fibre - 0.0050 * check + 0.0010 * mid
    rub = smooth(-0.30, 0.35, big + 0.5 * mid)                                     # the varnish has gone where arms lay
    c = tint(col(0.046, 0.021, 0.010), (col(0.105, 0.052, 0.022), smooth(-0.2, 0.5, ring) * 0.7), (col(0.215, 0.140, 0.076), rub * 0.72), (col(0.020, 0.010, 0.006), smooth(0.1, 0.5, -ring) * 0.5))
    c *= 1.55 * (1 + 0.18 * fibre + 0.08 * fine)[..., None]
    r = 0.34 + 0.34 * rub + 0.06 * mid
    cutin = np.zeros((N, N), np.float32)
    for text, x, y, tall in (('SIM', 0.18, 0.10, 0.085), ('DORA L', 0.62, 0.36, 0.060), ('WAT', 1.26, 0.08, 0.105), ('E C', 1.72, 0.40, 0.070), ('NED', 0.12, 0.42, 0.055), ('HARVEY', 0.95, 0.16, 0.050), ('TILLY', 1.36, 0.42, 0.055),
                             ('MARK', 0.10, 0.74, 0.080), ('A B C D', 0.55, 1.05, 0.048), ('NAN', 1.10, 0.78, 0.090), ('TOM WAS', 1.50, 0.70, 0.050), ('HERE', 1.56, 0.79, 0.050), ('W K', 0.86, 0.72, 0.065), ('IVY', 1.72, 1.02, 0.070)):
        cutin = np.maximum(cutin, letters(text, x, y, tall, 0.0078))
    h = h - 0.0050 * cutin
    ink = np.zeros((N, N), np.float32)
    for _ in range(34):
        x, y, q = rng.uniform(0, 2), rng.uniform(0.02, 1.22), 0.006 + 0.040 * rng.random() ** 3
        d = np.hypot((MX - x + 1) % 2 - 1, MY - y) * (1 + 0.22 * mid)
        ink = np.maximum(ink, smooth(q, q * 0.75, d) * rng.uniform(0.5, 1))
    for x in (0.42, 1.44):                                                          # wells, with everything that missed them
        for y0 in (0.0, 0.62):
            d = np.hypot(MX - x, MY - y0 - 0.055)
            h = np.where(d < 0.026, h * 0 - 0.010, h)
            ink = np.maximum(ink, np.maximum(smooth(0.030, 0.026, d), 0.8 * smooth(0.085, 0.03, d * (1 + 0.5 * mid))))
    worn = np.zeros((N, N), np.float32)
    for name, (y0, y1) in DESK.items():
        m = (MY >= y0) & (MY < y1)
        t = np.minimum(MY - y0, y1 - MY)
        e = t - np.maximum(0.003 + 0.003 * fbm(11, 3, 3970 + int(y0 * 50), 4), 0)
        h = np.where(m, h - 0.012 * (1 - smooth(0, 0.012, e)), h)
        worn = np.where(m, np.exp(-((e - 0.007) / 0.007) ** 2), worn)
        if name == 'end':                                                          # sawn across
            rr = np.sin(np.hypot((MX % 0.25) - 0.09, MY - y0 - 0.06) * 2 * PI / 0.011)
            c = np.where(m[..., None], tint(col(0.110, 0.066, 0.034), (col(0.050, 0.026, 0.013), smooth(-0.2, 0.8, rr) * 0.7)), c)
            h = np.where(m, h + 0.001 * rr, h)
    cav = np.clip((blur(h, 0.010) - h) / 0.0032, 0, 1)
    c = tint(c, (col(0.270, 0.185, 0.105), np.clip(worn, 0, 1) * smooth(-0.4, 0.3, mid) * 0.65), (col(0.010, 0.012, 0.030), np.clip(ink, 0, 1) * 0.90), (col(0.008, 0.005, 0.004), np.clip(cav * 0.8 + cutin * 0.9, 0, 1) * 0.90))
    # a pale lip along every cut, where the knife came out
    c = tint(c, (col(0.250, 0.170, 0.095), np.clip(smooth(0.0, 0.3, blur(cutin, 0.005)) - smooth(0.1, 0.4, cutin), 0, 1) * 0.30))
    return np.clip(c, 0.004, 0.5), h, np.clip(r - 0.10 * ink, 0.22, 1), level01(h), None
