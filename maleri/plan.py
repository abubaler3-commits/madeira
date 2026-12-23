# Which moment of the painted film is shown when. Every verse gets the picture that shows its own meaning, on the word that says it.
# key: (time in our sound track, moment in the painted film, centre of the 9:16 window, zoom). Times in seconds, x in pixels of the 1280-wide film.
import numpy as np
LEAD, BLEED = 0.15, 0.60
CLIPS = [
 # heaven: calm until «انشقت» (8.20), then it splits; it listens (v2); the earth is stretched (v3), casts out its dead and is left empty (v4-5). One unbroken shot.
 dict(id='v1-5', a=6.18, b=19.61, thread=(300, 330, 960, 720), K=[(5.9,.00,640,1),(7.95,.90,640,1),(9.1,3.45,635,1),(9.8,4.60,640,1),(10.3,5.05,640,1),(12.5,6.95,640,1),(13.52,8.75,640,1),(13.98,9.85,640,1),(15.55,12.30,700,1),(16.35,13.55,740,1),(19.6,14.72,800,1.05),(20.3,14.80,800,1.05)]),
 # v6: one man under his load; then an old man; at «فملاقيه» only the footprints he left, leading on
 dict(id='v6a', a=19.61, b=23.30, flip=1, thread=(300, 340, 1000, 720), K=[(19.4,15.22,520,1),(20.4,15.72,490,1),(21.6,16.30,345,1),(22.8,16.95,250,1),(23.9,17.35,205,1)]),
 dict(id='v6b-7', a=23.30, b=31.60, flip=1, thread=(0, 380, 1280, 720), K=[(23.1,21.12,560,1),(24.3,21.85,690,1),(25.45,22.55,645,1),(27.6,24.05,640,1),(28.1,24.42,660,1),(28.9,25.05,800,1),(29.44,25.60,820,1),(30.1,26.35,680,1),(31.45,27.60,440,1),(32.3,28.10,300,1)]),
 # v8: the film let the stains grow; here they draw back until the page is clean: an easy reckoning
 dict(id='v8', a=31.60, b=35.63, thread=(250, 380, 760, 720), K=[(31.4,30.58,740,1),(33.65,30.02,700,1),(35.6,29.42,660,1),(36.3,29.36,655,1.03)]),
 # v9: back to his people, in a garden
 dict(id='v9a', a=35.63, b=37.45, thread=(0, 330, 1280, 720), K=[(35.4,31.22,735,1),(36.4,31.72,650,1),(37.4,32.22,460,1),(38.1,32.36,380,1)]),
 dict(id='v9b', a=37.45, b=39.37, thread=(0, 230, 1280, 720), K=[(37.2,33.30,650,1),(38.3,33.72,690,1),(39.4,34.12,900,1),(40.1,34.22,930,1)]),
 # v10: one man, the book behind his back
 dict(id='v10', a=39.37, b=44.18, thread=(0, 330, 1280, 720), K=[(39.1,37.00,470,1),(41.0,37.70,450,1),(43.0,38.45,385,1),(44.9,38.92,300,1)]),
 # v11: he calls out for ruin
 dict(id='v11', a=44.18, b=47.14, thread=(0, 380, 1280, 720), K=[(43.9,39.32,985,1),(45.24,39.75,945,1),(46.2,40.35,820,1),(47.2,40.92,640,1),(47.9,41.05,590,1)]),
 # v12: only the fire
 dict(id='v12', a=47.14, b=49.17, K=[(46.9,34.98,835,1),(47.97,35.85,828,1.10),(49.2,36.72,838,1.30),(49.9,36.95,838,1.34)]),
 # v13: glad among his own, no thought of what is ahead; it fades
 dict(id='v13', a=49.17, b=53.19, thread=(300, 330, 1280, 720), K=[(48.9,41.45,770,1),(49.8,42.30,600,1),(51.0,43.50,520,1),(52.1,44.45,620,1),(53.2,45.50,600,1),(53.9,46.05,590,1)]),
 # v14: alone, he thought he would never return; the dark rises. v15: «بلى» - the light breaks in and finds the one who hid
 dict(id='v14-15', a=53.19, b=60.69, thread=(640, 330, 900, 720), K=[(52.9,47.42,505,1),(54.4,48.85,440,1),(55.35,49.95,370,1),(55.80,50.62,560,1),(56.15,51.05,850,1),(57.2,51.32,880,1.02),(60.6,51.70,890,1.10),(61.4,51.76,890,1.11)]),
 # v16 the red of dusk, v17 night gathers everyone home, v18 the moon grows full on «اتسق»
 dict(id='v16-18', a=60.69, b=67.40, thread=(0, 380, 1280, 720, 'glow'), K=[(60.4,55.02,700,1),(62.99,56.30,690,1),(64.2,57.10,570,1),(65.1,57.72,560,1),(65.5,58.05,690,1),(66.48,59.85,650,1),(67.4,60.45,640,1),(68.1,60.75,640,1)]),
 # v19: child, grown man and old man, then step upon step
 dict(id='v19', a=67.40, b=70.83, thread=(0, 330, 1280, 720), K=[(67.1,64.10,480,1),(68.84,65.00,690,1),(69.5,65.55,810,1),(70.2,66.25,655,1),(70.9,66.85,640,1),(71.6,67.10,635,1)]),
 # v20 what is it with them? v21 the recitation reaches them; some bow down, others stay standing
 dict(id='v20-21', a=70.83, b=78.71, thread=(0, 470, 1280, 720), K=[(70.5,67.92,815,1),(72.3,69.40,820,1),(73.3,70.25,700,1),(75.0,72.25,700,1),(76.2,73.60,850,1),(77.3,74.45,830,1),(78.7,75.20,720,1),(79.4,75.35,700,1)]),
 # v22 he turns it away; v23 what he hides in his chest; v24 through that dark to the fire
 dict(id='v22-24', a=78.71, b=88.13, K=[(78.4,75.92,610,1),(79.5,76.50,690,1),(80.63,77.02,705,1),(81.7,77.42,690,1),(83.4,78.60,740,1),(84.5,79.38,700,1),(85.0,79.80,905,1),(86.15,80.40,925,1.10),(88.1,81.10,930,1.34),(88.9,81.22,930,1.38)]),
 # v25: rivers and trees without end
 dict(id='v25', a=88.13, b=95.95, K=[(87.85,82.38,420,1),(88.9,83.10,400,1),(91.0,85.60,320,1),(92.5,87.60,300,1),(93.9,89.40,330,1),(94.9,90.55,560,1),(95.95,91.60,670,1),(96.8,91.95,680,1)]),
]
G = 240
def _smooth(v, s):
    k = np.exp(-0.5 * (np.arange(-int(3*s*G), int(3*s*G)+1) / (s*G)) ** 2); k /= k.sum(); p = len(k)//2
    return np.convolve(np.pad(v, p, mode='edge'), k, 'valid')
for c in CLIPS:
    K = np.array([k for k in c['K']], float); t = np.arange(K[0,0], K[-1,0], 1/G); c['t'] = t
    c['S'] = np.clip(_smooth(np.interp(t, K[:,0], K[:,1]), .10), K[:,1].min(), K[:,1].max()); c['X'] = _smooth(np.interp(t, K[:,0], K[:,2]), .22); c['Z'] = _smooth(np.interp(t, K[:,0], K[:,3]), .4)
def state(c, t): return tuple(float(np.interp(t, c['t'], c[k])) for k in 'SXZ')
def at(t):
    """clips on screen at t: [(clip, source time, x, zoom, share)], oldest first; share = how far the new one has bled in"""
    out = []
    for i, c in enumerate(CLIPS):
        s = c['a'] - LEAD; e = c['b'] - LEAD + BLEED
        if s <= t < e: out.append((c, *state(c, t), min(1, (t - s) / BLEED)))
    return out
if __name__ == '__main__':
    need = {}
    for n in range(3121):
        for c, s, x, z, u in at(n/30):
            for q in (int(s*24), int(s*24)+1): need.setdefault((c['id'], min(q, 2207)), []).append(x)
    print(len(need), 'source frames')
    for c in CLIPS:
        v = np.diff(c['S'])*G; print('%-7s %5.2f-%5.2f speed %.2f..%.2f' % (c['id'], c['a'], c['b'], np.percentile(v,2), np.percentile(v,98)))
