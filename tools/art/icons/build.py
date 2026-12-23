"""Makes every interface picture again.

    python3 tools/art/icons/build.py                 render whatever is not in the atlas yet, then pack
    python3 tools/art/icons/build.py daisy_hook ...  render these again, then pack
    python3 tools/art/icons/build.py --all           render everything again, then pack
    python3 tools/art/icons/build.py title           only the lettering (needs shapely), then pack
    python3 tools/art/icons/build.py --pack          only develop and pack

Raw renders are kept in tools/art/out/icons (not in git), so developing and packing take seconds.
A picture with no raw render here is copied from the atlas that is there.
"""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np

import bidder
import eater
import keepsakes
import lib
import marks
import sexton
import skills
import teller
import wearables  # adds the hoods, gloves, boots and brooches to keepsakes.ICONS
import ringer  # adds the Ringer's to both
import finds  # the second two dozen of cherished things and the belongings
import turned  # twelve that turn a skill into another, and three more people's things

# The other classes, each in a file of its own.
CLASSES = [bidder, sexton, eater]
for c in CLASSES:
    skills.SKILLS.update(c.SKILLS)
    keepsakes.ICONS.update(c.KEEPSAKES)
keepsakes.ICONS.update(teller.ICONS); skills.SKILLS.update(teller.SKILLS)
for n in finds.CHERISHED_24 + finds.BELONGINGS_24 + finds.SCHOOL + turned.NAMES:  # last on the sheet, side by side
    keepsakes.ICONS[n] = keepsakes.ICONS.pop(n)
NAMES = [*keepsakes.ICONS, *skills.SKILLS, *wearables.THINGS]
PUBLIC = os.path.join(HERE, '..', '..', '..', 'public', 'assets', 'icons')
CELL, COLS = 128, 8
OUT = os.path.join(HERE, '..', 'out', 'icons')


def render(name, px=448, samples=64):
    t = time.time()
    lib.reset()
    drawn = {k: f for q in (skills, *CLASSES) for k, f in q.SKILLS.items()}
    if name in drawn:
        a = drawn[name]()
    else:
        o = {k: f for q in (keepsakes.ICONS, wearables.THINGS, *(c.KEEPSAKES for c in CLASSES)) for k, f in q.items()}[name]() or {}
        lib.light_rig(o.pop('key', 1.0), o.pop('rim', 1.0), o.pop('fill', 1.0))
        a = lib.shoot(px=px, samples=samples, **o)
    np.save(os.path.join(OUT, name + '.npy'), a.astype(np.float16))
    print(f'{name} {time.time() - t:.1f}s', flush=True)


def render_title():
    import title  # needs shapely, which nothing else does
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
    groups = [('keepsakes', list(keepsakes.ICONS)), ('skills', list(skills.SKILLS)), ('slots', list(marks.MARKS)), ('things', list(wearables.THINGS))]
    total = sum(len(names) for _, names in groups)
    rows = -(-total // COLS)
    sheet = np.zeros((rows * CELL, COLS * CELL, 4), np.float32)
    # What has not been rendered on this machine keeps the picture it has.
    from PIL import Image
    was = json.load(open(os.path.join(PUBLIC, 'atlas.json')))
    old = np.asarray(Image.open(os.path.join(PUBLIC, 'atlas.webp')).convert('RGBA'), np.float32) / 255
    index = {'image': 'atlas.webp', 'cell': CELL, 'cols': COLS, 'rows': rows}
    i = 0
    for g, names in groups:
        index.setdefault(g, {})
        for n in names:
            x, y = i % COLS, i // COLS
            if g == 'slots':
                c = marks.cell(n, CELL)
            elif os.path.exists(os.path.join(OUT, n + '.npy')):
                c = picture(n)
            else:
                u, v = was[g][n]
                c = old[v * CELL:(v + 1) * CELL, u * CELL:(u + 1) * CELL]
            sheet[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = c
            index[g][n] = [x, y]
            i += 1
    lib.to_image(sheet).save(os.path.join(PUBLIC, 'atlas.webp'), quality=90, method=6, alpha_quality=90)
    if os.path.exists(os.path.join(OUT, 'title.npz')):
        import title
        z = np.load(os.path.join(OUT, 'title.npz'))
        im = lib.to_image(title.finish_title(z['a'].astype(np.float32)))
        im.save(os.path.join(PUBLIC, 'title.webp'), quality=92, method=6, alpha_quality=100)
        index['title'] = {'image': 'title.webp', 'size': list(im.size), 'flame': [round(float(v), 4) for v in z['spot']]}
    else:  # not rendered here: the one that is there stays
        index['title'] = was['title']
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
            have = json.load(open(os.path.join(PUBLIC, 'atlas.json')))
            names = [n for n in NAMES if not any(n in have.get(g, {}) for g in ('keepsakes', 'skills', 'things'))]
        for n in names:
            render(n)
        if '--all' in args or 'title' in args:
            render_title()
    pack()
