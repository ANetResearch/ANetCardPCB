"""Minimal reader for LCEDA Pro .epru operation logs (read-only)."""
import json, collections

def load(path):
    with open(path, encoding='utf-8') as f:
        return load_lines(f)

def load_lines(f):
    docs = []
    cur = None
    if True:
        for ln in f:
            ln = ln.rstrip('\n')
            if not ln:
                continue
            h, rest = ln.split('||', 1)
            hj = json.loads(h)
            body = rest[:-1] if rest.endswith('|') else rest
            try:
                bj = json.loads(body) if body else None
            except Exception:
                bj = body
            if hj.get('type') == 'DOCHEAD':
                cur = {'head': bj, 'recs': collections.OrderedDict(), 'raw': 0, 'dups': 0, 'nulls': 0}
                docs.append(cur)
                continue
            cur['raw'] += 1
            key = (hj.get('type'), hj.get('id'))
            if key in cur['recs']:
                cur['dups'] += 1
                if (cur['recs'][key][0].get('ticket') or 0) > (hj.get('ticket') or 0):
                    continue
            if bj is None or bj == '':
                cur['nulls'] += 1
                bj = None
            cur['recs'][key] = (hj, bj)
    return docs

def by_type(doc, t):
    return [(hj, bj) for (tt, _), (hj, bj) in doc['recs'].items() if tt == t and bj is not None]
