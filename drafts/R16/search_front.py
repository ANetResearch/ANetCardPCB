#!/usr/bin/env python3
"""R16 front arrangement search: screen, D-pad, A/B and SELECT/START.

Owner brief (2026-12-21): GBA-style front with the official AGB rubber pads and buttons. The screen
should stay as low and as central as possible; it may rise a little above the height of the
delivered project (module centre Y = 31.75 mm). A/B may be rotated and moved; so may the D-pad
(the cross stays upright: a tilted cross turns every arrow).

The rubber-pad outlines are the keep-out regions of the three key footprints, which follow the
silkscreen of the original AGB board (pad body plus locating ears). The search rasterises the
board at RES and finds free placements by FFT correlation, so every screen position is checked
against every placement of the pads:

  hard   pads inside the board (EDGE), clear of each other (CLR), of the screen module (editor
         bounding box + LCD_MARGIN + CLR), of the screw heads and antenna, and of the plated holes
         of rear parts that stay put (USB-C, TF, audio jack; the roller unless --move-roller).
         BOOT_KEY, RESET_KEY, MASTER_SW and COB are placed afterwards.
  order  1. lowest screen; 2. screen closest to the board centre; 3. A/B tilt closest to the AGB
         tilt; 4. D-pad level with A/B and mirrored about the screen axis.
  layout D-pad left of the screen axis, A/B right of it, SELECT/START centred on the axis
         (within AXIS_TOL) below the screen.

Usage: PYTHONPATH=<shapely> python3 drafts/R16/search_front.py [--move-roller] [--out FILE]
"""
import argparse
import json
import os
import sys

import numpy as np
import shapely
from shapely.affinity import rotate, translate
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
from geom import TOP, MULTI  # noqa: E402

SRC = os.path.join(ROOT, 'drafts', 'R15', 'YaKa-v4.0-R15.epro2')
V3_LCD_Y = 31.75         # module centre height in the delivered project
BOARD_CX = 85.598 / 2
RES = 0.25
GX0, GY0, GW, GH = -1.0, -1.0, 88.0, 57.0
EDGE = 0.25
CLR = 0.25
LCD_MARGIN = 0.12        # around the editor bounding box of the module
AXIS_TOL = 1.0           # SELECT/START centre within this distance of the screen axis
AB_NATURAL = 0.0         # footprint rotation that gives the AGB orientation (A upper right, tilt 19.1 deg)
AB_ROTS = [float(r) for r in range(-20, 41, 5)]
FIXED_TOP = ('SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3')
REAR_TH = ('USB1', 'J1', 'J2', 'SW3')
NX, NY = int(GW / RES), int(GH / RES)
XS = GX0 + (np.arange(NX) + 0.5) * RES
YS = GY0 + (np.arange(NY) + 0.5) * RES


def frange(a, b, step):
    n = int(round((b - a) / step))
    return [round(a + i * step, 4) for i in range(n + 1)]


def raster(g, grow=0.0):
    """Cells whose centre lies within the shape grown by `grow` plus half a cell diagonal."""
    gg = g.buffer(grow + RES * 0.71)
    XX, YY = np.meshgrid(XS, YS)
    return shapely.contains_xy(gg, XX, YY)


class Kernel:
    """A pad outline rasterised in its own frame; placements land on the RES grid."""

    def __init__(self, poly):
        self.poly = poly
        x0, y0, x1, y1 = poly.bounds
        self.kx0 = np.floor(x0 / RES) * RES - RES
        self.ky0 = np.floor(y0 / RES) * RES - RES
        nx = int(np.ceil((x1 - self.kx0) / RES)) + 2
        ny = int(np.ceil((y1 - self.ky0) / RES)) + 2
        xs = self.kx0 + (np.arange(nx) + 0.5) * RES
        ys = self.ky0 + (np.arange(ny) + 0.5) * RES
        XX, YY = np.meshgrid(xs, ys)
        k = shapely.contains_xy(poly.buffer(RES * 0.71), XX, YY).astype(np.float32)
        K = np.zeros((NY, NX), dtype=np.float32)
        K[:ny, :nx] = k
        self.F = np.conj(np.fft.rfft2(K))

    def free(self, FB):
        """Boolean map over placements: True where the pad origin can go (index -> position)."""
        c = np.fft.irfft2(FB * self.F, s=(NY, NX))
        return c < 0.5

    def pos(self, iy, ix):
        return GX0 - self.kx0 + ix * RES, GY0 - self.ky0 + iy * RES

    def idx(self, x, y):
        return int(round((y - GY0 + self.ky0) / RES)), int(round((x - GX0 + self.kx0) / RES))


def local_keepout(comp):
    g = comp.geometry(0.0, 0.0, 0.0, TOP)
    return unary_union([Polygon(p).buffer(0) for lid, t, p in g['keepouts'] if 'COMPONENT' in t])


class Search:
    def __init__(self, move_roller=False):
        b = self.b = geom.Board(SRC)
        board = Polygon(b.outline[0]).buffer(0)
        self.inner = board.buffer(-EDGE)
        obst = [Polygon(b.comps[d].geometry()['hull']) for d in FIXED_TOP]
        for d in REAR_TH:
            if d == 'SW3' and move_roller:
                continue
            g = b.comps[d].geometry()
            obst += [Polygon(p).buffer(0) for _, lid, p in g['pads'] if lid == MULTI]
            obst += [Polygon(p).buffer(0) for p in g['holes'] + g['slots']]
        self.obst = unary_union(obst)
        self.B0 = ~raster(self.inner, grow=-RES * 1.42) | raster(self.obst, grow=CLR)
        lcd = b.comps['LCD1']
        ext = lcd.geometry()['extent']
        self.ew = max(p[0] for p in ext) - min(p[0] for p in ext)
        self.eh = max(p[1] for p in ext) - min(p[1] for p in ext)
        ko = {d: local_keepout(b.comps[d]) for d in ('SW1', 'SW4', 'SW2')}
        self.ko = ko
        self.k_dpad = Kernel(ko['SW1'])
        self.k_ss = Kernel(ko['SW2'])
        self.k_ab = {r: Kernel(rotate(ko['SW4'], r, origin=(0, 0))) for r in AB_ROTS}

    def screen(self, sx, sy):
        return box(sx - self.ew / 2 - LCD_MARGIN, sy - self.eh / 2 - LCD_MARGIN,
                   sx + self.ew / 2 + LCD_MARGIN, sy + self.eh / 2 + LCD_MARGIN)

    def evaluate(self, sx, sy, full=False):
        scr = self.screen(sx, sy)
        if not self.inner.contains(scr) or scr.distance(self.obst) < CLR:
            return None
        Bs = self.B0 | raster(scr, grow=CLR)
        FBs = np.fft.rfft2(Bs.astype(np.float32))
        fs = self.k_ss.free(FBs)
        best = None
        for off in sorted(frange(-AXIS_TOL, AXIS_TOL, RES), key=abs):
            _, ix = self.k_ss.idx(sx + off, 0.0)
            if not 0 <= ix < NX:
                continue
            col = fs[:, ix]
            ys_free = np.nonzero(col)[0]
            if not len(ys_free):
                continue
            # SELECT/START: lowest free spot and two higher alternatives
            lo, hi = int(ys_free[0]), int(ys_free[-1])
            for iy in sorted({lo, min(hi, lo + 6), min(hi, lo + 12)}):
                if not col[iy]:
                    continue
                ssx, ssy = self.k_ss.pos(iy, ix)
                ss_poly = translate(self.ko['SW2'], ssx, ssy)
                Bss = Bs | raster(ss_poly, grow=CLR)
                FB = np.fft.rfft2(Bss.astype(np.float32))
                dpos = np.argwhere(self.k_dpad.free(FB))
                if not len(dpos):
                    continue
                dx, dy = self.k_dpad.pos(dpos[:, 0], dpos[:, 1])
                left = dx <= sx - 12.0
                if not left.any():
                    continue
                dx, dy = dx[left], dy[left]
                for r in sorted(AB_ROTS, key=lambda r: abs(r - AB_NATURAL)):
                    tilt = ((r - AB_NATURAL) / 10.0) ** 2
                    if best is not None and tilt > best[0]:
                        break
                    apos = np.argwhere(self.k_ab[r].free(FB))
                    if not len(apos):
                        continue
                    ax, ay = self.k_ab[r].pos(apos[:, 0], apos[:, 1])
                    right = ax >= sx + 8.0
                    if not right.any():
                        continue
                    ax, ay = ax[right], ay[right]
                    j = np.argsort(-ay)[:400]
                    ax, ay = ax[j], ay[j]
                    # D-pad level with A/B and mirrored about the screen axis; A/B as high as it goes
                    lv = (dy[None, :] - ay[:, None]) ** 2 + 0.25 * ((sx - dx[None, :]) - (ax[:, None] - sx)) ** 2
                    lv = lv + 0.02 * (ay[:, None] - sy) ** 2 + 4.0 * off ** 2
                    k = np.unravel_index(np.argmin(lv), lv.shape)
                    c = tilt + 0.1 * float(lv[k])
                    cand = (tilt, c, {'ss': [round(ssx, 3), round(ssy, 3), 0.0], 'ss_off_axis': off,
                                      'ab': [round(float(ax[k[0]]), 3), round(float(ay[k[0]]), 3), r],
                                      'dpad': [round(float(dx[k[1]]), 3), round(float(dy[k[1]]), 3), 0.0]})
                    if best is None or (cand[0], cand[1]) < (best[0], best[1]):
                        best = cand
                    break
            if best is not None and not full:
                break
        if best is None:
            return None
        out = dict(best[2])
        out.update({'screen': [sx, sy], 'tilt_cost': round(best[0], 3), 'cost': round(best[1], 3)})
        return out

    def verify(self, sol):
        """Exact (vector) distances for one solution; negative edge gap means outside the board."""
        sx, sy = sol['screen']
        parts = {'screen': self.screen(sx, sy),
                 'dpad': translate(self.ko['SW1'], sol['dpad'][0], sol['dpad'][1]),
                 'ab': translate(rotate(self.ko['SW4'], sol['ab'][2], origin=(0, 0)), sol['ab'][0], sol['ab'][1]),
                 'ss': translate(self.ko['SW2'], sol['ss'][0], sol['ss'][1])}
        gaps = {}
        names = list(parts)
        for i, p in enumerate(names):
            gaps[p + ':edge'] = round(self.inner.exterior.distance(parts[p]) if self.inner.contains(parts[p]) else -1.0, 3)
            gaps[p + ':fixed'] = round(parts[p].distance(self.obst), 3)
            for q in names[i + 1:]:
                gaps[p + ':' + q] = round(parts[p].distance(parts[q]), 3)
        return gaps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--move-roller', action='store_true', help='let the roller (SW3) move along the right edge')
    ap.add_argument('--ymin', type=float, default=V3_LCD_Y)
    ap.add_argument('--ymax', type=float, default=43.5)
    ap.add_argument('--all', action='store_true', help='scan every height in the range (no early stop)')
    ap.add_argument('--out', default=os.path.join(HERE, 'search-r16.json'))
    a = ap.parse_args()
    s = Search(a.move_roller)
    rows = []
    for sy in frange(a.ymin, a.ymax, RES):
        found = None
        for dxc in sorted(frange(-6.0, 6.0, RES), key=abs):
            sx = round(round((BOARD_CX + dxc) / RES) * RES, 4)
            sol = s.evaluate(sx, sy)
            if sol:
                found = sol
                break
        rows.append({'screen_y': sy, 'rise': round(sy - V3_LCD_Y, 2), 'solution': found})
        print(json.dumps(rows[-1]), flush=True)
        if not a.all and found and abs(found['screen'][0] - BOARD_CX) <= RES and found['tilt_cost'] == 0:
            break
    first = next((r for r in rows if r['solution']), None)
    if first:
        first['solution'] = s.evaluate(*first['solution']['screen'], full=True)
        first['gaps'] = s.verify(first['solution'])
    json.dump({'move_roller': a.move_roller, 'rows': rows, 'lowest': first}, open(a.out, 'w'), indent=1, ensure_ascii=False)
    print('lowest', json.dumps(first))


if __name__ == '__main__':
    main()
