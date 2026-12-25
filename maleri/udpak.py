# From latents to frames with the small decoder made for this model: udpak.py weights.safetensors OUT_FOLDER latents.pt...
import torch, torch.nn as nn, torch.nn.functional as F, sys, os, cv2, time, json
from safetensors.torch import load_file
torch.set_grad_enabled(False); torch.set_num_threads(int(os.environ.get('N', 4)))
class Clamp(nn.Module):
    def forward(s, x): return torch.tanh(x/3)*3
class Mem(nn.Module):
    def __init__(s, n): super().__init__(); s.conv = nn.Sequential(nn.Conv2d(2*n, n, 3, padding=1), nn.ReLU(), nn.Conv2d(n, n, 3, padding=1), nn.ReLU(), nn.Conv2d(n, n, 3, padding=1))
    prev = None # the frame before this piece, so that long clips can be worked through piece by piece
    def forward(s, x): p = torch.zeros_like(x[:1]) if s.prev is None else s.prev; s.prev = x[-1:].clone(); return F.relu(s.conv(torch.cat([x, torch.cat([p, x[:-1]])], 1)) + x)
class Grow(nn.Module):
    def __init__(s, n, k): super().__init__(); s.k = k; s.conv = nn.Conv2d(n, n*k, 1, bias=False)
    def forward(s, x): y = s.conv(x); return y.reshape(-1, x.shape[1], *x.shape[-2:]).contiguous(memory_format=torch.channels_last)
def decoder():
    U = lambda: nn.Upsample(scale_factor=2); c = lambda a, b: nn.Conv2d(a, b, 3, padding=1, bias=False)
    return nn.Sequential(Clamp(), nn.Conv2d(48, 256, 3, padding=1), nn.ReLU(), Mem(256), Mem(256), Mem(256), U(), Grow(256, 1), c(256, 128), Mem(128), Mem(128), Mem(128), U(), Grow(128, 2), c(128, 64), Mem(64), Mem(64), Mem(64), U(), Grow(64, 2), c(64, 64), nn.ReLU(), nn.Conv2d(64, 12, 3, padding=1))
def load(p): d = decoder(); d.load_state_dict({k[8:]: v.float() for k, v in load_file(p).items() if k.startswith('decoder.')}); return d.eval().to(memory_format=torch.channels_last)
def pieces(d, x, n):
    for m in d.modules():
        if isinstance(m, Mem): m.prev = None
    for k in range(0, len(x), n): yield d(x[k:k+n].contiguous(memory_format=torch.channels_last))
def decode(d, z): return torch.cat([(F.pixel_shuffle(y, 2).clamp(0, 1)*255).round().byte() for y in pieces(d, z[0].transpose(0, 1).float(), 3)])[3:].permute(0, 2, 3, 1).numpy()
class Pool(nn.Module):
    def __init__(s, n, k): super().__init__(); s.k = k; s.conv = nn.Conv2d(n*k, n, 1, bias=False)
    def forward(s, x): return s.conv(x.reshape(-1, x.shape[1]*s.k, *x.shape[-2:]))
def encoder():
    c = lambda: nn.Conv2d(64, 64, 3, stride=2, padding=1, bias=False); M = lambda: Mem(64)
    return nn.Sequential(nn.Conv2d(12, 64, 3, padding=1), nn.ReLU(), Pool(64, 2), c(), M(), M(), M(), Pool(64, 2), c(), M(), M(), M(), Pool(64, 1), c(), M(), M(), M(), nn.Conv2d(64, 48, 3, padding=1))
def load_enc(p): d = encoder(); d.load_state_dict({k[8:]: v.float() for k, v in load_file(p).items() if k.startswith('encoder.')}); return d.eval()
def encode(d, f): x = torch.from_numpy(f.copy()); x = torch.cat([x[:1]]*3 + [x]); return torch.cat(list(pieces(d, F.pixel_unshuffle(x.permute(0, 3, 1, 2), 2).float()/255, 12))).transpose(0, 1)[None] # f: 4n+1 frames, RGB
if __name__ == '__main__':
    d = load(sys.argv[1])
    c = json.load(open(os.path.dirname(os.path.abspath(sys.argv[1])) + '/../vae/config.json')); mu, sd = (torch.tensor(c['latents_' + k]).view(1, -1, 1, 1, 1) for k in ('mean', 'std')) # this decoder wants the plain latents
    for p in sys.argv[3:]:
        t = time.time(); o = sys.argv[2] + '/' + os.path.basename(p)[:-3]; os.makedirs(o, exist_ok=True); y = decode(d, torch.load(p)*sd + mu)
        for k, f in enumerate(y): cv2.imwrite('%s/%04d.png' % (o, k), f[..., ::-1])
        print(o, y.shape, '%.0fs' % (time.time()-t), flush=True)
