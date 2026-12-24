// Scene data, sampling and lighting shared by the baker and the renderer. Metres, x east, y up, z south.
#pragma once
#include <embree4/rtcore.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <string>
#include <vector>
#include <algorithm>
#include <memory>
typedef uint32_t u32; typedef uint8_t u8; typedef uint64_t u64; using std::vector; using std::string; using std::min; using std::max;
struct V { float x, y, z; }; struct V2 { float x, y; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; } static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; } static inline V operator*(float k, V a) { return a * k; } static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; } static inline V operator-(V a) { return {-a.x, -a.y, -a.z}; } static inline V &operator+=(V &a, V b) { a = a + b; return a; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; } static inline float len(V a) { return sqrtf(dot(a, a)); } static inline V nor(V a) { float l = len(a); return l > 0 ? a * (1 / l) : a; } static inline float lum(V c) { return .2126f * c.x + .7152f * c.y + .0722f * c.z; }
static inline float sat(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; } static inline float mixf(float a, float b, float k) { return a + (b - a) * k; } static inline V mix(V a, V b, float k) { return a + (b - a) * k; } static inline float ss(float a, float b, float x) { float k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k); }
static inline u32 hashu(u32 x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; } static inline u32 hash2(u32 a, u32 b) { return hashu(a * 0x9E3779B9u ^ hashu(b + 0x7f4a7c15u)); } static inline float uf(u32 h) { return (h >> 8) * (1.f / 16777216.f); }
struct Rng { u32 s; float f() { s = s * 747796405u + 2891336453u; u32 w = ((s >> ((s >> 28) + 4)) ^ s) * 277803737u; return uf((w >> 22) ^ w); } };
static inline float lat2(int x, int y) { return uf(hash2((u32)x, (u32)y)); } static inline float lat3(int x, int y, int z) { return uf(hash2(hash2((u32)x, (u32)y), (u32)z)); }
static inline float vn2(float x, float y) { int i = (int)floorf(x), j = (int)floorf(y); float u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mixf(mixf(lat2(i, j), lat2(i + 1, j), u), mixf(lat2(i, j + 1), lat2(i + 1, j + 1), u), v); }
static inline float vn3(V p) { int i = (int)floorf(p.x), j = (int)floorf(p.y), k = (int)floorf(p.z); float u = p.x - i, v = p.y - j, w = p.z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); auto f = [&](int c) { return mixf(mixf(lat3(i, j, k + c), lat3(i + 1, j, k + c), u), mixf(lat3(i, j + 1, k + c), lat3(i + 1, j + 1, k + c), u), v); }; return mixf(f(0), f(1), w); }
static inline float fbm3(V p, int o) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * vn3(p); p = p * 2.03f + V{17.1f, 5.3f, 9.7f}; a *= .5f; } return s; }

enum { SNOW, LOGD, LOGW, STONE, PLANK, RED, WINDOW, METAL, LANTERN, IRON, PILLAR, LINE, GLASS, FLOOR, DOOR, GARLAND, SIGN, LINEN, BRICK, GOLD, SOFFIT, WHITE, SKIN, COAT, FUR, LEATHER, CARROT, TEALOG, NMAT };
static const V ALB[NMAT] = {{.86f, .90f, .96f}, {.13f, .075f, .042f}, {.40f, .175f, .070f}, {.27f, .25f, .23f}, {.17f, .10f, .058f}, {.36f, .040f, .028f}, {.10f, .09f, .08f}, {.42f, .33f, .30f}, {.5f, .4f, .3f}, {.028f, .028f, .032f}, {.30f, .075f, .05f}, {.8f, .85f, .9f}, {.05f, .05f, .05f}, {.42f, .24f, .12f}, {.34f, .05f, .03f}, {.03f, .07f, .03f}, {.10f, .06f, .035f}, {.78f, .74f, .68f}, {.27f, .11f, .08f}, {.70f, .45f, .14f}, {.24f, .145f, .08f}, {.72f, .72f, .70f}, {.55f, .33f, .22f}, {.3f, .3f, .3f}, {.19f, .125f, .085f}, {.12f, .05f, .03f}, {.75f, .24f, .04f}, {.07f, .10f, .10f}};
struct Vert { V p, n; float u, v, m, tag; }; struct GV { V p, n; float tr; }; struct TV { V p, n; float k, ao; }; struct Tri { u32 a, b, c; };
struct Lamp { V p, c; float r, range; }; struct Bulb { V p, c; float s, tw; }; struct Tree { V p; float s, yaw, kind; };
template <class T> vector<T> slurp(const string &f, size_t skip = 0) { vector<T> v; FILE *h = fopen(f.c_str(), "rb"); if (!h) return v; fseek(h, 0, SEEK_END); size_t n = ftell(h) - skip; fseek(h, skip, SEEK_SET); v.resize(n / sizeof(T)); if (fread(v.data(), sizeof(T), v.size(), h) != v.size()) v.clear(); fclose(h); return v; }
template <class T> void readMesh(const string &f, vector<T> &v, vector<Tri> &t) { FILE *h = fopen(f.c_str(), "rb"); if (!h) { fprintf(stderr, "missing %s\n", f.c_str()); exit(2); } u32 n[2]; if (fread(n, 4, 2, h) != 2) exit(2); v.resize(n[0]); t.resize(n[1]); if (fread(v.data(), sizeof(T), n[0], h) != n[0] || fread(t.data(), 12, n[1], h) != n[1]) exit(2); fclose(h); }
template <class T> RTCGeometry meshGeo(RTCDevice d, vector<T> &v, vector<Tri> &t) { RTCGeometry g = rtcNewGeometry(d, RTC_GEOMETRY_TYPE_TRIANGLE); rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, v.data(), 0, sizeof(T), v.size()); rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, t.data(), 0, 12, t.size()); rtcCommitGeometry(g); return g; }

// ---- 24 sky directions: 8 azimuths x 3 elevation bands; visibility of each is stored per vertex and per tree
static const int NB = 24; struct alignas(64) Bins { float x[32], y[32], z[32], r[32], g[32], b[32], w[32]; };
static const float BE[4] = {0.f, .44f, .90f, 1.5708f};
static inline V binDir(int b, float ju, float jv) { int e = b / 8, a = b % 8; float s0 = sinf(BE[e]), s1 = sinf(BE[e + 1]), sy = s0 + (s1 - s0) * jv, c = sqrtf(max(0.f, 1 - sy * sy)), az = (a + ju) * .78539816f; return {sinf(az) * c, sy, -cosf(az) * c}; }
static inline float binOmega(int b) { int e = b / 8; return .78539816f * (sinf(BE[e + 1]) - sinf(BE[e])); }
struct Six { V c[6]; }; static inline V evalSix(const Six &s, V n) { return s.c[n.x > 0 ? 0 : 1] * (n.x * n.x) + s.c[n.y > 0 ? 2 : 3] * (n.y * n.y) + s.c[n.z > 0 ? 4 : 5] * (n.z * n.z); }
struct EL { V e, d; };  // baked lamp light: irradiance and mean direction (length = how directional)

struct World {
  string D; RTCDevice dev; vector<Vert> vv; vector<Tri> vt; vector<GV> gv; vector<Tri> gt; vector<Lamp> lamps; vector<Bulb> bulbs; vector<Tree> trees; static const int NK = 5, NL = 3; vector<TV> tv[NK][NL]; vector<Tri> tt[NK][NL]; RTCScene ts[NK][NL]; float TH[NK];
  RTCScene sc = nullptr; vector<float> xf; vector<u8> lod; vector<u32> tid;  // instance k -> tree id
  vector<EL> gE, vE; vector<u8> gM, vM, tM; vector<int> tL; vector<Six> tS; vector<V> glow; int gx = 237, gy = 14, gz = 184; float gs = 3.f, gh = 2.5f; V g0{-430.f, -2.f, -160.f};
  static constexpr int GID = 0, VID = 1, TID = 2;
  void load(const string &d) {
    D = d + "/"; dev = rtcNewDevice("threads=4"); readMesh(D + "village.bin", vv, vt); readMesh(D + "ground.bin", gv, gt); lamps = slurp<Lamp>(D + "lights.bin"); bulbs = slurp<Bulb>(D + "bulbs.bin"); trees = slurp<Tree>(D + "forest.bin"); auto pt = slurp<Tree>(D + "proptrees.bin"); trees.insert(trees.end(), pt.begin(), pt.end());
    const char *nm[NK] = {"tykky", "spruce", "young", "bent", "slim"}; for (int k = 0; k < NK; k++) { for (int l = 0; l < NL; l++) { readMesh(D + "tree_" + nm[k] + "_" + std::to_string(l) + ".bin", tv[k][l], tt[k][l]); RTCGeometry g = meshGeo(dev, tv[k][l], tt[k][l]); ts[k][l] = rtcNewScene(dev); rtcAttachGeometry(ts[k][l], g); rtcReleaseGeometry(g); rtcCommitScene(ts[k][l]); } float h = 0; for (auto &q : tv[k][1]) h = max(h, q.p.y); TH[k] = h; }
  }
  /** lodOf(tree) -> 0..2 or -1 to leave it out */
  template <class F> void build(F lodOf) {
    sc = rtcNewScene(dev); RTCGeometry g = meshGeo(dev, gv, gt); rtcAttachGeometryByID(sc, g, GID); g = meshGeo(dev, vv, vt); rtcAttachGeometryByID(sc, g, VID); vector<RTCScene> S; for (int k = 0; k < NK; k++) for (int l = 0; l < NL; l++) S.push_back(ts[k][l]); vector<u32> idx; xf.clear(); lod.clear(); tid.clear();
    for (u32 i = 0; i < trees.size(); i++) { int l = lodOf(trees[i]); if (l < 0) continue; auto &t = trees[i]; float c = cosf(t.yaw) * t.s, s = sinf(t.yaw) * t.s; float m[12] = {c, 0, -s, 0, t.s, 0, s, 0, c, t.p.x, t.p.y, t.p.z}; xf.insert(xf.end(), m, m + 12); idx.push_back((u32)t.kind * NL + l); lod.push_back(l); tid.push_back(i); }
    if (tid.size()) { g = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_INSTANCE_ARRAY); rtcSetGeometryInstancedScenes(g, S.data(), S.size()); float *x = (float *)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_TRANSFORM, 0, RTC_FORMAT_FLOAT3X4_COLUMN_MAJOR, 48, tid.size()); memcpy(x, xf.data(), xf.size() * 4); u32 *q = (u32 *)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT, 4, tid.size()); memcpy(q, idx.data(), idx.size() * 4); rtcCommitGeometry(g); rtcAttachGeometryByID(sc, g, TID); }
    rtcCommitScene(sc);
  }
  static inline bool occluded(RTCScene s, V o, V d, float tm, float time = 0) { RTCRay r; r.org_x = o.x; r.org_y = o.y; r.org_z = o.z; r.dir_x = d.x; r.dir_y = d.y; r.dir_z = d.z; r.tnear = 1e-3f; r.tfar = tm; r.mask = ~0u; r.flags = 0; r.time = time; rtcOccluded1(s, &r); return r.tfar < 0; }
  static inline RTCRayHit ray(V o, V d, float tm = 1e9f, float time = 0) { RTCRayHit h; h.ray.org_x = o.x; h.ray.org_y = o.y; h.ray.org_z = o.z; h.ray.dir_x = d.x; h.ray.dir_y = d.y; h.ray.dir_z = d.z; h.ray.tnear = 1e-3f; h.ray.tfar = tm; h.ray.mask = ~0u; h.ray.flags = 0; h.ray.time = time; h.hit.geomID = RTC_INVALID_GEOMETRY_ID; h.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; h.hit.instPrimID[0] = 0; return h; }
  void saveBake() { auto w = [&](const char *n, const void *p, size_t b) { FILE *f = fopen((D + n).c_str(), "wb"); fwrite(p, 1, b, f); fclose(f); }; w("b_gE.bin", gE.data(), gE.size() * sizeof(EL)); w("b_vE.bin", vE.data(), vE.size() * sizeof(EL)); w("b_gM.bin", gM.data(), gM.size()); w("b_vM.bin", vM.data(), vM.size()); w("b_tM.bin", tM.data(), tM.size()); w("b_tL.bin", tL.data(), tL.size() * 4); w("b_tS.bin", tS.data(), tS.size() * sizeof(Six)); w("b_glow.bin", glow.data(), glow.size() * sizeof(V)); }
  void loadBake() { gE = slurp<EL>(D + "b_gE.bin"); vE = slurp<EL>(D + "b_vE.bin"); gM = slurp<u8>(D + "b_gM.bin"); vM = slurp<u8>(D + "b_vM.bin"); tM = slurp<u8>(D + "b_tM.bin"); tL = slurp<int>(D + "b_tL.bin"); tS = slurp<Six>(D + "b_tS.bin"); glow = slurp<V>(D + "b_glow.bin"); if (gE.size() != gv.size() || vE.size() != vv.size() || tL.size() != trees.size()) { fprintf(stderr, "bake does not match the scene (%zu/%zu %zu/%zu %zu/%zu)\n", gE.size(), gv.size(), vE.size(), vv.size(), tL.size(), trees.size()); exit(3); } }
  V glowAt(V p) const { float x = (p.x - g0.x) / gs - .5f, y = (p.y - g0.y) / gh - .5f, z = (p.z - g0.z) / gs - .5f; if (x < 0 || z < 0 || y > gy - 1.01f || x > gx - 1.01f || z > gz - 1.01f) return {0, 0, 0}; y = max(0.f, y); int i = x, j = y, k = z; float u = x - i, v = y - j, w = z - k; auto f = [&](int a, int b, int c) { return glow[((k + c) * gy + j + b) * gx + i + a]; }; return mix(mix(mix(f(0, 0, 0), f(1, 0, 0), u), mix(f(0, 1, 0), f(1, 1, 0), u), v), mix(mix(f(0, 0, 1), f(1, 0, 1), u), mix(f(0, 1, 1), f(1, 1, 1), u), v), w); }
};
