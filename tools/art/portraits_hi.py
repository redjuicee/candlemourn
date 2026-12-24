"""The six pictures of the page where somebody is chosen, from the painted bodies the game itself draws: public/assets/icons/who_<class>.webp, 480x640, no background,
and with --second the same six in their other coat, who_<class>_2.webp (src/engine/owncloth.ts finds the cloth, src/engine/dresses.ts has its colour).
Usage: python3 tools/art/portraits_hi.py [mourner ringer sexton teller bidder eater] [--out DIR] [--samples 48] [--second]
The first ones came from the bodies that were coloured corner by corner (portraits.py, which still has where the camera stands)."""
import math, os, re, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, 'hi'), HERE]
import bpy, mathutils
from PIL import Image
import glb, pose, slim
from hi import norm, obj, sat, smooth
REPO = os.path.normpath(os.path.join(HERE, '../..')); W, H = 480, 640; CLASSES = ('mourner', 'ringer', 'sexton', 'teller', 'bidder', 'eater')
# yaw of the body, what the camera looks at, metres from top to bottom of the picture, and how high it looks from
FRAME = dict(mourner=(24, (-.20, 1.24, 0), 2.10, 4), ringer=(20, (-.14, 1.42, 0), 2.40, 3), sexton=(26, (0, 1.12, .10), 1.85, 0), teller=(-38, (-.10, 1.14, 0), 2.15, 14), bidder=(20, (-.10, 1.45, 0), 2.36, 1), eater=(16, (-.04, 1.14, 0), 2.05, 6))
LOOK = dict(mourner=-14, ringer=-22, sexton=-26, teller=-20, bidder=-10, eater=-36)   # degrees the head comes up
LAMP = dict(eater=1.7); LIGHT = dict(mourner=1.0)

def turned(axis, deg, at):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); R = np.eye(4); R[:3, :3] = {'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]]}[axis]; a, b = np.eye(4), np.eye(4); a[:3, 3], b[:3, 3] = at, -np.asarray(at); return a @ R @ b
def standing(o, who):
    """The bones at the start of `idle`, only with the head up: here somebody is looking."""
    M = pose.matrices(o, 'idle', 0.0); up = LOOK[who]
    for bone, k in (('chest', .15), ('neck', .35), ('head', .5)):
        b = o.index[bone]; at = (M[b] @ np.r_[o.rest[b], 1])[:3]; T = turned('x', up * k, at); under = [i for i in range(len(o.names)) if _below(o, i, b)]
        if bone == 'chest': under = [i for i in under if _below(o, i, o.index['neck'])]          # what the arms hold stays where it is
        for i in under: M[i] = T @ M[i]
    return M
def _below(o, i, top):
    while i >= 0:
        if i == top: return True
        i = o.parent[i]
    return False

st = lambda a, b, x: smooth(a, b, x)
def second(who, c, part):
    """dresses.ts and owncloth.ts for one picture, texel by texel."""
    src = open(os.path.join(REPO, 'src/engine/dresses.ts')).read(); cls = CLASSES.index(who); num = lambda name: [[[float(x) for x in q.split(',')] for q in re.findall(r'\[([-\d., ]+)\]', l)] for l in re.search(name + r'[^=]*= \[\n(.*?)\n\];', src, re.S)[1].split('\n')]
    swap = num('SWAPS')[cls]; bright = num('PAINTED')[cls][0][0]; deep = float(re.search(r'const DEEP = ([\d.]+)', src)[1]) * 1.15; r, g, b = c[..., 0], c[..., 1], c[..., 2]; lum = r * .3 + g * .4 + b * .3
    plum = st(2.2, 4.5, r / np.maximum(g, .001)) * st(.22, .5, b / np.maximum(r, .001)); dark = who in ('bidder', 'eater'); cloth = np.where(part == 2, 1., np.where(part == 7, .5, 0.)) if dark else (part == 2) * 1.
    own = dict(ringer=lambda: st(2.2, 3.6, (g + b) * .5 / np.maximum(r, .002)), sexton=lambda: st(.8, 1.2, g / np.maximum(r + b, .002)), teller=lambda: st(.62, .86, (g + b) * .5 / np.maximum(r, .002)) * st(.6, .9, cloth), mourner=lambda: st(1.7, 3.4, r / np.maximum(g + b, .002)), bidder=lambda: st(.2, .4, cloth) * (1 - st(.045, .1, lum)), eater=lambda: st(.2, .4, cloth) * (1 - plum))[who]()
    out = c * (1 - own[..., None]) + (np.array(swap[0][3:6]) * deep / bright) * lum[..., None] * own[..., None]
    if len(swap) > 1: out = out * (1 - plum[..., None]) + (np.array(swap[1][3:6]) * deep / .02) * lum[..., None] * plum[..., None]
    return out

def portrait(who, out, samples, other=False):
    o = glb.load(os.path.join(REPO, f'public/assets/char/{who}.glb')); at = o.doc['meshes'][0]['primitives'][0]['attributes']; uv = o.get(at['TEXCOORD_0']).astype(float); part = o.get(at['_PART']).ravel().astype(int); M = standing(o, who); f = o.f; f = f[part[f[:, 0]] != 99]
    yaw, look_at, tall, pitch = FRAME[who]; Q = turned('y', yaw, (0, 0, 0)); M = np.einsum('ij,njk->nik', Q, M); A = sum(M[o.j[:, k]] * o.w[:, k, None, None] for k in range(2)); v = np.einsum('nij,nj->ni', A, np.c_[o.v, np.ones(len(o.v))])[:, :3]; B3 = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float); R = np.einsum('ij,njk->nik', B3, A[:, :3, :3]); vb = v @ B3.T
    pic = {k: slim.unpack(os.path.join(REPO, f'public/assets/char/{who}_{k}.ktx2')).astype(np.float32) / 255 for k in ('color', 'normal', 'surface')}; col = pic['color'][..., :3]; col = np.where(col <= .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4)
    if other:                                                 # which part a texel is of: painted from the corners into the square
        s = len(col); P = np.zeros((s, s), int); T = uv[f] * s
        for t, k in zip(T, part[f[:, 0]]):
            if k == 0: continue
            a, b = np.floor(t.min(0)).astype(int).clip(0, s - 1), np.ceil(t.max(0)).astype(int).clip(0, s - 1); x, y = np.meshgrid(np.arange(a[0], b[0] + 1), np.arange(a[1], b[1] + 1)); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
            if abs(d) < 1e-9: continue
            u = ((t[1, 1] - t[2, 1]) * (x - t[2, 0]) + (t[2, 0] - t[1, 0]) * (y - t[2, 1])) / d; w = ((t[2, 1] - t[0, 1]) * (x - t[2, 0]) + (t[0, 0] - t[2, 0]) * (y - t[2, 1])) / d; ok = (u > -.2) & (w > -.2) & (u + w < 1.2); P[y[ok], x[ok]] = k
        col = second(who, col, P)
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    ob = obj(vb, f, 'who'); me = ob.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); uvl = me.uv_layers.new(name='uv'); uvl.data.foreach_set('uv', np.stack([uv[lv, 0], 1 - uv[lv, 1]], 1).astype(np.float32).ravel())
    for k in range(3): t = me.attributes.new(f'row{k}', 'FLOAT_VECTOR', 'POINT'); t.data.foreach_set('vector', R[:, k].astype(np.float32).ravel())
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; me.materials.append(m); N = t.nodes.new; L = t.links.new
    def picture(name, a):
        i = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=False, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.dstack([a[::-1], np.ones(a.shape[:2])]).astype(np.float32).ravel()); n = N('ShaderNodeTexImage'); n.image = i; return n.outputs[0]
    ao = pic['color'][..., 3:]; L(picture('c', col * (.3 + .7 * ao)), p.inputs['Base Color']); sep = N('ShaderNodeSeparateColor'); L(picture('s', pic['surface'][..., :3]), sep.inputs[0]); L(sep.outputs[0], p.inputs['Roughness']); L(sep.outputs[1], p.inputs['Metallic'])
    un = N('ShaderNodeVectorMath'); un.operation = 'MULTIPLY_ADD'; un.inputs[1].default_value = (2, 2, 2); un.inputs[2].default_value = (-1, -1, -1); L(picture('n', pic['normal'][..., :3]), un.inputs[0]); cb = N('ShaderNodeCombineXYZ')
    for k in range(3): r = N('ShaderNodeAttribute'); r.attribute_name = f'row{k}'; d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L(r.outputs['Vector'], d.inputs[0]); L(un.outputs[0], d.inputs[1]); L(d.outputs['Value'], cb.inputs[k])
    nz = N('ShaderNodeVectorMath'); nz.operation = 'NORMALIZE'; L(cb.outputs[0], nz.inputs[0]); L(nz.outputs[0], p.inputs['Normal']); gl = pic['normal'][..., 3:]; L(picture('g', gl * np.array([1, .42, .10])), p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 9
    P_ = lambda q: mathutils.Vector((q[0], -q[2], q[1]))
    def area(q, to, c, e, size): l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.color = c; l.size = size; x = bpy.data.objects.new('a', l); x.location = P_(q); x.rotation_euler = (P_(to) - P_(q)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(x)
    b = o.index['lantern']; lp = (M[b] @ np.r_[o.rest[b], 1])[:3]; side = 1 if lp[0] > 0 else -1; k = LIGHT.get(who, 1.); head = (0, 1.5, 0)          # the warm light comes from where the lantern hangs
    area((side * 1.7, 1.25, 1.7), (0, 1.3, 0), (1., .56, .24), 150 * LAMP.get(who, 1.) * k, .5); area((-side * 1.5, 2.5, -1.7), head, (.40, .60, 1.), 330 * k, .6); area((side * 1.6, 2.2, -1.8), head, (.46, .64, 1.), 150 * k, .5); area((-side * 1.6, 2.1, 2.4), head, (.66, .72, .92), 62 * k, 1.4)
    pl = bpy.data.lights.new('p', 'POINT'); pl.energy = 16; pl.color = (1., .50, .18); pl.shadow_soft_size = .06; po = bpy.data.objects.new('p', pl); po.location = P_(lp + np.array([0, -.10, .26])); sc.collection.objects.link(po)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .38, .6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .10; sc.world = w
    cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL'; D = 7.; cam.angle = 2 * math.atan(tall / 2 / D); co = bpy.data.objects.new('c', cam); ph = math.radians(pitch); eye = np.array(look_at) + D * np.array([0, math.sin(ph), math.cos(ph)]); co.location = P_(eye); co.rotation_euler = (P_(look_at) - P_(eye)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.max_bounces = 3; sc.cycles.use_denoising = True; sc.cycles.seed = 1; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HI_THREADS', '2')); sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W * 3 // 2, H * 3 // 2; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .95; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; tmp = f'/tmp/who_hi_{who}.png'; sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    a = np.asarray(Image.open(tmp).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; y = np.linspace(0, 1, a.shape[0])[:, None, None]; a = a * np.clip((1 - y) / .16, 0, 1) ** 1.2   # fades out at the foot of the picture
    q = np.stack([np.asarray(Image.fromarray(a[..., k]).resize((W, H), Image.LANCZOS)) for k in range(4)], -1).clip(0, 1); q[..., :3] = q[..., :3] / np.maximum(q[..., 3:], 1e-3); im = Image.fromarray((q.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); g = os.path.join(out, f'who_{who}{"_2" if other else ""}.webp')
    for z in range(90, 40, -4):
        im.save(g, quality=z, method=6, alpha_quality=80)
        if os.path.getsize(g) <= 48 * 1024: break
    print(g, os.path.getsize(g) // 1024, 'kB, quality', z, flush=True)

if __name__ == '__main__':
    a = sys.argv[1:]; out = a[a.index('--out') + 1] if '--out' in a else os.path.join(REPO, 'public/assets/icons'); s = int(a[a.index('--samples') + 1]) if '--samples' in a else 48
    for who in [n for n in FRAME if n in a] or list(FRAME): portrait(who, out, s, '--second' in a)
