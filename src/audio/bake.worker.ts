import { jobs } from './sounds.ts';

/** Bakes every `parts`-th sound, starting at `part`, and hands each one over as soon as it is done. */
self.onmessage = (e: MessageEvent<{ sr: number; part: number; parts: number }>) => {
  const { sr, part, parts } = e.data, list = jobs(sr), out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void };
  for (let i = part; i < list.length; i += parts) {
    const b = list[i]!();
    out.postMessage(b, b.extra ? [b.data.buffer, b.extra.buffer] : [b.data.buffer]);
  }
  out.postMessage(null);
};
