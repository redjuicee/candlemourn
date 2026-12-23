# Candlemourn

*candlemourn (noun): the time one person's candle takes to burn*

An isometric action RPG for the browser. In the valley of Sallow three candles do not go out, and each of the three people who keep them has lost somebody. Go down, light the lamps, find out what they have forgotten, tell them, and put the candle out.

**[Play it here](https://redjuicee.github.io/candlemourn/)**. Nothing to install; it saves in the browser. A computer with a mouse and a graphics card is best.

![The Long Field in the evening](docs/pictures/field.jpg)

- Three places, each with its own dead and somebody who keeps its candle, a school with a lamp that is another matter, and a lane where it has not stopped snowing.
- Six trades: the Mourner, the Ringer, the Sexton, the Teller, the Bidder and the Sin-Eater, with two ways of doing nearly everything they do.
- 66 kindnesses left at the lamps, notices on a board, and a stair that always goes on down.
- An almanack with the same night for everybody, small jobs for the short evenings, and a scale for those who want it harder.
- A house that is open late and wants mending, with four people in it, a cupboard, a shop, a dipping pot and a register. Later on, a dog.

## Keys

Left button walks and strikes, right button, Q, W, E and R are the skills, Space steps, 1 drinks. I keepsakes, K the trade, B the register, M the map, F takes what stands before you, Esc pauses. Every key can be changed in the settings, and there is a press for walking with W A S D.

P puts everything away but the picture and stops the night: drag and wheel move the eye, Enter keeps a PNG, P or Esc goes back.

Or a controller: the left stick walks, the right one points, A strikes, takes, opens and talks, B steps, and it goes over every page.

## Building it

```
npm install
npm run dev      # play from the source
npm run build    # types, then dist/
npm test
```

TypeScript and three.js (WebGPU, with WebGL 2 where there is none), no other library in the page. Every model, picture, sound and note is made by the scripts in `tools/` and `src/audio/`; see [ASSETS.md](ASSETS.md).

Where to read on: [the design](docs/DESIGN.md), [the story](docs/LORE.md), [the longer nights](docs/NIGHTS.md), [the other places](docs/PLACES.md), [how it is built](docs/ARCHITECTURE.md), [speed](docs/PERFORMANCE.md).
