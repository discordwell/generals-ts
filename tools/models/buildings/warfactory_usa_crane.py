# The crane on the small tower beside the pad of America's war factory: a cabin that turns while something is made, a yellow boom with a tie above it, a rope that swings, a hook below a block in the army's colour. Each part hangs on the game's bone. Broken, it is burnt and has lost panes.
from buildings.warfactory_parts import *

REPLACES = {'whole': ['abwarfact_a1', 'abwarfact_a3'], 'damaged': ['abwarfact_a1d', 'abwarfact_a3d'], 'ruin': ['abwarfact_a1e', 'abwarfact_a3e']}
X, FOOT_, TIP = 39.2, V(39.2, 44.6, 18), V(39.2, 21.8, 33.3)
YELLOW = rgb(192, 160, 74)

def boom(c):
    """Old yellow; in its two sides cut-outs as in a girder, at its end a dark cap"""
    metal(YELLOW)(c); long = math.dist(FOOT_, TIP); u = c.a / 3.4; k = np.abs(u % 2 - 1); high = 1.25 - .45 * c.a / long; side = (np.abs(c.LN[:, 1]) > .6) * (c.a > 2.2) * (c.a < long - 2.6); q = c.c / high; c.lay(side * step(.62, .54, np.abs(q)) * step(.16, .24, np.abs(q * .5 + .5 - k)), rgb(84, 74, 50)); joints(c, (long / 2, c.a, 0), dark=.35, wide=.25); c.lay(step(long - 1.9, long - 1.7, c.a), DARK * 1.5)
def make(state='whole'):
    b = Building(metal(SILVER * .9), state, pages=1); b.look |= dict(bright={'whole': 1., 'damaged': .96, 'ruin': .92}[state], dusty=0); b.soot = {'whole': [], 'damaged': [(40, 47, 23, 4), (39, 30, 27, 3)], 'ruin': [(40, 46, 20, 5), (39, 33, 26, 4), (39, 22, 33, 3)]}[state]; steel, black = metal(STEEL_), metal(DARK * 1.6)
    b.on('NGON03'); b.round([(0, 0), (0, 4.1), (1.3, 4.1), (1.3, 0)], put((X - .1, 43.5, 15.2), UP), steel, 20); b.stack(box(35.1, 43.1, 40.1, 47.3), [(16.4, 0), (17.6, 0), (18.4, .4)], lambda c: (metal(YELLOW)(c), stripes(c, band(16.6, 17.5, c.z) * (c.y > 44), 1.5)))
    # The cabin on its right side, glass in front and beside
    b.hull([(40.2, 18.2), (45, 18.2), (45, 22.6), (41, 22.6), (39.8, 20.6)], (-1.35, 1.35), lambda c: (metal(YELLOW)(c), c.lay((c.edge > .32) * ((c.a < 41.2) | (np.abs(c.b) > 1.2) * (c.a < 43.8)) * (c.z > 19.6), mix(rgb(40, 50, 56), rgb(110, 128, 136), step(19.5, 23, c.z))), c.__dict__.update(glow=c.glow + LAMP * .8 * ((c.edge > .32) * (c.a < 41.2) * (c.z > 19.6))[:, None])), at=np.array([[0, -1, 0, 41.7], [1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]]))
    b.on('NGON20'); b.bar((35.9, 45.2, 0), (40.2, 45.2, 0), [(2.6, 18), (2.6, 23), (1.6, 24.5), (-1.6, 24.5), (-2.4, 23.4), (-2.4, 18)], lambda c: (metal(SILVER * .9)(c), joints(c, (2.2, c.x, 0), dark=.25), c.lay((np.abs(c.N[:, 1]) > .8) * band(19, 22, c.z) * (.35 + .4 * ridges(c.z, .9)), DARK)))
    b.box((36.3, 39.8), (47, 47.9), (16.8, 21.5), lambda c: (steel(c), stripes(c, c.N[:, 1] > .5, 1.6)))
    b.on('LINE10'); M = along(FOOT_, TIP); long = math.dist(FOOT_, TIP); b.add(solid([[(x, y * w, z * h) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for x, w, h in ((0, 1.15, 1.3), (3, 1.2, 1.5), (long, .8, .85))], .2), boom, M); b.round([(-.5, 0), (-.5, 1.1), (.5, 1.1), (.5, 0)], put(TIP + V(0, .5, -.6), about('x', 0)), black, 14, w=.1)
    b.on('CYLINDER61'); b.rod((38.7, 45.6, 23.9), (38.7, 22.4, 34), .32, black, 6)
    b.on('ROPE'); top, end = V(39.1, 22.3, 32), V(40.1, 22.1, 22.2); b.rods([(top + V(s * .3, 0, 0), end + V(s * .3, 0, 0)) for s in (1, -1)], .17, black, 5)
    b.on('HOUSECOLOR02'); K = along(end, top); b.add(solid([[(x, y * r, z * r) for y, z in ((1, .5), (.5, 1), (-.5, 1), (-1, .5), (-1, -.5), (-.5, -1), (.5, -1), (1, -.5))] for x, r in ((-3, 1.1), (-2.2, 1.7), (-.4, 1.7), (.6, 1.))], .2), colour, K); skyward(b, len(b.pieces) - 1)
    b.on('HOOK'); h = [(0, -2.8), (0, -4.2), (-.7, -5), (-1.5, -6), (-1.1, -7.2), (.1, -7.6), (1.2, -7), (1.5, -5.9)]; b.tube([K @ V(z, y, 0, 1) for y, z in h][0:0] or [(K @ np.array((z, y, 0, 1.)))[:3] for y, z in h], .42, metal(rgb(170, 168, 160)), 7)
    b.on('body'); return b
