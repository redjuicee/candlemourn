/**
 * What still burns on the Night of the Notice: written by its rules (and by whoever shows it), read by the picture (fx/places/hall.ts, engine/dungeon.ts,
 * engine/mood.ts) and the sounds. Only wishes stand in here: the picture takes its own time over each, so a number may be set at once.
 */
import { HallRoom, HALL_ROOMS } from '../../world/hallnet.ts';

/** More than there are niches. */
export const NAMES_MOST = 80;
const ROOMS = HALL_ROOMS.length;
export const hall = {
  /** By room (HallRoom): how much of it burns, 1 all, 0 nothing. On the way down its small candles go out one by one, and the big lights sink with them. In the Keeping at 0 there is only her lantern. The road has the morning and does not mind. */
  light: new Float32Array(ROOMS).fill(1),
  /** The same as it is seen just now, on its way there. The picture writes it (fx/places/hall.ts), the lights, the air and the sounds go by it. */
  now: new Float32Array(ROOMS).fill(1),
  /** By niche, in the order of `dungeon.notice.niches`: 1 its name is there, 0 it is gone. */
  names: new Uint8Array(NAMES_MOST).fill(1),
  /** How many of them have gone. */
  gone: 0,
  /** 1 the bells ring, 0 they hang still. They come to rest by themselves. */
  bells: 1,
  /** The great candle beats: set to 1 at a beat; the picture lets it sink again. */
  beat: 0,
  /** 1 while the gap on the first shelf is there: which candle he has taken. */
  taken: 0,
  /** Puts out name i, and the light in its niche. */
  out(i: number) { if (i >= 0 && i < NAMES_MOST && hall.names[i]) { hall.names[i] = 0; hall.gone++; } },
  /** Everything burns again. Once, when it begins. */
  reset() { hall.light.fill(1); hall.now.fill(1); hall.names.fill(1); hall.gone = 0; hall.bells = 1; hall.beat = 0; hall.taken = 0; },
};
/** Which room somebody is in, by `roomOf`; -1 for none. No allocation. */
export function hallRoomAt(d: { roomOf: Uint8Array; w: number; notice?: { rooms: readonly { room: number }[] } }, x: number, z: number): number {
  const at = d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 0, rooms = d.notice?.rooms; if (!at || !rooms) return -1;
  for (let i = 0; i < rooms.length; i++) if (rooms[i]!.room === at - 1) return i;
  return -1;
}
export { HallRoom };
