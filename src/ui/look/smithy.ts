/**
 * Has the pieces painted by a worker and puts them where they belong.
 *
 *   await forgeLook();             // once, behind the loading bar: every variable that frame.css and the HUD use
 *   hang(element, 'beam', k);      // a picture that fills an element, k device pixels for each design pixel
 *   setPiece('--hud-niche', k);    // one variable, painted again for another size
 *
 * The old picture stays until the new one is there. Without workers the page paints them itself.
 */
import type { Piece } from './pieces.ts';

interface Done { id: number; blob?: Blob; map?: ImageBitmap }
let smith: Worker | null = null, broken = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', next = 0;
const waiting = new Map<number, { name: Piece; k: number; ok: (d: Done) => void }>();

async function byHand(id: number, name: Piece, k: number): Promise<Done> {
  const c = (await import('./pieces.ts')).PIECES[name](k);
  if (!name.startsWith('--')) return { id, map: await createImageBitmap(c) };
  const blob = c instanceof HTMLCanvasElement ? await new Promise<Blob | null>((ok) => c.toBlob(ok)) : await c.convertToBlob();
  return blob ? { id, blob } : { id };
}
function paint(name: Piece, k: number): Promise<Done> {
  const id = next++;
  if (!smith && !broken) {
    try {
      smith = new Worker(new URL('./forge.worker.ts', import.meta.url), { type: 'module' });
      smith.onmessage = (e: MessageEvent<Done>) => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); w?.ok(e.data); };
      // It could not start, or fell over: what it still owes is painted here.
      smith.onerror = () => { broken = true; smith = null; for (const [n, w] of waiting) void byHand(n, w.name, w.k).then(w.ok); waiting.clear(); };
    } catch { broken = true; }
  }
  if (!smith) return byHand(id, name, k);
  return new Promise((ok) => { waiting.set(id, { name, k, ok }); smith!.postMessage({ id, name, k }); });
}

const urls = new Map<Piece, string>(), latest = new Map<Piece, number>();
export async function setPiece(name: Piece, k: number) {
  const turn = (latest.get(name) ?? 0) + 1; latest.set(name, turn);
  const { blob } = await paint(name, k); if (!blob || latest.get(name) !== turn) return;
  const url = URL.createObjectURL(blob), old = urls.get(name); urls.set(name, url);
  // Decoded before it is used, so that no frame is drawn without it.
  const image = new Image(); image.src = url; await image.decode().catch(() => {});
  document.documentElement.style.setProperty(name, `url("${url}")`); if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
}
const hung = new WeakMap<Element, number>();
export async function hang(el: HTMLElement, name: Piece, k: number) {
  const turn = (hung.get(el) ?? 0) + 1; hung.set(el, turn);
  const { map } = await paint(name, k); if (!map || hung.get(el) !== turn) return;
  const c = document.createElement('canvas'); c.width = map.width; c.height = map.height; c.getContext('bitmaprenderer')!.transferFromImageBitmap(map); el.replaceChildren(c);
}

const SHARED: readonly Piece[] = ['--lk-tablet', '--lk-plate', '--lk-key', '--lk-page', '--lk-slab', '--lk-drips', '--hud-seal', '--hud-heap', '--lk-cell0', '--lk-cell1', '--lk-cell2'];
let done: Promise<void> | null = null;
/** Never rejects. The door's own pieces come first. */
export function forgeLook(): Promise<void> {
  const k = Math.min(2, Math.max(1, devicePixelRatio || 1));
  return (done ??= Promise.all(SHARED.map((n) => setPiece(n, k))).then(() => {}).catch((e: unknown) => { console.warn('The frames could not be painted', e); }));
}
