"""A painted body in its clips, in plain grey or with its colours: does cloth tear, does a hand go through a sleeve.

    sheet('chandler', [('attack', .6), ('walk', .2)], '/tmp/x.png')      the packed file, one picture per (clip, seconds)
"""
import json, math, os, sys
import numpy as np
from hi import *


def matrices(o, clip, t):
    """World matrices of the joints at `t` seconds of a clip, times the inverse of their rest."""
    nodes = o.doc['nodes']; loc = {i: dict(t=np.array(n.get('translation', [0, 0, 0]), float), r=np.array(n.get('rotation', [0, 0, 0, 1]), float), s=np.array(n.get('scale', [1, 1, 1]), float), m=n.get('matrix')) for i, n in enumerate(nodes)}
    a = next(x for x in o.doc['animations'] if x['name'] == clip)
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; x = o.get(s['input']).ravel().astype(float); y = o.get(s['output']).astype(float); k = min(max(int(np.searchsorted(x, t, 'right')) - 1, 0), len(x) - 1); n = min(k + 1, len(x) - 1); u = 0 if n == k else float(np.clip((t - x[k]) / (x[n] - x[k]), 0, 1)); p, q = y[k], y[n]
        path = c['target']['path']; q = -q if path == 'rotation' and p @ q < 0 else q; v = p * (1 - u) + q * u
        loc[c['target']['node']][{'translation': 't', 'rotation': 'r', 'scale': 's'}[path]] = v / np.linalg.norm(v) if path == 'rotation' else v
    up = {c: i for i, q in enumerate(nodes) for c in q.get('children', [])}
    def world(i):
        l = loc[i]; m = glb._mat({'translation': l['t'], 'rotation': l['r'], 'scale': l['s']}) if l['m'] is None else glb._mat({'matrix': l['m']}); return world(up[i]) @ m if i in up else m
    return np.array([world(i) for i in o.joints]) @ np.linalg.inv(o.W)

def bend(o, v, j, w, clip, t):
    M = matrices(o, clip, t); P = np.c_[v, np.ones(len(v))]; return sum(np.einsum('nij,nj->ni', M[j[:, k]], P)[:, :3] * w[:, k:k + 1] for k in range(2))

def film(o, v, f, j, w, wants, path, colour=None, size=(230, 290), spp=6, yaw=25, tilt=40, tall=2.0, cols=8, solid=None):
    """Grey pictures of the body in its clips. colour (n,3): linear, per corner."""
    import bpy, mathutils; from PIL import Image; b = fresh(); sc = b.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 1; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HI_THREADS', '2')); sc.view_settings.view_transform = 'Standard'
    ob = obj(v, f, 'b'); me = ob.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); m = b.data.materials.new('m'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .7; p.inputs['Base Color'].default_value = (.35, .35, .36, 1); me.materials.append(m)
    if colour is not None: a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[colour, np.ones(len(colour))].astype(np.float32).ravel()); n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'c'; m.node_tree.links.new(n.outputs[0], p.inputs['Base Color'])
    w_ = b.data.worlds.new('w'); w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.10, .12, .16, 1); sc.world = w_; l = b.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = .1; q = b.data.objects.new('s', l); q.rotation_mode = 'QUATERNION'; q.rotation_quaternion = mathutils.Vector((-.7, 1.1, .7)).to_track_quat('Z', 'Y'); sc.collection.objects.link(q)
    cam = b.data.objects.new('c', b.data.cameras.new('c')); cam.data.angle = math.radians(18); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = size; out = []
    for want in wants:
        clip, t = want[:2]; r = math.radians(want[2] if len(want) > 2 else yaw); e = math.radians(tilt); d = mathutils.Vector((math.sin(r) * math.cos(e), math.sin(e), math.cos(r) * math.cos(e)))
        x = v if clip is None else bend(o, v, j, w, clip, t); me.vertices.foreach_set('co', x.astype(np.float32).ravel()); me.update()
        cam.location = mathutils.Vector((0, tall * .6, .05)) + d * tall * 4.2; z = d; X = mathutils.Vector((0, 1, 0)).cross(z).normalized(); Y = z.cross(X); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = mathutils.Matrix((X, Y, z)).transposed().to_quaternion(); sc.render.filepath = '/tmp/hi_film.png'; b.ops.render.render(write_still=True); out.append(Image.open('/tmp/hi_film.png').convert('RGB'))
    rows = math.ceil(len(out) / cols); im = Image.new('RGB', (size[0] * min(cols, len(out)), size[1] * rows)); [im.paste(x, (i % cols * size[0], i // cols * size[1])) for i, x in enumerate(out)]; im.save(path); print(path)

CHANDLER = [('idle', 0), ('walk', .15), ('walk', .45), ('run', .1), ('run', .3), ('hit', .12), ('alert', .3), ('attack', .3), ('attack', .5), ('attack', .62), ('attack', .8), ('attack2', .2), ('attack2', .4), ('attack2', .55), ('death', .5), ('death', 1.4)]
if __name__ == '__main__':
    p = sys.argv[1]; o = glb.load(p); film(o, o.v, o.f, o.j, o.w, CHANDLER, sys.argv[2], yaw=float(sys.argv[3]) if len(sys.argv) > 3 else 25)
