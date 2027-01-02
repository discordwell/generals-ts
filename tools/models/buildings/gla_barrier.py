# What the GLA lays across a road: a heap of crates, tyres, planks and old sheets that burns when somebody comes near (long: `barrier`; the pieces of a wall out of it: `wall`, and `hub` where two of them meet), and a trap for tanks, two trestles of steel beams. No button of the game builds them, but maps and packs can.
#   states: barrier, wall, hub, each also _damaged and _ruin; trap
from buildings.gla_parts import *
from vehicles import kit as tank

REPLACES = {kind + more: [f'ubburnbarr{letter}{end}'] for kind, letter in (('barrier', ''), ('wall', 'y'), ('hub', 'x')) for more, end in (('', ''), ('_damaged', '_d'), ('_ruin', '_e'))} | {'trap': ['nbwall']}
SIZE = dict(barrier=(21.5, 7.), wall=(14., 6.4), hub=(9., 6.4))              # half its length, half its width


def trestle(b, y, paint):
    """Two beams that cross, and a foot: a tank that drives onto it hangs in the air"""
    for a, e in (((-8.4, y - 1.2, .2), (5.6, y + .8, 11)), ((8.4, y + 1.4, .2), (-5.4, y - .8, 11))): b.bar(a, e, [(-.95, -.95), (.95, -.95), (.95, .95), (-.95, .95)], paint, w=.2)
def make(state='barrier'):
    kind, _, hurt = state.partition('_'); k = dict(damaged=.55, ruin=.9).get(hurt, 0); b = Building(WOOD, state); b.hurt = bool(hurt); tank.SIZE = 512; b.look |= dict(dusty=.1, deep=.4, bright=.76 - .1 * k); g = np.random.default_rng(len(state) + 3)
    def char(paint): return lambda c: (paint(c), k and c.lay(step(.62 - .36 * k, .74 - .36 * k, cloud(c.P, .24, 6, 3)), CHAR * .8), k and np.subtract(c.lies, .7 * k, out=c.lies))
    if kind == 'trap':
        iron = lambda c: (metal(rgb(132, 134, 138), 4, .4)(c), np.multiply(c.col, (.8 + .4 * cloud(c.P, .4, 3, 3))[:, None], out=c.col), joints(c, (3.1, c.a, 0), dark=.25))
        for y in (-5, 4.6): trestle(b, y, iron)
        b.bar((-.2, -8, 5.9), (.4, 7.2, 6.3), [(-.8, -.8), (.8, -.8), (.8, .8), (-.8, .8)], planks(rgb(196, 160, 110), 1.6), w=.18); b.round([(0, 1.5), (.6, 1.5), (.6, 0)], [along((.3, y, 6), (.3, y + s, 6)) for y, s in ((-3.6, 1), (3.2, -1))], iron, 8, w=.1); bags(b, [(-4, -2), (4, -2)], 2, long=2.7, thick=2.2); return b
    a, w = SIZE[kind]; low = 1 - .35 * (hurt == 'ruin'); n = int(a * w / 9); ash_ = lambda c: (c.lay(c.all, mix(rgb(120, 92, 62), CHAR, min(1, k + .25)), .95), ashes(c, [(0, 0, a * .9, w * .8)], 5, .8) if k else blotch(c, 1.2, .7, .3, 4), np.subtract(c.lies, k, out=c.lies)); b.heap((0, 0, 0), (a, w * .86), 1.5 * low, ash_, 4, 20)
    grain = lambda i: lambda c: (c.lay(c.all, [rgb(178, 132, 82), rgb(150, 110, 70), rgb(184, 120, 74)][i % 3], .9), np.multiply(c.col, (.62 + .76 * cloud(np.c_[c.a * .3, c.b * 2.2, c.c * 2.2], 1., i, 2))[:, None], out=c.col), joints(c, (1.1, np.where(np.abs(c.LN[:, 2]) > .5, c.b, c.c), .5), dark=.35)); coat = lambda i: char(grain(i)); spots = [(-a + 2 + (2 * a - 4) * (i + .5) / n + g.uniform(-1, 1), (w - 3) * (-1) ** i * g.uniform(.3, 1)) for i in range(n)]
    for i, (x, y) in enumerate(spots):
        s = g.uniform(3, 3.9) * low
        if i % 3 == 0: b.box((-s / 2, s / 2), (-s / 2, s / 2), (0, s * .9), sign if k and i in (3, 6) else coat(i), at=[put((x, y, .2 - .5 * k), turned(('x', 14 * k), ('z', g.uniform(0, 90))))], w=.15)
        elif i % 3 == 1: tyres(b, (x, y, .3), 2 if not k else 1, 2.1, 1.35)
        else: tyres(b, (x, y, 1.9 * low), 1, 2.1, 1.35, turned(('y', 20 + g.uniform(-16, 16)), ('z', g.uniform(0, 360))) @ UP)
    for i in range(int(a / 4.4)): x = -a * .8 + 1.6 * a * (i + .5) / int(a / 4.4); b.add([panel(put((x, g.uniform(-2, 2), 3.5 * low), turned(('x', (-1) ** i * g.uniform(24, 42)), ('y', g.uniform(-14, 14)), ('z', g.uniform(-25, 25)))) @ put((0, 0, s * .1)), [(-3.2, -2.4), (3.2, -2.4), (3.2, 2.4), (-3.2, 2.4)], back=s < 0) for s in (1, -1)], char(lambda c, i=i: (c.lay(c.all, (ZINC, RUSTY * 1.15)[i % 2], .6), np.multiply(c.col, (.66 + .5 * ridges(c.a, 1.3))[:, None], out=c.col))))
    for i in range(int(a / 1.9)): x, t = g.uniform(-a * .82, a * .82), g.uniform(-50, 50) + 90 * (i % 2); plain_box(b, (-4.2, 4.2), (-.55, .55), (-.2, .2), coat(i), at=[put((x, g.uniform(-1.6, 1.6), g.uniform(2, 3.9) * low), turned(('y', g.uniform(-26, 26)), ('z', t)))])
    return b
