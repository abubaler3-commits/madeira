# A camera that really flies through a picture: the picture is folded out in depth and drawn again from every new place.
import functools, numpy as np, numba as nb, cv2
@nb.njit(cache=True, fastmath=True)
def raster(px, py, pz, col, W, H, out, zb, TEAR): # px,py: where each point lands on the screen, pz: distance; the nearest surface wins
    h, w = px.shape
    for i in range(h-1):
        for j in range(w-1):
            for t in range(2):
                if t == 0: a, b, c, d, e, f = i, j, i, j+1, i+1, j
                else: a, b, c, d, e, f = i+1, j+1, i+1, j, i, j+1
                z0, z1, z2 = pz[a, b], pz[c, d], pz[e, f]
                if z0 < .02 or z1 < .02 or z2 < .02: continue
                if max(z0, z1, z2) > TEAR*min(z0, z1, z2): continue # a torn edge: what opens up behind it is filled afterwards from the far side
                x0, y0, x1, y1, x2, y2 = px[a, b], py[a, b], px[c, d], py[c, d], px[e, f], py[e, f]
                mx, Mx, my, My = min(x0, x1, x2), max(x0, x1, x2), min(y0, y1, y2), max(y0, y1, y2)
                if Mx < 0 or My < 0 or mx > W-1 or my > H-1: continue
                D = (y1-y2)*(x0-x2) + (x2-x1)*(y0-y2)
                if D <= 1e-9 and D >= -1e-9: continue
                X0, X1, Y0, Y1 = max(0, int(np.ceil(mx))), min(W-1, int(Mx)), max(0, int(np.ceil(my))), min(H-1, int(My))
                for y in range(Y0, Y1+1):
                    for x in range(X0, X1+1):
                        u = ((y1-y2)*(x-x2) + (x2-x1)*(y-y2))/D; v = ((y2-y0)*(x-x2) + (x0-x2)*(y-y2))/D; q = 1-u-v
                        if u < -1e-4 or v < -1e-4 or q < -1e-4: continue
                        z = 1/(u/z0 + v/z1 + q/z2)
                        if z < zb[y, x]:
                            zb[y, x] = z
                            for k in range(3): out[y, x, k] = (u*col[a, b, k]/z0 + v*col[c, d, k]/z1 + q*col[e, f, k]/z2)*z
PAD = 96
def crisp(n, k=9): # the edges of things are made sharp in depth: every point belongs either to the near side or to the far side
    e = np.ones((k, k), np.uint8); lo, hi = cv2.erode(n, e), cv2.dilate(n, e); r = (hi+.03)/(lo+.03); m = np.where(n > (lo+hi)/2, hi, lo); w = np.clip((r-1.35)/.25, 0, 1); n = n*(1-w) + m*w; d = cv2.dilate(n, np.ones((5, 5), np.uint8)); return np.where((d+.03) > 1.3*(n+.03), d, n) # the rim of a thing goes with the thing
@nb.njit(cache=True)
def runs(v, z, src, ln): # along every line: where an open stretch takes its picture from (mirrored in from the far side) and how long it is
    h, w = v.shape
    for y in range(h):
        x = 0
        while x < w:
            if v[y, x]: x += 1; continue
            a = x
            while x < w and not v[y, x]: x += 1
            b = x; L, R = a > 0, b < w; n = b-a # open from a to b-1
            zl = 0.; zr = 0.
            for k in range(1, 7):
                if a-k >= 0 and v[y, a-k]: zl = max(zl, z[y, a-k])
                if b+k-1 < w and v[y, b+k-1]: zr = max(zr, z[y, b+k-1])
            left = L and (not R or zl >= zr); e = a-1 if left else b; s = -1 if left else 1
            if not L and not R: continue
            m = 0; q = e; ze = max(zl if left else zr, 1e-3) # how far the far side reaches
            while 0 <= q < w and v[y, q] and z[y, q] > .45*ze and m < 400: m += 1; q += s
            for i in range(a, b):
                d = (i-a) if left else (b-1-i); d = d % (2*m) if m > 0 else 0
                if d >= m: d = 2*m-1-d
                src[y, i] = e + s*max(d, 0); ln[y, i] = n if (L and R) else n*1.5
def fill(o, zb): # what opens up behind things is a mirrored continuation of what lies there, taken along the shorter way
    v = zb < 1e8; v &= cv2.blur(v.astype(np.float32), (5, 5)) > .45; h, w = v.shape
    if not v.any(): return o
    z = np.where(v, zb, 0).astype(np.float32); A = np.full((h, w), -1, np.int32); la = np.full((h, w), 1e9, np.float32); B = np.full((w, h), -1, np.int32); lb = np.full((w, h), 1e9, np.float32); runs(v, z, A, la); runs(v.T.copy(), z.T.copy(), B, lb); B, lb = B.T, lb.T
    y, x = np.mgrid[:h, :w]; H = o[y, np.maximum(A, 0)]; V = o[np.maximum(B, 0), x]; t = np.clip((la-lb)/np.maximum(np.minimum(la, lb), 1)*1.2+.5, 0, 1); t = cv2.GaussianBlur(t.astype(np.float32), (0, 0), 4)[..., None]; q = np.where(v[..., None], o, H*(1-t) + V*t)
    big = z.max(); S = o*v[..., None]; w = v.astype(np.float32)*(z > .5*big); L = [(S*(z > .5*big)[..., None], w)] # an open sky is simply sky
    for _ in range(7): c, e = L[-1]; L.append(tuple(cv2.resize(cv2.GaussianBlur(p, (5, 5), 1.1), (max(1, e.shape[1]//2), max(1, e.shape[0]//2)), interpolation=cv2.INTER_AREA) for p in (c, e)))
    G = L[-1][0]/np.maximum(L[-1][1], 1e-6)[..., None]
    for c, e in L[-2::-1]: G = cv2.resize(G, (e.shape[1], e.shape[0]), interpolation=cv2.INTER_LINEAR); f = np.clip(e*1.5, 0, 1)[..., None]; G = G*(1-f) + c/np.maximum(e, 1e-6)[..., None]*f
    zs = np.where(la < lb, z[y, np.maximum(A, 0)], z[np.maximum(B, 0), x]); sky = cv2.GaussianBlur((zs > .5*big).astype(np.float32), (0, 0), 5)[..., None]; q = np.where(v[..., None], o, q*(1-sky) + G*sky)
    n = cv2.dilate((~v).astype(np.float32), np.ones((3, 3))); m = cv2.GaussianBlur(n, (0, 0), 1.0)[..., None]; return q*(1-m) + cv2.GaussianBlur(q, (0, 0), 3.2)*m # soft: the generator draws the detail
STRETCH = False # True: beyond its edge the picture is drawn out softly instead of mirrored
def draw_out(v, n, m, b=None): # v runs from -m to n+m and comes out between 0 and n: the pace changes softly within b of the edge
    b = b or 1.3*m; k = (b+m)/b; f = lambda d: b*(1-np.maximum(1-d/(b+m), 0)**k); return np.where(v > n-b, n-b+f(np.maximum(v-n+b, 0)), np.where(v < b, b-f(np.maximum(b-v, 0)), v)).astype(np.float32)
@functools.lru_cache(4)
def edge_maps(H, W, P): return np.meshgrid(draw_out(np.arange(-P, W+P, dtype=np.float32), W-1, P), draw_out(np.arange(-P, H+P, dtype=np.float32), H-1, P))
def view(rgb, near, pos=(0, 0, 0), yaw=0, pitch=0, roll=0, far=30, foc=1.0, ss=1, tear=1.06, open_=False): # rgb: H W 3 float, near: 0 (sky) .. 1; pos: metres to the right, up, forward, where the nearest point lies 1 away
    H, W = near.shape; P = PAD; C = cv2.copyMakeBorder(rgb, P, P, P, P, cv2.BORDER_REFLECT).astype(np.float32); N = cv2.copyMakeBorder(near, P, P, P, P, cv2.BORDER_REPLICATE)
    if STRETCH: C, N = (cv2.remap(q.astype(np.float32), *edge_maps(H, W, P), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for q in (rgb, near))
    Z = (1/(N*(1-1/far) + 1/far)).astype(np.float32); F = foc*W; y, x = np.mgrid[-P:H+P, -P:W+P].astype(np.float32); X, Y = (x-W/2)/F*Z - pos[0], (y-H/2)/F*Z + pos[1]; Q = Z - pos[2]
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    X, Q = X*cy - Q*sy, X*sy + Q*cy; Y, Q = Y*cp + Q*sp, -Y*sp + Q*cp; X, Y = X*cr - Y*sr, X*sr + Y*cr
    q = np.maximum(Q, 1e-3); px, py = (X/q*F + W/2)*ss, (Y/q*F + H/2)*ss; w, h = W*ss, H*ss; o = np.zeros((h, w, 3), np.float32); zb = np.full((h, w), 1e9, np.float32); raster(px, py, Q, C, w, h, o, zb, tear)
    if open_: return o, zb
    return fill(o, zb) if (zb > 1e8).any() else o
