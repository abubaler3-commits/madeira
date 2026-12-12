# al-Inshiqaq (84), made new in the concept-5 manner: one desert valley in daylight, Blender Eevee.
# The set: a sand valley ringed by tall dunes (they sink in v3), a graveyard on a low rise (v4-5), a cloud deck that
# tears open (v1-5), a long line of footprints toward the horizon (v6). Machinery reused from blender/adiyat.
import bpy, math, os, sys, numpy as np
from mathutils import Vector
import importlib.util as _iu
_sp = _iu.spec_from_file_location('adiyat_valley', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'adiyat', 'valley.py'))
_A = _iu.module_from_spec(_sp); _sp.loader.exec_module(_A)
vnoise, fbm, link, mesh_obj, mat_principled, mat_rough, vol_material, camera, render_settings = (
    _A.vnoise, _A.fbm, _A.link, _A.mesh_obj, _A.mat_principled, _A.mat_rough, _A.vol_material, _A.camera, _A.render_settings)

GRAVES = (26.0, 130.0)
def H(x, y):  # the valley floor
    x = np.asarray(x, float); y = np.asarray(y, float)
    cr = 1.0 - np.abs(2 * fbm(x * 0.012 + 11, y * 0.02, 3, 5) - 1.0)
    h = 4.5 * (fbm(x * 0.012, y * 0.012, 4, 1) - 0.5) + 2.2 * cr ** 2 + 0.45 * (fbm(x * 0.08, y * 0.06, 3, 2) - 0.5)
    gd = np.hypot(x - GRAVES[0], y - GRAVES[1])
    return h + 1.4 * np.exp(-(gd / 20.0) ** 2)
def DUNE(x, y):  # the tall dunes round the valley, a separate object so they can sink
    x = np.asarray(x, float); y = np.asarray(y, float)
    r = np.hypot(x * 1.15, y - 120.0)
    ring = np.clip((r - 120.0) / 80.0, 0, 1) ** 1.5
    crest = 1.0 - np.abs(2 * fbm(x * 0.006 + 3, y * 0.006, 3, 7) - 1.0)   # sharp dune crests
    return ring * (12 + 45 * crest ** 1.6 + 8 * fbm(x * 0.02, y * 0.02, 3, 8)) - 3.0

def grid(name, x0, x1, y0, y1, nx, ny, f, mat):
    xs = np.linspace(x0, x1, nx); ys = np.linspace(y0, y1, ny); X, Y = np.meshgrid(xs, ys); Z = f(X, Y)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    i = np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]
    Fq = np.stack([i, i + 1, i + nx + 1, i + nx], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel().astype(np.float32))
    me.loops.add(Fq.size); me.loops.foreach_set('vertex_index', Fq.ravel().astype(np.int32))
    me.polygons.add(len(Fq)); me.polygons.foreach_set('loop_start', (np.arange(len(Fq)) * 4).astype(np.int32)); me.polygons.foreach_set('loop_total', np.full(len(Fq), 4, np.int32))
    me.update(); me.validate(); me.shade_smooth()
    o = bpy.data.objects.new(name, me); link(o); me.materials.append(mat)
    return o

def sand_material(name='sand', ripple=1.6, c0=(0.52, 0.34, 0.19), c1=(0.7, 0.48, 0.29)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.93
    tc = N.new('ShaderNodeTexCoord')
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.03; n1.inputs['Detail'].default_value = 4; L.new(tc.outputs['Object'], n1.inputs['Vector'])
    rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*c0, 1); rp.color_ramp.elements[1].color = (*c1, 1); L.new(n1.outputs['Fac'], rp.inputs['Fac'])
    L.new(rp.outputs['Color'], b.inputs['Base Color'])
    w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = ripple; w.inputs['Distortion'].default_value = 6.0; w.inputs['Detail'].default_value = 2.0; w.bands_direction = 'Y'
    L.new(tc.outputs['Object'], w.inputs['Vector'])
    gr = N.new('ShaderNodeTexNoise'); gr.inputs['Scale'].default_value = 180.0; L.new(tc.outputs['Object'], gr.inputs['Vector'])
    g2 = N.new('ShaderNodeMath'); g2.operation = 'MULTIPLY'; g2.inputs[1].default_value = 0.3; L.new(gr.outputs['Fac'], g2.inputs[0])
    ad = N.new('ShaderNodeMath'); ad.operation = 'ADD'; L.new(w.outputs['Fac'], ad.inputs[0]); L.new(g2.outputs[0], ad.inputs[1])
    # footprints: a height image over the plain (verse 6), mapped by object x, y
    img = bpy.data.images.get('prints') or prints_image()
    mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-PR_X0 / PR_W, -PR_Y0 / PR_L, 0); mp.inputs['Scale'].default_value = (1 / PR_W, 1 / PR_L, 1)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    ti = N.new('ShaderNodeTexImage'); ti.image = img; ti.extension = 'CLIP'; img.colorspace_settings.name = 'Non-Color'; L.new(mp.outputs['Vector'], ti.inputs['Vector'])
    # 'reveal': prints beyond this distance along the line are not yet made
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    rv = N.new('ShaderNodeValue'); rv.name = 'reveal'; rv.outputs[0].default_value = -1000.0
    lt = N.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; L.new(sep.outputs['Y'], lt.inputs[0]); L.new(rv.outputs[0], lt.inputs[1])
    pk = N.new('ShaderNodeMath'); pk.operation = 'MULTIPLY'; L.new(ti.outputs['Color'], pk.inputs[0]); L.new(lt.outputs[0], pk.inputs[1])
    pm = N.new('ShaderNodeMath'); pm.operation = 'MULTIPLY'; pm.inputs[1].default_value = 5.0; L.new(pk.outputs[0], pm.inputs[0])
    sb = N.new('ShaderNodeMath'); sb.operation = 'SUBTRACT'; L.new(ad.outputs[0], sb.inputs[0]); L.new(pm.outputs[0], sb.inputs[1])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.4; bp.inputs['Distance'].default_value = 0.05
    L.new(sb.outputs[0], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    # the prints are a shade darker inside (fresh, shaded sand)
    dk = N.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'
    L.new(pk.outputs[0], dk.inputs['Factor']); L.new(rp.outputs['Color'], dk.inputs[6]); dk.inputs[7].default_value = (0.62, 0.55, 0.5, 1)
    L.new(dk.outputs[2], b.inputs['Base Color'])
    return m

# one walker's prints, a long gently wandering line from near the camera to the horizon (x -6..6, y -20..220)
PR_X0, PR_Y0, PR_W, PR_L = -6.0, -20.0, 12.0, 240.0
def prline(y): return 1.6 * math.sin(y * 0.021) + 0.6 * math.sin(y * 0.07 + 1.0)
def prints_image():
    RX, RY = 256, 4096; img = np.zeros((RY, RX), np.float32)
    yy, xx = np.mgrid[0:16, 0:16]
    d = np.hypot((xx - 8) / 1.9, (yy - 8) / 3.6)
    cup = np.clip(1 - d, 0, 1) ** 0.6 - 0.3 * np.exp(-((d - 1.1) / 0.2) ** 2)
    for k in range(int(PR_L / 0.78)):
        y = PR_Y0 + 2 + k * 0.78; x = prline(y) + (0.17 if k % 2 else -0.17)
        px = (x - PR_X0) / PR_W * RX; py = (y - PR_Y0) / PR_L * RY
        ix, iy = int(px) - 8, int(py) - 8
        if 0 <= ix < RX - 16 and 0 <= iy < RY - 16:
            img[iy:iy + 16, ix:ix + 16] = np.maximum(img[iy:iy + 16, ix:ix + 16], cup)
    im = bpy.data.images.new('prints', RX, RY, alpha=False, float_buffer=True)
    rgba = np.repeat(img.ravel()[:, None], 4, 1); rgba[:, 3] = 1
    im.pixels.foreach_set(rgba.ravel()); im.pack()
    return im

def math_(nt, op, a, b=None):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]

def clouds():
    # an overcast deck seen from below; 'open' widens a wandering seam; the light beyond shows through it
    m = bpy.data.materials.new('clouds'); m.use_nodes = True; m.blend_method = 'HASHED'; m.shadow_method = 'NONE'
    nt = m.node_tree; N = nt.nodes; L = nt.links; N.remove(N['Principled BSDF']); out = N['Material Output']
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.008; nz.inputs['Detail'].default_value = 10; nz.inputs['Roughness'].default_value = 0.6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    wob = math_(nt, 'MULTIPLY', math_(nt, 'SINE', math_(nt, 'MULTIPLY', sep.outputs['Y'], 0.007)), 22.0)
    wob2 = math_(nt, 'MULTIPLY', math_(nt, 'SUBTRACT', nz.outputs['Fac'], 0.5), 70.0)
    d = math_(nt, 'ABSOLUTE', math_(nt, 'SUBTRACT', math_(nt, 'SUBTRACT', sep.outputs['X'], wob), wob2))
    op = N.new('ShaderNodeValue'); op.name = 'open'; op.outputs[0].default_value = 0.0
    w = math_(nt, 'MULTIPLY', op.outputs[0], 60.0)
    gap = math_(nt, 'DIVIDE', d, math_(nt, 'MAXIMUM', w, 0.01))
    al = N.new('ShaderNodeMapRange'); al.inputs['From Min'].default_value = 0.6; al.inputs['From Max'].default_value = 1.0; L.new(gap, al.inputs['Value'])
    rim = N.new('ShaderNodeMapRange'); rim.inputs['From Min'].default_value = 2.2; rim.inputs['From Max'].default_value = 0.85; L.new(gap, rim.inputs['Value'])
    rimk = math_(nt, 'MULTIPLY', math_(nt, 'POWER', rim.outputs['Result'], 2.5), math_(nt, 'MINIMUM', math_(nt, 'MULTIPLY', op.outputs[0], 20.0), 1.0))
    # a daylight overcast: soft grey, darker where the deck is thick
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.3, 0.28, 0.27, 1); cr.color_ramp.elements[1].color = (0.78, 0.74, 0.7, 1)
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[1].position = 0.72; L.new(nz.outputs['Fac'], cr.inputs['Fac'])
    di = N.new('ShaderNodeEmission'); L.new(cr.outputs['Color'], di.inputs['Color']); di.inputs['Strength'].default_value = 1.0; di.name = 'deck'
    em = N.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (1.0, 0.9, 0.72, 1)
    L.new(math_(nt, 'MULTIPLY', rimk, 3.0), em.inputs['Strength'])
    ad = N.new('ShaderNodeAddShader'); L.new(di.outputs[0], ad.inputs[0]); L.new(em.outputs[0], ad.inputs[1])
    tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
    L.new(al.outputs['Result'], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(ad.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 1500, 120)); o = bpy.context.object; o.name = 'clouds'; o.scale = (9000, 9000, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 1500, 190)); b = bpy.context.object; b.name = 'beyond'; b.scale = (12000, 12000, 1)
    b.data.materials.append(mat_principled('beyond', (1, 1, 1), 1.0, 0, (1.0, 0.93, 0.8), 0.0)); b.visible_shadow = False
    ld = bpy.data.lights.new('seamlight', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 25.0; ld.size_y = 600.0; ld.color = (1.0, 0.9, 0.75); ld.energy = 0.0
    lo = bpy.data.objects.new('seamlight', ld); link(lo); lo.location = (0, 200, 118)

GRV = []
def graves():
    earth = mat_rough('earth', (0.34, 0.22, 0.13), (0.52, 0.37, 0.23), 0.98, 9.0, 0.8)
    stone = mat_rough('gstone', (0.33, 0.3, 0.26), (0.56, 0.51, 0.44), 0.85, 6.0, 1.0)
    tex = bpy.data.textures.new('clod', 'CLOUDS'); tex.noise_scale = 0.3; tex.noise_depth = 3
    rng = np.random.default_rng(84); pts = []
    while len(pts) < 22:
        x = GRAVES[0] + rng.normal(0, 7.0); y = GRAVES[1] + rng.normal(0, 5.0)
        if all((x - px) ** 2 + (y - py) ** 2 > 3.0 ** 2 for px, py in pts): pts.append((x, y))
    for i, (x, y) in enumerate(pts):
        rot = 0.3 + rng.normal(0, 0.3); sx, sy = 0.55 + 0.2 * rng.random(), 1.0 + 0.3 * rng.random()
        u = np.linspace(-1.35, 1.35, 40); v = np.linspace(-1.35, 1.35, 40); U, W = np.meshgrid(u, v)
        r = np.hypot(U, W)
        mound = 0.32 * np.clip(1 - r ** 2, 0, 1) ** 0.7
        q = np.maximum(np.abs(U) / 0.7, np.abs(W) / 0.82)
        cav = np.clip(1 - q ** 6, 0, 1)
        side = np.where(np.abs(U) > np.abs(W) * 0.85, 1.0, 0.35)   # the earth thrown mostly to the long sides
        pit = -1.1 * cav ** 0.4 + 0.42 * side * np.exp(-((q - 1.25) / 0.22) ** 2) * (1 + 0.5 * (fbm(U * 6, W * 6, 3, 40 + i) - 0.5))   # the hollow and the sand thrown out round it
        ca, sa = math.cos(rot), math.sin(rot)
        PX = U * sx; PY = W * sy
        X = PX * ca - PY * sa + x; Y = PX * sa + PY * ca + y
        nz = 0.05 * (fbm(U * 4 + i, W * 4, 3, i) - 0.5)
        nx = len(u); ny = len(v)
        Vb = np.stack([X.ravel(), Y.ravel(), (H(X, Y) - 0.03 + mound + nz).ravel()], 1)
        idx = np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None, :]
        Fq = np.stack([idx, idx + 1, idx + nx + 1, idx + nx], -1).reshape(-1, 4)
        o = mesh_obj('grave%d' % i, Vb, Fq, earth)
        o.shape_key_add(name='Basis'); sk = o.shape_key_add(name='open')
        sk.data.foreach_set('co', np.stack([X.ravel(), Y.ravel(), (H(X, Y) - 0.03 + pit + nz).ravel()], 1).astype(np.float32).ravel())
        hx = x - sa * (sy * 1.15) * -1; hy = y + ca * (sy * 1.15)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(hx, hy, float(H(hx, hy)) + 0.22))
        s = bpy.context.object; s.name = 'gstone%d' % i; s.scale = (0.2 + 0.06 * rng.random(), 0.1, 0.34 + 0.12 * rng.random())
        s.rotation_euler = (rng.normal(0, 0.1), rng.normal(0, 0.1), rot + rng.normal(0, 0.15))
        sd = s.modifiers.new('chip', 'DISPLACE'); sd.texture = tex; sd.strength = 0.1; sd.texture_coords = 'GLOBAL'; bpy.ops.object.shade_smooth()
        s.data.materials.append(stone)
        GRV.append((o, s, (x, y), rot, float(rng.uniform(0, 1)), s.rotation_euler.copy(), s.location.copy()))

def build():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene
    grid('floor', -260, 260, -60, 460, 420, 420, H, sand_material())
    far = grid('far', -6000, 6000, -3000, 9000, 60, 60, lambda X, Y: 0 * X - 1.2, sand_material('farsand', 0.05))
    grid('dunes', -420, 420, -100, 620, 300, 300, DUNE, sand_material('dunesand', 0.9, (0.55, 0.36, 0.2), (0.74, 0.52, 0.32)))
    clouds(); graves()
    bpy.ops.mesh.primitive_cube_add(size=2.0); o = bpy.context.object; o.name = 'dust'; o.data.materials.append(vol_material('dust', (0.86, 0.7, 0.52), 0.0)); o.hide_render = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.name = 'sky'; sky.sky_type = 'NISHITA'; sky.sun_disc = True; sky.air_density = 1.2; sky.dust_density = 1.6
    bg = w.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 0.3; w.node_tree.links.new(sky.outputs[0], bg.inputs[0])
    vs = w.node_tree.nodes.new('ShaderNodeVolumeScatter'); vs.name = 'haze'; vs.inputs['Density'].default_value = 0.00025; vs.inputs['Color'].default_value = (0.95, 0.85, 0.72, 1)
    w.node_tree.links.new(vs.outputs[0], w.node_tree.nodes['World Output'].inputs['Volume'])
    ld = bpy.data.lights.new('sun', 'SUN'); ld.angle = math.radians(1.0); ld.shadow_cascade_max_distance = 260.0; ld.shadow_cascade_count = 4; link(bpy.data.objects.new('sun', ld))
    camera(sc); render_settings(sc); sc.camera.data.clip_end = 20000
    ld2 = bpy.data.lights.new('tearsun', 'SUN'); ld2.angle = math.radians(6.0); ld2.color = (1.0, 0.92, 0.8); ld2.energy = 0.0
    ld2.shadow_cascade_max_distance = 260.0; ld2.shadow_cascade_count = 4
    t2 = bpy.data.objects.new('tearsun', ld2); link(t2); t2.rotation_euler = (math.radians(52), 0, math.radians(120))
    sc.eevee.volumetric_end = 400; sc.render.resolution_x = 540; sc.render.resolution_y = 960
