"""Kodelo Grotesk: derivada de Space Grotesk (SIL OFL 1.1).
Cambia K, k, O, Q, 0, añade la ligadura </> y el glifo de KODY (U+E000)."""
import math, sys, os
from fontTools.ttLib import TTFont, newTable
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib.tables import otTables as ot
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent

SRC, OUT = sys.argv[1], sys.argv[2]
WEIGHTS = {400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold'}

def area(pts):
    return sum(x0*y1 - x1*y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1])) / 2

def orient(pts, outer):
    # TrueType: contornos exteriores en sentido horario (área negativa con y hacia arriba)
    a = area(pts)
    if (outer and a > 0) or (not outer and a < 0):
        pts = pts[::-1]
    return pts

def draw(pen, contours):
    for pts, outer in contours:
        pts = orient([(round(x), round(y)) for x, y in pts], outer)
        pen.moveTo(pts[0])
        for p in pts[1:]:
            pen.lineTo(p)
        pen.closePath()

def squircle(cx, cy, a, b, n=3.2, steps=220):
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        pts.append((cx + a * math.copysign(abs(c) ** (2 / n), c), cy + b * math.copysign(abs(s) ** (2 / n), s)))
    return pts

def rect(x0, y0, x1, y1):
    return [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]

def chevron(ax, my, x2, top, bottom, td):
    """«<» con punta en (ax,my); brazos hasta x2 en top y bottom; grosor perpendicular td."""
    w = td
    for _ in range(8):
        dx, dy = (x2 - w) - ax, top - my
        w = td / math.sin(math.atan2(dy, dx))
    A, B, C, D = (ax, my), (x2 - w, top), (x2, top), (ax + w, my)
    # brazo inferior simétrico respecto a my
    E, F = (x2, bottom), (x2 - w, bottom)
    if abs((my - bottom) - (top - my)) > 1:  # brazos asimétricos: recalcula el inferior
        wb = td
        for _ in range(8):
            wb = td / math.sin(math.atan2(my - bottom, (x2 - wb) - ax))
        E, F = (x2 - w + wb, bottom), (x2 - w, bottom)
        E = (x2, bottom); F = (x2 - wb, bottom)
    return [A, B, C, D, E, F]

def bounds(font, g):
    bp = BoundsPen(font.getGlyphSet()); font.getGlyphSet()[g].draw(bp); return bp.bounds

def set_glyph(font, name, contours, adv=None):
    pen = TTGlyphPen(None)
    draw(pen, contours)
    gl = pen.glyph()
    gl.recalcBounds(font['glyf'])
    font['glyf'][name] = gl
    old_adv = font['hmtx'][name][0] if name in font['hmtx'].metrics else adv
    font['hmtx'][name] = (adv or old_adv, gl.xMin)

def add_glyph_name(font, name):
    order = font.getGlyphOrder()
    if name not in order:
        order.append(name); font.setGlyphOrder(order)
        font['glyf'].glyphOrder = order

def build(weight):
    f = TTFont(os.path.join(SRC, f'space-grotesk-latin-{weight}-normal.woff2'))
    cap, xh = f['OS/2'].sCapHeight, f['OS/2'].sxHeight
    stem = bounds(f, 'I')[2] - bounds(f, 'I')[0]           # grosor del asta
    lstem = bounds(f, 'l')[2] - bounds(f, 'l')[0]
    diag = stem * 1.0
    gap = max(22, stem * 0.28)

    # --- K: asta + «<» separado (|<), guiño al </> del logo
    x0, _, x1, _ = bounds(f, 'K')
    set_glyph(f, 'K', [(rect(x0, 0, x0 + stem, cap), True),
                       (chevron(x0 + stem + gap, cap * 0.5, x1, cap, 0, diag), True)])
    # --- k: lo mismo a la altura de x
    x0, _, x1, _ = bounds(f, 'k')
    set_glyph(f, 'k', [(rect(x0, 0, x0 + lstem, 700), True),
                       (chevron(x0 + lstem + gap * 0.9, xh * 0.5, x1, xh, 0, lstem * 0.92), True)])

    # --- O y Q: anillo «squircle» (como una pantalla / la cara de KODY)
    x0, y0, x1, y1 = bounds(f, 'O')
    cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    side, topb = stem * 1.04, stem * 0.86
    ring = [(squircle(cx, cy, a, b), True), (squircle(cx, cy, a - side, b - topb), False)]
    set_glyph(f, 'O', ring)
    qx1 = bounds(f, 'Q')[2]
    tw = stem * 0.95
    tail = [(cx - tw / 2, y0 + topb * 0.5), (cx + tw / 2, y0 + topb * 0.5), (cx + tw / 2 + 18, -170), (cx - tw / 2 + 18, -170)]
    set_glyph(f, 'Q', ring + [(tail, True)])

    # --- 0: squircle más estrecho con punto central (no se confunde con la O)
    x0, y0, x1, y1 = bounds(f, 'zero')
    cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - 8, (y1 - y0) / 2
    r = stem * 0.52
    set_glyph(f, 'zero', [(squircle(cx, cy, a, b), True), (squircle(cx, cy, a - side * 0.98, b - topb), False),
                          (squircle(cx, cy, r, r * 1.15, n=3.0, steps=80), True)])

    # --- Glifo de KODY en U+E000 (uso: &#xE000;)
    add_glyph_name(f, 'kody')
    s = cap / 700
    head = squircle(380, 280 * s, 330, 280 * s, n=4.2)
    visor = squircle(380, 290 * s, 230, 125 * s, n=4.5)
    eyes = [squircle(300, 290 * s, 40, 48 * s, n=4), squircle(460, 290 * s, 40, 48 * s, n=4)]
    antenna = rect(380 - stem * 0.35, 520 * s, 380 + stem * 0.35, 660 * s)
    ball = squircle(380, 700 * s, 52, 52, n=2.2, steps=60)
    f['hmtx']['kody'] = (760, 50)
    set_glyph(f, 'kody', [(head, True), (visor, False), (eyes[0], True), (eyes[1], True), (antenna, True), (ball, True)], adv=760)
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[0xE000] = 'kody'

    # --- Ligadura </> como un solo signo (compuesto de < / >)
    add_glyph_name(f, 'codetag')
    # signo compacto: < / > del mismo grosor, juntos, como el logo
    t = stem * 0.92; h = cap * 0.70; base = cap * 0.15; mid = base + h / 2; lsb = 50
    cw = h * 0.50                      # ancho de cada chevron
    sw = h * 0.40                      # inclinación de la barra
    gap2 = t * 0.45
    left = chevron(lsb, mid, lsb + cw, base + h, base, t)
    sx0 = lsb + cw + gap2
    tb = t * 1.08
    slash = [(sx0, base - 70), (sx0 + tb, base - 70), (sx0 + tb + sw + 70 * sw / h * 2, base + h + 70), (sx0 + sw + 70 * sw / h * 2, base + h + 70)]
    rx0 = sx0 + tb + sw + 140 * sw / h + gap2
    right = [(rx0 + (lsb + cw - x), y) for x, y in left]
    set_glyph(f, 'codetag', [(left, True), (slash, True), (right, True)], adv=round(rx0 + cw + lsb))
    # lookup de ligadura añadido a la feature «liga» existente
    gsub = f['GSUB'].table
    lk = ot.Lookup(); lk.LookupType = 4; lk.LookupFlag = 0
    st = ot.LigatureSubst(); st.ligatures = {'less': [ot.Ligature()]}
    lig = st.ligatures['less'][0]; lig.LigGlyph = 'codetag'; lig.Component = ['slash', 'greater']; lig.CompCount = 3
    lk.SubTable = [st]; lk.SubTableCount = 1
    gsub.LookupList.Lookup.append(lk); gsub.LookupList.LookupCount += 1
    idx = len(gsub.LookupList.Lookup) - 1
    for fr in gsub.FeatureList.FeatureRecord:
        if fr.FeatureTag == 'liga':
            fr.Feature.LookupListIndex.append(idx); fr.Feature.LookupCount += 1
    if 'GDEF' in f and f['GDEF'].table.GlyphClassDef:
        f['GDEF'].table.GlyphClassDef.classDefs['codetag'] = 2  # ligadura

    # --- Flechas → ← (no venían en el subconjunto latino y se usan en la interfaz)
    at = stem * 0.78; ah = cap * 0.52; amid = cap * 0.36; L0, L1 = 60, 60 + cap * 0.95
    head = [(x, y) for x, y in chevron(L0, amid, L0 + ah * 0.55, amid + ah / 2, amid - ah / 2, at)]
    shaft_l = rect(L0 + at * 0.6, amid - at / 2, L1, amid + at / 2)
    for name, cp, flip in (('kg_arrowleft', 0x2190, False), ('kg_arrowright', 0x2192, True)):
        add_glyph_name(f, name)
        cs = [head, shaft_l]
        if flip:
            cs = [[(L0 + L1 - x, y) for x, y in c] for c in cs]
        f['hmtx'][name] = (round(L1 + 60), 60)
        set_glyph(f, name, [(cs[0], True), (cs[1], True)], adv=round(L1 + 60))
        for t_ in f['cmap'].tables:
            if t_.isUnicode(): t_.cmap[cp] = name

    # --- Nombres y metadatos (OFL: la versión modificada no usa el nombre original)
    style = WEIGHTS[weight]; ps = f'KodeloGrotesk-{style}'
    nm = f['name']
    for nid in (1, 2, 3, 4, 5, 6, 16, 17, 25):
        nm.removeNames(nameID=nid)
    fam = 'Kodelo Grotesk' if style in ('Regular', 'Bold') else f'Kodelo Grotesk {style}'
    sub = style if style in ('Regular', 'Bold') else 'Regular'
    nm.setName('Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk). '
               'Modifications copyright 2026 Jordi Bascón Parrilla (KODELO).', 0, 3, 1, 0x409)
    for nid, val in ((1, fam), (2, sub), (3, f'1.000;KODELO;{ps}'), (4, f'Kodelo Grotesk {style}'), (5, 'Version 1.000'),
                     (6, ps), (16, 'Kodelo Grotesk'), (17, style)):
        nm.setName(val, nid, 3, 1, 0x409)
    nm.names = [n for n in nm.names if n.platformID == 3]
    f['OS/2'].achVendID = 'KODE'
    if 'STAT' in f: del f['STAT']
    f['maxp'].recalc(f)
    f.flavor = 'woff2'
    out = os.path.join(OUT, f'kodelo-grotesk-{weight}.woff2')
    f.save(out)
    return out, os.path.getsize(out)

os.makedirs(OUT, exist_ok=True)
for w in WEIGHTS:
    print(*build(w))
