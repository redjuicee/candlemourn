"""What stands about in every place (benches, tables, crates, barrels, braziers, chests, vigil lamps), out of the stuff of the place it stands in.

The abbey has these from kit_masonry.py and kit_halls.py, sawn board by board with every edge painted. The other places kept the first ones: plain boxes in one brown. Here the same
carpenters build them again, but their sheet of timber (`TIMBER`, metres down the picture) is laid over a picture that the place has already, so nothing more is fetched but the
corners. `yard('weir')` gives makers that kit_weir.py puts beside its own; a place's own file is read after the shared ones, and its piece takes the place of the old one of that name."""
import math

import kit_halls
import kit_masonry
from mesh import rng_of, tube, xf

IRON = 9                                                     # a strip from here on down is no wood: it is told by its place and becomes iron


def _rows(p, beams, rails, end):
    """p: four rows for broad boards."""
    b = {f'plank{i}': q for i, q in enumerate(p)}
    b.update({f'beam{i}': q for i, q in enumerate(beams)}, **{f'rail{i}': q for i, q in enumerate(rails)})
    b.update(char=beams[0], band0=(IRON, IRON + 0.06), band1=(IRON + 0.3, IRON + 0.36), rope=rails[0], end=end, sack=beams[1])
    return b


EIGHT = lambda i, a=0.0, b=0.25: (i * 0.25 + a, i * 0.25 + b)  # floorboards, eight to the sheet, each with its worn edges
SHEETS = dict(
    weir=('plank', _rows((EIGHT(1), EIGHT(3), EIGHT(5), EIGHT(6)), (EIGHT(0, 0.02, 0.15), EIGHT(2, 0.03, 0.16), EIGHT(7, 0.05, 0.17)), (EIGHT(4, 0.0, 0.065), EIGHT(1, 0.185, 0.25)), (0.52, 0.66))),
    school=('deal', _rows((EIGHT(0), EIGHT(2), EIGHT(5), EIGHT(7)), (EIGHT(1, 0.02, 0.15), EIGHT(3, 0.03, 0.16), EIGHT(6, 0.05, 0.17)), (EIGHT(4, 0.0, 0.065), EIGHT(1, 0.185, 0.25)), (0.77, 0.90))),
    field=('board', _rows(((0.0, 0.22), (0.30, 0.50), (0.70, 0.94), (1.20, 1.38)), ((0.52, 0.64), (1.0, 1.12), (1.5, 1.60)), ((1.65, 1.715), (1.8, 1.865)), (1.4, 1.5))),
    snow=('weathered', None),                                # the abbey's own sheet, taken over whole
)
SHARED = dict(pour='wax', carved='slab', flag='rough', grit='rough')


def made(place, make, more=None):
    layer, rows = SHEETS[place]

    def build():
        old = dict(kit_masonry.TIMBER)
        try:
            kit_masonry.TIMBER.clear()                       # one table, which both modules hold
            kit_masonry.TIMBER.update(rows or {**old, 'band0': (IRON, IRON + 0.06), 'band1': (IRON + 0.3, IRON + 0.36)})
            p = make()
        finally:
            kit_masonry.TIMBER.clear()
            kit_masonry.TIMBER.update(old)
        for q in p.parts:
            if q.layer == 'timber':
                q.layer = 'iron' if q.uv is not None and q.uv[..., 1].min() >= IRON / 2 - 1e-6 else layer
                if q.layer == 'iron':
                    q.wear = 0.6
            if q.layer == 'pour' and make.__name__ == 'table':  # old wax, and what has fallen on it since
                q.soot, q.tint = 0.45, 0.1
            q.layer = SHARED.get(q.layer, q.layer)
        return more(p) if more else p
    build.__name__ = make.__name__
    return build


def weedy(p):
    """What the river has hung on it."""
    from kit_weir import tufts
    r = rng_of(len(p.parts) * 7 + 3)
    lo, hi = [min(q.v[:, k].min() for q in p.parts) for k in (0, 2)], [max(q.v[:, k].max() for q in p.parts) for k in (0, 2)]
    return p.add(tufts(r, [(lo[0] + (hi[0] - lo[0]) * r.uniform(0.05, 0.95), r.uniform(0.02, 0.12), (hi if s else lo)[1] - 0.05, 0.16, 0.24) for s in (0, 1, 1)]))


def yard(place):
    """What is of timber. The brazier and the vigil lamp are iron in every place, and are kept once, in kit_elder.glb (tools/yard_kit.mjs)."""
    more = dict(weir=dict(table=weedy, crate=weedy, barrel=weedy, bench=weedy)).get(place, {})
    makes = [kit_masonry.bench, kit_masonry.table, kit_masonry.crate, kit_masonry.barrel, kit_halls.chest, kit_halls.chest_open]
    return [made(place, m, more.get(m.__name__)) for m in makes]


YARD_LIMIT = dict(bench=330, table=560, crate=300, barrel=440, chest=1100, chest_open=1200)
YARD = [made('weir', kit_halls.brazier), made('weir', kit_halls.vigil_lamp)]
# brazier 1185 triangles, vigil_lamp 2689: docs/ART.md has their ceilings
