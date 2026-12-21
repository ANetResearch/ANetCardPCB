"""Convert a binary STL into the compact mesh format used by the site's WebGL model.

Output (JSON): positions as little-endian float32, normals as int8 (unit vector x 127) and triangle
indices as uint16, each base64 encoded. Normals are creased: a corner averages the normals of the
faces around its vertex that lie within CREASE degrees of its own face, so curved surfaces render
smooth and edges stay sharp.

The transform maps the part into the site frame: the axis of a key cap becomes +Z with the cap's
bottom face at Z = 0 and its axis at the origin.

Usage: python3 -I tools/site/stl2mesh.py <in.stl> <out.json> --axis X,Y,Z --up y|-y|z|-z|x|-x
         [--name NAME] [--source TEXT] [--license SPDX] [--notice TEXT]
The input is treated as data only; run with -I when it comes from a download.
"""
import argparse
import base64
import json
import math
import struct
import sys
from array import array

CREASE = 35.0


def load_stl(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[80:84])[0]
    if 84 + 50 * n != len(b):
        sys.exit('not a binary STL (size does not match the triangle count)')
    tris = []
    for i in range(n):
        off = 84 + 50 * i + 12
        v = struct.unpack('<9f', b[off:off + 36])
        tris.append(((v[0], v[1], v[2]), (v[3], v[4], v[5]), (v[6], v[7], v[8])))
    return tris


def sub(a, b):
    return a[0] - b[0], a[1] - b[1], a[2] - b[2]


def cross(a, b):
    return a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]


def unit(v):
    n = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    return (v[0] / n, v[1] / n, v[2] / n) if n > 0 else (0.0, 0.0, 0.0)


def frame(up):
    """Rotation (rows) that maps the STL axis `up` to +Z, as a proper rotation."""
    axes = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}
    s = -1 if up.startswith('-') else 1
    u = tuple(s * c for c in axes[up.lstrip('-')])
    # pick the remaining two axes so that (e1, e2, u) is right-handed
    cand = [axes[k] for k in 'xyz' if axes[k] != tuple(abs(c) for c in u)]
    e1 = cand[0]
    e2 = cross(u, e1)
    return e1, e2, u


def convert(path, axis, up):
    tris = load_stl(path)
    e1, e2, ez = frame(up)

    def tf(p):
        q = sub(p, axis)
        return (q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2],
                q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2],
                q[0] * ez[0] + q[1] * ez[1] + q[2] * ez[2])

    tris = [tuple(tf(p) for p in t) for t in tris]
    zmin = min(p[2] for t in tris for p in t)
    tris = [tuple((p[0], p[1], p[2] - zmin) for p in t) for t in tris]
    key = lambda p: (round(p[0], 4), round(p[1], 4), round(p[2], 4))  # noqa: E731
    vid, verts, faces, fn = {}, [], [], []
    for t in tris:
        n = cross(sub(t[1], t[0]), sub(t[2], t[0]))
        if math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) < 1e-10:
            continue
        ids = []
        for p in t:
            k = key(p)
            if k not in vid:
                vid[k] = len(verts)
                verts.append(k)
            ids.append(vid[k])
        if len(set(ids)) < 3:
            continue
        faces.append(ids)
        fn.append(unit(n))
    around = [[] for _ in verts]
    for fi, f in enumerate(faces):
        for v in f:
            around[v].append(fi)
    cosc = math.cos(math.radians(CREASE))
    out_v, out_n, out_i, seen = [], [], [], {}
    for fi, f in enumerate(faces):
        for v in f:
            acc = [0.0, 0.0, 0.0]
            for g in around[v]:
                if sum(a * b for a, b in zip(fn[g], fn[fi])) >= cosc:
                    acc = [a + b for a, b in zip(acc, fn[g])]
            n = unit(acc)
            qn = tuple(max(-127, min(127, round(c * 127))) for c in n)
            k = (v, qn)
            if k not in seen:
                seen[k] = len(out_v)
                out_v.append(verts[v])
                out_n.append(qn)
            out_i.append(seen[k])
    if len(out_v) > 65535:
        sys.exit('too many vertices for uint16 indices')
    pos = array('f', [c for p in out_v for c in p])
    nor = array('b', [c for p in out_n for c in p])
    idx = array('H', out_i)
    if sys.byteorder != 'little':
        pos.byteswap()
        idx.byteswap()
    lo = [min(p[i] for p in out_v) for i in range(3)]
    hi = [max(p[i] for p in out_v) for i in range(3)]
    return {
        'vertices': len(out_v), 'triangles': len(out_i) // 3,
        'bounds': [[round(c, 3) for c in lo], [round(c, 3) for c in hi]],
        'position': base64.b64encode(pos.tobytes()).decode('ascii'),
        'normal': base64.b64encode(nor.tobytes()).decode('ascii'),
        'index': base64.b64encode(idx.tobytes()).decode('ascii'),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--axis', required=True, help='point on the part axis, STL frame, mm (X,Y,Z)')
    ap.add_argument('--up', required=True, choices=['x', '-x', 'y', '-y', 'z', '-z'])
    ap.add_argument('--name', default='')
    ap.add_argument('--source', default='')
    ap.add_argument('--license', default='')
    ap.add_argument('--notice', default='')
    a = ap.parse_args()
    axis = tuple(float(v) for v in a.axis.split(','))
    m = convert(a.src, axis, a.up)
    data = {'name': a.name, 'source': a.source, 'license': a.license, 'notice': a.notice, **m}
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print({k: v for k, v in data.items() if k not in ('position', 'normal', 'index')})


if __name__ == '__main__':
    main()
