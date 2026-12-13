import numpy as np, cv2, json, sys
D = sys.argv[1]
g = lambda n: cv2.cvtColor(cv2.imread(f"{D}/vid/f/{n:03d}.jpg"), cv2.COLOR_BGR2GRAY).astype(np.float32)
ref = g(40); X0, Y0, X1, Y1 = 700, 450, 1300, 1050
win = cv2.createHanningWindow((X1 - X0, Y1 - Y0), cv2.CV_32F)
S = {}
for n in range(30, 114):
    (dx, dy), r = cv2.phaseCorrelate(ref[Y0:Y1, X0:X1], g(n)[Y0:Y1, X0:X1], win)
    S[n] = (round(dx, 2), round(dy, 2), round(r, 3))
json.dump(S, open(f"{D}/splash/shifts.json", "w"))
print({n: S[n] for n in (60, 64, 80, 100, 110, 113)})
