# The finished film, full screen: the stretches of the journey laid end to end, the verse and Ibn Kathir over a soft dark ground.  tur.py still OUT.jpg t... | part OUT.mp4 from to
import sys, os, subprocess, functools, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import text as T, rejse as RJ, layout as Y0, stoev as A0, arstid as TREE
GLAS = os.environ.get('VERDEN') in ('glas', 'spor') # the Danish films: other pictures, other words, the same recitation
if GLAS: import importlib, dansk as DK; RJ = importlib.import_module(os.environ['VERDEN']); A0.AIR = RJ.AIR
S = os.environ['MAL_DATA']; W, H, FPS, DUR = 1080, 1920, int(os.environ.get('FPS', 60)), 104.04; T.VY = 1232
eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1)
DIR = os.environ.get('TUR', 'tur2'); GANG = json.load(open(os.environ['GANG'])) if os.environ.get('GANG') else {} # an even pace through each stretch (jaevn.py gang)
if os.environ.get('RIFE'): from mellem import mellem
else: mellem = None
G = [(r[0], round(r[1]*6)/6, round(r[2]*6)/6) for r in RJ.R] # joints lie on whole groups of four frames, so every frame is shown as it was made
@functools.lru_cache(64)
def count(i): d = f'{S}/{DIR}/{i}'; return len(os.listdir(d)) if os.path.isdir(d) else 0
@functools.lru_cache(16)
def src(i, k): return cv2.imread(f'{S}/{DIR}/{i}/{k:04d}.jpg')
@functools.lru_cache(4)
def flow(i, k):
    a, b = (cv2.cvtColor(cv2.resize(src(i, j), (288, 512), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for j in (k, k+1)); q = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); return q.calc(a, b, None), q.calc(b, a, None)
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
def frame(i, f):
    n = count(i); f = float(np.clip(f, 0, n-1)); k = int(f+1e-3); u = f-k
    if u < .02 or k+1 >= n: return src(i, k).astype(np.float32)
    if mellem: o = mellem((i, k), src(i, k), src(i, k+1), u); return o+(o-cv2.GaussianBlur(o, (0, 0), 1.6))*(.44*u*(1-u)) # a made-up picture is a little softer than the two beside it
    F, B = (cv2.resize(q, (W, H), interpolation=cv2.INTER_LINEAR)*(W/288) for q in flow(i, k)); g = lambda I, Q, w: cv2.remap(I, X+Q[..., 0]*w, Y+Q[..., 1]*w, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    w = u*u*(3-2*u); return g(src(i, k), F, -u)*(1-w) + g(src(i, k+1), B, -(1-u))*w
LAP = getattr(RJ, 'LAP', 1/4) # seconds that two stretches share, before and after the joint, when the camera flies through an opening
def ends(j): i, a, b = G[j]; return a - (LAP if j and RJ.PORT.get(G[j-1][0]) else 0), b + (LAP if RJ.PORT.get(i) else 0)
def far(i, t):
    j = next(k for k, g in enumerate(G) if g[0] == i); a, b = ends(j); u = (t-a)/(b-a); c = GANG.get(i) if i != 'v19' or GLAS else None; return u if c is None else float(np.interp(u, c, np.linspace(0, 1, len(c))))
@functools.lru_cache(4)
def step(j): # what differs in light and colour where one stretch goes on in the next
    if not count(G[j-1][0]): return np.zeros((H, W, 3), np.float32) # a test of one part of the film
    d = lambda i, k: cv2.resize(src(i, k), (270, 480), interpolation=cv2.INTER_AREA).astype(np.float32); p = G[j-1][0]; return cv2.resize(d(p, count(p)-1)-d(G[j][0], 0), (W, H), interpolation=cv2.INTER_CUBIC) # what differs in light and colour where one stretch goes on in the next
def at(j, t):
    i, a, b = G[j]; u = far(i, t); o = TREE.picture(u, t) if i == 'v19' and not GLAS else frame(i, u*(count(i)-1)); w = 1. # verse 19 is drawn anew at every moment
    if j and not RJ.PORT.get(G[j-1][0]):
        w = float(np.clip((t-a)/.5, 0, 1))
        if t < a+.6: o = o+step(j)*(1-float(eio((t-a)/.6)))
    if j+1 < len(G) and not RJ.PORT.get(i): w = min(w, float(np.clip((b-t)/.5, 0, 1)))
    return A0.air(o, i, t, u, w)
def zoom(o, x, y, z): return o if abs(z-1) < 1e-3 else cv2.warpAffine(o, np.float32([[z, 0, x*(1-z)], [0, z, y*(1-z)]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def rush(o, x, y, l, v): # the same zoom with the blur of its own speed: this also softens what lies outside the picture while it is still small
    if v < .012: return zoom(o, x, y, np.exp(l))
    n = int(np.clip(np.ceil(np.log2(v*700)), 2, 6)); o = (zoom(o, x, y, np.exp(l-v/4)) + zoom(o, x, y, np.exp(l+v/4)))/2 # each round doubles the number of copies: 2^n of them, too close to tell apart
    for k in range(1, n): d = v/4/2**k; o = (zoom(o, x, y, np.exp(-d)) + zoom(o, x, y, np.exp(d)))/2
    return o
def nz(seed, c): r = np.random.RandomState(seed); return sum(cv2.resize(r.rand(int(c*2**k*1.78)+3, c*2**k+3).astype(np.float32), (W//4, H//4), interpolation=cv2.INTER_CUBIC)*.5**k for k in range(4))/1.875-.5
NZ = nz(8, 4)
RAD = {}
def dive(A, B, u, p): # into the light of one thing, and drawn back out of the next one
    x, y = p['x']*W, p['y']*H; x2, y2 = p.get('til', (.5, .36)); x2, y2 = x2*W, y2*H; A = rush(A, x, y, 1.25*u**2, 2.5*u*.085); C = rush(B, x2, y2, .62*(1-u)**2, 1.24*(1-u)*.11); m = float(eio(seg(u, .40, .78))); o = A*(1-m)+C*m; k = float(np.sin(np.pi*np.clip((u-.12)/.80, 0, 1)))**1.6
    if (x, y) not in RAD: RAD.clear(); d = np.hypot((X-x)/W, (Y-y)/W); th = np.arctan2(Y-y, X-x); q = np.random.RandomState(int(x*7+y)).rand(720).astype(np.float32)**5; q = cv2.GaussianBlur(np.tile(q, 3)[None], (0, 0), 1.1)[0][720:1440]; RAD[x, y] = np.exp(-(d/.30)**2)[..., None], np.exp(-(d/.75)**2)[..., None], (np.interp((th/np.pi+1)*360, np.arange(720), q)*np.clip(d*2.2-.1, 0, 1)*np.exp(-d*1.1))[..., None].astype(np.float32)
    a, b, s = RAD[x, y]; g = np.array(p.get('farve', (96, 158, 246)), np.float32); w = p.get('lys', 1.); return o+(a*.62+b*.26+s*1.5)*g*k*w*(1-np.clip(o, 0, 255)/330)
def portal(A, Bm, u, p): # fly into a point of one place and come out in the next: both keep moving forward, so the flight never stops
    if p.get('fra') == 'glas': return dive(A, Bm, u, p)
    x, y = p['x']*W, p['y']*H; e = float(eio(u)); i, w = p.get('ind', 1.5), p.get('ud', .9)*.62; A = rush(A, x, y, i*u**1.7, i*1.7*u**.7*.055); C = rush(Bm, x, y, -w*(1-u)**1.6, w*1.6*(1-u)**.6*.15)
    if p.get('fra') == 'lys': # into the light and out of it: the whole of the new place comes forward at once, never a shape in the middle
        m = float(eio(seg(u, .38, .92))); k = .80*np.sin(np.pi*u)**1.3; o = A*(1-m)+C*m; return o+(np.array([196, 232, 252], np.float32)*(1-.10*np.abs(Y/H-.42)[..., None])-o)*k
    if p.get('fra') == 'venstre': d = X[::4, ::4]/W + NZ*.55; v = -.35+1.75*e # the dark comes from behind, from the left
    else: d = np.hypot((X[::4, ::4]-x)/W, (Y[::4, ::4]-y)/H*1.35)*(1+NZ*.42); v = None
    s = p.get('s', .32)*1.75; v = -s*.5+(float(d.max())+s)*u**p.get('e', 1.0) if v is None else v # the opening takes the whole time it has: no sudden change
    m = np.clip((v-d)/s+.5, 0, 1); m = m*m*(3-2*m); r = np.exp(-((v-d)/(s*.55))**2)*np.sin(np.pi*min(1, u*1.05)); m, r = (cv2.resize(q, (W, H), interpolation=cv2.INTER_LINEAR)[..., None] for q in (m, r)); o = A*(1-m) + C*m; g = p.get('glød', 60)
    return o + r*np.array(p.get('farve', (120, 190, 255)), np.float32)/255*g if g > 0 else o*(1+r*g/100)
def picture(t):
    j = next((k for k, g in enumerate(G) if t < g[2]-1e-6), len(G)-1); i, a, b = G[j]
    if j and RJ.PORT.get(G[j-1][0]) and t < a+LAP: return portal(at(j-1, t), at(j, t), (t-a+LAP)/(2*LAP), RJ.PORT[G[j-1][0]])
    if RJ.PORT.get(i) and t > b-LAP and j+1 < len(G): return portal(at(j, t), at(j+1, t), (t-b+LAP)/(2*LAP), RJ.PORT[i])
    return at(j, t)
_y = np.linspace(0, 1, H, dtype=np.float32)[:, None]; _x = np.linspace(-1, 1, W, dtype=np.float32)[None]
SCRIM = np.clip((_y-.535)/.13, 0, 1); SCRIM = SCRIM*SCRIM*(3-2*SCRIM)*(1-.42*np.clip((_y-.86)/.14, 0, 1)) # dark behind the text, and the ground of the place comes back below it
VIG = 1-.20*np.clip(_x*_x*.7 + (np.clip(.2-_y, 0, 1)/.2)**2*.6, 0, 1)
r = np.random.RandomState(4); GR = [cv2.GaussianBlur(r.randn(H//2, W//2).astype(np.float32), (0,0), .7) for _ in range(6)]
def swap(i): return min(T.LINES[i]['start']-.06, max(T.LINES[i-1]['end']+.06, T.LINES[i]['start']-.30)) if i else 3.42 # when the next verse takes the place of the last: not before its last word is said
def verse_at(t):
    n = len(T.LINES)
    for i in range(n):
        a, b = swap(i), swap(i+1) if i+1 < n else 95.75
        if a <= t < b: return i, float(min(1, (t-a)/.14, (b-t)/.12))
    return None, 0
_s = np.clip((_y-.41)/.22, 0, 1); _e = np.clip((_y-.76)/.24, 0, 1); SG = (_s**3*(_s*(6*_s-15)+10)*(1-.55*_e*_e*(3-2*_e)))[..., None] # no edge anywhere
def compose_glas(t): # quiet: only the picture, a soft darkness under the words, and the words
    o = picture(t); lo = cv2.resize(cv2.GaussianBlur(cv2.resize(o, (54, 96), interpolation=cv2.INTER_AREA), (0,0), 2.4), (W, H), interpolation=cv2.INTER_CUBIC); o = o*VIG[..., None]; o += np.clip(lo-60, 0, 255)*.16
    a = float(eio(seg(t, .1, .7))); g = SG*(.62+.27*np.clip((lo.mean(2, keepdims=True)-60)/90, 0, 1))*a; o = o*(1-g)+(lo*.17+np.array([15, 11, 7], np.float32))*g; # where the picture is bright the ground under the words is darker
    o += cv2.resize(GR[int(t*30) % 6], (W, H))[..., None]*1.8; DK.words(o, t); o *= float(eio(seg(t, -.1, .5))*(1-.97*eio(seg(t, 103.5, 104.0)))); return np.clip(np.rint(o), 0, 255).astype(np.uint8)
def compose(t):
    if GLAS: return compose_glas(t)
    o = picture(t); lo = cv2.resize(cv2.GaussianBlur(cv2.resize(o, (54, 96), interpolation=cv2.INTER_AREA), (0,0), 2.4), (W, H), interpolation=cv2.INTER_CUBIC)
    o = o*VIG[..., None]; o += np.clip(lo-120, 0, 255)*.10 # light spills a little, as in a lens
    txt = float(eio(seg(t, 3.4, 3.8))*(1-eio(seg(t, 95.5, 96.0)))); end = float(eio(seg(t, 95.9, 96.5))); s = (SCRIM*(.86*txt + .74*end + .35*(1-txt-end if txt+end < 1 else 0)))[..., None]; o = o*(1-s) + (lo*.16 + np.array([16, 12, 10], np.float32))*s
    g = GR[int(t*30) % 6]; o += cv2.resize(g, (W, H))[..., None]*2.4
    Y0.header(o, t, txt)
    if 6 < t < 95.8: Y0.labels(o, t, far)
    n, a = verse_at(t)
    if n is not None and a > 0:
        q = T.verse(o, n, t, a, 'ink')
        if n: Y0.tafsir(o, n, t, a, q)
    if txt > 0: Y0.foot(o, txt)
    if t < 3.6: Y0.intro(o, t)
    if t > 96: Y0.outro(o, t)
    o *= float(eio(seg(t, -.1, .35))*(1-.96*eio(seg(t, 103.55, 104.0)))); return np.clip(np.rint(o), 0, 255).astype(np.uint8)
if __name__ == '__main__':
    cv2.setNumThreads(1)
    if sys.argv[1] == 'still':
        ts = [float(x) for x in sys.argv[3:]]
        if len(ts) == 1: cv2.imwrite(sys.argv[2], compose(ts[0]), [1, 92])
        else: R = [cv2.resize(compose(t), (324, 576), interpolation=cv2.INTER_AREA) for t in ts]; n = min(8, len(R)); R += [R[0]*0]*(-len(R) % n); cv2.imwrite(sys.argv[2], np.vstack([np.hstack(R[i:i+n]) for i in range(0, len(R), n)]), [1, 88])
    else:
        a, b = (int(round(float(x)*FPS)) for x in sys.argv[3:5]); p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-threads', '1', sys.argv[2]], stdin=subprocess.PIPE)
        for f in range(a, b): p.stdin.write(compose(f/FPS).tobytes())
        p.stdin.close(); p.wait()
