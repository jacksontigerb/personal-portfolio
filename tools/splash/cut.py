# The splash, cut from the phone video of the jump: white spray that is not in a clean plate of the same water.
import numpy as np, cv2, json, sys
D = sys.argv[1]
S = {int(k): v for k, v in json.load(open(f"{D}/splash/shifts.json")).items()}
F = lambda n: cv2.imread(f"{D}/vid/f/{n:03d}.jpg").astype(np.float32)
H, W = F(40).shape[:2]
def to_frame(im, src, dst):
    M = np.float32([[1, 0, S[dst][0] - S[src][0]], [0, 1, S[dst][1] - S[src][1]]])
    return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def white(im):
    b, g, r = im[..., 0], im[..., 1], im[..., 2]
    mn, mx = np.minimum(np.minimum(r, g), b), np.maximum(np.maximum(r, g), b)
    return np.clip((mn - 140) / 80, 0, 1) * np.clip(1 - (mx - mn - 18) / 50, 0, 1)
PLATE = list(range(34, 45))
X0, Y0, X1, Y1 = 1450 + 40, 450 + 180, 1450 + 640, 450 + 520     # window round the plume in frame 64's view
for n in range(56, 113):
    fr = F(n)
    plate = np.median(np.stack([to_frame(F(m), m, n) for m in PLATE]), 0)
    a = np.clip((white(fr) - white(plate)) * 1.8, 0, 1)
    ox, oy = S[n][0] - S[64][0], S[n][1] - S[64][1]
    x0, y0 = int(round(X0 + ox)), int(round(Y0 + oy))
    np.save(f"{D}/splash/b{n:03d}.npy", a[y0:y0 + Y1 - Y0, x0:x0 + X1 - X0].astype(np.float32))
    cv2.imwrite(f"{D}/splash/c{n:03d}.png", fr[y0:y0 + Y1 - Y0, x0:x0 + X1 - X0].astype(np.uint8))
print("window", X1 - X0, "x", Y1 - Y0, "base in window", 1450 + 290 - X0, 450 + 478 - Y0)
