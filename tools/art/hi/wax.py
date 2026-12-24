"""What the abbey's dead share: wax that runs, skulls, hands, ropes. Fields in metres for hi.sculpt()."""
import math
import numpy as np
from scipy.spatial import cKDTree
from hi import V, ball, limb, lerp, noise, norm, sat, smax, smin, smooth

def grad(field, p, e=.004):
    p = np.asarray(p, np.float32); g = np.zeros_like(p)
    for k in range(3): d = np.zeros(3, np.float32); d[k] = e; g[:, k] = field(p + d) - field(p - d)
    return norm(g)

def run_down(field, starts, length=.35, r0=.011, r1=.006, seed=0, step=.006, hang=.10, lift=.3, down=(0, -1, 0)):
    """Wax that is poured on a body: from every start it follows the skin downhill, and where the skin turns under it lets go and hangs. Gives beads: centres, radii, and how far along its strand each one is (0..1)."""
    down = V(*down); p = np.asarray(starts, np.float32).copy(); n = len(p); rnd = noise(np.c_[np.arange(n) * 1.37, np.zeros(n), np.zeros(n)] + seed, 1.0, 7); L = length * (.35 + 1.0 * noise(np.c_[np.arange(n) * .77, np.ones(n) * 3.3, np.zeros(n)] + seed, 1.0, 9)); H = hang * (.25 + 1.2 * noise(np.c_[np.arange(n) * 1.9, np.ones(n) * 5.1, np.zeros(n)] + seed, 1.0, 11))
    R = lerp(r1, r0, rnd); free = np.zeros(n, bool); left = L.copy(); out_p, out_r, out_t, ids = [], [], [], []; done = np.zeros(n, bool)
    for s in range(int((length * 1.4 + hang * 1.5) / step)):
        t = 1 - left / np.maximum(L, 1e-6); live = ~done
        if not live.any(): break
        g = grad(field, p); d = field(p); under = g @ down   # 1: the skin faces the ground
        wob = np.stack([noise(p * 1.0 + V(7, 0, 0), 22, seed + 1) - .5, np.zeros(n), noise(p + V(0, 0, 9), 22, seed + 2) - .5], 1) * .55
        letgo = (~free) & (((under > .72) & (s > 3)) | (left <= 0)); free |= letgo; left[letgo] = np.minimum(H[letgo], .5); L[letgo] = np.maximum(left[letgo], 1e-4)
        t = np.where(free, 1 - left / L, t); r = np.where(free, R * lerp(1.0, .34, sat(t * 1.1)) + R * .62 * np.exp(-((t - .97) / .075) ** 2) * (L > .02), R * (1 + .10 * np.sin(s * .19 + rnd * 40)) * lerp(1.15, .85, sat(t)))
        out_p.append(p[live].copy()); out_r.append(r[live]); out_t.append(np.where(free, 1 + t, t)[live]); ids.append(np.where(live)[0])
        along = down - g * under[:, None]; v = np.where(free[:, None], down + wob * .06, norm(along + wob * .7)); p = np.where(live[:, None], p + norm(v) * step, p)
        keep = ~free & live; g2 = grad(field, p); p[keep] -= (g2 * (field(p) - R * lift)[:, None])[keep]; left[live] -= step; done |= free & (left <= 0)
    return np.concatenate(out_p).astype(np.float32), np.concatenate(out_r).astype(np.float32), np.concatenate(out_t).astype(np.float32)

class Beads:
    """A field round many small balls that run into each other."""
    def __init__(s, p, r, k=.006, near=6): s.p, s.r, s.k, s.near = np.asarray(p), np.asarray(r), k, min(near, len(p)); s.tree = cKDTree(s.p)
    def __call__(s, q):
        d, i = s.tree.query(q, k=s.near, workers=2); d = d.reshape(len(q), -1) - s.r[i].reshape(len(q), -1); m = d.min(1, keepdims=True); return (m[:, 0] - s.k * np.log(np.exp(-(d - m) / s.k).sum(1))).astype(np.float32)

def turn(p, at, pitch=0, yaw=0, roll=0):
    """Points into the frame of something that sits at `at` and is turned (degrees)."""
    a, b, c = (math.radians(x) for x in (pitch, yaw, roll)); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]); return ((p - V(*at)) @ (Y @ X @ Z).astype(np.float32)).astype(np.float32)

def skull(q, mouth=.03, gaunt=1.0, nose=True):
    """A dead face, dried to the bone. q: in the head's own frame, metres: the middle of the skull at 0, facing +Z, chin about 0.125 below. Gives (field, dark): dark is 0..1 inside sockets, nose and mouth."""
    x = np.abs(q[:, 0]); s = np.stack([x, q[:, 1], q[:, 2]], 1); m = mouth
    d = ball(q, (0, .028, -.012), (.077, .088, .096)); d = smin(d, ball(q, (0, -.012, .042), (.058, .062, .050)), .03)              # brainpan, face
    d = smin(d, ball(s, (.047, -.020, .058), (.024, .015, .024)), .018); d = smin(d, limb(s, (.052, -.020, .055), (.074, -.008, -.005), .010, .009), .012)   # cheekbones and their arch
    d = smin(d, limb(s, (.012, .022, .092), (.050, .020, .072), .013, .010), .014)                                                   # brow
    d = smax(d, -ball(s, (.057, -.052, .050), (.020, .030, .034)), .022 * gaunt)                                                     # hollow cheeks
    jaw = np.minimum(limb(s, (.060, -.030 - m * .2, .000), (.050, -.072 - m * .7, .022), .012, .013), limb(s, (.050, -.072 - m * .7, .022), (.013, -.092 - m, .074), .014, .016)); jaw = smin(jaw, ball(q, (0, -.092 - m, .074), (.024, .017, .016)), .012); d = smin(d, jaw, .012)
    d = smin(d, limb(q, (0, .012, .094), (0, -.022, .110), .008, .010), .010) if nose else d
    eye = ball(s, (.030, -.002, .092), (.0205, .0170, .030)); hole = smin(limb(s, (.004, -.034, .108), (.009, -.040, .100), .0065, .0075), ball(q, (0, -.030, .112), (.010, .014, .012)), .004); lip = ball(q, (0, -.064 - m * .5, .094), (.027, .008 + m * .52, .030))
    d = smax(d, -eye, .009); d = smax(d, -hole, .004); d = smax(d, -lip, .006)
    for k in range(5):   # teeth, upper and lower
        a = (k + .5) * .0088; z = .087 - a * a * 9; d = np.minimum(d, ball(s, (a, -.0525, z), (.0040, .0085, .0042))); d = np.minimum(d, ball(s, (a, -.077 - m, z - .006), (.0037, .0075, .0040)))
    return d, sat(np.maximum.reduce([smooth(.006, -.006, eye), smooth(.004, -.004, hole), smooth(.006, -.008, lip)]))

def fingers(q, spread=1.0, curl=(20, 35, 25), long=1.0, thin=1.0, thumb=True):
    """A bony right hand; q: wrist at 0, fingers along -Y, back of the hand towards +Z, thumb at +X."""
    d = smin(limb(q, (0, .01, 0), (0, -.045, .002), .021 * thin, .026 * thin), ball(q, (0, -.062, .002), (.036 * thin, .034, .014 * thin)), .015)
    for k, (x, l) in enumerate(((.027, .92), (.0095, 1.05), (-.009, 1.0), (-.026, .80))):
        d = smin(d, limb(q, (x * .55, -.03, .006), (x, -.088, .007), .0065 * thin, .0088 * thin), .006); a = V(x, -.088, .004); ang = 0.0; side = x * 2.4 * spread
        for j, (part, c) in enumerate(zip((.040, .030, .024), curl)):
            ang += math.radians(c); b = a + norm(V(side * .35, -math.cos(ang), -math.sin(ang))) * part * l * long; r = (.0088 - .0012 * j) * thin; d = smin(d, limb(q, a, b, r, r * .84), .004); d = smin(d, ball(q, a, r * 1.17), .003); a = b
        d = smin(d, limb(q, a - (b - a), a + norm(V(0, -math.cos(ang), -math.sin(ang))) * .008, .004, .002), .002)
    if thumb: a, b, c = (.030, -.030, -.004), (.052, -.062, -.020), (.050, -.096, -.036); d = smin(d, smin(limb(q, a, b, .0115 * thin, .0098 * thin), limb(q, b, c, .0096 * thin, .0068 * thin), .004), .010)
    return d

def rope(p, a, b, r=.012, turns=60, phase=0.0):
    """Twisted cord between two points."""
    a, b = V(*a), V(*b); ax = b - a; l = float(np.linalg.norm(ax)); ax = ax / l; u = norm(np.cross(ax, V(.3, .2, .9))); w = np.cross(ax, u); q = p - a; t = q @ ax; an = t * turns + phase; d = 9.
    for k in range(3): c = np.cos(an + k * 2.0944)[:, None] * u + np.sin(an + k * 2.0944)[:, None] * w; d = np.minimum(d, np.linalg.norm(q - np.clip(t, 0, l)[:, None] * ax - c * r * .5, axis=1) - r * .58)
    return d * .8
