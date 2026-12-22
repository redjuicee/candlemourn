import { loadRig } from './rig.ts'; import { playRun, TRY } from './play.ts'; import { Ev } from '../../src/core/events.ts'; import { Model } from '../../src/game/components.ts';
const rig = loadRig(false, 1); TRY.cls = Number(process.argv[2] ?? 0);
for (const who of ['average', 'good']) { const c: Record<string, number> = {}; const add = (k: string) => { c[k] = (c[k] ?? 0) + 1; };
  for (const seed of [1, 2, 3]) { let r: any = null; playRun(rig, seed, who, (bot) => { const ev = bot.g.events; r ??= ev.reader(); while (r.next()) { const i = r.i, t = ev.type[i];
    if (t === Ev.Net) add('net' + ev.c[i]); if (t === Ev.Held) add('held' + ev.c[i]); if (t === Ev.Splash) add('rise'); if (t === Ev.Telegraph && ev.b[i]! >= 25 && ev.b[i]! < 32) add('show' + ev.b[i]); if (t === Ev.Hit && ev.a[i] === bot.g.player && ev.b[i]! >= 0 && Model.id[ev.b[i]!]! >= 21) add('hit' + Model.id[ev.b[i]!]);
  } }); }
  console.log(who, Object.keys(c).sort().map((k) => k + ' ' + (c[k]! / 3).toFixed(0)).join(', ')); }
