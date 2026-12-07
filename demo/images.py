"""The demo accounts' pictures.

    python3 demo/images.py

Writes demo/images/, which scripts/build-demo.mjs turns into blobs:

- Ken Henderson's avatar and banner and the image of his strip-till claim,
  and Maya Ortiz's avatar and banner, cropped from the five photographs in
  demo/images/source/ (supplied for the demo; their metadata is stripped).
  No maker's name or mark is left in them: the data names no real
  organization. A crop leaves a mark out where it can; where it cannot (the
  mark on the front of Maya's cap, just above the face the crop is for), the
  mark is painted out first.
- For each organization: its brandmark (the profile avatar; clients crop it
  to a circle, so it is the symbol alone), its full logo (the symbol with the
  name, for the organization record's `logo`), and its profile banner.

Every mark comes from an invented piece of the organization's history, told
in its function's docstring below and in the long description of its
organization record (demo/data.mjs).

Colour. Each organization has one dominant hue, spaced around the wheel from
the others' (ochre 34, willow green 104, teal 181, indigo 229, plum 284,
cardinal red 354), and an accent opposite it on the painter's red-yellow-blue
wheel: its complement or split complement (demo/README.md lists the pairs).
Backgrounds are pale tints of the dominant hue, far less saturated than the
mark (HSL saturation 16 to 34 at lightness 91 to 93, against 40 to 92 in the
marks), so the mark carries the colour. Banners are soft gradients of the
same hues, light and low in saturation, with a faint echo of the mark's
story.

Wordmarks are set in open-licence typefaces, which must be installed: Fira
Sans, Poppins and Crimson Text (SIL Open Font License) and TeX Gyre Schola,
Bonum and Heros (GUST Font License). Needs matplotlib, numpy and Pillow.
"""
import colorsys
import math
import os

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.font_manager import FontProperties, findSystemFonts  # noqa: E402
from matplotlib.patches import Circle, FancyBboxPatch, PathPatch, Polygon  # noqa: E402
from matplotlib.path import Path  # noqa: E402
from matplotlib.textpath import TextPath, text_to_path  # noqa: E402
from PIL import Image, ImageOps  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'images')
SOURCE = os.path.join(OUT, 'source')

FONT_FILES = {
    'fira-semibold': 'FiraSans-SemiBold.ttf',
    'fira': 'FiraSans-Regular.ttf',
    'poppins-medium': 'Poppins-Medium.ttf',
    'poppins': 'Poppins-Regular.ttf',
    'crimson-semibold': 'CrimsonText-SemiBold.ttf',
    'crimson-italic': 'CrimsonText-Italic.ttf',
    'crimson-bolditalic': 'CrimsonText-BoldItalic.ttf',
    'schola-bold': 'texgyreschola-bold.otf',
    'schola': 'texgyreschola-regular.otf',
    'bonum-bold': 'texgyrebonum-bold.otf',
    'bonum': 'texgyrebonum-regular.otf',
    'heros-cn-bold': 'texgyreheroscn-bold.otf',
    'heros-cn': 'texgyreheroscn-regular.otf',
}


def find_fonts():
    """The installed font files this script needs, by key. Stops if any is missing."""
    installed = {}
    for path in findSystemFonts(fontext='ttf') + findSystemFonts(fontext='otf'):
        installed.setdefault(os.path.basename(path), path)
    missing = sorted({f for f in FONT_FILES.values() if f not in installed})
    if missing:
        raise SystemExit('Install these fonts first: ' + ', '.join(missing))
    return {key: installed[f] for key, f in FONT_FILES.items()}


FONTS = {}


def hsl(h, s, l):
    """A colour from hue (degrees), saturation and lightness (percent)."""
    r, g, b = colorsys.hls_to_rgb((h % 360) / 360, l / 100, s / 100)
    return (r, g, b)


# ------------------------------------------------------------------ drawing


def canvas(width, height, bg):
    """A figure whose axes run 0..width/height across and 0..1 up."""
    fig = plt.figure(figsize=(width / 100, height / 100), dpi=100)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, width / height)
    ax.set_ylim(0, 1)
    ax.set_aspect('equal')
    ax.axis('off')
    fig.patch.set_facecolor(bg)
    return fig, ax


def save(fig, path, size=None):
    """Saves a figure as PNG, downsampled to `size` if given (drawn larger for smoother edges)."""
    tmp = path + '.tmp.png'
    fig.savefig(tmp, dpi=100, facecolor=fig.get_facecolor(), metadata={'Software': None})
    plt.close(fig)
    img = Image.open(tmp).convert('RGB')
    if size:
        img = img.resize(size, Image.LANCZOS)
    img.save(path, optimize=True)
    os.remove(tmp)


class Pen:
    """Draws shapes in a mark's own frame: centred on (0, 0), 1 unit = the canvas height."""

    def __init__(self, ax, cx, cy, scale):
        self.ax, self.cx, self.cy, self.k = ax, cx, cy, scale

    def p(self, x, y):
        return (self.cx + x * self.k, self.cy + y * self.k)

    def poly(self, pts, color, z=2):
        return self.ax.add_patch(Polygon([self.p(*q) for q in pts], closed=True, fc=color, ec='none', lw=0, zorder=z))

    def circle(self, x, y, r, color, z=2):
        return self.ax.add_patch(Circle(self.p(x, y), r * self.k, fc=color, ec='none', lw=0, zorder=z))

    def box(self, x0, y0, x1, y1, r, color, z=2):
        (ax0, ay0), (ax1, ay1) = self.p(x0, y0), self.p(x1, y1)
        return self.ax.add_patch(
            FancyBboxPatch((ax0, ay0), ax1 - ax0, ay1 - ay0, boxstyle=f'round,pad=0,rounding_size={r * self.k}', fc=color, ec='none', lw=0, zorder=z)
        )

    def bar(self, a, b, w, color, cap='round', z=2):
        """A straight stroke of width w from a to b, with round or square caps."""
        (x0, y0), (x1, y1) = a, b
        dx, dy = x1 - x0, y1 - y0
        n = math.hypot(dx, dy)
        ux, uy = dx / n, dy / n
        nx, ny = -uy * w / 2, ux * w / 2
        if cap == 'square':
            x0, y0, x1, y1 = x0 - ux * w / 2, y0 - uy * w / 2, x1 + ux * w / 2, y1 + uy * w / 2
        self.poly([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], color, z)
        if cap == 'round':
            self.circle(x0, y0, w / 2, color, z)
            self.circle(x1, y1, w / 2, color, z)

    def path(self, verts, codes, color, z=2):
        return self.ax.add_patch(PathPatch(Path([self.p(*v) for v in verts], codes), fc=color, ec='none', lw=0, zorder=z))

    def glyphs(self, text, font, height, color, z=2):
        """Text as outlines, scaled so its ink is `height` tall, centred on (0, 0)."""
        tp = TextPath((0, 0), text, size=1, prop=FontProperties(fname=FONTS[font]))
        bb = tp.get_extents()
        s = height / bb.height
        cx, cy = (bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2
        return self.path([((x - cx) * s, (y - cy) * s) for x, y in tp.vertices], tp.codes, color, z)


# ------------------------------------------------------------------- marks
#
# Each mark is drawn in a frame centred on (0, 0), one unit across, and keeps
# its ink within 0.40 of the centre. Clients crop an avatar to the circle of
# radius 0.5, so the crop never cuts a mark and a ring drawn round it has room.


def parcelmark(pen, c):
    """Parcelmark Clearinghouse. Its first office was the old county land office,
    whose lobby floor is laid in a pinwheel: four oblong tiles turning around one
    small square, wall to wall. Every inch of that floor belongs to exactly one
    tile, with no gaps and no overlaps, and that became the clearinghouse's rule
    for claims: every acre of every season belongs to exactly one claim. The mark
    is one turn of the floor; the small square is the parcel being cleared."""
    u, g, r = 0.163, 0.024, 0.024
    o = -1.5 * u
    for (x0, y0), (x1, y1) in [((0, 0), (2, 1)), ((2, 0), (3, 2)), ((1, 2), (3, 3)), ((0, 1), (1, 3))]:
        pen.box(o + x0 * u + g / 2, o + y0 * u + g / 2, o + x1 * u - g / 2, o + y1 * u - g / 2, r, c['mark'])
    pen.box(o + u + g / 2, o + u + g / 2, o + 2 * u - g / 2, o + 2 * u - g / 2, r, c['accent'])


def loamline(pen, c):
    """Loamline Analytics. Its founder, Ines Vahl, was a land surveyor before she
    studied soil, and learned to fix a position on her grandmother's plane table:
    sight three known points, rule three lines, see where they cross. Real lines
    never meet in one point. They leave a small triangle, the triangle of error,
    and the true position lies inside it. Loamline reports every estimate with the
    triangle it falls in. The mark is the three sight lines and the triangle they
    leave, each line running on toward the point it was sighted from."""
    rho, w, tilt, short, long_ = 0.078, 0.048, math.radians(16), 0.05, 0.224
    side = 2 * math.sqrt(3) * rho
    lines = []
    for k in range(3):
        a = math.radians(-90 + 120 * k) + tilt
        n = (math.cos(a), math.sin(a))
        lines.append(((n[0] * rho, n[1] * rho), (-n[1], n[0])))
    tri = [(m[0] - d[0] * side / 2, m[1] - d[1] * side / 2) for m, d in lines]
    ends = [((m[0] - d[0] * (side / 2 + short), m[1] - d[1] * (side / 2 + short)), (m[0] + d[0] * (side / 2 + long_), m[1] + d[1] * (side / 2 + long_))) for m, d in lines]
    # The figure turns three times about the triangle's centre, so the triangle sits at the centre of the circle.
    pen.poly(tri, c['accent'], z=2)
    for a, b in ends:
        pen.bar(a, b, w, c['mark'], z=3)


def halvard(pen, c):
    """Halvard Assurance. Named by its founder, Siri Lund, for her father Halvard,
    a piano tuner. She grew up watching him check every string against one tuning
    fork: a reference that does not drift and does not care which piano it is
    held to. Verification works the same way. The mark is his fork set in a
    standing stone, because Halvard means guardian of the rock, and a reference
    has to stay put."""
    a, b, n = 0.215, 0.32, 2.6
    t = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    xs = a * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / n)
    ys = b * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / n)
    xs = xs * (1 - 0.10 * ys / b)
    pen.poly(list(zip(xs, ys)), c['mark'])
    tw, gap, top, join, foot = 0.06, 0.056, 0.19, -0.015, -0.215
    xo = gap / 2 + tw / 2
    for sx in (-1, 1):
        pen.bar((sx * xo, top), (sx * xo, join), tw, c['accent'], z=3)
    ro, ri = xo + tw / 2, xo - tw / 2
    th = np.linspace(np.pi, 2 * np.pi, 120)
    ring = [(ro * math.cos(q), join + ro * math.sin(q)) for q in th] + [(ri * math.cos(q), join + ri * math.sin(q)) for q in th[::-1]]
    pen.poly(ring, c['accent'], z=3)
    pen.bar((0, join - ro + 0.01), (0, foot), 0.052, c['accent'], cap='square', z=3)
    pen.circle(0, foot, 0.04, c['accent'], z=3)


def loess_lime(pen, c):
    """Loess & Lime Soil Laboratory. It began in 1962 as two laboratories sharing
    one building at the foot of a loess bluff: a geologist's on the ground floor,
    measuring the soil's grains and how tightly they pack, and a chemist's
    upstairs, measuring its lime, carbon and pH. Their first joint report was
    signed with an ampersand drawn where the two signatures met, and every report
    since has been signed the same way. The mark is that ampersand, in the old
    form that still shows its letters: E and t, et, and."""
    pen.glyphs('&', 'crimson-bolditalic', 0.6, c['mark'])


def willowbend(pen, c):
    """Willowbend Conservation District. When the district was chartered in 1938,
    its supervisors asked the county librarian, who knew heraldry, to draw it a
    seal. She drew a green shield crossed by a wavy silver band: in heraldry a
    diagonal band is called a bend, and a wavy one is a river. A river's bend on
    green land is Willowbend. The district has kept her shield, with the river's
    current running down the middle of the band."""
    half, y_top, y_side, y_tip = 0.255, 0.30, 0.05, -0.33
    t = np.linspace(0, 1, 160)
    right = [(half * (1 - q ** 2.2), y_side + (y_tip - y_side) * q) for q in t]
    pts = [(-half, y_top), (half, y_top)] + right + [(-x, y) for x, y in right[::-1]]
    shield = pen.poly(pts, c['mark'], z=2)
    L = np.linspace(-0.55, 0.55, 400)
    ang = math.radians(-40)
    ux, uy = math.cos(ang), math.sin(ang)
    nx, ny = -uy, ux
    wave = 0.03 * np.sin(L / 0.55 * 2.5 * math.pi)
    band = 0.115
    upper = [(l * ux + (band / 2 + v) * nx, l * uy + (band / 2 + v) * ny) for l, v in zip(L, wave)]
    lower = [(l * ux + (-band / 2 + v) * nx, l * uy + (-band / 2 + v) * ny) for l, v in zip(L, wave)]
    pen.poly(upper + lower[::-1], c['bg'], z=3).set_clip_path(shield)
    th = 0.014
    a = [(l * ux + (th / 2 + v) * nx, l * uy + (th / 2 + v) * ny) for l, v in zip(L, wave)]
    b = [(l * ux + (-th / 2 + v) * nx, l * uy + (-th / 2 + v) * ny) for l, v in zip(L, wave)]
    pen.poly(a + b[::-1], c['accent'], z=4).set_clip_path(shield)


def cardinal_valley(pen, c):
    """Cardinal Valley Grain Cooperative. Its name was chosen in 1921 by its first
    secretary, a Latin teacher: cardinal comes from cardo, a hinge. The elevator on
    the valley floor was the hinge on which the farms of both slopes turned toward
    the railroad. The mark is that hinge: two leaves, the valley's two slopes,
    opening from one pin on the valley floor."""
    piv, w, spread, y_top, pin = (0, -0.199), 0.109, math.radians(31), 0.22, 0.041
    for s, color, z in ((-1, c['mark'], 2), (1, c['mark2'], 3)):
        a = math.pi / 2 + s * spread
        ux, uy = math.cos(a), math.sin(a)
        nx, ny = -uy * w / 2, ux * w / 2

        def at_top(x0, y0):
            t = (y_top - y0) / uy
            return (x0 + ux * t, y_top)

        # Each leaf runs up its slope and is cut level at the top, like the other.
        pts = [(piv[0] + nx, piv[1] + ny), at_top(piv[0] + nx, piv[1] + ny), at_top(piv[0] - nx, piv[1] - ny), (piv[0] - nx, piv[1] - ny)]
        pen.poly(pts, color, z)
        pen.circle(piv[0], piv[1], w / 2, color, z)
    pen.circle(piv[0], piv[1], pin, c['accent'], z=4)


# --------------------------------------------------------------- the orgs
#
# h, ah: the dominant and accent hues. name, rest: the wordmark's two lines and
# their typefaces. motif: the faint echo of the story in the banner.

ORGS = {
    'parcelmark': dict(
        draw=parcelmark, h=229, ah=14,
        bg=hsl(226, 24, 92), mark=hsl(229, 62, 32), accent=hsl(14, 88, 55),
        name=('Parcelmark', 'fira-semibold'), rest=('Clearinghouse', 'fira'), motif='tiles',
    ),
    'loamline': dict(
        draw=loamline, h=181, ah=24,
        bg=hsl(172, 22, 91), mark=hsl(181, 74, 24), accent=hsl(24, 92, 56),
        name=('Loamline', 'poppins-medium'), rest=('Analytics', 'poppins'), motif='lines',
    ),
    'halvard': dict(
        draw=halvard, h=284, ah=72,
        bg=hsl(282, 16, 92), mark=hsl(284, 40, 30), accent=hsl(72, 70, 66),
        name=('Halvard', 'crimson-semibold'), rest=('Assurance', 'crimson-italic'), motif='rings',
    ),
    'loessandlime': dict(
        draw=loess_lime, h=34, ah=218,
        bg=hsl(206, 22, 92), mark=hsl(34, 64, 38), accent=hsl(218, 60, 32),
        name=('Loess & Lime', 'schola-bold'), rest=('Soil Laboratory', 'schola'), motif='strata',
    ),
    'willowbend': dict(
        draw=willowbend, h=104, ah=330,
        bg=hsl(96, 20, 91), mark=hsl(104, 46, 27), accent=hsl(330, 62, 58),
        name=('Willowbend', 'bonum-bold'), rest=('Conservation District', 'bonum'), motif='waves',
    ),
    'cardinalvalley': dict(
        draw=cardinal_valley, h=354, ah=176,
        bg=hsl(22, 34, 93), mark=hsl(354, 70, 34), mark2=hsl(357, 74, 50), accent=hsl(176, 56, 22),
        name=('Cardinal Valley', 'heros-cn-bold'), rest=('Grain Cooperative', 'heros-cn'), motif='valley',
    ),
}


def brandmark(name, size=512):
    c = ORGS[name]
    fig, ax = canvas(size * 2, size * 2, c['bg'])
    c['draw'](Pen(ax, 0.5, 0.5, 1.0), c)
    save(fig, os.path.join(OUT, f'{name}-mark.png'), (size, size))


def advance(text, font):
    """How far a run of text sets, per em, spaces included."""
    prop = FontProperties(fname=FONTS[font], size=100)
    return text_to_path.get_text_width_height_descent(text, prop, ismath=False)[0] / 100


def place(ax, text, font, em, x, baseline, color, z=3):
    """Sets text with its left edge at x and its baseline at `baseline`; returns its advance."""
    tp = TextPath((0, 0), text, size=1, prop=FontProperties(fname=FONTS[font]))
    ax.add_patch(PathPatch(Path([(x + vx * em, baseline + vy * em) for vx, vy in tp.vertices], tp.codes), fc=color, ec='none', lw=0, zorder=z))
    return advance(text, font) * em


def full_logo(name, width=1500, height=500):
    """The symbol and the name: what the organization record's `logo` holds."""
    c = ORGS[name]
    fig, ax = canvas(width * 2, height * 2, c['bg'])
    aspect = width / height
    c['draw'](Pen(ax, 0.5, 0.5, 0.84), c)
    text, font = c['name']
    rest, rest_font = c['rest']
    x0, room = 0.98, aspect - 0.98 - 0.14
    # Loess & Lime sets its ampersand in the mark's italic, a size up to match the roman's capitals.
    parts = [('Loess ', font, 1.0), ('&', 'crimson-bolditalic', 1.16), (' Lime', font, 1.0)] if name == 'loessandlime' else [(text, font, 1.0)]
    em = min(0.27, room / sum(advance(t, f) * k for t, f, k in parts))
    rest_em = min(em * 0.46, room / advance(rest, rest_font))
    # The two lines, centred together on the mark.
    cap, gap = em * 0.70, em * 0.42
    block = cap + gap + rest_em * 0.70
    base = 0.5 + block / 2 - cap
    x = x0
    for t, f, k in parts:
        x += place(ax, t, f, em * k, x, base, c['accent'] if t == '&' else c['mark'])
    place(ax, rest, rest_font, rest_em, x0 + em * 0.02, base - gap - rest_em * 0.70, hsl(c['h'], 22, 34))
    save(fig, os.path.join(OUT, f'{name}-logo.png'), (width, height))


# ----------------------------------------------------------------- banners


def banner(name, width=1500, height=500, seed=7):
    """A soft gradient of the organization's hues, with a faint echo of its mark's story (0 to 1 per channel)."""
    c = ORGS[name]
    h, ah = c['h'], c['ah']
    ys, xs = np.mgrid[0:height, 0:width].astype(float)
    u, v = xs / height, 1 - ys / height  # height units, y up
    aspect = width / height
    col = lambda rgb: np.array(rgb)[None, None, :]
    # A diagonal wash between two pale tints of the dominant hue...
    t = np.clip((u / aspect) * 0.75 + (1 - v) * 0.25, 0, 1)[..., None]
    img = col(hsl(h, 26, 93)) * (1 - t) + col(hsl(h, 30, 86)) * t

    def glow(img, cx, cy, r, rgb, strength):
        k = (np.exp(-((u - cx) ** 2 + (v - cy) ** 2) / (2 * r * r)) * strength)[..., None]
        return img * (1 - k) + col(rgb) * k

    # ...a pale glow of the accent, a deeper pool of the dominant hue, and light between.
    img = glow(img, aspect * 0.80, 0.85, 0.55, hsl(ah, 46, 88), 0.55)
    img = glow(img, aspect * 0.12, 0.10, 0.70, hsl(h, 34, 80), 0.50)
    img = glow(img, aspect * 0.45, 0.55, 0.90, hsl(h, 18, 95), 0.30)
    # The echo, drawn on a transparent layer and laid over faintly.
    fig, ax = canvas(width, height, (1, 1, 1))
    fig.patch.set_alpha(0)
    ink = hsl(h, 40, 40)
    m = c['motif']
    if m == 'tiles':  # the land office floor
        uu, g = 0.34, 0.012
        for bx in range(-1, int(aspect / (3 * uu)) + 2):
            for by in range(-1, 3):
                ox, oy = bx * 3 * uu, by * 3 * uu - 0.2
                for (x0, y0), (x1, y1) in [((0, 0), (2, 1)), ((2, 0), (3, 2)), ((1, 2), (3, 3)), ((0, 1), (1, 3)), ((1, 1), (2, 2))]:
                    ax.add_patch(FancyBboxPatch((ox + x0 * uu + g, oy + y0 * uu + g), (x1 - x0) * uu - 2 * g, (y1 - y0) * uu - 2 * g, boxstyle='round,pad=0,rounding_size=0.02', fc='none', ec=ink, lw=1.6))
    elif m == 'lines':  # three sight lines and their triangle
        cx, cy = aspect * 0.74, 0.46
        for ang in (8, 128, 248):
            a = math.radians(ang)
            px, py = cx + 0.05 * math.cos(a + math.pi / 2), cy + 0.05 * math.sin(a + math.pi / 2)
            ax.plot([px - 4 * math.cos(a), px + 4 * math.cos(a)], [py - 4 * math.sin(a), py + 4 * math.sin(a)], color=ink, lw=2.4, solid_capstyle='round')
    elif m == 'rings':  # a struck fork's sound, spreading
        for i in range(1, 22):
            ax.add_patch(Circle((aspect * 0.10, 0.30), 0.10 * i ** 1.18, fc='none', ec=ink, lw=1.6))
    elif m == 'strata':  # the bluff's layers
        rng = np.random.default_rng(seed)
        y = 0.04
        while y < 1:
            th = rng.uniform(0.008, 0.03)
            xx = np.linspace(0, aspect, 300)
            yy = y + 0.012 * np.sin(xx * rng.uniform(0.6, 1.4) + rng.uniform(0, 6))
            ax.fill_between(xx, yy, yy + th, color=ink, lw=0)
            y += rng.uniform(0.06, 0.13)
    elif m == 'waves':  # bends wavy
        ang = math.radians(-24)
        for k in range(-6, 9):
            L = np.linspace(-1, aspect + 1, 400)
            base = k * 0.22
            xx = L * math.cos(ang) - base * math.sin(ang) + 0.2
            yy = L * math.sin(ang) + base * math.cos(ang) + 0.9 + 0.03 * np.sin(L * 7.0)
            ax.plot(xx, yy, color=ink, lw=2.0)
    elif m == 'valley':  # the valley's two slopes, contour by contour
        for k in range(1, 12):
            s = k * 0.13
            ax.plot([aspect / 2 - 3, aspect / 2, aspect / 2 + 3], [-0.25 + s + 3 * 0.62, -0.25 + s, -0.25 + s + 3 * 0.62], color=ink, lw=1.8)
    tmp = os.path.join(OUT, f'.{name}-motif.png')
    fig.savefig(tmp, dpi=100, transparent=True)
    plt.close(fig)
    motif = np.asarray(Image.open(tmp).convert('RGBA').resize((width, height)), dtype=float) / 255
    os.remove(tmp)
    k = motif[..., 3:4] * (0.05 if m == 'strata' else 0.075)
    return img * (1 - k) + motif[..., :3] * k


def dithered(img):
    """0 to 1 per channel as 8 bits, with a 4 by 4 ordered dither: soft gradients never band, and the file stays small."""
    bayer = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
    h, w = img.shape[:2]
    return np.clip(np.floor(img * 255 + np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w, None]), 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ photos


def paint_out(photo, left, top, right, bottom, below=14, pad=4, rounds=2000):
    """A photograph with a mark painted out: inside columns left..right and rows top..bottom(x), every pixel
    darker than the surface's median by `below` (grown by a pixel for its soft edge) is filled from the
    surface around it, as the steady state of averaging each with its four neighbours. Bounding the bottom
    row by a function of the column keeps an edge just below the mark, such as a cap's brim, out of the fill."""
    a = np.asarray(photo).astype(float)
    luma = np.array([0.299, 0.587, 0.114])
    x0, y0, x1 = left - pad, top - pad, right + pad
    y1 = int(np.ceil(max(bottom(x) for x in range(left, right)))) + pad
    region = a[y0:y1, x0:x1].copy()
    lum = region @ luma
    ys, xs = np.mgrid[y0:y1, x0:x1]
    inside = (xs >= left) & (xs < right) & (ys >= top) & (ys <= np.vectorize(bottom)(xs))
    surface = np.median(lum[inside & (lum > 150)])
    core = inside & (lum < surface - below)
    grown = core.copy()
    grown[1:, :] |= core[:-1, :]
    grown[:-1, :] |= core[1:, :]
    grown[:, 1:] |= core[:, :-1]
    grown[:, :-1] |= core[:, 1:]
    mask = grown & inside
    region[mask] = region[inside & ~mask].mean(axis=0)
    for _ in range(rounds):
        around = (np.roll(region, 1, 0) + np.roll(region, -1, 0) + np.roll(region, 1, 1) + np.roll(region, -1, 1)) / 4
        region[mask] = around[mask]
    a[y0:y1, x0:x1] = region
    return Image.fromarray(a.round().clip(0, 255).astype(np.uint8))


def photos():
    """Ken Henderson's avatar (his face, above the shirt), his banner (the field, at 3:1), and the image of his
    strip-till claim: the rig at work, left of the cart and below the tractor, so the maker's name on the
    hitch and the marks on the cart and tractor are out of the picture, at 1.91:1 as a link card is.
    Maya Ortiz's avatar (her head and shoulders among the coffee plants, square and not close in, with the
    mark on the front of her cap painted out) and banner (the soybean field from the tree line down, at 3:1,
    as Ken's is)."""
    face = ImageOps.exif_transpose(Image.open(os.path.join(SOURCE, 'farmer.jpg'))).convert('RGB')
    face.crop((41, 0, 271, 230)).save(os.path.join(OUT, 'kenhenderson-avatar.jpg'), quality=92, optimize=True)
    field = ImageOps.exif_transpose(Image.open(os.path.join(SOURCE, 'field.jpg'))).convert('RGB')
    field.crop((0, 340, 1280, 767)).save(os.path.join(OUT, 'kenhenderson-banner.jpg'), quality=88, optimize=True)
    rig = ImageOps.exif_transpose(Image.open(os.path.join(SOURCE, 'strip-till.png'))).convert('RGB')
    rig.crop((3, 140, 690, 500)).save(os.path.join(OUT, 'kenhenderson-strip-till.jpg'), quality=90, optimize=True)
    advisor = ImageOps.exif_transpose(Image.open(os.path.join(SOURCE, 'advisor.jpg'))).convert('RGB')
    advisor = paint_out(advisor, 537, 53, 595, lambda x: 90 + (x - 538) * 0.1)
    advisor.crop((342, 6, 722, 386)).save(os.path.join(OUT, 'mayaortiz-avatar.jpg'), quality=92, optimize=True)
    soybeans = ImageOps.exif_transpose(Image.open(os.path.join(SOURCE, 'soybeans.jpg'))).convert('RGB')
    soybeans.crop((0, 40, 1200, 440)).save(os.path.join(OUT, 'mayaortiz-banner.jpg'), quality=88, optimize=True)


if __name__ == '__main__':
    FONTS.update(find_fonts())
    os.makedirs(OUT, exist_ok=True)
    photos()
    for org in ORGS:
        brandmark(org)
        full_logo(org)
        Image.fromarray(dithered(banner(org))).save(os.path.join(OUT, f'{org}-banner.png'), optimize=True)
