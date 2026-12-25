# Enlarges the frames of a stretch to the full screen: stor.py IN_FOLDER OUT_FOLDER id...   Stretches that change on purpose (rejse.MAAL) keep their own colours.
import sys, os, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import rejse as R
cv2.setNumThreads(1); I, O = sys.argv[1:3]; T = (144, 256)
low = lambda f: cv2.resize(f, T, interpolation=cv2.INTER_AREA).astype(np.float32).reshape(-1, 3)
def one(a):
    i, k, ref = a; f = cv2.imread(f'{I}/{i}/{k:04d}.png').astype(np.float32)
    if ref is not None: q = low(f); g = np.clip((ref[1]/np.maximum(q.std(0), 1))**.4, .8, 1.15); m = q.mean(0); f = (f-m)*g + m*.65 + ref[0]*.35 # colours drift only a little from the painting
    f = cv2.resize(f, (1080, 1920), interpolation=cv2.INTER_LANCZOS4); f += .45*(f-cv2.GaussianBlur(f, (0,0), 1.7)) + .18*(f-cv2.GaussianBlur(f, (0,0), 6))
    cv2.imwrite(f'{O}/{i}/{k:04d}.jpg', np.clip(f, 0, 255).astype(np.uint8), [1, 95])
for i in sys.argv[3:]:
    os.makedirs(f'{O}/{i}', exist_ok=True); n = len([x for x in os.listdir(f'{I}/{i}') if x.endswith('.png')]); q = low(cv2.imread(f'{I}/{i}/0000.png')); ref = None if i in list(R.MAAL)+['v5', 'v8', 'v11', 'v20', 'v21b', 'v23'] else (q.mean(0), q.std(0))
    with ThreadPoolExecutor(int(os.environ.get('N', 3))) as p: list(p.map(one, [(i, k, ref) for k in range(n)]))
    print(i, n, flush=True)
