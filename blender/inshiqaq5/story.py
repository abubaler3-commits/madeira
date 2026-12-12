# al-Inshiqaq, concept-5 manner: the shot list and the per-frame update. Each verse shows what it says.
import bpy, math, os
from mathutils import Vector, Euler
import valley as V

W0 = [3.63, 6.18, 9.8, 12.6, 13.98, 16.45, 19.61, 27.89, 31.6, 35.63, 39.37, 44.18, 47.14, 49.17, 53.19, 55.8, 60.69, 62.99, 65.16, 67.4, 70.83, 73.32, 78.71, 81.71, 84.72, 88.13]
LEAD = 0.22; OUT = 96.4
def seg_at(t):
    k = 0 if t >= W0[0] - 0.45 else -1
    for s in range(1, len(W0)):
        if t >= W0[s] - LEAD: k = s
    return 99 if t >= OUT else k
def t0(k): return W0[k] - LEAD if k > 0 else 0.0
def t1(k): return W0[k + 1] - LEAD if k + 1 < len(W0) else OUT
def u(k, t): return min(max((t - t0(k)) / (t1(k) - t0(k)), 0.0), 1.0)
def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def ss(a, b, x): return ease((x - a) / (b - a))
def lerp(a, b, x): return a + (b - a) * x
def lv(a, b, x): return tuple(lerp(a[i], b[i], x) for i in range(len(a)))

def look(pos, tgt, lens, py=240.0):
    o = bpy.context.scene.camera; o.data.lens = lens
    d = (Vector(tgt) - Vector(pos)).normalized()
    fov = 2 * math.atan(12.0 / lens); a = math.atan(py / 960.0 * math.tan(fov / 2))
    right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d)
    d2 = (d * math.cos(a) - up * math.sin(a)).normalized()
    o.location = pos; o.rotation_euler = d2.to_track_quat('-Z', 'Y').to_euler()
def G(x, y, dz): return (x, y, float(V.H(x, y)) + dz)

def light(elev, azim, sky_str, sun_e):
    w = bpy.context.scene.world; sky = w.node_tree.nodes['sky']
    sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.radians(azim)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = sky_str
    s = bpy.data.objects['sun']; s.rotation_euler = Euler((math.radians(90 - elev), 0, math.radians(azim)), 'XYZ'); s.data.energy = sun_e

def dust(on, loc=(0, 0, 0), size=(1, 1, 1), dens=0.0, t=0.0):
    o = bpy.data.objects['dust']; o.hide_render = not on
    if not on: return
    o.location = loc; o.scale = size
    nt = bpy.data.materials['dust'].node_tree
    nt.nodes['dens'].inputs[1].default_value = dens
    nt.nodes['map'].inputs['Location'].default_value = (0.03 * t, 0.01 * t, -0.04 * t)

def update(t):
    k = seg_at(t)
    cm = bpy.data.materials['clouds'].node_tree.nodes
    # ---- the sky: clear morning in the basmala; overcast deck that tears (1) and holds open (2..5)
    op = 0.0
    if k == 1: op = 0.5 * ss(W0[1] - 0.1, t1(1) + 0.4, t)
    elif k == 2: op = lerp(0.5 * ss(W0[1] - 0.1, t1(1) + 0.4, t0(2)), 0.6, ss(t0(2), t1(2), t))
    elif 3 <= k <= 5: op = 0.6
    cm['open'].outputs[0].default_value = op
    bpy.data.objects['clouds'].hide_render = not (1 <= k <= 5)
    bpy.data.objects['beyond'].hide_render = not (1 <= k <= 5)
    bpy.data.materials['beyond'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6.0 * min(op * 10, 1.0)
    bpy.data.objects['seamlight'].data.energy = 0.0
    bpy.data.objects['tearsun'].data.energy = 3.0 * min(op * 4, 1.0)
    if k <= 0: light(9, 200, 0.35, 3.2)                 # morning, low sun across the valley
    elif k <= 5: light(16, 115, 0.22, 2.6)              # a veiled low sun under the deck: relief on the sand
    elif k == 6: light(3.0, 180, 0.3, 1.6)               # a long day's end: low sun ahead of the walker
    else: light(14, 200, 0.35, 3.0)
    # ---- the dunes sink (3) and the land lies flat after
    f = ease(u(3, t)) if k == 3 else (1.0 if k > 3 else 0.0)
    du = bpy.data.objects['dunes']; du.scale = (1, 1, max(1.0 - f, 0.01)); du.location = (0, 0, -3.5 * f); du.hide_render = f > 0.99
    # ---- the graves break open (4) one after another and stay empty
    for o, s, (x, y), rot, h, r0, l0 in V.GRV:
        a = ss(t0(4) + 0.15 + h * 1.5, t0(4) + 0.65 + h * 1.5, t) if k >= 4 else 0.0
        o.data.shape_keys.key_blocks['open'].value = a
        s.rotation_euler = (r0[0] + 0.35 * a * (1 if h > 0.5 else -1), r0[1] + 0.25 * a, r0[2])
        s.location = (l0[0], l0[1], l0[2] - 0.12 * a)
    if k == 4: dust(True, (V.GRAVES[0], V.GRAVES[1], float(V.H(*V.GRAVES)) + 2.5), (17, 13, 4.0 + 2 * u(4, t)), 0.22 * ss(t0(4) + 0.2, t0(4) + 1.0, t), t)
    elif k == 5: dust(True, (V.GRAVES[0], V.GRAVES[1], float(V.H(*V.GRAVES)) + 1.5), (19, 15, 3.0), 0.08 * (1 - ss(t0(5), t0(5) + 1.5, t)), t)
    else: dust(False)
    # ---- the footprints (6): made one after another toward the horizon
    bpy.data.materials['sand'].node_tree.nodes['reveal'].outputs[0].default_value = lerp(-18, 220, ss(t0(6), t1(6) - 0.6, t)) if k == 6 else (-1000.0 if k < 6 else 1000.0)

    # ---- shots
    gx, gy = V.GRAVES
    if k <= 0:
        a = min(max((t - 3.0) / 3.0, 0), 1)
        look(G(lerp(-14, -10, a), 10, 7), G(12, 220, 4), 28, 260)
    elif k == 1:
        a = u(1, t)
        if a < 0.55: look(G(2, 20, 1.6), (lerp(-12, -4, a / 0.55), lerp(150, 175, a / 0.55), 120), 20, 80)   # straight up into the tearing deck
        else: look(G(-26, -10, 14), G(5, 200, 20), 24, 260)                                                    # wide: the tear over the valley
    elif k == 2:
        a = u(2, t)
        look(G(lerp(40, 34, a), lerp(-30, -24, a), 40), G(0, 230, 40), 22, 300)   # high: the sky stands open and still
    elif k == 3:
        a = u(3, t)
        look(G(0, 40, 2.0), G(0, 320, lerp(16, 4, a)), lerp(55, 42, a), 200)        # telephoto to the dunes as they go down
    elif k == 4:
        a = u(4, t)
        if a < 0.5: look(G(gx - 3, gy - 9, 1.6), G(gx + 1, gy + 2, 0.2), 30, 200)
        else: look(G(gx - 16, gy - 22, 7), G(gx, gy, 0.5), 32, 230)
    elif k == 5:
        a = u(5, t)
        look(G(gx + lerp(-9, -6, a), gy - 6, 0.7), G(gx + 6, gy + 14, 0.4), 24, 160)  # down among the empty graves
    elif k == 6:
        a = u(6, t)
        if a < 0.5: look(G(0.4, -24, 1.4), G(0, 60, 0.6), 26, 200)                  # the prints going away from us
        else: look(G(lerp(9, 7, (a - 0.5) / 0.5), -14, lerp(4, 6, (a - 0.5) / 0.5)), G(0, 70, 0), 30, 230)
    else:
        look(G(-10, -30, 6), G(0, 200, 5), 30, 260)
