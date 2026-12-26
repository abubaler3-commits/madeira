# Last cleaning of four stretches, after the enlarging.  rens.py ENLARGED_DIR OUT_DIR id [k…]
#  v4: the clods that hang in the dust and in the sky go (they came to look like shapes of someone)   v12: no yellow patch and no blue in the sea of fire
#  v11: no red or yellow bits (they looked like balloons)   v25a: no green in the sky
#  v9: what stands at the sides goes softly out of focus once the gate is passed (loose palm leaves)   v23: the thing to the left goes, and the chest comes out of the dark
import sys, os, glob, cv2, numpy as np
A, B, I = sys.argv[1:4]; F = sorted(glob.glob(f'{A}/{I}/*.jpg')); N = len(F); os.makedirs(f'{B}/{I}', exist_ok=True); W, H = 1080, 1920; f32 = np.float32
KS = [int(x) for x in sys.argv[4:]] or range(N); ss = lambda x, a, b: (lambda v: v*v*(3-2*v))(np.clip((x-a)/(b-a), 0, 1)); Y, X = np.mgrid[0:H, 0:W].astype(f32); G = np.array([.114, .587, .299], f32)
_c = {}
def rd(k):
    if k not in _c:
        if len(_c) > 14: _c.pop(next(iter(_c)))
        _c[k] = cv2.imread(F[k])
    return _c[k]
small = lambda o: cv2.resize(o, (270, 480), interpolation=cv2.INTER_AREA)
D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gr = lambda k: cv2.cvtColor(small(rd(k)), cv2.COLOR_BGR2GRAY)
def home(k, j): # picture j as seen from where the camera stands in picture k
    q = D.calc(gr(k), gr(j), None); y, x = np.mgrid[8:480:12, 8:270:12]; a = np.stack([x.ravel(), y.ravel()], 1).astype(f32); M, _ = cv2.findHomography(a, a+q[y.ravel(), x.ravel()], cv2.RANSAC, 1.5)
    S = np.diag([4., 4., 1.]); return cv2.warpPerspective(rd(j), S@M@np.linalg.inv(S), (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
def others(k, q, steps, wide=0): # what usually stands in each place, by brightness
    J = sorted({int(np.clip(k+s, 0, N-1)) for s in steps}); P = np.stack([home(k, j) for j in J]); L = np.stack([cv2.GaussianBlur(p, (0, 0), 6).astype(f32)@G for p in P]); n = np.argsort(L, 0)
    if wide: c = int(q*(len(J)-1)); R = [np.take_along_axis(P, n[c+i][None, ..., None], 0)[0].astype(f32) for i in range(wide)]; return sum(R)/wide # several of them together: no seams between one and the next
    r = q*(len(J)-1); a = int(r); w = r-a
    t = lambda m: np.take_along_axis(P, n[m][None, ..., None], 0)[0].astype(f32); return t(a)*(1-w)+t(min(a+1, len(J)-1))*w
lum = lambda o, s: cv2.resize(cv2.GaussianBlur(small(o).astype(f32)@G, (0, 0), s), (W, H), interpolation=cv2.INTER_CUBIC)
grow = lambda m, r, s: cv2.resize(cv2.GaussianBlur(cv2.dilate(cv2.resize(m, (270, 480), interpolation=cv2.INTER_AREA), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))), (0, 0), s), (W, H), interpolation=cv2.INTER_CUBIC)
for k in KS:
    o = rd(k).astype(f32)
    if I == 'v4':
        R = others(k, .72, (-20, -15, -10, -6, 0, 6, 10, 15, 20)); d = lum(R, 3)-lum(o, 3); hz = float(np.interp(k, (0, N-1), (238, 205))); sky = 1-ss(Y, hz-14, hz+4) # the sky: anything dark that flies in it
        m = np.maximum(ss(d, 7, 20)*(1-ss(Y, 900, 1040)), sky*ss(d, 2, 7)); m = np.clip(grow(m, 13, 3.2)*1.25, 0, 1)[..., None]; o = o*(1-m)+R*m
    elif I == 'v12':
        R = others(k, .35, (-22, -16, -11, 0, 11, 16, 22)); d = lum(o, 9)-lum(R, 9); m = ss(d, 13, 26)*ss(Y, 640, 700)*(1-ss(Y, 1000, 1120)); m = np.clip(grow(m, 21, 5)*1.2, 0, 1)[..., None]; o = o*(1-m)+R*m
        w = (ss(o[..., 0]-.85*o[..., 2], 2, 22)*ss(Y, 740, 800))[..., None]; L = (o@G)[..., None]; w = cv2.GaussianBlur(w, (0, 0), 5)[..., None]; o = o*(1-w)+L*np.array([.22, .55, 1.75], f32)*w
    elif I == 'v11': o[..., 1] = np.maximum(o[..., 1], o[..., 2]/1.55); o[..., 0] = np.maximum(o[..., 0], o[..., 1]/1.75) # all that flies is of the same clay as the tower
    elif I == 'v25a': # the white birds were smeared: what is bright here but not in the pictures around it goes
        R = others(k, .20, (-24, -18, -13, -9, -5, 0, 5, 9, 13, 18, 24), 4); d = np.maximum(lum(o, 1.2)-lum(R, 1.2), .8*(lum(o, 3)-lum(R, 3))); m = ss(d, 9, 22)*ss(Y, 200, 300); m = np.clip(grow(m, 9, 2)*1.35, 0, 1)[..., None]; o = o*(1-m)+R*m
        w = (ss(lum(o, 2), 105, 150)*(1-ss(Y, 620, 760)))[..., None]; q = o.copy(); q[..., 1] = np.minimum(q[..., 1], q[..., 2]*.90); q[..., 0] = np.minimum(q[..., 0], np.maximum(q[..., 1]*.93, o[..., 0]*.6)); o = o*(1-w)+q*w
    elif I == 'outro': # the birds were torn to pieces by the painter: a clean sky
        q = cv2.resize(o, (540, 960), interpolation=cv2.INTER_AREA)[:470]; L = q@G; C = np.stack([cv2.morphologyEx(q[..., j], cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45)), borderType=cv2.BORDER_REPLICATE) for j in range(3)], -1); M = cv2.resize(cv2.medianBlur(cv2.resize(np.clip(q, 0, 255).astype(np.uint8), (270, 235), interpolation=cv2.INTER_AREA), 41), (540, 470), interpolation=cv2.INTER_LINEAR).astype(f32); d = np.maximum(C@G, M@G)-L
        n, lab, st, _ = cv2.connectedComponentsWithStats(((d > 40) & (L < 110)).astype(np.uint8), connectivity=8); big = np.isin(lab, 1+np.flatnonzero(st[1:, 4] > 3000)).astype(np.uint8); m = ((d > 21) & (big == 0)).astype(np.uint8); m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))*(1-cv2.dilate(big, np.ones((3, 3), np.uint8)))
        w = cv2.GaussianBlur(m.astype(f32), (0, 0), 2.5); g = 1-np.maximum(m, cv2.dilate(big, np.ones((13, 13), np.uint8))).astype(f32); z = lambda v: cv2.GaussianBlur(v, (0, 0), 9); z2 = lambda v: cv2.GaussianBlur(v, (0, 0), 40); e = z(g)[..., None]; e2 = z2(g)[..., None]+1e-4; F0 = z2(q*g[..., None])/e2; F1 = (z(q*g[..., None])+F0*.02)/(e+.02) # filled from the sky round about
        w = np.clip(w*1.7, 0, 1)*(1-ss(np.mgrid[0:470, 0:540][0].astype(f32), np.where(np.mgrid[0:470, 0:540][1] > 325, 385, 335), np.where(np.mgrid[0:470, 0:540][1] > 325, 398, 352))); w, F1 = (cv2.resize(v, (W, 940), interpolation=cv2.INTER_CUBIC) for v in (w, F1)); w = np.clip(w, 0, 1)[..., None]; o[:940] = o[:940]*(1-w)+(F1+np.random.RandomState(k).randn(940, W, 1).astype(f32)*.8)*w
    elif I == 'v9':
        a = float(ss(k, 34, 52)); s = np.clip(np.maximum(1-ss(X, 290, 420), ss(X, 735, 860)), 0, 1)*(1-ss(Y, 400, 580))*a
        if a > 0:
            b1, b2 = (cv2.GaussianBlur(o, (0, 0), z) for z in (9, 24)); u = s[..., None]; o = np.where(u < .5, o*(1-2*u)+b1*2*u, b1*(2-2*u)+b2*(2*u-1))
    elif I == 'v23':
        cx = np.interp(k, (0, 36, N-1), (542, 495, 495)); M = cv2.remap(o, (2*cx-X).astype(f32), Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); m = (1-ss(X+26*np.sin(Y/37), 268, 372))*ss(Y, 330, 420)*(1-ss(Y, 690, 742)); m = m[..., None]; o = o*(1-m)+M*m
        L = lum(o, 5); up = ss(Y, 700, 800)*(1-ss(L, 60, 120)); g = cv2.GaussianBlur(o, (0, 0), 1.2); z = (g@G)[..., None]; v = 255*np.power(np.clip(z/255, 0, 1), .54)*.95; u = up[..., None] # dark wood and iron, warm
        t = v*np.array([.52, .86, 1.28], f32)+(g-z)*.35+(o-g)*1.6; o = o*(1-u)+np.maximum(o, t)*u
    cv2.imwrite(f'{B}/{I}/{k:04d}.jpg', np.clip(np.rint(o), 0, 255).astype(np.uint8), [1, 96])
