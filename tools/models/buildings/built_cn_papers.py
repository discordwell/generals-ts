# The posters on the fences of China's building sites (built_cn.py): old sheets of unlike size pasted over each other, slanted, torn at their corners, so that an older one shows below, with the fence bare between one cluster and the next.
# On them are heads and workers as dark shapes, chimneys, red bands, and strokes that only look like lines of writing: nobody can read them, and they are no signs of any script. `cluster(i)` draws one; CLUSTERS says what lies on it, the oldest first.
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

POINTS = 22                                                               # of the drawing, for one unit
CREAM, RED, CRIMSON, MOSS, OCHRE, NAVY, BROWN, PALE, GREY = (224, 216, 192), (206, 42, 30), (182, 32, 32), (84, 104, 72), (206, 156, 66), (54, 66, 92), (82, 56, 44), (212, 210, 198), (168, 164, 150)


# ---------------------------------------------------------------- what is on a sheet. d: where to draw, w and h: its size in units, g: its chances. Places from its lower left corner
class Sheet_:
    def __init__(s, w, h, paper, seed): s.w, s.h, s.g = w, h, np.random.default_rng(seed); s.im = Image.new('RGB', (round(w * POINTS), round(h * POINTS)), paper); s.d = ImageDraw.Draw(s.im)
    def at(s, q): return [(x * POINTS, (s.h - y) * POINTS) for x, y in q]
    def shape(s, q, c): s.d.polygon(s.at(q), fill=c)
    def field(s, x, y, c): s.shape([(x[0], y[0]), (x[1], y[0]), (x[1], y[1]), (x[0], y[1])], c)
    def line(s, a, e, wide, c): s.d.line(s.at((a, e)), fill=c, width=max(1, round(wide * POINTS))); [s.round_(p, wide / 2, c) for p in (a, e)]
    def round_(s, p, r, c, k=1.): (x, y), = s.at([p]); r *= POINTS; s.d.ellipse((x - r, y - r * k, x + r, y + r * k), fill=c)
    def sign(s, x, y, size, c, upright=True):
        """Some strokes in a square field that are meant to look like a sign from afar. They follow chance, so they mean nothing."""
        g, t = s.g, size * .15; rows = np.sort(g.choice(4, int(g.integers(2, 4)), False)) * .26 + .12
        for v in rows: a = g.uniform(0, .22); s.line((x + a * size, y + v * size), (x + (1 - g.uniform(0, .25)) * size, y + (v + g.uniform(-.03, .06)) * size), t, c)
        for u in g.choice((.2, .5, .78), int(g.integers(1, 3)), False): lo = g.uniform(0, .35); s.line((x + u * size, y + lo * size), (x + (u + g.uniform(-.06, .06)) * size, y + g.uniform(.7, 1) * size), t, c)
        if g.uniform() < .6: s.line((x + .45 * size, y + .42 * size), (x + g.choice((.02, .98)) * size, y + .02 * size), t, c)
    def signs(s, x, y, size, n, c, step=1.25, down=False): [s.sign(x + (0 if down else i * size * step), y - (i * size * step if down else 0), size, c) for i in range(n)]
    def small(s, x, y, c, row=.62):
        """Lines of small writing, too small to be read: short dashes"""
        v = y[1]
        while v > y[0]:
            u = x[0]
            while u < x[1] - .2: l = s.g.uniform(.18, .6); s.line((u, v), (min(u + l, x[1]), v), .2, c); u += l + .32
            v -= row
    def head(s, x, y, r, c, face=None, cap=True, look=1):
        """Head and shoulders, half turned. face: the light on his face, if there is any."""
        q = lambda *p: [(x + look * a * r, y + b * r) for a, b in p]
        s.shape(q((-2.1, -2.6), (-1.9, -1.35), (-.6, -.85), (.55, -.85), (1.7, -1.3), (2., -2.6)), c); s.shape(q((-.5, -1.1), (-.55, 0), (.5, 0), (.45, -1.1)), c); s.round_((x, y + .25 * r), r * .88, c, 1.18)
        if face: s.shape(q((.1, .75), (.62, .6), (.72, .2), (.86, -.05), (.7, -.2), (.66, -.5), (.35, -.66), (.05, -.4), (-.05, .1)), face); s.shape(q((.3, .28), (.62, .28), (.6, .14), (.3, .14)), c)
        if cap: s.shape(q((-1.02, .55), (-1., 1.15), (-.5, 1.5), (.5, 1.48), (.95, 1.1), (.95, .78), (1.35, .6), (1.3, .46), (.2, .6)), c)
    def worker(s, x, y, r, c, look=1):
        """One who lifts an arm: seen from below, as on the old ones"""
        q = lambda *p: [(x + look * a * r, y + b * r) for a, b in p]
        s.shape(q((-1.5, -4), (-1.35, -1.4), (-1.1, -.9), (1.05, -.9), (1.35, -1.4), (1.3, -4)), c); s.head(x, y, r * .62, c, cap=True, look=look); s.shape(q((.75, -.95), (1.9, .9), (1.75, 2.1), (2.25, 2.35), (2.6, 1.), (1.35, -1.5)), c); s.shape(q((1.6, 2.), (1.62, 2.65), (2.2, 2.85), (2.5, 2.3)), c); s.shape(q((-1.1, -1.), (-2., -2.4), (-1.5, -3.3), (-1.05, -2.9), (-1.35, -2.3), (-.8, -1.6)), c)
    def works(s, y, c, high=3.):
        """Halls and chimneys along the horizon, with smoke"""
        x = 0.
        while x < s.w:
            w = s.g.uniform(1.2, 2.4); h = s.g.uniform(.3, .6) * high; s.shape([(x, y), (x, y + h), (x + w * .5, y + h * 1.25), (x + w, y + h), (x + w, y)], c)
            if s.g.uniform() < .6: u = x + s.g.uniform(.2, w - .2); s.field((u, u + .42), (y, y + high * s.g.uniform(.8, 1.1)), c)
            x += w

def sheet(kind, w, h, seed):
    """One sheet, new: a picture of w by h units"""
    if kind == 'leader': s = Sheet_(w, h, OCHRE, seed); s.field((0, w), (0, h * .24), RED); s.head(w * .5, h * .62, w * .21, BROWN, (222, 176, 112)); s.signs(w * .1, h * .05, h * .14, int(w * .8 / (h * .175)), CREAM)
    elif kind == 'worker': s = Sheet_(w, h, RED, seed); s.shape([(0, h * .2), (w, h * .46), (w, h), (0, h)], (204, 72, 42)); s.worker(w * .42, h * .6, w * .17, (44, 34, 34)); s.field((0, w), (0, h * .2), CREAM); s.signs(w * .08, h * .035, h * .13, int(w * .84 / (h * .163)), CRIMSON)
    elif kind == 'three': s = Sheet_(w, h, PALE, seed); s.field((0, w), (h * .78, h), CRIMSON); s.signs(w * .06, h * .81, h * .15, int(w * .9 / (h * .19)), CREAM); [s.head(w * u, h * v, h * .15, c, f) for u, v, c, f in ((.78, .5, MOSS, None), (.5, .47, NAVY, (190, 150, 112)), (.24, .42, BROWN, (206, 166, 122)))]
    elif kind == 'works': s = Sheet_(w, h, (176, 176, 152), seed); s.field((0, w), (h * .62, h), (202, 186, 140)); s.works(h * .3, MOSS, h * .55); s.field((0, w), (0, h * .3), CRIMSON); s.signs(w * .06, h * .05, h * .2, int(w * .88 / (h * .25)), CREAM)
    elif kind == 'band': s = Sheet_(w, h, RED, seed); s.signs(h * .3, h * .17, h * .66, int((w - h * .5) / (h * .82)), (232, 214, 170))
    elif kind == 'upright': s = Sheet_(w, h, CRIMSON, seed); s.signs(w * .17, h - w * .9, w * .66, int((h - w * .25) / (w * .825)), (226, 202, 150), down=True)
    elif kind == 'large': s = Sheet_(w, h, CREAM, seed); s.signs(w * .06, h * .3, h * .56, int(w * .92 / (h * .68)), MOSS, 1.2); s.small((w * .06, w * .94), (h * .08, h * .22), BROWN)
    elif kind == 'notice': s = Sheet_(w, h, (226, 220, 202), seed); s.signs(w * .1, h * .8, h * .14, int(w * .84 / (h * .175)), RED); s.small((w * .09, w * .91), (h * .08, h * .74), (88, 84, 84))
    elif kind == 'blue': s = Sheet_(w, h, PALE, seed); s.signs(w * .1, h * .57, h * .3, int(w * .86 / (h * .375)), NAVY); s.signs(w * .1, h * .16, h * .3, int(w * .86 / (h * .375)), NAVY)
    else: s = Sheet_(w, h, {'old': (164, 148, 118), 'older': GREY}[kind], seed); s.small((w * .1, w * .9), (h * .1, h * .9), (132, 120, 100), .9)
    return s.im

def soft(shape, size, seed):
    """Uneven fields of one size, 0 to 1"""
    g = np.random.default_rng(seed); h, w = shape; a = Image.fromarray((g.uniform(0, 1, (max(2, round(h / size)) + 2, max(2, round(w / size)) + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); return np.asarray(a) / 255.
def pasted(on, mask, kind, x, y, w, h, turn, torn, seed):
    """One sheet on the others: where it is torn its white fibre shows, and its edge throws a little shade on what is below. torn: the corners that have come off (bl, br, tr, tl), as parts of its shorter side."""
    im = np.asarray(sheet(kind, w, h, seed)) / 255.; H, W = im.shape[:2]; v, u = np.mgrid[0:H, 0:W] / POINTS; v = h - v; far = np.minimum.reduce([u, w - u, v, h - v]); rough = (soft((H, W), .55 * POINTS, seed) - .5) * .5 + (soft((H, W), .2 * POINTS, seed + 1) - .5) * .22
    for (a, b), t in zip(((u, v), (w - u, v), (w - u, h - v), (u, h - v)), torn):
        if t: far = np.minimum(far, (a * (1 + .5 * ((seed * 7 + int(t * 50)) % 3 - 1)) + b) * .75 - t * min(w, h) + 1.5 * rough)
    far = far + .5 * rough; there = np.clip((far - .02) / .09, 0, 1); fibre = np.exp(-((far - .1) / .13) ** 2) * (rough > -.08); dirt = soft((H, W), 1.7 * POINTS, seed + 2) * .6 + soft((H, W), .5 * POINTS, seed + 3) * .4; fold = np.abs((u / w * 2 + .5) % 1 - .5) * w / 2
    im = im * (.80 + .3 * dirt)[..., None] * (1 - .1 * np.exp(-(fold / .1) ** 2))[..., None]; im = im + (np.array((.80, .77, .69)) - im) * np.clip(.8 * fibre + .5 * (dirt > .74) * (rough > .05), 0, 1)[..., None]
    part = Image.fromarray((np.dstack([np.clip(im, 0, 1), there]) * 255).astype(np.uint8), 'RGBA').rotate(turn, Image.BICUBIC, True); at = (round(x * POINTS - part.width / 2), round(on.height - y * POINTS - part.height / 2)); shade = Image.new('L', on.size); shade.paste(part.getchannel('A'), (at[0] + 2, at[1] + 5)); shade = np.asarray(shade.filter(ImageFilter.GaussianBlur(5))) / 255.
    a = Image.fromarray((np.asarray(on) * (1 - .55 * shade[..., None])).astype(np.uint8)); a.paste(part.convert('RGB'), at, part.getchannel('A')); m = Image.new('L', on.size); m.paste(part.getchannel('A'), at); return a, np.maximum(mask, np.asarray(m))

# For each cluster: how wide and high it is, and its sheets: what, its middle, its size, how it is turned, its torn corners (lower left, lower right, upper right, upper left)
CLUSTERS = [
    (21, 12.4, [('old', 5, 6, 8.5, 9, 3, (0, 0, .3, 0)), ('works', 14.2, 7.6, 10.4, 7, -2, (0, .2, 0, 0)), ('leader', 5.8, 6.4, 7.2, 10.2, -1.5, (.22, 0, 0, .3)), ('band', 13, 2.8, 13.4, 2.9, 1.2, (0, .3, 0, 0))]),
    (14, 12.6, [('older', 9, 8.2, 8, 7, -5, (0, 0, .35, 0)), ('notice', 4.6, 7, 6.6, 8.6, 2.5, (0, 0, 0, .34)), ('worker', 9.4, 5.6, 7.4, 9.6, -2.2, (0, .2, .24, 0))]),
    (18, 9.4, [('large', 6.4, 5.4, 11, 6, 1.6, (0, 0, 0, .3)), ('old', 14.2, 4.8, 6, 6.6, -4, (0, .3, 0, 0)), ('band', 11, 6.4, 12, 2.6, -2.4, (0, 0, .35, 0)), ('blue', 13.6, 2.9, 7, 4.2, 2, (.3, 0, 0, 0))]),
    (8.4, 12, [('older', 4.6, 7.4, 6.2, 7.4, 6, (0, 0, .3, 0)), ('upright', 3.2, 6, 3.2, 11, 1.4, (.3, 0, 0, 0)), ('notice', 6, 4, 4, 5.4, -4, (0, .36, 0, 0))]),
    (16, 11, [('blue', 11.6, 7.2, 7.6, 5.6, 3, (0, 0, .36, 0)), ('three', 6.9, 5.4, 12.2, 8.4, -1.6, (.24, 0, 0, 0)), ('old', 13.2, 2.8, 4.6, 4.4, -7, (0, .4, 0, 0))]),
    (11, 7.6, [('old', 3.6, 4.4, 6, 5.6, -4, (0, 0, 0, .4)), ('large', 6.6, 4, 7.6, 4.8, 2.2, (0, .28, 0, 0)), ('band', 4.6, 1.7, 7.6, 2.2, -2, (0, 0, .3, 0))]),
    (19, 11.8, [('older', 15, 6, 6.4, 8, 4, (0, .3, .2, 0)), ('notice', 9.2, 7.2, 6, 7.6, -3, (0, 0, .3, 0)), ('leader', 3.9, 6.2, 6.4, 9, 2.6, (0, 0, 0, .3)), ('band', 11.6, 3.2, 13, 3., -1.2, (0, .24, 0, 0)), ('works', 14.6, 8.4, 7.2, 4.6, 2, (.2, 0, 0, 0))]),
    (9.6, 10.4, [('blue', 5.6, 7.4, 6.6, 4.8, -5, (0, 0, .3, 0)), ('worker', 4.2, 4.9, 6.6, 8.8, 2, (.3, 0, 0, 0))]),
    (5.6, 7.2, [('notice', 2.8, 3.6, 5, 6.6, 2.4, (0, .26, 0, 0))]), (4.4, 8.6, [('upright', 2.2, 4.3, 3, 8.2, -2, (0, 0, .3, 0))]), (6.8, 5, [('large', 3.4, 2.5, 6.3, 4.4, -2.6, (.3, 0, 0, 0))])]          # the last three are single small sheets for the gaps
DRAWN = {}
def cluster(i):
    """(colours, how much of a sheet is there), rows from above, POINTS for a unit; the size in units"""
    if i not in DRAWN:
        w, h, sheets = CLUSTERS[i]; on, mask = Image.new('RGB', (round(w * POINTS), round(h * POINTS)), (150, 130, 92)), np.zeros((round(h * POINTS), round(w * POINTS)), np.uint8)
        for k, q in enumerate(sheets): on, mask = pasted(on, mask, *q, 100 * i + 7 * k + 3)
        DRAWN[i] = np.asarray(on) / 255., mask / 255., (w, h)
    return DRAWN[i]
def outline(i, tell=.45):
    """Round all its sheets, as the corners of one flat piece: its lower and its upper edge, without what would be less than `tell` beside the line"""
    _, mask, (w, h) = cluster(i); xs = np.arange(mask.shape[1]); on = mask > .5; full = on.any(0); xs = xs[full]; top = h - on[:, full].argmax(0) / POINTS; low = on[::-1, full].argmax(0) / POINTS
    def fewer(q):
        if len(q) < 3: return q
        a, e = q[0], q[-1]; d = (e - a) / np.linalg.norm(e - a); off = np.abs((q - a) @ np.array((-d[1], d[0]))); k = int(off.argmax()); return [a, e] if off[k] < tell else [*fewer(q[:k + 1])[:-1], *fewer(q[k:])]
    return np.array([*fewer(np.c_[xs / POINTS, low]), *fewer(np.c_[xs / POINTS, top])[::-1]])
