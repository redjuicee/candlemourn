# The look

Soot, cold slate, black iron, old wax. Light comes from two places: a window (cold, from above) and a candle (warm, from below). Dark things lie on stone in iron frames; **vellum is only for what somebody wrote by hand**. Open `/src/ui/look/sample.html` on the dev server to see every piece.

`style.css` imports `tokens.css` and `frame.css`. The iron and wax are painted once by `forge.ts` (`forgeLook()`, called by `loadPictures()` behind the loading bar) into CSS variables, so a page only uses classes.

| Class | Use |
| --- | --- |
| `lk-page` (`wax`) | a whole page: stone in an iron frame; `wax` pours a candle over the top edge. Keep 4.2rem of padding |
| `lk-title`, `lk-head`, `lk-rule`, `lk-quiet`, `lk-num` | page title; small-caps heading with a line; a divider; an aside; lining figures |
| `lk-btn` (`main`, `small`, `at`) | iron plate; `main` is the one wax tablet; `at` is keyboard choice: an ember at each end, so leave 1.5rem beside a button. `disabled` or `aria-disabled` |
| `lk-tabs` > `lk-tab[aria-selected]` | tabs |
| `lk-cell` `r0` `r1` `r2` `empty` (`at`) | a square for one keepsake. Kept: brass, cut corners and studs. Cherished: brass, wax and fire. Set `width` freely, 5 to 12rem |
| `lk-r0/1/2` | colour for a name; always beside its cell or with the rarity in words |
| `lk-key` | key cap |
| `lk-price` (`poor`) > `lk-penny` | cost |
| `lk-tip` with `h4`, `p`, `.facts` | a slip that explains |
| `lk-well`, `lk-scroll`, `lk-vellum` | sunk area; scrolling area; paper (set by `paper()` in `../paper.ts`) |

Builders in `look.ts`: `button(text, fn, {main, small, key})`, `cell(rarity, content, 'button')`, `price(n, enough)`, `tabs(names, pick)`, `keyCap`, `heading`, `rule`.

Tokens (`tokens.css`): text `--bone --tallow --dim --faint`; light `--gold --ember --moon --better --worse`; type `--t-xs` (1.6rem, the smallest allowed) to `--t-huge`; space `--s1` to `--s6`; time `--quick --calm --ease`. Better and worse also need an arrow or a sign, never the colour alone. Move only `transform` and `opacity`.

A picture of your own: `relief(w, h, k, shape)` in `forge.ts` turns a height and a material for each point into lit metal or wax. Do it at loading, never in play.

Pictures of any state, without the game: `node bench/ui.mjs /tmp/ui fight boss2 "pause@960x540" "chart&real=3" "/src/ui/look/sample.html"` (states and switches are listed in `../sandbox.ts`).
