"""R27: placement plan and editor arguments.

    python3 drafts/R27/export.py plan                                    R26 plan plus R120 -> plan-r27.json
    python3 drafts/R27/export.py args <args.json> <synchronised folder project>
"""
import glob, json, os, sys
import lay27 as L
HERE, D = L.HERE, L.D


def plan():
    place = L.load()[1]; old = {i['des']: i for i in json.load(open(os.path.join(D, 'R26', 'plan-r26.json'), encoding='utf-8'))}
    for d, v in L.NEW.items():
        x, y, rot, l = place[d]; old[d] = {**old[v[4]], 'des': d, 'x': x, 'y': y, 'rot': rot % 360, 'layer': l, 'mode': 'origin', 'src': v[3]}
    json.dump(list(old.values()), open(os.path.join(HERE, 'plan-r27.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(len(old), 'parts')


def args(dst, folder):
    L.cob.export_args.main(os.path.join(HERE, 'routes.json'), dst); full = json.load(open(dst)); L.cob.args(dst); a = json.load(open(dst))
    a.update({k: full[k] for k in ('segs', 'vias', 'tears')}); a['strings'] = [[*s[:3], s[3].replace('R24', 'R27'), *s[4:]] for s in a['strings']]; ids = {}
    for l in open(glob.glob(os.path.join(folder, '**', '*.epcb2'), recursive=True)[0], encoding='utf-8'):
        if l.startswith('{"type":"ATTR"') and '"key":"Designator"' in l:
            h, b = l.rstrip()[:-1].split('||', 1); ids[json.loads(b)['value']] = json.loads(h)['id']
    hidden = [*L.r26.NEW, *L.NEW]; a['edit'] = [e for e in a['edit'] if e[0] != 'ATTR' or e[1] in ids.values()] + [['ATTR', ids[d], {'valueVisible': False}] for d in hidden]; json.dump(a, open(dst, 'w'))


if __name__ == '__main__':
    {'plan': plan, 'args': args}[sys.argv[1]](*sys.argv[2:])
