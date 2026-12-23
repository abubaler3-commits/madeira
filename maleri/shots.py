# The cut: which picture stands under which words. a/b = seconds in the sound track. k='film' = the user's painted film, re-timed; k='plate' = new painting.
import numpy as np, json, os
_L = json.load(open(os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/data/lyrics.json'))['lines']
INTRO, OUTRO = 3.55, 96.0; YB = 469; FW = 500 # YB: film row that lands where the painting ends; FW: width of the strip kept from the film
W_ = dict(kind='dot', n=70, r=2.4, col=(255, 246, 225), a=.55, v=(9, -10), soft=1.1)
EMB = dict(kind='dot', n=150, r=3.4, col=(255, 150, 60), a=1, v=(16, -190), wig=26, add=1, glow=1.0, flick=1)
SHOTS = [
 # a calm heaven over an empty valley, until the word «انشقت»
 dict(id='intro', k='plate', a=0, b=8.1, tone='paper', z=(1.0, 1.16), c=((.5, .5), (.5, .47)), par=(20, 0, 40), flow=[dict(y=(0, .42), v=(9, 0), curl=10)], parts=[W_], foot=1),
 dict(id='f1', k='film', a=8.02, b=9.75, tone='paper', bleed=.35, K=[(7.8, 1.02, 640, 2.0, 330), (8.2, 1.25, 640, 1.75, 330), (8.8, 2.10, 638, 1.25, 400), (9.8, 3.60, 636, 1.0, 469), (10.5, 4.3, 636, 1.0, 469)]),
 dict(id='v2', k='plate', a=9.70, b=12.5, tone='paper', z=(1.14, 1.0), stars=.8, flow=[dict(v=(0, 6), curl=14, y=(0, .8))]),
 # the earth is stretched flat, casts out what it held, and listens
 dict(id='f3', k='film', a=12.45, b=13.95, tone='paper', thread=(250, 330, 1000, 505), K=[(12.2, 7.72, 640, 1, 469), (12.8, 7.95, 640, 1, 469), (13.5, 8.75, 640, 1, 469), (14.0, 9.55, 640, 1, 469), (14.7, 9.72, 640, 1, 469)]),
 dict(id='v4', k='plate', a=13.90, b=16.40, tone='paper', z=(1.0, 1.15), flow=[dict(v=(10, -16), curl=16, far=.45)], parts=[dict(W_, n=140, v=(14, -60), r=3)]),
 dict(id='v5', k='plate', a=16.35, b=19.55, tone='paper', z=(1.12, 1.0), flow=[dict(y=(0, .45), v=(10, 0), curl=8)], parts=[W_]),
 # man: toiling with his load, on to what he has done
 dict(id='v6a', k='plate', a=19.50, b=23.45, tone='paper', z=(1.0, 1.2), par=(30, 0, 60), flow=[dict(y=(0, .3), v=(9, 0), curl=8)], parts=[W_]),
 dict(id='v6b', k='plate', a=23.40, b=27.75, tone='paper', z=(1.0, 1.22), par=(10, 0, 70), parts=[W_]),
 # the book in the right hand; the page made clean; home to his people
 dict(id='v7', k='plate', a=27.70, b=31.50, tone='paper', z=(1.0, 1.15), parts=[dict(W_, col=(255, 226, 150), add=1, glow=.6, a=.8, v=(6, -34))]),
 dict(id='f8', k='film', a=31.45, b=35.55, tone='paper', K=[(31.2, 30.52, 735, 1, 469), (33.65, 30.02, 700, 1, 469), (35.5, 29.42, 655, 1, 469), (36.2, 29.36, 650, 1, 469)]),
 dict(id='v9', k='plate', a=35.50, b=39.30, tone='paper', z=(1.0, 1.16), par=(16, 0, 60), sway=5, parts=[dict(W_, kind='dot', col=(255, 190, 196), r=4.5, a=.8, v=(-22, 46))]),
 # the book behind the back; the cry; the blaze; the feast that forgot
 dict(id='f10', k='film', a=39.25, b=44.10, tone='ink', thread=(0, 300, 1280, 505), grade=dict(sat=.55, con=1.12), K=[(39.0, 37.10, 470, 1.12, 469), (41.0, 37.75, 445, 1.12, 469), (43.0, 38.45, 385, 1.12, 469), (44.8, 38.88, 310, 1.12, 469)]),
 dict(id='v11', k='plate', a=44.05, b=47.05, tone='ink', z=(1.16, 1.0), flow=[dict(v=(8, -10), curl=22, far=.6)], parts=[dict(W_, col=(190, 180, 170), a=.35, v=(6, 30))]),
 dict(id='v12', k='plate', a=47.00, b=49.10, tone='ink', z=(1.0, 1.22), flow=[dict(v=(0, -120), curl=60, hot=1, free=1), dict(v=(12, -30), curl=20)], per=1.5, flicker=.16, parts=[EMB]),
 dict(id='v13', k='plate', a=49.05, b=53.15, tone='ink', z=(1.0, 1.14), par=(22, 0, 40), flicker=.10),
 # he thought nothing returns; «بلى»: what was dead stands green, and the light finds the one who hid
 dict(id='v14', k='plate', a=53.10, b=55.80, tone='ink', z=(1.0, 1.08), flow=[dict(y=(0, .36), v=(14, 5), curl=14)], parts=[dict(W_, col=(214, 190, 160), kind='streak', n=60, v=(240, 20), a=.35)]),
 dict(id='v15', k='plate', a=55.72, b=58.70, tone='ink', bleed=1.1, z=(1.08, 1.16), flow=[dict(y=(0, .36), v=(14, 5), curl=14)], parts=[dict(W_, col=(255, 240, 190), a=.6)]),
 dict(id='f15', k='film', a=58.60, b=60.65, tone='ink', thread=(640, 300, 900, 505), K=[(58.4, 51.02, 860, 1, 469), (59.2, 51.35, 885, 1.02, 469), (60.6, 51.72, 895, 1.06, 469), (61.3, 51.78, 895, 1.07, 469)]),
 # the oaths: dusk, night and what it gathers, the moon grown full; then stage after stage
 dict(id='v16', k='plate', a=60.58, b=62.92, tone='ink', z=(1.14, 1.0), flow=[dict(y=(0, .5), v=(16, 0), curl=10)]),
 dict(id='v17', k='plate', a=62.86, b=65.08, tone='ink', z=(1.0, 1.12), stars=.5, flicker=.10),
 dict(id='f18', k='film', a=65.02, b=67.35, tone='ink', K=[(64.8, 57.95, 690, 1, 469), (65.6, 58.35, 680, 1, 469), (66.48, 59.85, 650, 1, 469), (67.4, 60.45, 640, 1, 469), (68.0, 60.6, 640, 1, 469)]),
 dict(id='v19a', k='plate', a=67.30, b=68.80, tone='paper', z=(1.0, 1.07), bleed=.4),
 dict(id='v19b', k='plate', a=68.75, b=69.62, tone='paper', z=(1.07, 1.12), bleed=.4),
 dict(id='v19c', k='plate', a=69.50, b=70.80, tone='paper', z=(1.12, 1.18), bleed=.4, parts=[dict(W_, n=170, col=(255, 255, 255), a=.9, r=3.6, v=(-30, 120))]),
 # what keeps them? the light stands at the door; the recitation is heard, the prayer rug stays empty
 dict(id='v20', k='plate', a=70.74, b=73.25, tone='ink', z=(1.0, 1.15), flicker=.06, parts=[dict(W_, col=(255, 214, 140), add=1, glow=.4, a=.6)]),
 dict(id='v21a', k='plate', a=73.20, b=75.72, tone='ink', z=(1.0, 1.15), parts=[dict(W_, col=(255, 224, 160), add=1, glow=.4, a=.6)]),
 dict(id='v21b', k='plate', a=75.66, b=78.62, tone='ink', z=(1.12, 1.0), parts=[dict(W_, col=(255, 224, 160), add=1, glow=.3, a=.5)]),
 # he turns it away; what he hides in his chest; what is made ready
 dict(id='f22', k='film', a=78.56, b=84.65, tone='ink', grade=dict(sat=.72, con=1.06), K=[(78.3, 75.95, 640, 1.05, 469), (79.5, 76.50, 690, 1.05, 469), (80.63, 77.02, 705, 1.05, 469), (81.7, 77.42, 690, 1, 469), (83.4, 78.62, 740, 1, 469), (84.7, 79.30, 705, 1, 469), (85.4, 79.42, 705, 1, 469)]),
 dict(id='v24', k='plate', a=84.58, b=88.05, tone='ink', z=(1.0, 1.2), flow=[dict(v=(0, -36), curl=46, hot=1, edge=120), dict(y=(0, .5), v=(18, 0), curl=26)], per=2.2, flicker=.14, parts=[dict(EMB, n=90, v=(20, -110)), dict(W_, n=80, col=(120, 116, 112), a=.6, v=(10, 70))]),
 # but for those who believed: rivers and fruit without end
 dict(id='v25a', k='plate', a=87.98, b=92.10, tone='paper', z=(1.0, 1.14), flow=[dict(y=(0, .3), v=(9, 0), curl=6)], sway=5, parts=[dict(W_, col=(255, 236, 170), add=1, glow=.5, a=.7, v=(6, -22))]),
 dict(id='v25b', k='plate', a=92.00, b=96.10, tone='paper', z=(1.0, 1.22), par=(10, 0, 70), sway=4, parts=[dict(W_, col=(255, 236, 170), add=1, glow=.5, a=.7, v=(6, -22))]),
 dict(id='outro', k='plate', a=96.00, b=104.04, tone='paper', bleed=1.0, z=(1.0, 1.1), flow=[dict(y=(0, .4), v=(9, 0), curl=8)], parts=[W_]),
]
for i, q in enumerate(SHOTS): q['end'] = SHOTS[i+1]['a'] + SHOTS[i+1].get('bleed', .55) if i+1 < len(SHOTS) else 200
G = 240
def _sm(v, s): k = np.exp(-.5*(np.arange(-int(3*s*G), int(3*s*G)+1)/(s*G))**2); k /= k.sum(); p = len(k)//2; return np.convolve(np.pad(v, p, mode='edge'), k, 'valid')
def _tab(p):
    if '_t' not in p: K = np.array(p['K'], float); t = np.arange(K[0, 0], K[-1, 0], 1/G); p['_t'] = t; p['_v'] = [np.clip(_sm(np.interp(t, K[:, 0], K[:, j]), .1 if j == 1 else .22), K[:, j].min(), K[:, j].max()) for j in range(1, 5)]
    return p['_t'], p['_v']
def fstate(p, t): a, v = _tab(p); return tuple(float(np.interp(t, a, x)) for x in v)
def frange(p): # film frames needed, and the middle of the strip kept
    a, v = _tab(p); m = (a >= p['a']-.05) & (a <= p['end']+.05); s = v[0][m]; x = v[1][m]; return int(s.min()*24), int(s.max()*24)+2, float((x.min()+x.max())/2)
def verse_at(t):
    for i, l in enumerate(_L):
        a = l['start']-.22 if i else 3.55; b = (_L[i+1]['start']-.30) if i+1 < len(_L) else 95.95
        if a <= t < b: return i, float(min(1, (t-a)/.22, (b-t)/.16)), tone_at(l['start']+.7)
    return None, 0, 'paper'
def tone_at(t):
    r = 'paper'
    for q in SHOTS:
        if t >= q['a']+.28: r = q['tone']
    return r
def titles(o, t, T, seg, eio):
    a = eio(seg(t, .15, .8))*(1-eio(seg(t, 3.15, 3.55)))
    if a > 0: T.big(o, [(430, 'نور الهداية', 'AmiriBold', 128, 'lit'), (1380, 'سورة الانشقاق', 'AmiriBold', 92, 'lit'), (1492, 'القارئ سعود الشريم', 'Amiri', 52, 'body'), (1580, 'تفسير ابن كثير', 'Amiri', 44, 'head')], float(a), 'paper')
    a = eio(seg(t, 97.0, 97.9))*(1-eio(seg(t, 103.5, 104.0)))
    if a > 0: T.big(o, [(430, 'نور الهداية', 'AmiriBold', 128, 'lit'), (560, '@nuuralhidayaa', 'Amiri', 50, 'body'), (1400, 'سورة الانشقاق', 'AmiriBold', 80, 'lit'), (1500, 'القارئ سعود الشريم', 'Amiri', 48, 'body')], float(a), 'paper')
