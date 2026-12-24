"""Fewer, larger islands than xatlas makes on lumpy wax (12 triangles each there, about 60 here), and a tight square.

    L = low(pieces, size=1024)         the same answer as hi.low; Piece.charts: how many islands it starts with (None: by its triangles)

1. grow(): faces gather round seeds that look the same way (normals smoothed first, so that a drip is no border), Lloyd's way.
2. Blender opens every patch with least stretch. A patch that lies over itself is cut in two and opened again.
3. Every island gets room by its size in metres times the piece's density, and xatlas packs their true outlines (tight=True: ours, a minute, a fifth more room)."""
import heapq, math, time
import numpy as np
import hi
from hi import Low, norm, vnormals, fewer, fresh, obj, only


def _near(f):
    """Which faces share an edge: (m, 3), -1 at a rim."""
    e = np.sort(np.stack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1).reshape(-1, 2), 1); o = np.lexsort((e[:, 1], e[:, 0])); s = e[o]; same = (s[1:] == s[:-1]).all(1); out = np.full(len(e), -1); i = np.where(same)[0]; out[o[i]], out[o[i + 1]] = o[i + 1] // 3, o[i] // 3; return out.reshape(-1, 3)

def grow(v, f, n, soft=6, near=None, spread=.35, rounds=7):
    near = _near(f) if near is None else near; c = v[f].mean(1); N = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); A = np.linalg.norm(N, axis=1) / 2; S = N.copy(); idx = np.where(near < 0, np.arange(len(f))[:, None], near)
    for _ in range(soft): S = S * .4 + S[idx].sum(1) * .2
    S = norm(S); size = math.sqrt(A.sum() / n); label = np.full(len(f), -1); rs = np.random.default_rng(1); seeds = [int(rs.integers(len(f)))]
    for _ in range(n - 1): d = np.min([((S - S[k]) ** 2).sum(1) + spread * ((c - c[k]) ** 2).sum(1) / size ** 2 * .35 for k in seeds], 0); seeds.append(int(d.argmax()))          # the farthest from all so far
    for r in range(rounds):
        label[:] = -1; q = []; sn, sc = S[seeds], c[seeds]
        for k, s in enumerate(seeds): heapq.heappush(q, (0.0, s, k))
        while q:
            d, i, k = heapq.heappop(q)
            if label[i] >= 0: continue
            label[i] = k
            for j in near[i]:
                if j >= 0 and label[j] < 0: heapq.heappush(q, (d * .6 + float(((S[j] - sn[k]) ** 2).sum() + spread * ((c[j] - sc[k]) ** 2).sum() / size ** 2), int(j), k))
        for i in np.where(label < 0)[0]:          # loose shells
            if label[i] >= 0: continue
            k = len(seeds); seeds.append(int(i)); st = [int(i)]
            while st:
                x = st.pop()
                if label[x] >= 0: continue
                label[x] = k; st += [int(j) for j in near[x] if j >= 0 and label[j] < 0]
        if r < rounds - 1:
            for k in range(len(seeds)):
                m = np.where(label == k)[0]
                if len(m): a = A[m][:, None]; mn = norm((S[m] * a).sum(0)); mc = (c[m] * a).sum(0) / a.sum(); seeds[k] = int(m[(((S[m] - mn) ** 2).sum(1) + spread * ((c[m] - mc) ** 2).sum(1) / size ** 2).argmin()])
    for _ in range(6):          # straight borders pack better than ragged ones: a face with two neighbours of another patch goes over to it
        l = np.where(near < 0, -1 - np.arange(3), label[near]); two = np.where((l[:, 0] == l[:, 1]) | (l[:, 0] == l[:, 2]), l[:, 0], np.where(l[:, 1] == l[:, 2], l[:, 1], -1)); go = (two >= 0) & (two != label) & (np.random.default_rng(_).uniform(size=len(label)) < .6); label = np.where(go, two, label)
    # what has been cut off from its patch is one of its own
    out = np.full(len(f), -1); k = 0
    for i in range(len(f)):
        if out[i] >= 0: continue
        st = [i]; out[i] = k
        while st:
            for j in near[st.pop()]:
                if j >= 0 and out[j] < 0 and label[j] == label[i]: out[j] = k; st.append(int(j))
        k += 1
    return out

def _open(v, f, label):
    """uv per corner (m, 3, 2) with every patch opened on its own."""
    b = fresh(); key = f + (label[:, None] * len(v)); u, i = np.unique(key, return_inverse=True); o = obj(v[u % len(v)], i.reshape(-1, 3), 'u'); only(o); me = o.data
    if len(me.polygons) != len(f): raise ValueError('Blender dropped faces')
    me.uv_layers.new(name='uv'); b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=False, correct_aspect=False, margin=0, iterations=24, no_flip=True); b.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(f) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2).astype(float); N = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(label.max() + 1):          # what Blender could not open (closed shells) is seen from its broad side
        m = label == k; e, g = uv[m][:, 1] - uv[m][:, 0], uv[m][:, 2] - uv[m][:, 0]; a = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0])
        if (a < 1e-12).mean() > .3 or not np.isfinite(a).all(): n = norm(N[m].sum(0) + 1e-9); x = norm(np.cross(n, [.31, .22, .93])); uv[m] = v[f[m]] @ np.stack([x, np.cross(n, x)], 1)
    return uv

def _laps(uv, n=220):
    """Share of an island's own area that lies over itself."""
    lo = uv.reshape(-1, 2).min(0); s = (uv.reshape(-1, 2).max(0) - lo).max(); t = (uv - lo) / max(s, 1e-9) * (n - 1); hits = np.zeros((n, n), int)
    for a in t:
        x0, y0 = np.floor(a.min(0)).astype(int); x1, y1 = np.ceil(a.max(0)).astype(int); x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); d = (a[1, 1] - a[2, 1]) * (a[0, 0] - a[2, 0]) + (a[2, 0] - a[1, 0]) * (a[0, 1] - a[2, 1])
        if abs(d) < 1e-9: continue
        p = ((a[1, 1] - a[2, 1]) * (x - a[2, 0]) + (a[2, 0] - a[1, 0]) * (y - a[2, 1])) / d; q = ((a[2, 1] - a[0, 1]) * (x - a[2, 0]) + (a[0, 0] - a[2, 0]) * (y - a[2, 1])) / d; ok = (p > .001) & (q > .001) & (p + q < .999); hits[y[ok].clip(0, n - 1), x[ok].clip(0, n - 1)] += 1
    return (hits > 1).sum() / max((hits > 0).sum(), 1)

def _pack(co, f, size, gap):
    import xatlas
    m = float((co.max(0) - co.min(0)).max()) or 1.0; e, g = co[f[:, 1]] - co[f[:, 0]], co[f[:, 2]] - co[f[:, 0]]; area = float(np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]).sum() / 2); lo, top, best = .3, .95, None
    for _ in range(9):
        share = lo if best is None and _ == 0 else (lo + top) / 2; k = size * math.sqrt(share / area); q = xatlas.Atlas(); q.add_uv_mesh((co * k).astype(np.float32), f.astype(np.uint32)); c = xatlas.ChartOptions(); o = xatlas.PackOptions(); o.resolution = size; o.padding = gap; o.bilinear = True; o.rotate_charts = True; o.bruteForce = size <= 1024; o.create_image = False; o.texels_per_unit = 1.0; q.generate(c, o)
        if q.atlas_count > 1 or max(q.width, q.height) > size: top = share; continue
        lo = share; mp, _f, uv = q[0]; best = (mp.astype(int), uv * [q.width / size, q.height / size]); 
    if best is None: raise ValueError('the islands do not fit')
    out = np.zeros_like(co); out[best[0]] = best[1]; return out

def _tight(co, f, size, gap, R=512, lo=.52, top=.78, tries=4):
    """Largest first, every island in eight directions, wherever it fits lowest: slower than xatlas, and a fifth more room for everything."""
    from scipy.fft import irfft2, rfft2; from PIL import Image, ImageDraw
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e_ = np.concatenate([f[:, :2], f[:, 1:]]); n, lab = connected_components(coo_matrix((np.ones(len(e_)), (e_[:, 0], e_[:, 1])), (len(co), len(co))), directed=False); fl = lab[f[:, 0]]; e, g = co[f[:, 1]] - co[f[:, 0]], co[f[:, 2]] - co[f[:, 0]]; fa = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]) / 2; area = fa.sum(); own = np.bincount(fl, fa, n); best = None; pad = gap * R / size
    P = [(co[lab == k], np.searchsorted(np.where(lab == k)[0], f[fl == k])) for k in range(n)]; ext = np.array([np.ptp(p, 0).max() if len(p) else 0 for p, _ in P]); order = [k for k in np.argsort(-(own + .15 * ext ** 2)) if own[k] > 0]
    for _ in range(tries):
        share = lo if best is None else (lo + top) / 2; k_ = R * math.sqrt(share / area); occ = np.zeros((R, R), np.float32); at = {}; F = None
        for k in order:
            p, t = P[k]; c = p - p.mean(0); base = math.atan2(*np.linalg.svd(c, full_matrices=False)[2][0][::-1]) if len(c) > 2 else 0; found = None; F = rfft2(occ, workers=2) if F is None else F
            for q in range(8):
                an = -base + q * math.pi / 4; rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]]); x = c @ rot * k_; m0 = x.min(0) - pad / 2 - .5; x = x - m0; w, h = np.ceil(x.max(0) + pad / 2 + .5).astype(int)
                if w >= R or h >= R: continue
                im = Image.new('L', (int(w), int(h))); d = ImageDraw.Draw(im)
                for tr in x[t]: d.polygon([tuple(z - .5) for z in tr], fill=1, outline=1)
                m = np.asarray(im, np.float32); m = hi.ndi.maximum_filter(m, 3) if pad > 1 else m; full = np.zeros((R, R), np.float32); full[:h, :w] = m; free = irfft2(F * np.conj(rfft2(full, workers=2)), (R, R), workers=2)[:R - h, :R - w] < .5
                if not free.any(): continue
                y, xx = np.where(free); s_ = np.maximum(y + h, xx + w) + .02 * (y + xx); j = s_.argmin()
                if found is None or s_[j] < found[0]: found = (s_[j], y[j], xx[j], m, rot, m0)
            if found is None: at = None; break
            _s, y, x0, m, rot, m0 = found; occ[y:y + m.shape[0], x0:x0 + m.shape[1]] = np.maximum(occ[y:y + m.shape[0], x0:x0 + m.shape[1]], m); F = None; at[k] = (rot, m0, x0, y)
        if at is None:
            top = share
            if best is None: lo, top = lo - .08, share
            continue
        lo = share; best = np.zeros_like(co)
        for k in order: rot, m0, x0, y = at[k]; p = P[k][0]; best[lab == k] = ((p - p.mean(0)) @ rot * k_ - m0 + [x0, y]) / R
    return _pack(co, f, size, gap) if best is None else best

def low(pieces, size=1024, gap=3, each=80, lap=.012, tight=False):
    t0 = time.time(); vs, ns, fs, us, ls, ps, ds, nv, nl = [], [], [], [], [], [], [], 0, 0
    for k, p in enumerate(pieces):
        a, b = p.low if p.low is not None else fewer(p.v, p.f, p.tris); b = b[(b[:, 0] != b[:, 1]) & (b[:, 1] != b[:, 2]) & (b[:, 0] != b[:, 2])]; b = b[np.sort(np.unique(np.sort(b, 1), axis=0, return_index=True)[1])]; ar = np.linalg.norm(np.cross(a[b[:, 1]] - a[b[:, 0]], a[b[:, 2]] - a[b[:, 0]]), axis=1); b = b[ar > 1e-10]
        n = getattr(p, 'charts', None) or max(1, round(len(b) / each)); label = grow(a, b, n); uv = _open(a, b, label); near = _near(b)
        for turn in range(5):
            bad = [q for q in range(label.max() + 1) if (label == q).sum() > 3 and _laps(uv[label == q]) > lap]
            if not bad: break
            for q in bad: m = np.where(label == q)[0]; back = np.full(len(b), -1); back[m] = np.arange(len(m)); nn = np.where(near[m] >= 0, back[near[m]], -1); s = grow(a, b[m], 2, 2, nn); label[m] = np.where(s == 0, q, label.max() + s)
            uv = _open(a, b, label)
        vs.append(a); ns.append(vnormals(a, b)); fs.append(b + nv); us.append(uv); ls.append(label + nl); ps.append(np.full(len(b), k)); ds.append(np.full(len(b), p.density)); nv += len(a); nl += label.max() + 1
    V, N, F, U, lab, P, D = map(np.concatenate, (vs, ns, fs, us, ls, ps, ds)); A = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) / 2; e, g = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; B = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]) / 2; sa, sb = np.bincount(lab, A * D ** 2), np.bincount(lab, B); U = U * np.sqrt(sa / np.maximum(sb, 1e-12))[lab][:, None, None]
    # one corner for every place and island
    key = lab[:, None] * nv + F; u, i = np.unique(key, return_inverse=True); i = i.reshape(-1, 3); co = np.zeros((len(u), 2)); co[i.ravel()] = U.reshape(-1, 2)
    co = (_tight if tight else _pack)(co, i, size, gap)
    L = Low(); L.v, L.n, L.uv, L.f = V[u % nv], N[u % nv], np.clip(co, .5 / size, 1 - .5 / size), i; pf = np.zeros(len(u), int); pf[i.ravel()] = np.repeat(P, 3); L.piece = pf; t = L.uv[L.f]; e, g = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; L.used = float(np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]).sum() / 2)
    print(f'low: {len(L.f)} triangles, {len(L.v)} corners, {L.used:.0%} of the square used, {lab.max() + 1} islands, {time.time() - t0:.0f} s'); return L
