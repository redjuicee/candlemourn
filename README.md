# Candlemourn

*candlemourn (noun): the time one person's candle takes to burn*

An isometric action RPG for the browser. In the valley of Sallow three candles do not go out, and each of the three people who keep them has lost somebody. Go down, light the lamps, find out what they have forgotten, tell them, and put the candle out.

**[Play it here](https://redjuicee.github.io/candlemourn/)**. Nothing to install; it saves in the browser. A computer with a mouse and a graphics card is best.

![The Long Field in the evening](docs/pictures/field.jpg)

| | |
| --- | --- |
| ![The abbey](docs/pictures/abbey.jpg) | ![The Weir, with company](docs/pictures/weir.jpg) |
| ![The Ferry School](docs/pictures/school.jpg) | ![The Round, where it snows](docs/pictures/snow.jpg) |

- Five places, each with its own dead and somebody who keeps a light in it: an abbey, a weir, a field at harvest, a school with a lamp, and a lane where it has not stopped snowing.
- Six trades: the Mourner, the Ringer, the Sexton, the Teller, the Bidder and the Sin-Eater, with two ways of doing nearly everything they do. Whoever isn't out can come along.
- 72 kindnesses left at the lamps, notices on a board, fifteen of the dead whom somebody asks after, and a stair that always goes on down.
- An almanack with the same night for everybody, six small jobs, the longest of them a road with somebody walking behind you, and a scale for those who want it harder.
- A house that is open late and wants mending, with four people in it, a cupboard, a shop, a dipping pot and a register. Later on, a dog. Later still, a notice on the inside of the door.

![The Late House](docs/pictures/house.jpg)

## Keys

Left button walks and strikes, right button, Q, W, E and R are the skills, Space steps, 1 drinks. I keepsakes, K the trade, B the register, M the map, F takes what stands before you, P is for pictures, Esc pauses. Any but Esc can be changed in the settings, and one press there makes W A S D walk.

P puts everything away but the picture: drag and wheel move the eye, Enter keeps it as a file, P or Esc goes back.

Or a controller: the left stick walks, the right one points, A strikes, takes, opens and talks, B steps, and it goes over every page.

## Building it

```
npm install
npm run dev      # play from the source
npm run build    # types, then dist/
npm test
```

TypeScript and three.js (WebGPU, with WebGL 2 where there is none), no other library in the page. Every model, picture, sound and note is made by the scripts in `tools/` and `src/audio/`; see [ASSETS.md](ASSETS.md).

Where to read on: [the design](docs/DESIGN.md), [the story](docs/LORE.md), [the longer nights](docs/NIGHTS.md), [the other places](docs/PLACES.md), [the house](docs/HOME.md), [the small jobs](docs/JOBS.md), [how it is built](docs/ARCHITECTURE.md), [how a picture is made](docs/RENDERING.md), [speed](docs/PERFORMANCE.md).
