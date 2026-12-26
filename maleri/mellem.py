# The picture between two made pictures, at any moment: RIFE 4.0 (Practical-RIFE, MIT licence) finds the way at 576x1024, and the full pictures are moved along it.  RIFE=folder with the vsrife 2.0.0 wheel unpacked
import os, sys, types, functools, numpy as np, cv2, torch
_p = os.path.join(os.environ['RIFE'], 'vsrife'); _m = types.ModuleType('vsrife'); _m.__path__ = [_p]; sys.modules['vsrife'] = _m
from vsrife.IFNet_HDv3 import IFNet
torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS', '1'))); NET = IFNet(torch.device('cpu')).eval()
NET.load_state_dict({k[7:]: v for k, v in torch.load(_p+'/flownet.pkl', map_location='cpu', weights_only=True).items() if 'block_tea' not in k})
W, H = 1080, 1920; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
def ten(o): return torch.from_numpy(cv2.resize(o, (576, 1024), interpolation=cv2.INTER_AREA)[..., ::-1].copy()).permute(2, 0, 1)[None].float()/255
w0, h0 = 576, 1024; x0, y0 = np.meshgrid(np.arange(w0, dtype=np.float32), np.arange(h0, dtype=np.float32))
@functools.lru_cache(6)
def way(key, a, b): # the network looks once, at the middle; from there every point goes straight and at an even pace from one picture to the next
    with torch.inference_mode(), torch.autocast('cpu', torch.bfloat16): f, m, _ = NET(torch.cat([ten(a.o), ten(b.o)], 1), .5, [8, 4, 2, 1])
    f = f[3][0].float().permute(1, 2, 0).numpy(); m = m[0, 0].float().numpy(); m = np.clip(.5+(m-cv2.GaussianBlur(m, (0, 0), 60))*.6, .08, .92) # the network leans on the later picture; only where it differs from its surroundings (something is hidden) is that of use
    return f[..., 2:]-f[..., :2], (f[..., 2:]+f[..., :2])/2, m
class Box: # a picture that a cache can hold on to by its name
    def __init__(s, o, n): s.o, s.n = o, n
    def __hash__(s): return hash(s.n)
    def __eq__(s, t): return s.n == t.n
def mellem(key, a, b, u): # a, b: 8 bit pictures, u: 0..1 between them, key: names the pair
    V, c, m = way(key, Box(a, (key, 0)), Box(b, (key, 1))); d = np.float32(u-.5); sx, sy = x0-V[..., 0]*d, y0-V[..., 1]*d; g = lambda q: cv2.remap(q, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); V, c, m = g(V), g(c)*(4*u*(1-u)), g(m)
    w = (1-u)*m/((1-u)*m+u*(1-m)); up = lambda q: cv2.resize(q, (W, H), interpolation=cv2.INTER_LINEAR); V, c, w = up(V)*(W/w0), up(c)*(W/w0), up(w.astype(np.float32))[..., None]
    g = lambda o, q: cv2.remap(o, X+q[..., 0], Y+q[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); return g(a, c-V*np.float32(u))*w+g(b, c+V*np.float32(1-u))*(1-w)
