"""Shared character toolkit for Candlemourn.

Everything is authored directly in the exported frame: metres, +Y up, the character faces +Z, its left is +X.
All bones have identity orientation in the bind pose, so a bone's rotation is simply "how far has it turned".

    geometry   Part + tube / lathe / sheet / ribbon / sdf parts, drips, plates
    look       paint helpers, noise, baked ambient occlusion
    skin       one or two influences per vertex
    skeleton   Rig (forward kinematics) and Biped (spine FK, two-bone IK for arms and legs, a weapon in the hands)
    animation  Clip: pose-to-pose keys through monotone splines; gait() for planted feet
    physics    Chains: damped, colliding pendulums for hems, chains and lanterns, baked into the clips
    export     write_glb(): one mesh, one primitive, one skin, attributes as in docs/ART.md

Deterministic: no random module, only hashed noise and seeded generators.
"""
import json, math, struct
import numpy as np

V = lambda *a: np.array(a, dtype=float)
FPS = 30.0

# ------------------------------------------------------------------------------------------------ small maths

def norm(v, eps=1e-9):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), eps)

def lerp(a, b, t): return a + (b - a) * t
def clamp01(x): return np.clip(x, 0.0, 1.0)
def smooth(a, b, x):
    t = clamp01((np.asarray(x, float) - a) / (b - a if b != a else 1e-9))
    return t * t * (3 - 2 * t)

def rx(d):
    c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)
def ry(d):
    c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)
def rz(d):
    c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)
def euler(e):
    """(pitch, yaw, roll) in degrees. +pitch leans forward, +yaw turns to the character's left, +roll leans to its right."""
    return ry(e[1]) @ rx(e[0]) @ rz(e[2])

def axis_angle(a, ang):
    a = norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * (K @ K)

def swing(a, b):
    """Smallest rotation taking direction a to direction b."""
    a, b = norm(a), norm(b); c = float(a @ b); ax = np.cross(a, b); s = np.linalg.norm(ax)
    if s < 1e-8:
        if c > 0: return np.eye(3)
        ax = np.cross(a, V(1, 0, 0)); ax = ax if np.linalg.norm(ax) > 1e-3 else np.cross(a, V(0, 0, 1))
        return axis_angle(ax, math.pi)
    return axis_angle(ax / s, math.atan2(s, c))

def frame(y, x):
    """Rotation whose Y column is y and whose X column is x made square to it."""
    y = norm(y); x = np.asarray(x, float); x = x - y * (x @ y)
    if np.linalg.norm(x) < 1e-6:
        x = np.cross(y, V(0.31, 0.2, 0.9))
    x = norm(x); return np.stack([x, y, np.cross(x, y)], axis=1)

def mat_quat(m):
    """3x3 to xyzw."""
    t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3
        s = math.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2
        q = [0, 0, 0, 0]; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return norm(np.array(q, float))

def quat_mat(q):
    x, y, z, w = norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

# ------------------------------------------------------------------------------------------------ noise

def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 2147483647 + seed * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535.0

def noise(p, freq=1.0, seed=0):
    """Value noise, 0..1, p is (...,3)."""
    q = np.asarray(p, float) * freq; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                r = r + w * _hash(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, seed)
    return r

def fbm(p, freq=1.0, seed=0, oct=3):
    s, a, t = 0, 1.0, 0
    for o in range(oct):
        s = s + a * noise(p, freq * 2 ** o, seed + o * 17); t += a; a *= 0.5
    return s / t

# ------------------------------------------------------------------------------------------------ parts

class Part:
    """A piece of surface with its look and its skinning. `uv` holds the builder's own parameters, for painting."""
    def __init__(s, v, f, uv=None, smooth_deg=50, tag=''):
        s.v = np.asarray(v, float).reshape(-1, 3); s.f = np.asarray(f, np.int64).reshape(-1, 3); n = len(s.v)
        s.uv = np.zeros((n, 3)) if uv is None else np.asarray(uv, float).reshape(n, -1)
        if s.uv.shape[1] < 3: s.uv = np.concatenate([s.uv, np.zeros((n, 3 - s.uv.shape[1]))], 1)
        s.col = np.full((n, 3), 0.2); s.rough = np.full(n, 0.85); s.metal = np.zeros(n); s.emis = np.zeros(n); s.trans = np.zeros(n)
        s.j = np.zeros((n, 2), np.int64); s.w = np.zeros((n, 2)); s.w[:, 0] = 1; s.deg = smooth_deg; s.tag = tag; s.ao_floor = 0.0
        s.bones = None

    # geometry
    def moved(s, R=None, t=None):
        if R is not None: s.v = s.v @ np.asarray(R).T
        if t is not None: s.v = s.v + np.asarray(t, float)
        return s
    def displaced(s, amount):
        s.v = s.v + s.vnormals() * np.asarray(amount).reshape(-1, 1); return s
    def vnormals(s):
        n = np.zeros_like(s.v); a, b, c = s.v[s.f[:, 0]], s.v[s.f[:, 1]], s.v[s.f[:, 2]]; fn = np.cross(b - a, c - a)
        for k in range(3): np.add.at(n, s.f[:, k], fn)
        return norm(n)
    def flipped(s): s.f = s.f[:, ::-1].copy(); return s
    def mirrored(s):
        """A copy reflected across x = 0 (left and right swapped, bones too)."""
        import copy; o = copy.deepcopy(s); o.v[:, 0] *= -1; o.f = o.f[:, ::-1].copy()
        if o.bones: o.bones = [b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]] if b[-1] in 'LR' and len(b) > 1 else b for b in o.bones]
        return o

    # look
    def paint(s, col, rough=None, metal=None, trans=None, emis=None):
        s.col = np.broadcast_to(np.asarray(col, float), s.v.shape).copy() if np.ndim(col) < 2 else np.asarray(col, float).copy()
        for k, x in (('rough', rough), ('metal', metal), ('trans', trans), ('emis', emis)):
            if x is not None: setattr(s, k, np.broadcast_to(np.asarray(x, float), (len(s.v),)).copy())
        return s
    def shade(s, m):
        m = np.asarray(m, float); s.col = s.col * (m[:, None] if m.ndim == 1 else m); return s
    def mix(s, col, a):
        a = np.broadcast_to(np.asarray(a, float), (len(s.v),))[:, None]; s.col = s.col * (1 - a) + np.asarray(col, float) * a; return s
    def mottle(s, freq=6, amount=0.25, seed=0):
        return s.shade(1 + amount * 2 * (fbm(s.v, freq, seed) - 0.5))
    def curvature(s):
        """Positive on ridges and edges, negative in creases; roughly -1..1."""
        n = s.vnormals(); acc = np.zeros(len(s.v)); cnt = np.zeros(len(s.v))
        for a, b in ((0, 1), (1, 2), (2, 0)):
            i, j = s.f[:, a], s.f[:, b]; d = s.v[i] - s.v[j]; L = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
            np.add.at(acc, i, np.einsum('ij,ij->i', n[i], d) / L); np.add.at(cnt, i, 1)
            np.add.at(acc, j, np.einsum('ij,ij->i', n[j], -d) / L); np.add.at(cnt, j, 1)
        return np.clip(acc / np.maximum(cnt, 1) * 2.5, -1, 1)
    def edges(s, light=0.5, dark=0.5):
        """Worn light on ridges, dirt in creases."""
        c = s.curvature(); return s.shade(1 + light * np.maximum(c, 0) + dark * np.minimum(c, 0))

    # skin
    def skin(s, bone):
        s.bones = [bone]; s.j[:] = 0; s.w[:, 0] = 1; s.w[:, 1] = 0; return s
    def skin2(s, a, b, t):
        """t = 0 is all a, 1 is all b."""
        t = np.broadcast_to(np.asarray(t, float), (len(s.v),)); s.bones = [a, b]; s.j[:, 0] = 0; s.j[:, 1] = 1
        s.w = np.stack([1 - t, t], 1); return s
    def skin_chain(s, bones, t):
        """t runs 0..len(bones)-1; vertices blend between neighbours."""
        t = np.clip(np.broadcast_to(np.asarray(t, float), (len(s.v),)), 0, len(bones) - 1); i = np.minimum(np.floor(t).astype(int), max(len(bones) - 2, 0))
        s.bones = list(bones); s.j = np.stack([i, np.minimum(i + 1, len(bones) - 1)], 1); s.w = np.stack([1 - (t - i), t - i], 1); return s
    def skin_top2(s, bones, W):
        """W is (N, len(bones)) of any size; the two strongest are kept."""
        W = np.asarray(W, float); o = np.argsort(-W, axis=1)[:, :2]; w = np.take_along_axis(W, o, 1); s.bones = list(bones); s.j = o; s.w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); return s

def join(parts, bones=None):
    v, f, uv, o = [], [], [], 0
    for p in parts: v.append(p.v); f.append(p.f + o); uv.append(p.uv); o += len(p.v)
    q = Part(np.concatenate(v), np.concatenate(f), np.concatenate(uv), parts[0].deg)
    for k in ('col', 'rough', 'metal', 'emis', 'trans'): setattr(q, k, np.concatenate([getattr(p, k) for p in parts]))
    return q

# ------------------------------------------------------------------------------------------------ builders

def grid(P, closed=False, flip=False, uv=None, deg=60):
    """P is (rows, cols, 3). closed joins the last column to the first. The outside is cols x rows: rows going up and columns to the right face the viewer."""
    P = np.asarray(P, float); r, c = P.shape[:2]; f = []; cc = c if closed else c - 1
    i, j = np.meshgrid(np.arange(r - 1), np.arange(cc), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j + 1) % c
    a, b, d, e = i * c + j, i * c + k, (i + 1) * c + j, (i + 1) * c + k
    # split each quad along its shorter diagonal
    p = P.reshape(-1, 3); sh = np.linalg.norm(p[a] - p[e], axis=1) <= np.linalg.norm(p[b] - p[d], axis=1)
    f1 = np.where(sh[:, None], np.stack([a, b, e], 1), np.stack([a, b, d], 1)); f2 = np.where(sh[:, None], np.stack([a, e, d], 1), np.stack([b, e, d], 1))
    f = np.concatenate([f1, f2])
    if flip: f = f[:, ::-1]
    if uv is None:
        U, W = np.meshgrid(np.linspace(0, 1, r), np.arange(c) / (c if closed else max(c - 1, 1)), indexing='ij'); uv = np.stack([W.ravel(), U.ravel()], 1)
    return drop_degenerate(Part(p, f, uv, deg))

def drop_degenerate(p):
    a, b, c = p.v[p.f[:, 0]], p.v[p.f[:, 1]], p.v[p.f[:, 2]]
    p.f = p.f[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]; return p

def frames_along(path, up=None):
    """Tangent, side and up vectors along a polyline, transported without twist."""
    path = np.asarray(path, float); T = np.gradient(path, axis=0); T = norm(T); K = len(path)
    n = V(0, 0, 1) if up is None else np.asarray(up, float); n = n - T[0] * (n @ T[0])
    if np.linalg.norm(n) < 1e-4: n = np.cross(T[0], V(1, 0, 0))
    n = norm(n); N = [n]
    for i in range(1, K):
        n = swing(T[i - 1], T[i]) @ N[-1]; n = n - T[i] * (n @ T[i]); N.append(norm(n))
    N = np.array(N); return T, np.cross(N, T), N   # tangent, side (x), up (z)

def tube(path, rad, sides=8, up=None, shape=None, cap=(True, True), phase=0.0, deg=60, disp=None):
    """Loft along a path. rad is (K,), or (K,2) for side/up radii. shape(theta) -> radius factor, or (sides,2) section points.
    disp(u, v) -> extra radius with u around and v along (0..1). uv = (around, along)."""
    path = np.asarray(path, float); K = len(path); rad = np.asarray(rad, float)
    if rad.ndim == 0: rad = np.full(K, float(rad))
    if rad.ndim == 1: rad = np.stack([rad, rad], 1)
    T, S, N = frames_along(path, up); th = (np.arange(sides) + phase) / sides * 2 * math.pi
    if shape is None: sec = np.stack([np.sin(th), np.cos(th)], 1)
    elif callable(shape): sec = np.stack([np.sin(th), np.cos(th)], 1) * np.array([shape(t) for t in th])[:, None]
    else: sec = np.asarray(shape, float); sides = len(sec); th = np.arctan2(sec[:, 0], sec[:, 1])
    vv = np.linspace(0, 1, K); rows = []
    for i in range(K):
        q = sec * rad[i]
        if disp is not None:
            e = disp(np.arange(sides) / sides, vv[i]); q = q + norm(q) * np.asarray(e).reshape(-1, 1)
        rows.append(path[i] + q[:, :1] * S[i] + q[:, 1:] * N[i])
    P = np.array(rows); g = grid(P, closed=True, deg=deg); v, f, uv = [g.v], [g.f], [g.uv]; n = len(g.v)
    for end, on in ((0, cap[0]), (K - 1, cap[1])):
        if not on: continue
        c = P[end].mean(0); r = np.arange(sides) + end * sides; r2 = np.roll(r, -1); v.append(c[None]); uv.append(np.array([[0, vv[end], 0]]))
        f.append(np.stack([np.full(sides, n), r2, r], 1) if end == 0 else np.stack([np.full(sides, n), r, r2], 1)); n += 1
    p = Part(np.concatenate(v), np.concatenate(f), np.concatenate(uv), deg); return outward(drop_degenerate(p))

def outward(p):
    """Flips a closed-ish part if its signed volume is negative."""
    a, b, c = p.v[p.f[:, 0]], p.v[p.f[:, 1]], p.v[p.f[:, 2]]; m = p.v.mean(0)
    if np.einsum('ij,ij->i', a - m, np.cross(b - m, c - m)).sum() < 0: p.f = p.f[:, ::-1].copy()
    return p

def lathe(prof, sides=12, center=(0, 0, 0), axis=(0, 1, 0), up=None, disp=None, deg=45):
    """prof: list of (radius, height) along the axis. Radius 0 closes the end."""
    prof = np.asarray(prof, float); R = frame(axis, V(1, 0, 0) if up is None else up); th = np.arange(sides) / sides * 2 * math.pi; rows = []
    for k, (r, h) in enumerate(prof):
        rr = np.full(sides, max(r, 0.0))
        if disp is not None: rr = rr + disp(th, k / max(len(prof) - 1, 1)) * (r > 0)
        rows.append(np.stack([np.sin(th) * rr, np.full(sides, h), np.cos(th) * rr], 1))
    p = grid(np.array(rows), closed=True, deg=deg); weld(p); return outward(p).moved(R, center)

def weld(p, eps=1e-5):
    k = np.round(p.v / eps).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    p.f = inv[p.f]; p.v = p.v[first]
    for a in ('uv', 'col', 'rough', 'metal', 'emis', 'trans', 'j', 'w'): setattr(p, a, getattr(p, a)[first])
    p.f = p.f[(p.f[:, 0] != p.f[:, 1]) & (p.f[:, 1] != p.f[:, 2]) & (p.f[:, 0] != p.f[:, 2])]; return drop_degenerate(p)

def sheet(P, th=0.015, closed=False, flip=False, deg=60, inner=True):
    """Cloth or plate: an open grid with thickness. uv = (across, along, side) where side is 0 outside, 1 inside."""
    P = np.asarray(P, float); r, c = P.shape[:2]; o = grid(P, closed, flip, deg=deg); n = o.vnormals()
    if not inner: return o
    t = np.broadcast_to(np.asarray(th, float), (r, c)).ravel()[:, None]; i = o.v - n * t; N = r * c; f = [o.f, o.f[:, ::-1] + N]
    def strip(ids):
        a, b = ids[:-1], ids[1:]; return np.concatenate([np.stack([a, b, b + N], 1), np.stack([a, b + N, a + N], 1)])
    idx = np.arange(N).reshape(r, c); col = (lambda x: np.concatenate([x, x[:1]])) if closed else (lambda x: x)
    rims = [strip(col(idx[0])[::-1]), strip(col(idx[-1]))] + ([] if closed else [strip(idx[:, 0]), strip(idx[:, -1][::-1])])
    rims = [x[:, ::-1] if flip else x for x in rims]
    uv = np.concatenate([o.uv, o.uv]); uv[N:, 2] = 1
    return drop_degenerate(Part(np.concatenate([o.v, i]), np.concatenate(f + rims), uv, deg))

def ellipsoid(c, r, sides=12, rows=8, R=None):
    a = np.linspace(0, math.pi, rows + 1); p = lathe([(math.sin(x), -math.cos(x)) for x in a], sides, deg=80); p.v = p.v * np.asarray(r, float)
    return p.moved(R, c)

def drip(top, length, r=0.02, sides=5, lean=(0, 0, 0), rows=5):
    """A run of wax: thin neck, heavy bead at the end."""
    t = np.linspace(0, 1, rows + 1); top = np.asarray(top, float); path = top + np.outer(t, V(0, -length, 0)) + np.outer(t * t, lean)
    rad = r * (0.75 - 0.25 * np.sin(t * math.pi) + 0.55 * np.exp(-((t - 0.86) / 0.13) ** 2)); rad[-1] = r * 0.45
    return tube(path, rad, sides, cap=(False, True), deg=80)

def band(path, half, thick, up, sides_round=1, deg=40, taper=None):
    """A flat strap along a path: half width across, thickness along up."""
    K = len(path); h = np.full(K, half) if np.ndim(half) == 0 else np.asarray(half, float); b = 0.6
    sec = np.array([[-1, -b], [-1, b], [-0.8, 1], [0.8, 1], [1, b], [1, -b]]); return tube(path, np.stack([h, np.full(K, thick / 2)], 1), up=up, shape=sec, deg=deg)

# ------------------------------------------------------------------------------------------------ signed distance sculpting

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def sd_ball(p, c, r):
    """Ellipsoid (approximate distance). r may be a number or three radii."""
    r = np.broadcast_to(np.asarray(r, float), (3,)); q = (p - np.asarray(c, float)); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
def sd_bone(p, a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float); rb = ra if rb is None else rb; ab = b - a
    t = clamp01(((p - a) @ ab) / max(ab @ ab, 1e-12)); return np.linalg.norm(p - (a + t[..., None] * ab), axis=-1) - (ra + (rb - ra) * t)

def sculpt(fn, lo, hi, h, tris=None, deg=80):
    """Meshes fn(p) = 0 by surface nets on a grid of step h, then optionally decimates to about `tris`."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[k] + h * np.arange(n[k]) for k in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = fn(G); s = d < 0
    acc = np.zeros(tuple(n - 1) + (3,)); cnt = np.zeros(tuple(n - 1)); corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sl = lambda c: tuple(slice(c[k], n[k] - 1 + c[k]) for k in range(3))
    for c in corner:
        for a in range(3):
            if c[a]: continue
            e = list(c); e[a] = 1; da, db = d[sl(c)], d[sl(e)]; x = (da < 0) != (db < 0); t = np.where(x, da / np.where(x, da - db, 1), 0)
            q = np.broadcast_to(np.array(c, float), acc.shape).copy(); q[..., a] += t; acc += q * x[..., None]; cnt += x
    on = cnt > 0; ids = -np.ones(cnt.shape, np.int64); ids[on] = np.arange(on.sum()); base = np.stack(np.meshgrid(*[np.arange(k - 1) for k in n], indexing='ij'), -1)
    v = lo + h * (base[on] + acc[on] / cnt[on][:, None]); F = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3; A = [slice(None)] * 3; B = [slice(None)] * 3; A[a] = slice(0, n[a] - 1); B[a] = slice(1, n[a]); x = s[tuple(A)] != s[tuple(B)]
        I = np.argwhere(x); I = I[(I[:, b] > 0) & (I[:, c] > 0) & (I[:, b] < n[b] - 1) & (I[:, c] < n[c] - 1)]
        def at(db, dc):
            J = I.copy(); J[:, b] -= db; J[:, c] -= dc; return ids[J[:, 0], J[:, 1], J[:, 2]]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); inside = s[I[:, 0], I[:, 1], I[:, 2]]; q[~inside] = q[~inside][:, ::-1]
        F += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    p = drop_degenerate(Part(v, np.concatenate(F), smooth_deg=deg))
    return decimate(p, tris) if tris and len(p.f) > tris else p

def decimate(p, tris):
    """Quadric collapse through Blender. Only positions survive: paint and skin afterwards."""
    import bpy
    me = bpy.data.meshes.new('d'); me.from_pydata(p.v.tolist(), [], p.f.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1.0, tris / len(p.f)); m.use_collapse_triangulate = True; bpy.context.view_layer.update()
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); f = np.empty(len(e.loop_triangles) * 3, np.int64); e.loop_triangles.foreach_get('vertices', f)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return Part(v.reshape(-1, 3), f.reshape(-1, 3), smooth_deg=p.deg)

# ------------------------------------------------------------------------------------------------ assembled model

class Model:
    """All parts in one mesh: split at hard edges, with normals, ambient occlusion and joints as skeleton indices."""
    def __init__(s, parts, rig, ground=True, ao_rays=48, ao_dist=0.7, ao_power=1.0):
        s.rig = rig; keys = ('v', 'uv', 'col', 'rough', 'metal', 'emis', 'trans', 'w'); buf = {k: [] for k in keys}; F, J, FL, N, o = [], [], [], [], 0
        for p in parts:
            assert p.bones, f'part {p.tag} has no bones'
            v2o, f, n = _split(p); idx = np.array([rig.index[b] for b in p.bones])
            for k in keys: buf[k].append(getattr(p, k)[v2o])
            j = idx[p.j[v2o]]; j[p.w[v2o] <= 0] = 0; J.append(j); FL.append(np.full(len(v2o), p.ao_floor)); N.append(n); F.append(f + o); o += len(v2o)
        for k in keys: setattr(s, k, np.concatenate(buf[k]))
        s.f, s.j, s.n = np.concatenate(F), np.concatenate(J), np.concatenate(N); s.w = s.w / np.maximum(s.w.sum(1, keepdims=True), 1e-9)
        s.ao = np.maximum(bake_ao(s.v, s.n, s.f, ground, ao_rays, ao_dist), np.concatenate(FL)) ** ao_power
        s.tris = len(s.f)

    def skinned(s, R, X, S=None):
        """Positions and normals for world bone rotations R (J,3,3) and positions X (J,3)."""
        P0 = s.rig.rest; v = 0; n = 0
        for k in (0, 1):
            j = s.j[:, k]; w = s.w[:, k:k + 1]; d = s.v - P0[j]
            if S is not None: d = d * S[j]
            v = v + w * (np.einsum('nij,nj->ni', R[j], d) + X[j]); n = n + w * np.einsum('nij,nj->ni', R[j], s.n)
        return v, norm(n)

def _split(p):
    """Smoothed corner normals that respect p.deg; returns old index per new vertex, faces, normals."""
    a, b, c = p.v[p.f[:, 0]], p.v[p.f[:, 1]], p.v[p.f[:, 2]]; fn = np.cross(b - a, c - a); area = np.linalg.norm(fn, axis=1); un = fn / np.maximum(area, 1e-12)[:, None]
    M = len(p.f); corner_v = p.f.ravel(); corner_f = np.repeat(np.arange(M), 3); order = np.argsort(corner_v, kind='stable'); cv, cf = corner_v[order], corner_f[order]
    start = np.searchsorted(cv, np.arange(len(p.v))); end = np.searchsorted(cv, np.arange(len(p.v)), 'right'); lim = math.cos(math.radians(p.deg)); out = np.zeros((M * 3, 3))
    for i in range(len(p.v)):
        if end[i] <= start[i]: continue
        fs = cf[start[i]:end[i]]; U = un[fs]; W = fn[fs]; close = (U @ U.T) >= lim; out[order[start[i]:end[i]]] = close.astype(float) @ W
    out = norm(out); key = np.concatenate([corner_v[:, None], np.round(out * 200).astype(np.int64)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return corner_v[first], inv.ravel().reshape(-1, 3), out[first]

def bake_ao(v, n, f, ground=True, rays=48, dist=0.7):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    tree = BVHTree.FromPolygons(v.tolist(), f.tolist()); g = (1 + 5 ** 0.5) / 2; i = np.arange(rays) + 0.5
    z = np.sqrt(1 - i / rays); r = np.sqrt(i / rays); th = 2 * math.pi * i / g; L = np.stack([r * np.cos(th), z, r * np.sin(th)], 1)   # cosine weighted, +Y
    ao = np.zeros(len(v))
    for k in range(len(v)):
        R = frame(n[k], V(0.3, 0.1, 0.9)); D = L @ R.T; o = v[k] + n[k] * 0.004; hit = 0.0; O = Vector(o)
        for d in D:
            h = tree.ray_cast(O, Vector(d), dist)[3]
            if h is not None: hit += 1 - 0.6 * h / dist
            elif ground and d[1] < -1e-3 and -o[1] / d[1] < dist: hit += (1 + o[1] / d[1] / dist) * 0.7
        ao[k] = 1 - hit / rays
    return np.clip(ao, 0.05, 1)

# ------------------------------------------------------------------------------------------------ skeleton

class Rig:
    def __init__(s, bones):
        """bones: list of (name, parent or None, rest position). Parents first."""
        s.names = [b[0] for b in bones]; s.index = {n: i for i, n in enumerate(s.names)}; s.parent = np.array([-1 if b[1] is None else s.index[b[1]] for b in bones]); s.rest = np.array([b[2] for b in bones], float)
        assert len(bones) <= 40, len(bones); assert all(p < i for i, p in enumerate(s.parent))
    def pos(s, n): return s.rest[s.index[n]]
    def local(s, R, X):
        """World rotations and positions to local quaternions and translations."""
        q, t = np.zeros((len(s.names), 4)), np.zeros((len(s.names), 3))
        for i, p in enumerate(s.parent):
            if p < 0: q[i] = mat_quat(R[i]); t[i] = X[i]
            else: q[i] = mat_quat(R[p].T @ R[i]); t[i] = R[p].T @ (X[i] - X[p])
        return q, t

class Biped:
    """Turns a pose (a dict of channels) into world transforms for the standard bones. Other bones follow their parent;
    override them through `extra(solver, pose, R, X)`.

    Channels (all optional, defaults = bind pose):
      hips (x,y,z offset)  hipsR (pitch,yaw,roll)  spine chest neck head (pitch,yaw,roll, relative to the parent)
      clavL clavR: shoulder joint offset in chest space
      fL fR (x, y, z, pitch, yaw): where the foot stands. y lifts it; +pitch raises the heel about the ball, -pitch the toes about the heel
      knL knR: knee splay (+ is outwards)
      wp, wq: weapon grip position and orientation (quaternion) in chest space. Weapon axes in its own frame: +Y towards the head, +X the striking side
      gR gL: where along the weapon each hand holds, metres from the weapon's origin.  lw rw: 1 = hand on the weapon, 0 = free
      aL aR: free wrist position in chest space (offset from the chest joint)   eL eR: free hand (pitch,yaw,roll) on top of the forearm
      ebL ebR: elbow direction in chest space
    """
    PALM = 0.085
    def __init__(s, rig, extra=None, weapon=True, foot_ball=0.13, foot_heel=-0.06, el=(0.55, -0.55, -0.65)):
        s.rig, s.extra, s.weapon = rig, extra, weapon; p = rig.pos; s.p = p; s.ball, s.heel = foot_ball, foot_heel; s.ankle = p('footL')[1]; s.over = 0.0; s.overs = {}; s.now = 0.0
        s.slides = False   # the left hand gives along the shaft where it cannot reach its place on it, instead of letting go
        s.chestp = p('chest'); d = s.default = {}
        d['hips'] = V(0, 0, 0); d['hipsR'] = d['spine'] = d['chest'] = d['neck'] = d['head'] = d['clavL'] = d['clavR'] = d['eL'] = d['eR'] = V(0, 0, 0)
        for S in 'LR':
            f = p('foot' + S); d['f' + S] = V(f[0], 0, f[2], 0, 6 if S == 'L' else -6); d['kn' + S] = np.array(0.0); d['a' + S] = p('hand' + S) - s.chestp; d['g' + S] = np.array(0.0)
        s.bend = {}
        for S, sx in (('L', 1), ('R', -1)):   # which way the elbow points in the bind pose
            a, b, c = p('arm' + S), p('fore' + S), p('hand' + S); u = norm(c - a); q = (b - a) - u * ((b - a) @ u); s.bend[S] = norm(q) if np.linalg.norm(q) > .05 else norm(V(sx * 0.4, -0.2, -0.85))
        d['ebL'] = V(*el); d['ebR'] = V(-el[0], el[1], el[2]); d['lw'] = np.array(0.0); d['rw'] = np.array(1.0 if weapon else 0.0)
        if weapon:
            fr = weapon_bind(rig); d['wp'] = p('weapon') - s.chestp; d['wq'] = mat_quat(fr)
            s.wbind = fr

    def spine_fk(s, P):
        g = s.rig.index; R, X = {}, {}; R['root'] = np.eye(3); X['root'] = s.p('root').copy(); R['hips'] = euler(P['hipsR']); X['hips'] = s.p('hips') + P['hips']
        for n, q in (('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')):
            R[n] = R[q] @ euler(P[n]); X[n] = X[q] + R[q] @ (s.p(n) - s.p(q))
        return R, X

    def ik(s, a, up_bone, lo_bone, end_bone, target, hint, hint0):
        """Two bones from joint a to target; hint is the world direction the middle joint should bend towards."""
        p0, p1, p2 = s.p(up_bone), s.p(lo_bone), s.p(end_bone); L1, L2 = np.linalg.norm(p1 - p0), np.linalg.norm(p2 - p1); d = target - a; D = np.linalg.norm(d); m = (L1 + L2) * 0.9985
        if D > m: s.over = max(s.over, D - m); s.overs[up_bone] = max(s.overs.get(up_bone, (0,))[0], D - m), s.now; target = a + d / D * m; D = m
        D = max(D, abs(L1 - L2) + 1e-3); u = norm(target - a); h = hint - u * (hint @ u); h = norm(h) if np.linalg.norm(h) > 1e-5 else norm(np.cross(u, V(1, 0, 0)))
        ca = np.clip((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1); mid = a + u * ca * L1 + h * math.sqrt(max(0, 1 - ca * ca)) * L1
        fr = lambda d1, hh: frame(d1, hh)
        R1 = fr(mid - a, h) @ fr(p1 - p0, hint0).T; R2 = fr(target - mid, h) @ fr(p2 - p1, hint0).T; return R1, R2, mid, target

    def solve(s, P):
        P = {**s.default, **P}; R, X = s.spine_fk(P); cR, cX = R['chest'], X['chest']
        # legs
        for S, sx in (('L', 1), ('R', -1)):
            f = P['f' + S]; a = X['hips'] + R['hips'] @ (s.p('leg' + S) - s.p('hips')); yaw = ry(f[4]); piv = V(0, -s.ankle, s.ball if f[3] > 0 else s.heel); foot = V(f[0], s.ankle + f[1], f[2])
            Rf = yaw @ rx(f[3]); ank = foot + yaw @ piv - Rf @ piv; hint = norm(yaw @ V(sx * (0.12 + float(P['kn' + S])), 0, 1)); hint = norm(hint + V(0, 0.25, 0))
            R1, R2, mid, end = s.ik(a, 'leg' + S, 'shin' + S, 'foot' + S, ank, hint, V(0, 0, 1)); R['leg' + S], X['leg' + S], R['shin' + S], X['shin' + S], R['foot' + S], X['foot' + S] = R1, a, R2, mid, Rf, end
        # weapon
        if s.weapon:
            wR = cR @ quat_mat(P['wq']); wX = cX + cR @ P['wp']; d = wR[:, 1]
        # arms
        for S, sx in (('R', -1), ('L', 1)):
            a = cX + cR @ (s.p('arm' + S) + P['clav' + S] - s.chestp); hint = cR @ norm(P['eb' + S]); h0 = s.bend[S]; w = float(P['rw' if S == 'R' else 'lw']) if s.weapon else 0.0
            f0 = norm(s.p('hand' + S) - s.p('fore' + S)); free = cX + cR @ P['a' + S]; tgt = free; Rh = None; slid = float(P.get('g' + S, 0))
            fp = None
            if s.slides and w > 0: tgt = lerp(free, wX + d * float(P['g' + S]), w)
            for it in range((9 if s.slides else 5) if w > 0 else 1):
                R1, R2, mid, end = s.ik(a, 'arm' + S, 'fore' + S, 'hand' + S, tgt, hint, h0); fd = R2 @ f0
                if s.slides: fd = norm(fd + fp) if fp is not None else fd; fp = fd   # settles, where the forearm runs along the shaft and one guess throws the hand to the other side of it
                if w <= 0: break
                g_ = float(P['g' + S])
                if S == 'L' and s.slides: g_ = slid
                grip = wX + d * g_; ax = d if (d @ (R2 @ V(0, 0, 1))) > -0.2 or S == 'R' else -d
                Rg = frame(ax, fd) @ frame(V(0, 0, 1), f0).T; tgt = lerp(free, grip - Rg @ (f0 * s.PALM), w); Rh = Rg
                if S == 'L' and s.slides:
                    far = lambda g: np.linalg.norm(wX + d * g - Rg @ (f0 * s.PALM) - a) - most; most = .985 * sum(np.linalg.norm(s.p(u) - s.p(v)) for u, v in (('foreL', 'armL'), ('handL', 'foreL'))); lo, hi = float(P['gR']), float(P['gL'])
                    if far(hi) > 0:
                        o = wX - Rg @ (f0 * s.PALM) - a; mid_ = float(np.clip(-(o @ d), min(lo, hi) + .12 * (lo < hi), max(lo, hi) - .12 * (lo > hi)))   # the nearest spot of the shaft, a hand's width from the other hand
                        if far(mid_) >= 0: slid = mid_
                        else:
                            u, v = mid_, hi
                            for _ in range(24): m_ = (u + v) / 2; u, v = (m_, v) if far(m_) < 0 else (u, m_)
                            slid = u
                    else: slid = hi
                    tgt = lerp(free, wX + d * slid - Rg @ (f0 * s.PALM), w)
            if s.slides and w > 0: R1, R2, mid, end = s.ik(a, 'arm' + S, 'fore' + S, 'hand' + S, tgt, hint, h0)
            Rf = R2 @ euler(P['e' + S])
            if Rh is not None:
                Rf = Rh if w >= 1 else quat_mat(_nlerp(mat_quat(Rf), mat_quat(Rh), w))
                q = R2.T @ Rf; tw = math.atan2(float((q @ np.cross(f0, V(0, 0, 1))) @ -V(0, 0, 1)), float((q @ V(0, 0, 1)) @ V(0, 0, 1))); R2 = R2 @ axis_angle(f0, np.clip(_twist(q, f0), -2.4, 2.4) * 0.5)
            R['arm' + S], X['arm' + S], R['fore' + S], X['fore' + S], R['hand' + S], X['hand' + S] = R1, a, R2, mid, Rf, end
        if s.weapon: R['weapon'] = wR @ s.wbind.T; X['weapon'] = wX
        g = s.rig; J = len(g.names); RR, XX = np.zeros((J, 3, 3)), np.zeros((J, 3))
        for i, n in enumerate(g.names):
            if n in R: RR[i], XX[i] = R[n], X[n]
            else: q = g.parent[i]; RR[i] = RR[q]; XX[i] = XX[q] + RR[q] @ (g.rest[i] - g.rest[q])
        if s.extra: s.extra(s, P, RR, XX)
        return RR, XX

def _twist(R, axis):
    q = mat_quat(R); return 2 * math.atan2(float(q[:3] @ norm(axis)), float(q[3])) if q[3] >= 0 else 2 * math.atan2(-float(q[:3] @ norm(axis)), -float(q[3]))
def _nlerp(a, b, t):
    if a @ b < 0: b = -b
    return norm(a * (1 - t) + b * t)

def weapon_bind(rig):
    """Weapon frame in the bind pose: the shaft lies along the closed fist (+Z), the striking side continues the forearm."""
    f = norm(rig.pos('handR') - rig.pos('foreR')); return frame(V(0, 0, 1), f)

# ------------------------------------------------------------------------------------------------ animation

def pchip(ts, ys, t, loop=False):
    """Monotone cubic through keys: flows through keys on the way, settles at extremes, never overshoots by itself."""
    ts = np.asarray(ts, float); ys = np.asarray(ys, float); n = len(ts)
    if n == 1: return ys[0]
    if loop:
        T = ts[-1] - ts[0]; ts = np.concatenate([[ts[-2] - T], ts, [ts[1] + T]]); ys = np.concatenate([ys[-2:-1], ys, ys[1:2]]); n += 2
    h = np.diff(ts); dl = np.diff(ys, axis=0) / h.reshape((-1,) + (1,) * (ys.ndim - 1)); m = np.zeros_like(ys)
    for i in range(1, n - 1):
        w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; a, b = dl[i - 1], dl[i]; ok = a * b > 0
        m[i] = np.where(ok, (w1 + w2) / np.where(ok, w1 / np.where(a == 0, 1, a) + w2 / np.where(b == 0, 1, b), 1), 0)
    i = int(np.clip(np.searchsorted(ts, t, 'right') - 1, 0, n - 2)); u = np.clip((t - ts[i]) / h[i], 0, 1); u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h[i] * m[i + 1]

class Clip:
    """keys: list of (time, pose). Channels missing from a pose keep the previous key's value.
    World helpers inside a pose, converted to chest space when the clip is compiled:
      W = (grip xyz, shaft direction, striking direction) in character space;  C = the same in chest space
      LW / RW = free wrist position in character space.  LH / RH = (finger direction, palm direction) of a free hand in character space
      (needs biped.palm = {'L': rest palm direction, 'R': ...}).
    func(t, pose) may adjust the sampled pose (breathing, gaits)."""
    def __init__(s, name, length, keys, loop=False, func=None, wind=(0, 0, 0), contact=None, world=False, post=None, warm=None):
        s.name, s.length, s.keys, s.loop, s.func, s.wind, s.contact, s.world, s.post, s.warm = name, length, keys, loop, func, wind, contact, world, post, warm
    def times(s):
        n = int(math.floor(s.length * FPS + 1e-6)); t = [i / FPS for i in range(n + 1)]
        if s.length - t[-1] > 1e-4: t.append(s.length)
        return np.array(t)
    def compile(s, biped):
        full, prev = [], dict(biped.default)
        for t, p in s.keys:
            q = {**prev, **{k: np.asarray(v, float) for k, v in p.items() if k not in ('W', 'C', 'LW', 'RW', 'LH', 'RH')}}
            R, X = biped.spine_fk(q); cR, cX = R['chest'], X['chest']
            if 'W' in p: g, d, st = p['W']; q['wp'] = cR.T @ (np.asarray(g, float) - cX); q['wq'] = mat_quat(cR.T @ frame(d, st)); q['_w'] = np.concatenate([g, mat_quat(frame(d, st))])
            elif 'C' in p: g, d, st = p['C']; q['wp'] = np.asarray(g, float); q['wq'] = mat_quat(frame(d, st)); q['_w'] = np.concatenate([cX + cR @ q['wp'], mat_quat(cR @ frame(d, st))])
            elif s.world and '_w' not in q and 'wp' in q: q['_w'] = np.concatenate([cX + cR @ q['wp'], mat_quat(cR @ quat_mat(q['wq']))])
            for S in 'LR':
                if S + 'W' in p: q['a' + S] = cR.T @ (np.asarray(p[S + 'W'], float) - cX)
            for S in 'LR':
                if S + 'H' in p:
                    fd, pd = p[S + 'H']; f0 = norm(biped.p('hand' + S) - biped.p('fore' + S)); Rw, _ = biped.solve({k: v for k, v in q.items() if not k.startswith('_')}); M = Rw[biped.rig.index['fore' + S]].T @ frame(fd, pd) @ frame(f0, biped.palm[S]).T
                    q['e' + S] = np.degrees(V(math.asin(np.clip(-M[1, 2], -1, 1)), math.atan2(M[0, 2], M[2, 2]), math.atan2(M[1, 0], M[1, 1])))
            full.append((t, q)); prev = {k: v for k, v in q.items()}
        s.ts = [t for t, _ in full]; ch = [k for k in full[0][1] if not k.startswith('_')]; s.ch = {k: np.array([q[k] for _, q in full]) for k in ch}
        if s.world: s.ch['_w'] = np.array([q['_w'] for _, q in full])
        for k in ('wq',) + (('_w',) if s.world else ()):
            if k in s.ch:
                a = s.ch[k]; o = 3 if k == '_w' else 0
                for i in range(1, len(a)):
                    if a[i, o:] @ a[i - 1, o:] < 0: a[i, o:] *= -1
    def pose(s, t, biped):
        if s.loop: t = t % s.length if t < s.length - 1e-9 else t - s.length
        P = {k: pchip(s.ts, v, t, s.loop and len(s.ts) > 2) for k, v in s.ch.items()}
        if 'wq' in P: P['wq'] = norm(P['wq'])
        if s.world:
            w = P.pop('_w'); R, X = biped.spine_fk({**biped.default, **P}); P['wp'] = R['chest'].T @ (w[:3] - X['chest']); P['wq'] = mat_quat(R['chest'].T @ quat_mat(w[3:]))
        if s.func: P = s.func(t, P) or P
        return P

def gait(ph, stance, z0, z1, lift, strike=-18, toeoff=48, fold=55, x=0.0, yaw=0.0):
    """One foot's channel (x, y, z, pitch, yaw) at phase ph (0 = heel strike). While planted it moves from z0 to z1 at constant speed.
    Stride speed in m/s = (z0 - z1) / (stance * cycle length)."""
    ph = ph % 1.0; v = (z1 - z0) / stance
    if ph < stance:
        u = ph / stance; z = z0 + v * ph; pit = strike * (1 - smooth(0, 0.22, u)) + toeoff * smooth(0.55, 1.0, u) ** 1.2; return V(x, 0, z, pit, yaw)
    w = 1 - stance; u = (ph - stance) / w; u2, u3 = u * u, u ** 3; m = v * w
    z = (2 * u3 - 3 * u2 + 1) * z1 + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * z0 + (u3 - u2) * m; y = lift * math.sin(math.pi * u ** 0.85) ** 1.3
    pit = pchip([0, 0.3, 0.72, 1], [[toeoff], [fold], [strike * 0.6], [strike]], u)[0]; return V(x, y, z, pit, yaw)

# ------------------------------------------------------------------------------------------------ secondary motion

class Chains:
    """Damped pendulums hanging from the animated skeleton. Each chain: bones [b0, b1..], tip = rest position of the last bone's end,
    freq (Hz, how strongly it keeps its shape), damp (ratio), grav, drag (how much wind it catches), rad (keeps this far from the legs), hang (0 = stiff with the body, 1 = always hangs down),
    out + keep (direction in the parent's frame this chain may not cross back over, and the least distance from the parent along it)."""
    SUB = 8
    def __init__(s, rig, chains, legs=0.0, floor=0.03):
        s.rig, s.ch, s.floor, s.legs = rig, chains, floor, legs; s.C = len(chains); g = rig.index
        s.depth = max(len(c['bones']) for c in chains); D = s.depth; s.b = -np.ones((s.C, D), int); s.v = np.zeros((s.C, D, 3)); s.on = np.zeros((s.C, D), bool)
        for i, c in enumerate(chains):
            pts = [rig.pos(b) for b in c['bones']] + [np.asarray(c['tip'], float)]
            for k, b in enumerate(c['bones']): s.b[i, k] = g[b]; s.v[i, k] = pts[k + 1] - pts[k]; s.on[i, k] = True
        s.L = np.linalg.norm(s.v, axis=2); get = lambda k, d: np.array([c.get(k, d) for c in chains], float)
        s.k = (2 * math.pi * get('freq', 2.5)) ** 2; s.d = 2 * get('damp', 0.35) * 2 * math.pi * get('freq', 2.5); s.g = get('grav', 9.8); s.w = get('drag', 1.0); s.inh = get('inherit', 0.5); s.hang = get('hang', 0.5); s.lim = np.radians(get('limit', 65)); s.rad = get('rad', 0.0); s.root = rig.parent[s.b[:, 0]]
        o = np.array([c.get('out', (0, 0, 0)) for c in chains], float); s.out = norm(o); s.keep = np.where(np.linalg.norm(o, axis=1) > 0, get('keep', 0.1), -9.0)   # cloth may not slip behind the leg it hangs in front of
        s.gain = np.array([[c.get('soft', 0.6) ** k for k in range(D)] for c in chains])
        s.legb = [(g['leg' + a], g['shin' + a], g['foot' + a]) for a in 'LR'] if 'legL' in g else []

    @staticmethod
    def outw(R, o):
        d = R @ o; d = d * np.array([1, 0, 1.0]); n = np.linalg.norm(d); return d / n if n > 1e-6 else d

    def run(s, frames, dt, wind=(0, 0, 0), loop=False, warm=1.0, wind_fn=None):
        """frames: list of (R, X) per sample (spacing dt array). Fills in the chain bones. Returns the frames."""
        n = len(frames); sub = s.SUB; state = None; wind = np.asarray(wind, float); seq = []
        if loop: seq = [(i, (i + 1) % (n - 1), dt[i]) for _ in range(max(3, int(math.ceil(2.5 / sum(dt))))) for i in range(n - 1)]
        else: seq = [(0, 0, 1 / FPS)] * int(warm * FPS) + [(i, i + 1, dt[i]) for i in range(n - 1)]
        R0, X0 = frames[0]; p = np.zeros((s.C, s.depth, 3)); 
        a, Rp = X0[s.root] + np.einsum('cij,cj->ci', R0[s.root], s.rig.rest[s.b[:, 0]] - s.rig.rest[s.root]), R0[s.root]
        for k in range(s.depth): a = a + np.einsum('cij,cj->ci', Rp, s.v[:, k]); p[:, k] = a
        vel = np.zeros_like(p); out = {}; mark = len(seq) - (n - 1); clock = 0.0; last = None
        if mark <= 0 or not loop: out[0] = None
        for si, (i, j, h) in enumerate(seq):
            if si == mark: out[0] = p.copy()
            Ra, Xa = frames[i]; Rb, Xb = frames[j]; dd = h / sub
            for q in range(sub):
                u = (q + 1) / sub; base = np.array([lerp(Xa[r], Xb[r], u) + quat_mat(_nlerp(mat_quat(Ra[r]), mat_quat(Rb[r]), u)) @ (s.rig.rest[s.b[c, 0]] - s.rig.rest[r]) for c, r in enumerate(s.root)]) if i != j else np.array([Xb[r] + Rb[r] @ (s.rig.rest[s.b[c, 0]] - s.rig.rest[r]) for c, r in enumerate(s.root)])
                Rp = np.array([quat_mat(_nlerp(mat_quat(Ra[r]), mat_quat(Rb[r]), u)) if i != j else Rb[r] for r in s.root]); a = base
                if last is not None:   # part of the body's own motion is carried straight into the cloth
                    lb, lR = last; D = np.einsum('cij,ckj->cik', Rp, lR); mv = np.einsum('cij,ckj->cki', D, p - lb[:, None]) + base[:, None] - p; p = p + mv * s.inh[:, None, None]
                last = (base, Rp); lean = Rp; Rp = np.array([swing(Rp[c][:, 1], norm(lerp(norm(Rp[c][:, 1]), V(0, 1, 0), s.hang[c]) + V(0, 1e-3, 1e-3))) @ Rp[c] for c in range(s.C)])   # when the body tips over, the shape to return to tips less
                wv = wind if wind_fn is None else wind + wind_fn(clock); clock += dd
                for k in range(s.depth):
                    on = s.on[:, k]; rest = np.einsum('cij,cj->ci', Rp, s.v[:, k]); t = a + rest; kk = (s.k * s.gain[:, k])[:, None]; dm = (s.d * s.gain[:, k] ** 0.5)[:, None]
                    acc = kk * (t - p[:, k]) - dm * vel[:, k] + s.w[:, None] * 2.2 * (wv - vel[:, k]); acc[:, 1] -= s.g; vel[:, k] += acc * dd; old = p[:, k].copy(); x = old + vel[:, k] * dd
                    free = x.copy(); od = np.array([s.outw(Rb[r], s.out[c]) for c, r in enumerate(s.root)]); ctr = np.array([lerp(Xa[r], Xb[r], u) for r in s.root]); gap = s.keep - np.einsum('cj,cj->c', x - ctr, od); x = x + od * np.maximum(gap, 0)[:, None]
                    if s.legs > 0:
                        for (l0, l1, l2) in s.legb:
                            A = [lerp(Xa[m], Xb[m], u) for m in (l0, l1, l2)]
                            for e0, e1 in ((A[0], A[1]), (A[1], A[2])):
                                ab = e1 - e0; tt = np.clip(((x - e0) @ ab) / (ab @ ab), 0, 1); c = e0 + tt[:, None] * ab; dv = x - c; dl = np.linalg.norm(dv, axis=1); r = s.rad * (1.3 if k == 0 else 1.0); hit = (dl < r) & (s.rad > 0)
                                if hit.any(): x[hit] = c[hit] + norm(dv[hit] / np.maximum(dl[hit], 1e-5)[:, None] + od[hit] * 1.2) * r[hit][:, None]
                    ref = norm(norm(rest) + V(0, -1.0, 0)); q0 = norm(x - a); ang = np.arccos(np.clip(np.einsum('cj,cj->c', q0, ref), -1, 1)); far = ang > s.lim
                    for c in np.where(far)[0]: x[c] = a[c] + axis_angle(np.cross(ref[c], q0[c]) + 1e-9, s.lim[c]) @ ref[c] * s.L[c, k]
                    push = (x - free) / dd * 0.85; ps = np.linalg.norm(push, axis=1, keepdims=True); push = push * np.minimum(1, 9.0 / np.maximum(ps, 1e-6)); x[:, 1] = np.maximum(x[:, 1], s.floor); dv = x - a; x = a + dv / np.maximum(np.linalg.norm(dv, axis=1), 1e-6)[:, None] * s.L[:, k][:, None]; x[:, 1] = np.maximum(x[:, 1], s.floor * 0.5)
                    vv = (x - old) / dd; sp = np.linalg.norm(vv, axis=1, keepdims=True); vel[:, k] = vv * np.minimum(1, 9.0 / np.maximum(sp, 1e-6)) - push; p[:, k] = np.where(on[:, None], x, p[:, k])
                    Rp = np.array([swing(rest[c], x[c] - a[c]) @ Rp[c] if on[c] else Rp[c] for c in range(s.C)]); a = np.where(on[:, None], x, a)
            if si >= mark: out[si - mark + 1] = p.copy()
        if out.get(0) is None: out[0] = p.copy() if n == 1 else None
        if out[0] is None:   # one-shot: state at the end of the warm-up
            out[0] = s._warm(frames[0], wind, warm)
        if loop:             # remove the last trace of drift
            e = out[n - 1] - out[0]
            for m in range(n): out[m] = out[m] - e * (m / (n - 1))
        for m in range(n): s._apply(frames[m], out[m])
        return frames

    def _warm(s, fr, wind, warm):
        f = [(fr[0].copy(), fr[1].copy()) for _ in range(4)]; g = Chains.run(s, f, [1 / FPS] * 3, wind, loop=True) ; return np.array([[f[0][1][s.b[c, k]] * 0 + s._end[c, k] for k in range(s.depth)] for c in range(s.C)])

    def _apply(s, fr, p):
        R, X = fr; s._end = p.copy()
        for c in range(s.C):
            r = s.root[c]; Rp = R[r]; a = X[r] + R[r] @ (s.rig.rest[s.b[c, 0]] - s.rig.rest[r])
            for k in range(s.depth):
                if not s.on[c, k]: break
                b = s.b[c, k]; Rp = swing(Rp @ s.v[c, k], p[c, k] - a) @ Rp; R[b] = Rp; X[b] = a; a = a + Rp @ s.v[c, k]
        # anything parented to a chain bone rides along
        done = set(s.b[s.b >= 0].tolist())
        for i, q in enumerate(s.rig.parent):
            if q in done and i not in done: R[i] = R[q]; X[i] = X[q] + R[q] @ (s.rig.rest[i] - s.rig.rest[q]); done.add(i)

def solve_all(clip, biped, ts):
    """Solves every sample; clip.overs holds, per limb, how far a target was out of reach (metres) and when."""
    biped.over = 0.0; biped.overs = {}; fr = []
    for t in ts: biped.now = float(t); fr.append(biped.solve(clip.pose(t, biped)))
    clip.over = biped.over; clip.overs = {k: (round(d * 100, 1), round(t, 2)) for k, (d, t) in biped.overs.items() if d > .015}; return fr

def bake(clip, biped, chains=None):
    """Samples a clip: returns times and a list of world (R, X)."""
    clip.compile(biped); ts = clip.times(); fr = solve_all(clip, biped, ts)
    for c in (chains or []): c.run(fr, np.diff(ts), clip.wind if clip.wind is not None else (0, 0, 0), clip.loop)
    if clip.post: clip.post(ts, fr, biped)
    return ts, fr

# ------------------------------------------------------------------------------------------------ export

def write_glb(path, model, rig, clips, name):
    """clips: list of (name, times, frames[(R, X)]). Translation tracks are written only for bones that move."""
    buf = bytearray(); views, acc = [], []
    def add(a, comp, typ, target=None, mm=False, normalized=False):
        a = np.ascontiguousarray(a)
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes}
        if target: v['target'] = target
        views.append(v); buf.extend(a.tobytes()); x = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
        if normalized: x['normalized'] = True
        if mm: x['min'], x['max'] = [float(q) for q in np.atleast_1d(a.min(0))], [float(q) for q in np.atleast_1d(a.max(0))]
        acc.append(x); return len(acc) - 1
    f32 = lambda x: np.asarray(x, np.float32); m = model
    at = {'POSITION': add(f32(m.v), 5126, 'VEC3', 34962, True), 'NORMAL': add(f32(m.n), 5126, 'VEC3', 34962),
          'COLOR_0': add(f32(np.concatenate([np.clip(m.col, 0, 1), m.ao[:, None]], 1)), 5126, 'VEC4', 34962),
          'TEXCOORD_0': add(f32(np.clip(np.stack([m.rough, m.metal], 1), 0, 1)), 5126, 'VEC2', 34962), 'TEXCOORD_1': add(f32(np.clip(np.stack([m.emis, m.trans], 1), 0, 1)), 5126, 'VEC2', 34962),
          'JOINTS_0': add(np.concatenate([m.j, np.zeros_like(m.j)], 1).astype(np.uint8), 5121, 'VEC4', 34962), 'WEIGHTS_0': add(f32(np.concatenate([m.w, np.zeros_like(m.w)], 1)), 5126, 'VEC4', 34962)}
    ind = add(m.f.astype(np.uint16 if len(m.v) < 65536 else np.uint32).ravel(), 5123 if len(m.v) < 65536 else 5125, 'SCALAR', 34963); J = len(rig.names); ibm = np.tile(np.eye(4, dtype=np.float32), (J, 1, 1)); ibm[:, 3, :3] = -rig.rest
    ib = add(ibm.reshape(J, 16), 5126, 'MAT4'); nodes = []
    for i, n in enumerate(rig.names):
        p = rig.parent[i]; t = rig.rest[i] - (rig.rest[p] if p >= 0 else 0); d = {'name': n, 'translation': [round(float(x), 6) for x in t], 'rotation': [0, 0, 0, 1]}; k = [int(c) for c in np.where(rig.parent == i)[0]]
        if k: d['children'] = k
        nodes.append(d)
    nodes.append({'name': name, 'mesh': 0, 'skin': 0}); anims = []
    for cname, ts, fr in clips:
        ti = add(f32(ts), 5126, 'SCALAR', mm=True); Q = np.zeros((len(ts), J, 4)); T = np.zeros((len(ts), J, 3)); sam, chn = [], []
        for k, (R, X) in enumerate(fr):
            Q[k], T[k] = rig.local(R, X)
            if k: flip = np.einsum('ij,ij->i', Q[k], Q[k - 1]) < 0; Q[k][flip] *= -1
        for i in range(J):
            sam.append({'input': ti, 'output': add(np.round(Q[:, i] * 32767).astype(np.int16), 5122, 'VEC4', normalized=True), 'interpolation': 'LINEAR'}); chn.append({'sampler': len(sam) - 1, 'target': {'node': i, 'path': 'rotation'}}); r = rig.rest[i] - (rig.rest[rig.parent[i]] if rig.parent[i] >= 0 else 0)
            if np.abs(T[:, i] - r).max() > 5e-4: sam.append({'input': ti, 'output': add(f32(T[:, i]), 5126, 'VEC3'), 'interpolation': 'LINEAR'}); chn.append({'sampler': len(sam) - 1, 'target': {'node': i, 'path': 'translation'}})
        anims.append({'name': cname, 'samplers': sam, 'channels': chn})
    doc = {'asset': {'version': '2.0', 'generator': 'candlemourn tools/art'}, 'scene': 0, 'scenes': [{'nodes': [0, J]}], 'nodes': nodes, 'meshes': [{'name': name, 'primitives': [{'attributes': at, 'indices': ind, 'material': 0}]}],
           'materials': [{'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}}], 'skins': [{'joints': list(range(J)), 'skeleton': 0, 'inverseBindMatrices': ib}], 'animations': anims, 'bufferViews': views, 'accessors': acc, 'buffers': [{'byteLength': len(buf)}]}
    if not anims: del doc['animations']
    while len(buf) % 4: buf.append(0)
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as h: h.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))

def finish(name, model, rig, clips, repo):
    """Writes the raw GLB, packs it into public/assets/char and prints a summary."""
    import os, subprocess, tempfile
    raw = os.path.join(tempfile.gettempdir(), f'{name}.raw.glb'); out = os.path.join(repo, 'public/assets/char', f'{name}.glb'); os.makedirs(os.path.dirname(out), exist_ok=True); write_glb(raw, model, rig, clips, name)
    print(subprocess.run(['node', os.path.join(repo, 'tools/pack.mjs'), raw, out], capture_output=True, text=True, cwd=repo)); print(name, model.tris, 'triangles', len(model.v), 'vertices', len(rig.names), 'bones'); return out

def outward_ring(p, path):
    """Orients a closed ring of cloth so it faces away from its own core path."""
    c = p.v[p.f].mean(1); d = np.linalg.norm(c[:, None] - np.asarray(path)[None], axis=2).argmin(1); a, b, e = p.v[p.f[:, 0]], p.v[p.f[:, 1]], p.v[p.f[:, 2]]
    if np.einsum('ij,ij->i', c - np.asarray(path)[d], np.cross(b - a, e - a)).sum() < 0: p.f = p.f[:, ::-1].copy()
    return p
