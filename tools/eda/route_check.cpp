// Trial router: negotiated-congestion (PathFinder) maze routing on the two outer layers plus any inner signal layers.
// Layers: 0 top, 1 bottom, 2.. inner signal layers; shape layer 2 means "through all layers".
// It measures whether a placement can be routed; its result is evidence, not production routing.
// Input is written by route_check.py. All lengths are millimetres.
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
static double RES, CLR, CLR_HOLE, VIA_D, VIA_COST;
static int W, H, N, ITER, NL = 2;
static double X0, Y0;
struct Net { string name; double w; int plane; vector<int> terms; int owner = -1; };
struct Shape { int net, layer, kind, term; vector<P> p; };  // kind 0 pad, 1 hole/obstacle, 2 track keep-out, 3 no-copper-except-net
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
  double budget = atof(argv[3]); if (argc > 4) NL = 2 + atoi(argv[4]); auto t0 = chrono::steady_clock::now();
  auto el = [&]() { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); };
  FILE* f = fopen(argv[1], "r"); int nn, ns;
  if (fscanf(f, "%lf %lf %lf %d %d %lf %lf %lf %lf %d", &RES, &X0, &Y0, &W, &H, &CLR, &CLR_HOLE, &VIA_D, &VIA_COST, &ITER) != 10) return 2;
  if (fscanf(f, "%d", &nn) != 1) return 2;
  for (int i = 0; i < nn; i++) { char b[256]; Net n; if (fscanf(f, "%255s %lf %d", b, &n.w, &n.plane) != 3) return 2; n.name = b; nets.push_back(n); }
  if (fscanf(f, "%d", &ns) != 1) return 2;
  int nterm = 0;
  for (int i = 0; i < ns; i++) {
    Shape s; int k; if (fscanf(f, "%d %d %d %d %d", &s.net, &s.layer, &s.kind, &s.term, &k) != 5) return 2;
    for (int j = 0; j < k; j++) { double x, y; if (fscanf(f, "%lf %lf", &x, &y) != 2) return 2; s.p.push_back({x, y}); }
    nterm = max(nterm, s.term + 1); shapes.push_back(s);
  }
  fclose(f);
  N = W * H; widths = {nets[0].w};
  for (auto& n : nets) widths[0] = min(widths[0], n.w);
  for (auto& n : nets) { bool h = false; for (double w : widths) if (fabs(w - n.w) < 1e-6) h = true; if (!h) widths.push_back(n.w); }
  int K = widths.size(); auto cls = [&](double w) { for (int k = 0; k < K; k++) if (fabs(widths[k] - w) < 1e-6) return k; return 0; };
  if (K > 2) return 3;
  struct Site { short o[2] = {-2, -2}; unsigned short occ[2] = {0, 0}; short in = -1; float hist = 0; };   // kept together for cache locality
  vector<Site> Q(NL * N); vector<short> OV(N, -2); vector<int> tcell(NL * N, -1);
  vector<vector<int>> tc(nterm); vector<int> tnet(nterm, -1); vector<char> tTH(nterm, 0);
  // board outline margin: cells outside the outline are blocked by the caller through kind-1 shapes
  for (auto& s : shapes) for (int l = 0; l < NL; l++) {
    if (s.layer != 2 && s.layer != l) continue;
    double c = s.kind == 1 ? CLR_HOLE : CLR;
    if (s.kind >= 2) c = 0;
    for (int k = 0; k < K; k++) around(s.p, c + widths[k] / 2, [&](int x, int y, double) { own(Q[id(l, x, y)].o[k], s.kind == 0 || s.kind == 3 ? s.net : -1); });
    double a = 0; for (size_t i = 0, j = s.p.size() - 1; i < s.p.size(); j = i++) a += s.p[j].first * s.p[i].second - s.p[i].first * s.p[j].second;
    bool big = fabs(a / 2) > 2.0;
    around(s.p, max(c, 0.0) + VIA_D / 2 + (s.kind == 0 ? 0.027 : 0), [&](int x, int y, double q) {
      if (s.kind == 0 && s.net >= 0) {
        if (s.layer == 2 || (!big && q < VIA_D / 2)) OV[y * W + x] = -1; else own(OV[y * W + x], s.net);
      } else OV[y * W + x] = s.kind == 3 ? (own(OV[y * W + x], s.net), OV[y * W + x]) : -1;
    });
  }
  for (auto& s : shapes) if (s.kind == 0 && s.net >= 0 && s.term >= 0) {
    tnet[s.term] = s.net; if (s.layer == 2) tTH[s.term] = 1;
    // a large ground pad is stitched to its plane, so the ground pins beside it may simply join it
    { double a = 0; for (size_t i = 0, j = s.p.size() - 1; i < s.p.size(); j = i++) a += s.p[j].first * s.p[i].second - s.p[i].first * s.p[j].second; if (nets[s.net].plane && fabs(a / 2) > 2.0) tTH[s.term] = 1; }
    double cx = 0, cy = 0; for (auto& q : s.p) { cx += q.first; cy += q.second; } cx /= s.p.size(); cy /= s.p.size();
    for (int l = 0; l < NL; l++) if (s.layer == 2 || s.layer == l) {
      size_t before = tc[s.term].size();
      around(s.p, 0, [&](int x, int y, double) { int c = id(l, x, y); Q[c].in = s.net; tcell[c] = s.term; tc[s.term].push_back(c); });
      if (tc[s.term].size() == before) {
        int x = min(W - 1, max(0, (int)lround((cx - X0) / RES))), y = min(H - 1, max(0, (int)lround((cy - Y0) / RES)));
        int c = id(l, x, y); Q[c].in = s.net; tcell[c] = s.term; tc[s.term].push_back(c);
      }
    }
  }
  for (size_t i = 0; i < nets.size(); i++) nets[i].owner = i;
  int base = nets.size(); vector<vector<int>> thOf(base);
  for (int t = 0; t < nterm; t++) if (tnet[t] >= 0) { int n = tnet[t];
    if (!nets[n].plane) { nets[n].terms.push_back(t); continue; }
    if (tTH[t]) { thOf[n].push_back(t); continue; }
    Net u = nets[n]; u.terms = {t}; u.owner = n; nets.push_back(u); }
  // neck-down zones: a wide net may use the signal width within 1.0 mm of its own pads
  vector<vector<char>> neck(nets.size());
  for (int n = 0; n < base; n++) if (cls(nets[n].w) > 0) neck[n].assign(NL * N, 0);
  for (auto& s : shapes) if (s.kind == 0 && s.net >= 0 && !neck[s.net].empty())
    for (int l = 0; l < NL; l++) if (s.layer == 2 || s.layer == l) around(s.p, 1.0, [&](int x, int y, double) { neck[s.net][id(l, x, y)] = 1; });

  vector<unsigned short> occV(N, 0);
  vector<float> histV(N, 0);
  struct Route { vector<pair<int, char>> cells; vector<int> vias; vector<vector<int>> segs; vector<int> open; };
  vector<Route> R(nets.size());
  auto disc = [&](double r) { vector<pair<int, int>> d; int q = (int)floor(r / RES + 1e-6); for (int y = -q; y <= q; y++) for (int x = -q; x <= q; x++) if (hypot(x, y) * RES < r - 1e-6) d.push_back({x, y}); return d; };
  vector<vector<vector<pair<int, int>>>> dT(K, vector<vector<pair<int, int>>>(K));
  vector<vector<pair<int, int>>> dTV(K), dVT(K); auto dVV = disc(VIA_D + CLR);
  for (int a = 0; a < K; a++) { for (int b = 0; b < K; b++) dT[a][b] = disc(widths[a] / 2 + CLR + widths[b] / 2); dTV[a] = disc(widths[a] / 2 + CLR + VIA_D / 2); dVT[a] = dTV[a]; }
  vector<int> st1(NL * N, 0), stV(N, 0); int stamp = 0;
  auto commit = [&](int n, int sgn) {
    Route& r = R[n];
    auto apply = [&](auto at, vector<int>& st, int base, int c, const vector<pair<int, int>>& d) {
      int x = c % W, y = c / W;
      for (auto& q : d) { int a = x + q.first, b = y + q.second; if (a < 0 || b < 0 || a >= W || b >= H) continue; int e = base + b * W + a; if (st[e] == stamp) continue; st[e] = stamp; at(e) += sgn; } };
    auto av = [&](int e) -> unsigned short& { return occV[e]; };
    for (int k = 0; k < K; k++) { stamp++; auto ao = [&, k](int e) -> unsigned short& { return Q[e].occ[k]; };
      for (auto& c : r.cells) apply(ao, st1, (c.first / N) * N, c.first % N, dT[(int)c.second][k]);
      for (int v : r.vias) for (int l = 0; l < NL; l++) apply(ao, st1, l * N, v, dVT[k]); }
    stamp++;
    for (auto& c : r.cells) apply(av, stV, 0, c.first % N, dTV[(int)c.second]);
    for (int v : r.vias) apply(av, stV, 0, v, dVV);
  };
  struct Cell { float g; int from; int seen; int closed; }; vector<Cell> C(NL * N, {0, 0, 0, 0}); int sid = 0; long nexp = 0;
  struct Box { int a, b, c, d; }; vector<Box> tb(nterm, {W, H, 0, 0});
  for (int t = 0; t < nterm; t++) for (int c : tc[t]) { int x = c % W, y = (c % N) / W; tb[t] = {min(tb[t].a, x), min(tb[t].b, y), max(tb[t].c, x), max(tb[t].d, y)}; }
  vector<char> dead(nterm, 0); double pres = 0.6; vector<char> unused; bool strict = false;
  auto mode = [&](int n, int c) { int k = cls(nets[n].w); return k == 0 ? 0 : (neck[n][c] ? 0 : k); };
  auto ow = [&](int n) { return nets[n].owner; };
  auto legal = [&](int n, int c) { if (Q[c].in == ow(n)) return true; short o = Q[c].o[mode(n, c)]; return o == -2 || o == ow(n); };
  auto conf = [&](int n, int c) { return Q[c].in == ow(n) ? 0 : (int)Q[c].occ[mode(n, c)]; };
  const int DX[8] = {1, -1, 0, 0, 1, 1, -1, -1}, DY[8] = {0, 0, 1, -1, 1, -1, 1, -1};
  auto route = [&](int n) {
    Route& r = R[n]; r = Route(); Net& net = nets[n]; if (net.terms.size() < 2 && !net.plane) return;
    vector<char> done(net.terms.size(), 0); vector<int> tree; vector<int> order(net.terms.size());
    auto addTerm = [&](int t) { for (int c : tc[t]) tree.push_back(c); };
    vector<int> tidx(nterm, -1); for (size_t i = 0; i < net.terms.size(); i++) tidx[net.terms[i]] = i;
    
    size_t left = net.terms.size();
    if (net.plane) { for (int t : thOf[net.owner]) addTerm(t); }
    else { done[0] = 1; left--; addTerm(net.terms[0]); }
    for (size_t i = 0; i < net.terms.size(); i++) if (!done[i] && dead[net.terms[i]]) { done[i] = 1; left--; r.open.push_back(net.terms[i]); }
    static vector<char> inTree; inTree.assign(NL * N, 0); for (int c : tree) inTree[c] = 1;
    while (left) {
      sid++; priority_queue<pair<float, int>, vector<pair<float, int>>, greater<pair<float, int>>> q;
      int src = -1; double limit = 1e9; 
      static vector<Box> goal; goal.clear();
      if (!net.plane) for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) goal.push_back(tb[net.terms[i]]);
      auto push = [&](int c, float d, int p) { Cell& e = C[c]; if (e.seen != sid) { e.seen = sid; e.g = 1e30f; e.closed = 0; } if (d < e.g - 1e-6f) { e.g = d; e.from = p;
          float h = 1e9f; int x = c % W, y = (c % N) / W; for (auto& t : goal) { int hx = max(0, max(t.a - x, x - t.c)), hy = max(0, max(t.b - y, y - t.d)); h = min(h, (float)max(hx, hy) + 0.414f * min(hx, hy)); }
          if (goal.empty()) h = 0; q.push({d + h * (float)RES * 1.25f, c}); } };
      if (net.plane) { for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) { src = i; break; } limit = strict ? 6 : 25; for (int c : tc[net.terms[src]]) push(c, 0, -1); }
      else {
        for (int c : tree) push(c, 0, -1); }
      int hit = -1; bool newvia = false;
      while (!q.empty()) {
        int c = q.top().second; float qd = q.top().first; q.pop(); if (C[c].closed) continue; C[c].closed = 1; nexp++; float d = C[c].g; if (d > limit) break; (void)qd;
        if (c >= NL * N) break;
        int l = c / N, cc = c % N, x = cc % W, y = cc / W;
        if (net.plane) { if (inTree[c]) { hit = c; newvia = false; break; }
          if (OV[cc] == -2 || OV[cc] == ow(n)) { bool ok = !(strict && occV[cc]); 
            if (ok) { float vc = 0.7f + occV[cc] * (float)pres * 3 + histV[cc] * 3; if (vc < 0.71f) { hit = c; newvia = true; break; }
              if (vc + d < limit) { limit = vc + d; hit = c; newvia = true; } } } }
        else if (Q[c].in == ow(n) && tcell[c] >= 0 && !done[tidx[tcell[c]]]) { hit = c; break; }
        for (int k = 0; k < 8; k++) { int a = x + DX[k], b = y + DY[k]; if (a < 0 || b < 0 || a >= W || b >= H) continue; int e = id(l, a, b); if (!legal(n, e)) continue;
          int o = conf(n, e); if (strict && o) continue; float s = (k < 4 ? 1.f : 1.414f) * (float)RES; push(e, d + s * (1 + Q[e].hist + o * (float)pres * 8), c); }
        if (!net.plane && (OV[cc] == -2 || OV[cc] == ow(n))) for (int m = 0; m < NL; m++) if (m != l) { int e = m * N + cc; if (legal(n, e)) { int o = occV[cc]; if (!(strict && o)) push(e, d + (float)VIA_COST + histV[cc] * 3 + o * (float)pres * 8, c); } }
      }
      if (hit < 0) { // unreachable: record and skip these terminals
        if (net.plane) { r.open.push_back(net.terms[src]); if (!strict) dead[net.terms[src]] = 1; done[src] = 1; left--; }
        else for (size_t i = 0; i < net.terms.size(); i++) if (!done[i]) { r.open.push_back(net.terms[i]); if (!strict) dead[net.terms[i]] = 1; done[i] = 1; left--; }
        continue; }
      if (net.plane) { done[src] = 1; left--; } else { int i = tidx[tcell[hit]]; done[i] = 1; left--; for (int c : tc[net.terms[i]]) if (!inTree[c]) { inTree[c] = 1; tree.push_back(c); } }
      if (newvia) r.vias.push_back(hit % N);
      vector<int> seg; for (int c = hit; c != -1; c = C[c].from) { seg.push_back(c); if (!inTree[c]) { inTree[c] = 1; tree.push_back(c); }
        r.cells.push_back({c, (char)(Q[c].in == ow(n) ? 0 : mode(n, c))}); if (C[c].from != -1 && C[c].from / N != c / N) r.vias.push_back(c % N); }
      r.segs.push_back(seg);
      if (net.plane) for (int c : tc[net.terms[src]]) if (!inTree[c]) inTree[c] = 1;
    }
  };
  auto conflicts = [&](int n) { int k = 0; for (auto& c : R[n].cells) if (Q[c.first].in != ow(n) && Q[c.first].occ[(int)c.second] > 1) k++; for (int v : R[n].vias) if (occV[v] > 1) k++; return k; };
  vector<int> ord(nets.size()); for (size_t i = 0; i < ord.size(); i++) ord[i] = i;
  auto span = [&](int n) { double a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (int t : nets[n].terms) for (int e : tc[t]) { double x = e % W, y = (e % N) / W; a = min(a, x); b = min(b, y); c = max(c, x); d = max(d, y); } return c - a + d - b; };
  vector<double> sp; for (size_t i = 0; i < nets.size(); i++) sp.push_back(nets[i].plane ? -1 : span(i));
  sort(ord.begin(), ord.end(), [&](int a, int b) { return sp[a] < sp[b]; });
  vector<double> heat(NL * N, 0); fprintf(stderr, "setup %.1fs\n", el());
  int bestbad = 1 << 30, stall = 0;
  for (int it = 0; it < ITER; it++) {
    int bad = 0;
    for (int n : ord) { if (it && (el() > budget || !conflicts(n))) continue; if (it) commit(n, -1); route(n); commit(n, 1); }
    for (int n : ord) { int c = conflicts(n); if (c) bad++; }
    for (size_t n = 0; n < nets.size(); n++) { for (auto& c : R[n].cells) if (Q[c.first].in != ow(n) && Q[c.first].occ[(int)c.second] > 1) { Q[c.first].hist += 0.35f; heat[c.first] += 1; } for (int v : R[n].vias) if (occV[v] > 1) histV[v] += 0.35f; }
    fprintf(stderr, "iter %d %.0fs %d %ldM\n", it, el(), bad, nexp / 1000000); if (bad < bestbad) { bestbad = bad; stall = 0; } else stall++;
    if (!bad || stall >= 8 || el() > budget) break; pres = min(pres * 1.35, 60.0);
  }
  // legalise what is left: rip the nets with the most conflicts, then retry them without any overlap
  vector<int> rip;
  while (true) { int w = -1, wc = 0; for (int n : ord) { int c = conflicts(n); if (c > wc) { wc = c; w = n; } } if (w < 0) break; commit(w, -1); R[w] = Route(); rip.push_back(w); }
  strict = true; reverse(rip.begin(), rip.end());
  for (int n : rip) { route(n); commit(n, 1); }
  // repair: route an open net through its neighbours, re-route the neighbours it displaced, keep the change if fewer
  // connections stay open
  double fix = argc > 5 ? atof(argv[5]) : 25, t1 = el(); int tries = 0, kept = 0; mt19937 rng(7);
  fill(dead.begin(), dead.end(), 0);
  for (;; tries++) {
    vector<int> open; for (int n : ord) if (!R[n].open.empty()) open.push_back(n);
    if (open.empty() || el() - t1 > fix) break;
    int n = open[rng() % open.size()]; vector<pair<int, Route>> old; old.push_back({n, R[n]}); int before = R[n].open.size();
    commit(n, -1); strict = false; pres = 1.5 + rng() % 12; route(n); strict = true; commit(n, 1);
    vector<int> hit; for (int m : ord) if (m != n && !R[m].cells.empty() && conflicts(m)) hit.push_back(m);
    // same-net plane pads may touch each other; only foreign nets are displaced
    if (hit.size() <= 14) {
      for (int m : hit) { old.push_back({m, R[m]}); before += R[m].open.size(); commit(m, -1); }
      shuffle(hit.begin(), hit.end(), rng); for (int m : hit) { route(m); commit(m, 1); }
      int after = 0; for (auto& q : old) after += R[q.first].open.size() + (conflicts(q.first) ? 100 : 0);
      if (after < before || (after == before && rng() % 3 == 0)) { kept++; continue; }
    }
    for (auto& q : old) commit(q.first, -1);
    for (auto& q : old) { R[q.first] = q.second; commit(q.first, 1); }
  }
  fprintf(stderr, "repair %.0fs %d/%d\n", el(), kept, tries);
  FILE* o = fopen(argv[2], "w"); int nopen = 0, nvia = 0; double len = 0;
  for (size_t n = 0; n < nets.size(); n++) { nopen += R[n].open.size(); nvia += R[n].vias.size();
    for (int t : R[n].open) fprintf(o, "open %zu %d\n", n, t);
    for (int v : R[n].vias) fprintf(o, "via %d %.3f %.3f\n", ow(n), X0 + (v % W) * RES, Y0 + (v / W) * RES);
    for (auto& s : R[n].segs) { size_t i = 0; while (i + 1 < s.size()) { if (s[i] / N != s[i + 1] / N) { i++; continue; } int d = s[i + 1] - s[i]; char m = Q[s[i]].in == ow(n) ? 0 : mode(n, s[i]); size_t j = i + 1; while (j + 1 < s.size() && s[j + 1] - s[j] == d && s[j + 1] / N == s[j] / N) j++;
        int a = s[i], b = s[j]; double x1 = a % W, y1 = (a % N) / W, x2 = b % W, y2 = (b % N) / W; len += hypot(x2 - x1, y2 - y1) * RES;
        fprintf(o, "seg %d %d %.3f %.3f %.3f %.3f %.3f\n", ow(n), a / N, X0 + x1 * RES, Y0 + y1 * RES, X0 + x2 * RES, Y0 + y2 * RES, widths[(int)m]); i = j; } } }
  for (int c = 0; c < NL * N; c++) if (heat[c] >= 3) fprintf(o, "heat %d %.2f %.2f %.0f\n", c / N, X0 + (c % W) * RES, Y0 + ((c % N) / W) * RES, heat[c]);
  fclose(o);
  printf("{\"nets\": %zu, \"terminals\": %d, \"open\": %d, \"ripped\": %zu, \"vias\": %d, \"length_mm\": %.0f}\n", (size_t)base, nterm, nopen, rip.size(), nvia, len);
}
