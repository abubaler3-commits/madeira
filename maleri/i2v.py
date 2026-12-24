# i2v.py enc|den|dec jobs.json      job: id, img, last (optional), f (frames 4n+1), seed, steps
import torch,json,time,sys,os,gc,numpy as np
from diffusers import AutoencoderKLWan,WanTransformer3DModel,UniPCMultistepScheduler
from PIL import Image
torch.set_grad_enabled(False); torch.set_num_threads(4); st,J=sys.argv[1],json.load(open(sys.argv[2])); D=os.path.dirname(os.path.abspath(__file__)); t0=time.time(); log=lambda *a: print('%.0f'%(time.time()-t0),*a,flush=True); B=torch.bfloat16
if st in('enc','dec'):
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
        for t in s.timesteps:
            y=m(hidden_states=((1-M)*C+M*x).to(B),timestep=(M[0,0,:,::2,::2]*t).flatten()[None],encoder_hidden_states=e,return_dict=False)[0].float(); x=s.step(y,t,x,return_dict=False)[0]; log(j['id'],'step',int(t))
        torch.save((1-M)*C+M*x,o)
if st=='dec':
    import cv2
    for j in J:
        o=f"{D}/clip/{j['id']}"; os.makedirs(o,exist_ok=True)
        if os.path.exists(o+'/ok'): continue
        x=torch.load(f"{D}/lat/{j['id']}.pt")*sd+mu; y=v.decode(x.to(B),return_dict=False)[0][0].float().clamp(-1,1); y=((y+1)*127.5).round().byte().permute(1,2,3,0).numpy()
        for k,f in enumerate(y): cv2.imwrite('%s/%04d.png'%(o,k),f[...,::-1])
        open(o+'/ok','w').write(str(len(y))); log(j['id'],y.shape); del x,y; gc.collect()
