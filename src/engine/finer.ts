import type { CompressedArrayTexture, CompressedTexture, Texture, WebGPURenderer } from 'three/webgpu';
import { arrive } from './arrive.ts';
import { unpack } from './ktx.ts';

/**
 * Gives a picture that came without its finest level (files.ts, APART) that level, once the door is open. The texture stays the same object, so no
 * material has to know; on the card it is made anew at twice the size, a megabyte in one frame. So call it behind the title or while nobody
 * fights, one picture at a time. Resolves to false when the file did not come: then all stays as it was.
 *
 *   await finer(v.renderer, paint.normal, `char/${file}_normal`);
 */
export async function finer(renderer: WebGPURenderer, t: Texture, name: string, when: () => Promise<void> = async () => {}): Promise<boolean> {
  const put = await finerOf(renderer, t, name); if (!put) return false;
  await when(); put(); return true;
}
/** The first half of it: fetches and unpacks, and answers with what puts it there. `from`: when it is not one file. */
export async function finerOf(renderer: WebGPURenderer, t: Texture, name: string, from?: () => Promise<Texture>): Promise<(() => void) | null> {
  if (import.meta.env?.DEV) return null; // only the build takes them apart
  try {
    const top = (from ? await from() : await unpack(renderer, await arrive(`${import.meta.env?.BASE_URL ?? './'}assets/${name}_fine.ktx2`), name)) as CompressedTexture, base = t as CompressedTexture & Partial<CompressedArrayTexture>;
    if (top.format !== base.format || top.image.width !== base.image.width * 2) return null;
    return () => {
      const mips = [top.mipmaps![0]!, ...base.mipmaps!], { width, height } = top.image, deep = (base.image as { depth?: number }).depth;
      base.dispose(); base.mipmaps = mips; base.image = (base.isCompressedArrayTexture ? { width, height, depth: deep } : { width, height }) as never; base.needsUpdate = true; top.dispose();
    };
  } catch (e) { console.warn(`${name} did not come in full, and it stays as it is`, e); return null; }
}
