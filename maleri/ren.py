# A clean sky over the finished stretch: above a line the picture is taken from our own flight, in the light of the painted one.  ren.py PAINTED_FOLDER GUIDE_FOLDER y_full y_none [frames to come in over]
import sys, glob, numpy as np, cv2; IN = float(sys.argv[5]) if len(sys.argv) > 5 else 0
P, Q, a, b = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); y = np.arange(1024, dtype=np.float32)[:, None, None]; M = np.clip((b-y)/(b-a), 0, 1); M = M*M*(3-2*M)
for f in sorted(glob.glob(P+'/*.png')):
    t = 1 if not IN else min(1, int(f[-8:-4])/IN); m = M*t*t*(3-2*t)
    g = cv2.imread(f).astype(np.float32); q = cv2.imread(Q+'/'+f[-8:-4]+'.jpg').astype(np.float32); d = cv2.GaussianBlur(g-q, (0, 0), 90)*np.clip((y-a+260)/260, 0, 1) # near the line the light of the two is brought together
    cv2.imwrite(f, (g*(1-m)+(q+d+np.random.RandomState(1).randn(1024, 576, 1)*1.2)*m).clip(0, 255).astype(np.uint8))
