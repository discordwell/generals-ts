# The rebel on the combat bike: our rebel with his old rifle across his back.
from vehicles.rider_parts import *
import rebel

REPLACES = DAMAGED = 'uirgrd_skn rider'
make = ride(rebel, 'REPGRD', measure(**{**HIGH, 'head': (-.3, 0, 12.6)}), slung=across((-1.45, -1.25, 8.8), (-.24, .62, .75)), few=True, grasp=((.75, .07, -.21, 8, 0), (-.32, .12, 0, -20, 9)), cover=('wrap',))
