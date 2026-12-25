# Birds on their way home, far away, laid into the finished frames of verse 17 (and the first of verse 18).  fugle.py FOLDER id:frames ...
import sys, numpy as np, cv2
I = sys.argv[1]; L = [(x.split(':')[0], int(x.split(':')[1])) for x in sys.argv[2:]]; q = np.random.RandomState(20); K = 4
B = [(-20-210*q.rand()-26*j, 215+q.randn()*34+j*7, 5.6+.7*q.rand(), -.35+.5*q.rand(), 10+4.5*q.rand(), q.rand()*6, .62+.16*q.rand()) for j in range(13)]
def wing(s, f): # one half of a gliding bird: thick at the body, thin at the tip
    a = np.float32([[0, -.07], [.30, -.16-.34*f], [.62, -.10-.62*f], [1.0, .10-.50*f], [.60, .02-.44*f], [.30, .06-.16*f], [0, .13]]); return a*s
t = 0
for i, n in L:
    for k in range(n):
        p = f'{I}/{i}/{k:04d}.png'; o = cv2.imread(p).astype(np.float32); H, W = o.shape[:2]; m = np.zeros((H*K, W*K), np.uint8)
        for x, y, vx, vy, s, ph, w in B:
            cx, cy = x+vx*t+6*np.sin(t*.05+ph), y+vy*t+5*np.sin(t*.09+ph); g = np.sin(t*w+ph)*(.55+.45*np.sin(t*.06+ph*2)) # they beat, then glide a little
            if not -30 < cx < W+30: continue
            for d in (-1, 1): a = wing(s, g); a[:, 0] = a[:, 0]*d*(.94-.16*abs(g)); cv2.fillPoly(m, [np.int32((a+[cx, cy])*K*8)], 255, cv2.LINE_AA, 3)
            cv2.ellipse(m, (int(cx*K*8), int((cy+s*.02)*K*8)), (int(s*.34*K*8), int(s*.10*K*8)), 6, 0, 360, 255, -1, cv2.LINE_AA, 3)
        a = cv2.GaussianBlur(cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA), (0, 0), .55).astype(np.float32)[..., None]/255*.9; cv2.imwrite(p, (o*(1-a)+np.float32([26, 14, 10])*a).clip(0, 255).astype(np.uint8)); t += 1
