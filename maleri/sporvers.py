# What happens in every place of "Sporene", laid out roughly by hand; the generator (kaede.py) paints it alive.  Each function gives: picture, nearness, camera place (right, up, forward), (yaw, pitch, roll), what lies over it.
import functools, numpy as np, cv2, sporguide as Q
globals().update({n: getattr(Q, n) for n in 'f32 W H X Y C PW PH ease seg S1 G blur kern small big img raw ns rp rm shine sparks adv soft puff path rows scene'.split()})
R = lambda s: np.random.RandomState(s)
grains = lambda o, k, n, seed, vx=4., vy=.5, y0=.1, y1=.9, a=.5, c=(150, 190, 225): sparks(o, k, n, seed, lambda q: (W*(1.3*q[0]-.15), H*(y0+(y1-y0)*q[1])), lambda q: (vx*(.5+q[2]), vy+1.2*(q[3]-.5)), 30, 1.1, a, c)
def part(c, h, hw, E=292.): # two sides pushed apart around the line c: the picture is painted open (half width h), now it stands hw wide; the edges of the picture stay where they are
    s = X-c; a = np.abs(s); hw = np.maximum(hw, .8); src = np.where(a < hw, a*h/hw, h+(a-hw)*(E-h)/(E-hw)); return (c+np.sign(s)*src).astype(f32)
@functools.lru_cache(None)
def wide(i, w, s, y1): # against an empty sky the air around a thing goes with the thing: nothing can tear
    d = raw(i); q = G(cv2.dilate(d, kern(w)), s); g = ease((y1-Y)/40); return d*(1-g)+q*g
def tone(I, m, lo): return I*(lo+(1-lo)*m)[..., None]
@functools.lru_cache(None)
def dark(i): a = img(i); g = a.mean(2); b = G(a, 4); return b, np.clip((g-b.mean(2)-4)/14, 0, 1) # the sky between the stars, and where the stars are
def stars(i, k, y1): # only the points of light themselves flicker
    a = img(i); b, m = dark(i); m = m*np.clip((y1-Y)/40, 0, 1); return a+np.maximum(a-b, 0)*(m*(-.30+.62*S1(k*.42+ns(X*2.3, Y*2.3)*14)))[..., None]
@scene('intro')
def _(i, u, k, n):
    o = stars(i, k, 540)*(.55+.45*ease(seg(u, 0, .5))); return o, raw(i)*.85, (.10*S1(u*1.7-.8), .10-.10*u, .02+.46*u), (.03-.05*u, .03*u, .02*S1(u*2-1)), lambda o: grains(o, k, 30, 3, 3, 0, .55, .95, .35)
@scene('v1')
def _(i, u, k, n): # the heaven is torn from the zenith down to the horizon
    a = img(i); c = path([(318, 0), (268, 190), (272, 300), (290, 420), (284, 520), (290, 740), (290, 1024)]); d = np.clip(Y/741, 0, 1); h = rows([0, 190, 330, 470, 700, 741, 760], [52, 60, 58, 50, 34, 30, 2]); v = ease(np.clip((u*1.55-d*.55)/.9, 0, 1)); hw = h*(.04+.96*v)*(Y < 760)+h*(Y >= 760); hw = hw+5*S1(k*.32+Y*.02)*v*(d < 1)
    x = part(c, h, hw); o = rp(a, x, Y, cv2.BORDER_REFLECT); l = .40+.60*ease(seg(u, .05, .8)); g = np.clip((Y-700)/80, 0, 1); o = o*(1-g*(1-l))[..., None]; fl = 4*S1(k*.38+Y*.025+X*.02)*np.clip((X-c)/60, 0, 1)*np.clip(1-(X-c)/260, 0, 1)*(Y < 560); o = rm(o, fl, .5*fl); return o, raw(i)*.7, (.04*S1(u*2-1), -.02+.03*u, .02+.26*u), (0, .03-.04*u, .02*S1(u*2-1)), lambda o: grains(o, k, 40, 4, 3, -1.5, .5, .9, .6, (140, 200, 250))
@functools.lru_cache(None)
def far2(i): t = rows([0, 60, 260, 690, 750, 775, 1023], [4, 9, 34, 37, 27, 13, 13]); d = (X-286)/t; return rp(img(i), 286+t*(np.abs((d+1) % 4-2)-1), Y) # the land and the sky go on behind the curtains
@scene('v2')
def _(i, u, k, n): # fold after fold is drawn aside
    a = img(i); c = f32(286); h = rows([0, 260, 780, 1023], [16, 62, 62, 62]); x = part(c, h, h*(.34+.66*ease(u*.96+.04))); o = rp(a, x, Y, cv2.BORDER_REFLECT); dp = cv2.dilate(rp(raw(i), x, Y), kern(2.5)); m = np.clip((np.abs(X-286)-66)/50, 0, 1)*np.clip((800-Y)/80, 0, 1); o = rm(o, 9*m*S1(X*.035-k*.22*np.sign(X-286)+Y*.004), 0*X); return o, dp*.8, (.05*S1(u*2-1), 0, .02+.52*u), (0, -.02*u, .02*S1(u*2)), lambda o: grains(o, k, 26, 5, 2.4, -.2, .6, .85, .4), far2(i)
@scene('v5')
def _(i, u, k, n): # the sand runs, all of it in one direction
    a = img(i); f = np.clip((Y-770)/40, 0, 1); o = adv(a, (X-W/2)/W*7, 5.5, k, 22, f); hs = [(131, 112), (393, 120), (145, 190), (230, 182), (307, 178), (387, 210), (222, 246), (298, 248), (358, 262), (424, 282), (164, 288), (232, 330), (288, 322), (400, 366), (340, 382)]; m = np.zeros((PH, PW), f32); r = R(5).rand(len(hs), 3)
    for j, (x, y) in enumerate(hs):
        L = int(min(1, max(0, u*2.6-r[j, 0]*.7))*(800-y)); cv2.line(m, (int(x*C), int((y+8)*C)), (int((x+4*S1(j))*C), int((y+8+L)*C)), .35+.65*float(r[j, 2]), max(1, int(round((2 if r[j, 1] > .5 else 1)*C))), cv2.LINE_AA)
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
    a = img(i); m = np.clip((np.abs(a-G(a, 40)).max(2)-14)/30, 0, 1)*(Y < 860); m = G(cv2.dilate(m, kern(9, 9)), 4); o = rm(a, 2*S1(k*.4+ns(X*.8, Y*.8)*20)*m, 6*S1(k*.95+ns(X*.7, Y*.7)*24)*m); y = np.clip((880-Y)/60, 0, 1); return o, wide(i, 21, 14, 850)*.95, (-.08+.16*u, -.12+.20*ease(u), .10+.30*u), (.03-.05*u, .01+.02*u, .04*S1(u*2-1)), lambda o: grains(o, k, 24, 12, 2, -1.4, .2, .9, .3, (225, 235, 240))
@scene('v10')
def _(i, u, k, n): # smoke wells out of it; the trail leads away
    a = img(i); s = np.clip((G(np.clip(75-a.mean(2), 0, 60), 6)-8)/20, 0, 1)*np.clip((640-Y)/60, 0, 1)*np.clip((Y-200)/80, 0, 1); o = adv(a, 1.2, -4.6, k, 24, s); o = puff(o, k, [(W*(.22+.36*r[0]), H*(.52+.08*r[1]), int(r[2]*n*1.1)-18, 1.6*(r[3]-.35), -3.8, 26, 5, 44, (22, 21, 21), .9) for r in R(5).rand(20, 4)]); return o, raw(i)*.8, (.12-.22*u, .02+.05*u, .02+.40*u), (-.05+.08*u, 0, .02*S1(u*2)), lambda o: grains(o, k, 60, 13, 5, .2, .3, .9, .5, (150, 148, 146))
def rock(o, a, q, px, py, r, spin, sx, sy): # one falling piece of the cliff itself: its surface is taken from the picture around (sx, sy); o is drawn on
    b = Q.box(px-r*1.2, px+r*1.2, py-r*1.2, py+r*1.2)
    if not b: return
    ro = q*6+spin; y0, x0 = b[0].start, b[1].start; e = R(int(q*1e6)).rand(11, 2); P = np.float32([[np.cos(ro+v)*r*l, S1(ro+v)*r*l*.8] for v, l in ((j*.5712+.34*e[j, 0], .74+.32*e[j, 1]) for j in range(11))])+(px, py); M = np.zeros(o[b].shape[:2], np.uint8); cv2.fillPoly(M, [np.int32((P*C-(x0, y0))*8)], 255, cv2.LINE_AA, 3); M = M.astype(f32)[..., None]/255
    x, y = X[b]-px, Y[b]-py; c, z = np.cos(spin), S1(spin); tx = cv2.remap(a, ((x*c+y*z+sx)*C).astype(f32), ((-x*z+y*c+sy)*C).astype(f32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); sh = np.clip(.95+(-x*.5-y*.8)/(r*2.2), .35, 1.7)[..., None]; o[b] = o[b]*(1-M)+tx*sh*M
@scene('v11')
def _(i, u, k, n): # one cry, and the walls burst
    a = img(i); s = 1-u; sh = 9*s*S1(k*2.3), 7*s*S1(k*3.1+1); o = rm(a, sh[0]+0*X, sh[1]+0*X); q = R(6).rand(46, 9); o = np.ascontiguousarray(puff(o, k, [(W*(.1+.8*t[0]), H*(.15+.55*t[1]), int(t[2]*n*.6)-6, 3*(t[3]-.5), 2.2, 34, 7, 34, (120, 122, 126), .5) for t in R(8).rand(16, 4)]))
    for j in range(len(q)):
        t = k-q[j, 0]*n*.45
        if t < 0: continue
        sd = np.sign(q[j, 1]-.5); z = 1+t*.05; px = W/2+sd*(W*.42-(2+5*q[j, 2])*t*.7); py = H*(.05+.5*q[j, 3])+(1+2*q[j, 4])*t+.22*t*t; r = (5+20*q[j, 5]**2)*z; rock(o, a, q[j, 6], px, py, r, t*(.05+.12*q[j, 7]), 90 if sd < 0 else 480, 420+60*q[j, 8])
    return o, raw(i)*.85, (.02*S1(k*1.7)*s, .02*S1(k*2.2)*s, .24-.15*ease(u)), (0, -.004*u, .03*S1(u*3)), lambda o: grains(o, k, 80, 14, .6, 6, 0, .9, .6, (170, 175, 180))
@functools.lru_cache(None)
def smooth(i, x0, x1, y0): # the same sand without any trail: what lies beside it, drawn in over it
    a = img(i); w = ((X < x0) | (X > x1) | (Y < y0)).astype(f32); o = a.copy(); b = a*w[..., None]
    q = blur(w, 90, 5); o = blur(b, 90, 5)/np.maximum(q, 1e-3)[..., None]; return o
@scene('v14')
def _(i, u, k, n): # the wind wipes the trail out
    a = img(i); s = smooth(i, 200, 380, 500); m = np.clip((X-190)/50, 0, 1)*np.clip((390-X)/50, 0, 1)*np.clip((Y-505)/20, 0, 1); d = np.clip((Y-505)/(H-505), 0, 1); f = np.clip((1.35*ease(u)-.02-d+.16*ns(X*1.6+k*3, Y*2))/.22, 0, 1)*m; o = a*(1-f[..., None])+(s*(1+.05*ns(X*.9-k*4, Y*4))[..., None])*f[..., None]; v = np.clip(ns(X*.8-k*9, Y*3.2)*.5+.1, 0, 1)*np.clip((Y-480)/60, 0, 1)*.26; o = o*(1-v[..., None])+f32([150, 158, 160])*v[..., None]; return o, raw(i)*.85, (.05*S1(u*2-1), -.05+.05*u, .02+.34*u), (0, .02, .02*S1(u*2)), lambda o: grains(o, k, 130, 17, 13, .5, .45, .95, .6, (185, 190, 192))
@scene('v15')
def _(i, u, k, n): # every step lights up again: not one is lost
    a = img(i); g = np.clip((np.minimum(a[..., 1], a[..., 2])-a[..., 0]*.9-10)/40, 0, 1); g = G(cv2.dilate(g, kern(3, 3)), 1.2); d = np.clip((H-Y)/(H-210), 0, 1)**.8+.05*ns(X*2, Y*2); v = -.05+1.35*ease(seg(u, .02, .82)); on = np.clip((v-d)/.05, 0, 1); fr = np.exp(-((v-d-.05)/.07)**2); dk = f32([46, 24, 10]); o = a*(1-g[..., None])+g[..., None]*(dk*(1-on[..., None])+a*(on*(1+.12*S1(k*.4+X*.05))+fr*.8)[..., None]); o = o+G(g*on*(.35+fr), 14)[..., None]*f32([30, 120, 170])*.8; return o, raw(i)*.9, (-.12+.24*u, .16-.20*u, .02+.52*u), (.05-.09*u, -.02, .04*S1(u*2-1)), lambda o: sparks(o, k, 40, 18, lambda q: (W*q[0], H*(.3+.6*q[1])), lambda q: ((q[2]-.5)*2, -1.6), 26, 1.2, .8, (90, 190, 240))
@scene('v16')
def _(i, u, k, n): # the red sinks
    a = img(i); w = np.clip((Y-694)/12, 0, 1)*np.clip((846-Y)/14, 0, 1)*np.clip((a[..., 2]-90)/40, 0, 1); o = rm(a, 4*w*S1(Y*.35-k*.4+X*.02), 2.5*w*S1(X*.04+k*.25)); o = adv(o, 1.5, 0, k, 40, np.clip((520-Y)/60, 0, 1)*.8); f = np.clip((540-Y)/540, 0, 1); o = tone(o, np.clip((1.45-.75*ease(u)-f)/.5, 0, 1), .42); return o, raw(i)*.9, (.08*S1(u*1.8-.8), .06-.10*u, .02+.50*u), (.03-.05*u, 0, .02*S1(u*2)), lambda o: grains(o, k, 40, 19, 4, 0, .5, .95, .4, (70, 60, 190))
@scene('v22')
def _(i, u, k, n): # the storm breaks against it, and it stands
    a = img(i); s = np.clip((405-X)/40, 0, 1)*np.clip((740-Y)/80, 0, 1); th = 3.4*S1(k*.11); o = adv(a, 6.5+1.5*S1(k*.4), -1.8+th*.4, k, 20, s); b = np.clip((X-392)/16, 0, 1)*np.clip((468-X)/16, 0, 1)*np.clip((800-Y)/20, 0, 1); o = o*(1-b[..., None])+a*b[..., None]; o = puff(o, k, [(W*(.35+.3*t[0]), H*(.1+.62*t[1]), int(t[2]*n)-12, 3.6+2*t[3], 1.5*(t[0]-.5), 26, 6, 26, (34, 31, 30), .75) for t in R(9).rand(20, 4)]); return o, raw(i)*.55, (-.14+.26*u, .04-.06*u, .02+.24*u), (.05-.08*u, 0, .03*S1(u*2)), lambda o: grains(o, k, 120, 25, 13, .6, .1, .85, .7, (150, 165, 180))
@scene('v25a')
def _(i, u, k, n): # where the steps went, it grows
    a = img(i); hs = a[..., 1]-np.maximum(a[..., 0], a[..., 2]); g = np.clip((hs+2)/16, 0, 1)*(Y > 220); fl = np.clip((a.max(2)-a.min(2)-60)/40, 0, 1)*(Y > 560)*(np.abs(X-285) > 70); g = np.clip(G(np.maximum(g, fl), 4)*1.5, 0, 1); d = np.clip((H-Y)/(H-300), 0, 1); f = np.clip((-.05+1.4*ease(seg(u, -.02, .62))-d+.06*ns(X*2, Y*2))/.16, 0, 1); z = 1-.9*(1-f)*g; o = rp(a, X, (Y-(1-f)*g*16).astype(f32), cv2.BORDER_REFLECT); dk = a.mean(2, keepdims=True)*f32([.34, .40, .46]); m = (g*(1-f))[..., None]; o = o*(1-m)+dk*m; o = rm(o, 4*g*S1(k*.16+Y*.012+X*.01), 0*X); return o, raw(i)*.9, (.04*S1(u*3), -.03+.05*u, .02+.70*u), (0, 0, .02*S1(u*4)), lambda o: sparks(o, k, 46, 28, lambda q: (W*q[0], H*(.15+.7*q[1])), lambda q: ((q[2]-.5)*2, -.9), 32, 1.2, .7, (150, 215, 250))
@scene('v25b')
def _(i, u, k, n): # on and on along the river
    a = img(i); w = np.clip((Y-590)/30, 0, 1)*np.clip((a[..., 0]-a[..., 2]-6)/30+(Y > 760), 0, 1); w = G(w, 4); p = np.clip((Y-590)/430, 0, 1); o = rm(a, 7*w*p*S1(Y*(.26-.16*p)-k*.45), 3*w*S1(X*.05+k*.3)); o = adv(o, 0, 5*(.2+float(p[:, 0].mean())), k, 24, w*.6); st = stars(i, k, 420)-a; return o+st, raw(i)*.92, (.05*S1(u*3), .02, .02+.66*u), (0, .02*u, .02*S1(u*3)), lambda o: sparks(o, k, 30, 29, lambda q: (W*q[0], H*(.3+.6*q[1])), lambda q: ((q[2]-.5)*2, -.6), 30, 1.1, .6, (200, 230, 230))
@scene('outro')
def _(i, u, k, n): # the trail comes to rest
    d = np.exp(-((Y-625)/90)**2)*ease(u)*.30; o = stars(i, k, 600)*(1+d[..., None]); return o, raw(i)*.9, (.04*S1(u*2-1), .10-.08*u, .02+.42*ease(u)), (0, .02-.03*u, .015*S1(u*2)), lambda o: grains(o, k, 26, 30, 3, 0, .6, .95, .35, (170, 150, 140))
@scene('v3')
def _(i, u, k, n): # the mountains sink, the land is drawn out wide and smooth
    a = img(i); e = ease(u*.95+.03); h = rows([0, 190, 820, 1023], [172, 178, 282, 284]); hw = h*(1+.55*e); d = X-288; r = np.abs(d); x = 288+np.sign(d)*np.where(r < hw, r*h/hw, h+(r-hw)); out = np.clip((r-hw+14)/40, 0, 1)*np.clip((Y-150)/30, 0, 1)*np.clip((840-Y)/40, 0, 1); y = Y-70*e*out; o = rp(a, x.astype(f32), y.astype(f32), cv2.BORDER_REFLECT)
    o = puff(o, k, [(288+(1 if t[0] > .5 else -1)*(130+120*t[1]), 200+520*t[1], int(t[2]*n)-10, (1 if t[0] > .5 else -1)*2.2, -.7, 30, 6, 30, (150, 178, 205), .6) for t in R(12).rand(16, 4)]); return o, raw(i)*.8, (.03*S1(u*2), .10-.10*u, .02+.40*u), (0, .05-.05*u, .02*S1(u*2-1)), lambda o: grains(o, k, 50, 41, 5, -.4, .2, .9, .4)
@functools.lru_cache(None)
def jets(i): # the fountains: what is brighter than what lies to its left and right; and the ground without them
    a = img(i); g = a.mean(2); v = 6+22*np.clip((Y-60)/500, 0, 1); q = blur(g-blur(g, 34, 3), 2, 20); m = G(np.clip((q-9)/12, 0, 1)*np.clip((760-Y)/60, 0, 1), 2); d = cv2.dilate(m, kern(15, 11)); w = np.clip(1-d*1.6, .002, 1)[..., None]; return np.clip(d*1.3, 0, 1), blur(a*w, 20, 4)/np.maximum(blur(w[..., 0], 20, 4)[..., None], 1e-3)
@scene('v4')
def _(i, u, k, n): # hollow after hollow throws out what it holds
    a = img(i); m, bg = jets(i); d = np.clip(Y/760, 0, 1); f = np.clip((-.05+1.6*ease(seg(u, -.5, .42))-d*.9-.15*(ns(X*.7, Y*.2)*.5+.5))/.20, 0, 1); f = np.maximum(f, np.clip((Y-300)/70, 0, 1)); mv = adv(a, .3, -9*float(.6), k, 18, m); s = m*f; o = a*(1-m[..., None])+bg*m[..., None]; o = o*(1-s[..., None])+np.maximum(mv, bg*.9)*s[..., None]
    o = puff(o, k, [(W*(.05+.9*t[0]), H*(.12+.5*t[1]**1.4), int(t[2]*n)-8, .8*(t[3]-.5), -3.2-2*t[3], 14+22*t[1], 4, 26, (150, 188, 220), .55) for t in R(7).rand(30, 4)]); return o, raw(i)*.9, (.05*S1(u*2), -.01-.04*u+.006*S1(k*2.1), .02+.44*u), (0, -.005, .03*S1(u*2-1)), lambda o: sparks(o, k, 150, 7, lambda q: (W*q[0], H*(.15+.6*q[1])), lambda q: ((q[2]-.5)*4, -9+6*q[3]), 20, 1.4, .8, (150, 195, 230))
@scene('v7')
def _(i, u, k, n): # the book opens beside the trail; its pages breathe
    a = img(i); m = np.clip((X-250)/90, 0, 1)*soft(300, 576, 330, 760, 34); w = S1(k*.16+X*.012-Y*.006); o = rm(a, 7*m*w, -13*m*np.clip(w+.3, 0, 2)); l = soft(260, 570, 340, 740, 60)*(.10+.16*ease(u)); o = o*(1+l[..., None]*f32([.8, 1., 1.05])); o = adv(o, 2.6, .5, k, 28, np.clip((330-Y)/80, 0, 1)*.6); return o, raw(i)*.75, (-.16+.30*u, .05-.08*u, .03+.34*u), (.07-.11*u, 0, -.03+.05*u), lambda o: grains(o, k, 80, 11, 6, -.3, .1, .9, .7, (110, 185, 240))
@scene('v12')
def _(i, u, k, n): # the sea of fire rises and falls
    a = img(i); m = np.clip((Y-330)/60, 0, 1)*np.clip((1-np.clip((Y-800)/40, 0, 1))+np.clip((180-X)/60, 0, 1), 0, 1); p = np.clip((Y-420)/500, 0, 1); o = rm(a, m*(4+10*p)*S1(k*.22+Y*.02), m*(6+22*p)*S1(k*.30-X*.012-Y*.018)); hot = np.clip((a[..., 1]-70)/70, 0, 1); hot = G(cv2.dilate(hot, kern(7, 7)), 5); o = adv(o, .8, -5.5, k, 16, hot*.9); o = adv(o, 2.0, -.5, k, 40, np.clip((400-Y)/80, 0, 1)); o = o*(1+hot*.22*S1(k*.8+ns(X*2, Y*2-k*5)*7))[..., None]; return o, raw(i)*.8, (.08*S1(u*3), .10-.12*u, .02+.42*u), (0, .02, .05*S1(u*3)), lambda o: sparks(o, k, 150, 15, lambda q: (W*q[0], H*(.3+.6*q[1])), lambda q: ((q[2]-.3)*5, -4-6*q[3]), 26, 1.7, 1.1, (70, 150, 250))
@scene('v13')
def _(i, u, k, n): # the lights swing merrily while the rock falls away under them
    a = img(i); m = soft(150, 560, 120, 240, 16); o = rm(a, 5*m*S1(k*.17+X*.02), 2*m*S1(k*.21+X*.03)); w = np.clip((a[..., 2]-a[..., 0]-40)/80, 0, 1)*(Y < 440); fl = 1-(.10+.55*ease(seg(u, .55, .95)))*(.5+.5*S1(k*1.7)*S1(k*.63)); o = o*(1-w*(1-fl))[..., None]; q = R(16).rand(26, 9)
    for j in range(len(q)):
        t = k-q[j, 0]*n*.9
        if t > 0: rock(o, a, q[j, 6], 150+200*q[j, 1]+(q[j, 2]-.6)*t, 440+190*q[j, 3]+.35*t+.16*t*t, 5+13*q[j, 5]**2, t*(.04+.1*q[j, 7]), 330, 560)
    return o, raw(i)*.9, (-.12+.22*u, .14-.32*ease(u), .02+.24*u), (.05-.08*u, -.03-.04*u, .05*S1(u*2-1)), lambda o: grains(o, k, 30, 16, 1, 3, .4, .95, .4, (130, 130, 130))
@scene('v17')
def _(i, u, k, n): # the last red goes out, the stars gather, and everything goes home
    st = stars(i, k, 640); a = img(i); g = st.mean(2); hp = np.clip((g-G(g, 2.2)-7)/14, 0, 1)*np.clip((640-Y)/40, 0, 1); f = np.clip((-.2+1.7*ease(seg(u, -.05, .9))-np.clip((640-Y)/640, 0, 1)*.0-.5*(ns(X*3, Y*3)*.5+.5))/.3, 0, 1); o = st*(1-hp*(1-f))[..., None]+G(a, 5)*(hp*(1-f))[..., None]; w = np.clip((a[..., 2]-a[..., 0]*.8-20)/60, 0, 1)*(Y < 770); o = o*(1+w*(.35-.85*ease(u)))[..., None]; d = raw(i); p = G(np.repeat(np.median(d, 1, keepdims=True), PW, 1), 9); g = ease((Y-690)/50); return o, (d*(1-g)+p*g)*.8, (-.08+.16*u, .10-.10*u, .02+.30*u), (.03-.05*u, .05-.06*u, .02*S1(u*2)), None
@scene('v18')
def _(i, u, k, n): # the moon comes up behind the dune, whole and full
    a = img(i); cr = np.interp(X[0], [0, 105, 192, 297, 401, 506, 576], [560, 543, 522, 502, 526, 560, 582]).astype(f32)[None]; e = ease(u*.93+.05); dy = 190*(1-e); sky = rp(a, X, np.clip(Y-dy, 0, H).astype(f32), cv2.BORDER_REPLICATE); q = cv2.GaussianBlur(a[:10].mean(0, keepdims=True), (0, 0), 60)*np.clip(1-(dy-Y)/520, .5, 1)[..., None]; st = rp(np.clip(a-G(a, 5)-3, 0, None), W-X, 88-np.abs((dy-Y) % 176-88), cv2.BORDER_REFLECT)*(Y < dy-3)[..., None]; e1 = np.clip((dy+14-Y)/14, 0, 1)[..., None]; sky = sky*(1-e1)+(q+st*.8)*e1; m = np.clip((cr-Y)/2.5, 0, 1)[..., None]; w = np.clip((Y-765)/10, 0, 1)*np.clip((865-Y)/10, 0, 1); land = rm(a, 3.5*w*S1(Y*.5-k*.35), 0*X); land = land*(.50+.50*e+w*0)[..., None]; pl = np.clip(1-np.hypot((X-215)/110, (Y-625)/95), 0, 1); land = rm(land, 5*pl*S1(k*.13+Y*.02), 0*X); dp = raw(i); dp = dp*(1-m[..., 0]*.97); return sky*m+land*(1-m), dp*.75, (.05*S1(u*2-1), .06-.06*u, .02+.24*u), (0, .02*u, .015*S1(u*2)), lambda o: grains(o, k, 26, 20, 2, -.2, .4, .9, .4, (215, 215, 210))
@scene('v20')
def _(i, u, k, n): # nothing holds them back: we simply go past it
    a = img(i); g = np.clip((Y-610)/30, 0, 1)*np.clip((np.abs(X-296)-26-.16*(Y-660))/36, 0, 1); o = adv(a, 2.8, .3, k, 28, g*.35); v = np.clip(ns(X*.7-k*8, Y*2.6)*.5+.05, 0, 1)*np.clip(1-np.abs(Y-610)/110, 0, 1)*.55; o = o*(1-v[..., None])+f32([150, 185, 215])*v[..., None]; return o, raw(i)*.95, (-.20+.42*ease(u), .02+.04*u, .02+.34*u), (.10-.19*ease(u), 0, .02*S1(u*2)), lambda o: grains(o, k, 90, 22, 9, -.3, .4, .9, .7, (140, 185, 220))
PALMS = ((146, 278, 1), (443, 300, -1)) # x, where the crown sits, which way it bows
@functools.lru_cache(None)
def plate(i): # the sky without the palms, and how much palm there is in every point
    a = img(i); near = np.clip(sum(np.clip((150-np.abs(X-x))/22, 0, 1)*(Y < y+150)+np.clip((34-np.abs(X-x))/12, 0, 1)*(Y >= y+150) for x, y, _ in PALMS)+((X < 16) | (X > 562))*(Y < 470), 0, 1); w = (1-near)+1e-7; q = blur(blur(a*w[..., None], 120, 24)/np.maximum(blur(w, 120, 24), 1e-9)[..., None], 12); g = np.clip((655-Y)/70, 0, 1); al = np.clip((np.abs(q-a).max(2)-9)/26, 0, 1)*(near > .02)*g*(X > 10)*(X < 566); al = al*np.clip(blur(al, 7)*14-1, 0, 1); return a*(1-(near*g)[..., None])+q*(near*g)[..., None], al
def bow(x0, yc, way, e): # a trunk is a line: from t = .3 and up it curves, the crown follows as it is; for every point: where on the straight palm it came from
    L = 690-yc; q = 6; t = np.linspace(0, L+190, 420); f = 1.62*e*np.clip((t/L-.46)/.54, 0, 1)**1.2; d = np.diff(t, prepend=0); px, py = x0+way*np.cumsum(np.sin(f)*d), 690-np.cumsum(np.cos(f)*d); y, x = np.mgrid[0:H+q:q, 0:W+q:q].astype(f32); r = np.abs((x[..., None]-px)*np.sin(f)*way-(y[..., None]-py)*np.cos(f))+.02*np.hypot(x[..., None]-px, y[..., None]-py)+1e6*(np.hypot(x[..., None]-px, y[..., None]-py) > 175)
    j = r.argmin(-1); far = r.min(-1) > 1e5; s = (x-px[j])*np.cos(f[j])+(y-py[j])*np.sin(f[j])*way; X0, Y0 = x0+s, 690-t[j]; X0[far] = -400; m = f32([[1/(q*C), 0, 0], [0, 1/(q*C), 0]]); up = lambda v: cv2.remap(v.astype(f32), X/q, Y/q, cv2.INTER_LINEAR); return up(X0), up(Y0), up(1-far.astype(f32))
@scene('v21a')
def _(i, u, k, n): # everything around the Book bows down
    a = img(i); o, al = plate(i); e = ease(seg(u, .02, .90))
    for j, (x0, yc, way) in enumerate(PALMS):
        x, y, on = bow(x0, yc, way, e+.03*S1(k*.16+j)*(.4+e)); m = rp(al*(np.abs(X-x0) < 147), x, y, cv2.BORDER_CONSTANT)*(on > .9995); o = o*(1-m[..., None])+rp(a, x, y)*m[..., None]
    g = np.clip((Y-640)/40, 0, 1)*np.clip((760-Y)/60, 0, 1)*np.clip((np.abs(X-290)-175)/40, 0, 1); o = rm(o, np.sign(288-X)*g*(14*e+3*S1(k*.2+X*.03)), g*8*e); r = np.hypot(X-290, (Y-680)/.6)
    for j in range(3): rr = ((k/44+j/3) % 1)*470+130; o = o+(np.exp(-((r-rr)/(18+rr*.07))**2)*np.clip(1-(rr-130)/470, 0, 1)*.14*np.clip((r-190)/80, 0, 1))[..., None]*f32([120, 190, 235])
    d = raw(i); g = ease((Y-600)/50); return o, (.10*(1-g)+np.minimum(d, 1)*g)*.85, (.10-.18*u, .02-.05*u, .02+.24*u), (-.04+.07*u, .01-.02*u, 0), lambda o: sparks(o, k, 60, 23, lambda q: (W*q[0], H*(.1+.8*q[1])), lambda q: ((q[2]-.5), -.6), 36, 1.0, .8, (150, 210, 245))
@scene('v21b')
def _(i, u, k, n): # the wind bows all of the grass; the stones stand stiff
    a = img(i); st = soft(70, 505, 300, 520, 3)*(a.mean(2) < 62); st = G(cv2.dilate(st.astype(f32), kern(7, 7)), 2); g = np.clip((Y-392)/24, 0, 1)*(1-st); p = np.clip((Y-380)/640, 0, 1); w = S1(k*.30-X*.010-Y*(.055-.040*p)); w2 = np.clip(w, 0, 1)**2; o = rm(a, g*(4+34*p)*(.25+.75*w2), g*(2+16*p)*w2); o = o*(1+g*(.55*w2-.12))[..., None]; return o, raw(i)*.85, (-.16+.32*u, .04-.06*u, .02+.42*u), (.06-.10*u, 0, .02*S1(u*2)), lambda o: grains(o, k, 90, 24, 12, .3, .35, .95, .6, (180, 190, 200))
@scene('v24')
def _(i, u, k, n): # the ground cracks open toward the horizon
    a = img(i); w = np.clip((a[..., 2]-a[..., 0]-55)/60, 0, 1)*(Y > 528); w = G(cv2.dilate(w, kern(3, 3)), 1.2); d = np.clip((Y-528)/(H-528), 0, 1); f = np.clip((-.05+1.3*ease(seg(u, -.05, .62))-d**.7+.05*ns(X*3, Y*3))/.10, 0, 1); dk = a.mean(2, keepdims=True)*f32([.18, .17, .17]); o = a*(1-w[..., None])+w[..., None]*(dk*(1-f[..., None])+a*(f*(1+.30*S1(k*.45+ns(X*2, Y*2)*8)))[..., None]); o = o+G(w*f, 16)[..., None]*f32([20, 40, 190])*.6
    o = adv(o, 1.6, -.6, k, 40, np.clip((500-Y)/80, 0, 1)); return o, raw(i)*.9, (.03*S1(k*.9)*(1-u), .06-.06*u, .02+.50*u), (0, 0, .03*S1(u*3)), lambda o: sparks(sparks(o, k, 60, 27, lambda q: (W*q[0], H*(.5+.45*q[1])), lambda q: ((q[2]-.5)*3, -3-4*q[3]), 26, 1.5, 1., (60, 120, 250)), k, 90, 37, lambda q: (W*q[0], H*q[1]), lambda q: (1.2, 2.2+q[3]), 36, 1.3, .45, (150, 150, 155))
@scene('v9')
def _(i, u, k, n): # along the trail to the open door: the light is on, someone is expected home
    a = img(i); w = np.clip((G(a.max(2), 3) < 74).astype(f32), 0, 1)*np.clip((Y-650)/30, 0, 1)*np.clip((300-X)/40, 0, 1); w = G(w, 5); o = rm(a, 3.5*w*S1(Y*.22-k*.32+X*.02), 2*w*S1(X*.05+k*.22)); l = np.clip((a[..., 2]-a[..., 0]*1.0-60)/90, 0, 1)*np.clip((Y-400)/20, 0, 1)*np.clip((572-Y)/10, 0, 1); f = ease(seg(u, .0, .7)); o = o*(1-l*(1-f)*.75)[..., None]; o = shine(o, 292, 500, 70, .22*f); o = shine(o, 292, 590, 110, .13*f)
    t = np.clip((420-Y)/60, 0, 1); o = rm(o, 5*t*S1(k*.12+X*.012+Y*.01), 2.5*t*S1(k*.15+X*.03)); d = raw(i); q = small(d); lim = float(np.percentile(q[420:520, 430:520], 60)); lp = float(np.percentile(q[180:300, 20:70], 50)); up = np.clip((390-Y)/60, 0, 1); R_ = ease((X-290)/100)*up; L_ = ease((315-X)/90)*np.clip((290-Y)/60, 0, 1); d = d*(1-R_)+lim*R_; d = d*(1-L_)+lp*L_; return o, d*.95, (.05-.05*u, .03-.02*u, .02+.52*ease(u*.97+.02)), (-.02+.02*u, .0, .02*S1(u*3)), lambda o: sparks(o, k, 34, 13, lambda q: (W*q[0], H*(-.05+.8*q[1])), lambda q: (-.8+1.6*q[2], 2.4+q[3]), 44, 2.4, .75, (190, 185, 240))
@functools.lru_cache(None)
def jar(i): # the vessel, and how it looks as plain clay
    a = small(img(i)); y_, x_ = np.mgrid[:H, :W].astype(f32); gold = (a[..., 2]-a[..., 0] > 52) & (a[..., 1] > 60); yy = np.arange(344, 854); q = np.zeros((H, W), f32) # its outline is known by hand; within a few points of it the edge of the gold decides
    Py = [344, 366, 372, 400, 430, 455, 480, 510, 550, 600, 650, 700, 750, 800, 830, 845, 853]; E = [np.interp(yy, Py, p) for p in ([224, 229, 173, 163, 171, 167, 156, 147, 141, 140, 143, 149, 159, 171, 181, 213, 267], [352, 349, 411, 417, 412, 416, 424, 432, 437, 439, 436, 429, 421, 411, 403, 380, 340])]
    for side in (0, 1):
        for j, y in enumerate(yy):
            c = int(E[side][j]); x = np.flatnonzero(gold[y, c-9:c+10])
            if len(x): E[side][j] = c-9+(x[-1] if side else x[0])
        E[side][30:] = cv2.GaussianBlur(np.array([np.median(E[side][max(0, j-6):j+7]) for j in range(len(yy))])[None], (0, 0), 2)[0][30:]
    for j, y in enumerate(yy): q[y, int(round(E[0][j])):int(round(E[1][j]))+1] = 1
    body = big(cv2.erode((q > 0).astype(np.uint8), np.ones((13, 13), np.uint8)).astype(f32))*((Y > 486) | (np.abs(X-290) < 50+np.clip(Y-400, 0, 90)*.9)) # inside it everything belongs to the vessel, smoke and all
    I = img(i); near = big(cv2.dilate((q > 0).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(f32)); amber = np.clip((I[..., 2]-I[..., 0]-26)/34, 0, 1)*near*np.clip((848-Y)/14, 0, 1); al = np.maximum(amber, body); c = cv2.morphologyEx((small(al) > .4).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); c = cv2.connectedComponents(c)[1]; low = cv2.morphologyEx((c == c[650, 200]).astype(np.uint8), cv2.MORPH_OPEN, np.ones((41, 41), np.uint8)); c = np.where(y_ > 560, cv2.dilate(low, np.ones((3, 3), np.uint8)), c == c[650, 200]).astype(f32); al = np.clip(G(al*np.clip(big(c)*1.4, 0, 1), .8), 0, 1) # one vessel, no loose pieces
    l = I[..., 2]*.6+I[..., 1]*.4; ink = cv2.dilate(((l < 120) | (I[..., 0] > 95)).astype(np.uint8), kern(5)).astype(f32)*(body > .5)*(Y > 420); w = np.clip(al-ink, 0, 1); lf = None
    for g in (120, 60, 28, 12): t = blur(w, g, 4); z = blur(l*w, g, 4)/np.maximum(t, 1e-4); c = np.clip(t*3, 0, 1); lf = z if lf is None else lf*(1-c)+z*c # from far to near
    lf = G(lf, 4); fi = np.where(ink > .5, 0, l-lf); fi = G(fi, .5) # the light on the glass becomes the light on the clay
    r = np.abs(X-290)/np.interp(Y, [344, 480, 600, 853], [80, 136, 152, 110]); s = (.30+.62*np.clip(lf/175, 0, 1.15)**1.3)*(1.10-.62*np.clip(r, 0, 1)**2.2)*(1.12-.34*np.clip((Y-480)/370, 0, 1))+.030*ns(X*1.3, Y*9)+.040*ns(X*2, Y*2)+.022*ns(X*9, Y*9); return al, np.clip(f32([44, 82, 150])*s[..., None]+fi[..., None]*f32([.12, .20, .30]), 0, 255)
@scene('v23')
def _(i, u, k, n): # the light passes over the closed vessel, and shows what it hides
    a = img(i); m, clay = jar(i); f = np.clip((-.10+1.35*ease(seg(u, .08, .62))-(Y-350)/500+.05*ns(X*2, Y*2))/.22, 0, 1); s = np.clip((88-a.max(2))/40, 0, 1)*m*(Y > 430)*(np.abs(X-291) < 120); s = G(cv2.dilate(s.astype(f32), kern(9, 9)), 5); o = rm(a, s*(8*S1(k*.17+Y*.030)+4*S1(k*.29+Y*.07+X*.03)), s*(7*S1(k*.15+X*.035)-3)); j = o*f[..., None]+clay*(.74+.26*ease(u))*(1-f[..., None])
    o = o*(1-m[..., None])+j*m[..., None]; b = np.clip(1-np.abs(X-291)/150, 0, 1)*np.clip((Y+40)/200, 0, 1); o = o*(1-(1-ease(seg(u, -.1, .35)))*.30*np.clip(b*2, 0, 1))[..., None]; return o, cv2.GaussianBlur(cv2.dilate(raw(i), kern(5)), (0, 0), 1.2)*.8, (-.13+.24*u, .05-.06*u, .02+.26*u), (.06-.10*u, 0, .02*S1(u*2)), lambda o: sparks(o*(1-.93*ease((np.abs(X-288)-196)/92))[..., None], k, 60, 26, lambda q: (291+200*(q[0]-.5), H*.7*q[1]), lambda q: ((q[2]-.5)*1.2, .8+q[3]), 34, 1.1, .7, (150, 195, 225))
TILE, LAP = 640, 110
@functools.lru_cache(None)
def layers(what): # the four ledges stand on each other: the first at the bottom, the last at the top
    I = [(img if what == 'a' else raw)(j) for j in ('l4', 'l3', 'l2', 'l1')]; TL, LP = int(round(TILE*C)), int(round(LAP*C)); h = TL*4-LP*3; o = np.zeros((h, PW)+I[0].shape[2:], f32); w = np.zeros((h, 1)+(1,)*(I[0].ndim-2), f32)
    for j, q in enumerate(I): y = j*(TL-LP); q = q[:TL]; e = np.ones(TL, f32); e[:LP] = np.linspace(0, 1, LP) if j else 1; e[-LP:] = np.linspace(1, 0, LP) if j < 3 else 1; e = e.reshape((TL,)+(1,)*(q.ndim-1)); o[y:y+TL] += q*e; w[y:y+TL] += e
    return o/np.maximum(w, 1e-3)
@scene('v19')
def _(i, u, k, n): # layer upon layer: the same tree as a sprout, young, full grown and old
    S, D = layers('a'), layers('d'); h = S.shape[0]/C; e = .92*u+.08*ease(u); y0 = (h-H)*(1-e); q = lambda I: cv2.warpAffine(I, f32([[1, 0, 0], [0, 1, -y0*C]]), (PW, PH), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); a, d = q(S), q(D); y = Y+y0; g = np.clip((d-.35)/.2, 0, 1); o = rm(a, 3*g*S1(k*.16+y*.02), 0*X); return o, d*.7, (.10*S1(u*3.1-1.5), 0, .06+.10*S1(u*3)), (-.05*S1(u*3.1-1.5), 0, .02*S1(u*4)), lambda o: sparks(o, k, 40, 21, lambda q: (W*q[0], H*q[1]), lambda q: (1.5+q[2], 9+4*q[3]), 24, 2.2, .7, (60, 140, 215))
