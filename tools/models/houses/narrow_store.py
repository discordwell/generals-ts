# The narrow store (AsianRetailStore02): a small square house of reddish plaster, six low storeys, each side of it boards from the pavement to the roof: a broad yellow or white one under the eaves, bands of red, white and green between the rows of windows, a tall yellow-green one that stands out behind and three small ones in front
from houses.asia_faces import *

REPLACES = replaces('cbnretal02'); WALL, ROOF_, RIM, GLASS__ = rgb(164, 147, 136), rgb(102, 98, 92), rgb(146, 138, 124), rgb(66, 78, 86)
YELLOW, WHITE, RED_, GREEN_, PINK, LIME, BLUE, CREAM = rgb(226, 182, 40), rgb(210, 202, 178), rgb(172, 50, 42), rgb(46, 108, 74), rgb(190, 112, 130), rgb(146, 158, 62), rgb(84, 108, 136), rgb(222, 208, 172)
LEVELS = [0, 9, 17, 25, 33, 41, 52.4]; X, Y = (-15, 14.5), (-14.4, 14.4); LIGHTS = [COOL, PALE, V(.86, 1., .9)]
def storey(n, seed, lit, warm=0, tall=False):
    def f(c, u, v, w, h): old(WALL, WALL * .7, seed, .5, None)(c); glazed(c, u, v, (.5, w - .5, 2.1 if not tall else 1., h - .9), (n, 1), GLASS__ * 1.2, .35, rgb(168, 158, 146), lit, LIGHTS[warm], seed, 1.6, .22, shine=.9, rooms=2); c.lay(band(1.1, 1.8, v, .1), WALL * 1.16)
    return f
def shop(colour, seed, warm=0):
    def f(c, u, v, w, h): plaster(WALL * .8, seed)(c); glazed(c, u, v, (.5, w - .5, .5, 6.4), (3, 1), rgb(70, 84, 90), .3, colour * .8, 1., LIGHTS[warm], seed, 1.6, shine=1.); c.lay(band(6.8, 9.2, v, .1), colour); c.glow = c.glow + colour * (.5 * band(6.9, 8.9, v, .1))[:, None]
    return f
def blind_(c, u, v, w, h): old(WALL, WALL * .68, 6, .6)(c); glazed(c, u, v, (w / 2 - 1.3, w / 2 + 1.3, 2.4, h - 1.6), (2, 1), GLASS__, .3, WALL * 1.1, .3, PALE, 5)
TILES = {'a': (storey(4, 3, .7), None), 'b': (storey(4, 5, .6, 1), None), 'c': (storey(4, 8, .35, 2), None), 'A': (storey(4, 9, .5), cooler(1., .4)), 'n': (blind_, None), 'p': (shop(PINK, 3, 1), None), 'g': (shop(GREEN_, 5), None), 'u': (lambda c, u, v, w, h: old(WALL, WALL * .7, 4, .4)(c), None)}
def kind(i, j, n, s): return 'pg'[(i + j) % 2] if s == 0 else 'u' if s == 5 else 'n' if i == 2 and j == 0 else 'abcA'[int(dice(i, j, s, 9) * 3.99)]
BLOCKS = {'house': Block(oblong(*X, *Y), LEVELS, kind, TILES, 14.6, sheet(ROOF_, ROOF_ * .76, 4, .7, 5., patches=[(4, 12, -12, -5)], stains=[(-6, 3, 7)]), plaster(RIM, 4), 1.4, seed=4, inside=rgb(124, 104, 96))}
WOUNDS = {'damaged': dict(house=[(15, -15, 8, 40)]), 'ruin': dict(house=[(16, -16, 17, 15), (-16, 14, 9, 33)])}
BURNT = {'damaged': [(-6, -15, 26, 7), (15, 5, 20, 7), (4, 15, 33, 7), (-15, -4, 34, 6), (0, 0, 52, 7)], 'ruin': [(-6, -15, 26, 10), (15, 6, 26, 9), (4, 15, 20, 10), (-15, -2, 34, 9), (0, 0, 52, 9)]}

def make(state='whole'):
    b, up = house('cbnretal02', state, BLOCKS, WOUNDS, (oblong(*X, *Y), None), BURNT.get(state, ()), colour=WALL)
    if state == 'rubble': lying(b, -5, -4, 9, 44, 200, 22, 9, YELLOW, RED_, ('discs', 2), 12); lying(b, 8, 6, 9, 30, 40, 18, 7, LIME, GREEN_, 'foot', -10); mound(b, oblong(-13, 12.5, -12.5, 12.5), 10, (WALL, WALL * .6, GREEN_ * .7, CREAM * .7), 3, posts=3, tall=(7, 12)); strew(b, oblong(-14, 13, -13, 13), 26, 3, (.9, 2.4), (WALL, WALL * .5, GREEN_ * .7)); return b
    ruin, whole = state == 'ruin', state == 'whole'; D, mid = {0: (14.5, 0), 1: (-.25, 14.4), 2: (-15, 0), 3: (-.25, -14.4)}, (0, 90, 180, -90)
    def board(side, z, h, colour, ink=None, form=None, wide=26.6, off=0., shine=.8, out=.35): x, y = D[side]; d = V(math.cos(math.radians(mid[side])), math.sin(math.radians(mid[side]))); s = V(-d[1], d[0]); p = V(x, y) + d * out + s * off; sign(b, *p, z, mid[side], wide, h, colour, ink, form, thick=.5, back=STEELY, shine=shine)
    k = .76 if ruin else 1                                               # what is left of a board in the ruin
    if not ruin: board(0, 41.4, 10.4, WHITE, rgb(214, 96, 44), 'foot', 27.4, shine=.9)
    board(1, 41.4, 10.4, CREAM, RED_ * .8, 'side', 27.4, shine=.7); board(2, 41.4, 10.4, YELLOW, RED_, ('discs', 2), 27.6 * k, -3.4 * (k < 1), shine=.95); board(3, 41.4, 10.4, YELLOW * V(1., 1.06, 1.6), RED_, 'foot', 27.6 * k, -3.4 * (k < 1), shine=.7)
    for side, z, h, colour, ink, form in ((0, 31.4, 2.6, RED_, None, None), (0, 15.2, 3.2, BLUE, WHITE, 'side'), (1, 23.6, 2.6, GREEN_, None, None), (1, 15.4, 2.8, RED_, CREAM, 'side'), (2, 31.2, 3.2, RED_, CREAM, 'foot'), (2, 15., 4., GREEN_, YELLOW, 'side'), (3, 23.4, 3., WHITE, GREEN_, 'side'), (3, 15.2, 3.4, RED_, YELLOW, 'foot')):
        if not (ruin and side in (0, 3) and z > 20): board(side, z, h, colour, ink, form, 27.8 if not ruin else 20, 0 if not ruin else 3.6 * (-1 if side in (2, 3) else 1), out=.7)
    if not ruin: flagboard(b, -15, 13.4, 4.2, 180, 7.2, 33.4, LIME, GREEN_, 'foot', shine=.9)
    else: b.lean = put((-15, 10, 22), turned(('x', 13))) @ put((15, -10, -22)); flagboard(b, -15, 10, 4.2, 180, 7.2, 18, LIME, GREEN_, 'foot', shine=.9); b.lean = np.eye(4)
    for i, (q, ink) in enumerate(((GREEN_, WHITE), (WHITE, BLUE), (RED_, YELLOW))):
        if whole or (i < 2 and not ruin): flagboard(b, 14.5, -13.4, 8.6 + 8.6 * i, 0, 6., 7.4, q, ink, 'foot', shine=.9)
    z = 52.4; pale = rgb(162, 158, 146)
    if up('house', -6, 3, 4): plant(b, (-6.8, 3, z), (4.2, 10, 3.6), 0, pale); ducts(b, [(-4.8, 2.7), (4, 2.7), (4, 8)], z, 2.4, 2.4, rgb(178, 180, 174))
    up('house', -7, -8, 3) and skylight(b, (-7.4, -8.4, z), (5, 5), 0, high=1.3, frame=rgb(132, 126, 112)); up('house', 8, -8, 3) and not b.hurt and plant(b, (8, -8.6, z), (4, 3, 1.4), 0, rgb(120, 116, 106)); b.hurt or parapet_casts(b, oblong(*X, *Y), z, 1.4, .9)
    if ruin: sag(b, [(-15, -15, 2), (15, -15, 5), (15, 15, 3), (-15, 15, 1), (-3, -1, 8)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 24, 52.4)
    b.hurt and strew(b, oblong(*X, *Y), 24 if not ruin else 34, 4, (.8, 2.2), (WALL, WALL * .5, SOOT * 1.3)); return b
