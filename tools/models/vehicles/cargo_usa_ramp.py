# The ramp under the tail of America's transport, a model of its own in the game: it swings down about its front edge when something is dropped.
from vehicles.cargo_parts import *
from vehicles.cargo_usa import BELLY, HULL, RAMP

REPLACES = DAMAGED = 'avcargopln_a2'
def make(hurt=False):
    v = Plane(BELLY, off=.3, without=()); v.on('DOOR01')
    flap(v, HULL, *RAMP, lambda c: (c.lay(c.all, BELLY * 1.1), plates(c, [c.y - 1.2, c.y + 1.2, c.x + 33], .4, .14)), .09); return v
