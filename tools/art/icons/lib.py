"""Modelling, lighting and developing helpers for the interface pictures.

Everything is built in Blender's Python module (bpy 5.3.1) and numpy, rendered with Cycles on the CPU,
then developed in numpy. World: x right, z up, the viewer looks along +y. Objects fit roughly in -1..1.
"""
import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter

PI = math.pi
FLAME = (1.0, 0.33, 0.045)      # #ff9a3c, linear
COLD = (0.36, 0.52, 1.0)


# ------------------------------------------------------------------ scene

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def rng(seed):
    return np.random.default_rng(seed)


# ------------------------------------------------------------------ materials

_mats = {}


def mat(name, base=(0.5, 0.5, 0.5), rough=0.6, metal=0.0, vary=0.35, scale=5.0, bump=0.25, bump_scale=14.0,
        sss=0.0, emit=None, emit_k=0.0, sheen=0.0, coat=0.0, ao=0.8, edge=0.0, dark=0.35):
    """A principled surface with noise in its colour, a bump, dirt in its corners and worn edges."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    bsdf = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    pos = n.new('ShaderNodeNewGeometry')
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 4
    l.new(pos.outputs['Position'], noise.inputs['Vector'])
    ramp = n.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.3
    ramp.inputs['From Max'].default_value = 0.7
    ramp.inputs['To Min'].default_value = 1 - vary
    ramp.inputs['To Max'].default_value = 1 + vary
    l.new(noise.outputs['Fac'], ramp.inputs['Value'])
    fac = ramp.outputs['Result']
    if ao > 0:
        a = n.new('ShaderNodeAmbientOcclusion')
        a.samples = 6
        a.inputs['Distance'].default_value = 0.22
        r = n.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value = 0.25
        r.inputs['From Max'].default_value = 0.95
        r.inputs['To Min'].default_value = 1 - ao
        r.inputs['To Max'].default_value = 1
        l.new(a.outputs['AO'], r.inputs['Value'])
        mu = n.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY'
        l.new(fac, mu.inputs[0])
        l.new(r.outputs['Result'], mu.inputs[1])
        fac = mu.outputs[0]
    if edge > 0:
        r = n.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value = 0.52
        r.inputs['From Max'].default_value = 0.6
        r.inputs['To Min'].default_value = 0
        r.inputs['To Max'].default_value = edge
        l.new(pos.outputs['Pointiness'], r.inputs['Value'])
        ad = n.new('ShaderNodeMath')
        l.new(fac, ad.inputs[0])
        l.new(r.outputs['Result'], ad.inputs[1])
        fac = ad.outputs[0]
    mul = n.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    mul.inputs[0].default_value = base
    l.new(fac, mul.inputs['Scale'])
    l.new(mul.outputs['Vector'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if sss:
        bsdf.inputs['Subsurface Weight'].default_value = sss
        bsdf.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.2)
        bsdf.inputs['Subsurface Scale'].default_value = 0.16
    if sheen:
        bsdf.inputs['Sheen Weight'].default_value = sheen
        bsdf.inputs['Sheen Roughness'].default_value = 0.4
    if coat:
        bsdf.inputs['Coat Weight'].default_value = coat
        bsdf.inputs['Coat Roughness'].default_value = 0.15
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = emit_k
    if bump:
        bn = n.new('ShaderNodeTexNoise')
        bn.inputs['Scale'].default_value = bump_scale
        bn.inputs['Detail'].default_value = 3
        l.new(pos.outputs['Position'], bn.inputs['Vector'])
        b = n.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        b.inputs['Distance'].default_value = 0.05
        l.new(bn.outputs['Fac'], b.inputs['Height'])
        l.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    _mats[name] = m
    return m


def iron():
    return mat('iron', (0.17, 0.16, 0.155), 0.42, 0.9, vary=0.45, bump=0.35, bump_scale=9, edge=1.6)


def steel():
    return mat('steel', (0.42, 0.41, 0.4), 0.3, 1.0, vary=0.3, bump=0.15, edge=1.0)


def pewter():
    return mat('pewter', (0.36, 0.35, 0.33), 0.38, 0.95, vary=0.25, bump=0.2, edge=0.8)


def brass():
    return mat('brass', (0.62, 0.34, 0.1), 0.33, 1.0, vary=0.35, bump=0.15, edge=0.7)


def gold():
    return mat('gold', (0.95, 0.56, 0.18), 0.22, 1.0, vary=0.12, bump=0.06, edge=0.3)


def bronze():
    return mat('bronze', (0.42, 0.2, 0.075), 0.36, 1.0, vary=0.5, bump=0.3, edge=1.2)


def wax():
    return mat('wax', (0.76, 0.6, 0.38), 0.42, vary=0.12, bump=0.12, bump_scale=6, sss=0.55, ao=0.6)


def ash():
    return mat('ash', (0.55, 0.4, 0.24), 0.6, vary=0.3, scale=9, bump=0.3, bump_scale=20)


def oak():
    return mat('oak', (0.2, 0.105, 0.05), 0.6, vary=0.5, scale=7, bump=0.45, bump_scale=16)


def leather():
    return mat('leather', (0.16, 0.07, 0.035), 0.5, vary=0.4, bump=0.4, bump_scale=12)


def bone():
    return mat('bone', (0.74, 0.65, 0.48), 0.55, vary=0.12, bump=0.12, sss=0.15)


def paper():
    return mat('paper', (0.72, 0.6, 0.4), 0.8, vary=0.15, bump=0.15)


def ink():
    return mat('ink', (0.03, 0.02, 0.018), 0.9, vary=0.0, bump=0)


def void():
    return mat('void', (0.008, 0.007, 0.007), 1.0, vary=0.0, bump=0, ao=0)


def cloth(name, rgb, **k):
    o = dict(rough=0.9, vary=0.25, scale=6, bump=0.5, bump_scale=38, sheen=0.35)
    o.update(k)
    return mat('cloth_' + name, rgb, **o)


def ember(k=4.0, name='ember', rgb=(1.0, 0.36, 0.06)):
    return mat(f'{name}{k}', (0.2, 0.05, 0.01), 0.7, emit=rgb, emit_k=k, bump=0, ao=0)


def flame_mat(k=9.0):
    key = f'flame{k}'
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    out = next(x for x in n if x.type == 'OUTPUT_MATERIAL')
    lw = n.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    cr = n.new('ShaderNodeValToRGB')
    e = cr.color_ramp.elements
    e[0].position, e[0].color = 0.0, (1.0, 0.56, 0.2, 1)
    e[1].position, e[1].color = 0.75, (0.9, 0.17, 0.016, 1)
    mid = e.new(0.35)
    mid.color = (1.0, 0.36, 0.075, 1)
    em = n.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = k
    l.new(lw.outputs['Facing'], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], em.inputs['Color'])
    l.new(em.outputs['Emission'], out.inputs['Surface'])
    _mats[key] = m
    return m


def pane_mat(name='pane', rgb=(1.0, 0.36, 0.07), k=1.6, cx=0.0, cz=0.0, r=0.7, clear=0.25, streak=0.35):
    """Horn or old glass lit from inside: a glow that falls off from (cx, cz)."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    out = next(x for x in n if x.type == 'OUTPUT_MATERIAL')
    bsdf = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.12, 0.06, 0.025, 1)
    bsdf.inputs['Roughness'].default_value = 0.18
    pos = n.new('ShaderNodeNewGeometry')
    d = n.new('ShaderNodeVectorMath')
    d.operation = 'DISTANCE'
    sep = n.new('ShaderNodeVectorMath')
    sep.operation = 'MULTIPLY'
    sep.inputs[1].default_value = (1, 0, 1)
    l.new(pos.outputs['Position'], sep.inputs[0])
    d.inputs[1].default_value = (cx, 0, cz)
    l.new(sep.outputs['Vector'], d.inputs[0])
    rr = n.new('ShaderNodeMapRange')
    rr.interpolation_type = 'SMOOTHSTEP'
    rr.inputs['From Min'].default_value = 0.0
    rr.inputs['From Max'].default_value = r
    rr.inputs['To Min'].default_value = 1
    rr.inputs['To Max'].default_value = 0.12
    l.new(d.outputs['Value'], rr.inputs['Value'])
    no = n.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = 5
    l.new(pos.outputs['Position'], no.inputs['Vector'])
    ma = n.new('ShaderNodeMath')
    ma.operation = 'MULTIPLY_ADD'
    ma.inputs[1].default_value = streak * 2
    ma.inputs[2].default_value = 1 - streak
    l.new(no.outputs['Fac'], ma.inputs[0])
    mu = n.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    l.new(rr.outputs['Result'], mu.inputs[0])
    l.new(ma.outputs['Value'], mu.inputs[1])
    mk = n.new('ShaderNodeMath')
    mk.operation = 'MULTIPLY'
    mk.inputs[1].default_value = k
    l.new(mu.outputs['Value'], mk.inputs[0])
    bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
    l.new(mk.outputs['Value'], bsdf.inputs['Emission Strength'])
    tr = n.new('ShaderNodeBsdfTransparent')
    mix = n.new('ShaderNodeMixShader')
    mix.inputs['Fac'].default_value = clear
    l.new(bsdf.outputs[0], mix.inputs[1])
    l.new(tr.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], out.inputs['Surface'])
    _mats[name] = m
    return m


# ------------------------------------------------------------------ geometry

def mesh(verts, faces, m, smooth=40, solid=0.0, lining=None, bevel=0.0, subdiv=0, xf=None):
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.validate()
    me.update()
    ob = link(bpy.data.objects.new('o', me))
    me.materials.append(m)
    if lining:
        me.materials.append(lining)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(smooth))
    if solid:
        s = ob.modifiers.new('s', 'SOLIDIFY')
        s.thickness = solid
        s.offset = 0
        if lining:
            s.material_offset = 1
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
        b.harden_normals = False
    if subdiv:
        s = ob.modifiers.new('d', 'SUBSURF')
        s.levels = s.render_levels = subdiv
    if xf is not None:
        ob.matrix_world = xf
    return ob


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(deg, axis='Y'):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def S(x, y=None, z=None):
    y = x if y is None else y
    z = x if z is None else z
    return Matrix.Diagonal((x, y, z, 1))


def grid_faces(nv, nu, wrap):
    f = []
    for i in range(nv - 1):
        for j in range(nu if wrap else nu - 1):
            k = (j + 1) % nu
            f.append((i * nu + j, i * nu + k, (i + 1) * nu + k, (i + 1) * nu + j))
    return f


def smooth_path(pts, n):
    pts = np.asarray(pts, float)
    if len(pts) == 2:
        t = np.linspace(0, 1, n)[:, None]
        return pts[0] * (1 - t) + pts[1] * t
    p = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    seg = len(pts) - 1
    for i in range(n):
        s = i / (n - 1) * seg
        k = min(int(s), seg - 1)
        t = s - k
        a, b, c, d = p[k], p[k + 1], p[k + 2], p[k + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def tube(pts, r, m, n=48, seg=14, smooth=True, closed=False, flat=1.0, xf=None, bevel=0):
    """A round bar along a path. r is a number or a list of radii spread evenly along it."""
    p = smooth_path(pts, n) if smooth and not closed else np.asarray(pts, float)
    n = len(p)
    rr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r) if np.ndim(r) else np.full(n, r)
    if closed:
        tan = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    else:
        tan = np.gradient(p, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None] + 1e-9
    up = np.array([0, 1.0, 0]) if abs(tan[0][1]) < 0.9 else np.array([1.0, 0, 0])
    a = np.cross(tan[0], up)
    a /= np.linalg.norm(a)
    v = []
    for i in range(n):
        a = a - tan[i] * a.dot(tan[i])
        a /= np.linalg.norm(a) + 1e-9
        b = np.cross(tan[i], a)
        for j in range(seg):
            t = 2 * PI * j / seg
            v.append(p[i] + rr[i] * (a * math.cos(t) + b * math.sin(t) * flat))
    f = grid_faces(n, seg, True)
    if closed:
        f += [((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, (j + 1) % seg, j) for j in range(seg)]
    else:
        f += [tuple(range(seg))[::-1], tuple((n - 1) * seg + j for j in range(seg))]
    return mesh(v, f, m, smooth=50, xf=xf)


def lathe(prof, m, seg=64, xf=None, solid=0.0, wob=0.0, freq=3, sharp=35, lining=None, squash=1.0):
    """Turn a profile of (radius, z) about z."""
    v = []
    for i, (r, z) in enumerate(prof):
        for j in range(seg):
            t = 2 * PI * j / seg
            q = r * (1 + wob * math.sin(freq * t + i * 0.7) + wob * 0.6 * math.sin((freq + 2) * t - i * 1.1))
            v.append((q * math.cos(t), q * math.sin(t) * squash, z))
    f = grid_faces(len(prof), seg, True)
    if lining:      # solidify puts the lining on the back of each face, so the front has to face out
        out = sum((prof[i + 1][1] - prof[i][1]) * (prof[i + 1][0] + prof[i][0]) for i in range(len(prof) - 1)) > 0
        f = [q if out else q[::-1] for q in f]
    return mesh(v, f, m, smooth=sharp, xf=xf, solid=solid, lining=lining)


def curve_prof(pts, n=24):
    return [tuple(p) for p in smooth_path([(a, b) for a, b in pts], n)]


def ring(R0, r, m, xf=None, n=96, seg=20, wide=1.0, wob=0.0):
    """A band about z: r is its thickness, wide stretches it along z."""
    v = []
    for i in range(n):
        t = 2 * PI * i / n
        k = 1 + wob * math.sin(3 * t) + wob * math.sin(7 * t + 1)
        for j in range(seg):
            a = 2 * PI * j / seg
            q = R0 + r * k * math.cos(a)
            v.append((q * math.cos(t), q * math.sin(t), r * wide * k * math.sin(a)))
    f = [(i * seg + j, ((i + 1) % n) * seg + j, ((i + 1) % n) * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(n) for j in range(seg)]
    return mesh(v, f, m, smooth=60, xf=xf)


def box(sx, sy, sz, m, xf=None, bevel=0.02):
    v = [(x * sx / 2, y * sy / 2, z * sz / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return mesh(v, f, m, smooth=0 if not bevel else 40, bevel=bevel, xf=xf)


def ball(r, m, xf=None, sx=1, sy=1, sz=1, seg=32, bumps=0.0, seed=0):
    v = []
    g = rng(seed)
    ph = g.uniform(0, 6.3, 6)
    nv = seg // 2 + 1
    for i in range(nv):
        a = PI * i / (nv - 1)
        for j in range(seg):
            t = 2 * PI * j / seg
            q = r * (1 + bumps * (math.sin(3 * t + ph[0]) * math.sin(2 * a + ph[1]) + 0.6 * math.sin(5 * t + ph[2]) * math.sin(4 * a + ph[3])) * math.sin(a))
            v.append((q * math.sin(a) * math.cos(t) * sx, q * math.sin(a) * math.sin(t) * sy, q * math.cos(a) * sz))
    return mesh(v, grid_faces(nv, seg, True), m, smooth=180, xf=xf)


def plate(outline, depth, m, xf=None, bevel=0.02, holes=(), smooth_n=0):
    """A flat shape in the x-z plane, `depth` thick along y, with rounded edges."""
    cu = bpy.data.curves.new('p', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = max(depth / 2 - bevel, 0.001)
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    cu.offset = -bevel
    for pts in (outline, *holes):
        if smooth_n:
            q = list(pts) + [pts[0]]
            pts = smooth_path(q, smooth_n)[:-1]
        sp = cu.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for i, (x, z) in enumerate(pts):
            sp.points[i].co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new('p', cu))
    cu.materials.append(m)
    ob.matrix_world = (xf if xf is not None else Matrix()) @ R(90, 'X')
    return ob


def robe(rows, m, lining=None, nu=220, nv=90, pleats=9, amp=0.05, open=None, hem=None, seed=1, solid=0.035,
         twist=0.0, xf=None, amp_pow=1.4, sag=0.0):
    """A hanging garment. rows: (z, half width, half depth, y centre) from the top down.
    open(v): half angle in degrees of the gap down the front. hem(angle): how far the edge hangs below the last row."""
    rows = np.array(rows, float)
    t = np.linspace(0, 1, len(rows))
    fs = [PchipInterpolator(t, rows[:, k]) for k in range(4)]
    g = rng(seed)
    ph = g.uniform(0, 6.3, 5)
    v = []
    for i in range(nv):
        q = i / (nv - 1)
        z, rx, ry, cy = (float(f(q)) for f in fs)
        o = math.radians(open(q)) if open else 0.0
        am = amp * q ** amp_pow
        for j in range(nu):
            a = o + (2 * PI - 2 * o) * j / (nu - 1)
            fold = math.sin(pleats * a + ph[0] + twist * q) + 0.5 * math.sin((pleats * 1.7) * a + ph[1]) + 0.35 * math.sin((pleats * 0.6) * a + ph[2] - q * 2)
            k = 1 + am * fold
            dz = hem(a) * q ** 1.6 if hem else 0.0
            v.append((math.sin(a) * rx * k, cy - math.cos(a) * ry * k, z - dz - sag * am * abs(fold)))
    return mesh(v, [q[::-1] for q in grid_faces(nv, nu, False)], m, smooth=180, solid=solid, lining=lining, xf=xf)


def candle(h, r, m=None, xf=None, drips=5, seed=0, wick=True):
    """A stub with a sunk top and runs of wax down its sides."""
    m = m or wax()
    g = rng(seed)
    xf = xf if xf is not None else Matrix()
    prof = [(0, 0), (r * 1.02, 0), (r, h * 0.5), (r * 0.97, h * 0.96), (r * 0.9, h), (r * 0.7, h - r * 0.12), (0.001, h - r * 0.22)]
    lathe(prof, m, xf=xf, wob=0.03, sharp=60)
    for i in range(drips):
        a = 2 * PI * (i + g.uniform(-0.3, 0.3)) / max(drips, 1)
        ln = h * g.uniform(0.25, 0.85)
        w = r * g.uniform(0.12, 0.2)
        x, y = r * 0.96 * math.cos(a), r * 0.96 * math.sin(a)
        tube([(x * .9, y * .9, h * 0.99), (x, y, h * 0.93), (x * 1.03, y * 1.03, h - ln * 0.6), (x * 1.03, y * 1.03, h - ln)], [w * .8, w, w * 0.8, w * 1.35], m, xf=xf, n=20, seg=10)
        ball(w * 1.35, m, xf=xf @ T(x * 1.03, y * 1.03, h - ln), seg=14)
    if wick:
        tube([(0, 0, h - r * .3), (0, 0, h + r * .3), (r * .1, 0, h + r * .55)], r * 0.07, ink(), xf=xf, n=8, seg=8)


def flame(h, xf=None, k=9.0, light=30.0, lean=0.12, w=0.27):
    """One flame, its foot at the origin of xf, and the light it gives."""
    xf = xf if xf is not None else Matrix()
    v = []
    nv, seg = 26, 28
    for i in range(nv):
        q = i / (nv - 1)
        r = h * w * (math.sin(PI * q ** 0.62) ** 0.9 * (1 - q * 0.25) if 0 < q < 1 else 0)
        x = lean * h * math.sin(q * PI * 0.9) * q
        for j in range(seg):
            t = 2 * PI * j / seg
            v.append((x + r * math.cos(t), r * math.sin(t), h * q))
    ob = mesh(v, grid_faces(nv, seg, True), flame_mat(k), smooth=180, xf=xf)
    if light:
        point(xf @ Vector((0, -h * 0.35, h * 0.55)), light, r=h * 0.3)
    return ob


def point(p, w, rgb=(1.0, 0.45, 0.14), r=0.1):
    d = bpy.data.lights.new('l', 'POINT')
    d.energy = w
    d.color = rgb
    d.shadow_soft_size = r
    o = link(bpy.data.objects.new('l', d))
    o.location = p
    o.visible_camera = False
    return o


def stitch(pts, m, n=10, r=0.014, ln=0.55, off=(0, -0.02, 0), xf=None):
    """A row of short stitches along a path."""
    p = smooth_path(pts, n * 8 + 1)
    for i in range(n):
        a, b = p[i * 8], p[min(int(i * 8 + 8 * ln), len(p) - 1)]
        tube([np.add(a, off), np.add(b, off)], r, m, n=4, seg=8, xf=xf)


def chain(a, b, m, links=7, r=0.05, t=0.017):
    a, b = Vector(a), Vector(b)
    d = b - a
    rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for i in range(links):
        c = a + d * ((i + 0.5) / links)
        L = d.length / links
        ring(r, t, m, xf=Matrix.Translation(c) @ rot @ R(90 * (i % 2), 'Z') @ S(1, 1, max(L / (2 * r) * 1.25, 1)) @ R(90, 'X'), n=24, seg=8)


# ------------------------------------------------------------------ light, camera, picture

def area(loc, target, size, w, rgb):
    d = bpy.data.lights.new('a', 'AREA')
    d.shape = 'DISK'
    d.size = size
    d.energy = w
    d.color = rgb
    o = link(bpy.data.objects.new('a', d))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def light_rig(key=1.0, rim=1.0, fill=1.0):
    """One warm candle to the upper left, the cold night behind on the right, almost nothing else."""
    area((-3.4, -4.2, 3.6), (0, 0, 0), 2.2, 420 * key, (1.0, 0.66, 0.36))
    area((3.8, 2.6, 2.6), (0, 0, 0), 2.6, 520 * rim, (0.42, 0.58, 1.0))
    area((-3.0, 3.6, 1.0), (0, 0, 0), 2.0, 200 * rim, (1.0, 0.5, 0.2))
    area((2.5, -6.0, 0.4), (0, 0, 0), 5.0, 90 * fill, (0.85, 0.8, 0.75))


def shoot(px=448, py=None, samples=72, pitch=12.0, yaw=0.0, span=2.9, center=(0, 0, 0)):
    """Render what is in the scene. Returns linear premultiplied RGBA, top row first."""
    py = py or px
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = span
    o = link(bpy.data.objects.new('c', cam))
    o.matrix_world = T(*center) @ R(yaw, 'Z') @ R(-pitch, 'X') @ T(0, -10, 0) @ R(90, 'X')
    sc.camera = o
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    bg = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.5, 0.6, 0.8, 1)
    bg.inputs['Strength'].default_value = 0.05
    sc.world = w
    r = sc.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = px, py
    r.resolution_percentage = 100
    r.film_transparent = True
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '32'
    c = sc.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6
    c.transparent_max_bounces = 12
    c.sample_clamp_indirect = 4
    c.seed = 7
    path = os.path.join(tempfile.mkdtemp(), 'r.exr')
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'Non-Color'
    a = np.empty(px * py * 4, np.float32)
    img.pixels.foreach_get(a)
    os.remove(path)
    return a.reshape(py, px, 4)[::-1].copy()


def bloom(a, k=1.0, floor=1.0):
    """Light that spills past the edge of whatever is glowing, carried in alpha so it works on any background."""
    px = a.shape[0]
    hot = np.clip(a[..., :3] - floor, 0, 6)
    g = sum(w * gaussian_filter(hot, (px * s, px * s, 0)) for s, w in ((0.012, 0.5), (0.035, 0.42), (0.085, 0.34)))
    g = g * k * np.array([1.08, 0.78, 0.55])
    ga = np.clip(1 - np.exp(-1.6 * g.max(-1)), 0, 1)
    out = a.copy()
    out[..., :3] += g
    out[..., 3] = 1 - (1 - np.clip(a[..., 3], 0, 1)) * (1 - ga)
    return out


def develop(a, exposure=1.0):
    """Linear light to display colour: a soft shoulder, a little contrast, colour kept in the flame."""
    al = np.clip(a[..., 3:4], 1e-4, 1)
    c = a[..., :3] / al * exposure
    lum = c.max(-1, keepdims=True)
    t = 1 - np.exp(-1.15 * lum)
    c = c / np.maximum(lum, 1e-5) * t
    over = np.clip((lum - 1.6) / 9, 0, 1) ** 0.8
    c = c + (1 - c) * over * np.array([1.0, 0.8, 0.45])
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - 0.055)
    s = np.clip(s, 0, 1)
    s = s + 0.12 * (s * s * (3 - 2 * s) - s)
    return np.concatenate([s, np.clip(a[..., 3:4], 0, 1)], -1)


def fit(a, solid, cell, margin):
    """Crop to the object itself (`solid` is its alpha before bloom) and centre it in a square cell."""
    ys, xs = np.where(solid > 0.25)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = max(x1 - x0, y1 - y0) * cell / (cell - 2 * margin)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box_ = (cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2)
    pad = int(side)
    p = np.pad(a, ((pad, pad), (pad, pad), (0, 0)))
    ps = np.pad(np.clip(solid, 0, 1), pad)
    pm = p.copy()
    pm[..., :3] *= pm[..., 3:4]
    ch = [np.asarray(Image.fromarray(pm[..., i].astype(np.float32), 'F').resize((cell, cell), Image.LANCZOS, box=tuple(b + pad for b in box_))) for i in range(4)]
    o = np.stack(ch, -1)
    # let the glow, but not the object, fade out before the edge of the cell, so no picture ends in a line
    sol = np.asarray(Image.fromarray(ps.astype(np.float32)).resize((cell, cell), Image.LANCZOS, box=tuple(b + pad for b in box_)))
    e = np.clip((np.minimum(np.arange(cell), np.arange(cell)[::-1]) + 0.0) / (cell * 0.12), 0, 1)
    e = e * e * (3 - 2 * e)
    al = np.maximum(o[..., 3], 1e-4)
    sol = np.clip(np.minimum(sol, al), 0, 1)
    o *= ((sol + (al - sol) * np.minimum.outer(e, e)) / al)[..., None]
    return finish(o)


def finish(o, sharpen=0.45):
    """Premultiplied cell in, sharpened straight-alpha picture out."""
    soft = gaussian_filter(o, (0.8, 0.8, 0))
    o = o.copy()
    o[..., :3] += sharpen * (o[..., :3] - soft[..., :3])
    al = np.clip(o[..., 3:4], 0, 1)
    rgb = np.clip(o[..., :3] / np.maximum(al, 1e-3), 0, 1)
    al = np.where(al < 0.012, 0, al)
    return np.concatenate([rgb, al], -1).astype(np.float32)


def to_image(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
