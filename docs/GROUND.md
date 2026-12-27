# What stands on what

Shadows where things touch, shut-in corners, and what smooth things mirror. `src/engine/post/gloss.ts` (what surfaces tell), `src/engine/post/ground.ts` (what is made of it), `COAT` in `src/engine/shine.ts`. Medium and high; the low tier has none of it, and one picture less. No graphics card has timed any of it.

**What a surface tells.** The scene draws into two pictures at once: its colour, and four bytes a pixel: which way it looks, relief and all (two bytes), how smooth it is (32 steps) and how much it mirrors (8), how much of its light came from all sides (16) and from the moon or the sun (15). What is left came from lamps. Steps are hidden by dice that fall differently in each picture. Every material tells by itself (`TELLS`, a `mrt` that `Pipeline.render` sets): **a new material needs nothing** but to come from `solid(quality)` or `new LeanMaterial()`, which count whose light is whose, unless it writes its whole `fragmentNode` in the main scene; then it brings its own `pack(...)`, as water does.

**Shares, and not last picture's depth in the light loop.** A shadow has to take away its own light only. Asking the depth in every material, for every lamp, would cost each pixel that is drawn, those covered up later too; three shares cost one byte. So one pass asks once for each pixel seen, and `combine` takes each light away by its share.

**The passes**, all at half the size, each a little different in every picture, so that "over time" (docs/TIME.md) makes the whole of them:

| pass | what | the card is asked, at most |
| --- | --- | --- |
| `ground` | *Shut in*: two slices through the eye, how high the horizon stands to either side (3 or 4 readings each way), weighed by the cosine. *Contact shadows*: 7 or 10 steps towards the key light (0.8 m), and towards the two strongest lamps of the spot (1.05 m), taken from the grid of lamps | 61 readings a pixel, 15 of a full picture |
| `ground blur` | eight neighbours that lie as deep | 9, 2 |
| `mirrored` | one ray for each pixel smoother than 0.74, thrown by its roughness, 10 or 14 steps; what it meets is read from the last finished picture, effects and all | 38, 10 |
| `mirrored over time` | nine rays about, and the pictures before; what is mirrored moves with the camera as something behind the floor | 12, 3 |

- **Shut in** dims what comes from all sides, with the colour that a corner throws back at itself; on the key light a quarter of it, on lamps most of it, because fires here are wide and hang low. How strong: `aoStrength`, by place (`mood.ts`).
- **A ray is stopped** by what lies up to 0.3 to 0.5 m behind the face the camera sees (`thick`): a leg, a robe. What stands far before it hides it from the camera and not from the light.
- **Corn, grass and blossom** are asked for in some of the pictures only (`userData.blades`): their dark foot is painted, and they would lose their gold. What is seen through is left alone.
- **Not on her** from lamps (one of them is her own), nor on what shines by itself, nor on the effects, which come later: no warning is ever darkened.
- **Mirrored light takes the place** of what the surroundings had there (`Around.glimpse` says it again, with the material's own sum `sharesNode`), so nothing gives back more than it gets. Where a ray meets nothing, the surroundings stay.
- **A floor has a coat** (`COAT`, `coated`): wax, varnish, damp, on whatever is smoother than about 0.7. In the light loop a flame stands in it as a drop of light; in `mirrored` it shows up to 0.4 of what stands on it (`coat`), a little finer than it is rough. Pure sums would show four hundredths, which nobody sees. It hangs on `userData.coat` of the floors' materials; field and snow have none.
- **Water and ice** say by the picture's alpha above one how much of what stands about is seen (`mirrored`, by place), and count as glass.
- **When the card is behind** (`post/ladder.ts`): dull things are asked for no reflection and the second lamp has no shadow; then corners are asked with one slice; then neither rays nor contact shadows.

**To look at it**: `__cm.pipeline.ground` has the numbers as uniforms (`coat`, `fine`, `relief`, `near`, `thick`); `bench/views.mjs --js "cm.pipeline.ground.coat.value=0"`.
