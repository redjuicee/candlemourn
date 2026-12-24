// The dead as prints for the register: each model in its idle stance, drawn in ink from its own mesh, with the wick lit.
//   node tools/art/icons/build_dead.mjs        writes public/assets/icons/dead.webp, one row, in the order of WHO
// WHO must stay the order of `tile` in src/ui/register/dead.ts. Whoever has no model yet leaves an empty tile.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LOOKS } from '../../../src/engine/looks.ts';
import { MODEL_FILES } from '../../../src/game/ids.ts';

const WHO = ['tallowed_a', 'wickhound', 'chandler', 'tollman', 'osmer', 'drowned', 'eelwife', 'lockman', 'hester', 'gleaner', 'crowman', 'mower', 'harvey', 'monitor', 'slate', 'ferry_dog', 'allbright', 'neighbour', 'lamplighter', 'coalman', 'goose', 'perrin'];
/** Not theirs to be painted with: the dog's bowl stands beside it. */
const ASIDE = new Set(['bowl', 'scarf', 'scarfT']);
/** A painted body (docs/LOOK.md) has its light and dark in a picture and not in its corners: how bright each texel of it is, 0..255, evened out so that black wool prints too. */
const SIDE = 256, brightOf = (name) => { const f = `public/assets/char/${name}_color.ktx2`; if (!fs.existsSync(f)) return null; const to = path.join(os.tmpdir(), `bright_${name}.raw`);
  execFileSync('python3', ['-c', `import sys; sys.path.insert(0, 'tools/art/hi'); import slim, numpy as np; from PIL import Image
a = slim.unpack(sys.argv[1]); g = np.asarray(Image.fromarray((a[..., :3].astype(float).mean(-1) * (a[..., 3] / 255.) ** .7).astype(np.uint8)).resize((${SIDE}, ${SIDE}), Image.BOX)).astype(float); lo, hi = np.quantile(g, (.05, .95)); (np.clip((g - lo) / (hi - lo), 0, 1) ** .8 * 255).astype(np.uint8).tofile(sys.argv[2])`, f, to]); return fs.readFileSync(to); };
const W = 220, H = 260, SS = 3, w = W * SS, hh = H * SS;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const trs = ([x, y, z], [a, b, c, d], [sx, sy, sz]) => [(1 - 2 * (b * b + c * c)) * sx, 2 * (a * b + c * d) * sx, 2 * (a * c - b * d) * sx, 0, 2 * (a * b - c * d) * sy, (1 - 2 * (a * a + c * c)) * sy, 2 * (b * c + a * d) * sy, 0, 2 * (a * c + b * d) * sz, 2 * (b * c - a * d) * sz, (1 - 2 * (a * a + b * b)) * sz, 0, x, y, z, 1];

async function print(name) {
  const file = `public/assets/char/${name}.glb`, out = Buffer.alloc(W * H * 4);
  if (!fs.existsSync(file)) return out;
  const root = (await io.read(file)).getRoot(), idle = root.listAnimations().find((a) => a.getName() === 'idle'), pose = new Map();
  for (const c of idle.listChannels()) { const n = c.getTargetNode(), s = c.getSampler().getOutput(); pose.set(n, { ...pose.get(n), [c.getTargetPath()]: s.getElement(0, []) }); }
  const world = new Map(), place = (n, m) => { const p = pose.get(n) ?? {}, l = mul(m, trs(p.translation ?? n.getTranslation(), p.rotation ?? n.getRotation(), p.scale ?? n.getScale())); world.set(n, l); n.listChildren().forEach((k) => place(k, l)); };
  for (const s of root.listScenes()) for (const n of s.listChildren()) place(n, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const node = root.listNodes().find((n) => n.getMesh() && n.getSkin()), skin = node.getSkin(), inv = skin.getInverseBindMatrices(), bones = skin.listJoints().map((j, i) => mul(world.get(j), inv.getElement(i, [])));
  const names = skin.listJoints().map((j) => j.getName());
  // Three quarters from the front, from a little above.
  const turn = -0.55, tip = 0.2, cy = Math.cos(turn), sy = Math.sin(turn), ct = Math.cos(tip), st = Math.sin(tip);
  const view = (x, y, z) => { const X = x * cy + z * sy, Z = -x * sy + z * cy; return [X, y * ct - Z * st, y * st + Z * ct]; };
  const bright = brightOf(name), shown = LOOKS[MODEL_FILES.indexOf(name)]?.parts[0] ?? 0xffffff, pts = [], deep = [], nor = [], tone = [], tris = [], v = [], q = [], c = [];
  for (const p of node.getMesh().listPrimitives()) {
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), J = p.getAttribute('JOINTS_0'), G = p.getAttribute('WEIGHTS_0'), C = p.getAttribute('COLOR_0'), T = p.getAttribute('TEXCOORD_0'), K = p.getAttribute('_PART'), I = p.getIndices(), base = pts.length;
    for (let i = 0; i < P.getCount(); i++) {
      P.getElement(i, v); N.getElement(i, q); const j = J.getElement(i, []), g = G.getElement(i, []); let x = 0, y = 0, z = 0, a = 0, b = 0, d = 0, sum = 0;
      for (let k = 0; k < 4; k++) { const m = bones[j[k]], f = g[k]; if (!f) continue; sum += f; x += f * (m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]); y += f * (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]); z += f * (m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]); a += f * (m[0] * q[0] + m[4] * q[1] + m[8] * q[2]); b += f * (m[1] * q[0] + m[5] * q[1] + m[9] * q[2]); d += f * (m[2] * q[0] + m[6] * q[1] + m[10] * q[2]); }
      pts.push(view(x / sum, y / sum, z / sum)); deep.push(y / sum < -1 || ASIDE.has(names[j[0]]) || (K && !((shown >> K.getScalar(i)) & 1))); const n = view(a, b, d), l = Math.hypot(...n) || 1; nor.push([n[0] / l, n[1] / l, n[2] / l]); if (C) C.getElement(i, c); let light = C ? (c[0] + c[1] + c[2]) / 3 : 1; if (!C && bright) { const [tu, tv] = T.getElement(i, []), px = (e) => Math.min(SIDE - 1, Math.max(0, Math.floor(e * SIDE))); light = bright[px(tv) * SIDE + px(tu)] / 255; } tone.push(light);
    }
    // What somebody does not have in their hands yet waits far under the floor (Miss Allbright's lamp).
    for (let i = 0; i < I.getCount(); i++) if (!deep[base + I.getScalar(i - (i % 3))]) tris.push(base + I.getScalar(i));
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [i, [x, y]] of pts.entries()) { if (deep[i]) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const head = 0.13 * hh, k = Math.min((w * 0.94) / (x1 - x0), (hh - head - 0.03 * hh) / (y1 - y0)), ox = w / 2 - ((x0 + x1) / 2) * k, oy = hh * 0.975 + y0 * k;
  const depth = new Float32Array(w * hh).fill(-1e9), lit = new Float32Array(w * hh).fill(-1);
  for (let t = 0; t < tris.length; t += 3) {
    const [A, B, D] = [tris[t], tris[t + 1], tris[t + 2]], [a, b, d] = [pts[A], pts[B], pts[D]], ax = a[0] * k + ox, ay = oy - a[1] * k, bx = b[0] * k + ox, by = oy - b[1] * k, dx = d[0] * k + ox, dy = oy - d[1] * k, area = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, dy))); y <= Math.min(hh - 1, Math.ceil(Math.max(ay, by, dy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, dx))); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx, dx))); x++) {
      const u = ((bx - x) * (dy - y) - (dx - x) * (by - y)) / area, s = ((dx - x) * (ay - y) - (ax - x) * (dy - y)) / area, r = 1 - u - s; if (u < 0 || s < 0 || r < 0) continue;
      const z = u * a[2] + s * b[2] + r * d[2], i = y * w + x; if (z <= depth[i]) continue; depth[i] = z;
      const n = [0, 1, 2].map((e) => u * nor[A][e] + s * nor[B][e] + r * nor[D][e]), l = Math.hypot(...n) || 1, f = Math.max(0, (n[0] * 0.62 + n[1] * 0.56 + n[2] * 0.55) / l), m = u * tone[A] + s * tone[B] + r * tone[D];
      lit[i] = f * (0.45 + 0.75 * Math.min(1, m));
    }
  }
  // Ink: the outline, whatever is dark, and hatching where it is neither.
  const wick = root.listNodes().find((n) => n.getName() === 'flame'), at = wick && world.get(wick), f = at ? view(at[12], at[13], at[14]) : null, fx = f ? f[0] * k + ox : -99, fy = f ? oy - f[1] * k : -99, tall = 0.12 * hh;
  const step = 0.03 * (y1 - y0);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    let ink = 0, r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const x = X * SS + i, y = Y * SS + j, at = y * w + x, z = depth[at]; let on = 0;
      if (z > -1e8) {
        const near = [at - 2, at + 2, at - 2 * w, at + 2 * w].map((e) => depth[e] ?? -1e9), edge = near.some((e) => z - e > step * 1.4), l = lit[at], line = (x + y) % 9;
        on = edge || l < 0.16 || (l < 0.36 && line < 5.5) || (l < 0.58 && line < 2.6) ? 1 : 0;
        ink += on; const tint = on ? [38, 24, 14] : l > 0.8 ? [236, 217, 176] : [198, 172, 124]; r += tint[0]; g += tint[1]; b += tint[2]; a += 1;
      }
      const v = (fy - y) / tall, half = v > -0.12 && v < 1 ? Math.sqrt(Math.max(0, v + 0.12)) * Math.pow(1 - v, 0.9) * 0.62 * tall : 0, u = Math.abs(x - fx);
      if (half > 0 && u < half) { const core = u < half * 0.45 && v < 0.6; if (z > -1e8) { r -= on ? 38 : 0; a -= 1; if (!on) { const t = lit[at] > 0.8 ? [236, 217, 176] : [198, 172, 124]; r -= t[0]; g -= t[1]; b -= t[2]; } else { g -= 24; b -= 14; } } const t = core ? [255, 226, 150] : [214, 92, 30]; r += t[0]; g += t[1]; b += t[2]; a += 1; }
    }
    const o = (Y * W + X) * 4; if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = (a / (SS * SS)) * 255; }
  }
  return out;
}

const all = Buffer.alloc(W * WHO.length * H * 4);
for (const [i, n] of WHO.entries()) { const p = await print(n); for (let y = 0; y < H; y++) p.copy(all, (y * W * WHO.length + i * W) * 4, y * W * 4, (y + 1) * W * 4); console.log(n); }
const raw = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dead-')), 'dead.rgba'); fs.writeFileSync(raw, all);
execFileSync('python3', ['-I', '-c', `from PIL import Image; import sys; Image.frombytes('RGBA', (${W * WHO.length}, ${H}), open(sys.argv[1], 'rb').read()).save(sys.argv[2], quality=88, method=6)`, raw, process.argv[2] ?? 'public/assets/icons/dead.webp']);
