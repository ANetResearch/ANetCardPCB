"""Semantic comparison of two .epru logs: components, pad nets, tracks, vias, pours, outline."""
import os, sys, collections, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import epru

def summarize(path):
    docs = epru.load(path)
    titles = {}
    for d in docs:
        if d['head'].get('docType') in ('FOOTPRINT', 'DEVICE', 'SYMBOL'):
            for (t, i), (hj, bj) in d['recs'].items():
                if t == 'META' and bj:
                    titles[d['head']['uuid']] = bj
    out = {'doccount': collections.Counter(d['head'].get('docType') for d in docs)}
    pcb = [d for d in docs if d['head'].get('docType') == 'PCB'][0]
    comps = {}
    for hj, bj in epru.by_type(pcb, 'COMPONENT'):
        comps[hj['id']] = dict(x=round(bj['x'], 3), y=round(bj['y'], 3), a=bj.get('angle'), l=bj.get('layerId'), uid=(bj.get('attrs') or {}).get('Unique ID'))
    for hj, bj in epru.by_type(pcb, 'ATTR'):
        p = bj.get('parentId')
        if p in comps and bj.get('key') in ('Designator', 'Footprint', 'Device'):
            v = bj.get('value')
            if bj['key'] in ('Footprint', 'Device'):
                v = (titles.get(v) or {}).get('title', v)
            comps[p][bj['key']] = v
    out['pcb_components'] = {c.get('Designator'): (c['x'], c['y'], c['a'], c['l'], c.get('Footprint')) for c in comps.values()}
    padnets = {}
    for hj, bj in epru.by_type(pcb, 'PAD_NET'):
        ids = json.loads(hj['id'])
        des = comps.get(ids[1], {}).get('Designator')
        padnets[(des, ids[2])] = bj.get('padNet')
    out['pcb_padnets'] = padnets
    def segs(t):
        s = collections.Counter()
        for hj, bj in epru.by_type(pcb, t):
            if t == 'LINE':
                if bj.get('layerId') in (1, 2) or bj.get('netName'):
                    s[(bj.get('netName'), bj.get('layerId'), round(bj['startX'], 2), round(bj['startY'], 2), round(bj['endX'], 2), round(bj['endY'], 2), bj.get('width'))] += 1
            elif t == 'VIA':
                s[(bj.get('netName'), round(bj['centerX'], 2), round(bj['centerY'], 2), bj.get('holeDiameter'), bj.get('viaDiameter'))] += 1
            elif t in ('POUR', 'POLY', 'REGION'):
                s[(bj.get('netName'), bj.get('layerId'), json.dumps(bj.get('path'))[:200], bj.get('polyType') or bj.get('regionType'))] += 1
        return s
    for t in ('LINE', 'VIA', 'POUR', 'POLY', 'REGION'):
        out['pcb_' + t] = segs(t)
    schc = {}
    for d in docs:
        if d['head'].get('docType') == 'SCH_PAGE':
            cc = {}
            for hj, bj in epru.by_type(d, 'COMPONENT'):
                cc[hj['id']] = {'x': bj.get('x'), 'y': bj.get('y')}
            for hj, bj in epru.by_type(d, 'ATTR'):
                p = bj.get('parentId')
                if p in cc and bj.get('key') in ('Designator', 'Device', 'Name'):
                    v = bj.get('value')
                    if bj['key'] == 'Device':
                        v = (titles.get(v) or {}).get('title', v)
                    cc[p][bj['key']] = v
            for k, v in cc.items():
                schc[(v.get('Designator'), v.get('Name'), v.get('x'), v.get('y'))] = v.get('Device')
    out['sch_components'] = schc
    out['sch_wires'] = sum(len(epru.by_type(d, 'WIRE')) for d in docs if d['head'].get('docType') == 'SCH_PAGE')
    return out

a = summarize(sys.argv[1]); b = summarize(sys.argv[2])
print('doc counts A', dict(a['doccount'])); print('doc counts B', dict(b['doccount']))
for k in a:
    if k == 'doccount': continue
    va, vb = a[k], b[k]
    if isinstance(va, int):
        print(f'{k}: A={va} B={vb} {"SAME" if va == vb else "DIFF"}'); continue
    if va == vb:
        print(f'{k}: SAME ({len(va)})')
    else:
        ka, kb = set(va), set(vb)
        print(f'{k}: DIFF A={len(va)} B={len(vb)} onlyA={len(ka-kb)} onlyB={len(kb-ka)} changed={sum(1 for x in ka & kb if va[x] != vb[x])}')
        for x in list(ka - kb)[:4]: print('   onlyA', x, va[x])
        for x in list(kb - ka)[:4]: print('   onlyB', x, vb[x])
        for x in [x for x in ka & kb if va[x] != vb[x]][:4]: print('   chg', x, va[x], '->', vb[x])
