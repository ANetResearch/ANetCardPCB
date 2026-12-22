#!/usr/bin/env python3
"""Transient check of the USB / battery power path (D4, Q3, Q4, Q5, R22, R24): USB is removed at t = 20 ms under a constant load.

Two circuits: "as drawn" (up to R25) has the gate of Q5 on $6N72; "proposed" (R26) has it on VBUS with a 2.2 kohm bleeder
and 11 uF on VBUS. Square-law MOSFETs with a body diode, backward Euler.
Typical values, for the switching behaviour only; not a replacement for SPICE with vendor models. Needs numpy.

    python3 tools/eda/power_path.py [out.json]
"""
import json
import sys
import numpy as np

VT = 0.02585


def diode(v, i_s, n=1.0, r=0.0):
    x = np.clip(v / (n * VT), -60, 38)
    i = i_s * (np.exp(x) - 1)
    return i / (1 + abs(i) * r / 0.1) if r else i


def nmos(vg, vd, vs, vt, k):
    """Drain to source current, symmetric."""
    if vd < vs:
        return -nmos(vg, vs, vd, vt, k)
    ov = vg - vs - vt
    if ov <= 0:
        return 1e-9 * (vd - vs)
    u = vd - vs
    return k * (ov * u - u * u / 2) if u < ov else k * ov * ov / 2


def pmos(vg, vs, vd, vt, k):
    """Source to drain current of a P-channel part."""
    return nmos(-vg, -vd, -vs, vt, k)


def run(vbat, load, fixed, bleed=4.7e3, c_vbus=57e-6, t_end=1.2):
    # nodes: VBUS, X = $6N72, G = $6N70, VIN (with VOUT behind Q1, on)
    C = np.array([c_vbus, 3e-9, 1e-9, 65e-6]); v = np.array([5.0, 4.7, 0.0, 4.7]); t, out, dt = 0.0, [], 1e-5
    isd, isb = 1e-6, 3e-13                    # Schottky 1N5819WS: about 0.3 V at 100 mA; AO3401A body diode: about 0.7 V at 100 mA

    def f(v, t):
        b, x, g, vin = v
        usb = (5.0 - b) / 0.15 if t < 0.02 else 0.0
        d4 = diode(b - x, isd)
        q4 = pmos(g, vin, x, 0.9, 14) - diode(x - vin, isb)       # source VIN, drain X
        q3 = pmos(x, vin, vbat, 0.9, 14) - diode(vbat - vin, isb)      # source VIN, drain BAT
        q5 = nmos(b if fixed else x, g, 0.0, 1.05, 20)
        il = load if vin > 2.5 else load * max(vin, 0) / 2.5
        return np.array([usb - d4 - b / 200e3 - (b / bleed if fixed else 0) - 60e-6 * (b > 0.5), d4 + q4 - x / 100e3, (vin - g) / 100e3 - q5, -q4 - q3 - il])
    while t < t_end:
        w = v.copy(); ok = False
        for _ in range(40):
            r = C * (w - v) / dt - f(w, t + dt); J = np.zeros((4, 4))
            for j in range(4):
                e = np.zeros(4); e[j] = 1e-6; J[:, j] = ((C * (w + e - v) / dt - f(w + e, t + dt)) - r) / 1e-6
            s = np.linalg.solve(J, -r); s = np.clip(s, -0.1, 0.1); w += s
            if np.abs(s).max() < 1e-6:
                ok = True; break
        if not ok:
            dt /= 2
            if dt < 1e-10:
                raise RuntimeError('no convergence')
            continue
        v = w; t += dt; out.append([t, *v]); dt = min(dt * 1.3, 2e-3 if t > 0.03 else 2e-4)
        if t < 0.02 < t + dt:
            dt = 0.02 - t + 1e-7
    return np.array(out)


def main(out=None):
    res = []
    for fixed in (False, True):
        for vbat in (3.6, 3.9, 4.2):
            for load in (0.05, 0.3):
                a = run(vbat, load, fixed, **({'bleed': 2.2e3, 'c_vbus': 11e-6} if fixed else {})); end = a[-1]; below = np.nonzero(a[:, 4] < vbat - 0.1)[0]; last = below[-1] + 1 if len(below) else 0; good = a[max(last, 0):] if last < len(a) else a[:0]
                res.append({'circuit': 'proposed' if fixed else 'as drawn', 'vbat': vbat, 'load_a': load, 'usb_mode_vin': round(float(a[a[:, 0] < 0.02][-1][4]), 2),
                            'vin_end': round(float(end[4]), 2), 'gate_q3_end': round(float(end[2]), 2), 'drop_end': round(float(vbat - end[4]), 2),
                            'vin_min_after': round(float(a[a[:, 0] > 0.02][:, 4].min()), 2), 'battery_fet_on_after_ms': round(max(float(good[0, 0] - 0.02), 0) * 1e3, 1) if len(good) else None})
                print(res[-1])
    if out:
        json.dump(res, open(out, 'w'), indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:])
