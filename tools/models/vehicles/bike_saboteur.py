# The saboteur on the combat bike: our saboteur with hood, rope and yellow pack.
from vehicles.rider_parts import *
import saboteur

REPLACES = DAMAGED = 'uisabotr_skn rider'
make = ride(saboteur, 'UIWRKR', measure(**SHORT), cover=('goggles',))
