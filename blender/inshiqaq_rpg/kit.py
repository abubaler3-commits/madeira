# al-Inshiqaq "RPG-verdenen": stylised toon kit (cel shading, ink outlines, faceted low-poly shapes).
import bpy, bmesh, math, numpy as np
from mathutils import Vector, noise

def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh_obj(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); link(o)
    if mat: me.materials.append(mat)
    return o
def h(*a):  # deterministic hash -> 0..1
    x = 0.0
    for i, v in enumerate(a): x += v * (12.9898 + 31.7 * i)
    return (math.sin(x) * 43758.5453) % 1.0

# ---------------------------------------------------------------- materials
OUT = {}
def outline_mat(col=(0.03, 0.018, 0.015)):
    if col in OUT: return OUT[col]
    m = bpy.data.materials.new('ink'); m.use_nodes = True; N = m.node_tree.nodes
    N.remove(N['Principled BSDF']); e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1)
    m.node_tree.links.new(e.outputs[0], N['Material Output'].inputs[0]); m.use_backface_culling = True; OUT[col] = m; return m
def lin(c): return tuple(x ** 2.2 for x in c)
def toon(name, col, shade=None, hi=None, emis=None, es=0.0):
    """Painted shading: shade / base / highlight blended softly by the light that reaches the surface (colours given in sRGB)."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    shade = shade or tuple(c * 0.48 for c in (col[0] * 0.85, col[1] * 0.9, col[2] * 1.15))
    hi = hi or tuple(min(c * 1.18 + 0.03, 1) for c in col)
    col, shade, hi = lin(col), lin(shade), lin(hi)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    N.remove(N['Principled BSDF']); out = N['Material Output']
    d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1)
    s2r = N.new('ShaderNodeShaderToRGB'); L.new(d.outputs[0], s2r.inputs[0])
    bw = N.new('ShaderNodeRGBToBW'); L.new(s2r.outputs[0], bw.inputs[0])
    r = N.new('ShaderNodeValToRGB'); r.name = 'ramp'; r.color_ramp.interpolation = 'EASE'; L.new(bw.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0.0; e[0].color = (*shade, 1); e[1].position = 0.38; e[1].color = (*col, 1)
    x = e.new(0.95); x.color = (*hi, 1)
    em = N.new('ShaderNodeEmission'); L.new(r.outputs[0], em.inputs[0]); em.name = 'body'
    if emis:
        e2 = N.new('ShaderNodeEmission'); e2.name = 'glow'; e2.inputs[0].default_value = (*lin(emis), 1); e2.inputs[1].default_value = es
        ad = N.new('ShaderNodeAddShader'); L.new(em.outputs[0], ad.inputs[0]); L.new(e2.outputs[0], ad.inputs[1]); L.new(ad.outputs[0], out.inputs[0])
    else: L.new(em.outputs[0], out.inputs[0])
    return m
def glow(name, col, s):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; N.remove(N['Principled BSDF'])
    e = N.new('ShaderNodeEmission'); e.name = 'glow'; e.inputs[0].default_value = (*lin(col), 1); e.inputs[1].default_value = s
    m.node_tree.links.new(e.outputs[0], N['Material Output'].inputs[0]); return m

def ink(o, w=0.02, col=(0.03, 0.018, 0.015)):
    w *= 0.4
    """Inverted-hull outline."""
    if o.type not in ('MESH', 'CURVE', 'FONT'): return o
    if o.type == 'MESH':
        o.data.materials.append(outline_mat(col)); s = o.modifiers.new('ink', 'SOLIDIFY'); s.thickness = -w; s.use_flip_normals = True
        s.material_offset = len(o.data.materials) - 1; s.use_rim = False
    return o

# ---------------------------------------------------------------- primitives (each returns an object, outlined)
def _prim(op, name, loc, mat, w=0.02, **kw):
    op(location=loc, **kw); o = bpy.context.object; o.name = name
    if mat: o.data.materials.append(mat)
    return ink(o, w)
def box(name, loc, size, mat, rot=(0, 0, 0), w=0.02, bevel=0.0):
    o = _prim(bpy.ops.mesh.primitive_cube_add, name, loc, mat, w, size=1.0); o.scale = size; o.rotation_euler = rot
    if bevel: b = o.modifiers.new('bv', 'BEVEL'); b.width = bevel; b.segments = 1; o.modifiers.move(len(o.modifiers) - 1, 0)
    return o
def ball(name, loc, r, mat, sub=1, w=0.02, scale=(1, 1, 1)):
    o = _prim(bpy.ops.mesh.primitive_ico_sphere_add, name, loc, mat, w, subdivisions=sub, radius=r); o.scale = scale; return o
def cyl(name, loc, r, d, mat, n=8, w=0.02, rot=(0, 0, 0), r2=None):
    if r2 is None: o = _prim(bpy.ops.mesh.primitive_cylinder_add, name, loc, mat, w, vertices=n, radius=r, depth=d)
    else: o = _prim(bpy.ops.mesh.primitive_cone_add, name, loc, mat, w, vertices=n, radius1=r, radius2=r2, depth=d)
    o.rotation_euler = rot; return o

# ---------------------------------------------------------------- a floating island: faceted top, rocky cone below
def island(name, c, r, top_mat, rock_mat, seed=0, bumps=0.25, depth=None, flat=0.0):
    depth = depth or r * 1.3; rings = 9; seg = 28; V = []; F = []
    def edge(a): return r * (1 + 0.12 * math.sin(3 * a + seed) + 0.07 * math.sin(7 * a + 2 * seed))
    V.append((c[0], c[1], c[2]))
    for i in range(1, rings + 1):
        for j in range(seg):
            a = 2 * math.pi * j / seg; rr = edge(a) * i / rings
            x = c[0] + rr * math.cos(a); y = c[1] + rr * math.sin(a)
            z = c[2] + bumps * (1 - flat) * (noise.noise(Vector((x * 0.35 + seed, y * 0.35, 0))) * (1 - (i / rings) ** 3))
            V.append((x, y, z))
    for j in range(seg): F.append((0, 1 + j, 1 + (j + 1) % seg))
    for i in range(1, rings):
        for j in range(seg):
            a0 = 1 + (i - 1) * seg + j; a1 = 1 + (i - 1) * seg + (j + 1) % seg
            F.append((a0, a0 + seg, a1 + seg, a1))
    top = mesh_obj(name, V, F, top_mat); ink(top, 0.03)
    # rock underside: rings shrinking downwards to a jagged point
    V = []; F = []; lv = 5
    for i in range(lv):
        f = 1 - i / lv; zz = c[2] - 0.12 - depth * (i / lv) ** 1.25
        for j in range(seg):
            a = 2 * math.pi * j / seg; rr = edge(a) * (f ** 0.8) * (1 + 0.12 * (h(i, j, seed) - 0.5)) * 1.01
            V.append((c[0] + rr * math.cos(a), c[1] + rr * math.sin(a), zz if i else c[2] - 0.02))
    V.append((c[0] + 0.2, c[1] - 0.1, c[2] - depth * 1.15))
    for i in range(lv - 1):
        for j in range(seg): F.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    tip = len(V) - 1
    for j in range(seg): F.append(((lv - 1) * seg + j, (lv - 1) * seg + (j + 1) % seg, tip))
    rk = mesh_obj(name + '_rock', V, F, rock_mat); ink(rk, 0.03)
    return top, rk
def ground_z(top, x, y):
    # height of the island top under (x, y): cast a ray down
    dg = bpy.context.evaluated_depsgraph_get(); ok, loc, *_ = bpy.context.scene.ray_cast(dg, Vector((x, y, 50)), Vector((0, 0, -1)))
    return loc.z if ok else 0.0

# ---------------------------------------------------------------- stylised props
def tree(name, loc, s=1.0, leaf=None, seed=0, kind='round'):
    M = mats(); out = []
    out.append(cyl(name + '_t', (loc[0], loc[1], loc[2] + 0.45 * s), 0.09 * s, 0.9 * s, M['bark'], 6, 0.015, r2=0.05 * s))
    lm = leaf or M['leaf']
    if kind == 'pine':
        for i in range(3): out.append(cyl(name + '_c%d' % i, (loc[0], loc[1], loc[2] + (0.75 + 0.38 * i) * s), (0.5 - 0.12 * i) * s, 0.6 * s, lm, 7, 0.02, r2=0.0))
    else:
        for i in range(3):
            a = 2.1 * i + seed; rr = 0.18 * s
            out.append(ball(name + '_l%d' % i, (loc[0] + rr * math.cos(a), loc[1] + rr * math.sin(a), loc[2] + (1.0 + 0.12 * (i % 2)) * s), (0.36 - 0.04 * i) * s, lm, 2, 0.02))
        out.append(ball(name + '_lt', (loc[0], loc[1], loc[2] + 1.3 * s), 0.27 * s, lm, 2, 0.02))
    for i in range(4):  # grass tufts at the foot
        a = 1.7 * i + seed; out.append(cyl(name + '_g%d' % i, (loc[0] + 0.3 * s * math.cos(a), loc[1] + 0.3 * s * math.sin(a), loc[2] + 0.06 * s), 0.07 * s, 0.14 * s, mats()['tuft'], 5, 0.008, r2=0.0))
    return out
def rock(name, loc, s, seed=0):
    o = ball(name, loc, s, mats()['rock'], 1, 0.015, (1, 0.85 + 0.3 * h(seed), 0.6 + 0.2 * h(seed, 1))); o.rotation_euler = (0.2 * h(seed, 2), 0.2, 6.28 * h(seed, 3)); return o
def house(name, loc, rot=0.0, s=1.0, wall=None, roof=None, lit=True):
    M = mats(); out = []; W, D, H = 1.0 * s, 0.8 * s, 0.7 * s
    root = bpy.data.objects.new(name, None); link(root); root.location = loc; root.rotation_euler = (0, 0, rot)
    def add(o): o.parent = root; out.append(o); return o
    add(box(name + '_w', (0, 0, H / 2), (W, D, H), wall or M['wall'], bevel=0.02))
    # gabled roof: a prism
    rf = mesh_obj(name + '_r', [(-W / 2 - 0.1 * s, -D / 2 - 0.12 * s, H), (W / 2 + 0.1 * s, -D / 2 - 0.12 * s, H), (W / 2 + 0.1 * s, D / 2 + 0.12 * s, H),
                                (-W / 2 - 0.1 * s, D / 2 + 0.12 * s, H), (-W / 2 - 0.1 * s, 0, H + 0.45 * s), (W / 2 + 0.1 * s, 0, H + 0.45 * s)],
                  [(0, 1, 5, 4), (3, 4, 5, 2), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)], roof or M['roof']); ink(rf, 0.02); add(rf)
    wm = M['window'] if lit else M['dark']
    add(box(name + '_d', (0.0, -D / 2 - 0.01, 0.24 * s), (0.24 * s, 0.03, 0.46 * s), M['door']))
    for sx in (-1, 1): add(box(name + '_win%d' % sx, (sx * 0.32 * s, -D / 2 - 0.01, 0.42 * s), (0.16 * s, 0.03, 0.16 * s), wm, w=0.012))
    return root, out

_M = {}
def mats():
    if _M: return _M
    _M.update(
        grass=toon('grass', (0.36, 0.55, 0.22), (0.13, 0.26, 0.16), (0.55, 0.72, 0.3)),
        dry=toon('dry', (0.72, 0.58, 0.34), (0.38, 0.27, 0.22), (0.88, 0.75, 0.48)),
        rock=toon('rock', (0.46, 0.4, 0.36), (0.2, 0.17, 0.2), (0.62, 0.56, 0.5)),
        cliff=toon('cliff', (0.55, 0.42, 0.32), (0.25, 0.17, 0.18), (0.7, 0.56, 0.42)),
        bark=toon('bark', (0.36, 0.22, 0.13), (0.16, 0.09, 0.08)),
        leaf=toon('leaf', (0.27, 0.5, 0.25), (0.09, 0.22, 0.17), (0.45, 0.68, 0.3)),
        wall=toon('wall', (0.92, 0.84, 0.68), (0.5, 0.42, 0.42), (1.0, 0.95, 0.82)),
        roof=toon('roof', (0.72, 0.3, 0.2), (0.35, 0.12, 0.13), (0.88, 0.45, 0.28)),
        door=toon('door', (0.38, 0.22, 0.12), (0.18, 0.09, 0.07)),
        window=glow('window', (1.0, 0.75, 0.35), 6.0),
        dark=toon('darkwin', (0.08, 0.07, 0.09), (0.03, 0.03, 0.04)),
        gold=toon('gold', (0.95, 0.7, 0.25), (0.5, 0.3, 0.12), (1.0, 0.9, 0.55)),
        stone=toon('stone', (0.78, 0.74, 0.68), (0.4, 0.38, 0.42), (0.92, 0.9, 0.84)),
        cloud=toon('cloud', (0.95, 0.93, 0.96), (0.62, 0.62, 0.78), (1.0, 1.0, 1.0)),
        water=toon('water', (0.3, 0.62, 0.78), (0.14, 0.3, 0.48), (0.7, 0.9, 0.95)),
        soil=toon('soil', (0.42, 0.28, 0.18), (0.18, 0.1, 0.09), (0.55, 0.38, 0.24)),
        tuft=toon('tuft', (0.42, 0.62, 0.25), (0.16, 0.3, 0.16), (0.62, 0.8, 0.35)),
        flower=toon('flower', (0.98, 0.85, 0.45), (0.6, 0.4, 0.25)),
        paper=toon('paper', (0.96, 0.92, 0.8), (0.6, 0.55, 0.5), (1, 1, 0.94)),
    )
    return _M

# ---------------------------------------------------------------- sky, light, camera, render
def setup(sky=((0.98, 0.78, 0.55), (0.45, 0.62, 0.9), (0.12, 0.2, 0.45))):
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links
    tc = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sp.inputs[0])
    r = N.new('ShaderNodeValToRGB'); r.name = 'skyramp'; L.new(sp.outputs['Z'], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0.0; e[0].color = (*lin(sky[0]), 1); e[1].position = 0.6; e[1].color = (*lin(sky[2]), 1)
    m = e.new(0.18); m.color = (*lin(sky[1]), 1)
    bg = N['Background']; L.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.0
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 3.2; ld.angle = math.radians(3); ld.color = (1.0, 0.95, 0.88)
    so = bpy.data.objects.new('sun', ld); link(so); so.rotation_euler = (math.radians(50), math.radians(10), math.radians(35))
    for nm, en, col, rot in (('fill', 0.9, (0.55, 0.7, 1.0), (math.radians(-60), 0, math.radians(200))), ('rim', 2.2, (1.0, 0.72, 0.45), (math.radians(-75), 0, math.radians(-20)))):
        l2 = bpy.data.lights.new(nm, 'SUN'); l2.energy = en; l2.color = col; l2.angle = math.radians(20); l2.use_shadow = False
        o2 = bpy.data.objects.new(nm, l2); link(o2); o2.rotation_euler = rot
    cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24.0; cd.clip_start = 0.05; cd.clip_end = 500
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 5.6
    co = bpy.data.objects.new('cam', cd); link(co); sc.camera = co
    sc.render.engine = 'BLENDER_EEVEE'; ev = sc.eevee
    import os
    ev.taa_render_samples = int(os.environ.get('TAA', '16')); ev.use_soft_shadows = True; ev.use_bloom = True; ev.bloom_intensity = 0.05; ev.bloom_threshold = 1.2
    ev.shadow_cascade_size = '4096'; ev.shadow_cube_size = '1024'; ev.use_shadow_high_bitdepth = True
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0.0
    sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False
    ev.use_gtao = True; ev.gtao_distance = 0.6; ev.gtao_factor = 1.2
    # aerial depth: far things melt into the horizon colour
    sc.view_layers[0].use_pass_mist = True; sc.view_layers[0].use_pass_z = True; w.mist_settings.start = 8; w.mist_settings.depth = 60; w.mist_settings.falloff = 'QUADRATIC'
    sc.use_nodes = True; T = sc.node_tree; T.nodes.clear()
    rl = T.nodes.new('CompositorNodeRLayers'); mx = T.nodes.new('CompositorNodeMixRGB'); mx.name = 'mist'; mx.inputs[2].default_value = (*lin(sky[0]), 1)
    lt = T.nodes.new('CompositorNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = 400.0; T.links.new(rl.outputs['Depth'], lt.inputs[0])
    mm = T.nodes.new('CompositorNodeMath'); mm.operation = 'MULTIPLY'; mm.name = 'mistk'; T.links.new(rl.outputs['Mist'], mm.inputs[0]); T.links.new(lt.outputs[0], mm.inputs[1])
    mm2 = T.nodes.new('CompositorNodeMath'); mm2.operation = 'MULTIPLY'; mm2.inputs[1].default_value = 0.75; T.links.new(mm.outputs[0], mm2.inputs[0])
    T.links.new(mm2.outputs[0], mx.inputs[0]); T.links.new(rl.outputs['Image'], mx.inputs[1])
    co_ = T.nodes.new('CompositorNodeComposite'); T.links.new(mx.outputs[0], co_.inputs[0])
    return sc

def look(pos, tgt, lens, py=0.0, focus=None):
    o = bpy.context.scene.camera; o.data.lens = lens
    d = (Vector(tgt) - Vector(pos)).normalized()
    fov = 2 * math.atan(12.0 / lens); a = math.atan(py / 960.0 * math.tan(fov / 2))
    right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d)
    d2 = (d * math.cos(a) - up * math.sin(a)).normalized()
    o.location = pos; o.rotation_euler = d2.to_track_quat('-Z', 'Y').to_euler()
    o.data.dof.focus_distance = (Vector(focus or tgt) - Vector(pos)).length

def scatter(name, top, c, r, n, seed=0, avoid=None, kinds=('tuft', 'flower', 'pebble')):
    """Small life on the ground: grass tufts, flowers and pebbles (deterministic)."""
    M = mats(); out = []
    for i in range(n):
        a = 6.283 * h(i, seed, 1); rr = r * math.sqrt(h(i, seed, 2)); x = c[0] + rr * math.cos(a); y = c[1] + rr * math.sin(a)
        if avoid and avoid(x, y): continue
        z = ground_z(top, x, y); k = kinds[int(h(i, seed, 3) * len(kinds)) % len(kinds)]
        if k == 'tuft': out.append(cyl('%s_t%d' % (name, i), (x, y, z + 0.06), 0.06, 0.13, M['tuft'], 5, 0.006, r2=0.0))
        elif k == 'flower': out.append(ball('%s_f%d' % (name, i), (x, y, z + 0.05), 0.045, M['flower'], 1, 0.005))
        else: out.append(ball('%s_p%d' % (name, i), (x, y, z + 0.02), 0.05 + 0.05 * h(i, 7), M['rock'], 1, 0.006, (1, 0.8, 0.5)))
    return out
