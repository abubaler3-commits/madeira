# sharpens each plate and measures its depth: prep.py id...
import sys, os, cv2, numpy as np, onnxruntime as ort
S = os.path.dirname(os.path.abspath(__file__)); os.makedirs(S + '/pp', exist_ok=True)
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sr = ort.InferenceSession(S + '/../sr/gen.onnx', so, providers=['CPUExecutionProvider']); dm = ort.InferenceSession(S + '/model-f6b98070.onnx', so, providers=['CPUExecutionProvider'])
W = 1350
for i in sys.argv[1:]:
    im = cv2.imread(f'{S}/pl/{i}.png'); h, w = im.shape[:2]; H = round(W*h/w); big = np.zeros((h*4, w*4, 3), np.uint8); st = 336; p = 16
    for y in range(0, h, st):
        for x in range(0, w, st):
            y0, x0, y1, x1 = max(0, y-p), max(0, x-p), min(h, y+st+p), min(w, x+st+p); o = sr.run(None, {'x': (im[y0:y1, x0:x1, ::-1].transpose(2,0,1)[None]/255).astype(np.float32)})[0][0]
            o = (np.clip(o, 0, 1).transpose(1,2,0)[..., ::-1]*255).astype(np.uint8); yy, xx = min(h, y+st), min(w, x+st); big[y*4:yy*4, x*4:xx*4] = o[(y-y0)*4:(yy-y0)*4, (x-x0)*4:(xx-x0)*4]
    s = max(W/w/4, H/h/4); big = cv2.resize(big, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); oy, ox = (big.shape[0]-H)//2, (big.shape[1]-W)//2; big = big[oy:oy+H, ox:ox+W]
    soft = cv2.resize(im, (big.shape[1], big.shape[0]), interpolation=cv2.INTER_CUBIC) if False else None
    cv2.imwrite(f'{S}/pp/{i}.png', big, [1, 3])
    q = (cv2.resize(im, (384, 384), interpolation=cv2.INTER_CUBIC)[..., ::-1]/255 - (.485,.456,.406))/(.229,.224,.225); d = dm.run(None, {dm.get_inputs()[0].name: q.transpose(2,0,1)[None].astype(np.float32)})[0].squeeze()
    d = (d - np.percentile(d, 1))/(np.percentile(d, 99) - np.percentile(d, 1)); d = cv2.GaussianBlur(np.clip(d, 0, 1), (0,0), 2.2); np.save(f'{S}/pp/{i}.npy', cv2.resize(d, (270, round(270*h/w))).astype(np.float32)); print(i, flush=True)
