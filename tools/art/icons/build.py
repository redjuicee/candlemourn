"""Makes every interface picture again.

    python3 tools/art/icons/build.py                 render whatever is missing, then pack
    python3 tools/art/icons/build.py daisy_hook ...  render these again, then pack
    python3 tools/art/icons/build.py --all           render everything again, then pack
    python3 tools/art/icons/build.py --pack          only develop and pack

Raw renders are kept in tools/art/out/icons (not in git), so developing and packing take seconds.
"""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np

import keepsakes
import lib
import marks
import skills
import title

NAMES = [*keepsakes.ICONS, *skills.SKILLS]
PUBLIC = os.path.join(HERE, '..', '..', '..', 'public', 'assets', 'icons')
CELL, COLS = 128, 8
OUT = os.path.join(HERE, '..', 'out', 'icons')


def render(name, px=448, samples=64):
    t = time.time()
    lib.reset()
    if name in skills.SKILLS:
        a = skills.SKILLS[name]()
    else:
        o = keepsakes.ICONS[name]() or {}
        lib.light_rig(o.pop('key', 1.0), o.pop('rim', 1.0), o.pop('fill', 1.0))
        a = lib.shoot(px=px, samples=samples, **o)
    np.save(os.path.join(OUT, name + '.npy'), a.astype(np.float16))
    print(f'{name} {time.time() - t:.1f}s', flush=True)


def render_title():
    t = time.time()
    a, spot = title.build(px=1800, samples=64)
    np.savez(os.path.join(OUT, 'title.npz'), a=a.astype(np.float16), spot=spot)
    print(f'title {time.time() - t:.1f}s', flush=True)


def picture(name, size=CELL):
    a = np.load(os.path.join(OUT, name + '.npy')).astype(np.float32)
    return lib.fit(lib.develop(lib.bloom(a, 0.8, 1.0)), a[..., 3], size, size * 0.047)


def pack():
    """Every picture into one atlas, with an index keyed by the ids in src/game/text.ts."""
    os.makedirs(PUBLIC, exist_ok=True)
    groups = {'keepsakes': list(keepsakes.ICONS), 'skills': list(skills.SKILLS), 'slots': list(marks.MARKS)}
    total = sum(map(len, groups.values()))
    rows = -(-total // COLS)
    sheet = np.zeros((rows * CELL, COLS * CELL, 4), np.float32)
    index = {'image': 'atlas.webp', 'cell': CELL, 'cols': COLS, 'rows': rows}
    i = 0
    for g, names in groups.items():
        index[g] = {}
        for n in names:
            x, y = i % COLS, i // COLS
            sheet[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = marks.cell(n, CELL) if g == 'slots' else picture(n)
            index[g][n] = [x, y]
            i += 1
    lib.to_image(sheet).save(os.path.join(PUBLIC, 'atlas.webp'), quality=92, method=6, alpha_quality=100)
    z = np.load(os.path.join(OUT, 'title.npz'))
    im = lib.to_image(title.finish_title(z['a'].astype(np.float32)))
    im.save(os.path.join(PUBLIC, 'title.webp'), quality=92, method=6, alpha_quality=100)
    index['title'] = {'image': 'title.webp', 'size': list(im.size), 'flame': [round(float(v), 4) for v in z['spot']]}
    text = json.dumps(index, indent=1)
    import re
    text = re.sub(r'\[\s+([\d.]+),\s+([\d.]+)\s+\]', r'[\1, \2]', text)
    open(os.path.join(PUBLIC, 'atlas.json'), 'w').write(text + '\n')
    for f in sorted(os.listdir(PUBLIC)):
        print(f, os.path.getsize(os.path.join(PUBLIC, f)) // 1024, 'KB')


def names_ready():
    return [n for n in NAMES if os.path.exists(os.path.join(OUT, n + '.npy'))]


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    args = sys.argv[1:]
    names = [a for a in args if not a.startswith('--') and a != 'title']
    if '--pack' not in args:
        if '--all' in args:
            names = NAMES
        elif not names and 'title' not in args:
            names = [n for n in NAMES if not os.path.exists(os.path.join(OUT, n + '.npy'))]
        for n in names:
            render(n)
        if '--all' in args or 'title' in args or not os.path.exists(os.path.join(OUT, 'title.npz')):
            render_title()
    pack()
