# Interface pictures

Original pictures for the interface, all made by script: the keepsakes, the skills of the six and Chrism, eight marks for the empty slots, three things of the house (a penny, a bundle, a door), and the title lettering. Nothing is downloaded and nothing is traced.

| File in `public/assets/icons/` | What it is |
| --- | --- |
| `atlas.webp` | 243 pictures on a transparent ground, 8 across and 31 down, 128 x 128 each. New ones go after the old ones, so read the size from `atlas.json` and never write it down elsewhere |
| `atlas.json` | where each one is, by the ids in `src/game/text.ts` |
| `marks.webp`, `marks.json` | the skills, the slot marks and the things out of the same sheet, small enough to be there before the door opens; `python3 tools/art/icons/build_marks.py` after any change to them. Then `smaller.py`, which writes the `marks.avif` the page takes. The interface takes the keepsakes from the large sheet and these from the small one |
| `title.webp` | the word Candlemourn, 1800 pixels wide, on a transparent ground |

`ways.webp` (built by `tools/art/icons/build_ways.py` out of the atlas, in a second, with numpy and pillow only) holds the second way of each skill, docs/CLASSES.md: the same picture in the other colour of its class with a small sign in the corner, 5 across from the right button to R, 6 down by `ClassId`. `wayPicture` in `src/ui/atlas.ts` puts them on the page. Run it again whenever a skill's picture changes.

## Using the atlas

```json
{ "image": "atlas.webp", "cell": 128, "cols": 8, "rows": 12,
  "keepsakes": { "kitchen_snuffer": [0, 0] }, "skills": { "reap": [0, 9] }, "slots": { "snuffer": [0, 10] },
  "things": { "penny": [0, 11] },
  "title": { "image": "title.webp", "size": [1800, 500], "flame": [0.38, 0.29] } }
```

(Shortened. The real numbers are in the file.) Each pair is a column and a row. With the background sized in percent, the same rule works at any size:

```ts
import atlas from '../../public/assets/icons/atlas.json';   // or fetch it with the other assets

/** Call once per element, when it is made or its keepsake changes. Not every frame. */
function setIcon(el: HTMLElement, cell: readonly number[]): void {
  el.style.backgroundImage = `url(${import.meta.env.BASE_URL}assets/icons/${atlas.image})`;
  el.style.backgroundSize = `${atlas.cols * 100}% ${atlas.rows * 100}%`;
  el.style.backgroundPosition = `${(cell[0]! / (atlas.cols - 1)) * 100}% ${(cell[1]! / (atlas.rows - 1)) * 100}%`;
}
setIcon(slot, atlas.keepsakes.kitchen_snuffer);
setIcon(button, atlas.skills.lance);
```

- **Size:** drawn for 48 to 64 CSS pixels, with enough in the file for a screen at double density. Judged at 64 and 48. Below about 32, use the slot marks instead.
- **Ground:** they expect a dark slot. `radial-gradient(#241e1a, #0e0c0b 70%)` is what they were judged on. A light ground makes the glows look dirty.
- **Rarity:** not in the picture. Give it to the border of the slot. Cherished keepsakes have fire somewhere in the picture, apart from the Goose Cloak, which has a beak.
- **Things:** `things.penny` for prices and the purse, `things.bundle` for what she dropped, `things.door` for a way home. All three read down to 24 pixels.
- **Not ready, or not enough Flame:** `filter: grayscale(1) brightness(.45)`. The glow goes grey with the rest.
- **Slot marks** are one flat bone colour (`#d9cfb8`). At `opacity: .25` they sit well in an empty slot. They also work as a CSS mask.
- **Load it before the first screen** (`new Image().decode()` behind the loading bar), so that opening the keepsakes panel never waits.

## Using the title

`<img src="…/title.webp" alt="Candlemourn">`, about 60% of the window's width. It is lit from its own candle, so it wants black behind it. `title.flame` is the middle of the flame as fractions of the width and height, if you want a flicker over it: a small radial gradient in `#ff9a3c` with `mix-blend-mode: screen` is enough.

## The style

- **An object on a table at night.** One warm candle to the upper left, cold blue-grey behind on the right, and nothing else. This is `light_rig` in `lib.py`, and every picture uses it.
- **Whose it was.** The picture shows the line in `text.ts`, not only the name: the egg beside the Kitchen Snuffer, two wedding rings pushed on over the ash handle, one wick out on the Oakes' lamp. The line is quoted beside each function in `keepsakes.py`.
- **Materials:** bone wax, black iron, old brass, undyed wool. Colour only from flame, or from something that has to be a colour to be itself.
- **Skills are fire,** because they are things you do. Chrism is the one with no fire in it, only oil, so the heal can be found in a hurry.
- **Lettering:** strokes of a broad nib held at 30 degrees, drawn in `title.py`, no font. The L is the candle, and the snuffer is already on its way.

## Making them again

Needs Python 3.13 with `bpy` 5.3.1, `numpy`, `scipy` and `pillow`; the lettering also needs `scikit-image` and `shapely`. No graphics card.

```
python3 tools/art/icons/build.py --all            # everything, about six minutes on four idle cores
python3 tools/art/icons/build.py daisy_hook reap  # just these, then pack
python3 tools/art/icons/build.py --pack           # develop and pack again without rendering
python3 tools/art/icons/sheet.py /tmp/sheet.png   # look at them, large and at 64 and 48 pixels
node tools/art/icons/check.mjs                    # every id has a picture
```

| File | Holds |
| --- | --- |
| `lib.py` | materials, modelling helpers, light, camera, and turning a render into a picture |
| `keepsakes.py`, `wearables.py`, `skills.py`, `marks.py`, `title.py` | the pictures: snuffers to rings, hoods to brooches with the things of the house, skills, slot marks, lettering |
| `finds.py` | the second two dozen of cherished things, and the belongings. `@of('voss')` puts their owner's token in the corner: Hanne Voss the moon, Enoch Wroe the news, Una Slate a pod of beans, Addy Thorpe a hot bowl, Old Fen Tasker an early sun, Ivy Pellow a good plate, Sim Tallis the boat with its lamp |
| `turned.py` | twelve that turn a skill into another, and the things of Noah Lisle (a post to wait at), Tansy Rook (a latchkey) and Old Esther Quay (eleven strokes on a wall) |
| `sheet.py`, `show.py` | contact sheets: raw renders for the maker, packed and named for everyone else |
| `build.py` | renders into `tools/art/out/icons` (not in git), then writes `public/assets/icons` |

**A picture that was not rendered on this machine** is copied from the atlas that is there, so adding one never needs the others. The size limit in `check.mjs` covers everything in the folder.

**A beloved thing** has no picture of its own but a string of thirty small lights round it, drawn by `lights()` in `src/ui/atlas.ts`: one is lit for each hundred it remembers.

**A new keepsake:** add a function named after its id to `keepsakes.py` or `wearables.py`, run `build.py <id>`, look at the sheet, run `check.mjs`. Fit the object in -1 to 1. The crop is automatic.
