# The domino: the copper light leaves one thing, the camera follows it, it strikes the next thing and lights it.
# overgang.py LAST.png FIRST.png OUT_FOLDER FRAMES KIND ax,ay bx,by [seed]   ax,ay: where the light lies in the first picture (0..1), bx,by: where it strikes the next
# KIND: ind = into the light and back out; ned / op / venstre / hoejre = the camera travels that way along the current; ring = through rings of light
import sys, os, numpy as np, cv2
W, H = 576, 1024; f32 = np.float32; Y, X = np.mgrid[:H, :W].astype(f32); eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); G = lambda a, s: cv2.GaussianBlur(a.astype(f32), (0, 0), s)
WAY = {'ned': (0, -1), 'op': (0, 1), 'hoejre': (-1, 0), 'venstre': (1, 0), 'ind': (0, 0), 'ring': (0, 0)} # how the things move on the screen when the camera travels that way
COP, HOT = f32([92, 142, 226]), f32([176, 214, 255])
def nz(seed, c): r = np.random.RandomState(seed); return sum(cv2.resize(r.rand(int(c*2**k*1.78)+3, c*2**k+3).astype(f32), (W, H), interpolation=cv2.INTER_CUBIC)*.5**k for k in range(4))/1.875-.5
def put(I, p, z, q): return cv2.warpAffine(I, f32([[z, 0, q[0]-p[0]*z], [0, z, q[1]-p[1]*z]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT) # the point p of the picture, z times enlarged, stands at q on the screen
def beam(P, w0, w1): # a stream of light through the points P, thick at the end nearest to us
    m = np.zeros((H, W), f32); n = len(P)-1
    for k in range(n): cv2.line(m, tuple(int(v*16) for v in P[k]), tuple(int(v*16) for v in P[k+1]), 1.0, max(1, int(w0+(w1-w0)*k/n)), cv2.LINE_AA, 4)
    return m
def bez(a, c, b, n=30): t = np.linspace(0, 1, n)[:, None]; a, c, b = (np.float64(q) for q in (a, c, b)); return a*(1-t)**2+2*c*t*(1-t)+b*t*t
class Pas:
    def __init__(s, A, B, kind, a, b, seed=1):
        s.A, s.B, s.k = A.astype(f32), B.astype(f32), kind; s.a, s.b = np.float64(a)*(W, H), np.float64(b)*(W, H); s.d = np.float64(WAY[kind]); s.N = nz(seed, 4); r = np.random.RandomState(seed); s.q = r.rand(170, 6); s.S = [nz(seed+9+i, 5) for i in range(2)]
    def cam(s, u): # one movement: gathers speed, rushes through the light, comes to rest on the next thing
        e = np.clip(u, -.05, 1.05); run = 1/(1+np.exp(-9*(e-.5))); lo, hi = 1/(1+np.exp(4.5)), 1/(1+np.exp(-4.5)); run = (run-lo)/(hi-lo); g = np.float64([.5*W, .42*H])
        if s.d.any(): m = s.d*(W*1.15, H*.80); za = 1+.55*run; zb = 1+.45*(1-run); qa = s.a+m*run; qb = s.b-m*(1-run); return qa, za, qb, zb
        e = np.clip(e, 0, 1); t = eio(e/.75); za = np.exp(2.1*e**1.8); qa = s.a*(1-t)+(g*.5+s.b*.5)*t; zb = np.exp(.80*(1-e)**1.7); return qa, za, s.b+(g-s.b)*.25*(1-e)**2, zb
    def one(s, u):
        qa, za, qb, zb = s.cam(u); A, B = put(s.A, s.a, za, qa), put(s.B, s.b, zb, qb); mid = np.float64(qa*(1-eio(u))+qb*eio(u)) if not s.d.any() else np.float64(qa*(1-eio(seg(u, .2, .8)))+qb*eio(seg(u, .2, .8)))
        if s.d.any(): dx, dy = s.d; f = (X/W-.5)*dx+(Y/H-.5)*dy; edge = .5-(1/(1+np.exp(-9*(u-.5)))); M = np.clip((-f-edge*1.5+s.N*.42)/.34+.5, 0, 1) # the next thing comes in from the side we travel towards
        else: r = np.hypot((X-mid[0])/W, (Y-mid[1])/W*.85)*(1+s.N*.55); M = np.clip((1.9*seg(u, .34, .86)**1.25-r)/.42+.0, 0, 1)
        M = (M*M*(3-2*M))[..., None]; o = A*(1-M)+B*M; k = np.sin(np.pi*np.clip(u, 0, 1))**2; R = np.hypot((X-mid[0])/W, (Y-mid[1])/W)
        haze = np.exp(-(R/(.62 if s.d.any() else .95))**2)*(.85+s.S[0]*.9); o = o*(1-.50*k*np.exp(-(R/.9)**2)[..., None]); o += (haze*k*.66)[..., None]*COP+(np.exp(-(R/.13)**2)*k**.7*.95)[..., None]*HOT
        if s.k == 'ring':
            for j in range(4): rr = ((u*1.5+j/4) % 1)*1.25; o += (np.exp(-((np.hypot(X-mid[0], (Y-mid[1])*1.04)/W+s.N*.03-rr)/(.012+.035*rr))**2)*k*(1-rr/1.3)*.8)[..., None]*COP
        w = 1+(np.sin(np.pi*u)*30); side = s.d if s.d.any() else np.float64([.55, 1.0]) # the current itself: from the first thing, close by us, and on into the next
        P = bez(s.a*0+qa, (qa+qb)/2+np.float64([side[1], side[0]])*70*np.sin(np.pi*u), qb) if s.d.any() else bez(mid, mid+(W*.10, H*.30), (W*(.30+.4*u), H*1.10)); m = beam(P, w*.35, w*(.45 if s.d.any() else 1.5)); o += (G(m, 3)*k*.55)[..., None]*HOT+(G(m, 16)*k*.75)[..., None]*COP
        return o
    def embers(s, o, u, h=.028): # sparks torn along by the speed
        M = np.zeros((H, W), np.uint8); k = np.sin(np.pi*np.clip(u, 0, 1))**.8
        if s.d.any(): run = 1/(1+np.exp(-9*(u-.5))); v = 9*run*(1-run); near = .35+s.q[:, 2]*1.3; x = (s.q[:, 0]*1.2-.1)*W+s.d[0]*W*run*near; y = (s.q[:, 1]*1.2-.1)*H+s.d[1]*H*run*near; vx, vy = s.d[0]*W*v*near*.022, s.d[1]*H*v*near*.022; x, y = x % W, y % H; z = 1/near; f = np.ones(len(x))
        else: z = (s.q[:, 2]-u*.8) % 1+.14; x = (s.q[:, 0]-.5)*W*1.05/z; y = (s.q[:, 1]-.5)*H*1.05/z; g = .055*np.sin(np.pi*u)+.004; vx, vy = x*g/z*.5, y*g/z*.5; x += .5*W; y += .42*H; f = np.clip((1.14-z)/.2, 0, 1)
        l = np.hypot(vx, vy)+1e-6; c = np.minimum(1, 26/l); vx, vy = vx*c, vy*c # short dashes, never long lines
        for j in np.flatnonzero((x > -40) & (x < W+40) & (y > -40) & (y < H+40)): r = (.5+1.1*s.q[j, 4]**2)/z[j]**.6; cv2.line(M, (int((x[j]-vx[j]/2)*8), int((y[j]-vy[j]/2)*8)), (int((x[j]+vx[j]/2)*8), int((y[j]+vy[j]/2)*8)), int(255*f[j]*(.30+.70*s.q[j, 3])), max(1, int(r+.8)), cv2.LINE_AA, 3)
        M = M.astype(f32)/255; return o+((M+G(M, 4)*1.6)*k)[..., None]*f32([120, 178, 255])*.9
    def frame(s, u, du): # the shutter is open for half of the time between two pictures
        o = sum(s.one(np.clip(u+du*.5*(j/5-.5), 0, 1)) for j in range(6))/6 if 0 < u < 1 else s.one(u); return np.clip(s.embers(o, u), 0, 255).astype(np.uint8)
def make(A, B, out, n, kind, a, b, seed=1):
    os.makedirs(out, exist_ok=True); p = Pas(A, B, kind, a, b, seed)
    for k in range(n): cv2.imwrite(f'{out}/{k:04d}.jpg', p.frame(k/(n-1), 1/(n-1)), [1, 95])
if __name__ == '__main__': xy = lambda t: [float(v) for v in t.split(',')]; q = sys.argv; make(cv2.resize(cv2.imread(q[1]), (W, H), interpolation=cv2.INTER_AREA), cv2.resize(cv2.imread(q[2]), (W, H), interpolation=cv2.INTER_AREA), q[3], int(q[4]), q[5], xy(q[6]), xy(q[7]), int((q[8:] or [1])[0]))
