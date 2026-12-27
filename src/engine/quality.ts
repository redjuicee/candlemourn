/** Quality tiers. Every number that trades looks for speed lives here and nowhere else. */
export type Tier = 'low' | 'medium' | 'high';

export interface Quality {
  tier: Tier;
  /** Largest internal render size, in pixels. The canvas is upscaled from this. */
  maxPixels: number;
  /** The smallest the picture may get. Looked at in a fight at 0.5, 0.6 and 0.7, gathered over time: at 0.7 nobody sees it, at 0.6 edges of what moves fast are coarse, at 0.5 faces are.
   * There is more room than that: before and between, other things go (post/ladder.ts). The simplest tier has none of those to give. */
  minScale: number;
  /** Point lights evaluated per pixel. */
  lightsPerCell: number;
  /** Lights whose polar shadow map is redrawn every frame. */
  dynamicShadowLights: number;
  /** One will do since it reaches no further than the picture (Pipeline.fitShadow): each more draws every body again. */
  cascades: number;
  shadowSize: number;
  /** What each surface tells the passes after it (post/gloss.ts), and what is made of it at half the size (post/ground.ts): how shut in a place is, readings to each side; shadows where one thing touches another, steps of a ray, one towards the key light and two towards lamps; what smooth things mirror, steps, 0: none. */
  ao: boolean; aoSteps: number; contactSteps: number; glossSteps: number;
  /** Haze and what flames light of it, which has no edges: fraction of the internal size, readings along the way, lights at each. */
  fogScale: number;
  fogSteps: number;
  fogLights: number;
  /** The beams of the moon and the sun, which have: the same. They are only looked for where the sheet of the sky says that one is near. */
  beamScale: number;
  beamSteps: number;
  /** Bodies and pillars cut dark lanes into the beams. */
  beamShadows: boolean;
  /** Dust that glints in the beams, how many grains. */
  motes: number;
  fxScale: number;
  bloomLevels: number;
  /** Size of the first bloom level as a fraction of the internal size. */
  bloomFrom: number;
  /** Share of the particle budget that is spawned. */
  particles: number;
  anisotropy: number;
  /** Detail normal maps on characters and the second normal octave on stone. */
  detail: boolean;
  /** The full light model (GGX). Without it: Lambert and one Blinn-Phong highlight per light. */
  fullLighting: boolean;
  /** Soft edges on the moon's shadows: five samples instead of one. */
  softShadows: boolean;
  /** Pixels looked at about each one when this picture is laid over the last ones: 9, or 5 for a card that has little to give (11 readings in all). The picture is sharpened in either case. */
  taa: 5 | 9;
  /** Readings along a streak behind what moves, where anything does; 0: no streaks. */
  motionBlur: number;
  /** Draws the lighter triangles everywhere, not only into shadows. */
  lightModels: boolean;
}

export const QUALITY: Record<Tier, Quality> = {
  low: { tier: 'low', maxPixels: 1152 * 648, minScale: 0.55, lightsPerCell: 3, dynamicShadowLights: 1, cascades: 1, shadowSize: 1024, ao: false, aoSteps: 0, contactSteps: 0, glossSteps: 0, fogScale: 0.25, fogSteps: 4, fogLights: 0, beamScale: 0.25, beamSteps: 6, beamShadows: false, motes: 0, fxScale: 0.75, bloomLevels: 3, bloomFrom: 0.25, particles: 0.5, anisotropy: 2, detail: false, fullLighting: false, softShadows: false, taa: 5, motionBlur: 0, lightModels: true },
  medium: { tier: 'medium', maxPixels: 1920 * 1080, minScale: 0.6, lightsPerCell: 6, dynamicShadowLights: 3, cascades: 1, shadowSize: 2048, ao: true, aoSteps: 3, contactSteps: 7, glossSteps: 10, fogScale: 0.25, fogSteps: 6, fogLights: 3, beamScale: 0.5, beamSteps: 8, beamShadows: true, motes: 1500, fxScale: 0.75, bloomLevels: 5, bloomFrom: 0.5, particles: 0.8, anisotropy: 4, detail: true, fullLighting: true, softShadows: true, taa: 9, motionBlur: 6, lightModels: false },
  high: { tier: 'high', maxPixels: 2560 * 1440, minScale: 0.6, lightsPerCell: 8, dynamicShadowLights: 6, cascades: 1, shadowSize: 2048, ao: true, aoSteps: 4, contactSteps: 10, glossSteps: 14, fogScale: 0.25, fogSteps: 7, fogLights: 4, beamScale: 0.5, beamSteps: 11, beamShadows: true, motes: 3000, fxScale: 1, bloomLevels: 6, bloomFrom: 0.5, particles: 1, anisotropy: 8, detail: true, fullLighting: true, softShadows: true, taa: 9, motionBlur: 9, lightModels: false },
};

/** Frame budget in milliseconds and the GPU time the dynamic resolution steers towards. */
export const FRAME_MS = 1000 / 60;
export const GPU_TARGET_MS = 12.5;

/**
 * Picks a tier from the GPU time of the startup probe (gpuProbe in renderer.ts).
 *
 * NOT CALIBRATED ON REAL CARDS YET. This is arithmetic, to be replaced by measurements:
 * the probe draws 1280x720 pixels with 96 rounds of about 22 simple instructions (a sine or cosine
 * counts as five), 1.95 billion in all. Divided by what a card can issue (units x clock), at 70% of
 * its peak, plus about 0.3 ms for handing over the work:
 *
 *   RTX 3060 laptop    3840 x 1.5 GHz   0.8 ms   the card the contract names: high
 *   RTX 2060 laptop    1920 x 1.4       1.3      about half of that, so high at a lower render scale
 *   GTX 1650            896 x 1.6       2.2      a quarter of it: medium
 *   Apple M1 (8 core)  1024 x 1.3       2.4      medium
 *   Iris Xe (96 EU)     768 x 1.3       3.1      low
 *   UHD 620             192 x 1.0      14        low
 *
 * High asks 1.3 times the work of medium for a pixel (docs/PERFORMANCE.md, "what each pass costs": 8 lights with shadows
 * against 6, more readings in haze and beams, effects at full size) and may draw 1.8 times as many. Low has 0.36 times the
 * pixels of medium, a shorter light model, half the lights and a third of the triangles. So a line at half the
 * contract's card and one at about a fifth. The probe says nothing about memory speed.
 *
 * A wrong guess is not fatal: dynamic resolution covers a factor of four in pixels, and a tier that
 * fails even then is remembered as too much (see `tooMuch`).
 */
export function tierFromProbe(ms: number): Tier {
  if (ms <= FAST) return 'high';
  if (ms <= 2.7) return 'medium';
  return 'low';
}

const FAST = 1.5;
/** Whether the probe should go on: `asked` times so far, the last `same` of them no better than `best`, for `spent` milliseconds in all. */
export function moreProbing(asked: number, same: number, best: number, spent: number): boolean {
  if (spent > 1500) return false;
  if (asked < 6) return true;
  // Well inside the highest tier: how far no longer matters. Else until the card has had time to wake, and for as long as it still gets faster.
  return best > FAST * 0.7 && (spent < 350 || same < 6);
}

const KEY = 'candlemourn.toomuch.2', ORDER: readonly Tier[] = ['low', 'medium', 'high'], DAY = 864e5;
/** Days a tier stays written off, by how often it has failed. Drivers get better and laptops get plugged in, so never for good. */
const AWAY = [1, 7, 30];
interface Note { card: string; tier: Tier; times: number; until: number }
function note(card: string): Note | null {
  try { const n = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Note | null; return n && n.card === card && ORDER.includes(n.tier) && n.times > 0 && Number.isFinite(n.until) ? n : null; } catch { return null; }
}
/** The tier to start with on this card: the probe's choice, or one below whatever this card has failed at lately. */
export function remembered(card: string, tier: Tier, now = Date.now()): Tier {
  const n = note(card);
  // A date further off than any wait means that the clock was wrong when it was written.
  if (!n || now >= n.until || n.until - now > AWAY[AWAY.length - 1]! * DAY) return ORDER[Math.max(ORDER.indexOf(tier), ORDER.indexOf(roomFor(card) ?? 'low'))]!;
  return ORDER[Math.min(ORDER.indexOf(tier), Math.max(0, ORDER.indexOf(n.tier) - 1))]!;
}
/** Notes that this card could not hold a tier even at its lowest render scale. Counts from the next start, for a day at first. */
export function tooMuch(card: string, tier: Tier, now = Date.now()) {
  const was = note(card), times = Math.min(AWAY.length, was?.tier === tier ? was.times + 1 : 1);
  // alloc-ok: once at most, when a tier has failed for ten seconds
  try { localStorage.setItem(KEY, JSON.stringify({ card, tier, times, until: now + AWAY[times - 1]! * DAY })); } catch { /* blocked storage */ }
}

/**
 * And the other way round: a card that was asleep when it was measured, or whose probe says too little of it, gets a picture simpler than it could have. When it has drawn three
 * minutes with a handful of the dead in the picture, at full size, and never once in between needed more than this many milliseconds, the next start gives it one tier more. Medium to high is 1.3 times the work
 * at the same size, low to medium up to seven times. If that was too much, `tooMuch` says so and has the last word.
 */
export const EASY: Record<Tier, number> = { low: 1.7, medium: 6, high: 0 };
export const EASY_FOR = 180, EASY_CROWD = 5;
const ROOM = 'candlemourn.room.1';
function roomFor(card: string): Tier | null { try { const n = JSON.parse(localStorage.getItem(ROOM) ?? 'null') as { card: string; tier: Tier } | null; return n && n.card === card && ORDER.includes(n.tier) ? n.tier : null; } catch { return null; } }
/** Notes that `tier` was easy for this card. */
export function hasRoom(card: string, tier: Tier) {
  // alloc-ok: once at most, after three minutes without a slow frame
  try { localStorage.setItem(ROOM, JSON.stringify({ card, tier: ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(tier) + 1)] })); } catch { /* blocked storage */ }
}

const LOST = 'candlemourn.lost', SOON = 10 * 60e3;
/** The card stopped answering. Once can happen to anybody; twice within ten minutes, and this tier is noted as too much for it, or the same night would go out again and again. True the second time. */
export function lostCard(card: string, tier: Tier | null, now = Date.now()): boolean {
  let before = NaN;
  try { before = Number(sessionStorage.getItem(LOST) ?? NaN); sessionStorage.setItem(LOST, String(now)); } catch { /* then it can't be told */ }
  if (!(now - before >= 0 && now - before < SOON) || tier === null || tier === 'low') return false;
  tooMuch(card, tier, now);
  return true;
}
