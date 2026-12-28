"""Converte os modelos CC0 do Mint (mint.gg/free-3d-models) para o formato da app.

    python convert.py <pasta com os .glb> [ids...]

Para cada peça escreve em web/public/models:
  <id>.bin     malha em três partes: frente e costas (onde se estampa) e resto (interior, por exemplo)
  <id>.webp    onde é tecido, a luminosidade relativa a 0.7; no resto, a cor original
  <id>-n.webp  relevo em R e G; em B, 255 onde é tecido e muda de cor
"""
import io, json, struct, sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "web/public/models"
SPEC = json.loads((HERE / "catalog.json").read_text())
SIZE = 1024


def read(path):
    b = path.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    j, blob = json.loads(b[20:20 + n]), b[28 + n:]

    def acc(i):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]
        dt = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        w = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        if v.get("byteStride", 0) not in (0, w * int(dt[-1])): raise ValueError("stride")
        return np.frombuffer(blob, dt, a["count"] * w, o).reshape(-1, w)

    def img(i):
        v = j["bufferViews"][j["images"][j["textures"][i]["source"]]["bufferView"]]
        o = v.get("byteOffset", 0)
        return Image.open(io.BytesIO(blob[o:o + v["byteLength"]])).convert("RGB")

    p = j["meshes"][0]["primitives"][0]; at = p["attributes"]; m = j["materials"][p["material"]]
    return (acc(at["POSITION"]).astype(float), acc(at["NORMAL"]).astype(float), acc(at["TEXCOORD_0"]).astype(float),
            acc(p["indices"]).reshape(-1, 3).astype(int), img(m["pbrMetallicRoughness"]["baseColorTexture"]["index"]), img(m["normalTexture"]["index"]))


lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def lab(c):
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]) / np.array([[0.9505], [1], [1.089]])
    x = lin(c) @ m.T
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def parts(P, F, N):
    """Frente, costas ou interior, para cada triângulo."""
    tm = trimesh.Trimesh(P, F, process=False)
    ray = trimesh.ray.ray_pyembree.RayMeshIntersector(tm)
    c = P[F].mean(1); nz = N[F].mean(1)[:, 2]; fn = tm.face_normals[:, 2]
    side = np.where(nz * 0.5 + fn * 0.5 >= 0, 1.0, -1.0)
    w = trimesh.Trimesh(*weld(P, F), process=False).face_adjacency
    # o limite entre frente e costas fica limpo: cada triângulo segue os vizinhos
    for _ in range(12):
        s = side * 1.2 + np.clip(nz * 3, -1.5, 1.5)
        np.add.at(s, w[:, 0], side[w[:, 1]]); np.add.at(s, w[:, 1], side[w[:, 0]])
        side = np.where(s >= 0, 1.0, -1.0)
    d = np.zeros_like(c); d[:, 2] = side
    loc, idx, _ = ray.intersects_location(c + d * 0.004, d, multiple_hits=True)
    far = np.zeros(len(F)); np.maximum.at(far, idx, np.abs(loc[:, 2] - c[idx, 2]))
    hid = (far > 0.09).astype(float)
    for _ in range(4):
        s = hid * 2 - 1
        t = s * 1.1
        np.add.at(t, w[:, 0], s[w[:, 1]]); np.add.at(t, w[:, 1], s[w[:, 0]])
        hid = (t > 0).astype(float)
    return np.where(hid > 0, 2, np.where(side > 0, 0, 1))


def weld(P, F):
    _, i, inv = np.unique(np.round(P, 4), axis=0, return_index=True, return_inverse=True)
    return P[i], inv.reshape(-1)[F]


def convert(job):
    src, gid = job; o = SPEC[gid]
    P, N, T, F, col, nor = read(Path(src) / f"{o['src']}.glb")
    if o.get("turn"):
        k = np.array([-1, 1, -1]); P, N = P * k, N * k
    P = P * [1, o.get("squash", 1), 1]
    P -= (P.min(0) + P.max(0)) / 2
    C = np.asarray(col, float) / 255
    H, W = C.shape[:2]
    # só contam os pixels usados pela malha
    px = lambda uv: (np.clip((uv[:, 1] * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1))
    fc = C[px(T[F].mean(1))]
    if o.get("stub"):
        # manequim que ficou a ver-se dentro da gola
        c = P[F].mean(1); L = lab(fc); top = c[:, 1] > P[:, 1].max() * 0.62; mid = np.hypot(c[:, 0], c[:, 2]) < 0.34
        gone = top & mid & (L[:, 0] > 62) & (np.hypot(L[:, 1], L[:, 2]) < 14)
        if o["stub"] == "neck":
            # pescoço da mesma cor que a gola: inunda-se a partir do topo e para-se na dobra côncava onde toca na gola
            tm = trimesh.Trimesh(*weld(P, F), process=False); w = tm.face_adjacency
            deep = ~tm.face_adjacency_convex & (tm.face_adjacency_angles > o.get("crease", 0.5))
            low = c[:, 1] < P[:, 1].max() * 0.6; w = w[~deep & ~low[w].any(1)]
            gone = c[:, 1] > P[:, 1].max() - 0.03
            while True:
                n = gone.sum(); hit = gone[w].any(1); gone[w[hit].ravel()] = True
                if gone.sum() == n: break
            print(o["src"], "pescoço:", n, "triângulos")
        gone = clean(P, F, gone)
        F, fc = F[~gone], fc[~gone]
        used = np.unique(F); P -= (P[used].min(0) + P[used].max(0)) / 2
    area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)

    A = lab(C); fl = lab(fc)
    # tecido: a cor que cobre mais área
    q = np.round(fl / [12, 8, 8]).astype(int); key, inv = np.unique(q, axis=0, return_inverse=True)
    best = np.bincount(inv.reshape(-1), area).argmax(); near = np.abs(fl - key[best] * [12, 8, 8]).max(1) < 14
    ref = np.array([np.average(fl[near, i], weights=area[near]) for i in range(3)])
    # sombras escurecem mas mantêm o tom; por isso a cor compara-se à mesma luminosidade
    chroma = np.hypot(ref[1], ref[2]); rel = np.clip(A[..., 0:1] / max(ref[0], 8), 0.3, 1.5)
    dc = np.hypot(*(A[..., 1:] - ref[1:] * rel).transpose(2, 0, 1)); dl = np.abs(A[..., 0] - ref[0])
    # mesmo tom, mais claro ou mais escuro: ainda é o tecido
    if chroma > 30:
        c = np.hypot(A[..., 1], A[..., 2]); hue = (A[..., 1] * ref[1] + A[..., 2] * ref[2]) / np.maximum(c * chroma, 1e-6)
        dc = np.where((c > chroma * 0.22) & (hue > 0.9), 0, dc); dl = np.where((c > chroma * 0.22) & (hue > 0.9), 0, dl)
    lo, hi = o.get("keep", [16, 26])
    dist = np.hypot(dc * (1 if chroma > 12 else 0.9), np.maximum(0, dl - 22) * (0.9 if ref[0] < 60 else 0.6))
    mask = np.ones((H, W)) if o.get("all") else 1 - step(lo, hi, ndimage.gaussian_filter(dist, 1.2))

    lum = lin(C) @ [0.2126, 0.7152, 0.0722]
    r = float(np.average((lin(fc) @ [0.2126, 0.7152, 0.0722])[near], weights=area[near]))
    # tecidos escuros têm contraste exagerado em termos relativos
    g = np.clip((lum + 0.02) / (r + 0.02), 0.05, 4) ** (0.55 if ref[0] < 45 else 0.8)
    grey = srgb(0.7 * np.clip(g, 0.35, 1.38))[..., None]
    # brancos e pretos que ficam: sem a dominante azulada da textura
    c = np.hypot(A[..., 1], A[..., 2])[..., None]; n = np.repeat(srgb(lum)[..., None], 3, -1)
    C = C + (n - C) * (1 - step(10, 20, c))
    D = C * (1 - mask[..., None]) + grey * mask[..., None]
    Image.fromarray((np.clip(D, 0, 1) * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f"{gid}.webp", quality=82, method=6)
    M = np.asarray(nor, float); k = o.get("relief", 1); M = (M - 127.5) * k + 127.5
    M = np.dstack([M[..., 0], M[..., 1], mask * 255]).clip(0, 255).astype(np.uint8)
    Image.fromarray(M).resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f"{gid}-n.webp", quality=88, method=6)

    part = parts(P, F, N)
    y0, y1 = o["y"]; used = np.unique(F); h = np.ptp(P[used, 1]); s = min((y1 - y0) / h, 940 / np.ptp(P[used, 0]))
    yc = (y0 + y1) / 2
    head, body = [], b""
    pad = lambda b: b + b"\0" * (-len(b) % 4)
    for i, name in enumerate(("front", "back", "base")):
        f = F[part == i]
        if not len(f): continue
        v, idx = np.unique(f, return_inverse=True); idx = idx.reshape(-1)
        head.append([name, len(v), len(idx)])
        body += pad(np.round(P[v] * 20000).astype("<i2").tobytes()) + pad(np.round(N[v] * 32767).clip(-32767, 32767).astype("<i2").tobytes())
        body += np.round(np.clip(T[v], 0, 1) * 65535).astype("<u2").tobytes() + pad(idx.astype("<u2").tobytes())
    js = json.dumps({"s": round(s, 3), "y": yc, "mixed": bool(o.get("mixed")), "parts": head}).encode(); js += b" " * (-len(js) % 4)
    (OUT / f"{gid}.bin").write_bytes(struct.pack("<I", len(js)) + js + body)
    size = sum((OUT / f"{gid}{e}").stat().st_size for e in (".bin", ".webp", "-n.webp"))
    return f"{gid:14} ref L{ref[0]:.0f} C{chroma:.0f}  tecido {100 * np.average(mask[px(T[F].mean(1))], weights=area):.0f}%  s={s:.0f}  {[x[2] // 3 for x in head]}  {size // 1024} KB"


def clean(P, F, gone):
    """Alisa a seleção para o corte não ficar serrilhado."""
    w = trimesh.Trimesh(*weld(P, F), process=False).face_adjacency; g = gone.astype(float)
    for _ in range(6):
        s = (g * 2 - 1) * 1.1
        np.add.at(s, w[:, 0], g[w[:, 1]] * 2 - 1); np.add.at(s, w[:, 1], g[w[:, 0]] * 2 - 1)
        g = (s > 0).astype(float)
    return g > 0


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    ids = sys.argv[2:] or list(SPEC)
    with Pool(4) as pool:
        for line in pool.imap(convert, [(sys.argv[1], i) for i in ids]): print(line, flush=True)
