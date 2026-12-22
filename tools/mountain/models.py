"""The lift: gondola, tower head, mast, sheaves and top station, modelled in Blender, with contact shadow and cabin
light baked, written to assets/mountain/lift.bin and lift.webp for assets/mountain-lift.js.

  uv run --python 3.13 --with bpy==5.3.1 --with pillow --extra-index-url https://download.blender.org/pypi/ \
      python tools/mountain/models.py [--preview out.png [cabin|tower|station]] [--export]
"""
import json, math, struct, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import bpy
import numpy as np
from mathutils import noise
from kit import A, Kit, MAT, MATS, unit

OUT = Path(__file__).resolve().parents[2] / "assets" / "mountain"
Rx = lambda a: np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
Ry = lambda a: np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
Rz = lambda a: np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
MX, MY = np.diag([-1., 1, 1]), np.diag([1., -1, 1])

# ------------------------------------------------------------------ the hull every cabin panel is bent onto
HA, HB, HN = 2.62, 1.74, 5.2                       # half length, half depth, squareness
ZC = -4.22                                         # middle of the body, measured down from the rope
_p = np.linspace(0, 2 * np.pi, 7201)
_r = (np.abs(np.sin(_p) / HA) ** HN + np.abs(np.cos(_p) / HB) ** HN) ** (-1 / HN)
_B = np.column_stack([_r * np.sin(_p), -_r * np.cos(_p)])
_s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_B, axis=0), axis=1))])
PER = _s[-1]; Q = PER / 4


def sect(s):
    s = np.mod(s, PER); e = 2e-3
    f = lambda q: np.column_stack([np.interp(np.mod(q, PER), _s, _B[:, 0]), np.interp(np.mod(q, PER), _s, _B[:, 1])])
    t = unit(f(s + e) - f(s - e))
    return f(s), np.column_stack([t[:, 1], -t[:, 0]])


def lean(z):
    up, dn = np.clip((z + .55) / 2.6, 0, None), np.clip((-.55 - z) / 1.7, 0, None)
    return .36 * up ** 2.1 + .50 * dn ** 2.7


def hull(q):
    def base(s, z):
        b, m = sect(s); return np.column_stack([b - m * lean(z)[:, None], z])
    s, z, n = q.T; e = 3e-3
    N = unit(np.cross(base(s + e, z) - base(s - e, z), base(s, z + e) - base(s, z - e)))
    return base(s, z) + N * n[:, None] + A(0, 0, ZC)


def wrap(s0=0., n0=0.):
    def f(P, N):
        q = P.reshape(-1, 3) + A(s0, 0, n0); e = 4e-3
        J = np.stack([(hull(q + d * e) - hull(q - d * e)) / (2 * e) for d in np.eye(3)], 2)
        n = unit(np.einsum("nji,nj->ni", np.linalg.inv(J), N.reshape(-1, 3)))
        return hull(q).reshape(P.shape), n.reshape(N.shape)
    return f


def rect(k, s0, s1, z0, z1, r):
    return k.round_rect(s1 - s0, z1 - z0, r, 6) + A((s0 + s1) / 2, (z0 + z1) / 2)


WIN = (-2.08, 2.08, -.92, 1.66)                    # the picture window


def roof_z(rho):
    return 2.11 + .36 * np.sqrt(np.clip(1 - np.abs(rho) ** 4, 0, 1))


def cabin(hi=True):
    k = Kit(hi); cut = (.24, .5) if hi else (.5, 1.4)
    pane = dict(cut=cut, layer="ends", bev=.004, res=0)

    def window(s0, hole, r, layer, near=True):                # gasket, black glass border, pane
        x0, x1, z0, z1 = hole
        k.plate(rect(k, x0 - .125, x1 + .125, z0 - .125, z1 + .125, r + .12), [rect(k, *hole, r)[::-1]], .17, .014, "black", cut, res=1 if near else 0, wrap=wrap(s0, -.115))
        if hi and near: k.plate(rect(k, x0 - .15, x1 + .15, z0 - .15, z1 + .15, r + .145), [rect(k, x0 - .115, x1 + .115, z0 - .115, z1 + .115, r + .11)[::-1]], .05, .012, "rubber", cut, res=1, wrap=wrap(s0, -.045))
        k.plate(rect(k, x0 - .02, x1 + .02, z0 - .02, z1 + .02, r + .02), (), .02, **{**pane, "layer": layer}, mat="black", wrap=wrap(s0, -.045))

    def skin(s0, box, r, holes, near=True):
        k.plate(rect(k, *box, r), [rect(k, h[0] - .15, h[1] + .15, h[2] - .15, h[3] + .15, .47)[::-1] for h in holes], .10, .026, "paint", cut, res=2 if near else 1, wrap=wrap(s0, -.05))
        if hi: k.plate(rect(k, *box, r), [rect(k, h[0] - .06, h[1] + .06, h[2] - .06, h[3] + .06, .38)[::-1] for h in holes], .04, .008, "lining", (.4, 1.2), res=0, wrap=wrap(s0, -.21))

    top, bot = 2.0, -2.2
    skin(0, (-2.72, 2.72, bot, top), .09, [WIN]); window(0, WIN, .32, "front")
    e = Q - 2.76                                   # the two ends
    ew = (-e + .33, e - .33, WIN[2], WIN[3])
    for s0 in (Q, 3 * Q): skin(s0, (-e, e, bot, top), .09, [ew]); window(s0, ew, .32, "ends")
    # the door side: two leaves between fixed panels
    for d in (-1, 1):
        a = sorted((d * .02, d * 1.33)); w = (a[0] + .27, a[1] - .27, -1.25, WIN[3] - .02)
        skin(2 * Q, (a[0], a[1], bot + .06, top - .06), .12, [w], False); window(2 * Q, w, .26, "ends", False)
        a = sorted((d * 1.37, d * 2.72)); w = (a[0] + .33, a[1] - .33, WIN[2], WIN[3])
        skin(2 * Q, (a[0], a[1], bot, top), .09, [w], False); window(2 * Q, w, .28, "ends", False)
        if hi:
            k.plate(k.round_rect(.07, .95, .034), (), .05, .015, "steel", (.1, .3), wrap=lambda P, N, d=d: wrap(2 * Q + d * .15, .05)(P + A(0, -.35, 0), N))
    if hi:                                         # dark behind every gap between the panels
        for s0 in (2.74, 2 * Q - 2.74, 2 * Q + 2.74, 4 * Q - 2.74, 2 * Q - 1.35, 2 * Q, 2 * Q + 1.35):
            k.plate(k.round_rect(.2, 4.2, .02), (), .04, .004, "rubber", (.1, .3), res=0, wrap=lambda P, N, s0=s0: wrap(s0, -.13)(P + A(0, -.1, 0), N))

    def belt(z0, z1, n0, thick, mat, bev=.012):
        k.plate(np.array([(0, z0), (PER, z0), (PER, z1), (0, z1)]), (), thick, bev, mat, (.2 if hi else .7, 9), res=1, wrap=wrap(2 * Q, n0))
    belt(2.032, 2.11, -.05, .10, "satin"); belt(-2.35, -2.215, .0, .13, "rubber", .04)
    if hi: belt(2.004, 2.030, -.012, .04, "lamp", .004)

    n = 88 if hi else 36
    dish = lambda grow, z, d: (lambda u, rho: (lambda b: np.column_stack([(b[0] - b[1] * (lean(np.full_like(u, z)) - grow)[:, None]) * rho[:, None], np.zeros_like(u)]))(sect(u * PER)))
    ang = lambda v: v * math.pi / 2
    f = dish(.015, 2.05, 1)
    k.grid(lambda u, v: f(u, np.sqrt(np.cos(ang(v)))) + np.column_stack([u * 0, u * 0, 2.10 + .36 * np.sin(ang(v)) + ZC]), n, 9 if hi else 4, "satin", True)
    g = dish(-.03, -2.2, 1)
    k.grid(lambda u, v: g(u, np.sqrt(np.cos(ang(v)))) + np.column_stack([u * 0, u * 0, -2.33 - .20 * np.sin(ang(v)) + ZC]), n, 9 if hi else 5, "satin", True, True)
    # snow lying on the roof
    def snow(u, v):
        p = f(u, np.sqrt(np.cos(ang(v))) * .86); rho = np.sqrt(np.cos(ang(v))) * .86
        nz = np.array([noise.fractal((x * .7, y * .9, 3.1), 1, 2, 3) for x, y, _ in p])
        edge = np.array([noise.noise((x * 1.7, y * 1.7, 8.)) for x, y, _ in p])
        p[:, :2] *= (1 + .035 * edge * rho)[:, None]
        t = np.sqrt(np.clip(1 - np.clip((rho / .86), 0, 1) ** 9, 0, 1))
        return p + np.column_stack([u * 0, u * 0, roof_z(rho) - .03 + t * (.20 + .11 * nz) + ZC])
    k.grid(snow, n, 26 if hi else 7, "snow", True, angle=80)

    # ---- the roof frame, the hanger and the grip
    i0 = len(k.parts)
    rr = lambda w, h, r=.03: k.round_rect(w, h, r, 4)
    for y in (-.60, .60):
        k.sweep(k.path([(-1.72, y, 2.40), (-1.55, y, 2.60), (-1.25, y, 2.70), (0, y, 2.72), (1.25, y, 2.70), (1.55, y, 2.60), (1.72, y, 2.40)], 48), mat="satin", sect=rr(.12, .10))
        for x in (-1.72, 1.72): k.cyl(.10, .14, (x, y, 2.36), "z", "rubber")
        for x in (-.98, .98):
            k.cyl(.15, .10, (x, y, 2.60), "z", "rubber").cyl(.17, .03, (x, y, 2.66), "z", "zinc").cyl(.17, .03, (x, y, 2.53), "z", "zinc")
            for a in range(4): k.bolt((x + .12 * math.cos(a * 1.571 + .78), y + .12 * math.sin(a * 1.571 + .78), 2.675), r=.022, h=.03)
    for x in (-.98, .98):
        k.box((.24, 1.42, .11), (x, 0, 2.80), "satin", .03).box((.34, .40, .10), (x, 0, 2.89), "cast", .03)
        for a in (-.12, .12):
            for b in (-.14, .14): k.bolt((x + a, b, 2.945), r=.032, h=.04)
    for d in (-1, 1):                              # the two forged legs
        k.sweep(k.path([(d * .98, 0, 2.90), (d * .93, 0, 2.99), (d * .60, 0, 3.17), (d * .24, 0, 3.34), (d * .05, 0, 3.52)], 30), mat="steel", sect=rr(.22, .17, .06), scale=lambda t: (1.05 - .15 * t, 1.0), up=(1, 0, 0))
    k.plate(np.array([(-.46, 3.16), (.46, 3.16), (.16, 3.44), (-.16, 3.44)]), [np.array([(.12 * math.cos(-t), 3.265 + .055 * math.sin(-t)) for t in np.linspace(0, 6.283, 20, endpoint=False)])], .07, .015, "steel", rot=Rx(math.pi / 2))
    k.sweep(k.path([(0, 0, 3.40), (0, .01, 3.55), (0, .10, 3.74), (0, .21, 3.90), (0, .23, 4.02)], 30), mat="steel", sect=rr(.30, .20, .07), scale=lambda t: (1.1 - .25 * t, 1.05 - .1 * t), up=(1, 0, 0))
    i3 = len(k.parts)
    k.cyl(.17, .52, (0, .12, 4.46), "y", "cast", 28).cyl(.115, .60, (0, .12, 4.46), "y", "zinc", 20)
    for a in range(6): k.bolt((.125 * math.cos(a * 1.047), -.145, 4.46 + .125 * math.sin(a * 1.047)), "y", .02, -.03)
    # the grip: a cast body behind the rope, jaws closed round it, springs, and a wheel at each end
    k.box((.98, .24, .30), (0, .22, 4.60), "cast", .05).box((.62, .30, .13), (0, .06, 4.735), "cast", .045).box((.54, .26, .11), (0, .05, 4.495), "steel", .04)
    k.box((.30, .10, .30), (0, -.10, 4.62), "steel", .035)
    for x in (-.62, .62):
        k.box((.30, .10, .15), (x * .86, .20, 4.70), "steel", .03)
        k.lathe([(0, -.05), (.05, -.05), (.05, -.035), (.10, -.03), (.12, -.05), (.165, -.055), (.18, -.035), (.18, .035), (.165, .055), (.12, .05), (.10, .03), (.05, .035), (.05, .05), (0, .05)], (x, .12, 4.80), "y", "rubber", 28)
        k.cyl(.075, .13, (x, .12, 4.80), "y", "zinc", 20)
    if hi:
        for x in (-.27, .27): k.helix(.085, .34, 5.5, .024, (x, .42, 4.60), "spring", "x").cyl(.045, .40, (x, .42, 4.60), "x", "zinc")
        k.box((1.0, .07, .20), (0, .52, 4.60), "steel", .025)
    k.move(i3, t=(0, 0, -.40)); k.move(i0, t=(0, 0, ZC))

    # ---- inside
    if hi:
        fl = dish(-.23, -2.0, 1)
        k.grid(lambda u, v: fl(u, 1 - v * .999) + A(0, 0, -2.12 + ZC), n // 2, 6, "floor", True)
        ce = dish(-.23, 1.9, 1)
        k.grid(lambda u, v: ce(u, 1 - v * .999) + A(0, 0, 2.02 + ZC), n // 2, 6, "lining", True, True)
        k.plate(k.round_rect(3.3, 1.7, .4), [k.round_rect(3.12, 1.52, .33)[::-1]], .04, .008, "lamp", at=(0, 0, 1.99 + ZC))
        i1 = len(k.parts)
        for y in (-.80, 0, .80):
            k.box((.66, .74, .17), (1.72, y, -1.18), "seat", .06, 4).box((.15, .74, 1.02), (2.13, y, -.62), "seat", .06, 4, Ry(.13))
        k.box((.50, 2.3, .10), (1.78, 0, -1.33), "satin", .02).box((.12, 2.2, .74), (1.95, 0, -1.72), "satin", .02)
        k.sweep(k.path([(.95, .0, -2.12), (.95, 0, 0), (.95, 0, 2.02)], 8), .036, "steel")
        k.copy(i1, M=MX)
        k.move(i1, t=(0, 0, ZC))
        # ski racks on the doors
        i2 = len(k.parts); y = HB
        for z, w in ((-1.72, .20), (-.10, .12)): k.box((.86, w, .05), (.70, y + .10, z), "satin", .015)
        for x in (.32, .51, .70, .89, 1.08): k.box((.025, .17, .16), (x, y + .13, -.03), "satin", .008).box((.025, .2, .3), (x, y + .11, -1.6), "satin", .008)
        k.sweep(k.path([(.27, y + .2, -1.72), (.27, y + .2, -1.45), (.70, y + .2, -1.42), (1.13, y + .2, -1.45), (1.13, y + .2, -1.72)], 24), .022, "steel", 8)
        k.copy(i2, M=MX); k.move(i2, t=(0, 0, ZC))

    # ---- what goes on it: the picture, and a strip for the name
    k.plate(rect(k, *WIN, .32), (), .05, .004, "black", cut, res=0, layer="screen", wrap=wrap(0, -.075), uvbox=(WIN[0], WIN[2], WIN[1], WIN[3]))
    b = (-2.1, 2.1, -1.98, -1.20)
    u, v = np.meshgrid(np.linspace(0, 1, 28), np.linspace(0, 1, 6)); uv = np.column_stack([u.ravel(), v.ravel()])
    q = np.column_stack([b[0] + (b[1] - b[0]) * uv[:, 0], b[2] + (b[3] - b[2]) * uv[:, 1], np.full(len(uv), .003)])
    F = np.array([t for j in range(5) for i in range(27) for t in ([j * 28 + i, j * 28 + i + 1, j * 28 + i + 29], [j * 28 + i, j * 28 + i + 29, j * 28 + i + 28])])
    P, N = wrap()(q, np.tile(A(0, 0, 1), (len(q), 1)))
    k.add(P, F, "black", N[F], "decal", uv=uv)
    return k


# ------------------------------------------------------------------ towers
GAP = 10.0


def sheaves(k, side):
    """Eight wheels on four rockers, the walkway beside them, all under one rope. side: +1 has its walkway towards -y."""
    i = len(k.parts); R = .27
    tyre = [(.10, -.075), (.215, -.075), (.235, -.095), (R + .015, -.09), (R + .015, -.06), (R - .03, -.03), (R - .03, .03), (R + .015, .06), (R + .015, .09), (.235, .095), (.215, .075), (.10, .075)]
    for n in range(8):
        x = (n - 3.5) * .64; z = -R - .035
        k.lathe(tyre, (x, 0, z), "y", "rubber", 26, 35)
        for y in (-.045, .045): k.lathe([(.07, y * 2.0), (.11, y * 1.7), (.18, y * 1.1), (.222, y * 1.75)][::1 if y < 0 else -1], (x, 0, z), "y", "steel", 22, 60)
        k.cyl(.075, .30, (x, 0, z), "y", "zinc", 12)
        if k.hi and n % 1 == 0: k.bolt((x, -.16, z), "y", .045, -.05)
    cap = lambda w, h: k.round_rect(w, h, h / 2 - .001, 7)
    for n in range(4):
        x = (n - 1.5) * 1.28
        for y in (-.17, .17): k.plate(cap(.92, .22), (), .045, .012, "steel", at=(x, y, -R - .09), rot=Rx(math.pi / 2))
        k.cyl(.06, .46, (x, 0, -.50), "y", "zinc", 16)
        k.box((.20, .26, .20), (x, 0, -.50), "cast", .03)
    for d in (-1, 1):
        for y in (-.22, .22): k.plate(cap(1.66, .24), (), .05, .014, "steel", at=(d * 1.28, y, -.60), rot=Rx(math.pi / 2))
        k.cyl(.075, .58, (d * 1.28, 0, -.74), "y", "zinc", 18).box((.26, .34, .26), (d * 1.28, 0, -.76), "cast", .04)
    k.box((3.3, .30, .26), (0, 0, -.90), "steel", .05).box((.55, .50, .42), (0, 0, -1.02), "cast", .06)
    # rope catchers at the ends
    for d in (-1, 1): k.sweep(k.path([(d * 2.2, .2, -.55), (d * 2.62, .2, -.45), (d * 2.75, .12, -.12), (d * 2.75, -.12, -.10)], 20), .035, "zinc", 8)
    # the walkway: grating, kick plate, posts and rails
    y0 = -side * .98
    k.box((5.6, .62, .05), (0, y0, -.98), "zinc", .01)
    if k.hi:
        for x in np.linspace(-2.7, 2.7, 19): k.box((.02, .60, .035), (x, y0, -.945), "steel", 0)
    k.box((5.6, .025, .16), (0, y0 - side * .31, -.90), "zinc", .008)
    for x in np.linspace(-2.7, 2.7, 6): k.sweep([(x, y0 - side * .31, -1.0), (x, y0 - side * .31, -.4), (x, y0 - side * .31, .12)], .024, "zinc", 8)
    for z in (.12, -.36): k.sweep(k.path([(-2.78, y0 - side * .31, z), (0, y0 - side * .31, z), (2.78, y0 - side * .31, z)], 6), .024, "zinc", 8)
    for x in (-1.9, 0, 1.9): k.sweep([(x, 0, -1.02), (x, y0 * .6, -1.03), (x, y0 - side * .25, -1.02)], mat="steel", sect=k.round_rect(.09, .07, .02))
    # snow along the walkway
    nz = lambda x, y: np.array([noise.fractal((a * .8, b * 2 + side, 1.7), 1, 2, 3) for a, b in zip(x, y)])
    def sn(u, v):
        x = (u - .5) * 5.3; t = (v - .5) * 2; h = np.sqrt(np.clip(1 - np.abs(t) ** 4, 0, 1)) * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 14, 0, 1))
        return np.column_stack([x, y0 + t * .25, -.955 + h * (.13 + .09 * nz(x, t))])
    k.grid(sn, 60 if k.hi else 12, 9, "snow", angle=80)
    return i


def tower(hi=True):
    k = Kit(hi)
    for side, y in ((1, 0), (-1, GAP)):
        i = sheaves(k, side); k.move(i, t=(0, y, 0))
    # the crossarm: a tapered box girder, with stiffeners and the lifting frames above
    c = GAP / 2
    sec = k.round_rect(.56, .74, .07, 5)
    P = np.array([(0, y, -1.62 + .06 * (1 - (abs(y - c) / (c + .4)) ** 2)) for y in np.linspace(-.42, GAP + .42, 25)])
    k.sweep(P, mat="zinc", sect=sec, scale=lambda t: (1.12 - .35 * abs(2 * t - 1), 1.25 - .62 * abs(2 * t - 1) ** 1.3), up=(1, 0, 0))
    for y in (0, GAP): k.box((.74, .60, .16), (0, y, -1.22), "zinc", .03)
    if hi:
        for y in (0, GAP):
            for a in (-.28, .28):
                for b in (-.2, .2): k.bolt((a, y + b, -1.14), r=.035)
    for y in (0, GAP):
        s = 1 if y else -1
        k.sweep(k.path([(-.0, y + s * .5, -1.4), (0, y + s * .55, -.2), (0, y + s * .5, 1.15), (0, y + s * .28, 1.42), (0, y - s * .35, 1.45)], 34), mat="zinc", sect=k.round_rect(.13, .13, .03, 4), up=(1, 0, 0))
        k.cyl(.10, .10, (0, y - s * .30, 1.32), "y", "steel", 18)
    # head of the mast
    k.cyl(.92, .12, (0, c, -2.36), "z", "zinc", 48).cyl(.92, .12, (0, c, -2.52), "z", "zinc", 48).cyl(.70, .60, (0, c, -2.06), "z", "zinc", 48)
    if hi:
        for a in np.linspace(0, 2 * np.pi, 20, endpoint=False): k.bolt((.82 * math.cos(a), c + .82 * math.sin(a), -2.29), r=.04, h=.05)
    def sn(u, v):
        y = -.3 + u * (GAP + .6); t = (v - .5) * 2; wide = .34 - .10 * np.abs(2 * u - 1); h = np.sqrt(np.clip(1 - np.abs(t) ** 4, 0, 1)) * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 20, 0, 1))
        top = -1.62 + .06 * (1 - ((y - c) / (c + .4)) ** 2) + .37 * (1.25 - .62 * np.abs(2 * u - 1) ** 1.3)
        nz = np.array([noise.fractal((a * .6, b, 5.), 1, 2, 3) for a, b in zip(y, t)])
        return np.column_stack([t * wide, y, top - .03 + h * (.17 + .10 * nz)])
    k.grid(sn, 90 if hi else 16, 9, "snow", angle=80, flip=True)
    return k


MAST = 12.0


def mast(hi=True):
    """One 12 unit length of tube, flange at the top, ladder up the side. Hangs down from z 0."""
    k = Kit(hi)
    k.lathe([(.66, -MAST), (.66, 0)], axis="z", mat="zinc", seg=48)
    for z in (-.07, -.20): k.cyl(.86, .11, (0, 0, z), "z", "zinc", 48)
    if hi:
        for a in np.linspace(0, 2 * np.pi, 20, endpoint=False): k.bolt((.77 * math.cos(a), .77 * math.sin(a), -.01), r=.035, h=.05)
    for x in (-.2, .2): k.sweep([(x, -.92, -MAST), (x, -.92, -MAST / 2), (x, -.92, 0)], .028, "steel", 8)
    if hi:
        for z in np.arange(-MAST + .2, 0, .4): k.sweep([(-.2, -.92, z), (0, -.92, z), (.2, -.92, z)], .018, "steel", 6, caps=False)
    for z in (-2, -6, -10):
        for x in (-.2, .2): k.box((.04, .32, .06), (x, -.78, z), "steel", .008)
    return k


# ------------------------------------------------------------------ the top station
def station(hi=True):
    """A long curved shell over the bullwheel, glass down both sides, open at the front (-x), on a stone base."""
    k = Kit(hi); c = GAP / 2; L0, L1, W = -9.5, 11.5, 9.2
    def arch(grow):
        def f(u, v):
            x = L0 - .6 * grow + (L1 - L0 + 1.2 * grow) * u; a = (v - .5) * math.pi
            sq = lambda t: np.sign(t) * np.abs(t) ** .62
            nose = 1 - .16 * np.clip((u - .55) / .45, 0, 1) ** 2
            return np.column_stack([x, c + (W + grow) * sq(np.sin(a)) * nose, -7.2 + (9.6 + grow) * sq(np.cos(a)) ** 1.25 * nose])
        return f
    nu, nv = (40, 48) if hi else (12, 16)
    k.grid(arch(.0), nu, nv, "paint", angle=70)
    k.grid(arch(-.45), nu, nv, "lining", flip=True, angle=70)
    for u in (0., 1.):                              # the thick edge at each end
        f0, f1 = arch(0.), arch(-.45)
        k.grid(lambda p, q, u=u: f0(np.full_like(p, u), p) * (1 - q)[:, None] + f1(np.full_like(p, u), p) * q[:, None], nv, 2, "satin", flip=u < .5, angle=70)
    def sn(u, v):
        p = arch(.05)(u, .24 + v * .52); e = np.sqrt(np.clip(1 - np.abs(2 * v - 1) ** 6, 0, 1)) * np.sqrt(np.clip(1 - np.abs(2 * u - 1) ** 16, 0, 1))
        nz = np.array([noise.fractal((a * .25, b * .25, 2.), 1, 2, 3) for a, b, _ in p]); p[:, 2] += e * (.55 + .35 * nz) - .06
        return p
    k.grid(sn, nu, nv // 2, "snow", angle=80)
    # glass along both sides with a warm hall behind it
    for s in (-1, 1):
        k.box((17.5, .12, 3.3), (1.2, c + s * (W - .02), -5.1), "warmglass", 0)
        for x in np.linspace(-7.4, 9.8, 9): k.box((.18, .34, 3.5), (x, c + s * W, -5.1), "satin", .03)
        k.box((17.8, .4, .22), (1.2, c + s * W, -3.35), "satin", .03).box((17.8, .4, .22), (1.2, c + s * W, -6.85), "satin", .03)
    k.box((.3, 11.5, 5.0), (10.2, c, -4.4), "warmglass", 0)
    k.box((22.4, 19.6, .7), (.6, c, -7.45), "concrete", .1).box((19.0, 16.6, 14), (1.8, c, -14.6), "concrete", .2, taper=lambda q: type(q)((q.x * (.86 + .14 * (q.z / 14 + .5)), q.y * (.86 + .14 * (q.z / 14 + .5)), q.z)))
    k.cyl(4.6, .5, (2.2, c, -.1), "z", "cast", 48).cyl(4.9, .22, (2.2, c, -.1), "z", "steel", 48).cyl(.8, 2.4, (2.2, c, 1.0), "z", "satin", 24)
    for x in np.linspace(-10.2, 11.2, 12):
        for s in (-1, 1): k.sweep([(x, c + s * 9.6, -7.1), (x, c + s * 9.6, -6.6), (x, c + s * 9.6, -6.0)], .05, "zinc", 6)
    for s in (-1, 1): k.sweep([(-10.4, c + s * 9.6, -6.0), (0, c + s * 9.6, -6.0), (11.4, c + s * 9.6, -6.0)], .05, "zinc", 6)
    return k


# ------------------------------------------------------------------ Blender objects, for baking and looking
def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    col, rough, metal, coat = MAT[name]; m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; c = [int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [(x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4) for x in c]
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat
    if name in ("lamp", "warmglass"): b.inputs["Emission Color"].default_value = (1, .62, .30, 1); b.inputs["Emission Strength"].default_value = 14 if name == "lamp" else 2.5
    return m


def to_object(k, layer, name):
    m = k.merged(layer); n = len(m["P"]); me = bpy.data.meshes.new(name)
    V, inv = np.unique(np.round(m["P"].reshape(-1, 3), 5), axis=0, return_inverse=True); F = inv.reshape(-1, 3)
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F = F[ok]
    for q in ("P", "N", "uv", "mat"): m[q] = m[q][ok]
    me.from_pydata(V.tolist(), [], F.tolist())
    used = sorted(set(m["mat"].tolist()))
    for u in used: me.materials.append(material(MATS[u]))
    me.polygons.foreach_set("material_index", np.searchsorted(used, m["mat"]).astype(np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    me.update(); assert len(me.polygons) == len(F)
    me.normals_split_custom_set(m["N"].reshape(-1, 3).tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob, m


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = d.type == "METAL"
    s.cycles.device = "GPU"; return s


def preview(out, what, first=True):
    s = setup(); k = {"cabin": cabin, "tower": tower, "station": station, "mast": mast, "lo": lambda: cabin(False)}[what]()
    ob, _ = to_object(k, "solid", "solid"); print("tris", len(ob.data.polygons), {p for p in map(lambda q: q["mat"], k.parts)})
    glass = bpy.data.materials.new("glass"); glass.use_nodes = True; b = glass.node_tree.nodes["Principled BSDF"]; b.inputs["Transmission Weight"].default_value = 1; b.inputs["Roughness"].default_value = 0; b.inputs["Base Color"].default_value = (.55, .57, .6, 1); b.inputs["IOR"].default_value = 1.1
    if what == "cabin":
        for l in ("ends", "front") if "--clear" in sys.argv else ("ends", "screen"):
            o, _ = to_object(k, l, l)
            if l != "screen": o.data.materials[0] = glass
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes["Background"]
    tc, sp, ra = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Generated"], sp.inputs[0]); nt.links.new(sp.outputs[2], ra.inputs[0]); nt.links.new(ra.outputs[0], bg.inputs[0])
    e = ra.color_ramp.elements; e[0].position = 0; e[0].color = (.75, .16, .07, 1); e[1].position = .5; e[1].color = (.45, .38, .44, 1); q = e.new(.16); q.color = (.95, .42, .22, 1)
    bg.inputs[1].default_value = .8
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.6; sun.data.color = (1, .55, .32); sun.data.angle = .02; s.collection.objects.link(sun)
    from mathutils import Vector
    sun.rotation_euler = Vector((.74, .60, -.30)).to_track_quat("-Z", "Y").to_euler()
    view = {"cabin": ((7.2, -11.5, -4.0), (0, 0, -3.3), 45), "lo": ((7.2, -11.5, -4.0), (0, 0, -3.3), 45), "tower": ((9, -13, -1.6), (0, 3.2, -.9), 42), "mast": ((6, -14, -5), (0, 0, -6), 45), "station": ((-34, -34, 2), (0, 5, -5), 45)}[what]
    if "--door" in sys.argv: view = ((-7.2, 11.5, -3.4), (0, 0, -3.3), 45)
    if "--grip" in sys.argv: view = ((2.4, -4.2, .3), (0, 0, -.9), 45)
    if "--left" in sys.argv: view = ((-7.0, -11.5, -4.0), (0, 0, -3.3), 45)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = view[2]
    cam.location = view[0]; cam.rotation_euler = (Vector(view[1]) - Vector(view[0])).to_track_quat("-Z", "Y").to_euler()
    s.render.resolution_x, s.render.resolution_y = 900, 740; s.cycles.samples = 24; s.cycles.use_denoising = True; s.view_settings.view_transform = "AgX"
    s.render.filepath = out; bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ baking and writing it out
def bake_image(ob, size, kind, samples):
    im = bpy.data.images.new(kind, size, size, float_buffer=True)
    for m in ob.data.materials:
        nt = m.node_tree; t = nt.nodes.get("bake") or nt.nodes.new("ShaderNodeTexImage"); t.name = "bake"; t.image = im; nt.nodes.active = t
    s = bpy.context.scene; s.cycles.samples = samples
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if kind == "AO": bpy.ops.object.bake(type="AO", margin=6)
    else: bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6)
    return np.array(im.pixels[:], dtype=np.float32).reshape(size, size, 4)[::-1, :, 0]


def bake_corners(ob, samples):
    a = ob.data.color_attributes.new("ao", "FLOAT_COLOR", "CORNER"); ob.data.color_attributes.active_color = a
    s = bpy.context.scene; s.cycles.samples = samples
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    c = np.zeros(len(a.data) * 4, np.float32); a.data.foreach_get("color", c); return c.reshape(-1, 3, 4)[:, :, 0]


def world(dist):
    w = bpy.data.worlds.get("w") or bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[1].default_value = 0; w.light_settings.distance = dist


def pack(name, m, ao=None):
    """One mesh: corners merged where they agree, vertices in order of use, everything small and delta coded."""
    P = m["P"].reshape(-1, 3)[:, [0, 2, 1]] * A(1, 1, -1); N = m["N"].reshape(-1, 3)[:, [0, 2, 1]] * A(1, 1, -1)
    uv = m["uv"].reshape(-1, 2); mat = np.repeat(m["mat"], 3); ao = np.ones(len(P)) if ao is None else ao.reshape(-1)
    # one shadow value for each point and facing, so corners can share a vertex
    _, inv = np.unique(np.column_stack([np.round(P, 3), np.round(N * 6)]), axis=0, return_inverse=True); inv = inv.reshape(-1)
    ao = (np.bincount(inv, ao) / np.bincount(inv))[inv]
    lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.int64)
    n = N / np.abs(N).sum(1, keepdims=True); o = np.where(n[:, 2:3] >= 0, n[:, :2], (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1)); o = np.round((o * .5 + .5) * 511).astype(np.int64)
    a = np.round(np.clip(ao, 0, 1) * 31).astype(np.int64) * 8; t = np.round(np.clip(uv, 0, 1) * 16383).astype(np.int64)
    K = np.column_stack([q, o, t, mat, a]); _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    order = np.full(len(first), -1); idx = np.empty(len(inv), np.int64); c = 0; seq = []
    for i, v in enumerate(inv):
        if order[v] < 0: order[v] = c; c += 1; seq.append(first[v])
        idx[i] = order[v]
    K = K[seq]; hw = np.maximum.accumulate(np.concatenate([[-1], idx[:-1]])) + 1; code = hw - idx
    out = b""
    for col in K.T:
        d = np.diff(col, prepend=0); z = ((d << 1) ^ (d >> 63)).astype(np.uint32); out += (z & 255).astype(np.uint8).tobytes() + ((z >> 8) & 255).astype(np.uint8).tobytes() + ((z >> 16) & 255).astype(np.uint8).tobytes()
    out += b"".join(((code >> s) & 255).astype(np.uint8).tobytes() for s in (0, 8, 16))
    print(f"  {name}: {len(idx) // 3} triangles, {len(K)} vertices")
    return dict(name=name, v=len(K), i=len(idx), lo=lo.tolist(), hi=hi.tolist()), out


def export():
    import gzip
    from PIL import Image
    heads, blobs = [], []
    def put(*a, **k): h, b = pack(*a, **k); heads.append(h); blobs.append(b)
    # the gondola: shadow and lamp light go into a picture
    s = setup(); world(2.2); s.cycles.max_bounces = 6; k = cabin()
    ob, m = to_object(k, "solid", "cabin"); scr, _ = to_object(k, "screen", "screen")
    bpy.ops.object.select_all(action="DESELECT"); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    ob.data.uv_layers.new(name="uv"); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0015); bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.zeros(len(ob.data.loops) * 2, np.float32); ob.data.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 3, 2).copy(); m["uv"] = np.stack([uv[:, :, 0], 1 - uv[:, :, 1]], 2)
    SZ = 1536; ao = bake_image(ob, SZ, "AO", 96); lamp = bake_image(ob, SZ, "LAMP", 128); print("  lamp", np.percentile(lamp, (50, 90, 99)))
    im = np.concatenate([np.clip(ao, 0, 1), np.sqrt(np.clip(lamp / 6, 0, 1))]); Image.fromarray((im * 255).astype(np.uint8)).save(OUT / "lift.webp", quality=82, method=6)
    put("cabin", m)
    for l in ("ends", "front", "screen", "decal"): put("cabin." + l, k.merged(l))
    # the rest: shadow at the corners
    for name, f, d in (("cabinlo", lambda: cabin(False), 2.2), ("tower", tower, 2.5), ("towerlo", lambda: tower(False), 2.5), ("mast", mast, 1.5), ("station", station, 9.)):
        setup(); world(d); k = f(); ob, m = to_object(k, "solid", name); put(name, m, ao=bake_corners(ob, 64))
        if name == "cabinlo":
            for l in ("ends", "front", "screen"): put("cabinlo." + l, k.merged(l))
    h = json.dumps(heads, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    z = gzip.compress(struct.pack("<I", len(h)) + h + b"".join(blobs), 9, mtime=0); (OUT / "lift.bin").write_bytes(z); print("  lift.bin", len(z) // 1024, "KB, lift.webp", (OUT / "lift.webp").stat().st_size // 1024, "KB")


def count(k):
    from collections import Counter
    c = Counter()
    for p in k.parts: c[p["layer"], p["mat"]] += len(p["P"])
    print(sum(c.values()), c.most_common())


if __name__ == "__main__":
    if "--count" in sys.argv:
        setup()
        for f in (cabin, lambda: cabin(False), tower, lambda: tower(False), mast, station): count(f())
    if "--export" in sys.argv: export()
    if "--preview" in sys.argv:
        i = sys.argv.index("--preview"); out = sys.argv[i + 1]
        for w in sys.argv[i + 2].split(","):
            what, _, opt = w.partition("+"); base = sys.argv[:]
            if opt: sys.argv.append("--" + opt)
            preview(str(Path(f"{out}-{w}.png").resolve()), what); sys.argv[:] = base
