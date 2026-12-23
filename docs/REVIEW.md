# Code review

Findings first, worst first, then how to run the checks. Every finding was reproduced with a script unless it says "read".

**Pass 1:** `main` at `3e6d625`, 2026-12-22. **Pass 2:** the merged build at `14e4927`. **Pass 3:** round two at `cd427dd`. **Pass 4:** round three at `f692d68`. **Pass 5:** the Late House at `6ae2b04`. **Pass 6:** round five at `a7cdd9c`. **Pass 7:** the save fixes and the five classes at `72f83fb`. **Pass 8:** more nights at `2ee98c0`. **Pass 9:** the Weir, the trade and the register at `f1d9eb8`. **Pass 10:** the Long Field, the places' effects and sound, save version 5 at `40304e5`. **Pass 11:** happenings, letters and what the house says at `a1be052`. **Pass 12:** the scale, the new boss moves, visitors and the parish at `a82e370`, 2026-12-23. **Pass 13:** the Ferry School at `8e8c535`, the same day. **Pass 14:** the sixth class, the almanack and the small jobs at `34eb28e`, the same day. **Pass 15:** second ways, the Late House, Farthing and the Wake at `e9cc425`, the same day. **Pass 16:** Asked After at `e7a2cba`, the same evening. **Pass 17:** the evening's second release at `24cdebf`. Nothing here says anything about 60 fps: this review runs without a graphics card. The QA play tests measure that

## Pass 17: the evening's second release, main at `24cdebf`

"Run" = reproduced. "Read" = from the code only. Compared with `e7a2cba`. One small patch: `review-petted-hold.patch` in the handover folder.

**In short:** nothing here can spoil a save. The fixes are in whole and do what they should. One thing in the speed test asks for a decision by the owner, and a button held down on the dog leaves her standing.

### A. To settle

1. **The speed test now passes with 45 of the dead in the picture; the brief says 60 on screen** (read). `engine/verdict.ts`, `IN_PICTURE = CONTRACT.enemies * 0.75`, and `docs/BENCHMARKS.md` still says 60. Where benches or water keep some of them at the edge there is a reason for it, but it makes the contract itself smaller, and a "pass" from now on does not say what the brief asks. Either the owner says yes to 45, or the test sets more of them down in those halls. Until then the table should show which places were below 60, and the doc has to give the number that is used.
2. **On a screen of 144 or 165 Hz, "within 16.7 ms" can also be a frame shown after 20.8 or 18.2** (read). It counts only when the work of the frame, CPU and card, is known and fitted into 16.7, and the doc explains it well. The line on the result does not: "95% within 16.7 ms" reads as shown within 16.7. Fix: say "in time for 60 fps" there too, or show the plain share beside it.

3. **A button held down where Farthing sits leaves her standing until it is let go** (run; older than this release). `systems/farthing.ts`, `clicked` and the line with `F.held` in `step`: a press within reach of him, when all is quiet, is "pet him", and `P.led` keeps the walk from her for as long as the button is down and the hand has moved less than 1.5 m, also when the petting is long over. Somebody who walks with the button held stops for no reason they can see; it costs nothing, and letting go helps. How: the test player, Ringer, abbey, the notice `quiet`, seed 1: she stands at 90.4, 37.8 from 120 s on, and the run ends as "no progress". Fix, tried: the hand is his only while he is being petted. With it that night finishes in 503 s and the tests of `test/home` and `test/bot` pass.

### B. What pass 16 missed

**The Wake did not begin at `e7a2cba`** (run now): it asked for the bodies of the fifth place, which have no files. I had checked the Wake's saves on that build but not opened it in the browser. `194dfe8` is right: those of places that are not open are left out, a test looks for each file, and the Wake runs through in `bench/warm.mjs --job wake` with nothing made late.

### C. Checked and holds

- **The patch of pass 16** (read and run): merged line for line. An older page that finds a save of version 10 leaves it alone and says so; with a save of version 9 the same page wrote over it and the gloves were gone. A save made earlier this evening, with the numbers under their old names, keeps its things, finds and pennies.
- **Older saves** (run): 661 full saves of versions 1 to 9 read whole into 10; 461 were also played for nine seconds, kept, and sent round all six classes.
- **Closing the page** (run): 5,759 visits over all four places, with 499 changes of class, 82 finds among the twelve, the almanack, and 604 visits to small jobs, 360 of them to the Wake. Nothing lost, nothing paid twice, and whoever was on a slip was there each of 57 times.
- **`bench/coats.mjs`** (read): the one failure of pass 15 is explained: a deed of the old save is paid while she stands at the coats, or not yet, by how fast the computer is.
- **Fractions in small arrays** (read): `damage`, the mixer, particles, chips, stamps, patches, the numbers over heads. Each reads what it was given before anything else can write there.
- **Garbage** (run). The heavy fight of `bench/garbage.mjs --q odd` in the abbey, least of four counts, before and now: the Teller 17.9 and 12.3 KB, the Bidder 12.7 and 11.3; now also the Ringer 10.5 and the Mourner 9.4. These are WebGL 2 and higher than the lead's, the step down is the same. The highest single counts now are 12 to 20 (the Bidder), so the limit of 16 is kept on the whole and not by each count. In the real halls with sixty awake and five pennyweights the gain is small: at most 15.6 KB, 15.8 before.
- **Whole nights** (run): 192 by the test player on night 9, six classes, four places, all sixteen notices, second ways and the dog: 191 finished, the last one is A3. All twelve asked after were met and found, 14 to 18 times each, with the new numbers of the seven that were changed.
- **In the browser** (run): four of the twelve met and fought, no page errors.
- `npm test`: 1,041 pass. `test/perf`: 153 pass.

### Not checked

The frame rate on a real card, WebGPU, the sounds, and the new hill behind the orchard.

## Pass 16: Asked After, main at `e7a2cba`

"Run" = reproduced. "Read" = from the code only. Compared with `0e86c41`. Patch for A1 to A3, with two tests: `handover/review-asked-fix.patch`, on top of `e7a2cba`.

**In short:** nothing serious. No save is spoiled, no night stops, no treasure is lost, and nobody gets into the fifth place.

### A. To fix, worst first

1. **A page from before today drops the twelve new things, and is not told to keep its hands off** (run). `save.ts`: the version stays 9, and the older game leaves out whatever it doesn't know by name: a save with Winnie's gloves has one thing in the new game and none in the page of `0e86c41`. It would then write that over the save. It takes a browser that still has the old page stored after the new one was played, so it is rare, but it is just what `SaveTrouble.Newer` is for. Fix: `SAVE_VERSION = 10`, nothing else; the old page then sees a version above its own and does not write. Every later stage that adds things to own needs the same.
2. **The slip sends her to somebody who isn't there** (run). `askedafter.ts`, `nightMark`. When a night ends with her out of stubs, the next one has the same number (`nextNight`). If somebody was found in the first, `asked.paid` still says "this night", and whoever is on the new slip does not come. The same for good on night 9,999.
3. **The same one can be found again and again by changing class to and fro** (run). `asked.paid`, `asked.slip` and `asked.out` are one each for all six, though each class has a night and a board of its own. The mark of the one wipes the other's: eight changes between two classes gave eight finds, 90 pennies and more each time, and one in six a cherished thing. Also the slip on the board of the one is replaced or taken by the other's evening.
   Fix for 2 and 3: the three numbers by class, and the mark goes when a new night begins (`goOut` gets the class). With it: one find in the eight changes, and whoever is on the slip is there. What today's saves hold under the old names is left alone and does nothing.
4. **`?asked=3` in the address works in a real game** (run): it takes her to that place with her own save, also one she has not opened, gives the thing and the pennies, and pays again each time the page is loaded. `?area=school` has always done the first half of that. If it is meant for builders, only `quick` should read it (`main.ts`). Not in the patch, because the play tests may need it.

### B. Checked and holds

- **Older saves** (run): 661 full saves of versions 1 to 9, the last hundred written by `0e86c41`, read whole; 461 were also played for nine seconds, kept, and sent round all six classes.
- **Closing the page** (run): 9,928 visits over all four places, 287 of them to one of the twelve, cut off at any moment: before the fight, while Winnie is on her way back, just after the find, and after going out with the new thing in her bag. 251 finds, nothing lost or paid twice, each thing left once, and with bag and cupboard full it waits in the bundle. With the patch 4,410 visits more, the same.
- **Going on after the keeper**, down in a sitting, to the next night and to the same one again: all in the visits above.
- **The almanack and the small jobs** (run): 2,159 visits, nothing lost.
- **192 whole nights by the test player** (run), six classes, four places, 16 notices, 0 to 5 pennyweights, with somebody asked after in each. All finished, and all 192 were found.
- **The twelve fights** (run, `test/bot/asked.ts`): the average and the good player win each, as the Mourner and as the Ringer, in 40 to 114 seconds.
- **The fifth place** (run, in the browser): not in `BUILT`, so no board, stair, sitting, slip or register leaf speaks of it, and a save can't hold it. `?area=snow` ends at "Part of the game did not arrive (snow_albedo.ktx2)", before anything is written; the save is the same afterwards.
- **In the browser** (run, WebGL 2): each of the twelve met and fought, no page errors, nothing compiled on the way. `bench/warm.mjs --area school`: passed.
- **Garbage** (run, sixty awake, one in ten remembered, five pennyweights, somebody asked after in the place): 10.5 to 13.8 KB of 16 in the abbey with the Ringer and Crispin, 10.5 to 16.7 in the Long Field with the Teller and Ada. That is where it stood before this stage (16.5): still nothing to spare.
- `npm test`: 1,035 pass; 1,037 with the patch. `test/perf`: 151 pass.

### Not checked

The frame rate on a real card, WebGPU, the sounds, how the slip and the new leaf look on small screens, and how the twelve feel to a person.

## Pass 15: second ways, the Late House made better, Farthing, the lighter load and the Wake, main at `f52ca1e`, `c1a7b97` and `e9cc425`

"Run" = reproduced. "Read" = from the code only. Compared with `a77aec1`. Patch for A2: `handover/review-stageC-testplayer.patch`, on top of `e9cc425`.

**In short:** nothing serious. Nothing is lost by saves, purchases, second ways or the Wake, and a page that loads one class at first never misses anything.

### A. To fix when there is time, worst first

1. **Garbage stands at the limit, with nothing to spare** (run): 9 to 16.5 KB a frame of 16 in the abbey and the Long Field, and 17.0 once (the Ringer, the abbey, 10.8 the next time in the same room). Sixty awake, one in ten remembered, five pennyweights. The second ways and Farthing are not the reason: the same fights without them give 9 to 16.5 as well. It is spread thin, no single place gives more than 0.8 KB. The largest: the dishes on the table while she fights beside them (`frame` of the kindness cards, 0.75), `along` in `enemies/way.ts` (0.7), `press` (0.5), `here` of the ground's distances (0.5), `sign` of the remembered (0.45). Nothing to do today; whatever comes next has to bring its own savings.
2. **The test player gets lost for good now and then, and calls it "no progress"** (run): 3 of 192 nights. `test/bot/player.ts` asks for its way in path slot 7, and `enemies/way.ts` uses 5, 6 and 7: one of the dead who can't reach her keeps writing over the answer. The game is right, she herself uses slot 0. Fix: slot 2, which nobody uses. With it the three nights finish.
3. **One file that doesn't arrive keeps a whole save shut** (run): with anything bought for the Late House, `kit_mended.glb` is waited for before the title, and if it never comes the game says "Part of the game did not arrive" and does not open. The message is clear and nothing is lost. The night could begin without the furniture, as it does without the finest stone.
4. **`bench/coats.mjs` said once "he has somebody else's things"** (run, once in twelve): changing from the Mourner to the Ringer at the coats, with a save of version 1. The other eleven were right, and so were all the changes of class in the random visits below. I could not make it happen again and don't know the reason. If it shows up in somebody else's run, please keep the line it prints.

### B. Checked and holds

- **Older saves** (run): 561 full saves of versions 1 to 8, written by the older versions' own code, read whole into 9; 401 were also played for nine seconds, kept, and sent round all six classes.
- **Closing the page on nights** (run, at `085f014`): 6,056 visits over all four places with 3,152 changes of a skill's way, 62 purchases for the house and 1,349 orders to Farthing. Nothing lost, nothing paid twice. The 40 pennies under the pillow come once an evening, however often the page is opened again.
- **The almanack and the small jobs** (run): 3,917 more visits, nothing lost.
- **The Wake** (run): 2,284 visits, 420 of them to a Wake, closed at the start, while she fights, while she is asked to choose, after going out and after going home early. Closing it in the middle begins it anew and pays nothing; her night, things and pennies are as she left them. Going home early pays once. Sixteen minutes without an end: no broken numbers, at most 25 bodies with the dead finished as they come, no step over 2.5 ms.
- **One class first** (run, in the browser): the other five eight seconds late, the sixth picked at once; the sixth failing twice; the sixth never coming (a clear message); the finest stone never coming (the night begins without it). Whoever goes in always has a body.
- **The keeper's door** (`f9bacb9`, run): right. On 240 grounds nothing inside the shut door counts as outside, so it can't open in the middle of the fight.
- **192 whole nights by the test player** (run): six classes with all five second ways and Farthing, four places, 16 notices, 0 to 5 pennyweights. All finished, three of them only with A2's fix.
- **Drawing** (run): at most 148 draws and 1.08 M triangles, 59 MB on the card at a small size. The Wake: 139 draws, 1.02 M triangles, 7.8 to 8.8 KB of garbage.
- **Hitches** (run, `bench/warm.mjs`, WebGL 2): nothing is compiled after loading, for the Sin-Eater and in the Wake.
- `npm test`: 1,025 pass. `test/perf`: 151 pass.

### Not checked

The frame rate on a real card, the sounds, WebGPU (it doesn't start on this computer today, in the older jobs either, so everything here is WebGL 2), the Weir and the School with the new things for all six classes, and how the second ways feel to a person.

## Pass 14: the sixth class, the almanack, the small jobs and five steps on the scale, main at `34eb28e`

"Run" = reproduced. "Read" = from the code only. Compared with `8e8c535`. Patch for A2 to A5: `handover/review-stageB-fix.patch`, made on top of `af4118e`.

**In short:** one bug hangs the page and one loses a thing for good. Both have a tried fix. Everything else about saves, nights, jobs and drawing holds.

### A. To fix, worst first

1. **The page hangs for good while it loads a night at the School with five pennyweights** (run, in the browser as well). `systems/elites.ts`, `leadersFor`. The one who walks after her may not be twins, and is asked again until he is not; twins is all that suits the Ferryman's Dog. 100 of 2,160 School nights (60 seeds, nights 5 to 40). `Keeper` writes the seed down only once she has gone in, so a fresh night gets another seed when the tab is opened again. A School night that was begun with five on the *older* version and is opened in this one hangs every time: that player can't get back in.
   Fix: `af4118e` on `stage-b-balance`. **Checked:** the same bug; 0 of the same 2,160 hang, the stuck save opens, and he leads nobody any more.
2. **A cherished thing laid down on a small job is gone for good** (run, in the browser with a right click in the keepsakes, then a reload; also on simply going home). `save.ts`, `toSave`: it goes into `s.bundle`, and `...home.waits` then writes the night's own bundle over it. On a night the same thing comes back in the bundle at the first stair.
   Fix: `bundle: [...home.waits.bundle, ...s.bundle]`. Before it 165 things went missing in 2,400 random visits, after it none in 12,667.
3. **Garbage goes just over the limit** (run): 16.3 KB of 16 in one of the Weir's rooms, with the Sin-Eater, five pennyweights and one in ten remembered. `along` in `enemies/way.ts` and the crumbs in `fx/kits/eater.ts` hand over fractions, and each is made anew. Fix: by way of a small array. 13.8 there, 15.3 at the most anywhere.
4. **The ground of a job is another one each time the page is opened** (run). `world/jobs.ts` builds from `seed * 7 + job` and writes that number into the save as the seed. Nothing is lost by it, but it is not "its own ground". Fix: the seed that was asked for goes into `d.seed`.
5. **Job pay goes past the most a purse holds** (run): 1,000,479 on the page, 999,999 after a reload. `systems/jobs.ts` and the purses in `jobs/gate.ts`. Fix: `Math.min(PENNIES.most, ...)`.

### B. For the balance

The test player can't do **the Sea Gate as the Teller**: 1 of 72 tries (good and average, all three rounds). As a good player the other five finish round one every time. On **round three of the Top Orchard** the good player gets through 1 of 6 as the Mourner and 0 of 6 as the Ringer.

`test/bot/jobs2.ts --class` takes a number only: a name becomes NaN and the Mourner is played, without a word.

### C. Checked and holds

- **Older saves** (run): 461 full saves of versions 1 to 7, written by the older versions' own code, read whole into 8; 341 were also played for nine seconds, kept, and sent round all six classes.
- **The almanack** (run): 5,476 visits to nights with a leaf, 1,409 of them to the candle's end, closed at random, died in, left for a job, left for another night, taken again, taken at the board and left overnight, the clock moved on. Her own things always came back, nothing lent stayed with her, nothing was paid twice, and the number of her nights was right. Ten years of dates each give a place and eight things for all six.
- **The small jobs** (run): 3,467 visits, closed at every stage, lost, won, done again. The night she left was as she left it, but for A2.
- **Closing the page on ordinary nights** (run): 12,159 more visits over all four places with six classes, nothing lost.
- **204 whole nights by the test player** (run): the Sin-Eater in all four places under all 16 notices, the other five as a sample, 0 to 5 pennyweights, and 36 leaves. All finished, no broken numbers. A2's patch was in for these; A1 did not turn up among them.
- **Drawing** (run, sixty awake, one in ten remembered, five pennyweights): at most 148 draws and 0.97 M triangles, 65 MB on the card.
- **Hitches** (run, `bench/warm.mjs`, WebGL 2): nothing is compiled after loading, for the Sin-Eater and in each of the four jobs.
- **In the browser** (run): `bench/leaf.mjs` from the board to home again. No page errors.
- `npm test`: 924 pass; 928 with both fixes and their tests.

### Not checked

The frame rate on a real card, the new sounds, and what the new difficulty feels like to a person.

## Pass 13: the Ferry School and save version 7, main at `8e8c535`

"Run" = reproduced. "Read" = from the code only. Compared with `a82e370`.

**In short:** nothing found that spoils an older save, loses something when the page closes, or stops a night. The School is the lightest of the four places to draw and has the most room under the garbage limit. No patch.

### A. To fix

Nothing that has to be fixed.

### B. To keep in mind

1. **The register** knows 575 numbers now, of the 900 a save keeps (it was 531).
2. **A saved bundle holds 96 things** (`BUNDLE` in `save.ts`). Cherished things that are left on the floor join it each time the page is closed. One of them was dropped in 8,325 random visits, when my helper had left 96 lying without ever picking one up. A death starts a new bundle, so a player will hardly get there; worth knowing if things ever fall much more often.

### C. Checked and holds

- **Older saves** (run): 361 full saves of versions 1 to 6, written by the older versions' own code. All read whole into 7, with an empty fourth candle; 281 were also played for nine seconds, kept, and sent round all five classes.
- **Closing the page** (run, about 10,700 visits at random over all four places, some 3,000 of them in the School): right after a bell rope, in the step a happening ends, on the last page, with weights changed. Nothing lost but the one thing in B2, nothing paid twice.
- **160 nights in the School by the test player** (run, all five classes, under all 16 notices, 0 to 5 weights, half of them with a Miss Allbright who has met her before): all finished, no broken numbers, all of the new dead met.
- **Garbage** (run, sixty awake, one in ten remembered, rooms 1 to 4; limit 16): 11.7, 8.4, 8.4, 9.8 KB for the Mourner; 12.9, 8.7, 8.9, 9.0 for the Teller. With Miss Allbright 3.4, 4.6 and 2.5 KB in her three parts.
- **Drawing** (run, the same): at most 98 draws and 0.56 M triangles, 62 MB on the card; with Miss Allbright 87 and 0.20 M.
- **Hitches** (run, `bench/warm.mjs --area school`, WebGL 2): nothing is compiled after loading.
- **In the browser** (run, from an older save): abbey, Weir, Field, School and the abbey again, each to its end. No page errors, every save written and read again, 20 to 21 MB after each.
- `npm test`: 839 pass.

**On `--area` with a number:** none of the earlier passes used one. `real.mjs`, `test/perf/places.mjs`, `bench/warm.mjs` and the sitting were all given names, and the whole nights lay out their place in code and list whom they met there. Nothing had to be run again.

### Not checked

The frame rate on a real card, how the new sounds sound, and whether Miss Allbright is fair to a person.

## Pass 12: the scale, the new boss moves, visitors, corners and the parish, main at `a82e370`

"Run" = reproduced. "Read" = from the code only. Compared with `7e059b0`.

**In short:** nothing found that spoils an older save, loses something when the page closes, or stops a night. Garbage and drawing are inside their limits. No fault to fix, and so no patch.

### A. To fix

Nothing that has to be fixed.

### B. To keep in mind for the next stages

1. **The register keeps 900 numbers at most** (`register()` in `save.ts`, read). The game knows 531 of them now, so there is room for about 370 more. Past that the last ones would be cut off without a word when a save is read. A new place with its dead, deeds and lines takes perhaps 30 to 60.
2. **Raise `SAVE_VERSION` again** with a new place, class, notice, kindness or thing. An older page that was left open drops what it doesn't know. (It was raised to 6 for the scale, and that was right: older pages now leave a newer save alone.)
3. **Garbage has 1 to 2 KB to spare** in the worst rooms (below), after the savings of last night. New things that work for every body in every frame should take a body's number, not its place and size.

### C. Checked and holds

- **Older saves** (run): 261 full saves of versions 1 to 5, written by the older versions' own code. All read whole into 6; 221 were also played for a while, kept, and sent round all five classes.
- **Closing the page** (run, 9,929 visits at random over all three places): after weights were put on or taken off, at home and on the last page; in the step a happening ends, the three new ones as well; with a letter just found; after something was said in the house. Nothing lost, nothing paid twice. The weight for tonight stays with the night and its sitting, and the one for the next night is there on the next.
- **480 nights by the test player** (run, all five classes, 160 in each place, under all 16 notices, with 0 to 5 weights, happenings done on the way, and bosses who have met her before): all finished, no broken numbers.
- **Garbage** (run, sixty awake, one in ten remembered, rooms 1 to 4; limit 16): the Weir 11.8 to 15.0 KB for the Mourner and 10.3 to 11.5 for the Teller; the Field 12.4 to 15.2 and 11.1 to 14.0; the abbey 11.5 to 12.9 and 9.8 to 13.2.
- **Drawing** (run, the same): at most 130 draws and 0.79 M triangles at the Weir, 149 and 1.04 M in the Field, 94 and 0.78 M at the abbey; 63 MB on the card. Limits 300, 1.5 M, 1 GB.
- **Hitches** (run, `bench/warm.mjs`, WebGL 2, all three places, with the moves for somebody met before): nothing is compiled after loading.
- **In the browser** (run, from older saves): the board with its scale, all of the register with the parish and the letters, and four places in a row to the end. No page errors, every save written and read again, 20 to 21 MB after each.
- `npm test`: 791 pass.

### Not checked

The frame rate on a real card, and whether the heavier nights are fair to a person.

## Pass 11: happenings, letters and what the house says, main at `a1be052` and `7e059b0`

"Run" = reproduced. "Read" = from the code only. Compared with `40304e5`. A short pass: saves first, then whole nights, then garbage. All of it was run on `a1be052`; the types, all 745 tests, the older saves and two places in the browser again on `7e059b0`, which is live and differs by one quiet sound and two signs in the house.

**In short:** nothing found that could spoil a save or stop a night. Both points of pass 10 are fixed.

### A. To fix

Nothing that has to be fixed. The version stays 5, and that is right: the happenings and letters live among the register's numbers, which `40304e5` already keeps whole, so a page left open since last night drops nothing of them (read).

### B. The points of pass 10

- **Garbage** (run, sixty awake, one in ten remembered, rooms 1 to 4): the Weir 12.8, 10.9, 11.2, 13.1 KB for the Mourner and 12.3, 11.0, 11.3, 12.8 for the Teller, where it was 16.5 to 20. The Field 11.7, 11.1, 12.1, 15.1 and 11.4, 10.0, 10.6, 11.7. Limit 16.

### C. Checked and holds

- **Older saves** (run): 261 full saves written by the older versions' own code, 100 of them by `40304e5` with all three places. Every one reads whole; 221 were also played for a while, kept, and sent round all five classes.
- **Closing the page** (run, 15,253 visits at random over all three places): in the step a happening ends, in the middle of one, with a letter just picked up, after something was said in the house. Nothing lost, nothing paid twice, no happening twice in a night.
- **480 nights by the test player** (run, all five classes, 160 in each place, nights 2 to 13 under all 16 notices, doing the happenings on the way): all finished, no broken numbers.
- **In the browser** (run, from an older save): several places in a row with every lamp, chest, boss and ending; every save written and read again, no page errors, 19 to 21 MB after each.
- **Drawing** (run, the same sixty): the Weir at most 131 draws and 0.81 M triangles, the Field 148 and 1.02 M, 63 MB on the card. Limits 300, 1.5 M, 1 GB.
- **Hitches** (run, `bench/warm.mjs`, the Weir, WebGL 2): nothing is compiled after loading.

"A step with eighty bodies" in `test/world/movement.test.ts` still fails now and then when the machine is busy, and passes alone.

### Not checked

The frame rate on a real card, and how the happenings feel to a person.

## Pass 10: the Long Field, the places' effects and sound, save version 5, main at `40304e5`

"Run" = reproduced. "Read" = from the code only. Compared with `f1d9eb8`.

**In short:** nothing found that loses a save, stops a night or breaks a place. Older saves load whole into version 5, and everything from pass 9 is fixed. One thing is over its limit: in the hardest fights at the Weir our own garbage is 16.5 to 20 KB a frame, where 16 is the limit. A fix is tried in `handover/review-stage3-fix.patch` (made on `40304e5`; types and all 710 tests pass with it).

### A. To fix, worst first

1. **Garbage over 16 KB a frame in the hardest fights at the Weir** (run: `node test/perf/places.mjs weir mourner,teller crown`, sixty awake and one in ten of them remembered). Rooms 1 to 4: Mourner 17.7, 17.4, 16.8, 18.6 KB; Teller 20.2, 16.5, 17.0, 17.3. It was 12 to 14 for the Teller at `f1d9eb8`. Cause: `showBodies` in `fx/index.ts` hands x, y, z and k to `WeirFx.body` for everybody in every frame, and the browser makes each of those fractions anew. The same happens for every wick in `Dungeon.frame` (`inView`) and every body in `walk` (`stand`). In the patch: `WeirFx.body(g, e)` reads the place itself, wicks are asked for by their number, and `stand` is only called when the floor's height has changed. With it, the Mourner is at 15.8, 14.9, 14.5, 16.2 and the Teller at 15.4, 15.3, 17.1, 15.3: about 2 KB less, still at the edge. Nothing looks or plays differently; what drips off a body is placed at most one step ahead of the picture.
2. **The Long Field sits just under the same limit** (run, same fight): Mourner 14.5 to 16.7 KB, Teller 12.9 to 15.5. The patch changes little here (13.7 to 16.8 and 13.1 to 15.2; two runs of the same build differ by about 2). The largest that are left are the small map (`Maps.draw`, about 1.3 KB), `NavCore.dist` (about 1.2) and the signs of the remembered (`remembered.ts` `sign`, about 1.1). Not tried, the cheapest first: draw the small map in every second frame.

These are worst cases. A plain fight of sixty stays well under the limit, as the lead's own table says.

### B. The points of pass 9

All fixed (run): the sitting test, the speed test's dead at the Weir and in the Field, the heights of the Lockman and Hester, many deeds at once now told in one line, "Go on down" kept when the last page is opened again, the Sexton under the floor (0.00 m), and `SAVE_VERSION` 5. The picture scaling is better, not perfect: with one late frame in 200 the picture was less than sharp for about 190 s of ten minutes in the middle case (it was 5 to 7 minutes), 407 s in the worst of 30.

### C. Checked and holds

- **Older saves** (run): 161 full saves written by the older versions' own code (1 of version 1, 40 of version 2, 60 of version 3, 60 of version 4). Every one reads whole; 121 were also played for a while, kept, and sent round all five classes.
- **Closing the page** (run, 15,394 visits at random over all three places, 4,427 of them on the last page): nothing lost, nothing paid twice. Also when it is closed while the boss is speaking. In a real browser the last page comes back with everything on it, and "Go on down" names the next place.
- **Nine places in one sitting in the browser** (run, abbey, Weir, Field, three times round, from an older save): every lamp, chest and boss, every ending, every save written and read again. Memory after each is 19 to 21 MB, and the save grew to 13 KB. No page errors.
- **Two tabs, a full store, a save that can't be read, one from version 6** (run): as before.
- **Drawing with sixty awake in every room** (run, one in ten remembered): the Field at most 145 draws, 1.04 M triangles, 63 MB; the Weir 130, 0.68 M, 62 MB; the abbey 93, 0.73 M, 59 MB. Limits 300, 1.5 M, 1 GB.
- **Memory in a long fight in the Field** (run, 16 minutes with everything shown): 19.1 MB after four minutes, 19.5 after sixteen.
- **Hitches** (run, `bench/warm.mjs`, WebGL 2, the Weir and the Field): nothing is compiled after loading.
- **The new sounds** (run, every one of them made and looked through): none silent, none too loud, no broken numbers. Unpacked they take 117 MB at the abbey, 153 at the Weir and 139 in the Field, in ordinary memory and not on the card.
- **320 nights by the test player** (run, all five classes, 160 in the Field and 160 at the Weir, under all 16 notices), and 32 at the abbey: all finished, no broken numbers, nobody undrawn, at most 143 bodies and effects at once.

### Not checked

The frame rate on a real card, how the new sounds sound, and how long a night feels to a person. Everything ran on this computer only, which has no graphics card.

## Pass 9: the Weir, the trade, the register and save version 4, main at `f1d9eb8`

"Run" = reproduced. "Read" = from the code only. Compared with `2ee98c0`.

**In short:** saves are safe. Versions 1 to 3 load whole into 4, and closing the page at any of the new steps loses nothing. The Weir keeps to the limits, and leaving a place frees all of it. What is left is small, but two of the points hide other faults: the tests on `main` are red, and the speed test measures an empty fight at the Weir. Fixes 1 to 3 are tried in `handover/review-stage2-fix.patch` (made on `f1d9eb8`; all 665 tests pass with it).

### A. To fix, worst first

1. **`npm test` fails on `main`** (run, every time): "three candles in one sitting" in `test/home/sitting.test.ts`. The game is right and the test is old: the second stair leads to the Weir now, so the abbey's candle goes out twice and not three times. The helper `test/home/night.ts` also lays out the abbey whatever the save says. While this one is red, a real fault beside it is easily missed. In the patch: the helper builds tonight's place, and the test expects abbey, Weir, abbey. (One more test, "a step with eighty bodies", fails only while the machine is busy.)
2. **The speed test sees nobody at the Weir** (run). `?bench&area=weir` loads the Weir's dead but `heavyFight` in `systems/heavy.ts` still spawns the abbey's, and whoever isn't loaded isn't drawn. It shows 229,000 triangles where there are 564,000, and `odd` crowns nobody, because its table ends at model 7. Any figure taken that way is too good. In the patch: the Weir's own dead stand in. The Long Field needs the same line before it opens. The hitch check (`bench/warm.mjs`) also knows only the abbey.
3. **The Lockman and Hester are taken for people of ordinary height in three effects** (read): the Ringer's hums (`fx/kits/ringer.ts`, `drawHums`), the Teller's bees and wax (`fx/kits/teller.ts`, `tallOf`), and a remembered one's crown and signs (`fx/nights/remembered.ts`). So they sit far too low on two of the tallest there are. In the patch: the Tollman's and Osmer's numbers for them. I haven't looked at a picture of it.
4. **The first visit with an older save does many deeds at once, and most go by unsaid** (run). They are all paid within four seconds, but `Notices` in `ui/words.ts` keeps six lines of 4.6 s and drops the rest, along with whatever else wants to speak in that half minute. A small old save did 3, a middling one 6, very full ones 32 to 45, with cherished things put away in the cupboard and nobody told. Nothing is lost. Fix, not tried: while `lookBack` is catching up, one line for all of them together, and no `Ev.Deed` for each.
5. **Still open from pass 8** (read: those files haven't changed there): closing on the last page after the first candle takes "Go on down" away; one late frame in 200 keeps the picture small for minutes; the Sexton under the floor.

**Before the Long Field opens:** raise `SAVE_VERSION` to 5 (read). Version 4 already accepts place 2, so a page that was left open would take a night in the Field for its own unfinished one.

### B. The points of pass 8

Fixed (run): cherished things on the floor, "the same night again" after going out for good, and the second kindness at a lamp. The other three are A5.

### C. Checked and holds

- **Older saves** (run): 101 full saves written by the older versions' own code (1 of version 1, 40 of version 2, 60 of version 3, with all five classes, sittings, notices, kindnesses, the board and the register). Every one reads whole; 41 of them were also played for a while, kept, and sent round all five.
- **Closing the page** (run, 23,110 times at random, two in five of them at the Weir): after a point spent or boiled out, in the step a deed is done, with beloved things and their counts, going from place to place, dying, changing coats, next night, same night again. Things, pennies, points, knacks, deeds, years, stubs, kindnesses and the other four are all the same afterwards. In a real browser as well: a point spent and the tab shut a tenth of a second later is kept, and a deed is written down before any goodbye.
- **Two tabs, a nearly full store, a save that can't be read, one from version 5** (run): as before.
- **Knacks** (run and read): what was honestly learned is never cut on loading. Nothing can be bought or made stronger and sold at a gain, even with the haggling knack at its most.
- **The Weir with sixty awake in every room** (run, all five classes, `node test/perf/places.mjs`): at most 129 draws, 0.90 M triangles, 62 MB. Garbage 10.6 to 11.6 KB a frame plain and 10.9 to 15.6 with one in ten of them remembered; limit 16. The Teller and the Bidder are the nearest to it.
- **Memory** (run): 14 minutes of that fight leave 0.3 MB behind. In one sitting with 13 changes of place in one tab the memory after each is the same (abbey about 16.1 MB, Weir 16.6), and so are pictures and shapes on the card. Each stair loads the page anew, so all of a place goes: an empty page afterwards holds 0.9 MB.
- **Hitches at the Weir** (run, 9,133 steps with every skill, lamps, a death, the house, Hester and the ending): nothing is compiled after loading.
- **160 nights at the Weir by the test player** (all five, each under all 16 notices): 160 finished, no broken numbers, nobody undrawn, at most 133 bodies and effects at once.

### Not checked

The frame rate on a real card, and how the Weir looks and feels. Tonight everything ran on this computer only, which has no graphics card.

## Pass 8: more nights (kindnesses, the well-remembered, the board, sitting up), main at `2ee98c0`

"Run" = reproduced. "Read" = from the code only. All 579 tests pass, types and build are clean.

**In short:** old saves load whole, and what she wears, carries and has put away survives closing, dying and going on down. Four rarer things are lost, all in the new parts. Three have a tried fix in `handover/review-night-save-fix.patch` (made on `2ee98c0`; all 579 tests pass with it). Garbage is now under its limit for everybody, and nothing grows without end.

### A. To fix, worst first

1. **Whatever cherished thing still lies on the floor is lost** when she goes on down, when the next night begins, and when the page is closed (run). `toSave` in `save.ts` leaves `floorItems` out; only a change of coat keeps them. It matters more now: notices and Under the Stairs lay down things that were promised, their count is used up as they fall, and with a full bag they stay lying. How: treasure falls, bag full or a few steps away, candle out, "Go on down". It is in neither bag nor bundle. Fix in the patch: cherished things on the floor go into the bundle at the first stair.
2. **"The same night again", then out for good, leaves a night that is already done** (run; with the last stub, and with the notice that allows it once). `nextNight` keeps the number of a night that ended with her out, but that one had been finished before. So she plays night 5 with `nightsDone` 5: its notice is not paid, and closing the page at any point throws the night away, kindnesses and all, and opens night 6. Fix in the patch: keep the number only while `nightsDone < night`.
3. **Two kindnesses at one lamp: closing the page in between costs the second** (run; Two Cups, and the notice that pays two). The first take already marks the lamp as done, and Two Cups is used up as the lamp catches, so closing before the first take loses the cup too. Fix in the patch: how many are still owed at each lamp is kept with the night (`run.owed`).
4. **Closing the page on the last page after the first candle takes "Go on down" away** (run). In a sitting the next visit goes on down by itself; after the first candle it begins a plain next night, and all kindnesses are gone. A browser that restarts, or a phone call, costs the whole sitting. No fix tried, because it is a choice: best would be to ask on the title page, with the kindnesses still in the save. If it is meant, the last page should say so.
5. **Without GPU times, very rare late frames still hold the picture small for minutes** (run against the scaler alone, ten minutes, 30 tries each). One late frame in a hundred is now settled after about a minute and a half. One in two hundred is not: not sharp for 5 to 7 minutes of ten in the middle case, and a third of the tries still weren't at the end. `drs.ts` asks for 3 late frames in 300 before it tries full size (`ASK`, `TRIAL`), and one in two hundred gives 1 or 2. Fix, not tried: when the scale has been at its lowest for 30 seconds, try full size whatever the count.
6. **The Sexton still comes up through the floor** when a step under the ground is cut short: up to 1.9 m below it, for about a tenth of a second (run). It only looks odd.

**Before the next stage:** raise `SAVE_VERSION` with every list that gets longer (kindnesses, conditions, pay, areas, things). An older page would hold a higher number down to its own last one, and so read one notice as another.

### B. The points of pass 7

| Point | |
|---|---|
| Garbage | Fixed (run): Mourner 9.3, Ringer 9.1, Sexton 10.0, Teller 11.1, Bidder 9.7 KB a frame, against 16. With five kindnesses and three of the well-remembered 11.7 to 12.9. With every kindness that shows, at its most, and six of them: 12.8 to 15.7 |
| `?class=` undoing a coat | Fixed (run) |
| Picture at half size without GPU times | Better, see A5 |
| Test player standing still as the Bidder | Fixed (run): seed 1 finishes |
| The Teller's hives while she is down | Fixed (read): they shut |
| The Sexton below the floor | Still there, see A6 |

### C. Checked and holds

- **Older saves** (run): 40 full saves of version 2, written by the code of `72f83fb`, with all five classes, finished and unfinished nights, bundles, open chests and strengthened things. Every one reads back with nothing changed; ten of them also played for a second, kept, and sent round all five. Version 1 as well.
- **Closing, dying and going on, at random** (run, 10,000 visits after fix 2): lamps, kindnesses, falls, candles, going on down, notices, changes of class, and the page closed at any point. Things, pennies, kindnesses, stubs, level, years, register, board and the other four are the same after each reload.
- **In the browser** (run): two tabs, a nearly full store, a save that can't be read, one from a newer version, and changing coats, all as before.
- **Sitting up without end** (run): what is found stops getting better after five candles, so nothing is cut down by the save; kindnesses stop at 40; a save is 3 KB in a sitting and 30 KB with all five full. The page is loaded anew at every stair, so nothing piles up from one to the next. At the 16th candle the dead have 290 times the health, which is what ends it.
- **Half an hour in one fight with everything on** (run): 1.5 MB more held after 28 minutes, less each time; pictures, shapes and page elements stay as many as they were. At most 813 of 1,024 bodies and effects there; at most 130 in a played night.
- **Every notice** (run): the test player finished 48 nights of 48, all 16 conditions with the Mourner and some with each other class. 60,000 boards written: no broken notice.
- **Hitches** (run): nothing is compiled or created after loading, first night and later night, with every kindness and every trait.
- **Drawing** (run): at most 94 draws and 0.86 M triangles in the heavy fight. Up to 85 stand within 20 m at the last lamp on some seeds; that was so before this stage.

### Not checked

The graphics card, and how it plays by hand.

## Pass 7: the save fixes, and the five classes on main at `72f83fb`

"Run" = reproduced. "Read" = from the code only. The class code was read on `classes` at `f8079ef`; the runs marked "main" were done again on `72f83fb`, which only adds save, test and check changes to it.

**In short:** no fault that loses anything or stops a night. The four new classes are over the garbage limit, and there is one small fault with test addresses. The code is tidy, and the traps from pass 6 are avoided.

### A. To fix, worst first

1. **Garbage is over 16 KB a frame for all four new classes** (run, main; `high`, scripted heavy fight, fully warmed up): Teller 17.7, Bidder 17.0, Ringer 16.9, Sexton 16.8. The Mourner is at 15.7 (14.9 last time). It isn't one leak: it is numbers handed on through `spawn`, `burst`, `burn` and `put` in the effects, some 4 to 6 KB, a little more for each class (the Teller's swarm most). **The cheapest cut is the round map:** 3.4 KB a frame (18.5 with it, 15.1 without, Teller, run). `ui/map.ts` draws it 30 times a second (`this.tick = 0.03`). At 15 (`0.066`), tried: Ringer 15.0, Mourner 15.1, Bidder 15.3, Sexton 16.3, Teller 17.2. So that settles three of the five. For the other two, `burn` in `fx/index.ts` is next: about 2 KB a frame for everybody.
2. **`?class=` in the address undoes a change of coat** (run). Open `?class=ringer`, pick the Teller at the coats: the page loads again and it is the Ringer, and the save says so too. `main.ts` applies the address on every load, and `again()` in `keep.ts` only takes `fresh` out of it. Nothing is lost, and only test links do it, but such a link in the owner's hands looks like a broken coat. Fix, not tried: take `class` out in `again()` as well.
3. **From pass 6, still open: without GPU times, one dropped frame in a hundred holds the picture at half size.** `engine/drs.ts` hasn't changed. F3 on the owner's machine shows whether it matters there (`gpu n/a`).
4. **The test player can stand still for ever as the Bidder** (run: seed 1, average; 1 night of 40). With little health and no drink left it backs off from sleeping enemies while her guests stand beside them (`test/bot/player.ts`, "back off"). The game is fine, but a balance run would count it as a night not finished. Fix: only back off from somebody who is awake.
5. **Two things that only look odd.** The Sexton is 0.8 to 1 m below the floor for a moment when his step under the ground is cut short (run). The Teller's hives and Queen wait, frozen, until she is up again, because her kit has no `down` (read).
6. **Every first visit loads all five heroes:** character files 4.4 MB, against 2.7 before the classes. Picking on the spot needs them. Leave it unless loading feels slow.

### B. What the lead said was fixed

| Point | |
|---|---|
| "The same night again" | Fixed (run, main): the choice is in the save, and a reload stays on the same night |
| `?night=` together with `?class=` | Fixed (read): the late night is made with the class in it |
| 32 effects | Fixed: a test now fails at 33 (`classes.test.ts`). All 32 are taken |
| Shared `hits` | Fixed: said beside `shotHit` and `waveHit` in `kit.ts`, and all five kits keep to it (read) |
| When to raise `SAVE_VERSION` | Fixed: said where the number is |
| Seed 37 in `nav.test.ts` | Fixed. All 445 tests pass on main |

Two tests that were red here on `classes` (one had no `location`, one waited for a tab that never went in) were already put right on main when I got there.

### C. Checked and holds

- **Saves (run, main):** two tabs, a tab opened and closed on its title, nearly full storage, a save that can't be read, a save from a newer version. A tab that writes all the time no longer keeps the second one at the door: in after one reload.
- **Changing who goes in (run):** on the spot, at the coats and from the title page; with the page closed in the middle; with a second tab. Nothing lost, nothing doubled. An old save reads whole, and is the same after a round through all five.
- **40 nights by the test player** (all five, seeds 1 to 4, average and good): 39 finished, in 7 to 9 minutes, with 0 or 1 deaths. No broken numbers, health never over its most, armour back where it belongs, at most 123 bodies at once and nothing left over.
- **Random requests:** 48,000 steps at the shops, the pot and the cupboard: nothing doubled, no broken money.
- **Hitches (run, main):** nothing is compiled or created after loading, for any of the four new ones.
- **Drawing (run, main):** 86 to 92 draws, 0.58 to 0.83 M triangles, 56 MB. Our own work on the processor is about 1 ms a frame in this fight, the slowest step 2 ms. The graphics card isn't measured here.

### Not checked

How it feels and looks on a real graphics card, by hand: that is for the play tests, now that the classes are on main.

## Pass 6: round five, main at `a7cdd9c`, and the class branch at `ef4f11a`

"Run" = reproduced. "Read" = from the code only. `docs/CLASSES.md` speaks of four new classes, so this looks at what is on `classes` for them.

**In short:** of the eight points of pass 5, five are fixed (two tabs overwriting each other, quick presses, the house in view, the 30 and 50 Hz rule, the living placed first). Two save faults are left, both rarer than before but each can cost a whole save, and soon that is five characters' worth. The class code is well laid out for more classes.

### A. To fix, worst first

1. **A second tab that is only opened stops the first one from saving, for good.** `engine/keep.ts`: the `Keeper` claims the save when the page has loaded, still on the title. Run: play in A, open B, close B on its title, play on in A to 9,000 pennies. The save still has 100, and so has the next visit. A says so once, in a line that goes by. If A then finishes the night, "Another night" writes nothing either (read). Fix, tried: claim only when she goes in, and if the save has changed since that page was opened, load it again first.
2. **With the browser's storage nearly full, opening the game wipes the save.** `load()` in `keep.ts`: the copy to the spare fails, the whole function lands in its `catch` and returns nothing, and the new game that starts is small enough to fit over the old one. Run: night 6, 7,777 pennies and 40 things in the cupboard became night 1 with nothing, and no warning. Rare, but it takes everything. Fix, tried: the copy gets a `try` of its own.
3. **A save that can't be read, with no readable spare, is still replaced within seconds** (run). A mistake in the step from version 1 to 2 would do that to every player at once, because both texts go through the same step. Fix, tried: keep the text under a third key before anything is written.
   All three are in `handover/review-save-fix.patch` (made on `classes`; `k-who` changes the same lines, so there by hand). All 344 tests pass with it, two of them new, and the browser runs above come out right.
4. **"The same night again" opens the next night after one more reload** (`SAME` in `keep.ts`). QA found it (38), and it shows here too: night 1 again, reload, night 2. Fix, not tried: write that choice into the save instead of a note that is used up by the first load.
5. **Without GPU times, one dropped frame in a hundred holds the picture at half size.** `engine/drs.ts`, run against the scaler alone: a light load (8 ms) at 30, 50 or 60 Hz, 1 to 5% of frames dropped for a reason that isn't the card, and the scale sits at its lowest for nearly all of three minutes. Even frames are fine, 120 Hz is fine, and with GPU times all are fine. So it depends on the browser: check it on the owner's (F3 shows `gpu n/a` when there are none). Fix, not tried: when late frames go on at the lowest scale, look at full size for about 300 frames and compare the share of late ones, not the average. The same share means that the scale isn't to blame.
6. **Garbage is where it was:** 18.2 to 18.7 KB a frame in `bench/run.mjs` against 16, which fails; 14.9 KB fully warmed up (14.8 last time). The round map is still 2.7 KB of it.
7. **One red test on main:** `nav.test.ts`, seed 37. The goal lies in a gap between crates that she fits in but could never get into. Not a path fault. `classes` already has the right fix for the test.

### B. More classes: what is ready, and what to watch

The base on `classes` answers most of what I meant to warn about: a kit for each class, buttons by place, skill numbers above 40 with tables to match, `cls` on things, and a real step from version 1 to 2.

**Run, and it holds:** a full save made by today's main reads into the new version with nothing changed. Sent round all five and back, the Mourner's part is the same. The test that presses every button of all five passes (they are stand-ins there). Nothing is compiled after loading. The heavy fight costs the same as the Ringer (87 draws, 0.61 M triangles, 58 MB). 200 fallen guests give no pennies, finds, experience or kills.

**To watch, worst first:**

1. **`?still&night=3&class=ringer` plays night 1** (run; `main.ts`). The late night is given to the Mourner and then somebody else goes in. Every picture, test and speed run of a new class on a later night looks at the wrong night. Make the save with `cls` in it: `readSave('{"v":2,"cls":1,"night":3,"nightsDone":2}')`.
2. **All 32 cherished effects are taken** (`data/items.ts`). Number 33 would silently be the same bit as `lanceFork`. The comment says so, nothing stops it. Add one test: `EFFECT_IDS.length <= 32`. A sixth class needs a second number.
3. **Raise `SAVE_VERSION` whenever new things are added, not only when the shape changes.** `readItem` drops a thing whose name it doesn't know, so a browser with last week's page open would throw the new ones away. With a higher number it leaves the save alone (run).
4. **`hits` in `combat.ts` is one shared list.** `waveHit` and `shotHit` are called while it is being read, so a kit must not collect inside them, or inside its own loop over `hits`. The Ringer does it right: a list of its own, and the splash a step later. My runs lost nobody even when it was broken, so a test won't notice. Say it in `player/kit.ts` beside those two functions.
5. **Every visit loads every class:** character files are 5.8 MB instead of 2.7 (run, with stand-ins). Changing coats on the spot needs them, but they could come after the door opens. Compare again when the real bodies are in.

### C. Checked and holds

- **Two tabs that both play:** the older one stops, the newer save stays when the old tab closes (run). A save from a newer version is left alone.
- **Quick presses,** with a real mouse: two presses 0 to 300 ms apart on a shelf take one thing. At Maud's pot two presses up to 450 ms apart take one step.
- **Random requests:** the 48,000 steps of pass 5 again: nothing doubled, no broken money. Saves with a half-spent night, open chests and strengthened things come back the same.
- **30 and 50 Hz** (also 24, 40 and 48): sharp after 1.5 s, and nothing is held against the card. A card that is really too slow is still found out.
- **The house** can't be seen from the abbey, nor the abbey from the house, on the two seeds that failed (562 places, both zooms).
- **Speed limits:** worst view of the sweep 86 draws, 0.48 M triangles. No hitches (`warm.mjs`). Ninety standing while eighty fall at once: none missing.
- **Tests:** main 334 of 335 (see A7), `classes` 342 of 342, speed checks 36 of 36.
- `bench/run.mjs` keeps 58 to 59 enemies in the picture on average here, just under the 60 it wants, but at two frames a second that says little. Look at it in the next run on a real card.

## Pass 5: the Late House, main at `6ae2b04`

"Run" = reproduced on that commit. "Read" = from the code only.

**In short:** the shop rules and saves are solid inside the game. What can lose a player's progress is around them: two tabs, a save that can't be read, and quick presses.

### A. To fix, worst first

1. **Closing an old tab writes over newer progress.** `engine/keep.ts` saves on `pagehide` and when the tab is hidden, whatever is in storage by then. Run in a browser: tab A has 100 pennies, tab B plays on to night 3 and 5,000 pennies, A is closed, and the save is night 1 with 100 pennies. Fix, tried, B's progress stays: in the `Keeper` constructor call `this.now()` once, and `addEventListener('storage', (e) => { if (e.key === SAVE_KEY) leaving = true; })`, so the tab opened last is the only one that writes. `leaving` also makes `nextNight` do nothing, so the old tab should pause and say why.
2. **A save that can't be read is replaced within seconds, with no copy.** Text cut short gives a new game, and its first write replaces everything (run). A save from a newer version is read as version 1 and written back without its new parts (run with `v: 2`), which happens when a browser still has an older page cached. Before the first write, if there was text that `readSave` refused or whose `v` is higher, copy it to `candlemourn.save.old`. With a higher `v`, don't write at all, and say so.
3. **A quick second press buys, strengthens or sells once more.** Run: buy pressed twice 130 ms apart took two different things for 240 pennies instead of 90, because the shelf closes up; they sell back for a tenth. Two presses at Maud's pot took two steps for 234. Sold things can be bought back, those two can't be undone. Pass the item along, `buy(npc, index, item)`, and refuse when the list holds another one there. That settles buy and sell. For the pot, let the page ignore presses for 300 ms after one that worked.
4. **The house shows from the abbey.** The gap is 14 m on some seeds: under 20 m in 29 of 120. On seed 22 the lit room hangs in the dark beside the wall at the usual zoom, from 27 of 225 places near it; on seed 18 the abbey shows from inside (run, with a picture). The sheet has no room for 30 m on every seed, so don't draw it: in `dungeon.ts`, skip the pieces and lights of the house while `!g.home.inside && g.home.passing === 0`, and the abbey's while inside. The people in `characters.ts` too.
5. **A 30 Hz or 50 Hz screen is still taken for a slow card** (`main.ts`, the `T_DROWN` rule; same as last time).
6. **Garbage sits right at its limit.** `bench/run.mjs` on high: 17.9 KB a frame against 16, so it fails; fully warmed up I get 14.8. The round map is 2.7 KB of that (12.1 without it). Its `draw` and `put` in `ui/map.ts` hand fractions to functions, and each becomes an object. Write them into one `Float32Array`, as `burn` in the effects does, or draw the map 15 times a second.
7. **A save that can't be written says nothing** (`write` in `keep.ts`; private window, full storage). Say it once. Read.
8. Still open from last time: living enemies can lose their place when 50 or more fall at once (`characters.ts`), and `bench/sweep.mjs` counts without shadows. With shadows it passes: worst 89 draws, 0.45 M triangles. It never visits the house either: 81 draws and 0.11 M there (run).

### B. The two red tests

- **Allocations:** all 10 places run only when a page opens, a level loads or she steps onto a new cell. Accepted by name on this branch, and the check is green.
- **First fight** (`firstfight.test.ts`) fails every time on seed 1, not now and then: three of them stand round her for 2.2 s without a blow, the limit is 2.2. **Fights did not change:** over 400 seeds 24 pass the limit now and 30 did in round three; the median is 1.5 s in both. Eight seeds are too few for a limit that 6 in 100 break. Judge the share over 60 seeds, or decide that 2.2 s is too long and change the enemies.

### C. Checked and holds

- **Nothing is doubled or lost.** 48,000 steps of random requests to all four people, with deaths, fetching and wrong numbers mixed in, which moved or changed things about 23,000 times: no item in two places, no negative or broken money, no list over its limit.
- **Broken saves:** 20,000 cut or scrambled texts, none throws, none gives a game that breaks. 30 full bags with strengthened and changed things come back the same.
- **Writes during a fight:** at most one in 1.5 s, and kills alone cause none. About 0.1 ms for 60 items.
- **Bundle:** falls, is saved at once, comes back at the first stair after a reload; what doesn't fit stays lying; a second death replaces it, as planned. "This night again" after dying therefore puts the bundle at her feet, and chests pay again. Both follow from the plan; tell balance if that isn't wanted.
- **Door:** 125 trips there and back in the browser. Graphics memory, textures, shapes, lights and page elements stay the same.
- **No hitches:** `bench/warm.mjs` passes with the house in it. First step into the house 1.3 ms, worst step while uncovering the whole map 4.5 ms of main thread.
- **Heavy fight:** 86 draws, 0.75 M triangles, 53 MB, 61.5 enemies in the picture.
- **Every seed has room** for the house and three doors: 9,996 tried.
- The same cherished thing no longer comes again while she still has it. The abbey's number is not saved, and doesn't have to be, since the bundle goes to the first stair.

## Pass 4: round three, main at `f692d68`

"Run" = reproduced on that commit. "Read" = from the code only.

**Settled since pass 3, each checked again:** the stuck ending, early warnings (hit-stop and pause), warnings of blows called off, Osmer's eightfold burst, effects of enemy blows, the notice for a cherished thing, both allocations, the big heap in a real Chrome, interface and sound in the speed test, living enemies in the picture now judged. Our garbage is 14.9 KB a frame on high here, under the limit.

### A. Is the drop in triangles real? Yes

Same fight, same moments, 76 alive, high (run):

| | cd427dd | f692d68 |
| --- | --- | --- |
| Triangles, most | 2.11 M | 0.88 M |
| Triangles, average | 1.72 M | 0.72 M |
| Draw calls | about 104 | about 88 |

- **It hides no living enemy in play.** Six whole runs: at most 87 bodies near her, and there is room for 127. In 15 of 16 samples of the heavy fight all 77 living were drawn; the old build left out up to 31 of them.
- **No shadow you can see is gone.** 7 moonlit places with 41 to 62 characters, the normal picture against one where everybody casts: 0 pixels differ. The test can see a difference: with nobody casting, 2,967 pixels change in one of 3.
- It comes from coarse shapes in shadow maps (0.5 M), shadows only near moonlight (0.2 M), and fewer, simpler fallen bodies.

### B. To fix, worst first

1. **A 30 Hz or 50 Hz screen is still taken for a slow card** (`main.ts`, the `T_DROWN` rule). Without GPU times it goes to the lowest scale in 0.6 s, and after 10.6 s `tooMuch` writes the tier off for good. Run. If frames don't get shorter at the lowest scale, the scale is not the cause: go back to 1 and write nothing off.
2. **`bench/warm.mjs` fails, but the game is fine.** In its death scene she still follows an old walking order and outwalks the eight Tollmen, so she dies later, nobody calls `respawn`, and Osmer and the ending play with her dead. Fix, tried, passes with 0 pipelines, shaders, textures and targets made: `const stay = near();` before the scene and `go(stay);` in its callback.
3. **`bench/sweep.mjs` still leaves out shadows.** Wait two `requestAnimationFrame`s before each counted draw. With that it passes: worst 89 draws and 0.45 M triangles, seeds 1 and 3. Run.
4. **Living enemies can vanish when about 50 or more fall in one blow.** `characters.ts` `frame()` gives its 127 places to the living and to bodies still falling in the order of their ids. Only seen in the speed test (one sample drew 36 of 54 living; 2.2% of all checks in a minute). Later nights with bigger crowds could reach it. Take the living first, in a pass of their own, then the falling, then the fallen.
5. `bench/run.mjs` fails "enemies in the picture" on the software renderer only because it draws a handful of frames. Over a minute of the fight the average is 64 of 76, so the rule is honest. A quarter of the frames have fewer than 60, the fewest 21. Run.

`npm test`: the one red place, `forget` in `ui/words.ts`, runs when she enters a room. Accepted by name on this branch.

### C. For whoever builds the home, shops, stash, map and saves

Checked against `docs/HOME.md` and the types on `stage-home`.

1. **Pressing twice hits the next item.** Commands take a place in a list, and the list closes up. Run today: "leave" pressed twice on X leaves X and Y. For `sell`, `stashPut`, `strengthen` that is a lost thing or money spent. Give each item a number that never changes and pass it with the command (`sell(index, uid)`); do nothing if they no longer match. For `buy` pass the price seen too, since shelves change after each lamp.
2. **Only one command of a kind is remembered, and they run in a fixed order.** Run today: wear 0 and leave 1 (B) in one step leaves C, not B; two "leave" in one step do one. With 14 commands use one short queue, carried out in the order pressed, each checked again when its turn comes.
3. **A held Enter repeats about 30 times a second.** `panel.ts` `key()` doesn't look at `e.repeat`, so on a shop page it buys until the money is gone. Ignore repeats for everything that moves an item or money. Read.
4. **Move money and item in one step, checks first.** Check everything (pennies, room, right person), then change both lists, then bump the version once. `soldBack` and `soldFor` are two lists that must be cut together: one list of `{item, price}` can't go wrong. Test it with random commands: the number of every item appears exactly once over bag, worn, stash, shelf, sold, bundle and floor.
5. **Saves.**
   - **The seed must be in the save.** `main.ts` rolls a new one on every load, so a saved `bundle` at x, z can lie inside a wall of another abbey, and `cameBy` means another lamp. Keep the seed for the night, and put the bundle on `nearestFree` anyway.
   - **Save when the bag falls, not later**, or closing the tab at death brings everything back. In the same way a reload starts the night again with its pennies kept, chests and Osmer included. If that is not wanted, save which of them have paid.
   - `readStored` in `ui/settings.ts` is no help here: it looks one level deep and takes `null` or a list for an object. `readSave` has to check every field: numbers finite and in range, known slot, base, effect and stat, lists no longer than their limits. Drop a bad item, not the save.
   - Build name, texts, picture and effect from `base` when loading; store ids and numbers only. Otherwise old words live on in old saves. Pictures are still found by the flavour text (`atlas.ts` `byLine`): use `base`.
   - `store()` hides failures. A save that can't be written (private window, full storage) must be said once. Keep the last good text under a second key before overwriting it, and never overwrite a save with a newer `v`.
   - Two tabs overwrite each other. Listen to `storage` and stop saving in the older one.
   - Pennies change with every kill. Write at most every few seconds and on `pagehide`. One write of 60 items costs 0.1 ms here and makes over 25 KB of garbage: fine now and then, not at each kill.
   - `ui/index.ts` remembers announced cherished things by object, so after loading every one is announced again. Mark what is in the save as told.
6. **The next night deals the same cherished things again.** `loot.ts` clears `dealtCherished` in `init`. In 30 of 30 pairs of nights something already found came back (run). After loading, mark what is worn, in the bag, in the stash, sold or in the bundle. `everything` and `slotDrops` start over too, so the good first drops of a night come again after every reload.
7. **Four slots and twelve places are written as plain numbers** and the type check won't find them: `loot.ts` (`slotDrops`, `pickSlot`, `SLOTS`), `ui/panel.ts` (4, 12, 16), `ui/atlas.ts` `SLOTS`. A hood today gets slot -1 in `cherishedItem`.
8. **14 m between the house and the abbey is too little.** Zoomed out, the far corners of the picture are 20.7 m from her on an ordinary screen, and more on a wide one (run). Leave 30 m, or don't draw the one she isn't in. Add the house to `bench/sweep.mjs` and `bench/warm.mjs`.

**Memory.** Building the house into the level is the safe choice, and a page reload for a new night leaves nothing. If someone changes levels without reloading (run, 20 times): textures, geometries, lights and scene objects stay the same, only 22 small buffers a time stay behind (14 KB, the replaced `burn` attribute in `dungeon.ts` `build`). Two things don't survive a second call: `Characters.init` (2.8 MB and 14 more meshes each time, all drawn) and `fx` `init` (read). Use `reset`. Two halls at once would share kit geometry and overwrite each other's `burn`. 113 of 255 light places are free on seed 1.

**Map and HUD.** Draw the walls once into a canvas and move that; redraw the uncovered part only when she enters a new cell. Use the writers in `ui/dom.ts`, make no strings, lists or layout reads in `frame`. The allocation check covers it by itself.

## Pass 3: round two, main at `cd427dd`

"Run" = reproduced on that commit. "Read" = from the code only. "Fix tried" = I applied it to a scratch copy and ran it again.

**Better than last time:** warnings have the shapes that hurt, flames burn once, shader maths is safe, resolution scaling no longer hunts, the test player plays the real game, the interface uses its pictures.

### A. Bugs in play

1. **The ending still gets stuck** if Osmer falls while the Mourner is out (a burn finishes him). After Get up the state is `playing`, Osmer has 1 health and can't be hurt. `src/game/systems/level.ts:252`: `if (level.state !== 'naming') level.state = 'playing';`. Run. Fix tried: the naming goes on and the ending comes.
2. **Warnings flash too early.** The shapes are right now, the time is not. They age in frame time (`src/fx/index.ts:707`, `dt * g.hitStop`, and `hitStop` is always 1), while every hit-stop holds the blow back. Since each kill now stops the clock too, in the heavy fight the flash comes 117 ms before the blow at the median, 250 ms for the worst twentieth, over 100 ms for 54% of 621 warnings (run). The pause does the same without limit: `present` goes on while `shell.paused`, so warnings run out behind the menu and the blow then lands unannounced (read). Keep `due = g.time + b.w[i]` in `onTelegraph`, and take the age from `g.time`.
3. **Osmer's floor blow is drawn eight times at once.** 8 `Impact` events in one step at one point (run), each a full burst with 52 particles, 14 chips, a wax wall and a light. Draw `OsmerFloor` once a frame in `onImpact`.
4. **Enemy attacks have no effects.** No enemy sends `Ev.Cast` (0 in 270 s with Osmer, run), so every enemy arc and splash in `onCast` is dead code. Call those cases from `onTelegraph`.
5. **A cherished keepsake for an empty slot is not announced**, or the wrong one is. `src/ui/index.ts:153` looks on the floor and in the bag, never in `g.ps.equipped`. Run.
6. **`Ev.TelegraphEnd` is still ignored** by the effects: a blow called off keeps its warning. Rare (6 of 511 with Osmer). Read and counted.

### B. Speed

1. **A 30 Hz screen is taken for a slow card.** Without GPU times (Firefox, Safari), 33 ms frames from a battery saver send the scale to its minimum in 0.6 s, and after 10.6 s `tooMuch` writes the tier off for good; nothing ever clears it. The same at 50 Hz. Run, on `DynamicResolution` with the rule from `main.ts:200`. If the interval does not get shorter at the lowest scale, the scale is not the cause: go back to 1 and write nothing off. `refreshRate()` in `benchmark.ts` could tell too.
2. **`bench/sweep.mjs` can leave out the shadows.** three.js draws a shadow map once per animation frame, and `tick` draws several times inside one. Here it said 0.37 M triangles and 50 draws for rooms that really take 1.15 M and 127. Wait for `requestAnimationFrame` before the counted draw. Run; with that, all 57 places of seeds 1 and 3 pass. `drawOnly` in `main.ts` has the same hole, so `bench/run.mjs` prints too little for "draw" and for three.js's garbage. `warm.mjs` stays right: I repeated it with the shadows drawn, and nothing is made after loading.
3. **Garbage: 24 KB a frame here** (step 5, present 19), 22 KB fully warmed up, against the 16 KB limit. Half is boxed numbers in effects: `showBodies` 9, `showZones` 4, `present` 3, `flame` 2. Passing them through an array, which worked for the step, did **not** help there (18.8 against 19.5 KB, tried). three.js makes 150 KB a frame, so ours is a seventh. Look at the pauses in a real Chrome before spending more on it.
4. **`bench/run.mjs` still gives a real Chrome a 128 MB young heap** (`bench/browser.mjs`), which hides the collection pauses of players. The test in the page has no such flag; trust that one. Read.
5. **The test counts enemies alive, not enemies on screen.** `characters` is recorded and never judged (61 today, so fine now). Read.
6. The interface missing from the test hardly matters: with it `present` costs 0.1 ms more on average, worst frame 4 ms instead of 1.3. Sound was not measured. Run.

Read and found sound: the verdict's rules, late GPU answers tied to their scale, the climb without a timer.

### C. The two merge choices

- **The narrower allocation check hides nothing.** I counted calls in the running game: of every function that ran often in the step, the frame, the effects and the interface, all were looked at except `warm` in `enemies/attack.ts`, which shared a name with the exceptions. It allocates nothing. That hole is closed on branch `review`, and `.query()` is reported where it is called again.
- **playbot's test player hides nothing I could find.** It uses the game's own paths, so a missing path would show as `noAnswer`: 0 in six runs, all finished. It judges warnings by the damage rule, so it can never notice a wrong *picture* of one. Its path slot 7 is also one of the enemies' (`FIRST_WAY` 5 to 7); they never met in those runs. Slots 1 to 4 are free.

### D. `npm test` is red on main: 2 of 219

- `test/enemies/osmer.test.ts:48` wants Osmer beaten in 70 to 125 s at 50 damage a second; with his new 4300 health it takes 167. The balance runs say about 85 s for the average player, so the test's number is old, not Osmer's.
- The allocation check listed 25 places. 23 run only on a rare event and are now accepted by name on `review`. **Two are real:** the closure in `audio/index.ts:279` (every enemy warning) and `g.world.query(Brain)` in `wakePack`, `enemies/index.ts:64` (use `brains`). Both small.
- Tollman's shock ring `Impact` still has no `w`, so it sounds like a second slam.

### Checked and fine

Type check and build. Six whole runs by the test player finished. 10 minutes of the heavy fight: nothing leaks, same seed same fight, 0.08 ms a step. All seven characters and 45 kit pieces, the Mourner, Osmer and the finished kit included, are inside their limits, and a fight and the first stair look right in still pictures.

Not checked: real frame rate (no graphics card here), motion, sound, feel, WebGPU on this machine. The lost clicks, the WebGL 2 tier probe and the big-fight triangles were already known, so I left them.

## Pass 2: the merged build, main at `14e4927`

What is still open from here is repeated in pass 3; the rest is settled.

"Run" = I reproduced it on that main. "Read" = from the code only. 

**The merge holds.** It type-checks and builds. The merged tree already settled these findings: the double head and torch flames, damage numbers, the lantern's shadows, the empty benchmark, light 255, the pause, restart, unlit braziers, the dead Mourner dying again, `ASSETS.md`.

### A. Warnings that lie (effects against enemies)

`src/fx/index.ts:382` guesses; the event now carries the truth in `y` (`events.y[i]`: cone half angle, line half width, ring inner radius in metres). Fix for all three: `second = b.y[i]`; Line: `rad = second`; Cone: `len = second`; Ring: `len = second / r`.

| Attack | Drawn | Real |
| --- | --- | --- |
| Tallowed lunge, half width | 0.45 | 0.55 and 0.65 |
| Wickhound leap, half width | 0.45 | 0.60 |
| Chandler ladle, half angle | 0.90 | 1.00 |
| Tollman sweep, half angle | 1.30 | 1.50 |
| Tollman shock ring, safe inside | 2.86 m | 2.10 m |
| Osmer rings, safe inside | 3.6, 5.4, 7.3 m | 3.3, 6.6, 9.9 m |
| Osmer reach, half width | 0.90 | 0.70 |
| Osmer spokes, half width | 0.90 | 0.85 |
| Osmer sweep, half angle | 1.35 | 1.10 |
| Osmer frenzy, half angle | 1.35 | 0.80 |
| Tallowed swipe, half angle | 0.90 | 0.80 and 0.90 |

Circles and all lengths match. Drawn smaller than real is the bad kind: the player is hit on clean floor.

More in the same file:
- **Ev.TelegraphEnd is ignored.** When a blow is interrupted (Osmer flinching, changing phase, or the player dying) its warning stays on the floor and flashes as if it landed. Dead and stunned attackers are handled already, so in an ordinary fight it is rare (3 of 52 in a minute); with Osmer it is every flinch and phase. Drop every warning whose `wBy` is that attacker. Run.
- **Warnings run ahead during hit-stop and while paused.** They age by `dt * g.hitStop`, but hit-stop is now `g.hitStopFor` inside `Simulation.step` and `hitStop` stays 1. Store the landing time (`g.time + w`) and draw from `g.time`. Read.
- **The enemies' attack effects never play.** `onCast` has arcs and splashes for every enemy and Osmer move, but enemies never emit `Ev.Cast`, only Telegraph and Impact. Simplest: at the end of `onTelegraph`, run the enemy cases of `onCast` with the skill from `b`. Skip OsmerFloor there. Run (no Cast from anyone but the player in a full fight).
- **Osmer's eight spokes become eight explosions.** Each spoke lands as its own `Impact` at the same point with v = 14, so `onImpact` stacks eight 14 m wax walls, 8 x 52 ring particles, 112 chips and 8 lights in one frame. Wrong picture and the likeliest frame spike in the boss fight. For OsmerFloor, draw the burst once per frame. Read.

### B. Speed

1. **The benchmark fails its own garbage limit**: 29 KB a frame against 16 (step 7, present 22). Warmed up longer, present is 12 KB, half of it boxed numbers in the effects' `showBodies`. No objects. Run, WebGL 2.
2. **The benchmark leaves out interface and sound** (`main.ts`: `quick` runs only the effects). A player has both, so main-thread time comes out too good. Add them to `?bench`. Read.
3. **It doesn't fail when the crowd is missing.** It prints the characters on screen (61 today, good) and judges nothing. Add: fail below 60. And say plainly when it passes at a lowered render scale. Read.
4. **With a real Chrome it still sets a 128 MB young heap**, which hides the collection pauses a player gets from three.js's 170 KB a frame. Leave the flag off when `CHROME` is set. Read.
5. **Without a GPU timer the render scale climbs until it misses a frame, for ever** (`engine/drs.ts`, pass 1). Remember the scale that missed and stay under it for a minute.
6. **WebGPU did not start in my headless browser** ("external Instance reference no longer exists"), on the engine branch alone too, so it may be this machine. My numbers are from WebGL 2. Someone should open the page in a real Chrome and read the overlay.

### C. Bugs in play

1. **The ending can lock up.** If Osmer falls while the Mourner is already out (a burn or a fire line finishes him), the state goes to `naming` under the death screen. Get up sets it back to `playing`: Osmer has 1 health, can't be hurt, and the ending never comes. In `systems/level.ts` `respawn`, keep `level.state` when it is `naming`. Run.
2. **The first cherished keepsake is never announced.** `ui/index.ts` `cherished()` looks on the floor, then at the last thing in the bag, but an item for an empty slot goes straight on. It shows nothing, or names the wrong item. Look in `equipped` too. Run.
3. **The test player still plays a pretend game.** `test/bot/rig.ts` looks for `enemySystem`, `bossSystem`, `levelSystem`, `createNav`, which nobody exports. Use the list in `src/game/systems.ts` and `createLocalNav`. Until then every balance number comes from stand-in enemies. Run.
4. **The interface never uses the 52 pictures** from the icons branch. `docs/ICONS.md` has the five lines. Read.
5. **A second `newGame` in one page inherits the old bodies** (`core/ecs.ts` `add`, pass 1). Harmless while restart reloads the page; it still leaks between tests in one file.

### D. Smaller

- Seven `smoothstep` calls with reversed edges (`engine/dungeon.ts:87`, `engine/flames.ts:40-43`): undefined in the standard, fine on most cards. `src/fx/ramp.ts` is the safe version.
- Two allocations in the loop: the closure in `audio/index.ts:277`, and `world.query()` in `wakePack` (`enemies/index.ts:64`; use the `brains` query it already has).
- The three lamps, the four arena braziers and the Great Candle still burn twice: `engine/dungeon.ts:171` and effects' `lamps()` and `great` both draw them. Read.
- `Impact` for the Tollman's shock ring has no `w`, so the sound plays it as a second full slam.

### Checked and fine

- **Budgets, high tier:** real abbey, seed 1, 16 places: at most 172 draw calls, 0.9 M triangles, 73 MB, 30 characters. Heavy fight: 105 calls, 1.09 M triangles, 61 characters.
- **Step:** 0.08 ms with 60 enemies and all skills, 99% under 0.14. Ten minutes: nothing leaks, no broken numbers, same seed gives the same fight.
- **Whole run:** seeds 1 to 4 can be finished with every real system (a bot that can't die).
- **Models and kit:** all inside their triangle, bone, clip and texture limits. Kit and Osmer's model got this automatic check only.
- Pathfinding and level building run in the worker. The interface writes only what changed.

Not checked: real frame rate (no graphics card here), looks, how anything feels.

## Pass 1: findings in main

Fixed since: 3, 4, 5 and most of 9. No longer matters: 1 (burns come in half-second ticks), 7 (every caller skips bodies). Still open: 2, 6 and 8 (nothing nests yet).

### 1. Damage over time will do about ten times too much
**Where:** `src/game/damage.ts:16`, `Math.max(1, ...)`.
**How to see it:** call `damage(g, e, -1, 6 / 60, HitFlag.Burn, 0, 0, 0)` once per step for a second, which is a burn of 6 per second. It takes 60 health.
**Why it matters:** burns, fire lines, wax puddles and Vigil are all "per second" values (`Status.burn`, `Zone.dps`), so any system that applies them every step hits this floor.
**Fix:** skip the floor when `flags & HitFlag.Burn`, or state in `damage.ts` that burns must be applied in ticks of at least a quarter second. Combat and enemies both need to know which.

### 2. A new game inherits the old one's bodies
**Where:** `src/core/ecs.ts:97` (`add`), `src/game/state.ts:30` (`newGame`).
**How to see it:** component arrays belong to the module, not to the `World`. Make a game, give entity 0 `invuln = 50` and `dissolve = 0.9`, then call `newGame` again. The first fighter of the new game is invulnerable, 90% dissolved and still sliding from the last knockback.
**Why it matters:** if `restart()` builds a new game instead of calling `world.reset()`, the second run starts with enemies that can't be hurt. It also leaks between tests in one file.
**Fix:** in `add`, clear the component when the entity did not have it yet: `if (!(this.mask[e]! & c.bit)) c.clear(e);`. It then holds for every future component.

### 3. The lantern loses its character shadows when torches come first
**Where:** `src/engine/lights.ts:148`.
**How to see it:** add eight torches with `CharacterShadows`, then the lantern with `Dynamic | CharacterShadows`, set `dynamicBudget = 6` and stand a body 3 m from the lantern. The lantern's shadow row stays empty. Lights that drop out of the budget also keep the last shadow they had, frozen on the floor.
**Why it matters:** the comment says "the nearest few", but the budget goes to the lowest slot numbers. Torches are placed with the level, so they win over the lantern and spells. The low tier's budget is 1.
**Fix:** always trace the lantern first, then share the rest by distance to the focus, or in turn. When a light loses its place, redraw it once without bodies.

### 4. A dead player keeps dying
**Where:** `src/game/damage.ts:14` and `:36`.
**How to see it:** hit a 30-health player five times for 20. The bus carries five `Hit` and four `Death` events, and the body slides off on the added knockback.
**Why it matters:** effects and sound play the death again on every later hit, and enemies keep landing hits on a body.
**Fix:** return 0 at the top of `damage` when `onPlayer && g.ps.dead`.

### 5. Effects can't tell where a shot or a pickup ended
**Where:** `src/core/events.ts:46` (`ProjectileEnd`) and `:22` (`LootPickup`), with `World.flush`.
**How to see it:** both events name only an entity. The entity is cleared at the end of the same step, before any presenter runs, so `Transform.x[a]` reads 0. The burst appears at the corner of the map.
**Fix:** document `x/y/z` on both events and have combat and loot fill them in. Effects should read the event and never the entity.

### 6. Without a GPU timer, dynamic resolution drops a frame every few seconds for ever
**Where:** `src/engine/drs.ts:38-44`.
**How to see it:** run the class against a simple GPU model (2 ms fixed, the rest by pixels, 18 ms at full scale, 60 Hz). With timings it settles with no late frame after 20 seconds. Without them it climbs until it misses, drops and climbs again: 44 late frames in the next 100 seconds, each 33.3 ms.
**Why it matters:** each one breaks "no frame over 33 ms".
**Fix:** remember the scale that last missed and stay below it for a minute or so, doubling the wait each time it misses again. The overshoot with timings is finding 5 in `docs/QA-BRIEF.md`.

### 7. The "living fighters" grid also returns the dead
**Where:** `src/game/spatial.ts:34`, `src/game/run.ts:22`.
**How to see it:** kill an enemy, step once, call `fighters.near` on the spot. It returns 1.
**Why it matters:** bodies lie for 2 seconds or more. A lance that counts bodies for `pierce`, an enemy that waits for room and a Snuff that picks the weakest will all count corpses. `found` also stops at 256.
**Fix:** skip entities with `Corpse` in `rebuild`, and give the corpse system its own query.

### 8. A nested search overwrites the one in progress
**Where:** `src/game/spatial.ts:10`. Read, not run: nothing on main nests yet.
**Why it matters:** `found` is one shared buffer. A loop over it that calls something which itself calls `near` (a death that bursts, a knockback that checks its neighbours) carries on with the wrong list.
**Fix:** let `near` take the output array, with `found` as the default.

### 9. Smaller things
- `src/engine/lights.ts:26`: light 255 is also the "no light" mark, so that light and every dimmer one in its tile vanish. Set `MAX_LIGHTS` to 255. Reproduced.
- `src/engine/lights.ts:282`: `normalize` of `toLight`, which is zero for a pixel exactly at a light. Rare, but one bad pixel is enough for bloom to spread. Add a tiny constant to one axis. The shader check fails on this line until then.
- `src/engine/lights.ts:98`: opening a gate redraws every light's shadow in one frame. 70 lights took 1.6 ms here against 0.3 ms for a normal frame. Mark only the lights within reach of the gate.
- `src/game/anim.ts:31`: a clip of length 0 turns `Anim.time` into NaN. The asset loader must never write 0 into `clipLength`.
- `src/game/game.ts:65`: `hitStop` "recovers by itself", but nothing on main does that. Whoever writes the loop has to.
- `ASSETS.md` is missing (also in `docs/QA-BRIEF.md`). The asset check fails until it exists.

## The checks

`npm test` runs them with everything else. On main before the merge, two fail on purpose: `ASSETS.md` and the `normalize` in pass 1.

| File in `test/perf` | Fails when |
| --- | --- |
| `longrun.test.mjs` | 10 minutes of a 60-enemy fight allocates more than 16 KB a step (512 bytes for the stand-in fight), holds on to memory, leaks entities, produces a NaN, asks for the clock or `Math.random`, or differs between two runs with the same seed |
| `allocations.test.mjs` | anything that `step()`, `frame()` or an animation loop can reach creates an array, object, function or text |
| `shader.test.mjs` | TSL code divides by, normalizes, or takes a root, power or log of something that may be zero or negative |
| `purity.test.mjs` | `src/core`, `src/game` or `src/world` touches three.js, the page, the clock, `Math.random` or the presentation folders |
| `assets.test.mjs` | downloads, triangles, bones, clips, texture sizes or `ASSETS.md` break `docs/ART.md` |

- Check another worktree without merging it: `CM_ROOT=/path/to/worktree node --test "test/perf/*.test.mjs"`.
- Functions that only a rare event reaches are listed with their reason in `test/perf/reviewed/`.
- Accept a finding with a reason on that line: `// alloc-ok: only when a chest opens` or `// shader-ok: tile count is never zero`.
- Longer run: `LONGRUN_MINUTES=60 npm test`.
- V8 boxes fractions returned from calls it does not inline, so 0 bytes is not reachable. The core measures about 90 bytes a step.
- Until `src/game/systems.ts` exists, the long run uses a stand-in fight on the core only. After that it plays the real systems with a player who never stops attacking. It expects a list of systems exported there, `spawnPlayer(g)` and `spawnEnemy(g, model, x, z, rot, pack, pose, level)`, as `docs/ARCHITECTURE.md` promises.
- The scans read source and can miss things: allocations inside three.js, and calls through a variable. The long run does not cover rendering.
