# keeps only the strip of the painted film that is used: cleaned and sharpened four times. strips.py SRC_DIR part parts
import sys, os, cv2, numpy as np, onnxruntime as ort
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import shots as SH, clean as C
S = os.environ['MAL_DATA']; so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get('TH', 2)); sr = ort.InferenceSession(S + '/../sr/gen.onnx', so, providers=['CPUExecutionProvider'])
J = [(p, n) for p in SH.SHOTS if p['k'] == 'film' for n in range(SH.frange(p)[0], SH.frange(p)[1]+1)]; me, N = int(sys.argv[2]), int(sys.argv[3])
if me < 0: print(len(J), {p['id']: SH.frange(p) for p in SH.SHOTS if p['k'] == 'film'}); sys.exit()
for p, n in J[me::N]:
    o = f"{S}/pf/{p['id']}/{n:05d}.jpg"
    if os.path.exists(o): continue
    os.makedirs(os.path.dirname(o), exist_ok=True); im = C.clean(cv2.imread(f'{sys.argv[1]}/{min(n+1, 2208):05d}.png'), p.get('thread'), p.get('fix'), n); x0 = SH.frange(p)[2]; M = np.array([[1, 0, SH.FW/2 - x0], [0, 1, 0]], np.float32); z = max(k[3] for k in p['K']); im = cv2.warpAffine(im, M, (SH.FW, 516), borderMode=cv2.BORDER_REPLICATE)
    y = np.clip(sr.run(None, {'x': (im[..., ::-1].transpose(2,0,1)[None]/255).astype(np.float32)})[0][0], 0, 1).transpose(1,2,0)[..., ::-1]*255; s = min(1, 2.9*z/4) if z < 1.4 else 1
    y = cv2.resize(y.astype(np.uint8), None, fx=s, fy=s, interpolation=cv2.INTER_AREA) if s < 1 else y.astype(np.uint8); cv2.imwrite(o, y, [1, 95])
