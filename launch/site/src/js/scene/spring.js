// A critically damped spring toward a target, exact for any time step. s = { x, v }; omega in rad/s.
// Returns whether it still moves.
export function spring(s, target, omega, dt) {
  const x = s.x - target, e = Math.exp(-omega * dt), k = s.v + omega * x;
  s.x = target + (x + k * dt) * e;
  s.v = (s.v - omega * k * dt) * e;
  return Math.abs(s.x - target) > 1e-5 || Math.abs(s.v) > 1e-4;
}
