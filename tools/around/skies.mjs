// What hangs over each place, made of a few sums: broken vaults with the night behind them, cloud, the glow a sun leaves, roofs and trees along the edge of the sky, a ceiling with beams.
// A sky is a function of a direction (x, y, z; y up; the camera stands at +x +z and looks towards -x -z) that gives red, green and blue in units of the night light the game had before:
// 1 is as bright as that was all over. bake.mjs sets the total, so only the pattern and the colours count here. The moon and the sun are not in them: the key light is those.
const dice = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const soft = (t) => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => soft(clamp((v - a) / (b - a))), mix = (a, b, t) => a + (b - a) * t;
const noise = (x, y, z = 0) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = soft(x - X), b = soft(y - Y), c = soft(z - Z), p = (i, j, k) => dice(X + i, Y + j, Z + k); return mix(mix(mix(p(0, 0, 0), p(1, 0, 0), a), mix(p(0, 1, 0), p(1, 1, 0), a), b), mix(mix(p(0, 0, 1), p(1, 0, 1), a), mix(p(0, 1, 1), p(1, 1, 1), a), b), c); };
const smoke = (x, y, z = 0) => noise(x, y, z) * 0.53 + noise(x * 2.1 + 7, y * 2.1, z) * 0.27 + noise(x * 4.3, y * 4.3 + 3, z) * 0.14 + noise(x * 8.9, y * 8.9, z + 5) * 0.06;
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], over = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Cloud on a flat layer: `cover` 0..1, `size` over the height, `lit` where it is thin or faces the light, `dark` in its belly, `clear` between. */
const clouds = ({ cover, size, lit, dark, clear, toward, glow = 0, seed = 0 }) => (d) => {
  const up = Math.max(d[1], 0.06), x = (d[0] / up) * size + seed, z = (d[2] / up) * size, far = step(0.02, 0.28, d[1]);
  const thick = smoke(x, z, seed), edge = step(1 - cover - 0.14, 1 - cover + 0.16, thick), belly = step(0.35, 0.8, smoke(x * 0.9 + 0.25 * toward[0], z * 0.9 + 0.25 * toward[2], seed + 3));
  const near = Math.max(dot(d, toward), 0), rim = near ** 8 * glow * 2.6;
  return over(over(clear, over(lit, dark, 0.5), 1 - far), add(over(lit, dark, belly), mul(lit, rim)), edge * mix(0.75, 1, far));
};
/** Roofs, trees or a wood along the edge of the sky: `high` is the sine of how high they stand. */
const skyline = (high, rough, colour, sky) => (d) => { const a = Math.atan2(d[2], d[0]), h = high * (0.55 + 0.9 * smoke(a * rough + 20, 2.5)) ; return over(sky(d), colour, 1 - step(h - 0.02, h + 0.03, d[1])); };
/** Glow round a place in the sky, wide and flat along the horizon. */
const glowing = (at, colour, wide, sky) => (d) => { const u = unit([at[0], at[1], at[2]]), k = Math.max(0, dot(d, u)) ** wide, low = 1 - step(0.05, 0.75, d[1]); return add(sky(d), mul(colour, k * (0.35 + 0.65 * low))); };
const stars = (much, sky) => (d) => { const s = 90, x = Math.floor(d[0] * s), y = Math.floor(d[1] * s), z = Math.floor(d[2] * s), k = dice(x, y, z + 77); return k > 0.994 ? add(sky(d), [much, much, much * 1.1]) : sky(d); };
/**
 * A vault of stone over bays of `bay` metres, `high` over the eye: ribs, webs between them that take some light from below, holes with the sky in them, and tall windows in the walls,
 * which stand `wide` off to both sides.
 */
const vault = ({ high, bay, wide, stone, rib, sky, holes, window, open }) => (d) => {
  const wall = wide / Math.max(Math.abs(d[2]), 1e-3), top = (high - 0.0) / Math.max(d[1], 1e-3);
  if (wall < top) { // the wall: a window in each bay, a pillar between two
    const x = d[0] * wall, y = d[1] * wall, u = ((x / bay) % 1 + 1) % 1 - 0.5, tall = high * 0.78, w = 0.17 * (y > tall * 0.7 ? Math.sqrt(clamp((tall - y) / (tall * 0.3))) : 1), glass = y > 1.5 && y < tall ? 1 - step(w - 0.02, w + 0.02, Math.abs(u)) : 0, bar = Math.abs(u) < 0.012 || ((y / 1.1) % 1 + 1) % 1 < 0.06 ? 0.35 : 1;
    const lost = step(0.78 - open * 0.2, 0.9, smoke(x * 0.16 + 4, y * 0.2 + (d[2] > 0 ? 9 : 0)));
    return over(over(mul(stone, 0.75 + 0.5 * smoke(x * 0.8, y * 0.8)), rib, Math.abs(Math.abs(u) - 0.5) < 0.07 ? 1 : 0), window(d), Math.max(glass * bar, lost));
  }
  const x = d[0] * top, z = d[2] * top, u = ((x / bay) % 1 + 1) % 1, v = ((z / bay + 0.5) % 1 + 1) % 1, r = Math.min(Math.abs(u - v), Math.abs(u + v - 1), Math.min(u, 1 - u), Math.min(v, 1 - v)), web = 0.55 + 0.9 * Math.min(u, 1 - u, v, 1 - v);
  const gone = step(1 - holes - 0.03, 1 - holes + 0.05, smoke(x * 0.17 + 1.3, z * 0.17 + 8.1));
  return over(over(mul(stone, web * (0.7 + 0.6 * smoke(x * 0.7, z * 0.7))), rib, 1 - step(0.02, 0.045, r)), sky(d), gone);
};
/** Boards on beams, at home and in the halls of the Notice: `high` over the eye. */
const boards = ({ high, room, board, beam, wall, lamp, lamps }) => (d) => {
  const t = Math.min(high / Math.max(d[1], 1e-3), room[0] / Math.max(Math.abs(d[0]), 1e-3), room[1] / Math.max(Math.abs(d[2]), 1e-3)), x = d[0] * t, y = d[1] * t, z = d[2] * t; let c;
  if (y > high - 1e-3) c = ((x / 1.7) % 1 + 1) % 1 < 0.16 ? beam : mul(board, 0.8 + 0.4 * noise(z * 5, x * 0.4)); else c = mul(wall, 0.75 + 0.5 * smoke(x + z, y));
  for (const [lx, ly, lz, k] of lamps) { const q = Math.hypot(x - lx, y - ly, z - lz); c = add(c, mul(lamp, k / (0.35 + q * q))); }
  return c;
};

const NIGHT = clouds({ cover: 0.55, size: 0.8, lit: [9, 8.6, 8.4], dark: [2.2, 2.4, 2.7], clear: [1.6, 2.2, 3.0], toward: unit([-0.55, 0.83, -0.1]), glow: 1.8 });
const DAWN = glowing([-0.8, 0.45, 0.1], [30, 14, 4], 3, clouds({ cover: 0.45, size: 0.7, lit: [14, 9.5, 6], dark: [4.5, 4.2, 4.0], clear: [3.6, 4.6, 5.6], toward: unit([-0.8, 0.6, 0.07]), glow: 1.6, seed: 3 }));
const field = (sky) => skyline(0.10, 5, [0.35, 0.36, 0.30], sky);
export const SKIES = {
  vaultNight: vault({ high: 8.6, bay: 6, wide: 7.5, stone: [0.60, 0.38, 0.26], rib: [1.15, 0.80, 0.58], holes: 0.30, open: 0.4, sky: NIGHT, window: (d) => mul(NIGHT(d), 1.25) }),
  vaultMorning: vault({ high: 8.6, bay: 6, wide: 7.5, stone: [1.0, 0.64, 0.40], rib: [1.9, 1.25, 0.8], holes: 0.30, open: 0.4, sky: DAWN, window: (d) => mul(DAWN(d), 1.25) }),
  riverNight: skyline(0.20, 7, [0.12, 0.16, 0.12], clouds({ cover: 0.6, size: 0.75, lit: [4.94, 5.2, 4.94], dark: [0.44, 0.48, 0.48], clear: [0.315, 0.42, 0.49], toward: unit([-0.55, 0.83, -0.1]), glow: 1.8, seed: 5 })),
  riverMorning: skyline(0.20, 7, [0.30, 0.30, 0.22], glowing([-0.8, 0.35, 0.1], [7, 3.6, 1.3], 3, clouds({ cover: 0.5, size: 0.7, lit: [4.59, 3.57, 2.89], dark: [0.9, 0.9, 0.9], clear: [0.765, 0.935, 1.1], toward: unit([-0.8, 0.6, 0.07]), glow: 1.4, seed: 5 }))),
  harvest: field(glowing([-0.82, 0.30, 0.26], [15, 6.6, 1.7], 3.2, clouds({ cover: 0.36, size: 0.5, lit: [5.4, 3.06, 1.8], dark: [1.1, 0.85, 0.85], clear: [0.558, 0.765, 0.945], toward: unit([-0.82, 0.51, 0.26]), glow: 2.2, seed: 11 }))),
  afterglow: field(glowing([-0.9, 0.10, 0.3], [5.2, 2.0, 1.5], 3.4, clouds({ cover: 0.35, size: 0.5, lit: [2.29, 1.61, 1.7], dark: [0.558, 0.558, 0.648], clear: [0.612, 0.807, 0.935], toward: unit([-0.82, 0.3, 0.26]), glow: 1.0, seed: 11 }))),
  whiteAir: skyline(0.09, 4, [0.62, 0.66, 0.7], glowing([-0.66, 0.62, -0.42], [1.4, 1.35, 1.3], 4, clouds({ cover: 0.6, size: 0.35, lit: [1.8, 1.77, 1.72], dark: [0.738, 0.774, 0.81], clear: [0.902, 0.931, 0.95], toward: unit([-0.66, 0.62, -0.42]), glow: 0.4, seed: 17 }))),
  goldenAir: skyline(0.09, 4, [0.62, 0.55, 0.45], glowing([-0.84, 0.40, -0.28], [6, 3.6, 1.4], 3, clouds({ cover: 0.45, size: 0.45, lit: [3.23, 2.55, 1.87], dark: [0.855, 0.817, 0.807], clear: [0.765, 0.855, 0.945], toward: unit([-0.84, 0.46, -0.28]), glow: 1.2, seed: 17 }))),
  snowNight: stars(3, skyline(0.17, 6, [0.22, 0.24, 0.26], clouds({ cover: 0.42, size: 0.6, lit: [4.94, 4.68, 4.42], dark: [0.64, 0.68, 0.72], clear: [0.35, 0.49, 0.63], toward: unit([-0.72, 0.66, -0.2]), glow: 1.5, seed: 23 }))),
  clearNight: stars(3.5, field(glowing([-0.77, 0.6, 0.19], [1.6, 1.6, 1.5], 5, clouds({ cover: 0.28, size: 0.6, lit: [5.46, 5.2, 4.94], dark: [0.64, 0.68, 0.72], clear: [0.504, 0.595, 0.7], toward: unit([-0.77, 0.6, 0.19]), glow: 1.6, seed: 29 })))),
  violetNight: stars(3, field(glowing([-0.7, 0.69, 0.17], [1.5, 1.4, 1.5], 5, clouds({ cover: 0.35, size: 0.6, lit: [5.2, 4.68, 4.94], dark: [0.64, 0.6, 0.72], clear: [0.504, 0.525, 0.7], toward: unit([-0.7, 0.69, 0.17]), glow: 1.6, seed: 31 })))),
  // A hole: the quarry's faces go up a third of the sky and only over them it is night.
  pit: skyline(0.42, 3, [0.42, 0.42, 0.40], clouds({ cover: 0.45, size: 0.7, lit: [6.5, 6.24, 5.98], dark: [0.72, 0.76, 0.8], clear: [0.63, 0.735, 0.84], toward: unit([-0.63, 0.77, -0.14]), glow: 1.6, seed: 37 })),
  tornNight: skyline(0.16, 5, [0.2, 0.22, 0.22], clouds({ cover: 0.55, size: 1.1, lit: [7.02, 6.76, 6.5], dark: [0.36, 0.4, 0.44], clear: [0.56, 0.665, 0.805], toward: unit([-0.55, 0.83, -0.1]), glow: 1.6, seed: 41 })),
  blueHour: skyline(0.14, 5, [0.2, 0.2, 0.2], glowing([-0.75, 0.1, -0.2], [4.6, 1.9, 1.0], 3.2, clouds({ cover: 0.34, size: 0.5, lit: [2.38, 1.78, 1.7], dark: [0.63, 0.63, 0.675], clear: [0.68, 0.807, 0.892], toward: unit([-0.75, 0.3, -0.2]), glow: 1.0, seed: 43 }))),
  greyMorning: skyline(0.12, 5, [0.42, 0.44, 0.42], glowing([-0.75, 0.2, -0.2], [1.6, 1.2, 0.8], 3, clouds({ cover: 0.6, size: 0.45, lit: [2.21, 2.07, 1.95], dark: [0.702, 0.738, 0.774], clear: [0.807, 0.85, 0.892], toward: unit([-0.75, 0.6, -0.2]), glow: 0.5, seed: 47 }))),
  // Boards on beams with the fire's light on them, and a lamp or two that hang there.
  ceiling: boards({ high: 1.75, room: [7, 5], board: [0.85, 0.80, 0.74], beam: [0.34, 0.32, 0.30], wall: [0.95, 0.88, 0.8], lamp: [1.3, 1.15, 0.95], lamps: [[-2.4, 1.1, -1.6, 0.9], [3.0, 1.1, 0.8, 0.7], [0.6, 1.4, -4.6, 0.8]] }),
  hallOfCandles: vault({ high: 8.6, bay: 5.4, wide: 7, stone: [0.62, 0.60, 0.58], rib: [1.25, 1.15, 1.05], holes: 0.10, open: 0.1, sky: (d) => [0.35, 0.8, 1.9], window: (d) => [1.6, 3.6, 8.0] }),
};
