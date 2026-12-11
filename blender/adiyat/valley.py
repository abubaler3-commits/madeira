import os
# al-ʿĀdiyāt, concept 5: one story in one place, rendered in Blender (Eevee).
# A desert valley from first light into the morning: horses run down it, over a flint ridge and into a camp of low
# tents; then the empty camp, the hoard, the graveyard at the valley's edge, the wind that lays everything open,
# and a last rise over the whole valley. No people. Horses only in verses 1-5.
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix

HERE = '/tmp/claude-0/s/596756714111/scratchpad/bl/'
ALB = '/home/user/madeira/data/horse/albedo.jpg'
NRM = '/home/user/madeira/data/horse/normal.jpg'

# ---------------------------------------------------------------- deterministic noise and the terrain height
def _h(ix, iy, s=0):
    n = (ix * 374761393 + iy * 668265263 + s * 2147483647) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0
def vnoise(x, y, s=0):
    x = np.asarray(x, float); y = np.asarray(y, float)
    ix = np.floor(x).astype(np.int64); iy = np.floor(y).astype(np.int64)
    fx = x - ix; fy = y - iy; ux = fx * fx * (3 - 2 * fx); uy = fy * fy * (3 - 2 * fy)
    a = _h(ix, iy, s); b = _h(ix + 1, iy, s); c = _h(ix, iy + 1, s); d = _h(ix + 1, iy + 1, s)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
def fbm(x, y, o=4, s=0):
    v = 0.0; a = 0.5; f = 1.0
    for i in range(o): v = v + a * vnoise(x * f, y * f, s + i); a *= 0.5; f *= 2.03
    return v

RIDGE_Y = 112.0; CAMP = (0.0, 152.0); GRAVES = (62.0, 186.0)
def H(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    h = 0.0011 * x * x                                     # the valley walls
    h = h + 2.2 * (fbm(x * 0.02, y * 0.02, 4, 1) - 0.5)   # long swells
    h = h + 0.5 * (fbm(x * 0.09, y * 0.07, 3, 2) - 0.5)
    h = h + 5.0 * np.exp(-((y - RIDGE_Y) / 9.0) ** 2) * (1.0 + 0.25 * (fbm(x * 0.05, y * 0.05, 3, 3) - 0.5))   # the flint ridge
    cd = np.hypot(x - CAMP[0], (y - CAMP[1]) * 0.8)
    h = h - 1.2 * np.exp(-(cd / 30.0) ** 2)               # the camp lies in a shallow hollow
    gd = np.hypot(x - GRAVES[0], y - GRAVES[1])
    h = h + 1.0 * np.exp(-(gd / 18.0) ** 2)               # the graveyard on a low rise
    return h
def flint(x, y):  # 0..1, the stony band over the ridge
    return np.clip(1.0 - np.abs(np.asarray(y, float) - (RIDGE_Y - 4.0)) / 16.0, 0.0, 1.0) ** 0.6

# ---------------------------------------------------------------- helpers
def mat_principled(name, col, rough=0.8, metal=0.0, emis=None, es=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emis: b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = es
    return m
def mat_rough(name, c0, c1, rough=0.85, scale=18.0, bump=0.35):
    m = mat_principled(name, c0, rough); nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8.0
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*c0, 1); rp.color_ramp.elements[1].color = (*c1, 1)
    nt.links.new(nz.outputs['Fac'], rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.02
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def lathe(name, prof, mat, loc, seg=64):
    # a surface of revolution from (radius, height) pairs, bottom to top: thrown pottery
    verts = []; faces = []; n = len(prof)
    for j, (r, z) in enumerate(prof):
        for i in range(seg):
            a = i / seg * 2 * math.pi; w = 1.0 + 0.012 * math.sin(3 * a + j)
            verts.append((r * w * math.cos(a), r * w * math.sin(a), z))
    for j in range(n - 1):
        for i in range(seg):
            a = j * seg + i; b = j * seg + (i + 1) % seg; faces.append((a, b, b + seg, a + seg))
    verts.append((0, 0, prof[0][1])); c = len(verts) - 1
    for i in range(seg): faces.append((c, (i + 1) % seg, i))
    o = mesh_obj(name, verts, faces, mat); o.location = loc
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    return o
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh_obj(name, verts, faces, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); link(o)
    if mat: me.materials.append(mat)
    return o

# ---------------------------------------------------------------- build
def build():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene
    # terrain: a grid over the valley, finer in the middle
    xs = np.concatenate([np.linspace(-170, -40, 66)[:-1], np.linspace(-40, 40, 161)[:-1], np.linspace(40, 170, 66)])
    ys = np.concatenate([np.linspace(-120, 60, 91)[:-1], np.linspace(60, 210, 301)[:-1], np.linspace(210, 400, 64)])
    X, Y = np.meshgrid(xs, ys); Z = H(X, Y)
    nx = len(xs); ny = len(ys)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    i = np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]
    Fq = np.stack([i, i + 1, i + nx + 1, i + nx], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('terrain'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel().astype(np.float32))
    me.loops.add(Fq.size); me.loops.foreach_set('vertex_index', Fq.ravel().astype(np.int32))
    me.polygons.add(len(Fq)); me.polygons.foreach_set('loop_start', (np.arange(len(Fq)) * 4).astype(np.int32)); me.polygons.foreach_set('loop_total', np.full(len(Fq), 4, np.int32))
    me.update(); me.validate(); me.shade_smooth()
    fl = flint(X, Y).ravel().astype(np.float32)
    at = me.attributes.new('flint', 'FLOAT', 'POINT'); at.data.foreach_set('value', fl)
    ter = bpy.data.objects.new('terrain', me); link(ter)
    ter.data.materials.append(sand_material())
    rocks(sc)
    camp()
    graves()
    horses()
    effects()
    sky_and_light(sc)
    camera(sc)
    render_settings(sc)

def sand_material():
    m = bpy.data.materials.new('sand'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Lk = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.92
    tc = N.new('ShaderNodeTexCoord')
    # colour: warm sand with long soft variation; flint band greyer and darker
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.03; n1.inputs['Detail'].default_value = 4
    Lk.new(tc.outputs['Object'], n1.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.5, 0.32, 0.18, 1); ramp.color_ramp.elements[1].color = (0.68, 0.46, 0.28, 1)
    Lk.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    att = N.new('ShaderNodeAttribute'); att.attribute_name = 'flint'
    stone = N.new('ShaderNodeTexVoronoi'); stone.inputs['Scale'].default_value = 3.0
    Lk.new(tc.outputs['Object'], stone.inputs['Vector'])
    sr = N.new('ShaderNodeValToRGB'); sr.color_ramp.elements[0].color = (0.18, 0.16, 0.14, 1); sr.color_ramp.elements[1].color = (0.45, 0.4, 0.34, 1)
    Lk.new(stone.outputs['Distance'], sr.inputs['Fac'])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    Lk.new(att.outputs['Fac'], mix.inputs['Factor']); Lk.new(ramp.outputs['Color'], mix.inputs[6]); Lk.new(sr.outputs['Color'], mix.inputs[7])
    Lk.new(mix.outputs[2], b.inputs['Base Color'])
    # ripples: a wave texture bent by noise, plus grain; and the hoofprints image near the camp
    w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 1.6; w.inputs['Distortion'].default_value = 6.0; w.inputs['Detail'].default_value = 2.0; w.bands_direction = 'Y'
    Lk.new(tc.outputs['Object'], w.inputs['Vector'])
    gr = N.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 180.0
    Lk.new(tc.outputs['Object'], gr.inputs['Vector'])
    add = N.new('ShaderNodeMath'); add.operation = 'ADD'
    mw = N.new('ShaderNodeMath'); mw.operation = 'MULTIPLY'; mw.inputs[1].default_value = 1.0
    Lk.new(att.outputs['Fac'], mw.inputs[0])
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; Lk.new(att.outputs['Fac'], inv.inputs[1])
    rip = N.new('ShaderNodeMath'); rip.operation = 'MULTIPLY'; Lk.new(w.outputs['Fac'], rip.inputs[0]); Lk.new(inv.outputs[0], rip.inputs[1])
    Lk.new(rip.outputs[0], add.inputs[0])
    g2 = N.new('ShaderNodeMath'); g2.operation = 'MULTIPLY'; g2.inputs[1].default_value = 0.3; Lk.new(gr.outputs['Fac'], g2.inputs[0]); Lk.new(g2.outputs[0], add.inputs[1])
    # stones: bump from voronoi on the flint band
    sb = N.new('ShaderNodeMath'); sb.operation = 'MULTIPLY'; Lk.new(stone.outputs['Distance'], sb.inputs[0]); Lk.new(att.outputs['Fac'], sb.inputs[1])
    add2 = N.new('ShaderNodeMath'); add2.operation = 'SUBTRACT'; Lk.new(add.outputs[0], add2.inputs[0]); Lk.new(sb.outputs[0], add2.inputs[1])
    # hoofprints: a height image over the camp, mapped by object x, y
    img = prints_image()
    mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-PR_X0 / PR_W, -PR_Y0 / PR_W, 0); mp.inputs['Scale'].default_value = (1 / PR_W, 1 / PR_W, 1)
    Lk.new(tc.outputs['Object'], mp.inputs['Vector'])
    ti = N.new('ShaderNodeTexImage'); ti.image = img; ti.extension = 'CLIP'; ti.interpolation = 'Linear'; img.colorspace_settings.name = 'Non-Color'
    Lk.new(mp.outputs['Vector'], ti.inputs['Vector'])
    pm = N.new('ShaderNodeMath'); pm.operation = 'MULTIPLY'; pm.inputs[1].default_value = 4.0; Lk.new(ti.outputs['Color'], pm.inputs[0])
    add3 = N.new('ShaderNodeMath'); add3.operation = 'SUBTRACT'; Lk.new(add2.outputs[0], add3.inputs[0]); Lk.new(pm.outputs[0], add3.inputs[1])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.05
    Lk.new(add3.outputs[0], bump.inputs['Height']); Lk.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m

# hoofprints of the herd through the camp (the trail that stays): a 2048 height image over x -32..32, y 118..182
PR_X0, PR_Y0, PR_W = -32.0, 118.0, 64.0
def prints_image():
    R = 2048; img = np.zeros((R, R), np.float32)
    yy, xx = np.mgrid[0:24, 0:24]
    for hx in HERD_X:
        for k in range(160):
            y = 120.0 + k * 0.38 + (k % 4) * 0.05
            for side in (-0.22, 0.22):
                x = hx + side + 0.06 * math.sin(k * 1.7) + 0.4 * math.sin(y * 0.09 + hx)
                px = (x - PR_X0) / PR_W * R; py = (y - PR_Y0) / PR_W * R
                ix, iy = int(px) - 12, int(py) - 12
                if 0 <= ix < R - 24 and 0 <= iy < R - 24:
                    d = np.hypot((xx - 12) / 4.2, (yy - 12) / 5.2)
                    cup = np.clip(1 - d, 0, 1) ** 0.7 - 0.25 * np.exp(-((d - 1.15) / 0.18) ** 2)
                    img[iy:iy + 24, ix:ix + 24] = np.maximum(img[iy:iy + 24, ix:ix + 24], cup)
    im = bpy.data.images.new('prints', R, R, alpha=False, float_buffer=True)
    rgba = np.repeat(img.ravel()[:, None], 4, 1); rgba[:, 3] = 1
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    return im

def rocks(sc):
    rng = np.random.default_rng(7)
    mat = mat_principled('flint', (0.2, 0.18, 0.16), 0.55)
    protos = []
    for k in range(5):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
        for v in bm.verts:
            p = v.co; s = 1.0 + 0.35 * (vnoise(p.x * 2 + k * 5, p.y * 2 + p.z * 1.3, k) - 0.5) + 0.15 * (vnoise(p.x * 6, p.z * 6 + k, k + 9) - 0.5)
            v.co = Vector((p.x * s * (1.0 + 0.4 * rng.random()), p.y * s, p.z * s * 0.55))
        me = bpy.data.meshes.new('rock%d' % k); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(mat); protos.append(me)
    for i in range(900):
        x = rng.uniform(-35, 35); y = rng.uniform(RIDGE_Y - 22, RIDGE_Y + 8)
        if rng.random() > float(flint(x, y)): continue
        s = rng.uniform(0.06, 0.32) * (1.0 + 2.5 * (rng.random() > 0.93))
        o = bpy.data.objects.new('rk', protos[i % 5]); link(o)
        o.location = (x, y, float(H(x, y)) - s * 0.15); o.scale = (s, s, s); o.rotation_euler = (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(0, 6.28))

# ---------------------------------------------------------------- the camp: low tents of dark woven hair, sagging between poles
TENTS = [((-9.0, 150.0), 0.2, (9.0, 5.0)), ((6.0, 146.0), -0.15, (8.0, 4.5)), ((14.0, 158.0), 0.5, (7.0, 4.0)), ((-3.0, 163.0), -0.4, (9.5, 5.0)), ((-18.0, 160.0), 0.1, (6.5, 4.0))]
GIFTS = (TENTS[0][0][0] + 0.3, TENTS[0][0][1] - 3.6)   # laid out on a mat at the open front of the first tent, in the light
HOARD = (TENTS[1][0][0] - 0.4, TENTS[1][0][1] - 3.8)   # the jar on its rug in front of the second tent
def tent_mesh(name, L, W, seed):
    nx, ny = 44, 26; verts = []; faces = []
    poles = [(-L * 0.33, 0.0, 2.0), (0.0, 0.0, 2.15), (L * 0.33, 0.0, 2.0)]
    for j in range(ny):
        for i in range(nx):
            u = i / (nx - 1) - 0.5; v = j / (ny - 1) - 0.5; x = u * L; y = v * W
            top = 0.0
            for px, py, ph in poles: top = max(top, ph - 0.9 * math.hypot((x - px) * 0.5, (y - py)) ** 1.25)
            edge = max(abs(u) * 2, abs(v) * 2)
            z = max(top, 0.0) * (1.0 - edge ** 6) + 0.05 * math.sin(x * 2.3 + seed) * math.sin(y * 3.1)
            # the side walls hang to the ground
            if v > 0.42: z = min(z, (0.5 - v) / 0.08 * 1.3)          # only the back wall hangs down; the front stands open
            if v < -0.4: z = max(z, 1.05 + 0.28 * abs(math.cos(u * 3 * math.pi)) - 0.35 * abs(u) + 0.04 * math.sin(u * 23 + seed))
            verts.append((x, y, max(z, 0.02)))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i; faces.append((a, a + 1, a + nx + 1, a + nx))
    return verts, faces
def camp():
    cloth = bpy.data.materials.new('goathair'); cloth.use_nodes = True; nt = cloth.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.075, 0.055, 0.042, 1); b.inputs['Roughness'].default_value = 0.95
    b.inputs['Sheen Weight'].default_value = 0.25; b.inputs['Sheen Tint'].default_value = (0.5, 0.42, 0.35, 1)
    tc = nt.nodes.new('ShaderNodeTexCoord'); wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 40; wv.bands_direction = 'X'
    nt.links.new(tc.outputs['UV'] if False else tc.outputs['Object'], wv.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; nt.links.new(wv.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    for k, ((x, y), rot, (L, W)) in enumerate(TENTS):
        v, f = tent_mesh('tent%d' % k, L, W, k)
        o = mesh_obj('tent%d' % k, v, f, cloth); o.location = (x, y, float(H(x, y)) - 0.05); o.rotation_euler = (0, 0, rot)
        o['rest'] = [c for p in v for c in p]
        # a stripe of woven red and white along the front, as on real tents
        o.modifiers.new('sub', 'SUBSURF').levels = 1
    # the things inside the first tent: a water skin, a bowl of dates, flat bread, an oil lamp (verse 6)
    tx, ty = GIFTS; gz = float(H(tx, ty))
    leather = mat_principled('leather', (0.28, 0.16, 0.08), 0.6); clay = mat_rough('clay', (0.42, 0.22, 0.12), (0.62, 0.38, 0.22), 0.85, 22.0, 0.5)
    date = mat_principled('dates', (0.18, 0.06, 0.02), 0.35); bread = mat_principled('bread', (0.72, 0.52, 0.3), 0.85)
    def ell(name, loc, r, mat, seg=32):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1.0, location=loc)
        o = bpy.context.object; o.name = name; o.scale = r; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
    ell('skin', (tx - 1.2, ty + 0.6, gz + 0.22), (0.38, 0.24, 0.22), leather)
    lathe('bowl', [(0.12, 0.0), (0.2, 0.02), (0.25, 0.06), (0.275, 0.11), (0.285, 0.12), (0.265, 0.12), (0.24, 0.07), (0.17, 0.035), (0.0, 0.03)], clay, (tx - 0.2, ty + 0.9, gz))
    rng = np.random.default_rng(3)
    for i in range(26):
        a = rng.uniform(0, 6.28); r = rng.uniform(0, 0.18)
        o = ell('date', (tx - 0.2 + r * math.cos(a), ty + 0.9 + r * math.sin(a), gz + 0.12 + rng.uniform(0, 0.05)), (0.035, 0.018, 0.018), date, 12); o.rotation_euler = (0, 0, a)
    for i in range(3):
        ell('bread', (tx + 0.6 + i * 0.05, ty + 1.0 - i * 0.04, gz + 0.03 + i * 0.012), (0.22, 0.22, 0.012), bread, 24)
    lamp = ell('lamp', (tx + 1.3, ty + 0.5, gz + 0.06), (0.13, 0.08, 0.05), clay, 24)
    # the hoard (verse 8): a clay jar of gold coins in the second tent, coins spilling on a rug
    jx, jy = HOARD; jz = float(H(jx, jy))
    # a wide-shouldered storage jar with a rolled lip, open at the mouth
    lathe('jar', [(0.0, 0.0), (0.14, 0.0), (0.24, 0.06), (0.31, 0.18), (0.34, 0.32), (0.32, 0.46), (0.25, 0.56), (0.2, 0.6), (0.205, 0.64), (0.235, 0.665), (0.22, 0.69), (0.19, 0.67), (0.18, 0.62), (0.15, 0.58)], clay, (jx + 0.4, jy + 0.3, jz - 0.02))
    gold = mat_principled('gold', (1.0, 0.56, 0.12), 0.38, 1.0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.016, depth=0.003); coin = bpy.context.object.data; coin.materials.append(gold); bpy.data.objects.remove(bpy.context.object)
    rng = np.random.default_rng(11); COINS.clear()
    for i in range(700):
        if i < 180:  # heaped in the mouth of the jar
            a = rng.uniform(0, 6.28); r = 0.19 * math.sqrt(rng.uniform(0, 1)); p = (jx + 0.4 + r * math.cos(a), jy + 0.3 + r * math.sin(a), jz + 0.6 + (0.2 - r) * 0.45 + rng.uniform(0, 0.04))
        else:        # spilled out over the rug toward the front
            a = rng.uniform(-1.2, 1.2) - 1.57; r = abs(rng.normal(0, 0.45)) + 0.25; p = (jx + 0.4 + r * math.cos(a) * 1.2, jy + 0.3 + r * math.sin(a), jz + 0.02 + rng.uniform(0, 0.03))
        o = bpy.data.objects.new('coin', coin); link(o); o.location = p; o.rotation_euler = (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(0, 6.28))
        COINS.append((o, p))
    rug = mat_principled('rug', (0.42, 0.08, 0.06), 0.9)
    rv = []; rf = []; NR, NA = 14, 72
    for i in range(NR + 1):
        for j in range(NA):
            a = j / NA * 2 * math.pi; e = 1.0 + 0.08 * math.sin(3 * a + 0.7) + 0.05 * math.sin(7 * a + 2.0)
            rr = i / NR * e; px = jx + 0.2 + 0.85 * rr * math.cos(a); py = jy - 0.1 + 0.62 * rr * math.sin(a)
            fold = 0.025 * max(0.0, math.sin(px * 7.0 + py * 3.0)) ** 2 * (i / NR)
            rv.append((px, py, float(H(px, py)) + 0.012 + fold))
    for i in range(NR):
        for j in range(NA):
            p0 = i * NA + j; p1 = i * NA + (j + 1) % NA; rf.append((p0, p1, p1 + NA, p0 + NA))
    mesh_obj('rug', rv, rf, rug)
COINS = []

# ---------------------------------------------------------------- the graveyard: low mounds of earth with plain upright stones
GRV = []
def graves():
    earth = mat_rough('earth', (0.28, 0.18, 0.11), (0.46, 0.32, 0.2), 0.98, 9.0, 0.8); stone = mat_rough('gstone', (0.3, 0.27, 0.23), (0.52, 0.47, 0.4), 0.85, 6.0, 1.0)
    tex = bpy.data.textures.new('clod', 'CLOUDS'); tex.noise_scale = 0.35; tex.noise_depth = 3
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0); peb = bpy.context.object.data; peb.materials.append(stone); bpy.data.objects.remove(bpy.context.object)
    rng = np.random.default_rng(5); GRV.clear()
    k = 0
    pts = []
    while len(pts) < 24:   # loosely scattered over the rise, each its own way round, as old desert graves lie
        x = GRAVES[0] + rng.normal(0, 6.5); y = GRAVES[1] + rng.normal(0, 5.0)
        if all((x - px) ** 2 + (y - py) ** 2 > 2.6 ** 2 for px, py in pts): pts.append((x, y))
    pts.sort(key=lambda p: p[0])
    for x, y in pts:
        if True:
            z = float(H(x, y)); rot = 0.15 + rng.normal(0, 0.35)
            sx, sy = 0.45 + 0.2 * rng.random(), 0.85 + 0.35 * rng.random()
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(x, y, z - 0.05))
            m = bpy.context.object; m.scale = (sx, sy, 0.26); m.rotation_euler = (0, 0, rot); m.data.materials.append(earth); bpy.ops.object.shade_smooth()
            dm = m.modifiers.new('clods', 'DISPLACE'); dm.texture = tex; dm.strength = 0.22; dm.mid_level = 0.5; dm.texture_coords = 'GLOBAL'
            # a ring of rough field stones laid round the mound
            for q in range(14):
                a = q / 14 * 2 * math.pi + rng.normal(0, 0.12); ex, ey = (sx + 0.15) * math.cos(a), (sy + 0.15) * math.sin(a)
                px = x + ex * math.cos(rot) - ey * math.sin(rot); py = y + ex * math.sin(rot) + ey * math.cos(rot)
                po = bpy.data.objects.new('peb', peb); link(po); po.location = (px, py, float(H(px, py)) + 0.02)
                sz = 0.09 + 0.07 * rng.random(); po.scale = (sz * 1.3, sz, sz * 0.7); po.rotation_euler = (rng.uniform(0, 3), rng.uniform(0, 3), rng.uniform(0, 3))
            hx = x - math.sin(rot) * (sy + 0.05); hy = y + math.cos(rot) * (sy + 0.05)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(hx, hy, float(H(hx, hy)) + 0.2))
            s = bpy.context.object; s.scale = (0.17 + 0.06 * rng.random(), 0.09, 0.3 + 0.12 * rng.random()); s.rotation_euler = (rng.normal(0, 0.12), rng.normal(0, 0.12), rot + rng.normal(0, 0.2))
            sd = s.modifiers.new('chip', 'DISPLACE'); sd.texture = tex; sd.strength = 0.12; sd.texture_coords = 'GLOBAL'; bpy.ops.object.shade_smooth()
            s.data.materials.append(stone)
            GRV.append((m, s, (x, y, z), rot, rng.uniform(0, 1)))
            k += 1

# ---------------------------------------------------------------- horses: 4 meshes driven by the baked 32-frame gallop
HD = None
HERD_X = [-1.6, 1.4, -0.2, 2.9]
HERD_Y = [0.0, -2.6, -5.0, -6.8]
def horses():
    global HD
    HD = np.load(HERE + 'horse_bl.npz')
    fr = HD['frames']; tr = HD['tris']; uv = HD['uv']
    m = bpy.data.materials.new('horse'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(ALB); nt.links.new(ti.outputs['Color'], b.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = bpy.data.images.load(NRM); tn.image.colorspace_settings.name = 'Non-Color'
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.42; b.inputs['Coat Weight'].default_value = 0.15
    for h in range(4):
        me = bpy.data.meshes.new('horse%d' % h); nv = fr.shape[1]
        me.vertices.add(nv); me.vertices.foreach_set('co', fr[0].ravel())
        me.loops.add(tr.size); me.loops.foreach_set('vertex_index', tr.ravel())
        me.polygons.add(len(tr)); me.polygons.foreach_set('loop_start', (np.arange(len(tr)) * 3).astype(np.int32)); me.polygons.foreach_set('loop_total', np.full(len(tr), 3, np.int32))
        me.update(); me.shade_smooth()
        uvl = me.uv_layers.new(name='UV'); uvl.data.foreach_set('uv', uv[tr.ravel()].ravel())
        me.materials.append(m)
        o = bpy.data.objects.new('horse%d' % h, me); link(o); o.hide_render = True

# ---------------------------------------------------------------- dust (volumes), sparks, debris
def vol_material(name, col, dens):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes
    N.remove(N['Principled BSDF']); out = N['Material Output']
    pv = N.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (*col, 1); pv.inputs['Anisotropy'].default_value = 0.45
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.name = 'map'
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.4; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = 0.6
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = 0.45; ramp.color_ramp.elements[1].position = 0.75
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    # fall off toward the top and the edges of the box (object coords -1..1)
    sep = N.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs['Vector'])
    gz = N.new('ShaderNodeMapRange'); gz.inputs['From Min'].default_value = 1.0; gz.inputs['From Max'].default_value = -0.9; nt.links.new(sep.outputs['Z'], gz.inputs['Value'])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    ge = N.new('ShaderNodeMapRange'); ge.inputs['From Min'].default_value = 1.0; ge.inputs['From Max'].default_value = 0.5; nt.links.new(ln.outputs['Value'], ge.inputs['Value'])
    m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; nt.links.new(ramp.outputs['Color'], m1.inputs[0]); nt.links.new(gz.outputs['Result'], m1.inputs[1])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; nt.links.new(m1.outputs[0], m2.inputs[0]); nt.links.new(ge.outputs['Result'], m2.inputs[1])
    m3 = N.new('ShaderNodeMath'); m3.operation = 'MULTIPLY'; m3.name = 'dens'; m3.inputs[1].default_value = dens; nt.links.new(m2.outputs[0], m3.inputs[0])
    nt.links.new(m3.outputs[0], pv.inputs['Density']); nt.links.new(pv.outputs[0], out.inputs['Volume'])
    return m
def effects():
    for name, col in (('dust', (0.85, 0.66, 0.46)), ('dust2', (0.8, 0.62, 0.45))):
        bpy.ops.mesh.primitive_cube_add(size=2.0); o = bpy.context.object; o.name = name; o.data.materials.append(vol_material(name, col, 0.0)); o.hide_render = True
    em = mat_principled('spark', (1, 0.6, 0.2), 0.5, 0, (1.0, 0.55, 0.18), 60.0)
    me = bpy.data.meshes.new('sparks'); o = bpy.data.objects.new('sparks', me); link(o); me.materials.append(em)
    deb = mat_principled('debris', (0.45, 0.33, 0.22), 0.95)
    me = bpy.data.meshes.new('debris'); o = bpy.data.objects.new('debris', me); link(o); me.materials.append(deb)

# ---------------------------------------------------------------- sky, light, camera, render
def sky_and_light(sc):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.name = 'sky'; sky.sky_type = next((x for x in ('NISHITA', 'MULTIPLE_SCATTERING', 'SINGLE_SCATTERING') if x in [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]), sky.sky_type); sky.sun_disc = True; sky.air_density = 1.2
    for a_, v_ in (('dust_density', 1.6), ('aerosol_density', 1.6)):
        if hasattr(sky, a_): setattr(sky, a_, v_)
    bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.3
    w.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    ld = bpy.data.lights.new('sun', 'SUN'); ld.angle = math.radians(0.8); o = bpy.data.objects.new('sun', ld); link(o)
def camera(sc):
    c = bpy.data.cameras.new('cam'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24.0; c.clip_start = 0.05; c.clip_end = 3000
    o = bpy.data.objects.new('cam', c); link(o); sc.camera = o
def render_settings(sc):
    if os.environ.get('ENGINE') == 'CYCLES':   # path traced: real bounce light and soft sky shadows, denoised
        sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = int(os.environ.get('SPP', '48'))
        cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02; cy.use_denoising = True
        try: cy.denoiser = 'OPENIMAGEDENOISE'
        except Exception as ex: print('DENOISER', ex)
        cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 3; cy.volume_bounces = 1; cy.caustics_reflective = False; cy.caustics_refractive = False
        cy.volume_step_rate = 4.0; cy.use_fast_gi = False
        sc.view_settings.view_transform = 'AgX'
        for lk in ('AgX - Punchy', 'Punchy', 'AgX - Medium High Contrast'):
            try: sc.view_settings.look = lk; break
            except Exception: pass
        print('LOOK', sc.view_settings.view_transform, sc.view_settings.look)
        sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.image_settings.file_format = 'PNG'
        return
    sc.render.engine = 'BLENDER_EEVEE'
    e = sc.eevee; e.taa_render_samples = 24; e.use_soft_shadows = True; e.use_bloom = True; e.bloom_intensity = 0.04; e.bloom_threshold = 1.2
    e.use_gtao = True; e.gtao_distance = 1.5; e.use_ssr = True; e.volumetric_tile_size = '4'; e.volumetric_samples = 48; e.volumetric_end = 250
    e.shadow_cascade_size = '4096'; e.use_shadow_high_bitdepth = True
    sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'High Contrast'
    sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'
