"""Joint layouts shared by the textures and the models, so that a carved joint in a mesh lies on
the painted joint in its texture. Metres. One texture tile is 2 x 2 m."""

TILE = 2.0

# Flagstones: x0, z0, x1, z1. No joint runs right across a tile except its own edge.
SLABS = [
    (0.00, 0.00, 0.55, 0.65), (0.55, 0.00, 1.20, 0.65),
    (1.20, 0.00, 2.00, 0.55), (1.20, 0.55, 2.00, 1.15),
    (0.75, 1.15, 1.35, 2.00), (1.35, 1.15, 2.00, 2.00),
    (0.00, 0.65, 0.75, 1.30), (0.00, 1.30, 0.75, 2.00),
    (0.75, 0.65, 1.20, 1.15),
]

# Wall courses from the floor up: (y0, y1, joints). Courses 0 and 2 have a stone that runs over the tile edge.
COURSES = [
    (0.00, 0.48, (0.38, 1.02, 1.66)),
    (0.48, 1.00, (0.00, 0.70, 1.32)),
    (1.00, 1.46, (0.30, 0.92, 1.62)),
    (1.46, 2.00, (0.00, 0.62, 1.30)),
]


def bricks():
    """x0, y0, x1, y1 for every wall stone in a tile; x1 may be past 2 for the stone over the edge."""
    out = []
    for y0, y1, j in COURSES:
        for i, a in enumerate(j):
            b = j[i + 1] if i + 1 < len(j) else j[0] + TILE
            out.append((a, y0, b, y1))
    return out


LAYERS = ['slab', 'brick', 'trim', 'rough', 'wax', 'iron', 'wood', 'cloth_bone']

# What only the Weir has, in a second set of files (weir_*.ktx2) that the game puts behind the first: numbers 8 to 11; 12 to 15 are what its floors are laid of (weirstone.py).
WEIR_LAYERS = ['wet', 'tar', 'moss', 'mud', 'riverstone', 'silt', 'wrack', 'plank']

# What only the Long Field has (field_*.ktx2). The game puts them where the Weir's would be, so in a mesh they are 8 to 11 as well.
FIELD_LAYERS = ['straw', 'earth', 'redbrick', 'board', 'tilth', 'litter', 'turf', 'mire']  # the last four are its ground (tilth.py), 12 to 15

# The Ferry School's own, in the same place on a night there; the last three are painted by schoolroom.py and carry height in the third channel of `orm`, as the abbey's do.
SCHOOL_LAYERS = ['lime', 'tarred', 'sett', 'slate', 'deal', 'sheets', 'desk']

# The Round's four, in the same place on a night there.
SNOW_LAYERS = ['snow', 'cob', 'trodden', 'weathered']          # the last was ice, which the Round's own ground has now (ground_snow.py): what stands about there is timber (kit_yard.py)

# The abbey's own ten (abbey_*.ktx2; the last six are painted by masonry.py), in the same place on a night there. Their third channel of `orm` is not metal but height, 0 to 1
# over HEIGHT_MM of docs/ART.md: what wax, water and dirt go by when they fill the low places first (engine/hallfloor.ts).
ABBEY_LAYERS = ['flag', 'grit', 'pour', 'furnace', 'wall_foot', 'wall_foot2', 'wall_head', 'core', 'timber', 'carved']
