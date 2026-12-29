# What happens in every place of "Sporene", laid out roughly by hand; the generator (kaede.py) paints it alive.  Each function gives: picture, nearness, camera place (right, up, forward), (yaw, pitch, roll), what lies over it.
import __main__, functools, numpy as np, cv2
Q = __main__ if hasattr(__main__, 'scene') else __import__('glasguide')
f32, W, H, X, Y = np.float32, Q.W, Q.H, Q.X, Q.Y; ease, seg, G, img, raw, ns, rm, shine, sparks, scene = (getattr(Q, n) for n in 'ease seg G img raw ns rm shine sparks scene'.split())
from glasvers import adv, soft, ball, puff, turn, path
R = lambda s: np.random.RandomState(s); S1 = np.sin
grains = lambda o, k, n, seed, vx=4., vy=.5, y0=.1, y1=.9, a=.5, c=(150, 190, 225): sparks(o, k, n, seed, lambda q: (W*(1.3*q[0]-.15), H*(y0+(y1-y0)*q[1])), lambda q: (vx*(.5+q[2]), vy+1.2*(q[3]-.5)), 30, 1.1, a, c)
def part(c, h, hw, E=292.): # two sides pushed apart around the line c: the picture is painted open (half width h), now it stands hw wide; the edges of the picture stay where they are
    s = X-c; a = np.abs(s); hw = np.maximum(hw, .8); src = np.where(a < hw, a*h/hw, h+(a-hw)*(E-h)/(E-hw)); return (c+np.sign(s)*src).astype(f32)
def tone(I, m, lo): return I*(lo+(1-lo)*m)[..., None]
def stars(i, k, y1): # only the points of light themselves flicker
    a = img(i); g = a.mean(2); m = np.clip((g-G(g, 2.2)-7)/16, 0, 1)*np.clip((y1-Y)/40, 0, 1); return a*(1+m*(-.15+.75*S1(k*.42+ns(X*2.3, Y*2.3)*14)))[..., None]
@scene('intro')
def _(i, u, k, n):
    o = stars(i, k, 540)*(.55+.45*ease(seg(u, 0, .5))); return o, raw(i)*.85, (.10*S1(u*1.7-.8), .10-.10*u, .02+.46*u), (.03-.05*u, .03*u, .02*S1(u*2-1)), lambda o: grains(o, k, 30, 3, 3, 0, .55, .95, .35)
@scene('v1')
def _(i, u, k, n): # the heaven is torn from the zenith down to the horizon
    a = img(i); c = path([(318, 0), (268, 190), (272, 300), (290, 420), (284, 520), (290, 740), (290, 1024)]); d = np.clip(Y/741, 0, 1); h = np.interp(Y[:, 0], [0, 190, 330, 470, 700, 741, 760], [52, 60, 58, 50, 34, 30, 2]).astype(f32)[:, None]; v = ease(np.clip((u*1.55-d*.55)/.9, 0, 1)); hw = h*(.04+.96*v)*(Y < 760)+h*(Y >= 760); hw = hw+5*S1(k*.32+Y*.02)*v*(d < 1)
    x = part(c, h, hw); o = cv2.remap(a, x, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); l = .40+.60*ease(seg(u, .05, .8)); g = np.clip((Y-700)/80, 0, 1); o = o*(1-g*(1-l))[..., None]; fl = 4*S1(k*.38+Y*.025+X*.02)*np.clip((X-c)/60, 0, 1)*np.clip(1-(X-c)/260, 0, 1)*(Y < 560); o = rm(o, fl, .5*fl); return o, raw(i)*.7, (.04*S1(u*2-1), -.02+.03*u, .02+.26*u), (0, .03-.04*u, .02*S1(u*2-1)), lambda o: grains(o, k, 40, 4, 3, -1.5, .5, .9, .6, (140, 200, 250))
@scene('v2')
def _(i, u, k, n): # fold after fold is drawn aside
    a = img(i); c = np.full((H, 1), 286, f32); h = np.interp(Y[:, 0], [0, 260, 780, 1023], [16, 62, 62, 62]).astype(f32)[:, None]; o = cv2.remap(a, part(c, h, h*(.34+.66*ease(u*.96+.04))), Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); m = np.clip((np.abs(X-286)-66)/50, 0, 1)*np.clip((800-Y)/80, 0, 1); o = rm(o, 9*m*S1(X*.035-k*.22*np.sign(X-286)+Y*.004), 0*X); return o, raw(i)*.8, (.05*S1(u*2-1), 0, .02+.52*u), (0, -.02*u, .02*S1(u*2)), lambda o: grains(o, k, 26, 5, 2.4, -.2, .6, .85, .4)
@scene('v5')
def _(i, u, k, n): # the sand runs, all of it in one direction
    a = img(i); f = np.clip((Y-770)/40, 0, 1); o = adv(a, (X-W/2)/W*7, 5.5, k, 22, f); hs = [(131, 112), (393, 120), (145, 190), (230, 182), (307, 178), (387, 210), (222, 246), (298, 248), (358, 262), (424, 282), (164, 288), (232, 330), (288, 322), (400, 366), (340, 382)]; m = np.zeros((H, W), f32); r = R(5).rand(len(hs), 3)
    for j, (x, y) in enumerate(hs):
        L = int(min(1, max(0, u*2.6-r[j, 0]*.7))*(800-y)); cv2.line(m, (x, y+8), (x+int(4*S1(j)), y+8+L), .35+.65*float(r[j, 2]), 2 if r[j, 1] > .5 else 1, cv2.LINE_AA)
    t = G(m, .8)*np.clip(.40+.55*ns(X*5, Y*1.6-k*30), 0, 1.3)*np.clip(1.25-Y/900, .35, 1); o = o+(t+G(t, 4)*.9)[..., None]*f32([70, 104, 134]); return o, raw(i)*.85, (-.10+.20*u, .06-.10*u, .04+.30*u), (.06-.10*u, -.02, .03*S1(u*2-1)), lambda o: grains(o, k, 60, 8, .8, 1.2, .1, .8, .5)
@scene('v6a')
def _(i, u, k, n): # up along the trail, step after step
    a = img(i); w = np.clip((a.mean(2)-95)/60, 0, 1)*np.clip((X-318)/40, 0, 1)*np.clip((Y-190)/40, 0, 1)*np.clip((420-Y)/60, 0, 1); o = adv(a, 6.5, .8, k, 24, G(w, 6)); s = np.clip((Y-330)/80, 0, 1)*np.clip((np.abs(X-292)-22-.07*(Y-330))/40, 0, 1); o = adv(o, 2.2, 1.4, k, 30, s*.5); return o, raw(i)*.95, (.05*S1(u*3), -.03+.30*ease(u), .02+.72*u), (0, .02+.10*ease(u), .03*S1(u*4)), lambda o: grains(o, k, 90, 9, 8, -.6, .1, .8, .7, (120, 180, 235))
@scene('v6b')
def _(i, u, k, n): # over the steps: something green, or ash
    a = img(i); g = np.clip((a[..., 1]-np.maximum(a[..., 2], a[..., 0])-6)/24, 0, 1); hot = np.clip((a[..., 2]-a[..., 0]-90)/60, 0, 1); o = rm(a, 3*G(g, 8)*S1(k*.2+Y*.03), 0*X); o = o*(1+hot*(.45*S1(k*.45+ns(X*3, Y*3)*8)))[..., None]; e = ease(seg(u, -.05, .55)); d = np.clip((H-Y)/H, 0, 1); f = np.clip((1.25*e+.05-d)/.15, 0, 1); lo = a.mean(2, keepdims=True)*f32([.55, .60, .64]); m = np.clip(G(np.maximum(g, hot), 3)*1.6, 0, 1)[..., None]*(1-f)[..., None]; o = o*(1-m)+lo*m
    return puff(o, k, [(300+40*(r[0]-.5), H*(.72+.18*r[1]), int(r[2]*n)-12, 1.2*(r[3]-.3), -1.6, 16, 3, 34, (60, 62, 66), .5) for r in R(3).rand(8, 4)]), raw(i)*.35, (.03*S1(u*2), -.16+.36*u, .10+.10*S1(u*3)), (0, 0, -.06+.12*u), lambda o: grains(o, k, 40, 10, 5, .4, .1, .9, .5)
@scene('v8')
def _(i, u, k, n): # light as birds
    a = img(i); m = np.clip((np.abs(a-G(a, 40)).max(2)-14)/30, 0, 1)*(Y < 860); m = G(cv2.dilate(m, np.ones((9, 9))), 4); o = rm(a, 2*S1(k*.4+ns(X*.8, Y*.8)*20)*m, 6*S1(k*.95+ns(X*.7, Y*.7)*24)*m); y = np.clip((880-Y)/60, 0, 1); return o, np.maximum(raw(i), .25*m)*.95, (-.08+.16*u, -.12+.20*ease(u), .10+.30*u), (.03-.05*u, .01+.02*u, .04*S1(u*2-1)), lambda o: grains(o, k, 24, 12, 2, -1.4, .2, .9, .3, (225, 235, 240))
@scene('v10')
def _(i, u, k, n): # smoke wells out of it; the trail leads away
    a = img(i); s = np.clip((G(np.clip(75-a.mean(2), 0, 60), 6)-8)/20, 0, 1)*np.clip((640-Y)/60, 0, 1)*np.clip((Y-200)/80, 0, 1); o = adv(a, 1.2, -4.6, k, 24, s); o = puff(o, k, [(W*(.22+.36*r[0]), H*(.52+.08*r[1]), int(r[2]*n*1.1)-18, 1.6*(r[3]-.35), -3.8, 26, 5, 44, (22, 21, 21), .9) for r in R(5).rand(20, 4)]); return o, raw(i)*.8, (.12-.22*u, .02+.05*u, .02+.40*u), (-.05+.08*u, 0, .02*S1(u*2)), lambda o: grains(o, k, 60, 13, 5, .2, .3, .9, .5, (150, 148, 146))
@scene('v11')
def _(i, u, k, n): # one cry, and the walls burst
    a = img(i); s = 1-u; sh = 9*s*S1(k*2.3), 7*s*S1(k*3.1+1); o = rm(a, sh[0]+0*X, sh[1]+0*X); q = R(6).rand(46, 9); o = np.ascontiguousarray(puff(o, k, [(W*(.1+.8*t[0]), H*(.15+.55*t[1]), int(t[2]*n*.6)-6, 3*(t[3]-.5), 2.2, 34, 7, 34, (120, 122, 126), .5) for t in R(8).rand(16, 4)]))
    for j in range(len(q)):
        t = k-q[j, 0]*n*.45
        if t < 0: continue
        sd = np.sign(q[j, 1]-.5); z = 1+t*.05; px = W/2+sd*(W*.42-(2+5*q[j, 2])*t*.7); py = H*(.05+.5*q[j, 3])+(1+2*q[j, 4])*t+.22*t*t; r = (5+20*q[j, 5]**2)*z; ro = q[j, 6]*6+t*(.05+.12*q[j, 7]); P = np.float32([[np.cos(ro+v)*r*l, S1(ro+v)*r*l*.8] for v, l in ((0, 1), (1.2, .7), (2.4, 1.05), (3.6, .6), (4.9, .9))])+(px, py); M = np.zeros((H, W), np.uint8); cv2.fillPoly(M, [np.int32(P*8)], 255, cv2.LINE_AA, 3); M = M.astype(f32)[..., None]/255; tx = np.roll(a, (int(py-420-60*q[j, 8]), int(px-(90 if sd < 0 else 480))), (0, 1)); sh = np.clip(.95+(-(X-px)*.5-(Y-py)*.8)/(r*2.2), .35, 1.7)[..., None]; o = np.ascontiguousarray(o*(1-M)+tx*sh*M)
    return o, raw(i)*.85, (.02*S1(k*1.7)*s, .02*S1(k*2.2)*s, .20-.16*ease(u)), (0, .06*u, .05*S1(u*3)), lambda o: grains(o, k, 80, 14, .6, 6, 0, .9, .6, (170, 175, 180))
@functools.lru_cache(None)
def smooth(i, x0, x1, y0): # the same sand without any trail: what lies beside it, drawn in over it
    a = img(i); w = ((X < x0) | (X > x1) | (Y < y0)).astype(f32); o = a.copy(); b = a*w[..., None]
    q = cv2.GaussianBlur(w, (0, 0), 90, sigmaY=5); o = cv2.GaussianBlur(b, (0, 0), 90, sigmaY=5)/np.maximum(q, 1e-3)[..., None]; return o
@scene('v14')
def _(i, u, k, n): # the wind wipes the trail out
    a = img(i); s = smooth(i, 200, 380, 500); m = np.clip((X-190)/50, 0, 1)*np.clip((390-X)/50, 0, 1)*np.clip((Y-505)/20, 0, 1); d = np.clip((Y-505)/(H-505), 0, 1); f = np.clip((1.35*ease(u)-.02-d+.16*ns(X*1.6+k*3, Y*2))/.22, 0, 1)*m; o = a*(1-f[..., None])+(s*(1+.05*ns(X*.9-k*4, Y*4))[..., None])*f[..., None]; v = np.clip(ns(X*.8-k*9, Y*3.2)*.5+.1, 0, 1)*np.clip((Y-480)/60, 0, 1)*.26; o = o*(1-v[..., None])+f32([150, 158, 160])*v[..., None]; return o, raw(i)*.85, (.05*S1(u*2-1), -.05+.05*u, .02+.34*u), (0, .02, .02*S1(u*2)), lambda o: grains(o, k, 130, 17, 13, .5, .45, .95, .6, (185, 190, 192))
@scene('v15')
def _(i, u, k, n): # every step lights up again: not one is lost
    a = img(i); g = np.clip((np.minimum(a[..., 1], a[..., 2])-a[..., 0]*.9-10)/40, 0, 1); g = G(cv2.dilate(g, np.ones((3, 3))), 1.2); d = np.clip((H-Y)/(H-210), 0, 1)**.8+.05*ns(X*2, Y*2); v = -.05+1.35*ease(seg(u, .02, .82)); on = np.clip((v-d)/.05, 0, 1); fr = np.exp(-((v-d-.05)/.07)**2); dk = f32([46, 24, 10]); o = a*(1-g[..., None])+g[..., None]*(dk*(1-on[..., None])+a*(on*(1+.12*S1(k*.4+X*.05))+fr*.8)[..., None]); o = o+G(g*on*(.35+fr), 14)[..., None]*f32([30, 120, 170])*.8; return o, raw(i)*.9, (-.12+.24*u, .16-.20*u, .02+.52*u), (.05-.09*u, -.02, .04*S1(u*2-1)), lambda o: sparks(o, k, 40, 18, lambda q: (W*q[0], H*(.3+.6*q[1])), lambda q: ((q[2]-.5)*2, -1.6), 26, 1.2, .8, (90, 190, 240))
@scene('v16')
def _(i, u, k, n): # the red sinks
    a = img(i); w = np.clip((Y-694)/12, 0, 1)*np.clip((846-Y)/14, 0, 1)*np.clip((a[..., 2]-90)/40, 0, 1); o = rm(a, 4*w*S1(Y*.35-k*.4+X*.02), 2.5*w*S1(X*.04+k*.25)); o = adv(o, 1.5, 0, k, 40, np.clip((520-Y)/60, 0, 1)*.8); f = np.clip((540-Y)/540, 0, 1); o = tone(o, np.clip((1.45-.75*ease(u)-f)/.5, 0, 1), .42); return o, raw(i)*.9, (.08*S1(u*1.8-.8), .06-.10*u, .02+.50*u), (.03-.05*u, 0, .02*S1(u*2)), lambda o: grains(o, k, 40, 19, 4, 0, .5, .95, .4, (70, 60, 190))
@scene('v22')
def _(i, u, k, n): # the storm breaks against it, and it stands
    a = img(i); s = np.clip((405-X)/40, 0, 1)*np.clip((740-Y)/80, 0, 1); th = 3.4*S1(k*.11); o = adv(a, 6.5+1.5*S1(k*.4), -1.8+th*.4, k, 20, s); b = np.clip((X-392)/16, 0, 1)*np.clip((468-X)/16, 0, 1)*np.clip((800-Y)/20, 0, 1); o = o*(1-b[..., None])+a*b[..., None]; o = puff(o, k, [(W*(.35+.3*t[0]), H*(.1+.62*t[1]), int(t[2]*n)-12, 3.6+2*t[3], 1.5*(t[0]-.5), 26, 6, 26, (34, 31, 30), .75) for t in R(9).rand(20, 4)]); return o, raw(i)*.55, (-.14+.26*u, .04-.06*u, .02+.24*u), (.05-.08*u, 0, .03*S1(u*2)), lambda o: grains(o, k, 120, 25, 13, .6, .1, .85, .7, (150, 165, 180))
@scene('v25a')
def _(i, u, k, n): # where the steps went, it grows
    a = img(i); hs = a[..., 1]-np.maximum(a[..., 0], a[..., 2]); g = np.clip((hs+2)/16, 0, 1)*(Y > 220); fl = np.clip((a.max(2)-a.min(2)-60)/40, 0, 1)*(Y > 560)*(np.abs(X-285) > 70); g = np.clip(G(np.maximum(g, fl), 4)*1.5, 0, 1); d = np.clip((H-Y)/(H-300), 0, 1); f = np.clip((-.05+1.4*ease(seg(u, -.02, .62))-d+.06*ns(X*2, Y*2))/.16, 0, 1); z = 1-.9*(1-f)*g; o = cv2.remap(a, X, (Y-(1-f)*g*16).astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); dk = a.mean(2, keepdims=True)*f32([.34, .40, .46]); m = (g*(1-f))[..., None]; o = o*(1-m)+dk*m; o = rm(o, 4*g*S1(k*.16+Y*.012+X*.01), 0*X); return o, raw(i)*.9, (.04*S1(u*3), -.03+.05*u, .02+.70*u), (0, 0, .02*S1(u*4)), lambda o: sparks(o, k, 46, 28, lambda q: (W*q[0], H*(.15+.7*q[1])), lambda q: ((q[2]-.5)*2, -.9), 32, 1.2, .7, (150, 215, 250))
@scene('v25b')
def _(i, u, k, n): # on and on along the river
    a = img(i); w = np.clip((Y-590)/30, 0, 1)*np.clip((a[..., 0]-a[..., 2]-6)/30+(Y > 760), 0, 1); w = G(w, 4); p = np.clip((Y-590)/430, 0, 1); o = rm(a, 7*w*p*S1(Y*(.26-.16*p)-k*.45), 3*w*S1(X*.05+k*.3)); o = adv(o, 0, 5*(.2+p[:, :1].mean()), k, 24, w*.6); st = stars(i, k, 420)-a; return o+st, raw(i)*.92, (.05*S1(u*3), .02, .02+.66*u), (0, .02*u, .02*S1(u*3)), lambda o: sparks(o, k, 30, 29, lambda q: (W*q[0], H*(.3+.6*q[1])), lambda q: ((q[2]-.5)*2, -.6), 30, 1.1, .6, (200, 230, 230))
@scene('outro')
def _(i, u, k, n): # the trail comes to rest
    d = np.exp(-((Y-625)/90)**2)*ease(u)*.30; o = stars(i, k, 600)*(1+d[..., None]); return o, raw(i)*.9, (.04*S1(u*2-1), .10-.08*u, .02+.42*ease(u)), (0, .02-.03*u, .015*S1(u*2)), lambda o: grains(o, k, 26, 30, 3, 0, .6, .95, .35, (170, 150, 140))
