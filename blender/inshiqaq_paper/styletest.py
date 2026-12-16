# blender -b --python styletest.py -- OUTDIR : three verses as cut-paper shadow boxes
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paper as P
out = sys.argv[sys.argv.index('--') + 1]
CAM = ((0, -46, 8), 48)

def shoot(nm):
    sc = bpy.context.scene; c = sc.camera; c.location = CAM[0]; c.data.dof.focus_distance = CAM[1]
    sc.render.filepath = os.path.join(out, 'paper_%s.png' % nm); bpy.ops.render.render(write_still=True)

def stars(depth, n, zmin, col=(0.95, 0.8, 0.45), seed=0, glow=2.0):
    for i in range(n):
        x = -5 + 10 * P.h(i, seed); z = zmin + (17 - zmin) * P.h(i, seed, 2); r = 0.04 + 0.07 * P.h(i, seed, 3) ** 3
        P.layer('st%d_%d' % (seed, i), P.circle(x, z, r, 10), depth, col, glow, 0.0, 0.01, edge=False)

# ---------------------------------------------------------------- A  v1: the sky is torn open
sc = P.stage()
P.layer('gold', P.rect(-8, -2, 8, 20), 9.0, (1.0, 0.78, 0.42), 3.5, 0.0)
def tx(z): return 0.55 * math.sin(z * 0.9) + 0.3 * math.sin(z * 2.7 + 1) + 0.18 * (abs(((z * 1.7) % 2) - 1) * 2 - 1)
def gap(z): return 0.08 + 0.55 * max(z - 4, 0) / 13
zs = [3.0 + 15 * i / 80 for i in range(81)]
left = [(-8, 3.0), (-8, 18.5)] + [(tx(z) - gap(z), z) for z in reversed(zs)]
right = [(8, 3.0)] + [(tx(z) + gap(z), z) for z in zs] + [(8, 18.5)]
right = [right[0]] + right[1:]; right.reverse()
P.layer('skyL', left, 7.0, (0.1, 0.13, 0.3), 0.0, 0.05, seed=1)
P.layer('skyR', right, 7.0, (0.1, 0.13, 0.3), 0.0, 0.05, seed=2)
stars(6.95, 70, 7.0, seed=1)
P.point('beyond', (0.2, 8.6, 13.0), 1500, (1.0, 0.82, 0.55), 1.0)
for i, (d, base, amp, col) in enumerate(((5.2, 8.4, 0.5, (0.85, 0.82, 0.9)), (4.2, 7.4, 0.55, (0.62, 0.62, 0.78)))):
    P.layer('cloud%d' % i, P.ridge(lambda x, b=base, a=amp, s=i: b + a * abs(math.sin(x * 1.3 + s)) + 0.3 * math.sin(x * 3.1 + s), -6, 6, -1), d, col, 0.0, 0.04, seed=10 + i)
for i, (d, base, amp, f, col) in enumerate(((3.0, 5.6, 1.8, 0.55, (0.24, 0.3, 0.52)), (1.6, 4.0, 1.5, 0.8, (0.14, 0.18, 0.36)), (0.0, 2.2, 0.9, 1.2, (0.05, 0.06, 0.14)))):
    P.layer('mtn%d' % i, P.ridge(lambda x, b=base, a=amp, f=f, s=i: b + a * (1 - abs(math.sin(x * f + s * 1.7))) ** 1.6 + 0.15 * math.sin(x * 5 + s), -6, 6, -1), d, col, 0.0, 0.04, seed=20 + i)
shoot('A')

# ---------------------------------------------------------------- B  v4: the earth casts out what is in it; the graves stand open and empty
sc = P.stage((0.3, 0.2, 0.2))
P.layer('dawn', P.rect(-8, -2, 8, 20), 9.0, (0.98, 0.72, 0.5), 1.2, 0.0)
P.layer('sun', P.circle(1.2, 13.8, 1.2), 8.5, (1.0, 0.9, 0.7), 3.0, 0.02)
P.point('sunl', (1.2, 8.0, 13.8), 2500, (1.0, 0.8, 0.55), 1.0)
P.layer('hill0', P.ridge(lambda x: 12.4 + 0.6 * math.sin(x * 0.6 + 1) + 0.25 * math.sin(x * 2.3), -6, 6, -1), 6.0, (0.85, 0.55, 0.5), 0.0, 0.04, seed=30)
P.layer('hill1', P.ridge(lambda x: 11.4 + 0.6 * math.sin(x * 0.8 + 3) + 0.2 * math.sin(x * 3.1), -6, 6, -1), 4.0, (0.62, 0.36, 0.4), 0.0, 0.04, seed=31)
G = (-2.4, 0.2, 2.6); U = 6.6
def gz(x):
    z = U + 3.4 + 0.3 * math.sin(x * 0.9)
    for g in G:
        d = abs(x - g)
        if d < 0.5: z -= 0.7 * (1 - (d / 0.5) ** 2)
        elif d < 1.05: z += 0.45 * math.sin(math.pi * (d - 0.5) / 0.55)
    return z
P.layer('pits', P.ridge(lambda x: U + 2.9 + 0.3 * math.sin(x * 0.9), -6, 6, -1), 1.0, (0.1, 0.05, 0.05), 0.0, 0.03, seed=33)
P.layer('ground', P.ridge(gz, -6, 6, -1, 300), 0.0, (0.36, 0.21, 0.18), 0.0, 0.05, seed=32)
for i, g in enumerate(G):
    tilt = (0.4 if i % 2 else -0.35); hx = g + (1.05 if i % 2 else -1.05); base = U + 3.55
    pts = [(-0.3, 0), (0.3, 0), (0.3, 1.0)] + [(0.3 * math.cos(a * math.pi / 12), 1.0 + 0.3 * math.sin(a * math.pi / 12)) for a in range(1, 12)] + [(-0.3, 1.0)]
    pts = [(hx + px * math.cos(tilt) - pz * math.sin(tilt), base - 0.3 + px * math.sin(tilt) + pz * math.cos(tilt)) for px, pz in pts]
    P.layer('stone%d' % i, pts, -0.3, (0.9, 0.87, 0.82), 0.0, 0.02, seed=40 + i)
    for j in range(9):
        a = math.pi * (0.15 + 0.7 * P.h(i, j)); r = 0.5 + 1.3 * P.h(j, i, 2)
        P.layer('clod%d_%d' % (i, j), P.circle(g + 0.6 * r * math.cos(a) * (1 if j % 2 else -1), U + 3.3 + r * math.sin(a), 0.05 + 0.09 * P.h(i, j, 5), 12), -0.15, (0.42, 0.25, 0.2), 0.0, 0.02, seed=50 + j)
P.layer('mid', P.ridge(lambda x: U + 1.0 + 0.5 * math.sin(x * 0.8 + 1), -6, 6, -1), -0.8, (0.22, 0.12, 0.12), 0.0, 0.05, seed=35)
P.layer('fore', P.ridge(lambda x: 1.2 + 0.4 * math.sin(x * 1.4 + 2), -6, 6, -1), -1.2, (0.12, 0.07, 0.08), 0.0, 0.05, seed=34)
shoot('B')

# ---------------------------------------------------------------- C  v18: the moon when it is full
sc = P.stage((0.04, 0.05, 0.12))
P.layer('night', P.rect(-8, -2, 8, 20), 9.0, (0.07, 0.1, 0.24), 0.25, 0.0)
stars(8.9, 90, 6.0, (0.9, 0.92, 1.0), seed=3, glow=3.0)
P.layer('halo', P.circle(0.6, 12.6, 2.2), 8.0, (0.35, 0.4, 0.6), 0.6, 0.06, seed=60)
P.layer('moon', P.circle(0.6, 12.6, 1.6), 7.5, (1.0, 0.96, 0.84), 2.2, 0.03, seed=61)
P.point('moonl', (0.6, 6.5, 12.6), 1800, (0.8, 0.86, 1.0), 1.5)
for i, (d, base, col) in enumerate(((5.5, 8.2, (0.12, 0.2, 0.4)), (4.0, 7.4, (0.09, 0.16, 0.34)), (2.6, 6.6, (0.06, 0.12, 0.27)))):
    P.layer('sea%d' % i, P.ridge(lambda x, b=base, s=i: b + 0.12 * math.sin(x * 4 + s) + 0.06 * math.sin(x * 9 + 2 * s), -6, 6, -1), d, col, 0.0, 0.03, seed=70 + i)
    for j in range(5):   # the moon's path on the water: short silver strokes
        w = (0.45 - 0.06 * j + 0.12 * i) * (0.6 + 0.8 * P.h(i, j)); z = base - 0.2 - 0.16 * j - 0.05 * P.h(j, i); xo = 0.6 + 0.25 * (P.h(i, j, 3) - 0.5)
        P.layer('glint%d_%d' % (i, j), P.rect(xo - w, z, xo + w, z + 0.04), d - 0.04, (0.92, 0.94, 1.0), 1.5, 0.02, 0.01, seed=80 + j)
P.layer('dune0', P.ridge(lambda x: 5.4 + 0.9 * math.sin(x * 0.7 - 0.6) + 0.15 * math.sin(x * 3), -6, 6, -1), 1.2, (0.12, 0.1, 0.16), 0.0, 0.05, seed=90)
P.layer('dune1', P.ridge(lambda x: 3.6 + 0.7 * math.sin(x * 0.9 + 2.2), -6, 6, -1), -0.2, (0.05, 0.04, 0.07), 0.0, 0.05, seed=91)
shoot('C')
