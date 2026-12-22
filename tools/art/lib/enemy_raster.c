/* A tiny software renderer for previews: two shadowed suns (warm key, cold rim), small point lights, vertex data as in
   the art contract. It exists because looking at two hundred poses has to take seconds, not minutes. */
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef float f;
typedef struct { f x, y, z; } v3;
static v3 V(f x, f y, f z) { v3 r = {x, y, z}; return r; }
static f dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static v3 nrm(v3 a) { f l = sqrtf(dot(a, a)) + 1e-12f; return V(a.x / l, a.y / l, a.z / l); }
static f cl(f x, f a, f b) { return x < a ? a : x > b ? b : x; }

/* m: 3x4 world to (screen x, screen y, depth); persp > 0 divides by 1 + depth/persp */
static void proj(const f *m, f persp, const f *p, f *o) {
  for (int i = 0; i < 3; i++) o[i] = m[i * 4] * p[0] + m[i * 4 + 1] * p[1] + m[i * 4 + 2] * p[2] + m[i * 4 + 3];
  if (persp > 0) { f w = 1.f / (1.f + o[2] / persp); o[0] *= w; o[1] *= w; }
}

static void depth(const f *P, const int *T, int nt, const f *m, int n, f *z) {
  for (int i = 0; i < n * n; i++) z[i] = 1e9f;
  for (int t = 0; t < nt; t++) {
    f a[3], b[3], c[3];
    proj(m, 0, P + 3 * T[t * 3], a); proj(m, 0, P + 3 * T[t * 3 + 1], b); proj(m, 0, P + 3 * T[t * 3 + 2], c);
    f A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (fabsf(A) < 1e-9f) continue;
    int x0 = (int)cl(fminf(a[0], fminf(b[0], c[0])), 0, n - 1), x1 = (int)cl(fmaxf(a[0], fmaxf(b[0], c[0])) + 1, 0, n - 1);
    int y0 = (int)cl(fminf(a[1], fminf(b[1], c[1])), 0, n - 1), y1 = (int)cl(fmaxf(a[1], fmaxf(b[1], c[1])) + 1, 0, n - 1);
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      f px = x + .5f, py = y + .5f;
      f u = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / A, v = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / A, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      f d = u * a[2] + v * b[2] + w * c[2];
      if (d < z[y * n + x]) z[y * n + x] = d;
    }
  }
}

static f lit(const f *m, const f *z, int n, v3 p, f bias) {
  f q[3], s = 0; f pp[3] = {p.x, p.y, p.z}; proj(m, 0, pp, q);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    int x = (int)(q[0] + i * 1.3f), y = (int)(q[1] + j * 1.3f);
    s += (x < 0 || y < 0 || x >= n || y >= n || z[y * n + x] > q[2] - bias) ? 1 : 0;
  }
  return s / 9;
}

static v3 shade(v3 p, v3 n, v3 v, const f *c, f ao, const f *m, const f *suns, int ns, const f *sm, const f *sz, int sn, const f *pt, int np, const f *amb, int flr) {
  v3 o; f up = n.y * .5f + .5f; ao = .2f + .8f * ao;
  f k = .35f + .65f * up; (void)flr;
  o = V(amb[0] * c[0] * k * ao, amb[1] * c[1] * k * ao, amb[2] * c[2] * k * ao);
  f r = cl(m[0], .15f, 1), al = r * r, nv = cl(dot(n, v), .05f, 1), dm = 1 - m[1];
  for (int i = 0; i < ns + np; i++) {
    v3 l, lc; f w;
    if (i < ns) { const f *s = suns + i * 6; l = V(s[0], s[1], s[2]); lc = V(s[3], s[4], s[5]); w = lit(sm + i * 12, sz + (size_t)i * sn * sn, sn, V(p.x + n.x * .012f, p.y + n.y * .012f, p.z + n.z * .012f), .015f); }
    else { const f *q = pt + (i - ns) * 6; l = V(q[0] - p.x, q[1] - p.y, q[2] - p.z); f d2 = dot(l, l); if (d2 > 4) continue; l = nrm(l); lc = V(q[3], q[4], q[5]); w = (1 - d2 / 4) / (d2 + .02f); }
    f nl = dot(n, l), t = m[3] * .45f;
    f df = fmaxf((nl + t) / (1 + t), 0) * w * (i < ns ? .6f + .4f * ao : ao), back = fmaxf(-nl, 0) * m[3] * .25f;
    v3 h = nrm(V(l.x + v.x, l.y + v.y, l.z + v.z)); f nh = fmaxf(dot(n, h), 0), nl2 = cl(nl, 0, 1);
    f D = al * al / (3.1416f * powf(nh * nh * (al * al - 1) + 1, 2)), G = .5f / (nl2 * (nv * (1 - al) + al) + nv * (nl2 * (1 - al) + al) + 1e-4f);
    f fr = powf(1 - fmaxf(dot(h, v), 0), 5), sp = D * G * nl2 * w * ao * 3.14f;
    f F0[3]; for (int j = 0; j < 3; j++) { F0[j] = .04f * dm + c[j] * m[1] * 3.f; F0[j] += (1 - F0[j]) * fr; }
    o.x += lc.x * (c[0] * dm * (df + back * 1.6f) + F0[0] * sp); o.y += lc.y * (c[1] * dm * (df + back) + F0[1] * sp); o.z += lc.z * (c[2] * dm * (df + back * .5f) + F0[2] * sp);
  }
  o.x += m[2] * 2.6f; o.y += m[2] * .95f; o.z += m[2] * .2f;
  return o;
}

/* img: h*w*3 linear */
void render(const f *P, const f *N, const f *C, const f *M, int nv, const int *T, int nt, const f *cam, f persp, const f *eye, const f *view, int w, int h,
            const f *suns, int ns, const f *sm, int sn, const f *pt, int np, const f *amb, const f *ground, f *img) {
  f *sz = malloc(sizeof(f) * sn * sn * (ns ? ns : 1)), *Z = malloc(sizeof(f) * w * h), *S = malloc(sizeof(f) * 3 * nv);
  for (int i = 0; i < ns; i++) depth(P, T, nt, sm + i * 12, sn, sz + (size_t)i * sn * sn);
  for (int i = 0; i < w * h; i++) Z[i] = 1e9f;
  for (int i = 0; i < nv; i++) proj(cam, persp, P + 3 * i, S + 3 * i);
  f gm[4] = {ground[3], 0, 0, 0};
  /* the floor: solve for y = 0 along each pixel's ray, two samples of the projection give the ray */
  f det = cam[0] * (cam[5] * cam[10] - cam[6] * cam[9]) - cam[1] * (cam[4] * cam[10] - cam[6] * cam[8]) + cam[2] * (cam[4] * cam[9] - cam[5] * cam[8]);
  f iv[9] = {(cam[5] * cam[10] - cam[6] * cam[9]) / det, (cam[2] * cam[9] - cam[1] * cam[10]) / det, (cam[1] * cam[6] - cam[2] * cam[5]) / det,
             (cam[6] * cam[8] - cam[4] * cam[10]) / det, (cam[0] * cam[10] - cam[2] * cam[8]) / det, (cam[2] * cam[4] - cam[0] * cam[6]) / det,
             (cam[4] * cam[9] - cam[5] * cam[8]) / det, (cam[1] * cam[8] - cam[0] * cam[9]) / det, (cam[0] * cam[5] - cam[1] * cam[4]) / det};
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    v3 q[2];
    for (int k = 0; k < 2; k++) {
      f d = k * 10.f, wd = persp > 0 ? 1 + d / persp : 1, a = (x + .5f) * wd - cam[3], b = (y + .5f) * wd - cam[7], c = d - cam[11];
      q[k] = V(iv[0] * a + iv[1] * b + iv[2] * c, iv[3] * a + iv[4] * b + iv[5] * c, iv[6] * a + iv[7] * b + iv[8] * c);
    }
    f t = q[0].y / (q[0].y - q[1].y + 1e-9f);
    v3 p = V(q[0].x + (q[1].x - q[0].x) * t, 0, q[0].z + (q[1].z - q[0].z) * t), v = persp > 0 ? nrm(V(eye[0] - p.x, eye[1] - p.y, eye[2] - p.z)) : V(view[0], view[1], view[2]);
    v3 c = shade(p, V(0, 1, 0), v, ground, 1, gm, suns, ns, sm, sz, sn, pt, np, amb, 1);
    f *o = img + 3 * (y * w + x); o[0] = c.x; o[1] = c.y; o[2] = c.z; Z[y * w + x] = t * 10.f;
  }
  for (int t = 0; t < nt; t++) {
    int ia = T[t * 3], ib = T[t * 3 + 1], ic = T[t * 3 + 2]; const f *a = S + 3 * ia, *b = S + 3 * ib, *c = S + 3 * ic;
    f A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (A >= -1e-9f) continue; /* back faces are culled, as in the game: holes must show here first */
    int x0 = (int)cl(fminf(a[0], fminf(b[0], c[0])), 0, w - 1), x1 = (int)cl(fmaxf(a[0], fmaxf(b[0], c[0])) + 1, 0, w - 1);
    int y0 = (int)cl(fminf(a[1], fminf(b[1], c[1])), 0, h - 1), y1 = (int)cl(fmaxf(a[1], fmaxf(b[1], c[1])) + 1, 0, h - 1);
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      f px = x + .5f, py = y + .5f;
      f u = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / A, v = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / A, q = 1 - u - v;
      if (u < 0 || v < 0 || q < 0) continue;
      f d = u * a[2] + v * b[2] + q * c[2];
      if (d >= Z[y * w + x]) continue;
      Z[y * w + x] = d;
      f p[3], n[3], cc[4], m[4];
      for (int k = 0; k < 3; k++) { p[k] = u * P[ia * 3 + k] + v * P[ib * 3 + k] + q * P[ic * 3 + k]; n[k] = u * N[ia * 3 + k] + v * N[ib * 3 + k] + q * N[ic * 3 + k]; }
      for (int k = 0; k < 4; k++) { cc[k] = u * C[ia * 4 + k] + v * C[ib * 4 + k] + q * C[ic * 4 + k]; m[k] = u * M[ia * 4 + k] + v * M[ib * 4 + k] + q * M[ic * 4 + k]; }
      v3 pp = V(p[0], p[1], p[2]), vv = persp > 0 ? nrm(V(eye[0] - p[0], eye[1] - p[1], eye[2] - p[2])) : V(view[0], view[1], view[2]);
      v3 r = shade(pp, nrm(V(n[0], n[1], n[2])), vv, cc, cc[3], m, suns, ns, sm, sz, sn, pt, np, amb, 0);
      f *o = img + 3 * (y * w + x); o[0] = r.x; o[1] = r.y; o[2] = r.z;
    }
  }
  free(sz); free(Z); free(S);
}
