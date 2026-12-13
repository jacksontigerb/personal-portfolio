import sys, numpy as np, cv2
src = sys.argv[1]
im = cv2.cvtColor(cv2.imread(src), cv2.COLOR_BGR2RGB) if not src.endswith('.webp') else None
from PIL import Image
im = np.array(Image.open(src).convert('RGB'))
H, W = im.shape[:2]
x0, y0, x1, y1 = 425, 378, 625, 520           # box round the jumper, from the 1600x1080 frame
box = im[y0:y1, x0:x1].astype(np.int16)
# sky colour: median of the box border
border = np.concatenate([box[0], box[-1], box[:, 0], box[:, -1]])
sky = np.median(border, axis=0)
d = np.sqrt(((box - sky) ** 2).sum(-1))
m = (d > 28).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
keep = np.zeros_like(m)
for i in range(1, n):
    part = box[lab == i]
    if stats[i, cv2.CC_STAT_AREA] > 150 and part.mean() < sky.mean() - 10:   # darker than sky: him, not cloud
        keep[lab == i] = 1
full = np.zeros((H, W), np.uint8); full[y0:y1, x0:x1] = keep
alpha = cv2.GaussianBlur((full * 255).astype(np.float32), (3, 3), 0)
alpha = np.clip(alpha * 1.4, 0, 255).astype(np.uint8)
rgba = np.dstack([im, alpha])
Image.fromarray(rgba).crop((x0, y0, x1, y1)).save('jumper.png')
Image.fromarray(rgba).save('jumper-full.png')
# background with the jumper painted out
hole = cv2.dilate(full, np.ones((9, 9), np.uint8))
bg = cv2.inpaint(im, hole * 255, 9, cv2.INPAINT_TELEA).astype(np.float32)
rng = np.random.default_rng(7)
grain = cv2.GaussianBlur(rng.normal(0, 4.0, bg.shape[:2]).astype(np.float32), (0, 0), 0.6)[..., None]          # film grain over the painted patch
soft = cv2.GaussianBlur(hole.astype(np.float32), (15, 15), 0)[..., None]
bg = np.clip(bg + grain * soft, 0, 255).astype(np.uint8)
Image.fromarray(bg).save('bg.png')
Image.fromarray(bg[300:600, 330:730]).resize((800, 600)).save('check-bg.png')
Image.fromarray(np.dstack([im, alpha])[y0:y1, x0:x1]).resize((600, 426)).save('check-cut.png')
print('kept', n - 1, 'parts; mask px', int(full.sum()))
