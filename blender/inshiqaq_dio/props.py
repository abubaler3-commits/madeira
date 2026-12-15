# al-Inshiqaq "Dioramaet": the props for verses 6 and 8-24. Each is placed on the plinth and shown only in its verse.
import bpy, math, os, numpy as np
import set as S
from set import G, TOP, link, mesh_obj, mat_principled, mat_rough

P = {}      # name -> list of objects (shown per verse by story.py)
def grp(name, objs): P.setdefault(name, []).extend(objs); return objs
def cube(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc); o = bpy.context.object; o.name = name; o.scale = scale; o.rotation_euler = rot
    if bevel: o.modifiers.new('bv', 'BEVEL').width = bevel
    o.data.materials.append(mat); return o
def emis(name, col, s): return mat_principled(name, (0.05, 0.04, 0.03), 0.6, 0, col, s)

# ---------------------------------------------------------------- footprints: small pressed hollows, darker inside
def print_mesh():
    if 'printmesh' in bpy.data.meshes: return bpy.data.meshes['printmesh']
    u = np.linspace(-1.3, 1.3, 14); U, V = np.meshgrid(u, u); r = np.hypot(U / 1.0, V / 1.0)
    Z = -0.0012 * np.clip(1 - r ** 2, 0, 1) ** 0.6 + 0.0004 * np.exp(-((r - 1.1) / 0.18) ** 2)
    n = len(u); idx = np.arange(n - 1)[:, None] * n + np.arange(n - 1)[None, :]
    F = np.stack([idx, idx + 1, idx + n + 1, idx + n], -1).reshape(-1, 4)
    Vv = np.stack([(U * 0.0045).ravel(), (V * 0.0085).ravel(), Z.ravel()], 1)
    o = mesh_obj('printproto', Vv, F, mat_rough('printm', (0.2, 0.13, 0.08), (0.3, 0.2, 0.12), 0.95, 300.0, 0.3))
    me = o.data; bpy.data.objects.remove(o); return me
def trail(name, pts):
    # pts: list of (x, y, heading); every print is its own object so it can appear, fade and return
    me = print_mesh(); out = []
    for i, (x, y, h) in enumerate(pts):
        o = bpy.data.objects.new('%s%03d' % (name, i), me); link(o)
        o.location = G(x, y, 0.0003); o.rotation_euler = (0, 0, h); out.append(o)
    return grp(name, out)
def path_pts(p0, p1, n, wob=0.03, step_side=0.007):
    out = []
    for i in range(n):
        a = i / (n - 1); x = p0[0] + (p1[0] - p0[0]) * a; y = p0[1] + (p1[1] - p0[1]) * a
        h = math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - math.pi / 2
        x += wob * math.sin(a * 5.0); s = step_side if i % 2 else -step_side
        out.append((x + s * math.cos(h), y + s * math.sin(h), h))
    return out

# ---------------------------------------------------------------- a small mud-brick house with a door that opens
def house(name, loc, rot, size=(0.12, 0.09, 0.07), lit=True, wall=(0.42, 0.3, 0.19)):
    W, D, H = size
    mw = mat_rough(name + '_wall', wall, tuple(c * 1.25 for c in wall), 0.95, 160.0, 0.6)
    root = bpy.data.objects.new(name, None); link(root); root.location = loc; root.rotation_euler = (0, 0, rot)
    parts = []
    t = 0.006
    for nm, l, s in (('back', (0, D / 2, H / 2), (W, t, H)), ('left', (-W / 2, 0, H / 2), (t, D, H)), ('right', (W / 2, 0, H / 2), (t, D, H)),
                     ('roof', (0, 0, H + 0.004), (W + 0.012, D + 0.012, 0.008)),
                     ('frontL', (-W * 0.31, -D / 2, H / 2), (W * 0.38, t, H)), ('frontR', (W * 0.31, -D / 2, H / 2), (W * 0.38, t, H)),
                     ('lintel', (0, -D / 2, H * 0.86), (W * 0.24, t, H * 0.28))):
        o = cube(name + '_' + nm, l, s, mw, bevel=0.0012); o.parent = root; parts.append(o)
    # windows: small openings filled with a warm glow
    glow = emis(name + '_glow', (1.0, 0.62, 0.3), 12.0 if lit else 0.0)
    for sx in (-1, 1):
        o = cube(name + '_win%d' % sx, (W / 2 * sx + 0.0035 * sx, 0, H * 0.6), (0.002, 0.018, 0.016), glow); o.parent = root; parts.append(o)
    inside = cube(name + '_in', (0, 0, H / 2), (W - 0.014, D - 0.014, H - 0.01), glow); inside.parent = root; parts.append(inside)
    # the door: hinged at its left edge
    hinge = bpy.data.objects.new(name + '_hinge', None); link(hinge); hinge.parent = root; hinge.location = (-W * 0.12, -D / 2 - 0.004, 0)
    door = cube(name + '_door', (W * 0.06, 0, H * 0.36), (W * 0.24, 0.004, H * 0.72), mat_rough(name + '_doorm', (0.12, 0.07, 0.04), (0.2, 0.12, 0.07), 0.8, 400.0, 0.4), bevel=0.0008)
    door.parent = hinge; parts.append(door)
    pl = bpy.data.lights.new(name + '_pl', 'POINT'); pl.energy = 0.0; pl.color = (1.0, 0.6, 0.3); pl.shadow_soft_size = 0.01
    lo = bpy.data.objects.new(name + '_pl', pl); link(lo); lo.parent = root; lo.location = (0, 0, H * 0.5)
    grp(name, [root] + parts + [hinge, lo])
    return root, hinge, lo, glow

# ---------------------------------------------------------------- build everything
def build_props():
    # v6: a trail of prints over the land toward a light at the far edge
    trail('walk6', path_pts((0.05, -0.75), (0.0, 0.62), 70, 0.04))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=G(0.0, 0.7, 0.05)); o = bpy.context.object; o.name = 'goal6'
    o.data.materials.append(emis('goal6m', (1.0, 0.85, 0.6), 30.0)); grp('walk6', [o])
    # v8: loose leaves that turn over the open book on the right
    bR, pR = S.BOOKS['R']
    pgm = bpy.data.materials['bookR_pg']
    for i in range(5):
        h = bpy.data.objects.new('leafh%d' % i, None); link(h); h.parent = bR; h.location = (0, 0, 0.0085 + 0.0002 * i)
        lf = cube('leaf%d' % i, (0.0235, 0, 0), (0.047, 0.066, 0.0004), pgm); lf.parent = h
        grp('leaves', [h, lf])
    # v9: the house of his people, warm windows, door opening
    P['h9t'] = house('h9', G(0.3, 0.32, 0.0), 0.4)
    # v11: a house on the dark side that crumbles (its walls fall outward and sink)
    P['h11t'] = house('h11', G(-0.35, -0.15, 0.0), -0.3, lit=False, wall=(0.3, 0.24, 0.18))
    # v12: a ravine with fire in it
    rv = cube('ravine', G(0.25, -0.35, -0.016), (0.36, 0.05, 0.03), mat_principled('ravinem', (0.01, 0.008, 0.006), 0.9), rot=(0, 0, 0.5))
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=G(0.25, -0.35, 0.04)); fv = bpy.context.object; fv.name = 'fire'; fv.scale = (0.17, 0.03, 0.06); fv.rotation_euler = (0, 0, 0.5)
    fv.data.materials.append(fire_mat()); grp('fire', [rv, fv])
    for i in range(3):
        pl = bpy.data.lights.new('firel%d' % i, 'POINT'); pl.energy = 0.0; pl.color = (1.0, 0.42, 0.12); pl.shadow_soft_size = 0.03
        o = bpy.data.objects.new('firel%d' % i, pl); link(o); a = (i - 1) * 0.11; o.location = G(0.25 + a * math.cos(0.5), -0.35 + a * math.sin(0.5), 0.03); grp('fire', [o])
    # v13: a festive house with a string of lamps; the lamps go out one by one
    P['h13t'] = house('h13', G(-0.05, 0.45, 0.0), 2.9, (0.15, 0.1, 0.075))
    root = P['h13t'][0]
    lamps = []
    for i in range(9):
        a = i / 8; x = -0.09 + 0.18 * a; z = 0.088 - 0.012 * math.sin(a * math.pi)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0035, location=(x, -0.06, z)); o = bpy.context.object; o.name = 'lamp%d' % i
        m = emis('lampm%d' % i, (1.0, 0.72, 0.35), 40.0); o.data.materials.append(m); o.parent = root; lamps.append(o)
    grp('h13', lamps)
    # v14-15: prints leading away from h13 out over the edge, never turning back
    trail('away', path_pts((-0.06, 0.38), (0.55, -0.55), 56, 0.05))
    # v17: a tree where the birds come home; stars over the plinth
    grp('t17', S.tree('t17', G(0.42, 0.1, -0.002), 0.16))
    bird = bird_mesh(); birds = []
    for i in range(9):
        o = bpy.data.objects.new('bird%d' % i, bird); link(o); birds.append(o)
    grp('birds', birds)
    stars = []
    sm = emis('starm', (0.9, 0.93, 1.0), 25.0); rng = np.random.default_rng(17)
    for i in range(160):
        th = rng.uniform(0, 2 * math.pi); ph = rng.uniform(0.25, 1.3); r = rng.uniform(5, 7)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.006 + 0.008 * rng.random() ** 3, location=(r * math.cos(th) * math.cos(ph), r * math.sin(th) * math.cos(ph) + 1.5, 0.6 + r * math.sin(ph)))
        o = bpy.context.object; o.name = 'star%d' % i; o.data.materials.append(sm); stars.append(o)
    grp('stars', stars)
    # v19: a tree that grows from a seed, fruits and grows old
    grp('t19', S.tree('t19', G(0.0, 0.05, -0.002), 0.2, (0.13, 0.17, 0.07)))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.004, location=G(0.0, 0.05, 0.002)); seed = bpy.context.object; seed.name = 'seed'
    seed.data.materials.append(mat_rough('seedm', (0.2, 0.12, 0.06), (0.3, 0.18, 0.1), 0.7, 300.0, 0.2)); grp('t19s', [seed])
    fr = []; fm = mat_principled('fruitm', (0.55, 0.16, 0.05), 0.4)
    rng = np.random.default_rng(19)
    for i in range(14):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0045, location=G(rng.normal(0, 0.035), 0.05 + rng.normal(0, 0.035), 0.12 + 0.05 * rng.random()))
        o = bpy.context.object; o.name = 'fruit%d' % i; o.data.materials.append(fm); fr.append(o)
    grp('fruit', fr)
    # one root at the foot of the tree so it can grow as a whole
    rt = bpy.data.objects.new('t19root', None); link(rt); rt.location = G(0.0, 0.05, -0.002)
    bpy.context.view_layer.update()
    for o in P['t19'] + fr:
        if o.parent is None:
            mw = o.matrix_world.copy(); o.parent = rt; o.matrix_parent_inverse = rt.matrix_world.inverted(); o.matrix_world = mw
    grp('t19', [rt])
    # v20: a lit path, open, with no prints on it
    # small lamps set along an open path (no prints on it)
    d = (-math.sin(0.35), math.cos(0.35)); lm = emis('litpathm', (1.0, 0.78, 0.45), 30.0); pl = []
    for i in range(14):
        a = -0.6 + 1.2 * i / 13
        for sd in (-1, 1):
            x = -0.1 + d[0] * a + d[1] * 0.03 * sd; y = d[1] * a - d[0] * 0.03 * sd
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0032, location=G(x, y, 0.004)); o = bpy.context.object; o.name = 'plamp%d_%d' % (i, sd); o.data.materials.append(lm); pl.append(o)
    grp('path20', pl)
    # v21: a mihrab niche, a rehal with the open mushaf, the sajda mark ۩
    grp('mihrab', mihrab())
    # v22: a free-standing doorway with light behind; its door slams shut
    grp('door22', doorway())
    # v23: three sealed chests
    grp('chests', chests())
    # v24: a storm cloud and lightning over the dark half
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(-0.2, 0.0, 1.15)); sc = bpy.context.object; sc.name = 'storm'; sc.scale = (1.2, 1.2, 0.16)
    sc.data.materials.append(storm_mat()); grp('storm', [sc])
    grp('storm', [bolt()])
    fl = bpy.data.lights.new('flash', 'POINT'); fl.energy = 0.0; fl.color = (0.75, 0.82, 1.0); fl.shadow_soft_size = 0.1
    o = bpy.data.objects.new('flash', fl); link(o); o.location = (-0.25, 0.05, 0.95); grp('storm', [o])

def fire_mat():
    m = bpy.data.materials.new('firem'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N['Principled BSDF']); out = N['Material Output']
    pv = N.new('ShaderNodeVolumePrincipled'); pv.inputs['Density'].default_value = 0.0
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.name = 'flick'; L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5.0; nz.inputs['Detail'].default_value = 6; L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    gz = N.new('ShaderNodeMapRange'); gz.inputs['From Min'].default_value = 1.0; gz.inputs['From Max'].default_value = -1.0; L.new(sep.outputs['Z'], gz.inputs['Value'])
    mx = N.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'; L.new(nz.outputs['Fac'], mx.inputs[0]); L.new(gz.outputs['Result'], mx.inputs[1])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    fe = N.new('ShaderNodeMapRange'); fe.inputs['From Min'].default_value = 0.8; fe.inputs['From Max'].default_value = 0.2; L.new(ln.outputs['Value'], fe.inputs['Value'])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L.new(mx.outputs[0], m2.inputs[0]); L.new(fe.outputs['Result'], m2.inputs[1])
    rp = N.new('ShaderNodeMapRange'); rp.inputs['From Min'].default_value = 0.22; rp.inputs['From Max'].default_value = 0.55; L.new(m2.outputs[0], rp.inputs['Value'])
    k = N.new('ShaderNodeMath'); k.name = 'firek'; k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.0; L.new(rp.outputs['Result'], k.inputs[0])
    bb = N.new('ShaderNodeBlackbody'); bb.inputs['Temperature'].default_value = 1500
    L.new(bb.outputs[0], pv.inputs['Emission Color']); L.new(k.outputs[0], pv.inputs['Emission Strength'])
    L.new(pv.outputs[0], out.inputs['Volume'])
    return m

def storm_mat():
    m = bpy.data.materials.new('stormm'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N['Principled BSDF']); out = N['Material Output']
    pv = N.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (0.25, 0.26, 0.3, 1)
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.name = 'map'; L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.6; nz.inputs['Detail'].default_value = 8; L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    rp = N.new('ShaderNodeMapRange'); rp.inputs['From Min'].default_value = 0.45; rp.inputs['From Max'].default_value = 0.7; L.new(nz.outputs['Fac'], rp.inputs['Value'])
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    ge = N.new('ShaderNodeMapRange'); ge.inputs['From Min'].default_value = 1.0; ge.inputs['From Max'].default_value = 0.55; L.new(ln.outputs['Value'], ge.inputs['Value'])
    mx = N.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'; L.new(rp.outputs['Result'], mx.inputs[0]); L.new(ge.outputs['Result'], mx.inputs[1])
    k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 90.0; L.new(mx.outputs[0], k.inputs[0])
    L.new(k.outputs[0], pv.inputs['Density']); L.new(pv.outputs[0], out.inputs['Volume'])
    return m

def bolt():
    rng = np.random.default_rng(24); pts = [(-0.25, 0.05, 0.98)]
    for i in range(16):
        x, y, z = pts[-1]; pts.append((x + rng.normal(0, 0.03), y + rng.normal(0, 0.02), z - 0.027))
    cu = bpy.data.curves.new('bolt', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0025; cu.bevel_resolution = 2
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (*c, 1)
    o = bpy.data.objects.new('bolt', cu); link(o); cu.materials.append(emis('boltm', (0.8, 0.86, 1.0), 60.0)); return o

def bird_mesh():
    V = [(0, 0.004, 0), (-0.012, -0.002, 0.003), (0.012, -0.002, 0.003), (0, -0.006, 0)]
    F = [(0, 1, 3), (0, 3, 2)]
    o = mesh_obj('birdproto', V, F, mat_principled('birdm', (0.03, 0.03, 0.035), 0.8), smooth=False); me = o.data; bpy.data.objects.remove(o); return me

def mihrab():
    st = mat_rough('mihrabm', (0.5, 0.44, 0.36), (0.66, 0.6, 0.5), 0.85, 200.0, 0.4)
    x0, y0 = 0.0, 0.25; z0 = TOP + float(S.ground_h(x0, y0))
    objs = []
    # a wall with an arched niche, built from a slab, two jambs and an arch ring
    objs.append(cube('mwall_l', (x0 - 0.075, y0 + 0.012, z0 + 0.085), (0.07, 0.03, 0.17), st, bevel=0.001))
    objs.append(cube('mwall_r', (x0 + 0.075, y0 + 0.012, z0 + 0.085), (0.07, 0.03, 0.17), st, bevel=0.001))
    objs.append(cube('mwall_b', (x0, y0 + 0.03, z0 + 0.085), (0.08, 0.006, 0.17), mat_rough('mnichem', (0.16, 0.13, 0.1), (0.22, 0.18, 0.14), 0.9, 200.0, 0.3)))
    objs.append(cube('mwall_t', (x0, y0 + 0.012, z0 + 0.155), (0.08, 0.03, 0.03), st))
    cu = bpy.data.curves.new('march', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0035; cu.bevel_resolution = 3
    sp = cu.splines.new('POLY'); pts = []
    for i in range(25):
        th = math.pi * i / 24; sgn = 1 if th < math.pi / 2 else -1
        pts.append((x0 + 0.04 * math.cos(th), y0 - 0.004, z0 + 0.1 + 0.05 * math.sin(th) ** 0.8))
    pts = [(x0 + 0.04, y0 - 0.004, z0)] + pts + [(x0 - 0.04, y0 - 0.004, z0)]
    sp.points.add(len(pts) - 1)
    for p_, c in zip(sp.points, pts): p_.co = (*c, 1)
    a = bpy.data.objects.new('march', cu); link(a); cu.materials.append(mat_principled('mgold', (0.85, 0.6, 0.3), 0.35, 1.0)); objs.append(a)
    # rehal (crossed stand) and an open mushaf on it
    wd = mat_rough('rehalm', (0.18, 0.1, 0.05), (0.3, 0.18, 0.1), 0.6, 300.0, 0.3)
    for s in (-1, 1):
        objs.append(cube('rehal%d' % s, (x0, y0 - 0.035, z0 + 0.018), (0.055, 0.003, 0.045), wd, rot=(s * 0.6, 0, 0)))
    b, parts = S.book('mushaf', (x0, y0 - 0.035, z0 + 0.03), 0.0, (0.08, 0.2, 0.12), (0.8, 0.74, 0.6))
    S.pose_book(parts, 0.85); b.rotation_euler = (-0.5, 0, 0); b.scale = (0.9, 0.9, 0.9)
    objs += [b] + list(b.children_recursive)
    # the sajda mark ۩ in gold light above the mushaf
    fp = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'AmiriQuran.ttf')
    cu = bpy.data.curves.new('sajda', 'FONT'); cu.body = '۩'; cu.font = bpy.data.fonts.load(fp); cu.size = 0.05; cu.align_x = 'CENTER'; cu.extrude = 0.0008
    o = bpy.data.objects.new('sajda', cu); link(o); o.location = (x0, y0 + 0.024, z0 + 0.105); o.rotation_euler = (math.pi / 2, 0, 0)
    sm = emis('sajdam', (1.0, 0.78, 0.4), 0.0); cu.materials.append(sm); objs.append(o)
    pl = bpy.data.lights.new('mlight', 'POINT'); pl.energy = 0.0; pl.color = (1.0, 0.78, 0.45); pl.shadow_soft_size = 0.02
    lo = bpy.data.objects.new('mlight', pl); link(lo); lo.location = (x0, y0 - 0.01, z0 + 0.12); objs.append(lo)
    return objs

def doorway():
    st = mat_rough('dwm', (0.35, 0.28, 0.2), (0.5, 0.4, 0.3), 0.9, 200.0, 0.5)
    x0, y0 = -0.25, 0.2; z0 = TOP + float(S.ground_h(x0, y0)); objs = []
    objs.append(cube('dw_l', (x0 - 0.04, y0, z0 + 0.06), (0.02, 0.025, 0.12), st, bevel=0.001))
    objs.append(cube('dw_r', (x0 + 0.04, y0, z0 + 0.06), (0.02, 0.025, 0.12), st, bevel=0.001))
    objs.append(cube('dw_t', (x0, y0, z0 + 0.128), (0.1, 0.025, 0.018), st, bevel=0.001))
    objs.append(cube('dw_glow', (x0, y0 + 0.02, z0 + 0.06), (0.06, 0.002, 0.12), emis('dwglow', (1.0, 0.85, 0.6), 18.0)))
    h = bpy.data.objects.new('dw_hinge', None); link(h); h.location = (x0 - 0.03, y0 - 0.012, z0); objs.append(h)
    d = cube('dw_door', (0.03, 0, 0.06), (0.06, 0.004, 0.118), mat_rough('dwdoor', (0.08, 0.05, 0.03), (0.14, 0.09, 0.05), 0.7, 400.0, 0.5), bevel=0.0008); d.parent = h; objs.append(d)
    return objs

def chests():
    wd = mat_rough('chestw', (0.1, 0.06, 0.035), (0.18, 0.11, 0.06), 0.7, 300.0, 0.5)
    ir = mat_principled('chesti', (0.22, 0.2, 0.18), 0.4, 1.0); objs = []
    for i, (x, y, r) in enumerate(((-0.06, -0.1, 0.2), (0.03, -0.14, -0.3), (0.1, -0.06, 0.6))):
        z0 = TOP + float(S.ground_h(x, y))
        objs.append(cube('chest%d' % i, (x, y, z0 + 0.017), (0.05, 0.032, 0.034), wd, (0, 0, r), 0.0015))
        for s in (-1, 1):
            objs.append(cube('band%d%d' % (i, s), (x + s * 0.015 * math.cos(r), y + s * 0.015 * math.sin(r), z0 + 0.0175), (0.004, 0.0335, 0.0355), ir, (0, 0, r)))
        objs.append(cube('lock%d' % i, (x + 0.017 * math.sin(r), y - 0.017 * math.cos(r), z0 + 0.026), (0.008, 0.003, 0.01), ir, (0, 0, r)))
    return objs
