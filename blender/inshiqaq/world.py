# al-Inshiqaq in Blender (the concept-5 way): one story in one desert valley, every verse shown as it says.
# No people: only their traces, doors, lights and things. This file builds the set; story.py drives it per frame.
import bpy, math, os, numpy as np
from mathutils import Vector

# ---------------------------------------------------------------- deterministic noise and the valley height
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

GRAVES = (-48.0, 150.0)
def H(x, y):  # the valley floor (the mountains are a separate object so they can sink)
    x = np.asarray(x, float); y = np.asarray(y, float)
    h = 1.6 * (fbm(x * 0.012, y * 0.012, 4, 1) - 0.5) + 0.35 * (fbm(x * 0.08, y * 0.08, 3, 2) - 0.5)
    gd = np.hypot(x - GRAVES[0], y - GRAVES[1]); h = h + 1.4 * np.exp(-(gd / 26.0) ** 2)
    return h
def MT(x, y):  # the mountains round the valley: a ring of ridges
    x = np.asarray(x, float); y = np.asarray(y, float)
    r = np.hypot(x * 1.0, (y - 220.0) * 0.75)
    ring = np.clip((r - 210.0) / 90.0, 0.0, 1.0)
    ridge = 70.0 * ring ** 1.5 * (0.55 + 0.9 * fbm(x * 0.008, y * 0.008, 5, 7)) + 14.0 * (fbm(x * 0.03, y * 0.03, 3, 8) - 0.5) * ring
    return ridge

# ---------------------------------------------------------------- helpers
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh_obj(name, verts, faces, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); link(o)
    if mat: me.materials.append(mat)
    return o
def grid_obj(name, xs, ys, Z, mat):
    X, Y = np.meshgrid(xs, ys); nx = len(xs); ny = len(ys)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    i = np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]
    Fq = np.stack([i, i + 1, i + nx + 1, i + nx], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel().astype(np.float32))
    me.loops.add(Fq.size); me.loops.foreach_set('vertex_index', Fq.ravel().astype(np.int32))
    me.polygons.add(len(Fq)); me.polygons.foreach_set('loop_start', (np.arange(len(Fq)) * 4).astype(np.int32)); me.polygons.foreach_set('loop_total', np.full(len(Fq), 4, np.int32))
    me.update(); me.validate(); me.shade_smooth()
    o = bpy.data.objects.new(name, me); link(o); me.materials.append(mat); return o
def mat_p(name, col, rough=0.8, metal=0.0, emis=None, es=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emis: b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = es
    return m
def mat_noise(name, c0, c1, rough=0.9, scale=0.05, bump=0.3, fine=6.0):
    m = mat_p(name, c0, rough); nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = scale; n1.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], n1.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*c0, 1); rp.color_ramp.elements[1].color = (*c1, 1)
    L.new(n1.outputs['Fac'], rp.inputs['Fac']); L.new(rp.outputs['Color'], b.inputs['Base Color'])
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = fine; n2.inputs['Detail'].default_value = 10; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.03
    L.new(n2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def val(nt, name, v):
    n = nt.nodes.new('ShaderNodeValue'); n.name = name; n.outputs[0].default_value = v; return n
def math_(nt, op, a, b=None, name=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    if name: n.name = name
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: nt.links.new(x, n.inputs[i])
    return n.outputs[0]

# ---------------------------------------------------------------- build
def build():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene
    sand = mat_noise('sand', (0.42, 0.29, 0.18), (0.62, 0.45, 0.30), 0.93, 0.02, 0.25, 4.0)
    xs = np.concatenate([np.linspace(-500, -80, 60)[:-1], np.linspace(-80, 80, 200)[:-1], np.linspace(80, 500, 60)])
    ys = np.concatenate([np.linspace(-200, 40, 60)[:-1], np.linspace(40, 260, 260)[:-1], np.linspace(260, 900, 90)])
    X, Y = np.meshgrid(xs, ys); grid_obj('floor', xs, ys, H(X, Y), sand)
    rock = mat_noise('rock', (0.30, 0.20, 0.13), (0.55, 0.40, 0.28), 0.9, 0.03, 0.6, 2.0)
    xm = np.linspace(-520, 520, 260); ym = np.linspace(-160, 900, 260); Xm, Ym = np.meshgrid(xm, ym)
    m = grid_obj('mountains', xm, ym, MT(Xm, Ym) + H(Xm, Ym) - 0.6, rock)
    clouds(); graves(); footprints()
    sky_and_light(sc); camera(sc); render_settings(sc)

# the cloud ceiling, with the seam that tears open: value nodes 'open' (0..1) and 'glow' are set per frame
def clouds():
    m = bpy.data.materials.new('clouds'); m.use_nodes = True; m.blend_method = 'HASHED'; m.shadow_method = 'NONE'
    nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N['Principled BSDF']); out = N['Material Output']
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.006; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.62
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    # seam: |x - wobble(y)| against a width that grows with 'open'
    wob = math_(nt, 'MULTIPLY', math_(nt, 'SINE', math_(nt, 'MULTIPLY', sep.outputs['Y'], 0.006)), 30.0)
    wob2 = math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5), 60.0)
    d = math_(nt, 'ABSOLUTE', math_(nt, 'SUBTRACT', math_(nt, 'SUBTRACT', sep.outputs['X'], wob), wob2))
    op = val(nt, 'open', 0.0).outputs[0]
    w = math_(nt, 'MULTIPLY', op, 70.0)
    gap = math_(nt, 'DIVIDE', d, math_(nt, 'MAXIMUM', w, 0.01))
    alpha = nt.nodes.new('ShaderNodeMapRange'); alpha.inputs['From Min'].default_value = 0.55; alpha.inputs['From Max'].default_value = 1.0; L.new(gap, alpha.inputs['Value'])
    rim = nt.nodes.new('ShaderNodeMapRange'); rim.inputs['From Min'].default_value = 2.6; rim.inputs['From Max'].default_value = 0.8; L.new(gap, rim.inputs['Value'])
    rimk = math_(nt, 'MULTIPLY', math_(nt, 'POWER', rim.outputs['Result'], 2.0), math_(nt, 'MINIMUM', math_(nt, 'MULTIPLY', op, 20.0), 1.0))
    # cloud colour: dark bruised underside, lit warm toward the seam
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.02, 0.022, 0.035, 1); cr.color_ramp.elements[1].color = (0.13, 0.13, 0.17, 1); cr.color_ramp.elements[0].position = 0.35; cr.color_ramp.elements[1].position = 0.7
    L.new(nz.outputs['Fac'], cr.inputs['Fac'])
    di = N.new('ShaderNodeEmission'); L.new(cr.outputs['Color'], di.inputs['Color']); di.inputs['Strength'].default_value = 0.6  # the underside, faintly lit by the dark sky
    em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (1.0, 0.78, 0.5, 1)
    gl = val(nt, 'glow', 0.0).outputs[0]
    L.new(math_(nt, 'MULTIPLY', rimk, math_(nt, 'MULTIPLY', gl, 4.0)), em.inputs['Strength'])
    ad = N.new('ShaderNodeAddShader'); L.new(di.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1])
    tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
    L.new(alpha.outputs['Result'], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(ad.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 300, 150)); o = bpy.context.object; o.name = 'clouds'; o.scale = (2600, 3000, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    # the light beyond: a bright plane above the ceiling, and a broad light pouring down through the seam
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 300, 330)); b = bpy.context.object; b.name = 'beyond'; b.scale = (3000, 3000, 1)
    bm = mat_p('beyond', (1, 1, 1), 1.0, 0, (1.0, 0.86, 0.62), 0.0); b.data.materials.append(bm); b.visible_shadow = False
    ld = bpy.data.lights.new('seamlight', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 30.0; ld.size_y = 900.0; ld.color = (1.0, 0.82, 0.6); ld.energy = 0.0
    lo = bpy.data.objects.new('seamlight', ld); link(lo); lo.location = (0, 300, 145)

# graves on a low rise at the valley's edge: each a mound with a shape key 'open' (mound -> empty pit) and a headstone
GRV = []
def graves():
    rng = np.random.default_rng(84)
    earth = mat_noise('earth', (0.30, 0.20, 0.13), (0.46, 0.33, 0.22), 0.95, 0.3, 0.5, 9.0)
    stone = mat_noise('gstone', (0.42, 0.38, 0.33), (0.62, 0.58, 0.52), 0.85, 0.8, 0.8, 12.0)
    k = 0
    for row in range(4):
        for col in range(5):
            x = GRAVES[0] - 16 + col * 7.5 + rng.normal(0, 0.8); y = GRAVES[1] - 12 + row * 6.5 + rng.normal(0, 0.6)
            z = float(H(x, y)); rot = rng.normal(0, 0.06)
            u = np.linspace(-1, 1, 24); v = np.linspace(-1, 1, 14); U, Vv = np.meshgrid(u, v)
            r = np.sqrt(U ** 2 + Vv ** 2)
            mound = 0.5 * np.clip(1 - r ** 2, 0, 1) ** 0.8 + 0.04 * (fbm(U * 3 + k, Vv * 3, 3, k) - 0.5)
            pit = -0.9 * np.clip(1 - (r / 0.75) ** 2, 0, 1) ** 0.6 + 0.35 * np.exp(-((r - 0.9) / 0.15) ** 2) + 0.06 * (fbm(U * 5 + k, Vv * 5, 3, k + 9) - 0.5)
            ca, sa = math.cos(rot), math.sin(rot)
            P = np.stack([U * 1.1, Vv * 0.55], -1)
            X = P[..., 0] * ca - P[..., 1] * sa + x; Y = P[..., 0] * sa + P[..., 1] * ca + y
            o = grid_obj('grave%d' % k, u, v, mound, earth)
            me = o.data; base = np.stack([X.ravel(), Y.ravel(), (H(X, Y) + mound).ravel()], 1)
            me.vertices.foreach_set('co', base.astype(np.float32).ravel())
            o.shape_key_add(name='Basis'); sk = o.shape_key_add(name='open')
            op = np.stack([X.ravel(), Y.ravel(), (H(X, Y) + pit).ravel()], 1)
            sk.data.foreach_set('co', op.astype(np.float32).ravel())
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x - 1.25 * ca, y - 1.25 * sa, z + 0.45))
            s = bpy.context.object; s.name = 'stone%d' % k; s.scale = (0.12, 0.38, 0.55 + 0.2 * rng.random()); s.rotation_euler = (rng.normal(0, 0.05), rng.normal(0, 0.08), rot)
            bv = s.modifiers.new('bv', 'BEVEL'); bv.width = 0.04; bv.segments = 3; s.data.materials.append(stone)
            GRV.append((o, rng.uniform(0, 1)))
            k += 1

# footprints across the plain toward the dawn (verse 6): small pressed hollows; their 'glow' value lights them (verse 15)
def footprints():
    fm = mat_p('foot', (0.2, 0.13, 0.08), 0.98, 0, (1.0, 0.7, 0.35), 0.0)
    verts = []; faces = []
    for i in range(160):
        y = -10.0 + i * 0.72; side = 1 if i % 2 else -1
        x = 2.0 * math.sin(y * 0.02) + side * 0.13
        z = float(H(x, y)) + 0.012
        a = math.atan2(0.04 * math.cos(y * 0.02), 1.0)
        n0 = len(verts)
        for j in range(12):
            t = j / 12 * 2 * math.pi; px = 0.06 * math.cos(t) * (1.0 - 0.25 * math.sin(t)); py = 0.13 * math.sin(t)
            verts.append((x + px, y + py, z))
        verts.append((x, y, z - 0.004)); c = len(verts) - 1
        for j in range(12): faces.append((n0 + j, n0 + (j + 1) % 12, c))
    o = mesh_obj('footprints', verts, faces, fm, smooth=False)

# ---------------------------------------------------------------- sky, light, camera, render
def sky_and_light(sc):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.name = 'sky'; sky.sky_type = 'NISHITA'; sky.sun_disc = True; sky.air_density = 1.0
    sky.dust_density = 1.4; sky.ozone_density = 1.2
    bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.4
    w.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    ld = bpy.data.lights.new('sun', 'SUN'); ld.angle = math.radians(0.8); link(bpy.data.objects.new('sun', ld))
    lm = bpy.data.lights.new('moon', 'SUN'); lm.angle = math.radians(0.5); lm.color = (0.62, 0.72, 1.0); lm.energy = 0.0; link(bpy.data.objects.new('moonlight', lm))
def camera(sc):
    c = bpy.data.cameras.new('cam'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 24.0; c.clip_start = 0.05; c.clip_end = 4000
    o = bpy.data.objects.new('cam', c); link(o); sc.camera = o
def render_settings(sc):
    sc.render.engine = 'BLENDER_EEVEE'
    e = sc.eevee; e.taa_render_samples = int(os.environ.get('TAA', '16')); e.use_soft_shadows = True; e.use_bloom = True; e.bloom_intensity = 0.05; e.bloom_threshold = 1.0
    e.use_gtao = True; e.gtao_distance = 2.0; e.shadow_cascade_size = '4096'; e.use_shadow_high_bitdepth = True
    sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'High Contrast'
    sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.image_settings.file_format = 'PNG'
