# What tells one of China's vehicles from the next: hardly anything, and that is what tells who they are (the owner, 1 January 2027: "agreed on the chinese getting the most uniformity"). One in eight has a fender or a plate that was replaced and
# stands there in bare grey primer, and one in nine carries three spare links of its track, strapped on in a row. All of it is neat. No rings on a barrel: those are for who has earned them.
from vehicles.finds import *

PRIMER, LINK = rgb(164, 162, 152), rgb(92, 86, 76)
def within(x, y, z): return lambda P: all(lo - .06 <= P[:, i].min() and P[:, i].max() <= hi + .06 for i, (lo, hi) in enumerate((x, y, z)))
def fender(v, x, y, z, part='CHASSIS'): repaint(v, within(x, y, z), PRIMER, 'a:2/8', 'a:1', part=part)
def replaced(v, way, at, size, part='CHASSIS', turn=0., **k):
    """A plate that was cut out and replaced: screwed on straight, in primer."""
    v.on(part)
    with choice(v, 'a:1/8'): plate(v, Skin(v).on(way, *at, size, turn, **k), size, PRIMER, 3, rust=.06, square=True)
def links(v, way, at, part='CHASSIS', turn=0., wide=.95, long=1.5):
    """Three spare links side by side: dark steel, two worn bright pads on each, a strap over them."""
    v.on(part); M = Skin(v).on(way, *at, (long, 1.55 * wide), turn)
    def skin(c): up = step(.5, .8, c.LN[:, 2]); c.lay(c.all, LINK); c.lay(up * step(.3, .22, np.abs(np.abs(c.a) - long * .48)) * step(wide * .42, wide * .34, np.abs(c.b)), rgb(150, 142, 126)); c.lay(.5 * step(.55, .7, cloud(c.P, .8, 12, 2)), RUST); c.lies -= .3
    with choice(v, 'b:1/9'):
        v.box((-long, long), (-wide * .45, wide * .45), (0, .34), skin, at=[M @ put((0, (i - 1) * wide, 0)) for i in range(3)], w=.07); v.box((-.14, .14), (-1.5 * wide, 1.5 * wide), (.3, .42), DARK * 1.5, at=[M], w=0, fine=.6)

def battlemaster(v): fender(v, (8.7, 13.4), (5.1, 8.3), (3.4, 6)); links(v, 'z', (-7.2, -6.9))
def gattling(v): replaced(v, 'z', (-8.6, 7.4), (1.9, .9)); links(v, 'z', (3.2, -7.2))
def dragon(v): replaced(v, 'z', (1.3, 9.1), (1.9, 1.2)); links(v, 'z', (1.3, -9.1))
def overlord(v): fender(v, (20.5, 24.6), (4.6, 8.5), (4.8, 6.8)); links(v, 'z', (13.6, -9.0))
def inferno(v): fender(v, (9.4, 15.8), (4.5, 7.8), (2.4, 7.8)); links(v, 'y-', (-7.6, 6.9))
def nukecannon(v): replaced(v, 'z', (-12.5, 8.5), (1.8, 1.2)); links(v, 'z', (-4.2, -8.6))
def ecm(v): replaced(v, 'z', (-4.4, 7.3), (1.9, 1.0), 'CHASIS'); links(v, 'z', (4.6, -7.2), 'CHASIS')
def troopcrawler(v): replaced(v, 'y+', (9.6, 7.0), (2.3, 1.1), 'BOX01')
def dozer_china(v): replaced(v, 'z', (-6.1, 5.3), (1.9, 1.2))
def supplytruck(v): replaced(v, 'z', (10.6, -3.0), (1.9, 1.4), 'NVSSUPPLYTK')
