import type { CompressedTexture, Texture, WebGPURenderer } from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { arrive } from './arrive.ts';

/**
 * Gives a picture that came without its finest level (tools/splitktx.mjs --any, tools/art/hi/slim.py) that level, once the door is open. The
 * texture stays the same object, so no material has to know; on the card it is made anew at twice the size, a megabyte in one frame. So call it
 * behind the title, one picture at a time, and never in a fight. Resolves to false when the file did not come: then all stays as it was.
 *
 *   await finer(v.renderer, paint.normal, `char/${file}_normal_fine`);
 */
export async function finer(renderer: WebGPURenderer, t: Texture, file: string): Promise<boolean> {
  const ktx = new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer as never);
  try {
    const buf = await arrive(`./assets/${file}.ktx2`);
    if (!buf || new Uint8Array(buf, 0, 4)[1] !== 0x4b) return false;
    const top = await new Promise<Texture>((ok, bad) => (ktx as unknown as { parse(b: ArrayBuffer, ok: (t: Texture) => void, bad: (e: unknown) => void): void }).parse(buf, ok, bad)) as CompressedTexture, base = t as CompressedTexture;
    if (top.format !== base.format || top.image.width !== base.image.width * 2) return false;
    const mips = [top.mipmaps![0]!, ...base.mipmaps!];
    base.dispose(); base.mipmaps = mips; base.image = { width: top.image.width, height: top.image.height } as never; base.needsUpdate = true; top.dispose();
    return true;
  } catch (e) { console.warn(`${file} did not arrive, and it stays as it is`, e); return false; } finally { ktx.dispose(); }
}
