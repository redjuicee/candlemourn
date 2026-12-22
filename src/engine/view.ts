import type { PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import type { Game } from '../game/game.ts';
import type { LightGrid } from './lights.ts';
import type { Quality } from './quality.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** What presentation code (characters, dungeon, effects, sound, UI) gets to work with. */
export interface View {
  renderer: WebGPURenderer;
  quality: Quality;
  camera: PerspectiveCamera;
  /** Opaque, lit world: writes depth, casts shadows. */
  scene: Scene;
  /**
   * Transparent effects. Drawn after the scene into their own HDR target with premultiplied alpha and
   * no depth buffer: materials must use `softDepth` (engine/pipeline.ts) to hide behind and fade into
   * the world. Nothing here receives scene lights; sample `lights.irradianceAt` in the vertex stage.
   */
  fxScene: Scene;
  lights: LightGrid;
  /** Seconds of presentation time, for shaders and flicker. A TSL uniform node. */
  time: any;
  /** Multiplied into camera shake; the camera adds this up and lets it decay. */
  shake(strength: number, seconds: number): void;
  /** Where the camera looks on the floor, after smoothing. */
  focusX: number; focusZ: number;
}

/** Reads the simulation, draws it. `alpha` is how far we are between the last two steps; `dt` is real seconds. */
export interface Presenter { name: string; init(v: View, g: Game): void | Promise<void>; frame(v: View, g: Game, alpha: number, dt: number): void; /** Called for a new run. */ reset?(v: View, g: Game): void }
