import { component } from '../core/ecs.ts';

/** Position on the floor plan. `p*` hold the previous step for interpolation; the loop writes them, systems never do. */
export const Transform = component('Transform', { x: 'f32', y: 'f32', z: 'f32', rot: 'f32', px: 'f32', py: 'f32', pz: 'f32', prot: 'f32' });

/**
 * Movement intent and body. Systems set vx/vz (wanted velocity, m/s) every step; the movement system
 * integrates it with walls and other bodies. kx/kz is knockback velocity, which decays by itself.
 * ghost: 1 passes through bodies, 2 also is not pushed. heavy bodies (mass) push light ones aside.
 */
export const Motion = component('Motion', { vx: 'f32', vz: 'f32', kx: 'f32', kz: 'f32', radius: 'f32', mass: 'f32', ghost: 'u8', blocked: 'u8' });

/** armor: share of damage ignored (0..1). invuln: sim time until which hits do nothing. hurtAt: sim time of the last hit. */
export const Health = component('Health', { hp: 'f32', max: 'f32', armor: 'f32', invuln: 'f32', hurtAt: 'f32' });

/** side: Side. poise: damage that must land within a second to stagger; poiseLeft counts down. */
export const Fighter = component('Fighter', { side: 'u8', poise: 'f32', poiseLeft: 'f32', power: 'f32', level: 'u8' });

/** What the character renderer draws. flash 0..1 white hit flash, dissolve 0..1, flame 0..1 head flame, seed varies size and tint, glow 0..1 warm emission. */
export const Model = component('Model', { id: 'u8', scale: 'f32', flash: 'f32', dissolve: 'f32', flame: 'f32', seed: 'f32', glow: 'f32', hidden: 'u8' });

/** Animation state. Use `play` and `sync` in game/anim.ts instead of writing these. */
export const Anim = component('Anim', { clip: 'u8', time: 'f32', rate: 'f32', loop: 'u8', done: 'u8', prevClip: 'u8', prevTime: 'f32', blend: 'f32', blendRate: 'f32' });

/** Timed effects. *Until are sim times. burn is damage per second; slow is the speed multiplier while it lasts (0 means unset). */
export const Status = component('Status', { burn: 'f32', burnUntil: 'f32', burnBy: 'i32', slow: 'f32', slowUntil: 'f32', stunUntil: 'f32' });

/** Enemy mind. `state` and `kind` are private to game/enemies. target and pack are entity handles / pack ids. */
export const Brain = component('Brain', { kind: 'u8', state: 'u8', timer: 'f32', cd0: 'f32', cd1: 'f32', cd2: 'f32', target: 'i32', pack: 'i32', homeX: 'f32', homeZ: 'f32', seed: 'f32', token: 'u8', combo: 'u8', aimX: 'f32', aimZ: 'f32' });

/** A flying shot. pierce: how many bodies it may still pass. data: free for the skill. */
export const Projectile = component('Projectile', { skill: 'u8', side: 'u8', owner: 'i32', vx: 'f32', vz: 'f32', vy: 'f32', life: 'f32', radius: 'f32', damage: 'f32', pierce: 'i32', flags: 'u8', lastHit: 'i32', data: 'f32' });

/** A patch on the floor that does something while it lasts: fire line, planted candle, wax puddle. A line when len > 0 (along dx, dz). */
export const Zone = component('Zone', { skill: 'u8', side: 'u8', owner: 'i32', radius: 'f32', len: 'f32', dx: 'f32', dz: 'f32', life: 'f32', max: 'f32', dps: 'f32', tick: 'f32' });

/** An item lying on the floor. item: index into PlayerState.world items (see game/loot). age in seconds. */
export const Loot = component('Loot', { item: 'i32', rarity: 'u8', slot: 'u8', age: 'f32' });

/** One of the well-remembered (docs/NIGHTS.md, 2). trait, trait2: Trait in data/nights.ts, 0 for none. name: index into FINISHED. at, n: private to systems/elites.ts. */
export const Elite = component('Elite', { trait: 'u8', trait2: 'u8', name: 'i32', at: 'f32', n: 'f32' });

/** One of the people of the Late House: their NpcId. They have a Transform, a Model and an Anim, and nothing that can be hurt. */
export const Folk = component('Folk', { npc: 'u8' });

/** A door between the abbey and the Late House, for the pointer: 0..2 beside that lamp, 3 the house's own. */
export const Doorway = component('Doorway', { index: 'u8' });

/** A finished body. t counts up; the corpse system dissolves and removes it. */
export const Corpse = component('Corpse', { t: 'f32', hold: 'f32' });
