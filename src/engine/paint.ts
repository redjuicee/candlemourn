import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, type Texture, type WebGPURenderer } from 'three/webgpu';
import { arrive } from './arrive.ts';
import { APART_BODIES } from './files.ts';
import { finer } from './finer.ts';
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
/** The finest level of its colour and its normals, for those who came without (files.ts, APART): behind the door, one after the other, each when `when` says that it is quiet. */
export async function finish(renderer: WebGPURenderer, file: string, p: Paint, when: () => Promise<void>): Promise<void> {
  if (!APART_BODIES.has(file)) return;
  await finer(renderer, p.color, `char/${file}_color`, when); await finer(renderer, p.normal, `char/${file}_normal`, when);
}
