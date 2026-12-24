# makes the frames of a clip large enough for the screen, with paper grain that follows no motion: skaerp.py CLIP_FOLDER OUT_FOLDER id...
import sys, os, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
cv2.setNumThreads(1); I, O = sys.argv[1:3]
def one(a):
    i, k = a; f = cv2.resize(cv2.imread(f'{I}/{i}/{k:04d}.png'), (1126, 1331), interpolation=cv2.INTER_LANCZOS4).astype(np.float32); f += .55*(f-cv2.GaussianBlur(f, (0,0), 1.6)) + .22*(f-cv2.GaussianBlur(f, (0,0), 5)); cv2.imwrite(f'{O}/{i}/{k:04d}.jpg', np.clip(f, 0, 255).astype(np.uint8), [1, 96])
for i in sys.argv[3:]:
    os.makedirs(f'{O}/{i}', exist_ok=True); n = len([x for x in os.listdir(f'{I}/{i}') if x.endswith('.png')])
    with ThreadPoolExecutor(3) as p: list(p.map(one, [(i, k) for k in range(n)]))
    print(i, n)
