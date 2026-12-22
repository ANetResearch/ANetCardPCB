#!/usr/bin/env python3
"""Impedance of outer-layer lines from a 2D electrostatic field solution (finite differences, quasi-TEM).

    python3 tools/eda/field2d.py
The cross-section holds the copper thickness, the solder mask, the outer ground pour next to the line and the plane below.
Z0 = sqrt(L C) with L from the same geometry in air. Differential: both lines at +-1 V (odd mode), Zdiff = 2 Z_odd.
"""
import numpy as np

EPS0, C0 = 8.854e-12, 2.998e8
H, ER, T, MASK, ER_MASK = 0.2104, 4.4, 0.035, 0.02, 3.8       # JLC04161H-7628: prepreg, dielectric constant, finished copper, mask (mm)


def capacitance(w, gap, s=None, er=ER, h=H, plane=True, step=0.0105, half=None):
    """Capacitance per metre (odd mode when s, the spacing of a pair, is given). gap: line to the ground pour, None for no pour."""
    d = step; W = half or (w * 2 + (gap or 0.6) + 1.6); air = 1.2
    nx, nh, nt, nm = int(round(W / d)) + 1, int(round(h / d)), max(2, int(round(T / d))), max(1, int(round(MASK / d)))
    ny = nh + int(round(air / d)) + 1; x = np.arange(nx) * d
    fixed = np.full((nx, ny), np.nan)                      # half model: x = 0 is the symmetry line (even: single line, odd: pair)
    fixed[:, -1] = 0; fixed[-1, :] = 0
    if plane:
        fixed[:, 0] = 0
    a, b = (0, w / 2) if s is None else (s / 2, s / 2 + w)
    line = (x >= a - d / 2) & (x < b + d / 2 - 1e-9); fixed[np.ix_(line, range(nh, nh + nt + 1))] = 1
    if gap is not None:
        fixed[np.ix_(x >= b + gap - d / 2, range(nh, nh + nt + 1))] = 0
    if s is not None:
        fixed[0, :] = 0
    copper = ~np.isnan(fixed)

    def solve(diel):
        e = np.ones((nx, ny - 1))                          # permittivity of the cell row above node row j
        if diel:
            e[:, :nh] = er; top = np.where(copper[:, nh + 1], nh + nt, nh)
            for i in range(nx):
                e[i, top[i]:top[i] + nm] = ER_MASK
                if top[i] == nh:
                    e[i, nh:nh + nm] = ER_MASK
        gy = e.copy(); gx = np.empty((nx - 1, ny)); m = (e[:-1] + e[1:]) / 2
        gx[:, 1:-1] = (m[:, :-1] + m[:, 1:]) / 2; gx[:, 0] = m[:, 0] / 2; gx[:, -1] = m[:, -1] / 2
        gy[0] /= 2; gy[-1] /= 2

        def lap(v):
            r = np.zeros_like(v); fx = gx * (v[1:] - v[:-1]); fy = gy * (v[:, 1:] - v[:, :-1])
            r[1:] += fx; r[:-1] -= fx; r[:, 1:] += fy; r[:, :-1] -= fy
            return r
        diag = np.zeros((nx, ny)); diag[1:] += gx; diag[:-1] += gx; diag[:, 1:] += gy; diag[:, :-1] += gy
        free = ~copper; v = np.where(copper, np.nan_to_num(fixed), 0.0)
        r = np.where(free, -lap(v), 0); z = r / diag; p = z.copy(); rz = (r * z).sum(); r0 = rz        # preconditioned conjugate gradients
        for _ in range(4000):
            q = np.where(free, lap(p), 0); al = rz / (p * q).sum(); v += al * p; r -= al * q; z = r / diag
            new = (r * z).sum(); p = z + new / rz * p; rz = new
            if rz < 1e-12 * r0:
                break
        return EPS0 * (v * lap(v)).sum() * (2 if s is None else 1)         # energy; a single line is twice the half model
    return solve(True), solve(False)


def z0(w, gap, s=None, **k):
    c, ca = capacitance(w, gap, s, **k); z = 1 / (C0 * np.sqrt(c * ca))
    return (2 * z if s is not None else z), c / ca


def _job(a):
    return a, round(float(z0(*a)[0]), 1)


if __name__ == '__main__':
    import multiprocessing as mp
    jobs = [(w, g) for w in (0.30, 0.33, 0.36) for g in (0.254, 0.35, 0.5, None)] + [(w, 0.254) for w in (0.127, 0.203)] + [(w, g, s) for w, s in ((0.25, 0.15), (0.20, 0.15), (0.23, 0.20)) for g in (0.254, 0.5)]
    with mp.Pool(6) as p:
        for a, z in p.imap(_job, jobs):
            print(('pair  w %.3f gap to pour %s spacing %.2f' if len(a) == 3 else 'line  w %.3f gap to pour %s') % a, z, 'ohm', flush=True)
    er = z0(0.152, 0.254)[1]; print('effective permittivity', round(er, 2), 'delay', round(float(np.sqrt(er)) / C0 * 1e9, 2), 'ps/mm')
