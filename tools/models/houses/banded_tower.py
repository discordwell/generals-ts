# The bank (AsianBank): a high tower, nearly round, with a deep notch on two sides, all of it in even bands of pale ribbed metal and dark glass; round its foot a low hall with a blue-green roof
from houses.asia_faces import *

SIZE = 1024; REPLACES = replaces('cbnbank'); METAL, TEAL, POOL, STONE, ROOF_, DARKER = rgb(182, 182, 190), rgb(56, 76, 78), rgb(56, 84, 90), rgb(172, 168, 172), rgb(142, 140, 132), rgb(72, 94, 92)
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
BLOCKS = {'hall': Block(HALL, [0, 13.5], lambda i, j, n, s: 'H' if j == n // 2 else 'h', TILES, 11.5, sheet(POOL, POOL * .78, 5, .5, 12., joint=.24), plaster(STONE * 1.05, 4), 2., rooms=False),
          'tower': Block(ROUND, LEVELS, kind, TILES, 7.4, sheet(ROOF_, ROOF_ * .82, 4, .7, 7., patches=[(-24, -12, -16, 4), (18, 26, 8, 20)], stains=[(10, -8, 11), (-10, 17, 7)]), plaster(DARKER, 4), 2.6, seed=4, inside=rgb(104, 100, 92), rooms=False)}
WOUNDS = {'damaged': dict(tower=[(20, -27, 12, 76)], hall=[(44, -34, 12, 3)]), 'ruin': dict(tower=[(24, -26, 24, 52), (-34, 16, 14, 78)], hall=[(44, -36, 20, 1), (-48, 38, 13, 3)])}
BURNT = {'damaged': [(-8, -30, 14, 22), (14, -29, 15, 15), (35, -11, 14, 20), (8, 30, 15, 22), (-14, 30, 14, 15), (-36, 11, 14, 18), (-34, -14, 15, 18), (30, 18, 50, 12), (4, 4, 98, 13), (40, 20, 13.5, 12)], 'ruin': [(-8, -30, 15, 22), (34, -12, 16, 22), (8, 30, 16, 22), (-35, 13, 15, 20), (-34, -14, 16, 17), (28, 20, 58, 14), (-22, 24, 66, 13), (4, 4, 98, 19), (-20, -38, 12, 10), (42, 20, 13.5, 12)]}

def make(state='whole'):
    b, up = house('cbnbank', state, BLOCKS, WOUNDS, (HALL, None), BURNT.get(state, ()), grime=2.3 if state == 'ruin' else 1.2, panes=1.8 if state == 'ruin' else 1., colour=STONE * .9)
    if state == 'rubble':                                                # the tower lies within its hall, a black hill higher than what is left of the walls
        mound(b, [(-32, -37), (32, -37), (47, -22), (47, 37), (-47, 37), (-47, -22)], 24, (rgb(214, 211, 204), rgb(176, 172, 164), TEAL * 1.3, rgb(206, 198, 184), rgb(112, 102, 92)), 4, posts=8, rust=rgb(78, 46, 36), tall=(20, 31), peak=(-2, 2), steep=.5, grain=1.45, ash=.5, full=.95)          # pale broken concrete on black ash, as people know it from above
        for x, y, z, l, t, p in ((-20, -10, 20, 26, 30, 30), (18, 14, 19, 24, 200, 36), (14, -20, 15, 20, 110, 24)): b.add([panel(np.eye(4), oblong(-l / 2, l / 2, -8, 8)), panel(put((0, 0, -.6)), oblong(-l / 2, l / 2, -8, 8), (), True)], lambda c: storey(0., 3)(c, c.a % 7.4, (c.b + 8) % 8, 7.4, 8), put((x, y, z), turned(('x', p), ('z', t))), fine=.8)
        plant(b, (8, 2, 24), (11, 15, 6), 30, rgb(150, 146, 128)); strew(b, HALL, 50, 4, (1.3, 3.8), (METAL * .8, STONE * .6, SOOT * 1.3)); return b
    ruin = state == 'ruin'; z = 97.5; pale = plaster(rgb(184, 178, 156), 5); parapet_casts(b, ROUND, z, 2.6, 1.1, [(q[0], q[1], q[2]) for q in WOUNDS.get(state, {}).get('tower', ())])
    if up('tower', 9, -10, 6):
        b.lean = put((9, -10, z), turned(('x', 8), ('y', -7))) @ put((-9, 10, -z)) if ruin else np.eye(4)
        throws(b, (9.4, -10.8, z), (12.8, 19.6, 7.4)); throws(b, (-4, -13, z), (13, 4.4, 4.8)); b.box((3, 15.8), (-20.6, -1), (z, z + 7.4), lambda c: (pale(c), c.lay(.8 * (np.abs(c.N[:, 2]) < .5) * band(z + 3, z + 6.2, c.z, .2) * step(.4, .6, ridges(c.t, 3.2)), DARK), c.lay(.62 * (c.N[:, 2] > .5) * step(4.6, 4.3, np.abs(c.x - 9.4)) * step(3.3, 3., np.minimum(np.abs(c.y + 15), np.abs(c.y + 6.6))) * (.6 + .4 * ridges(c.y, 1.3)), rgb(70, 68, 62))))
        ducts(b, [(3, -13), (-9, -13), (-9, -3)], z, 4.6, 4.8, rgb(206, 208, 208)); b.lean = np.eye(4)
    if up('tower', -10, 16, 4): coolers(b, (-9.7, 16.6, z), 2, 5.4, 0, 4.4, rgb(178, 172, 152)); throws(b, (-9.7, 16.6, z), (10.8, 5.2, 4.4)); up('tower', 16, 12, 3) and skylight(b, (16, 13, z), (5, 7), 20)
    b.hurt and strew(b, HALL, 44 if not ruin else 54, 5, (1.2, 3.6), (METAL * .9, STONE * .6, SOOT * 1.3)); return b
