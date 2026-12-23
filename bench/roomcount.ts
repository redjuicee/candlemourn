/**
 * How many different scenes and rooms a player has seen after so many nights in one place.
 *   node bench/roomcount.ts [nights=20]
 * Seen is what stands in the plan by its name (data/vignettes*.ts), and the rooms that are only there on some nights (world/extras.ts).
 */
import { Builder } from '../src/world/build.ts';
import { generate } from '../src/world/gen.ts';
import { roomySeed } from '../src/game/data/extras.ts';

const NIGHTS = Number(process.argv[2] ?? 20), PLAYERS = 12, keep = Builder.prototype.scene;
let here = new Set<string>();
Builder.prototype.scene = function (this: Builder, ...a: Parameters<typeof keep>) { here.add(a[1].id); return keep.apply(this, a); };
for (let area = 0; area < 5; area++) {
  const after = new Array<number>(NIGHTS).fill(0); let always: Set<string> | null = null, all = new Set<string>();
  for (let who = 0; who < PLAYERS; who++) {
    const seen = new Set<string>();
    for (let n = 0; n < NIGHTS; n++) {
      here = new Set(); generate(roomySeed(1 + who * 977 + n * 31337 % 999983, n), area);
      for (const id of here) { seen.add(id); all.add(id); }
      always = always ? new Set([...always].filter((id) => here.has(id))) : new Set(here);
      after[n]! += seen.size / PLAYERS;
    }
  }
  console.log(['abbey', 'weir', 'field', 'school', 'round'][area]!.padEnd(7), `first night ${after[0]!.toFixed(1)}, third ${after[2]!.toFixed(1)}, fifth ${after[4]?.toFixed(1)}, after ${NIGHTS} ${after[NIGHTS - 1]!.toFixed(1)}; there are ${all.size}, always there ${always!.size}`);
}
