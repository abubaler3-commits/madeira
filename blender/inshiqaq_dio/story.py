# al-Inshiqaq "Dioramaet": the per-frame update. Times are the recitation's word starts (data/lyrics.json).
import bpy, math
from mathutils import Vector
import set as S

W0 = [3.63, 6.18, 9.8, 12.6, 13.98, 16.45, 19.61, 27.89, 31.6, 35.63, 39.37, 44.18, 47.14, 49.17, 53.19, 55.8, 60.69, 62.99, 65.16, 67.4, 70.83, 73.32, 78.71, 81.71, 84.72, 88.13]
LEAD = 0.15; OUT = 96.4
def seg_at(t):
    if t < W0[0] - 0.4: return -1
    k = 0
    for s in range(1, len(W0)):
        if t >= W0[s] - LEAD: k = s
    return 99 if t >= OUT else k
def t0(k): return (W0[k] - LEAD) if k >= 0 else 0.0
def t1(k): return W0[k + 1] - LEAD if 0 <= k < len(W0) - 1 else OUT
def u(k, t): return min(max((t - t0(k)) / (t1(k) - t0(k)), 0.0), 1.0)
def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def ss(a, b, x): return ease((x - a) / (b - a))
def lerp(a, b, x): return a + (b - a) * x
def lv(a, b, x): return tuple(lerp(a[i], b[i], x) for i in range(len(a)))

def look(pos, tgt, lens, py=0.0, focus=None):
    # py: how far (px of 960) above frame centre the target sits; the verse text takes the lower third
    o = bpy.context.scene.camera; o.data.lens = lens
    d = (Vector(tgt) - Vector(pos)).normalized()
    fov = 2 * math.atan(12.0 / lens); a = math.atan(py / 960.0 * math.tan(fov / 2))
    right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d)
    d2 = (d * math.cos(a) - up * math.sin(a)).normalized()
    o.location = pos; o.rotation_euler = d2.to_track_quat('-Z', 'Y').to_euler()
    o.data.dof.focus_distance = (Vector(focus or tgt) - Vector(pos)).length
def orbit(ang, r, z, tgt, lens, py=0.0, focus=None):
    look((tgt[0] + r * math.sin(ang), tgt[1] - r * math.cos(ang), z), tgt, lens, py, focus)

def L(name, e): bpy.data.objects[name].data.energy = e
def show(objs, on):
    for o in objs: o.hide_render = not on

def update(t):
    k = seg_at(t)
    cn = bpy.data.materials['cloud'].node_tree.nodes
    # ---- clouds: present in the basmala and verses 1-5; the seam opens on انشقت and stays open
    op = 0.0
    if 1 <= k <= 5: op = 0.3 * ss(W0[1] + 0.3, W0[1] + 2.6, t) + 0.08 * ss(t0(2), t1(2), t)
    cn['open'].outputs[0].default_value = op
    cn['rimk'].inputs[1].default_value = 60.0 * min(op * 8, 1.0)
    cn['map'].inputs['Location'].default_value = (0.012 * t, 0.006 * t, 0.0)
    bpy.data.objects['cloud'].hide_render = not (0 <= k <= 5)
    if k in (2, 5): cn['map'].inputs['Location'].default_value = (0.012 * t0(k), 0.006 * t0(k), 0.0)   # it stands still: it has heard and obeyed
    L('beyond', 350.0 * min(op * 6, 1.0))
    L('cloudfill', 25.0 if 0 <= k <= 5 else 0.0)
    bpy.context.scene.world.node_tree.nodes['haze'].inputs['Density'].default_value = 0.06 if 1 <= k <= 5 else 0.0
    bpy.data.materials['water'].node_tree.nodes['flow'].inputs['Rotation'].default_value = (0, 0, 0.05 * t)
    # ---- base light per part of the story
    key, rl, rr, moon = 90, 260, 220, 0.0
    if k <= 0: key = 60
    elif k <= 5: key, rl, rr = 18, 160, 120
    elif 10 <= k <= 15: key, rl, rr = 25, 260, 40
    elif 16 <= k <= 18: key, rl, rr, moon = 8, 120, 80, (1.2 if k == 18 else 0.4)
    L('key', key); L('rimL', rl); L('rimR', rr); L('moonlight', moon)
    bpy.data.objects['moon'].hide_render = k != 18
    if k == 18:
        a = ss(t0(18), t1(18) - 0.4, t)
        bpy.data.objects['moon'].location = (0.2, 2.6, lerp(1.0, 2.0, a))
    # ---- mountains sink (3) and the land lies flat after
    f = ease(u(3, t)) if k == 3 else (1.0 if k > 3 else 0.0)
    m = bpy.data.objects['mountains']; m.scale = (1, 1, max(1 - f, 0.002)); m.location = (0, 0, -S.TOP * f * 0.03); m.hide_render = f > 0.995
    # ---- graves break open (4) one after another, and stay empty
    for o, s, h, r0, l0 in S.GRV:
        a = ss(t0(4) + 0.1 + h * 1.4, t0(4) + 0.55 + h * 1.4, t) if k >= 4 else 0.0
        o.data.shape_keys.key_blocks['open'].value = a
        s.rotation_euler = (r0[0] + 0.5 * a * (1 if h > 0.5 else -1), r0[1], r0[2]); s.location = (l0[0], l0[1], l0[2] - 0.004 * a)
    # ---- books
    bR, pR = S.BOOKS['R']; bB, pB = S.BOOKS['B']
    show([bR] + list(bR.children_recursive), 7 <= k <= 8)
    show([bB] + list(bB.children_recursive), k == 10)
    if 7 <= k <= 8: S.pose_book(pR, ss(W0[7] + 0.6, W0[7] + 2.6, t) if k == 7 else 1.0)
    # ---- garden (25)
    show(S.GARDEN, k >= 25 or k == 99)

    # ---- shots
    c = (0, 0, S.TOP + 0.05)
    if k < 0:
        orbit(-0.25, 4.2, 1.2, (0, 0, S.TOP * 0.8), 50, 140)
    elif k == 0:
        a = u(0, t); orbit(lerp(-0.4, -0.2, a), lerp(3.6, 3.2, a), lerp(1.3, 1.25, a), (0, 0, S.TOP * 0.95), 45, 170)
    elif k == 1:
        a = u(1, t)
        look(lv((0.5, -2.4, 0.42), (0.45, -2.2, 0.4), a), (0.0, 0.3, 1.05), 24, 60, (0, 0, 1.2))
    elif k == 2:
        a = u(2, t); orbit(lerp(-0.55, -0.6, a), 3.4, 1.05, (0, 0, 0.95), 35, 160)
    elif k == 3:
        a = u(3, t); look(lv((0.15, -1.6, 0.68), (0.1, -1.45, 0.66), a), (0.0, 0.4, S.TOP + 0.04), 40, 150)
    elif k == 4:
        gx, gy = S.GRAVES
        a = u(4, t); look(lv((gx + 0.35, gy - 0.42, S.TOP + 0.16), (gx + 0.3, gy - 0.36, S.TOP + 0.14), a), (gx, gy + 0.02, S.TOP + 0.005), 60, 160)
    elif k == 5:
        gx, gy = S.GRAVES; look((gx - 0.6, gy - 0.5, S.TOP + 0.06), (gx + 0.05, gy, S.TOP + 0.01), 50, 120)
    elif k == 7 or k == 8:
        bx, by = bR.location.x, bR.location.y
        a = u(k, t)
        if k == 7: look(lv((bx + 0.25, by - 0.3, S.TOP + 0.18), (bx + 0.2, by - 0.24, S.TOP + 0.15), a), (bx, by, S.TOP + 0.01), 70, 120)
        else: look((bx - 0.12, by - 0.2, S.TOP + 0.12), (bx, by, S.TOP + 0.01), 85, 100)
    elif k == 10:
        bx, by = bB.location.x, bB.location.y; a = u(10, t)
        look(lv((bx - 0.3, by - 0.25, S.TOP + 0.09), (bx - 0.25, by - 0.22, S.TOP + 0.08), a), (bx, by, S.TOP + 0.01), 70, 120)
    elif k == 18:
        a = u(18, t); look((0.0, -3.3, 0.85), (0.1, 1.0, 1.15), 38, 120, (0, 0, S.TOP))
    elif k == 25 or k == 99:
        a = u(25, t) if k == 25 else 1.0
        orbit(lerp(0.0, 0.9, a), lerp(2.6, 2.4, a), lerp(1.0, 2.1, a), (0, 0, S.TOP), 34, 170)
    else:
        orbit(0.3 * k, 3.2, 1.2, (0, 0, S.TOP), 42, 160)
