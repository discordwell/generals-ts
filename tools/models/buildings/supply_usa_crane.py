# The crane on the dock of America's supply center, which lifts crates from the pad to the belts while a helicopter unloads: a silver cabin that turns, an orange boom, a trolley with its rope, a block in the army's colour with two claws, and the crates it moves. Each part hangs on the game's bone. The game has the same one in all states.
from buildings.airfield_usa_parts import *

REPLACES = {'whole': ['absupplyct_a8', 'absupplyct_a7']}
X, ROPE, ORANGE, CLAW = -5.6, -9.34, rgb(214, 124, 44), rgb(206, 208, 202)
steel = metal(STEEL_)

def boom(c):
    """Orange; in its two sides and above cut-outs as in a girder, at its end a dark cap"""
    metal(ORANGE)(c); way = 3.4 - c.y; u = way / 2.6; k = np.abs(u % 2 - 1); side = np.abs(c.N[:, 2]) < .5; long = (way > 5.8) * (way < 25); q = (c.z - 16.3) / .62; c.lay(side * long * step(.6, .5, np.abs(q)) * step(.14, .22, np.abs(q * .5 + .5 - k)), rgb(92, 62, 36)); joints(c, (13.2, way, 5.4), dark=.35, wide=.2); c.lay(step(25.3, 25.5, way), DARK * 1.5); stripes(c, band(4.4, 5.3, way), 1.2, c.x + c.z + c.y)
def cabin(c): metal(SILVER * .74)(c); joints(c, (1.25, c.y, 3.4), dark=.3); side = np.abs(c.N[:, 2]) < .5; c.lay(side * step(15.2, 15., c.z) * step(.25, .4, c.edge) * (.35 + .5 * ridges(c.z, .8)), DARK)
def wood(c): planks(rgb(204, 188, 124), 1.15)(c)

def crate(b, part, at, turns):
    b.on(part, lean=put(at, turned(*turns))); frame, size = rgb(222, 206, 146), (6.7, 4.2, 3.3)
    def side(c): wood(c); q = [np.abs(c.a) - size[0] / 2, np.abs(c.b) - size[1] / 2, np.abs(c.c) - size[2] / 2]; n = np.abs(c.LN).argmax(1); far = np.stack([np.where(n == i, 9., -q[i]) for i in range(3)], -1).min(1); k = step(.75, .65, far); c.lay(k, frame); c.col = c.col * (1 - .4 * np.exp(-((far - .72) / .12) ** 2))[:, None]; u = np.where(n == 0, c.b / size[1], c.a / size[0]); v = np.where(n == 2, c.b / size[1], c.c / size[2]); x = np.abs(np.abs(u) - np.abs(v)) * 2.6; c.lay((1 - k) * step(.42, .32, x), frame * .97)
    b.box((-size[0] / 2, size[0] / 2), (-size[1] / 2, size[1] / 2), (0, size[2]), side, w=.16, fine=1.3)

def make(state='whole'):
    b = Building(metal(SILVER * .9), state, pages=1); b.look |= dict(bright=1., dusty=0)
    b.on('BOX28'); b.bar((X, 3.4, 0), (X, 8.3, 0), [(1.5, 13.8), (1.7, 16.2), (1.1, 17), (-1.1, 17), (-1.7, 16.2), (-1.5, 13.8)], cabin); b.round([(0, 1.5), (.5, 1.5), (.5, 0)], put((X, 5.5, 13.5), UP), steel, 16)
    b.on('BOX47'); ring = lambda y, w, h: [(X + s * w / 2, y, z) for s, z in ((-1, 16.35 - h), (1, 16.35 - h), (1, 16.35 + h), (-1, 16.35 + h))]; b.add(solid([ring(3.4, 2.9, .5), ring(-1.8, 1.45, .5), ring(-23.1, .95, .42)], .12), boom, fine=1.4)
    b.on('NGON01'); b.box((X - .85, X + .85), (ROPE - 1, ROPE + 1), (15.15, 15.85), steel, w=.1); b.rod((X, ROPE, 9.5), (X, ROPE, 15.5), .17, IRON * .6, 6)
    b.on('NGON10'); b.rod((-5.75, ROPE - .03, 12.8), (-5.65, ROPE, 15.9), .17, IRON * .6, 6)
    b.on('HOUSECOLOR03'); b.round([(-1.45, .5), (-.9, 1.55), (.55, 1.75), (1.1, 1.1), (1.45, .5), (1.45, 0)], put((-5.78, ROPE, 13.1), UP), colour, 8, w=.16)
    claw = [(.2, 12.9), (1.5, 13.15), (3.2, 11.9), (3.85, 10), (3.3, 8.6), (1.5, 7.6), (1.3, 8.1), (2.5, 9.2), (2.8, 10.1), (2.4, 11.2), (1.2, 12.0), (.3, 11.9)]
    for part, s in (('BOX708', -1), ('BOX709', 1)): b.on(part); b.bar((-6.25, ROPE, 0), (-5.35, ROPE, 0), [(s * y, z) for y, z in claw][::s], metal(CLAW), w=.12)
    for part in ('BOX48', 'BOX02'): crate(b, part, (-5.95, -9.3, 8.1), (('y', 4),))
    crate(b, 'BOX01', (15.76, -12.95, .82), (('y', 3.4), ('z', 51)))
    b.on('body'); return b
