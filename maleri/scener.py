# What happens on every stretch of the journey, made by hand: the camera flies through the depth of the picture while the things in it move.  scener.py OUT_FOLDER PICTURES DEPTHS [id...]
# The generator (kaede.py) afterwards paints this rough flight alive.
import sys, os, functools, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flugt3d as F, rejse as RJ
O, PIC, DEP = sys.argv[1:4]; W, H = 576, 1024; f32 = np.float32; Y, X = np.mgrid[:H, :W].astype(f32)
ease = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); G = lambda a, s: cv2.GaussianBlur(a.astype(f32), (0, 0), s)
@functools.lru_cache(None)
def img(i): return cv2.imread(f'{PIC}/{i}.png').astype(f32)
@functools.lru_cache(None)
def raw(i): return np.load(f'{DEP}/{i}.npy')
@functools.lru_cache(None)
def near(i): return F.crisp(raw(i))
_r = np.random.RandomState(7); NO = np.zeros((1024, 1024), f32)
for _k in range(7): _c = 4*2**_k; _q = _r.rand(_c, _c).astype(f32); _q = np.pad(_q, 2, mode='wrap'); _z = cv2.resize(_q, None, fx=1024/_c, fy=1024/_c, interpolation=cv2.INTER_CUBIC); _m = int(2*1024/_c); NO += _z[_m:_m+1024, _m:_m+1024]*.55**_k
NO = (NO-NO.min())/(NO.max()-NO.min())
def ns(x, y): return cv2.remap(NO, (np.asarray(x) % 1023).astype(f32), (np.asarray(y) % 1023).astype(f32), cv2.INTER_LINEAR)
def rm(I, dx, dy): return cv2.remap(I, (X-dx).astype(f32), (Y-dy).astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def adv(I, vx, vy, k, T=28, m=None): # the texture streams along (vx, vy) pixels per frame; begins exactly in the picture
    a, b = (k+T/2) % T, k % T; w = 1-abs(2*a/T-1); o = rm(I, vx*(a-T/2), vy*(a-T/2))*w + rm(I, vx*(b-T/2), vy*(b-T/2))*(1-w); return o if m is None else I*(1-m[..., None]) + o*m[..., None]
def box(x0, x1, y0, y1, s=12): m = np.zeros((H, W), f32); m[max(0, int(y0)):int(y1), max(0, int(x0)):int(x1)] = 1; return G(m, s)
def smoke(o, L, k): # clouds of dust or smoke: (x, y, born, vx, vy, size, growth, life, colour bgr, thickness)
    for n, (x, y, b, vx, vy, s, g, life, c, a) in enumerate(L):
        t = k-b
        if t <= 0 or t >= life: continue
        u = t/life; cx, cy = x+vx*t*(1-.35*u), y+vy*t*(1-.45*u); R = s+g*t**.8; x0, x1, y0, y1 = int(max(0, cx-R)), int(min(W, cx+R)), int(max(0, cy-R)), int(min(H, cy+R))
        if x1-x0 < 2 or y1-y0 < 2: continue
        q = (slice(y0, y1), slice(x0, x1)); d = np.hypot(X[q]-cx, Y[q]-cy)/R; z = ns((X[q]-cx)*2.2/R*110+n*91, (Y[q]-cy)*2.2/R*110+n*57-t*3); m = np.clip((1-d)*1.5-.75*(1-z), 0, 1)*a*min(1, t/4)*(1-u)**.8; l = (.55+.7*z)[..., None]; o[q] = o[q]*(1-m[..., None]) + f32(c)*l*m[..., None]
    return o
def stones(o, L, k, c=(38, 52, 74)): # thrown stones: (x, y, born, vx, vy, size)
    for n, (x, y, b, vx, vy, s) in enumerate(L):
        t = k-b
        if t <= 0: continue
        px, py = x+vx*t, y+vy*t+.32*t*t
        if py > y+30: continue
        r = np.random.RandomState(n); a = np.sort(r.rand(7)*6.283)+t*.12*r.randn(); g = .6+.7*r.rand(); p = np.c_[px+np.cos(a)*s*(.7+.5*r.rand(7)), py+np.sin(a)*s*(.6+.5*r.rand(7))]; cv2.fillPoly(o, [np.int32(p*8)], tuple(float(v)*g for v in c), cv2.LINE_AA, 3)
    return o
def motes(o, k, n, z, N, col, size, seed=1, wind=(0, 0, 0), a=1.0, box3=(2.2, 3.2, 5), alight=True): # small things in the air that the camera flies past
    r = np.random.RandomState(seed); P = r.rand(N, 3); S = .5+r.rand(N); L = np.zeros((H, W, 3), f32); wob = r.rand(N, 2)*6.283
    def at(q): d = (P*f32(box3) + f32(wind)*q + np.c_[np.sin(wob[:, 0]+q*.16), np.cos(wob[:, 1]+q*.13), np.zeros(N)]*.04 - f32([0, 0, z(q)])) % f32(box3); d[:, 0] -= box3[0]/2; d[:, 1] -= box3[1]/2; d[:, 2] += .12; return np.c_[d[:, 0]/d[:, 2]*W+W/2, d[:, 1]/d[:, 2]*W+H/2], d[:, 2]
    p, d = at(k); q, e = at(k-.6)
    for i in range(N):
        if abs(p[i]-q[i]).sum() > 160 or not (-20 < p[i, 0] < W+20 and -20 < p[i, 1] < H+20): continue
        w = size*S[i]/d[i]; g = min(1, d[i]*2)*min(1, 3/d[i])*a; c = col[i % len(col)] if isinstance(col[0], (tuple, list)) else col; cv2.line(L, tuple(int(v*8) for v in q[i]), tuple(int(v*8) for v in p[i]), tuple(float(v)*g for v in c), max(1, int(round(w))), cv2.LINE_AA, 3)
    L = G(L, .8); 
    if alight: return o+L
    m = np.clip(L.max(2, keepdims=True)/(max(max(c) for c in (col if isinstance(col[0], (tuple, list)) else [col]))+1e-6), 0, 1); return o*(1-m)+L*m
def birds(o, L, k, c=(20, 20, 24)): # (x, y, vx, vy, size, phase, born)
    for x, y, vx, vy, s, p, b in L:
        t = k-b
        if t < 0: continue
        cx, cy = x+vx*t, y+vy*t+4*np.sin(t*.15+p); f = np.sin(t*.75+p); a = s*(.55+.45*abs(np.cos(t*.375+p/2)))
        for q in (-1, 1): cv2.polylines(o, [np.int32(np.float32([[cx, cy], [cx+q*a*.45, cy-s*.34*f-1], [cx+q*a, cy-s*.62*f+s*.10]])*8)], False, c, max(1, int(s/6)), cv2.LINE_AA, 3)
    return o
def shine(o, x, y, r, c, a): return o + np.exp(-(((X-x)**2+(Y-y)**2)/(r*r)))[..., None]*f32(c)*a
def fade(a, b, m): return a*(1-m[..., None]) + b*m[..., None]
R = lambda s: np.random.RandomState(s)
S = {}
def scene(i):
    def d(f): S[i] = f; return f
    return d
# every scene gives: picture, nearness, position (right, up, forward), yaw, pitch, roll and what is laid over it afterwards
LOW = np.clip((Y-600)/60, 0, 1)
P_IN = lambda u: (.05*np.sin(u*2), .22*u, 1.7*u)
@functools.lru_cache(None)
def dunes(): return G(raw('intro'), 7)
@scene('intro')
def _(u, k, n):
    a, N = img('intro'), dunes(); g = np.clip(raw('intro')*4, 0, 1); v = ns(X*1.2-k*14+Y*.4, Y*5)**3*g; a = a + v[..., None]*f32([70, 120, 165])*.9; c = ns(X*.5-k*2.2, Y*1.6+300)**2*np.clip((560-Y)/200, 0, 1)*np.clip(Y/200, 0, 1); a = a + c[..., None]*f32([95, 80, 74])*.55*ease(u*2)
    return a, N, P_IN(u), 0, 0, 0, lambda o: fade(o, motes(o, k, n, lambda q: 1.7*q/n, 70, (60, 105, 150), 1.1, wind=(-.03, 0, 0)), LOW)
CX, SV, SH, DY = 300, 1.32, 1.18, 262 # how the cloud gate of verse 2 is laid over the desert
@functools.lru_cache(None)
def gate(): # the hole between the clouds: where its edges run, row by row
    hole = wall()[0].astype(f32); y = np.clip(np.arange(H)/SV+DY, 0, H-1).astype(int); q = hole[y]; l = np.array([(r[:292] > .5).sum() for r in q], f32)*SH; r = np.array([(r[292:] > .5).sum() for r in q], f32)*SH; f = lambda v: cv2.GaussianBlur(v[:, None], (0, 0), 16)[:, 0]
    return hole, f(l)[:, None], f(r)[:, None]
def rift(f, u, k): # the sky is torn open from the top down to the land; clouds roll out from the tear, and behind it lies the depth that verse 2 flies into
    hole, l, r = gate(); g = max(.012, float(ease(seg(u, .06, .92))**1.15)*.92); sh = CX+14*np.sin(Y/90)+7*np.sin(Y/31+1)*(1-g); d = X-sh; e = np.where(d < 0, l, r); s = np.where(abs(d) < e*g, d/g, d+np.sign(d)*e*(1-g)); run = np.clip((seg(u, 0, .16)*760-Y)/60, 0, 1) # the crack runs downwards first
    sx, sy = (292+s/SH).astype(f32), (Y/SV+DY).astype(f32); c = adv(cv2.remap(img('v2'), sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT), np.sign(d)*1.5, -.5+0*X, k, 30); h = G(cv2.remap(hole, sx, sy, cv2.INTER_LINEAR), 1.1)*run*np.clip((596-Y)/10, 0, 1)
    z = .92+.35*u; st = cv2.warpAffine(stars(), f32([[z/2, 0, 300-292*z], [0, z/2, 235-400*z]]), (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT); out = np.maximum(abs(d)-e*g, 0); far = (30+330*g)*(.55+.9*ns(X*.9+40, Y*.9-k)); cl = np.clip(1.25-out/far, 0, 1)*np.clip((585-Y)/120, 0, 1)*min(1, g*9)*run; cl = cl*cl*(3-2*cl)
    o = fade(f*(1-.22*g*np.clip((590-Y)/60, 0, 1))[..., None], c, cl); o = fade(o, st*1.15, h); rim = np.clip(G(h, 3.5)-h, 0, 1)*run*np.clip((600-Y)/10, 0, 1); o += rim[..., None]*f32([150, 215, 255])*(1.5-.9*g); cr = np.exp(-(d/(2.2+5*g))**2)*run*(1-ease(g*5))*np.clip((598-Y)/8, 0, 1); o += cr[..., None]*f32([225, 240, 255])*1.6
    L = G(rim+cr*1.4+h*.22, 8)*.5+G(rim+cr*1.4+h*.22, 34)*.8+G(rim+cr+h*.22, 110)*1.1; o += (L*(1-.88*h))[..., None]*f32([95, 160, 215])*.75; q = (rim*.8+cr+h*.35)*(.4+.9*ns(X*4, Y*.3+k)); ry = np.zeros((H, W), f32)
    for j in range(28): t = 1+j*.045; ry += cv2.warpAffine(q.astype(f32), f32([[t, 0, CX*(1-t)], [0, t, 0]]), (W, H))*(.92**j)
    ry = G(ry, 2.5)*np.clip((Y-60)/260, 0, 1); o += (ry/14)[..., None]*f32([110, 175, 225])*.55; gr = (Y > 592)*np.exp(-((X-CX)/(120+360*g+.8*np.clip(Y-592, 0, 999)))**2)*np.exp(-np.clip(Y-600, 0, 999)/300); return np.clip(o*(1+gr[..., None]*f32([.80, .88, .92])*(.15+.45*g)*float(seg(u, .08, .3))), 0, 262)
@scene('v1')
def _(u, k, n):
    a = rift(img('intro'), u, k); p = P_IN(1); q = min(1, u/.18)*(1-seg(u, .18, .6)); L = [(CX+R(j).randn()*60, 600, .15*n+j*3, R(j+50).randn()*1.8, -.8, 26, 7, 60, (110, 150, 190), .5) for j in range(12)]
    return smoke(a.copy(), L, k), dunes(), (p[0]+.012*q*np.sin(k*2.1), p[1]+.18*u+.012*q*np.cos(k*2.7), p[2]+.6*u), 0, 0, 0, lambda o: fade(o, motes(o, k, n, lambda q: 1.0*q/n, 60, (90, 150, 210), 1.3, seed=4), LOW)
@functools.lru_cache(None)
def stars(): # only the depth of space, without clouds, twice as large as in the picture
    a = img('v2'); c = cv2.resize(a, (W*2, H*2), interpolation=cv2.INTER_CUBIC); m = cv2.resize(cv2.erode(wall()[0].astype(np.uint8), np.ones((9, 9), np.uint8)), (W*2, H*2)).astype(f32); q = R(2); o = np.ones_like(c)*f32([34, 19, 13])*(.35+1.1*cv2.resize(NO, (W*2, H*2))**1.5)[..., None]
    for _ in range(2600): cv2.circle(o, (int(q.rand()*W*16), int(q.rand()*H*16)), int(8*(.5+1.6*q.rand()**4)), tuple(float(v) for v in f32([255, 235, 215])*(.35+.65*q.rand())), -1, cv2.LINE_AA, 3)
    w = ease(cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5)/130).astype(f32); return fade(o, c, G(w, 6)*(m > .5))
@functools.lru_cache(None)
def wall(): # the hole in the clouds, and the nearness of the clouds carried on smoothly across it
    r = raw('v2'); _, L = cv2.connectedComponents((r < .035).astype(np.uint8)); hole = L == L[400, 290]; m = cv2.erode((r > .06).astype(np.uint8), np.ones((13, 13), np.uint8)).astype(f32); o = r*m; done = m > .5
    for s in (15, 40, 90, 200): c = G(m, s); q = ~done & (c > .06); o[q] = (G(r*m, s)/np.maximum(c, 1e-4))[q]; done |= q
    return hole, .12+.5*G(o, 12)
@scene('v2')
def _(u, k, n):
    a = img('v2'); hole, N = wall(); cx, cy = 292, 400; d = np.hypot(X-cx, (Y-cy)*.8)+1; f = 1/(1+.30*u*np.exp(-d/420)); mx, my = (cx+(X-cx)*f).astype(f32), (cy+(Y-cy)*f).astype(f32); B = cv2.BORDER_REPLICATE; c = adv(cv2.remap(a, mx, my, cv2.INTER_LINEAR, borderMode=B), (X-cx)/d*1.2, (Y-cy)/d*1.2, k, 30); m = cv2.remap(1-hole.astype(f32), mx, my, cv2.INTER_LINEAR, borderMode=B); N = cv2.remap(N, mx, my, cv2.INTER_LINEAR, borderMode=B)
    pos, ro = (0, 0, .95*u), .22*u; C, zb = F.view(c.astype(f32), N, pos, 0, 0, ro, open_=True, tear=9); M, _ = F.view(np.repeat(m[..., None], 3, 2), N, pos, 0, 0, ro, open_=True, tear=9); M = G(M[..., 0]*(zb < 1e8), 1.3); M = np.clip(M*1.6-.45, 0, 1); z = 1+1.25*u**1.1; t = cv2.getRotationMatrix2D((cx, cy), np.degrees(ro)*.6, z/2); t[:, 2] = f32([cx, cy])-t[:, :2]@f32([cx*2, cy*2]); st = cv2.warpAffine(stars(), t.astype(f32), (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
    return fade(st, C, M), None, None, 0, 0, 0, lambda o: motes(o, k, n, lambda q: 5*q/n, 160, (255, 225, 200), .8, seed=2, box3=(3, 4, 5))
@scene('v3')
def _(u, k, n):
    a, b, N = img('v3'), img('m_v3'), near('v3'); s = .97*ease(u*1.35); yb = 560; m = np.where(Y < yb, yb-(yb-Y)/(1-s), Y); land = (raw('v3') > .10).astype(f32); land[:225] = 0; A = cv2.remap(a, X, m.astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); M = G(cv2.remap(land, X, m.astype(f32), cv2.INTER_LINEAR, borderValue=0), 1.5)*(1-.0*u); base = fade(a, b, np.full((H, W), ease(u*2), f32)); back = fade(base, b, G((Y < yb).astype(f32), 8)*min(1, u*8)); o = fade(back, A, M*np.clip((yb+30-Y)/40, 0, 1)); q = R(3); L = [(q.rand()*W, 500+q.rand()*60, 1+q.rand()*22, q.randn()*3, -.6-q.rand(), 40, 9, 46, (120, 140, 165), .75) for _ in range(26)]
    return smoke(o, L, k), fade(N[..., None], near('m_v3')[..., None], np.full((H, W), ease(u*1.4), f32))[..., 0], (0, -.12*u+.012*np.sin(k*2.3)*(1-u), 1.1*u), 0, -.05*u, 0, None
@scene('v4')
def _(u, k, n):
    a = img('v4').copy(); q = R(5); B = [(107, 800, 0), (400, 790, 5), (178, 470, 2), (430, 480, 9), (200, 385, 6), (385, 385, 1), (230, 320, 10), (350, 320, 4), (107, 760, 22), (430, 760, 27), (180, 450, 30), (420, 450, 20), (240, 350, 34)]
    L = [(x+q.randn()*24*(y/600), y, b+j*1.3, q.randn()*1.6*(y/600), (-9-5*q.rand())*(y/560)**.8, 26*(y/600), 6.5*(y/600), 40, (70, 105, 150) if j % 2 else (45, 70, 105), .85) for x, y, b in B for j in range(9)]; T = [(x+q.randn()*30*(y/600), y, b+q.rand()*9, q.randn()*4*(y/600), -(11+9*q.rand())*(y/620)**.6, (3+7*q.rand())*(y/650)) for x, y, b in B for _ in range(12)]
    return stones(smoke(a, L, k), T, k), near('v4'), (.02*np.sin(k*1.9)*.6, .10*u+.012*np.sin(k*2.6), 1.15*u), 0, -.02*u, 0, lambda o: motes(o, k, n, lambda q: 1.6*q/n, 90, (40, 62, 92), 2.0, seed=5, wind=(0, -.02, 0), alight=False)
@scene('v5')
def _(u, k, n):
    a, N = img('v5'), near('v5'); d = np.clip((Y-365)/660, 0, 1); dep = 1/(d+.05); ph = dep*2.4-k*.33; w = np.sin(ph)*np.exp(-((dep-(16*(1-seg(u, .05, .85))+.9))/4.5)**2); o = rm(a, 0*X, 26*d*w)*(1+.30*w*np.clip(d*6, 0, 1))[..., None]; v = ns(X*1.1-k*3, Y*1.3-k*4)*(1-ease(u*1.5)); v = v*np.exp(-((Y-380)/330)**2); o = fade(o, np.full_like(a, 1)*f32([150, 178, 200]), np.clip(v*.95, 0, .85))
    return o, N, (0, -.10*u, 1.9*u), 0, 0, 0, lambda o: motes(o, k, n, lambda q: 1.9*q/n, 90, (110, 140, 165), 1.0, seed=6, wind=(0, .012, 0), a=1-u*.6)
P6 = lambda u: (.02*np.sin(u*3), .16*u, 2.3*u)
@scene('v6a')
def _(u, k, n):
    a, N = img('v6a'), near('v6a'); g = np.clip(raw('v6a')*5, 0, 1)*np.clip((Y-290)/60, 0, 1); v = ns(X*1.1-k*13, Y*3.2+X*.6)**2.2*g; o = a+v[..., None]*f32([75, 120, 160])*1.1; c = ns(X*.4-k*3, Y*1.2)**2*np.clip((280-Y)/150, 0, 1); o += c[..., None]*f32([60, 80, 95])*ease(u*4)
    return o, N, P6(u), 0, -.03*u, 0, lambda o: motes(o, k, n, lambda q: 2.3*q/n, 110, (70, 115, 155), 1.2, seed=7, wind=(-.05, 0, 0))
@scene('v6b')
def _(u, k, n):
    a, N = img('v6b'), near('v6b'); m = G(((X > 10) & (X < 250) & (Y < 480) & (X < 60+Y*.6+150)).astype(f32), 22); o = adv(a, .5+0*X, -5.5+0*X, k, 22, m); L = [(125+R(j).randn()*22, 440, -20+j*3.4, .3+R(j+9).randn()*.5, -6, 26, 4.6, 52, (30, 32, 38) if j % 3 else (30, 40, 150), .8) for j in range(32)]; o = smoke(o, L, k); w = G(((X > 330) & (X < 480) & (Y > 330) & (Y < 540)).astype(f32), 14); o = adv(o, 1.5+0*X, 3+0*X, k, 20, w)
    e = ease(seg(u, .25, 1)); return o, N, (.55*e, .22*np.sin(u*3.1)*.6, 2.4*u), .20*e, .05*e, -.07*np.sin(np.pi*u), lambda o: motes(o, k, n, lambda q: 2.4*q/n, 60, (95, 150, 185), 1.2, seed=8)
@scene('v7')
def _(u, k, n):
    a, N = img('v7'), near('v7'); z = ns((X-520)*.9/np.maximum(Y+60, 60)*260+k*1.6, 0*Y+40)*np.clip(1.2-Y/760, 0, 1); o = a*(1+.55*(z-.45)[..., None]) ; sw = np.clip(raw('v7')*3, 0, 1)*(1-box(300, 576, 470, 1024, 6)); o = fade(o, rm(o, 5*np.sin(k*.17+Y*.012+X*.01), 2.5*np.cos(k*.13+X*.015)), sw); o = shine(o, 520, 520, 150, (120, 200, 255), .45+.35*ease(u)+.08*np.sin(k*.5))
    e = ease(u); return o, N, (.26*e, .05*u, .72*u), .04*e, 0, 0, lambda o: motes(motes(o, k, n, lambda q: 1.5*q/n, 90, (110, 200, 255), .9, seed=9, wind=(-.008, -.006, 0)), k, n, lambda q: 1.5*q/n, 16, ((60, 130, 80), (130, 110, 220)), 3.4, seed=10, wind=(-.02, .012, 0), alight=False)
@functools.lru_cache(None)
def ink():
    a = img('v8'); l = a.mean(2); m = ((l < 95) & (X > 190) & (X < 520) & (Y > 240) & (Y < 640)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); keep = np.zeros_like(m); k, L, st, _ = cv2.connectedComponentsWithStats(m)
    for j in range(1, k):
        if st[j, 4] < 9000: keep[L == j] = 1
    d = cv2.dilate(keep, np.ones((9, 9), np.uint8)); clean = cv2.inpaint(a.astype(np.uint8), d, 7, cv2.INPAINT_TELEA).astype(f32); y, x = np.nonzero(keep); q = R(8).choice(len(x), min(2600, len(x)), replace=False); return keep, G(d, 1.5), clean, x[q], y[q]
@scene('v8')
def _(u, k, n):
    a, N = img('v8'), raw('v8'); m, d, clean, px, py = ink(); t0 = .06+.62*(ns(X*1.7, Y*1.7)*.6 + (520-X)/330*.4); g = np.clip((u-t0)/.07, 0, 1); o = fade(a, clean, np.clip(np.maximum(g*d, 0)+(d-(m > 0))*np.clip(g, 0, 1), 0, 1)); q = R(4); s = t0[py, px]; v = np.c_[3.5+5*q.rand(len(px)), -2.2-4.5*q.rand(len(px))]; D = np.zeros((H, W), f32)
    for j in range(len(px)):
        t = (u-s[j])*n
        if 0 < t < 48: x = px[j]+v[j, 0]*t+6*np.sin(t*.2+j); y = py[j]+v[j, 1]*t+5*np.cos(t*.17+j); cv2.circle(D, (int(x*8), int(y*8)), int(8*(.8+1.5*(j % 7)/7)*(1-t/60)), float(1-t/48), -1, cv2.LINE_AA, 3)
    o = o*(1-.92*np.clip(D, 0, 1))[..., None]; o = shine(o, 330, 380, 330, (90, 170, 225), .30*ease(u)); w = np.sin(X*.018+Y*.006-k*.28); o = rm(o, 0*X, 5*w*np.clip((X-60)/500, 0, 1)*np.clip((560-Y)/400, 0, 1))
    return o, N, (.22*u, .20*u, .42*u), .05*u, .10*u, .06*u, lambda o: motes(o, k, n, lambda q: 1.*q/n, 80, (90, 160, 210), .9, seed=11, wind=(.02, -.01, 0))
@scene('v9')
def _(u, k, n):
    a, N = img('v9'), near('v9'); w = G(((Y > 610) & (X > 200) & (X < 370) & (Y < 700)).astype(f32), 6); o = rm(a, 2.5*w*np.sin(Y*.35-k*.5), 0*Y); sw = ((raw('v9') > .05) & (Y < 520) & ((X < 150) | (X > 400))).astype(f32); o = fade(o, rm(o, 4*np.sin(k*.14+Y*.012), 2*np.sin(k*.11+X*.02)), G(sw, 5)*.8)
    return o, N, (.05*np.sin(u*3), .05*u, 2.2*u), .03*np.sin(u*4), .02*u, 0, lambda o: motes(o, k, n, lambda q: 2.5*q/n, 46, ((120, 90, 235), (150, 130, 245), (200, 190, 250)), 3.2, seed=12, wind=(-.012, .012, 0), alight=False)
@scene('v10')
def _(u, k, n):
    a, N = img('v10'), near('v10'); m = G(((X > 60) & (X < 330) & (Y > 240) & (Y < 690)).astype(f32), 20)*np.clip((700-Y)/60, 0, 1); o = adv(a, .4+0*X, -4.5+0*X, k, 24, m); q = R(6); L = [(150+q.randn()*22, 690, -25+j*2.6, .5+q.randn()*.7, -6.5, 24, 5.2, 58, (12, 11, 10) if j % 2 else (22, 19, 17), .85) for j in range(52)]; o = smoke(o, L, k); fg = ns(X*.8+k*2.5, Y*1.4+k*1.2)**1.6*np.clip((Y-420)/300, 0, 1); o = fade(o, np.ones_like(o)*f32([110, 92, 74]), np.clip(fg*.55, 0, .6)); o *= 1-.35*ease(u)
    T = [(150, 690, j*4, .8+q.randn()*2.4, -7-4*q.rand(), 3+4*q.rand()) for j in range(26)]; return stones(o, T, k, (16, 20, 28)), N, (.05*np.sin(u*2), .03*u, .62*u), .02*np.sin(u*3), -.05*u, .02*u, lambda o: motes(o, k, n, lambda q: 1.2*q/n, 70, (12, 14, 18), 2.4, seed=13, wind=(0, -.02, 0), alight=False)
@functools.lru_cache(None)
def tower():
    a = img('v11'); m = ((raw('v11') > .10) & (Y < 800)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); sky = a.copy(); b = cv2.dilate(m, np.ones((21, 21), np.uint8)); src = cv2.warpAffine(a, f32([[1.0, 0, 0], [0, 2.4, 0]]), (W, H), borderMode=cv2.BORDER_REFLECT); L = a[:, ::-1]
    left = a[:, :140]; fill = np.hstack([left, left[:, ::-1]]*3)[:, :W]; fr = 1-b.astype(f32); fr[800:] = 0; low = sum(G(a*fr[..., None], s)/(G(fr, s)[..., None]+1e-3)*w for s, w in ((60, .5), (110, .5))); sky = fade(a, low+(fill-G(fill, 26))*.8, G(b, 9)); q = R(9); pts = np.c_[q.rand(75)*300+150, q.rand(75)*640+120].astype(f32); d = np.stack([np.hypot(X-x, (Y-y)*1.05) for x, y in pts]); return m, sky, pts, d.argmin(0)
@scene('v11')
def _(u, k, n):
    m, sky, pts, idx = tower(); a, N = img('v11'), near('v11'); o = sky.copy(); Z = np.where(Y < 800, .02, N).astype(f32); q = R(10); order = np.argsort(-pts[:, 1])
    for j in order:
        x, y = pts[j]; b = 2+(y-120)/640*30+(560-x)/300*6+q.rand()*5; t = max(0, k-b); C = (idx == j) & (m > 0)
        if not C.any(): continue
        dx = (x-250)*.012*t+q.randn()*.5*t; dy = .5*t*t*.55; an = q.randn()*1.6*t; M = cv2.getRotationMatrix2D((float(x), float(y)), float(an), 1); M[0, 2] += dx; M[1, 2] += dy
        if y+dy > 1000: continue
        c = cv2.warpAffine(C.astype(f32), M, (W, H)); p = cv2.warpAffine(a, M, (W, H), borderMode=cv2.BORDER_REFLECT); c = c*(Y < 860+60*q.rand()); o = fade(o, p, c); Z = np.where(c > .5, .2, Z)
    L = [(150+q.rand()*330, 700+q.rand()*120, 3+j*1.1, q.randn()*4.5, -2-3.5*q.rand(), 46, 9.5, 60, (85, 118, 155) if j % 2 else (60, 86, 116), .9) for j in range(46)]; L += [(120+q.rand()*350, 640-j*17, 26+j*1.35, q.randn()*2, -2.4-1.5*q.rand(), 80, 16, 95, (72, 102, 136) if j % 2 else (54, 78, 106), .95) for j in range(26)]; return smoke(o, L, k), Z, (.10*u+.018*np.sin(k*2.2), .05*u+.018*np.sin(k*2.9), 1.3*u), 0, -.05*u, 0, lambda o: motes(o, k, n, lambda q: 2.*q/n, 80, (40, 56, 76), 2.6, seed=14, wind=(.03, 0, 0), alight=False)
@scene('v12')
def _(u, k, n):
    a, N = img('v12'), near('v12'); d = np.clip((Y-418)/600, 0, 1); dep = 1/(d+.045); ph = dep*1.7-k*.30+.6*np.sin(X*.012); o = adv(a, (X-288)/288*7*d, 9*d+.2, k, 22, np.clip(d*30, 0, 1)); o = rm(o, 0*X, 30*d*np.sin(ph)); fl = ns(X*1.5+k*3, Y*2+k*16)**2; o = o*(1+1.1*(fl-.25)[..., None]*np.clip(d*20, 0, 1)[..., None]); q = R(11); L = [(q.rand()*W, 440+q.rand()*q.rand()*420, -10+j*1.3, q.randn()*1.5, -4-3*q.rand(), 16+22*q.rand(), 2.6, 24, (18, 80, 235) if j % 3 else (40, 130, 245), .42) for j in range(60)]
    return smoke(o, L, k), N, (0, .10*u, 2.1*u), .03*np.sin(u*3), 0, .06*np.sin(u*3), lambda o: motes(o, k, n, lambda q: 2.1*q/n, 190, (40, 130, 255), 1.3, seed=15, wind=(.012, -.045, 0))
@functools.lru_cache(None)
def feast(): # the same table with every flame out, in cold light from the storm
    a = img('v13'); m = ((a.max(2) > 165) & (Y > 440) & (Y < 600)).astype(np.uint8); m = cv2.dilate(m, np.ones((7, 7), np.uint8)); c = cv2.inpaint(a.astype(np.uint8), m, 6, cv2.INPAINT_TELEA).astype(f32); l = c.mean(2)[..., None]; w = G(((X > 105) & (X < 470) & (Y > 150) & (Y < 520)).astype(f32), 22)[..., None]
    d = (l*.62+c*.38)*f32([1.22, .90, .70])*(1-w) + c*f32([.95, .86, .80])*w; return d, G(m.astype(f32), 5)
@scene('v13')
def _(u, k, n):
    a, N = img('v13'), near('v13'); d, fl = feast(); f = np.clip((seg(u, .08, .70)*1.5-(X/W+.30*ns(X*.8, 0*Y+60)))/.14, 0, 1); cur = G((((X < 105) | (X > 470)) & (Y < 640)).astype(f32), 8)*ease(u*4); wob = lambda q: rm(q, 15*cur*np.sin(k*.42+Y*.018), 5*cur*np.sin(k*.35)); fk = 1+.22*np.sin(k*1.7+X*.08)*fl*(1-f); lean = rm(a*fk[..., None], 5*fl*ease(u*5)*np.clip((600-Y)/90, 0, 1), 0*X)
    o = fade(wob(lean), wob(d), G(f, 3)); q = R(12); L = [(x, 545, .10*n+x/W*.42*n+q.rand()*4, 2.2+q.rand()*2, -1.6, 9, 3.2, 30, (74, 66, 60), .34) for x in range(20, 570, 24)]; ly = max(np.exp(-(((k-t)/1.8)**2)) for t in (int(.30*n), int(.36*n), int(.74*n))); o = o*(1+.8*ly*box(105, 470, 150, 540, 26))[..., None]+(ly*7*np.clip((640-Y)/200, 0, 1))[..., None]*f32([1.2, 1, .85])
    return smoke(o, L, k), N, (.05*np.sin(u*2), .06*u, .36*u), .03*np.sin(u*3), -.02*u, 0, lambda o: motes(o, k, n, lambda q: 1.*q/n, 34, (70, 64, 58), 1.2, seed=16, wind=(.05, 0, 0))
P14 = lambda u: (.02*np.sin(u*3), .02*u, .30*u)
def wind(a, k, s): m = np.clip((790-Y)/560, 0, 1)**1.4; return rm(a, s*m*(np.sin(k*.21+Y*.006)+.5*np.sin(k*.37+X*.03)), s*.25*m*np.sin(k*.29+X*.02))
@scene('v14')
def _(u, k, n):
    a, N = img('v14'), near('v14'); t = G((raw('v14') > .12).astype(f32), 2)*(Y < 800); o = fade(a, wind(a, k, 9*min(1, k/6)), t); o = adv(o, 2.2+0*X, 0*X, k, 34, np.clip((430-Y)/200, 0, 1)*(1-t)); v = ns(X*1.0-k*15, Y*2.6)**2*np.clip((Y-560)/80, 0, 1); o = fade(o, np.ones_like(o)*f32([120, 140, 155]), np.clip(v*.8, 0, .7))
    return o, N, P14(u), 0, 0, 0, lambda o: motes(o, k, n, lambda q: .8*q/n, 100, (75, 88, 98), .9, seed=17, wind=(.07, 0, 0))
@scene('v15')
def _(u, k, n):
    a, b, N = img('v14'), img('m_v15'), near('v14'); d = np.hypot((X-285)/330, (Y-800)/420); g1 = np.clip((seg(u, .10, .62)*1.75-d-.35*ns(X*1.3, Y*1.3))/.12, 0, 1)*np.clip((Y-690)/50, 0, 1); d2 = np.hypot((X-285)/300, (Y-790)/650); g2 = np.clip((seg(u, .30, .88)*1.7-d2-.3*ns(X*1.6, Y*1.6))/.14, 0, 1); sky = ease(seg(u, .28, .85))*np.ones((H, W), f32); T = G(((raw('v14') > .12) | (raw('m_v15') > .14)).astype(f32), 2.5)*(Y < 760); m = np.where(Y > 720, g1, sky*(1-T)+g2*T).astype(f32); o = fade(a, b, G(m, 2)); o = fade(o, wind(o, k+73, 5), T*.8); rain = (1-ease(seg(u, .45, .7)))*ease(u*6)
    p, q = P14(1), None; z = ns(X*17+Y*2.6, Y*.8-k*52)**6*rain; o = o*(1-.18*rain)+z[..., None]*f32([190, 185, 178])*1.3; o = shine(o, 430, 330, 330, (110, 190, 235), .22*ease(seg(u, .5, .95)))
    return o, N, (p[0]+.05*u, p[1]+.08*u, p[2]+.45*u), 0, 0, 0, lambda o: motes(o, k, n, lambda q: .8*q/n, 60, (120, 215, 240), 1.0, seed=18, wind=(0, -.012, 0), a=ease(seg(u, .5, .9)))
P16 = lambda u: (.10*u, -.02*u, .85*u)
def ripple(a, k, s=1): w = np.clip((Y-592)/420, 0, 1); return rm(a, 9*s*w*np.sin(Y*(.30-.18*w)-k*.42+X*.004), 4*s*w*np.sin(X*.02+k*.21+Y*.05))
@scene('v16')
def _(u, k, n):
    a, N = ripple(img('v16'), k), near('v16'); c = ns(X*.35-k*5, Y*2.6+80)**2.4*np.clip((560-Y)/260, 0, 1)*np.clip(Y/160, 0, 1); a = a + c[..., None]*f32([60, 70, 210])*1.0*ease(u*3); a = a*(1-.22*u*np.clip(1-Y/520, 0, 1))[..., None]; return a, N, P16(u), 0, 0, 0, None
def palms(k, n, N=26): q = R(20); return [(-30-q.rand()*260, 250+q.rand()*230, 9+3.5*q.rand(), 1.1+q.rand()*1.2, 9+7*q.rand(), q.rand()*6, q.rand()*n*.35) for _ in range(N)]
@scene('v17')
def _(u, k, n):
    a, b = ripple(img('v16'), k+60), ripple(img('m_v17'), k+60); t = ease(seg(u, .0, .8)); m = np.clip(t*1.5-.5*(Y/600)*(Y < 600)-.5*(Y >= 600)*(2-Y/600), 0, 1); o = fade(a*(1-.25*np.sin(np.pi*t)), b, m.astype(f32)); p = P16(1); o = birds(o, palms(k, n), k); return o, near('v16'), (p[0]+.05*u, p[1], p[2]+.40*u), 0, 0, 0, None
@functools.lru_cache(None)
def moon():
    b, c = img('m_v17').copy(), img('m_v18'); m = np.zeros((H, W), np.uint8); cv2.circle(m, (297, 375), 13, 1, -1); b = cv2.inpaint(b.astype(np.uint8), m, 5, cv2.INPAINT_TELEA).astype(f32); d = c[347-116:347+116, 282-116:282+116]; m2 = np.zeros((H, W), np.uint8); cv2.circle(m2, (282, 347), 150, 1, -1); s = cv2.inpaint(cv2.resize(c, (W//4, H//4), interpolation=cv2.INTER_AREA).astype(np.uint8), cv2.resize(m2, (W//4, H//4), interpolation=cv2.INTER_NEAREST), 9, cv2.INPAINT_TELEA); s = cv2.resize(s, (W, H), interpolation=cv2.INTER_CUBIC).astype(f32); w = G(m2, 12); return b, fade(c, s, w), d
@scene('v18')
def _(u, k, n):
    b, c, d = moon(); t = ease(seg(u, .02, .85)); o = fade(ripple(b, k+120), ripple(c, k+120), np.full((H, W), t, f32)); r = 11+97*t; cx, cy = 297-15*t, 375-28*t; D = cv2.warpAffine(d, f32([[r/110, 0, cx-116*r/110], [0, r/110, cy-116*r/110]]), (W, H), flags=cv2.INTER_AREA); x, y = (X-cx)/r, (Y-cy)/r; disc = np.clip((1-np.hypot(x, y))*r/1.5+.5, 0, 1); f = .80-1.84*ease(seg(u, .02, .72)); lim = np.sqrt(np.clip(1-y*y, 0, 1)); lit = np.clip((x-f*lim*.93)*r/(3+r*.08)+.5, 0, 1) if f > -.98 else 1; gl = np.exp(-np.clip(np.hypot(x, y)-1, 0, 9)*2.4)*(.25+.75*t); o = o+(gl*(1-disc))[..., None]*f32([255, 225, 205])*.55*t; o = fade(o, D*1.05+4, (disc*np.clip(lit+.05, 0, 1)).astype(f32)); w = np.exp(-((X-cx)/(26+46*np.clip((Y-600)/400, 0, 1)))**2)*(Y > 600)*np.clip(ns(X*1.3+3*np.sin(k*.2), Y*7-k*9)*2.6-.75, 0, 1)*t; o = o+w[..., None]*f32([235, 215, 200])*.55; p = P16(1); v = ns(X*.4-k*4, Y*2.4+500)**2.5*np.clip((520-Y)/200, 0, 1); o = fade(o, np.ones_like(o)*f32([95, 70, 58]), np.clip(v*.8, 0, .6)); return o, near('v16'), (p[0]+.05, p[1]+.10*u, p[2]+.40+.35*u), 0, .07*u, 0, None
@scene('v19')
def _(u, k, n):
    a, w = img('v19'), img('m_v19'); T = G(((raw('v19') > .07) & (Y < 742) & (Y > 170)).astype(f32), 1.5); l = a.max(2); fol = T*np.clip((l-62)/50, 0, 1); lum = (.10+1.05*(l/255)**1.7)[..., None]; gr = lum*f32([52, 138, 92]); au = lum*f32([26, 112, 232]); t1, t2, t3 = ease(seg(u, .12, .34)), ease(seg(u, .40, .60)), ease(seg(u, .66, .95)); z = ns(X*2, Y*2); s = lambda t: np.clip((t*1.4-z*.4-.0)/.15*.5, 0, 1).astype(f32); c = fade(a, gr, fol*s(t1)); c = fade(c, au, fol*s(t2)); gm = (Y > 742).astype(f32); gold = a*f32([.6, .9, 1.35]); c = fade(c, gold, G(gm, 3)*t2*.7); c = c*(1-.35*t2*(1-T)[..., None]*f32([.7, .5, .2])); o = fade(c, w, G(np.clip((t3*1.5-.5*Y/H-.25*(1-z)*T)/.2, 0, 1), 2)); o = fade(o, wind(o, k, 6), T); q = R(21); L = []
    for j in range(90): b = (.02+.10*q.rand() if j < 34 else (.52+.26*q.rand())); L.append((90+q.rand()*400, 230+q.rand()*400, b*n, (235, 225, 250) if j < 34 else (30, 125, 240), 4+5*q.rand(), .6+q.rand()*2.2, q.rand()*6))
    for x, y, b, col, vx, vy, p in L:
        t = k-b
        if 0 < t < 40: cv2.ellipse(o, (int((x+vx*t+8*np.sin(t*.3+p))*8), int((y+vy*t+.05*t*t)*8)), (44, int(14+20*abs(np.sin(t*.4+p)))), float(t*19+p*50), 0, 360, col, -1, cv2.LINE_AA, 3)
    return o, near('v19'), (.03*np.sin(u*3), .03*u, .50*u), 0, 0, 0, (lambda o: motes(o, k, n, lambda q: .8*q/n, 240, (235, 232, 228), 1.5, seed=22, wind=(.012, .035, 0), a=t3, alight=False) if t3 > .05 else o)
@scene('v20')
def _(u, k, n):
    a, N = img('v20'), near('v20'); t = ease(seg(u, .03, .80)); o = a.copy(); hl, hr, c = 89, 487, 295; y0, y1 = 98, 797; q = np.clip(1-np.abs(X-c)/230, 0, 1); hz = ns(X*.8, Y*.8-k*3); ry = ns((X-c)/np.maximum(np.hypot(X-c, Y-430), 20)*260+500, 0*Y+k*1.4+200); e = np.exp(-(((X-c)/150)**2+((Y-430)/260)**2)); behind = f32([88, 158, 215])*(.42+.35*hz+.45*ry*(.3+e))[..., None]+f32([190, 225, 245])*(e**1.5*.75)[..., None]; ins = ((X > hl) & (X < hr) & (Y > y0+40*(np.abs(X-c)/200)**2) & (Y < y1)).astype(f32); o = fade(o, behind, ins); ang = t*1.32
    for h, s, sx0, sx1 in ((hl, 1, hl, c-4), (hr, -1, c+4, hr)):
        w = (sx1-sx0)*np.cos(ang); pz = 1+.55*np.sin(ang); far = h+s*w; src = f32([[sx0, y0], [sx1, y0], [sx1, y1], [sx0, y1]]); cy = 470; f = lambda y: cy+(y-cy)/pz if 0 else cy+(y-cy)*pz; dst = f32([[h, y0], [far, f(y0)], [far, f(y1)], [h, y1]]) if s == 1 else f32([[far, f(y0)], [h, y0], [h, y1], [far, f(y1)]]); M = cv2.getPerspectiveTransform(src, dst); L = cv2.warpPerspective(a, M, (W, H)); m = np.zeros((H, W), f32); cv2.fillPoly(m, [np.int32(dst*8)], 1, cv2.LINE_AA, 3); arch = (Y > y0-30+58*np.clip((np.abs(X-c)/200), 0, 1)**2.2-60*t).astype(f32); o = fade(o, L*(1-.45*t), m*arch)
    fl = np.exp(-((X-c)/(24+330*t*np.clip((Y-700)/320, .1, 1)))**2)*np.clip((Y-770)/40, 0, 1)*t; o = o+fl[..., None]*f32([70, 135, 190])*.6; z = G(np.clip(o-150, 0, 255).mean(2)*ins, 34); o = o+z[..., None]*f32([.5, .85, 1.0])*.45*t; g = np.where((X > hl) & (X < hr) & (Y < y1), N*(1-t)+.02*t, N)
    return o, g.astype(f32), (0, .02*u, 1.0*u+.5*u*u), 0, 0, 0, lambda o: motes(o, k, n, lambda q: 1.6*q/n, 110, (90, 175, 235), 1.0, seed=23, wind=(0, 0, -.02), a=.3+.7*t)
@functools.lru_cache(None)
def stand(): # the book and the stand below it: one thing, that always stays whole
    m = np.zeros((H, W), np.uint8); P = lambda *p: cv2.fillPoly(m, [np.int32(p)], 1); P((224, 660), (318, 646), (360, 664), (354, 690), (266, 698), (220, 684)); P((211, 679), (363, 679), (363, 700), (340, 710), (344, 822), (363, 880), (217, 880), (230, 822), (232, 710), (211, 700)); return cv2.dilate(m, np.ones((5, 5), np.uint8)) > 0
@scene('v21a')
def _(u, k, n):
    a, N = img('v21a'), near('v21a').copy(); N[stand()] = .62; z = ns((X-420)/np.maximum(Y+140, 80)*330+k*2.1, 0*Y+140)*np.clip(1.3-Y/900, 0, 1)*(raw('v21a') < .3); o = a*(1+.7*(z-.42))[..., None]; m = G(((X > 250) & (X < 328) & (Y > 38) & (Y < 280)).astype(f32), 5); o = fade(o, rm(o, 10*np.sin(k*.13)*np.clip(Y/200, 0, 1), 0*X), m); sl = ns(X*.9-k*3.2, Y*2.2)*np.clip((Y-700)/60, 0, 1); o = o*(1+.6*(sl-.45)*(raw('v21a') < .6))[..., None]
    e = ease(u); return o, N, (.07*np.sin(u*2), .05*u, .62*u), .02*np.sin(u*2.2), -.06*u, 0, lambda o: motes(o, k, n, lambda q: .9*q/n, 150, (95, 165, 215), .8, seed=24, wind=(.004, -.004, 0))
@scene('v21b')
def _(u, k, n):
    a, N = img('v21b'), near('v21b'); t = ease(seg(u, .12, .95)); s = 330*t; lit = np.clip(a.mean(2)/60, 0, 1); dark = a*f32([.42, .27, .21])+f32([8, 4, 2]); w = np.clip((X+.55*(Y-560)-(-190+980*t)+60*ns(X, Y))/70, 0, 1); beam = G(((Y < 640)).astype(f32), 10); o = fade(dark, a, np.where(Y > 640, w, np.clip(1-t*.95, 0, 1)*np.ones_like(w)).astype(f32)); return o, N, (.12*np.sin(u*2), -.03*u, 1.25*u), .04*np.sin(u*2), 0, 0, lambda o: motes(o, k, n, lambda q: 1.25*q/n, 110, (80, 135, 170), .8, seed=25, wind=(0, .006, 0), a=1-.8*t)
@scene('v22')
def _(u, k, n):
    a, b, N = img('v22'), img('m_v22'), near('v22'); o = a.copy(); dk = 0; sh = 0; K = ((.26, 24, 220, 1), (.60, 340, 532, 0))
    for j, (s, x0, x1, left) in enumerate(K):
        f = np.clip((u*n-(s*n-6))/6, 0, 1)**2; cl = f >= 1; t = u*n-s*n; dk += .5*(np.clip(t/3+1, 0, 1)); sh += np.exp(-t/5)*(t >= 0); y0, y1 = 70, 684; side = (X < 285) if j == 0 else (X >= 285)
        if cl: o = fade(o, b, G(side.astype(f32), 3))
        elif f > 0: ang = (1-f)*1.5; w = (x1-x0)*np.cos(ang); pz = 1+.5*np.sin(ang); h = x0 if left else x1; far = h+(w if left else -w); src = f32([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); g = lambda y: 380+(y-380)*pz; dst = f32([[h, y0], [far, g(y0)], [far, g(y1)], [h, y1]]) if left else f32([[far, g(y0)], [h, y0], [h, y1], [far, g(y1)]]); L = cv2.warpPerspective(b*1.3+6, cv2.getPerspectiveTransform(src, dst), (W, H)); m = np.zeros((H, W), f32); cv2.fillPoly(m, [np.int32(dst*8)], 1, cv2.LINE_AA, 3); o = fade(o, L, m)
    z = ns(X*.8+Y*.5, Y*.8-X*.3+k*1.5); o = o*(1+.35*(z-.45)*(1-dk))[..., None]; q = R(26); L = [(q.rand()*W, 60+q.rand()*60 if j % 2 else 670, K[j % 2][0]*n+q.rand()*3, q.randn()*2, 1.5+2*q.rand(), 16, 5, 36, (70, 82, 95), .45) for j in range(34)]; o = smoke(o, L, k); return o, N, (.03*np.sin(u*3)+.022*sh*np.sin(k*2.4), .022*sh*np.cos(k*2.9), .72*u), 0, .012*sh*np.sin(k*2.1), .014*sh*np.sin(k*1.7), lambda o: motes(o, k, n, lambda q: .9*q/n, 90, (95, 140, 170), .9, seed=27, wind=(0, .008, 0), a=1-.75*dk)
@scene('v23')
def _(u, k, n):
    a, N = img('v23'), near('v23'); t = ease(seg(u, .15, .8)); bm = np.exp(-((X-250-(Y-520)*.0)/(52+Y*.16))**2)*(Y < 530); o = adv(a, .3*np.sin(Y*.03), -4+0*X, k, 26, G((Y < 515).astype(f32), 5)); L = [(100+R(j).rand()*360, 524, -30+j*2.4, R(j+3).randn()*.8, -3.6, 15, 3.6, 62, (34, 40, 48) if j % 2 else (18, 21, 25), .75) for j in range(52)]; o = smoke(o, L, k); o = o+(bm*(.10+.55*t)*(.55+.8*ns(X*.7, Y*.7-k*2)))[..., None]*f32([105, 175, 225])*.75; cr = np.clip((a.mean(2)-34)/80, 0, 1)*((Y > 566) & (Y < 790) & (X > 82) & (X < 488)); gl = G(cr, 3)+.6*G(cr, 12); o = o+gl[..., None]*f32([60, 150, 245])*1.0*t; sh = 3.2*np.sin(k*2.6)*np.exp(-((k % 26)/7.)); m = box(76, 494, 516, 800, 4); o = fade(o, rm(o, sh+0*X, .5*sh+0*X), m); return o, N, (.05*np.sin(u*2.5), .10*np.sin(u*2)*.5, .72*u), .02*np.sin(u*3), 0, 0, lambda o: motes(o, k, n, lambda q: 1.*q/n, 100, (85, 150, 200), .9, seed=28, wind=(0, .006, 0))
@functools.lru_cache(None)
def lava(): a = img('v24'); m = ((a[..., 2] > 105) & (Y > 440)).astype(f32); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)); d = np.clip((Y-450)/570, 0, 1); g = G(m, 10); gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=5), cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=5); tx, ty = -gy, gx; s = np.sign(ty+1e-6); tx, ty = tx*s, ty*s; q = np.hypot(tx, ty)+1e-6; tx, ty = G(tx/q*m, 9), G(ty/q*m, 9); q = np.hypot(tx, ty)+1e-3; return G(m, 2), tx/q*(1.5+9*d), ty/q*(1.0+6*d)
@scene('v24')
def _(u, k, n):
    a, N = img('v24'), near('v24'); m, vx, vy = lava(); o = adv(a, vx, vy, k, 20, np.clip(m*1.4, 0, 1)); o = o*(1+.7*(ns(X*1.8-vx*k*.8, Y*1.8-vy*k*1.2)-.45)*m)[..., None]; q = R(29); L = [(299+q.randn()*9, 224, -30+j*1.5, q.randn()*2.4, -6-3*q.rand(), 10, 3.2, 34, (25, 95, 255) if j % 3 else (26, 24, 48), .8) for j in range(80)]; o = smoke(o, L, k); c = ns(X*.5-k*4, Y*1.4-k)*np.clip((330-Y)/200, 0, 1); o = o*(1+.9*(c-.42))[..., None]; pu = .5+.5*np.sin(k*.45); o = shine(o, 299, 225, 120, (15, 60, 220), .35+.25*pu)
    return o, N, (-.10*np.sin(u*2), .12*np.sin(u*2.4), 1.9*u), -.05*np.sin(u*3), 0, .07*np.sin(u*3), lambda o: motes(o, k, n, lambda q: 1.9*q/n, 170, (35, 120, 255), 1.2, seed=30, wind=(.01, -.035, 0))
def falls(o, k, L):
    for x0, x1, y0, y1 in L: o = adv(o, 0*X, 9+0*X, k, 14, box(x0, x1, y0, y1, 5))
    return o
@scene('v25a')
def _(u, k, n):
    a, N = img('v25a'), near('v25a'); w = G(((a[..., 0] > a[..., 2]*1.05) & (Y > 470) & (raw('v25a') < .75)).astype(f32), 7); o = adv(a, (X-300)/300*3.2*np.clip((Y-440)/500, 0, 1), 7.5*np.clip((Y-440)/500, 0.05, 1), k, 24, np.clip(w*1.2, 0, 1)); o = falls(o, k, ((62, 128, 350, 530), (228, 285, 338, 470), (356, 400, 362, 446), (400, 440, 425, 520))); z = ns((X+60)/np.maximum(Y+120, 80)*300-k*1.8, 0*Y+300)*np.clip(1-Y/620, 0, 1); o = o+z[..., None]*f32([70, 130, 165])*.5; q = R(31); L = [(-20-q.rand()*150, 500+q.rand()*170, 7+3*q.rand(), -2.2-q.rand()*1.6, 15+10*q.rand(), q.rand()*6, q.rand()*30) for _ in range(9)]
    return birds(o, L, k, (245, 248, 250)), N, (-.06*np.sin(u*3), .10*np.sin(u*2.2), 2.1*u), .05*np.sin(u*3), 0, -.05*np.sin(u*3), lambda o: motes(o, k, n, lambda q: 2.1*q/n, 90, (170, 225, 245), .9, seed=32, wind=(.004, -.006, 0))
@scene('v25b')
def _(u, k, n):
    a, N = img('v25b'), near('v25b'); d = np.clip((Y-515)/500, 0, 1); w = G((np.abs(X-298) < 14+300*d).astype(f32)*(Y > 515), 5); o = rm(a, 8*w*d*np.sin(Y*(.5-.36*d)-k*.55), 5*w*d*np.sin(Y*.12-k*.4+X*.02)); o = adv(o, 0*X, 5*d, k, 22, w*.8); t = (raw('v25b') > .05)*(Y < 560); o = fade(o, rm(o, 4*np.sin(k*.15+Y*.011+X*.01), 2*np.sin(k*.12+X*.02)), G(t.astype(f32), 6)); o = shine(o, 298, 480, 210, (110, 190, 240), .10+.05*u)
    return o, N, (.03*np.sin(u*3), .08*np.sin(u*2.5), 2.1*u), .02*np.sin(u*4), 0, 0, lambda o: motes(motes(o, k, n, lambda q: 2.6*q/n, 110, (120, 210, 250), .9, seed=33, wind=(0, -.004, 0)), k, n, lambda q: 2.6*q/n, 18, ((190, 180, 250), (215, 235, 250)), 3., seed=34, wind=(-.01, .012, 0), alight=False)
@scene('outro')
def _(u, k, n):
    a, N = img('outro'), near('outro'); w = np.clip((Y-533)/400, 0, 1); o = rm(a, 7*w*np.sin(Y*(.28-.17*w)-k*.34), 3.5*w*np.sin(X*.02+k*.18)); T = G(((raw('outro') > .06) & (Y < 505)).astype(f32), 3); o = fade(o, rm(o, 5*np.clip((520-Y)/280, 0, 1)*np.sin(k*.14+Y*.01+X*.008), 1.6*np.sin(k*.11+X*.03)), T); c = ns(X*.32-k*2.4, Y*2.2+700)**2.4*np.clip((470-Y)/250, 0, 1); o = o+c[..., None]*f32([120, 140, 165])*.55*ease(u*3); q = R(35); L = [(200+q.rand()*170, 260+q.rand()*160, 3+5*q.rand(), -2.5-2.5*q.rand(), 9+6*q.rand(), q.rand()*6, 6+q.rand()*50) for _ in range(16)]
    return birds(o, L, k), N, (.04*u, .05*u, .62*u), 0, .03*u, 0, lambda o: motes(o, k, n, lambda q: 1.*q/n, 50, (120, 170, 205), .8, seed=36)
UP = {'v10': 190, 'v13': 100, 'v14': 130, 'v15': 130, 'v21a': 120, 'v21b': 170, 'v23': 120}
def lift(a, d, near=False): return cv2.copyMakeBorder(a[d:], 0, d, 0, 0, cv2.BORDER_REPLICATE if near else cv2.BORDER_REFLECT)
def frame(i, k, n):
    a, N, pos, yaw, pitch, roll, over = S[i](k/(n-1), k, n); d = UP.get(i, 0); a, N = (lift(a, d), lift(N.astype(f32), d, True)) if d else (a, N); o = a if pos is None else F.view(a.astype(f32), N.astype(f32), pos, yaw, pitch, roll, tear=9 if i in ('intro', 'v1') else 1.06); return (over(o) if over else o).clip(0, 255).astype(np.uint8)
if __name__ == '__main__':
    if len(sys.argv) > 5 and sys.argv[4] == 'k': [cv2.imwrite(f'{sys.argv[5]}/{i}.png', lift(img(i), d)) for i, d in UP.items() if i != 'v15']; sys.exit() # the key pictures as the generator must see them
    PL = {r[0]: RJ.frames(k) for k, r in enumerate(RJ.R)}
    for i in sys.argv[4:] or list(PL):
        os.makedirs(f'{O}/{i}', exist_ok=True); n = PL[i]; st = int(os.environ.get('STEP', 1))
        for k in range(0, n, st): cv2.imwrite(f'{O}/{i}/{k:04d}.jpg', frame(i, k, n), [1, 95])
        print(i, n, flush=True)
