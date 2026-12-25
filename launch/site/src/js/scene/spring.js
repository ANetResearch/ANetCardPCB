// Springs toward a target, exact for any time step. s = { x, v }; omega in rad/s. Both return whether it still moves.
// spring: critically damped, no overshoot. swing: with a damping ratio zeta below 1 it passes its target and comes back, as
// a thing on water does. eps: the distance that counts as arrived (in the unit of x).
export function spring(s, target, omega, dt, eps = 1e-5) {
  const x = s.x - target, e = Math.exp(-omega * dt), k = s.v + omega * x;
  s.x = target + (x + k * dt) * e;
  s.v = (s.v - omega * k * dt) * e;
  return Math.abs(s.x - target) > eps || Math.abs(s.v) > eps * 10;
}
export function swing(s, target, omega, zeta, dt, eps = 1e-5) {
  if (zeta >= 1) return spring(s, target, omega, dt, eps);
  const a = s.x - target, k = zeta * omega, w = omega * Math.sqrt(1 - zeta * zeta), b = (s.v + k * a) / w;
  const e = Math.exp(-k * dt), c = Math.cos(w * dt), n = Math.sin(w * dt);
  s.x = target + e * (a * c + b * n);
  s.v = e * ((b * w - k * a) * c - (a * w + k * b) * n);
  return Math.abs(s.x - target) > eps || Math.abs(s.v) > eps * 10;
}
