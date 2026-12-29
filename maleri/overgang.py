# The domino: the copper light leaves one thing, the camera follows it, it strikes the next thing and lights it.
# KIND: ind = into the light and back out; ned / op / venstre / hoejre = the camera travels that way along the current; ring = through rings of light
import sys, os, numpy as np, cv2
W, H = 576, 1024; f32 = np.float32; Y, X = np.mgrid[:H, :W].astype(f32); eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); G = lambda a, s: cv2.GaussianBlur(a.astype(f32), (0, 0), s)
WAY = {'ned': (0, -1), 'op': (0, 1), 'hoejre': (-1, 0), 'venstre': (1, 0), 'ind': (0, 0), 'ring': (0, 0)} # how the things move on the screen when the camera travels that way
TONE = {'kobber': (f32([92, 142, 226]), f32([176, 214, 255]), 1), 'guld': (f32([88, 168, 226]), f32([186, 230, 255]), 0), 'kold': (f32([96, 88, 70]), f32([120, 108, 90]), 0)} # copper with embers; golden light alone (around the Book); no light at all (into the cold soil)
def nz(seed, c): r = np.random.RandomState(seed); return sum(cv2.resize(r.rand(int(c*2**k*1.78)+3, c*2**k+3).astype(f32), (W, H), interpolation=cv2.INTER_CUBIC)*.5**k for k in range(4))/1.875-.5
def put(I, p, z, q): h, w = I.shape[:2]; c = w/W; return cv2.warpAffine(I, f32([[z, 0, (q[0]-p[0]*z)*c], [0, z, (q[1]-p[1]*z)*c]]), (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT) # the point p of the picture, z times enlarged, stands at q on the screen; the pictures may be larger than the W x H all is measured in
def beam(P, w0, w1): # a stream of light through the points P, thick at the end nearest to us
    m = np.zeros((H, W), f32); n = len(P)-1
    for k in range(n): cv2.line(m, tuple(int(v*16) for v in P[k]), tuple(int(v*16) for v in P[k+1]), 1.0, max(1, int(w0+(w1-w0)*k/n)), cv2.LINE_AA, 4)
    return m
def current(P, w0, w1, u, seed): # the stream is alive: threads of light that wind around each other inside a soft glow
    P = np.float64(P); n = len(P); t = np.linspace(0, 1, n); d = np.gradient(P, axis=0); d = d/(np.linalg.norm(d, axis=1, keepdims=True)+1e-6); q = np.stack([-d[:, 1], d[:, 0]], 1); w = w0+(w1-w0)*t; r = np.random.RandomState(seed); m = beam(P, w0*.9, w1*.9)*.20
    for j in range(7): a = r.rand(4); o = np.sin(t*(3+5*a[0])*(1+a[3])+a[1]*6.283-u*(5+5*a[2]))*.55*w*(.35+.75*a[3])+np.sin(t*17+a[2]*6.283+u*9)*.05*w; m = np.maximum(m, beam(P+q*o[:, None], max(1, w0*.10), max(1.2, w1*(.07+.14*a[2]**2)))*(.45+.55*a[1]))
    return m
def bez(a, c, b, n=60): t = np.linspace(0, 1, n)[:, None]; a, c, b = (np.float64(q) for q in (a, c, b)); return a*(1-t)**2+2*c*t*(1-t)+b*t*t
class Pas:
    def __init__(s, A, B, kind, a, b, seed=1, tone='kobber'):
        s.cop, s.hot, s.glow = TONE[tone]; s.dim = .45 if tone == 'kold' else 1.
        s.A, s.B, s.k = A.astype(f32), B.astype(f32), kind; s.a, s.b = np.float64(a)*(W, H), np.float64(b)*(W, H); s.d = np.float64(WAY[kind]); s.N = nz(seed, 4); r = np.random.RandomState(seed); s.q = r.rand(170, 6); s.S = [nz(seed+9+i, 5) for i in range(2)]
    def cam(s, u): # one movement: gathers speed, rushes through the light, comes to rest on the next thing
        e = np.clip(u, -.05, 1.05); run = 1/(1+np.exp(-9*(e-.5))); lo, hi = 1/(1+np.exp(4.5)), 1/(1+np.exp(-4.5)); run = (run-lo)/(hi-lo); g = np.float64([.5*W, .42*H])
        if s.d.any(): m = s.d*(W*1.15, H*.80); za = 1+.55*run; zb = 1+.45*(1-run); qa = s.a+m*run; qb = s.b-m*(1-run); return qa, za, qb, zb
        e = np.clip(e, 0, 1); t = eio(e/.75); za = np.exp(2.1*e**1.8); qa = s.a*(1-t)+(g*.5+s.b*.5)*t; zb = np.exp(.80*(1-e)**1.7); return qa, za, s.b+(g-s.b)*.25*(1-e)**2, zb
    def one(s, u):
        qa, za, qb, zb = s.cam(u); A, B = put(s.A, s.a, za, qa), put(s.B, s.b, zb, qb); mid = np.float64(qa*(1-eio(u))+qb*eio(u)) if not s.d.any() else np.float64(qa*(1-eio(seg(u, .2, .8)))+qb*eio(seg(u, .2, .8)))
        if s.d.any(): dx, dy = s.d; f = (X/W-.5)*dx+(Y/H-.5)*dy; edge = .5-(1/(1+np.exp(-9*(u-.5)))); M = np.clip((-f-edge*1.5+s.N*.42)/.34+.5, 0, 1) # the next thing comes in from the side we travel towards
        else: r = np.hypot((X-mid[0])/W, (Y-mid[1])/W*.85)*(1+s.N*.55); M = np.clip((1.9*seg(u, .34, .86)**1.25-r)/.42+.0, 0, 1)
        k = np.sin(np.pi*np.clip(u, 0, 1))**2; R = np.hypot((X-mid[0])/W, (Y-mid[1])/W); big = lambda q: q if A.shape[1] == W else cv2.resize(q, A.shape[1::-1], interpolation=cv2.INTER_LINEAR)
        M = big(M*M*(3-2*M))[..., None]; o = A*(1-M)+B*M; haze = np.exp(-(R/(.62 if s.d.any() else .95))**2)*(.85+s.S[0]*.9); o = o*(1-.50*k*big(np.exp(-(R/.9)**2))[..., None]); L = (haze*k*.66)[..., None]*s.cop*s.dim+(np.exp(-(R/.13)**2)*k**.7*.95)[..., None]*s.hot*s.dim
        if s.k == 'ring':
            for j in range(4): rr = ((u*1.5+j/4) % 1)*1.25; L += (np.exp(-((np.hypot(X-mid[0], (Y-mid[1])*1.04)/W+s.N*.03-rr)/(.012+.035*rr))**2)*k*(1-rr/1.3)*.8)[..., None]*s.cop*s.dim
        w = (1+np.sin(np.pi*u)*30)*(0 if s.dim < 1 else .6 if s.k == 'ring' else 1); side = s.d if s.d.any() else np.float64([.55, 1.0]) # the current itself: from the first thing, close by us, and on into the next
        P = bez(s.a*0+qa, (qa+qb)/2+np.float64([side[1], side[0]])*70*np.sin(np.pi*u), qb) if s.d.any() else bez(mid, mid+(W*.10, H*.30), (W*(.30+.4*u), H*1.10)); m = current(P, w*.55, w*(.75 if s.d.any() else 2.1), u, 5)*(w > 0); L += (G(m, 1.3)*k*.85)[..., None]*s.hot*s.dim+(G(m, 16)*k*.75)[..., None]*s.cop*s.dim
        return o+big(L)
    def embers(s, o, u, h=.028): # sparks torn along by the speed
        if not s.glow: return o
        c0 = o.shape[1]/W; M = np.zeros(o.shape[:2], np.uint8); k = np.sin(np.pi*np.clip(u, 0, 1))**.8
        if s.d.any(): run = 1/(1+np.exp(-9*(u-.5))); v = 9*run*(1-run); near = .35+s.q[:, 2]*1.3; x = (s.q[:, 0]*1.2-.1)*W+s.d[0]*W*run*near; y = (s.q[:, 1]*1.2-.1)*H+s.d[1]*H*run*near; vx, vy = s.d[0]*W*v*near*.022, s.d[1]*H*v*near*.022; x, y = x % W, y % H; z = 1/near; f = np.ones(len(x))
        else: z = (s.q[:, 2]-u*.8) % 1+.14; x = (s.q[:, 0]-.5)*W*1.05/z; y = (s.q[:, 1]-.5)*H*1.05/z; g = .055*np.sin(np.pi*u)+.004; vx, vy = x*g/z*.5, y*g/z*.5; x += .5*W; y += .42*H; f = np.clip((1.14-z)/.2, 0, 1)
        l = np.hypot(vx, vy)+1e-6; c = np.minimum(1, (5+26*s.q[:, 5]**2)/l); vx, vy = vx*c, vy*c # short dashes, never long lines
        for j in np.flatnonzero((x > -40) & (x < W+40) & (y > -40) & (y < H+40)): r = (.5+1.1*s.q[j, 4]**2)/z[j]**.6; cv2.line(M, (int((x[j]-vx[j]/2)*8*c0), int((y[j]-vy[j]/2)*8*c0)), (int((x[j]+vx[j]/2)*8*c0), int((y[j]+vy[j]/2)*8*c0)), int(255*f[j]*(.30+.70*s.q[j, 3])), max(1, int((r+.8)*c0**.8)), cv2.LINE_AA, 3)
        M = M.astype(f32)/255; return o+((M+G(M, 4*c0)*1.6)*k)[..., None]*f32([120, 178, 255])*.9
    def frame(s, u, du): # the shutter is open for half of the time between two pictures
        o = sum(s.one(np.clip(u+du*.5*(j/5-.5), 0, 1)) for j in range(6))/6 if 0 < u < 1 else s.one(u); o = np.clip(s.embers(o, u), 0, None); k = float(np.sin(np.pi*np.clip(u, 0, 1))); return np.clip(np.where(o > 190, o*(1-k)+(190+65*(1-np.exp(-(o-190)/90)))*k, o), 0, 255).astype(np.uint8) # the brightest light rolls off softly
def light(I): # where the light lies in a picture (0..1)
    I = I.astype(f32); w = np.clip(I[..., 2]-I[..., 0]*.9, 0, 255)*.7+I.max(2)*.3; m = np.exp(-(((X/W-.5)/.42)**4+((Y/H-.42)/.36)**4)); q = G(w, 22)*m; y, x = np.unravel_index(int(q.argmax()), q.shape); return x/W, y/H
def make(A, B, out, n, kind, a=None, b=None, seed=1, tone='kobber'):
    sm = lambda I: cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA); a, b = a or light(sm(A)), b or light(sm(B))
    os.makedirs(out, exist_ok=True); p = Pas(A, B, kind, a, b, seed, tone)
    for k in range(*map(int, os.environ.get('PART', '0/1').split('/')[:1]), n, int(os.environ.get('PART', '0/1').split('/')[1])): cv2.imwrite(f'{out}/{k:04d}.jpg', p.frame(k/(n-1), 1/(n-1)), [1, 95])
if __name__ == '__main__': # overgang.py STRETCHES FIRST OUT [x_id...]: all passages of the film.  With FIRST = '-' both pictures come from the finished stretches (last of one, first of the next) and the passage is laid out in full size, 60 pictures a second; else a quick one from the pictures in FIRST
    import glas; T, K, O = sys.argv[1:4]; I = [r[0] for r in glas.R if r[0][0] != 'x']; F = {r[0]: glas.frames(k) if K != '-' else int(round((r[2]-r[1])*60))+1 for k, r in enumerate(glas.R)}; L = lambda i: sorted(f for f in os.listdir(f'{T}/{i}') if f[0].isdigit()); cv2.setNumThreads(1)
    for k, (i, j) in enumerate(zip(I, I[1:])):
        x = 'x_'+i
        if sys.argv[4:] and x not in sys.argv[4:]: continue
        kind, tone = (*glas.PAS[i], 'kobber')[:2]; A = cv2.imread(f'{T}/{i}/{L(i)[-1]}'); B = cv2.imread(f'{T}/{j}/{L(j)[0]}' if K == '-' else f'{K}/{j}.png'); os.makedirs(O, exist_ok=True)
        if K != '-': A, B = (cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA) for q in (A, B)); cv2.imwrite(f'{O}/{x}_a.png', A); cv2.imwrite(f'{O}/{x}_b.png', B)
        make(A, B, f'{O}/{x}', F[x], kind, None, None, k+3, tone); print(x, kind, tone, F[x], flush=True)
