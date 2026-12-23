/**
 * The interface. Reads the simulation, draws ledger paper and one candle over it.
 *
 *   import { uiPresenter, openTitle } from './ui/index.ts';
 *   const title = openTitle();            // as early as possible
 *   title.progress(0.4, UI.loading);      // while loading
 *   await title.ready();                  // resolves on "Go in", inside the click, so sound may start
 *
 * `uiPresenter` is an ordinary Presenter. See shell.ts for what the main loop has to respect.
 */
import { far } from '../core/math.ts';
import { ASKED_TEXT } from '../game/words/asked.ts';
import { heardOf } from '../game/rumours.ts';
import { RUMOUR_UI } from '../game/words/finds.ts';
import { tellAsked } from './nights/asked.ts';
import { houseOpen } from '../game/almanack.ts';
import { FINDS_UI } from '../game/words/finds.ts';
import type { Presenter, View } from '../engine/view.ts';
import type { Game, Item, LeafRun } from '../game/game.ts';
import { ALMANACK } from '../game/words/almanack.ts';
import { conditionsOf, dayName } from './nights/almanack.ts';
import { Ev, HitFlag, type EventReader } from '../core/events.ts';
import { Elite, Fighter, Health, Model, Transform } from '../game/components.ts';
import { OPENS_AT, placeOnBar } from '../game/data/skills.ts';
import { AreaId, Bar, ModelId, NpcId, Rarity, Side, SkillId, UiSound, roleOf } from '../game/ids.ts';
import { HOUSE_UI, UI } from '../game/text.ts';
import { loadKeepsakes, loadPictures } from './atlas.ts';
import { Flag, h, measure } from './dom.ts';
import { BossBar, Hud } from './hud.ts';
import { MapView } from './map.ts';
import { Menu } from './menu.ts';
import { Pages } from './pages/index.ts';
import { Death, Ending, Naming } from './scenes.ts';
import { actOf, codeOf } from '../engine/keys.ts';
import { photo } from '../engine/photo.ts';
import { pad } from '../engine/pad.ts';
import { handText } from './caps.ts';
export { openTitle } from './title.ts';
import { moments } from '../engine/moments.ts';
import { changeSetting, onSetting, settings, silentPage } from './settings.ts';
import { shell } from './shell.ts';
import { Who } from './who.ts';
import { NOT_KEPT, NOT_KEPT_MARK, ON_ALREADY, PAD_LOST, SOUND_NONE, SOUND_OFF, SOUND_ON } from './say.ts';
import { Hints, Learning, NameFeed, Notices, Rank, Speech, memoryNotice, opening, placeNotice } from './words.ts';
import { WorldLayer } from './world.ts';
import { weatherNow } from '../game/weather.ts';
import { CONDITION_IDS, KINDNESS_IDS } from '../game/data/nights.ts';
import { conditionIn, KINDNESSES } from '../game/words/nights.ts';
import { MEND_IDS } from '../game/data/house.ts';
import { stands } from '../game/mending.ts';
import { MENDED } from '../game/words/mended.ts';
import { Board, boardReading } from './nights/board.ts';
import { watchCorner } from './nights/corner.ts';
import { tell } from './nights/happenings.ts';
import { loadKind, paintKind, Slip } from './nights/pictures.ts';
import { itIsOver, SittingOver, sittingOver } from './nights/sitting.ts';
import { nthCandle, stubsLeft, Tonight } from './nights/tonight.ts';
import { JobCorner, JobOver, JobPage } from './nights/jobs.ts';
import { WakePick } from './nights/wake.ts';
import { LongRoad } from './nights/longway.ts';
import { NoticeNight } from './nights/notice.ts';
import { NoticePage, NoticeSign } from './nights/noticepage.ts';
import { has, notice } from '../game/notice/state.ts';
import { Held } from '../game/data/notice.ts';
import { JobId } from '../game/data/jobs.ts';
import { clock, JOB_WORDS, JOBS_UI, WAKE_UI } from '../game/words/jobs.ts';
import { ROUND_LINES } from '../game/words/longway.ts';
import { JobNews } from '../game/jobs/job.ts';
import { DeedLines } from './register/lines.ts';
import { WAYS_TEXT, WAYS_UI } from '../game/words/ways.ts';
import { TRADE_UI } from '../game/words/register.ts';
import { dogTold } from './nights/farthing.ts';
import { companyTold, TablePage } from './nights/company.ts';
import { DogNews } from '../game/data/farthing.ts';
import { ROPE_UI } from '../game/words/ropes.ts';
import { EXTRA_IN, EXTRA_UI, MARK_NAMES } from '../game/words/extras.ts';
import { extras, RoomNews } from '../game/systems/extras.ts';
import { doors } from '../game/systems/knock.ts';
import { DOOR_UI } from '../game/words/doors.ts';
import { Register } from './register/register.ts';
import { points } from '../game/trade.ts';
import { met } from '../game/enemies/again.ts';
import { HEAVY_UI } from '../game/words/heavy.ts';
import { supperDue } from '../game/supper.ts';
import { AT_BOARD, isOut, wentTo } from './nights/news.ts';
import { bookOpen } from './story/story.ts';
import { sitDown } from './story/supper.ts';

export { settings, onSetting, changeSetting } from './settings.ts';
export { shell } from './shell.ts';

/** What the house has to explain, in this order, two in one visit. The first evening it is the fire, and the two who buy and sell; the rest is there from the first candle on (nights/news.ts). */
const AT_HOME = ['house', 'board', 'strengthen', 'table', 'jobs', 'cupboard', 'coats', 'register', 'scale', 'leaf'] as const;
/** Ev.Speak arrives with the enemies; until then there is no such event. */
const SPEAK = (Ev as Record<string, number>)['Speak'] ?? -1;

class Interface implements Presenter {
  readonly name = 'ui';
  private g!: Game; private events!: EventReader;
  hud!: Hud; map!: MapView; boss!: BossBar; world!: WorldLayer; notices!: Notices; names!: NameFeed; speech!: Speech; hints!: Hints; panel!: Pages; menu!: Menu;
  corner!: JobCorner; jobs!: JobPage; jobOver!: JobOver; wakePick!: WakePick; longRoad!: LongRoad; notice!: NoticeNight; noticePage!: NoticePage; noticeSign!: NoticeSign;
  tonight!: Tonight; board!: Board; morning!: SittingOver; slip!: Slip; register!: Register;
  who!: Who; table!: TablePage; death!: Death; naming!: Naming; ending!: Ending;
  private readonly learning = new Learning(); private readonly deeds = new DeedLines();
  /** Rooms that have said their name tonight: once is enough, the map knows the rest. */
  private readonly seen = new Set<string>();
  private place = ''; private began = false; private made = false; private chrism = -1; private root!: HTMLElement; private unkept!: Flag;

  /** The pictures are loaded and decoded here, so call it behind the loading bar and wait for it. */
  init(_v: View, g: Game): void | Promise<void> {
    this.g = g; this.events = g.events.reader();
    if (this.made) { this.clear(); return; }
    return Promise.all([loadPictures(), loadKind()]).then(async () => { if (this.made) return; this.build(this.g); await Promise.all([this.hud.painted, this.map.painted, this.boss.painted]); await this.rehearse(); });
  }
  /** What a fight shows for the first time is painted once behind the loading screen. A little opacity, or the browser would skip it; and a limit, because a hidden tab is not painted at all. */
  private async rehearse() {
    this.world.rehearse(true); this.root.style.opacity = '0.01';
    await Promise.race([new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r())))), new Promise<void>((r) => setTimeout(r, 300))]); // alloc-ok: once, while loading
    this.world.rehearse(false); this.root.style.opacity = '';
  }
  private build(g: Game) {
    this.made = true;
    const root = (this.root = document.getElementById('ui')!), get = () => this.g;
    measure(settings.textSize);
    root.classList.toggle('calm', settings.reducedFlashes);
    this.world = new WorldLayer(root, g); this.map = new MapView(root); this.hud = new Hud(root, g.ps.cls); this.boss = new BossBar(root); this.speech = new Speech(root);
    this.names = new NameFeed(root); this.notices = new Notices(root); this.hints = new Hints(root); this.slip = new Slip(root); this.panel = new Pages(root, this.slip);
    this.tonight = new Tonight(this.slip, () => { if (!this.panel.open || this.panel.showing === 'keepsakes') this.panel.craft(this.g); }); this.map.el.append(this.tonight.el); watchCorner(this.map.el);
    this.death = new Death(root, get); this.naming = new Naming(root, get); const another = () => this.board.show(this.g, true);
    this.ending = new Ending(root, get, () => this.death.times, this.slip, another, () => this.register.show(this.g)); this.morning = new SittingOver(root, get, this.slip, () => { if (this.g.home.board.length) another(); else this.g.commands.nextNight(); }); this.board = new Board(root);
    this.register = new Register(root, this.slip); this.register.onLeave = () => { this.ending.again(); };
    this.board.onLeave = () => { this.ending.again(); this.morning.again(); };
    this.corner = new JobCorner(); this.map.el.append(this.corner.el); root.append(this.corner.big); this.jobs = new JobPage(root); this.jobOver = new JobOver(root, get, this.slip); this.wakePick = new WakePick(root); this.longRoad = new LongRoad(root, this.slip); this.corner.el.append(this.longRoad.drawn); this.notice = new NoticeNight(root, this.speech); this.noticePage = new NoticePage(root); this.noticeSign = new NoticeSign(root, () => this.noticePage.show(this.g), (l) => { if (this.notices.rank !== Rank.None || this.speech.up) return false; this.notices.say('', l, 'aside'); return true; });
    this.board.onJobs = () => this.jobs.show(this.g); this.jobs.onLeave = () => { if (this.board.open) this.board.again(); };
    this.board.onHouse = () => this.panel.mending(this.g);
    this.register.onJob = (id) => this.jobs.show(this.g, id);
    root.append(this.slip.el);
    this.who = new Who(root); this.table = new TablePage(root); this.menu = new Menu(root); this.map.prepare(g); this.already(g);
    const lost = h('p', 'notkept', NOT_KEPT_MARK); root.append(lost); this.unkept = new Flag(lost, 'on');
    // The abbey beside the page: a click on it puts the page away.
    document.getElementById('view')?.addEventListener('mousedown', () => { if (shell.reading) this.panel.toggle(this.g, false); });
    let wait = 0;
    window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => measure(settings.textSize), 120) as unknown as number; });
    onSetting((k) => { if (k === 'textSize') measure(settings.textSize); if (k === 'reducedFlashes') root.classList.toggle('calm', settings.reducedFlashes); });
    window.addEventListener('keydown', (e) => this.key(e));
    shell.act = (what) => this.opens(what); pad.lost = () => { this.opens('lost'); };
    // Looking away stops the night: another window, another tab, or leaving full screen with Esc.
    const away = () => { if (this.began && !this.who.open && this.g.level.state === 'playing' && !this.g.ps.dead) this.menu.toggle(true, this.g); };
    window.addEventListener('blur', away);
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) away(); });
  }

  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || (this.who.open && this.who.key(e)) || (this.table.open && !this.menu.open && this.table.key(e)) || !this.began) return;
    if (!this.menu.open && this.wakePick.key(e)) return;
    if (this.jobs.key(e) || this.jobOver.key(e)) return;
    if (this.noticePage.key(e)) return;
    if (this.board.key(e) || this.register.key(e) || this.morning.key(e)) return;
    if (this.ending.open) { this.ending.key(e); return; }
    if (this.naming.key(e) || (this.death.open && !this.menu.open && e.code !== 'Escape' && this.death.key(e))) return;
    if (e.code === 'Escape') { e.preventDefault(); if (e.repeat) return; if (this.menu.open) this.menu.back(); else if (this.panel.open) this.panel.toggle(this.g, false); else if (this.map.open) this.map.toggle(false); else this.menu.toggle(true, this.g); return; }
    if (this.menu.key(e)) return;
    const act = actOf(e.code); // the keys as they are given out (engine/keys.ts)
    if (act === 'keepsakes' && !e.repeat) { e.preventDefault(); if ((this.panel.showing === 'craft' || this.panel.showing === 'ways') && !this.g.home.talking) this.panel.to('keepsakes'); else this.panel.toggle(this.g); if (this.panel.open) this.hints.done('panel'); return; }
    if (act === 'trade' && !e.repeat) { e.preventDefault(); this.panel.craft(this.g); this.hints.done('trade'); return; }
    if (e.code === codeOf('stand') && !e.repeat && !this.panel.open && this.world.takeDish(this.g)) return;
    if (act === 'register' && !e.repeat) { e.preventDefault(); if (this.panel.open) this.panel.toggle(this.g, false); this.map.toggle(false); this.hints.done('register'); this.register.show(this.g); return; }
    if (act === 'stand' && !e.repeat && !this.panel.open && this.noticeSign.reach) { this.noticePage.show(this.g); return; }
    if (act === 'map' && !has(Held.Map)) return;
    if (act === 'map' ? (e.repeat || this.map.toggle(), true) : this.map.key(e)) { this.hints.done('goal'); return; }
    if (act === 'sound' && !e.repeat) { changeSetting('muted', !settings.muted); this.notices.say('', silentPage ? SOUND_NONE : settings.muted ? handText(SOUND_OFF) : SOUND_ON, 'aside'); return; }
    if (act === 'photo' && !e.repeat) { shell.photo?.(); return; }
    if (act === 'names' && !e.repeat) { changeSetting('lootNames', !settings.lootNames); return; }
    if (e.code === 'Tab') { e.preventDefault(); return; }
    this.panel.key(e);
  }

  /** What a button of the controller opens, out in the night. On a page there is none of this: there it goes over the page (walk.ts). */
  private opens(what: 'pause' | 'map' | 'keepsakes' | 'trade' | 'register' | 'take' | 'lost'): boolean {
    if (!this.began) return false;
    if (what === 'take') { if (this.world.takeDish(this.g)) return true; if (this.panel.open || !this.noticeSign.reach) return false; this.noticePage.show(this.g); return true; }
    if (what === 'lost') { if (this.g.level.state === 'playing' && !this.g.ps.dead) { if (!this.who.open) this.menu.toggle(true, this.g); this.menu.under(PAD_LOST); } return true; }
    if (what === 'pause') this.menu.toggle(true, this.g);
    else if (what === 'map') { if (!has(Held.Map)) return false; this.map.toggle(); this.hints.done('goal'); }
    else if (what === 'keepsakes') { this.panel.toggle(this.g); this.hints.done('panel'); }
    else if (what === 'trade') { this.panel.craft(this.g); this.hints.done('trade'); }
    else { this.map.toggle(false); this.hints.done('register'); this.register.show(this.g); }
    return true;
  }

  /** The player has gone in: show where they are and say the first lines. Called by itself on the first frame that runs. */
  private begin(g: Game) { this.began = true; this.speech.cls = g.ps.cls; this.speech.area = g.run.area; this.speech.met = met(g); this.place = g.level.place; this.seen.add(this.place); if (g.level.state === 'ended') return; if (g.run.job === JobId.Notice) { this.root.classList.add('work'); return; } if (g.run.job) { const w = JOB_WORDS[g.run.job]!; this.root.classList.add('work'); this.notices.say(w.name, w.asks, 'place'); return; } placeNotice(this.notices, g.level.place, weatherNow()?.word); this.agreed(g); if (g.level.boss === 0 && g.level.lampsLit === 0 && g.run.depth === 0) opening(this.notices, g.home.night, g.ps.cls); if (g.home.night > 1 && points(g).free > 0) this.hints.want('trade'); }

  /** What was said yes to at the board, or how deep the sitting has got: said once, after the name of the place. */
  private agreed(g: Game) {
    const { run } = g, c = run.notice ? CONDITION_IDS[run.notice.condition] : undefined;
    if (run.leaf) this.notices.say(ALMANACK.begins.replace('~', dayName(run.leaf.date)), conditionsOf(run.notice!).map((k) => conditionIn(k, run.area).name).join(', and ').concat('.'), 'agreed'); // alloc-ok: once in a night
    else if (c) this.notices.say(conditionIn(c, run.area).name, conditionIn(c, run.area).line, 'agreed'); else if (run.depth > 0) this.notices.say(nthCandle(g), stubsLeft(g), 'agreed');
  }

  private clear() {
    this.notices.clear(); this.deeds.clear(); this.names.clear(); this.speech.clear(); this.world.clear(); this.learning.reset(); this.death.hide(); this.death.times = 0;
    this.who.close(); this.table.close(); this.atTable = false; this.board.close(); this.register.close(); this.jobs.close(); this.jobOver.show(false); this.longRoad.reset(); this.notice.reset(); this.noticePage.close(); this.noticeSign.clear(); this.atBook = false; this.morning.show(false); this.tonight.clear(); this.atBoard = false; this.atCoats = false; this.naming.show(false); this.ending.show(false); this.map.reset(); this.panel.toggle(this.g, false); this.menu.toggle(false, this.g); this.fullAt = 0; this.lastTime = this.g.time; this.place = ''; this.seen.clear(); this.began = false; this.chrism = -1;
    this.kept = 0; this.already(this.g);
    shell.blocked = shell.reading = false; this.down = this.scene = false; this.root.classList.remove('scene', 'out');
  }
  reset(v: View, g: Game) { this.init(v, g); }

  frame(v: View, g: Game, _alpha: number, dt: number) {
    if (!this.made) return;
    // A new game, or the same one started again.
    if (this.g !== g || g.time < this.lastTime - 0.5) this.init(v, g);
    this.lastTime = g.time;
    if (!this.began && g.time > 0) this.begin(g);
    const ev = g.events, r = this.events, lv = g.level;
    this.world.projector.read(v);
    while (r.next()) this.event(g, ev.type[r.i]!, r.i);

    if (lv.place !== this.place && this.began && lv.job === null) { this.place = lv.place; if (lv.bossPhase === 0 && !this.seen.has(lv.place)) { this.seen.add(lv.place); placeNotice(this.notices, lv.place); if (g.home.night === 1 && g.run.area === AreaId.Abbey && lv.lampsLit === 0 && !g.home.inside) this.hints.want('goal'); } this.notices.endOpening(); }
    const named = lv.state === 'naming', worked = lv.job !== null && lv.state === 'ended', over = sittingOver(g), ended = lv.state === 'ended' && !over && !worked;
    if (worked !== this.jobOver.open) this.jobOver.show(worked);
    if (named !== this.naming.open) { this.naming.show(named); this.speech.quiet = named; }
    if (ended !== this.ending.open) this.ending.show(ended);
    v.rig.candle = ended || this.naming.atCandle;
    if (over !== this.morning.open) this.morning.show(over);
    // Out for good, there is nothing to press: it stays dark until the page for it comes.
    const down = (g.ps.dead || lv.state === 'dead') && !over && !worked, out = down && !itIsOver(g) && lv.job === null;
    if (out !== this.death.open) { if (out) this.death.show(); else this.death.hide(); }
    if (down !== this.down) { this.down = down; this.root.classList.toggle('out', down); }
    const scene = named || ended || over || worked;
    if (scene !== this.scene) { this.scene = scene; this.root.classList.toggle('scene', scene); if (scene) { this.panel.toggle(g, false); this.map.toggle(false); } }
    // She has come up to the coats, or walked off from them.
    if (g.home.coats !== this.atCoats) { this.atCoats = g.home.coats; if (this.atCoats && !scene) { this.panel.toggle(g, false); this.hints.done('coats'); this.who.show(g, false); } }
    if (g.home.asking !== this.atTable) { this.atTable = g.home.asking; if (this.atTable) { this.hints.done('table'); wentTo(g, 'table'); } if (this.atTable && !scene) { this.panel.toggle(g, false); this.table.show(g); } else if (!this.atTable) this.table.close(); }
    // Or to the board by the door.
    const reads = boardReading(g); if (reads !== this.atBoard) { this.atBoard = reads; if (reads && !scene) { this.panel.toggle(g, false); this.hints.done('board'); for (let i = 0; i < AT_BOARD.length; i++) if (isOut(g, AT_BOARD[i]!)) this.hints.done(AT_BOARD[i]!); this.board.show(g, false); } else if (!reads && this.board.open && !scene) this.board.close(); }
    // Or to the book.
    if (g.home.booking !== this.atBook) { this.atBook = g.home.booking; if (this.atBook && !scene) { this.panel.toggle(g, false); this.hints.done('register'); this.register.show(g); } else if (!this.atBook && this.register.open && !scene) this.register.close(); }
    if (g.ps.cls !== this.dressed) { this.dressed = g.ps.cls; this.speech.cls = g.ps.cls; this.already(g); }
    shell.blocked = scene || this.death.open || this.menu.open || this.who.open || this.table.open || this.board.open || this.register.open || this.jobs.open || this.noticePage.open || this.wakePick.open || bookOpen();
    // In the abbey the night waits while she looks through her things. At home nothing hurries her.
    shell.reading = this.panel.open && !g.home.inside && !scene && !this.death.open;
    shell.paused = photo.on || this.menu.open || bookOpen() || this.who.open || this.table.open || ((this.board.open || this.register.open || this.jobs.open || this.noticePage.open) && !scene) || (shell.reading && !this.panel.stirred);

    shell.asks = (this.longRoad.asks || (notice.on && this.notice.asks)) && !shell.blocked; shell.page = shell.blocked || this.panel.open || this.map.open;

    if (!scene) {
      const held = this.menu.open || shell.reading; if (held !== this.held) { this.held = held; this.root.classList.toggle('reading', shell.reading); this.notices.hold(this.held); this.speech.hold(this.held); }
      if (!this.held) {
        // One voice at a time: Osmer, then what a lamp gives back, then titles, then hints, then the walls.
        this.speech.frame(dt); this.notices.frame(dt, this.speech.up); if (out) this.hints.still(); else this.hints.frame(g, dt, this.speech.up || this.notices.rank >= Rank.Title);
        if (this.busy > 0) this.busy -= dt;
        this.deeds.frame(dt, this.busy > 0 || this.notices.rank !== Rank.None || this.speech.up, this.notices);
      }
      this.world.hint = this.hints.up; this.world.title = this.notices.rank !== Rank.None; this.world.large = this.notices.rank === Rank.Title; this.world.hush = this.speech.up || this.notices.rank !== Rank.None || this.hints.up || this.busy > 0;
      this.world.busy = this.busy > 0; this.world.covered = this.map.open || shell.reading || this.menu.open; this.world.frame(v, g, dt); this.hud.frame(g, dt); if (moments.told !== this.crowds) { this.crowds = moments.told; if (!this.speech.up && !this.hints.up) this.hud.many(moments.total, moments.told); } this.map.frame(g, dt); this.tonight.frame(g); this.corner.frame(g, dt);
      if ((this.lampClock -= dt) <= 0) { this.lampClock = 0.5; this.nearLamp(g); this.atHome(g); if (this.world.byRope) this.hints.want('rope'); if (this.world.byDoor) this.hints.want('knock'); if (this.world.byDog) this.hints.want('farthing'); }
      const why = g.home.saveFailed; this.unkept.set(why !== 0 && this.began); if (why !== this.kept && this.began && g.time > 12 && this.notices.rank === Rank.None) { this.kept = why; this.notices.say('', NOT_KEPT[why]!, 'aside'); }
      this.names.frame(g, dt); this.learning.frame(g, this.notices); this.panel.frame(g);
    }
    if (!has(Held.Map) && this.map.open) this.map.toggle(false);
    if (notice.on || g.home.inside) { const covered = this.menu.open || this.map.open || shell.reading || scene; this.notice.frame(v, g, dt, covered); this.noticeSign.frame(v, g, covered || shell.blocked, dt); } else { this.notice.frame(v, g, dt, true); this.noticeSign.clear(); }
    this.boss.frame(g, dt); this.death.frame(dt); this.naming.frame(dt); this.ending.frame(dt); this.morning.frame(dt); this.jobOver.frame(dt); if (g.run.job) { this.wakePick.frame(g); this.longRoad.frame(v, g, dt, this.menu.open || this.map.open || shell.reading || scene); }
    if (this.chrism >= 0 && g.ps.chrism > this.chrism && roleOf(lv.place) === 'way') this.notices.say('', UI.chrismFound, 'aside');
    this.chrism = g.ps.chrism;
  }
  /** Seconds during which a fight keeps the walls quiet. */
  private busy = 0; private kept = 0; private atCoats = false; private atBoard = false; private atBook = false; private atTable = false; private dressed = -1; private down = false; private held = false; private readonly told = new WeakSet<Item>();
  private crowds = moments.told; private swings = 0; private scene = false; private lampClock = 1; private fullAt = 0; private lastTime = 0;

  private event(g: Game, type: number, i: number) {
    const e = g.events, c = e.c[i]!, a = e.a[i]!;
    switch (type) {
      case Ev.Hit:
        this.busy = 2.5;
        if (a < 0 || a === g.player || Fighter.side[a] === Side.Dead) this.world.hit(e, i);
        if (c & HitFlag.OnPlayer) { this.hud.hit(e.v[i]! / Math.max(1, Health.max[a]!), settings.reducedFlashes); if (!this.hints.waits('sign')) this.hints.want('wickstep'); }
        break;
      case Ev.Heal: this.world.heal(e, i); break;
      case Ev.Denied: this.hud.denied(c); break;
      case Ev.LevelUp: this.hud.levelled(); if (g.ps.level >= OPENS_AT[Bar.Q]) this.hints.want('censer'); break;
      case Ev.Cast:
        if (a !== g.player) break;
        if (placeOnBar(c) === Bar.Main) { this.hints.done('reap'); this.hints.want('lance'); if (++this.swings === 12) this.hints.want('stand'); }
        else if (placeOnBar(c) === Bar.Second) this.hints.done('lance'); else if (placeOnBar(c) === Bar.Step) this.hints.done('wickstep'); else if (c === SkillId.Chrism) this.hints.done('chrism'); else if (placeOnBar(c) === Bar.Q) this.hints.done('censer');
        break;
      case Ev.Death: if (a !== g.player && Fighter.side[a] === Side.Dead) this.hints.want('flame'); break;
      case Ev.Alert: this.busy = 2.5; this.notices.endOpening(); this.hints.want('reap'); if (a >= 0 && Model.id[a] === ModelId.Wickhound) this.hints.want('hounds'); if (a >= 0 && g.world.has(a, Elite)) this.hints.want('remembered'); break;
      case Ev.LootDrop: this.hints.want('keepsake'); break;
      case Ev.LootPickup: this.hints.done('keepsake'); if (g.ps.bag.length > 0) { this.hints.want('panel'); this.hints.want('loose'); } if (c >= Rarity.Cherished) this.cherished(g); this.wentOn(g); break;
      case Ev.BrazierLit: {
        // 0 to 2 are the vigil lamps; the arena's come after them.
        const l = g.level.bossPhase > 0 ? undefined : g.level.lamps[c];
        if (c > 2) this.hints.done('arenaLamps');
        else if (l) { this.hints.done('lamp'); this.spare(g); memoryNotice(this.notices, g.level.lampsLit, g.run.area); }
        break;
      }
      case Ev.Door:
        if (c === 0) this.hints.want('door');
        else if (c === 2) { this.hints.done('door'); this.hints.done('doorUse'); if (!g.home.inside) this.hints.done('house'); }
        else if (c === 3) this.notices.say('', HOUSE_UI.doorAwake, 'aside');
        break;
      case Ev.Pennies: this.hints.want('pennies'); break;
      case Ev.Talk: if (e.v[i]) { this.hints.done('house'); if (c === NpcId.Ida) this.hints.done('cupboard'); else if (c === NpcId.Maud) this.hints.done('strengthen'); } break;
      case Ev.Bundle:
        if (c === 0) { this.hints.want('bundle'); this.hints.want('bundleOnce'); }
        else this.notices.say('', c === 1 ? HOUSE_UI.bundleGot : HOUSE_UI.bundleLost, 'aside');
        break;
      case Ev.Ui: if (c === UiSound.Error && g.ps.bag.length >= g.ps.bagMax && g.time > this.fullAt) { this.fullAt = g.time + 20; this.notices.say('', UI.bagFull, 'aside'); this.hints.want('fullBag'); } break;
      case Ev.Kindness: {
        this.hints.done('dish');
        // The words of whoever left it, once, while the others go out.
        const k = KINDNESSES[KINDNESS_IDS[c]!]; if (!k) break; this.world.took(c); this.notices.say(k.name, k.from, 'kindly'); break;
      }
      case Ev.Happen: tell(g, this.notices, i); break;
      case Ev.Remembered: this.names.rich(g, a); break;
      case Ev.Errand: if (c === 0) this.hints.want('errand'); break;
      case Ev.Asked: { const t = ASKED_TEXT[e.v[i]!]; if (t) tellAsked(this.notices, t.name, c, e.b[i]!); break; }
      case Ev.Caller: this.notices.say('', c === 0 ? HEAVY_UI.notDone : HEAVY_UI.back, 'aside'); break;
      case Ev.Mended: if (e.b[i] === 1) { const t = MENDED[MEND_IDS[c]!]; if (t) { const s = t[Math.max(0, stands(g, c) - 1)]!; this.notices.say(s.name, s.gives, 'kindly'); } } break; // alloc-ok: on the evening after something was bought
      case Ev.Deed: this.deeds.put(c); break;
      case Ev.Year: this.notices.say('', c === 2 ? TRADE_UI.yearOne : TRADE_UI.yearMore.replace('#', String(c - 1)), 'aside'); this.spare(g); break; // alloc-ok: when a year begins
      case Ev.Way: { if (c !== 0) break; const w = WAYS_TEXT[g.ps.cls]![e.b[i]!]; if (w) this.notices.say(WAYS_UI.opened, WAYS_UI.openedMore.replace('~', w.name), 'agreed'); break; } // alloc-ok: when a way opens
      case Ev.HeardRight: { const h = heardOf(g); if (h) this.notices.say(RUMOUR_UI.found, h.thing.name, 'kindly'); break; } // alloc-ok: once a night
      case Ev.Fond: { const it = g.ps.equipped[e.b[i]!]; if (it) this.notices.say(it.name, FINDS_UI.remembers.replace('#', String(it.count)), 'kindly'); break; } // alloc-ok: once in a hundred of the dead
      case Ev.Stare: if (c !== 1) this.hints.want('slates'); break;
      case Ev.HandBell: if (c === 1 && e.b[i]! > 0) this.hints.want('rung'); break;
      case Ev.Telegraph: { const s = e.b[i]!; if (far(e.x[i]! - Transform.x[g.player]!, e.z[i]! - Transform.z[g.player]!) < 5) this.hints.want('sign'); if (s === SkillId.InkThrow) this.hints.want('ink'); else if (s === SkillId.NeighbourSweep) this.hints.want('neighbours'); else if (s === SkillId.GeeseRun) this.hints.want('geese'); else if (s === SkillId.CoalSack) this.hints.want('coalman'); break; }
      case Ev.Farthing: dogTold(g, this.notices, i); if (c === DogNews.Petted) this.hints.done('farthing'); break;
      case Ev.Company: companyTold(g, this.notices, i); break;
      case Ev.Rope: if (e.v[i]! > 0) { this.hints.done('rope'); this.notices.say('', ROPE_UI.sat[c ? 1 : 0], 'aside'); } else this.notices.say('', ROPE_UI.nobody, 'aside'); break;
      case Ev.Room: { const k = extras.kind[e.b[i]!]!; if (c === RoomNews.In) this.notices.say('', EXTRA_IN[k]!, 'aside'); else if (c === RoomNews.Done) this.notices.say('', EXTRA_UI[k]!.said, 'aside'); else if (c === RoomNews.Mark) this.notices.say('', MARK_NAMES[e.v[i]!]!, 'aside'); break; }
      case Ev.Knock: if (c === 0) { this.hints.done('knock'); const l = doors.lamp[e.b[i]!]!; this.notices.say('', e.v[i]! > 0 ? DOOR_UI.opened[l >= 0 && g.level.lamps[l]!.lit ? 1 : 0] : DOOR_UI.brick, 'aside'); } break;
      case Ev.Job: {
        if (g.run.job === JobId.Notice) break; const w = JOB_WORDS[g.run.job]!; if (c >= JobNews.Own) this.longRoad.event(g, i, this.notices); else if (c === JobNews.Begins) this.notices.say(w.begin, g.run.job === JobId.Home && g.run.round > 1 ? ROUND_LINES[g.run.round - 1]! : w.rule, 'agreed'); else if (c === JobNews.Says) this.notices.say('', w.says[e.b[i]!] ?? '', 'aside'); else if (c === JobNews.Done) this.notices.say(w.timed ? `${WAKE_UI.over} ${clock(g.level.job!.score)}` : JOBS_UI.overDone[e.b[i]!]!, '', 'agreed'); else if (c === JobNews.Who) { const b = w.bigs?.[e.b[i]!]; if (b) this.notices.say(b.name, b.line, 'agreed'); } else if (c === JobNews.Lost) this.notices.say(JOBS_UI.overLost, '', 'agreed'); // alloc-ok: once, when it is over
        break;
      }
      case Ev.Notice: this.notice.event(g, i, this.notices); break;
      case Ev.Stub: if (c > 0) this.notices.say('', stubsLeft(g), 'aside'); break;
      case Ev.More: this.speech.more(c); break;
      default: if (type === SPEAK) this.speech.say(c, -1);
    }
  }
  /** A cherished keepsake says its name once. It may have gone straight on instead of into the bag. */
  /** A point to spend is news from the second night on. The first has enough in it. */
  private spare(g: Game) { if (g.home.night > 1 && points(g).free > 0) this.hints.want('trade'); }
  private cherished(g: Game) {
    const { bag, equipped } = g.ps;
    for (let i = 0; i < equipped.length; i++) this.announce(equipped[i]);
    for (let i = 0; i < bag.length; i++) this.announce(bag[i]);
  }
  /** The first things found go straight on, because nothing is worn there yet. Twice it is said what they are and what they give: nobody would know otherwise. */
  private wentOn(g: Game) {
    const { equipped, bag } = g.ps, first = g.home.night === 1 && this.ons < 2;
    for (let i = 0; i < equipped.length; i++) { const it = equipped[i]; if (!it || this.told.has(it)) continue; this.told.add(it); if (first) { this.ons++; this.notices.say(it.name, ON_ALREADY.replace('~', it.affixes[0]?.text ?? it.line), 'found'); } } // alloc-ok: twice in all
    for (let i = 0; i < bag.length; i++) if (bag[i]!.rarity < Rarity.Cherished) this.told.add(bag[i]!);
  }
  private ons = 0;
  /** What she had before the page was opened is no news. */
  private already(g: Game) {
    const { equipped, bag, stash } = g.ps, { soldBack, bundle } = g.home;
    for (const list of [equipped, bag, stash, soldBack, bundle?.items ?? []]) for (const it of list) if (it) this.told.add(it);
  }
  /** In the house: what it is all for, one thing at a time. By an open door in the abbey: that one can go through it. */
  private atHome(g: Game) {
    const h = g.dungeon.home; if (!h) return;
    if (g.home.inside) {
      // Once in all the nights: she sees that the table is laid, and then it is supper.
      if (supperDue(g)) { if (++this.laid > 3) { this.laid = 0; void sitDown(g); } return; }
      // Two things in one visit are enough: the rest is still there next time.
      let said = 0;
      for (let i = 0; i < AT_HOME.length && said < 2; i++) {
        const id = AT_HOME[i]!, now = id === 'house' || (id === 'cupboard' ? g.ps.bag.length > 0 : isOut(g, id));
        if (this.taught & (1 << i)) said++; else if (now && !this.hints.learned(id)) { this.taught |= 1 << i; said++; }
        if (this.taught & (1 << i) && now) this.hints.want(id);
      }
      return;
    }
    if (g.run.leaf) { this.dark(g, h.doors); return; }
    // Dishes are standing there: that comes first, and the door can wait until one has been taken.
    if (g.run.offers.length > 0) { this.hints.want('dish'); return; }
    this.taught = 0; if (g.home.night === 2 && g.level.lampsLit === 0) this.hints.want('secondNight');
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
    for (let i = 0; i < h.doors.length; i++) { const d = h.doors[i]!; if (houseOpen(g, i) && far(d.x - x, d.z - z) < 6) { this.hints.done('door'); this.hints.want('doorUse'); return; } }
  }
  /** With a leaf of the almanack: why the door beside a lamp stays shut. Said once. */
  private dark(g: Game, doors: readonly { x: number; z: number }[]) {
    if (this.shut === g.run.leaf || this.notices.rank !== Rank.None) return;
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
    for (let i = 0; i < doors.length; i++) if (g.level.lamps[i]?.lit && far(doors[i]!.x - x, doors[i]!.z - z) < 5) { this.shut = g.run.leaf; this.notices.say('', ALMANACK.shut, 'aside'); return; }
  }
  private laid = 0; private shut: LeafRun | null = null;
  /** Which of AT_HOME this visit is for. */
  private taught = 0;
  private announce(it: Item | null | undefined) {
    if (!it || it.rarity < Rarity.Cherished || this.told.has(it)) return;
    this.told.add(it); this.notices.say(it.heavy ? `${it.name}, ${HEAVY_UI.heavy}` : it.name, it.effectText, 'treasure'); // alloc-ok: when something cherished is found
  }
  /** An unlit lamp close by calls for its hint. */
  private nearLamp(g: Game) {
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
    for (let i = 0; i < g.level.lamps.length; i++) { const l = g.level.lamps[i]!; if (!l.lit && far(l.x - x, l.z - z) < 9) { this.hints.want('lamp'); return; } }
  }
}

const face = new Interface();
export const uiPresenter: Presenter = face;
/** For the test page. */
export const uiParts = face;

/** Asks who goes in, over the title page as it goes. Settles when somebody stands at the first stair. */
export const askWho = (g: Game): Promise<void> => face.who.ask(g);
/** The painted pictures nobody needs before the door is open. `asks`: the six who may be picked, now. */
export function paintRest(g: Game, asks = false): Promise<unknown> { if (asks) face.who.paint(g); return asks ? Promise.resolve() : loadKeepsakes().then(paintKind); }
