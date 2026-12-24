"""A quick grey look at pieces before they are lowered and painted: clay(pieces, path, views, ...)."""
import math, os
import numpy as np
from hi import *
def clay(pieces, path, views=(200, 20, 110), tilt=(52,), at=(0, .95, 0), tall=1.95, w=460, h=640, spp=10, colours=None, use_low=False):
    import bpy, mathutils; from PIL import Image
    b = fresh(); sc = b.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HI_THREADS', '2')); sc.view_settings.view_transform = 'AgX'
    for p in pieces:
        v, f = p.low if use_low else (p.v, p.f); o = obj(v, f, p.tag); o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); m = b.data.materials.new('m'); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; c = (colours or {}).get(p.tag.replace('_in', ''), (.35, .34, .33)); q.inputs['Base Color'].default_value = (*c, 1); q.inputs['Roughness'].default_value = .75; o.data.materials.append(m)
    W = b.data.worlds.new('w'); W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.10, .13, .2, 1); sc.world = W; cam = b.data.objects.new('c', b.data.cameras.new('c')); cam.data.angle = math.radians(18); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = w, h
    def lamp(col, e, r): l = b.data.lights.new('l', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; q = b.data.objects.new('l', l); sc.collection.objects.link(q); return q
    key, rim = lamp((1, .8, .6), 330, .2), lamp((.5, .7, 1), 260, .3); tiles = []; at = mathutils.Vector(at)
    for t in tilt:
        for a in views:
            r, e = math.radians(a), math.radians(t); d = mathutils.Vector((math.sin(r) * math.cos(e), math.sin(e), math.cos(r) * math.cos(e))); cam.location = at + d * tall * 3.5; z = d; x = mathutils.Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = mathutils.Matrix((x, y, z)).transposed().to_quaternion()
            s = mathutils.Vector((math.cos(r), 0, -math.sin(r))); g = mathutils.Vector((math.sin(r), 0, math.cos(r))); key.location = at + s * 2 + g * 1.2 + mathutils.Vector((0, 1.7, 0)); rim.location = at - s * 1.8 - g * 1.8 + mathutils.Vector((0, 2.0, 0)); sc.render.filepath = f'/tmp/clay_{os.getpid()}.png'; b.ops.render.render(write_still=True); tiles.append(Image.open(f'/tmp/clay_{os.getpid()}.png').convert('RGB'))
    n = len(views); im = Image.new('RGB', (w * n, h * len(tilt))); [im.paste(x, (i % n * w, i // n * h)) for i, x in enumerate(tiles)]; im.save(path); print(path)
