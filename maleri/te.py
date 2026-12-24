import torch,json,time,sys,gc
from transformers import UMT5EncoderModel,T5TokenizerFast
torch.set_num_threads(4); torch.set_grad_enabled(False); D=sys.argv[1]; P=json.load(open(D+'/prompts.json')); t=time.time()
tok=T5TokenizerFast.from_pretrained(D+'/tok'); m=UMT5EncoderModel.from_pretrained(D+'/te',dtype=torch.bfloat16,low_cpu_mem_usage=True).eval(); print('load %.0f'%(time.time()-t),flush=True)
try: O=torch.load(D+'/emb.pt')
except Exception: O={}
for i,p in P.items():
    if i in O and O[i][0]==p: continue
    x=tok([p],max_length=512,truncation=True,return_tensors='pt'); e=m(x.input_ids,x.attention_mask).last_hidden_state[0]; f=torch.zeros(512,e.shape[1],dtype=torch.bfloat16); f[:e.shape[0]]=e; O[i]=(p,f); print(i,e.shape[0],float(e.float().std()),'%.0f'%(time.time()-t),flush=True)
torch.save(O,D+'/emb.pt')
