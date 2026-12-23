# Game design

A 10-minute vertical slice. Depth over breadth: five systems, each finished before anything is added. Every number here lives in `src/game/data/*.ts`; change it there.

## The one idea the systems share

**Your health is flesh, your Flame is light.** The Flame resource is the fuel of your lantern. Skills burn it, and your light really shrinks as it falls: low Flame means a small dim circle, hidden enemies and less warning. Finishing the dead gives it back, but the neck of the lantern is narrow: about 7 a second goes in, and most of what a crowd offers beyond that is spilled, so light stays scarce however many there are. So the most aggressive play is also the brightest, and spending everything leaves you blind for a moment.

The Late House, money, gear, the stash, dying and later nights have a page of their own: [HOME.md](HOME.md).

## 1. Movement and control

- Left click or hold: walk to the pointer. On an enemy: approach and use the basic attack until it is finished. Shift: attack in place.
- Right click, Q, W, E, R: skills, aimed at the pointer. Space: dodge step (Wickstep). 1: Chrism (heal). F: stand still and swing, the same as Shift. G: names of things on the floor, on or off (on at the start). I, Tab or C: keepsakes. Esc: pause.
- A controller (`engine/pad.ts`, `input.ts` padFrame, `ui/walk.ts`): the left stick walks straight, without a path (`g.input.stickX/Z`, full speed from 80 of 100); the nearest of the dead in a cone of the aim is meant and has a pale ring underfoot; A strikes, or takes, opens and talks where nobody is near; X, Y, RB, RT, LT are the skills, LB or up the Chrism. Pages need nothing of their own for it: what a click would reach can be walked to. A page that turns its leaves with the up and down keys says so with `data-turns`. Something asked while she can walk (the arms of a post) sets `shell.asks`. Asked while she can still walk (`shell.asks`: arms of a post, a bench, a cart, two things held out): the cross chooses, A takes; what can be chosen is listed in `CHOICE` of `ui/walk.ts`. `node bench/padpages.mjs` goes over every page with the controller alone and with the keys alone; `node bench/pad.mjs` plays a visit. Our own garbage for it is 2 bytes a picture, the browser's list of controllers up to about 1.2 KB (`bench/padbytes.ts`).
- Keys are given out in `engine/keys.ts` and kept in the settings. Ask `actOf(e.code)`, never a code of your own; print one with `cap('Q')` or `keyCap('Q')` (`ui/caps.ts`), which also knows the controller's shapes. A key in a sentence is written '[M]' and read through `handText` or `handLine` (`ui/caps.ts`), which say the key of now, or the button.
- With the button held, the enemy she is fighting is let go when the pointer is dragged more than 2.6 m away from it: then she walks. Whatever the hold began as, she swings when the pointer is on one of the dead within her reach, so the button never does nothing.
- Movement answers on the same step the click arrives, with a straight-line check on the main thread, and the worker's path replaces it when it comes back.
- Attacks can be cancelled by the dodge at any time and by movement after the hit frame. Inputs are buffered for 0.2 s.

## 2. The Mourner's skills

| Input | Skill | What it does | Flame |
| --- | --- | --- | --- |
| Left | **Reap** | Three-swing chain with the bladed snuffer: wide, wide, heavy. The third knocks back. Bites whole into the nearest (the third into two), 30 to 45% into the rest. Gives +4 Flame for the first one hit and +0.5 for each other. | gives |
| Right | **Cinder Lance** | A piercing bolt of fire; ignites, and keeps 82% of its strength after each body. Lights the corridor as it flies. | 12 |
| Q | **Censer** | Swing the lantern on its chain in a full circle around you, for as long as you hold it (up to 1.6 s). Pulls the light with it. Whole into the four nearest, half into the rest. | 9 + 14/s |
| W | **Vigil** | Plant a candle. For 6 s it burns what stands near it, slows them and draws the weaker dead to it. | 25 |
| E | **Snuff** | A crushing overhead blow. Finishes any non-boss enemy under 25% health outright; each finish refunds its cost and half its cooldown. | 18 |
| R | **Dawnfall** | All remaining Flame (at least 40) goes up at once: a huge wave of light, damage by Flame spent. Your lantern then gutters. | all |
| Space | **Wickstep** | A 4.5 m dash that ignores bodies and hits, leaving a line of fire. 2 charges. | 0 |

Unlocks: Reap, Cinder Lance and Wickstep from the start; Censer at level 2, Snuff at 3, Vigil at 4, Dawnfall at 5.

## 3. The dead

| Enemy | Role | Behaviour |
| --- | --- | --- |
| Tallowed | swarm | Slow walk, sudden lunge. Alone harmless, in twenties a wall. Two silhouettes. |
| Wickhound | flanker | Circles outside your light, then leaps from the dark. Light reveals it. |
| Chandler | ranged | Keeps its distance, lobs molten wax that leaves a burning puddle. Runs when you close in. |
| Tollman | brute | Slow, armoured, telegraphed slam with a shockwave. Its third slam leaves it stuck for 1.5 s. |

Rules: every attack over 10% of the player's health is telegraphed at least 0.5 s ahead with a shape on the floor. At most 4 melee attackers strike at the same moment; others jostle and wait. Nothing begins an attack from outside the picture. Hits flash, stagger and push, a light one still makes a body flinch, and the last one throws the body about half as far again, with its own short stop. Packs notice you together.

**Osmer** has three phases (see LORE.md): sweeping wax waves and a grab-line; then he puts out the four arena lamps, which you relight by standing by them while adds come; then fast, desperate, exposed.

**Hester Quill** (the Weir, PLACES.md): rings of water from under her key with gaps that shift, and a wave across the whole floor with one dry way through; then the paddles of the wheel, lane by lane, while the drowned come up; then only her two hands. Lit lamps weaken him. About 90 seconds at the expected level.

**The second time.** Whoever has put out one of the three candles before is met with one more move in the second or third part, never twice in twenty seconds, and with a line that half knows her (`src/game/enemies/again.ts`, `data/again.ts`, `words/again.ts`). Osmer pours four rings from the wall inwards, with two gaps that go round. Hester lets two waves cross, dry where both leave a way. Harvey whistles, and a row of corn walks over the field with one opening and the Gleaners behind it. The first meeting is as it was, step for step.

## 4. Keepsakes (loot)

Eight places: Snuffer, Shroud, Lantern, Ring, and the four small ones worth half as much, Hood, Gloves, Boots, Brooch. Three rarities: *plain*, *kept*, *cherished*. Kept items have 1-2 affixes, cherished ones have a named effect that changes a skill (for example: Lance forks on the first enemy it kills; Wickstep's fire line lasts twice as long; Reap's third swing throws a wave). A run drops about 14 items, at least 2 cherished, and those two always change one of her own skills. Picking up by clicking or walking over; an upgrade arrow says at once whether it is better. The first things found fill the empty places. Pennies, merchants, the dipping pot and the cupboard are in the Late House ([HOME.md](HOME.md)).

## 5. The level

One dungeon, generated from a seed with a fixed sequence so the pacing always holds:

| Minutes | Place | Beat |
| --- | --- | --- |
| 0-1 | Lychgate Stair | Alone, dark, first three Tallowed. Learn to walk, reap, lance. |
| 1-3 | Pouring Hall (lamp 1) | Swarms, first Chandlers. |
| 3-5 | Dumb Belfry (lamp 2) | Hounds in the dark, first Tollman. |
| 5-7.5 | Row of Names (lamp 3) | Everything together. The big fight: 60 on screen. |
| 7.5-8 | Ninth Stair | Quiet. One pair of small shoes. A free Chrism. |
| 8-10 | The Keeping | Osmer. |

The three lamp halls hang off a hub (the Cloister Well) and may be done in any order; later ones scale up. When its lamp is lit, 85 get up in the Row of Names if it is the last of the three, 47 if it is the first; about sixty of the 85 are in the picture at once. Lighting a lamp makes her whole and fills her Flame and her flask, and standing beside a burning one with nobody awake near mends her, 9% a second. Lamps are checkpoints: dying returns you to the last one lit, with the dead you finished still finished. If Osmer comes to his end while she is out, she gets up where she lies. The memories come in the order the lamps are lit, whichever halls those are.

## Milestones

1. **Engine base.** Loop, ECS, renderer, tiers, dynamic resolution, overlay, benchmark. *Exit: the benchmark runs by itself.*
2. **A lit room.** Dungeon kit, materials, lights, shadows, fog, post. *Exit: one screenshot worth showing.*
3. **One good fight.** The Mourner, Reap, Lance, Wickstep, Tallowed, hit feel, sound. *Exit: fighting twenty Tallowed is fun with nothing else in the game.*
4. **The whole cast.** All skills and enemies, 60 at once. *Exit: the heavy fight passes its budgets.*
5. **The level.** Generation, lamps, gates, keepsakes, checkpoints, story. *Exit: playable start to Osmer's door.*
6. **Osmer.** Three phases and the ending.
7. **Polish.** Full run, tuning, performance on real hardware.
