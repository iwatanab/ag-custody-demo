"""Draws the app's icons from its mark (src/components/Logo.tsx): two rounded
squares of side 15 on a 24 grid, offset by 9, with their overlap cut out.

    python3 scripts/icons.py

Writes assets/brand/: icon.png (iOS and stores), adaptive-icon.png (Android
foreground), favicon.png (web) and splash-icon.png.
"""
from PIL import Image, ImageDraw

PRIMARY = (0, 106, 255)
WHITE = (255, 255, 255)


def mark(size, colour, scale=1.0, oversample=4):
    """The mark, centred in a transparent square of `size` px, `scale` of the width."""
    s = size * oversample
    a = Image.new('L', (s, s), 0)
    b = Image.new('L', (s, s), 0)
    unit = s * scale / 24
    off = (s - 24 * unit) / 2
    r = 4.5 * unit
    ImageDraw.Draw(a).rounded_rectangle([off, off, off + 15 * unit, off + 15 * unit], radius=r, fill=255)
    ImageDraw.Draw(b).rounded_rectangle([off + 9 * unit, off + 9 * unit, off + 24 * unit, off + 24 * unit], radius=r, fill=255)
    pa, pb = a.load(), b.load()
    out = Image.new('L', (s, s), 0)
    po = out.load()
    for y in range(s):
        for x in range(s):
            po[x, y] = 255 if (pa[x, y] > 127) != (pb[x, y] > 127) else 0
    layer = Image.new('RGBA', (s, s), colour + (0,))
    layer.putalpha(out)
    return layer.resize((size, size), Image.LANCZOS)


def on_tile(size, scale, background, colour):
    img = Image.new('RGBA', (size, size), background + (255,))
    img.alpha_composite(mark(size, colour, scale))
    return img


if __name__ == '__main__':
    on_tile(1024, 0.56, PRIMARY, WHITE).convert('RGB').save('assets/brand/icon.png')
    mark(1024, WHITE, 0.42).save('assets/brand/adaptive-icon.png')
    on_tile(48, 0.7, PRIMARY, WHITE).save('assets/brand/favicon.png')
    mark(512, PRIMARY, 0.9).save('assets/brand/splash-icon.png')
    print('assets/brand: icon.png, adaptive-icon.png, favicon.png, splash-icon.png')
