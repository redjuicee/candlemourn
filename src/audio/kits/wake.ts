/** The Wake, heard: the green sounds like the Long Field, and whoever comes to it brings the sounds of the place they come from. */
import { MODEL_FILES, ModelId } from '../../game/ids.ts';
import type { Game } from '../../game/game.ts';
import type { SoundStage } from '../index.ts';
import type { Mixer } from '../mixer.ts';
import { field } from './field.ts';
import type { PlaceSounds } from './place.ts';
import { school } from './school.ts';
import { weir } from './weir.ts';

const { Drowned, Eelwife, Lockman, Monitor, Slate } = ModelId;
const rows: PlaceSounds = school;
const of = (model: number): PlaceSounds => (model === Drowned || model === Eelwife || model === Lockman ? weir : model === Monitor || model === Slate ? rows : field);
const pick = (what: 'hit' | 'fall' | 'notice') => Int16Array.from(MODEL_FILES, (_, i) => of(i)[what][i]!);
class Wake implements PlaceSounds {
  readonly hit = pick('hit'); readonly fall = pick('fall'); readonly notice = pick('notice');
  begin(g: Game) { field.begin(g); weir.begin(g); school.begin(g); }
  step(m: Mixer, g: Game, e: number, model: number, mine: boolean, foot: number, x: number, z: number) { return of(mine ? 0 : model).step(m, g, e, model, mine, foot, x, z); }
  warned(m: Mixer, who: number, model: number, skill: number, shape: number, x: number, z: number, lands: number, size: number) { return of(model).warned(m, who, model, skill, shape, x, z, lands, size); }
  impact(m: Mixer, who: number, skill: number, x: number, z: number, size: number) { return field.impact(m, who, skill, x, z, size) || weir.impact(m, who, skill, x, z, size) || rows.impact(m, who, skill, x, z, size); }
  event(m: Mixer, g: Game, i: number) { return field.event(m, g, i) || weir.event(m, g, i) || school.event(m, g, i); }
  gesture() {}
  frame(s: SoundStage, g: Game, dt: number) { field.frame(s, g, dt); }
}
export const wakeSounds: PlaceSounds = new Wake();
