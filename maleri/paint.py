# paints still plates from words: gen.py OUTDIR jobs.json   job: {id, p (prompt), n (what to avoid), seed, w, h, steps, cfg, init (repaint this picture), strength}
import sys, json, time, gc, os, torch, numpy as np
from PIL import Image
from diffusers import StableDiffusionXLPipeline, StableDiffusionXLImg2ImgPipeline, DPMSolverMultistepScheduler
torch.set_num_threads(4); torch.set_grad_enabled(False)
out, jobs = sys.argv[1], json.load(open(sys.argv[2])); os.makedirs(out, exist_ok=True); jobs = [j for j in jobs if not os.path.exists('%s/%s.png' % (out, j['id']))]
t = time.time(); pipe = StableDiffusionXLPipeline.from_pretrained(os.path.dirname(os.path.abspath(__file__)) + '/sdx', torch_dtype=torch.bfloat16, local_files_only=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True); print('load %.0fs' % (time.time() - t), flush=True)
E = {j['id']: pipe.encode_prompt(j['p'], negative_prompt=j.get('n', ''), device='cpu') for j in jobs}
pipe.text_encoder = pipe.text_encoder_2 = None; gc.collect()
pipe.unet.to(memory_format=torch.channels_last); pipe.vae.to(torch.float32); pipe.vae.config.force_upcast = False; pipe.vae.enable_tiling()
pipe.set_progress_bar_config(disable=True); re = StableDiffusionXLImg2ImgPipeline(**pipe.components); re.set_progress_bar_config(disable=True)
for j in jobs:
    t = time.time(); e = E[j['id']]; g = torch.Generator('cpu').manual_seed(j.get('seed', 1)); n = j.get('steps', 22); cut = int(n * j.get('cfgfrac', .6))
    def cb(p, i, ts, kw): # guidance matters most early; dropping it late halves the cost of those steps
        if i == cut and p._guidance_scale > 1:
            p._guidance_scale = 0.0
            for k in ('prompt_embeds', 'add_text_embeds', 'add_time_ids'): 
                if k in kw: kw[k] = kw[k].chunk(2)[1]
        return kw
    kw = dict(prompt_embeds=e[0], negative_prompt_embeds=e[1], pooled_prompt_embeds=e[2], negative_pooled_prompt_embeds=e[3], guidance_scale=j.get('cfg', 6.5), generator=g, output_type='latent', callback_on_step_end=cb, callback_on_step_end_tensor_inputs=['latents', 'prompt_embeds', 'add_text_embeds', 'add_time_ids'])
    if 'init' in j: st = j.get('strength', .6); cut = int(n * st * .6); pipe.vae.config.force_upcast = True; lat = re(image=Image.open(j['init']).convert('RGB'), strength=st, num_inference_steps=n, **kw).images; pipe.vae.to(torch.float32)
    else: lat = pipe(width=j.get('w', 768), height=j.get('h', 1344), num_inference_steps=n, **kw).images
    t1 = time.time() - t; im = pipe.vae.decode(lat.float() / pipe.vae.config.scaling_factor).sample; pipe.image_processor.postprocess(im)[0].save('%s/%s.png' % (out, j['id'])); print(j['id'], 'paint %.0fs decode %.0fs' % (t1, time.time() - t - t1), flush=True)
