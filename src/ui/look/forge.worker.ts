import { PIECES, type Piece } from './pieces.ts';

/** Paints one piece at a time. A name with two dashes goes into a style sheet and comes back as a file, the others as a picture. */
self.onmessage = (e: MessageEvent<{ id: number; name: Piece; k: number }>) => {
  const { id, name, k } = e.data, out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void }, c = PIECES[name](k) as OffscreenCanvas;
  if (name.startsWith('--')) void c.convertToBlob().then((blob) => out.postMessage({ id, blob })); else { const map = c.transferToImageBitmap(); out.postMessage({ id, map }, [map]); }
};
