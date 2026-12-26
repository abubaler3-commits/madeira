# Evens out the made pictures: the painter works in groups of four, so sharpness beats and the flight jerks at the joints of the groups.
#  jaevn.py IN OUT id…        the same sharpness from picture to picture
#  jaevn.py gang IN OUT.json  how long each step should last, so that the flight has an even pace (read by tur.py)
import sys, os, glob, json, cv2, numpy as np
from multiprocessing import Pool
f32 = np.float32; files = lambda d, i: sorted(glob.glob(f'{d}/{i}/*.jpg'))
half = lambda o: cv2.resize(o.astype(f32), (540, 960), interpolation=cv2.INTER_AREA)[60:600]; lap = lambda q: float(np.abs(cv2.Laplacian(cv2.cvtColor(np.clip(q, 0, 255), cv2.COLOR_BGR2GRAY), cv2.CV_32F)).mean()); sharp = lambda o: lap(half(o))
def even(A, B, i):
    F = files(A, i); os.makedirs(f'{B}/{i}', exist_ok=True); L = np.array([sharp(cv2.imread(x)) for x in F]); n = len(F); k = np.arange(n)
    m = np.array([np.median(L[max(0, j-4):j+5]) for j in k]); w = np.exp(-.5*((k[:, None]-k)/2.6)**2); s = (w*m).sum(1)/w.sum(1); g = np.clip(s/L, .84, 1.22); R = []
    for j, x in enumerate(F):
        o = cv2.imread(x).astype(f32); d = o-cv2.GaussianBlur(o, (0, 0), 2.2); p, e = half(o), half(d); lo, hi = -.5, .8
        for _ in range(9): a = (lo+hi)/2; lo, hi = (a, hi) if lap(p+a*e) < g[j]*L[j] else (lo, a)
        q = np.clip(np.rint(o+a*d), 0, 255).astype(np.uint8); R.append(sharp(q)); cv2.imwrite(f'{B}/{i}/{j:04d}.jpg', q, [1, 96])
    R = np.array(R); b = lambda v: round(float(np.abs(v/s-1)[1:-1].mean()), 3); print(i, 'beat before', b(L), 'after', b(R), flush=True)
def pace(a):
    A, i = a; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); G = [cv2.resize(cv2.imread(x, 0), (216, 384), interpolation=cv2.INTER_AREA) for x in files(A, i)]
    M = np.array([np.sort(np.linalg.norm(D.calc(p, q, None)[:230], axis=2).ravel())[::7].mean() for p, q in zip(G, G[1:])])+.05; k = np.arange(len(M))
    m = np.array([np.median(M[max(0, j-4):j+5]) for j in k]); w = np.clip(M/m, .62, 1.9)**.85; c = np.r_[0, np.cumsum(w)]/w.sum(); v = M/w; r = lambda v: round(float(np.abs(v/m-1).mean()), 3); return i, [round(float(x), 5) for x in c], r(M), r(v/np.median(v/m))
if __name__ == '__main__':
    cv2.setNumThreads(1)
    if sys.argv[1] == 'gang':
        A = sys.argv[2]
        with Pool(4) as p: R = p.map(pace, [(A, i) for i in sorted(os.listdir(A))], chunksize=1)
        json.dump({r[0]: r[1] for r in R}, open(sys.argv[3], 'w')); print(*(f'{r[0]} {r[2]}>{r[3]}' for r in R))
    else: [even(sys.argv[1], sys.argv[2], i) for i in sys.argv[3:]]
