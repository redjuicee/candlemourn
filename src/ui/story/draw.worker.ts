import { PLATES, type PlateId } from './plates.ts';

/** Draws one picture at a time and sends its sheets over, the one at the back first. */
self.onmessage = (e: MessageEvent<{ id: number; plate: PlateId; k: number; words: readonly string[] }>) => {
  const { id, plate, k, words } = e.data, p = PLATES[plate](k, words), maps = p.sheets.map((s) => (s.canvas as OffscreenCanvas).transferToImageBitmap());
  (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ id, maps, depths: p.sheets.map((s) => s.depth), flames: p.flames }, maps);
};
