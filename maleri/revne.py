# The sky splits open (verse 1): a jagged rift, and behind it the depth that verse 2 flies into.  revne.py IN.png BEHIND.png OUT.png
import sys, cv2, numpy as np
def revne(f, behind, grow=1.0, push=1.0): # f and behind: pictures 0..1; grow: how far the sky has opened; push: how close the depth behind has come
    H, W = f.shape[:2]; K = 3; r = np.random.RandomState(12); HZ = 598; tip = HZ*min(1, .25+1.3*grow); wide = min(1, grow)**.8 # HZ: the horizon in the picture
    def crack(p, q, rough, n=7):
        L = [np.float32(p), np.float32(q)]
        for k in range(n):
            o = [L[0]]
            for a, b in zip(L, L[1:]): d = b-a; o += [(a+b)/2 + np.float32([-d[1], d[0]])*r.randn()*rough*(.93**k), b]
            L = o
        return np.array(L)
    def noise(c, s, a=1.0): q = np.random.RandomState(s); return sum(cv2.resize(q.rand(int(c*2**k*H/W*a)+3, c*2**k+3).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)*.5**k for k in range(6))/1.97
    m = np.zeros((H*K, W*K), np.uint8); thin = np.zeros_like(m)
    def edge(s, w): # broken like a shell: straight pieces and sharp corners
        y = np.r_[-30, np.sort(r.uniform(-10, HZ-30, 15)), HZ-3]; u = np.clip(y/HZ, 0, 1); x = 300 + 16*np.sin(u*5) + s*(w*wide*np.clip(1-y/tip, 0, 1)**.62*(1+.30*r.uniform(-1, 1, len(y))) + 3*(y < tip+20)); P = np.float32(np.c_[x, y]); o = [P[0]]
        for a, b in zip(P, P[1:]): o += list(crack(a, b, .045, 4)[1:])
        return np.array(o)
    L, R = edge(-1, 150), edge(1, 165); c = L; T2 = np.zeros_like(m)
    cv2.fillPoly(m, [np.int32(np.vstack([L, R[::-1]])*K)], 255, cv2.LINE_AA); cv2.fillPoly(T2, [np.int32((np.vstack([L, R[::-1]])+np.float32([9, 7]))*K)], 255, cv2.LINE_AA)
    for S, s in ((L, -1), (R, 1)):
        for k in range(7): # smaller cracks run out into the sky on both sides
            i = int(len(S)*(.06+.11*k)); p = S[i]; q = p + np.float32([s*(60+130*r.rand()), -30+110*r.rand()]); b = crack(p, q, .17, 6)
            for a, z, u in list(zip(b, b[1:], np.linspace(1, .1, len(b))))[:int(len(b)*np.clip(grow*2.2-.25*k, 0, 1))]: cv2.line(thin, tuple(int(v) for v in a*K), tuple(int(v) for v in z*K), 255, max(1, int(3.6*u*(1-.5*k/9))), cv2.LINE_AA)
    m, thin, T2 = (cv2.resize(q, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)/255 for q in (m, thin, T2)); G = lambda q, s: cv2.GaussianBlur(q, (0, 0), s)
    Y = np.linspace(0, 1, H, dtype=np.float32)[:, None]; sky = np.clip((HZ+3-np.arange(H, dtype=np.float32))/5, 0, 1)[:, None]; m *= sky; thin *= sky
    z = 1.02*push; B = cv2.warpAffine(behind, np.float32([[z, 0, 300-292*z], [0, z, 235-395*z]]), (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
    core = (B*1.18+.01) + np.float32([.35, .62, .9])*(np.exp(-((HZ-np.arange(H, dtype=np.float32))/90)**2)[:, None, None])*.42 # brightest where it meets the land
    wall = np.clip(m-T2, 0, 1); core = core*(1-wall[..., None]) + (f*1.1+np.float32([.10, .30, .48]))*wall[..., None] # the thickness of the broken sky
    o = f*(1-.30*wide*sky[..., None]*(1-m[..., None])) # the rest of the sky is darker than the light behind it
    rim = np.clip(G(m, 2.2)-m, 0, 1)*sky; o = o*(1-m[..., None]) + core*m[..., None] + rim[..., None]*np.float32([.42, .74, 1.0])*1.15 + thin[..., None]*np.float32([.55, .82, 1.0])*.9
    lum = core.mean(2)*m; src = lum*1.1 + rim*.8 + thin*.5
    for s, a in ((5, .11), (18, .12), (60, .20), (150, .34)): o += G(src, s)[..., None]*np.float32([.50, .76, 1.0])*a*(sky*.9+.1)[..., None]
    z = np.zeros_like(m); q = (lum+rim)*(.45+.9*noise(16, 9, .25)) # rays fall from the opening
    for k in range(60): t = 1+k*.022; z += cv2.warpAffine(q, np.float32([[t, 0, 300*(1-t)], [0, t, 0]]), (W, H))*(.955**k)
    o += (z/z.max())[..., None]*np.float32([.55, .78, 1.0])*.30*wide*np.clip((Y-.12)*3, 0, 1)[..., None]
    x = np.linspace(-1, 1, W, dtype=np.float32)[None]; ground = (1-sky)*np.exp(-((x-.04)/(.34+1.1*np.clip(Y-.58, 0, 1)))**2)*np.exp(-np.clip(Y-.585, 0, 1)*2.6); o = o*(1+wide*ground[..., None]*np.float32([1.0, .95, .9])*.95) # and light the dunes
    o = np.where(o > .8, .8+.2*np.tanh((o-.8)/.2*.9), o); return (o*255).clip(0, 255)
if __name__ == '__main__': cv2.imwrite(sys.argv[3], revne(cv2.imread(sys.argv[1]).astype(np.float32)/255, cv2.imread(sys.argv[2]).astype(np.float32)/255))
