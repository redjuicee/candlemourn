import { Color } from 'three/webgpu';
import { lerp } from '../core/math.ts';
import type { Game } from '../game/game.ts';
import { Transform } from '../game/components.ts';
import type { Pipeline } from './pipeline.ts';
import type { Sky } from './sky.ts';
import type { CameraRig } from './camera.ts';

/** What the picture is made of besides lights: the abbey is cold between its flames, the Late House is warm all through. */
interface Look { fog: Color; density: number; haze: number; tint: Color; night: number; saturation: number; vignette: number; exposure: number; near: number; /** The moon: its colour, and how strong it comes in. */ moon: Color; /** How bright its light hangs in the air. */ shafts: number }
const ABBEY: Look = { fog: new Color(0.05, 0.085, 0.145), density: 0.02, haze: 0.22, tint: new Color(1, 1, 1), night: 1, saturation: 0.94, vignette: 0.32, exposure: 1, near: 1, moon: new Color(0.55, 0.72, 1).multiplyScalar(5.5), shafts: 1.5 };
/** Out of doors under a moon: greener, and the mist lies low on the water. */
const WEIR: Look = { fog: new Color(0.040, 0.092, 0.084), density: 0.020, haze: 0.24, tint: new Color(0.86, 1.02, 0.80), night: 1.08, saturation: 0.98, vignette: 0.34, exposure: 1.06, near: 1, moon: new Color(0.62, 0.92, 0.80).multiplyScalar(4.7), shafts: 0.7 };
/** By AreaId. */
const OUTSIDE: readonly Look[] = [ABBEY, WEIR];
const HOUSE: Look = { fog: new Color(0.075, 0.05, 0.034), density: 0.013, haze: 0.2, tint: new Color(2.5, 1.12, 0.5), night: 0.72, saturation: 1.1, vignette: 0.36, exposure: 1.15, near: 0.92, moon: new Color(0.55, 0.72, 1).multiplyScalar(5.5), shafts: 1.5 };
/** How the lantern burns at home: the hearth is the light there. */
export const LANTERN_AT_HOME = 0.3;
/** How far the camera leans from her towards the middle of the house, 0..1. */
const LEAN = 0.55;
/** And a little towards the near corner, because the lower edge of the picture belongs to the candle and the skills. */
const NEARER = 1.1;
/** Seconds the glow takes to clear once she is through. */
const CLEAR = 0.7;
/** How warm the middle of the picture glows on the sill, and how much of the light goes out of everything meanwhile: the cut happens in the dark of the doorway, not in a white flash. */
const GLOW = 0.075, DARK = 0.82;

/** Going through a door: the wash, the cut of the camera, and the change of weather. Nothing here compiles or uploads anything. */
export class Mood {
  private home: boolean | null = null;
  private wash = 0;
  private outside = ABBEY;

  /** Before the camera moves. */
  before(g: Game, rig: CameraRig, dt: number) {
    this.outside = OUTSIDE[g.run.area] ?? ABBEY;
    const { inside, passing } = g.home, came = inside && this.home !== true;
    if (inside !== this.home) {
      const first = this.home === null;
      this.home = inside;
      if (g.player >= 0 && !inside) rig.snap(Transform.x[g.player]!, Transform.z[g.player]!);
      if (!first) this.wash = 1;
    }
    // At home the camera leans towards the middle of the room, so that the fire is in the picture from every corner.
    const r = inside && g.dungeon.home ? g.dungeon.rooms[g.dungeon.home.room]! : null;
    rig.pull = r ? LEAN : 0;
    if (r) { rig.pullX = r.x + r.w * 0.5 + NEARER; rig.pullZ = r.z + r.d * 0.5 + NEARER; if (came) rig.snap(lerp(Transform.x[g.player]!, rig.pullX, LEAN), lerp(Transform.z[g.player]!, rig.pullZ, LEAN)); }
    if (passing > 0) this.wash = passing * passing;
    else this.wash = Math.max(0, this.wash - dt / CLEAR);
  }
  /** After everybody else has set what they set. */
  after(pipeline: Pipeline, sky: Sky, rig: CameraRig, calm = false) {
    const l = this.home ? HOUSE : this.outside, w = this.wash;
    pipeline.fogTint.value.copy(l.fog); pipeline.fogDensity.value = l.density; pipeline.fogLightStrength.value = l.haze;
    pipeline.saturation.value = l.saturation; pipeline.vignette.value = l.vignette;
    const over = w * w * (3 - 2 * w);
    pipeline.exposure.value = l.exposure * (1 - DARK * over); pipeline.wash.value = calm ? 0 : over * GLOW;
    sky.tint.value.copy(l.tint); sky.color.value.copy(l.moon); pipeline.shaftStrength.value = l.shafts; sky.night.value *= l.night; rig.closer = l.near;
  }
}
