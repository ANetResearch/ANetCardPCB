"""Writes the implicit label of generated content (GB 45438-2025, annex E: one record whose key contains "AIGC") into the
rendered posters of the series, because render.mjs writes no metadata. Run it after every render.

    python3 aigc.py <folder with the rendered PNG and JPG files>            write (an existing record is replaced)
    python3 aigc.py <folder> --check                                         list the record of every file; fails if one is missing

PNG: one tEXt chunk with the key "AIGC" right after IHDR. JPEG: one XMP packet (APP1) with the property TC260:AIGC.
The value is {"AIGC": {"Label": "1", "ContentProducer": ..., "ProduceID": ..., ...}}; ProduceID is a UUID made from the
file name, so a file rendered again gets the same identifier. Nothing is sent anywhere.
"""
import json
import os
import re
import struct
import sys
import uuid
import zlib

PRODUCER = 'ANetResearch life cards'
NS = 'http://www.tc260.org.cn/ns/AIGC/1.0/'


def record(name):
    pid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'https://github.com/ANetResearch/ANetCardPCB/launch/posters/cards/' + os.path.splitext(name)[0]))
    return json.dumps({'AIGC': {'Label': '1', 'ContentProducer': PRODUCER, 'ProduceID': pid, 'ReservedCode1': '',
                                'ContentPropagator': '', 'PropagateID': '', 'ReservedCode2': ''}}, separators=(',', ':'))


def png_chunks(b):
    assert b[:8] == b'\x89PNG\r\n\x1a\n'
    o = 8
    while o < len(b):
        n, t = struct.unpack('>I4s', b[o:o + 8])
        yield o, t, b[o + 8:o + 8 + n], o + 12 + n
        o += 12 + n


def png_write(path, value):
    b = open(path, 'rb').read()
    out, done = [b[:8]], False
    for _, t, d, _ in png_chunks(b):
        if t == b'tEXt' and d.split(b'\0', 1)[0] == b'AIGC':
            continue                                                    # only one record per file
        out.append(struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF))
        if t == b'IHDR' and not done:
            data = b'AIGC\0' + value.encode('latin-1')
            out.append(struct.pack('>I', len(data)) + b'tEXt' + data + struct.pack('>I', zlib.crc32(b'tEXt' + data) & 0xFFFFFFFF))
            done = True
    open(path, 'wb').write(b''.join(out))


def png_read(path):
    b = open(path, 'rb').read()
    return [d.split(b'\0', 1)[1].decode('latin-1') for _, t, d, _ in png_chunks(b) if t == b'tEXt' and d.split(b'\0', 1)[0] == b'AIGC']


XMP_HEAD = b'http://ns.adobe.com/xap/1.0/\0'


def xmp(value):
    v = value.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')
    return ('<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF '
            'xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" '
            f'xmlns:TC260="{NS}" TC260:AIGC="{v}"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>').encode('utf-8')


def jpg_segments(b):
    assert b[:2] == b'\xff\xd8'
    o = 2
    while o < len(b):
        assert b[o] == 0xFF, o
        m = b[o + 1]
        if m == 0xDA:                                                   # start of scan: the rest is image data
            yield o, m, None, len(b)
            return
        n = struct.unpack('>H', b[o + 2:o + 4])[0]
        yield o, m, b[o + 4:o + 2 + n], o + 2 + n
        o += 2 + n


def jpg_write(path, value):
    b = open(path, 'rb').read()
    keep = [b[o:end] for o, m, d, end in jpg_segments(b) if not (m == 0xE1 and d is not None and d.startswith(XMP_HEAD))]
    seg = XMP_HEAD + xmp(value)
    keep.insert(1 if keep and keep[0][1] == 0xE0 else 0, b'\xff\xe1' + struct.pack('>H', len(seg) + 2) + seg)   # after JFIF
    open(path, 'wb').write(b'\xff\xd8' + b''.join(keep))


def jpg_read(path):
    b = open(path, 'rb').read()
    out = []
    for _, m, d, _ in jpg_segments(b):
        if m == 0xE1 and d is not None and d.startswith(XMP_HEAD):
            for v in re.findall(rb'TC260:AIGC="([^"]*)"', d):
                out.append(v.decode('utf-8').replace('&quot;', '"').replace('&lt;', '<').replace('&amp;', '&'))
    return out


def main():
    folder, check = sys.argv[1], '--check' in sys.argv
    bad = n = 0
    for f in sorted(os.listdir(folder)):
        p, ext = os.path.join(folder, f), os.path.splitext(f)[1].lower()
        if ext not in ('.png', '.jpg', '.jpeg') or not f.startswith('cards-'):
            continue
        n += 1
        if not check:
            (png_write if ext == '.png' else jpg_write)(p, record(f))
        r = (png_read if ext == '.png' else jpg_read)(p)
        ok = len(r) == 1 and json.loads(r[0])['AIGC']['Label'] == '1'
        if not ok:
            bad += 1
            print('MISSING' if not r else 'WRONG', f, r)
        elif check and '--quiet' not in sys.argv:
            print(f, r[0])
    print(n, 'files,', bad, 'without one valid AIGC record')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
