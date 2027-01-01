# The B-3 when it is done and falls: its right wing is broken off, its left one folds up.
from vehicles import b3

REPLACES = DAMAGED = 'avb3bmbr_d1'
def make(hurt=False): return b3.make(True, wreck=True)
