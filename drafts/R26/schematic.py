"""R26: schematic changes of the audit, written into the folder project (.esch2, one JSON record per line).

    python3 drafts/R26/schematic.py <folder project with the R25 changes>

Afterwards "update PCB from schematic" (tools/eda/js/eco.js) brings the new parts and nets onto the board.
  S1  gate of Q5 from $6N72 to VBUS; R117 2.2 kohm from VBUS to GND; C130 47 uF (1206) becomes 1 uF (0402)
  P1  C131 100 nF at the flash
  P3  R119, a second 0 ohm link between AU_GND and GND, at the speaker amplifier
  S5  push contact of the roller on GPIO19 with the pull-up R118
"""
import collections, glob, hashlib, json, math, os, re, sys
REC = re.compile(r'^(\{"type":"([A-Z_0-9]+)".*?\})\|\|(.*)\|$')


def dump(head, body):
    return json.dumps(head, ensure_ascii=False, separators=(',', ':')) + '||' + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + '|'


class Sheet:
    salt = 'R26'            # record ids are hashes of revision, sheet and counter
    def __init__(self, path):
        self.path = path; self.lines = open(path, encoding='utf-8').read().split('\n'); self.n = 0; self.scan()

    def scan(self):
        self.docs = []; self.comp = {}; self.attr = collections.defaultdict(dict); self.line = collections.defaultdict(list); self.pin = collections.defaultdict(dict); doc = None; num = {}
        for i, l in enumerate(self.lines):
            if l.startswith('{"type":"DOCHEAD"'):
                doc = json.loads(l.split('||', 1)[1][:-1]); self.docs.append([i, doc]); continue
            m = REC.match(l)
            if not m or not m[3]:
                continue
            h, b, t = json.loads(m[1]), json.loads(m[3]), m[2]
            if doc and doc['docType'] == 'SYMBOL':
                if t == 'PIN':
                    self.pin[doc['uuid']][h['id']] = b
                elif t == 'ATTR' and b.get('key') == 'Pin Number':
                    num[doc['uuid'], b['parentId']] = b['value']
            elif doc and doc['docType'] == 'SCH_PAGE':
                if t == 'COMPONENT':
                    self.comp[h['id']] = (i, h, b)
                elif t == 'ATTR':
                    self.attr[b['parentId']][b['key']] = (i, h, b)
                elif t == 'LINE':
                    self.line[b['lineGroup']].append((i, h, b))
        self.num = num
        self.last = max(json.loads(REC.match(l)[1])['ticket'] for l in self.lines[self.docs[-1][0] + 1:] if REC.match(l))
        assert self.docs[-1][1]['docType'] == 'SCH_PAGE', self.path

    def head(self, kind):
        self.last += 1; self.n += 1
        return {'type': kind, 'ticket': self.last, 'id': hashlib.sha256(f'{self.salt} {os.path.basename(self.path)} {self.n}'.encode()).hexdigest()[:16]}

    def find(self, des):
        return next(c for c in self.comp if self.attr[c].get('Designator', (0, 0, {}))[2].get('value') == des)

    def pins(self, c):
        b = self.comp[c][2]; r = math.radians(b['rotation'] or 0); u = self.attr[c]['Symbol'][2]['value']
        return {self.num[u, k]: (round(b['x'] + p['x'] * math.cos(r) - p['y'] * math.sin(r)), round(b['y'] + p['x'] * math.sin(r) + p['y'] * math.cos(r))) for k, p in self.pin[u].items()}

    def add(self, lines):
        while self.lines and not self.lines[-1]:
            self.lines.pop()
        self.lines += lines; self.scan()

    def clone(self, src, des, x, y, rot, uid, sheet=None):
        """Copy a part; a part from another sheet brings its device, symbol and footprint along."""
        o = sheet or self; c = o.find(src); _, _, b = o.comp[c]
        if sheet:
            have = {d['uuid'] for _, d in self.docs}; want = [o.attr[c][k][2]['value'] for k in ('Symbol', 'Device', 'Footprint')]; block = []
            for k, (i, d) in enumerate(o.docs):
                if d['uuid'] in want and d['uuid'] not in have:
                    block += [l for l in o.lines[i:o.docs[k + 1][0]] if l]
            at = next(i for i, d in self.docs if d['docType'] in ('BLOB', 'SCH_PAGE')); self.lines[at:at] = block; self.scan()
        h = self.head('COMPONENT'); out = [dump(h, {**b, 'x': x, 'y': y, 'rotation': rot, 'zIndex': 2000 + self.n})]; dx, dy = x - b['x'], y - b['y']
        for key, (_, _, a) in o.attr[c].items():
            a = {**a, 'parentId': h['id']}
            if a.get('x') is not None:
                a['x'], a['y'] = a['x'] + dx, a['y'] + dy
            a['value'] = {'Designator': des, 'Unique ID': uid}.get(key, a['value']); out.append(dump(self.head('ATTR'), a))
        self.add(out); return h['id']

    def wire(self, net, *pts):
        w = self.head('WIRE'); out = [dump(w, {'zIndex': 2000 + self.n})]; none = dict.fromkeys(('fontFamily', 'fontSize', 'fontWeight', 'italic', 'underline', 'align', 'color', 'fillColor'))
        for (x, y), (p, q) in zip(pts, pts[1:]):
            out.append(dump(self.head('LINE'), {'fillColor': None, 'fillStyle': None, 'strokeColor': None, 'strokeStyle': None, 'strokeWidth': None, 'startX': x, 'startY': y, 'endX': p, 'endY': q, 'lineGroup': w['id'], 'yAxisDirection': 'up'}))
        (x, y), (p, q) = max(zip(pts, pts[1:]), key=lambda s: math.dist(*s))
        out.append(dump(self.head('ATTR'), {**none, 'x': (x + p) / 2, 'y': (y + q) / 2, 'rotation': None, 'value': net, 'keyVisible': False, 'valueVisible': True, 'key': 'NET', 'parentId': w['id'], 'zIndex': 2000 + self.n, 'locked': False, 'yAxisDirection': 'up'}))
        out.append(dump(self.head('ATTR'), {**none, 'x': None, 'y': None, 'rotation': None, 'value': '[]', 'keyVisible': None, 'valueVisible': None, 'key': 'Relevance', 'parentId': w['id'], 'zIndex': 2000 + self.n, 'yAxisDirection': 'up'}))
        self.add(out)

    def drop(self, indices):
        """An empty body marks a deleted record."""
        for i in indices:
            self.lines[i] = REC.match(self.lines[i])[1] + '|||'
        self.scan()

    def connect(self, at):
        """Clear the no-connect mark of the pin at this position."""
        for p in list(self.attr.values()):
            if 'NO_CONNECT' in p:
                i, h, b = p['NO_CONNECT']
                if (b.get('x'), b.get('y')) == at and b['value'] == 'yes':
                    self.lines[i] = dump(h, {**b, 'value': 'no'}); print('no-connect mark cleared at', at)
        self.scan()

    def save(self):
        open(self.path, 'w', encoding='utf-8').write('\n'.join(self.lines) + '\n')


def main(folder):
    A = {os.path.basename(p)[:-6]: Sheet(p) for p in glob.glob(os.path.join(folder, '**', '*.esch2'), recursive=True)}
    power, mcu, per, codec = (A[k] for k in ('POWER', 'MCU', 'PERIPHERALS', 'CODEC'))
    # S1
    q5 = power.pins(power.find('Q5'))['1']; hit = [i for w in power.line.values() for i, _, b in w if q5 in ((b['startX'], b['startY']), (b['endX'], b['endY']))]; assert len(hit) == 1
    power.drop(hit); power.wire('VBUS', q5, (q5[0] - 30, q5[1]))
    c = power.find('C130'); _, _, b = power.comp[c]; old = set(power.pins(c).values()); uid = power.attr[c]['Unique ID'][2]['value']
    power.drop([power.comp[c][0]] + [i for i, _, _ in power.attr[c].values()])
    n = power.clone('C3', 'C130', b['x'], b['y'], 270, uid + 'r26', mcu); assert set(power.pins(n).values()) == old
    n = power.clone('R11', 'R117', 975, 970, 270, 'gge2601', mcu); p = power.pins(n); power.wire('VBUS', p['1'], (975, 1005)); power.wire('GND', p['2'], (975, 930))
    # P1
    n = mcu.clone('C2', 'C131', 825, 565, 270, 'gge2602'); p = mcu.pins(n); mcu.wire('VDD_SPI', p['1'], (825, 605)); mcu.wire('GND', p['2'], (825, 525))
    # S5
    s = per.pins(per.find('SW3'))['S']; per.connect(s); n = per.clone('R116', 'R118', 430, 80, 90, 'gge2603'); p = per.pins(n)
    per.wire('IO19_WHEEL_SW', s, (s[0], 15), (430, 15), p['1']); per.wire('SYS_3V3', p['2'], (430, 120))
    g = mcu.pins(mcu.find('U1'))['25']; mcu.connect(g); mcu.wire('IO19_WHEEL_SW', g, (g[0] - 85, g[1]))
    # P3
    n = codec.clone('R56', 'R119', 735, 840, 180, 'gge2604'); p = codec.pins(n); codec.wire('AU_GND', p['2'], (695, 840)); codec.wire('GND', p['1'], (775, 840))
    for q in (power, mcu, per, codec):
        q.save(); print(os.path.basename(q.path), q.n, 'records')


if __name__ == '__main__':
    main(sys.argv[1])
