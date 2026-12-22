"""Preview pictures: a turnaround and a strip of every clip for each enemy, and a crowd."""
import math
import os
import numpy as np
from PIL import Image, ImageDraw
from enemy_anim import FPS
from enemy_preview import Scene


def turnaround(e, path):
    h, sp = e.height, e.height * (.88 if e.name != 'wickhound' else 1.9)
    ims = []
    for el in (50, 10):
        s = Scene()
        for i, y in enumerate((0, 45, 90, 180, -90)):
            P, N, f = e.pose('idle', 0)
            s.add(e.mesh, P, N, ((i - 2) * sp, 0), y, f, max(1, h / 1.9))
        k = (h * .78 + sp * .5) if el == 50 else h * 1.35
        s.shoot(path, (0, h * .52, 0), sp * 5, (1500, int(1500 * k / (sp * 5))), el)
        ims.append(Image.open(path).copy())
    stack(ims, path)


def stack(ims, path):
    im = Image.new('RGB', (max(i.width for i in ims), sum(i.height for i in ims)))
    y = 0
    for i in ims:
        im.paste(i, (0, y)); y += i.height
    im.save(path)


def strip(e, names, path, yaw=35, cols=9, el=50, w=1600):
    """One row per clip, evenly spaced frames; the contact frame is always among them."""
    big = {'wickhound': 2.0, 'tollman': 1.25}.get(e.name, .95)
    sp, h = e.height * big, e.height
    ims = []
    for n in names:
        c = next(k for k in e.clips if k.name == n)
        last = len(c.L) - 1
        fr = np.linspace(0, last, cols if not c.loop else cols + 1)[:cols]
        if c.contact:
            j = int(np.argmin(np.abs(fr - c.contact * FPS))); fr[j] = c.contact * FPS
        s = Scene()
        for i, f in enumerate(fr):
            f = int(round(f)); x = (i - (cols - 1) / 2) * sp
            P, N, fl = e.pose(c, f)
            s.add(e.mesh, P, N, (x, 0), yaw, fl, max(1, h / 1.9))
        k = h * (1.05 if n in ('attack', 'attack2') and e.name == 'tollman' else .78) + sp * .42
        s.shoot(path, (0, h * (.62 if k > h * 1.4 else .5), 0), sp * cols, (w, int(w * k / (sp * cols))), el, ss=2)
        im = Image.open(path).copy(); d = ImageDraw.Draw(im)
        for i, f in enumerate(fr):
            t = int(round(f)) / FPS
            hit = c.contact and abs(t - c.contact) < .017
            d.text((6 + i * w / cols, 4), f'{n} {t:.2f}' + ('  contact' if hit else ''), fill=(255, 190, 110) if hit else (175, 165, 150))
        ims.append(im)
    stack(ims, path)


def lineup(cast, path, size=(1600, 760)):
    """The five of them side by side, close, from the height of a person."""
    ims = []
    for el in (50, 14):
        s, x = Scene(), -5.0
        for n, w, yaw, clip in (('tallowed_a', 1.3, 24, 'idle'), ('tallowed_b', 1.9, 14, 'idle'), ('tollman', 2.8, -8, 'idle'), ('chandler', 1.7, -20, 'idle'), ('wickhound', 2.2, -62, 'idle')):
            e = cast[n]; x += w / 2
            P, N, f = e.pose(clip, 0)
            s.add(e.mesh, P, N, (x, 0), yaw, f, max(1, e.height / 1.9)); x += w / 2
        s.shoot(path, (-.05, 1.25, 0), 10, size, el, suns=[(-48, 45, (2.4, 1.35, .64)), (150, 30, (.45, .72, 1.4))], amb=(.07, .09, .14))
        ims.append(Image.open(path).copy())
    stack(ims, path)


def crowd(cast, path, n=60, size=(1600, 900), seed=7, width=19.0):
    """What the game's camera sees when it all goes wrong."""
    rng = np.random.default_rng(seed)
    pick = ['tallowed_a'] * 24 + ['tallowed_b'] * 17 + ['wickhound'] * 8 + ['chandler'] * 8 + ['tollman'] * 3
    pick = [p for p in pick if p in cast]
    clips = {'tallowed_a': ['run', 'walk', 'attack', 'attack2', 'idle', 'run'], 'tallowed_b': ['run', 'walk', 'attack', 'idle', 'run'], 'wickhound': ['run', 'circle', 'attack'],
             'chandler': ['attack', 'idle', 'walk'], 'tollman': ['attack', 'walk', 'attack2']}
    rad = {'tallowed_a': .42, 'tallowed_b': .62, 'wickhound': .7, 'chandler': .5, 'tollman': 1.1}
    order = sorted(range(len(pick)), key=lambda i: -rad[pick[i]])
    s, put = Scene(), []
    for i in order:
        k = pick[i]
        lo, hi = {'chandler': (6, 9.5), 'wickhound': (5, 9), 'tollman': (3.2, 6)}.get(k, (1.6, 8.2))
        for _ in range(400):
            a, r = rng.uniform(0, 2 * math.pi), rng.uniform(lo, hi)
            p = np.array([math.sin(a) * r * 1.05, math.cos(a) * r * .85])
            if all(np.linalg.norm(p - q) > rad[k] + rk for q, rk in put):
                break
        put.append((p, rad[k]))
        e, n = cast[k], clips[k][rng.integers(len(clips[k]))]
        c = next(x for x in e.clips if x.name == n)
        P, N, f = e.pose(c, int(rng.integers(len(c.L))))
        yaw = math.degrees(math.atan2(-p[0], -p[1])) + rng.uniform(-14, 14)
        s.add(e.mesh, P, N, p, yaw, f, max(1, e.height / 1.9))
    # the lantern in the middle of it all, and very little else
    s.pts.append((0, 1.6, 0, 2.2, 1.15, .42))
    s.shoot(path, (0, .8, 0), width, size, 50, persp=26, suns=[(-40, 50, (1.75, .98, .46)), (155, 32, (.36, .58, 1.1))], amb=(.07, .09, .14))


def sheets(cast, out):
    os.makedirs(out, exist_ok=True)
    for n, e in cast.items():
        turnaround(e, f'{out}/enemy-{n}-turn.png')
        loops = [c.name for c in e.clips if c.loop]
        rest = [c.name for c in e.clips if not c.loop]
        strip(e, loops, f'{out}/enemy-{n}-loops.png')
        strip(e, rest, f'{out}/enemy-{n}-actions.png', 35)
    if len(cast) == 5:
        lineup(cast, f'{out}/enemy-lineup.png')
        crowd(cast, f'{out}/enemy-crowd.png')
