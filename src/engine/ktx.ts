import type { Texture, WebGPURenderer } from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

/**
 * One unpacker of pictures for everybody who loads some at the same time: stone, bodies, effects. Each used to bring its own, with four workers and
 * half a megabyte of its own code to fetch and compile. It goes when nobody has asked for half a minute: what comes behind the door comes one after the other.
 */
let loader: KTX2Loader | null = null, busy = 0, going = 0;
/** A packed picture as a texture. Throws when it is none. */
export async function unpack(renderer: WebGPURenderer, buf: ArrayBuffer | null, name: string): Promise<Texture> {
  if (!buf || new Uint8Array(buf, 0, 4)[1] !== 0x4b) throw new Error(`${name} is missing`);
  clearTimeout(going); busy++;
  const k = (loader ??= new KTX2Loader().setTranscoderPath(`${import.meta.env?.BASE_URL ?? './'}basis/`).detectSupport(renderer as never));
  try { return await new Promise<Texture>((ok, bad) => (k as unknown as { parse(b: ArrayBuffer, ok: (t: Texture) => void, bad: (e: unknown) => void): void }).parse(buf, ok, bad)); }
  finally { if (--busy === 0) going = setTimeout(() => { if (busy === 0) { loader?.dispose(); loader = null; } }, 30000) as unknown as number; }
}
