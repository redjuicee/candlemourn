/** Quality tiers. Every number that trades looks for speed lives here and nowhere else. */
export type Tier = 'low' | 'medium' | 'high';

export interface Quality {
  tier: Tier;
  /** Largest internal render size, in pixels. The canvas is upscaled from this. */
  maxPixels: number;
  /** Lowest render scale the dynamic resolution may use. */
  minScale: number;
  /** Point lights evaluated per pixel. */
  lightsPerCell: number;
  /** Lights whose polar shadow map is redrawn every frame. */
  dynamicShadowLights: number;
  cascades: number;
  shadowSize: number;
  ao: boolean;
  /** Fraction of the internal size. */
  fogScale: number;
  fogSteps: number;
  fogLights: number;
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
  /** Sharpens after the upscale, four samples on every pixel of the window. FXAA is always on. */
  sharpen: boolean;
  /** Draws the lighter triangles everywhere, not only into shadows. */
  lightModels: boolean;
}

export const QUALITY: Record<Tier, Quality> = {
  low: { tier: 'low', maxPixels: 1152 * 648, minScale: 0.55, lightsPerCell: 3, dynamicShadowLights: 1, cascades: 1, shadowSize: 1024, ao: false, fogScale: 0.25, fogSteps: 5, fogLights: 0, fxScale: 0.75, bloomLevels: 3, bloomFrom: 0.25, particles: 0.5, anisotropy: 2, detail: false, fullLighting: false, softShadows: false, sharpen: false, lightModels: true },
  medium: { tier: 'medium', maxPixels: 1920 * 1080, minScale: 0.55, lightsPerCell: 6, dynamicShadowLights: 3, cascades: 1, shadowSize: 2048, ao: true, fogScale: 0.25, fogSteps: 10, fogLights: 3, fxScale: 0.75, bloomLevels: 5, bloomFrom: 0.5, particles: 0.8, anisotropy: 4, detail: true, fullLighting: true, softShadows: true, sharpen: true, lightModels: false },
  high: { tier: 'high', maxPixels: 2560 * 1440, minScale: 0.5, lightsPerCell: 8, dynamicShadowLights: 6, cascades: 2, shadowSize: 2048, ao: true, fogScale: 0.5, fogSteps: 12, fogLights: 4, fxScale: 1, bloomLevels: 6, bloomFrom: 0.5, particles: 1, anisotropy: 8, detail: true, fullLighting: true, softShadows: true, sharpen: true, lightModels: false },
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
 * High asks roughly twice the work of medium for a pixel (8 lights with shadows against 6, two shadow
 * cascades against one, fog at four times the pixels, effects at full size) and may draw 1.8 times as
 * many. Low has 0.36 times the pixels of medium, a shorter light model, half the lights and a third of the
 * triangles. So a line at half the
 * contract's card and one at about a fifth. The probe says nothing about memory speed.
 *
 * A wrong guess is not fatal: dynamic resolution covers a factor of four in pixels, and a tier that
 * fails even then is remembered as too much (see `tooMuch`).
 */
export function tierFromProbe(ms: number): Tier {
  if (ms <= 1.5) return 'high';
  if (ms <= 2.7) return 'medium';
  return 'low';
}

const KEY = 'candlemourn.toomuch.1', ORDER: readonly Tier[] = ['low', 'medium', 'high'];
/** The tier to start with on this card: the probe's choice, or one below whatever this card has failed at before. */
export function remembered(card: string, tier: Tier): Tier {
  try { const [name, failed] = (localStorage.getItem(KEY) ?? '').split('|'); if (name === card) return ORDER[Math.min(ORDER.indexOf(tier), Math.max(0, ORDER.indexOf(failed as Tier) - 1))] ?? tier; } catch { /* blocked storage */ }
  return tier;
}
/** Notes that this card could not hold a tier even at its lowest render scale. Counts from the next start. */
export function tooMuch(card: string, tier: Tier) {
  // alloc-ok: once at most, when a tier has failed for ten seconds
  try { localStorage.setItem(KEY, `${card}|${tier}`); } catch { /* blocked storage */ }
}
