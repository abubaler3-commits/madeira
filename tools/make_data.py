#!/usr/bin/env python3
"""Build the engine's input files for one surah.

  python tools/make_data.py --voice recitation.wav --segs data/segs_<name>.json [--amb ambience.wav]
                            [--intro 3.6] [--outro 8.4] [--text data/text.json]

Writes:  audio/noor.wav     intro silence + recitation (+ ambience bed), the video's soundtrack
         data/audio.json    duration, a 60 bpm grid, sections (one per segment), 100 fps loudness envelope
         data/lyrics.json   line 0 = basmala, lines 1..N = recited segments, each with word timings

segs JSON (times in seconds of the recitation file):
  {"basmala": {"text": "...", "words": [t0, t1, t2, t3], "end": t},
   "segs": [{"n": 1, "vn": 1, "ar": "إِذَا الشَّمْسُ كُوِّرَتْ", "s": 2.70, "d": 2.08, "words": [2.73, 3.118, 3.701]}, ...]}
  n = running segment number (a repeated verse gets its own n), vn = real verse number,
  words = start time of every word of "ar" (same count as its space-separated words; if the
  counts differ the words are spread by letter count instead).
Word times can come from the arabic-transcribe-online skill (.words.json) or forced alignment.
Needs ffmpeg and numpy.
"""
import argparse, json, subprocess, pathlib
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--voice', required=True); ap.add_argument('--segs', required=True); ap.add_argument('--amb')
ap.add_argument('--intro', type=float, default=3.6); ap.add_argument('--outro', type=float, default=8.4)
a = ap.parse_args()
OFF = a.intro
D = json.load(open(a.segs, encoding='utf-8'))
SE = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.voice], capture_output=True, text=True, check=True).stdout)
DUR = round(OFF + SE + a.outro, 3)
(ROOT / 'audio').mkdir(exist_ok=True); (ROOT / 'data').mkdir(exist_ok=True)

v = f"[0]atrim=0:{SE},asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,afade=t=in:d=0.05,afade=t=out:st={SE-0.3}:d=0.3,adelay={int(OFF*1000)}|{int(OFF*1000)},apad=whole_dur={DUR}"
if a.amb:
    fc = v + f"[v];[1]asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur={DUR},atrim=0:{DUR},volume=1.4,afade=t=in:d=1.2,afade=t=out:st={DUR-2}:d=2[b];[v][b]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]"
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', a.voice, '-stream_loop', '-1', '-i', a.amb, '-filter_complex', fc]
else:
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', a.voice, '-filter_complex', v + '[a]']
subprocess.run(cmd + ['-map', '[a]', '-t', str(DUR), '-c:a', 'pcm_s16le', str(ROOT / 'audio/noor.wav')], check=True)

raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', a.voice, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
x = np.concatenate([np.zeros(int(OFF * 16000), np.float32), np.frombuffer(raw, np.int16).astype(np.float32) / 32768])
n = int(DUR * 100); x = np.pad(x, (0, max(0, n * 160 + 800 - len(x))))
rms = np.array([np.sqrt(np.mean(x[max(0, i * 160 - 368):i * 160 + 368] ** 2)) for i in range(n)])
s = 0; env = np.zeros_like(rms)
for i, q in enumerate(rms): s += (0.63 if q > s else 0.105) * (q - s); env[i] = s
env = np.clip(env / max(np.percentile(env, 99), 1e-6), 0, 1); r = [round(float(q), 3) for q in env]; z = [0.0] * n
segs = D['segs']; last_end = max(g['s'] + g['d'] for g in segs)
beats = [round(t, 3) for t in np.arange(0, DUR, 1.0)]
json.dump({'duration': DUR, 'bpm': 60, 'beat_period': 1.0, 'time_signature': 4, 'beats': beats, 'downbeats': beats[::4],
           'sections': [{'name': 'intro', 'start': 0, 'end': OFF}] + [{'name': f"v{g['n']}", 'start': round(OFF + g['s'], 3), 'end': round(OFF + g['s'] + g['d'], 3)} for g in segs]
           + [{'name': 'outro', 'start': round(OFF + last_end + 0.4, 3), 'end': DUR}],
           'fps': 100, 'rms': r, 'mid': r, 'vocal': r, 'low': z, 'high': z, 'drums': z, 'bass': z, 'other': z,
           'onsets': {'kick': [], 'snare': [], 'hat': [], 'vocal': [[round(OFF + w, 3), 1.0] for g in segs for w in g['words']]}, 'offset': OFF},
          open(ROOT / 'data/audio.json', 'w'))

b = D['basmala']; bw = b['text'].split(); bt = b['words'] + [b['end']]
lines = [{'i': 0, 'n': 0, 'vn': 0, 'text': b['text'], 'start': round(OFF + bt[0], 3), 'end': round(OFF + b['end'], 3),
          'words': [{'w': w, 'start': round(OFF + bt[i], 3), 'end': round(OFF + bt[i + 1], 3)} for i, w in enumerate(bw)]}]
for g in segs:
    ws = g['ar'].split(); e = g['s'] + g['d']; tt = g['words']
    if len(tt) != len(ws):
        tot = sum(len(q) for q in ws); tt = [g['s'] + 0.03 + (g['d'] - 0.03) * sum(len(q) for q in ws[:i]) / tot for i in range(len(ws))]
        print(f"segment {g['n']}: {len(ws)} words but {len(g['words'])} times — spread by letters")
    lines.append({'i': len(lines), 'n': g['n'], 'vn': g['vn'], 'text': g['ar'], 'start': round(OFF + g['s'], 3), 'end': round(OFF + e, 3),
                  'words': [{'w': w, 'start': round(OFF + tt[i], 3), 'end': round(OFF + (tt[i + 1] if i + 1 < len(ws) else e), 3)} for i, w in enumerate(ws)]})
json.dump({'lines': lines}, open(ROOT / 'data/lyrics.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'duration {DUR}s, {len(segs)} segments')
