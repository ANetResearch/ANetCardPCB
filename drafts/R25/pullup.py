"""R25: the I2C pull-ups R11 and R12 change from 4.7 to 2.2 kohm. Placement and routing are those of R24.

    python3 drafts/R25/pullup.py base <folder project>      patch the R24 changes and the resistors into a copy of the synchronised base project
    python3 drafts/R25/pullup.py args <args.json>
"""
import glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'R24'))
import cob  # noqa: E402
OLD, NEW = '0402WGF4701TCE', '0402WGF2201TCE'       # the old device serves R11 and R12 only
ATTRS = {'LCSC Part Name': '2.2kΩ ±1% 62.5mW 厚膜电阻', 'Supplier Part': 'C25879', 'Value': '2.2kΩ', 'Datasheet': 'https://jlcpcb.com/partdetail/C25879',
         'Description': '电阻类型:厚膜电阻;阻值:2.2kΩ;精度:±1%;功率:62.5mW;工作电压:50V;温度系数:±100ppm/℃;'}


def base(folder):
    cob.base(folder); rec = re.compile(r'^(\{"type":"META".*?\})\|\|(.*)\|$')
    for path in glob.glob(os.path.join(folder, '**', '*.e*2'), recursive=True):
        lines = open(path, encoding='utf-8').read().split('\n'); n = 0
        for i, l in enumerate(lines):
            if OLD not in l:
                continue
            m = rec.match(l); b = json.loads(m[2]) if m else {}
            if b.get('attributes'):
                b['attributes'].update(ATTRS); b.update(images=[''], source=''); l = m[1] + '||' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + '|'
            lines[i] = l.replace(OLD, NEW); n += 1
        if n:
            open(path, 'w', encoding='utf-8').write('\n'.join(lines)); print(os.path.basename(path), n, 'resistor records')


def args(dst):
    cob.args(dst); a = json.load(open(dst))
    a['strings'] = [[*s[:3], s[3].replace('R24', 'R25'), *s[4:]] for s in a['strings']]; json.dump(a, open(dst, 'w'))


if __name__ == '__main__':
    {'base': base, 'args': args}[sys.argv[1]](*sys.argv[2:])
