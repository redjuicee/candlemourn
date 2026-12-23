"""Twelve that turn a skill into something else, two for each class, and the things of three people who ask for a way of playing (docs/NIGHTS.md, 7).
As in finds.py: the comment is the line it has to show; what is cherished has a little fire about it, and what was somebody's has their token."""
import finds
from bidder import hat as tall_hat
from finds import apron, enamel, of, rope, rose
from keepsakes import RX, bail, band, buttons, cage, coat, keepsake, pin, roof
from lib import *
from ringer import bell_metal, big_bell
from teller import bee, honey, skep
from wearables import boot, bow, cowl, edge, fastener, glove, laces, mitten, pair, seams

plain_token = finds.token


def token(who, pitch=12.0, x=0.72, z=-0.72, r=0.34):
    """Noah Lisle a post to wait at, Tansy Rook a latchkey, Old Esther Quay eleven strokes on a wall."""
    face = {'lisle': (0.42, 0.26, 0.06), 'rook': (0.05, 0.2, 0.24), 'quay': (0.24, 0.06, 0.2)}.get(who)
    if face is None:
        return plain_token(who, pitch, x, z, r)
    xf = R(-pitch, 'X') @ T(x, -1.5, z) @ S(r)
    pale = enamel('pale', (0.9, 0.8, 0.58), 0.35)
    lathe([(0.001, -0.06), (0.98, -0.06), (0.98, 0.06), (0.001, 0.06)], enamel(who, face), xf=xf @ R(90, 'X'), sharp=30)
    ring(0.97, 0.115, brass(), xf=xf @ R(90, 'X'), n=60)
    q = xf @ T(0, -0.1, 0)
    if who == 'lisle':
        box(0.13, 0.06, 1.25, pale, xf=q @ T(-0.05, 0, -0.06), bevel=0.02)
        plate([(-0.5, 0.13), (0.4, 0.13), (0.62, 0), (0.4, -0.13), (-0.5, -0.13)], 0.08, pale, xf=q @ T(0, -0.02, 0.3), bevel=0.02)
    elif who == 'rook':
        ring(0.24, 0.09, pale, xf=q @ T(-0.3, 0, 0.3) @ R(90, 'X'), n=30)
        tube([(-0.12, 0, 0.12), (0.46, 0, -0.46)], 0.09, pale, xf=q, n=4, seg=8)
        for t in (0.24, 0.44):
            tube([(t, 0, -t), (t + 0.2, 0, -t + 0.2)], 0.08, pale, xf=q, n=4, seg=8)
    else:
        for k, z_ in ((0, 0.3), (1, -0.3)):
            for i in range(4):
                box(0.08, 0.06, 0.44, pale, xf=q @ T(-0.42 + 0.2 * i + 0.1 * k, 0, z_), bevel=0.01)
            tube([(-0.6 + 0.1 * k, -0.03, z_ - 0.16), (0.36 + 0.1 * k, -0.03, z_ + 0.16)], 0.045, pale, xf=q, n=4, seg=8)
        box(0.08, 0.06, 0.44, enamel('sun', (1.0, 0.72, 0.2), 0.7), xf=q @ T(0.6, 0, -0.3), bevel=0.01)


finds.token = token


def swing(m, pts, r=0.03, tip=0.1):
    """An arrow through the air."""
    p = smooth_path(pts, 40)
    tube(p[:-3], [0.004, r * 0.8, r, r], m, n=36, seg=8, smooth=False)
    d = np.array(p[-1]) - np.array(p[-5])
    lathe([(tip, 0), (0.001, tip * 1.9)], m, xf=T(*p[-3]) @ R(math.degrees(math.atan2(d[0], d[2]))), seg=16)


# ------------------------------------------------------------------ the Mourner

@keepsake
def harbin_glove():  # Thirty years, one ball and one wall. It always came back.
    l = mat('throwing', (0.4, 0.2, 0.08), 0.6, vary=0.4, bump=0.5, bump_scale=10)
    x = T(-0.3, 0.05, -0.1) @ R(-12) @ S(1.4)
    glove(l, x, True, cuff=l, cuff_h=0.34, fat=1.2, spread=1.5)
    seams(cloth('waxthread', (0.75, 0.6, 0.35)), x, True)
    ball(0.27, mat('ball', (0.62, 0.1, 0.05), 0.5, vary=0.3, emit=(1, 0.25, 0.04), emit_k=0.7), xf=T(0.62, -0.3, 0.62), seg=30, bumps=0.02)
    e = ember(3.4, 'thrown')
    swing(e, [(0.1, -0.4, 0.5), (0.3, -0.4, 1.0), (0.8, -0.4, 1.1), (1.1, -0.4, 0.7), (1.0, -0.4, 0.2), (0.45, -0.4, 0.0)], 0.035, 0.11)
    point((0.6, -0.8, 0.6), 9)
    return dict(pitch=8)


@keepsake
def pruett_cushion():  # She wore it on her chest. Every pin went in there first.
    v = cloth('velvet', (0.42, 0.03, 0.04), bump=0.3, sheen=0.8)
    ball(0.74, v, xf=T(0, 0, -0.16), sz=0.66, seg=48, bumps=0.03)
    for a in range(6):
        t = a * PI / 6
        tube([(0.75 * math.cos(t) * math.cos(u), 0.75 * math.sin(t) * math.cos(u), -0.16 + 0.5 * math.sin(u)) for u in np.linspace(0, PI, 26)], 0.018, gold(), n=26, seg=6)
    for i, (px, py, a, b, k) in enumerate(((-0.4, -0.35, -28, 0.62, 0), (-0.14, -0.4, -8, 0.8, 1), (0.16, -0.38, 10, 0.66, 0), (0.42, -0.3, 30, 0.78, 0), (0.0, 0.1, 3, 1.0, 0), (-0.5, 0.0, -42, 0.7, 0), (0.55, 0.05, 44, 0.62, 0))):
        q = T(px, py, 0.1) @ R(a)
        tube([(0, 0, 0), (0, 0, b)], 0.016, steel(), xf=q, n=4, seg=8)
        ball(0.075, ember(5, 'hot') if k else mat(f'head{i % 3}', ((0.85, 0.8, 0.7), (0.1, 0.2, 0.4), (0.02, 0.02, 0.02))[i % 3], 0.2, coat=1), xf=q @ T(0, 0, b), seg=16)
    fastener(brass(), -1.0, 1.0, -0.62, 0.2, 4)
    lathe(curve_prof([(0.001, 0.13), (0.05, 0.02), (0.075, -0.05), (0.04, -0.1), (0.001, -0.11)], 14), mat('drop', (0.5, 0.01, 0.01), 0.08, vary=0, bump=0, coat=1, emit=(1, 0.03, 0.02), emit_k=0.3), xf=T(-0.24, -0.72, -0.3), seg=20)
    return dict(pitch=14)


# ------------------------------------------------------------------ the Ringer

@keepsake
def merrin_ring():  # She held the last note until somebody sat down.
    band(gold(), 0.66, 0.11, 1.8, xf=T(-0.05, 0.1, -0.36) @ R(66, 'X'))
    b = bell_metal()
    lathe(curve_prof([(0.001, 0.38), (0.12, 0.36), (0.2, 0.2), (0.24, -0.02), (0.38, -0.2), (0.4, -0.25)], 24), b, xf=T(-0.05, -0.1, 0.5), solid=0.03, lining=void())
    ball(0.08, iron(), xf=T(-0.05, -0.16, 0.22), seg=16)
    e = ember(3.2, 'note', (1.0, 0.52, 0.12))
    for k, r in enumerate((0.55, 0.78, 1.02)):
        for s in (-1, 1):
            tube([(-0.05 + s * r * math.cos(a), -0.12, 0.42 + r * math.sin(a)) for a in np.linspace(-0.5, 0.62, 18)], [0.006, 0.036 - 0.006 * k, 0.006], e, n=18, seg=8)
    point((-0.05, -0.7, 0.5), 10)
    return dict(pitch=10)


@keepsake
def gill_doorbell():  # It rang in the kitchen, and everybody got up.
    b, w = brass(), oak()
    box(1.0, 0.12, 0.5, w, xf=T(-0.1, 0.12, 0.78), bevel=0.04)
    # a sprung bell on its curl, the way they hang in a row over a kitchen door
    pts = [(-0.4 + 0.3 * math.cos(t) * (1 - t / 14), 0, 0.62 + 0.3 * math.sin(t) * (1 - t / 14)) for t in np.linspace(0, 9, 60)]
    tube([(0.3, 0, 0.8), *pts[:1]], 0.045, iron(), n=10)
    tube(pts, 0.04, iron(), n=80, seg=8, flat=0.6)
    lathe(curve_prof([(0.001, 0.36), (0.14, 0.34), (0.3, 0.16), (0.36, -0.1), (0.52, -0.3), (0.55, -0.36)], 26), b, xf=T(0.0, -0.05, -0.28) @ R(24), solid=0.035, lining=void())
    tube([(0.18, -0.03, 0.62), (0.16, -0.05, 0.08)], 0.045, iron(), n=8)
    ball(0.11, iron(), xf=T(-0.2, -0.1, -0.72), seg=16)
    e = ember(3.4, 'ding', (1.0, 0.5, 0.12))
    for a in (-150, -128, -106, -20, 0, 20):
        q = T(-0.12, -0.2, -0.45) @ R(a)
        tube([q @ Vector((0, 0, 0.78)), q @ Vector((0, 0, 1.0))], [0.014, 0.034], e, n=4, seg=8)
    point((-0.2, -0.8, -0.5), 10)
    return dict(pitch=8)


# ------------------------------------------------------------------ the Sexton

@keepsake
def tott_lamp():  # He never dug one alone. Somebody was always just passing.
    m = mat('pittin', (0.22, 0.2, 0.17), 0.45, 0.8, vary=0.5, bump=0.4, edge=1.0)
    x = T(0, 0, 0.18)
    lathe(curve_prof([(0.001, -0.6), (0.4, -0.6), (0.42, -0.44), (0.3, -0.36)], 20), m, xf=x, sharp=40)
    lathe(curve_prof([(0.3, -0.36), (0.32, 0.0), (0.28, 0.28)], 16), pane_mat('pitglass', (1.0, 0.42, 0.1), 2.0, 0, -0.05, 0.6), xf=x)
    lathe([(0.32, 0.26), (0.36, 0.34), (0.2, 0.5), (0.1, 0.62), (0.001, 0.64)], m, xf=x, sharp=30)
    for a in range(5):
        t = a * 2 * PI / 5 + 0.3
        tube([(0.37 * math.cos(t), 0.37 * math.sin(t), -0.44), (0.37 * math.cos(t), 0.37 * math.sin(t), 0.3)], 0.022, m, xf=x, n=4, seg=8)
    bail(m, 0.4, 0.5, 0.5, 0.026)
    flame(0.44, x @ T(0, 0, -0.36), light=28)
    # what they left of each other beside it: earth, and two spades leant together
    s = mat('soil', (0.1, 0.06, 0.035), 0.95, vary=0.4, bump=1.0, bump_scale=9)
    ball(0.95, s, xf=T(0, 0.1, -0.98), sz=0.42, sy=0.7, seg=50, bumps=0.09)
    for k in (-1, 1):
        q = T(0.78 * k, -0.1, -0.34) @ R(-20 * k)
        tube([(0, 0, -0.2), (0, 0, 1.0)], 0.042, ash(), xf=q, n=6)
        plate([(-0.17, 0), (0.17, 0), (0.17, -0.3), (0, -0.46), (-0.17, -0.3)], 0.04, steel(), xf=q @ T(0, 0, -0.16), bevel=0.01, smooth_n=30)
        box(0.24, 0.06, 0.07, ash(), xf=q @ T(0, 0, 1.02), bevel=0.02)
    return dict(pitch=12)


@keepsake
def flint_cap():  # She counted down out loud, for the birds.
    c = cloth('quarrycap', (0.24, 0.24, 0.25), bump=0.9, bump_scale=22, vary=0.25)
    x = T(-0.05, 0, -0.16) @ R(5)
    lathe(curve_prof([(0.001, 0.56), (0.4, 0.52), (0.76, 0.3), (0.84, 0.0), (0.8, -0.16)], 30), c, xf=x @ S(1, 0.94, 1), solid=0.04, lining=void(), wob=0.03, freq=5)
    ring(0.81, 0.07, cloth('capband', (0.12, 0.1, 0.09)), xf=x @ T(0, 0, -0.16) @ S(1, 0.94, 1), wide=1.4)
    pk = [(0.7 * math.cos(t), 0.6 * math.sin(t)) for t in np.linspace(PI * 1.08, PI * 1.92, 24)] + [(0.82 * math.cos(t), -0.1 + 0.92 * math.sin(t)) for t in np.linspace(PI * 1.9, PI * 1.1, 24)]
    plate(pk, 0.05, leather(), xf=x @ T(0, -0.04, -0.2) @ R(-70, 'X'), bevel=0.02)
    # three sticks of it in the band, and the fuse is lit
    r = mat('stick', (0.55, 0.06, 0.03), 0.6, vary=0.2, bump=0.1)
    for i in range(3):
        q = x @ T(0.3 + 0.17 * i, -0.74 + 0.1 * i, 0.02) @ R(8 + 9 * i)
        tube([(0, 0, -0.26), (0, 0, 0.5)], 0.085, r, xf=q, n=4, seg=20)
        ball(0.082, paper(), xf=q @ T(0, 0, 0.5), sz=0.3, seg=16)
    tube([(0.5, -0.66, 0.44), (0.62, -0.7, 0.8), (0.4, -0.72, 0.98), (0.16, -0.7, 0.86)], 0.024, cloth('fuse', (0.6, 0.5, 0.34), bump=1, bump_scale=40), n=30, seg=8)
    ball(0.075, ember(9), xf=T(0.12, -0.7, 0.85), seg=16)
    for a in range(9):
        q = T(0.12, -0.72, 0.85) @ R(a * 40)
        tube([q @ Vector((0, 0, 0.12)), q @ Vector((0, 0, 0.2 + 0.08 * (a % 3)))], [0.014, 0.004], ember(7), n=4, seg=6)
    point((0.1, -1.0, 0.8), 14)
    return dict(pitch=14)


# ------------------------------------------------------------------ the Teller

@keepsake
def mabb_gloves():  # One bee did the whole lane for her. It knew the way.
    c, d = cloth('beeglove', (0.8, 0.72, 0.55), bump=0.5), cloth('beecuff', (0.36, 0.42, 0.3), bump=0.6)
    for x, r in ((T(-0.5, 0.1, -0.12) @ R(-10) @ S(1.15), True), (T(0.42, 0.0, -0.12) @ R(12) @ S(1.15), False)):
        glove(c, x, r, cuff=d, cuff_h=0.5, fat=1.1)
        seams(cloth('waxthread', (0.75, 0.6, 0.35)), x, r)
    # its round, as it flew it: four calls and home
    p = smooth_path([(-1.0, -0.6, 0.1), (-0.8, -0.6, 0.78), (-0.4, -0.6, 0.5), (-0.2, -0.6, 0.98), (0.2, -0.6, 0.6), (0.4, -0.6, 1.0), (0.78, -0.6, 0.72)], 60)
    e = ember(3.2, 'round', (1.0, 0.58, 0.1))
    for i in range(0, 58, 3):
        ball(0.024, e, xf=T(*p[i]), seg=10)
    bee(0.92, 0.66, 20, 1.3, y=-0.62)
    point((0.7, -1.0, 0.7), 8)
    return dict(pitch=8)


@keepsake
def lamb_coat():  # He moved house twice. The hive did not.
    c, d = cloth('gardencoat', (0.17, 0.24, 0.12), bump=0.8, vary=0.25), cloth('gardenlining', (0.5, 0.36, 0.14), bump=0.6)
    coat(c, d, w=0.54, waist=0.54, hemw=0.7, hem=-0.86, gap=7, lower=16, sleeve=0.17, pleats=6, amp=0.04, seed=4, arm_out=0.2)
    buttons(mat('horn', (0.4, 0.22, 0.09), 0.22, coat=0.6), [(0.05, -0.38, 0.3), (0.05, -0.4, 0.05), (0.06, -0.42, -0.2)], 0.055)
    s = mat('straw', (0.62, 0.42, 0.14), 0.7, vary=0.3, bump=0.6, bump_scale=20)
    q = T(-0.52, -0.56, -0.98) @ S(0.62)
    for i, r in enumerate((0.56, 0.58, 0.57, 0.52, 0.44, 0.33, 0.19)):
        ring(r - 0.06, 0.085, s, xf=q @ T(0, 0, 0.08 + 0.145 * i), n=60, seg=12)
    ball(0.13, ember(4.5, 'homefire', (1.0, 0.5, 0.1)), xf=q @ T(0, -0.55, 0.14), sz=0.75, seg=16)
    for x, z in ((-0.1, -0.44), (0.02, -0.16), (-0.86, -0.2), (-0.7, 0.08)):
        ball(0.036, ember(5, 'homefire', (1.0, 0.5, 0.1)), xf=T(x, -0.8, z), sx=1.4, seg=10)
    point((-0.5, -1.1, -0.8), 10)
    return dict(pitch=10)


# ------------------------------------------------------------------ the Bidder

@keepsake
def brand_boots():  # She saw them all home. Then she went back for the rest.
    m, n = mat('seconds', (0.05, 0.045, 0.06), 0.35, vary=0.4, bump=0.3, coat=0.4), cloth('crape', (0.03, 0.03, 0.04), bump=0.9)

    def one(xf, s):
        boot(m, xf, top=0.6, r=0.27, foot=0.86, wide=0.28, sole=leather(), seed=s)
        laces(cloth('white', (0.75, 0.72, 0.66)), xf, r=0.27, z0=-0.3, z1=0.44, n=4)
    one(T(0.46, 0.4, 0.2) @ R(-6, 'Z'), 3)
    one(T(0.12, -0.2, 0.08) @ R(8, 'Z'), 5)
    bow(n, T(0.0, -0.5, 0.62), 1.1, 0.6)
    # and the prints beside hers, that nobody made
    e = mat('print', (0.5, 0.65, 0.9), 0.5, vary=0, bump=0, emit=(0.45, 0.65, 1.0), emit_k=1.4)
    for x, y, a in ((-0.95, -0.5, 6), (-0.5, -0.85, -4), (0.02, -0.66, 5), (0.5, -0.98, -3)):
        q = T(x, y, -0.94) @ R(a, 'Z')
        ball(0.12, e, xf=q @ T(-0.09, 0, 0), sx=1.3, sy=0.75, sz=0.1, seg=18)
        ball(0.075, e, xf=q @ T(0.14, 0, 0), sx=1.0, sy=0.85, sz=0.12, seg=14)
    ball(0.05, ember(6), xf=T(0.0, -0.62, 0.62), seg=12)
    return dict(pitch=20)


@keepsake
def holt_glove():  # He never bent down for the ball. He waited.
    l = mat('skittle', (0.12, 0.09, 0.08), 0.5, vary=0.4, bump=0.5, bump_scale=10)
    x = T(-0.5, 0.08, -0.12) @ R(-6) @ S(1.25)
    glove(l, x, True, cuff=cloth('cuffblue', (0.16, 0.24, 0.36)), cuff_h=0.4, fat=1.15)
    seams(cloth('white', (0.75, 0.72, 0.66)), x, True)
    w = mat('pinwood', (0.72, 0.56, 0.34), 0.35, vary=0.3, coat=0.5)
    for px, py, a, z in ((0.34, 0.2, 3, -0.2), (0.86, 0.1, 14, -0.2), (0.62, -0.35, 62, -0.62)):
        q = T(px, py, z) @ R(a)
        lathe(curve_prof([(0.001, -0.68), (0.13, -0.68), (0.22, -0.3), (0.16, 0.08), (0.09, 0.3), (0.14, 0.5), (0.001, 0.62)], 26), w, xf=q)
        ring(0.1, 0.03, mat('band', (0.6, 0.08, 0.04), 0.4), xf=q @ T(0, 0, 0.28), n=24, seg=8)
    swing(ember(3.4, 'there'), [(-0.2, -0.6, -0.5), (0.2, -0.6, 0.5), (0.8, -0.6, 0.86), (1.12, -0.6, 0.6)], 0.032, 0.1)
    swing(ember(2.2, 'back', (0.6, 0.75, 1.0)), [(1.06, -0.7, -0.96), (0.5, -0.7, -1.06), (0.0, -0.7, -1.0), (-0.4, -0.7, -0.86)], 0.032, 0.1)
    point((0.6, -1.0, 0.5), 8)
    return dict(pitch=10)


# ------------------------------------------------------------------ the Sin-Eater

@keepsake
def loy_ring():  # Say when, he said. Nobody ever had.
    p = pewter()
    band(p, 0.6, 0.11, 1.8, xf=T(0.1, 0.1, -0.42) @ R(66, 'X'))
    # a ladle for a stone, and it runs over
    q = T(0.0, -0.2, 0.42) @ R(-10)
    lathe(curve_prof([(0.001, -0.36), (0.26, -0.3), (0.46, -0.06), (0.5, 0.1)], 24), p, xf=q, solid=0.035)
    lathe([(0.001, 0.0), (0.46, 0.0)], mat('gravy', (0.4, 0.15, 0.03), 0.1, vary=0.2, coat=1, emit=(1.0, 0.35, 0.05), emit_k=0.8), xf=q @ T(0, 0, 0.04))
    tube([(0.46, 0, 0.1), (0.72, 0, 0.34), (0.86, 0, 0.72), (0.74, 0, 0.92), (0.6, 0, 0.84)], [0.07, 0.055, 0.05, 0.045, 0.035], p, xf=q, n=40)
    g = mat('gravy', (0.4, 0.15, 0.03), 0.1)
    tube([(-0.46, -0.1, 0.09), (-0.54, -0.12, -0.1), (-0.53, -0.12, -0.5)], [0.06, 0.05, 0.035], g, xf=q, n=20)
    for z in (-0.66, -0.86):
        ball(0.055, g, xf=q @ T(-0.53, -0.12, z), sz=1.4, seg=14)
    s = mat('steam2', (0.75, 0.72, 0.66), 0.9, vary=0, bump=0, emit=(1, 0.75, 0.5), emit_k=0.6, ao=0)
    for x in (-0.24, 0.02, 0.26):
        tube([(x, -0.1, 0.2), (x - 0.1, -0.1, 0.4), (x + 0.05, -0.1, 0.58), (x - 0.04, -0.1, 0.8)], [0.008, 0.035, 0.03, 0.004], s, xf=q, n=30, seg=8)
    point((0, -0.8, 0.6), 9)
    return dict(pitch=14)


@keepsake
def elwes_cap():  # She always said that she had eaten already.
    c = cloth('breadcap', (0.82, 0.76, 0.66), bump=0.35, vary=0.08)
    x = T(0.0, 0.1, 0.16)
    lathe(curve_prof([(0.001, 0.62), (0.4, 0.58), (0.74, 0.34), (0.7, 0.04), (0.6, -0.08)], 30), c, xf=x, solid=0.03, lining=void(), wob=0.05, freq=7)
    robe([(0.0, 0.6, 0.58, 0), (-0.1, 0.78, 0.74, 0), (-0.2, 0.9, 0.84, 0)], c, pleats=22, amp=0.06, solid=0.025, xf=x @ T(0, 0, -0.04))
    tube([(-0.6, -0.34, -0.02), (0, -0.66, -0.04), (0.6, -0.34, -0.02)], 0.04, cloth('capribbon', (0.32, 0.08, 0.12)), xf=x, n=24, flat=0.5)
    # her share, in its crumbs, cut for somebody else
    b, i = mat('crust', (0.5, 0.24, 0.07), 0.7, vary=0.5, bump=0.8, bump_scale=9), mat('crumb', (0.85, 0.68, 0.42), 0.9, vary=0.2, bump=1.0, bump_scale=22, emit=(1, 0.5, 0.15), emit_k=0.15)
    ball(0.46, b, xf=T(-0.3, -0.5, -0.66), sx=1.25, sz=0.72, sy=0.8, seg=40, bumps=0.05)
    for k, x_ in enumerate((0.38, 0.6)):
        q = T(x_, -0.62, -0.74 - 0.05 * k) @ R(16 + 12 * k)
        plate([(-0.3, -0.22), (0.3, -0.22), (0.34, 0.08), (0.2, 0.3), (-0.2, 0.3), (-0.34, 0.08)], 0.1, b, xf=q, bevel=0.03, smooth_n=30)
        plate([(-0.26, -0.18), (0.26, -0.18), (0.29, 0.07), (0.17, 0.25), (-0.17, 0.25), (-0.29, 0.07)], 0.12, i, xf=q @ T(0, -0.005, 0), bevel=0.02, smooth_n=30)
    for a, z in ((-0.86, -0.98), (0.1, -1.0), (0.98, -0.98)):
        ball(0.035, ember(5), xf=T(a, -0.8, z), seg=10)
    return dict(pitch=14)


# ------------------------------------------------------------------ Noah Lisle, who waited

@of('lisle')
def lisle_lamp():  # So that they would see him first. They were only a little late.
    m, w = iron(), oak()
    box(0.13, 0.13, 2.1, w, xf=T(-0.6, 0.2, 0.0), bevel=0.02)
    box(0.95, 0.1, 0.1, w, xf=T(-0.2, 0.2, 0.92), bevel=0.02)
    tube([(0.16, 0.1, 0.88), (0.16, 0.0, 0.76), (0.16, 0.0, 0.66)], 0.028, m, n=10, seg=8)
    x = T(0.16, 0, -0.02)
    lathe(curve_prof([(0.001, -0.6), (0.34, -0.6), (0.36, -0.48), (0.28, -0.4)], 16), m, xf=x, sharp=40)
    lathe(curve_prof([(0.28, -0.4), (0.36, -0.1), (0.26, 0.28)], 18), pane_mat('waitglass', (1.0, 0.52, 0.16), 2.4, 0.16, -0.1, 0.6), xf=x)
    lathe([(0.28, 0.26), (0.32, 0.34), (0.1, 0.56), (0.05, 0.7), (0.001, 0.7)], m, xf=x, sharp=30)
    flame(0.44, x @ T(0, 0, -0.4), light=30)
    # snow on the arm: he has been here a while
    s = mat('snow', (0.8, 0.86, 0.95), 0.8, vary=0.05, bump=0.3)
    ball(0.16, s, xf=T(-0.42, 0.16, 0.99), sx=2.2, sz=0.45, seg=20, bumps=0.08)
    ball(0.12, s, xf=T(0.16, 0.0, 0.66), sx=1.3, sz=0.5, seg=18, bumps=0.08)
    return dict(pitch=8)


@of('lisle')
def lisle_coat():  # He had brought it in case it got cold. It got cold.
    c, d = cloth('waitcoat', (0.14, 0.13, 0.2), bump=0.7, vary=0.2), cloth('waitlining', (0.44, 0.2, 0.09), bump=0.5)
    coat(c, d, w=0.54, waist=0.5, hemw=0.64, hem=-1.02, gap=5, lower=14, sleeve=0.17, pleats=6, amp=0.045, seed=8, arm_out=0.12)
    buttons(brass(), [(0.05, -0.38, 0.34), (0.05, -0.39, 0.1), (0.05, -0.4, -0.14), (0.05, -0.42, -0.38)], 0.055)
    s = mat('snow', (0.8, 0.86, 0.95), 0.8, vary=0.05, bump=0.3)
    for k in (-1, 1):
        ball(0.2, s, xf=T(k * 0.42, -0.04, 0.8) @ R(k * 24), sx=1.3, sz=0.4, seg=20, bumps=0.1)
    for x, z in ((-0.7, 0.1), (0.72, 0.3), (-0.3, -0.7), (0.4, -0.5), (-0.9, 0.7), (0.9, 0.86)):
        ball(0.035, s, xf=T(x, -0.6, z), seg=10)
    return dict(pitch=8)


@of('lisle')
def lisle_cap():  # There had been a robin on it. He had not liked to move.
    c = cloth('waitcap', (0.26, 0.22, 0.16), bump=1.0, bump_scale=24, vary=0.25)
    x = T(-0.04, 0, -0.34)
    lathe(curve_prof([(0.001, 0.46), (0.5, 0.44), (0.9, 0.26), (0.88, 0.06), (0.7, -0.06)], 30), c, xf=x @ S(1, 0.92, 1), solid=0.03, lining=void(), wob=0.04, freq=4)
    pk = [(0.6 * math.cos(t), 0.5 * math.sin(t)) for t in np.linspace(PI * 1.08, PI * 1.92, 24)] + [(0.74 * math.cos(t), -0.1 + 0.84 * math.sin(t)) for t in np.linspace(PI * 1.9, PI * 1.1, 24)]
    plate(pk, 0.05, c, xf=x @ T(0, -0.12, -0.04) @ R(-70, 'X'), bevel=0.02)
    # the robin
    q = T(0.0, -0.1, 0.36)
    b, r = cloth('robin', (0.2, 0.13, 0.07), bump=0.3), cloth('breast', (0.8, 0.2, 0.04), bump=0.3)
    ball(0.27, b, xf=q @ R(-16), sx=1.2, seg=30)
    ball(0.225, r, xf=q @ T(-0.1, -0.1, 0.03), seg=26)
    ball(0.17, b, xf=q @ T(-0.16, 0, 0.27), seg=24)
    ball(0.13, r, xf=q @ T(-0.2, -0.06, 0.23), seg=20)
    ball(0.026, ink(), xf=q @ T(-0.24, -0.15, 0.32), seg=10)
    lathe([(0.03, 0), (0.001, 0.12)], ink(), xf=q @ T(-0.31, -0.06, 0.28) @ R(-96), seg=10)
    plate([(0, 0.05), (0.42, 0.13), (0.44, 0.03), (0, -0.07)], 0.05, b, xf=q @ T(0.24, 0.02, 0.0) @ R(-18), bevel=0.012)
    for s in (-0.05, 0.07):
        tube([(s, -0.05, -0.24), (s - 0.02, -0.05, -0.36)], 0.014, ink(), xf=q, n=4, seg=6)
    return dict(pitch=14)


@of('lisle')
def lisle_ring():  # He had the other one ready in his pocket, in its paper.
    band(gold(), 0.42, 0.075, 1.6, xf=T(-0.4, -0.2, 0.36) @ R(70, 'X') @ R(10))
    p = paper()
    x = T(0.1, 0, -0.36) @ R(-8)
    plate([(-0.66, -0.4), (0.66, -0.4), (0.7, 0.3), (-0.62, 0.34)], 0.05, p, xf=x, bevel=0.012)
    plate([(-0.6, 0.3), (0.0, -0.12), (0.66, 0.28)], 0.06, p, xf=x @ T(0, -0.05, 0), bevel=0.012)
    ring(0.27, 0.05, p, xf=x @ T(0.06, -0.06, -0.12) @ R(90, 'X'), n=50, seg=10)     # it shows through
    tube([(-0.68, -0.06, -0.06), (0, -0.1, -0.02), (0.7, -0.06, -0.08)], 0.02, cloth('thread', (0.6, 0.12, 0.08)), xf=x, n=16, seg=8)
    bow(cloth('thread', (0.6, 0.12, 0.08)), x @ T(0.06, -0.12, 0.0), 0.6, 0.3)
    return dict(pitch=12)


# ------------------------------------------------------------------ Tansy Rook, who was only passing

@of('rook')
def rook_lamp():  # Lit in the hall, blown out in the lane, every time.
    k = mat('wicker', (0.42, 0.26, 0.1), 0.7, vary=0.35, bump=0.6, bump_scale=18)
    for i in range(7):
        ring(0.62 + 0.035 * i, 0.06, k, xf=T(0, 0, -0.96 + 0.11 * i) @ S(1, 0.7, 1), n=70, seg=10, wob=0.01)
    tube([(-0.8, 0, -0.3), (-0.72, 0, 0.5), (0, 0, 0.98), (0.72, 0, 0.5), (0.8, 0, -0.3)], 0.05, k, n=60)
    m, x = mat('halltin', (0.1, 0.24, 0.26), 0.35, 0.6, vary=0.3), T(0.0, -0.05, 0.02)
    lathe(curve_prof([(0.001, -0.5), (0.3, -0.5), (0.3, -0.34)], 14), m, xf=x)
    lathe(curve_prof([(0.27, -0.34), (0.29, 0.0), (0.25, 0.26)], 14), pane_mat('hallglass', (1.0, 0.45, 0.1), 1.8, 0, -0.1, 0.5), xf=x)
    lathe([(0.28, 0.24), (0.3, 0.32), (0.08, 0.5), (0.001, 0.5)], m, xf=x, sharp=30)
    # the flame has gone the way she came
    flame(0.36, x @ T(0, 0, -0.34) @ R(34), light=22, lean=0.5)
    s = mat('smoke', (0.6, 0.62, 0.66), 0.9, vary=0, bump=0, emit=(0.6, 0.65, 0.8), emit_k=0.3, ao=0)
    tube([(0.1, -0.1, 0.5), (0.4, -0.1, 0.62), (0.62, -0.1, 0.5), (0.95, -0.1, 0.68)], [0.01, 0.04, 0.035, 0.004], s, n=30, seg=8)
    return dict(pitch=14)


@of('rook')
def rook_boots():  # There was going to be time for the laces when she got there.
    m, w = mat('unlaced', (0.3, 0.13, 0.06), 0.4, vary=0.4, bump=0.3, coat=0.3), cloth('lace', (0.8, 0.74, 0.6), bump=0.8, bump_scale=40)
    boot(m, T(0.46, 0.4, 0.44) @ R(24) @ R(-6, 'Z'), top=0.56, r=0.27, foot=0.86, wide=0.27, sole=leather(), seed=4, toe_up=0.05)
    boot(m, T(0.02, -0.2, 0.02) @ R(6, 'Z'), top=0.56, r=0.27, foot=0.86, wide=0.27, sole=leather(), seed=6)
    tube([(-0.2, -0.46, 0.3), (-0.5, -0.6, 0.36), (-0.74, -0.6, 0.0), (-0.98, -0.6, -0.3), (-0.8, -0.7, -0.7), (-1.1, -0.7, -0.94)], 0.022, w, n=60, seg=8)
    tube([(-0.2, -0.46, 0.1), (-0.46, -0.6, 0.02), (-0.4, -0.7, -0.5), (-0.6, -0.8, -0.96), (-0.2, -0.9, -1.0)], 0.022, w, n=60, seg=8)
    for z in (-0.12, 0.1, 0.32):
        tube([(-0.22, -0.36, z), (-0.24, -0.52, z + 0.05)], 0.02, w, n=5, seg=8)
    return dict(pitch=14)


@of('rook')
def rook_gloves():  # She was still putting them on as she left you.
    c = cloth('halfglove', (0.08, 0.26, 0.28), bump=1.0, bump_scale=26)
    d = cloth('halfcuff', (0.7, 0.56, 0.3), bump=1.0, bump_scale=26)
    glove(c, T(-0.42, 0.05, 0.16) @ R(-16) @ S(1.2), True, cuff=d, cuff_h=0.36, short=0.5, thumb=0.7)
    glove(c, T(0.44, -0.1, 0.0) @ R(30) @ S(1.2), False, cuff=d, cuff_h=0.36, short=0.5, thumb=0.7)
    w = bone()
    for z, l in ((0.62, 0.5), (0.36, 0.66), (0.1, 0.44)):
        tube([(1.1 - l, -0.5, z), (1.12, -0.5, z - 0.04)], [0.024, 0.004], w, n=8, seg=8)
    return dict(pitch=8)


@of('rook')
def rook_pin():  # Four keys. All of them said that she must come in properly.
    b = brass()
    fastener(b, -1.0, 1.0, 0.72, 0.2, -5)
    ring(0.24, 0.04, iron(), xf=T(-0.05, -0.05, 0.52) @ R(90, 'X'), n=40, seg=10)
    for i, (a, l, m) in enumerate(((-42, 1.0, iron()), (-14, 1.3, b), (14, 1.16, pewter()), (42, 0.94, gold()))):
        q = T(-0.05, -0.1 - 0.05 * i, 0.38) @ R(-a)
        ring(0.15, 0.045, m, xf=q @ T(0, 0, -0.14) @ R(90, 'X'), n=30, seg=10)
        tube([(0, 0, -0.28), (0, 0, -l)], 0.05, m, xf=q, n=6, seg=12)
        for j in range(2):
            box(0.2 - 0.06 * j, 0.05, 0.09, m, xf=q @ T(0.11, 0, -l + 0.06 + 0.15 * j), bevel=0.01)
    return dict(pitch=8)


# ------------------------------------------------------------------ Old Esther Quay, who had until Friday

@of('quay')
def quay_lamp():  # It was to last until Friday as well. It did eleven Fridays.
    p = pewter()
    lathe(curve_prof([(0.001, -0.8), (0.86, -0.8), (0.95, -0.66), (0.98, -0.58)], 20), p, solid=0.03, xf=T(-0.05, 0, -0.1))
    ring(0.2, 0.045, p, xf=T(-1.02, -0.05, -0.66) @ R(90, 'X'), n=36, seg=10)
    candle(0.24, 0.42, xf=T(-0.05, 0, -0.88), drips=9, seed=11)
    flame(0.95, T(-0.05, -0.02, -0.62), light=36, k=9, lean=0.05)
    lathe(curve_prof([(0.5, -0.66), (0.62, -0.2), (0.5, 0.42), (0.36, 0.72)], 20), pane_mat('nightlight', (1.0, 0.42, 0.24), 0.7, -0.05, 0, 0.9, clear=0.6), xf=T(-0.05, 0, 0.0))
    ring(0.36, 0.03, gold(), xf=T(-0.05, 0, 0.72), n=40, seg=8)
    return dict(pitch=14)


@of('quay')
def quay_jacket():  # She did the garden in it, to annoy the doctor.
    c, d = cloth('bedjacket', (0.6, 0.4, 0.5), bump=1.0, bump_scale=22, vary=0.12), cloth('bedjacket2', (0.85, 0.76, 0.72), bump=0.8, bump_scale=22)
    coat(c, d, w=0.56, waist=0.6, hemw=0.76, hem=-0.6, gap=8, lower=20, sleeve=0.2, collar_=False, pleats=9, amp=0.06, seed=3, arm_out=0.26)
    bow(cloth('bedribbon', (0.7, 0.2, 0.3), bump=0.2), T(0.02, -0.42, 0.6), 1.3, 0.5)
    e = mat('mud', (0.12, 0.07, 0.04), 0.9, bump=0.8)
    for x, z, r in ((-0.62, -0.3, 0.12), (0.66, -0.36, 0.1), (-0.2, -0.5, 0.09)):
        ball(r, e, xf=T(x, -0.42, z), sy=0.3, seg=16, bumps=0.15)
    # a trowel, in the pocket where the thermometer was
    q = T(0.36, -0.52, -0.3) @ R(14)
    tube([(0, 0, 0.1), (0, 0, 0.42)], 0.05, oak(), xf=q, n=6)
    plate([(-0.12, 0.04), (0.12, 0.04), (0.13, -0.18), (0, -0.4), (-0.13, -0.18)], 0.04, steel(), xf=q, bevel=0.01, smooth_n=30)
    rose(-0.42, -0.1, 0.9, y=-0.6, rgb=(0.9, 0.6, 0.2), name='marigold')
    return dict(pitch=10)


@of('quay')
def quay_cap():  # It hung on the bedpost, mostly. She was out.
    b = brass()
    tube([(-0.2, 0.1, -1.1), (-0.2, 0.1, 0.4)], 0.12, b, n=6, seg=24)
    for z in (-0.74, -0.2):
        ring(0.13, 0.05, b, xf=T(-0.2, 0.1, z), n=30, seg=10)
    ball(0.2, b, xf=T(-0.2, 0.1, 0.52), seg=30)
    c, d = cloth('bedcap', (0.82, 0.76, 0.78), bump=0.3, vary=0.08), cloth('bedribbon', (0.7, 0.2, 0.3), bump=0.2)
    x = T(-0.16, 0.05, 0.34) @ R(16)
    lathe(curve_prof([(0.001, 0.6), (0.34, 0.56), (0.62, 0.3), (0.56, -0.08)], 30), c, xf=x, solid=0.03, lining=void(), wob=0.06, freq=6)
    robe([(-0.04, 0.55, 0.54, 0), (-0.16, 0.72, 0.68, 0), (-0.28, 0.84, 0.78, 0)], c, pleats=20, amp=0.07, solid=0.025, xf=x)
    ring(0.57, 0.04, d, xf=x @ T(0, 0, -0.05), n=60, wide=1.6)
    tube([(0.4, -0.4, 0.2), (0.62, -0.5, -0.2), (0.5, -0.5, -0.56), (0.66, -0.5, -0.86)], 0.045, d, n=30, flat=0.35)
    return dict(pitch=12)


@of('quay')
def quay_ring():  # Wound with thread twice, as there got to be less of her.
    x = T(-0.06, 0, 0.08) @ R(62, 'X')
    ring(0.76, 0.1, gold(), xf=x, wide=1.7, n=140)
    c = cloth('wound', (0.55, 0.12, 0.24), bump=1.0, bump_scale=40)
    for i in range(20):
        a = PI * 1.12 + 0.76 * PI * i / 19
        ring(0.16, 0.034, c, xf=x @ T(0.76 * math.cos(a), 0.76 * math.sin(a), 0) @ R(math.degrees(a), 'Z') @ R(90, 'X') @ S(1, 1.35, 1), n=24, seg=8)
    a = PI * 1.88
    e = x @ Vector((0.86 * math.cos(a), 0.86 * math.sin(a), 0.1))
    tube([tuple(e), (0.86, -0.7, 0.2), (0.98, -0.7, -0.1), (0.8, -0.7, -0.3)], 0.022, c, n=30, seg=8)
    return dict(pitch=10)


NAMES = ['harbin_glove', 'pruett_cushion', 'merrin_ring', 'gill_doorbell', 'tott_lamp', 'flint_cap', 'mabb_gloves', 'lamb_coat', 'brand_boots', 'holt_glove', 'loy_ring', 'elwes_cap',
         *(f'{w}_{t}' for w, ts in (('lisle', 'lamp coat cap ring'), ('rook', 'lamp boots gloves pin'), ('quay', 'lamp jacket cap ring')) for t in ts.split())]
