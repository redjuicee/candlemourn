import { Matrix4, Vector2, type PerspectiveCamera } from 'three/webgpu';
import { uniform } from './tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * One picture after the other: where the camera stood for the last one, by which part of a pixel this one is shifted, and how far the last one can be trusted.
 * What the card does with it is in pipeline.ts ("over time").
 */

/** The radical inverse: 0..1, evenly spread however many are taken. */
export function halton(i: number, base: number): number { let f = 1, r = 0; for (let n = i; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; }
/** After so many pictures the shifts begin again, and a picture that stands still is finished. */
export const TURNS = 16;
/** The shifts, in pixels, x and y by turns: they come to nothing in all, or the picture would lean to one side. */
export const SHIFTS: Float32Array = (() => {
  const s = new Float32Array(TURNS * 2); let x = 0, y = 0;
  for (let i = 0; i < TURNS; i++) { s[i * 2] = halton(i + 1, 2) - 0.5; s[i * 2 + 1] = halton(i + 1, 3) - 0.5; x += s[i * 2]! / TURNS; y += s[i * 2 + 1]! / TURNS; }
  for (let i = 0; i < TURNS; i++) { s[i * 2] = s[i * 2]! - x; s[i * 2 + 1] = s[i * 2 + 1]! - y; }
  return s;
})();

/** Metres the camera goes from one picture to the next at which nothing of the last one is of use any more: a door, the walk home, another stair. */
export const CUT = 3;
/** The most the last pictures count for. Eleven or twelve of them are in what is seen. */
export const MOST = 0.92;
/** How much of the last pictures stays, `n` pictures after a cut: all of them count alike until there are enough. */
export function trust(n: number, held: boolean): number {
  if (n <= 0) return 0;
  if (held) return n >= TURNS ? 1 : 1 - 1 / (n + 1);
  return Math.min(MOST, 1 - 1 / (n + 1));
}

/** Share of a 60th of a second during which the shutter is open. */
export const SHUTTER = 0.35;
/** What a pixel's way from one picture to the next is multiplied with for how long its streak is: the same streak at any frame rate. */
export function shutter(seconds: number): number { return seconds > 0 ? Math.min(2, SHUTTER / (60 * seconds)) : 0; }

/**
 * What a moving body writes for each of its pixels: its way since the last picture and who it is, in two half floats. Each way goes in as its root, -1 to 1 for MOST_PIXELS of the full
 * size, because a short one has to be right to a thirtieth of a pixel: what is wrong with it adds up over a dozen pictures. Where nobody wrote, x is 0, and the way follows from the
 * depth. x is moved by DRAWN; y as well, and by HERO for whoever is played, who is never blurred; NEW in its place says that it was not there before.
 */
export const DRAWN = 2, HERO = 4, NEW = 32, MOST_PIXELS = 60;
/** The two halves of that, for a test: the shader says the same (Pipeline.trail, Pipeline.wayOf). */
export const packWay = (v: number): number => Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v) / MOST_PIXELS)) + DRAWN;
export const unpackWay = (x: number): number => (x - DRAWN) * Math.abs(x - DRAWN) * MOST_PIXELS;

/** Metres between two pictures that nobody walks, runs or is thrown: whoever is that much further on was set down there. */
export const LEAP = 1.6;
/** Where a body's last pose lies: the row it had, or -1 for whoever was not in the last picture, is somebody else by now, or was set down here. `far2`: how far it has come, squared. */
export function rowBefore(row: number, refWas: number, ref: number, far2: number): number { return row >= 0 && refWas === ref && far2 <= LEAP * LEAP ? row : -1; }

/** Added to a pixel's place for its dice, so that they fall differently in each picture and a few of them make a true mean. */
export const TURN = uniform(0) as N;

export class Eyes {
  /** From a place as the camera of this picture sees it to where the last picture had it (clip space). */ readonly back = uniform(new Matrix4()) as N;
  /** From the world to this picture and to the last one, neither of them shifted. */ readonly now = uniform(new Matrix4()) as N; readonly was = uniform(new Matrix4()) as N;
  /** The shift of this picture, in its own pixels, x to the right and y down. */ readonly shift = uniform(new Vector2()) as N;
  /** How far the floor in the middle of the picture has moved, in pixels of the full size. */ readonly pan = uniform(new Vector2()) as N;
  /** Metres along the camera's axis to the floor. */ away = 18;
  /** `trust` of this picture; and 1 while nothing moves at all, when it is added up and never cut. */ readonly old = uniform(0) as N; readonly held = uniform(0) as N;
  /** Which of the two histories is written this time. */ side = 0;
  /** Pictures since the last cut, and ever. */ n = 0; drawn = 0;
  /** Nothing moves: a photograph, or a picture for the bench. */ still = false;
  private next = 0; private keptX = 0; private keptY = 0;
  private readonly place = new Float64Array(3); private readonly inverse = new Matrix4();

  /** Nothing of the last pictures is used for the next one. */
  cut() { this.n = 0; }

  /** Before the scene is drawn, `w` by `h` pixels of `fullW` by `fullH`: shifts the camera. */
  open(camera: PerspectiveCamera, w: number, h: number, fullW: number, fullH: number) {
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements, p = this.place, dx = m[12]! - p[0]!, dy = m[13]! - p[1]!, dz = m[14]! - p[2]!, far2 = dx * dx + dy * dy + dz * dz;
    if (far2 > CUT * CUT) this.cut();
    p[0] = m[12]!; p[1] = m[13]!; p[2] = m[14]!;
    // The eye may be moved while time stands still: then it is a picture like any other, and begins to gather afterwards.
    const held = this.still && far2 < 1e-10; if (this.still && !held && this.n > 3) this.n = 3;
    const was = this.was.value as Matrix4, now = this.now.value as Matrix4;
    was.copy(now); now.multiplyMatrices(camera.projectionMatrix, this.inverse.copy(camera.matrixWorld).invert());
    if (this.n === 0) was.copy(now);
    (this.back.value as Matrix4).multiplyMatrices(was, camera.matrixWorld);
    this.old.value = trust(this.n, held); this.held.value = held ? 1 : 0;
    // Where the camera's axis meets the floor, or 18 m off.
    { const away = m[9]! > 0.15 ? Math.min(40, m[13]! / m[9]!) : 18, e = (this.back.value as Matrix4).elements, cw = -e[11]! * away + e[15]!; (this.pan.value as Vector2).set((e[8]! * away - e[12]!) / cw * 0.5 * fullW, (e[13]! - e[9]! * away) / cw * 0.5 * fullH); this.away = away; }
    const i = (held || (this.still && this.n === 0) ? this.n : this.next) % TURNS, jx = SHIFTS[i * 2]!, jy = SHIFTS[i * 2 + 1]!; this.next = (this.next + 1) % TURNS;
    (this.shift.value as Vector2).set(jx, jy); TURN.value = i * 5.588238;
    const e = camera.projectionMatrix.elements; this.keptX = e[8]!; this.keptY = e[9]!;
    e[8] = this.keptX - (2 * jx) / w; e[9] = this.keptY + (2 * jy) / h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  /** Once the scene and whoever moves in it are drawn: the camera as it was. */
  shut(camera: PerspectiveCamera) {
    const e = camera.projectionMatrix.elements; e[8] = this.keptX; e[9] = this.keptY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  /** The picture is finished. */
  done() { this.n++; this.drawn++; this.side ^= 1; }
}
