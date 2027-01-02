# The bank (AsianBank): a high tower, nearly round, with a deep notch on two sides, all of it in even bands of pale ribbed metal and dark glass; round its foot a low hall with a blue-green roof
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnbank'); METAL, TEAL, POOL, STONE, ROOF_, DARKER = rgb(182, 182, 190), rgb(56, 76, 78), rgb(56, 84, 90), rgb(172, 168, 172), rgb(150, 146, 136), rgb(72, 94, 92)
GOLDEN = V(1., .97, .66); ROUND = [(-37.7, 11.2), (-25.2, 6.1), (-25.2, -6.1), (-37.7, -11.2), (-15.4, -29.5), (15.4, -29.5), (37.7, -11.2), (25.2, -6.1), (25.2, 6.1), (37.7, 11.2), (15.4, 29.5), (-15.4, 29.5)]; HALL = [(-34, -40), (34, -40), (50, -24), (50, 40), (-50, 40), (-50, -24)]
LEVELS = [13.5 + 8.4 * k for k in range(11)]
def storey(lit, seed, top=False):
    """Below ribs of pale metal, above them dark glass from corner to corner"""
    def f(c, u, v, w, h):
        plaster(METAL if not top else DARKER, seed)(c); ribs = round(w / 2.4); c.col = c.col * (1 - .2 * step(.3, .1, np.abs((u / w * ribs + .5) % 1 - .5) * w / ribs))[:, None]; c.col = c.col * (.93 + .1 * one(np.floor(u / w * ribs), seed))[:, None]
        glazed(c, u, v, (-.1, w + .1, h * .47, h + .1), (round(w / 2.4), 1), TEAL, .22, TEAL * .6, lit, GOLDEN, seed=seed, tone=1.35, rooms=3, shine=1.); c.lay(band(h * .44, h * .48, v, .05), METAL * .6)
    return f
def hall(shop, seed=3):
    def f(c, u, v, w, h):
        plaster(STONE, seed, h, .4)(c); joints(c, (w / 4, u, 0), dark=.2); glazed(c, u, v, (.7, w - .7, 2., h * .62), (4, 1), rgb(54, 62, 72), .3, STONE * .8, .95 if shop else .8, GOLDEN, seed=seed, tone=1.4, rooms=4); c.lay(band(h * .66, h * .74, v, .1), STONE * .72); c.lay(band(-1, .9, v, .1), STONE * .6)
        if shop: c.lay(field(u, v, w * .3, w * .7, 0, h * .62), rgb(42, 46, 54)); glazed(c, u, v, (w * .32, w * .68, .3, h * .58), (2, 1), rgb(60, 72, 80), .3, METAL * .8, 1., PALE, 4)
    return f
TILES = {'a': (storey(.85, 3), None), 'b': (storey(.7, 5), None), 'c': (storey(.45, 8), None), 't': (storey(.18, 6), None), 'h': (hall(False), None), 'H': (hall(True, 5), None)}
def kind(i, j, n, s): return 'abc'[int(dice(i, j, s) * 2.99)] if s < 9 else 't'
BLOCKS = {'hall': Block(HALL, [0, 13.5], lambda i, j, n, s: 'H' if j == n // 2 else 'h', TILES, 11.5, lambda c: (sheet(POOL, POOL * .74, 5, .8)(c), joints(c, (12, c.x, 0), (12, c.y, 0), dark=.14)), plaster(STONE * 1.05, 4), 2., rooms=False),
          'tower': Block(ROUND, LEVELS, kind, TILES, 7.4, sheet(ROOF_, ROOF_ * .74, 4, .6), plaster(DARKER, 4), 2.6, seed=4, inside=rgb(104, 100, 92))}
WOUNDS = {'damaged': dict(tower=[(20, -27, 12, 76)], hall=[(44, -34, 12, 3)]), 'ruin': dict(tower=[(24, -26, 24, 52), (-34, 16, 14, 78)], hall=[(44, -36, 20, 1), (-48, 38, 13, 3)])}
BURNT = {'damaged': [(0, -30, 26, 15), (-28, -20, 22, 13), (30, -18, 30, 13), (30, 18, 24, 14), (0, 30, 30, 14), (-30, 20, 24, 12), (4, 4, 98, 12), (-12, -36, 13, 9), (46, 10, 13, 9)], 'ruin': [(0, -30, 30, 24), (-28, -20, 40, 22), (30, -18, 30, 20), (30, 18, 44, 24), (0, 30, 40, 24), (-30, 20, 50, 22), (4, 4, 98, 18), (-20, -36, 13, 14), (46, 14, 13, 14), (0, -30, 70, 18), (20, 24, 76, 18), (-26, -20, 76, 16)]}

def make(state='whole'):
    b, up = house('cbnbank', state, BLOCKS, WOUNDS, (HALL, None), BURNT.get(state, ()), burns=1.2 if state == 'damaged' else 2.2, colour=STONE * .9)
    if state == 'rubble': strew(b, HALL, 40, 4); return b
    ruin = state == 'ruin'; z = 97.5; pale = plaster(rgb(176, 168, 142), 5)
    if up('tower', 9, -10, 6): b.lean = put((9, -10, z), turned(('x', 8), ('y', -7))) @ put((-9, 10, -z)) if ruin else np.eye(4); b.box((3, 15.8), (-20.6, -1), (z, z + 7.8), lambda c: (pale(c), c.lay(.8 * (np.abs(c.N[:, 2]) < .5) * band(z + 3.4, z + 6.6, c.z, .2) * step(.4, .6, ridges(c.t, 3.2)), DARK), c.lay(.6 * (c.N[:, 2] > .5) * step(4.6, 4.3, np.hypot(c.x - 9.4, c.y + 7)), DARK))); b.box((-11, 3), (-15.4, -10.8), (z, z + 6.6), pale); b.box((-11, -6.8), (-10.8, -3), (z, z + 5.2), pale); b.lean = np.eye(4)
    up('tower', -10, 16, 4) and plant(b, (-9.7, 16.6, z), (9.6, 10.4, 4.6), 0, rgb(150, 144, 122))
    b.hurt and strew(b, HALL, 34 if not ruin else 48, 5, (1.2, 3.2)); return b
