# Small jobs

Four places on the map of the parish that are not a night: one round piece of ground, two to four minutes, one rule each, and home again. "Small jobs. Paid on the day."

| Job (`JobId`, `?job=`) | Kit and dead of | Opens after | The rule |
| --- | --- | --- | --- |
| The Toll House (1, `toll`) | the Long Field | the abbey's candle | Hold the gate |
| The Quarry (2, `quarry`) | the abbey | the Weir's | Three to carry out |
| The Top Orchard (3, `orchard`) | the Long Field | the Field's | Bring them in |
| The Sea Gate (4, `gate`) | the Weir | the School's lamp | Let the tide out |

`?job=toll` goes straight there, `&round=2` or `3` to a heavier one (with `&still` for pictures). `node test/bot/jobs.ts --job toll` plays them.

## How it hangs together
- **Which one**: `run.job` and `run.round` (1 to 3). The night she left waits in `home.waits` and in the save exactly as it was (`toSave`, `toWork` in `save.ts`; `Save.job` is null or `{ id, round, seed }`, read leniently). `g.commands.toJob(id, round)` goes, `toJob(0)` comes home. Both load the page again.
- **Ground**: `src/world/jobs.ts`, one method each, out of a kit that exists. `dungeon.job` has the middle, the radius and `marks` (their order is written over each method). Whatever can be lit is in `arenaLamps`; `level.arenaLamps[i].lit` lights and darkens it, light and flame and all. There are no lamps, packs, chests or house.
- **Frame**: `src/game/systems/jobs.ts` in `jobSystems` (`systems.ts`). She comes in at level 5 with everything on the bar and chooses three times one of three kindnesses. Then the job runs. When it is over the frame pays, writes the register and shows the last page after `JOBS.after` seconds. Going out ends it; nothing is lost.
- **A job**: `src/game/jobs/<key>.ts` exports a `Job` (`job.ts`): `init`, `enter`, `step`, `goal`, `done`, `score`. `bring()` puts up one of the dead as heavy as the round, `say(g, i)` says a line. Numbers in `data/jobs.ts`, words in `words/jobs.ts`, by JobId.
- **Goal**: the job fills in `level.job.goal`, `n`, `of`, `bar`, and `danger` for a second bar (or -1). `ui/nights/jobs.ts` writes it under the small map.
- **Showing**: `Ev.Job` (`JobNews` in `job.ts`); from `c` = 10 on each job's own.
- **Score**: 0 to 100. `JOBS.well` and `JOBS.very` make two and three stubs of it.
- **Pay**: `JOBS.pennies` by stubs times `JOBS.pay` by round, in full once for each candle put out since the last full pay, else a third; years the same. The first time, the thing named in `data/jobgifts.ts`.
- **Register**: `job.<key>.done`, `.best`, `.stubs` (0 to 9), `.r1` to `.r3` (stubs by round), `.gift`, `.paid`; and `jobs.done`.
