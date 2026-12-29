# The camera and the materials of "Sporene".  Everything is measured in a picture of 576 x 1024, but drawn as large as SKALA asks for (1.875 = 1080 x 1920), at FPS pictures a second.
# sporguide.py PICTURES DEPTHS OUT [id...]   writes OUT/<id>/0000.jpg ...   STEP=8: a quick look   PART=0/4: every fourth picture
import sys, os, functools, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flugt3d as F, spor as RJ; F.STRETCH = True
W, H = 576, 1024; f32 = np.float32; C = float(os.environ.get('SKALA', 1)); PW, PH = int(round(W*C)), int(round(H*C)); Y, X = np.mgrid[:PH, :PW].astype(f32)/f32(C)
ease = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); S1 = np.sin
def blur(a, sx, sy=None): # large softness is laid out small
    sx *= C; sy = sx if sy is None else sy*C; q = int(min(8, max(1, min(sx, sy)//4))); a = np.asarray(a, f32)
    if q < 2: return cv2.GaussianBlur(a, (0, 0), sx, sigmaY=sy)
    h, w = a.shape[:2]; return cv2.resize(cv2.GaussianBlur(cv2.resize(a, (max(1, w//q), max(1, h//q)), interpolation=cv2.INTER_AREA), (0, 0), sx/q, sigmaY=sy/q), (w, h), interpolation=cv2.INTER_LINEAR)
G = blur
def kern(w, h=None): r = lambda v: max(1, int(round(v*C))) | 1; return np.ones((r(h or w), r(w)), np.uint8)
PIC, DEP, OUT = (sys.argv+['']*4)[1:4]
def small(a): return cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA) if C != 1 else a
def big(a): return cv2.resize(np.asarray(a, f32), (PW, PH), interpolation=cv2.INTER_CUBIC) if C != 1 else np.asarray(a, f32)
@functools.lru_cache(None)
def img(i):
    p = f'{PIC}/{i}.jpg' if os.path.exists(f'{PIC}/{i}.jpg') else f'{PIC}/{i}.png'; a = cv2.imread(p); h = int(round(PW*a.shape[0]/a.shape[1])); return cv2.resize(a, (PW, h), interpolation=cv2.INTER_AREA if a.shape[1] > PW else cv2.INTER_CUBIC).astype(f32)
def guide(I, p, r, e): # the edges of p are laid on the edges of the picture I
    k = (int(r*C)*2+1,)*2; B = lambda a: cv2.boxFilter(a, -1, k); mi, mp = B(I), B(p); a = (B(I*p)-mi*mp)/(B(I*I)-mi*mi+e); return B(a)*I+B(mp-a*mi)
@functools.lru_cache(None)
def raw(i): # nearness; at a rim every point belongs either to the thing or to what is behind it
    d = np.load(f'{DEP}/{i}.npy'); d = np.clip(cv2.resize(d, (PW, int(round(PW*d.shape[0]/d.shape[1]))), interpolation=cv2.INTER_LINEAR), 0, 1).astype(f32); a = img(i)/255; q = d
    if a.shape[:2] == d.shape: q = sum(guide(a[..., j], d, 5, 4e-4) for j in range(3))/3; lo, hi = cv2.erode(d, kern(11)), cv2.dilate(d, kern(11)); q = np.clip(q, lo, hi)
    k = kern(5); lo, hi = cv2.erode(q, k), cv2.dilate(q, k); w = np.clip(((hi+.03)/(lo+.03)-1.25)/.25, 0, 1); q = q*(1-w)+np.where(q > (lo+hi)/2, hi, lo)*w; e = cv2.dilate(q, kern(3)); return np.where(e+.03 > 1.3*(q+.03), e, q).astype(f32) # the rim of a thing goes with the thing
_r = np.random.RandomState(7); NO = np.zeros((1024, 1024), f32)
for _k in range(7): _c = 4*2**_k; _q = np.pad(_r.rand(_c, _c).astype(f32), 2, mode='wrap'); _z = cv2.resize(_q, None, fx=1024/_c, fy=1024/_c, interpolation=cv2.INTER_CUBIC); _m = int(2*1024/_c); NO += _z[_m:_m+1024, _m:_m+1024]*.55**_k
NO = (NO-NO.min())/(NO.max()-NO.min())
def ns(x, y): return cv2.remap(NO, (np.asarray(x) % 1023).astype(f32), (np.asarray(y) % 1023).astype(f32), cv2.INTER_LINEAR)
def rp(I, x, y, border=cv2.BORDER_REFLECT): return cv2.remap(I, (x*C).astype(f32), (y*C).astype(f32), cv2.INTER_LINEAR, borderMode=border)
def rm(I, dx, dy): return rp(I, X-dx, Y-dy)
def box(x0, x1, y0, y1): a, b, c, d = max(0, int(x0*C)), min(PW, int(np.ceil(x1*C))), max(0, int(y0*C)), min(PH, int(np.ceil(y1*C))); return (slice(c, d), slice(a, b)) if a < b and c < d else None
def shine(o, x, y, r, a, c=(90, 150, 255)):
    b = box(x-3*r, x+3*r, y-3*r, y+3*r)
    if b: o = o.copy(); o[b] += np.exp(-(((X[b]-x)**2+(Y[b]-y)**2)/(r*r)))[..., None]*f32(c)*a
    return o
def sparks(o, k, n, seed, src, vel, life=26, size=1.5, a=1., c=(92, 156, 250)): # small grains: src(r) -> x, y; vel(r) -> way per picture
    r = np.random.RandomState(seed); M = np.zeros((PH, PW), np.uint8)
    for j in range(n):
        q = r.rand(6); t = (k+q[0]*life) % life; g = int((k+q[0]*life)//life); q = np.random.RandomState((seed*991+j*37+g) % 2**31).rand(6); x0, y0 = src(q); vx, vy = vel(q); x, y = x0+vx*t+3*np.sin(t*.3+j), y0+vy*t; b = np.sin(np.pi*t/life)
        if 0 <= x < W and 0 <= y < H: l = 1.1*min(1., 14/(np.hypot(vx, vy)+1e-6)); w = size*(.4+.9*q[5])*C; cv2.line(M, (int((x-vx*l)*C*16), int((y-vy*l)*C*16)), (int(x*C*16), int(y*C*16)), int(255*b*(.35+.65*q[4])*min(1, w)), max(1, int(round(w))), cv2.LINE_AA, 4)
    M = M.astype(f32); return o+(cv2.GaussianBlur(M, (0, 0), .45*C)+G(M, 2.5)*1.3)[..., None]/255*f32(c)*a
def adv(I, vx, vy, k, T=28, m=None): # the texture streams along (vx, vy) per picture; begins exactly in the picture
    a, b = (k+T/2) % T, k % T; w = 1-abs(2*a/T-1); o = rm(I, vx*(a-T/2), vy*(a-T/2))*w + rm(I, vx*(b-T/2), vy*(b-T/2))*(1-w); return o if m is None else I*(1-m[..., None]) + o*m[..., None]
def soft(x0, x1, y0, y1, s=18): return G(((X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)).astype(f32), s)
def puff(o, k, L): # smoke and dust: (x, y, born, vx, vy, size, growth, life, colour, thickness)
    o = o.copy()
    for n, (x, y, b, vx, vy, s, gr, life, c, a) in enumerate(L):
        t = k-b
        if not 0 < t < life: continue
        u = t/life; cx, cy, r = x+vx*t*(1-.3*u), y+vy*t*(1-.4*u), s+gr*t**.85; q = box(cx-r, cx+r, cy-r, cy+r)
        if not q: continue
        x_, y_ = X[q]-cx, Y[q]-cy; d = np.hypot(x_, y_)/r; z = ns(x_*2.2/r*110+n*91, y_*2.2/r*110+n*57-t*3); m = (np.clip((1-d)*1.5-.75*(1-z), 0, 1)*a*min(1, t/4)*(1-u)**.8)[..., None]; o[q] = o[q]*(1-m)+f32(c)*(.55+.7*z)[..., None]*m
    return o
path = lambda P: np.interp(Y[:, 0], [p[1] for p in P], [p[0] for p in P]).astype(f32)[:, None] # x of a line that runs downwards, for every row
rows = lambda ys, xs: np.interp(Y[:, 0], ys, xs).astype(f32)[:, None]
def view(a, N, pos, rot, back=None): # the flight, and the outlines of things made smooth: a narrow band where near meets far is melted together
    o, z = F.view(a.astype(f32), N.astype(f32), pos, *rot, tear=1+.12/C, open_=True); h = z > 1e8 if back is None else (z > 7)*(Y < 758)
    if back is not None and h.any(): b = F.view(back.astype(f32), np.zeros_like(N, f32), pos, *rot, tear=1+.12/C, open_=True)[0]; g = cv2.dilate(cv2.morphologyEx(h.astype(np.uint8), cv2.MORPH_OPEN, kern(3)), kern(5))*h; z = np.where(g > 0, 30, z).astype(f32); h = G(cv2.dilate(g.astype(f32), kern(1.6)), .6)[..., None]; o = o*(1-h)+b*h # what lies behind is known
    o = F.fill(o, z) if (z > 1e8).any() else o
    v = 1/np.where(z > 1e8, 30, z); v = cv2.medianBlur(v.astype(f32), 5); K = kern(2.2); e = cv2.dilate(v, K)-cv2.erode(v, K); m = np.clip(G(cv2.dilate(np.clip((e-.035)/.04, 0, 1), K), .8)*1.6, 0, 1)[..., None]
    if m.max() < .01: return o
    b = G(cv2.medianBlur(np.clip(o, 0, 255).astype(np.uint8), 5), .9); return o*(1-m)+b*m
S = {}
def scene(*ids):
    def d(f):
        for i in ids: S[i] = f
        return f
    return d
def lift(i, a):
    if i not in RJ.LIFT: return a
    L, y0, s = RJ.LIFT[i]; y1 = y0/s+L; r = Y[:, 0]; q = np.where(r <= y0, r/s+L, y1+(r-y0)*(H-1-y1)/(H-y0)); b = 1/(1+np.exp((y0-r)/14)); g = np.gradient(q, r); g = np.convolve(np.pad(g, 40, mode='edge'), np.hanning(81)/np.hanning(81).sum(), 'valid'); p = q[0]+np.r_[0, np.cumsum((g[1:]+g[:-1])/2*np.diff(r))]; p = p*(H-1-q[0])/(p[-1]-q[0]) if p[-1] > H else p # the pace changes softly
    x, y = 288+(X-288)/s, np.repeat(p[:, None], PW, 1); o = rp(a, F.draw_out(x, W-1/C, 288/s-288) if i in ('v10', 'v21a') else x, y)
    if i == 'v21a' and a.ndim == 3: import sporvers; m = np.clip((np.abs(x-288)-276)/12, 0, 1)*np.clip((560-y)/40, 0, 1); o = o*(1-m)[..., None]+rp(sporvers.plate(i)[0], x, y)*m[..., None] # beyond the edge of the painting there is only sky, no second palm
    return o
def frame(i, u, k, n): r = S[i](i, u, k, n); a, N, pos, rot, over = (*r, None)[:5]; back = r[5] if len(r) > 5 else None; a, N = lift(i, a), lift(i, N); pos = (pos[0]*1.35, pos[1]*1.35, pos[2]*1.15); rot = tuple(v*1.2 for v in rot); o = view(a, N, pos, rot, back); return (over(o) if over else o).clip(0, 255).astype(np.uint8)
if __name__ == '__main__':
    cv2.setNumThreads(1); sys.modules['sporguide'] = sys.modules['__main__']; import sporvers; K = {r[0]: (q, (round(r[2]*6)-round(r[1]*6))/6) for q, r in enumerate(RJ.R) if r[0][0] != 'x'}; st = int(os.environ.get('STEP', 1)); fps = float(os.environ.get('FPS', 24)); p, m = map(int, os.environ.get('PART', '0/1').split('/'))
    for i in sys.argv[4:] or list(K):
        q, d = K[i]; n = RJ.frames(q); N = int(round(d*fps))+1; os.makedirs(f'{OUT}/{i}', exist_ok=True) # n: how many steps of the material the stretch holds; N: how many pictures it is shown in
        for j in range(p*st, N, st*m):
            f = f'{OUT}/{i}/{j:04d}.jpg'
            if not os.path.exists(f): u = j/(N-1); cv2.imwrite(f+'.tmp.jpg', frame(i, u, u*(n-1), n), [1, 95]); os.replace(f+'.tmp.jpg', f)
        print(i, N, flush=True)
