"""Small modelling library for the kit: parts with per-corner data, soft shapes from distance fields,
baked occlusion and edge wear, and a GLB writer. +Y up, metres, faces counter-clockwise from outside."""
import json
import math
import struct

import bpy  # first: it brings bmesh and mathutils
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

A = np.array
PI = math.pi


def rng_of(seed):
    return np.random.default_rng(seed)


# ---- parts -------------------------------------------------------------------------------------

class Part:
    """Triangles that share a material layer. Texture coordinates are per corner so seams cost nothing here."""

    def __init__(self, v, f, layer='trim', uv=None, n=None, angle=50, axis=None, uvrot=0, uvoff=(0, 0), half=None,
                 emit=0.0, soot=0.0, tint=None, wear=1.0, uvscale=1.0, dye=0):
        self.v = np.asarray(v, np.float64).reshape(-1, 3)
        self.f = np.asarray(f, np.int64).reshape(-1, 3)
        self.layer, self.uv, self.n = layer, uv, n
        self.angle, self.axis, self.uvrot, self.uvoff, self.half = angle, axis, uvrot, uvoff, half
        self.emit, self.soot, self.tint, self.wear, self.uvscale, self.dye = emit, soot, tint, wear, uvscale, dye

    def fixed(self):
        """Pins the texture coordinates now, so the grain turns with the piece from here on."""
        fn, _ = face_normals(self.v, self.f)
        self.uv = box_uv(self.v[self.f], fn, self)
        return self

    def moved(self, m):
        """A transformed copy. m is a 4x4 numpy matrix without shear."""
        import copy
        p = copy.copy(self)
        p.v = self.v @ m[:3, :3].T + m[:3, 3]
        if self.n is not None:
            q = self.n @ np.linalg.inv(m[:3, :3])
            p.n = q / np.linalg.norm(q, axis=1, keepdims=True)
        if np.linalg.det(m[:3, :3]) < 0:
            p.f = self.f[:, ::-1]
            if self.uv is not None:
                p.uv = self.uv[:, ::-1]
        return p


def xf(t=(0, 0, 0), ry=0, rx=0, rz=0, s=1):
    """Translate * rotateY * rotateX * rotateZ * scale, degrees."""
    def r(ax, d):
        return np.array(Matrix.Rotation(math.radians(d), 4, ax))
    m = np.eye(4)
    m[:3, 3] = t
    return m @ r('Y', ry) @ r('X', rx) @ r('Z', rz) @ np.diag([*(np.ones(3) * s), 1])


def face_normals(v, f):
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    a = np.linalg.norm(c, axis=1)
    return c / np.maximum(a, 1e-12)[:, None], a / 2


class Piece:
    def __init__(self, name, ground=True, wall=False, tile=None, ao_reach=1.1, ao_power=1.0):
        self.name, self.parts, self.flames = name, [], []
        self.ground, self.wall, self.tile = ground, wall, tile
        self.ao_reach, self.ao_power = ao_reach, ao_power

    def add(self, *parts, m=None):
        for p in parts:
            if isinstance(p, (list, tuple)):
                self.add(*p, m=m)
            else:
                self.parts.append(p.moved(m) if m is not None else p)
        return self

    def flame(self, x, y, z):
        self.flames.append((x, y, z))

    def tris(self):
        return sum(len(p.f) for p in self.parts)

    def height(self):
        return max(p.v[:, 1].max() for p in self.parts)

    def finish(self, rays=72):
        """Normals, texture coordinates, occlusion and wear, welded to unique vertices."""
        P, NN, UV, L, E, S, T, W = [], [], [], [], [], [], [], []
        rnd = rng_of(abs(hash_str(self.name)))
        for p in self.parts:
            fn, fa = face_normals(p.v, p.f)
            keep = fa > 1e-9
            f, fn, fa = p.f[keep], fn[keep], fa[keep]
            uv_in = p.uv[keep] if p.uv is not None else None
            if not len(f):
                continue
            cn = p.n[f] if p.n is not None else corner_normals(p.v, f, fn, fa, p.angle)
            uv = uv_in if uv_in is not None else box_uv(p.v[f], fn, p)
            if p.layer == 'snow':
                uv = np.round(uv * 128) / 128                    # nobody sees where on its sheet a cushion of snow lies, and it packs to less
            if p.layer not in ('spray', 'bristle') and np.ptp(uv.reshape(-1, 2), 0).max() < 2.9:
                uv = uv - np.floor(uv.reshape(-1, 2).min(0)) + 4  # sheets repeat, so whole ones cost nothing; between 4 and 8 all numbers have one exponent, and two of their four bytes are always 0
            wear = np.clip(edge_wear(p.v, f, fn, fa) * p.wear + getattr(p, 'pale', 0), 0, 1)     # pale: worn all over
            P.append(p.v[f]), NN.append(cn), UV.append(uv), W.append(wear)
            k = len(f)
            L.append(np.full((k, 3), layer_index(p.layer) + p.dye / 16, np.float32))   # see DYES in src/engine/dungeon.ts
            E.append(per_corner(p.emit, p.v, f)), S.append(per_corner(p.soot, p.v, f))
            T.append(np.full((k, 3), rnd.random() if p.tint is None else p.tint))
        P, NN, UV = np.concatenate(P), np.concatenate(NN), np.concatenate(UV)
        L, E, S, T, W = (np.concatenate(a) for a in (L, E, S, T, W))
        ao = bake(self, P.reshape(-1, 3), NN.reshape(-1, 3), rays).reshape(-1, 3)
        rows = np.concatenate([
            np.round(P.reshape(-1, 3), 4), np.round(NN.reshape(-1, 3), 2), np.round(UV.reshape(-1, 2) * 1024) / 1024,   # in 2 mm, as numbers that end early: they pack to half
            L.reshape(-1, 1), np.round(E.reshape(-1, 1) * 64) / 64,
            np.round(np.stack([ao, W, np.clip(S, 0, 1), T], -1).reshape(-1, 4) * 51) / 51], 1).astype(np.float32)
        uniq, inv = np.unique(rows, axis=0, return_inverse=True)
        idx = inv.reshape(-1, 3)
        idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 2] != idx[:, 0])]
        nn = uniq[:, 3:6]
        nn = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6)
        return dict(name=self.name, pos=uniq[:, :3], nor=nn, uv=uniq[:, 6:8], uv1=uniq[:, 8:10], col=uniq[:, 10:14],
                    idx=idx.astype(np.uint32), flames=self.flames)


def hash_str(s):
    h = 2166136261
    for c in s.encode():
        h = (h ^ c) * 16777619 & 0xffffffff
    return h


def layer_index(name):
    from layout import ABBEY_LAYERS, FIELD_LAYERS, LAYERS, SCHOOL_LAYERS, SNOW_LAYERS, WEIR_LAYERS
    if name == 'spray':                                       # no sheet at all: src/engine/spray.ts
        return 16
    if name == 'bristle':                                     # straws side by side on one card, cut by the shader as well: src/engine/knit.ts
        return 17
    for own in (ABBEY_LAYERS, FIELD_LAYERS, SCHOOL_LAYERS, SNOW_LAYERS):
        if name in own:
            return len(LAYERS) + own.index(name)
    return (LAYERS + WEIR_LAYERS).index(name)


def per_corner(a, v, f):
    if callable(a):
        a = np.asarray(a(v), np.float64)
    a = np.broadcast_to(np.asarray(a, np.float64), (len(v),))
    return a[f]


def corner_normals(v, f, fn, fa, angle):
    """Area-weighted smooth normals, split where faces meet at more than `angle` degrees."""
    key = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].reshape(-1)
    fk = key[f]
    around = {}
    for i, t in enumerate(fk):
        for k in t:
            around.setdefault(int(k), []).append(i)
    lim = math.cos(math.radians(angle))
    out = np.zeros((len(f), 3, 3))
    for i, t in enumerate(fk):
        for c, k in enumerate(t):
            js = around[int(k)]
            n = fn[js]
            m = (n @ fn[i]) > lim
            s = (n[m] * fa[js][m][:, None]).sum(0)
            out[i, c] = s / max(np.linalg.norm(s), 1e-12)
    return out


def edge_wear(v, f, fn, fa):
    """1 on small faces along sharp outer edges, 0 on broad faces and in hollows."""
    key, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True)
    fk = inv.reshape(-1)[f]
    edges = {}
    for i, t in enumerate(fk):
        for a in range(3):
            e = (int(t[a]), int(t[(a + 1) % 3]))
            edges.setdefault((min(e), max(e)), []).append(i)
    cv = np.zeros(len(key))
    cen = v[f].mean(1)
    for (a, b), fs in edges.items():
        if len(fs) != 2:
            continue
        i, j = fs
        d = math.acos(max(-1, min(1, float(fn[i] @ fn[j]))))
        if float((cen[j] - cen[i]) @ fn[i]) > 1e-6:
            d = -d
        w = max(0.0, min(1.0, (d - 0.25) / 0.6))
        cv[a], cv[b] = max(cv[a], w), max(cv[b], w)
    p = v[f]
    longest = np.max([np.linalg.norm(p[:, a] - p[:, (a + 1) % 3], axis=1) for a in range(3)], axis=0)
    thick = 2 * fa / np.maximum(longest, 1e-9)
    return cv[fk] * np.clip(1.15 - (thick - 0.03) / 0.08, 0, 1)[:, None]


def box_uv(p, fn, part):
    """p: (F, 3, 3) corners. One unit is 2 m; v runs down so that image up is world up."""
    ax = np.full(len(p), part.axis) if part.axis is not None else np.argmax(np.abs(fn) * (1, 1.02, 1), axis=1)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    sg = np.sign(np.take_along_axis(fn, ax[:, None], 1))
    sg[sg == 0] = 1
    a0, a1, a2 = ax[:, None] == 0, ax[:, None] == 1, ax[:, None] == 2
    u = np.where(a0, -z * sg, np.where(a1, x, x * sg)) * 0.5
    v = np.where(a1, z * sg, -y) * 0.5
    if part.uvrot:
        c, s = math.cos(math.radians(part.uvrot)), math.sin(math.radians(part.uvrot))
        u, v = u * c - v * s, u * s + v * c
    u, v = u * part.uvscale + part.uvoff[0], v * part.uvscale + part.uvoff[1]
    if part.half is not None:                      # cloth_bone: keep inside one half of the tile
        lo, hi = v.min(), v.max()
        k = min(1, 0.47 / max(hi - lo, 1e-6))
        v = (v - lo) * k + 0.015 + 0.5 * part.half
    return np.stack([u, v], -1)


def bake(piece, P, N, rays):
    """Cosine-weighted occlusion by ray casting against the piece, the floor, the wall and its neighbours."""
    vs = [p.v for p in piece.parts]
    fs, o = [], 0
    for p in piece.parts:
        fs.append(p.f + o)
        o += len(p.v)
    v, f = np.concatenate(vs), np.concatenate(fs)
    copies = [(0, 0)]
    if piece.tile == 'wall':
        copies += [(-2, 0), (2, 0)]
    elif piece.tile == 'floor':
        copies += [(a, b) for a in (-2, 0, 2) for b in (-2, 0, 2) if a or b]
    V = np.concatenate([v + (a, 0, b) for a, b in copies])
    F = np.concatenate([f + i * len(v) for i in range(len(copies))])
    B = 12.0
    if piece.ground:
        V = np.concatenate([V, [[-B, 0, -B], [-B, 0, B], [B, 0, B], [B, 0, -B]]])
        F = np.concatenate([F, [[len(V) - 4, len(V) - 3, len(V) - 2], [len(V) - 4, len(V) - 2, len(V) - 1]]])
    if piece.wall:
        V = np.concatenate([V, [[-B, 0, 0], [B, 0, 0], [B, B, 0], [-B, B, 0]]])
        F = np.concatenate([F, [[len(V) - 4, len(V) - 3, len(V) - 2], [len(V) - 4, len(V) - 2, len(V) - 1]]])
    tree = BVHTree.FromPolygons(V.tolist(), F.tolist())
    i = np.arange(rays) + 0.5
    r, th = np.sqrt(i / rays), PI * (1 + 5 ** 0.5) * i
    disk = np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(np.maximum(0, 1 - i / rays))], 1)
    key = np.round(np.concatenate([P, N], 1), 3)
    uq, inv = np.unique(key, axis=0, return_inverse=True)
    out = np.zeros(len(uq))
    reach = piece.ao_reach
    for k, row in enumerate(uq):
        n = row[3:6] / max(np.linalg.norm(row[3:6]), 1e-9)
        t = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
        t /= np.linalg.norm(t)
        b = np.cross(n, t)
        dirs = disk[:, :1] * t + disk[:, 1:2] * b + disk[:, 2:] * n
        org = Vector(row[:3] + n * 0.006)
        if piece.ground and org.y < 0.004:
            org.y = 0.004
        occ = 0.0
        for d in dirs:
            h = tree.ray_cast(org, Vector(d), reach)
            if h[0] is not None:
                q = h[3] / reach
                occ += 1 - q * q
        out[k] = 1 - occ / rays
    return np.clip(out[inv.reshape(-1)], 0.03, 1) ** piece.ao_power


# ---- stone -------------------------------------------------------------------------------------

def panel_stone(outline, front, back, rng, bevel=0.035, chip=0.0, nick=0.4, skip=(), tilt=0.0, bulge=0.004, uvmap=None,
                plane='xy', layer='brick', soot=0.0, tint=None, uvoff=(0, 0)):
    """A stone in a course: a flat face with worn, chipped arrises falling to the joint. No sides, no back.
    outline: convex, counter-clockwise, in the plane's two axes. skip: outline edges that run on into the next piece."""
    P = A(outline, float)
    k = len(P)
    nor = []
    for i in range(k):
        d = P[(i + 1) % k] - P[i]
        nor.append(A([-d[1], d[0]]) / max(np.linalg.norm(d), 1e-9))
    off = [0.0 if i in skip else bevel * rng.uniform(0.75, 1.3) for i in range(k)]

    def corner(i, a, b):
        n0, n1 = nor[i - 1], nor[i]
        M = A([n0, n1])
        if abs(np.linalg.det(M)) < 0.05:
            return P[i] + n1 * b
        return np.linalg.solve(M, A([n0 @ P[i] + a, n1 @ P[i] + b]))
    out, inn, flat = [], [], []
    for i in range(k):
        e0, e1 = (i - 1) % k, i
        L0, L1 = np.linalg.norm(P[i] - P[e0]), np.linalg.norm(P[(i + 1) % k] - P[i])
        if chip and e0 not in skip and e1 not in skip and rng.random() < chip:
            c0, c1 = min(L0 * 0.4, rng.uniform(0.07, 0.17)), min(L1 * 0.4, rng.uniform(0.07, 0.17))
            pa, pb = P[i] + (P[e0] - P[i]) / L0 * c0, P[i] + (P[(i + 1) % k] - P[i]) / L1 * c1
            out += [pa, P[i], pb]
            inn += [pa + nor[e0] * off[e0], P[i] + ((pa + pb) / 2 - P[i]) * rng.uniform(1.0, 1.35), pb + nor[e1] * off[e1]]
            flat += [e0 in skip, False, e1 in skip]
        else:
            out.append(P[i])
            inn.append(corner(i, off[e0], off[e1]))
            flat.append(e1 in skip)
        if e1 not in skip and L1 > 0.4 and rng.random() < nick:
            t = rng.uniform(0.3, 0.7)
            q = P[i] + (P[(i + 1) % k] - P[i]) * t
            out.append(q)
            inn.append(q + nor[e1] * off[e1] * rng.uniform(1.4, 2.4))
            flat.append(False)
    n = len(out)
    out, inn = A(out), A(inn)
    c = P.mean(0)
    half = np.abs(P - c).max(0)
    tx, ty = (rng.uniform(-1, 1, 2) * tilt) if not skip else (0, 0)
    z = front + ((inn - c) / half) @ A([tx, ty])
    v2 = np.concatenate([out, inn, [c]])
    d = np.concatenate([np.full(n, back), z, [front + bulge]])
    f = []
    for i in range(n):
        j = (i + 1) % n
        if not flat[i] or np.linalg.norm(out[i] - inn[i]) > 1e-6 and np.linalg.norm(out[j] - inn[j]) > 1e-6:
            f += [(i, j, n + j), (i, n + j, n + i)]
        f.append((n + i, n + j, 2 * n))
    f = A(f)
    if plane == 'xy':
        v = np.stack([v2[:, 0], v2[:, 1], d], 1)
    elif plane == 'xz':
        v, f = np.stack([v2[:, 0], d, v2[:, 1]], 1), f[:, ::-1]
    elif plane == 'zy':                            # faces +x; first axis runs towards -z
        v = np.stack([d, v2[:, 1], -v2[:, 0]], 1)
    uv = None
    if uvmap is not None:
        t = uvmap(v2) + A(uvoff)
        uv = t[f]
    return Part(v, f, layer, uv=uv, angle=55, soot=soot, tint=rng.random() if tint is None else tint)


def stone(size, rng, bevel=0.03, chips=2, jitter=0.0, drop=(), layer='trim', chipsize=0.12, segments=1, **kw):
    """A loose or full block, centred: box, corners struck off, all edges bevelled. drop: sides to leave out, like '-y'."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    s = A(size, float)
    for w in bm.verts:
        w.co = Vector([w.co[i] * s[i] * (1 + jitter * rng.uniform(-1, 1)) for i in range(3)])
    for _ in range(chips):
        c = A([rng.choice([-1, 1]) for _ in range(3)], float)
        for d in drop:                             # break only what shows
            ax = 'xyz'.index(d[1])
            c[ax] = -1 if d[0] == '+' else 1
        if rng.random() < 0.5:
            c[rng.integers(3)] = 0
        if not c.any():
            continue
        n = c * rng.uniform(0.6, 1.4, 3)
        n /= np.linalg.norm(n)
        q = c * s / 2 - n * min(chipsize, s.min() * 0.45) * rng.uniform(0.35, 1.0)
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        r = bmesh.ops.bisect_plane(bm, geom=g, plane_co=q, plane_no=n, clear_outer=True)
        es = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if es:
            bmesh.ops.edgenet_fill(bm, edges=es)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.004)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts[:], edges=bm.edges[:])
    if bevel:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.2]
        if drop:
            def hidden(face):
                n, c = face.normal, face.calc_center_median()
                return any((n['xyz'.index(d[1])] * (1 if d[0] == '+' else -1)) > 0.95 for d in drop)
            es = [e for e in es if not any(hidden(q) for q in e.link_faces)]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=segments, profile=0.5, affect='EDGES', clamp_overlap=True)
    if drop:
        bm.normal_update()
        dead = [q for q in bm.faces if any((q.normal['xyz'.index(d[1])] * (1 if d[0] == '+' else -1)) > 0.95 for d in drop)]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
    p = from_bm(bm, layer, **kw)
    return one_face(p, rng) if layer in ('brick', 'slab') else p


def one_face(p, rng):
    """Gives each side of a block the face of one painted stone, so no painted joint runs across it."""
    from layout import SLABS, bricks
    fn, _ = face_normals(p.v, p.f)
    uv = box_uv(p.v[p.f], fn, p)
    ax = np.argmax(np.abs(fn) * (1, 1.02, 1), axis=1) * 2 + (np.take_along_axis(fn, np.argmax(np.abs(fn) * (1, 1.02, 1), axis=1)[:, None], 1)[:, 0] > 0)
    rects = [(x0, 2 - y1, x1, 2 - y0) for x0, y0, x1, y1 in bricks()] if p.layer == 'brick' else SLABS
    m = 0.045
    for k in np.unique(ax):
        s = ax == k
        lo, hi = uv[s].min((0, 1)), uv[s].max((0, 1))
        x0, y0, x1, y1 = rects[rng.integers(len(rects))]
        a, b = A([x0 + m, y0 + m]) / 2, A([x1 - m, y1 - m]) / 2
        sc = np.minimum(1.0, (b - a) / np.maximum(hi - lo, 1e-6))
        uv[s] = a + (uv[s] - lo) * sc + (b - a - (hi - lo) * sc) * rng.random(2)
    p.uv = uv
    return p


def from_bm(bm, layer, **kw):
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.index_update()
    v = A([w.co[:] for w in bm.verts])
    f = A([[w.index for w in q.verts] for q in bm.faces])
    bm.free()
    kw.setdefault('angle', 40)
    return Part(v, f, layer, **kw)


# ---- turned, swept and cut shapes ----------------------------------------------------------------

def lathe(profile, seg, layer='iron', start=0.0, arc=360.0, squash=(1, 1), flip=False, wobble=None, **kw):
    """profile: (radius, y) from the bottom up, outside on the right. wobble(angle, y) scales the radius."""
    pr = A(profile, float)
    full = abs(arc - 360) < 1e-6
    n = seg if full else seg + 1
    a = np.radians(start) + np.radians(arc) * np.arange(n) / seg
    v = []
    for r, y in pr:
        rr = r * (wobble(a, y) if wobble else 1)
        v.append(np.stack([np.sin(a) * rr * squash[0], np.full(n, y), np.cos(a) * rr * squash[1]], 1))
    v = np.concatenate(v)
    f = []
    for i in range(len(pr) - 1):
        for j in range(seg):
            k = (j + 1) % n
            p, q, r_, s = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j
            if pr[i][0] > 1e-6:
                f.append((p, q, r_))
            if pr[i + 1][0] > 1e-6:
                f.append((p, r_, s))
    f = A(f)
    if flip:
        f = f[:, ::-1]
    kw.setdefault('angle', 48)
    return Part(v, f, layer, **kw)


def sweep(path, section, layer='trim', up=None, closed=False, caps=False, scale=None, **kw):
    """section: (a, b) points; b runs along `normal`, a along the path's side vector, so a section drawn
    counter-clockwise seen with the path coming at you faces outwards. path: (N, 3)."""
    p = A(path, float)
    s = A(section, float)
    n, m = len(p), len(s)
    if closed:
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    else:
        t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    if up is None:
        up = A([0, 0, 1.0]) if abs(t[:, 2]).max() < 0.9 else A([0, 1.0, 0])
    side = np.cross(t, up)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    nrm = np.cross(side, t)
    # mitre: keep the width where the path turns
    mit = np.ones(n)
    for i in range(n):
        if closed or 0 < i < n - 1:
            d = p[i] - p[i - 1]
            d /= np.linalg.norm(d)
            mit[i] = 1 / max(0.5, float(d @ t[i]))
    sc = np.ones(n) if scale is None else np.asarray(scale, float)
    v = (p[:, None] + side[:, None] * (s[None, :, :1] * (mit * sc)[:, None, None]) + nrm[:, None] * (s[None, :, 1:] * sc[:, None, None])).reshape(-1, 3)
    f = []
    ring = kw.pop('ring', True)
    for i in range(n if closed else n - 1):
        for j in range(m if ring else m - 1):
            a, b = i * m + j, i * m + (j + 1) % m
            c, d = ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j
            f += [(a, b, c), (a, c, d)]
    if caps:
        for i in range(1, m - 1):
            f += [(0, i + 1, i), ((n - 1) * m, (n - 1) * m + i, (n - 1) * m + i + 1)]
    kw.setdefault('angle', 40)
    return Part(v, A(f), layer, **kw)


def tube(path, r, sides=6, layer='iron', caps=True, up=None, closed=False, turn=0.0, **kw):
    a = -(np.arange(sides) / sides * 2 * PI + turn)
    sec = np.stack([np.cos(a), np.sin(a)], 1)
    n = len(path)
    sc = np.broadcast_to(np.asarray(r, float), (n,))
    kw.setdefault('angle', 80 if sides > 4 else 40)
    p = sweep(path, sec, layer, up=up, closed=closed, caps=caps and not closed, scale=sc, **kw)
    return outward(p)


def outward(p):
    """Flips a closed part whose volume came out negative."""
    q = p.v[p.f]
    if np.einsum('ij,ij->i', q[:, 0], np.cross(q[:, 1], q[:, 2])).sum() < 0:
        p.f = p.f[:, ::-1]
    return p


def slab_cut(outline, z0, z1, layer='wood', bevel=0.012, back=True, **kw):
    """A flat board cut to an outline in x, y (counter-clockwise), from z0 to z1, front arris bevelled."""
    P = A(outline, float)
    k = len(P)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in P]
    face = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[face])
    for w in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
        w.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        zz = [z1] if not back else [z0, z1]
        es = [e for e in bm.edges if any(abs(w.co.z - q) < 1e-6 for q in zz for w in [e.verts[0]]) and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    if not back:
        bm.normal_update()
        bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.normal.z < -0.95], context='FACES')
    return from_bm(bm, layer, **kw)


def pointed(w, spring, radius, n, x0=0.0):
    """Points of a pointed arch from the left springing over the top to the right one, in x, y."""
    c = radius - w
    a1 = math.acos(c / radius)
    left = [(c - radius * math.cos(a), spring + radius * math.sin(a)) for a in np.linspace(0, a1, n + 1)]
    return [(x0 + x, y) for x, y in left] + [(x0 - x, y) for x, y in left[-2::-1]]


def arch_x(w, spring, radius, y):
    """Half-width of the opening at height y; 0 above the point."""
    if y <= spring:
        return w
    c, dy = radius - w, y - spring
    return max(0.0, math.sqrt(max(0, radius * radius - dy * dy)) - c)


# ---- soft shapes: distance fields, surface nets, decimation ---------------------------------------

class Field:
    """A distance field on a grid. Shapes are joined with a soft minimum so wax flows into wax."""

    def __init__(self, lo, hi, h):
        self.lo, self.h = A(lo, float), h
        self.n = np.ceil((A(hi, float) - self.lo) / h).astype(int) + 1
        self.X, self.Y, self.Z = np.meshgrid(*[self.lo[i] + h * np.arange(self.n[i]) for i in range(3)], indexing='ij', sparse=False)
        self.X, self.Y, self.Z = (a.astype(np.float32) for a in (self.X, self.Y, self.Z))
        self.d = np.full(self.X.shape, 9.0, np.float32)

    def box_of(self, lo, hi, pad):
        a = np.clip(np.floor((A(lo) - pad - self.lo) / self.h).astype(int), 0, self.n - 1)
        b = np.clip(np.ceil((A(hi) + pad - self.lo) / self.h).astype(int) + 1, 1, self.n)
        return tuple(slice(i, max(i + 1, j)) for i, j in zip(a, b))

    def join(self, q, d, k):
        o = self.d[q]
        if k > 0:
            m = np.maximum(k - np.abs(o - d), 0) / k
            self.d[q] = np.minimum(o, d) - m * m * k * 0.25
        else:
            self.d[q] = np.minimum(o, d)

    def capsule(self, a, b, ra, rb, k=0.02, squash=None):
        a, b = A(a, float), A(b, float)
        r = max(ra, rb)
        q = self.box_of(np.minimum(a, b) - r, np.maximum(a, b) + r, k + 3 * self.h)
        x, y, z = self.X[q] - a[0], self.Y[q] - a[1], self.Z[q] - a[2]
        e = b - a
        t = np.clip((x * e[0] + y * e[1] + z * e[2]) / max(e @ e, 1e-9), 0, 1)
        d = np.sqrt((x - t * e[0]) ** 2 + (y - t * e[1]) ** 2 + (z - t * e[2]) ** 2) - (ra + (rb - ra) * t)
        self.join(q, d.astype(np.float32), k)

    def ellipsoid(self, c, r, k=0.02):
        c, r = A(c, float), A(r, float)
        q = self.box_of(c - r, c + r, k + 3 * self.h)
        x, y, z = (self.X[q] - c[0]) / r[0], (self.Y[q] - c[1]) / r[1], (self.Z[q] - c[2]) / r[2]
        l = np.sqrt(x * x + y * y + z * z)
        g = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
        self.join(q, (l * (l - 1) / np.maximum(g, 1e-6)).astype(np.float32), k)

    def cylinder(self, c, r0, r1, y0, y1, k=0.02, rnd=0.01, wob=None):
        """Upright, radius r0 at y0 to r1 at y1."""
        r = max(r0, r1) * 1.25
        q = self.box_of((c[0] - r, y0, c[1] - r), (c[0] + r, y1, c[1] + r), k + 3 * self.h)
        x, y, z = self.X[q] - c[0], self.Y[q], self.Z[q] - c[1]
        rad = r0 + (r1 - r0) * np.clip((y - y0) / (y1 - y0), 0, 1)
        if wob is not None:
            rad = rad * wob(np.arctan2(x, z), y)
        a = np.hypot(x, z) - rad + rnd
        b = np.maximum(y0 - y, y - y1) + rnd
        d = np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - rnd
        self.join(q, d.astype(np.float32), k)

    def sub_ellipsoid(self, c, r, k=0.02):
        c, r = A(c, float), A(r, float)
        q = self.box_of(c - r, c + r, k + 3 * self.h)
        x, y, z = (self.X[q] - c[0]) / r[0], (self.Y[q] - c[1]) / r[1], (self.Z[q] - c[2]) / r[2]
        l = np.sqrt(x * x + y * y + z * z)
        d = -((l - 1) * r.min()).astype(np.float32)
        o = self.d[q]
        m = np.maximum(k - np.abs(o - d), 0) / k
        self.d[q] = np.maximum(o, d) + m * m * k * 0.25

    def keep(self, d):
        """Intersects with a field given as an array."""
        self.d = np.maximum(self.d, d.astype(np.float32))

    def run(self, pts, r0, r1, bulb=1.35, k=0.02):
        """A drip: a run along pts that ends in a heavier bead."""
        p = A(pts, float)
        n = len(p)
        for i in range(n - 1):
            ra, rb = r0 + (r1 - r0) * i / (n - 1), r0 + (r1 - r0) * (i + 1) / (n - 1)
            self.capsule(p[i], p[i + 1], ra, rb, k)
        rr = r1 * bulb
        self.ellipsoid(p[-1], (rr, rr * 1.25, rr), k)

    def mesh(self, tris, layer='wax', cut=None, relax=1, **kw):
        """Surface nets, then decimation to `tris`, with normals taken from the field itself.
        cut(v) -> bool mask of vertices whose faces are never seen (all three true: dropped)."""
        v, f = surface_nets(self.d, self.lo, self.h, relax)
        if cut is not None:
            m = cut(v)
            f = f[~m[f].all(1)]
            used = np.unique(f)
            re = np.full(len(v), -1)
            re[used] = np.arange(len(used))
            v, f = v[used], re[f]
        if tris and len(f) > tris:
            v, f = decimate(v, f, tris)
        from scipy.ndimage import map_coordinates
        g = []
        e = self.h * 0.9
        for i in range(3):
            o = np.zeros(3)
            o[i] = e
            a = map_coordinates(self.d, ((v + o - self.lo) / self.h).T, order=1, mode='nearest')
            b = map_coordinates(self.d, ((v - o - self.lo) / self.h).T, order=1, mode='nearest')
            g.append(a - b)
        g = np.stack(g, 1)
        n = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        return Part(v, f, layer, n=n, **kw)


def surface_nets(d, lo, h, relax=1):
    s = d < 0
    c = np.zeros(tuple(k - 1 for k in d.shape), np.uint8)
    for i in range(8):
        a, b, e = i & 1, i >> 1 & 1, i >> 2 & 1
        c += s[a:d.shape[0] - 1 + a, b:d.shape[1] - 1 + b, e:d.shape[2] - 1 + e]
    act = (c > 0) & (c < 8)
    idx = np.full(act.shape, -1, np.int64)
    cells = np.argwhere(act)
    idx[act] = np.arange(len(cells))
    acc, cnt = np.zeros((len(cells), 3)), np.zeros(len(cells))
    cor = A([(i & 1, i >> 1 & 1, i >> 2 & 1) for i in range(8)])
    val = np.stack([d[tuple((cells + q).T)] for q in cor], 1).astype(float)
    for i in range(8):
        for ax in range(3):
            if cor[i][ax]:
                continue
            j = i | (1 << ax)
            a, b = val[:, i], val[:, j]
            m = (a < 0) != (b < 0)
            t = np.where(m, a / np.where(m, a - b, 1), 0)
            p = cor[i] + (cor[j] - cor[i]) * t[:, None]
            acc[m] += p[m]
            cnt[m] += 1
    v = lo + h * (cells + acc / cnt[:, None])
    f = []
    for ax in range(3):
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3
        sl = [slice(None)] * 3
        sl[ax] = slice(0, -1)
        sh = [slice(None)] * 3
        sh[ax] = slice(1, None)
        a, b = s[tuple(sl)], s[tuple(sh)]
        e = np.argwhere(a != b)
        e = e[(e[:, o1] > 0) & (e[:, o2] > 0) & (e[:, o1] < act.shape[o1]) & (e[:, o2] < act.shape[o2])]
        inside = a[tuple(e.T)]
        q = []
        for x, y in ((0, 0), (1, 0), (1, 1), (0, 1)):
            w = e.copy()
            w[:, o1] -= x
            w[:, o2] -= y
            q.append(idx[tuple(w.T)])
        q = np.stack(q, 1)
        q[~inside] = q[~inside][:, ::-1]
        f += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return v, np.concatenate(f)


def decimate(v, f, tris):
    me = bpy.data.meshes.new('d')
    me.from_pydata(v.tolist(), [], f.tolist())
    ob = bpy.data.objects.new('d', me)
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = min(1, tris / len(f))
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    m2 = ev.to_mesh()
    m2.calc_loop_triangles()
    vv = np.empty(len(m2.vertices) * 3)
    m2.vertices.foreach_get('co', vv)
    ff = np.empty(len(m2.loop_triangles) * 3, np.int32)
    m2.loop_triangles.foreach_get('vertices', ff)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return vv.reshape(-1, 3), ff.reshape(-1, 3).astype(np.int64)


# ---- output ------------------------------------------------------------------------------------

def write_glb(path, done):
    buf, views, acc, meshes, nodes, roots = bytearray(), [], [], [], [], []

    def put(a, target, kind, ctype, norm=False, mm=False):
        while len(buf) % 4:
            buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, 'target': target})
        buf.extend(a.tobytes())
        e = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a) if a.ndim > 1 else a.size, 'type': kind}
        if norm:
            e['normalized'] = True
        if mm:
            e['min'], e['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(e)
        return len(acc) - 1
    for m in done:
        at = {'POSITION': put(m['pos'].astype('<f4'), 34962, 'VEC3', 5126, mm=True),
              'NORMAL': put(m['nor'].astype('<f4'), 34962, 'VEC3', 5126),
              'TEXCOORD_0': put(m['uv'].astype('<f4'), 34962, 'VEC2', 5126),
              'TEXCOORD_1': put(m['uv1'].astype('<f4'), 34962, 'VEC2', 5126),
              'COLOR_0': put(np.round(m['col'] * 255).astype(np.uint8), 34962, 'VEC4', 5121, norm=True)}
        ix = put(m['idx'].reshape(-1).astype('<u4'), 34963, 'SCALAR', 5125)
        meshes.append({'name': m['name'], 'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]})
        node = {'name': m['name'], 'mesh': len(meshes) - 1}
        nodes.append(node)
        roots.append(len(nodes) - 1)
        kids = []
        for i, p in enumerate(m['flames']):
            nodes.append({'name': 'flame' if i == 0 else f'flame.{i:03d}', 'translation': [round(float(c), 4) for c in p]})
            kids.append(len(nodes) - 1)
        if kids:
            node['children'] = kids
    while len(buf) % 4:
        buf.append(0)
    js = json.dumps({'asset': {'version': '2.0', 'generator': 'candlemourn kit.py'}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes,
                     'meshes': meshes, 'materials': [{'name': 'kit', 'pbrMetallicRoughness': {}}], 'accessors': acc, 'bufferViews': views,
                     'buffers': [{'byteLength': len(buf)}]}, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)))
        fh.write(struct.pack('<I4s', len(js), b'JSON') + js)
        fh.write(struct.pack('<I4s', len(buf), b'BIN\0') + buf)
