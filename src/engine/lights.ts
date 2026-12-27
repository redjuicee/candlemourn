import { DataTexture, HalfFloatType, LightsNode, Lighting, LinearFilter, NearestFilter, RGBAFormat, RGBAIntegerFormat, UnsignedByteType, UnsignedIntType, Vector2, type Light, type Scene } from 'three/webgpu';
import { Break, Fn, If, Loop, atan, float, floor, int, ivec2, max, mix, positionWorld, saturate, texture, textureLoad, uint, uniform, unpackHalf2x16, vec3 } from './tsl.ts';
import { TAU } from '../core/math.ts';
import { shine } from './shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * Many small lights with shadows, at a fixed cost per pixel.
 *
 * The camera of this game always looks down at a flat dungeon, so instead of clustering the view
 * frustum the lights are binned on the CPU into a grid of world-space tiles around the camera.
 * A fragment looks up its tile and loops over at most `lightsPerCell` lights. The same lookup works
 * at any world position, so the volumetric fog and lit particles share it, and it needs no compute
 * pass, so WebGL 2 gets the same picture.
 *
 * Every light also owns one row of a polar shadow map: the distance to the first wall for 256
 * directions, traced on the CPU through the dungeon grid. The first channel holds walls and pillars,
 * the second also holds characters; the other two are the same of the next direction, so that a
 * fragment has both sides of its own with one reading.
 *
 * A pixel reads once for its tile (eight numbers and how far each fades, in one texel of four words),
 * once for each light in it (place, reach, colour and softness in four words), and once more for the
 * shadow of a light that reaches it and that it faces.
 */
/** One less than a byte holds: 255 marks an empty place in a tile. */
export const MAX_LIGHTS = 255;
export const ANGLES = 256;
const GRID = 28;
const CELL = 2;
const MAX_PER_CELL = 8;
const NONE = 255;
/**
 * What a light is worth to a tile at the very most, its colour's three numbers added up, at which it begins to go and at which it is gone: 0.024 and 0.008, where the night itself
 * gives 0.2 to 0.7. On stone that is about one step in 255 at the tile's nearest corner, and every pixel of the tile is spared asking after it.
 */
const GONE = 0.008, GOING = 0.024;
/** Metres that a light's place is counted in, from `BEFORE` metres before the grid's corner: a grain of 2 mm. And the same for its height, from `BELOW` under the floor, and its reach. */
const ROOM = 128, BEFORE = 36, HIGH = 64, BELOW = 8, WORD = 65535;

/**
 * What lamps leave on the floor of each tile, on the average of it, and how open the place is: for the light that comes back up off the floor (around.ts). A light's share for each tile round it, `FOOT` each
 * way, is worked out when it is traced and kept.
 */
const FOOT = 13, HALF_FOOT = 6;
/** How high walls stand over whoever they shut in, for how much of the sky a place has. */
const WALLS = 2.8;

export const LightFlag = {
  /** Shadows are traced again every frame while the light is among the nearest few. */
  Dynamic: 1,
  /** Characters cast shadows from this light. */
  CharacterShadows: 2,
  /** Torch-like unsteady brightness. */
  Flicker: 4,
  /** Goes through walls. For very short flashes that need no shadow. */
  NoShadow: 8,
} as const;

const NOTHING = new Float32Array(0);
const COS = new Float32Array(ANGLES), SIN = new Float32Array(ANGLES);
for (let i = 0; i < ANGLES; i++) { const a = ((i + 0.5) / ANGLES - 0.5) * TAU; COS[i] = Math.cos(a); SIN[i] = Math.sin(a); }

export class LightGrid {
  // CPU side, one slot per light.
  readonly used = new Uint8Array(MAX_LIGHTS);
  readonly flags = new Uint8Array(MAX_LIGHTS);
  readonly x = new Float32Array(MAX_LIGHTS);
  readonly y = new Float32Array(MAX_LIGHTS);
  readonly z = new Float32Array(MAX_LIGHTS);
  readonly r = new Float32Array(MAX_LIGHTS);
  readonly g = new Float32Array(MAX_LIGHTS);
  readonly b = new Float32Array(MAX_LIGHTS);
  readonly radius = new Float32Array(MAX_LIGHTS);
  /** Brightness multiplier. Set 0 to switch a light off without freeing it. */
  readonly level = new Float32Array(MAX_LIGHTS);
  /** Square metres added to the squared distance: the larger, the wider and flatter the light close to its source. */
  readonly soft = new Float32Array(MAX_LIGHTS);
  /** The light somebody carries, and that somebody's place in `bodies`: nobody stands in their own light. */
  carried = -1;
  carrier = -1;
  /** Dims every light but the carried one: the last scene, once the great candle is out. */
  hush = 1;
  private readonly phase = new Float32Array(MAX_LIGHTS);
  private readonly dirty = new Uint8Array(MAX_LIGHTS);
  private readonly score = new Float32Array(GRID * GRID * MAX_PER_CELL);
  private top = 0;
  /** Lights placed in at least one tile last frame. */
  visible = 0;

  /** Four words a light: x and z in 65535ths of `ROOM` metres from the grid's corner; height and reach of 64; colour and softness as half floats, whose sign says whether it casts shadows. */
  private readonly data = new Uint32Array(MAX_LIGHTS * 4);
  private readonly sums = new Float32Array(4); private readonly bits = new Int32Array(this.sums.buffer);
  private readonly cells = new Uint8Array(GRID * MAX_PER_CELL * GRID * 2);
  /** Per tile: how strong the best light is that found no place in its list. */
  private readonly left = new Float32Array(GRID * GRID);
  readonly polar = new Uint8Array(ANGLES * MAX_LIGHTS * 4);
  private readonly dataTex = new DataTexture(this.data, MAX_LIGHTS, 1, RGBAIntegerFormat, UnsignedIntType);
  private readonly cellTex = new DataTexture(new Uint32Array(this.cells.buffer), GRID, GRID, RGBAIntegerFormat, UnsignedIntType);
  private readonly polarTex = new DataTexture(this.polar, ANGLES, MAX_LIGHTS, RGBAFormat, UnsignedByteType);
  private readonly origin = uniform(new Vector2());
  private readonly perCell = uniform(MAX_PER_CELL, 'int');

  // Occluders.
  private solid: Uint8Array = new Uint8Array(1);
  private solidW = 1;
  private solidH = 1;
  private pillars: Float32Array = new Float32Array(0);
  private pillarCount = 0;
  /** What stands lower than a light and is not a body: racks, tables, barrels. Its shadow is as long as a body's. */
  private props: Float32Array = new Float32Array(0);
  /** Character occluders for this frame: x, z, radius. Filled by the character renderer. */
  readonly bodies = new Float32Array(128 * 3);
  bodyCount = 0;
  dynamicBudget = 6;
  private readonly near = new Int32Array(16);
  private readonly nearD = new Float32Array(16);
  private readonly chosen = new Uint8Array(MAX_LIGHTS);
  /** How far each light's rays get before a wall or a pillar, and where it stood when they were traced. */
  private readonly rows = Array.from({ length: MAX_LIGHTS }, () => new Float32Array(ANGLES)); // alloc-ok: once
  /** The same with the props in the way as well. */
  private readonly lows = Array.from({ length: MAX_LIGHTS }, () => new Float32Array(ANGLES)); // alloc-ok: once
  private readonly tracedX = new Float32Array(MAX_LIGHTS); private readonly tracedZ = new Float32Array(MAX_LIGHTS); private readonly tracedR = new Float32Array(MAX_LIGHTS);
  private readonly rowBodies = new Float32Array(ANGLES);
  private readonly feet = new Float32Array(MAX_LIGHTS * FOOT * FOOT);
  private readonly shone = new Float32Array(GRID * GRID * 4); private readonly shoneBits = new Int32Array(this.shone.buffer);
  private readonly roomTex = new DataTexture(new Uint16Array(GRID * GRID * 4), GRID, GRID, RGBAFormat, HalfFloatType);
  /** How open each tile of the whole plan is, 0..1. */
  private open: Float32Array = new Float32Array(1).fill(1); private openW = 1; private openH = 1;

  constructor() {
    this.roomTex.minFilter = this.roomTex.magFilter = LinearFilter; this.roomTex.generateMipmaps = false; this.roomTex.needsUpdate = true;
    for (const t of [this.dataTex, this.cellTex, this.polarTex]) { t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; }
    this.cells.fill(NONE);
  }

  setPerCell(n: number) { this.perCell.value = Math.min(MAX_PER_CELL, n); }

  /** `solid` is row-major, one byte per 1 m cell, non-zero where a wall blocks light. */
  setOccluders(solid: Uint8Array, w: number, h: number, pillars: Float32Array, props: Float32Array = NOTHING) {
    this.props = props;
    this.solid = solid; this.solidW = w; this.solidH = h;
    this.pillars = pillars; this.pillarCount = pillars.length / 3;
    this.dirty.fill(1); this.survey();
  }
  /** How much of the sky one sees from the middle of each tile over the walls round it, along 16 lines: a passage has a third of what a hall has. Once a level. */
  private survey() {
    const { solid, solidW: W, solidH: H } = this, w = this.openW = Math.max(1, Math.ceil(W / CELL)), h = this.openH = Math.max(1, Math.ceil(H / CELL)), open = this.open = new Float32Array(w * h).fill(-1); // alloc-ok: once a level
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      let sum = 0, n = 0;
      // From whichever cells of the tile one can stand on.
      for (let b = 0; b < CELL; b++) for (let a = 0; a < CELL; a++) {
        const cx = x * CELL + a, cz = z * CELL + b; if (cx >= W || cz >= H || solid[cz * W + cx]) continue;
        for (let k = 0; k < ANGLES; k += ANGLES / 16) { let d = 1; while (d < 12) { const X = Math.floor(cx + 0.5 + COS[k]! * d), Z = Math.floor(cz + 0.5 + SIN[k]! * d); if (X < 0 || Z < 0 || X >= W || Z >= H) { d = 12; break; } if (solid[Z * W + X]) break; d++; } sum += (d * d) / (d * d + WALLS * WALLS); n++; }
      }
      if (n) open[z * w + x] = Math.min(1, sum / n * 1.12);
    }
    // Inside a wall it is as open as beside it, or a wall's foot would draw a dark line along the floor.
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (open[z * w + x]! < 0) { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const o = (z + b) * w + x + a; if (x + a >= 0 && x + a < w && z + b >= 0 && z + b < h && open[o]! >= 0) { s += open[o]!; n++; } } open[z * w + x] = n ? -2 - s / n : -3; }
    for (let i = 0; i < open.length; i++) if (open[i]! < 0) open[i] = Math.min(1, -2 - open[i]!);
  }
  /** What of this light reaches the floor in each tile round it, walls and pillars counted in. */
  private step(i: number) {
    const lx = this.x[i]!, lz = this.z[i]!, h = Math.max(0.6, this.y[i]!), r = this.radius[i]!, r2 = r * r, soft = this.soft[i]! + 1.2, row = this.rows[i]!, { feet } = this, shadows = !(this.flags[i]! & LightFlag.NoShadow);
    const x0 = Math.floor(lx / CELL) - HALF_FOOT, z0 = Math.floor(lz / CELL) - HALF_FOOT; let o = i * FOOT * FOOT;
    for (let z = 0; z < FOOT; z++) for (let x = 0; x < FOOT; x++, o++) {
      const dx = (x0 + x + 0.5) * CELL - lx, dz = (z0 + z + 0.5) * CELL - lz, flat = dx * dx + dz * dz, d2 = flat + h * h; feet[o] = 0; if (d2 >= r2) continue;
      let seen = 1; if (shadows && flat > 1.5) { const far = Math.sqrt(flat), a = Math.floor((Math.atan2(dz, dx) / TAU + 0.5) * ANGLES) & (ANGLES - 1); seen = Math.max(0, Math.min(1, (row[a]! - far + 1.3) / 1.2)); }
      const f = d2 / r2, fall = 1 - f * f; feet[o] = seen * fall * fall * h / Math.sqrt(d2) / (d2 + soft);
    }
  }
  /** Call after a gate opens or closes. */
  /** Marks the shadows of every light that reaches a changed spot (a gate). */
  invalidateShadows(x: number, z: number) {
    for (let i = 0; i < this.top; i++) if (Math.abs(this.x[i]! - x) < this.radius[i]! + 3 && Math.abs(this.z[i]! - z) < this.radius[i]! + 3) this.dirty[i] = 1;
  }

  /** The few lights whose shadows follow the characters this frame: the lantern and spells first, then the nearest torches. */
  private pick(focusX: number, focusZ: number) {
    const { near, nearD, chosen } = this, n = Math.min(near.length, this.dynamicBudget);
    nearD.fill(Infinity); near.fill(-1);
    for (let i = 0; i < this.top; i++) {
      const fl = this.flags[i]!;
      if (!this.used[i] || !(fl & (LightFlag.Dynamic | LightFlag.CharacterShadows)) || fl & LightFlag.NoShadow || this.level[i]! <= 0.001) continue;
      const dx = this.x[i]! - focusX, dz = this.z[i]! - focusZ, d = dx * dx + dz * dz - (fl & LightFlag.Dynamic ? 1e6 : 0);
      if (n === 0 || d >= nearD[n - 1]!) continue;
      let k = n - 1;
      while (k > 0 && nearD[k - 1]! > d) { nearD[k] = nearD[k - 1]!; near[k] = near[k - 1]!; k--; }
      nearD[k] = d; near[k] = i;
    }
    // Mark the new choice; whoever lost their place is drawn once more, without bodies.
    for (let i = 0; i < this.top; i++) if (chosen[i]) chosen[i] = 2;
    for (let k = 0; k < n; k++) if (near[k]! >= 0) chosen[near[k]!] = 1;
    for (let i = 0; i < this.top; i++) if (chosen[i] === 2) { chosen[i] = 0; this.dirty[i] = 1; }
  }

  /** Returns a light slot, or -1 when all are taken. Colours are linear and may exceed 1. */
  add(x: number, y: number, z: number, r: number, g: number, b: number, radius: number, flags = 0): number {
    for (let i = 0; i < MAX_LIGHTS; i++) {
      if (this.used[i]) continue;
      this.used[i] = 1; this.flags[i] = flags;
      this.x[i] = x; this.y[i] = y; this.z[i] = z;
      this.r[i] = r; this.g[i] = g; this.b[i] = b;
      this.radius[i] = radius; this.level[i] = 1; this.soft[i] = 0.35; this.phase[i] = (x * 12.9898 + z * 78.233) % TAU; this.dirty[i] = 1;
      if (i >= this.top) this.top = i + 1;
      return i;
    }
    return -1;
  }
  free(i: number) { if (i >= 0) { this.used[i] = 0; while (this.top > 0 && !this.used[this.top - 1]) this.top--; } }
  move(i: number, x: number, y: number, z: number) {
    if (i < 0) return;
    if (Math.abs(this.x[i]! - x) + Math.abs(this.z[i]! - z) > 0.02) this.dirty[i] = 1;
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
  }
  clear() { this.used.fill(0); this.top = 0; }

  /** Rebins the lights around the camera's focus and refreshes shadow rows. Call once per frame. */
  update(focusX: number, focusZ: number, time: number) {
    const half = (GRID * CELL) / 2;
    const ox = Math.floor((focusX - half) / CELL) * CELL, oz = Math.floor((focusZ - half) / CELL) * CELL;
    this.origin.value.set(ox, oz);
    this.cells.fill(NONE);
    this.score.fill(0); this.left.fill(0);
    const { shone, feet, open, openW, openH } = this, tx = ox / CELL, tz = oz / CELL;
    for (let z = 0, o = 0; z < GRID; z++) for (let x = 0; x < GRID; x++, o += 4) { const X = tx + x, Z = tz + z; shone[o] = shone[o + 1] = shone[o + 2] = 0; shone[o + 3] = X >= 0 && Z >= 0 && X < openW && Z < openH ? open[Z * openW + X]! : 1; }
    const { data, cells, score, left } = this;
    const per = this.perCell.value as number;
    this.pick(focusX, focusZ);
    this.visible = 0;
    for (let i = 0; i < this.top; i++) {
      if (!this.used[i]) continue;
      const lx = this.x[i]!, lz = this.z[i]!, rad = this.radius[i]!;
      let lum = this.level[i]! * (i === this.carried ? 0.4 + 0.6 * this.hush : this.hush);
      const fl = this.flags[i]!;
      if (fl & LightFlag.Flicker) {
        const p = this.phase[i]!;
        lum *= 0.86 + 0.09 * Math.sin(time * 9.1 + p) + 0.07 * Math.sin(time * 17.3 + p * 2.7) + 0.05 * Math.sin(time * 31.7 + p * 5.1);
      }
      if (lum <= 0.001 || lx + rad < ox || lz + rad < oz || lx - rad > ox + GRID * CELL || lz - rad > oz + GRID * CELL) continue;
      this.visible++;
      // Written out here and not in functions, whose fractions would each be an object on the heap.
      const o = i * 4, { sums, bits } = this;
      sums[0] = this.r[i]! * lum; sums[1] = this.g[i]! * lum; sums[2] = this.b[i]! * lum; sums[3] = fl & LightFlag.NoShadow ? -this.soft[i]! : this.soft[i]!; // the sign says whether it casts shadows
      data[o] = (((lx - ox + BEFORE) * (WORD / ROOM) + 0.5) & WORD) | (((lz - oz + BEFORE) * (WORD / ROOM) + 0.5) & WORD) << 16;
      data[o + 1] = ((Math.max(0, Math.min(HIGH, this.y[i]! + BELOW)) * (WORD / HIGH) + 0.5) & WORD) | ((rad * (WORD / HIGH) + 0.5) & WORD) << 16;
      for (let k = 0; k < 4; k++) { const f = bits[k]!, m = f & 0x7fffffff; bits[k] = (f >>> 16 & 0x8000) | (m < 0x38800000 ? 0 : m > 0x477fdfff ? 0x7bff : (m - 0x38000000 + 0x1000) >> 13); } // a half float's bits
      data[o + 2] = bits[0]! | bits[1]! << 16; data[o + 3] = bits[2]! | bits[3]! << 16;
      if (!(fl & LightFlag.NoShadow)) {
        const live = this.chosen[i] === 1;
        // Walls and pillars only when the light, or they, have moved; the bodies in its way each frame.
        const moved = this.dirty[i] === 1 || Math.abs(this.tracedX[i]! - lx) + Math.abs(this.tracedZ[i]! - lz) > 0.02 || this.tracedR[i] !== rad;
        if (live || this.dirty[i]) { this.trace(i, live, moved); if (moved) this.step(i); this.dirty[i] = 0; }
        const fx = Math.floor(lx / CELL) - HALF_FOOT - tx, fz = Math.floor(lz / CELL) - HALF_FOOT - tz, cr = this.r[i]! * lum, cg = this.g[i]! * lum, cb = this.b[i]! * lum, z1 = Math.min(FOOT, GRID - fz), x0 = Math.max(0, -fx), x1 = Math.min(FOOT, GRID - fx);
        for (let z = Math.max(0, -fz); z < z1; z++) for (let x = x0, f = (i * FOOT + z) * FOOT + x0, t = ((fz + z) * GRID + fx + x0) * 4; x < x1; x++, f++, t += 4) { const w = feet[f]!; shone[t] = shone[t]! + cr * w; shone[t + 1] = shone[t + 1]! + cg * w; shone[t + 2] = shone[t + 2]! + cb * w; }
      }
      const bright = (this.r[i]! + this.g[i]! + this.b[i]!) * lum;
      const x0 = Math.max(0, Math.floor((lx - rad - ox) / CELL)), x1 = Math.min(GRID - 1, Math.floor((lx + rad - ox) / CELL));
      const z0 = Math.max(0, Math.floor((lz - rad - oz) / CELL)), z1 = Math.min(GRID - 1, Math.floor((lz + rad - oz) / CELL));
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
        const nx = Math.max(ox + cx * CELL, Math.min(lx, ox + (cx + 1) * CELL)) - lx;
        const nz = Math.max(oz + cz * CELL, Math.min(lz, oz + (cz + 1) * CELL)) - lz;
        const d2 = nx * nx + nz * nz;
        if (d2 >= rad * rad) continue;
        const f = 1 - d2 / (rad * rad), s = (bright * f * f) / (d2 + 1);
        if (s <= GONE) continue;
        // Insertion into the tile's list, brightest first; the dimmest falls off the end.
        const base = (cz * GRID + cx) * MAX_PER_CELL;
        let k = per - 1;
        const least = score[base + k]!, tile = cz * GRID + cx;
        if (s <= least) { if (s > left[tile]!) left[tile] = s; continue; }
        if (least > left[tile]!) left[tile] = least;
        while (k > 0 && score[base + k - 1]! < s) { score[base + k] = score[base + k - 1]!; cells[(base + k) * 2] = cells[(base + k - 1) * 2]!; k--; }
        score[base + k] = s; cells[(base + k) * 2] = i;
      }
    }
    // Where a list is full, its weakest lights fade towards the strongest one left out, so a light
    // that loses its place was already dark there: no seams between tiles, no popping.
    for (let c = 0; c < GRID * GRID; c++) {
      const out = left[c]!;
      for (let k = 0, o = c * MAX_PER_CELL; k < per; k++, o++) {
        if (cells[o * 2] === NONE) break;
        const s = score[o]!, faint = s < GOING ? (s - GONE) * (255 / (GOING - GONE)) : 255;
        cells[o * 2 + 1] = out <= 0 ? faint : Math.min(faint, (s / out - 1) * 255);
      }
    }
    { const bits = this.shoneBits, out = this.roomTex.image.data as unknown as Uint16Array; for (let k = 0; k < bits.length; k++) { const m = bits[k]!; out[k] = m < 0x38800000 ? 0 : m > 0x477fdfff ? 0x7bff : (m - 0x38000000 + 0x1000) >> 13; } } // none of them is below nought
    this.roomTex.needsUpdate = true;
    this.dataTex.needsUpdate = true;
    this.cellTex.needsUpdate = true;
    this.polarTex.needsUpdate = true;
  }

  /** Where the light being traced stands, and how far it reaches. An array, because fractions handed to a function are boxed, and `circle` runs hundreds of times a frame. */
  private readonly from = new Float64Array(3);
  /** Narrows the rays by the `p`th circle of a list of x, z and radius. */
  private circle(list: Float32Array, p: number, out: Float32Array) {
    const lx = this.from[0]!, lz = this.from[1]!, range = this.from[2]!, x = list[p * 3]!, z = list[p * 3 + 1]!, rad = list[p * 3 + 2]!;
    const dx = x - lx, dz = z - lz, d2 = dx * dx + dz * dz;
    if (d2 > (range + rad) * (range + rad) || d2 < rad * rad * 1.2) return;
    const d = Math.sqrt(d2), half = Math.asin(Math.min(1, rad / d));
    const mid = (Math.atan2(dz, dx) / TAU + 0.5) * ANGLES, span = (half / TAU) * ANGLES;
    for (let a = Math.floor(mid - span); a <= Math.ceil(mid + span); a++) {
      const i = ((a % ANGLES) + ANGLES) % ANGLES;
      const along = COS[i]! * dx + SIN[i]! * dz, off2 = d2 - along * along;
      if (along <= 0 || off2 >= rad * rad) continue;
      const hit = along - Math.sqrt(rad * rad - off2) * 0.3;
      if (hit < out[i]!) out[i] = hit;
    }
  }

  /** Traces one light's 256 rays through the wall grid, then narrows them by pillars and characters. */
  private trace(i: number, bodies: boolean, walls: boolean) {
    const range = this.radius[i]!, { rowBodies } = this, row = this.rows[i]!;
    this.from[0] = this.x[i]!; this.from[1] = this.z[i]!; this.from[2] = range;
    if (walls) { this.wallsFrom(i, row); this.tracedX[i] = this.x[i]!; this.tracedZ[i] = this.z[i]!; this.tracedR[i] = range; const low = this.lows[i]!; low.set(row); for (let p = 0; p < this.props.length; p += 3) this.circle(this.props, p / 3, low); }
    rowBodies.set(this.lows[i]!);
    if (bodies && this.flags[i]! & LightFlag.CharacterShadows) for (let p = 0; p < this.bodyCount; p++) if (i !== this.carried || p !== this.carrier) this.circle(this.bodies, p, rowBodies);
    const o = i * ANGLES * 4, k = 255 / range, { polar } = this;
    for (let a = 0, p = o + (ANGLES - 1) * 4; a < ANGLES; p = o + a * 4, a++) { const at = o + a * 4; polar[at] = polar[p + 2] = Math.min(255, row[a]! * k); polar[at + 1] = polar[p + 3] = Math.min(255, rowBodies[a]! * k); }
  }
  private wallsFrom(i: number, row: Float32Array) {
    const lx = this.x[i]!, lz = this.z[i]!, range = this.radius[i]!, { solid, solidW: W, solidH: H } = this;
    const cx0 = Math.floor(lx), cz0 = Math.floor(lz);
    for (let a = 0; a < ANGLES; a++) {
      const dx = COS[a]!, dz = SIN[a]!;
      let cx = cx0, cz = cz0, t = 0;
      const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
      const ix = Math.abs(dx) < 1e-6 ? 1e9 : Math.abs(1 / dx), iz = Math.abs(dz) < 1e-6 ? 1e9 : Math.abs(1 / dz);
      let tx = (dx > 0 ? cx + 1 - lx : lx - cx) * ix, tz = (dz > 0 ? cz + 1 - lz : lz - cz) * iz;
      let hit = range;
      while (t < range) {
        if (tx < tz) { t = tx; tx += ix; cx += sx; } else { t = tz; tz += iz; cz += sz; }
        if (cx < 0 || cz < 0 || cx >= W || cz >= H) break;
        if (solid[cz * W + cx]) { hit = Math.min(range, t); break; }
      }
      row[a] = hit;
    }
    for (let p = 0; p < this.pillarCount; p++) this.circle(this.pillars, p, row);
  }

  /** What the lamps leave on the floor round `pos`, and in the fourth number how open it is there: one reading, blended from tile to tile. */
  room(pos: N): N { return (texture(this.roomTex, (pos as N).xz.sub(this.origin).div(GRID * CELL)) as N).level(0); }

  /**
   * Shader side: visits each light that reaches `pos`. `visit` receives the vector to the light and
   * its colour, already attenuated and shadowed.
   */
  forEach(pos: N, options: { characters?: boolean; limit?: number; minDistance?: number; /** One ray of the shadow map instead of two and what lies between them. */ coarse?: boolean; /** Whether a light in this direction can do anything here: asked before its shadow is. */ facing?: (toLight: N) => N }, visit: (toLight: N, radiance: N) => void) {
    const from: N = (pos as N).xz.sub(this.origin).toVar(), cell: N = floor(from.div(CELL)).toVar();
    const inside: N = cell.x.greaterThanEqual(0).and(cell.y.greaterThanEqual(0)).and(cell.x.lessThan(GRID)).and(cell.y.lessThan(GRID));
    const limit: N = options.limit === undefined ? this.perCell : int(options.limit);
    If(inside, () => {
      // Two lights to a word, the first in the lower half: which, and how far it fades towards one that found no place.
      const list: N = (textureLoad(this.cellTex, ivec2(cell)) as N).toVar();
      Loop({ start: int(0), end: limit, type: 'int', condition: '<' }, ({ i }: N) => {
        const entry: N = list.element(i.shiftRight(int(1))).shiftRight(uint(i.bitAnd(int(1)).mul(16))).bitAnd(uint(0xffff)).toVar();
        const id: N = entry.bitAnd(uint(0xff)).toInt().toVar();
        If(id.equal(NONE), () => { Break(); });
        const A: N = (textureLoad(this.dataTex, ivec2(id, 0)) as N).toVar();
        const lower = (w: N): N => float(w.bitAnd(uint(0xffff))), upper = (w: N): N => float(w.shiftRight(uint(16)));
        const flat: N = vec3(lower(A.x), lower(A.y), upper(A.x)).mul(vec3(ROOM / WORD, HIGH / WORD, ROOM / WORD)).sub(vec3(BEFORE, BELOW, BEFORE));
        const toLight: N = flat.sub(vec3(from.x, pos.y, from.y)).toVar();
        const d2: N = toLight.dot(toLight).toVar(), reach: N = upper(A.y).mul(HIGH / WORD).toVar(), r2: N = reach.mul(reach).toVar();
        If(options.facing ? d2.lessThan(r2).and(options.facing(toLight)) : d2.lessThan(r2), () => {
          const rg: N = unpackHalf2x16(A.z), bs: N = unpackHalf2x16(A.w).toVar();
          const f: N = d2.div(r2).toVar(); // shader-ok: more than d2
          const fall: N = saturate(f.mul(f).oneMinus());
          const soft: N = options.minDistance === undefined ? bs.y.abs() : max(bs.y.abs(), options.minDistance);
          const lit: N = this.shadow(id, toLight, reach, bs.y, options.characters === true, options.coarse === true).toVar();
          If(lit.greaterThan(0), () => { visit(toLight, vec3(rg, bs.x).mul(fall.mul(fall).mul(float(entry.shiftRight(uint(8))).mul(1 / 255)).mul(lit).div(d2.add(soft).max(1e-4))).toVar()); });
        });
      });
    });
  }

  private shadow(id: N, toLight: N, radius: N, enabled: N, characters: boolean, coarse: boolean): N {
    return Fn(() => {
      const out: N = float(1).toVar();
      If(enabled.greaterThan(0), () => {
        const v: N = toLight.xz.negate().toVar();
        const dist: N = max(v.length(), 0.02).toVar();
        const safeX: N = v.x.abs().lessThan(1e-4).select(float(1e-4), v.x);
        const turnPos: N = (atan(v.y, safeX) as N).div(TAU).add(0.5).mul(ANGLES).sub(0.5).toVar();
        const edge: N = float(1).div(dist.mul(0.09).add(0.12)).toVar(), past = (s: N): N => saturate(s.add(0.3).sub(dist).mul(edge).add(0.5)); // shader-ok: at least 0.12
        const row = (at: N): N => (textureLoad(this.polarTex, ivec2(int(at).add(ANGLES).mod(ANGLES), id)) as N).mul(radius);
        if (coarse) { out.assign(past(row(floor(turnPos.add(0.5))).r)); return; }
        const base: N = floor(turnPos).toVar(), s: N = row(base).toVar(), k: N = turnPos.sub(base).toVar();
        out.assign(mix(past(s.r), past(s.b), k));
        if (characters) {
          // The light hangs above heads, so a body's shadow is short: it lets go of the floor behind it.
          const body = (s: N): N => max(past(s), saturate(dist.sub(s).mul(0.34)).mul(0.9).add(0.1));
          out.mulAssign(mix(body(s.g), body(s.a), k));
        }
      });
      return out;
    })();
  }

  /**
   * Diffuse light arriving at a point, for fog and particles. In the haze this is asked twelve times for every other pixel, more often than the
   * floor asks. The edge of a shadow in the air is blurred twice afterwards, so the nearest ray will do: 6 m off, the rays are 15 cm apart and the edge 66 cm wide.
   */
  irradianceAt(pos: N, limit: number): N {
    return Fn(() => {
      const sum: N = vec3(0).toVar();
      this.forEach(pos, { limit, minDistance: 1.2, coarse: true }, (_l, radiance) => { sum.addAssign(radiance); });
      return sum;
    })();
  }
}

/** The renderer's lighting system: built-in lights (the key light and fill) plus the light grid. */
class GridLightsNode extends LightsNode {
  static get type() { return 'GridLightsNode'; }
  private readonly grid: LightGrid;
  private key = 0; private keyed = -1;
  constructor(grid: LightGrid) { super(); this.grid = grid; }
  /**
   * three.js asks for this in every render call and works it out anew each time, a hash over the whole
   * tree of the key light's nodes: 30 KB of garbage a frame. Our lights never change after loading.
   */
  override getCacheKey(force?: boolean, ignores?: never): number {
    const n = (this as N)._lights.length as number;
    if (n !== this.keyed) { this.keyed = n; this.key = (LightsNode.prototype as N).getCacheKey.call(this, force, ignores); }
    return this.key;
  }
  override setupLights(builder: N, lightNodes: N) {
    builder.context.reflectedLight.directDiffuse.toStack();
    builder.context.reflectedLight.directSpecular.toStack();
    (LightsNode.prototype as N).setupLights.call(this, builder, lightNodes);
    const characters = builder.material.userData.character !== true, thin: N = builder.material.userData.thin ?? null, coat: N = builder.material.userData.coat ?? null, { reflectedLight, lightingModel } = builder.context;
    (Fn(() => {
      // Thin wax and cloth: a share of what falls on the other side (thin.ts).
      const of = shine(reflectedLight, lightingModel.multiScatteringCompensation ?? null, thin === null ? null : thin.toVar(), coat === null ? null : coat.toVar());
      this.grid.forEach(positionWorld, { characters, facing: of.facing }, (_l, radiance) => { of.add(radiance); });
    }, 'void') as N)();
  }
}

export class GridLighting extends Lighting {
  private readonly grid: LightGrid;
  /** For the full-screen passes, which have no lights. three.js keeps one of its own for them and hashes it anew for each. */
  private readonly none: LightsNode;
  constructor(grid: LightGrid) { super(); this.grid = grid; this.none = new GridLightsNode(grid); }
  override createNode(lights: Light[] = []) { return new GridLightsNode(this.grid).setLights(lights) as unknown as ReturnType<Lighting['createNode']>; }
  override getNode(scene: Scene) { return scene.isScene || (scene as N).isGroup ? super.getNode(scene) : (this.none as ReturnType<Lighting['getNode']>); }
}
