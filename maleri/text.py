# The words on the sheet: verse (each word lit as it is recited), number, and Ibn Kathir verbatim. Drawn on a wash of paper or ink at the foot of the painting.
import json, os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = f'{R}/data/fonts' # full Amiri 1.003 (OFL)
_f = {}
def F(n, s):
    if (n, s) not in _f: _f[n, s] = ImageFont.truetype(f'{FD}/{n}.ttf', s, layout_engine=ImageFont.Layout.RAQM)
    return _f[n, s]
LINES = json.load(open(f'{R}/data/lyrics.json'))['lines']
for _l in LINES:
    for _w in _l['words']: _w['s'] = _w.get('s', _w.get('start'))
SRC = json.load(open(f'{R}/data/tafsir_ar_inshiqaq.json'))
flat = lambda v: v if isinstance(v, str) else ' '.join(v)
# shorter cuts of the same passages where the verse is too brief to read all of it; every piece between «…» must stand word for word in the source
CUT = {
 2: 'أي: استمعت لربها وأطاعت أمره فيما أمرها به من الانشقاق وذلك يوم القيامة ﴿وحقت﴾ أي وحق لها أن تطيع أمره، …',
 6: '﴿يا أيها الإنسان إنك كادح إلى ربك كدحاً﴾ أي إنك ساع إلى ربك سعياً، وعامل عملاً ﴿فملاقيه﴾ ثم إنك ستلقى ما عملت من خير أو شر. … فمن استطاع أن يكون كدحه في طاعة الله فليفعل، ولا قوة إلا بالله.',
 8: '… قالت: قال رسول الله ﷺ: «من نوقش الحساب عذب». … قال: «ليس ذاك بالحساب ولكن ذلك العرض من نوقش الحساب يوم القيامة عذب». وهكذا رواه البخاري.',
 12: '… ﴿ويصلى سعيراً﴾.' if False else flat(SRC['12']),
 16: '… أنهم قالوا: الشفق: الحمرة. … وقال الجوهري: الشفق: بقية ضوء الشمس وحمرتها في أول الليل إلى قريب من العَتَمة.',
 17: '﴿والليل وما وسق﴾ أي جمع. … قال قتادة: وما جمع من نجم ودابة. … إذا كان الليل ذهب كل شيء إلى مأواه.',
 18: '﴿والقمر إذا اتسق﴾ قال ابن عباس: إذا اجتمع واستوى. … وقال قتادة: إذا استدار … إذا تكامل نوره وأبدر، …',
 19: '… وقال عكرمة: ﴿طبقاً عن طبق﴾ حالاً بعد حال، فطيماً بعد ما كان رضيعاً، وشيخاً بعد ما كان شاباً، …',
 21: '… ومالهم إذا قرئت عليهم آيات الله وكلامه وهو هذا القرآن لا يسجدون إعظاماً وإكراماً واحتراماً؟ …',
 25: '… لكن الذين آمنوا أي بقلوبهم وعملوا الصالحات أي بجوارحهم ﴿لهم أجر﴾ أي في الدار الآخرة. ﴿غير ممنون﴾ قال ابن عباس: غير منقوص. … وحاصل قولهما أنه غير مقطوع،',
}
def tafsir_text(vn):
    s = flat(SRC[str(vn)])
    if vn in CUT:
        for p in CUT[vn].split('…'): assert p.strip() in s, (vn, p)
        s = CUT[vn]
    return s + ' …' if s.endswith('،') else s # the source goes on: say so
AR = lambda n: ''.join('٠١٢٣٤٥٦٧٨٩'[int(c)] for c in str(n))
kw = dict(direction='rtl', language='ar')
def wl(f, s): return f.getlength(s, **kw)
def wrap(s, f, W):
    ws = s.split(); best = None
    for w in range(420, W + 1, 20): # even lines: the narrowest width that needs no more lines than the full width
        L, c = [], ''
        for x in ws:
            t = (c + ' ' + x).strip()
            if wl(f, t) > w and c: L.append(c); c = x
            else: c = t
        L.append(c); best = best or []; best.append(L)
    n = len(best[-1]); return next(L for L in best if len(L) == n)
TONES = dict(paper=dict(dim=(58,48,36,120), lit=(38,30,22,255), now=(150,84,8,255), body=(46,38,29,255), head=(140,84,18,255), soft=(80,66,48,190)),
             ink=dict(dim=(236,228,210,105), lit=(244,237,222,255), now=(255,205,104,255), body=(232,224,206,255), head=(238,190,96,255), soft=(214,202,178,170)))
VY, TY = 1366, 1476
def lay(line):
    size = 72
    while True:
        f = F('AmiriQuran', size); w = [wl(f, x['w']) for x in line['words']]; sp = size * .28; tot = sum(w) + sp * (len(w) - 1); num = size * 1.35
        if tot + num <= 980 or size <= 46: break
        size -= 2
    rows = [[]]; acc = 0; lim = 980 - num if tot + num <= 980 else tot / 2 + 60
    for i, x in enumerate(w):
        if acc + x > lim and rows[-1]: rows.append([]); acc = 0
        rows[-1].append(i); acc += x + sp
    out = []; gap = size * 1.55
    for r, row in enumerate(rows):
        last = r == len(rows) - 1; rw = sum(w[i] for i in row) + sp * (len(row) - 1) + (num if last else 0); x = 540 + rw / 2; y = VY + (r - (len(rows) - 1) / 2) * gap
        for i in row: out.append((i, x, y)); x -= w[i] + sp
        if last: out.append(('n', x + sp - num + size * .62, y))
    return f, size, out
_c = {}
def stat(key, draw): # still parts are drawn once
    if key not in _c:
        im = Image.new('RGBA', (1080, 800), (0,0,0,0)); draw(ImageDraw.Draw(im)); _c[key] = np.asarray(im).astype(np.float32); 
        if len(_c) > 40: _c.pop(next(iter(_c)))
    return _c[key]
OY = 1120
def over(img, lay_, a):
    al = lay_[..., 3:] / 255 * a; img[OY:] = img[OY:] * (1 - al) + lay_[..., 2::-1] * al
def verse(img, n, t, a, tone):
    c = TONES[tone]; line = LINES[n]; f, size, pos = lay(line); im = Image.new('RGBA', (1080, 800), (0,0,0,0)); d = ImageDraw.Draw(im); W = line['words']
    for i, x, y in pos:
        if i == 'n':
            if n == 0: continue
            d.text((x, y - OY + size * .02), '\u06dd' + AR(line['vn']), font=F('AmiriQuran', int(size * .86)), fill=c['head'], anchor='ms' if False else 'mm', **kw); continue
        s = W[i]['s']; e = W[i + 1]['s'] if i + 1 < len(W) else line['end'] + .5; k = np.clip((t - s) / .18, 0, 1); o = np.clip((t - e) / .35, 0, 1)
        col = np.array(c['dim'], float) * (1 - k) + np.array(c['now'], float) * k; col = col * (1 - o) + np.array(c['lit'], float) * o
        d.text((x, y - OY), W[i]['w'], font=f, fill=tuple(int(v) for v in col), anchor='rm', **kw)
    over(img, np.asarray(im).astype(np.float32), a); return len({p[2] for p in pos})
def tafsir(img, n, a, tone, rows=1):
    c = TONES[tone]; vn = LINES[n]['vn']; dy = 46 if rows > 1 else 0
    def draw(d):
        s = 48; L = wrap(tafsir_text(vn), F('Amiri', s), 920)
        while len(L) > (2 if s > 44 else 4 if s > 38 else 5): s -= 1; L = wrap(tafsir_text(vn), F('Amiri', s), 920)
        y = TY - OY + dy; d.text((540, y), 'تفسير ابن كثير', font=F('AmiriBold', 33), fill=c['head'], anchor='mm', **kw)
        w = wl(F('AmiriBold', 33), 'تفسير ابن كثير') / 2 + 26
        for q in (-1, 1): d.line((540 + q * w, y + 3, 540 + q * (w + 90), y + 3), fill=c['soft'], width=2)
        for i, l in enumerate(L): d.text((540, y + 64 + i * s * 1.44), l, font=F('Amiri', s), fill=c['body'], anchor='mm', **kw)
    over(img, stat(('t', vn, tone, dy), draw), a)
def foot(img, a, tone):
    c = TONES[tone]
    def draw(d): d.text((540, 1846 - OY), 'نور الهداية', font=F('AmiriBold', 34), fill=c['head'], anchor='mm', **kw); d.text((540, 1884 - OY), '@nuuralhidayaa', font=F('Amiri', 25), fill=c['soft'], anchor='mm')
    over(img, stat(('f', tone), draw), a)
def big(img, items, a, tone): # items: (y, text, font, size, colour key)
    c = TONES[tone]; key = ('b', tone, str(items))
    if key not in _c:
        im = Image.new('RGBA', (1080, 1920), (0,0,0,0)); d = ImageDraw.Draw(im)
        for y, s, fn, z, k in items: d.text((540, y), s, font=F(fn, z), fill=c[k], anchor='mm', **(kw if not s.startswith('@') else {}))
        _c[key] = np.asarray(im).astype(np.float32)
    al = _c[key][..., 3:] / 255 * a; img[:] = img * (1 - al) + _c[key][..., 2::-1] * al
if __name__ == '__main__':
    for v in range(1, 26): tafsir_text(v)
    import sys
    o = []
    for n, t, tone in ((1, 7.4, 'paper'), (6, 24.5, 'paper'), (19, 69.0, 'ink'), (25, 91.0, 'paper')):
        im = np.full((1920, 1080, 3), (206, 224, 236) if tone == 'paper' else (30, 24, 20), np.float32); r = verse(im, n, t, 1, tone); tafsir(im, n, 1, tone, r); foot(im, 1, tone); o.append(im[1200:])
    cv2.imwrite(sys.argv[1], cv2.resize(np.hstack(o).astype(np.uint8), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
