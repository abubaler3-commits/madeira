# al-Inshiqaq, Blender: the shot list and the per-frame update. One valley; each verse shows what it says.
import bpy, math, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world as V
from mathutils import Vector, Euler

# first word of every segment (data/lyrics.json); a verse's picture starts LEAD before it
W0 = [3.63, 6.18, 9.8, 12.6, 13.98, 16.45, 19.61, 27.89, 31.6, 35.63, 39.37, 44.18, 47.14, 49.17, 53.19, 55.8, 60.69, 62.99, 65.16, 67.4, 70.83, 73.32, 78.71, 81.71, 84.72, 88.13]
WS = {4: [13.98, 14.44, 14.96, 15.64], 6: [19.61, 20.29, 21.5, 22.21, 23.5, 24.02, 24.32, 24.8, 25.45]}
LEAD = 0.22; OUT = 96.4
def seg_at(t):
    k = -1
    if t >= W0[0] - 0.45: k = 0
    for s in range(1, len(W0)):
        if t >= W0[s] - LEAD: k = s
    if t >= OUT: k = 99
    return k
def t0(k): return W0[k] - LEAD
def t1(k): return W0[k + 1] - LEAD if k + 1 < len(W0) else OUT
def u(k, t): return min(max((t - t0(k)) / (t1(k) - t0(k)), 0.0), 1.0)
def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def ss(a, b, x): return ease((x - a) / (b - a))
def mix(a, b, x): return tuple(a[i] + (b[i] - a[i]) * x for i in range(len(a)))

# ---- camera: position, target, lens; the target sits py px above the frame centre (the verse text is in the lower half)
def look(pos, tgt, lens, py=260.0):
    o = bpy.context.scene.camera; o.data.lens = lens
    d = (Vector(tgt) - Vector(pos)).normalized()
    fov = 2 * math.atan(12.0 / lens); a = math.atan(py / 960.0 * math.tan(fov / 2))
    right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d)
    d2 = (d * math.cos(a) - up * math.sin(a)).normalized()
    o.location = pos; o.rotation_euler = d2.to_track_quat('-Z', 'Y').to_euler()
def G(x, y, dz): return (x, y, float(V.H(x, y)) + dz)

# ---- light: sun elevation (deg) and azimuth; strength of sky and sun follow the elevation
def set_sun(elev, azim, sky_str=0.4, sun_e=None):
    w = bpy.context.scene.world; sky = w.node_tree.nodes['sky']
    sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.radians(azim)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = sky_str
    s = bpy.data.objects['sun']; s.rotation_euler = Euler((math.radians(90 - elev), 0, math.radians(azim)), 'XYZ')
    s.data.energy = sun_e if sun_e is not None else max(0.0, min(4.0, elev * 0.6))

def update(t):
    k = seg_at(t)
    cm = bpy.data.materials['clouds'].node_tree.nodes
    # ---- the sky splits (1), holds open, obedient (2), stays torn through 5
    open_ = 0.0
    if 1 <= k <= 5: open_ = 0.42 * ease((t - W0[1]) / (t1(1) - W0[1] + 1.4)) if t < t0(2) + 1.4 else 0.42
    cm['open'].outputs[0].default_value = open_
    cm['glow'].outputs[0].default_value = 1.0 if open_ > 0 else 0.0
    bpy.data.objects['clouds'].hide_render = not (0 <= k <= 5)
    bpy.data.objects['beyond'].hide_render = not (1 <= k <= 5)
    bpy.data.materials['beyond'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 2.5 * min(open_ * 8, 1.0)
    bpy.data.objects['seamlight'].data.energy = float(os.environ.get('SEAM', '1.2e5')) * min(open_ * 4, 1.0)
    # ---- the mountains sink and the land is stretched flat (3), and stay so
    f = ease(u(3, t)) if k == 3 else (1.0 if k > 3 else 0.0)
    mo = bpy.data.objects['mountains']; mo.scale = (1, 1, max(1.0 - f, 0.02)); mo.location = (0, 0, -1.2 * f)
    # ---- the graves break open one after another (4) and stay empty
    for i, (o, h) in enumerate(V.GRV):
        o.data.shape_keys.key_blocks['open'].value = ss(t0(4) + 0.3 + h * 1.4, t0(4) + 0.9 + h * 1.4, t) if k >= 4 else 0.0
    bpy.data.objects['footprints'].hide_render = not (k == 6)
    # ---- light per verse
    bpy.data.objects['moonlight'].data.energy = 0.0
    if k <= 5:
        set_sun(-5.0, 20.0, 0.55, 0.0); m = bpy.data.objects['moonlight']; m.data.energy = 0.9; m.rotation_euler = Euler((math.radians(55), 0, math.radians(200)), 'XYZ')
    elif k == 6: set_sun(-1.0 + 4.0 * u(6, t), 0.0, 0.6)
    # ---- shots
    if k <= 0:   # intro, basmala: the valley at blue hour under a heavy ceiling, mountains all round
        a = ease(t / 6.0); look((0, -90 + 20 * a, 34 - 4 * a), (0, 260, 30), 26, 140)
    elif k == 1:  # إذا السماء انشقت: from the valley floor, straight up at the ceiling as it tears; then wide, the light on the land
        if t < W0[1] + 1.6: look(G(14, 60, 1.6), (0, 280, 140), 16, 120)
        else: a = ease((t - W0[1] - 1.6) / 2.0); look((-110 + 10 * a, -60, 46), (0, 260, 40), 22, 120)
    elif k == 2:  # وأذنت لربها وحقت: down the length of the open seam; it holds, still and exact
        a = ease(u(2, t)); look(G(-2, -30 + 6 * a, 3), (0, 420, 150), 17, 0)
    elif k == 3:  # وإذا الأرض مدت: high and wide: the mountains sink and the land runs flat to every side
        a = ease(u(3, t)); look((-150 - 20 * a, -110, 70 + 10 * a), (0, 260, 0), 20, 160)
    elif k == 4:  # وألقت ما فيها وتخلت: the graveyard at the edge: the graves break open, empty
        gx, gy = V.GRAVES; a = ease(u(4, t))
        if t < WS[4][2]: look(G(gx - 6, gy - 30 + 4 * a, 5.0), G(gx, gy, 0.0), 30, 160)
        else: look(G(gx + 3, gy - 12, 2.2), G(gx - 2, gy, 0.0), 28, 120)
    elif k == 5:  # وأذنت لربها وحقت: the emptied, levelled land lies still under the torn sky
        a = ease(u(5, t)); look(G(40, -40 + 3 * a, 2.5), (0, 360, 25), 32, 200)
    elif k == 6:  # إنك كادح إلى ربك كدحاً فملاقيه: footprints going on across the plain, toward the dawn
        a = u(6, t)
        if t < WS[6][4]: look(G(0.5, -16 + 6 * a, 1.1), G(0, 60, 0.4), 30, 120)
        else: look(G(7, -24 + 8 * a, 9), G(1, 80, 0), 28, 220)
    else: look((0, -90, 34), (0, 260, 30), 26, 140)
