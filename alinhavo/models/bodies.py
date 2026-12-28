"""Manequins implícitos, feitos à medida de cada molde. Negativo = dentro."""
import numpy as np


def semi(perim, ratio):
    """Semieixo maior de uma elipse com este perímetro e esta relação b/a."""
    h = ((1 - ratio) / (1 + ratio)) ** 2
    return perim / (np.pi * (1 + ratio) * (1 + 3 * h / (10 + np.sqrt(4 - 3 * h))))


def curve(Y, ys, v):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(ys, v)(np.clip(Y, ys[0], ys[-1]))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def cone(X, Y, Z, a, b, ra, rb, flat=1.0):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((X - a[0] - d[0] * t) ** 2 + (Y - a[1] - d[1] * t) ** 2 + ((Z - a[2] - d[2] * t) / flat) ** 2) - (ra + (rb - ra) * t)


def tube(X, Y, Z, a, b, cz=0.0, n=2.0):
    """Secção oval variável em y (a, b já avaliados na grelha)."""
    q = (np.abs(X / a) ** n + np.abs((Z - cz) / b) ** n) ** (1 / n)
    return (q - 1) * np.minimum(a, b)


def upper(p):
    tank, hood = p.get("tank"), p.get("hood")
    w, hem, L, sh, neck = p["w"], p["hem"], p["len"], p["sh"], p["neck"]
    sy = 150 + (22 if tank else 48)
    ay = sy + (190 if tank else 176 if p["sl"] > 300 else 150)
    long = p["sl"] > 300
    p = {**p, "ux": 0.42 if long else 0.35, "uy": 0.33 if long else 0.12}
    A = np.radians(p["ang"]); C, N = np.cos(A), np.sin(A)
    ease = 0.93 if w < 215 else 0.87

    def f(X, Y, Z):
        X = np.abs(X - 500)
        low = min(ay + 170, (ay + L) / 2 + 10)
        ys = [0, sy, sy + 70, ay + 30, low, max(L - 120, low + 30), L + 200]
        # largura do tronco: peito cheio, cintura um pouco menor, para o tecido cair a direito
        fl = p.get("flare")
        half = curve(Y, ys, [w * 0.8, w * 0.86, w * 0.95, w, w * (0.88 if fl else 0.93), w * (0.98 if fl else 0.94), w * (0.95 if fl else 0.94)])
        a = semi(4 * half * ease, 0.66)
        r = curve(Y, ys, [0.3, 0.36, 0.5, 0.68, 0.64, 0.66, 0.66] if tank else [0.45, 0.55, 0.62, 0.68, 0.64, 0.66, 0.66]) / 0.66
        t = tube(X, Y, Z, a, a * 0.66 * r, 0, 2.3)
        t = np.maximum(t, (sy + 26) - Y)
        if p.get("ribbed"):
            t = t + np.clip((Y - L + 130) / 70, 0, 1) * 22  # a bainha elástica aperta
        rs = 40.0
        s1 = sh + 8 if tank else sh - 34
        t = smin(t, cone(X, Y, Z, (0, 150 + 46, 0), (s1, sy + rs + 3, 0), 46, rs, 0.72 if tank else 1.25), 30)
        if tank:
            t = smin(t, cone(X, Y, Z, (s1, sy + rs + 3, 0), (s1 + 60, sy + 210, 0), rs, 34, 0.72), 14)
        else:
            # o eixo do braço segue o meio da manga plana, com o raio que a manga permite
            sl, cu = p["sl"], p["cuff"]
            ox, oy = sh + sl * C, sy + sl * N
            ix, iy = ox - cu * N, oy + cu * C
            q = lambda t, u, v, z: (1 - t) ** 2 * np.array(u) + 2 * t * (1 - t) * np.array(v) + t * t * np.array(z)
            ts = np.linspace(0.12, 1, 9)
            top = [q(t, (sh, sy), (sh + sl * C * 0.45, sy + sl * N * 0.3), (ox, oy)) for t in ts]
            bot = [q(t, (w, ay), (w + (ix - w) * p["ux"], ay + (iy - ay) * p["uy"]), (ix, iy)) for t in ts]
            line = lambda c0, c1, c2: np.array([q(t, c0, c1, c2) for t in np.linspace(0, 1, 60)])
            lt = line((sh, sy), (sh + sl * C * 0.45, sy + sl * N * 0.3), (ox, oy))
            lb = line((w, ay), (w + (ix - w) * p["ux"], ay + (iy - ay) * p["uy"]), (ix, iy))
            ax = []
            for u, v in zip(top, bot):
                c = (u + v) / 2
                if sl < 300:
                    ax.append((c, np.hypot(*(u - v)) / np.pi))
                    continue
                # folga real até às duas margens, medida a direito
                du, dv = (l[np.argmin(np.hypot(*(l - c).T))] for l in (lt, lb))
                c = (du + dv) / 2
                ax.append((c, min(np.hypot(*(l - c).T).min() for l in (lt, lb)) * 2 / np.pi))
            if p.get("ribbed"): ax[-1] = (ax[-1][0], ax[-1][1] * 0.6)
            c, r1 = ax[-1]
            ax.append((c + np.array([C, N]) * 70, r1))
            k = 0.94 if sl > 300 else 0.9
            t = smin(t, cone(X, Y, Z, (s1, sy + rs + 3, 0), (*ax[0][0], 0), rs, min(ax[0][1], 60) * k), 22)
            arm = np.full_like(X, 1e3)
            for (u, ru), (v, rv) in zip(ax, ax[1:]):
                arm = np.minimum(arm, cone(X, Y, Z, (*u, 0), (*v, 0), min(ru, 74) * k, min(rv, 74) * k))
            t = smin(t, arm, 16)
        nr = neck * (0.5 if tank else 0.68 if not hood else 0.6)
        n = np.maximum(tube(X, Y, Z, np.full_like(X, nr), np.full_like(X, nr * (0.7 if tank else 0.86)), -4), np.maximum(80 - Y, Y - 260))
        t = smin(t, n, 12 if tank else 26)
        if hood:
            hd = (np.sqrt((X / 98) ** 2 + ((Y - 126) / 100) ** 2 + ((Z - 14) / 100) ** 2) - 1) * 100
            t = smin(t, hd, 22)
        return t
    return f


def legs(q):
    def f(X, Y, Z):
        X = np.abs(X - 500)
        L = q["len"]
        half = curve(Y, [0, 100, 260, 340, 480], [q["waist"] * 0.8, q["waist"] * 0.8, q["hip"] * 0.94, q["hip"] * 0.97, q["hip"]])
        a = semi(4 * half * 0.95, 0.66)
        a = a * np.sqrt(np.clip(1 - (np.maximum(Y - 290, 0) / 150) ** 2, 0.01, 1))
        pel = np.maximum(tube(X, Y, Z, a, a * 0.66, 0, 2.2), np.maximum(-200 - Y, Y - 440))
        cx = np.interp(Y, [340, L], [q["hip"] * 0.5, (q["out"] + q["inn"]) / 2])
        wl = np.interp(Y, [340, 455, (455 + L) / 2, L, L + 200], [q["hip"], q["hip"], (q["hip"] + q["out"] - q["inn"]) / 2 + 8, q["out"] - q["inn"], q["out"] - q["inn"]])
        r = 2 * wl * 0.80 / (2 * np.pi)
        cz = np.interp(Y, [340, (455 + L) / 2, L], [0, 6, -4])
        lg = np.maximum((np.sqrt((X - cx) ** 2 + ((Z - cz) / 1.08) ** 2) - r), 270 - Y)
        return smin(pel, lg, 34)
    return f


def sock(X, Y, Z):
    X = X - 0.0
    a = cone(X, Y, Z, (475, 30, 0), (473, 600, 0), 80, 80, 0.45)
    b = cone(X, Y, Z, (473, 600, 0), (490, 690, 0), 80, 92, 0.5)
    c = cone(X, Y, Z, (490, 690, 0), (690, 822, 0), 90, 66, 0.5)
    return smin(smin(a, b, 30), c, 40)


def none(X, Y, Z):
    return np.full_like(X, 100.0)
