# The four baskets that hang on the rail of China's war factory and carry scrap from the smelter into the hall: green steel, full of old iron, a handle, and a carriage that runs on the rail. In the game one of them is on its way back below the ground, where nobody sees it.
from buildings.warfactory_china_parts import *

REPLACES = {'whole': ['nbwarfact_a7']}
# Where each hangs on the rail before they move, and how it is turned
AT = {'BASKET01': put((-18.3, 38.7, 15.2)), 'BASKET02': put((-3.7, 35.4, 15.2), turned(('z', -59.7))), 'BASKET03': put((-2.8, 17, 15.2), turned(('z', -90))), 'BASKET04': put((-10.6, 15.7, -48.5), turned(('y', 76.1), ('z', 122.7)))}

def box_(c):
    steel(rgb(112, 142, 74), .4)(c); q = np.minimum(np.abs(np.abs(c.a) - 2.7), np.abs(np.abs(c.b) - 2.7)); c.col = c.col * (1 - .3 * band(-1.15, -.75, c.c, .08) - .3 * band(.75, 1.15, c.c, .08))[:, None]
def iron(c): steel(rgb(136, 134, 128), .6)(c); blotch(c, 1.35, .6, .9, 6, 1.)
def basket(b):
    """About the place on the rail where it hangs."""
    x = .6; b.add(solid([[(x + sx * w, sy * w * 1.03, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w in ((-2.15, 2.4), (2.15, 2.7))], .2), box_, put((0, 0, -5.3))); b.floor(area_(x - 2.3, x + 2.3, -2.35, 2.35), -3.1, DARK * 1.4)
    g = np.random.default_rng(5); b.add(solid([[(s * l, u, v) for u, v in ((-.3, -.25), (.3, -.25), (.3, .25), (-.3, .25))] for s, l in ((-1, 1.5), (1, 1.5))], 0), iron, [put((x + p, q, -3. + h), turned(('y', g.uniform(-16, 16)), ('z', a))) for p, q, h, a in ((-1, .6, .1, 30), (.9, -.9, .1, -35), (.2, 1.2, .25, 75), (.5, .2, .4, 12), (-.9, -1.1, .2, 100))], fine=.8)
    b.round([(-.9, .55), (.9, .55), (.9, 0)], [put((x - .7, -.3, -2.9), turned(('z', 50))), put((x + 1.1, 1.2, -2.9), turned(('z', -20)))], iron, 7, w=0, fine=.7); grey = steel(rgb(172, 174, 170), .25)
    for s in (1, -1): b.add(solid([[(x + a, s * (2.75 + d), z) for a, z in ((-.75, -3.6), (.75, -3.6), (.22, -1.9), (-.22, -1.9))] for d in (0, .25)], .05), grey, fine=.8)
    b.rods([((x, -2.9, -2), (x, 2.9, -2)), ((x, -2.2, -2), (x, 0, -.3)), ((x, 2.2, -2), (x, 0, -.3))], .2, grey, 5); b.box((x - .9, x + .9), (-.75, .75), (-.35, .9), steel(rgb(96, 96, 94), .3), w=.15)
def make(state='whole'):
    b = Building(steel(), state); b.look |= dict(bright=1.05, side=.92)
    for part, M in AT.items(): b.on(part, lean=M); basket(b)
    b.on('body'); apart(b, {'BASKET04': (0, -20, 64)}); return b
