/** What docs/NIGHTS.md sounds like: dishes, kindnesses, the well-remembered, stubs of candle, and the first breath of an odd night. */
import { Find, LIKE_KIND } from '../../game/data/finds.ts';
import { Ev } from '../../core/events.ts';
import { Elite, Transform } from '../../game/components.ts';
import { Condition, Kind, KINDNESS_COUNT, Trait } from '../../game/data/nights.ts';
import { Happen, Now } from '../../game/data/happenings.ts';
import { Did, scene } from '../../game/systems/scenes.ts';
import type { Game } from '../../game/game.ts';
import { AskedNews } from '../../game/systems/asked.ts';
import { Group, soundId as id, type Mixer } from '../mixer.ts';
import type { SoundName } from '../sounds.ts';
import { WEATHERS } from '../../game/data/weather.ts';
import { sky, tonight } from '../../game/weather.ts';
import { AskedTunes } from './askedtunes.ts';

const set = id('kindSet'), taken = id('kindTaken'), some = id('kindSome'), log = id('kindLog'), come = id('kindDogCome'), bite = id('kindDogBite'), down = id('kindDogDown'), up = id('kindDogUp'), back = id('kindBack');
const there = id('traitThere'), gone = id('traitGone'), plates = id('traitPlates'), platesUp = id('traitPlatesUp'), twice = id('traitTwice'), stove = id('traitStove'), cold = id('traitCold'), door = id('traitDoor'), through = id('traitThrough'), care = id('traitCare');
const twins = id('traitTwins'), grown = id('traitGrown'), call = id('traitCall'), draw = id('traitDraw'), fuse = id('traitFuse'), bang = id('traitBang');
const stubOut = id('stubOut'), stubLit = id('stubLit'), deeper = id('nightDeeper'), noMoon = id('nightNoMoon'), thunder = id('nightThunder'), fog = id('nightFog');
const bell = id('bell'), board = id('cupboard'), lost = id('gutter'), purse = id('purse'), alight = id('relit'), page = id('uiOpen'), sigh = id('sigh');
const pluck = id('tuneString'), card = id('cardDown'), drop = id('wellDrop'), pencil = id('pencil'), chair = id('kindChair');
/** What the fiddler was to have played: a note for every step she gets right, as rates of one string. */
const TUNE = [0, 4, 7, 4, 5, 9, 7, 5, 4, 7, 4, 2, 2, 0].map((n) => 0.75 * 2 ** (n / 12));
const does = id('findDoes'), year = id('yearNotch'), fonder = id('fonder'), seal = id('deedSeal');
/** When a find last said something small of its own. */
let quietly = -9;
/** What a kindness does by itself, by its index. */
const OWN: Partial<Record<number, SoundName>> = {
  [Kind.chestnuts]: 'kindChestnut', [Kind.thread]: 'kindThread', [Kind.milk]: 'kindMilk', [Kind.elbows]: 'kindElbow', [Kind.saidTwice]: 'kindTwice', [Kind.chair]: 'kindChair', [Kind.smallLights]: 'kindLight', [Kind.window]: 'kindWindow',
  [Kind.nettles]: 'kindNettle', [Kind.firstFree]: 'kindGlass', [Kind.soup]: 'kindSoup', [Kind.kindWord]: 'kindWord', [Kind.oneMoreLog]: 'kindLog', [Kind.oneForLuck]: 'kindBell', [Kind.familyStone]: 'kindThread', [Kind.goodSoil]: 'kindEarth', [Kind.digAgain]: 'kindEarth',
};
const DOES = Int16Array.from({ length: KINDNESS_COUNT }, (_, k) => (OWN[k] ? id(OWN[k]) : some));
/** Seconds into a sound at which the blow falls. */
const DOOR = 0.8, DRAW = 0.9, FUSE = 1.1, KNOCK = 0.6, BACK = 0.72;
const before = (now: number, lands: number, lead: number) => now + Math.max(0, lands - lead);

export class NightSounds {
  /** Stubs of candle as they were last known, and whether this night still has to be told how it begins. */
  private stubs = 0; private fresh = false; private readonly tunes = new AskedTunes();
  /** Flashes that have had their thunder. */ private struck = 0;
  begin(g: Game) { this.struck = sky.strikes; this.tunes.begin(); this.stubs = g.run.stubs; this.fresh = g.level.seconds < 1; }
  frame(m: Mixer, g: Game) {
    this.tunes.frame(m, g);
    // The nearer, the sooner and the louder. Under everything: it is outside.
    if (sky.strikes !== this.struck) { this.struck = sky.strikes; if (!g.home.inside) m.play(thunder, 1.15 - 0.17 * sky.far, 1.08 - sky.far * 0.06, sky.strikes % 2 ? -0.35 : 0.35, 2600 - sky.far * 450, m.ctx.currentTime + sky.far, Group.Room); }
    if (!this.fresh) return;
    this.fresh = false;
    if (g.level.seconds > 4) return;
    const c = g.run.notice ? g.run.notice.condition : -1, late = g.run.depth > 0 ? 1.6 : 0.3, now = m.ctx.currentTime;
    if (g.run.depth > 0) { m.play(deeper, 1); m.duck(0.35, 3.2); }
    if (c === Condition.noMoon) m.play(noMoon, 1, 1, 0, 18000, now + late, Group.Room); else if (c === Condition.fog) m.play(fog, 1, 1, -0.3, 18000, now + late, Group.Room);
  }

  /** What goes on aside from the way. `what`: Now, `of`: Happen. Borrowed from what is there already. */
  private happens(m: Mixer, what: number, of: number, x: number, z: number, v: number, area: number) {
    if (what === Now.Done) { m.playAt(of === Happen.letter ? page : taken, x, z); m.duck(0.5, 1.2); return; }
    if (what === Now.Over) { m.playAt(sigh, x, z, 2); return; }
    switch (of) {
      // A hand bell, a gong a good deal lower, a triangle.
      case Happen.gong: if (what === Now.Begins) { m.playAt(bell, x, z, 2.4, area === 0 ? 1.9 : area === 1 ? 0.8 : 3.2); m.duck(0.4, 2.4); } break;
      case Happen.dinner: m.playAt(board, x, z); break;
      case Happen.change: m.playAt(purse, x, z); break;
      case Happen.breath: if (v > 0) m.playAt(alight, x, z, 0.7, 1.3); else m.playAt(lost, x, z, 0.8); break;
      case Happen.dog: m.playAt(what === Now.Begins ? up : down, x, z); break;
      case Happen.draught: m.play(lost, 1, 0.7); m.duck(0.3, 2); break;
      case Happen.cake: if (what === Now.Begins) m.playAt(alight, x, z, 0.8, 1.1); else if (v === Did.Step) { m.playAt(pluck, x, z, 2.2, TUNE[(scene.danced + TUNE.length - 1) % TUNE.length]!); m.playAt(pluck, x, z, 1.1, TUNE[(scene.danced + TUNE.length - 1) % TUNE.length]! * 0.5); } else if (v === Did.Puff) m.playAt(lost, x, z, 1.3); else m.playAt(chair, x, z, 0.8); break;
      case Happen.cards: m.playAt(card, x, z); if (what === Now.Step && v === Did.Lost) m.playAt(purse, x, z, 0.6, 0.8, m.ctx.currentTime + 0.3); break;
      case Happen.well: if (what === Now.Step && v === Did.Drop) m.playAt(drop, x, z, 1.4); else m.playAt(v === Did.Wrong ? sigh : some, x, z, 1.2, 0.8); break;
      case Happen.likeness: m.playAt(pencil, x, z); break;
      default: m.playAt(some, x, z);
    }
  }

  /** True when the event was one of its own. */
  event(m: Mixer, g: Game, i: number): boolean {
    const ev = g.events, a = ev.a[i]!, b = ev.b[i]!, c = ev.c[i]!, x = ev.x[i]!, z = ev.z[i]!;
    switch (ev.type[i]) {
      case Ev.Offered: m.playAt(set, x, z); return true;
      case Ev.Kindness: m.playAt(taken, x, z); m.duck(0.4, 1.6); return true;
      case Ev.Kind:
        if (c === Kind.dog) { m.playAt(b === 1 ? bite : b === 2 ? down : b === 3 ? up : come, x, z); return true; }
        if (c === Kind.oneMoreLog) { m.play(log, 1); m.duck(0.12, 2.8); return true; }
        if (c === Kind.fullCircles) { m.playAt(back, x, z, 1, 1, before(m.ctx.currentTime, ev.w[i]!, BACK)); return true; }
        m.playAt(DOES[c] ?? some, x, z);
        return true;
      case Ev.Find: { const k = LIKE_KIND[c] ?? -1; if (ev.v[i]! < 0) { if (ev.v[i]! <= -1 || c === Find.heldOut) m.playAt(does, x, z, 0.9); }
        // It is in the hand again: heard every time, for the next throw waits on it.
        else if ((c === Find.comesHome || c === Find.throwStaff) && ev.v[i]! > 0) m.playAt(does, x, z, 1, 1.3);
        else if (k >= 0) { m.playAt(DOES[k] ?? some, x, z); m.playAt(does, x, z, 0.8); } else if (Math.abs(m.ctx.currentTime - quietly) > 0.6) { quietly = m.ctx.currentTime; m.playAt(does, x, z, 0.4); } return true; }
      case Ev.Way: if (g.events.c[i] === 0) { m.play(year, 1, 1.12, 0, 18000, m.ctx.currentTime + 0.2); m.duck(0.4, 2); } return true;
      case Ev.Year: m.play(year, 1, 1, 0, 18000, m.ctx.currentTime + 0.3); m.duck(0.35, 2.2); return true;
      case Ev.Fond: m.play(fonder, 1); m.duck(0.5, 1.6); return true;
      // It is written down once the fight has had its say.
      case Ev.Deed: m.play(seal, 1, 1, 0, 18000, m.ctx.currentTime + 0.5); m.duck(0.5, 1.8); return true;
      case Ev.Happen: this.happens(m, b, c, x, z, ev.v[i]!, g.run.area); return true;
      case Ev.Asked: if (c === AskedNews.Found) this.tunes.found(m, ev.v[i]!); else if (c === AskedNews.Took || c === AskedNews.Gave) m.playAt(board, x, z, 0.8); return true;
      case Ev.Remembered: m.playAt(there, x, z); m.duck(0.4, 1.8); return true;
      case Ev.TraitDone: this.trait(m, a, c, x, z, ev.v[i]!, ev.w[i]!, m.ctx.currentTime, g); return true;
      case Ev.Stub: { const less = c < this.stubs; this.stubs = c; m.play(less ? stubOut : stubLit, 1, 1, 0, 18000, less ? m.ctx.currentTime + 0.7 : 0); m.duck(0.15, 3); return true; }
      case Ev.Death: if (a >= 0 && g.world.isAlive(a) && g.world.has(a, Elite)) { m.playAt(gone, x, z, 1, 1, m.ctx.currentTime + 0.1); m.duck(0.35, 2.2); } return false;
      default: return false;
    }
  }
  private trait(m: Mixer, e: number, k: number, x: number, z: number, r: number, wait: number, now: number, g: Game) {
    switch (k) {
      // With a radius they break; without one they stand again.
      case Trait.plates: m.playAt(r > 0 ? plates : platesUp, x, z); break;
      case Trait.twice: m.playAt(twice, x, z, 1, 1, before(now, wait, KNOCK), Group.Warn); break;
      case Trait.stove: m.playAt(stove, x, z); break;
      case Trait.cold: { const p = g.player, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z; if (dx * dx + dz * dz < r * r) m.playAt(cold, x, z); break; }
      case Trait.backDoor: if (wait > 0) this.big(m, door, x, z, now, wait, DOOR); else { const live = e >= 0 && g.world.isAlive(e); m.playAt(through, live ? Transform.x[e]! : x, live ? Transform.z[e]! : z); } break;
      case Trait.lookedAfter: m.playAt(care, x, z); break;
      case Trait.twins: m.playAt(twins, x, z); m.duck(0.5, 0.8); break;
      case Trait.toldNot: m.playAt(grown, x, z); break;
      case Trait.knewAll: m.playAt(call, x, z, 1, 1, 0, Group.Warn); m.duck(0.5, 1.2); break;
      case Trait.letGo: this.big(m, draw, x, z, now, wait, DRAW); break;
      case Trait.temper: this.big(m, fuse, x, z, now, wait, FUSE); m.playAt(bang, x, z, 1, 1, now + wait); break;
      default:
    }
  }
  private big(m: Mixer, sound: number, x: number, z: number, now: number, wait: number, lead: number) {
    m.playAt(sound, x, z, 1, 1, before(now, wait, lead), Group.Warn);
    const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz < 196) m.heed(wait);
  }
}
/** The air of tonight: wind, how much of it is let through, and the flames, as shares of the usual. */
export interface Tonight { wind: number; cutoff: number; flame: number; /** Rain on whatever is overhead. */ rain?: number }
const USUAL: Tonight = { wind: 1, cutoff: 1, flame: 1 }, STILL: Tonight = { wind: 0.5, cutoff: 0.7, flame: 1.9 }, THICK: Tonight = { wind: 1.15, cutoff: 0.5, flame: 0.7 };
/** By AreaId, for each weather (game/data/weather.ts). */
const AIRS: readonly (readonly Tonight[])[] = WEATHERS.map((rows) => rows.map((w) => ({ wind: w.wind, cutoff: w.cutoff, flame: 1, rain: w.rain })));
export const tonightsAir = (g: Game): Tonight => { if (tonight.id > 0 && !g.home.inside) return AIRS[tonight.area]?.[tonight.id - 1] ?? USUAL; const c = g.home.inside || !g.run.notice ? -1 : g.run.notice.condition; return c === Condition.noMoon ? STILL : c === Condition.fog ? THICK : USUAL; };
