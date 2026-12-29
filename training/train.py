"""Build a reproducible educational model from original stroke templates."""
import json
from pathlib import Path
import numpy as np
from sklearn.neural_network import MLPClassifier

ROOT = Path(__file__).resolve().parents[1]
rng = np.random.default_rng(73)
paths = json.loads((ROOT / 'training/paths.json').read_text())
variants = {
    1: [[[[6,1],[6,11]]], paths[1]+[[[3,11],[9,11]]]],
    4: [[[[4,1],[2,7],[10,7]],[[8,3],[8,11]]]],
    7: [paths[7]+[[[4,6],[8,6]]]],
    9: [[[[9,4],[7,1],[4,1],[2,3],[3,6],[6,6],[9,4],[9,11]]]]
}
grid = np.indices((12,12))[::-1].reshape(2,-1).T + .5

def render(label, count):
    strokes = paths[label] if not count or label not in variants else rng.choice(
        len(variants[label])+1)
    if not isinstance(strokes, list):
        strokes = [paths[label], *variants[label]][strokes]
    n = count or 1
    def noise(scale):
        return np.clip(rng.normal(size=(n,1)), -2, 2) * (scale if count else 0)
    sx, sy = 1+noise(.13), 1+noise(.065)
    shear, tilt = noise(.155), noise(.09)
    x, y = 6+noise(.38), 6+noise(.38)
    dist = np.full((n,144), 99.)
    for stroke in strokes:
        prev = None
        for u,v in stroke:
            a = x + (u-6)*sx + (v-6)*shear + noise(.3)
            b = y + (v-6)*sy + (u-6)*tilt + noise(.25)
            if prev is not None:
                ax,ay = prev
                dx,dy = a-ax,b-ay
                px,py = grid[:,0]-ax,grid[:,1]-ay
                t = np.clip((px*dx+py*dy)/(dx*dx+dy*dy+1e-9),0,1)
                dist = np.minimum(dist, (px-t*dx)**2+(py-t*dy)**2)
            prev = a,b
    return np.clip(1.15 + noise(.19) - np.sqrt(dist),0,1)

def batch(n):
    return np.vstack([render(i,n) for i in range(10)]), np.repeat(np.arange(10),n)

net = MLPClassifier((32,16), random_state=8, max_iter=120, batch_size=128, tol=1e-5)
net.fit(*batch(1200))
test, labels = batch(200)
print('Correct predictions on 2,000 generated variants:', (net.predict(test)==labels).sum())
weights = np.concatenate([arr.flatten() for w,b in zip(net.coefs_, net.intercepts_) for arr in (w.T,b)])
weights.astype('<f4').tofile(ROOT/'engine/model.bin')
inputs = np.vstack([render(i,0) for i in range(10)])
fixtures = dict(inputs=inputs.round(7).tolist(), expected=net.predict_proba(inputs).tolist())
(ROOT/'tests/reference.json').write_text(json.dumps(fixtures, separators=(',',':'))+'\n')
