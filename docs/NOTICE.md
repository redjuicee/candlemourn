# The Night of the Notice

*The plan as it was written. What was built, and where it differs, stands at the end.*

Everything in this game happens after one night that nobody can remember. This is that night. It is played once Ida's name has been said, because that is when somebody could remember it, and it is the only place in the game where the player gets weaker from room to room, and is meant to.

## What it is

Eleven years ago a notice went up on the stair: *a whole funeral wanted, for one night*. All six came, on the same evening. None of them came out remembering that they had ever been anybody's.

So: the abbey as it was, warm, every candle lit, bells ringing, names on the niches. **All six together**, whoever is played and the other five beside her, at the height of what they can do. It begins as the grandest evening in the game. Then he takes the first candle from the row, and the forgetting starts, and it takes them one after another, and at last it takes hers: skill by skill, name by name, light by light. Nobody can win it. What can be done is to hold on, and to choose what is not let go of.

About ten minutes. Told again whenever one likes, a little differently each time (who forgets first, which rooms, how far one gets).

## The course

One level, laid once, six rooms in a row out of the abbey's kit in its **whole** state (`gen/notice.ts`): no moon but candlelight, rows and rows of them, banners, swept floors, nothing broken.

1. **The Porch.** Dusk. She comes up the stair and one after another the other five come in, each by a line that says who they are and that none of them has met the others. Nothing to fight. Bells. The six walk in together.
2. **The Pouring Hall.** Monks at work who do not mind her. A nun with a ladle who sees a gap on the shelf and says nothing. Osmer goes along the row, takes one candle, and melts it into another. One figure sits up. Then more. The first fight is a feast: six of them against forty of the slow and bewildered. Bells stop in the middle of it.
3. **The Row of Names.** Every niche has its name in gold. While they fight, the names go out, one by one, from the far end. At the end of the room the first of the five stands still and asks what they came for. Nobody knows. They go and sit down by the wall. **What they could do goes to her** for as long as she can hold on to it: one of five gifts, large.
4. **The Belfry.** The second and the third forget. The dead are heavier now, and she carries more than she ever did.
5. **The Ninth Stair.** Eight steps and a gap. The fourth forgets on it. The fifth stays until the door, says what they would have liked to be asked, and forgets that.
6. **The Keeping.** Osmer with his back to her, busy. He is not the keeper yet, only somebody who will not listen. The candle beats, and with every beat something of hers goes: a gift, a skill (its place on the bar goes dark, and it is said what it was), the numbers under the bars, the map, the names over the heads, in the end the bar itself. Each time she may **hold on to one thing**: whoever is played chooses with a press which of two goes. The dead keep coming; standing in the light of her own lantern slows it. It ends when the last skill has gone, or when she goes out. Then her lantern is the only light in the picture and she walks down eight steps with it, by herself, and out.

The last page: morning, a road, a house with smoke. *You came out at breakfast time and could not have said where you had been. Somebody put a log on.* Then: how long it was held, what was held on to to the last, and who was still beside her when.

## What comes of it

- **What was not let go of.** The skill or gift she held longest stays with her: a small thing that lies in the cupboard afterwards (one of its own for each of the six, `NOTICE_GIFTS`), stronger the longer it was held in the best telling, up to a limit. It is worth going back for.
- The register has a leaf: how long, by class; which of the five were last beside her. Three deeds.
- Each of the five counts as a night together (see COMPANY.md), once per telling and class at most.
- Nothing can be lost by it: no pennies, no keepsakes, no life. She comes with her own level and things, as for the Long Way Home.

## How one gets there

When Ida's sixth evening has been (her name is known) and she is at home, something is pinned to the inside of the door that was not there: the notice. F, or a click: a page with the notice as it was written, two lines by Ida (*Somebody left it on the table. I never liked to move it.*), and **Read it to the end**. After the first time it may be asked for among the small jobs' papers as *The notice, once more*.

## Rules of the telling

- Never a line that says who anybody was to anybody. Nobody says "I am your". See LORE.md, *Never say it*. Osmer does not say her name (he still knows it here: he is just about to stop).
- It is sad, and the first half is funny. The six are tradespeople who are early for a job. They are proud of their work and a little rude about each other's.
- Nothing is said about evil or darkness. He is tired, and he is kind to everybody but the ones in the row.
- Forgetting is quiet. No red, no shaking: things are simply not there any more. A place on the bar gets a clean pale square, as on a wall where a picture hung.

## Who does what

1. `src/world/gen/notice.ts`, the kit in its whole state, light, candles by the hundred (instanced, one draw), names in the niches that can be put out one by one (`names.out(i)`), the Porch at dusk, the way out in the morning. `dungeon.notice`: rooms, doors, spots for the five, for the monks, for him, niches in order.
2. `src/game/notice/` (state `notice`: stage, room, who is still there, what is held, beats, how long), `systems/notice.ts`, `data/notice.ts`; five at her side at once out of `systems/company.ts`; the giving over; the beats of the candle; choosing; the end; saving what came of it; a bot that plays it. Event `Ev.Notice` 73, with `c` for what it is.
3. `src/ui/nights/notice.ts`, `words/notice.ts`, `fx/nights/notice.ts`, sound: the paper on the door, the lines, the bar that forgets, the choice between two, the last page, the leaf in the register, music that loses its voices one after another.

Loaded only when it is played; one night's files stay under 14 MB. `?notice` goes there.

## Built: words, pages, sound, effects

- **Words** `src/game/words/notice.ts`: every list by ClassId, by room or by `Held`; `test/home/notice_words.test.ts` counts them. The nun is not Maud: Maud left the week before, and this one has had the ladle since. Osmer says eight things.
- **Pages** `src/ui/nights/notice.ts` (lines over heads, one at a time; the five at the left edge; two of which one goes; what it was), `noticepage.ts` (the sign on the door, its page, the last page), `src/ui/register/notice.ts`. The bar asks `has` itself (`hud.ts`), and four classes on the root (`no-numbers`, `no-map`, `no-names`, `no-bar`) come from it too, so all of it is back when `notice.on` is false. Of two, the first goes when nobody says anything, and is drawn as going from the start. 1 and 2 are those two while they are held out; 1 pressed again is the draught as always.
- **Sound** `src/audio/kits/notice.ts`: the band is silent that night. The song is whole, nine notes to a line, by six: string (Mourner), bell (Ringer), spade on stone (Sexton), hum (Teller), staff (Bidder), low voice (Sin-Eater). Whoever is next in `TUNE` has the tune when the one who had it forgets. The Keeping has a candle's heart and a lantern, the stair eight notes, and the ninth is heard indoors, with a kettle.
- **Effects** `src/fx/nights/notice.ts`, over the hall's own (`fx/places/hall.ts`).
- **To look at it**: `src/ui/sandbox.html?state=notice-offer` and the others listed in `sandbox.ts`; `node bench/noticepage.mjs <out>` also checks that all of the bar is back; `node bench/noticewalk.mjs <out>` goes through the real thing.

## Built: the ground

- `world/notice.ts` lays it (JobId.Notice, `?notice`), `world/hallnet.ts` says what is on it: rooms, gate `i` out of room `i`, spots, niches in the order they go out, shelves, bells, candles, the way down. The plan lies either way over the diagonal, by the seed.
- `game/notice/hall.ts` says what burns: `hall.light[room]` 1 to 0 (its candles go out one by one, big lights and air sink with them), `hall.out(i)` for a name, `hall.bells`, `hall.beat`, `hall.taken`. Wishes only: `hall.now` is how it looks.
- What is whole is made in code (`fx/places/hallart.ts`, `hall.ts`): no file was added. About 1,100 candles are one draw of wax and one of flames; 64 names are one draw; shelves, niches, banners, coping, carpet, bells, windows and the morning are one each.
- The air is `DUSK_BLUE`, `GOLDEN`, `GONE` and `GREY` in `engine/mood.ts`. The gold is what burns, and the shadows between are nearly neutral: a gold wash over everything was one brown tone. Down each hall fall the windows' last blue (`engine/jobsky.ts`).
- The floor is laid stone by stone (`world/paving_jobs.ts`, `whole`), and polished.
- Pictures: `node bench/hall.mjs <dir> porch,pouring,names,belfry,ninth,keeping,alone,road`.

## Built: the rules

- `game/jobs/notice.ts` in the frame of a small job (JobId 7, `own`: it pays nothing), `game/notice/state.ts` (`notice`, every `NoticeNews`), `game/notice/gifts.ts` (what the five leave), `game/data/notice.ts` (all numbers). Not `systems/notice.ts`.
- **The five** are `five` in `game/along.ts`; `systems/company.ts` takes one after another through the rules of the one who comes along. They hit half as hard again as on a night, get up by themselves after five seconds, and do not strike together with her.
- **Before the Keeping nobody goes out**: somebody has her by the arm. In it, to go out is an end like the other. The room is never stuck: whoever is left after 110 seconds is gone, and the last of the five speaks at the latest after 45.
- **Order of forgetting**: one after the Row of Names, one in the middle of the Belfry and one after it, one after the Ninth Stair, the last at the door of the Keeping. It opens only then, and shuts behind her.
- **The beats**: the first after 14 seconds, then every 12 and a little sooner each time, slower by up to two fifths the fuller her lantern is. Held out are one thing of the page or a gift, and a skill; two skills once there is nothing else. The left button is among the last two, the draught stays. All sixteen things last about three minutes.
- **What comes of it**: `notice.*` in the register; `NOTICE_GIFTS` (data/askedgifts.ts), one coat stronger for every 32 seconds of the best telling, five at the most, and never a second one; `DEEDS_NOTICE`.
- **The switch**: `NOTICE_OPEN` in data/notice.ts, for the paper on the door and the three deeds. `?notice` goes there either way.
- **Weighed** with `node test/bot/notice.ts` (12 evenings each, all six classes): the feast takes 62 seconds, four and a half minutes to the Keeping; careless players hold on for 78 seconds, average ones 114, good ones 151.

## Made whole

- **That it can be read** is said three ways, only while nobody has read it: the paper itself on the inside of the door with a small light (`fx/nights/happenings.ts`), a line a few seconds after it hangs there or she has come in (`NoticeSign`), and its sign once she is near. Afterwards only the paper stays.
- **What stays different** once it has been told: each of the five says something else at the long table, for good (`SINCE` in words/notice.ts). They cannot remember it, and it has not quite gone.
- **A file of its own**: `fx/nights/noticeart.ts` (22 KB) is asked for only when that night is on its way (`fetchJob` in fx/jobs.ts, awaited in main.ts before anything is warmed).
- **With a controller** the cross answers when two are held out: left the left one, right the right one, at one press.
- **Counted** at high (`node bench/noticecount.mjs`): never above 94 draws and 0.5M triangles, with all six and the dead in the feast; nothing is made late from the porch to the road.
- **Hands**: `test/home/notice_hands.test.ts` presses everything at once as all six, first and second ways, with things on that turn a skill. What has gone is not done by any road.
- **There and back** in the real page with its own save: `node bench/noticewhole.mjs <dir> [--nopics]`.
