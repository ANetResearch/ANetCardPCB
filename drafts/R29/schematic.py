"""R29: names and purchasing records of the review of 2026-12-23. No part moves and no copper changes.

    python3 drafts/R29/schematic.py <folder project of R28>        then drafts/R26/sync.sh, drafts/R29/finish.sh

The same edits go into the schematic sheets and the PCB file, so "update PCB from schematic" must find nothing to change.
  01  the two phases of the roller carry the GPIO numbers of the pins they are on: U1.36 is GPIO48, U1.37 is GPIO47
  02  COB is a filament with soldered leads, not a pin header; R106 3.3 ohm instead of 2.2 ohm; LCD1 is not placed by SMT
      pin names: GPIO numbers at the pins of U1 that are named after another function; COB, J1, U5, U11
      net names: active-low resets end in _N, the two COB nets have names
      sheets: two outdated notes at U1 and U3, position of the roller labels, interface table (ports.svg, made by port_sheet.py)
"""
import base64, collections, glob, hashlib, json, os, re, sys
REC = re.compile(r'^(\{"type":"([A-Z_0-9]+)".*?\})\|\|(.*?)(\|?)$')          # the last record of a file may lack the closing bar
NETS = {'IO47_WHEEL_A': 'IO48_WHEEL_A', 'IO48_WHEEL_B': 'IO47_WHEEL_B', 'RESET': 'RESET_N', 'LCD_RST': 'LCD_RST_N', 'RES&OFF': 'NFC_RSTPD_N', '$5N101': 'COB_A', '$5N100': 'COB_K'}
WIRES = {'af8197089937a618': 'COB_A', 'b0b6e8f6f9e3de45': 'COB_K'}      # wires without a label, at COB.1 and COB.2
# symbol title -> pin number -> name. GPIO numbers: ESP32-S3 datasheet, table 2-4 (IO MUX functions)
PINS = {'ESP32-S3(R8)': {'21': 'GPIO15/XTAL_32K_P', '22': 'GPIO16/XTAL_32K_N', '36': 'GPIO48/SPICLK_N', '37': 'GPIO47/SPICLK_P', '44': 'GPIO39/MTCK', '45': 'GPIO40/MTDO', '47': 'GPIO41/MTDI', '48': 'GPIO42/MTMS',
                         '49': 'GPIO43/U0TXD', '50': 'GPIO44/U0RXD'},
        'COB-WIRE_2P': {'1': '+', '2': '-'}, 'TF PUSH': {'5': 'CLK'}, 'LGS4056H': {'9': 'EP'}, 'NS4150': {'8': 'VOP'}}
RENAME = [('210S-1*2P L=11.6MMGold-plated black', 'COB-WIRE_2P'), ('HDR-M_2.54_1x2P', 'COB-FILAMENT_3V_D1.0'), ('1206W4F220KT5E', '1206W4F330KT5E')]
COB = {'Name': 'COB 灯丝 3 V', 'LCSC Part Name': '', 'Supplier Part': '', 'Manufacturer Part': '', 'Manufacturer': '待确认', 'Supplier': '待确认', 'Supplier Footprint': '背面焊线', 'Add into BOM': 'no',
       'Description': '3 V 级 COB 软灯丝，直径 1 mm，正负极同端，背面两焊盘焊线，1 脚为正。不贴片，不使用排针。长度、颜色与供料方见另装清单'}
R106 = {'LCSC Part Name': '厚膜电阻 3.3Ω ±1% 250mW', 'Supplier Part': 'C17945', 'Manufacturer Part': '1206W4F330KT5E', 'Datasheet': 'https://www.lcsc.com/product-detail/C17945.html', 'Value': '3.3Ω', 'Temperature Coefficient': '±400ppm/℃',
        'Description': '电阻类型:厚膜电阻;阻值:3.3Ω;精度:±1%;功率:250mW;工作电压:200V;温度系数:±400ppm/℃;'}
LCD = {'Add into BOM': 'no'}
TEXTS = {'GPIO19/20   USB reserved      GPIO26–37   Memory bus': 'GPIO19   SW3.S      GPIO20/40   NC      GPIO26–37   Memory bus',
         'P4 NC    P5 HP_DET (IN)    P6 HP_EN    P7 NC': 'P4 VBUS_N    P5 HP_DET    P6 HP_EN    P7 TF_CD_N'}
LABELS = {'6fd1aad6978291e2': (370, 540, 'RIGHT_BOTTOM'), 'd4fac9fbdb6dbd87': (370, 550, 'RIGHT_BOTTOM'), '9517eac709b9ff4f': (35, 500, 'LEFT_BOTTOM'),          # as the other labels of U1
          'd7116df27ca73f1f': (122, 45, 'LEFT_BOTTOM'), 'd357726a6dd9aeb4': (270, 45, 'LEFT_BOTTOM')}                                                 # clear of the part name of SW3
PORTS = 'data:image/svg+xml;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ports.svg'), 'rb').read()).decode()
BLOB = {'49dd98a4b72e6f67624f1c47b10c7e7aea67a8bc92129143750cbd78b19618ef': hashlib.sha256(PORTS.encode()).hexdigest()}          # a picture is named by the hash of its content
DEVICES = {'COB-FILAMENT_3V_D1.0': COB, '1206W4F330KT5E': R106, 'EA_AGENT__LCD_ZJY_LBS147TC_IG01': LCD}
PARTS = {'COB': COB, 'R106': R106, 'LCD1': LCD}
TAGS = {'COB-FILAMENT_3V_D1.0': ['照明', 'COB 灯丝'], 'COB-WIRE_2P': ['照明', '焊线']}
swap = lambda o: [swap(x) for x in o] if isinstance(o, list) else NETS.get(o, o) if isinstance(o, str) else o
dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))


def edit(path):
    text = open(path, encoding='utf-8').read(); n = collections.Counter()
    for a, b in RENAME:
        n[b] += text.count(a); text = text.replace(a, b)
    lines = text.split('\n'); rec = []; doc = None; title = {}; num = {}; des = {}
    for i, l in enumerate(lines):                  # first pass: symbol titles, pin numbers, designators
        m = REC.match(l)
        if l.startswith('{"type":"DOCHEAD"'):
            d = json.loads(m[3]); doc = (d['docType'], d['uuid'])
        elif m and m[3] and m[2] in ('ATTR', 'META', 'NET', 'PAD_NET', 'LINE', 'VIA', 'TEARDROP', 'RULE_SELECTOR', 'STRING', 'COMPONENT', 'TEXT', 'BLOB', 'OBJ'):
            h, b = json.loads(m[1]), json.loads(m[3]); rec.append((i, doc, m[2], h, b))
            if m[2] == 'META':
                title[doc] = b.get('title')
            elif m[2] == 'ATTR' and b.get('key') == 'Pin Number':
                num[doc, b['parentId']] = b['value']
            elif m[2] == 'ATTR' and b.get('key') == 'Designator':
                des[doc, b['parentId']] = b['value']
    for i, doc, t, h, b in rec:
        kind = doc[0]; head = dumps(h); old = dumps(b); ident = head
        if t == 'ATTR' and kind == 'SCH_PAGE' and b['key'] == 'NET':
            b['value'] = WIRES.get(b['parentId'], NETS.get(b['value'], b['value']))
            if h['id'] in LABELS:
                b['x'], b['y'], b['align'] = LABELS[h['id']]
        elif t == 'TEXT' and kind == 'SCH_PAGE':
            b['value'] = TEXTS.get(b['value'], b['value'])
        elif t == 'BLOB' and h['id'] in BLOB:
            h['id'] = BLOB[h['id']]; b['content'] = PORTS; head = dumps(h)
        elif t == 'OBJ' and kind == 'SCH_PAGE' and b.get('content', '')[5:] in BLOB:
            b['content'] = 'blob:' + BLOB[b['content'][5:]]
        elif t == 'ATTR' and b.get('key') == 'Pin Name' and kind == 'SYMBOL':
            b['value'] = PINS.get(title[doc], {}).get(num.get((doc, b['parentId'])), b['value'])
        elif t == 'ATTR' and kind in ('SCH_PAGE', 'PCB') and b['key'] in PARTS.get(des.get((doc, b['parentId'])), ()):
            b['value'] = PARTS[des[doc, b['parentId']]][b['key']]
        elif t == 'META' and kind in ('DEVICE', 'SYMBOL') and title[doc] in {**DEVICES, **TAGS}:
            if kind == 'DEVICE':
                b['attributes'].update({k: v for k, v in DEVICES.get(title[doc], {}).items() if k in b['attributes']})
            if title[doc] in TAGS:
                b.update(tags=TAGS[title[doc]], source='')
        elif kind == 'PCB' and t == 'COMPONENT':
            p = PARTS.get(des.get((doc, h['id'])), {}); b['attrs'].update({k: v for k, v in p.items() if k in b['attrs']})
        elif kind == 'PCB' and t == 'STRING':
            b['text'] = re.sub(r'\bR28\b', 'R29', b['text'])
        elif kind == 'PCB' and t in ('NET', 'RULE_SELECTOR'):
            h['id'] = dumps(swap(json.loads(h['id']))); head = dumps(h)
        for k in ('netName', 'padNet'):
            if kind == 'PCB' and k in b:
                b[k] = NETS.get(b[k], b[k])
        if dumps(b) != old or head != ident:
            lines[i] = head + '||' + dumps(b) + REC.match(lines[i])[4]; n[f'{kind} {t}'] += 1
    open(path, 'w', encoding='utf-8').write('\n'.join(lines)); print(os.path.basename(path), dict(n))


if __name__ == '__main__':
    for q in sorted(glob.glob(os.path.join(sys.argv[1], '**', '*.e*2'), recursive=True)):
        if q.endswith(('.esch2', '.epcb2')):
            edit(q)
