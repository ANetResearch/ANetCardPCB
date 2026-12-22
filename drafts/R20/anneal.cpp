// Simulated annealing of parts over slots: weighted air-wire length plus a cost per crossing. Input from slots.py.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>
using namespace std;
struct Pt { double x, y; };
struct Pad { int net; double x, y; };
struct Edge { Pt a, b; };
struct Part { double w[2], h[2]; vector<Pad> p[4]; vector<int> ok, nets; int anchor = 0; double ax = 0, ay = 0; };  // w/h by orientation 0/90, pads by quarter turn
struct Slot { double x, y; int rot; vector<int> near; };
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "r"); int NP, NS, NN; double GAP, CROSS; long steps; int seed;
  if (!f || fscanf(f, "%d %d %d %lf %lf %ld %d", &NP, &NS, &NN, &GAP, &CROSS, &steps, &seed) != 7) return 2;
  vector<Part> P(NP); vector<Slot> S(NS); vector<double> wt(NN); vector<vector<Pt>> fix(NN); vector<vector<int>> users(NN);
  for (auto& w : wt) if (fscanf(f, "%lf", &w) != 1) return 2;
  for (auto& v : fix) { int k; if (fscanf(f, "%d", &k) != 1) return 2; v.resize(k); for (auto& q : v) if (fscanf(f, "%lf %lf", &q.x, &q.y) != 2) return 2; }
  for (auto& s : S) if (fscanf(f, "%lf %lf %d", &s.x, &s.y, &s.rot) != 3) return 2;
  for (int i = 0; i < NP; i++) { auto& p = P[i];
    if (fscanf(f, "%lf %lf %lf %lf %d %lf %lf", &p.w[0], &p.h[0], &p.w[1], &p.h[1], &p.anchor, &p.ax, &p.ay) != 7) return 2;
    for (auto& v : p.p) { int k; if (fscanf(f, "%d", &k) != 1) return 2; v.resize(k); for (auto& q : v) if (fscanf(f, "%d %lf %lf", &q.net, &q.x, &q.y) != 3) return 2; }
    int k; if (fscanf(f, "%d", &k) != 1) return 2; p.ok.resize(k); for (int& q : p.ok) if (fscanf(f, "%d", &q) != 1) return 2;
    for (auto& q : p.p[0]) if (q.net >= 0 && find(p.nets.begin(), p.nets.end(), q.net) == p.nets.end()) { p.nets.push_back(q.net); users[q.net].push_back(i); } }
  for (int a = 0; a < NS; a++) for (int b = 0; b < NS; b++) if (a != b && fabs(S[a].x - S[b].x) < 2.8 && fabs(S[a].y - S[b].y) < 2.8) S[a].near.push_back(b);
  vector<int> at(NP, -1), flip(NP, 0), who(NS, -1);
  auto hit = [&](int a, int s, int b, int t) { int i = S[s].rot, j = S[t].rot; return fabs(S[s].x - S[t].x) < P[a].w[i] + P[b].w[j] + GAP && fabs(S[s].y - S[t].y) < P[a].h[i] + P[b].h[j] + GAP; };
  auto free_ = [&](int a, int s, int e) { if (who[s] >= 0 && who[s] != a && who[s] != e) return false; for (int t : S[s].near) { int b = who[t]; if (b >= 0 && b != a && b != e && hit(a, s, b, t)) return false; } return true; };
  vector<vector<Edge>> W(NN); vector<double> L(NN, 0); vector<Pt> pts;
  auto wire = [&](int n, vector<Edge>& E) { pts = fix[n]; E.clear();
    for (int i : users[n]) if (at[i] >= 0) for (auto& q : P[i].p[S[at[i]].rot + 2 * flip[i]]) if (q.net == n) pts.push_back({S[at[i]].x + q.x, S[at[i]].y + q.y});
    size_t k = pts.size(); if (k < 2) return 0.0; static vector<double> best; static vector<int> par; static vector<char> in; best.assign(k, 1e9); par.assign(k, 0); in.assign(k, 0); double T = 0; size_t c = 0; in[0] = 1;
    for (size_t m = 1; m < k; m++) { size_t b = 0; double bd = 1e18; for (size_t i = 1; i < k; i++) if (!in[i]) { double d = hypot(pts[i].x - pts[c].x, pts[i].y - pts[c].y); if (d < best[i]) { best[i] = d; par[i] = c; } if (best[i] < bd) { bd = best[i]; b = i; } } in[b] = 1; T += bd; E.push_back({pts[par[b]], pts[b]}); c = b; }
    return T * wt[n]; };
  auto cr = [](const Edge& e, const Edge& g) { auto o = [](Pt a, Pt b, Pt c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); };
    return max(e.a.x, e.b.x) > min(g.a.x, g.b.x) && max(g.a.x, g.b.x) > min(e.a.x, e.b.x) && o(e.a, e.b, g.a) * o(e.a, e.b, g.b) < -1e-9 && o(g.a, g.b, e.a) * o(g.a, g.b, e.b) < -1e-9; };
  auto crossn = [&](const vector<Edge>& E, int n, const vector<int>& skip) { int k = 0; for (int m = 0; m < NN; m++) { if (m == n || find(skip.begin(), skip.end(), m) != skip.end()) continue; for (auto& e : E) for (auto& g : W[m]) k += cr(e, g); } return k; };
  auto anchor = [&](int i) { if (!P[i].anchor || at[i] < 0) return 0.0; auto& q = P[i].p[S[at[i]].rot + 2 * flip[i]]; double b = 1e9; for (auto& z : q) if (z.net != -2) b = min(b, hypot(S[at[i]].x + z.x - P[i].ax, S[at[i]].y + z.y - P[i].ay)); return 1.5 * b; };
  mt19937 rng(seed); auto U = [&]() { return (rng() >> 5) * (1.0 / (1 << 27)); };
  vector<int> order(NP); for (int i = 0; i < NP; i++) order[i] = i;
  stable_sort(order.begin(), order.end(), [&](int a, int b) { return P[a].h[0] != P[b].h[0] ? P[a].h[0] > P[b].h[0] : P[a].ok.size() < P[b].ok.size(); });
  bool good = false; int stuck = -1;
  for (int tr = 0; tr < 500 && !good; tr++) { fill(at.begin(), at.end(), -1); fill(who.begin(), who.end(), -1); good = true;
    for (int i : order) { double b = 1e18; int bs = -1; vector<Edge> E; for (int s : P[i].ok) if (free_(i, s, -1)) { at[i] = s; double c = anchor(i); for (int n : P[i].nets) c += wire(n, E); if (c < b) { b = c; bs = s; } } at[i] = bs; if (bs < 0) { good = false; stuck = i; break; } who[bs] = i; }
    if (!good) { order.erase(find(order.begin(), order.end(), stuck)); order.insert(order.begin(), stuck); } }
  if (!good) { printf("stuck %d\n", stuck); return 0; }
  for (int n = 0; n < NN; n++) L[n] = wire(n, W[n]);
  auto total = [&](int& X) { double c = 0; X = 0; for (int n = 0; n < NN; n++) c += L[n]; for (int i = 0; i < NP; i++) c += anchor(i); for (int n = 0; n < NN; n++) X += crossn(W[n], n, {}); X /= 2; return c; };
  int X0; double c0 = total(X0); double cur = c0 + CROSS * X0, bestc = cur; vector<int> ba = at, bf = flip;
  vector<vector<Edge>> nw; vector<double> nl;
  for (long k = 0; k < steps; k++) { double T = 4.0 * pow(0.01, (double)k / steps); int d = rng() % NP, s0 = at[d], f0 = flip[d], s1 = U() < 0.85 ? P[d].ok[rng() % P[d].ok.size()] : s0, f1 = s1 != s0 ? (int)(rng() & 1) : 1 - f0, e = s1 != s0 ? who[s1] : -1, fe = e >= 0 ? flip[e] : 0;
    if (e >= 0 && (find(P[e].ok.begin(), P[e].ok.end(), s0) == P[e].ok.end())) continue;
    if (s1 != s0 && (!free_(d, s1, e) || (e >= 0 && (!free_(e, s0, d) || hit(d, s1, e, s0))))) continue;
    vector<int> nets = P[d].nets; if (e >= 0) for (int n : P[e].nets) if (find(nets.begin(), nets.end(), n) == nets.end()) nets.push_back(n);
    auto xs = [&](vector<vector<Edge>*> w) { int x = 0; for (size_t i = 0; i < nets.size(); i++) { x += crossn(*w[i], nets[i], nets); for (size_t j = 0; j < i; j++) for (auto& a : *w[i]) for (auto& b : *w[j]) x += cr(a, b); } return x; };
    double before = anchor(d) + (e >= 0 ? anchor(e) : 0); vector<vector<Edge>*> ow, nwp; for (int n : nets) { before += L[n]; ow.push_back(&W[n]); }
    at[d] = s1; flip[d] = f1; if (e >= 0) { at[e] = s0; flip[e] = rng() & 1; }
    nw.assign(nets.size(), {}); nl.assign(nets.size(), 0); double after = anchor(d) + (e >= 0 ? anchor(e) : 0); for (size_t i = 0; i < nets.size(); i++) { nl[i] = wire(nets[i], nw[i]); after += nl[i]; } for (auto& v : nw) nwp.push_back(&v);
    double dc = after - before; if (dc < 40) dc += CROSS * (xs(nwp) - xs(ow));
    if (dc <= 0 || U() < exp(-dc / T)) { who[s0] = -1; who[s1] = d; if (e >= 0) who[s0] = e; for (size_t i = 0; i < nets.size(); i++) { W[nets[i]] = nw[i]; L[nets[i]] = nl[i]; } cur += dc; if (cur < bestc - 1e-6) { bestc = cur; ba = at; bf = flip; } }
    else { at[d] = s0; flip[d] = f0; if (e >= 0) { at[e] = s1; flip[e] = fe; } } }
  at = ba; flip = bf; for (int n = 0; n < NN; n++) L[n] = wire(n, W[n]); int X1; double c1 = total(X1);
  printf("ok %.1f %d %.1f %d\n", c0, X0, c1, X1); for (int i = 0; i < NP; i++) printf("%d %d\n", at[i], flip[i]);
}
