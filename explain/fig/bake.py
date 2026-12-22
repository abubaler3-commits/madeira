"""Sculpts the faceless figures of the explainer as signed distance fields and writes them as small meshes.
Ordinary people only: robe, cloak, scarf or turban, a smooth oval without features. python bake.py [name ...] -> data/fig/<name>.bin + index.json
A clip is a list of poses; every pose is meshed on its own, so cloth and limbs stay whole in every position."""
import json, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import zoom
from skimage.measure import marching_cubes
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'fig'); S16 = 2.6
V = lambda *a: np.array(a, float)
nrm = lambda v: v / (np.linalg.norm(v) + 1e-9)
lerp = lambda a, b, t: a + (b - a) * t
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
smax = lambda a, b, k=.016: -smin(-a, -b, k)
def cone(p, a, b, r1, r2):
    ba = b - a; h = np.clip(((p - a) @ ba) / (ba @ ba + 1e-9), 0, 1); return np.linalg.norm(p - a - h[:, None] * ba, axis=1) - (r1 + (r2 - r1) * h)
def ell(p, c, r, B=None):
    q = p - c
    if B is not None: q = q @ B.T
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1); return k0 * (k0 - 1) / (k1 + 1e-9)
def torus(p, c, B, R, r, sq=1.0):
    q = (p - c) @ B.T; return np.hypot(np.hypot(q[:, 0], q[:, 2] / sq) - R, q[:, 1]) - r
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def ik(a, b, l1, l2, pole):  # joint between a and b
    d = b - a; L = np.linalg.norm(d); L2 = min(L, (l1 + l2) * 0.999); u = d / (L + 1e-9); x = (l1 * l1 - l2 * l2 + L2 * L2) / (2 * L2); h = np.sqrt(max(l1 * l1 - x * x, 0)); n = pole - (pole @ u) * u; return a + u * x + nrm(n) * h, a + u * L2

BASE = dict(pel=V(0, .93, 0), lean=0., side=0., twist=0., hp=0., hy=0., hr=0., RH=None, LH=None, RF=V(-.10, .075, .0), LF=V(.10, .075, .0), toeR=.12, toeL=-.12, eR=V(-.5, -.6, -.6), eL=V(.5, -.6, -.6), kR=V(0, 0, 1), kL=V(0, 0, 1), hem=.09, folds=1., sit=0.)
# the figure looks towards +z; its right side is -x
def fig(po, st):
    q = {**BASE, **po}; k = st.get('girth', 1.); hs = st.get('head', 1.)
    T = rot('y', q['twist']) @ rot('z', q['side']) @ rot('x', q['lean']); u, f, r = T @ V(0, 1, 0), T @ V(0, 0, 1), T @ V(-1, 0, 0)
    pel = q['pel']; che = pel + u * .30; nec = pel + u * .505; SR, SL = nec - u * .055 + r * .165, nec - u * .055 - r * .165
    Hb = T @ rot('y', q['hy']) @ rot('z', q['hr']) @ rot('x', q['hp']); hu, hf = Hb @ V(0, 1, 0), Hb @ V(0, 0, 1); hea = nec + hu * (.125 + .035 * hs) + hf * .012; HB = np.stack([Hb @ V(1, 0, 0), hu, hf])
    RH = q['RH'] if q['RH'] is not None else SR + V(-.05, -.50, .04); LH = q['LH'] if q['LH'] is not None else SL + V(.05, -.50, .04)
    ER, RH = ik(SR, RH, .27, .25, q['eR']); EL, LH = ik(SL, LH, .27, .25, q['eL'])
    hR, hL = pel + r * .085 - u * .02, pel - r * .085 - u * .02; KR, RF = ik(hR, q['RF'], .43, .43, q['kR']); KL, LF = ik(hL, q['LF'], .43, .43, q['kL'])
    mid = (RF + LF) / 2; axis = nrm(mid - pel); hem = q['hem']; standing = q['sit'] < .5
    def groups(p):
        G = {}; y = p[:, 1]
        # folds hang from the waist: ridges round the axis, deeper towards the hem
        t = np.clip(((p - pel) @ axis) / (np.linalg.norm(mid - pel) + 1e-9), -.6, 1.1); c = pel + t[:, None] * (mid - pel); th = np.arctan2(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]); w = np.clip(t, 0, 1)
        fo = (np.sin(9 * th + 1.3 * np.sin(2 * th + 3 * w) + st.get('ph', 0)) + .45 * np.sin(17 * th + 2.1 + 2 * w)); fo = (1 - np.abs(np.sin(5 * th + .8 * np.sin(2 * th + 2.2 * w) + st.get('ph', 0) + .4 * w))) * 1.5 - .75 + .22 * fo
        if not standing: fo = .5 * np.sin(24 * p[:, 0] + 8 * p[:, 2] + 3 * np.sin(5 * y))
        tor = smin(cone(p, pel, che, .150 * k, .158 * k), cone(p, SR, SL, .080, .080), .10); tor = smin(tor, cone(p, che, nec - u * .02, .13, .075), .08)
        arm = np.minimum(smin(cone(p, SR, ER, .074, .060), cone(p, ER, RH, .056, .084), .05), smin(cone(p, SL, EL, .074, .060), cone(p, EL, LH, .056, .084), .05))
        cut = np.minimum(np.linalg.norm(p - (RH + nrm(RH - ER) * .062), axis=1), np.linalg.norm(p - (LH + nrm(LH - EL) * .062), axis=1)) - .070; arm = smax(arm, -cut, .02)
        arm = arm + .0045 * np.sin(30 * (p @ nrm(V(.2, 1, .5))) + 9 * p[:, 0] + 2 * np.sin(14 * y))
        legs = smin(smin(cone(p, hR, KR, .125 * k, .120), cone(p, KR, RF, .120, .135), .06), smin(cone(p, hL, KL, .125 * k, .120), cone(p, KL, LF, .120, .135), .06), .16)
        if standing: legs = smin(legs, cone(p, pel, mid, .150 * k, .175), .10)
        sk = legs - (.026 * fo * w ** .7 + .012 * w) * q['folds'] if standing else legs + .010 * np.sin(26 * p[:, 0] + 9 * p[:, 2] + 4 * np.sin(5 * y)) * q['folds']
        if standing: sk = smax(sk, hem - y, .014)
        body = smin(tor, sk, .07); robe = smin(body, arm, .045); G[0] = robe
        if st.get('cloak'):
            arU = np.minimum(cone(p, SR, ER, .098, .100), cone(p, SL, EL, .098, .100)); cl = smin(smin(tor - .020, legs - (.040 * fo * w ** .7 + .040 * w + .016), .08), arU, .07)
            if standing: cl = smax(cl, hem + .10 - y, .014)
            lx = (p - pel) @ r; lz = (p - pel) @ f; ly = (p - pel) @ u; op = np.abs(lx) - (.045 + .10 * np.clip(.45 - ly, 0, 1.2)); cl = smax(cl, -smax(op, -(lz - .02), .03), .020); G[1] = cl
        if st.get('sash'): sa = smax(body - .013, np.abs((p - pel) @ u - .10 - .008 * np.sin(7 * th)) - .046, .016); G[5] = sa
        r0 = np.array([.098, .124, .112]) * hs; face = ell(p, hea, r0, HB); G[3] = np.minimum(face, cone(p, nec - u * .05, hea - hu * .05, .055, .055))
        for a, b in ((ER, RH), (EL, LH)):
            d = nrm(b - a); G[3] = np.minimum(G[3], smin(cone(p, b, b + d * .065, .034, .030), cone(p, b + d * .02, b + d * .055 + hf * .03 + u * .012, .016, .013), .02))
        hw = st.get('wear', 'scarf'); fc = hea + hf * .118 * hs - hu * .012; hole = ell(p, fc, np.array([.074, .100, .080]) * hs, HB)
        if hw == 'scarf':
            dr = smin(ell(p, hea + hu * .008 - hf * .006, r0 + .018, HB), cone(p, hea - hu * .05 - hf * .045, nec - u * .13 - f * .055, .108 * hs, .150), .07); dr = smin(dr, cone(p, SR + u * .035 + f * .02, SL + u * .035 + f * .02, .062, .062), .09); dr = dr + .005 * np.sin(30 * ((p - hea) @ HB[0]) + 6 * ((p - hea) @ hu)); G[2] = smax(dr, -hole, .014)
            if st.get('band', 1): G[8] = smax(smax(dr - .015, np.abs((p - hea) @ nrm(hu + .22 * hf) - .062 * hs) - .013, .010), -(dr + .02))
        elif hw == 'turban':
            tb = ell(p, hea + hu * .060 * hs - hf * .012, np.array([.112, .085, .122]) * hs, HB)
            for i, (a, h) in enumerate(((.28, .050), (-.24, .070), (.10, .092))): tb = np.minimum(tb, torus(p, hea + hu * h * hs - hf * .012, rot('z', a * .6) @ rot('x', -.16 + .1 * i) @ HB, (.100 - .010 * i) * hs, .034 * hs, 1.10))
            G[2] = np.minimum(tb, cone(p, hea - hf * .11 * hs + hu * .02, nec - u * .16 - f * .125, .030, .038))
        elif hw == 'cap': G[2] = smax(ell(p, hea + hu * .012, r0 + .012, HB), .035 * hs - (p - hea) @ hu, .010)
        elif hw == 'hijab':
            dr = smin(ell(p, hea + hu * .006 - hf * .004, r0 + .017, HB), cone(p, hea - hu * .07 - hf * .01, nec - u * .20, .115 * hs, .205), .06); th2 = np.arctan2((p - nec) @ r, (p - nec) @ f); dn = np.clip((nec - p) @ u / .3 + .1, 0, 1); G[2] = smax(smax(dr - .013 * np.sin(11 * th2 + np.sin(3 * th2)) * dn, -hole, .014), -((p - nec) @ u + .27 + .05 * np.cos(th2)), .014)
        if st.get('beard'): lxx = (p - hea) @ HB[0]; G[6] = smin(smax(ell(p, hea, r0 + .013, HB), (p - hea) @ hu + .048 * hs - 5.5 * lxx ** 2 - .10 * np.clip(.05 - (p - hea) @ hf, 0, 1), .014), cone(p, hea + hf * .062 - hu * .095, hea + hf * .070 - hu * (.10 + st['beard']), .036, .014), .035)
        if st.get('hair'): G[6] = smax(ell(p, hea + hu * .014 - hf * .016, r0 + .013, HB) + .004 * np.sin(60 * p[:, 0] + 40 * p[:, 2]), -ell(p, hea + hf * .125 * hs - hu * .030, np.array([.10, .115, .085]) * hs, HB))
        if q['sit'] < 1.5:
            sh = None
            for a, to in ((RF, q['toeR']), (LF, q['toeL'])):
                d = rot('y', -to) @ V(0, 0, 1); d = d if standing else q.get('toeD', d); s1 = cone(p, a + V(0, -.030, 0) - d * .045, a + V(0, -.038, 0) + d * .135, .046, .038); sh = s1 if sh is None else np.minimum(sh, s1)
            G[4] = np.maximum(sh, .002 - y) if standing else sh
        if st.get('staff'):  # held in the right hand
            g = RH + nrm(RH - ER) * .04; to = V(g[0] - .03, 0, g[2] + .05); up = nrm(g - to); tp = g + up * .22; G[7] = np.minimum(cone(p, to, tp, .013, .016), torus(p, tp + V(0, .0, .055), np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1]], float), .055, .016)); G[7] = np.where((p[:, 1] < tp[1]) & (np.abs(p[:, 2] - tp[2] - .11) < .03), np.maximum(G[7], .02), G[7])
        if st.get('hoe'):  # shaft through both hands, iron blade at the far end
            d = nrm(RH - LH); e = RH + d * .62; G[7] = cone(p, LH - d * .22, e, .016, .016); G[4] = np.minimum(G.get(4, 9.), cone(p, e, e - nrm(np.cross(d, V(1, 0, 0))) * .17, .030, .022))
        if st.get('jar'):  # a water jar on the head
            c = hea + hu * .30; G[7] = np.minimum(ell(p, c, V(.135, .145, .135)), np.minimum(cone(p, c + V(0, .10, 0), c + V(0, .20, 0), .050, .062), cone(p, hea + hu * .13, hea + hu * .17, .07, .07)))
        if st.get('loaf'):  # bread on the open hand
            G[7] = np.minimum(ell(p, RH + V(0, .075, .06), V(.105, .045, .085)), ell(p, RH + V(.03, .125, .05), V(.09, .040, .075)))
        if st.get('baby'):  # a swaddled child on the arms
            c = (RH + LH) / 2 + V(0, .075, .015); G[9] = cone(p, c + V(-.15, .035, 0), c + V(.16, -.01, 0), .068, .058) + .004 * np.sin(60 * p[:, 0] + 20 * y); G[3] = np.minimum(G[3], ell(p, c + V(-.165, .060, .030), V(.044, .044, .044)))
        if st.get('load'):  # a sack on the back, tied with rope
            c = che - f * .29 + u * .10; R1 = np.stack([r, u, f]); q0 = (p - c) @ R1.T; lump = .016 * np.sin(11 * q0[:, 0] + 3 * np.sin(7 * q0[:, 1])) + .012 * np.sin(15 * q0[:, 1] + 5 * q0[:, 2]) + .008 * np.sin(31 * q0[:, 0] + 19 * q0[:, 1])
            bx = np.abs(q0) - np.array([.235, .215, .130]); box = np.linalg.norm(np.maximum(bx, 0), axis=1) + np.minimum(bx.max(1), 0) - .075; ear = np.minimum(cone(p, c + r * .25 + u * .25, c + r * .33 + u * .36, .05, .035), cone(p, c - r * .25 + u * .25, c - r * .33 + u * .36, .05, .035)); rl = cone(p, c + u * .40 - r * .30 - f * .02, c + u * .40 + r * .30 - f * .02, .095, .095); rl = rl + .012 * np.cos(9 * np.arctan2(q0[:, 1] - .40, q0[:, 2] + .02) + 30 * np.hypot(q0[:, 1] - .40, q0[:, 2] + .02)); G[7] = smin(box + lump, ear, .05); G[5] = np.minimum(G.get(5, 9.), smax(rl, np.abs(q0[:, 0]) - .33, .02))
            al = np.minimum(G[7], rl); G[8] = smax(np.minimum(np.minimum(np.abs(q0[:, 0] - .16), np.abs(q0[:, 0] + .16)), np.abs(q0[:, 1] + .02)) - .013, al - .014, .008)
            for s in (SR, SL): G[8] = np.minimum(G[8], smax(smax(np.minimum(body, arm) - .013, np.abs((p - s) @ r + .035 * np.sign((s - nec) @ r)) - .024, .008), np.maximum(np.abs((p - s) @ u + .04) - .20, -np.minimum(body, arm) - .02)))
        return G
    lo = np.min([pel, che, hea, RH, LH, RF, LF, KR, KL, ER, EL], axis=0) - .34; hi = np.max([pel, che, hea, RH, LH, RF, LF, KR, KL, ER, EL], axis=0) + .34
    if st.get('load'): lo -= .12; hi += .12
    if st.get('hoe'): lo -= .55; hi += .55
    if st.get('jar'): hi[1] += .25
    lo[1] = max(lo[1], -.03); return groups, lo, hi

def mesh(job):  # every garment is its own surface, so that seams are clean; the field is only worked out near the surface
    po, st, vx = job; F, lo, hi = fig(po, st); c = 4; nc = np.ceil((hi - lo) / (vx * c)).astype(int) + 2; n = (nc - 1) * c + 1; grid = lambda n, h: np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    C = F(grid(nc, vx * c)); ks = list(C); up = {k: zoom(C[k].reshape(nc).astype(np.float32), [n[i] / nc[i] for i in range(3)], order=1, grid_mode=False).ravel() for k in ks}; near = np.min(np.abs(np.stack(list(up.values()))), axis=0) < 2.6 * vx; X = F(grid(n, vx)[near]); VV, NN, II, AA, TT = [], [], [], [], []; nv = 0
    for k in ks: up[k][near] = X[k]
    for k in ks:
        f = up[k].reshape(n)
        if f.min() >= 0: continue
        v, t, _, _ = marching_cubes(f, 0., spacing=(vx,) * 3); v = v + lo; g = F(v); oth = np.min(np.stack([g[j] for j in ks if j != k] or [np.ones(len(v))]), axis=0); keep = (oth > -.016)[t].any(1); t = t[keep]; us, inv = np.unique(t, return_inverse=True); v = v[us]; t = inv.reshape(-1, 3)
        if not len(v): continue
        e = .005; N = np.stack([F(v + d)[k] - F(v - d)[k] for d in np.eye(3) * e], -1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; D = lambda p: np.min(np.stack(list(F(p).values())), axis=0); ao = np.zeros(len(v))
        for h, w in ((.03, .30), (.08, .35), (.18, .35)): ao += np.clip((h - D(v + N * h)) / h, 0, 1) * w
        a, b, d = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; fl = np.einsum('ij,ij->i', np.cross(b - a, d - a), N[t[:, 0]]) < 0; t[fl] = t[fl][:, ::-1]; VV.append(v); NN.append(N); II.append(np.full(len(v), k)); AA.append(ao); TT.append(t + nv); nv += len(v)
    s = st.get('scale', 1.); return (np.concatenate(VV) * s).astype(np.float32), np.concatenate(NN), np.concatenate(II).astype(np.uint8), np.clip(255 * (1 - np.concatenate(AA)), 0, 255).astype(np.uint8), np.concatenate(TT).astype(np.uint32)

MAN = dict(cloak=1, wear='scarf', beard=.03); SIMPLE = dict(wear='turban', beard=.02, sash=1); OLD = dict(cloak=1, wear='turban', beard=.12, staff=1); WOM = dict(wear='hijab', cloak=0); BOY = dict(wear='cap', sash=1, scale=.62, head=1.32); GIRL = dict(wear='hijab', scale=.58, head=1.30); YOUTH = dict(hair=1, sash=1)
def walk(i, n, s=.27, lift=.10, lean=.05, **k):  # one full stride: two steps
    a = 2 * np.pi * i / n
    def foot(ph, x):
        c = (ph / (2 * np.pi)) % 1; z = s * (1 - 4 * c) if c < .5 else s * (-1 + 4 * (c - .5)); y = .075 + (lift * np.sin(np.pi * (c - .5) * 2) if c >= .5 else 0); return V(x, y, z)
    b = .018 * np.cos(2 * a); return dict(pel=V(.012 * np.sin(a), .915 + b, 0), lean=lean, twist=.07 * np.sin(a + .8), RF=foot(a, -.09), LF=foot(a + np.pi, .09), RH=V(-.255, .93 + b, .05 - .17 * np.cos(a)), LH=V(.255, .93 + b, .05 + .17 * np.cos(a)), **k)
eio = lambda x: (lambda x: x * x * (3 - 2 * x))(np.clip(x, 0, 1))
def mix(a, b, t):
    A, B = {**BASE, **a}, {**BASE, **b}; o = {}
    for k in A:
        x, y = A[k], B[k]
        if x is None or y is None: d = {'RH': V(-.215, .88, .04), 'LH': V(.215, .88, .04)}.get(k); x = d if x is None else x; y = d if y is None else y
        o[k] = lerp(x, y, t) if k not in ('sit',) else (y if t > .5 else x)
    return o
STAND = dict(); UP = dict(hp=-.50, lean=-.05, RH=V(-.24, .90, .06), LH=V(.24, .90, .06)); POINT = dict(hp=-.45, lean=-.06, RH=V(-.34, 1.86, .26), eR=V(-.8, -.3, .1), LH=V(.23, .89, .04)); SHADE = dict(hp=-.35, RH=V(-.10, 1.66, .19), eR=V(-1, -.2, .3))
RECV = dict(RH=V(-.30, 1.14, .36), eR=V(-.6, -.8, -.2), LH=V(.21, .90, .08), hp=.12, hy=.22); OPENARM = dict(RH=V(-.50, 1.22, .30), LH=V(.50, 1.22, .30), eR=V(-.3, -1, -.3), eL=V(.3, -1, -.3), hp=-.08); GLAD = dict(RH=V(-.36, 1.74, .16), LH=V(.36, 1.74, .16), eR=V(-1, -.2, .1), eL=V(1, -.2, .1), hp=-.25)
SHOW = dict(RH=V(-.16, 1.20, .42), LH=V(.16, 1.20, .42), eR=V(-.6, -1, 0), eL=V(.6, -1, 0), hp=.12); BACKH = dict(LH=V(.02, 1.02, -.24), eL=V(1, -.1, -.5), RH=V(-.23, .92, .10), hp=.35, lean=.10, hy=.55)
KNEEL = dict(pel=V(0, .50, -.10), lean=.38, hp=.62, RF=V(-.10, .06, -.42), LF=V(.10, .06, -.42), kR=V(0, -.3, 1), kL=V(0, -.3, 1), RH=V(-.115, .985, .40), LH=V(.115, .985, .40), eR=V(-.6, -1, .2), eL=V(.6, -1, .2), sit=1, toeD=V(0, -.05, -1)); STAG = dict(pel=V(0, .84, -.02), lean=.34, hp=.45, RF=V(-.13, .075, .16), LF=V(.12, .075, -.18), RH=V(-.12, 1.36, .40), LH=V(.12, 1.36, .40), eR=V(-.8, -1, .2), eL=V(.8, -1, .2))
SUJ = dict(pel=V(0, .50, -.20), lean=1.95, hp=-.30, RF=V(-.10, .06, -.42), LF=V(.10, .06, -.42), kR=V(0, -.5, 1), kL=V(0, -.5, 1), RH=V(-.24, .06, .42), LH=V(.24, .06, .42), eR=V(-1, .4, -.3), eL=V(1, .4, -.3), sit=1, toeD=V(0, -.4, -.9))
SITX = dict(pel=V(0, .20, 0), lean=.06, RF=V(.16, .07, .30), LF=V(-.16, .07, .26), kR=V(-1, .15, .5), kL=V(1, .15, .5), RH=V(-.18, .52, .34), LH=V(.24, .34, .26), sit=2, hp=.05); SITEAT = {**SITX, 'RH': V(-.06, .62, .40), 'lean': .14}; SITLAUGH = {**SITX, 'RH': V(-.34, .80, .28), 'LH': V(.34, .62, .28), 'hp': -.28, 'lean': -.06}
ARMX = dict(RH=V(.10, 1.17, .20), LH=V(-.10, 1.13, .21), eR=V(-1, -.5, .2), eL=V(1, -.5, .2), hp=-.10, lean=-.06); STOP = dict(RH=V(-.20, 1.42, .40), LH=V(.20, .92, .05), hy=-.75, hp=-.08, lean=-.07, eR=V(-.8, -.6, 0)); HEART = dict(RH=V(.02, 1.20, .19), eR=V(-1, -.4, .3), hp=.30)
CARRY = dict(RH=V(-.15, 1.02, .30), LH=V(.15, 1.02, .30), eR=V(-1, -.5, 0), eL=V(1, -.5, 0), hp=.32); BENT = dict(pel=V(0, .87, -.04), lean=.34, hp=-.12, RH=V(-.30, .98, .42), LH=V(.17, .92, .06), RF=V(-.10, .075, .07), LF=V(.11, .075, -.05)); RISE0 = dict(pel=V(0, .50, -.05), lean=.75, hp=.35, RF=V(-.11, .075, .02), LF=V(.11, .075, .02), RH=V(-.24, .30, .34), LH=V(.24, .30, .34), hem=.0)
N = 24; KN0 = dict(pel=V(0, .42, -.16), lean=.10, hp=.10, RF=V(-.10, .06, -.42), LF=V(.10, .06, -.42), kR=V(0, -.3, 1), kL=V(0, -.3, 1), RH=V(-.14, .60, .22), LH=V(.14, .60, .22), eR=V(-.35, -.2, -1), eL=V(.35, -.2, -1), sit=1, toeD=V(0, -.3, -1))
BOWS = [mix(STAND, KN0, eio(i / 8)) for i in range(9)] + [mix(KN0, SUJ, eio((i + 1) / 7)) for i in range(7)]
CLIPS = {  # name: (style, poses, voxel)
    'walk': (MAN, [walk(i, N) for i in range(N)], .023), 'toil': ({**SIMPLE, 'load': 1}, [{**walk(i, N, s=.22, lean=.42, lift=.12), 'hp': .05, 'RH': V(-.13, 1.18, .34), 'LH': V(.13, 1.18, .34), 'eR': V(-1, -.6, 0), 'eL': V(1, -.6, 0)} for i in range(N)], .024),
    'recv': (MAN, [mix(STAND, RECV, eio(i / 17)) for i in range(18)], .021), 'show': (MAN, [mix(RECV, SHOW, eio(i / 11)) for i in range(12)], .021), 'behind': (MAN, [mix(STAND, BACKH, eio(i / 17)) for i in range(18)], .021),
    'fall': (MAN, [mix(BACKH, STAG, eio(i / 9)) for i in range(10)] + [mix(STAG, KNEEL, eio((i + 1) / 14)) for i in range(14)], .021), 'rise': (SIMPLE, [mix(RISE0, UP, eio(i / 15)) for i in range(16)], .020),
    'stand': (MAN, [STAND], .016), 'stand2': (SIMPLE, [dict(hy=.35, RF=V(-.13, .075, .03))], .016), 'youth': (YOUTH, [dict(RH=V(-.25, .92, .05), hp=-.08)], .016), 'oldman': (OLD, [BENT], .016), 'oldstand': (OLD, [dict(RH=V(-.28, 1.06, .30), lean=.10, hp=0.)], .016), 'mother': ({**WOM, 'baby': 1}, [CARRY], .015),
    'woman': (WOM, [dict(RH=V(-.10, 1.02, .19), LH=V(.10, 1.02, .19), eR=V(-1, -.4, 0), eL=V(1, -.4, 0))], .016), 'womanopen': (WOM, [OPENARM], .016), 'manopen': (SIMPLE, [OPENARM], .016), 'boy': (BOY, [STAND], .016), 'boyglad': (BOY, [GLAD], .016), 'girl': (GIRL, [dict(RH=V(-.34, 1.50, .22), eR=V(-1, -.2, 0))], .016), 'boyrun': (BOY, [walk(i, N, s=.36, lean=.22, lift=.18) for i in range(N)], .021),
    'lookup': (MAN, [UP], .016), 'point': (SIMPLE, [POINT], .016), 'shade': (YOUTH, [SHADE], .016), 'womanup': (WOM, [UP], .016),
    'sujud': (SIMPLE, [SUJ], .016), 'sit': (SIMPLE, [SITX], .016), 'siteat': (MAN, [SITEAT], .016), 'sitlaugh': (SIMPLE, [SITLAUGH], .016), 'sitw': (WOM, [SITX], .016), 'sitboy': (BOY, [SITLAUGH], .016),
    'armx': (MAN, [ARMX], .016), 'refuse': (SIMPLE, [STOP], .016), 'heart': (MAN, [mix(STAND, HEART, eio(i / 11)) for i in range(12)], .021),
    'greet': (MAN, [mix(STAND, OPENARM, eio(i / 13)) for i in range(14)], .021), 'give': ({**MAN, 'loaf': 1}, [dict(RH=V(-.14, 1.12, .50), eR=V(-.5, -1, 0), lean=.10, hp=.16)], .016), 'take': (OLD, [dict(RH=V(-.28, 1.02, .30), LH=V(.10, 1.10, .46), eL=V(.6, -1, 0), lean=.22, hp=.0)], .016), 'plantk': (SIMPLE, [{**KNEEL, 'lean': .75, 'hp': .15, 'RH': V(-.12, .22, .52), 'LH': V(.12, .22, .52), 'eR': V(-1, 0, 0), 'eL': V(1, 0, 0)}], .016),
    'jar': ({**WOM, 'jar': 1}, [{**walk(i, N, s=.22), 'RH': V(-.16, 1.90, .02), 'eR': V(-1, .1, .2)} for i in range(N)], .023), 'hoe': ({**SIMPLE, 'hoe': 1}, [(lambda u: dict(lean=.18 + .30 * u, hp=.15, RF=V(-.14, .075, .16), LF=V(.13, .075, -.14), RH=lerp(V(-.02, 1.58, .42), V(-.03, .80, .62), u), LH=lerp(V(.09, 1.34, .24), V(.09, .92, .36), u), eR=V(-1, -.4, 0), eL=V(1, -.4, 0)))(.5 - .5 * np.cos(2 * np.pi * i / 16)) for i in range(16)], .023),
    'risem': (MAN, [mix(RISE0, UP, eio(i / 15)) for i in range(16)], .020), 'bow': (SIMPLE, BOWS, .026), 'bowm': (MAN, BOWS, .026),
    'sitlaughm': (MAN, [SITLAUGH], .016), 'c_sujud': (SIMPLE, [SUJ], .024), 'c_rise': (SIMPLE, [UP], .030),
    'c_stand': (MAN, [STAND], .030), 'c_stand2': (SIMPLE, [STAND], .030), 'c_woman': (WOM, [STAND], .030), 'c_up': (SIMPLE, [UP], .030)}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(CLIPS); ip = os.path.join(OUT, 'index.json'); IX = json.load(open(ip)) if os.path.exists(ip) else {}
    with ProcessPoolExecutor(4) as ex:
        for nm in names:
            st, ps, vx = CLIPS[nm]; R = list(ex.map(mesh, [(p, st, vx) for p in ps])); fr = []; B = {k: [] for k in 'vnat'}; nv = nt = 0
            for v, n, i, a, t in R: fr.append([nv, len(v), nt, len(t)]); nv += len(v); nt += len(t); B['v'].append(np.clip(v / S16 * 32767, -32767, 32767).astype('<i2')); B['n'].append(np.clip(n * 127, -127, 127).astype(np.int8)); B['a'].append(np.stack([i, a], -1)); B['t'].append(t.astype('<u2'))
            assert max(x[1] for x in fr) < 65536; raw = b''.join(np.concatenate(B[k]).tobytes() for k in 'vnat'); open(os.path.join(OUT, nm + '.bin'), 'wb').write(raw); IX[nm] = dict(nv=nv, nt=nt, fr=fr, s=S16); print(nm, len(fr), nv // len(fr), 'verts', len(raw) // 1024, 'KB', flush=True)
    json.dump(IX, open(ip, 'w'), separators=(',', ':'))
