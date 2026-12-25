"""R30: the interrupt outputs of the NFC front end and of the motion sensor are connected to the MCU. No part is added.

    python3 drafts/R30/schematic.py <folder project of R29>        then drafts/R26/sync.sh

  U13.25 P70_IRQ -> U1.8 GPIO3, net IO3_NFC_IRQ_N (was IO3_JTAG_SEL); R92 10 kohm stays as the pull-up
  U15.9  INT2    -> U1.26 GPIO20, net IO20_IMU_INT
  notes at U1, U13 and U15, pictures of the pages SYSTEM and INTERFACE (port_sheet.py)
The renamed net is written into the PCB file as well; the two new connections reach the board through "update PCB from schematic".
"""
import base64, collections, glob, hashlib, importlib.util, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
SIZE = {'SYSTEM': b'width="1490" height="940"', 'INTERFACE': b'width="1556" height="714"'}      # the picture that fills the sheet; the others are the frame and the logo
_s = importlib.util.spec_from_file_location('sheet26', os.path.join(HERE, '..', 'R26', 'schematic.py')); S = importlib.util.module_from_spec(_s); _s.loader.exec_module(S)
NETS = {'IO3_JTAG_SEL': 'IO3_NFC_IRQ_N'}; IRQ, INT = 'IO3_NFC_IRQ_N', 'IO20_IMU_INT'
TEXTS = {      # sheet, text, x, y -> new text, x, y (None: removed)
    ('MCU', 'GPIO19   SW3.S      GPIO20/40   NC      GPIO26–37   Memory bus', 35, 424): ('GPIO3   U13.IRQ      GPIO19   SW3.S      GPIO20   U15.INT2      GPIO26–37   Memory', 35, 424),
    ('PN532', 'NC', 805, 520): None, ('PN532', 'I2C    /    W 0x48    R 0x49', 835, 525): ('I2C    /    W 0x48    R 0x49', 905, 547), ('PERIPHERALS', 'NC', 315, 220): ('NC', 312, 227)}
swap = lambda o: [swap(x) for x in o] if isinstance(o, list) else NETS.get(o, o) if isinstance(o, str) else o


def wire(s, net, a, b, align):
    """A straight wire with its label at the far end, as the other labels of the sheet."""
    s.wire(net, a, b); i, h, r = next(v['NET'] for v in s.attr.values() if 'NET' in v and v['NET'][2]['value'] == net and v['NET'][1]['id'] and v['NET'][0] > len(s.lines) - 4)
    s.lines[i] = S.dump(h, {**r, 'x': b[0], 'y': b[1], 'rotation': 0, 'align': align, 'fontSize': 8 if align == 'LEFT_BOTTOM' else None}); s.scan()


def picture(s, sheet, svg):
    """A picture is named by the hash of its content."""
    c = 'data:image/svg+xml;base64,' + base64.b64encode(open(os.path.join(HERE, svg), 'rb').read()).decode(); new = hashlib.sha256(c.encode()).hexdigest(); old = None
    for i, l in enumerate(s.lines):
        m = S.REC.match(l)
        if m and m[2] == 'BLOB' and m[3]:
            h, b = json.loads(m[1]), json.loads(m[3])
            if 'svg+xml' in b['content'][:40] and SIZE[sheet] in base64.b64decode(b['content'].split(',', 1)[1])[:200]:
                assert old is None; old = h['id']; s.lines[i] = S.dump({**h, 'id': new}, {**b, 'content': c})
    n = 0
    for i, l in enumerate(s.lines):
        m = S.REC.match(l)
        if m and m[2] == 'OBJ' and m[3] and json.loads(m[3]).get('content') == f'blob:{old}':
            s.lines[i] = S.dump(json.loads(m[1]), {**json.loads(m[3]), 'content': f'blob:{new}'}); n += 1
    assert old and n == 1, (svg, old, n); s.scan()


def board(path):
    """The renamed net in the PCB file."""
    lines = open(path, encoding='utf-8').read().split('\n'); n = collections.Counter(); doc = None
    for i, l in enumerate(lines):
        m = S.REC.match(l)
        if l.startswith('{"type":"DOCHEAD"'):
            doc = json.loads(l.split('||', 1)[1].rstrip('|'))['docType']
        if doc != 'PCB' or not m or not m[3] or 'IO3_JTAG_SEL' not in l:
            continue
        h, b = json.loads(m[1]), json.loads(m[3])
        if m[2] in ('NET', 'RULE_SELECTOR'):
            h['id'] = json.dumps(swap(json.loads(h['id'])), ensure_ascii=False, separators=(',', ':'))
        for k in ('netName', 'padNet'):
            if k in b:
                b[k] = NETS.get(b[k], b[k])
        lines[i] = S.dump(h, b); n[m[2]] += 1
    left = sum('IO3_JTAG_SEL' in l for l in lines); open(path, 'w', encoding='utf-8').write('\n'.join(lines)); print(os.path.basename(path), dict(n), 'left', left)


def main(folder):
    S.Sheet.salt = 'R30'; A = {os.path.basename(p)[:-6]: S.Sheet(p) for p in glob.glob(os.path.join(folder, '**', '*.esch2'), recursive=True)}; mcu, nfc, per = A['MCU'], A['PN532'], A['PERIPHERALS']
    for s in A.values():                  # the last record of a file may lack the closing bar
        while not s.lines[-1]:
            s.lines.pop()
        s.lines[-1] = s.lines[-1].rstrip('|') + ('|||' if s.lines[-1].endswith('|||') else '|'); s.scan()
    n = 0
    for s in A.values():
        for v in list(s.attr.values()):
            if 'NET' in v and v['NET'][2]['value'] in NETS:
                i, h, b = v['NET']; s.lines[i] = S.dump(h, {**b, 'value': NETS[b['value']]}); n += 1
        s.scan()
    assert n == 2, n
    for s, des, pin, net, dx, align in ((mcu, 'U1', '26', INT, -85, 'LEFT_BOTTOM'), (nfc, 'U13', '25', IRQ, 95, 'RIGHT_BOTTOM'), (per, 'U15', '9', INT, 70, 'RIGHT_BOTTOM')):
        a = s.pins(s.find(des))[pin]; s.connect(a); wire(s, net, a, (a[0] + dx, a[1]), align)
    todo = dict(TEXTS)
    for k, s in A.items():
        for i, l in enumerate(s.lines):
            m = S.REC.match(l)
            if m and m[2] == 'TEXT' and m[3]:
                h, b = json.loads(m[1]), json.loads(m[3]); q = (k, b['value'], b['x'], b['y'])
                if q in todo:
                    t = todo.pop(q); s.lines[i] = m[1] + '|||' if t is None else S.dump(h, {**b, 'value': t[0], 'x': t[1], 'y': t[2]})
        s.scan()
    assert not todo, todo
    picture(A['SYSTEM'], 'SYSTEM', 'system.svg'); picture(A['INTERFACE'], 'INTERFACE', 'ports.svg')
    for s in (mcu, nfc, per, A['SYSTEM'], A['INTERFACE']):
        s.save()
    board(glob.glob(os.path.join(folder, '**', '*.epcb2'), recursive=True)[0])


if __name__ == '__main__':
    main(sys.argv[1])
