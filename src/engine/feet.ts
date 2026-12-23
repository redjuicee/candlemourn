import { DataTexture, LinearFilter, RedFormat, UnsignedByteType, Vector2 } from 'three/webgpu';
import { texture, uniform } from './tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Texels to a metre, texels along one side: 40 m round where one looks, which is wider than the picture. */
const PER = 4, SIDE = 160;

/**
 * Where bodies stand on the floor, seen from above: a small sheet that is white and has a soft dark spot under everybody. The floor
 * reads it once and lets that much less of the night's light in, so that whoever stands far from every flame stands on the ground
 * and not before it. One texture of 25 KB, no draw; what it costs does not grow with the crowd.
 */
export class Feet {
  private readonly data = new Uint8Array(SIDE * SIDE).fill(255);
  readonly tex = new DataTexture(this.data, SIDE, SIDE, RedFormat, UnsignedByteType);
  private readonly origin = uniform(new Vector2()) as N;
  private ox = 0; private oz = 0;
  /** x, height over the floor, z, how wide (metres) and how dark (0..1) the next one is. Filled in place, so that handing it over costs nothing. */
  readonly at = new Float32Array(5);

  constructor() { this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true; }

  begin(x: number, z: number) {
    // Whole texels, or every spot would crawl as the camera moves.
    this.ox = Math.round(x * PER) - SIDE / 2; this.oz = Math.round(z * PER) - SIDE / 2;
    (this.origin.value as Vector2).set(this.ox / PER, this.oz / PER);
    this.data.fill(255);
  }
  put() {
    const { at, data } = this, up = at[1]!, wide = at[3]! + Math.max(0, up) * 0.5, dark = at[4]! * (1 - Math.min(1, Math.max(0, up) / 1.6)), R = wide * PER;
    if (dark <= 0.02 || R <= 0) return;
    const x = at[0]! * PER - this.ox - 0.5, z = at[2]! * PER - this.oz - 0.5, x0 = Math.ceil(x - R), x1 = Math.floor(x + R), z0 = Math.ceil(z - R), z1 = Math.floor(z + R);
    // The outermost line stays white: it is what everything beyond the sheet reads.
    if (x0 < 1 || z0 < 1 || x1 > SIDE - 2 || z1 > SIDE - 2) return;
    const per = 1 / (R * R);
    for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) {
      const k = 1 - ((a - x) * (a - x) + (b - z) * (b - z)) * per;
      if (k > 0) { const i = b * SIDE + a; data[i] = data[i]! * (1 - dark * k * k); }
    }
  }
  end() { this.tex.needsUpdate = true; }

  /** 1 where nobody stands, less under them. */
  open(pos: N): N { return (texture(this.tex, pos.xz.sub(this.origin).div(SIDE / PER)) as N).level(0).r; } // shader-ok: a fixed size
}
