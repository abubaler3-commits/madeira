# Verse 20: the light behind the door fills the whole opening evenly (the painter gave it an oval in the middle).  doer.py ENLARGED_IN ENLARGED_OUT [k…] Run it once, after skarp.py.
import sys, os, glob, cv2, numpy as np
A, B = sys.argv[1:3]; os.makedirs(B, exist_ok=True); F = sorted(glob.glob(A+'/*.jpg')); W, H = 1080, 1920; w, h = 270, 480
y = np.linspace(0, 1, h, dtype=np.float32)[:, None]; low = np.clip((.80-y)/.05, 0, 1); r = np.random.RandomState(3)
ry = cv2.resize(cv2.GaussianBlur(r.rand(1, 64).astype(np.float32), (9, 1), 0), (w*2, 1), interpolation=cv2.INTER_CUBIC)[0]-.5
gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
for k in ([int(x) for x in sys.argv[3:]] or range(len(F))):
    o = cv2.imread(F[k]).astype(np.float32); q = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA); lum = cv2.GaussianBlur(q, (0, 0), 1.2)@np.array([.114, .587, .299], np.float32)
    m = np.clip((lum-88)/50, 0, 1)*low; m = m*m*(3-2*m); c = m[int(h*.17):int(h*.36)].mean(0) > .55; c = np.convolve(c.astype(np.float32), np.ones(3), 'same') > 0; m = m*cv2.GaussianBlur(c.astype(np.float32)[None], (5, 1), 0) # the gap is a straight strip; light lying on the door leaves stays as painted
    full = float(np.clip((m[int(h*.35):int(h*.5)].mean()-.02)/.10, 0, 1)) # a thin line of light may stay as it is
    an = np.arctan2(gx-w*.5, gy+h*.25)*w*1.1+w; ray = 1+.10*np.interp(an+k*.5, np.arange(w*2), ry) # soft rays that drift slowly
    v = np.clip((y-.08)/.62, 0, 1)[..., None]; v = v*v*(3-2*v); fill = (np.array([92, 170, 236], np.float32)*(1-v)+np.array([206, 242, 255], np.float32)*v)*ray[..., None] # daybreak: warm above, brightest low down, across the whole opening
    M = np.clip(cv2.resize(m*.94*full, (W, H), interpolation=cv2.INTER_CUBIC), 0, 1)[..., None]; hi = np.clip(o-cv2.GaussianBlur(o, (0, 0), 7), -40, 40)*.55 # the specks and edges stay
    o = o*(1-M)+(cv2.resize(fill, (W, H), interpolation=cv2.INTER_CUBIC)+hi)*M; cv2.imwrite(f'{B}/{k:04d}.jpg', np.clip(o, 0, 255).astype(np.uint8), [1, 96])
