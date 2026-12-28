# What every verse does in the glass world. Each function gives: picture, nearness, camera place (right, up, forward), (yaw, pitch, roll), what lies over it.
import __main__, numpy as np, cv2
Q = __main__ if hasattr(__main__, 'scene') else __import__('glasguide')
f32, W, H, X, Y = np.float32, Q.W, Q.H, Q.X, Q.Y; ease, seg, G, img, raw, ns, rm, warm, cold, current, away, shine, sparks, back, scene = (getattr(Q, n) for n in 'ease seg G img raw ns rm warm cold current away shine sparks back scene'.split())
R = lambda s: np.random.RandomState(s); path = lambda P: np.interp(np.arange(H), [p[1] for p in P], [p[0] for p in P]).astype(f32)[:, None] # x of a line that runs downwards, for every row
def adv(I, vx, vy, k, T=28, m=None): # the texture streams along (vx, vy) pixels per frame; begins exactly in the picture
    a, b = (k+T/2) % T, k % T; w = 1-abs(2*a/T-1); o = rm(I, vx*(a-T/2), vy*(a-T/2))*w + rm(I, vx*(b-T/2), vy*(b-T/2))*(1-w); return o if m is None else I*(1-m[..., None]) + o*m[..., None]
def soft(x0, x1, y0, y1, s=18): m = np.zeros((H, W), f32); m[max(0, int(y0)):int(y1), max(0, int(x0)):int(x1)] = 1; return G(m, s)
def ball(x, y, r, s=10): return G((np.hypot(X-x, Y-y) < r).astype(f32), s)
def puff(o, k, L): # smoke: (x, y, born, vx, vy, size, growth, life, colour, thickness)
    for n, (x, y, b, vx, vy, s, gr, life, c, a) in enumerate(L):
        t = k-b
        if not 0 < t < life: continue
        u = t/life; cx, cy, r = x+vx*t*(1-.3*u), y+vy*t*(1-.4*u), s+gr*t**.85; d = np.hypot(X-cx, Y-cy)/r; z = ns((X-cx)*2.2/r*110+n*91, (Y-cy)*2.2/r*110+n*57-t*3); m = (np.clip((1-d)*1.5-.75*(1-z), 0, 1)*a*min(1, t/4)*(1-u)**.8)[..., None]; o = o*(1-m)+f32(c)*(.55+.7*z)[..., None]*m
    return o
def turn(I, x, y, a, z=1.): return cv2.warpAffine(I, cv2.getRotationMatrix2D((x, y), a, z), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
flat = lambda i, k=.5: raw(i)*k
import functools
@functools.lru_cache(None)
def lift(i, what, r=9): # a thing cut free: its mask, and the picture as it is behind it
    a = img(i); m = np.zeros((H, W), np.uint8); f = what(i) if callable(what) else what; m[f] = 255; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); d = cv2.dilate(m, np.ones((r*2+1, r*2+1), np.uint8)); b = a*(d == 0)[..., None]; w = (d == 0).astype(f32); o = a.copy()
    for z in (6, 14, 34, 80): q = G(w, z); o = np.where((d > 0)[..., None] & (q > .02)[..., None], G(b, z)/np.maximum(q, 1e-3)[..., None], o) # the wider the hole, the softer what is put in it
    e = G((d > 0).astype(f32), 3)[..., None]; return G(m.astype(f32)/255, 1.2), a*(1-e)+o*e
butterfly = lambda i: (raw(i) > BF) & (X < 460) & (Y < 690)
key = lambda i: (warm(img(i)) > .35) & (X > 368) & (X < 486) & (Y > 345) & (Y < 705)
@functools.lru_cache(None)
def crack(i, P, b=46): # where the glowing crack really runs, row by row
    c = path(P)[:, 0]; w = G(warm(img(i)), 1); x = np.array([np.argmax(np.where(np.abs(X[0]-c[y]) < b, w[y], -1)) if y < P[-2][1] else c[y] for y in range(H)], f32); return cv2.GaussianBlur(cv2.medianBlur(x[:, None], 5), (1, 9), 0, sigmaY=1.6).astype(f32)
BF = .30
@scene('intro')
def _(i, u, k, n): # the heaven whole: its stars come out from the horizon upwards
    a = img(i); d = np.clip((H*.75-Y)/(H*.75), 0, 1)+(ns(X*2, Y*2)-.5)*.3; m = np.clip((-.1+1.6*ease(seg(u, 0, .75))-d)/.25, 0, 1)[..., None]; return a*(.30+.70*m), flat(i), (.12*np.sin(u*1.8-.8), .10-.12*u, .02+.20*u), (0, 0, .03*np.sin(u*2-1)), lambda o: sparks(o, k, 30, 3, lambda q: (q[0]*W, H*(.15+.6*q[1])), lambda q: (.4*(q[2]-.5), -.5-.5*q[3]), 34, 1.1, .8)
@scene('v1')
def _(i, u, k, n): # the crack runs down from the top, and the two halves of the heaven are pushed apart
    a = img(i); c = crack(i, ((290, 0), (290, 130), (285, 250), (302, 290), (264, 360), (298, 500), (288, 570), (292, 660), (292, 1024))); top = np.clip((290-Y)/60, 0, 1); c = c*(1-top)+path([(290, 0), (285, 250), (302, 290), (300, 1024)])*top; w = ease(seg(u, .10, .95))*74*np.clip((660-Y)/660, 0, 1)**1.35; s = X-c; h = 4+34*top; f = np.where(np.abs(s) < h+w, s*h/(h+w), s-np.sign(s)*w*np.exp(-(np.abs(s)-h-w)/420)); t = ease(np.clip((Y-262)/36, 0, 1)); g = w+ns(X*0+20, Y*2.2)*7*np.clip(w/12, 0, 1)-2; f = f*(1-t)+t*np.sign(s)*np.maximum(np.abs(s)-g*np.exp(-np.maximum(np.abs(s)-g, 0)/420), 0); o = cv2.remap(a, (c+f).astype(f32), Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    o = current(o, np.clip(Y/H*1.35, 0, 1), -.05+1.4*ease(seg(u, -.05, .5)), 1.1, .10, 1.2); m = (np.clip((g-np.abs(s))/3, 0, 1)*t)[..., None]; q = ns(X*1.1+k*.5, Y*1.1-k*1.4)[..., None]; o = o*(1-m)+m*(f32([9, 10, 16])+np.clip(q-.46, 0, 1)*f32([34, 66, 170])*.6+np.exp(-np.clip(g-np.abs(s), 0, None)/5)[..., None]*f32([40, 92, 200])*.55); return o, raw(i)*.6, (.05*np.sin(u*2-1), -.06+.10*u, .30*(1-ease(seg(u, -.1, .5)))+.12*u), (0, .02*u, .035*np.sin(u*2.4-1.1)), lambda o: sparks(o, k, 46, 4, lambda q: (290+70*(q[0]-.5), 620*q[1]), lambda q: (5*(q[2]-.5), -1+4*(q[3]-.5)), 24, 1.6)
@scene('v2')
def _(i, u, k, n): # rings run out through the layers, and the shells glide open
    a = img(i); s = np.sign(X-W/2); z = 1-.17*(1-ease(seg(u, .0, .95))); d = np.abs(X-W/2); o = cv2.remap(a, (W/2+s*(W/2-(W/2-d)*z)).astype(f32), Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); d = d/(W/2); m = warm(o)[..., None]; w = .55+.85*np.clip(np.sin(d*20-k*.55), 0, 1)**2; o = o*(1-m)+o*m*w[..., None]; return o, raw(i)*.6, (.04*np.sin(u*2), 0, .02+.34*u), (0, 0, .03*np.sin(u*2-1)), lambda o: sparks(o, k, 40, 5, lambda q: (W*(.38+.24*q[0]), H*.75*q[1]), lambda q: ((q[2]-.5)*2, (q[3]-.5)*2), 24, 1.1, .8, (235, 225, 215))
@scene('v3')
def _(i, u, k, n): # the mountains sink, the land is drawn out flat and long
    a = img(i); h = 430; z = 1.55-1.10*ease(seg(u, 0, .95)); v = np.clip(h-Y, 0, None); p = 200.; q = np.where(v < p*z, v/z, p+(v-p*z)*(h-p)/(h-p*z)); y = np.where(Y < h, h-q, Y); o = cv2.remap(a, X, y.astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); o = current(o, np.clip((H-Y)/(H-h), 0, 1), .2+1.1*ease(seg(u, -.05, .75))); return o, np.clip((Y-384)/(H-384), 0, 1)**1.2*.85, (0, .04*u, .10+.40*u), (0, 0, 0), lambda o: sparks(o, k, 26, 6, lambda q: (W*q[0], H*(.3+.5*q[1])), lambda q: ((q[2]-.5)*3, 1.5), 22, 1.2)
@scene('v4')
def _(i, u, k, n): # one hollow after another throws out what it holds
    a = img(i); d = np.clip(away(.5, .05, .4, 1), 0, 1); o = current(a, 1-d, -.1+1.5*ease(seg(u, -.05, .6)), 1.0, .12, 1.4); m = np.clip((760-Y)/500, 0, 1)*.0+warm(a); o = adv(o, 0, -5.5, k, 20, np.clip(m*1.2, 0, 1)); sh = 2.2*np.sin(k*1.9)*(1-u); return o, raw(i)*.65, (.05*np.sin(u*2)+sh/W, .10-.16*u, .06+.22*u), (0, .05-.07*u, .02), lambda o: sparks(o, k, 120, 7, lambda q: (W*(.08+.84*q[0]), H*(.30+.42*q[1])), lambda q: ((q[2]-.5)*3.5, -7-9*q[3]), 26, 2.0, 1.1)
@scene('v5')
def _(i, u, k, n): # row after row bows
    a = img(i); h = np.clip((H*.95-Y)/(H*.8), 0, 1); w = 1-ease(np.clip((u*1.7-X/W*.55-.02), 0, 1)); o = rm(a, -150*w*h**1.6+5*h*np.sin(k*.25+X*.01), -46*w*h**1.3); o = current(o, X/W*.8+.1, -.1+1.35*ease(seg(u, -.05, .75))); return o, raw(i)*.6, (-.03+.06*u, .02, .16+.14*u), (.02*u, 0, 0), lambda o: sparks(o, k, 34, 8, lambda q: (W*q[0], H*(.2+.6*q[1])), lambda q: (2.5+3*q[2], .5), 24, 1.2)
@scene('v6a')
def _(i, u, k, n): # the ember climbs, step by step, and leaves its light behind
    a = img(i); P = ([(870/1.0, 1020), (858, 822), (858, 745), (870, 525), (868, 375), (868, 215)]); y = 1000-790*ease(u*.96+.02)**.9; yy = np.clip((H-Y)/(H-210), 0, 1); v = (H-y)/(H-210); o = current(a, yy, v-.02, 1.0, .06, .6); x = float(np.interp(y, [215, 525, 745, 822, 1020], [290, 290, 282, 284, 288])); r = 10+34*np.clip((y-200)/800, 0, 1)
    b = .55+.45*abs(np.cos(k*.55)); o = shine(shine(o, x, y, r, 1.15), x, y, r*3.2, .42*b); return o, raw(i)*.8, (0, -.05+.13*u, .04+.62*u), (0, .03*u, .02*np.sin(u*3)), lambda o: sparks(o, k, 30, 9, lambda q: (W*(.3+.4*q[0]), H*(.2+.6*q[1])), lambda q: ((q[2]-.5)*2, -1.2), 24, 1.3)
@scene('v6b')
def _(i, u, k, n): # up the trunk to where it divides: one half flowers, the other smokes
    a = img(i); d = np.clip((H*.92-Y)/(H*.9), 0, 1); o = current(a, d, -.1+1.45*ease(seg(u, -.05, .8)), 1.05); sw = 4*np.sin(k*.12+Y*.01)*np.clip((640-Y)/640, 0, 1); o = rm(o, sw, 0*X); o = puff(o, k, [(W*(.10+.28*r[0]), H*(.12+.30*r[1]), int(r[2]*n)-14, 1.0*(r[3]-.6), -3.0, 26, 4, 34, (70, 66, 62), .55) for r in R(3).rand(9, 4)]); return o, raw(i)*.6, (-.08+.22*u, .02, back(u, .30, .14)), (.05*u, 0, 0), lambda o: sparks(o, k, 34, 10, lambda q: (W*(.55+.4*q[0]), H*(.1+.45*q[1])), lambda q: (1.2, -1.5), 26, 1.4)
@scene('v7')
def _(i, u, k, n): # light runs up the veins into the book, and the pages shine
    a = img(i); d = np.clip((H*.95-Y)/(H*.75), 0, 1); o = current(a, d, -.1+1.5*ease(seg(u, -.08, .6)), 1.0+.25*ease(seg(u, .45, .8))); x, y = 272, 505; o = shine(o, x, y, 90, .22*ease(seg(u, .4, .75))*(1+.12*np.sin(k*.4))); return o, raw(i)*.65, (.12-.20*u, .02*np.sin(u*3), back(u, .34, .20)), (-.05+.08*u, 0, .03*np.sin(u*2-1)), lambda o: sparks(o, k, 60, 11, lambda q: (x+150*(q[0]-.5), y-10*q[1]), lambda q: ((q[2]-.5)*3, -2.5-4*q[3]), 28, 1.5)
@scene('v8')
def _(i, u, k, n): # along the rods: bead after bead takes light
    a = img(i); d = np.clip(X/W*.55+Y/H*.75-.25, 0, 1); o = current(a, 1-d, -.1+1.4*ease(seg(u, -.05, .85)), 1.05, .12, .8); return o, raw(i)*.8, (-.22+.40*u, .05-.09*u, .02+.16*u), (.10-.14*u, 0, .02), lambda o: sparks(o, k, 26, 12, lambda q: (W*q[0], H*(.2+.5*q[1])), lambda q: (1.5, .8), 24, 1.2)
@scene('v9')
def _(i, u, k, n): # along the stream to the house: window after window
    a = img(i); d = away(.5, .60, 1, 1); o = current(a, d, -.05+1.4*ease(seg(u, 0, .75)), 1.1); o = shine(o, W*.5, H*.52, 110, .20*ease(seg(u, .3, .9))); sw = 3*np.sin(k*.1+X*.02)*np.clip((560-Y)/560, 0, 1); return rm(o, sw, 0*X), raw(i)*.95, (.05*np.sin(u*2), .02*u, .02+.95*ease(u*.95+.05)), (0, 0, 0), lambda o: sparks(o, k, 30, 13, lambda q: (W*q[0], H*(.15+.55*q[1])), lambda q: ((q[2]-.5)*2, -.8), 28, 1.3)
@scene('v10')
def _(i, u, k, n): # the light dies from the fingers down, smoke pours
    a = img(i); d = np.clip(Y/H*1.05, 0, 1); m = warm(a)[..., None]; on = np.clip((d-(-.15+1.15*ease(seg(u, .1, .95))))/.15, 0, 1)[..., None]; o = a*(1-m)+m*(cold(a)*(1-on)+a*on); s = np.clip((250-Y)/150, 0, 1); o = adv(o, -.6, -4.2, k, 26, s); o = puff(o, k, [(W*(.35+.4*r[0]), H*(.16+.12*r[1]), int(r[2]*n*1.1)-16, 1.4*(r[3]-.5), -3.6, 30, 5, 40, (16, 14, 12), .9) for r in R(5).rand(20, 4)]); o = o*(1-.28*ease(seg(u, .3, 1))); return o, raw(i)*.6, (-.10+.20*u, 0, back(u, .22, .22)), (.05-.09*u, 0, -.03*u)
@scene('v11')
def _(i, u, k, n): # the hourglass bursts, its sand runs out and goes dark
    a = img(i); x, y = NECK; e = ease(seg(u, .02, .30)); r = np.hypot(X-x, Y-y)+1; push = 34*e*np.exp(-r/330)+26*u*np.clip(r/400, 0, 1); o = rm(a, (X-x)/r*push, (Y-y)/r*push); w = warm(o)[..., None]; o = adv(o, .3, 4.5, k, 20, np.clip(w[..., 0]*1.1, 0, 1)); o = o*(1-w)+w*(o*(1-.70*ease(seg(u, .35, 1.05)))+cold(o)*.70*ease(seg(u, .35, 1.05))); q = R(6).rand(58, 9); o = np.ascontiguousarray(o)
    for j in range(len(q)):
        s = k-q[j, 0]*n*.22
        if s < 0: continue
        th = q[j, 1]*6.283; v = 3+11*q[j, 2]**1.5; px, py, z = x+np.cos(th)*(30+v*s), y+np.sin(th)*(60+v*s)+.06*s*s, (5+15*q[j, 3])*(1+s*.05); ro = q[j, 4]*6+s*(.1+.15*q[j, 5]); P = np.float32([[np.cos(ro+t)*z*l, np.sin(ro+t)*z*l*.7] for t, l in ((0, 1), (1.9, .5), (3.4, 1.1), (4.8, .4))])+(px, py); c = .6+.5*q[j, 6]; cv2.fillPoly(o, [np.int32(P*8)], (104*c, 92*c, 74*c), cv2.LINE_AA, 3); cv2.polylines(o, [np.int32(P*8)], True, (225, 215, 200), 1, cv2.LINE_AA, 3)
    o = shine(o, x, y, 120, .55*np.exp(-((u-.14)/.10)**2)); o = puff(o, k, [(W*(.2+.6*t[0]), H*(.35+.3*t[1]), int(t[2]*n*.7), 2.4*(t[3]-.5), -.8, 34, 6, 36, (60, 54, 46), .5) for t in R(8).rand(10, 4)]); return o, raw(i)*.5, (.012*np.sin(k*2.1)*(1-u), -.02*u, .04+.16*u), (0, .02*u, .05*u), lambda o: sparks(o, k, 90, 14, lambda t: (x+60*(t[0]-.5), y+40*(t[1]-.5)), lambda t: ((t[2]-.5)*15, (t[3]-.35)*13), 22, 1.7)
@scene('v12')
def _(i, u, k, n): # down over the rim, toward the surging fire
    a = img(i); m = np.clip(warm(a)*1.3, 0, 1); o = rm(a, 9*m*np.sin(Y*.035-k*.5+ns(X*3, Y*3)*6), 9*m*np.cos(X*.03+k*.42)); o = adv(o, 0, -3.2, k, 22, m*.8); o = o*(1+.20*np.sin(k*.6+ns(X*2, Y*2-k*6)*8)*m)[..., None]; return o, raw(i)*.75, (.05*np.sin(u*3), 0, .02+.42*u), (0, 0, .10*u-.03), lambda o: sparks(o, k, 110, 15, lambda q: (W*(.2+.6*q[0]), H*(.45+.3*q[1])), lambda q: ((q[2]-.5)*5, -5-8*q[3]), 26, 1.8, 1.1)
@scene('v13')
def _(i, u, k, n): # the bubble sways on its thread; a crack; the lights flicker
    a = img(i); m = ball(288, 390, 215, 8); m = np.maximum(m, soft(280, 297, -30, 200, 3)); sw = 3.2*np.sin(k*.13); t = turn(a, 288, -260, sw); bg = a*(1-m[..., None])+cv2.GaussianBlur(a, (0, 0), 40)*m[..., None]; M = turn(m, 288, -260, sw)[..., None]; fl = 1-.45*ease(seg(u, .55, .95))*(.5+.5*np.sin(k*1.7)*np.sin(k*.63)); w = warm(t)[..., None]; t = t*(1-w)+t*w*fl; return bg*(1-M)+t*M, raw(i)*.5, (.10-.18*u, -.05+.06*u, back(u, .36, .26)), (-.04+.07*u, 0, 0), lambda o: sparks(o, k, 22, 16, lambda q: (288+260*(q[0]-.5), 380+200*(q[1]-.5)), lambda q: ((q[2]-.5)*2, .8), 26, 1.2)
@scene('v14')
def _(i, u, k, n): # nothing moves but dust, and we come closer
    a = img(i); return a*(1-.10*ease(u)), raw(i)*.6, (.05-.08*u, .05-.09*u, .02+.40*ease(u*.9)), (0, 0, .02*u), lambda o: sparks(o, k, 34, 17, lambda q: (W*q[0], H*(.1+.6*q[1])), lambda q: ((q[2]-.5), 1.4+q[3]), 34, 1.0, .5, (190, 180, 165))
@functools.lru_cache(None)
def sprout_sky(i): a = img(i); return cv2.GaussianBlur(np.repeat((a[:, :56].mean(1, keepdims=True)+a[:, -56:].mean(1, keepdims=True))/2, W, 1).astype(f32), (0, 0), 8)
@scene('v15')
def _(i, u, k, n): # the seed bursts: roots down, the sprout up through the ground
    a = img(i); sx, sy = SEED; gy = GROUND; d = np.hypot(X-sx, (Y-sy)*.8)/(H*.55); o = current(a, np.clip(d, 0, 1), -.08+1.4*ease(seg(u, .02, .7)), 1.05, .10, 1.4); e = ease(seg(u, .26, .92)); z = .04+.96*e; bg = sprout_sky(i); D = raw(i)*.5; Db = np.repeat((D[:, :40].mean(1, keepdims=True)+D[:, -40:].mean(1, keepdims=True))/2, W, 1).astype(f32); yy = np.minimum(gy-(gy-Y)/z, gy).astype(f32); xx = (sx+(X-sx)/(.30+.70*e)+3*np.sin(k*.2)*np.clip((gy-Y)/400, 0, 1)).astype(f32); t, Dt = (cv2.remap(q.astype(f32), xx, yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT) for q in (o-bg, D-Db)); up = G(np.clip((gy-3-Y)/6, 0, 1), 1.5); g = np.clip((Y-gy+(gy-20)*z*1.04)/40, 0, 1)*up*ease(np.clip((W/2-np.abs(xx-W/2))/110, 0, 1))*ease(np.clip(yy/120, 0, 1)); o = o*(1-up[..., None])+(bg+t*g[..., None])*up[..., None]; D = D*(1-up)+(Db+Dt*g)*up # what is over the sky is laid on the sky, so it has no edge
    o = shine(o, sx, sy, 60, .5*np.exp(-((u-.18)/.12)**2)); return np.clip(o, 0, None), D, (.05*np.sin(u*2-1), -.10+.16*u, .30-.26*ease(u*1.1)+.06*u), (0, -.02+.03*u, 0), lambda o: sparks(o, k, 50, 18, lambda q: (sx+60*(q[0]-.5), sy+40*(q[1]-.5)), lambda q: ((q[2]-.5)*5, -1-3*q[3]), 26, 1.5)
@scene('v16')
def _(i, u, k, n): # low over the water; the red sinks toward the horizon
    a = img(i); h = HORIZON; w = np.clip((Y-h)/300, 0, 1); o = rm(a, 7*w*np.sin(Y*(.30-.16*w)-k*.42+X*.004), 3*w*np.sin(X*.02+k*.21)); o = adv(o, .9, 0, k, 40, np.clip((h-Y)/60, 0, 1)); f = np.clip((h-Y)/h, 0, 1)*.9+.05; v = 1.35-.75*ease(u); m = np.clip((v-f)/.35, 0, 1)[..., None]; return o*(.45+.55*m), np.clip((Y-h)/(H-h), 0, 1)*.8, (.04*np.sin(u*2), .02, .04+.74*u), (.05*np.sin(u*2-1), 0, .02*np.sin(u*2-1))
@scene('v17')
def _(i, u, k, n): # every wing beats, and the whole stream glides home
    a = img(i); m = np.clip((a.mean(2)-G(a.mean(2), 30)-4)/16, 0, 1); m = G(cv2.dilate(m, np.ones((9, 9))), 4); fl = 5*np.sin(k*.9+ns(X*.8, Y*.8)*22); o = rm(a, 0*X, m*fl); return o, raw(i)*.75, (-.07+.17*u, .05-.08*u, .04+.26*u), (.05-.09*u, 0, .06*np.sin(u*2-1)), lambda o: sparks(o, k, 40, 19, lambda q: (W*q[0], H*.8*q[1]), lambda q: (3, 1.2), 24, 1.2)
@scene('v18')
def _(i, u, k, n): # the light grows over the moon until it is round and full
    a = img(i); x, y, r = MOON; c = np.clip(1-((Y-y)/r)**2, 0, 1)**.5; ed = np.cos(np.pi*ease(seg(u, -.12, .72))); s = np.clip(((X-x)/r-ed*c)/.16+.5, 0, 1); m = ball(x, y, r+1, 1.4); l = (m*(1-s))[..., None]; o = a*(1-l*.93); f = 1-l.sum()/m.sum(); o = o*(.62+.38*f)*(1-m[..., None])+o*m[..., None]; return o, raw(i)*.45, (.04*np.sin(u*2), .02, back(u, .26, .16)), (0, 0, .02), lambda o: sparks(o, k, 24, 20, lambda q: (W*q[0], H*.7*q[1]), lambda q: (.6, -.4), 30, 1.0, .7, (235, 225, 210))
@scene('v19')
def _(i, u, k, n): # the wings unfold, and the light runs out through their veins
    m, bg = lift(i, butterfly); a = img(i); bx, by = 385, 500; e = ease(seg(u, .02, .72)); z = .42+.58*e+.03*np.sin(k*.5)*e; low = np.clip((Y-520)/60, 0, 1)*(X > bx); xx = np.where(X < bx, bx-(bx-X)/z, bx+(X-bx)/(.55+.45*e)); xx = (xx*(1-low)+X*low).astype(f32); M = cv2.remap(m, xx, Y, cv2.INTER_LINEAR)[..., None]; o = bg*(1-M)+cv2.remap(a, xx, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)*M; o = current(o, np.clip(np.hypot(X-bx, Y-by)/520, 0, 1), -.1+1.4*ease(seg(u, .05, .9)), 1.05, .12, 1.1); N = cv2.remap(raw(i), xx, Y, cv2.INTER_LINEAR); N = np.where(M[..., 0] > .5, N, np.minimum(raw(i), .24)); return o, N*.55, (.08-.16*u, .02, back(u, .34, .12)), (-.04+.07*u, 0, .02*np.sin(u*3)), lambda o: sparks(o, k, 34, 21, lambda q: (W*(.1+.7*q[0]), H*(.1+.5*q[1])), lambda q: (1.0, -1.2), 26, 1.3)
@scene('v20')
def _(i, u, k, n): # the key hangs there, ready, and turns; nothing opens
    m, bg = lift(i, key); a = img(i); x, y = 415, 525; z = .72+.28*np.cos(k*.16); dy = 9*np.sin(k*.14); xx = (x+(X-x)/z).astype(f32); t, M = (cv2.remap(q, xx, (Y-dy).astype(f32), cv2.INTER_LINEAR) for q in (a, m)); M = M[..., None]; o = bg*(1-M)+t*M*(1+.2*np.sin(k*.16+1)); o = shine(o, x, y, 95, .10); return o, raw(i)*.6, (.14-.24*u, .02, back(u, .30, .20)), (-.05+.09*u, 0, 0), lambda o: sparks(o, k, 34, 22, lambda q: (x+90*(q[0]-.5), y+300*(q[1]-.5)), lambda q: (-1.6-2*q[2], (q[3]-.5)*2), 24, 1.3)
@scene('v21a')
def _(i, u, k, n): # wave after wave of light goes out from the closed book: golden and quiet, no embers
    a = img(i); x, y = BOOK; r = np.hypot(X-x, (Y-y)/.62); o = a.copy()
    for j in range(4): rr = ((k/30+j/4) % 1)*430+70; o += (np.exp(-((r-rr)/(7+rr*.05))**2)*np.clip(1-(rr-70)/430, 0, 1)*np.clip((rr-70)/60, 0, 1)*.42*np.clip((r-140)/60, 0, 1))[..., None]*f32([150, 205, 245])
    return o, raw(i)*.55, (.10-.18*u, .06-.10*u, back(u, .24, .16)), (-.03+.05*u, .03-.05*u, .05*u-.02), lambda o: sparks(o, k, 40, 23, lambda q: (W*q[0], H*(.1+.6*q[1])), lambda q: ((q[2]-.5), -.7), 34, 1.0, .7, (160, 215, 245))
@scene('v21b')
def _(i, u, k, n): # the light passes over it, and nobody comes
    a = img(i); v = -.2+1.5*ease(seg(u, -.05, .8)); d = np.clip((H*.78-Y)/(H*.2), 0, 1); m = warm(a)[..., None]; pl = np.exp(-((d-v)/.25)**2)[..., None]; o = a*(1-m)+m*a*(.35+.95*pl); l = soft(60, 520, 620, 760, 26)[..., None]; o = o*(1+l*.35*pl)*(1-.25*ease(seg(u, .6, 1))); return o, raw(i)*.8, (.03*np.sin(u*2), .0, .02+.38*u), (0, 0, 0), lambda o: sparks(o, k, 24, 24, lambda q: (W*q[0], H*(.3+.5*q[1])), lambda q: ((q[2]-.5), .6), 34, .9, .5, (190, 190, 190))
@scene('v22')
def _(i, u, k, n): # again and again the light beats against the stone
    a = img(i); x, y = HIT; m = warm(a)*np.clip((x-X)/60+.3, 0, 1); o = adv(a, 9, -.6, k, 16, np.clip(m*1.2, 0, 1)); p = .75+.45*np.clip(np.sin(k*.42-X/W*2), 0, 1); w = warm(a)[..., None]; o = o*(1-w)+o*w*p[..., None]; o = shine(o, x, y, 62, .5*np.clip(np.sin(k*.42-1.3), 0, 1)); return o, raw(i)*.6, (-.12+.22*u, .02*np.sin(u*3), .24-.16*ease(u)+.10*u), (.05-.08*u, 0, .02), lambda o: sparks(o, k, 90, 25, lambda q: (x, y+20*(q[0]-.5)), lambda q: (-3-9*q[1], (q[2]-.5)*13), 16, 1.7, 1.1)
@scene('v23')
def _(i, u, k, n): # the heart beats; the beam finds what is hidden in it
    a = img(i); x, y, bx, by = HEART; ph = (k % 21)/21; b = np.exp(-((ph-.12)/.07)**2)+.55*np.exp(-((ph-.34)/.08)**2); m = np.exp(-((X-x)/230)**4-((Y-y)/330)**4); z = .035*b; o = rm(a, (X-x)*z*m, (Y-y)*z*m); kn = ball(x, y, 72, 14); o = rm(o, 7*kn*np.sin(k*.35+Y*.06), 6*kn*np.cos(k*.3+X*.07)); d = np.hypot(X-bx, Y-by)/np.hypot(x-bx, y-by); ray = (np.abs((X-bx)*(y-by)-(Y-by)*(x-bx))/np.hypot(x-bx, y-by) < 26)*(d < 1.05); ray = G(ray.astype(f32), 5); v = 1.25*ease(seg(u, .12, .42)); off = np.clip((d-v)/.08, 0, 1)*ray*warm(a); o = o*(1-off[..., None])+cold(o, .25)*off[..., None]; return o, raw(i)*.55, (-.12+.20*u, .02, back(u, .30, .24)), (.05-.08*u, 0, 0), lambda o: sparks(o, k, 26, 26, lambda q: (x+200*(q[0]-.5), y+300*(q[1]-.4)), lambda q: ((q[2]-.5)*2, -.8), 26, 1.2)
@scene('v24')
def _(i, u, k, n): # the ground cracks open toward the horizon, sparks rain
    a = img(i); h = HORIZON24; d = np.clip((H-Y)/(H-h), 0, 1)+(ns(X*3, Y*3)-.5)*.25; o = current(a, np.clip(d, 0, 1), -.1+1.4*ease(seg(u, -.1, .7)), 1.0, .10, 1.3); o = adv(o, 1.6, .2, k, 40, np.clip((h-60-Y)/60, 0, 1)); w = warm(a)[..., None]; o = o*(1-w)+o*w*(1+.22*np.sin(k*.5+ns(X*2, Y*2)*9))[..., None]; return o, np.clip((Y-h)/(H-h), 0, 1)*.85, (.03*np.sin(k*.9)*(1-u), .04, .06+.46*u), (0, -.02, .03*np.sin(u*3)), lambda o: sparks(o, k, 90, 27, lambda q: (W*q[0]*1.1, H*.55*q[1]-40), lambda q: (-1.5, 7+7*q[2]), 20, 1.4)
@scene('v25a')
def _(i, u, k, n): # from the roots up along the trunk to the crown, and the dates light up
    a = img(i); d = np.clip((H-Y)/H, 0, 1); o = current(a, d, -.02+1.35*ease(seg(u, -.05, .72)), 1.12, .10, 1.0); s = np.clip((520-Y)/520, 0, 1); o = rm(o, 5*s*np.sin(k*.11+Y*.012+X*.006), 3*s*np.sin(k*.09+X*.02)); z = 1.75-.75*ease(seg(u, .02, .80)); cy = 760-(760-H/2)*ease(seg(u, .02, .80)); M = f32([[z, 0, W/2-W*.5*z], [0, z, H/2-cy*z]]); ty = float(np.clip(M[1, 2], H-H*z, 0)); M[1, 2] = ty; o = cv2.warpAffine(o, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); N = cv2.warpAffine(raw(i), M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return o, N*.5, (.10*np.sin(u*2.4-1.2), 0, .02+.12*ease(seg(u, .6, 1.2))), (0, 0, 0), lambda o: sparks(o, k, 50, 28, lambda q: (W*q[0], H*q[1]), lambda q: ((q[2]-.5)*2, -2.2), 30, 1.4)
@scene('v25b')
def _(i, u, k, n): # on and on along the river
    a = img(i); w = soft(150, 440, 330, H+60, 40); o = rm(a, 4*w*np.sin(Y*.09-k*.5), 3*w*np.sin(X*.05+k*.3)); o = adv(o, 0, 3.5, k, 24, w*.7); return o, raw(i)*.9, (.05*np.sin(u*3), .02, .02+.62*u), (0, 0, .03*np.sin(u*3)), lambda o: sparks(o, k, 40, 29, lambda q: (W*q[0], H*(.15+.7*q[1])), lambda q: ((q[2]-.5)*2, 1.2), 26, 1.3)
@scene('outro')
def _(i, u, k, n): # the galaxy turns, the lake is still
    a = img(i); x, y, t = GALAXY; h = LAKE; c, s = np.cos(t), np.sin(t); p, q = (X-x)*c+(Y-y)*s, (-(X-x)*s+(Y-y)*c)/.42; th = -.0052*k; P, Qq = p*np.cos(th)-q*np.sin(th), p*np.sin(th)+q*np.cos(th); Qq = Qq*.42; sx, sy = x+P*c-Qq*s, y+P*s+Qq*c; r = np.hypot(p, q); m = np.clip((330-r)/110, 0, 1)*np.clip((h-20-Y)/40, 0, 1); o = cv2.remap(a, (X*(1-m)+sx*m).astype(f32), (Y*(1-m)+sy*m).astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); w = np.clip((Y-h)/200, 0, 1); o = rm(o, 3.5*w*np.sin(Y*.16-k*.22+X*.01), 0*X); return o, np.clip((Y-h)/(H-h), 0, 1)*.6, (0, .02, .26-.24*ease(u)), (0, 0, 0), lambda o: sparks(o, k, 26, 30, lambda q: (W*q[0], H*(.1+.7*q[1])), lambda q: ((q[2]-.5), -.6), 40, 1.0, .8*(1-.6*u))
# where things stand in the painted pictures
NECK, SEED, GROUND, HORIZON, MOON, BOOK, HIT, HEART, HORIZON24, GALAXY, LAKE = (290, 412), (290, 552), 552, 631, (290, 370, 242), (290, 500), (372, 474), (300, 528, 510, 0), 422, (282, 342, -.83), 570
