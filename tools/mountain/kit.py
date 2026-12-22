"""Small modelling kit for the lift: panels wrapped onto a curved hull, bevelled boxes, sweeps, lathes, and the
mesh clean up, all giving exact smooth normals. Used by models.py. Blender axes: x along the rope, -y towards the
viewer, z up."""
import math
import bmesh, bpy
import numpy as np

A = lambda *v: np.array(v, dtype=float)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def weld(V, F, eps=1e-5):
    key = np.round(V / eps).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    F = inv.reshape(-1)[F]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    return V[first], F[ok]


def corner_normals(V, F, angle=42):
    """Per corner normals, weighted by face area, so big faces stay flat and the bevels round into them."""
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    area = np.linalg.norm(c, axis=1)
    fn = c / np.maximum(area, 1e-14)[:, None]
    vi = F.reshape(-1); fi = np.repeat(np.arange(len(F)), 3)
    o = np.argsort(vi, kind="stable"); vs, fs = vi[o], fi[o]
    start = np.searchsorted(vs, np.arange(len(V))); cnt = np.bincount(vi, minlength=len(V))
    N = np.zeros((len(vi), 3)); lim = math.cos(math.radians(angle))
    for k in range(int(cnt.max())):                       # the k-th face round each vertex
        has = k < cnt[vi]
        j = fs[start[vi[has]] + k]
        w = (np.einsum("ij,ij->i", fn[j], fn[fi[has]]) > lim) * area[j]
        N[has] += fn[j] * w[:, None]
    return unit(N).reshape(-1, 3, 3)


class Kit:
    def __init__(self, hi=True):
        self.hi, self.parts = hi, []

    def add(self, V, F, mat, N=None, layer="solid", angle=42, uv=None):
        V = np.asarray(V, float); F = np.asarray(F, int)
        if N is None:
            V, F = weld(V, F); N = corner_normals(V, F, angle)
        self.parts.append(dict(P=V[F], N=N, mat=mat, layer=layer, uv=uv[F] if uv is not None else np.zeros((len(F), 3, 2))))
        return self

    def move(self, start, M=None, t=(0, 0, 0)):
        """Transform every part added since index `start`."""
        for p in self.parts[start:]:
            if M is not None:
                p["P"] = p["P"] @ np.asarray(M, float).T; p["N"] = unit(p["N"] @ np.linalg.inv(np.asarray(M, float)))
                if np.linalg.det(M) < 0:
                    for k in ("P", "N", "uv"): p[k] = p[k][:, ::-1]
            p["P"] = p["P"] + np.asarray(t, float)
        return self

    def copy(self, start, end=None, M=None, t=(0, 0, 0)):
        new = [dict(P=p["P"].copy(), N=p["N"].copy(), uv=p["uv"].copy(), mat=p["mat"], layer=p["layer"]) for p in self.parts[start:end]]
        i = len(self.parts); self.parts += new
        return self.move(i, M, t)

    # ---- pieces
    def box(self, size, at=(0, 0, 0), mat="steel", bev=0.03, seg=None, rot=None, taper=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
            if taper: v.co = taper(v.co)
        if bev and self.hi or bev >= 0.1:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=(seg or 3) if self.hi else 2, profile=0.5, affect="EDGES", clamp_overlap=True)
        return self._bm(bm, mat, at, rot)

    def _bm(self, bm, mat, at=(0, 0, 0), rot=None, layer="solid"):
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.ensure_lookup_table()
        V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
        if rot is not None: V = V @ np.asarray(rot).T
        return self.add(V + np.asarray(at, float), F, mat, layer=layer)

    def lathe(self, prof, at=(0, 0, 0), axis="y", mat="steel", seg=32, angle=42):
        """prof: list of (radius, along the axis)."""
        seg = seg if self.hi else max(8, seg // 3)
        prof = np.array(prof, float); a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        ring = np.stack([np.cos(a), np.sin(a)], 1)
        V = np.concatenate([np.column_stack([ring * r, np.full(seg, h)]) for r, h in prof])
        F = []
        for j in range(len(prof) - 1):
            for i in range(seg):
                p, q = j * seg + i, j * seg + (i + 1) % seg
                F += [[p, q, q + seg], [p, q + seg, p + seg]]
        V = {"z": V, "y": V[:, [1, 2, 0]], "x": V[:, [2, 0, 1]]}[axis]
        return self.add(V + np.asarray(at, float), F, mat, angle=angle)

    def cyl(self, r, h, at=(0, 0, 0), axis="y", mat="steel", seg=24, bev=0.02):
        b = min(bev, r * 0.4, h * 0.4)
        c = [(b * (1 - math.cos(t)), b * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, 3 if self.hi else 2)]
        up = [(r - b + b * math.sin(t), h / 2 - b + b * math.cos(t)) for t in np.linspace(0, math.pi / 2, 4 if self.hi else 2)]
        prof = [(0, -h / 2)] + [(p, -q) for p, q in up] + [(p, q) for p, q in up[::-1]] + [(0, h / 2)]
        return self.lathe(prof, at, axis, mat, seg)

    def bolt(self, at, axis="z", r=0.045, h=0.05, mat="zinc"):
        if not self.hi: return self
        return self.lathe([(0, h), (r * 0.82, h), (r, h * 0.78), (r, 0), (r * 1.5, 0), (r * 1.5, -h * 0.25)], at, axis, mat, 6, 20)

    def path(self, pts, n=40):
        """Smooth centripetal curve through the points."""
        P = np.array(pts, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
        out = []
        per = max(2, (n if self.hi else n // 3) // (len(P) - 1))
        for i in range(1, len(Q) - 2):
            p0, p1, p2, p3 = Q[i - 1:i + 3]
            t0 = 0; t1 = t0 + np.linalg.norm(p1 - p0) ** 0.5; t2 = t1 + np.linalg.norm(p2 - p1) ** 0.5; t3 = t2 + np.linalg.norm(p3 - p2) ** 0.5
            for t in np.linspace(t1, t2, per, endpoint=False):
                a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1; a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2; a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
                b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2; b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
                out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
        return np.array(out + [P[-1]])

    def sweep(self, P, r=0.05, mat="steel", seg=14, sect=None, scale=None, up=(0, 1, 0), caps=True):
        """A tube along points P, or any closed section [(a, b)], scaled along the way by scale(t) -> (sa, sb)."""
        P = np.asarray(P, float); T = unit(np.gradient(P, axis=0))
        if sect is None:
            a = np.linspace(0, 2 * np.pi, seg if self.hi else max(5, seg // 2), endpoint=False); sect = np.stack([np.cos(a), np.sin(a)], 1) * r
        sect = np.asarray(sect, float); m = len(sect)
        X = np.zeros_like(P); X[0] = unit(np.cross(T[0], up) if abs(np.dot(T[0], up)) < 0.95 else np.cross(T[0], (0, 0, 1)))
        for i in range(1, len(P)):
            v = X[i - 1] - T[i] * np.dot(X[i - 1], T[i]); X[i] = unit(v)
        Y = np.cross(T, X); V = []
        for i in range(len(P)):
            s = scale(i / (len(P) - 1)) if scale else (1, 1)
            V.append(P[i] + sect[:, :1] * s[0] * X[i] + sect[:, 1:] * s[1] * Y[i])
        V = np.concatenate(V); F = []
        for j in range(len(P) - 1):
            for i in range(m):
                p, q = j * m + i, j * m + (i + 1) % m
                F += [[p, q, q + m], [p, q + m, p + m]]
        if caps:
            n = len(V); V = np.vstack([V, P[0], P[-1]])
            for i in range(m): F += [[n, (i + 1) % m, i], [n + 1, (len(P) - 1) * m + i, (len(P) - 1) * m + (i + 1) % m]]
        return self.add(V, F, mat)

    def round_rect(self, w, h, r, n=5):
        n = n if self.hi else 4; out = []
        for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
            for t in np.linspace(a0, a0 + 90, n): out.append((cx + r * math.cos(math.radians(t)), cy + r * math.sin(math.radians(t))))
        return np.array(out)

    def helix(self, r, h, turns, wire, at, mat="spring", axis="z"):
        if not self.hi: return self.cyl(r, h, at, axis, mat)
        t = np.linspace(0, 1, int(turns * 18)); P = np.column_stack([r * np.cos(t * turns * 2 * np.pi), r * np.sin(t * turns * 2 * np.pi), (t - .5) * h])
        if axis == "x": P = P[:, [2, 0, 1]]
        return self.sweep(P + np.asarray(at, float), wire, mat, 8)

    def plate(self, outline, holes=(), thick=0.05, bev=0.012, mat="steel", cut=None, res=None, layer="solid", wrap=None, uvbox=None, at=None, rot=None):
        """A flat plate with rounded edges and holes, lying in x,y with thickness in z. `wrap` bends it onto a surface;
        `cut` is the grid it is sliced to first so that it bends smoothly."""
        cu = bpy.data.curves.new("p", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"
        cu.extrude = max(thick / 2 - bev, 0); cu.bevel_depth = bev; cu.bevel_resolution = (2 if res is None else res) if self.hi else 0; cu.offset = -bev
        for loop in (outline, *holes):
            sp = cu.splines.new("POLY"); sp.points.add(len(loop) - 1); sp.use_cyclic_u = True
            for p, (x, y) in zip(sp.points, loop): p.co = (x, y, 0, 1)
        ob = bpy.data.objects.new("p", cu); me = ob.to_mesh(); bm = bmesh.new(); bm.from_mesh(me); ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        if cut:
            lo = np.min(outline, 0); hi = np.max(outline, 0)
            for ax in (0, 1):
                n = int((hi[ax] - lo[ax]) / cut[ax])
                for k in range(1, n):
                    no = [0, 0, 0]; no[ax] = 1; co = [0, 0, 0]; co[ax] = lo[ax] + (hi[ax] - lo[ax]) * k / n
                    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update()
        V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
        N = corner_normals(V, F, 50); P = V[F]
        uv = np.zeros((len(F), 3, 2))
        if uvbox is not None: uv = (P[:, :, :2] - np.array(uvbox[:2])) / (np.array(uvbox[2:]) - np.array(uvbox[:2]))
        if wrap: P, N = wrap(P, N)
        if rot is not None: R = np.asarray(rot, float); P, N = P @ R.T, N @ R.T
        if at is not None: P = P + np.asarray(at, float)
        self.parts.append(dict(P=P, N=N, mat=mat, layer=layer, uv=uv))
        return self

    def grid(self, f, nu, nv, mat, closed_u=False, flip=False, angle=60, layer="solid"):
        """A surface from f(u, v), both 0..1."""
        u = np.linspace(0, 1, nu, endpoint=not closed_u); v = np.linspace(0, 1, nv); U, W = np.meshgrid(u, v)
        V = f(U.ravel(), W.ravel()); F = []
        for j in range(nv - 1):
            for i in range(nu if closed_u else nu - 1):
                p, q = j * nu + i, j * nu + (i + 1) % nu
                F += [[p, q, q + nu], [p, q + nu, p + nu]]
        F = np.array(F)
        return self.add(V, F[:, ::-1] if flip else F, mat, angle=angle, layer=layer)

    def merged(self, layer):
        ps = [p for p in self.parts if p["layer"] == layer]
        return dict(P=np.concatenate([p["P"] for p in ps]), N=np.concatenate([p["N"] for p in ps]), uv=np.concatenate([p["uv"] for p in ps]),
                    mat=np.concatenate([np.full(len(p["P"]), MATS.index(p["mat"])) for p in ps]))


# colour, roughness, metal, clear coat (the shader keeps the same table, see mountain-lift.js)
MAT = {
    "paint": ("#ece9e6", .38, 0, 1), "black": ("#0b0c0f", .12, 0, 1), "satin": ("#17191e", .48, .3, 0), "rubber": ("#0d0d0f", .85, 0, 0),
    "steel": ("#9aa0a8", .38, .9, 0), "zinc": ("#a9aeb5", .55, .85, 0), "cast": ("#3a3e46", .5, .7, 0), "spring": ("#b63a22", .35, .1, .6),
    "lining": ("#8e8a86", .8, 0, 0), "seat": ("#23365c", .78, 0, 0), "floor": ("#24262b", .8, 0, 0), "lamp": ("#ffd9a8", 1, 0, 0),
    "snow": ("#f1f4f8", .9, 0, 0), "concrete": ("#77787c", .9, 0, 0), "wood": ("#6b4a33", .7, 0, 0), "warmglass": ("#ffb066", .1, 0, 1),
}
MATS = list(MAT)
