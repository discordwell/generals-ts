# The hijacker on the combat bike: our hijacker with cap, coat and satchel.
from vehicles.rider_parts import *
import hijacker

REPLACES = DAMAGED = 'uihjck_skn rider'
make = ride(hijacker, 'UIHJCK', measure(chest=(-.45, 0, 10.15), neck=(-.55, 0, 11.7), head=(-.35, 0, 12.25), shoulder=(-.55, .45, 11.7), arm=(-.55, 1.65, 11.45), forearm=(-.35, 4.1, 11.25), forearm_r=(-.35, 4.3, 11.25), hand=(.15, 6.15, 11.05), **{**LEAN, 'shin': (-.15, .75, 4.0)}), cover=('cap',))
