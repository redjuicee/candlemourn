# The Long Way Home

*The plan as it was written. What was built, and where it differs, is in docs/JOBS.md.*

The sixth on the map of the parish, and the longest: twelve to twenty minutes, never twice the same. It is asked for once **three lights** are out.

## What it is

When the lights go out the finished go out too, and that is that. But some do not like to go by themselves. They stand at the Late House's back door of an evening with their hats in their hands, and Ida says: *Walk them up, would you. It's only the one road. It's only that it is long.*

So you walk them home. **Nine stretches of road**, one after another, and at the end of each a finger post with **two arms** (at the third and sixth: three). You read them and choose. Behind you comes whoever wants to be walked. They hold a lantern each. They are no use in a fight, and each of them **gives you something for as long as their light burns**. When one is hit it goes out: they sit down by the road and are fetched tomorrow (they say something kind about it). How many are still behind you at the last gate is what the evening was worth.

So everything you own on this road walks behind you, and can be lost. That is the game: do you take the arm that says *shorter, and somebody on it*, or the one that says *round by the mill, quiet, nothing to be had*?

## The road

- One ground, made once, in one place's kit (any place whose light is out; by the seed), night, no lamps of its own. The rounds are the places' own dead; from the fourth stretch on somebody from elsewhere turns up.
- A **stretch** is one room of 16 to 22 m with a way in and its gates out. The gates open when what is there is done. The ones not chosen stay shut. Nothing is loaded in between: the road is laid as a net (1, 2, 2, 3, 2, 2, 3, 2, 1 rooms side by side), and only the chosen room wakes.
- Kinds, on the arms of the post as a word and a mark, so that one always knows what one chooses:

| Arm | Word | What waits |
| --- | --- | --- |
| Somebody on the road | *in the way* | a fight; pays pennies |
| Somebody well remembered | *one with a name* | a strong one with a trait and company; pays a find |
| A light by the wall | *wants walking* | a small fight, then somebody joins you |
| A bench | *sit a minute* | no fight: rest (a third of your life), or put one of them right again (their light), not both |
| The cart | *Tobit, with the cart* | three things for tonight's pennies |
| The narrow place | *hold on to each other* | a walk of forty seconds with things going across (rolling barrels, a flock, a tide: one of three by the place): no fight, all of them behind you must come through |
| Nobody knows | *not on the map* | one of the others, or one of four small scenes of its own, for better or worse |

- The **last gate** is a keeper's place without the keeper: whoever is worst that night, one of three: *the ones who were never asked for* (a crowd that wants to come too: when they are beaten they do), *the dog that thinks it is guarding you*, *the wind* (puts lights out one by one; keep walking). Two minutes, different each time.
- After it a hill, a gate, windows. They go in one by one and each says a line.

## Who walks behind you

Twelve of them, met by chance; at most **five** at once. Each has a face, a line, a small body (the Guest's, with a hat, shawl, basket or child's cap), a light of its own colour and **one gift that changes how you play**, stronger if it is the second of its kind of work (three kinds: hearth, field, water; two of a kind and three of a kind do something more, said on their slip). First numbers:

1. a baker, *still warm*: standing still for a second heals a little. 2. a boy with a drum: every eighth blow is a heavy one. 3. two sisters who finish each other's sentences: what you throw flies twice. 4. a ferryman: your step goes a third further. 5. a woman with bees: whoever is near you is stung. 6. a knocker-up with a long stick: the first blow on anybody counts double. 7. a midwife: once on this road she gets you up again. 8. a man who carries everything: finds and pennies come to you, a fourth more. 9. a choir of one: skills come back a tenth sooner for each light behind you. 10. a lamp boy: a light that went out comes back by itself after two stretches. 11. somebody who was a very bad poacher: nobody notices you until you are close. 12. *nobody knows who that is*: a gift that changes at every post.

They walk in a line in her steps (cheap: a ring of her last places), stand by the wall in a fight and are gone for only by strays: a blow must really reach them. They duck once by themselves. No body for her to be stuck on.

## Rounds, pay, saving

- Rounds I to III like the other jobs, then **further**: every time it is walked to the end with somebody still behind you, the next may be begun a step further (*the road, 4th time*), a little heavier, one more to walk. The furthest stands in the register.
- She comes as she is, not as at the Toll House: her own things and level, all skills, no drinks but three. Kindnesses are not offered: those behind her are that.
- Closing the page keeps the road at the last post (seed, stretch, who is behind her with their lights, life, pennies).
- Pay by stubs and by how many got home; each of the twelve who got home for the first time gives a small thing (a deed, a line in the register: *walked home*); all twelve: a find of their own.

## Words

Plain, dry, tender, a little out of breath. *Mind the root.* / *Is it far? It was never far. It was only that you had to go.* / *You go on. I shall sit here. Somebody always comes.* No joke at their expense.

## Who does what

1. `src/world/longway.ts` (the net of rooms out of every place's generator parts), arms, gates, the narrow place, what it looks like. 2. `src/game/jobs/longway.ts`, `data/longway.ts`: stretches, choosing, those behind her, gifts, the last gate, saving, bot. 3. `src/ui/nights/longway.ts`, `words/longway.ts`, `fx/longway.ts`, sound: posts, slips, the line of faces, the end, the register. `JobId.Home` 6, key `home`, events from `Ev.Job` with `c` from 60 on.

## Shown, said, heard

- `ui/nights/longway.ts` (`LongRoad`): the arms over their gates (pressed, or 1, 2, 3, which at a post are the arms' and not the flask's; none lies over another or over the small map, and a gate out of the picture has its arm at the edge), five faces down the left edge, the drawn road under the small map, one line at a time over whoever says it, the bench and the cart as a paper over the candle (1 to 6, and *Go on* puts it away). It reads `road` and calls `chooseArm`, `atBench`, `buy`, nothing else.
- Who says what: `ui/nights/longsay.ts`. Nothing twice in one road. When a light goes out its own line comes first, then one of somebody else's. Lines are `WALKERS` in `words/longway.ts`, at most 72 letters.
- Faces, marks and the little road: `ui/nights/longmarks.ts`. Bodies: `fx/places/walkerart.ts`. Colours of the lanterns stand in both, by walker.
- The last page: `ui/nights/walked.ts` (who got there). The register: `ui/register/walked.ts`, there once she has been on the road.
- The hum: `audio/kits/longway.ts`, `ROUND`: five lines of eight notes over the same chords. The first of them behind her begins, each other sings the line before; whoever's light is out is missed. It stops for a fight.
- Pictures without the game: `src/ui/sandbox.html?state=road` (`arms=`, `who=`, `out=`, `says=`, `waits=`), `road-bench`, `road-cart`, `road-over`, `jobs`, `register&leaf=walked`.
