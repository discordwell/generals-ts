# What is left of the combat bike: it lies on its left side, its fork turned away, blackened by fire, and one still sees what it was and whose.
from vehicles import bike
from vehicles.bike_parts import *

REPLACES = DAMAGED = 'uvcombike_d1'
def make(hurt=False):
    down = put((-.2, -1.7, .76), turned(('x', -72), ('y', -4)))          # so that both wheels and the engine lie on the ground
    fork = down @ hinged((6.2, MID, 9.9), ('z', 27), ('y', -6)); v = bike.make(True, '', {'': down, 'HANDLEBAR': fork, 'HOUSECOLOR02': fork, 'TIRE01': fork})
    v.look['bright'] = 1.16; v.fires, v.dead = [], True; return v
