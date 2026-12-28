"""Simulação de tecido: molde plano cosido, vestido num manequim e largado à gravidade (XPBD)."""
import numpy as np
from numba import njit
from scipy import ndimage
from scipy.spatial import Delaunay, cKDTree
from shapely import contains_xy
from shapely.geometry import Polygon
from shapely.ops import unary_union
from svgelements import Path, Move, Close

H = 8.0  # espaçamento da malha, em unidades do molde


def poly(d, h=H):
    """Caminho SVG -> polígono amostrado, com os cantos intactos e a mesma amostragem nos dois sentidos."""
    pts = []
    for s in Path(d):
        if isinstance(s, Move):
            continue
        a, b = s.start, s.end
        if abs(a - b) < 1e-6:
            continue
        if isinstance(s, Close) or type(s).__name__ == "Line":
            n = max(1, round(abs(b - a) / h))
            p = [(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n) for i in range(n)]
        else:
            t = np.linspace(0, 1, 201)
            c = np.array([(q.x, q.y) for q in (s.point(v) for v in t)])
            l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
            n = max(1, round(l[-1] / h))
            u = np.linspace(0, l[-1], n + 1)[:-1]
            p = list(zip(np.interp(u, l, c[:, 0]), np.interp(u, l, c[:, 1])))
        pts += p
    return Polygon(pts).buffer(0)


def shape(clip):
    g = unary_union([poly(d) for d in clip["add"]])
    for d in clip.get("cut") or []:
        g = g.difference(poly(d))
    return g if g.geom_type == "Polygon" else max(g.geoms, key=lambda q: q.area)


def mesh2d(g, h=H):
    rings = [np.array(r.coords)[:-1] for r in [g.exterior, *g.interiors]]
    B = []
    for r in rings:  # funde pontos quase coincidentes das uniões
        keep = [r[0]]
        for p in r[1:]:
            if np.hypot(*(p - keep[-1])) > h * 0.25:
                keep.append(p)
        B.append(np.array(keep))
    b = np.vstack(B)
    x0, y0, x1, y1 = g.bounds
    ys = np.arange(y0, y1, h * 0.866)
    P = []
    # grelha triangular simétrica em relação ao eixo x=500
    for j, y in enumerate(ys):
        n = int(500 / h) + 1
        P += [(500 + (i + (j % 2) * 0.5) * h, y) for i in range(-n - 1, n + 1)]
    P = np.array(P)
    P = P[contains_xy(g, P[:, 0], P[:, 1])]
    P = P[cKDTree(b).query(P)[0] > h * 0.62]
    V = np.vstack([b, P])
    T = Delaunay(V).simplices
    c = V[T].mean(1)
    T = T[contains_xy(g, c[:, 0], c[:, 1])]
    a = V[T]
    e, f = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]
    area = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
    T = T[np.abs(area) > 0.02 * h * h]
    area = area[np.abs(area) > 0.02 * h * h]
    T[area < 0] = T[area < 0][:, ::-1]
    return V, T, len(b)


def sew(front, back, outer):
    """Junta frente e costas pelas margens comuns. Devolve malha, coordenadas do molde e fronteira aberta."""
    from shapely import points, distance
    Vf, Tf, nf = mesh2d(front)
    Vb, Tb, nb = mesh2d(back)
    Vb = Vb * [-1, 1] + [1000, 0]  # molde das costas visto do lado da frente
    ring = outer.exterior
    on = lambda V, n: np.array([ring.distance(p) < 1.5 for p in points(V[:n])])
    sf, sb = on(Vf, nf), on(Vb, nb)
    ib = np.where(sb)[0]
    d, j = cKDTree(Vb[ib]).query(Vf[:nf])
    remap = np.arange(len(Vb)) + len(Vf)
    seam = np.zeros(len(Vf) + len(Vb), bool)
    for i in np.where(sf & (d < 3))[0]:
        k = ib[j[i]]
        if remap[k] >= len(Vf):
            remap[k] = i
            seam[i] = True
    T = np.vstack([Tf, remap[Tb]])
    flat = np.vstack([Vf, Vb])
    side = np.r_[np.zeros(len(Tf), int), np.ones(len(Tb), int)]
    used = np.unique(T)
    back_flat = np.full((len(flat), 2), np.nan)
    back_flat[remap] = Vb
    return dict(flat=flat, back_flat=back_flat, T=T, side=side, seam=seam, used=used, nf=len(Vf))


def constraints(m, warp=None):
    """Arestas (esticar) e pares opostos (dobrar), com comprimentos medidos no molde desdobrado."""
    T, side = m["T"], m["side"]
    uv = np.where(side[:, None, None] == 0, m["flat"][T], (warp(m["back_flat"]) if warp else m["back_flat"])[T])
    E = {}
    for t in range(len(T)):
        for k in range(3):
            a, b, c = T[t, k], T[t, (k + 1) % 3], T[t, (k + 2) % 3]
            pa, pb, pc = uv[t, k], uv[t, (k + 1) % 3], uv[t, (k + 2) % 3]
            L = np.hypot(*(pb - pa))
            if a > b:
                a, b, pa, pb = b, a, pb, pa
            u = (pb - pa) / max(L, 1e-9)
            s = (pc - pa) @ u
            h = abs((pc - pa)[0] * u[1] - (pc - pa)[1] * u[0])
            E.setdefault((a, b), []).append((L, c, s, h))
    st, sl, be, bl, open_e = [], [], [], [], []
    for (a, b), v in E.items():
        st.append((a, b)); sl.append(np.mean([q[0] for q in v]))
        if len(v) == 2:
            be.append((v[0][1], v[1][1])); bl.append(np.hypot(v[0][2] - v[1][2], v[0][3] + v[1][3]))
        else:
            open_e.append((a, b))
    return np.array(st), np.array(sl), np.array(be), np.array(bl), np.array(open_e)


def seam_chain(m, st, sl, be, bl, ease=0.965):
    """Costuras: ligeiramente encolhidas e mais rijas, para assentarem sem franzir."""
    s = m["seam"]
    on = s[st].all(1)
    # só arestas que correm ao longo da costura (uma face de cada lado)
    F = [set(), set()]
    for t, k in zip(m["T"], m["side"]):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            F[k].add((min(a, b), max(a, b)))
    on &= np.array([tuple(e) in F[0] and tuple(e) in F[1] for e in st])
    sl = sl.copy(); sl[on] *= ease
    nb = {}
    for (a, b), l in zip(st[on], sl[on]):
        nb.setdefault(a, []).append((b, l)); nb.setdefault(b, []).append((a, l))
    P, L = [], []
    for v in nb.values():
        if len(v) == 2:
            P.append((v[0][0], v[1][0])); L.append(v[0][1] + v[1][1])
    return sl, np.vstack([be, P]), np.r_[bl, np.array(L) * 0.995], len(P)


def relax(X, m, T, B, rings=5, n=14, k=0.5, extra=None):
    """Alisa a zona das costuras sem mexer nas margens abertas."""
    from scipy.sparse import coo_matrix, diags
    N = len(X)
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]
    J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = coo_matrix((np.ones(len(I)), (I, J)), (N, N)).tocsr(); A.data[:] = 1
    D = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1))
    W = m["seam"].astype(float)
    for _ in range(rings): W = np.maximum(W, 0.8 * (D @ A @ W))
    W = np.clip(W * 1.6, 0.12, 1)
    W = np.maximum(W, extra) if extra is not None else W
    W[m["open"]] = 0
    for _ in range(n):
        for l in (k, -k * 0.92): X = X + (l * W)[:, None] * (D @ (A @ X) - X)
    return X


class Body:
    """Manequim como distância com sinal numa grelha: x,y do molde, z profundidade."""
    def __init__(self, inside, box=((-80, 1080), (-60, 1080), (-260, 260)), r=5.0):
        self.r = r
        self.o = np.array([b[0] for b in box], float)
        ax = [np.arange(b[0], b[1] + r, r) for b in box]
        X, Y, Z = np.meshgrid(*ax, indexing="ij")
        f = inside(X, Y, Z)  # campo implícito, <0 dentro
        ins = f < 0
        d = ndimage.distance_transform_edt(~ins) - ndimage.distance_transform_edt(ins)
        # perto da superfície usa-se o campo contínuo: a grelha deixaria anéis marcados no pano
        G = np.sqrt(sum(q * q for q in np.gradient(f, r)))
        near = np.clip(f / np.maximum(G, 0.2), -20, 20)
        k = np.clip((np.abs(d * r) - 8) / 8, 0, 1)
        self.sdf = ndimage.gaussian_filter((near * (1 - k) + d * r * k).astype(np.float32), 1.8)


@njit(cache=True, fastmath=True)
def _tri(S, o, r, x, y, z, g):
    fx, fy, fz = (x - o[0]) / r, (y - o[1]) / r, (z - o[2]) / r
    i, j, k = int(np.floor(fx)), int(np.floor(fy)), int(np.floor(fz))
    if i < 0 or j < 0 or k < 0 or i >= S.shape[0] - 1 or j >= S.shape[1] - 1 or k >= S.shape[2] - 1:
        g[0] = g[1] = g[2] = 0
        return 1e3
    a, b, c = fx - i, fy - j, fz - k
    c000, c100, c010, c110 = S[i, j, k], S[i + 1, j, k], S[i, j + 1, k], S[i + 1, j + 1, k]
    c001, c101, c011, c111 = S[i, j, k + 1], S[i + 1, j, k + 1], S[i, j + 1, k + 1], S[i + 1, j + 1, k + 1]
    g[0] = (((c100 - c000) * (1 - b) + (c110 - c010) * b) * (1 - c) + ((c101 - c001) * (1 - b) + (c111 - c011) * b) * c) / r
    g[1] = (((c010 - c000) * (1 - a) + (c110 - c100) * a) * (1 - c) + ((c011 - c001) * (1 - a) + (c111 - c101) * a) * c) / r
    g[2] = (((c001 - c000) * (1 - a) + (c101 - c100) * a) * (1 - b) + ((c011 - c010) * (1 - a) + (c111 - c110) * a) * b) / r
    return ((c000 * (1 - a) + c100 * a) * (1 - b) + (c010 * (1 - a) + c110 * a) * b) * (1 - c) + ((c001 * (1 - a) + c101 * a) * (1 - b) + (c011 * (1 - a) + c111 * a) * b) * c


@njit(cache=True, fastmath=True)
def run(X, w, st, sl, be, bl, T, S, o, r, steps, grow, grav, kbend, press, fric, damp, iters, hi, i0=0):
    n = len(X)
    P = X.copy(); V = np.zeros_like(X); g = np.zeros(3)
    for it in range(i0, steps):
        s = min(1.0, 0.04 + 0.96 * it / grow) if grow > 0 else 1.0
        dmp = damp if it > grow else 0.80
        q = min(1.0, it / max(1, grow))
        if press != 0:
            for t in range(len(T)):
                a, b, c = T[t]
                e1 = X[b] - X[a]; e2 = X[c] - X[a]
                N = np.cross(e1, e2) * press / 6.0 * 0.02
                V[a] += N; V[b] += N; V[c] += N
        for i in range(n):
            if w[i] == 0:
                V[i, :] = 0; P[i, :] = X[i, :]
                continue
            V[i, 1] += grav * q
            for k in range(3):
                V[i, k] *= dmp
                P[i, k] = X[i, k] + V[i, k]
        for _ in range(iters):
            for e in range(len(st)):
                a, b = st[e]
                dx, dy, dz = P[a, 0] - P[b, 0], P[a, 1] - P[b, 1], P[a, 2] - P[b, 2]
                l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                W = w[a] + w[b]
                if W == 0: continue
                f = (l - sl[e]) / l / W * (0.9 if l > sl[e] else 0.55)
                P[a, 0] -= dx * f * w[a]; P[a, 1] -= dy * f * w[a]; P[a, 2] -= dz * f * w[a]
                P[b, 0] += dx * f * w[b]; P[b, 1] += dy * f * w[b]; P[b, 2] += dz * f * w[b]
            for e in range(len(be)):
                a, b = be[e]
                dx, dy, dz = P[a, 0] - P[b, 0], P[a, 1] - P[b, 1], P[a, 2] - P[b, 2]
                l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                W = w[a] + w[b]
                if W == 0 : continue
                f = (l - bl[e]) / l / W * kbend[e]
                P[a, 0] -= dx * f * w[a]; P[a, 1] -= dy * f * w[a]; P[a, 2] -= dz * f * w[a]
                P[b, 0] += dx * f * w[b]; P[b, 1] += dy * f * w[b]; P[b, 2] += dz * f * w[b]
            for i in range(n):
                if w[i] == 0: continue
                d = _tri(S, o, r, P[i, 0], P[i, 1], P[i, 2] / s, g)
                if d < hi:
                    g[2] /= s
                    L = np.sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) + 1e-6
                    m = min((hi - d) / L, 6.0)
                    for k in range(3): P[i, k] += g[k] / L * m
                    # atrito: trava o deslize ao longo do corpo
                    for k in range(3): P[i, k] -= (P[i, k] - X[i, k] - g[k] / L * ((P[i, 0] - X[i, 0]) * g[0] + (P[i, 1] - X[i, 1]) * g[1] + (P[i, 2] - X[i, 2]) * g[2]) / L) * fric * q
        for i in range(n):
            for k in range(3):
                v = P[i, k] - X[i, k]
                V[i, k] = max(-8.0, min(8.0, v)); X[i, k] = P[i, k]
    return X


def hood_warp(V):
    """O capuz tem mais pano atrás do que à frente: precisa de dar a volta à cabeça."""
    k = np.clip((214 - V[:, 1]) / 60, 0, 1)
    return np.c_[500 + (V[:, 0] - 500) * (1 + 0.18 * k), np.where(V[:, 1] < 214, 214 - (214 - V[:, 1]) * 1.55, V[:, 1])]


def _sleeve(p, V):
    """Distância ao longo da manga até ao punho, para pontos do lado da manga."""
    A = np.radians(p["ang"]); C, N = np.cos(A), np.sin(A)
    sy = 150 + (22 if p.get("tank") else 48)
    x = np.abs(V[:, 0] - 500)
    return (p["sh"] + p["sl"] * C - x) * C + (sy + p["sl"] * N - V[:, 1]) * N, np.array([C, N])


def _on_sleeve(p, V):
    A = np.radians(p["ang"])
    sy = 150 + (22 if p.get("tank") else 48)
    q = (p["sh"] - np.abs(V[:, 0] - 500)) * np.sin(A) + (V[:, 1] - sy) * np.cos(A)
    return q < p["cuff"] + 12


def bands(g, V):
    """Zonas de elástico (punhos, cós, bainha) e quanto sobem para o tecido fazer balão."""
    b, mv = np.zeros(len(V)), np.zeros((len(V), 3))
    sgn = np.sign(V[:, 0] - 500)
    if "up" in g and g["up"].get("ribbed"):
        p = g["up"]
        d, a = _sleeve(p, V)
        cuff = (d < 46) & _on_sleeve(p, V)
        hem = (V[:, 1] > p["len"] - 50) & ~cuff
        b[cuff | hem] = 1
        mv[cuff] = np.c_[-sgn[cuff] * a[0], np.full(cuff.sum(), -a[1]), np.zeros(cuff.sum())] * 26
        mv[hem, 1] = -17
        return b, mv
    if "leg" in g:
        q = g["leg"]
        b[V[:, 1] < 150] = 1
        if q.get("gather"):
            c = V[:, 1] > q["len"] - 46
            b[c] = 1
            mv[c, 1] = -34
        return b, mv
    return b, None


def elastic(g, d, mid):
    """Encolhe as bandas à volta do corpo, não na altura."""
    if "up" in g:
        p = g["up"]
        A = np.radians(p["ang"])
        on = _on_sleeve(p, mid)
        across = np.where(on, np.abs(-d[:, 0] * np.sign(mid[:, 0] - 500) * np.sin(A) + d[:, 1] * np.cos(A)), np.abs(d[:, 0]))
        k = np.where(on, 0.58, 0.90)
    else:
        across, k = np.abs(d[:, 0]), np.where(mid[:, 1] < 200, 0.84, 0.74)
    c = across / np.maximum(np.hypot(*d.T), 1e-6)
    return 1 - (1 - k) * c * c
