import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, abs, attribute, exp, float, floor, fract, max, min, mix, positionWorld, select, sin, smoothstep, sqrt, texture, vec2, vec3 } from './tsl.ts';
import { Tile, type DungeonData } from '../world/types.ts';
import type { Sky } from './sky.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * What the abbey stands on. A floor that ends in black is a tray in the air; so where a room's near walls end, the stone goes on down into the
 * dark, in rows of blind niches, and in a few of them somebody has left a candle. One draw, a few hundred corners, one reading of a texture and
 * no lamp of the grid: the light in a niche is part of the wall. It is drawn last and only where there was nothing before.
 */
/** Metres: how far down it goes, how far outside the floor the low walls end, one niche and the next, and one row and the next. */
export const DEEP = { down: 13, out: 0.5, every: 3.4, row: 4.6 } as const;

/** The outer faces the camera can see, those towards +x and +z, in runs: x0, z0, x1, z1 and 1 for a face towards +x. */
export function facesOf(d: DungeonData): number[] {
  const { w, h, tile, roomOf } = d, out: number[] = [], skip = d.home ? d.home.room + 1 : -1;
  const ends = (x: number, z: number, dx: number, dz: number) => {
    const c = z * w + x; if (tile[c] !== Tile.Floor || roomOf[c] === skip) return false;
    for (let k = 1; k <= 2; k++) { const X = x + dx * k, Z = z + dz * k; if (X >= w || Z >= h) break; const t = tile[Z * w + X]!; if (t === Tile.Floor || t === Tile.Gate || t === Tile.Pit) return false; }
    return true;
  };
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (ends(x, z, 0, 1)) { const x0 = x; while (x + 1 < w && ends(x + 1, z, 0, 1)) x++; out.push(x0 - DEEP.out, z + 1 + DEEP.out, x + 1 + DEEP.out, z + 1 + DEEP.out, 0); }
  for (let x = 0; x < w; x++) for (let z = 0; z < h; z++) if (ends(x, z, 1, 0)) { const z0 = z; while (z + 1 < h && ends(x, z + 1, 1, 0)) z++; out.push(x + 1 + DEEP.out, z + 1 + DEEP.out, x + 1 + DEEP.out, z0 - DEEP.out, 1); }
  return out;
}

export function deeps(d: DungeonData, material: MeshBasicNodeMaterial): Mesh | null {
  const f = facesOf(d), n = f.length / 5; if (n === 0) return null;
  const at = new Float32Array(n * 12), side = new Float32Array(n * 4), index = new Uint16Array(n * 6);
  for (let i = 0; i < n; i++) {
    const [x0, z0, x1, z1, s] = f.slice(i * 5, i * 5 + 5) as [number, number, number, number, number];
    at.set([x0, 0.01, z0, x1, 0.01, z1, x1, -DEEP.down, z1, x0, -DEEP.down, z0], i * 12); side.fill(s, i * 4, i * 4 + 4);
    index.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('side', new BufferAttribute(side, 1)); g.setIndex(new BufferAttribute(index, 1));
  const m = new Mesh(g, material); m.name = 'deeps'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false;
  return m;
}

export function deepMaterial(albedo: Texture, sky: Sky, time: N): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(); m.name = 'deeps'; m.fog = false;
  m.colorNode = Fn(() => {
    const p: N = positionWorld, s: N = attribute('side', 'float'), down: N = max(p.y.negate(), 0).toVar(), u: N = mix(p.x, p.z, s).toVar();
    const stone: N = (texture(albedo, vec2(u, p.y).mul(0.5)) as N).depth(1).rgb.toVar();
    // One niche: how far from its middle, and how far under the top of its arch.
    const k: N = u.div(DEEP.every).toVar(), r: N = down.sub(0.9).div(DEEP.row).toVar(), which: N = floor(k).add(floor(r).mul(17)).add(s.mul(41)).toVar(); // shader-ok: two fixed lengths
    const a: N = fract(k).sub(0.5).mul(DEEP.every).toVar(), v: N = fract(r).mul(DEEP.row).toVar(), W = 0.78, H = 2.5;
    // The arch: metres inside its edge, less than nothing outside of it.
    const top: N = sqrt(max(float(W * W).sub(a.mul(a)), 0)).oneMinus().sub(1 - W);
    const within: N = min(min(float(W).sub(abs(a)), v.sub(top)), float(H).sub(v)).mul(select(r.greaterThanEqual(0), float(1), float(0))).toVar();
    const open: N = smoothstep(0, 0.05, within).toVar(), rim: N = smoothstep(-0.23, -0.19, within).mul(open.oneMinus());
    // The night on it: the side towards +x has a little more of it. It is gone after a few metres.
    const cold: N = mix(vec3(0.115, 0.17, 0.25), vec3(0.24, 0.36, 0.54), s).mul(sky.night).mul(sky.tint).mul(exp(down.mul(-0.30))).toVar();
    const wall: N = stone.mul(cold).mul(rim.mul(0.55).add(1)).mul(open.mul(0.82).oneMinus());
    // About one in four is kept.
    const h: N = fract(sin(which.mul(12.9898).add(4.1)).mul(43758.547)).toVar(), lit: N = smoothstep(0.73, 0.74, h).toVar();
    const x: N = a.sub(h.sub(0.87).mul(3)), y: N = v.sub(H - 0.34), far: N = x.mul(x).add(y.mul(y)).toVar();
    const waver: N = sin(time.mul(7.3).add(h.mul(90))).mul(sin(time.mul(3.1).add(h.mul(50)))).mul(0.12).add(0.92);
    const warm: N = vec3(1, 0.46, 0.15).mul(waver).mul(lit).toVar(), sink: N = exp(down.mul(-0.10));
    // On the back of the niche, a breath of it on the arch, the candle and its flame.
    const glow: N = stone.mul(warm).mul(float(1).div(far.mul(9).add(0.22))).mul(mix(float(0.10), float(1), open)); // shader-ok: never under 0.22
    const candle: N = smoothstep(0.055, 0.075, abs(x)).oneMinus().mul(smoothstep(0.10, 0.14, y)).mul(open), flame: N = smoothstep(0.2, 1, x.mul(x).mul(420).add(y.add(0.02).mul(y.add(0.02)).mul(75))).oneMinus();
    return wall.add(glow.add(vec3(0.50, 0.33, 0.17).mul(candle).mul(lit).mul(0.7)).add(warm.mul(flame).mul(5)).mul(sink)).mul(smoothstep(DEEP.down - 4, DEEP.down, down).oneMinus()).max(0);
  })();
  return m;
}
