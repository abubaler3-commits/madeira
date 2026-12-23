# gives back the bare painting: the see-through text box is calculated away; its letters, its line and the red thread are painted over
import numpy as np, cv2
KEEP = np.array([.347,.366,.378], np.float32); ADD = np.array([7.2,8.8,9.0], np.float32) # what the box lets through, and what it adds (B,G,R)
EL = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
def unbox(im):
    im = im.copy(); b = im[503:697,70:1209].astype(np.float32); y = np.minimum(b[...,1], b[...,2]) - b[...,0]
    m = np.zeros(b.shape[:2], np.uint8); t = ((b.max(2) > 106) | (y > 40)); m[:125] = t[:125]; m = cv2.dilate(m, np.ones((5,5), np.uint8)) # letters are brighter than anything the box lets through
    b = cv2.inpaint(np.clip(b,0,255).astype(np.uint8), m, 4, cv2.INPAINT_TELEA).astype(np.float32); u = np.clip((b - ADD) / KEEP, 0, 255).astype(np.uint8)
    ycc = cv2.cvtColor(u, cv2.COLOR_BGR2YCrCb); ycc[...,1:] = cv2.GaussianBlur(cv2.medianBlur(ycc[...,1:], 5), (0,0), 5); ycc[...,0] = cv2.bilateralFilter(ycc[...,0], 7, 22, 4); im[503:697,70:1209] = cv2.cvtColor(ycc, cv2.COLOR_YCrCb2BGR)
    e = np.zeros(im.shape[:2], np.uint8); e[497:505,64:1215] = 1; e[694:701,64:1215] = 1; e[500:700,67:73] = 1; e[500:700,1206:1212] = 1
    return cv2.inpaint(im, e, 3, cv2.INPAINT_TELEA)
def thread_mask(im, box, seen):
    f = im.astype(np.float32); r = f[...,2] - np.maximum(f[...,1], f[...,0]); q = r / (f.max(2) + 25)
    if len(box) > 4: r = f[...,2] - f[...,0]; q = r / 140; lo, L = .22, 40; k = 21 # a thread that glows in the dusk
    else: lo, L, k = .085, 26, 15
    th = q - cv2.morphologyEx(cv2.GaussianBlur(q, (0,0), .8), cv2.MORPH_OPEN, EL(k)); m = ((th > lo) & (r > (9 if len(box) < 5 else 25))).astype(np.uint8)
    z = np.zeros_like(m); z[box[1]:box[3], box[0]:box[2]] = 1; m &= z; m[seen > 0] &= (r[seen > 0] > 4).astype(np.uint8)
    c = cv2.morphologyEx(m, cv2.MORPH_CLOSE, EL(9)); n, l, st, _ = cv2.connectedComponentsWithStats(c)
    keep = [i for i in range(1, n) if max(st[i,2], st[i,3]) > L and st[i,4] < 0.45 * st[i,2] * st[i,3] + 9 * max(st[i,2], st[i,3])]
    return cv2.dilate(np.isin(l, keep).astype(np.uint8), EL(9 if len(box) < 5 else 13))
def unred(im, box, lo=.04, r0=5): # a thin red line on pale ground: found by colour alone, then painted over
    f = im.astype(np.float32); r = f[...,2] - np.maximum(f[...,1], f[...,0]); q = r/(f.max(2)+25); th = q - cv2.GaussianBlur(cv2.erode(cv2.GaussianBlur(q, (0,0), .7), EL(17)), (0,0), 6); m = ((th > lo) & (r > r0)).astype(np.uint8); z = np.zeros_like(m); z[box[1]:box[3], box[0]:box[2]] = 1; m &= z
    n, l, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(m, cv2.MORPH_CLOSE, EL(7))); m = np.isin(l, [i for i in range(1, n) if max(st[i,2], st[i,3]) > 12]).astype(np.uint8); return cv2.inpaint(im, cv2.dilate(m, EL(9)), 5, cv2.INPAINT_TELEA) if m.any() else im
def brown(im, box): # the red ribbon on the book takes the colour of its leather
    h = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32); z = np.zeros(im.shape[:2], np.float32); z[box[1]:box[3], box[0]:box[2]] = 1; hh = np.where(h[...,0] > 90, h[...,0]-180, h[...,0]); m = np.clip((9-hh)/4, 0, 1)*np.clip((h[...,1]-70)/50, 0, 1)*cv2.GaussianBlur(z, (0,0), 9); m = cv2.GaussianBlur(cv2.dilate(m, EL(5)), (0,0), 1.2); h[...,0] = hh*(1-m)+15*m; h[...,0][h[...,0] < 0] += 180; h[...,1] = h[...,1]*(1-.42*m); return cv2.cvtColor(np.clip(h, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
def ghost(im, K, n): # a bystander fades into the mist
    if not K[0][0] <= n/24 <= K[-1][0]: return im
    x0, x1, y0 = (int(np.interp(n/24, [k[0] for k in K], [k[j] for k in K])) for j in (1, 2, 3)); m = np.zeros(im.shape[:2], np.uint8); m[y0:560, x0:x1] = 1; f = cv2.inpaint(im, m, 9, cv2.INPAINT_TELEA); f = cv2.GaussianBlur(f, (0,0), 7); a = cv2.GaussianBlur(m.astype(np.float32), (0,0), 3.5); a = np.where(np.arange(im.shape[1])[None] < x0+4, np.minimum(a, np.clip((np.arange(im.shape[1])[None]-x0+3)/6, 0, 1)), a)[..., None]; return (im*(1-a) + f*a).astype(np.uint8)
def clean(im, box=None, fix=None, n=0):
    im = unbox(im)
    if fix: return ghost(im, fix[1], n) if fix[0] == 'ghost' else globals()[fix[0]](im, fix[1])
    if box: m = thread_mask(im, box, np.zeros(im.shape[:2], np.uint8)); im = cv2.inpaint(im, m, 5, cv2.INPAINT_TELEA) if m.any() else im
    return im
def window(im, x, z, W=1080, H=1920, flip=0):
    s = H / 720 * z; w = W / s; x = min(max(x, w/2), im.shape[1] - w/2); y0 = 0.36 * (720 - H / s) if z > 1 else 0
    M = np.array([[s, 0, -(x - w/2) * s], [0, s, -y0 * s]], np.float32)
    if flip: M = np.array([[-1,0,W],[0,1,0]], np.float32) @ np.vstack([M, [0,0,1]]).astype(np.float32)
    return cv2.warpAffine(im, M.astype(np.float32), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
