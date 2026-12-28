# The shapes: whatever hangs loose, stands in the wrong place or is torn goes, stretch by stretch, after rens.py.  form.py IN OUT id [k…]
import sys, os, glob, cv2, numpy as np
A, B, I = sys.argv[1:4]; F = sorted(glob.glob(f'{A}/{I}/*.jpg')); N = len(F); os.makedirs(f'{B}/{I}', exist_ok=True); W, H = 1080, 1920; f32 = np.float32
KS = [int(x) for x in sys.argv[4:]] or range(N); ss = lambda x, a, b: (lambda v: v*v*(3-2*v))(np.clip((x-a)/(b-a), 0, 1)); Y, X = np.mgrid[0:H, 0:W].astype(f32); G = np.array([.114, .587, .299], f32); ip = lambda k, a, b: np.interp(k, a, b); EL = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
_c = {}
def rd(k):
    k = int(np.clip(k, 0, N-1))
    if k not in _c:
        if len(_c) > 16: _c.pop(next(iter(_c)))
        _c[k] = cv2.imread(F[k])
    return _c[k]
sm = lambda o, d=4: cv2.resize(o, (W//d, H//d), interpolation=cv2.INTER_AREA); up = lambda o: cv2.resize(o, (W, H), interpolation=cv2.INTER_CUBIC); bl = lambda o, s: cv2.GaussianBlur(o, (0, 0), s)
D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gr = lambda k: cv2.cvtColor(sm(rd(k)), cv2.COLOR_BGR2GRAY)
def home(k, j): # picture j as seen from where the camera stands in picture k
    if j == k: return rd(k).astype(f32)
    q = D.calc(gr(k), gr(j), None); y, x = np.mgrid[8:480:12, 8:270:12]; a = np.stack([x.ravel(), y.ravel()], 1).astype(f32); M, _ = cv2.findHomography(a, a+q[y.ravel(), x.ravel()], cv2.RANSAC, 1.5); S = np.diag([4., 4., 1.])
    return cv2.warpPerspective(rd(j), S@M@np.linalg.inv(S), (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(f32)
def others(k, q, steps, wide=3): # what usually stands in each place, by brightness; several of them together, so no seams
    J = sorted({int(np.clip(k+s, 0, N-1)) for s in steps}); wide = min(wide, len(J)); P = np.stack([home(k, j) for j in J]); L = np.stack([up(bl(sm(p)@G, 1.5)) for p in P]); n = np.argsort(L, 0); c = int(round(q*(len(J)-wide))); return sum(np.take_along_axis(P, n[c+i][None, ..., None], 0)[0] for i in range(wide))/wide
lum = lambda o, s: up(bl(sm(o)@G, s))
def fill(o, m, src=None, s=(7, 24, 80), grain=.8): # what is masked is filled from round about
    h = lambda v: cv2.resize(v, (W//2, H//2), interpolation=cv2.INTER_AREA); q, g = h(o), 1-h(np.clip(m*2.5, 0, 1))
    if src is not None: g = g*h(src)
    R = None
    for z in reversed(s): e = bl(g, z)[..., None]; c = bl(q*g[..., None], z); R = c/(e+1e-4) if R is None else (c+R*.05)/(e+.05)
    return up(R)+np.random.RandomState(7).randn(H, W, 1).astype(f32)*grain
def spots(o, reg, thr, n=21, g=9, sign=0, small=2500): # small things against a calm ground: mask
    q = np.clip(sm(o, 2), 0, 255).astype(np.uint8); M = cv2.resize(cv2.medianBlur(cv2.resize(q, (270, 480), interpolation=cv2.INTER_AREA), n), (540, 960), interpolation=cv2.INTER_LINEAR).astype(f32); d = q.astype(f32)@G-M@G; c = np.abs(q.astype(f32)-M).max(-1); d = c if sign == 0 else np.maximum(d*sign, 0)
    b = ((d > thr) & (sm(reg, 2) > .3)).astype(np.uint8); _, lab, st, _ = cv2.connectedComponentsWithStats(b, connectivity=8); ok = np.flatnonzero(st[:, 4] < small); b = (np.isin(lab, ok) & (lab > 0)).astype(np.uint8); return np.clip(up(bl(cv2.dilate(b, EL(g)).astype(f32), 2))*1.3, 0, 1)*np.clip(reg*3, 0, 1)
mix = lambda o, R, m: o*(1-m[..., None])+R*m[..., None]
def stroke(P, w, s=4): M = np.zeros((H, W), np.uint8); cv2.polylines(M, [np.rint(np.array(P)).astype(np.int32)], False, 255, w, cv2.LINE_AA); return bl(M.astype(f32)/255, s)
def keyed(k, T): # a line that moves: {k: points}
    q = sorted(T); return np.stack([[ip(k, q, [T[j][i][d] for j in q]) for d in (0, 1)] for i in range(len(T[q[0]]))])
def noise(seed, c, h=H, w=W): r = np.random.RandomState(seed); return sum(cv2.resize(r.rand(int(c*2**j*h/w)+3, c*2**j+3).astype(f32), (w, h), interpolation=cv2.INTER_CUBIC)*.5**j for j in range(4))/1.875
if I == 'v8': # the ink: round drops that sink into the paper and dissolve in the light
    r0 = np.random.RandomState(5); DROP = [(640, 560, 30, 46, 66), (485, 690, 23, 54, 74), (535, 838, 66, 62, 88), (692, 905, 92, 38, 64), (818, 1030, 46, 28, 50)]; INK = []
    for j, (x, y, R, a, b) in enumerate(DROP):
        ph = r0.rand(8)*6.28; am = r0.rand(8)*.10+.02; sat = []
        for _ in range(int(3+R/14)): t = r0.rand()*6.28; e = 1.18+r0.rand()**2*.9; sat.append((np.cos(t)*e*R, np.sin(t)*e*R, R*(.02+.09*r0.rand()**3)+1.4, r0.rand()))
        INK.append((x, y, R, a, b, ph, am, sat, noise(20+j, 9, 640, 640)))
def clean1(o, k):
    m = np.zeros((H, W), f32); c = lambda *P: [(540+1.08*x, 200+1.08*y) for x, y in P]
    for T, w, a, b in (({30: c((235, 119), (350, 116)), 44: c((372, 101), (520, 98)), 60: c((470, 88), (560, 86))}, 34, 24, 62), ({30: c((250, 200), (350, 206)), 44: c((330, 196), (440, 200))}, 26, 24, 50), ({24: c((120, 366), (290, 366)), 44: c((262, 366), (420, 366)), 60: c((300, 366), (470, 366))}, 30, 18, 64),
                       ({30: c((95, 612), (150, 650), (195, 705), (245, 765)), 44: c((145, 600), (250, 645), (290, 700), (385, 795)), 60: c((240, 600), (340, 635), (425, 668), (470, 700)), 80: c((300, 610), (400, 650), (500, 690), (560, 720))}, 44, 20, 81), ({30: c((250, 560), (270, 610)), 44: c((300, 712), (400, 755)), 60: c((285, 766), (345, 796))}, 34, 36, 70), ({36: c((0, 803), (110, 803)), 60: c((0, 803), (120, 806))}, 26, 36, 66)):
        if a <= k <= b: m = np.maximum(m, stroke(keyed(k, T), w)*float(min(1, (k-a+1)/3, (b-k+1)/3)))
    if m.max() > 0: h = sm(o, 2); M = up(cv2.GaussianBlur(cv2.morphologyEx(h, cv2.MORPH_OPEN, np.ones((29, 1), np.uint8)), (0, 0), sigmaX=2.2, sigmaY=5)); d = lum(o, .8)-lum(M, 1.5); m = np.clip(m*1.6, 0, 1)*ss(d, 6, 16); m = np.clip(up(bl(cv2.dilate(sm(m), EL(5)), 1.6))*1.3, 0, 1); o = mix(o, M+(o-bl(o, 2))*.25, m)
    r = ss(X, 380, 430)*(1-ss(X, 760, 820))*ss(Y, 1098, 1108)*(1-ss(Y, 1150, 1166)); q = sm(o, 2); M = cv2.erode(q, EL(9)); d = up((q-cv2.morphologyEx(q, cv2.MORPH_OPEN, EL(9)))@G); m = np.clip(up(bl(cv2.dilate(sm(ss(d, 9, 20), 2), EL(5)), 1.5))*1.3, 0, 1)*r; o = mix(o, up(bl(cv2.morphologyEx(q, cv2.MORPH_OPEN, EL(9)), 1.5)), m) # white splashes on the ridge
    r = ss(X, 860, 900)*(1-ss(Y, 1020, 1060))*float(1-ss(k, 34, 44)); r = r*(1-ss(up(bl(sm(o[..., 2]-.9*o[..., 0]), 5)), -12, 4)); m = spots(o, r, 8, small=300); o = mix(o, fill(o, m), m)
    if k >= 40: # a black hole and a shiny bean in the cloud on the left
        T = range(40, 81, 5); q = sm(o, 2); d, h = q@G, q[..., 2]-q[..., 0]; Yq, Xq = np.mgrid[.5:H:2, .5:W:2].astype(f32); N = lambda w, s: bl(q*w[..., None], s)/(bl(w, s)+1e-3)[..., None]
        C = lambda dx, dy: cv2.warpAffine(q, np.array([[1, 0, -dx/2], [0, 1, -dy/2]], f32), (W//2, H//2), borderMode=cv2.BORDER_REFLECT)
        def put(m, dx, dy, t): c = C(dx, dy); g = bl(c, 14); l = N(t, 14); return np.clip(c-g, -26, 26)+l # the grain of the cloud beside it, in the light of the place
        x = ip(k, T, (345, 305, 269, 237, 207, 179, 159, 145, 135)); e = np.sqrt(((Xq-x+16)/40)**2+((Yq-572)/42)**2); w = ss(h, 10, 30)*ss(d, 70, 95); m = np.clip(bl(cv2.dilate((1-w)*(e < 1), EL(7)), 1.6)*1.25, 0, 1)*(1-ss(e, .85, 1.15)); q = q+(put(m, -84, 24, w)-q)*m[..., None]
        x = ip(k, T, (318, 284, 254, 224, 200, 176, 156, 142, 132)); y = ip(k, T, (822, 822, 822, 822, 814, 812, 812, 810, 810)); m2 = m*0
        for cx, cy, rx, ry in ((x-6, y-2, 46, 36), (ip(k, (40, 45, 50, 56, 64, 72, 80), (385, 350, 323, 298, 263, 237, 222)), ip(k, (40, 56, 72, 80), (936, 930, 922, 920)), 46, 40)): # only what stands out from the cloud around it goes
            e = np.sqrt(((Xq-cx)/rx)**2+((Yq-cy)/ry)**2); d = q@G; n = N(ss(e, .75, 1.05), 11); t = ss(np.abs(d-n@G), 7, 17)*(1-ss(e, .8, 1.05)); t = np.clip(bl(cv2.dilate(t.astype(f32), EL(9)), 3)*1.3, 0, 1); q = q+(n-q)*t[..., None]; m2 = np.maximum(m2, ss(t, 0, .05))
        if k > 54: # chips at the foot of the opening and in a notch
            z = np.clip(q, 0, 255).astype(np.uint8); v = float(ss(k, 54, 58))
            for cx, cy, rx, ry, n0 in ((535, 968, 100, 58, 47), (ip(k, (56, 64, 70, 75, 80), (285, 258, 240, 229, 220)), 714, 44, 46, 17)):
                e = np.sqrt(((Xq-cx)/rx)**2+((Yq-cy)/ry)**2); x0, x1, y0, y1 = max(0, int((cx-rx)/2)-26), int((cx+rx)/2)+26, int((cy-ry)/2)-26, int((cy+ry)/2)+26; n = q.copy(); n[y0:y1, x0:x1] = bl(cv2.medianBlur(z[y0:y1, x0:x1], n0).astype(f32), 2.5); t = ss(np.abs(q-n).max(-1), *((10, 24) if n0 > 20 else (26, 44)))*(1-ss(e, .8, 1.05)); t = np.clip(bl(cv2.dilate(t.astype(f32), EL(7)), 2)*1.4, 0, 1)*v; q = q+(n-q)*t[..., None]; m2 = np.maximum(m2, ss(t, 0, .05))
        M = up(np.maximum(m, m2)); o = mix(o, up(np.clip(q, 0, 255)), np.clip(M*1.15, 0, 1))
    return o
def tear(): # the sky splits: picture 40 is whole and clean, so its clouds are led back to the line of the lightning, and from there they glide apart
    f = clean1(rd(40).astype(f32), 40); q = bl(f, 3); d = ss(q[..., 2]-q[..., 0], -34, -6); n, lb = cv2.connectedComponents((sm(d) < .5).astype(np.uint8)); M = (lb == lb[175, 145]).astype(f32); M = cv2.morphologyEx(M, cv2.MORPH_CLOSE, EL(5)); M[int(1046/4):] = 0; A = 1-ss(up(bl(M, .8)), .3, .7) # all that is not the opening
    y = np.arange(H//4); x = np.arange(W//4); m = M > .5; has = m.sum(1) > 2; L = np.where(has, np.argmax(m, 1), 0).astype(float); R = np.where(has, W//4-1-np.argmax(m[:, ::-1], 1), 0).astype(float); g = y[has]; L = np.interp(y, g, L[has]); R = np.interp(y, g, R[has]); L[~has] = R[~has] = (L[has][-1]+R[has][-1])/2
    e = lambda v, s: np.interp(np.arange(H), y*4+1.5, cv2.GaussianBlur(cv2.medianBlur((v*4+1.5).astype(f32)[:, None], 5), (1, 0) if 0 else (1, 121), s)[:, 0]).astype(f32)[:, None]
    b = rd(10).astype(f32)@G; b = b-cv2.GaussianBlur(b, (0, 0), 30); b[:, :420] = b[:, 700:] = 0; w = np.maximum(b, 0)**2; r = np.arange(H); c = (w*X).sum(1)/np.maximum(w.sum(1), 1); ok = (w.max(1) > 900) & (r < 985); c = np.interp(r, r[ok], c[ok]).astype(f32); c = cv2.GaussianBlur(c[:, None], (1, 61), 14)
    return f, A, e(L, 14), e(R, 14), c, b
if I == 'v1': TEAR = tear()
if I == 'v11':
    HANG = [((756, 748), (90, 90), 6, .9), ((740, 912), (84, 92), 12, -.7), ((846, 840), (30, 32), 3, 1.6), ((919, 938), (38, 44), 17, -1.4)]; TX = [(0, 12, 24, 32, 40), (0, 5, 27, 72, 110), (0, -4, -20, -10, 0)] # the blocks that hung in the air: where, how large, when they let go, how they turn
for k in KS:
    o = rd(k).astype(f32)
    if I == 'intro': r = 1-ss(Y, 1040, 1062); m = spots(o, r, 7); o = mix(o, fill(o, m), m)
    elif I == 'v1' and k >= 40: o = clean1(o, k)
    elif I == 'v1':
        o = clean1(o, k); f, A, L, R, c, b = TEAR; sky = rd(1).astype(f32); far = ss(np.abs(X-c), ip(k, (0, 9, 12, 40), (40, 60, 110, 430)), ip(k, (0, 9, 12, 40), (300, 340, 420, 700))); base = mix(sky, o, far) if k > 1 else o
        bolt = ss(b, 12, 60)*ss(Y, -1, 0)*(1-ss(Y, ip(k, (1, 10), (60, 990))-130, ip(k, (1, 10), (60, 990)))); bolt = np.maximum(bolt, 0)*float(ss(k, 1, 4)*(1-ss(k, 12, 21))); p = mix(base, np.maximum(base, rd(10).astype(f32)), bolt); p = p+up(bl(sm(bolt), 9))[..., None]*np.array([70, 52, 34], f32)
        s = float(ip(k, (10, 14, 40), (0, .06, 1)))
        if s > 0:
            S = np.zeros((H, W), f32); T = np.zeros((H, W, 3), f32); mid = (L+R)/2
            fr0 = bl(np.random.RandomState(5).randn(H//4, W//4).astype(f32), 9); fr0 = up(fr0/fr0.std())
            for E, z in ((L, -1), (R, 1)):
                h = (E-c)*(1-s); u = np.maximum((X-(c+(E-c)*s))*z, 0); mx = X+h*np.exp(-(u/430)**2); my = Y; a = cv2.remap(A, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)*((mx-mid)*z > 0)*((X-c)*z > -34); a = np.where((mx-mid)*z > 0, a, 0); t = cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); T = np.where((a > S)[..., None], t, T); S = np.maximum(S, a)
            n = bl(sm(S), 9)+1e-3; fil = up(bl(sm(T*S[..., None]), 9)/n[..., None]); yb = float(ip(k, (10, 16, 32), (700, 860, 1075))); z = (1-S)*ss(Y+fr0*14, yb-70, yb+10); T = T*S[..., None]+fil*(1-S[..., None]); S = np.maximum(S, z) # the foot closes last
            q = f*(1-S[..., None])+T*S[..., None]; gap = (1-S)*(Y < 1060); gl = up(bl(sm(gap), 7))[..., None]*np.array([120, 92, 62], f32)*(1-s)**1.5; q = q+gl*(.35+.65*S[..., None])
            wd = ip(k, (10, 14, 24, 34, 39), (6, 60, 230, 520, 900)); fr = fr0; V = 1-ss(np.abs(X-c)+fr*wd*.10, wd*.55, wd*1.15); V = V*(1-ss(Y+fr*10, ip(k, (12, 40), (985, 1050)), ip(k, (12, 40), (1060, 1130)))); V = V*(1-S*(1-float(.12+.88*ss(k, 11, 22)))); p = np.maximum(mix(p, q, V), p*bolt[..., None])
        o = mix(p, o, ss(Y, 1080, 1112))
    elif I == 'v3':
        a = float(ss(k, 9, 12)*(1-ss(k, 24, 28)))
        if a > 0: m = np.exp(-(((X-500)/150)**4+((Y-ip(k, (10, 24), (398, 380)))/40)**4))*a; m = np.clip(m*1.2, 0, 1); q = bl(o, 3); l, rr = q[:, 290:320].mean(1), q[:, 690:720].mean(1); u = np.clip((X-305)/400, 0, 1)[..., None]; o = mix(o, l[:, None]*(1-u)+rr[:, None]*u+np.random.RandomState(k).randn(H, W, 1).astype(f32)*.8, m) # the cloud of the old peak
    elif I == 'v4':
        hz = ip(k, (0, N-1), (238, 205)); r = 1-ss(Y, hz-46, hz-34); m = spots(o, r, 12, n=7, small=70, g=7); o = mix(o, fill(o, m, src=r), m)
        w = ss(Y, 860, 1000)*ss(o[..., 0]-.80*o[..., 2], -4, 14); L = (o@G)[..., None]; o = mix(o, L*np.array([.80, .97, 1.13], f32), up(bl(sm(w), 2))*.9) # the clay has no blue in it
    elif I == 'v5':
        hz = float(ip(k, (0, 76), (674, 624))); q = sm(o, 2); r = 1-ss(np.mgrid[0:960, 0:540][0].astype(f32), hz/2-7, hz/2-5); M = np.stack([cv2.medianBlur(np.clip(cv2.resize(q[..., c], (270, 480), interpolation=cv2.INTER_AREA), 0, 255).astype(np.uint8), 31) for c in range(3)], -1).astype(f32); M = cv2.resize(M, (540, 960), interpolation=cv2.INTER_LINEAR); y0 = int(hz/2)-8
        S = M.copy(); S[y0:] = S[y0-1:y0]; low = ss(np.mgrid[0:960, 0:540][0].astype(f32), hz/2-75, hz/2-30)[..., None]; far = S.copy(); far[int(hz/2)-52:] = S[int(hz/2)-52:int(hz/2)-51]; far = cv2.GaussianBlur(far, (0, 0), 30); S = bl(S, 9)*(1-low)+far*low # a calm sky down to the horizon, and no second ground in the haze
        o = mix(o, up(S)+np.random.RandomState(k).randn(H, W, 1).astype(f32)*.9, 1-ss(Y, hz-3, hz+1)); b = ss(Y, hz-1, hz+2)*(1-ss(Y, hz+16, hz+60)); o = mix(o, cv2.GaussianBlur(o, (0, 0), sigmaX=34, sigmaY=2.2), b*.92)
        hzb = np.exp(-((Y-hz)/9)**2); o = mix(o, bl(o, 5), hzb*.8)
    elif I == 'v6a':
        R = others(k, .30, (-22, -17, -12, -8, -4, 0, 4, 8, 12, 17, 22)); d = lum(o, 1.6)-lum(R, 1.6); c = np.abs(up(bl(sm(o-R), 2))).max(-1); sun = 1-ss(np.hypot(X-760, Y-ip(k, (0, 92), (465, 400))), 190, 330); hz = 560
        air = (1-ss(Y, 640, 700))*(1-sun); m = np.maximum(ss(d, 5, 12), ss(c, 9, 18))*air; m = np.clip(up(cv2.dilate(sm(m), EL(7))), 0, 1); o = mix(o, R, np.clip(up(bl(sm(m), 2.2))*1.25, 0, 1))
        R = others(k, .5, (-22, -17, -12, -8, -4, 0, 4, 8, 12, 17, 22)); h = lambda e: e-bl(e, 40); g = np.clip(up((bl(sm(o), 34)+1)/(bl(sm(R), 34)+1)), .75, 1.4); R = R*g; tw = ip(Y[:, 0], (640, 800, 1300), (45, 90, 270))[:, None]; e = np.abs(h(bl(sm(o)-sm(R), 3))).max(-1); m = ss(up(e), 8, 17)*ss(Y, 640, 700)*ss(np.abs(X-545), tw, tw+50); o = mix(o, R, np.clip(up(bl(cv2.dilate(sm(m), EL(11)), 3.5))*1.3, 0, 1)) # and what blew over the sand
    elif I == 'v6b':
        R = others(k, .72, (-15, -11, -8, -5, 0, 5, 8, 11, 15)); d = lum(R, 3)-lum(o, 3); riv = ss(X, ip(k, (0, 96), (640, 560)), ip(k, (0, 96), (700, 620)))*ss(Y, 540, 580)*(1-ss(Y, 1120, 1200))*ss(lum(R, 4), 95, 130); m = np.clip(up(bl(cv2.dilate(sm(ss(d, 10, 24)*riv), EL(9)), 2.5))*1.3, 0, 1); o = mix(o, R, m) # the smoke over the river
        x1 = ip(k, (0, 9, 26, 44, 60), (0, 300, 300, 330, 60)); r = (1-ss(X, x1-40, x1+20))*ss(Y, 860, 885)*(1-ss(Y, 1015, 1060)); b = ss(o[..., 0]-1.02*o[..., 2], 0, 14)*ss(o@G, 18, 40)*r; b = np.clip(up(bl(cv2.dilate(sm(b), EL(7)), 1.8))*1.3, 0, 1); L = (bl(o, 3)@G)[..., None]; o = mix(o, np.minimum(L*.20+6, 26)*np.array([.95, .98, 1.08], f32)+(o-bl(o, 3))*.25, b) # the pale blade under the smoke is dark ground
        if 80 <= k <= 95: x = ip(k, (80, 95), (262, 232)); r = np.exp(-((X-x)/44)**4)*ss(Y, 170, 210)*(1-ss(Y, 660, 720))*float(ss(k, 80, 83)*(1-ss(k, 92, 95))); R2 = others(k, .5, (-14, -11, -8, 8), 2); o = mix(o, R2, np.clip(r*1.2, 0, 1))
        for x, y, w, h, k0, k1 in ((470, 425, 110, 56, 4, 10), (560, 700, 72, 96, 17, 22)): # a bird out of the smoke, a flame at the trees
            if k0 <= k <= k1: R2 = others(k, .5, (-12, -10, -8, 8, 10, 12), 2); m = np.exp(-(((X-x)/w)**4+((Y-y)/h)**4)); c = np.abs(up(bl(sm(o-R2), 1.2))).max(-1); m = np.clip(m*1.2, 0, 1)*ss(up(cv2.dilate(sm(ss(c, 7, 16)), EL(9))), 0, .8); o = mix(o, R2, bl(m, 3))
        hz = 390; m = spots(o, (1-ss(Y, hz-30, hz))*ss(X, 560, 700), 9); o = mix(o, fill(o, m), m)
    elif I == 'v8':
        q = sm(o, 2); L = bl(q@G, 1.2); dk = (L < ip(np.arange(540), (240, 330), (105, 150))[None]).astype(np.uint8); big = cv2.morphologyEx(np.pad(dk, 60, mode='edge'), cv2.MORPH_OPEN, EL(91))[60:-60, 60:-60]; n, lab = cv2.connectedComponents(big); tr = (lab == lab[6, 530]) if big[6, 530] else big > 0 # what lies beyond the edge of the page
        ey = np.array([np.flatnonzero(tr[:600, x]).max() if tr[:600, x].any() else np.nan for x in range(540)]); xs = np.arange(540); ok = ~np.isnan(ey)
        for _ in range(4): p = np.polyfit(xs[ok]/540, ey[ok], 4); e = np.polyval(p, xs/540); ok = ok & (np.abs(np.nan_to_num(ey, nan=9e9)-e) < 14+0*e) if ok.sum() > 60 else ok
        YY = np.mgrid[0:960, 0:540][0].astype(f32); page = (YY > e[None]+11).astype(f32); bot = np.zeros_like(big); n, lab = cv2.connectedComponents(cv2.morphologyEx(np.pad(dk, 60, mode='edge'), cv2.MORPH_OPEN, EL(41))[60:-60, 60:-60]); c = lab[955, 4]
        if c and k < 40: bot = cv2.dilate((lab == c).astype(np.uint8), EL(15))*(YY > 520)
        page = page*(1-bot); XX = np.mgrid[0:960, 0:540][1]; top = bl(cv2.dilate(np.where(page > 0, L, 0).astype(f32), EL(55)), 12); d = (((L < 82) | ((L < top*.84) & (k >= 34) & (XX > ip(k, (34, 60), (300, 240))))) & (page > 0) & (YY < 760)).astype(np.uint8); d = cv2.morphologyEx(d, cv2.MORPH_OPEN, EL(3)); fold = np.abs(np.mgrid[0:960, 0:540][1]-ip(k, (0, 92), (285, 205))) < 26; near = cv2.dilate(d, EL(19)); m = np.maximum(cv2.resize(near.astype(f32)*page, (W, H)), spots(o, cv2.resize(page, (W, H)), 11, n=21, sign=-1, small=900)); m = np.clip(bl(m, 3)*1.15, 0, 1); o = mix(o, fill(o, m, src=cv2.resize(page, (W, H)), s=(8, 26, 70)), m)
        M = cv2.resize(cv2.medianBlur(np.clip(cv2.resize(sm(o, 2), (270, 480), interpolation=cv2.INTER_AREA)@G, 0, 255).astype(np.uint8), 25), (540, 960)).astype(f32); c = ((sm(o, 2)@G < M-13) & (YY > e[None]-34) & (YY < e[None]+16) & (XX > 330)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(c, cv2.MORPH_OPEN, EL(7))) # ink on the very edge
        p = np.isin(lab, [j for j in range(1, n) if max(st[j][2], st[j][3]) < 46 and st[j][4] > .5*st[j][2]*st[j][3]]).astype(np.uint8); p = np.clip(up(bl(cv2.dilate(p, EL(11)).astype(f32), 2))*1.3, 0, 1); o = mix(o, fill(o, p, s=(5, 12, 40)), p)
        dx, dy = ip(k, (0, 92), (0, -120)), ip(k, (0, 45, 92), (0, 62, 80)); al = np.zeros((H, W), f32); hot = np.zeros((H, W), f32); wet = np.zeros((H, W), f32)
        for x, y, R, a, b, ph, am, sat, nz in INK:
            e = float(np.clip((k-a)/(b-a), 0, 1))
            if e >= 1: continue
            cx, cy = x+dx, y+dy; h = 320; fn = noise(40+int(x), 34, 640, 640); x0, y0 = int(cx)-h, int(cy)-h; yy, xx = np.mgrid[0:2*h, 0:2*h].astype(f32); u, v = (xx-(cx-x0)), (yy-(cy-y0))/.70; v = v-u*.10; r, th = np.hypot(u, v), np.arctan2(v, u); rad = R*(1-.12*max(0, (k-a)/(b-a) if a < k < b else 0))*(1+sum(am[j]/(j+1)**.6*np.cos((j+2)*th+ph[j]) for j in range(6))+.10*(nz-.5)+.05*(fn-.5)); f = ss(rad-r, -1.6, 2.2); edge = 1-e
            for px, py, pr, pt in sat:
                f = np.maximum(f, ss(pr-np.hypot(u-px, v-py), -1.2, 1.6)*float(1-ss(e, pt*.5, pt*.5+.35)))
            if e > 0: f = bl(f.astype(f32), .6+9*e)*(1-e)**1.25 # it thins out in the light
            f = f*(.955+.045*ss(-(rad-r), -R*.3, 0))*(1+.05*(nz-.75)); hl = np.exp(-(((u+R*.26)/(R*.36))**2+((v+R*.46)/(R*.13))**2))*ss(rad-r, 0, 5)*(1-e)**2; z = ss(e, 0, .25)*(1-e)*np.exp(-(r/(R*1.5))**2)
            x1, x2, y1, y2 = max(0, x0), min(W, x0+2*h), max(0, y0), min(H, y0+2*h); s = np.s_[y1-y0:y2-y0, x1-x0:x2-x0]; al[y1:y2, x1:x2] = np.maximum(al[y1:y2, x1:x2], f[s]); hot[y1:y2, x1:x2] = np.maximum(hot[y1:y2, x1:x2], z[s]); wet[y1:y2, x1:x2] = np.maximum(wet[y1:y2, x1:x2], hl[s])
            rr = np.random.RandomState(int(x)); M = np.zeros((H, W), np.uint8)
            if e > 0: # what loosens drifts away as fine dust
                for _ in range(int(R*1.3)):
                    q0, q1, q2, q3 = rr.rand(4); born = a+(b-a)*q0; age = k-born; an = q1*6.28; rd_ = R*q2**.5
                    if 0 < age < 16: s_ = age/16; cv2.circle(M, (int((cx+np.cos(an)*rd_+(18+30*q3)*s_**1.2*2)*8), int((cy+np.sin(an)*rd_*.7-(30+60*q3)*s_)*8)), int((1.3+1.5*q3)*(1-s_*.6)*8), int(235*(1-s_)), -1, cv2.LINE_AA, 3)
                al = np.maximum(al, M.astype(f32)/255*.75)
        al = al*.97; tone = np.array([20, 15, 17], f32)+14*(noise(3, 14)[..., None]-.45)+(o-bl(o, 2))*.3; o = o*(1-al[..., None])+(tone*.9+o*.08)*al[..., None]; o = o+hot[..., None]*np.array([20, 46, 70], f32)*.5+wet[..., None]*np.array([64, 80, 92], f32)*.6
    elif I == 'v9': # between the leaves of the gate: only sky above the garden, no torn palm leaves
        c = 2.7; xl, xr = (float(ip(k, (0, 10, 16, 20, 24, 28, 32, 36, 40), q))*c for q in ((102, 97, 83, 72, 61, 51, 41, 27, -60), (292, 300, 303, 308, 311, 318, 325, 336, 350))); xr = xr if k <= 40 else float(ip(k, (40, 44, 47), (350, 366, 420)))*c
        ap, el, er = (float(ip(k, (0, 10, 16, 20, 24, 28, 32, 36, 40), q))*c for q in ((125, 113, 95, 80, 59, 35, 7, -40, -90), (160, 150, 137, 122, 110, 84, 52, 8, -60), (155, 150, 142, 133, 114, 98, 74, 44, -10))); xc = (xl+xr)/2; hw = (xr-xl)/2; e = np.where(X < xc, el, er); arch = ap+(e-ap)*np.abs(np.clip((X-xc)/hw, -1.4, 1.4))**2.3
        yl = np.where(X < W/2, 495, 512); inn = ss(X, xl+2, xl+9)*(1-ss(X, xr-10, xr-3))*ss(Y, arch+3, arch+11)*(1-ss(Y, yl-20, yl+45)); side = np.where(X < W/2, 1-ss(X, 345, 380), ss(X, 690, 712)); a = float(ss(k, 8, 15)); m = inn*side*a
        r = np.clip(ss(X, xl+12, xl+30)*(1-ss(X, xr-30, xr-12))*ss(Y, arch+14, arch+26)*(1-ss(Y, 588, 606)), 0, 1)*(1-side); p = spots(o, r, 8, n=31, small=4000); o = mix(o, fill(o, p, src=np.clip(ss(Y, arch+14, arch+26)*(1-ss(Y, 588, 606))*(1-side), 0, 1)), p)
        q = cv2.GaussianBlur(sm(o), (0, 0), 3); yt = np.clip(int((ap+60)/4), 0, 140); cc = [np.median(q[:, u:v], 1) for u, v in ((98, 112), (154, 170))]; hh = np.arange(480); v0 = max(yt, 0)
        cc = [cv2.GaussianBlur(np.stack([np.interp(hh, hh[v0:128], c_[v0:128, j]) for j in range(3)], 1).astype(f32)[:, None], (1, 61), 9)[:, 0] for c_ in cc]; mid = (cc[0]+cc[1])/2; xx = np.arange(270)[None, :, None]; wl, wr = ss(98-xx, 0, 70)*.6, ss(xx-170, 0, 70)*.6; F_ = np.where(xx < 135, cc[0][:, None]*(1-wl)+mid[:, None]*wl, cc[1][:, None]*(1-wr)+mid[:, None]*wr).astype(f32)
        o = mix(o, up(bl(F_, 5))+np.random.RandomState(k).randn(H, W, 1).astype(f32)*.8, m)
        ax = ((0, 12, 18, 24, 36, 48, 60, 72, 84), (743, 734, 729, 725, 725, 735, 762, 796, 826)), ((0, 12, 18, 24, 36, 48, 60, 72, 84), (317, 300, 289, 277, 262, 255, 263, 276, 284)); gate = ss(X, xl+2, xl+9)*(1-ss(X, xr-10, xr-3))*ss(Y, arch+3, arch+11)*float(ss(k, 6, 12)); p = ss(o[..., 0]-o[..., 1], 6, 20)*ss(o[..., 2]-o[..., 1], 26, 50)*(1-ss(Y, 870, 900)); p = np.clip(up(bl(cv2.dilate(sm(p), EL(9)), 2))*1.4, 0, 1); q0 = mix(o, fill(o, p, s=(9, 24, 80)), p); q1, q2 = bl(q0, 2), bl(q0, 5) # the palace goes on behind both palms: each side is the middle seen in a mirror, softer farther out
        for g_, (u, v) in zip((1, -1), ax):
            c0 = float(ip(k, u, v)); d = (X-c0)*g_; xm = np.clip(2*c0-X, 0, W-1).astype(np.float32); R = [cv2.remap(p_.astype(f32), xm, Y.astype(f32), cv2.INTER_LINEAR) for p_ in (q0, q1, q2)]; f = ss(d, 40, 190)[..., None]; h_ = ss(d, 190, 420)[..., None]; R = (R[0]*(1-f)+R[1]*f)*(1-h_)+R[2]*h_
            yb = 905+75*ss(np.abs(d-45), 90, 190); e = 58*ss(Y, 640, 710) if g_ > 0 else 34+0*Y; o = mix(o, R, ss(d, e*.55-4, e*1.35+10)*(1-ss(Y, yb-20, yb+28))*gate) # the palm itself keeps both its sides
    elif I == 'v10': # no scraps in the air and no small lamps in the opening
        R = others(k, .62, (-30, -25, -20, -15, -10, -6, 0, 6, 10, 15, 20, 25, 30)); x0 = ip(k, (0, 108), (650, 690)); r = np.maximum(ss(X, x0-20, x0+30)*ss(Y, 250, 330), ss(X, 560, 600)*ss(Y, 830, 870)); r = np.maximum(r, ss(X, 700, 760))*(1-ss(Y, 1290, 1400)); q = lum(o, 1)-lum(R, 1); c = np.abs(up(bl(sm(o-R), 1.5))).max(-1); m = np.maximum(ss(np.abs(q), 6, 13), ss(c, 9, 18))*r; m = np.clip(up(bl(cv2.dilate(sm(m), EL(11)), 2.5))*1.3, 0, 1); o = mix(o, R+up(bl(sm(o-R)*(1-sm(m))[..., None], 8)/(bl(1-sm(m), 8)[..., None]+.08)), m)
        s1 = ss(X, 505, 530)*(1-ss(X, 770, 800))*ss(Y, 560, 590)*(1-ss(Y, 850, 880)); s1 = spots(o, s1, 13, n=17, small=1100, g=11); o = mix(o, fill(o, s1), s1); r3 = ss(X, 80, 110)*(1-ss(X, 320, 345))*ss(Y, 755, 780)*(1-ss(Y, 870, 890))*float(ss(k, 14, 18)*(1-ss(k, 62, 68))); s2 = np.clip(up(bl(cv2.dilate(sm(ss(lum(R, 1.5)-lum(o, 1.5), 7, 14)*r3), EL(9)), 2.5))*1.3, 0, 1); o = mix(o, R, s2)
        w = ss(o[..., 2]-.98*o[..., 0], 0, 14)*r*ss(lum(o, 1)-lum(o, 12), 0, 6); w = np.clip(up(bl(cv2.dilate(sm(w), EL(13)), 3))*1.5, 0, 1); o = mix(o, fill(o, w, s=(12, 30, 80)), w); z = ss(o[..., 2]-1.0*o[..., 0], 0, 16)*np.maximum(r, ss(X, 560, 640)*(1-ss(Y, 280, 330))); L = (o@G)[..., None]; o = mix(o, L*np.array([1.22, 1.03, .86], f32), up(bl(sm(z), 3)))
        q = cv2.resize(cv2.medianBlur(np.clip(sm(o)@G, 0, 255).astype(np.uint8), 25), (270, 480)); clear = up(bl(ss(cv2.erode(q, EL(21)).astype(f32), 70, 92), 3)); p = spots(o, clear*ss(X, 560, 600)*(1-ss(X, 735, 755))*ss(Y, 170, 210)*(1-ss(Y, 1000, 1050)), 12, small=1800); o = mix(o, fill(o, p, s=(9, 24, 80)), p)
    elif I == 'v11':
        if k < 42:
            dx, dy = ip(k, TX[0], TX[1]), ip(k, TX[0], TX[2]); m = np.zeros((H, W), f32); sky = ss(X-(708+ip(k, TX[0], (0, 4, 22, 60, 90))-ss(Y, 830, 960)*40), 0, 8)
            for (x, y), (a, b), t, w in HANG: m = np.maximum(m, 1-ss(np.hypot((X-x-dx*(1 if x < 800 else .3))/a, (Y-y-dy)/b), .84, 1.02))
            m = m*sky*float(1-ss(k, 37, 41)); src = np.clip(ss(X-(718+ip(k, TX[0], (0, 4, 22, 60, 90))), 0, 10)*(1-ss(Y, 985, 1000)), 0, 1); o = mix(o, fill(o, m, src=src, s=(12, 34, 90)), m)
            r = np.maximum(ss(X, 860, 900), 1-ss(X, 200, 240))*(1-ss(Y, 960, 1010)); q = sm(o, 2); s = spots(o, r, 13, small=1600)*(1-ss(up(bl(q[..., 0]-q[..., 2]*1.05, 2)), 0, 12)); o = mix(o, fill(o, s), s)
            P0 = rd(0).astype(f32)
            for (x, y), (a, b), t, w in HANG+[((756, 748), (90, 90), 20, -1.8), ((740, 912), (84, 92), 26, 1.3)]: # and now they fall
                i = [t for t in (6, 12, 3, 17, 20, 26)].index(t); z = (1, 1, 1, 1, .42, .36)[i]; vx = (2.2, 3.0, 3.6, 4.2, 5.2, 6.5)[i]; s = max(0, k-t); hx = x+ip(min(k, t), TX[0], TX[1])*(1 if x < 800 else .3)+vx*s+(0, 0, 0, 0, 70, 20)[i]; hy = y+ip(min(k, t), TX[0], TX[2])+1.55*s*s*.5*1.6+(0, 0, 0, 0, -330, -520)[i]
                if (i > 3 and k < t) or hy > 1950: continue
                g = 1-ss(np.hypot((X-x)/a, (Y-y)/b), .90, 1.02) if i not in (0, 1, 4, 5) else None
                if g is None: pl = {0: [(709, 700), (722, 690), (778, 684), (792, 700), (806, 742), (804, 782), (764, 810), (742, 806), (716, 780), (708, 752)], 1: [(702, 880), (742, 860), (768, 846), (778, 858), (792, 880), (786, 906), (742, 972), (716, 966), (698, 946), (690, 916)]}[i % 4]; g = np.zeros((H, W), np.uint8); cv2.fillPoly(g, [np.array(pl, np.int32)], 255, cv2.LINE_AA); g = bl(g.astype(f32)/255, 1)
                else: g = g*ss(P0[..., 2]-P0[..., 0]*1.0, 2, 14)*1.; g = np.clip(up(bl(cv2.morphologyEx(sm(g, 2), cv2.MORPH_CLOSE, EL(13)), 1))*1.2, 0, 1)
                M = cv2.getRotationMatrix2D((x, y), w*s*2.2, z); M[:, 2] += (hx-x, hy-y); g2 = cv2.warpAffine(g, M, (W, H)); p2 = cv2.warpAffine(P0, M, (W, H), borderMode=cv2.BORDER_REFLECT)
                if s > 5: v = 1.55*1.6*s; n = int(min(25, v*.5))|1; ker = np.zeros((n, n), f32); ker[:, n//2] = 1/n; g2, p2 = cv2.filter2D(g2, -1, ker), cv2.filter2D(p2, -1, ker) # as fast as it falls
                o = mix(o, p2, np.clip(g2, 0, 1))
    elif I == 'v12':
        hz = ip(k, (0, 22, 60), (782, 790, 800)); R = others(k, .42, (-26, -21, -16, -12, -8, 0, 8, 12, 16, 21, 26)); r = 1-ss(Y, hz-60, hz+6); m = np.clip(up(bl(cv2.dilate(sm(ss(np.maximum(lum(o, 1)-lum(R, 1), np.abs(sm_ := o-R).max(-1)*.7), 6, 14)*r), EL(5)), 1.2))*1.4, 0, 1); o = mix(o, R, m)
        m = spots(o, r, 16, n=15, small=900, sign=1); o = mix(o, fill(o, m), m) # sparks drawn out like sticks: the film has its own
        b = ss(X, 380, 430)*(1-ss(X, 620, 680))*ss(Y, 900, 1000)*float(ss(k, 1, 3)*(1-ss(k, 13, 17))); R2 = others(k, .4, (-3, 0, 16, 19, 22, 25)); d = ss(lum(o, 5)-lum(R2, 5), 6, 20)*b; o = mix(o, R2, np.clip(up(bl(cv2.dilate(sm(d), EL(13)), 3))*1.2, 0, 1))
        w = ss(o[..., 0]-.42*o[..., 2], 0, 22)*ss(Y, hz-10, hz+20); L = (o@G)[..., None]; o = mix(o, L*np.array([.12, .36, 1.45], f32), np.clip(up(bl(sm(w), 2.5))*1.4, 0, 1))
    elif I == 'v13':
        r = ss(X, 175, 195)*(1-ss(X, 295, 320))*ss(Y, 270, 310)*(1-ss(Y, 640, 700))*float(ss(k, 9, 12)*(1-ss(k, 34, 38)))
        if r.max() > 0: R = others(k, .62, (-14, -10, -7, 0, 7, 10, 14, 18)); d = ss(lum(R, 1.5)-lum(o, 1.5), 3, 9)*r; o = mix(o, R, np.clip(up(bl(cv2.dilate(sm(d), EL(9)), 2))*1.3, 0, 1))
        bx = np.exp(-(((X-590)/92)**6+((Y-625)/112)**6)); L1, L2 = lum(o, .8), up(cv2.medianBlur(np.clip(sm(o)@G, 0, 255).astype(np.uint8), 27).astype(f32)); m = np.clip(up(bl(cv2.dilate(sm(ss(L1-L2, 7, 18)*bx), EL(7)), 1.8))*1.3, 0, 1)*bx; C = fill(o, m); bolt = np.maximum(o-C, 0)*m[..., None]; o = mix(o, C, m)
        f = sum(a*np.exp(-(k-c)/t) for c, a, t in ((9, .8, 1.2), (12, 1.25, 3.2), (47, .7, 1.2), (50, 1.2, 3.6), (76, 1.0, 2.8)) if k >= c); win = np.exp(-(((X-560)/330)**6+((Y-470)/290)**6))*ss(lum(o, 6), 18, 60); o = o+bolt*f*1.15; o = o*(1+(.34*f*win*np.exp(-np.hypot((X-590)/420, (Y-600)/420)**2))[..., None]) # the lightning strikes, and is gone
        q = cv2.cvtColor(np.clip(o, 0, 255).astype(np.uint8), cv2.COLOR_BGR2YCrCb).astype(f32); b = up(bl(sm(q), 7)); warm = ss(up(bl(sm(o[..., 2]-o[..., 0]), 3)), 14, 34); late = float(ss(k, 50, 62)); w = ss(Y, 120, 170)*(1-ss(Y, 660+90*late, 700+90*late))*(1-warm*(1-ss(Y, 560, 640)*late)); b[..., 1] = b[..., 1]*(1-late)+np.minimum(b[..., 1], 128)*late; q[..., 1:] = q[..., 1:]*(1-w[..., None])+b[..., 1:]*w[..., None]; o2 = cv2.cvtColor(np.clip(q, 0, 255).astype(np.uint8), cv2.COLOR_YCrCb2BGR).astype(f32); o = mix(o, o2, w)
        m = spots(o, ss(Y, 1085, 1110), 11, sign=1, small=700); o = mix(o, fill(o, m), m)
    elif I == 'v14': # light wisps and dark smudges in the sky beside the tree
        r = np.maximum(np.maximum(1-ss(X, 170, 215), ss(X, 905, 950))*(1-ss(Y, 760, 790)), ss(X, 60, 100)*(1-ss(X, 400, 440))*ss(Y, 690, 708)*(1-ss(Y, 800, 820))); R = others(k, .5, (-24, -18, -12, -7, 0, 7, 12, 18, 24)); d = np.abs(lum(o, 1.5)-lum(R, 1.5)); m = np.clip(up(bl(cv2.dilate(sm(ss(d, 6, 14)*r), EL(9)), 2.5))*1.3, 0, 1); o = mix(o, R, m)
        e = np.abs(up(bl(sm(o-R)@G, 6.5))); c = np.abs(up(bl(sm((o-R)[..., 0]-(o-R)[..., 2]), 2.2))); c = c*(1-ss(np.abs(up(bl(sm(o-R)@G, 1.2))), 9, 16)); m = np.maximum(ss(e, 5, 8.5), ss(c, 9, 16))*ss(Y, 315, 360)*(1-ss(Y, 780, 840))*(1-ss(Y, 560, 640)*(1-ss(np.abs(X-545), 50, 90))); m = np.clip(up(bl(cv2.dilate(sm(m), EL(9)), 3))*1.2, 0, 1); o = mix(o, R, m) # clots between the branches
    elif I == 'v20': # the torn lintel lies in the dark; the light is warm, not green
        b0, b1 = ip(k, (0, 8, 28, 60), (150, 178, 170, 60)), ip(k, (0, 8, 28, 60), (300, 300, 262, 170)); o = o*(.05+.95*ss(Y, b0, b1))[..., None]; g = ss(o[..., 1]-.80*o[..., 2], 0, 12)*ss(.62*o[..., 2]-o[..., 0], 0, 24)*(1-ss(o[..., 2], 190, 235)); g = up(bl(sm(g), 1.5)); o[..., 1] = o[..., 1]*(1-g)+np.minimum(o[..., 1], .80*o[..., 2])*g
        R = others(k, .4, (-26, -20, -15, -10, -5, 0, 5, 10, 15, 20, 26)); d = np.abs(up(bl(sm(o-R), 1.5))).max(-1); m = np.clip(up(bl(cv2.dilate(sm(ss(d, 6, 12)*(1-ss(X, 135, 165))), EL(9)), 2.5))*1.3, 0, 1); o = mix(o, R, m) # what flickers on the wall
        q = np.clip(cv2.resize(o, (135, 240), interpolation=cv2.INTER_AREA), 0, 255); z = cv2.copyMakeBorder(q.astype(np.uint8), 0, 16, 16, 16, cv2.BORDER_REFLECT); p = cv2.GaussianBlur(cv2.medianBlur(z, 31)[:240, 16:-16].astype(f32), (0, 0), 2.5); d = (sm(o)@G)-cv2.resize(p, (270, 480), interpolation=cv2.INTER_CUBIC)@G; t = ss(d, 7, 16)*sm(ss(Y, 1500, 1530)*ss(np.abs(X-ip(k, (0, 60), (565, 550))), 84, 110)); m = np.clip(up(bl(cv2.dilate(t.astype(f32), EL(11)), 3))*1.4, 0, 1)*float(ss(k, 18, 23)); o = mix(o, up(p)+np.random.RandomState(k).randn(H, W, 1).astype(f32)*1.2, m) # no blades of light on the floor
        q = sm(o, 2); w = ss(q@G, 150, 185)*sm(ss(Y, 200, 240)*(1-ss(Y, 1560, 1600)), 2); w = cv2.erode(cv2.morphologyEx(w.astype(f32), cv2.MORPH_CLOSE, EL(61)), EL(15)) if k > 24 else w*0; w = w*sm(ss(X, ip(k, (24, 40, 60), (470, 340, 240)), ip(k, (24, 40, 60), (510, 380, 280)))*(1-ss(X, ip(k, (24, 40, 60), (620, 700, 800)), ip(k, (24, 40, 60), (660, 740, 840)))), 2); n = bl(q*w[..., None], 22)/(bl(w, 22)+1e-3)[..., None]; w = np.clip(bl(w, 4)*1.05, 0, 1)*float(ss(k, 24, 28)); o = mix(o, up(n)+np.random.RandomState(k).randn(H, W, 1).astype(f32), up(w)) # nothing but light in the doorway
    elif I == 'v22':
        if 20 < k < 29: a = ss(X, 560, 600); t = (k-20)/9; R = home(k, 20)*(1-t)+home(k, 29)*t if False else home(k, 29 if k > 24 else 20); o = mix(o, R, a)
        l = float(ss(k, 19, 23)); w = (1-ss(X, ip(k, (20, 26, 72), (330, 360, 340)), ip(k, (20, 26, 72), (370, 400, 380))))*l; r = ss(X, ip(k, (44, 72), (610, 640)), ip(k, (44, 72), (650, 690)))*(1-ss(X, 1000, 1050))*float(ss(k, 43, 46)); w = np.maximum(w, r); q = bl(o, 6)*.86; q = q+(bl(o, 1.5)-bl(o, 6))*.42; q = q*(.62+.38*np.array([.92, 1, 1.12], f32)); o = mix(o, q, w) # closed: dark, and nothing to see through it
    elif I == 'v23': L = (o@G)[..., None]; w = ss(o[..., 0]-.72*o[..., 2], 0, 5)*ss(Y, 660, 720)*ss(L[..., 0], 1.5, 6); o = mix(o, L*np.array([.55, .9, 1.3], f32), up(bl(sm(w), 3)))
    elif I == 'v24':
        a = float(ss(k, 3, 10)); R = sum(home(k, j) for j in (0, 2, 4))/3; m = (1-ss(X, 330, 470))*(1-ss(Y, ip(k, (0, 3, 16, 21, 80), (450, 585, 575, 425, 390)), ip(k, (0, 3, 16, 21, 80), (545, 640, 628, 520, 480))))*a; o = mix(o, R, m)
        q = sm(o); L = q@G; M = bl(L, 14); r = sm(ss(X, 740, 830)*(1-ss(Y, 240, 330))); h = ss(M-L, 3, 9)*r; h = np.clip(up(bl(cv2.dilate(h.astype(f32), EL(9)), 3))*1.4, 0, 1)*a; o = mix(o, fill(o, h, s=(14, 34, 90)), h); t = ss(X, 800, 900)*(1-ss(Y, 190, 300))*a; o = mix(o, up(bl(sm(o), 9)), t*.9)
        for r, k0, k1, z in ((ss(X, 860, 920)*ss(Y, 430, 480)*(1-ss(Y, 860, 920)), 17, 33, .45), (np.exp(-(((X-375)/95)**4+((Y-880)/60)**4)), 11, 17, .2)): # a pale cloud, a red dash
            if k0 <= k <= k1: R2 = others(k, z, (-14, -11, -8, 8, 11, 14)); d = np.abs(up(bl(sm(o-R2), 2))).max(-1); m = np.clip(up(bl(cv2.dilate(sm(ss(d, 7, 15)*r), EL(13)), 3))*1.3, 0, 1); o = mix(o, R2, m)
        q = sm(o, 2); t = (q-cv2.morphologyEx(q, cv2.MORPH_OPEN, EL(11))); t = ss(t[..., 0]*.5+t[..., 1]*.5, 9, 20)*ss(q[..., 0]-.62*q[..., 2], 0, 10)*(sm(ss(np.hypot(X-ip(k, (0, 80), (560, 640)), (Y-470)), 170, 260), 2))*sm(1-ss(Y, 1150, 1250), 2); p = np.clip(up(bl(cv2.dilate(t.astype(f32), EL(7)), 1.6))*1.4, 0, 1); o = mix(o, fill(o, p, s=(6, 14, 50)), p) # white specks
        w = ss(X, 700, 780)*ss(Y, 760, 860)*ss(o[..., 0]-.85*o[..., 2], -2, 8)*ss(o@G, 14, 32); L = (o@G)[..., None]; w = np.clip(up(bl(cv2.dilate(sm(w), EL(5)), 2))*1.2, 0, 1); o = mix(o, L*np.array([.52, .60, 1.02], f32), w) # steam lit by the lava
        calm = 1-ss(np.abs(up(bl(sm(o)@G, 3)-bl(sm(o)@G, 14))), 2.5, 6); d = spots(o, (1-ss(Y, 1050, 1200))*calm, 14, n=11, small=150, sign=1)*(1-ss(up(bl(sm(o[..., 2]-1.5*o[..., 0]), 1)), 0, 14)); o = mix(o, fill(o, d), d)
    elif I == 'v25a': # the last birds: blurred by the painter, so they are taken out
        R = others(k, .60, (-24, -18, -13, -9, -5, 0, 5, 9, 13, 18, 24)); d = lum(R, .9)-lum(o, .9); m = ss(d, 7, 16)*ss(X, 330, 420)*(1-ss(X, 700, 860))*(1-ss(Y, 640, 700)); R2 = others(k, .22, (-24, -18, -13, -9, -5, 0, 5, 9, 13, 18, 24)); e = ss(lum(o, .9)-lum(R2, .9), 9, 18)*ss(X, 60, 120)*(1-ss(X, 790, 860))*ss(Y, 170, 230)*(1-ss(Y, 760, 800)); fall = ss(lum(R2, 4), 120, 150); m = np.clip(up(bl(cv2.dilate(sm(m), EL(7)), 1.6))*1.3, 0, 1); o = mix(o, R, m); e = np.clip(up(bl(cv2.dilate(sm(e*(1-fall)), EL(7)), 1.6))*1.3, 0, 1); o = mix(o, R2, e); w = ss(X, 860, 940)*ss(Y, 200, 260)*(1-ss(Y, 420, 480))*float(ss(k, 50, 66)); q = cv2.cvtColor(np.clip(o, 0, 255).astype(np.uint8), cv2.COLOR_BGR2YCrCb).astype(f32); b = up(bl(sm(q), 26)); q[..., 1:] = b[..., 1:]; o = mix(o, cv2.cvtColor(np.clip(q, 0, 255).astype(np.uint8), cv2.COLOR_YCrCb2BGR).astype(f32), w*.9)
        TR = [ # the birds hang still while we fly on: where each one is, and how large
            ({0: (90, 143), 12: (64, 135), 24: (30, 122), 30: (14, 114)}, 34, 30), ({0: (210, 135), 12: (188, 130), 24: (155, 120), 36: (130, 105), 48: (118, 95), 60: (104, 84)}, 34, 32), ({0: (400, 115), 12: (390, 100), 24: (372, 85), 36: (355, 72)}, 48, 48), ({44: (312, 105), 48: (305, 110), 60: (320, 84), 72: (330, 50)}, 46, 46), ({0: (340, 170), 12: (330, 155), 24: (315, 140), 36: (305, 130)}, 34, 34),
            ({0: (522, 222), 12: (515, 210), 24: (510, 188), 36: (505, 175), 48: (515, 163), 60: (528, 152), 72: (558, 130), 80: (575, 113), 88: (618, 95)}, 48, 34), ({20: (465, 262), 24: (458, 250), 36: (455, 235), 48: (462, 215), 54: (470, 205)}, 30, 34), ({0: (617, 240), 12: (602, 232), 24: (580, 218), 36: (572, 210), 48: (572, 200), 60: (600, 180), 72: (615, 173), 80: (640, 162), 88: (668, 150)}, 40, 34),
            ({0: (578, 313), 12: (562, 308), 24: (550, 297), 36: (543, 288), 48: (540, 280), 60: (560, 268), 72: (592, 245), 80: (620, 235), 88: (650, 228)}, 46, 34), ({44: (535, 344), 52: (535, 340)}, 16, 20), ({66: (505, 172), 72: (512, 168), 80: (535, 152), 88: (560, 145)}, 22, 22), ({0: (62, 268), 12: (40, 258), 20: (18, 250)}, 34, 32), ({0: (50, 90), 12: (24, 80)}, 34, 30),
            ({0: (333, 425), 12: (315, 425), 24: (295, 425), 36: (283, 415), 48: (276, 405), 60: (288, 382), 72: (303, 373), 80: (322, 362), 88: (342, 355)}, 26, 40), ({0: (303, 497), 12: (292, 497), 24: (272, 490), 36: (262, 485), 48: (255, 478), 60: (265, 470), 72: (272, 460), 80: (290, 453), 88: (308, 447)}, 24, 20), ({0: (385, 475), 12: (373, 480), 24: (350, 470), 36: (337, 475), 48: (328, 460), 60: (337, 455), 72: (353, 447), 80: (375, 442), 88: (397, 438)}, 18, 48),
            ({0: (345, 558), 12: (330, 558), 24: (312, 558), 36: (298, 558), 48: (295, 555), 60: (295, 550), 72: (315, 548), 80: (332, 543), 88: (352, 540)}, 24, 36), ({30: (325, 345), 36: (320, 340), 48: (315, 325), 60: (325, 310), 72: (350, 285), 80: (370, 270), 88: (370, 262)}, 62, 40), ({82: (468, 436), 88: (470, 432)}, 18, 14)]
        r = np.zeros((H, W), f32)
        for T_, a_, b_ in TR:
            t_ = sorted(T_)
            if t_[0]-(4 if t_[0] else 0) <= k <= t_[-1]+(4 if t_[-1] < 88 else 0): cx, cy = (float(ip(k, t_, [T_[j][d] for j in t_])) for d in (0, 1)); r = np.maximum(r, 1-ss(np.hypot((X-cx-230)/a_, (Y-cy-270)/b_), .85, 1.35))
        q = np.clip(sm(o, 2), 0, 255).astype(np.uint8); M = cv2.GaussianBlur(cv2.medianBlur(q, 25).astype(f32), (0, 0), 2); d = np.abs(q.astype(f32)-M); t = ss(np.maximum(d.max(-1), 1.4*np.abs((q.astype(f32)-M)@G)), 11, 17)*sm(r, 2); m = np.clip(up(bl(cv2.dilate(t.astype(f32), EL(7)), 2.5))*1.4, 0, 1)*np.clip(r*1.4, 0, 1); o = mix(o, up(M)+np.random.RandomState(k).randn(H, W, 1).astype(f32)*1.2, m)
    elif I == 'outro': e = ip(X[0], (0, 20, 43, 80, 150), (746, 746, 744, 752, 788))[None]; xk = float(ip(k, (0, 45, 80, 100), (165, 148, 128, 118))); m = spots(o, (1-ss(X, xk, xk+15))*ss(Y, 560, 600)*(1-ss(Y, e-6, e)), 7, n=31, small=3000, sign=-1); o = mix(o, fill(o, m, src=1-ss(Y, e-8, e-2)), m); o = mix(o, home(k, 88), np.exp(-(((X-543)/44)**4+((Y-672)/44)**4))*float(ss(k, 89, 92))) if k > 89 else o # a grey patch in the crown
    cv2.imwrite(f'{B}/{I}/{k:04d}.jpg', np.clip(np.rint(o), 0, 255).astype(np.uint8), [1, 96])
