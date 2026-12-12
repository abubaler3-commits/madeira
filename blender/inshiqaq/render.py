# blender -b --python render.py -- stills 7.0,8.8 OUTDIR [scale]
# blender -b --python render.py -- frames FROM TO FPS OUTDIR [scale]
import bpy, sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as V, story as S
a = sys.argv[sys.argv.index('--') + 1:]
V.build()
sc = bpy.context.scene
def res(k): sc.render.resolution_x = int(1080 * k); sc.render.resolution_y = int(1920 * k)
if a[0] == 'stills':
    ts = [float(x) for x in a[1].split(',')]; out = a[2]
    if len(a) > 3: res(float(a[3]))
    os.makedirs(out, exist_ok=True)
    for t in ts:
        t0 = time.time(); S.update(t); sc.render.filepath = os.path.join(out, 'f_%06.2f.png' % t); bpy.ops.render.render(write_still=True)
        print('STILL', t, round(time.time() - t0, 1), flush=True)
else:
    f0, f1, fps, out = float(a[1]), float(a[2]), float(a[3]), a[4]
    if len(a) > 5: res(float(a[5]))
    os.makedirs(out, exist_ok=True)
    for n in range(round(f0 * fps), round(f1 * fps)):
        p = os.path.join(out, '%05d.png' % n)
        if os.path.exists(p): continue
        t0 = time.time(); S.update(n / fps); sc.render.filepath = p; bpy.ops.render.render(write_still=True)
        print('FRAME', n, round(time.time() - t0, 1), flush=True)
