# fodspor.py IN.jpg OUT.jpg NAME : real human footprints in the sand (heel, arch, ball and five toes, left and right in turn), pressed into the ground, lit by the light of the place, laid out in the perspective of the trail
import sys, cv2, numpy as np
f32 = np.float32; G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
# hor: height of the horizon the trail runs towards; k: width of a foot for each point below it; f: how much the ground is laid down; mid: the middle of the trail (y, x); y0: from here and down; band: half width that is cleaned (at y0, at the bottom); src: where clean ground is fetched; L: where the light comes from (right, away); amb: light in the shadow; step: length of a step in feet
V = {
 'v6a': dict(hor=362, k=.140, f=640, mid=[(455, 304), (500, 303), (560, 296), (620, 288), (700, 283), (800, 290), (900, 293), (1024, 285)], y0=462, band=(24, 112), src=1, L=(.45, .9), amb=.42, step=2.15, el=.42, deep=1.0),
 'v14': dict(hor=470, k=.150, f=600, mid=[(560, 284), (640, 276), (740, 284), (840, 288), (1024, 280)], y0=562, band=(60, 170), src=1, L=(.15, 1), amb=.40, step=2.15, el=.55, deep=.9),
 'v20': dict(hor=560, k=.150, f=560, mid=[(655, 298), (760, 288), (900, 296), (1024, 296)], y0=662, band=(30, 92), src=1, L=(.75, .65), amb=.50, step=2.2, el=.5, deep=.9),
 'v25a': dict(hor=430, k=.135, f=640, mid=[(560, 288), (660, 288), (740, 290), (840, 296), (940, 280), (1024, 262)], y0=640, band=(34, 66), src=None, L=(.5, .85), amb=.40, step=2.05, el=.5, deep=1.0),
 'outro': dict(hor=560, k=.150, f=600, mid=[(730, 288), (800, 284), (900, 290), (1024, 292)], y0=737, band=(40, 74), src=1, L=(.8, .6), amb=.46, step=2.1, el=.5, deep=.9)}
N = 260 # points for each length of a foot
def noise(h, w, s, q): r = np.random.RandomState(q); a = cv2.resize(r.rand(max(2, int(h/s)), max(2, int(w/s))).astype(f32), (w, h), interpolation=cv2.INTER_CUBIC); return a-a.mean()
def foot(q): # the pressure of a right foot; v runs from the heel (-.5) to the tips of the toes (.5), u from the inside to the outside
    v, u = np.mgrid[.9:-.9:-1/N, -.6:.6:1/N].astype(f32); w = .012*np.sin(q*7.1); e = lambda cu, cv, a, b, t=0: np.hypot(((u-cu)*np.cos(t)+(v-cv)*np.sin(t))/a, (-(u-cu)*np.sin(t)+(v-cv)*np.cos(t))/b)
    s = lambda r, p: 1/(1+np.exp((r-1)/p)); heel = s(e(.012, -.365, .098, .128), .07); ball = s(e(-.012+w, .165, .172, .118, -.22), .06); arch = s(e(.060, -.10, .092, .30, .05), .09)*.90
    toes = [(-.118, .372, .056, .078, .10), (-.030, .402, .033, .053, .04), (.036, .383, .029, .047, -.06), (.094, .347, .027, .042, -.14), (.146, .297, .026, .038, -.25)]
    d = np.maximum.reduce([heel, ball*.96, arch]+[s(e(a, b+.012*np.sin(q*3+j*2), c, h, t), .10)*(.98 if j == 0 else .82) for j, (a, b, c, h, t) in enumerate(toes)]); d = G(d.astype(f32), 1.6); wide = G(d, 11); return -d*.070+.020*np.clip(wide-d*.95, 0, 1)+(noise(*d.shape, 5, q)*.004+noise(*d.shape, 2, q+50)*.003)*np.clip(wide*2, 0, 1), np.clip(G(d, 16)*2.6, 0, 1)
def light(h, L, el, amb, deep): # how bright every point is against flat ground
    h = h*deep; L = np.array(L, f32)/np.hypot(*L); gy, gx = np.gradient(h*N); gy = -gy; flat = el/np.sqrt(1+el*el); n = np.sqrt(1+gx*gx+gy*gy); lam = np.clip((el-(gx*L[0]+gy*L[1]))/n/np.sqrt(1+el*el), 0, None)/flat; sh = np.zeros_like(h)
    for t in range(1, 60, 2): m = f32([[1, 0, -t*L[0]], [0, 1, t*L[1]]]); q = cv2.warpAffine(h, m, h.shape[::-1], borderMode=cv2.BORDER_CONSTANT); sh = np.maximum(sh, q-h-t/N*el)
    sh = G(np.clip(sh/.007, 0, 1), 1.2); return np.clip(amb+(1-amb)*lam*(1-sh), .12, 1.75)
def run(a, name):
    p = V[name]; H, W = a.shape[:2]; C = W/576; y_, x_ = np.mgrid[:H, :W].astype(f32)/C; my, mx = zip(*p['mid']); mid = np.interp(y_[:, 0], my, mx).astype(f32)[:, None]; b = np.interp(y_[:, 0], (p['y0'], 1024), p['band'])[:, None]
    zone = np.clip((b-np.abs(x_-mid))/5, 0, 1)*np.clip((y_-p['y0'])/6, 0, 1)
    if p['src']: # clean ground from beside the trail: its light runs evenly from one side to the other, its ripples and grain come from the side named in src
        g = a.astype(f32); lf, rt = np.clip(mid-b, 34, None), np.clip(mid+b, None, 541); strip = lambda x0: cv2.GaussianBlur(np.stack([(cv2.remap(g, ((x0+q)*C).astype(f32), (y_[:, :1]*C), cv2.INTER_LINEAR)) for q in np.linspace(-14, 14, 29)]).mean(0), (1, 0), sigmaX=.1, sigmaY=7*C).reshape(H, 1, 3); e = np.clip((x_-lf)/(rt-lf), 0, 1); e = (e*e*(3-2*e))[..., None]; lo = strip(lf-16)*(1-e)+strip(rt+16)*e
        x0, x1 = (rt+4, np.minimum(rt+104, 574)) if p['src'] > 0 else (np.maximum(lf-104, 2), lf-4); wd = np.maximum(x1-x0, 8); sx = x0+np.abs((x_-x0) % (2*wd)-wd); s = cv2.remap(g, (sx*C).astype(f32), y_*C, cv2.INTER_LINEAR); hp = cv2.remap(g-G(g, 7*C), (sx*C).astype(f32), y_*C, cv2.INTER_LINEAR); clean = lo+hp*(lo.mean(2, keepdims=True)/np.maximum(G(s, 9*C).mean(2, keepdims=True), 4)).clip(.3, 1.6)
    else: # a narrow path: its own colour from strip to strip, with the grain of the soil
        g = a.astype(f32); soft = np.stack([np.median(g[int(max(0, y-14)*C):int((y+14)*C), int(max(0, mx_-24)*C):int((mx_+24)*C)].reshape(-1, 3), 0) for y in range(1024) for mx_ in [np.interp(y, my, mx)]]).astype(f32); soft = cv2.GaussianBlur(soft[:, None], (1, 0), sigmaX=.1, sigmaY=16)[:, 0]; lo = np.stack([np.interp(y_[:, 0], np.arange(1024), soft[:, c]) for c in range(3)], 1)[:, None].astype(f32)*np.ones((1, W, 1), f32); r = np.random.RandomState(4); clean = lo*(1+.16*noise(H, W, 9, 1)+.26*noise(H, W, 3.2, 2)+.30*noise(H, W, 1.5, 3)+.20*noise(H, W, 26, 5))[..., None]
    z = cv2.GaussianBlur(zone.astype(f32), (0, 0), 3*C)[..., None]; o = a*(1-z)+clean*z; mul = np.ones((H, W), f32)
    # the steps: distance Z in lengths of a foot (a foot is 2.6 times as long as it is wide)
    cam = 1/(p['k']*2.6); Z = p['f']/(1030-p['hor'])*cam; j = 0
    while True:
        y = p['hor']+p['f']*cam/Z
        if y < p['y0']+4: break
        side = 1 if j % 2 else -1; h, near = foot(j+1); h, near = (h, near) if side > 0 else (h[:, ::-1].copy(), near[:, ::-1].copy()); turn = side*(.10+.05*np.sin(j*2.3)); X0 = (np.interp(y, my, mx)-288)/((y-p['hor'])/cam)+side*.17
        l = light(h, p['L'], p['el'], p['amb'], p['deep']); l = 1+(l-1)*near; hh, ww = l.shape; q = []
        for (u, v) in ((-.6, .9), (.6, .9), (.6, -.9), (-.6, -.9)): x, zz = u*np.cos(turn)+v*np.sin(turn)+X0, Z+v*np.cos(turn)-u*np.sin(turn); zz = max(zz, .25); s = p['f']/zz; q.append((288*C+x*s*C, (p['hor']+cam*s)*C))
        M = cv2.getPerspectiveTransform(f32([(0, 0), (ww, 0), (ww, hh), (0, hh)]), f32(q)); sc = (y-p['hor'])/cam*C/N; l = G(l, max(.01, .42/max(sc, .05))) if sc < .9 else l; mul *= cv2.warpPerspective(l, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=1); Z += p['step']/2*(1+.04*np.sin(j*1.7)); j += 1
    fade = np.clip((y_-p['y0'])/14, 0, 1); mul = 1+(mul-1)*fade; warm = np.clip(mul[..., None], 0, 1)**f32([.92, 1, 1.05]); hi = np.clip(mul, 1, None)[..., None]; return np.clip(o*warm*(1+(hi-1)*.9), 0, 255).astype(np.uint8)
if __name__ == '__main__': cv2.imwrite(sys.argv[2], run(cv2.imread(sys.argv[1]), sys.argv[3]), [1, 96])
