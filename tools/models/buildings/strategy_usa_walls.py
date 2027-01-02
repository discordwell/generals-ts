# The plan to hold the line: round America's strategy center a wall of concrete rises (WALL), before it a bank of sandbags (BOX03), a ring of sandbags on the roof of the block behind (BOX04), and a gate of steel (GATE). Each lies at rest below, where the game's bones are, and is lifted by them.
from buildings.strategy_usa import *
from buildings.strategy_parts import at_rest, bank, veil

REPLACES = {'whole': ['abstrategy_a7']}
RISE = {'WALL': 6.69, 'BOX03': 10.03, 'BOX04': 27.88, 'GATE': 23.97}      # so far each comes up
BAG = rgb(176, 168, 140)

def make(state='whole'):
    b = Building(stone, state, pages=1); low = b.on; b.look |= dict(dusty=0)
    low('WALL'); corners = [(56, 21.3), (56, 32.3), (-54.5, 32.3), (-54.5, -39.4), (56, -39.4), (56, -5.3)]; places = []
    for (x, y), (u, v) in zip(corners, corners[1:]):                     # slabs of concrete side by side, as they are set down by a crane
        long = math.dist((x, y), (u, v)) + 2; n = round(long / 6.2); d = V(u - x, v - y) / (long - 2); M = turned(('z', math.degrees(math.atan2(d[1], d[0])))) @ np.diag([long / n / 6.2, 1, 1]); places += [put((*(V(x, y) + d * ((i + .5) * long / n - 1)), 0), M) for i in range(n)]
    places = places[30:] + places[:30]; slab_ = lambda c: (concrete(SAND * 1.06, None, 8.6, 7)(c), c.lay(.5 * (c.LN[:, 2] < .5) * band(7.1, 7.9, c.c, .1), FOOT * .8), c.lay(.3 * step(2.4, 0, c.c), FOOT * .6), veil(c, .68, 2))
    for k in range(3): b.add(solid([[(x, y, z) for x, y in ((-3.1, -1 + q), (3.1, -1 + q), (3.1, 1 - q), (-3.1, 1 - q))] for z, q in ((-.6, 0), (8.9, .3))], .05), lambda c, k=k: (slab_(c), np.multiply(c.col, (.985, 1, 1.015)[k], out=c.col)), places[k::3])
    for y in (18.4, -5): b.box((54.9, 57.05), (y, y + 2.2), (-.6, 8.9), metal(DARKSTEEL * 1.2), w=.2)
    low('BOX03'); bank(b, [(63.8, 26.6), (63.8, 40.8), (-62.6, 40.8), (-62.6, -46.9), (63.8, -46.9), (63.8, -3.7)], 1.2, 5, 1.2, .6, 4.3, paint=BAG, seed=3)
    low('BOX04'); bank(b, [(-46.6, -31.4), (-18.5, -31.4), (-18.5, 24.5), (-46.6, 24.5)], 19.3, 4, 1.22, .68, 4.7, paint=BAG, back=3.4, closed=True, seed=8)
    low('GATE')
    def gate(c): metal(rgb(104, 106, 102))(c); c.col = c.col * (.86 + .2 * ridges(c.y, 1.5))[:, None]; z = c.z; stripes(c, band(.9, 2.4, z), 1.6, c.y + c.z); c.lay(band(8.3, 8.7, z) * .6, DARK)
    b.box((54.3, 55.5), (2.7, 19.5), (0, 9.3), gate, w=.2); [b.box((54, 55.9), (2.6, 19.6), (z, z + .8), metal(DARKSTEEL * 1.3), w=.15) for z in (.05, 4.6, 8.6)]; [b.box((54, 55.9), (y, y + .9), (0, 9.4), metal(DARKSTEEL * 1.3), w=.15) for y in (2.6, 10.7, 18.7)]
    b.on('body'); return at_rest(b, {part: put((0, 0, -q)) for part, q in RISE.items()})
