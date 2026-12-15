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


# ---------------------------------------------------------------- props for verses 6, 8-9, 11-24
import props as PR
_init = {}
def em(mat, v): bpy.data.materials[mat].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
def pulse(t, a, b): return ss(a, a + 0.08, t) * (1 - ss(b, b + 0.25, t))
def props_update(k, t):
    P = PR.P
    vis = {'walk6': k == 6, 'leaves': k == 8, 'h9': k == 9, 'h11': k == 11, 'fire': k == 12, 'h13': k == 13,
           'away': k in (14, 15), 't17': k == 17, 'birds': k == 17, 'stars': k in (17, 18), 't19': k == 19, 't19s': k == 19,
           'fruit': k == 19, 'path20': k == 20, 'mihrab': k == 21, 'door22': k == 22, 'chests': k == 23, 'storm': k == 24}
    for g, on in vis.items(): show(P[g], on)
    O = bpy.data.objects
    # v6: the prints are laid one by one toward the light
    if k == 6:
        n = len(P['walk6']) - 1; a = ss(t0(6) + 0.3, t1(6) - 0.6, t)
        for i, o in enumerate(P['walk6'][:n]): o.hide_render = i > a * n
    # v8: leaves turn over one after another
    if k == 8:
        for i in range(5):
            a = ss(t0(8) + 0.4 + 0.6 * i, t0(8) + 1.3 + 0.6 * i, t)
            O['leafh%d' % i].rotation_euler = (0, -math.pi * a * 0.98, 0)
    # v9: the door opens on a warm inside
    if k == 9:
        a = ss(t0(9) + 0.5, t0(9) + 2.2, t)
        O['h9_hinge'].rotation_euler = (0, 0, -1.7 * a); O['h9_pl'].data.energy = 0.6 * a; em('h9_glow', 4 + 10 * a)
    # v11: the house falls in on itself and sinks
    if k == 11:
        if 'h11' not in _init: _init['h11'] = {o.name: (tuple(o.location), tuple(o.rotation_euler)) for o in P['h11'] if o.type == 'MESH'}
        for i, (nm, (l0, r0)) in enumerate(sorted(_init['h11'].items())):
            a = ss(t0(11) + 0.8 + 0.18 * i, t0(11) + 1.6 + 0.18 * i, t); o = O[nm]
            sx = 1 if l0[0] > 0 else -1; sy = 1 if l0[1] > 0 else -1
            if nm.endswith('_roof'): o.location = (l0[0], l0[1], l0[2] - 0.05 * a); o.rotation_euler = (0.25 * a, -0.15 * a, 0)
            else: o.location = (l0[0] + 0.02 * a * sx, l0[1] + 0.02 * a * sy, l0[2] - 0.03 * a); o.rotation_euler = (r0[0] - 1.1 * a * sy * (abs(l0[1]) > abs(l0[0])), r0[1] + 1.1 * a * sx * (abs(l0[0]) >= abs(l0[1])), r0[2])
        O['h11'].location = S.G(-0.35, -0.15, -0.03 * ss(t1(11) - 1.6, t1(11), t))
    # v12: fire in the ravine
    if k == 12:
        a = ss(t0(12), t0(12) + 0.8, t)
        fm = bpy.data.materials['firem'].node_tree.nodes
        fm['flick'].inputs['Location'].default_value = (0.3 * t, 0.0, -1.6 * t); fm['firek'].inputs[1].default_value = 160.0 * a
        for i in range(3): O['firel%d' % i].data.energy = a * (3.0 + 1.2 * math.sin(t * 13 + i * 2.1) + 0.8 * math.sin(t * 29 + i))
    # v13: a lit house; its lamps go out one by one
    if k == 13:
        for i in range(9): em('lampm%d' % i, 40.0 * (1 - ss(t0(13) + 0.8 + 0.32 * i, t0(13) + 0.9 + 0.32 * i, t)))
        g = 1 - ss(t1(13) - 0.9, t1(13) - 0.3, t); em('h13_glow', 12 * g); O['h13_pl'].data.energy = 0.5 * g
    # v14: prints lead away and the wind fills them; v15: they all come back, every one
    if k in (14, 15):
        n = len(P['away'])
        for i, o in enumerate(P['away']):
            if k == 14:
                a = ss(t0(14) + 0.2 + 1.2 * i / n, t0(14) + 0.3 + 1.2 * i / n, t); f = 1 - ss(t1(14) - 1.6 + 0.6 * i / n, t1(14) - 0.6 + 0.6 * i / n, t)
                v = a * f
            else:
                v = ss(t0(15) + 0.6 + 1.6 * i / n, t0(15) + 0.7 + 1.6 * i / n, t)
            o.hide_render = v < 0.02; o.scale = (1, 1, max(v, 0.02))
    # v17: birds fly home to the tree under the first stars
    if k == 17:
        a = u(17, t); tx, ty, tz = S.G(0.42, 0.1, 0.13)
        for i, o in enumerate(P['birds']):
            th = 2.4 + 0.5 * i + 0.3 * math.sin(i * 7); r0 = 0.9 + 0.12 * (i % 3)
            p0 = (tx + r0 * math.cos(th), ty + r0 * math.sin(th) - 0.3, tz + 0.45 + 0.05 * (i % 4))
            b = ss(0.05 * i, 0.55 + 0.05 * i, a); p1 = (tx + 0.04 * math.cos(i * 2.2), ty + 0.04 * math.sin(i * 2.2), tz + 0.01 * (i % 3))
            p = lv(p0, p1, b); o.location = (p[0], p[1], p[2] + 0.06 * math.sin(math.pi * b))
            o.rotation_euler = (0, 0.25 * math.sin(t * 30 + i), math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - math.pi / 2)
            o.scale = (1, 1, 1) if b < 0.98 else (0.6, 0.6, 0.6)
    # v19: seed -> tree -> fruit -> fruit falls (stage after stage)
    if k == 19:
        a = u(19, t); g = ss(0.12, 0.55, a)
        O['seed'].hide_render = g > 0.05
        O['t19root'].scale = (max(g, 0.001),) * 3
        for i, o in enumerate(P['fruit']):
            f = ss(0.55 + 0.01 * i, 0.68 + 0.01 * i, a); d = ss(0.8 + 0.012 * i, 0.86 + 0.012 * i, a)
            o.hide_render = f < 0.02; o.scale = (f, f, f)
            o.delta_location = (0, 0, -(o.location.z - O['t19root'].location.z - 0.004) * d)
    # v21: the sajda mark lights up over the open mushaf
    if k == 21:
        a = ss(W0[21] + 2.0, W0[21] + 4.0, t); em('sajdam', 14.0 * a); O['mlight'].data.energy = 0.25 + 0.6 * a
    # v22: the door slams shut on the light
    if k == 22:
        a = ss(t0(22) + 1.2, t0(22) + 1.45, t); O['dw_hinge'].rotation_euler = (0, 0, -1.3 * (1 - a))
        em('dwglow', 18.0 * (1 - 0.8 * a))
    # v24: storm, two strokes of lightning
    if k == 24:
        bpy.data.materials['stormm'].node_tree.nodes['map'].inputs['Location'].default_value = (0.03 * t, 0.01 * t, 0)
        f = max(pulse(t, t0(24) + 1.1, t0(24) + 1.25), pulse(t, t0(24) + 2.6, t0(24) + 2.72) * 0.8)
        O['bolt'].hide_render = f < 0.05; O['flash'].data.energy = 900.0 * f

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
    kc, rc = (1.0, 0.93, 0.84), (1.0, 0.8, 0.6)
    if k == 16: key, rl, rr, kc, rc = 10, 60, 700, (1.0, 0.55, 0.4), (1.0, 0.32, 0.14)
    if k == 17: key, rl, rr, moon = 3, 110, 20, 0.25
    if k == 21: key, rl, rr = 30, 160, 140
    if k == 23: key, rl, rr = 30, 200, 60
    if k == 24: key, rl, rr = 4, 70, 20
    bpy.data.objects['key'].data.color = kc; bpy.data.objects['rimR'].data.color = rc
    L('key', key); L('rimL', rl); L('rimR', rr); L('moonlight', moon)
    mo = bpy.data.objects['moon']; mo.hide_render = k not in (16, 18)
    mb = bpy.data.materials['moonm'].node_tree.nodes['Principled BSDF']
    if k == 16:
        mo.location = (-1.0, 3.2, lerp(0.75, 0.62, u(16, t))); mb.inputs['Emission Color'].default_value = (1.0, 0.3, 0.1, 1); mb.inputs['Emission Strength'].default_value = 8.0; mo.scale = (2.2,) * 3
    else:
        mb.inputs['Emission Color'].default_value = (0.95, 0.93, 0.85, 1); mb.inputs['Emission Strength'].default_value = 5.0; mo.scale = (1, 1, 1)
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
    props_update(k, t)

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
    elif k == 6:
        a = u(6, t); look(lv((0.3, -1.45, 0.95), (0.2, -1.2, 0.88), a), (0.0, 0.1, S.TOP), 38, 160, (0, 0, S.TOP))
    elif k == 8:
        bx, by = bR.location.x, bR.location.y
        look((bx + 0.1, by + 0.2, S.TOP + 0.13), (bx, by, S.TOP + 0.01), 80, 110)
    elif k == 9:
        x, y, z = S.G(0.3, 0.32); a = u(9, t)
        look(lv((x + 0.3, y - 0.42, z + 0.13), (x + 0.22, y - 0.32, z + 0.09), a), (x, y, z + 0.035), 55, 130)
    elif k == 11:
        x, y, z = S.G(-0.35, -0.15); a = u(11, t)
        look(lv((x - 0.35, y - 0.4, z + 0.12), (x - 0.38, y - 0.33, z + 0.12), a), (x, y, z + 0.03), 55, 130)
    elif k == 12:
        a = u(12, t); x, y, z = S.G(0.25, -0.35)
        look(lv((x + 0.45, y - 0.55, z + 0.16), (x + 0.38, y - 0.46, z + 0.13), a), (x, y, z + 0.02), 45, 140)
    elif k == 13:
        x, y, z = S.G(-0.05, 0.45); a = u(13, t)
        look(lv((x + 0.22, y + 0.45, z + 0.1), (x + 0.16, y + 0.4, z + 0.09), a), (x, y, z + 0.05), 55, 130)
    elif k == 14:
        a = u(14, t); look(lv((-0.45, 1.0, 1.05), (-0.4, 0.95, 1.0), a), (0.25, -0.2, S.TOP), 34, 150, (0.1, 0.0, S.TOP))
    elif k == 15:
        a = u(15, t); look((0.12, -0.3, lerp(2.7, 2.4, a)), (0.12, -0.05, S.TOP), 40, 200, (0.12, -0.05, S.TOP))
    elif k == 16:
        a = u(16, t); look(lv((0.55, -2.4, 0.66), (0.5, -2.2, 0.66), a), (-0.25, 0.6, 0.72), 30, 160, (0, 0, S.TOP))
    elif k == 17:
        x, y, z = S.G(0.42, 0.1); a = u(17, t)
        look(lv((x + 0.4, y - 0.75, z + 0.1), (x + 0.33, y - 0.66, z + 0.1), a), (x - 0.05, y + 0.2, z + 0.2), 34, 130, (x, y, z + 0.1))
    elif k == 19:
        a = u(19, t); orbit(lerp(-0.3, 0.35, a), 0.62, S.TOP + 0.2, (0.0, 0.05, S.TOP + 0.07), 45, 140)
    elif k == 20:
        a = u(20, t); look(lv((0.36, -1.3, S.TOP + 0.2), (0.3, -1.1, S.TOP + 0.18), a), (-0.22, 0.3, S.TOP), 32, 150)
    elif k == 21:
        x, y, z = S.G(0.0, 0.25); a = u(21, t)
        look(lv((0.08, y - 0.48, z + 0.12), (0.05, y - 0.38, z + 0.11), a), (0.0, y, z + 0.08), 55, 120)
    elif k == 22:
        x, y, z = S.G(-0.25, 0.2)
        look((x + 0.12, y - 0.45, z + 0.08), (x, y, z + 0.06), 52, 120)
    elif k == 23:
        a = u(23, t); x, y, z = S.G(0.02, -0.1)
        look(lv((x + 0.2, y - 0.4, z + 0.13), (x + 0.15, y - 0.33, z + 0.11), a), (x, y, z + 0.02), 60, 120)
    elif k == 24:
        a = u(24, t); orbit(lerp(0.55, 0.65, a), 3.0, 0.85, (0, 0, 0.8), 30, 140, (0, 0, S.TOP))
    elif k == 18:
        a = u(18, t); look((0.0, -3.3, 0.85), (0.1, 1.0, 1.15), 38, 120, (0, 0, S.TOP))
    elif k == 25 or k == 99:
        a = u(25, t) if k == 25 else 1.0
        orbit(lerp(0.0, 0.9, a), lerp(2.6, 2.4, a), lerp(1.0, 2.1, a), (0, 0, S.TOP), 34, 170)
    else:
        orbit(0.3 * k, 3.2, 1.2, (0, 0, S.TOP), 42, 160)
