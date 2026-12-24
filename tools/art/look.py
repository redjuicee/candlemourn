"""Pictures of the kit with its real textures, for looking at. Not part of the build.

    python3 tools/art/look.py sheet out.png piece piece ...     pieces side by side from the game's angle
    python3 tools/art/look.py room out.png                      a small assembled room
Options: --field (the Long Field's), --school (the Ferry School's), --size 1200x800 --samples 24 --near (closer camera) --ao (vertex occlusion only)"""
import math
import os
import pickle
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
OUT = os.path.join(HERE, 'out')
from layout import ABBEY_LAYERS, FIELD_LAYERS, LAYERS as COMMON, SCHOOL_LAYERS, SNOW_LAYERS, WEIR_LAYERS  # noqa: E402
FIELD = '--field' in sys.argv         # the Long Field's kit and its four layers in the place of the Weir's
if FIELD:
    sys.argv.remove('--field')
SCHOOL = '--school' in sys.argv       # or the Ferry School's
if SCHOOL:
    sys.argv.remove('--school')
SNOW = '--snow' in sys.argv           # or the Round's
if SNOW:
    sys.argv.remove('--snow')
ABBEY = '--abbey' in sys.argv         # or the abbey's own
if ABBEY:
    sys.argv.remove('--abbey')
LAYERS = COMMON + (ABBEY_LAYERS if ABBEY else SNOW_LAYERS if SNOW else FIELD_LAYERS if FIELD else SCHOOL_LAYERS if SCHOOL else WEIR_LAYERS)


def arg(name, default=None):
    if name in sys.argv:
        i = sys.argv.index(name)
        v = sys.argv[i + 1] if default is not None else True
        del sys.argv[i:i + (2 if default is not None else 1)]
        return v
    return default


SIZE = [int(a) for a in arg('--size', '960x540').split('x')]
SAMPLES = int(arg('--samples', '10'))
NEAR, AO, DOWN = arg('--near'), arg('--ao'), float(arg('--down', '50'))
kit = {m['name']: m for f in ('kit.pkl', 'kit_abbey.pkl' if ABBEY else 'kit_snow.pkl' if SNOW else 'kit_field.pkl' if FIELD else 'kit_school.pkl' if SCHOOL else 'kit_weir.pkl') if os.path.exists(f'{OUT}/{f}') for m in pickle.load(open(f'{OUT}/{f}', 'rb'))}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def material(i):
    m = bpy.data.materials.new(LAYERS[i])
    m.use_nodes = True
    t = m.node_tree
    n, l = t.nodes, t.links
    b = n['Principled BSDF']
    uv = n.new('ShaderNodeUVMap')
    uv.uv_map = 'uv'
    col = n.new('ShaderNodeVertexColor')
    col.layer_name = 'col'
    al = n.new('ShaderNodeAttribute')
    al.attribute_name = 'extra'
    sep = n.new('ShaderNodeSeparateColor')
    l.new(col.outputs[0], sep.inputs[0])
    ex = n.new('ShaderNodeSeparateXYZ')
    l.new(al.outputs['Vector'], ex.inputs[0])

    def tex(k, space):
        q = n.new('ShaderNodeTexImage')
        q.image = bpy.data.images.load(f'{OUT}/{k}_{i + (16 if ABBEY else 12 if SNOW else 4 if FIELD else 8 if SCHOOL else 0) if i > 7 else i}.png')
        q.image.colorspace_settings.name = space
        l.new(uv.outputs[0], q.inputs[0])
        return q

    def math_(op, a, b_, clamp=False):
        q = n.new('ShaderNodeMath')
        q.operation, q.use_clamp = op, clamp
        for k, s in enumerate((a, b_)):
            if isinstance(s, (int, float)):
                q.inputs[k].default_value = s
            else:
                l.new(s, q.inputs[k])
        return q.outputs[0]

    def vscale(v, s):
        q = n.new('ShaderNodeVectorMath')
        q.operation = 'SCALE'
        l.new(v, q.inputs[0])
        l.new(s, q.inputs['Scale'])
        return q.outputs[0]
    orm = n.new('ShaderNodeSeparateColor')
    l.new(tex('orm', 'Non-Color').outputs[0], orm.inputs[0])
    # tint, wear and soot the way the game may use them
    k = math_('ADD', 0.78, math_('MULTIPLY', ex.outputs[0], 0.44))
    k = math_('MULTIPLY', k, math_('ADD', 1, math_('MULTIPLY', sep.outputs[1], 0.55)))
    k = math_('MULTIPLY', k, math_('SUBTRACT', 1, math_('MULTIPLY', sep.outputs[2], 0.72)))
    ao = math_('POWER', math_('MULTIPLY', sep.outputs[0], orm.outputs[0]), 0.7)
    k = math_('MULTIPLY', k, ao)
    c = vscale(tex('albedo', 'sRGB').outputs[0], k)
    l.new(c, b.inputs['Base Color'])
    l.new(math_('SUBTRACT', orm.outputs[1], math_('MULTIPLY', sep.outputs[1], 0.12)), b.inputs['Roughness'])
    l.new(orm.outputs[2], b.inputs['Metallic'])
    nm = n.new('ShaderNodeNormalMap')
    nm.uv_map = 'uv'
    l.new(tex('normal', 'Non-Color').outputs[0], nm.inputs['Color'])
    l.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Emission Color'].default_value = (1, 0.36, 0.08, 1)
    l.new(math_('MULTIPLY', ex.outputs[1], 2.2), b.inputs['Emission Strength'])
    if AO:
        e = n.new('ShaderNodeEmission')
        l.new(sep.outputs[0], e.inputs[0])
        l.new(e.outputs[0], n['Material Output'].inputs[0])
    return m


MATS = [material(i) for i in range(12)]
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
meshes = {}


def mesh_of(name):
    if name in meshes:
        return meshes[name]
    m = kit[name]
    me = bpy.data.meshes.new(name)
    me.from_pydata(B(m['pos']).tolist(), [], m['idx'].tolist())
    ix = m['idx'].reshape(-1)
    uv = m['uv'][ix] * (1, -1) + (0, 1)
    u = me.uv_layers.new(name='uv')
    u.data.foreach_set('uv', uv.astype(np.float32).ravel())
    c = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER')
    c.data.foreach_set('color', m['col'][ix].astype(np.float32).ravel())
    e = me.attributes.new('extra', 'FLOAT_VECTOR', 'CORNER')
    ex = np.stack([m['col'][ix, 3], m['uv1'][ix, 1], 0 * ix], 1)
    e.data.foreach_set('vector', ex.astype(np.float32).ravel())
    for q in MATS:
        me.materials.append(q)
    me.polygons.foreach_set('material_index', np.round(m['uv1'][m['idx'][:, 0], 0]).astype(np.int32))
    me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.normals_split_custom_set([tuple(q) for q in B(m['nor'][ix]).astype(float)])
    meshes[name] = me
    return me


def light(kind, loc, energy, color, radius=0.08):
    d = bpy.data.lights.new('l', 'POINT')
    d.energy, d.color, d.shadow_soft_size = energy, color, radius
    o = bpy.data.objects.new('l', d)
    o.location = loc
    sc.collection.objects.link(o)


FLAME = (1.0, 0.47, 0.16)


def put(name, x=0, z=0, rot=0, y=0, s=1, lit=True, power=60):
    o = bpy.data.objects.new(name, mesh_of(name))
    o.location, o.rotation_euler, o.scale = (x, -z, y), (0, 0, math.radians(rot)), (s, s, s)
    sc.collection.objects.link(o)
    if not lit:
        return
    fl = kit[name]['flames']
    for fx, fy, fz in fl:
        a = math.radians(rot)
        px, pz = x + s * (fx * math.cos(a) + fz * math.sin(a)), z + s * (-fx * math.sin(a) + fz * math.cos(a))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.03 * s, location=(px, -pz, y + s * fy + 0.05 * s))
        ob = bpy.context.object
        ob.scale = (0.8, 0.8, 1.9)
        ob.visible_shadow = False
        m = bpy.data.materials.new('f')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 0.5, 0.15, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 14
        ob.data.materials.append(m)
        light('POINT', (px, -pz, y + s * fy + 0.22 * s), power / len(fl), FLAME, 0.05)


def camera(focus, dist=25, fov=27, down=DOWN, yaw=45):
    c = bpy.data.cameras.new('c')
    c.angle = math.radians(fov) * (SIZE[0] / SIZE[1] if SIZE[0] > SIZE[1] else 1)
    o = bpy.data.objects.new('c', c)
    d, a = math.radians(down), math.radians(yaw)
    v = np.array([math.sin(a) * math.cos(d), math.sin(d), math.cos(a) * math.cos(d)]) * dist
    p = np.array(focus) + v
    o.location = B(p)
    from mathutils import Vector
    o.rotation_euler = Vector(-B(v)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    sc.camera = o


def world(c, s):
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*c, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = s
    sc.world = w


def render(path):
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 1
    sc.render.threads_mode, sc.render.threads = 'FIXED', 3
    sc.render.resolution_x, sc.render.resolution_y = SIZE
    sc.view_settings.view_transform = 'Filmic' if not AO else 'Raw'
    sc.view_settings.look = 'None'
    sc.render.filepath = os.path.abspath(path)
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)


def grid(cx, cz, rng):
    names = ['floor_a', 'floor_b', 'floor_a', 'floor_b', 'floor_c']
    put(names[rng.integers(len(names))], cx, cz, 90 * int(rng.integers(4)), lit=False)


def sheet(names, dst):
    """Everything on floor tiles in a row, one warm light low to the side and a cold one from above."""
    rng = np.random.default_rng(4)
    ext = [np.abs(kit[n]['pos'][:, [0, 2]]).max() for n in names]
    s2 = math.sqrt(0.5)
    t, spots = 0, []
    for n, e in zip(names, ext):
        g = max(0.75, e) + 0.35
        t += g
        spots.append(t)
        t += g
    cells = set()
    for n, q in zip(names, spots):
        q -= t / 2
        x, z = q * s2, -q * s2
        wl = n.startswith(('drip', 'wall_torch'))
        fl = n.startswith('floor')
        put(n, x, z, 45, power=30)
        if wl:
            put('wall_a', x, z, 45, lit=False)
        if not fl:
            for a in range(-3, 4):
                for b in range(-3, 4):
                    cells.add((round(x / 2) + a, round(z / 2) + b))
    if not all(n.startswith('floor') for n in names):
        for a, b in sorted(cells):
            grid(a * 2, b * 2, rng)
    span = t / (SIZE[0] / SIZE[1])
    hi = max(kit[n]['pos'][:, 1].max() for n in names)
    v = max(t * 0.98 / (SIZE[0] / SIZE[1]), hi * 0.68 + 2.2)
    for q in spots[::1]:
        q -= t / 2
        light('POINT', B(np.array([q * s2 + 1.9 - 1.2, 1.7, -q * s2 + 1.4 + 1.2])), 150, FLAME, 0.06)
    light('POINT', B(np.array([-6, 9, -2.0])), 900, (0.42, 0.55, 0.85), 1.0)
    world((0.25, 0.33, 0.5), 0.16)
    camera((0, hi * 0.42, 0), 25, 2 * math.degrees(math.atan(v / 2 / 25)))
    render(dst)


def room(dst):
    rng = np.random.default_rng(9)
    for a in range(-1, 5):
        for b in range(-1, 5):
            grid(a * 2 + 1, b * 2 + 1, rng)
    seq = ['wall_a', 'wall_c', 'wall_arch', 'wall_c', 'wall_b']
    for i, n in enumerate(seq):
        put(n, i * 2 + 1, 0, 0)
    for i, n in enumerate(['wall_b', 'wall_niches' if 'wall_niches' in kit else 'wall_a', 'wall_c', 'wall_a', 'wall_a']):
        put(n, 0, i * 2 + 1, 90)
    put('corner', 0, 0)
    put('pillar', 7, 3.4)
    put('pillar_broken', 3.4, 7.2, 20)
    for i in range(4):
        put('wall_low', i * 2 + 1, 10, 180)
        put('wall_low', 10, i * 2 + 1, -90)
    put('corner_low', 10, 10)
    has = lambda n: n in kit
    if has('wall_torch'):
        put('wall_torch', 2, 0, 0, power=170)
        put('wall_torch', 0, 6, 90, power=170)
        put('brazier', 6.3, 7.4, 0, power=260)
        put('sarcophagus', 2.2, 2.6, 20)
        put('candles_b', 2.1, 2.2, 0, y=0.9, s=0.7, power=50)
        put('candles_a', 5, 0.5, 0, y=0, power=60)
        put('drip_a', 8.4, 0, 0)
        put('bench', 8.4, 1.2, 0)
        put('barrel', 9.0, 7.6, 0)
        put('crate', 8.7, 8.7, 20)
        put('rubble_a', 1.0, 8.9, 40)
        put('banner', 5.0, 1.6, 14)
        put('chest', 8.6, 5.4, -70)
        put('great_candle', -9, -9, 0) if False else None
    else:
        light('POINT', B(np.array([3, 2.2, 0.5])), 260, FLAME)
        light('POINT', B(np.array([0.5, 2.2, 6])), 260, FLAME)
        light('POINT', B(np.array([6.5, 1.4, 7])), 260, FLAME)
    light('POINT', B(np.array([9, 9, 3])), 700, (0.42, 0.55, 0.85), 1.0)
    world((0.25, 0.33, 0.5), 0.07)
    camera((4.6, 0.8, 4.6), 12 if NEAR else 25, 27 if NEAR else 30)
    render(dst)


if __name__ == '__main__':
    cmd, dst, *names = sys.argv[1:]
    sheet(names, dst) if cmd == 'sheet' else room(dst)
