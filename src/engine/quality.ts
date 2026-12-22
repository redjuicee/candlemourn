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
  /** Share of the particle budget that is spawned. */
  particles: number;
  anisotropy: number;
  /** Detail normal maps on characters and the second normal octave on stone. */
  detail: boolean;
}

export const QUALITY: Record<Tier, Quality> = {
  low: { tier: 'low', maxPixels: 1280 * 720, minScale: 0.6, lightsPerCell: 4, dynamicShadowLights: 1, cascades: 1, shadowSize: 1024, ao: false, fogScale: 0.25, fogSteps: 6, fogLights: 0, fxScale: 0.75, bloomLevels: 4, particles: 0.5, anisotropy: 2, detail: false },
  medium: { tier: 'medium', maxPixels: 1920 * 1080, minScale: 0.55, lightsPerCell: 6, dynamicShadowLights: 3, cascades: 1, shadowSize: 2048, ao: true, fogScale: 0.25, fogSteps: 10, fogLights: 3, fxScale: 0.75, bloomLevels: 5, particles: 0.8, anisotropy: 4, detail: true },
  high: { tier: 'high', maxPixels: 2560 * 1440, minScale: 0.5, lightsPerCell: 8, dynamicShadowLights: 6, cascades: 2, shadowSize: 2048, ao: true, fogScale: 0.5, fogSteps: 12, fogLights: 4, fxScale: 1, bloomLevels: 6, particles: 1, anisotropy: 8, detail: true },
};

/** Frame budget in milliseconds and the GPU time the dynamic resolution steers towards. */
export const FRAME_MS = 1000 / 60;
export const GPU_TARGET_MS = 12.5;

/**
 * Picks a tier from the GPU time of the startup probe (see gpuProbe in renderer.ts), which draws a
 * fixed, fill-heavy workload at 1280x720. Thresholds are first guesses until they are calibrated on
 * real graphics cards; docs/BENCHMARKS.md records each calibration.
 */
export function tierFromProbe(ms: number): Tier {
  if (ms <= 2.2) return 'high';
  if (ms <= 6) return 'medium';
  return 'low';
}
