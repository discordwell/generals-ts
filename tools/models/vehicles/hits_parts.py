# Pieces by which one sees from where one plays that a vehicle has been hit, whatever smoke and fire are round it: they change its outline, and its paint stays as light as it was. Each is two units wide or more, since what is smaller is no more than a point there.
from vehicles.kit import *
from vehicles.crusader_parts import NAKED

BRIGHT, PIT = NAKED * 1.7, rgb(9, 8, 8)

def torn_hole(v, M, r, n=6, seed=3, high=1.):
    """A shell has gone in: a black hole, and round it the plate in tongues that stand up, bright inside and on their edges. M: its middle, Z out of the plate. high: how long the tongues are, by r."""
    g = np.random.default_rng(seed); v.round([(-.05, r), (.07, r), (.07, 0)], M @ put(turn=UP), lambda c: (c.lay(c.all, PIT), setattr(c, 'spared', 1.)), 12, w=0)
    def tongue(c): c.lay(c.all, BRIGHT); c.lay(.55 * step(.5, 1.3, c.a) * step(.45, .6, cloud(c.P, .9, seed, 2)), RUST); c.bare, c.spared = c.all, .9; c.lies -= 1
    for a, far, lie in zip(np.linspace(0, 360, n, endpoint=False) + g.uniform(-16, 16, n), g.uniform(.6, 1.15, n) * r * high, g.uniform(38, 74, n)):
        wide = r * .56; v.stack([(0, wide), (0, -wide), (far, -wide * .3), (far * 1.1, wide * .2)], [(-.1, 0), (.12, 0)], tongue, w=0, at=M @ put(turn=about('z', a)) @ put((r * .94, 0, 0), about('y', -lie)))

def open_lid(v, at, r, paint, back=100, way=180, inside=None):
    """A round hatch that somebody has thrown open to get out: a black hole, and its lid upright beside it, pale inside. at: the middle of the hole; way: to which side the lid lies, in degrees from ahead."""
    M = put(at, about('z', way)); v.round([(0, r), (.08, r), (.08, 0)], M @ put(turn=UP), lambda c: (c.lay(c.all, PIT), setattr(c, 'spared', 1.)), 14, w=0)
    def lid(c): paint(c); c.lay((c.LN[:, 0] < -.5) * step(r * .86, r * .78, np.hypot(c.b, c.c)), inside if inside is not None else BRIGHT); c.spared = .8
    v.round([(-.16, 0), (-.16, r * .94), (-.04, r * 1.04), (.2, r * 1.04), (.3, r * .8), (.3, 0)], M @ put((r, 0, .15), about('y', back)) @ put((-r, 0, 0), UP), lid, 14, w=.03)

def hangs(v, hinge, long, high, paint, down=24, out=16, side=1, thick=.24):
    """A plate of the skirt that holds by one corner: its other end has dropped, and it stands off from the side. hinge: its upper corner behind; side: 1 left, -1 right."""
    def skin(c): paint(c); c.lay(.9 * step(.34, .16, c.edge), BRIGHT); c.lay(.5 * (c.LN[:, 1] * side < -.5), DARK); c.spared = .7
    v.box((0, long), (-thick / 2, thick / 2), (-high, 0), skin, w=.05, at=[put(hinge, turned(('y', down), ('x', side * out)))])
