import type { Paving } from '../world/paving.ts';
import { pavingBuffers } from '../world/paving.ts';
import { lighterFloors } from './lighter.ts';

self.onmessage = (e: MessageEvent<Paving[]>) => {
  const p = e.data, back = () => (self as unknown as Worker).postMessage(p, p.flatMap(pavingBuffers) as Transferable[]);
  lighterFloors(p).catch((err) => console.warn('the floor stays as fine as it was', err)).then(back);
};
