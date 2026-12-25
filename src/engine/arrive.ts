import { isSqueezed, unsqueeze } from './squeeze.ts';

/**
 * Fetches the game's big files, and knows how much of them has arrived. A file that stands still or
 * fails is asked for once more; after that loading stops with words, not with a bar that never ends.
 */
/** An error whose `message` is written for the player. Anything else goes to the console only. */
export class ForPlayer extends Error {}

/** Seconds without a single byte before a file counts as stuck. */
const STUCK = 25;
let got = 0, whole = 0;
/** Bytes that are here, and how many are known to be on their way. */
export const arrived = () => got;
export const expected = () => whole;

async function once(url: string): Promise<ArrayBuffer | null> {
  const stop = new AbortController();
  let timer = 0, size = 0, here = 0;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), STUCK * 1000) as unknown as number; };
  alive();
  try {
    // Without a signal of its own in the request, so that the page's preload of the same file is used.
    const res = await Promise.race([fetch(url), new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(new Error('stuck'))))]);
    if (!res.ok) return null;
    size = res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length')) || 0; whole += size;
    if (!res.body) return await res.arrayBuffer();
    const reader = res.body.getReader(), parts: Uint8Array[] = [];
    stop.signal.addEventListener('abort', () => { void reader.cancel().catch(() => {}); });
    for (;;) {
      alive();
      const { done, value } = await reader.read();
      if (stop.signal.aborted) throw new Error('stuck');
      if (done) break;
      parts.push(value); here += value.length; if (size) got += value.length;
    }
    if (size && here < size) throw new Error('cut short');
    const out = new Uint8Array(here);
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  } catch (e) { whole -= size; if (size) got -= here; throw e; } finally { clearTimeout(timer); }
}

/**
 * A file from the game's folder. In a built game a missing one is an error with words for the player.
 * While developing, null comes back and the caller draws a stand-in.
 */
export async function arrive(url: string): Promise<ArrayBuffer | null> {
  let buf: ArrayBuffer | null = null;
  for (let go = 0; go < 2 && !buf; go++) try { buf = await once(url); } catch (e) { console.warn(`${url} did not arrive`, e); }
  if (!buf && !import.meta.env?.DEV) throw new ForPlayer(`Part of the game did not arrive (${url.split('/').pop()}). Check your connection, then try again.`);
  return buf && unpacked(buf);
}
/** Models are packed once more when the game is built (squeeze.ts, vite.config.ts): half of their bytes. A worker takes them apart, 0.1 s for the largest. While developing they are not packed. */
async function unpacked(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (a !== 0x1f || b !== 0x8b) return buf;
  try { return await beside(buf); } catch (e) {
    console.warn('no worker for the models', e);
    const out = await new Response(new Response(buf).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return isSqueezed(out) ? unsqueeze(out) : out;
  }
}
let hand: Worker | null = null, going = 0, last = 0;
const owed = new Map<number, { ok: (b: ArrayBuffer) => void; no: (e: unknown) => void }>();
function beside(buf: ArrayBuffer): Promise<ArrayBuffer> {
  clearTimeout(going);
  if (!hand) {
    hand = new Worker(new URL('./squeeze.worker.ts', import.meta.url), { type: 'module' });
    hand.onmessage = (e: MessageEvent<{ id: number; out?: ArrayBuffer; bad?: string }>) => { const o = owed.get(e.data.id); owed.delete(e.data.id); if (e.data.out) o?.ok(e.data.out); else o?.no(e.data.bad); if (owed.size === 0) going = setTimeout(rest, 30000) as unknown as number; };
    hand.onerror = (e) => { const all = [...owed.values()]; owed.clear(); rest(); for (const o of all) o.no(e.message); };
  }
  // A copy goes there: should it fail, the page still has the file.
  return new Promise((ok, no) => { owed.set(++last, { ok, no }); hand!.postMessage({ id: last, buf }); });
}
const rest = () => { if (owed.size === 0) { hand?.terminate(); hand = null; } };
