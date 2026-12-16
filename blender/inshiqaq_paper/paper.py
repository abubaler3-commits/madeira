# al-Inshiqaq "Papirteatret": layered cut-paper shadow box. Every layer is a 2D silhouette cut from coloured paper,
# with torn fibre edges and a white paper core, standing at its own depth; light from above casts each layer's
# shadow onto the one behind. Frame: x in [-4.5, 4.5], z in [0, 16]; depth along +y.
import bpy, math, os
from mathutils import Vector, noise

def link(o): bpy.context.scene.collection.objects.link(o); return o
def h(*a):
    x = 0.0
    for i, v in enumerate(a): x += v * (12.9898 + 31.7 * i)
    return (math.sin(x) * 43758.5453) % 1.0
def lin(c): return tuple(x ** 2.2 for x in c)

# ---------------------------------------------------------------- paper
_PM = {}
def paper(col, glow=0.0):
    key = (tuple(round(c, 3) for c in col), glow)
    if key in _PM: return _PM[key]
    m = bpy.data.materials.new('paper'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85; b.inputs['Specular IOR Level'].default_value = 0.2
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60.0; nz.inputs['Detail'].default_value = 12; nz.inputs['Roughness'].default_value = 0.7
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    big = N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 1.2; L.new(tc.outputs['Object'], big.inputs['Vector'])
    c = lin(col); mx = N.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    rp = N.new('ShaderNodeMapRange'); rp.inputs['To Min'].default_value = 0.9; rp.inputs['To Max'].default_value = 1.08; L.new(big.outputs['Fac'], rp.inputs['Value'])
    mx.inputs[1].default_value = (*c, 1); L.new(rp.outputs['Result'], mx.inputs[2]); L.new(mx.outputs[0], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.12; bp.inputs['Distance'].default_value = 0.01
    L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Subsurface Weight'].default_value = 0.05
    if glow: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = glow
    _PM[key] = m; return m
def core(): return paper((0.96, 0.94, 0.88))

# ---------------------------------------------------------------- shapes
def resample(pts, step=0.06):
    out = []
    n = len(pts)
    for i in range(n):
        a = Vector(pts[i]); b = Vector(pts[(i + 1) % n]); k = max(1, int((b - a).length / step))
        for j in range(k): out.append(a.lerp(b, j / k))
    return out
def torn(pts, amt=0.035, seed=0):
    """Deckled edge: push every point along its normal by fine fibre noise."""
    P = resample(pts); n = len(P); out = []
    for i in range(n):
        a = P[i - 1]; b = P[(i + 1) % n]; t = (b - a); nrm = Vector((t.y, -t.x)).normalized() if t.length else Vector((0, 0))
        d = amt * (noise.noise(Vector((P[i].x * 9 + seed, P[i].y * 9, seed))) + 0.5 * noise.noise(Vector((P[i].x * 31, P[i].y * 31 + seed, 1))))
        out.append(P[i] + nrm * d)
    return out
def ridge(f, x0=-5.0, x1=5.0, bottom=-0.5, n=120):
    """Polygon under the curve z = f(x)."""
    pts = [(x0, bottom)] + [(x0 + (x1 - x0) * i / n, f(x0 + (x1 - x0) * i / n)) for i in range(n + 1)] + [(x1, bottom)]
    return pts
def circle(cx, cz, r, n=96): return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def rect(x0, z0, x1, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]

def layer(name, pts, depth, col, glow=0.0, tear=0.035, thick=0.035, seed=0, edge=True):
    """A cut-paper silhouette standing at depth y, its torn edge showing a white core."""
    P = torn(pts, tear, seed) if tear else [Vector(p) for p in pts]
    me = bpy.data.meshes.new(name); me.from_pydata([(p.x, 0.0, p.y) for p in P], [], [list(range(len(P)))]); me.update()
    o = bpy.data.objects.new(name, me); link(o); o.location = (0, depth, 0)
    me.materials.append(paper(col, glow)); me.materials.append(core())
    s = o.modifiers.new('thick', 'SOLIDIFY'); s.thickness = thick; s.offset = 1.0; s.use_rim = True; s.material_offset_rim = 1 if edge else 0
    # Blender wants consistent winding: make the face point toward the camera (-y)
    if me.polygons[0].normal.y > 0: me.flip_normals()
    return o

# ---------------------------------------------------------------- stage: box, light, camera
def stage(bg=(0.08, 0.09, 0.16)):
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*lin(bg), 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.15
    def area(nm, loc, rot, size, e, col=(1, 1, 1), shape='RECTANGLE', sy=None):
        ld = bpy.data.lights.new(nm, 'AREA'); ld.shape = shape; ld.size = size; ld.size_y = sy or size; ld.energy = e; ld.color = col
        o = bpy.data.objects.new(nm, ld); link(o); o.location = loc; o.rotation_euler = rot; return o
    # key from top-front-left so each layer drops a soft shadow on the one behind
    area('key', (-3.0, -9.0, 20.0), (math.radians(28), math.radians(-12), 0), 6.0, 2600, (1.0, 0.95, 0.88))
    area('fill', (4.0, -14.0, 6.0), (math.radians(80), 0, math.radians(15)), 8.0, 500, (0.75, 0.82, 1.0))
    cd = bpy.data.cameras.new('cam'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24.0; cd.lens = 75; cd.clip_start = 0.1; cd.clip_end = 200
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 4.0
    co = bpy.data.objects.new('cam', cd); link(co); sc.camera = co
    co.location = (0, -36, 8); co.rotation_euler = (math.radians(90), 0, 0); cd.dof.focus_distance = 38
    sc.render.engine = 'BLENDER_EEVEE'; e = sc.eevee
    e.taa_render_samples = int(os.environ.get('TAA', '24')); e.use_soft_shadows = True; e.shadow_cube_size = '2048'; e.shadow_cascade_size = '4096'
    e.use_shadow_high_bitdepth = True; e.use_gtao = True; e.gtao_distance = 0.6; e.gtao_factor = 1.4; e.use_bloom = True; e.bloom_threshold = 1.0; e.bloom_intensity = 0.08
    e.light_threshold = 0.001
    sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'Medium High Contrast'; sc.view_settings.exposure = 0.0
    sc.render.resolution_x = 540; sc.render.resolution_y = 960; sc.render.image_settings.file_format = 'PNG'
    return sc
def point(nm, loc, e, col=(1, 0.85, 0.6), r=0.5):
    ld = bpy.data.lights.new(nm, 'POINT'); ld.energy = e; ld.color = col; ld.shadow_soft_size = r
    o = bpy.data.objects.new(nm, ld); link(o); o.location = loc; return o
