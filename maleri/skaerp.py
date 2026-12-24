# makes the frames of a clip large enough for the screen, with paper grain that follows no motion: skaerp.py CLIP_FOLDER OUT_FOLDER id...
import sys, os, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
cv2.setNumThreads(1); I, O = sys.argv[1:3]
def ref(i): f = cv2.resize(cv2.imread(f'{I}/{i}/0000.png'), (176, 208), interpolation=cv2.INTER_AREA).astype(np.float32).reshape(-1, 3); return f.mean(0), f.std(0)
def one(a):
    i, k, (m, s) = a; f = cv2.imread(f'{I}/{i}/{k:04d}.png').astype(np.float32); q = cv2.resize(f, (176, 208), interpolation=cv2.INTER_AREA).reshape(-1, 3); g = np.clip((s/q.std(0))**.6, .7, 1.2); f = (f-q.mean(0))*g + q.mean(0)*.5 + m*.5 # the colours may not drift away from the painting
    f = cv2.resize(f, (1126, 1331), interpolation=cv2.INTER_LANCZOS4); f += .42*(f-cv2.GaussianBlur(f, (0,0), 1.6)) + .22*(f-cv2.GaussianBlur(f, (0,0), 5)); cv2.imwrite(f'{O}/{i}/{k:04d}.jpg', np.clip(f, 0, 255).astype(np.uint8), [1, 96])
for i in sys.argv[3:]:
    os.makedirs(f'{O}/{i}', exist_ok=True); n = len([x for x in os.listdir(f'{I}/{i}') if x.endswith('.png')])
    r = ref(i)
    with ThreadPoolExecutor(3) as p: list(p.map(one, [(i, k, r) for k in range(n)]))
    print(i, n)
