# i2v.py enc|den jobs.json      job: id, img, last (optional), f (frames 4n+1), seed, steps
import torch,json,time,sys,os,gc,numpy as np
from diffusers import AutoencoderKLWan,WanTransformer3DModel,UniPCMultistepScheduler
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import hurtig as Q
torch.set_grad_enabled(False); torch.set_num_threads(4); st,J=sys.argv[1],json.load(open(sys.argv[2])); D=os.path.dirname(os.path.abspath(__file__)); t0=time.time(); log=lambda *a: print('%.0f'%(time.time()-t0),*a,flush=True); B=torch.bfloat16
if st=='enc':
    v=AutoencoderKLWan.from_pretrained(D+'/vae',torch_dtype=B).eval(); mu=torch.tensor(v.config.latents_mean).view(1,-1,1,1,1); sd=torch.tensor(v.config.latents_std).view(1,-1,1,1,1); log('vae')
if st=='enc':
    for j in J:
        for k in ('img','last'):
            if k in j:
                o=f"{D}/lat/{j['id']}_{k}.pt"; x=torch.from_numpy(np.array(Image.open(D+'/'+j[k]).convert('RGB'))).float().permute(2,0,1)[None,:,None]/127.5-1; torch.save((v.encode(x.to(B)).latent_dist.mode().float()-mu)/sd,o); log(j['id'],k)
if st=='den':
    m=WanTransformer3DModel.from_pretrained(D+'/tr',torch_dtype=B,low_cpu_mem_usage=True).eval(); log('model'); E=torch.load(D+'/emb.pt')
    for j in J:
        o=f"{D}/lat/{j['id']}.pt"
        if os.path.exists(o): continue
        c=torch.load(f"{D}/lat/{j['id']}_img.pt"); n=(j['f']-1)//4+1; h,w=c.shape[-2:]; x=torch.randn(1,c.shape[1],n,h,w,generator=torch.Generator().manual_seed(j.get('seed',1))); M=torch.ones(1,1,n,h,w); M[:,:,0]=0; C=torch.zeros_like(x); C[:,:,0]=c[:,:,0]
        if 'last' in j: M[:,:,-1]=0; C[:,:,-1]=torch.load(f"{D}/lat/{j['id']}_last.pt")[:,:,0]
        s=UniPCMultistepScheduler.from_pretrained(D+'/sch',flow_shift=j.get('shift',5.0)); s.set_timesteps(j.get('steps',4)); e=E[j.get('p',j['id'])][1][None]
        fx={0}|({n-1} if 'last' in j else set())
        for t in s.timesteps: y=Q.forward(m,(1-M)*C+M*x,t,fx,e); x=s.step(y,t,x,return_dict=False)[0]; log(j['id'],'step',int(t))
        torch.save((1-M)*C+M*x,o)
