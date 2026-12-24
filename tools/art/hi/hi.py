"""Sculpt, lower, unwrap, bake, paint: how a character with real surface is made (docs/LOOK.md).

  1. sculpt()            a signed distance field in metres -> a fine mesh (3 to 5 mm), only where the surface is
     drape()             a sheet of cloth dropped on a body by Blender's cloth solver; thick() gives it two sides
     Piece               a fine mesh with: tag, the bones it may hang on, and four masks of its own per vertex
  2. low()               every piece with its own number of triangles, unwrapped together
  3. bake()              position, normal in bind space, occlusion, piece number and masks into texture space
  4. a painter in numpy  gets those maps, texel by texel, and gives colour, roughness, metal, glow, translucency and height
  5. ship()              bones by the nearest place of the old body, GLB, KTX2 textures, pictures

Axes are those of the exported file: metres, +Y up, facing +Z, the left hand at +X. Nothing is random: noise is hashed.
"""
import math, os, subprocess, sys, time
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path[:0] = [HERE, os.path.dirname(HERE)]
import glb
V = lambda *a: np.array(a, dtype=np.float32)
BASISU = os.environ.get('BASISU', os.path.expanduser('~/tools/basis_universal/bin/basisu'))

# ------------------------------------------------------------------------------------------------ fields
def lerp(a, b, t): return a + (b - a) * t
def sat(x): return np.clip(x, 0, 1)
def smooth(a, b, x): t = sat((x - a) / (b - a if b != a else 1e-9)); return t * t * (3 - 2 * t)
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smin(a, b, k): h = sat(.5 + .5 * (b - a) / k); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ball(p, c, r): """r may be three radii."""; q = (p - V(*c)); r = np.broadcast_to(np.asarray(r, np.float32), 3); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def limb(p, a, b, ra, rb):
    """A round cone from a to b."""
    a, b = V(*a), V(*b); d = b - a; t = sat(((p - a) @ d) / max(float(d @ d), 1e-9)); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - lerp(ra, rb, t)
def box(p, c, h, r=0.0, R=None):
    q = p - V(*c); q = q @ np.asarray(R, np.float32) if R is not None else q; q = np.abs(q) - (V(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r

def _hash(x, y, z, s):
    h = (x.astype(np.uint32) * np.uint32(374761393) + y.astype(np.uint32) * np.uint32(668265263) + z.astype(np.uint32) * np.uint32(2246822519) + np.uint32((s * 1274126177) & 0xffffffff)); h ^= h >> np.uint32(13); h *= np.uint32(1274126177); h ^= h >> np.uint32(16); return (h & np.uint32(0xffff)).astype(np.float32) / 65535
def noise(p, f=1.0, s=0):
    """Smooth value noise, 0..1. f may be three frequencies: stretch it along a grain."""
    q = np.asarray(p, np.float32) * np.asarray(f, np.float32); i = np.floor(q); u = q - i; u = u * u * (3 - 2 * u); i = i.astype(np.int64) & 0xffffffff; r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + (u[..., 0] if a else 1 - u[..., 0]) * (u[..., 1] if b else 1 - u[..., 1]) * (u[..., 2] if c else 1 - u[..., 2]) * _hash(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, s)
    return r
def fbm(p, f=1.0, s=0, o=4):
    r = t = 0; a = 1.0
    for k in range(o): r = r + a * noise(p, np.asarray(f) * 2.03 ** k, s + 31 * k); t += a; a *= .5
    return r / t
def ridge(p, f=1.0, s=0, o=4):
    """Sharp crests, 0..1: cracks, veins, torn threads."""
    r = t = 0; a = 1.0
    for k in range(o): r = r + a * (1 - np.abs(noise(p, np.asarray(f) * 2.03 ** k, s + 31 * k) * 2 - 1)); t += a; a *= .5
    return r / t
def cells(p, f=1.0, s=0):
    """Distance to the nearest and second nearest of one point per cell: (d1, d2), about 0..1."""
    q = np.asarray(p, np.float32) * f; i = np.floor(q); u = q - i; i = i.astype(np.int64) & 0xffffffff; d1 = np.full(q.shape[:-1], 9., np.float32); d2 = d1.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                k = (i + np.array([a, b, c])) & 0xffffffff; o = np.stack([_hash(k[..., 0], k[..., 1], k[..., 2], s + n) for n in (1, 2, 3)], -1) + V(a, b, c) - u; d = np.linalg.norm(o, axis=-1); far = np.maximum(d, d1); d1 = np.minimum(d, d1); d2 = np.minimum(d2, far)
    return d1, d2

# ------------------------------------------------------------------------------------------------ fine meshes
class Piece:
    """A fine mesh. `bones`: names it may hang on (None: any). `mask` (n,4): free numbers 0..1 that the painter gets back. `tris`: how many it may keep. `density`: how much more room it gets in the texture."""
    def __init__(s, v, f, tag, bones=None, mask=None, tris=800, density=1.0, deg=60): s.v = np.asarray(v, np.float64); s.f = np.asarray(f, np.int64); s.tag = tag; s.bones = bones; s.mask = np.zeros((len(s.v), 4), np.float32) if mask is None else np.asarray(mask, np.float32); s.tris = tris; s.density = density; s.deg = deg; s.weights = None; s.low = None
    def normals(s): return vnormals(s.v, s.f)
    def push(s, d): """Moves the surface along its normal by d metres (number per vertex)."""; s.v = s.v + s.normals() * np.asarray(d)[:, None]; return s
    def mirrored(s, swap=lambda b: b[:-1] + {'L': 'R', 'R': 'L'}.get(b[-1], b[-1])):
        q = Piece(s.v * [-1, 1, 1], s.f[:, ::-1], s.tag, None if s.bones is None else [swap(b) for b in s.bones], s.mask.copy(), s.tris, s.density, s.deg); return q

def vnormals(v, f):
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, f[:, k], c)
    return norm(n)

def sculpt(field, lo, hi, step=.004, smooth_px=0.0, coarse=6):
    """The surface where field(p (n,3) float32) = 0, inside the box lo..hi. The field is worked out coarsely first and finely only near the surface, so it may be as rich as it likes; it must not lie by more than a factor of about two about distances."""
    from skimage.measure import marching_cubes
    lo = np.asarray(lo, np.float32); hi = np.asarray(hi, np.float32); B = coarse; n = np.ceil((hi - lo) / step / B).astype(int); g = [lo[k] + (np.arange(n[k]) + .5) * B * step for k in range(3)]
    C = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3).astype(np.float32); d = np.concatenate([field(q) for q in np.array_split(C, max(1, len(C) // 200000))]); full = np.repeat(np.repeat(np.repeat(d.reshape(n), B, 0), B, 1), B, 2).astype(np.float32)
    near = np.where(np.abs(d) < B * step * 1.75)[0]; o = (np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3) - (B - 1) / 2) * step
    ix = np.stack(np.unravel_index(near, n), 1)
    for k in range(0, len(near), 3000):
        p = (C[near[k:k + 3000]][:, None] + o[None]).reshape(-1, 3).astype(np.float32); e = field(p).reshape(-1, B, B, B)
        for m, (a, b, c) in enumerate(ix[k:k + 3000]): full[a * B:a * B + B, b * B:b * B + B, c * B:c * B + B] = e[m]
    if smooth_px: full = ndi.gaussian_filter(full, smooth_px)
    v, f, _, _ = marching_cubes(full, 0.0, gradient_direction='ascent'); v = v * step + lo + step * .5
    return v.astype(np.float64), f[:, ::-1].astype(np.int64)

def biggest(v, f, keep=1, least=0):
    """Drops loose crumbs: keeps the `keep` largest shells and any with at least `least` faces."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([f[:, :2], f[:, 1:]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(v), len(v))), directed=False); c = np.bincount(l[f[:, 0]]); rank = np.argsort(-c); good = np.zeros(len(c), bool); good[rank[:keep]] = True
    if least: good |= c >= least
    f = f[good[l[f[:, 0]]]]; u, i = np.unique(f, return_inverse=True); return v[u], i.reshape(-1, 3)

# ------------------------------------------------------------------------------------------------ blender
def bl():
    import bpy; return bpy
def fresh(): b = bl(); b.ops.wm.read_factory_settings(use_empty=True); return b
def obj(v, f, name='o'):
    b = bl(); m = b.data.meshes.new(name); f = np.asarray(f); m.vertices.add(len(v)); m.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); k = f.shape[1]
    m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); m.update(calc_edges=True); m.validate()
    o = b.data.objects.new(name, m); b.context.scene.collection.objects.link(o); return o
def take(o, evaluated=True):
    b = bl(); m = o.evaluated_get(b.context.evaluated_depsgraph_get()).to_mesh() if evaluated else o.data; m.calc_loop_triangles(); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); f = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', f); return v.reshape(-1, 3).astype(np.float64), f.reshape(-1, 3).astype(np.int64)
def only(o): b = bl(); [x.select_set(False) for x in b.context.view_layer.objects]; o.select_set(True); b.context.view_layer.objects.active = o

def drape(v, quads, pinned, colliders, frames=45, stiffness=3.0, bend=.08, mass=.35, gravity=(0, -9.8, 0), pin_strength=1.0, self_collide=False, wind=None, gap=.006, damping=6, shrink=0.0, friction=8):
    """Lets a sheet (v, quads) hang: `pinned` per vertex 0..1, `colliders` a list of (v, f). Coarse bodies are quickest. Gives the vertices when it has come to rest."""
    b = fresh(); sc = b.context.scene; sc.gravity = gravity
    for cv, cf in colliders: o = obj(cv, cf, 'body'); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = gap; o.collision.cloth_friction = friction
    o = obj(v, quads, 'cloth'); g = o.vertex_groups.new(name='pin')
    for w in np.unique(np.round(pinned, 2)):
        if w > 0: g.add(np.where(np.round(pinned, 2) == w)[0].tolist(), float(w), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiffness * 5; s.shear_stiffness = stiffness; s.bending_stiffness = bend; s.vertex_group_mass = 'pin'; s.pin_stiffness = pin_strength; s.air_damping = 1; s.tension_damping = s.compression_damping = damping; s.shrink_min = shrink
    m.collision_settings.distance_min = gap; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = self_collide; m.collision_settings.self_distance_min = gap * .8
    m.point_cache.frame_end = frames; sc.frame_end = frames
    for k in range(1, frames + 1): sc.frame_set(k)
    return take(o)[0]

def finer(v, f, levels=1, step=0.0):
    """Subdivides a sheet or a mesh smoothly (Catmull-Clark)."""
    fresh(); o = obj(v, f); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = levels; return take(o)
def thick(v, f, by=.008, step=.004):
    """An open sheet gets two sides and a rounded rim, as one closed skin of even small triangles."""
    fresh(); o = obj(v, f); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = by; m.offset = 0; r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = step; r.adaptivity = 0; return take(o)
def fuse(parts, step=.004):
    """Several meshes that run into each other become one skin."""
    fresh(); n = 0; V_, F_ = [], []
    for v, f in parts: V_.append(v); F_.append(np.asarray(f) + n); n += len(v)
    o = obj(np.concatenate(V_), np.concatenate(F_)); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = step; return take(o)
def fewer(v, f, tris, group=None):
    """Collapses edges down to about `tris` triangles."""
    fresh(); o = obj(v, f); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(1, len(f))); m.use_collapse_triangulate = True; return take(o)

# ------------------------------------------------------------------------------------------------ low, unwrap, bake
class Low: pass
def low(pieces, size=1024, gap=3, cost=3.2, bend=1.2, brute=False, straight=None):
    """All pieces lowered and unwrapped into one square (xatlas). Gives v, n, uv, f with corners split at the seams, and `piece` per vertex. A higher `cost` and a lower `bend` make fewer, larger islands."""
    import xatlas
    at = xatlas.Atlas(); keep = []
    for k, p in enumerate(pieces):
        a, b = p.low if p.low is not None else fewer(p.v, p.f, p.tris)
        b = b[(b[:, 0] != b[:, 1]) & (b[:, 1] != b[:, 2]) & (b[:, 0] != b[:, 2])]; b = b[np.sort(np.unique(np.sort(b, 1), axis=0, return_index=True)[1])]          # Blender drops doubled triangles, and every map would slip by one
        n = vnormals(a, b); keep.append((a, b, n)); at.add_mesh((a * p.density).astype(np.float32), b.astype(np.uint32), n.astype(np.float32))
    c = xatlas.ChartOptions(); c.max_iterations = 3; c.normal_deviation_weight = bend if straight is None else straight; c.max_cost = cost; o = xatlas.PackOptions(); o.resolution = size; o.padding = gap; o.bilinear = True; o.rotate_charts = True; o.create_image = False; o.bruteForce = brute
    # One square: the scale is lowered until everything finds room in it.
    area = sum(np.linalg.norm(np.cross(a[b[:, 1]] - a[b[:, 0]], a[b[:, 2]] - a[b[:, 0]]), axis=1).sum() / 2 * p.density ** 2 for (a, b, _), p in zip(keep, pieces)); per = size * math.sqrt(.80 / area); L = Low(); vs, ns, us, fs, ps, n = [], [], [], [], [], 0
    o.texels_per_unit = per; at.generate(c, o)
    lo, hi_ = per * .4, per
    if at.atlas_count > 1:
        for _ in range(7):
            mid = (lo + hi_) / 2; q = xatlas.Atlas(); [q.add_mesh((a * p.density).astype(np.float32), b.astype(np.uint32), nn.astype(np.float32)) for (a, b, nn), p in zip(keep, pieces)]; o.texels_per_unit = mid; q.generate(c, o)
            if q.atlas_count > 1: hi_ = mid
            else: lo, at = mid, q
    w, h = at.width, at.height
    for k, (a, b, nn) in enumerate(keep): m, f, uv = at[k]; m = m.astype(int); vs.append(a[m]); ns.append(nn[m]); us.append(uv * [w / size, h / size] if max(w, h) <= size else uv * [w / max(w, h), h / max(w, h)]); fs.append(f.astype(int) + n); ps.append(np.full(len(m), k)); n += len(m)
    L.v, L.n, L.uv, L.f, L.piece = np.concatenate(vs), np.concatenate(ns), np.concatenate(us), np.concatenate(fs), np.concatenate(ps); t = L.uv[L.f]; e, g = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; L.used = float(np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]).sum() / 2)
    print(f'low: {len(L.f)} triangles, {len(L.v)} corners, {L.used:.0%} of the square used, {at.chart_count} islands'); return L

class Maps: pass
def raster(L, size):
    """Every texel's place on the low mesh: triangle number (-1 outside) and its three shares."""
    tri = np.full(size * size, -1, np.int64); bar = np.zeros((size * size, 3), np.float32); T = L.uv[L.f] * size - .5
    lo = np.floor(T.min(1)).astype(int).clip(0, size - 1); hi_ = np.ceil(T.max(1)).astype(int).clip(0, size - 1)
    for i, (t, a, b) in enumerate(zip(T, lo, hi_)):
        x, y = np.meshgrid(np.arange(a[0], b[0] + 1), np.arange(a[1], b[1] + 1)); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(d) < 1e-12: continue
        u = ((t[1, 1] - t[2, 1]) * (x - t[2, 0]) + (t[2, 0] - t[1, 0]) * (y - t[2, 1])) / d; v = ((t[2, 1] - t[0, 1]) * (x - t[2, 0]) + (t[0, 0] - t[2, 0]) * (y - t[2, 1])) / d; w = 1 - u - v; ok = (u >= -1e-4) & (v >= -1e-4) & (w >= -1e-4); k = (y * size + x)[ok]; tri[k] = i; bar[k] = np.stack([u[ok], v[ok], w[ok]], 1)
    return tri, bar

def occlusion(P, N, solids, cell=.012, far=.34, rays=28):
    """How much of the sky a place sees past all the pieces, by walking through a grid of what is filled. Coarser than a hand's breadth, softly."""
    allv = np.concatenate(solids); lo = allv.min(0) - .05; dim = np.ceil((allv.max(0) + .05 - lo) / cell).astype(int); G = np.zeros(dim, np.float32); i = ((allv - lo) / cell).astype(int); G[i[:, 0], i[:, 1], i[:, 2]] = 1; G = np.maximum(ndi.gaussian_filter(G, .7) * 1.6, 0).clip(0, 1); G[:, :max(1, int((0 - lo[1]) / cell)), :] = 1
    k = np.arange(rays) + .5; th = np.arccos(1 - 2 * k / rays / 1.0 * .5 * 2); ph = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.cos(ph) * np.sin(th), np.cos(th), np.sin(ph) * np.sin(th)], 1).astype(np.float32); acc = np.zeros(len(P), np.float32); tot = np.zeros(len(P), np.float32); steps = np.geomspace(cell * 2.2, far, 9).astype(np.float32); O = ((P + N * cell * 1.3 - lo) / cell).astype(np.float32)
    for d in D:
        c = np.maximum(N @ d, 0); on = c > .05; q = O[on]; see = np.ones(on.sum(), np.float32)
        for s in steps: j = (q + d * (s / cell)).astype(int); ok = ((j >= 0) & (j < dim)).all(1); j = j.clip(0, dim - 1); see *= 1 - np.where(ok, G[j[:, 0], j[:, 1], j[:, 2]], 0) * (1 - s / far * .75)
        acc[on] += see * c[on]; tot[on] += c[on]
    return acc / np.maximum(tot, 1e-6)

def bake(L, pieces, size=1024, near=10, rays=28, some=()):
    """From the fine pieces into the square. Every texel takes the fine surface closest to it that faces the same way; only its own piece's, but everything darkens everything, except that `some` (tags of pieces that only some bodies wear) darken nothing but themselves. P, N: metres and unit vectors in bind space. mask: the pieces' four numbers. piece: number."""
    t0 = time.time(); M = Maps(); M.size = size; px = size * size; tri, bar = raster(L, size); on = np.where(tri >= 0)[0]; c = L.f[tri[on]]; b = bar[on][..., None]; pl = (L.v[c] * b).sum(1); nl = norm((L.n[c] * b).sum(1)); pc = L.piece[c[:, 0]]
    M.P = np.zeros((px, 3), np.float32); M.N = np.zeros((px, 3), np.float32); M.mask = np.zeros((px, 4), np.float32); M.ao = np.ones(px, np.float32); M.piece = np.full(px, -1, np.int16); M.inside = tri >= 0; M.piece[on] = pc; far = 0
    for k, p in enumerate(pieces):
        m = np.where(pc == k)[0]
        if not len(m): continue
        hn = p.normals(); d, i = cKDTree(p.v).query(pl[m], k=near, workers=3); s = np.median(d[:, 0]) * .5 + 5e-4; g = np.einsum('ijk,ik->ij', hn[i], nl[m]); d2 = d + np.where(g < .15, .05, 0); best = d2.min(1, keepdims=True); w = np.exp(-((d2 - best) / s) ** 2) * (g > -.2) + 1e-9; w /= w.sum(1, keepdims=True); far = max(far, np.quantile(best, .99))
        M.P[on[m]] = np.einsum('ij,ijk->ik', w, p.v[i]); M.N[on[m]] = norm(np.einsum('ij,ijk->ik', w, hn[i])); M.mask[on[m]] = np.einsum('ij,ijk->ik', w, p.mask[i])
    base = [p.v for p in pieces if p.tag not in some]; extra = np.isin(pc, [k for k, p in enumerate(pieces) if p.tag in some]); M.ao[on[~extra]] = occlusion(M.P[on[~extra]], M.N[on[~extra]], base, rays=rays)
    for k, p in enumerate(pieces):
        if p.tag in some and (pc == k).any(): m = on[pc == k]; M.ao[m] = occlusion(M.P[m], M.N[m], base + [p.v], rays=rays)
    s = (size, size); a = ndi.distance_transform_edt(~M.inside.reshape(s), return_distances=False, return_indices=True); M.at = (a[0] * size + a[1]).ravel()
    for a in ('P', 'N', 'mask', 'ao', 'piece'): setattr(M, a, getattr(M, a)[M.at])
    print(f'bake: {time.time() - t0:.0f} s, the low skin lies within {far * 1000:.0f} mm of the fine one, a texel is {texel(M) * 1000:.1f} mm'); return M

def blur(M, a, px):
    """Softens a map without mixing islands that only lie next to each other: weights fall off with the distance in metres."""
    s = M.size; q = a.reshape(s, s, -1).astype(np.float32); ins = M.inside.reshape(s, s, 1).astype(np.float32); return (ndi.gaussian_filter(q * ins, (px, px, 0)) / np.maximum(ndi.gaussian_filter(ins, (px, px, 0)), 1e-3)).reshape(a.shape)
def curve(M, px=2.5):
    """How much the surface bulges (+) or dents (-) at about `px` texels: edges to wear, creases to darken. About -1..1."""
    B = blur(M, M.P, px); return np.clip(((M.P - B) * M.N).sum(1) / (texel(M) * px * .35), -1, 1)
def texel(M):
    """Metres per texel, one number for the whole square."""
    if hasattr(M, 'tx'): return M.tx
    s = M.size; P = M.P.reshape(s, s, 3); i = M.inside.reshape(s, s); d = np.linalg.norm(P[:, 1:] - P[:, :-1], axis=2)[i[:, 1:] & i[:, :-1] & (M.piece.reshape(s, s)[:, 1:] == M.piece.reshape(s, s)[:, :-1])]; M.tx = float(np.median(d)); return M.tx
def bump(M, h, strength=1.0):
    """The normals with a height map h (metres) pressed into them."""
    s = M.size; P = M.P.reshape(s, s, 3).astype(np.float64); H = h.reshape(s, s); N = M.N.reshape(s, s, 3).astype(np.float64); pu, pv = np.gradient(P, axis=1), np.gradient(P, axis=0); hu, hv = np.gradient(H, axis=1), np.gradient(H, axis=0)
    r1, r2 = np.cross(pv, N), np.cross(N, pu); det = np.einsum('ijk,ijk->ij', pu, r1); far = (np.linalg.norm(pu, axis=2) > 6 * texel(M)) | (np.linalg.norm(pv, axis=2) > 6 * texel(M)); g = np.sign(det)[..., None] * (hu[..., None] * r1 + hv[..., None] * r2)
    k = np.abs(det)[..., None]; out = norm(k * N - np.where(far[..., None], 0, strength * g)); bad = ~np.isfinite(out).all(2) | (np.abs(det) < 1e-14); out[bad] = N[bad]; return out.reshape(-1, 3).astype(np.float32)

# ------------------------------------------------------------------------------------------------ bones and files
def weights(L, pieces, old, blend=4):
    """Bones for every corner: from the nearest places of the old body that hang on bones the piece may use. A piece with `weights` (a function v -> (j, w)) says it itself."""
    J = np.zeros((len(L.v), 2), int); W = np.zeros((len(L.v), 2)); W[:, 0] = 1
    for k, p in enumerate(pieces):
        m = np.where(L.piece == k)[0]; v = L.v[m]
        if p.weights is not None: J[m], W[m] = p.weights(v); continue
        ok = np.ones(len(old.v), bool) if p.bones is None else np.isin(old.j[np.arange(len(old.v)), old.w.argmax(1)], [old.index[b] for b in p.bones])
        if p.bones is not None and len(p.bones) == 1: J[m] = old.index[p.bones[0]]; continue
        if not ok.any(): raise ValueError(f'{p.tag}: nothing of the old body hangs on {p.bones}')
        allow = np.ones(len(old.names), bool) if p.bones is None else np.isin(np.arange(len(old.names)), [old.index[b] for b in p.bones]); d, i = cKDTree(old.v[ok]).query(v, k=blend); i = np.where(ok)[0][i]; acc = np.zeros((len(m), len(old.names))); q = 1 / np.maximum(d, .004) ** 2
        for a in range(blend):
            for c in range(2): np.add.at(acc, (np.arange(len(m)), old.j[i[:, a], c]), q[:, a] * old.w[i[:, a], c])
        acc *= allow; o = np.argsort(-acc, 1)[:, :2]; J[m] = o; x = np.take_along_axis(acc, o, 1); W[m] = x / np.maximum(x.sum(1, keepdims=True), 1e-9)
    return J, W

def chain(old, names, along, stops):
    """Weights for a piece that hangs on a row of bones: along(v) -> number, stops: the number at which each bone has it alone."""
    def f(v):
        x = np.interp(along(v), stops if stops[0] < stops[-1] else stops[::-1], np.arange(len(names)) if stops[0] < stops[-1] else np.arange(len(names))[::-1]); a = np.clip(np.floor(x).astype(int), 0, len(names) - 2) if len(names) > 1 else np.zeros(len(v), int); b = np.minimum(a + 1, len(names) - 1); t = np.clip(x - a, 0, 1); ix = np.array([old.index[n] for n in names]); return np.stack([ix[a], ix[b]], 1), np.stack([1 - t, t], 1)
    return f

def spread(M, a):
    """Colour runs past the islands' edges, or the smaller mips would let the background in."""
    return a[M.at] if a.ndim == 1 else a[M.at, :]
def srgb(x): x = sat(x); return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)

def file(name, L, J, W, old, out=None): uv = L.uv.copy(); uv[:, 1] = 1 - uv[:, 1]; glb.swap(old, os.path.join(out or os.path.join(ROOT, 'public/assets'), 'char', f'{name}.glb'), L.v, L.n, uv, L.f, J, W, name)
def ship(name, L, J, W, M, paint, old, out=None, pics=None, size=None, how=None):
    """how: per map (side of the square, 'uastc' or 'etc1s'); etc1s is a third of the download and good enough for colour and roughness. paint: dict of colour (n,3 linear), rough, metal, glow, thin (translucency), normal (n,3), ao. Writes char/<name>.glb and tex/char/<name>_{color,normal,surface}.ktx2."""
    from PIL import Image
    out = out or os.path.join(ROOT, 'public/assets'); s = M.size; os.makedirs(os.path.join(out, 'char'), exist_ok=True); im = lambda a: np.flipud((sat(np.asarray(a, np.float32)).reshape(s, s, -1) * 255 + .5).astype(np.uint8))
    A = np.c_[srgb(paint['colour']), paint['ao']]; N = np.c_[paint['normal'] * .5 + .5, paint['glow']]; R = np.c_[paint['rough'], paint['metal'], paint['thin'], np.ones(s * s)]
    tmp = f'/tmp/hi_{name}'; os.makedirs(tmp, exist_ok=True)
    for k, a in (('color', A), ('normal', N), ('surface', R)):
        i = Image.fromarray(im(spread(M, a)), 'RGBA')
        side, code = (how or {}).get(k, (size or s, 'uastc')); i.save(f'{tmp}/{k}_full.png')
        if side != s: i = Image.fromarray(np.stack([np.asarray(Image.fromarray(np.asarray(i)[..., c]).resize((side, side), Image.BOX)) for c in range(4)], -1), 'RGBA')
        i.save(f'{tmp}/{k}.png'); args = (['-uastc', '-uastc_level', '2', '-uastc_rdo_l', '0.8' if k == 'normal' else '1.2'] if code == 'uastc' else ['-q', '255', '-comp_level', '1']) + ['-ktx2', '-mipmap', '-mip_filter', 'box'] + ([] if k == 'color' else ['-linear', '-mip_linear'])
        subprocess.run([BASISU, *args, '-file', f'{tmp}/{k}.png', '-output_file', os.path.join(out, 'char', f'{name}_{k}.ktx2')], check=True, capture_output=True)
    file(name, L, J, W, old, out)
    print({k: os.path.getsize(os.path.join(out, 'char', f'{name}_{k}.ktx2')) // 1024 for k in ('color', 'normal', 'surface')}, 'KB')

def look(name, L, path, w=560, h=760, views=(20, 110, 200), spp=20, tall=1.95, tilt=52, light='game', zoom=1.0, wide=None):
    """A picture of the finished low body with its textures, from the game's height, a warm key and a cold rim."""
    b = fresh(); sc = b.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HI_THREADS', '3')); sc.view_settings.view_transform = 'AgX'
    o = obj(L.v, L.f, 'low'); me = o.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); uvl = me.uv_layers.new(name='uv'); at_ = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', at_); uvl.data.foreach_set('uv', L.uv[at_].astype(np.float32).ravel())   # Blender may have dropped a face
    m = b.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; me.materials.append(m); T = {}
    for k in ('color', 'normal', 'surface'): n = t.nodes.new('ShaderNodeTexImage'); n.image = b.data.images.load(f'/tmp/hi_{name}/{k}.png'); n.image.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'; n.image.alpha_mode = 'CHANNEL_PACKED'; T[k] = n
    nm = t.nodes.new('ShaderNodeNormalMap'); nm.space = 'OBJECT'; t.links.new(T['normal'].outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], p.inputs['Normal']); sep = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(T['surface'].outputs[0], sep.inputs[0]); t.links.new(sep.outputs[0], p.inputs['Roughness']); t.links.new(sep.outputs[1], p.inputs['Metallic'])
    mul = t.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = .7; t.links.new(T['color'].outputs[0], mul.inputs[6]); t.links.new(T['color'].outputs[1], mul.inputs[7]); t.links.new(mul.outputs[2], p.inputs['Base Color'])
    e = t.nodes.new('ShaderNodeMix'); e.data_type = 'RGBA'; e.inputs[6].default_value = (0, 0, 0, 1); e.inputs[7].default_value = (6, 1.9, .3, 1); t.links.new(T['normal'].outputs[1], e.inputs[0]); t.links.new(e.outputs[2], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1
    import mathutils
    fl = obj(np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9.]]), np.array([[0, 3, 2], [0, 2, 1]]), 'floor'); g = b.data.materials.new('f'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.025, .024, .026, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .6; fl.data.materials.append(g)
    w_ = b.data.worlds.new('w'); w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.03, .045, .08, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = .7; sc.world = w_
    def lamp(at, col, e, r): l = b.data.lights.new('l', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; q = b.data.objects.new('l', l); q.location = at; sc.collection.objects.link(q); return q
    cam = b.data.objects.new('c', b.data.cameras.new('c')); cam.data.type = 'PERSP'; cam.data.angle = math.radians(18); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = w, h; from PIL import Image; tiles = []; key = lamp((0, 0, 0), (1, .66, .36), 900, .25); rim = lamp((0, 0, 0), (.45, .65, 1), 900, .4)
    for a in views:
        r = math.radians(a); d = mathutils.Vector((math.sin(r) * math.cos(math.radians(tilt)), math.sin(math.radians(tilt)), math.cos(r) * math.cos(math.radians(tilt)))); at = mathutils.Vector((0, tall * .5, 0)); dist = (wide or tall) * 4.1 / zoom; cam.location = at + d * dist; z = d.normalized(); x = mathutils.Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = mathutils.Matrix((x, y, z)).transposed().to_quaternion()
        side = mathutils.Vector((math.cos(r), 0, -math.sin(r))); front = mathutils.Vector((math.sin(r), 0, math.cos(r))); key.location = side * 2.0 + front * 1.4 + mathutils.Vector((0, 2.3, 0)); rim.location = -side * 1.8 - front * 2.0 + mathutils.Vector((0, 3.2, 0)); sc.render.filepath = f'/tmp/hi_view_{os.getpid()}.png'; b.ops.render.render(write_still=True); tiles.append(Image.open(f'/tmp/hi_view_{os.getpid()}.png').convert('RGB'))
    im = Image.new('RGB', (w * len(tiles), h)); [im.paste(x, (i * w, 0)) for i, x in enumerate(tiles)]; im.save(path); print(path)
