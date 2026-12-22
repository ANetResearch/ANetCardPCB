"""Raster placement checks and a small-displacement legaliser for LCEDA Pro boards.

Usage:
    python3 -I layout.py check <file.epro2> [--zones zones.json] [--clearance 0.25]

The checker rasterises every component per board side at 0.05 mm and reports:
  * body overlaps between components on the same side (bodies grown by half the clearance),
  * components inside another footprint's component keep-out region,
  * components inside mechanical zones (for example the battery and the speaker on the
    bottom side), given in a JSON file,
  * components crossing the board outline, unless flagged as edge parts.

A body is the convex hull of the footprint's pads, silkscreen and component-shape layer,
or, for footprints that carry a component keep-out region (the rubber-key contacts), the
region itself. Plated through-hole pads also occupy the opposite side.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom  # noqa: E402
from geom import TOP, BOTTOM, MULTI  # noqa: E402

RES = 0.05


class Raster:
    def __init__(self, x0, y0, x1, y1, res=RES):
        self.x0, self.y0, self.x1, self.y1, self.res = x0, y0, x1, y1, res
        self.W = int(math.ceil((x1 - x0) / res))
        self.H = int(math.ceil((y1 - y0) / res))

    def to_px(self, x, y):
        return (x - self.x0) / self.res, (self.y1 - y) / self.res

    def crop(self, polys, grow=0.0, filled=True):
        """Rasterise polygons into a cropped mask. Returns (row0, col0, bool array) or None."""
        polys = [p for p in polys if len(p) >= 2]
        if not polys:
            return None
        xs = [x for p in polys for x, _ in p]
        ys = [y for p in polys for _, y in p]
        m = grow + 2 * self.res
        c0 = int(math.floor((min(xs) - m - self.x0) / self.res))
        r0 = int(math.floor((self.y1 - max(ys) - m) / self.res))
        c1 = int(math.ceil((max(xs) + m - self.x0) / self.res))
        r1 = int(math.ceil((self.y1 - min(ys) + m) / self.res))
        img = Image.new('1', (max(1, c1 - c0), max(1, r1 - r0)), 0)
        d = ImageDraw.Draw(img)
        w = max(1, int(round(2 * grow / self.res))) if grow > 0 else 1
        for p in polys:
            pts = [((x - self.x0) / self.res - c0, (self.y1 - y) / self.res - r0) for x, y in p]
            if filled and len(pts) >= 3:
                d.polygon(pts, fill=1)
            if grow > 0 or not filled:
                d.line(pts + ([pts[0]] if filled else []), fill=1, width=w, joint='curve')
                if grow > 0:
                    rr = grow / self.res
                    for px, py in (pts if not filled else []):
                        d.ellipse([px - rr, py - rr, px + rr, py + rr], fill=1)
        return r0, c0, np.array(img, dtype=bool)

    def full(self):
        return np.zeros((self.H, self.W), dtype=bool)

    def paint(self, canvas, cm, value=True):
        if cm is None:
            return
        r0, c0, a = cm
        rr0, cc0 = max(r0, 0), max(c0, 0)
        rr1, cc1 = min(r0 + a.shape[0], self.H), min(c0 + a.shape[1], self.W)
        if rr1 <= rr0 or cc1 <= cc0:
            return
        sub = a[rr0 - r0:rr1 - r0, cc0 - c0:cc1 - c0]
        if value:
            canvas[rr0:rr1, cc0:cc1] |= sub
        else:
            canvas[rr0:rr1, cc0:cc1] &= ~sub

    def hits(self, canvas, cm):
        """Number of mask pixels of cm that are set in canvas (pixels outside the canvas count)."""
        if cm is None:
            return 0
        r0, c0, a = cm
        rr0, cc0 = max(r0, 0), max(c0, 0)
        rr1, cc1 = min(r0 + a.shape[0], self.H), min(c0 + a.shape[1], self.W)
        inside = 0
        n = 0
        if rr1 > rr0 and cc1 > cc0:
            sub = a[rr0 - r0:rr1 - r0, cc0 - c0:cc1 - c0]
            n = int(np.count_nonzero(sub & canvas[rr0:rr1, cc0:cc1]))
            inside = int(np.count_nonzero(sub))
        return n + int(np.count_nonzero(a)) - inside


def overlap(a, b):
    if a is None or b is None:
        return 0
    ar, ac, aa = a
    br, bc, ba = b
    r0, c0 = max(ar, br), max(ac, bc)
    r1, c1 = min(ar + aa.shape[0], br + ba.shape[0]), min(ac + aa.shape[1], bc + ba.shape[1])
    if r1 <= r0 or c1 <= c0:
        return 0
    return int(np.count_nonzero(aa[r0 - ar:r1 - ar, c0 - ac:c1 - ac] & ba[r0 - br:r1 - br, c0 - bc:c1 - bc]))


def bbox_rect(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return [(min(xs), min(ys)), (max(xs), min(ys)), (max(xs), max(ys)), (min(xs), max(ys))]


def rect(cx, cy, w, h):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


class Layout:
    """Mutable placement state over a geom.Board."""

    def __init__(self, board, zones=(), clearance=0.25, edge_margin=0.25, edge_parts=(), res=RES, flat_parts=()):
        self.b = board
        self.flat = set(flat_parts)  # copper-only parts (no body), allowed under keep-outs
        self.hole_extra = 0.1          # extra growth around plated holes and slots
        self.keep_margin = 0.05        # margin around keep-out regions (checked against the editor's bounding box)
        self.clr = clearance
        self.edge_margin = edge_margin
        self.edge_parts = set(edge_parts)
        x0, y0, x1, y1 = board.bounds()
        self.r = Raster(x0 - 6, y0 - 6, x1 + 6, y1 + 6, res)
        self.place = {d: (c.x, c.y, c.angle, c.layer) for d, c in board.comps.items()}
        self.zones = list(zones)  # dicts: name, side, poly
        inside = self.r.full()
        for run in board.outline:
            self.r.paint(inside, self.r.crop([run]))
        self.inside = inside
        eroded = inside.copy()
        for run in board.outline:
            self.r.paint(eroded, self.r.crop([run], grow=edge_margin, filled=False), value=False)
        self.allowed = eroded
        self._cache = {}

    # -- geometry per component ------------------------------------------------
    def geom(self, des, placement=None):
        x, y, a, l = placement or self.place[des]
        return self.b.comps[des].geometry(x, y, a, l)

    def masks(self, des, placement=None):
        key = (des, placement or self.place[des])
        if key in self._cache:
            return self._cache[key]
        g = self.geom(des, key[1])
        side = g['side']
        other = BOTTOM if side == TOP else TOP
        half = self.clr / 2
        th = [poly for num, lid, poly in g['pads'] if lid == MULTI] + g.get('slots', []) + g.get('vias', [])
        fp = self.b.comps[des].fp
        if fp.has_region_body or getattr(fp, 'override_body', None) or not g.get('outline'):
            outline = g['body']
            # the editor still checks the device's bounding box against other keep-out regions
            extent = [bbox_rect(g['extent'])] if g.get('extent') else g['body']
        else:
            # physical outline (zones, board edge) and the editor's bounding box (keep-out regions)
            outline = [bbox_rect(g['outline'])]
            extent = [bbox_rect(g.get('extent') or g['outline'])]
        m = {
            'side': side,
            'body': {side: self.r.crop(g['body'] + (g.get('slots') or []), grow=half)},
            'core': {side: None if des in self.flat else self.r.crop(outline)},
            'kcore': {side: None if des in self.flat else self.r.crop(extent)},
            'keep': {},
        }
        if th:
            # plated holes and slots: hole clearance (0.30 mm) on both sides
            m['body'][other] = self.r.crop(th, grow=half + self.hole_extra)
            m['core'][other] = None if des in self.flat else self.r.crop(th)
            m['kcore'][other] = m['core'][other]
        for lid, types, poly in g['keepouts']:
            if 'COMPONENT' not in types:
                continue
            for s in ((TOP, BOTTOM) if lid == MULTI else (lid,)):
                if s in (TOP, BOTTOM):
                    m['keep'].setdefault(s, []).append(self.r.crop([poly], grow=self.keep_margin))
        if len(self._cache) > 4000:
            self._cache.clear()
        self._cache[key] = m
        return m

    # -- checks ------------------------------------------------------------------
    def conflicts(self, only=None):
        """List of conflicts: (kind, a, b, pixels). kind in body, keepout, zone, edge."""
        out = []
        des = list(self.place)
        ms = {d: self.masks(d) for d in des}
        boxes = {}
        for d in des:
            for s, cm in ms[d]['body'].items():
                if cm is not None:
                    r0, c0, a = cm
                    boxes[(d, s)] = (r0, c0, r0 + a.shape[0], c0 + a.shape[1])
        keys = list(boxes)
        for i, ka in enumerate(keys):
            for kb in keys[i + 1:]:
                if ka[1] != kb[1] or ka[0] == kb[0]:
                    continue
                if only and ka[0] not in only and kb[0] not in only:
                    continue
                A, B = boxes[ka], boxes[kb]
                if A[0] >= B[2] or B[0] >= A[2] or A[1] >= B[3] or B[1] >= A[3]:
                    continue
                if ka[0] in self.b.comps and self.b.comps[ka[0]].fp.has_region_body and ms[kb[0]]['side'] != ka[1]:
                    continue
                if kb[0] in self.b.comps and self.b.comps[kb[0]].fp.has_region_body and ms[ka[0]]['side'] != kb[1]:
                    continue
                if (ka[0] in self.flat and self.b.comps[kb[0]].fp.has_region_body) or \
                        (kb[0] in self.flat and self.b.comps[ka[0]].fp.has_region_body):
                    continue
                n = overlap(ms[ka[0]]['body'][ka[1]], ms[kb[0]]['body'][kb[1]])
                if n:
                    out.append(('body', ka[0], kb[0], n))
        for d in des:
            for s, kms in ms[d]['keep'].items():
                for km in kms:
                    for e in des:
                        if e == d or (only and d not in only and e not in only):
                            continue
                        cm = ms[e]['kcore'].get(s)
                        n = overlap(km, cm)
                        if n:
                            out.append(('keepout', d, e, n))
        for z in self.zones:
            zm = self.r.crop([z['poly']])
            for e in des:
                if only and e not in only:
                    continue
                if e in z.get('except', ()):
                    continue
                n = overlap(zm, ms[e]['core'].get(z['side']))
                if n:
                    out.append(('zone', z['name'], e, n))
        for e in des:
            if e in self.edge_parts or (only and e not in only):
                continue
            for s, cm in ms[e]['core'].items():
                n = self.r.hits(~self.allowed, cm)
                if n:
                    out.append(('edge', 'outline', e, n))
        return out

    # -- legaliser -----------------------------------------------------------------
    def blocked(self, des, side, ignore=(), split=False):
        """Pixels that the grown body of `des` must not touch on `side`.

        With `split`, returns (general, keep): bodies, zones and the board edge, which the part's
        body and physical outline must avoid; and keep-out regions, which its bounding box
        (as the editor computes it) must avoid.
        """
        canvas = ~self.allowed if des not in self.edge_parts else ~self.inside
        canvas = canvas.copy()
        keep = self.r.full() if split else canvas
        if split:
            keep[:] = False
        for e in self.place:
            if e == des or e in ignore:
                continue
            m = self.masks(e)
            if des in self.flat:
                # copper-only parts may sit under keep-out regions and rubber-key areas
                if not self.b.comps[e].fp.has_region_body:
                    self.r.paint(canvas, m['body'].get(side))
                continue
            self.r.paint(canvas, m['body'].get(side))
            for km in m['keep'].get(side, []):
                self.r.paint(keep, km)
        for z in self.zones:
            if z['side'] == side and des not in z.get('except', ()):
                self.r.paint(canvas, self.r.crop([z['poly']], grow=self.clr / 2))
        return (canvas, keep) if split else canvas

    def legalise(self, des, radius=8.0, step=0.1, rotations=(0, 90, 180, 270), rot_penalty=0.6,
                 pull=None, pull_weight=0.0, region=None, ignore=(), sides=None, side_penalty=1.5):
        """Like legalise_one, optionally trying both board sides (`sides=(TOP, BOTTOM)`)."""
        x0, y0, a0, layer = self.place[des]
        best = None
        for s in (sides or (layer,)):
            self.place[des] = (x0, y0, a0, s)
            r = self.legalise_one(des, radius, step, rotations, rot_penalty, pull, pull_weight, region, ignore, commit=False)
            if r is not None and s != layer:
                r = (r[0] + side_penalty,) + r[1:]
            if r is not None and (best is None or r[0] < best[0]):
                best = r + (s,)
        self.place[des] = (x0, y0, a0, layer)
        if best is None:
            return None
        cost, x, y, ang, dist, s = best
        self.place[des] = (round(x, 4), round(y, 4), ang, s)
        return x, y, ang, dist

    def _free(self, canvas, m, R):
        """Boolean (2R+1)^2 array: True where the mask `m` shifted by (i-R, j-R) pixels avoids `canvas`."""
        r0, c0, mk = m
        win_r0, win_c0 = r0 - R, c0 - R
        hh, ww = mk.shape[0] + 2 * R, mk.shape[1] + 2 * R
        win = np.ones((hh, ww), dtype=bool)
        rr0, cc0 = max(win_r0, 0), max(win_c0, 0)
        rr1, cc1 = min(win_r0 + hh, self.r.H), min(win_c0 + ww, self.r.W)
        if rr1 > rr0 and cc1 > cc0:
            win[rr0 - win_r0:rr1 - win_r0, cc0 - win_c0:cc1 - win_c0] = canvas[rr0:rr1, cc0:cc1]
        F = np.fft.rfft2(win.astype(np.float32))
        K = np.zeros_like(win, dtype=np.float32)
        K[:mk.shape[0], :mk.shape[1]] = mk
        corr = np.fft.irfft2(F * np.conj(np.fft.rfft2(K)), s=win.shape)
        return corr[:2 * R + 1, :2 * R + 1] < 0.5

    def legalise_one(self, des, radius=8.0, step=0.1, rotations=(0, 90, 180, 270), rot_penalty=0.6,
                     pull=None, pull_weight=0.0, region=None, ignore=(), commit=True):
        """Move `des` to the nearest legal spot. Returns (x, y, angle, distance) or None.

        Parts named in `ignore` are treated as absent (rip-up); they are expected to be
        legalised again afterwards.
        """
        x0, y0, a0, layer = self.place[des]
        side = BOTTOM if layer == BOTTOM else TOP
        canvas, kcanvas = self.blocked(des, side, ignore, split=True)
        if any(lid == MULTI for _, lid, _ in self.b.comps[des].fp.pads) or self.b.comps[des].fp.slots:
            # plated through-hole pads also occupy the opposite side
            c2, k2 = self.blocked(des, TOP if side == BOTTOM else BOTTOM, ignore, split=True)
            canvas |= c2
            kcanvas |= k2
        if region is not None:
            reg = self.r.full()
            self.r.paint(reg, self.r.crop([region]))
            canvas |= ~reg
        best = None
        res = self.r.res
        stride = max(1, int(round(step / res)))
        R = int(math.ceil(radius / res))
        fp = self.b.comps[des].fp
        boxed = not fp.has_region_body and not getattr(fp, 'override_body', None)
        for dr in rotations:
            ang = (a0 + dr) % 360
            gg = self.b.comps[des].geometry(x0, y0, ang, layer)
            polys = list(gg['body']) + list(gg.get('slots') or [])
            if gg.get('outline') and boxed:
                polys.append(bbox_rect(gg['outline']))
            m = self.r.crop(polys, grow=self.clr / 2)
            if m is None:
                continue
            valid = self._free(canvas, m, R)
            if boxed and des not in self.flat and (gg.get('extent') or gg.get('outline')):
                # the editor's bounding box must stay out of keep-out regions
                em = self.r.crop([bbox_rect(gg.get('extent') or gg['outline'])])
                if em is not None:
                    valid &= self._free(kcanvas, em, R)
            elif not boxed and des not in self.flat and gg['body']:
                bm = self.r.crop(list(gg['body']))
                if bm is not None:
                    valid &= self._free(kcanvas, bm, R)
            ii, jj = np.nonzero(valid)
            if ii.size == 0:
                continue
            keep = ((ii % stride) == (R % stride)) & ((jj % stride) == (R % stride))
            if keep.any():
                ii, jj = ii[keep], jj[keep]
            dx = (jj - R) * res
            dy = -(ii - R) * res
            cost = np.hypot(dx, dy) + (rot_penalty if dr % 180 else (0.15 if dr else 0.0))
            if pull is not None and pull_weight:
                px, py = pull
                cost = cost + pull_weight * (np.hypot(x0 + dx - px, y0 + dy - py) - math.hypot(x0 - px, y0 - py))
            k = int(np.argmin(cost))
            cand = (float(cost[k]), x0 + float(dx[k]), y0 + float(dy[k]), ang, float(math.hypot(dx[k], dy[k])))
            if best is None or cand[0] < best[0]:
                best = cand
        if best is None:
            return None
        if not commit:
            return best
        _, x, y, ang, dist = best
        self.place[des] = (round(x, 4), round(y, 4), ang, layer)
        return x, y, ang, dist


def load_zones(path):
    if not path:
        return []
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    zones = []
    for z in data.get('zones', []):
        side = BOTTOM if z['side'] in ('B', 'bottom', 2) else TOP
        if 'rect' in z:
            poly = rect(*z['rect'])
        elif 'circle' in z:
            poly = circle(*z['circle'])
        else:
            poly = [tuple(p) for p in z['poly']]
        zones.append({'name': z['name'], 'label': z.get('label', z['name']), 'side': side, 'poly': poly,
                      'except': z.get('except', [])})
    return zones


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['check'])
    ap.add_argument('src')
    ap.add_argument('--zones')
    ap.add_argument('--clearance', type=float, default=0.25)
    a = ap.parse_args()
    zfile = json.load(open(a.zones, encoding='utf-8')) if a.zones else {}
    lay = Layout(geom.Board(a.src), load_zones(a.zones), a.clearance, edge_parts=zfile.get('edge_parts', []))
    cs = lay.conflicts()
    kinds = {}
    for k, x, y, n in cs:
        kinds.setdefault(k, []).append((x, y, n))
    for k, v in kinds.items():
        print(f'{k}: {len(v)}')
        for x, y, n in sorted(v):
            print(f'  {x} / {y}  ({n * RES * RES:.2f} mm2)')
    return 1 if cs else 0


if __name__ == '__main__':
    sys.exit(main())
