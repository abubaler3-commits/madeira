# Take out one stray mark from finished frames, as a retoucher would: it is found by itself in a window and filled from around it.  plet.py FOLDER x0 y0 x1 y1 light|dark first last [threshold]
import sys, numpy as np, cv2
D = sys.argv[1]; x0, y0, x1, y1 = map(int, sys.argv[2:6]); K = sys.argv[6]; A, B = int(sys.argv[7]), int(sys.argv[8]); T = float(sys.argv[9]) if len(sys.argv) > 9 else 14
for k in range(A, B+1):
    p = f'{D}/{k:04d}.png'; o = cv2.imread(p); w = o[y0:y1, x0:x1]; g = cv2.cvtColor(w, cv2.COLOR_BGR2GRAY).astype(np.float32); b = cv2.medianBlur(g.astype(np.uint8), 41).astype(np.float32); d = (g-b) if K == 'light' else (b-g)
    m = (d > T).astype(np.uint8); n, l, s, _ = cv2.connectedComponentsWithStats(m); m = np.isin(l, [i for i in range(1, n) if s[i, 4] > 12]).astype(np.uint8)*255
    if not m.any(): print(k, 'none'); continue
    m = cv2.dilate(m, np.ones((9, 13), np.uint8)); f = cv2.inpaint(w, m, 7, cv2.INPAINT_TELEA); f = cv2.GaussianBlur(f, (0, 0), 3); r = np.random.RandomState(k).randn(*f.shape[:2], 1)*1.6; a = cv2.GaussianBlur(m, (0, 0), 2.5)[..., None]/255.
    a = np.clip(a*1.6, 0, 1); o[y0:y1, x0:x1] = (w*(1-a)+(f+r)*a).clip(0, 255).astype(np.uint8); cv2.imwrite(p, o); print(k, int((m > 0).sum()), end='; ')
