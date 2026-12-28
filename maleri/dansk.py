# The words of the Danish film: the Arabic verse, lit word by word as it is recited, our own Danish rendering under it, lit with the same words, and Ibn Kathir in Danish. Quiet, centred, nothing around it.
import os, sys, json, functools, numpy as np, cv2
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import text as T
D = json.load(open(f'{T.R}/data/dansk_inshiqaq.json')); L = T.LINES; f32 = np.float32
WHITE, SOFT, COPPER = (246, 243, 238), (206, 212, 214), (255, 178, 118) # RGB
for v, d in D.items(): # every Arabic piece the Danish is made from stands word for word in the book; every Danish piece belongs to a word of the verse
    if v[0] == '_': continue
    for q in ('ar', 'ar_lang'):
        for p in d.get(q, '').split('…'): assert not p.strip() or p.strip() in T.flat(T.SRC[d.get('fra', v)]), (v, p)
    assert all(0 <= k < len(L[int(v)]['words']) for _, k in d.get('da', [])), v
eio = lambda u: (lambda v: v*v*(3-2*v))(np.clip(u, 0, 1)); seg = lambda t, a, b: np.clip((t-a)/(b-a), 0, 1)
RTL = dict(direction='rtl', language='ar'); LTR = dict(direction='ltr', language='da')
def font(w, f, z): return (T.F('Amiri', int(z*1.05)), RTL) if any('\u0600' <= c <= '\u06ff' or c >= '\ufb50' for c in w) else (T.F(f, z), LTR) # ﷺ is not in the Latin face
def wd(w, f, z): F, k = font(w, f, z); return F.getlength(w, **k)
def wrap(ws, f, z, W): # even lines, no more of them than the full width needs
    sp = T.F(f, z).getlength(' '); m = [wd(w, f, z) for w in ws]
    def at(w):
        o, x = [[]], 0
        for i, a in enumerate(m):
            if o[-1] and x+a > w: o.append([]); x = 0
            o[-1].append(i); x += a+sp
        return o
    n = len(at(W)); return next(o for o in (at(w) for w in range(260, W+1, 10)) if len(o) == n and max(sum(m[i] for i in r)+sp*(len(r)-1) for r in o) <= W), m, sp
Z = 2 # drawn at twice the size
def paint(w, h, draw): im = Image.new('RGBA', (w*Z, h*Z), (0, 0, 0, 0)); draw(ImageDraw.Draw(im)); a = np.asarray(im).astype(f32); a[..., :3] *= a[..., 3:]/255; a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); a[..., :3] /= np.maximum(a[..., 3:], 1)/255; return a
Y0, HH = 1060, 660 # the field the words stand in
def put(o, im, a, y=Y0):
    if a > 0: h = im.shape[0]; al = im[..., 3:]/255*a; o[y:y+h] = o[y:y+h]*(1-al)+im[..., 2::-1]*al
def halves(ws, at, f, z, W): # the verse in Danish: one line, or two that part where the sentence does
    R, m, sp = wrap(ws, f, z, W); w = lambda r: sum(m[i] for i in r)+sp*(len(r)-1); n = range(len(ws))
    if len(R) == 2: C = [(max(w(n[:i]), w(n[i:]))+(0 if ws[i-1][-1] in ',!.' else 160*Z), i) for i in n[1:] if at[i] != at[i-1] and max(w(n[:i]), w(n[i:])) <= W]; R = [n[:min(C)[1]], n[min(C)[1]:]] if C else R
    return R, m, sp
def rows(ws, f, z, W, y, lh, col, at=None): # draws centred lines; col(i) gives the colour of word i
    def draw(d):
        R, m, sp = halves(ws, at, f, z*Z, W*Z) if at else wrap(ws, f, z*Z, W*Z)
        for r, row in enumerate(R):
            x = 540*Z-(sum(m[i] for i in row)+sp*(len(row)-1))/2
            for i in row:
                c = col(i)
                if c: F, k = font(ws[i], f, z*Z); d.text((x, (y+r*lh)*Z), ws[i], font=F, fill=c, anchor='ls', **k)
                x += m[i]+sp
    return draw
@functools.lru_cache(60)
def plan(n): # where everything stands for one verse
    d = D[str(n)]; ws, at = [], []
    for s, k in d['da']:
        for w in s.split(): ws.append(w); at.append(k)
    z = 46; W = 800
    while len(wrap(ws, 'LatoRegular', z, W)[0]) > (1 if z > 42 else 2): z -= 1
    k = len(wrap(ws, 'LatoRegular', z, W)[0]); tf = d.get('tf'); y = 1286; yt = y+(k-1)*56+82; tw = to = None; s = 35
    if tf:
        tw, to, on = [], [], False
        for w in tf.split():
            on = on or w.lstrip('»(').startswith('*'); to.append(on); on = on and '*' not in w.lstrip('»(')[1:]; tw.append(w.replace('*', ''))
        while len(wrap(tw, 'LatoRegular', s, 830)[0]) > (4 if s > 32 else 5): s -= 1
    return ws, at, z, k, y, yt, tw, to, s
def arabic(line):
    s = 66
    while True:
        F = T.F('AmiriQuran', s); w = [F.getlength(x['w'], **RTL) for x in line['words']]; sp = s*.28; num = s*1.3 if line['vn'] else 0; tot = sum(w)+sp*(len(w)-1)+num
        if tot <= 860 or s <= 40: return s, w, sp, num, tot
        s -= 1
AY = 1160
def verse(o, n, t, a):
    line = L[n]; W = line['words']; s, w, sp, num, tot = arabic(line); st = [x['s'] for x in W]; en = [*st[1:], line['end']+.5]
    def tone(i, lit, dim): k = float(np.clip((t-st[i])/.18, 0, 1)); q = float(np.clip((t-en[i])/.35, 0, 1)); c = np.array((*lit, dim), float)*(1-k)+np.array((*COPPER, 255), float)*k; return tuple(int(v) for v in c*(1-q)+np.array((*lit, 255), float)*q)
    ws, at, z, k, y, yt, tw, to, sz = plan(n)
    def draw(d):
        x = (540+tot/2)*Z
        for i, q in enumerate(W): d.text((x, (AY-Y0)*Z), q['w'], font=T.F('AmiriQuran', s*Z), fill=tone(i, WHITE, 128), anchor='rm', **RTL); x -= (w[i]+sp)*Z
        if num: d.text((x-(num*.5-sp*.6)*Z, (AY-Y0+s*.03)*Z), '\u06dd'+T.AR(line['vn']), font=T.F('AmiriQuran', int(s*.8*Z)), fill=(*COPPER, 235), anchor='mm', **RTL)
        rows(ws, 'LatoRegular', z, 800, y-Y0, 56, lambda i: tone(at[i], WHITE, 165), at)(d)
    im = paint(1080, HH, draw); dark(o, im, a); put(o, im, a)
    if tw: S = tafsir(n); dark(o, S, a); put(o, S, a)
@functools.lru_cache(6)
def tafsir(n):
    ws, at, z, k, y, yt, tw, to, s = plan(n); lh = round(s*1.42)
    def draw(d):
        f = T.F('LatoBold', 25*Z); h = 'I B N   K A T H I R'; w = f.getlength(h)/2; q = (yt-Y0)*Z; d.text((540*Z, q), h, font=f, fill=(*COPPER, 235), anchor='mm')
        for e in (-1, 1): d.line((540*Z+e*(w+22*Z), q, 540*Z+e*(w+92*Z), q), fill=(*COPPER, 130), width=3)
        rows(tw, 'LatoRegular', s, 830, yt-Y0+58, lh, lambda i: (*(COPPER if to[i] else SOFT), 255))(d)
    return paint(1080, HH, draw)
def dark(o, im, a): # the ground right behind the letters is a little darker
    if a <= 0: return
    s = cv2.resize(cv2.GaussianBlur(cv2.resize(im[..., 3], (270, im.shape[0]//4), interpolation=cv2.INTER_AREA), (0, 0), 5), (1080, im.shape[0]))/255; o[Y0:Y0+HH] *= 1-(np.clip(s*1.7, 0, 1)*.55*a)[..., None]
@functools.lru_cache(12)
def group(key): # still centred lines: ((y, text, font, size, colour), ...) over the whole picture
    def draw(d):
        for y, s, f, z, c in key: d.text((540*Z, y*Z), s, font=T.F(f, z*Z), fill=(*c, 255), anchor='mm', **(RTL if any('\u0600' <= q <= '\u06ff' for q in s) else {}))
    im = paint(1080, 1920, draw); return im, cv2.resize(cv2.GaussianBlur(cv2.resize(im[..., 3], (270, 480), interpolation=cv2.INTER_AREA), (0, 0), 8), (1080, 1920))/255
def show(o, key, a, dy=0):
    if a <= 0: return
    im, s = group(key); o *= 1-(np.clip(s*1.8, 0, 1)*.5*a)[..., None]; dy = int(round(dy)); put(o, np.roll(im, dy, 0) if dy else im, a, 0)
def intro(o, t):
    k = float(1-eio(seg(t, 3.05, 3.45))); A = lambda s: float(eio(seg(t, s, s+.6)))*k
    show(o, ((1150, 'نور الهداية', 'AmiriBold', 116, WHITE),), A(.15)); show(o, ((1290, 'Surah al-Inshiqaq', 'LatoRegular', 66, WHITE),), A(.5)); show(o, ((1368, 'Når himlen spaltes', 'LatoItalic', 42, COPPER),), A(.75)); show(o, ((1470, 'Reciteret af Saud ash-Shuraym', 'LatoRegular', 34, SOFT), (1520, 'Med Ibn Kathirs tafsir på dansk', 'LatoRegular', 34, SOFT)), A(1.0))
def outro(o, t):
    a = float(eio(seg(t, 96.1, 96.7))*(1-eio(seg(t, 101.0, 101.4))))
    if a > 0:
        S = sajda(); dark(o, S, a); put(o, S, a)
    e = float(1-eio(seg(t, 103.5, 104.0))); A = lambda s: float(eio(seg(t, s, s+.55)))*e
    show(o, ((1210, 'نور الهداية', 'AmiriBold', 122, WHITE),), A(101.3)); show(o, ((1340, '@nuuralhidayaa', 'LatoRegular', 46, WHITE), (1410, 'Surah al-Inshiqaq · Saud ash-Shuraym', 'LatoRegular', 34, COPPER)), A(101.6))
@functools.lru_cache(1)
def sajda():
    ws = D['sajda']['tf'].split()
    def draw(d):
        d.text((540*Z, 60*Z), '۩', font=T.F('Amiri', 58*Z), fill=(*COPPER, 255), anchor='mm', **RTL); d.text((540*Z, 142*Z), 'Vers 21 er et sajda-vers', font=T.F('LatoBold', 36*Z), fill=(*COPPER, 255), anchor='mm'); rows(ws, 'LatoRegular', 37, 830, 212, 53, lambda i: (*WHITE, 255))(d); n = len(wrap(ws, 'LatoRegular', 37, 830)[0]); d.text((540*Z, (212+n*53+8)*Z), 'al-Bukhari · gengivet hos Ibn Kathir', font=T.F('LatoItalic', 30*Z), fill=(*SOFT, 255), anchor='mm')
    return paint(1080, HH, draw)
def words(o, t): # everything that is written at the time t
    if t < 3.5: return intro(o, t)
    if t > 96: return outro(o, t)
    n, a = verse_at(t)
    if n is not None and a > 0: verse(o, n, t, a)
def swap(i): return min(L[i]['start']-.06, max(L[i-1]['end']+.06, L[i]['start']-.30)) if i else 3.42
def verse_at(t):
    for i in range(len(L)):
        a, b = swap(i), swap(i+1) if i+1 < len(L) else 95.75
        if a <= t < b: return i, float(min(1, (t-a)/.18, (b-t)/.14))
    return None, 0
if __name__ == '__main__': # dansk.py OUT.jpg t...   the words alone on a dark ground
    R = []
    for t in map(float, sys.argv[2:]): o = np.full((1920, 1080, 3), (52, 40, 26), f32); words(o, t); R.append(cv2.resize(np.clip(o, 0, 255).astype(np.uint8)[1040:1760], (720, 480), interpolation=cv2.INTER_AREA))
    R += [R[0]*0]*(-len(R) % 3); cv2.imwrite(sys.argv[1], np.vstack([np.hstack(R[i:i+3]) for i in range(0, len(R), 3)]), [1, 90])
