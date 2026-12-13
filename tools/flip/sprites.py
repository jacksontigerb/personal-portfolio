# The flip as a sprite sheet: frames 38 to 62, turned to match the film, edges cleaned, graded to the film.
import sys, json, numpy as np, cv2
from PIL import Image
D, A = sys.argv[1], sys.argv[2]
AL = json.load(open(f"{D}/vid/align.json")) if False else dict(frame=38, scale=0.78, rot=-2.5)
FR = list(range(AL["frame"], 63))
S_FILM = AL["scale"]                     # video px -> film px (film frame is 1600 wide)

film = np.array(Image.open(f"{D}/flip/jumper-full.png"))
fa = film[..., 3] > 200
flab = cv2.cvtColor(film[..., :3], cv2.COLOR_RGB2LAB).astype(np.float32)[fa]
fm, fs = flab.mean(0), flab.std(0)
ys, xs = np.nonzero(film[..., 3] > 128); FCX, FCY = xs.mean(), ys.mean()

def load(n):
    im = np.array(Image.open(f"{D}/vid/cut/{n:03d}.png").convert("RGBA")).astype(np.float32)
    rgb, a = im[..., :3], im[..., 3] / 255
    r, g, bl = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # sky the matte kept (between hair strands, between the legs): light and blue, unlike skin, hair or shorts
    sky = np.clip((bl - r - 16) / 16, 0, 1) * np.clip((bl - 125) / 30, 0, 1)
    mx, mn = rgb.max(-1), rgb.min(-1)
    pale = np.clip((mn - 160) / 30, 0, 1) * np.clip((48 - (mx - mn)) / 22, 0, 1)   # near white sky by the cloud
    a = a * (1 - np.maximum(sky, pale))
    keep = (a > .5).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(keep)
    if k > 2:                                                # drop crumbs; keep him
        big = st[1:, cv2.CC_STAT_AREA].max()
        ok = np.isin(lab, [i for i in range(1, k) if st[i, cv2.CC_STAT_AREA] > big * .02])
        a = a * cv2.dilate(ok.astype(np.uint8), np.ones((5, 5), np.uint8))
    return rgb, a

def clean(rgb, a):
    core = cv2.erode((a > .92).astype(np.uint8), np.ones((3, 3), np.uint8))
    band = cv2.dilate((a > .02).astype(np.uint8), np.ones((9, 9), np.uint8)) & (1 - core)
    fill = cv2.inpaint(np.clip(rgb, 0, 255).astype(np.uint8), band * 255, 4, cv2.INPAINT_TELEA).astype(np.float32)
    rgb = np.where(core[..., None] > 0, rgb, fill)          # edge colour pulled from inside him, not the sky
    a = np.clip((a - .18) / .78, 0, 1)                      # tighten the matte: drops the faint outer halo
    a = cv2.GaussianBlur(a, (0, 0), .55)
    return rgb, a

frames = [clean(*load(n)) for n in FR]
# exposure and white balance drift: track the skin's colour frame to frame and hold it at frame 38's
labs = [cv2.cvtColor(np.clip(r, 0, 255).astype(np.uint8), cv2.COLOR_RGB2LAB).astype(np.float32) for r, _ in frames]
skin = []
for lab, (_, a) in zip(labs, frames):
    m = (a > .9) & (lab[..., 1] > 136) & (lab[..., 2] > 140)
    skin.append(lab[m].mean(0) if m.sum() > 50 else np.full(3, np.nan))
skin = np.array(skin)
for c in range(3):                                          # fill gaps, then smooth over a few frames
    v = skin[:, c]; ok = ~np.isnan(v); skin[:, c] = np.interp(np.arange(len(v)), np.flatnonzero(ok), v[ok])
k = np.exp(-np.arange(-4, 5) ** 2 / (2 * 2.0 ** 2)); k /= k.sum()
sm = np.stack([np.convolve(np.pad(skin[:, c], 4, mode="edge"), k, "valid") for c in range(3)], 1)
shift = sm[0] - sm                                          # per frame correction toward frame 38
# one grade for all: frame 38's body to the film's body
r0, a0 = frames[0]; m0 = a0 > .9
rm, rs = labs[0][m0].mean(0), labs[0][m0].std(0)

rng = np.random.default_rng(11)
out, metas = [], []
for i, ((rgb, a), lab) in enumerate(zip(frames, labs)):
    lab = lab + shift[i]
    lab = (lab - rm) / rs * fs + fm
    rgb = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB).astype(np.float32)
    rgb = cv2.GaussianBlur(rgb, (0, 0), .6)
    g = cv2.GaussianBlur(rng.normal(0, 7, rgb.shape[:2]).astype(np.float32), (0, 0), .55)
    rgb = np.clip(rgb + g[..., None], 0, 255)
    ys, xs = np.nonzero(a > .5); cx, cy = xs.mean(), ys.mean()
    M = cv2.getRotationMatrix2D((cx, cy), AL["rot"], 1.0)
    rgba = np.dstack([rgb * a[..., None], a * 255])         # premultiplied while turning, so edges stay clean
    rgba = cv2.warpAffine(rgba, M, (800, 800), flags=cv2.INTER_CUBIC)
    al = np.clip(rgba[..., 3], 0, 255)
    col = np.where(al[..., None] > 0, rgba[..., :3] / np.maximum(al[..., None], 1e-3) * 255, 0)
    out.append((np.dstack([np.clip(col, 0, 255), al]).astype(np.uint8), cx, cy))

# cell: big enough for every frame round its centre
ext = 0
for im, cx, cy in out:
    ys, xs = np.nonzero(im[..., 3] > 8)
    ext = max(ext, np.abs(xs - cx).max(), np.abs(ys - cy).max())
CELL = int(np.ceil((ext + 6) * 2 / 4) * 4)
COLS = 5; ROWS = int(np.ceil(len(out) / COLS))
sheet = Image.new("RGBA", (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
for i, (im, cx, cy) in enumerate(out):
    x0, y0 = int(round(cx - CELL / 2)), int(round(cy - CELL / 2))
    pad = np.zeros((800 + 2 * CELL, 800 + 2 * CELL, 4), np.uint8); pad[CELL:CELL + 800, CELL:CELL + 800] = im
    cell = pad[y0 + CELL:y0 + 2 * CELL, x0 + CELL:x0 + 2 * CELL]
    ys, xs = np.nonzero(cell[..., 3] > 100)
    metas.append(dict(top=round((ys.min() - CELL / 2) / CELL, 4), bottom=round((ys.max() - CELL / 2) / CELL, 4)))
    sheet.paste(Image.fromarray(cell), ((i % COLS) * CELL, (i // COLS) * CELL))
sheet.save(f"{A}/flip-sheet.webp", quality=86, alpha_quality=90, method=6)
meta = dict(frames=len(out), cols=COLS, rows=ROWS, cell=CELL,
            cell_pct=round(CELL * S_FILM / 1600 * 100, 4),       # cell width as % of the photo's width
            film_x=round(FCX / 1600 * 100, 3), film_y=round(FCY / 1080 * 100, 3),
            top=[m["top"] for m in metas], bottom=[m["bottom"] for m in metas])
json.dump(meta, open(f"{A}/flip.json", "w"))
print(json.dumps(meta)); import os; print(os.path.getsize(f"{A}/flip-sheet.webp") // 1024, "KB")
blue = Image.new("RGBA", sheet.size, (31, 60, 255, 255)); blue.alpha_composite(sheet); blue.convert("RGB").save(f"{D}/vid/sheet-blue.jpg", quality=88)
