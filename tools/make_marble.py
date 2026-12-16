"""Renders assets/img/marble.webp, the overcast marble behind every page. Run: uv run --with numpy --with pillow python tools/make_marble.py assets/img/marble.webp 2400 1500"""
import sys, numpy as np
from PIL import Image
W, H = int(sys.argv[2]), int(sys.argv[3])
rng = np.random.default_rng(7)
G = 256
perm = rng.random((G, G))
def noise(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx*fx*(3-2*fx), fy*fy*(3-2*fy)
    a = perm[xi % G, yi % G]; b = perm[(xi+1) % G, yi % G]
    c = perm[xi % G, (yi+1) % G]; d = perm[(xi+1) % G, (yi+1) % G]
    return (a + (b-a)*fx) + ((c + (d-c)*fx) - (a + (b-a)*fx))*fy
def fbm(x, y, o=6):
    s, a = 0, .5
    for _ in range(o):
        s = s + a*noise(x, y); x, y = x*2.02 + 1.7, y*2.02 + 9.2; a *= .5
    return s
ys, xs = np.mgrid[0:H, 0:W].astype(np.float64)
sc = 2.4 / max(W, H)
px, py = xs*sc*1.0, ys*sc*1.0
qx, qy = fbm(px, py), fbm(px + 5.2, py + 1.3)
rx, ry = fbm(px + 3*qx + 1.7, py + 3*qy + 9.2), fbm(px + 3*qx + 8.3, py + 3*qy + 2.8)
n = fbm(px + 3.2*rx, py + 3.2*ry)
def ss(e0, e1, v):
    t = np.clip((v - e0)/(e1 - e0), 0, 1); return t*t*(3-2*t)
vein = ss(.035, 0, np.abs(n - .53))*.6 + ss(.09, 0, np.abs(rx - .52))*.25
light, dark, veinc = np.array([.968,.967,.962]), np.array([.852,.856,.866]), np.array([.70,.715,.74])
k = ss(.22, .86, n)[..., None]
col = light*(1-k) + dark*k
v = (vein*.2)[..., None]
col = col*(1-v) + veinc*v
from PIL import ImageFilter
img = Image.fromarray(np.clip(col*255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.5))
img = np.clip(np.asarray(img).astype(float) + rng.normal(0, .7, col.shape), 0, 255).astype(np.uint8)
Image.fromarray(img).save(sys.argv[1], quality=82, method=6)
print(n.min(), n.max(), img.mean(axis=(0,1)))
