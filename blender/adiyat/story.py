# The shot list and the per-frame update for concept 5 (one valley, one story).
import bpy, math, numpy as np, sys
sys.path.insert(0, '/tmp/claude-0/s/596756714111/scratchpad/bl')
import valley as V
from mathutils import Vector

# word times (s) per segment, from data/lyrics.json; a segment's picture starts LEAD before its first word
W = {1: [7.11, 8.22], 2: [9.69, 10.9], 3: [12.17, 13.19], 4: [14.46, 15.15, 15.42], 5: [16.81, 17.54, 17.82],
     6: [19.03, 19.39, 20.42, 21.2], 7: [23.31, 24.0, 24.52, 25.32], 8: [26.87, 27.53, 28.02, 28.82],
     9: [30.59, 31.43, 32.54, 33.13, 34.8, 35.17, 35.78], 10: [37.57, 38.2, 38.83, 39.3, 40.01, 40.24, 40.78],
     11: [42.36, 43.25, 43.57, 43.97], 12: [45.97, 46.79, 47.22, 47.78], 13: [49.89, 50.52, 51.77, 52.71, 54.15]}
LEAD = 0.22; OUT = 57.28
def seg_at(t):
    k = -1
    if t >= 3.67 - 0.45: k = 0
    for s in range(1, 14):
        if t >= W[s][0] - LEAD: k = s
    if t >= OUT: k = 99
    return k

# ---- the herd: one line of horses running north down the valley, the same four horses from verse 1 to 5
RATE = 2.0; SCALE = 1.2; STRIDE = 2.375 * SCALE   # m per gallop cycle (the rig's planted hooves match this)
T0 = 6.9; Y0 = 80.0
def herd_y(t): return Y0 + (t - T0) * RATE * STRIDE
def place_horses(t, on):
    fr = V.HD['frames']; hoof = V.HD['hoof']
    for h in range(4):
        o = bpy.data.objects['horse%d' % h]; o.hide_render = not on
        if not on: continue
        ph = (t * RATE + h * 0.27) % 1.0; f = ph * 32; i0 = int(f) % 32; i1 = (i0 + 1) % 32; a = f - int(f)
        P = fr[i0] * (1 - a) + fr[i1] * a
        o.data.vertices.foreach_set('co', P.ravel()); o.data.update()
        x = V.HERD_X[h] + 0.3 * math.sin(t * 0.7 + h); y = herd_y(t) + V.HERD_Y[h]
        if t > 17.0:  # in the camp they spread into the midst of it, swinging round between the tents
            u = min((t - 17.0) / 1.9, 1.0); x += (h - 1.5) * 2.2 * u
        lowest = (hoof[i0, :, 2] * (1 - a) + hoof[i1, :, 2] * a).min()
        o.location = (x, y, float(V.H(x, y)) - lowest * SCALE); o.scale = (SCALE,) * 3; o.rotation_euler = (0, 0, math.pi)
def hoof_world(h, t):
    hoof = V.HD['hoof']; ph = (t * RATE + h * 0.27) % 1.0; i = int(ph * 32) % 32
    o = bpy.data.objects['horse%d' % h]; M = o.matrix_world
    return [M @ Vector(hoof[i, k]) for k in range(4)], [hoof[i, k, 2] for k in range(4)]

# ---- sparks: thin bright streaks thrown where a hoof meets flint, rebuilt every frame from seeded randoms
def sparks(t, on):
    me = bpy.data.objects['sparks'].data; me.clear_geometry()
    if not on: return
    hoof = V.HD['hoof']; verts = []; faces = []
    cam = bpy.context.scene.camera.matrix_world.translation
    for h in range(4):
        for k in range(4):
            # footfalls of leg k: the frames where its hoof is lowest
            zs = hoof[:, k, 2]; p0 = (int(np.argmin(zs)) - 2) / 32.0
            cyc = t * RATE + h * 0.27 - p0; n = math.floor(cyc); age = (cyc - n) / RATE
            if age > 0.35: continue
            tf = t - age; hw, _ = None, None
            x = V.HERD_X[h] + 0.3 * math.sin(tf * 0.7 + h); y = herd_y(tf) + V.HERD_Y[h]
            if float(V.flint(x, y)) < 0.35: continue
            side = 1 if k % 2 else -1; front = 1 if k < 2 else -1
            c = Vector((x + side * 0.12 * SCALE, y + front * 0.6 * SCALE, float(V.H(x, y)) + 0.02))
            rng = np.random.default_rng(int(n * 131 + h * 17 + k))
            for s in range(14):
                life = 0.12 + 0.22 * rng.random()
                if age > life: continue
                d = Vector((rng.normal(0, 1), rng.normal(0, 1) - 0.5, abs(rng.normal(0, 0.7)) + 0.4)).normalized() * (2.5 + 3.5 * rng.random())
                p1 = c + d * age + Vector((0, 0, -4.9 * age * age)); p0v = c + d * max(age - 0.03, 0) + Vector((0, 0, -4.9 * max(age - 0.03, 0) ** 2))
                if p1.z < c.z - 0.05: continue
                axis = (p1 - p0v); vdir = (cam - p1).normalized(); side_v = axis.cross(vdir).normalized() * 0.004
                b = len(verts); verts += [p0v - side_v, p0v + side_v, p1 + side_v, p1 - side_v]; faces.append((b, b + 1, b + 2, b + 3))
    me.from_pydata([tuple(v) for v in verts], [], faces); me.update()

# ---- dust volumes
def dust(name, on, loc=(0, 0, 0), size=(1, 1, 1), dens=0.0, t=0.0, drift=(0.0, 0.0)):
    o = bpy.data.objects[name]; o.hide_render = not on
    if not on: return
    o.location = loc; o.scale = size
    nt = o.active_material.node_tree; nt.nodes['dens'].inputs[1].default_value = dens
    nt.nodes['map'].inputs['Location'].default_value = (drift[0] * t, drift[1] * t, -0.15 * t)

# ---- sky: first light into the morning, the sun in the east (+x), climbing through the film
def sun_at(t):
    el = -1.0 + 7.0 * min(max((t - 1.0) / 6.0, 0.0), 1.0) + 0.45 * max(t - 7.0, 0.0)   # degrees
    return math.radians(el), math.radians(78.0)
def light(t):
    sc = bpy.context.scene; sky = sc.world.node_tree.nodes['sky']
    el, az = sun_at(t); sky.sun_elevation = el; sky.sun_rotation = az
    s = bpy.data.objects['sun']; s.rotation_euler = (math.pi / 2 - el, 0, az + math.pi / 2)
    s.data.energy = 4.5 * min(max((math.degrees(el) + 1.0) / 6.0, 0.0), 1.0) ** 1.5
    s.data.color = (1.0, 0.72 + 0.2 * min(math.degrees(el) / 30.0, 1.0), 0.5 + 0.38 * min(math.degrees(el) / 30.0, 1.0))
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.22 if sc.render.engine != 'CYCLES' else 0.09
    rmp = min(max((math.degrees(el) - 2.0) / 18.0, 0.0), 1.0); sc.view_settings.exposure = ((0.25 + 1.3 * (1.0 - rmp)) if sc.render.engine == 'CYCLES' else 0.0) - 0.2 - 1.1 * rmp - 0.45 * min(max((t - 44.0) / 6.0, 0.0), 1.0)

# ---- the graves rise and break (verse 9 and its repeat), the wind opens the tents (verse 10)
def graves(t):
    me = bpy.data.objects['debris'].data; me.clear_geometry(); verts = []; faces = []
    for i, (m, s, (x, y, z), rot, r) in enumerate(V.GRV):
        # verse 9: the earth heaves at بعثر (33.13); the repeat: they break open in a wave from the west row
        heave = 0.0; burst = -1.0
        if t > 33.13: heave = min((t - 33.13) / 0.9, 1.0) * (0.5 + 0.5 * r)
        tw = 39.3 + (x - (V.GRAVES[0] - 9)) * 0.08
        if t > tw: burst = t - tw
        m.location = (x, y, z - 0.05 + 0.25 * heave + (0.0 if burst < 0 else 0.1 * math.sin(min(burst * 6, 3.14))))
        m.scale = (0.55 + 0.15 * max(burst, 0) ** 0.5 * (burst >= 0), 1.05, 0.28 * (1.0 - 0.6 * min(max(burst, 0) / 0.8, 1.0)) + 0.05 * heave)
        s.rotation_euler = (0.06 * heave + (0.0 if burst < 0 else -0.9 * min(burst / 0.7, 1.0) * (0.5 + r)), 0, rot)
        if burst >= 0 and burst < 2.5:  # clods of earth thrown up
            rng = np.random.default_rng(i * 7 + 1)
            for k in range(18):
                v = Vector((rng.normal(0, 1.2), rng.normal(0, 1.2), 3.0 + 3.0 * rng.random()))
                p = Vector((x, y, z + 0.2)) + v * burst + Vector((0, 0, -4.9 * burst * burst))
                if p.z < z - 0.1: continue
                sz = 0.04 + 0.06 * rng.random(); b = len(verts)
                for dx, dy, dz in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 0.7), (0, 0, -0.7)):
                    verts.append(p + Vector((dx + 0.3 * rng.normal(), dy + 0.3 * rng.normal(), dz + 0.2 * rng.normal())) * sz * 1.3)
                faces += [(b, b + 2, b + 4), (b + 2, b + 1, b + 4), (b + 1, b + 3, b + 4), (b + 3, b, b + 4), (b + 2, b, b + 5), (b + 1, b + 2, b + 5), (b + 3, b + 1, b + 5), (b, b + 3, b + 5)]
    me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
def tents(t):
    # the wind: from 42.1 the cloth billows; at الصدور (43.97) the tents tear up from their windward edge and lift away
    for k in range(len(V.TENTS)):
        o = bpy.data.objects['tent%d' % k]; rest = np.array(o['rest']).reshape(-1, 3)
        if t < 42.0: P = rest
        else:
            u = (rest[:, 0] - rest[:, 0].min()) / (np.ptp(rest[:, 0]) + 1e-6)
            flap = 0.08 * np.sin(rest[:, 0] * 2.0 + t * 9.0 + k) * min(t - 42.0, 1.0)
            tear = max(t - (43.97 + 0.15 * k), 0.0)
            lift = (tear ** 1.6) * (0.6 + 1.4 * u) * 1.6
            P = rest.copy(); P[:, 2] += flap + lift * (1.0 + 0.3 * np.sin(rest[:, 1] * 3 + t * 6)); P[:, 0] += lift * 1.4; P[:, 1] += lift * 0.4 * np.sin(rest[:, 0])
        o.data.vertices.foreach_set('co', P.astype(np.float32).ravel()); o.data.update()

# ---- cameras: (position, target, lens mm) for each shot; the target is placed at a given height on the screen
def look(o, pos, tgt, lens, py=0.0):
    c = o.data; c.lens = lens
    d = (Vector(tgt) - Vector(pos)).normalized()
    # tilt so the target sits py (px, 1920-tall frame, + up) above centre
    fov = 2 * math.atan(12.0 / lens); a = math.atan(py / 960.0 * math.tan(fov / 2))
    right = d.cross(Vector((0, 0, 1))).normalized(); up = right.cross(d)
    d2 = (d * math.cos(a) - up * math.sin(a)).normalized()
    o.location = pos; o.rotation_euler = d2.to_track_quat('-Z', 'Y').to_euler()
def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def shot(t):
    o = bpy.context.scene.camera; G = lambda x, y, dz: (x, y, float(V.H(x, y)) + dz)
    k = seg_at(t)
    hy = herd_y(t)
    if k <= 0:   # intro and basmala: first light over the empty valley, the camp far off; a slow drift north
        u = t / 6.9; look(o, G(-14 + 4 * u, 40 + 22 * u, 9 - 2 * u), G(0, 150, 2), 30 + 10 * u, 120); return
    if k == 1:   # the herd comes on down the valley; cut on ضبحا to beside the lead horse, its breath and labour
        if t < W[1][1] - 0.05: look(o, G(-2, hy + 26, 1.4), (0.0, hy - 2, float(V.H(0, hy)) + 1.3), 85, 180)
        else: look(o, G(-8.5, hy + 3.0, 1.6), (-1.6, hy + 0.6, float(V.H(-1.6, hy)) + 1.5), 45, 150)
        return
    if k == 2:   # over the flint: low on the stones as they pass; cut on قدحا to the hooves striking fire
        if t < W[2][1] - 0.05: look(o, G(4.5, 104.5, 0.35), (0, hy - 1, float(V.H(0, hy)) + 0.9), 24, 260)
        else: look(o, G(-3.4, hy + 1.0, 0.45), (-1.6, hy, float(V.H(-1.6, hy)) + 0.35), 70, 120)
        return
    if k == 3:   # up and over the crest with the low sun behind them; cut on صبحا to the charge seen from ahead, the camp below
        if t < W[3][1] - 0.05: look(o, G(9, hy - 4, 2.5), (0, hy + 1, float(V.H(0, hy)) + 1.2), 35, 200)
        else: look(o, G(-1, hy + 16, 0.6), (0, hy, float(V.H(0, hy)) + 1.6), 50, 300)
        return
    if k == 4:   # the dust: high and wide as the plume rises off the slope; cut on نقعا into it, low, the horses dark in the dust
        if t < W[4][2] - 0.05: look(o, G(-28, hy + 6, 14), (0, hy - 3, float(V.H(0, hy)) + 1), 30, 220)
        else: look(o, G(7, hy + 7, 1.0), (0, hy - 1, float(V.H(0, hy)) + 1.4), 45, 250)
        return
    if k == 5:   # into the camp: over the tents as they come; cut on جمعا to the midst of the camp, the herd all round
        if t < W[5][2] - 0.05: look(o, G(-14, 168, 7), (0, hy, float(V.H(0, hy)) + 1), 32, 230)
        else: look(o, G(2.5, 154, 1.2), (-2, hy + 2, float(V.H(0, hy)) + 1.3), 24, 250)
        return
    if k == 6:   # the dust settles on the empty camp; a slow move into the first tent where the gifts lie untouched
        tx, ty = V.GIFTS; u = (t - (W[6][0] - LEAD)) / 4.3
        if t < W[6][3] - 0.05: look(o, G(tx + 3 - 1.5 * u, ty - 6 + 2.5 * u, 1.5 - 0.4 * u), G(tx - 0.2, ty + 0.8, 0.3), 32, 240)
        else: look(o, G(tx - 0.2 + 0.6 * u, ty - 1.4, 0.7), G(tx - 0.3, ty + 0.9, 0.12), 45, 200)
        return
    if k == 7:   # the trail of hoofprints through the camp, every one kept; low along it toward the tents
        u = (t - (W[7][0] - LEAD)) / 3.5
        if t < W[7][3] - 0.05: look(o, G(-0.5, 126 + 6 * u, 6), G(0.4, 140 + 6 * u, 0), 28, 260)
        else: look(o, G(-1.6, 131 + 1.5 * u, 0.3), G(-1.6, 146, 0.0), 40, 120)
        return
    if k == 8:   # into the second tent: the jar of gold, coins spilled on the rug; at لشديد the lens pushes in close
        jx, jy = V.HOARD; u = ease((t - (W[8][3] - 0.1)) / 1.0)
        if t < W[8][2] - 0.05: look(o, G(jx - 2.5, jy - 4.0, 1.2), G(jx + 0.4, jy + 0.3, 0.4), 35, 260)
        else: look(o, G(jx + 0.1, jy - 2.4 + 0.7 * u, 0.75 - 0.15 * u), G(jx + 0.4, jy + 0.3, 0.35), 32 + 10 * u, 200)
        return
    if k == 9:   # the graveyard at the valley's edge, quiet; at بعثر the earth heaves
        gx, gy = V.GRAVES; u = (t - (W[9][0] - LEAD)) / 6.9
        if t < W[9][3] - 0.05: look(o, G(gx - 22 + 4 * u, gy - 16, 4), G(gx, gy, 0.3), 35, 260)
        else: look(o, G(gx - 7, gy - 11, 1.4), G(gx - 1, gy, 0.4), 32, 250)
        return
    if k == 10:  # the repeat: from above, the graves break open in a wave across the rise
        gx, gy = V.GRAVES; u = (t - (W[10][0] - LEAD)) / 4.8
        look(o, G(gx - 16 + 6 * u, gy - 20, 13 - 2 * u), G(gx, gy + 1, 0), 30, 250); return
    if k == 11:  # the wind in the camp; at الصدور the tents tear away and all that was covered lies open
        look(o, G(-24, 136, 4.5), G(0, 154, 0.8), 26, 240); return
    if k == 12:  # the repeat: down in the open camp, the gold and the gifts lying bare in the sun
        jx, jy = V.HOARD; u = (t - (W[12][0] - LEAD)) / 3.9
        look(o, G(jx - 3.0 + 1.0 * u, jy - 3.6 + 0.8 * u, 1.6), G(jx + 0.2, jy + 0.2, 0.2), 30, 260); return
    if k == 13:  # one rise over the whole valley: the camp, the trail, the graves, all of it seen
        u = ease((t - (W[13][0] - LEAD)) / 7.6); gx, gy = V.GIFTS
        # from the gifts lying open in the sun, rise and turn to the opened graves on the rise beyond
        tx_ = gx - 0.2 + (60 - gx) * u; ty_ = gy + 0.9 + (184 - gy) * u
        look(o, G(gx - 0.2 - 2.6 - 2.7 * u, gy + 0.9 - 1.4 - 1.5 * u, 1.0 + 3.5 * u), (tx_, ty_, float(V.H(tx_, ty_)) + 0.1), 30 - 8 * u, 120 + 580 * u); return
    # outro: high over the valley in the morning
    u = (t - OUT) / 5.0; gx, gy = V.GIFTS; look(o, G(gx - 0.2 - 5.3 - 0.9 * u, gy + 0.9 - 2.9 - 0.5 * u, 4.5 + 0.4 * u), (60, 184, float(V.H(60, 184)) + 0.1), 22, 700)

def update(t):
    k = seg_at(t)
    light(t)
    on = 1 <= k <= 5
    place_horses(t, on)
    shot(t)
    sparks(t, k == 2)
    hy = herd_y(t)
    if 1 <= k <= 5:
        d = 0.6 + 0.25 * k
        dust('dust', True, (0.5, hy - 10, float(V.H(0, hy)) + 2.5), (7, 13, 4.5 + 0.8 * k), d * 0.35, t, (0.0, 0.3))
    elif k == 6:
        dust('dust', True, (0, 150, float(V.H(0, 150)) + 3), (30, 25, 5), 0.08 * max(1.0 - (t - 18.8) / 4.0, 0.15), t, (0.05, 0.02))
    else: dust('dust', False)
    if k == 9 and t > 33.13: dust('dust2', True, (V.GRAVES[0], V.GRAVES[1], float(V.H(*V.GRAVES)) + 2), (13, 11, 4), 0.25 * min((t - 33.13) / 1.2, 1.0), t, (0.1, 0.0))
    elif k == 10 and t > 39.3: dust('dust2', True, (V.GRAVES[0], V.GRAVES[1], float(V.H(*V.GRAVES)) + 2), (13, 11, 5), 0.3 * min((t - 39.3) / 1.0, 1.0), t, (0.1, 0.0))
    elif k == 11 and t > 43.9: dust('dust2', True, (0, 154, float(V.H(0, 154)) + 2), (28, 20, 4), 0.12, t, (0.6, 0.1))
    else: dust('dust2', False)
    graves(t)
    tents(t)
