# Enlarges the frames of a stretch to the full screen with a small restoration network (Real-ESRGAN general x4v3, BSD-3): clean edges, no woven pattern.  MODEL=folder [PART=0/4] skarp.py IN OUT id[:k]...   Fastest as four processes with one thread each, every one taking each fourth frame.
import sys, os, time, cv2, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import rejse as R
I, O = sys.argv[1:3]; MD = os.environ['MODEL']; T = (144, 256); W = float(os.environ.get('GLAT', .35)); torch.set_num_threads(int(os.environ.get('N', 1))); cv2.setNumThreads(1); PI, PN = map(int, os.environ.get('PART', '0/1').split('/'))
class Net(nn.Module):
    def __init__(s, n=32, f=64, u=4):
        super().__init__(); s.u = u; b = [nn.Conv2d(3, f, 3, 1, 1), nn.PReLU(f)]
        for _ in range(n): b += [nn.Conv2d(f, f, 3, 1, 1), nn.PReLU(f)]
        s.body = nn.ModuleList(b+[nn.Conv2d(f, 3*u*u, 3, 1, 1)]); s.up = nn.PixelShuffle(u)
    def forward(s, x, h=48): # strip by strip, small enough for the processor's cache; every layer remembers the last two rows of the strip before, so the result is the same as for the whole picture at once
        C = [l for l in s.body if isinstance(l, nn.Conv2d)]; A = [l for l in s.body if isinstance(l, nn.PReLU)]+[None]; keep = [x.new_zeros(1, c.in_channels, 1, x.shape[3]).to(memory_format=torch.channels_last) for c in C]; out = []; H = x.shape[2]
        E = [0, *range(h+len(C), H, h), H] # every layer runs one row behind the one before: the first strip is that much taller
        for y, z in zip(E, E[1:]):
            o = x[:, :, y:z].to(torch.bfloat16)
            for k, (c, a) in enumerate(zip(C, A)):
                o = torch.cat([keep[k].to(o.dtype), o]+([o.new_zeros(1, o.shape[1], 1, o.shape[3])] if z == H else []), 2).contiguous(memory_format=torch.channels_last); keep[k] = o[:, :, -2:].clone(); o = F.conv2d(o, c.weight, c.bias, padding=(0, 1)); o = a(o) if a is not None else o
            out.append(o)
        return s.up(torch.cat(out, 2)).float()+F.interpolate(x, scale_factor=s.u, mode='nearest')
a, b = (torch.load(f'{MD}/realesr-general-{x}x4v3.pth', map_location='cpu', weights_only=True)['params'] for x in ('', 'wdn-')); m = Net(); m.load_state_dict({k: a[k]*W+b[k]*(1-W) for k in a}); m = m.eval().to(memory_format=torch.channels_last).to(torch.bfloat16)
low = lambda f: cv2.resize(f, T, interpolation=cv2.INTER_AREA).astype(np.float32).reshape(-1, 3)
for i in sys.argv[3:]:
    i, _, only = i.partition(':'); os.makedirs(f'{O}/{i}', exist_ok=True); n = len([x for x in os.listdir(f'{I}/{i}') if x.endswith('.png')]); q = low(cv2.imread(f'{I}/{i}/0000.png')); t0 = time.time()
    ref = None if os.environ.get('VERDEN') or i in list(R.MAAL)+['v5', 'v8', 'v11', 'v20', 'v21b', 'v23'] else (q.mean(0), q.std(0)) # colours drift only a little from the painting
    for k in ([int(only)] if only else range(n)):
        p = f'{O}/{i}/{k:04d}.jpg'
        if not only and (k % PN != PI or os.path.exists(p)): continue
        f = cv2.imread(f'{I}/{i}/{k:04d}.png'); x = torch.from_numpy(f[..., ::-1].copy()).permute(2, 0, 1)[None].float().div(255).to(memory_format=torch.channels_last)
        with torch.inference_mode(): o = m(x)
        o = cv2.resize(o[0].permute(1, 2, 0).numpy()[..., ::-1]*255, (1080, round(1080*f.shape[0]/f.shape[1])), interpolation=cv2.INTER_AREA)
        if ref is not None: q = low(f); g = np.clip((ref[1]/np.maximum(q.std(0), 1))**.4, .8, 1.15); c = q.mean(0); o = (o-c)*g + c*.65 + ref[0]*.35
        o = o + .5*(o-cv2.GaussianBlur(o, (0, 0), 1.4)) + .22*(o-cv2.GaussianBlur(o, (0, 0), 9)); cv2.imwrite(p+'.tmp.jpg', np.clip(o, 0, 255).astype(np.uint8), [1, 95]); os.replace(p+'.tmp.jpg', p)
    print(i, n, round(time.time()-t0), flush=True)
