"""Pictures of the pages SYSTEM and INTERFACE with the two interrupt lines, as SVG with outlined text.

    PYTHONPATH=<fonttools> python3 drafts/R30/port_sheet.py <folder project of R29>      writes system.svg and ports.svg beside this file

INTERFACE is drawn anew from the table of R29 with the changed rows. SYSTEM is the delivered picture with a note added in the boxes of U13 and U15.
"""
import base64, glob, importlib.util, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); _s = importlib.util.spec_from_file_location('port29', os.path.join(HERE, '..', 'R29', 'port_sheet.py')); P = importlib.util.module_from_spec(_s); _s.loader.exec_module(P)
ROWS = {'3 / 45 / 46': [('3 / 20', 'NFC_IRQ_N / IMU_INT', '中断输入，U13.25 / U15.9，可唤醒'), ('45 / 46', 'VDD / BOOT_SEL', '启动采样低 / 低，Flash 3.3 V')], '20 / 40': [('40', '未使用', 'NC')]}
BUS = {'0x24': 'I0 高 / I1 低，IRQ 至 IO3', '0x6B': 'INT2 至 IO20'}
FOOT = ('IO19 先由 USB 改为普通输入。', 'IO19、IO20 先由 USB 改为普通输入。')
NOTES = [(200, 319, 'IRQ → IO3'), (200, 443, 'INT2 → IO20')]          # after the second line of the boxes U13 and U15, blue as the other digital lines


SIZE = {'SYSTEM': 'width="1490" height="940"', 'INTERFACE': 'width="1556" height="714"'}


def decode(line, sheet):
    """The SVG in this record, if it is the picture that fills the sheet (the others are the frame and the logo)."""
    if line.startswith('{"type":"BLOB"') and '||{' in line:
        c = json.loads(line.rstrip().rstrip('|').split('||', 1)[1])['content']; t = base64.b64decode(c.split(',', 1)[1]).decode('utf-8', 'replace') if 'svg+xml' in c[:40] else ''
        return t if SIZE[sheet] in t[:200] else None


def picture(folder, sheet):
    return next(t for t in (decode(l, sheet) for l in open(glob.glob(os.path.join(folder, '**', sheet + '.esch2'), recursive=True)[0], encoding='utf-8')) if t)


def main(folder):
    P.GPIO = [r for q in P.GPIO for r in ROWS.get(q[0], [q])]; P.BUS = [(a, b, BUS.get(a, c)) for a, b, c in P.BUS]; draw, text = P.rows, P.text; h = 540 / len(P.GPIO)

    def rows(out, x, width, cols, y, data, color, right):          # one more row in the first table: the same height for all of them together
        n = len(out); draw(out, x, width, cols, 0, data, color, right)
        if data is P.GPIO:
            for i in range(len(data)):
                out[n + i * 4:n + i * 4 + 4] = [f'<g transform="translate(0 {round(y + i * h - i * 30, 2)})">' + ''.join(out[n + i * 4:n + i * 4 + 4]).replace('height="30"', f'height="{h:.2f}"') + '</g>']
                n -= 3
        else:
            out[n:] = [f'<g transform="translate(0 {y})">' + ''.join(out[n:]) + '</g>']
    P.rows = rows; P.text = lambda s, *a, **k: text(s.replace(*FOOT), *a, **k); P.main(os.path.join(HERE, 'ports.svg'))
    s = picture(folder, 'SYSTEM'); assert 'IRQ' not in s
    open(os.path.join(HERE, 'system.svg'), 'w', encoding='utf-8').write(s.replace('</svg>', ''.join(text(t, x, y, 18, P.IO, False, 322) for x, y, t in NOTES) + '</svg>'))


if __name__ == '__main__':
    main(sys.argv[1])
