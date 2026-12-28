# The words in the world: each key word of the verse stands beside the thing it speaks of, with Ibn Kathir's meaning under it (word for word), tied to it by a line that follows the flight.
# ordkort.py track PAINTED OUT.json   finds the way of every point through its stretch
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import text as T, rejse as RJ
# verse, stretch, words of the verse (from, to), meaning, taken from the passage on verse; the point: at which part of the stretch, x, y (tenths of the picture); the label: x, y in pixels, 'h' grows to the right, 'v' to the left; from, to (seconds, None: by the recitation)
K = [
 (1, 'v1', (2, 3), 'وذلك يوم القيامة', 1, .62, .335, .33, 440, 930, 'h', None, None),
 (2, 'v2', (0, 2), 'استمعت لربها وأطاعت أمره', 2, .50, .17, .34, 330, 880, 'h', None, None),
 (3, 'v3', (1, 3), 'بُسطت ووُسِّعت', 3, .75, .40, .47, 560, 720, 'h', None, None),
 (4, 'v4', (0, 3), 'ألقت ما في بطنها من الأموات', 4, .50, .32, .26, 470, 860, 'h', None, None),
 (5, 'v5', (2, 3), 'وحق لها أن تطيع أمره', 2, .60, .40, .50, 500, 760, 'h', None, None),
 (6, 'v6a', (4, 5), 'ساع إلى ربك سعياً', 6, .60, .50, .47, 420, 700, 'v', None, None),
 (6, 'v6b', (8, 9), 'ستلقى ما عملت من خير', 6, .727, .667, .449, 620, 570, 'v', None, None),
 (6, 'v6b', None, 'أو شر', 6, .45, .16, .36, 255, 800, 'h', 26.65, None),
 (7, 'v7', (3, 5), None, 7, .60, .60, .565, 520, 780, 'v', None, None),
 (8, 'v8', (2, 4), 'سهلاً بلا تعسير', 7, .50, .45, .47, 620, 730, 'h', None, None),
 (9, 'v9', (1, 3), 'إلى أهله في الجنة', 9, .50, .50, .46, 620, 600, 'h', None, None),
 (10, 'v10', (4, 6), 'بشماله من وراء ظهره', 10, .60, .22, .50, 440, 760, 'h', None, None),
 (11, 'v11', (1, 3), 'خساراً وهلاكاً', 11, .615, .44, .359, 640, 560, 'h', None, None),
 (12, 'v12', (1, 2), None, 12, .50, .42, .49, 560, 700, 'h', None, None),
 (13, 'v13', (2, 5), 'فرحاً لا يفكر في العواقب', 13, .688, .42, .510, 500, 640, 'h', None, None),
 (14, 'v14', (2, 5), 'هو الرجوع', 14, .60, .52, .42, 660, 700, 'h', None, None),
 (15, 'v15', (0, 1), 'سيعيده الله كما بدأه', 15, .554, .491, .391, 610, 850, 'h', None, None),
 (16, 'v16', (2, 3), 'الحمرة', 16, .60, .36, .43, 450, 700, 'h', None, None),
 (17, 'v17', (1, 3), 'جمع', 17, .692, .676, .449, 620, 545, 'v', None, None),
 (18, 'v18', (0, 3), 'إذا تكامل نوره وأبدر', 18, .85, .62, .42, 578, 985, 'v', None, None),
 (19, 'v19', (1, 4), 'حالاً بعد حال', 19, .50, .60, .38, 690, 960, 'h', None, None),
 (20, 'v20', (2, 4), 'فماذا يمنعهم من الإيمان', 20, .50, .50, .40, 600, 900, 'h', None, None),
 (21, 'v21a', (1, 4), 'آيات الله وكلامه', 21, .50, .47, .54, 580, 760, 'h', None, None),
 (21, 'v21b', (4, 6), 'إعظاماً وإكراماً واحتراماً', 21, .40, .50, .50, 590, 720, 'h', None, None),
 (22, 'v22', (3, 4), 'من سجيتهم التكذيب والعناد', 22, .45, .76, .38, 640, 860, 'v', None, None),
 (23, 'v23', (2, 4), 'يكتمون في صدورهم', 23, .60, .49, .46, 610, 990, 'h', None, None),
 (24, 'v24', (1, 3), None, 24, .50, .55, .487, 520, 760, 'v', None, None),
 (25, 'v25a', (5, 7), 'في الدار الآخرة', 25, .853, .695, .371, 560, 520, 'v', None, None),
 (25, 'v25b', (7, 9), 'غير منقوص', 25, .50, .22, .28, 285, 760, 'h', None, None),
]
CALM = {('v6b', 'أو شر'): .3, ('v11', 'خساراً وهلاكاً'): .3} # smoke rolls away: its point follows only a part of the way
SPAN = {r[0]: (round(r[1]*6)/6, round(r[2]*6)/6) for r in RJ.R}
AFTER = {b[0] for a, b in zip(RJ.R, RJ.R[1:]) if RJ.PORT.get(a[0])} # stretches that open with a passage
LEAD = .34 # the ring and the line come this much before the words
def times(c): # when a label stands: its words come as they are recited, and it is gone before the camera flies on
    v, i, on, off = c[0], c[1], c[11], c[12]; l = T.LINES[v]; e = SPAN[i][1]-(.20 if RJ.PORT.get(i) else 0); return on or max(SPAN[i][0]+(.15 if i in AFTER else .05)+LEAD, l['words'][c[2][0]]['s']), off or min(e, l['end']+.30)
def words(c): return ' '.join(w['w'] for w in T.LINES[c[0]]['words'][slice(*c[2])]) if c[2] else None
for _c in K:
    if _c[3]: assert _c[3] in T.flat(T.SRC[str(_c[4])]), _c # the meaning stands word for word in the book
def track(P, out): # about 1.5 minutes
    D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); R = []; mem = {}
    for c in K:
        i = c[1]
        if i not in mem: n = len([x for x in os.listdir(f'{P}/{i}') if x.endswith('.png')]); mem[i] = [cv2.resize(cv2.imread(f'{P}/{i}/{k:04d}.png', 0), (288, 512), interpolation=cv2.INTER_AREA) for k in range(n)]
        G = mem[i]; n = len(G); k0 = int(round(c[5]*(n-1))); p = np.full((n, 2), np.nan); p[k0] = c[6]*288, c[7]*512
        for s in (1, -1):
            k = k0
            while 0 <= k+s < n:
                q = D.calc(G[k], G[k+s], None); x, y = p[k]; a, b = int(np.clip(x, 14, 273)), int(np.clip(y, 14, 497)); d = np.median(q[b-12:b+13:2, a-12:a+13:2].reshape(-1, 2), 0); d = np.clip(d, -4, 4); p[k+s] = np.clip(p[k]+d, (8, 60), (280, 330)); k += s
        w = 9; q = np.pad(p, ((w, w), (0, 0)), mode='reflect', reflect_type='odd'); g = np.exp(-np.linspace(-2, 2, 2*w+1)**2); p = np.stack([np.convolve(q[:, d], g/g.sum(), 'valid') for d in (0, 1)], 1); p = p[k0]+(p-p[k0])*CALM.get((i, c[3]), 1); R.append((p/np.array([288, 512])).round(5).tolist())
        if i == 'v19': R[-1] = [[(540+(659-540)*(1+.075*u))/1080, (1228+(730-1180)*(1+.075*u))/1920] for u in np.linspace(0, 1, n)] # the tree of arstid.py
        if i == 'v8': k = np.linspace(0, 92, n); R[-1] = np.stack([(535+np.interp(k, (0, 92), (0, -120)))/1080, (838+np.interp(k, (0, 45, 92), (0, 62, 80)))/1920], 1).round(5).tolist() # the drop of form.py
        print(i, c[2], 'from', np.round(R[-1][0], 2), 'to', np.round(R[-1][-1], 2), 'time %.2f-%.2f' % times(c), flush=True)
    json.dump(R, open(out, 'w'))
if __name__ == '__main__' and sys.argv[1] == 'track': track(*sys.argv[2:4])
