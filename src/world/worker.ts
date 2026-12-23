import { buffersOf, generate } from './gen.ts';
import type { FromWorker, ToWorker } from './messages.ts';
import { NavCore } from './navcore.ts';

/** Level generation, paths and the flow field, away from the frame. */
let core: NavCore | null = null;
const send = (m: FromWorker, move: ArrayBufferLike[]) => (self as unknown as Worker).postMessage(m, move as Transferable[]);

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  switch (m.t) {
    case 'generate':
      try {
        const d = generate(m.seed, m.area, m.job);
        send({ t: 'dungeon', id: m.id, d }, buffersOf(d));
      } catch (err) { send({ t: 'error', id: m.id, message: String(err) }, []); }
      break;
    case 'load': core = new NavCore(m.d); break;
    case 'gate': core?.setGate(m.index, m.open); break;
    case 'path': {
      const count = core ? core.path(m.x0, m.z0, m.x1, m.z1, m.radius) : 0;
      if (core) m.points.set(core.points);
      send({ t: 'path', run: m.run, slot: m.slot, count, points: m.points }, [m.points.buffer]);
      break;
    }
    case 'goal': {
      if (core && m.flow.length === core.flow.length) {
        // The fresh field goes out, the used one stays here for next time.
        core.flood(m.x, m.z);
        const out = core.flow; core.flow = m.flow;
        send({ t: 'flow', run: m.run, flow: out }, [out.buffer]);
      } else send({ t: 'flow', run: m.run, flow: m.flow }, [m.flow.buffer]);
      break;
    }
  }
};
