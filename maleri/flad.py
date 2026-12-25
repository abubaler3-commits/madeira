# Two finishing touches.  flad.py jord PAINTED GUIDE: verse 3, once the mountains sink the far ground is our own flat plain, so that no new mountains rise behind | flad.py himmel PAINTED y_full y_none [frames to come in over]: calm the blotches in a plain sky, keep every edge and star
import sys, glob, os, numpy as np, cv2
S = lambda x: np.clip(x, 0, 1)**2*(3-2*np.clip(x, 0, 1))
if sys.argv[1] == 'jord':
    P, G = sys.argv[2:4]; y = np.arange(1024, dtype=np.float32)[:, None, None]
    for f in sorted(glob.glob(P+'/*.png')):
        k = int(os.path.basename(f)[:4]); w = S((k-5)/8)*S((575-y)/110)
        if k <= 5: continue
        o = cv2.imread(f).astype(np.float32); g = cv2.imread(f'{G}/{k:04d}.jpg').astype(np.float32); cv2.imwrite(f, (o*(1-w)+g*w).clip(0, 255).astype(np.uint8))
else:
    P, a, b = sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); I = float(sys.argv[5]) if len(sys.argv) > 5 else 0; y = np.arange(1024, dtype=np.float32)[:, None]; M = S((b-y)/(b-a))
    for f in sorted(glob.glob(P+'/*.png')):
        o = cv2.imread(f).astype(np.float32); s = cv2.GaussianBlur(o, (0, 0), 3); L = cv2.GaussianBlur(o, (0, 0), 22); e = np.abs(s-L).max(2); hard = (np.abs(o-cv2.GaussianBlur(o, (0, 0), 6)).max(2) > 26).astype(np.float32)
        near = np.clip(cv2.GaussianBlur(hard, (0, 0), 14)*9, 0, 1); blue = S((o[..., 0]-o[..., 2]-8)/20); m = (M*(1-near)*S((34-e)/16)*blue); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5)[..., None]*(S(int(os.path.basename(f)[:4])/I) if I else 1)
        n = np.random.RandomState(int(os.path.basename(f)[:4])).randn(*o.shape[:2], 1)*1.2; cv2.imwrite(f, (o*(1-m)+(L+(o-s)*.35+n)*m).clip(0, 255).astype(np.uint8))
