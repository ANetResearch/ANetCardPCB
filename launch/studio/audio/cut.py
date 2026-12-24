"""Cut the recordings into single lines.   python3 cut.py voices.json <folder with recordings> <out folder>"""
import json
import os
import subprocess
import sys

d = json.load(open(sys.argv[1], encoding='utf-8'))['cuts']
for name, (src, a, b) in d.items():
    f = os.path.join(sys.argv[3], name + '.wav')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    n = b - a
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a:.3f}', '-t', f'{n:.3f}', '-i', os.path.join(sys.argv[2], src), '-af', f'afade=t=in:d=0.012,afade=t=out:st={n - .03:.3f}:d=0.03', '-ac', '1', '-ar', '48000', f], check=True)
print(len(d), 'lines')
