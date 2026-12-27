import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, type Texture } from 'three/webgpu';
import { Fn, abs, attribute, dot, exp, float, floor, fract, max, min, mix, positionView, positionWorld, saturate, select, sin, smoothstep, sqrt, texture, varying, vec2, vec3 } from './tsl.ts';
import { Rng } from '../core/math.ts';
import { Tile, type DungeonData } from '../world/types.ts';
import { DEEP, facesOf } from './deeps.ts';
import type { Sky } from './sky.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * What lies below the abbey: it was dug into a hill, court under court, and the lowest of them have been under water for years. Under every near
 * wall that ends in the dark the stone goes on down, held up by buttresses, with blind niches in rows and a candle left in one of four; between
 * the walls stand the roofs of the lower courts with the water round them, here and there a window somebody forgot, a stair that goes down along
 * the wall and into the water, and mist over all of it. One draw, a few thousand corners, one reading of a texture, no light of the grid, and
 * always darker than the floor above. Made from the plan by dice of its own: nobody ever gets there.
 */
/** Metres down: where the water stands. */
const WATER = 13;
/** Which kind of surface a corner belongs to. */
const K = { wall: 0, water: 1, roof: 2, house: 3, stone: 4, glow: 5 } as const;
/** The camera looks down along (-1, -1): a thing one metre further down stands this much further along both ways where it seems to be. */
const SHIFT = 0.553;

export function undercroft(d: DungeonData, material: MeshBasicNodeMaterial): Mesh | null {
  const f = facesOf(d); if (f.length === 0) return null;
  const rng = new Rng((Math.imul(d.seed, 2246822519) ^ 0x77d1) >>> 0), { w, h, tile } = d, pos: number[] = [], nor: number[] = [], abo: number[] = [], idx: number[] = [];
  type V = readonly [number, number, number];
  /** Four corners, seen from the side `n` looks to. u and v run along it in metres, `s` is a number of its own. */
  const quad = (a: V, b: V, c: V, e: V, n: V, kind: number, s = 0, uv: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1]) => {
    const o = pos.length / 3, x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    pos.push(...a, ...b, ...c, ...e); for (let i = 0; i < 4; i++) { nor.push(...n); abo.push(kind, uv[i * 2]!, uv[i * 2 + 1]!, s); }
    if (x * n[0] + y * n[1] + z * n[2] >= 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  };
  const empty = (x: number, z: number, r: number) => { for (let b = Math.floor(z - r); b <= z + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) if (a >= 0 && b >= 0 && a < w && b < h && tile[b * w + a] !== Tile.Void) return false; return true; };
  // The water first, all the way out.
  const o = -40, X = w + 30, Z = h + 30; quad([o, -WATER, o], [o, -WATER, Z], [X, -WATER, Z], [X, -WATER, o], [0, 1, 0], K.water);

  // The walls the abbey stands on, and what props them. One buttress to every second pillar between two niches.
  for (let i = 0; i < f.length; i += 5) {
    const x0 = f[i]!, z0 = f[i + 1]!, x1 = f[i + 2]!, z1 = f[i + 3]!, side = f[i + 4]!, n: V = side ? [1, 0, 0] : [0, 0, 1];
    quad([x0, 0.01, z0], [x1, 0.01, z1], [x1, -WATER, z1], [x0, -WATER, z0], n, K.wall, side);
    const u0 = Math.min(side ? z0 : x0, side ? z1 : x1), u1 = Math.max(side ? z0 : x0, side ? z1 : x1), at = side ? x0 : z0, p = (u: number, y: number, out: number): V => (side ? [at + out, y, u] : [u, y, at + out]);
    for (let k = Math.ceil((u0 + 0.6) / DEEP.every); k * DEEP.every < u1 - 0.6; k++) {
      if ((k & 1) !== side) continue;
      const u = k * DEEP.every, W = 0.42; let y = -0.55, out = 0.26;
      for (const [down, step] of [[3.4, 0.42], [8.0, 0.52], [WATER, 0]] as const) {
        const top = p(u - W, y, out), top1 = p(u + W, y, out), low = p(u - W, -down, out + 0.10), low1 = p(u + W, -down, out + 0.10);
        quad(top, top1, low1, low, n, K.stone, u);
        quad(p(u + W, y, 0), top1, low1, p(u + W, -down, 0), side ? [0, 0, 1] : [1, 0, 0], K.stone, u); quad(p(u - W, y, 0), top, low, p(u - W, -down, 0), side ? [0, 0, -1] : [-1, 0, 0], K.stone, u);
        const cap = y + 0.34; quad(p(u - W, cap, 0), p(u + W, cap, 0), top1, top, side ? [0.7, 0.71, 0] : [0, 0.71, 0.7], K.stone, u + 0.5);
        y = -down; out += 0.10 + step;
      }
    }
    // A stair along the longest of them, down into the water: the treads are its picture.
    if (u1 - u0 > 13 && rng.chance(0.6)) {
      const run = Math.min(u1 - u0 - 2, 17), a = u0 + 1 + rng.range(0, u1 - u0 - 2 - run), wide = 1.5, y0 = -2.2, y1 = -WATER - 0.4, up: V = side ? [0, 0.8, 0.6] : [0.6, 0.8, 0];
      quad(p(a, y0, 0), p(a, y0, wide), p(a + run, y1, wide), p(a + run, y1, 0), up, K.stone, -1, [0, 0, 1, 0, 1, run / 0.42, 0, run / 0.42]);
      quad(p(a, y0, wide), p(a + run, y1, wide), p(a + run, -WATER, wide), p(a, -WATER, wide), n, K.stone, 3);
      quad(p(a - 1.4, y0, 0), p(a, y0, 0), p(a, y0, wide), p(a - 1.4, y0, wide), [0, 1, 0], K.stone, 4); quad(p(a - 1.4, y0, wide), p(a, y0, wide), p(a, -WATER, wide), p(a - 1.4, -WATER, wide), n, K.stone, 4);
    }
  }

  // The lower courts: long roofs with their ridges one way or the other, where one can look down between the halls.
  let houses = 0;
  for (let gz = 3; gz < h - 3; gz += 6.5) for (let gx = 3; gx < w - 3; gx += 6.5) {
    const D = rng.range(6.5, 9.5), qx = gx + rng.range(-1.6, 1.6), qz = gz + rng.range(-1.6, 1.6), x = qx - SHIFT * D, z = qz - SHIFT * D;
    const along = rng.chance(0.5), L = rng.range(3.0, 5.6), W = rng.range(1.7, 2.6), turn = rng.range(-0.14, 0.14), eaves = -D - rng.range(0.4, 0.9), ridge = eaves + W * rng.range(0.85, 1.15), lit = rng.chance(0.5), seed = rng.next();
    if (houses >= 150 || rng.chance(0.18) || !empty(qx, qz, 1) || !empty(x, z, 2.6)) continue;
    houses++;
    const c = Math.cos(turn), s = Math.sin(turn), P = (a: number, y: number, b: number): V => { const px = along ? a : b, pz = along ? b : a; return [x + px * c - pz * s, y, z + px * s + pz * c]; }, dir = (a: number, y: number, b: number): V => { const px = along ? a : b, pz = along ? b : a, l = Math.hypot(a, y, b); return [(px * c - pz * s) / l, y / l, (px * s + pz * c) / l]; };
    const over = 0.35, drop = (ridge - eaves) / W * over, sag = rng.range(0.12, 0.38);
    // Both slopes in three lengths: a ridge that old hangs through. Now and then a length of it has fallen in.
    const hole = rng.chance(0.4) ? rng.int(0, 3) * (rng.chance(0.5) ? 1 : -1) : 9;
    for (const b of [1, -1]) for (let k = 0; k < 3; k++) {
      if (k * b === hole && k) continue; const a0 = -L - over + (2 * (L + over) / 3) * k, a1 = a0 + 2 * (L + over) / 3, dip = (a: number) => sag * (1 - (a / (L + over)) ** 2), slope = Math.hypot(W + over, ridge - eaves + drop);
      quad(P(a0, ridge - dip(a0), 0), P(a1, ridge - dip(a1), 0), P(a1, eaves - drop - dip(a1) * 0.4, b * (W + over)), P(a0, eaves - drop - dip(a0) * 0.4, b * (W + over)), dir(0, W, b * (ridge - eaves)), K.roof, seed, [a0, 0, a1, 0, a1, slope, a0, slope]);
    }
    for (const b of [1, -1]) quad(P(-L, eaves, b * W), P(L, eaves, b * W), P(L, -WATER, b * W), P(-L, -WATER, b * W), dir(0, 0, b), K.house, lit && b > 0 ? 1 + seed : seed, [-L, 0, L, 0, L, WATER + eaves, -L, WATER + eaves]);
    for (const a of [1, -1]) {
      quad(P(a * L, eaves, -W), P(a * L, eaves, W), P(a * L, -WATER, W), P(a * L, -WATER, -W), dir(a, 0, 0), K.house, lit && a > 0 ? 1 + seed : seed, [-W, 0, W, 0, W, WATER + eaves, -W, WATER + eaves]);
      quad(P(a * L, eaves, -W), P(a * L, eaves, W), P(a * L, ridge - 0.05, 0.01), P(a * L, ridge - 0.05, -0.01), dir(a, 0, 0), K.house, seed, [-W, 0, W, 0, 0, -1, 0, -1]);
    }
    // A chimney, or the stump of one.
    if (rng.chance(0.55)) { const a = rng.range(-0.6, 0.6) * L, t = ridge + rng.range(0.2, 1.1), q = 0.30; for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) quad(P(a + (i ? i * q : -q), t, j ? j * q : -q), P(a + (i ? i * q : q), t, j ? j * q : q), P(a + (i ? i * q : q), eaves, j ? j * q : q), P(a + (i ? i * q : -q), eaves, j ? j * q : -q), dir(i, 0, j), K.stone, seed); quad(P(a - q, t, -q), P(a + q, t, -q), P(a + q, t, q), P(a - q, t, q), [0, 1, 0], K.stone, 9); }
    // The window lies on the water before it.
    if (lit) quad(P(-L, -WATER + 0.02, W), P(L, -WATER + 0.02, W), P(L, -WATER + 0.02, W + 4.5), P(-L, -WATER + 0.02, W + 4.5), [0, 1, 0], K.glow, seed, [-L, 0, L, 0, L, 4.5, -L, 4.5]);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('about', new BufferAttribute(new Float32Array(abo), 4));
  g.setIndex(new BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  const m = new Mesh(g, material); m.name = 'undercroft'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false;
  return m;
}

/** `foot`: the layer with the coursed stone of the abbey's walls, `slate` the one the roofs are cut out of. */
export function undercroftMaterial(albedo: Texture, sky: Sky, time: N, foot: number, slate: number): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial(); m.name = 'undercroft'; m.fog = false;
  m.colorNode = Fn(() => {
    const p: N = positionWorld, about: N = varying(attribute('about', 'vec4'), 'vAbout'), kind: N = about.x, u: N = about.y, v: N = about.z, s: N = about.w, n: N = varying(attribute('normal', 'vec3'), 'vWay');
    const is = (k: number): N => saturate(kind.sub(k).abs().mul(4).oneMinus()).toVar(), wall: N = is(K.wall), water: N = max(is(K.water), is(K.glow)).toVar(), glow: N = is(K.glow), roof: N = is(K.roof), house: N = is(K.house), stone: N = is(K.stone);
    const down: N = max(p.y.negate(), 0).toVar(), chance = (q: N): N => fract(sin(q.mul(12.9898).add(4.1)).mul(43758.547));
    // One reading for all of it: stone by the wall's own metres, slates across the slope, ripples on the water.
    const facing: N = n.x.abs().greaterThan(n.z.abs()), across: N = select(facing, p.z, p.x), drift: N = time.mul(0.05);
    const st: N = select(water.greaterThan(0.5), p.xz.mul(0.31).add(vec2(drift, drift.mul(-0.6))), select(roof.greaterThan(0.5), vec2(u, v).mul(0.62).add(s.mul(7)), select(n.y.greaterThan(0.6), p.xz, vec2(across, p.y.negate())).mul(0.37)));
    const read: N = (texture(albedo, st) as N).depth(select(roof.greaterThan(0.5).or(water.greaterThan(0.5)), float(slate), float(foot)).toInt()).rgb.toVar(), tone: N = dot(read, vec3(0.35, 0.45, 0.2)).toVar();
    const night: N = sky.night.mul(sky.tint).toVar(), flicker = (q: N): N => sin(time.mul(7.3).add(q.mul(90))).mul(sin(time.mul(3.1).add(q.mul(50)))).mul(0.12).add(0.92);
    // The night comes from above and from the camera's right, as it does upstairs.
    const cold: N = mix(vec3(0.034, 0.041, 0.052), vec3(0.120, 0.160, 0.215), saturate(n.y.mul(0.55).add(0.45))).add(vec3(0.078, 0.104, 0.138).mul(saturate(dot(n, vec3(0.86, 0.30, 0.40))))).mul(night).toVar();

    // ---- the great walls: niches, and in one of four a candle
    const k: N = across.div(DEEP.every).toVar(), r: N = down.sub(0.9).div(DEEP.row).toVar(), which: N = floor(k).add(floor(r).mul(17)).add(s.mul(41)).toVar(); // shader-ok: two fixed lengths
    const a: N = fract(k).sub(0.5).mul(DEEP.every).toVar(), q: N = fract(r).mul(DEEP.row).toVar(), W = 0.74, H = 2.45;
    const over: N = float(W * 1.7).sub(sqrt(max(float(W * W * 2.89).sub(a.abs().add(W * 0.7).pow2()), 0))), within: N = min(min(float(W).sub(abs(a)), q.sub(over)), float(H).sub(q)).toVar();
    const inside: N = smoothstep(0, 0.05, within).mul(smoothstep(0, 0.01, r)).mul(wall).toVar(), rim: N = smoothstep(-0.20, -0.17, within).mul(inside.oneMinus()).mul(smoothstep(0, 0.01, r)).mul(wall);
    const chosen: N = chance(which).toVar(), burns: N = smoothstep(0.73, 0.74, chosen).mul(wall).toVar(), x: N = a.sub(chosen.sub(0.87).mul(3)).toVar(), y: N = q.sub(H - 0.34).toVar(), warm: N = vec3(1, 0.46, 0.15).mul(flicker(chosen)).mul(burns).toVar();
    const lit: N = read.mul(warm).mul(float(1).div(x.mul(x).add(y.mul(y)).mul(9).add(0.22))).mul(mix(float(0.10), float(1), inside)); // shader-ok: never under 0.22
    const candle: N = smoothstep(0.055, 0.075, abs(x)).oneMinus().mul(smoothstep(0.10, 0.14, y)).mul(inside), flame: N = smoothstep(0.2, 1, x.mul(x).mul(420).add(y.add(0.02).mul(y.add(0.02)).mul(75))).oneMinus();
    const kept: N = lit.add(vec3(0.50, 0.33, 0.17).mul(candle).mul(burns).mul(0.7)).add(warm.mul(flame).mul(4)).mul(exp(down.mul(-0.10)));

    // ---- roofs in rows of slate, some slipped; walls of houses with a window
    const row: N = v.div(0.30).toVar(), line: N = floor(row).toVar(), tile: N = u.div(0.36).add(line.mul(0.5)).toVar(), own: N = chance(floor(tile).add(line.mul(31)).add(s.mul(97))).toVar(); // shader-ok: two fixed lengths
    const slates: N = own.mul(0.75).add(0.55).mul(smoothstep(0.0, 0.22, fract(row)).mul(0.65).add(0.35)).mul(smoothstep(0.02, 0.10, min(fract(tile), fract(tile).oneMinus())).mul(0.4).add(0.6)).mul(smoothstep(0.93, 0.95, own).mul(0.75).oneMinus());
    const has: N = smoothstep(0.99, 1.0, s).mul(house).toVar(), wx: N = fract(u.div(2.1).add(0.5)).sub(0.5).mul(2.1).toVar(), room: N = smoothstep(0.55, 0.60, chance(floor(u.div(2.1).add(0.5)).add(s.mul(13)))).mul(has).toVar(); // shader-ok: a fixed length
    const pane: N = smoothstep(0.20, 0.24, wx.abs()).oneMinus().mul(smoothstep(0.36, 0.40, v)).mul(smoothstep(1.12, 1.16, v).oneMinus()).mul(room).mul(smoothstep(0.015, 0.03, wx.abs()).mul(smoothstep(0.015, 0.03, v.sub(0.72).abs())));
    const spill: N = vec3(1, 0.47, 0.15).mul(room).mul(exp(wx.mul(wx).add(v.sub(0.8).mul(v.sub(0.8))).mul(-2.2))).mul(read).mul(1.6);
    const treads: N = smoothstep(0.05, 0.5, fract(v)).mul(0.75).add(0.35), stair: N = stone.mul(smoothstep(-0.9, -0.5, s).oneMinus());

    // ---- the water: black, the sky in long broken streaks on it, and the windows
    // Ripples lie across the picture, bent by slower ones, so that they never fall into rows.
    const U: N = p.x.sub(p.z).mul(Math.SQRT1_2).toVar(), D: N = p.x.add(p.z).mul(Math.SQRT1_2).toVar(), bent: N = sin(U.mul(0.53).add(time.mul(0.21)).add(sin(D.mul(0.23)).mul(2.1))).mul(1.9).add(sin(U.mul(1.37).sub(D.mul(0.41)).sub(time.mul(0.33))).mul(0.8)).toVar();
    const wave: N = sin(D.mul(2.7).add(bent).add(time.mul(0.5)).add(tone.mul(6))).mul(sin(U.mul(0.37).add(sin(D.mul(0.61).add(U.mul(0.19))).mul(2.3))).mul(0.45).add(0.55)).toVar();
    const sheen: N = smoothstep(0.0, 1.0, wave).mul(0.42).add(0.20), streak: N = exp(wx.mul(wx).mul(-9)).mul(smoothstep(0, 0.4, v)).mul(smoothstep(0.6, 4.4, v).oneMinus()).mul(wave.mul(0.45).add(0.55)).mul(smoothstep(0.55, 0.60, chance(floor(u.div(2.1).add(0.5)).add(s.add(1).mul(13)))));
    const pool: N = vec3(0.020, 0.032, 0.046).mul(night).mul(sheen).add(vec3(1, 0.42, 0.12).mul(streak).mul(glow).mul(0.10));

    // Everything that overhangs keeps the first metre under it dark, and the damp runs down in streaks.
    const under: N = mix(float(1), smoothstep(0.0, 1.5, down).mul(0.65).add(0.35).mul(sin(across.mul(5.1).add(sin(across.mul(1.7)).mul(2.6))).mul(sin(across.mul(0.83))).mul(0.28).add(0.86)), max(wall, stone));
    const body: N = read.mul(read.g.mul(3.2).add(0.62)).mul(under).mul(cold).mul(rim.mul(0.5).add(1)).mul(inside.mul(0.84).oneMinus()).mul(mix(float(1), slates.mul(0.9), roof)).mul(mix(float(1), treads.mul(1.3), stair)).mul(mix(float(1), 0.62, house));
    const seen: N = mix(body, pool, water).toVar();
    // Mist lies on the water and thins upwards; it moves, slowly, and takes the light of the night.
    const wisp: N = sin(p.x.mul(0.31).add(p.z.mul(0.17)).add(time.mul(0.07)).add(sin(p.z.mul(0.43).sub(time.mul(0.05))).mul(1.3))).mul(0.5).add(0.5).toVar();
    const thick: N = saturate(exp(down.mul(-0.105)).oneMinus().mul(wisp.mul(0.30).add(0.72))).mul(water.mul(0.35).oneMinus()).toVar();
    const mist: N = mix(vec3(0.0075, 0.0120, 0.0175), vec3(0.0190, 0.0290, 0.0400), wisp.mul(smoothstep(2, 11, down))).mul(night);
    // Where the picture ends (camera.ts, 64 metres) the water must not: seen from as high as the keepers are, that was a line across the sky.
    const away: N = smoothstep(44, 62, positionView.z.negate()).oneMinus();
    return mix(seen, mist, thick).mul(away).add(kept).add(vec3(1, 0.50, 0.17).mul(pane).mul(flicker(s)).mul(0.85)).add(spill).max(0);
  })();
  return m;
}
