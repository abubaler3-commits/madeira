# The same model, computed with less copying: the frame mask has only two time values, so the modulation is made twice and not once per token; long tensors are worked through in pieces that fit the cache.
import torch, torch.nn.functional as F
CH = 512
def mod(x, norm, segs, sh, sc): # norm(x)*(1+scale)+shift, piece by piece
    o = torch.empty_like(x)
    for a, b, k in segs:
        for i in range(a, b, CH): e = min(b, i+CH); y = F.layer_norm(x[:, i:e].float(), (x.shape[-1],), None, None, norm.eps); o[:, i:e] = y.mul_(1+sc[k]).add_(sh[k])
    return o
def add(x, y, segs, g):
    for a, b, k in segs:
        for i in range(a, b, CH): e = min(b, i+CH); x[:, i:e] = x[:, i:e].float().addcmul_(y[:, i:e].float(), g[k])
def rope(q, c, s):
    o = torch.empty_like(q); n = q.shape[1]
    for i in range(0, n, CH): e = min(n, i+CH); y = q[:, i:e].float(); a, b = y[..., 0::2], y[..., 1::2]; C, S = c[:, i:e], s[:, i:e]; o[:, i:e] = torch.stack((a*C - b*S, a*S + b*C), -1).flatten(-2)
    return o
def attn(A, x, ctx, r):
    kv = x if ctx is None else ctx; h = A.heads; u = lambda t: t.unflatten(2, (h, -1)); q = u(A.norm_q(A.to_q(x))); k = u(A.norm_k(A.to_k(kv))); v = u(A.to_v(kv))
    if r is not None: q, k = rope(q, *r), rope(k, *r)
    return A.to_out[0](F.scaled_dot_product_attention(q.transpose(1, 2), k.transpose(1, 2), v.transpose(1, 2)).transpose(1, 2).flatten(2))
def ffn(m, x):
    a, b = m.net[0].proj, m.net[2]; o = torch.empty_like(x)
    for i in range(0, x.shape[1], CH): o[:, i:i+CH] = b(F.gelu(a(x[:, i:i+CH]), approximate='tanh'))
    return o
def forward(m, x, t, fixed, ctx, blocks=None): # x: latents, t: time, fixed: which latent frames are given pictures (time 0)
    B, C, n, h, w = x.shape; per = (h//2)*(w//2); c, s = m.rope(x); r = (c[..., 0::2].float(), s[..., 1::2].float()); dt = m.dtype; y = m.patch_embedding(x.to(dt)).flatten(2).transpose(1, 2).contiguous()
    temb, tp, ctx, _ = m.condition_embedder(torch.tensor([0., float(t)]), ctx.to(dt)); tp = tp.unflatten(1, (6, -1)).float(); segs = []
    for f in range(n):
        k = 0 if f in fixed else 1
        if segs and segs[-1][2] == k: segs[-1] = (segs[-1][0], (f+1)*per, k)
        else: segs.append((f*per, (f+1)*per, k))
    for b in m.blocks[:blocks]:
        e = b.scale_shift_table.float() + tp; e = [e[:, i] for i in range(6)]
        add(y, attn(b.attn1, mod(y, b.norm1, segs, e[0], e[1]), None, r), segs, e[2]); y += attn(b.attn2, b.norm2(y.float()).to(dt), ctx, None); add(y, ffn(b.ffn, mod(y, b.norm3, segs, e[3], e[4])), segs, e[5])
    e = m.scale_shift_table.float() + temb.float()[:, None]; y = m.proj_out(mod(y, m.norm_out, segs, e[:, 0], e[:, 1]))
    return y.reshape(B, n, h//2, w//2, 1, 2, 2, -1).permute(0, 7, 1, 4, 2, 5, 3, 6).flatten(6, 7).flatten(4, 5).flatten(2, 3).float()
