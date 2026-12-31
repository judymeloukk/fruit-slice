"""My own handwriting as a real font: every letter is drawn twice with the same uneven pen, and neighbours take turns.  python tools/makefont.py"""
import json, math, numpy as np, cv2
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
K, PX, PAD, W, GAP = 7.2, 8, 30, 12.8, 15   # font units and pixels per drawing unit, margin, pen width, space between letters
L = json.load(open('tools/letters.json', encoding='utf8'))
h = lambda n: (math.sin(n * 127.1) * 43758.5453) % 1
def wave(t, s):
    i = math.floor(t); f = t - i; u = f * f * (3 - 2 * f); return (h(i + s * 57.3) * (1 - u) + h(i + 1 + s * 57.3) * u) * 2 - 1
def trace(p, step=.5):
    n = len(p); at = lambda i: p[max(0, min(n - 1, i))]; out = []; same = lambda a, b: math.dist(a, b) < .01
    for i in range(n - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        if same(b, c): continue
        m = max(2, math.ceil(math.dist(b, c) / step)); t1 = (0, 0) if same(a, b) else ((c[0] - a[0]) * .5, (c[1] - a[1]) * .5); t2 = (0, 0) if same(c, d) else ((d[0] - b[0]) * .5, (d[1] - b[1]) * .5)
        for k in range(m):
            s = k / m; s2, s3 = s * s, s ** 3; q = (2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, -2 * s3 + 3 * s2, s3 - s2); out.append([q[0] * b[j] + q[1] * t1[j] + q[2] * c[j] + q[3] * t2[j] for j in (0, 1)])
    out.append(list(p[-1])); return out
def glyph(strokes, wide, seed):
    H, V = int((140 + 2 * PAD) * PX), int((wide + 2 * PAD) * PX); im = np.zeros((H, V), np.uint8); r = wave(seed * 3.1, 5) * .035
    for j, p in enumerate(strokes):
        s = seed * 7 + j; d = 0; q = trace(p); last = None
        for x, y in q:
            if last: d += math.dist((x, y), last)
            last = (x, y); x2 = x + wave(d / 24, s) * 1.5; y2 = y + wave(d / 24, s + 9) * 1.5; cx, cy = wide / 2, 70; x3 = cx + (x2 - cx) * math.cos(r) - (y2 - cy) * math.sin(r); y3 = cy + (x2 - cx) * math.sin(r) + (y2 - cy) * math.cos(r)
            w = W * (1 + wave(d / 30, s + 21) * .15); cv2.circle(im, (round((x3 + PAD) * PX * 16), round((y3 + PAD) * PX * 16)), round(w / 2 * PX * 16), 255, -1, cv2.LINE_8, 4)
    im = cv2.threshold(cv2.GaussianBlur(im, (0, 0), 5), 127, 255, 0)[1]; pen = TTGlyphPen(None); cs, tree = cv2.findContours(im, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    for c, t in zip(cs, tree[0]):
        a = cv2.approxPolyDP(c, 1.6, True)[:, 0, :].astype(float)
        if len(a) < 5: continue
        pts = [(round((x / PX - PAD + GAP / 2) * K), round((100 - (y / PX - PAD)) * K)) for x, y in a]; area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1])); hole = t[3] >= 0
        if (area > 0) != hole: pts.reverse()      # outlines run clockwise, holes the other way
        pen.qCurveTo(*pts, None); pen.closePath()  # corner points only steer the curve, so every edge comes out soft
    return pen.glyph()
names, glyphs, wid, cmap = ['.notdef', 'space'], {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {'.notdef': 300, 'space': round(36 * K)}, {32: 'space', 160: 'space'}
for n, (ch, (st, wide)) in enumerate(L.items()):
    for v in 'ab':
        g = f'g{ord(ch):04x}.{v}'; names.append(g); glyphs[g] = glyph(st, wide, n * 2 + (v == 'b') + 1); wid[g] = round((wide + GAP) * K)
        if v == 'b': cmap[0xE000 + ord(ch)] = g   # so a drawing can ask for the second one
        if v == 'a': cmap[ord(ch)] = g; ch.isalpha() and cmap.setdefault(ord(ch.upper()), g)
for a, b in (('’', "'"), ('‘', "'"), ('"', "'"), ('—', '–')): cmap[ord(a)] = cmap[ord(b)]
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({g: (wid[g], getattr(glyphs[g], 'xMin', 0) or 0) for g in names})
fb.setupHorizontalHeader(ascent=840, descent=-240); fb.setupNameTable({'familyName': 'Slice Hand', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=840, sTypoDescender=-240, usWinAscent=880, usWinDescent=280, sxHeight=430, sCapHeight=720); fb.setupPost()
A = ' '.join(g for g in names if g.endswith('.a')); B = A.replace('.a', '.b')
addOpenTypeFeaturesFromString(fb.font, f"languagesystem DFLT dflt; languagesystem latn dflt; @A=[{A}]; @B=[{B}]; lookup other {{ sub @A by @B; }} other; feature calt {{ sub @A @A' lookup other; sub @A space @A' lookup other; }} calt;")
fb.font.flavor = 'woff'; fb.font.save('assets/hand.woff'); print(len(names), 'glyphs')
