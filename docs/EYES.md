# Fresh eyes

Somebody looked at the game as if for the first time: what they found, what is mended, what is left. Newest night first.

## The first quarter of an hour (December 24)

**The clock.** Seconds of the game, the middle one of four first nights of an average player (`node test/bot/early.ts`; the number behind the class is what is different about them). Nobody in it stands and looks, so a person takes longer, but the order is the order.

| | Mourner | Ringer | Sexton | Teller | Bidder | Sin-Eater |
| --- | --- | --- | --- | --- | --- | --- |
| First step | 2 | 2 | 2 | 2 | 2 | 2 |
| First blow | 4 | 5 | 4 | 4 | 6 | 4 |
| First sign on the floor | 5 | 5 | 5 | 40 | 6 | 5 |
| First one finished | 6 | 7 | 6 | 6 | 8 | 7 |
| First thing found | 14 | 14 | 17 | 18 | 16 | 18 |
| Fifth one finished | 14 | 19 | 18 | 19 | 20 | 17 |
| First blow that lands on her | 30 | 14 | 30 | 57 | 30 | 29 |
| Second level, and Q | 34 | 40 | 38 | 45 | 38 | 35 |
| Five round her at once | 33 | 36 | 36 | 54 | 37 | 32 |
| Eight round her at once | 55 | 69 | 54 | 88 | 51 | 51 |
| First lamp, and everybody in the hall gets up | 93 | 93 | 94 | 111 | 92 | 88 |
| First kindness | 121 | 152 | 118 | 157 | 135 | 116 |
| Second lamp | 207 | 225 | 215 | 216 | 240 | 208 |

The first door home opens with the first lamp, a few steps beside it. Out once in four nights before the second lamp (Mourner), never for the others. Against the real page with a real mouse (`node bench/firsthour.mjs --nopics`): first step 0.8, first finished 3.6, first find 8.1, the fifth 10.6. Nothing was changed about any of it: it is quick, it grows, and the first thing that surprises (the hall getting up when the lamp takes) comes well before the third minute.

**Found and mended**

- *Nothing ever said what a light on the floor means.* The first one is there after five seconds, and the only line about it came after she had been hit, and only told her which key gets her away. "Where the floor lights up, a blow will land. Step out of it." comes with the first sign near her; being hit does not push it aside, and the key that gets her away is told after it.
- *The first thing found went on without a word*, and the hint after it said "Put something on" when there was nothing in the bag to put on. The first two of the first night say their name, what they give and that they are on already; the hint about the keepsakes waits until something is in the bag.
- *Who fights how could only be read.* Beside the words on the class page is a small picture that moves, five seconds for each of the six (`ui/plays.ts`): blows that feed a lantern, a hum that one peal finishes, a grave they walk into, bees, the big quiet ones, and what the Sin-Eater carries. The line beside it is shorter. With fewer flashes it stands still at the moment that says most.
- *Whoever came back saw what a stranger sees.* The big button says "Go on", and in the place of what the word means stands where they were: "The Ringer, night 3, at the Weir. What you dropped is waiting there." (`ui/left.ts`).
- *On a slow computer the button on the title could not be read*: its lettering is dark, and the plate under it is painted by a worker that may not be done yet. Until then it is plain wax and wood.
- *The two notes at the foot of the opening* stand on dark strips.
- *Company at the long table was never announced*: only whoever walked past the table found out. It has a hint and a lantern. In return the register waits for the third candle, so that the second brings the coats and the table and not three things. All of it in one table: docs/HOME.md, *What comes when, and where it is told*.

**Left**

- A first way home by hand was not walked to the end in the page (it draws too slowly here); `bench/journey.mjs` does it with haste.
- The opening's three lines are cut off by the first of the dead after three to five seconds when somebody walks at once. Whoever stands still hears all of them. Left so on purpose.
- The Teller meets her first sign and her first blow a good deal later than the others, because she keeps away: her first minute is the quietest.

## The night to 24 December

**Found and mended**

- *What each circle does went away just when one had to choose.* The names over the three places of the cards and the well were taken down whenever anything was being said over the picture, and in both something is said after every card and every question. They stay now; only the sign over the thing itself waits, and only where it would stand in those words (`Aside.frame` in `ui/nights/happenings.ts`).
- *Nothing said that one has to stand on a circle.* The first hand and the first question say so now, and the names over the circles have a darker ground.
- *The Round had no happening of its own*, though every other place has one (`OWN`). It has `hat` now: a snowman with nothing on his head and a goose in his hat (docs/NIGHTS.md, 9).
- *The three stones never had a question in the Round*: `RIDDLES` had none for the fifth place, so on those nights there was one thing fewer to find. Four questions, each with its answer on a wall there. A test asks both lists for every place.
- *Trodden snow had steps along its edges.* The rules know squares of 0.4 m, and the picture drew them. Each cell now takes a little from those round it on the way to the graphics card, and crumbs of noise break up the edge (`engine/snow.ts`). It costs nothing on the card.
- *Straight lines in the white fields.* The rim of a square of snow leaned and was shaded by its own bumps. It looks straight up now, in one shade all round (`level` in `engine/kit.ts`).
- *"Take two. The rest go out." could not be read over snow.* It stands on a dark strip of its own.
- *The asked-after page scrolled at 1080p once most were found.* "Left you Winnie Aldous's Other Glove" said the name twice, right under it, and took a line for it. "Left you the Other Glove".
- *The Sin-Eater's own kindnesses had no colour of their own*: the list of class colours on the cards had five names for six classes.
- *The first page of all said "Second coat: 0 of 10 candles"* to somebody who has not lit one lamp. It comes with the first candle put out (`cloth` in `ui/who.ts`).
- *The first talk stood at the foot of a tall empty box.* The lines stand in the middle now, and the box is lower (`.pg-talk .lines`).

**Looked at, and good as it is**

- Pause, settings, keepsakes, the trade, Maud's pot, Ida's cupboard, Bess, the board, the class page, the ledger at 1024x576 and at 1920x1080 with the largest text: nothing cut, nothing outside, no lettering under 10.5 pixels.
- The register's longer pages (the dead, long nights, letters) scroll at every size, and are meant to: up and down turn them. Asked after fits at 1080p with the usual text; at 720p and with the largest text it scrolls.

**Left**

- *Not played through:* without a graphics card the first night runs at about a tenth of its speed here. The title, the opening, the class page and the first fights were seen, with their hints (walk, strike, second skill, step: five in the first fifteen seconds, each when it is wanted). The first lamp, the kindnesses beside it and the first way home were not.
- *The big ones by hand:* the goose is a small thing on a wide yard. If players lose sight of her, a print of webbed feet in the snow behind her would be the way.
- The Round's doors, hats coming off and feathers were not looked at again this night. Its damage was put right before (docs/BALANCE.md, last table).
- The words at the foot of the opening's pages ("Click for the next page") are pale on brown paper: readable, not good.
