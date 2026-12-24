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

## Larger bodies: what chandler.py and tollman.py added

| file | content |
| --- | --- |
| `body.py` | strands of wax, sheets of cloth, `split` (a cloth's lining becomes a piece of its own with little room in the texture), colours by number, and the row of steps every body goes through: `sculpt [piece,...]`, `grey`, `bake`, `paint`, `film`, `all` |
| `charts.py` | our own unwrap: patches that grow over smoothed normals, opened by Blender, packed by outline. On the Chandler: 260 islands instead of about 1000, 58% of the square used instead of 23 to 34%. `TIGHT=1` packs well (about 40 s), without it xatlas packs (about 46%) |
| `pose.py` | a body in its clips as a sheet of pictures, without the game, in 15 to 40 s: the quickest way to see cloth tear or a hand go through a sleeve |
| `bench/portrait.mjs` | bodies alone in the hall's own light, from three sides |

- Every piece is kept in `/tmp/hi_<name>/`, so one can be sculpted again alone. Triangles per piece: `SHARE` in chandler.py, the `Piece(...)` lines in tollman.py (sculpt that piece again after a change).
- Weights are functions of place (`w_robe`, `w_arm`, `chain`), not the nearest old skin: nothing tears where limbs lie close together.
- `Piece`s whose cloth comes from a sheet need `<piece>_sheet.npz` beside them: `split` and the trims read it.
- What did not work: Blender's cloth for a stiff apron over deep folds (it falls through; a height field over the crests is better and takes a second), xatlas on lumpy wax, wax as pale as the noise allows (at 150 pixels it turns into zebra stripes: few heavy runs, dark cloth between them).
