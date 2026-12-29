# How the glass world moves, made by hand: the camera draws back out of the light, the copper current runs through the glass, and the thing does what the verse says. The generator (kaede.py) then paints this rough flight alive.
# glasguide.py PICTURES DEPTHS OUT [id...]      writes OUT/<id>/0000.jpg ... and OUT/<id>.png, the picture the stretch starts in.  STEP=8 for a quick look.
import sys, os, functools, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flugt3d as F, importlib; WORLD = os.environ.get('VERDEN', 'glas'); RJ = importlib.import_module(WORLD)
W, H = 576, 1024; f32 = np.float32; Y, X = np.mgrid[:H, :W].astype(f32)
ease = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); G = lambda a, s: cv2.GaussianBlur(a.astype(f32), (0, 0), s)
PIC, DEP, OUT = (sys.argv+['']*4)[1:4]
@functools.lru_cache(None)
def img(i): return cv2.imread(f'{PIC}/{i}.png').astype(f32)
@functools.lru_cache(None)
def raw(i): return np.load(f'{DEP}/{i}.npy')
_r = np.random.RandomState(7); NO = np.zeros((1024, 1024), f32)
for _k in range(7): _c = 4*2**_k; _q = np.pad(_r.rand(_c, _c).astype(f32), 2, mode='wrap'); _z = cv2.resize(_q, None, fx=1024/_c, fy=1024/_c, interpolation=cv2.INTER_CUBIC); _m = int(2*1024/_c); NO += _z[_m:_m+1024, _m:_m+1024]*.55**_k
NO = (NO-NO.min())/(NO.max()-NO.min())
def ns(x, y): return cv2.remap(NO, (np.asarray(x) % 1023).astype(f32), (np.asarray(y) % 1023).astype(f32), cv2.INTER_LINEAR)
def rm(I, dx, dy): return cv2.remap(I, (X-dx).astype(f32), (Y-dy).astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def warm(a): # how much of each point is copper light
    m = np.clip((a[..., 2]-a[..., 0]-14)/70, 0, 1); return G(m, .8)
def cold(a, k=.30): # the same glass without its light
    g = a.mean(2, keepdims=True); return g*f32([1.10, .92, .74])*k
def current(a, d, v, base=1., soft=.10, pulse=.9): # the light has come as far as v along d (0..1); the front of it shines strongest
    m = warm(a)[..., None]; on = np.clip((v-d)/soft, 0, 1)[..., None]; fr = np.exp(-((v-d-soft*.6)/(soft*.9))**2)[..., None]; return a*(1-m)+(cold(a)*(1-on)+a*base*on+a*fr*pulse)*m
def away(x, y, sx=1., sy=1., n=.10): d = np.hypot((X-x*W)/W*sx, (Y-y*H)/W*sy)+(ns(X*1.7, Y*1.7)-.5)*n; return (d-d.min())/(d.max()-d.min())
def shine(o, x, y, r, a, c=(90, 150, 255)): return o+np.exp(-(((X-x)**2+(Y-y)**2)/(r*r)))[..., None]*f32(c)*a
def sparks(o, k, n, seed, src, vel, life=26, size=1.5, a=1., c=(92, 156, 250)): # small embers: src(r) -> x, y in pixels; vel(r) -> pixels per frame
    r = np.random.RandomState(seed); M = np.zeros((H, W), np.uint8)
    for j in range(n):
        q = r.rand(6); t = (k+q[0]*life) % life; g = int((k+q[0]*life)//life); q = np.random.RandomState(seed*991+j*37+g).rand(6); x0, y0 = src(q); vx, vy = vel(q); x, y = x0+vx*t+3*np.sin(t*.3+j), y0+vy*t; b = np.sin(np.pi*t/life)
        if 0 <= x < W and 0 <= y < H: l = 1.1*min(1., 14/(np.hypot(vx, vy)+1e-6)); cv2.line(M, (int((x-vx*l)*16), int((y-vy*l)*16)), (int(x*16), int(y*16)), int(255*b*(.35+.65*q[4])), max(1, int(round(size*(.4+.9*q[5])))), cv2.LINE_AA, 4)
    M = M.astype(f32); return o+(M+G(M, 2.5)*1.3)[..., None]/255*f32(c)*a
def back(u, z=.34, push=.16): return z*(1-ease(seg(u, -.12, .62)))+push*ease(seg(u, .55, 1.25)) # metres ahead of the place the picture was painted from: out of the light, a breath, and in again
def view(a, N, pos, rot, soft=1): # the flight, and the outlines of things made smooth: a narrow band where near meets far is melted together
    o, z = F.view(a.astype(f32), N.astype(f32), pos, *rot, tear=1.12, open_=True); o = F.fill(o, z) if (z > 1e8).any() else o
    if not soft: return o
    v = 1/np.where(z > 1e8, 30, z); v = cv2.medianBlur(v.astype(f32), 5); e = cv2.dilate(v, np.ones((3, 3)))-cv2.erode(v, np.ones((3, 3))); m = np.clip(G(cv2.dilate(np.clip((e-.035)/.04, 0, 1), np.ones((3, 3))), 1.0)*1.6, 0, 1)[..., None]; b = G(cv2.medianBlur(np.clip(o, 0, 255).astype(np.uint8), 5), 1.3); return o*(1-m)+b*m
S = {}
def scene(*ids):
    def d(f):
        for i in ids: S[i] = f
        return f
    return d
def frame(i, k, n):
    u = k/(n-1); f = S.get(i, plain); r = f(i, u, k, n); a, N, pos, rot, over = (*r, None)[:5]; pos = (pos[0]*1.35, pos[1]*1.35, pos[2]*1.15); rot = tuple(v*1.2 for v in rot); o = view(a, N, pos, rot); return (over(o) if over else o).clip(0, 255).astype(np.uint8)
def plain(i, u, k, n):
    a = img(i); return current(a, away(.5, .55), -.1+1.5*ease(seg(u, -.05, .7))), raw(i)*.55, (.10*np.sin(u*2.2-1), .03*np.sin(u*3), back(u)), (0, 0, 0)
if __name__ == '__main__':
    try: importlib.import_module(WORLD+'vers') # what each verse does
    except ImportError: pass
    PL = {r[0]: RJ.frames(k) for k, r in enumerate(RJ.R)}; st = int(os.environ.get('STEP', 1))
    for i in sys.argv[4:] or list(PL):
        os.makedirs(f'{OUT}/{i}', exist_ok=True); n = PL[i]
        for k in range(0, n, st): cv2.imwrite(f'{OUT}/{i}/{k:04d}.jpg', frame(i, k, n), [1, 95])
        cv2.imwrite(f'{OUT}/{i}.png', frame(i, 0, n)); print(i, n, flush=True)
