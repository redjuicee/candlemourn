import { buffersOf, generate } from './gen.ts';
import type { FromWorker, ToWorker } from './messages.ts';
import { NavCore } from './navcore.ts';
import { groundOf, isWhite } from './paving_snow.ts';
import { isPaved, paveAll, pavingBuffers } from './paving.ts';

/** Level generation, paths and the flow field, away from the frame. */
let core: NavCore | null = null;
const send = (m: FromWorker, move: ArrayBufferLike[]) => (self as unknown as Worker).postMessage(m, move as Transferable[]);

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  switch (m.t) {
    case 'generate':
      try {
        const d = generate(m.seed, m.area, m.job);
        if (isWhite(d)) {
          send({ t: 'dungeon', id: m.id, d }, []);
          let g = null; try { g = groundOf(d); } catch (e) { console.warn('the snow is laid by the page', e); }
          send({ t: 'white', seed: d.seed, g }, g ? [g.form.buffer, g.worn.buffer] : []); break;
        }
        if (!isPaved(d, m.area ?? 0)) { send({ t: 'dungeon', id: m.id, d }, buffersOf(d)); break; }
        // The page gets a copy, because the floors are laid from the same plan while it goes on. A second or two that no frame has to wait for.
        send({ t: 'dungeon', id: m.id, d }, []);
        let p = null; try { p = paveAll(d); } catch (e) { console.warn('the floor is laid by the page', e); }
        send({ t: 'paving', seed: d.seed, p }, p ? p.flatMap(pavingBuffers) : []);
      } catch (err) { send({ t: 'error', id: m.id, message: String(err) }, []); }
      break;
    case 'lighter': {
      const back = () => send({ t: 'paving', seed: m.seed, p: m.p }, m.p.flatMap(pavingBuffers));
      import('./lighter.ts').then((l) => l.lighterFloors(m.p)).catch((e) => console.warn('the floor stays as fine as it was', e)).then(back);
      break;
    }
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
