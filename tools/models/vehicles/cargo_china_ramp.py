# The ramp under the tail of China's transport, a model of its own in the game: it swings down about its front edge when something is dropped. The carpet bomber has the same one within its belly.
from vehicles.cargo_parts import *
from vehicles.cargo_china import BELLY, HULL, RAMP

REPLACES = DAMAGED = 'nvcargopln_a2'
def make(hurt=False):
    v = Plane(BELLY, off=.5, without=()); v.on('DOOR01')
    flap(v, HULL, *RAMP, lambda c: (c.lay(c.all, BELLY * 1.12), plates(c, [c.y, c.x + 24, c.x + 27.4], .45, .16)), .12); return v
