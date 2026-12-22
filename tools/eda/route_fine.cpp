// Production router: negotiated-congestion (PathFinder) maze routing on the two outer layers of a 4-layer board.
// Layers: 0 top, 1 bottom, 2 supply layer L16 (only nets of kind 2, the supply feeds); shape layer 2 means "through all layers". Derived from route_check.cpp, with the project's
// clearance matrix per object type, a main and a neck width per net, supply islands of the inner power plane (a via of a
// plane net is legal only inside its island), decoupling links (a supply pin prefers its capacitor over an own via) and
// fixed copper. Input is written by route.py. All lengths are millimetres.
#include <map>
#include <set>
#include <numeric>
#include <array>
#include <sstream>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <queue>
#include <random>
#include <string>
#include <vector>
using namespace std;
typedef pair<double, double> P;
static double RES, CLR, CLR_TH, CLR_VIA, CLR_HOLE, CLR_EDGE, VIA_D, VIA_COST;
static int W, H, N, ITER, NL = 2;
static double X0, Y0;
struct Net { string name; double w, neck; int plane; vector<int> terms; bool inner = false; int owner = -1; int partner = -1; };
struct Shape { int net, layer, kind, term; bool ep = false; vector<P> p; };  // kind 0 pad, 1 hole/obstacle, 2 track keep-out, 3 no-copper-except-net
static vector<Net> nets; static vector<Shape> shapes;
static vector<double> widths;                       // width classes, [0] = signal
static inline int id(int l, int x, int y) { return (l * H + y) * W + x; }

static bool inside(const vector<P>& p, double x, double y) {
  bool c = false; size_t n = p.size();
  for (size_t i = 0, j = n - 1; i < n; j = i++)
    if ((p[i].second > y) != (p[j].second > y) &&
        x < (p[j].first - p[i].first) * (y - p[i].second) / (p[j].second - p[i].second) + p[i].first) c = !c;
  return c;
}
static double dist(const vector<P>& p, double x, double y) {
  if (inside(p, x, y)) return 0;
  double b = 1e9; size_t n = p.size();
  for (size_t i = 0, j = n - 1; i < n; j = i++) {
    double ax = p[j].first, ay = p[j].second, dx = p[i].first - ax, dy = p[i].second - ay, L = dx * dx + dy * dy;
    double t = L > 0 ? max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    b = min(b, hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return b;
}
template <class F> static void around(const vector<P>& p, double r, F f) {
  double a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (auto& q : p) { a = min(a, q.first); b = min(b, q.second); c = max(c, q.first); d = max(d, q.second); }
  int x0 = max(0, (int)floor((a - r - X0) / RES)), x1 = min(W - 1, (int)ceil((c + r - X0) / RES));
  int y0 = max(0, (int)floor((b - r - Y0) / RES)), y1 = min(H - 1, (int)ceil((d + r - Y0) / RES));
  for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
    double q = dist(p, X0 + x * RES, Y0 + y * RES);
    if (q <= r) f(x, y, q);
  }
}
// owner maps: -2 free, -1 blocked, n = usable by net n only
static void own(short& o, int n) { if (o == -2) o = n; else if (o != n) o = -1; }

int main(int argc, char** argv) {
  if (argc < 4) return 2;
  double budget = atof(argv[3]); NL = 3; auto t0 = chrono::steady_clock::now();
  auto el = [&]() { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); };
  FILE* f = fopen(argv[1], "r"); int nn, ns;
  if (fscanf(f, "%lf %lf %lf %d %d %lf %lf %lf %lf %lf %lf %lf %d", &RES, &X0, &Y0, &W, &H, &CLR, &CLR_TH, &CLR_VIA, &CLR_HOLE, &CLR_EDGE, &VIA_D, &VIA_COST, &ITER) != 13) return 2;
  if (fscanf(f, "%d", &nn) != 1) return 2;
  for (int i = 0; i < nn; i++) { char b[256]; Net n; if (fscanf(f, "%255s %lf %lf %d", b, &n.w, &n.neck, &n.plane) != 4) return 2; n.name = b; n.inner = n.plane == 2; if (n.inner) n.plane = 0; nets.push_back(n); }
  if (fscanf(f, "%d", &ns) != 1) return 2;
  int nterm = 0;
  for (int i = 0; i < ns; i++) {
    Shape s; int k; if (fscanf(f, "%d %d %d %d %d", &s.net, &s.layer, &s.kind, &s.term, &k) != 5) return 2;
    for (int j = 0; j < k; j++) { double x, y; if (fscanf(f, "%lf %lf", &x, &y) != 2) return 2; s.p.push_back({x, y}); }
    if (s.kind == 5) { s.kind = 0; s.ep = true; } nterm = max(nterm, s.term + 1);   /* kind 5: exposed pad, vias inside are welcome */ shapes.push_back(s);
  }
  vector<int> partnerOf(nterm, -1); int np; if (fscanf(f, "%d", &np) != 1) return 2;
  for (int i = 0; i < np; i++) { int a, b; if (fscanf(f, "%d %d", &a, &b) != 2) return 2; partnerOf[a] = b; }
  fclose(f); int seed = argc > 6 ? atoi(argv[6]) : 7; const double GROW = argc > 7 ? atof(argv[7]) : 1.35, HIST = argc > 8 ? atof(argv[8]) : 0.35;
  N = W * H; widths = {nets[0].neck};
  for (auto& n : nets) widths[0] = min(widths[0], n.neck);
  for (auto& n : nets) for (double v : {n.w, n.neck}) { bool h = false; for (double w : widths) if (fabs(w - v) < 1e-6) h = true; if (!h) widths.push_back(v); }
  // supply feeds on L16 (half the copper thickness): ROUTE_WIDE mm from x = ROUTE_WIDE_X on, for nets of width ROUTE_WIDE_OF
  const double WIDE = getenv("ROUTE_WIDE") ? atof(getenv("ROUTE_WIDE")) : 0, WIDE_X = getenv("ROUTE_WIDE_X") ? atof(getenv("ROUTE_WIDE_X")) : 0, WIDE_OF = 0.5; if (WIDE > 0) widths.push_back(WIDE);
  int K = widths.size(); auto cls = [&](double w) { for (int k = 0; k < K; k++) if (fabs(widths[k] - w) < 1e-6) return k; return 0; };
  if (K > 6) return 3;
  struct Occ { short o = -2; unsigned short occ = 0; }; struct Meta { short in = -1; unsigned short h = 0; };
  vector<vector<Occ>> A(K, vector<Occ>(NL * N)); vector<Meta> M(NL * N); vector<short> OV(N, -2); vector<int> tcell(NL * N, -1);   // one compact map per width class
  vector<vector<int>> tc(nterm); vector<int> tnet(nterm, -1); vector<char> tTH(nterm, 0);
  auto on = [](const auto& s, int l) { return s.layer == 2 || s.layer == l || (s.layer == 3 && l == 2); };      // 0 L1, 1 L2, 2 every layer, 3 supply layer L16 only
  const double PADC = getenv("ROUTE_PAD") ? atof(getenv("ROUTE_PAD")) : 0;      // track to pad clearance, a little above track to track
  // board outline margin: cells outside the outline are blocked by the caller through kind-1 shapes
  for (auto& s : shapes) for (int l = 0; l < NL; l++) {
    if (!on(s, l)) continue;
    if (s.kind == 6) continue;
    // kinds: 0 copper, 1 non-plated hole, 2 keep-out, 3 no copper except the net, 4 board edge, 6 supply island (vias only)
    double c = s.kind == 1 ? CLR_HOLE : s.kind == 4 ? CLR_EDGE : s.kind == 0 ? (s.layer == 2 ? CLR_TH : max(CLR, PADC)) : 0;
    for (int k = 0; k < K; k++) around(s.p, c + widths[k] / 2, [&](int x, int y, double) { own(A[k][id(l, x, y)].o, s.kind == 0 || s.kind == 3 ? s.net : -1); });
    bool big = s.ep;
    around(s.p, (s.kind == 0 ? CLR_VIA : c) + VIA_D / 2, [&](int x, int y, double q) {
      if (s.kind == 0 && s.net >= 0) {
        if (s.layer == 2 || (!big && q < VIA_D / 2)) OV[y * W + x] = -1; else own(OV[y * W + x], s.net);
      } else OV[y * W + x] = s.kind == 3 ? (own(OV[y * W + x], s.net), OV[y * W + x]) : -1;
    });
  }
  // supply islands: plane-net vias only where the inner layer carries that net; GND is everywhere but in keep-outs
  vector<short> zone(N, -1);
  for (auto& s : shapes) if (s.kind == 6) around(s.p, 0, [&](int x, int y, double) { zone[y * W + x] = s.net; });
  vector<char> gnd(nets.size(), 0); for (size_t i = 0; i < nets.size(); i++) gnd[i] = nets[i].name == "GND";
  for (auto& s : shapes) if (s.kind == 0 && s.net >= 0 && s.term >= 0) {
    tnet[s.term] = s.net; if (s.layer == 2) tTH[s.term] = 1;
    double cx = 0, cy = 0; for (auto& q : s.p) { cx += q.first; cy += q.second; } cx /= s.p.size(); cy /= s.p.size();
    for (int l = 0; l < NL; l++) if (on(s, l)) {
      size_t before = tc[s.term].size();
      double ax0 = 1e9, ay0 = 1e9, ax1 = -1e9, ay1 = -1e9; for (auto& q : s.p) { ax0 = min(ax0, q.first); ax1 = max(ax1, q.first); ay0 = min(ay0, q.second); ay1 = max(ay1, q.second); }
      double hw = (ax1 - ax0) / 2, hh = (ay1 - ay0) / 2, mx = (ax0 + ax1) / 2, my = (ay0 + ay1) / 2, m = min(hw, hh); bool axis = getenv("ROUTE_AXIS") && !s.ep && m < 0.6;
      around(s.p, 0, [&](int x, int y, double) { int c = id(l, x, y); M[c].in = s.net; double px = X0 + x * RES, py = Y0 + y * RES;
        if (axis && !(fabs(px - mx) <= max(0.0, hw - m) + RES * 0.51 && fabs(py - my) <= max(0.0, hh - m) + RES * 0.51)) return; tcell[c] = s.term; tc[s.term].push_back(c); });
      if (tc[s.term].size() == before) {
        int x = min(W - 1, max(0, (int)lround((cx - X0) / RES))), y = min(H - 1, max(0, (int)lround((cy - Y0) / RES)));
        int c = id(l, x, y); M[c].in = s.net; tcell[c] = s.term; tc[s.term].push_back(c);
      }
    }
  }
  for (size_t i = 0; i < nets.size(); i++) nets[i].owner = i;
  int base = nets.size(); vector<vector<int>> thOf(base);
  for (int t = 0; t < nterm; t++) if (tnet[t] >= 0) { int n = tnet[t];
    if (!nets[n].plane) { nets[n].terms.push_back(t); continue; }
    if (tTH[t]) { thOf[n].push_back(t); continue; }
    Net u = nets[n]; u.terms = {t}; u.owner = n; u.partner = partnerOf[t]; nets.push_back(u); }
  // neck-down zones: a wide net may use its neck width within 1.2 mm of its own pads
  vector<vector<char>> neck(nets.size());
  for (int n = 0; n < base; n++) if (nets[n].w > nets[n].neck + 1e-6) neck[n].assign(NL * N, 0);
  for (auto& s : shapes) if (s.kind == 0 && s.net >= 0 && !neck[s.net].empty())
    for (int l = 0; l < NL; l++) if (on(s, l)) around(s.p, 1.2, [&](int x, int y, double) { neck[s.net][id(l, x, y)] = 1; });

  vector<unsigned short> occV(N, 0);
  vector<float> histV(N, 0);
  struct Route { vector<pair<int, char>> cells; vector<int> vias; vector<vector<int>> segs; vector<int> open; };
  vector<Route> R(nets.size());
  auto disc = [&](double r) { vector<pair<int, int>> d; int q = (int)floor(r / RES + 1e-6); for (int y = -q; y <= q; y++) for (int x = -q; x <= q; x++) if (hypot(x, y) * RES < r - 1e-6) d.push_back({x, y}); return d; };
  vector<vector<vector<pair<int, int>>>> dT(K, vector<vector<pair<int, int>>>(K));
  vector<vector<pair<int, int>>> dTV(K), dVT(K); auto dVV = disc(VIA_D + CLR_VIA);
  for (int a = 0; a < K; a++) { for (int b = 0; b < K; b++) dT[a][b] = disc(widths[a] / 2 + CLR + widths[b] / 2); dTV[a] = disc(widths[a] / 2 + CLR_VIA + VIA_D / 2); dVT[a] = dTV[a]; }
  typedef vector<pair<int, int>> Disc; auto front = [](const Disc& d) { array<Disc, 9> o; set<pair<int, int>> in(d.begin(), d.end()); for (int k = 0; k < 9; k++) { int dx = k % 3 - 1, dy = k / 3 - 1; for (auto& q : d) if (k == 4 || !in.count({q.first + dx, q.second + dy})) o[k].push_back(q); } return o; };
  vector<vector<array<Disc, 9>>> fT(K); vector<array<Disc, 9>> fTV(K); for (int a = 0; a < K; a++) { for (int b = 0; b < K; b++) fT[a].push_back(front(dT[a][b])); fTV[a] = front(dTV[a]); }
  vector<int> st1(NL * N, 0), stV(N, 0); int stamp = 0;
  int part = 0; struct { int a, b, c, d; } pb = {0, 0, 0, 0};     // part 1: only the cells inside pb, part 2: only those outside
  auto want = [&](int c) { if (!part) return true; int x = c % N % W, y = c % N / W; bool in = x >= pb.a && x <= pb.c && y >= pb.b && y <= pb.d; return in == (part == 1); };
  auto step = [&](int p, int c, bool same) { if (p < 0 || !same || p / N != c / N) return 4; int dx = c % N % W - p % N % W, dy = c % N / W - p % N / W; return abs(dx) > 1 || abs(dy) > 1 ? 4 : (dy + 1) * 3 + dx + 1; };
  auto commit = [&](int n, int sgn) {
    Route& r = R[n];
    auto apply = [&](auto at, vector<int>& st, int base, int c, const vector<pair<int, int>>& d) {
      int x = c % W, y = c / W;
      for (auto& q : d) { int a = x + q.first, b = y + q.second; if (a < 0 || b < 0 || a >= W || b >= H) continue; int e = base + b * W + a; if (st[e] == stamp) continue; st[e] = stamp; at(e) += sgn; } };
    auto av = [&](int e) -> unsigned short& { return occV[e]; };
    for (int k = 0; k < K; k++) { stamp++; auto ao = [&, k](int e) -> unsigned short& { return A[k][e].occ; };
      int pc = -1, pk = -1; for (auto& c : r.cells) { if (!want(c.first)) { pc = -1; continue; } apply(ao, st1, (c.first / N) * N, c.first % N, fT[(int)c.second][k][step(pc, c.first, pk == c.second)]); pc = c.first; pk = c.second; }
      for (int v : r.vias) if (want(v)) for (int l = 0; l < NL; l++) apply(ao, st1, l * N, v, dVT[k]); }
    stamp++;
    int pc = -1, pk = -1; for (auto& c : r.cells) { if (!want(c.first)) { pc = -1; continue; } apply(av, stV, 0, c.first % N, fTV[(int)c.second][step(pc, c.first, pk == c.second)]); pc = c.first; pk = c.second; }
    for (int v : r.vias) if (want(v)) apply(av, stV, 0, v, dVV);
  };
  struct Cell { float g; int from; int seen; }; vector<Cell> C(NL * N, {0, 0, 0});   /* seen: 2 * search id + closed */ int sid = 0; long nexp = 0;
  struct Box { int a, b, c, d; }; vector<Box> tb(nterm, {W, H, 0, 0});
  for (int t = 0; t < nterm; t++) for (int c : tc[t]) { int x = c % W, y = (c % N) / W; tb[t] = {min(tb[t].a, x), min(tb[t].b, y), max(tb[t].c, x), max(tb[t].d, y)}; }
  vector<char> dead(nterm, 0); double pres = 0.6; float VC = (float)VIA_COST; vector<char> unused; bool strict = false; float vpen = 8; long cap = 1L << 60; vector<char> sealed(nterm, 0);   // sealed: no way out even through other tracks
  vector<int> kw(nets.size()), kn(nets.size()); for (size_t i = 0; i < nets.size(); i++) kw[i] = cls(nets[i].w), kn[i] = cls(nets[i].neck);
  mt19937 rng0(seed + 99);
  const int kx = K - 1, wx = (int)((WIDE_X - X0) / RES);
  double thin[4] = {0, 0, 0, 0}; if (getenv("ROUTE_THIN")) sscanf(getenv("ROUTE_THIN"), "%lf,%lf,%lf,%lf", thin, thin + 1, thin + 2, thin + 3);      // box x0,y0,x1,y1 in which they keep the class width
  auto isWide = [&](int n, int c) { return WIDE > 0 && c >= 2 * N && nets[n].inner && fabs(nets[n].w - WIDE_OF) < 1e-6 && c % N % W >= wx && !(thin[0] < thin[2] && c % N % W >= (thin[0] - X0) / RES && c % N % W <= (thin[2] - X0) / RES && c % N / W >= (thin[1] - Y0) / RES && c % N / W <= (thin[3] - Y0) / RES); };
  auto mode = [&](int n, int c) { return isWide(n, c) ? kx : kw[n] == kn[n] ? kw[n] : (neck[nets[n].owner][c] ? kn[n] : kw[n]); };
  auto ow = [&](int n) { return nets[n].owner; };
  auto legal = [&](int n, int c) { if (M[c].in == ow(n)) return true; short o = A[mode(n, c)][c].o; return o == -2 || o == ow(n); };
  auto conf = [&](int n, int c) { return M[c].in == ow(n) ? 0 : (int)A[mode(n, c)][c].occ; };
  const int DX[8] = {1, -1, 0, 0, 1, 1, -1, -1}, DY[8] = {0, 0, 1, -1, 1, -1, 1, -1};
  // quality costs (mm of track): a 45 degree bend, a sharper one, and tracks against the preferred direction of the layer (0 horizontal, 1 vertical)
  const int ANG[8] = {0, 4, 2, 6, 1, 7, 3, 5}; auto env = [](const char* k, double d) { const char* v = getenv(k); return v ? (float)atof(v) : (float)d; };
  float BEND = env("ROUTE_BEND0", 0), DIRW = env("ROUTE_DIR0", 0); vector<unsigned char> occDir(NL * N, 0);   // occDir: directions already used at a cell of the net being routed
  auto dirOf = [&](int from, int to) { int d = to - from; for (int k = 0; k < 8; k++) if (d == DX[k] + DY[k] * W) return k; return -1; };
  auto turn = [&](int a, int b) { int t = abs(ANG[a] - ANG[b]); return min(t, 8 - t); };
  auto bendCost = [&](int from, int c, int k) -> float { if (BEND <= 0) return 0; if (from >= 0) { if (from / N != c / N) return 0; int p = dirOf(from, c); if (p < 0) return 0; int t = turn(p, k); return t == 0 ? 0 : t == 1 ? BEND : t == 2 ? 3 * BEND : 40 * BEND; }
    unsigned char m = occDir[c]; if (m) for (int j = 0; j < 8; j++) if ((m >> j & 1) && turn(j, k) < 2) return 4 * BEND; return 0; };
  // the supply layer: dearer inside the audio island, closed to signals even where they start at a plated hole
  const float ISL = env("ROUTE_ISLAND", 3), INL = env("ROUTE_INNER", 1.1); short AUN = -1; for (size_t i = 0; i < nets.size(); i++) if (nets[i].name == "AU_GND") { AUN = i; break; }
  auto dirCost = [&](int l, int k, int c, bool inner) -> float { if (l == 2) return !inner ? 50.f : zone[c % N] == AUN ? ISL : INL; if (DIRW <= 0) return 1; int a = ANG[k] % 4; return a == 1 || a == 3 ? 1 + DIRW / 2 : (a == 0) == (l == 0) ? 1 : 1 + DIRW; };
  // bucket queue: O(1) push and pop, cost resolution 0.01
  struct Buckets { vector<vector<int>> b; size_t cur = 0, top = 0; long n = 0;
    void clear() { for (size_t i = 0; i <= top && i < b.size(); i++) b[i].clear(); cur = top = 0; n = 0; }
    void push(float f, int c) { size_t i = max(cur, (size_t)min(f * 100.f, 200000.f)); if (i >= b.size()) b.resize(i + 1024); b[i].push_back(c); top = max(top, i); n++; }
    int pop() { while (b[cur].empty()) cur++; int c = b[cur].back(); b[cur].pop_back(); n--; return c; } } q;
  auto route = [&](int n) {
    Route& r = R[n]; r = Route(); Net& net = nets[n]; if (net.terms.size() < 2 && !net.plane) return;
    vector<char> done(net.terms.size(), 0); vector<int> tree; vector<int> order(net.terms.size());
    auto addTerm = [&](int t) { for (int c : tc[t]) tree.push_back(c); };
    vector<int> tidx(nterm, -1); for (size_t i = 0; i < net.terms.size(); i++) tidx[net.terms[i]] = i;
    
    size_t left = net.terms.size();
    if (net.plane) { for (int t : thOf[net.owner]) addTerm(t); if (net.partner >= 0) addTerm(net.partner); }
    else { done[0] = 1; left--; addTerm(net.terms[0]); }
    for (size_t i = 0; i < net.terms.size(); i++) if (!done[i] && dead[net.terms[i]]) { done[i] = 1; left--; r.open.push_back(net.terms[i]); }
    static vector<char> inTree; inTree.assign(NL * N, 0); static vector<int> used; for (int c : used) occDir[c] = 0; used.clear(); for (int c : tree) inTree[c] = 1;
    while (left) {
      sid++; q.clear();
      int src = -1; double limit = 1e9; 
      static vector<Box> goal; goal.clear();
      if (!net.plane) for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) goal.push_back(tb[net.terms[i]]);
      auto push = [&](int c, float d, int p, int x, int y) { Cell& e = C[c]; if ((e.seen >> 1) != sid) { e.seen = sid << 1; e.g = 1e30f; } if (d < e.g - 1e-6f) { e.g = d; e.from = p;
          float h = 1e9f; for (auto& t : goal) { int hx = max(0, max(t.a - x, x - t.c)), hy = max(0, max(t.b - y, y - t.d)); h = min(h, (float)max(hx, hy) + 0.414f * min(hx, hy)); }
          if (goal.empty()) h = 0; q.push(d + h * (float)RES * 1.1f, c); } };
      if (net.plane) { for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) { src = i; break; } limit = 90; for (int c : tc[net.terms[src]]) push(c, 0, -1, c % W, (c % N) / W); }
      else {
        for (int c : tree) push(c, 0, -1, c % W, (c % N) / W); }
      int hit = -1; bool newvia = false; const int me = ow(n); const bool two = kw[n] != kn[n]; const Occ *aw = A[kw[n]].data(), *an = A[kn[n]].data();
      long pops = 0;
      while (q.n && pops++ < cap) {
        int c = q.pop(); if (C[c].seen & 1) continue; C[c].seen |= 1; nexp++; float d = C[c].g; if (d > limit) break;
        if (c >= NL * N) break;
        int l = c / N, cc = c - l * N, y = (int)((unsigned)cc / (unsigned)W), x = cc - y * W;
        if (net.plane) { if (inTree[c]) { hit = c; newvia = false; break; }
          if ((OV[cc] == -2 || OV[cc] == ow(n)) && (gnd[ow(n)] || zone[cc] == ow(n))) { bool ok = !(strict && occV[cc]); 
            if (ok) { float vc = (net.partner >= 0 ? 3.0f : 0.7f) + occV[cc] * (float)pres * vpen * 0.4f + histV[cc] * 3; if (net.partner < 0 && vc < 0.71f) { hit = c; newvia = true; break; }
              if (vc + d < limit) { limit = vc + d; hit = c; newvia = true; } } } }
        else if (M[c].in == ow(n) && tcell[c] >= 0 && !done[tidx[tcell[c]]]) { hit = c; break; }
        for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a < 0 || b < 0 || a >= W || b >= H) continue; int e = c + DX[k] + DY[k] * W; if (C[e].seen == (sid << 1 | 1)) continue;
          int o = 0; if (M[e].in != me) { const Occ& q1 = isWide(me, e) ? A[kx][e] : (two && neck[me][e]) ? an[e] : aw[e]; if (q1.o != -2 && q1.o != me) continue; o = q1.occ; } if (strict && o) continue; float s = (k < 4 ? 1.f : 1.414f) * (float)RES; push(e, d + bendCost(C[c].from, c, k) + s * (dirCost(l, k, e, net.inner) + M[e].h * (float)HIST + o * (float)pres * 8), c, a, b); }
        if (!net.plane && (OV[cc] == -2 || OV[cc] == ow(n))) for (int m = 0; m < NL; m++) if (m != l && (m < 2 || net.inner)) { int e = m * N + cc; if (legal(n, e)) { int o = occV[cc]; if (!(strict && o)) push(e, d + VC + histV[cc] * 3 + o * (float)pres * vpen, c, x, y); } }
      }
      if (hit < 0) { // unreachable: record and skip these terminals
        if (net.plane) { r.open.push_back(net.terms[src]); if (!strict) dead[net.terms[src]] = sealed[net.terms[src]] = 1; done[src] = 1; left--; }
        else for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) { r.open.push_back(net.terms[i]); if (!strict) dead[net.terms[i]] = sealed[net.terms[i]] = 1; done[i] = 1; left--; }
        continue; }
      if (net.plane) { done[src] = 1; left--; } else { int i = tidx[tcell[hit]]; done[i] = 1; left--; for (int c : tc[net.terms[i]]) if (!inTree[c]) { inTree[c] = 1; tree.push_back(c); } }
      if (newvia) r.vias.push_back(hit % N);
      vector<int> seg; for (int c = hit; c != -1; c = C[c].from) { seg.push_back(c); if (!inTree[c]) { inTree[c] = 1; tree.push_back(c); }
        r.cells.push_back({c, (char)(M[c].in == ow(n) ? kn[n] : mode(n, c))}); if (C[c].from != -1 && C[c].from / N != c / N) r.vias.push_back(c % N); }
      r.segs.push_back(seg); for (size_t i = 0; i + 1 < seg.size(); i++) { int k = dirOf(seg[i], seg[i + 1]); if (k < 0 || seg[i] / N != seg[i + 1] / N) continue; occDir[seg[i]] |= 1 << k; occDir[seg[i + 1]] |= 1 << (k ^ (k < 4 ? 1 : 3)); used.push_back(seg[i]); used.push_back(seg[i + 1]); }
      if (net.plane) for (int c : tc[net.terms[src]]) if (!inTree[c]) inTree[c] = 1;
    }
  };
  auto conflicts = [&](int n) { int k = 0; for (auto& c : R[n].cells) if (M[c.first].in != ow(n) && A[(int)c.second][c.first].occ > 1) k++; for (int v : R[n].vias) if (occV[v] > 1) k++; return k; };
  vector<int> ord(nets.size()); for (size_t i = 0; i < ord.size(); i++) ord[i] = i;
  auto span = [&](int n) { double a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (int t : nets[n].terms) for (int e : tc[t]) { double x = e % W, y = (e % N) / W; a = min(a, x); b = min(b, y); c = max(c, x); d = max(d, y); } return c - a + d - b; };
  vector<double> sp; for (size_t i = 0; i < nets.size(); i++) sp.push_back(nets[i].plane ? -1 : span(i));
  { mt19937 r0(seed); for (auto& v : sp) if (v > 0) v *= 1 + (r0() % 1000) / 2500.0; }
  sort(ord.begin(), ord.end(), [&](int a, int b) { return sp[a] < sp[b]; });
  vector<double> heat(NL * N, 0); fprintf(stderr, "setup %.1fs\n", el());
  // checkpoint: the overlap-free state can be saved and resumed (environment ROUTE_SAVE, ROUTE_LOAD)
  auto dump = [&](const char* p) { FILE* o = fopen(p, "wb"); auto wi = [&](int v) { fwrite(&v, 4, 1, o); };
    for (auto& r : R) { wi(r.cells.size()); for (auto& c : r.cells) wi(c.first), wi(c.second); wi(r.vias.size()); for (int v : r.vias) wi(v);
      wi(r.segs.size()); for (auto& q : r.segs) { wi(q.size()); for (int v : q) wi(v); } wi(r.open.size()); for (int v : r.open) wi(v); } fclose(o); };
  auto load = [&](const char* p) { FILE* o = fopen(p, "rb"); if (!o) return false; auto ri = [&]() { int v = 0; if (fread(&v, 4, 1, o) != 1) v = 0; return v; };
    for (auto& r : R) { r = Route(); int k = ri(); while (k--) { int a = ri(), b = ri(); r.cells.push_back({a, (char)b}); } k = ri(); while (k--) r.vias.push_back(ri());
      k = ri(); while (k--) { int m = ri(); r.segs.emplace_back(); while (m--) r.segs.back().push_back(ri()); } k = ri(); while (k--) r.open.push_back(ri()); }
    fclose(o); for (size_t n = 0; n < R.size(); n++) commit(n, 1); return true; };
  bool resumed = getenv("ROUTE_LOAD") && load(getenv("ROUTE_LOAD"));
  int bestbad = 1 << 30, stall = 0;
  for (int it = 0; it < ITER && !resumed; it++) {
    int bad = 0;
    for (int n : ord) { if (it && (el() > budget || !conflicts(n))) continue; if (it) commit(n, -1); route(n); commit(n, 1); }
    for (int n : ord) { int c = conflicts(n); if (c) bad++; }
    for (size_t n = 0; n < nets.size(); n++) { for (auto& c : R[n].cells) if (M[c.first].in != ow(n) && A[(int)c.second][c.first].occ > 1) { M[c.first].h++; heat[c.first] += 1; } for (int v : R[n].vias) if (occV[v] > 1) histV[v] += (float)HIST; }
    fprintf(stderr, "iter %d %.0fs %d %ldM\n", it, el(), bad, nexp / 1000000); if (bad < bestbad) { bestbad = bad; stall = 0; } else stall++;
    if (!bad || stall >= 14 || el() > budget) break; pres = min(pres * GROW, 60.0);
  }
  // who owns the copper around a contested cell: tracks of one plane net may overlap
  struct Slot { short o = -1; char k = 0; }; vector<Slot> s1(NL * N), s2(NL * N); vector<short> va(N, -1), vb(N, -1);
  vector<int> close; auto paint = [&](bool on) { for (int m : close) { short o = ow(m); for (auto& c : R[m].cells) { if (!want(c.first)) continue; Slot &a = s1[c.first], &b = s2[c.first]; if (!on) { a.o = b.o = -1; } else if (a.o < 0 || a.o == o) a = {o, c.second}; else b = {o, c.second}; }
      for (int v : R[m].vias) { if (!want(v)) continue; if (!on) va[v] = vb[v] = -1; else if (va[v] < 0 || va[v] == o) va[v] = o; else vb[v] = o; } } };
  auto real = [&](int n, vector<int>* bc, vector<int>* bv) { int me = ow(n), bad = 0; auto oth = [&](short o) { return o >= 0 && o != me; };
    auto near = [&](int x, int y, const vector<pair<int, int>>& d, auto f) { for (auto& q : d) { int a = x + q.first, b = y + q.second; if (a >= 0 && b >= 0 && a < W && b < H && f(b * W + a)) return true; } return false; };
    for (auto& c : R[n].cells) { int k = c.second; if (M[c.first].in == me || A[k][c.first].occ < 2) continue; int x = c.first % N % W, y = c.first % N / W, l = c.first / N * N; bool hit = near(x, y, dVT[k], [&](int e) { return oth(va[e]) || oth(vb[e]); });
      for (int j = 0; j < K && !hit; j++) hit = near(x, y, dT[j][k], [&](int e) { return (oth(s1[l + e].o) && s1[l + e].k == j) || (oth(s2[l + e].o) && s2[l + e].k == j); }); if (hit) { bad++; if (bc) bc->push_back(c.first); } }
    for (int v : R[n].vias) { if (occV[v] < 2) continue; int x = v % W, y = v / W; bool hit = near(x, y, dVV, [&](int e) { return oth(va[e]) || oth(vb[e]); });
      for (int j = 0; j < K && !hit; j++) hit = near(x, y, dTV[j], [&](int e) { for (int l = 0; l < NL; l++) if ((oth(s1[l * N + e].o) && s1[l * N + e].k == j) || (oth(s2[l * N + e].o) && s2[l * N + e].k == j)) return true; return false; }); if (hit) { bad++; if (bv) bv->push_back(v); } }
    return bad; };
  // nets whose copper really meets that of another owner
  auto clash = [&]() { vector<int> c(nets.size(), 0); close.resize(nets.size()); iota(close.begin(), close.end(), 0); paint(true); for (size_t n = 0; n < nets.size(); n++) c[n] = real(n, nullptr, nullptr); paint(false); return c; };
  // legalise what is left: rip the nets with the most conflicts, then retry them without any overlap
  vector<int> rip;
  while (true) { int w = -1, wc = 0; auto cc = clash(); for (int n : ord) { int c = cc[n]; if (c > wc) { wc = c; w = n; } } if (w < 0) break; commit(w, -1); R[w] = Route(); rip.push_back(w); }
  strict = true; cap = 400000; reverse(rip.begin(), rip.end());
  for (int n : rip) { route(n); commit(n, 1); }
  // ---- incremental routing of a signal net: paths that are still legal stay, only the missing connections are routed
  vector<int> cm(NL * N, 0), cid(NL * N, 0); int cst = 0; vector<int> uf;
  auto fnd = [&](int x) { while (uf[x] != x) x = uf[x] = uf[uf[x]]; return x; };
  auto rebuild = [&](int n) { Route& r = R[n]; r.cells.clear(); r.vias.clear();
    for (auto& q : r.segs) for (size_t i = 0; i < q.size(); i++) { int c = q[i]; r.cells.push_back({c, (char)(M[c].in == ow(n) ? kn[n] : mode(n, c))}); if (i && q[i - 1] / N != c / N) r.vias.push_back(c % N); } };
  // components of terminals and paths; returns the number of terminal groups
  auto comps = [&](int n) { Route& r = R[n]; Net& net = nets[n]; cst++; uf.clear(); int T = net.terms.size();
    for (int i = 0; i < T + (int)r.segs.size(); i++) uf.push_back(i);
    auto mark = [&](int c, int k) { if (cm[c] == cst) uf[fnd(k)] = fnd(cid[c]); else cm[c] = cst, cid[c] = k; };
    for (int i = 0; i < T; i++) for (int c : tc[net.terms[i]]) mark(c, i);
    for (size_t j = 0; j < r.segs.size(); j++) for (int c : r.segs[j]) mark(c, T + j);
    vector<int> roots; for (int i = 0; i < T; i++) roots.push_back(fnd(i)); sort(roots.begin(), roots.end()); return (int)(unique(roots.begin(), roots.end()) - roots.begin()); };
  auto prune = [&](int n) { Route& r = R[n]; bool again = true; while (again) { again = false; comps(n); int T = nets[n].terms.size(); vector<char> has(uf.size(), 0); for (int i = 0; i < T; i++) has[fnd(i)] = 1;
      static vector<int> use, ust; static int us = 0; if (use.empty()) use.assign(NL * N, 0), ust.assign(NL * N, 0); us++;
      for (auto& q : r.segs) for (int c : q) { if (ust[c] != us) ust[c] = us, use[c] = 0; use[c]++; }
      vector<vector<int>> keep; for (size_t j = 0; j < r.segs.size(); j++) { auto& q = r.segs[j]; bool ok = has[fnd(T + j)];
        for (int e : {q.front(), q.back()}) if (!(tcell[e] >= 0 && M[e].in == ow(n)) && use[e] < 2) ok = false;
        if (ok) keep.push_back(q); else again = true; } r.segs.swap(keep); } };
  Box wb = {0, 0, W - 1, H - 1}; bool local = false;       // local: only the cells of the window wb may be used, and copper kept outside it stays
  auto complete = [&](int n) { Route& r = R[n]; Net& net = nets[n]; r.open.clear(); int T = net.terms.size(); if (T < 2) return;
    if (!local) prune(n); int left = comps(n) - 1; const int me = ow(n); const bool two = kw[n] != kn[n]; const Occ *aw = A[kw[n]].data(), *an = A[kn[n]].data();
    int start = rng0() % T; static vector<Box> goal;
    while (left > 0) { int root = fnd(start); sid++; q.clear(); goal.clear(); vector<Box> gb(uf.size(), {W, H, -1, -1}); vector<char> isg(uf.size(), 0); for (int i = 0; i < T; i++) if (fnd(i) != root) isg[fnd(i)] = 1; if (local) for (size_t j = 0; j < r.segs.size(); j++) if (fnd(T + j) != root) isg[fnd(T + j)] = 1;
      auto grow = [&](int c, int k) { Box& t = gb[k]; int x = c % W, y = (c % N) / W; t = {min(t.a, x), min(t.b, y), max(t.c, x), max(t.d, y)}; };
      for (int i = 0; i < T; i++) if (fnd(i) != root) { Box& t = tb[net.terms[i]]; Box& g = gb[fnd(i)]; g = {min(g.a, t.a), min(g.b, t.b), max(g.c, t.c), max(g.d, t.d)}; }
      for (size_t j = 0; j < r.segs.size(); j++) if (isg[fnd(T + j)]) { int k = fnd(T + j); for (size_t i = 0; i < r.segs[j].size(); i += 4) grow(r.segs[j][i], k); grow(r.segs[j].back(), k); }
      for (size_t k = 0; k < gb.size(); k++) if (isg[k]) goal.push_back({gb[k].a - 3, gb[k].b - 3, gb[k].c + 3, gb[k].d + 3});
      auto push = [&](int c, float d, int p, int x, int y) { Cell& e = C[c]; if ((e.seen >> 1) != sid) { e.seen = sid << 1; e.g = 1e30f; } if (d < e.g - 1e-6f) { e.g = d; e.from = p; float h = 1e9f;
          for (auto& t : goal) { int hx = max(0, max(t.a - x, x - t.c)), hy = max(0, max(t.b - y, y - t.d)); h = min(h, (float)max(hx, hy) + 0.414f * min(hx, hy)); } q.push(d + h * (float)RES * 1.05f, c); } };
      auto inw = [&](int c) { int x = c % N % W, y = c % N / W; return !local || (x >= wb.a && x <= wb.c && y >= wb.b && y <= wb.d); };
      for (int i = 0; i < T; i++) if (fnd(i) == root) for (int c : tc[net.terms[i]]) if (inw(c)) push(c, 0, -1, c % W, (c % N) / W);
      for (size_t j = 0; j < r.segs.size(); j++) if (fnd(T + j) == root) for (int c : r.segs[j]) if (inw(c)) push(c, 0, -1, c % W, (c % N) / W);
      int hit = -1; long pops = 0;
      while (q.n && pops++ < cap) { int c = q.pop(); if (C[c].seen & 1) continue; C[c].seen |= 1; float d = C[c].g; if (cm[c] == cst && isg[fnd(cid[c])]) { hit = c; break; }
        int l = c / N, cc = c - l * N, y = (int)((unsigned)cc / (unsigned)W), x = cc - y * W;
        for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a < wb.a || b < wb.b || a > wb.c || b > wb.d) continue; int e = c + DX[k] + DY[k] * W; if (C[e].seen == (sid << 1 | 1)) continue;
          int o = 0; if (M[e].in != me) { const Occ& q1 = isWide(me, e) ? A[kx][e] : (two && neck[me][e]) ? an[e] : aw[e]; if (q1.o != -2 && q1.o != me) continue; o = q1.occ; }
          if (strict && o) continue; float st = (k < 4 ? 1.f : 1.414f) * (float)RES; push(e, d + bendCost(C[c].from, c, k) + st * (dirCost(l, k, e, net.inner) + M[e].h * (float)HIST) + (o ? o * (float)pres * st * 8 : 0), c, a, b); }
        if (OV[cc] == -2 || OV[cc] == me) for (int m = 0; m < NL; m++) if (m != l && (m < 2 || net.inner)) { int e = m * N + cc; if (legal(n, e)) { int o = occV[cc]; if (!(strict && o)) push(e, d + VC + histV[cc] * 3 + o * (float)pres * vpen, c, x, y); } } }
      if (hit < 0) { start = -1; break; }
      vector<int> seg; for (int c = hit; c != -1; c = C[c].from) seg.push_back(c);
      r.segs.push_back(seg); left = comps(n) - 1; }
    vector<char> seen(uf.size(), 0); if (left > 0) { comps(n); seen[fnd(0)] = 1; for (int i = 1; i < T; i++) if (!seen[fnd(i)]) { seen[fnd(i)] = 1; r.open.push_back(net.terms[i]); } }
    rebuild(n); };
  // repair by ejection chains: the board stays free of overlaps; an open net is inserted through its neighbours at the
  // lowest cost, the displaced nets join the queue, and contested cells become dearer. The best state is kept.
  if (getenv("ROUTE_SAVE")) dump(getenv("ROUTE_SAVE"));
  double fix = argc > 5 ? atof(argv[5]) : 25, t1 = el(); int tries = 0, kept = 0; 
  mt19937 rng(seed); for (int n : ord) if (!nets[n].plane && !R[n].open.empty()) { commit(n, -1); prune(n); rebuild(n); commit(n, 1); }
  fill(dead.begin(), dead.end(), 0); strict = false; cap = 1L << 60; vpen = 3;
  // a resumed supply connection whose via is no longer over its own copper starts again
  for (size_t n = 0; n < nets.size(); n++) if (nets[n].plane && !gnd[ow(n)]) { bool off = false; for (int v : R[n].vias) off |= zone[v] != ow(n); if (off) { fprintf(stderr, "again: %s\n", nets[n].name.c_str()); commit(n, -1); R[n] = Route(); R[n].open = nets[n].terms; } }
  // a resumed net stored with other widths than the present rules (ROUTE_WIDE, ROUTE_WIDE_X) starts again
  for (size_t n = 0; n < nets.size(); n++) { bool off = false; for (auto& c : R[n].cells) if (c.first >= 2 * N && M[c.first].in != ow(n) && c.second != (char)mode(n, c.first)) off = true;
    if (off) { fprintf(stderr, "new width: %s\n", nets[n].name.c_str()); commit(n, -1); R[n] = Route(); R[n].open = nets[n].terms; } }
  vector<int> queue; vector<char> inq(nets.size(), 0); vector<int> ripped(nets.size(), 0); vector<float> stay(nets.size(), 0);
  auto nopen_ = [&]() { int k = 0; for (auto& r : R) k += r.open.size(); return k; };
  for (int n : ord) if (!R[n].open.empty()) { queue.push_back(n); inq[n] = 1; }
  // a net without copper in the queue counts with all of its connections
  auto lost = [&]() { int k = 0; for (int n : queue) k += nets[n].plane ? 1 : comps(n) - 1; return k; };
  vector<Route> bestR = R; int best = nopen_(); vector<float> soft(1, 0);
  double pres0 = getenv("ROUTE_PRES") ? atof(getenv("ROUTE_PRES")) : 6.0; double tl = el();
  while (!queue.empty() && el() - t1 < fix) {
    tries++;
    int pick = rng() % 4 ? 0 : rng() % queue.size(); int n = queue[pick]; queue.erase(queue.begin() + pick); inq[n] = 0;
    if (!R[n].cells.empty() || !R[n].vias.empty()) commit(n, -1);
    pres = pres0 * (0.5 + (rng() % 1000) / 1000.0); if (nets[n].plane) route(n); else complete(n); if (el() - tl > 5) { tl = el(); fprintf(stderr, "t %.0f tries %d queue %zu lost %d best %d\n", el(), tries, queue.size(), lost(), best); } commit(n, 1);
    for (int m : ord) if (m != n && (!R[m].cells.empty() || !R[m].vias.empty()) && conflicts(m)) {
      for (auto& c : R[m].cells) if (M[c.first].in != ow(m) && A[(int)c.second][c.first].occ > 1) M[c.first].h++;
      for (int v : R[m].vias) if (occV[v] > 1) histV[v] += (float)HIST;
      ripped[m]++;
      if (nets[m].plane) { commit(m, -1); R[m] = Route(); R[m].open = nets[m].terms; }
      else { vector<vector<int>> keep; for (auto& q1 : R[m].segs) { bool bad = false; for (size_t i = 0; i < q1.size() && !bad; i++) { int c = q1[i]; if (M[c].in != ow(m) && A[(int)(mode(m, c))][c].occ > 1) bad = true; if (i && q1[i - 1] / N != c / N && occV[c % N] > 1) bad = true; } if (!bad) keep.push_back(q1); }
        commit(m, -1); R[m].segs.swap(keep); rebuild(m); commit(m, 1); } if (!inq[m]) { inq[m] = 1; queue.push_back(m); }
    }
    if (!R[n].open.empty() && !inq[n]) { inq[n] = 1; queue.push_back(n); fill(dead.begin(), dead.end(), 0); }
    int k = lost(); if (k < best) { best = k; bestR = R; kept++; for (int m : queue) { if (nets[m].plane) { bestR[m].open = nets[m].terms; continue; } bestR[m].open.clear(); comps(m); vector<char> seen(uf.size(), 0); seen[fnd(0)] = 1; for (size_t i = 1; i < nets[m].terms.size(); i++) if (!seen[fnd(i)]) { seen[fnd(i)] = 1; bestR[m].open.push_back(nets[m].terms[i]); } }
      fprintf(stderr, "best %d at %.0fs (%d tries)\n", best, el(), tries); }
  }
  for (size_t n = 0; n < nets.size(); n++) commit(n, -1);          // the occupancy maps follow the state that is kept
  R = bestR; for (size_t n = 0; n < nets.size(); n++) commit(n, 1);
  if (getenv("ROUTE_SAVE")) dump(getenv("ROUTE_SAVE"));
  // ---- refinement: every net is taken out and routed again without overlaps; the new path stays only when it is cheaper (length, bends, vias)
  double refine = env("ROUTE_REFINE", 0);
  if (refine > 0) {
    double t2 = el(); fill(dead.begin(), dead.end(), 0); fill(histV.begin(), histV.end(), 0); for (auto& m : M) m.h = 0; cap = 1L << 60; strict = true; const float V0 = env("ROUTE_VIA", 3); VC = V0; BEND = env("ROUTE_BEND", 0); DIRW = env("ROUTE_DIR", 0);
    auto cost = [&](int n) { double c = R[n].vias.size() * V0 + R[n].open.size() * 1000.0; if (nets[n].plane && !gnd[ow(n)]) for (int v : R[n].vias) if (zone[v] != ow(n)) c += 500; vector<pair<int, int>> e;
      for (auto& e : R[n].cells) if (!legal(n, e.first)) { c += 500; break; }          // a resumed path may break a rule that was added later
      for (auto& q : R[n].segs) { int pd = -1; for (size_t i = 0; i + 1 < q.size(); i++) { if (q[i] / N != q[i + 1] / N) { pd = -1; continue; } int k = dirOf(q[i], q[i + 1]); if (k < 0) continue; c += (k < 4 ? 1 : 1.414) * RES * dirCost(q[i] / N, k, q[i + 1], nets[n].inner);
          if (pd >= 0) { int t = turn(pd, k); c += t == 0 ? 0 : t == 1 ? BEND : t == 2 ? 3 * BEND : 40 * BEND; } pd = k; } } return c; };
    auto check = [&](const char* w, bool rip) { auto cc = clash(); for (size_t n = 0; n < nets.size(); n++) if (int c = cc[n]) { fprintf(stderr, "%s: overlap %s %d\n", w, nets[n].name.c_str(), c); if (rip) { commit(n, -1); route(n); commit(n, 1); } } };
    check("before", true);
    double total = 0; for (size_t n = 0; n < nets.size(); n++) total += cost(n); fprintf(stderr, "refine start %.1f\n", total);
    // groups: a net together with neighbours, so that two paths can change places
    auto redo = [&](vector<int> g) { double c0 = 0; vector<Route> old; for (int n : g) { c0 += cost(n); old.push_back(R[n]); commit(n, -1); } double c1 = 0;
      for (int n : g) { route(n); commit(n, 1); c1 += cost(n); }
      bool ok = c1 < c0 - 1e-3;
      if (!ok) { for (int n : g) commit(n, -1); for (size_t i = 0; i < g.size(); i++) { R[g[i]] = old[i]; commit(g[i], 1); } return 0.0; } return c0 - c1; };
    // push: the net takes its best path through its neighbours, the displaced nets are routed again; kept only when the sum of costs falls
    vector<int> base0(nets.size(), 0);
    auto push = [&](int n) { for (size_t m = 0; m < nets.size(); m++) base0[m] = conflicts(m);
      vector<int> g = {n}; vector<Route> old = {R[n]}; double c0 = cost(n), c1 = 0; commit(n, -1); strict = false; pres = 0.15 + (rng() % 1000) / 1000.0 * 1.2; vpen = 3; route(n); strict = true; commit(n, 1); c1 = cost(n);
      vector<int> hit; for (size_t m = 0; m < nets.size(); m++) if ((int)m != n && conflicts(m) > base0[m]) hit.push_back(m);
      bool ok = c1 < c0 - 0.05 && hit.size() <= 6;
      if (ok) { for (int m : hit) { g.push_back(m); old.push_back(R[m]); c0 += cost(m); commit(m, -1); } shuffle(hit.begin(), hit.end(), rng); for (int m : hit) { route(m); commit(m, 1); c1 += cost(m); if (c1 > c0) { ok = false; } }
        if (c1 >= c0 - 1e-3) ok = false; if (conflicts(n) > base0[n]) ok = false; }
      if (!ok) { for (int m : g) commit(m, -1); for (size_t i = 0; i < g.size(); i++) { R[g[i]] = old[i]; commit(g[i], 1); } return 0.0; } return c0 - c1; };
    // region: all nets around a point are taken out together and negotiated anew, the way the whole board was routed; kept only when their sum of costs falls
    // ROUTE_ZONES: rectangles "x0,y0,x1,y1;..." in mm whose centres are drawn from (default: anywhere)
    vector<array<double, 4>> zones; if (getenv("ROUTE_ZONES")) { stringstream z(getenv("ROUTE_ZONES")); string t; while (getline(z, t, ';')) { array<double, 4> q; if (sscanf(t.c_str(), "%lf,%lf,%lf,%lf", &q[0], &q[1], &q[2], &q[3]) == 4) zones.push_back(q); } }
    long regTries = 0, regOk = 0; vector<int> use(NL * N, 0), ust(NL * N, 0); int us = 0; auto isTerm = [&](int n, int c) { return tcell[c] >= 0 && M[c].in == ow(n); };
    auto count = [&](int n) { us++; for (auto& q : R[n].segs) for (int c : q) { if (ust[c] != us) ust[c] = us, use[c] = 0; use[c]++; } };
    // loose ends left by the cut are shortened to the next branch or pad, and paths that meet end to end become one
    auto clean = [&](int n) { auto& g = R[n].segs; for (bool again = true; again;) { again = false; count(n);
        for (auto& q : g) { while (!q.empty() && !isTerm(n, q.back()) && use[q.back()] < 2) { use[q.back()]--; q.pop_back(); again = true; } size_t f = 0; while (f < q.size() && !isTerm(n, q[f]) && use[q[f]] < 2) { use[q[f]]--; f++; again = true; } if (f) q.erase(q.begin(), q.begin() + f); }
        g.erase(remove_if(g.begin(), g.end(), [](const vector<int>& q) { return q.size() < 2; }), g.end()); }
      for (bool again = true; again;) { again = false; count(n); map<int, vector<int>> e; for (size_t i = 0; i < g.size(); i++) { e[g[i].front()].push_back(i); e[g[i].back()].push_back(i); }
        for (auto& p : e) if (p.second.size() == 2 && p.second[0] != p.second[1] && use[p.first] == 2 && !isTerm(n, p.first)) { auto &a = g[p.second[0]], &b = g[p.second[1]]; if (a.back() != p.first) reverse(a.begin(), a.end()); if (b.front() != p.first) reverse(b.begin(), b.end());
            a.insert(a.end(), b.begin() + 1, b.end()); g.erase(g.begin() + p.second[1]); again = true; break; } } };
    const double TEMP = env("ROUTE_TEMP", 0); double drift = 0;
    auto region = [&]() { part = 0; double x0 = X0, y0 = Y0, x1 = X0 + W * RES, y1 = Y0 + H * RES; if (!zones.empty()) { auto& q = zones[rng() % zones.size()]; x0 = q[0]; y0 = q[1]; x1 = q[2]; y1 = q[3]; } auto u = [&]() { return (rng() % 10000) / 1e4; };
      double px = x0 + (x1 - x0) * u(), py = y0 + (y1 - y0) * u(), hx = 1.0 + 4.0 * u(), hy = 1.0 + 4.0 * u(), part_ = u() < 0.5 ? 1.0 : 0.3 + 0.6 * u();
      // an open connection draws the window to its pad
      int lone = -1; for (int n : ord) if (!R[n].open.empty() && !nets[n].plane && !tc[R[n].open[0]].empty()) lone = n; if (lone >= 0 && u() < 0.9) { int c = tc[R[lone].open[0]][0]; hx = 1.5 + 5 * u(); hy = 1.5 + 5 * u(); px = X0 + c % N % W * RES + (u() - 0.5) * hx; py = Y0 + c % N / W * RES + (u() - 0.5) * hy; part_ = u() < 0.7 ? 1.0 : 0.6 + 0.4 * u(); } else lone = -1;
      int cx = (px - X0) / RES, cy = (py - Y0) / RES, rx = hx / RES, ry = hy / RES;
      Box w = {max(0, cx - rx), max(0, cy - ry), min(W - 1, cx + rx), min(H - 1, cy + ry)}; auto in = [&](int c) { int x = c % N % W, y = c % N / W; return x >= w.a && x <= w.c && y >= w.b && y <= w.d; };
      vector<int> cand; for (int n : ord) { size_t k = 0; for (auto& c : R[n].cells) k += in(c.first); if (n == lone) { cand.push_back(n); continue; } if (k < 2 || (nets[n].plane && k < R[n].cells.size()) || u() > part_) continue; cand.push_back(n); } if (cand.size() < 2) return 0.0;
      regTries++; vector<Route> old; double c0 = 0; for (int n : cand) { old.push_back(R[n]); c0 += cost(n); } local = true; wb = {max(0, w.a - 1), max(0, w.b - 1), min(W - 1, w.c + 1), min(H - 1, w.d + 1)}; const int rim = 1.6 / RES; pb = {w.a - rim, w.b - rim, w.c + rim, w.d + rim};
      vector<Route> far; vector<vector<vector<int>>> keep; for (int n : cand) { part = 0; commit(n, -1); vector<vector<int>> k; if (!nets[n].plane) for (auto& q : R[n].segs) { vector<int> run; for (int c : q) { if (!in(c)) { run.push_back(c); continue; } if (run.size() > 1) k.push_back(run); run.clear(); } if (run.size() > 1) k.push_back(run); } keep.push_back(k); R[n] = Route(); R[n].segs = k; if (!nets[n].plane) { rebuild(n); part = 2; commit(n, 1); part = 1; commit(n, 1); } far.push_back(R[n]); } part = 1;      // copper far from the window is counted once and left alone
      close = cand; { set<int> have(cand.begin(), cand.end()); for (size_t m = 0; m < nets.size(); m++) if (!have.count(m)) for (auto& c : R[m].cells) if (want(c.first)) { close.push_back(m); break; } } vector<int> turnOrder(cand.size()); iota(turnOrder.begin(), turnOrder.end(), 0); shuffle(turnOrder.begin(), turnOrder.end(), rng); map<int, unsigned short> h0; vector<int> v0; vector<char> badn(cand.size(), 1); strict = false; vpen = 3; pres = 0.25; bool ok = false; double c1 = 0;
      for (int it = 0; it < (lone >= 0 ? 90 : 24) && !ok; it++) { for (int i : turnOrder) if (badn[i]) { int n = cand[i]; if (!R[n].cells.empty() || !R[n].vias.empty()) commit(n, -1); R[n] = Route(); if (nets[n].plane) route(n); else { R[n].segs = keep[i]; complete(n); clean(n); rebuild(n); } commit(n, 1); if (!R[n].open.empty()) { it = 99; break; } }
        if (it >= 99) break; paint(true); ok = true; vector<int> bc, bv; for (size_t i = 0; i < cand.size(); i++) { badn[i] = real(cand[i], &bc, &bv) > 0; if (badn[i]) ok = false; } paint(false);
        for (int c : bc) { h0.emplace(c, M[c].h); M[c].h += 2; } for (int v : bv) { v0.push_back(v); histV[v] += 0.6f; } pres = min(pres * (lone >= 0 ? 1.12 : 1.5), 60.0); }
      for (auto& q : h0) M[q.first].h = q.second; for (int v : v0) histV[v] = 0; strict = true; local = false; wb = {0, 0, W - 1, H - 1}; for (size_t i = 0; i < cand.size(); i++) { int n = cand[i]; part = 1; commit(n, -1); if (!nets[n].plane) { part = 2; swap(R[n], far[i]); commit(n, -1); swap(R[n], far[i]); } part = 0; commit(n, 1); }
      if (ok) for (int n : cand) c1 += cost(n); if (ok) ok = c1 < c0 - 1e-3 || (TEMP > 0 && drift + c1 - c0 < TEMP && u() < exp((c0 - c1) / (TEMP / 8)));
      if (!ok) { for (int n : cand) commit(n, -1); for (size_t i = 0; i < cand.size(); i++) { R[cand[i]] = old[i]; commit(cand[i], 1); } return 0.0; } regOk++; drift = max(0.0, drift + c1 - c0); return c0 - c1; };
    if (getenv("ROUTE_REGION")) { double g = 0, tp = el(), sum = 0; while (el() - t2 < refine) { g += region(); if (el() - tp > 15) { tp = el(); sum += g; fprintf(stderr, "refine region %.0fs gain %.1f total %.1f (%ld of %ld)\n", el(), g, total - sum, regOk, regTries); g = 0; } } total -= sum + g; fprintf(stderr, "refine region end total %.1f\n", total); }
    for (int pass = 0; el() - t2 < refine; pass++) { double gain = 0; shuffle(ord.begin(), ord.end(), rng);
      if (pass && pass % 2 == 0) { for (int n : ord) if (el() - t2 < refine && !R[n].segs.empty()) gain += push(n); }
      else if (pass < 3 || pass % 3 == 0) { for (int n : ord) if (el() - t2 < refine && !R[n].segs.empty()) gain += redo({n}); }
      else { vector<int> at(NL * N, -1); for (size_t n = 0; n < nets.size(); n++) for (auto& c : R[n].cells) at[c.first] = n;
        for (int n : ord) { if (el() - t2 > refine) break; if (R[n].segs.empty()) continue; vector<pair<int, int>> cnt; vector<int> hits; const int rr = (int)(0.5 / RES);
          for (size_t i = 0; i < R[n].cells.size(); i += 3) { int c = R[n].cells[i].first, l = c / N, x = c % N % W, y = c % N / W; for (int k = 0; k < 8; k++) for (int q = 3; q <= rr; q++) { int a = x + DX[k] * q, b = y + DY[k] * q; if (a < 0 || b < 0 || a >= W || b >= H) break; int m = at[l * N + b * W + a]; if (m >= 0 && m != n) { hits.push_back(m); break; } } }
          if (hits.empty()) continue; int m = hits[rng() % hits.size()]; vector<int> g = {m, n}; if (pass % 3 == 2) { int m2 = hits[rng() % hits.size()]; if (m2 != m) g.insert(g.begin(), m2); } gain += redo(g); } }
      total -= gain; fprintf(stderr, "refine pass %d %.0fs gain %.1f total %.1f\n", pass, el(), gain, total);  }
    if (getenv("ROUTE_SAVE")) dump((string(getenv("ROUTE_SAVE")) + ".fine").c_str());
    check("after", false);
  }
  FILE* o = fopen(argv[2], "w"); int nopen = 0, nvia = 0; double len = 0;
  for (size_t n = 0; n < nets.size(); n++) { nopen += R[n].open.size(); nvia += R[n].vias.size();
    for (int t : R[n].open) fprintf(o, "open %zu %d\n", n, t);
    for (int v : R[n].vias) fprintf(o, "via %d %.4f %.4f\n", ow(n), X0 + (v % W) * RES, Y0 + (v / W) * RES);
    auto md = [&](int c) { return (char)(M[c].in == ow(n) ? kn[n] : mode(n, c)); };
    for (auto& s : R[n].segs) { size_t i = 0; while (i + 1 < s.size()) { if (s[i] / N != s[i + 1] / N) { i++; continue; } int d = s[i + 1] - s[i]; char m = M[s[i]].in == ow(n) ? kn[n] : mode(n, s[i]); size_t j = i + 1; while (j + 1 < s.size() && s[j + 1] - s[j] == d && s[j + 1] / N == s[j] / N && md(s[j]) == m && md(s[j + 1]) == m) j++;
        if (widths[(int)md(s[j])] < widths[(int)m]) m = md(s[j]);
        int a = s[i], b = s[j]; double x1 = a % W, y1 = (a % N) / W, x2 = b % W, y2 = (b % N) / W; len += hypot(x2 - x1, y2 - y1) * RES;
        fprintf(o, "seg %d %d %.4f %.4f %.4f %.4f %.4f\n", ow(n), a / N, X0 + x1 * RES, Y0 + y1 * RES, X0 + x2 * RES, Y0 + y2 * RES, widths[(int)m]); i = j; } } }
  for (int t = 0; t < nterm; t++) if (sealed[t]) fprintf(o, "sealed %d\n", t);
  for (int c = 0; c < NL * N; c++) if (heat[c] >= 3) fprintf(o, "heat %d %.2f %.2f %.0f\n", c / N, X0 + (c % W) * RES, Y0 + ((c % N) / W) * RES, heat[c]);
  fclose(o);
  printf("{\"nets\": %zu, \"terminals\": %d, \"open\": %d, \"ripped\": %zu, \"vias\": %d, \"length_mm\": %.0f}\n", (size_t)base, nterm, nopen, rip.size(), nvia, len);
}
