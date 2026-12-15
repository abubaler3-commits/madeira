# al-Inshiqaq (84), concept "Dioramaet": one round stone plinth in a black studio, a miniature world on top.
# Each verse changes the miniature; the camera moves round it like a product film. Blender 4 Eevee.
# Units: metres. The plinth is 2 m across; its top surface is at z = TOP.
import bpy, math, os, numpy as np
import importlib.util as _iu
_sp = _iu.spec_from_file_location('adiyat_valley', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'adiyat', 'valley.py'))
_A = _iu.module_from_spec(_sp); _sp.loader.exec_module(_A)
fbm, link, mesh_obj, mat_principled, mat_rough = _A.fbm, _A.link, _A.mesh_obj, _A.mat_principled, _A.mat_rough

R = 1.0          # plinth radius
TOP = 0.55       # top of the plinth
GRAVES = (-0.34, 0.26)
PATH_X = 0.0     # the path runs along +y (away from the default camera) through the middle

def ground_h(x, y):
    x = np.asarray(x, float); y = np.asarray(y, float)
    h = 0.012 * (fbm(x * 3.0, y * 3.0, 4, 1) - 0.5) + 0.004 * (fbm(x * 14, y * 14, 3, 2) - 0.5)
    g = np.hypot(x - GRAVES[0], y - GRAVES[1])
    rr = np.hypot(x, y)
    ch = -0.012 * np.exp(-((rr - 0.78) / 0.028) ** 2)
    return h * (1 - np.exp(-((rr - 0.78) / 0.05) ** 2)) + ch + 0.02 * np.exp(-(g / 0.22) ** 2)
def mtn_h(x, y):
    r = np.hypot(x, y)
    ring = np.clip((r - 0.55) / 0.25, 0, 1) ** 1.4
    crest = 1.0 - np.abs(2 * fbm(x * 2.2 + 3, y * 2.2, 4, 7) - 1.0)
    return ring * (0.02 + 0.13 * crest ** 1.5 * (0.6 + 0.8 * fbm(x * 4, y * 4, 3, 8))) - 0.008
def G(x, y, dz=0.0): return (x, y, TOP + float(ground_h(x, y)) + dz)

def disc(name, f, mat, rmax=0.93, n=260):
    xs = np.linspace(-rmax, rmax, n); X, Y = np.meshgrid(xs, xs)
    keep = np.hypot(X, Y) <= rmax + 1e-9
    idx = -np.ones(X.shape, int); idx[keep] = np.arange(keep.sum())
    Z = f(X, Y)
    V = np.stack([X[keep], Y[keep], TOP + Z[keep]], 1)
    a = idx[:-1, :-1]; b = idx[:-1, 1:]; c = idx[1:, 1:]; d = idx[1:, :-1]
    ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    F = np.stack([a[ok], b[ok], c[ok], d[ok]], 1)
    return mesh_obj(name, V, F, mat)

def sand_mat(name, c0, c1, ripple=34.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.9
    tc = N.new('ShaderNodeTexCoord')
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 3.0; n1.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], n1.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*c0, 1); rp.color_ramp.elements[1].color = (*c1, 1); L.new(n1.outputs['Fac'], rp.inputs['Fac'])
    L.new(rp.outputs['Color'], b.inputs['Base Color'])
    w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = ripple; w.inputs['Distortion'].default_value = 5.0; w.inputs['Detail'].default_value = 2.0; w.bands_direction = 'Y'
    L.new(tc.outputs['Object'], w.inputs['Vector'])
    gr = N.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 900.0; L.new(tc.outputs['Object'], gr.inputs['Vector'])
    g2 = N.new('ShaderNodeMath'); g2.operation = 'MULTIPLY'; g2.inputs[1].default_value = 0.4; L.new(gr.outputs['Fac'], g2.inputs[0])
    ad = N.new('ShaderNodeMath'); ad.operation = 'ADD'; L.new(w.outputs['Fac'], ad.inputs[0]); L.new(g2.outputs[0], ad.inputs[1])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.002
    L.new(ad.outputs[0], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def math_(nt, op, a, b=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]

def cloud_mat():
    # a volumetric cloud slab hovering over the plinth; 'open' cuts a wandering seam through it
    m = bpy.data.materials.new('cloud'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N['Principled BSDF']); out = N['Material Output']
    pv = N.new('ShaderNodeVolumePrincipled'); pv.inputs['Color'].default_value = (0.7, 0.71, 0.75, 1); pv.inputs['Anisotropy'].default_value = 0.5
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    mp = N.new('ShaderNodeMapping'); mp.name = 'map'; L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.62
    L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    dens = N.new('ShaderNodeMapRange'); dens.inputs['From Min'].default_value = 0.42; dens.inputs['From Max'].default_value = 0.68; L.new(nz.outputs['Fac'], dens.inputs['Value'])
    # soft top and bottom, round edge (object coords -1..1)
    gz = N.new('ShaderNodeMapRange'); gz.inputs['From Min'].default_value = 1.0; gz.inputs['From Max'].default_value = 0.2; L.new(math_(nt, 'ABSOLUTE', sep.outputs['Z']), gz.inputs['Value'])
    rr = math_(nt, 'SQRT', math_(nt, 'ADD', math_(nt, 'MULTIPLY', sep.outputs['X'], sep.outputs['X']), math_(nt, 'MULTIPLY', sep.outputs['Y'], sep.outputs['Y'])))
    ge = N.new('ShaderNodeMapRange'); ge.inputs['From Min'].default_value = 1.0; ge.inputs['From Max'].default_value = 0.6; L.new(rr, ge.inputs['Value'])
    # the seam along y, wobbling; width = open
    wob = math_(nt, 'MULTIPLY', math_(nt, 'SINE', math_(nt, 'MULTIPLY', sep.outputs['Y'], 3.2)), 0.12)
    wob2 = math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5), 0.35)
    d = math_(nt, 'ABSOLUTE', math_(nt, 'SUBTRACT', math_(nt, 'SUBTRACT', sep.outputs['X'], wob), wob2))
    op = N.new('ShaderNodeValue'); op.name = 'open'; op.outputs[0].default_value = 0.0
    sm = N.new('ShaderNodeMapRange'); sm.inputs['From Min'].default_value = 0.0; L.new(op.outputs[0], sm.inputs['From Max']); L.new(d, sm.inputs['Value'])
    gate = math_(nt, 'ADD', sm.outputs['Result'], math_(nt, 'LESS_THAN', op.outputs[0], 0.001))
    gate = math_(nt, 'MINIMUM', gate, 1.0)
    dd = math_(nt, 'MULTIPLY', math_(nt, 'MULTIPLY', math_(nt, 'MULTIPLY', dens.outputs['Result'], gz.outputs['Result']), ge.outputs['Result']), gate)
    k = N.new('ShaderNodeMath'); k.name = 'dens'; k.operation = 'MULTIPLY'; k.inputs[1].default_value = 80.0; L.new(dd, k.inputs[0])
    L.new(k.outputs[0], pv.inputs['Density'])
    # the rim of the seam glows faintly
    rim = N.new('ShaderNodeMapRange'); rim.inputs['From Min'].default_value = 0.0; rim.inputs['To Min'].default_value = 1.0; rim.inputs['To Max'].default_value = 0.0
    L.new(d, rim.inputs['Value']); L.new(math_(nt, 'MULTIPLY', op.outputs[0], 2.2), rim.inputs['From Max'])
    rk = N.new('ShaderNodeMath'); rk.name = 'rimk'; rk.operation = 'MULTIPLY'; rk.inputs[1].default_value = 0.0
    L.new(math_(nt, 'MULTIPLY', math_(nt, 'POWER', rim.outputs['Result'], 3.0), dd), rk.inputs[0])
    pv.inputs['Emission Color'].default_value = (1.0, 0.82, 0.55, 1); L.new(rk.outputs[0], pv.inputs['Emission Strength'])
    L.new(pv.outputs[0], out.inputs['Volume'])
    return m

def water_mat():
    m = mat_principled('water', (0.01, 0.025, 0.03), 0.03); nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.name = 'flow'; nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60.0; nz.inputs['Detail'].default_value = 4; nt.links.new(mp.outputs['Vector'], nz.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

GRV = []
def graves(sand):
    earth = mat_rough('earth', (0.18, 0.12, 0.08), (0.32, 0.22, 0.14), 0.98, 140.0, 0.6)
    stone = mat_rough('gstone', (0.3, 0.28, 0.25), (0.55, 0.51, 0.45), 0.8, 90.0, 0.8)
    tex = bpy.data.textures.new('chip', 'CLOUDS'); tex.noise_scale = 0.02; tex.noise_depth = 2
    rng = np.random.default_rng(84); pts = []
    while len(pts) < 11:
        x = GRAVES[0] + rng.normal(0, 0.14); y = GRAVES[1] + rng.normal(0, 0.1)
        if all((x - a) ** 2 + (y - b) ** 2 > 0.085 ** 2 for a, b in pts): pts.append((x, y))
    for i, (x, y) in enumerate(pts):
        rot = 0.5 + rng.normal(0, 0.15); L_, W_ = 0.034 + 0.006 * rng.random(), 0.016
        u = np.linspace(-1.5, 1.5, 36); U, Wv = np.meshgrid(u, u); r = np.hypot(U, Wv)
        mound = 0.011 * np.clip(1 - r ** 2, 0, 1) ** 0.7
        q = np.maximum(np.abs(U) / 0.85, np.abs(Wv) / 0.8)
        pit = -0.03 * np.clip(1 - q ** 6, 0, 1) ** 0.4 + 0.009 * np.exp(-((q - 1.25) / 0.25) ** 2)
        nz = 0.0015 * (fbm(U * 5 + i, Wv * 5, 3, i) - 0.5)
        ca, sa = math.cos(rot), math.sin(rot); PX = U * L_; PY = Wv * W_
        X = PX * ca - PY * sa + x; Y = PX * sa + PY * ca + y
        n = len(u); idx = np.arange(n - 1)[:, None] * n + np.arange(n - 1)[None, :]
        F = np.stack([idx, idx + 1, idx + n + 1, idx + n], -1).reshape(-1, 4)
        base = TOP + ground_h(X, Y) - 0.001
        o = mesh_obj('grave%d' % i, np.stack([X.ravel(), Y.ravel(), (base + mound + nz).ravel()], 1), F, earth)
        o.shape_key_add(name='Basis'); sk = o.shape_key_add(name='open')
        sk.data.foreach_set('co', np.stack([X.ravel(), Y.ravel(), (base + pit + nz).ravel()], 1).astype(np.float32).ravel())
        hx, hy = x + ca * L_ * 1.25, y + sa * L_ * 1.25
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(hx, hy, TOP + float(ground_h(hx, hy)) + 0.008))
        s = bpy.context.object; s.name = 'hs%d' % i; s.scale = (0.0035, 0.007, 0.012 + 0.004 * rng.random()); s.rotation_euler = (0, rng.normal(0, 0.1), rot)
        dm = s.modifiers.new('chip', 'DISPLACE'); dm.texture = tex; dm.strength = 0.0015; dm.texture_coords = 'GLOBAL'
        bpy.ops.object.shade_smooth(); s.data.materials.append(stone)
        GRV.append((o, s, float(rng.uniform(0, 1)), s.rotation_euler.copy(), s.location.copy()))

def book(name, loc, rot, cover_col, page_col=(0.85, 0.8, 0.68)):
    # a closed book that can open: two covers hinged at the spine (local y axis), a page block between them
    W, D, T = 0.05, 0.07, 0.012
    cov = mat_rough(name + '_cov', cover_col, tuple(c * 1.6 for c in cover_col), 0.5, 900.0, 0.6)
    pg = mat_rough(name + '_pg', page_col, tuple(c * 0.97 for c in page_col), 0.75, 40.0, 0.0)
    nt = pg.node_tree; N = nt.nodes; tc = N.new('ShaderNodeTexCoord'); w = N.new('ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = 40.0
    w.inputs['Distortion'].default_value = 0.4; nt.links.new(tc.outputs['Object'], w.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; nt.links.new(w.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], N['Principled BSDF'].inputs['Normal'])
    root = bpy.data.objects.new(name, None); link(root); root.location = loc; root.rotation_euler = (0, 0, rot)
    parts = {}
    for side, sgn in (('L', -1), ('R', 1)):
        hinge = bpy.data.objects.new(name + '_h' + side, None); link(hinge); hinge.parent = root
        bpy.ops.mesh.primitive_cube_add(size=1.0); c = bpy.context.object; c.name = name + '_c' + side
        c.scale = (W, D, 0.0016); c.location = (sgn * W / 2, 0, 0.0008); c.parent = hinge
        c.modifiers.new('bv', 'BEVEL').width = 0.0008; c.data.materials.append(cov)
        nx, ny = 24, 6; xs = np.linspace(0, W * 0.96, nx); ys = np.linspace(-D * 0.475, D * 0.475, ny)
        prof = T * 0.5 * (0.35 + 0.65 * np.sin(np.clip(xs / (W * 0.96), 0, 1) * math.pi * 0.62) ** 0.7)
        Vt = [(sgn * x, y, 0.0016 + z) for x, z in zip(xs, prof) for y in ys]
        Vb = [(sgn * x, y, 0.0017) for x in xs for y in ys]
        V = Vt + Vb; nb = len(Vt); F = []
        for i in range(nx - 1):
            for j in range(ny - 1):
                a = i * ny + j; b = a + ny
                F.append((a, b, b + 1, a + 1) if sgn > 0 else (a, a + 1, b + 1, b))
        for i in range(nx - 1):   # the two long sides and the fore-edge
            for j in (0, ny - 1):
                a = i * ny + j; b = a + ny; F.append((a, b, nb + b, nb + a))
        for j in range(ny - 1):
            a = (nx - 1) * ny + j; F.append((a, a + 1, nb + a + 1, nb + a))
        p = mesh_obj(name + '_p' + side, V, F, pg); p.parent = hinge
        parts[side] = hinge
    return root, parts
def pose_book(parts, a, T=0.012):
    # a: 0 closed (right half folded over the left), 1 open flat
    parts['L'].rotation_euler = (0, 0, 0)
    parts['R'].location = (0, 0, 0)
    parts['R'].rotation_euler = (0, -math.pi * (1 - a) * 0.999, 0)
    if a < 1: parts['R'].location = (0, 0, (T / 2 + 0.0032) * (1 - a))

def tree(name, loc, s, leaf=(0.2, 0.16, 0.1)):
    bark = mat_rough(name + '_bark', (0.12, 0.08, 0.05), (0.25, 0.17, 0.1), 0.9, 200.0, 0.5)
    lf = mat_rough(name + '_leaf', leaf, tuple(c * 1.6 for c in leaf), 0.9, 260.0, 0.9)
    tex = bpy.data.textures.new(name + '_lt', 'CLOUDS'); tex.noise_scale = 0.012 * s / 0.06; tex.noise_depth = 2
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.006 * s / 0.06, radius2=0.002 * s / 0.06, depth=s * 0.6, location=(loc[0], loc[1], loc[2] + s * 0.3))
    t = bpy.context.object; t.name = name; t.data.materials.append(bark)
    blobs = []
    rng = np.random.default_rng(abs(hash(name)) % 1000)
    for i in range(9):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=s * (0.16 + 0.07 * rng.random()),
            location=(loc[0] + rng.normal(0, s * 0.15), loc[1] + rng.normal(0, s * 0.15), loc[2] + s * (0.62 + 0.25 * rng.random())))
        b = bpy.context.object; b.name = '%s_b%d' % (name, i); b.data.materials.append(lf)
        dm = b.modifiers.new('d', 'DISPLACE'); dm.texture = tex; dm.strength = s * 0.22; dm.texture_coords = 'GLOBAL'
        bpy.ops.object.shade_smooth(); blobs.append(b)
    return [t] + blobs

def build():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene
    # ---- studio: black world, a dark floor that falls away
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.0015, 0.0016, 0.002, 1)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); fl = bpy.context.object; fl.name = 'floor'
    fl.data.materials.append(mat_principled('floor', (0.012, 0.012, 0.013), 0.35))
    # ---- the plinth: dark basalt, a thin gold band at the top edge
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=R, depth=TOP - 0.005, location=(0, 0, (TOP - 0.005) / 2))
    p = bpy.context.object; p.name = 'plinth'; bv = p.modifiers.new('bv', 'BEVEL'); bv.width = 0.012; bv.segments = 4
    p.data.materials.append(mat_rough('basalt', (0.025, 0.024, 0.023), (0.07, 0.066, 0.062), 0.62, 18.0, 0.5)); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_torus_add(major_radius=R - 0.004, minor_radius=0.0045, major_segments=192, minor_segments=12, location=(0, 0, TOP - 0.012))
    g = bpy.context.object; g.name = 'goldband'; g.data.materials.append(mat_principled('gold', (0.9, 0.62, 0.28), 0.28, 1.0)); bpy.ops.object.shade_smooth()
    # ---- the miniature land, and the mountain ring that can sink
    sand = sand_mat('sand', (0.3, 0.2, 0.12), (0.44, 0.31, 0.19))
    disc('land', lambda X, Y: ground_h(X, Y), sand, 0.985)
    mt = disc('mountains', lambda X, Y: mtn_h(X, Y), sand_mat('rocksand', (0.24, 0.16, 0.1), (0.4, 0.28, 0.17), 18.0), 0.975, 220)
    graves(sand)
    # ---- the two books (verses 7-8 and 10): right of the path, and fallen behind
    b1, p1 = book('bookR', G(0.16, 0.02, 0.0005), 0.25, (0.16, 0.035, 0.02), (0.62, 0.56, 0.44)); pose_book(p1, 0.0)
    b2, p2 = book('bookB', G(-0.05, -0.42, -0.003), 2.6, (0.05, 0.05, 0.06), (0.4, 0.38, 0.34)); pose_book(p2, 0.0)
    BOOKS['R'] = (b1, p1); BOOKS['B'] = (b2, p2); b2.rotation_euler = (0.12, -0.08, 2.6)
    # ---- the garden at the far side (verse 25): trees round a ring channel of water
    for i, a in enumerate(np.linspace(0, 2 * math.pi, 14, endpoint=False)):
        rr = 0.86 + 0.03 * math.sin(i * 2.3)
        x, y = rr * math.cos(a), rr * math.sin(a)
        for o in tree('tree%d' % i, G(x, y, -0.002), 0.07 + 0.02 * ((i * 7) % 3)): GARDEN.append(o)
    a = np.linspace(0, 2 * math.pi, 257)[:-1]; ri, ro = 0.755, 0.805
    V = [(r * math.cos(t), r * math.sin(t), TOP - 0.005) for t in a for r in (ri, ro)]
    F = [(2 * i, 2 * i + 1, (2 * i + 3) % 512, (2 * i + 2) % 512) for i in range(256)]
    wt = mesh_obj('river', V, F, water_mat()); GARDEN.append(wt)
    # ---- moon (verse 18)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.12, location=(0.2, 2.6, 2.1))
    mo = bpy.context.object; mo.name = 'moon'; mm = mat_principled('moonm', (1, 1, 1), 1.0, 0, (0.95, 0.93, 0.85), 5.0)
    nt = mm.node_tree; N = nt.nodes; tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 8
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 0.45; rp.color_ramp.elements[0].color = (0.55, 0.55, 0.52, 1)
    rp.color_ramp.elements[1].position = 0.62; rp.color_ramp.elements[1].color = (1.0, 0.98, 0.92, 1); nt.links.new(nz.outputs['Fac'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], N['Principled BSDF'].inputs['Emission Color']); mo.data.materials.append(mm); bpy.ops.object.shade_smooth()
    # ---- clouds over the plinth (verses 1-5)
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 1.35)); c = bpy.context.object; c.name = 'cloud'; c.scale = (1.25, 1.25, 0.2)
    c.data.materials.append(cloud_mat())
    # ---- lights: soft key from above, two rims, the light beyond the clouds
    def area(name, loc, rot, size, energy, col=(1, 1, 1), shape='DISK'):
        ld = bpy.data.lights.new(name, 'AREA'); ld.shape = shape; ld.size = size; ld.energy = energy; ld.color = col
        o = bpy.data.objects.new(name, ld); link(o); o.location = loc; o.rotation_euler = rot; return o
    area('key', (0.6, -0.8, 3.2), (math.radians(15), math.radians(10), 0), 1.6, 90, (1.0, 0.93, 0.84))
    area('rimL', (-2.4, 1.8, 1.3), (math.radians(70), 0, math.radians(-127)), 1.0, 260, (0.75, 0.82, 1.0), 'RECTANGLE')
    area('rimR', (2.4, 1.6, 1.1), (math.radians(72), 0, math.radians(124)), 1.0, 220, (1.0, 0.8, 0.6), 'RECTANGLE')
    ld = bpy.data.lights.new('beyond', 'SPOT'); ld.energy = 0.0; ld.spot_size = math.radians(70); ld.spot_blend = 0.6; ld.shadow_soft_size = 0.05; ld.color = (1.0, 0.88, 0.7)
    ld.use_custom_distance = True; ld.cutoff_distance = 10
    o = bpy.data.objects.new('beyond', ld); link(o); o.location = (0, 0, 2.6)
    area('cloudfill', (0, 0, 0.95), (0, 0, 0), 2.0, 0.0, (0.8, 0.85, 1.0))
    bpy.data.objects['cloudfill'].rotation_euler = (math.pi, 0, 0)
    # moonlight
    ld = bpy.data.lights.new('moonlight', 'SUN'); ld.energy = 0.0; ld.color = (0.7, 0.78, 1.0); ld.angle = math.radians(1.5)
    o = bpy.data.objects.new('moonlight', ld); link(o); o.rotation_euler = (math.radians(-40), 0, 0)
    # ---- camera and render
    cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24.0; cd.clip_start = 0.01; cd.clip_end = 100
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.8
    co = bpy.data.objects.new('cam', cd); link(co); sc.camera = co
    sc.render.engine = 'BLENDER_EEVEE'
    e = sc.eevee; e.taa_render_samples = int(os.environ.get('TAA', '32')); e.use_soft_shadows = True; e.use_bloom = True; e.bloom_intensity = 0.03; e.bloom_threshold = 1.0
    e.use_gtao = True; e.gtao_distance = 0.08; e.use_ssr = True; e.volumetric_tile_size = '2'; e.volumetric_samples = 96; e.volumetric_start = 0.1; e.volumetric_end = 12
    e.use_volumetric_shadows = True; e.volumetric_shadow_samples = 32; e.shadow_cube_size = '2048'; e.shadow_cascade_size = '4096'; e.use_shadow_high_bitdepth = True
    if os.environ.get('PREVIEW'):
        e.volumetric_tile_size = '4'; e.volumetric_samples = 40; e.volumetric_shadow_samples = 12; e.shadow_cube_size = '1024'; e.shadow_cascade_size = '2048'; e.use_ssr = False
    sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'High Contrast'; sc.view_settings.exposure = -0.7
    vs = w.node_tree.nodes.new('ShaderNodeVolumeScatter'); vs.name = 'haze'; vs.inputs['Density'].default_value = 0.0; vs.inputs['Anisotropy'].default_value = 0.6
    w.node_tree.links.new(vs.outputs[0], w.node_tree.nodes['World Output'].inputs['Volume'])
    sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.image_settings.file_format = 'PNG'

BOOKS = {}
GARDEN = []
