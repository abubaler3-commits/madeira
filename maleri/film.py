# Puts the film together: every frame is a pure function of time. film.py still OUT.jpg t...   |   film.py part OUT.mp4 from to
import sys, os, subprocess, functools, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import text as T, shots as SH
S = os.environ['MAL_DATA']; W, H, FPS, DUR = 1080, 1920, 24, 104.04
eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1)
def noise(h, w, cells, seed, oct=4):
    r = np.random.RandomState(seed); o = np.zeros((h, w), np.float32); a = 1; s = 0
    for k in range(oct): c = cells*2**k; o += a*cv2.resize(r.rand(int(c*h/w)+3, c+3).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); s += a; a *= .5
    return o/s
# One unbroken take: a single camera that always travels forward. ln(zoom) grows without a stop and quickens where one painting opens into the next.
def dolly(t): return SH.RATE*t + sum(SH.RUSH*float(eio((t-(q['a']-.12))/(q['bl']+.3))) for q in SH.SHOTS if not q.get('join'))
@functools.lru_cache(64)
def clip_n(i): d = f'{S}/klip/{i}'; return len(os.listdir(d)) if os.path.isdir(d) else 0
def moving(q): return q['k'] == 'plate' and clip_n(q.get('klip', q['id'])) > 0
def cam(q, t): # how far in, and the point flown towards
    i = q['i0']; r = SH.SHOTS[i]; lz = dolly(t) - dolly(r['a']+r['bl']*.66) if i else dolly(t); lz = dolly(t)-dolly(q['a']) if q.get('rel') else lz; lo = -.24 if q['k'] == 'film' or moving(q) else -.62; lz = max(lz, lo*1.0) if lz > lo else lo + (lz-lo)*.2
    f1 = q.get('fp', (540, 560)); f0 = SH.SHOTS[i-1].get('fp', (540, 560)) if i else f1; m = float(eio((lz+.12)/.3)); return lz, (f0[0]+(f1[0]-f0[0])*m, f0[1]+(f1[1]-f0[1])*m)
@functools.lru_cache(4)
def bleed_mask(cx, cy):
    n = noise(H//2, W//2, 5, 5, 5); n = (n-n.min())/(n.max()-n.min()); y, x = np.mgrid[0:H//2, 0:W//2].astype(np.float32); r = np.hypot((x*2-cx)/W, (y*2-cy)/H*1.3); m = .42*n + .58*np.clip(r/.95, 0, 1); return (m-m.min())/(m.max()-m.min()) # ink opening outward from the point flown towards
@functools.lru_cache(1)
def wash_maps():
    x = noise(8, W, 6, 9, 6)[3]; e = 1238 + (x-.5)*150; y = np.arange(H)[:, None]; n = noise(H, W, 26, 12, 4)-.5
    a = np.clip((y - e[None] + n*70)/62, 0, 1); a = a*a*(3-2*a); rim = np.exp(-((y - e[None] + n*70 - 20)/13)**2)
    g = noise(H, W, 240, 3, 2)-.5 + .55*(noise(H, W, 9, 4, 4)-.5); return a[..., None].astype(np.float32), rim[..., None].astype(np.float32), g[..., None].astype(np.float32)
WASH = dict(paper=(np.array([205, 224, 237], np.float32), 22), ink=(np.array([27, 23, 21], np.float32), 13))
def wash(im, w, k=.9):
    a, rim, g = wash_maps(); y0 = 1120; (c0, g0), (c1, g1) = WASH['paper'], WASH['ink']; c = c0+(c1-c0)*w; gr = g0+(g1-g0)*w; low = cv2.resize(cv2.GaussianBlur(cv2.resize(im[y0:], (68, 50), interpolation=cv2.INTER_AREA), (0,0), 3), (W, H-y0), interpolation=cv2.INTER_CUBIC)
    col = c + g[y0:]*gr; col = col*k + low*(1-k); im = im.copy(); o = im[y0:]*(1-a[y0:]) + col*a[y0:]; o -= rim[y0:]*(16-11*w); im[y0:] = o; return im
class Parts: # dust, embers, snow, ash, petals, birds...
    def __init__(s, kind, n, seed=1, **k): r = np.random.RandomState(seed); s.k = kind; s.r = r.rand(n, 7); s.o = k
    def draw(s, im, t, a=1):
        r, o = s.r, s.o; vx, vy = o.get('v', (0, -40)); w = o.get('wig', 18); y1 = o.get('y1', 1300); sp = .55+.9*r[:, 2]
        x = (r[:, 0]*(W+200) + vx*sp*t + w*np.sin(t*(.6+r[:, 3]) + r[:, 4]*6.28)*2) % (W+200) - 100; y = (r[:, 1]*(y1+160) + vy*sp*t + w*np.cos(t*(.5+r[:, 4]) + r[:, 3]*6.28)) % (y1+160) - 80
        rad = o.get('r', 3)*(.35+1.3*r[:, 5]**2); m = np.zeros((H//2, W//2), np.uint8); fl = .55+.45*np.sin(t*(2+5*r[:, 6])+r[:, 6]*40)
        for i in range(len(r)):
            c = int(255*(.35+.65*r[i, 6])*(fl[i] if o.get('flick') else 1)); p = (int(x[i]*8), int(y[i]*8))
            if s.k == 'streak': cv2.line(m, p, (int((x[i]-vx*.03)*8), int((y[i]-vy*.03)*8)), c, max(1, int(rad[i]/2)), cv2.LINE_AA, 4)
            else: cv2.circle(m, p, max(8, int(rad[i]*8)), c, -1, cv2.LINE_AA, 4)
        m = cv2.GaussianBlur(m, (0,0), o.get('soft', .8)); g = 0
        if o.get('glow'): g = cv2.resize(cv2.GaussianBlur(cv2.resize(m, (W//8, H//8), interpolation=cv2.INTER_AREA), (0,0), 3), (W, H)).astype(np.float32)/255*o['glow']
        m = cv2.resize(m, (W, H)).astype(np.float32)/255; c = np.array(o.get('col', (255, 255, 255))[::-1], np.float32)
        if o.get('add'): return im + ((m*o.get('a', 1) + g)*a)[..., None]*c
        m = (m*o.get('a', 1)*a)[..., None]; return im*(1-m) + c*m
PW = 1350
@functools.lru_cache(8)
def load(i): return cv2.imread(f'{S}/pp/{i}.png'), np.load(f'{S}/pp/{i}.npy')
@functools.lru_cache(8)
def flowfield(i, spec):
    im, d = load(i); h, w = d.shape; V = np.zeros((h, w, 2), np.float32); y, x = np.mgrid[0:h, 0:w].astype(np.float32); y /= h; x /= w; lo = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32); lum = lo.mean(2)/255; hot = np.clip((lo[..., 2]-lo[..., 0])/120, 0, 1)*np.clip(lum*2.2, 0, 1)
    q = cv2.resize(im, (w*2, h*2), interpolation=cv2.INTER_AREA).astype(np.float32).mean(2); e = np.hypot(cv2.Sobel(q, cv2.CV_32F, 1, 0), cv2.Sobel(q, cv2.CV_32F, 0, 1)); de = np.hypot(cv2.Sobel(d, cv2.CV_32F, 1, 0), cv2.Sobel(d, cv2.CV_32F, 0, 1))
    hold = lambda k: 1-np.clip(cv2.GaussianBlur(cv2.dilate(np.maximum(cv2.resize(np.clip((e-k)/k, 0, 1), (w, h), interpolation=cv2.INTER_AREA)*1.6, np.clip(de*9-.25, 0, 1)), np.ones((9, 9))), (0,0), 4)*1.3, 0, 1) # what has a hard edge stands still
    for s in spec:
        s = dict(s); m = np.ones((h, w), np.float32); y0, y1 = s.get('y', (0, 1)); f = s.get('f', .04); m *= np.clip((y-y0)/f+.5, 0, 1) if y0 > 0 else 1; m *= np.clip((y1-y)/f+.5, 0, 1) if y1 < 1 else 1
        if 'x' in s: m *= np.clip((x-s['x'][0])/f+.5, 0, 1)*np.clip((s['x'][1]-x)/f+.5, 0, 1)
        if 'far' in s: m *= np.clip((s['far']-d)/.12+.5, 0, 1)
        if s.get('hot'): m *= hot
        m = cv2.GaussianBlur(m, (0,0), 3)*(1 if s.get('free') else hold(s.get('edge', 70))); n1 = noise(h, w, s.get('cells', 5), 31, 3); gx = cv2.Sobel(n1, cv2.CV_32F, 1, 0, ksize=5); gy = cv2.Sobel(n1, cv2.CV_32F, 0, 1, ksize=5); q = max(np.abs(gx).max(), np.abs(gy).max()); c = s.get('curl', 0)
        V[..., 0] += m*(s['v'][0] + c*gy/q); V[..., 1] += m*(s['v'][1] - c*gx/q)
    return V
@functools.lru_cache(8)
def stars(i, y1): im, _ = load(i); L = im.max(2).astype(np.float32); t = np.clip(L - cv2.GaussianBlur(L, (0,0), 5) - 26, 0, 120); t[int(y1*im.shape[0]):] = 0; return cv2.GaussianBlur(t, (0,0), 1.2)
gx, gy = np.meshgrid((np.arange(W//4)+.5)*4, (np.arange(H//4)+.5)*4); gx = gx.astype(np.float32); gy = gy.astype(np.float32)
up = lambda m: cv2.resize(m, (W, H), interpolation=cv2.INTER_LINEAR)
def plate(p, t, a, b):
    i = p['id']; im, d = load(i); PH = im.shape[0]; lz, c = cam(p, t); k = 1300/W; ox, oy = p.get('off', (0, 0))
    def uv(l): g = np.exp(-l); return PW/2 + ox + (c[0] + (gx-c[0])*g - W/2)*k, 26 + oy + (c[1] + (gy-c[1])*g)*k
    U, V = uv(lz); sm = lambda A: cv2.remap(A, (U*d.shape[1]/PW).astype(np.float32)-.5, (V*d.shape[0]/PH).astype(np.float32)-.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    D = sm(d); U, V = uv(lz*(1 + p.get('par', .55)*(D-.25))); D = D-.45 # what is near comes faster: true depth
    if p.get('sway'): U = U + p['sway']*np.clip(D+.1, 0, 1)*np.sin(t*1.1 + V*.006)
    fs = p.get('flow'); g = lambda dU, dV, src=im: cv2.remap(src, up((U+dU).astype(np.float32)), up((V+dV).astype(np.float32)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    if fs:
        F = sm(flowfield(i, tuple(tuple(sorted(f.items())) for f in fs))); P = p.get('per', 3.2); q1 = (t/P) % 1; q2 = (q1+.5) % 1; w1 = 1-abs(1-2*q1)
        A = g(-F[..., 0]*(q1-.5)*P, -F[..., 1]*(q1-.5)*P); B = g(-F[..., 0]*(q2-.5)*P, -F[..., 1]*(q2-.5)*P); o = cv2.addWeighted(A, w1, B, 1-w1, 0).astype(np.float32)
    else: o = g(0, 0).astype(np.float32)
    if p.get('stars'): st = g(0, 0, stars(i, p['stars'])); tw = np.sin(t*2.3 + up(cv2.resize(noise(48, 27, 24, 7, 1), (W//4, H//4), interpolation=cv2.INTER_NEAREST))*60); o += (st*(.25+.75*tw))[..., None]
    if p.get('flicker'): hot = np.clip((o[..., 2]-o[..., 0])/150, 0, 1)*np.clip(o.max(2)/200, 0, 1); f = p['flicker']*(np.sin(t*7.1)+.6*np.sin(t*11.7+1)+.5*np.sin(t*17.3+2))/2; o *= (1+hot*f)[..., None]
    return o
@functools.lru_cache(12)
def fsrc(id, n): return cv2.imread(f'{S}/pf/{id}/{n:05d}.jpg')
@functools.lru_cache(4)
def fflow(id, n):
    a, b = (cv2.cvtColor(cv2.resize(fsrc(id, k), None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for k in (n, n+1)); q = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); return q.calc(a, b, None), q.calc(b, a, None)
def film(p, t, a, b): # painted film: any speed, forwards or backwards, with the frames in between calculated
    s, x, z, yb = SH.fstate(p, t); lo, hi, x0 = SH.frange(p); f = np.clip(s*24, lo, hi-1.001); n = int(f); u = f-n; A = fsrc(p['id'], n); K = A.shape[1]/SH.FW; sc = 1250/SH.YB*z; k = K/sc; lz, c = cam(p, t); g = np.exp(-lz)
    U = A.shape[1]/2 + (x - x0)*K + (c[0]+(gx-c[0])*g-W/2)*k*(-1 if p.get('flip') else 1); V = yb*K + (c[1]+(gy-c[1])*g-1250)*k; U = np.abs(U); U = A.shape[1]-1-np.abs(A.shape[1]-1-U); V = np.abs(V)
    if u < .02: return cv2.remap(A, up(U.astype(np.float32)), up(V.astype(np.float32)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    F, G = fflow(p['id'], n); m = lambda Q: cv2.remap(Q, (U/4).astype(np.float32), (V/4).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)*4
    F, G = m(F), m(G); r = lambda I, Q, w: cv2.remap(I, up((U+Q[..., 0]*w).astype(np.float32)), up((V+Q[..., 1]*w).astype(np.float32)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    A2 = r(A, F, -u) ; B2 = r(fsrc(p['id'], n+1), G, -(1-u)); w = u*u*(3-2*u); return A2*(1-w) + B2*w
def clip(p, t, a, b): # a painting that has been set in motion: frames made at 24 per second
    i = p.get('klip', p['id']); n = clip_n(i); f = np.clip((t-a)*24*p.get('fart', min(1, (n-1.01)/((p['end']-a)*24))) + p.get('fra', 0), 0, n-1.001); k = int(f+.02); u = max(0, f-k); A = fsrc2(i, k); h, w = A.shape[:2]; z = w/704/1.58; lz, c = cam(p, t); g = np.exp(-lz); dx, dy = p.get('dx', 0), p.get('dy', 0)
    U = w/2 + (c[0]+(gx-c[0])*g-W/2+dx)*z; V = (c[1]+(gy-c[1])*g+dy)*z; mp = lambda I, U, V: cv2.remap(I, up(U.astype(np.float32))-.5, up(V.astype(np.float32))-.5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    if u < .03: return mp(A, U, V)
    F, G = fflow2(i, k); q = w/F.shape[1]; m = lambda Q: cv2.remap(Q, (U/q).astype(np.float32), (V/q).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)*q
    F, G = m(F), m(G); w1 = u*u*(3-2*u); return mp(A, U-F[..., 0]*u, V-F[..., 1]*u)*(1-w1) + mp(fsrc2(i, k+1), U-G[..., 0]*(1-u), V-G[..., 1]*(1-u))*w1
@functools.lru_cache(12)
def fsrc2(i, k): return cv2.imread(f'{S}/klip/{i}/{k:04d}.jpg')
@functools.lru_cache(4)
def fflow2(i, k):
    a, b = (cv2.cvtColor(cv2.resize(fsrc2(i, j), (352, 416), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for j in (k, k+1)); q = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); return q.calc(a, b, None), q.calc(b, a, None)
def grade(o, g):
    if 'sat' in g: m = o @ np.array([.114, .587, .299], np.float32); o = m[..., None]*(1-g['sat']) + o*g['sat']
    if 'mul' in g: o = o*np.array(g['mul'][::-1], np.float32)
    if 'con' in g: o = (o-118)*g['con'] + 118 + g.get('lift', 0)
    return o
_P = {}
def layer(q, t):
    a, b = q['a'], q['b']; o = clip(q, t, a, b) if moving(q) else plate(q, t, a, b) if q['k'] == 'plate' else film(q, t, a, b)
    if 'grade' in q: o = grade(o, q['grade'])
    for j, s in enumerate(q.get('parts', ())):
        s = dict(s); key = (q['id'], q['a'], j); _P.setdefault(key, Parts(s.pop('kind'), s.pop('n'), 3+j*7, **s)); o = _P[key].draw(o, t, eio(seg(t, a+s.get('on', -9), a+s.get('on', -9)+.8)))
    if q.get('fx'): o = q['fx'](o, t, a, b)
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None]; x = np.linspace(-1, 1, W, dtype=np.float32)[None]; vg = 1 - q.get('vig', .16)*np.clip(x*x*.6 + (np.clip(.28-y, 0, 1)/.28)**2*.8, 0, 1); o = np.clip(o*vg[..., None], 0, 255)
    return o
def compose(t):
    out = None; w = 0.
    for q in SH.SHOTS:
        if not (q['a'] <= t < q['end']): continue
        L = layer(q, t); u = min(1, (t-q['a'])/q['bl']); tw = float(q['tone'] == 'ink')
        if out is None or u >= 1: out = L; w = tw; continue
        w += (tw-w)*float(eio(u*1.3-.1)); m = bleed_mask(*(SH.SHOTS[q['i']-1].get('fp', (540, 560)) if not q.get('join') else q.get('from', (540, 500)))); s = q.get('soft', .12); v = u*(1+2*s)-s; A = np.clip((v-m)/s*.5+.5, 0, 1); A = A*A*(3-2*A); rim = np.exp(-((v-m)/.03)**2)*np.sin(np.pi*u)
        A = cv2.resize(A, (W, H))[..., None]; rim = cv2.resize(rim, (W, H))[..., None]; out = (out*(1-A) + L*A)*(1-q.get('rim', .16)*rim)
    out = wash(out, w)
    n, a, tone = SH.verse_at(t)
    if n is not None and a > 0:
        r = T.verse(out, n, t, a, tone)
        if n: T.tafsir(out, n, a, tone, r)
    if SH.INTRO <= t < SH.OUTRO: T.foot(out, 1, SH.tone_at(t))
    SH.titles(out, t, T, seg, eio)
    return np.clip(out, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    cv2.setNumThreads(1)
    if sys.argv[1] == 'still':
        ts = [float(x) for x in sys.argv[3:]]; R = [cv2.resize(compose(t), (432, 768), interpolation=cv2.INTER_AREA) for t in ts]
        if len(ts) == 1: cv2.imwrite(sys.argv[2], compose(ts[0]), [1, 92])
        else: n = min(6, len(R)); R += [R[0]*0]*(-len(R) % n); cv2.imwrite(sys.argv[2], np.vstack([np.hstack(R[i:i+n]) for i in range(0, len(R), n)]), [1, 88])
    else:
        a, b = int(round(float(sys.argv[3])*FPS)), int(round(float(sys.argv[4])*FPS)); sc = os.environ.get('MAL_SCALE'); p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-'] + (['-vf', f'scale={sc}'] if sc else []) + ['-c:v', 'libx264', '-preset', 'medium' if not sc else 'veryfast', '-crf', '15' if not sc else '22', '-pix_fmt', 'yuv420p', '-threads', '1', sys.argv[2]], stdin=subprocess.PIPE)
        for f in range(a, b): p.stdin.write(compose(f/FPS).tobytes())
        p.stdin.close(); p.wait()
