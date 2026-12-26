# Space behind the torn sky (verses 1 and 2): the painter's wiry stars are wiped away, the nebula stays, and clean stars are set in that follow the flight.  stjerner.py PAINTED ENLARGED x y id [k...]   x y: a point inside the opening
import sys, os, cv2, numpy as np
P, O, sx, sy, i = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]; n = len([x for x in os.listdir(f'{P}/{i}') if x.endswith('.png')]); w, h = 576, 1024; K = [int(x) for x in sys.argv[6:]] or range(n)
F = [cv2.imread(f'{P}/{i}/{k:04d}.png') for k in range(n)]; SM = [cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (288, 512), interpolation=cv2.INTER_AREA) for f in F]
def mask(f): # clouds are golden, space is blue: the piece that holds the point, its brown patches filled in
    b, g, r = cv2.split(cv2.GaussianBlur(f, (0, 0), 2.2).astype(np.float32)); m = ((r-b < 6+.05*r) & (np.arange(h)[:, None] < h*.70)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); c, L = cv2.connectedComponents(m); q = L[int(sy*h)-30:int(sy*h)+30, int(sx*w)-30:int(sx*w)+30]; q = q[q > 0]
    if q.size < 300: return np.zeros((h, w), np.float32)
    m = (L == np.bincount(q).argmax()).astype(np.uint8)
    if i == 'v1' and (m[:int(h*.5), :8].any() or m[:int(h*.5), -8:].any()): return np.zeros((h, w), np.float32) # the crack is not yet closed in by clouds: that would be the whole sky
    inv, L, s, _ = cv2.connectedComponentsWithStats(1-m)
    for k in range(1, inv):
        if s[k, 4] < 9000 and s[k, 0] > 0 and s[k, 0]+s[k, 2] < w: m[L == k] = 1
    m |= cv2.dilate(m, np.ones((17, 17), np.uint8)) & (cv2.blur(np.maximum(np.maximum(r, g), b), (7, 7)) < 62) # the dark rim, up to the lit edge of the cloud
    if i == 'v1':
        d = ((cv2.blur(np.maximum(np.maximum(r, g), b), (5, 5)) < 92) & (np.arange(h)[:, None] < h*.575)).astype(np.uint8) # brown holes in the corners of the opening
        for _ in range(34): m |= cv2.dilate(m, np.ones((5, 5), np.uint8)) & d
        c = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))); c[int(h*.575):] = 0; m |= c; q, L, st, _ = cv2.connectedComponentsWithStats(1-m)
        for k in range(1, q):
            if st[k, 4] < 4000 and st[k, 0] > 0 and st[k, 0]+st[k, 2] < w: m[L == k] = 1
    return m.astype(np.float32)
M = [mask(f) for f in F]; M = [cv2.GaussianBlur(cv2.erode(sum(M[min(max(k+d, 0), n-1)] for d in range(-2, 3))/5, np.ones((3, 3))), (0, 0), 1.6) for k in range(n)] # calm edge over time
if i == 'v1': M = [m*float(np.clip((k-30)/10, 0, 1)) for k, m in enumerate(M)] # clear space comes in gently
D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); X, Y = np.meshgrid(np.arange(288), np.arange(512)); T = [np.eye(3)]
for k in range(1, n): # how space moves between two frames: turn, slide and growth
    q = D.calc(SM[k-1], SM[k], None); m = cv2.resize(M[k], (288, 512)) > .8; A = None
    if m.sum() > 1500: s = np.flatnonzero(m)[::7]; a = np.c_[X.ravel()[s], Y.ravel()[s]].astype(np.float32); A, _ = cv2.estimateAffinePartial2D(a, a+q.reshape(-1, 2)[s], ransacReprojThreshold=1.2)
    T.append((np.vstack([A, [0, 0, 1]]) if A is not None else np.eye(3))@T[-1])
Z = np.array([[t[0, 0], t[1, 0], t[0, 2], t[1, 2]] for t in T]); Z = cv2.GaussianBlur(np.pad(Z, ((12, 12), (0, 0)), mode='reflect', reflect_type='odd'), (1, 0), sigmaX=.01, sigmaY=4)[12:-12] if n > 24 else Z
r = np.random.RandomState(84); N = 21000; mid = n//2; pos = np.c_[(r.rand(N)*3-1)*288, (r.rand(N)*3-1)*512]; mag = r.pareto(1.5, N); mag = np.clip(.10+.115*mag, 0, 2.2); col = np.float32([[255, 214, 190], [255, 236, 224], [235, 244, 255], [190, 222, 255]])[r.randint(0, 4, N)]
S = lambda z: np.array([[z[0], -z[1], z[2]], [z[1], z[0], z[3]], [0, 0, 1]]); back = np.linalg.inv(S(Z[mid]))
DU, GA = (0, 1) if i == 'v1' else (.30, 1.06) # how strong the dust lanes are, and the light
def stars(k):
    A = S(Z[k])@back; p = (np.c_[pos, np.ones(N)]@A.T)[:, :2]*3.75; L = np.zeros((1920, 1080, 3), np.uint8); G = L.copy(); tw = 1+.22*np.sin(k*(.25+.4*r2)+r2*40)
    for j in np.flatnonzero((p[:, 0] > 3) & (p[:, 0] < 1077) & (p[:, 1] > 3) & (p[:, 1] < 1400)):
        v = min(1, mag[j]*tw[j]); c = tuple(float(x)*v for x in col[j]); q = tuple(int(x*16) for x in p[j]); cv2.circle(L, q, int(16*(.62+.75*min(1.6, mag[j]))), c, -1, cv2.LINE_AA, 4)
        if mag[j] > 1.15: cv2.circle(G, q, int(16*(2.4+1.7*mag[j])), tuple(x*.55 for x in c), -1, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(L, (0, 0), .55).astype(np.float32)*1.25+cv2.GaussianBlur(G, (0, 0), 5).astype(np.float32)*.7
r2 = r.rand(N)
FB = sum(cv2.resize(r.rand(3*2**o+3, 3*2**o+3).astype(np.float32), (1536, 1536), interpolation=cv2.INTER_CUBIC)*.62**o for o in range(8)); FB = (FB-FB.mean())/FB.std() # fine dust lanes for the nebula
WX, WY = (cv2.resize(r.rand(9, 9).astype(np.float32), (1536, 1536), interpolation=cv2.INTER_CUBIC)*150 for _ in range(2)); gx, gy = np.meshgrid(np.arange(1536, dtype=np.float32), np.arange(1536, dtype=np.float32)); FB = cv2.remap(FB, gx+WX, gy+WY*.6, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
rb = np.random.RandomState(12); _n = lambda c, z: cv2.resize(rb.rand(c, c).astype(np.float32), (z, z), interpolation=cv2.INTER_CUBIC)-.5
HP = sum(_n(12*2**o, 1536)*.66**o for o in range(6)); HP = cv2.remap(HP, gx+_n(22, 1536)*70, gy+_n(22, 1536)*70, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); HP = (HP-HP.mean())/HP.std(); _a, _b = (gx-704)*.80-(gy-474)*.60, (gx-704)*.60+(gy-474)*.80; _w = _n(9, 1536)*70; BA = np.exp(-((_b+_w)/125)**2)*np.exp(-(_a/620)**2)*np.exp(HP*.36)*(1-.55*np.exp(-((_b+_w*1.6+14)/26)**2)*np.clip(1-np.exp(-(_a/120)**2), 0, 1)); CO = np.exp(-(_a/115)**2-(_b/62)**2)
def milky(k): # verse 1: space of our own, a band of stars across the opening as in verse 2 (the painter's nebula had arms, like a shape of someone)
    A = S(Z[k])@back; B = (np.diag([3.75, 3.75, 1])@A@np.array([[.46, 0, -160], [0, .46, -90], [0, 0, 1]]))[:2]; g = lambda t: cv2.warpAffine(t.astype(np.float32), B, (1080, 1920), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[..., None]; b, c = g(BA), g(CO); return np.float32([46, 26, 14])+b*np.float32([150, 98, 62])+c*np.float32([105, 105, 112])
def dust(k): A = S(Z[k])@back; B = np.diag([3.75, 3.75, 1])@A@np.array([[.46, 0, -160], [0, .46, -90], [0, 0, 1]]); return cv2.warpAffine(FB, B[:2], (1080, 1920), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)[..., None]
if __name__ == '__main__':
    e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    for k in K:
        f = cv2.imread(f'{O}/{i}/{k:04d}.jpg').astype(np.float32); s = F[k]; q = cv2.morphologyEx(cv2.morphologyEx(s, cv2.MORPH_OPEN, e), cv2.MORPH_CLOSE, e); q = cv2.medianBlur(q, 15).astype(np.float32) # threads and scratches go, the light of the nebula stays
        m = M[k]; wgt = np.maximum(m, 1e-3)[..., None]; q = cv2.GaussianBlur(q*wgt, (0, 0), 4.5)/cv2.GaussianBlur(wgt, (0, 0), 4.5)[..., None] # blurred inside space only: no gold leaks in from the clouds
        q = cv2.resize(q, (1080, 1920), interpolation=cv2.INTER_CUBIC); m = np.clip(cv2.resize(m, (1080, 1920), interpolation=cv2.INTER_CUBIC), 0, 1)[..., None]
        if i == 'v1': q = milky(k)
        lum = q.mean(2, keepdims=True); d = dust(k); q = q*np.exp(d*DU*np.clip(lum/70, .15, 1)*np.clip((225-lum)/90, 0, 1))*GA+stars(k)*np.clip(1.05-lum/190, .12, 1)+np.random.RandomState(k).randn(1920, 1080, 1)*1.6
        cv2.imwrite(f'{O}/{i}/{k:04d}.jpg', np.clip(f*(1-m)+q*m, 0, 255).astype(np.uint8), [1, 95])
