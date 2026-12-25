import { isSqueezed, unsqueeze } from './squeeze.ts';

/** Takes models apart beside the page (arrive.ts): gzip first, then what squeeze.ts guessed. */
self.onmessage = async (e: MessageEvent<{ id: number; buf: ArrayBuffer }>) => {
  const { id, buf } = e.data;
  try {
    const plain = await new Response(new Response(buf).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), out = isSqueezed(plain) ? unsqueeze(plain) : plain;
    (self as unknown as Worker).postMessage({ id, out }, [out]);
  } catch (err) { (self as unknown as Worker).postMessage({ id, bad: String(err) }); }
};
