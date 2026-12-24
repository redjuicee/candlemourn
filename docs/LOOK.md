# The look: painted bodies

A body used to be a smooth mesh with colours in its corners. Now it is sculpted finely (3 to 5 mm), lowered, unwrapped, and carries the fine surface and its materials in textures. Bones and clips stay exactly as they were.

| file | content |
| --- | --- |
| `char/<id>.glb` | skeleton and clips as in docs/ART.md; mesh with `POSITION NORMAL TEXCOORD_0 JOINTS_0 WEIGHTS_0`. **No `COLOR_0`: that is how the game knows that it is painted** |
| `char/<id>_color.ktx2` | rgb colour (sRGB), a occlusion |
| `char/<id>_normal.ktx2` | rgb the normal in bind space, metres' axes, `n * 0.5 + 0.5`; a what glows (head flame, lantern glass, molten wax) |
| `char/<id>_surface.ktx2` | r roughness, g metal, b how thin (wax, cloth that lets light through) |

`src/engine/paint.ts` loads them, `material()` in `src/engine/characters.ts` reads them; normals turn with the bones by three varyings, so there are no tangents and no seams.

`tools/art/hi/hi.py` is the whole way: `sculpt` (a field in metres to a fine mesh), `drape` (Blender's cloth), `thick`, `fuse`, `fewer`, `low` (xatlas), `bake`, `curve`, `bump`, `weights`, `ship`, `look`. `wax.py`: wax that runs down a body and hangs, skulls, hands, ropes. `glb.py`: another body on the old bones. `rigs/<id>.glb`: the old bodies, for their bones, clips and weights. `tallowed_a.py` shows how it all goes together: `sculpt` about 45 s, `bake` 10 s, painting and pictures 40 s; one step at a time by its first argument.

Budgets: a hero 2048 and at most 26k triangles; the common dead 1024 and 6 to 10k; big ones 1024 to 2048 and 14k. All textures of one body under 3 MB of download, 1024 ones under 2.

The Tallowed (`tallowed_a.py`, `tallowed_b.py`; steps `sculpt bake paint poses`, all of them without an argument, 2 to 4 minutes each) share two files. `pour.py`: a `Flow` is a sheet of wax painted flat first, across by height, with its edge, its runs (arches between them, a drop at the end) and its holes; `coat()` gives it thickness on a skin, `shell()` leaves it hanging as a curtain, `rivers()` are the older runs beneath; `wax_paint` and `skin_paint` are their colours, `run()` the steps. `posed.py`: `clay()` draws the fine pieces before anything is baked, `poses()` the finished body in the middle of its clips: weights are judged there and not in the game. What was learnt: at 150 pixels wax must be large calm sheets with a few heavy runs (many thin ones turn to straw or fur); the head is the palest thing, shoulders and back a third darker; a face is only seen if the chin is up (the camera stands 52 degrees above); every limb that swings is a piece of its own with weights along it. The second pail is the first again on the same place of the texture (`twin`).

| | triangles | corners | textures, on the card | download |
| --- | --- | --- | --- | --- |
| `tallowed_a` | 9 143 (was 4 209) | 8 648 | 3 x 1024, about 4 MB (was none) | 3.2 MB |
| `tallowed_b` | 9 823 (was 4 318) | about 9 000 | 3 x 1024, about 4 MB (was none) | 3.1 MB |
