"""What some of a kind have and others have not: pieces beside the body, sculpted, baked and painted with it into the same square, and
switched on and off for each body in the vertex shader (docs/LOOK.md, `_PART`). Nothing here costs a draw or a texture.

  hood()      sackcloth over a head, open in front, with a hole that the wick has burnt         candles()  stubs that somebody stood on him
  pan_hat()   the drip pan of a chandelier round the wick                                        wrap()     strips of a winding sheet round the hips
  sheaf()     a bundle of long tapers, tied                                                       chain_()   four links and a hook
  extra(...)  their colours; numbers(tags) and loose(...) the two numbers a corner takes along"""
import numpy as np
from hi import *
import wax

def hood(body, head, wick, face, sink=1.16, gap=.021, seed=3, n=300, m=190):
    """Cloth over a head. body(p): what it lies on, as a field: every thread is found by going in from outside until the body is `gap` away, so whatever is
    hollow under it stays bridged. head: middle of the skull; face: which way he looks (unit vector); sink: how far down it comes. Gives v, f with two sides."""
    head, wick, face = V(*head), V(*wick), V(*face); a = (np.arange(n) / n * 2 * np.pi)[None]; t = np.linspace(0, 1, m)[:, None]
    lift = smooth(.45, 1, t) * 1.50; y = lerp(sink, head[1] + .02, np.clip(t / .55, 0, 1)); o = np.stack([0 * a + 0 * t, y + 0 * a, lerp(-.02, head[2] - .015, np.clip(t / .55, 0, 1)) + 0 * a], -1); d = np.stack([np.sin(a) * np.cos(lift), np.sin(lift) + 0 * a, np.cos(a) * np.cos(lift)], -1)
    low = smooth(head[1] + .08, sink, y) + 0 * a; q = np.stack([np.sin(a) * 1.6 + 0 * t, y * 2.2 + 0 * a, np.cos(a) * 1.6 + 0 * t], -1); fold = 1 - np.abs(np.sin(a * 5 + 3.2 * noise(q, 1.3, seed) + y * 3)); off = gap + (.010 + .036 * low) * fold ** 1.6 + .010 * (noise(q, 7, seed) - .5) + .008 * low
    O, D, F = o.reshape(-1, 3).astype(np.float32), d.reshape(-1, 3).astype(np.float32), off.ravel(); r = np.repeat(lerp(.42, .185, smooth(.25, .60, t)), n, 1).ravel().astype(np.float32)
    for _ in range(26): r = np.maximum(r - (body(O + D * r[:, None]) - F) * .8, .02)
    r = ndi.gaussian_filter(r.reshape(m, n), (1.6, 1.6), mode=('nearest', 'wrap')); v = o + d * r[..., None]; p = v.reshape(-1, 3).astype(np.float32); A = np.repeat(a, m, 0).ravel()
    u = np.stack([np.sin(A), np.cos(A), 0 * A], 1); rag = sink + .02 + .10 * (fbm(u, 2.4, seed + 1, 3) - .42) + .05 * (ridge(u, 6, seed + 2, 2) - .6); w = p - head - face * .10 + V(0, .055, 0); tall = w @ np.cross(face, V(1, 0, 0)); mouth = np.hypot(w[:, 0] / .096, tall / .150) + .06 * (noise(p, 24, 6) - .5)
    gone = (p[:, 1] < rag) | ((mouth < 1) & (w @ face > -.10)) | (np.linalg.norm((p - wick) * V(1, .5, 1), axis=1) < .062 + .016 * (noise(p, 40, 8) - .5)) | (fbm(p, 15, seed + 7, 3) > .765)
    k = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)]); k = k[~gone[k].any(1)]; f = np.concatenate([k[:, :3], k[:, [0, 2, 3]]]); return biggest(*thick(p, f, .012, .0048), 1)

def candles(at, seed=5):
    """at: (x, y, z, height, radius, lean x, lean z) of each, standing on y. Gives the field and its wicks."""
    def f(p):
        d = np.full(len(p), 9., np.float32)
        for i, (x, y, z, l, r, lx, lz) in enumerate(at):
            t = V(x + lx * l, y + l, z + lz * l); q = p + (noise(p, 26, seed + i)[:, None] - .5) * .009; g = limb(q, (x, y - .03, z), t, r * 1.12, r); a = np.arctan2(p[:, 0] - x, p[:, 2] - z)
            g = g - r * .26 * smooth(.45, .95, np.sin(a * 3 + i * 2.1 + 3 * noise(p, 6, seed)) * .5 + .5) * smooth(-.02, .5 * l, p[:, 1] - y); g = smax(g, p[:, 1] - t[1] - .004 * np.sin(a * 2 + i), .006); g = smax(g, -ball(p, t + V(0, .008, 0), (r * .62, r * .5, r * .62)), .004)
            g = smin(g, ball(p, (x, y - .008, z), (r * 1.9, r * .8, r * 1.9)), .018); g = np.minimum(g, limb(p, t - V(0, .012, 0), t + V(.003, .022, 0), .0055, .0042)); d = smin(d, g, .006)
        return d
    return f
def tips(at): return np.array([(x + lx * l, y + l + .012, z + lz * l) for x, y, z, l, r, lx, lz in at], np.float32)

def pan_hat(top, wide=.168, seed=7):
    """An iron drip pan from a chandelier, thrust over the wick, with what has run over its edge."""
    top = V(*top); rs = np.random.default_rng(seed); n = 11; th = np.linspace(0, 2 * np.pi, n, endpoint=False) + rs.uniform(-.2, .2, n); ln = rs.uniform(.035, .150, n); rr = rs.uniform(.0095, .0165, n)
    def f(p):
        q = p - top; q = np.stack([q[:, 0], q[:, 1] + .10 * q[:, 2] - .05 * q[:, 0], q[:, 2]], 1); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); R = wide * (1 + .035 * np.cos(a * 8)); y = q[:, 1] + .020 - .030 * smooth(.55, 1, r / R)
        d = np.hypot(np.maximum(r - R, 0), np.maximum(np.abs(y) - .0045, 0)) - .004; d = np.minimum(d, np.hypot(r - R, y - .003) - .0085); w = np.zeros(len(p), np.float32) + 9
        w = np.hypot(np.maximum(r - R * (.80 + .22 * noise(np.stack([a * 1.7, 0 * a, 0 * a], 1), 1.3, seed)), 0), np.maximum(np.abs(y - .010) - .003, 0)) - .009
        for t, l, k in zip(th, ln, rr): x, z = np.sin(t) * wide, np.cos(t) * wide; g = smin(limb(q, (x, .010, z), (x * 1.02, .006 - l * .6, z * 1.02), k * 1.25, k * .8), limb(q, (x * 1.02, .006 - l * .6, z * 1.02), (x * 1.02, .006 - l, z * 1.02), k * .8, k * .75), .004); w = smin(w, g, .016)
        hole = np.hypot(q[:, 0], q[:, 2]) - .040; return smax(smin(d, w, .004), -hole, .006), smooth(.003, -.001, w - np.minimum(d, .02))
    return f

def wrap(seed=9, rx=.142, rz=.118, z0=-.036, y0=.975):
    """A strip of a winding sheet, wound twice and hanging in tongues: for one who has lost his skirt."""
    n, m = 300, 90; th = (np.arange(n) / n * 2 * np.pi)[None]; t = np.linspace(0, 1, m)[:, None]; y = lerp(y0, .52, t); q = np.stack([np.sin(th) * 2 + 0 * t, np.cos(th) * 2 + 0 * t, 0 * th + t * .6], -1); fold = np.sin(th * 8 + 5 * noise(q, 1.3, seed))
    r = 1 + .16 * t + .16 * fold * smooth(.10, .7, t) + .05 * np.sin(t * 34 + th * 2) * smooth(.5, .1, t); v = np.stack([np.sin(th) * rx * r, y + 0 * th, np.cos(th) * rz * r + z0], -1).reshape(-1, 3)
    f = np.array([[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)])[:, ::-1]; u = np.stack([np.sin(th) + 0 * t, np.cos(th) + 0 * t, 0 * (t + th)], -1).reshape(-1, 3)
    a = np.repeat(np.arctan2(np.sin(th), np.cos(th)), m, 0).ravel(); hem = .80 - .20 * np.exp(-(a / .42) ** 2) - .24 * np.exp(-((np.abs(a) - 2.7) / .45) ** 2) + .16 * (fbm(u, 3.2, seed, 3) - .5) + .05 * (noise(u, 19, 2) - .5)
    f = f[~(v[:, 1] < hem)[f].any(1)]; return thick(v, np.concatenate([f[:, :3], f[:, [0, 2, 3]]]), .011, .0048)

def sheaf(foot, top, n=13, r=.0145, spread=.052, seed=2):
    """Long tapers in a bundle, tied twice: foot and top are the middles of its ends."""
    foot, top = V(*foot), V(*top); rs = np.random.default_rng(seed); k = np.arange(n); a = k * 2.39996; ra = np.sqrt((k + .3) / n) * spread; ends = rs.uniform(-.10, .05, n); d_ = norm(top - foot); s = norm(np.cross(d_, V(0, 0, 1))); u = np.cross(s, d_)
    def f(p):
        d = np.full(len(p), 9., np.float32)
        for i in range(n):
            o = s * np.cos(a[i]) * ra[i] + u * np.sin(a[i]) * ra[i]; A = foot + o * .9; B = top + o * 1.45 + d_ * ends[i]; g = limb(p, A, B, r * 1.15, r * .80); g = np.minimum(g, limb(p, B, B + d_ * .030 + s * .006 * np.sin(i), .0042, .0034)); d = smin(d, g, .004)
        w = (p - foot) @ d_; L = np.linalg.norm(top - foot); c = foot + w[:, None] * d_; rad = np.linalg.norm(p - c, axis=1); tie = 9.
        for h in (.26, .62): tie = np.minimum(tie, np.hypot(np.maximum(np.abs(w - L * h) - .013, 0), rad - spread * (1.08 + .2 * h) - r) - .0095 - .002 * np.sin(np.arctan2((p - c) @ s, (p - c) @ u) * 16))
        return np.minimum(d, tie), smooth(.003, .0, tie)
    return f

def chain_(at, links=5, size=.030):
    at = V(*at)
    def f(p):
        d = np.full(len(p), 9., np.float32); q = p - at
        for i in range(links):
            y = q[:, 1] + size * 1.45 * i; b = (q[:, 0], q[:, 2]) if i % 2 else (q[:, 2], q[:, 0]); d = np.minimum(d, np.hypot(np.hypot(np.maximum(np.abs(y) - size * .35, 0), b[0]) - size * .62, b[1]) - size * .24)
        y = q[:, 1] + size * 1.45 * links + .035; a = np.arctan2(q[:, 2], y); h = np.where((a > -2.4) & (a < 1.9), np.hypot(np.hypot(y, q[:, 2]) - .042, q[:, 0]) - .0095, 9.); return np.minimum(d, h)
    return f

def jagged(field, x0, x1, seed=4):
    """What is left of a beam broken off at x1, from x0 on."""
    return lambda p: smax(smax(field(p) - .0015, x0 - p[:, 0], .002), p[:, 0] - x1 - .085 * (noise(p, (3, 62, 62), seed) - .42) - .03 * (noise(p, (4, 25, 25), seed + 1) - .5), .003)

# ------------------------------------------------------------------------------------------------ colours
def extra(M, tags, col, rough, metal, glow, thin, h, cv, mid, wide, waxes, flames, cloth=((.050, .036, .026), (.150, .112, .074)), seed=1):
    """Paints the pieces whose tags are named here. waxes: pale and dark; flames: tag -> places of its burning wicks."""
    from pour import wax_paint
    P, N, ao = M.P, M.N, M.ao; at = lambda *t: np.isin(M.piece, [tags.index(x) for x in t if x in tags]); pale, dark = (V(*c) for c in waxes)
    def sack(b, a, c0, c1, thread=.0062):
        p = P[b]; x = a * .17; warp, weft = np.sin(x * 2 * np.pi / thread), np.sin(p[:, 1] * 2 * np.pi / thread); q = np.stack([x, p[:, 1], 0 * x], 1); slub = fbm(q, (80, 9, 9), 4, 3) * .5 + fbm(q, (9, 90, 9), 5, 3) * .5; form = smooth(-.55, .5, wide[b] * .7 + mid[b] * .6)
        c = lerp(V(*c0), V(*c1), slub[:, None]) * lerp(.22, 1.35, form)[:, None]; edge = smooth(.35, .9, cv[b]); c = lerp(c, V(*c1) * 1.9, (edge * .35)[:, None]); return c, np.full(len(p), .93), (np.maximum(warp * np.sign(np.sin(p[:, 1] * np.pi / thread)), weft * .8)) * .0007 + (slub - .5) * .0016
    b = at('hood')
    if b.any():
        p = P[b]; a = np.arctan2(p[:, 0], p[:, 2]); c, r, q = sack(b, a, *cloth); w = V(*flames['hood']); d = np.linalg.norm((p - w) * V(1, .8, 1), axis=1); burnt = smooth(.115, .06, d + (fbm(p, 30, 3) - .5) * .05); c = lerp(c, V(.012, .009, .008), burnt[:, None])
        run_ = smooth(.60, .66, fbm(np.stack([a * .9, p[:, 1] * .45, 0 * a], 1), 9, 41 + seed, 2)) * smooth(.30, .10, d); c = lerp(c, pale * .72 * lerp(.55, 1.1, smooth(-.5, .4, mid[b]))[:, None], (run_ * .92)[:, None]); inner = ((p - V(0, p[:, 1].mean(), w[2] - .03)) * V(1, 0, 1) * N[b]).sum(1) < -.006
        c *= np.where(inner, .32, 1)[:, None]; col[b], rough[b], h[b] = c, lerp(r, .34, run_), q + run_ * .003; thin[b] = run_ * .5
    b = at('wrap')
    if b.any(): p = P[b]; c, r, q = sack(b, np.arctan2(p[:, 0], p[:, 2] + .036), (.135, .120, .100), (.34, .305, .25), .0050); low = smooth(.86, .56, p[:, 1] + (fbm(p, 12, 5) - .5) * .3); c = lerp(c, c * V(.36, .20, .13), low[:, None]); col[b], rough[b], h[b] = c, r, q; thin[b] = .16
    for tag in ('candles', 'rack', 'hat', 'sheaf'):
        b = at(tag)
        if not b.any(): continue
        p = P[b]; w = np.asarray(flames.get(tag, [[9, 9, 9]]), np.float32); i = cKDTree(w).query(p)[1]; d = np.linalg.norm(p - w[i], axis=1); c, r, q, soot, gl = wax_paint(p, N[b], cv[b], mid[b], wide[b], ao[b], pale, dark, V(.10, .055, .025), V(9, 9, 9), .05, seed + 2)
        wick = smooth(-.016, -.004, p[:, 1] - w[i][:, 1]) * smooth(.012, .008, np.hypot(p[:, 0] - w[i][:, 0], p[:, 2] - w[i][:, 2])); c = lerp(c, V(.02, .012, .008), (smooth(.035, .012, d) * .8)[:, None]); t = np.full(len(p), .7)
        lit = (i * 7 % 5 < 3).astype(np.float32); glow[b] = np.maximum(wick * lit, .16 * lit * np.exp(-(d / .045) ** 2)); thin[b] = t; metal[b] = 0; m = M.mask[b][:, 0]
        if tag == 'hat': rust = smooth(.45, .7, fbm(p, 30, 3)); ir = lerp(V(.055, .053, .055), V(.12, .050, .022), rust[:, None]); ir = lerp(ir, V(.34, .33, .32), (smooth(.2, .7, cv[b]) * .6)[:, None]); c = lerp(ir, c, m[:, None]); r = lerp(lerp(.42, .85, rust), r, m); metal[b] = lerp(.9, .15, rust) * (1 - m); thin[b] = t * m; q = q * m + (1 - m) * (fbm(p, 70, 3) - .5) * .002; glow[b] = 0
        if tag == 'sheaf': c = lerp(c, pale * .8, .5); tie = V(.20, .145, .080) * lerp(.4, 1.2, smooth(-.5, .4, mid[b]))[:, None]; c = lerp(c * lerp(.8, 1.05, noise(np.stack([p[:, 0], 0 * p[:, 0], p[:, 2]], 1), 60, 4))[:, None], tie, m[:, None]); r = lerp(r, .9, m); thin[b] = t * (1 - m); glow[b] = 0
        col[b], rough[b], h[b] = c * 1.25, r, q; M.ao[b] = np.maximum(M.ao[b], .66)          # they stand free: what the grid of the occlusion takes for a wall is their neighbour
    b = at('chain')
    if b.any(): p = P[b]; rust = smooth(.35, .7, fbm(p, 60, 3)); c = lerp(V(.075, .072, .074), V(.14, .058, .024), rust[:, None]); c = lerp(c, V(.42, .40, .38), (smooth(.2, .7, cv[b]) * .7)[:, None]); col[b], rough[b], metal[b] = c, lerp(.38, .8, rust), lerp(.95, .2, rust); h[b] = (fbm(p, 120, 3) - .5) * .001
    b = at('stump')
    if b.any(): p = P[b]; g = fbm(p, (4, 60, 60), 3, 4); torn = smooth(.02, .06, np.abs(p[:, 0]) - .60); c = lerp(lerp(V(.075, .045, .026), V(.20, .135, .085), g[:, None]), V(.36, .245, .13) * lerp(.35, 1.2, g)[:, None], torn[:, None]); col[b], rough[b] = c, .85; h[b] = (g - .5) * .004
def twins(L, tags, tag, by, name):
    """`tag` once more, `by` metres away, in the same place of the picture."""
    k = tags.index(tag); at = np.where(L.piece == k)[0]; new = np.full(len(L.v), -1); new[at] = np.arange(len(at)) + len(L.v); f = L.f[L.piece[L.f[:, 0]] == k]; L.f = np.r_[L.f, new[f]]; L.v = np.r_[L.v, L.v[at] + np.asarray(by)]; L.n = np.r_[L.n, L.n[at]]; L.uv = np.r_[L.uv, L.uv[at]]; L.piece = np.r_[L.piece, np.full(len(at), len(tags))]; return tags + [name]
def apart(L, tags, tag, where, name):
    """Cuts a piece in two where `where(v)` is true for a whole triangle's middle: those become `name`. Corners on the cut are doubled."""
    k = tags.index(tag); own = L.piece[L.f[:, 0]] == k; far = own & where(L.v[L.f].mean(1)); at = np.unique(L.f[far]); keep = np.unique(L.f[~far]); both = np.intersect1d(at, keep); alone = np.setdiff1d(at, keep); new = np.arange(len(L.v)); new[both] = np.arange(len(both)) + len(L.v)
    f = L.f.copy(); f[far] = new[f[far]]; L.f = f; L.v = np.r_[L.v, L.v[both]]; L.n = np.r_[L.n, L.n[both]]; L.uv = np.r_[L.uv, L.uv[both]]; L.piece = np.r_[L.piece, np.full(len(both), len(tags))]; L.piece[alone] = len(tags); return tags + [name]
