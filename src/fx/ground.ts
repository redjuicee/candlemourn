import { abs, float, floor, fract, max, min, mix, saturate, select, sin, step, texture, vec2, vec3 } from 'three/tsl';
import type { DataTexture } from 'three/webgpu';
import { levelOf, M, mark, type Art } from './art.ts';
import { blaze, ramp } from './ramp.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * How marks look in the stone: the drawing of what `Decals` lays on the floor, one function for each. They only add to `rgb` (light that
 * is there or comes back) and `a` (how much of the floor is covered). Heat is always a number from 0 to 1 that goes through `blaze`.
 */
export interface Ctx {
  art: Art; noise: DataTexture; now: N;
  /** Colour at full heat, times how strong it is now; and how much may be covered. */ base: N; cover: N;
  rgb: N; a: N;
  /** From the middle: a vector, metres, share of the radius; the radius; metres aside and along. */ rel: N; dist: N; rn: N; R: N; lx: N; lz: N;
  len: N; t: N; seed: N; hit: N; n: N; off: N;
  /** Metres of floor under a pixel. */ foot: N; /** Towards the camera, along the floor. */ eye: N; /** The light that falls here. */ lit: N;
  /** Of a warning: its share of the heat when several lie on one spot. */ share: N;
  inFloor: (at: N) => N;
}

/** A full turn as 0..1 without atan; not quite even, which nobody sees in noise. */
const turned = (lx: N, lz: N): N => { const s: N = max(abs(lx).add(abs(lz)), 1e-4), k: N = lz.div(s); return select(lx.greaterThanEqual(0), k.oneMinus().mul(0.25), k.mul(0.25).add(0.75)); };
/** Wax with the room's light on it. slope: how its skin leans, along the floor. */
function skin(c: Ctx, colour: N, height: N, slope: N): N {
  const towards: N = slope.x.mul(c.eye.x).add(slope.y.mul(c.eye.y)).toVar();
  const shine: N = ramp(0.10, 0.62, towards).toVar();
  return colour.mul(c.lit).mul(saturate(towards.mul(1.3).add(0.62)).mul(0.95).add(0.16)).mul(height.mul(0.45).add(0.6)).add(c.lit.mul(shine.mul(shine)).mul(0.34));
}
const WAX: N = vec3(0.36, 0.325, 0.275);

/**
 * A warning. Nothing is drawn on the floor; the floor gives way: it is burnt black up to the exact edge of the blow, where it still
 * smoulders, and the heat below comes up through it from whoever strikes to the rim, which it reaches as the blow lands.
 */
export function warned(c: Ctx, edge: N, flank: N, fill: N, within: N) {
  /** 1 where another warning covers this place too. */ const shared: N = ramp(0.0, 0.10, within).toVar();
  const { t, dist, lx, lz, hit, base, cover, rgb, a } = c;
  const manner: N = floor(c.seed).toVar(), shift: N = fract(c.seed).mul(7.3).toVar();
  const sdf: N = min(edge, flank).toVar(), inside: N = ramp(-0.012, 0.012, sdf).toVar();
  const f: N = c.inFloor(hit.xz).toVar(), grit: N = f.w.sub(0.5).toVar();
  // How far the heat has come up here, 0..1. It runs ahead of the clock a little, in tongues.
  const heat: N = ramp(t.add(0.10), t.sub(0.30), fill.add(grit.mul(0.34)).add(c.n.x.sub(0.5).mul(0.16))).mul(ramp(0, 0.12, t)).toVar(), late: N = t.mul(t).toVar();

  // Strips drawn out along the blow: round whoever sweeps, straight for a rush.
  const rush: N = manner.equal(3), bow: N = manner.equal(1), at: N = select(bow, vec2(lx.div(max(dist, 0.2)).mul(0.42).add(shift), dist.mul(0.36)), vec2(lz.mul(0.13).add(shift), lx.mul(0.42).add(shift)));
  const s: N = (texture(c.art.strand, at) as N).level(levelOf(c.foot.mul(100))).toVar();
  const open: N = heat.mul(0.55).add(late.mul(0.45)).toVar();
  const breaks: N = max(ramp(mix(0.995, 0.80, open), 1, f.x), ramp(mix(0.995, 0.70, open), 1, f.y).mul(0.8)).toVar();
  const about: N = f.x.mul(f.x).mul(0.55).add(f.y.mul(f.y).mul(0.3)).toVar();
  const scored: N = ramp(mix(0.80, 0.60, open), 0.92, s.x.add(s.w.mul(0.10))).toVar();
  // Wax: the low places fill first.
  const level: N = heat.mul(0.80).add(late.mul(0.12)).toVar(), deep: N = level.sub(f.z).toVar(), wet: N = ramp(-0.02, 0.05, deep).mul(heat).toVar();

  const line: N = select(manner.equal(0), breaks, select(manner.equal(2), breaks.mul(0.7), max(scored.mul(shared.mul(0.9).oneMinus()), breaks.mul(shared.mul(0.45).add(0.55))))).toVar();
  const glow: N = line.mul(heat.mul(0.40).add(late.mul(0.32)).add(select(rush, 0.34, 0.10))).add(about.mul(heat).mul(late.mul(0.30).add(0.10))).toVar();
  glow.assign(select(manner.equal(2), max(glow.mul(wet.oneMinus()), wet.mul(ramp(0, 0.40, deep).mul(0.46).add(0.22).add(late.mul(0.12)).sub(f.z.mul(0.42)).add(ramp(0.75, 1, f.y).mul(0.22)).add(c.n.x.sub(0.5).mul(0.35)).max(0.16))), glow));
  // The rim: a seam that eats its way along the burnt edge. Uneven, but nowhere gone.
  // The two sides of a sweep have no seam, only their burnt edge: they all meet at whoever strikes, and four at once would draw a star.
  const keeps: N = select(edge.lessThan(flank), float(1), select(rush, ramp(0.0, 0.5, fill).mul(0.85), ramp(0.25, 0.9, fill).mul(0.55))).toVar();
  // Eaten into from the edge, a hand deep in one place and a finger in the next, like paper: black, and alight where it meets the whole stone.
  const eaten: N = f.w.sub(0.30).mul(0.42).add(c.n.y.sub(0.5).mul(0.16)).add(mix(0.03, 0.07, late)).clamp(0.035, 0.34).toVar(), side: N = select(rush, sdf, edge).toVar();
  const seamed: N = inside.mul(select(rush, select(edge.lessThan(flank), float(1), ramp(0.06, 0.5, fill).mul(0.62)), ramp(0, 0.30, flank))).toVar();
  const front: N = ramp(0.045, 0.004, abs(side.sub(eaten))).mul(ramp(0.25, 0.75, c.n.z.mul(0.7).add(f.y.mul(0.5)).add(0.28))).toVar();
  const lipped: N = ramp(mix(0.030, 0.050, late).add(ramp(0.42, 0.75, f.w).mul(0.085)).add(c.n.x.mul(0.03)), 0.0, side).mul(ramp(0.33, 0.66, c.n.y.mul(0.62).add(f.w.mul(0.42)).add(late.mul(0.10))).mul(0.82).add(0.18)).toVar();
  const seam: N = max(lipped.mul(late.mul(0.24).add(0.58)), front.mul(late.mul(0.25).add(0.50))).mul(seamed).mul(shared.mul(0.80).oneMinus()).toVar(), bank: N = ramp(eaten.add(0.16), eaten.mul(0.7), sdf).mul(inside).mul(keeps).mul(shared.mul(0.7).oneMinus()).toVar();
  const rim: N = seam;
  const crumbs: N = ramp(0.70, 0.95, f.y).mul(bank).mul(late.mul(0.3).add(0.36));
  const total: N = max(max(glow.mul(inside), rim), crumbs).toVar();
  rgb.assign(blaze(base, total).add(base.mul(vec3(0.5, 0.22, 0.1)).mul(bank.mul(0.020).add(heat.mul(inside).mul(late.mul(0.030).add(0.004))))).mul(c.share));
  // Burnt: black at the rim, thinner inwards, blackest beside a break, with the stone's own pattern left in it.
  const burnt: N = max(bank.mul(0.93), inside.mul(mix(select(rush, ramp(0, 0.6, fill).mul(0.26), 0.40), 0.72, heat))).add(about.mul(inside).mul(0.35)).add(grit.mul(0.40).mul(inside)).toVar();
  const spill: N = ramp(-0.10, 0, sdf).mul(inside.oneMinus()).mul(keeps).mul(0.40);
  // A rush begins under whoever makes it: there the burn has no edge, it only comes up out of the stone.
  const begun: N = select(rush, ramp(0, 0.20, fill.add(grit.mul(0.16))), float(1)).toVar();
  rgb.mulAssign(begun);
  a.assign(saturate(max(burnt, spill)).mul(cover).mul(begun));
}

/** Burnt floor: soot thrown outwards, ash in it, seams that go on glowing. */
export function scorched(c: Ctx) {
  const turn: N = c.seed.mul(6.283), co: N = sin(turn.add(1.5708)), si: N = sin(turn), q: N = c.rel.div(c.R).toVar(); // shader-ok: R is at least 0.001 (decals.ts)
  const p: N = vec2(q.x.mul(co).sub(q.y.mul(si)), q.x.mul(si).add(q.y.mul(co))).toVar();
  const m: N = mark(c.art.marks, p, select(c.seed.lessThan(0.5), float(M.Burn), float(M.Burn + 1)), levelOf(c.foot.div(c.R).mul(128))).toVar(), f: N = c.inFloor(c.hit.xz.add(c.off)).toVar(); // shader-ok: R is at least 0.001 (decals.ts)
  const live: N = saturate(c.t.mul(2.4).oneMinus()).toVar(), grain: N = f.w.sub(0.5).mul(0.5).add(1);
  c.a.assign(saturate(m.x.mul(grain).mul(c.cover).mul(1.15)).mul(ramp(1, 0.6, c.t)));
  c.rgb.assign(c.lit.mul(vec3(0.030, 0.027, 0.026)).mul(ramp(0.5, 0.9, m.y)).mul(c.a));
  const heat: N = max(m.z.mul(ramp(0.25, 0.9, f.x.mul(0.6).add(f.y.mul(0.7)).add(f.w.mul(0.25)))).mul(1.05), ramp(0.72, 1, f.y).mul(m.x).mul(0.75)).mul(live.mul(0.78)).mul(c.n.x.mul(0.8).add(0.5));
  c.rgb.addAssign(blaze(c.base.mul(0.66), heat));
}

/** Molten wax that has been poured out: it creeps, folds, skins over from the rim, and the last heat goes from its seams. */
export function poured(c: Ctx) {
  const flow: N = c.hit.xz.add(c.off).add(vec2(c.now.mul(0.030), c.now.mul(-0.022)).mul(c.t.oneMinus())).toVar();
  const far: N = c.rn.add(c.n.x.sub(0.5).mul(0.40)).add(c.n.y.sub(0.5).mul(0.13)).toVar(), sd: N = float(1).sub(far).mul(c.R).toVar(); // metres to its rim, about
  const e: N = ramp(0, 0.022, sd).toVar(), f: N = c.inFloor(flow).toVar();
  const step_: N = 0.018, gx: N = c.inFloor(flow.add(vec2(step_, 0))).z.sub(f.z), gy: N = c.inFloor(flow.add(vec2(0, step_))).z.sub(f.z);
  const lip: N = ramp(0.13, 0.01, sd).toVar(), out: N = c.rel.div(max(c.dist, 0.05));
  const slope: N = vec2(gx, gy).mul(-3.4).add(out.mul(lip).mul(0.85)).toVar(), high: N = f.z.mul(0.7).add(0.3).mul(ramp(0, 0.07, sd).mul(0.5).add(0.5));
  const hot: N = c.t.oneMinus().toVar();
  // Dark where it has just begun to set, bone where it has set.
  const crust: N = mix(vec3(0.085, 0.064, 0.047), WAX.mul(0.62), ramp(0.45, 1.0, c.t));
  c.rgb.assign(skin(c, crust, high, slope).mul(e).mul(c.cover));
  const low: N = f.z.oneMinus().toVar(), inner: N = ramp(0.02, 0.34, sd);
  const heat: N = saturate(low.mul(1.25).add(hot.mul(0.95)).sub(1.02).add(c.n.x.sub(0.5).mul(0.5))).mul(inner.mul(0.65).add(0.35)).toVar(), seams: N = ramp(0.72, 1, f.y).mul(hot).mul(0.35);
  c.rgb.addAssign(blaze(c.base, max(heat.mul(0.86), seams)).mul(e));
  // Contact: the floor is dark and warm just outside.
  const near: N = ramp(-0.10, 0, sd).mul(e.oneMinus());
  c.a.assign(max(e, near.mul(0.55)).mul(c.cover));
  c.rgb.addAssign(c.base.mul(vec3(0.06, 0.03, 0.02)).mul(ramp(-0.22, 0, sd)).mul(e.oneMinus()).mul(hot).mul(0.35));
}

/** What a planted candle holds: a low bank of its own wax round it, lit from within, and warmth in the joints of the floor. */
export function held(c: Ctx) {
  const f: N = c.inFloor(c.hit.xz.add(c.off)).toVar(), way: N = c.n.x.sub(0.5).mul(0.16).add(c.n.y.sub(0.5).mul(0.07));
  const wide: N = c.n.y.mul(0.09).add(0.035).toVar(), off: N = c.dist.sub(c.R.mul(0.955)).add(way).toVar(), bank: N = ramp(wide, wide.mul(0.35), abs(off)).toVar();
  const gone: N = ramp(0.28, 0.46, c.n.z.mul(0.35).add(c.n.x.mul(0.65))).toVar(), wax: N = bank.mul(gone).mul(ramp(1.02, 0.995, c.rn)).toVar();
  const out: N = c.rel.div(max(c.dist, 0.05)), inside: N = ramp(1.0, 0.93, c.rn);
  const warm: N = saturate(c.rn.oneMinus()).toVar(), creep: N = (texture(c.noise, c.hit.xz.mul(0.13).add(c.now.mul(0.02))) as N).level(1).x.toVar();
  const wave: N = sin(c.rn.mul(9).sub(c.now.mul(1.9)).add(c.n.x.mul(5))).mul(0.5).add(0.5).toVar();
  const joints: N = max(ramp(0.90, 1, f.x), ramp(0.88, 1, f.y).mul(0.7)).mul(inside).mul(wave.mul(0.24).add(0.22)).mul(creep.mul(0.9).add(0.35));
  const heat: N = max(joints, wax.mul(f.z.oneMinus().mul(0.45).add(0.12)).mul(creep.mul(0.6).add(0.7)));
  const slope: N = out.mul(off.div(max(wide, 0.01)).clamp(-1, 1)).mul(0.8); // shader-ok: at least 0.01
  c.rgb.assign(skin(c, WAX, f.z, slope).mul(wax).mul(0.75).add(blaze(c.base, heat)).add(c.base.mul(inside).mul(warm.mul(warm).mul(0.10).add(0.004)).mul(creep.mul(0.8).add(0.3))).mul(c.t));
  c.a.assign(max(wax.mul(0.75), inside.mul(c.cover)).mul(c.t));
}

/** The floor passes a blow on: dust and light run outwards through its breaks, torn, and are gone. */
export function shaken(c: Ctx) {
  const at: N = c.t.oneMinus().mul(c.t.oneMinus()).oneMinus().toVar(), w: N = max(c.len, 0.05), dir: N = c.rel.div(max(c.dist, 0.05));
  const ray: N = (texture(c.noise, dir.mul(0.31).add(c.off).add(vec2(c.rn.mul(0.05), 0))) as N).level(0).toVar(), f: N = c.inFloor(c.hit.xz.add(c.off)).toVar();
  const x: N = c.rn.sub(at.mul(0.93)).add(ray.x.sub(0.5).mul(0.26)).add(c.n.y.sub(0.5).mul(0.10)).toVar(), m: N = x.mul(c.R).toVar();
  const wake: N = ramp(0.03, -0.01, x).mul(ramp(w.negate(), 0, x)).toVar(), crest: N = ramp(0.05, 0, m).mul(ramp(-0.26, -0.03, m)).toVar(), fade: N = c.t.oneMinus().toVar();
  const torn: N = ramp(0.40, 0.72, ray.y.mul(0.55).add(c.n.x.mul(0.5))).toVar(), breaks: N = max(ramp(0.78, 1, f.x), ramp(0.8, 1, f.y).mul(0.7)).toVar();
  const heat: N = max(crest.mul(torn).mul(f.w.mul(0.55).add(0.30)), breaks.mul(wake).mul(0.62)).mul(fade.mul(0.75).add(0.1));
  c.rgb.assign(blaze(c.base.mul(1.15), heat).mul(ramp(0, 0.35, fade)));
  const dust: N = crest.mul(torn).mul(f.w.mul(0.7).add(0.3)).mul(c.cover).mul(fade).toVar();
  c.rgb.addAssign(c.lit.mul(vec3(0.17, 0.15, 0.13)).mul(dust));
  c.a.assign(max(dust, wake.mul(wake).mul(c.cover).mul(fade).mul(f.w.mul(0.6).add(0.45))));
}

/** Stone struck once: breaks with depth and light on their edges, and what is under them going out. */
export function broken(c: Ctx) {
  const turn: N = c.seed.mul(6.283), co: N = sin(turn.add(1.5708)), si: N = sin(turn), q: N = c.rel.div(c.R).toVar(); // shader-ok: R is at least 0.001 (decals.ts)
  const p: N = vec2(q.x.mul(co).sub(q.y.mul(si)), q.x.mul(si).add(q.y.mul(co))).toVar(), e: N = vec2(c.eye.x.mul(co).sub(c.eye.y.mul(si)), c.eye.x.mul(si).add(c.eye.y.mul(co)));
  const which: N = select(fract(c.seed.mul(7)).lessThan(0.5), float(M.Blow), float(M.Blow + 1)).toVar(), lv: N = levelOf(c.foot.div(c.R).mul(128)).toVar(), wide: N = max(c.foot, 0.012).div(c.R).mul(1.3); // shader-ok: R is at least 0.001 (decals.ts)
  const m: N = mark(c.art.marks, p, which, lv).toVar(), m2: N = mark(c.art.marks, p.add(e.mul(wide)), which, lv).toVar(), f: N = c.inFloor(c.hit.xz).toVar();
  const live: N = saturate(c.t.mul(2.6).oneMinus()).toVar(), stay: N = ramp(1, 0.75, c.t);
  // The far side of a break catches the light, and plates have tilted.
  const catch_: N = saturate(m2.x.sub(m.x)).mul(0.9).add(m.y.sub(0.5).mul(m.w).mul(0.5)).toVar();
  c.a.assign(saturate(max(m.x.mul(0.96), m.w.mul(0.42).mul(f.w.add(0.35)))).mul(c.cover).mul(stay));
  c.rgb.assign(c.lit.mul(vec3(0.16, 0.145, 0.13)).mul(saturate(catch_)).mul(c.cover).mul(stay));
  const heat: N = max(m.x.mul(m.z.mul(0.6).add(0.45)), m.z.mul(0.42)).mul(live.mul(0.92)).mul(c.n.x.mul(0.5).add(0.72)).mul(ramp(1, 0.25, c.rn).mul(0.6).add(0.4));
  c.rgb.addAssign(blaze(c.base, heat));
}

/** How far a lamp is lit: a gutter of old wax round it, and fire going round in it. */
export function kindled(c: Ctx) {
  const f: N = c.inFloor(c.hit.xz.add(c.off)).toVar(), wide: N = c.n.y.mul(0.05).add(0.035).toVar(), off: N = c.dist.sub(c.R.mul(0.93)).add(c.n.x.sub(0.5).mul(0.05)).toVar();
  const band: N = ramp(wide, wide.mul(0.35), abs(off)).toVar(), turn: N = turned(c.lx, c.lz), head: N = c.t.sub(turn).toVar(), lit: N = ramp(-0.004, 0.004, head).toVar();
  const lick: N = (texture(c.noise, c.hit.xz.mul(0.33).add(vec2(c.now.mul(0.21), c.now.mul(-0.17)))) as N).level(0).toVar();
  const heat: N = lit.mul(band).mul(lick.x.mul(0.6).add(0.34).add(ramp(0.05, 0, head).mul(0.45)));
  const slope: N = c.rel.div(max(c.dist, 0.05)).mul(off.div(max(wide, 0.01)).clamp(-1, 1)).mul(0.7); // shader-ok: at least 0.01
  c.rgb.assign(skin(c, WAX, f.z, slope).mul(band).mul(0.6).add(blaze(c.base, heat)).add(c.base.mul(lit.mul(ramp(0.34, 0, abs(off))).mul(0.05).add(ramp(1, 0.2, c.rn).mul(c.t).mul(0.035)))));
  c.a.assign(band.mul(c.cover).mul(2).min(0.85));
}

/** Her health at her feet: a scratch of cold light in the stone, broken where the stone is, that shortens. It never shines. */
export function lifeLeft(c: Ctx) {
  const share: N = c.lz.div(max(abs(c.lx).add(abs(c.lz)), 1e-4)).oneMinus().mul(0.5).toVar(), low: N = c.len, away: N = abs(c.dist.sub(c.R.mul(0.92)).add(c.n.x.sub(0.5).mul(0.035))).toVar();
  const f: N = c.inFloor(c.hit.xz).toVar(), lit: N = ramp(c.t.add(0.004), c.t.sub(0.004), share).toVar(), was: N = ramp(c.share.add(0.004), c.share.sub(0.004), share).mul(lit.oneMinus()).toVar();
  const thin: N = low.mul(0.020).add(0.013).toVar(), line: N = ramp(thin.mul(2), thin.mul(0.5), away).toVar();
  // Worn away in places and gone over a joint; whole when there is little left of it.
  const worn: N = max(ramp(0.44, 0.64, c.n.y.mul(0.6).add(f.w.mul(0.45))).mul(0.95).add(0.05), low.mul(0.75)).mul(ramp(1, 0.86, f.x).mul(0.6).add(0.4)).toVar(), end: N = ramp(c.t.sub(0.035), c.t, share).mul(lit).mul(step(c.t, 0.995));
  c.rgb.assign(c.base.mul(line.mul(worn).mul(lit.mul(end.mul(0.34).add(0.12).add(low.mul(0.42))).add(was.mul(0.14)).add(0.025)).add(ramp(0.10, 0, away).mul(lit).mul(0.018))));
  c.a.assign(ramp(0.09, 0.02, away).mul(0.42).mul(worn.mul(0.5).add(0.5)).mul(c.cover));
}

/** Thrown wax that has landed. */
export function splattered(c: Ctx) {
  const q: N = vec2(c.lx, c.lz).div(c.R).toVar(), which: N = floor(c.len.add(0.5)).toVar(), lv: N = levelOf(c.foot.div(c.R).mul(128)).toVar(), wide: N = max(c.foot, 0.010).div(c.R); // shader-ok: R is at least 0.001 (decals.ts)
  const m: N = mark(c.art.marks, q, which, lv).toVar(), mx: N = mark(c.art.marks, q.add(vec2(wide, 0)), which, lv).y.sub(m.y), my: N = mark(c.art.marks, q.add(vec2(0, wide)), which, lv).y.sub(m.y);
  // From the picture's own axes back to the floor's: lx = x dz - z dx, lz = x dx + z dz.
  const dir: N = c.rel.mul(c.lz).add(vec2(c.rel.y.negate(), c.rel.x).mul(c.lx)).div(max(c.dist.mul(c.dist), 1e-4)).toVar();
  const slope: N = vec2(mx.mul(dir.y).add(my.mul(dir.x)), my.mul(dir.y).sub(mx.mul(dir.x))).negate().mul(1.6);
  const cool: N = ramp(0, 0.16, c.t).toVar(), e: N = m.x.mul(ramp(1, 0.86, c.t)).toVar(), hot: N = saturate(c.t.mul(6.5).oneMinus()).toVar();
  c.a.assign(e.mul(c.cover));
  c.rgb.assign(skin(c, mix(vec3(0.17, 0.125, 0.085), WAX, cool.mul(0.8)), m.y, slope).mul(c.a));
  c.rgb.addAssign(blaze(c.base, hot.mul(m.z.mul(0.34).add(m.y.mul(0.42)).add(0.16)).mul(hot.mul(0.3).add(0.7)).mul(c.n.x.mul(0.6).add(0.66))).mul(e));
}

/** The path of a heavy blade, burnt into the stone: scratches side by side, soot, and embers in them for a second. */
export function raked(c: Ctx) {
  const half: N = max(c.len, 0.1), across: N = c.rn.sub(0.80).div(0.22).toVar(), side: N = abs(c.lx).div(max(c.dist, 0.1)).toVar(), limit: N = sin(min(half, 1.5)), ahead: N = select(half.greaterThan(1.57), ramp(-0.9, -0.2, c.lz.div(max(c.dist, 0.1))), step(0, c.lz).mul(ramp(limit, limit.mul(0.80), side))).toVar();
  const s: N = (texture(c.art.strand, vec2(turned(c.lx, c.lz).mul(1.6).add(c.seed), c.dist.mul(0.55).add(c.seed.mul(3)))) as N).level(levelOf(c.foot.mul(140))).toVar(), f: N = c.inFloor(c.hit.xz).toVar();
  const band: N = saturate(across.mul(across).oneMinus()).mul(ahead).toVar(), cut: N = ramp(0.60, 0.92, s.x.add(band.mul(0.22)).sub(0.10)).mul(ramp(0.05, 0.5, band)).toVar();
  const live: N = saturate(c.t.mul(3.2).oneMinus()).toVar(), stay: N = ramp(1, 0.45, c.t);
  c.a.assign(max(cut.mul(0.85), ramp(0.1, 0.9, band.mul(s.y.mul(0.8).add(0.45))).mul(0.55)).mul(f.w.mul(0.6).add(0.6)).mul(c.cover).mul(stay));
  const heat: N = max(cut.mul(s.w.mul(0.35).add(0.45)).mul(ramp(0.35, 0.62, c.n.y.mul(0.6).add(f.w.mul(0.45)))), ramp(0.75, 1, f.y).mul(band).mul(0.7)).mul(live).mul(c.n.x.mul(0.7).add(0.6));
  c.rgb.assign(blaze(c.base, heat.mul(0.9)));
}
