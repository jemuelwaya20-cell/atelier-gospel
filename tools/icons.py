"""Icônes de l'app (PNG) dessinées avec Pillow."""
from PIL import Image, ImageDraw

BG = (43, 55, 176)
WHITE = (255, 255, 255)
HL = (255, 240, 122)
BLACK = (21, 25, 51)
ORANGE = (255, 159, 87)


def draw(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable or not rounded:
        d.rectangle([0, 0, S, S], fill=BG)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG)
    scale = 0.62 if maskable else 0.74
    kw = S * scale / 4
    gap = S * 0.018
    h = S * scale * 0.95
    x0 = (S - (4 * kw)) / 2
    y0 = (S - h) / 2 + S * 0.02
    for i in range(4):
        col = HL if i == 1 else WHITE
        d.rounded_rectangle([x0 + i * kw + gap / 2, y0, x0 + (i + 1) * kw - gap / 2, y0 + h], radius=int(kw * 0.16), fill=col)
    bw = kw * 0.56
    bh = h * 0.6
    for j, col in ((1, BLACK), (2, ORANGE)):
        cx = x0 + j * kw
        d.rounded_rectangle([cx - bw / 2, y0 - 2, cx + bw / 2, y0 + bh], radius=int(bw * 0.18), fill=col)
        # liseré pour séparer la touche noire des blanches
        d.rounded_rectangle([cx - bw / 2 - gap / 2, y0 - 2, cx + bw / 2 + gap / 2, y0 + bh + gap / 2], radius=int(bw * 0.2), outline=BG, width=int(gap))
    return im.resize((size, size), Image.LANCZOS)


draw(192).save('icons/icon-192.png')
draw(512).save('icons/icon-512.png')
draw(512, maskable=True).save('icons/icon-maskable-512.png')
im = draw(180, rounded=False).convert('RGB')
im.save('icons/apple-touch-icon.png')
print('ok')
