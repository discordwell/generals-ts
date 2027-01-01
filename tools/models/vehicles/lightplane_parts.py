# What the two small planes have in common: a cabin of flat panes that is closed all round, and what is burnt out of them when they are hit.
from vehicles.air import *
from vehicles.torn import Torn, hole, off

class Plane(Torn, Craft):
    """An aircraft that wears no army's colour, so that holes can go through its wings (`cuts`)."""

def cabin(v, stations, bar, deep=rgb(24, 29, 34), tint=rgb(120, 146, 164), posts=.13, **k):
    """`cockpit` of air.py, whose last station is the foot of the windscreen and lies inside the nose: so the front is closed by a sloping pane with a narrower one at each side. Two bars stand on its edges, and there is glass behind as well. bar: their colour."""
    cockpit(v, stations, range(len(stations) - 1), bar=bar, tint=tint, **k); corner = lambda q, s: V(q[0][1], s * q[1][2], q[2][2])
    for s in (1, -1): v.tube([corner(stations[-2], s), corner(stations[-1], s)], posts, bar, 4, fine=.6)
    (foot, roof), (w, w_, top), (z, z_, high) = stations[0]; x = foot + (roof - foot) * (z_ - z) / (high - z); ring = np.array([(foot, w, z), (x, w_, z_), (roof, top, high), (roof, -top, high), (x, -w_, z_), (foot, -w, z)]); n = unit(area(ring)); ring, n = (ring, n) if n[0] < 0 else (ring[::-1], -n)
    def glass(c): c.lay(c.all, mix(deep, tint, .15 + .5 * step(z, high, c.z)), .3); c.lay(step(.3, .24, c.edge) + step(.17, .11, np.abs(c.y)), bar * .9, .8)
    v.add([face(ring + n * .06, n)], glass)
