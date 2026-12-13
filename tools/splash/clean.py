# Clean the cut: drop what was already there before he went in (far shore, glints), drop thin water sparkle,
# keep the spray. Then a contact sheet of every 3rd frame over the film's lake colour.
import numpy as np, cv2, sys
D = sys.argv[1]
A = {n: np.load(f"{D}/splash/b{n:03d}.npy") for n in range(56, 113)}
h, w = A[63].shape
BX, BY = 250, 298
junk = np.max(np.stack([A[n] for n in range(56, 62)]), 0)
junk = cv2.dilate((junk > .25).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
below = np.clip(1 - (yy - (BY + 8)) / 26, 0, 1)                 # a short reflection under the spray, no more
out = {}
for n in range(63, 113):
    a = A[n].copy()
    dense = np.clip((cv2.GaussianBlur(a, (0, 0), 7) - .12) / .22, 0, 1)
    a *= 1 - junk * (1 - dense)                                 # the far shore stays out unless spray covers it
    a *= np.clip((cv2.GaussianBlur(a, (0, 0), 3.5) - .07) / .16, 0, 1)   # thin glints on the water go
    a *= below
    # keep the plume and what is attached to it: the biggest connected parts
    m = (a > .2).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((7, 7), np.uint8)))
    if k > 1:
        big = st[1:, cv2.CC_STAT_AREA].max()
        keep = np.isin(lab, [i for i in range(1, k) if st[i, cv2.CC_STAT_AREA] > big * .04])
        a *= cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 2)
    out[n] = a
np.savez_compressed(f"{D}/splash/clean.npz", **{str(k): v for k, v in out.items()})
# extent
acc = np.max(np.stack([v for v in out.values()]), 0)
ys, xs = np.nonzero(acc > .15)
print("extent x", xs.min(), xs.max(), "y", ys.min(), ys.max(), "of", w, h)
lake = np.array([66, 72, 62], np.float32)       # BGR of the film's water
tiles = []
for n in range(63, 113, 3):
    a = out[n][..., None]; c = cv2.imread(f"{D}/splash/c{n:03d}.png").astype(np.float32)
    t = (c * a + lake * (1 - a)).astype(np.uint8)
    cv2.putText(t, str(n), (8, 24), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 0, 255), 2)
    tiles.append(cv2.resize(t, (300, 170)))
while len(tiles) % 6: tiles.append(np.zeros_like(tiles[0]))
cv2.imwrite(f"{D}/splash/sheet2.jpg", np.vstack([np.hstack(tiles[i:i + 6]) for i in range(0, len(tiles), 6)]))
