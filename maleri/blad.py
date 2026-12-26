# Verse 8: the paper is wiped clean of thin cracks, the ink stains stay until they blow away.  blad.py ENLARGED_IN ENLARGED_OUT [k...]
import sys, os, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
I, O = sys.argv[1:3]; cv2.setNumThreads(1); os.makedirs(O, exist_ok=True); E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
_x, _y = np.meshgrid(np.linspace(0, 1, 540, dtype=np.float32), np.linspace(0, 1, 960, dtype=np.float32)); C = [0, 15, 45, 60, 75, 92]
def ground(f, k): # the room behind the page melts into soft light: no shapes in it
    a, b = np.interp(k, C, (.12, .13, .155, .185, .19, .20)), np.interp(k, C, (.32, .335, .36, .38, .40, .42)); e = a+(_x-.5)*2*(b-a); m = np.clip((e-.012-_y)/.022, 0, 1)*np.clip((_x-.40)/.10, 0, 1); s = cv2.resize(f, (540, 960), interpolation=cv2.INTER_AREA).astype(np.float32); w = np.clip((e-_y)/.01, 0, 1)*np.clip((_x-.2)/.1, 0, 1)+1e-3
    q = np.dstack([cv2.GaussianBlur(s[..., c]*w, (0, 0), sigmaX=60, sigmaY=34) for c in range(3)])/cv2.GaussianBlur(w, (0, 0), sigmaX=60, sigmaY=34)[..., None]; m = cv2.resize(m, (1080, 1920))[..., None]; return f*(1-m)+(cv2.resize(q, (1080, 1920))+np.random.RandomState(k).randn(1920, 1080, 1)*1.5)*m
def one(k):
    f = np.clip(ground(cv2.imread(f'{I}/{k:04d}.jpg'), k), 0, 255).astype(np.uint8); s = cv2.resize(f, (540, 960), interpolation=cv2.INTER_AREA); q = cv2.morphologyEx(s, cv2.MORPH_CLOSE, E(17)); q = cv2.GaussianBlur(cv2.medianBlur(q, 11).astype(np.float32), (0, 0), 3) # paper without anything thinner than about 30 pixels
    lum = cv2.GaussianBlur(q.mean(2), (0, 0), 6); m = np.clip((lum-70)/50, 0, 1); big = cv2.morphologyEx(cv2.cvtColor(s, cv2.COLOR_BGR2GRAY), cv2.MORPH_CLOSE, E(9)).astype(np.float32); m *= 1-cv2.GaussianBlur(cv2.dilate((q.mean(2)-big > 26).astype(np.float32), E(13)), (0, 0), 3) # not over the stains themselves
    g = cv2.GaussianBlur(cv2.cvtColor(s, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1); edge = np.abs(q.mean(2)-cv2.GaussianBlur(q.mean(2), (0, 0), 14)); m *= np.clip(1-(edge-9)/14, 0, 1) # and not over the fold and the rim of the page
    u = lambda a: cv2.resize(a, (1080, 1920), interpolation=cv2.INTER_CUBIC); fib = cv2.GaussianBlur(np.random.RandomState(7).randn(1920, 1080).astype(np.float32), (0, 0), sigmaX=2.6, sigmaY=.8)*5+cv2.GaussianBlur(np.random.RandomState(8).randn(1920, 1080).astype(np.float32), (0, 0), .8)*3
    m = np.clip(u(m), 0, 1)[..., None]; o = f*(1-m)+(u(q)+fib[..., None])*m; cv2.imwrite(f'{O}/{k:04d}.jpg', np.clip(o, 0, 255).astype(np.uint8), [1, 95])
K = [int(x) for x in sys.argv[3:]] or range(len(os.listdir(I)))
with ThreadPoolExecutor(3) as p: list(p.map(one, K))
