# Pack the splash as a sprite sheet graded to the film, with the numbers site.js needs.
import numpy as np, cv2, json, sys, os
from PIL import Image
D, OUT, META, SCALE = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
Z = np.load(f"{D}/splash/clean.npz")
FR = list(range(63, 79)) + list(range(80, 97, 2)) + list(range(99, 112, 3))
X0, Y0, X1, Y1 = 60, 85, 500, 335                 # in the cut window; he goes in at (250, 298)
BX, BY = 250, 298
S = 0.78 * SCALE                                  # video px to sheet px (0.78 is video to film)
cw, ch = round((X1 - X0) * S), round((Y1 - Y0) * S)
hi, lo = np.array([242, 233, 222], np.float32), np.array([150, 146, 142], np.float32)   # the film's warm white, its grey
rng = np.random.default_rng(3)
cells = []
for n in FR:
    a = Z[str(n)][Y0:Y1, X0:X1]
    c = cv2.cvtColor(cv2.imread(f"{D}/splash/c{n:03d}.png"), cv2.COLOR_BGR2RGB).astype(np.float32)[Y0:Y1, X0:X1]
    L = c.mean(-1, keepdims=True) / 255
    col = lo + (hi - lo) * np.clip((L - .42) / .5, 0, 1) ** .9
    col = cv2.resize(col, (cw, ch), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (cw, ch), interpolation=cv2.INTER_AREA)
    col += cv2.GaussianBlur(rng.normal(0, 5, (ch, cw)).astype(np.float32), (0, 0), .6)[..., None]   # grain
    cells.append(np.dstack([np.clip(col, 0, 255), np.clip(a * 255, 0, 255)]).astype(np.uint8))
COLS = 6; ROWS = -(-len(cells) // COLS)
sheet = Image.new("RGBA", (cw * COLS, ch * ROWS), (0, 0, 0, 0))
for i, c in enumerate(cells):
    sheet.paste(Image.fromarray(c), ((i % COLS) * cw, (i // COLS) * ch))
sheet.save(OUT, quality=72, alpha_quality=70, method=6)
film_w = (X1 - X0) * 0.78                          # the cell's width in film px (1600 wide)
meta = dict(frames=len(cells), cols=COLS, rows=ROWS,
            w=round(film_w / 1600 * 100, 3), aspect=round(cw / ch, 4),
            bx=round((BX - X0) / (X1 - X0), 4), by=round((BY - Y0) / (Y1 - Y0), 4),
            t=[round((n - 63) / 30 * 1000) for n in FR] + [round((112 - 63) / 30 * 1000)])
json.dump(meta, open(META, "w")); print(meta, f"cell {cw}x{ch}", os.path.getsize(OUT) // 1024, "KB")
