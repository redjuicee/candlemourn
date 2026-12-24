"""A body in the middle of a clip, without the game: for judging weights and silhouettes. clay() draws bare pieces, posed() a finished low body."""
import math, os
import numpy as np
import hi
from hi import V

def clip(old, name):
    """times and, per bone, functions of the local matrix: gives f(t) -> (bones,4,4) skinning matrices."""
    a = next(x for x in old.doc['animations'] if x['name'] == name); nodes = old.doc['nodes']; tr = {}
    for c in a['channels']: s = a['samplers'][c['sampler']]; tr[c['target']['node'], c['target']['path']] = (old.get(s['input']).ravel().astype(float), old.get(s['output']).astype(float))
    end = max(t[0][-1] for t in tr.values()); up = {c: i for i, q in enumerate(nodes) for c in q.get('children', [])}; inv = np.linalg.inv(old.W)
    def f(t):
        W = {}
        def world(i):
            if i in W: return W[i]
            n = dict(nodes[i])
            for k, d in (('translation', 3), ('rotation', 4), ('scale', 3)):
                if (i, k) in tr: x, y = tr[i, k]; j = int(np.clip(np.searchsorted(x, t) - 1, 0, max(0, len(x) - 2))); u = 0 if len(x) < 2 else np.clip((t - x[j]) / max(x[j + 1] - x[j], 1e-6), 0, 1); p, q = y[j], y[min(j + 1, len(y) - 1)]; q = -q if k == 'rotation' and p @ q < 0 else q; r = p * (1 - u) + q * u; n[k] = r / np.linalg.norm(r) if k == 'rotation' else r
            import glb; m = glb._mat(n); W[i] = world(up[i]) @ m if i in up else m; return W[i]
        return np.array([world(i) for i in old.joints]) @ inv
    f.end = end; return f

def bend(v, j, w, S):
    p = np.c_[v, np.ones(len(v))]; return (np.einsum('nij,nj->ni', S[j[:, 0]], p) * w[:, :1] + np.einsum('nij,nj->ni', S[j[:, 1]], p) * w[:, 1:])[:, :3]

def scene(w, h, spp):
    b = hi.fresh(); sc = b.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HI_THREADS', '2')); sc.view_settings.view_transform = 'AgX'; sc.render.resolution_x, sc.render.resolution_y = w, h
    wd = b.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.05, .07, .11, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .9; sc.world = wd
    def lamp(col, e, r): l = b.data.lights.new('l', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; q = b.data.objects.new('l', l); sc.collection.objects.link(q); return q
    cam = b.data.objects.new('c', b.data.cameras.new('c')); cam.data.angle = math.radians(18); sc.collection.objects.link(cam); sc.camera = cam; return b, sc, cam, lamp((1, .72, .45), 700, .25), lamp((.5, .68, 1), 800, .4)

def aim(cam, key, rim, a, tilt, mid, size):
    import mathutils
    r = math.radians(a); t = math.radians(tilt); d = mathutils.Vector((math.sin(r) * math.cos(t), math.sin(t), math.cos(r) * math.cos(t))); at = mathutils.Vector(mid); cam.location = at + d * size * 3.5; z = d.normalized(); x = mathutils.Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = mathutils.Matrix((x, y, z)).transposed().to_quaternion()
    side = mathutils.Vector((math.cos(r), 0, -math.sin(r))); front = mathutils.Vector((math.sin(r), 0, math.cos(r))); key.location = at + side * 2.0 + front * 1.4 + mathutils.Vector((0, 1.5, 0)); rim.location = at - side * 1.8 - front * 2.0 + mathutils.Vector((0, 2.3, 0))

def coloured(b, v, f, c, name='o', rough=.5):
    o = hi.obj(v, f, name); me = o.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel())
    m = b.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough; n = t.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'c'; t.links.new(n.outputs[0], p.inputs['Base Color']); me.materials.append(m); return o

def clay(pieces, path, colour=None, views=((20, 52), (110, 30), (200, 52), (0, 5)), w=430, h=600, mid=(0, .85, 0), size=1.9, spp=10):
    """The fine pieces as they are, in the colours colour(piece) gives (n,3)."""
    from PIL import Image
    b, sc, cam, key, rim = scene(w, h, spp); tiles = []
    for p in pieces: coloured(b, p.v, p.f, np.broadcast_to(np.asarray(colour(p) if colour else (.35, .35, .35), np.float32), (len(p.v), 3)))
    coloured(b, np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9.]]), np.array([[0, 3, 2], [0, 2, 1]]), np.full((4, 3), .02))
    for a, tilt in views: aim(cam, key, rim, a, tilt, mid, size); sc.render.filepath = path + '.t.png'; b.ops.render.render(write_still=True); tiles.append(Image.open(path + '.t.png').convert('RGB'))
    im = Image.new('RGB', (w * len(tiles), h)); [im.paste(x, (i * w, 0)) for i, x in enumerate(tiles)]; im.save(path); os.remove(path + '.t.png'); print(path)

def poses(name, L, J, W, old, path, shots, w=330, h=330, view=(35, 40), spp=6, size=2.4, mid=(0, .85, .1)):
    """The finished low body with its colours in poses: shots is a list of (clip, share of its length)."""
    from PIL import Image
    im = np.asarray(Image.open(f'/tmp/hi_{name}/color.png').convert('RGB')).astype(np.float32) / 255; s = im.shape[0]; c = im[(( 1 - L.uv[:, 1]) * s).astype(int).clip(0, s - 1), (L.uv[:, 0] * s).astype(int).clip(0, s - 1)] ** 2.2; tiles = []
    b, sc, cam, key, rim = scene(w, h, spp); aim(cam, key, rim, *view, mid, size); coloured(b, np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9.]]), np.array([[0, 3, 2], [0, 2, 1]]), np.full((4, 3), .02)); o = coloured(b, L.v, L.f, c)
    for k, u in shots: f = clip(old, k); o.data.vertices.foreach_set('co', bend(L.v, J, W, f(f.end * u)).astype(np.float32).ravel()); o.data.update(); sc.render.filepath = path + '.t.png'; b.ops.render.render(write_still=True); tiles.append(Image.open(path + '.t.png').convert('RGB'))
    n = min(len(tiles), 6); out = Image.new('RGB', (w * n, h * -(-len(tiles) // n))); [out.paste(x, (i % n * w, i // n * h)) for i, x in enumerate(tiles)]; out.save(path); os.remove(path + '.t.png'); print(path)
