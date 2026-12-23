"""The six pictures of the page where somebody is chosen: public/assets/icons/who_<class>.webp, 480x640, no background,
and with --second the same six in their other coat, who_<class>_2.webp (colours from src/engine/dresses.ts).
Usage: python3.13 tools/art/portraits.py [mourner ringer sexton teller bidder eater] [--out DIR] [--samples 48] [--second]"""
import math, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, mathutils
from PIL import Image
import mourner as M, mourner_anim as MA, heroes as HM, heroes_anim as HA
from lib import rig as rg, preview

W, H = 480, 640
# yaw of the body, what the camera looks at, metres from top to bottom of the picture, and how high it looks from
FRAME = dict(mourner=(24, (-.20, 1.22, 0), 2.15, 4), ringer=(20, (-.10, 1.30, 0), 2.05, 4), sexton=(26, (0, 1.12, .10), 1.85, 0), teller=(-38, (-.10, 1.14, 0), 2.15, 24), bidder=(20, (-.10, 1.36, 0), 2.10, 2), eater=(16, (-.04, 1.14, 0), 2.05, 6))

KEY = dict(eater=1.9)   # the lantern hangs behind this one's hip
LOOK = dict(mourner=-14, ringer=-20, sexton=-24, teller=-6, bidder=-10, eater=-20)   # degrees the head comes up

def standing(who):
    """The body as it stands at the start of `idle`, only with the head up: here somebody is looking."""
    if who == 'mourner': model, clip, bp, sets = M.build(), MA.clips()[0], rg.Biped(M.RIG, extra=MA.extra, foot_ball=.168), MA.chain_sets(M.RIG)
    else: b, parts, sets, _ = HM.HEROES[who](); model, clip, bp = rg.Model(parts, b.rig), HA.MOVES[who]()[0], HA.biped(b)
    p = clip.keys[0][1]; up = LOOK[who]; p['neck'] = np.asarray(p.get('neck', (0, 0, 0)), float) + (up * .4, 0, 0); p['head'] = np.asarray(p.get('head', (0, 0, 0)), float) + (up * .6, 0, 0); p['chest'] = np.asarray(p.get('chest', (0, 0, 0)), float) + (up * .25, 0, 0)
    clip.compile(bp); ts = clip.times()[:8]; fr = rg.solve_all(clip, bp, ts)
    for s in sets: s.run(fr, np.diff(ts), clip.wind, False)
    return model, fr[-1]

def swapped(who, col):
    """The colours of the second coat: `swapped` in src/engine/dresses.ts, with its numbers."""
    rows = [q for q in re.search(r'SWAPS[^=]*= \[\n(.*?)\n\];', open(os.path.join(MA.REPO, 'src/engine/dresses.ts')).read(), re.S)[1].split('\n')]; out, best, long = col.copy(), np.zeros(len(col)), np.maximum(np.linalg.norm(col, axis=1), 1e-6)
    for s in np.array([[float(x) for x in q.split(',')] for q in re.findall(r'\[([-\d., ]+)\]', rows[list(FRAME).index(who)])]):
        a, b = s[:3], s[3:6]; own = np.linalg.norm(a); dot = col @ a; k = dot / own ** 2; w = rg.smooth(1 - s[6], 1 - s[6] * .4, dot / (own * long)) * (1 - rg.smooth(s[7], s[7] * 1.25, k)); on = w > best
        best = np.where(on, w, best); out[on] = (col + (b * k[:, None] - col) * w[:, None])[on]
    return out

def portrait(who, out, samples, second=False):
    model, fr = standing(who)
    if second: model.col = swapped(who, model.col)
    yaw, at, tall, pitch = FRAME[who]
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; v, n = model.skinned(*fr); Q = rg.ry(yaw); v, n = v @ Q.T, n @ Q.T
    me = bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co', preview.B(v).ravel()); F = model.f; me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3)); me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(preview.B(n).tolist()); ao = model.ao[:, None]; warm = np.array([1., .45, .13])
    for nm, a in (('look', np.clip(model.col * (.25 + .75 * ao ** 1.3), 0, 1)), ('pbr', np.stack([model.rough, model.metal, 0 * model.rough], 1)), ('glow', model.emis[:, None] * warm * 9)):
        t = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); t.data.foreach_set('color', np.concatenate([a, np.ones((len(a), 1))], 1).ravel().astype(np.float32))
    me.materials.append(preview._material()); sc.collection.objects.link(bpy.data.objects.new('m', me))
    P = lambda p: mathutils.Vector((p[0], -p[2], p[1]))
    def area(p, to, col, e, size):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.color = col; l.size = size; o = bpy.data.objects.new('a', l); o.location = P(p); o.rotation_euler = (P(to) - P(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    lamp = model.skinned(*fr)[0][model.emis > .3]; lp = (lamp.mean(0) if len(lamp) and who != 'teller' else fr[1][model.rig.index['lantern']]) @ Q.T; side = 1 if lp[0] > 0 else -1   # the warm light comes from where the lantern hangs
    head = (0, 1.5, 0); area((side * 1.7, 1.15, 1.7), (0, 1.25, 0), (1., .50, .18), 62 * KEY.get(who, 1.), .5); area((-side * 1.5, 2.5, -1.7), head, (.36, .56, 1.), 250, .6); area((side * 1.6, 2.2, -1.8), head, (.42, .60, 1.), 95, .5); area((-side * 1.8, 1.9, 2.2), head, (.55, .62, .9), 11, 1.6)
    pl = bpy.data.lights.new('p', 'POINT'); pl.energy = 11; pl.color = (1., .50, .18); pl.shadow_soft_size = .06; po = bpy.data.objects.new('p', pl); po.location = P(lp + np.array([0, .0, .26])); sc.collection.objects.link(po)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .38, .6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .06; sc.world = w
    cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL'; D = 7.; cam.angle = 2 * math.atan(tall / 2 / D); co = bpy.data.objects.new('c', cam); ph = math.radians(pitch); eye = np.array(at) + D * np.array([0, math.sin(ph), math.cos(ph)]); co.location = P(eye); co.rotation_euler = (P(at) - P(eye)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.max_bounces = 3; sc.cycles.use_denoising = True; sc.cycles.seed = 1; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W * 3 // 2, H * 3 // 2; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .62; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; tmp = os.path.join('/tmp', f'who_{who}.png'); sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    a = np.asarray(Image.open(tmp).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; y = np.linspace(0, 1, a.shape[0])[:, None, None]; a = a * np.clip((1 - y) / .16, 0, 1) ** 1.2   # fades out at the foot of the picture
    p = np.stack([np.asarray(Image.fromarray(a[..., k]).resize((W, H), Image.LANCZOS)) for k in range(4)], -1).clip(0, 1); p[..., :3] = p[..., :3] / np.maximum(p[..., 3:], 1e-3); im = Image.fromarray((p.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA'); f = os.path.join(out, f'who_{who}{"_2" if second else ""}.webp')
    for q in range(90, 40, -4):
        im.save(f, quality=q, method=6, alpha_quality=80)
        if os.path.getsize(f) <= 48 * 1024: break
    print(f, os.path.getsize(f) // 1024, 'kB, quality', q, flush=True)

if __name__ == '__main__':
    a = sys.argv[1:]; out = a[a.index('--out') + 1] if '--out' in a else os.path.join(MA.REPO, 'public/assets/icons'); s = int(a[a.index('--samples') + 1]) if '--samples' in a else 48
    for who in [n for n in FRAME if n in a] or list(FRAME): portrait(who, out, s, '--second' in a)
