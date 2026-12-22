import { Color, DataTexture, LinearFilter, RedFormat, UnsignedByteType, Vector2, Vector3 } from 'three/webgpu';
import { Fn, max, texture, uniform } from './tsl.ts';
import type { SkyHole } from '../world/types.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The key light is moonlight, and it only enters through holes in the vault. The holes are painted
 * into one texture laid over the floor plan. Looking a point up means sliding it down the light's
 * direction to the floor, so the pool on the floor, the lit edge of a wall and the shaft hanging in
 * the haze all come from the same lookup and always agree.
 */
const TEXELS = 4;
export class Sky {
  /** Unit vector towards the light. It comes from behind the scene, so shafts and edges face the camera. */
  readonly direction = uniform(new Vector3(-0.52, 1, -0.3).normalize()) as N;
  readonly color = uniform(new Color(0.55, 0.72, 1.0).multiplyScalar(5.5)) as N;
  private readonly size = uniform(new Vector2(1, 1)) as N;
  private readonly tex: DataTexture;
  private readonly side: number;

  /** `side`: the largest level edge in metres. The texture is allocated once for that. */
  constructor(side = 128) {
    this.side = side;
    const n = side * TEXELS;
    this.tex = new DataTexture(new Uint8Array(n * n), n, n, RedFormat, UnsignedByteType);
    this.tex.minFilter = this.tex.magFilter = LinearFilter;
    this.tex.needsUpdate = true;
    this.size.value.set(side, side);
  }

  paint(holes: SkyHole[]) {
    const n = this.side * TEXELS, data = this.tex.image.data as Uint8Array;
    data.fill(0);
    for (const h of holes) {
      const c = Math.cos(h.rot), s = Math.sin(h.rot), reach = Math.hypot(h.w, h.d) / 2 + 1;
      for (let tz = Math.max(0, Math.floor((h.z - reach) * TEXELS)); tz < Math.min(n, (h.z + reach) * TEXELS); tz++) {
        for (let tx = Math.max(0, Math.floor((h.x - reach) * TEXELS)); tx < Math.min(n, (h.x + reach) * TEXELS); tx++) {
          const dx = (tx + 0.5) / TEXELS - h.x, dz = (tz + 0.5) / TEXELS - h.z;
          const u = (dx * c - dz * s) / (h.w / 2), v = (dx * s + dz * c) / (h.d / 2);
          const soft = 0.3 / Math.min(h.w, h.d) * 2;
          const edge = (d: number) => Math.min(1, Math.max(0, (1 - d) / soft + 0.5));
          let k: number;
          if (h.shape === 2) k = edge(Math.hypot(u, v));
          else if (h.shape === 1) {
            // A pair of pointed lights with a bar between them.
            const lane = Math.abs(Math.abs(u) - 0.5) * 2, tip = v < -0.35 ? Math.hypot(lane, (v + 0.35) / 0.65) : Math.max(lane, Math.abs(v));
            k = edge(tip * 1.12);
          } else k = edge(Math.max(Math.abs(u), Math.abs(v)));
          if (h.shape === 3) k *= Math.abs(((dx * c - dz * s) / 0.55) % 1) > 0.32 && Math.abs(((dx * s + dz * c) / 0.55) % 1) > 0.32 ? 1 : 0.12;
          const i = tz * n + tx;
          data[i] = Math.max(data[i]!, Math.min(255, k * h.strength * 200));
        }
      }
    }
    this.tex.needsUpdate = true;
  }

  /** Share of the key light that reaches a point, before character shadows. */
  opening(pos: N): N {
    return Fn(() => {
      const L: N = this.direction, onFloor: N = pos.xz.sub(L.xz.div(max(L.y, 0.1)).mul(pos.y));
      return (texture(this.tex, onFloor.div(this.size)) as N).level(0).r.mul(1.28);
    })();
  }
  irradianceAt(pos: N): N { return this.color.mul(this.opening(pos)); }
}
