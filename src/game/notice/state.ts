/**
 * How the Night of the Notice stands (docs/NOTICE.md): written only by its rules (jobs/notice.ts), read by its pages, its picture, its sounds, and by the few
 * places in the game that ask what she still has (damage.ts, player/state.ts). It is a small job of its own, JobId.Notice, so the night she left waits as it does for the others.
 */
import { FIVE, HELD_COUNT } from '../data/notice.ts';
import type { Game } from '../game.ts';

/**
 * Gather: the Porch, and one after another they come in. Walk: the way on is open (`notice.door`), she is to go through it. Breath: she is in, and nothing has happened yet (in the Pouring Hall: what Osmer does).
 * Fight: it is on. Asks: somebody stands still and asks what they came for, goes to the wall and sits down. Keeping: the beats. Dark: the last thing has gone, and only her lantern burns. Down: she walks down the eight steps. Out: morning, the last page.
 */
export const Stage = { Gather: 0, Walk: 1, Breath: 2, Fight: 3, Asks: 4, Keeping: 5, Dark: 6, Down: 7, Out: 8 } as const;
/** One of the five: not there yet, beside her, standing still and asking, on the way to the wall, sitting by it. */
export const Is = { Away: 0, Beside: 1, Asks: 2, Goes: 3, Forgotten: 4 } as const;
export const OsmerDoes = { /** Goes along the row. */ Along: 0, /** Takes one candle out of it. */ Takes: 1, /** Melts it into another. */ Melts: 2, /** In the Keeping: with his back to her, busy. */ Busy: 3, /** He looks round, once, when the last thing has gone. */ Looks: 4 } as const;

export const notice = {
  /** In that night at all: false everywhere else. */ on: false,
  /** ClassId of whoever is played. */ cls: 0,
  /** Times it has been told to the end before this one, all six together. */ before: 0,
  stage: 0 as number, /** Seconds in this stage. */ since: 0,
  /** Room in data/notice.ts: where she is; while she walks on, the one she has left. */ room: 0,
  /** Index into dungeon.gates of the way on that stands open now, -1 when none does. */ door: -1,
  /** 0 to 1: how far through this room's fight. */ part: 0,
  /** Seconds since she stood in the Porch. */ seconds: 0,
  /** The five, by the place in which they came in. `turn`: who forgets first, second and so on (places); `gone`: how many have. */
  five: { cls: new Int8Array(FIVE).fill(-1), /** Handles, for world.deref; 0 before they are there. */ ref: new Int32Array(FIVE), is: new Uint8Array(FIVE), /** When they forgot (notice.seconds), and in which room. */ at: new Float32Array(FIVE), room: new Int8Array(FIVE).fill(-1) },
  turn: new Int8Array(FIVE), gone: 0, /** The place of whoever is asking now, or -1. */ asks: -1,
  /** Names in the niches that have gone out, from the far end. */ out: 0, /** The bells have stopped. */ hushed: false,
  /** By Held in data/notice.ts: 1 she still has it. The skills and the four things of the page from the start, a gift from when it comes over to her. */
  held: new Uint8Array(HELD_COUNT),
  /** In the order in which they went: `went[0..lost)`. */ went: new Int8Array(HELD_COUNT).fill(-1), lost: 0,
  /** The two that are held out to her (Held), -1 while nothing is; the left one goes when nobody says anything. `goes`: 0 or 1, what she has said so far (she may change her mind until the beat), -1 nothing yet. `until`: game time of the beat that takes one of them. */
  offer: new Int8Array(2).fill(-1), goes: -1, until: 0,
  /** Beats so far; game time of the next; how fast the clock of the beats goes now (1, less while her lantern is full). */ beats: 0, next: 0, pace: 1,
  /** Seconds held in the Keeping: the score. */ kept: 0,
  /** When it is over: whether she went out (else the last skill had gone); best of this class before tonight; whether this is better; what was held on to to the last (Held, the one that was spared most often); what lies in the cupboard now (uid, 0 for nothing). */
  wentOut: false, was: 0, best: false, longest: -1, gift: 0,
  /** How often each was held out and kept: what `longest` goes by. */ spared: new Uint8Array(HELD_COUNT),
};

/** Whether the notice hangs in the Late House at all. Until this is true only ?notice goes there. */
export const NOTICE_OPEN: boolean = false;
/** It hangs inside the door, since the evening on which Ida said a name. */
export const pinned = (g: Game) => NOTICE_OPEN && g.home.inside && g.home.told >= 6 && g.run.job === 0 && !g.run.leaf;

/** Whether she still has it: true everywhere but in that night, so the pages may simply ask. */
export const has = (held: number) => !notice.on || notice.held[held] === 1;

/** What the page asks: this one of the two goes (0 the left, 1 the right). Again as often as one likes, until the beat. */
export const letGo = (i: 0 | 1) => { wish.goes = i; };
/** Read by the rules and by nobody else. */
export const wish = { goes: -1, /** She would have gone out: 1 before the Keeping, 2 in it (gifts.ts). */ fell: 0 };

/**
 * Ev.Notice, by `c`. a: whose body or -1, x/z: where, the rest as written here.
 * Begins: she stands in the Porch (b: ClassId, v: times told before). Comes: one of the five comes in (a, b: ClassId, v: place 0 to 4). Door: the way on opens (b: gate, v: the room it leads to). Enters: she is in a room (b: Room).
 * Osmer: he does something (b: OsmerDoes). SitsUp: the first of them sits up (a). Fight: the rest do (b: Room). Bells: they stop, in the middle. Name: a name goes out (b: which niche, v: how many of them are left). Quiet: a room's fight is over (b: Room).
 * Asks: somebody stands still (a, b: ClassId, v: which of the five it is, 0 to 4, in the order of forgetting). Forgets: has gone and sat down by the wall (the same). Gift: what they could do is hers now (a: her, b: ClassId, dx/dz: from where: x + dx, z + dz).
 * Does: a gift does what it does (a: to whom or -1, b: ClassId whose it was, v: how far it reaches; bees: dx/dz the way to whoever they go to). HelpedUp: she would have gone out, and somebody had her by the arm (a: who, b: ClassId or -1).
 * Offer: two things are held out (b: the left, v: the right, w: seconds until the beat). Says: she has said which goes (b: 0 or 1, v: Held). Beat: it goes (b: Held, v: how many things are left, w: seconds to the next beat).
 * Last: it is over (b: 1 she went out, 0 the last skill has gone; v: seconds held). Dark: only her lantern (x, z). Step: she is on a step of the way down (b: 0 to 7). Out: she is out, and it is morning (v: seconds held, b: 1 when it is her best).
 */
export const NoticeNews = { Begins: 0, Comes: 1, Door: 2, Enters: 3, Osmer: 4, SitsUp: 5, Fight: 6, Bells: 7, Name: 8, Quiet: 9, Asks: 10, Forgets: 11, Gift: 12, Does: 13, HelpedUp: 14, Offer: 15, Says: 16, Beat: 17, Last: 18, Dark: 19, Step: 20, Out: 21 } as const;
