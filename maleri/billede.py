# paints the key pictures with FLUX.2 klein: billede.py txt PROMPTS.json EMB.pt   |   billede.py img EMB.pt OUT_FOLDER jobs.json (id, seed, w, h, refs)
import sys, os, json, time, gc, torch, contextlib
from diffusers import Flux2KleinPipeline
torch.set_grad_enabled(False); torch.set_num_threads(4); M = os.environ['FLUX_DIR']; B = torch.bfloat16; t0 = time.time(); log = lambda *a: print('%.0f' % (time.time()-t0), *a, flush=True)
if sys.argv[1] == 'txt':
    p = Flux2KleinPipeline.from_pretrained(M, transformer=None, vae=None, torch_dtype=B, local_files_only=True); log('text model'); P = json.load(open(sys.argv[2])); E = torch.load(sys.argv[3]) if os.path.exists(sys.argv[3]) else {}
    for i, s in P.items():
        if i in E and E[i][0] == s: continue
        E[i] = (s, p.encode_prompt(prompt=s, device='cpu')[0]); log(i, tuple(E[i][1].shape))
    torch.save(E, sys.argv[3])
else:
    from PIL import Image
    p = Flux2KleinPipeline.from_pretrained(M, text_encoder=None, tokenizer=None, torch_dtype=B, local_files_only=True); p.set_progress_bar_config(disable=True); log('image model'); E = torch.load(sys.argv[2]); os.makedirs(sys.argv[3], exist_ok=True)
    for j in json.load(open(sys.argv[4])):
        o = '%s/%s.png' % (sys.argv[3], j.get('ud', j['id']))
        if os.path.exists(o): continue
        r = [Image.open(x).convert('RGB') for x in j.get('refs', [])]; p(image=r or None, prompt_embeds=E[j['id']][1], width=j.get('w', 576), height=j.get('h', 1024), num_inference_steps=j.get('steps', 4), guidance_scale=1.0, generator=torch.Generator().manual_seed(j.get('seed', 1))).images[0].save(o); log(o)
