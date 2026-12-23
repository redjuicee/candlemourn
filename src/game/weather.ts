/**
 * Which weather it is tonight. Settled once, before anything is loaded (main.ts), out of the night's seed alone, so that a night that is gone on with is the same night;
 * the rules never ask. Pictures and tests can ask for one: ?weather=1.
 */
import { LIGHTNING, WEATHERS, type WeatherRow } from './data/weather.ts';

export const tonight = { /** 0 the place's own face, 1 or 2. */ id: 0, area: 0 };
/** What the sky is doing at this moment, for the picture and the sound: lightning 0..1, how many flashes there have been, how far off the last was in seconds, and the wind 0..1. */
export const sky = { flash: 0, strikes: 0, far: 2, gust: 0, next: 0, at: -9 };

const mixed = (n: number) => { let h = Math.imul(n ^ 0x2f6b1d35, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
export const rowOf = (area: number, id: number): WeatherRow | null => (id > 0 ? WEATHERS[area]?.[id - 1] ?? null : null);
/** The row of tonight, null for the face of the place. */
export const weatherNow = () => rowOf(tonight.area, tonight.id);
/** One in three each. One that is switched off is the place's own face again. */
export function weatherFor(seed: number, area: number): number { const id = mixed(seed * 7 + area) % 3; return rowOf(area, id)?.on ? id : 0; }
export interface AskedOf { /** By AreaId: how many nights have been brought to an end there. */ candles: readonly number[]; /** Tonight's is one of them already: its last page is opened again. */ done: boolean; /** A job, or a notice that changes the air itself. */ busy: boolean }
/** Somebody's first night in a place is as the place is, and so is one on which something else has its hand on the light. */
export function settle(seed: number, area: number, q: AskedOf, asked = -1) {
  tonight.area = area; tonight.id = asked >= 0 ? (rowOf(area, asked) ? asked : 0) : q.busy || (q.candles[area] ?? 0) - (q.done ? 1 : 0) <= 0 ? 0 : weatherFor(seed, area);
  sky.flash = 0; sky.strikes = 0; sky.gust = 0; sky.next = LIGHTNING.from * 0.5; sky.at = -9;
}
/** Two soft swells, the second lower: never more than two in a second, and never sharp. `s` seconds after it began. */
const swell = (s: number, at: number, up: number, down: number) => (s < at ? 0 : s < at + up ? (s - at) / up : Math.max(0, 1 - (s - at - up) / down) ** 2);
/** `time` of the game, which stands still when the game does. `calm`: less flashing was asked for, and there is none; the thunder still comes. */
export function skyAt(time: number, calm: boolean) {
  const row = weatherNow();
  sky.gust = 0.5 + 0.5 * Math.sin(time * 0.53 + Math.sin(time * 0.21) * 1.8) * (0.75 + 0.25 * Math.sin(time * 1.9));
  if (!row?.thunder) { sky.flash = 0; return; }
  if (time < sky.at) sky.at = -9;
  if (sky.next > time + LIGHTNING.to) sky.next = time + LIGHTNING.from;
  if (time >= sky.next) {
    sky.at = time; sky.strikes++;
    const h = mixed(sky.strikes * 31 + (time | 0)) / 4294967296, w = mixed(sky.strikes * 77 + 5) / 4294967296;
    sky.far = LIGHTNING.thunder[0] + (LIGHTNING.thunder[1] - LIGHTNING.thunder[0]) * w; sky.next = time + LIGHTNING.from + (LIGHTNING.to - LIGHTNING.from) * h;
  }
  const s = time - sky.at;
  sky.flash = calm || s > LIGHTNING.lasts ? 0 : Math.max(swell(s, 0, 0.10, 0.34), 0.6 * swell(s, 0.52, 0.10, 0.33));
}
