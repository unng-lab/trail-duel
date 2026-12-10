"""Fit the browser policy to examples produced by examples.mjs."""
import sys, json
import numpy as np

rng = np.random.default_rng(42)
rows = np.fromfile(sys.argv[1], np.float32).reshape(-1, 82)
x, y = rows[:, :81], rows[:, 81].astype(int)
w = rng.normal(0, .13, (81, 32)).astype('f')
b = np.zeros(32, 'f')
v = rng.normal(0, .15, (32, 3)).astype('f')
c = np.zeros(3, 'f')
for epoch in range(34):
    for ids in np.array_split(rng.permutation(len(y)), (len(y)+255)//256):
        batch = x[ids]
        h = np.maximum(0, batch @ w + b)
        z = h @ v + c
        d = np.exp(z-z.max(axis=1, keepdims=True))
        d /= d.sum(axis=1, keepdims=True)
        d[np.arange(len(ids)), y[ids]] -= 1
        d *= .055 / len(ids)
        dh = (d @ v.T) * (h > 0)
        w -= batch.T @ dh
        b -= dh.sum(axis=0)
        v -= h.T @ d
        c -= d.sum(axis=0)
with open(sys.argv[2], 'w') as f:
    json.dump({k: np.round(a.flatten().astype(float), 6).tolist()
               for k, a in dict(w=w,b=b,v=v,c=c).items()}, f, separators=(',', ':'))
