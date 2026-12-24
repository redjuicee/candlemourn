"""Cloth for painted bodies: a sheet is a grid (rows, columns, xyz); Blender lets it hang, this makes it a piece with two sides, a rim, tears and thread coordinates.

    G = hang(G, pin, colliders)                       the solver, rows and columns stay what they were
    out, inn = cloth('mantle', G, ...)                two Pieces: what is seen (with the rim) and the lining, which gets few triangles and little room in the square
  Masks of both: 0 along the columns (u), 1 along the rows (v, 0 at the top), 2 distance to the nearest edge (1 = 6 cm and more), 3 what `extra` says.
"""
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from hi import *
from hi import _hash

def quads(m, n, closed=False):
    a, b = np.meshgrid(np.arange(m - 1), np.arange(n if closed else n - 1), indexing='ij'); c = (b + 1) % n; return np.stack([a * n + b, (a + 1) * n + b, (a + 1) * n + c, a * n + c], -1).reshape(-1, 4)
def tri(q): return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def hang(G, pin, colliders, closed=False, **k):
    m, n = G.shape[:2]; return drape(G.reshape(-1, 3), quads(m, n, closed), np.asarray(pin).reshape(-1), colliders, **k).reshape(m, n, 3)
def upsample(G, ky, kx, closed=False):
    m, n = G.shape[:2]; y = np.linspace(0, m - 1, (m - 1) * ky + 1); x = np.arange(n * kx) / kx if closed else np.linspace(0, n - 1, (n - 1) * kx + 1); Y, X = np.meshgrid(y, x, indexing='ij'); pad = 6; H = np.concatenate([2 * G[:1] - G[pad:0:-1], G, 2 * G[-1:] - G[-2:-pad - 2:-1]], 0)   # odd reflection: edges keep their slope
    H = np.concatenate([H[:, -pad:], H, H[:, :pad]], 1) if closed else np.concatenate([2 * H[:, :1] - H[:, pad:0:-1], H, 2 * H[:, -1:] - H[:, -2:-pad - 2:-1]], 1); return np.stack([ndi.map_coordinates(H[..., k], [Y + pad, X + pad], order=3, mode='nearest') for k in range(3)], -1)
def border(f):
    """Edges with one triangle only, in its direction."""
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); s = np.sort(e, 1); _, i, c = np.unique(s, axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
def compact(v, f, *more): u, i = np.unique(f, return_inverse=True); return (v[u], i.reshape(f.shape), *[a[u] for a in more])
def rimmed(v, f, by, round_=True):
    """The outer side of an open sheet with its cut edge: three rows round the rim, or one flat strip."""
    n = vnormals(v, f); e = border(f); o = v + n * by / 2; b, k = np.unique(e, return_inverse=True); k = k.reshape(-1, 2); t = np.zeros((len(b), 3)); w = np.cross(v[e[:, 1]] - v[e[:, 0]], n[e[:, 0]]); np.add.at(t, k[:, 0], w); np.add.at(t, k[:, 1], w); t = norm(t)
    ang = np.linspace(np.pi / 2, -np.pi / 2, 5) if round_ else np.array([np.pi / 2, -np.pi / 2]); V_ = [o]; F_ = [f]; base = len(v)
    for a in ang: V_.append(v[b] + n[b] * np.sin(a) * by / 2 + t * (np.cos(a) * by * .5))
    for r in range(len(ang) - 1): p, q = base + r * len(b), base + (r + 1) * len(b); F_ += [np.stack([p + k[:, 1], p + k[:, 0], q + k[:, 0]], 1), np.stack([p + k[:, 1], q + k[:, 0], q + k[:, 1]], 1)]
    return np.concatenate(V_), np.concatenate(F_), np.concatenate([np.arange(len(v))] + [b] * len(ang))

def fewer_at(v, f, tris, U):
    """Like fewer(), and every corner that is left still knows its place (u, v) in the cloth: the numbers ride along as vertex groups, u as a point on a circle, so a closed sheet has no seam."""
    fresh(); o = obj(v, f); T = np.c_[np.cos(U[:, 0] * 2 * np.pi) * .45 + .5, np.sin(U[:, 0] * 2 * np.pi) * .45 + .5, U[:, 0], U[:, 1]]
    for k in range(4):
        g = o.vertex_groups.new(name=str(k)); add = g.add; [add((i,), x, 'REPLACE') for i, x in enumerate(T[:, k].tolist())]
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(1, len(f))); m.use_collapse_triangulate = True; a, b = take(o); me = o.evaluated_get(bl().context.evaluated_depsgraph_get()).to_mesh(); Q = np.zeros((len(a), 4))
    for i, x in enumerate(me.vertices):
        for g in x.groups: Q[i, g.group] = g.weight
    return a, b, Q
def cloth(tag, G, closed=False, by=.010, step=.0045, keep=None, tris=900, inner=350, outward=None, weights=None, density=1.0, lining=.45, extra=None, bones=None, ripple=None, soften=4, gores=1):
    """keep(u, v, P) > 0 is cloth, the rest is torn away. ripple(u, v, P) metres along the normal: what the solver is too coarse for."""
    m, n = G.shape[:2]; d = lambda a: np.linalg.norm(np.diff(a, axis=0), axis=-1).mean(); ky = max(1, round(d(G) / step)); kx = max(1, round(d(G.transpose(1, 0, 2)) / step)); H = upsample(G, ky, kx, closed); M_, N_ = H.shape[:2]
    v = H.reshape(-1, 3); f = tri(quads(M_, N_, closed)); U = np.stack(np.meshgrid(np.linspace(0, 1, M_), np.arange(N_) / (N_ if closed else N_ - 1), indexing='ij')[::-1], -1).reshape(-1, 2)
    nn = vnormals(v, f); ref = v * [1, 0, 1] if outward is None else outward(v)
    if (nn * ref).sum() < 0: f = f[:, ::-1]; nn = -nn
    if ripple is not None: v = v + nn * ripple(U[:, 0], U[:, 1], v.astype(np.float32))[:, None]
    if keep is not None:
        ok = keep(U[:, 0], U[:, 1], v.astype(np.float32)) > 0; f = f[ok[f].all(1)]; f = biggest_faces(v, f); v, f, U = compact(v, f, U)
        for _ in range(soften): e = border(f); s = np.zeros_like(v); c = np.zeros(len(v)); [(np.add.at(s, e[:, a], v[e[:, 1 - a]]), np.add.at(c, e[:, a], 1)) for a in (0, 1)]; on = c >= 2; v[on] = v[on] * .5 + s[on] / c[on][:, None] * .5
    edge = cKDTree(v[np.unique(border(f))]).query(v)[0]; ex = np.zeros(len(v)) if extra is None else extra(U[:, 0], U[:, 1], v); mask = np.c_[U, sat(edge / .06), ex].astype(np.float32)
    fv, ff, at = rimmed(v, f, by); a = Piece(fv, ff, tag, bones, mask[at], tris, density); lv, lf, Q = fewer_at(v, f, tris * .88, U); a.at = Q; a.rim = (len(lv), by); lv, lf, _ = rimmed(lv, lf, by, False); a.low = (lv, lf); a.weights = weights; a.flat = Flat(H, U, v, closed, gores)
    b = Piece(v - vnormals(v, f) * by / 2, f[:, ::-1], tag + '_in', bones, mask, inner, density * lining); lv, lf, b.at = fewer_at(v, f, inner, U); b.low = (lv - vnormals(lv, lf) * by * .5, lf[:, ::-1]); b.weights = weights; b.flat = a.flat; return a, b

def biggest_faces(v, f):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([f[:, :2], f[:, 1:]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(v), len(v))), directed=False); c = np.bincount(l[f[:, 0]]); return f[l[f[:, 0]] == c.argmax()]
def thicken(G, closed=False, by=.02):
    """A sheet as something for the next one to lie on."""
    f = tri(quads(*G.shape[:2], closed)); v = G.reshape(-1, 3); n = vnormals(v, f); m = len(v); e = border(f); return np.concatenate([v + n * by / 2, v - n * by / 2]), np.concatenate([f, f[:, ::-1] + m, np.stack([e[:, 1], e[:, 0], e[:, 0] + m], 1), np.stack([e[:, 1], e[:, 0] + m, e[:, 1] + m], 1)])

class Flat:
    """The sheet laid out as it was cut: metres along rows and columns, in `gores` pieces side by side, so that one sheet is one island and not a hundred."""
    def __init__(s, H, U, v, closed, gores):
        w = np.linalg.norm(np.diff(H, axis=1), axis=2).sum(1); s.sheet = 0; s.wide = ndi.gaussian_filter1d(w, 6, mode='nearest'); s.long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=2).mean(1))]; s.closed, s.gores = closed, gores
    def __call__(s, lv, lf):
        """Gives (corner's old number, uv in metres, faces)."""
        Q = s.at; u = np.arctan2(Q[:, 1] - .5, Q[:, 0] - .5) / (2 * np.pi) % 1 if s.closed else Q[:, 2]; t = Q[:, 3]; F = u[lf]
        if s.closed: F = F - np.round(F - F[:, :1]); F -= np.floor(F.mean(1, keepdims=True))
        g = np.clip((F.mean(1) * s.gores).astype(int), 0, s.gores - 1); r = t[lf] * (len(s.wide) - 1); at = np.interp(r, np.arange(len(s.wide)), s.wide); y = np.interp(r, np.arange(len(s.long)), s.long); X = (F - (g[:, None] + .5) / s.gores) * at + g[:, None] * 9.0
        key = np.c_[lf.ravel(), g.repeat(3), np.round(F.ravel() * 4096)].astype(np.int64); _, k, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return lf.ravel()[k], np.c_[X.ravel(), y.ravel()][k], inv.reshape(-1, 3)
    def with_rim(s, lv, lf, by):
        """The same for what rimmed(.., False) made: its strip is folded out beyond the edge."""
        e0 = lf.max(1); nb = 0; n = s.sheet if hasattr(s, 'sheet') else 0; inner = (lf < n).all(1); m, uv, f = s(lv[:n], lf[inner]); src = lf[inner]; seen = {}
        for q, r in zip(src, f):
            for a in range(3): seen[(q[a], q[(a + 1) % 3])] = (r[a], r[(a + 1) % 3], r[(a + 2) % 3])
        e = border(src); b, k = np.unique(e, return_inverse=True); k = k.reshape(-1, 2); nb = len(b); C = np.array([seen[tuple(x)] for x in e]); d = uv[C[:, 1]] - uv[C[:, 0]]; o = np.c_[d[:, 1], -d[:, 0]]; o *= np.sign(((uv[C[:, 0]] - uv[C[:, 2]]) * o).sum(1, keepdims=True)); o = o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9); acc = np.zeros_like(uv); np.add.at(acc, C[:, 0], o); np.add.at(acc, C[:, 1], o); new = np.full(len(uv), -1); ids = np.unique(C[:, :2]); new[ids] = len(uv) + np.arange(len(ids)); at = np.searchsorted(b, m[ids]); L = np.linalg.norm(acc[ids], axis=1, keepdims=True)
        m2 = n + nb + at; F2 = np.concatenate([np.stack([C[:, 1], C[:, 0], new[C[:, 0]]], 1), np.stack([C[:, 1], new[C[:, 0]], new[C[:, 1]]], 1)]); return np.r_[m, m2], np.concatenate([uv, uv[ids] + acc[ids] / np.maximum(L, 1e-9) * by]), np.concatenate([f, F2])

def lay(pieces, size=2048, gap=3, cost=7.0):
    """Like hi.low(), but sheets keep the shape they were cut in, and every other piece is unwrapped by itself before all of them are packed together."""
    import xatlas; parts = []
    for p in pieces:
        a, b = p.low if p.low is not None else fewer(p.v, p.f, p.tris); n = vnormals(a, b); flat = getattr(p, 'flat', None)
        if flat is not None:
            rim = getattr(p, 'rim', None); flat.at = p.at; flat.sheet = rim[0] if rim else 0; m, uv, f = flat.with_rim(a, b, rim[1]) if rim else flat(a, b); uv = uv + (_hash(np.arange(len(uv)), m, 0 * m, 3)[:, None] - .5) * 4e-5
        else:
            at = xatlas.Atlas(); at.add_mesh(a.astype(np.float32), b.astype(np.uint32), n.astype(np.float32)); c = xatlas.ChartOptions(); c.max_iterations = 4; c.normal_deviation_weight = 1.0; c.max_cost = cost; o = xatlas.PackOptions(); o.texels_per_unit = 1000; o.padding = 2; at.generate(c, o); m, f, uv = at[0]; m, f, uv = m.astype(int), f.astype(int), uv * [at.width, at.height] / 1000
        parts.append((a, b, n, m, uv * p.density, f))
    area = sum(np.abs(np.cross(np.c_[q[4][q[5][:, 1]] - q[4][q[5][:, 0]], np.zeros(len(q[5]))], np.c_[q[4][q[5][:, 2]] - q[4][q[5][:, 0]], np.zeros(len(q[5]))])[:, 2]).sum() / 2 for q in parts); lo, hi_ = size * math.sqrt(.35 / area), size * math.sqrt(.92 / area); best = None
    held = [(q[4].astype(np.float32), q[5].astype(np.uint32)) for q in parts]   # kept: xatlas takes two meshes at the same address for one and the same
    for k in range(7):
        mid = (lo + hi_) / 2; at = xatlas.Atlas(); [at.add_uv_mesh(*q) for q in held]; o = xatlas.PackOptions(); o.resolution = size; o.padding = gap; o.bilinear = True; o.rotate_charts = True; o.texels_per_unit = mid; o.bruteForce = False; at.generate(xatlas.ChartOptions(), o)
        if at.atlas_count > 1 or max(at.width, at.height) > size: hi_ = mid
        else: lo, best = mid, at
    at = best; L = Low(); vs, ns, us, fs, ps, n = [], [], [], [], [], 0
    for k, (a, b, nn, m0, _, _) in enumerate(parts): m, f, uv = at[k]; m = m0[m.astype(int)]; vs.append(a[m]); ns.append(nn[m]); us.append(uv * [at.width / size, at.height / size]); fs.append(f.astype(int) + n); ps.append(np.full(len(m), k)); n += len(m)
    L.v, L.n, L.uv, L.f, L.piece = np.concatenate(vs), np.concatenate(ns), np.concatenate(us), np.concatenate(fs), np.concatenate(ps)
    e, g = L.v[L.f[:, 1]] - L.v[L.f[:, 0]], L.v[L.f[:, 2]] - L.v[L.f[:, 0]]; good = np.linalg.norm(np.cross(e, g), axis=1) > 1e-9; L.f = L.f[good]; t = L.uv[L.f]; e, g = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; L.used = float(np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]).sum() / 2)
    edge = lambda a: np.linalg.norm(a[L.f] - a[L.f][:, [1, 2, 0]], axis=2); dens = np.array([p.density for p in pieces])[L.piece[L.f[:, 0]]][:, None]; lost = (L.uv[L.f] == 0).all(2).any(1) | (edge(L.uv) > 6 * edge(L.v) * dens * lo / size + .012).any(1); L.f = L.f[~lost]   # what the packer left out lies at the corner of the square
    print(f'lay: {lost.sum()} slivers dropped, {len(L.f)} triangles, {len(L.v)} corners, {L.used:.0%} of the square used, {at.chart_count} islands, {1000 / lo:.2f} mm a texel at density 1'); return L
