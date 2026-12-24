#!/bin/bash
# render-remote.sh <only> <sub> [args...]: product stills on a render machine that others use too: one job at a time, on the
# least busy of the allowed graphics cards, then JPEG copies. Set RENDER_ROOT (folder with Blender, b.sh and studio/) and GPUS.
# e.g. RENDER_ROOT=~/render GPUS=0,1 render-remote.sh board,card-sagepebble final5 --art-extra out/product/art-extra
#      (Sage Pebble needs the textures of art_extra.py)
# then: python3 out/product/post.py out/product/<sub> <names...>   (cut-outs as WebP with crop boxes, tools/cutout.py)
cd "${RENDER_ROOT:-.}" || exit 1
only=$1; sub=$2; shift 2
mkdir -p out/product/$sub out/product/logs
exec 9>out/product/.lock; flock 9
while true; do
  g=$( (for k in 1 2 3; do nvidia-smi --query-gpu=index,utilization.gpu,memory.free --format=csv,noheader,nounits -i "${GPUS:-0}"; sleep .4; done) | awk -F', ' '{u[$1]+=$2; f[$1]=$3} END{b=999; for(i in u) if(f[i]>14000 && u[i]/3<b){b=u[i]/3; n=i} if(b<60) print n}')
  [ -n "$g" ] && break; sleep 5
done
echo "gpu $g"; t0=$(date +%s)
./b.sh $g product_stills.py --shots studio/blender/product_stills.json --only $only --out out/product/$sub "$@" > out/product/logs/$sub.log 2>&1
grep -E 'PRODUCT|Error|Traceback' out/product/logs/$sub.log | tail -20; echo "seconds $(( $(date +%s) - t0 ))"
B=blender-5.2.6-linux-x64/5.2/python/bin/python3.13
LD_LIBRARY_PATH=syslib/usr/lib/x86_64-linux-gnu $B - out/product/$sub <<'P'
import sys, glob, os, OpenImageIO as o
d = sys.argv[1]; os.makedirs(d + '/jpg', exist_ok=True)
for f in glob.glob(d + '/*.png'):
    g = d + '/jpg/' + os.path.basename(f)[:-4] + '.jpg'
    if os.path.exists(g) and os.path.getmtime(g) > os.path.getmtime(f): continue
    b = o.ImageBuf(f)
    if b.spec().nchannels == 4:                  # cut-out: crop to what is not transparent (with its shadow), 8-bit PNG, crop box beside it
        import numpy as np, json
        a = b.get_pixels(o.FLOAT)[:, :, 3]
        ys, xs = np.nonzero(a > 3 / 255)
        m = 24
        x0, y0 = max(0, xs.min() - m), max(0, ys.min() - m)
        x1, y1 = min(a.shape[1], xs.max() + m + 1), min(a.shape[0], ys.max() + m + 1)
        c = o.ImageBufAlgo.cut(b, o.ROI(int(x0), int(x1), int(y0), int(y1)))
        c.write(d + '/jpg/' + os.path.basename(f)[:-4] + '.png', 'uint8')
        json.dump({'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0), 'W': a.shape[1], 'H': a.shape[0]}, open(d + '/jpg/' + os.path.basename(f)[:-4] + '.crop.json', 'w'))
        open(g, 'w').close()
        continue
    b = o.ImageBufAlgo.channels(b, (0, 1, 2)); b.specmod().attribute('Compression', 'jpeg:95'); b.write(g)
P
