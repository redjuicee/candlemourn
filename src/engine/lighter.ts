import { PACK, pavingBuffers, type Paving } from '../world/paving.ts';

/** How far a corner may stray on the low tier, metres: a pixel there is 15 mm of floor. And what a turned normal, a slipped picture or another shade count against that. */
const STRAY = 0.016, MIND = 0.03;

/**
 * Fewer triangles over the same corners, for the picture of 1152x648: there most triangles of a cobble cover one to five pixels, and a card shades two for each one that is seen
 * (bench/quads.mjs). What goes first is the shoulder of a stone. The rims of the squares stay, and no corner is moved, so nothing opens and nothing rises above the floor of the rules.
 * Only for the abbey's cobbles and flags: of the Weir's setts and boards hardly any would go (4% of a picture's triangles).
 * Slow, half a second for all halls: for a worker of its own (lighter.worker.ts).
 */
export async function lighterFloors(floors: readonly Paving[]) {
  const { MeshoptSimplifier: S } = await import('meshoptimizer/simplifier'), A = 9; await S.ready;
  for (const p of floors) for (const q of p.parts) {
    const n = q.position.length / 3, at = new Float32Array(n * 3), more = new Float32Array(n * A);
    for (let i = 0; i < n; i++) {
      const o = i * A;
      for (let k = 0; k < 3; k++) { at[i * 3 + k] = (q.position[i * 3 + k]! / 32767) * PACK.reach; more[o + k] = q.normal[i * 3 + k]! / 127; more[o + 6 + k] = q.stone[i * 4 + 1 + k]! / 255; }
      for (let k = 0; k < 2; k++) more[o + 3 + k] = (q.uv[i * 2 + k]! / 65535) * PACK.uv;
      more[o + 5] = q.stone[i * 4]!; // which stuff it is: never blended
    }
    const [less] = S.simplifyWithAttributes(new Uint32Array(q.index), at, 3, more, A, [MIND, MIND, MIND, MIND, MIND, 10, MIND, MIND, MIND], null, 0, STRAY, ['ErrorAbsolute', 'LockBorder']);
    q.index = new Uint16Array(less);
  }
}

/** The same done elsewhere. Null when it could not be: the floors went there and did not come back, and the page has to lay them itself. */
export function lightened(floors: Paving[]): Promise<Paving[] | null> {
  return new Promise((ok) => {
    const w = new Worker(new URL('./lighter.worker.ts', import.meta.url), { type: 'module' }), done = (p: Paving[] | null) => { ok(p); w.terminate(); };
    w.onmessage = (e: MessageEvent<Paving[]>) => done(e.data); w.onerror = () => done(null);
    w.postMessage(floors, floors.flatMap(pavingBuffers) as Transferable[]);
  });
}
