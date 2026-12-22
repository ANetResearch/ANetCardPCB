"""Board and footprint geometry from an LCEDA Pro project log, in world millimetres.

World frame: origin at the board's lower-left corner, X right, Y up (the frame of the
.epru PCB records, converted from mil to mm). A component transform negates local Y
when the component is on the bottom layer, rotates counter-clockwise by its angle and
translates to its origin. This matches the pad positions reported by the editor
(PCB_PrimitiveComponent.getAllPinsByPrimitiveId) for both sides.
"""
import io
import math
import os
import sys
import zipfile
import collections

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epru  # noqa: E402

MIL = 0.0254
TOP, BOTTOM, MULTI = 1, 2, 12
LAYER_FLIP = {1: 2, 2: 1, 3: 4, 4: 3, 5: 6, 6: 5, 7: 8, 8: 7, 9: 10, 10: 9}


def load_docs(path):
    """Load every document of an .epro2 archive, an .epru log or an .eprj3 PCB/SCH set."""
    if path.endswith('.epro2'):
        with zipfile.ZipFile(path) as z:
            name = [n for n in z.namelist() if n.endswith('.epru')][0]
            return epru.load_lines(io.StringIO(z.read(name).decode('utf-8')))
    return epru.load(path)


# ---------------------------------------------------------------- path handling

def _arc_points(p0, p1, ang, step=8.0):
    """Points of an arc from p0 to p1 sweeping `ang` degrees (positive = counter-clockwise)."""
    (x0, y0), (x1, y1) = p0, p1
    chord = math.hypot(x1 - x0, y1 - y0)
    if abs(ang) < 1e-6 or chord < 1e-9:
        return [p1]
    half = math.radians(abs(ang)) / 2
    h = (chord / 2) / math.tan(half)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    nx, ny = -(y1 - y0) / chord, (x1 - x0) / chord  # left normal of the chord
    s = 1 if ang > 0 else -1
    cx, cy = mx + s * nx * h, my + s * ny * h
    r = math.hypot(x0 - cx, y0 - cy)
    a0 = math.atan2(y0 - cy, x0 - cx)
    n = max(2, int(abs(ang) / step) + 1)
    out = []
    for k in range(1, n + 1):
        a = a0 + math.radians(ang) * k / n
        out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def flatten(path, step=8.0):
    """Convert an LCEDA path to a list of point lists (local units). Curves become polylines."""
    if not path:
        return []
    if isinstance(path[0], list):
        out = []
        for sub in path:
            out.extend(flatten(sub, step))
        return out
    runs, cur, cmd, i = [], [], 'L', 0
    while i < len(path):
        t = path[i]
        if isinstance(t, str):
            cmd = t
            i += 1
            if cmd == 'CIRCLE':
                cx, cy, r = path[i:i + 3]
                i += 3
                runs.append([(cx + r * math.cos(2 * math.pi * k / 36), cy + r * math.sin(2 * math.pi * k / 36)) for k in range(36)])
            elif cmd == 'R':
                x, y, w, h, rot, _rnd = path[i:i + 6]
                i += 6
                a = math.radians(rot or 0)
                runs.append([(x + lx * math.cos(a) - ly * math.sin(a), y + lx * math.sin(a) + ly * math.cos(a))
                             for lx, ly in ((0, 0), (w, 0), (w, -h), (0, -h))])
            continue
        if not cur:
            cur = [(path[i], path[i + 1])]
            runs.append(cur)
            i += 2
            continue
        if cmd in ('ARC', 'CARC'):
            ang, x, y = path[i:i + 3]
            i += 3
            cur.extend(_arc_points(cur[-1], (x, y), ang if cmd == 'ARC' else -ang, step))
        elif cmd == 'C':
            x1, y1, x2, y2, x3, y3 = path[i:i + 6]
            i += 6
            x0, y0 = cur[-1]
            for k in range(1, 9):
                t_ = k / 8
                u = 1 - t_
                cur.append((u ** 3 * x0 + 3 * u * u * t_ * x1 + 3 * u * t_ * t_ * x2 + t_ ** 3 * x3,
                            u ** 3 * y0 + 3 * u * u * t_ * y1 + 3 * u * t_ * t_ * y2 + t_ ** 3 * y3))
        else:
            cur.append((path[i], path[i + 1]))
            i += 2
    return [r for r in runs if r]


def pad_polygon(pad):
    """Pad outline in footprint-local units, including the pad's own rotation."""
    dp = pad.get('defaultPad') or {}
    t = dp.get('padType')
    if t == 'POLYGON':
        runs = flatten(dp.get('path'))
        return runs[0] if runs else []
    cx, cy = pad.get('centerX', 0), pad.get('centerY', 0)
    pa = math.radians(pad.get('padAngle') or 0)
    w, h = dp.get('width') or 0, dp.get('height') or 0
    if t in ('RECT', None) or not w or not h:
        corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    elif t == 'OVAL' and abs(w - h) > 1e-6:
        r, half = min(w, h) / 2, (max(w, h) - min(w, h)) / 2
        corners = []
        for k in range(13):
            a = math.pi / 2 + math.pi * k / 12
            corners.append((-half + r * math.cos(a), r * math.sin(a)) if w >= h else (r * math.sin(a), -half + r * math.cos(a)))
        for k in range(13):
            a = -math.pi / 2 + math.pi * k / 12
            corners.append((half + r * math.cos(a), r * math.sin(a)) if w >= h else (r * math.sin(a), half + r * math.cos(a)))
    else:
        corners = [(w / 2 * math.cos(2 * math.pi * k / 24), h / 2 * math.sin(2 * math.pi * k / 24)) for k in range(24)]
    return [(cx + lx * math.cos(pa) - ly * math.sin(pa), cy + lx * math.sin(pa) + ly * math.cos(pa)) for lx, ly in corners]


def convex_hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


# ---------------------------------------------------------------- footprints

class Footprint:
    """Local geometry of one footprint (mil)."""

    def __init__(self, doc):
        self.uuid = doc['head']['uuid']
        meta = [b for (t, _), (h, b) in doc['recs'].items() if t == 'META' and b]
        self.title = (meta[0].get('title') if meta else None) or self.uuid
        self.pads = []      # (num, layerId, polygon)
        self.silk = []      # polylines on the top silkscreen
        self.shape = []     # polylines on the component-shape layer (48)
        self.doc_layer = []  # polylines on the document layer (13)
        self.keepouts = []  # (layerId, prohibit types, polygon)
        self.slots = []     # multi-layer fills: milled slots and cut-outs through the board
        self.holes = []     # drilled holes and slots of plated pads
        self.vias = []      # vias drawn in the footprint (copper outline), through the board
        extent = []         # every drawn point, widened by half its stroke: the editor's bounding box
        for (t, _), (h, b) in doc['recs'].items():
            if b is None:
                continue
            if t in ('POLY', 'FILL', 'REGION'):
                hw = (b.get('width') or 0) / 2.0
                for run in flatten(b.get('path')):
                    for x, y in run:
                        extent.extend(((x - hw, y - hw), (x + hw, y - hw), (x + hw, y + hw), (x - hw, y + hw)))
            if t == 'PAD':
                self.pads.append((str(b.get('num')), b.get('layerId'), pad_polygon(b)))
                extent.extend(self.pads[-1][2])
                hole = b.get('hole') or {}
                hw, hh = hole.get('width') or 0, hole.get('height') or hole.get('width') or 0
                if hw and hh:
                    slot = hole.get('holeType') == 'SLOT' and abs(hw - hh) > 1e-6
                    self.holes.append(pad_polygon({'centerX': b.get('centerX', 0), 'centerY': b.get('centerY', 0),
                                                   'padAngle': (b.get('padAngle') or 0) + (b.get('relativeAngle') or 0),      # a slot has its own angle
                                                   'defaultPad': {'padType': 'OVAL' if slot else 'ELLIPSE',
                                                                  'width': hw, 'height': hh}}))
            elif t == 'VIA':
                # Vias drawn in a footprint (e.g. the thermal array of an exposed pad) pass through the
                # board: they block the other side like a plated hole.
                dia = b.get('viaDiameter') or b.get('holeDiameter') or 0
                if dia:
                    self.vias.append(pad_polygon({'centerX': b.get('centerX', 0), 'centerY': b.get('centerY', 0),
                                                   'padAngle': 0,
                                                   'defaultPad': {'padType': 'ELLIPSE', 'width': dia, 'height': dia}}))
            elif t == 'POLY':
                lid = b.get('layerId')
                runs = flatten(b.get('path'))
                if lid == 3:
                    self.silk.extend(runs)
                elif lid == 48:
                    self.shape.extend(runs)
                elif lid == 13:
                    self.doc_layer.extend(runs)
            elif t == 'FILL' and b.get('layerId') == MULTI:
                self.slots.extend(flatten(b.get('path')))
            elif t == 'REGION':
                for run in flatten(b.get('path')):
                    self.keepouts.append((b.get('layerId'), tuple(b.get('prohibitType') or ()), run))
        self.has_region_body = any('COMPONENT' in k[1] for k in self.keepouts)
        pad_pts = [p for _, _, poly in self.pads for p in poly]
        shape_pts = [p for run in self.shape for p in run]
        silk_pts = [p for run in self.silk for p in run]
        # Body: pads plus the component-shape layer; silkscreen only when no shape is drawn.
        body = pad_pts + (shape_pts if shape_pts else silk_pts)
        self.hull = convex_hull(body) if body else []
        # Outline: pads, component shape and silkscreen; the physical extent of the part.
        allp = pad_pts + shape_pts + silk_pts
        self.outline_hull = convex_hull(allp) if allp else []
        # Extent: everything drawn on any layer, strokes included. Its bounding box equals the one
        # the editor reports (pcb_Primitive.getPrimitivesBBox) and checks against keep-out regions.
        self.extent_hull = convex_hull(extent) if extent else []


def transform(ox, oy, angle, bottom):
    """Return f(local_x, local_y) -> world (mm), for a footprint placed at (ox, oy) mm."""
    a = math.radians(angle or 0)
    ca, sa = math.cos(a), math.sin(a)

    def f(lx, ly):
        lx, ly = lx * MIL, ly * MIL
        if bottom:
            ly = -ly  # the editor flips local Y for bottom-side parts, then rotates
        return ox + lx * ca - ly * sa, oy + lx * sa + ly * ca
    return f


class Component:
    def __init__(self, cid, body, attrs, fp):
        self.id = cid
        self.des = attrs.get('Designator') or cid
        self.attrs = attrs
        self.fp = fp
        self.x = (body.get('x') or 0) * MIL
        self.y = (body.get('y') or 0) * MIL
        self.angle = body.get('angle') or 0
        self.layer = body.get('layerId') or TOP

    @property
    def bottom(self):
        return self.layer == BOTTOM

    def part_info(self):
        """Device title, value and supplier part from the device library record, when present."""
        meta = getattr(self, 'device', None) or {}
        at = meta.get('attributes') or {}
        return {
            'device': meta.get('title') or '',
            'value': v if (v := at.get('Value') or at.get('Name') or '') and not v.startswith('={') else '',
            'mpn': at.get('Manufacturer Part') or '',
            'lcsc': at.get('Supplier Part') or at.get('LCSC Part') or '',
            'manufacturer': at.get('Manufacturer') or '',
        }

    def geometry(self, x=None, y=None, angle=None, layer=None):
        """World geometry for the current placement or a trial one."""
        x = self.x if x is None else x
        y = self.y if y is None else y
        angle = self.angle if angle is None else angle
        layer = self.layer if layer is None else layer
        bottom = layer == BOTTOM
        f = transform(x, y, angle, bottom)
        fl = (lambda lid: LAYER_FLIP.get(lid, lid)) if bottom else (lambda lid: lid)
        g = {
            'pads': [(num, fl(lid), [f(*p) for p in poly]) for num, lid, poly in self.fp.pads],
            'hull': [f(*p) for p in self.fp.hull],
            'outline': [f(*p) for p in self.fp.outline_hull],
            'extent': [f(*p) for p in self.fp.extent_hull],
            'silk': [[f(*p) for p in run] for run in self.fp.silk],
            'keepouts': [(fl(lid), types, [f(*p) for p in poly]) for lid, types, poly in self.fp.keepouts],
            'slots': [[f(*p) for p in poly] for poly in self.fp.slots],
            'holes': [[f(*p) for p in poly] for poly in self.fp.holes],
            'vias': [[f(*p) for p in poly] for poly in self.fp.vias],
            'side': BOTTOM if bottom else TOP,
        }
        if getattr(self.fp, 'override_body', None):
            g['body'] = [[f(*p) for p in poly] for poly in self.fp.override_body]
        elif self.fp.has_region_body:
            g['body'] = [poly for lid, types, poly in g['keepouts'] if 'COMPONENT' in types]
        else:
            g['body'] = [g['hull']] if g['hull'] else []
        return g


class Board:
    """PCB of a project: outline, components with footprints, nets."""

    def __init__(self, path):
        self.path = path
        docs = load_docs(path)
        self.docs = docs
        fps, devices = {}, {}
        for d in docs:
            dt = d['head'].get('docType')
            if dt == 'FOOTPRINT':
                fps[d['head']['uuid']] = d
            elif dt == 'DEVICE':
                meta = [b for (t, _), (h, b) in d['recs'].items() if t == 'META' and b]
                if meta:
                    devices[d['head']['uuid']] = meta[0]
        self.pcb = [d for d in docs if d['head'].get('docType') == 'PCB'][0]
        attrs = collections.defaultdict(dict)
        for h, b in epru.by_type(self.pcb, 'ATTR'):
            attrs[b.get('parentId')][b.get('key')] = b.get('value')
        cache = {}
        self.comps = {}
        for h, b in epru.by_type(self.pcb, 'COMPONENT'):
            a = attrs.get(h['id'], {})
            u = a.get('Footprint')
            if not u and a.get('Device') in devices:
                u = (devices[a['Device']].get('attributes') or {}).get('Footprint')
            if u not in fps:
                continue
            if u not in cache:
                cache[u] = Footprint(fps[u])
            c = Component(h['id'], b, a, cache[u])
            c.device = devices.get(a.get('Device')) or {}
            self.comps[c.des] = c
        self.by_id = {c.id: c for c in self.comps.values()}
        self.outline = []
        for h, b in epru.by_type(self.pcb, 'POLY'):
            if b.get('polyType') == 'BOARD_OUTLINE' or b.get('layerId') == 11:
                for run in flatten(b.get('path')):
                    self.outline.append([(x * MIL, y * MIL) for x, y in run])
        self._routing()
        self._marks()
        self.pad_nets = {}
        for h, b in epru.by_type(self.pcb, 'PAD_NET'):
            try:
                _, cid, num = eval_json(h['id'])[:3]
            except Exception:
                continue
            comp = self.by_id.get(cid)
            if comp is not None:
                self.pad_nets[(comp.des, str(num))] = b.get('padNet') or ''
        self.nets = collections.defaultdict(set)
        for (des, num), net in self.pad_nets.items():
            if net:
                self.nets[net].add(des)

    def _routing(self):
        """Tracks (net, layer, points, width), vias (net, x, y, diameter, drill), teardrops and poured copper (net, layer, runs), in mm."""
        self.tracks, self.vias, self.tears, self.pours = [], [], [], []
        copper = (TOP, BOTTOM, 15, 16)
        for h, b in epru.by_type(self.pcb, 'LINE'):
            if b.get('layerId') in copper and 'startX' in b:
                self.tracks.append((b.get('netName') or '', b['layerId'], [(b['startX'] * MIL, b['startY'] * MIL), (b['endX'] * MIL, b['endY'] * MIL)], b['width'] * MIL))
        for h, b in epru.by_type(self.pcb, 'VIA'):
            self.vias.append((b.get('netName') or '', b['centerX'] * MIL, b['centerY'] * MIL, b['viaDiameter'] * MIL, b['holeDiameter'] * MIL))
        for h, b in epru.by_type(self.pcb, 'TEARDROP'):
            self.tears.append((b.get('netName') or '', b['layerId'], [[(x * MIL, y * MIL) for x, y in run] for run in flatten(b.get('path'))]))
        pours = {h['id']: b for h, b in epru.by_type(self.pcb, 'POUR')}
        for h, b in epru.by_type(self.pcb, 'POURED'):       # poured copper is stored in units of 10 mil
            try:
                p = pours.get(eval_json(h['id'])[1])
            except Exception:
                continue
            if p:
                runs = [[(x * MIL * 10, y * MIL * 10) for x, y in run] for f in b.get('pourFill') or () if f.get('fill') for run in flatten(f.get('path'))]
                self.pours.append((p.get('netName') or '', p['layerId'], runs))

    def _marks(self):
        """Board-level silkscreen: texts (layer, x, y, text, height, angle) incl. visible designators, and closed or open runs (layer, points, filled)."""
        self.texts, self.marks = [], []
        for h, b in list(epru.by_type(self.pcb, 'STRING')) + [q for q in epru.by_type(self.pcb, 'ATTR') if q[1].get('key') == 'Designator' and q[1].get('valueVisible')]:
            t = b.get('text') or b.get('value')
            if b.get('layerId') in (3, 4) and t and b.get('x') is not None:
                self.texts.append((b['layerId'], b['x'] * MIL, b['y'] * MIL, t, (b.get('fontSize') or 40) * MIL, (b.get('angle') or 0) % 360))
        for h, b in epru.by_type(self.pcb, 'POLY'):
            if b.get('layerId') in (3, 4):
                self.marks += [(b['layerId'], [(x * MIL, y * MIL) for x, y in run], False) for run in flatten(b.get('path'))]
        for h, b in epru.by_type(self.pcb, 'IMAGE'):
            runs = [r for q in b.get('path') or [] for r in flatten(q)]
            if b.get('layerId') in (3, 4) and runs:
                xs, ys = [p[0] for r in runs for p in r], [p[1] for r in runs for p in r]
                kx, ky, m = b['width'] / (max(xs) - min(xs)), b['height'] / (max(ys) - min(ys)), -1 if b['layerId'] == 4 else 1
                self.marks.append((b['layerId'], [[((b['startX'] + m * (x - min(xs)) * kx) * MIL, (b['startY'] - (max(ys) - y) * ky) * MIL) for x, y in r] for r in runs], True))

    def bounds(self):
        xs = [x for run in self.outline for x, _ in run]
        ys = [y for run in self.outline for _, y in run]
        return min(xs), min(ys), max(xs), max(ys)


def eval_json(s):
    import json
    return json.loads(s)
