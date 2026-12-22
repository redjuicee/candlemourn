"""Modelling helpers for the wax-drowned dead.

Everything is in glTF space: +Y up, characters face +Z, the character's left is +X, metres.
Soft matter (wax, flesh, bone) is described as signed distance fields, meshed with surface nets,
decimated by Blender and shaded with the normals of the original field, so that few triangles still look poured.
Cloth is an explicit grid (it has to bend well) and iron and wood are plain hard-edged shapes.
"""
import math
import numpy as np

UP = np.array([0.0, 1.0, 0.0])


def V(*a):
    return np.array(a, float)


def unit(v, axis=-1):
    n = np.linalg.norm(v, axis=axis, keepdims=True)
    return v / np.where(n < 1e-9, 1, n)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- noise

def _hash(i, j, k, seed):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ (seed * 2654435761 & 0x7FFFFFFF)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def noise(P, freq=1.0, seed=0):
    """Value noise in 0..1."""
    q = np.asarray(P, float) * freq + 1000.0
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                r = r + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return r


# ---------------------------------------------------------------- distance fields

def rot(rx=0, ry=0, rz=0):
    """Degrees, applied z, then x, then y (yaw outermost)."""
    rx, ry, rz = (math.radians(a) for a in (rx, ry, rz))
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


class Prim:
    """kind 'cone' (a to b, ra to rb), 'ell' (centre, radii) or 'box' (centre, half size, rounding).
    bone is a name, or a pair of names blended from a to b. mat indexes the layer's palette."""

    def __init__(self, kind, bone, k=0.03, mat=0, sub=False, **g):
        self.kind, self.bone, self.k, self.mat, self.sub = kind, bone, k, mat, sub
        self.__dict__.update(g)
        if kind == 'cone':
            r = max(self.ra, self.rb)
            self.lo, self.hi = np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r
        else:
            e = np.abs(self.R) @ self.s
            self.lo, self.hi = self.c - e, self.c + e

    def h(self, P):
        if self.kind != 'cone':
            return np.full(P.shape[:-1], 0.5)
        ba = self.b - self.a
        return np.clip(((P - self.a) @ ba) / max(ba @ ba, 1e-9), 0, 1)

    def d(self, P):
        if self.kind == 'cone':
            h = self.h(P)
            q = P - self.a - h[..., None] * (self.b - self.a)
            return np.sqrt((q * q).sum(-1)) - (self.ra + (self.rb - self.ra) * h)
        q = (P - self.c) @ self.R
        if self.kind == 'rev':
            u, best = np.stack([np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2), q[..., 1]], -1), np.full(q.shape[:-1], 1e3)
            pr = self.prof
            for i in range(max(1, len(pr) - 1)):
                a, b = pr[i], pr[min(i + 1, len(pr) - 1)]
                ba = b[:2] - a[:2]
                h = np.clip(((u - a[:2]) @ ba) / max(ba @ ba, 1e-9), 0, 1)
                e = u - a[:2] - h[..., None] * ba
                best = np.minimum(best, np.sqrt((e * e).sum(-1)) - (a[2] + (b[2] - a[2]) * h))
            return best
        if self.kind == 'ell':
            k0 = np.sqrt(((q / self.s) ** 2).sum(-1))
            k1 = np.sqrt(((q / self.s ** 2) ** 2).sum(-1))
            return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -self.s.min())
        q = np.abs(q) - (self.s - self.r)
        return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - self.r


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


class Field:
    """A list of primitives melted together."""

    def __init__(self, rough=0.0, rough_freq=9.0, seed=1):
        self.p, self.rough, self.rough_freq, self.seed = [], rough, rough_freq, seed

    def cone(self, a, b, ra, rb, bone, k=0.03, mat=0, sub=False):
        self.p.append(Prim('cone', bone, k, mat, sub, a=np.asarray(a, float), b=np.asarray(b, float), ra=ra, rb=rb))
        return self

    def chain(self, pts, radii, bone, k=0.03, mat=0):
        bones = bone if isinstance(bone, list) else [bone] * (len(pts) - 1)
        for i in range(len(pts) - 1):
            self.cone(pts[i], pts[i + 1], radii[i], radii[i + 1], bones[i], k, mat)
        return self

    def ell(self, c, s, bone, R=None, k=0.03, mat=0, sub=False):
        self.p.append(Prim('ell', bone, k, mat, sub, c=np.asarray(c, float), s=np.asarray(s, float), R=np.eye(3) if R is None else R))
        return self

    def box(self, c, s, bone, R=None, r=0.01, k=0.02, mat=0, sub=False):
        self.p.append(Prim('box', bone, k, mat, sub, c=np.asarray(c, float), s=np.asarray(s, float), r=r, R=np.eye(3) if R is None else R))
        return self

    def rev(self, c, prof, bone, R=None, k=0.02, mat=0):
        """A shell turned around an upright axis: profile of (radius, height, half thickness)."""
        pr = np.asarray(prof, float)
        r, y = (pr[:, 0] + pr[:, 2]).max(), (np.abs(pr[:, 1]) + pr[:, 2]).max()
        self.p.append(Prim('rev', bone, k, mat, c=np.asarray(c, float), s=V(r, y, r), prof=pr, R=np.eye(3) if R is None else R))
        return self

    def d(self, P):
        P = np.asarray(P, float)
        d = np.full(P.shape[:-1], 1e3)
        for q in self.p:
            e = q.d(P)
            d = -smin(-d, e, q.k) if q.sub else smin(d, e, q.k)
        if self.rough:
            d = d + self.rough * (noise(P * (1, .55, 1), self.rough_freq, self.seed) - 0.5) * 2
        return d

    def grid(self, h):
        lo = np.min([q.lo for q in self.p if not q.sub], 0) - 3 * h - self.rough
        hi = np.max([q.hi for q in self.p if not q.sub], 0) + 3 * h + self.rough
        n = np.ceil((hi - lo) / h).astype(int) + 1
        ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
        D = np.full(n, 1e3, np.float32)
        for q in self.p:
            m = q.k + 3 * h + self.rough + 0.02
            s = [slice(max(0, int((q.lo[i] - m - lo[i]) / h)), min(n[i], int((q.hi[i] + m - lo[i]) / h) + 2)) for i in range(3)]
            G = np.stack(np.meshgrid(*[ax[i][s[i]] for i in range(3)], indexing='ij'), -1)
            e, d = q.d(G), D[tuple(s)]
            D[tuple(s)] = -smin(-d, e, q.k) if q.sub else smin(d, e, q.k)
        if self.rough:
            near = np.abs(D) < 0.1
            I = np.argwhere(near)
            D[near] += (self.rough * (noise((lo + h * I) * (1, .55, 1), self.rough_freq, self.seed) - 0.5) * 2).astype(np.float32)
        return D, lo

    def grad(self, P, e=0.008):
        return field_grad(self.d, P, e)

    def mix(self, P, tau=0.03, what='bone', names=None):
        """Weights (points x names) of the primitives nearest to each point."""
        D = np.stack([q.d(P) if not q.sub or what == 'mat' else np.full(len(P), 9.0) for q in self.p], 1)
        if what == 'mat':
            D = np.stack([np.abs(D[:, i]) if q.sub else D[:, i] for i, q in enumerate(self.p)], 1)
        W = np.exp(-np.clip((D - D.min(1, keepdims=True)) / tau, 0, 60))
        out = np.zeros((len(P), len(names)))
        for i, q in enumerate(self.p):
            if what == 'mat':
                out[:, names.index(q.mat)] += W[:, i]
            elif isinstance(q.bone, tuple):
                t = smooth(q.h(P), 0.15, 0.85)
                out[:, names.index(q.bone[0])] += W[:, i] * (1 - t)
                out[:, names.index(q.bone[1])] += W[:, i] * t
            else:
                out[:, names.index(q.bone)] += W[:, i]
        return out / out.sum(1, keepdims=True)


def field_grad(f, P, e=0.008):
    P = np.asarray(P, float)
    g = np.zeros_like(P)
    for i in range(3):
        o = np.zeros(3); o[i] = e
        g[..., i] = f(P + o) - f(P - o)
    return unit(g)


def surface_nets(D, lo, h):
    """Vertices and quads of the zero surface of a sampled field (negative inside)."""
    S = D < 0
    nx, ny, nz = D.shape
    cnt = np.zeros((nx - 1, ny - 1, nz - 1), np.int8)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                cnt += S[dx:nx - 1 + dx, dy:ny - 1 + dy, dz:nz - 1 + dz]
    cells = np.argwhere((cnt > 0) & (cnt < 8))
    idx = np.full(cnt.shape, -1, np.int32)
    idx[tuple(cells.T)] = np.arange(len(cells))
    acc, num = np.zeros((len(cells), 3)), np.zeros(len(cells))
    corners = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    val = {c: D[cells[:, 0] + c[0], cells[:, 1] + c[1], cells[:, 2] + c[2]] for c in corners}
    for c in corners:
        for ax in range(3):
            if c[ax]:
                continue
            e = list(c); e[ax] = 1; e = tuple(e)
            a, b = val[c], val[e]
            m = (a < 0) != (b < 0)
            t = np.where(m, a / np.where(m, a - b, 1), 0)
            p = np.tile(np.array(c, float), (len(cells), 1)); p[:, ax] = t
            acc[m] += p[m]; num[m] += 1
    verts = lo + h * (cells + acc / num[:, None])
    faces = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(None)] * 3; s1 = [slice(None)] * 3
        s0[ax] = slice(0, -1); s1[ax] = slice(1, None)
        A, B = S[tuple(s0)], S[tuple(s1)]
        E = np.argwhere(A != B)
        E = E[(E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < D.shape[u] - 1) & (E[:, v] < D.shape[v] - 1)]
        flip = A[tuple(E.T)]
        q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = E.copy(); c[:, u] -= du; c[:, v] -= dv
            q.append(idx[tuple(c.T)])
        q = np.stack(q, 1)
        q[~flip] = q[~flip][:, ::-1]
        faces.append(q)
    return verts, np.concatenate(faces)


def decimate(verts, faces, target):
    import bpy
    me = bpy.data.meshes.new('d')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new('d', me)
    bpy.context.scene.collection.objects.link(ob)
    n = sum(len(f) - 2 for f in faces)
    m = ob.modifiers.new('t', 'TRIANGULATE')
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1.0, target / n); m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    e = ob.evaluated_get(dg).to_mesh()
    P = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', P)
    e.calc_loop_triangles()
    T = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', T)
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me)
    return P.reshape(-1, 3), T.reshape(-1, 3)


# ---------------------------------------------------------------- meshes

class Mesh:
    """Triangles with everything the art contract asks of a vertex. W is points x bones until finish()."""
    F = ('P', 'N', 'C', 'M', 'W')  # position, normal, rgb, (rough, metal, emissive, translucent), weights

    def __init__(self, P, N, C, M, W, T):
        self.P, self.N, self.C, self.M, self.W, self.T = P, N, C, M, W, T

    @staticmethod
    def join(ms):
        o, T = 0, []
        for m in ms:
            T.append(m.T + o); o += len(m.P)
        return Mesh(*[np.concatenate([getattr(m, f) for m in ms]) for f in Mesh.F], np.concatenate(T))

    def compact(self):
        used = np.unique(self.T)
        r = np.full(len(self.P), -1); r[used] = np.arange(len(used))
        for f in Mesh.F:
            setattr(self, f, getattr(self, f)[used])
        self.T = r[self.T]
        return self


def geo_normals(P, T, split=None):
    """Vertex normals; with `split` degrees, returns corner-split arrays (index into old vertices, normals, new T)."""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    if split is None:
        N = np.zeros_like(P)
        for i in range(3):
            np.add.at(N, T[:, i], fn)
        return unit(N)
    fu, c = unit(fn), math.cos(math.radians(split))
    around = [[] for _ in range(len(P))]
    for f, t in enumerate(T):
        for v in t:
            around[v].append(f)
    keys, old, nor, NT = {}, [], [], np.zeros_like(T)
    for f, t in enumerate(T):
        for i, v in enumerate(t):
            fs = [g for g in around[v] if fu[g] @ fu[f] > c]
            n = unit(fn[fs].sum(0)); key = (v, *np.round(n, 2))
            if key not in keys:
                keys[key] = len(old); old.append(v); nor.append(n)
            NT[f, i] = keys[key]
    return np.array(old), np.array(nor), NT


def mesh_field(field, target, bones, paint, h=0.014, bone_tau=0.03, mats=(0,), mat_tau=0.006, soft=0.75):
    D, lo = field.grid(h)
    vs, fs = surface_nets(D, lo, h)
    P, T = decimate(vs, fs, target)
    ng, ns = geo_normals(P, T), field.grad(P, 0.01)
    bad = (ng * ns).sum(1) < 0.2
    N = unit(ns * soft + ng * (1 - soft)); N[bad] = ng[bad]
    W = field.mix(P, bone_tau, 'bone', bones)
    MW = field.mix(P, mat_tau, 'mat', list(mats))
    C, M = paint(P, N, MW, field)
    return Mesh(P, N, C, M, W, T)


def bone_weights(P, w, bones):
    """w: a bone name, or a function of the points returning {bone: weight array}."""
    W = np.zeros((len(P), len(bones)))
    if isinstance(w, str):
        W[:, bones.index(w)] = 1
        return W
    for b, x in w(P).items():
        W[:, bones.index(b)] += x
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def hard(P, T, bone, bones, col, rough=0.6, metal=0.0, split=38, wear=0.0, emis=0.0, trans=0.0, seed=3, var=0.25):
    """A hard-edged part of one colour (or a colour per point), with noise and lighter upward edges."""
    P, T = np.asarray(P, float), np.asarray(T)
    q = P[T] - P.mean(0)
    if (np.cross(q[:, 0], q[:, 1]) * q[:, 2]).sum() < 0:
        T = T[:, ::-1]
    old, N, T = geo_normals(P, T, split)
    C = np.broadcast_to(np.asarray(col, float), (len(P), 3))[old].copy()
    e = np.broadcast_to(np.asarray(emis, float), (len(P),))[old]
    P = P[old]
    nz = noise(P, 14, seed) * .6 + noise(P, 37, seed + 1) * .4
    C *= (1 - var + 2 * var * nz)[:, None]
    if wear:
        c = P.mean(0)
        ed = smooth((unit(P - c) * N).sum(1), 0.3, 1.0) * smooth(nz, .3, .8)
        C += wear * ed[:, None] * np.array([1, .9, .78])
    M = np.stack([np.clip(rough + .25 * (nz - .5), .05, 1), np.full(len(P), metal), e, np.full(len(P), trans)], 1)
    return Mesh(P, N, C, M, bone_weights(P, bone, bones), T)


def quads(rows, cols, close=True):
    T = []
    for r in range(rows - 1):
        for c in range(cols if close else cols - 1):
            a, b = r * cols + c, r * cols + (c + 1) % cols
            T += [(a, b, a + cols), (b, b + cols, a + cols)]
    return np.array(T)


def frame(d):
    d = unit(np.asarray(d, float))
    x = unit(np.cross(d, V(0, 0, 1) if abs(d[2]) < 0.9 else V(1, 0, 0)))
    return x, np.cross(d, x), d


def lathe(profile, a, b, segs, warp=None):
    """Profile [(t along a->b in metres, radius)], outside facing out when it runs against the axis."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    x, y, d = frame(b - a)
    P = []
    for i, (t, r) in enumerate(profile):
        for s in range(segs):
            w = 2 * math.pi * s / segs
            rr = r * (warp(w, i) if warp else 1)
            P.append(a + d * t + (x * math.cos(w) + y * math.sin(w)) * rr)
    return np.array(P), quads(len(profile), segs)[:, ::-1]


def tube(pts, radii, sides, caps=True):
    pts = [np.asarray(p, float) for p in pts]
    P, prev = [], None
    for i, p in enumerate(pts):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        if prev is None:
            x, y, d = frame(d)
        else:
            d = unit(d); x = unit(prev - d * (prev @ d)); y = np.cross(d, x)
        prev = x
        for s in range(sides):
            w = 2 * math.pi * s / sides
            P.append(p + (x * math.cos(w) + y * math.sin(w)) * radii[i])
    T = quads(len(pts), sides).tolist()
    if caps:
        for s in range(1, sides - 1):
            T.append((0, s + 1, s))
            o = (len(pts) - 1) * sides
            T.append((o, o + s, o + s + 1))
    return np.array(P), np.array(T)


def boxmesh(c, s, R=None):
    c, s = np.asarray(c, float), np.asarray(s, float)
    q = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s
    if R is not None:
        q = q @ R.T
    T = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]
    return c + q, np.array(T)


class Loft:
    """Hanging cloth: rings from top to bottom given as (y, cx, cz, rx, rz). Works as a field too, so wax can lie on it."""

    def __init__(self, rings, folds=9, depth=0.06, phase=0.0, squash=1.0):
        self.r = np.array(sorted(rings, key=lambda q: q[0]), float)
        self.folds, self.depth, self.phase, self.squash = folds, depth, phase, squash

    def at(self, y):
        return [np.interp(y, self.r[:, 0], self.r[:, i]) for i in range(1, 5)]

    def fold(self, w, t):
        s = np.sin(w * self.folds + self.phase) + 0.45 * np.sin(w * (self.folds * 2 - 3) + 2.1 + self.phase * 2)
        return 1 + self.depth * t * s

    def d(self, P):
        P = np.asarray(P, float)
        y = P[..., 1]
        cx, cz, rx, rz = self.at(y)
        x, z = P[..., 0] - cx, P[..., 2] - cz
        q = np.sqrt((x / rx) ** 2 + (z / rz) ** 2 + 1e-9)
        d = (q - 1) * np.minimum(rx, rz)
        lo, hi = self.r[0, 0], self.r[-1, 0]
        return np.maximum(d, np.maximum(lo - y, y - hi))

    def mesh(self, rows, cols, bones, weights, col, inner=(0.02, 0.02, 0.025), ragged=0.1, rough=0.9, seed=5,
             fade_in=0.35, trans=0.15, lip=True, hemwax=0.0, wax=(0.45, 0.35, 0.22), tears=()):
        """tears: list of (angle deg, width deg, height) that lift the hem."""
        top, bot = self.r[-1, 0], self.r[0, 0]
        rng = np.random.default_rng(seed)
        jag = rng.uniform(-1, 1, cols)
        P, Tt = [], []
        for i in range(rows + (2 if lip else 0)):
            inside = i >= rows
            t = min(i, rows - 1) / (rows - 1) if not inside else 1 - (i - rows + 1) * 0.12
            for c in range(cols):
                w = 2 * math.pi * c / cols
                hem = bot + ragged * (0.5 + 0.5 * jag[c])
                for (ta, tw, th) in tears:
                    dw = abs((math.degrees(w) - ta + 180) % 360 - 180)
                    hem += th * max(0, 1 - dw / tw)
                y = top + (hem - top) * t
                cx, cz, rx, rz = self.at(y)
                f = self.fold(w, smooth(t, 0, fade_in + 1e-6)) - (0.0 if not inside else 0.05)
                P.append((cx + math.sin(w) * rx * f, y, cz + math.cos(w) * rz * f)); Tt.append(t if not inside else -1)
        P, Tt = np.array(P), np.array(Tt)
        T = quads(rows + (2 if lip else 0), cols)[:, ::-1]
        N = geo_normals(P, T)
        nz = noise(P, 9, seed) * .5 + noise(P, 28, seed) * .5
        w = np.arctan2(P[:, 0], P[:, 2])
        crest = (self.fold(w, 1.0) - 1) / max(self.depth, 1e-6) / 1.45 * .5 + .5
        C = np.asarray(col, float) * (0.55 + 0.5 * nz + 0.35 * crest)[:, None]
        C *= (1 - 0.35 * np.clip(Tt, 0, 1))[:, None]
        if hemwax:
            m = smooth(Tt + 0.25 * (nz - .5), 1 - hemwax, 1 - hemwax * .35)
            C = C * (1 - m[:, None]) + np.asarray(wax) * (0.6 + .5 * nz[:, None]) * m[:, None]
        inn = Tt < 0
        C[inn] = inner
        M = np.stack([np.full(len(P), rough), np.zeros(len(P)), np.zeros(len(P)), np.where(inn, 0, trans * np.clip(Tt, .2, 1))], 1)
        return Mesh(P, N, C, M, bone_weights(P, weights, bones), T)


class Both:
    """The solid things wax runs down."""

    def __init__(self, *f):
        self.f = f

    def d(self, P):
        return np.min([f.d(P) for f in self.f], 0)


def pour(wax, solid, starts, length, bone_of, r=(0.02, 0.013, 0.019), k=0.03, hang=0.12, step=0.035, seed=0, mat=0, sink=0.35, wander=0.25, floor=None):
    """Lets drips run from the start points down over `solid`, then hang free where the surface falls away.
    length, hang and r may be ranges via per-drip random scaling. bone_of(points) names the bone each piece follows."""
    rng = np.random.default_rng(seed)
    P = np.asarray(starts, float).copy()
    n = len(P)
    for _ in range(4):
        P -= field_grad(solid.d, P) * solid.d(P)[:, None]
    L = np.broadcast_to(length, n) * rng.uniform(0.55, 1.25, n)
    H = np.broadcast_to(hang, n) * rng.uniform(0.3, 1.5, n)
    S = rng.uniform(0.8, 1.35, n)
    path, free, run = [[p.copy()] for p in P], np.zeros(n, bool), np.zeros(n)
    bones = [[b] for b in bone_of(P)]
    drift = unit(rng.normal(size=(n, 3))) * wander
    for _ in range(int(L.max() / step) + 1):
        g = field_grad(solid.d, P)
        t = -UP - g * (-UP @ g.T)[:, None]
        m = np.linalg.norm(t, axis=1)
        free |= (m < 0.45) & (g[:, 1] < 0.2)
        Q = P + unit(t + drift * (m > .3)[:, None]) * step
        for _ in range(2):
            Q -= field_grad(solid.d, Q) * np.clip(solid.d(Q), -step, step)[:, None]
        lost = np.abs(solid.d(Q)) > 0.015
        free |= lost
        on = ~free & (run < L)
        run += step
        if not on.any():
            break
        P = np.where(on[:, None], Q, P)
        nb = bone_of(P)
        for i in np.flatnonzero(on):
            path[i].append(P[i].copy()); bones[i].append(nb[i])
    for i in range(n):
        pts, bs = path[i], bones[i]
        g = field_grad(solid.d, pts[-1][None])[0]
        if free[i] and H[i] > 0.02:
            e = pts[-1] + V(g[0], 0, g[2]) * 0.012 - UP * H[i]
            pts += [(pts[-1] + e) / 2, e]; bs += [bs[-1]] * 2
        if len(pts) < 2:
            continue
        if floor is not None:
            for q in pts:
                q[1] = max(q[1], floor)
        m = len(pts)
        for j in range(m - 1):
            def rad(u):
                body = r[0] + (r[1] - r[0]) * min(1, u * 1.6)
                return S[i] * (body + (r[2] - r[1]) * max(0, u * 3 - 2)) * (.45 + .55 * min(1, u * 5))
            wax.cone(pts[j], pts[j + 1], rad(j / (m - 1)), rad((j + 1) / (m - 1)), bs[j], k, mat)


def nearest_bone(rig, only=None, along=None):
    """Names the bone whose segment (joint to its first child) is nearest."""
    names = [n for n in rig.names if (only is None or n in only)]
    seg = []
    for n in names:
        a = rig.rest[rig.i(n)]
        kids = [rig.rest[j] for j, p in enumerate(rig.parent) if p == rig.i(n)]
        b = (along or {}).get(n)
        seg.append((a, np.asarray(b, float) if b is not None else (kids[0] if kids else a)))

    def f(P):
        D = []
        for a, b in seg:
            ba = b - a
            h = np.clip(((P - a) @ ba) / max(ba @ ba, 1e-9), 0, 1)
            D.append(np.linalg.norm(P - a - h[:, None] * ba, axis=1))
        return [names[i] for i in np.argmin(D, 0)]
    return f


# ---------------------------------------------------------------- wax paint and baking

WAX_PALE, WAX_OLD, WAX_DEEP = V(.74, .67, .55), V(.29, .222, .148), V(.050, .032, .021)


def wax_paint(pal, tint=(1, 1, 1), height=1.7, soot=None, seed=2, deep=1.0):
    """pal: per material (rgb or None for wax, rough, metal, emissive, translucency scale)."""
    tint = np.asarray(tint, float)

    def f(P, N, MW, field):
        cav = np.clip(field.d(P + N * .035) / .035, 0, 1) * .5 + np.clip(field.d(P + N * .012) / .012, 0, 1) * .5
        e = .022
        lap = np.mean([field.d(P + s * e * np.eye(3)[i]) for i in range(3) for s in (1, -1)], 0) - field.d(P)
        lap = lap * 6 / e / e  # 1/r1 + 1/r2: about 50 on a drip, below 0 in a crease
        thick = np.zeros(len(P))
        for t in (.012, .025, .045):
            thick += np.clip(-field.d(P - N * t) / t, 0, 1) / 3
        n1, n2 = noise(P * (1, .3, 1), 15, seed), noise(P, 34, seed + 7)
        n3 = noise(P, 5.5, seed + 11)
        crest = smooth(lap + 26 * (n1 - .5) - 30 * smooth(n3, .45, .8), -2, 40)
        up = smooth(N[:, 1], -.5, .95)
        fresh = np.clip(crest * (.35 + .65 * up) + .30 * (n1 - .45), 0, 1)
        C = WAX_OLD * (1 - fresh[:, None]) + WAX_PALE * fresh[:, None]
        deepn = np.clip(smooth(1 - cav, .10, .62) + (1 - smooth(lap, -30, 2)) * .8, 0, 1) * deep
        age = 1 - fresh
        C = C * (1 - deepn[:, None]) + WAX_DEEP * deepn[:, None]
        C *= (.62 + .42 * up)[:, None] * (.84 + .30 * n2)[:, None]
        C *= tint
        trans = np.clip(1.15 - thick * 1.15, 0, 1) * .9 + .1
        rough = .30 + .35 * age + .15 * n2
        if soot is not None:
            s = 1 - smooth(np.linalg.norm((P - soot[0]) * (1, .7, 1), axis=1), soot[1] * .35, soot[1])
            C *= (1 - .8 * s)[:, None]; rough = rough + .3 * s; trans = np.clip(trans + .5 * s, 0, 1)
        M = np.stack([rough, np.zeros(len(P)), np.zeros(len(P)), trans], 1)
        for i, m in enumerate(pal):
            if m is None:
                continue
            w = MW[:, i]
            c = np.asarray(m[0], float) * (.7 + .45 * n2 + .15 * n1)[:, None] * (.45 + .55 * cav)[:, None]
            C = C * (1 - w[:, None]) + c * w[:, None]
            m2 = np.stack([np.full(len(P), m[1]), np.full(len(P), m[2]), np.full(len(P), m[3]), trans * m[4]], 1)
            M = M * (1 - w[:, None]) + m2 * w[:, None]
        C *= (.42 + .58 * smooth(P[:, 1], -.1 * height, .62 * height))[:, None]
        return C, np.clip(M, 0, 1)
    return f


def iron_paint(col, worn=(.27, .25, .21), rust=(.052, .032, .022), rough=.5, metal=.85, seed=4, height=1.7, bend=40):
    col, worn, rust = (np.asarray(a, float) for a in (col, worn, rust))

    def f(P, N, MW, field):
        e = .02
        lap = np.mean([field.d(P + s * e * np.eye(3)[i]) for i in range(3) for s in (1, -1)], 0) - field.d(P)
        lap = lap * 6 / e / e
        n1, n2 = noise(P * (1, .4, 1), 6, seed), noise(P, 21, seed + 3)
        w = smooth(lap + 30 * (n2 - .5), bend * .45, bend * 1.6) * .8
        r = np.clip(smooth(n1 + .25 * (n2 - .5), .5, .8) + (1 - smooth(lap, -35, 0)) * .6, 0, 1) * .55
        C = col * (.65 + .7 * n2)[:, None]
        C = C * (1 - r[:, None]) + rust * r[:, None]
        C = C * (1 - w[:, None]) + worn * w[:, None]
        C *= (.5 + .5 * smooth(P[:, 1], 0, .6 * height))[:, None] * (.7 + .3 * smooth(N[:, 1], -.6, .4))[:, None]
        M = np.stack([np.clip(rough + .35 * r - .16 * w, .1, 1), metal * (1 - .75 * r), np.zeros(len(P)), np.zeros(len(P))], 1)
        return C, M
    return f


def bake(mesh, rays=56, dist=0.55, foot=1.7, keep=None, off=None):
    """Ambient occlusion against the whole character and the floor. Drops triangles nobody can see.
    `off` marks the vertices of what can be taken off or put down: it throws no shade on the rest and hides nothing."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P, N, T = mesh.P, mesh.N, mesh.T
    bvh = BVHTree.FromPolygons(P.tolist(), T.tolist())
    without = bvh if off is None else BVHTree.FromPolygons(P.tolist(), T[~off[T].any(1)].tolist())
    i = np.arange(rays) + .5
    z = np.sqrt(1 - i / rays); r = np.sqrt(1 - z * z); w = i * 2.399963
    H = np.stack([r * np.cos(w), r * np.sin(w), z], 1)
    ao, hidden = np.zeros(len(P)), np.zeros(len(P), bool)
    for v in range(len(P)):
        x, y, d = frame(N[v])
        o = Vector(P[v] + N[v] * .006)
        s, dead = 0.0, 0
        for h in H:
            q = x * h[0] + y * h[1] + d * h[2]
            hit = (bvh if off is None or off[v] else without).ray_cast(o, Vector(q), dist)[3]
            if hit is None:
                s += 1 if q[1] > -.05 else .55 + .45 * min(1, P[v, 1] / .5)
            else:
                dead += 1
                s += (hit / dist) ** 1.5 * .6
        ao[v] = s / rays
        hidden[v] = dead >= rays - 1
    vis = ~hidden[T].all(1)
    if keep is not None:
        vis |= keep[T].any(1)
    mesh.ao = np.clip(ao ** .9 * 1.12, .06, 1)
    mesh.C = np.concatenate([np.clip(mesh.C, .004, 1), mesh.ao[:, None]], 1)
    mesh.T = T[vis]
    return mesh.compact()


def two_weights(W):
    """The two strongest bones per vertex, snapped to rigid when the second hardly matters."""
    j = np.argsort(-W, 1, kind='stable')[:, :2]
    w = np.take_along_axis(W, j, 1)
    w = w / w.sum(1, keepdims=True)
    lone = w[:, 1] < .06
    w[lone] = (1, 0); j[lone, 1] = 0
    return j, w
