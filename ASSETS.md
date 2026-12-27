# Assets and licences

Everything you see and hear in Candlemourn was made for this project. The art comes out of the scripts named below, the sound is calculated when the game loads, and no model, texture, sound or font was downloaded.

## Original work, made for this project

| File | Made by |
| --- | --- |
| `public/assets/kit.glb` | `tools/art/kit.py` with `kit_stone.py`, `kit_props.py` and `kit_house.py` (Blender as a Python module) |
| the newer furniture of the Late House in `kit.glb` and `kit_mended.glb` | `tools/art/kit_home.py`, put there by `tools/home_kit.mjs` |
| `public/assets/tex/albedo.ktx2`, `normal.ktx2`, `orm.ktx2` | `tools/art/textures.py` (numpy), encoded with Basis Universal |
| `public/assets/fx/floor.ktx2`, `marks.ktx2`, `strand.ktx2`, `fire.ktx2` | `tools/art/fx.py` and `tools/art/fx_fire.py` (numpy, scipy: the fire is a fluid worked out by the script), encoded with Basis Universal |
| `public/assets/kit_abbey.glb` | `tools/art/kit.py --abbey` with `kit_abbey.py` |
| `public/assets/tex/abbey_albedo.ktx2`, `abbey_normal.ktx2`, `abbey_orm.ktx2` | `tools/art/textures.py --abbey` |
| `public/assets/tex/*_fine.ktx2` | the finest level of those, cut off by `tools/splitktx.mjs` |
| `public/assets/around/*.bin` | `tools/around/take.mjs` and `bake.mjs`: pictures of the game itself, all round, with a sky of our own over them |
| `public/assets/kit_weir.glb` | `tools/art/kit.py --weir` with `kit_weir.py` |
| `public/assets/kit_field.glb` | `tools/art/kit.py --field` with `kit_field.py` |
| `public/assets/tex/weir_albedo.ktx2`, `weir_normal.ktx2`, `weir_orm.ktx2`, `field_albedo.ktx2`, `field_normal.ktx2`, `field_orm.ktx2` | `tools/art/textures.py --weir` and `--field` |
| `public/assets/char/mourner.glb` | `tools/art/mourner.py` |
| `public/assets/char/osmer.glb` | `tools/art/osmer.py` |
| `public/assets/char/tallowed_a.glb`, `tallowed_b.glb`, `wickhound.glb`, `chandler.glb`, `tollman.glb` | `tools/art/enemies.py` |
| `public/assets/char/drowned.glb`, `eelwife.glb`, `lockman.glb`, `hester.glb` | `tools/art/weirfolk.py` |
| `public/assets/char/gleaner.glb`, `crowman.glb`, `mower.glb`, `harvey.glb` | `tools/art/fieldfolk.py` |
| `public/assets/char/neighbour.glb`, `lamplighter.glb`, `coalman.glb`, `goose.glb`, `perrin.glb` | `tools/art/snowfolk.py` |
| `public/assets/char/ringer.glb`, `sexton.glb`, `teller.glb`, `bidder.glb` | `tools/art/heroes.py` |
| `public/assets/char/guest.glb`, `horse.glb`, `headstone.glb`, `skep.glb`, `bell_frame.glb`, `grave.glb` | `tools/art/company.py` |
| `public/assets/char/ida.glb`, `bess.glb`, `tobit.glb`, `maud.glb` and their `_color`, `_normal` and `_surface.ktx2` | `tools/art/hi/ida.py`, `bess.py`, `tobit.py`, `maud.py` over `homefolk.py` (Blender, numpy), on the bones and films of `tools/art/people.py` |
| `public/assets/icons/who_*.webp` | `tools/art/portraits.py` |
| `public/assets/icons/*` | `tools/art/icons/` |
| all sound and music | `src/audio/`, synthesised in the browser |

## Third-party files that ship with the game

| File | What it is | Licence |
| --- | --- | --- |
| `public/basis/basis_transcoder.js`, `basis_transcoder.wasm` | Basis Universal transcoder by Binomial LLC, unchanged, from the three.js 0.188.0 package | Apache 2.0, text in `public/basis/LICENSE-Apache-2.0.txt` |

Code dependencies in the build: three.js 0.188.0, MIT licence, copyright three.js authors; the simplifier of meshoptimizer 1.3.0, MIT licence, copyright Arseny Kapoulkine.
