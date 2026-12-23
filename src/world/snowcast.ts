import { ModelId } from '../game/ids.ts';
import type { DungeonData, SpawnSpec } from './types.ts';

/**
 * Who is out in the Round where the abbey's plan speaks of its own dead (docs/PLACES-5.md). The small ones are Neighbours, and as they are
 * always three they stand by threes, arm in arm, where the floor has room; whoever is left over of a pack has a pole or is a goose. Of the
 * hounds and the wax throwers become geese and Lamplighters, and the big one is the Coalman. Never changes how many there are.
 */
export function outdoors(d: DungeonData): DungeonData {
  const { spawns } = d;
  for (const p of d.packs ?? []) {
    const all = spawns.slice(p.first, p.first + p.count), small: SpawnSpec[] = [];
    let geese = 0;
    for (const s of all) {
      const was = s.clip;
      delete s.clip; delete s.pace;
      if (s.model === ModelId.Tollman) { s.model = ModelId.Coalman; if (was) s.clip = was; }
      else if (s.model === ModelId.Chandler) s.model = ModelId.Lamplighter;
      else if (s.model === ModelId.Wickhound) { s.model = ModelId.Goose; geese++; }
      else small.push(s);
      // They are on their feet, all of them: it is no weather to lie down in.
      if (s.pose !== 'idle') s.pose = 'idle';
    }
    // A crowd has a wedge of geese in it, or it would be nothing but arms.
    let spare = small.length % 3;
    if (small.length >= 12 && geese < 4) spare += 3 * Math.ceil((4 - geese - spare) / 3);
    for (let i = 0; i < spare; i++) { const s = small.pop()!; s.model = spare === 1 && small.length > 0 && geese === 0 ? ModelId.Lamplighter : ModelId.Goose; }
    for (let i = 0; i + 2 < small.length; i += 3) arms(d, small[i]!, small[i + 1]!, small[i + 2]!);
  }
  return d;
}
/** Three in a row, facing the way the first of them does. */
function arms(d: DungeonData, a: SpawnSpec, b: SpawnSpec, c: SpawnSpec) {
  a.model = b.model = c.model = ModelId.Neighbour;
  const x = Math.cos(a.rot) * 0.74, z = -Math.sin(a.rot) * 0.74;
  if (stands(d, a, a.x + x, a.z + z) && stands(d, a, a.x - x, a.z - z)) { b.x = a.x + x; b.z = a.z + z; c.x = a.x - x; c.z = a.z - z; b.rot = c.rot = a.rot; }
}
function stands(d: DungeonData, a: SpawnSpec, x: number, z: number): boolean {
  for (let k = 0; k < 4; k++) {
    const i = Math.floor(z + (k & 1 ? 0.5 : -0.5)) * d.w + Math.floor(x + (k & 2 ? 0.5 : -0.5));
    if (d.blocked[i] !== 0 || d.roomOf[i] !== d.roomOf[Math.floor(a.z) * d.w + Math.floor(a.x)]) return false;
  }
  // Troughs, posts and carts are not always as big as their cells.
  const S = d.solids;
  if (S) for (let i = 0; i + 4 < S.length; i += 5) {
    const dx = x - S[i]!, dz = z - S[i + 1]!, w = S[i + 2]!, h = S[i + 3]!, c = Math.cos(S[i + 4]!), n = Math.sin(S[i + 4]!);
    if (h === 0 ? dx * dx + dz * dz < (w + 0.4) ** 2 : Math.abs(dx * c - dz * n) < w + 0.4 && Math.abs(dx * n + dz * c) < h + 0.4) return false;
  }
  // Low walls and the like are thinner than a cell.
  const q = d.solids; if (q) for (let i = 0; i < q.length; i += 5) {
    const u = x - q[i]!, v = z - q[i + 1]!, c = Math.cos(q[i + 4]!), n = Math.sin(q[i + 4]!), round = q[i + 3] === 0;
    if (round ? Math.hypot(u, v) < q[i + 2]! + 0.5 : Math.abs(u * c - v * n) < q[i + 2]! + 0.5 && Math.abs(u * n + v * c) < q[i + 3]! + 0.5) return false;
  }
  return true;
}
