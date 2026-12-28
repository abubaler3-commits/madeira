# The page over the film: the way through the surah in seven parts, the word labels, the verse, Ibn Kathir. All of it stands inside the part of the screen that Instagram leaves free.
import os, sys, json, functools, numpy as np, cv2
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import text as T, ordkort as O
eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1); f32 = np.float32
GOLD, PALE, IVORY = (240, 194, 104), (255, 216, 136), (246, 239, 224) # RGB
L = T.LINES; START = [l['start'] for l in L]+[95.75]
# the parts: first verse, last verse, heading (ours), sign
PARTS = [(1, 5, 'يوم القيامة', 'himmel'), (6, 6, 'سعي الإنسان', 'vej'), (7, 9, 'كتابٌ باليمين', 'bog'), (10, 15, 'كتابٌ وراء الظهر', 'mørk'), (16, 19, 'قَسَمٌ بالشفق والليل والقمر', 'måne'), (20, 24, 'إعراضٌ وتكذيب', 'dør'), (25, 25, 'أجرٌ غير ممنون', 'træ')]
NX = [930-130*k for k in range(7)]; NY = 206; part = lambda v: next(k for k, p in enumerate(PARTS) if p[0] <= v <= p[1])
SIDE = {**{v: '١٩٢٥' for v in range(1, 8)}, 8: '١٩٢٥–١٩٢٦', **{v: '١٩٢٦' for v in range(9, 18)}, 18: '١٩٢٧', 19: '١٩٢٧', 20: '١٩٢٧–١٩٢٨', **{v: '١٩٢٨' for v in range(21, 26)}} # page in the printed book
def sign(d, k, cx, cy, r, c, w): # small line drawings, r = half size
    P = lambda *q: [(cx+x*r, cy+y*r) for x, y in q]; ln = lambda *q: d.line(P(*q), fill=c, width=w, joint='curve'); arc = lambda x, y, a, s, e: d.arc((cx+(x-a)*r, cy+(y-a)*r, cx+(x+a)*r, cy+(y+a)*r), s, e, fill=c, width=w); cur = lambda f, n=26: ln(*[f(i/(n-1)) for i in range(n)])
    if k == 'himmel': arc(0, .5, .98, 180, 253); arc(0, .5, .98, 287, 360); ln((-.98, .5), (.98, .5)); ln((-.10, -.80), (-.26, -.40), (.12, -.16), (-.14, .14), (.04, .5)); ln((-.5, .82), (.5, .82))
    if k == 'vej': # a road that runs to the low sun
        for q in (-1, 1): ln((q*.86, .90), (q*.10, -.14))
        ln((-1, -.14), (1, -.14)); arc(0, -.14, .40, 180, 360); ln((0, .90), (0, .56)); ln((0, .34), (0, .12)); ln((0, -.70), (0, -.92)); ln((-.42, -.58), (-.56, -.74)); ln((.42, -.58), (.56, -.74))
    if k == 'bog':
        for q in (-1, 1): cur(lambda u: (q*u*.98, .30-.22*np.sin(u*3.14))); cur(lambda u: (q*u*.98, .86-.22*np.sin(u*3.14))); ln((q*.98, .30), (q*.98, .86))
        ln((0, .30), (0, .86)); ln((0, -.22), (0, -.90)); ln((-.42, -.16), (-.74, -.70)); ln((.42, -.16), (.74, -.70))
    if k == 'mørk':
        ln((-.78, .10), (.60, .10), (.84, .32), (.84, .88), (-.54, .88), (-.78, .66), (-.78, .10)); ln((-.78, .10), (-.54, .32), (.84, .32)); ln((-.54, .32), (-.54, .88))
        for x in (-.36, 0, .36): cur(lambda u, x=x: (x+.13*np.sin(u*6.3+x*3), -.14-.74*u))
    if k == 'måne': # two circles: the light that is left between them
        g = np.arccos((.86**2+.52**2-.70**2)/(2*.86*.52)); g2 = np.arccos((.70**2+.52**2-.86**2)/(2*.70*.52)); cur(lambda u: (-.12+.86*np.cos(g+(6.2832-2*g)*u), .86*np.sin(g+(6.2832-2*g)*u)), 50); cur(lambda u: (.40+.70*np.cos(3.1416-g2+0*u+2*g2*u*0+(2*(np.pi-(np.pi-g2)))*u), .70*np.sin(3.1416-g2+2*g2*u)), 40); ln((.62, -.26), (.76, -.04), (.62, .18), (.48, -.04), (.62, -.26), (.76, -.04))
    if k == 'dør': ln((-.66, .88), (-.66, -.10)); ln((.66, .88), (.66, -.10)); cur(lambda u: (-.66+.66*np.sin(u*1.571)**1.2, -.10-.80*(1-np.cos(u*1.571))**.8)); cur(lambda u: (.66-.66*np.sin(u*1.571)**1.2, -.10-.80*(1-np.cos(u*1.571))**.8)); ln((0, -.88), (0, .88)); ln((-.92, .88), (.92, .88)); arc(-.22, .30, .08, 0, 360); arc(.22, .30, .08, 0, 360)
    if k == 'træ':
        for x, y, q, e, h in ((-.40, -.18, .40, 60, 285), (.40, -.18, .40, 255, 120), (0, -.52, .42, 185, 355)): arc(x, y, q, e, h)
        ln((0, .58), (0, -.25)); ln((0, .14), (.24, -.12)); ln((0, .30), (-.24, .02)); cur(lambda u: (-.92+1.84*u, .72+.06*np.sin(u*12.6))); cur(lambda u: (-.52+1.04*u, .95+.05*np.sin(u*9.4)))
def rgba(w, h, draw, z=3): # drawn large, brought down: fine even lines
    im = Image.new('RGBA', (w*z, h*z), (0, 0, 0, 0)); draw(ImageDraw.Draw(im), z); a = np.asarray(im).astype(f32); a[..., :3] *= a[..., 3:]/255; a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); a[..., :3] /= np.maximum(a[..., 3:], 1)/255; return a
def lay(o, im, x, y, a=1.): # RGBA layer at a whole pixel
    if a <= 0: return
    h, w = im.shape[:2]; x0, y0 = max(0, x), max(0, y); x1, y1 = min(o.shape[1], x+w), min(o.shape[0], y+h); q = im[y0-y:y1-y, x0-x:x1-x]; al = q[..., 3:]/255*a; o[y0:y1, x0:x1] = o[y0:y1, x0:x1]*(1-al)+q[..., 2::-1]*al
@functools.lru_cache(40)
def node(k, st): # st: 0 ahead, 1 here, 2 behind
    r = 40 if st == 1 else 31
    def draw(d, z):
        c = 50*z; d.ellipse((c-r*z, c-r*z, c+r*z, c+r*z), fill=(18, 14, 12, 205 if st else 150), outline=(*GOLD, 255) if st else (230, 222, 204, 120), width=int((3.2 if st == 1 else 2.2)*z)); sign(d, PARTS[k][3], c, c, r*.56*z, (*PALE, 255) if st == 1 else (*IVORY, 235) if st else (230, 222, 204, 135), int((3 if st == 1 else 2.4)*z))
    return rgba(100, 100, draw)
@functools.lru_cache(8)
def glow(r, c): g = np.hypot(*np.meshgrid(np.arange(-r, r+1), np.arange(-r, r+1)))/r; return (np.clip(1-g, 0, 1)**2.2)[..., None]*np.array(c[::-1], f32)
def add(o, g, x, y, a):
    r = g.shape[0]//2; x, y = int(round(x)), int(round(y)); x0, y0, x1, y1 = max(0, x-r), max(0, y-r), min(1080, x+r+1), min(1920, y+r+1)
    if x1 > x0 and y1 > y0: o[y0:y1, x0:x1] += g[y0-y+r:y1-y+r, x0-x+r:x1-x+r]*a
def bar(o, x0, x1, y, h, c, a): # a level line with soft ends in part pixels
    x0, x1 = sorted((x0, x1)); i, j = int(np.floor(x0)), int(np.ceil(x1)); m = np.ones(max(j-i, 1), f32); m[0] = 1-(x0-i); m[-1] *= 1-(j-x1); m = (m*a)[None, :, None]; o[y:y+h, i:j] = o[y:y+h, i:j]*(1-m)+np.array(c[::-1], f32)*m
@functools.lru_cache(40)
def head(big, small):
    def draw(d, z): d.text((430*z, 44*z), big, font=T.F('AmiriBold', 50*z), fill=(*IVORY, 255), anchor='mm', **T.kw); d.text((430*z, 98*z), small, font=T.F('AmiriBold', 33*z), fill=(*PALE, 255), anchor='mm', **T.kw)
    im = rgba(860, 130, draw, 2); s = cv2.GaussianBlur(cv2.dilate(im[..., 3], np.ones((25, 25))), (0, 0), 12)/255; s = np.clip(s*1.3, 0, 1)*np.clip(np.minimum(np.arange(130), 129-np.arange(130))/22, 0, 1)[:, None]; return im, s[..., None].astype(f32)
_y = np.arange(1920, dtype=f32)[:, None, None]; TOP = (np.clip((520-_y)/300, 0, 1)**1.3)[:520]
def where(t): # how far along the line: whole parts and the piece of the present one
    v = max(1, max(i for i in range(26) if START[i] <= max(t, START[1]))); k = part(v); a, b, *_ = PARTS[k]; u = (v-a+float(seg(t, START[v], START[v+1])))/(b-a+1); return v, k, u
def header(o, t, a, end=False):
    if a <= 0: return
    o[:520] *= 1-TOP*.62*a; v, k, u = where(t); here = -1 if t < START[1]-.1 else k; k = 0 if here < 0 else k; u = 0 if here < 0 else u; into = a*float(1)
    draw = float(eio(seg(t, 3.5, 4.9))) # the line is laid out from right to left while the basmala is said
    bar(o, NX[0], NX[0]-780*draw, NY-1, 2, (232, 224, 206), .38*a)
    for i, p in enumerate(PARTS[:-1]):
        n = p[1]-p[0]+1
        for j in range(1, n): x = NX[i]-130*j/n; q = float(seg(draw*780, NX[0]-x-10, NX[0]-x+10)); done = i < k or (i == k and j <= u*n); o[NY-6:NY+6, int(x)-1:int(x)+1] = o[NY-6:NY+6, int(x)-1:int(x)+1]*(1-.8*a*q)+np.array((PALE if done else (200, 192, 176))[::-1], f32)*.8*a*q*(1 if done else .7)
    if here >= 0:
        x = NX[k]-130*u if k < 6 else NX[6]; bar(o, NX[0], x, NY-2, 4, GOLD, .95*a)
        if k < 6: add(o, glow(46, PALE), x, NY, .75*a)
    for i in range(7):
        q = float(seg(draw*780, NX[0]-NX[i]-30, NX[0]-NX[i]+30)) if i else float(eio(seg(t, 3.5, 3.9))); s = 0 if i > here else 1 if i == here else 2
        if i == here: g = float(eio(seg(t, START[PARTS[i][0]]-.15, START[PARTS[i][0]]+.35))); lay(o, node(i, 0), NX[i]-50, NY-50, a*q*(1-g)); add(o, glow(95, GOLD), NX[i], NY, a*q*g*(.34+.05*np.sin(t*2.1))); lay(o, node(i, 1), NX[i]-50, NY-50, a*q*g)
        else: lay(o, node(i, s), NX[i]-50, NY-50, a*q)
    def title(b, s, al, dx):
        if al <= 0: return
        im, sh = head(b, s); x, y = 110+int(round(dx)), 262; w = min(860, 1080-x); x0 = max(0, -x); q = o[y:y+130, x+x0:x+w]; q[:] = soft(q, sh[:, x0:w]*al, .34); lay(o, im, x, y, al)
    ar = T.AR; rows = [(3.6, START[1]-.12, 'سورة الانشقاق', 'مكية · ٢٥ آية')]+[(START[p[0]]-.12, START[p[1]+1]-.12 if p[1] < 25 else 97, p[2], f'الآيات {ar(p[0])}–{ar(p[1])}' if p[1] > p[0] else f'الآية {ar(p[0])}') for p in PARTS]
    for x, y, b, s in rows: al = float(eio(seg(t, x, x+.45))*(1-eio(seg(t, y-.25, y)))); title(b, s, al*a, 46*(1-eio(seg(t, x, x+.6))))
TR = json.load(open(os.environ['ORD'])) if os.environ.get('ORD') else None
@functools.lru_cache(16)
def label(i):
    c = O.K[i]; w = O.words(c); r = c[10] == 'h'; W, H = 760, 350; fw, fg = T.F('AmiriQuran', 60), T.F('Amiri', 46); ww = T.wl(fw, w) if w else 0; gw = T.wl(fg, c[3]) if c[3] else 0; ln = max(ww, gw)+34
    def draw(d, z):
        x = 100*z+ln*z/2 if r else (W-100)*z-ln*z/2
        if w: q = T.F('AmiriQuran', 60*z); y = min(108*z, 163*z-(d.textbbox((x, 0), w, font=q, anchor='mm', **T.kw)[3])); d.text((x, y), w, font=q, fill=(*PALE, 255), anchor='mm', **T.kw)
        if c[3]: d.text((x, 220*z), c[3], font=T.F('Amiri', 46*z), fill=(*IVORY, 255), anchor='mm', **T.kw)
    im = rgba(W, H, draw, 2); A = im[..., 3]; s = cv2.GaussianBlur(cv2.dilate(A, np.ones((31, 31))), (0, 0), 26)/255; n = cv2.GaussianBlur(cv2.dilate(A, np.ones((5, 5))), (0, 0), 5)/255; return im, (np.clip(s*1.25, 0, 1)[..., None], np.clip(n*1.15, 0, 1)[..., None]), ln
def soft(q, k, dark, z=8, r=2.6): h, w = q.shape[:2]; b = cv2.resize(cv2.GaussianBlur(cv2.resize(q, (max(2, w//z), max(2, h//z)), interpolation=cv2.INTER_AREA), (0, 0), r), (w, h), interpolation=cv2.INTER_CUBIC); return q*(1-k)+b*(1-dark)*k # the ground behind words: out of focus and darker
def labels(o, t, pos): # pos(stretch, t): how far the stretch has come, 0..1.  In order: the ring on the thing, the line to the corner, the line under the words, and the words from right to left as they are recited
    for i, c in enumerate(O.K):
        on, off = O.times(c); u = t-on+O.LEAD
        if u < 0 or t >= off: continue
        a = float(1-eio(seg(t, off-.22, off))); p = TR[i]; f = np.clip(pos(c[1], t), 0, 1)*(len(p)-1); k = min(int(f), len(p)-2); x, y = (np.array(p[k])*(1-f+k)+np.array(p[k+1])*(f-k))*(1080, 1920)
        im, sh, ln = label(i); r = c[10] == 'h'; lx, ly = c[8], c[9]; g, e, w, m, v = (float(eio(seg(u, *q))) for q in ((0, .14), (.06, .24), (.22, .40), (.30, .76), (.18, .56)))
        X0 = lx-100 if r else lx-660; Y0 = ly-175; d = (130+ln if r else 690)-np.arange(760, dtype=f32); m = np.clip((m*(ln+60+110)-d)/110, 0, 1)[None, :, None]*a
        x0, x1 = max(0, X0), min(1080, X0+760); q = o[Y0:Y0+350, x0:x1]; s = slice(x0-X0, x1-X0); li = float(np.clip((q[90:270, 60:-60].mean()-60)/80, 0, 1)); q[:] = soft(q, sh[0][:, s]*m[:, s]*a, .32+.34*li); q *= 1-(.36+.32*li)*sh[1][:, s]*m[:, s]*a; al = im[:, s, 3:]/255*m[:, s]; q[:] = q*(1-al)+im[:, s, 2::-1]*al
        M = np.zeros((760, 1080), np.uint8); P = lambda x, y: (int(round(x*16)), int(round((y-360)*16))); dx, dy = lx-x, ly-y; n = max(np.hypot(dx, dy), 1); R = 15
        A = (x+dx/n*R, y+dy/n*R); B = (A[0]+(lx-A[0])*e, A[1]+(ly-A[1])*e)
        if n > R+4 and e > 0: cv2.line(M, P(*A), P(*B), 230, 2, cv2.LINE_AA, 4)
        if w > 0: cv2.line(M, P(lx, ly), P(lx+ln*w*(1 if r else -1), ly), 230, 2, cv2.LINE_AA, 4)
        cv2.circle(M, P(x, y), int(R*g*16), 255, 2, cv2.LINE_AA, 4); cv2.circle(M, P(x, y), int(5*g*16), 255, -1, cv2.LINE_AA, 4)
        v = (u % 1.5)/1.1; ping = np.zeros_like(M)
        if v < 1: cv2.circle(ping, P(x, y), int((R+46*v)*16), int(170*(1-v)**1.5*g), 2, cv2.LINE_AA, 4)
        S = cv2.GaussianBlur(M, (0, 0), 7).astype(f32)[..., None]/255; Q = np.maximum(M, ping).astype(f32)[..., None]/255*a; o[360:1120] = o[360:1120]*(1-np.clip(S*1.1, 0, .6)*a**3)*(1-Q)+np.array(PALE[::-1], f32)*Q
TW = 840
@functools.lru_cache(60)
def body(n, rows): # Ibn Kathir: heading, page, text; a second layer holds the words that stand in the picture
    vn = L[n]['vn']; txt = T.tafsir_text(vn); dy = 50 if rows > 1 else 0; ph = [c[3] for c in O.K if c[0] == vn and c[3] and c[3] in txt]; s = 56
    while True:
        f = T.F('Amiri', s); R = T.wrap(txt, f, TW)
        if len(R) <= (1 if s > 50 else 2 if s > 43 else 3 if s > 40 else 4 if s > 36 else 5): break
        s -= 1
    def base(d, z):
        x = [960*z, 120*z]; y = 300*z+dy*z; d.text((x[0], y), 'تفسير ابن كثير', font=T.F('AmiriBold', 34*z), fill=(*GOLD, 255), anchor='rm', **T.kw); w = T.wl(T.F('AmiriBold', 34*z), 'تفسير ابن كثير'); p = f'اليسير · ص {SIDE[vn]}'; d.text((x[1], y), p, font=T.F('Amiri', 27*z), fill=(222, 210, 184, 190), anchor='lm', **T.kw); q = T.wl(T.F('Amiri', 27*z), p); d.line((x[1]+q+22*z, y+4*z, x[0]-w-22*z, y+4*z), fill=(*GOLD, 120), width=int(1.6*z))
        for i, l in enumerate(R): d.text((540*z, y+(38+s*.55)*z+i*s*1.42*z), l, font=T.F('Amiri', s*z), fill=(238, 231, 215, 255), anchor='mm', **T.kw)
    def mark(d, z):
        y = 300*z+dy*z; f = T.F('Amiri', s*z); tok = txt.split(); on = np.zeros(len(tok), bool)
        for p in ph:
            q = p.split(); j = next((j for j in range(len(tok)) if all(tok[j+m].strip('،.؟:') == q[m] for m in range(len(q)) if j+m < len(tok)) and j+len(q) <= len(tok)), None)
            if j is not None: on[j:j+len(q)] = True
        j = 0
        for i, l in enumerate(R):
            ws = l.split(); x = 540*z+T.wl(f, l)/2; k = 0
            while k < len(ws):
                if on[j+k]:
                    e = k
                    while e < len(ws) and on[j+e]: e += 1
                    d.text((x-(T.wl(f, ' '.join(ws[:k])+' ') if k else 0), y+(38+s*.55)*z+i*s*1.42*z), ' '.join(ws[k:e]), font=f, fill=(*PALE, 255), anchor='rm', **T.kw); k = e
                else: k += 1
            j += len(ws)
    return rgba(1080, 880, base, 2), rgba(1080, 880, mark, 2) if ph else None, len(R)
def tafsir(o, n, t, a, rows):
    b, m, k = body(n, rows); lay(o, b, 0, T.OY, a)
    if m is not None: on = min(O.times(c)[0] for c in O.K if c[0] == L[n]['vn'] and c[3]); lay(o, m, 0, T.OY, a*float(eio(seg(t, on+.2, on+.7))))
def foot(o, a):
    f = T._c.get('fod')
    if f is None: f = T._c['fod'] = rgba(1080, 110, lambda d, z: (d.text((540*z, 34*z), 'نور الهداية', font=T.F('AmiriBold', 36*z), fill=(*GOLD, 255), anchor='mm', **T.kw), d.text((540*z, 80*z), '@nuuralhidayaa', font=T.F('Amiri', 27*z), fill=(226, 216, 194, 200), anchor='mm')), 2)
    lay(o, f, 0, 1700, a)
@functools.lru_cache(8)
def lines(key): # a still group of centred lines: ((y, text, font, size, colour), ...)
    im = rgba(1080, 1920, lambda d, z: [d.text((540*z, y*z), s, font=T.F(f, k*z), fill=(*c, 255), anchor='mm', **({} if s.startswith('@') else T.kw)) for y, s, f, k, c in key], 1); s = cv2.resize(cv2.GaussianBlur(cv2.resize(im[..., 3], (270, 480), interpolation=cv2.INTER_AREA), (0, 0), 9), (1080, 1920))/255; return im, np.clip(s*1.9, 0, 1)[..., None]
def group(o, key, a, dy=0):
    if a <= 0: return
    im, s = lines(key); o *= 1-.58*a*s; lay(o, im, 0, int(round(dy)), a)
def rule(o, y, a, w=250): # a fine line with a small star in the middle
    if a <= 0: return
    bar(o, 540-28, 540-28-w*a, y, 2, GOLD, .8*a); bar(o, 540+28, 540+28+w*a, y, 2, GOLD, .8*a); M = np.zeros((48, 48), np.uint8)
    for q in (0, 45): p = [(24+13*np.cos(np.radians(q+45+90*i)), 24+13*np.sin(np.radians(q+45+90*i))) for i in range(4)]; cv2.polylines(M, [np.int32(np.float32(p)*16)], True, 255, 2, cv2.LINE_AA, 4)
    m = M[..., None].astype(f32)/255*a; o[y-23:y+25, 516:564] = o[y-23:y+25, 516:564]*(1-m)+np.array(PALE[::-1], f32)*m
HADITH = 'روى البخاري عن أبي رافع قال: صليت مع أبي هريرة العتمة فقرأ ﴿إذا السماء انشقت﴾ فسجد، فقلت له. فقال: سجدت خلف أبي القاسم ﷺ فلا أزال أسجد بها حتى ألقاه.'; assert HADITH in T.flat(T.SRC['21'])
def intro(o, t):
    k = float(1-eio(seg(t, 3.1, 3.5))); A = lambda a: float(eio(seg(t, a, a+.6)))*k; o *= 1-.22*A(.1)
    group(o, ((500, 'نور الهداية', 'AmiriBold', 136, IVORY),), A(.12), 16*(1-A(.12))); rule(o, 630, A(.35)); group(o, ((750, 'سورة الانشقاق', 'AmiriBold', 100, PALE),), A(.5), 16*(1-A(.5))); group(o, ((862, 'مكية · ٢٥ آية · الجزء الثلاثون', 'Amiri', 46, IVORY),), A(.75), 12*(1-A(.75))); group(o, ((966, 'القارئ سعود الشريم', 'Amiri', 52, IVORY), (1042, 'تفسير ابن كثير', 'Amiri', 46, GOLD)), A(1.0), 12*(1-A(1.0)))
def outro(o, t):
    a = float(eio(seg(t, 96.1, 96.7))*(1-eio(seg(t, 100.9, 101.3))))
    if a > 0: R = T.wrap(HADITH, T.F('Amiri', 47), TW); group(o, ((1176, '۩', 'Amiri', 66, PALE), (1262, 'تفسير سورة الانشقاق', 'AmiriBold', 44, PALE), *((1342+i*68, l, 'Amiri', 47, IVORY) for i, l in enumerate(R)), (1354+len(R)*68, 'اليسير في اختصار تفسير ابن كثير · ص ١٩٢٥', 'Amiri', 30, (222, 210, 184))), a)
    e = float(1-eio(seg(t, 103.5, 104.0))); A = lambda s: float(eio(seg(t, s, s+.55)))*e
    group(o, ((1210, 'نور الهداية', 'AmiriBold', 132, IVORY),), A(101.2), 14*(1-A(101.2))); rule(o, 1322, A(101.4)); group(o, ((1396, '@nuuralhidayaa', 'Amiri', 54, IVORY), (1486, 'سورة الانشقاق · القارئ سعود الشريم', 'Amiri', 44, GOLD)), A(101.55), 12*(1-A(101.55)))
