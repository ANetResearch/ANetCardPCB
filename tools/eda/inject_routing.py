#!/usr/bin/env python3
"""Write finished routing into a folder project (.epcb2 source): tracks, vias, teardrops, pours, keep-outs, pairs, layer type.

The editor must not have the project open. Records follow the documented source format (lceda-pro doc format); a record with
an empty body deletes the object. Existing tracks, vias, teardrops and pours of the PCB document are replaced.
Optional: "edit" (fields of existing PCB records), "delete", "strings", "polys", "images" (silkscreen) and "footprints" (records of a
footprint document, null deletes).

    python3 tools/eda/inject_routing.py ARGS.json PROJECT/pcb/NAME.epcb2
"""
import hashlib
import json
import re
import sys

REC = re.compile(r'^\{"type":"([A-Z_0-9]+)","ticket":(\d+),"id":(.*?)(?:,"firstTicket":\d+)?\}\|\|(.*)\|$')


def main(args, path):
    a = json.load(open(args, encoding='utf-8'))
    text = open(path, encoding='utf-8').read()
    lines = text.rstrip('\n').split('\n')
    heads = [i for i, l in enumerate(lines) if l.startswith('{"type":"DOCHEAD"')]
    start = [i for i in heads if '"docType":"PCB"' in lines[i]][-1]
    if start != heads[-1]:
        sys.exit('the PCB document is not the last one in the file')
    live, ticket = {}, 0
    for i, l in enumerate(lines):
        m = re.search(r'"ticket":(\d+)', l[:120])
        ticket = max(ticket, int(m[1])) if m else ticket
        if i > start:
            m = REC.match(l)
            if m:
                live[(m[1], m[3])] = m[4]
    live = {k: v for k, v in live.items() if v}
    out = []

    def rec(kind, ident, body=None):
        nonlocal ticket
        ticket += 1
        out.append('{"type":"%s","ticket":%d,"id":%s}||%s|' % (kind, ticket, json.dumps(ident) if not isinstance(ident, tuple) else ident[0],
                                                             json.dumps(body, ensure_ascii=False, separators=(',', ':')) if body is not None else ''))

    uid = lambda *k: hashlib.md5(repr(k).encode()).hexdigest()[:16]
    gone = 0; a['layerType_ids'] = {int(k) for k in a.get('layerType', {})}
    for (kind, ident), body in live.items():
        b = json.loads(body)
        if (kind == 'LINE' and b.get('layerId') in (1, 2, 15, 16)) or kind in ('VIA', 'TEARDROP', 'POUR', 'POURED') or (kind == 'LAYER_FILL' and b['fill'] and b['fill'][0].get('layerId') in a['layerType_ids']) \
                or (kind == 'REGION' and json.loads(ident) in a.get('dropRegions', [])):
            rec(kind, (ident,)); gone += 1
    key = lambda kind, i: (kind, json.dumps(i))
    for kind, i in a.get('delete', []):
        if key(kind, i) not in live:
            sys.exit(f'no {kind} {i} to delete')
        rec(kind, i)
    for kind, i, fields in a.get('edit', []):
        b = json.loads(live[key(kind, i)]); b.update(fields); rec(kind, i, b)
    for k, (lid, x, y, text, size, stroke, ang) in enumerate(a.get('strings', [])):
        rec('STRING', uid('str', k, text), {'partitionId': '', 'groupId': 0, 'layerId': lid, 'x': x, 'y': y, 'text': text, 'fontFamily': 'default', 'fontSize': size, 'strokeWidth': stroke, 'bold': 0,
                                            'italic': 0, 'origin': 'LEFT_BOTTOM', 'angle': ang, 'reverse': False, 'expansion': 0, 'mirror': False, 'locked': False, 'zIndex': -1, 'specialColor': None})
    for k, (lid, w, path_) in enumerate(a.get('polys', [])):
        rec('POLY', uid('poly', k, lid), {'partitionId': '', 'groupId': 0, 'netName': '', 'layerId': lid, 'width': w, 'path': path_, 'locked': False, 'zIndex': -1, 'specialColor': None, 'polyType': 'NORMAL'})
    for lid, typ in a.get('layerType', {}).items():
        ident = json.dumps(json.dumps(['LAYER', int(lid)], separators=(',', ':')))
        b = json.loads(live[('LAYER', ident)]); b['layerType'] = typ
        rec('LAYER', (ident,), b)
    for name, p, n in a.get('pairs', []):
        for net, pos in ((p, True), (n, False)):
            ident = json.dumps(json.dumps(['NET', net], separators=(',', ':')))
            b = json.loads(live[('NET', ident)]); b.update(differentialName=name, isPositiveNet=pos)
            rec('NET', (ident,), b)
    seg_id, via_id = [], []
    for k, (net, lid, x1, y1, x2, y2, w) in enumerate(a['segs']):
        seg_id.append(uid('s', k, net, x1, y1, x2, y2))
        rec('LINE', seg_id[-1], {'partitionId': '', 'groupId': 0, 'netName': net, 'layerId': lid, 'startX': x1, 'startY': y1, 'endX': x2, 'endY': y2, 'width': w, 'locked': False, 'zIndex': -1})
    for k, (net, x, y, d, h) in enumerate(a['vias']):
        via_id.append(uid('v', k, net, x, y))
        rec('VIA', via_id[-1], {'partitionId': '', 'groupId': 0, 'netName': net, 'ruleName': '', 'centerX': x, 'centerY': y, 'holeDiameter': h, 'viaDiameter': d, 'viaType': 'NORMAL',
                                'topSolderExpansion': None, 'bottomSolderExpansion': None, 'locked': False, 'unusedInnerLayers': []})
    pads = {}
    for (kind, ident), body in live.items():        # component id + pad number -> pad id used by teardrop references
        if kind == 'PAD_NET':
            q = json.loads(json.loads(ident)); pads.setdefault((q[1], q[2]), q[1] + q[3])
    comp = {}
    for (kind, ident), body in live.items():
        if kind == 'ATTR':
            b = json.loads(body)
            if b.get('key') == 'Designator':
                comp[b['value']] = b['parentId']
    for k, (net, lid, path_, ref, si) in enumerate(a.get('tears', [])):
        if isinstance(ref, list):
            r = via_id[ref[1]]
        else:
            d, num = ref.split('.', 1); r = pads.get((comp.get(d), num))
        body = {'partitionId': '', 'netName': net, 'layerId': lid, 'path': path_[:2] + ['L'] + path_[2:] + path_[:2], 'groupId': 0, 'refs': [seg_id[si]] + ([r] if r else []), 'locked': False}
        rec('TEARDROP', uid('t', k, net, *path_[:4]), body)
    for name, lid, types, p in a.get('keepouts', []):
        rec('REGION', uid('k', name), {'partitionId': '', 'groupId': 0, 'layerId': lid, 'width': 0.2, 'prohibitType': [{7: 'COPPER', 8: 'PLANE', 5: 'TRACK'}[t] for t in types],
                                       'path': [p[:2] + ['L'] + p[2:] + p[:2]], 'locked': False, 'name': name, 'regionType': 'PROHIBIT'})
    for k, (net, lid, name, p, order) in enumerate(a.get('pours', [])):
        rec('POUR', uid('p', name), {'partitionId': '', 'groupId': 0, 'netName': net, 'layerId': lid, 'width': 0.2, 'name': name, 'order': order + k, 'path': [p[:2] + ['L'] + p[2:] + p[:2]],
                                     'pourType': {'pourType': 'SOLID', 'fineness': 8}, 'keepIsland': False, 'locked': False, 'zIndex': -1})
    for fp, changes in a.get('footprints', {}).items():
        at = next(i for i in heads if '"docType":"FOOTPRINT"' in lines[i] and f'"uuid":"{fp}"' in lines[i]); end = min((h for h in heads if h > at), default=len(lines))
        have, top = {}, 0
        for l in lines[at + 1:end]:
            m = REC.match(l)
            if m:
                have[(m[1], m[3])] = m[4]; top = max(top, int(m[2]))
        new = []
        for kind, i, body in changes:
            if not have.get(key(kind, i)):
                sys.exit(f'footprint {fp}: no {kind} {i}')
            top += 1
            new.append('{"type":"%s","ticket":%d,"id":%s}||%s|' % (kind, top, json.dumps(i), json.dumps(body, ensure_ascii=False, separators=(',', ':')) if body is not None else ''))
        lines[end:end] = new; heads = [h + len(new) if h >= end else h for h in heads]
    open(path, 'w', encoding='utf-8').write('\n'.join(lines + out) + '\n')
    print(f'replaced {gone} objects; wrote {len(seg_id)} tracks, {len(via_id)} vias, {len(a.get("tears", []))} teardrops, {len(a.get("pours", []))} pours')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
