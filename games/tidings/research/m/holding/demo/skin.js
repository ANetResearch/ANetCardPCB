// The ruler of this page: the skin of the hand as it is drawn, point by point, and how far each point is from the fish.
const NAMES = ['thumb', 'index', 'middle', 'ring', 'little', 'palm'], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export class Skin {
  constructor(H) {
    const M = H.meta, n = H.pos.length / 4, J = M.joints.map((s) => { const f = NAMES.findIndex((x) => s.startsWith(x)); return f >= 0 ? f : /^(hand|mc)/.test(s) ? 5 : -1 }); this.H = H; this.n = n; this.dist = new Float32Array(n).fill(0.05); this.part = new Int8Array(n)
    for (let i = 0; i < n; i++) { let b = 0; for (let k = 1; k < 4; k++) if (H.ww[i * 4 + k] > H.ww[i * 4 + b]) b = k; this.part[i] = J[H.wi[i * 4 + b]] }
    this.list = Int32Array.from({ length: n }, (_, i) => i).filter((i) => this.part[i] >= 0); this.fx = new Float32Array(16); this.deep = new Float32Array(6); this.gap = new Float32Array(6); this.head = new Uint8Array(6)
  }
  /** give: how far the fish yields (m). Results: deep[6] mm inside, gap[6] mm to the nearest point, head[6] touches the zone of eye and gill cover */
  measure(hand, F, give = 0, step = 1) {
    const { H, list, part, dist, deep, gap, head } = this, M = H.meta, lo = M.lo, hi = M.hi, J = hand.rig.M, R = hand.R, P = hand.P, m = hand.m, fx = hand.rig.flex(hand.grip.q, this.fx), pl = hand.touch.plane, sp = hand.touch.spot, dp = M.dp, G = F.d.gill
    deep.fill(0); gap.fill(99); head.fill(0); const s0 = (hi[0] - lo[0]) / 65535, s1 = (hi[1] - lo[1]) / 65535, s2 = (hi[2] - lo[2]) / 65535
    for (let a = 0; a < list.length; a += step) {
      const i = list[a], q = i * 4, w = H.flex, g = (fx[w[q]] * (255 - w[q + 2]) + fx[w[q + 1]] * w[q + 2]) / 255, k = (dp * g) / 127
      const x = lo[0] + H.pos[q] * s0 + H.dpos[q] * k, y = lo[1] + H.pos[q + 1] * s1 + H.dpos[q + 1] * k, z = lo[2] + H.pos[q + 2] * s2 + H.dpos[q + 2] * k; let X = 0, Y = 0, Z = 0
      for (let c = 0; c < 4; c++) { const u = H.ww[q + c] / 255; if (!u) continue; const o = H.wi[q + c] * 12; X += u * (J[o] * x + J[o + 1] * y + J[o + 2] * z + J[o + 3]); Y += u * (J[o + 4] * x + J[o + 5] * y + J[o + 6] * z + J[o + 7]); Z += u * (J[o + 8] * x + J[o + 9] * y + J[o + 10] * z + J[o + 11]) }
      let px = (P[0] + R[0] * X + R[3] * Y + R[6] * Z) * m, py = P[1] + R[1] * X + R[4] * Y + R[7] * Z, pz = P[2] + R[2] * X + R[5] * Y + R[8] * Z, d = F.dist(px, py, pz)
      if (d < 0) { // the skin of the hand is laid flat on the skin of the fish, as in the shader
        let n0 = null; const fi = w[q + 3] > 90, x0 = px, y0 = py, z0 = pz
        for (let c = fi ? 0 : 15; c < (fi ? 2 : 23); c++) { const o = (fi ? w[q + c] : c) * 4, sw = sp[o + 3]; if (sw <= 0) continue; const dx = x0 - sp[o], dy = y0 - sp[o + 1], dz = z0 - sp[o + 2], h = px * pl[o] + py * pl[o + 1] + pz * pl[o + 2] - pl[o + 3], ww = sw * Math.exp(-(dx * dx + dy * dy + dz * dz) * (fi ? 5200 : 2600)); if (h >= 0) continue; n0 ??= this.normal(i, g, J, R, m); const t = Math.max(h, fi ? -0.0042 : -0.006) * Math.min(1, ww * (fi ? 1.6 : 1.2)) * (1 - ss(-0.45, 0.15, n0[0] * pl[o] + n0[1] * pl[o + 1] + n0[2] * pl[o + 2])); px -= pl[o] * t; py -= pl[o + 1] * t; pz -= pl[o + 2] * t }
        if (n0) d = F.dist(px, py, pz); if (d < 0) d += Math.min(give, -d)
      }
      dist[i] = d; const f = part[i], v = d * 1e3; if (-v > deep[f]) deep[f] = -v; if (v < gap[f]) gap[f] = v
      if (v < 1.5 && !head[f]) { const b = F.unbend(px, py, pz, UB), t = b[2]; F.F.row(t); const v4 = Math.min(3.999, Math.max(0, (Math.acos(Math.max(-1, Math.min(1, ((b[1] - (F.F.top + F.F.bot) / 2) * 2) / (F.F.top - F.F.bot)))) / Math.PI) * 4)), j = v4 | 0; if (t < G[j] + (G[j + 1] - G[j]) * (v4 - j)) head[f] = 1 }
    }
    return this
  }
  normal(i, g, J, R, m) { const { H } = this, q = i * 4, x = H.nor[q] * (1 - g) + H.dnor[q] * g, y = H.nor[q + 1] * (1 - g) + H.dnor[q + 1] * g, z = H.nor[q + 2] * (1 - g) + H.dnor[q + 2] * g; let X = 0, Y = 0, Z = 0; for (let c = 0; c < 4; c++) { const u = H.ww[q + c]; if (!u) continue; const o = H.wi[q + c] * 12; X += u * (J[o] * x + J[o + 1] * y + J[o + 2] * z); Y += u * (J[o + 4] * x + J[o + 5] * y + J[o + 6] * z); Z += u * (J[o + 8] * x + J[o + 9] * y + J[o + 10] * z) } const l = Math.hypot(X, Y, Z) || 1; return [((R[0] * X + R[3] * Y + R[6] * Z) * m) / l, (R[1] * X + R[4] * Y + R[7] * Z) / l, (R[2] * X + R[5] * Y + R[8] * Z) / l] }
}
const UB = [0, 0, 0]
