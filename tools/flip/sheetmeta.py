# Per frame, from the finished sprite sheet: the top and bottom of the figure and the x of its lowest part,
# each as a fraction of the cell measured from the cell's centre.
import json, sys, numpy as np
from PIL import Image
sheet, meta = sys.argv[1], sys.argv[2]
m = json.load(open(meta))
a = np.asarray(Image.open(sheet).convert("RGBA"))[..., 3].astype(np.float32) / 255
C, cols = m["cell"], m["cols"]
top, bot, bx = [], [], []
for f in range(m["frames"]):
    r, c = divmod(f, cols)
    cell = a[r*C:(r+1)*C, c*C:(c+1)*C]
    ys, xs = np.nonzero(cell > 0.5)
    y0, y1 = ys.min(), ys.max()
    low = cell[max(y1 - 6, 0):y1 + 1] > 0.5           # the lowest few rows: hands or feet
    lx = np.nonzero(low)[1]
    top.append(round((y0 - C / 2) / C, 4)); bot.append(round((y1 + 1 - C / 2) / C, 4))
    bx.append(round((lx.mean() + .5 - C / 2) / C, 4))
m["top"], m["bottom"], m["bx"] = top, bot, bx
json.dump(m, open(meta, "w"))
print(json.dumps({k: m[k] for k in ("top", "bottom", "bx")}))
