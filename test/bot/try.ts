/** Plays one run and prints what the player was doing, for looking at one seed: node test/bot/try.ts <seed> <profile> [--standin] */
import { Health } from '../../src/game/components.ts';
import { playRun } from './play.ts';
import { loadRig } from './rig.ts';

const rig = await loadRig(process.argv.includes('--standin'));
console.log(`real: ${rig.real.join(', ') || 'none'}; stand-in: ${rig.standin.join(', ') || 'none'}`);
let was = '';
const t0 = performance.now();
const r = playRun(rig, Number(process.argv[2] ?? 1), process.argv[3] ?? 'average', (b) => {
  if (b.doing === was || process.argv.includes('--quiet')) return;
  was = b.doing; const g = b.g;
  console.log(`${g.time.toFixed(1).padStart(6)}  ${g.level.place.padEnd(8)} hp ${Health.hp[g.player]!.toFixed(0).padStart(4)}  flame ${g.ps.flame.toFixed(0).padStart(3)}  L${g.ps.level}  ${was}`);
});
console.log(JSON.stringify(r, (_k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v), 1));
console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s to play`);
