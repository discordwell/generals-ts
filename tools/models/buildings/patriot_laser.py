# The defense of America's laser general: in place of tubes a long round barrel with a head in the army's colour, from which the ray comes, and black pointed fins behind, spread like a claw. It rests on three long black legs, on a plate with a low slotted wall.
from buildings.patriot import *

REPLACES = {'whole': ['ablasertrt'], 'damaged': ['ablasertrt_d'], 'ruin': ['ablasertrt_e']}          # the game has no others for night and snow
Z, PIVOT, AXIS = 1.72, V(-4, 0, 12.92), (0, .2, 14.8)
RED, COPPER, CHROME, PALE, BLACK = rgb(255, 84, 60), rgb(196, 124, 74), rgb(196, 200, 200), rgb(214, 206, 180), rgb(44, 45, 48)

def table(b, lean):
    """An eight-sided table with two dark boxes at its sides"""
    b.on('TURRET01', True, lean)
    def top(c): metal(PALE)(c); q = np.hypot(c.a, c.b - .2); up = c.LN[:, 2] > .9; c.lay(up * .75 * band(2.7, 3.05, q, .07), DARK); joints(c, (40, c.a, 20), (40, c.b, 20.2), dark=0)
    b.stack([(4.05 * math.cos(t), .2 + 3.75 * math.sin(t)) for t in np.radians(np.arange(8) * 45 + 22.5) ], [(8.75, .25), (9.0, 0), (10.2, 0), (10.5, .3)], top, w=.12)
    for s in (1, -1): b.box((-1.25, 1.25), sorted((.2 + s * 3.2, .2 + s * 5.65)), (8.95, 10.3), lambda c: (steel(c), c.lay((c.N[:, 2] > .9) * band(.3, 9, c.edge, .05) * (.3 + .5 * ridges(c.x, .62)), DARK)), w=.16)
def barrel(b, M, holes=(), fins=(0, 1, 2)):
    """holes: (x, y, z, radius) where the barrel and where its head is torn open, as it lies at rest; fins: those that are left"""
    tear = lambda first, n, rough=.8: torn(b, first, [(*(M @ V(*q[:3], 1))[:3], q[3]) for q in holes[n:n + 1]], rough) if holes else None
    b.on('TURRETEL', True, M)
    def leg(c): metal(BLACK)(c); c.lay(.4 * step(.3, .12, c.edge), IRON)                                               # three flat black legs: two up to the front of the barrel, far apart below and near to each other above, and one aslant to its rear. They reach on into the table, so that no gap opens when the barrel rises further
    for s in (1, -1): b.add(solid([[(u, .2 + s * y + d, h) for u, h in ((x - .48, z_ + .54), (x + .48, z_ - .54))] + [(u, .2 + s * y - d, h) for u, h in ((x + .48, z_ - .54), (x - .48, z_ + .54))] for x, y, z_, d in ((-2.75, 1.85, 6.6, .22), (5.9, .85, 14.1, .2))], .1), leg)
    b.add(solid([[(x - u, .2 + d, z_ - h), (x + u, .2 + d, z_ + h), (x + u, .2 - d, z_ + h), (x - u, .2 - d, z_ - h)] for x, z_, u, h, d in ((-.95, 6.9, .62, .3, .34), (-5.3, 14.9, .62, .3, .3))], .1), leg)
    b.round([(-1.5, .5), (1.5, .5)], put((5.3, .2, 13.7), LEFT), metal(BLACK * 1.5), 10, w=.08, fine=.7)
    b.round([(-.5, 1.45), (.5, 1.45)], put((5.1, .2, 14.8)), grey, 16, w=.1)
    b.on('BARREL01', True, M @ put(AXIS))
    def skin(c): metal(TUBE)(c); x = c.a; c.lay(step(-4.6, -4.8, x), PLATE); c.lay(band(-1.03, 1.7, x, .03), CHROME); c.lay(.5 * band(4.9, 5.7, x, .03), TUBE_TOP); joints(c, (40, x, 8.2), dark=.3)
    first = len(b.pieces); b.round([(-7.3, 0), (-7.3, .7), (-7.1, .88), (-4.75, .95), (-4.55, 1.62), (-4.3, 1.72), (-1.3, 2), (-1.05, 1.85), (-1.05, 1.32), (1.7, 1.2), (2.5, 1.18), (5, 1), (5.05, 1.2), (5.6, 1.18), (5.65, .98), (11.9, .55)], put(), skin, 20, w=.1)
    if holes: b.add(lining(lathe([(-4.5, 0), (-4.5, 1.5), (-1.2, 1.8), (-1.2, 0)], 20, .1)), DARK * 1.2, put()); tear(first, 0); b.round([(-4.4, .8), (-1.2, .8)], put(), metal(COPPER), 10, w=0, fine=.6)
    for x in (-.6, .1, .8): b.round([(-.2, 1.2), (-.14, 1.52), (.14, 1.52), (.2, 1.2)], put((x, 0, 0)), steel, 18, w=.05, fine=.7)
    def collar(c): metal(CHROME * .8)(c); c.glow = c.glow + RED * band(-.12, .12, c.a, .04)[:, None]; c.lay(band(-.14, .14, c.a, .03) * (np.hypot(c.b, c.c) > 1.6), DARK)
    b.round([(-.45, 1.1), (-.45, 1.6), (-.3, 1.75), (.3, 1.75), (.45, 1.6), (.45, 1.1)], put((2.1, 0, 0)), collar, 20, w=.06)
    b.on('HOUSECOLOR03', True, M @ put(AXIS))
    def head(c):
        army(c); q = np.hypot(c.b, c.c); c.lay(c.a < 11.25, STEEL * .9); c.lay(.55 * (c.LN[:, 0] < -.3) * step(1.5, 1.05, q), DARK); lens = q < 1.02; spot = np.hypot(q - 1.86, 1.86 * ((np.arctan2(c.c, c.b) / (2 * np.pi) * 5 + .25) % 1 - .5) * 2 * np.pi / 5); c.lay(step(.48, .36, spot) * (c.a > 12), DARK * .7);  c.lay(lens, DARK); c.team = c.team * (1 - lens); eye = step(.74, .66, q) * (c.a > 12.9); c.lay(eye, rgb(168, 60, 52)); c.glow = c.glow + RED * eye[:, None]; c.lies -= 1. * eye; c.rough = c.rough - .4 * eye
    shell = [(10.85, .58), (10.85, .98), (11.2, 1.04), (11.42, 1.7), (11.62, 2.6), (11.75, 2.72), (12.4, 2.36), (12.95, 1.7), (13.1, 1.06), (13.42, .98), (13.42, .76), (13.25, .7), (13.3, 0)]          # closed behind, by a collar into which the barrel goes
    first = len(b.pieces); b.round(shell, put(), head, 22, w=.07)
    if holes: dark = [(11.3, .9), (11.5, 1.65), (11.72, 2.52), (12.36, 2.26), (12.9, 1.6), (12.9, .9)]; torn(b, first, [(*(M @ V(*q[:3], 1))[:3], q[3]) for q in holes[1:]], .6, deep=.25, rim=STEEL * .7); b.add(lining(lathe(dark, 22, 0)), DARK * 1.1, put(), fine=.5); b.round([(11.3, .9), (12.9, .9)], put(), STEEL * .7, 12, w=0, fine=.5)
    if b.state == 'ruin': burnt(b, b.pieces[first:], [(*(M @ put(AXIS) @ V(*q[:3], 1))[:3], q[3], 1) for q in SPOTS], film=.05, team=.9)
    for i in fins:                                                       # each two black blades, out of one edge behind the barrel to two points
        b.on(f'MESH0{i + 1}', True, M @ put(AXIS, about('x', 120 * i)))
        for s in (1, -1): b.hull([(-8.5, -.1), (-5.55, 3.25), (-6.05, .9), (-6.5, -.1)], (-.13, .13), lambda c: (metal(BLACK * .8)(c), c.lay(.55 * step(.26, .1, c.edge), CHROME * .6)), w=.07, at=put(turn=about('x', s * 29)))

WOUND = {'whole': dict(), 'damaged': dict(holes=[(-2.6, -1.2, 16.2, 1.5), (12.1, 2.2, 13.2, 1.7)]), 'ruin': dict(holes=[(-2.9, -.9, 16.2, 2.2), (11.9, -1.75, 13.1, 1.5)], fins=(1, 2))}
SPOTS = [(12., -1.9, -1.9, 1.5), (11.4, 1.6, 1.7, .9), (12.4, .6, 2., .8)]          # where its head has burnt in ruins, along the barrel: at the hole, and two black spots. All the rest keeps the army's colour: one knows it by that
SCARS = [(-5.6, -.9, 14.3, 2.4, 1.4), (-1.6, -1.9, 8.7, 2.1, 1)]          # and its barrel and table, raised
def make(state='whole'):
    b = Building(concrete(BLOCK), state); M = raised(b, ('TURRETEL', 'BARREL01', 'HOUSECOLOR03', 'MESH01', 'MESH02', 'MESH03'), PIVOT, 45, 8.7); hurt = HURT[state]; hurt = hurt | {k: [q for q in hurt.get(k, ()) if q[2] < 12] + more for k, more in (('soot', []), ('burnt', SCARS)) if k in hurt}; plate(b, EDGES[state]); foot(b, hurt, Z); lean = aslant(hurt, Z); table(b, lean); barrel(b, lean @ M @ rolled(hurt, PIVOT), **WOUND[state]); burn(b, hurt, Z); b.on('body'); return b
