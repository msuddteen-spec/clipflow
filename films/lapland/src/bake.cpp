// Light bake: lamp light with shadows and two bounces per vertex, sky visibility in 24 directions for ground, houses and every tree, and the lamp glow in the air.
// bake datadir [quality 1]
#include "scene.h"
struct Grid { float c = 10; int nx = 72, nz = 58; vector<vector<u32>> g; void make(vector<Lamp> &L) { g.resize(nx * nz); for (u32 i = 0; i < L.size(); i++) for (int z = 0; z < nz; z++) for (int x = 0; x < nx; x++) { float ax = -435 + x * c, az = -165 + z * c, dx = max(0.f, max(ax - L[i].p.x, L[i].p.x - ax - c)), dz = max(0.f, max(az - L[i].p.z, L[i].p.z - az - c)); if (dx * dx + dz * dz < L[i].range * L[i].range) g[z * nx + x].push_back(i); } } const vector<u32> *at(V p) { int x = floorf((p.x + 435) / c), z = floorf((p.z + 165) / c); return x < 0 || z < 0 || x >= nx || z >= nz ? nullptr : &g[z * nx + x]; } };
int main(int c, char **a) {
  World W; W.load(a[1]); float Q = c > 2 ? atof(a[2]) : 1; double t0 = omp_get_wtime(); auto say = [&](const char *s) { fprintf(stderr, "%6.1fs %s\n", omp_get_wtime() - t0, s); }; W.build([&](const Tree &t) { return hypotf(t.p.x, t.p.z) < 420 ? 1 : 2; }); say("scene"); Grid G; G.make(W.lamps); auto &L = W.lamps; size_t ng = W.gv.size(), nv = W.vv.size(), nt = W.trees.size();
  auto direct = [&](V p, V n, Rng &R, V &dd) { V e{0, 0, 0}; const vector<u32> *cl = G.at(p); if (!cl) return e; static thread_local vector<std::pair<float, u32>> C; C.clear(); float tot = 0; for (u32 l : *cl) { V d = L[l].p - p; float r2 = dot(d, d), rg = L[l].range; if (r2 > rg * rg) continue; float r = sqrtf(r2), co = dot(d, n) / r; if (co <= 0) continue; float w = 1 - r / rg, I = lum(L[l].c) * co / max(r2, L[l].r * L[l].r) * w * w; if (I < 4e-5f) continue; C.push_back({I, l}); tot += I; }
    if (C.empty()) return e; auto one = [&](u32 l, float pw) { const Lamp &q = L[l]; V j{R.f() * 2 - 1, R.f() * 2 - 1, R.f() * 2 - 1}, d = q.p + nor(j) * q.r - p; float r2 = dot(d, d), r = sqrtf(r2); V w = d * (1 / r); float co = dot(w, n); if (co <= 0) return; if (r > q.r * 1.3f && World::occluded(W.sc, p, w, r - q.r * 1.15f)) return; float k = max(0.f, 1 - r / q.range); V g = q.c * (co / max(r2, q.r * q.r) * k * k * pw); e += g; dd += w * lum(g); };
    u32 top = min<size_t>(C.size(), 8); std::partial_sort(C.begin(), C.begin() + top, C.end(), [](auto &x, auto &y) { return x.first > y.first; }); float rest = tot; for (u32 k = 0; k < top; k++) { int ns = k < 3 ? 4 : 2; for (int s = 0; s < ns; s++) one(C[k].second, 1.f / ns); rest -= C[k].first; }
    if (C.size() > top && rest > .01f * tot) { const int S = 20; float st = rest / S, x = st * R.f(), ac = 0; u32 k = top; for (int s = 0; s < S; s++) { float tg = x + s * st; while (k < C.size() - 1 && ac + C[k].first < tg) { ac += C[k].first; k++; } one(C[k].second, st / C[k].first); } } return e; };
  // work items: ground (near lamps), village, six-sided probes at four heights of the trees near lamps
  W.gE.assign(ng, {{0, 0, 0}, {0, 0, 0}}); W.vE.assign(nv, {{0, 0, 0}, {0, 0, 0}}); W.tL.assign(nt, -1); vector<u32> tl; for (u32 i = 0; i < nt; i++) { auto *q = G.at(W.trees[i].p); if (q && !q->empty()) { W.tL[i] = tl.size(); tl.push_back(i); } } W.tS.assign(tl.size() * 4, Six{}); static const V AX[6] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}};
  auto pp = [&](const Tree &t, int h, V n) { float H = W.TH[(int)t.kind] * t.s, k = (h + .5f) / 4, r = .22f * H * powf(1 - k, .8f) * .75f + .35f; V o = n.y == 0 ? n * r : V{0, n.y > 0 ? .6f : -.4f, 0}; return V{t.p.x, t.p.y + H * k, t.p.z} + o; };
#pragma omp parallel for schedule(dynamic, 1024)
  for (size_t i = 0; i < ng; i++) { auto &v = W.gv[i]; Rng R{hashu(i + 1)}; W.gE[i].e = direct(v.p + v.n * .02f, v.n, R, W.gE[i].d); }
  say("ground direct");
#pragma omp parallel for schedule(dynamic, 512)
  for (size_t i = 0; i < nv; i++) { auto &v = W.vv[i]; Rng R{hashu(i + 77)}; W.vE[i].e = direct(v.p + v.n * .02f, v.n, R, W.vE[i].d); }
  say("village direct");
#pragma omp parallel for schedule(dynamic, 32)
  for (size_t i = 0; i < tl.size(); i++) for (int h = 0; h < 4; h++) for (int s = 0; s < 6; s++) { Rng R{hash2(i * 24 + h * 6 + s, 5)}; V d{0, 0, 0}; W.tS[i * 4 + h].c[s] = direct(pp(W.trees[tl[i]], h, AX[s]), AX[s], R, d); }
  say("trees direct");
  vector<V> gS(ng), vS(nv); for (size_t i = 0; i < ng; i++) gS[i] = W.gE[i].e; for (size_t i = 0; i < nv; i++) vS[i] = W.vE[i].e; vector<Six> tD = W.tS;
  for (int b = 0; b < 2; b++) { int gr = (b ? 16 : 40) * Q; vector<V> gI(ng, {0, 0, 0}), vI(nv, {0, 0, 0}); vector<Six> tI(W.tS.size());
    auto gather = [&](V p, V n, Rng &R, V &dd) { V t = nor(cross(fabsf(n.y) < .9f ? V{0, 1, 0} : V{1, 0, 0}, n)), q = cross(n, t), e{0, 0, 0}; float o1 = R.f(), o2 = R.f(); for (int s = 0; s < gr; s++) { float u = fmodf((s + .5f) / gr + o1, 1.f), v = fmodf(s * .61803399f + o2, 1.f), r = sqrtf(u), ph = 6.2831853f * v; V w = nor(t * (r * cosf(ph)) + q * (r * sinf(ph)) + n * sqrtf(max(0.f, 1 - u))); auto h = World::ray(p, w, 90); rtcIntersect1(W.sc, &h); if (h.hit.geomID == RTC_INVALID_GEOMETRY_ID) continue; float k = 1 - h.hit.u - h.hit.v; V x{0, 0, 0};
          if (h.hit.instID[0] != RTC_INVALID_GEOMETRY_ID) { int T = W.tL[W.tid[h.hit.instPrimID[0]]]; if (T >= 0) { V P = p + w * h.ray.tfar; const Tree &tr = W.trees[tl[T]]; int hh = min(3, max(0, int((P.y - tr.p.y) / (W.TH[(int)tr.kind] * tr.s) * 4))); x = evalSix((b ? tI : tD)[T * 4 + hh], -w) * V{.62f, .66f, .70f}; } }
          else if (h.hit.geomID == World::GID) { auto &f = W.gt[h.hit.primID]; if (dot(W.gv[f.a].n, w) < 0) x = (gS[f.a] * k + gS[f.b] * h.hit.u + gS[f.c] * h.hit.v) * ALB[SNOW]; }
          else { auto &f = W.vt[h.hit.primID]; if (dot(W.vv[f.a].n, w) < 0) x = (vS[f.a] * k + vS[f.b] * h.hit.u + vS[f.c] * h.hit.v) * ALB[(int)W.vv[f.a].m]; }
          x = x * (1.f / gr); e += x; dd += w * lum(x); } return e; };
    vector<V> gd(ng, {0, 0, 0}), vd(nv, {0, 0, 0}); auto lit = [&](V p) { auto *q = G.at(p); return q && !q->empty(); };
#pragma omp parallel for schedule(dynamic, 1024)
    for (size_t i = 0; i < ng; i++) { auto &v = W.gv[i]; if (!lit(v.p)) continue; Rng R{hash2(i, 11 + b)}; gI[i] = gather(v.p + v.n * .02f, v.n, R, gd[i]); }
#pragma omp parallel for schedule(dynamic, 512)
    for (size_t i = 0; i < nv; i++) { auto &v = W.vv[i]; Rng R{hash2(i, 21 + b)}; vI[i] = gather(v.p + v.n * .02f, v.n, R, vd[i]); }
    if (!b) {
#pragma omp parallel for schedule(dynamic, 32)
      for (size_t i = 0; i < tl.size(); i++) for (int h = 0; h < 4; h++) for (int s = 0; s < 6; s++) { Rng R{hash2(i * 24 + h * 6 + s, 31)}; V d{0, 0, 0}; V g = gather(pp(W.trees[tl[i]], h, AX[s]), AX[s], R, d); W.tS[i * 4 + h].c[s] += g; tI[i * 4 + h].c[s] = g; } }
    for (size_t i = 0; i < ng; i++) { W.gE[i].e += gI[i]; W.gE[i].d += gd[i]; } for (size_t i = 0; i < nv; i++) { W.vE[i].e += vI[i]; W.vE[i].d += vd[i]; } gS.swap(gI); vS.swap(vI); say(b ? "bounce 2" : "bounce 1"); }
  for (auto *A : {&W.gE, &W.vE}) for (auto &x : *A) { float l = lum(x.e); x.d = l > 1e-9f ? x.d * (1 / l) : V{0, 0, 0}; }
  // light smoothing over the ground mesh hides the last of the sampling noise
  { vector<V> A(nv, {0, 0, 0}); vector<float> w(nv, 0); for (auto &f : W.vt) { u32 x[3] = {f.a, f.b, f.c}; for (int i = 0; i < 3; i++) for (int j = 1; j < 3; j++) { A[x[i]] += W.vE[x[(i + j) % 3]].e; w[x[i]] += 1; } } for (size_t i = 0; i < nv; i++) if (w[i] > 0) W.vE[i].e = W.vE[i].e * .6f + A[i] * (.4f / w[i]); }
  { vector<V> A(ng, {0, 0, 0}); vector<float> w(ng, 0); for (auto &f : W.gt) { u32 x[3] = {f.a, f.b, f.c}; for (int i = 0; i < 3; i++) for (int j = 1; j < 3; j++) { A[x[i]] += W.gE[x[(i + j) % 3]].e; w[x[i]] += 1; } } for (size_t i = 0; i < ng; i++) if (w[i] > 0) W.gE[i].e = W.gE[i].e * .5f + A[i] * (.5f / w[i]); }
  // sky visibility
  W.gM.assign(ng * NB, 0); W.vM.assign(nv * NB, 0); W.tM.assign(nt * 4 * NB, 0); int sr = max(1, int(3 * Q));
  auto mask = [&](V p, V n, u8 *o, Rng &R, float tm, int sr) { for (int b = 0; b < NB; b++) { int h = 0, m = 0; for (int s = 0; s < sr; s++) { V d = binDir(b, (s + R.f()) / sr, R.f()); if (n.y != 9 && dot(d, n) <= .01f) continue; m++; h += !World::occluded(W.sc, p, d, tm); } o[b] = m ? 255 * h / m : 0; } };
#pragma omp parallel for schedule(dynamic, 1024)
  for (size_t i = 0; i < ng; i++) { auto &v = W.gv[i]; Rng R{hash2(i, 41)}; mask(v.p + v.n * .03f, v.n, &W.gM[i * NB], R, 120, sr); }
  say("ground sky");
#pragma omp parallel for schedule(dynamic, 512)
  for (size_t i = 0; i < nv; i++) { auto &v = W.vv[i]; Rng R{hash2(i, 43)}; mask(v.p + v.n * .03f, v.n, &W.vM[i * NB], R, 120, sr); }
  say("village sky");
  // trees: seen from just outside the crown on the side of each direction, so that a tree does not hide its own sky
#pragma omp parallel for schedule(dynamic, 256)
  for (size_t i = 0; i < nt; i++) { auto &t = W.trees[i]; Rng R{hash2(i, 47)}; for (int h = 0; h < 4; h++) { float H = W.TH[(int)t.kind] * t.s, k = (h + .5f) / 4, r = .16f * H * powf(1 - k, .8f) + .5f; for (int b = 0; b < NB; b++) { int m = 0, S = 2; for (int s = 0; s < S; s++) { V d = binDir(b, (s + R.f()) / S, R.f()); V hd = nor({d.x, 0, d.z}); m += !World::occluded(W.sc, V{t.p.x, t.p.y + H * k, t.p.z} + hd * r + V{0, H * .10f * (b / 8), 0}, d, 90); } W.tM[(i * 4 + h) * NB + b] = 255 * m / S; } } }
  say("tree sky"); W.glow.assign(W.gx * W.gy * W.gz, {0, 0, 0});
#pragma omp parallel for schedule(dynamic, 4) collapse(2)
  for (int z = 0; z < W.gz; z++) for (int y = 0; y < W.gy; y++) for (int x = 0; x < W.gx; x++) { V e{0, 0, 0}, p0 = W.g0 + V{(x + .5f) * W.gs, (y + .5f) * W.gh, (z + .5f) * W.gs}; Rng R{hash2(x + y * 4096, z)}; auto *cl = G.at(p0); if (cl) for (u32 l : *cl) { V p = p0 + V{(R.f() - .5f) * W.gs, (R.f() - .5f) * W.gh, (R.f() - .5f) * W.gs}, d = L[l].p - p; float r2 = dot(d, d), r = sqrtf(r2); if (r > L[l].range) continue; float w = 1 - r / L[l].range, I = w * w / (r2 + 1.2f); if (I * lum(L[l].c) < 2e-4f) continue; if (r > .5f && World::occluded(W.sc, p, d * (1 / r), r - L[l].r * 1.2f)) continue; e += L[l].c * I; } W.glow[(z * W.gy + y) * W.gx + x] = e; }
  say("glow"); W.saveBake(); say("saved"); fprintf(stderr, "%zu trees near lamps\n", tl.size());
}
