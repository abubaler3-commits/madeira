# What hangs in the air of every place: sand, sparks, rain, petals, snow, dust in the light. It lies in the full size of the film, near and far, and streams past the flight.
import numpy as np, cv2
W, H = 1080, 1920; f32 = np.float32
# kind, colour (blue, green, red), number, size, speed forwards, wind (x, y, widths a second), strength, vanishing point
D = lambda col, n=90, s=1.0, v=.16, w=(.10, .0), a=.55, vp=(.5, .42): dict(col=col, n=n, s=s, v=v, w=w, a=a, vp=vp)
SAND, GOLD, COOL, FIRE = (150, 200, 250), (140, 215, 255), (225, 215, 200), (40, 130, 255)
AIR = {
 'intro': [('dot', D(SAND, 80, .9, .12, (.22, .0), .5, (.5, .6)))], 'v1': [('dot', D(SAND, 80, .9, .15, (.12, -.05), .5, (.5, .5)))], 'v3': [('dot', D(SAND, 90, 1, .3, (.05, 0), .45, (.5, .35)))],
 'v4': [('dark', D((22, 30, 44), 60, 2.6, .30, (.02, -.12), .9, (.5, .2))), ('dot', D(SAND, 90, 1, .25, (.03, -.08), .5, (.5, .2)))], 'v5': [('dot', D((215, 225, 235), 70, .8, .2, (.25, .03), .45, (.5, .33)))],
 'v6a': [('dot', D(SAND, 140, .9, .22, (.42, -.02), .6, (.55, .3)))], 'v6b': [('dot', D(GOLD, 60, .8, .2, (.06, -.02), .45, (.65, .35)))], 'v7': [('dot', D(GOLD, 100, 1.2, .10, (.05, -.05), .65, (.7, .5))), ('petal', D((205, 190, 250), 9, 9, .12, (.10, .06), .8, (.7, .5)))],
 'v8': [('dot', D((170, 220, 255), 60, .8, .10, (.12, -.08), .45, (.5, .35))), ('dark', D((26, 20, 18), 46, 1.5, .10, (.14, -.30), .8, (.55, .45)))], 'v9': [('petal', D((150, 130, 235), 24, 10, .16, (.08, .10), .9, (.5, .48))), ('dot', D(GOLD, 40, .8, .14, (.03, -.02), .4, (.5, .48)))],
 'v10': [('dark', D((14, 14, 16), 34, 3.2, .14, (.10, -.10), .85, (.55, .35))), ('spark', D(FIRE, 16, .9, .12, (.08, -.14), .7, (.3, .5)))], 'v11': [('dark', D((20, 30, 44), 70, 3.0, .34, (.05, .10), .9, (.5, .4))), ('dot', D(SAND, 70, 1, .25, (.10, .02), .45, (.5, .4)))],
 'v12': [('spark', D(FIRE, 130, 1.2, .34, (.10, -.30), .95, (.5, .42)))], 'v13': [('dot', D(COOL, 60, .9, .14, (.35, .02), .35, (.5, .45)))], 'v14': [('dot', D(SAND, 110, .9, .12, (.50, .0), .45, (.5, .5)))],
 'v15': [('rain', D((235, 225, 215), 150, 1, .05, (.10, 2.6), .42, (.5, .4))), ('dot', D(GOLD, 90, 1.1, .10, (.04, -.06), .65, (.5, .4)))], 'v19': [('petal', D((214, 196, 252), 26, 9, .08, (.14, .16), .9, (.5, .45))), ('petal', D((50, 130, 226), 22, 10, .08, (.20, .20), .9, (.5, .45))), ('snow', D((250, 246, 240), 170, 2.0, .06, (.05, .26), .85, (.5, .4)))],
 'v20': [('dot', D(GOLD, 120, 1, .12, (.02, -.03), .65, (.5, .4)))], 'v21a': [('dot', D(GOLD, 80, .8, .08, (.02, -.02), .5, (.5, .5)))], 'v21b': [('dot', D(GOLD, 70, .8, .06, (.02, .03), .5, (.6, .4)))], 'v22': [('dot', D(COOL, 70, .9, .08, (.02, .04), .45, (.5, .4)))], 'v23': [('dot', D((170, 205, 240), 70, .9, .07, (.01, -.05), .5, (.5, .4)))],
 'v24': [('spark', D(FIRE, 120, 1.1, .26, (.14, -.22), .95, (.55, .3)))], 'v25a': [('petal', D((225, 215, 255), 14, 8, .14, (.07, .06), .85, (.5, .42))), ('dot', D((235, 245, 250), 80, .9, .15, (.03, .01), .5, (.5, .42)))], 'v25b': [('petal', D((190, 190, 250), 18, 9, .13, (.05, .07), .9, (.5, .4))), ('dot', D(GOLD, 100, 1.1, .12, (.02, -.03), .65, (.5, .4)))],
 'outro': [('dot', D((190, 225, 255), 60, .9, .06, (.03, -.02), .45, (.5, .5)))],
}
def turn(i, m, u): # some kinds come and go inside a stretch
    s = lambda a, b: float(np.clip((u-a)/(b-a), 0, 1))
    if i == 'v15': return 1-s(.42, .62) if m == 0 else s(.55, .8)
    if i == 'v19': return (1-s(.25, .42), s(.38, .5)*(1-s(.66, .8)), s(.66, .82))[m]
    if i == 'v22': return 1-.7*s(.3, .7)
    return 1.
def air(o, i, t, u, w=1.): # over the picture o: stretch i, seconds t, how far through it u, strength w
    for m, (kind, d) in enumerate(AIR.get(i, [])):
        a = d['a']*w*turn(i, m, u)
        if a < .02: continue
        r = np.random.RandomState(sum(map(ord, i))*7+m); n = d['n']; X, Y, Z, q, ph, spin = r.rand(6, n); vx, vy = d['vp'][0]*W, d['vp'][1]*H; near = r.rand(n) < .10
        def at(t):
            z = (Z-d['v']*t*(.8+.4*q)) % 1; k = 1/(.32+1.5*z); x = ((X+d['w'][0]*t*(.7+.6*ph)+.012*np.sin(t*1.3+ph*40)) % 1.0-.5)*2.6; y = ((Y+d['w'][1]*t*(.7+.6*ph)+.012*np.cos(t*1.1+q*40)) % 1.0-.5)*4.2; return vx+x*W/2*k, vy+y*W/2*k, k, np.clip(z/.10, 0, 1)*np.clip((1-z)/.25, 0, 1)
        dt = .010 if kind != 'rain' else .014; x0, y0, k, f = at(t-dt); x1, y1, _, _ = at(t+dt); jump = np.hypot(x1-x0, y1-y0); f = np.where(jump > 160, 0, f)*(.45+.55*q); x, y = (x0+x1)/2, (y0+y1)/2; sharp = np.zeros((H, W), np.uint8); soft = np.zeros((H//4, W//4), np.uint8)
        for j in np.flatnonzero((x > -40) & (x < W+40) & (y > -40) & (y < H+40) & (f > .02)):
            c = float(f[j]); s = d['s']*(.6+.8*ph[j])*k[j]
            if kind in ('dot', 'spark', 'rain', 'snow'):
                tw = 1 if kind in ('rain', 'snow') else .65+.35*np.sin(t*(2+5*q[j])+ph[j]*30); c *= tw; g = (soft, 4, 2.6) if near[j] and kind != 'rain' else (sharp, 1, 1); p = lambda x, y: (int(x/g[1]*16), int(y/g[1]*16)); b = max(1.0, 1.25*s*(1 if kind != 'spark' else 1.2))*g[2]*(3.2 if g[0] is soft else 1)/g[1]
                if kind == 'snow' or jump[j] < 2*b*g[1]: cv2.circle(g[0], p(x[j], y[j]), max(10, int(b*16)), int(255*c*(.38 if g[0] is soft else 1)), -1, cv2.LINE_AA, 4)
                else: cv2.line(g[0], p(x0[j], y0[j]), p(x1[j], y1[j]), int(255*c*(.38 if g[0] is soft else .8)), max(1, int(round(b*1.4))), cv2.LINE_AA, 4)
            else: # petals and splinters turn as they fly
                th = spin[j]*6.28+t*(1.5+3*q[j]); fl = abs(np.cos(t*(1.2+2*ph[j])+q[j]*20))*.75+.25; e = np.linspace(0, 6.283, 14 if kind == 'petal' else 6)[:-1]; R = s*(1 if kind == 'petal' else (.6+.7*np.abs(np.sin(e*3+q[j]*9)))); px, py = R*np.cos(e), R*fl*.62*np.sin(e)*(1+.35*np.cos(e) if kind == 'petal' else 1); P = np.c_[x[j]+px*np.cos(th)-py*np.sin(th), y[j]+px*np.sin(th)+py*np.cos(th)]
                if near[j]: cv2.fillPoly(soft, [np.int32(P/4*16)], int(210*c), cv2.LINE_AA, 4)
                else: cv2.fillPoly(sharp, [np.int32(P*16)], int(255*min(1, c*1.3)), cv2.LINE_AA, 4)
        M = sharp.astype(f32)
        if kind == 'spark': M = M+cv2.resize(cv2.GaussianBlur(cv2.resize(sharp, (W//4, H//4), interpolation=cv2.INTER_AREA).astype(f32), (0, 0), 2.6), (W, H))*1.6
        if soft.any(): M = np.maximum(M, cv2.resize(cv2.GaussianBlur(soft.astype(f32), (0, 0), 2.2), (W, H), interpolation=cv2.INTER_LINEAR))
        M = np.minimum(M*(a/255), 1)[..., None]; C = np.array(d['col'], f32)
        if kind in ('dark', 'petal', 'snow'): o[:] = o*(1-M)+C*M*(1 if kind == 'dark' else .35+.65*np.clip(o.mean(2, keepdims=True)/110, .35, 1))
        else: o += C*M*(1-np.clip(o, 0, 255)/300)
    return o
