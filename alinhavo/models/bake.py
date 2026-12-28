"""Gera web/public/models/<id>.bin a partir dos moldes. Uso: python bake.py moldes.json saida [ids...]"""
import json, os, struct, sys
import numpy as np
import bodies
from sim import *

UNIT = 250.0


def normals(X, T):
    n = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])
    N = np.zeros_like(X)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def drape(g, m, oe, st, sl, be, bl, steps=460, grow=200):
    N = len(m["flat"])
    X = np.c_[m["flat"], np.where(np.arange(N) < m["nf"], 1.0, -1.0)]
    X[m["seam"], 2] = 0
    sl, be, bl, nc = seam_chain(m, st, sl, be, bl)
    kb = np.full(len(be), 0.25); press = 0.0; mv = None; grav = 0.05; box = None
    if "up" in g or "leg" in g:
        f = bodies.upper(g["up"]) if "up" in g else bodies.legs(g["leg"])
        band, mv = bands(g, m["flat"])
        on = band[st].min(1) > 0
        d = m["flat"][st[:, 1]] - m["flat"][st[:, 0]]
        sl = np.where(on, sl * elastic(g, d, m["flat"][st].mean(1)), sl)
        kb = np.where(band[be].min(1) > 0, 0.5, 0.25)
    elif g["id"] == "tote":
        f = lambda X, Y, Z: (np.sqrt(np.maximum(np.abs(X - 500) - 170, 0) ** 2 + (np.maximum(np.abs(Y - 690) - 170, 0)) ** 2 + (Z * 1.5) ** 2) - 58)
        press = 0.25
    elif g["id"] == "sock":
        f, grav = bodies.sock, 0.02
    else:
        f, press, grav = bodies.none, 1.6, 0.0
    kb[-nc:] = 0.8
    B = Body(f)
    a3 = X[m["T"]]
    if np.cross(a3[:, 1] - a3[:, 0], a3[:, 2] - a3[:, 0])[m["side"] == 0, 2].sum() < 0: press = -press
    w = np.ones(N)
    if g["id"] == "tote": w[(m["flat"][:, 1] < 372)] = 0
    a = (st, sl, be, bl, m["T"], B.sdf, B.o, B.r)
    if g["id"] == "tote": X[w == 0, 2] = np.where(np.arange(N)[w == 0] < m["nf"], 1, -1) * 34 * np.sqrt(np.clip(1 - (np.abs(m["flat"][w == 0, 0] - 500) / 250) ** 2, 0, 1))
    fr = 0.12 if (g.get("up") or {}).get("tank") else 0.06
    i0 = 0
    if mv is not None or "up" in g:
        # enquanto o manequim enche, a peça mantém-se simétrica: senão escorrega para um dos lados
        F = m["flat"]; sd = np.where(np.arange(N) < m["nf"], 0, 5000)
        dd, mi = cKDTree(np.c_[F, sd]).query(np.c_[1000 - F[:, 0], F[:, 1], sd])
        ok = (dd < 2.5) & (mi[mi] == np.arange(N))
        end = steps - 60 if fr > 0.1 else grow
        while i0 < end:
            X = run(X, w, *a, i0 + 20, grow, grav, kb, press, fr, 0.97, 12, 3.0, i0)
            M = X[mi] * [-1, 1, 1] + [1000, 0, 0]
            X[ok] = (X[ok] + M[ok]) / 2
            i0 += 20
    X = run(X, w, *a, steps, grow, grav, kb, press, fr, 0.97, 12, 3.0, i0)
    if mv is not None:
        w = np.where(band > 0, 0.0, 1.0)
        for _ in range(70):
            X += mv / 70
            X = run(X, w, *a, 3, 0, 0.05, kb, 0.0, 0.06, 0.97, 12, 3.0)
        X = run(X, w, *a, 140, 0, 0.05, kb, 0.0, 0.06, 0.96, 12, 3.0)
    if (g.get("up") or {}).get("hood"):
        top = np.clip((190 - m["flat"][:, 1]) / 40, 0, 1)
        return relax(relax(X, m, m["T"], B), m, m["T"], B, n=70, extra=top)
    X = relax(X, m, m["T"], B)
    p = g.get("up")
    if p and p["sl"] > 300: X = relax(X, m, m["T"], B, n=40)
    if p and not p.get("vee"):
        for l in loops(m["edges"]): X[l] = ndimage.gaussian_filter1d(X[l], 3.5 if p.get("tank") else 1.8, axis=0, mode="wrap")
        X = relax(X, m, m["T"], B, n=6)
    return X


def revolve(g, m, outer):
    """Chapéus: o molde enrola-se em volta da cabeça."""
    F = m["flat"].copy()
    b = shape(g["front"])
    x0, y0, x1, y1 = b.bounds
    ys = np.linspace(y0, y1, 400)
    from shapely.geometry import LineString
    half = np.array([b.intersection(LineString([(0, y), (1000, y)])).bounds[2] - 500 if y0 < y < y1 - 1 else 0 for y in ys])
    k = np.argmax(half)
    if g["id"] != "bucket": half[k:] = half[k]
    W = lambda y: np.maximum(np.interp(y, ys, half), 1)
    th = np.clip((F[:, 0] - 500) / W(F[:, 1]), -1, 1) * np.pi / 2
    if g["id"] == "bucket":
        c = 1 - ((F[:, 0] - 500) / 310) ** 2
        v = np.clip((F[:, 1] - (290 - 14 * c)) / ((690 + 40 * c) - (290 - 14 * c)), 0, 1)
        hw = lambda q: np.interp(q, [0, 0.575, 1], [160, 200, 310])
        for _ in range(3): th = np.clip((F[:, 0] - 500) / hw(v), -1, 1) * np.pi / 2
        R = np.interp(v, [0, 0.03, 0.575, 1], [104, 107, 128, 206])
        H_, dz = 290 + np.interp(v, [0, 0.03, 0.575, 1], [-3, 0, 142, 236]), 1.12
    else:
        cap = g["id"] == "cap"
        a, h = (160, 196) if cap else (146, 152)
        if cap:
            # uma volta completa em elipse; a margem de baixo do molde é a borda do boné
            edge = 640 + 30 * (1 - ((F[:, 0] - 500) / 250) ** 2)
            v = np.clip((F[:, 1] - y0) / (edge - y0), 0, 1)
            R = a * np.sin(v * np.pi / 2) ** 0.8
            H_ = y0 + h * (1 - np.cos(v * np.pi / 2) ** 1.05)
            dz = 1.14
        else:
            q = np.linspace(0, np.pi / 2, 200)
            arc = np.r_[0, np.cumsum(np.hypot(np.diff(a * np.sin(q)), np.diff(h * (1 - np.cos(q)))))]
            s = F[:, 1] - y0
            t = np.interp(s, arc, q)
            R = a * np.sin(t) * (1 + 0.012 * np.sin(F[:, 1] / 21 + 2 * np.sin(th * 2)) * (t > 0.5))
            H_ = y0 + h * (1 - np.cos(t)) + 0.72 * np.maximum(s - arc[-1], 0) - 16 * np.cos(th) ** 2 * np.clip(R / a, 0, 1) ** 2
            fold = 566 + 19 * (1 - ((F[:, 0] - 500) / 260) ** 2)
            R = R + 9 * np.clip((F[:, 1] - fold) / 5, 0, 1)
            dz = 1.1
    sg = np.where(np.arange(len(F)) < m["nf"], 1, -1)
    return np.c_[500 + R * np.sin(th), H_, sg * R * np.cos(th) * dz]


class Surface:
    """Leva um ponto do molde para o tecido já vestido."""
    def __init__(self, m, X, N, side):
        self.T = m["T"][m["side"] == side]
        self.uv = (m["flat"] if side == 0 else m["back_flat"])[self.T]
        self.X, self.N = X, N
        self.tree = cKDTree(self.uv.mean(1))

    def __call__(self, P, lift=0.0):
        P = np.atleast_2d(np.asarray(P, float))
        _, c = self.tree.query(P, k=16)
        a = self.uv[c]
        v0, v1, v2 = a[:, :, 1] - a[:, :, 0], a[:, :, 2] - a[:, :, 0], P[:, None] - a[:, :, 0]
        den = v0[..., 0] * v1[..., 1] - v1[..., 0] * v0[..., 1]
        b = (v2[..., 0] * v1[..., 1] - v1[..., 0] * v2[..., 1]) / den
        d = (v0[..., 0] * v2[..., 1] - v2[..., 0] * v0[..., 1]) / den
        w = np.stack([1 - b - d, b, d], -1)
        k = np.argmax(w.min(-1), 1)
        i = np.arange(len(P))
        w = np.clip(w[i, k], 0, 1); w /= w.sum(1, keepdims=True)
        t = self.T[c[i, k]]
        n = (self.N[t] * w[..., None]).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        return (self.X[t] * w[..., None]).sum(1) + n * np.reshape(lift, (-1, 1)), n


def loops(e):
    nb = {}
    for a, b in e: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    out, seen = [], set()
    for s in nb:
        if s in seen: continue
        L, p, c = [s], None, s
        while True:
            n = [q for q in nb[c] if q != p]
            if not n or n[0] == s: break
            p, c = c, n[0]
            if c in L: break
            L.append(c)
        seen |= set(L); out.append(np.array(L))
    return out


def tube_mesh(P, r, k=10, cap=True):
    P = np.asarray(P, float)
    t = np.linspace(0, 1, len(P))
    from scipy.interpolate import CubicSpline
    Q = CubicSpline(t, P)(np.linspace(0, 1, max(8, len(P) * 7)))
    d = np.gradient(Q, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    u = np.cross(d, [0.13, 0.2, 1.0]); u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(d, u)
    a = np.arange(k) * 2 * np.pi / k
    rr = np.full(len(Q), float(r))
    if cap: rr[0] = rr[-1] = r * 0.55
    V = (Q[:, None] + rr[:, None, None] * (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None])).reshape(-1, 3)
    n = len(Q); T = []
    for i in range(n - 1):
        for j in range(k):
            p, q = i * k + j, i * k + (j + 1) % k
            T += [(p, q, p + k), (q, q + k, p + k)]
    c0, c1 = len(V), len(V) + 1
    V = np.vstack([V, Q[0], Q[-1]])
    for j in range(k): T += [(c0, (j + 1) % k, j), (c1, (n - 1) * k + j, (n - 1) * k + (j + 1) % k)]
    return V, np.array(T)


def grid_mesh(R, close=False):
    """R: (linhas, colunas, 3). Uma folha com verso, para golas e palas."""
    a, b = R.shape[:2]
    i, j = np.meshgrid(np.arange(a - 1), np.arange(b if close else b - 1), indexing="ij")
    p, q = i * b + j, i * b + (j + 1) % b
    return R.reshape(-1, 3), np.vstack([np.c_[p.ravel(), q.ravel(), (p + b).ravel()], np.c_[q.ravel(), (q + b).ravel(), (p + b).ravel()]])


def solid(V, T, t):
    N = normals(V, T)
    n = len(V)
    E = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1)
    u, c = np.unique(E, axis=0, return_counts=True)
    dirs = {(a, b) for x in T for a, b in ((x[0], x[1]), (x[1], x[2]), (x[2], x[0]))}
    R = [((a, b) if (a, b) in dirs else (b, a)) for a, b in u[c == 1]]
    S = [f for a, b in R for f in ((b, a, a + n), (b, a + n, b + n))]
    return np.vstack([V, V - N * t]), np.vstack([T, T[:, ::-1] + n, np.array(S)])


def collar(X, N, loop, kind):
    """Gola em volta do decote já vestido."""
    P = X[loop]
    c = P.mean(0)
    ang = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2])  # 0 = frente
    o = np.argsort(ang); P, nn, ang = P[o], N[loop][o], ang[o]
    M = 120
    gap = 0.05 if kind != "camp" else 0.02
    t = np.linspace(gap, 2 * np.pi - gap, M)
    A = np.r_[ang - 2 * np.pi, ang, ang + 2 * np.pi]
    s = lambda Q: ndimage.gaussian_filter1d(np.stack([np.interp(t, A, np.tile(Q[:, k], 3)) for k in range(3)], 1), 2.2, axis=0, mode="nearest")
    p, n = s(P), s(nn)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    tg = np.gradient(p, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    into = np.cross(n, tg); into /= np.linalg.norm(into, axis=1, keepdims=True)
    # "into" aponta para dentro da peça, ao longo do tecido
    ref = p + into * 10
    if np.mean(np.linalg.norm(ref - c, axis=1) - np.linalg.norm(p - c, axis=1)) < 0: into = -into
    rad = p - c; rad[:, 1] = 0; rad /= np.linalg.norm(rad, axis=1, keepdims=True)
    up = np.array([0, -1.0, 0])
    front = np.clip(1 - np.minimum(t, 2 * np.pi - t) / 0.9, 0, 1)[:, None]  # 1 no centro da frente
    if kind == "rib":
        rows = [p + into * 6 + n * 1.5, p + n * 1.5, p + up * 17 - rad * 3, p + up * 34 - rad * 8]
    elif kind == "funnel":
        rows = [p + into * 6 + n * 1.5, p + n * 1.5, p + up * 30 - rad * 4, p + up * 62 - rad * 10]
    elif kind == "polo":
        f = 46 + 26 * front
        rows = [p + into * 3 + n, p + up * 14 - rad * 3, p + up * 28 - rad * 3, p + up * 29 + rad * 4, p + up * 14 + rad * 11 + n * 5, p + into * f * 0.5 + n * 11, p + into * f + n * 6 + tg * np.sign(np.pi - t)[:, None] * front * 12]
    else:  # camp
        f = (46 + 30 * front) * np.clip(np.minimum(t, 2 * np.pi - t)[:, None] / 0.26, 0.25, 1)
        hi = 1 - front
        rows = [p + into * 3 + n, p + up * 8 * hi, p + up * 20 * hi + n * 2, p + up * 18 * hi + n * 8, p + into * f * 0.5 + n * 10, p + into * f + n * 5]
    R = np.stack(rows)
    from scipy.interpolate import CubicSpline
    q = np.r_[0, np.cumsum([np.linalg.norm(b - a, axis=1).mean() for a, b in zip(rows, rows[1:])])]
    from scipy.interpolate import PchipInterpolator
    R = PchipInterpolator(q, R)(np.linspace(0, q[-1], 18))
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    V, T = grid_mesh(R)
    uv = np.stack(np.meshgrid(np.linspace(0, q[-1], 18), L, indexing="ij")[::-1], -1).reshape(-1, 2)
    if (normals(V, T).reshape(18, M, 3)[-3] * rad).sum(1).mean() < 0: T = T[:, ::-1]
    V, T = solid(V, T, 3.2)
    return V, T, np.vstack([uv, uv]) / 200


def button(p, n, r=8.5, h=4):
    n = n / np.linalg.norm(n); u = np.cross(n, [0, 1, 0.1]); u /= np.linalg.norm(u); v = np.cross(n, u)
    a = np.arange(24) * np.pi / 12
    prof = [(r * 0.99, -1), (r, h * 0.6), (r * 0.9, h), (r * 0.72, h), (r * 0.62, h * 0.7), (0.01, h * 0.66)]
    R = np.array([[p + n * z + (u * np.cos(b) + v * np.sin(b)) * q for b in a] for q, z in prof])
    return grid_mesh(R, True)


def orient(V, T):
    """Vira os triângulos de um sólido fechado para fora."""
    a = V[T] - V.mean(0)
    return T if np.einsum("ij,ij->i", a[:, 0], np.cross(a[:, 1], a[:, 2])).sum() > 0 else T[:, ::-1]


def patch(S, d, t, back=False):
    """Bolso aplicado: uma segunda camada de pano, ligeiramente levantada."""
    out = []
    from shapely import affinity, points
    for sub in d.replace("Z", "Z|").split("|"):
        if not sub.strip(): continue
        g = poly(sub, 7)
        if g.area < 400: continue
        if back: g = affinity.scale(g, -1, 1, origin=(500, 0))
        i = g.buffer(-1.6)
        V, T, nb = mesh2d(i, 7)
        e = np.array([g.exterior.distance(q) for q in points(V)])
        ring = np.array([(q.x, q.y) for q in (g.exterior.interpolate(g.exterior.project(q)) for q in points(V[:nb]))])
        top, _ = S(V, t * (0.7 + 0.3 * np.clip(e / 14, 0, 1)))
        low, _ = S(ring, -0.6)
        E = [(a, (a + 1) % nb) for a in range(nb)]
        n = len(V)
        K = [f for a, b in E for f in ((a, b, n + a), (b, n + b, n + a))]
        out.append((np.vstack([top, low]), np.vstack([T, K]), np.vstack([V, ring]), n))
    return out


def lip(X, N, T, oe, side_of, t):
    """Dobra a margem para dentro: dá espessura ao pano nas bainhas, no decote e nos punhos."""
    n = len(X)
    w = np.zeros(n, bool); w[np.unique(oe)] = True
    for _ in range(4):
        f = w[T].any(1); w[np.unique(T[f])] = True
    f = w[T].all(1)
    inner = T[f][:, ::-1]
    dirs = {}
    for k, x in enumerate(T):
        for a, b in ((x[0], x[1]), (x[1], x[2]), (x[2], x[0])): dirs[(a, b)] = k
    u = np.zeros_like(X); cnt = np.zeros(n)
    rim, rs = [], []
    for a, b in oe:
        if (a, b) not in dirs: a, b = b, a
        k = dirs[(a, b)]; c = [q for q in T[k] if q not in (a, b)][0]
        e = X[b] - X[a]; o = X[a] - X[c]; o = o - e * (o @ e) / (e @ e); o /= np.linalg.norm(o) + 1e-9
        u[a] += o; u[b] += o
        rim.append((a, b)); rs.append(k)
    u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
    mid = X + u * t * 0.45 - N * t * 0.5
    ins = X - N * t
    F = [q for a, b in rim for q in ((b, a, a + n), (b, a + n, b + n), (b + n, a + n, a + 2 * n), (b + n, a + 2 * n, b + 2 * n))]
    return np.vstack([X, mid, ins]), np.vstack([T, F, inner + 2 * n]), np.r_[side_of, np.repeat(rs, 4) * 0 + side_of[np.repeat(rs, 4)], side_of[f]]


def occlusion(V, N, VV, TT, rays=72):
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    R = RayMeshIntersector(trimesh.Trimesh(VV, TT, process=False))
    i = np.arange(rays) + 0.5
    z = np.sqrt(1 - i / rays); ph = i * 2.399963
    L = np.c_[np.sqrt(1 - z * z) * np.cos(ph), np.sqrt(1 - z * z) * np.sin(ph), z]
    a = np.where(np.abs(N[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    u = np.cross(a, N); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); v = np.cross(N, u)
    D = u[:, None] * L[None, :, :1] + v[:, None] * L[None, :, 1:2] + N[:, None] * L[None, :, 2:]
    O = np.repeat(V + N * 2.0, rays, 0); D = D.reshape(-1, 3)
    hit = np.zeros(len(O), bool)
    for s in range(0, len(O), 2_000_000):
        loc, ri, _ = R.intersects_location(O[s:s + 2_000_000], D[s:s + 2_000_000], multiple_hits=False)
        near = np.linalg.norm(loc - O[s:s + 2_000_000][ri], axis=1) < 260
        hit[s + ri[near]] = True
    return 1 - hit.reshape(-1, rays).mean(1)


def bake(g, out):
    outer = unary_union([poly(d) for d in g["body"]])
    m = sew(shape(g["front"]), shape(g["back"]), outer)
    up = g.get("up") or {}
    st, sl, be, bl, oe = constraints(m, hood_warp if up.get("hood") else None)
    m["open"], m["edges"] = np.unique(oe), oe
    hat = g["cat"] == "hats"
    X = revolve(g, m, outer) if hat else drape(g, m, oe, st, sl, be, bl)
    T, side = m["T"], m["side"]
    X = X * [1, 1, 1]
    # profundidade para a frente = z+; o molde tem y para baixo, por isso o sentido inverte-se
    n = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]])
    if n[side == 0, 2].sum() < 0: T = T[:, ::-1]
    m["T"] = T
    N = normals(X, T)
    heavy = g["cat"] in ("hoodies", "sweats", "jackets", "pants", "hats")
    V, F, fs = lip(X, N, T, oe, side, 5.5 if heavy else 3.6)
    k = 3
    uvf, uvb = np.tile(m["flat"], (k, 1)), np.tile(m["back_flat"], (k, 1))
    parts = {0: [(V, F[fs == 0], uvf)], 1: [(V, F[fs == 1], uvb)]}
    NV = normals(V, F)
    S = [Surface(m, X, N, 0), Surface(m, X, N, 1)]
    extra = []
    add = lambda VT, tone, uv=None: extra.append((VT[0], VT[1], tone, uv))
    has3d = {"polo": "polo", "camp": "camp", "bomber": "rib", "varsity": "rib", "sweat-quarter": "funnel"}.get(g["id"])
    patches = []
    for s, key in ((0, "seamsFront"), (1, "seamsBack")):
        for q in g[key]:
            if q.get("kind") == "patch" and not q.get("flat"):
                t = 11 if g["id"] == "cargo" and s == 0 else 5.5 if heavy else 3
                patches += [(s, *p) for p in patch(S[s], q["d"], t, s == 1)]
    if has3d:
        L = min(loops(oe), key=lambda l: X[l][:, 1].mean())
        V2, T2, uv2 = collar(X, N, L, has3d)
        extra.append((V2, T2, "rib" if has3d in ("rib", "funnel") else "base", uv2))
    at = lambda x, y, l: S[0]([[x, y]], l)[0][0]
    for e in g["extras"]:
        if e == "drawstring":
            for d in (-1, 1):
                P = [at(500 + d * (24 + i * 5 + (i % 2) * 2), 250 + i * 21, [1, 5, 5, 5, 5, 5, 5][i]) for i in range(7)]
                add(tube_mesh(P, 4.1), "trim")
                add(tube_mesh([P[-1], P[-1] + [0, 9, 1], P[-1] + [0, 18, 1]], 5.1), "metal")
                add(button(*[v[0] for v in S[0]([[500 + d * 24, 249]], 0)], 7, 2), "metal")
        if e == "waistcord":
            for d in (-1, 1):
                P = [at(500 + d * x, y, l) for x, y, l in ((9, 124, -2), (12, 136, 6), (20, 165, 7), (30, 205, 6), (27, 245, 6), (34, 282, 6))]
                add(tube_mesh(P, 4.0), "trim")
        if e == "zipper":
            y = {"sweat-quarter": 176, "bomber": 200}.get(g["id"], 256)
            p, n = [v[0] for v in S[0]([[500, y]], 5)]
            add(tube_mesh([p, p + [0, 8, 1], p + [0, 17, 1]], 7), "metal")
            add(tube_mesh([p + [0, 17, 2] , p + [0.5, 30, 3], p + [1, 46, 3]], 3.6), "metal")
        if e == "buttons":
            ys = {"polo": [262, 304, 346], "varsity": [250, 340, 430, 520, 610, 700]}.get(g["id"], [330, 420, 510, 600, 690])
            for y in ys:
                p, n = [v[0] for v in S[0]([[500, y]], 3 if g["id"] == "polo" else 0.5)]
                add(button(p, n, 11 if g["id"] == "varsity" else 7.5), "metal" if g["id"] == "varsity" else "trim")
        if e == "straps":
            for s, z in ((0, 1), (1, -1)):
                pts = np.array([(372, 440), (370, 372), (378, 270), (410, 160), (500, 92), (590, 160), (622, 270), (630, 372), (628, 440)], float)
                zz = np.array([0, 0, 20, 12, 8, 12, 20, 0, 0], float) * z
                C = np.c_[pts, zz]
                for i in (0, 1, 7, 8): C[i] = S[s]([pts[i]], 7)[0][0]
                from scipy.interpolate import CubicSpline
                Q = CubicSpline(np.arange(9), C)(np.linspace(0, 8, 90))
                d = np.gradient(Q[:, :2], axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
                w = np.c_[-d[:, 1], d[:, 0], np.zeros(90)] * 15
                V2, T2 = grid_mesh(np.stack([Q - w, Q - w * 0.4, Q + w * 0.4, Q + w]))
                add(solid(V2, T2, 4), "base")
        if e == "brim":
            u, v = np.meshgrid(np.linspace(-1, 1, 61), np.linspace(0, 1, 24))
            an = u * 1.12
            base = np.stack([500 + 161 * np.sin(an), 330 + 196 - 2 + 0 * u, 160 * 1.14 * np.cos(an)], -1)
            reach = 176 * np.cos(u * np.pi / 2 * 0.985) ** 0.62
            x = base[..., 0] + (base[..., 0] - 500) * 0.10 * v
            z = base[..., 2] + reach * v
            y = base[..., 1] + 10 * v + 34 * v * v * 0.5 + 44 * (np.abs(x - 500) / 165) ** 2.2 * v ** 0.7
            y = y - 14 * (1 - v) * 0
            V2, T2 = grid_mesh(np.stack([x, y, z], -1))
            add(solid(V2, T2[:, ::-1] if normals(V2, T2)[:, 1].mean() > 0 else T2, 5), "base")
            add(button(np.array([500, 331, 0.0]), np.array([0, -1, 0.0]), 11, 7), "base")
            a = np.linspace(-0.62, 0.62, 24)
            ring = lambda yy, rr: np.c_[500 + rr * np.sin(a), np.full(24, yy), -rr * 1.14 * np.cos(a)]
            V2, T2 = grid_mesh(np.stack([ring(502, 159), ring(513, 161), ring(524, 161)]))
            add(solid(V2, T2 if (normals(V2, T2)[:, 2]).mean() < 0 else T2[:, ::-1], 4), "base")
    if g["id"] == "bucket":
        q = np.linspace(0, 2 * np.pi, 72, endpoint=False)
        V2, T2 = grid_mesh(np.stack([np.c_[500 + r * np.sin(q), np.full(72, 290.0 - h), r * 1.12 * np.cos(q)] for r, h in ((104, 0), (101, 5), (84, 8), (42, 10), (0.5, 10))]), True)
        add((V2, T2 if normals(V2, T2)[:, 1].mean() < 0 else T2[:, ::-1]), "base")
    for s, pv, pt, puv, nt in patches:
        if np.einsum("ij,ij->i", np.cross(pv[pt[:, 1]] - pv[pt[:, 0]], pv[pt[:, 2]] - pv[pt[:, 0]]), S[s](puv[pt[:, 0]])[1]).sum() < 0: pt = pt[:, ::-1]
        parts[s].append((pv, pt, puv))
    # --- junta tudo ---
    solids = [(V, F)] + [(p[1], p[2]) for p in patches] + [(a, b) for a, b, _, _ in extra]
    off, VV, TT = 0, [], []
    for a, b in solids: VV.append(a); TT.append(b + off); off += len(a)
    VV, TT = np.vstack(VV), np.vstack(TT)
    res = []
    def emit(name, items):
        P, Q, U, I, off = [], [], [], [], 0
        for a, b, uv, nn in items:
            use = np.unique(b); mp = np.full(len(a), -1); mp[use] = np.arange(len(use))
            P.append(a[use]); Q.append(nn[use]); U.append(uv[use]); I.append(mp[b] + off); off += len(use)
        P, Q, U, I = np.vstack(P), np.vstack(Q), np.vstack(U), np.vstack(I)
        ao = occlusion(P, Q, VV, TT)
        res.append((name, P, Q, U, I, ao))
    emit("front", [(a, b, u / 1000, NV if a is V else normals(a, b)) for a, b, u in parts[0]])
    emit("back", [(a, b, np.c_[1 - u[:, 0] / 1000, u[:, 1] / 1000], NV if a is V else normals(a, b)) for a, b, u in parts[1]])
    for tone in ("base", "rib", "trim", "metal"):
        it = [(a, b, u if u is not None else a[:, :2] / 200, normals(a, b)) for a, b, q, u in extra if q == tone]
        if it: emit(tone, it)
    head, blob = [], b""
    pad = lambda b: b + b"\0" * (-len(b) % 4)
    for name, P, Q, U, I, ao in res:
        assert len(P) < 65536
        P = np.c_[P[:, 0] - 500, 500 - P[:, 1], P[:, 2]] / UNIT
        Q = np.c_[Q[:, 0], -Q[:, 1], Q[:, 2]]
        U = np.c_[U[:, 0], 1 - U[:, 1]] if name in ("front", "back") else U
        I = I[:, ::-1]  # trocar o sinal de y inverte os triângulos
        head.append([name, len(P), I.size])
        blob += pad(np.round(np.clip(P, -4, 4) * 8000).astype("<i2").tobytes()) + pad(np.round(Q * 32767).astype("<i2").tobytes())
        blob += U.astype("<f4").tobytes() if name not in ("front", "back") else np.round(np.nan_to_num(np.clip(U, 0, 1)) * 65535).astype("<u2").tobytes()
        blob += pad(np.round(ao * 255).astype("u1").tobytes()) + pad(I.astype("<u2").tobytes())
    h = pad(json.dumps(head).encode())
    h += b"" if len(h) % 4 == 0 else b""
    os.makedirs(out, exist_ok=True)
    open(f"{out}/{g['id']}.bin", "wb").write(struct.pack("<I", len(h)) + h.replace(b"\0", b" ") + blob)
    print(g["id"], {q[0]: (q[1], q[2] // 3) for q in head}, flush=True)


if __name__ == "__main__":
    G = {g["id"]: g for g in json.load(open(sys.argv[1]))}
    for i in sys.argv[3:] or G: bake(G[i], sys.argv[2])
