"""Zip the STEP, STL and artwork files of an enclosure with fixed timestamps, so equal input gives equal archives."""
import os
import sys
import zipfile

STL = {'front', 'rear', 'bezel', 'lens', 'dpad', 'cap-a', 'cap-b', 'slider'}


def pack(path, files):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for src, name in files:
            i = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            i.compress_type = zipfile.ZIP_DEFLATED
            i.external_attr = 0o644 << 16
            z.writestr(i, open(src, 'rb').read())


work, out, name, lid = sys.argv[1:5]
step = os.path.join(work, 'step')
pack(os.path.join(out, name + '-STEP.zip'), [(os.path.join(step, f), f) for f in sorted(os.listdir(step))])
pack(os.path.join(out, name + '-STL.zip'), [(os.path.join(work, 'stl', f), f) for f in sorted(os.listdir(os.path.join(work, 'stl'))) if f[:-4].split('@')[0] in STL])
web = os.path.join(out, 'web')
pack(os.path.join(out, name + '-Artwork.zip'), [(os.path.join(work, 'print', f), f) for f in sorted(os.listdir(os.path.join(work, 'print')))]
     + [(os.path.join(web, f), f[len(lid) + 1:]) for f in sorted(os.listdir(web)) if f.endswith('.svg') and f[len(lid) + 1:].startswith(('lens-', 'plate-'))])
