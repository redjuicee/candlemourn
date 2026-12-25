"""Builds the dungeon kit and packs it: python3 tools/art/kit.py [piece ...]

All pieces by default; with names (or patterns), only those are rebuilt into tools/art/out for looking at.
With --pack beside names, the rest comes from the last full run and the file is written too.
With --weir all of this speaks of the Weir's own pieces, kit_weir.glb; with --field of the Long Field's, kit_field.glb;
with --school of the Ferry School's, kit_school.glb; with --snow of the Round's, kit_snow.glb; with --abbey of what the abbey's own nights add, kit_abbey.glb; with --mended of what is bought for the Late House, kit_mended.glb.
Set-up: pip install bpy==5.3.1 numpy scipy Pillow. The same input always gives the same file."""
import fnmatch
import os
import pickle
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mesh  # noqa: E402
from kit_stone import STONE  # noqa: E402
try:
    from kit_props import PROPS  # noqa: E402
except ImportError:
    PROPS = []

from kit_abbey import ABBEY, ABBEY_LIMIT  # noqa: E402
from kit_house import HOUSE, HOUSE_LIMIT  # noqa: E402
from kit_mended import BROKEN, BROKEN_LIMIT, MENDED, MENDED_LIMIT  # noqa: E402
from kit_field import FIELD, FIELD_LIMIT  # noqa: E402
from kit_school import SCHOOL, SCHOOL_LIMIT  # noqa: E402
from kit_snow import SNOW, SNOW_LIMIT  # noqa: E402
from kit_weir import WEIR, WEIR_LIMIT  # noqa: E402
from kit_yard import YARD, candelabrum  # noqa: E402
PROPS = [candelabrum if m.__name__ == 'candelabrum' else m for m in PROPS]

OUT = os.path.join(HERE, 'out')
DST = os.path.join(HERE, '..', '..', 'public', 'assets', 'kit.glb')
LIMIT = dict(floor_a=120, floor_b=120, floor_c=120, floor_grate=200, wall_a=700, wall_b=700, wall_c=700, wall_low=400, wall_arch=900, wall_niches=1200,
             corner=400, corner_low=400, pillar=1200, pillar_broken=900, arch=1200, gate=600, stairs=400, brazier=500, vigil_lamp=1500, candles_a=300,
             candles_b=300, candles_c=300, candelabrum=2000, wall_torch=300, sarcophagus=900, sarcophagus_open=900, mould_rack=900, vat=700, bell_fallen=900,
             bench=300, lectern=300, table=300, rubble_a=400, rubble_b=400, chain=300, drip_a=300, drip_b=300, chest=600, chest_open=600, shoes=200,
             great_candle=5000, banner=200, bones=300, crate=300, barrel=300, **HOUSE_LIMIT, **BROKEN_LIMIT)


def main():
    global LIMIT, DST
    os.makedirs(OUT, exist_ok=True)
    weir, field, school, mended, snow, abbey = ('--' + k in sys.argv for k in ('weir', 'field', 'school', 'mended', 'snow', 'abbey'))
    if '--yard' in sys.argv:                                 # the two iron ones that stand in every place but the abbey, for tools/yard_kit.mjs
        raw = f'{OUT}/kit_yard_raw.glb'
        mesh.write_glb(raw, [m().finish() for m in YARD])
        return subprocess.run(['node', os.path.join(HERE, '..', 'pack.mjs'), raw, f'{OUT}/kit_yard.glb', '--kit'], check=True)
    want = [a for a in sys.argv[1:] if a not in ('--weir', '--field', '--school', '--mended', '--snow', '--abbey')]
    file = 'kit_weir' if weir else 'kit_field' if field else 'kit_school' if school else 'kit_mended' if mended else 'kit_snow' if snow else 'kit_abbey' if abbey else 'kit'
    if weir or field or school or mended or snow or abbey:
        LIMIT, DST = WEIR_LIMIT if weir else FIELD_LIMIT if field else SCHOOL_LIMIT if school else SNOW_LIMIT if snow else ABBEY_LIMIT if abbey else MENDED_LIMIT, DST.replace('kit.glb', f'{file}.glb')
    cache = f'{OUT}/{file}.pkl'
    have = {m['name']: m for m in pickle.load(open(cache, 'rb'))} if want and os.path.exists(cache) else {}
    built = {}
    for make in WEIR if weir else FIELD if field else SCHOOL if school else MENDED if mended else SNOW if snow else ABBEY if abbey else STONE + PROPS + HOUSE + BROKEN:
        t = time.time()
        if want and make.__name__ in have and not any(fnmatch.fnmatch(make.__name__, w) for w in want):
            built[make.__name__] = have[make.__name__]
            continue
        p = make() if not want else None
        if p is None:
            p = make()
            if not any(p.name == w or w.endswith('*') and p.name.startswith(w[:-1]) for w in want):
                if p.name in have:
                    built[p.name] = have[p.name]
                continue
        m = p.finish()
        built[p.name] = m
        lo, hi = m['pos'].min(0), m['pos'].max(0)
        n = len(m['idx'])
        warn = '  OVER' if n > LIMIT[p.name] else ''
        print(f"{p.name:17s} {n:5d}/{LIMIT[p.name]:4d} tris {len(m['pos']):5d} verts  x {lo[0]:.2f}..{hi[0]:.2f}  y {lo[1]:.2f}..{hi[1]:.2f}  z {lo[2]:.2f}..{hi[2]:.2f}"
              f"  ao {m['col'][:, 0].mean():.2f}  {len(p.flames)} flames  {time.time() - t:.1f}s{warn}", flush=True)
    done = list(built.values())
    pickle.dump(done, open(cache, 'wb'))
    if not want or '--pack' in want:
        missing = set(LIMIT) - set(built)
        if missing:
            print('missing:', *sorted(missing))
        raw = f'{OUT}/{file}_raw.glb'
        mesh.write_glb(raw, done)
        subprocess.run(['node', os.path.join(HERE, '..', 'pack.mjs'), raw, os.path.abspath(DST), '--kit'], check=True)


if __name__ == '__main__':
    main()
