"""Gera src/fonts/nightraid.woff2: letras em traço de "osso", no estilo do logótipo.

pip install fonttools brotli shapely numpy
python scripts/build-nightraid-font.py
"""
from pathlib import Path

import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.affinity import translate
from shapely.geometry import MultiPoint, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parent.parent / "src/fonts/nightraid.woff2"
THIN, KNOB = 62, 88  # raio a meio do traço e nas pontas
WIDE = 1.28  # o logótipo é mais largo do que alto


def stroke(points, knobs=(1, 1)):
    """Curva suave pelos pontos, mais grossa nas pontas. 'c' marca um canto."""
    parts, run = [], []
    for p in points:
        p = (p[0] * WIDE, *p[1:])
        run.append(p[:2])
        if len(p) == 3 and len(run) > 1:
            parts.append(run)
            run = [p[:2]]
    if len(run) > 1:
        parts.append(run)
    path = []
    for run in parts:
        q = np.array([run[0], *run, run[-1]], float)
        for i in range(1, len(q) - 2):
            p0, p1, p2, p3 = q[i - 1 : i + 3]
            for t in np.linspace(0, 1, 14, endpoint=False):
                path.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    path.append(np.array(run[-1], float))
    path = np.array(path)
    dist = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    total = dist[-1]
    circles = []
    for p, d in zip(path, dist):
        bump = knobs[0] * np.exp(-((d / 80) ** 2)) + knobs[1] * np.exp(-(((total - d) / 80) ** 2))
        circles.append(Point(p).buffer(THIN + (KNOB - THIN) * min(bump, 1.15), 12))
    return unary_union([MultiPoint([*a.exterior.coords, *b.exterior.coords]).convex_hull for a, b in zip(circles, circles[1:])])


def dot(x, y, r=86):
    return Point(x * WIDE, y).buffer(r, 16)


C = "c"
# Traços por letra; altura das maiúsculas ~0..700.
G = {
    "A": [[(40, 10), (150, 330), (265, 690, C), (390, 340), (480, 0)], [(60, 215), (260, 245), (450, 235)]],
    "B": [[(70, 700), (85, 350), (70, 0)], [(20, 670), (240, 690), (370, 540), (250, 385), (110, 365, C), (320, 345), (430, 170), (280, 25), (30, 15)]],
    "C": [[(430, 610), (290, 690), (110, 540), (60, 310), (150, 70), (310, 20), (450, 120)]],
    "D": [[(85, 700), (105, 350), (70, 0)], [(20, 650), (270, 640), (470, 440), (440, 220), (260, 50), (70, 0)]],
    "E": [[(410, 680), (90, 655, C), (75, 350), (90, 30, C), (430, 20)], [(75, 350), (360, 365)]],
    "F": [[(430, 690), (90, 650, C), (90, 350), (65, 0)], [(80, 335), (360, 355)]],
    "G": [[(430, 640), (270, 690), (100, 540), (55, 300), (140, 80), (290, 30), (430, 130, C), (435, 290)], [(270, 280), (400, 300), (520, 285)]],
    "H": [[(80, 690), (95, 350), (60, 0)], [(440, 710), (420, 350), (455, -10)], [(20, 330), (260, 360), (510, 345)]],
    "J": [[(140, 680), (400, 670)], [(300, 670), (320, 350), (270, 70), (140, 10), (30, 130)]],
    "K": [[(80, 700), (95, 350), (65, 0)], [(430, 680), (260, 460), (100, 330, C), (280, 220), (470, 0)]],
    "L": [[(95, 700), (75, 350), (90, 30, C), (270, 25), (430, 50)]],
    "M": [[(50, 0), (100, 350), (130, 680, C), (230, 450), (320, 260, C), (430, 460), (540, 690, C), (560, 350), (610, 0)]],
    "N": [[(50, 0), (90, 350), (100, 670, C), (260, 340), (430, 30, C), (440, 370), (475, 710)]],
    "O": [[(290, 690), (110, 580), (55, 330), (140, 80), (290, 15), (450, 120), (510, 370), (430, 610), (260, 690)]],
    "P": [[(85, 690), (100, 350), (65, 0)], [(20, 660), (260, 695), (420, 540), (320, 340), (110, 290)]],
    "Q": [[(290, 690), (110, 580), (55, 330), (140, 80), (290, 15), (450, 120), (510, 370), (430, 610), (260, 690)], [(330, 200), (430, 70), (540, -60)]],
    "R": [[(90, 690), (100, 350), (60, 0)], [(20, 665), (260, 695), (430, 560), (320, 380), (120, 310, C), (300, 170), (500, -10)]],
    "S": [[(400, 620), (250, 695), (90, 590), (130, 440), (300, 350), (410, 200), (290, 40), (150, 20), (30, 100)]],
    "T": [[(20, 640), (240, 665), (480, 690)], [(255, 670), (240, 350), (265, 0)]],
    "U": [[(75, 700), (60, 350), (120, 80), (260, 15), (400, 100), (440, 350), (450, 700)]],
    "V": [[(30, 700), (130, 350), (240, 20, C), (350, 350), (470, 710)]],
    "W": [[(30, 700), (100, 350), (180, 20, C), (260, 250), (330, 460, C), (410, 240), (500, 20, C), (580, 350), (640, 710)]],
    "X": [[(40, 700), (230, 370), (460, 0)], [(450, 710), (240, 350), (30, 0)]],
    "Y": [[(30, 700), (120, 510), (240, 350)], [(460, 710), (310, 420), (190, 180), (110, -10)]],
    "Z": [[(40, 650), (240, 670), (430, 670, C), (240, 340), (50, 30, C), (250, 30), (460, 45)]],
    "0": [[(240, 690), (90, 570), (50, 340), (120, 90), (240, 15), (370, 120), (420, 370), (360, 600), (215, 690)]],
    "1": [[(30, 540), (130, 610), (200, 700, C), (190, 350), (205, 0)]],
    "2": [[(50, 550), (150, 680), (300, 670), (370, 520), (240, 290), (50, 35, C), (230, 25), (420, 40)]],
    "3": [[(40, 640), (220, 695), (360, 560), (300, 410), (160, 370, C), (330, 330), (400, 180), (270, 25), (40, 60)]],
    "4": [[(290, 700), (160, 450), (30, 220, C), (240, 230), (450, 235)], [(320, 430), (320, 200), (330, 0)]],
    "5": [[(400, 685), (110, 665, C), (85, 520), (75, 390, C), (270, 430), (400, 260), (290, 50), (150, 15), (30, 80)]],
    "6": [[(350, 690), (170, 560), (60, 300), (110, 80), (240, 15), (380, 120), (360, 310), (230, 370), (90, 260)]],
    "7": [[(40, 660), (230, 670), (410, 670, C), (270, 350), (190, 0)]],
    "8": [[(225, 380), (90, 520), (150, 670), (290, 680), (370, 550), (225, 380), (70, 240), (110, 50), (270, 15), (400, 130), (350, 280), (225, 380)]],
    "9": [[(390, 440), (270, 340), (120, 380), (70, 540), (170, 685), (310, 670), (390, 480), (340, 200), (200, 0)]],
    "-": [[(40, 330), (170, 345), (300, 335)]],
    "/": [[(30, -20), (170, 340), (310, 720)]],
    "+": [[(40, 330), (200, 340), (360, 335)], [(200, 500), (200, 340), (205, 170)]],
    "(": [[(210, 740), (80, 540), (60, 300), (110, 90), (210, -50)]],
    ")": [[(50, 740), (180, 540), (200, 300), (150, 90), (50, -50)]],
    "'": [[(90, 710), (70, 560)]],
    "&": [[(480, 0), (280, 260), (130, 500), (210, 690), (340, 590), (270, 430), (80, 250), (90, 60), (250, 15), (400, 110), (480, 290)]],
    "*": [[(40, 380), (300, 700)], [(300, 380), (40, 700)], [(0, 545), (340, 535)]],
}
SHAPES = {k: [stroke(s) for s in v] for k, v in G.items()}
BODY_I = stroke([(85, 400), (95, 220), (75, 0)])
SHAPES |= {
    "I": [BODY_I, dot(100, 660)],
    ".": [dot(70, 30)],
    ",": [stroke([(90, 40), (50, -110)])],
    ":": [dot(70, 40), dot(75, 400)],
    "·": [dot(75, 340)],
    "!": [stroke([(95, 700), (85, 320)]), dot(80, 30)],
    "?": [stroke([(40, 550), (150, 690), (320, 640), (330, 480), (190, 370), (180, 320)]), dot(180, 30)],
}
# Acentos, centrados em x=0.
MARKS = {
    "acute": stroke([(-45, 880), (65, 970)], (0.3, 0.6)),
    "grave": stroke([(-65, 970), (45, 880)], (0.6, 0.3)),
    "circ": stroke([(-105, 880), (0, 975, C), (105, 880)], (0.2, 0.2)),
    "tilde": stroke([(-125, 890), (-50, 950), (45, 900), (125, 960)], (0.2, 0.2)),
    "cedil": stroke([(0, 0), (35, -110), (-55, -180)], (0, 0.3)),
}
ACCENTED = {"Á": "Aacute", "À": "Agrave", "Â": "Acirc", "Ã": "Atilde", "É": "Eacute", "Ê": "Ecirc", "Í": "Iacute", "Ó": "Oacute", "Ô": "Ocirc", "Õ": "Otilde", "Ú": "Uacute", "Ç": "Ccedil"}

for char, name in ACCENTED.items():
    base = [BODY_I] if name[0] == "I" else SHAPES[name[0]]
    box = unary_union(base).bounds
    drop = -240 if name[0] == "I" else 0
    SHAPES[char] = [*base, translate(MARKS[name[1:]], (box[0] + box[2]) / 2 + (20 if drop else 0), drop)]

order, glyphs, metrics, cmap = [".notdef", "space"], {}, {}, {32: "space", 160: "space"}
for name, advance in ((".notdef", 400), ("space", 260)):
    glyphs[name], metrics[name] = TTGlyphPen(None).glyph(), (advance, 0)
for char, shapes in SHAPES.items():
    # Arredonda os cantos interiores, como tinta de marcador.
    shape = unary_union(shapes).buffer(16).buffer(-16)
    left, _, right, _ = shape.bounds
    shape = translate(shape, 18 - left, 0).simplify(0.9)
    pen = TTGlyphPen(None)
    for poly in getattr(shape, "geoms", [shape]):
        poly = orient(Polygon(poly.exterior, [r for r in poly.interiors if Polygon(r).area > 500]), -1)
        for ring in (poly.exterior, *poly.interiors):
            pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
            pen.moveTo(pts[0])
            for p in pts[1:]:
                pen.lineTo(p)
            pen.closePath()
    name = f"uni{ord(char):04X}"
    order.append(name)
    glyphs[name], metrics[name] = pen.glyph(), (round(right - left + 36), 18)
    for code in {char, char.lower()}:
        cmap[ord(code)] = name
cmap[0x2019] = cmap[ord("'")]

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=1060, descent=-280)
fb.setupNameTable({"familyName": "NightRaid", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=1060, sTypoDescender=-280, sTypoLineGap=0, usWinAscent=1080, usWinDescent=300, sCapHeight=700, sxHeight=700)
fb.setupPost()
fb.font.flavor = "woff2"
OUT.parent.mkdir(exist_ok=True)
fb.save(OUT)
print(OUT, OUT.stat().st_size)
