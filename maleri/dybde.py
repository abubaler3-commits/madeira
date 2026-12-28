# How far away everything in the key pictures is: dybde.py MODEL_FOLDER PICTURE_FOLDER OUT_FOLDER   (nearness 0..1, 0 = the sky)
import sys, os, glob, torch, numpy as np, cv2, torch.nn.functional as F
from transformers import AutoModelForDepthEstimation
torch.set_grad_enabled(False); m = AutoModelForDepthEstimation.from_pretrained(sys.argv[1]).eval(); os.makedirs(sys.argv[3], exist_ok=True)
for p in sorted(glob.glob(sys.argv[2] + '/*.png')):
    if os.path.exists(sys.argv[3] + '/' + os.path.basename(p)[:-4] + '.npy') and '-f' not in sys.argv: continue
    f = cv2.imread(p); H, W = f.shape[:2]; x = cv2.resize(f, (518, 924), interpolation=cv2.INTER_CUBIC)[..., ::-1].astype(np.float32)/255; x = (x-np.float32([.485, .456, .406]))/np.float32([.229, .224, .225])
    d = m(torch.from_numpy(x.copy()).permute(2, 0, 1)[None]).predicted_depth[0].numpy(); d = cv2.resize(d, (W, H), interpolation=cv2.INTER_LINEAR); lo, hi = np.percentile(d, .5), np.percentile(d, 99.7); d = np.clip((d-lo)/(hi-lo), 0, 1); np.save(sys.argv[3] + '/' + os.path.basename(p)[:-4] + '.npy', d.astype(np.float32))
