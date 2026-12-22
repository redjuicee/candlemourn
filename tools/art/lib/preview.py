"""Looks at a character without the game: contact sheets from the game's camera angle, warm key, cold rim (Cycles, CPU)."""
import math
import numpy as np
import bpy
from . import rig as rg

B = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)

def _material():
    m = bpy.data.materials.new('v'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']
    def attr(n):
        a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = n; return a
    c = attr('look'); t.links.new(c.outputs['Color'], p.inputs['Base Color']); q = attr('pbr'); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(q.outputs['Color'], s.inputs[0])
    t.links.new(s.outputs[0], p.inputs['Roughness']); t.links.new(s.outputs[1], p.inputs['Metallic']); e = attr('glow'); t.links.new(e.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.0
    return m

def sheet(model, frames, out, cols=6, cell=(2.6, 2.6), px=150, yaw=35.0, pitch=50.0, samples=20, offsets=None, look=1.0, floor=True, key=1.0, scales=None, center_y=0.85, dark=False):
    """frames: list of (R, X) world bone transforms (or None for the bind pose). yaw may be a number or one per frame."""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; n = len(frames); rows = int(math.ceil(n / cols)); mat = _material(); ph = math.radians(pitch)
    right, up, back = np.array([1.0, 0, 0]), np.array([0, math.sin(ph), math.cos(ph)]), None
    # screen axes in the Blender frame: camera looks along +Y and down; a step down the screen is a step towards the camera on the floor
    step = cell[1] / math.sin(ph) if pitch > 1 else 0; rest = (np.tile(np.eye(3), (len(model.rig.names), 1, 1)), model.rig.rest)
    for k, fr in enumerate(frames):
        v, nn = model.skinned(*(fr or rest)); y = yaw[k] if np.ndim(yaw) else yaw; Q = rg.ry(y); v, nn = v @ Q.T, nn @ Q.T; r, c = divmod(k, cols); off = np.array([(c - (cols - 1) / 2) * cell[0], 0, (r - (rows - 1) / 2) * step])
        if pitch <= 1: off = np.array([(c - (cols - 1) / 2) * cell[0], -(r - (rows - 1) / 2) * cell[1], 0])
        me = bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co', B(v + off).ravel()); F = model.f; me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3)); me.update()
        me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(B(nn).tolist())
        ao = model.ao[:, None]; warm = np.array([1.0, 0.45, 0.13])
        for nm, a in (('look', np.clip(model.col * (0.35 + 0.65 * ao) * look, 0, 1)), ('pbr', np.stack([model.rough, model.metal, 0 * model.rough], 1)), ('glow', model.emis[:, None] * warm * 4 + model.trans[:, None] * model.col * warm * 0.10 * ao)):
            t = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', np.concatenate([a, np.ones((len(a), 1))], 1).ravel().astype(np.float32))
        me.materials.append(mat); ob = bpy.data.objects.new('m', me); sc.collection.objects.link(ob)
    if floor and pitch > 1:
        me = bpy.data.meshes.new('fl'); s = 80; me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); fm = bpy.data.materials.new('f'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.055, 0.052, 0.05, 1); fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7; me.materials.append(fm); sc.collection.objects.link(bpy.data.objects.new('fl', me))
    def sun(d, col, e, ang):
        l = bpy.data.lights.new('s', 'SUN'); l.color = col; l.energy = e; l.angle = math.radians(ang); o = bpy.data.objects.new('s', l); import mathutils; o.rotation_euler = mathutils.Vector(d).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    f = 0.35 if dark else 1.0
    sun((0.75, 0.45, -0.75), (1.0, 0.62, 0.30), 5.0 * key * f, 12); sun((-0.7, -0.8, -0.45), (0.42, 0.58, 1.0), 3.2 * f, 6)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.42, 0.6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.16 * f; sc.world = w
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; W, H = cols * cell[0], rows * cell[1]; cam.ortho_scale = max(W, H); co = bpy.data.objects.new('c', cam); d = np.array([0, math.cos(ph), -math.sin(ph)]); co.location = tuple(-d * 40 + np.array([0, 0, center_y])); co.rotation_euler = (math.pi / 2 - ph, 0, 0); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.render.resolution_x = int(cols * px * cell[0] / max(cell)); sc.render.resolution_y = int(rows * px * cell[1] / max(cell)); sc.render.resolution_percentage = 100
    try: sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.3; sc.render.filepath = out; sc.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
