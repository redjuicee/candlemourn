import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, type Texture, type WebGPURenderer } from 'three/webgpu';
import { arrive } from './arrive.ts';
import { unpack } from './ktx.ts';

/** What a painted body has on (docs/LOOK.md): colour and occlusion; its normal in the pose it was modelled in, and what glows; roughness, metal and how thin the wax or cloth is. */
export interface Paint { color: Texture; normal: Texture; surface: Texture }
const PARTS = ['color', 'normal', 'surface'] as const;

export async function loadPaint(renderer: WebGPURenderer, file: string, anisotropy: number): Promise<Paint> {
  const [color, normal, surface] = await Promise.all(PARTS.map(async (p) => {
    const t = await unpack(renderer, await arrive(`./assets/char/${file}_${p}.ktx2`), `${file}_${p}`);
    t.colorSpace = p === 'color' ? SRGBColorSpace : NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(4, anisotropy); t.needsUpdate = true;
    return t;
  }));
  return { color: color!, normal: normal!, surface: surface! };
}
