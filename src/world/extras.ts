/**
 * Puts the rooms of data/extras.ts behind a doorway of a hall, or of the way to it, when the rest of the plan is made and before its walls are.
 * Always behind a far wall, so that the camera looks into them, with 4 m of stone round them as everywhere else. The plan does not change for them,
 * and where there is no place for one there is none.
 */
import { Rng } from '../core/math.ts';
import { Extra, EXTRA_AT, EXTRA_SCENES, extrasOf, PER_PLACE, plainSeed } from '../game/data/extras.ts';
import { EXTRA_SOLIDS } from '../game/data/vignettes_extras.ts';
import type { FloorStyle, Frame, WallStyle } from './build.ts';
import { frame, wr, wx, wz } from './build.ts';
import { FLOORS } from './kit.ts';
import type { Generator } from './plan.ts';
import { Tile, type ExtraSpec } from './types.ts';

/** Half of a room, metres of doorway before it, and of stone round it. */
const HALF = 4, WAY = 4, STONE = 4;
const LOOKS: readonly (readonly [WallStyle, FloorStyle])[] = [['plain', 'plain'], ['plain', 'worn'], ['paling', 'deck'], ['mill', 'deck'], ['barn', 'thresh'], ['hedge', 'court'], ['boards', 'board'], ['boards', 'board'], ['cottages', 'smith'], ['cottages', 'smith']];

export function layExtras(gen: Generator, most: number): ExtraSpec[] {
  const has = extrasOf(gen.seed, gen.area), out: ExtraSpec[] = [];
  if (!has) return out;
  const { b } = gen, N = b.sheet, M = b.mid, rng = new Rng((Math.imul(plainSeed(gen.seed), 2654435761) ^ 0x7e4a) >>> 0), empty = (x: number, z: number) => { const c = b.at(x, z); return b.tile[c] === Tile.Void && !b.seeThrough[c]; };
  for (let k = 0; k < PER_PLACE; k++) {
    if (!(has & (1 << k))) continue;
    const kind = gen.area * PER_PLACE + k;
    let x0 = N, z0 = N, x1 = 0, z1 = 0;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (b.tile[z * N + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
    const spots: { f: Frame; cx: number; room: number; good: number }[] = [];
    for (const r of b.rooms) {
      if (r.place !== 'pouring' && r.place !== 'belfry' && r.place !== 'names') continue;
      // The far side towards -z, then the one towards -x. Rooms have even sides: a doorway is two lengths of wall.
      for (const t of [0, 1] as const) {
        const along = t ? r.d : r.w, X = r.x, Z = r.z;
        for (let u = 2; u <= along - 2; u += 2) {
          const f = frame(t ? X : X + u, t ? Z + u : Z, t);
          const cx = 0; if (fits(f, cx) && spanned(f, cx)) spots.push({ f, cx, room: r.id, good: rng.next() + (along > 12 ? 0.25 : 0) });
        }
      }
    }
    spots.sort((p, q) => q.good - p.good);
    const at = spots.find((s) => out.every((o) => Math.hypot(o.x - wx(s.f, s.cx, -WAY - HALF), o.z - wz(s.f, s.cx, -WAY - HALF)) > 30)) ?? spots[0];
    if (at) out.push(build(at.f, at.cx, at.room, kind));

    function spanned(f: Frame, cx: number) { const X = wx(f, cx, -WAY - HALF * 2) + M, Z = wz(f, cx, -WAY - HALF * 2) + M; return Math.max(x1, X + HALF) - Math.min(x0, X - (f.t ? 0 : HALF)) <= most && Math.max(z1, Z + HALF) - Math.min(z0, Z - (f.t ? HALF : 0)) <= most; }
  }
  return out;

  function fits(f: Frame, cx: number): boolean {
    for (let z = 0.5; z < 3; z++) for (let x = -1.5; x < 2; x++) if (!b.isFloor(wx(f, x, z), wz(f, x, z))) return false;
    if (!b.open(f, -2, 0, 2, 2.5)) return false;
    // Nobody passes behind the wall it is in, and nothing hangs on it there.
    for (let z = -0.5; z > -WAY; z--) for (let x = -3.5; x < 4; x++) if (!empty(wx(f, x, z), wz(f, x, z))) return false;
    for (let z = -WAY + 0.5; z > -WAY - HALF * 2 - STONE; z--) for (let x = cx - HALF - STONE + 0.5; x < cx + HALF + STONE; x++) if (!empty(wx(f, x, z), wz(f, x, z))) return false;
    for (let i = 0; i < b.piece.length; i++) {
      if (FLOORS.has(b.piece[i]!)) continue;
      const dx = b.px[i]! - f.ox, dz = b.pz[i]! - f.oz, x = f.t ? dz : dx, z = f.t ? dx : dz;
      if (Math.abs(x) < 3 && z > -WAY && z < 2.4) return false;
    }
    return !gen.inscriptions.some((q) => { const dx = q.x - f.ox, dz = q.z - f.oz, x = f.t ? dz : dx, z = f.t ? dx : dz; return Math.abs(x) < 2.6 && z > -2 && z < 2.6; });
  }
  function build(f: Frame, cx: number, hall: number, kind: number): ExtraSpec {
    const place = b.rooms[hall]!.place, zc = -WAY - HALF, [wall, floor] = LOOKS[kind]!;
    const room = b.room(f, place, cx - HALF, -WAY - HALF * 2, cx + HALF, -WAY, wall);
    b.paint(f, room, cx - HALF, -WAY - HALF * 2, cx + HALF, -WAY, floor);
    b.paint(f, room, -2, -WAY, 2, 0, floor);
    b.arch(f, 0, 0, 0);
    b.claim(f, -2, -WAY, 2, 2);
    const id = EXTRA_SCENES[kind]!;
    // Turned and not mirrored: what is on its left hand is on a wall that the camera sees.
    gen.scene(f, room, id, cx, zc, 0, { mirror: f.t === 1 });
    for (const [x, z, hx, hz, r] of EXTRA_SOLIDS[id] ?? []) b.solid(wx(f, cx + x, zc + z), wz(f, cx + x, zc + z), hx, hz, wr(f, r * Math.PI / 180));
    if (kind === Extra.Well) gen.pack(f, room, cx, zc + 1.2, { t: 5 }, { pose: 'lying', fixed: true }, [[cx - 2, zc - 0.6], [cx + 1.9, zc - 0.7], [cx - 1.7, zc + 1.4], [cx + 1.6, zc + 1.5], [cx + 0.1, zc + 2.4]]);
    if (kind === Extra.Infirmary) gen.hole(f, cx + 1, zc - 3, 2, 3, 1, 1);
    const [ax, az] = EXTRA_AT[kind]!, spec: ExtraSpec = { kind, room, x: wx(f, cx, zc), z: wz(f, cx, zc), rot: wr(f, 0), t: f.t, at: { x: wx(f, cx + ax, zc + az), z: wz(f, cx + ax, zc + az) } };
    return spec;
  }
}
