"""Rule-based tidy placement for R18: support parts in straight rows on a common lattice.

A block is an IC (or a transistor, connector or mechanical part) with the small parts that serve it.
`ring` puts each member beside the IC edge that carries the pin it connects to, perpendicular to that
edge (one pad toward the pin), on a lattice aligned to the IC centre with a uniform pitch, so that
rows on opposite edges line up. Parts that do not touch the IC go to an outer row behind the member
they connect to. `row` and `grid` place explicit arrays. Blocks are then moved as a whole with
`shift` / `align` so that their outlines share baselines.

All coordinates are world millimetres (board origin lower-left, Y up). Rotations are multiples of 90.
"""
import math

from geom import TOP, BOTTOM

GROUND = {'GND', 'AU_GND'}
EDGES = ('N', 'E', 'S', 'W')


def snap(v, g=0.05):
    return round(round(v / g) * g, 4)


class Tidy:
    def __init__(self, lay, gap=0.30, spacing=0.30):
        self.lay = lay
        self.b = lay.b
        self.gap = gap            # IC hull to the inner edge of the first row
        self.spacing = spacing    # hull to hull inside a row and between rows
        self.nets_of = {}
        for (d, num), net in self.b.pad_nets.items():
            if net:
                self.nets_of.setdefault(d, {})[num] = net
        self.placed = set()
        self.why = {}

    # ----------------------------------------------------------------- geometry helpers
    def put(self, des, x, y, rot, side, why=None):
        self.lay.place[des] = (snap(x, 0.0001), snap(y, 0.0001), rot % 360, side)
        self.placed.add(des)
        if why:
            self.why[des] = why

    def hull(self, des, placement=None):
        return self.lay.geom(des, placement)['hull']

    def hbox(self, des, placement=None):
        h = self.hull(des, placement)
        return (min(p[0] for p in h), min(p[1] for p in h), max(p[0] for p in h), max(p[1] for p in h))

    def box(self, desl):
        bs = [self.hbox(d) for d in desl]
        return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))

    def pads(self, des, placement=None):
        g = self.lay.geom(des, placement)
        nets = self.nets_of.get(des, {})
        out = []
        for num, lid, poly in g['pads']:
            cx = sum(p[0] for p in poly) / len(poly)
            cy = sum(p[1] for p in poly) / len(poly)
            out.append((num, nets.get(num, ''), cx, cy))
        return out

    def size_at(self, des, rot, side):
        """Hull width and height of `des` at origin with rotation `rot` on `side`."""
        b = self.hbox(des, (0.0, 0.0, rot, side))
        return b[2] - b[0], b[3] - b[1], b

    def shift(self, desl, dx, dy):
        for d in desl:
            x, y, a, s = self.lay.place[d]
            self.lay.place[d] = (round(x + dx, 4), round(y + dy, 4), a, s)

    def align(self, desl, anchor, target):
        """Move a group so that a point of its bounding box lands on `target`.

        anchor: two letters, horizontal l/c/r and vertical b/c/t (for example 'lb', 'cc', 'rt').
        """
        x0, y0, x1, y1 = self.box(desl)
        ax = {'l': x0, 'c': (x0 + x1) / 2, 'r': x1}[anchor[0]]
        ay = {'b': y0, 'c': (y0 + y1) / 2, 't': y1}[anchor[1]]
        tx = target[0] if target[0] is not None else ax
        ty = target[1] if target[1] is not None else ay
        self.shift(desl, tx - ax, ty - ay)

    # ----------------------------------------------------------------- connectivity
    def link_pins(self, ic, des):
        """IC pads that `des` connects to: signal nets first, then supply nets."""
        mine = set(self.nets_of.get(des, {}).values()) - GROUND - {''}
        pads = self.pads(ic)
        sig = [p for p in pads if p[1] in mine and len(self.b.nets.get(p[1], ())) <= 12]
        if sig:
            return sig, False
        sup = [p for p in pads if p[1] in mine]
        return sup, True

    def partner(self, des, among):
        mine = set(self.nets_of.get(des, {}).values()) - GROUND - {''}
        for e in among:
            if e != des and mine & set(self.nets_of.get(e, {}).values()):
                return e
        return None

    def orient(self, des, edge, ic_point, side):
        """Rotation that lays a two-pad part perpendicular to `edge` (N/S: vertical, E/W:
        horizontal) with the pad on the IC's net nearest to `ic_point`."""
        w0, h0, _ = self.size_at(des, 0, side)
        long_x = w0 >= h0
        vertical = edge in ('N', 'S')
        cands = (90, 270) if (vertical == long_x) else (0, 180)
        return cands

    # ----------------------------------------------------------------- ring placement
    def ring(self, ic, members, gap=None, spacing=None, force=None, extend=None, rows_out=None, why=None,
             pitch=None, order=None):
        """Place `members` around `ic` (already placed).

        force: {des: edge or (edge, row)} to override the automatic edge.
        extend: {edge: mm} how far a row may run past the IC outline at each end
                (default: N/S rows may cover the corners, E/W rows stay within the IC's height).
        pitch: fixed lattice pitch (default: widest member + spacing).
        """
        gap = self.gap if gap is None else gap
        spacing = self.spacing if spacing is None else spacing
        force = dict(force or {})
        x, y, a, side = self.lay.place[ic]
        ib = self.hbox(ic)
        icx, icy = (ib[0] + ib[2]) / 2, (ib[1] + ib[3]) / 2
        assign = {}      # des -> (edge, row, along_target, ic_point)
        pending = []
        used_pins = {}

        def edge_of(px, py):
            dist = {'N': ib[3] - py, 'S': py - ib[1], 'E': ib[2] - px, 'W': px - ib[0]}
            return min(dist, key=dist.get)

        for d in members:
            pins, supply = self.link_pins(ic, d)
            if not pins:
                pending.append(d)
                continue
            f = force.get(d)
            want = f[0] if isinstance(f, tuple) else f
            if want:
                on_edge = [p for p in pins if edge_of(p[2], p[3]) == want]
                pins = on_edge or pins
            if supply:
                # spread supply caps over the IC's supply pins
                pins = sorted(pins, key=lambda p: (used_pins.get(p[0], 0), p[0]))
            p = pins[0]
            used_pins[p[0]] = used_pins.get(p[0], 0) + 1
            edge = want or edge_of(p[2], p[3])
            if edge in ('N', 'S'):
                along = min(max(p[2], ib[0]), ib[2])
            else:
                along = min(max(p[3], ib[1]), ib[3])
            assign[d] = [edge, (f[1] if isinstance(f, tuple) else 0), along, (p[2], p[3])]
        for d in pending:
            q = self.partner(d, list(assign))
            if q is None:
                q = self.partner(d, pending)
            f = force.get(d)
            if q is not None and q in assign:
                e, r, al, pt = assign[q]
                assign[d] = [e, r + 1, al, None]
            else:
                # not connected to the IC or to a member: nearest free edge, outer row
                assign[d] = ['S', 1, icx, None]
            if f:
                if isinstance(f, tuple):
                    assign[d][0], assign[d][1] = f
                else:
                    assign[d][0] = f
        # lattice per (edge, row)
        groups = {}
        for d, (e, r, al, pt) in assign.items():
            groups.setdefault((e, r), []).append((al, d))
        ext = {'N': None, 'S': None, 'E': 0.0, 'W': 0.0}
        ext.update(extend or {})
        depth = {}   # (edge, row) -> outer offset reached
        out_rows = {}
        for key in sorted(groups, key=lambda k: (EDGES.index(k[0]), k[1])):
            e, r = key
            items = sorted(groups[key])
            if order and key in order:
                items = [(i, d) for i, d in enumerate(order[key])]
            vertical = e in ('N', 'S')
            sizes = {}
            for al, d in items:
                rot_a, rot_b = self.orient(d, e, None, side)
                w, h, _ = self.size_at(d, rot_a, side)
                across, deep = (w, h) if vertical else (h, w)
                sizes[d] = (across, deep, rot_a, rot_b)
            p = pitch or snap(max(s[0] for s in sizes.values()) + spacing, 0.05)
            c = icx if vertical else icy
            half = ((ib[2] - ib[0]) if vertical else (ib[3] - ib[1])) / 2
            run = ext[e] if ext[e] is not None else 3.0
            limit = half + run
            # greedy lattice slots, then the shift that keeps parts closest to their pins
            slots = []
            for al, d in items:
                s = round((al - c) / p)
                if slots and s <= slots[-1]:
                    s = slots[-1] + 1
                slots.append(s)
            best = None
            for k in range(-len(slots) - 2, len(slots) + 3):
                cost = sum(abs((s + k) * p + c - al) for s, (al, d) in zip(slots, items))
                over = sum(1 for s in slots if abs((s + k) * p) > limit - p / 2 + 1e-6)
                cost += 100 * over
                if best is None or cost < best[0]:
                    best = (cost, k)
            slots = [s + best[1] for s in slots]
            prev_deep = depth.get((e, r - 1), 0.0)
            base = gap + (prev_deep + spacing if r > 0 else 0.0)
            maxdeep = max(s[1] for s in sizes.values())
            depth[key] = (base + maxdeep) - gap if r == 0 else prev_deep + spacing + maxdeep
            for s, (al, d) in zip(slots, items):
                across, deep, rot_a, rot_b = sizes[d]
                pos = c + s * p
                # inner edge of the row at `base` from the IC hull; parts centred on the row axis
                off = base + maxdeep / 2
                if e == 'N':
                    cx, cy = pos, ib[3] + off
                elif e == 'S':
                    cx, cy = pos, ib[1] - off
                elif e == 'E':
                    cx, cy = ib[2] + off, pos
                else:
                    cx, cy = ib[0] - off, pos
                best_rot = None
                for rot in (rot_a, rot_b):
                    _, _, bb = self.size_at(d, rot, side)
                    ox = cx - (bb[0] + bb[2]) / 2
                    oy = cy - (bb[1] + bb[3]) / 2
                    pl = (round(ox, 4), round(oy, 4), rot, side)
                    # pad on the shared net nearest to the IC
                    mine = set(self.nets_of.get(d, {}).values()) - GROUND - {''}
                    ps = self.pads(d, pl)
                    near = [math.hypot(px - icx, py - icy) for num, net, px, py in ps if net in mine]
                    far = [math.hypot(px - icx, py - icy) for num, net, px, py in ps if net not in mine]
                    score = (min(near) if near else 0) - (min(far) if far else 0)
                    if best_rot is None or score < best_rot[0] - 1e-6:
                        best_rot = (score, pl)
                self.lay.place[d] = best_rot[1]
                self.placed.add(d)
                if why:
                    self.why[d] = why
        self.lay._cache.clear()
        return assign

    # ----------------------------------------------------------------- explicit arrays
    def row(self, parts, x, y, axis='x', pitch=None, rot=0, side=TOP, why=None, centre=True):
        """Place parts in a straight row centred on (x, y) (or starting there with centre=False)."""
        sizes = [self.size_at(d, rot, side) for d in parts]
        if pitch is None:
            pitch = snap(max((s[0] if axis == 'x' else s[1]) for s in sizes) + self.spacing, 0.05)
        n = len(parts)
        start = -(n - 1) * pitch / 2 if centre else 0.0
        for i, (d, (w, h, bb)) in enumerate(zip(parts, sizes)):
            t = start + i * pitch
            cx, cy = (x + t, y) if axis == 'x' else (x, y + t)
            ox = cx - (bb[0] + bb[2]) / 2
            oy = cy - (bb[1] + bb[3]) / 2
            self.put(d, ox, oy, rot, side, why)
        self.lay._cache.clear()
        return pitch

    def at(self, des, cx, cy, rot, side, why=None):
        """Place a part with its hull centre at (cx, cy)."""
        _, _, bb = self.size_at(des, rot, side)
        self.put(des, cx - (bb[0] + bb[2]) / 2, cy - (bb[1] + bb[3]) / 2, rot, side, why)
        self.lay._cache.clear()

    def turn_pad_to(self, des, target):
        """Flip a two-pad part by 180 degrees if its pad on a non-ground net is farther from target."""
        x, y, a, s = self.lay.place[des]
        best = None
        for rot in (a, (a + 180) % 360):
            _, _, bb0 = self.size_at(des, a, s)
            _, _, bb1 = self.size_at(des, rot, s)
            cx, cy = x + (bb0[0] + bb0[2]) / 2, y + (bb0[1] + bb0[3]) / 2
            pl = (round(cx - (bb1[0] + bb1[2]) / 2, 4), round(cy - (bb1[1] + bb1[3]) / 2, 4), rot, s)
            ps = [p for p in self.pads(des, pl) if p[1] not in GROUND]
            dmin = min((math.hypot(px - target[0], py - target[1]) for _, _, px, py in ps), default=0)
            if best is None or dmin < best[0] - 1e-6:
                best = (dmin, pl)
        self.lay.place[des] = best[1]
