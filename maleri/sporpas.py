# The passages of "Sporene": no cuts.  The camera flies into one thing (a crack, a hollow, a footprint, a page, a flame) and comes out of the next, through what the two have in common.
# sporpas.py STRETCHES FIRST OUT [id...] : like overgang.py.  FIRST = '-' : full size, 60 pictures a second, from the finished stretches
import sys, os, numpy as np, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import spor
W, H = 576, 1024; f32 = np.float32; Y, X = np.mgrid[:H, :W].astype(f32); G = lambda a, s: cv2.GaussianBlur(a.astype(f32), (0, 0), s); seg = lambda u, a, b: np.clip((u-a)/(b-a), 0, 1); ease = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1))
_r = np.random.RandomState(4); NO = np.zeros((1024, 1024), f32) # a field of clouds that can be laid edge to edge
for _k in range(7): _c = 4*2**_k; _q = np.pad(_r.rand(_c, _c).astype(f32), 2, mode='wrap'); _z = cv2.resize(_q, None, fx=1024/_c, fy=1024/_c, interpolation=cv2.INTER_CUBIC); _m = int(2*1024/_c); NO += _z[_m:_m+1024, _m:_m+1024]*.55**_k
NO = (NO-NO.mean())/NO.std()
def ns(x, y): return cv2.remap(NO, (x % 1023).astype(f32), (y % 1023).astype(f32), cv2.INTER_LINEAR)
# a verse's way out: (point in this picture, point in the next one, what we fly through, light at the middle, roll in degrees, extra colour or None)
LYS, STOEV, MOERKE, ROEG, ILD, STJERNER = 'lys stoev moerke roeg ild stjerner'.split()
PAS = dict(
 intro=((.52, .30), (.50, .20), STJERNER, .25, -7), v1=((.49, .30), (.50, .40), LYS, 1., 5), v2=((.50, .42), (.50, .12), LYS, .8, -5), v3=((.50, .45), (.55, .55), STOEV, .25, 6), v4=((.62, .52), (.50, .22), MOERKE, 0, -10),
 v5=((.54, .15), (.52, .13), LYS, .9, 7), v6a=((.50, .72), (.50, .42), STOEV, .1, -8), v6b=((.50, .38), (.62, .38), STOEV, .3, 9), v7=((.72, .40), (.55, .30), LYS, .75, -8), v8=((.55, .30), (.50, .36), LYS, .7, 6),
 v9=((.60, .40), (.50, .52), MOERKE, 0, -6), v10=((.40, .42), (.50, .35), ROEG, 0, 8), v11=((.50, .62), (.50, .40), ILD, .5, -9), v12=((.50, .42), (.55, .30), ILD, .6, 6), v13=((.35, .70), (.50, .40), MOERKE, 0, -8),
 v14=((.50, .55), (.50, .30), STOEV, 0, 5), v15=((.52, .18), (.50, .50), STJERNER, .5, -6), v16=((.50, .66), (.50, .55), STOEV, .15, 6), v17=((.50, .22), (.50, .30), STJERNER, .35, -7), v18=((.50, .28), (.50, .14), LYS, .7, 7),
 v19=((.50, .10), (.50, .30), LYS, .7, -5), v20=((.85, .45), (.52, .40), STOEV, .4, 8), v21a=((.55, .30), (.50, .40), STOEV, .35, -6), v21b=((.50, .36), (.45, .40), MOERKE, 0, 7), v22=((.75, .45), (.50, .22), LYS, 1., -6),
 v23=((.50, .60), (.50, .62), ROEG, .1, 8), v24=((.50, .55), (.50, .45), STOEV, .5, -5), v25a=((.50, .38), (.50, .55), LYS, .8, 5), v25b=((.50, .20), (.50, .25), STJERNER, .4, -6))
def put(I, p, z, q, a=0.): # the point p of the picture stands at q on the screen, z times enlarged and turned a degrees; where the screen reaches beyond the picture, its edge is drawn out softly
    h, w = I.shape[:2]; c = w/W; M = cv2.getRotationMatrix2D((p[0]*c, p[1]*c), a, z).astype(f32); M[0, 2] += (q[0]-p[0])*c; M[1, 2] += (q[1]-p[1])*c; R = cv2.invertAffineTransform(M); K = R @ np.float32([[0, w, 0, w], [0, 0, h, h], [1, 1, 1, 1]]); over = [max(0, -K[0].min()), max(0, K[0].max()-w+1), max(0, -K[1].min()), max(0, K[1].max()-h+1)]
    if max(over) < 1: return cv2.warpAffine(I, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    yy, xx = np.mgrid[:h, :w].astype(f32); return cv2.remap(I, soft_edge(R[0, 0]*xx+R[0, 1]*yy+R[0, 2], w-1, over[0], over[1]), soft_edge(R[1, 0]*xx+R[1, 1]*yy+R[1, 2], h-1, over[2], over[3]), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def soft_edge(v, n, lo, hi):
    f = lambda d, m: (lambda b: b*(1-np.maximum(1-(d+b)/(b+m), 0)**((b+m)/b))-b)(min(1.3*m, .45*n)) # d: how far beyond the edge; comes out at most 0
    if hi > .5: b = min(1.3*hi, .45*n); k = v > n-b; v = np.where(k, n+f(np.maximum(v-n, -b), hi), v)
    if lo > .5: b = min(1.3*lo, .45*n); k = v < b; v = np.where(k, -f(np.maximum(-v, -b), lo), v)
    return v.astype(f32)
class Pas:
    def __init__(s, A, B, a, b, what, lit, roll, seed=1):
        s.A, s.B, s.k, s.lit, s.roll, s.seed = A.astype(f32), B.astype(f32), what, lit, roll, seed; s.a, s.b = np.float64(a)*(W, H), np.float64(b)*(W, H); sm = [G(cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA), 30) for I in (s.A, s.B)]
        at = lambda I, p: I[int(np.clip(p[1], 0, H-1)), int(np.clip(p[0], 0, W-1))]; s.ca, s.cb = at(sm[0], s.a), at(sm[1], s.b); s.q = np.random.RandomState(seed).rand(420, 6) # the cloud has the colours of the two places it joins
        l = G(cv2.resize(s.A, (W, H), interpolation=cv2.INTER_AREA).mean(2), 2.5); y0, x0 = int(np.clip(s.a[1], 60, H-60)), int(np.clip(s.a[0], 60, W-60)); p = l[max(0, y0-300):y0+300, max(0, x0-220):x0+220]; lo, hi = np.percentile(p, 4), np.percentile(p, 97); l = np.clip((l-lo)/(hi-lo+1e-3), 0, 1); s.K = (1-l if what in ('moerke', 'roeg') or l[y0-9:y0+9, x0-9:x0+9].mean() < .35 else l).astype(f32) # the opening: what is as bright, or as dark, as the point we fly into
        if what == 'moerke': s.ca, s.cb = s.ca*.10, s.cb*.10
        if what == 'roeg': s.ca, s.cb = f32([26, 24, 22]), f32([30, 28, 26])
        if what == 'ild': s.ca, s.cb = f32([10, 48, 170]), f32([14, 70, 205])
        if what == 'stjerner': s.ca, s.cb = s.ca*.6, s.cb*.6
        s.tone = float(np.clip(sm[1][:700].mean()/max(4, sm[0][:700].mean()), .45, 1.25))
        if what == 'lys': s.ca, s.cb = (np.maximum(c, 60)*(170/max(60., c.max()))*.55+f32([112, 160, 205])*.45 for c in (s.ca, s.cb))
    def cam(s, u): e = np.clip(u, 0, 1); g = np.float64([.5*W, .40*H]); m = ease(e/.8); return s.a+(g-s.a)*m, float(np.exp(.14*e+2.3*e**2.1)), s.roll*e**2, s.b+(g-s.b)*(1-e)**2*.35, float(np.exp(-.14*(1-e)-.55*(1-e)**2.4)), -s.roll*(1-e)**2 # always forward: the speed of the flight goes on through the joint
    def cloud(s, u, mid): # we fly through it: veils grow out of the point we are heading for and pass us
        dx, dy = X-mid[0], Y-mid[1]; o = np.zeros((H, W), f32); w = 0
        for j in range(4):
            t = (j/4+u*1.5) % 1; z = .35*7**t; a = np.sin(np.pi*t)**1.3; c, sn = np.cos(j*2.1+.25*t), np.sin(j*2.1+.25*t); o += a*ns((dx*c-dy*sn)*1.1/z+j*211+s.seed*37, (dx*sn+dy*c)*1.1/z+j*97); w += a*a
        return o/np.sqrt(w+1e-6)
    def night(s, A, e): g = A.mean(2, keepdims=True); return (g+(A-g)*(1-.62*e))*(1+(s.tone-1)*e) # one sky takes on the light of the next, and its own colour fades
    def one(s, u):
        qa, za, ra, qb, zb, rb = s.cam(u); A, B = put(s.A, s.a, za, qa, ra), put(s.B, s.b, zb, qb, rb); A = s.night(A, ease(u/.7)) if s.k == 'stjerner' else A; big = lambda q: q if A.shape[1] == W else cv2.resize(q, A.shape[1::-1], interpolation=cv2.INTER_LINEAR); e = ease(u); mid = qa*(1-e)+qb*e; N = s.cloud(u, mid); r = np.hypot((X-mid[0])/W, (Y-mid[1])/W*.8)
        K = put(s.K, s.a, za, qa, ra); g = -.62+3.0*seg(u, .10, .90)**1.35; f = (g-r*1.05+.62*(K-.5)*np.exp(-r*.8)+.10*N)/(.62 if s.k == 'stjerner' else .20); M = ease(np.clip(f+.5, 0, 1)); k = np.sin(np.pi*np.clip(u, 0, 1))**1.4 # the next place shows first inside the opening itself
        rim = np.exp(-(f/(1.5 if s.k in ('ild', 'lys') else 2.1))**2)*min(1., u*6, (1-u)*6); D = np.clip(rim*(.62+.34*N)*{'moerke': .75, 'lys': .55, 'stjerner': .30}.get(s.k, .92)+k*(.10+.09*N), 0, .96) # veils hang only around the edge of it
        col = s.ca*(1-e)+s.cb*e; sh = 1+N*{'ild': .26, 'roeg': .26, 'lys': .07}.get(s.k, .16); C = col*np.clip(sh, .35, 1.9)[..., None]
        if s.k == 'ild': C = C*np.clip(.55+.55*N, .15, 1.9)[..., None]+f32([30, 130, 235])*np.clip(N-.7, 0, 1.4)[..., None]*.8
        L = ((rim**2*.75+np.exp(-(r/.40)**2)*k*.30)*s.lit)[..., None]*(f32([150, 200, 240]) if s.k != 'ild' else f32([40, 130, 250])); o = A*(1-big(M)[..., None])+B*big(M)[..., None]; D = big(D)[..., None]; return o*(1-D)+big(C.astype(f32))*D+big(L.astype(f32))*.85
    def dust(s, o, u): # what flies past us: grains, stars or sparks, torn along by the speed
        if s.k in ('lys', 'moerke') and s.lit < .01: return o
        c = o.shape[1]/W; m = np.zeros(o.shape[:2], np.uint8); k = np.sin(np.pi*np.clip(u, 0, 1))**.8; n = {'stjerner': 420, 'ild': 260, 'stoev': 240, 'roeg': 120, 'lys': 90, 'moerke': 90}[s.k]; q = s.q[:n]; z = (q[:, 2]-u*.85) % 1+.12; x = (q[:, 0]-.5)*W*1.1/z; y = (q[:, 1]-.5)*H*1.1/z; g = (.06*np.sin(np.pi*u)+.004)/z*.5; vx, vy = x*g, y*g; x += .5*W; y += .40*H; f = np.clip((1.12-z)/.2, 0, 1); l = np.hypot(vx, vy)+1e-6; t = np.minimum(1, (4+(34 if s.k == 'stjerner' else 14)*q[:, 5]**2)/l); vx, vy = vx*t, vy*t
        for j in np.flatnonzero((x > -40) & (x < W+40) & (y > -40) & (y < H+40)): cv2.line(m, (int((x[j]-vx[j]/2)*8*c), int((y[j]-vy[j]/2)*8*c)), (int((x[j]+vx[j]/2)*8*c), int((y[j]+vy[j]/2)*8*c)), int(255*f[j]*(.25+.75*q[j, 3])), max(1, int(((.4+.9*q[j, 4]**2)/z[j]**.55+.6)*c**.8)), cv2.LINE_AA, 3)
        m = m.astype(f32)/255; tone = {'stjerner': f32([255, 240, 225]), 'ild': f32([90, 170, 255])}.get(s.k, (s.ca+s.cb)*.5+60); return o+((m+G(m, 3*c)*1.1)*k*(.9 if s.k in ('stjerner', 'ild') else .45))[..., None]*tone
    def frame(s, u, du):
        o = sum(s.one(np.clip(u+du*.5*(j/5-.5), 0, 1)) for j in range(6))/6 if 0 < u < 1 else s.one(u); k = float(np.sin(np.pi*np.clip(u, 0, 1))); o = np.clip(s.dust(o, u) if 0 < u < 1 else o, 0, None); return np.clip(np.where(o > 190, o*(1-k)+(190+62*(1-np.exp(-(o-190)/90)))*k, o), 0, 255).astype(np.uint8)
def make(A, B, out, n, i, nxt, seed=1):
    os.makedirs(out, exist_ok=True); up = lambda j, p: (.5+(p[0]-.5)*spor.LIFT.get(j, (0, 0, 1.))[2], spor.lifted(j, p[1]*1024)/1024); P = PAS[i]; p = Pas(A, B, up(i, P[0]), up(nxt, P[1]), *P[2:], seed); a, b = map(int, os.environ.get('PART', '0/1').split('/'))
    for k in range(a, n, b*int(os.environ.get('STEP', 1))): cv2.imwrite(f'{out}/{k:04d}.jpg', p.frame(k/(n-1), 1/(n-1)), [1, 95])
if __name__ == '__main__':
    import importlib; glas = importlib.import_module(os.environ.get("VERDEN", "spor")); T, K, O = sys.argv[1:4]; I = [r[0] for r in glas.R if r[0][0] != 'x']; F = {r[0]: glas.frames(k) if K != '-' else (round(r[2]*6)-round(r[1]*6))*10+1 for k, r in enumerate(glas.R)}; L = lambda i: sorted(f for f in os.listdir(f'{T}/{i}') if f[0].isdigit()); cv2.setNumThreads(1)
    for k, (i, j) in enumerate(zip(I, I[1:])):
        x = 'x_'+i
        if sys.argv[4:] and x not in sys.argv[4:]: continue
        A = cv2.imread(f'{T}/{i}/{L(i)[-1]}') if os.path.isdir(f'{T}/{i}') else cv2.imread(f'{T}/{i}.png'); B = cv2.imread(f'{T}/{j}/{L(j)[0]}' if K == '-' else f'{K}/{j}.png')
        if K != '-': A, B = (cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA) for q in (A, B))
        make(A, B, f'{O}/{x}', F[x], i, j, k+3); print(x, F[x], flush=True)
