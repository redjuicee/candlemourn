"""Looks at a character without the game, from its camera angle, with a warm key and a cold rim.
`sheet` is a small numpy rasteriser (seconds), `beauty` renders the same thing with Cycles (minutes)."""
import math
import numpy as np

from . import rig as rg

B = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)

def _material():
    import bpy; m = bpy.data.materials.new('v'); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']
    def attr(n):
        a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = n; return a
    c = attr('look'); t.links.new(c.outputs['Color'], p.inputs['Base Color']); q = attr('pbr'); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(q.outputs['Color'], s.inputs[0])
    t.links.new(s.outputs[0], p.inputs['Roughness']); t.links.new(s.outputs[1], p.inputs['Metallic']); e = attr('glow'); t.links.new(e.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.0
    return m

def beauty(model, frames, out, cols=6, cell=(2.6, 2.6), px=150, yaw=35.0, pitch=50.0, samples=20, offsets=None, look=1.0, floor=True, key=1.0, scales=None, center_y=0.85, dark=False):
    """frames: list of (R, X) world bone transforms (or None for the bind pose). yaw may be a number or one per frame."""
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; n = len(frames); rows = int(math.ceil(n / cols)); mat = _material(); ph = math.radians(pitch)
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

def _raster(P, F, W, H, id0=0, zb=None):
    """Exact z-buffer for screen-space triangles P (x, y in pixels, z towards the eye). Returns the triangle id (-1 = none) and barycentrics."""
    A, Bv, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; lo = np.floor(np.minimum(np.minimum(A, Bv), C)[:, :2]).astype(int); hi = np.ceil(np.maximum(np.maximum(A, Bv), C)[:, :2]).astype(int); size = (hi - lo).max(1) + 1
    on = (hi[:, 0] >= 0) & (hi[:, 1] >= 0) & (lo[:, 0] < W) & (lo[:, 1] < H); pix, dep, tid, b1, b2 = [], [], [], [], []; k0 = 0
    for k in (2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 256, 512):
        T = np.where(on & (size > k0) & (size <= k))[0]; k0 = k
        if not len(T): continue
        gx, gy = [g.ravel() for g in np.meshgrid(np.arange(k), np.arange(k))]; ch = max(1, 3000000 // (k * k))
        for s in range(0, len(T), ch):
            t = T[s:s + ch]; x = lo[t, 0][:, None] + gx; y = lo[t, 1][:, None] + gy; a, b, c = A[t], Bv[t], C[t]; det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); det = np.where(np.abs(det) < 1e-9, 1e-9, det)[:, None]
            px, py = x + .5 - a[:, :1], y + .5 - a[:, 1:2]; u = (px * (c[:, 1:2] - a[:, 1:2]) - py * (c[:, :1] - a[:, :1])) / det; v = (py * (b[:, :1] - a[:, :1]) - px * (b[:, 1:2] - a[:, 1:2])) / det
            ok = (u >= 0) & (v >= 0) & (u + v <= 1) & (x >= 0) & (y >= 0) & (x < W) & (y < H); i, j = np.nonzero(ok); u, v = u[i, j], v[i, j]; tt = t[i]
            pix.append(y[i, j] * W + x[i, j]); dep.append(A[tt, 2] * (1 - u - v) + Bv[tt, 2] * u + C[tt, 2] * v); tid.append(tt); b1.append(u); b2.append(v)
    pix, dep, tid, b1, b2 = [np.concatenate(q) if q else np.zeros(0) for q in (pix, dep, tid, b1, b2)]; o = np.lexsort((-dep, pix)); pix = pix[o].astype(int); f = np.ones(len(pix), bool); f[1:] = pix[1:] != pix[:-1]; o = o[f]; pix = pix[f]
    ID = -np.ones(W * H, int); Z = np.full(W * H, -1e9); U = np.zeros(W * H); Vv = np.zeros(W * H); ID[pix] = tid[o]; Z[pix] = dep[o]; U[pix] = b1[o]; Vv[pix] = b2[o]; return ID, Z, U, Vv

def sheet(model, frames, out, cols=6, cell=(2.6, 2.6), px=150, yaw=35.0, pitch=50.0, center_y=0.85, key=1.0, labels=None, ss=2, dark=False, scales=None):
    """frames: list of (R, X) world bone transforms, None for the bind pose. yaw is a number or one per frame."""
    from PIL import Image, ImageDraw
    n = len(frames); rows = int(math.ceil(n / cols)); s = px / max(cell) * ss; cw, chh = int(cell[0] * s), int(cell[1] * s); W, H = cols * cw, rows * chh; ph = math.radians(pitch); up = np.array([0, math.cos(ph), -math.sin(ph)]); eye = np.array([0, math.sin(ph), math.cos(ph)]); rt = np.array([1.0, 0, 0])
    rest = (np.tile(np.eye(3), (len(model.rig.names), 1, 1)), model.rig.rest); Pw, Ns = [], []; off = []; nv = len(model.v); fl = max(cell) * 1.0
    for k, fr in enumerate(frames):
        v, nn = model.skinned(*(fr or rest), S=scales); Q = rg.ry(yaw[k] if np.ndim(yaw) else yaw); Pw.append(v @ Q.T); Ns.append(nn @ Q.T); r, c = divmod(k, cols); off.append(((c + .5) * cw, (r + .5) * chh + center_y * math.cos(ph) * s))
    Pw, Ns = np.array(Pw), np.array(Ns); off = np.array(off); scr = np.stack([Pw @ rt * s + off[:, None, 0], off[:, None, 1] - Pw @ up * s, Pw @ eye], -1).reshape(-1, 3); F = np.concatenate([model.f + k * nv for k in range(n)]); ID, Z, U, Vv = _raster(scr, F, W, H)
    hit = ID >= 0; t = F[ID[hit]]; b = np.stack([1 - U[hit] - Vv[hit], U[hit], Vv[hit]], 1); ip = lambda a: np.einsum('nk,nk...->n...', b, a[t % nv] if len(a) == nv else a[t]); pos = np.zeros((W * H, 3)); N = np.tile(np.array([0, 1.0, 0]), (W * H, 1)); wrapf = np.zeros(W * H, int)
    yy, xx = np.divmod(np.arange(W * H), W); cellid = np.clip(yy // chh, 0, rows - 1) * cols + np.clip(xx // cw, 0, cols - 1); cellid = np.minimum(cellid, n - 1); wrapf[:] = cellid; wrapf[hit] = t[:, 0] // nv
    # floor under the character: the eye ray through the pixel meets y = 0
    fx = (xx + .5 - off[cellid, 0]) / s; fz = (yy + .5 - off[cellid, 1]) / s / max(math.sin(ph), .05); pos[:, 0] = fx; pos[:, 2] = fz; pos[hit] = ip(Pw.reshape(-1, 3)); N[hit] = rg.norm(ip(Ns.reshape(-1, 3))); back = (N @ eye) < 0; N[back] *= -1
    ao = np.ones(W * H); col = np.tile(np.array([.050, .047, .045]) , (W * H, 1)); rough = np.full(W * H, .7); metal = np.zeros(W * H); em = np.zeros((W * H, 3)); warm = np.array([1, .45, .13]); ao[hit] = ip(model.ao); col[hit] = ip(model.col); rough[hit] = ip(model.rough); metal[hit] = ip(model.metal); tr = np.zeros(W * H); tr[hit] = ip(model.trans); em[hit] = ip(model.emis)[:, None] * warm * 3.5
    g = np.maximum(0, 1 - np.linalg.norm(pos[:, [0, 2]], axis=1) / 1.1); col[~hit] *= (.75 + .25 * rg.noise(np.stack([fx * 3, 0 * fx, fz * 3], 1)[~hit], 1.5))[:, None]
    if pitch <= 1: col[~hit] = 0.02
    f = .35 if dark else 1; res = np.zeros((W * H, 3)) + em
    amb = np.array([.17, .22, .34]) * .55 * f; res += col * amb * (ao * (.55 + .45 * N[:, 1]))[:, None] * (1 - metal * .6)[:, None]
    for d, c, shadow in ((np.array([.75, .8, .45]), np.array([1, .60, .28]) * 3.4 * key * f, True), (np.array([-.7, .5, -.85]), np.array([.42, .60, 1]) * 2.1 * f, True)):
        L = rg.norm(d); ndl = N @ L; lit = np.ones(W * H)
        if shadow:   # one shadow map holding every frame side by side
            S = 34 * ss / 2 * max(1, px / 220); R = rg.frame(L, np.array([1.0, 0, 0])); ext = max(cell) * 1.5; sw = int(ext * S); q = Pw @ R; sp = np.stack([(q[..., 0] + ext / 2) * S + (np.arange(n) % 8)[:, None] * sw, (q[..., 2] + ext / 2) * S + (np.arange(n) // 8)[:, None] * sw, q[..., 1]], -1).reshape(-1, 3); SW, SH = 8 * sw, (n // 8 + 1) * sw; _, SZ, _, _ = _raster(sp, F, SW, SH)
            q = pos @ R + 0; a = (q[:, 0] + ext / 2) * S; e = (q[:, 2] + ext / 2) * S; inr = (a > 1) & (e > 1) & (a < sw - 2) & (e < sw - 2); lit[:] = 0
            for ox, oy in ((0, 0), (.7, .4), (-.6, .6), (.3, -.8), (-.5, -.5)): ix = (np.clip(a + ox, 0, sw - 1) + (wrapf % 8) * sw).astype(int); iy = (np.clip(e + oy, 0, sw - 1) + (wrapf // 8) * sw).astype(int); lit += (SZ[iy * SW + ix] < q[:, 1] + .035) | ~inr
            lit /= 5
        wrapd = np.maximum(ndl, 0) * lit + tr * .22 * np.maximum(.5 - ndl * .5, 0); res += col * c * (wrapd * (.45 + .55 * ao))[:, None] * (1 - metal)[:, None] / math.pi * 1.6; h = rg.norm(L + eye); nh = np.maximum(N @ h, 0); nv_ = np.maximum(N @ eye, .05); a2 = np.maximum(rough, .12) ** 4; D = a2 / (math.pi * (nh * nh * (a2 - 1) + 1) ** 2); f0 = .04 * (1 - metal)[:, None] + col * metal[:, None]; fr = f0 + (1 - f0) * ((1 - np.maximum(L @ h, 0)) ** 5); res += c * fr * (D * np.maximum(ndl, 0) * lit * ao / (4 * np.maximum(np.maximum(ndl, .05) * nv_, .06)))[:, None].clip(0, 6)
    sky = np.maximum(N[:, 1] * .5 + .5, 0) ** 2; res += col * (metal * sky * ao)[:, None] * np.array([.5, .6, .8]) * .30 * f
    x = np.maximum(res, 0) * 1.15; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); im = Image.fromarray((img.reshape(H, W, 3) * 255).astype(np.uint8)).resize((W // ss, H // ss), Image.LANCZOS)
    if labels:
        dr = ImageDraw.Draw(im)
        for k, l in enumerate(labels): r, c = divmod(k, cols); dr.text((c * cw // ss + 4, r * chh // ss + 3), str(l), fill=(230, 220, 200))
    im.save(out); return out
