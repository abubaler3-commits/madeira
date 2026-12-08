# Builds audio/noor.wav, data/audio.json and data/lyrics.json for the engine from the at-Takwir assets.
import json, subprocess, numpy as np, wave, sys
CINE='/home/claude/vid/cine'; ROOT='/home/claude/vid/noor'
OFF=3.6; SE=105.09; DUR=round(OFF+SE+8.4,3)
mix=f"[0]atrim=0:{SE},asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.05,afade=t=out:st={SE-0.3}:d=0.3,adelay={int(OFF*1000)}|{int(OFF*1000)},apad=whole_dur={DUR}[v];[1]asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur={DUR},atrim=0:{DUR},volume=1.4,afade=t=in:d=1.2,afade=t=out:st={DUR-2}:d=2[b];[v][b]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]"
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{CINE}/takwir/a.wav','-stream_loop','-1','-i',f'{CINE}/takwir/amb.wav','-filter_complex',mix,'-map','[a]','-t',str(DUR),'-c:a','pcm_s16le',f'{ROOT}/audio/noor.wav'],check=True)
# envelopes from the voice only (100 fps)
v=subprocess.run(['ffmpeg','-loglevel','error','-i',f'{CINE}/takwir/a.wav','-ac','1','-ar','16000','-f','s16le','-'],capture_output=True,check=True).stdout
x=np.frombuffer(v,np.int16).astype(np.float32)/32768
x=np.concatenate([np.zeros(int(OFF*16000),np.float32),x]); n=int(DUR*100)
x=np.pad(x,(0,max(0,n*160+800-len(x))))
rms=np.array([np.sqrt(np.mean(x[max(0,i*160-368):i*160+368]**2)) for i in range(n)])
def smooth(e):
    o=np.zeros_like(e); s=0
    for i,val in enumerate(e):
        k=0.63 if val>s else 0.105; s+=k*(val-s); o[i]=s
    return o
rms=smooth(rms); rms=np.clip(rms/np.percentile(rms,99),0,1)
r=lambda a:[round(float(q),3) for q in a]
bp=1.0; beats=list(np.round(np.arange(0,DUR,bp),3))
s=open(f'{CINE}/dataT3.js').read(); d=json.loads(s[s.index('{'):s.index('};')+1])
vn=json.loads(s[s.index('window.VNUM=')+12:].split(';')[0])
au={'duration':DUR,'bpm':60,'beat_period':bp,'time_signature':4,'beats':beats,'downbeats':beats[::4],
 'sections':[{'name':'intro','start':0,'end':OFF},{'name':'basmala','start':OFF,'end':OFF+2.6}]+
  [{'name':f"v{g['n']}",'start':round(OFF+g['s'],3),'end':round(OFF+g['s']+g['d'],3)} for g in d['segs']]+
  [{'name':'outro','start':round(OFF+d['recEnd']+0.4,3),'end':DUR}],
 'fps':100,'rms':r(rms),'low':r(rms*0),'mid':r(rms),'high':r(rms*0),'vocal':r(rms),'drums':r(rms*0),'bass':r(rms*0),'other':r(rms*0),
 'onsets':{'kick':[],'snare':[],'hat':[],'vocal':[[round(OFF+w,3),1.0] for g in d['segs'] for w in g['words']]},'offset':OFF,'notes':'at-Takwir, Saud al-Shuraim; recitation starts at offset.'}
json.dump(au,open(f'{ROOT}/data/audio.json','w'))
lines=[{'i':0,'n':0,'vn':0,'text':'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ','start':OFF+0.06,'end':OFF+2.31,'words':[]}]
bw=['بِسْمِ','اللَّهِ','الرَّحْمَٰنِ','الرَّحِيمِ']; bt=[0.06,0.55,1.05,1.65,2.31]
lines[0]['words']=[{'w':w,'start':round(OFF+bt[i],3),'end':round(OFF+bt[i+1],3)} for i,w in enumerate(bw)]
bad=[]
for g in d['segs']:
    n=g['n']; real=vn[str(n)]; txt=d['ar'][str(n)]; ws=txt.split(); ts=g['words']; e=g['s']+g['d']
    if len(ws)!=len(ts): bad.append((n,len(ws),len(ts)))
    k=len(ts); 
    # if counts differ, spread words proportionally over the given anchors
    if len(ws)!=k:
        tt=[g['s']+0.03+(g['d']-0.03)*sum(len(q) for q in ws[:i])/sum(len(q) for q in ws) for i in range(len(ws))]
    else: tt=ts
    wl=[{'w':w,'start':round(OFF+tt[i],3),'end':round(OFF+(tt[i+1] if i+1<len(ws) else e),3)} for i,w in enumerate(ws)]
    lines.append({'i':len(lines),'n':n,'vn':real,'text':txt,'start':round(OFF+g['s'],3),'end':round(OFF+e,3),'words':wl})
json.dump({'lines':lines},open(f'{ROOT}/data/lyrics.json','w'),ensure_ascii=False,indent=0)
print('DUR',DUR,'mismatch',bad)
