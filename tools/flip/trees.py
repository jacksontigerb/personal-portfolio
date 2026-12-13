"""The tree tops on the right of the film photo, as a mask, so the end of Brocklebank can sit behind them.

    uv run --with numpy --with pillow --with scipy python tools/flip/trees.py

Reads assets/img/dolomites-bg.webp and writes assets/img/dolomites-trees.webp: white, with the trees opaque and
the sky clear, for the band x 560 to 1600, y 470 to 800 of the photo. site.css lays the photo and the scrim over
the name again through this mask (.trees), so the trees come out in front of the type.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, uniform_filter1d

ROOT = Path(__file__).resolve().parents[2]
X0, Y0, X1, Y1 = 560, 470, 1600, 800

im = np.asarray(Image.open(ROOT / "assets/img/dolomites-bg.webp").convert("RGB")).astype(float)
a = im[Y0:Y1, X0:X1]

# The treeline: per column, the first row below which most pixels are not sky (sky is light and a touch blue).
L_all = a.mean(-1)
sky = (L_all > 150) & (a[..., 2] >= a[..., 1] - 6)
line = np.empty(X1 - X0)
for x in range(X1 - X0):
    col = ~sky[:, x]
    hits = [y for y in range(col.size - 8) if col[y:y + 8].sum() >= 6]
    line[x] = hits[0] if hits else col.size
line = uniform_filter1d(line, 9) + Y0

# Soft alpha: the trees are darker and greener than the sky beside them.
L = gaussian_filter(L_all, 0.8)
g = gaussian_filter(a[..., 1], 0.8)
b = gaussian_filter(a[..., 2], 0.8)
t = np.clip((178 - L) / 34, 0, 1) * np.clip((g - b + 18) / 16, 0, 1) ** .5
yy = np.arange(Y0, Y1)[:, None]
t[yy < line[None, :] - 28] = 0   # no specks of sky
t[yy > line[None, :] + 36] = 1   # solid below the tops

alpha = (t * 255).round().astype(np.uint8)
rgba = np.dstack([np.full(alpha.shape, 255, np.uint8)] * 3 + [alpha])
out = ROOT / "assets/img/dolomites-trees.webp"
Image.fromarray(rgba, "RGBA").save(out, lossless=True, quality=100, method=6)
print(out, out.stat().st_size, "bytes")
