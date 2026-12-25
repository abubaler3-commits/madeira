# Sets the journey in motion, stretch by stretch: kaede.py plan.json.  A stretch starts in a painted picture ("img") or exactly where another one ended ("efter").
# "guide" is a folder with a rough flight made by us (scener.py): the model starts from it, half drowned in noise ("fra": how many of the steps are skipped), and paints it alive.
# "maal" is a picture the action works towards: it steers the first steps and is let go in the last one, so the film glides there by itself.
import torch, json, time, sys, os, numpy as np, cv2
from diffusers import AutoencoderKLWan, WanTransformer3DModel, UniPCMultistepScheduler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import hurtig as Q, udpak as U
torch.set_grad_enabled(False); torch.set_num_threads(4); D = os.environ['WAN_DIR']; O = os.environ.get('UD', D+'/tur'); B = torch.bfloat16; t0 = time.time(); log = lambda *a: print('%.0f' % (time.time()-t0), *a, flush=True)
v = AutoencoderKLWan.from_pretrained(D+'/vae', torch_dtype=B).eval(); mu, sd = (torch.tensor(q).view(1, -1, 1, 1, 1) for q in (v.config.latents_mean, v.config.latents_std)); W = D+'/tae/lighttaew2_2_v2.safetensors'; tae = U.load(W); tin = U.load_enc(W)
def enc(L): x = torch.from_numpy(np.stack([f[..., ::-1] for f in L]).copy()).float().permute(3, 0, 1, 2)[None]/127.5-1; return (v.encode(x.to(B)).latent_dist.mode().float()-mu)/sd
def push(p, n=5, s=.006): h, w = p.shape[:2]; return [cv2.warpAffine(p, cv2.getRotationMatrix2D((w/2, h/2), 0, (1+s*(k-(n-1)))/(1-s*(n-1))), (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT) for k in range(n)]
m = WanTransformer3DModel.from_pretrained(D+'/tr', torch_dtype=B, low_cpu_mem_usage=True).eval(); log('model'); os.makedirs(O, exist_ok=True)
pic = lambda p, wh: cv2.resize(cv2.imread(p), wh, interpolation=cv2.INTER_AREA)
P = json.load(open(sys.argv[1])); E = torch.load(D+'/emb.pt')
for j in P:
    o = '%s/%s' % (O, j['id'])
    if os.path.exists(o+'/ok'): continue
    wh = tuple(j.get('wh', (576, 1024))); s0 = cv2.imread('%s/%s/%04d.png' % (O, j['efter'], int(open('%s/%s/ok' % (O, j['efter'])).read())-1)) if 'efter' in j else pic(j['img'], wh)
    c = enc([s0]); n = (j['n']-1)//4+1; h, w = c.shape[-2:]; N = torch.randn(1, c.shape[1], n, h, w, generator=torch.Generator().manual_seed(j.get('seed', 1))); x = N.clone(); st = j.get('steps', 3); e = E[j.get('p', j['id'])][1][None]
    g = enc(push(pic(j['maal'], wh)))[:, :, 1] if 'maal' in j else None; s = UniPCMultistepScheduler.from_pretrained(D+'/sch', flow_shift=j.get('shift', 5.0)); s.set_timesteps(st); hold = j.get('hold', st-1); ts = list(s.timesteps); log(j['id'], 'start')
    if 'guide' in j: G = np.stack([cv2.imread('%s/%04d.jpg' % (j['guide'], k))[..., ::-1] for k in range(j['n'])]); q = (U.encode(tin, G)-mu)/sd; a = j.get('fra', 1); ts = ts[a:]; s.set_begin_index(a); r = float(s.sigmas[a]); x = (1-r)*q + r*N; log('guide', round(r, 3))
    for k, t in enumerate(ts):
        z = x.clone(); z[:, :, 0] = c[:, :, 0]; fx = {0}
        if g is not None and k < hold: z[:, :, -1] = g; fx = {0, n-1}
        y = Q.forward(m, z, t, fx, e); y[:, :, 0] = N[:, :, 0]-c[:, :, 0]
        if g is not None and k < hold: y[:, :, -1] = N[:, :, -1]-g
        x = s.step(y, t, x, return_dict=False)[0]
    x[:, :, 0] = c[:, :, 0]; f = U.decode(tae, x*sd+mu); os.makedirs(o, exist_ok=True); torch.save(x, o+'.pt')
    for k, q in enumerate(f): cv2.imwrite('%s/%04d.png' % (o, k), q[..., ::-1])
    open(o+'/ok', 'w').write(str(len(f))); log(j['id'], 'klar', f.shape)
