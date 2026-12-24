"""Cards that carry a spray of leaves or one flower (src/engine/spray.ts draws the picture): four corners each, for what grows in the Long Field."""
import math
import numpy as np
from mesh import Part

A = np.array


def cards(at, n, r, s=(0.45, 0.70), soot=lambda y: 0.1, cells=(0, 1, 2), up=0.75, lift=0.0, round_=0.35):
    """at(r) -> a point and the way out of the bush there. A card lies across that way, tipped up to the sky, and is lit as the bush is there and not as a card."""
    v, f, uv, nn, so, out = [], [], [], [], [], []
    for i in range(n):
        c, o = at(r)
        o = A(o, float) / max(np.linalg.norm(o), 1e-6)
        n1 = o * 0.55 + (0, up, 0) + r.normal(0, 0.26, 3)
        n1 /= np.linalg.norm(n1)
        d = o * 0.5 + r.normal(0, 0.55, 3) + (0, -0.15, 0)
        d -= n1 * (d @ n1)
        d /= max(np.linalg.norm(d), 1e-6)
        side, L, dark = np.cross(d, n1), r.uniform(*s), r.uniform(-0.08, 0.08)
        k = cells[i % len(cells)]
        x, y = (k % 2) * 0.5, (k // 2) * 0.5
        e, b = 0.004, len(v)
        for a, t, U, W in ((-0.5, -0.38, x + e, y + 0.5 - e), (0.5, -0.38, x + 0.5 - e, y + 0.5 - e), (0.5, 0.62, x + 0.5 - e, y + e), (-0.5, 0.62, x + e, y + e)):
            q = c + side * a * L + d * t * L + n1 * lift
            v.append(q - n1 * 0.10 * L * (a * a + (t - 0.1) ** 2) * 2)
            uv.append((U, W))
            m = o + (0, round_, 0) + side * a * 0.5 + d * t * 0.4
            nn.append(m / np.linalg.norm(m))
            so.append(float(np.clip(soot(q[1]) + dark, 0, 0.8)))
        t = [(b, b + 1, b + 2), (b, b + 2, b + 3)]
        if np.cross(v[b + 1] - v[b], v[b + 2] - v[b]) @ n1 < 0:
            t = [q[::-1] for q in t]
        f += t
    v, f, uv, nn, so = A(v), A(f), A(uv), A(nn), A(so)
    # Four lots, so that neighbours are not all of one green.
    for k in range(4):
        g = f[(np.arange(len(f)) // 2) % 4 == k]
        if not len(g):
            continue
        u, x = np.unique(g, return_inverse=True)
        x = x.reshape(-1, 3)
        out.append(Part(v[u], x, 'spray', uv=uv[u][x], n=nn[u], soot=(lambda s: lambda _v: s)(so[u]), tint=0.1 + 0.27 * k, wear=0, angle=80))
    return out
