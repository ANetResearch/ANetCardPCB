import os, sys, json, collections, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epru
MIL = 0.0254
def comps(doc):
    out = {}
    for hj, bj in epru.by_type(doc, 'COMPONENT'):
        out[hj['id']] = {'id': hj['id'], **{k: bj.get(k) for k in ('x', 'y', 'angle', 'layerId', 'mirror')}, 'uid': (bj.get('attrs') or {}).get('Unique ID'), 'attrs': {}}
    for hj, bj in epru.by_type(doc, 'ATTR'):
        p = bj.get('parentId')
        if p in out:
            out[p]['attrs'][bj.get('key')] = bj.get('value')
    return out

def main(path, outdir):
    docs = epru.load(path)
    titles = {}
    for d in docs:
        dt = d['head'].get('docType')
        if dt in ('FOOTPRINT', 'SYMBOL', 'DEVICE'):
            for (t, i), (hj, bj) in d['recs'].items():
                if t == 'META' and bj:
                    titles[d['head']['uuid']] = (dt, bj.get('title'), bj)
    pcb = [d for d in docs if d['head'].get('docType') == 'PCB'][0]
    pc = comps(pcb)
    sch = {}
    pages = {}
    for d in docs:
        if d['head'].get('docType') == 'SCH_PAGE':
            meta = [bj for (t, i), (hj, bj) in d['recs'].items() if t == 'META'][0]
            for k, v in comps(d).items():
                v['page'] = meta['title']
                sch[k + '@' + meta['title']] = v
    def fp(v):
        u = v['attrs'].get('Footprint')
        if not u:
            dv = titles.get(v['attrs'].get('Device'))
            if dv:
                u = (dv[2].get('attributes') or {}).get('Footprint')
        return titles.get(u, (None, u))[1]
    def dev(v):
        u = v['attrs'].get('Device')
        return titles.get(u, (None, u))[1]
    rows = []
    for k, v in pc.items():
        des = v['attrs'].get('Designator')
        rows.append({'des': des, 'x_mm': round(v['x'] * MIL, 3) if v['x'] is not None else None, 'y_mm': round(v['y'] * MIL, 3) if v['y'] is not None else None, 'angle': v['angle'], 'layer': {1: 'TOP', 2: 'BOTTOM'}.get(v['layerId'], v['layerId']), 'footprint': fp(v), 'device': dev(v), 'uid': v['uid'], 'pcb_id': k})
    rows.sort(key=lambda r: (str(r['des'])))
    with open(outdir + '/pcb_components.csv', 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    srows = []
    for k, v in sch.items():
        srows.append({'des': v['attrs'].get('Designator'), 'page': v['page'], 'footprint': fp(v), 'device': dev(v), 'uid': v['uid'], 'name': v['attrs'].get('Name'), 'addIntoBom': v['attrs'].get('Add into BOM'), 'addIntoPcb': v['attrs'].get('Convert to PCB')})
    srows.sort(key=lambda r: (str(r['des'])))
    with open(outdir + '/sch_components.csv', 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(srows[0].keys())); w.writeheader(); w.writerows(srows)
    # compare by designator
    pdes = collections.Counter(r['des'] for r in rows)
    sdes = {}
    for r in srows:
        if r['des'] and r['footprint'] and r['addIntoPcb'] not in ('no', False, 'false'):
            sdes[r['des']] = r
    print('PCB comps', len(rows), 'SCH comps', len(srows), 'SCH with fp', len(sdes))
    only_s = sorted(set(sdes) - set(pdes))
    only_p = sorted(set(pdes) - set(sdes))
    print('In SCH not PCB (%d):' % len(only_s))
    for d in only_s:
        r = sdes[d]; print('  ', d, r['page'], r['footprint'], r['device'])
    print('In PCB not SCH (%d):' % len(only_p))
    pr = {r['des']: r for r in rows}
    for d in only_p:
        r = pr[d]; print('  ', d, r['footprint'], r['x_mm'], r['y_mm'], r['layer'])
    diff_fp = []
    for d in sorted(set(sdes) & set(pdes)):
        if sdes[d]['footprint'] != pr[d]['footprint']:
            diff_fp.append((d, pr[d]['footprint'], sdes[d]['footprint']))
    print('Footprint differs (%d):' % len(diff_fp))
    for x in diff_fp: print('  ', *x)
    keyset = collections.Counter()
    for v in list(sch.values())[:400]:
        keyset.update(v['attrs'].keys())
    print('SCH attr keys', keyset.most_common(40))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
