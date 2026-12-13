# Sunlit feet and hands came out yellow in the phone video (and the grade pushed them further): bring them
# back to his skin tone. Hue moves towards the skin's, saturation and brightness come down a little.
import numpy as np, sys, cv2
from PIL import Image
src, out, view = sys.argv[1], sys.argv[2], sys.argv[3]
a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32)
C = 292
rgb = a[..., :3].astype(np.uint8)
hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
# his skin in the early frames, for the target
sk = (a[..., 3] > 240) & (H > 12) & (H < 32) & (S > .3)
sk[C * 2:] = False
th, ts, tv = np.median(H[sk]), np.median(S[sk]), np.median(V[sk])
w = np.clip((H - 33) / 6, 0, 1) * np.clip((75 - H) / 8, 0, 1) * np.clip((S - .38) / .12, 0, 1) * np.clip((V - .45) / .1, 0, 1)
w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.2)
H2 = H + (th - H) * w
S2 = S + (min(S.max(), ts * 1.05) - S) * w * .85
V2 = V + (np.minimum(V, tv * 1.12) - V) * w * .8
hsv2 = np.dstack([H2 * 256 / 360, S2 * 255, V2 * 255]).clip(0, 255).astype(np.uint8)
rgb2 = cv2.cvtColor(hsv2, cv2.COLOR_HSV2RGB_FULL).astype(np.float32)
b = a.copy(); b[..., :3] = rgb2
Image.fromarray(b.astype(np.uint8)).save(out, quality=88, alpha_quality=90, method=6)
print(f'skin target hue {th:.0f} sat {ts:.2f} val {tv:.2f}; recoloured px {int((w > .5).sum())}')
tiles = []
for f in range(10, 25):
    r, c = divmod(f, 5); t = b[r*C:(r+1)*C, c*C:(c+1)*C]
    bg = np.zeros_like(t[..., :3]); bg[:] = (60, 70, 90); al = t[..., 3:4] / 255
    tiles.append((t[..., :3] * al + bg * (1 - al)).astype(np.uint8))
Image.fromarray(np.vstack([np.hstack(tiles[0:5]), np.hstack(tiles[5:10]), np.hstack(tiles[10:15])])).save(view, quality=90)
