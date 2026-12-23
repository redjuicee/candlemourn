/** The first packs of the abbey, step by step, with somebody who only holds the button: does every part of a blow come when it should? */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Motion, Transform } from '../../src/game/components.ts';
import { REAP } from '../../src/game/data/skills.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { ModelId, SkillId } from '../../src/game/ids.ts';
import { onView } from '../bot/eyes.ts';
import { loadRig } from '../bot/rig.ts';

const rig = loadRig();
interface Swing { step: number; swing: number; hit: number; stopped: number }

/** Puts her on the way in, ten metres short of the first pack of a hall or its corridor, and fights it. Fills a log. */
function firstFight(seed: number, size: number) {
  const d = rig.dungeon(seed), s = rig.make(seed, d), { g } = s, q = g.world.query(Fighter, Health);
  const pack = d.packs!.find((k) => k.wave < 0 && !k.fixed && k.minLamps === 0 && k.count >= size)!;
  for (let i = 0; i < 6; i++) s.step(STEP);
  const p = g.player;
  g.nav.requestPath(3, d.start.x, d.start.z, pack.x, pack.z, 0.45);
  const way = g.nav.path(3);
  let x = way.points[way.count * 2 - 2]!, z = way.points[way.count * 2 - 1]!, left = 10;
  for (let i = way.count - 2; i >= 0 && left > 0; i--) { const X = way.points[i * 2]!, Z = way.points[i * 2 + 1]!, l = Math.hypot(X - x, Z - z), k = Math.min(1, left / l); x += (X - x) * k; z += (Z - z) * k; left -= l; }
  Transform.x[p] = x; Transform.z[p] = z;
  const foes = () => { const a: number[] = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (e !== p && !g.world.has(e, Corpse) && Brain.state[e]! >= S.Alert) a.push(e); } return a; };
  const D = (e: number) => Math.hypot(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!);
  for (let i = 0; i < 240; i++) s.step(STEP);
  const r = g.events.reader();
  while (r.next()) { /* what came before does not count */ }
  const log = { d, seed, swings: [] as Swing[], moved: [] as { step: number; e: number; x: number; z: number; far: number; heavy: boolean }[], stopRun: 0, stopRunMost: 0, stopWindow: 0, striking: 0, starts: [] as number[], hidden: [] as string[], idle: 0, idleMost: 0, idleHand: 0, idleHandMost: 0, quiet: 0, quietMost: 0, overlap: 0, spread: 0, staggers: 0, kills: 0, steps: 0, walkedOn: -1 };
  const stops: number[] = [], inReach: number[] = [];
  let aimed = false;
  for (let i = 0; i < 60 * 30; i++) {
    const a = foes();
    // Her pointer is on the nearest of them, but follows no faster than a hand.
    let best = -1, bd = 99;
    for (const e of a) if (D(e) < bd && g.nav.sight(Transform.x[p]!, Transform.z[p]!, Transform.x[e]!, Transform.z[e]!)) { bd = D(e); best = e; }
    if (log.kills >= pack.count - 1 && !a.length) break;
    const tx = best >= 0 ? Transform.x[best]! : pack.x, tz = best >= 0 ? Transform.z[best]! : pack.z, dx = tx - g.input.aimX, dz = tz - g.input.aimZ, l = Math.hypot(dx, dz), k = aimed ? Math.min(1, (14 * STEP) / Math.max(l, 1e-6)) : 1;
    g.input.aimX += dx * k; g.input.aimZ += dz * k;
    let hover = -1;
    for (const e of a) if (Math.hypot(Transform.x[e]! - g.input.aimX, Transform.z[e]! - g.input.aimZ) < 0.6) hover = e;
    g.input.hover = hover < 0 ? 0 : g.world.ref(hover);
    if (!aimed) g.input.pressed = Button.Move;
    g.input.held = Button.Move; aimed = true;
    Health.hp[p] = Health.max[p]!;
    const stopped = g.hitStopFor > 0;
    s.step(STEP); log.steps++;
    stops.push(stopped ? 1 : 0);
    log.stopRun = stopped ? log.stopRun + 1 : 0; log.stopRunMost = Math.max(log.stopRunMost, log.stopRun);
    log.stopWindow = Math.max(log.stopWindow, stops.slice(-120).reduce((n, v) => n + v, 0) / 120);
    const now = log.swings[log.swings.length - 1];
    if (stopped && now) now.stopped++;
    let striking = 0;
    for (const e of a) if (Brain.state[e] === S.Attack && g.time < Mind.hitAt[e]! && Mind.skill[e] !== SkillId.WaxLob) striking++; // those who throw from afar don't take a turn
    log.striking = Math.max(log.striking, striking);
    while (r.next()) {
      const n = r.i, ev = g.events, type = ev.type[n], e = ev.a[n]!;
      if (type === Ev.Cast && e === p && ev.c[n] === SkillId.Reap) log.swings.push({ step: i, swing: ev.b[n]!, hit: -1, stopped: 0 });
      if (type === Ev.Hit && e !== p && !(ev.c[n]! & HitFlag.Burn)) {
        const w = log.swings[log.swings.length - 1]!;
        if (w.hit < 0) w.hit = i - w.step - w.stopped;
        log.moved.push({ step: i, e, x: Transform.x[e]!, z: Transform.z[e]!, far: -1, heavy: (ev.c[n]! & HitFlag.Heavy) !== 0 && ev.v[n]! > 12 });
      }
      if (type === Ev.Death && e !== p) log.kills++;
      if (type === Ev.Telegraph && e >= 0) { log.starts.push(i); if (!onView(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!)) log.hidden.push(`model ${ev.b[n]} at ${D(e).toFixed(1)} m`); }
    }
    for (const m of log.moved) if (i - m.step === 18) m.far = g.world.isAlive(m.e) ? Math.hypot(Transform.x[m.e]! - m.x, Transform.z[m.e]! - m.z) : 0;
    for (const e of a) if (Brain.state[e] === S.Stagger) log.staggers++;
    // Somebody within reach under a held button, and no swing under way.
    const reach = best >= 0 && bd - Motion.radius[best]! <= REAP.start;
    inReach.push(reach ? 1 : 0);
    const last = log.swings[log.swings.length - 1];
    const still = reach && (!last || i - last.step - last.stopped > REAP.total[last.swing]! / STEP), there = best >= 0 && Math.hypot(Transform.x[best]! - g.input.aimX, Transform.z[best]! - g.input.aimZ) < 0.6;
    // With the pointer on him she may not wait at all. While the hand is still on its way to him (somebody else walked in from the side), a little longer.
    log.idle = still && there ? log.idle + 1 : 0; log.idleMost = Math.max(log.idleMost, log.idle);
    log.idleHand = still ? log.idleHand + 1 : 0; log.idleHandMost = Math.max(log.idleHandMost, log.idleHand);
    // Several of them round her, and none begins anything.
    let round = 0; for (const e of a) if (D(e) < 3.5 && Brain.state[e]! >= S.Hunt) round++;
    log.quiet = round >= 3 && log.starts[log.starts.length - 1] !== i ? log.quiet + 1 : 0; log.quietMost = Math.max(log.quietMost, log.quiet);
    if (i % 6) continue;
    const close = a.filter((e) => D(e) < 3.2).map((e) => Math.atan2(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!)).sort((m, n) => m - n);
    if (close.length > 3) { let gap = close[0]! + Math.PI * 2 - close[close.length - 1]!; for (let j = 1; j < close.length; j++) gap = Math.max(gap, close[j]! - close[j - 1]!); log.spread = Math.max(log.spread, Math.PI * 2 - gap); }
    for (let j = 0; j < a.length; j++) for (let k2 = j + 1; k2 < a.length; k2++) if (Brain.kind[a[j]!] !== ModelId.Wickhound && Brain.kind[a[k2]!] !== ModelId.Wickhound) log.overlap = Math.max(log.overlap, Motion.radius[a[j]!]! + Motion.radius[a[k2]!]! - Math.hypot(Transform.x[a[j]!]! - Transform.x[a[k2]!]!, Transform.z[a[j]!]! - Transform.z[a[k2]!]!));
  }
  // The same button, still down, on open floor: she walks on.
  const end = new Float32Array(2);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, X = Transform.x[p]! + Math.sin(a) * 5, Z = Transform.z[p]! + Math.cos(a) * 5; if (g.nav.lineClear(Transform.x[p]!, Transform.z[p]!, X, Z, 0.45)) { end[0] = X; end[1] = Z; break; } }
  g.input.aimX = end[0]!; g.input.aimZ = end[1]!; g.input.hover = 0;
  for (let i = 0; i < 90 && log.walkedOn < 0; i++) { s.step(STEP); if (Math.hypot(Motion.vx[p]!, Motion.vz[p]!) > 4) log.walkedOn = i; }
  g.input.held = 0;
  return log;
}

test('a click on somebody within reach is a swing in under 50 ms', () => {
  const s = rig.make(3), { g } = s;
  for (let i = 0; i < 90; i++) s.step(STEP);
  const p = g.player, q = g.world.query(Fighter, Health), r = g.events.reader();
  let e = -1; for (let i = 0; i < q.count; i++) if (q.ids[i] !== p && Brain.kind[q.ids[i]!]! <= ModelId.TallowedB) e = q.ids[i]!;
  Transform.x[p] = Transform.x[e]! + 1.2; Transform.z[p] = Transform.z[e]!; s.step(STEP);
  while (r.next()) { /* old news */ }
  g.input.aimX = Transform.x[e]!; g.input.aimZ = Transform.z[e]!; g.input.hover = g.world.ref(e); g.input.pressed = g.input.held = Button.Move;
  let steps = 0, cast = false;
  while (!cast && steps < 10) { s.step(STEP); steps++; g.input.held = 0; while (r.next()) if (g.events.type[r.i] === Ev.Cast) cast = true; }
  assert.ok(steps <= 1, `${steps} steps`);
});

test('holding the button through the first packs: rhythm, weight, and nobody left standing', () => {
  // What a rule forbids is forbidden in every fight. How a fight is on the whole is measured over all of them together: one of them has a dozen heavy blows, and chance decides who stands behind whom.
  const lines: string[] = [], shoved = { light: [] as number[], heavy: [] as number[] }, quiet: number[] = [];
  const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? 9;
  for (const [seed, size] of [[1, 6], [2, 6], [3, 6], [4, 7], [5, 7], [6, 8], [7, 6], [8, 8], [10, 6], [11, 6], [17, 6], [19, 6]] as const) {
    const o = firstFight(seed, size), at = `seed ${seed}`;
    assert.ok(o.swings.length > 6 && o.kills >= size - 2, `${at}: ${o.swings.length} swings, ${o.kills} finished`);
    // The damage falls on the step in which the clip shows the blade passing.
    for (const w of o.swings) if (w.hit >= 0) assert.ok(Math.abs((w.hit + 1) * STEP - REAP.contact[w.swing]!) <= STEP + 1e-6, `${at}: swing ${w.swing} lands ${w.hit + 1} steps in`);
    assert.ok(o.idleMost <= 6, `${at}: ${o.idleMost} steps with somebody in reach and no swing`); assert.ok(o.idleHandMost <= 12, `${at}: ${o.idleHandMost} steps until the hand was there`);
    // A stop is short, and they do not add up.
    assert.ok(o.stopRunMost <= 6, `${at}: ${o.stopRunMost} steps of hit-stop in a row`); // Over seventy seeds two or three fights reach 17.5%, before the abbey had its vestry as after: the sum is for that much.
    assert.ok(o.stopWindow <= 0.185, `${at}: ${(o.stopWindow * 100).toFixed(0)}% of two seconds standing still`);
    for (const m of o.moved) if (m.far >= 0) shoved[m.heavy ? 'heavy' : 'light'].push(m.far);
    quiet.push(o.quietMost * STEP);
    assert.ok(o.staggers > 40, `${at}: ${o.staggers} steps of stagger`);
    // They take turns, from inside the picture, and close in instead of standing in each other (hounds leap over the others).
    assert.ok(o.striking >= 1 && o.striking <= 4, `${at}: ${o.striking} at once`); assert.deepEqual(o.hidden, [], at);
    // The same seventy: one or two come to 0.24 to 0.26 m for a moment.
    assert.ok(o.overlap < 0.28, `${at}: bodies ${o.overlap.toFixed(2)} m into each other`);
    // A hundred seeds, with the abbey's vestry and without: the mean is 1.4 s either way, and one fight at the most goes past 2.3.
    assert.ok(o.quietMost < 150, `${at}: three of them round her and nobody lifted a hand for ${(o.quietMost * STEP).toFixed(1)} s`);
    assert.ok(o.walkedOn >= 0 && o.walkedOn <= 30, `${at}: walks on after ${o.walkedOn} steps`);
    lines.push(`${(o.steps * STEP).toFixed(1)} s ${o.kills} finished, ${((o.spread * 180) / Math.PI).toFixed(0)} deg round her, ${o.striking} at once, quiet ${(o.quietMost * STEP).toFixed(1)} s`);
  }
  // Every blow moves somebody, a heavy one plainly.
  assert.ok(shoved.light.length > 100 && shoved.heavy.length > 60, `${shoved.light.length} ${shoved.heavy.length}`);
  assert.ok(mid(shoved.light) > 0.1, `light ${mid(shoved.light)}`); assert.ok(mid(shoved.heavy) > 0.45, `heavy ${mid(shoved.heavy)}`);
  assert.ok(mid(quiet) < 1.6, `the longest pause of a fight is mostly ${mid(quiet)} s`);
  console.log(`shoved ${mid(shoved.light).toFixed(2)} and ${mid(shoved.heavy).toFixed(2)} m (${shoved.light.length}, ${shoved.heavy.length} blows), quiet ${mid(quiet).toFixed(1)} s; first fights: ${lines.join('; ')}`);
});

test('nobody begins an attack from outside the picture, anywhere in a run', () => {
  let starts = 0; const hidden: string[] = [];
  for (const seed of [2, 5]) {
    const s = rig.make(seed), { g } = s, r = g.events.reader(), d = g.dungeon, p = g.player, o = new Float32Array(2);
    s.step(STEP);
    for (const l of d.lamps) {
      g.nav.nearestFree(l.x, l.z + 1.7, 0.5, o); Transform.x[p] = o[0]!; Transform.z[p] = o[1]!;
      for (let i = 0; i < 60 * 25; i++) {
        Health.hp[p] = Health.max[p]!; g.input.aimX = l.x + Math.sin(i * 0.004) * 8; g.input.aimZ = l.z + 5 + Math.cos(i * 0.006) * 5; g.input.held = Button.Move;
        s.step(STEP);
        while (r.next()) { const n = r.i, ev = g.events, e = ev.a[n]!; if (ev.type[n] !== Ev.Telegraph || e < 0) continue; starts++; if (!onView(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!)) hidden.push(`skill ${ev.b[n]}`); }
      }
    }
  }
  assert.ok(starts > 150, `${starts}`); assert.deepEqual(hidden, []);
});
