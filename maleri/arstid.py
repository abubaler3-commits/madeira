# Verse 19, "state after state": one tree through the year, drawn leaf by leaf at every moment of the film.  The painted pictures give the sky, the hill and the bare branches;
# some ten thousand leaves sit on the twigs, open as blossom, turn green, turn gold, and are let go one by one.  arstid.py OUT.jpg u…  (stills)
import os, sys, functools, numpy as np, cv2
f32 = np.float32; W, H = 1080, 1920; S = os.environ['MAL_DATA']; D = os.environ.get('TUR', 'tur2'); T0, SEC = 67.0833, 4.0 # when the stretch begins, and how long it is
ss = lambda x, a, b: (lambda v: v*v*(3-2*v))(np.clip((x-a)/(b-a), 0, 1)); Y, X = np.mgrid[0:H, 0:W].astype(f32); G = np.array([.114, .587, .299], f32); N = 11000; Y0, Y1 = 330, 1530 # the part of the picture where leaves can be
rd = lambda k: cv2.imread(f'{S}/{D}/v19/{k:04d}.jpg'); small = lambda o: cv2.cvtColor(cv2.resize(o, (540, 960), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
def sky(o, tree): # the sky alone, smooth, as it would be behind the tree
    x, y = X[::12, ::12]/W-.5, Y[::12, ::12]/1400-.5; A = np.stack([x**i*y**j for i in range(3) for j in range(6)], -1); q = cv2.GaussianBlur(o, (0, 0), 3)[::12, ::12].astype(f32); w = ((tree[::12, ::12] < .5) & (Y[::12, ::12] < 1370)).astype(f32); C = None
    for _ in range(6): a = (A*w[..., None])[w > 0]; C = np.linalg.lstsq(a, (q*w[..., None])[w > 0], rcond=None)[0]; e = np.abs(q-A@C).max(2); w = w*(e < max(5, np.percentile(e[w > 0], 88)))
    P = (A@C).astype(f32); return np.clip(cv2.resize(P, (W, H), interpolation=cv2.INTER_CUBIC), 0, 255)
def noise(r, s): q = cv2.GaussianBlur(r.randn(H//4, W//4).astype(f32), (0, 0), s/4); return cv2.resize(q/q.std(), (W, H), interpolation=cv2.INTER_CUBIC)
@functools.lru_cache(1)
def plates():
    ref = small(rd(78)); R = []; flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); yy, xx = np.mgrid[100:760:10, 30:520:10]; p = np.stack([xx.ravel(), yy.ravel()], 1).astype(f32)
    for k in (68, 70, 72, 74, 76, 78, 80): # the bare tree without what flies past: the same place in several pictures
        q = flow.calc(ref, small(rd(k)), None); M, _ = cv2.estimateAffinePartial2D(p, p+q[yy.ravel(), xx.ravel()], ransacReprojThreshold=.7); M[:, 2] = M[:, 2]*2+(M[:, 0]+M[:, 1])*.5-.5; R.append(cv2.warpAffine(rd(k), M, (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE))
    R = np.stack(R); win = np.median(R, 0).astype(f32); own = rd(78).astype(f32); odd = (np.abs(own-win).max(2) > 38) & ((own[..., 2]-own[..., 0] > -12) | (own@G > 150)); m = cv2.GaussianBlur(cv2.dilate(odd.astype(f32), np.ones((9, 9))), (0, 0), 2)[..., None]; win = own*(1-m)+win*m
    c = 1476+7*np.sin(X/23)-8*np.exp(-((X-540)/70)**2); near = ss(X, 400, 440)*(1-ss(X, 640, 690)); z = (near > .02)*(Y > 1440); g = 1-cv2.dilate(((win@G < cv2.GaussianBlur(win, (0, 0), 40)@G+6) & (np.abs(X-538) < 90) & (Y > 1380)).astype(f32), np.ones((15, 15))); g[:1488] = 0; g = np.maximum(g, .0); e = [cv2.GaussianBlur(g, (0, 0), k)[..., None] for k in (18, 60)]; F_ = sum(cv2.GaussianBlur(win*g[..., None], (0, 0), k) for k in (18, 60))/(e[0]+e[1]+1e-4)
    m = (ss(Y, c-3, c+7)*near*z)[..., None]; win = win*(1-m)+(F_*(.93+.07*ss(Y, c, c+60))[..., None])*m # the snow lies over the foot of the tree
    tree = np.zeros((H, W), f32); cv2.ellipse(tree, (530, 820), (520, 500), 0, 0, 360, 1, -1); cv2.rectangle(tree, (440, 900), (640, 1500), 1, -1); sw = sky(win, tree); br = np.clip((1-(win@G)/(sw@G+1)-.16)/.42, 0, 1); br[1330:] = 0; br[:340] = 0
    trunk = (1-ss(np.abs(X-538), 52, 80))*ss(Y, 1130, 1190); hill = ss(Y, 1376, 1398); P = []
    for k in (1, 28, 50): o = rd(k).astype(f32); s = sky(o, tree); a = np.maximum(trunk, hill)[..., None]; P.append(s*(1-a)+o*a)
    return P, win, br*(1-trunk*ss(Y, 1190, 1260))
PAL = [np.array(p, f32) for p in ([(252, 232, 232), (250, 214, 220), (244, 190, 202), (255, 244, 238), (226, 138, 160)], [(112, 156, 58), (84, 132, 48), (142, 178, 74), (66, 108, 44), (164, 190, 92)], [(238, 146, 38), (222, 104, 28), (246, 184, 70), (188, 68, 28), (232, 124, 34)])]
@functools.lru_cache(1)
def leaves():
    P, win, br = plates(); r = np.random.RandomState(19); thin = br*(cv2.GaussianBlur(br, (0, 0), 7) < .62); d = cv2.GaussianBlur(thin, (0, 0), 16); w = np.where(thin > .4, 1/(d+.02), 0)*(Y > 372)*(Y < 1262); w = w*ss(1.02-np.hypot((X-535)/560, (Y-810)/520), 0, .08); c = np.cumsum(w.ravel()); i = np.searchsorted(c, r.rand(N)*c[-1])
    y, x = np.unravel_index(i, (H, W)); x = x+r.normal(0, 8, N); y = y+r.normal(0, 7, N); z = r.rand(N); n1, n2 = noise(r, 20), noise(r, 52); at = lambda q, dy=0: q[np.clip(y+dy, 0, H-1).astype(int), np.clip(x, 0, W-1).astype(int)]
    lit = .80+.13*at(n1)+.10*at(n2)+.17*(at(n1, -9)-at(n1, 9))+.16*(x-535)/450-.14*(y-800)/450+r.normal(0, .07, N); lit = np.clip(lit, .30, 1.28)*np.where(z < .34, .56, .86+.2*z); col = []
    for p in PAL: k = r.choice(5, N, p=(.3, .28, .2, .14, .08)); col.append(p[k][:, ::-1]*(1+r.normal(0, .06, (N, 1)))+r.normal(0, 5, (N, 3)))
    wave = np.clip(.5-.42*(x-535)/480+.30*(y-800)/450+.16*at(n2)+r.normal(0, .06, N), 0, 1); o = np.argsort(z); q = lambda v: v[o]; return dict(x=q(x), y=q(y), z=q(z), lit=q(lit), col=[q(c) for c in col], wave=q(wave), r=q(r.uniform(5.6, 9.4, N)), a=q(r.rand(N)*6.283), ph=q(r.rand(N)*6.283), v=q(r.rand(N)), let=q(np.clip(.25*wave+.75*r.beta(1.5, 1.7, N), 0, 1)))
def sway(x, y, t): h = np.clip((1300-y)/900, 0, 1)**1.4; return h*(6.5*np.sin(1.75*t+x/330)+2.6*np.sin(3.9*t+y/95+x/210)), h*2.2*np.sin(2.9*t+x/120)
SH = np.array([(-1, 0), (-.55, .62), (.1, .82), (.62, .48), (1, 0)], f32) # half a leaf; the other half is its mirror
def picture(u, t=None):
    t = T0+u*SEC if t is None else t; P, win, br = plates(); L = leaves(); g, a, w = float(ss(u, .10, .32)), float(ss(u, .34, .56)), float(ss(u, .58, .79)); bg = P[0]*(1-g)+P[1]*g; bg = bg*(1-a)+P[2]*a
    dx, dy = sway(X[Y0:Y1], Y[Y0:Y1], t); mx, my = X[Y0:Y1]-dx, Y[Y0:Y1]-dy; b = cv2.remap(br, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); o = bg*(1-w)+win*w; wi = cv2.remap(win, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); up = lambda q: cv2.resize(q, (2*W, 2*(Y1-Y0)), interpolation=cv2.INTER_CUBIC)
    C = np.clip(up(bg[Y0:Y1]*(1-w)+wi*w), 0, 255).astype(np.uint8).copy(); s1 = ss((u-.09-.15*L['wave'])/.09, 0, 1)[:, None]; s2 = ss((u-.33-.15*L['wave'])/.09, 0, 1)[:, None]; col = L['col'][0]*(1-s1)+L['col'][1]*s1; col = (col*(1-s2)+L['col'][2]*s2)*L['lit'][:, None]*(1-.12*w)
    s1, s2 = s1[:, 0], s2[:, 0]; tau = np.maximum(0, u-(.535+.185*L['let']))*SEC; fall = tau > 0; dxl, dyl = sway(L['x'], L['y'], t); vt = 860+420*L['v']; drop = np.where(tau < .5, vt*tau*tau, vt*(tau-.25)); x = L['x']+dxl+(120+190*L['v'])*tau*np.minimum(1, tau*2)*1.3+26*np.sin(5*tau+L['ph'])*np.minimum(1, tau*3); y = L['y']+dyl+drop
    size = L['r']*(1+.18*s1)*(1-.30*np.sin(np.pi*s1))*(1-.12*np.sin(np.pi*s2)); asp = (.86*(1-s1)+.50*s1)*np.where(fall, .35+.65*np.abs(np.cos(7*tau+L['ph'])), .84+.16*np.sin(2.6*t+L['ph']*3)); th = L['a']+.22*np.sin(2.2*t+L['ph'])+np.where(fall, (3+5*L['v'])*tau, 0); size = size*np.clip((1500-y)/90, 0, 1)
    c, s = np.cos(th), np.sin(th); q = lambda sg: np.stack([x[:, None]+size[:, None]*(SH[:, 0]*c[:, None]-sg*SH[:, 1]*asp[:, None]*s[:, None]), y[:, None]-Y0+size[:, None]*(SH[:, 0]*s[:, None]+sg*SH[:, 1]*asp[:, None]*c[:, None])], -1); A, B = (np.int32(np.rint(q(sg)*2*8)) for sg in (1, -1)); c1, c2 = np.clip(col*1.07, 0, 255).tolist(), np.clip(col*.90, 0, 255).tolist(); n = int(np.searchsorted(L['z'], .34)); ok = (size > .8) & (x > -20) & (x < W+20)
    def draw(i0, i1):
        for i in range(i0, i1):
            if ok[i]: cv2.fillPoly(C, [A[i]], c1[i], cv2.LINE_AA, 3); cv2.fillPoly(C, [B[i]], c2[i], cv2.LINE_AA, 3)
    draw(0, n); k = up(b)[..., None]*(1-w); C[:] = np.clip(C*(1-k)+np.array((26, 30, 42), f32)*k, 0, 255); draw(n, N)
    m = (ss(Y, Y0, Y0+30)*(1-ss(Y, Y1-30, Y1)))[Y0:Y1, :, None]; o[Y0:Y1] = o[Y0:Y1]*(1-m)+cv2.resize(C, (W, Y1-Y0), interpolation=cv2.INTER_AREA).astype(f32)*m
    z = 1+.075*u; return cv2.warpAffine(o, np.float32([[z, 0, 540*(1-z)], [0, z, 1180*(1-z)+48]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
place = lambda x, y, u: (540+(x-540)*(1+.075*u), 1228+(y-1180)*(1+.075*u)) # where a point of the tree stands in the picture
if __name__ == '__main__': import time; q = time.time(); R = [picture(float(u)) for u in sys.argv[2:]]; print('s each', (time.time()-q)/len(R)); cv2.imwrite(sys.argv[1], np.clip(np.hstack(R), 0, 255).astype(np.uint8), [1, 92])
