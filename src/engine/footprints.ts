import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { MAX_ENTITIES, type Query } from '../core/ecs.ts';
import { Corpse, Fighter, Model, Motion, Transform } from '../game/components.ts';
import type { Game } from '../game/game.ts';
import { ModelId } from '../game/ids.ts';
import { iceAt } from '../game/systems/snow.ts';

/** Texels to a metre and along a side: 32 m of ground, and what leaves it on one side comes in clean on the other. */
export const PRINTS_PER = 20, PRINTS = 800;
/** A print is a sole and a heel: half its length and width, metres, how long a step is, and how far a foot stands from the middle. */
const FOOT = [0.155, 0.062, 0.40, 0.105] as const, BIG = [0.20, 0.085, 0.52, 0.16] as const, WEB = [0.075, 0.06, 0.20, 0.06] as const;
/** Seconds until snow has filled a print, and how many slices of the sheet are taken in turn. */
const LASTS = 100, SLICES = 40;

/**
 * Where everybody has put their feet in the last minute and a half, as they put them: a sheet that goes along with the picture and repeats itself, so nothing
 * in it is ever moved. 255 is a foot's whole depth. Only for the eye: how the snow slows somebody is systems/snow.ts.
 */
export class Footprints {
  private readonly data = new Uint8Array(PRINTS * PRINTS);
  readonly tex = new DataTexture(this.data, PRINTS, PRINTS, RedFormat, UnsignedByteType);
  private readonly wasX = new Float32Array(MAX_ENTITIES); private readonly wasZ = new Float32Array(MAX_ENTITIES); private readonly left = new Uint8Array(MAX_ENTITIES); private readonly gen = new Int32Array(MAX_ENTITIES).fill(-1);
  private all: Query | null = null; private world: Game['world'] | null = null;
  private ox = 0; private oz = 0; private slice = 0; private due = 0; private changed = false;
  /** x, z, which way (sin, cos), half its length, half its width, how deep. Filled in place. */
  private readonly at = new Float32Array(7);
  constructor() { this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.wrapS = this.tex.wrapT = RepeatWrapping; this.tex.needsUpdate = true; }

  /** Presses what is in `at`: two ovals and the bridge between them. */
  private press() {
    const { at, data } = this, x = at[0]! * PRINTS_PER, z = at[1]! * PRINTS_PER, s = at[2]!, c = at[3]!, long = at[4]! * PRINTS_PER, wide = at[5]! * PRINTS_PER, deep = at[6]! * 255, R = long * 1.15 + 1;
    for (let b = Math.floor(z - R); b <= z + R; b++) for (let a = Math.floor(x - R); a <= x + R; a++) {
      const dx = a + 0.5 - x, dz = b + 0.5 - z, u = (dx * c - dz * s) / wide, v = (dx * s + dz * c) / long;
      const ball = u * u + (v - 0.36) * (v - 0.36) * 2.6, heel = u * u * 1.9 + (v + 0.62) * (v + 0.62) * 7, mid = u * u * 2.4 + v * v * 2.2, q = Math.min(ball, heel, mid);
      if (q > 1.35) continue;
      const k = q < 0.75 ? 1 : (1.35 - q) / 0.6, i = (((b % PRINTS) + PRINTS) % PRINTS) * PRINTS + (((a % PRINTS) + PRINTS) % PRINTS), to = deep * k;
      if (to > data[i]!) data[i] = to;
    }
    this.changed = true;
  }
  /** What has come in at an edge begins clean. */
  private follow(x: number, z: number) {
    const ox = Math.floor(x * PRINTS_PER) - PRINTS / 2, oz = Math.floor(z * PRINTS_PER) - PRINTS / 2, dx = ox - this.ox, dz = oz - this.oz, { data } = this;
    if (dx === 0 && dz === 0) return;
    if (Math.abs(dx) >= PRINTS || Math.abs(dz) >= PRINTS) data.fill(0);
    else {
      for (let k = 0; k < Math.abs(dx); k++) { const c = dx > 0 ? this.ox + k : this.ox - 1 - k, i = ((c % PRINTS) + PRINTS) % PRINTS; for (let r = 0; r < PRINTS; r++) data[r * PRINTS + i] = 0; }
      for (let k = 0; k < Math.abs(dz); k++) { const c = dz > 0 ? this.oz + k : this.oz - 1 - k, r = ((c % PRINTS) + PRINTS) % PRINTS; data.fill(0, r * PRINTS, (r + 1) * PRINTS); }
    }
    this.ox = ox; this.oz = oz; this.changed = true;
  }
  clear() { this.data.fill(0); this.gen.fill(-1); this.changed = true; }

  frame(g: Game, x: number, z: number, dt: number) {
    if (this.world !== g.world) { this.world = g.world; this.all = g.world.query(Transform, Motion, Fighter); this.clear(); } // alloc-ok: once for each night
    this.follow(x, z);
    const q = this.all!, { at } = this, half = PRINTS / PRINTS_PER / 2 - 0.6;
    for (let i = 0; i < q.count; i++) {
      const e = q.ids[i]!, ex = Transform.x[e]!, ez = Transform.z[e]!;
      if (Math.abs(ex - x) > half || Math.abs(ez - z) > half || Model.hidden[e] === 1) continue;
      const m = Model.id[e]!, f = m === ModelId.Goose ? WEB : Motion.radius[e]! > 0.55 ? BIG : FOOT, dx = ex - this.wasX[e]!, dz = ez - this.wasZ[e]!, l = Math.sqrt(dx * dx + dz * dz);
      if (this.gen[e] !== m || l > 2.5) { this.gen[e] = m; this.wasX[e] = ex; this.wasZ[e] = ez; continue; }
      if (l < f[2] || g.world.has(e, Corpse) || iceAt(g.dungeon, ex, ez)) continue;
      const side = this.left[e] === 1 ? 1 : -1, s = dx / l, c = dz / l; this.left[e] = side > 0 ? 0 : 1; this.wasX[e] = ex; this.wasZ[e] = ez;
      at[0] = ex + c * f[3] * side; at[1] = ez - s * f[3] * side; at[2] = s; at[3] = c; at[4] = f[0]; at[5] = f[1]; at[6] = m === ModelId.Goose ? 0.45 : 1; this.press();
    }
    // It snows into them, a slice at a time.
    this.due += dt * (SLICES * 32) / LASTS;
    while (this.due >= 1) {
      this.due -= 1; const { data } = this, n = PRINTS * PRINTS / SLICES;
      for (let i = this.slice * n, to = i + n; i < to; i++) { const v = data[i]!; if (v > 0) data[i] = v > 8 ? v - 8 : 0; }
      this.slice = (this.slice + 1) % SLICES; this.changed = true;
    }
  }
  /** Sends what has changed. Asked as often as the snow itself is drawn anew. */
  send() { if (this.changed) { this.changed = false; this.tex.needsUpdate = true; } }
  dispose() { this.tex.dispose(); }
}
