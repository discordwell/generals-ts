# The worker on the combat bike: our worker, without his hammer.
from vehicles.rider_parts import *
import worker

REPLACES = DAMAGED = 'uiwrkr_skn rider'
make = ride(worker, 'UIWRKR', measure(**SHORT), cover=('kerchief',))
