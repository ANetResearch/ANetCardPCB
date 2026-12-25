"""Files of R30 that follow from the exported project: comparison with R29, DRC and ERC records, part lists.

    PYTHONPATH=<shapely> python3 drafts/R30/records.py <out dir of route_build.sh, with erc.json of drafts/R29/finish.sh ... images>
"""
import collections, csv, importlib.util, io, json, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); R29 = os.path.join(D, 'R29'); sys.path[:0] = [HERE, os.path.join(D, '..', 'tools', 'eda')]


def r29(name):
    """A module of drafts/R29: its folder is searched only while it is loaded (same file names as here)."""
    argv, sys.argv = sys.argv, ['records.py', '.']; sys.path.insert(0, R29); s = importlib.util.spec_from_file_location(name + '29', os.path.join(R29, name + '.py')); m = importlib.util.module_from_spec(s)
    try:
        s.loader.exec_module(m); return m
    finally:
        sys.path.remove(R29); sys.argv = argv


OUT = sys.argv[1]; R = r29('records'); NETS = {'IO3_JTAG_SEL': 'IO3_NFC_IRQ_N'}; dump = lambda o, p: json.dump(o, open(os.path.join(HERE, p), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
MOVED = {'C10', 'C99', 'R116'}; PADS = {('U13', '25', 'IO3_NFC_IRQ_N'), ('U15', '9', 'IO20_IMU_INT'), ('U1', '26', 'IO20_IMU_INT')}
COPPER = {'IO3_NFC_IRQ_N', 'IO20_IMU_INT', 'IO0_BOOT_N', 'IO7_RGB_SINGLE', 'IO17_LCD_DC', 'IO19_WHEEL_SW', 'IO47_WHEEL_B', 'IO10_LCD_CS_N', 'IO5_KEY_B', 'GND', 'SYS_3V3', 'RF_3V3'}        # nets whose tracks or vias differ


def content(path, names):
    """As in R29; a teardrop is compared by its outline, because the references name tracks by their number in the list."""
    c = R.content(R.pcb(path), names); t = collections.Counter()
    for k, n in c['TEARDROP'].items():
        t[json.dumps({i: v for i, v in json.loads(k).items() if i != 'refs'}, sort_keys=True, ensure_ascii=False)] += n
    c['TEARDROP'] = t; return c


def main():
    new = os.path.join(OUT, 'YaKa-v4.0-R30.epro2'); os.makedirs(os.path.join(HERE, 'reports'), exist_ok=True); a, b = content(os.path.join(R29, 'YaKa-v4.0-R29.epro2'), NETS), content(new, {})
    cmp = {t: {'count': sum(b[t].values()), 'only_r29': sum((a[t] - b[t]).values()), 'only_r30': sum((b[t] - a[t]).values())} for t in sorted({*a, *b})}; print('differs in', {t: v for t, v in cmp.items() if v['only_r29'] or v['only_r30']})
    assert {k[0] for k in (a['COMPONENT'] - b['COMPONENT'])} == MOVED == {k[0] for k in (b['COMPONENT'] - a['COMPONENT'])}
    pads = {(k[0], k[1], k[3]) for k in (b['PAD_NET'] - a['PAD_NET'])}; assert pads == PADS, pads
    on = lambda *kinds: {json.loads(k).get('netName') for t in kinds for k in (*(a[t] - b[t]), *(b[t] - a[t]))}; nets = on('LINE', 'VIA'); drops = on('TEARDROP') - nets; assert nets == COPPER and len(drops) <= 2, (nets ^ COPPER, drops)
    for t in ('POUR', 'REGION', 'POLY', 'RULE', 'FILL', 'IMAGE', 'ARC'):
        assert t not in cmp or not (cmp[t]['only_r29'] or cmp[t]['only_r30']), (t, [k[:300] for k in (a[t] - b[t])][:3], [k[:300] for k in (b[t] - a[t])][:3])
    strings = [json.loads(k)['text'] for k in (b['STRING'] - a['STRING'])]; assert sorted(strings) == ['ANet Card R30', 'YaKa v4.0  R30  2026-12'], strings
    dump({'note': 'R29 与 R30 的 PCB 逐条比较，R29 的网名按 net_names 换算。走线与过孔只在 nets_with_changed_copper 所列网络上不同；nets_with_changed_teardrops_only 只有泪滴外形随邻近铜皮调整。铺铜边界、禁布区、板框与规则相同。', 'net_names': NETS, 'new_pad_nets': sorted(pads), 'moved_parts': sorted(MOVED), 'nets_with_changed_copper': sorted(nets), 'nets_with_changed_teardrops_only': sorted(drops), 'records': cmp}, 'reports/board-vs-r29.json')
    shutil.copy(new, HERE)
    drc = json.load(open(os.path.join(OUT, 'drc.json'))); old = json.load(open(os.path.join(R29, 'drc-r29.json'))); here = lambda items: sorted(tuple(i) for i in items)
    p, q = here([i[3], i[4]] for g in drc['groups'].values() for i in g['items']), here(i['mm'] for g in old['items'].values() for i in g); assert drc['total'] == old['total'] and p == q, (drc['total'], set(p) ^ set(q)); dump(old, 'drc-r30.json'); print('DRC', drc['total'], 'items at the same places as R29')
    erc = json.load(open(os.path.join(OUT, 'erc.json'))); real = [i for i in erc['items'] if i['rule'] != 'ATTRMATCHCODE']; assert not real, real
    dump({'source': 'sch_Drc.check, strict, lceda-pro 4.1.128', 'total': len(real), 'supplier_hints': sum(len(i['primitives']) for i in erc['items']), 'note': 'supplier_hints 为器件属性与商城记录的比对提示（ATTRMATCHCODE），由编辑器的器件标准化服务给出，时有时无，不属于电气检查。'}, 'reports/erc.json')
    rows = list(csv.DictReader(io.StringIO(open(os.path.join(OUT, 'YaKa-v4.0-R30-BOM.csv'), encoding='utf-16').read()), delimiter='\t')); f = io.StringIO(newline='')
    w = csv.writer(f); w.writerow(['Comment', 'Designator', 'Footprint', 'JLCPCB Part #', 'Manufacturer Part', 'Manufacturer', 'Quantity']); w.writerows([r['Comment'], r['Designator'], r['Footprint'], r['Supplier Part'], r['Manufacturer Part'], r['Manufacturer'], r['Quantity']] for r in rows)
    same = f.getvalue() == open(os.path.join(R29, 'bom-smt.csv'), encoding='utf-8-sig', newline='').read(); print('parts list', 'as R29' if same else 'DIFFERS'); assert same
    for x in ('bom-smt.csv', 'assembly.csv'):
        shutil.copy(os.path.join(R29, x), HERE)
    for x in ('editor-screenshot.png', 'export.json', 'render.json', 'apply.json'):
        shutil.copy(os.path.join(OUT, x), os.path.join(HERE, 'reports', x))


if __name__ == '__main__':
    main()
