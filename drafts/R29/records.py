"""Files of R29 that follow from the exported project: routing data with the new net names, DRC and ERC records, part lists, check of the copper.

    PYTHONPATH=<shapely> python3 drafts/R29/records.py <out dir of finish.sh>
"""
import collections, csv, io, json, os, shutil, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); R28 = os.path.join(D, 'R28'); sys.path[:0] = [HERE, os.path.join(D, '..', 'tools', 'eda')]
import epru  # noqa: E402
import schematic as S  # noqa: E402
OUT = sys.argv[1]; dump = lambda o, p, **k: json.dump(o, open(os.path.join(HERE, p), 'w', encoding='utf-8'), ensure_ascii=False, **k)
# parts mounted after SMT: designator, article, specification, quantity, mounting, lead or position, supplier, state
HAND = [['COB', 'COB 软灯丝', '3 V 级（资料 2.8～3.0 V，0.6 W），直径 1 mm，正负极同端，FPC 软灯丝', 1, '背面 2 个焊盘焊线：1 脚 COB_A 为正，2 脚 COB_K 为负', '引线 36 mm', '待确认',
         '长度：外壳默认“十字”用 110 mm，“边框”用 190 mm，待确认；颜色：待确认；电流不超过 250 mA，由 R106 限流，不得直接接 3.3 V'],
        ['LCD1', '1.47 英寸屏', 'ZJY-LBS147TC-IG01，172 × 320，SPI，12 脚焊接式 FPC', 1, '正面焊盘焊接', '', '待确认', '不进入贴片物料清单'],
        ['MOTOR', '振动马达', 'MT0720-L15P03T-Z，直径 7 mm，高 2.15 mm，3 V', 1, '背面 2 个焊盘焊线：1 脚 SYS_3V3，2 脚接 Q9，不得接地', '引线 15 mm', '自备', ''],
        ['POWER', '锂电池', '62 × 30 × 3.5 mm，带保护板，1.25 mm 2P 插头', 1, '插入 POWER：1 脚 BAT+，2 脚 GND', '引线 15、17 mm', '待确认', '容量待确认；极性逐只核对'],
        ['Speaker', '喇叭', '35 × 20 mm，1.25 mm 2P 插头', 1, '插入 Speaker，差分输出，不得接地', '引线 31、29 mm', '待确认', ''],
        ['NFC', 'NFC 线圈', '1.25 mm 2P 插头', 1, '插入 NFC，两线等长', '引线 10 mm', '待确认', '装壳后重新调谐'],
        ['SW1、SW2、SW4', '导电胶', 'AGB 十字键、SELECT/START 与 A/B 各一件', 3, '压在正面触点上，由外壳定位', '', '待确认', '键帽见外壳说明']]


def pcb(path):
    with zipfile.ZipFile(path) as z:
        return next(d for d in epru.load_lines(l.decode('utf-8') for l in z.open(next(n for n in z.namelist() if n.endswith('.epru')))) if d['head'].get('docType') == 'PCB')


def content(doc, names):
    """Everything that ends up on the board, without record ids; net names mapped."""
    des = {b['parentId']: b['value'] for _, b in epru.by_type(doc, 'ATTR') if b.get('key') == 'Designator'}; out = collections.defaultdict(collections.Counter); m = lambda n: names.get(n, n)
    for (t, i), (h, b) in doc['recs'].items():
        if b is None or t not in ('LINE', 'ARC', 'VIA', 'TEARDROP', 'POLY', 'POUR', 'FILL', 'REGION', 'STRING', 'IMAGE', 'COMPONENT', 'PAD_NET', 'RULE'):
            continue
        if t == 'PAD_NET':
            c, p, e = json.loads(i)[1:4]; v = (des.get(c), p, e, m(b['padNet']))
        elif t == 'COMPONENT':
            v = (des.get(i), b['x'], b['y'], b['angle'], b['layerId'])
        else:
            v = json.dumps({k: m(x) if k == 'netName' else x for k, x in b.items() if k not in ('zIndex', 'groupId')}, sort_keys=True, ensure_ascii=False)
        out[t][v] += 1
    return out


def main():
    new = os.path.join(OUT, 'YaKa-v4.0-R29.epro2'); os.makedirs(os.path.join(HERE, 'reports'), exist_ok=True)
    a, b = content(pcb(os.path.join(R28, 'YaKa-v4.0-R28.epro2')), S.NETS), content(pcb(new), {})
    cmp = {t: {'count': sum(b[t].values()), 'only_r28': sum((a[t] - b[t]).values()), 'only_r29': sum((b[t] - a[t]).values())} for t in sorted({*a, *b})}
    differ = {t: v for t, v in cmp.items() if v['only_r28'] or v['only_r29']}; print('board differs in', differ); assert set(differ) == {'STRING'} and differ['STRING']['only_r29'] == 2
    dump({'note': 'R28 与 R29 的 PCB 逐条比较，R28 的网名按 net_names 换算。仅 2 处丝印版本号不同。', 'net_names': S.NETS, 'records': cmp}, 'reports/board-vs-r28.json', indent=1)
    j = json.load(open(os.path.join(R28, 'routes.json'))); n = lambda x: S.NETS.get(x, x)
    dump({**j, **{k: [[n(r[0]), *r[1:]] for r in j[k]] for k in ('segs', 'vias', 'tears')}}, 'routes.json')
    shutil.copy(os.path.join(R28, 'plan-r28.json'), os.path.join(HERE, 'plan-r29.json')); shutil.copy(os.path.join(R28, 'moves-r28.csv'), os.path.join(HERE, 'moves-r29.csv')); shutil.copy(new, HERE)
    drc = json.load(open(os.path.join(OUT, 'drc.json'))); old = json.load(open(os.path.join(R28, 'drc-r28.json')))
    here = lambda items: sorted(tuple(i) for i in items)
    p = here([i[3], i[4]] for g in drc['groups'].values() for i in g['items']); q = here(i['mm'] for g in old['items'].values() for i in g)
    assert drc['total'] == old['total'] and p == q, (p, q); dump(old, 'drc-r29.json', indent=1); print('DRC', drc['total'], 'items at the same places as R28')
    erc = json.load(open(os.path.join(OUT, 'erc.json'))); real = [i for i in erc['items'] if i['rule'] != 'ATTRMATCHCODE']; assert not real, real
    dump({'source': 'sch_Drc.check, strict, lceda-pro 4.1.128', 'total': len(real), 'supplier_hints': sum(len(i['primitives']) for i in erc['items']),
          'note': 'supplier_hints 为器件属性与商城记录的比对提示（ATTRMATCHCODE），由编辑器的器件标准化服务给出，时有时无，不属于电气检查；所列器件的记录与 R28 完全相同。', 'control': '在副本中故意写错一处网名并取消一处不连接标记，检查均能报出。'}, 'reports/erc.json', indent=1)
    rows = list(csv.DictReader(io.StringIO(open(os.path.join(OUT, 'YaKa-v4.0-R29-BOM.csv'), encoding='utf-16').read()), delimiter='\t')); bad = [r['Designator'] for r in rows if not r['Supplier Part'].startswith('C')]; assert not bad, bad
    with open(os.path.join(HERE, 'bom-smt.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(['Comment', 'Designator', 'Footprint', 'JLCPCB Part #', 'Manufacturer Part', 'Manufacturer', 'Quantity']); w.writerows([r['Comment'], r['Designator'], r['Footprint'], r['Supplier Part'], r['Manufacturer Part'], r['Manufacturer'], r['Quantity']] for r in rows)
    placed = {d for r in rows for d in r['Designator'].split(',')}; assert 'C124375' not in str(rows) and not placed & {'COB', 'LCD1', 'MOTOR'}
    with open(os.path.join(HERE, 'assembly.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(['位号', '品名', '规格', '数量', '安装方式', '引线', '供料方', '备注']); w.writerows(HAND)
    print(len(rows), 'BOM lines,', sum(int(r['Quantity']) for r in rows), 'parts;', [r for r in rows if r['Designator'] == 'R106'][0])
    for f in ('editor-screenshot.png', 'export.json', 'render.json'):
        shutil.copy(os.path.join(OUT, f), os.path.join(HERE, 'reports', f))


if __name__ == '__main__':
    main()
