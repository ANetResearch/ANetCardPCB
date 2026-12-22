"""R27: LCD reset pull-down R120 and the record of the vibration motor, written into the folder project.

    python3 drafts/R27/schematic.py <folder project with the R26 changes>        then drafts/R26/sync.sh
"""
import glob, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'R26'))
import schematic as r26  # noqa: E402
r26.Sheet.salt = 'R27'
OLD, NEW = 'LD0832AA-0126F', 'MT0720-L15P03T-Z'
MOTOR = {'LCSC Part Name': '0720 带线 ERM（手焊）', 'Supplier Part': NEW, 'Manufacturer': '按样品确认', 'Manufacturer Part': NEW, 'JLCPCB Part Class': '', 'Datasheet': 'MT0720-L15P03T-Z p.2,7', 'Supplier': '自备',
         'Add into BOM': 'no', 'Description': '带线 ERM，直径 7 mm，高 2.15±0.1 mm，3 V', '3D Model': '', '3D Model Title': '', '3D Model Transform': ''}


def main(folder):
    p = next(q for q in glob.glob(os.path.join(folder, '**', 'PERIPHERALS.esch2'), recursive=True)); s = r26.Sheet(p)
    n = s.clone('R116', 'R120', 1150, 400, 90, 'gge2701'); q = s.pins(n); s.wire('LCD_RST', q['1'], (1150, 350)); s.wire('GND', q['2'], (1150, 450)); s.save()
    for path in glob.glob(os.path.join(folder, '**', '*.e*2'), recursive=True):
        t = open(path, encoding='utf-8').read(); k = t.count(OLD)
        if not k:
            continue
        lines = t.split('\n')
        for i, l in enumerate(lines):
            m = r26.REC.match(l)
            if OLD in l and m and m[2] == 'META':
                b = json.loads(m[3])
                if b.get('attributes'):
                    b['attributes'].update({x: v for x, v in MOTOR.items() if x in b['attributes']}); b.update(images=[''], source=''); lines[i] = m[1] + '||' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + '|'
        open(path, 'w', encoding='utf-8').write('\n'.join(lines).replace(OLD, NEW)); print(os.path.basename(path), k, 'motor names')


if __name__ == '__main__':
    main(sys.argv[1])
