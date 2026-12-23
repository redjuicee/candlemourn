# The rooms

How each place tells its part of the story using only the kit in `docs/ART.md`. The scenes below are data in `src/game/data/vignettes.ts`; the recipes here are copied from it, and if the two ever differ, the data is right.

## Reading a recipe

- Metres and degrees, local to the scene, middle at 0, 0. `+z` is the open side, where the player comes from. A scene marked *wall* has the wall face at `-d/2`.
- `rot` is three.js `rotation.y`: 0 faces +z, 90 faces +x, 180 faces the wall.
- `unlit` means the piece has wicks and nobody has lit them. Which candles are out matters as much as which are burning.
- Wall pieces in a scene (`wall_arch`, `wall_niches`, `arch`) take the place of the room's own wall there.
- Heights of things on top of things come from `TOP` in the data file. The scenes were laid out assuming these sizes; if a model differs by more than 20 cm, look at the scene again: table 1.8 x 0.9, bench 1.6 x 0.4, sarcophagus 1.1 x 2.2 (long side along z), vat 1.8 across, mould rack 1.6 x 0.7, fallen bell 1.6 across, lamp 0.9 across, great candle 3 across, the longest side of everything else along x.

## Rules for every room

1. **One scene, one sentence.** If it needs explaining it is two scenes or none.
2. **Light says who still cares.** Somebody lit every candle that is burning. A swept, lit corner in a dark hall is a person. Never light a room evenly.
3. **Wax says how long.** Tilt nothing and break little: this place was not attacked, it was left on. Damage is drips, sag and things set where they stood.
4. **Scenes stand clear of the fight.** Those marked *wall* line the two far sides, where the camera can see them. The near sides get `wall_low` and nothing tall. Keep a lane at least 3 m wide between scenes.
5. **The dead are busy.** Before they notice you, each is doing one thing and is not looking at you. Notice goes through a pack in about half a second, nearest first, so that you see them stop.
6. **Never use the `sit` clip before the ending.** They stand behind benches, beside tables, next to the queue. None of the dead have sat down in eleven years. When the candle goes out, they all do.
7. **There is one pair of shoes in the game.** Do not use the piece as set dressing.

## 1. The Lychgate Stair

**Sentence:** this was an ordinary place of work, and it is still open.

**Layout.** A long descending corridor, 8 m wide and about 32 m, with two landings and one turn. `stairs` between the landings. No branches. The first ten metres are empty: walking and light only.

**Light.** The door behind you is the only cold light, and it is gone after the turn. After that, one scene in sight at a time, each lit by a single small flame, so the player learns that light means somebody.

**Order.** The pay table is the first thing seen, before any of the dead. The sweeper is the first of the dead, met alone, walking to and fro in a clean half circle with their back to you half of the time. The queue and its one patient visitor come next. The benches fill the second landing.

**Doing before they notice.** Sweeping. Standing at the foot of an open sarcophagus, waiting to be told. Nobody here is in a group.

**What comes next.** At the last step the corridor opens to the right and the cold light of the Cloister Well is on the floor before the room is.

### The pay table

`stair_pay_table`: 4 x 3 m, wall, always placed. The pay table. Mourners are paid at the door. The box is open, and nobody took the money. Goes with (carved): *Mourners are paid at the door, / and fed.*

```text
table             x     0  z     0  rot    0
bench             x  0.35  z -0.95  rot    8
candles_a         x -0.55  z  0.05  rot   40  y 0.8  scale 0.7
chest_open        x  1.45  z  -0.3  rot  -20  scale 0.7
crate             x  -1.5  z  -0.9  rot   12
light: flame      x -0.55  z   0.1  y 1.3  radius 5  strength 0.8
```

### Still swept

`stair_still_swept`: 5 x 4 m, wall, always placed, keep clear. A clean half circle of floor. The rubble has been swept to the edge of it, and will be again.

```text
rubble_a          x    -2  z  -1.3  rot    0  scale 0.6
rubble_b          x  -1.1  z  -1.6  rot   70  scale 0.5
bones             x  -0.2  z -1.65  rot   90  scale 0.8
rubble_a          x   0.8  z  -1.6  rot  160  scale 0.5
rubble_b          x   1.9  z  -1.2  rot  215  scale 0.6
candles_a         x   0.3  z -1.75  rot    0  scale 0.6
light: flame      x   0.3  z  -1.6  y 0.5  radius 4  strength 0.5
tallowed: walk    x  -1.5  z   0.2  rot   90  and back, 3 m
```

### The queue

`stair_queue`: 7 x 4 m, wall, optional. Four in the queue to be carried down. The fourth got tired of waiting. Goes with (scratched): *Told to wait here. / Did not ask how long.*

```text
sarcophagus       x  -2.5  z  -0.6  rot    0
sarcophagus       x  -0.9  z -0.55  rot    3
sarcophagus       x  0.75  z  -0.5  rot   -4
sarcophagus_open  x   2.5  z -0.25  rot  -14
candles_b         x  -2.5  z  -0.9  rot    0  y 0.9  scale 0.7
candles_a         x  -0.9  z  -0.8  rot  110  y 0.9  scale 0.7
candles_a         x   0.8  z  -0.8  rot  200  y 0.9  scale 0.5  unlit
light: flame      x  -1.8  z  -0.6  y 1.6  radius 5  strength 0.7
tallowed: idle    x   2.6  z   1.6  rot  180
```

### The bearers' bench

`stair_bearers`: 4 x 3 m, open floor, optional. Two benches for the bearers, facing. One side has been sat on for so long that it has set. Goes with (carved): *Bearers: mind the turn. / We have dropped a mayor here.*

```text
bench             x     0  z -0.95  rot    0
bench             x     0  z  0.95  rot  180
candles_c         x  -0.4  z -0.95  rot   15  y 0.45  scale 0.6
candles_b         x   0.4  z  -0.9  rot  130  y 0.45  scale 0.6
banner            x   1.6  z  -1.1  rot  -35
light: flame      x     0  z  -0.8  y 1  radius 4.5  strength 0.6
```

## 2. The Cloister Well

**Sentence:** everybody used to pass through here on the way to something else, and they still do.

**Layout.** A square court, about 20 x 20 m, with `pillar`s as an arcade 3 m in from each wall. The well is in the middle. The stair comes in at one end of the near side and the Row of Names opens at the other end of it. The Pouring Hall is to the left, the Belfry to the right, and the shut door to the last stair is straight across. Supper and washing stand in the arcade.

**Light.** The one room with night in it: a cold shaft straight down on the well, dim everywhere else. Each hall's doorway leaks its own colour. The Pouring Hall glows low and orange, the Row of Names is grey, and the Belfry shows nothing at all.

**First sight of the boss's door.** Straight across the court as you come in from the stair, with the well in between and three dead braziers in front. Orange light comes under it and through the bars from below. Each lamp lit in a hall lights one brazier, left to right, whatever the order. Walking back through here should feel warmer every time.

**Doing before they notice.** One stands at the kerb looking down the well. One waits at the corner of the supper table, by the bench that is pulled back. One walks up and down behind the washing, so that you see the banners first and the feet second. After each lamp, two or three more have come in and are standing about, facing the lit braziers.

### The well

`well_head`: 5 x 5 m, open floor, always placed, keep clear. The well: a grating with a kerb round it and a chain going down into the dark. Goes with (carved): *Water for the living. / Do not drop things in to hear how deep.*

```text
floor_grate       x     0  z     0  rot    0
wall_low          x     0  z   1.3  rot    0
wall_low          x   1.3  z     0  rot   90
wall_low          x     0  z  -1.3  rot  180
wall_low          x  -1.3  z     0  rot  -90
corner_low        x   1.1  z   1.1  rot    0
corner_low        x   1.1  z  -1.1  rot    0
corner_low        x  -1.1  z  -1.1  rot    0
corner_low        x  -1.1  z   1.1  rot    0
chain             x     0  z     0  rot   20
barrel            x     2  z   1.7  rot    0  scale 0.7
light: night      x     0  z     0  y 3.5  radius 8  strength 0.9
tallowed: idle    x  -2.2  z   1.9  rot  130
```

### Supper for five

`well_supper`: 5 x 4 m, wall, always placed. Supper, laid for five. One bench is pushed back, as if for the door. Wax over all of it. Goes with (noticed): *Supper is laid. / It has been laid for some time.*

```text
table             x  -0.9  z     0  rot    0
table             x  0.95  z  0.05  rot    2
bench             x -0.95  z -0.95  rot    0
bench             x  0.95  z -0.95  rot    0
bench             x -0.95  z  0.95  rot  180
bench             x  1.45  z   1.4  rot  142
candles_c         x     0  z     0  rot    0  y 0.8  scale 0.8
candles_a         x -1.35  z   0.1  rot   75  y 0.8  scale 0.6  unlit
candles_a         x   1.4  z  -0.1  rot  190  y 0.8  scale 0.6  unlit
light: flame      x     0  z   0.1  y 1.6  radius 6  strength 1
tallowed: idle    x    -2  z   1.5  rot  120
```

### Monday's washing

`well_washing`: 6 x 3 m, wall, optional. Monday's washing, still up. The bath is a barrel and the soap is a crate of candle ends. Goes with (carved): *Washing, Monday. Burying, Tuesday. / If wet, the other way about.*

```text
banner            x  -1.9  z  -0.8  rot    4
banner            x  -0.6  z -0.75  rot   -3
banner            x   0.7  z  -0.8  rot    6  scale 0.7
barrel            x   2.1  z  -0.4  rot    0
crate             x   2.2  z   0.8  rot   25  scale 0.8
bench             x  -1.2  z   0.6  rot   -6
tallowed: walk    x  -2.3  z     0  rot   90  and back, 3.2 m
```

### The last door

`well_last_door`: 8 x 5 m, wall, always placed, keep clear. The door to the last stair, with a brazier for each lamp. The game lights them one by one.

```text
arch              x     0  z  -2.5  rot    0
gate              x     0  z  -2.5  rot    0
brazier           x  -2.6  z  -0.6  rot    0  unlit
brazier           x     0  z   0.9  rot    0  unlit
brazier           x   2.6  z  -0.6  rot    0  unlit
drip_a            x    -3  z -2.45  rot    0
drip_b            x     3  z -2.45  rot    0
candles_b         x   3.3  z  -1.9  rot   60  unlit
light: wax        x     0  z    -4  y 1.2  radius 5  strength 0.6
```

## 3. The Pouring Hall

**Sentence:** good, careful work, that nobody has told to stop.

**Layout.** A long hall, about 14 x 26 m, entered at a short end. The line stands down the middle with a lane on each side, so a swarm can come round both ends of it. Lamp at the far short end.

**Light.** From below. The vats are the brightest things, and everybody is lit under the chin. Drips on every wall. The low shelf in a side corner is the only clean, white, steady light in the hall.

**First sight of the lamp.** From the door, over the whole length of the line: a tall black shape against the end wall with a cold edge on it. The player walks up through the entire trade, from vat to finished candle, to reach it.

**Doing before they notice.** Chandlers pour at the vat and at the moulds. Tallowed carry nothing, carefully, from the racks to the crates and go back for more. One stands at the end of the short row where a candle is missing. The low shelf is left alone by all of them. When a fight comes near it, let it be the player who notices that.

### The lamp at the head of the line

`pouring_lamp`: 6 x 5 m, wall, always placed, keep clear. Lamp one, at the head of the room where the brother in charge stood. His list is still up. Goes with (carved): *Light this one and stand a while. / It likes company.*

```text
vigil_lamp        x     0  z     0  rot    0  unlit
lectern           x  -1.7  z  -1.3  rot   30
mould_rack        x   1.9  z  -1.8  rot  -10
candles_a         x  -2.3  z  -1.9  rot    0  unlit
candles_a         x  -1.1  z    -2  rot   50  scale 0.8  unlit
drip_a            x     0  z -2.45  rot    0
light: night      x     0  z  -1.2  y 3  radius 6  strength 0.5
```

### The line

`pouring_line`: 9 x 4 m, open floor, always placed. The line, still running. Vat, table, moulds, crate. It has never been told to stop. Goes with (carved): *One candle, one person. / Thumbs out of the wax.*

```text
vat               x  -3.3  z     0  rot    0
table             x    -1  z     0  rot   90
mould_rack        x   0.9  z  -0.7  rot    0
mould_rack        x   0.9  z   0.8  rot    0
crate             x   3.2  z  -0.7  rot    6
crate             x  3.25  z  0.45  rot   -9
candles_b         x   3.2  z  -0.7  rot    0  y 0.7  scale 0.6  unlit
candles_a         x  3.25  z  0.45  rot   90  y 0.7  scale 0.7  unlit
candles_a         x    -1  z   0.4  rot    0  y 0.8  scale 0.6
light: wax        x  -3.3  z     0  y 1.3  radius 7  strength 1.4
chandler: attack  x  -3.2  z   1.5  rot  180
chandler: idle    x     1  z -1.65  rot    0
tallowed: walk    x   2.3  z   1.6  rot   90  and back, 2 m
```

### The low shelf

`pouring_low_shelf`: 4 x 3 m, wall, always placed, keep clear. The low shelf. The only clean corner in the hall. The moulds are half the size. Goes with (carved): *Small moulds are on the low shelf. / Take your time over those.*

```text
mould_rack        x  -0.6  z -0.95  rot    0  scale 0.5
mould_rack        x  0.45  z -0.95  rot    0  scale 0.5
bench             x     0  z   0.2  rot  180  scale 0.8
candles_a         x   1.3  z    -1  rot    0  scale 0.5
light: flame      x   1.2  z  -0.7  y 0.8  radius 3.5  strength 0.6
```

### Kept back

`pouring_kept_back`: 4 x 3 m, wall, always placed, keep clear, in a place of its own off the near side. Dinner kept back for Sister Maud, who left the week before. The others have been covering for her. Goes with (chalk): *Maud, yours is under the plate. / We have said you are at chapel.*

```text
table_laid        x     0  z  -0.6  rot    0
candles_a         x  0.05  z -0.65  rot   20  y 0.75  scale 0.6
stool             x  -0.5  z  0.25  rot   12
barrel            x   1.5  z    -1  rot    0  scale 0.8
drip_b            x  -1.3  z -1.45  rot    0
light: flame      x     0  z  -0.4  y 1.5  radius 3.6  strength 0.9
```

### Short again

`pouring_short_row`: 10 x 2.4 m, wall, optional. Short again. A row of finished candles by the way out, thinner the nearer it gets to the door. Goes with (chalk): *Two short again on the third row. / Whoever it is, please just ask.*

```text
lectern           x  -4.4  z  -0.2  rot   60
candles_b         x  -3.3  z  -0.8  rot    0  scale 0.8
candles_b         x  -2.5  z  -0.8  rot   90  scale 0.8
candles_b         x  -1.7  z  -0.8  rot  180  scale 0.8
candles_a         x  -0.9  z  -0.8  rot  270  scale 0.8
candles_a         x   0.7  z  -0.8  rot   45  scale 0.8  unlit
candles_a         x   3.1  z  -0.8  rot  135  scale 0.6  unlit
light: flame      x  -2.4  z  -0.5  y 0.9  radius 5  strength 0.8
tallowed: idle    x   1.4  z   0.5  rot  180
```

### Nobody said stop

`pouring_overflow`: 5 x 4 m, wall, optional. A vat nobody told to stop. It has filled the barrels, then the floor, then set round them.

```text
vat               x  -0.6  z  -0.8  rot    0
drip_b            x   1.4  z -1.95  rot    0
barrel            x     1  z  -0.4  rot    0  y -0.25
barrel            x  1.75  z   0.3  rot   40  y -0.45
bench             x  -0.9  z  1.35  rot   17  y -0.2
candles_c         x  0.75  z  0.75  rot    0  unlit
candles_c         x  -1.9  z   0.4  rot  140  unlit
light: wax        x  -0.6  z  -0.6  y 1.3  radius 6  strength 1.2
chandler: idle    x    -2  z  -0.7  rot   90
```

## 4. The Dumb Belfry

**Sentence:** he stopped the bells for her, and now nobody knows what time it is.

**Layout.** A round-feeling square, about 22 x 22 m, very tall, with chains hanging out of the dark. Four `pillar`s inside. Fallen bells are cover, and good to put between you and a Tollman. The lamp is in the exact middle.

**Light.** The darkest hall. The clock of candles is a thin ring round the lamp and everything outside it is for the Wickhounds. No wall torches. The player's own light is doing the work here, and running out of Flame should be frightening.

**First sight of the lamp.** At once, from the door, as a ring of eleven small lights with something tall in the middle. The player will probably not notice that there are only eleven. When the lamp is lit, light the candle at nine half a second later.

**Doing before they notice.** Hounds prowl round the big bell where somebody used to sleep. Three Tallowed stand each at a rope in the practice square, and the fourth rope has nobody. The Tollman stands over Noon. A Chandler fills the bells like bowls. If there is time for one sound: each Tollman, every so often, breathes in as if to pull.

### The hours, and the lamp

`belfry_hours`: 7.6 x 7.6 m, open floor, always placed, keep clear. The lamp stands in the middle of a clock of candles. Nine is out. The lamp lights it too. Twelve is at -z. Positions are 3 m from the lamp, every 30 degrees, clockwise from above. Goes with (carved): *Kept lit for the ringers, / who come down in the dark.*

```text
vigil_lamp        x     0  z     0  rot    0  unlit
candles_b         x     0  z    -3  rot    0  scale 0.8
candles_a         x   1.5  z  -2.6  rot   30  scale 0.6
candles_a         x   2.6  z  -1.5  rot   60  scale 0.6
candles_a         x     3  z     0  rot   90  scale 0.8
candles_a         x   2.6  z   1.5  rot  120  scale 0.6
candles_a         x   1.5  z   2.6  rot  150  scale 0.6
candles_a         x     0  z     3  rot  180  scale 0.8
candles_a         x  -1.5  z   2.6  rot  210  scale 0.6
candles_a         x  -2.6  z   1.5  rot  240  scale 0.6
candles_a         x    -3  z     0  rot  270  scale 0.8  unlit
candles_a         x  -2.6  z  -1.5  rot  300  scale 0.6
candles_a         x  -1.5  z  -2.6  rot  330  scale 0.6
light: flame      x     1  z     0  y 1.2  radius 6  strength 0.5
```

### Noon

`belfry_noon`: 6 x 6 m, open floor, always placed. Noon, where it came down. Nobody has moved it. They walk round it, and have worn a path. Goes with (noticed): *This one was Noon. / Nine men to lift it, and one to say stop.*

```text
bell_fallen       x     0  z     0  rot   25  scale 1.4
rubble_a          x    -2  z  -1.4  rot   10
rubble_b          x   1.6  z  -1.2  rot  100  scale 0.8
rubble_a          x   1.2  z   1.7  rot  220  scale 0.6
chain             x   0.2  z  -0.2  rot    0  y 2.2
light: wax        x     0  z     0  y 1.4  radius 5  strength 0.7
tollman: idle     x  -2.2  z     2  rot  135
```

### Practice night

`belfry_practice`: 6 x 5 m, wall, optional. Practice night. Four ropes in a square, a bench for the ones who came to listen. Goes with (chalk): *If you want us, shout up. / If we wave, we did not hear.*

```text
chain             x  -1.3  z  -1.2  rot    0
chain             x   1.3  z  -1.2  rot   45
chain             x  -1.3  z   0.8  rot   90
chain             x   1.3  z   0.8  rot  135
bench             x     0  z  -2.1  rot    0
candelabrum       x  -2.5  z    -2  rot    0
barrel            x   2.4  z  -1.9  rot    0  scale 0.8
light: flame      x  -2.4  z  -1.8  y 1.8  radius 5  strength 0.8
tallowed: idle    x  -1.3  z   1.4  rot  180
tallowed: idle    x   1.3  z   1.4  rot  180
tallowed: idle    x   1.3  z  -0.6  rot  180
```

### The dogs' corner

`belfry_dogs`: 5 x 4 m, wall, always placed. The dogs' corner. A big bell kept the wind off, and somebody used to leave the banner down.

```text
bell_fallen       x  -1.1  z  -0.8  rot  200  unlit
banner            x   0.8  z  -1.9  rot    0
bones             x   0.7  z  -0.7  rot   30  scale 0.7
bones             x   1.6  z  -0.2  rot  140  scale 0.6
candles_c         x   0.4  z   0.4  rot    0  scale 0.8  unlit
hound: circle     x   1.9  z   0.9  rot  200
hound: circle     x  -0.9  z   1.2  rot   90
```

### Three bells in order

`belfry_scale`: 7 x 3 m, wall, optional. Three bells in order of size, mouths up, full of wax. Somebody still put them in order. Goes with (chalk): *No bells until further notice. / She sleeps badly. By order, the abbot*

```text
bell_fallen       x  -2.1  z  -0.3  rot    0  scale 1.1
bell_fallen       x   0.1  z  -0.4  rot   80  scale 0.8
bell_fallen       x   1.8  z  -0.5  rot  150  scale 0.55
candles_a         x   2.8  z  -0.9  rot    0  scale 0.7
drip_a            x  -2.1  z -1.45  rot    0
light: wax        x  -0.2  z     0  y 1.4  radius 6  strength 0.7
chandler: attack  x   0.2  z   0.9  rot  180
```

## 5. The Row of Names

**Sentence:** everyone came to a service, and nobody can say whose.

**Layout.** The biggest room, about 20 x 34 m: a nave with `pillar`s down both sides and `wall_niches` along every wall. The congregation scene is the far third and has to stay open in the middle, because the fight with sixty happens here. Smaller scenes go in the side aisles, one to a bay.

**Light.** Grey and high, and flat, like early morning. The wrong niche is the one warm place, half way down one side, and it is easily the best-lit thing in the room. That is the point of it.

**First sight of the lamp.** Over the backs of the congregation, from half way down the nave, since the first pillars hide it from the door. Nobody turns round.

**Doing before they notice.** Standing behind their benches, facing front, in rows, with one at the back facing the wrong way. The mason scrapes at a wall that is already blank. In a side aisle two stand each at one end of a pair of stones. When the lamp is lit, all of them turn round together. That is the start of the big fight, and it wants a full second of silence first.

### The congregation, and the lamp

`names_congregation`: 11 x 13 m, wall, always placed. A service. Benches in rows, a lamp at the front, everyone facing it. It has not started. Goes with (carved): *Hold a light up to the wall / and read them one before you go.*

```text
vigil_lamp        x     0  z    -4  rot    0  unlit
lectern           x  -2.2  z  -4.2  rot   25
candelabrum       x   2.4  z  -4.6  rot    0  unlit
wall_niches       x    -4  z  -6.5  rot    0
wall_niches       x    -2  z  -6.5  rot    0
wall_arch         x     0  z  -6.5  rot    0
wall_niches       x     2  z  -6.5  rot    0
wall_niches       x     4  z  -6.5  rot    0
bench             x  -3.2  z  -0.5  rot  180
bench             x   3.2  z  -0.5  rot  180
bench             x  -3.2  z   1.5  rot  180
bench             x   3.2  z   1.5  rot  176
bench             x  -3.2  z   3.5  rot  183
bench             x   3.3  z   3.6  rot  165
bones             x   3.4  z   5.4  rot   20
light: night      x     0  z  -3.5  y 4  radius 9  strength 0.8
tallowed: idle    x  -3.7  z   0.3  rot  180
tallowed: idle    x  -2.6  z   0.3  rot  180
tallowed: idle    x   3.1  z   0.3  rot  180
tallowed: idle    x  -3.1  z   2.3  rot  180
tallowed: idle    x   2.6  z   2.3  rot  180
tallowed: idle    x   3.8  z   2.3  rot  180
tallowed: idle    x  -3.6  z   4.3  rot  180
tallowed: idle    x     3  z   4.6  rot    0
```

### The mason's corner

`names_mason`: 5 x 3.6 m, wall, always placed. The mason's corner. He cut the names, then he was told to scrape them. Same bench, same tools. Goes with (scratched): *I cut every name on this wall. / I cannot tell you one. The mason*

```text
table             x  -0.8  z    -1  rot    0
candles_a         x  -1.4  z    -1  rot    0  y 0.8  scale 0.7
floor_c           x   1.5  z    -1  rot   20  y 0.02  scale 0.55
rubble_b          x   0.6  z   0.3  rot    0  scale 0.5
rubble_a          x   1.5  z   0.7  rot   80  scale 0.7
bench             x  -0.9  z  0.05  rot  172
light: flame      x  -1.3  z  -0.7  y 1.4  radius 4.5  strength 0.8
tallowed: attack  x   0.7  z    -1  rot  180
```

### The wrong niche

`names_wrong_niche`: 6 x 3.6 m, wall, always placed, keep clear. The wrong niche. Every candle he brings her goes here, and it was somebody else's. Goes with (noticed): *One niche gets a fresh candle every night. / It was cut for a man of six foot.*

```text
wall_niches       x    -2  z  -1.8  rot    0
wall_arch         x     0  z  -1.8  rot    0
wall_niches       x     2  z  -1.8  rot    0
candelabrum       x -0.95  z  -1.1  rot    0
candelabrum       x  0.95  z  -1.1  rot    0
candles_a         x     0  z  -1.2  rot    0  scale 0.8
bench             x     0  z   0.5  rot  180
light: flame      x     0  z  -0.8  y 1.7  radius 5  strength 1.1
```

### Moved closer

`names_moved_closer`: 6 x 4 m, open floor, optional. Two that were pushed together. There are drag marks from both sides. Goes with (chalk): *Leave me the one beside him. / I am in no rush, tell him.*

```text
sarcophagus_open  x -0.62  z     0  rot    3
sarcophagus_open  x  0.62  z  0.05  rot   -3
rubble_a          x  -2.2  z   0.4  rot   90  scale 0.4
rubble_b          x  -1.6  z  -0.5  rot   85  scale 0.35
rubble_a          x   2.2  z   0.5  rot  275  scale 0.4
candles_a         x  0.02  z  -1.5  rot    0  scale 0.7
light: flame      x     0  z  -1.3  y 0.8  radius 4  strength 0.7
tallowed: idle    x  -2.5  z  -1.2  rot    0
tallowed: idle    x   2.5  z   1.4  rot  180
```

### Good dog

`names_dog`: 3 x 2.6 m, wall, optional. Good dog. A low place behind a pillar, dug by somebody who had to be quick. Goes with (scratched): *Good dog. / Put here at night, against the rules.*

```text
bones             x     0  z  -0.8  rot   90  scale 0.6
rubble_b          x -0.75  z  -0.9  rot    0  scale 0.4
rubble_a          x  0.75  z -0.85  rot  200  scale 0.4
candles_a         x     0  z -0.15  rot    0  scale 0.4
light: flame      x     0  z     0  y 0.4  radius 2.5  strength 0.4
hound: idle       x   0.8  z   0.7  rot  210
```

### The vestry

`names_vestry`: 4 x 3.6 m, wall, always placed, keep clear, in a place of its own off the far side. Everybody's coats on their pegs, clean linen on the shelf, a bench to change your boots on. Goes with (carved): *Coats, lent to hired hands for the night. / Bring it back. That is, come back.*

```text
coat_pegs         x  0.25  z  -1.8  rot    0
shelf_clothes     x  -1.7  z  -0.2  rot   90
stool             x   1.6  z  -1.3  rot   25
candles_a         x   1.6  z  -1.3  rot   70  y 0.45  scale 0.6
bench             x  1.65  z   0.3  rot  -90  scale 0.8
light: flame      x   1.2  z  -0.9  y 1.3  radius 3.8  strength 0.9
```

## 6. The Ninth Stair

**Sentence:** he sat here every night and did not go in to do it.

**Layout.** A `stairs` run down to a landing 10 x 8 m, then eight steps and a gap, then the last door. The gap is about 80 cm: the player steps over it without a key press, and the camera dips slightly. Nobody lives here. No enemies, no music, and the lantern swings a little wider than usual.

**Light.** Three small flames in a room of dark: the Chrism, the shoes, and whatever is under the door. The place where he sat is unlit.

**Order.** The Chrism first, on the landing, so that the player is healed before being hurt. Then the bench with a gap one man wide in the wax. Then the step that was taken out. The shoes are last, at the top of the eight steps, beside the wall. Then eight steps down, the gap, and the door.

**First sight of the boss's door.** From beside the shoes, down the eight steps. It is the same `arch` as every other door, and it is open. Nobody has shut it, though he asks everyone to.

### The shoes

`ninth_shoes`: 3 x 3 m, wall, always placed, keep clear. The shoes. Side by side, toes to the wall, the way you are told to leave them. Goes with (noticed): *One pair of shoes, small. / Somebody still polishes them.*

```text
shoes             x     0  z -1.15  rot  180
candles_a         x  0.75  z  -1.1  rot    0  scale 0.5
light: flame      x   0.6  z  -0.8  y 0.7  radius 3  strength 0.9
```

### The ninth step

`ninth_step`: 4 x 3 m, wall, always placed, keep clear. The step that was taken out. It was kept, and laid by the wall, in case she learned. Goes with (chalk): *Mason: take the ninth step out, / so that she is right.*

```text
floor_b           x     0  z  -0.8  rot    4  y 0.05  scale 0.6
crate             x   1.4  z  -0.9  rot  -12  scale 0.8
rubble_b          x  -1.2  z    -1  rot    0  scale 0.35
```

### Tomorrow

`ninth_tomorrow`: 5 x 3 m, wall, always placed, keep clear. Where he sat before he went in for good. Wax on both sides, and a gap one man wide. Goes with (scratched): *I will put it out tomorrow. / I will put it out tomorrow.*

```text
bench             x     0  z  -0.9  rot    0
candles_c         x -1.35  z  -0.8  rot    0  scale 0.9  unlit
candles_c         x  1.35  z -0.85  rot  170  scale 0.9  unlit
candles_b         x  -1.6  z   0.2  rot   80  scale 0.7  unlit
drip_b            x     0  z -1.45  rot    0
light: night      x     0  z  -0.6  y 2.6  radius 4  strength 0.4
```

### Left out for you

`ninth_chrism`: 4 x 3 m, wall, always placed, keep clear. The free Chrism. Somebody put it out for whoever came, with a light so they would see it.

```text
table             x     0  z  -0.8  rot    0
chest_open        x   0.2  z  -0.8  rot    0  y 0.8  scale 0.5
candles_a         x  -0.6  z -0.75  rot    0  y 0.8  scale 0.6
bench             x     0  z  0.35  rot  180
light: flame      x  -0.5  z  -0.5  y 1.4  radius 4  strength 0.8
```

## 7. The Keeping

**Sentence:** a sickroom, the size of a church.

**Layout.** Round-feeling, about 26 x 26 m, floor clear. The Great Candle stands against the far side, so that the camera always has it behind the fight. The four lamps stand at the corners of a 14 m square, clear of all walls. The bench faces the candle from about 5 m, with Osmer standing beside it. It is in the way of the fight, so his first sweep pushes it into the wax round the candle, where it stays.

**Light.** One enormous warm light that breathes slowly, and the four lamps. In phase 2 the lamps go out one after another round the room, not all at once, and the candle gets brighter as they do. In phase 3 the candle should be low enough to show the walls for the first time, and the names scratched on them.

**First sight of him.** From the door, from behind, beside his bench. His robe is one solid pour to the floor, so until he turns he should read as one more drip of the candle. Put the crown stubs out for this and light them as he turns.

**Doing before they notice.** Osmer looks at the candle. He speaks before he turns. The dead he calls come up out of the crates of the east row and in from the stair, still carrying on with what they were at.

**The end.** Lamps out, candle out, one second of black. Then only the player's lantern, small and steady, and all through the room they sit down. This is the only time.

### The Great Candle

`keeping_candle`: 9 x 8 m, wall, always placed, keep clear. The Great Candle, and the wax it stands in. The ring round it is other people. Goes with (noticed): *There is a blanket round the candle. / It has caught fire twice, and been darned.*

```text
great_candle      x     0  z  -1.6  rot    0
candles_c         x  -2.6  z  -0.9  rot    0
candles_c         x   2.6  z    -1  rot  120
candles_c         x  -1.6  z   0.9  rot   60
candles_b         x   1.7  z   0.9  rot  200
candles_b         x  -3.3  z  -2.3  rot   30
candles_b         x   3.4  z  -2.4  rot  300
drip_a            x  -3.5  z -3.95  rot    0
drip_b            x   3.5  z -3.95  rot    0
light: flame      x     0  z  -1.6  y 7.6  radius 20  strength 3
light: wax        x     0  z   0.8  y 1.4  radius 7  strength 0.8
```

### The bench

`keeping_bench`: 4 x 3.4 m, open floor, always placed. The sitting-up bench. It faces the candle. Beside it is a list of names with a line through each. Goes with (scratched): *Not Ruth. Not Annis. Not Wren. / Nearly Wren.*

```text
bench             x     0  z   0.4  rot  180
lectern           x  -1.3  z   0.2  rot  150
table             x  1.45  z   0.3  rot   90  scale 0.6
candelabrum       x   1.4  z    -1  rot    0  unlit
```

### The east row

`keeping_east_row`: 6 x 3.4 m, wall, always placed. The east row, brought in to be fed to her, by the crate. This was everyone Sallow had lost. Goes with (scratched): *Fed her two from the east row. / Fed her the east row.*

```text
crate             x  -2.2  z    -1  rot    0
crate             x -1.25  z -1.05  rot    7
crate             x  -1.7  z    -1  rot  -11  y 0.7
crate             x   1.7  z  -0.9  rot   30
barrel            x   0.2  z    -1  rot    0
candles_b         x   1.7  z  -0.9  rot    0  y 0.7  scale 0.6  unlit
candles_a         x   0.8  z  -0.3  rot   90  scale 0.7  unlit
candles_a         x   2.4  z   0.1  rot  220  scale 0.6  unlit
```

### A lamp of the four

`keeping_arena_lamp`: 3 x 3 m, open floor, placed 4 times, keep clear. One of the four lamps of the fight. The generator places it four times, turned to the middle.

```text
brazier           x     0  z     0  rot    0  scale 1.4
candles_a         x     0  z  -0.9  rot    0  scale 0.6  unlit
light: flame      x     0  z     0  y 2  radius 9  strength 1.5
```

## Rooms one has not seen

Before this there were 28 to 33 scenes in a place, and all but one of them stood there every night: after the first night nothing was new (`node bench/roomcount.ts` counts it). From the third night in a place on, that is once two candles of it are out, there may be one or two rooms that were not there before, behind a doorway of a hall or of the way to it. Two for each place; in 20 nights one sees both, each on rather more than every second night.

- **How.** `ROOMY` is added to the seed of such a night (`src/game/data/extras.ts`), so the save and a page that is opened again keep it, and the rest of the plan is what the same seed gives without it. `src/world/extras.ts` looks for a far wall with nothing on it and room enough behind it; where there is none there is no room. The scenes are data in `src/game/data/vignettes_extras.ts`; what no kit has is made in `src/fx/places/extraart.ts`, two draws for a room.
- **Rules.** 8 x 8 m. One thing to look at, one thing to do (F or a click), once a night. Nothing that belongs to a night (happenings, who was asked after, lamps, chests) is ever in one. The almanack's nights have none, since everybody has the same one there.
- **Open or not.** `EXTRA_OPEN` in `src/game/data/extras.ts`: a room is only open once somebody has looked at it in the game. The two of the Weir and the two of the School are walked and tested, and wait for that.
- **To see them.** `?rooms&seed=1&area=weir` has them all, open or not, and `node bench/extras.mjs /tmp/out`. `node test/bot/extras.ts` walks them.

| Room | To look at | To do, or to be wary of |
| --- | --- | --- |
| The infirmary (abbey) | five beds made and one turned back | the window bangs open every nine seconds and has some of her Flame and pushes her; shut it, and the warm room heals a third |
| The drying loft (abbey) | a year of candles over the floor, on one rope | let go: it comes down on whoever is under it, her too |
| The eel house (Weir) | tanks, and baskets that move | open them: everybody slides, and is slow for eight seconds |
| The lock house (Weir) | the paddle nobody has wound for eleven years | the top water goes through the room and out of the door, with whoever stands in the way |
| The threshing floor (Long Field) | four who thresh one sheaf, a foot deep in chaff | tip the lantern over and stand back |
| The reapers' well (Long Field) | a well with a straw roof, hats in the grass | drink; five were lying there waiting for their turn |
| The map room (School) | the whole river on the floor, with the five places on it | walk to all five: a prize, and an end of candle lit at each |
| The music room (School) | benches, and a harmonium | play: they sit for seven seconds |
| The little chapel (Round) | a font that has frozen over | knock on the ice: it goes right across the floor, and there is warm water under it |
| The woodshed (Round) | a winter's logs behind one peg | draw it, and stand to one side |
