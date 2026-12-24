import { noise } from './paving.ts';
import { clamp, smooth } from '../core/math.ts';
import { AreaId } from '../game/ids.ts';
import type { DungeonData } from './types.ts';

/**
 * The ground of the Round as it lies tonight, for the eye only (engine/snowground.ts): how high the snow stands where nobody has been, how the
 * ground lies under it, where there is ice and where there are setts. The rules' floor is flat, and how deep the snow is there is systems/snow.ts;
 * this says what shape it has. Made while loading, out of the plan and nothing else.
 */
export interface SnowGround {
  /** Texels along x and z, and how many go to a metre. The sheet begins MARGIN metres before the plan. */
  w: number; h: number; per: number;
  /** Four bytes: height of the snow (SNOWS), height of the ground without it (GROUND), how far in the ice one is (a half is its shore), how far on the setts. */
  form: Uint8Array;
  /** Two bytes: how open to the sky, how much earth and soot has been carried there. */
  worn: Uint8Array;
}
export const MARGIN = 14, PER = 6;
/** What a byte of height means, metres: the lowest, and from there to the highest. */
export const SNOWS = { low: -0.16, span: 0.80 } as const, GROUND = { low: -0.12, span: 0.20 } as const;
/** How deep the snow lies on a level place, and how high the ice stands. */
export const DEEP = 0.165, ICE = -0.05;
/** The wall of the last floor is a circle (world/snow.ts, ROUND). */
const ROUND = 12.75;

/** What lies in the snow and would be lost in it: how far round it somebody has cleared, metres. */
const CLEAR: readonly (readonly [RegExp, number])[] = [
  [/^(shoes|bones|dog_stone|candles_)/, 0.55], [/^(horseshoes|cabbages)$/, 1.05], [/^chest/, 0.85], [/^(brazier|vigil_lamp)$/, 1.0], [/^(anvil|crate|barrel)$/, 0.35], [/^cot_door/, 0.95], [/^sledge$/, 0.4], [/^stile$/, 0.7], [/^garden_gate$/, 0.6], [/^snow_gate$/, 0.8],
];
/** What the wind heaps it up against: half its length and half its depth. */
const STANDS: Readonly<Record<string, readonly [number, number]>> = { garden_wall: [1, 0.28], log_pile: [0.9, 0.3], post_box: [0.35, 0.25], snowman: [0.45, 0.45], cart_blocks: [1.1, 0.6], privy: [0.7, 0.7], snow_seat: [0.7, 0.3], bench: [0.8, 0.25], crate: [0.4, 0.4], barrel: [0.32, 0.32], holly: [0.6, 0.6], snow_tree: [0.2, 0.2], snow_lantern: [0.1, 0.1], finger_post: [0.12, 0.12], wash_row_a: [0, 0], wash_row_b: [0, 0] };

/** Metres to the nearest texel that is set, the usual two sweeps. */
function away(on: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h), a = 1 / PER, b = Math.SQRT2 / PER;
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : 99;
  for (let z = 0, i = 0; z < h; z++) for (let x = 0; x < w; x++, i++) { let q = d[i]!; if (x) q = Math.min(q, d[i - 1]! + a); if (z) { q = Math.min(q, d[i - w]! + a); if (x) q = Math.min(q, d[i - w - 1]! + b); if (x < w - 1) q = Math.min(q, d[i - w + 1]! + b); } d[i] = q; }
  for (let z = h - 1, i = w * h - 1; z >= 0; z--) for (let x = w - 1; x >= 0; x--, i--) { let q = d[i]!; if (x < w - 1) q = Math.min(q, d[i + 1]! + a); if (z < h - 1) { q = Math.min(q, d[i + w]! + a); if (x) q = Math.min(q, d[i + w - 1]! + b); if (x < w - 1) q = Math.min(q, d[i + w + 1]! + b); } d[i] = q; }
  return d;
}
/** Every texel the middle of those round it, `r` to each side, both ways and twice over: near enough to a bell. */
function soften(src: Float32Array<ArrayBuffer>, w: number, h: number, r: number): Float32Array {
  let a = src, b = new Float32Array(src.length); const k = 1 / (r * 2 + 1);
  for (let t = 0; t < 4; t++) {
    const along = t % 2 === 0, n = along ? w : h, m = along ? h : w, s = along ? 1 : w, o = along ? w : 1;
    for (let j = 0; j < m; j++) { let sum = 0; const at = j * o; for (let i = -r; i <= r; i++) sum += a[at + clamp(i, 0, n - 1) * s]!; for (let i = 0; i < n; i++) { b[at + i * s] = sum * k; sum += a[at + Math.min(n - 1, i + r + 1) * s]! - a[at + Math.max(0, i - r) * s]!; } }
    const c = a === src ? new Float32Array(src.length) : a; a = b; b = c;
  }
  return a;
}

export function groundOf(d: DungeonData): SnowGround {
  const w = ((d.w + MARGIN * 2) * PER + 3) & ~3, h = ((d.h + MARGIN * 2) * PER + 3) & ~3, n = w * h, P = d.pieces, house = d.home ? d.home.room + 1 : -1;
  const X = (i: number) => (i + 0.5) / PER - MARGIN, cell = (x: number, z: number) => { const a = Math.floor(x), b = Math.floor(z); return a < 0 || b < 0 || a >= d.w || b >= d.h ? 0 : d.roomOf[b * d.w + a]!; };
  const last = d.rooms.find((r) => r.place === 'lastlane'), mx = last ? last.x + last.w / 2 : -99, mz = last ? last.z + last.d / 2 : -99;

  // Which kind of floor the plan laid, two metres at a time.
  const lane = new Float32Array(n), yard = new Float32Array(n), ice = new Float32Array(n);
  for (let i = 0; i < P.count; i++) {
    const name = d.pieceNames[P.piece[i]!]!, to = /^(ice_|brook)/.test(name) ? ice : name.startsWith('yard') ? yard : name.startsWith('lane_') && name !== 'lane_arch' ? lane : null; if (!to) continue;
    const x0 = Math.round((P.x[i]! - 1 + MARGIN) * PER), z0 = Math.round((P.z[i]! - 1 + MARGIN) * PER);
    for (let b = Math.max(0, z0); b < Math.min(h, z0 + 2 * PER); b++) for (let a = Math.max(0, x0); a < Math.min(w, x0 + 2 * PER); a++) to[b * w + a] = 1;
  }
  const frozen = soften(ice, w, h, 4), setts = soften(yard, w, h, 2), trod = soften(lane, w, h, 3);
  // How far it is to a wall, and from the edge of a lane inwards: carts keep the same way from it.
  const out = new Uint8Array(n), room = new Uint8Array(n), beside = new Uint8Array(n);
  for (let z = 0, i = 0; z < h; z++) for (let x = 0; x < w; x++, i++) {
    const px = X(x), pz = X(z), c = cell(px, pz), q = Math.hypot(px - mx, pz - mz), inside = q < 14.5 && Math.abs(px - mx) < 14 ? (q < ROUND || c !== 0 && q > 13.2 ? 1 : 0) : c ? 1 : 0;
    room[i] = inside; out[i] = 1 - inside; beside[i] = lane[i]! > 0.5 || yard[i]! > 0.5 || ice[i]! > 0.5 ? 0 : 1;
  }
  const toWall = away(out, w, h), toRoom = away(room, w, h), toEdge = away(beside, w, h);

  const snow = new Float32Array(n), bare = new Float32Array(n), dirt = new Float32Array(n), open = new Float32Array(n).fill(1);
  for (let z = 0, i = 0; z < h; z++) for (let x = 0; x < w; x++, i++) {
    const px = X(x), pz = X(z), inside = room[i] === 1, wall = inside ? toWall[i]! : toRoom[i]!;
    // The wind comes over the walls from one side: long low waves across it, and what it dropped behind them.
    const u = px * 0.86 + pz * 0.51, v = pz * 0.86 - px * 0.51, long = noise(u * 0.30 + 40, v * 0.13 + 9) - 0.5, mid = noise(u * 0.85 + 7, v * 0.34 + 70) - 0.5, lump = noise(px * 1.7, pz * 1.7) - 0.5;
    let s = DEEP + long * (inside ? 0.10 : 0.30) + mid * 0.075 + lump * 0.022;
    const heaped = noise(px * 0.42 + 3, pz * 0.42 + 21);
    s += Math.exp(-wall / 0.42) * (0.10 + 0.30 * heaped * heaped) + smooth(1.6, 0.1, wall) * 0.05 * heaped;
    const m = frozen[i]!, on = smooth(0.30, 0.50, m);
    s = s * (1 - smooth(0.16, 0.50, m)) + smooth(0.10, 0.28, m) * (1 - smooth(0.30, 0.46, m)) * 0.055 + (ICE + 0.004) * on;
    // Two ruts, and what the hooves threw up between them; heaps along the edge where somebody has shovelled.
    const e = toEdge[i]! + (noise(px * 0.5, pz * 0.5) - 0.5) * 0.5, t = trod[i]!, rut = Math.max(Math.exp(-(((e - 1.12) / 0.15) ** 2)), 0) * smooth(0.3, 0.62, noise(px * 0.22 + 5, pz * 0.22 + 31) + 0.12);
    bare[i] = -0.012 + (noise(px * 1.25 + 11, pz * 1.25 + 5) - 0.5) * 0.045 * (1 - setts[i]!) - rut * 0.050 * t + Math.exp(-(((e - 1.42) / 0.12) ** 2)) * 0.018 * t;
    bare[i] = bare[i]! * (1 - on) + ICE * on - 0.004 * setts[i]!;
    snow[i] = s;
    dirt[i] = clamp(t * (0.30 + 0.75 * noise(px * 0.33 + 60, pz * 0.33)) * smooth(0.0, 0.9, e) + setts[i]! * 0.35 + rut * 0.35 * t, 0, 1);
    open[i] = 1 - 0.50 * Math.exp(-wall / 0.30) - 0.18 * Math.exp(-wall / 1.1);
  }
  // And round whatever stands in it.
  const about = (x: number, z: number, r: number, how: (i: number, px: number, pz: number) => void) => { for (let b = Math.max(0, Math.floor((z - r + MARGIN) * PER)); b < Math.min(h, (z + r + MARGIN) * PER); b++) for (let a = Math.max(0, Math.floor((x - r + MARGIN) * PER)); a < Math.min(w, (x + r + MARGIN) * PER); a++) how(b * w + a, X(a), X(b)); };
  for (let i = 0; i < P.count; i++) {
    const name = d.pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!, c = Math.cos(P.rot[i]!), s = Math.sin(P.rot[i]!), stands = STANDS[name], clear = CLEAR.find(([q]) => q.test(name)), hall = cell(x, z);
    if (hall === house || P.y[i]! > 0.4) continue;
    if (stands) about(x, z, 2.6, (k, px, pz) => {
      const dx = px - x, dz = pz - z, a = Math.max(0, Math.abs(dx * c - dz * s) - stands[0]), b = Math.max(0, Math.abs(dx * s + dz * c) - stands[1]), q = Math.hypot(a, b), lee = (dx * 0.86 + dz * 0.51) / (Math.hypot(dx, dz) + 0.2);
      snow[k] = snow[k]! + Math.exp(-q / (0.30 + 0.35 * Math.max(0, lee))) * (0.075 + 0.075 * lee) * (stands[0] > 0.15 ? 1 : 0.55); open[k] = Math.min(open[k]!, 1 - 0.42 * Math.exp(-q / 0.16));
    });
    if (clear) about(x, z, clear[1] + 0.6, (k, px, pz) => {
      const door = name.startsWith('cot_door'), dx = px - x - (door ? s * 0.5 : 0), dz = pz - z - (door ? c * 0.5 : 0), q = Math.hypot(dx, dz) + (noise(px * 2.2, pz * 2.2) - 0.5) * 0.4, on = 1 - smooth(clear[1] * 0.55, clear[1] + 0.35, q);
      snow[k] = snow[k]! * (1 - on * 0.92) + 0.012 * on; if (/^(brazier|vigil|forge)/.test(name)) dirt[k] = Math.max(dirt[k]!, on * 0.8);
    });
    if (name === 'forge') about(x, z, 4, (k, px, pz) => { const q = Math.hypot(px - x, pz - z) + (noise(px * 1.4, pz * 1.4) - 0.5) * 1.6; dirt[k] = Math.max(dirt[k]!, 1 - smooth(1.0, 3.4, q)); });
  }
  // He has been round it already, before it snowed again: from gate to gate, half filled. And somebody has crossed the fields.
  if (last) about(mx, mz, 13, (k, px, pz) => {
    const q = Math.hypot(px - mx, pz - mz), a = Math.atan2(px - mx, pz - mz), way = Math.min(Math.abs(q - 10.7 - Math.sin(a * 5) * 0.3 - Math.sin(a * 11) * 0.12), ...(d.gates5 ?? []).map((g) => { const ux = g.x - mx, uz = g.z - mz, l = Math.hypot(ux, uz) || 1, t = ((px - mx) * ux + (pz - mz) * uz) / l; return t > 9.6 ? Math.abs(((px - mx) * uz - (pz - mz) * ux) / l) : 9; }));
    snow[k] = snow[k]! - 0.085 * Math.exp(-((way / 0.26) ** 2)) * (0.75 + 0.35 * noise(px * 4, pz * 4)) + 0.022 * Math.exp(-(((way - 0.5) / 0.14) ** 2));
  });
  const H = d.home ? d.rooms[d.home.room]! : null;
  if (H) for (let z = 0, i = 0; z < h; z++) for (let x = 0; x < w; x++, i++) if (X(x) > H.x - 3 && X(x) < H.x + H.w + 3 && X(z) > H.z - 3 && X(z) < H.z + H.d + 3) snow[i] = bare[i] = -0.12;

  const form = new Uint8Array(n * 4), worn = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    form[i * 4] = clamp((snow[i]! - SNOWS.low) / SNOWS.span, 0, 1) * 255; form[i * 4 + 1] = clamp((bare[i]! - GROUND.low) / GROUND.span, 0, 1) * 255; form[i * 4 + 2] = frozen[i]! * 255; form[i * 4 + 3] = setts[i]! * 255;
    worn[i * 2] = open[i]! * 255; worn[i * 2 + 1] = dirt[i]! * 255;
  }
  return { w, h, per: PER, form, worn };
}
/** Floor pieces of the plan that this takes the place of. The stones in the brook stay. */
export const UNDER = /^(snowbed|lane_[ab]$|yard_|ice_|brook_a|snowfield|snow_lip)/;

/** Whether a plan has it: the Round itself, not a job done there. */
export const isWhite = (d: DungeonData) => d.area === AreaId.Snow && !d.job && !d.notice && d.seed !== 0;
/** On its way from the worker that lays it to whoever draws it, as the abbey's floors are (paved.ts). */
let seed = NaN, laid: SnowGround | null = null, coming: Promise<void> | null = null, came: (() => void) | null = null;
export function expectWhite(d: DungeonData) { laid = null; coming = null; seed = NaN; if (isWhite(d)) coming = new Promise((ok) => { came = ok; }); }
export function whitened(of: number, g: SnowGround | null) { seed = of; laid = g; came?.(); came = null; }
export const whiteCame = (): Promise<void> => coming ?? Promise.resolve();
/** The ground of this plan, once. */
export function takeWhite(d: DungeonData): SnowGround { const g = seed === d.seed ? laid : null; laid = null; return g ?? groundOf(d); }
