import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Matrix4, Mesh, Vector3, type Object3D } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ForPlayer, arrive } from './arrive.ts';
import { lighten } from './cheap.ts';
import { kitFiles, MENDED_KIT } from './files.ts';
import { MENDED_PIECES } from '../world/kit.ts';
import { FLAG } from '../world/paving.ts';
import { snug } from './snug.ts';
import { AreaId } from '../game/ids.ts';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export interface KitPiece { geometry: BufferGeometry; /** wick positions, x y z each */ flames: number[]; triangles: number }
const [SLAB, BRICK, TRIM, ROUGH, WAX, IRON, WOOD, BONE] = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** The rim of a square of snow looks straight up and is one shade all round, so that where two of them meet the light finds no line. */
function level(g: BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), rim: number[] = []; g.computeBoundingBox(); const b = g.boundingBox!, near = (b.max.x - b.min.x) * 0.004;
  for (let i = 0; i < p.count; i++) if (p.getX(i) - b.min.x < near || b.max.x - p.getX(i) < near || p.getZ(i) - b.min.z < near || b.max.z - p.getZ(i) < near) { n.setXYZ(i, 0, 1, 0); rim.push(i); }
  for (let k = 0; k < c.itemSize; k++) { let all = 0; for (const i of rim) all += c.getComponent(i, k); for (const i of rim) c.setComponent(i, k, all / Math.max(1, rim.length)); }
}

/** Reads tonight's kit: what every place has (lamps, chests, benches, the Late House), then the place's own, and what has been bought for the house when there is any of it. Pieces it lacks (or all of them, when the file is missing) become plain boxes of about the right size. What has been bought is the one thing a night can begin without: whatever of it does not arrive is not there this evening. */
export async function loadKit(light: boolean, area: number, mended = false): Promise<(name: string) => KitPiece> {
  const pieces = new Map<string, KitPiece>();
  // A place's own file may have a better one of something that every place has: it comes after, whichever was read first.
  const sets = await Promise.all([...kitFiles(area), ...(mended ? [MENDED_KIT] : [])].map(async (f) => { const m = new Map<string, KitPiece>(); if (f === MENDED_KIT) await read(m, f, light).catch((e: unknown) => { console.warn('What was bought for the house did not arrive', e); }); else await read(m, f, light); return m; }));
  if (area === AreaId.Abbey) for (const [name, p] of sets[0]!) if (!INDOORS.test(name)) restone(p.geometry);
  for (const m of sets) for (const [name, p] of m) { snug(p.geometry, INDOORS.test(name) || OURS.test(name)); pieces.set(name, p); }
  return (name) => { let p = pieces.get(name); if (!p) { p = bought.has(name) ? { geometry: nothing(), flames: [], triangles: 12 } : fallback(name); pieces.set(name, p); } return p; };
}
/** Too flat or too small to throw a shadow anybody would miss. */
export const STILL = /^(floor|tread|candles|drip|shoes|bones|door_light|house|rug|beam|kettle|coat_pegs|notice_board|bundle|hanging_lamp|deck|cobble|shingle|bed|kerb|boy_cap|oars|hatch|reeds|wall_lantern|quay_rope|net_floats|stubble|track|thresh|poppies|grass_tuft|wall_lamp|plates|cider|straw_hat|straw_heap|grain_heap|board|sett|stage|hopscotch|quay_rail|pegs|school_cap|slate_pile|dinner|dog_dish|rest_mat|rushes|landing_stage|far_|hook_lamp|mitten_line|snowbed|lane_|yard_|ice_|brook|snow_lip|snow_heap|snowfield|last_lamp|eave_lamp|broom|far_cottage|litter|stubs|moulds|rope|bucket|hoop|cap_wax)/;
/** The rest of what tools/art/kit_home.py makes. */
const OURS = /^(table_laid|stool|rug|coat_pegs|dress_form|hanging_lamp)$/;
/** What is of the Late House and keeps its own stone. */
const INDOORS = /^(house|inn_|hearth|door_|armchair|counter|shelf|cupboard|dipping|kettle|firewood|bundle|notice)/;
/** What every place has is built of the first eight layers. In the abbey its stone is cut from the abbey's own (tools/art/masonry.py), so that a doorway belongs to the wall it stands in. */
function restone(g: BufferGeometry) {
  const extra = g.getAttribute('uv1') as BufferAttribute | undefined; if (!extra) return;
  for (let i = 0; i < extra.count; i++) { const l = extra.getX(i); if (l === BRICK || l === TRIM || l === ROUGH) extra.setX(i, FLAG); }
}
const bought: ReadonlySet<string> = new Set(MENDED_PIECES), nothing = () => finish(new BoxGeometry(0.001, 0.001, 0.001).translate(0, -0.2, 0), WOOD);
async function read(pieces: Map<string, KitPiece>, file: string, light: boolean) {
  const mine: (KitPiece & { name: string })[] = [];
  try {
    const buf = await arrive(`./assets/${file}.glb`);
    if (buf && buf.byteLength > 20 && new DataView(buf).getUint32(0, true) === 0x46546c67) {
      const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf, '');
      scene.updateMatrixWorld(true);
      const v = new Vector3(), inv = new Matrix4();
      scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        // A piece is a top node of the file. One with candles holds its mesh as a child, beside its flames.
        let owner: Object3D = m; while (owner.parent && owner.parent !== scene) owner = owner.parent;
        const src = m.geometry, n = src.getAttribute('position').count;
        // Pieces may be laid out side by side in the file: use the geometry in the piece's own space.
        const read = (key: string, size: number, fill: number) => { const a = src.getAttribute(key), out = new Float32Array(n * size).fill(fill); if (a) for (let i = 0; i < n; i++) for (let k = 0; k < Math.min(size, a.itemSize); k++) out[i * size + k] = a.getComponent(i, k); return new BufferAttribute(out, size); };
        const g = new BufferGeometry();
        for (const [k, s, f] of [['position', 3, 0], ['normal', 3, 0], ['uv', 2, 0], ['uv1', 2, 0], ['color', 4, 1]] as const) g.setAttribute(k, read(k, s, f));
        if (src.index) g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(src.index.array) : new Uint16Array(src.index.array), 1));
        // Quantised files carry their scale on the node; keep it, drop only the layout offset of the piece.
        const local = new Matrix4().copy(m.matrixWorld), root = new Vector3().setFromMatrixPosition(owner === m ? m.matrixWorld : owner.matrixWorld);
        const quantised = src.getAttribute('position').normalized;
        if (quantised || owner !== m) g.applyMatrix4(owner === m ? local : inv.copy(owner.matrixWorld).invert().multiply(local));
        if (/^snow(bed|field)/.test(owner.name)) level(g);
        const flames: number[] = [];
        const holder = owner === m ? m : owner;
        holder.traverse((c) => { if (/^flame/i.test(c.name)) { c.getWorldPosition(v); if (owner !== m) v.sub(root); flames.push(v.x, v.y, v.z); } });
        const piece = { name: owner.name, geometry: g, flames, triangles: (g.index?.count ?? n) / 3 };
        mine.push(piece); pieces.set(owner.name, piece);
      });
      for (const p of mine) if (light || !STILL.test(p.name)) await lighten(p.geometry, light); // the lighter triangles are for shadows, and these throw none
    }
  } catch (e) { if (e instanceof ForPlayer) throw e; console.warn(`${file}.glb could not be read, using boxes`, e); }
}

/** Box-projected UVs (1 unit = 2 m), one texture layer, simple baked occlusion near the floor. */
function finish(g: BufferGeometry, layer: number, glow = 0, waxMask = 0): BufferGeometry {
  const p = g.getAttribute('position'), nr = g.getAttribute('normal'), n = p.count, uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) { uv[i * 2] = x / 2; uv[i * 2 + 1] = z / 2; } else if (ax > az) { uv[i * 2] = z / 2; uv[i * 2 + 1] = y / 2; } else { uv[i * 2] = x / 2; uv[i * 2 + 1] = y / 2; }
    uv1[i * 2] = layer; uv1[i * 2 + 1] = glow;
    col[i * 4] = Math.min(1, 0.55 + Math.max(0, y) * 0.35); col[i * 4 + 1] = 0; col[i * 4 + 2] = waxMask; col[i * 4 + 3] = 0.5;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', p); out.setAttribute('normal', nr); out.setAttribute('uv', new BufferAttribute(uv, 2)); out.setAttribute('uv1', new BufferAttribute(uv1, 2)); out.setAttribute('color', new BufferAttribute(col, 4)); out.setIndex(g.index);
  return out;
}
function join(parts: BufferGeometry[]): BufferGeometry {
  const out = new BufferGeometry(), idx: number[] = [];
  let base = 0;
  for (const g of parts) { for (let i = 0; i < g.index!.count; i++) idx.push(g.index!.getX(i) + base); base += g.getAttribute('position').count; }
  for (const k of ['position', 'normal', 'uv', 'uv1', 'color']) { const s = parts[0]!.getAttribute(k).itemSize; out.setAttribute(k, new BufferAttribute(new Float32Array(parts.flatMap((g) => Array.from(g.getAttribute(k).array))), s)); }
  out.setIndex(idx);
  return out;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, layer: number, glow = 0, wax = 0) => finish(new BoxGeometry(w, h, d, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), 1).translate(x, y, z), layer, glow, wax);
const cyl = (r0: number, r1: number, h: number, y: number, layer: number, sides = 12, glow = 0) => finish(new CylinderGeometry(r1, r0, h, sides, Math.max(1, Math.round(h))).translate(0, y + h / 2, 0), layer, glow);

/** Stand-ins for the Late House. Things that lean on a wall have their back at z = 0. */
function house(name: string): { parts: BufferGeometry[]; flames: number[] } | null {
  const legs = (w: number, d: number, h: number, z = 0) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.07, h, 0.07, a! * w, h / 2, z + b! * d, WOOD));
  const only = (...parts: BufferGeometry[]) => ({ parts, flames: [] as number[] });
  const wall = (h: number) => [box(2, h, 0.3, 0, h / 2, -0.15, BONE), box(2, 0.9, 0.06, 0, 0.45, 0.02, WOOD), box(0.16, h, 0.12, -1, h / 2, 0.03, WOOD), box(0.16, h, 0.12, 1, h / 2, 0.03, WOOD)];
  switch (name) {
    case 'door_frame': return only(box(0.16, 2.4, 0.22, -0.57, 1.2, 0, WOOD), box(0.16, 2.4, 0.22, 0.57, 1.2, 0, WOOD), box(1.42, 0.18, 0.26, 0, 2.36, 0, WOOD), box(1.3, 0.06, 0.3, 0, 0.03, 0, WOOD));
    case 'door_light': return only(finish(new BoxGeometry(0.98, 2.2, 0.03, 1, 1, 1).translate(0, 1.16, -0.02), BONE, 1.6));
    case 'house_floor': return only(...[-0.75, -0.25, 0.25, 0.75].map((x) => box(0.485, 0.1, 2, x, -0.05, 0, WOOD)));
    case 'house_wall': return only(...wall(3.2));
    case 'house_wall_window': return only(...wall(3.2), box(1.0, 1.2, 0.04, 0, 1.75, 0.02, IRON), box(1.16, 0.1, 0.16, 0, 1.12, 0.06, WOOD), box(1.16, 0.1, 0.12, 0, 2.38, 0.05, WOOD), box(0.06, 1.2, 0.08, 0, 1.75, 0.05, WOOD));
    case 'house_corner': return only(box(0.34, 3.4, 0.34, 0, 1.7, 0, WOOD));
    case 'house_wall_low': return only(box(2, 0.8, 0.24, 0, 0.4, -0.12, BONE), box(2, 0.08, 0.32, 0, 0.84, -0.12, WOOD));
    case 'house_door': return only(box(2, 3.2, 0.3, 0, 1.6, -0.25, BONE), box(1.1, 2.15, 0.1, 0, 1.08, -0.04, WOOD), box(0.16, 2.35, 0.2, -0.63, 1.17, 0, WOOD), box(0.16, 2.35, 0.2, 0.63, 1.17, 0, WOOD), box(1.46, 0.18, 0.22, 0, 2.3, 0, WOOD));
    case 'hearth': return { parts: [box(0.5, 1.5, 0.8, -1.05, 0.75, 0.4, ROUGH), box(0.5, 1.5, 0.8, 1.05, 0.75, 0.4, ROUGH), box(2.7, 0.22, 0.95, 0, 1.6, 0.45, WOOD), box(1.8, 1.7, 0.6, 0, 2.5, 0.3, ROUGH), box(2.6, 0.1, 1.2, 0, 0.05, 0.6, SLAB), box(1.6, 1.5, 0.1, 0, 0.75, 0.06, IRON), box(0.9, 0.16, 0.2, 0, 0.18, 0.45, WOOD, 0.7), box(0.7, 0.14, 0.18, 0.05, 0.3, 0.4, WOOD, 0.9)], flames: [0, 0.36, 0.45, -0.3, 0.3, 0.42, 0.32, 0.32, 0.4] };
    case 'armchair': return only(box(0.8, 0.42, 0.7, 0, 0.21, 0, BONE), box(0.8, 0.8, 0.16, 0, 0.8, -0.33, BONE), box(0.14, 0.3, 0.66, -0.38, 0.55, 0, BONE), box(0.14, 0.3, 0.66, 0.38, 0.55, 0, BONE));
    case 'counter': return only(box(1.9, 0.84, 0.5, 0, 0.42, 0, WOOD), box(2.05, 0.08, 0.66, 0, 0.9, 0, WOOD));
    case 'shelf_clothes': return only(...[0.3, 1, 1.7, 2.2].map((y) => box(2, 0.05, 0.42, 0, y, 0.22, WOOD)), box(0.06, 2.3, 0.44, -1, 1.15, 0.22, WOOD), box(0.06, 2.3, 0.44, 1, 1.15, 0.22, WOOD), ...[-0.6, 0, 0.6].map((x) => box(0.45, 0.22, 0.34, x, 1.14, 0.22, BONE)), ...[-0.4, 0.4].map((x) => box(0.5, 0.26, 0.34, x, 0.46, 0.22, BONE)));
    case 'shelf_things': return only(...[0.5, 1.1, 1.7, 2.2].map((y) => box(2, 0.05, 0.36, 0, y, 0.2, WOOD)), box(0.06, 2.3, 0.4, -1, 1.15, 0.2, WOOD), box(0.06, 2.3, 0.4, 1, 1.15, 0.2, WOOD), ...[-0.7, -0.3, 0.1, 0.5].map((x) => box(0.16, 0.2, 0.16, x, 1.22, 0.2, IRON)), ...[-0.5, 0.3].map((x) => box(0.3, 0.16, 0.2, x, 0.62, 0.2, WOOD)));
    case 'dipping_pot': return { parts: [cyl(0.42, 0.55, 0.62, 0.18, IRON, 14), cyl(0.5, 0.5, 0.04, 0.76, WAX, 14, 0.7), cyl(0.5, 0.42, 0.16, 0, ROUGH, 10, 0.3)], flames: [0.5, 0.14, 0.2] };
    case 'cupboard': return only(box(1.4, 2.1, 0.55, 0, 1.05, 0.29, WOOD), box(1.5, 0.1, 0.62, 0, 2.15, 0.31, WOOD), box(0.04, 1.7, 0.58, 0, 1.1, 0.3, IRON));
    case 'table_laid': return only(box(1.9, 0.07, 0.9, 0, 0.77, 0, WOOD), ...legs(0.8, 0.35, 0.75), ...[-0.55, 0, 0.55].flatMap((x) => [box(0.24, 0.03, 0.24, x, 0.82, 0.22, BONE), box(0.24, 0.03, 0.24, x, 0.82, -0.22, BONE)]));
    case 'stool': return only(cyl(0.2, 0.2, 0.06, 0.42, WOOD, 10), ...legs(0.1, 0.1, 0.42));
    case 'rug': return only(box(3, 0.02, 2, 0, 0.012, 0, BONE));
    case 'beam': return only(box(6, 0.24, 0.22, 0, 3.4, 0, WOOD));
    case 'hanging_lamp': return { parts: [box(0.02, 1, 0.02, 0, 2.9, 0, IRON), box(0.2, 0.03, 0.2, 0, 2.2, 0, IRON), box(0.22, 0.05, 0.22, 0, 2.46, 0, IRON), cyl(0.04, 0.035, 0.1, 2.2, WAX, 6)], flames: [0, 2.32, 0] };
    case 'firewood': return only(...[0, 1, 2, 3].map((i) => box(0.8, 0.13, 0.13, 0, 0.07, -0.21 + i * 0.14, WOOD)), ...[0, 1, 2].map((i) => box(0.8, 0.13, 0.13, 0, 0.2, -0.14 + i * 0.14, WOOD)), box(0.8, 0.13, 0.13, 0, 0.33, 0, WOOD));
    case 'coat_pegs': return only(box(1.1, 0.1, 0.05, 0, 1.75, 0.04, WOOD), box(0.42, 1.0, 0.14, -0.25, 1.2, 0.12, BONE), box(0.3, 0.7, 0.12, 0.3, 1.35, 0.1, IRON));
    case 'notice_board': return only(box(0.9, 0.86, 0.04, 0, 1.48, 0.04, WOOD), ...[-0.26, 0.02, 0.28].map((x) => box(0.22, 0.36, 0.02, x, 1.55, 0.07, BONE)));
    case 'kettle': return only(cyl(0.16, 0.12, 0.18, 0, IRON, 10), box(0.2, 0.03, 0.03, 0, 0.27, 0, IRON));
    case 'dress_form': return only(cyl(0.2, 0.04, 0.1, 0, WOOD, 8), cyl(0.03, 0.03, 0.8, 0.1, WOOD, 6), cyl(0.2, 0.15, 0.7, 0.85, BONE, 10));
    default: return null;
  }
}

function fallback(name: string): KitPiece {
  let parts: BufferGeometry[], flames: number[] = [];
  const is = (s: string) => name.startsWith(s);
  const set = house(name.replace(/^inn_/, ''));
  if (set) { parts = set.parts; flames = set.flames; }
  else if (is('floor')) parts = [box(1.98, 0.2, 1.98, 0, -0.1, 0, name === 'floor_grate' ? IRON : SLAB)];
  else if (is('wall_torch')) { parts = [box(0.08, 0.5, 0.08, 0, 1.85, 0.12, IRON), box(0.2, 0.08, 0.2, 0, 2.06, 0.2, IRON)]; flames = [0, 2.14, 0.2]; }
  else if (name === 'wall_low') parts = [box(2, 0.85, 0.5, 0, 0.42, -0.25, BRICK), box(2, 0.08, 0.56, 0, 0.88, -0.25, TRIM)];
  else if (is('wall')) parts = [box(2, 3.7, 0.5, 0, 1.85, -0.25, BRICK), box(2, 0.35, 0.62, 0, 0.17, -0.25, TRIM), box(2, 0.3, 0.66, 0, 3.8, -0.25, TRIM), box(0.3, 3.5, 0.2, -0.85, 1.9, 0.05, TRIM)];
  else if (name === 'corner_low') parts = [box(0.7, 0.95, 0.7, 0, 0.47, 0, TRIM)];
  else if (is('corner')) parts = [box(0.7, 4.4, 0.7, 0, 2.2, 0, TRIM)];
  else if (name === 'pillar_broken') parts = [cyl(0.55, 0.5, 0.4, 0, TRIM), cyl(0.38, 0.36, 1.7, 0.4, TRIM)];
  else if (is('pillar')) parts = [cyl(0.6, 0.52, 0.45, 0, TRIM, 8), cyl(0.36, 0.36, 4, 0.45, TRIM), cyl(0.38, 0.62, 0.55, 4.45, TRIM, 8)];
  else if (is('arch')) parts = [box(0.7, 4.4, 0.8, -2.2, 2.2, 0, TRIM), box(0.7, 4.4, 0.8, 2.2, 2.2, 0, TRIM), box(4, 0.7, 0.7, 0, 4.05, 0, TRIM)];
  else if (is('gate')) parts = [-1.75, -1.25, -0.75, -0.25, 0.25, 0.75, 1.25, 1.75].map((x) => box(0.07, 3.5, 0.07, x, 1.75, 0, IRON)).concat([box(4, 0.1, 0.1, 0, 1, 0, IRON), box(4, 0.1, 0.1, 0, 2.6, 0, IRON)]);
  else if (is('stairs')) parts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => box(4, 0.2 + i * 0.2, 0.5, 0, 0.1 + i * 0.1, 1.75 - i * 0.5, SLAB));
  else if (is('brazier')) { parts = [cyl(0.24, 0.08, 0.75, 0, IRON, 6), cyl(0.2, 0.42, 0.32, 0.75, IRON, 10), cyl(0.36, 0.34, 0.05, 1.03, ROUGH, 10, 0.9)]; flames = [0, 1.12, 0]; }
  else if (is('vigil_lamp')) { parts = [cyl(0.5, 0.4, 0.3, 0, TRIM, 8), cyl(0.1, 0.08, 1.6, 0.3, IRON, 8), cyl(0.2, 0.34, 0.3, 1.9, IRON, 8), cyl(0.12, 0.1, 0.3, 2.1, WAX, 8)]; flames = [0, 2.46, 0]; }
  else if (is('candles')) { parts = [cyl(0.42, 0.34, 0.05, 0, WAX, 10), cyl(0.07, 0.06, 0.36, 0.04, WAX, 8), finish(new CylinderGeometry(0.05, 0.06, 0.24, 8).translate(0.18, 0.16, 0.08), WAX), finish(new CylinderGeometry(0.05, 0.06, 0.16, 8).translate(-0.12, 0.12, 0.17), WAX)]; flames = [0, 0.44, 0, 0.18, 0.32, 0.08, -0.12, 0.24, 0.17]; }
  else if (is('candelabrum')) { parts = [cyl(0.25, 0.06, 0.15, 0, IRON, 8), cyl(0.035, 0.03, 1.45, 0.15, IRON, 6), box(0.7, 0.05, 0.05, 0, 1.45, 0, IRON)]; flames = [-0.33, 1.68, 0, 0, 1.78, 0, 0.33, 1.68, 0]; }
  else if (is('sarcophagus')) parts = [box(1.1, 0.75, 2.2, 0, 0.37, 0, TRIM), box(1.25, 0.2, 2.35, name.endsWith('open') ? 0.5 : 0, 0.85, 0, TRIM)];
  else if (is('great_candle')) { parts = [cyl(1.9, 1.5, 0.6, 0, WAX, 20), cyl(1.45, 1.25, 5.6, 0.6, WAX, 20), cyl(1.25, 1.0, 0.4, 6.2, WAX, 20, 0.4)]; flames = [0, 6.9, 0]; }
  else if (is('vat')) parts = [cyl(0.8, 0.95, 0.9, 0, IRON, 14), cyl(0.86, 0.86, 0.04, 0.88, WAX, 14, 0.8)];
  else if (is('bell')) parts = [finish(new ConeGeometry(0.95, 1.3, 14, 1, true).rotateX(Math.PI).translate(0, 0.65, 0), IRON), cyl(0.7, 0.72, 0.05, 1.0, WAX, 14, 0.25)];
  else if (is('chain')) parts = [box(0.05, 4, 0.05, 0, 4, 0, IRON)];
  else if (is('drip')) parts = [box(0.5, 1.6, 0.1, 0, 0.8, 0.05, WAX), box(0.2, 2.4, 0.08, 0.2, 1.2, 0.05, WAX)];
  else if (is('chest')) parts = [box(0.9, 0.5, 0.55, 0, 0.25, 0, WOOD), name.endsWith('open') ? box(0.92, 0.5, 0.12, 0, 0.7, -0.3, WOOD) : box(0.92, 0.18, 0.58, 0, 0.58, 0, IRON)];
  else if (is('rubble')) parts = [finish(new BoxGeometry(0.7, 0.4, 0.5).rotateY(0.4).translate(0, 0.18, 0), ROUGH), finish(new BoxGeometry(0.35, 0.3, 0.4).rotateY(1.1).translate(0.5, 0.13, 0.25), ROUGH), finish(new BoxGeometry(0.3, 0.2, 0.25).rotateY(2).translate(-0.45, 0.09, 0.2), ROUGH)];
  else if (is('banner')) parts = [box(0.9, 2.2, 0.03, 0, 2.6, 0.06, BONE)];
  else if (is('bones') || is('shoes')) parts = [box(0.35, 0.08, 0.1, 0, 0.04, 0, BONE), box(0.1, 0.1, 0.3, 0.2, 0.05, 0.1, BONE)];
  else if (is('barrel')) parts = [cyl(0.32, 0.32, 0.9, 0, WOOD, 12)];
  else if (is('table') || is('bench') || is('lectern') || is('mould_rack')) parts = [box(1.5, 0.08, is('bench') ? 0.35 : 0.8, 0, is('bench') ? 0.45 : 0.85, 0, WOOD), box(0.08, 0.8, 0.3, -0.6, 0.4, 0, WOOD), box(0.08, 0.8, 0.3, 0.6, 0.4, 0, WOOD)];
  else parts = [box(0.7, 0.7, 0.7, 0, 0.35, 0, WOOD)];
  const geometry = parts.length > 1 ? join(parts) : parts[0]!;
  return { geometry, flames, triangles: geometry.index!.count / 3 };
}
