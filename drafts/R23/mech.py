"""Mechanical data of R23: jack cut-out, jack footprint, speaker position and antenna window (mm, origin lower-left)."""
JACK_X, JACK_Y = 19.0, 45.275
NOTCH = (15.85, 39.475, 22.15)              # left, bottom, right; open at the board edge. 6.30 x 14.5 mm, from the PJ-3528S drawing
NOTCH_R = 0.5                               # inner corners, 1.0 mm milling cutter
JACK = (14.65, 39.475, 23.35, 53.975)       # body and lands of the jack on the board
SPEAKER = (24.31, 33.5, 35.0, 20.0)         # 35 x 20 mm, the size framed by the V3 silkscreen
SPK_SIDE = 0.75
ANT_WINDOW = (73.85, -0.5, 80.15, 4.0)      # x0, y0, x1, y1: 6.3 x 4.0 mm, no copper on any layer
MIL = 0.0254
# Lands of the jack footprint. The drawing lets them touch the cut-out; here the copper stops short of the milled edge:
# plated slots 0.20 mm annular ring and 0.20 mm to the edge, soldering lands 0.24 mm to the edge.
TH_WIDTH = 0.90                             # was 1.10, slot 0.5 x 1.8 unchanged
SMD_X = (3.39, 4.35)                        # from the jack axis, was 3.15 .. 4.30
FP = '34f02b5325e9b69b'


def xyxy(r):
    return r[0], r[1], r[0] + r[2], r[1] + r[3]


def notch_ring(n=6):
    """Points of the cut-out from the right edge point to the left one (counter-clockwise board outline)."""
    import math
    l, y, r = NOTCH; q = NOTCH_R
    a = [(r - q + q * math.cos(t), y + q + q * math.sin(t)) for t in (-math.pi / 2 * k / n for k in range(n + 1))]
    c = [(l + q + q * math.cos(t), y + q + q * math.sin(t)) for t in (-math.pi / 2 - math.pi / 2 * k / n for k in range(n + 1))]
    return [(r, 53.975), *a, *c, (l, 53.975)]


def edit_footprint(kind, body):
    """New body of a record of the J2 footprint, None to delete it, or the same body when it does not change."""
    b = dict(body)
    if kind == 'PAD' and b['num'] in '123':
        b['defaultPad'] = {**b['defaultPad'], 'height': round(TH_WIDTH / MIL, 3)}
    elif kind == 'PAD' and b['num'] in '45':
        b['centerX'] = round(sum(SMD_X) / 2 / MIL, 3) * (1 if b['centerX'] > 0 else -1)
        b['defaultPad'] = {**b['defaultPad'], 'width': round((SMD_X[1] - SMD_X[0]) / MIL, 3)}
    elif kind == 'POLY' and b.get('layerId') == 3:
        return None         # the old outline was wider than the part; the cut-out itself shows its place
    return b


def apply(b):
    """Cut-out and jack footprint on a geom.Board that was read from an earlier revision."""
    ring = b.outline[0]; ring = ring[:-1] if ring[0] == ring[-1] else ring
    k = next(i for i, (p, q) in enumerate(zip(ring, ring[1:] + ring[:1])) if abs(p[1] - 53.975) < .01 and abs(q[1] - 53.975) < .01 and p[0] > 60 and q[0] < 15)
    b.outline = [ring[:k + 1] + notch_ring() + ring[k + 1:]] + b.outline[1:]
    doc = next(d for d in b.docs if d['head'].get('docType') == 'FOOTPRINT' and d['head']['uuid'] == FP)
    for k, (h, o) in list(doc['recs'].items()):
        if o and k[0] in ('PAD', 'POLY'):
            doc['recs'][k] = (h, edit_footprint(k[0], o))
    b.comps['J2'].fp = type(b.comps['J2'].fp)(doc)
    return b


def outline_path():
    """Board outline of the source file (mil) with the cut-out: the V3 path with six points added on the upper edge."""
    l, y, r, q = (round(v / MIL, 3) for v in (*NOTCH, NOTCH_R))
    return [0, 1730, 'L', 0, 120, 'ARC', 90, 120, 0, 'L', 3255, 0, 'ARC', 90, 3370, 115, 'L', 3370, 2005, 'ARC', 90, 3250, 2125,
            'L', r, 2125, r, round(y + q, 3), 'ARC', -90, round(r - q, 3), y, 'L', round(l + q, 3), y, 'ARC', -90, l, round(y + q, 3), 'L', l, 2125, 395, 2125, 0, 1730]
