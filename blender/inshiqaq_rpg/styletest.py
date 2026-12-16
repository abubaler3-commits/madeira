# blender -b --python styletest.py -- OUTDIR : three verse vignettes in the toon RPG style
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K
out = sys.argv[sys.argv.index('--') + 1]
sc = K.setup(((0.98, 0.8, 0.6), (0.6, 0.75, 0.95), (0.2, 0.36, 0.7))); M = K.mats()

# ---- A  v1: the sky splits above a high stone plateau
top, rk = K.island('isA', (0, 0, 0), 5.0, M['dry'], M['cliff'], seed=1, bumps=0.4)
for i in range(7): K.rock('rA%d' % i, (3.2 * math.cos(i * 0.9), 3.2 * math.sin(i * 0.9) + 0.4, K.ground_z(top, 3.2 * math.cos(i * 0.9), 3.2 * math.sin(i * 0.9) + 0.4)), 0.35 + 0.2 * K.h(i), i)
# cloud ceiling, parted along a jagged seam of light
import numpy as np
for i in range(90):
    x = -14 + 28 * K.h(i, 1); y = -4 + 30 * K.h(i, 2); seam = 1.6 * math.sin(y * 0.35) + 0.8 * math.sin(y * 1.3)
    if abs(x - seam) < 1.2: x += 1.4 * (1 if x > seam else -1)
    K.ball('cA%d' % i, (x, y, 11 + 0.6 * K.h(i, 3)), 1.3 + 1.2 * K.h(i, 4), M['cloud'], 3, 0.0, (1.3, 1.0, 0.45))
pts = [(1.6 * math.sin(y * 0.35) + 0.8 * math.sin(y * 1.3), y, 11.6) for y in np.linspace(-4, 26, 60)]
cu = bpy.data.curves.new('seam', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.12
sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
for p, c in zip(sp.points, pts): p.co = (*c, 1)
so = bpy.data.objects.new('seam', cu); K.link(so); cu.materials.append(K.glow('seamg', (1.0, 0.85, 0.5), 60.0))
bpy.context.view_layer.update()

# ---- B  v4: the earth throws out what was in it; graves stand open and empty
top, rk = K.island('isB', (40, 0, 0), 4.5, M['grass'], M['cliff'], seed=4, bumps=0.3)
for i in range(9):
    gx = 40 - 2.2 + 1.5 * (i % 3); gy = -1.6 + 1.5 * (i // 3); gz = K.ground_z(top, gx, gy)
    # opened pit, soil heaped to the side, headstone tilted
    K.box('pit%d' % i, (gx, gy, gz - 0.02), (0.5, 1.0, 0.08), K.toon('pit', (0.1, 0.07, 0.06), (0.04, 0.03, 0.03)), w=0.015)
    K.ball('heap%d' % i, (gx + 0.42, gy + 0.1, gz + 0.04), 0.3, M['soil'], 1, 0.015, (0.8, 1.4, 0.45))
    K.box('stone%d' % i, (gx - 0.05, gy + 0.62, gz + 0.25), (0.42, 0.1, 0.55), M['stone'], rot=(0.25 * (K.h(i) - 0.5), 0.3 * (K.h(i, 9) - 0.5), 0), bevel=0.04)
K.scatter('scB', top, (40, 0), 4.2, 140, 4, lambda x, y: abs(x - 40) < 2.7 and abs(y + 0.1) < 2.4)
for i in range(5): K.tree('tB%d' % i, (40 + 3.3 * math.cos(i * 1.3 + 2), 3.3 * math.sin(i * 1.3 + 2), K.ground_z(top, 40 + 3.3 * math.cos(i * 1.3 + 2), 3.3 * math.sin(i * 1.3 + 2))), 0.9, seed=i, kind='pine' if i % 2 else 'round')

# ---- C  v19: stage after stage; terraces alternate hardship (dry) and ease (green), a tree from sprout to old age
for i in range(4):
    r = 3.6 - 0.8 * i; z = 0.55 * i
    K.cyl('ter%d' % i, (80, 0, z), r, 0.55, M['grass'] if i % 2 == 0 else M['dry'], 18, 0.025)
    a = -0.6; x = 80 + (r - 0.45) * math.cos(a); y = (r - 0.45) * math.sin(a); zt = z + 0.275
    if i == 0: K.ball('sprout', (x, y, zt + 0.08), 0.1, M['leaf'], 1, 0.01)
    elif i == 1: K.tree('t19a', (x, y, zt), 0.45, seed=1)
    elif i == 2:
        K.tree('t19b', (x, y, zt), 0.85, seed=2)
        for j in range(6): K.ball('fr%d' % j, (x + 0.3 * math.cos(j), y + 0.3 * math.sin(j), zt + 0.85 + 0.15 * K.h(j)), 0.06, K.toon('fruit', (0.9, 0.35, 0.15)), 1, 0.008)
    else:
        K.cyl('old', (x, y, zt + 0.4), 0.09, 0.8, M['bark'], 6, 0.015, r2=0.04)
        for j in range(3): K.cyl('br%d' % j, (x + 0.12 * math.cos(j * 2), y + 0.12 * math.sin(j * 2), zt + 0.75), 0.025, 0.45, M['bark'], 5, 0.01, rot=(0.6 * math.sin(j * 2), 0.6 * math.cos(j * 2), 0))
    # steps to the next terrace
    for s in range(3): K.box('st%d_%d' % (i, s), (80 + (r - 0.15 - 0.12 * s) * math.cos(0.9), (r - 0.15 - 0.12 * s) * math.sin(0.9), z + 0.3 + 0.18 * s), (0.5, 0.25, 0.08), M['stone'], rot=(0, 0, 0.9), w=0.01)
K.cyl('terbase', (80, 0, -1.2), 3.9, 2.4, M['cliff'], 18, 0.03, r2=1.0)

for nm, pos, tgt, lens, py in (('A', (2.0, -6, 1.2), (0.5, 6, 11), 20, 0), ('B', (44.5, -6.5, 3.8), (40, 0, 0.2), 32, 180), ('C', (86, -6.5, 4.2), (80, 0, 1.2), 30, 160)):
    K.look(pos, tgt, lens, py); sc.render.filepath = os.path.join(out, 'style_%s.png' % nm); bpy.ops.render.render(write_still=True)
