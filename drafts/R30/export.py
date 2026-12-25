"""R30: placement plan, editor arguments and the routing data for the export.

    python3 drafts/R30/export.py plan                                             R29 plan with the three parts of lay30.MOVE -> plan-r30.json, moves-r30.csv
    python3 drafts/R30/export.py args <args.json> <synchronised folder project>
"""
import csv, glob, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); sys.path.insert(0, HERE)
import lay30 as N, lay27 as L  # noqa: E402


def plan():
    p = json.load(open(os.path.join(D, 'R29', 'plan-r29.json'), encoding='utf-8')); rows = []
    for i in p:
        if i['des'] in N.MOVE:
            x, y, r, why = N.MOVE[i['des']]; r = i['rot'] if r is None else r % 360; rows.append([i['des'], i['x'], i['y'], i['rot'], 'T', x, y, r, 'T', round(math.dist((x, y), (i['x'], i['y'])), 2), why]); i.update(x=x, y=y, rot=r, src='R30：' + why)
    assert len(rows) == len(N.MOVE); json.dump(p, open(os.path.join(HERE, 'plan-r30.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, 'moves-r30.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow('designator,r29_x,r29_y,r29_rot,r29_side,x,y,rot,side,moved_mm,reason'.split(',')); w.writerows(rows)
    print(len(p), 'parts,', len(rows), 'moved')


def args(dst, folder):
    """The project of R29 already has the outline, the silkscreen, the keep-outs, the pairs and the layer types: only copper and the two revision texts are written."""
    L.cob.export_args.main(os.path.join(HERE, 'routes.json'), dst); full = json.load(open(dst)); a = {k: full[k] for k in ('segs', 'vias', 'tears', 'pours', 'rebuild')}; a['edit'] = []; pcb = False
    for l in open(glob.glob(os.path.join(folder, '**', '*.epcb2'), recursive=True)[0], encoding='utf-8'):
        if l.startswith('{"type":"DOCHEAD"'):
            pcb = '"docType":"PCB"' in l
        elif pcb and l.startswith('{"type":"STRING"') and '||{' in l:
            h, b = l.rstrip().rstrip('|').split('||', 1); b = json.loads(b)
            if 'R29' in b['text']:
                a['edit'].append(['STRING', json.loads(h)['id'], {'text': b['text'].replace('R29', 'R30')}])
    assert len(a['edit']) == 2, a['edit']; json.dump(a, open(dst, 'w')); print(a['edit'])


if __name__ == '__main__':
    {'plan': plan, 'args': args}[sys.argv[1]](*sys.argv[2:])
