"""The second sheet: what is left on the dishes by the lamps (kind.webp, kind.json).

    python3 tools/art/icons/build_kind.py              render what has no raw render here and no picture in the sheet, then pack
    python3 tools/art/icons/build_kind.py bread dog    render these again, then pack
    python3 tools/art/icons/build_kind.py --all        render everything again, then pack
    python3 tools/art/icons/build_kind.py --pack       only pack
    python3 tools/art/icons/build_kind.py --sheet out.png [names]   a sheet to look at
"""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np

import kind
import lib

PUBLIC = os.path.join(HERE, '..', '..', '..', 'public', 'assets', 'icons')
OUT = os.path.join(HERE, '..', 'out', 'icons', 'kind')
CELL, COLS = 128, 9


def raw(n):
    return os.path.join(OUT, n + '.npy')


def render(n, px=352, samples=28):
    t = time.time()
    lib.reset()
    a = kind.KIND[n]()
    if not isinstance(a, np.ndarray):
        o = a or {}
        lib.light_rig(o.pop('key', 1.0), o.pop('rim', 1.0), o.pop('fill', 1.0))
        a = lib.shoot(px=px, samples=samples, **o)
    np.save(raw(n), a.astype(np.float16))
    print(f'{n} {time.time() - t:.1f}s', flush=True)


def picture(n, size=CELL):
    a = np.load(raw(n)).astype(np.float32)
    return lib.fit(lib.develop(lib.bloom(a, 0.8, 1.0)), a[..., 3], size, size * 0.047)


def pack():
    from PIL import Image
    names, path = list(kind.KIND), os.path.join(PUBLIC, 'kind.webp')
    was, old = {}, None
    if os.path.exists(path):
        was = json.load(open(os.path.join(PUBLIC, 'kind.json')))['kindnesses']
        old = np.asarray(Image.open(path).convert('RGBA'), np.float32) / 255
    rows = -(-len(names) // COLS)
    sheet, cells = np.zeros((rows * CELL, COLS * CELL, 4), np.float32), {}
    for i, n in enumerate(names):
        x, y = i % COLS, i // COLS
        if os.path.exists(raw(n)):
            c = picture(n)
        elif n in was:
            u, v = was[n]
            c = old[v * CELL:(v + 1) * CELL, u * CELL:(u + 1) * CELL]
        else:
            continue
        sheet[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = c
        cells[n] = [x, y]
    lib.to_image(sheet).save(path, quality=88, method=6, alpha_quality=90)
    body = ',\n'.join(f'  "{n}": [{x}, {y}]' for n, (x, y) in cells.items())
    open(os.path.join(PUBLIC, 'kind.json'), 'w').write(f'{{ "image": "kind.webp", "cell": {CELL}, "cols": {COLS}, "rows": {rows}, "kindnesses": {{\n{body}\n}} }}\n')
    print(len(cells), 'of', len(names), os.path.getsize(path) // 1024, 'KB')


def look(out, names):
    from PIL import Image, ImageDraw
    big, cols = 200, 7
    im = Image.new('RGBA', (cols * (big + 60), -(-len(names) // cols) * (big + 22)), (24, 21, 19, 255))
    d = ImageDraw.Draw(im)
    for i, n in enumerate(names):
        x, y = i % cols * (big + 60), i // cols * (big + 22)
        d.rectangle((x + 4, y + 4, x + big, y + big), fill=(22, 18, 16, 255))
        im.alpha_composite(lib.to_image(picture(n, big - 8)), (x + 6, y + 6))
        im.alpha_composite(lib.to_image(picture(n)).resize((48, 48), Image.LANCZOS), (x + big + 6, y + 6))
        d.text((x + 6, y + big + 6), n, fill=(200, 190, 170))
    im.convert('RGB').save(out)


def main():
    os.makedirs(OUT, exist_ok=True)
    args = sys.argv[1:]
    names = [a for a in args if a in kind.KIND]
    if '--sheet' in args:
        look(args[args.index('--sheet') + 1], names or [n for n in kind.KIND if os.path.exists(raw(n))])
        return
    if '--pack' not in args:
        path = os.path.join(PUBLIC, 'kind.json')
        have = json.load(open(path))['kindnesses'] if os.path.exists(path) else {}
        for n in list(kind.KIND) if '--all' in args else names or [n for n in kind.KIND if not os.path.exists(raw(n)) and n not in have]:
            try:
                render(n)
            except Exception as e:  # one that fails does not hold up the rest
                print(n, 'FAILED', repr(e), flush=True)
    pack()


if __name__ == '__main__':
    main()
