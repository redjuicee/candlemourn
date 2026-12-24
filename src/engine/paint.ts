import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, type Texture, type WebGPURenderer } from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { arrive } from './arrive.ts';

/** What a painted body has on (docs/LOOK.md): colour and occlusion; its normal in the pose it was modelled in, and what glows; roughness, metal and how thin the wax or cloth is. */
export interface Paint { color: Texture; normal: Texture; surface: Texture }
const PARTS = ['color', 'normal', 'surface'] as const;

let shared: KTX2Loader | null = null, busy = 0;
export async function loadPaint(renderer: WebGPURenderer, file: string, anisotropy: number): Promise<Paint> {
  const ktx = (shared ??= new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer as never)); busy++;
  try {
    const [color, normal, surface] = await Promise.all(PARTS.map(async (p) => {
      const buf = await arrive(`./assets/char/${file}_${p}.ktx2`);
      if (!buf || new Uint8Array(buf, 0, 4)[1] !== 0x4b) throw new Error(`${file} has no ${p}`);
      const t = await new Promise<Texture>((ok, bad) => (ktx as unknown as { parse(b: ArrayBuffer, ok: (t: Texture) => void, bad: (e: unknown) => void): void }).parse(buf, ok, bad));
      t.colorSpace = p === 'color' ? SRGBColorSpace : NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(4, anisotropy); t.needsUpdate = true;
      return t;
    }));
    return { color: color!, normal: normal!, surface: surface! };
  } finally { if (--busy === 0) { ktx.dispose(); shared = null; } }
}
