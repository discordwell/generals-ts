# The two flaps under the belly of the GLA's transport, a model of their own in the game: they swing down to both sides when a bomb is dropped. One is from another aircraft.
from vehicles.cargo_parts import *
from vehicles.cargo_gla import BELLY, HULL, BRICK, RAMP

REPLACES = DAMAGED = 'uvcargopln_a2'
def make(hurt=False):
    v = Plane(BELLY, off=-.3, without=())
    for name, y, tone in (('DOOR01', (.06, RAMP[1][1]), BELLY * 1.1), ('DOOR02', (RAMP[1][0], -.06), BRICK * .8)):
        v.on(name); flap(v, HULL, RAMP[0], y, lambda c, tone=tone: (c.lay(c.all, tone), plates(c, [c.x + 8.6, c.x + 14.8], .45, .16)), .08, .2)
    return v
