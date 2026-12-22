"""Assign two-pad parts to a lattice of slots by simulated annealing on the wire length.

The rows and columns are designed by hand (fan-out channel, pitch, rotation); only the question of which part
stands in which slot, and which way round, is optimised: total wire length plus a penalty for every crossing of
two air wires, since each crossing costs a pair of vias. The seed is fixed, so the plan is reproducible.
"""
import os
import subprocess
import tempfile

GAP = 0.27
SEED = int(os.environ.get('R20_SEED', '4'))
CROSS = 1.2     # mm of wire length one crossing is worth
PLANES = {'GND', 'SYS_3V3', 'AU_GND'}


def col(x, y0, n, pitch=0.95):
    return [(x, round(y0 + i * pitch, 3), 0) for i in range(n)]


def row(y, x0, n, pitch=0.95):
    return [(round(x0 + i * pitch, 3), y, 90) for i in range(n)]


def assign(t, groups, side, anchors=None, weights=None, sweeps=12000, seed=None, why=None):
    """groups: [(parts, slots)]. anchors: {part: (ic, pad)} ties a plane-only capacitor to its supply pin."""
    seed = SEED if seed is None else seed
    anchors, weights = anchors or {}, weights or {}
    parts, slots, allowed = [], [], {}
    for ds, sl in groups:
        idx = list(range(len(slots), len(slots) + len(sl)))
        slots += sl
        for d in ds:
            parts.append(d)
            allowed[d] = idx
    lay = t.lay
    mine = set(parts)
    shape = {}
    for d in parts:
        for a in (0, 90, 180, 270):
            _, _, bb = t.size_at(d, a, side)
            ps = [(n, x - (bb[0] + bb[2]) / 2, y - (bb[1] + bb[3]) / 2) for _, n, x, y in t.pads(d, (0.0, 0.0, a, side))]
            shape[d, a] = ((bb[2] - bb[0]) / 2, (bb[3] - bb[1]) / 2, ps)
    ok, tested = {}, {}
    for d in parts:
        good = []
        for s in allowed[d]:
            key = (lay.b.comps[d].fp.title, s)
            if key in tested:
                if tested[key]:
                    good.append(s)
                continue
            x, y, a = slots[s]
            _, _, bb = t.size_at(d, a, side)
            pl = (x - (bb[0] + bb[2]) / 2, y - (bb[1] + bb[3]) / 2, a, side)
            old = lay.place[d]
            lay.place[d] = pl
            bad = [c for c in lay.conflicts([d]) if d in c[1:3] and not (mine - {d}) & set(c[1:3])]
            lay.place[d] = old
            tested[key] = not bad
            if not bad:
                good.append(s)
        ok[d] = good
        if not good:
            raise SystemExit(f'no slot for {d}')
    static = {}
    for d in lay.place:
        if d in mine or lay.place[d][0] < -50:
            continue
        for num, n, x, y in t.pads(d):
            if n and n not in PLANES:
                static.setdefault(n, []).append((x, y))
            static.setdefault((d, num), []).append((x, y))
    nets = sorted({p[0] for d in parts for p in shape[d, 0][2] if p[0] and p[0] not in PLANES})
    num = {n: i for i, n in enumerate(nets)}
    code = lambda n: num.get(n, -2 if n in ('GND', 'AU_GND') else -1)
    out = [f'{len(parts)} {len(slots)} {len(nets)} {GAP} {CROSS} {sweeps * len(parts)} {seed}', ' '.join(str(weights.get(n, 1.0)) for n in nets)]
    for n in nets:
        pts = static.get(n, [])
        out.append(' '.join([str(len(pts))] + [f'{v:.4f}' for p in pts for v in p]))
    out += [f'{x} {y} {int(a % 180 == 90)}' for x, y, a in slots]
    for d in parts:
        q = static[anchors[d]][0] if d in anchors else None
        out.append(' '.join(f'{v:.4f}' for v in (*shape[d, 0][:2], *shape[d, 90][:2])) + (f' 1 {q[0]:.4f} {q[1]:.4f}' if q else ' 0 0 0'))
        for a in (0, 90, 180, 270):
            ps = shape[d, a][2]
            out.append(' '.join([str(len(ps))] + [f'{code(n)} {x:.4f} {y:.4f}' for n, x, y in ps]))
        out.append(' '.join(map(str, [len(ok[d])] + ok[d])))
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'anneal.cpp')
    exe = os.path.join(tempfile.gettempdir(), f'r20-anneal-{os.getuid()}')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-std=c++17', '-o', f'{exe}.{os.getpid()}', src], check=True)
        os.replace(f'{exe}.{os.getpid()}', exe)
    with tempfile.NamedTemporaryFile('w') as f:
        f.write('\n'.join(out) + '\n')
        f.flush()
        res = subprocess.run([exe, f.name], check=True, capture_output=True, text=True).stdout.split('\n')
    if not res[0].startswith('ok'):
        raise SystemExit(f'slots exhausted at {parts[int(res[0].split()[1])]}: {len(parts)} parts, {len(set().union(*map(set, ok.values())))} usable slots')
    for d, ln in zip(parts, res[1:]):
        s, f = map(int, ln.split())
        x, y, a = slots[s]
        t.at(d, x, y, (a + 180 * f) % 360, side, why[d] if isinstance(why, dict) else why)
    return res[0]
